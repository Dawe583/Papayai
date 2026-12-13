/* Portfolio: pridani, odebrani, souhrn a izolovane uloziste uctu. */
import test from "node:test";
import assert from "node:assert/strict";
import { addHolding, readHoldings, removeHolding, portfolioStats, writeHoldings, updateHoldings, isValidHoldingDate } from "./portfolio.js";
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
  const out = addHolding(list, { coinId: "a", symbol: "A", amount: 2, priceBuy: 10, date: "2024-05-01" });
  assert.equal(list.length, 1);
  assert.equal(out.length, 2);
  assert.equal(out[0], list[0]);
  const { id, ...rest } = out[1];
  assert.deepEqual(rest, { coinId: "a", symbol: "A", amount: 2, priceBuy: 10, date: "2024-05-01" });
  assert.equal(typeof id, "string");
  assert.ok(id.length > 0);
});

test("addHolding: two additions get different ids", () => {
  const first = addHolding([], { coinId: "a", amount: 1, priceBuy: 1, date: "2024-05-01" });
  const second = addHolding(first, { coinId: "a", amount: 1, priceBuy: 1, date: "2024-05-01" });
  assert.notEqual(second[0].id, second[1].id);
});

test("addHolding: amount must be a finite number above zero", () => {
  const list = [{ id: "x" }];
  for (const amount of [0, -1, NaN, Infinity, "2", null, undefined]) {
    const out = addHolding(list, { coinId: "a", amount, priceBuy: 10, date: "2024-05-01" });
    assert.deepEqual(out, list);
  }
});

test("addHolding: buy price must be a finite number above zero", () => {
  const list = [{ id: "x" }];
  for (const priceBuy of [0, -1, NaN, Infinity, "10", null, undefined]) {
    const out = addHolding(list, { coinId: "a", amount: 2, priceBuy, date: "2024-05-01" });
    assert.deepEqual(out, list);
  }
});

test("addHolding: missing list starts a new one", () => {
  assert.equal(addHolding(null, { coinId: "a", amount: 1, priceBuy: 1, date: "2024-05-01" }).length, 1);
  assert.equal(addHolding(undefined, { coinId: "a", amount: 1, priceBuy: 1, date: "2024-05-01" }).length, 1);
});

test("addHolding: missing or null position leaves the list as it was", () => {
  const list = [{ id: "x" }];
  assert.deepEqual(addHolding(list), list);
  assert.deepEqual(addHolding(list, {}), list);
  assert.deepEqual(addHolding(list, null), list);
  assert.deepEqual(addHolding(null, null), []);
});
test("addHolding: invalid or future date is rejected before it reaches the store", () => {
  /* Review low: prazdne ci vadne datum vlezlo do store, protoze se nikdy
     nevalidovalo. Formular validuje take, ale store je posledni brana. */
  const list = [{ id: "x" }];
  for (const date of ["", "d", "2024-13-45", "not-a-date", null, {}, ["2024-01-01"]]) {
    const out = addHolding(list, { coinId: "a", amount: 1, priceBuy: 1, date });
    assert.deepEqual(out, list, "rejected date: " + JSON.stringify(date));
  }
  const future = addHolding(list, { coinId: "a", amount: 1, priceBuy: 1, date: "2999-01-01" });
  assert.deepEqual(future, list, "future date is rejected");
  const ancient = addHolding(list, { coinId: "a", amount: 1, priceBuy: 1, date: "1900-01-01" });
  assert.deepEqual(ancient, list, "pre-genesis date is rejected");
});

/* --- isValidHoldingDate --- */

test("isValidHoldingDate: accepts past and present calendar dates after genesis", () => {
  assert.equal(isValidHoldingDate("2024-05-01"), true);
  assert.equal(isValidHoldingDate("2009-01-03"), true, "bitcoin genesis date is valid");
  const dnes = new Date();
  const dnesni =
    dnes.getFullYear() +
    "-" +
    String(dnes.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(dnes.getDate()).padStart(2, "0");
  assert.equal(isValidHoldingDate(dnesni), true, "today is valid");
});

test("isValidHoldingDate: rejects malformed, impossible, future and pre-genesis dates", () => {
  for (const date of ["", "d", "2024-13-45", "2024-02-30", "2999-01-01", "1900-01-01", null, undefined, 42]) {
    assert.equal(isValidHoldingDate(date), false, "rejected: " + JSON.stringify(date));
  }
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


test("updateHoldings zachova pridani z druheho panelu a nevzkresi odebranou pozici", () => {
  const storage = memoryStorage();
  const a = { id: "h1", coinId: "btc", amount: 1, priceBuy: 50000, date: "2026-01-01" };
  writeHoldings([a], null, storage);
  const b = { id: "h2", coinId: "eth", amount: 2, priceBuy: 3000, date: "2026-01-02" };
  updateHoldings((current) => [...current, b], null, storage);
  const stored = readHoldings(null, storage);
  assert.equal(stored.length, 2);
  assert.ok(stored.some((h) => h.id === "h1"));
  assert.ok(stored.some((h) => h.id === "h2"));
  updateHoldings((current) => removeHolding(current, "h1"), null, storage);
  assert.deepEqual(readHoldings(null, storage), [b]);
  updateHoldings((current) => [...current, { id: "h3" }], null, storage);
  assert.deepEqual(readHoldings(null, storage), [b, { id: "h3" }]);
  writeHoldings([], null, storage);
  assert.deepEqual(readHoldings(null, storage), []);
});

test("updateHoldings neprepise necitelne pozice prazdnym seznamem", () => {
  const key = accountStorageKey("papayai-portfolio-v1", "a");
  const storage = memoryStorage({ [key]: "invalid" });
  assert.equal(updateHoldings(() => [], "a", storage), null);
  assert.equal(storage.getItem(key), "invalid");
});

test("writeHoldings nevytvori duplicity pri opakovanem zapisu tehoz id", () => {
  const storage = memoryStorage();
  const a = { id: "h1", coinId: "btc", amount: 1, priceBuy: 50000, date: "2026-01-01" };
  writeHoldings([a], null, storage);
  writeHoldings([a], null, storage);
  assert.equal(readHoldings(null, storage).length, 1);
});
