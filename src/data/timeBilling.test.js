/* D110 A2 - testy time tracking -> faktura.
   Spusteni: node --test src/data/timeBilling.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import {
  timerStartPatch,
  timerStopPayload,
  hourlyRateForJob,
  billingIncrementForJob,
  roundSessionMinutes,
  unbilledSessions,
  unbilledTimeSummary,
  unbilledJobsQueue,
  buildSessionInvoice,
  markSessionsBilled,
  updateSession,
  removeSession,
  timesheetRows,
} from "./timeBilling.js";

const JOB = {
  id: "j1",
  nazev: "Web redesign",
  klient: "kl-1",
  data: {
    hourlyRate: 1500,
    sessions: [
      { id: "s1", minutes: 90, note: "API integrace", startedAt: "2026-11-01T09:00:00Z", savedAt: "2026-11-01T10:30:00Z" },
      { id: "s2", minutes: 60, note: "Testy a review", startedAt: "2026-11-05T09:00:00Z", savedAt: "2026-11-05T10:00:00Z" },
      { id: "s3", minutes: 45, startedAt: "2026-10-20T09:00:00Z", savedAt: "2026-10-20T09:45:00Z", billedInvoiceId: "inv-old" },
      { id: "s4", minutes: 0, startedAt: "2026-11-06T09:00:00Z" },
    ],
  },
};

test("hourlyRateForJob cte data.hourlyRate, neplatne = null", () => {
  assert.equal(hourlyRateForJob(JOB), 1500);
  assert.equal(hourlyRateForJob({ id: "x", data: {} }), null);
  assert.equal(hourlyRateForJob({ id: "x", data: { hourlyRate: -5 } }), null);
  assert.equal(hourlyRateForJob(null), null);
});

test("unbilledSessions preskoci zafakturovane a nulove", () => {
  const out = unbilledSessions(JOB);
  assert.equal(out.length, 2);
  assert.deepEqual(out.map((s) => s.id), ["s1", "s2"]);
});

test("unbilledTimeSummary pocita minuty a castku ze sazby", () => {
  const sum = unbilledTimeSummary(JOB);
  assert.equal(sum.minutes, 150);
  assert.equal(sum.hours, 2.5);
  assert.equal(sum.amount, 3750);
  assert.equal(sum.sessionCount, 2);
  assert.equal(sum.oldestAt, "2026-11-01T09:00:00Z");
  assert.equal(sum.klient, "kl-1");
});

test("unbilledTimeSummary: bez sazby amount null, bez sessions null", () => {
  const noRate = unbilledTimeSummary({ ...JOB, data: { sessions: JOB.data.sessions } });
  assert.equal(noRate.amount, null);
  assert.equal(noRate.minutes, 150);
  const empty = unbilledTimeSummary({ id: "x", data: { sessions: [] } });
  assert.equal(empty, null);
});

test("unbilledJobsQueue razeni od nejstarsi session, smazane ven", () => {
  const other = {
    id: "j2", nazev: "Audit", data: { hourlyRate: 2000, sessions: [
      { id: "s9", minutes: 120, startedAt: "2026-09-01T09:00:00Z" },
    ] },
  };
  const queue = unbilledJobsQueue([JOB, other, { ...other, id: "j3", smazano: true }]);
  assert.equal(queue.length, 2);
  assert.equal(queue[0].jobId, "j2", "starsi session driv");
  assert.equal(queue[1].jobId, "j1");
});

test("buildSessionInvoice: payload s vazbou a hodinami", () => {
  const sum = unbilledTimeSummary(JOB);
  const inv = buildSessionInvoice(JOB, sum, { cislo: "2026/010", today: "2026-11-28", splatnost: "2026-12-12" });
  assert.equal(inv.cislo, "2026/010");
  assert.equal(inv.castka, 3750);
  assert.equal(inv.zakazka, "j1");
  assert.equal(inv.klient, "kl-1");
  assert.equal(inv.data.hours, 2.5);
  assert.equal(inv.data.hourlyRate, 1500);
  assert.match(inv.popis, /2,5h/);
  assert.match(inv.popis, /Web redesign/);
});

test("buildSessionInvoice: pod hodinu je popis v minutach, ne 0h", () => {
  const shortJob = {
    ...JOB,
    data: {
      ...JOB.data,
      hourlyRate: 1200,
      sessions: [{ id: "s9", minutes: 45, note: null, startedAt: "2026-11-28T10:00:00.000Z" }],
    },
  };
  const sum = unbilledTimeSummary(shortJob);
  const inv = buildSessionInvoice(shortJob, sum, { cislo: "2026/011", today: "2026-11-28" });
  assert.match(inv.popis, /45 min/);
  assert.ok(!/0h/.test(inv.popis), "popis nesmi obsahovat 0h");
});

test("buildSessionInvoice: popis obsahuje rozpis sessions s poznamkami", () => {
  const sum = unbilledTimeSummary(JOB);
  const inv = buildSessionInvoice(JOB, sum, { cislo: "2026/010", today: "2026-11-28" });
  /* Radky rozpisu jsou v invoice.data.timeLines jako struktura -
     pdf/render vrstva z nich sklada viceradkovy popis. */
  assert.ok(Array.isArray(inv.data.timeLines), "timeLines existuji");
  assert.equal(inv.data.timeLines.length, 2, "jen nezafakturovane sessions");
  assert.equal(inv.data.timeLines[0].note, "API integrace");
  assert.equal(inv.data.timeLines[0].hours, 1.5);
  assert.equal(inv.data.timeLines[1].note, "Testy a review");
  /* strohy popis zustava hlavni radkou pro ISDOC/exporty */
  assert.match(inv.popis, /^Time 2,5h - Web redesign/);
});

test("buildSessionInvoice: timeLines bez poznamek nesou null, ne prazdne retezce", () => {
  const jobBezPoznamek = {
    id: "j9",
    nazev: "Tichy job",
    data: { hourlyRate: 1000, sessions: [{ id: "x1", minutes: 30, startedAt: "2026-11-02T08:00:00Z" }] },
  };
  const sum = unbilledTimeSummary(jobBezPoznamek);
  const inv = buildSessionInvoice(jobBezPoznamek, sum, { cislo: "2026/011", today: "2026-11-28" });
  assert.equal(inv.data.timeLines.length, 1);
  assert.equal(inv.data.timeLines[0].note, null);
  assert.equal(inv.data.timeLines[0].hours, 0.5);
});

test("buildSessionInvoice: null pro prazdny vstup", () => {
  assert.equal(buildSessionInvoice(null, null), null);
  assert.equal(buildSessionInvoice(JOB, { minutes: 0 }), null);
});

test("markSessionsBilled oznaci jen nezafakturovane, idempotentne", () => {
  const data = markSessionsBilled(JOB, "inv-new");
  assert.ok(data);
  const billed = data.sessions.filter((s) => s.billedInvoiceId === "inv-new").map((s) => s.id);
  assert.deepEqual(billed.sort(), ["s1", "s2"]);
  assert.equal(data.sessions.find((s) => s.id === "s3").billedInvoiceId, "inv-old", "puvodni znacka zustava");
  /* druhy pruchod uz nic nemeni - oznacene zustanou oznacene */
  const again = markSessionsBilled({ ...JOB, data }, "inv-newer");
  assert.equal(again, null);
});

test("updateSession meni jen nevyfakturovane sessions, minutes/note", () => {
  const data = updateSession(JOB, "s1", { minutes: 120, note: "Deep work" });
  assert.ok(data);
  const s1 = data.sessions.find((s) => s.id === "s1");
  assert.equal(s1.minutes, 120);
  assert.equal(s1.note, "Deep work");
  /* zafakturovana je read-only - zadna zmena */
  assert.equal(updateSession(JOB, "s3", { minutes: 999 }), null);
  /* nezname id = zadna zmena */
  assert.equal(updateSession(JOB, "nope", { minutes: 10 }), null);
  /* ostatni sessions zustavaji beze zmeny */
  assert.equal(data.sessions.find((s) => s.id === "s2").minutes, 60);
});

test("updateSession validuje minutes - neplatne cislo nic nemeni", () => {
  assert.equal(updateSession(JOB, "s1", { minutes: -5 }), null);
  assert.equal(updateSession(JOB, "s1", { minutes: 0 }), null);
  assert.equal(updateSession(JOB, "s1", { minutes: "abc" }), null);
  /* prazdny patch nic nemeni */
  assert.equal(updateSession(JOB, "s1", {}), null);
});

test("updateSession: note lze vymazat prazdnym textem", () => {
  const job = { ...JOB, data: { ...JOB.data, sessions: JOB.data.sessions.map((s) => s.id === "s1" ? { ...s, note: "old" } : s) } };
  const data = updateSession(job, "s1", { note: "" });
  const s1 = data.sessions.find((s) => s.id === "s1");
  assert.equal(s1.note, null);
});

test("removeSession maze jen nevyfakturovane sessions", () => {
  const data = removeSession(JOB, "s2");
  assert.ok(data);
  assert.equal(data.sessions.some((s) => s.id === "s2"), false);
  assert.equal(data.sessions.length, 3);
  /* zafakturovana nejde smazat */
  assert.equal(removeSession(JOB, "s3"), null);
  assert.equal(removeSession(JOB, "nope"), null);
});

/* Timesheet CSV export: chronologicke radky vsech sessions zakazky
   s hodinami a fakturacnim stavem - dukaz prace pro klienta. */
test("timesheetRows: chronologicke radky s hodinami a stavem", () => {
  const job = {
    id: "j1",
    nazev: "Web",
    data: {
      sessions: [
        { id: "s2", minutes: 90, note: "design", startedAt: "2026-11-20T10:00:00.000Z", billedInvoiceId: "inv-9" },
        { id: "s1", minutes: 30, note: "setup", startedAt: "2026-11-18T09:00:00.000Z" },
        { id: "s3", minutes: 0, note: "prazdna" },
        { id: "s4", minutes: 45, note: null, startedAt: null },
      ],
    },
  };
  const rows = timesheetRows(job, { invoiceNumber: (id) => (id === "inv-9" ? "2026/009" : "") });
  // nulove minuty vypadnou, null startedAt jede na konec
  assert.equal(rows.length, 3);
  assert.equal(rows[0].date, "2026-11-18");
  assert.equal(rows[0].hours, 0.5);
  assert.equal(rows[0].billed, "no");
  assert.equal(rows[0].invoice, "");
  assert.equal(rows[1].date, "2026-11-20");
  assert.equal(rows[1].hours, 1.5);
  assert.equal(rows[1].billed, "yes");
  assert.equal(rows[1].invoice, "2026/009");
  assert.equal(rows[2].date, "");
  assert.equal(rows[2].minutes, 45);
});

test("timesheetRows: prazdna zakazka vraci prazdne radky", () => {
  assert.deepEqual(timesheetRows(null), []);
  assert.deepEqual(timesheetRows({ id: "j2", data: {} }), []);
});

/* Timer start/stop - zapis do data.timerStartedAt a sessions. */
test("timerStartPatch: zapise timerStartedAt do data", () => {
  const patch = timerStartPatch({ id: "jt", data: { hourlyRate: 800 } }, new Date("2026-12-02T10:00:00Z"));
  assert.equal(patch.data.timerStartedAt, "2026-12-02T10:00:00.000Z");
  assert.equal(patch.data.hourlyRate, 800);
});

test("timerStartPatch: double-start vraci null", () => {
  const running = { id: "jt", data: { timerStartedAt: "2026-12-02T09:00:00Z" } };
  assert.equal(timerStartPatch(running), null);
  assert.equal(timerStartPatch(null), null);
});

test("timerStopPayload: session s minutami, patch odebere timerStartedAt", () => {
  const running = {
    id: "jt",
    data: {
      timerStartedAt: "2026-12-02T09:00:00Z",
      sessions: [{ id: "s0", minutes: 30 }],
    },
  };
  const out = timerStopPayload(running, "Deep work", new Date("2026-12-02T10:30:00Z"));
  assert.equal(out.session.minutes, 90);
  assert.equal(out.session.note, "Deep work");
  assert.equal(out.session.startedAt, "2026-12-02T09:00:00Z");
  assert.ok(out.session.id);
  assert.equal(out.patch.data.timerStartedAt, undefined);
  assert.equal(out.patch.data.sessions.length, 2);
  assert.deepEqual(out.patch.data.sessions[0], { id: "s0", minutes: 30 });
  assert.deepEqual(out.patch.data.sessions[1], out.session);
});

test("timerStopPayload: zaokrouhleni na cele minuty, minimum 1", () => {
  const running = { id: "jt", data: { timerStartedAt: "2026-12-02T09:00:00Z" } };
  const out = timerStopPayload(running, "", new Date("2026-12-02T09:00:20Z"));
  assert.equal(out.session.minutes, 1);
  assert.equal(out.session.note, null);
});

test("timerStopPayload: bez beziciho timeru vraci null", () => {
  assert.equal(timerStopPayload({ id: "jt", data: {} }, "x"), null);
  assert.equal(timerStopPayload(null, "x"), null);
});

test("billingIncrementForJob: validni rozsah 2-480, jinak exact", () => {
  assert.equal(billingIncrementForJob(null), null);
  assert.equal(billingIncrementForJob({}), null);
  assert.equal(billingIncrementForJob({ data: {} }), null);
  assert.equal(billingIncrementForJob({ data: { zaokrouhleni: 0 } }), null);
  assert.equal(billingIncrementForJob({ data: { zaokrouhleni: 1 } }), null);
  assert.equal(billingIncrementForJob({ data: { zaokrouhleni: 15 } }), 15);
  assert.equal(billingIncrementForJob({ data: { zaokrouhleni: 481 } }), null);
});

test("roundSessionMinutes: nahoru na nasobek, exact bez incrementu", () => {
  assert.equal(roundSessionMinutes(47, 15), 60);
  assert.equal(roundSessionMinutes(45, 15), 45);
  assert.equal(roundSessionMinutes(1, 15), 15);
  assert.equal(roundSessionMinutes(47, null), 47);
  assert.equal(roundSessionMinutes(0, 15), 0);
});

test("unbilledTimeSummary: per-session rounding nahoru, raw zachovane", () => {
  const job = {
    id: "j1",
    nazev: "Rounding job",
    data: {
      hourlyRate: 1000,
      zaokrouhleni: 15,
      sessions: [
        { id: "s1", minutes: 47, startedAt: "2026-12-01T10:00:00Z" },
        { id: "s2", minutes: 8, startedAt: "2026-12-02T10:00:00Z" },
      ],
    },
  };
  const summary = unbilledTimeSummary(job);
  /* 47 -> 60, 8 -> 15 = 75 minut billable za sazbu 1000/h = 1250. */
  assert.equal(summary.rawMinutes, 55);
  assert.equal(summary.minutes, 75);
  assert.equal(summary.billingIncrement, 15);
  assert.equal(summary.amount, 1250);
  assert.equal(summary.hours, 1.3);
});

test("buildSessionInvoice: timeLines zaokrouhlene konzistentne s totalou", () => {
  const job = {
    id: "j1",
    nazev: "Rounding job",
    data: {
      hourlyRate: 1000,
      zaokrouhleni: 15,
      sessions: [{ id: "s1", minutes: 47, startedAt: "2026-12-01T10:00:00Z" }],
    },
  };
  const summary = unbilledTimeSummary(job);
  const invoice = buildSessionInvoice(job, summary, { today: "2026-12-10" });
  /* 47 min -> 60 min = 1.0h na radce, ne raw 0.8h - jinak radek nesedi na total. */
  assert.equal(invoice.data.timeLines[0].hours, 1);
  assert.equal(invoice.data.billingIncrementMinutes, 15);
  assert.equal(invoice.data.rawHours, 0.8);
});
