/* D95 - testy tepelne mapy trhu. Jen node:test a node:assert, zadne
   zavislosti. Vstupy jsou minimalni objekty a trivialni cisla.
   Spusteni: node --test src/data/heatmap.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { heatColor, buildHeatmap } from "./heatmap.js";

const PRAZDNE = {
  "heat-strong-up": 0,
  "heat-up": 0,
  "heat-flat": 0,
  "heat-down": 0,
  "heat-strong-down": 0,
};

/* --- heatColor --- */

test("heatColor: strong move starts strictly above 5 percent", () => {
  assert.equal(heatColor(5.01), "var(--success)");
  assert.equal(heatColor(5), "var(--accent-lime)");
  assert.equal(heatColor(0.01), "var(--accent-lime)");
});

test("heatColor: no change is neutral", () => {
  assert.equal(heatColor(0), "var(--text-tertiary)");
});

test("heatColor: any drop uses the danger token", () => {
  assert.equal(heatColor(-0.01), "var(--danger)");
  assert.equal(heatColor(-5), "var(--danger)");
  assert.equal(heatColor(-5.01), "var(--danger)");
});

test("heatColor: missing or non-numeric change is neutral", () => {
  assert.equal(heatColor(null), "var(--text-tertiary)");
  assert.equal(heatColor(undefined), "var(--text-tertiary)");
  assert.equal(heatColor(NaN), "var(--text-tertiary)");
  assert.equal(heatColor(Infinity), "var(--text-tertiary)");
  assert.equal(heatColor("abc"), "var(--text-tertiary)");
});

/* --- buildHeatmap --- */

test("buildHeatmap: empty or missing input has no rows and null range", () => {
  for (const input of [[], null, undefined, {}]) {
    assert.deepEqual(buildHeatmap(input), { rows: [], min: null, max: null, buckets: PRAZDNE });
  }
});

test("buildHeatmap: one row per market with its class", () => {
  const out = buildHeatmap([
    { id: "a", symbol: "A", price_change_percentage_24h: 6 },
    { id: "b", symbol: "B", price_change_percentage_24h: 2 },
    { id: "c", symbol: "C", price_change_percentage_24h: 0 },
    { id: "d", symbol: "D", price_change_percentage_24h: -2 },
    { id: "e", symbol: "E", price_change_percentage_24h: -6 },
  ]);
  assert.deepEqual(out.rows, [
    { coinId: "a", symbol: "A", change: 6, cellClass: "heat-strong-up", cap: null },
    { coinId: "b", symbol: "B", change: 2, cellClass: "heat-up", cap: null },
    { coinId: "c", symbol: "C", change: 0, cellClass: "heat-flat", cap: null },
    { coinId: "d", symbol: "D", change: -2, cellClass: "heat-down", cap: null },
    { coinId: "e", symbol: "E", change: -6, cellClass: "heat-strong-down", cap: null },
  ]);
  assert.deepEqual(out.buckets, {
    "heat-strong-up": 1,
    "heat-up": 1,
    "heat-flat": 1,
    "heat-down": 1,
    "heat-strong-down": 1,
  });
  assert.equal(out.min, -6);
  assert.equal(out.max, 6);
});

test("buildHeatmap: the 5 and -5 boundaries belong to the weaker class", () => {
  const out = buildHeatmap([
    { id: "a", price_change_percentage_24h: 5 },
    { id: "b", price_change_percentage_24h: -5 },
  ]);
  assert.deepEqual(out.rows.map((r) => r.cellClass), ["heat-up", "heat-down"]);
});

test("buildHeatmap: missing change is flat with a null change and stays out of the range", () => {
  const out = buildHeatmap([
    { id: "a", symbol: "A", price_change_percentage_24h: null },
    { id: "b", symbol: "B" },
    { id: "c", symbol: "C", price_change_percentage_24h: NaN },
    { id: "d", symbol: "D", price_change_percentage_24h: 3 },
  ]);
  assert.deepEqual(out.rows.map((r) => r.change), [null, null, null, 3]);
  assert.deepEqual(out.rows.map((r) => r.cellClass), ["heat-flat", "heat-flat", "heat-flat", "heat-up"]);
  assert.equal(out.buckets["heat-flat"], 3);
  assert.equal(out.min, 3);
  assert.equal(out.max, 3);
});

test("buildHeatmap: only missing changes keep the range null", () => {
  const out = buildHeatmap([{ id: "a", price_change_percentage_24h: null }]);
  assert.equal(out.min, null);
  assert.equal(out.max, null);
});

test("buildHeatmap: a single market is both min and max", () => {
  const out = buildHeatmap([{ id: "a", price_change_percentage_24h: -2 }]);
  assert.equal(out.min, -2);
  assert.equal(out.max, -2);
});

test("buildHeatmap: empty entries are skipped, missing id and symbol are null", () => {
  const out = buildHeatmap([null, "x", 5, { coinId: "k", price_change_percentage_24h: 1 }, {}]);
  assert.deepEqual(out.rows, [
    { coinId: "k", symbol: null, change: 1, cellClass: "heat-up", cap: null },
    { coinId: null, symbol: null, change: null, cellClass: "heat-flat", cap: null },
  ]);
});

test("buildHeatmap: input list is not changed", () => {
  const markets = [{ id: "a", symbol: "A", price_change_percentage_24h: 6 }];
  const snapshot = JSON.stringify(markets);
  buildHeatmap(markets);
  assert.equal(JSON.stringify(markets), snapshot);
});

test("buildHeatmap: market cap vazi bunky treemapu, chybejici je null", () => {
  const out = buildHeatmap([
    { id: "a", price_change_percentage_24h: 1, market_cap: 1.2e12 },
    { id: "b", price_change_percentage_24h: 1 },
    { id: "c", price_change_percentage_24h: 1, market_cap: "900000000" },
    { id: "d", price_change_percentage_24h: 1, market_cap: NaN },
  ]);
  assert.deepEqual(out.rows.map((r) => r.cap), [1.2e12, null, null, null]);
});

/* Soucasne chovani, nikoli potvrzeny zamer: zmena zapsana textem se tady
   bere jako chybejici, kdezto rank.js a screener.js text na cislo prevadeji.
   Otazka je v reportu D95. */
test("buildHeatmap: current behaviour treats a change given as text as missing", () => {
  const out = buildHeatmap([{ id: "a", price_change_percentage_24h: "6" }]);
  assert.equal(out.rows[0].change, null);
  assert.equal(out.rows[0].cellClass, "heat-flat");
});
