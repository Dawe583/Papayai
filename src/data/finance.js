/* D96/D97 - financni agregace pro Insights, JobInspector a ClientInspector.
   Ciste funkce nad realnymi poli ze store.data, zadna vymyslena cisla.
   Komentare cesky bez diakritiky, pouze ASCII znaky. */

import { localDate } from "./records.js";
import { amountInCzk, normalizeInvoiceCurrency, isCreditNote, creditNotesTotalFor } from "./invoiceCurrency.js";
import { linkedToInvoice, invoiceRemainingInOwnCurrency } from "./bankReconciliation.js";

import { jeKalendarniDatum, parseUtcDate, diffCalendarDays, jeVydaj, cisloFaze } from "./financeCore.js";
import { toCSV } from "./export.js";

const FAZE_PAID = 6;
import { flatBandMonthlyCzk } from "./flatTax.js";


export const TAX_RESERVE_MODES = [
  {
    id: "pct_15",
    label: "15%",
    kind: "percent",
    ratePct: 15,
    hint: "15% reserve on YTD net profit",
  },
  {
    id: "pct_20",
    label: "20%",
    kind: "percent",
    ratePct: 20,
    hint: "20% reserve on YTD net profit",
  },
  {
    id: "pct_25",
    label: "25%",
    kind: "percent",
    ratePct: 25,
    hint: "25% reserve on YTD net profit",
  },
  {
    id: "cz_band_1",
    label: "Flat 1",
    kind: "flat",
    monthlyCzk: 9162,
    hint: "Czech OSVC Flat Band 1 (9,162 CZK/mo in 2026)",
  },
  {
    id: "cz_band_2",
    label: "Flat 2",
    kind: "flat",
    monthlyCzk: 16745,
    hint: "Czech OSVC Flat Band 2 (16,745 CZK/mo)",
  },
  {
    id: "cz_band_3",
    label: "Flat 3",
    kind: "flat",
    monthlyCzk: 27139,
    hint: "Czech OSVC Flat Band 3 (27,139 CZK/mo)",
  },
];

function seznam(arr) {
  return Array.isArray(arr) ? arr : [];
}

function aktivni(arr) {
  return seznam(arr).filter((row) => row && !row.smazano);
}

function pole(rad, ...klice) {
  for (const klic of klice) {
    const hodnota = rad && rad[klic];
    if (hodnota !== null && hodnota !== undefined && hodnota !== "") return hodnota;
  }
  return "";
}

function text(hodnota) {
  return hodnota === null || hodnota === undefined ? "" : String(hodnota);
}

function castka(rad) {
  const n = Number(pole(rad, "castka", "amount"));
  return Number.isFinite(n) ? n : 0;
}

function castkaCzk(rad) {
  const value = amountInCzk(rad);
  return value === null ? 0 : value;
}


function datumPlatby(rad) {
  const hodnota = pole(rad, "zaplaceno", "datum", "date", "vystaveno", "paidAt");
  if (hodnota === null || hodnota === undefined || hodnota === "") return "";
  const s = String(hodnota).slice(0, 10);
  return jeKalendarniDatum(s) ? s : "";
}

function jeZaplacenaFaktura(rad) {
  const status = text(pole(rad, "stav", "status")).toLowerCase();
  if (status === "paid" || status === "zaplaceno") return true;
  if (status === "unpaid" || status === "nezaplaceno") return false;
  return Boolean(pole(rad, "zaplaceno", "paidAt"));
}

function datumSplatnosti(rad) {
  const hodnota = pole(rad, "splatnost", "dueDate", "due");
  if (hodnota === null || hodnota === undefined || hodnota === "") return "";
  return String(hodnota).slice(0, 10);
}


function platbyFaktury(invoice, incomePayments) {
  if (!invoice) return [];
  return incomePayments.filter(linkedToInvoice(invoice));
}

/* Uhrazeno faktury v CZK. Platby se nejprv scitaji v MENE FAKTURY - platba
   ve stejne mene jako faktura se odecita 1:1 bez kurzu, protoze primarni
   otazka je podil uhrazenosti, ne nominalni CZK hodnota (issue #57). Cizomenova
   platba se prevede do meny faktury pres dolozene kurzy. Teprve vysledek se
   konvertuje do CZK kurzem faktury; bez nej nelze CZK ekvivalent urcit a
   vracime 0 (faktura sama je pak neocenena - hlasi ji invoiceAging zvlast). */
export function uhrazenoFaktury(invoice, incomePayments) {
  const invoiceCurrency = String(invoice && invoice.data && invoice.data.mena || "CZK").toUpperCase();
  const rawRate = Number(invoice && invoice.data && invoice.data.kurzCzk);
  /* Kurz k CZK: pro CZK fakturu presne 1, pro FX jen dolozeny. null = nelze
     czk ekvivalent vubec spocitat. */
  const czkRate = invoiceCurrency === "CZK" ? 1 : (Number.isFinite(rawRate) && rawRate > 0 ? rawRate : null);
  let paidOwn = 0;
  for (const payment of platbyFaktury(invoice, incomePayments)) {
    const paymentCurrency = String(payment.data && payment.data.mena || "CZK").toUpperCase();
    const amount = Math.abs(castka(payment));
    if (!Number.isFinite(amount) || amount === 0) continue;
    /* Vydajova platba navazana na fakturu je refund/vratka - zmensuje
       uhrazenost, nepricita se jako prijem (review domain medium). */
    const direction = jeVydaj(payment) ? -1 : 1;
    if (paymentCurrency === invoiceCurrency) {
      paidOwn += direction * amount;
      continue;
    }
    if (czkRate === null) continue;
    /* Cizomenova platba: CZK platba deli se kurzem faktury; jina mena nejprv
       do CZK vlastnim dolozenym kurzem, pak kurzem faktury do jeji meny.
       Platba bez dokladu kurzu se konzervativne nepocita. */
    if (paymentCurrency === "CZK") {
      paidOwn += direction * amount / czkRate;
      continue;
    }
    const paymentCzk = amountInCzk(payment);
    if (paymentCzk !== null && paymentCzk !== 0) {
      paidOwn += direction * Math.abs(paymentCzk) / czkRate;
    }
  }
  if (czkRate === null) return 0;
  return paidOwn * czkRate;
}

/* Financi souhrn jedne zakazky pro JobInspector a prehledy.
   Podporuje podpis (job, invoices, payments) i (job, { invoices, payments }). */
export function jobFinancials(job, invoicesOrData = [], paymentsArg = []) {
  if (!job || typeof job !== "object" || job.smazano) {
    return { price: null, invoiced: 0, paid: 0, unpaid: 0, progressPct: null };
  }

  const isDataObj =
    invoicesOrData && !Array.isArray(invoicesOrData) && typeof invoicesOrData === "object";
  const allInvoices = aktivni(isDataObj ? invoicesOrData.invoices : invoicesOrData);
  const allPayments = aktivni(isDataObj ? invoicesOrData.payments : paymentsArg);

  const rawPrice = pole(job, "cena", "price");
  const numPrice = rawPrice === "" ? null : Number(rawPrice);
  const price = numPrice !== null && Number.isFinite(numPrice) && numPrice >= 0 ? numPrice : null;

  const jobId = job.id;
  if (jobId == null) {
    return { price, invoiced: 0, paid: 0, unpaid: 0, progressPct: null };
  }

  const jobInvoices = allInvoices.filter((inv) => inv.zakazka === jobId);
  const jobInvoiceIds = new Set(jobInvoices.map((inv) => String(inv.id || "")));
  const jobIncomePayments = allPayments.filter((p) =>
    !jeVydaj(p) && (p.zakazka === jobId || (p.data && jobInvoiceIds.has(String(p.data.faktura || ""))))
  );

  let invoiced = 0;
  let unpaid = 0;
  let paidWithoutPayment = 0;

  for (const inv of jobInvoices) {
    const amt = Math.abs(castkaCzk(inv));
    const linked = Math.min(amt, uhrazenoFaktury(inv, jobIncomePayments));
    invoiced += amt;
    if (jeZaplacenaFaktura(inv)) {
      paidWithoutPayment += amt - linked;
    } else {
      unpaid += Math.max(0, amt - linked);
    }
  }

  let paymentsTotal = 0;
  for (const p of jobIncomePayments) {
    paymentsTotal += Math.abs(castkaCzk(p));
  }

  const paid = paymentsTotal + paidWithoutPayment;
  const target = price !== null && price > 0 ? price : invoiced > 0 ? invoiced : null;
  const progressPct = target !== null ? Math.min(100, Math.round((paid / target) * 100)) : null;

  return { price, invoiced, paid, unpaid, progressPct };
}

/* Financni souhrn klienta pro ClientInspector a prehledy.
   Podporuje (client, data) i (client, jobs, invoices, payments). */
export function clientFinancials(clientOrId, dataOrJobs = [], invoicesArg = [], paymentsArg = []) {
  const clientId =
    typeof clientOrId === "string"
      ? clientOrId
      : clientOrId && typeof clientOrId === "object"
        ? clientOrId.id
        : null;

  if (!clientId) {
    return {
      jobCount: 0,
      activeJobCount: 0,
      totalContractValue: 0,
      paidTotal: 0,
      unpaidTotal: 0,
    };
  }

  const isDataObj = dataOrJobs && !Array.isArray(dataOrJobs) && typeof dataOrJobs === "object";
  const allJobs = aktivni(isDataObj ? dataOrJobs.jobs : dataOrJobs);
  const allInvoices = aktivni(isDataObj ? dataOrJobs.invoices : invoicesArg);
  const allPayments = aktivni(isDataObj ? dataOrJobs.payments : paymentsArg);

  const clientJobs = allJobs.filter((j) => j.klient === clientId);
  const clientJobIds = new Set(clientJobs.map((j) => j.id).filter((id) => id != null));

  let activeJobCount = 0;
  let totalContractValue = 0;
  for (const j of clientJobs) {
    const faze = Number(j.faze);
    const isDone =
      (Number.isFinite(faze) && faze >= FAZE_PAID) ||
      Boolean(j.hotovo || j.completed || j.done);
    if (!isDone) activeJobCount += 1;

    const rawPrice = pole(j, "cena", "price");
    if (rawPrice !== "") {
      const n = Number(rawPrice);
      if (Number.isFinite(n) && n >= 0) totalContractValue += n;
    }
  }

  const clientInvoices = allInvoices.filter(
    (inv) => inv.klient === clientId || (inv.zakazka != null && clientJobIds.has(inv.zakazka))
  );
  const clientInvoiceIds = new Set(clientInvoices.map((inv) => String(inv.id || "")));
  const clientIncomePayments = allPayments.filter(
    (p) =>
      !jeVydaj(p) &&
      ((p.zakazka != null && clientJobIds.has(p.zakazka)) ||
        p.klient === clientId ||
        (p.data && (p.data.klient === clientId || clientInvoiceIds.has(String(p.data.faktura || "")))) )
  );

  let unpaidTotal = 0;
  let paidWithoutPayment = 0;
  for (const inv of clientInvoices) {
    const amt = Math.abs(castkaCzk(inv));
    const linked = Math.min(amt, uhrazenoFaktury(inv, clientIncomePayments));
    if (jeZaplacenaFaktura(inv)) {
      paidWithoutPayment += amt - linked;
    } else {
      unpaidTotal += Math.max(0, amt - linked);
    }
  }

  let paymentsTotal = 0;
  for (const p of clientIncomePayments) {
    paymentsTotal += Math.abs(castkaCzk(p));
  }

  return {
    jobCount: clientJobs.length,
    activeJobCount,
    totalContractValue,
    paidTotal: paymentsTotal + paidWithoutPayment,
    unpaidTotal,
  };
}

export function checklistStats(checklist) {
  const items = Array.isArray(checklist) ? checklist.filter(Boolean) : [];
  if (items.length === 0) return { total: 0, done: 0, pct: null };
  const done = items.filter((item) => Boolean(item.done)).length;
  return { total: items.length, done, pct: Math.round((done / items.length) * 100) };
}

/* Rozpad otevrenych (nezaplacenych) faktur podle poctu dnu po splatnosti:
   Current (splatne dnes nebo v budoucnu), 1-30d, 31-60d, 60d+ a bez splatnosti. */
export function invoiceAging(invoices = [], todayStr = localDate(), payments = []) {
  const zero = () => ({ count: 0, amount: 0 });
  const result = {
    current: zero(),
    d1_30: zero(),
    d31_60: zero(),
    d60plus: zero(),
    noDueDate: zero(),
    unpaidCount: 0,
    totalUnpaid: 0,
    overdueCount: 0,
    overdueAmount: 0,
    /* FX faktury bez dolozeneho kurzu nelze ocenit v CZK. Nesmi zmizet
       z reportu - hlasi se zvlast v puvodni mene (issue #57). */
    unpricedCount: 0,
    unpricedOriginalAmount: 0,
  };

  const today = parseUtcDate(todayStr) ? String(todayStr).slice(0, 10) : localDate();

  for (const inv of aktivni(invoices)) {
    if (jeZaplacenaFaktura(inv)) continue;
    /* Dobropisy se z aging vynechavaji - neslysi se jako zaporna pohledavka,
       jejich efekt se promitta do effective castky puvodni faktury. */
    if ((inv.data && inv.data.creditNoteFor) || inv.creditNoteFor) continue;

    /* castkaCzk mapuje null na 0; neocenitelna faktura by bez rozliseni
       z aging vypadla uplne. Odecita se proto primo amountInCzk. */
    const grossRaw = amountInCzk(inv);
    if (grossRaw === null) {
      /* Zbytek v puvodni mene, ne gross: plne uhrazena FX faktura bez kurzu
         (legacy/import data - pres UI kurz vzdy vyzadovan) nesmi hlásit
         celou castku jako neuhrazenou (issue #57/#9). Platba bez dokladu
         kurzu se nepocita, zbytek zustava konzervativne vetsi. */
      const remainingOwn = invoiceRemainingInOwnCurrency(inv, aktivni(payments));
      const remaining = remainingOwn === null ? Math.abs(castka(inv)) : remainingOwn;
      if (remaining > 0.009) {
        result.unpricedCount += 1;
        result.unpricedOriginalAmount += remaining;
      }
      continue;
    }
    const grossOwn = Math.abs(grossRaw);
    /* Skutecna splatna castka: puvodni castka minus suma partial creditu
       navazanych na fakturu. Bez toho aging hlasi castku, kterou klient
       legitimne nezaplati (reklamace/sleva je uz vyresena dobropisem). */
    const rate = grossOwn > 0.009 ? Math.abs(castka(inv)) / grossOwn : 1;
    const effectiveOwn = invoiceEffectiveAmount(inv, invoices);
    const gross = Math.min(grossOwn, Math.round(effectiveOwn / Math.max(rate, 1e-9) * 100) / 100);
    const amt = Math.max(0, gross - Math.min(gross, uhrazenoFaktury(inv, aktivni(payments))));
    if (amt <= 0.009) continue;
    result.unpaidCount += 1;
    result.totalUnpaid += amt;

    const due = datumSplatnosti(inv);
    const daysOverdue = due ? diffCalendarDays(due, today) : null;

    if (daysOverdue === null) {
      result.noDueDate.count += 1;
      result.noDueDate.amount += amt;
    } else if (daysOverdue <= 0) {
      result.current.count += 1;
      result.current.amount += amt;
    } else if (daysOverdue <= 30) {
      result.d1_30.count += 1;
      result.d1_30.amount += amt;
      result.overdueCount += 1;
      result.overdueAmount += amt;
    } else if (daysOverdue <= 60) {
      result.d31_60.count += 1;
      result.d31_60.amount += amt;
      result.overdueCount += 1;
      result.overdueAmount += amt;
    } else {
      result.d60plus.count += 1;
      result.d60plus.amount += amt;
      result.overdueCount += 1;
      result.overdueAmount += amt;
    }
  }

  return result;
}

function resolveTaxMode(options) {
  if (typeof options === "number" && Number.isFinite(options)) {
    const clamped = Math.max(0, Math.min(100, options));
    return {
      id: "pct_" + clamped,
      label: clamped + "%",
      kind: "percent",
      ratePct: clamped,
      hint: clamped + "% reserve on YTD net profit",
    };
  }
  const opts = options && typeof options === "object" ? options : {};
  if (typeof opts.mode === "string") {
    const found = TAX_RESERVE_MODES.find((m) => m.id === opts.mode);
    if (found) return found;
  }
  if (typeof opts.ratePct === "number" && Number.isFinite(opts.ratePct)) {
    const clamped = Math.max(0, Math.min(100, opts.ratePct));
    const preset = TAX_RESERVE_MODES.find(
      (m) => m.kind === "percent" && m.ratePct === clamped
    );
    return (
      preset || {
        id: "pct_" + clamped,
        label: clamped + "%",
        kind: "percent",
        ratePct: clamped,
        hint: clamped + "% reserve on YTD net profit",
      }
    );
  }
  return TAX_RESERVE_MODES[1];
}

/* Odhad danove rezervy a skutecne volne hotovosti ze skutecnych plateb.
   Podporuje procentni sazbu z letosniho zisku i ceska pausalni pasma OSVC. */
export function taxReserveSummary(payments = [], options = {}, todayArg = undefined) {
  const optsObj = options && typeof options === "object" ? options : {};
  const rawToday =
    typeof todayArg === "string"
      ? todayArg
      : typeof optsObj.today === "string"
        ? optsObj.today
        : localDate();
  const today = parseUtcDate(rawToday) ? rawToday.slice(0, 10) : localDate();
  const year =
    typeof optsObj.year === "string" && /^\d{4}$/.test(optsObj.year)
      ? optsObj.year
      : today.slice(0, 4);

  const mode = resolveTaxMode(options);
  const rows = aktivni(payments);

  let balance = 0;
  let ytdIncome = 0;
  let ytdExpense = 0;

  for (const p of rows) {
    const amt = Math.abs(castkaCzk(p));
    const expense = jeVydaj(p);
    const pDate = datumPlatby(p);
    /* Platby bez platneho data nelze casove zaradit - z kumulativniho cash
       a rezervy se vynechaji, jinak by tise menily spendable soucty
       (review low). Platby s budoucim datumem jeste nenastaly (review domain
       medium). */
    if (pDate === "" || pDate > today) continue;
    balance += expense ? -amt : amt;

    if (pDate.slice(0, 4) === year) {
      if (expense) ytdExpense += amt;
      else ytdIncome += amt;
    }
  }

  const ytdNet = ytdIncome - ytdExpense;
  let estimatedReserve = 0;
  let ratePct = mode.kind === "percent" ? mode.ratePct : null;

  if (mode.kind === "flat") {
    /* Pausalni pasma se pocitaji za mesice HODNOCENEHO roku, ne za mesic
       dneska: minuly rok ma 12 mesicu, budouci zadny, aktualni ubehnute
       (issue #57). Bez prijmu v hodnocenem roce rezerva nevznikla - gate
       je ytdIncome, nikdy all-time balance. */
    const currentYear = today.slice(0, 4);
    const currentMonth = Math.max(1, Math.min(12, Number(today.slice(5, 7)) || 1));
    const monthNum =
      year < currentYear ? 12 : year === currentYear ? currentMonth : 0;
    /* Mesicni zaloha je rocne zavisla (2026: 1. pasmo zpetne snizeno na
       9 162 Kc). flatBandMonthlyCzk drzi overenou tabulku, mode.monthlyCzk
       je jen fallback pro nezname pasmo. */
    const bandMatch = /^cz_band_(\d)$/.exec(mode.id);
    const monthlyCzk = bandMatch
      ? flatBandMonthlyCzk(Number(bandMatch[1]), year) ?? mode.monthlyCzk
      : mode.monthlyCzk;
    if (ytdIncome > 0 && monthNum > 0) {
      estimatedReserve = monthlyCzk * monthNum;
    }
    if (ytdIncome > 0) {
      ratePct = Math.round((estimatedReserve / ytdIncome) * 100);
    }
  } else {
    estimatedReserve = Math.round(Math.max(0, ytdNet) * (mode.ratePct / 100));
  }

  const spendableCash = balance - estimatedReserve;

  return {
    year,
    mode: mode.id,
    modeLabel: mode.label,
    modeHint: mode.hint,
    ytdIncome,
    ytdExpense,
    ytdNet,
    ratePct,
    estimatedReserve,
    balance,
    grossCash: balance,
    spendableCash,
  };
}

/* Rozpad nakladu podle kategorii za dany rok (default aktualni): kam penez
   odesly. Platby bez kategorie padaji do "uncategorized" - stary import
   i rucni zadani bez kategorie tak zustanou v souctu a nevypadnou z analyzy. */
export function expenseBreakdown(payments = [], yearArg) {
  const year = yearArg || localDate().slice(0, 4);
  const sums = new Map();
  let total = 0;
  for (const p of Array.isArray(payments) ? payments : []) {
    if (!p || p.smazano) continue;
    if (!jeVydaj(p)) continue;
    const datum = String(p.zaplaceno || p.datum || "");
    if (datum.slice(0, 4) !== year) continue;
    const converted = castkaCzk(p);
    if (converted === null) continue;
    const abs = Math.abs(converted);
    if (abs < 0.009) continue;
    const kat = text((p.data && p.data.kategorie) || p.kategorie) || "uncategorized";
    sums.set(kat, (sums.get(kat) || 0) + abs);
    total += abs;
  }
  const rows = [...sums.entries()]
    .map(([kategorie, amount]) => ({
      kategorie,
      amount: Math.round(amount),
      share: total > 0 ? Math.round((amount / total) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
  return { year, rows, total: Math.round(total) };
}

/* Client statement rows: prehled faktur klienta pro CSV export, ktery si
   muze klient sam zkontrolovat - cislo, data, castka v CZK, stav uhrady.
   FX faktury bez kurzu se propocitaji podle zamceneho kurzu stejne jako
   v accountant exportu. Serazeno od nejnovejsi. */
export function clientStatementRows(clientId, invoices = [], { jobName = () => "" } = {}) {
  if (!clientId) return [];
  const rows = [];
  for (const inv of Array.isArray(invoices) ? invoices : []) {
    if (!inv || inv.smazano) continue;
    if (inv.klient !== clientId) continue;
    const converted = amountInCzk(inv);
    const castka = Math.round((converted === null ? Number(inv.castka) || 0 : converted) * 100) / 100;
    const paid = inv.stav === "paid" || Boolean(inv.zaplaceno);
    const due = text(inv.splatnost || (inv.data && inv.data.splatnost));
    rows.push({
      cislo: text(inv.cislo),
      vystaveno: text(inv.vystaveno).slice(0, 10),
      splatnost: due.slice(0, 10),
      zakazka: jobName(inv.zakazka) || "",
      castka_czk: castka,
      mena: text((inv.data && inv.data.mena) || "CZK") || "CZK",
      status: paid ? "paid" : due && due.slice(0, 10) < localDate() ? "overdue" : "open",
      zaplaceno: text(inv.zaplaceno).slice(0, 10),
    });
  }
  rows.sort((a, b) => (b.vystaveno || "").localeCompare(a.vystaveno || ""));
  return rows;
}

/* Payment velocity klienta: za jak dlouho v prumeru zaplati fakturu. Klicova
   metrika pro freelancera - klient platci za 30+ dnu po splatnosti si zaslouzi
   kratky payment term nebo zalohu. Pocita se jen z uhrazenych faktur, ktere
   maji vystaveno i zaplaceno; faktury bez dat nevadi, jen se nezapočtou.
   Vraci null kdyz neni zadna uhrazena faktura s obema daty. */
export function clientPaymentVelocity(clientId, invoices = []) {
  if (!clientId) return null;
  let totalDays = 0;
  let lateDays = 0;
  let paidCount = 0;
  let lateCount = 0;
  for (const inv of Array.isArray(invoices) ? invoices : []) {
    if (!inv || inv.smazano) continue;
    if (inv.klient !== clientId) continue;
    const paid = inv.stav === "paid" || Boolean(inv.zaplaceno);
    if (!paid) continue;
    const issued = String(inv.vystaveno || "").slice(0, 10);
    const paidDate = String(inv.zaplaceno || "").slice(0, 10);
    if (!jeKalendarniDatum(issued) || !jeKalendarniDatum(paidDate)) continue;
    const days = diffCalendarDays(issued, paidDate);
    if (days === null || days < 0) continue;
    totalDays += days;
    paidCount += 1;
    const due = String(inv.splatnost || (inv.data && inv.data.splatnost) || "").slice(0, 10);
    if (jeKalendarniDatum(due) && paidDate > due) {
      const late = diffCalendarDays(due, paidDate);
      if (late !== null && late > 0) {
        lateDays += late;
        lateCount += 1;
      }
    }
  }
  if (paidCount === 0) return null;
  return {
    avgDaysToPay: Math.round((totalDays / paidCount) * 10) / 10,
    paidCount,
    lateCount,
    avgDaysLate: lateCount > 0 ? Math.round((lateDays / lateCount) * 10) / 10 : 0,
    lateShare: Math.round((lateCount / paidCount) * 100),
  };
}

/* Leaderboard platebni velocity napric klienty: kdo plati nejpomaleji.
   Serazeno od nejhorsiho prumeru - freelancer vidi na jednom miste, komu
   zkratit payment term nebo vyzadovat zalohu. Klienti bez uhrazenych faktur
   se nezobrazi (velocity null). */
export function clientsVelocityRanking(clients = [], invoices = []) {
  const rows = [];
  for (const c of Array.isArray(clients) ? clients : []) {
    if (!c || c.smazano || !c.id) continue;
    const v = clientPaymentVelocity(c.id, invoices);
    if (!v) continue;
    rows.push({
      clientId: c.id,
      name: text(c.jmeno || c.name) || "Unnamed client",
      ...v,
    });
  }
  rows.sort((a, b) => b.avgDaysToPay - a.avgDaysToPay);
  return rows;
}

/* Deposit coverage zakazky: kolik z sjednane zalohy uz je zafakturovano
   (a kolik z toho zaplaceno). Freelancer u finalni faktury musi vedet, o
   kolik ji snizit - jinak klient zaplati zalohu dvakrat. Deposits pozname
   podle ZAL ciselne rady nebo data.deposit priznaku. */
export function jobDepositCoverage(job, invoices = []) {
  const zaloha = Number(job && job.zaloha);
  const jobId = job && job.id;
  if (!jobId || !Number.isFinite(zaloha) || zaloha <= 0) {
    return { zaloha: 0, invoiced: 0, paid: 0, remaining: 0 };
  }
  let invoiced = 0;
  let paid = 0;
  for (const inv of Array.isArray(invoices) ? invoices : []) {
    if (!inv || inv.smazano) continue;
    if (inv.zakazka !== jobId) continue;
    const isDeposit =
      Boolean(inv.data && inv.data.deposit) ||
      String(inv.cislo || "").startsWith("ZAL ");
    if (!isDeposit) continue;
    const amt = Math.abs(Number(inv.castka) || 0);
    invoiced += amt;
    if (inv.stav === "paid" || Boolean(inv.zaplaceno)) paid += amt;
  }
  return {
    zaloha,
    invoiced: Math.round(invoiced),
    paid: Math.round(paid),
    remaining: Math.round(Math.max(0, zaloha - invoiced)),
  };
}

/* Stav finalni faktury fixed-price zakazky: je-li cena a kolik z ni uz
   zaplaceno (zalohy + finalni faktury). canIssue rika, ze tlacitko "Issue
   final invoice" ma smysl - zakazka ma cenu a neni pokryta zaplacenymi
   fakturami. remaining je castka pro novou finalni fakturu. */
export function finalInvoiceStatus(job, invoices = []) {
  const jobId = job && job.id;
  const rawCena = job && job.cena !== null && job.cena !== undefined && job.cena !== ""
    ? job.cena
    : job && job.data && job.data.cena !== null && job.data.cena !== undefined && job.data.cena !== ""
      ? job.data.cena
      : NaN;
  const rawPrice = Number(rawCena);
  const price = Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice : 0;
  let paidDeposits = 0;
  let paidOther = 0;
  if (jobId) {
    for (const inv of Array.isArray(invoices) ? invoices : []) {
      if (!inv || inv.smazano) continue;
      if (inv.zakazka !== jobId) continue;
      const isPaid = inv.stav === "paid" || Boolean(inv.zaplaceno);
      if (!isPaid) continue;
      const amt = Math.abs(Number(inv.castka) || 0);
      const isDeposit =
        Boolean(inv.data && inv.data.deposit) ||
        String(inv.cislo || "").startsWith("ZAL ");
      if (isDeposit) paidDeposits += amt;
      else paidOther += amt;
    }
  }
  const paidTotal = paidDeposits + paidOther;
  const remaining = Math.max(0, Math.round((price - paidTotal) * 100) / 100);
  return {
    price,
    paidDeposits,
    paidOther,
    paidTotal,
    remaining,
    canIssue: Boolean(jobId) && price > 0 && remaining > 0,
  };
}


/* Zalohova faktura zakazky, ktera uz existuje a neni smazana. Poznavame ji
   podle data.deposit priznaku nebo ZAL ciselne rady - stejne jako
   finalInvoiceStatus. Slouzi jako gating proti duplicitam: dva nezaplacene
   zalohove faktury k jedne zakazce nemaji legitimitni use case. */
export function jobDepositInvoice(jobId, invoices = []) {
  if (!jobId) return null;
  for (const inv of Array.isArray(invoices) ? invoices : []) {
    if (!inv || inv.smazano) continue;
    if (inv.zakazka !== jobId) continue;
    const isDeposit =
      Boolean(inv.data && inv.data.deposit) ||
      String(inv.cislo || "").startsWith("ZAL ");
    if (isDeposit) return inv;
  }
  return null;
}


/* Finalni faktura zakazky, ktera uz existuje a neni smazana. Poznavame ji
   podle data.finalInvoice priznaku, ktery invoiceFinal zapisuje. Stejny
   duplicitni pattern jako zalohy: nezaplacena finalni faktura existuje,
   ale canIssue pocita jen zaplacene - bez gate jde vystavit duplicita
   (E2E 2026-12: po vystaveni final zustalo tlacitko aktivni). */
export function jobFinalInvoice(jobId, invoices = []) {
  if (!jobId) return null;
  for (const inv of Array.isArray(invoices) ? invoices : []) {
    if (!inv || inv.smazano) continue;
    if (inv.zakazka !== jobId) continue;
    if (inv.data && inv.data.finalInvoice === true) return inv;
  }
  return null;
}

/* Dobropis (credit note): zaporna kopie faktury pro vraceni penez nebo
   snizeni rozsahu. Cesky pravni standard - dobropis ma vlastni ciselnou radu
   (DOB), zapornou castku a vazbu na puvodni fakturu. Bez nej freelancer
   musi mazat/editovat original, cimz se rozbije audit trail. */
export function buildCreditNote(original, { cislo, today, reason } = {}) {
  if (!original || !original.id) return null;
  if (!cislo || !today) return null;
  const castka = Number(original.castka);
  if (!Number.isFinite(castka) || castka === 0) return null;
  return {
    klient: original.klient || "",
    zakazka: original.zakazka || "",
    cislo,
    castka: -Math.abs(castka),
    vystaveno: today,
    splatnost: null,
    stav: "unpaid",
    zaplaceno: null,
    data: {
      ...(original.data || {}),
      creditNoteFor: original.id,
      creditReason: typeof reason === "string" && reason.trim() ? reason.trim() : null,
      deposit: undefined,
      /* FX: zkopirovana data obsahuji KLADNE castkaCzk puvodni faktury, ktere
         ma v accountantExport prednost pred zapornou castka - dobropis by se
         exportoval jako prijem (core review high #4). Prepnuti znamenka. */
      castkaCzk: typeof (original.data || {}).castkaCzk === "number" && Number.isFinite(original.data.castkaCzk)
        ? -Math.abs(original.data.castkaCzk)
        : (original.data || {}).castkaCzk,
      popis: "Credit note for " + (original.cislo || "invoice") + ((original.data && original.data.popis) ? " - " + original.data.popis : ""),
    },
  };
}

/* Jednorazova kopie faktury ("Duplicate"): freelancer casto fakturuje podobne
   castky temuz klientovi bez formalni retainer smlouvy - prepisovat rucne je
   zbytecna prace. NENI to recurring system (ten je contract-based, D110):
   kopie je plain jednorazovka bez vazeb. Proto se z data stripuji vsechny
   vazebni/stavove znacky - seriesOf/recurringFromContract by zanesly kopii
   do cizi serie, creditNoteFor by zretezilo dobropis. */
export function duplicateInvoice(original, { cislo, today } = {}) {
  if (!original || !original.id) return null;
  /* cislo muze byt prazdny string - formular duplicate prefill, kde se cislo
     prideli az pri ulozeni ze sekvence (kanonicky copy builder pro obe cesty,
     2026-12 unifikace). */
  if (typeof cislo !== "string" || !today) return null;
  const castka = Number(original.castka);
  if (!Number.isFinite(castka) || castka === 0) return null;
  const data = { ...(original.data && typeof original.data === "object" ? original.data : {}) };
  delete data.seriesOf;
  delete data.recurrence;
  delete data.recurringFromContract;
  delete data.recurringPeriod;
  delete data.creditNoteFor;
  delete data.creditReason;
  delete data.zaplaceno;
  delete data.reminderSentAt;
  delete data.reminderSent;
  delete data.sentAt;
  delete data.paidAt;
  delete data.deposit;
  delete data.depositInvoiceId;
  delete data.depositDeducted;
  /* Splatnost z offsetu kopirky (vystaveno->splatnost), fallback 14 dni. */
  let splatnost = null;
  const srcV = typeof original.vystaveno === "string" ? original.vystaveno.slice(0, 10) : null;
  const srcS = typeof original.splatnost === "string" ? original.splatnost.slice(0, 10) : null;
  const offsetMs = srcV && srcS ? Date.parse(srcS + "T00:00:00Z") - Date.parse(srcV + "T00:00:00Z") : NaN;
  const dny = Number.isFinite(offsetMs) ? Math.round(offsetMs / 86400000) : 14;
  const offset = dny > 0 && dny < 370 ? dny : 14;
  splatnost = new Date(Date.parse(today + "T00:00:00Z") + offset * 86400000).toISOString().slice(0, 10);
  return {
    klient: original.klient || "",
    zakazka: original.zakazka || "",
    cislo,
    castka,
    mena: typeof original.mena === "string" && original.mena ? original.mena : "CZK",
    vystaveno: today,
    splatnost,
    stav: "unpaid",
    zaplaceno: null,
    data,
  };
}

/* Dedukce zaplacene zalohy z finalni faktury: castka se snizi o zaplacenou
   cast zalohy a data nanesou odkaz na zalohovou fakturu. Bez teto funkce
   klient zaplati zalohu dvakrat - jednou predem a podruhe v plne finalni
   castce. Dedukuje se jen ZAPLACENA zaloha; nezaplacena se klientovi
   nebude odecitat, protoze jeste neexistuje jako penize. */
export function applyDepositDeduction(invoiceDraft, job, invoices = []) {
  if (!invoiceDraft || !job || !job.id) return invoiceDraft;
  if (invoiceDraft.zakazka !== job.id) return invoiceDraft;
  let deduction = 0;
  let depositInvoiceId = null;
  /* Consumption tracking: zaloha je pool pro zakazku, ktery se cca jednou.
     Drive se odecetla pri KAZDE nove fakture - druha finalni (nebo jakakoli
     dalsi rucni) pro stejnou zakazku by ji odecetla znovu a klient by zaplatil
     min, nez mel (E2E audit 2026-12). Zbyvajici pool = zaplacene zalohy minus
     uz odectene castky na drivejsich fakturach. */
  let alreadyDeducted = 0;
  for (const inv of Array.isArray(invoices) ? invoices : []) {
    if (!inv || inv.smazano) continue;
    if (inv.zakazka !== job.id) continue;
    const isDeposit =
      Boolean(inv.data && inv.data.deposit) || String(inv.cislo || "").startsWith("ZAL ");
    if (!isDeposit) {
      const used = inv.data && Number(inv.data.depositDeducted);
      if (Number.isFinite(used) && used > 0) alreadyDeducted += used;
      continue;
    }
    const paid = inv.stav === "paid" || Boolean(inv.zaplaceno);
    if (!paid) continue;
    deduction += Math.abs(Number(inv.castka) || 0);
    depositInvoiceId = inv.id;
  }
  deduction = Math.max(0, Math.round((deduction - alreadyDeducted) * 100) / 100);
  if (deduction <= 0) return invoiceDraft;
  const castka = Number(invoiceDraft.castka);
  if (!Number.isFinite(castka)) return invoiceDraft;
  const newCastka = Math.max(0, Math.round((castka - deduction) * 100) / 100);
  const popisBase = (invoiceDraft.data && invoiceDraft.data.popis) || "";
  return {
    ...invoiceDraft,
    castka: newCastka,
    data: {
      ...(invoiceDraft.data || {}),
      depositDeducted: deduction,
      depositInvoiceId,
      popis: popisBase + (popisBase ? " " : "") + "(deposit of " + deduction + " CZK deducted)",
    },
  };
}

/* Forecast opakovanych nakladu: kolik peněz odejde na predplatne v danych
   mesicich dopredu. Freelancer vidi, kolik burnu mu uteci, nez stihne dalsi
   prijem - klicove pro cashflow planovani. Monthly burn pro yearly predplatne
   pocita pomernou cast (castka/12), upcoming je rad schedule jednotlivych
   splatek. Smazane predplatne se ignoruji. */
export function recurringExpenseForecast(subscriptions = [], { months = 12, today } = {}) {
  const startDay = typeof today === "string" && /^\d{4}-\d{2}-\d{2}/.test(today)
    ? today.slice(0, 10)
    : localDate();
  const horizon = Math.max(1, Math.min(24, Number(months) || 12));
  const list = (Array.isArray(subscriptions) ? subscriptions : []).filter((s) => s && !s.smazano);

  let monthlyBurn = 0;
  const upcoming = [];
  for (const sub of list) {
    const cyklus = (sub.data && sub.data.cyklus) || sub.cyklus || "monthly";
    const amount = Math.abs(Number(sub.castka) || 0);
    if (!(amount > 0)) continue;
    monthlyBurn += cyklus === "yearly" ? amount / 12 : amount;

    /* Schedule jednotlivych splatek v horizontu: iterujeme dalsi datum
       dokud neprekroci konec horizontu. */
    let nextDate = text(sub.dalsi);
    if (!/^\d{4}-\d{2}-\d{2}/.test(nextDate)) continue;
    nextDate = nextDate.slice(0, 10);
    const endDate = new Date(startDay + "T00:00:00Z");
    endDate.setUTCMonth(endDate.getUTCMonth() + horizon);
    const endIso = endDate.toISOString().slice(0, 10);
    let guard = 0;
    while (nextDate <= endIso && guard < 40) {
      guard += 1;
      if (nextDate >= startDay) {
        upcoming.push({
          subscriptionId: sub.id,
          nazev: text(sub.nazev) || "Subscription",
          amount,
          date: nextDate,
        });
      }
      const step = new Date(nextDate + "T00:00:00Z");
      if (cyklus === "yearly") step.setUTCFullYear(step.getUTCFullYear() + 1);
      else step.setUTCMonth(step.getUTCMonth() + 1);
      const stepped = step.toISOString().slice(0, 10);
      if (stepped === nextDate) break;
      nextDate = stepped;
    }
  }
  upcoming.sort((a, b) => a.date.localeCompare(b.date));

  const plus30 = new Date(startDay + "T00:00:00Z");
  plus30.setUTCDate(plus30.getUTCDate() + 30);
  const end30 = plus30.toISOString().slice(0, 10);
  const next30DaysTotal = upcoming
    .filter((u) => u.date <= end30)
    .reduce((sum, u) => sum + u.amount, 0);

  const yearEnd = new Date(startDay + "T00:00:00Z");
  yearEnd.setUTCMonth(yearEnd.getUTCMonth() + 12);
  const endYear = yearEnd.toISOString().slice(0, 10);
  const yearTotal = upcoming
    .filter((u) => u.date <= endYear)
    .reduce((sum, u) => sum + u.amount, 0);

  return {
    monthlyBurn: Math.round(monthlyBurn),
    upcoming,
    next30DaysTotal: Math.round(next30DaysTotal),
    yearTotal: Math.round(yearTotal),
    horizonMonths: horizon,
  };
}

/* Aging report rows: per-invoice detail pro CSV export uctarne nebo collections.
   Kazdy nezaplaceny invoice dostane bucket (current/1-30/31-60/60+), daysOverdue
   a castku v CZK. Serazeno od nejstarsich pohledavek - ty se resi prvni. */
export function agingReportRows(invoices = [], todayStr = localDate(), payments = [], clients = []) {
  const today = parseUtcDate(todayStr) ? String(todayStr).slice(0, 10) : localDate();
  const clientById = new Map();
  for (const c of seznam(clients)) {
    if (c && c.id !== undefined && c.id !== null) {
      clientById.set(String(c.id), c);
    }
  }
  const rows = [];
  for (const inv of aktivni(invoices)) {
    if (jeZaplacenaFaktura(inv)) continue;
    /* Dobropis neni pohledavka - efekt se promitta do effective castky navazane
       faktury (stejne jako invoiceAging). Bez preskoceni export hlasi dobropis
       jako KLADNOU pohledavku a fakturu navic v hrube castce - po plnem
       dobropisu export 2000 misto nuly (core review high #2). */
    if (isCreditNote(inv)) continue;
    const grossRaw = amountInCzk(inv);
    /* Zbytek v mene faktury: effective (po dobropisech) minus znamenkove
       zapoctene platby - sdilena implementace s matcherem a forecastem. */
    const remaining = invoiceRemainingInOwnCurrency(inv, aktivni(payments), aktivni(invoices));
    let castkaCzk;
    let note = "";
    if (grossRaw === null) {
      /* FX faktura bez kurzu: z exportu drive tise vypadla a ucetni export
         podhodnotil pohledavky (core review high #3). Radi zahrneme s null
         castkou, puvodni menou a explicitni poznamkou - ucetni ji dohleda
         podle cisla dokladu. */
      if (remaining === null || remaining <= 0.009) continue;
      castkaCzk = null;
      note = "missing FX rate";
    } else {
      if (remaining === null || remaining <= 0.009) continue;
      const grossOwn = Math.abs(castka(inv));
      /* Implied rate gross/own - pro CZK presne 1, pro FX zamceny kurz.
         Zbytek v mene faktury prepocitany stejnym kurzem jako gross. */
      const rate = grossOwn > 0.009 ? Math.abs(grossRaw) / grossOwn : 1;
      castkaCzk = Math.round(remaining * rate * 100) / 100;
      if (!(castkaCzk > 0.009)) continue;
    }
    const due = datumSplatnosti(inv);
    let daysOverdue = 0;
    let bucket = "current";
    if (due) {
      daysOverdue = Math.max(0, diffCalendarDays(due, today) || 0);
      if (daysOverdue > 60) bucket = "60+";
      else if (daysOverdue > 30) bucket = "31-60";
      else if (daysOverdue > 0) bucket = "1-30";
    } else {
      bucket = "no due date";
    }
    const rawKlient = inv.klient || "";
    const matchedClient = rawKlient !== "" ? clientById.get(String(rawKlient)) : null;
    const klient = matchedClient
      ? text(matchedClient.jmeno || matchedClient.name) || rawKlient
      : rawKlient;
    rows.push({
      cislo: text(pole(inv, "cislo", "number", "invoiceNumber")) || inv.id || "",
      klient,
      vystaveno: text(pole(inv, "vystaveno", "issued", "issueDate")),
      splatnost: due || "",
      castkaCzk,
      mena: text((inv.data && (inv.data.mena || inv.data.currency)) || pole(inv, "mena", "currency")) || "CZK",
      daysOverdue,
      bucket,
      note,
    });
  }
  rows.sort((a, b) => b.daysOverdue - a.daysOverdue);
  return rows;
}

/* Sloupce aging CSV pro ucetni. toCSV cte objekty { key, label } - drive tu
   byly dvojice ["klic", "Label"], takze hlavicka i bunky vysly prazdne. */
export const AGING_EXPORT_COLUMNS = [
  { key: "cislo", label: "Invoice number" },
  { key: "klient", label: "Client" },
  { key: "vystaveno", label: "Issued" },
  { key: "splatnost", label: "Due date" },
  { key: "castkaCzk", label: "Amount CZK" },
  { key: "mena", label: "Currency" },
  { key: "daysOverdue", label: "Days overdue" },
  { key: "bucket", label: "Bucket" },
  /* Poznamka na konec - pridany sloupec meni jen trailing hodnotu radku,
     sloupcove/indexove parsery ucetnich zustanou funkcne. Prazdna u vetviny
     dokladu; "missing FX rate" u neocenitelne FX faktury. */
  { key: "note", label: "Note" },
];

/* Cely aging export jako CSV text: hlavicka plus radek na fakturu.
   Prazdny report vraci prazdny retezec, takze se nestahuje prazdny soubor. */
export function agingExportCSV(invoices = [], todayStr, payments = [], clients = []) {
  return toCSV(agingReportRows(invoices, todayStr, payments, clients), AGING_EXPORT_COLUMNS);
}

/* Duplicitni cisla faktur: ceske ucetnictvi vyzaduje unikatni cislo v rade
   a roce - kontrola FU nebo uctarna duplicitu odmitne. ZAL a DOB rady jsou
   separatni sekvence, takze se navzajem nelipsi. Vraci skupiny duplicit
   serazene podle cisla; smazane faktury se ignoruji (neblokuji reus cisla). */
export function duplicateInvoiceNumbers(invoices = []) {
  const groups = new Map();
  for (const inv of aktivni(invoices)) {
    const cislo = text(pole(inv, "cislo", "number", "invoiceNumber"));
    if (!cislo) continue;
    const key = cislo.trim().toUpperCase();
    if (!groups.has(key)) groups.set(key, { cislo, ids: [] });
    groups.get(key).ids.push(inv.id);
  }
  return [...groups.values()]
    .filter((g) => g.ids.length > 1)
    .sort((a, b) => a.cislo.localeCompare(b.cislo));
}

/* Client yearly summary: rocni prijmy per klient. Zaklad pro danove priznani
   (prijemce prijmu) a pro koncentracni riziko - freelancer zjisti jestli
   nezavisi na jednom klientovi pres 50 %. share je podil na celkovych prijmech
   v roce, serazeno desc podle castky. Platby bez klienta padaji do prazdneho
   bucketu - neztraceji se, uctarne se hlasi zvlast. */
export function clientYearlySummary(payments = [], year, jobs = [], invoices = []) {
  const targetYear = String(year || new Date().getFullYear());
  /* Platba vetsinou nema klienta primo - vazba jde pres zakazka (job id).
     Bez rozliseni pres jobs spadly takove platby do bucketu "" a UI ukazovalo
     "(no client) 100%" (audit vlna 24). Stejna konvence jako clientFinancials. */
  const jobClientById = new Map();
  for (const j of aktivni(jobs)) {
    if (j && j.id != null && j.klient) jobClientById.set(String(j.id), text(j.klient));
  }
  /* Druha cesta je pres fakturu: payment.data.faktura -> invoice.klient
     (nebo invoice.zakazka -> job.klient). Demo data i bezna fakturace vazi
     prijmove platby na faktury, ne na klienta primo. */
  const invoiceClientById = new Map();
  for (const inv of aktivni(invoices)) {
    if (!inv || inv.id == null) continue;
    const cid =
      inv.klient != null && inv.klient !== ""
        ? text(inv.klient)
        : inv.zakazka != null
          ? jobClientById.get(String(inv.zakazka)) || ""
          : "";
    if (cid) invoiceClientById.set(String(inv.id), cid);
  }
  const buckets = new Map();
  let totalAll = 0;
  for (const p of aktivni(payments)) {
    if (jeVydaj(p)) continue;
    const datum = datumPlatby(p);
    if (!datum || String(datum).slice(0, 4) !== targetYear) continue;
    const amount = amountInCzk(p);
    if (amount === null) continue;
    let klient = text(p.klient || "");
    if (!klient && p.zakazka != null) klient = jobClientById.get(String(p.zakazka)) || "";
    if (!klient && p.data && p.data.faktura != null && p.data.faktura !== "") {
      klient = invoiceClientById.get(String(p.data.faktura)) || "";
    }
    if (!buckets.has(klient)) buckets.set(klient, { klient, paidCzk: 0, paymentCount: 0 });
    const b = buckets.get(klient);
    b.paidCzk += Math.abs(amount);
    b.paymentCount += 1;
    totalAll += Math.abs(amount);
  }
  return [...buckets.values()]
    .map((b) => ({
      klient: b.klient,
      paidCzk: Math.round(b.paidCzk * 100) / 100,
      paymentCount: b.paymentCount,
      share: totalAll > 0 ? Math.round((b.paidCzk / totalAll) * 10000) / 100 : 0,
    }))
    .sort((a, b) => b.paidCzk - a.paidCzk);
}

/* Payment trend: plati klient stale pomaleji? Rozdeli zaplacene faktury na
   starsi a novejsi polovinu a porovna prumerne dny po splatnosti. Worsening
   = signal pro zkraceni splatnosti nebo vyssi zalohu na dalsi zakazku.
   Pod 2 zaplacenymi fakturami insufficient data - trend nelze rict. */
export function clientPaymentTrend(clientId, invoices = []) {
  const paid = aktivni(invoices)
    .filter((inv) => inv && inv.klient === clientId && jeZaplacenaFaktura(inv))
    .map((inv) => {
      const due = datumSplatnosti(inv);
      const paidAt = String(pole(inv, "zaplaceno", "datum", "date", "paidAt") || "").slice(0, 10);
      const daysLate = due && paidAt ? diffCalendarDays(due, paidAt) : null;
      return { vystaveno: text(pole(inv, "vystaveno", "issued", "issueDate")), daysLate };
    })
    .filter((row) => row.daysLate !== null)
    .sort((a, b) => String(a.vystaveno).localeCompare(String(b.vystaveno)));
  if (paid.length < 2) return { direction: "insufficient data", firstAvgLate: null, lastAvgLate: null, sampleSize: paid.length };
  const half = Math.max(1, Math.floor(paid.length / 2));
  const first = paid.slice(0, half);
  const last = paid.slice(-half);
  const avg = (rows) => Math.round((rows.reduce((s, r) => s + r.daysLate, 0) / rows.length) * 10) / 10;
  const firstAvgLate = avg(first);
  const lastAvgLate = avg(last);
  let direction = "stable";
  if (lastAvgLate - firstAvgLate >= 3) direction = "worsening";
  else if (firstAvgLate - lastAvgLate >= 3) direction = "improving";
  return { direction, firstAvgLate, lastAvgLate, sampleSize: paid.length };
}


/* invoicesDueSoon: nezaplacene faktury se splatnosti v okne [today, today +
   horizonDays]. Dashboard alert - co bude brzo splatne, klient, castka.
   FX bez dolozeneho kurzu: amountCzk null, faktura zustava v reportu.
   Serazeno od nejblizsi splatnosti. */
export function invoicesDueSoon(invoices = [], clients = [], options = {}) {
  const horizonDays = Number.isFinite(Number(options.horizonDays))
    ? Number(options.horizonDays)
    : 7;
  const today = options.today
    ? String(options.today).slice(0, 10)
    : localDate();
  const clientById = new Map();
  for (const client of aktivni(clients)) {
    if (client && client.id !== undefined && client.id !== null) {
      clientById.set(String(client.id), client);
    }
  }
  const rows = [];
  for (const invoice of aktivni(invoices)) {
    if (jeZaplacenaFaktura(invoice)) continue;
    const due = datumSplatnosti(invoice);
    if (!due || !jeKalendarniDatum(due)) continue;
    const daysUntilDue = diffCalendarDays(today, due);
    if (daysUntilDue === null || daysUntilDue < 0 || daysUntilDue > horizonDays) continue;
    const clientId = invoice.klient ?? invoice.client ?? null;
    const client = clientId !== null && clientId !== undefined
      ? clientById.get(String(clientId)) || null
      : null;
    const clientName = client
      ? String(client.jmeno || client.name || client.id)
      : clientId !== null && clientId !== undefined
        ? String(clientId)
        : "";
    rows.push({
      invoice,
      client,
      clientName,
      amount: castka(invoice),
      amountCzk: amountInCzk(invoice),
      dueDate: due,
      daysUntilDue,
    });
  }
  rows.sort((a, b) => a.daysUntilDue - b.daysUntilDue);
  return rows;
}

/* Dormant klienti: zaplacene income platby agregovane per klient. Klient je
 dormant, kdyz od posledni prijme platby ubehlo vic nez dormantDays dni.
 Freelancer tak vidi, ktere klienty ztraci - win-back prilezitost. Expense,
 smazane a bezklientske platby se ignoruji. */
export function dormantClients(payments = [], options = {}) {
  const dormantDays = Number.isFinite(options.dormantDays) ? options.dormantDays : 90;
  const today = parseUtcDate(options.today ? String(options.today).slice(0, 10) : localDate());
  if (!today) return [];
  const lastByClient = new Map();
  for (const p of payments) {
    if (!p || p.smazano || !p.klient) continue;
    if (jeVydaj(p)) continue;
    const paid = parseUtcDate(String(p.zaplaceno || "").slice(0, 10));
    if (!paid) continue;
    const key = String(p.klient);
    const prev = lastByClient.get(key);
    if (!prev || paid > prev) lastByClient.set(key, paid);
  }
  const result = [];
  for (const [clientId, lastDate] of lastByClient) {
    const daysSince = diffCalendarDays(lastDate.toISOString().slice(0, 10), today.toISOString().slice(0, 10));
    if (daysSince >= dormantDays) {
      result.push({
        clientId,
        lastPaymentAt: lastDate.toISOString().slice(0, 10),
        daysSinceLastPayment: daysSince,
      });
    }
  }
  return result.sort((a, b) => b.daysSinceLastPayment - a.daysSinceLastPayment);
}

/* Financial integrity report: cross-entity kontroly nad uloženými daty.
   Czech ucetni realita - orphan platby, duplicitni cisla a preplatky kazi
   danovou evidenci a agregace se pak tise lisi od banky. Ciste cteni,
   nic neopravuje - jen reportuje. */
export function financialIntegrityReport(invoices = [], payments = []) {
  const liveInvoices = new Map();
  for (const inv of invoices || []) {
    if (inv && !inv.smazano && inv.id != null) liveInvoices.set(String(inv.id), inv);
  }
  const orphanPayments = [];
  const paidByInvoice = new Map();
  for (const p of payments || []) {
    if (!p || p.smazano || jeVydaj(p)) continue;
    /* Vazba zije primarne v data.faktura (paymentFields normalizace), ale
       integrity report existuje prave pro nenormalizovana data - legacy/import
       zaznamy mohou mit top-level faktura, cteme oboji. */
    const rawRef = p.data && p.data.faktura != null && p.data.faktura !== "" ? p.data.faktura
      : p.faktura != null && p.faktura !== "" ? p.faktura
      : null;
    const ref = rawRef != null ? String(rawRef) : null;
    if (!ref) continue;
    if (!liveInvoices.has(ref)) {
      orphanPayments.push({ paymentId: p.id != null ? String(p.id) : null, invoiceRef: ref, castka: castka(p) });
      continue;
    }
    paidByInvoice.set(ref, (paidByInvoice.get(ref) || 0) + castka(p));
  }
  const duplicateNumbers = duplicateInvoiceNumbers(invoices);
  const overpaid = [];
  for (const [invoiceId, paid] of paidByInvoice) {
    const inv = liveInvoices.get(invoiceId);
    const total = castka(inv);
    if (total > 0 && paid > total + 0.01) {
      overpaid.push({ invoiceId, cislo: inv.cislo || null, total, paid, excess: Math.round((paid - total) * 100) / 100 });
    }
  }
  /* R5 invariant #4: zaplaceno pred vystavenim je chronologicky nesmysl -
     nejcasteji preklep v datu, ktery zatlaci aging i cashflow agregace. */
  const paidBeforeIssued = [];
  for (const inv of liveInvoices.values()) {
    const issued = String(inv.vystaveno || (inv.data && inv.data.vystaveno) || "").slice(0, 10);
    const paid = String(inv.zaplaceno || "").slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(issued) && /^\d{4}-\d{2}-\d{2}$/.test(paid) && paid < issued) {
      paidBeforeIssued.push({ invoiceId: String(inv.id), cislo: inv.cislo || null, vystaveno: issued, zaplaceno: paid });
    }
  }
  return {
    orphanPayments,
    duplicateNumbers,
    overpaid,
    paidBeforeIssued,
    issueCount: orphanPayments.length + duplicateNumbers.length + overpaid.length + paidBeforeIssued.length,
  };
}

/* Pausalni vs skutecne vydaje: porovnani pro OSVC ve vydajovem pausalu
   (60 % volna zivnost, 80 % remeslna, 40 % nektera povolani, 30 % najem).
   Danova sazba 15 %, sleva na poplatnika se pro porovnani metod zanedbava
   - je stejna pro obe metody, takze na relativni vysledek nema vliv.
   breakEvenRatio = podil skutecnych vydaju na prijmech; pri pausalu nad tuto
   hodnotu se pausal vyplati, pod ni skutecne vydaje. FX platby bez zamceneho
   kurzu se preskakuji, smazane zaznamy se ignoruji. */
export function expenseRatioComparison(payments = [], options = {}) {
  const year =
    typeof options.year === "string" && /^\d{4}$/.test(options.year)
      ? options.year
      : String(options.year || localDate().slice(0, 4));
  const ratio = Number.isFinite(options.ratio) && options.ratio >= 0 ? options.ratio : 0.6;
  let income = 0;
  let actualExpenses = 0;
  for (const p of seznam(payments)) {
    if (!p || p.smazano) continue;
    const datum = datumPlatby(p);
    if (!datum || datum.slice(0, 4) !== year) continue;
    const converted = amountInCzk(p);
    if (converted === null) continue;
    if (jeVydaj(p)) {
      actualExpenses += Math.abs(converted);
    } else {
      income += Math.abs(converted);
    }
  }
  income = Math.round(income * 100) / 100;
  actualExpenses = Math.round(actualExpenses * 100) / 100;
  const flatExpenses = Math.round(income * ratio * 100) / 100;
  const taxableBaseActual = Math.max(0, Math.round((income - actualExpenses) * 100) / 100);
  const taxableBaseFlat = Math.max(0, Math.round((income - flatExpenses) * 100) / 100);
  const taxActual = taxableBaseActual * 0.15;
  const taxFlat = taxableBaseFlat * 0.15;
  const taxDiff = Math.round(Math.abs(taxActual - taxFlat) * 100) / 100;
  let recommendation = "insufficient-data";
  if (income > 0) {
    recommendation = actualExpenses < flatExpenses ? "flat" : "actual";
  }
  const breakEvenRatio =
    income > 0 ? Math.round((actualExpenses / income) * 1000) / 1000 : null;
  return {
    income,
    actualExpenses,
    flatExpenses,
    ratio,
    taxableBaseActual,
    taxableBaseFlat,
    taxDiff,
    recommendation,
    breakEvenRatio,
  };
}

/* Sliby plateb/ukonu - signal pro Dashboard. Otevrene sliby (splneno = null)
   deli na overdue (termin pred today) a dueSoon (termin do horizonDays dopredu).
   Splnene se pocitaji jen prosumu. Sliby bez terminu jsou open bez signalu. */
export function promisesDueSignal(promises = [], options = {}) {
  const today = options && options.today ? String(options.today).slice(0, 10) : localDate();
  const horizon = Number.isFinite(Number(options && options.horizonDays)) ? Number(options.horizonDays) : 7;
  const overdue = [];
  const dueSoon = [];
  let done = 0;
  let open = 0;
  for (const p of seznam(promises)) {
    if (!p || p.smazano) continue;
    if (p.splneno) {
      done += 1;
      continue;
    }
    open += 1;
    const termin = p.termin ? String(p.termin).slice(0, 10) : null;
    if (!termin) continue;
    if (termin < today) {
      overdue.push({ ...p, daysOverdue: diffCalendarDays(termin, today) });
    } else if (diffCalendarDays(today, termin) <= horizon) {
      dueSoon.push({ ...p, daysLeft: diffCalendarDays(today, termin) });
    }
  }
  return { overdue, dueSoon, open, done, total: open + done };
}

/* Extrakce castky z nazvu souboru vydajoveho dokladu - pomucka pri rucnim
   zadavani vydaju. Hleda cislo pred klicovym slovem nebo za pomlckou/podtrzitkem,
   ignoruje datove vzory (2026-12-01) aby rok nevypadal jako castka. */
export function extractAmountFromFilename(filename) {
  const name = String(filename || "").toLowerCase();
  if (!name) return null;
  /* Odstranit datove vzory YYYY-MM-DD a YYYYMMDD - rok/mesic/den nejsou castka */
  const withoutDates = name
    .replace(/\d{4}-\d{2}-\d{2}/g, " ")
    .replace(/\d{8}/g, " ");
  /* 1) cislo tesne pred menou/jednotkou: 12500czk, 599kc, 100eur, 50usd */
  const currencyMatch = withoutDates.match(/(\d+(?:[.,]\d{1,2})?)\s*(?:czk|kc|eur|usd)\b/);
  if (currencyMatch) {
    const n = Number(currencyMatch[1].replace(",", "."));
    if (Number.isFinite(n) && n > 0) return n;
  }
  /* 2) cislo za pomlckou/podtrzitkem: doklad-599.pdf, scan_1250.50.pdf */
  const suffixMatch = withoutDates.match(/[-_](\d+(?:[.,]\d{1,2})?)(?:\.|\s|$)/);
  if (suffixMatch) {
    const n = Number(suffixMatch[1].replace(",", "."));
    /* filtr: samostatne 4ciferne cislo muze byt rok nebo mesic - jen kdyz
       ma desetinnou cast nebo je realne velke */
    if (Number.isFinite(n) && n > 0 && (suffixMatch[1].includes(".") || suffixMatch[1].includes(",") || n < 100 || n >= 1000 || !/^\d{4}$/.test(suffixMatch[1]))) {
      return n;
    }
  }
  return null;
}

/* Stress test cash flow: jak dlouho freelancer prezije bez jakehokoliv prijmu.
   Runway = aktualni balance / prumerny mesicni vydaj. Klasicky startup runway
   prepocet pro solo freelancera - ranny signal ze je cas hledat praci. */
export function cashFlowStressTest(payments = [], options = {}) {
  const today = options.today || localDate();
  const balanceCzk = Number.isFinite(options.balanceCzk) ? options.balanceCzk : 0;

  /* Prumerny mesicni vydaj z poslednich 3 mesicu - aktualni trend, ne historie */
  const expenses = [];
  for (const p of Array.isArray(payments) ? payments : []) {
    if (!p || p.smazano) continue;
    const isExpense = ["expense", "vydaj", "out", "naklad", "debit"].includes(String(p.druh || "").toLowerCase()) || Number(p.castka) < 0;
    if (!isExpense) continue;
    const amt = Math.abs(Number(p.castka) || 0);
    if (amt <= 0) continue;
    const date = String(p.zaplaceno || p.datum || "").slice(0, 7); /* YYYY-MM */
    if (!date) continue;
    expenses.push({ month: date, amount: amt });
  }
  if (expenses.length === 0) {
    return { runwayMonths: null, monthlyExpenses: 0, status: "safe", survivalDate: null, balanceCzk };
  }

  /* Agregace per mesic, posledni 3 unikatni mesice */
  const byMonth = {};
  for (const e of expenses) {
    byMonth[e.month] = (byMonth[e.month] || 0) + e.amount;
  }
  const months = Object.keys(byMonth).sort().slice(-3);
  const monthlyExpenses = months.reduce((sum, m) => sum + byMonth[m], 0) / Math.max(1, months.length);

  if (monthlyExpenses <= 0) {
    return { runwayMonths: null, monthlyExpenses: 0, status: "safe", survivalDate: null, balanceCzk };
  }

  /* Zaporna balance nema smysl jako zaporny runway - uz jsi v minusu, runway je 0. */
  const runwayMonths = Math.max(0, Math.round((balanceCzk / monthlyExpenses) * 10) / 10);
  /* survival date = dnes + runway mesicu */
  const d = new Date(today + "T12:00:00");
  d.setMonth(d.getMonth() + Math.floor(runwayMonths));
  d.setDate(d.getDate() + Math.round((runwayMonths % 1) * 30));
  const survivalDate = d.toISOString().slice(0, 10);

  /* status: critical <2 mesice, warning <4, watch <6, safe nad */
  const status = runwayMonths < 2 ? "critical" : runwayMonths < 4 ? "warning" : runwayMonths < 6 ? "watch" : "safe";
  return { runwayMonths, monthlyExpenses: Math.round(monthlyExpenses), status, survivalDate, balanceCzk };
}


/* Koncentracni riziko klientu - vlna 16. Freelancer s jednim dominantnim
   klientem nad 50 % prijmu riskuje okamzitou krizi pri jeho ztrate a navic
   to muze smovat k problematice tzv. svarc-systemu (skryte zamestnani).
   Pocita podily zaplacenych faktur za poslednich 12 mesicu vuci today,
   HHI (Herfindahl index, soucet ctvercu podilu v %, skala 0-10000) jako
   ukazatel diverzifikace. Hranice: low < 30, medium 30-50, high nad 50,
   critical nad 70 procent. Bez dat null. */
export function clientConcentrationRisk(invoices = [], clients = [], options = {}) {
  const today = options && options.today ? String(options.today).slice(0, 10) : localDate();
  const cutoffDate = parseUtcDate(today);
  if (!cutoffDate) return null;
  cutoffDate.setUTCMonth(cutoffDate.getUTCMonth() - 12);
  const cutoff = cutoffDate.toISOString().slice(0, 10);

  const clientById = new Map();
  for (const client of aktivni(clients)) {
    if (client && client.id !== undefined && client.id !== null) {
      clientById.set(String(client.id), client);
    }
  }

  const perClient = new Map();
  let total = 0;
  for (const inv of aktivni(invoices)) {
    if (!jeZaplacenaFaktura(inv)) continue;
    const paidAt = datumPlatby(inv);
    if (!paidAt || paidAt < cutoff || paidAt > today) continue;
    const amt = Math.abs(castkaCzk(inv));
    if (!Number.isFinite(amt) || amt <= 0) continue;
    const key = inv.klient !== undefined && inv.klient !== null ? String(inv.klient) : "?";
    perClient.set(key, (perClient.get(key) || 0) + amt);
    total += amt;
  }

  if (total <= 0 || perClient.size === 0) return null;

  let topId = null;
  let topAmount = 0;
  let hhi = 0;
  for (const [id, amount] of perClient) {
    const share = (amount / total) * 100;
    hhi += share * share;
    if (amount > topAmount) {
      topAmount = amount;
      topId = id;
    }
  }

  const topShare = Math.round((topAmount / total) * 1000) / 10;
  const client = topId !== null ? clientById.get(String(topId)) || null : null;
  const topName = client
    ? String(client.jmeno || client.name || topId)
    : topId === "?"
      ? "Unknown client"
      : String(topId);

  let riskLevel = "low";
  if (topShare > 70) riskLevel = "critical";
  else if (topShare > 50) riskLevel = "high";
  else if (topShare >= 30) riskLevel = "medium";

  const shareRounded = Math.round(topShare);
  let recommendation;
  if (riskLevel === "critical") {
    recommendation =
      "Critical concentration - top client " + topName + " represents " + shareRounded +
      "% of revenue. A single client this dominant may also raise svarc-system concerns; diversify urgently.";
  } else if (riskLevel === "high") {
    recommendation =
      "Consider diversifying - top client " + topName + " represents " + shareRounded + "% of revenue.";
  } else if (riskLevel === "medium") {
    recommendation =
      "Moderate concentration - top client " + topName + " represents " + shareRounded +
      "% of revenue. Keep building other client relationships.";
  } else {
    recommendation =
      "Revenue is well diversified across " + perClient.size + " clients.";
  }

  return {
    topClient: { id: topId, name: topName, share: topShare, amount: Math.round(topAmount * 100) / 100 },
    riskLevel,
    hhi: Math.round(hhi),
    clientCount: perClient.size,
    recommendation,
  };
}

/* Aging acceleration: linear regrese daysLate v case per klient. Pozitivni
   slope znamena, ze klient plati kazdou dalsi fakturou pozdeji - nejnebezpecnejsi
   signal, eskalace typicky konci nezaplacenim. Na rozdil od aging snapshotu
   (staticky pohled) zachytuje dynamiku zhorsovani.
   x = poradi zaplacene faktury (0, 1, 2...), y = daysLate vuci splatnosti.
   Pod 2 zaplacenymi fakturami slope nelze rict - insufficient data.
   riskScore = slope * confidence (rostouci s poctem vzorku, cap 4 faktury),
   serazeno od nejvyssiho rizika. */
export function clientAgingAcceleration(invoices = [], clients = [], options = {}) {
  const threshold = Number.isFinite(Number(options.threshold))
    ? Number(options.threshold)
    : 0.5;
  const clientById = new Map();
  for (const client of aktivni(clients)) {
    if (client && client.id !== undefined && client.id !== null) {
      clientById.set(String(client.id), client);
    }
  }
  const perClient = new Map();
  for (const inv of aktivni(invoices)) {
    if (!inv || !jeZaplacenaFaktura(inv)) continue;
    const clientId = inv.klient ?? inv.client ?? null;
    if (clientId === null || clientId === undefined) continue;
    const due = datumSplatnosti(inv);
    const paidAt = String(pole(inv, "zaplaceno", "datum", "date", "paidAt") || "").slice(0, 10);
    if (!due || !paidAt) continue;
    const daysLate = diffCalendarDays(due, paidAt);
    if (daysLate === null) continue;
    const vystaveno = text(pole(inv, "vystaveno", "issued", "issueDate")) || due;
    const key = String(clientId);
    if (!perClient.has(key)) perClient.set(key, []);
    perClient.get(key).push({ vystaveno: String(vystaveno), paidAt, daysLate });
  }
  const rows = [];
  for (const [clientKey, list] of perClient.entries()) {
    list.sort((a, b) => {
      const byIssued = a.vystaveno.localeCompare(b.vystaveno);
      return byIssued !== 0 ? byIssued : a.paidAt.localeCompare(b.paidAt);
    });
    const invoiceCount = list.length;
    const client = clientById.get(clientKey) || null;
    const clientName = client
      ? String(client.jmeno || client.name || client.id)
      : clientKey;
    const avgDaysLate = Math.round((list.reduce((s, r) => s + r.daysLate, 0) / invoiceCount) * 10) / 10;
    let slope = null;
    let trend = "insufficient data";
    let riskScore = 0;
    if (invoiceCount >= 2) {
      /* least squares pres indexy 0..n-1; x je poradi faktury, ne kalendarni cas,
         aby slope cetl primo "dny navic za fakturu" */
      const n = invoiceCount;
      let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
      for (let i = 0; i < n; i++) {
        sumX += i;
        sumY += list[i].daysLate;
        sumXY += i * list[i].daysLate;
        sumXX += i * i;
      }
      const denom = n * sumXX - sumX * sumX;
      const rawSlope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
      slope = Math.round(rawSlope * 100) / 100;
      if (slope >= threshold) trend = "worsening";
      else if (slope <= -threshold) trend = "improving";
      else trend = "stable";
      const confidence = Math.min(1, invoiceCount / 4);
      riskScore = Math.round(slope * confidence * 100) / 100;
    }
    rows.push({
      clientId: clientKey,
      clientName,
      slope,
      avgDaysLate,
      trend,
      riskScore,
      invoiceCount,
    });
  }
  return rows.sort((a, b) => b.riskScore - a.riskScore);
}

/* Vlna 18 - client lifetime value prediction. CLV historicky (soucet zaplaceneho)
   je minulost; prediction odhaduje budouci hodnotu: prumerny mesicni revenue
   krat ocekavany zbyvajici lifespan. Pomaha prioritizovat - klient s 20k/mesic
   a 24m lifespan je worth 480k, ne jen jeho aktualni faktura.
   Konzervativni pravidla:
   - active (platba do 3 mesicu): predicted = avgMonthly * (lifespan + 12)
   - dormant (3-6 mesicu) a churned (6+ mesicu): jen historicka hodnota,
     zadny optimisticky bonus navic
   lifespan v mesicich = prvni az posledni zaplacena faktura (dny / 30.44).
   Novy klient s jedinou fakturou ma lifespan 0; avgMonthly se pak deli
   minimalni hodnotou 1, aby slo o mesicni run-rate, ne nulu. */
export function clientLifetimeValue(invoices = [], clients = [], options = {}) {
  const today = String(options.today || localDate()).slice(0, 10);
  const clientById = new Map();
  for (const client of aktivni(clients)) {
    if (client && client.id !== undefined && client.id !== null) {
      clientById.set(String(client.id), client);
    }
  }
  const perClient = new Map();
  for (const inv of aktivni(invoices)) {
    if (!inv) continue;
    /* schema envelope: legacy data maji top-level pole, novejsi zaznamy data.* -
       zaplaceni proto urcujeme s fallbackem na obe urovne */
    const data = inv.data && typeof inv.data === "object" ? inv.data : {};
    const envStatus = String(data.stav || inv.stav || data.status || inv.status || "").toLowerCase();
    const envPaid = Boolean(data.zaplaceno || inv.zaplaceno || inv.paidAt || data.paidAt);
    const isPaid = envStatus === "paid" || envStatus === "zaplaceno" || (envPaid && envStatus !== "unpaid" && envStatus !== "nezaplaceno");
    if (!isPaid) continue;
    const clientId = data.klient ?? inv.klient ?? data.client ?? inv.client ?? null;
    if (clientId === null || clientId === undefined) continue;
    /* amountInCzk cte castku top-level; envelope zaznamy proto predvyplnime */
    const shim = inv.castka === undefined && inv.amount === undefined && data.castka !== undefined
      ? { ...inv, castka: data.castka }
      : inv;
    const amount = amountInCzk(shim);
    if (amount === null || amount <= 0) continue;
    const rawDate = data.zaplaceno || inv.zaplaceno || inv.paidAt || data.vystaveno || inv.vystaveno || data.datum || inv.datum || inv.date || "";
    const dateStr = String(rawDate).slice(0, 10);
    if (!jeKalendarniDatum(dateStr)) continue;
    const key = String(clientId);
    if (!perClient.has(key)) perClient.set(key, []);
    perClient.get(key).push({ date: dateStr, amount });
  }
  const rows = [];
  for (const [clientKey, list] of perClient.entries()) {
    list.sort((a, b) => a.date.localeCompare(b.date));
    const first = list[0].date;
    const last = list[list.length - 1].date;
    const historicalRevenue = Math.round(list.reduce((s, r) => s + r.amount, 0) * 100) / 100;
    const lifespanDays = diffCalendarDays(first, last);
    const lifespanMonths = Math.round((lifespanDays / 30.44) * 10) / 10;
    const avgMonthlyRevenue = Math.round((historicalRevenue / Math.max(lifespanMonths, 1)) * 100) / 100;
    const daysSinceLast = diffCalendarDays(last, today);
    let status = "dormant";
    if (daysSinceLast !== null && daysSinceLast <= 92) status = "active";
    else if (daysSinceLast !== null && daysSinceLast >= 183) status = "churned";
    let predictedClv;
    if (status === "active" && list.length >= 2) {
      /* Projekce jen s dukazem recurrence: 2+ zaplacene faktury. Klient s jedinou
         fakturou nema zadny run-rate dukaz - jednorazovy web za 24k neni mesicni
         prijem a predikce 288k by klamala prioritizaci (nalezeno QA sweepem
         2026-12-09). Single-invoice active klient dostane historickou hodnotu. */
      predictedClv = Math.round(avgMonthlyRevenue * (lifespanMonths + 12) * 100) / 100;
    } else {
      /* churned i dormant klient dostane jen historickou hodnotu - predikce
         nikdy nesnizi cislo pod to, co klient uz realne zaplatil */
      predictedClv = historicalRevenue;
    }
    const client = clientById.get(clientKey) || null;
    const clientName = client
      ? String(client.jmeno || client.name || (client.data && client.data.jmeno) || client.id)
      : clientKey;
    rows.push({
      clientId: clientKey,
      clientName,
      historicalRevenue,
      lifespanMonths,
      avgMonthlyRevenue,
      predictedClv,
      status,
      invoiceCount: list.length,
    });
  }
  return rows.sort((a, b) => b.predictedClv - a.predictedClv);
}

/* Detekce duplicitnich klientu - freelancer casto zada "Firma ABC" a pozdeji
   "Firma ABC s.r.o." jako dva klienty, cimz se rozpadne reporting a CRM historie.
   Signaly: normalizovany nazev (bez legal suffixu) nebo sdileny email. */
function normalizeClientName(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/[.,]/g, "")
    /* Ceske pravni formy a bezne zkratky - nejsou soucast identity firmy */
    .replace(/\b(sro|s r o|as|a s|ks|k s|vos|v o s|spol|cz|ltd|gmbh|inc)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function duplicateClientCandidates(clients = []) {
  const rows = Array.isArray(clients) ? clients : [];
  const active = rows.filter((c) => c && c.id && !c.smazano);
  const pairs = [];
  /* O(n^2) je vporadku - freelancer ma desitky klientu, ne miliony */
  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      const a = active[i];
      const b = active[j];
      /* Email match je silnejsi signal - dve ruzne firmy nesdili firemni email */
      const emailA = String((a.data && a.data.email) || a.email || "").toLowerCase().trim();
      const emailB = String((b.data && b.data.email) || b.email || "").toLowerCase().trim();
      if (emailA && emailB && emailA === emailB) {
        pairs.push({ ids: [a.id, b.id], names: [a.jmeno || a.name || "", b.jmeno || b.name || ""], similarity: 1, reason: "email" });
        continue;
      }
      /* Nazev: normalizovana shoda nebo jeden obsahuje druhy */
      const nameA = normalizeClientName(a.jmeno || a.name);
      const nameB = normalizeClientName(b.jmeno || b.name);
      if (!nameA || !nameB) continue;
      const exact = nameA === nameB;
      const contains = nameA.length >= 4 && nameB.length >= 4 && (nameA.includes(nameB) || nameB.includes(nameA));
      if (exact || contains) {
        const similarity = exact ? 0.95 : Math.min(nameA.length, nameB.length) / Math.max(nameA.length, nameB.length);
        pairs.push({ ids: [a.id, b.id], names: [a.jmeno || a.name || "", b.jmeno || b.name || ""], similarity: Math.round(similarity * 100) / 100, reason: "name" });
      }
    }
  }
  return pairs;
}

/* Prazdna hodnota pro merge strategii poli klienta - null/undefined/prazdny
   retezec (i whitespace). Nula je platna hodnota (paymentTermDays 0). */
function jePrazdnePole(value) {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim() === "";
  return false;
}

/* Vazby zaznamu na klienta napric kolekcemi. Zdroj pravdy pro vyzkum
   (cteni create/update cest ve store a formularech):
   - top-level klient: jobs, invoices, promises, contracts, proposals,
     activities, contacts a cast payments zapisuji cizi klic primo na radek
   - data.klient: payments ho nese vnoreny, growth formulare (proposals,
     contracts, promises) ho zrcadli do data
   - data.convertedClientId: leads - ukazatel na klienta vznikleho konverzi,
     pri merge musi ukazovat na prezivsiho, jinak revert konverze saha
     na tombstone.
   Rekord se pocita jednou, i kdyz referencuje obema cestami zaroven. */
const KLIENT_NESTED_KEYS = ["klient", "convertedClientId"];

function recordReferencesClient(rec, clientIdStr) {
  if (!rec || rec.id == null || rec.smazano) return false;
  if (rec.klient != null && String(rec.klient) === clientIdStr) return true;
  const data = rec.data;
  if (data && typeof data === "object") {
    for (const key of KLIENT_NESTED_KEYS) {
      if (data[key] != null && String(data[key]) === clientIdStr) return true;
    }
  }
  return false;
}

/* Pocet vazeb klienta per kolekce - pro merge dialog, kde uzivatel vidi,
   kolik historie ktery zaznam nese (keep vetsinou ten s vice vazbami).
   Smazane zaznamy se nepocitaji. */
export function clientLinkCounts(clientId, collections = {}) {
  const idStr = String(clientId ?? "");
  const byCollection = {};
  let total = 0;
  if (idStr === "") return { total, byCollection };
  for (const [collection, rows] of Object.entries(collections || {})) {
    if (collection === "clients" || !Array.isArray(rows)) continue;
    let count = 0;
    for (const rec of rows) {
      if (recordReferencesClient(rec, idStr)) count += 1;
    }
    if (count > 0) {
      byCollection[collection] = count;
      total += count;
    }
  }
  return { total, byCollection };
}

/* Merge duplicitnich klientu: cisty plan zmen, zadne mutace. Volajici
   (Insights data-quality panel) plan aplikuje pres store updateRecord/
   removeRecord. Vraci null pro neplatny pozadavek (stejne id, chybejici
   klient). Jinak:
   - clientPatch: patch keep klienta - neprazdne pole keep vyhrava, prazdne
     se doplni z drop (top-level jmeno/kontakt/mesto/poznamka/name/email
     a vsechny klice v data). Null kdyz neni co doplnovat.
   - updates: seznam { collection, id, patch } pro kazdy zaznam
     referencujici drop klienta - prelinkuje na keepId.
   - relinkedCount: pocet prelinkovanych zaznamu (pro toast).
   Drop klienta maze volajici tombstone flow (removeRecord) - plan nese
   jen dropId. */
export function mergeClients(keepId, dropId, collections = {}) {
  const keepStr = String(keepId ?? "");
  const dropStr = String(dropId ?? "");
  /* Merge klienta sam se sebou je zakazany - znicil by zaznam bez efektu. */
  if (keepStr === "" || dropStr === "" || keepStr === dropStr) return null;
  const clients = Array.isArray(collections && collections.clients) ? collections.clients : [];
  const keep = clients.find((c) => c && !c.smazano && String(c.id) === keepStr) || null;
  const drop = clients.find((c) => c && !c.smazano && String(c.id) === dropStr) || null;
  if (!keep || !drop) return null;

  /* Pole klienta: keep vyhrava, prazdne doplni drop. */
  const patch = {};
  for (const key of ["jmeno", "kontakt", "mesto", "poznamka", "name", "email"]) {
    if (jePrazdnePole(keep[key]) && !jePrazdnePole(drop[key])) patch[key] = drop[key];
  }
  const keepData = keep.data && typeof keep.data === "object" ? keep.data : {};
  const dropData = drop.data && typeof drop.data === "object" ? drop.data : {};
  const mergedData = { ...keepData };
  let dataChanged = false;
  for (const [key, value] of Object.entries(dropData)) {
    if (jePrazdnePole(mergedData[key]) && !jePrazdnePole(value)) {
      mergedData[key] = value;
      dataChanged = true;
    }
  }
  /* updateRecord melge patch plytce - data se nahradi cele, proto patch
     nese kompletni slouceny objekt. */
  if (dataChanged) patch.data = mergedData;
  const clientPatch = Object.keys(patch).length > 0 ? patch : null;

  /* Prelinkovani vsech zaznamu napric kolekcemi. Skenuji se vsechny
     kolekce krome clients - genericky, at zadna budouci kolekce
     neunikne. */
  const updates = [];
  for (const [collection, rows] of Object.entries(collections || {})) {
    if (collection === "clients" || !Array.isArray(rows)) continue;
    for (const rec of rows) {
      if (!recordReferencesClient(rec, dropStr)) continue;
      const recPatch = {};
      if (rec.klient != null && String(rec.klient) === dropStr) recPatch.klient = keepId;
      const data = rec.data && typeof rec.data === "object" ? rec.data : null;
      if (data) {
        let dataPatch = null;
        for (const key of KLIENT_NESTED_KEYS) {
          if (data[key] != null && String(data[key]) === dropStr) {
            dataPatch = { ...(dataPatch || data), [key]: keepId };
          }
        }
        if (dataPatch) recPatch.data = dataPatch;
      }
      if (Object.keys(recPatch).length > 0) {
        updates.push({ collection, id: rec.id, patch: recPatch });
      }
    }
  }
  return { keepId, dropId, clientPatch, updates, relinkedCount: updates.length };
}

/* Partial credit note: dobropis jen casti faktury - realita je sleva
   po dokonceni (reklamace jedne polozky) nebo kompenzace za zpozdeni.
   Plny dobropis ma vlastni workflow (buildCreditNote), proto se plna
   castka tady zamita. Bez partial creditu aging a revenue report ukazuji
   puvodni castku, kterou klient nikdy nezaplati. */
export function partialCreditNote(invoice, amount, { cislo, today, reason, invoices } = {}) {
  if (!invoice || !invoice.id || invoice.smazano) return null;
  if (!cislo || !today) return null;
  const castkaFaktury = Math.abs(Number((invoice.data && (invoice.data.castka ?? invoice.data.amount)) || castka(invoice)) || 0);
  const amt = Number(amount);
  if (!Number.isFinite(amt) || amt <= 0) return null;
  if (!(castkaFaktury > 0)) return null;
  /* Plna castka patri do full-credit workflow (buildCreditNote) - dve
     rady by si rozbily audit trail a statistiky. */
  if (amt >= castkaFaktury) return null;
  /* Invariant: soucet vsech aktivnich dobropisu k fakture nesmi prekrocit
     jeji hrubou castku. Dva partialy po 800 na fakture 1000 = kredit 1600,
     prebytek 600 aging tise vynuluje a nikdo se nedozvi (core review #9).
     invoices je optional - bez nej se validace preskoci (zpetna kompatibilita
     calleru), UI ji vzdy predava. */
  if (Array.isArray(invoices)) {
    const credited = creditNotesTotalFor(invoice, invoices);
    const creditable = Math.round((castkaFaktury - credited) * 100) / 100;
    if (amt > creditable + 0.009) return null;
  }
  const rounded = Math.round(amt * 100) / 100;
  return withNegativeCzk({
    klient: invoice.klient || (invoice.data && invoice.data.klient) || "",
    zakazka: invoice.zakazka || (invoice.data && invoice.data.zakazka) || "",
    cislo,
    castka: -rounded,
    vystaveno: today,
    splatnost: null,
    stav: "unpaid",
    zaplaceno: null,
    data: {
      ...(invoice.data && typeof invoice.data === "object"
        /* FX retezec (kurzCzk/kurzDatum/kurzProDatum) musi prezit - bez nej
           accountantExport nema cim prevest dobropis do CZK a 40 EUR pri
           kurzu 25 exportuje jako -40 CZK misto -1000 (core review high #4). */
        ? Object.fromEntries(Object.entries(invoice.data).filter(([k]) => ["mena", "kurz", "kurzCzk", "kurzDatum", "kurzProDatum", "dic", "ic", "duzp", "misto"].includes(k)))
        : {}),
      creditNoteFor: invoice.id,
      creditReason: typeof reason === "string" && reason.trim() ? reason.trim() : null,
      partialCredit: true,
      partialCreditPercent: Math.round((rounded / castkaFaktury) * 1000) / 10,
      popis: "Partial credit note for " + (invoice.cislo || "invoice"),
    },
  });
}

/* Dopocet zaporne castkaCzk pro partial credit FX faktury - zamceny kurz
   puvodniho dokladu, znamenko vzdy zaporne. CZK faktury castkaCzk nemaji
   (fallback na zapornou castka staci). */
function withNegativeCzk(creditNote) {
  if (!creditNote || !creditNote.data) return creditNote;
  const rate = Number(creditNote.data.kurzCzk);
  if (!Number.isFinite(rate) || rate <= 0) return creditNote;
  const own = Math.abs(Number(creditNote.castka) || 0);
  if (!(own > 0)) return creditNote;
  creditNote.data.castkaCzk = -Math.round((own * rate + Number.EPSILON) * 100) / 100;
  return creditNote;
}

/* Skutecna splatna castka faktury = puvodni castka minus suma partial
   creditu navazanych na ni. Pouziva ji aging a revenue report, aby
   nehlasily castku, kterou klient legitimne nezaplati. Full credit
   (vsechno dobrepsano) fakturu vynuluje; zaporna castka creditu neni
   chyba - odecita se jeji absolutni hodnota. Nikdy nejde pod nulu. */
export function invoiceEffectiveAmount(invoice, creditNotes = []) {
  if (!invoice || !invoice.id || invoice.smazano) return 0;
  const gross = Math.abs(Number((invoice.data && (invoice.data.castka ?? invoice.data.amount)) || castka(invoice)) || 0);
  if (!(gross > 0)) return 0;
  let credited = 0;
  for (const cn of Array.isArray(creditNotes) ? creditNotes : []) {
    if (!cn || cn.smazano) continue;
    const link = (cn.data && cn.data.creditNoteFor) || cn.creditNoteFor;
    if (link !== invoice.id) continue;
    credited += Math.abs(castka(cn));
  }
  return Math.max(0, Math.round((gross - credited) * 100) / 100);
}

/* Vlna 19: sezonni analyza prijmu. Freelancersky prijem je sezonne nevyvazeny
   - Q4 peak pred Vanoci, leto slabina. Seasonal index per kalendarni mesic
   (1.0 = prumer, 1.3 = 30% nad prumerem) pomuze planovat, kdy setrit a kdy
   investovat do marketingu. Konzervativne: pod 12 mesicu dat jen low
   confidence, protoze jeden rok nereprezentuje stabilni vzor. */
const SEASON_MONTH_NAMES = [
  "", "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function seasonalIncomeAnalysis(payments = [], invoices = [], options = {}) {
  const empty = {
    monthlyAverages: {},
    seasonalIndex: {},
    peakMonth: null,
    lowMonth: null,
    insight: "Not enough income history for seasonal analysis.",
    confidence: "low",
    monthsOfData: 0,
  };
  /* primarni zdroj jsou income payments; kdyz zadne nejsou, fallback na
     zaplacene faktury - jinak by se pocitalo dvakrat stejne prijmy */
  const rows = [];
  for (const p of aktivni(payments)) {
    if (jeVydaj(p)) continue;
    const env = p.data && typeof p.data === "object" ? p.data : {};
    const amount = amountInCzk(
      p.castka === undefined && p.amount === undefined && env.castka !== undefined
        ? { ...p, castka: env.castka }
        : p
    );
    if (amount === null || amount <= 0) continue;
    const rawDate = env.zaplaceno || p.zaplaceno || env.datum || p.datum || p.date || env.paidAt || p.paidAt || "";
    const dateStr = String(rawDate).slice(0, 10);
    if (!jeKalendarniDatum(dateStr)) continue;
    rows.push({ month: dateStr.slice(0, 7), amount });
  }
  if (rows.length === 0) {
    for (const inv of aktivni(invoices)) {
      const env = inv.data && typeof inv.data === "object" ? inv.data : {};
      const paidDate = String(env.zaplaceno || inv.zaplaceno || inv.paidAt || env.paidAt || "").slice(0, 10);
      if (!jeKalendarniDatum(paidDate)) continue;
      const amount = amountInCzk(
        inv.castka === undefined && inv.amount === undefined && env.castka !== undefined
          ? { ...inv, castka: env.castka }
          : inv
      );
      if (amount === null || amount <= 0) continue;
      rows.push({ month: paidDate.slice(0, 7), amount });
    }
  }
  if (rows.length === 0) return empty;

  /* prijem per kalendarni mesic YYYY-MM; mesice bez prijmu uvnitr pozorovaneho
     rozpeti se pocitaji jako nula - tichy mesic je realita cash flow */
  const totals = new Map();
  for (const r of rows) {
    totals.set(r.month, (totals.get(r.month) || 0) + r.amount);
  }
  const keys = [...totals.keys()].sort();
  const first = keys[0];
  const last = keys[keys.length - 1];
  const observed = [];
  let y = Number(first.slice(0, 4));
  let mo = Number(first.slice(5, 7));
  const endY = Number(last.slice(0, 4));
  const endMo = Number(last.slice(5, 7));
  while (y < endY || (y === endY && mo <= endMo)) {
    const key = y + "-" + String(mo).padStart(2, "0");
    observed.push(key);
    if (!totals.has(key)) totals.set(key, 0);
    mo += 1;
    if (mo > 12) { mo = 1; y += 1; }
  }
  const monthsOfData = observed.length;

  /* prumer per kalendarni mesic (1-12) pres roky, ve kterych mesic nastal */
  const sumByMonth = {};
  const countByMonth = {};
  for (const key of observed) {
    const mm = Number(key.slice(5, 7));
    sumByMonth[mm] = (sumByMonth[mm] || 0) + totals.get(key);
    countByMonth[mm] = (countByMonth[mm] || 0) + 1;
  }
  const monthlyAverages = {};
  for (let mm = 1; mm <= 12; mm++) {
    if (countByMonth[mm]) {
      monthlyAverages[mm] = Math.round((sumByMonth[mm] / countByMonth[mm]) * 100) / 100;
    }
  }
  const totalIncome = observed.reduce((s, key) => s + totals.get(key), 0);
  const overallAvg = totalIncome / monthsOfData;
  const seasonalIndex = {};
  for (const mm of Object.keys(monthlyAverages)) {
    seasonalIndex[mm] = overallAvg > 0 ? Math.round((monthlyAverages[mm] / overallAvg) * 100) / 100 : 0;
  }

  const indexed = Object.keys(seasonalIndex).map(Number);
  let peakMonth = null;
  let lowMonth = null;
  if (indexed.length > 0 && overallAvg > 0) {
    peakMonth = indexed.reduce((best, mm) => (seasonalIndex[mm] > seasonalIndex[best] ? mm : best), indexed[0]);
    lowMonth = indexed.reduce((best, mm) => (seasonalIndex[mm] < seasonalIndex[best] ? mm : best), indexed[0]);
  }

  /* confidence: 18+ mesicu = high (alespon druhe opakovani vetsiny mesicu),
     12-17 = medium, pod rokem dat sezonni vzor rict nejde - jen low */
  const confidence = monthsOfData >= 18 ? "high" : monthsOfData >= 12 ? "medium" : "low";

  let insight;
  if (peakMonth === null || lowMonth === null || monthsOfData < 1) {
    insight = "Not enough income history for seasonal analysis.";
  } else {
    const peakDev = Math.round((seasonalIndex[peakMonth] - 1) * 100);
    const lowDev = Math.round((seasonalIndex[lowMonth] - 1) * 100);
    const fmt = (v) => (v >= 0 ? "+" + v : String(v)) + "%";
    const peakName = SEASON_MONTH_NAMES[peakMonth];
    const lowName = SEASON_MONTH_NAMES[lowMonth];
    insight =
      peakDev >= 0
        ? peakName + " typically brings " + peakDev + "% above average income; weakest is " + lowName + " (" + fmt(lowDev) + ")."
        : "Strongest month is " + peakName + " (" + fmt(peakDev) + "), weakest is " + lowName + " (" + fmt(lowDev) + ").";
    if (confidence === "low") {
      insight += " Low confidence - less than 12 months of data.";
    }
  }

  return { monthlyAverages, seasonalIndex, peakMonth, lowMonth, insight, confidence, monthsOfData };
}

/* Deposit reconciliation: cesky freelance standard je zaloha pred zacatkem prace
   (typicky 30-50%) a finalni faktura po dodani. Riziko: zaloha zaplacena, prace
   hotova, ale finalni faktura nevystavena - freelancer pracuje za zalohu zadarmo
   zbyvajici cast. Report mapuje per zakazka stav vyuctovani. */
export function depositReconciliationReport(jobs = [], invoices = [], options = {}) {
  const rows = [];
  for (const job of Array.isArray(jobs) ? jobs : []) {
    if (!job || !job.id || job.smazano) continue;
    const linked = (Array.isArray(invoices) ? invoices : []).filter(
      (inv) => inv && !inv.smazano && ((inv.data && inv.data.zakazka) || inv.zakazka) === job.id
    );
    const deposits = linked.filter((inv) => Boolean((inv.data && inv.data.deposit) || inv.deposit) || String((inv.data && inv.data.cislo) || inv.cislo || "").startsWith("ZAL"));
    if (deposits.length === 0) continue;

    const finals = linked.filter((inv) => !deposits.includes(inv));
    const depositsPaid = deposits.reduce((sum, inv) => sum + (inv.zaplaceno || (inv.data && inv.data.zaplaceno) ? Math.abs(Number((inv.data && inv.data.castka) || inv.castka) || 0) : 0), 0);
    const depositsUnpaid = deposits.reduce((sum, inv) => sum + (!(inv.zaplaceno || (inv.data && inv.data.zaplaceno)) ? Math.abs(Number((inv.data && inv.data.castka) || inv.castka) || 0) : 0), 0);
    const finalsPaid = finals.reduce((sum, inv) => sum + (inv.zaplaceno || (inv.data && inv.data.zaplaceno) ? Math.abs(Number((inv.data && inv.data.castka) || inv.castka) || 0) : 0), 0);

    const jobPrice = Number(job.cena !== null && job.cena !== undefined && job.cena !== "" ? job.cena : job.data && job.data.cena) || 0;
    const totalExpected = jobPrice > 0 ? jobPrice : depositsPaid + depositsUnpaid + finalsPaid;
    const unreconciled = Math.max(0, totalExpected - depositsPaid - finalsPaid);
    const fullyReconciled = unreconciled <= 0 && depositsUnpaid <= 0;

    rows.push({
      jobId: job.id,
      nazev: String(job.nazev || job.name || "Unnamed job"),
      depositsPaid,
      depositsUnpaid,
      finalsPaid,
      finalCount: finals.length,
      unreconciled,
      fullyReconciled,
      /* risk: deposit zaplacena ale finalni faktura ani neexistuje - prace mozna
         hotova a freelancer jeste nefakturoval zbytek */
      needsFinalInvoice: depositsPaid > 0 && finals.length === 0,
    });
  }
  rows.sort((a, b) => b.unreconciled - a.unreconciled);
  return { rows, totalUnreconciled: rows.reduce((sum, r) => sum + r.unreconciled, 0) };
}


/* Vlna 20 - kurzove exposure: freelancer fakturujici v EUR/USD nese kurzove
   riziko, protoze prijem je v cizi mene ale naklady (najem, jidlo, dane)
   v CZK. Tato analyza ukazuje podil prijmu v cizich menach a citlivost
   rocni trzby na 5% pohyb kurzu.
   Fallback na zaplacene faktury jen kdyz zadne income payments neexistuji,
   aby se prijmy nepocitaly dvakrat. Konverze pres amountInCzk, zaznamy
   bez kurzu se tise preskoci (nejde je spolehlive ocenit). */
export function currencyExposureAnalysis(invoices = [], payments = [], options = {}) {
  const empty = {
    byCurrency: {},
    nonCzkShare: 0,
    sensitivity5pct: 0,
    dominantForeign: null,
    riskLevel: "low",
    totalCzk: 0,
    months: 12,
  };
  const opts = options && typeof options === "object" ? options : {};
  const todayStr = typeof opts.today === "string" && jeKalendarniDatum(opts.today) ? opts.today : localDate();

  /* okno poslednich 12 mesicu vcetne dnesniho dne */
  const todayDate = parseUtcDate(todayStr);
  if (!todayDate) return empty;
  const cutoffDate = new Date(todayDate.getTime());
  cutoffDate.setUTCMonth(cutoffDate.getUTCMonth() - 12);
  const cutoffStr = cutoffDate.toISOString().slice(0, 10);

  const rows = [];
  const pushRow = (record) => {
    const env = record.data && typeof record.data === "object" ? record.data : {};
    const effective =
      record.castka === undefined && record.amount === undefined && env.castka !== undefined
        ? { ...record, castka: env.castka }
        : record;
    const amountCzk = amountInCzk(effective);
    if (amountCzk === null || amountCzk <= 0) return;
    const currency = normalizeInvoiceCurrency(env.mena ?? record.mena);
    const rawDate = env.zaplaceno || record.zaplaceno || env.datum || record.datum || record.date || env.paidAt || record.paidAt || "";
    const dateStr = String(rawDate).slice(0, 10);
    if (!jeKalendarniDatum(dateStr)) return;
    if (dateStr < cutoffStr || dateStr > todayStr) return;
    rows.push({ currency, amountCzk });
  };

  for (const p of aktivni(payments)) {
    if (jeVydaj(p)) continue;
    pushRow(p);
  }
  if (rows.length === 0) {
    for (const inv of aktivni(invoices)) {
      const env = inv.data && typeof inv.data === "object" ? inv.data : {};
      if (!env.zaplaceno && !inv.zaplaceno && !inv.paidAt && !(env.paidAt)) continue;
      pushRow(inv);
    }
  }
  if (rows.length === 0) return empty;

  /* agregace per mena v CZK ekvivalentu; podil cizi meny v CZK hodnote je
     spravna mira exposure - korunova hodnota je to, co freelancera zajima */
  const totals = {};
  let totalCzk = 0;
  for (const r of rows) {
    totals[r.currency] = (totals[r.currency] || 0) + r.amountCzk;
    totalCzk += r.amountCzk;
  }
  if (totalCzk <= 0) return empty;

  const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
  const byCurrency = {};
  let foreignCzk = 0;
  let dominantForeign = null;
  let dominantForeignAmount = 0;
  for (const [currency, amount] of Object.entries(totals).sort()) {
    const share = round2((amount / totalCzk) * 100);
    byCurrency[currency] = { amount: round2(amount), share };
    if (currency !== "CZK") {
      foreignCzk += amount;
      if (amount > dominantForeignAmount) {
        dominantForeignAmount = amount;
        dominantForeign = currency;
      }
    }
  }

  const nonCzkShare = round2((foreignCzk / totalCzk) * 100);
  /* citlivost: oslabeni vsech cizich men o 5% vuci CZK snizi korunovou
     hodnotu cizomenove casti presne o 5% (linearita kurzu) */
  const sensitivity5pct = round2(foreignCzk * 0.05);
  const riskLevel = nonCzkShare < 20 ? "low" : nonCzkShare <= 50 ? "medium" : "high";

  return {
    byCurrency,
    nonCzkShare,
    sensitivity5pct,
    dominantForeign,
    riskLevel,
    totalCzk: round2(totalCzk),
    months: 12,
  };
}

/* Client engagement decay: klient neodchazi najednou - nejdriv klesa velikost
 zakazek. Prumerna faktura v druhe polovine vztahu vs prvni: pokles >40% je
 signal k proaktivnimu kontaktu driv nez klient zmizi uplne. Min 4 faktury,
 jinak je sum - tri male zakazky muzou byt jen nahoda. */
export function clientEngagementDecay(invoices, clients, options = {}) {
  const today = options.today || localDate();
  const list = Array.isArray(invoices) ? invoices : [];
  const byClient = new Map();
  for (const inv of list) {
    if (!inv || inv.smazano) continue;
    const env = inv.data || inv;
    const cid = inv.klient || env.klient || (inv.clientId ?? "");
    const castka = Number(env.castka ?? inv.castka) || 0;
    const datum = String(env.vystaveno || inv.vystaveno || "").slice(0, 10);
    if (!cid || castka <= 0 || !datum) continue;
    if (!byClient.has(cid)) byClient.set(cid, []);
    byClient.get(cid).push({ castka, datum });
  }
  const clientNames = new Map(
    (Array.isArray(clients) ? clients : []).map((c) => [c.id, c.jmeno || c.name || "Unnamed client"]),
  );
  const out = [];
  for (const [cid, rows] of byClient) {
    if (rows.length < 4) continue;
    rows.sort((a, b) => a.datum.localeCompare(b.datum));
    const half = Math.floor(rows.length / 2);
    const firstHalf = rows.slice(0, half);
    const secondHalf = rows.slice(rows.length - half);
    const avgFirst = firstHalf.reduce((s, r) => s + r.castka, 0) / firstHalf.length;
    const avgSecond = secondHalf.reduce((s, r) => s + r.castka, 0) / secondHalf.length;
    if (avgFirst <= 0) continue;
    const decayPct = Math.round(((avgFirst - avgSecond) / avgFirst) * 100);
    if (decayPct < 40) continue;
    out.push({
      clientId: cid,
      clientName: clientNames.get(cid) || "Unnamed client",
      trend: "declining",
      decayPct,
      avgFirst: Math.round(avgFirst),
      avgSecond: Math.round(avgSecond),
      invoiceCount: rows.length,
    });
  }
  out.sort((a, b) => b.decayPct - a.decayPct);
  return out;
}


/* Expense deduplication detection: freelancer obcas zada stejny vydaj dvakrat -
   zapomene ze uz ho zadal, nebo CSV import znovu nahraje rucne zadane. V danove
   evidenci duplicita znamena problem pri kontrole. Kandidatni par: shodna absolutni
   castka (presne), podobny popis (normalizovany lowercase trim shodny, nebo jeden
   obsahuje druhy) a datumy max 14 dni od sebe. Confidence: high = stejne datum +
   castka + popis; medium = castka + popis a datumy do 7 dni; low = zbytek do 14 dni.
   Cte envelope: data.popis/data.castka/data.datum fallbacky. Par se nevraci dvakrat,
   jedna platba muze byt ve vice parech (triplikaty). Serazeno high > medium > low,
   uvnitr dle daysApart. Prazdny vysledek = prazdne pole, konzistentne s detectory. */
export function expenseDuplicates(payments, options) {
  const rows = aktivni(payments).filter((p) => jeVydaj(p));
  if (rows.length < 2) return [];

  const norm = rows.map((p) => ({
    original: p,
    amount: Math.abs(Number(pole(p, "castka", "amount") || (p.data && (p.data.castka ?? p.data.amount)))),
    desc: text((p.data && p.data.popis) || pole(p, "popis", "description", "nazev", "text"))
      .trim().toLowerCase().replace(/\s+/g, " "),
    date: datumPlatby(p) || text(p.data && (p.data.datum || p.data.date || p.data.zaplaceno)).slice(0, 10),
  }));

  const pairs = [];
  const seen = new Set();
  for (let i = 0; i < norm.length; i++) {
    for (let j = i + 1; j < norm.length; j++) {
      const a = norm[i];
      const b = norm[j];
      if (!Number.isFinite(a.amount) || !Number.isFinite(b.amount) || a.amount !== b.amount) continue;
      if (!a.desc || !b.desc) continue;
      const sameDesc = a.desc === b.desc;
      const contains = !sameDesc && (a.desc.includes(b.desc) || b.desc.includes(a.desc));
      if (!sameDesc && !contains) continue;
      if (!a.date || !b.date) continue;
      const daysApart = Math.abs(diffCalendarDays(a.date, b.date));
      if (!Number.isFinite(daysApart) || daysApart > 14) continue;

      const key = String(a.original.id ?? i) + "|" + String(b.original.id ?? j);
      if (seen.has(key)) continue;
      seen.add(key);

      let confidence = "low";
      if (sameDesc && a.date === b.date) confidence = "high";
      else if (daysApart <= 7) confidence = "medium";

      const descText = a.desc.length <= b.desc.length ? b.desc : a.desc;
      const reason =
        "same amount " + a.amount + ", " +
        (sameDesc ? "identical description" : "overlapping description") +
        ", " + daysApart + " day" + (daysApart === 1 ? "" : "s") + " apart";

      pairs.push({
        paymentA: a.original,
        paymentB: b.original,
        confidence,
        reason,
        daysApart,
        description: descText,
        amount: a.amount,
      });
    }
  }

  const rank = { high: 0, medium: 1, low: 2 };
  return pairs.sort((x, y) => rank[x.confidence] - rank[y.confidence] || x.daysApart - y.daysApart);
}

/* Suggested payment terms: datove podklady pro vyjednavani splatnosti.
 Klient ktery konzistentne plati 25+ dni po splatnosti by nemel dostavat
 30denni splatnost - fakticky mu freelancer financuje cash flow zdarma.
 Logika: avgDaysLate > 14 -> shorten (7-14 dni), <= 5 -> standard,
 muze byt i extend pro VIP (zatim nenavrhujeme - zadna business value
 v dlouhych splatnostech pro freelancera). */
export function suggestedPaymentTerms(invoices, clientId) {
  const list = Array.isArray(invoices) ? invoices : [];
  const cid = String(clientId || "");
  if (!cid) return null;
  const paid = [];
  for (const inv of list) {
    if (!inv || inv.smazano) continue;
    const env = inv.data || inv;
    const invClient = String(inv.klient || env.klient || "");
    if (invClient !== cid) continue;
    const splatnost = Date.parse(env.splatnost || inv.splatnost || "");
    const zaplaceno = Date.parse(env.zaplaceno || inv.zaplaceno || "");
    if (!Number.isFinite(splatnost) || !Number.isFinite(zaplaceno)) continue;
    paid.push({ daysLate: Math.round((zaplaceno - splatnost) / 86400000) });
  }
  if (paid.length < 2) return null;
  const avgDaysLate = Math.round((paid.reduce((s, p) => s + p.daysLate, 0) / paid.length) * 10) / 10;
  const lateCount = paid.filter((p) => p.daysLate > 0).length;
  const lateRatio = Math.round((lateCount / paid.length) * 100) / 100;
  let recommendation = "standard";
  let suggestedDays = 14;
  if (avgDaysLate > 14 && lateRatio >= 0.5) {
    recommendation = "shorten";
    suggestedDays = avgDaysLate > 30 ? 7 : 14;
  } else if (avgDaysLate <= 0 && paid.length >= 4) {
    recommendation = "reliable";
    suggestedDays = 14;
  }
  return {
    clientId: cid,
    avgDaysLate,
    lateRatio,
    invoiceCount: paid.length,
    recommendation,
    suggestedDays,
  };
}


/* Cash conversion cycle: portfolio-wide metrika "kolik dnu trva nez faktura
   prejde v hotovost". clientPaymentPattern pocita per-klient prumer, ale
   zhorsujici se trend napric celym portfoliem je cash flow problem jeste
   predtim, nez je videt v zustatku. Group by mesic vystaveni (nikoli zaplaceni -
   mesic vystaveni rika, jaka generace faktur se zhorsuje), avg + median
   daysToCollect, least-squares slope pres mesicni prumery jako trend.
   Zaporne daysToCollect = zaloha zaplacena pred vystavenim: legitimni pripad,
   zahrneme do statistik, ale pocet flagujeme v prepaidCount, aby velky podil
   zaloh byl rozpoznatelny. Min 3 zaplacene faktury celkem, jinak null -
   pod tim je jakykoli trend sum. */
export function cashConversionCycle(invoices = [], options = {}) {
  const todayStr = text(options.todayStr) || localDate();
  const anchorMonth = jeKalendarniDatum(todayStr) ? todayStr.slice(0, 7) : "";

  const rows = [];
  let prepaidCount = 0;
  for (const inv of aktivni(invoices)) {
    if (!inv) continue;
    const d = inv.data || {};
    const vystavenoRaw = d.vystaveno || d.issued || d.issueDate || inv.vystaveno || inv.issued || inv.issueDate || "";
    const zaplacenoRaw = d.zaplaceno || d.paidAt || inv.zaplaceno || inv.paidAt || "";
    const vystaveno = String(vystavenoRaw).slice(0, 10);
    const zaplaceno = String(zaplacenoRaw).slice(0, 10);
    /* jen zaplacene: stav unpaid nezapocitavat nikdy; jinak fyzicke datum
       zaplaceni je samo o sobe dukaz zaplaceni (envelope i plocha forma) */
    if (!jeZaplacenaFaktura(inv) && !jeKalendarniDatum(zaplaceno)) continue;
    const stav = text(pole(inv, "stav", "status") || d.stav || d.status).toLowerCase();
    if (stav === "unpaid" || stav === "nezaplaceno") continue;
    if (!jeKalendarniDatum(vystaveno) || !jeKalendarniDatum(zaplaceno)) continue;
    const days = diffCalendarDays(vystaveno, zaplaceno);
    if (days === null) continue;
    if (days < 0) prepaidCount++;
    rows.push({ month: vystaveno.slice(0, 7), days });
  }
  if (rows.length < 3) return null;

  const allDays = rows.map((r) => r.days).sort((a, b) => a - b);
  const portfolioAvgDays =
    Math.round((allDays.reduce((s, v) => s + v, 0) / allDays.length) * 10) / 10;
  const mid = Math.floor(allDays.length / 2);
  const portfolioMedianDays =
    Math.round((allDays.length % 2 === 1 ? allDays[mid] : (allDays[mid - 1] + allDays[mid]) / 2) * 10) / 10;

  /* posledni 12 mesicu vuci anchor mesici; mesice bez faktur v serii chybi */
  const byMonth = new Map();
  for (const r of rows) {
    if (!byMonth.has(r.month)) byMonth.set(r.month, []);
    byMonth.get(r.month).push(r.days);
  }
  const monthsSorted = [...byMonth.keys()].sort();
  let windowMonths = monthsSorted;
  if (anchorMonth) {
    const anchorDt = parseUtcDate(anchorMonth + "-01");
    if (anchorDt) {
      const cutoff = new Date(anchorDt.getTime());
      cutoff.setUTCMonth(cutoff.getUTCMonth() - 11);
      const cutoffKey = cutoff.toISOString().slice(0, 7);
      windowMonths = monthsSorted.filter((mo) => mo >= cutoffKey && mo <= anchorMonth);
    }
  }

  const medianOf = (arr) => {
    const s = [...arr].sort((a, b) => a - b);
    const m2 = Math.floor(s.length / 2);
    return s.length % 2 === 1 ? s[m2] : (s[m2 - 1] + s[m2]) / 2;
  };

  const monthlySeries = windowMonths.map((mo) => {
    const list = byMonth.get(mo);
    const avg = list.reduce((s, v) => s + v, 0) / list.length;
    return {
      month: mo,
      avgDays: Math.round(avg * 10) / 10,
      medianDays: Math.round(medianOf(list) * 10) / 10,
      count: list.length,
    };
  });

  /* least squares pres mesicni prumery: x = index mesice v serii 0..n-1,
     y = avgDays. Slope cte "dny navic za mesic". Pod 2 mesici slope 0. */
  const threshold = Number.isFinite(Number(options.threshold)) ? Number(options.threshold) : 0.5;
  const n = monthlySeries.length;
  let slope = 0;
  if (n >= 2) {
    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
    for (let i = 0; i < n; i++) {
      sumX += i;
      sumY += monthlySeries[i].avgDays;
      sumXY += i * monthlySeries[i].avgDays;
      sumXX += i * i;
    }
    const denom = n * sumXX - sumX * sumX;
    slope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
  }
  slope = Math.round(slope * 100) / 100;

  let interpretation = "stable";
  if (slope >= threshold) interpretation = "worsening";
  else if (slope <= -threshold) interpretation = "improving";

  const latestMonthAvg = n > 0 ? monthlySeries[n - 1].avgDays : null;

  /* year-ago comparison: stejny mesic pred rokem vuci anchoru */
  let yearAgoMonthAvg = null;
  let yearAgoDeltaDays = null;
  if (anchorMonth) {
    const anchorDt = parseUtcDate(anchorMonth + "-01");
    if (anchorDt) {
      const yearAgo = new Date(anchorDt.getTime());
      yearAgo.setUTCFullYear(yearAgo.getUTCFullYear() - 1);
      const yearAgoKey = yearAgo.toISOString().slice(0, 7);
      if (byMonth.has(yearAgoKey) && latestMonthAvg !== null) {
        const list = byMonth.get(yearAgoKey);
        yearAgoMonthAvg = Math.round((list.reduce((s, v) => s + v, 0) / list.length) * 10) / 10;
        yearAgoDeltaDays = Math.round((latestMonthAvg - yearAgoMonthAvg) * 10) / 10;
      }
    }
  }

  return {
    monthlySeries,
    trend: interpretation,
    slope,
    portfolioAvgDays,
    portfolioMedianDays,
    latestMonthAvg,
    interpretation,
    prepaidCount,
    yearAgoMonthAvg,
    yearAgoDeltaDays,
    invoiceCount: rows.length,
  };
}

/* Client onboarding audit: klient bez ICO/DIC je problem uz pri prvni fakture
 (cesky danovy doklad vyzaduje identifikaci odberatele), bez emailu nejde
 poslat upominka, bez adresy je spor slozitejsi. Audit jen pro AKTIVNI klienty
 (maji fakturu nebo aktivni job) - historicky archiv nas nezajima. */
export function clientOnboardingAudit(clients, options = {}) {
  const list = Array.isArray(clients) ? clients : [];
  const invoices = Array.isArray(options.invoices) ? options.invoices : [];
  const jobs = Array.isArray(options.jobs) ? options.jobs : [];
  const activeIds = new Set();
  for (const inv of invoices) {
    if (!inv || inv.smazano) continue;
    const env = inv.data || inv;
    const cid = inv.klient || env.klient;
    if (cid) activeIds.add(String(cid));
  }
  for (const job of jobs) {
    if (!job || job.smazano) continue;
    const env = job.data || job;
    const cid = job.klient || env.klient;
    if (cid) activeIds.add(String(cid));
  }
  const out = [];
  for (const c of list) {
    if (!c || c.smazano) continue;
    const cid = String(c.id || "");
    if (!cid || !activeIds.has(cid)) continue;
    const env = c.data || {};
    const missing = [];
    if (!String(env.ico || "").trim()) missing.push("ico");
    if (!String(env.dic || "").trim()) missing.push("dic");
    const email = String(env.email || c.email || "").trim();
    if (!email) missing.push("email");
    const address = String(env.adresa || env.address || "").trim();
    if (!address) missing.push("address");
    if (missing.length === 0) continue;
    let riskLevel = "low";
    if (missing.includes("ico") && missing.includes("email")) riskLevel = "high";
    else if (missing.includes("ico") || missing.includes("email")) riskLevel = "medium";
    out.push({
      clientId: cid,
      clientName: c.jmeno || c.name || "Unnamed client",
      missing,
      riskLevel,
    });
  }
  const rank = { high: 0, medium: 1, low: 2 };
  out.sort((a, b) => rank[a.riskLevel] - rank[b.riskLevel]);
  return out;
}



/* R5 vlna 9 #2: zakazky pripravene k automatickemu posunu do Paid.
   Pravidla jsou zamerne konzervativni - automatika nesmi bojovat s uzivatelem:
   - jen faze 5 (In delivery): dilo je predane, Paid je uz jen administrativa.
     Zaplacena nedokoncena prace (faze 0-4, prepaid) zustava netknutra.
   - fixed-price s cenou > 0: hodinove zakazky nemaji "plne uhrazeno".
   - remaining 0 pri realne zaplacenych penzich (paidTotal > 0).
   - data.autoPaidAt flag: automatika nebo rucni revert uz jednou probehl,
     nikdy znovu - uzivatelovo rucni rozhodnuti ma vzdy prednost. */
export function jobsReadyToAutoPaid(jobs = [], invoices = []) {
  const out = [];
  for (const job of Array.isArray(jobs) ? jobs : []) {
    if (!job || job.smazano) continue;
    if (cisloFaze(job) !== 5) continue;
    if (job.data && job.data.autoPaidAt) continue;
    const st = finalInvoiceStatus(job, invoices);
    if (!(st.price > 0)) continue;
    if (!(st.paidTotal > 0)) continue;
    if (st.remaining !== 0) continue;
    out.push(job);
  }
  return out;
}
