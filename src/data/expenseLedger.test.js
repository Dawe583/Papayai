/* M1 - testy pro expenseLedger: normalizace nakladovych radku, KPI,
   rozpad per kategorie a filtrace pro Expenses view. */
import test from "node:test";
import assert from "node:assert/strict";

import {
  expenseRows,
  expenseKpis,
  expenseCategoryBreakdown,
  filterExpenses,
  groupExpensesByMonth,
} from "./expenseLedger.js";

function platba(over = {}) {
  return {
    id: over.id || "p1",
    castka: over.castka ?? -1200,
    zaplaceno: over.zaplaceno || "2026-03-15",
    popis: over.popis ?? "Kancelar natrium",
    zakazka: over.zakazka ?? null,
    data: over.data || { typ: "expense", kategorie: "Office" },
    ...over,
  };
}

test("expenseRows: vybere jen vydaje, normalizuje a radi od nejnovejsiho", () => {
  const rows = expenseRows([
    platba({ id: "e1", zaplaceno: "2026-03-10" }),
    platba({ id: "e2", zaplaceno: "2026-04-02", castka: -50 }),
    { id: "income1", castka: 45000, zaplaceno: "2026-03-12", data: { typ: "income" } },
    platba({ id: "e3", zaplaceno: "2026-01-20", smazano: true }),
  ]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].id, "e2");
  assert.equal(rows[1].id, "e1");
  assert.equal(rows[0].amountCzk, 50);
  assert.equal(rows[0].category, "Office");
  assert.equal(typeof rows[0].deductibleCzk, "number");
});

test("vydaje v cizi mene: zaporny zamceny ekvivalent, jen kurz a neznamy kurz", () => {
  const rows = expenseRows([
    platba({ id: "locked", castka: -10, data: { mena: "EUR", castkaCzk: -250, kategorie: "software" } }),
    platba({ id: "rate", castka: 4, direction: "debit", data: { mena: "EUR", kurzCzk: 25, kategorie: "software" } }),
    platba({ id: "unknown", castka: -500, mena: "USD" }),
  ]);
  assert.equal(rows.find((r) => r.id === "unknown").amountCzk, null);
  const kpi = expenseKpis(rows, "2026-03-16");
  assert.equal(kpi.yearTotal, 350);
  assert.equal(kpi.deductibleYear, 350);
  assert.equal(groupExpensesByMonth(rows)[0].total, 350);
});

test("expenseRows: uncategorized fallback a datum z data položky", () => {
  const rows = expenseRows([
    platba({ id: "x", zaplaceno: "", data: { typ: "expense", zaplaceno: "2026-05-01" } }),
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].category, "Uncategorized");
  assert.equal(rows[0].date, "2026-05-01");
});

test("expenseKpis: mesicni a rocni soucty plus top kategorie", () => {
  const rows = expenseRows([
    platba({ id: "a", castka: -1000, zaplaceno: "2026-12-03" }),
    platba({ id: "b", castka: -3000, zaplaceno: "2026-12-20", data: { typ: "expense", kategorie: "Travel" } }),
    platba({ id: "c", castka: -500, zaplaceno: "2026-06-10" }),
  ]);
  const kpi = expenseKpis(rows, "2026-12-10");
  assert.equal(kpi.monthTotal, 4000);
  assert.equal(kpi.yearTotal, 4500);
  assert.equal(kpi.topCategory.name, "Travel");
  assert.equal(kpi.topCategory.total, 3000);
  assert.ok(kpi.deductibleYear >= 0);
  assert.equal(kpi.count, 3);
});

test("expenseKpis: prazdne data vraci nuly bez top kategorie", () => {
  const kpi = expenseKpis([], "2026-12-10");
  assert.equal(kpi.monthTotal, 0);
  assert.equal(kpi.yearTotal, 0);
  assert.equal(kpi.topCategory, null);
});

test("expenseCategoryBreakdown: share procenta a razeni", () => {
  const rows = expenseRows([
    platba({ id: "a", castka: -1000, data: { typ: "expense", kategorie: "Office" } }),
    platba({ id: "b", castka: -3000, data: { typ: "expense", kategorie: "Travel" } }),
    platba({ id: "c", castka: -1000, data: { typ: "expense", kategorie: "Office" } }),
  ]);
  const breakdown = expenseCategoryBreakdown(rows);
  assert.equal(breakdown[0].category, "Travel");
  assert.equal(breakdown[0].total, 3000);
  assert.equal(breakdown[0].sharePct, 60);
  assert.equal(breakdown[1].category, "Office");
  assert.equal(breakdown[1].count, 2);
});

test("filterExpenses: rok, kategorie, zakazka a textovy dotaz", () => {
  const rows = expenseRows([
    platba({ id: "a", zaplaceno: "2026-01-05", popis: "Software licence", zakazka: "j1" }),
    platba({ id: "b", zaplaceno: "2025-11-05", popis: "Vlaky na schuzku" }),
    platba({ id: "c", zaplaceno: "2026-02-05", popis: "Hardware", data: { typ: "expense", kategorie: "Gear" } }),
  ]);
  assert.equal(filterExpenses(rows, { year: 2026 }).length, 2);
  assert.equal(filterExpenses(rows, { category: "Gear" }).length, 1);
  assert.equal(filterExpenses(rows, { jobId: "j1" }).length, 1);
  assert.equal(filterExpenses(rows, { query: "soft" }).length, 1);
  assert.equal(filterExpenses(rows, { year: 2026, query: "hard" }).length, 1);
  assert.equal(filterExpenses(rows, {}).length, 3);
});

test("groupExpensesByMonth: skupiny podle YYYY-MM sestupne", () => {
  const rows = expenseRows([
    platba({ id: "a", zaplaceno: "2026-01-15" }),
    platba({ id: "b", zaplaceno: "2026-03-02" }),
    platba({ id: "c", zaplaceno: "2026-01-25" }),
  ]);
  const groups = groupExpensesByMonth(rows);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].month, "2026-03");
  assert.equal(groups[1].month, "2026-01");
  assert.equal(groups[1].rows.length, 2);
  assert.equal(groups[0].total, 1200);
});
