import test from "node:test";
import assert from "node:assert/strict";
import { MARKET_STORAGE_KEY, readMarketState, writeMarketState } from "./marketStorage.js";
import { accountStorageKey } from "./storageScope.js";

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
  };
}

test("market watchlists and alerts are scoped by account without adopting legacy data", () => {
  const legacy = { watchlist: ["legacy"], alerts: [] };
  const storage = memoryStorage({ [MARKET_STORAGE_KEY]: JSON.stringify(legacy) });
  const accountA = { watchlist: ["a"], alerts: [{ id: "a-alert" }] };
  const accountB = { watchlist: ["b"], alerts: [{ id: "b-alert" }] };

  assert.deepEqual(readMarketState("user-a", storage), { watchlist: [], alerts: [] });
  writeMarketState(accountA, "user-a", storage);
  writeMarketState(accountB, "user-b", storage);

  assert.deepEqual(readMarketState("user-a", storage), accountA);
  assert.deepEqual(readMarketState("user-b", storage), accountB);
  assert.deepEqual(JSON.parse(storage.getItem(MARKET_STORAGE_KEY)), legacy);
  assert.deepEqual(
    JSON.parse(storage.getItem(accountStorageKey(MARKET_STORAGE_KEY, "user-a"))),
    accountA
  );
});
