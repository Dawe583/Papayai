/* Vlna 11 - mesicni zaverka freelancerum: sestava zpevnovanych kontrolnich
   kroku (faktury, overdue, parovani plateb, vydaje, terminy, danova rezerva).
   Cista funkce nad workspace daty, zadne vedlejsi ucinky, ASCII komentare. */

import { cisloFaze, diffCalendarDays, jeKalendarniDatum } from "./financeCore.js";
import { amountInCzk } from "./invoiceCurrency.js";
import { finalInvoiceStatus, invoiceAging } from "./finance.js";
import { localDate } from "./records.js";

/* Orientacni pauzalni danova rezerva z prijmu mesice. Zjednoduseni - skutecna
   rezerva zavisi na pasmovem pausalu / skutecnych vydajich. Zdroj: interni
   odhad vlny 11, ne legislative cislo. */
export const TAX_RESERVE_RATE = 0.15;

/* Faze >= 5 znaci predani dila / dokonceni, stejne jako ve focusScore. */
const FAZE_HANDOVER = 5;

function seznam(arr) {
  return Array.isArray(arr) ? arr.filter((row) => row && !row.smazano) : [];
}

function datumIso(hodnota) {
  const text = hodnota === null || hodnota === undefined ? "" : String(hodnota).slice(0, 10);
  return jeKalendarniDatum(text) ? text : "";
}

function datumPlatby(rad) {
  return datumIso(rad && (rad.zaplaceno ?? rad.datum ?? rad.date ?? rad.paidAt));
}

function jeVydaj(rad) {
  const typ = String(
    rad && (rad.druh ?? rad.typ ?? rad.type ?? (rad.data && rad.data.typ)) || ""
  ).toLowerCase();
  if (["expense", "out", "vydaj", "naklad", "debit"].includes(typ)) return true;
  if (["income", "in", "prijem", "credit"].includes(typ)) return false;
  return Number(rad && (rad.castka ?? rad.amount)) < 0;
}

function polozka(id, label, detail, status, count, route) {
  return { id, label, detail, status, count, route: route || null };
}

/* Mesicni uzavierka: kazda polozka ma stav done/na (nic k reseni) nebo
   pending (uzivatel ma akci). overallProgress = podil nepending polozek. */
export function monthEndChecklist(data, options = {}) {
  const zdroj = data && typeof data === "object" ? data : {};
  const dnes = options.today instanceof Date
    ? localDate(options.today)
    : datumIso(options.today) || localDate();
  const mesicPrefix = dnes.slice(0, 7);

  const jobs = seznam(zdroj.jobs);
  const invoices = seznam(zdroj.invoices);
  const payments = seznam(zdroj.payments);
  const deadlines = seznam(zdroj.deadlines);

  /* 1) Dokoncene zakazky, kde finalInvoiceStatus rika canIssue - cena jeste
     neni pokryta zaplacenymi fakturami. */
  const uninvoiced = jobs.filter((job) => {
    const hotovo = cisloFaze(job) >= FAZE_HANDOVER || Boolean(job.hotovo || job.completed || job.done);
    if (!hotovo) return false;
    return finalInvoiceStatus(job, invoices).canIssue;
  });

  /* 2) Nezaplacene faktury po splatnosti pres sdileny aging. */
  const aging = invoiceAging(invoices, dnes, payments);
  const overdueCount = aging.overdueCount;

  /* 3) Income platby bez vazby data.faktura (ani importReference). */
  const unmatched = payments.filter(
    (p) =>
      !jeVydaj(p) &&
      !(p.data && (p.data.faktura || p.data.importReference)) &&
      !p.cislo
  );

  /* 4) Expense platby aktualniho mesice; bez kategorii jen orientacni hint. */
  const monthExpenses = payments.filter(
    (p) => jeVydaj(p) && datumPlatby(p).slice(0, 7) === mesicPrefix
  );
  const monthIncomePayments = payments.filter(
    (p) => !jeVydaj(p) && datumPlatby(p).slice(0, 7) === mesicPrefix
  );

  /* 5) Otevrene terminy se splatnosti do 7 dnu (vcetne dneska). */
  const upcoming = deadlines.filter((d) => {
    if (d.hotovo) return false;
    const splatnost = datumIso(d.deadline ?? d.termin);
    if (!splatnost) return false;
    const diff = diffCalendarDays(dnes, splatnost);
    return diff !== null && diff >= 0 && diff <= 7;
  });

  /* 6) Orientacni rezerva: 15 % z prijmu mesice. */
  let monthIncome = 0;
  for (const p of monthIncomePayments) {
    const castka = amountInCzk(p);
    if (castka !== null) monthIncome += Math.abs(castka);
  }
  monthIncome = Math.round((monthIncome + Number.EPSILON) * 100) / 100;
  const reserve = Math.round(monthIncome * TAX_RESERVE_RATE);
  const reserveText = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 }).format(reserve);

  const items = [
    polozka(
      "uninvoiced-completed",
      "Invoice completed work",
      uninvoiced.length
        ? `${uninvoiced.length} completed ${uninvoiced.length === 1 ? "job" : "jobs"} without final invoice`
        : "All completed work invoiced",
      uninvoiced.length ? "pending" : "na",
      uninvoiced.length,
      "jobs"
    ),
    polozka(
      "unpaid-overdue",
      "Chase overdue invoices",
      overdueCount
        ? `${overdueCount} overdue unpaid ${overdueCount === 1 ? "invoice" : "invoices"}`
        : "No overdue invoices",
      overdueCount ? "pending" : "na",
      overdueCount,
      "cash"
    ),
    polozka(
      "unmatched-payments",
      "Match payments to invoices",
      unmatched.length
        ? `${unmatched.length} income ${unmatched.length === 1 ? "payment" : "payments"} without invoice link`
        : "All income payments matched",
      unmatched.length ? "pending" : "na",
      unmatched.length,
      "cash"
    ),
    polozka(
      "expense-coverage",
      "Record month expenses",
      monthExpenses.length
        ? `${monthExpenses.length} expense ${monthExpenses.length === 1 ? "payment" : "payments"} this month (uncategorized - estimate only)`
        : "No expenses recorded this month",
      monthExpenses.length ? "done" : "na",
      monthExpenses.length,
      "cash"
    ),
    polozka(
      "upcoming-deadlines",
      "Review upcoming deadlines",
      upcoming.length
        ? `${upcoming.length} ${upcoming.length === 1 ? "deadline" : "deadlines"} due within 7 days`
        : "No deadlines due within 7 days",
      upcoming.length ? "pending" : "na",
      upcoming.length,
      "tasks"
    ),
    polozka(
      "tax-reserve",
      "Set aside tax reserve",
      monthIncome > 0
        ? `~${reserveText} Kc reserve (orientacni 15 % of month income, simplified)`
        : "No income this month",
      monthIncome > 0 ? "pending" : "na",
      monthIncome > 0 ? 1 : 0,
      "cash"
    ),
  ];

  const pending = items.filter((row) => row.status === "pending").length;
  return {
    items,
    overallProgress: Math.round(((items.length - pending) / items.length) * 100),
  };
}
/* Vlna 14 - interaktivni checkoff. Rucne odskrtavatelne jsou jen kroky, ktere
   se automaticky poznat nedaji (potvrzeni, ze uzivatel vydaje zaznamenal, ze
   odlozil rezervu na dan). Ostatni polozky maji automatickou detekci a manual
   je nesmi prekryt - bez faktury neni vystavena faktura. */
export const MANUAL_CHECKABLE_MONTH_END_IDS = ["expense-coverage", "tax-reserve"];

/* Persist klic mesicni uzavierky - mesic v nazvu zaridi automaticky rollover:
   novy mesic = novy prazdny stav, stary zustava dohledatelny. */
export function monthEndStorageKey(today) {
  const iso = datumIso(today) || localDate();
  return "papayai-monthend-" + iso.slice(0, 7);
}

/* Prekryje checklist ulozenym rucnim stavem { itemId: { done, doneAt } }.
   Manual muze oznacit 'pending' nebo uz 'done' manual-checkable polozku;
   'na' polozky a automaticke detekce manual ignoruji. */
export function mergeMonthEndState(checklist, storedState) {
  const base = checklist && Array.isArray(checklist.items) ? checklist : { items: [], overallProgress: 100 };
  const stored = storedState && typeof storedState === "object" ? storedState : {};
  const items = base.items.map((row) => {
    const manual = MANUAL_CHECKABLE_MONTH_END_IDS.includes(row.id);
    const entry = manual ? stored[row.id] : null;
    const checked = Boolean(entry && entry.done);
    const status =
      manual && checked && (row.status === "pending" || row.status === "done")
        ? "done"
        : row.status;
    return { ...row, status, isManual: manual && checked };
  });
  const pending = items.filter((row) => row.status === "pending").length;
  return {
    ...base,
    items,
    overallProgress: items.length
      ? Math.round(((items.length - pending) / items.length) * 100)
      : 100,
  };
}
