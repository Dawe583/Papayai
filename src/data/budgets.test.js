/* Vlna 20 - testy rozpoctovych obalek per kategorie.
   Spusteni: node --test src/data/budgets.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import {
  BUDGET_STORAGE_KEY,
  DEFAULT_BUDGETS,
  MAX_BUDGET_LIMIT,
  budgetStatus,
  normalizeBudgetValue,
  readBudgetOverrides,
  readBudgets,
  resetBudgetOverrides,
  writeBudgetOverride,
  writeBudgetOverrides,
} from "./budgets.js";

/* In-memory storage double - scopedStorage ho obaluje per-user klici,
   testy tak overuji i skopeovani. */
function fakeStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    _data: data,
  };
}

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

test("normalizeBudgetValue: validni vstupy se zaokrouhli na cele CZK", () => {
  assert.equal(normalizeBudgetValue(0), 0);
  assert.equal(normalizeBudgetValue("2500"), 2500);
  assert.equal(normalizeBudgetValue(" 3000 "), 3000);
  assert.equal(normalizeBudgetValue(2000.6), 2001);
  assert.equal(normalizeBudgetValue(MAX_BUDGET_LIMIT), MAX_BUDGET_LIMIT);
});

test("normalizeBudgetValue: nevalidni vstupy vraci null", () => {
  assert.equal(normalizeBudgetValue(""), null);
  assert.equal(normalizeBudgetValue("   "), null);
  assert.equal(normalizeBudgetValue(null), null);
  assert.equal(normalizeBudgetValue(undefined), null);
  assert.equal(normalizeBudgetValue("abc"), null);
  assert.equal(normalizeBudgetValue(NaN), null);
  assert.equal(normalizeBudgetValue(Infinity), null);
  assert.equal(normalizeBudgetValue(-1), null);
  assert.equal(normalizeBudgetValue(MAX_BUDGET_LIMIT + 1), null);
});

test("readBudgets: prazdne storage vraci kopii defaultu", () => {
  const storage = fakeStorage();
  const out = readBudgets(null, storage);
  assert.deepEqual(out, DEFAULT_BUDGETS);
  assert.notEqual(out, DEFAULT_BUDGETS);
});

test("writeBudgetOverrides + readBudgets roundtrip: sparse merge s defaulty", () => {
  const storage = fakeStorage();
  writeBudgetOverrides({ software: 5000, travel: 100 }, "u1", storage);
  const merged = readBudgets("u1", storage);
  assert.equal(merged.software, 5000);
  assert.equal(merged.travel, 100);
  /* Neprepsane kategorie zustavaji na defaultu. */
  assert.equal(merged.hardware, DEFAULT_BUDGETS.hardware);
  assert.equal(merged.meals, DEFAULT_BUDGETS.meals);
  /* Sparse: ulozeno je jen to, co se lisi od defaultu. */
  assert.deepEqual(readBudgetOverrides("u1", storage), { software: 5000, travel: 100 });
});

test("writeBudgetOverrides: hodnota shodna s defaultem se neuklada", () => {
  const storage = fakeStorage();
  writeBudgetOverrides({ software: DEFAULT_BUDGETS.software, meals: 1000 }, null, storage);
  assert.deepEqual(readBudgetOverrides(null, storage), { meals: 1000 });
});

test("writeBudgetOverrides: nulovy limit je validni prepis", () => {
  const storage = fakeStorage();
  writeBudgetOverrides({ meals: 0 }, null, storage);
  assert.deepEqual(readBudgetOverrides(null, storage), { meals: 0 });
  assert.equal(readBudgets(null, storage).meals, 0);
});

test("writeBudgetOverrides: nevalidni a nezname klice se zahazuji", () => {
  const storage = fakeStorage();
  writeBudgetOverrides(
    { software: -5, hardware: "abc", travel: "", meals: 1500, crypto: 9000, other: MAX_BUDGET_LIMIT + 1 },
    null,
    storage
  );
  assert.deepEqual(readBudgetOverrides(null, storage), { meals: 1500 });
});

test("writeBudgetOverrides: prazdna mapa smaze drivejsi prepisy", () => {
  const storage = fakeStorage();
  writeBudgetOverrides({ software: 5000 }, null, storage);
  writeBudgetOverrides({}, null, storage);
  assert.deepEqual(readBudgetOverrides(null, storage), {});
  assert.deepEqual(readBudgets(null, storage), DEFAULT_BUDGETS);
});

test("readBudgets: poskozeny JSON ve storage spadne na defaulty", () => {
  const storage = fakeStorage();
  storage.setItem(BUDGET_STORAGE_KEY + "::guest", "{not json");
  assert.deepEqual(readBudgets(null, storage), DEFAULT_BUDGETS);
});

test("readBudgetOverrides: nevalidni obsah ve storage se ocisti pri cteni", () => {
  const storage = fakeStorage();
  storage.setItem(
    BUDGET_STORAGE_KEY + "::guest",
    JSON.stringify({ software: 4000, hardware: -1, unknown: 500, meals: "abc" })
  );
  assert.deepEqual(readBudgetOverrides(null, storage), { software: 4000 });
});

test("persist je per-user: prepisy jednoho uctu nejsou videt jinde", () => {
  const storage = fakeStorage();
  writeBudgetOverrides({ software: 5000 }, "user-a", storage);
  assert.equal(readBudgets("user-a", storage).software, 5000);
  assert.equal(readBudgets("user-b", storage).software, DEFAULT_BUDGETS.software);
  assert.equal(readBudgets(null, storage).software, DEFAULT_BUDGETS.software);
});

test("writeBudgetOverride: jednotliva kategorie se zapise a resetuje", () => {
  const storage = fakeStorage();
  const merged = writeBudgetOverride("software", 4500, null, storage);
  assert.equal(merged.software, 4500);
  assert.deepEqual(readBudgetOverrides(null, storage), { software: 4500 });
  /* Reset pres null vrati default a smaze sparse zaznam. */
  const after = writeBudgetOverride("software", null, null, storage);
  assert.equal(after.software, DEFAULT_BUDGETS.software);
  assert.deepEqual(readBudgetOverrides(null, storage), {});
});

test("writeBudgetOverride: transakcne zachova prepisy jinych kategorii", () => {
  const storage = fakeStorage();
  writeBudgetOverrides({ meals: 1200 }, null, storage);
  writeBudgetOverride("software", 4500, null, storage);
  assert.deepEqual(readBudgetOverrides(null, storage), { meals: 1200, software: 4500 });
});

test("writeBudgetOverride: nevalidni hodnota ani neznama kategorie se ignoruje", () => {
  const storage = fakeStorage();
  writeBudgetOverrides({ meals: 1200 }, null, storage);
  const merged = writeBudgetOverride("meals", "abc", null, storage);
  assert.equal(merged.meals, 1200);
  assert.deepEqual(readBudgetOverrides(null, storage), { meals: 1200 });
  writeBudgetOverride("crypto", 5000, null, storage);
  assert.deepEqual(readBudgetOverrides(null, storage), { meals: 1200 });
});

test("writeBudgetOverride: zapis hodnoty shodne s defaultem maze prepis", () => {
  const storage = fakeStorage();
  writeBudgetOverride("software", 4500, null, storage);
  writeBudgetOverride("software", DEFAULT_BUDGETS.software, null, storage);
  assert.deepEqual(readBudgetOverrides(null, storage), {});
});

test("resetBudgetOverrides: smaze vsechny prepisy a vrati defaulty", () => {
  const storage = fakeStorage();
  writeBudgetOverrides({ software: 5000, meals: 100 }, null, storage);
  const merged = resetBudgetOverrides(null, storage);
  assert.deepEqual(merged, DEFAULT_BUDGETS);
  assert.deepEqual(readBudgetOverrides(null, storage), {});
  assert.deepEqual(readBudgets(null, storage), DEFAULT_BUDGETS);
});

test("merged rozpocty z persistu funguji primo jako vstup budgetStatus", () => {
  const storage = fakeStorage();
  writeBudgetOverrides({ software: 1000 }, null, storage);
  const out = budgetStatus([expense("p1", -1500, "software")], {
    budgets: readBudgets(null, storage),
    today: TODAY,
  });
  assert.equal(out.byCategory.software.budget, 1000);
  assert.equal(out.byCategory.software.status, "over");
});
