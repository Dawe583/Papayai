import test from "node:test";
import assert from "node:assert/strict";
import {
  CASH_FORECAST_STORAGE_KEY,
  readCashForecastState,
  writeCashForecastState,
} from "./cashForecastStorage.js";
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
