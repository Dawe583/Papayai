/* M1 - domenova vrstva pro Expenses view: normalizace nakladovych radku
   z plateb, KPI soucty, rozpad per kategorie a filtry. Naklady jsou platby
   s druh expense (nebo zapornou castkou) - zadna nova kolekce, model se
   nemeni. Cista domena bez zapisu. Komentare cesky bez diakritiky. */

import { jeVydaj } from "./financeCore.js";
import { deductibleExpenseAmount } from "./costMargins.js";
import { amountInCzk } from "./invoiceCurrency.js";

function text(value) {
  return value == null ? "" : String(value).trim();
}

function pole(record, ...keys) {
  if (!record || typeof record !== "object") return "";
  const data = record.data && typeof record.data === "object" ? record.data : null;
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null && record[key] !== "") return record[key];
    if (data && data[key] !== undefined && data[key] !== null && data[key] !== "") return data[key];
  }
  return "";
}

function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/* Normalizovane nakladove radky serazene od nejnovejsiho data. Radky bez
   data (importy, nedokoncene zaznamy) padaji na konec. */
export function expenseRows(payments) {
  const list = Array.isArray(payments) ? payments : [];
  const rows = [];
  for (const p of list) {
    if (!p || p.smazano || !jeVydaj(p)) continue;
    const date = text(pole(p, "zaplaceno", "datum", "date", "paidAt", "vystaveno")).slice(0, 10);
    const amountCzk = amountInCzk(p);
    rows.push({
      id: p.id,
      date,
      description: text(pole(p, "popis", "description", "label")) || "Expense",
      category: text(pole(p, "kategorie", "category")) || "Uncategorized",
      amountCzk: amountCzk == null ? Math.abs(Number(p.castka) || 0) : Math.abs(amountCzk),
      deductibleCzk: deductibleExpenseAmount(p),
      jobId: text(pole(p, "zakazka", "job", "jobId")) || null,
      invoiceRef: text(pole(p, "cislo", "invoice")) || null,
      payment: p,
    });
  }
  rows.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return rows;
}

/* KPI pro hlavicku view: aktualni mesic/rok podle todayStr (YYYY-MM-DD),
   uznatelna cast za rok a dominantni kategorie roku. */
export function expenseKpis(rows, todayStr) {
  const list = Array.isArray(rows) ? rows : [];
  const today = text(todayStr).slice(0, 10);
  const year = today.slice(0, 4);
  const month = today.slice(0, 7);
  let monthTotal = 0;
  let yearTotal = 0;
  let deductibleYear = 0;
  const byCat = new Map();
  for (const row of list) {
    if (!row.date || !year || row.date.slice(0, 4) !== year) continue;
    yearTotal += row.amountCzk;
    deductibleYear += row.deductibleCzk;
    if (row.date.slice(0, 7) === month) monthTotal += row.amountCzk;
    byCat.set(row.category, (byCat.get(row.category) || 0) + row.amountCzk);
  }
  let topCategory = null;
  for (const [name, total] of byCat) {
    if (!topCategory || total > topCategory.total) topCategory = { name, total: round2(total) };
  }
  return {
    monthTotal: round2(monthTotal),
    yearTotal: round2(yearTotal),
    deductibleYear: round2(deductibleYear),
    topCategory,
    count: list.length,
  };
}

/* Rozpad per kategorie pro breakdown panel: total, pocet a podil v %. */
export function expenseCategoryBreakdown(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const buckets = new Map();
  let grand = 0;
  for (const row of list) {
    const bucket = buckets.get(row.category) || { total: 0, count: 0 };
    bucket.total += row.amountCzk;
    bucket.count += 1;
    buckets.set(row.category, bucket);
    grand += row.amountCzk;
  }
  return [...buckets.entries()]
    .map(([category, bucket]) => ({
      category,
      total: round2(bucket.total),
      count: bucket.count,
      sharePct: grand > 0 ? Math.round((bucket.total / grand) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

/* Filtrace nad normalizovanymi radky: rok (number), kategorie (presna),
   zakazka (id) a volny text v popisu/kategorii. Prazdne filtry = vse. */
export function filterExpenses(rows, filters = {}) {
  const list = Array.isArray(rows) ? rows : [];
  const year = Number(filters.year);
  const category = text(filters.category);
  const jobId = text(filters.jobId);
  const query = text(filters.query).toLowerCase();
  return list.filter((row) => {
    if (Number.isInteger(year) && year > 0 && row.date.slice(0, 4) !== String(year)) return false;
    if (category && row.category !== category) return false;
    if (jobId && row.jobId !== jobId) return false;
    if (query) {
      const hay = (row.description + " " + row.category).toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });
}

/* Seskupeni podle YYYY-MM pro mesicni oddelovace v seznamu. Radky bez data
   padaji do skupiny "undated". */
export function groupExpensesByMonth(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const groups = new Map();
  for (const row of list) {
    const key = row.date ? row.date.slice(0, 7) : "undated";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return [...groups.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([month, groupRows]) => ({
      month,
      rows: groupRows,
      total: round2(groupRows.reduce((sum, r) => sum + r.amountCzk, 0)),
    }));
}
