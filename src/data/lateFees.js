/* Urok z prodleni podle ceskeho obcanskeho zakoniku: pro podnikatele
   (B2B) je urok z prodleni repo sazba CNB + 8 procentnich bodu rocne
   (par. 1970 OZ ve spojeni s narizenim vlady c. 351/2013 Sb.). Orientacni
   kalkulace pro motivaci k vymahani a poznamku do upominek - ne pravni
   narok, presna castka zavisi na aktualni repo sazbe a datu splatnosti. */

import { amountInCzk } from "./invoiceCurrency.js";

/* Repo sazba 4% je orientacni - overit aktualni hodnotu na cnb.cz.
   +8 procentnich bodu = 12% rocne pro B2B vztahy. */
export const LATE_PAYMENT_INTEREST = {
  repoRatePct: 4,
  surchargePct: 8,
  annualRatePct: 12,
  daysInYear: 365,
};

function text(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/* Jednoduchy linearni urok bez slozeneho uroceni: denni sazba =
   annualRatePct / 100 / 365. Vstupem je nezaplacena faktura po splatnosti;
   zaplacene a pred splatnosti vraci null. Castka se pocita v CZK pres
   amountInCzk (FX faktury se prevedou dolozenym kurzem). */
export function latePaymentInterest(invoice, options = {}) {
  if (!invoice || typeof invoice !== "object" || invoice.smazano) return null;
  const data = invoice.data && typeof invoice.data === "object" ? invoice.data : {};
  const stav = text(data.stav || invoice.stav).toLowerCase();
  const zaplaceno = data.zaplaceno || invoice.zaplaceno;
  if (stav === "paid" || zaplaceno) return null;
  const due = text(data.splatnost || invoice.splatnost).slice(0, 10);
  const today = text(options.today).slice(0, 10);
  if (!due || !today) return null;
  const dueMs = Date.parse(due + "T00:00:00Z");
  const todayMs = Date.parse(today + "T00:00:00Z");
  if (!Number.isFinite(dueMs) || !Number.isFinite(todayMs)) return null;
  const daysLate = Math.floor((todayMs - dueMs) / 86400000);
  if (daysLate <= 0) return null;
  const principal = amountInCzk(invoice);
  if (!Number.isFinite(principal) || principal <= 0) return null;
  const annualRatePct = Number.isFinite(Number(options.annualRatePct))
    ? Number(options.annualRatePct)
    : LATE_PAYMENT_INTEREST.annualRatePct;
  const dailyRate = annualRatePct / 100 / LATE_PAYMENT_INTEREST.daysInYear;
  const interestCzk = round2(principal * daysLate * dailyRate);
  return {
    daysLate,
    principal: round2(principal),
    interestCzk,
    annualRatePct,
    totalClaim: round2(principal + interestCzk),
  };
}

/* Agregace uroku vsech overdue faktur v seznamu. rows drzi poradi vstupu,
   ne-overdue faktury se preskakuji. */
export function lateFeesSummary(invoices, options = {}) {
  const list = Array.isArray(invoices) ? invoices : [];
  const rows = [];
  let totalInterest = 0;
  let totalPrincipal = 0;
  for (const invoice of list) {
    const interest = latePaymentInterest(invoice, options);
    if (!interest) continue;
    totalInterest += interest.interestCzk;
    totalPrincipal += interest.principal;
    rows.push({ invoice, ...interest });
  }
  return {
    rows,
    count: rows.length,
    totalInterest: round2(totalInterest),
    totalPrincipal: round2(totalPrincipal),
    totalClaim: round2(totalPrincipal + totalInterest),
  };
}
