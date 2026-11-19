/* D95 - testy normalizace kurzu fiat men. Sit se nevola: fetch je nahrazen
   jednoduchou funkci, ktera vrati predem dany objekt. Jen node:test a
   node:assert, zadne zavislosti. Spusteni: node --test src/data/fiat.test.js */
import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { fetchFiatRates } from "./fiat.js";

const puvodniFetch = globalThis.fetch;

/* Nahrada fetch bez site: vrati dany objekt jako JSON odpoved. */
function odpoved(body, ok = true) {
  globalThis.fetch = async () => ({ ok, status: ok ? 200 : 500, json: async () => body });
}

afterEach(() => {
  globalThis.fetch = puvodniFetch;
});

test("fetchFiatRates: date and the three rates, other currencies dropped", async () => {
  odpoved({ date: "d", rates: { CZK: 20, EUR: 0.5, GBP: 0.25, JPY: 100 } });
  assert.deepEqual(await fetchFiatRates(), { date: "d", rates: { CZK: 20, EUR: 0.5, GBP: 0.25 } });
});

test("fetchFiatRates: a missing rate is null, never zero", async () => {
  odpoved({ date: "d", rates: { CZK: 20 } });
  assert.deepEqual(await fetchFiatRates(), { date: "d", rates: { CZK: 20, EUR: null, GBP: null } });
});

test("fetchFiatRates: empty response is all null", async () => {
  for (const body of [null, {}, { rates: null }]) {
    odpoved(body);
    assert.deepEqual(await fetchFiatRates(), { date: null, rates: { CZK: null, EUR: null, GBP: null } });
  }
});

test("fetchFiatRates: failed request reports Fiat rates unavailable", async () => {
  odpoved(null, false);
  await assert.rejects(fetchFiatRates(), { message: "Fiat rates unavailable" });
  globalThis.fetch = async () => {
    throw new TypeError("offline");
  };
  await assert.rejects(fetchFiatRates(), { message: "Fiat rates unavailable" });
});
