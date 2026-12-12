/* D-w22: rocni report uznatelnosti nakladu pro danove priznani. Per kategorie
   gross/deductible dle DEDUCTIBILITY_RULES, mesicni rozpad pro ucetni a top
   neuznatelne polozky jako optimalizacni hint. Cista domena, zadny zapis. */

import { deductibleExpenseAmount, DEDUCTIBILITY_RULES } from "./costMargins.js";
import { localDate } from "./records.js";
import { depreciationForYear } from "./assets.js";

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function isExpense(row) {
  const typ = String(
    (row && (row.druh || row.typ || row.type)) || (row && row.data && row.data.typ) || ""
  ).toLowerCase();
  if (["expense", "out", "vydaj", "naklad", "debit"].includes(typ)) return true;
  if (["income", "in", "prijem", "credit"].includes(typ)) return false;
  return num(row && row.castka) < 0;
}

function czkOf(row) {
  if (row && row.data && typeof row.data.castkaCzk === "number") return row.data.castkaCzk;
  return Math.abs(num(row && row.castka));
}

function ratioOf(cat) {
  const key = String(cat || "").trim().toLowerCase();
  if (key && key in DEDUCTIBILITY_RULES) return DEDUCTIBILITY_RULES[key];
  return 1.0;
}

function round(v) {
  return Math.round(v * 100) / 100;
}

function datumOf(p) {
  const raw = (p.data && (p.data.zaplaceno || p.data.datum)) || p.zaplaceno || p.datum || "";
  return String(raw).slice(0, 10);
}

/* Rocni sumar uznatelnosti vydaju. options.year default aktualni rok; filtr
   expense plateb daneho roku dle data zaplaceni. byCategory serazeno dle gross,
   byMonth chronologicky, topNonDeductible top 5 dle neuznatelne casti. */
export function deductibleAnnualReport(payments, options) {
  const opts = options && typeof options === "object" ? options : {};
  const year = Number(opts.year) || Number(localDate().slice(0, 4));
  const prefix = String(year) + "-";
  const list = Array.isArray(payments) ? payments : [];

  const catBuckets = new Map();
  const monthBuckets = new Map();
  const candidates = [];
  let totalGross = 0;
  let totalDeductible = 0;

  for (const p of list) {
    if (!p || p.smazano || !isExpense(p)) continue;
    const datum = datumOf(p);
    if (!datum.startsWith(prefix)) continue;
    const cat = String((p.data && p.data.kategorie) || p.kategorie || "Uncategorized");
    const gross = czkOf(p);
    const deductible = deductibleExpenseAmount(p);
    const nonDed = round(Math.max(0, gross - deductible));
    totalGross += gross;
    totalDeductible += deductible;

    const catBucket = catBuckets.get(cat) || { gross: 0, deductible: 0, count: 0 };
    catBucket.gross += gross;
    catBucket.deductible += deductible;
    catBucket.count += 1;
    catBuckets.set(cat, catBucket);

    const month = datum.slice(0, 7);
    const monthBucket = monthBuckets.get(month) || { gross: 0, deductible: 0 };
    monthBucket.gross += gross;
    monthBucket.deductible += deductible;
    monthBuckets.set(month, monthBucket);

    if (nonDed > 0 && ratioOf(cat) < 1) {
      candidates.push({
        popis: String(p.popis || (p.data && p.data.popis) || cat),
        castka: round(gross),
        kategorie: cat,
        nonDeductiblePart: nonDed,
      });
    }
  }

  /* Odpisy majetku: danove uznatelny naklad, ktery nikdy neprojde platbou -
     bez teto polozky report podhodnocuje odpocty kazdemu, kdo odepisuje
     notebook nebo fototechniku (integrace modulu Assets, 2026-12). */
  const assets = Array.isArray(opts.assets) ? opts.assets : null;
  if (assets && assets.length > 0) {
    const odpisy = depreciationForYear(assets, year);
    if (odpisy && typeof odpisy.total === "number" && odpisy.total > 0) {
      catBuckets.set("Depreciation (assets)", {
        gross: odpisy.total,
        deductible: odpisy.total,
        count: odpisy.items.length,
      });
      totalGross += odpisy.total;
      totalDeductible += odpisy.total;
    }
  }

  return {
    year,
    totalGross: round(totalGross),
    totalDeductible: round(totalDeductible),
    totalNonDeductible: round(totalGross - totalDeductible),
    effectiveDeductiblePct: totalGross > 0 ? Math.round((totalDeductible / totalGross) * 1000) / 10 : null,
    byCategory: [...catBuckets.entries()]
      .map(([category, b]) => ({
        category,
        gross: round(b.gross),
        deductible: round(b.deductible),
        nonDeductible: round(b.gross - b.deductible),
        count: b.count,
      }))
      .sort((a, b) => b.gross - a.gross),
    byMonth: [...monthBuckets.entries()]
      .map(([month, b]) => ({ month, gross: round(b.gross), deductible: round(b.deductible) }))
      .sort((a, b) => (a.month < b.month ? -1 : 1)),
    topNonDeductible: candidates.sort((a, b) => b.nonDeductiblePart - a.nonDeductiblePart).slice(0, 5),
  };
}

/* Sloupce CSV exportu rocni uznatelnosti. Jedna tabulka pro ucetni -
   sekce se rozlisi sloupcem Section (category/total/month/non-deductible
   item), protoze CSV vice tabulek neumi. */
export const DEDUCTIBLE_REPORT_COLUMNS = Object.freeze([
  { key: "section", label: "Section" },
  { key: "key", label: "Category or month" },
  { key: "count", label: "Expenses" },
  { key: "grossCzk", label: "Gross CZK" },
  { key: "deductibleCzk", label: "Deductible CZK" },
  { key: "nonDeductibleCzk", label: "Non-deductible CZK" },
]);

/* deductibleReportCsvRows(report): stejna struktura jako render v TaxHub -
   per kategorie, total radek, mesicni rozpad a top neuznatelne polozky.
   Vstupem je vysledek deductibleAnnualReport (ne platby), at se export
   nikdy nerozmine s tim, co uzivatel vidi na obrazovce. */
export function deductibleReportCsvRows(report) {
  if (!report || typeof report !== "object") return [];
  const rows = [];
  for (const cat of report.byCategory || []) {
    rows.push({
      section: "category",
      key: cat.category,
      count: cat.count,
      grossCzk: cat.gross,
      deductibleCzk: cat.deductible,
      nonDeductibleCzk: cat.nonDeductible,
    });
  }
  if ((report.byCategory || []).length > 0) {
    rows.push({
      section: "total",
      key: "Total",
      count: "",
      grossCzk: report.totalGross,
      deductibleCzk: report.totalDeductible,
      nonDeductibleCzk: report.totalNonDeductible,
    });
  }
  for (const m of report.byMonth || []) {
    rows.push({
      section: "month",
      key: m.month,
      count: "",
      grossCzk: m.gross,
      deductibleCzk: m.deductible,
      nonDeductibleCzk: Math.round((m.gross - m.deductible) * 100) / 100,
    });
  }
  for (const item of report.topNonDeductible || []) {
    rows.push({
      section: "non-deductible item",
      key: item.popis,
      count: "",
      grossCzk: item.castka,
      deductibleCzk: "",
      nonDeductibleCzk: item.nonDeductiblePart,
    });
  }
  return rows;
}
