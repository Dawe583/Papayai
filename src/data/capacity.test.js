import test from "node:test";
import assert from "node:assert/strict";
import { weeklyCapacityAnalysis } from "./capacity.js";

/* Pomocna funkce: datum pred N dny oproti kotve. */
function daysAgo(anchor, days) {
  const d = new Date(anchor.getTime() - days * 86400000);
  return d.toISOString();
}

const NOW = new Date("2026-12-01T12:00:00Z");

test("3 sessions po 10h/tyden = avg 10 hodin", () => {
  const jobs = [
    {
      id: "j1",
      faze: 2,
      data: {
        sessions: [
          { id: "s1", minutes: 600, savedAt: daysAgo(NOW, 2) },
          { id: "s2", minutes: 600, savedAt: daysAgo(NOW, 9) },
          { id: "s3", minutes: 600, savedAt: daysAgo(NOW, 16) },
        ],
      },
    },
  ];
  const out = weeklyCapacityAnalysis(jobs, { now: NOW });
  assert.equal(out.avgWeeklyHours, 10);
  assert.equal(out.maxWeeklyHours, 10);
  /* sustainable = min(avg * 1.1, max week) = min(11, 10) = 10 */
  assert.equal(out.sustainableCapacity, 10);
});

test("over-commitment: odhad aktivnich zakazek presahuje kapacitu", () => {
  const jobs = [
    {
      id: "j1",
      faze: 2,
      data: {
        sessions: [
          { id: "s1", minutes: 600, savedAt: daysAgo(NOW, 2) },
          { id: "s2", minutes: 600, savedAt: daysAgo(NOW, 9) },
        ],
        estimatedHours: 15,
      },
    },
  ];
  const out = weeklyCapacityAnalysis(jobs, { now: NOW });
  assert.equal(out.currentCommitment, 15);
  assert.equal(out.utilizationPct, 150);
  assert.equal(out.status, "over");
});

test("empty state: zadne sessions ani zakazky", () => {
  const out = weeklyCapacityAnalysis([], { now: NOW });
  assert.equal(out.avgWeeklyHours, 0);
  assert.equal(out.maxWeeklyHours, 0);
  assert.equal(out.sustainableCapacity, 0);
  assert.equal(out.currentCommitment, 0);
  assert.equal(out.utilizationPct, null);
  assert.equal(out.status, "under");
});

test("trend rising kdyz posledni 4 tydny vyrazne presahuji predchozi", () => {
  const sessions = [];
  /* stare 4 tydny: po 2h (120 min) */
  for (const d of [30, 37, 44, 51]) {
    sessions.push({ minutes: 120, savedAt: daysAgo(NOW, d) });
  }
  /* cerstve 4 tydny: po 6h (360 min) */
  for (const d of [2, 9, 16, 23]) {
    sessions.push({ minutes: 360, savedAt: daysAgo(NOW, d) });
  }
  const jobs = [{ id: "j1", faze: 2, data: { sessions } }];
  const out = weeklyCapacityAnalysis(jobs, { now: NOW });
  assert.equal(out.trend, "rising");
  /* flat/unknown kontrola: jen jeden session -> zadna historie k porovnani */
  const flat = weeklyCapacityAnalysis(
    [{ id: "j2", faze: 2, data: { sessions: [{ minutes: 60, savedAt: daysAgo(NOW, 1) }] } }],
    { now: NOW }
  );
  assert.equal(flat.trend, "flat");
});

test("capacity: estimatedHours fallback cte DB sloupec odhad", () => {
  /* Stejny disconnect jako completionForecast - JobForm zapisuje odhad,
     ne estimatedHours. */
  const jobs = [{ id: "j1", faze: 2, odhad: 30, data: { sessions: [] } }];
  const out = weeklyCapacityAnalysis(jobs, { now: NOW });
  assert.equal(out.currentCommitment, 30, "odhad se pocita do zavazku");
});
