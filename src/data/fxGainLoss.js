/* Vlna 31 R5#11 - kurzove rozdily (FX gain/loss) u cizimenovych faktur.
   Cesky ucetni kontext: faktura se vystavi v EUR/USD se zamcenym kurzem
   k datu vystaveni (lockInvoiceFx), banka pripise platbu v realnem kurzu
   ke dni splaceni. Rozdil je kurzovy zisk/ztrata, ktera vstupuje do
   danoveho zakladu. Uctuje se az pri vyrovnani pohledavky - proto se
   pocita jen u plne zaplacenych faktur; castecne uhrazena cast jeste
   neni realizovana. Komentare cesky bez diakritiky, pouze ASCII. */
import { paymentAmountCzk, normalizeInvoiceCurrency } from "./invoiceCurrency.js";
import { jeVydaj } from "./financeCore.js";

function seznam(arr) {
  return Array.isArray(arr) ? arr : [];
}

function roundMoney(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function datumIso(value) {
  const s = String(value || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "";
}

function datumPlatby(p) {
  return datumIso(p && (p.zaplaceno || p.datum || p.date || (p.data && p.data.datum) || (p.data && p.data.date)));
}

/* Platba navazana na fakturu: primarna vazba data.faktura = id faktury,
   fallback cislo platby = cislo faktury (starsi importy). */
function platbyFaktury(invoice, payments) {
  const invoiceId = String(invoice && invoice.id || "");
  const invoiceNumber = String(invoice && invoice.cislo || "");
  return seznam(payments).filter((p) => {
    if (!p || p.smazano) return false;
    const data = p.data && typeof p.data === "object" ? p.data : {};
    if (data.faktura != null && String(data.faktura) !== "") {
      return Boolean(invoiceId) && String(data.faktura) === invoiceId;
    }
    return Boolean(invoiceNumber) && String(p.cislo || "") === invoiceNumber;
  });
}

/* fxGainLossRows(invoices, payments, options)
   options: { year: "2026" | number } - rok realizace (podle data posledni
   platby, ktera fakturu splati). Vraci rows per faktura + totals.
   Radek: { invoiceId, cislo, currency, lockedCzk, paidCzk, rozdil,
   paidAt, paymentsCount }. rozdil > 0 = kurzovy zisk (banka pripisala vic). */
export function fxGainLossRows(invoices, payments, options = {}) {
  const yearFilter = options.year != null ? String(options.year) : null;
  const rows = [];
  for (const inv of seznam(invoices)) {
    if (!inv || typeof inv !== "object" || inv.smazano) continue;
    const data = inv.data && typeof inv.data === "object" ? inv.data : {};
    const currency = normalizeInvoiceCurrency(data.mena ?? inv.mena);
    /* CZK faktury kurzovy rozdil negeneruji. */
    if (currency === "CZK") continue;
    const lockedCzk = Number(data.castkaCzk ?? inv.castkaCzk);
    if (!Number.isFinite(lockedCzk) || lockedCzk <= 0) continue;
    const linked = platbyFaktury(inv, payments);
    if (linked.length === 0) continue;
    /* Coverage se hodnoti v NOMINALU meny faktury, ne v CZK - kurzovy
       rozdil je rozdil CZK hodnoty pri plnem nominalnim pokryti. Korunovy
       nedoplatek muze byt i nezaplacena cast faktury, ne kurzovy efekt,
       proto se korunove porovnani jako trigger nepouziva. */
    const kurzFaktury = Number(data.kurzCzk ?? inv.kurzCzk);
    if (!Number.isFinite(kurzFaktury) || kurzFaktury <= 0) continue;
    const nominalFaktury = Number(inv.castka);
    if (!Number.isFinite(nominalFaktury) || nominalFaktury <= 0) continue;
    let paidCzk = 0;
    let nominalZaplaceno = 0;
    let konverzeOk = true;
    let lastPaidAt = "";
    for (const p of linked) {
      const czk = paymentAmountCzk(p);
      /* Platba bez dolozene konverze znehodnocuje cely vysledek - radek se
         preskoci, protoze rozdil by byl zaveden jako artefakt chybejicich
         dat, ne realny kurzovy efekt. */
      if (czk === null) { konverzeOk = false; break; }
      const direction = jeVydaj(p) ? -1 : 1;
      paidCzk += direction * czk;
      const pdata = p.data && typeof p.data === "object" ? p.data : {};
      const menaPlatby = normalizeInvoiceCurrency(pdata.mena ?? p.mena);
      if (menaPlatby === currency) {
        /* Platba v mene faktury: nominal je prima castka. */
        nominalZaplaceno += direction * Math.abs(Number(p.castka ?? p.amount) || 0);
      } else {
        /* CZK platba: nominal odvozeny zamcenym kurzem faktury. */
        nominalZaplaceno += direction * czk / kurzFaktury;
      }
      const d = datumPlatby(p);
      if (d > lastPaidAt) lastPaidAt = d;
    }
    if (!konverzeOk) continue;
    paidCzk = roundMoney(paidCzk);
    /* Realizace az pri plnem nominalnim pokryti (tolerance na zaokrouhleni
       haliruv pri konverzich). */
    if (nominalZaplaceno + 0.01 < nominalFaktury) continue;
    const rozdil = roundMoney(paidCzk - lockedCzk);
    if (yearFilter && lastPaidAt.slice(0, 4) !== yearFilter) continue;
    rows.push({
      invoiceId: String(inv.id || ""),
      cislo: String(inv.cislo || ""),
      currency,
      lockedCzk,
      paidCzk,
      rozdil,
      paidAt: lastPaidAt,
      paymentsCount: linked.length,
    });
  }
  rows.sort((a, b) => (a.paidAt < b.paidAt ? -1 : a.paidAt > b.paidAt ? 1 : a.cislo.localeCompare(b.cislo)));
  let gainCzk = 0;
  let lossCzk = 0;
  for (const row of rows) {
    if (row.rozdil > 0) gainCzk += row.rozdil;
    else if (row.rozdil < 0) lossCzk += Math.abs(row.rozdil);
  }
  return {
    rows,
    totals: {
      gainCzk: roundMoney(gainCzk),
      lossCzk: roundMoney(lossCzk),
      netCzk: roundMoney(gainCzk - lossCzk),
    },
  };
}
