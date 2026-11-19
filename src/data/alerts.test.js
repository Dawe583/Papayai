/* D95 - testy cenovych upozorneni. Jen node:test a node:assert, zadne
   zavislosti. Vstupy jsou minimalni objekty a trivialni cisla.
   Spusteni: node --test src/data/alerts.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { checkAlerts, summarizeAlerts, validateAlert } from "./alerts.js";

/* --- checkAlerts --- */

test("checkAlerts: above fires when the price reaches or passes the target", () => {
  const alerts = [
    { id: 1, coinId: "a", target: 100, direction: "above" },
    { id: 2, coinId: "a", target: 150, direction: "above" },
    { id: 3, coinId: "a", target: 151, direction: "above" },
  ];
  const { triggered, active } = checkAlerts(alerts, { a: 150 });
  assert.deepEqual(triggered.map((x) => x.id), [1, 2]);
  assert.deepEqual(active.map((x) => x.id), [3]);
});

test("checkAlerts: below fires when the price reaches or drops under the target", () => {
  const alerts = [
    { id: 1, coinId: "a", target: 200, direction: "below" },
    { id: 2, coinId: "a", target: 150, direction: "below" },
    { id: 3, coinId: "a", target: 149, direction: "below" },
  ];
  const { triggered, active } = checkAlerts(alerts, { a: 150 });
  assert.deepEqual(triggered.map((x) => x.id), [1, 2]);
  assert.deepEqual(active.map((x) => x.id), [3]);
});

test("checkAlerts: fired alert is a new copy with the price and a timestamp", () => {
  const alert = { id: 1, coinId: "a", target: 100, direction: "above" };
  const snapshot = JSON.stringify(alert);
  const { triggered } = checkAlerts([alert], { a: 150 });
  assert.equal(triggered.length, 1);
  assert.notEqual(triggered[0], alert);
  assert.equal(triggered[0].triggered, true);
  assert.equal(triggered[0].triggeredPrice, 150);
  assert.equal(Number.isNaN(Date.parse(triggered[0].triggeredAt)), false);
  assert.equal(JSON.stringify(alert), snapshot, "input alert must not change");
});

test("checkAlerts: unmet alert stays active as the same object", () => {
  const alert = { id: 1, coinId: "a", target: 100, direction: "above" };
  const { triggered, active } = checkAlerts([alert], { a: 50 });
  assert.equal(triggered.length, 0);
  assert.equal(active[0], alert);
});

test("checkAlerts: already triggered alert stays triggered and unchanged", () => {
  const alert = { id: 1, coinId: "a", target: 100, direction: "above", triggered: true };
  const { triggered, active } = checkAlerts([alert], {});
  assert.equal(triggered[0], alert);
  assert.equal(active.length, 0);
});

test("checkAlerts: unknown coin or non-numeric price never fires", () => {
  const alerts = [{ coinId: "a", target: 100, direction: "above" }];
  assert.equal(checkAlerts(alerts, {}).triggered.length, 0);
  assert.equal(checkAlerts(alerts, { a: "150" }).triggered.length, 0);
  assert.equal(checkAlerts(alerts, { a: NaN }).triggered.length, 0);
  assert.equal(checkAlerts(alerts, { a: null }).triggered.length, 0);
  assert.equal(checkAlerts(alerts, null).active.length, 1);
  assert.equal(checkAlerts(alerts, undefined).active.length, 1);
});

test("checkAlerts: unknown direction or non-numeric target never fires", () => {
  const alerts = [
    { coinId: "a", target: 100, direction: "sideways" },
    { coinId: "a", target: "100", direction: "above" },
    { coinId: "a", target: NaN, direction: "below" },
    { coinId: "a", direction: "above" },
  ];
  const { triggered, active } = checkAlerts(alerts, { a: 150 });
  assert.equal(triggered.length, 0);
  assert.equal(active.length, 4);
});

test("checkAlerts: missing list gives empty groups, empty entries are skipped", () => {
  assert.deepEqual(checkAlerts(null, { a: 1 }), { triggered: [], active: [] });
  assert.deepEqual(checkAlerts(undefined, { a: 1 }), { triggered: [], active: [] });
  assert.deepEqual(checkAlerts([], { a: 1 }), { triggered: [], active: [] });
  assert.deepEqual(checkAlerts([null, "x", 5], { a: 1 }), { triggered: [], active: [] });
});

/* --- summarizeAlerts --- */

test("summarizeAlerts: counts triggered and active alerts", () => {
  const summary = summarizeAlerts([{ triggered: true }, { triggered: false }, {}]);
  assert.deepEqual(summary, { active: 2, triggered: 1 });
});

test("summarizeAlerts: missing list is zero and zero", () => {
  assert.deepEqual(summarizeAlerts(null), { active: 0, triggered: 0 });
  assert.deepEqual(summarizeAlerts(undefined), { active: 0, triggered: 0 });
  assert.deepEqual(summarizeAlerts([]), { active: 0, triggered: 0 });
});

test("summarizeAlerts: matches the group sizes from checkAlerts", () => {
  const alerts = [
    { coinId: "a", target: 100, direction: "above" },
    { coinId: "a", target: 200, direction: "above" },
    { coinId: "a", target: 1, direction: "above", triggered: true },
  ];
  const { triggered, active } = checkAlerts(alerts, { a: 150 });
  const summary = summarizeAlerts([...triggered, ...active]);
  assert.deepEqual(summary, { active: active.length, triggered: triggered.length });
});

/* Soucasne chovani, nikoli potvrzeny zamer: prazdna polozka se v prehledu
   pocita jako aktivni, ale checkAlerts ji preskoci. Otazka je v reportu D95. */
test("summarizeAlerts: current behaviour counts an empty entry as active", () => {
  assert.deepEqual(summarizeAlerts([null]), { active: 1, triggered: 0 });
});

/* --- validateAlert --- */

test("validateAlert: valid alert passes with an empty error", () => {
  assert.deepEqual(validateAlert({ coinId: "a", target: 100, direction: "above" }), {
    ok: true,
    error: "",
  });
  assert.equal(validateAlert({ coinId: "a", target: 0.5, direction: "below" }).ok, true);
});

test("validateAlert: coin id must be a non-empty string", () => {
  for (const coinId of ["", "   ", null, undefined, 5]) {
    const out = validateAlert({ coinId, target: 100, direction: "above" });
    assert.equal(out.ok, false);
    assert.match(out.error, /coinId/);
  }
});

test("validateAlert: target must be a finite number above zero", () => {
  for (const target of [0, -1, NaN, Infinity, "100", null, undefined]) {
    const out = validateAlert({ coinId: "a", target, direction: "above" });
    assert.equal(out.ok, false);
    assert.match(out.error, /target/);
  }
});

test("validateAlert: direction must be above or below", () => {
  for (const direction of ["", "up", null, undefined]) {
    const out = validateAlert({ coinId: "a", target: 100, direction });
    assert.equal(out.ok, false);
    assert.match(out.error, /direction/);
  }
});

test("validateAlert: missing or null input is rejected without throwing", () => {
  assert.equal(validateAlert().ok, false);
  assert.equal(validateAlert({}).ok, false);
  assert.equal(validateAlert(null).ok, false);
  assert.match(validateAlert(null).error, /coinId/);
});
