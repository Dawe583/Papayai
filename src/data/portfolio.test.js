/* D95 - testy ciste casti portfolia: pridani, odebrani a souhrn. Cteni a
   zapis do localStorage jsou vedlejsi ucinky a netestuji se. Jen node:test
   a node:assert, zadne zavislosti. Vstupy jsou minimalni objekty.
   Spusteni: node --test src/data/portfolio.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { addHolding, readHoldings, removeHolding, portfolioStats, writeHoldings } from "./portfolio.js";
import { accountStorageKey } from "./storageScope.js";

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
  };
}

test("portfolio holdings are isolated by account and ignore the legacy key", () => {
  const legacy = [{ id: "legacy" }];
  const storage = memoryStorage({ ["papayai-portfolio-v1"]: JSON.stringify(legacy) });
  const accountA = [{ id: "a" }];
  const accountB = [{ id: "b" }];

  assert.deepEqual(readHoldings("user-a", storage), []);
  writeHoldings(accountA, "user-a", storage);
  writeHoldings(accountB, "user-b", storage);

  assert.deepEqual(readHoldings("user-a", storage), accountA);
  assert.deepEqual(readHoldings("user-b", storage), accountB);
  assert.deepEqual(JSON.parse(storage.getItem("papayai-portfolio-v1")), legacy);
  assert.deepEqual(JSON.parse(storage.getItem(accountStorageKey("papayai-portfolio-v1", "user-a"))), accountA);
});

/* --- addHolding --- */

test("addHolding: valid position is appended and the input list is untouched", () => {
  const list = [{ id: "x" }];
  const out = addHolding(list, { coinId: "a", symbol: "A", amount: 2, priceBuy: 10, date: "d" });
  assert.equal(list.length, 1);
  assert.equal(out.length, 2);
  assert.equal(out[0], list[0]);
  const { id, ...rest } = out[1];
  assert.deepEqual(rest, { coinId: "a", symbol: "A", amount: 2, priceBuy: 10, date: "d" });
  assert.equal(typeof id, "string");
  assert.ok(id.length > 0);
});

test("addHolding: two additions get different ids", () => {
  const first = addHolding([], { coinId: "a", amount: 1, priceBuy: 1 });
  const second = addHolding(first, { coinId: "a", amount: 1, priceBuy: 1 });
  assert.notEqual(second[0].id, second[1].id);
});

test("addHolding: amount must be a finite number above zero", () => {
  const list = [{ id: "x" }];
  for (const amount of [0, -1, NaN, Infinity, "2", null, undefined]) {
    const out = addHolding(list, { coinId: "a", amount, priceBuy: 10 });
    assert.deepEqual(out, list);
  }
});

test("addHolding: buy price must be a finite number above zero", () => {
  const list = [{ id: "x" }];
  for (const priceBuy of [0, -1, NaN, Infinity, "10", null, undefined]) {
    const out = addHolding(list, { coinId: "a", amount: 2, priceBuy });
    assert.deepEqual(out, list);
  }
});

test("addHolding: missing list starts a new one", () => {
  assert.equal(addHolding(null, { coinId: "a", amount: 1, priceBuy: 1 }).length, 1);
  assert.equal(addHolding(undefined, { coinId: "a", amount: 1, priceBuy: 1 }).length, 1);
});

test("addHolding: missing or null position leaves the list as it was", () => {
  const list = [{ id: "x" }];
  assert.deepEqual(addHolding(list), list);
  assert.deepEqual(addHolding(list, {}), list);
  assert.deepEqual(addHolding(list, null), list);
  assert.deepEqual(addHolding(null, null), []);
});

/* --- removeHolding --- */

test("removeHolding: removes by id and keeps the input list untouched", () => {
  const list = [{ id: "x" }, { id: "y" }];
  const out = removeHolding(list, "x");
  assert.deepEqual(out, [{ id: "y" }]);
  assert.equal(list.length, 2);
});

test("removeHolding: unknown id removes nothing", () => {
  const list = [{ id: "x" }, { id: "y" }];
  assert.deepEqual(removeHolding(list, "z"), list);
  assert.deepEqual(removeHolding(list, undefined), list);
});

test("removeHolding: missing list is an empty list", () => {
  assert.deepEqual(removeHolding(null, "x"), []);
  assert.deepEqual(removeHolding(undefined, "x"), []);
});

/* --- portfolioStats --- */

test("portfolioStats: value, cost and profit of one position", () => {
  const stats = portfolioStats(
    [{ id: "h", coinId: "a", amount: 2, priceBuy: 10 }],
    [{ id: "a", current_price: 15 }]
  );
  assert.equal(stats.totalCost, 20);
  assert.equal(stats.totalValue, 30);
  assert.equal(stats.totalPnl, 10);
  assert.equal(stats.pnlPct, 50);
  assert.deepEqual(stats.rows, [
    { id: "h", coinId: "a", amount: 2, priceBuy: 10, price: 15, value: 30, cost: 20, pnl: 10, pnlPct: 50 },
  ]);
});

test("portfolioStats: a loss is negative", () => {
  const stats = portfolioStats(
    [{ coinId: "a", amount: 2, priceBuy: 10 }],
    [{ id: "a", current_price: 5 }]
  );
  assert.equal(stats.totalPnl, -10);
  assert.equal(stats.pnlPct, -50);
  assert.equal(stats.rows[0].pnl, -10);
});

test("portfolioStats: totals add up over several positions", () => {
  const stats = portfolioStats(
    [
      { coinId: "a", amount: 1, priceBuy: 10 },
      { coinId: "b", amount: 2, priceBuy: 5 },
    ],
    [
      { id: "a", current_price: 20 },
      { id: "b", current_price: 5 },
    ]
  );
  assert.equal(stats.totalCost, 20);
  assert.equal(stats.totalValue, 30);
  assert.equal(stats.totalPnl, 10);
  assert.equal(stats.pnlPct, 50);
});

test("portfolioStats: position without a known price has null value and stays out of totals", () => {
  const stats = portfolioStats(
    [
      { coinId: "a", amount: 2, priceBuy: 10 },
      { coinId: "b", amount: 3, priceBuy: 100 },
    ],
    [{ id: "a", current_price: 15 }, { id: "b", current_price: "x" }, { current_price: 1 }, null]
  );
  assert.equal(stats.totalCost, 20);
  assert.equal(stats.totalValue, 30);
  assert.equal(stats.totalPnl, stats.totalValue - stats.totalCost);
  const b = stats.rows[1];
  assert.equal(b.price, null);
  assert.equal(b.value, null);
  assert.equal(b.pnl, null);
  assert.equal(b.pnlPct, null);
  assert.equal(b.cost, 300);
});

test("portfolioStats: empty or missing input gives zero totals and null percent", () => {
  for (const [holdings, markets] of [
    [[], []],
    [null, null],
    [undefined, undefined],
  ]) {
    assert.deepEqual(portfolioStats(holdings, markets), {
      totalValue: 0,
      totalCost: 0,
      totalPnl: 0,
      pnlPct: null,
      rows: [],
    });
  }
});

test("portfolioStats: zero cost never divides by zero", () => {
  const stats = portfolioStats(
    [{ coinId: "a", amount: 0, priceBuy: 10 }],
    [{ id: "a", current_price: 15 }]
  );
  assert.equal(stats.rows[0].pnlPct, null);
  assert.equal(stats.pnlPct, null);
  assert.equal(stats.totalValue, 0);
});

test("portfolioStats: broken stored position gives nulls, not NaN", () => {
  const stats = portfolioStats(
    [null, "x", { coinId: "a", amount: "2", priceBuy: 10 }],
    [{ id: "a", current_price: 15 }]
  );
  assert.equal(stats.rows.length, 1);
  assert.equal(stats.rows[0].cost, null);
  assert.equal(stats.rows[0].value, null);
  assert.equal(stats.rows[0].pnl, null);
  assert.equal(stats.totalValue, 0);
  assert.equal(stats.totalCost, 0);
});

test("portfolioStats: input lists are not changed", () => {
  const holdings = [{ coinId: "a", amount: 2, priceBuy: 10 }];
  const markets = [{ id: "a", current_price: 15 }];
  const snapshot = JSON.stringify([holdings, markets]);
  portfolioStats(holdings, markets);
  assert.equal(JSON.stringify([holdings, markets]), snapshot);
});
