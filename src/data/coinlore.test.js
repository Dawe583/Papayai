/* D95 - testy normalizace trhu z CoinLore. Sit se nevola: fetch je nahrazen
   jednoduchou funkci, ktera vrati predem dany objekt. Jen node:test a
   node:assert, zadne zavislosti. Spusteni: node --test src/data/coinlore.test.js */
import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { fetchCoinLoreMarkets, coinloreRateLimit } from "./coinlore.js";

const puvodniFetch = globalThis.fetch;
let adresy = [];

/* Nahrada fetch bez site: vrati dany objekt jako JSON odpoved a zapamatuje
   si adresu pozadavku. */
function odpoved(body, ok = true) {
  adresy = [];
  globalThis.fetch = async (url) => {
    adresy.push(String(url));
    return { ok, status: ok ? 200 : 500, json: async () => body };
  };
}

afterEach(() => {
  globalThis.fetch = puvodniFetch;
});

test("fetchCoinLoreMarkets: text numbers become numbers in the CoinGecko shape", async () => {
  odpoved({
    data: [
      {
        id: 90,
        symbol: "A",
        name: "An",
        price_usd: "2.50",
        market_cap_usd: "100",
        rank: 1,
        volume24: 10.5,
        percent_change_24h: "-1.5",
        percent_change_7d: "0",
        csupply: "7",
        msupply: "21",
      },
    ],
  });
  assert.deepEqual(await fetchCoinLoreMarkets(), [
    {
      id: "90",
      symbol: "A",
      name: "An",
      current_price: 2.5,
      market_cap: 100,
      market_cap_rank: 1,
      total_volume: 10.5,
      price_change_percentage_24h: -1.5,
      price_change_percentage_7d_in_currency: 0,
      sparkline_in_7d: { price: [] },
      image: null,
      ath: null,
      ath_change_percentage: null,
      circulating_supply: 7,
      max_supply: 21,
    },
  ]);
});

test("fetchCoinLoreMarkets: empty, missing or non-numeric values are null, not zero or NaN", async () => {
  odpoved({ data: [{ id: 1, price_usd: "", market_cap_usd: null, volume24: "abc", msupply: "Infinity" }] });
  const [row] = await fetchCoinLoreMarkets();
  assert.equal(row.symbol, null);
  assert.equal(row.name, null);
  for (const key of [
    "current_price",
    "market_cap",
    "market_cap_rank",
    "total_volume",
    "price_change_percentage_24h",
    "price_change_percentage_7d_in_currency",
    "circulating_supply",
    "max_supply",
  ]) {
    assert.equal(row[key], null, key);
  }
});

test("fetchCoinLoreMarkets: response without a data list is an empty list", async () => {
  for (const body of [null, {}, { data: "x" }, { data: [] }]) {
    odpoved(body);
    assert.deepEqual(await fetchCoinLoreMarkets(), []);
  }
});

test("fetchCoinLoreMarkets: the limit reaches the request, default is 50", async () => {
  odpoved({ data: [] });
  await fetchCoinLoreMarkets();
  assert.match(adresy[0], /limit=50$/);
  odpoved({ data: [] });
  await fetchCoinLoreMarkets(7);
  assert.match(adresy[0], /limit=7$/);
});

test("fetchCoinLoreMarkets: failed request reports Fallback markets unavailable", async () => {
  odpoved(null, false);
  await assert.rejects(fetchCoinLoreMarkets(), { message: "Fallback markets unavailable" });
  globalThis.fetch = async () => {
    throw new TypeError("offline");
  };
  await assert.rejects(fetchCoinLoreMarkets(), { message: "Fallback markets unavailable" });
});

test("coinloreRateLimit: a non-empty text", () => {
  assert.equal(typeof coinloreRateLimit(), "string");
  assert.ok(coinloreRateLimit().length > 0);
});
