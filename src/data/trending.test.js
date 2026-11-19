/* D95 - testy normalizace trending minci. Sit se nevola: fetch je nahrazen
   jednoduchou funkci, ktera vrati predem dany objekt. Jen node:test a
   node:assert, zadne zavislosti. Spusteni: node --test src/data/trending.test.js */
import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { fetchTrending } from "./trending.js";

const puvodniFetch = globalThis.fetch;

/* Nahrada fetch bez site: vrati dany objekt jako JSON odpoved. */
function odpoved(body, ok = true) {
  globalThis.fetch = async () => ({ ok, status: ok ? 200 : 500, json: async () => body });
}

afterEach(() => {
  globalThis.fetch = puvodniFetch;
});

test("fetchTrending: keeps six fields of each item and drops the rest", async () => {
  odpoved({
    coins: [{ item: { id: "a", symbol: "A", name: "An", market_cap_rank: 3, score: 0, thumb: "t", extra: 1 } }],
  });
  assert.deepEqual(await fetchTrending(), [
    { id: "a", symbol: "A", name: "An", market_cap_rank: 3, score: 0, thumb: "t" },
  ]);
});

test("fetchTrending: rank is used when market_cap_rank is missing", async () => {
  odpoved({ coins: [{ item: { id: "a", rank: 7 } }, { item: { id: "b", market_cap_rank: 2, rank: 7 } }] });
  const out = await fetchTrending();
  assert.equal(out[0].market_cap_rank, 7);
  assert.equal(out[1].market_cap_rank, 2);
});

test("fetchTrending: missing fields or a missing item are null", async () => {
  const prazdne = { id: null, symbol: null, name: null, market_cap_rank: null, score: null, thumb: null };
  odpoved({ coins: [{ item: {} }, {}, null, { item: "x" }] });
  assert.deepEqual(await fetchTrending(), [prazdne, prazdne, prazdne, prazdne]);
});

test("fetchTrending: response without a coin list is an empty list", async () => {
  for (const body of [null, {}, { coins: "x" }, { coins: [] }]) {
    odpoved(body);
    assert.deepEqual(await fetchTrending(), []);
  }
});

test("fetchTrending: failed request reports Trending unavailable", async () => {
  odpoved(null, false);
  await assert.rejects(fetchTrending(), { message: "Trending unavailable" });
  globalThis.fetch = async () => {
    throw new TypeError("offline");
  };
  await assert.rejects(fetchTrending(), { message: "Trending unavailable" });
});
