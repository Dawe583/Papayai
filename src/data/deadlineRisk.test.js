import test from "node:test";
import assert from "node:assert/strict";
import { deadlineRiskScore, deadlineRiskReport, workdaysUntil } from "./deadlineRisk.js";

/* Fixni dnesek: pondeli 2026-11-30. */
const TODAY = new Date(2026, 10, 30);

function deadline(overrides = {}) {
  return {
    id: "d1",
    text: "Final delivery",
    deadline: "2026-12-04",
    hotovo: false,
    zakazka: "j1",
    ...overrides,
  };
}

function job(overrides = {}) {
  return {
    id: "j1",
    ...overrides,
    data: { sessions: [], estimatedHours: 20, ...overrides.data },
  };
}

test("workdaysUntil pocita jen pracovni dny vcetne kraju", () => {
  /* po 30.11. - pa 4.12. = 5 pracovnich dnu (po ut st ct pa) */
  assert.equal(workdaysUntil("2026-12-04", TODAY), 5);
  /* do nedele 6.12. = stale 5 (so+ne se nepocitaji) */
  assert.equal(workdaysUntil("2026-12-06", TODAY), 5);
  /* vcerejsek = 0 */
  assert.equal(workdaysUntil("2026-11-29", TODAY), 0);
  /* dnesek = 1 */
  assert.equal(workdaysUntil("2026-11-30", TODAY), 1);
});

test("scenar z assignmentu: 20h za 3 pracovni dny pri 4h/den = critical", () => {
  /* po 30.11., ut, st = 3 pracovni dny do stredy 2.12.; 20h/3 = 6.67h/den > 1.5x4h */
  const score = deadlineRiskScore(deadline({ deadline: "2026-12-02" }), job(), null, {
    today: TODAY,
  });
  assert.equal(score.risk, "critical");
  assert.equal(score.remainingHours, 20);
  assert.ok(score.ratio > 1.5);
});

test("on-track kdyz kapacita pohodlne staci", () => {
  /* 20h rozlozenych do 5 tydnu = malo denne */
  const score = deadlineRiskScore(deadline({ deadline: "2027-01-09" }), job(), null, {
    today: TODAY,
  });
  assert.equal(score.risk, "on-track");
  assert.ok(score.ratio <= 0.8);
});

test("tight pasmo 0.8-1.0", () => {
  /* 16h / 5 dni = 3.2h/den; ratio 3.2/4 = 0.8 -> on-track boundary,
     18h/5 = 3.6/4 = 0.9 -> tight */
  const score = deadlineRiskScore(
    deadline({ deadline: "2026-12-04" }),
    job({ data: { estimatedHours: 18 } }),
    null,
    { today: TODAY }
  );
  assert.equal(score.risk, "tight");
  assert.equal(score.requiredPerDay, 3.6);
  assert.equal(score.ratio, 0.9);
});

test("at-risk pasmo 1.0-1.5", () => {
  /* 24h / 5 dni = 4.8h/den; ratio 1.2 */
  const score = deadlineRiskScore(
    deadline({ deadline: "2026-12-04" }),
    job({ data: { estimatedHours: 24 } }),
    null,
    { today: TODAY }
  );
  assert.equal(score.risk, "at-risk");
  assert.equal(score.ratio, 1.2);
});

test("sessions snizuji zbyvajici hodiny", () => {
  /* 20h odhad - 10h odpracovano = 10h; 10/5 = 2h/den = on-track */
  const j = job({ data: { sessions: [{ minutes: 600 }] } });
  const score = deadlineRiskScore(deadline(), j, null, { today: TODAY });
  assert.equal(score.remainingHours, 10);
  assert.equal(score.risk, "on-track");
});

test("explicitni sessions parametr ma prednost pred job.data.sessions", () => {
  const j = job({ data: { sessions: [{ minutes: 600 }] } });
  const score = deadlineRiskScore(deadline(), j, [{ minutes: 1200 }], { today: TODAY });
  /* 20 - 20 = 0 zbyvajicich */
  assert.equal(score.remainingHours, 0);
  assert.equal(score.risk, "on-track");
});

test("bez estimatedHours null", () => {
  const score = deadlineRiskScore(deadline(), { id: "j1", data: {} }, null, { today: TODAY });
  assert.equal(score, null);
});

test("top-level estimatedHours legacy fallback", () => {
  const j = { id: "j1", estimatedHours: 20, data: {} };
  const score = deadlineRiskScore(deadline(), j, null, { today: TODAY });
  assert.equal(score.remainingHours, 20);
});

test("overdue-risk: termin vcera a prace nehotova -> critical", () => {
  const score = deadlineRiskScore(deadline({ deadline: "2026-11-28" }), job(), null, {
    today: TODAY,
  });
  assert.equal(score.risk, "critical");
  assert.equal(score.workdaysUntil, 0);
  assert.equal(score.requiredPerDay, null);
});

test("overdue ale prace hotova -> on-track", () => {
  const j = job({ data: { sessions: [{ minutes: 1200 }] } });
  const score = deadlineRiskScore(deadline({ deadline: "2026-11-28" }), j, null, {
    today: TODAY,
  });
  assert.equal(score.risk, "on-track");
});

test("deadline bez data -> null", () => {
  const score = deadlineRiskScore(deadline({ deadline: null }), job(), null, { today: TODAY });
  assert.equal(score, null);
});

test("hoursPerDay option meni kapacitu", () => {
  /* 18h/5 = 3.6h; pri kapacite 3h/den ratio 1.2 = at-risk */
  const score = deadlineRiskScore(
    deadline(),
    job({ data: { estimatedHours: 18 } }),
    null,
    { today: TODAY, hoursPerDay: 3 }
  );
  assert.equal(score.risk, "at-risk");
});

test("report joinuje pres zakazka, preskakuje hotove/smazane/bez jobu", () => {
  const deadlines = [
    deadline({ id: "d1", deadline: "2026-12-04" }),
    deadline({ id: "d2", hotovo: true }),
    deadline({ id: "d3", smazano: true }),
    deadline({ id: "d4", zakazka: null }),
    deadline({ id: "d5", zakazka: "j-neexistuje" }),
  ];
  const report = deadlineRiskReport(deadlines, [job()], { today: TODAY });
  assert.equal(report.items.length, 1);
  assert.equal(report.items[0].deadlineId, "d1");
  assert.equal(report.counts.atRisk + report.counts.critical + report.counts.tight + report.counts.onTrack, 1);
});

test("report radi podle severity desc pak datumu asc", () => {
  const deadlines = [
    deadline({ id: "easy", deadline: "2027-01-09", zakazka: "j-easy" }),
    deadline({ id: "hard", deadline: "2026-12-04", zakazka: "j-hard" }),
    deadline({ id: "harder-sooner", deadline: "2026-12-03", zakazka: "j-harder" }),
  ];
  const jobs = [
    { id: "j-easy", data: { estimatedHours: 20, sessions: [] } },
    { id: "j-hard", data: { estimatedHours: 24, sessions: [] } },
    { id: "j-harder", data: { estimatedHours: 28, sessions: [] } },
  ];
  const report = deadlineRiskReport(deadlines, jobs, { today: TODAY });
  assert.equal(report.items[0].deadlineId, "harder-sooner");
  assert.equal(report.items[0].risk, "critical");
  assert.equal(report.worstRisk, "critical");
  assert.equal(report.items[2].risk, "on-track");
});

test("worstRisk null pri prazdnem reportu", () => {
  const report = deadlineRiskReport([], [], { today: TODAY });
  assert.equal(report.worstRisk, null);
  assert.deepEqual(report.counts, { critical: 0, atRisk: 0, tight: 0, onTrack: 0 });
});

test("deadlineRisk: cte odhad z DB sloupce (kanonicky zapis JobFormu)", () => {
  /* Treti instance disconnectu - bez centralniho helperu bral risk estimate
     jako null a job vypadal jako bez objemu. */
  const jobs = [{
    id: "j-dr",
    odhad: 40,
    faze: 2,
    data: { sessions: [] },
  }];
  const deadlines = [{
    id: "d-dr",
    text: "Odevzdani",
    deadline: "2026-12-20",
    hotovo: false,
    zakazka: "j-dr",
  }];
  const report = deadlineRiskReport(deadlines, jobs, { today: "2026-12-09" });
  const row = report.items ? report.items[0] : report[0];
  assert.ok(row, "report ma radek");
  assert.equal(row.remainingHours, 40, "estimate z odhad sloupce se propise do remainingHours");
  assert.equal(row.risk, "at-risk", "40h za 8 pracovnich dni = 5h/den = at-risk");
});
