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
  if (row && row.data && typeof row.data.castkaCzk === "number" && Number.isFinite(row.data.castkaCzk)) {
    return row.data.castkaCzk;
  }
  const n = Number(row && (row.castka != null ? row.castka : row.amount));
  return Number.isFinite(n) ? Math.abs(n) : 0;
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
      status: text(f.stav) || "unpaid",
      amount_czk: amount2(czkAmount(f)),
      currency,
    };
  });
}

/* Platby za rok -> radky pro ucetni CSV. */
export function accountantPaymentRows(payments, year, { jobName } = {}) {
  const rows = yearRows(payments, year, ["zaplaceno", "datum", "date"]);
  return rows.map((p) => {
    const currency = (p.data && p.data.mena) || "CZK";
    return {
      type: "payment",
      date: text(p.zaplaceno || p.datum || p.date).slice(0, 10),
      description: text(p.popis || (p.data && p.data.popis)),
      direction: isExpense(p) ? "expense" : "income",
      amount_czk: amount2(czkAmount(p)),
      currency,
      reference: text(p.cislo),
      job: typeof jobName === "function" ? jobName(p.zakazka) : text(p.zakazka),
    };
  });
}
