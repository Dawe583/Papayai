/* D95 - testy linearni regrese cenove rady. Jen node:test a node:assert,
   zadne zavislosti. Vstupy jsou kratke rady s rucne spocitanym vysledkem.
   Spusteni: node --test src/data/regression.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { trendLine, project, trendLabel } from "./regression.js";

const EPS = 1e-9;

function blizko(actual, expected, popis) {
  assert.ok(
    typeof actual === "number" && Math.abs(actual - expected) <= EPS,
    (popis || "value") + ": " + actual + " vs " + expected
  );
}

/* --- trendLine --- */

test("trendLine: exact rising line", () => {
  const line = trendLine([1, 2, 3]);
  blizko(line.slope, 1, "slope");
  blizko(line.intercept, 1, "intercept");
  blizko(line.r2, 1, "r2");
  assert.deepEqual(line.points, [
    { x: 0, y: 1 },
    { x: 1, y: 2 },
    { x: 2, y: 3 },
  ]);
});

test("trendLine: two points falling", () => {
  const line = trendLine([3, 1]);
  blizko(line.slope, -2, "slope");
  blizko(line.intercept, 3, "intercept");
  blizko(line.r2, 1, "r2");
});

test("trendLine: constant series has zero slope and a finite r2", () => {
  const line = trendLine([5, 5, 5]);
  blizko(line.slope, 0, "slope");
  blizko(line.intercept, 5, "intercept");
  assert.equal(line.r2, 1);
});

test("trendLine: noisy series has r2 below one", () => {
  const line = trendLine([1, 3, 2]);
  blizko(line.slope, 0.5, "slope");
  blizko(line.intercept, 1.5, "intercept");
  blizko(line.r2, 0.25, "r2");
});

test("trendLine: fewer than two prices or a non-numeric item returns null", () => {
  assert.equal(trendLine([]), null);
  assert.equal(trendLine([1]), null);
  assert.equal(trendLine(null), null);
  assert.equal(trendLine(undefined), null);
  assert.equal(trendLine("12"), null);
  assert.equal(trendLine([1, "2"]), null);
  assert.equal(trendLine([1, null]), null);
  assert.equal(trendLine([1, NaN]), null);
  assert.equal(trendLine([1, Infinity]), null);
});

test("trendLine: input series is not changed", () => {
  const values = [3, 1, 2];
  trendLine(values);
  assert.deepEqual(values, [3, 1, 2]);
});

/* --- project --- */

test("project: continues the fitted line after the last point", () => {
  const out = project([1, 2, 3], 2);
  assert.equal(out.length, 2);
  blizko(out[0], 4);
  blizko(out[1], 5);
});

test("project: constant series projects the same value", () => {
  const out = project([5, 5], 3);
  assert.equal(out.length, 3);
  for (const value of out) blizko(value, 5);
});

test("project: step count is floored and never negative", () => {
  assert.equal(project([1, 2, 3], 2.9).length, 2);
  assert.deepEqual(project([1, 2, 3], 0), []);
  assert.deepEqual(project([1, 2, 3], -1), []);
  assert.deepEqual(project([1, 2, 3], NaN), []);
  assert.deepEqual(project([1, 2, 3], undefined), []);
  assert.deepEqual(project([1, 2, 3], "abc"), []);
});

test("project: step count is capped at 1000", () => {
  assert.equal(project([1, 2, 3], 5000).length, 1000);
});

test("project: no valid history gives an empty list", () => {
  assert.deepEqual(project([], 3), []);
  assert.deepEqual(project([1], 3), []);
  assert.deepEqual(project(null, 3), []);
  assert.deepEqual(project([1, NaN], 3), []);
});

/* --- trendLabel --- */

test("trendLabel: direction of a clear slope", () => {
  assert.equal(trendLabel(1, 100), "Uptrend");
  assert.equal(trendLabel(-1, 100), "Downtrend");
  assert.equal(trendLabel(0, 100), "Flat");
});

test("trendLabel: flat threshold is 0.01 percent of the mean, inclusive", () => {
  assert.equal(trendLabel(0.01, 100), "Flat");
  assert.equal(trendLabel(-0.01, 100), "Flat");
  assert.equal(trendLabel(0.02, 100), "Uptrend");
  assert.equal(trendLabel(-0.02, 100), "Downtrend");
});

test("trendLabel: without a usable mean a tiny absolute threshold applies", () => {
  assert.equal(trendLabel(1e-10), "Flat");
  assert.equal(trendLabel(1e-6), "Uptrend");
  assert.equal(trendLabel(-1e-6), "Downtrend");
  assert.equal(trendLabel(1e-6, 0), "Uptrend");
  assert.equal(trendLabel(1e-6, -100), "Uptrend");
  assert.equal(trendLabel(1e-6, NaN), "Uptrend");
});

test("trendLabel: missing or non-numeric slope is Flat", () => {
  assert.equal(trendLabel(null, 100), "Flat");
  assert.equal(trendLabel(undefined, 100), "Flat");
  assert.equal(trendLabel(NaN, 100), "Flat");
  assert.equal(trendLabel(Infinity, 100), "Flat");
  assert.equal(trendLabel("1", 100), "Flat");
});
