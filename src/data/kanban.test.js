/* D102 - testy pro Kanban pipeline, Quick-Add Tasks filtry a Clients LTV health. */
import test from "node:test";
import assert from "node:assert/strict";
import {
  CLIENT_FILTERS,
  JOB_PHASES,
  JOBS_VIEW_KEY,
  KANBAN_COLUMNS,
  TASK_FILTERS,
  classifyDeadline,
  columnForPhase,
  countClientFilters,
  countDeadlineFilters,
  enrichClientsWithHealth,
  filterClients,
  filterDeadlines,
  groupJobsIntoKanban,
  jobAutoAdvancePatch,
  jobDeadlineState,
  wipLimitStatus,
  wipLimitStatusByColumn,
  nextColumnForPhase,
  nextStageTargetPhase,
  normalizeJobPhase,
  phaseLabel,
  quickDeadlinePayload,
  readJobsView,
  writeJobsView,
} from "./kanban.js";

function makeMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
  };
}

test("KANBAN_COLUMNS cover all 8 phases (0..7) cleanly in 5 columns", () => {
  assert.equal(KANBAN_COLUMNS.length, 5);
  const covered = KANBAN_COLUMNS.flatMap((c) => c.phases);
  assert.deepEqual(covered, [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(columnForPhase(0).id, "discovery");
  assert.equal(columnForPhase(1).id, "discovery");
  assert.equal(columnForPhase(2).id, "proposal");
  assert.equal(columnForPhase(3).id, "proposal");
  assert.equal(columnForPhase(4).id, "building");
  assert.equal(columnForPhase(5).id, "delivery");
  assert.equal(columnForPhase(6).id, "paid");
  assert.equal(columnForPhase(7).id, "paid");
});

test("normalizeJobPhase, phaseLabel, and nextStageTargetPhase handle edge inputs safely", () => {
  assert.equal(normalizeJobPhase({ faze: "3" }), 3);
  assert.equal(normalizeJobPhase({ faze: -4 }), 0);
  assert.equal(normalizeJobPhase({ faze: 99 }), 7);
  assert.equal(normalizeJobPhase(null), 0);
  assert.equal(phaseLabel({ faze: 4 }), "In build");
  assert.equal(phaseLabel({ faze: 5 }), "In delivery");

  assert.equal(nextColumnForPhase(0).id, "proposal");
  assert.equal(nextStageTargetPhase(0), 2);
  assert.equal(nextStageTargetPhase(1), 2);
  assert.equal(nextStageTargetPhase(3), 4);
  assert.equal(nextStageTargetPhase(4), 5);
  assert.equal(nextStageTargetPhase(5), 6);
  assert.equal(nextColumnForPhase(6), null);
  assert.equal(nextStageTargetPhase(7), null);
});

test("readJobsView and writeJobsView persist List or Kanban safely", () => {
  const storage = makeMemoryStorage();
  assert.equal(readJobsView(storage), "Kanban");
  assert.equal(writeJobsView("List", storage), "List");
  assert.equal(storage.getItem(JOBS_VIEW_KEY), "List");
  assert.equal(readJobsView(storage), "List");
  assert.equal(writeJobsView("Invalid", storage), "Kanban");

  const broken = {
    getItem() {
      throw new Error("denied");
    },
    setItem() {
      throw new Error("denied");
    },
  };
  assert.equal(readJobsView(broken), "Kanban");
  assert.equal(writeJobsView("List", broken), "List");
});

test("groupJobsIntoKanban skips deleted jobs and sums valid prices per column", () => {
  const jobs = [
    { id: "j1", nazev: "Logo", faze: 0, cena: 15000 },
    { id: "j2", nazev: "Audit", faze: 1, cena: "10000" },
    { id: "j3", nazev: "Web", faze: 4, cena: 85000 },
    { id: "j4", nazev: "Unpriced", faze: 4, cena: null },
    { id: "j5", nazev: "Deleted", faze: 4, cena: 50000, smazano: true },
    { id: "j6", nazev: "Done", faze: 6, cena: 42000 },
  ];

  const cols = groupJobsIntoKanban(jobs);
  const discovery = cols.find((c) => c.id === "discovery");
  const proposal = cols.find((c) => c.id === "proposal");
  const building = cols.find((c) => c.id === "building");
  const paid = cols.find((c) => c.id === "paid");

  assert.equal(discovery.count, 2);
  assert.equal(discovery.totalValue, 25000);
  assert.equal(discovery.pricedCount, 2);

  assert.equal(proposal.count, 0);
  assert.equal(proposal.totalValue, 0);

  assert.equal(building.count, 2);
  assert.equal(building.totalValue, 85000);
  assert.equal(building.pricedCount, 1);

  assert.equal(paid.count, 1);
  assert.equal(paid.totalValue, 42000);
});

test("jobDeadlineState flags overdue, due today, soon (<=3d), upcoming, and done jobs", () => {
  const today = "2026-05-10";
  assert.equal(jobDeadlineState({ faze: 2 }, today), null);
  assert.equal(jobDeadlineState({ faze: 2, termin: "invalid" }, today), null);

  const overdue = jobDeadlineState({ faze: 2, termin: "2026-05-08" }, today);
  assert.equal(overdue.status, "overdue");
  assert.equal(overdue.daysUntil, -2);

  const dueToday = jobDeadlineState({ faze: 4, termin: "2026-05-10" }, today);
  assert.equal(dueToday.status, "today");
  assert.equal(dueToday.label, "Due today");

  const soon = jobDeadlineState({ faze: 4, termin: "2026-05-12" }, today);
  assert.equal(soon.status, "soon");
  assert.equal(soon.label, "Due in 2d");

  const upcoming = jobDeadlineState({ faze: 4, termin: "2026-05-20" }, today);
  assert.equal(upcoming.status, "upcoming");
  assert.equal(upcoming.label, "2026-05-20");

  const paid = jobDeadlineState({ faze: 6, termin: "2026-05-01" }, today);
  assert.equal(paid.status, "done");
});

test("Tasks deadline classification, counts, filtering, and quickDeadlinePayload", () => {
  assert.equal(TASK_FILTERS.length, 5);
  const today = "2026-05-10";
  const deadlines = [
    { id: "d1", text: "Late invoice", deadline: "2026-05-08", hotovo: false },
    { id: "d2", text: "Send mockups", deadline: "2026-05-10", hotovo: false },
    { id: "d3", text: "Launch prep", deadline: "2026-05-15", hotovo: false },
    { id: "d4", text: "Backlog item", deadline: null, hotovo: false },
    { id: "d5", text: "Finished", deadline: "2026-05-07", hotovo: true },
    { id: "d6", text: "Deleted", deadline: "2026-05-07", hotovo: false, smazano: true },
  ];

  assert.equal(classifyDeadline(deadlines[0], today), "overdue");
  assert.equal(classifyDeadline(deadlines[1], today), "today");
  assert.equal(classifyDeadline(deadlines[2], today), "upcoming");
  assert.equal(classifyDeadline(deadlines[3], today), "nodate");
  assert.equal(classifyDeadline(deadlines[4], today), "completed");

  const counts = countDeadlineFilters(deadlines, today);
  assert.deepEqual(counts, {
    open: 4,
    overdue: 1,
    today: 1,
    upcoming: 1,
    completed: 1,
  });

  assert.equal(filterDeadlines(deadlines, "open", today).length, 4);
  assert.deepEqual(
    filterDeadlines(deadlines, "overdue", today).map((d) => d.id),
    ["d1"]
  );
  assert.deepEqual(
    filterDeadlines(deadlines, "today", today).map((d) => d.id),
    ["d2"]
  );
  assert.deepEqual(
    filterDeadlines(deadlines, "upcoming", today).map((d) => d.id),
    ["d3"]
  );
  assert.deepEqual(
    filterDeadlines(deadlines, "completed", today).map((d) => d.id),
    ["d5"]
  );

  assert.equal(quickDeadlinePayload("   "), null);
  assert.equal(quickDeadlinePayload("Test", "not-a-date"), null);
  const payload = quickDeadlinePayload("  Call client  ", "2026-05-12");
  assert.equal(payload.text, "Call client");
  assert.equal(payload.deadline, "2026-05-12");
  assert.equal(payload.hotovo, false);
});

test("Clients CRM enrichment, filter counts, LTV health, and search", () => {
  assert.equal(CLIENT_FILTERS.length, 4);
  const clients = [
    { id: "c1", jmeno: "Acme Studio", kontakt: "hello@acme.test", mesto: "Prague" },
    { id: "c2", jmeno: "Beta Lab", kontakt: "beta@lab.test", mesto: "Brno" },
    { id: "c3", jmeno: "Gamma Inc", kontakt: "hi@gamma.test", mesto: "Ostrava" },
    { id: "c4", jmeno: "Deleted Co", smazano: true },
  ];
  const jobs = [
    { id: "j1", klient: "c1", faze: 4, cena: 50000 },
    { id: "j2", klient: "c2", faze: 6, cena: 30000 },
  ];
  const invoices = [
    { id: "i1", klient: "c1", zakazka: "j1", castka: 25000, stav: "unpaid" },
    { id: "i2", klient: "c2", zakazka: "j2", castka: 30000, stav: "paid", zaplaceno: "2026-05-01" },
  ];
  const payments = [];

  const enriched = enrichClientsWithHealth(clients, jobs, invoices, payments);
  assert.equal(enriched.length, 3);

  const counts = countClientFilters(enriched);
  assert.deepEqual(counts, {
    all: 3,
    active: 1,
    balance: 1,
    completed: 1,
  });

  assert.deepEqual(
    filterClients(enriched, "active", "").map((r) => r.client.id),
    ["c1"]
  );
  assert.deepEqual(
    filterClients(enriched, "balance", "").map((r) => r.client.id),
    ["c1"]
  );
  assert.deepEqual(
    filterClients(enriched, "completed", "").map((r) => r.client.id),
    ["c2"]
  );
  assert.deepEqual(
    filterClients(enriched, "all", "brno").map((r) => r.client.id),
    ["c2"]
  );
  assert.equal(enriched[0].financials.unpaidTotal, 25000);
  assert.equal(enriched[1].financials.paidTotal, 30000);
});

test("jobAutoAdvancePatch advances job to Paid only when all linked invoices are paid", () => {
  const job = { id: "j1", faze: 5 };

  /* Vsechny faktury zakazky zaplacene - posune do faze 6 (Paid). */
  const allPaid = [
    { id: "i1", zakazka: "j1", stav: "paid" },
    { id: "i2", data: { zakazka: "j1" }, zaplaceno: "2026-11-30" },
  ];
  assert.deepEqual(jobAutoAdvancePatch(job, allPaid), { faze: 6 });

  /* Jedna nezaplacena faktura blokuje posun. */
  const oneUnpaid = [...allPaid, { id: "i3", zakazka: "j1", stav: "unpaid" }];
  assert.equal(jobAutoAdvancePatch(job, oneUnpaid), null);
  const noStatus = [...allPaid, { id: "i4", zakazka: "j1" }];
  assert.equal(jobAutoAdvancePatch(job, noStatus), null);

  /* Zakazka uz v Paid (6) nebo Care (7) se neposouva. */
  assert.equal(jobAutoAdvancePatch({ id: "j1", faze: 6 }, allPaid), null);
  assert.equal(jobAutoAdvancePatch({ id: "j1", faze: 7 }, allPaid), null);

  /* Zadna faktura napojena na zakazku - nic. */
  assert.equal(
    jobAutoAdvancePatch(job, [{ id: "i9", zakazka: "j2", stav: "paid" }]),
    null
  );
  assert.equal(jobAutoAdvancePatch(job, []), null);

  /* Chybejici job nebo id - nic. */
  assert.equal(jobAutoAdvancePatch(null, allPaid), null);
  assert.equal(jobAutoAdvancePatch({ faze: 3 }, allPaid), null);

  /* Faktury jinych zakazek neovlivni vysledek. */
  const mixed = [
    ...allPaid,
    { id: "i5", zakazka: "j2", stav: "unpaid" },
  ];
  assert.deepEqual(jobAutoAdvancePatch(job, mixed), { faze: 6 });

  /* Vlna 43 regression: ZAPLNENA ZALOHA sama o sobe NESMI posunout zakazku
     do Paid - zaloha znamena zahajeni prace, ne dokonceni. Jinak zakazka
     skoci do Paid jeste pred zahajenim. */
  const depositOnly = [
    { id: "i6", zakazka: "j1", stav: "paid", data: { deposit: true } },
  ];
  assert.equal(
    jobAutoAdvancePatch(job, depositOnly),
    null,
    "zaplacena zaloha nesmi posunout zakazku do Paid"
  );

  /* Zaloha + finalni faktura obe zaplacene - posun povolen (finalni existuje). */
  const depositPlusFinal = [
    ...depositOnly,
    { id: "i7", zakazka: "j1", stav: "paid" },
  ];
  assert.deepEqual(jobAutoAdvancePatch(job, depositPlusFinal), { faze: 6 });

  /* Zaloha zaplacena, finalni jeste ne - zadny posun. */
  const depositPaidFinalUnpaid = [
    ...depositOnly,
    { id: "i8", zakazka: "j1", stav: "sent" },
  ];
  assert.equal(jobAutoAdvancePatch(job, depositPaidFinalUnpaid), null);
});

test("wipLimitStatus reports ok under limit, at-limit at exactly the limit, over-limit with violation", () => {
  /* Faze 4 = In build s limitem 3. Smazane zakazky se nepocitaji. */
  const base = [
    { id: "a", faze: 4 },
    { id: "b", faze: 4 },
    { id: "deleted", faze: 4, smazano: true },
  ];
  const limits = { 3: 3, 4: 3, 5: 2 };

  /* Under limit: 2 zakazky ve fazi 4, limit 3 -> ok. */
  const under = wipLimitStatus(base, JOB_PHASES, limits);
  assert.deepEqual(under[4], { count: 2, limit: 3, status: "ok" });
  assert.deepEqual(under.violations, []);

  /* Exactly at limit: 3 zakazky, limit 3 -> at-limit, ne violation. */
  const atLimitJobs = [...base, { id: "c", faze: 4 }];
  const atLimit = wipLimitStatus(atLimitJobs, JOB_PHASES, limits);
  assert.deepEqual(atLimit[4], { count: 3, limit: 3, status: "at-limit" });
  assert.deepEqual(atLimit.violations, []);

  /* Over limit: 4 zakazky -> over-limit a faze 4 ve violations. */
  const overJobs = [...atLimitJobs, { id: "d", faze: 4 }];
  const over = wipLimitStatus(overJobs, JOB_PHASES, limits);
  assert.deepEqual(over[4], { count: 4, limit: 3, status: "over-limit" });
  assert.deepEqual(over.violations, [4]);

  /* Faze bez limitu hlasi limit null a status ok. */
  assert.deepEqual(over[0], { count: 0, limit: null, status: "ok" });

  /* Nevalidni vstupy nezpanikari. */
  const empty = wipLimitStatus(null, null, null);
  assert.equal(empty[4].count, 0);
  assert.deepEqual(empty.violations, []);
});

test("wipLimitStatusByColumn aggregates phase limits into kanban columns", () => {
  const jobs = [
    { id: "a", faze: 0 },
    { id: "b", faze: 1 },
    { id: "c", faze: 4 },
    { id: "d", faze: 4 },
    { id: "e", faze: 4 },
    { id: "f", faze: 4 },
  ];
  const columns = wipLimitStatusByColumn(jobs, { 0: 2, 1: 2, 4: 3 });
  const discovery = columns.find((c) => c.id === "discovery");
  const building = columns.find((c) => c.id === "building");
  const paid = columns.find((c) => c.id === "paid");

  /* Discovery: faze 0+1, limit 2+2=4, count 2 -> ok. */
  assert.deepEqual(discovery, { id: "discovery", title: "Discovery", count: 2, limit: 4, status: "ok" });

  /* Building: jen faze 4, limit 3, count 4 -> over-limit. */
  assert.equal(building.count, 4);
  assert.equal(building.limit, 3);
  assert.equal(building.status, "over-limit");

  /* Paid bez limitu -> limit null, status ok. */
  assert.equal(paid.limit, null);
  assert.equal(paid.status, "ok");
});


test("deposit-only zaplacena zaloha neposouva zakazku do Paid", () => {
  const job = { id: "j1", faze: 2 };
  const deposit = { id: "i1", zakazka: "j1", stav: "paid", zaplaceno: "2026-12-01", data: { deposit: true } };
  assert.equal(jobAutoAdvancePatch(job, [deposit]), null);
});

test("zaloha + finalni faktura zaplacene posunou zakazku do Paid", () => {
  const job = { id: "j1", faze: 3 };
  const deposit = { id: "i1", zakazka: "j1", stav: "paid", zaplaceno: "2026-11-01", data: { deposit: true } };
  const final = { id: "i2", zakazka: "j1", stav: "paid", zaplaceno: "2026-12-01", data: {} };
  assert.deepEqual(jobAutoAdvancePatch(job, [deposit, final]), { faze: 6 });
});

test("neznacena bezna faktura zaplacena posune zakazku do Paid", () => {
  const job = { id: "j1", faze: 1 };
  const inv = { id: "i1", zakazka: "j1", stav: "paid", zaplaceno: "2026-12-01", data: {} };
  assert.deepEqual(jobAutoAdvancePatch(job, [inv]), { faze: 6 });
});
