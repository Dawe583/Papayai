/* Testy pro insuranceAdvanceEstimate - OSSZ/VZP zalohy 2026.
   Cisla spocitana presne z konstant v modulu:
   - zisk 1.2M: OSSZ zaklad/mesic 55 000 -> OSSZ 16 060; VZP zaklad/mesic 50 000 -> VZP 6 750 (nad minimy)
   - zisk 100k: OSSZ zaklad/mesic 4 583.33 -> OSSZ 1 338.33; VZP zaklad/mesic 4 166.67 -> VZP 562.5 (pod minimy)
   - minima 2026: OSSZ vazeny prumer (6x5720+6x5005)/12 = 5 362.5, VZP 3 306 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { insuranceAdvanceEstimate } from "./socialHealth.js";

test("zisk 1.2M - vypoctene zalohy nad minimy, hlavni cinnost", () => {
  const r = insuranceAdvanceEstimate(1200000, { year: 2026 });
  assert.equal(r.ossz.monthlyCalculated, 16060);
  assert.equal(r.ossz.monthlyEstimate, 16060);
  assert.equal(r.ossz.annualEstimate, 192720);
  assert.equal(r.vzp.monthlyCalculated, 6750);
  assert.equal(r.vzp.monthlyEstimate, 6750);
  assert.equal(r.vzp.annualEstimate, 81000);
  assert.equal(r.combined.monthlyTotal, 22810);
  assert.equal(r.combined.annualTotal, 273720);
  assert.equal(r.year, 2026);
  assert.equal(r.disclaimer, "orientacni odhad");
});

test("zisk 100k - minima bijou vypoctene castky, hlavni cinnost", () => {
  const r = insuranceAdvanceEstimate(100000, { year: 2026 });
  assert.equal(r.ossz.monthlyCalculated, 1338.33);
  assert.equal(r.ossz.monthlyMinimum, 5362.5);
  assert.equal(r.ossz.monthlyEstimate, 5362.5);
  assert.equal(r.vzp.monthlyCalculated, 562.5);
  assert.equal(r.vzp.monthlyMinimum, 3306);
  assert.equal(r.vzp.monthlyEstimate, 3306);
  assert.equal(r.combined.monthlyTotal, 8668.5);
  assert.equal(r.combined.annualTotal, 104022);
});

test("vedlejsi cinnost s nizkym ziskem - nulove zalohy", () => {
  const r = insuranceAdvanceEstimate(20000, { year: 2026, isMainActivity: false });
  assert.equal(r.ossz.monthlyEstimate, 0);
  assert.equal(r.vzp.monthlyEstimate, 0);
  assert.equal(r.combined.monthlyTotal, 0);
  assert.equal(r.combined.annualTotal, 0);
  /* vypoctena castka zustava videt pro orientaci */
  assert.equal(r.ossz.monthlyCalculated, 267.67);
  assert.equal(r.vzp.monthlyCalculated, 112.5);
});

test("profit 0 - hlavni cinnost plati minima", () => {
  const r = insuranceAdvanceEstimate(0, { year: 2026 });
  assert.equal(r.ossz.monthlyCalculated, 0);
  assert.equal(r.ossz.monthlyEstimate, 5362.5);
  assert.equal(r.vzp.monthlyEstimate, 3306);
  assert.equal(r.combined.monthlyTotal, 8668.5);
  assert.equal(r.combined.annualTotal, 104022);
});
