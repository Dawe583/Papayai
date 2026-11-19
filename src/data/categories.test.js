/* D95 - testy normalizace kategorii trhu. Sit se nevola: fetch je nahrazen
   jednoduchou funkci, ktera vrati predem dany objekt. Jen node:test a
   node:assert, zadne zavislosti. Spusteni: node --test src/data/categories.test.js */
import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { fetchCategories } from "./categories.js";

const puvodniFetch = globalThis.fetch;

/* Nahrada fetch bez site: vrati dany objekt jako JSON odpoved. */
function odpoved(body, ok = true) {
  globalThis.fetch = async () => ({ ok, status: ok ? 200 : 500, json: async () => body });
}

afterEach(() => {
  globalThis.fetch = puvodniFetch;
});

test("fetchCategories: keeps the known fields and renames the top coins list", async () => {
  odpoved([
    { id: "a", name: "An", market_cap: 5, market_cap_change_24h: -1, volume_24h: 0, top_3_coins_id: ["x"], extra: 1 },
  ]);
  assert.deepEqual(await fetchCategories(), [
    { id: "a", name: "An", market_cap: 5, market_cap_change_24h: -1, volume_24h: 0, top_3_coins_ids: ["x"] },
  ]);
});

test("fetchCategories: missing fields are null", async () => {
  odpoved([{}]);
  assert.deepEqual(await fetchCategories(), [
    { id: null, name: null, market_cap: null, market_cap_change_24h: null, volume_24h: null, top_3_coins_ids: null },
  ]);
});

test("fetchCategories: only the first fifteen, in the order received", async () => {
  const body = [];
  for (let i = 0; i < 20; i += 1) body.push({ id: "c" + i });
  odpoved(body);
  const out = await fetchCategories();
  assert.equal(out.length, 15);
  assert.equal(out[0].id, "c0");
  assert.equal(out[14].id, "c14");
});

test("fetchCategories: a response that is not a list is an empty list", async () => {
  for (const body of [null, {}, "x"]) {
    odpoved(body);
    assert.deepEqual(await fetchCategories(), []);
  }
  odpoved([]);
  assert.deepEqual(await fetchCategories(), []);
});

test("fetchCategories: failed request reports Categories unavailable", async () => {
  odpoved(null, false);
  await assert.rejects(fetchCategories(), { message: "Categories unavailable" });
  globalThis.fetch = async () => {
    throw new TypeError("offline");
  };
  await assert.rejects(fetchCategories(), { message: "Categories unavailable" });
});
