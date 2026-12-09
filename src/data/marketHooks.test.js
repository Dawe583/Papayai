/* marketHooks: sdilene trzni hooky nad marketCache a crypto.js.
 *
 * PROC. Hooky sdili modulove zdroje (useMarkets, useCryptoRates) a klicovane
 * cache (useCoin, useChart). Regrese v enabled=false (zbytecne sitove dotazy),
 * chybejici refresh nebo ztrata sdileni cache mezi pohledy by znasobila API
 * traffic a vyvolala rate-limit 429.
 */
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { installDom, renderInto, cleanupDom } from "../testDomHarness.js";
import { resetEndpointCache } from "./crypto.js";
import {
  useMarkets,
  useCryptoRates,
  useCoin,
  useChart,
} from "./marketHooks.js";

installDom();

let originalFetch;
let fetchLog = [];
let fetchPayloadCounter = 0;

function makeResponse(body, ok = true, status = 200) {
  return {
    ok,
    status,
    async json() {
      return body;
    },
  };
}

function setupMockFetch() {
  fetchLog = [];
  globalThis.fetch = async (url) => {
    const href = String(url);
    fetchLog.push(href);
    fetchPayloadCounter += 1;
    const seq = fetchPayloadCounter;

    if (href.includes("/simple/price")) {
      return makeResponse({
        bitcoin: { czk: 2000000 + seq, usd: 90000 + seq, usd_24h_change: 2.5 },
        ethereum: { czk: 70000 + seq, usd: 3000 + seq, usd_24h_change: -1.2 },
        solana: { czk: 4000 + seq, usd: 180 + seq, usd_24h_change: 4.1 },
      });
    }
    if (href.includes("/coins/markets")) {
      return makeResponse([
        {
          id: "bitcoin",
          symbol: "btc",
          name: "Bitcoin",
          current_price: 90000 + seq,
          market_cap: 1800000000000,
          market_cap_rank: 1,
          total_volume: 45000000000,
          price_change_percentage_24h: 2.5,
          price_change_percentage_7d_in_currency: 6.1,
        },
      ]);
    }
    if (href.includes("/market_chart")) {
      const m = href.match(/\/coins\/([^/]+)\/market_chart/);
      const id = m ? decodeURIComponent(m[1]) : "bitcoin";
      return makeResponse({
        prices: [[1000, 100 + seq], [2000, 120 + seq]],
        market_caps: [[1000, 1000000], [2000, 1100000]],
        total_volumes: [[1000, 50000], [2000, 60000]],
        _coin: id,
      });
    }
    if (href.includes("/coins/")) {
      const m = href.match(/\/coins\/([^/?]+)/);
      const id = m ? decodeURIComponent(m[1]) : "unknown";
      return makeResponse({
        id,
        symbol: id.slice(0, 3),
        name: id.toUpperCase(),
        market_data: {
          current_price: { usd: 500 + seq },
          market_cap: { usd: 500000000 },
          total_volume: { usd: 25000000 },
          price_change_percentage_24h: 1.5,
          price_change_percentage_7d: 3.0,
        },
      });
    }
    throw new Error("Unexpected fetch URL in marketHooks.test.js: " + href);
  };
}

async function flushAsync() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
    await Promise.resolve();
  });
}

before(() => {
  originalFetch = globalThis.fetch;
});

after(() => {
  globalThis.fetch = originalFetch;
});

beforeEach(() => {
  resetEndpointCache();
  setupMockFetch();
});

afterEach(async () => {
  await cleanupDom(act);
});

/* Testy s enabled=false musi bezet jako prvni, nez sdilene modulove zdroje
   (marketsResource, ratesResource) ziskaji prvniho aktivniho odberatele. */
test("enabled=false a chybejici coinId: zadny hook nevola sit a drzi loading=false", async () => {
  let marketsSnap;
  let ratesSnap;
  let coinSnap;
  let chartSnap;

  function Probe() {
    marketsSnap = useMarkets(60000, false);
    ratesSnap = useCryptoRates(false);
    coinSnap = useCoin("bitcoin", false);
    chartSnap = useChart(null, 7);
    return null;
  }

  await renderInto(Probe, {}, React, createRoot, act);
  await flushAsync();

  assert.equal(fetchLog.length, 0);
  assert.equal(marketsSnap.markets, null);
  assert.equal(marketsSnap.loading, false);
  assert.equal(typeof marketsSnap.refresh, "function");

  assert.equal(ratesSnap.rates, null);
  assert.equal(ratesSnap.loading, false);
  assert.equal(typeof ratesSnap.refresh, "function");

  assert.equal(coinSnap.coin, null);
  assert.equal(coinSnap.loading, false);
  assert.equal(coinSnap.error, null);
  assert.equal(typeof coinSnap.refresh, "function");

  assert.equal(chartSnap.chart, null);
  assert.equal(chartSnap.loading, false);
  assert.equal(chartSnap.error, null);
  assert.equal(typeof chartSnap.refresh, "function");
});

test("useMarkets: vice soubeznych odberatelu sdili jediny fetch a cache", async () => {
  let snapA;
  let snapB;

  function ConsumerA() {
    snapA = useMarkets(60000, true);
    return null;
  }
  function ConsumerB() {
    snapB = useMarkets(60000, true);
    return null;
  }
  function App() {
    return React.createElement(
      React.Fragment,
      null,
      React.createElement(ConsumerA),
      React.createElement(ConsumerB)
    );
  }

  await renderInto(App, {}, React, createRoot, act);
  await flushAsync();

  const marketCalls = fetchLog.filter((u) => u.includes("/coins/markets"));
  assert.equal(marketCalls.length, 1);
  assert.ok(Array.isArray(snapA.markets));
  assert.equal(snapA.markets[0].id, "bitcoin");
  assert.equal(snapA.markets, snapB.markets);
  assert.equal(snapA.updatedAt, snapB.updatedAt);
  assert.equal(snapA.loading, false);
  assert.equal(typeof snapA.refresh, "function");

  /* Rucni refresh po vycisteni TTL endpointCache musi provest novy dotaz
     a aktualizovat oba sdilene odberatele naraz. */
  const prevPrice = snapA.markets[0].current_price;
  resetEndpointCache();
  await act(async () => {
    await snapA.refresh();
  });
  assert.equal(fetchLog.filter((u) => u.includes("/coins/markets")).length, 2);
  assert.notEqual(snapB.markets[0].current_price, prevPrice);
});

test("useMarkets(60000, false): po naplneni cache stale nevola sit pri disabled odberu", async () => {
  let snap;
  function DisabledConsumer() {
    snap = useMarkets(60000, false);
    return null;
  }
  await renderInto(DisabledConsumer, {}, React, createRoot, act);
  await flushAsync();

  assert.equal(fetchLog.length, 0);
  assert.equal(snap.loading, false);
  assert.ok(Array.isArray(snap.markets));
});

test("useCryptoRates: sdili jeden poller napric odberateli a refresh nacte nove kurzy", async () => {
  let r1;
  let r2;
  function View1() {
    r1 = useCryptoRates(true);
    return null;
  }
  function View2() {
    r2 = useCryptoRates(true);
    return null;
  }
  function App() {
    return React.createElement(React.Fragment, null, React.createElement(View1), React.createElement(View2));
  }

  await renderInto(App, {}, React, createRoot, act);
  await flushAsync();

  assert.equal(fetchLog.filter((u) => u.includes("/simple/price")).length, 1);
  assert.equal(r1.rates.length, 3);
  assert.equal(r1.rates, r2.rates);
  assert.equal(typeof r1.refresh, "function");

  const firstBtcUsd = r1.rates.find((c) => c.id === "bitcoin").usd;
  await act(async () => {
    await r1.refresh();
  });
  assert.equal(fetchLog.filter((u) => u.includes("/simple/price")).length, 2);
  assert.notEqual(r2.rates.find((c) => c.id === "bitcoin").usd, firstBtcUsd);
});

test("useCoin: klicovana cache sdili data stejneho coinu a izoluje ruzne coiny", async () => {
  let ethSnap1;
  let ethSnap2;
  let solSnap;

  function EthA() {
    ethSnap1 = useCoin("ethereum", true);
    return null;
  }
  function EthB() {
    ethSnap2 = useCoin("ethereum", true);
    return null;
  }
  function Sol() {
    solSnap = useCoin("solana", true);
    return null;
  }
  function App() {
    return React.createElement(
      React.Fragment,
      null,
      React.createElement(EthA),
      React.createElement(EthB),
      React.createElement(Sol)
    );
  }

  await renderInto(App, {}, React, createRoot, act);
  await flushAsync();

  assert.equal(fetchLog.filter((u) => u.endsWith("/coins/ethereum")).length, 1);
  assert.equal(fetchLog.filter((u) => u.endsWith("/coins/solana")).length, 1);
  assert.equal(ethSnap1.coin.id, "ethereum");
  assert.equal(ethSnap1.coin, ethSnap2.coin);
  assert.equal(solSnap.coin.id, "solana");
  assert.equal(typeof ethSnap1.refresh, "function");

  /* Rucni refresh jednoho coinu aktualizuje oba odberatele v cache a nevola solanu. */
  const prevEthPrice = ethSnap1.coin.current_price;
  await act(async () => {
    await ethSnap1.refresh();
  });
  assert.equal(fetchLog.filter((u) => u.endsWith("/coins/ethereum")).length, 2);
  assert.equal(fetchLog.filter((u) => u.endsWith("/coins/solana")).length, 1);
  assert.notEqual(ethSnap2.coin.current_price, prevEthPrice);
});

test("useChart: sdili cache podle coinId+days a nabizi refresh", async () => {
  let c7a;
  let c7b;
  let c30;

  function Chart7A() {
    c7a = useChart("bitcoin", 7);
    return null;
  }
  function Chart7B() {
    c7b = useChart("bitcoin", 7);
    return null;
  }
  function Chart30() {
    c30 = useChart("bitcoin", 30);
    return null;
  }
  function App() {
    return React.createElement(
      React.Fragment,
      null,
      React.createElement(Chart7A),
      React.createElement(Chart7B),
      React.createElement(Chart30)
    );
  }

  await renderInto(App, {}, React, createRoot, act);
  await flushAsync();

  assert.equal(fetchLog.filter((u) => u.includes("days=7")).length, 1);
  assert.equal(fetchLog.filter((u) => u.includes("days=30")).length, 1);
  assert.equal(c7a.chart, c7b.chart);
  assert.notEqual(c7a.chart, c30.chart);
  assert.equal(c7a.chart.prices.length, 2);
  assert.equal(typeof c7a.refresh, "function");

  const prevPrice = c7a.chart.prices[0][1];
  await act(async () => {
    await c7a.refresh();
  });
  assert.equal(fetchLog.filter((u) => u.includes("days=7")).length, 2);
  assert.notEqual(c7b.chart.prices[0][1], prevPrice);
});
