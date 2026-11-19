/* D95 - testy srovnani dvou cenovych rad. Jen node:test a node:assert,
   zadne zavislosti. Vstupy jsou kratke rady s rucne spocitanym vysledkem.
   Spusteni: node --test src/data/compare.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSeries, compareStats } from "./compare.js";

/* --- normalizeSeries --- */

test("normalizeSeries: percent change of each series from its first price", () => {
  assert.deepEqual(normalizeSeries([100, 110, 90], [50, 100, 25]), [
    { x: 0, a: 0, b: 0 },
    { x: 1, a: 10, b: 100 },
    { x: 2, a: -10, b: -50 },
  ]);
});

test("normalizeSeries: result is as long as the shorter series", () => {
  assert.equal(normalizeSeries([100, 110, 90], [50, 100]).length, 2);
  assert.equal(normalizeSeries([100], [50, 100]).length, 1);
});

test("normalizeSeries: empty or missing series gives no rows", () => {
  assert.deepEqual(normalizeSeries([], [1, 2]), []);
  assert.deepEqual(normalizeSeries([1, 2], []), []);
  assert.deepEqual(normalizeSeries(null, [1, 2]), []);
  assert.deepEqual(normalizeSeries(undefined, undefined), []);
});

test("normalizeSeries: zero, negative or missing base makes that series null", () => {
  assert.deepEqual(normalizeSeries([0, 10], [50, 100]), [
    { x: 0, a: null, b: 0 },
    { x: 1, a: null, b: 100 },
  ]);
  assert.deepEqual(normalizeSeries([-5, 10], [50, 100])[1], { x: 1, a: null, b: 100 });
  assert.deepEqual(normalizeSeries([null, 10], [50, 100])[1], { x: 1, a: null, b: 100 });
  assert.deepEqual(normalizeSeries(["100", 110], [50, 100])[1], { x: 1, a: null, b: 100 });
});

test("normalizeSeries: invalid price inside the series is null only at that index", () => {
  assert.deepEqual(normalizeSeries([100, NaN, 120], [50, null, 100]), [
    { x: 0, a: 0, b: 0 },
    { x: 1, a: null, b: null },
    { x: 2, a: 20, b: 100 },
  ]);
});

test("normalizeSeries: input series are not changed", () => {
  const a = [100, 110];
  const b = [50, 100];
  normalizeSeries(a, b);
  assert.deepEqual(a, [100, 110]);
  assert.deepEqual(b, [50, 100]);
});

/* --- compareStats --- */

test("compareStats: start, end, change and spread of two series", () => {
  assert.deepEqual(compareStats([100, 120, 150], [200, 100]), {
    aStart: 100,
    aEnd: 150,
    aChangePct: 50,
    bStart: 200,
    bEnd: 100,
    bChangePct: -50,
    spread: 100,
  });
});

test("compareStats: a single price is a zero change", () => {
  const out = compareStats([100], [50]);
  assert.equal(out.aChangePct, 0);
  assert.equal(out.bChangePct, 0);
  assert.equal(out.spread, 0);
});

test("compareStats: empty or missing series is all null", () => {
  const prazdne = {
    aStart: null,
    aEnd: null,
    aChangePct: null,
    bStart: null,
    bEnd: null,
    bChangePct: null,
    spread: null,
  };
  assert.deepEqual(compareStats([], []), prazdne);
  assert.deepEqual(compareStats(null, undefined), prazdne);
});

test("compareStats: zero start has no change and no spread, never infinity", () => {
  const out = compareStats([0, 10], [100, 110]);
  assert.equal(out.aStart, 0);
  assert.equal(out.aEnd, 10);
  assert.equal(out.aChangePct, null);
  assert.equal(out.bChangePct, 10);
  assert.equal(out.spread, null);
});

test("compareStats: invalid last price has no change and no spread", () => {
  const out = compareStats([100, NaN], [100, 110]);
  assert.equal(out.aEnd, null);
  assert.equal(out.aChangePct, null);
  assert.equal(out.spread, null);
});
