import test from "node:test";
import assert from "node:assert/strict";
import { completionForecast, completionForecastReport } from "./completionForecast.js";

/* Fixni dnesek: streda 2026-12-02. Okno velocity je 14 dni zpet:
   2026-11-19 az 2026-12-02 vcetne. */
const TODAY = new Date(2026, 11, 2);

function job(overrides = {}) {
  return {
    id: "j1",
    ...overrides,
    data: { sessions: [], estimatedHours: 20, ...overrides.data },
  };
}

function session(dayOffset, minutes) {
  /* dayOffset = pocet dni pred TODAY */
  const d = new Date(2026, 11, 2 - dayOffset);
  return { minutes, startedAt: d.toISOString() };
}

test("bez estimatedHours vraci no-estimate a null hodnoty", () => {
  const j = job({ data: { sessions: [session(1, 120)], estimatedHours: null } });
  const f = completionForecast(j, { today: TODAY });
  assert.equal(f.status, "no-estimate");
  assert.equal(f.predictedDate, null);
  assert.equal(f.remainingHours, null);
});

test("bez sessions v okne vraci stalled", () => {
  const j = job({ data: { sessions: [session(20, 120)], estimatedHours: 20 } });
  const f = completionForecast(j, { today: TODAY });
  assert.equal(f.status, "stalled");
  assert.equal(f.predictedDate, null);
  assert.equal(f.activeDays, 0);
});

test("velocity se meri po aktivnich dnech, ne po kalendarnich", () => {
  /* 3 aktivni dny po 2h = 6h / 3 dny = 2h/aktivni den */
  const j = job({
    data: {
      sessions: [session(1, 120), session(3, 120), session(5, 120)],
      estimatedHours: 20,
    },
  });
  const f = completionForecast(j, { today: TODAY });
  assert.equal(f.velocityHoursPerDay, 2);
  assert.equal(f.activeDays, 3);
  assert.equal(Math.round(f.activeRatio * 1000) / 1000, Math.round((3 / 14) * 1000) / 1000);
  assert.equal(f.remainingHours, 20 - 6);
});

test("predictedDate odpovida tempu a korekci pres activeRatio", () => {
  /* kazdy den 4h za poslednich 14 dni -> activeDays 14, ratio 1,
     velocity 4h/den; 20h odhadem minus 56h tracked -> zaporne -> 0 zbyva */
  const sessions = [];
  for (let i = 0; i < 14; i++) sessions.push(session(i, 240));
  const j = job({ data: { sessions, estimatedHours: 100 } });
  const f = completionForecast(j, { today: TODAY });
  /* remaining = 100 - 56 = 44; daysNeeded = 11; ratio 1 -> 11 kalendarnich dni */
  assert.equal(f.remainingHours, 44);
  assert.equal(f.daysNeededCalendar, 11);
  assert.equal(f.predictedDate, "2026-12-13");
});

test("activeRatio protahne predikci pri obcasne praci", () => {
  /* 2h kazdy druhy den: 7 aktivnich dnu, velocity 2h/aktivni den, ratio 0.5
     remaining 10h -> daysNeeded 5 pracovnich -> 10 kalendarnich */
  const sessions = [];
  for (let i = 0; i < 7; i++) sessions.push(session(i * 2, 120));
  const j = job({ data: { sessions, estimatedHours: 24 } });
  const f = completionForecast(j, { today: TODAY });
  assert.equal(f.velocityHoursPerDay, 2);
  assert.equal(f.remainingHours, 24 - 14);
  assert.equal(f.daysNeededCalendar, 10);
  assert.equal(f.predictedDate, "2026-12-12");
});

test("confidence: low pod 3 dny, medium 3-6, high 7+", () => {
  const mk = (n) => {
    const sessions = [];
    for (let i = 0; i < n; i++) sessions.push(session(i, 60));
    return job({ data: { sessions, estimatedHours: 40 } });
  };
  assert.equal(completionForecast(mk(1), { today: TODAY }).confidence, "low");
  assert.equal(completionForecast(mk(3), { today: TODAY }).confidence, "medium");
  assert.equal(completionForecast(mk(7), { today: TODAY }).confidence, "high");
});

test("statusy vuci deadline: on-track / tight / late", () => {
  /* tempo 4h/den kazdy den -> ratio 1; remaining 8h -> 2 kalendarni dni -> done 2026-12-04 */
  const sessions = [];
  for (let i = 0; i < 14; i++) sessions.push(session(i, 240));
  /* tracked = 56h, takze odhad 64 -> remaining 8 */
  const j = job({ data: { sessions, estimatedHours: 64 } });
  const late = completionForecast(j, { today: TODAY, deadline: "2026-12-03" });
  assert.equal(late.status, "late");
  const tight = completionForecast(j, { today: TODAY, deadline: "2026-12-04" });
  assert.equal(tight.status, "tight");
  const tight2 = completionForecast(j, { today: TODAY, deadline: "2026-12-06" });
  assert.equal(tight2.status, "tight");
  const onTrack = completionForecast(j, { today: TODAY, deadline: "2026-12-10" });
  assert.equal(onTrack.status, "on-track");
});

test("report: per-job radky s porovnanim deadline a predictedDate", () => {
  const sessions = [];
  for (let i = 0; i < 14; i++) sessions.push(session(i, 240));
  const jobs = [
    { id: "j1", data: { sessions, estimatedHours: 64 } },
    { id: "j2", data: { sessions: [], estimatedHours: 10 } },
    { id: "j3", data: { sessions } }, /* bez estimate */
  ];
  const deadlines = [
    { id: "d1", zakazka: "j1", deadline: "2026-12-10", hotovo: false },
    { id: "d2", zakazka: "j2", deadline: "2026-12-05", hotovo: false },
    { id: "d3", zakazka: null, deadline: "2026-12-05", hotovo: false }, /* bez zakazky */
  ];
  const rep = completionForecastReport(jobs, deadlines, { today: TODAY });
  assert.equal(rep.items.length, 2);
  const r1 = rep.items.find((r) => r.jobId === "j1");
  assert.equal(r1.predictedDate, "2026-12-04");
  assert.equal(r1.status, "on-track");
  assert.ok(r1.daysLate <= 0);
  const r2 = rep.items.find((r) => r.jobId === "j2");
  assert.equal(r2.status, "stalled");
  assert.equal(rep.counts.stalled, 1);
});

test("envelope fallback: top-level estimatedHours a sessions", () => {
  const sessions = [session(0, 240)];
  const j = { id: "j9", estimatedHours: 8, sessions };
  const f = completionForecast(j, { today: TODAY });
  assert.equal(f.remainingHours, 4);
  assert.notEqual(f.status, "no-estimate");
});

test("completionForecast: cte odhad z DB sloupce (jobFields kanonicky tvar)", () => {
  /* JobForm zapisuje top-level odhad - bez tohoto fallbacku byl forecast
     pro realne zakazky vzdy no-estimate (disconnect opraveny 2026-12-09). */
  const j = {
    id: "j-odhad",
    odhad: 20,
    faze: 2,
    data: { sessions: [session(1, 240), session(2, 240)] },
  };
  const f = completionForecast(j);
  assert.notEqual(f.status, "no-estimate");
  assert.equal(f.remainingHours, 12);
});

test("completionForecast: data.estimatedHours ma prednost pred sloupcem odhad", () => {
  const j = {
    id: "j-precedence",
    odhad: 99,
    data: { sessions: [], estimatedHours: 10 },
  };
  const f = completionForecast(j);
  assert.equal(f.remainingHours, 10, "estimatedHours z envelope prebiji odhad");
});
