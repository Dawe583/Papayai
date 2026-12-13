/* D101 - testy pro computeCashBalance, computeUnifiedNetWorth a computeMonthlyCashSeries.
   Ciste node:test + node:assert, bez externich zavislosti, pouze ASCII. */
import test from "node:test";
import assert from "node:assert/strict";
import {
  computeCashBalance,
  computeMonthlyCashSeries,
  computeUnifiedNetWorth,
} from "./networth.js";

test("computeCashBalance: handles income, expenses, Czech keys, and ignores soft-deleted rows", () => {
  const payments = [
    { castka: 50000, druh: "income", zaplaceno: "2026-04-01" },
    { amount: -12000, date: "2026-04-02" },
    { castka: 3000, typ: "vydaj", datum: "2026-04-03" },
    { castka: 99999, druh: "income", smazano: true },
    { castka: "bad" },
    null,
  ];
  assert.equal(computeCashBalance(payments), 35000);
  assert.equal(computeCashBalance(null), 0);
  assert.equal(computeCashBalance([]), 0);
});

test("computeUnifiedNetWorth: sums cash, unpaid active invoices, and crypto valued via CZK or USD*FX", () => {
  const result = computeUnifiedNetWorth({
    cashBalance: 100000,
    invoices: [
      { id: "i1", castka: 25000, stav: "unpaid" },
      { id: "i2", amount: 15000, status: "nezaplaceno" },
      { id: "i3", castka: 40000, stav: "paid", zaplaceno: "2026-04-05" },
      { id: "i4", castka: 9000, stav: "unpaid", smazano: true },
    ],
    portfolioHoldings: [
      { id: "h1", coinId: "bitcoin", symbol: "BTC", amount: 0.5 },
      { id: "h2", coinId: "solana", symbol: "SOL", amount: 10 },
    ],
    marketCoins: [
      { id: "bitcoin", symbol: "BTC", czk: 2000000, usd: 85000 },
      { id: "solana", symbol: "sol", current_price: 150 },
    ],
    usdToCzk: 20,
  });

  assert.equal(result.cash, 100000);
  assert.equal(result.openReceivables, 40000);
  assert.equal(result.unpaidInvoiceCount, 2);
  // 0.5 * 2_000_000 + 10 * (150 * 20) = 1_000_000 + 30_000 = 1_030_000
  assert.equal(result.cryptoValueCzk, 1030000);
  assert.equal(result.totalNetWorth, 1170000);
  assert.equal(result.holdingsCount, 2);
  assert.equal(result.pricedHoldingsCount, 2);
  assert.equal(result.unpricedHoldingsCount, 0);

  const pctSum = result.segments.reduce((s, seg) => s + seg.pct, 0);
  assert.ok(Math.abs(pctSum - 100) < 1e-9);
  assert.equal(result.segments[0].key, "cash");
  assert.equal(result.segments[1].key, "receivables");
  assert.equal(result.segments[2].key, "crypto");
  // Barvy segmentu vychazeji vyhradne ze semantickych CSS tokenu bez zelene.
  for (const seg of result.segments) {
    assert.ok(
      ["var(--accent)", "var(--accent-2)", "var(--accent-violet)"].includes(seg.color)
    );
  }
});

test("computeCashBalance: converts foreign payments and skips currencies without a locked rate", () => {
  assert.equal(computeCashBalance([
    { castka: 10, druh: "income", data: { mena: "EUR", kurzDatum: "2026-03-01", kurzCzk: 25 } },
    { castka: 100, druh: "income", data: { mena: "USD" } },
  ]), 250);
});

test("computeUnifiedNetWorth: converts foreign receivables with their locked invoice-date rate", () => {
  const result = computeUnifiedNetWorth({
    cashBalance: 500,
    invoices: [{ castka: 100, stav: "unpaid", data: { mena: "EUR", kurzDatum: "2026-02-27", kurzCzk: 25 } }],
  });
  assert.equal(result.openReceivables, 2500);
  assert.equal(result.totalNetWorth, 3000);
});

test("computeUnifiedNetWorth: subtracts confirmed partial payments from open foreign invoices", () => {
  const result = computeUnifiedNetWorth({
    invoices: [{ id: "i-eur", castka: 100, stav: "unpaid", data: { mena: "EUR", kurzDatum: "2026-03-01", kurzCzk: 25 } }],
    payments: [{ castka: 40, data: { faktura: "i-eur", mena: "EUR", kurzDatum: "2026-10-02", kurzCzk: 26 } }],
  });
  assert.equal(result.openReceivables, 1500);
});

test("pohledavky: vratka zvysi zbytek, dobropis ho snizi a neni dalsi pohledavka", () => {
  const result = computeUnifiedNetWorth({
    invoices: [
      { id: "i", cislo: "FA1", castka: 100, data: { mena: "EUR", kurzCzk: 25 } },
      { id: "cn", castka: -10, data: { creditNoteFor: "i", mena: "EUR", kurzCzk: 25 } },
      { id: "done", castka: 500 },
    ],
    payments: [
      { castka: 60, data: { importReference: "FA1", mena: "EUR" } },
      { castka: 250, direction: "debit", data: { faktura: "i" } },
      { castka: 500, data: { faktura: "done" } },
    ],
  });
  assert.equal(result.unpaidInvoiceCount, 1);
  assert.equal(result.openReceivables, 1000);
});

test("computeUnifiedNetWorth: empty or missing inputs produce zeroes without NaN", () => {
  const empty = computeUnifiedNetWorth();
  assert.equal(empty.cash, 0);
  assert.equal(empty.openReceivables, 0);
  assert.equal(empty.cryptoValueCzk, 0);
  assert.equal(empty.totalNetWorth, 0);
  assert.equal(empty.unpaidInvoiceCount, 0);
  assert.equal(empty.holdingsCount, 0);
  for (const seg of empty.segments) {
    assert.equal(seg.pct, 0);
  }
});

test("computeUnifiedNetWorth: tracks unpriced crypto holdings when FX or market price is unavailable", () => {
  const res = computeUnifiedNetWorth({
    cashBalance: 50000,
    invoices: [],
    portfolioHoldings: [
      { coinId: "ethereum", symbol: "ETH", amount: 2 },
      { coinId: "unknown-coin", symbol: "UNK", amount: 5 },
    ],
    marketCoins: [{ id: "ethereum", symbol: "eth", current_price: 3000 }],
    usdToCzk: null,
  });

  assert.equal(res.cryptoValueCzk, 0);
  assert.equal(res.totalNetWorth, 50000);
  assert.equal(res.holdingsCount, 2);
  assert.equal(res.pricedHoldingsCount, 0);
  assert.equal(res.unpricedHoldingsCount, 2);
  assert.equal(res.segments[0].pct, 100);
});

test("computeUnifiedNetWorth: negative cash clamps positive segment percentages cleanly", () => {
  const res = computeUnifiedNetWorth({
    cashBalance: -10000,
    invoices: [{ castka: 30000, stav: "unpaid" }],
    portfolioHoldings: [],
    marketCoins: [],
  });

  assert.equal(res.totalNetWorth, 20000);
  assert.equal(res.segments[0].pct, 0);
  assert.equal(res.segments[1].pct, 100);
  assert.equal(res.segments[2].pct, 0);
});

test("computeMonthlyCashSeries: builds exact 6-month sequence with inflow, outflow, net, and cumulative", () => {
  const now = new Date(2026, 3, 15); // 2026-04-15
  const payments = [
    { castka: 40000, druh: "income", zaplaceno: "2025-11-10" },
    { castka: -10000, zaplaceno: "2025-11-22" },
    { castka: 20000, typ: "prijem", datum: "2026-01-05" },
    { castka: 25000, typ: "vydaj", datum: "2026-01-20" },
    { castka: 60000, druh: "income", zaplaceno: "2026-04-02T10:30:00Z" },
    // Mimo 6mesicni okno i smazany zaznam se nesmi zapocitat.
    { castka: 90000, druh: "income", zaplaceno: "2025-10-31" },
    { castka: 50000, druh: "income", zaplaceno: "2026-04-10", smazano: true },
  ];

  const series = computeMonthlyCashSeries(payments, 6, now);
  assert.equal(series.length, 6);
  assert.deepEqual(
    series.map((s) => s.month),
    ["2025-11", "2025-12", "2026-01", "2026-02", "2026-03", "2026-04"]
  );

  // 2025-11: +40k -10k => net +30k, cum +30k
  assert.equal(series[0].inflow, 40000);
  assert.equal(series[0].outflow, 10000);
  assert.equal(series[0].net, 30000);
  assert.equal(series[0].cumulative, 30000);

  // 2025-12: 0 / 0 => net 0, cum +30k
  assert.equal(series[1].inflow, 0);
  assert.equal(series[1].outflow, 0);
  assert.equal(series[1].net, 0);
  assert.equal(series[1].cumulative, 30000);

  // 2026-01: +20k -25k => net -5k, cum +25k
  assert.equal(series[2].inflow, 20000);
  assert.equal(series[2].outflow, 25000);
  assert.equal(series[2].net, -5000);
  assert.equal(series[2].cumulative, 25000);

  // 2026-04: +60k 0 => net +60k, cum +85k
  assert.equal(series[5].inflow, 60000);
  assert.equal(series[5].outflow, 0);
  assert.equal(series[5].net, 60000);
  assert.equal(series[5].cumulative, 85000);
});

test("computeMonthlyCashSeries: handles empty payments and invalid month counts safely", () => {
  const now = new Date(2026, 3, 15);
  const series = computeMonthlyCashSeries(null, 6, now);
  assert.equal(series.length, 6);
  for (const item of series) {
    assert.equal(item.inflow, 0);
    assert.equal(item.outflow, 0);
    assert.equal(item.net, 0);
    assert.equal(item.cumulative, 0);
  }
  assert.equal(computeMonthlyCashSeries([], 0, now).length, 6);
  assert.equal(computeMonthlyCashSeries([], 3, now).length, 3);
});
