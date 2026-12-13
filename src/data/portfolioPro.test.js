/* D107 - testy pro Portfolio Pro P&L Analytics a CSV export (portfolioPro.js).
   Jen node:test a node:assert, ciste vstupy a vystupy bez side-effectu. */
import test from "node:test";
import assert from "node:assert/strict";
import {
  PORTFOLIO_CSV_COLUMNS,
  analyzePortfolioPro,
  buildPortfolioCsvRows,
} from "./portfolioPro.js";

test("analyzePortfolioPro: computes costBasis, currentValue, unrealizedPnl, pct, best and worst from market array", () => {
  const holdings = [
    { id: "h1", coinId: "bitcoin", symbol: "btc", amount: 0.5, priceBuy: 60000, date: "2026-01-10" },
    { id: "h2", coinId: "ethereum", symbol: "eth", amount: 10, priceBuy: 3000, date: "2026-02-01" },
    { id: "h3", coinId: "solana", symbol: "sol", amount: 20, priceBuy: 200, date: "2026-03-01" },
  ];
  const prices = [
    { id: "bitcoin", current_price: 90000 }, // cost 30000, val 45000, +15000 (+50%)
    { id: "ethereum", current_price: 2400 }, // cost 30000, val 24000, -6000 (-20%)
    { id: "solana", current_price: 220 }, // cost 4000, val 4400, +400 (+10%)
  ];

  const out = analyzePortfolioPro(holdings, prices);

  assert.equal(out.costBasis, 64000);
  assert.equal(out.currentValue, 73400);
  assert.equal(out.unrealizedPnl, 9400);
  assert.equal(Math.round(out.unrealizedPnlPct * 100) / 100, 14.69);
  assert.equal(out.pricedCount, 3);
  assert.equal(out.unpricedCount, 0);

  assert.equal(out.bestPerformer.coinId, "bitcoin");
  assert.equal(out.bestPerformer.unrealizedPnl, 15000);
  assert.equal(out.bestPerformer.unrealizedPnlPct, 50);

  assert.equal(out.worstPerformer.coinId, "ethereum");
  assert.equal(out.worstPerformer.unrealizedPnl, -6000);
  assert.equal(out.worstPerformer.unrealizedPnlPct, -20);
});

test("analyzePortfolioPro: supports price dictionary object and Map", () => {
  const holdings = [
    { id: "h1", coinId: "bitcoin", symbol: "btc", amount: 2, priceBuy: 50000 },
    { id: "h2", coinId: "solana", symbol: "sol", amount: 10, priceBuy: 100 },
  ];
  const outObj = analyzePortfolioPro(holdings, { bitcoin: 60000, solana: 80 });
  assert.equal(outObj.costBasis, 101000);
  assert.equal(outObj.currentValue, 120800);
  assert.equal(outObj.unrealizedPnl, 19800);
  assert.equal(outObj.bestPerformer.coinId, "bitcoin");
  assert.equal(outObj.worstPerformer.coinId, "solana");

  const outMap = analyzePortfolioPro(holdings, new Map([["bitcoin", 55000]]));
  assert.equal(outMap.pricedCount, 1);
  assert.equal(outMap.unpricedCount, 1);
  assert.equal(outMap.costBasis, 100000);
  assert.equal(outMap.currentValue, 110000);
  assert.equal(outMap.bestPerformer.coinId, "bitcoin");
  assert.equal(outMap.worstPerformer.coinId, "bitcoin");
});

test("analyzePortfolioPro: handles empty, missing, or unpriced holdings without NaN", () => {
  const empty = analyzePortfolioPro([], []);
  assert.equal(empty.costBasis, 0);
  assert.equal(empty.currentValue, 0);
  assert.equal(empty.unrealizedPnl, 0);
  assert.equal(empty.unrealizedPnlPct, null);
  assert.equal(empty.bestPerformer, null);
  assert.equal(empty.worstPerformer, null);

  const unpriced = analyzePortfolioPro(
    [{ id: "h1", coinId: "x", symbol: "x", amount: 5, priceBuy: 10 }],
    []
  );
  assert.equal(unpriced.pricedCount, 0);
  assert.equal(unpriced.unpricedCount, 1);
  assert.equal(unpriced.bestPerformer, null);
  assert.equal(unpriced.worstPerformer, null);
});

test("prazdna kotace neni ztrata 100 procent, skutecna nula ano", () => {
  const holdings = [{ coinId: "x", amount: 5, priceBuy: 10 }];
  for (const usd of [null, "  ", false]) {
    assert.equal(analyzePortfolioPro(holdings, { x: { usd } }).unpricedCount, 1);
  }
  assert.equal(analyzePortfolioPro(holdings, { x: { usd: 0 } }).unrealizedPnl, -50);
});

test("buildPortfolioCsvRows: maps rows cleanly for CSV export", () => {
  const analysis = analyzePortfolioPro(
    [{ id: "h1", coinId: "bitcoin", symbol: "btc", amount: 1.5, priceBuy: 40000, date: "2026-01-05" }],
    [{ id: "bitcoin", current_price: 50000 }]
  );
  const rows = buildPortfolioCsvRows(analysis);
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0], {
    symbol: "BTC",
    coinId: "bitcoin",
    amount: 1.5,
    priceBuy: 40000,
    currentPrice: 50000,
    costBasis: 60000,
    currentValue: 75000,
    unrealizedPnl: 15000,
    unrealizedPnlPct: "25.00",
    date: "2026-01-05",
  });
  assert.ok(PORTFOLIO_CSV_COLUMNS.length >= 9);
});
