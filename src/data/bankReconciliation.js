/* D109 - ciste, konzervativni navrhy shod bankovni platby s fakturami. */
import { creditNotesTotalFor, isCreditNote } from "./invoiceCurrency.js";

function list(value) {
  return Array.isArray(value) ? value : [];
}

function currency(record) {
  const raw = record && record.data && record.data.mena;
  return String(raw || record && record.mena || "CZK").trim().toUpperCase();
}

function amount(record) {
  const value = Number(record && (record.castka ?? record.amount));
  return Number.isFinite(value) ? Math.abs(value) : 0;
}

function reference(record) {
  /* Bankovni reference zije v data.importReference (nikdy v unikatnim cislo);
     cislo/reference zustavaji fallback pro rucne zadane platby. */
  const imported = record && record.data && record.data.importReference;
  const manual = record && (record.cislo ?? record.reference);
  return String((imported || manual) || "").trim().toLowerCase();
}

function referenceDigits(record) {
  /* Ceske VS je ciste ciselne (max 10 cislic), zatimco cisla faktur typicky
     obsahuji pomlcky/lomitka ("2026-04"). Plati platce pise VS bez formatovani
     ("202604") - digit-only normalizace obou stran je jedina cesta jak je
     sparovat. Leading zeros se stripnou - banky je v VS ignoruji. Prazdny
     vysledek = zadne cislice = nelze pouzit. */
  const digits = reference(record).replace(/\D/g, "").replace(/^0+/, "");
  return digits;
}

function isIncome(record) {
  const kind = String(
    record && (record.druh || record.typ || record.type || (record.data && record.data.typ)) || ""
  ).toLowerCase();
  if (["expense", "out", "vydaj", "naklad", "debit"].includes(kind)) return false;
  if (["income", "in", "prijem", "credit"].includes(kind)) return true;
  return Number(record && (record.castka ?? record.amount)) > 0;
}

function key(record) {
  const value = record && record.data && record.data.importKey;
  return typeof value === "string" && value !== "" ? value : null;
}

/* Obsahovy podpis platby pro kolizni rozhodovani: stejne transaction ID u
   dvou RUZNYCH plateb (banka recykluje/CSV regeneruje id) nesmi zahodit
   platbu (core review medium #10). Shodny podpis = opravdova duplicita
   pri reimportu; rozdilny = kolize klice, platba se zachova. */
function contentSignature(row) {
  if (!row || typeof row !== "object") return "";
  const data = row.data && typeof row.data === "object" ? row.data : {};
  const date = String(row.zaplaceno || row.datum || data.datum || "").slice(0, 10);
  const amountValue = Number(row.castka ?? row.amount);
  const amountText = Number.isFinite(amountValue) ? amountValue.toFixed(2) : "";
  const desc = String(data.popis || row.popis || "").trim().toLowerCase();
  const curr = currency(row);
  return [date, amountText, curr, desc].join("|");
}

/* Kolizni suffix #cN se prohledavani stripne - cela rodina klicu sdili
   jednu mnozinu podpisu, jinak by reimport kolizniho radku vzdy vypadal
   jako nova kolize a platba se duplikovala pri kazdem importu. */
function baseImportKey(importKey) {
  return String(importKey || "").replace(/#c\d+$/, "");
}

export function deduplicateImportedPayments(rows, existingPayments) {
  /* base key -> podpis(y); jedna bankovni reference muze pokryvat vice obsahu. */
  const seen = new Map();
  const register = (importKey, signature) => {
    const base = baseImportKey(importKey);
    if (!seen.has(base)) seen.set(base, new Set());
    seen.get(base).add(signature);
  };
  for (const payment of list(existingPayments)) {
    const importKey = key(payment);
    if (!importKey) continue;
    register(importKey, contentSignature(payment));
  }
  const unique = [];
  let duplicateCount = 0;
  let collisionCount = 0;
  for (const row of list(rows)) {
    const importKey = key(row);
    if (!importKey) {
      unique.push(row);
      continue;
    }
    const base = baseImportKey(importKey);
    const signatures = seen.get(base);
    const signature = contentSignature(row);
    if (signatures && signatures.has(signature)) {
      /* Skutecna duplicita - reimport tehoz radku (i pres kolizni suffix). */
      duplicateCount += 1;
      continue;
    }
    if (signatures) {
      /* Kolize: stejne transaction ID, jiny obsah. Platbu zachovame pod
         suffixovym klicem - jinak by tise zmizela uz pri prvnim importu
         a v review kroku nejde znovu zapnout. */
      collisionCount += 1;
      let suffix = 2;
      let collisionKey = base + "#c" + suffix;
      while (keyInUse(collisionKey, existingPayments, unique)) {
        suffix += 1;
        collisionKey = base + "#c" + suffix;
      }
      const cloned = { ...row, data: { ...(row.data || {}), importKey: collisionKey } };
      register(collisionKey, signature);
      unique.push(cloned);
      continue;
    }
    register(importKey, signature);
    unique.push(row);
  }
  return { rows: unique, duplicateCount, collisionCount };
}

/* Kolizni suffix musi byt unikatni napric DB i aktualni davkou - jinak by
   dva ruzne collision radky dostaly stejny klic a sync LWW by je zloucil. */
function keyInUse(importKey, existingPayments, batchRows) {
  for (const payment of list(existingPayments)) {
    if (key(payment) === importKey) return true;
  }
  for (const row of batchRows) {
    if (key(row) === importKey) return true;
  }
  return false;
}

function lockedFxRate(invoice) {
  const data = invoice && invoice.data && typeof invoice.data === "object" ? invoice.data : {};
  const rate = Number(data.kurzCzk ?? invoice.kurzCzk);
  const rateDate = data.kurzDatum ?? invoice.kurzDatum;
  if (!Number.isFinite(rate) || rate <= 0) return null;
  if (typeof rateDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(rateDate)) return null;
  return rate;
}

function isPaidState(invoice) {
  const state = String(invoice && (invoice.stav || invoice.status) || "unpaid").toLowerCase();
  return state === "paid" || state === "zaplaceno" || state === "zaplacena";
}

/* Vazba platba->faktura je sdilena pro aging, bankovni parovani i forecast:
   explicitni data.faktura=id ma prednost, jinak ciselna shoda cislo=cislo
   (legacy zaznamy bez strukturovane vazby). Rozdilne implementace znamenaly,
   ze aging odecital platbu, ale forecast ji nezapocital (review PR64, #57). */
export function linkedToInvoice(invoice) {
  return (payment) => {
    if (!payment) return false;
    if (payment.data && payment.data.faktura) {
      return String(payment.data.faktura) === String(invoice && invoice.id);
    }
    if (!invoice || !invoice.cislo) return false;
    /* Bankovni import linkuje pres data.importReference=cislo faktury;
       bez nej by importovane platby zustaly neviditelne pro aging/forecast
       (review domain medium). */
    if (payment.data && payment.data.importReference) {
      return String(payment.data.importReference) === String(invoice.cislo);
    }
    return Boolean(payment.cislo && String(payment.cislo) === String(invoice.cislo));
  };
}

/* Prevod jedne platby do meny faktury. Pravidla jsou konzervativni:
   - stejna mena projde beze zmeny,
   - CZK platba se deli zamcenym kurzem faktury,
   - jina cizi platba muze jen pres vlastni dokladovany kurzCzk (most pres CZK),
   - cokoliv bez dokladu kurzu vraci null a nic se nedomysli. */
export function paymentInInvoiceCurrency(payment, invoice) {
  const invoiceCurrency = currency(invoice);
  const paymentCurrency = currency(payment);
  const value = amount(payment);
  if (value <= 0) return null;
  if (paymentCurrency === invoiceCurrency) {
    const rounded = Math.round((value + Number.EPSILON) * 10000) / 10000;
    return rounded;
  }
  const invoiceRate = invoiceCurrency === "CZK" ? null : lockedFxRate(invoice);
  if (paymentCurrency === "CZK" && Number.isFinite(invoiceRate) && invoiceRate > 0) {
    return Math.round((value / invoiceRate + Number.EPSILON) * 10000) / 10000;
  }
  /* Most pres CZK: cizi platba s vlastnim dokladovanym kurzem. */
  if (
    paymentCurrency !== "CZK" &&
    invoiceCurrency !== "CZK" &&
    Number.isFinite(invoiceRate) &&
    invoiceRate > 0
  ) {
    const paymentData = payment && payment.data && typeof payment.data === "object" ? payment.data : {};
    const paymentRate = Number(paymentData.kurzCzk ?? payment.kurzCzk);
    const paymentRateDate = paymentData.kurzDatum ?? payment.kurzDatum;
    if (
      Number.isFinite(paymentRate) && paymentRate > 0 &&
      typeof paymentRateDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(paymentRateDate)
    ) {
      const czk = value * paymentRate;
      return Math.round((czk / invoiceRate + Number.EPSILON) * 10000) / 10000;
    }
  }
  return null;
}

/* Zbytek faktury v jeji vlastni mene. Platby ve mene faktury se scitaji
   primo, CZK platby pres zamceny kurz faktury. Bez kurzu se nic nedopocita. */
export function invoiceRemainingInOwnCurrency(invoice, existingPayments, allInvoices) {
  const invoiceCurrency = currency(invoice);
  const gross = amount(invoice);
  if (gross <= 0) return null;
  /* Effective total: gross minus suma dobropisu navazanych na fakturu. Bez
     toho matcher/aging/forecast pocitaji z hrube castky a castecne dobrepsana
     faktura se tvari jako splatna cela (core review high #6). allInvoices
     je optional - bez nej zustava hruba castka (zpetna kompatibilita). */
  const credited = Array.isArray(allInvoices) ? creditNotesTotalFor(invoice, allInvoices) : 0;
  const total = Math.max(0, Math.round((gross - credited) * 10000) / 10000);
  const payments = (Array.isArray(existingPayments) ? existingPayments : []).filter(
    (payment) => payment && !payment.smazano && linkedToInvoice(invoice)(payment)
  );
  let paid = 0;
  for (const payment of payments) {
    const converted = paymentInInvoiceCurrency(payment, invoice);
    /* Platby bez dokladu kurzu se nepocitaji; zbytek zustava konzervativne
       vetsi, nikdy mensi. */
    if (converted === null) continue;
    /* Refund/vratka navazana na fakturu JE expense platba - zmensuje uhrazenost,
       nepricita se jako prijem. Bez znamenka refund 400 po uhrade 1000 vynuluje
       zbytek misto neuhrazenych 400 (core review high #7); stejne pravidlo ma
       uhrazenoFaktury ve finance.js. */
    const direction = isIncome(payment) ? 1 : -1;
    paid += direction * converted;
  }
  const remaining = Math.round((total - paid + Number.EPSILON) * 10000) / 10000;
  return Math.max(0, remaining);
}

export function matchImportedPayments(rows, invoices, existingPayments) {
  const liveInvoices = list(invoices).filter((invoice) => invoice && !invoice.smazano);
  const livePayments = list(existingPayments).filter((payment) => payment && !payment.smazano);

  return list(rows).map((row) => {
    const rowAmount = amount(row);
    const rowCurrency = currency(row);
    const empty = { ...row, candidateInvoiceIds: [], candidates: [], suggestedInvoiceId: null };
    if (!isIncome(row) || rowAmount <= 0) {
      return empty;
    }

    const candidates = [];
    for (const invoice of liveInvoices) {
      if (isPaidState(invoice)) continue;
      /* Dobropis neni pohledavka - navazana faktura ji uz ma zapoctenou
         v effective zbytku. Bez vylouceni matcher nabidne i zaporny doklad
         po plnem dobropisu (core review high #6). */
      if (isCreditNote(invoice)) continue;
      const invoiceCurrency = currency(invoice);
      const sameCurrency = invoiceCurrency === rowCurrency;
      const rate = invoiceCurrency === "CZK" ? 1 : lockedFxRate(invoice);
      /* Cross-currency kandidatura existuje jen pro CZK platbu vuci FX zamcene
         faktury; jine dvojice nemaji spolehlivou konverzi a vypadavaji. */
      if (!sameCurrency && !(rowCurrency === "CZK" && Number.isFinite(rate) && rate > 0)) continue;

      const remaining = invoiceRemainingInOwnCurrency(invoice, livePayments, liveInvoices);
      if (remaining === null || remaining <= 0.009) continue;

      const paymentInInvoiceCurrency = sameCurrency
        ? rowAmount
        : Math.round((rowAmount / rate + Number.EPSILON) * 10000) / 10000;
      /* Preplatek nad zbytek kandidata vylouci; toleruje se haléřové zaokrouhleni. */
      if (paymentInInvoiceCurrency > remaining + 0.009) continue;

      candidates.push({
        invoice,
        crossCurrency: !sameCurrency,
        referenceMatch: false,
        paymentInInvoiceCurrency,
        remainingInInvoiceCurrency: remaining,
      });
    }

    const rowReference = reference(row);
    const rowRefDigits = referenceDigits(row);
    for (const candidate of candidates) {
      candidate.referenceMatch = Boolean(rowReference) && reference(candidate.invoice) === rowReference;
    }
    const byReference = candidates.filter((candidate) => candidate.referenceMatch);
    /* Digit-normalized vrstva: ceske VS je digits-only, faktury maji pomlcky.
       "202604" musi najit fakturu "2026-04". Porovnani obou stran na cislice;
       auto-suggest jen pri jednoznacnosti - stejny konzervativni princip jako
       presna shoda. Exact match ma vzdy prednost. */
    const byDigits =
      byReference.length === 0 && rowRefDigits
        ? candidates.filter((candidate) => {
            const invoiceDigits = referenceDigits(candidate.invoice);
            return invoiceDigits && invoiceDigits === rowRefDigits;
          })
        : [];
    /* Auto-suggest zustava konzervativni: jen reference (presna ci digit-only),
       nikdy sama cross-currency ani amount-only shoda. */
    const suggested =
      byReference.length === 1
        ? byReference[0].invoice
        : byDigits.length === 1
          ? byDigits[0].invoice
          : rowReference
            ? null
            : candidates.filter((candidate) => !candidate.crossCurrency).length === 1 &&
                candidates.length === 1
              ? candidates[0].invoice
              : null;
    return {
      ...row,
      candidateInvoiceIds: candidates.map((candidate) => String(candidate.invoice.id)),
      candidates: candidates.map((candidate) => ({
        invoiceId: String(candidate.invoice.id),
        crossCurrency: candidate.crossCurrency,
        referenceMatch: candidate.referenceMatch,
        paymentInInvoiceCurrency: candidate.paymentInInvoiceCurrency,
        remainingInInvoiceCurrency: candidate.remainingInInvoiceCurrency,
      })),
      suggestedInvoiceId: suggested ? String(suggested.id) : null,
    };
  });
}

/* Navrh vazby platba-faktura pro bankovni import: castka a variabilni symbol.
   VS je v ceskem bankovnictvi primarni klic - cislo faktury bez lomitek
   ("2026/001" -> "2026001"). amount+vs je silna shoda, samotna castka slaba
   (muze byt nahoda). Zaplacene faktury se ignoruji - dvojita uhrada je jiny
   problem. Vraci null kdyz nic nesedi - import zustane manualni. */
export function suggestInvoiceMatch(payment, invoices = []) {
  if (!payment || payment.smazano) return null;
  const castkaNum = Math.abs(Number(payment.castka) || 0);
  if (!castkaNum) return null;
  /* VS normalizace: jen cislice, leading zeros stripnuty - banka v VS ignoruje
     formatovani i nuly zleva. Prazdny vysledek = VS nepouzitelny. */
  const vs = String((payment.data && (payment.data.vs || payment.data.variabilniSymbol)) || "")
    .replace(/\D/g, "").replace(/^0+/, "");
  /* Konzervativni pravidla (core review high #5):
     - VS shoda jen EXACT digit-normalized rovnost. Suffix/prefix endsWith delal
       z VS "1" silnou shodu na fakturu "2026/101" - false positive se pak
       automaticky aplikoval v importu.
     - Vice kandidatu se stejnou normalizovanou hodnotou ("2026/001" vs
       "2026-001") = nejednoznacnost, zadny navrh - drive se vratil prvni
       jako strong a import ho auto-aplikoval.
     - Amount-only navrh jen pri JEDINEM kandidatovi; dve faktury se stejnou
       castkou jsou nerozlisitelne a nahoda je beznejsi nez shoda.
     - Dobropisy se vynechavaji - nejsou pohledavka; castka se porovnava
       proti effective zbytku po dobropisech. */
  const allInvoices = Array.isArray(invoices) ? invoices : [];
  const amountCandidates = [];
  const vsCandidates = [];
  for (const inv of allInvoices) {
    if (!inv || inv.smazano || inv.zaplaceno) continue;
    if (isCreditNote(inv)) continue;
    const gross = Math.abs(Number(inv.castka) || 0);
    if (!gross) continue;
    const effective = Math.max(0, Math.round((gross - creditNotesTotalFor(inv, allInvoices)) * 100) / 100);
    if (!(effective > 0.009)) continue;
    if (Math.abs(effective - castkaNum) > 0.01) continue;
    amountCandidates.push(inv);
    const cisloVs = String(inv.cislo || "").replace(/\D/g, "").replace(/^0+/, "");
    if (vs && cisloVs && vs === cisloVs) {
      vsCandidates.push(inv);
    }
  }
  if (vsCandidates.length === 1) {
    return { invoiceId: vsCandidates[0].id, reason: "amount+vs" };
  }
  /* Vice VS kandidatu = nejednoznacnost; amount-only jen jediny kandidat. */
  if (vsCandidates.length === 0 && amountCandidates.length === 1) {
    return { invoiceId: amountCandidates[0].id, reason: "amount" };
  }
  return null;
}


/* Davkove navrhy vazeb pro review krok CSV importu. Kazda income platba dostane
   navrh z suggestInvoiceMatch a uroven confidence: amount+vs je silna shoda
   (bankovni VS proti cislu faktury), samotna castka slaba (muze byt nahoda),
   zadna shoda zustava manualni. VS pro CSV radky sedi v data.importReference,
   kam parser uklada bankovni reference sloupec. Zaplacene faktury filtruje uz
   samotny suggestInvoiceMatch - dvojita uhrada je jiny problem. */
export function batchSuggestMatches(rows, invoices = [], options = {}) {
  void options;
  return list(rows).map((row) => {
    const base = { row, suggestion: null, confidence: "none" };
    if (!row || !isIncome(row)) return base;
    /* VS pro navrh: rucni data.vs ma prednost, jinak importni reference banky. */
    const data = row.data || {};
    const effective =
      data.vs || data.variabilniSymbol
        ? row
        : data.importReference
          ? { ...row, data: { ...data, vs: data.importReference } }
          : row;
    const suggestion = suggestInvoiceMatch(effective, invoices);
    if (!suggestion) return base;
    return {
      row,
      suggestion,
      confidence: suggestion.reason === "amount+vs" ? "strong" : "amount-only",
    };
  });
}
