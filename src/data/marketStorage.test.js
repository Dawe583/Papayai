/* marketStorage: watchlist/alerty per-user scoped v localStorage.
 *
 * PROC. Cross-tab data loss tridy "posledni zapis vitezi" vedla ke ztrate
   watchlistu. updateMarketState je transakcni - mutation na cerstvem stavu.
   Regression target: nekdo zjednodusi na write-through a ztrati cross-tab
   nebo private-mode tolerance.
 */
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../testDomHarness.js";

installDom();
globalThis.localStorage = window.localStorage;

let mod;
before(async () => {
  mod = await import("./marketStorage.js");
});

const KEY = "papayai-market-v1";

function freshState() {
  window.localStorage.clear();
}

test("readMarketState: prazdny storage vraci prazdny state", () => {
  freshState();
  const s = mod.readMarketState(null);
  assert.deepEqual(s, { watchlist: [], alerts: [] });
});

test("write+read roundtrip zachova watchlist a alerty", () => {
  freshState();
  mod.writeMarketState({ watchlist: ["bitcoin", "ethereum"], alerts: [{ id: "a1" }] }, null);
  const s = mod.readMarketState(null);
  assert.deepEqual(s.watchlist, ["bitcoin", "ethereum"]);
  assert.equal(s.alerts.length, 1);
});

test("readMarketState: korumpovany JSON vraci prazdny state", () => {
  freshState();
  // scoped storage klic - najdeme ho pres enumerate
  mod.writeMarketState({ watchlist: ["x"], alerts: [] }, null);
  const keys = [];
  for (let i = 0; i < window.localStorage.length; i += 1) keys.push(window.localStorage.key(i));
  const scopedKey = keys.find((k) => k.includes("market"));
  assert.ok(scopedKey, "scoped klic existuje");
  window.localStorage.setItem(scopedKey, "{corrupt!");
  const s = mod.readMarketState(null);
  assert.deepEqual(s, { watchlist: [], alerts: [] });
});

test("readMarketState: neplatne typy poli se normalizuji na prazdne", () => {
  freshState();
  mod.writeMarketState({ watchlist: ["x"], alerts: [] }, null);
  const keys = [];
  for (let i = 0; i < window.localStorage.length; i += 1) keys.push(window.localStorage.key(i));
  const scopedKey = keys.find((k) => k.includes("market"));
  window.localStorage.setItem(scopedKey, JSON.stringify({ watchlist: "not-array", alerts: 42 }));
  const s = mod.readMarketState(null);
  assert.deepEqual(s, { watchlist: [], alerts: [] });
});

test("updateMarketState: mutace se aplikuje na cerstvy stav (cross-tab safe)", () => {
  freshState();
  // tab A prida bitcoin
  mod.updateMarketState((st) => ({ ...st, watchlist: [...st.watchlist, "bitcoin"] }), null);
  // simulace: tab B mezitim zapsal ethereum primo
  const keys = [];
  for (let i = 0; i < window.localStorage.length; i += 1) keys.push(window.localStorage.key(i));
  const scopedKey = keys.find((k) => k.includes("market"));
  window.localStorage.setItem(scopedKey, JSON.stringify({ watchlist: ["ethereum"], alerts: [] }));
  // tab A prida sol - mutace musi zacit od cerstveho stavu (ethereum), ne od sve pameti
  const next = mod.updateMarketState((st) => ({ ...st, watchlist: [...st.watchlist, "solana"] }), null);
  assert.deepEqual(next.watchlist.sort(), ["ethereum", "solana"]);
});

test("updateMarketState: nefunkcni mutace vraci prazdny state", () => {
  freshState();
  const res = mod.updateMarketState(null, null);
  assert.deepEqual(res, { watchlist: [], alerts: [] });
});

test("updateMarketState: mutace vracejici non-object nemeni stav", () => {
  freshState();
  mod.writeMarketState({ watchlist: ["bitcoin"], alerts: [] }, null);
  const res = mod.updateMarketState(() => null, null);
  assert.deepEqual(res.watchlist, ["bitcoin"]);
});

test("per-user scoping: ruzni uzivatele maji oddelene stavy", () => {
  freshState();
  mod.writeMarketState({ watchlist: ["bitcoin"], alerts: [] }, "user-a");
  mod.writeMarketState({ watchlist: ["ethereum"], alerts: [] }, "user-b");
  assert.deepEqual(mod.readMarketState("user-a").watchlist, ["bitcoin"]);
  assert.deepEqual(mod.readMarketState("user-b").watchlist, ["ethereum"]);
});
