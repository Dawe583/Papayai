/* D110 B3 - export pro ucetni: faktury a platby za zvoleny rok do CSV.
   Cesky ucetni workflow: jeden CSV soubor s doklady, jednotne sloupce,
   castky v CZK (FX pres zamceny kurz). Cista domena - zadne IO. */

function text(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

function amount2(n) {
  const num = Number(n);
  return Number.isFinite(num) ? num.toFixed(2) : "0.00";
}

function czkAmount(row) {
  /* Vlna 36 audit fix: znamenko se zachovava - credit note (zaporna faktura)
     se pro ucetni musi exportovat zaporne, jinak ji zapocita jako prijem
     podruhe a obrat je nadhodnoteny. Math.abs sem nepatri: zaporna castka
     je legitimni accounting signal, ne sum cnosti. Platby maji direction
     sloupec a svuj kod v accountantPaymentRows nize. */
  if (row && row.data && typeof row.data.castkaCzk === "number" && Number.isFinite(row.data.castkaCzk)) {
    return row.data.castkaCzk;
  }
  const n = Number(row && (row.castka != null ? row.castka : row.amount));
  return Number.isFinite(n) ? n : 0;
}

function isExpense(row) {
  const typ = text(row && (row.druh || row.typ || row.type) || (row && row.data && row.data.typ)).toLowerCase();
  if (["expense", "out", "vydaj", "naklad", "debit"].includes(typ)) return true;
  if (["income", "in", "prijem", "credit"].includes(typ)) return false;
  return Number(row && row.castka) < 0;
}

function yearRows(rows, year, dateKeys) {
  const list = Array.isArray(rows) ? rows : [];
  return list.filter((row) => {
    if (!row || row.smazano) return false;
    for (const key of dateKeys) {
      const v = row[key];
      if (v && String(v).slice(0, 4) === year) return true;
    }
    return false;
  });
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
  const rows = yearRows(invoices, year, ["vystaveno", "splatnost", "zaplaceno"]);
  return rows.map((f) => {
    const currency = (f.data && f.data.mena) || "CZK";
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
      amount_czk: amount2(czkAmount(f)),
      currency,
      vat_rate: f.data && Number(f.data.dphSazba) > 0 ? String(Number(f.data.dphSazba)) : "",
      base_czk: f.data && Number.isFinite(Number(f.data.zakladDph)) ? amount2(Number(f.data.zakladDph)) : "",
      vat_czk: f.data && Number.isFinite(Number(f.data.dphCastka)) ? amount2(Number(f.data.dphCastka)) : "",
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
    const currency = (p.data && p.data.mena) || "CZK";
    return {
      type: "payment",
      date: paymentDate(p),
      description: text(p.popis || (p.data && p.data.popis)),
      direction: isExpense(p) ? "expense" : "income",
      /* Platby: direction sloupec nese znamenko, castka je absolutni - export
         income/expense/amount trojice je jednoznacna bez dvojite negace.
         Faktury naproti tomu signed zustavaji (credit note nema direction). */
      amount_czk: amount2(Math.abs(czkAmount(p))),
      currency,
      reference: text(p.cislo),
      job: typeof jobName === "function" ? jobName(p.zakazka) : text(p.zakazka),
      vat_rate: Number(p.sazba) > 0 ? String(Number(p.sazba)) : "",
      base_czk: Number.isFinite(Number(p.zaklad)) && Number(p.sazba) > 0 ? amount2(Number(p.zaklad)) : "",
      vat_czk: Number.isFinite(Number(p.dph)) && Number(p.sazba) > 0 ? amount2(Number(p.dph)) : "",
    };
  });
}
