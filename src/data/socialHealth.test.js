/* Testy pro insuranceAdvanceEstimate - OSSZ/VZP zalohy 2026.
   Cisla spocitana presne z konstant v modulu:
   - zisk 1.2M: zaklad/mesic 50 000 -> OSSZ 14 600, VZP 6 750 (nad minimy)
   - zisk 100k: zaklad/mesic 4 166.67 -> OSSZ 1 216.67, VZP 562.5 (pod minimy)
   - minima 2026: OSSZ vazeny prumer (6x5720+6x5005)/12 = 5 362.5, VZP 3 143 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { insuranceAdvanceEstimate } from "./socialHealth.js";

test("zisk 1.2M - vypoctene zalohy nad minimy, hlavni cinnost", () => {
  const r = insuranceAdvanceEstimate(1200000, { year: 2026 });
  assert.equal(r.ossz.monthlyCalculated, 14600);
  assert.equal(r.ossz.monthlyEstimate, 14600);
  assert.equal(r.ossz.annualEstimate, 175200);
  assert.equal(r.vzp.monthlyCalculated, 6750);
  assert.equal(r.vzp.monthlyEstimate, 6750);
  assert.equal(r.vzp.annualEstimate, 81000);
  assert.equal(r.combined.monthlyTotal, 21350);
  assert.equal(r.combined.annualTotal, 256200);
  assert.equal(r.year, 2026);
  assert.equal(r.disclaimer, "orientacni odhad");
});

test("zisk 100k - minima bijou vypoctene castky, hlavni cinnost", () => {
  const r = insuranceAdvanceEstimate(100000, { year: 2026 });
  assert.equal(r.ossz.monthlyCalculated, 1216.67);
  assert.equal(r.ossz.monthlyMinimum, 5362.5);
  assert.equal(r.ossz.monthlyEstimate, 5362.5);
  assert.equal(r.vzp.monthlyCalculated, 562.5);
  assert.equal(r.vzp.monthlyMinimum, 3143);
  assert.equal(r.vzp.monthlyEstimate, 3143);
  assert.equal(r.combined.monthlyTotal, 8505.5);
  assert.equal(r.combined.annualTotal, 102066);
});

test("vedlejsi cinnost s nizkym ziskem - nulove zalohy", () => {
  const r = insuranceAdvanceEstimate(20000, { year: 2026, isMainActivity: false });
  assert.equal(r.ossz.monthlyEstimate, 0);
  assert.equal(r.vzp.monthlyEstimate, 0);
  assert.equal(r.combined.monthlyTotal, 0);
  assert.equal(r.combined.annualTotal, 0);
  /* vypoctena castka zustava videt pro orientaci */
  assert.equal(r.ossz.monthlyCalculated, 243.33);
  assert.equal(r.vzp.monthlyCalculated, 112.5);
});

test("profit 0 - hlavni cinnost plati minima", () => {
  const r = insuranceAdvanceEstimate(0, { year: 2026 });
  assert.equal(r.ossz.monthlyCalculated, 0);
  assert.equal(r.ossz.monthlyEstimate, 5362.5);
  assert.equal(r.vzp.monthlyEstimate, 3143);
  assert.equal(r.combined.monthlyTotal, 8505.5);
  assert.equal(r.combined.annualTotal, 102066);
});
