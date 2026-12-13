/* marketStore: watchlist a cenove alerty per-account pres MarketProvider/useMarket.
 *
 * PROC. MarketProvider obaluje celou aplikaci a drzi watchlist + cenove alerty
 * v React stavu synchronizovanem do scoped localStorage. Regrese ve validaci
 * alertu, transactional update nebo account izolaci by zpusobily ztratu dat
 * mezi taby nebo unik watchlistu mezi ucty.
 */
import { test, before, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { installDom, renderInto, cleanupDom } from "../testDomHarness.js";
import { readMarketState, writeMarketState } from "./marketStorage.js";

installDom();
globalThis.localStorage = window.localStorage;

let MarketProvider;
let useMarket;
let StoreContext;

before(async () => {
  const marketMod = await import("../../test-compiled/data/marketStore.js");
  const storeMod = await import("../../test-compiled/data/store.js");
  MarketProvider = marketMod.MarketProvider;
  useMarket = marketMod.useMarket;
  StoreContext = storeMod.StoreContext;
});

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(async () => {
  await cleanupDom(act);
});

async function mountMarket(user = null) {
  let api = null;
  function Probe() {
    api = useMarket();
    return null;
  }
  function Harness({ currentUser }) {
    return React.createElement(
      StoreContext.Provider,
      { value: { user: currentUser } },
      React.createElement(MarketProvider, null, React.createElement(Probe))
    );
  }
  const rendered = await renderInto(Harness, { currentUser: user }, React, createRoot, act);
  return {
    get: () => api,
    rerenderUser: async (nextUser) => {
      await act(async () => {
        rendered.root.render(React.createElement(Harness, { currentUser: nextUser }));
      });
    },
  };
}

test("useMarket: volani mimo MarketProvider vyhodi chybu", async () => {
  let caught = null;
  function Orphan() {
    try {
      useMarket();
    } catch (err) {
      caught = err;
    }
    return null;
  }
  await renderInto(Orphan, {}, React, createRoot, act);
  assert.ok(caught instanceof Error);
  assert.match(caught.message, /useMarket outside MarketProvider/);
});

test("toggleWatch: pridava, odebira, ignoruje null/undefined a uklada do localStorage", async () => {
  const m = await mountMarket(null);
  assert.deepEqual(m.get().watchlist, []);

  await act(async () => {
    m.get().toggleWatch("bitcoin");
  });
  assert.deepEqual(m.get().watchlist, ["bitcoin"]);
  assert.deepEqual(readMarketState(null).watchlist, ["bitcoin"]);

  await act(async () => {
    m.get().toggleWatch(null);
    m.get().toggleWatch(undefined);
  });
  assert.deepEqual(m.get().watchlist, ["bitcoin"]);

  await act(async () => {
    m.get().toggleWatch("ethereum");
  });
  assert.deepEqual(m.get().watchlist, ["bitcoin", "ethereum"]);

  await act(async () => {
    m.get().toggleWatch("bitcoin");
  });
  assert.deepEqual(m.get().watchlist, ["ethereum"]);
  assert.deepEqual(readMarketState(null).watchlist, ["ethereum"]);
});

test("toggleWatch: transakcni zapis zachova soubezny zapis druheho tabu v localStorage", async () => {
  const m = await mountMarket(null);
  await act(async () => {
    m.get().toggleWatch("bitcoin");
  });

  /* Druhy tab zapise solanu primo do localStorage bez vedomi prvniho tabu. */
  writeMarketState({ watchlist: ["bitcoin", "solana"], alerts: [] }, null);

  await act(async () => {
    m.get().toggleWatch("cardano");
  });
  const stored = readMarketState(null);
  assert.deepEqual(stored.watchlist.sort(), ["bitcoin", "cardano", "solana"]);
  assert.deepEqual(m.get().watchlist, ["bitcoin", "solana", "cardano"]);
});

test("obnova a vymazani v Nastaveni aktualizuji sledovane mince i upozorneni bez reloadu", async () => {
  const m = await mountMarket(null);
  await act(async () => {
    writeMarketState({ watchlist: ["bitcoin"], alerts: [{ id: "a" }] }, null);
    window.dispatchEvent(new window.Event("storage"));
  });
  assert.deepEqual(m.get().watchlist, ["bitcoin"]);
  assert.equal(m.get().alerts[0].id, "a");
  await act(async () => {
    window.localStorage.clear();
    window.dispatchEvent(new window.Event("storage"));
  });
  assert.deepEqual(m.get().watchlist, []);
  assert.deepEqual(m.get().alerts, []);
});

test("addAlert: vytvari platne alerty a odmita neplatne vstupy", async () => {
  const m = await mountMarket(null);
  let createdBelow = null;
  let createdAbove = null;
  let rejected = [];

  await act(async () => {
    createdBelow = m.get().addAlert({ coinId: "bitcoin", symbol: "BTC", direction: "below", target: "80000" });
    createdAbove = m.get().addAlert({ coinId: "ethereum", symbol: "ETH", direction: "above", target: 4000 });
    rejected.push(
      m.get().addAlert(),
      m.get().addAlert({ coinId: "", symbol: "BTC", direction: "above", target: 100 }),
      m.get().addAlert({ coinId: "bitcoin", symbol: "", direction: "above", target: 100 }),
      m.get().addAlert({ coinId: "bitcoin", symbol: "BTC", direction: "sideways", target: 100 }),
      m.get().addAlert({ coinId: "bitcoin", symbol: "BTC", direction: "above", target: -10 }),
      m.get().addAlert({ coinId: "bitcoin", symbol: "BTC", direction: "above", target: "abc" })
    );
  });

  assert.ok(createdBelow && createdBelow.id.startsWith("alert-"));
  assert.equal(createdBelow.direction, "below");
  assert.equal(createdBelow.target, 80000);
  assert.equal(createdBelow.triggered, false);

  assert.ok(createdAbove);
  assert.equal(createdAbove.direction, "above");
  assert.equal(createdAbove.target, 4000);

  for (const r of rejected) assert.equal(r, null);
  assert.equal(m.get().alerts.length, 2);
  assert.equal(readMarketState(null).alerts.length, 2);
});

test("removeAlert: odebere jen zvoleny alert a aktualizuje storage", async () => {
  const m = await mountMarket(null);
  let a1;
  let a2;
  await act(async () => {
    a1 = m.get().addAlert({ coinId: "bitcoin", symbol: "BTC", direction: "above", target: 95000 });
    a2 = m.get().addAlert({ coinId: "solana", symbol: "SOL", direction: "below", target: 120 });
  });
  assert.equal(m.get().alerts.length, 2);

  await act(async () => {
    m.get().removeAlert(a1.id);
  });
  assert.equal(m.get().alerts.length, 1);
  assert.equal(m.get().alerts[0].id, a2.id);
  assert.equal(readMarketState(null).alerts.length, 1);
  assert.equal(readMarketState(null).alerts[0].id, a2.id);
});

test("syncAlerts + clearTriggered: oznaci spustene alerty a vycisti jen triggered===true", async () => {
  const m = await mountMarket(null);
  await act(async () => {
    m.get().addAlert({ coinId: "bitcoin", symbol: "BTC", direction: "above", target: 90000 });
    m.get().addAlert({ coinId: "ethereum", symbol: "ETH", direction: "below", target: 2500 });
  });

  /* Neodpovidajici ceny nesmi alerty spustit. */
  const beforeRef = m.get().alerts;
  await act(async () => {
    m.get().syncAlerts({ bitcoin: 85000, ethereum: 3000 });
  });
  assert.equal(m.get().alerts, beforeRef);
  assert.equal(m.get().alerts.every((a) => a.triggered === false), true);

  /* Cena BTC prekroci cil -> pouze BTC alert se oznaci triggered=true. */
  await act(async () => {
    m.get().syncAlerts({ bitcoin: 91000, ethereum: 3000 });
  });
  const btcAlert = m.get().alerts.find((a) => a.coinId === "bitcoin");
  const ethAlert = m.get().alerts.find((a) => a.coinId === "ethereum");
  assert.equal(btcAlert.triggered, true);
  assert.equal(btcAlert.triggeredPrice, 91000);
  assert.equal(ethAlert.triggered, false);

  await act(async () => {
    m.get().clearTriggered();
  });
  assert.equal(m.get().alerts.length, 1);
  assert.equal(m.get().alerts[0].coinId, "ethereum");
  assert.equal(readMarketState(null).alerts.length, 1);
});

test("syncAlerts: pri nedostupnem ulozisti zachova a spusti upozorneni v pameti", async () => {
  const storage = globalThis.localStorage;
  globalThis.localStorage = null;
  try {
    const m = await mountMarket(null);
    await act(async () => {
      m.get().toggleWatch("bitcoin");
      m.get().addAlert({ coinId: "bitcoin", symbol: "BTC", direction: "above", target: 100 });
    });
    await act(async () => m.get().syncAlerts({ bitcoin: 101 }));
    assert.deepEqual(m.get().watchlist, ["bitcoin"]);
    assert.equal(m.get().alerts[0].triggeredPrice, 101);
  } finally {
    globalThis.localStorage = storage;
  }
});

test("izolace uctu: prepnuti userId nacita oddeleny watchlist a alerty bez uniku", async () => {
  writeMarketState({ watchlist: ["bitcoin"], alerts: [] }, null);
  writeMarketState({ watchlist: ["ethereum", "solana"], alerts: [] }, "user-1");

  const m = await mountMarket(null);
  assert.deepEqual(m.get().watchlist, ["bitcoin"]);

  await m.rerenderUser({ id: "user-1" });
  assert.deepEqual(m.get().watchlist, ["ethereum", "solana"]);

  await act(async () => {
    m.get().toggleWatch("dogecoin");
  });
  assert.deepEqual(readMarketState("user-1").watchlist, ["ethereum", "solana", "dogecoin"]);
  assert.deepEqual(readMarketState(null).watchlist, ["bitcoin"]);

  await m.rerenderUser({ id: "user-2" });
  assert.deepEqual(m.get().watchlist, []);
});
