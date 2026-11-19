/* D95 - testy pasem Fear and Greed indexu a normalizace odpovedi API. Sit se
   nevola: fetch je nahrazen jednoduchou funkci, ktera vrati predem dany
   objekt. Jen node:test a node:assert, zadne zavislosti.
   Spusteni: node --test src/data/sentiment.test.js */
import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { sentimentLabel, sentimentColor, fetchFearGreed } from "./sentiment.js";

const puvodniFetch = globalThis.fetch;

/* Nahrada fetch bez site: vrati dany objekt jako JSON odpoved. */
function odpoved(body, ok = true) {
  globalThis.fetch = async () => ({ ok, status: ok ? 200 : 500, json: async () => body });
}

afterEach(() => {
  globalThis.fetch = puvodniFetch;
});

/* --- sentimentLabel a sentimentColor --- */

test("sentimentLabel: bands start at 25, 45, 55 and 75", () => {
  assert.equal(sentimentLabel(0), "Extreme fear");
  assert.equal(sentimentLabel(24), "Extreme fear");
  assert.equal(sentimentLabel(25), "Fear");
  assert.equal(sentimentLabel(44), "Fear");
  assert.equal(sentimentLabel(45), "Neutral");
  assert.equal(sentimentLabel(54), "Neutral");
  assert.equal(sentimentLabel(55), "Greed");
  assert.equal(sentimentLabel(74), "Greed");
  assert.equal(sentimentLabel(75), "Extreme greed");
  assert.equal(sentimentLabel(100), "Extreme greed");
});

test("sentimentColor: same bands as the label", () => {
  assert.equal(sentimentColor(0), "var(--danger)");
  assert.equal(sentimentColor(24), "var(--danger)");
  assert.equal(sentimentColor(25), "var(--warning)");
  assert.equal(sentimentColor(44), "var(--warning)");
  assert.equal(sentimentColor(45), "var(--text-secondary)");
  assert.equal(sentimentColor(54), "var(--text-secondary)");
  assert.equal(sentimentColor(55), "var(--accent-lime)");
  assert.equal(sentimentColor(74), "var(--accent-lime)");
  assert.equal(sentimentColor(75), "var(--success)");
  assert.equal(sentimentColor(100), "var(--success)");
});

/* Soucasne chovani, nikoli potvrzeny zamer: funkce samy chybejici hodnotu
   nehlidaji a vrati krajni pasmo. Jediny volajici (FearGreedGauge) je vola
   jen s konecnym cislem. Otazka je v reportu D95. */
test("sentimentLabel: current behaviour for a missing value is an edge band", () => {
  assert.equal(sentimentLabel(null), "Extreme fear");
  assert.equal(sentimentLabel(undefined), "Extreme greed");
  assert.equal(sentimentLabel(NaN), "Extreme greed");
});

/* --- fetchFearGreed: normalizace odpovedi --- */

test("fetchFearGreed: value becomes a number, the rest stays text", async () => {
  odpoved({ data: [{ value: "40", value_classification: "Fear", timestamp: 1700000000 }] });
  assert.deepEqual(await fetchFearGreed(), {
    value: 40,
    classification: "Fear",
    timestamp: "1700000000",
  });
});

test("fetchFearGreed: incomplete or empty response is null, not a made-up value", async () => {
  for (const body of [
    null,
    {},
    { data: [] },
    { data: "x" },
    { data: [{ value: "40", value_classification: "Fear" }] },
    { data: [{ value_classification: "Fear", timestamp: "1" }] },
    { data: [{ value: null, value_classification: "Fear", timestamp: "1" }] },
  ]) {
    odpoved(body);
    assert.equal(await fetchFearGreed(), null);
  }
});

test("fetchFearGreed: failed request reports one English error", async () => {
  odpoved(null, false);
  await assert.rejects(fetchFearGreed(), { message: "Sentiment unavailable" });
  globalThis.fetch = async () => {
    throw new TypeError("offline");
  };
  await assert.rejects(fetchFearGreed(), { message: "Sentiment unavailable" });
});
