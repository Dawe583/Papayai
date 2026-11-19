/* D95 - testy normalizace cenoveho radu. Jen node:test a node:assert, zadne
   zavislosti. Vstupy jsou kratke rady a minimalni obaly.
   Spusteni: node --test src/data/priceArray.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { priceValues, pricePoints } from "./priceArray.js";

/* --- priceValues --- */

test("priceValues: plain numbers pass through into a new list", () => {
  const input = [1, 2.5, 0, -3];
  const out = priceValues(input);
  assert.deepEqual(out, [1, 2.5, 0, -3]);
  assert.notEqual(out, input);
});

test("priceValues: [timestamp, price] pairs give the price", () => {
  assert.deepEqual(priceValues([[1000, 1.5], [2000, 2.5]]), [1.5, 2.5]);
});

test("priceValues: unwraps { prices } and { data: { prices } }", () => {
  assert.deepEqual(priceValues({ prices: [[1000, 4], [2000, 5]] }), [4, 5]);
  assert.deepEqual(priceValues({ data: { prices: [6, 7] } }), [6, 7]);
});

test("priceValues: invalid items are skipped, nothing is filled in", () => {
  const out = priceValues([1, NaN, Infinity, "2", null, undefined, {}, [1000], [1000, "3"], [1000, NaN], 4]);
  assert.deepEqual(out, [1, 4]);
});

test("priceValues: unsupported input is an empty list", () => {
  assert.deepEqual(priceValues(null), []);
  assert.deepEqual(priceValues(undefined), []);
  assert.deepEqual(priceValues(5), []);
  assert.deepEqual(priceValues("1,2"), []);
  assert.deepEqual(priceValues({}), []);
  assert.deepEqual(priceValues({ prices: "x" }), []);
  assert.deepEqual(priceValues({ data: null }), []);
  assert.deepEqual(priceValues([]), []);
});

test("priceValues: input is not changed", () => {
  const input = [[1000, 1.5], [2000, 2.5]];
  const snapshot = JSON.stringify(input);
  priceValues(input);
  assert.equal(JSON.stringify(input), snapshot);
});

/* --- pricePoints --- */

test("pricePoints: index as x and price as y", () => {
  assert.deepEqual(pricePoints([[1000, 5], [2000, 7]]), [
    { x: 0, y: 5 },
    { x: 1, y: 7 },
  ]);
});

test("pricePoints: x follows the cleaned list, without gaps", () => {
  assert.deepEqual(pricePoints([5, null, 7]), [
    { x: 0, y: 5 },
    { x: 1, y: 7 },
  ]);
});

test("pricePoints: unsupported or empty input has no points", () => {
  assert.deepEqual(pricePoints(null), []);
  assert.deepEqual(pricePoints([]), []);
});
