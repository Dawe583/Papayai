/* D95 - testy streaku a denni aktivity z poznamek. Jen node:test a
   node:assert, zadne zavislosti. Vsechny datumy se skladaji z dnesniho dne
   az uvnitr testu, aby testy nezastaraly.
   Spusteni: node --test src/data/streaks.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { dayKey, noteStreak, heatDays, activityFeed } from "./streaks.js";

/* Mistni pulnoc dne posunuteho o dany pocet dnu od dneska. */
function posun(dny) {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate() + dny);
}

/* Mistni den ve tvaru RRRR-MM-DD, spocitany nezavisle na testovanem modulu. */
function den(d) {
  return (
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
}

/* Poznamka s casem v dany den, jako ciste datum. */
function poznamka(dny) {
  return { cas: den(posun(dny)) };
}

/* --- dayKey --- */

test("dayKey: date-only string is kept as it is", () => {
  assert.equal(dayKey("2021-01-05"), "2021-01-05");
  assert.equal(dayKey("2021-12-31"), "2021-12-31");
});

test("dayKey: Date gives its local calendar day", () => {
  assert.equal(dayKey(new Date(2021, 0, 5, 0, 0, 0)), "2021-01-05");
  assert.equal(dayKey(new Date(2021, 0, 5, 23, 59, 59)), "2021-01-05");
});

test("dayKey: timestamp string gives the local day, also late in the evening", () => {
  const vecer = new Date(2021, 0, 5, 23, 30, 0);
  const rano = new Date(2021, 0, 5, 0, 30, 0);
  assert.equal(dayKey(vecer.toISOString()), "2021-01-05");
  assert.equal(dayKey(rano.toISOString()), "2021-01-05");
});

test("dayKey: missing or invalid input is an empty string", () => {
  assert.equal(dayKey(null), "");
  assert.equal(dayKey(undefined), "");
  assert.equal(dayKey(""), "");
  assert.equal(dayKey("abc"), "");
  assert.equal(dayKey(20210105), "");
  assert.equal(dayKey(new Date(NaN)), "");
  assert.equal(dayKey("2021-13-05"), "");
  assert.equal(dayKey("2021-00-05"), "");
  assert.equal(dayKey("2021-01-32"), "");
  assert.equal(dayKey("2021-01-00"), "");
});

/* --- noteStreak --- */

test("noteStreak: no notes or no usable dates is a zero streak", () => {
  assert.deepEqual(noteStreak(null), { count: 0 });
  assert.deepEqual(noteStreak(undefined), { count: 0 });
  assert.deepEqual(noteStreak([]), { count: 0 });
  assert.deepEqual(noteStreak([null, {}, { cas: "abc" }]), { count: 0 });
});

test("noteStreak: consecutive days ending today", () => {
  const notes = [poznamka(0), poznamka(-1), poznamka(-2)];
  assert.deepEqual(noteStreak(notes), { count: 3, lastDate: den(posun(0)) });
});

test("noteStreak: streak ending yesterday still counts", () => {
  const notes = [poznamka(-1), poznamka(-2)];
  assert.deepEqual(noteStreak(notes), { count: 2, lastDate: den(posun(-1)) });
});

test("noteStreak: last note older than yesterday is a zero streak", () => {
  assert.deepEqual(noteStreak([poznamka(-2), poznamka(-3)]), { count: 0 });
});

test("noteStreak: a gap ends the streak", () => {
  const notes = [poznamka(0), poznamka(-1), poznamka(-3), poznamka(-4)];
  assert.equal(noteStreak(notes).count, 2);
});

test("noteStreak: several notes on one day count once", () => {
  const notes = [poznamka(0), poznamka(0), poznamka(0)];
  assert.equal(noteStreak(notes).count, 1);
});

test("noteStreak: a single note today is a streak of one", () => {
  assert.deepEqual(noteStreak([poznamka(0)]), { count: 1, lastDate: den(posun(0)) });
});

test("noteStreak: timestamps are grouped by local day", () => {
  const dnes = posun(0);
  const vcera = posun(-1);
  const notes = [
    { cas: new Date(dnes.getFullYear(), dnes.getMonth(), dnes.getDate(), 0, 5).toISOString() },
    { cas: new Date(vcera.getFullYear(), vcera.getMonth(), vcera.getDate(), 23, 55).toISOString() },
  ];
  assert.equal(noteStreak(notes).count, 2);
});

test("noteStreak: a note dated tomorrow does not extend the streak", () => {
  assert.equal(noteStreak([poznamka(1), poznamka(0)]).count, 1);
  assert.deepEqual(noteStreak([poznamka(1)]), { count: 0 });
});

/* --- heatDays --- */

test("heatDays: default is 28 days, oldest first, ending today", () => {
  const days = heatDays([]);
  assert.equal(days.length, 28);
  assert.equal(days[27].date, den(posun(0)));
  assert.equal(days[0].date, den(posun(-27)));
  assert.ok(days.every((d) => d.active === false));
});

test("heatDays: every day appears once and in order", () => {
  const days = heatDays([], 5);
  assert.deepEqual(
    days.map((d) => d.date),
    [den(posun(-4)), den(posun(-3)), den(posun(-2)), den(posun(-1)), den(posun(0))]
  );
});

test("heatDays: only days with an own note are active", () => {
  const days = heatDays([poznamka(0), poznamka(-2), poznamka(-10)], 3);
  assert.deepEqual(days, [
    { date: den(posun(-2)), active: true },
    { date: den(posun(-1)), active: false },
    { date: den(posun(0)), active: true },
  ]);
});

test("heatDays: count is floored, never negative, and falls back to 28", () => {
  assert.equal(heatDays([], 2.9).length, 2);
  assert.equal(heatDays([], 1).length, 1);
  assert.deepEqual(heatDays([], 0), []);
  assert.deepEqual(heatDays([], -3), []);
  assert.equal(heatDays([], NaN).length, 28);
  assert.equal(heatDays(null).length, 28);
});

test("activityFeed slucuje poznamky a focus sessions do jednoho tvaru", () => {
  const notes = [{ cas: "2026-11-20T10:00:00Z" }, { cas: "2026-11-21T09:00:00Z", smazano: true }];
  const jobs = [{
    id: "j1",
    data: { sessions: [
      { id: "s1", startedAt: "2026-11-22T08:00:00Z", minutes: 60 },
      { id: "s2", minutes: 30 }, /* bez startedAt - preskoci */
    ]},
  }];
  const feed = activityFeed(notes, jobs);
  const keys = feed.map((f) => f.cas.slice(0, 10)).sort();
  assert.deepEqual(keys, ["2026-11-20", "2026-11-22"], "smazana poznamka i session bez casu se preskoci");
});

test("activityFeed z prazdnych vstupu vraci prazdny seznam", () => {
  assert.deepEqual(activityFeed(null, null), []);
  assert.deepEqual(activityFeed([], [{ id: "j", data: {} }]), []);
});

test("noteStreak nad activityFeed spocita pracovni streak pres oba zdroje", () => {
  const dnes = new Date();
  const iso = (offset) => {
    const d = new Date(dnes.getFullYear(), dnes.getMonth(), dnes.getDate() - offset, 12);
    return d.toISOString();
  };
  const notes = [{ cas: iso(0) }];
  const jobs = [{ id: "j1", data: { sessions: [{ startedAt: iso(1), minutes: 50 }, { startedAt: iso(2), minutes: 25 }] } }];
  const streak = noteStreak(activityFeed(notes, jobs));
  assert.equal(streak.count, 3, "dnes(v poznamce) + vcera a predevcirem (sessions)");
});
