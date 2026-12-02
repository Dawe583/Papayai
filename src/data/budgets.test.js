/* Vlna 20 - testy rozpoctovych obalek per kategorie.
   Spusteni: node --test src/data/budgets.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_BUDGETS, budgetStatus } from "./budgets.js";

const TODAY = new Date(2026, 11, 2); // 2026-12-02

function expense(id, castka, kategorie, date) {
  return {
    id,
    castka,
    druh: "expense",
    datum: date || "2026-12-05",
    data: { kategorie },
  };
}

test("budgetStatus: software 1500 z 2000 je ok", () => {
  const out = budgetStatus(
    [expense("p1", -1500, "software")],
    { budgets: DEFAULT_BUDGETS, today: TODAY }
  );
  assert.equal(out.byCategory.software.spent, 1500);
  assert.equal(out.byCategory.software.status, "ok");
  assert.equal(out.totalSpent, 1500);
});

test("budgetStatus: software 1900 z 2000 je warning (>80 %)", () => {
  const out = budgetStatus(
    [expense("p1", -1900, "software")],
    { budgets: DEFAULT_BUDGETS, today: TODAY }
  );
  assert.equal(out.byCategory.software.status, "warning");
  assert.equal(out.byCategory.software.utilization, 95);
});

test("budgetStatus: software 2500 z 2000 je over", () => {
  const out = budgetStatus(
    [expense("p1", -2500, "software")],
    { budgets: DEFAULT_BUDGETS, today: TODAY }
  );
  assert.equal(out.byCategory.software.status, "over");
  assert.equal(out.overBudgetCount, 1);
  assert.equal(out.worstCategory, "software");
});

test("budgetStatus: prazdny mesic je vsude ok a nulove utraceno", () => {
  const out = budgetStatus([], { budgets: DEFAULT_BUDGETS, today: TODAY });
  assert.equal(out.totalSpent, 0);
  assert.equal(out.overBudgetCount, 0);
  assert.equal(out.worstCategory, null);
  for (const cat of Object.keys(DEFAULT_BUDGETS)) {
    assert.equal(out.byCategory[cat].status, "ok");
    assert.equal(out.byCategory[cat].spent, 0);
  }
});
