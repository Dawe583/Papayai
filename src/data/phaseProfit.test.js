import test from "node:test";
import assert from "node:assert/strict";
import { phaseProfitAnalysis } from "./phaseProfit.js";

function mkJob(overrides = {}) {
  return {
    id: "j1",
    nazev: "Web",
    faze: 4,
    data: { sessions: [] },
    ...overrides,
  };
}

function mkInv(overrides = {}) {
  return {
    id: "i1",
    zakazka: "j1",
    castka: 50000,
    mena: "CZK",
    ...overrides,
  };
}

test("prazdne jobs vrati prazdny vysledek", () => {
  const out = phaseProfitAnalysis([], []);
  assert.deepEqual(out.byPhase, {});
  assert.equal(out.bottleneckPhase, null);
  assert.equal(out.valueLeakPhase, null);
  assert.equal(out.totalHoursAll, 0);
});

test("sessions se priradi k aktualni fazi jobu", () => {
  const job = mkJob({
    faze: 4,
    data: { sessions: [{ minutes: 600 }, { minutes: 600 }] },
  });
  const out = phaseProfitAnalysis([job], []);
  assert.equal(out.byPhase["In build"].totalHours, 20);
  assert.equal(out.byPhase["In build"].jobCount, 1);
  assert.equal(out.byPhase["In build"].avgHoursPerJob, 20);
  assert.equal(out.totalHoursAll, 20);
});

test("jobs bez sessions pocitaji do jobCount ale ne do rate", () => {
  const job = mkJob({ id: "j2", faze: 0, data: {} });
  const out = phaseProfitAnalysis([job], []);
  assert.equal(out.byPhase.Inquiry.jobCount, 1);
  assert.equal(out.byPhase.Inquiry.totalHours, 0);
  assert.equal(out.byPhase.Inquiry.effectiveRateAvg, null);
});

test("effective rate z billed faktur navazanych na job", () => {
  const job = mkJob({ id: "j1", faze: 6, data: { sessions: [{ minutes: 6000 }] } });
  const inv = mkInv({ zakazka: "j1", castka: 50000 });
  const out = phaseProfitAnalysis([job], [inv]);
  // 100 hodin, 50000 Kc = 500 Kc/h
  assert.equal(out.byPhase.Paid.effectiveRateAvg, 500);
});

test("job bez faktury nema rate", () => {
  const job = mkJob({ id: "j1", faze: 6, data: { sessions: [{ minutes: 6000 }] } });
  const out = phaseProfitAnalysis([job], []);
  assert.equal(out.byPhase.Paid.effectiveRateAvg, null);
});

test("bottleneck je faze s nejvetsim podilem hodin", () => {
  const jobs = [
    mkJob({ id: "a", faze: 4, data: { sessions: [{ minutes: 6000 }] } }),
    mkJob({ id: "b", faze: 0, data: { sessions: [{ minutes: 600 }] } }),
  ];
  const out = phaseProfitAnalysis(jobs, []);
  assert.equal(out.bottleneckPhase, "In build");
});

test("value leak je faze s nejnizsim effective rate", () => {
  const jobs = [
    mkJob({ id: "a", faze: 4, data: { sessions: [{ minutes: 6000 }] } }),
    mkJob({ id: "b", faze: 6, data: { sessions: [{ minutes: 6000 }] } }),
  ];
  const invs = [
    mkInv({ id: "i1", zakazka: "a", castka: 30000 }),
    mkInv({ id: "i2", zakazka: "b", castka: 100000 }),
  ];
  const out = phaseProfitAnalysis(jobs, invs);
  // In build: 300 Kc/h, Paid: 1000 Kc/h -> leak je In build
  assert.equal(out.valueLeakPhase, "In build");
});

test("agregace vazena pres vice jobs ve stejne fazi", () => {
  const jobs = [
    mkJob({ id: "a", faze: 6, data: { sessions: [{ minutes: 6000 }] } }),
    mkJob({ id: "b", faze: 6, data: { sessions: [{ minutes: 6000 }] } }),
  ];
  const invs = [
    mkInv({ id: "i1", zakazka: "a", castka: 30000 }),
    mkInv({ id: "i2", zakazka: "b", castka: 60000 }),
  ];
  const out = phaseProfitAnalysis(jobs, invs);
  // celkem 90000 / 200h = 450 Kc/h (vazeny prumer)
  assert.equal(out.byPhase.Paid.effectiveRateAvg, 450);
  assert.equal(out.byPhase.Paid.jobCount, 2);
  assert.equal(out.byPhase.Paid.avgHoursPerJob, 100);
});

test("stuck jobs starsi 30 dni se pocitaji podle zmeneno", () => {
  const job = mkJob({
    id: "a",
    faze: 2,
    zmeneno: "2026-10-01T10:00:00.000Z",
    data: { sessions: [{ minutes: 60 }] },
  });
  const out = phaseProfitAnalysis([job], [], { now: "2026-12-02" });
  assert.equal(out.byPhase.Proposal.stuckCount, 1);
});

test("cerstve jobs nejsou stuck", () => {
  const job = mkJob({
    id: "a",
    faze: 2,
    zmeneno: "2026-11-30T10:00:00.000Z",
    data: { sessions: [{ minutes: 60 }] },
  });
  const out = phaseProfitAnalysis([job], [], { now: "2026-12-02" });
  assert.equal(out.byPhase.Proposal.stuckCount, 0);
});

test("job bez data dokonce bez data vubec se nerozbije", () => {
  const out = phaseProfitAnalysis([{ id: "x", faze: 3 }], []);
  assert.equal(out.byPhase.Deposit.jobCount, 1);
});

test("smazane jobs a faktury se ignoruji", () => {
  const jobs = [
    mkJob({ id: "a", faze: 4, smazano: true, data: { sessions: [{ minutes: 6000 }] } }),
    mkJob({ id: "b", faze: 4, data: { sessions: [{ minutes: 600 }] } }),
  ];
  const out = phaseProfitAnalysis(jobs, []);
  assert.equal(out.byPhase["In build"].jobCount, 1);
  assert.equal(out.totalHoursAll, 10);
});

test("schema envelope fallback pro sessions a zakazka", () => {
  const job = {
    id: "a",
    faze: 6,
    sessions: [{ minutes: 6000 }],
    data: {},
  };
  const inv = { id: "i1", castka: 50000, mena: "CZK", data: { zakazka: "a" } };
  const out = phaseProfitAnalysis([job], [inv]);
  assert.equal(out.byPhase.Paid.effectiveRateAvg, 500);
});

test("mimo platnou fazi se preskoci", () => {
  const job = mkJob({ id: "a", faze: 99, data: { sessions: [{ minutes: 60 }] } });
  const out = phaseProfitAnalysis([job], []);
  assert.deepEqual(out.byPhase, {});
});

test("cizi menu se prevede pres amountInCzk", () => {
  const job = mkJob({ id: "a", faze: 6, data: { sessions: [{ minutes: 6000 }] } });
  const inv = {
    id: "i1",
    zakazka: "a",
    castka: 2000,
    mena: "EUR",
    data: { kurzCzk: 25 },
  };
  const out = phaseProfitAnalysis([job], [inv]);
  // 2000 EUR * 25 = 50000 CZK / 100h = 500 Kc/h
  assert.equal(out.byPhase.Paid.effectiveRateAvg, 500);
});
