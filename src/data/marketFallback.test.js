/* D95 - testy bezpecneho obalu nad CoinGecko s fallbackem na CoinLore. Sit se
   nevola: fetch je nahrazen jednoduchou funkci, ktera podle adresy vrati
   predem dany objekt. Jen node:test a node:assert, zadne zavislosti.
   Spusteni: node --test src/data/marketFallback.test.js */
import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { safeFetchMarkets, safeFetchGlobal } from "./marketFallback.js";
import { resetEndpointCache } from "./crypto.js";

const puvodniFetch = globalThis.fetch;
let adresy = [];

/* Nahrada fetch bez site. Podle adresy vrati telo pro CoinGecko nebo pro
   CoinLore, undefined znamena selhani pozadavku. Adresy si zapamatuje. */
function sit({ coingecko, coinlore }) {
  resetEndpointCache();
  adresy = [];
  globalThis.fetch = async (url) => {
    adresy.push(String(url));
    const body = String(url).includes("coinlore") ? coinlore : coingecko;
    if (body === undefined) return { ok: false, status: 500, json: async () => null };
    return { ok: true, status: 200, json: async () => body };
  };
}

afterEach(() => {
  globalThis.fetch = puvodniFetch;
});

const PRAZDNY_GLOBAL = {
  total_market_cap_usd: null,
  total_volume_usd: null,
  market_cap_percentage_btc: null,
  active_cryptocurrencies: null,
  market_cap_change_percentage_24h_usd: null,
};

/* --- safeFetchMarkets --- */

test("safeFetchMarkets: CoinGecko data is labelled coingecko", async () => {
  sit({ coingecko: [{ id: "a", image: "i", sparkline_in_7d: { price: [1, 2] } }] });
  const out = await safeFetchMarkets(7);
  assert.equal(out.source, "coingecko");
  assert.equal(out.error, null);
  assert.equal(out.markets.length, 1);
  assert.equal(out.markets[0].id, "a");
  assert.match(adresy[0], /per_page=7/);
});

test("safeFetchMarkets: an empty CoinGecko list is still coingecko", async () => {
  sit({ coingecko: [] });
  assert.deepEqual(await safeFetchMarkets(), { markets: [], source: "coingecko", error: null });
});

test("safeFetchMarkets: CoinLore data is labelled coinlore", async () => {
  sit({ coinlore: { data: [{ id: 90, symbol: "A", price_usd: "2" }] } });
  const out = await safeFetchMarkets();
  assert.equal(out.source, "coinlore");
  assert.equal(out.error, null);
  assert.equal(out.markets[0].id, "90");
  assert.equal(out.markets[0].current_price, 2);
});

test("safeFetchMarkets: a CoinGecko id that starts with a digit is still coingecko", async () => {
  sit({ coingecko: [{ id: "1abc", image: "i", sparkline_in_7d: { price: [1, 2] } }] });
  const out = await safeFetchMarkets();
  assert.equal(out.source, "coingecko");
});

test("safeFetchMarkets: both sources failing gives an empty list and an error", async () => {
  sit({});
  assert.deepEqual(await safeFetchMarkets(), {
    markets: [],
    source: null,
    error: "Markets unavailable",
  });
});

/* --- safeFetchGlobal --- */

test("safeFetchGlobal: CoinGecko totals are labelled coingecko", async () => {
  sit({ coingecko: { data: { total_market_cap: { usd: 100 }, active_cryptocurrencies: 3 } } });
  const out = await safeFetchGlobal();
  assert.equal(out.source, "coingecko");
  assert.equal(out.error, null);
  assert.equal(out.global.total_market_cap_usd, 100);
  assert.equal(out.global.active_cryptocurrencies, 3);
});

test("safeFetchGlobal: falls back to sums over CoinLore markets", async () => {
  sit({
    coinlore: {
      data: [
        { id: 1, symbol: "btc", market_cap_usd: "60", volume24: 6 },
        { id: 2, symbol: "B", market_cap_usd: "40", volume24: "4" },
        { id: 3, symbol: "C", market_cap_usd: "", volume24: null },
      ],
    },
  });
  assert.deepEqual(await safeFetchGlobal(), {
    global: {
      total_market_cap_usd: 100,
      total_volume_usd: 10,
      market_cap_percentage_btc: 60,
      active_cryptocurrencies: 3,
      market_cap_change_percentage_24h_usd: null,
    },
    source: "coinlore",
    error: null,
  });
});

test("safeFetchGlobal: fallback without BTC or without caps has null share, not NaN", async () => {
  sit({ coinlore: { data: [{ id: 2, symbol: "B", market_cap_usd: "40", volume24: 4 }] } });
  let out = await safeFetchGlobal();
  assert.equal(out.global.market_cap_percentage_btc, null);
  assert.equal(out.global.total_market_cap_usd, 40);

  sit({ coinlore: { data: [{ id: 1, symbol: "BTC" }] } });
  out = await safeFetchGlobal();
  assert.equal(out.global.total_market_cap_usd, null);
  assert.equal(out.global.total_volume_usd, null);
  assert.equal(out.global.market_cap_percentage_btc, null);

  sit({ coinlore: { data: [{ id: 1, symbol: "BTC", market_cap_usd: "0" }] } });
  out = await safeFetchGlobal();
  assert.equal(out.global.total_market_cap_usd, 0);
  assert.equal(out.global.market_cap_percentage_btc, null);
});

test("safeFetchGlobal: both sources failing gives null totals and an error", async () => {
  sit({});
  assert.deepEqual(await safeFetchGlobal(), {
    global: PRAZDNY_GLOBAL,
    source: null,
    error: "Global data unavailable",
  });
});
