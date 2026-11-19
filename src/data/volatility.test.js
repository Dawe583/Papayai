/* D95 - testy metrik volatility. Jen node:test a node:assert, zadne
   zavislosti. Vstupy jsou kratke rady s rucne spocitanym vysledkem.
   Spusteni: node --test src/data/volatility.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { returns, stddev, annualizedVol, volatilityLabel } from "./volatility.js";

const EPS = 1e-9;

function blizko(actual, expected) {
  assert.ok(
    typeof actual === "number" && Math.abs(actual - expected) <= EPS,
    actual + " vs " + expected
  );
}

/* --- returns --- */

test("returns: first item is null, then the change against the previous price", () => {
  const out = returns([100, 110, 99]);
  assert.equal(out.length, 3);
  assert.equal(out[0], null);
  blizko(out[1], 0.1);
  blizko(out[2], -0.1);
});

test("returns: zero previous price gives null, never infinity", () => {
  assert.deepEqual(returns([0, 5]), [null, null]);
  const out = returns([10, 0, 5]);
  blizko(out[1], -1);
  assert.equal(out[2], null);
});

test("returns: invalid price gives null for itself and for the next step", () => {
  const out = returns([100, null, 110, "120", 130, NaN]);
  assert.deepEqual(out, [null, null, null, null, null, null]);
  const partly = returns([100, 110, "x", 100, 110]);
  blizko(partly[1], 0.1);
  assert.equal(partly[2], null);
  assert.equal(partly[3], null);
  blizko(partly[4], 0.1);
});

test("returns: empty, single and non-array input", () => {
  assert.deepEqual(returns([]), []);
  assert.deepEqual(returns([5]), [null]);
  assert.deepEqual(returns(null), []);
  assert.deepEqual(returns(undefined), []);
  assert.deepEqual(returns("abc"), []);
});

test("returns: input series is not changed", () => {
  const values = [100, 110, 99];
  returns(values);
  assert.deepEqual(values, [100, 110, 99]);
});

/* --- stddev --- */

test("stddev: population deviation of the returns", () => {
  blizko(stddev([100, 110, 99]), 0.1);
});

test("stddev: steady growth has zero deviation, a real zero", () => {
  blizko(stddev([100, 200, 400]), 0);
  blizko(stddev([5, 5, 5]), 0);
});

test("stddev: fewer than two valid returns is null", () => {
  assert.equal(stddev([]), null);
  assert.equal(stddev([100]), null);
  assert.equal(stddev([100, 110]), null);
  assert.equal(stddev(null), null);
  assert.equal(stddev([0, 0, 0]), null);
  assert.equal(stddev([100, "x", 110]), null);
});

/* --- annualizedVol --- */

test("annualizedVol: deviation scaled by the square root of 365, in percent", () => {
  blizko(annualizedVol([100, 110, 99]), 0.1 * Math.sqrt(365) * 100);
  blizko(annualizedVol([5, 5, 5]), 0);
});

test("annualizedVol: null when the deviation is not available", () => {
  assert.equal(annualizedVol([]), null);
  assert.equal(annualizedVol([100, 100]), null);
  assert.equal(annualizedVol(null), null);
});

/* --- volatilityLabel --- */

test("volatilityLabel: bands start at 30, 60 and 100", () => {
  assert.equal(volatilityLabel(0), "Low");
  assert.equal(volatilityLabel(29.99), "Low");
  assert.equal(volatilityLabel(30), "Moderate");
  assert.equal(volatilityLabel(59.99), "Moderate");
  assert.equal(volatilityLabel(60), "High");
  assert.equal(volatilityLabel(99.99), "High");
  assert.equal(volatilityLabel(100), "Extreme");
  assert.equal(volatilityLabel(500), "Extreme");
});

test("volatilityLabel: missing or non-numeric input has no label", () => {
  assert.equal(volatilityLabel(null), null);
  assert.equal(volatilityLabel(undefined), null);
  assert.equal(volatilityLabel(NaN), null);
  assert.equal(volatilityLabel(Infinity), null);
  assert.equal(volatilityLabel("45"), null);
});

test("volatilityLabel: too short a series ends without a label", () => {
  assert.equal(volatilityLabel(annualizedVol([100])), null);
});
