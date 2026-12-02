import test from "node:test";
import assert from "node:assert/strict";
import { jobEffectiveRate, jobsRoiSummary, unbilledSessionsSummary } from "./timeRoi.js";

function jobWithSessions(overrides = {}) {
  return {
    id: "j1",
    nazev: "Web redesign",
    cena: 50000,
    data: { sessions: [{ id: "s1", minutes: 6000 }], ...overrides.data },
    ...overrides,
  };
}

test("zakazka 50k za 100 hodin = 500 Kc/h", () => {
  const job = jobWithSessions();
  const row = jobEffectiveRate(job, []);
  assert.equal(row.billedCzk, 50000);
  assert.equal(row.hours, 100);
  assert.equal(row.effectiveRate, 500);
});

test("bez sessions null", () => {
  const job = { id: "j2", cena: 50000, data: {} };
  assert.equal(jobEffectiveRate(job, []), null);
});

test("delta je zaporna kdyz je zakazka pod cilovou sazbou", () => {
  const job = jobWithSessions({
    data: {
      sessions: [{ id: "s1", minutes: 6000 }],
      hourlyRate: 800,
    },
  });
  const row = jobEffectiveRate(job, []);
  assert.equal(row.targetRate, 800);
  assert.equal(row.delta, -300);
});

test("zaplacena faktura navazana na zakazku ma prednost pred cena fallback", () => {
  const job = jobWithSessions({ cena: null });
  const invoices = [
    { id: "i1", zakazka: "j1", castka: 45000, stav: "paid" },
    { id: "i2", zakazka: "j1", castka: 99999, stav: "unpaid" },
  ];
  const row = jobEffectiveRate(job, invoices);
  assert.equal(row.billedCzk, 45000);
  assert.equal(row.effectiveRate, 450);
});

test("summary radi od nejhorsi sazby a pocita agregace", () => {
  const jobs = [
    { id: "good", nazev: "Good", cena: 60000, data: { sessions: [{ minutes: 3000 }], hourlyRate: 1000 } },
    { id: "bad", nazev: "Bad", cena: 50000, data: { sessions: [{ minutes: 6000 }], hourlyRate: 800 } },
  ];
  const summary = jobsRoiSummary(jobs, []);
  assert.equal(summary.rows.length, 2);
  assert.equal(summary.rows[0].nazev, "Bad");
  assert.equal(summary.rows[1].nazev, "Good");
  assert.equal(summary.totalHours, 150);
  assert.equal(summary.totalBilled, 110000);
  assert.equal(summary.avgRate, Math.round(110000 / 150));
  assert.equal(summary.jobsBelowTarget, 1);
});


test("unbilledSessionsSummary: sessions bez faktury jako leakage", () => {
  const jobs = [
    { id: "j1", nazev: "Web", klient: "c1", data: { sessions: [{ minutes: 300, at: "2026-11-01" }, { minutes: 240, at: "2026-11-05" }] } },
    { id: "j2", nazev: "Logo", klient: "c2", data: { sessions: [{ minutes: 120, at: "2026-11-02" }] } },
  ];
  const invoices = [
    { zakazka: "j1", castka: 25000, zaplaceno: "2026-11-10", data: {} },
  ];
  const out = unbilledSessionsSummary(jobs, invoices, { hourlyRate: 500 });
  /* j1: 540 min ale faktura existuje - partly covered nebo covered;
     j2: 120 min zadna faktura - fully unbilled */
  assert.ok(out.totalUnbilledMinutes >= 120);
  assert.equal(typeof out.leakageCzk, "number");
  assert.ok(Array.isArray(out.byJob));
});

test("unbilledSessionsSummary: zakazka bez sessions se ignoruje", () => {
  const jobs = [{ id: "j1", nazev: "Web", data: {} }];
  const out = unbilledSessionsSummary(jobs, []);
  assert.equal(out.totalUnbilledMinutes, 0);
  assert.equal(out.byJob.length, 0);
});
