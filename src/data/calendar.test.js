/* D105 - testy pro ciste helpery mesicniho kalendare v Tasks. */
import test from "node:test";
import assert from "node:assert/strict";
import {
  WEEKDAY_LABELS,
  buildMonthGrid,
  collectCalendarEvents,
  eventsForDay,
  formatMonthTitle,
  normalizeYmd,
  shiftMonth,
  yearMonthFromYmd,
} from "./calendar.js";

test("normalizeYmd and yearMonthFromYmd validate calendar dates", () => {
  assert.equal(normalizeYmd("2026-04-18T12:00:00Z"), "2026-04-18");
  assert.equal(normalizeYmd("2026-02-30"), "");
  assert.equal(normalizeYmd("bad"), "");
  assert.deepEqual(yearMonthFromYmd("2026-04-18"), { year: 2026, month: 4 });
});

test("shiftMonth and formatMonthTitle handle year rollovers", () => {
  assert.deepEqual(shiftMonth(2026, 1, -1), { year: 2025, month: 12 });
  assert.deepEqual(shiftMonth(2026, 12, 1), { year: 2027, month: 1 });
  assert.equal(formatMonthTitle(2026, 4), "April 2026");
  assert.equal(WEEKDAY_LABELS[0], "Mon");
  assert.equal(WEEKDAY_LABELS[6], "Sun");
});

test("buildMonthGrid starts on Monday and covers full weeks", () => {
  const april2026 = buildMonthGrid(2026, 4);
  assert.equal(april2026.length % 7, 0);
  assert.equal(april2026[0].date, "2026-03-30");
  assert.equal(april2026[0].inMonth, false);
  assert.equal(april2026[2].date, "2026-04-01");
  assert.equal(april2026[2].inMonth, true);
  assert.equal(april2026[april2026.length - 1].date, "2026-05-03");
});

test("collectCalendarEvents indexes open deadlines, promises, and unpaid invoices by date", () => {
  const byDate = collectCalendarEvents(
    {
      deadlines: [
        { id: "d1", text: "Ship release", deadline: "2026-04-10", hotovo: false },
        { id: "d2", text: "Old task", deadline: "2026-04-11", hotovo: true },
        { id: "d3", text: "Deleted", deadline: "2026-04-10", smazano: true },
      ],
      promises: [
        { id: "p1", text: "Send proposal", termin: "2026-04-10", splneno: null },
        { id: "p2", text: "Done promise", termin: "2026-04-12", splneno: "2026-04-01" },
      ],
      invoices: [
        { id: "i1", cislo: "2026-001", splatnost: "2026-04-05", stav: "unpaid", castka: 12000 },
        { id: "i2", cislo: "2026-002", splatnost: "2026-04-10", stav: "paid", castka: 8000 },
      ],
    },
    "2026-04-08"
  );

  const day10 = eventsForDay(byDate, "2026-04-10");
  assert.equal(day10.deadlines.length, 1);
  assert.equal(day10.promises.length, 1);
  assert.equal(day10.invoices.length, 0);
  assert.deepEqual(day10.dots, { deadline: true, promise: true, invoice: false });

  const day11 = eventsForDay(byDate, "2026-04-11");
  assert.equal(day11.deadlines.length, 1);
  assert.equal(day11.dots.deadline, false);

  const day5 = eventsForDay(byDate, "2026-04-05");
  assert.equal(day5.invoices.length, 1);
  assert.equal(day5.invoices[0]._overdue, true);
  assert.equal(day5.dots.invoice, true);

  const emptyDay = eventsForDay(byDate, "2026-04-20");
  assert.equal(emptyDay.deadlines.length, 0);
  assert.equal(emptyDay.promises.length, 0);
  assert.equal(emptyDay.invoices.length, 0);
});
