/* D95 - testy technickych indikatoru. Jen node:test a node:assert, zadne
   zavislosti. Vstupy jsou kratke ciselne rady s rucne spocitanym vysledkem.
   Spusteni: node --test src/data/indicators.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { sma, ema, rsi, latest } from "./indicators.js";

const EPS = 1e-9;

/* Porovnani rad s toleranci, null musi sedet presne. */
function blizko(actual, expected) {
  assert.equal(actual.length, expected.length);
  for (let i = 0; i < expected.length; i += 1) {
    if (expected[i] === null) assert.equal(actual[i], null, "index " + i);
    else assert.ok(Math.abs(actual[i] - expected[i]) <= EPS, "index " + i + ": " + actual[i]);
  }
}

/* --- sma --- */

test("sma: average of the last period values, null before a full window", () => {
  blizko(sma([1, 2, 3, 4, 5], 3), [null, null, 2, 3, 4]);
  blizko(sma([2, 4, 6], 2), [null, 3, 5]);
});

test("sma: period one is the series itself", () => {
  blizko(sma([3, 1, 2], 1), [3, 1, 2]);
});

test("sma: window as long as the series gives one value", () => {
  blizko(sma([1, 2, 3], 3), [null, null, 2]);
});

test("sma: period longer than the series is all null", () => {
  assert.deepEqual(sma([1, 2], 3), [null, null]);
});

test("sma: negative values and zero are valid prices", () => {
  blizko(sma([-2, 0, 2], 2), [null, -1, 1]);
});

/* --- ema --- */

test("ema: seeded by the average of the first period, then smoothed", () => {
  blizko(ema([2, 4, 6, 8], 2), [null, 3, 5, 7]);
  blizko(ema([1, 2, 3, 4, 5], 3), [null, null, 2, 3, 4]);
});

test("ema: period one is the series itself", () => {
  blizko(ema([3, 1, 2], 1), [3, 1, 2]);
});

test("ema: series shorter than the period is all null", () => {
  assert.deepEqual(ema([1, 2], 3), [null, null]);
});

/* --- rsi --- */

test("rsi: only gains is 100, only losses is 0, flat is 50", () => {
  blizko(rsi([1, 2, 3, 4], 2), [null, null, 100, 100]);
  blizko(rsi([4, 3, 2, 1], 2), [null, null, 0, 0]);
  blizko(rsi([5, 5, 5, 5], 2), [null, null, 50, 50]);
});

test("rsi: mixed series with Wilder smoothing", () => {
  blizko(rsi([1, 2, 1, 2], 2), [null, null, 50, 75]);
});

test("rsi: needs one more price than the period", () => {
  assert.deepEqual(rsi([1, 2], 2), [null, null]);
  blizko(rsi([1, 2, 3], 2), [null, null, 100]);
});

test("rsi: every value stays between 0 and 100", () => {
  const out = rsi([5, 9, 2, 8, 1, 7, 3, 6, 4, 5], 3);
  for (const value of out) {
    if (value === null) continue;
    assert.ok(value >= 0 && value <= 100, String(value));
  }
});

/* --- spolecne okrajove pripady --- */

test("sma, ema, rsi: empty, missing or non-array input is an empty list", () => {
  for (const fn of [sma, ema, rsi]) {
    assert.deepEqual(fn([], 2), []);
    assert.deepEqual(fn(null, 2), []);
    assert.deepEqual(fn(undefined, 2), []);
    assert.deepEqual(fn("123", 2), []);
  }
});

test("sma, ema, rsi: any non-numeric item rejects the whole series", () => {
  for (const fn of [sma, ema, rsi]) {
    assert.deepEqual(fn([1, "2", 3], 2), []);
    assert.deepEqual(fn([1, null, 3], 2), []);
    assert.deepEqual(fn([1, NaN, 3], 2), []);
    assert.deepEqual(fn([1, Infinity, 3], 2), []);
  }
});

test("sma, ema, rsi: period must be a whole number of at least one", () => {
  for (const fn of [sma, ema, rsi]) {
    assert.deepEqual(fn([1, 2, 3], 0), []);
    assert.deepEqual(fn([1, 2, 3], -1), []);
    assert.deepEqual(fn([1, 2, 3], 1.5), []);
    assert.deepEqual(fn([1, 2, 3], "2"), []);
    assert.deepEqual(fn([1, 2, 3], NaN), []);
  }
});

test("sma, ema, rsi: input series is not changed", () => {
  for (const fn of [sma, ema, rsi]) {
    const values = [1, 2, 3, 4];
    fn(values, 2);
    assert.deepEqual(values, [1, 2, 3, 4]);
  }
});

/* --- latest --- */

test("latest: last numeric value of the indicator", () => {
  assert.equal(latest([1, 2, 3, 4, 5], sma, 3), 4);
  assert.equal(latest([2, 4, 6, 8], ema, 2), 7);
  assert.equal(latest([1, 2, 1, 2], rsi, 2), 75);
});

test("latest: null when the indicator has no value yet", () => {
  assert.equal(latest([1, 2], sma, 3), null);
  assert.equal(latest([], sma, 3), null);
  assert.equal(latest(null, sma, 3), null);
});

test("latest: null for a missing function or a non-array result", () => {
  assert.equal(latest([1, 2, 3], null, 2), null);
  assert.equal(latest([1, 2, 3], "sma", 2), null);
  assert.equal(latest([1, 2, 3], () => 5, 2), null);
  assert.equal(latest([1, 2, 3], () => [1, NaN, null], 2), 1);
});
