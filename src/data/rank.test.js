/* D95 - testy razeni trhu, nejvetsich pohybu a odznaku poradi. Jen node:test
   a node:assert, zadne zavislosti. Vstupy jsou minimalni objekty.
   Spusteni: node --test src/data/rank.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { sortMarkets, topMovers, rankLabel } from "./rank.js";

const ids = (list) => list.map((m) => (m ? m.id : m));

/* --- sortMarkets --- */

test("sortMarkets: market cap from the largest by default", () => {
  const markets = [
    { id: "a", market_cap: 10 },
    { id: "b", market_cap: 30 },
    { id: "c", market_cap: 20 },
  ];
  assert.deepEqual(ids(sortMarkets(markets)), ["b", "c", "a"]);
});

test("sortMarkets: ascending direction", () => {
  const markets = [
    { id: "a", current_price: 10 },
    { id: "b", current_price: -5 },
    { id: "c", current_price: 0 },
  ];
  assert.deepEqual(ids(sortMarkets(markets, "current_price", "asc")), ["b", "c", "a"]);
});

test("sortMarkets: missing and non-numeric values are last in both directions", () => {
  const markets = [
    { id: "n", market_cap: null },
    { id: "a", market_cap: 10 },
    { id: "t", market_cap: "abc" },
    { id: "b", market_cap: 30 },
    { id: "e", market_cap: "" },
    null,
  ];
  assert.deepEqual(ids(sortMarkets(markets, "market_cap", "desc")), ["b", "a", "n", "t", "e", null]);
  assert.deepEqual(ids(sortMarkets(markets, "market_cap", "asc")), ["a", "b", "n", "t", "e", null]);
});

test("sortMarkets: equal values keep their original order", () => {
  const markets = [
    { id: "a", market_cap: 10 },
    { id: "b", market_cap: 10 },
    { id: "c", market_cap: 10 },
  ];
  assert.deepEqual(ids(sortMarkets(markets, "market_cap", "desc")), ["a", "b", "c"]);
  assert.deepEqual(ids(sortMarkets(markets, "market_cap", "asc")), ["a", "b", "c"]);
});

test("sortMarkets: numbers given as text sort as numbers", () => {
  const markets = [
    { id: "a", total_volume: "9" },
    { id: "b", total_volume: "10" },
  ];
  assert.deepEqual(ids(sortMarkets(markets, "total_volume", "desc")), ["b", "a"]);
});

test("sortMarkets: unknown key returns a copy in the original order", () => {
  const markets = [{ id: "a", name: "z" }, { id: "b", name: "y" }];
  const out = sortMarkets(markets, "name");
  assert.deepEqual(ids(out), ["a", "b"]);
  assert.notEqual(out, markets);
});

test("sortMarkets: input list is not changed and missing list is empty", () => {
  const markets = [{ id: "a", market_cap: 10 }, { id: "b", market_cap: 30 }];
  sortMarkets(markets);
  assert.deepEqual(ids(markets), ["a", "b"]);
  assert.deepEqual(sortMarkets(null), []);
  assert.deepEqual(sortMarkets(undefined), []);
  assert.deepEqual(sortMarkets([]), []);
});

/* --- topMovers --- */

test("topMovers: gainers from the largest, losers from the worst", () => {
  const markets = [
    { id: "a", price_change_percentage_24h: 1 },
    { id: "b", price_change_percentage_24h: -3 },
    { id: "c", price_change_percentage_24h: 5 },
    { id: "d", price_change_percentage_24h: -1 },
  ];
  const { gainers, losers } = topMovers(markets);
  assert.deepEqual(ids(gainers), ["c", "a"]);
  assert.deepEqual(ids(losers), ["b", "d"]);
});

test("topMovers: zero, missing and non-numeric changes are left out", () => {
  const markets = [
    { id: "z", price_change_percentage_24h: 0 },
    { id: "n", price_change_percentage_24h: null },
    { id: "t", price_change_percentage_24h: "abc" },
    { id: "u" },
    null,
  ];
  assert.deepEqual(topMovers(markets), { gainers: [], losers: [] });
});

test("topMovers: count limits each side, default is five", () => {
  const markets = [];
  for (let i = 1; i <= 7; i += 1) {
    markets.push({ id: "g" + i, price_change_percentage_24h: i });
    markets.push({ id: "l" + i, price_change_percentage_24h: -i });
  }
  const five = topMovers(markets);
  assert.deepEqual(ids(five.gainers), ["g7", "g6", "g5", "g4", "g3"]);
  assert.deepEqual(ids(five.losers), ["l7", "l6", "l5", "l4", "l3"]);
  const two = topMovers(markets, 2);
  assert.deepEqual(ids(two.gainers), ["g7", "g6"]);
  assert.deepEqual(ids(two.losers), ["l7", "l6"]);
  assert.deepEqual(topMovers(markets, 0), { gainers: [], losers: [] });
});

test("topMovers: equal changes keep their original order", () => {
  const markets = [
    { id: "a", price_change_percentage_24h: 2 },
    { id: "b", price_change_percentage_24h: 2 },
  ];
  assert.deepEqual(ids(topMovers(markets).gainers), ["a", "b"]);
});

test("topMovers: missing list gives empty sides", () => {
  assert.deepEqual(topMovers(null), { gainers: [], losers: [] });
  assert.deepEqual(topMovers(undefined), { gainers: [], losers: [] });
  assert.deepEqual(topMovers([]), { gainers: [], losers: [] });
});

/* --- rankLabel --- */

test("rankLabel: vzdy holé cislo, sloupec uz se v hlavicce jmenuje mrizkou", () => {
  assert.equal(rankLabel(1), "1");
  assert.equal(rankLabel(2), "2");
  assert.equal(rankLabel(3), "3");
  assert.equal(rankLabel("2"), "2");
  assert.equal(rankLabel(4), "4");
  assert.equal(rankLabel(120), "120");
});
