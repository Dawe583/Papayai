/* D95 - testy trzniho filtru. Jen node:test a node:assert, zadne zavislosti.
   Vstupy jsou minimalni objekty a trivialni cisla.
   Spusteni: node --test src/data/screener.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { SCREENER_DEFAULTS, screenMarkets, activeFilterCount } from "./screener.js";

const ids = (list) => list.map((m) => m.id);

/* Tri trhy: velky rostouci, stredni klesajici a maly beze zmeny. */
function trhy() {
  return [
    { id: "a", market_cap: 100, total_volume: 10, price_change_percentage_24h: 5 },
    { id: "b", market_cap: 50, total_volume: 5, price_change_percentage_24h: -2 },
    { id: "c", market_cap: 10, total_volume: 1, price_change_percentage_24h: 0 },
  ];
}

/* --- SCREENER_DEFAULTS --- */

test("SCREENER_DEFAULTS: every threshold is off", () => {
  assert.deepEqual(SCREENER_DEFAULTS, {
    minCap: null,
    maxCap: null,
    minVolume: null,
    minChange24h: null,
    maxChange24h: null,
    onlyPositive: false,
  });
});

/* --- screenMarkets --- */

test("screenMarkets: no filters keep every market in a new list", () => {
  const markets = trhy();
  for (const filters of [undefined, null, {}, SCREENER_DEFAULTS, "x"]) {
    const out = screenMarkets(markets, filters);
    assert.deepEqual(ids(out), ["a", "b", "c"]);
    assert.notEqual(out, markets);
  }
});

test("screenMarkets: minCap and maxCap are inclusive", () => {
  assert.deepEqual(ids(screenMarkets(trhy(), { minCap: 50 })), ["a", "b"]);
  assert.deepEqual(ids(screenMarkets(trhy(), { minCap: 51 })), ["a"]);
  assert.deepEqual(ids(screenMarkets(trhy(), { maxCap: 50 })), ["b", "c"]);
  assert.deepEqual(ids(screenMarkets(trhy(), { minCap: 20, maxCap: 60 })), ["b"]);
});

test("screenMarkets: minVolume is inclusive", () => {
  assert.deepEqual(ids(screenMarkets(trhy(), { minVolume: 5 })), ["a", "b"]);
  assert.deepEqual(ids(screenMarkets(trhy(), { minVolume: 11 })), []);
});

test("screenMarkets: 24h change range is inclusive and accepts negative bounds", () => {
  assert.deepEqual(ids(screenMarkets(trhy(), { minChange24h: 0 })), ["a", "c"]);
  assert.deepEqual(ids(screenMarkets(trhy(), { maxChange24h: 0 })), ["b", "c"]);
  assert.deepEqual(ids(screenMarkets(trhy(), { minChange24h: -2, maxChange24h: -2 })), ["b"]);
});

test("screenMarkets: a zero threshold is an active filter", () => {
  const markets = [{ id: "a", market_cap: -1 }, { id: "b", market_cap: 0 }];
  assert.deepEqual(ids(screenMarkets(markets, { minCap: 0 })), ["b"]);
});

test("screenMarkets: onlyPositive keeps strictly rising markets", () => {
  assert.deepEqual(ids(screenMarkets(trhy(), { onlyPositive: true })), ["a"]);
  assert.deepEqual(ids(screenMarkets(trhy(), { onlyPositive: false })), ["a", "b", "c"]);
});

test("screenMarkets: filters combine", () => {
  assert.deepEqual(ids(screenMarkets(trhy(), { minCap: 20, onlyPositive: true })), ["a"]);
  assert.deepEqual(ids(screenMarkets(trhy(), { maxCap: 60, onlyPositive: true })), []);
});

test("screenMarkets: market without the value fails only an active threshold", () => {
  const markets = [
    { id: "a" },
    { id: "b", market_cap: null, total_volume: "", price_change_percentage_24h: "abc" },
  ];
  assert.deepEqual(ids(screenMarkets(markets, {})), ["a", "b"]);
  assert.deepEqual(ids(screenMarkets(markets, { minCap: 0 })), []);
  assert.deepEqual(ids(screenMarkets(markets, { minVolume: 0 })), []);
  assert.deepEqual(ids(screenMarkets(markets, { maxChange24h: 100 })), []);
  assert.deepEqual(ids(screenMarkets(markets, { onlyPositive: true })), []);
});

test("screenMarkets: market values given as text compare as numbers", () => {
  const markets = [{ id: "a", market_cap: "9" }, { id: "b", market_cap: "10" }];
  assert.deepEqual(ids(screenMarkets(markets, { minCap: 10 })), ["b"]);
});

test("screenMarkets: unknown filter keys are ignored", () => {
  assert.deepEqual(ids(screenMarkets(trhy(), { minPrice: 1000 })), ["a", "b", "c"]);
});

test("screenMarkets: missing list is empty and the input is not changed", () => {
  assert.deepEqual(screenMarkets(null, { minCap: 1 }), []);
  assert.deepEqual(screenMarkets(undefined), []);
  const markets = trhy();
  const snapshot = JSON.stringify(markets);
  screenMarkets(markets, { minCap: 50, onlyPositive: true });
  assert.equal(JSON.stringify(markets), snapshot);
});

/* --- activeFilterCount --- */

test("activeFilterCount: nothing set is zero", () => {
  assert.equal(activeFilterCount(), 0);
  assert.equal(activeFilterCount(null), 0);
  assert.equal(activeFilterCount({}), 0);
  assert.equal(activeFilterCount(SCREENER_DEFAULTS), 0);
  assert.equal(activeFilterCount({ onlyPositive: false }), 0);
});

test("activeFilterCount: counts set thresholds and the positive switch", () => {
  assert.equal(activeFilterCount({ minCap: 80 }), 1);
  assert.equal(activeFilterCount({ minCap: 0 }), 1);
  assert.equal(activeFilterCount({ minCap: 80, onlyPositive: true }), 2);
  assert.equal(
    activeFilterCount({
      minCap: 1,
      maxCap: 2,
      minVolume: 3,
      minChange24h: -4,
      maxChange24h: 5,
      onlyPositive: true,
    }),
    6
  );
});

test("activeFilterCount: unknown keys do not count", () => {
  assert.equal(activeFilterCount({ minPrice: 5, other: true }), 0);
});
