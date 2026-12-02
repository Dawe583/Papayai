import test from "node:test";
import assert from "node:assert/strict";
import {
  CASH_FORECAST_STORAGE_KEY,
  FORECAST_BASELINE_STORAGE_KEY,
  readCashForecastState,
  writeCashForecastState,
  readForecastBaseline,
  writeForecastBaseline,
  deleteForecastBaseline,
} from "./cashForecastStorage.js";
import { weeklyActuals, compareForecastBaseline } from "./cashForecast.js";
import { accountStorageKey } from "./storageScope.js";

function createMemoryStorage() {
  const values = new Map();
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
}

test("cash forecast state stays isolated by account and guest scope", () => {
  const storage = createMemoryStorage();
  const accountA = { asOfDate: "2026-11-22", openingBalances: { CZK: 0 }, estimates: [{ id: "a", amount: 10 }] };
  const accountB = { asOfDate: "2026-11-23", openingBalances: { EUR: 50 }, estimates: [{ id: "b", amount: 20 }] };

  writeCashForecastState(accountA, "user-a", storage);
  writeCashForecastState(accountB, "user-b", storage);
  writeCashForecastState({ asOfDate: null, openingBalances: {}, estimates: [] }, null, storage);

  assert.deepEqual(readCashForecastState("user-a", storage), accountA);
  assert.deepEqual(readCashForecastState("user-b", storage), accountB);
  assert.deepEqual(readCashForecastState(null, storage), { asOfDate: null, openingBalances: {}, estimates: [] });
  assert.ok(storage.getItem(accountStorageKey(CASH_FORECAST_STORAGE_KEY, "user-a")));
  assert.ok(storage.getItem(accountStorageKey(CASH_FORECAST_STORAGE_KEY, "user-b")));
});

test("cash forecast state tolerates malformed or unavailable browser storage", () => {
  const storage = createMemoryStorage();
  storage.setItem(accountStorageKey(CASH_FORECAST_STORAGE_KEY, "user-a"), "not-json");
  assert.deepEqual(readCashForecastState("user-a", storage), { asOfDate: null, openingBalances: {}, estimates: [] });
  assert.deepEqual(readCashForecastState("user-a", null), { asOfDate: null, openingBalances: {}, estimates: [] });
});


function createMemoryStorageLocal() {
  const values = new Map();
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
}

test("forecast baseline saves, replaces, deletes and reads per account", () => {
  const storage = createMemoryStorageLocal();
  const baselineA = {
    savedAt: "2026-11-25T10:00:00.000Z",
    asOfDate: "2026-11-22",
    weeks: [{ start: "2026-11-22", totals: { CZK: { scheduled: 100, estimate: 0, netChange: 100, balance: 1100 } } }],
    openingBalances: { CZK: 1000 },
  };

  assert.equal(readForecastBaseline("user-a", storage), null);
  assert.equal(writeForecastBaseline(baselineA, "user-a", storage), true);
  assert.deepEqual(readForecastBaseline("user-a", storage), baselineA);

  const replaced = { ...baselineA, savedAt: "2026-11-25T11:00:00.000Z" };
  writeForecastBaseline(replaced, "user-a", storage);
  assert.equal(readForecastBaseline("user-a", storage).savedAt, "2026-11-25T11:00:00.000Z");

  assert.equal(readForecastBaseline("user-b", storage), null);
  assert.equal(deleteForecastBaseline("user-a", storage), true);
  assert.equal(readForecastBaseline("user-a", storage), null);
});

test("readForecastBaseline tolerates malformed storage", () => {
  const storage = createMemoryStorageLocal();
  storage.setItem(accountStorageKey(FORECAST_BASELINE_STORAGE_KEY, "user-a"), "{broken");
  assert.equal(readForecastBaseline("user-a", storage), null);
  assert.equal(readForecastBaseline("user-a", null), null);
});

test("weeklyActuals aggregates recorded CZK payments by week buckets", () => {
  const payments = [
    { id: "p1", zaplaceno: "2026-11-22", castka: 100 },
    { id: "p2", zaplaceno: "2026-11-23", castka: -30 },
    { id: "p3", zaplaceno: "2026-11-29", castka: 50 },
    { id: "p4", zaplaceno: "2026-11-30", castka: 200 },
    { id: "p5", zaplaceno: "2026-11-21", castka: 999 },
    { id: "p6", zaplaceno: "2026-11-24", castka: 10, smazano: "x" },
    { id: "p7", zaplaceno: "not-a-date", castka: 5 },
  ];
  const actuals = weeklyActuals(payments, "2026-11-22", 2);
  assert.equal(actuals.length, 2);
  /* Boundary: 2026-11-29 je zacatek druheho tydne (end-exclusive windows). */
  assert.deepEqual(actuals[0], { start: "2026-11-22", end: "2026-11-29", amount: 70 });
  assert.deepEqual(actuals[1], { start: "2026-11-29", end: "2026-12-06", amount: 250 });
});

test("weeklyActuals skips non-CZK currency rows and non-arrays", () => {
  const payments = [
    { id: "eur", zaplaceno: "2026-11-22", castka: 100, data: { mena: "EUR" } },
    { id: "usd", zaplaceno: "2026-11-22", castka: 100, data: { mena: "USD" } },
    { id: "czk", zaplaceno: "2026-11-22", castka: 25, data: { mena: "CZK" } },
    { id: "unknown", zaplaceno: "2026-11-22", castka: 5 },
  ];
  const actuals = weeklyActuals(payments, "2026-11-22", 1);
  assert.equal(actuals[0].amount, 30);
  assert.deepEqual(weeklyActuals(null, "2026-11-22", 1), [{ start: "2026-11-22", end: "2026-11-29", amount: 0 }]);
});

test("compareForecastBaseline aligns baseline weeks with recorded actuals", () => {
  const baseline = {
    asOfDate: "2026-11-22",
    openingBalances: { CZK: 1000 },
    weeks: [
      { start: "2026-11-22", totals: { CZK: { netChange: 100, balance: 1100 } } },
      { start: "2026-11-29", totals: { CZK: { netChange: -50, balance: 1050 } } },
    ],
  };
  const payments = [
    { id: "p1", zaplaceno: "2026-11-23", castka: 80 },
    { id: "p2", zaplaceno: "2026-12-01", castka: -40 },
  ];
  const comparison = compareForecastBaseline(baseline, payments);
  assert.equal(comparison.currency, "CZK");
  assert.equal(comparison.label, "Recorded CZK payments only");
  assert.equal(comparison.weeks.length, 2);
  assert.deepEqual(comparison.weeks[0], {
    start: "2026-11-22",
    plannedNet: 100,
    actualNet: 80,
    difference: -20,
  });
  assert.deepEqual(comparison.weeks[1], {
    start: "2026-11-29",
    plannedNet: -50,
    actualNet: -40,
    difference: 10,
  });
});

test("compareForecastBaseline handles missing inputs without throwing", () => {
  assert.deepEqual(compareForecastBaseline(null, []), null);
  assert.deepEqual(compareForecastBaseline({ asOfDate: "bad" }, []), null);
  const noWeeks = compareForecastBaseline({ asOfDate: "2026-11-22", weeks: [] }, []);
  assert.deepEqual(noWeeks.weeks, []);
});

test("addEstimate appends a valid estimate and rejects invalid input", async () => {
  const { addEstimate, validateEstimate } = await import("./cashForecastStorage.js");
  const estimate = { id: "e1", label: "Konzultace", date: "2026-12-10", amount: 5000, direction: "income", currency: "czk" };
  const next = addEstimate([], estimate);
  assert.equal(next.length, 1);
  assert.equal(next[0].currency, "CZK");
  assert.equal(next[0].amount, 5000);
  assert.equal(validateEstimate(next[0]), true);
  assert.equal(addEstimate([], { ...estimate, amount: 0 }), null);
  assert.equal(addEstimate([], { ...estimate, date: "2026-13-99" }), null);
  assert.equal(addEstimate([], { ...estimate, direction: "side" }), null);
  assert.equal(addEstimate([], { ...estimate, currency: "CZ" }), null);
});

test("updateEstimate replaces fields in place and validates the merge", async () => {
  const { updateEstimate } = await import("./cashForecastStorage.js");
  const list = [
    { id: "e1", label: "A", date: "2026-12-10", amount: 100, direction: "income", currency: "CZK" },
    { id: "e2", label: "B", date: "2026-12-11", amount: 200, direction: "expense", currency: "EUR" },
  ];
  const next = updateEstimate(list, "e1", { amount: "350", direction: "expense" });
  assert.equal(next.length, 2);
  assert.equal(next[0].amount, 350);
  assert.equal(next[0].direction, "expense");
  assert.equal(next[0].id, "e1");
  assert.equal(next[1].label, "B");
  assert.equal(list[0].amount, 100, "original list must not mutate");
  assert.equal(updateEstimate(list, "e1", { amount: -Infinity }), null);
  assert.equal(updateEstimate(list, "missing", { amount: 5 }), null);
});

test("removeEstimate drops only the matching id", async () => {
  const { removeEstimate } = await import("./cashForecastStorage.js");
  const list = [
    { id: "e1", date: "2026-12-10", amount: 100, direction: "income", currency: "CZK" },
    { id: "e2", date: "2026-12-11", amount: 200, direction: "expense", currency: "EUR" },
  ];
  const next = removeEstimate(list, "e1");
  assert.equal(next.length, 1);
  assert.equal(next[0].id, "e2");
  assert.equal(removeEstimate(list, "nope").length, 2);
  assert.deepEqual(removeEstimate(null, "e1"), []);
});
