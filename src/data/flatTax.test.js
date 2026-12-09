/* D110 A5 - testy pausalni dane: pasma, limity, vyuziti.
   Spusteni: node --test src/data/flatTax.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { flatTaxTableForYear, flatBandMonthlyCzk, requiredFlatBand, flatTaxSummary } from "./flatTax.js";

test("2026 tabulka: overene castky a limity", () => {
  const t = flatTaxTableForYear("2026");
  assert.equal(t.bands[0].monthlyCzk, 9162, "pasmo 1 zpetne snizeno z 9984");
  assert.equal(t.bands[1].monthlyCzk, 16745);
  assert.equal(t.bands[2].monthlyCzk, 27139);
  assert.equal(t.bands[0].limitCzk, 1000000);
  assert.equal(t.bands[1].limitCzk, 1500000);
  assert.equal(t.bands[2].limitCzk, 2000000);
});

test("flatBandMonthlyCzk pro rok a fallback", () => {
  assert.equal(flatBandMonthlyCzk(1, "2026"), 9162);
  assert.equal(flatBandMonthlyCzk(1, "2025"), 9984, "fallback pred novelou");
  assert.equal(flatBandMonthlyCzk(3, "2026"), 27139);
  assert.equal(flatBandMonthlyCzk(9, "2026"), null);
});

test("requiredFlatBand hranice vcetne", () => {
  assert.equal(requiredFlatBand(0, "2026"), 1);
  assert.equal(requiredFlatBand(1000000, "2026"), 1, "1 mil jeste prvni pasmo");
  assert.equal(requiredFlatBand(1000001, "2026"), 2);
  assert.equal(requiredFlatBand(1500000, "2026"), 2);
  assert.equal(requiredFlatBand(1500001, "2026"), 3);
  assert.equal(requiredFlatBand(2000000, "2026"), 3);
  assert.equal(requiredFlatBand(2000001, "2026"), null, "nad 2 mil pausalni rezim nelze");
  assert.equal(requiredFlatBand(-5, "2026"), null);
});

const payments = [
  { id: "p1", castka: 120000, zaplaceno: "2026-03-05" },
  { id: "p2", castka: 80000, zaplaceno: "2026-06-10" },
  { id: "p3", castka: -15000, zaplaceno: "2026-04-01" },
  { id: "p4", castka: 50000, zaplaceno: "2025-12-20" },
  { id: "p5", castka: 60000, druh: "expense", zaplaceno: "2026-02-01" },
];

test("flatTaxSummary: ytd income jen prijmy aktualniho roku", () => {
  const out = flatTaxSummary(payments, { year: "2026", elapsedMonths: 11 });
  assert.equal(out.ytdIncome, 200000, "vydaje a lonsky rok venku");
  assert.equal(out.requiredBand, 1);
  assert.equal(out.overLimit, false);
  assert.equal(out.activeMonthlyCzk, 9162);
  assert.equal(out.limitCzk, 1000000);
  assert.equal(out.utilizationPct, 20);
  assert.equal(out.headroomCzk, 800000);
  assert.equal(out.reserveSoFarCzk, 9162 * 11);
});

test("flatTaxSummary: projekce pres limit rozpozna vyssi pasmo", () => {
  const rich = [{ id: "p1", castka: 900000, zaplaceno: "2026-06-01" }];
  const out = flatTaxSummary(rich, { year: "2026", elapsedMonths: 6 });
  assert.equal(out.projectedAnnual, 1800000);
  assert.equal(out.projectedBand, 3, "projekce pres 1.5 mil -> pasmo 3");
  assert.equal(out.requiredBand, 1, "zatim skutecne v pasmu 1");
  assert.equal(out.utilizationPct, 90);
});

test("flatTaxSummary: mismatch zvoleneho a povinneho pasma", () => {
  const rich = [{ id: "p1", castka: 1200000, zaplaceno: "2026-06-01" }];
  const out = flatTaxSummary(rich, { modeId: "cz_band_1", year: "2026", elapsedMonths: 11 });
  assert.equal(out.requiredBand, 2);
  assert.equal(out.selectedBand, 1);
  assert.equal(out.mismatch, true);
  assert.equal(out.activeMonthlyCzk, 16745, "aktualne povinne pasmo ridi rezervu");
});

test("flatTaxSummary: mismatch kdyz zvolene pasmo je vyssi nez povinne", () => {
  const low = [{ id: "p1", castka: 101000, zaplaceno: "2026-06-01" }];
  const out = flatTaxSummary(low, { modeId: "cz_band_2", year: "2026", elapsedMonths: 11 });
  assert.equal(out.requiredBand, 1);
  assert.equal(out.selectedBand, 2);
  assert.equal(out.mismatch, true);
});

test("flatTaxSummary: nad 2 miliony overLimit", () => {
  const rich = [{ id: "p1", castka: 2100000, zaplaceno: "2026-06-01" }];
  const out = flatTaxSummary(rich, { year: "2026", elapsedMonths: 11 });
  assert.equal(out.overLimit, true);
  assert.equal(out.requiredBand, null);
});

test("flatTaxSummary: FX platba se pocita pres zamcene castkaCzk", () => {
  const fx = [{ id: "p1", castka: 1000, zaplaceno: "2026-06-01", data: { mena: "EUR", castkaCzk: 25000 } }];
  const out = flatTaxSummary(fx, { year: "2026", elapsedMonths: 6 });
  assert.equal(out.ytdIncome, 25000, "cizi mena v CZK, ne nominal");
});
