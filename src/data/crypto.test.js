/* D95 - testy normalizace odpovedi CoinGecko v crypto.js. Sit se nevola:
   fetch je nahrazen jednoduchou funkci, ktera vrati predem dany objekt.
   Jen node:test a node:assert, zadne zavislosti. Vstupy jsou minimalni
   objekty. Spusteni: node --test src/data/crypto.test.js */
import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { fetchCrypto, fetchMarkets, fetchGlobal, fetchChart, fetchCoin, money, resetEndpointCache } from "./crypto.js";
import { money as formatMoney } from "./format.js";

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

/* Vsechna pole trhu, ktera fetchMarkets vraci. */
const POLE_TRHU = [
  "id",
  "symbol",
  "name",
  "image",
  "current_price",
  "market_cap",
  "market_cap_rank",
  "total_volume",
  "price_change_percentage_24h",
  "price_change_percentage_7d_in_currency",
  "ath",
  "ath_change_percentage",
  "circulating_supply",
  "total_supply",
  "sparkline_in_7d",
];

/* --- fetchCrypto --- */

test("fetchCrypto: three fixed coins, missing rates are null", async () => {
  sit({ coingecko: { bitcoin: { czk: 20, usd: 1, usd_24h_change: -2 } } });
  const out = await fetchCrypto();
  assert.deepEqual(out, [
    { id: "bitcoin", symbol: "BTC", name: "Bitcoin", czk: 20, usd: 1, change: -2 },
    { id: "ethereum", symbol: "ETH", name: "Ethereum", czk: null, usd: null, change: null },
    { id: "solana", symbol: "SOL", name: "Solana", czk: null, usd: null, change: null },
  ]);
});

test("fetchCrypto: a zero rate stays zero", async () => {
  sit({ coingecko: { bitcoin: { czk: 0, usd: 0, usd_24h_change: 0 } } });
  const out = await fetchCrypto();
  assert.deepEqual(out[0], { id: "bitcoin", symbol: "BTC", name: "Bitcoin", czk: 0, usd: 0, change: 0 });
});

test("fetchCrypto: failed request reports Rates unavailable", async () => {
  sit({});
  await assert.rejects(fetchCrypto(), { message: "Rates unavailable" });
});
test("fetchCrypto: malformed whole body rejects instead of nulling every rate", async () => {
  /* Review low: error-shaped odpoved se drive tise zmenila v same null
     ceny - uzivatel videl prazdne hodnoty bez jakekoli chyby. Error-shaped
     telo je chyba endpointu a ma se hlasit. */
  for (const body of [
    { status: { error_code: 429, error_message: "rate limited" } },
    ["not", "an", "object"],
    "string body",
  ]) {
    sit({ coingecko: body });
    await assert.rejects(fetchCrypto(), { message: "Rates unavailable" });
  }
});

test("fetchCrypto: malformed per-coin fields become null, valid coins survive", async () => {
  /* Review low per-coin resilience: jeden vadny zaznam nesmi znehodnotit
     ostatni mince ani propustit neciselne hodnoty do UI. */
  sit({
    coingecko: {
      bitcoin: { czk: "garbage", usd: NaN, usd_24h_change: null },
      ethereum: { czk: 50000, usd: 2000, usd_24h_change: 1.5 },
      solana: null,
    },
  });
  const out = await fetchCrypto();
  assert.deepEqual(out[0], { id: "bitcoin", symbol: "BTC", name: "Bitcoin", czk: null, usd: null, change: null });
  assert.deepEqual(out[1], { id: "ethereum", symbol: "ETH", name: "Ethereum", czk: 50000, usd: 2000, change: 1.5 });
  assert.deepEqual(out[2], { id: "solana", symbol: "SOL", name: "Solana", czk: null, usd: null, change: null });
});

test("fetchMarkets: perPage and page are clamped into the API bounds", async () => {
  /* Review low: perPage/page se interpolovaly primo do URL. CoinGecko
     akceptuje per_page 1-250, page je kladne cele cislo. */
  sit({ coingecko: [] });
  await fetchMarkets({ perPage: 99999, page: 0 });
  assert.match(adresy[0], /per_page=250/);
  assert.match(adresy[0], /[?&]page=1/);
  sit({ coingecko: [] });
  await fetchMarkets({ perPage: 0, page: -5 });
  assert.match(adresy[0], /per_page=1/);
  assert.match(adresy[0], /[?&]page=1/);
  sit({ coingecko: [] });
  await fetchMarkets({ perPage: "junk", page: NaN });
  assert.match(adresy[0], /per_page=50/);
  assert.match(adresy[0], /[?&]page=1/);
});

test("fetchChart: days is clamped to a positive integer within API bounds", async () => {
  /* Review low: days se interpolovalo do URL bez kontroly. CoinGecko
     market_chart akceptuje max 365 dni na free tieru. */
  sit({ coingecko: {} });
  await fetchChart("a", 99999);
  assert.match(adresy[0], /days=365/);
  sit({ coingecko: {} });
  await fetchChart("a", 0);
  assert.match(adresy[0], /days=1/);
  sit({ coingecko: {} });
  await fetchChart("a", "junk");
  assert.match(adresy[0], /days=7/);
});

/* --- fetchMarkets --- */

test("fetchMarkets: keeps the known fields, drops the rest, missing is null", async () => {
  sit({ coingecko: [{ id: "a", symbol: "A", current_price: 0, market_cap: 5, extra: 1 }] });
  const out = await fetchMarkets();
  assert.equal(out.length, 1);
  assert.deepEqual(Object.keys(out[0]), POLE_TRHU);
  assert.equal(out[0].id, "a");
  assert.equal(out[0].symbol, "A");
  assert.equal(out[0].current_price, 0);
  assert.equal(out[0].market_cap, 5);
  for (const key of POLE_TRHU.slice(2)) {
    if (key === "current_price" || key === "market_cap") continue;
    assert.equal(out[0][key], null, key);
  }
});

test("fetchMarkets: non-array response is treated as failure, engaging the fallback", async () => {
  /* CoinGecko vraci pri rate limitu obcas 200 s objektem misto pole - to je
     chyba, ne prazdna stranka. Fallback na CoinLore musi zabelet; kdyz je i
     CoinLore mrtvy, propaguje se Markets unavailable (review views medium). */
  sit({ coingecko: { error: "x" } });
  await assert.rejects(fetchMarkets(), { message: "Markets unavailable" });
  sit({ coingecko: { error: "x" }, coinlore: { data: [{ id: 90, symbol: "A", name: "An", price_usd: "1" }] } });
  const out = await fetchMarkets();
  assert.equal(out.length, 1, "fallback data prosla");
});

test("fetchMarkets: currency, page size and page reach the request", async () => {
  sit({ coingecko: [] });
  await fetchMarkets({ vsCurrency: "czk", perPage: 7, page: 3 });
  assert.equal(adresy.length, 1);
  assert.match(adresy[0], /vs_currency=czk/);
  assert.match(adresy[0], /per_page=7/);
  assert.match(adresy[0], /[?&]page=3/);
});

test("fetchMarkets: falls back to CoinLore when CoinGecko fails", async () => {
  sit({ coinlore: { data: [{ id: 90, symbol: "A", name: "An", price_usd: "2.5" }] } });
  const out = await fetchMarkets({ perPage: 7 });
  assert.equal(out.length, 1);
  assert.equal(out[0].id, "90");
  assert.equal(out[0].current_price, 2.5);
  assert.match(adresy[1], /limit=7/);
});

test("fetchMarkets: both sources failing reports Markets unavailable", async () => {
  sit({});
  await assert.rejects(fetchMarkets(), { message: "Markets unavailable" });
});

/* --- fetchGlobal --- */

test("fetchGlobal: flattens the nested totals", async () => {
  sit({
    coingecko: {
      data: {
        total_market_cap: { usd: 100, czk: 2000 },
        total_volume: { usd: 10 },
        market_cap_percentage: { btc: 60, eth: 20 },
        market_cap_change_percentage_24h_usd: -1.5,
        active_cryptocurrencies: 3,
      },
    },
  });
  assert.deepEqual(await fetchGlobal(), {
    total_market_cap_usd: 100,
    total_volume_usd: 10,
    market_cap_percentage_btc: 60,
    market_cap_percentage_eth: 20,
    market_cap_change_percentage_24h_usd: -1.5,
    active_cryptocurrencies: 3,
  });
});

test("fetchGlobal: empty response is all null, never zero", async () => {
  const prazdne = {
    total_market_cap_usd: null,
    total_volume_usd: null,
    market_cap_percentage_btc: null,
    market_cap_percentage_eth: null,
    market_cap_change_percentage_24h_usd: null,
    active_cryptocurrencies: null,
  };
  for (const body of [null, {}, { data: {} }]) {
    sit({ coingecko: body });
    assert.deepEqual(await fetchGlobal(), prazdne);
  }
});

test("fetchGlobal: failed request reports Global data unavailable", async () => {
  sit({});
  await assert.rejects(fetchGlobal(), { message: "Global data unavailable" });
});

test("fetchGlobal: vypadek CoinGecko odhaduje soucty z CoinLore trhu", async () => {
  /* /global padne, coinlore trhy ale jedou - kapitalizace a objem se sectou,
     dominance BTC je podil. drive tato logika zila v mrtvem marketFallback. */
  sit({
    coinlore: {
      data: [
        { id: "90", nameid: "bitcoin", symbol: "BTC", price_usd: "1", market_cap_usd: "600", volume24: 60 },
        { id: "1", nameid: "ethereum", symbol: "ETH", price_usd: "1", market_cap_usd: "400", volume24: 40 },
      ],
    },
  });
  const out = await fetchGlobal();
  assert.equal(out.total_market_cap_usd, 1000);
  assert.equal(out.total_volume_usd, 100);
  assert.equal(out.market_cap_percentage_btc, 60);
  assert.equal(out.active_cryptocurrencies, 2);
});

test("fetchCoin: vypadek CoinGecko pada na CoinLore ticker", async () => {
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes("coingecko")) return { ok: false, status: 500, json: async () => null };
    if (u.includes("/tickers/")) {
      return { ok: true, status: 200, json: async () => ({ data: [{ id: "90", nameid: "bitcoin", symbol: "BTC" }] }) };
    }
    if (u.includes("/ticker/")) {
      return {
        ok: true,
        status: 200,
        json: async () => [{ id: "90", symbol: "BTC", name: "Bitcoin", price_usd: "60000", rank: "1" }],
      };
    }
    return { ok: false, status: 500, json: async () => null };
  };
  const detail = await fetchCoin("bitcoin");
  assert.equal(detail.id, "bitcoin");
  assert.equal(detail.current_price, 60000);
});

test("fetchCoin: coinlore fallback s canonical id i pro mapovane slugu", async () => {
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes("coingecko")) return { ok: false, status: 500, json: async () => null };
    if (u.includes("/tickers/")) {
      return { ok: true, status: 200, json: async () => ({ data: [{ id: "777", nameid: "toncoin", symbol: "TON" }] }) };
    }
    if (u.includes("/ticker/")) {
      return {
        ok: true,
        status: 200,
        json: async () => [{ id: "777", symbol: "TON", name: "Toncoin", price_usd: "5" }],
      };
    }
    return { ok: false, status: 500, json: async () => null };
  };
  const detail = await fetchCoin("the-open-network");
  assert.ok(detail, "detail pres fallback");
  assert.equal(detail.id, "the-open-network");
  assert.equal(detail.symbol, "TON");
});

/* --- fetchChart --- */

test("fetchChart: passes the three series through", async () => {
  sit({ coingecko: { prices: [[1, 2]], market_caps: [[1, 3]], total_volumes: [[1, 4]] } });
  assert.deepEqual(await fetchChart("a", 30), {
    prices: [[1, 2]],
    market_caps: [[1, 3]],
    total_volumes: [[1, 4]],
  });
  assert.match(adresy[0], /\/coins\/a\/market_chart/);
  assert.match(adresy[0], /days=30/);
});

test("fetchChart: missing series are empty lists", async () => {
  for (const body of [null, {}, { prices: "x", market_caps: null }]) {
    sit({ coingecko: body });
    assert.deepEqual(await fetchChart("a"), { prices: [], market_caps: [], total_volumes: [] });
  }
});

test("fetchChart: the coin id is encoded into the path", async () => {
  sit({ coingecko: {} });
  await fetchChart("a/b c");
  assert.match(adresy[0], /\/coins\/a%2Fb%20c\/market_chart/);
});

/* --- fetchCoin --- */

test("fetchCoin: reads the usd values from market_data", async () => {
  sit({
    coingecko: {
      id: "a",
      symbol: "A",
      name: "An",
      image: { large: "L", small: "S" },
      market_cap_rank: 4,
      market_data: {
        current_price: { usd: 0, czk: 9 },
        market_cap: { usd: 5 },
        total_volume: { usd: 6 },
        price_change_percentage_24h: -1,
        ath: { usd: 7 },
        ath_change_percentage: { usd: -8 },
        circulating_supply: 9,
        total_supply: 10,
      },
    },
  });
  assert.deepEqual(await fetchCoin("a"), {
    id: "a",
    symbol: "A",
    name: "An",
    image: "L",
    current_price: 0,
    market_cap: 5,
    market_cap_rank: 4,
    total_volume: 6,
    price_change_percentage_24h: -1,
    price_change_percentage_7d_in_currency: null,
    ath: 7,
    ath_change_percentage: -8,
    circulating_supply: 9,
    total_supply: 10,
  });
});

test("fetchCoin: 7d change from the currency map is a number, scalar is the fallback", async () => {
  sit({
    coingecko: {
      id: "a",
      market_data: {
        price_change_percentage_7d_in_currency: { usd: -11.2, czk: -10.7 },
        price_change_percentage_7d: -11.1,
      },
    },
  });
  assert.equal((await fetchCoin("a")).price_change_percentage_7d_in_currency, -11.2);

  sit({ coingecko: { id: "a", market_data: { price_change_percentage_7d: -3.5 } } });
  assert.equal((await fetchCoin("a")).price_change_percentage_7d_in_currency, -3.5);
});

test("fetchCoin: empty response is all null", async () => {
  for (const body of [null, {}, { market_data: {} }]) {
    sit({ coingecko: body });
    const out = await fetchCoin("a");
    for (const [key, value] of Object.entries(out)) assert.equal(value, null, key);
    assert.equal(Object.keys(out).length, 14);
  }
});

test("fetchCoin: failed request reports Coin unavailable", async () => {
  sit({});
  await assert.rejects(fetchCoin("a"), { message: "Coin unavailable" });
});

/* --- error-shaped odpovedi (HTTP 200 s {status:{error_code}}) --- */

test("getJson shape: error-shaped body se hlasi jako chyba, ne jako prazdna data", async () => {
  sit({ coingecko: { status: { error_code: 429, error_message: "rate limited" } } });
  await assert.rejects(fetchCoin("a"), { message: "Coin unavailable" });
});

test("fetchChart: error-shaped body nepadne do cache jako prazdny chart", async () => {
  sit({ coingecko: { status: { error_code: 429, error_message: "rate limited" } } });
  await assert.rejects(fetchChart("a"), { message: "Chart unavailable" });
});

test("fetchGlobal: error-shaped body spadne na coinlore fallback, ne na prazdne nuly", async () => {
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes("coingecko")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ status: { error_code: 429, error_message: "rate limited" } }),
      };
    }
    if (u.includes("/tickers/")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ data: [{ id: "90", nameid: "bitcoin", symbol: "BTC", price_usd: "60000", market_cap_usd: "1200", volume24: "60" }] }),
      };
    }
    return { ok: false, status: 500, json: async () => null };
  };
  const out = await fetchGlobal();
  assert.equal(out.total_market_cap_usd, 1200, "fallback musi secist coinlore trhy, ne nuly");
});

/* --- money --- */

test("money: the export is the format.js implementation", () => {
  assert.equal(money, formatMoney);
  assert.equal(money(null), "Not recorded");
  assert.equal(money(NaN, "USD"), "Not recorded");
  assert.equal(money("abc"), "Not recorded");
  assert.equal(money(1234.5, "USD"), "$1,235");
});
