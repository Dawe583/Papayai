/* D110 B3 - export pro ucetni: faktury a platby za zvoleny rok do CSV.
   Cesky ucetni workflow: jeden CSV soubor s doklady, jednotne sloupce,
   castky v CZK (FX pres zamceny kurz). Cista domena - zadne IO. */
import { jeVydaj } from "./financeCore.js";
import { amountInCzk, paymentAmountCzk } from "./invoiceCurrency.js";

function text(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

function amount2(n) {
  return Number.isFinite(n) ? n.toFixed(2) : "";
}

export function czkAmount(row) {
  /* Vlna 36 audit fix: znamenko se zachovava - credit note (zaporna faktura)
     se pro ucetni musi exportovat zaporne, jinak ji zapocita jako prijem
     podruhe a obrat je nadhodnoteny. Math.abs sem nepatri: zaporna castka
     je legitimni accounting signal, ne sum cnosti. Platby maji direction
     sloupec a svuj kod v accountantPaymentRows nize. */
  if (row && row.data && typeof row.data.castkaCzk === "number" && Number.isFinite(row.data.castkaCzk)) {
    return row.data.castkaCzk;
  }
  return amountInCzk(row);
}

/* Rozpad DPH je ulozeny v mene dokladu. V cizi mene ho odvodime ze
   stejne korunove castky jako celkem, vcetne znamenka dobropisu. */
function vatColumns(currency, amount, rate, base, vat) {
  const positive = Number(rate) > 0;
  if (positive && currency !== "CZK" && amount !== null) {
    base = Math.round(amount / (1 + Number(rate) / 100) * 100) / 100;
    vat = amount - base;
  }
  return {
    vat_rate: positive ? String(Number(rate)) : "",
    base_czk: positive && amount !== null && base != null ? amount2(Number(base)) : "",
    vat_czk: positive && amount !== null && vat != null ? amount2(Number(vat)) : "",
  };
}

export const ACCOUNTANT_INVOICE_COLUMNS = [
  { key: "type", label: "type" },
  { key: "number", label: "number" },
  { key: "description", label: "description" },
  { key: "client", label: "client" },
  { key: "issued", label: "issued" },
  { key: "due", label: "due" },
  { key: "paid", label: "paid" },
  { key: "status", label: "status" },
  { key: "amount_czk", label: "amount_czk" },
  { key: "currency", label: "currency" },
  { key: "vat_rate", label: "vat_rate" },
  { key: "base_czk", label: "base_czk" },
  { key: "vat_czk", label: "vat_czk" },
];

export const ACCOUNTANT_PAYMENT_COLUMNS = [
  { key: "type", label: "type" },
  { key: "date", label: "date" },
  { key: "description", label: "description" },
  { key: "direction", label: "direction" },
  { key: "amount_czk", label: "amount_czk" },
  { key: "currency", label: "currency" },
  { key: "reference", label: "reference" },
  { key: "job", label: "job" },
  { key: "vat_rate", label: "vat_rate" },
  { key: "base_czk", label: "base_czk" },
  { key: "vat_czk", label: "vat_czk" },
];

/* Faktury za rok -> radky pro ucetni CSV. year jako string "2026". */
export function accountantInvoiceRows(invoices, year, { clientName } = {}) {
  const rows = (Array.isArray(invoices) ? invoices : []).filter((f) =>
    f && !f.smazano && text(f.vystaveno || f.splatnost || f.zaplaceno).slice(0, 4) === String(year)
  );
  return rows.map((f) => {
    const currency = text(f.data?.mena || f.mena || "CZK").toUpperCase();
    const amount = czkAmount(f);
    return {
      type: "invoice",
      number: text(f.cislo),
      description: text((f.data && f.data.popis) || f.popis),
      client: typeof clientName === "function" ? clientName(f.klient) : text(f.klient),
      issued: text(f.vystaveno).slice(0, 10),
      due: text(f.splatnost).slice(0, 10),
      paid: text(f.zaplaceno).slice(0, 10),
      /* Stav fallback: u starsich/importovanych radku muze chybiet, zaplaceno
         je autoritativni signal - export paid muze byt jinak unpaid i u
         skutecne zaplacene faktury. */
      status: text(f.stav) || (text(f.zaplaceno).slice(0, 10) ? "paid" : "unpaid"),
      amount_czk: amount2(amount),
      currency,
      ...vatColumns(currency, amount, f.data?.dphSazba, f.data?.zakladDph, f.data?.dphCastka),
    };
  });
}

/* Stejne datum pro vyber obdobi i CSV, vcetne starsich zaznamu. */
export function paymentDate(p) {
  return text(p.zaplaceno || p.data?.zaplaceno || p.datum || p.date).slice(0, 10);
}

/* Platby za rok -> radky pro ucetni CSV. */
export function accountantPaymentRows(payments, year, { jobName } = {}) {
  const rows = (Array.isArray(payments) ? payments : []).filter(
    (p) => p && !p.smazano && paymentDate(p).slice(0, 4) === year
  );
  return rows.map((p) => {
    const currency = text(p.data?.mena || p.mena || "CZK").toUpperCase();
    const amount = paymentAmountCzk(p);
    return {
      type: "payment",
      date: paymentDate(p),
      description: text(p.popis || (p.data && p.data.popis)),
      direction: jeVydaj(p) ? "expense" : "income",
      /* Platby: direction sloupec nese znamenko, castka je absolutni - export
         income/expense/amount trojice je jednoznacna bez dvojite negace.
         Faktury naproti tomu signed zustavaji (credit note nema direction). */
      amount_czk: amount2(amount),
      currency,
      reference: text(p.cislo),
      job: typeof jobName === "function" ? jobName(p.zakazka) : text(p.zakazka),
      ...vatColumns(currency, amount, p.sazba, p.zaklad, p.dph),
    };
  });
}
