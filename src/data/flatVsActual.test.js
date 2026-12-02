/* Vlna 27 - flat vs actual comparison. Spusteni: node --test src/data/flatVsActual.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { flatVsActualComparison } from "./flatVsActual.js";

function income(id, castka, datum) {
  return { id, castka, zaplaceno: datum, data: {} };
}
function expense(id, castka, datum) {
  return { id, castka: -Math.abs(castka), zaplaceno: datum, data: {} };
}

test("flatVsActualComparison: null pri nulovych prijmech", () => {
  assert.equal(flatVsActualComparison([], { year: 2026 }), null);
  assert.equal(flatVsActualComparison([expense("e1", 5000, "2026-03-01")], { year: 2026 }), null);
});

test("flatVsActualComparison: vysoky prijem bez vydaju - pausalni dan je drazsi nez 60% pausal", () => {
  // 1M prijmu, zadne vydaje: pausalni dan pasmo 1 = 9162*12 = 109 944
  // standard s 60% pausalem: zaklad 400k -> dan 60k - 30840 = 29 160
  //   ossz 400k*0.5*0.292 = 58 400, vzp 400k*0.5*0.135 = 27 000
  //   total = 29 160 + 58 400 + 27 000 = 114 560 > 109 944 => flat-cheaper
  const payments = [income("i1", 1000000, "2026-06-01")];
  const out = flatVsActualComparison(payments, { year: 2026 });
  assert.equal(out.flatAnnualCzk, 9162 * 12);
  assert.equal(out.standard.flatExpense.dan, Math.max(0, 400000 * 0.15 - 30840));
  assert.equal(out.verdict, "flat-cheaper");
  assert.ok(out.savingCzk > 0);
});

test("flatVsActualComparison: nizky prijem - standard vyhrava diky sleve na poplatnika", () => {
  // 200k prijmu: standard zaklad 80k -> dan 12k - 30840 = 0, jen pojistne minima
  // ossz min ~5362.5*12, vzp min 3143*12 => ~102k; flat pasmo 1 = 110k
  // => standard-cheaper (pausalni minimum je vyssi nez skutecne odvody pri nizkem zisku)
  const payments = [income("i1", 200000, "2026-06-01")];
  const out = flatVsActualComparison(payments, { year: 2026 });
  assert.equal(out.verdict, "standard-cheaper");
  assert.ok(out.savingCzk < 0);
});

test("flatVsActualComparison: nad 2M je rezim nepristupny", () => {
  const payments = [income("i1", 2500000, "2026-06-01")];
  const out = flatVsActualComparison(payments, { year: 2026 });
  assert.equal(out.flatAnnualCzk, null);
  assert.equal(out.verdict, "not-eligible");
});

test("flatVsActualComparison: skutecne vydaje vyssi nez pausal zlepsuji standard", () => {
  // 1M prijmu, 500k skutecnych vydaju: zaklad skutecny 500k < pausal 400k? ne - 500k > 400k
  // bestKind zustava flat-expense. Ale vydaje 700k -> zaklad 300k < 400k => actual-expense
  const payments = [income("i1", 1000000, "2026-06-01"), expense("e1", 700000, "2026-06-02")];
  const out = flatVsActualComparison(payments, { year: 2026 });
  assert.equal(out.standard.bestKind, "actual-expense");
  assert.equal(out.actualExpenses, 700000);
});

test("flatVsActualComparison: platby mimo cilovy rok se ignoruji", () => {
  const payments = [income("i1", 500000, "2025-06-01"), income("i2", 300000, "2026-01-15")];
  const out = flatVsActualComparison(payments, { year: 2026 });
  assert.equal(out.income, 300000);
});
