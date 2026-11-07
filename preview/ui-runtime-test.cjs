"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const vm = require("node:vm");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");

test("runtime exposes Home data from Papayai owners without inventing external values", async () => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  const today = new Date(2026, 9, 10, 12);
  const toDay = value => {
    const d = value instanceof Date ? value : new Date(value + "T12:00:00");
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  };
  const income = [{ nazev: "October", popisek: "Oct", mesic: new Date(2026, 9, 1), castka: 10000 }];
  const forecast = [{ nazev: "October", popisek: "Oct", mesic: new Date(2026, 9, 1), zustatek: 10000, prijem: 10000, jiste: 10000, vazene: 0 }];
  const data = {
    db: { sliby: [{ splneno: false }, { splneno: true }], nabidky: [{ stav: "odeslaná" }, { stav: "přijatá" }] },
    usazeno: () => true,
    penize: () => ({ zaplaceno: 10000, fakturovano: 0, ceka: 0, poSplatnosti: 0, nefakturovano: 0, rezerva: 0, naklady: 0 }),
    vyhled: () => ({ maZustatek: true, runwayTydnu: 5, mesice: forecast }),
    predpoved: () => forecast.map(month => ({ ...month, prijem: month.jiste, jiste: month.jiste, vazene: month.vazene })),
    zive: () => [{ id: "job" }],
    nezarazene: () => [{ id: "note" }],
    dnesObvolat: () => [{ id: "call" }],
    radarStav: () => ({ pocet: 2, prijatych: 1, kdy: "2026-10-09" }),
    rok: () => income,
    udalostiVse: () => [
      { den: "2026-10-11", nadpis: "Near event", kam: "zakazka" },
      { den: "2026-10-13", nadpis: "Unknown target", kam: "unknown" },
      { den: "2026-10-16", nadpis: "Last day", kam: "zakazka" },
      { den: "2026-10-17", nadpis: "Outside strip", kam: "unknown" },
      { den: "2026-10-18", nadpis: "Outside week", kam: "unknown" }
    ],
    dnes: () => today,
    den: toDay,
    datum: value => "date " + value,
    datumKratce: value => "short " + value,
    cislo: value => String(value),
    kusy: (count, word) => count + " " + word,
    dnu: value => value + " days",
    DNY: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    MESICE_1: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    MESICE_3: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
  };
  const Etalon = {
    data,
    ucet: { mam: () => false, kdo: () => ({ mail: "", uid: "", kdy: "" }) },
    sklad: { stav: () => ({ vazany: false, fronta: 0, kdy: "", bezi: false }) }
  };

  const snapshot = vytvorRuntime(Etalon).cti();
  assert.ok(snapshot.overview, "Home view data must be part of the runtime snapshot");
  assert.equal(snapshot.overview.paidCash, 10000);
  assert.equal(snapshot.overview.cash.periodLabel, "October 2026");
  assert.deepEqual(snapshot.overview.cash.metrics.map(({ key, valueText }) => [key, valueText]), [
    ["paid", "10000"],
    ["invoiced", "0"],
    ["awaiting", "0"],
    ["overdue", "0"],
    ["unbilled", "0"],
    ["reserve", "0"],
    ["expenses", "0"]
  ]);
  assert.deepEqual(snapshot.overview.cash.income.map(({ label, amountText }) => [label, amountText]), [["October 2026", "10000"]]);
  assert.deepEqual(snapshot.overview.cash.forecast.map(({ label, balanceText }) => [label, balanceText]), [["October 2026", "10000"]]);
  assert.deepEqual(snapshot.overview.cash.runway, { value: "5", label: "weeks of runway" });
  assert.equal(snapshot.overview.cash.hasBalance, true);
  assert.equal(snapshot.overview.cash.yearlyIncomeTotalText, "10000");
  assert.deepEqual(snapshot.overview.cash.yearlyIncome.map(({ label, amountText }) => [label, amountText]), [["October 2026", "10000"]]);
  assert.deepEqual(snapshot.overview.cash.forecastIncome.map(({ label, committedText, weightedText }) => [label, committedText, weightedText]), [["October 2026", "10000", "0"]]);
  assert.equal(snapshot.overview.jobsInProgress, 1);
  assert.equal(snapshot.overview.runway.value, "5");
  assert.equal(snapshot.overview.inbox, 1);
  assert.equal(snapshot.overview.pending, 2);
  assert.equal(snapshot.overview.callsToday, 1);
  assert.equal(snapshot.overview.radarCount, null, "missing external findings must not be presented as zero");
  assert.equal(snapshot.overview.agenda.days.length, 7);
  assert.deepEqual(snapshot.overview.agenda.days.slice(0, 7).map(day => day.date), [
    "2026-10-10", "2026-10-11", "2026-10-12", "2026-10-13", "2026-10-14", "2026-10-15", "2026-10-16"
  ]);
  assert.equal(snapshot.overview.agenda.days[6].count, 1, "the final displayed day must retain its event count");
  assert.equal(snapshot.overview.agenda.days[0].label, "date 2026-10-10, 0 events");
  assert.equal(snapshot.overview.agenda.days[1].label, "date 2026-10-11, 1 event");
  assert.deepEqual(snapshot.overview.agenda.events.map(event => event.title), ["Near event", "Unknown target", "Last day"]);
  assert.equal(snapshot.overview.agenda.events.some(event => event.title === "Outside strip"), false,
    "events outside the seven displayed days must not appear in the week view");
  assert.equal(snapshot.overview.agenda.events[0].route, "zakazky");
  assert.equal(snapshot.overview.agenda.events[1].route, "kalendar", "unknown event targets must retain the legacy Calendar fallback");
  assert.deepEqual(snapshot.overview.income.map(month => month.amount), [10000]);
  assert.deepEqual(snapshot.overview.forecast.map(month => month.balance), [10000]);
  assert.equal(snapshot.overview.contributions, null, "missing GitHub snapshots must stay unknown");

  const grid = { pocty: [0, 1, 2], od: "2026-10-08", celkem: 3 };
  const feeds = {
    ...Etalon,
    data: { ...data, db: { ...data.db, github: grid } },
    zvenku: {
      nalezy: () => [],
      tym: () => ({ kdy: "2026-10-09", lide: [{}, {}] })
    },
    mrizka: {
      snimek: () => grid,
      prahy: () => [1, 2, 4, 8],
      popisky: () => ["0", "1", "2-3", "4-7", "8+"],
      svg: () => '<svg class="mrizka pevna" role="img" aria-label="Contribution calendar"></svg>',
      serie: () => 2
    }
  };
  const fed = vytvorRuntime(feeds).cti().overview;
  assert.equal(fed.radarCount, 1);
  const emptyRadarData = { ...data, radarStav: () => ({ pocet: 0, prijatych: 0, kdy: "" }) };
  const emptyRadar = vytvorRuntime({
    ...Etalon,
    data: emptyRadarData,
    zvenku: { nalezy: () => [], tym: () => ({}) }
  }).cti().overview;
  assert.equal(emptyRadar.radarCount, 0, "an available findings API with no last finding must show its known empty count");
  assert.equal(Object.hasOwn(fed, "team"), false, "personal Home must not expose a team summary");
  assert.equal(fed.contributions.total, 3);
  assert.equal(fed.contributions.days, 3);
  assert.deepEqual(fed.contributions.thresholds, [1, 2, 4, 8]);
  assert.deepEqual(fed.contributions.labels, ["0", "1", "2-3", "4-7", "8+"],
    "the shared grid module must own contribution-level labels");
  assert.match(fed.contributions.svg, /^<svg class="mrizka pevna"/);
  assert.equal(fed.contributions.streak, 2);
  const emptyForecast = vytvorRuntime({
    ...Etalon,
    data: { ...data, vyhled: () => ({ maZustatek: true, runwayTydnu: 5, mesice: [] }), predpoved: () => [] }
  }).cti().overview;
  assert.deepEqual(emptyForecast.forecast, [], "an empty balance series remains distinct from a missing balance");
  assert.deepEqual(emptyForecast.cash.forecastIncome, [], "an available but empty income forecast must remain empty");
  const allZeroForecast = vytvorRuntime({
    ...Etalon,
    data: { ...data, predpoved: () => forecast.map(month => ({ ...month, prijem: 0, jiste: 0, vazene: 0 })) }
  }).cti().overview;
  assert.deepEqual(allZeroForecast.cash.forecastIncome, [], "an all-zero forecast retains the legacy empty state");
  const forecastUnavailable = vytvorRuntime({
    ...Etalon,
    data: Object.fromEntries(Object.entries(data).filter(([key]) => key !== "predpoved"))
  }).cti().overview;
  assert.equal(forecastUnavailable.cash.forecastIncome, null, "a missing projection owner stays unavailable");

  const unknownBalance = vytvorRuntime({
    ...Etalon,
    data: { ...data, vyhled: () => ({ maZustatek: false, runwayTydnu: null, mesice: [] }), predpoved: () => forecast.map(month => ({ nazev: month.nazev, mesic: month.mesic, jiste: month.jiste, vazene: month.vazene, castka: month.prijem })) }
  }).cti().overview;
  assert.equal(unknownBalance.cash.hasBalance, false);
  assert.equal(unknownBalance.cash.forecast.length, 0, "unknown balance must not create a synthetic balance series");
  assert.deepEqual(unknownBalance.cash.forecastIncome.map(({ committed, weighted }) => [committed, weighted]), [[10000, 0]],
    "known income projections remain visible when account balance is unknown");
});

test("runtime exposes Jobs rows and paid archive through existing data owners", async () => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  const today = new Date(2026, 9, 10, 12);
  const allJobs = [
    { id: "job-mine", cislo: "001", nazev: "My active work", klient: "client-1", faze: 2, cena: 12000, termin: "2026-10-12", kdo: "owner-1", odhad: 8000, dalsiKrok: "Send draft" },
    { id: "job-other", cislo: "002", nazev: "Other active work", klient: "client-1", faze: 3, cena: 24000, termin: "2026-10-18", kdo: "owner-2" },
    { id: "job-care", cislo: "003", nazev: "Care work", klient: "client-1", faze: 7, cena: 0, termin: "", kdo: "owner-1" },
    { id: "job-paid", cislo: "004", nazev: "Paid work", klient: "client-1", faze: 6, cena: 5000, termin: "", kdo: "owner-2" },
    { id: "job-unassigned", cislo: "005", nazev: "Unassigned work", klient: "client-1", faze: 1, cena: 0, termin: "", kdo: "" }
  ];
  let ownerFilter = "ja";
  let zmenCalls = 0;
  const data = {
    db: { zakazky: allJobs, sliby: [], nabidky: [] },
    zmen: fn => { zmenCalls++; return fn(data.db); },
    usazeno: () => true,
    penize: () => ({ zaplaceno: 0, fakturovano: 0, ceka: 0, poSplatnosti: 0, nefakturovano: 0, rezerva: 0, naklady: 0 }),
    vyhled: () => ({ maZustatek: false, mesice: [] }),
    rok: () => [],
    zive: () => allJobs.filter(job => job.faze < 6),
    vPeci: () => allJobs.filter(job => job.faze === 7),
    archiv: () => allJobs.filter(job => job.faze === 6).sort((a, b) => b.cislo.localeCompare(a.cislo)),
    zakazka: id => allJobs.find(job => job.id === id) || null,
    filtr: () => ownerFilter,
    nastavFiltr: (_key, value) => { ownerFilter = value === "vsichni" ? "vsichni" : "ja"; return ownerFilter; },
    podleFiltru: (_key, jobs) => ownerFilter === "vsichni" ? jobs : jobs.filter(job => !job.kdo || job.kdo === "owner-1"),
    jsouCizi: jobs => jobs.some(job => job.kdo && job.kdo !== "owner-1"),
    jmenoKlienta: id => id === "client-1" ? "Example client" : "",
    jmenoCloveka: id => id === "owner-1" ? "Me" : id === "owner-2" ? "Other owner" : "",
    lide: () => [{ id: "owner-1" }, { id: "owner-2" }],
    zbyva: date => date ? "tomorrow" : "",
    cislo: value => String(value),
    dnes: () => today,
    den: value => {
      const date = value instanceof Date ? value : new Date(value + "T12:00:00");
      return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
    },
    datum: value => value,
    datumKratce: value => value,
    DNY: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    MESICE_1: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    FAZE: ["inquiry", "call", "proposal", "deposit", "build", "handover", "paid", "care"]
  };
  const Etalon = {
    data,
    ucet: { mam: () => true, kdo: () => ({ mail: "owner@example.test", uid: "owner-1" }) },
    sklad: { stav: () => ({ vazany: false, fronta: 0, kdy: "", bezi: false }) }
  };
  const runtime = vytvorRuntime(Etalon);
  const own = runtime.cti().jobs;
  const detail = runtime.ctiZakazku("job-mine");
  assert.equal(detail.id, "job-mine");
  assert.equal(detail.number, "001");
  assert.equal(detail.title, "My active work");
  assert.equal(detail.phaseLabel, "Proposal");
  assert.equal(detail.client, "Example client");
  assert.equal(detail.owner, "Me");
  assert.equal(detail.deadline, "tomorrow");
  assert.equal(detail.priceText, "12000");
  assert.equal(detail.priceInputText, "12000");
  assert.equal(detail.estimateText, "8000");
  assert.equal(detail.nextStep, "Send draft");
  assert.equal(Object.isFrozen(detail), true);
  assert.equal(runtime.ctiZakazku("job-care").priceText, "", "care work must not imply a charge");
  assert.equal(runtime.ctiZakazku("job-care").priceInputText, "", "an unpriced care job keeps a blank editor");
  assert.equal(runtime.ctiZakazku("job-care").nextStep, "");
  assert.equal(runtime.ctiZakazku("job-paid").phaseLabel, "Paid");
  assert.equal(runtime.ctiZakazku("job-paid").priceText, "5000");
  assert.equal(runtime.ctiZakazku("missing"), null);
  assert.equal(allJobs[0].nazev, "My active work", "detail projection must not mutate business records");
  assert.equal(own.ownerFilter, "ja");
  assert.equal(own.ownerFilterAvailable, true);
  assert.deepEqual(own.rows.map(job => job.id), ["job-mine", "job-unassigned", "job-care"]);
  assert.deepEqual(own.phases.map(phase => [phase.phase, phase.count]), [[1, 1], [2, 1], [7, 1]]);
  assert.equal(own.rows[0].client, "Example client");
  assert.equal(own.rows[0].owner, "Me");
  assert.equal(own.rows[0].deadline, "tomorrow");
  assert.equal(own.rows[0].priceText, "12000");
  assert.equal(own.rows.find(job => job.id === "job-care").priceText, "", "care work must not imply unpaid revenue");
  assert.deepEqual(own.archive.map(job => job.id), ["job-paid"], "the paid archive stays available outside the Mine filter");
  assert.equal(own.archive[0].priceText, "5000");
  assert.equal(allJobs.length, 5, "read-only filtering must not mutate business records");
  runtime.nastavFiltrZakazek("vsichni");
  const everyone = runtime.cti().jobs;
  assert.equal(everyone.ownerFilter, "vsichni");
  assert.deepEqual(everyone.rows.map(job => job.id), ["job-mine", "job-other", "job-unassigned", "job-care"]);
  assert.deepEqual(everyone.phases.map(phase => [phase.phase, phase.count]), [[1, 1], [2, 1], [3, 1], [7, 1]]);

  const writesBeforeEdit = zmenCalls;
  assert.equal(runtime.ulozPoleZakazky("job-mine", "nazev", " Updated work "), true);
  assert.equal(allJobs[0].nazev, "Updated work");
  assert.equal(runtime.ulozPoleZakazky("job-mine", "nazev", "   "), true);
  assert.equal(allJobs[0].nazev, "Updated work", "a blank name must retain the saved name");
  assert.equal(runtime.ulozPoleZakazky("job-mine", "cena", "16,250 CZK"), true);
  assert.equal(allJobs[0].cena, 16250);
  assert.equal(runtime.ulozPoleZakazky("job-mine", "odhad", "40"), true);
  assert.equal(allJobs[0].odhad, 40);
  const invalidAmountWrites = zmenCalls;
  const savedAmounts = { cena: allJobs[0].cena, odhad: allJobs[0].odhad };
  for (const [field, value] of [["cena", "-1"], ["odhad", "-40"]]) {
    assert.equal(runtime.ulozPoleZakazky("job-mine", field, value), false,
      "negative amount edits must be rejected");
    assert.equal(allJobs[0][field], savedAmounts[field],
      "rejected amount edits must preserve the saved value");
    assert.equal(zmenCalls, invalidAmountWrites,
      "rejected amount edits must not enter the mutation queue");
  }
  assert.equal(runtime.ulozPoleZakazky("job-mine", "termin", "2026-10-12"), true);
  assert.equal(allJobs[0].termin, "2026-10-12");
  assert.equal(runtime.ulozPoleZakazky("job-mine", "termin", ""), true);
  assert.equal(allJobs[0].termin, "", "a deadline can be cleared");
  assert.equal(runtime.ulozPoleZakazky("job-mine", "krok", " Send it "), true);
  assert.equal(allJobs[0].dalsiKrok, "Send it");
  assert.equal(runtime.ulozPoleZakazky("missing", "cena", "1"), false);
  assert.equal(runtime.ulozPoleZakazky("job-mine", "faze", "1"), false);
  assert.equal(zmenCalls, writesBeforeEdit + 7, "valid field commits use D.zmen");
  assert.equal(runtime.ctiZakazku("job-mine").priceText, "16250");
  assert.equal(runtime.ctiZakazku("job-mine").estimateText, "40");
  assert.equal(runtime.ctiZakazku("job-mine").deadlineDate, "");
  assert.equal(runtime.ctiZakazku("job-mine").nextStep, "Send it");
});

function createJobsControlFixture(signedIn = true) {
  const phaseNames = ["inquiry", "call", "proposal", "deposit", "build", "handover", "paid", "care"];
  const owners = [{ id: "owner-1" }, { id: "owner-2" }];
  const ownerNames = { "owner-1": "Me", "owner-2": "Other owner" };
  const job = {
    id: "job-1", cislo: "001", nazev: "Fixture job", klient: "client-1",
    faze: 1, cena: 12000, odhad: 8000, termin: "2026-10-12", kdo: "owner-1", dalsiKrok: "Send draft"
  };
  const ownerCalls = [];
  const phaseCalls = [];
  const data = {
    db: { zakazky: [job], klienti: [], sliby: [], nabidky: [] },
    usazeno: () => true,
    penize: () => ({ zaplaceno: 0, fakturovano: 0, ceka: 0, poSplatnosti: 0, nefakturovano: 0, rezerva: 0, naklady: 0 }),
    vyhled: () => ({ maZustatek: false, runwayTydnu: null, mesice: [] }),
    rok: () => [],
    predpoved: () => [],
    dnes: () => new Date(2026, 9, 12),
    MESICE_1: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    MESICE_3: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    den: d => String(d.getDate()),
    datum: d => String(d),
    datumKratce: d => String(d),
    kusy: (n, unit) => `${n} ${unit}`,
    dnu: n => `${n} days`,
    DNY: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    udalostiVse: () => [],
    zive: () => [job],
    vPeci: () => [],
    archiv: () => [],
    podleFiltru: (_kind, rows) => rows,
    filtr: () => "vsichni",
    jsouCizi: () => false,
    jmenoKlienta: id => id === "client-1" ? "Example client" : "",
    jmenoCloveka: id => ownerNames[id] || (id ? String(id) : ""),
    ja: () => "owner-1",
    lide: () => owners,
    zbyva: () => "tomorrow",
    cislo: String,
    FAZE: phaseNames,
    zakazka: id => data.db.zakazky.find(item => item.id === id) || null,
    prirad: (kind, id, ownerId) => {
      ownerCalls.push([kind, id, ownerId]);
      const target = data.db.zakazky.find(item => item.id === id);
      if (kind !== "zakazky" || !target || (ownerId && !owners.some(owner => owner.id === ownerId))) return null;
      target.kdo = ownerId;
      return target;
    },
    posunFazi: (id, delta) => {
      phaseCalls.push([id, delta]);
      const target = data.db.zakazky.find(item => item.id === id);
      if (!target || !Number.isInteger(delta)) return null;
      const next = Math.max(0, Math.min(phaseNames.length - 1, target.faze + delta));
      if (next === target.faze) return null;
      target.faze = next;
      target.historie = [...(target.historie || []), { faze: next }];
      return phaseNames[next];
    }
  };
  const Etalon = {
    data,
    ucet: { mam: () => signedIn, kdo: () => ({ mail: "owner@example.test", uid: "owner-1" }) },
    sklad: { stav: () => ({ vazany: false, fronta: 0, kdy: "", bezi: false }) }
  };
  return { Etalon, data, job, ownerCalls, phaseCalls, owners, phaseNames };
}

test("runtime projects canonical Job owners and all phases", async () => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  const fixture = createJobsControlFixture();
  const runtime = vytvorRuntime(fixture.Etalon);
  const jobs = runtime.cti().jobs;

  assert.equal(jobs.rows[0].ownerId, "owner-1");
  assert.equal(jobs.currentOwnerId, "owner-1");
  assert.equal(runtime.ctiZakazku("job-1").ownerId, "owner-1");
  assert.deepEqual(jobs.ownerOptions, [
    { id: "", label: "Anyone" },
    { id: "owner-1", label: "Me" },
    { id: "owner-2", label: "Other owner" }
  ]);
  assert.deepEqual(jobs.phaseOptions, fixture.phaseNames.map((name, phase) => ({
    phase,
    label: name.charAt(0).toUpperCase() + name.slice(1)
  })));
});

test("runtime assigns a Job owner through the canonical data API", async () => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  const fixture = createJobsControlFixture();
  const runtime = vytvorRuntime(fixture.Etalon);

  assert.equal(runtime.assignJobOwner("job-1", "owner-2"), true);
  assert.deepEqual(fixture.ownerCalls, [["zakazky", "job-1", "owner-2"]]);
  assert.equal(fixture.job.kdo, "owner-2");
  assert.equal(runtime.assignJobOwner("job-1", ""), true);
  assert.equal(fixture.job.kdo, "");
  assert.equal(runtime.assignJobOwner("job-1", "missing-owner"), false);
  assert.equal(runtime.assignJobOwner("missing-job", "owner-1"), false);
  assert.equal(runtime.assignJobOwner("job-1", null), false);
  assert.equal(fixture.ownerCalls.length, 3, "missing jobs and non-string owner IDs are blocked, while D.prirad rejects unknown owners");

  const signedOut = createJobsControlFixture(false);
  assert.equal(vytvorRuntime(signedOut.Etalon).assignJobOwner("job-1", "owner-2"), false);
  assert.equal(signedOut.ownerCalls.length, 0, "signed-out callers must not reach the owner API");
});

test("runtime moves a Job to a validated phase through the canonical data API", async () => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  const fixture = createJobsControlFixture();
  const runtime = vytvorRuntime(fixture.Etalon);

  assert.equal(runtime.moveJobToPhase("job-1", 4), true);
  assert.deepEqual(fixture.phaseCalls, [["job-1", 3]], "runtime passes the phase delta to D.posunFazi");
  assert.equal(fixture.job.faze, 4);
  assert.deepEqual(fixture.job.historie, [{ faze: 4 }], "phase history belongs to the canonical data API");
  assert.equal(runtime.moveJobToPhase("job-1", 4), false, "the current phase is a no-op");
  assert.equal(runtime.moveJobToPhase("job-1", -1), false);
  assert.equal(runtime.moveJobToPhase("job-1", fixture.phaseNames.length), false);
  assert.equal(runtime.moveJobToPhase("job-1", 2.5), false);
  assert.equal(runtime.moveJobToPhase("missing-job", 2), false);
  assert.equal(fixture.phaseCalls.length, 1, "invalid or no-op phase moves must not write");

  const signedOut = createJobsControlFixture(false);
  assert.equal(vytvorRuntime(signedOut.Etalon).moveJobToPhase("job-1", 2), false);
  assert.equal(signedOut.phaseCalls.length, 0, "signed-out callers must not reach the phase API");
});

test("runtime projects Clients using the CRM owner summary", async () => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  const clients = [
    { id: "client-cold", jmeno: "Cold Studio", kontakt: "hello@cold.test", mail: "billing@cold.test", tel: "+420 111", web: "cold.test", mesto: "Brno", stitky: ["design", "care"], odkud: "referral", stav: "klient" },
    { id: "client-tie", jmeno: "Paid Studio", stitky: [], stav: "klient" },
    { id: "client-warm", jmeno: "Warm Bakery", kontakt: "team@warm.test", web: "warm.test", mesto: "Prague", stitky: ["food"], odkud: "web", stav: "lead" },
    { id: "client-lost", jmeno: "Lost Studio", stav: "ztraceny", stitky: [] }
  ];
  const souhrny = {
    strop: 1000,
    podleId: {
      "client-cold": { obrat: 1000, kdy: "2026-10-01" },
      "client-tie": { obrat: 500, kdy: "2026-10-05" },
      "client-warm": { obrat: 250, kdy: "2026-10-09" },
      "client-lost": { obrat: 0, kdy: "" }
    }
  };
  const teploById = {
    "client-cold": { teplo: 0.1, dnu: 81 },
    "client-tie": { teplo: 0.1, dnu: 81 },
    "client-warm": { teplo: 0.9, dnu: 9 },
    "client-lost": { teplo: 0.2, dnu: 45 }
  };
  const data = {
    usazeno: () => true,
    db: {
      klienti: clients,
      zakazky: [
        { id: "job-cold-1", klient: "client-cold" },
        { id: "job-cold-2", klient: "client-cold" },
        { id: "job-warm", klient: "client-warm" }
      ],
      sliby: [], nabidky: [], platby: []
    },
    souhrnyKlientu: () => souhrny,
    teplo: (id, strop, receivedSummary) => {
      assert.equal(strop, 1000);
      assert.equal(receivedSummary, souhrny, "the CRM owner summary must be reused for every client");
      return teploById[id];
    },
    predDny: days => `${days} days ago`,
    datumKratce: date => `short ${date}`,
    cislo: value => `${value} CZK`
  };
  const account = { mam: () => true, kdo: () => ({ mail: "owner@example.test", uid: "owner-1" }) };
  const Etalon = {
    data,
    ucet: account,
    sklad: { stav: () => ({ vazany: false, fronta: 0, kdy: "", bezi: false }) }
  };
  const runtime = vytvorRuntime(Etalon);
  const directory = runtime.cti().clients;
  assert.ok(directory, "Clients must be included in the live React snapshot");
  assert.deepEqual(directory.rows.map(client => client.id), ["client-cold", "client-tie", "client-lost", "client-warm"],
    "client rows must retain legacy warmth then paid-value ordering");
  const cold = directory.rows[0];
  assert.equal(cold.name, "Cold Studio");
  assert.equal(cold.contact, "hello@cold.test");
  assert.equal(cold.email, "billing@cold.test");
  assert.equal(cold.phone, "+420 111");
  assert.equal(cold.web, "cold.test");
  assert.equal(cold.city, "Brno");
  assert.deepEqual(cold.tags, ["design", "care"]);
  assert.equal(cold.source, "referral");
  assert.equal(cold.state, "klient");
  assert.equal(cold.spent, 1000);
  assert.equal(cold.spentText, "1000 CZK");
  assert.equal(cold.jobCount, 2);
  assert.equal(cold.lastContact, "2026-10-01");
  assert.equal(cold.lastContactText, "short 2026-10-01");
  assert.equal(cold.warmth, 0.1);
  assert.equal(cold.warmthText, "81 days ago");
  assert.equal(Object.isFrozen(directory), true);
  assert.equal(Object.isFrozen(directory.rows), true);
  assert.equal(Object.isFrozen(cold), true);
  assert.equal(Object.isFrozen(cold.tags), true);
  assert.equal(clients[0].jmeno, "Cold Studio", "projection must not mutate business records");
});

test("runtime projects Client profile, timeline, and linked jobs through their data owners", async () => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  const client = {
    id: "client-detail",
    jmeno: "Detail Studio",
    kontakt: "Rae Client",
    mail: "rae@detail.test",
    tel: "+420 222",
    web: "detail.test",
    mesto: "Brno",
    stitky: ["design"],
    odkud: "doporučení",
    stav: "klient",
    prvni: "2026-10-01"
  };
  const profile = { osy: ["Revenue", "Jobs"], hodnoty: [75, 50] };
  const timeline = [{ kdy: "2026-10-10", co: "Invoice paid", druh: "platba", kam: "kasa", id: "payment-1", kontakt: true, cas: "09:30" }];
  const contacts = [
    { id: "person-1", klient: client.id, jmeno: "Lee Partner", role: "Finance", mail: "lee@detail.test", tel: "+420 333" },
    { id: "person-other", klient: "other-client", jmeno: "Hidden Person", role: "Director", mail: "hidden@example.test", tel: "" }
  ];
  const job = { id: "job-detail", cislo: "J-14", klient: client.id, nazev: "Brand system", faze: 2, cena: 9000, termin: "", kdo: "owner-1" };
  const otherClientJob = { id: "job-other-client", cislo: "J-15", klient: "other-client", nazev: "Unrelated", faze: 1, cena: 4000, termin: "", kdo: "owner-1" };
  const calls = { client: [], profile: [], timeline: [], rawTimeline: [] };
  const data = {
    usazeno: () => true,
    db: {
      klienti: [client],
      zakazky: [job, otherClientJob],
      sliby: [
        { id: "promise-open", komu: client.id, splneno: false },
        { id: "promise-done", komu: client.id, splneno: true },
        { id: "promise-other", komu: "other-client", splneno: false }
      ],
      nabidky: [
        { id: "proposal-one", klient: client.id, stav: "odeslaná", cena: 3000 },
        { id: "proposal-two", klient: client.id, stav: "odeslaná", cena: 2000 },
        { id: "proposal-accepted", klient: client.id, stav: "přijatá", cena: 9000 }
      ],
      platby: [
        { id: "invoice-overdue", zakazka: job.id, vystaveno: "2026-10-01", splatnost: "2026-10-09", castka: 1200 },
        { id: "invoice-open", zakazka: job.id, vystaveno: "2026-10-10", splatnost: "2026-10-20", castka: 800 },
        { id: "invoice-paid", zakazka: job.id, vystaveno: "2026-10-01", splatnost: "2026-10-09", zaplaceno: "2026-10-10", castka: 5000 },
        { id: "invoice-draft", zakazka: job.id, splatnost: "2026-10-09", castka: 700 },
        { id: "invoice-other", zakazka: otherClientJob.id, vystaveno: "2026-10-01", splatnost: "2026-10-09", castka: 4000 }
      ],
      kontakty: contacts
    },
    dnes: () => new Date(2026, 9, 12),
    zDne: date => new Date(`${date}T00:00:00`),
    FAZE: ["idea", "proposal", "work", "review", "done", "care"],
    klient: id => { calls.client.push(id); return id === client.id ? client : null; },
    profilKlienta: id => { calls.profile.push(id); return id === client.id ? profile : null; },
    osaKlienta: id => { calls.rawTimeline.push(id); return id === client.id ? timeline : []; },
    datumKratce: date => `short ${date}`,
    zive: () => [job, otherClientJob],
    vPeci: () => [],
    archiv: () => [],
    jmenoKlienta: id => id === client.id ? client.jmeno : "",
    jmenoCloveka: id => id === "owner-1" ? "Owner" : "",
    zbyva: () => "No deadline",
    cislo: value => String(value)
  };
  const Etalon = {
    data,
    ucet: { mam: () => true, kdo: () => ({ mail: "owner@example.test", uid: "owner-1" }) },
    sklad: { stav: () => ({ vazany: false, fronta: 0, kdy: "", bezi: false }) },
    slovnik: { odkud: value => value === "doporučení" ? "referral" : value },
    klientiPlus: { historie: id => { calls.timeline.push(id); return id === client.id ? timeline : []; } }
  };
  const runtime = vytvorRuntime(Etalon);
  const detail = runtime.ctiKlienta("client-detail");
  assert.ok(detail, "a known client must have a detail projection");
  assert.equal(detail.id, "client-detail");
  assert.equal(detail.name, "Detail Studio");
  assert.equal(detail.email, "rae@detail.test");
  assert.equal(detail.phone, "+420 222");
  assert.equal(detail.sourceText, "referral", "the existing CRM vocabulary translates stored client origins for the UI");
  assert.deepEqual(detail.profile, { axes: ["Revenue", "Jobs"], values: [75, 50] });
  assert.deepEqual(detail.people, [{
    id: "person-1",
    name: "Lee Partner",
    role: "Finance",
    email: "lee@detail.test",
    phone: "+420 333"
  }], "the People projection must keep only contacts belonging to the selected Client");
  assert.deepEqual(detail.timeline, [{ date: "2026-10-10", dateText: "short 2026-10-10", title: "Invoice paid", type: "platba", route: "kasa", id: "payment-1", isContact: true, time: "09:30" }]);
  assert.deepEqual(detail.jobs, [{
    id: "job-detail",
    number: "J-14",
    title: "Brand system",
    phase: 2,
    phaseLabel: "Work",
    client: "Detail Studio",
    ownerId: "owner-1",
    owner: "Owner",
    deadline: "No deadline",
    deadlineDate: "",
    priceText: "9000",
    priceInputText: "9000",
    estimateText: "",
    nextStep: ""
  }], "detail jobs must use canonical client ownership and exclude other clients");
  assert.deepEqual(detail.openItems, {
    unpaidInvoices: 2,
    overdueInvoices: 1,
    owed: 2000,
    owedText: "2000",
    openPromises: 1,
    outgoingProposals: 2,
    outgoingProposalValue: 5000,
    outgoingProposalValueText: "5000"
  });
  assert.equal(Object.isFrozen(detail), true);
  assert.equal(Object.isFrozen(detail.tags), true);
  assert.equal(Object.isFrozen(detail.profile.axes), true);
  assert.equal(Object.isFrozen(detail.timeline), true);
  assert.equal(Object.isFrozen(detail.jobs), true);
  assert.equal(Object.isFrozen(detail.people), true);
  assert.equal(Object.isFrozen(detail.people[0]), true);
  contacts.length = 0;
  assert.deepEqual(runtime.ctiKlienta("client-detail").people, [], "the canonical empty contacts list must remain an honest empty state");
  assert.equal(Object.isFrozen(detail.jobs[0]), true);
  assert.equal(client.jmeno, "Detail Studio", "detail projection must not mutate the client record");
  assert.equal(runtime.ctiKlienta("missing"), null, "an unknown client must not return invented detail");
  assert.deepEqual(calls.client, ["client-detail", "client-detail", "missing"]);
  assert.deepEqual(calls.profile, ["client-detail", "client-detail"]);
  assert.deepEqual(calls.timeline, ["client-detail", "client-detail"], "detail must use the CRM history projection");
  assert.deepEqual(calls.rawTimeline, [], "detail must not project the unfiltered data timeline directly");
});

test("runtime delegates client creation only for a signed-in account", async () => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  let created = 0;
  let received;
  const data = {
    usazeno: () => true,
    db: { klienti: [], zakazky: [], sliby: [], nabidky: [], platby: [] },
    novyKlient: fields => { created++; received = fields; return "client-created"; }
  };
  const account = { mam: () => true, kdo: () => ({ mail: "owner@example.test", uid: "owner-1" }) };
  const Etalon = {
    data,
    ucet: account,
    sklad: { stav: () => ({ vazany: false, fronta: 0, kdy: "", bezi: false }) }
  };
  const runtime = vytvorRuntime(Etalon);
  assert.equal(runtime.vytvorKlienta({ jmeno: " New Client ", odkud: "ručně" }), "client-created");
  assert.equal(created, 1);
  assert.deepEqual(received, { jmeno: " New Client ", odkud: "ručně" }, "creation must delegate to D.novyKlient");
  const signedOut = vytvorRuntime({
    ...Etalon,
    ucet: { ...account, mam: () => false }
  });
  assert.equal(signedOut.vytvorKlienta({ jmeno: "Blocked" }), null);
  assert.equal(created, 1, "signed-out callers must not reach the client write owner");
});
test("runtime updates known client profile fields through one guarded data write", async () => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  const client = {
    id: "client-1",
    jmeno: "Before",
    kontakt: "old contact",
    mail: "old@example.test",
    tel: "+420 111",
    web: "https://old.example",
    mesto: "Brno",
    stav: "klient",
    stitky: ["keep"]
  };
  const db = { klienti: [client] };
  let writes = 0;
  const data = {
    usazeno: () => true,
    db,
    klient: id => db.klienti.find(item => item.id === id) || null,
    webKlienta: value => value === "invalid" ? "" : value,
    zmen: update => { writes++; return update(db); }
  };
  const Etalon = {
    data,
    ucet: { mam: () => true, kdo: () => ({ mail: "owner@example.test", uid: "owner-1" }) },
    sklad: { stav: () => ({ vazany: false, fronta: 0, kdy: "", bezi: false }) }
  };
  const runtime = vytvorRuntime(Etalon);
  assert.equal(runtime.ulozKlienta("client-1", {
    jmeno: "  Updated  ",
    kontakt: "new contact",
    mail: "new@example.test",
    tel: "+420 222",
    web: "https://new.example",
    mesto: "Praha",
    stitky: ["  Branding  ", "Retainer", "Branding", "", "A".repeat(40)]
  }), true);
  assert.deepEqual(client, {
    id: "client-1",
    jmeno: "Updated",
    kontakt: "new contact",
    mail: "new@example.test",
    tel: "+420 222",
    web: "https://new.example",
    mesto: "Praha",
    stav: "klient",
    stitky: ["Branding", "Retainer", "A".repeat(30)]
  }, "profile edits normalize tags while preserving client identity and status");
  assert.equal(writes, 1, "one complete profile save must use one D.zmen write");
  assert.equal(runtime.ulozKlienta("client-1", { jmeno: " " }), false);
  assert.equal(runtime.ulozKlienta("missing-client", { jmeno: "Updated" }), false);
  assert.equal(runtime.ulozKlienta("client-1", { jmeno: "Updated", web: "invalid" }), false);
  assert.equal(runtime.ulozKlienta("client-1", { jmeno: "A".repeat(61) }), false);
  assert.equal(runtime.ulozKlienta("client-1", { stitky: "Branding" }), false);
  assert.equal(runtime.ulozKlienta("client-1", { stitky: ["Branding", 7] }), false);
  assert.equal(writes, 1, "invalid tag values must not reach D.zmen");
  assert.equal(runtime.ulozKlienta("client-1", { stitky: [] }), true);
  assert.deepEqual(client.stitky, [], "an empty tag list clears tags");
  assert.equal(writes, 2, "invalid values and unknown clients must not reach D.zmen");
  const signedOut = vytvorRuntime({ ...Etalon, ucet: { mam: () => false, kdo: () => ({}) } });
  assert.equal(signedOut.ulozKlienta("client-1", { jmeno: "Blocked" }), false);
  assert.equal(writes, 2, "signed-out callers must not mutate Client data");
});

test("runtime updates Client agreement fields atomically with bounded values", async () => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  const client = { id: "client-agreement", jmeno: "Agreement Studio", sla: "Weekly", hodnoceni: 2 };
  const db = { klienti: [client] };
  let writes = 0;
  const data = {
    usazeno: () => true,
    db,
    klient: id => db.klienti.find(item => item.id === id) || null,
    profilKlienta: () => null,
    zmen: update => { writes++; return update(db); }
  };
  const Etalon = {
    data,
    ucet: { mam: () => true, kdo: () => ({ mail: "owner@example.test", uid: "owner-1" }) },
    sklad: { stav: () => ({ vazany: false, fronta: 0, kdy: "", bezi: false }) },
    klientiPlus: { historie: () => [] }
  };
  const runtime = vytvorRuntime(Etalon);
  assert.equal(runtime.ctiKlienta(client.id).sla, "Weekly");
  assert.equal(runtime.ctiKlienta(client.id).rating, 2);
  assert.equal(runtime.ulozDohoduKlienta(client.id, { sla: "  Within two days  ", hodnoceni: 5 }), true);
  assert.deepEqual({ sla: client.sla, hodnoceni: client.hodnoceni }, { sla: "Within two days", hodnoceni: 5 });
  assert.equal(writes, 1, "one agreement save must update both fields through one canonical write");
  assert.equal(runtime.ulozDohoduKlienta(client.id, { sla: "x".repeat(121), hodnoceni: 3 }), false);
  assert.equal(runtime.ulozDohoduKlienta(client.id, { sla: "valid", hodnoceni: 5.5 }), false);
  assert.equal(runtime.ulozDohoduKlienta(client.id, { sla: "valid", hodnoceni: 6 }), false);
  assert.equal(runtime.ulozDohoduKlienta(client.id, { sla: "valid", hodnoceni: "4" }), false);
  assert.equal(runtime.ulozDohoduKlienta("missing", { sla: "valid", hodnoceni: 3 }), false);
  assert.equal(runtime.ulozDohoduKlienta(client.id, { sla: "valid", hodnoceni: 3, gdpr: true }), false);
  assert.equal(writes, 1, "invalid fields must not reach the canonical writer");
  assert.equal(runtime.ulozDohoduKlienta(client.id, { sla: "", hodnoceni: 0 }), true);
  assert.deepEqual({ sla: client.sla, hodnoceni: client.hodnoceni }, { sla: "", hodnoceni: 0 },
    "an empty SLA and zero rating must represent cleared and unrated values");
  assert.equal(writes, 2);
  const signedOut = vytvorRuntime({ ...Etalon, ucet: { mam: () => false, kdo: () => ({}) } });
  assert.equal(signedOut.ulozDohoduKlienta(client.id, { sla: "Blocked", hodnoceni: 1 }), false);
  assert.equal(writes, 2, "signed-out agreement edits must not write");
});
test("runtime logs typed Client activity notes with bounded follow-up data", async () => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  const client = { id: "client-1", jmeno: "Example client" };
  const activities = [];
  const db = { klienti: [client], aktivity: activities };
  const activityCalls = [];
  let writes = 0;
  const data = {
    db,
    usazeno: () => true,
    klient: id => db.klienti.find(row => row.id === id) || null,
    novaAktivita: fields => {
      activityCalls.push(fields);
      const row = { id: `activity-${activityCalls.length}`, ...fields };
      db.aktivity.push(row);
      return row.id;
    },
    zmen: update => { writes++; return update(db); }
  };
  const Etalon = {
    data,
    ucet: { mam: () => true, kdo: () => ({ mail: "owner@example.test", uid: "owner-1" }) },
    sklad: { stav: () => ({ vazany: false, fronta: 0, kdy: "", bezi: false }) }
  };
  const runtime = vytvorRuntime(Etalon);
  assert.equal(runtime.zapisAktivituKlienta("client-1", "  Reviewed renewal terms  ", {
    type: "call",
    nextStep: "Send updated proposal",
    dueDate: "2026-11-02"
  }), "activity-1");
  assert.deepEqual(activityCalls, [{
    klient: "client-1",
    druh: "hovor",
    text: "Reviewed renewal terms",
    dalsiKrok: "Send updated proposal",
    dalsiKdy: "2026-11-02"
  }]);
  assert.deepEqual(activities, [{
    id: "activity-1",
    klient: "client-1",
    druh: "hovor",
    text: "Reviewed renewal terms",
    dalsiKrok: "Send updated proposal",
    dalsiKdy: "2026-11-02"
  }]);
  assert.equal(writes, 0, "the canonical activity owner handles its own data write");
  for (const [type, expectedKind] of [["note", "poznamka"], ["meeting", "schuzka"], ["email", "mail"]]) {
    const expectedId = `activity-${activityCalls.length + 1}`;
    assert.equal(runtime.zapisAktivituKlienta("client-1", "Other activity", { type }), expectedId);
    assert.equal(activityCalls.at(-1).druh, expectedKind);
  }
  assert.equal(runtime.zapisAktivituKlienta("client-1", "  "), null);
  assert.equal(runtime.zapisAktivituKlienta("missing-client", "Note"), null);
  assert.equal(runtime.zapisAktivituKlienta("client-1", "x".repeat(501)), null);
  assert.equal(runtime.zapisAktivituKlienta("client-1", "Note", { type: "unknown" }), null);
  assert.equal(runtime.zapisAktivituKlienta("client-1", "Note", { nextStep: "x".repeat(121) }), null);
  assert.equal(runtime.zapisAktivituKlienta("client-1", "Note", { dueDate: "2026-99-01" }), null);
  assert.equal(runtime.zapisAktivituKlienta("client-1", "Note", { unexpected: true }), null);
  assert.equal(activityCalls.length, 4, "invalid activity fields must not reach the activity owner");
  const signedOut = vytvorRuntime({ ...Etalon, ucet: { mam: () => false, kdo: () => ({}) } });
  assert.equal(signedOut.zapisAktivituKlienta("client-1", "Blocked"), null);
  assert.equal(activityCalls.length, 4, "signed-out callers must not create Client activity");
});


test("runtime creates a Client contact only for signed-in users and an existing client", async () => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  const clients = [{ id: "client-1", jmeno: "Example client" }];
  const created = [];
  const data = {
    usazeno: () => true,
    db: { klienti: clients, kontakty: [] },
    klient: id => clients.find(client => client.id === id) || null,
    novyKontakt: fields => {
      const row = { id: `person-${created.length + 1}`, ...fields };
      created.push(row);
      return row.id;
    }
  };
  const Etalon = {
    data,
    ucet: { mam: () => true, kdo: () => ({ mail: "owner@example.test", uid: "owner-1" }) },
    sklad: { stav: () => ({ vazany: false, fronta: 0, kdy: "", bezi: false }) }
  };
  const runtime = vytvorRuntime(Etalon);

  assert.equal(runtime.vytvorKontaktKlienta("client-1", {
    jmeno: "  Lee Partner  ", role: " Finance ", mail: " lee@example.test ", tel: " +420 333 "
  }), "person-1");
  assert.deepEqual(created, [{
    id: "person-1",
    klient: "client-1",
    jmeno: "Lee Partner",
    role: "Finance",
    mail: "lee@example.test",
    tel: "+420 333"
  }]);
  assert.equal(runtime.vytvorKontaktKlienta("missing", { jmeno: "Not linked" }), null);
  assert.equal(runtime.vytvorKontaktKlienta("client-1", { jmeno: " ".repeat(2) }), null);
  assert.equal(runtime.vytvorKontaktKlienta("client-1", { jmeno: "x".repeat(81) }), null);
  assert.equal(created.length, 1, "invalid contacts must not reach the canonical data owner");
  const signedOut = vytvorRuntime({ ...Etalon, ucet: { mam: () => false, kdo: () => ({}) } });
  assert.equal(signedOut.vytvorKontaktKlienta("client-1", { jmeno: "Blocked" }), null);
  assert.equal(created.length, 1, "signed-out callers must not create Client contacts");
});

test("runtime updates only the selected Client contact through the signed-in data owner", async () => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  const clients = [{ id: "client-1" }, { id: "client-2" }];
  const contacts = [
    { id: "person-1", klient: "client-1", jmeno: "Lee", role: "Finance", mail: "old@example.test", tel: "111" },
    { id: "person-2", klient: "client-2", jmeno: "Jo", role: "Owner", mail: "jo@example.test", tel: "222" }
  ];
  let writes = 0;
  const data = {
    usazeno: () => true,
    db: { klienti: clients, kontakty: contacts },
    klient: id => clients.find(client => client.id === id) || null,
    ulozKontakt: (id, klientId, fields) => {
      const contact = contacts.find(person => person.id === id && person.klient === klientId);
      if (!contact) return false;
      Object.assign(contact, fields);
      writes++;
      return true;
    }
  };
  const Etalon = {
    data,
    ucet: { mam: () => true, kdo: () => ({ mail: "owner@example.test", uid: "owner-1" }) },
    sklad: { stav: () => ({ vazany: false, fronta: 0, kdy: "", bezi: false }) }
  };
  const runtime = vytvorRuntime(Etalon);
  assert.equal(runtime.ulozKontaktKlienta("client-1", "person-1", {
    jmeno: "  Lee Partner  ", role: " Controller ", mail: " lee.partner@example.test ", tel: " +420 333 "
  }), true);
  assert.deepEqual(contacts, [
    { id: "person-1", klient: "client-1", jmeno: "Lee Partner", role: "Controller", mail: "lee.partner@example.test", tel: "+420 333" },
    { id: "person-2", klient: "client-2", jmeno: "Jo", role: "Owner", mail: "jo@example.test", tel: "222" }
  ], "editing a Client contact must preserve its id and owner and leave other contacts untouched");
  assert.equal(runtime.ulozKontaktKlienta("client-2", "person-1", { jmeno: "Wrong Client" }), false);
  assert.equal(runtime.ulozKontaktKlienta("client-1", "missing", { jmeno: "Missing" }), false);
  assert.equal(runtime.ulozKontaktKlienta("client-1", "person-1", { jmeno: " " }), false);
  assert.equal(runtime.ulozKontaktKlienta("client-1", "person-1", { unexpected: "field" }), false);
  assert.equal(runtime.ulozKontaktKlienta("client-1", "person-1", { jmeno: "Partial update" }), false);
  assert.equal(writes, 1, "invalid or mismatched contact updates must not reach the data owner");
  const signedOut = vytvorRuntime({ ...Etalon, ucet: { mam: () => false, kdo: () => ({}) } });
  assert.equal(signedOut.ulozKontaktKlienta("client-1", "person-1", { jmeno: "Blocked" }), false);
  assert.equal(writes, 1, "signed-out callers must not change Client contacts");
});

test("runtime removes only the selected Client contact through the signed-in data owner", async () => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  const clients = [{ id: "client-1" }, { id: "client-2" }];
  const contacts = [
    { id: "person-1", klient: "client-1", jmeno: "Lee" },
    { id: "person-2", klient: "client-2", jmeno: "Jo" }
  ];
  const removals = [];
  const data = {
    usazeno: () => true,
    db: { klienti: clients, kontakty: contacts },
    klient: id => clients.find(client => client.id === id) || null,
    smazKontakt: (id, klientId) => {
      const index = contacts.findIndex(person => person.id === id && person.klient === klientId);
      if (index < 0) return false;
      contacts.splice(index, 1);
      removals.push({ id, klientId });
      return true;
    }
  };
  const Etalon = {
    data,
    ucet: { mam: () => true, kdo: () => ({ mail: "owner@example.test", uid: "owner-1" }) },
    sklad: { stav: () => ({ vazany: false, fronta: 0, kdy: "", bezi: false }) }
  };
  const runtime = vytvorRuntime(Etalon);
  assert.equal(runtime.smazKontaktKlienta("client-1", "person-1"), true);
  assert.deepEqual(contacts, [{ id: "person-2", klient: "client-2", jmeno: "Jo" }],
    "removing a contact must leave other clients' contact records unchanged");
  assert.deepEqual(removals, [{ id: "person-1", klientId: "client-1" }]);
  assert.equal(runtime.smazKontaktKlienta("client-2", "person-1"), false);
  assert.equal(runtime.smazKontaktKlienta("missing", "person-2"), false);
  assert.equal(runtime.smazKontaktKlienta("client-2", "missing"), false);
  const signedOut = vytvorRuntime({ ...Etalon, ucet: { mam: () => false, kdo: () => ({}) } });
  assert.equal(signedOut.smazKontaktKlienta("client-2", "person-2"), false);
  assert.deepEqual(contacts, [{ id: "person-2", klient: "client-2", jmeno: "Jo" }],
    "mismatched and signed-out removal attempts must not reach the data owner");
});


test("runtime creates a job only for signed-in users and an existing client", async () => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  const clients = [{ id: "client-1", jmeno: "Example client" }];
  const ownerAssignments = [];
  let createCalls = 0;
  let received;
  const data = {
    usazeno: () => true,
    db: { klienti: clients, zakazky: [], sliby: [], nabidky: [], platby: [] },
    klient: id => clients.find(client => client.id === id) || null,
    ja: () => "owner-1",
    lide: () => [{ id: "owner-1" }, { id: "owner-2" }],
    prirad: (kind, id, ownerId) => { ownerAssignments.push([kind, id, ownerId]); return { id, kdo: ownerId }; },
    novaZakazka: fields => { createCalls++; received = fields; return "job-created"; }
  };
  const account = { mam: () => true, kdo: () => ({ mail: "owner@example.test", uid: "owner-1" }) };
  const Etalon = {
    data,
    ucet: account,
    sklad: { stav: () => ({ vazany: false, fronta: 0, kdy: "", bezi: false }) }
  };
  const fields = {
    klient: "client-1",
    nazev: "New job",
    typ: "Web",
    cena: 10000,
    odhad: 0,
    termin: "",
    dalsiKrok: "Next step"
  };
  const runtime = vytvorRuntime(Etalon);
  assert.equal(runtime.vytvorZakazku(fields), "job-created");
  assert.deepEqual(received, fields, "job creation must delegate to D.novaZakazka");
  assert.equal(createCalls, 1);
  assert.equal(runtime.vytvorZakazku({ ...fields, kdo: "owner-2" }), "job-created");
  assert.deepEqual(ownerAssignments, [["zakazky", "job-created", "owner-2"]],
    "a non-current prefilled owner must use D.prirad after canonical creation");
  assert.equal(createCalls, 2);
  assert.equal(runtime.vytvorZakazku({ ...fields, kdo: "missing-owner" }), null);
  assert.equal(createCalls, 2, "unknown owners must not create a job");
  assert.equal(runtime.vytvorZakazku({ ...fields, klient: "missing-client" }), null);
  assert.equal(createCalls, 2, "unknown clients must not reach the write owner");

  const signedOut = vytvorRuntime({ ...Etalon, ucet: { ...account, mam: () => false } });
  assert.equal(signedOut.vytvorZakazku(fields), null);
  assert.equal(createCalls, 2, "signed-out callers must not reach the job write owner");
});

test("runtime projects Promises and Capture separately and guards their canonical writes", async () => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  const today = new Date(2026, 9, 10, 12);
  const date = offset => {
    const value = new Date(today);
    value.setDate(value.getDate() + offset);
    return value.getFullYear() + "-" + String(value.getMonth() + 1).padStart(2, "0") + "-" + String(value.getDate()).padStart(2, "0");
  };
  const clients = [
    { id: "client-1", jmeno: "Example client" },
    { id: "client-2", jmeno: "Second client" }
  ];
  const promises = [
    { id: "promise-today", text: "Due today", komu: "client-1", termin: date(0), splneno: false, kdo: "owner-1" },
    { id: "promise-overdue", text: "Overdue promise", komu: "client-2", termin: date(-2), splneno: false, kdo: "owner-1" },
    { id: "promise-week", text: "This week", komu: "client-1", termin: date(5), splneno: false, kdo: "owner-2" },
    { id: "promise-later", text: "Later promise", komu: "client-2", termin: date(12), splneno: false, kdo: "owner-1" },
    { id: "promise-no-date", text: "No deadline", komu: null, termin: "", splneno: false, kdo: "" },
    { id: "promise-done", text: "Completed promise", komu: "client-1", termin: date(-3), splneno: true, kdo: "owner-1" }
  ];
  const jobs = [
    { id: "job-live", klient: "client-1", faze: 3 },
    { id: "job-paid", klient: "client-1", faze: 6 }
  ];
  let ownerFilter = "ja";
  let writes = 0;
  const microphoneCalls = [];
  const captureCalls = [];
  const dataListeners = new Set();
  const data = {
    db: {
      nastaveni: { mikrofon: false },
      sliby: promises, zakazky: jobs, klienti: clients, aktivity: [], nabidky: [], ukoly: [], platby: [],
      zapisy: [
        { id: "capture-old", text: "Old line", prepis: "Older full note", zdroj: "psaní", cas: new Date(2026, 9, 9, 12).getTime(), kdo: "owner-1" },
        { id: "capture-unassigned", text: "No owner", prepis: "Unassigned full note", zdroj: "psaní", cas: new Date(2026, 9, 8, 12).getTime() },
        { id: "capture-new", text: "New line", prepis: "New full note", zdroj: "hlas", cas: new Date(2026, 9, 10, 10).getTime(), kdo: "owner-1" },
        { id: "capture-private", text: "Private line", prepis: "Private capture from another owner", zdroj: "hlas", cas: new Date(2026, 9, 10, 11).getTime(), kdo: "owner-2" }
      ]
    },
    pri: callback => {
      dataListeners.add(callback);
      return () => dataListeners.delete(callback);
    },
    usazeno: () => true,
    filtr: () => ownerFilter,
    nastavFiltr: (_key, value) => { ownerFilter = value === "vsichni" ? "vsichni" : "ja"; return ownerFilter; },
    podleFiltru: (_key, rows) => ownerFilter === "vsichni" ? rows : rows.filter(row => !row.kdo || row.kdo === "owner-1"),
    jsouCizi: rows => rows.some(row => row.kdo && row.kdo !== "owner-1"),
    lide: () => [{ id: "owner-1", jm: "Me" }, { id: "owner-2", jm: "Other owner" }],
    ja: () => "owner-1",
    jmenoCloveka: id => id === "owner-1" ? "Me" : id === "owner-2" ? "Other owner" : "",
    jmenoKlienta: id => clients.find(client => client.id === id)?.jmeno || "",
    klient: id => clients.find(client => client.id === id) || null,
    cislo: value => String(value),
    dnes: () => today,
    den: value => {
      const current = value instanceof Date ? value : new Date(value + "T12:00:00");
      return current.getFullYear() + "-" + String(current.getMonth() + 1).padStart(2, "0") + "-" + String(current.getDate()).padStart(2, "0");
    },
    datumKratce: value => "short " + value,
    posun: (value, days) => new Date(value.getFullYear(), value.getMonth(), value.getDate() + days, 12),
    zDne: value => new Date(value + "T12:00:00"),
    DEN: 86400000,
    zbyva: value => "due " + value,
    dnu: value => value + " days",
    DNY: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    MESICE_1: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    dnesObvolat: () => [
      { klient: "client-1", jmeno: "Example client", duvody: [{ duvod: "promise", proc: "Promise due today", kam: "sliby" }] },
      { klient: "client-2", jmeno: "Second client", duvody: [{ duvod: "activity", proc: "Next step due", kam: "klient" }] }
    ],
    splnSlib: id => { const row = promises.find(item => item.id === id); if (row) row.splneno = !row.splneno; return row || null; },
    prirad: (kind, id, ownerId) => {
      const row = promises.find(item => item.id === id);
      if (kind !== "sliby" || !row || (ownerId && !["owner-1", "owner-2"].includes(ownerId))) return null;
      row.kdo = ownerId;
      return row;
    },
    nastav: (key, value) => {
      if (key !== "mikrofon" || typeof value !== "boolean") return;
      microphoneCalls.push([key, value]);
      data.db.nastaveni[key] = value;
      for (const listener of dataListeners) listener();
    },
    zmen: change => { writes++; return change(data.db); },
    novyZapis: (text, source) => {
      captureCalls.push([text, source]);
      data.db.zapisy.unshift({ id: "capture-created", text, prepis: text, zdroj: source, cas: today.getTime(), zarazeno: false });
      return "capture-created";
    }
  };
  const Etalon = {
    data,
    ucet: {
      mam: () => true,
      kdo: () => ({ mail: "owner@example.test", uid: "owner-1" }),
      priRelaci: () => () => {}
    },
    sklad: { stav: () => ({ vazany: false, fronta: 0, kdy: "", bezi: false }) },
    denik: {
      dnes: () => ({
        radky: [{ klic: "client-2", kos: "proslo" }, { klic: "client-1", kos: "dnes" }],
        kose: { proslo: 1, dnes: 1, tyden: 2, pozdeji: 1 },
        pristi: [{ klient: "client-1", jmeno: "Example client", krok: "Send the update", kdy: date(1), dnu: 1 }]
      })
    }
  };
  const runtime = vytvorRuntime(Etalon);
  const capture = runtime.cti().capture;
  const unsubscribe = runtime.odber(() => {});
  assert.ok(capture, "Capture data must be in the runtime snapshot");
  assert.equal(capture.microphoneEnabled, false, "voice capture must be opt-in by default");
  assert.equal(runtime.nastavMikrofon("enabled"), false, "preference updates must reject non-boolean values");
  assert.deepEqual(microphoneCalls, [], "invalid preference updates must not reach the data owner");
  assert.equal(runtime.nastavMikrofon(true), true, "the runtime must use the canonical device setting owner");
  assert.equal(runtime.cti().capture.microphoneEnabled, true, "the new snapshot must expose the setting immediately");
  assert.deepEqual(microphoneCalls, [["mikrofon", true]]);
  assert.equal(runtime.nastavMikrofon(false), true);
  assert.equal(runtime.cti().capture.microphoneEnabled, false);
  unsubscribe();

  assert.deepEqual(capture.recentNotes.map(note => [note.id, note.text, note.capturedLabel]), [
    ["capture-new", "New full note", "short 2026-10-10"],
    ["capture-old", "Older full note", "short 2026-10-09"],
    ["capture-unassigned", "Unassigned full note", "short 2026-10-08"]
  ], "recent Capture notes must include this owner and unassigned notes but exclude other owners");
  assert.equal(capture.recentNotes.some(note => note.id === "capture-private"), false);
  const own = runtime.cti().promises;
  assert.ok(own, "Promise data must be in the runtime snapshot");
  assert.equal(own.ownerFilter, "mine");
  assert.equal(own.canFilterEveryone, true);
  assert.deepEqual(own.dateOptions.map(option => option.value), [date(0), date(1), date(3), date(7)]);
  assert.deepEqual(own.rows.map(row => row.id), ["promise-no-date", "promise-overdue", "promise-today", "promise-later", "promise-done"]);
  assert.equal(own.rows[0].dueLabel, "No deadline");
  assert.equal(own.rows.find(row => row.id === "promise-overdue").dueDate, date(-2));
  assert.equal(own.rows.find(row => row.id === "promise-overdue").dueTone, "danger");
  assert.equal(own.rows.find(row => row.id === "promise-today").dueTone, "attention");
  assert.equal(own.rows.find(row => row.id === "promise-no-date").ownerLabel, "Nobody");
  assert.equal(own.rows.find(row => row.id === "promise-today").liveJobCount, 1);
  assert.deepEqual(own.metrics.map(({ label, valueText }) => [label, valueText]), [
    ["Overdue", "1"], ["Due today", "1"], ["This week", "0"], ["Completed", "1"]
  ]);
  assert.deepEqual(own.todayQueue.rows.map(row => [row.clientId, row.statusLabel]), [
    ["client-2", "Overdue"], ["client-1", "Today"]
  ], "Due today follows the client queue ordering, not Promise rows");
  assert.deepEqual(own.todayQueue.nextSteps.map(row => [row.clientId, row.stepText]), [["client-1", "Send the update"]]);
  runtime.nastavFiltrSlibu("everyone");
  assert.equal(runtime.cti().promises.ownerFilter, "everyone");
  assert.ok(runtime.cti().promises.rows.some(row => row.id === "promise-week"), "Everyone must show other owners' promises");

  assert.equal(runtime.togglePromise("missing"), false);
  assert.equal(runtime.togglePromise("promise-today"), true);
  assert.equal(promises.find(row => row.id === "promise-today").splneno, true);
  assert.equal(runtime.assignPromiseOwner("promise-today", "owner-2"), true);
  assert.equal(promises.find(row => row.id === "promise-today").kdo, "owner-2");
  assert.equal(runtime.nastavTerminSlibu("promise-overdue", "2026-10-31"), true);
  assert.equal(promises.find(row => row.id === "promise-overdue").termin, "2026-10-31");
  assert.equal(runtime.ctiPromises().rows.find(row => row.id === "promise-overdue").dueDate, "2026-10-31");
  assert.equal(runtime.nastavTerminSlibu("promise-done", date(3)), false, "completed promises cannot be rescheduled");
  assert.equal(runtime.nastavTerminSlibu("promise-overdue", "2026-02-31"), false, "calendar-invalid dates must be rejected");
  assert.equal(writes, 1);
  assert.equal(runtime.assignPromiseOwner("promise-today", "missing-owner"), false);
  assert.equal(runtime.vytvorSlib({ text: "  First line  \nsecond line", dueDate: date(1), clientId: "client-1" }).startsWith("s"), true);
  const created = promises.find(row => row.id !== "promise-today" && row.text === "First line");
  assert.equal(created.termin, date(1));
  assert.equal(created.komu, "client-1");
  assert.equal(created.kdo, "owner-1");
  assert.equal(writes, 2);
  assert.equal(runtime.vytvorSlib({ text: "   ", dueDate: date(1), clientId: null }), null);
  assert.equal(runtime.vytvorSlib({ text: "Text", dueDate: date(2), clientId: null }), null, "only the four required deadline presets are valid");
  assert.equal(runtime.vytvorSlib({ text: "Text", dueDate: date(1), clientId: "missing-client" }), null);
  assert.equal(writes, 2, "invalid promise data must not reach D.zmen");
  assert.equal(runtime.vytvorZapis("  New note  \n second line  "), "capture-created");
  assert.deepEqual(captureCalls, [["New note  \n second line", "psaní"]], "typed capture must preserve full text and use the existing note owner");
  assert.equal(runtime.vytvorZapis("  \n  "), null);
  assert.equal(captureCalls.length, 1, "blank capture must not reach D.novyZapis");
  const writesBeforeSignedOut = writes;

  const signedOut = vytvorRuntime({
    ...Etalon,
    ucet: { mam: () => false, kdo: () => ({ mail: "", uid: "" }) }
  });
  assert.equal(signedOut.togglePromise("promise-today"), false);
  assert.equal(signedOut.assignPromiseOwner("promise-today", "owner-1"), false);
  assert.equal(signedOut.vytvorSlib({ text: "Blocked", dueDate: date(1), clientId: null }), null);
  assert.equal(signedOut.vytvorZapis("Blocked"), null);
  assert.equal(writes, writesBeforeSignedOut, "signed-out callers must not reach promise writes");
  assert.equal(captureCalls.length, 1, "signed-out callers must not reach D.novyZapis");
});

test("runtime projects Proposals with legacy metrics and guarded canonical writes", async () => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  const today = new Date(2026, 9, 10);
  const date = offset => {
    const value = new Date(today);
    value.setDate(value.getDate() + offset);
    return value.getFullYear() + "-" + String(value.getMonth() + 1).padStart(2, "0") + "-" + String(value.getDate()).padStart(2, "0");
  };
  const clients = [{ id: "client-1", jmeno: "Example client" }];
  const proposals = [
    { id: "proposal-silent", klient: "client-1", cena: 20000, stav: "odeslaná", odeslano: date(-7), odpoved: null, duvod: "", polozky: [], kdo: "owner-1" },
    { id: "proposal-draft", klient: "client-1", cena: 30000, stav: "rozepsaná", odeslano: "", odpoved: null, duvod: "", polozky: [], kdo: "owner-1" },
    { id: "proposal-sent-today", klient: "client-1", zakazka: null, cena: 24000, stav: "odeslaná", odeslano: date(0), odpoved: null, duvod: "", polozky: [], kdo: "owner-1" },
    { id: "proposal-sent-decline", klient: "client-1", cena: 25000, stav: "odeslaná", odeslano: date(-3), odpoved: null, duvod: "", polozky: [], kdo: "owner-1" },
    { id: "proposal-accepted", klient: "client-1", cena: 10000, stav: "přijatá", odeslano: date(-10), odpoved: date(-2), duvod: "", polozky: [], kdo: "owner-1" },
    { id: "proposal-declined", klient: "client-1", cena: 5000, stav: "odmítnutá", odeslano: date(-12), odpoved: date(-1), duvod: "too expensive", polozky: [], kdo: "owner-1" }
  ];
  let writes = 0;
  let ownerFilter = "all";
  const data = {
    usazeno: () => true,
    db: { klienti: clients, nabidky: proposals, zakazky: [], sliby: [] },
    zmen: change => { writes++; return change(data.db); },
    dnes: () => today,
    den: value => {
      const current = value instanceof Date ? value : new Date(value + "T12:00:00");
      return current.getFullYear() + "-" + String(current.getMonth() + 1).padStart(2, "0") + "-" + String(current.getDate()).padStart(2, "0");
    },
    zDne: value => new Date(value + "T00:00:00"),
    datumKratce: value => "short " + value,
    dnu: value => value + " days",
    cislo: value => String(value),
    kusy: (count, word) => count === 1 ? "1 " + word : count + " " + (word === "reply" ? "replies" : word + "s"),
    DEN: 86400000,
    klient: id => clients.find(client => client.id === id) || null,
    jmenoKlienta: id => clients.find(client => client.id === id)?.jmeno || "",
    nastavFiltr: (_key, value) => { ownerFilter = value; return value; },
    filtr: () => ownerFilter,
    konverze: () => [{}, {}, { vlastni: false, vaha: 0.4, vzorek: 0 }],
    ja: () => "owner-1"
  };
  const account = { mam: () => true, kdo: () => ({ mail: "owner@example.test", uid: "owner-1" }) };
  const Etalon = {
    data,
    ucet: account,
    sklad: { stav: () => ({ vazany: false, fronta: 0, kdy: "", bezi: false }) }
  };
  const runtime = vytvorRuntime(Etalon);
  const model = runtime.cti().proposals;
  assert.ok(model, "Proposals must be part of the runtime snapshot");
  assert.deepEqual(model.metrics.map(({ label, valueText }) => [label, valueText]), [
    ["Awaiting reply", "69000 Kč"], ["Win rate", "50%"], ["Longest silence", "7 days"]
  ]);
  assert.equal(model.responseBalanceText, "1 / 5", "the sent balance includes accepted and declined proposals, but not drafts");
  assert.deepEqual(model.forecastSample, {
    answered: 2,
    required: 5,
    weightPercent: 40,
    usesOwnWeight: false,
    description: "Borrowed 40 % until five replies, 3 replies to go."
  });
  assert.deepEqual(model.rows.map(row => row.id), [
    "proposal-silent", "proposal-draft", "proposal-sent-decline", "proposal-sent-today", "proposal-accepted", "proposal-declined"
  ]);
  assert.equal(model.rows[0].silenceLabel, "Silent 7 days");
  assert.equal(model.rows[0].silenceTone, "warning");
  assert.equal(model.rows.find(row => row.id === "proposal-draft").statusLabel, "Draft");
  assert.equal(model.rows.find(row => row.id === "proposal-sent-today").sentLabel, "short " + date(0));
  assert.equal(model.rows.find(row => row.id === "proposal-declined").reason, "too expensive");
  assert.equal(model.rows.find(row => row.id === "proposal-accepted").canStartJob, true);
  assert.equal(model.rows.find(row => row.id === "proposal-draft").canStartJob, false);
  assert.equal(model.rows.every(Object.isFrozen), true);
  assert.deepEqual(model.clients, [{ id: "client-1", label: "Example client" }]);
  assert.equal(model.activeFilter, "all");

  runtime.nastavFiltrNabidek("sent");
  assert.equal(runtime.cti().proposals.activeFilter, "sent");
  assert.deepEqual(runtime.cti().proposals.rows.map(row => row.id), [
    "proposal-silent", "proposal-sent-decline", "proposal-sent-today"
  ]);
  assert.equal(runtime.nastavFiltrNabidek("unknown"), null, "unknown filters must not change the view");
  runtime.nastavFiltrNabidek("all");

  const createdId = runtime.vytvorNabidku({ clientId: "client-1", amount: 12345 });
  assert.match(createdId, /^n/);
  const created = proposals.find(proposal => proposal.id === createdId);
  assert.deepEqual({ client: created.klient, job: created.zakazka, price: created.cena, status: created.stav, sent: created.odeslano, response: created.odpoved, reason: created.duvod, items: created.polozky, owner: created.kdo }, {
    client: "client-1", job: null, price: 12345, status: "rozepsaná", sent: "", response: null, reason: "", items: [], owner: "owner-1"
  });
  const templatedId = runtime.vytvorNabidku({ clientId: "client-1", amount: 5000, templateId: "web" });
  const templated = proposals.find(proposal => proposal.id === templatedId);
  assert.deepEqual({
    client: templated.klient,
    price: templated.cena,
    status: templated.stav,
    items: templated.polozky,
    template: templated.sablona,
    followup: templated.followup
  }, {
    client: "client-1",
    price: 5000,
    status: "rozepsaná",
    items: [{ text: "Website including launch and handover", castka: 5000 }],
    template: "web",
    followup: ""
  });
  assert.equal(runtime.nastavStavNabidky("proposal-draft", "sent"), true);
  assert.equal(proposals.find(proposal => proposal.id === "proposal-draft").odeslano, date(0));
  assert.equal(runtime.nastavStavNabidky("proposal-sent-today", "sent"), true,
    "resending resets its sent date and does not send email");
  assert.equal(proposals.find(proposal => proposal.id === "proposal-sent-today").odpoved, null);
  assert.equal(runtime.nastavStavNabidky("proposal-sent-today", "accepted"), true);
  assert.equal(proposals.find(proposal => proposal.id === "proposal-sent-today").odpoved, date(0));
  assert.equal(proposals.find(proposal => proposal.id === "proposal-sent-today").zakazka, null,
    "accepting a proposal must not create a job");
  assert.equal(runtime.odmitniNabidku("proposal-sent-decline", "  TOO HIGH PRICE  \nsecond line"), true);
  assert.equal(proposals.find(proposal => proposal.id === "proposal-sent-decline").duvod, "too high price");
  assert.equal(proposals.find(proposal => proposal.id === "proposal-sent-decline").odpoved, date(0));
  assert.equal(runtime.akcePrijateNabidky("proposal-accepted", "just-looking"), true);
  const writesBeforeJobHandoff = writes;
  assert.deepEqual(runtime.akcePrijateNabidky("proposal-accepted", "start-job"), {
    clientId: "client-1",
    clientName: "Example client",
    sourceText: "the proposal for Example client",
    amount: 10000,
    ownerId: "owner-1",
    proposalId: "proposal-accepted"
  });
  assert.equal(writes, writesBeforeJobHandoff, "opening the job form must not write data");
  assert.deepEqual(data.db.zakazky, [], "opening an accepted proposal must not create a job");
  const linkedProposal = {
    id: "proposal-linked",
    klient: "client-1",
    zakazka: "job-linked",
    cena: 2000,
    stav: "přijatá",
    odeslano: date(-2),
    odpoved: date(-1),
    duvod: "",
    polozky: [],
    kdo: "owner-1"
  };
  proposals.push(linkedProposal);
  data.db.zakazky.push({ id: "job-linked", klient: "client-1", nazev: "Linked job" });
  const linkedRow = runtime.ctiNabidky().rows.find(row => row.id === linkedProposal.id);
  assert.equal(linkedRow.jobId, "job-linked");
  assert.equal(linkedRow.canStartJob, false, "a converted proposal must no longer offer another job creation");
  assert.equal(runtime.akcePrijateNabidky(linkedProposal.id, "start-job"), false);
  assert.deepEqual(runtime.akcePrijateNabidky(linkedProposal.id, "open-job"), {
    jobId: "job-linked"
  });

  const writesBeforeInvalid = writes;
  assert.equal(runtime.vytvorNabidku({ clientId: "missing", amount: 1000 }), null);
  assert.equal(runtime.vytvorNabidku({ clientId: "client-1", amount: 0 }), null);
  assert.equal(runtime.vytvorNabidku({ clientId: "client-1", amount: 1.5 }), null);
  assert.equal(runtime.vytvorNabidku({ clientId: "client-1", amount: 1000, templateId: "unknown" }), null);
  assert.equal(runtime.nastavStavNabidky("proposal-accepted", "sent"), false);
  assert.equal(runtime.nastavStavNabidky("missing", "sent"), false);
  assert.equal(runtime.odmitniNabidku("proposal-accepted", "reason"), false);
  assert.equal(writes, writesBeforeInvalid, "invalid proposals must not enter D.zmen");

  const signedOut = vytvorRuntime({ ...Etalon, ucet: { ...account, mam: () => false } });
  const writesBeforeSignedOut = writes;
  assert.equal(signedOut.vytvorNabidku({ clientId: "client-1", amount: 1000 }), null);
  assert.equal(signedOut.vytvorNabidku({ clientId: "client-1", amount: 1000, templateId: "web" }), null);
  assert.equal(signedOut.nastavStavNabidky("proposal-silent", "accepted"), false);
  assert.equal(signedOut.odmitniNabidku("proposal-silent", "reason"), false);
  assert.equal(writes, writesBeforeSignedOut, "signed-out proposal actions must not reach D.zmen");

  const noClientData = { ...data, db: { ...data.db, klienti: [] } };
  const noClientsModel = vytvorRuntime({ ...Etalon, data: noClientData }).cti().proposals;
  assert.equal(noClientsModel.noClientsText, "Add a client before you log a proposal.");
  assert.deepEqual(noClientsModel.rows.map(row => row.id).sort(), proposals.map(row => row.id).sort(),
    "existing proposal records must remain visible when client records are absent");
});

test("runtime builds a complete DST-safe agenda and links statutory promises once", async () => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  const priorTimezone = process.env.TZ;
  process.env.TZ = "America/New_York";
  try {
    const today = new Date(2026, 2, 7, 12);
    const iso = value => value.getFullYear() + "-" + String(value.getMonth() + 1).padStart(2, "0") + "-" + String(value.getDate()).padStart(2, "0");
    const date = offset => iso(new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset, 12));
    const firstDuty = {
      kdy: date(1), co: "Quarterly filing", koho: "For registered freelancers", dozor: "Tax office",
      prodam: "Prepare the quarterly return", dnu: 1, plati: true, blizi: true, stav: "blíží se"
    };
    const secondDuty = {
      kdy: date(4), co: "Annual filing", koho: "For registered freelancers", dozor: "Tax office",
      prodam: "Submit the annual return", dnu: 4, plati: true, blizi: false, stav: "platí"
    };
    const events = Array.from({ length: 8 }, (_, index) => ({
      id: `event-${index}`,
      den: date(1),
      nadpis: index === 7 ? "Long meeting " + "X".repeat(180) : `Meeting ${index + 1}`,
      pod: "Project review",
      kam: "zakazka",
      druh: "schuzka"
    }));
    const task = { id: "task-due", text: "Send a proposal", deadline: date(-1), priorita: 1, hotovo: false };
    const linkedPromise = {
      id: "promise-duty",
      text: "Offer: Prepare the quarterly return",
      komu: null,
      termin: date(2),
      splneno: false,
      kdo: "owner-1"
    };
    let writes = 0;
    const data = {
      db: { zakazky: [], klienti: [], sliby: [linkedPromise], nabidky: [], ukoly: [task], zapisy: [] },
      usazeno: () => true,
      dnes: () => new Date(today),
      den: value => iso(value instanceof Date ? value : new Date(value + "T12:00:00")),
      zDne: value => new Date(value + "T00:00:00"),
      datumKratce: value => String(value),
      datum: value => String(value),
      dnu: count => `${count} days`,
      zbyva: value => `due ${value}`,
      cislo: value => String(value),
      DNY: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
      MESICE_3: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
      DEN: 86400000,
      udalostiVse: () => events,
      mojeTerminy: () => [],
      terminovnik: () => [firstDuty, secondDuty],
      zmen: change => { writes++; return change(data.db); },
      ja: () => "owner-1"
    };
    const Etalon = {
      data,
      ucet: { mam: () => true, kdo: () => ({ mail: "owner@example.test", uid: "owner-1" }) },
      sklad: { stav: () => ({ vazany: false, fronta: 0, kdy: "", bezi: false }) },
      kalendarPlus: { vse: () => task.hotovo ? [] : [{
        id: task.id, den: task.deadline, nadpis: task.text, pod: "High priority",
        kam: "terminy", druh: "ukol", taskId: task.id
      }] },
      ukoly: {
        seznam: () => task.hotovo ? [] : [task],
        spln: id => {
          if (id !== task.id) return false;
          data.zmen(db => { db.ukoly.find(row => row.id === id).hotovo = !task.hotovo; });
          return true;
        }
      }
    };
    const runtime = vytvorRuntime(Etalon);
    const snapshot = runtime.cti();
    assert.ok(snapshot.calendar && snapshot.deadlines, "planning pages must be present in the runtime snapshot");
    assert.deepEqual(snapshot.calendar.days.map(day => day.date), Array.from({ length: 7 }, (_, index) => date(index)),
      "local date keys must stay consecutive across the spring DST transition");
    assert.equal(snapshot.calendar.events.filter(event => event.id.startsWith("event-")).length, 8,
      "Calendar must not truncate a busy date after five events");
    assert.match(snapshot.calendar.events.find(event => event.id === "event-7").title, /X{180}$/,
      "the full stored event title must reach the responsive agenda");

    const obligation = snapshot.deadlines.obligations.find(item => item.id === firstDuty.kdy);
    assert.equal(obligation.promise.id, linkedPromise.id);
    assert.equal(obligation.promise.dueDate, date(2),
      "a rescheduled promise must stay visible against its statutory obligation");
    assert.equal(snapshot.deadlines.dueGroups.flatMap(group => group.items).some(item => item.id === linkedPromise.id), false,
      "a linked promise must not appear twice in the deadlines register");
    assert.equal(snapshot.deadlines.dueGroups.some(group => group.label === "Overdue" && group.items.some(item => item.taskId === task.id)), true);
    assert.equal(runtime.nastavRozsahTerminu("overdue").range, "overdue");
    assert.deepEqual(runtime.cti().deadlines.dueGroups.map(group => group.label), ["Overdue"]);
    assert.equal(runtime.nastavRozsahTerminu("unsupported"), null);

    assert.equal(runtime.dokonciUkol(task.id), true);
    assert.equal(task.hotovo, true);
    runtime.nastavRozsahTerminu("overdue");
    assert.equal(runtime.cti().deadlines.dueGroups.flatMap(group => group.items).some(item => item.taskId === task.id), false);
    const writesBeforeCreate = writes;
    const createdId = runtime.vytvorSlibZPovinnosti(secondDuty.kdy);
    assert.match(createdId, /^s/);
    assert.equal(data.db.sliby.find(item => item.id === createdId).termin, secondDuty.kdy);
    assert.equal(runtime.vytvorSlibZPovinnosti(secondDuty.kdy), createdId,
      "repeating the obligation action must return the existing promise rather than duplicate it");
    assert.equal(writes, writesBeforeCreate + 1);
  } finally {
    if (priorTimezone === undefined) delete process.env.TZ;
    else process.env.TZ = priorTimezone;
  }
});

test("runtime releases source listeners when its last subscriber leaves", async () => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  const dataListeners = new Set();
  const accountListeners = new Set();
  const syncStatus = { vazany: false, fronta: 0, kdy: "", bezi: false };
  let dataConnects = 0;
  const Etalon = {
    data: {
      db: {},
      usazeno: () => true,
      penize: () => ({ zaplaceno: 0, fakturovano: 0, ceka: 0, poSplatnosti: 0, nefakturovano: 0, rezerva: 0, naklady: 0 }),
      vyhled: () => ({ maZustatek: false, runwayTydnu: null, mesice: [] }),
      rok: () => [],
      predpoved: () => [],
      dnes: () => new Date(2026, 9, 12),
      MESICE_1: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
      MESICE_3: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
      den: d => String(d.getDate()),
      datum: d => String(d),
      datumKratce: d => String(d),
      kusy: (n, unit) => `${n} ${unit}`,
      dnu: n => `${n} days`,
      DNY: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
      udalostiVse: () => [],
      cislo: String,
      zive: () => [],
      pripoj: callback => { dataConnects++; callback(); },
      pri: callback => { dataListeners.add(callback); return () => dataListeners.delete(callback); }
    },
    ucet: {
      mam: () => false,
      kdo: () => ({ mail: "", uid: "", kdy: "" }),
      priRelaci: callback => { accountListeners.add(callback); return () => accountListeners.delete(callback); }
    },
    sklad: { stav: () => ({ ...syncStatus }) }
  };
  const runtime = vytvorRuntime(Etalon);
  let events = 0;
  const stop = runtime.odber(() => { events++; });
  assert.equal(dataListeners.size, 1);
  assert.equal(accountListeners.size, 1);
  syncStatus.fronta = 1;
  await new Promise(resolve => setTimeout(resolve, 2200));
  assert.equal(runtime.cti().synchronizace.fronta, 1, "sync status changes must reach React");
  assert.equal(events, 1);
  stop();
  stop();
  assert.equal(dataListeners.size, 0);
  assert.equal(accountListeners.size, 0);
  await runtime.spust();
  await runtime.spust();
  assert.equal(dataConnects, 1, "startup must connect the data layer once");
  assert.equal(events, 1);
});
test("runtime projects auth recovery safely and refreshes it on account changes", async t => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  const dataListeners = new Set();
  const accountListeners = new Set();
  let recovery = { heslo: true, veta: "" };
  let signedIn = false;
  const privateToken = "private-auth-token";
  const notifyAccountChange = () => {
    for (const listener of accountListeners) listener();
  };
  const Etalon = {
    data: {
      db: {},
      usazeno: () => true,
      penize: () => ({ zaplaceno: 0, fakturovano: 0, ceka: 0, poSplatnosti: 0, nefakturovano: 0, rezerva: 0, naklady: 0 }),
      vyhled: () => ({ maZustatek: false, runwayTydnu: null, mesice: [] }),
      rok: () => [],
      predpoved: () => [],
      dnes: () => new Date(2026, 9, 12),
      MESICE_1: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
      MESICE_3: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
      den: d => String(d.getDate()),
      datum: d => String(d),
      datumKratce: d => String(d),
      kusy: (n, unit) => `${n} ${unit}`,
      dnu: n => `${n} days`,
      DNY: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
      udalostiVse: () => [],
      cislo: String,
      zive: () => [],
      pripoj: callback => callback(),
      pri: callback => { dataListeners.add(callback); return () => dataListeners.delete(callback); }
    },
    ucet: {
      mam: () => signedIn,
      kdo: () => ({ mail: signedIn ? "email" : "", uid: signedIn ? "uid" : "", kdy: "" }),
      prihlas: async () => { signedIn = true; notifyAccountChange(); return true; },
      posliObnovu: async () => true,
      zmenHeslo: async () => { recovery = { heslo: false, veta: "" }; signedIn = true; notifyAccountChange(); return true; },
      zahodOdkaz: () => { recovery = { heslo: false, veta: "" }; notifyAccountChange(); return true; },
      odhlas: async () => { signedIn = false; notifyAccountChange(); return true; },
      zOdkazu: () => recovery,
      token: () => privateToken,
      delkaHesla: () => 8,
      priRelaci: callback => { accountListeners.add(callback); return () => accountListeners.delete(callback); }
    },
    sklad: { stav: () => ({ vazany: false, fronta: 0, kdy: "", bezi: false }) }
  };
  const runtime = vytvorRuntime(Etalon);
  const stop = runtime.odber(() => {});
  t.after(() => stop());

  const needsPassword = runtime.cti();
  assert.deepEqual(needsPassword.ucet.recovery, { required: true, message: "" });
  assert.equal(needsPassword.ucet.prihlasen, false,
    "a reset link must not sign in the account before password change succeeds");

  recovery = { heslo: false, veta: "The reset link expired." };
  for (const listener of accountListeners) listener();
  const expiredLink = runtime.cti();
  assert.deepEqual(expiredLink.ucet.recovery, {
    required: false,
    message: "The reset link expired."
  });
  assert.notEqual(expiredLink, needsPassword, "account changes must publish a refreshed snapshot");

  const containsTokenField = value => {
    if (!value || typeof value !== "object") return false;
    return Object.entries(value).some(([key, nested]) =>
      /^(?:token|accessToken|refreshToken|authToken)$/i.test(key) || containsTokenField(nested));
  };
  for (const snapshot of [needsPassword, expiredLink]) {
    assert.equal(containsTokenField(snapshot), false, "snapshots must never expose auth token fields");
    assert.equal(JSON.stringify(snapshot).includes(privateToken), false,
      "snapshots must never expose the private auth token value");
  }
  recovery = { heslo: true, veta: "" };
  await runtime.auth.changePassword("password");
  assert.equal(runtime.cti().ucet.prihlasen, true,
    "a successful recovery action publishes the authenticated account");
  assert.deepEqual(runtime.cti().ucet.recovery, { required: false, message: "" });
  await runtime.auth.signOut();
  assert.equal(runtime.cti().ucet.prihlasen, false,
    "sign-out clears the runtime account snapshot");
  await runtime.auth.signIn("email", "password");
  assert.equal(runtime.cti().ucet.prihlasen, true,
    "sign-in publishes the canonical account state");
  await runtime.auth.signOut();
  stop();
});

test("Vision UI connects to Papayai data, account, and sync APIs safely", async t => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "papayai-vision-runtime-"));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const output = path.join(temp, "out");
  const build = spawnSync("python3", ["preview/build.py"], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, PAPAYAI_OUT: output, PAPAYAI_UI: "vision" }
  });
  assert.equal(build.status, 0, `${build.stdout}\n${build.stderr}`);
  const html = fs.readFileSync(path.join(output, "index.html"), "utf8");
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const context = await browser.newContext();
  const page = await context.newPage();
  const supabaseRequests = [];
  page.on("request", request => {
    if (/\.supabase\.co\//i.test(request.url())) supabaseRequests.push(request.url());
  });
  await page.setContent(html);
  await page.locator('[data-ui="vision-ready"]').waitFor();

  const runtimePresent = await page.evaluate(() => Boolean(
    window.Etalon?.data && window.Etalon?.ucet && window.Etalon?.sklad &&
    window.PapayaiRuntime
  ));
  assert.equal(runtimePresent, true, "Vision UI must load the existing Papayai runtime");

  const result = await page.evaluate(async () => {
    const E = window.Etalon;
    const runtime = window.PapayaiRuntime;
    await runtime.spust();
    const initial = runtime.cti();
    let runtimeEvents = 0;
    const stopRuntime = runtime.odber(() => { runtimeEvents++; });

    let dataEvents = 0;
    const stopData = E.data.pri(() => { dataEvents++; });
    const dataUnsubscribeAvailable = typeof stopData === "function";
    const priorIntro = Boolean(E.data.db.nastaveni.uvidel);
    E.data.zmen(db => { db.nastaveni.uvidel = !priorIntro; });
    const dataEventsBeforeStop = dataEvents;
    if (dataUnsubscribeAvailable) stopData();
    E.data.zmen(db => { db.nastaveni.uvidel = priorIntro; });
    const dataEventsAfterStop = dataEvents;

    let accountEvents = 0;
    const stopAccount = E.ucet.priRelaci(() => { accountEvents++; });
    const accountUnsubscribeAvailable = typeof stopAccount === "function";
    E.ucet.smaz();
    const accountEventsBeforeStop = accountEvents;
    if (accountUnsubscribeAvailable) stopAccount();
    E.ucet.smaz();
    const accountEventsAfterStop = accountEvents;

    const current = runtime.cti();
    const runtimeEventsBeforeStop = runtimeEvents;
    stopRuntime();
    return {
      ready: initial.pripraveno,
      signedIn: initial.ucet.prihlasen,
      noTokenInSnapshot: !Object.hasOwn(initial.ucet.uzivatel, "token"),
      hasSyncStatus: typeof initial.synchronizace?.fronta === "number",
      snapshotRefreshesAfterDataChange: current !== initial && runtimeEventsBeforeStop > 0,
      dataUnsubscribeAvailable,
      dataEventsBeforeStop,
      dataEventsAfterStop,
      accountUnsubscribeAvailable,
      accountEventsBeforeStop,
      accountEventsAfterStop
    };
  });
  await page.waitForTimeout(700);
  assert.equal(result.ready, true);
  assert.equal(result.signedIn, false, "tests must start without a demo account");
  assert.equal(result.noTokenInSnapshot, true, "React snapshot must never expose auth tokens");
  assert.equal(result.hasSyncStatus, true);
  assert.equal(result.snapshotRefreshesAfterDataChange, true);
  assert.equal(result.dataUnsubscribeAvailable, true);
  assert.equal(result.dataEventsBeforeStop, 1);
  assert.equal(result.dataEventsAfterStop, 1, "data listener must stop after unsubscribe");
  assert.equal(result.accountUnsubscribeAvailable, true);
  assert.equal(result.accountEventsBeforeStop, 1);
  assert.equal(result.accountEventsAfterStop, 1, "session listener must stop after unsubscribe");
  assert.equal(await page.getByText("No account is signed in.").isVisible(), true);
  assert.equal(await page.getByText("Papayai data APIs are ready.").isVisible(), true);
  assert.equal(await page.getByText("Sync is not connected.").isVisible(), true,
    "signed-out users must not see an unconnected sync status as a clean queue");
  assert.deepEqual(supabaseRequests, [], "signed-out startup must not contact Supabase");

});

test("runtime projects legacy Search results and disables unregistered destinations", async () => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  const jobs = Array.from({ length: 7 }, (_, index) => ({
    id: `job-${index + 1}`,
    cislo: String(index + 1).padStart(3, "0"),
    nazev: "zakazka",
    klient: "klient-1",
    cena: 0
  }));
  const hits = [
    { skupina: "Jobs", nadpis: "zakazka", pod: "popisZakazky", strana: "", kam: "zakazka", id: "job-7" },
    { skupina: "Clients", nadpis: "klient", pod: "1 job", strana: "", kam: "klient", id: "klient-1" },
    { skupina: "Capture", nadpis: "zapis", pod: "typed", strana: "", kam: "hromadka", id: "zapis-1" },
    { skupina: "Decisions", nadpis: "rozhodnuti", pod: "date", strana: "", kam: "rozhodnuti", id: "rozhodnuti-1" }
  ];
  const queryCalls = [];
  const db = {
    zakazky: jobs,
    klienti: [{ id: "klient-1" }],
    zapisy: [{ id: "zapis-1" }],
    rozhodnuti: [{ id: "rozhodnuti-1" }],
    nabidky: [{ id: "nabidka-1" }],
    platby: [{ id: "platba-1" }],
    ukoly: [{ id: "ukol-1" }],
    sliby: [{ id: "slib-1" }],
    kontakty: [{ id: "kontakt-1" }],
    naklady: [{ id: "naklad-1" }],
    predplatne: [{ id: "predplatne-1" }],
    smlouvy: [{ id: "smlouva-1" }],
    objednavky: [{ id: "objednavka-1" }],
    majetek: [{ id: "majetek-1" }],
    cesty: [{ id: "cesta-1" }]
  };
  const runtime = vytvorRuntime({
    data: {
      db,
      usazeno: () => true,
      hledej: query => { queryCalls.push(query); return query.trim() ? hits : []; },
      jmenoKlienta: () => "klient",
      popisZakazky: () => "popisZakazky",
      cislo: value => String(value)
    },
    ucet: { mam: () => true, kdo: () => ({ mail: "", uid: "", kdy: "" }) },
    sklad: { stav: () => ({ vazany: false, fronta: 0, kdy: "", bezi: false }) }
  });

  const recent = runtime.cti().search;
  assert.ok(recent, "runtime snapshot must expose Search data");
  assert.equal(recent.groups[0].name, "Recent jobs");
  assert.equal(recent.groups[0].count, 6);
  assert.deepEqual(recent.groups[0].results.map(result => result.id), ["job-7", "job-6", "job-5", "job-4", "job-3"],
    "Search must expose at most five results per group");
  assert.equal(recent.groups[0].results.length, 5);
  assert.equal(recent.commands.length, 0, "legacy-only commands must not be advertised without React handlers");
  assert.equal(recent.collections.length, 15);

  runtime.nastavDotazHledani(" needle ");
  const searched = runtime.cti().search;
  assert.equal(searched.query, " needle ");
  assert.deepEqual(queryCalls, [" needle "]);
  assert.deepEqual(searched.groups.map(group => [group.name, group.count]), [
    ["Jobs", 1], ["Clients", 1], ["Capture", 1], ["Decisions", 1]
  ]);
  assert.equal(searched.groups[0].results[0].disabled, false);
  assert.equal(searched.groups[1].results[0].disabled, false);
  assert.equal(searched.groups[2].results[0].disabled, false,
    "Search results pointing to the newly implemented Inbox route must be actionable");
  assert.equal(searched.groups[2].results[0].disabledText, "");
  assert.equal(searched.groups[3].results[0].disabled, true);

  runtime.nastavRozsahHledani("Jobs");
  assert.deepEqual(runtime.cti().search.groups.map(group => group.name), ["Jobs"]);
  runtime.nastavRozsahHledani("unknown");
  assert.equal(runtime.cti().search.scope, "");

  const signedOutCalls = [];
  const signedOut = vytvorRuntime({
    data: { db, usazeno: () => true, hledej: query => { signedOutCalls.push(query); return hits; } },
    ucet: { mam: () => false, kdo: () => ({ mail: "", uid: "", kdy: "" }) },
    sklad: { stav: () => ({ vazany: false, fronta: 0, kdy: "", bezi: false }) }
  });
  signedOut.nastavDotazHledani("private query");
  const hidden = signedOut.cti().search;
  assert.equal(hidden.query, "private query", "the local query may stay in the header while signed out");
  assert.deepEqual(hidden.groups, [], "signed-out Search must not expose record groups");
  assert.deepEqual(hidden.collections.map(collection => collection.count), Array(15).fill(0),
    "signed-out Search must not expose private collection counts");
  assert.deepEqual(signedOutCalls, [], "signed-out Search must not invoke the record search API");
});

test("runtime projects Inbox work and guards filing, clearing, filters, and undo", async () => {
  const { vytvorRuntime } = await import("./ui/runtime.mjs");
  const fixture = createJobsControlFixture();
  const { Etalon, data, job } = fixture;
  const notes = [
    { id: "note-mine", text: "Suggested note", prepis: "Full suggested note", zdroj: "psaní", navrh: job.id, vazba: null, zarazeno: false, cas: 3, kdo: "owner-1" },
    { id: "note-other", text: "Other note", prepis: "Other full note", zdroj: "hlas", navrh: null, vazba: null, zarazeno: false, cas: 2, kdo: "owner-2" },
    { id: "note-unassigned", text: "Unassigned note", prepis: "Unassigned full note", zdroj: "sdílení", navrh: null, vazba: null, zarazeno: false, cas: 1, kdo: "" }
  ];
  data.db.zapisy = notes;
  let filter = "ja";
  let changeCalls = 0;
  const canonicalCalls = [];
  data.nezarazene = () => data.db.zapisy.filter(note => !note.zarazeno);
  data.filtr = () => filter;
  data.nastavFiltr = (_key, value) => { filter = value === "vsichni" ? "vsichni" : "ja"; return filter; };
  data.podleFiltru = (_key, rows) => filter === "vsichni"
    ? rows
    : rows.filter(note => !note.kdo || note.kdo === "owner-1");
  data.jsouCizi = rows => rows.some(note => note.kdo && note.kdo !== "owner-1");
  data.zmen = change => { changeCalls++; return change(data.db); };
  data.novyZapis = (text, source) => {
    canonicalCalls.push(["novyZapis", text, source]);
    data.db.zapisy.unshift({ id: "note-created", text, prepis: text, zdroj: source, navrh: null, vazba: null, zarazeno: false, cas: 4, kdo: "owner-1" });
    return "note-created";
  };
  data.zarad = (id, jobId) => {
    canonicalCalls.push(["zarad", id, jobId]);
    const note = data.db.zapisy.find(item => item.id === id);
    if (!note || !data.db.zakazky.some(item => item.id === jobId)) return null;
    note.vazba = jobId;
    note.zarazeno = true;
    return note;
  };
  data.zaradVse = ids => {
    canonicalCalls.push(["zaradVse", ids]);
    let count = 0;
    for (const note of data.db.zapisy) {
      if (note.zarazeno || !ids.includes(note.id)) continue;
      note.vazba = note.navrh || null;
      note.zarazeno = true;
      count++;
    }
    return count;
  };
  const originalAssign = data.prirad;
  data.prirad = (kind, id, ownerId) => {
    if (kind !== "zapisy") return originalAssign(kind, id, ownerId);
    const note = data.db.zapisy.find(item => item.id === id);
    if (!note || (ownerId && !fixture.owners.some(owner => owner.id === ownerId))) return null;
    note.kdo = ownerId || "";
    canonicalCalls.push(["prirad", kind, id, ownerId]);
    return note;
  };

  const runtime = vytvorRuntime(Etalon);
  let inbox = runtime.cti().inbox;
  assert.ok(inbox, "Inbox is part of the authenticated runtime snapshot");
  assert.equal(inbox.activeFilter, "me");
  assert.deepEqual(inbox.items.map(note => note.id), ["note-mine", "note-unassigned"]);
  assert.equal(inbox.items[0].body, "Full suggested note");
  assert.equal(inbox.items[0].canFileSuggestion, true);
  assert.deepEqual(inbox.destinationOptions.map(option => option.id), [job.id]);
  assert.equal(inbox.filterOptions.length, 2, "the owner filter appears when another person's notes exist");

  assert.equal(runtime.nastavFiltrInbox("everyone"), true);
  inbox = runtime.cti().inbox;
  assert.deepEqual(inbox.items.map(note => note.id), ["note-mine", "note-other", "note-unassigned"]);
  assert.equal(runtime.fileInboxSuggestion("note-mine"), true);
  assert.deepEqual(canonicalCalls.at(-1), ["zarad", "note-mine", job.id]);
  assert.equal(notes[0].zarazeno, true);
  assert.equal(runtime.undoInbox(), true);
  assert.equal(notes[0].zarazeno, false);
  assert.equal(notes[0].vazba, null);

  assert.equal(runtime.clearInboxNote("note-unassigned"), true);
  assert.equal(notes[2].zarazeno, true);
  assert.equal(notes[2].vazba, null, "Clear retains the note without assigning a job");
  assert.equal(runtime.undoInbox(), true);
  assert.equal(notes[2].zarazeno, false);

  assert.equal(runtime.nastavFiltrInbox("me"), true);
  assert.equal(runtime.confirmInboxNotes(["note-mine", "note-other"]), 1,
    "bulk filing must intersect requested IDs with the visible owner filter");
  assert.deepEqual(canonicalCalls.at(-1), ["zaradVse", ["note-mine"]]);
  assert.equal(notes[0].zarazeno, true);
  assert.equal(notes[1].zarazeno, false, "a hidden other-owner note must remain in Inbox");
  assert.equal(runtime.undoInbox(), true);
  assert.equal(notes[0].zarazeno, false);

  runtime.toggleInboxManualNote();
  runtime.nastavInboxDraft("  A manual thought  ");
  runtime.nastavInboxOwner("owner-2");
  assert.equal(runtime.vytvorInboxZapis({ text: "A manual thought", ownerId: "owner-2" }), "note-created");
  assert.deepEqual(canonicalCalls.slice(-2), [
    ["novyZapis", "A manual thought", "psaní"],
    ["prirad", "zapisy", "note-created", "owner-2"]
  ]);
  assert.equal(data.db.zapisy[0].kdo, "owner-2");
  assert.equal(runtime.cti().inbox.manualNote.draft, "");
  assert.ok(changeCalls >= 3, "clear and undo use the canonical D.zmen mutation");

  const signedOut = vytvorRuntime({ ...Etalon, ucet: { ...Etalon.ucet, mam: () => false } });
  const writesBeforeSignOut = canonicalCalls.length + changeCalls;
  assert.equal(signedOut.clearInboxNote("note-other"), false);
  assert.equal(signedOut.confirmInboxNotes(["note-other"]), 0);
  assert.equal(canonicalCalls.length + changeCalls, writesBeforeSignOut,
    "signed-out actions must not reach canonical Inbox writes");
});
test("growth runtime exposes evidence-backed Radar and read-only automation models", async () => {
  const { vytvorGrowthRuntime } = await import("./ui/growth-runtime.mjs");
  const day = value => value.toISOString().slice(0, 10);
  const todayDate = new Date();
  todayDate.setHours(12, 0, 0, 0);
  const today = day(todayDate);
  const offsetDay = offset => day(new Date(todayDate.getTime() + offset * 86400000));
  const CASTKA = 10000;
  const db = {
    li_leads: [
      { id: "lead-open", stage: "NEW", data: { hunter: {
        source_id: "radar-open", observed_at: offsetDay(-1), nadpis: "<nadpis>",
        veta: "<veta>", source: "source", source_url: "javascript:source_url", do: offsetDay(5), castka: CASTKA
      } } },
      { id: "lead-accepted", stage: "NEW", data: { hunter: {
        source_id: "radar-accepted", observed_at: offsetDay(-2), nadpis: "nadpis", veta: "veta"
      } } },
      { id: "lead-hidden", stage: "NEW", data: { hunter: {
        source_id: "radar-hidden", observed_at: offsetDay(-3), nadpis: "nadpis"
      } } },
      { id: "lead-closed", stage: "CLOSED", data: { hunter: {
        source_id: "radar-closed", observed_at: today, nadpis: "nadpis"
      } } },
      { id: "lead-expired", stage: "NEW", data: { hunter: {
        source_id: "radar-expired", observed_at: offsetDay(-4), nadpis: "nadpis", do: offsetDay(-1)
      } } },
      { id: "lead-archived", stage: "NEW", data: { hunter: {
        source_id: "radar-archived", observed_at: offsetDay(-120), nadpis: "nadpis"
      } } }
    ],
    radar: {
      prijate: { "radar-accepted": { klient: "client-id", slib: "promise-id" } },
      schovane: { "radar-hidden": offsetDay(-3) }
    },
    klienti: [{ id: "client-id", jmeno: "jmeno" }],
    sliby: [{ id: "promise-id", text: "text" }],
    seoData: {
      slova: [{ id: "word-id", slovo: "slovo", pozice: 0, cil: 0, zamer: "", den: today, historie: [{ den: today, pozice: 0 }] }],
      audit: { titulky: true },
      stranky: [{ id: "page-id", url: "https://url", poznamka: "poznamka", den: today }],
      onpage: { "op-title": true },
      linky: [{ id: "link-id", url: "https://url", anchor: "anchor", typ: "editorial", stav: "live", den: today }],
      ai: [{ id: "ai-id", dotaz: "dotaz", my: true, rival: "rival", rivalCitovan: false, den: today }],
      gscImporty: [
        { id: "gsc-1", kind: "dotazy", importedAt: offsetDay(-2), keys: ["query-a", "query-b", "query-period", "date-a"] },
        { id: "gsc-2", kind: "dotazy", importedAt: offsetDay(-1), keys: ["query-other-batch"] }
      ],
      gsc: [
        { gscKey: "query-a", dotaz: "dotaz", prokliky: 0, zobrazeni: 0, pozice: 0, gscScope: { property: "sc-domain:property-one", from: offsetDay(-9), to: offsetDay(-7), type: "web" }, gscDimensions: { query: "dotaz" } },
        { gscKey: "query-b", dotaz: "dotaz", prokliky: 0, zobrazeni: 0, pozice: 0, gscScope: { property: "sc-domain:property-two", from: offsetDay(-9), to: offsetDay(-7), type: "web" }, gscDimensions: { query: "dotaz" } },
        { gscKey: "query-period", dotaz: "dotaz", prokliky: 0, zobrazeni: 0, pozice: 0, gscScope: { property: "sc-domain:property-one", from: offsetDay(-6), to: offsetDay(-4), type: "web" }, gscDimensions: { query: "dotaz" } },
        { gscKey: "query-other-batch", dotaz: "dotaz", prokliky: 0, zobrazeni: 0, pozice: 0, gscScope: { property: "sc-domain:property-one", from: offsetDay(-9), to: offsetDay(-7), type: "web" }, gscDimensions: { query: "dotaz" } },
        { dotaz: "legacy", prokliky: 0, zobrazeni: 0, pozice: 0, gscScope: {}, gscDimensions: { query: "legacy" } }
      ],
      gscCas: [
        { gscKey: "date-a", den: offsetDay(-8), prokliky: 0, zobrazeni: 0, pozice: 0, gscScope: { property: "sc-domain:property-one", from: offsetDay(-9), to: offsetDay(-7), type: "web" }, gscDimensions: { date: offsetDay(-8) } },
        { den: offsetDay(-8), prokliky: 0, zobrazeni: 0, pozice: 0, gscScope: {}, gscDimensions: { date: offsetDay(-8) } }
      ]
    }
  };
  const endpointRows = {
    li_actions: [
      { id: "action_invite", job_id: "job-confirmed", kind: "invite", day: today, dry_run: false, account: "account-id", created_at: today + "T10:00:00Z" },
      { id: "action-preview", job_id: "job-preview", kind: "message", day: today, dry_run: true, account: "account-id", created_at: today + "T11:00:00Z" },
      { id: "action-reply", job_id: "job-reply", kind: "reply", day: today, dry_run: false, account: "account-id", created_at: today + "T12:00:00Z" }
    ],
    li_settings: [
      { key: "daily_invite_limit", value: 0 },
      { key: "daily_message_limit", value: 0 },
      { key: "autopilot_hunt", value: true },
      { key: "autopilot_invite", value: true },
      { key: "autopilot_message", value: false },
      { key: "autopilot_stop", value: false },
      { key: "hunt_account", value: "account-id" },
      { key: "hunt_config", value: { mode: "services", intervalHours: 0, serviceIds: ["weby"], regions: ["region"], inzeraty: false } },
      { key: "SERPER_KEY", value: "value" }
    ],
    li_jobs: [
      { id: "job-pending", account: "account-id", kind: "invite", status: "pending", created_at: today + "T09:00:00Z" },
      { id: "job-claimed", account: "account-id", kind: "invite", status: "running", created_at: today + "T09:30:00Z", lease_expires_at: new Date(Date.now() + 60000).toISOString() },
      { id: "job-uncertain", account: "account-id", kind: "message", status: "failed", created_at: today + "T08:00:00Z", dispatch_started_at: today + "T08:01:00Z", dispatch_outcome: "uncertain" },
      { id: "job-failed", account: "account-id", kind: "message", status: "failed", created_at: today + "T07:00:00Z", dispatch_outcome: "failed" },
      { id: "job-done-without-audit", account: "account-id", kind: "invite", status: "done", created_at: today + "T06:00:00Z", dispatch_outcome: "done" }
    ],
    li_accounts: [{
      id: "account-id",
      label: "label",
      active: true,
      autopilot: true,
      worker_seen_at: new Date(Date.now() - 11 * 60 * 1000).toISOString(),
      worker_status: "checkpoint"
    }],
    li_hunt_state: [{
      account: "account-id",
      hunt_enabled: true,
      hunt_decided: true,
      status: "running",
      lease_expires_at: new Date(Date.now() - 60 * 1000).toISOString(),
      last_started_at: today + "T05:00:00Z",
      last_finished_at: "",
      last_success_at: today + "T04:00:00Z",
      requested_at: ""
    }]
  };
  const requests = [];
  const fetchImpl = async (input, init = {}) => {
    const url = new URL(typeof input === "string" ? input : input.url);
    requests.push({ path: url.pathname, method: init.method || "GET", select: url.searchParams.get("select") || "" });
    if (url.pathname === "/rest/v1/rpc/je_nas") return new Response("true", { status: 200 });
    const table = url.pathname.split("/").at(-1);
    if (!Object.prototype.hasOwnProperty.call(endpointRows, table)) throw new Error("Unexpected fixture request: " + url.href);
    return new Response(JSON.stringify(endpointRows[table]), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  const data = {
    db,
    dnes: () => new Date(todayDate.getTime()),
    den: day,
    posun: (date, count) => new Date(date.getTime() + count * 86400000),
    radarStav: () => ({ nalezy: [], kdy: "" }),
    kontextOsloveni: () => null,
    prijmiNalez: (finding, source) => ({ finding, source, nove: true }),
    odmitniNalez: id => id === "radar-open",
    zmen: change => change(db)
  };
  const Etalon = {
    data,
    ucet: {
      mam: () => true,
      adresa: () => "https://papayai-fixture.invalid",
      token: () => "fixture-token",
      klic: () => "fixture-key"
    },
    sklad: { stav: () => ({ vazany: true, fronta: 2, kdy: new Date(todayDate.getTime() - 60000).toISOString(), bezi: false }) }
  };
  const runtime = vytvorGrowthRuntime(Etalon, fetchImpl);

  const radar = await runtime.read("radar");
  assert.equal(radar.findings.latestObservedAt, today,
    "the latest observed finding date is not a Hunter heartbeat");
  assert.deepEqual(radar.findings.rows.map(row => row.id), ["radar-open", "radar-accepted"]);
  assert.equal(radar.findings.rows[0].title, "nadpis");
  assert.equal(radar.findings.rows[0].amount, CASTKA);
  assert.equal(radar.findings.rows[0].sourceUrl, "", "untrusted non-HTTPS source URLs are omitted");
  assert.equal(radar.findings.rows[0].summary.includes("<"), false, "untrusted source text is sanitized");
  assert.equal(radar.findings.rows[1].accepted, true);
  assert.equal(radar.findings.rows[1].clientId, "client-id");
  assert.equal(radar.source.lastSyncAt, new Date(todayDate.getTime() - 60000).toISOString());
  assert.equal(radar.source.syncRunning, false);

  const firstBatch = radar.seo.gsc.batches[0];
  assert.equal(firstBatch.properties.length, 2, "a batch preserves separate Search Console properties");
  const firstProperty = firstBatch.properties.find(property => property.property === "sc-domain:property-one");
  assert.equal(firstProperty.reports.length, 2, "one property keeps separate report periods");
  assert.equal(firstProperty.reports.find(report => report.from === offsetDay(-9)).queryRows.length, 1);
  assert.equal(firstBatch.properties.find(property => property.property === "sc-domain:property-two").reports[0].queryRows.length, 1);
  assert.equal(radar.seo.gsc.batches[1].properties[0].reports[0].queryRows.length, 1,
    "a reimported query in another batch is not merged into the first batch");
  assert.equal(radar.seo.gsc.legacy.queryRows.length, 1);
  assert.equal(firstBatch.csv, undefined, "CSV provenance is not exposed to the view");
  assert.equal(radar.seo.words[0].term, "slovo");
  assert.equal(radar.seo.audit[0].done, true);

  const accepted = await runtime.acceptRadarFinding("radar-open");
  assert.deepEqual(accepted, { saved: true, created: true });
  assert.equal(await runtime.dismissRadarFinding("radar-open"), true);

  const sends = await runtime.read("automation-sends");
  assert.deepEqual(sends.limits, { invite: 0, message: 0 });
  assert.equal(sends.metrics.confirmedInvites, 1);
  assert.equal(sends.metrics.confirmedMessages, 0, "dry runs and non-send audit kinds are not deliveries");
  assert.equal(sends.metrics.pending, 1);
  assert.equal(sends.metrics.running, 0, "a stale worker heartbeat cannot make an old lease look active");
  assert.equal(sends.metrics.stale, 1);
  assert.equal(sends.metrics.uncertain, 1);
  assert.equal(sends.metrics.failed, 1);
  assert.equal(sends.metrics.confirmedReplies, 1);
  assert.equal(sends.actions.length, 2);
  assert.equal(sends.jobs.find(job => job.id === "job-done-without-audit").activity, "completed-without-evidence");
  assert.equal(Object.hasOwn(sends.jobs[0], "payload"), false);
  assert.equal(Object.hasOwn(sends.jobs[0], "last_error"), false);

  const accounts = await runtime.read("automation-accounts");
  assert.equal(accounts.accounts[0].active, true);
  assert.equal(accounts.accounts[0].authorization, "not-reported");
  assert.equal(accounts.accounts[0].worker.freshness, "stale");
  assert.equal(accounts.accounts[0].worker.state, "Paused for LinkedIn verification");
  assert.equal(Object.hasOwn(accounts.accounts[0].worker, "rawStatus"), false);
  assert.equal(accounts.accounts[0].discovery.activity, "stale",
    "an expired lease must not leave a discovery job marked running");
  assert.equal(accounts.accounts[0].discovery.enabled, true);

  const automation = await runtime.read("automation");
  assert.equal(automation.settings.autopilotHunt, true);
  assert.equal(automation.settings.autopilotInvite, true);
  assert.equal(automation.settings.autopilotMessage, false);
  assert.equal(automation.settings.autopilotStop, false);
  assert.deepEqual(automation.settings.huntConfig.serviceIds, ["weby"]);
  assert.equal(JSON.stringify({ radar, sends, accounts, automation }).includes("checkpoint"), false);
  assert.equal(Object.hasOwn(automation.settings, "SERPER_KEY"), false);
  assert.equal(requests.some(request => request.method === "POST" && !request.path.endsWith("/rpc/je_nas")), false,
    "the redesigned routes may verify access but never activate or send");
  for (const request of requests.filter(item => item.path.includes("/li_"))) {
    assert.equal(request.method, "GET");
    assert.equal(/payload|last_error|detail|run_token/.test(request.select), false,
      "REST projections must not download message bodies, errors, or credentials");
  }
});

test("growth automation read reports source authorization failures instead of empty data", async () => {
  const { vytvorGrowthRuntime } = await import("./ui/growth-runtime.mjs");
  const Etalon = {
    data: { db: {}, dnes: () => new Date(), den: value => value.toISOString().slice(0, 10) },
    ucet: { mam: () => true, adresa: () => "https://papayai-fixture.invalid", token: () => "token", klic: () => "key" }
  };
  const fetchImpl = async input => {
    const url = new URL(input);
    if (url.pathname.endsWith("/rpc/je_nas")) return new Response("true", { status: 200 });
    if (url.pathname.endsWith("/li_accounts")) return new Response("denied", { status: 401 });
    return new Response("[]", { status: 200 });
  };
  await assert.rejects(vytvorGrowthRuntime(Etalon, fetchImpl).read("automation-accounts"), /HTTP 401/);

  const failedActions = async input => {
    const url = new URL(input);
    if (url.pathname.endsWith("/rpc/je_nas")) return new Response("true", { status: 200 });
    return new Response(url.pathname.endsWith("/li_actions") ? "unavailable" : "[]", { status: url.pathname.endsWith("/li_actions") ? 500 : 200 });
  };
  await assert.rejects(vytvorGrowthRuntime(Etalon, failedActions).read("automation-sends"), /HTTP 500/);
});

test("growth automation read times out instead of treating a stalled source as empty", async t => {
  const { vytvorGrowthRuntime } = await import("./ui/growth-runtime.mjs");
  const Etalon = {
    data: { db: {}, dnes: () => new Date(), den: value => value.toISOString().slice(0, 10) },
    ucet: { mam: () => true, adresa: () => "https://papayai-fixture.invalid", token: () => "token", klic: () => "key" }
  };
  const fetchImpl = async input => {
    const url = new URL(input);
    if (url.pathname.endsWith("/rpc/je_nas")) return new Response("true", { status: 200 });
    return new Promise(() => {});
  };
  t.mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const pending = vytvorGrowthRuntime(Etalon, fetchImpl).read("automation-sends");
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    t.mock.timers.tick(15000);
    await assert.rejects(pending, /timed out/i);
  } finally {
    t.mock.timers.reset();
  }
});

function createLiveDataFixture() {
  const window = { Etalon: {} };
  const values = new Map();
  const localStorage = {
    getItem: key => values.get(key) || null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key)
  };
  const context = { window, localStorage, console, setTimeout, clearTimeout };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "data.js"), "utf8"), context, {
    filename: path.join(__dirname, "data.js")
  });
  const data = window.Etalon.data;
  data.pripoj(() => {});
  const db = data.db;
  db.nastaveni = db.nastaveni || {};
  db.nastaveni.ja = "owner";
  db.nastaveni.lide = [{ id: "owner", jm: "Me" }];
  db.klienti = [];
  db.zakazky = [];
  db.platby = [];
  db.naklady = [];
  db.sliby = [];
  db.zapisy = [];
  db.predplatne = [];
  db.smlouvy = [];
  const Etalon = {
    data,
    ucet: { mam: () => true, kdo: () => ({ uid: "owner" }) },
    sklad: { stav: () => ({ vazany: true, fronta: 0, kdy: "2026-10-09", bezi: false }) },
    gh: { token: () => "never-export-this" }
  };
  window.Etalon.ucet = Etalon.ucet;
  window.Etalon.sklad = Etalon.sklad;
  return { Etalon, data, db };
}

test("Board lists only the current profile's open work and unassigned commitments", async () => {
  const { vytvorWorkRuntime } = await import("./ui/work-runtime.mjs");
  const { Etalon, data, db } = createLiveDataFixture();
  const today = data.den(data.dnes());
  db.zakazky = [
    { id: "own-job", nazev: "nazev", faze: 1, cena: 10000, kdo: "owner", termin: today },
    { id: "other-job", nazev: "nazev", faze: 1, cena: 10000, kdo: "other", termin: today },
    { id: "unassigned-job", nazev: "nazev", faze: 1, cena: 10000, kdo: "", termin: today }
  ];
  db.sliby = [
    { id: "own-promise", text: "text", kdo: "owner", termin: today, splneno: false },
    { id: "other-promise", text: "text", kdo: "other", termin: today, splneno: false },
    { id: "unassigned-promise", text: "text", kdo: "", termin: today, splneno: false }
  ];
  const board = vytvorWorkRuntime(Etalon).ctiBoard();

  assert.equal(board.state, "ready");
  assert.deepEqual([...board.rows.map(row => row.id)].sort(), [
    "own-job", "own-promise", "unassigned-job", "unassigned-promise"
  ]);
  assert.equal(board.scope.ownerId, "owner");
  assert.equal(board.metrics.openCount, 4);
  assert.equal(board.metrics.unassignedCount, 2);
  assert.equal(JSON.stringify(board).includes("other-job"), false);
  assert.equal(JSON.stringify(board).includes("other-promise"), false);
  assert.equal(JSON.stringify(board).toLowerCase().includes("capacity"), false);
});

test("Report separates issued invoices from paid receipts and labels account-wide sources", async () => {
  const { vytvorWorkRuntime, serializujReport } = await import("./ui/work-runtime.mjs");
  const { Etalon, data, db } = createLiveDataFixture();
  const period = data.obdobi("tyden");
  const outside = data.den(data.posun(data.zDne(period.od), -1));
  db.zakazky = [
    { id: "own-job", nazev: "nazev", faze: 1, cena: 10000, kdo: "owner", termin: period.do },
    { id: "other-job", nazev: "nazev", faze: 1, cena: 10000, kdo: "other", termin: period.do }
  ];
  db.platby = [
    { id: "issued-unpaid", zakazka: "own-job", cislo: "cislo", castka: 10000, vystaveno: period.od, zaplaceno: outside },
    { id: "paid-old", zakazka: "own-job", cislo: "cislo", castka: 10000, vystaveno: outside, zaplaceno: period.do },
    { id: "other-paid", zakazka: "other-job", cislo: "cislo", castka: 10000, vystaveno: period.od, zaplaceno: period.do }
  ];
  db.naklady = [{ id: "expense", popis: "popis", datum: period.od, castka: 10000 }];
  const runtime = vytvorWorkRuntime(Etalon);
  const report = runtime.ctiReport();

  assert.equal(report.period.key, "tyden");
  assert.equal(report.scope.ownerId, "owner");
  assert.equal(report.metrics.invoiceCount, 1);
  assert.equal(report.metrics.issuedAmount, 10000);
  assert.equal(report.metrics.cashReceivedAmount, 20000);
  assert.equal(report.metrics.accountCostsAmount, 10000);
  assert.equal(report.invoices[0].id, "issued-unpaid");
  assert.match(report.scope.cash, /account-wide/i);
  assert.match(report.scope.costs, /account-wide/i);
  assert.equal("hours" in report.metrics, false);

  const json = serializujReport(report, "json");
  const csv = serializujReport(report, "csv");
  const markdown = serializujReport(report, "markdown");
  assert.equal(JSON.parse(json).metrics.issuedAmount, 10000);
  assert.equal(Object.hasOwn(JSON.parse(json).scope, "ownerId"), false,
    "a report export must not expose the internal profile ID");
  assert.equal(JSON.parse(json).metrics.cashReceivedAmount, 20000);
  assert.match(csv, /20000/);
  const hostileCsv = serializujReport({
    ...report,
    invoices: [{ ...report.invoices[0], number: "=1+1" }]
  }, "csv");
  assert.match(hostileCsv, /"'=1\+1"/, "CSV text that resembles a formula must be escaped for spreadsheet consumers");
  assert.match(markdown, /Account-wide/i);
  assert.equal(`${json}\n${csv}\n${markdown}`.includes(Etalon.gh.token()), false);
});

test("Actions reports actual Inbox filing results and safely handles stale retries", async () => {
  const { vytvorWorkRuntime } = await import("./ui/work-runtime.mjs");
  const { vytvorInboxRuntime } = await import("./ui/inbox-runtime.mjs");
  const { Etalon, data, db } = createLiveDataFixture();
  db.zakazky = [{ id: "job", nazev: "nazev", faze: 1, cena: 10000, kdo: "owner", termin: data.den(data.dnes()) }];
  db.zapisy = [
    { id: "note-suggested", text: "text", navrh: "job", kdo: "owner", zarazeno: false },
    { id: "note-unassigned", text: "text", navrh: "", kdo: "", zarazeno: false }
  ];
  const inbox = vytvorInboxRuntime(Etalon);
  const runtime = vytvorWorkRuntime(Etalon, inbox);
  const initial = runtime.ctiActions();

  assert.equal(initial.inbox.visibleCount, 2);
  assert.equal(initial.inbox.withoutSuggestionCount, 1);
  const first = runtime.confirmFileInbox(initial.inbox.ids);
  assert.equal(first.status, "success");
  assert.equal(first.count, 2);
  assert.equal(first.undoAvailable, true);
  assert.equal(inbox.cti().items.length, 0);
  const stale = runtime.confirmFileInbox(initial.inbox.ids);
  assert.equal(stale.status, "no-change");
  assert.equal(stale.count, 0);
  assert.equal(inbox.cti().items.length, 0);
  const undo = runtime.undoFileInbox();
  assert.equal(undo.status, "undone");
  assert.equal(undo.changedData, true);
  assert.equal(inbox.cti().items.length, 2);
  assert.equal(runtime.ctiActions().history[0].outcome, "undone");
  assert.equal(runtime.ctiActions().history[1].outcome, "no-change");
});

test("Actions opens route owners without claiming completion or changing business data", async () => {
  const { vytvorWorkRuntime } = await import("./ui/work-runtime.mjs");
  const { Etalon, data } = createLiveDataFixture();
  const runtime = vytvorWorkRuntime(Etalon);
  const before = JSON.stringify(data.db);
  const result = runtime.openAction("report");

  assert.equal(result.status, "opened");
  assert.equal(result.changedData, false);
  assert.equal(result.route, "report");
  assert.equal(JSON.stringify(data.db), before);
  assert.equal(runtime.ctiActions().history[0].outcome, "opened");
});

function createSeoRuntimeFixture({ signedIn = true } = {}) {
  const day = offset => new Date(Date.UTC(2026, 0, offset + 1)).toISOString().slice(0, 10);
  const scope = (property, from, to) => ({ property, from, to, type: "web" });
  const queryRow = (gscKey, property, from, to, clicks) => ({
    gscKey,
    dotaz: "shared query",
    prokliky: clicks,
    zobrazeni: clicks * 10,
    pozice: 4,
    gscScope: scope(property, from, to),
    gscDimensions: { query: "shared query" },
  });
  const dateRow = (gscKey, property, from, to, date, clicks) => ({
    gscKey,
    den: date,
    prokliky: clicks,
    zobrazeni: clicks * 10,
    pozice: 4,
    gscScope: scope(property, from, to),
    gscDimensions: { date },
  });
  const firstPeriodFrom = day(10);
  const firstPeriodTo = day(20);
  const secondPeriodFrom = day(21);
  const secondPeriodTo = day(30);
  const canonicalSeo = {
    slova: Array.from({ length: 22 }, (_, index) => ({
      id: "word-" + index,
      slovo: "keyword-" + index,
      pozice: index + 1,
      cil: 5,
      zamer: "informational",
      den: day(60),
      historie: Array.from({ length: 35 }, (_, historyIndex) => ({
        den: day(historyIndex),
        pozice: historyIndex + 1,
      })),
    })),
    audit: { titulky: false, meta: true },
    stranky: Array.from({ length: 51 }, (_, index) => ({
      id: "page-" + index,
      url: index === 0 ? "/products" : index === 1 ? "http://site.invalid/old-page" : "https://site.invalid/page-" + index,
      poznamka: "page note " + index,
      den: day(60),
    })),
    onpage: { "op-title": true },
    linky: Array.from({ length: 51 }, (_, index) => ({
      id: "link-" + index,
      url: index === 0 ? "http://site.invalid/source" : "https://site.invalid/source-" + index,
      anchor: "anchor-" + index,
      typ: "editorial",
      stav: "live",
      den: day(60),
    })),
    ai: Array.from({ length: 31 }, (_, index) => ({
      id: "ai-" + index,
      dotaz: "prompt-" + index,
      my: index % 2 === 0,
      rival: "competitor-" + index,
      rivalCitovan: index % 2 !== 0,
      den: day(60),
    })),
    gscImporty: [
      {
        id: "gsc-1",
        csv: "PRIVATE GSC CSV BATCH ONE",
        metadata: scope("sc-domain:one.invalid", firstPeriodFrom, firstPeriodTo),
        kind: "dotazy",
        importedAt: day(61),
        keys: ["query-one-a", "query-one-b", "query-one-period-two", "date-one-a", "date-one-b"],
      },
      {
        id: "gsc-2",
        csv: "PRIVATE GSC CSV BATCH TWO",
        metadata: scope("sc-domain:one.invalid", firstPeriodFrom, firstPeriodTo),
        kind: "dotazy",
        importedAt: day(62),
        keys: ["query-two-a", "date-two-a"],
      },
    ],
    gsc: [
      queryRow("query-one-a", "sc-domain:one.invalid", firstPeriodFrom, firstPeriodTo, 2),
      queryRow("query-one-b", "sc-domain:two.invalid", firstPeriodFrom, firstPeriodTo, 7),
      queryRow("query-one-period-two", "sc-domain:one.invalid", secondPeriodFrom, secondPeriodTo, 11),
      queryRow("query-two-a", "sc-domain:one.invalid", firstPeriodFrom, firstPeriodTo, 13),
    ],
    gscCas: [
      dateRow("date-one-a", "sc-domain:one.invalid", firstPeriodFrom, firstPeriodTo, day(12), 3),
      dateRow("date-one-b", "sc-domain:two.invalid", firstPeriodFrom, firstPeriodTo, day(12), 8),
      dateRow("date-two-a", "sc-domain:one.invalid", firstPeriodFrom, firstPeriodTo, day(12), 17),
    ],
  };
  const clientNormalizerInputs = [];
  const db = {
    seoData: {
      slova: [{ id: "database-only", slovo: "database-only" }],
      audit: { titulky: true },
    },
    klienti: [
      { id: "client-website", jmeno: "Client Website", web: "HTTP://EXAMPLE.INVALID/contact", email: "private@example.invalid" },
      { id: "client-no-website", jmeno: "No Website", web: "", email: "hidden@example.invalid" },
    ],
  };
  const data = {
    db,
    dnes: () => new Date(Date.UTC(2026, 2, 2, 12)),
    den: value => value.toISOString().slice(0, 10),
    zmen: change => change(db),
    webKlienta: value => {
      clientNormalizerInputs.push(value);
      return value === "HTTP://EXAMPLE.INVALID/contact" ? "https://example.invalid" : "";
    },
  };
  let currentToken = signedIn ? "fixture-token" : "";
  let ownerVerified = false;
  let auditVerifiedAtMutation = false;
  const seo = {
    data: () => canonicalSeo,
    limityGsc: () => ({ bytes: 1024 }),
    onpageSeznam: [{ id: "fixture-canonical-item", nazev: "Canonical-only checklist item" }],
    preklopAudit: key => {
      auditVerifiedAtMutation = ownerVerified;
      canonicalSeo.audit[key] = !canonicalSeo.audit[key];
    },
    parseGsc: (csv, metadata) => {
      const [header, valuesLine] = String(csv).trim().split(/\r?\n/);
      const headers = header.split(",");
      const values = valuesLine.split(",");
      const valueFor = name => values[headers.indexOf(name)];
      const property = metadata.property;
      const from = metadata.from;
      const to = metadata.to;
      const query = valueFor("Query");
      return {
        druh: "dotazy",
        radky: [{
          dotaz: query,
          prokliky: Number(valueFor("Clicks")),
          zobrazeni: Number(valueFor("Impressions")),
          pozice: Number(valueFor("Position")),
          gscScope: scope(property, from, to),
          gscDimensions: { query },
        }],
        preskoceno: 2,
        orezano: 3,
        provenance: { csv: String(csv), metadata: { ...metadata }, headers },
      };
    },
    ulozGsc: parsed => {
      const id = "gsc-" + (canonicalSeo.gscImporty.length + 1);
      const keys = parsed.radky.map((row, index) => id + "-row-" + index);
      parsed.radky.forEach((row, index) => canonicalSeo.gsc.push({ ...row, gscKey: keys[index] }));
      canonicalSeo.gscImporty.push({
        id,
        csv: parsed.provenance.csv,
        metadata: parsed.provenance.metadata,
        headers: parsed.provenance.headers,
        kind: parsed.druh,
        importedAt: day(63),
        keys,
      });
      return { batchId: id, reimport: false, rows: keys.length };
    },
  };
  const Etalon = {
    data,
    seo,
    sklad: {
      stav: () => ({
        vazany: true,
        fronta: 4,
        kdy: "2026-03-01T10:15:00.000Z",
        bezi: true,
      }),
      potiz: () => "Sync failed",
    },
    ucet: {
      mam: () => signedIn,
      adresa: () => "https://papayai-fixture.invalid",
      token: () => currentToken,
      klic: () => "fixture-key",
    },
  };
  const requests = [];
  const fetchImpl = async (input, init = {}) => {
    const url = new URL(typeof input === "string" ? input : input.url);
    requests.push({ path: url.pathname, method: init.method || "GET", headers: init.headers || {} });
    if (url.pathname !== "/rest/v1/rpc/je_nas") throw new Error("Unexpected fixture request: " + url.href);
    const response = new Response("true", { status: 200 });
    response.json = async () => {
      ownerVerified = true;
      return true;
    };
    return response;
  };
  return {
    Etalon,
    fetchImpl,
    seo: canonicalSeo,
    clientNormalizerInputs,
    requests,
    setToken: value => { currentToken = value; },
    get ownerVerified() { return ownerVerified; },
    get auditVerifiedAtMutation() { return auditVerifiedAtMutation; },
  };
}

test("growth runtime exposes complete SEO records through the canonical owner", async () => {
  const { vytvorGrowthRuntime } = await import("./ui/growth-runtime.mjs");
  const fixture = createSeoRuntimeFixture();
  const runtime = vytvorGrowthRuntime(fixture.Etalon, fixture.fetchImpl);
  const result = await runtime.read("seo");

  assert.equal(result.route, "seo");
  assert.ok(result.source && typeof result.source === "object");
  assert.equal(result.seo.words.length, 22);
  assert.equal(result.seo.words[0].term, "keyword-0", "SEO reads the canonical Etalon.seo.data owner");
  assert.equal(result.seo.words[0].history.length, 35, "full manual keyword history is retained");
  assert.equal(result.seo.pages.length, 51);
  assert.equal(result.seo.pages[0].url, "/products");
  assert.equal(result.seo.pages[1].url, "http://site.invalid/old-page");
  assert.equal(result.seo.links.length, 51);
  assert.equal(result.seo.links[0].url, "http://site.invalid/source");
  assert.equal(result.seo.ai.length, 31);

  const batches = result.seo.gsc.batches;
  assert.equal(batches.length, 2);
  const firstBatch = batches[0];
  assert.equal(firstBatch.rowCount, 5);
  assert.equal(firstBatch.properties.length, 2);
  const propertyOne = firstBatch.properties.find(item => item.property === "sc-domain:one.invalid");
  const propertyTwo = firstBatch.properties.find(item => item.property === "sc-domain:two.invalid");
  assert.equal(propertyOne.reports.length, 2);
  const firstPeriod = propertyOne.reports.find(report => report.from === "2026-01-11");
  const secondPeriod = propertyOne.reports.find(report => report.from === "2026-01-22");
  assert.equal(firstPeriod.queryRows.length, 1);
  assert.equal(firstPeriod.queryRows[0].clicks, 2);
  assert.equal(firstPeriod.dateRows.length, 1);
  assert.equal(firstPeriod.dateRows[0].clicks, 3);
  assert.equal(secondPeriod.queryRows.length, 1);
  assert.equal(secondPeriod.queryRows[0].clicks, 11);
  assert.equal(propertyTwo.reports[0].queryRows.length, 1);
  assert.equal(propertyTwo.reports[0].queryRows[0].clicks, 7);
  assert.equal(propertyTwo.reports[0].dateRows.length, 1);
  assert.equal(batches[1].properties[0].reports[0].queryRows.length, 1);
  assert.equal(batches[1].properties[0].reports[0].queryRows[0].clicks, 13,
    "a repeated query in another import batch remains a separate row");
  assert.equal(batches[1].properties[0].reports[0].dateRows[0].clicks, 17);
  assert.equal(Object.hasOwn(firstBatch, "csv"), false);
  assert.equal(JSON.stringify(result.seo.gsc).includes("PRIVATE GSC CSV"), false);
});

test("growth runtime retains metrics for incomplete GSC scopes without combining reports", async () => {
  const { vytvorGrowthRuntime } = await import("./ui/growth-runtime.mjs");
  const fixture = createSeoRuntimeFixture();
  const batch = fixture.seo.gscImporty[0];
  const incompleteRows = [
    {
      key: "unknown-scope-query-one",
      dotaz: "unknown query one",
      prokliky: 2,
      zobrazeni: 20,
      pozice: 3,
      gscScope: {},
    },
    {
      key: "unknown-scope-query-two",
      dotaz: "unknown query two",
      prokliky: 5,
      zobrazeni: 50,
      pozice: 8,
      gscScope: {},
    },
    {
      key: "unknown-property-query",
      dotaz: "unknown property query",
      prokliky: 7,
      zobrazeni: 70,
      pozice: 6,
      gscScope: { from: "2026-01-22", to: "2026-01-30", type: "web" },
    },
  ];
  batch.keys.push(...incompleteRows.map(row => row.key));
  fixture.seo.gsc.push(...incompleteRows.map(row => ({
    ...row,
    gscKey: row.key,
    gscDimensions: { query: row.dotaz },
  })));

  const runtime = vytvorGrowthRuntime(fixture.Etalon, fixture.fetchImpl);
  const result = await runtime.read("seo");
  const unknown = result.seo.gsc.batches[0].properties.find(property => property.key === "unknown");

  assert.deepEqual(
    unknown.reports.map(report => ({
      scopeComplete: report.scopeComplete,
      rows: report.queryRows.map(row => ({
        clicks: row.clicks,
        impressions: row.impressions,
        position: row.position,
      })),
    })),
    [
      {
        scopeComplete: false,
        rows: [
          { clicks: 2, impressions: 20, position: 3 },
          { clicks: 5, impressions: 50, position: 8 },
        ],
      },
      {
        scopeComplete: false,
        rows: [{ clicks: 7, impressions: 70, position: 6 }],
      },
    ],
    "unknown rows keep their exact metrics in separate incomplete report scopes",
  );
});

test("growth runtime checks canonical GSC byte limits before reading and returns safe parser counts", async () => {
  const { vytvorGrowthRuntime } = await import("./ui/growth-runtime.mjs");
  const csv = "Query,Clicks,Impressions,Position\nnew query,5,50,3";
  const metadata = {
    property: "sc-domain:one.invalid",
    from: "2026-02-01",
    to: "2026-02-28",
    type: "web",
  };

  async function importObservation({ size, limit }) {
    const fixture = createSeoRuntimeFixture();
    if (limit === "missing-api") delete fixture.Etalon.seo.limityGsc;
    if (limit === "missing-bytes") fixture.Etalon.seo.limityGsc = () => ({});
    let reads = 0;
    const runtime = vytvorGrowthRuntime(fixture.Etalon, fixture.fetchImpl);
    const outcome = await runtime.importSeoGsc({
      size,
      async text() {
        reads++;
        return csv;
      },
    }, metadata).then(
      value => ({ rejected: false, value }),
      error => ({ rejected: true, error }),
    );
    return { reads, ...outcome };
  }

  const overLimit = await importObservation({ size: 1025 });
  const missingApi = await importObservation({ size: 1, limit: "missing-api" });
  const missingBytes = await importObservation({ size: 1, limit: "missing-bytes" });
  const valid = await importObservation({ size: Buffer.byteLength(csv) });

  assert.deepEqual(
    {
      overLimit: { reads: overLimit.reads, rejected: overLimit.rejected },
      missingApi: { reads: missingApi.reads, rejected: missingApi.rejected },
      missingBytes: { reads: missingBytes.reads, rejected: missingBytes.rejected },
      counts: { preskoceno: valid.value?.preskoceno, orezano: valid.value?.orezano },
    },
    {
      overLimit: { reads: 0, rejected: true },
      missingApi: { reads: 0, rejected: true },
      missingBytes: { reads: 0, rejected: true },
      counts: { preskoceno: 2, orezano: 3 },
    },
    "oversize or unbounded input is rejected before file.text(), and parsed counts are returned",
  );
});

test("growth runtime preserves full GSC property, type, and query text", async () => {
  const { vytvorGrowthRuntime } = await import("./ui/growth-runtime.mjs");
  const fixture = createSeoRuntimeFixture();
  const batch = fixture.seo.gscImporty[0];
  const gscKey = "full-text-query";
  const property = 'sc-domain:<example> "quoted".invalid';
  const type = 'web<custom> "quoted"';
  const query = 'query <main> "quoted" ' + "x".repeat(250);
  batch.keys.push(gscKey);
  fixture.seo.gsc.push({
    gscKey,
    dotaz: query,
    prokliky: 29,
    zobrazeni: 290,
    pozice: 9,
    gscScope: {
      property,
      from: "2026-02-01",
      to: "2026-02-28",
      type,
    },
    gscDimensions: { query },
  });

  const runtime = vytvorGrowthRuntime(fixture.Etalon, fixture.fetchImpl);
  const result = await runtime.read("seo");
  const projected = result.seo.gsc.batches.flatMap(batch =>
    batch.properties.flatMap(owner => owner.reports.map(report => ({ owner, report }))),
  ).find(({ report }) => report.queryRows.some(row => row.clicks === 29));
  const projectedQuery = projected?.report.queryRows.find(row => row.clicks === 29);

  assert.deepEqual(
    {
      property: projected?.owner.property,
      type: projected?.report.type,
      query: projectedQuery?.dimensions.find(dimension => dimension.key === "query")?.value,
    },
    { property, type, query },
    "owner/imported GSC text remains exact instead of being sanitized or truncated",
  );
});

test("SEO GSC date rows preserve exact date-only versus extra-dimension evidence", async () => {
  const { vytvorGrowthRuntime } = await import("./ui/growth-runtime.mjs");
  const fixture = createSeoRuntimeFixture();
  const batch = fixture.seo.gscImporty[0];
  const date = "2026-01-12";
  const dateOnlyKey = "date-only-row";
  const extraDimensionsKey = "date-country-device-row";
  batch.keys.push(dateOnlyKey, extraDimensionsKey);
  fixture.seo.gscCas.push(
    {
      gscKey: dateOnlyKey,
      den: date,
      prokliky: 31,
      zobrazeni: 310,
      pozice: 5,
      gscScope: {
        property: "sc-domain:one.invalid",
        from: "2026-01-11",
        to: "2026-01-21",
        type: "web",
      },
      gscDimensions: { date },
    },
    {
      gscKey: extraDimensionsKey,
      den: date,
      prokliky: 37,
      zobrazeni: 370,
      pozice: 7,
      gscScope: {
        property: "sc-domain:one.invalid",
        from: "2026-01-11",
        to: "2026-01-21",
        type: "web",
      },
      gscDimensions: { date, country: "Canada", device: "mobile" },
    },
  );

  const runtime = vytvorGrowthRuntime(fixture.Etalon, fixture.fetchImpl);
  const result = await runtime.read("seo");
  const report = result.seo.gsc.batches[0].properties
    .find(property => property.property === "sc-domain:one.invalid")
    .reports.find(item => item.queryRows.some(row => row.clicks === 2));
  const rows = report.dateRows.filter(row => row.clicks === 31 || row.clicks === 37);
  const exactDateOnly = row => {
    if (Array.isArray(row.dimensions)) {
      const keys = row.dimensions.map(dimension =>
        typeof dimension === "string" ? dimension : dimension?.key,
      ).filter(Boolean);
      return keys.length === 1 && keys[0] === "date";
    }
    return typeof row.dateOnly === "boolean" ? row.dateOnly : null;
  };

  assert.deepEqual(
    rows.map(row => ({ clicks: row.clicks, exactDateOnly: exactDateOnly(row) })),
    [
      { clicks: 31, exactDateOnly: true },
      { clicks: 37, exactDateOnly: false },
    ],
    "a date field alone must not make Date+country/device rows eligible for date-only trends",
  );
});

test("SEO source projects canonical sync state and preserves unavailable state", async () => {
  const { vytvorGrowthRuntime } = await import("./ui/growth-runtime.mjs");
  const fixture = createSeoRuntimeFixture();
  const runtime = vytvorGrowthRuntime(fixture.Etalon, fixture.fetchImpl);
  const connected = (await runtime.read("seo")).source;
  const unavailableFixture = createSeoRuntimeFixture();
  delete unavailableFixture.Etalon.sklad;
  const unavailableRuntime = vytvorGrowthRuntime(unavailableFixture.Etalon, unavailableFixture.fetchImpl);
  const unavailable = (await unavailableRuntime.read("seo")).source;
  const syncFields = source => ({
    syncAvailable: source.syncAvailable,
    syncConnected: source.syncConnected,
    pendingChanges: source.pendingChanges,
    syncRunning: source.syncRunning,
    syncError: source.syncError,
    lastSyncAt: source.lastSyncAt,
  });

  assert.deepEqual(syncFields(connected), {
    syncAvailable: true,
    syncConnected: true,
    pendingChanges: 4,
    syncRunning: true,
    syncError: "Sync failed",
    lastSyncAt: "2026-03-01T10:15:00.000Z",
  });
  assert.deepEqual(syncFields(unavailable), {
    syncAvailable: false,
    syncConnected: null,
    pendingChanges: null,
    syncRunning: null,
    syncError: null,
    lastSyncAt: null,
  }, "a missing store API is unavailable, not a connected-but-idle sync");
});

test("SEO on-page checklist projects the canonical API instead of a duplicate list", async () => {
  const { vytvorGrowthRuntime } = await import("./ui/growth-runtime.mjs");
  const fixture = createSeoRuntimeFixture();
  fixture.seo.onpage["fixture-canonical-item"] = true;
  const runtime = vytvorGrowthRuntime(fixture.Etalon, fixture.fetchImpl);
  const result = await runtime.read("seo");

  assert.deepEqual(result.seo.onpage, [
    { id: "fixture-canonical-item", label: "Canonical-only checklist item", done: true },
  ]);
});

test("SEO route projects normalized client websites without contact data", async () => {
  const { vytvorGrowthRuntime } = await import("./ui/growth-runtime.mjs");
  const fixture = createSeoRuntimeFixture();
  const runtime = vytvorGrowthRuntime(fixture.Etalon, fixture.fetchImpl);
  const result = await runtime.read("seo");

  assert.deepEqual({
    clients: result.clients,
    normalizedInputs: fixture.clientNormalizerInputs,
    leaksContact: JSON.stringify(result.clients ?? []).includes("private@example.invalid"),
  }, {
    clients: [{ id: "client-website", name: "Client Website", website: "https://example.invalid" }],
    normalizedInputs: ["HTTP://EXAMPLE.INVALID/contact", ""],
    leaksContact: false,
  });
});


test("growth runtime guards SEO audit writes with signed-in owner access", async () => {
  const { vytvorGrowthRuntime } = await import("./ui/growth-runtime.mjs");
  const fixture = createSeoRuntimeFixture();
  const runtime = vytvorGrowthRuntime(fixture.Etalon, fixture.fetchImpl);

  await runtime.writeSeo("preklopAudit", "titulky");
  assert.equal(fixture.seo.audit.titulky, true, "the canonical SEO data changes after an authorized toggle");
  assert.equal(fixture.ownerVerified, true);
  assert.equal(fixture.auditVerifiedAtMutation, true, "the canonical mutator runs after the owner check");
  assert.deepEqual(fixture.requests.map(request => request.path), ["/rest/v1/rpc/je_nas"]);
  assert.equal(fixture.requests[0].headers.apikey, "fixture-key");
  assert.equal(fixture.requests[0].headers.Authorization, "Bearer fixture-token");

  const signedOut = createSeoRuntimeFixture({ signedIn: false });
  const signedOutRuntime = vytvorGrowthRuntime(signedOut.Etalon, signedOut.fetchImpl);
  await Promise.resolve().then(() => signedOutRuntime.writeSeo("preklopAudit", "titulky")).catch(() => {});
  assert.equal(signedOut.seo.audit.titulky, false, "a signed-out account cannot change canonical SEO data");
});

test("growth runtime rejects a GSC import when reading the file changes sessions", async () => {
  const { vytvorGrowthRuntime } = await import("./ui/growth-runtime.mjs");
  const fixture = createSeoRuntimeFixture();
  const runtime = vytvorGrowthRuntime(fixture.Etalon, fixture.fetchImpl);
  const importsBefore = fixture.seo.gscImporty.length;
  const queryRowsBefore = fixture.seo.gsc.length;
  let fileReads = 0;
  const file = {
    size: 100,
    async text() {
      fileReads++;
      fixture.setToken("changed-token");
      return "Query,Clicks,Impressions,Position\nnew query,5,50,3";
    },
  };

  await assert.rejects(
    runtime.importSeoGsc(file, {
      property: "sc-domain:one.invalid",
      from: "2026-02-01",
      to: "2026-02-28",
      type: "web",
    }),
    /session changed/i,
  );
  assert.equal(fileReads, 1, "the runtime reads the file text");
  assert.equal(fixture.ownerVerified, true, "the import uses the verified owner session");
  assert.deepEqual(fixture.requests.map(request => request.path), ["/rest/v1/rpc/je_nas"]);
  assert.equal(fixture.seo.gscImporty.length, importsBefore);
  assert.equal(fixture.seo.gsc.length, queryRowsBefore, "a stale session does not persist parsed query rows");
});
function createPublicSeoRuntimeFixture() {
  const fixture = createSeoRuntimeFixture();
  const publicModel = require("./seo-public.js");
  const rawSnapshot = {
    schema_version: 1,
    site_id: "dsak-tech",
    canonical_url: "https://www.dsak.tech/",
    state: "recorded",
    snapshot_date: "2026-10-17",
    measured_at: "2026-10-17T12:00:00Z",
    last_success_at: "2026-10-17T12:00:00Z",
    run_id: "9.1",
    source_commit: "0000000000000000000000000000000000000000",
    last_changed_at: "2026-10-17T12:00:00Z",
    method: "static-html-audit",
    method_version: "1.0.0",
    score: 87,
    coverage: { measured_pages: 3, discovered_pages: 3, failed_pages: 0 },
    categories: [
      { id: "technika", score: 87, proxy: false },
      { id: "obsah", score: 87, proxy: false },
      { id: "stranka", score: 87, proxy: false },
      { id: "schema", score: 87, proxy: false },
      { id: "rychlost", score: 87, proxy: false },
      { id: "ai", score: 87, proxy: false },
      { id: "obrazky", score: 87, proxy: false },
    ],
    findings: [{ code: "T01", severity: "vysoka", count: 1 }],
    history: [],
    privateHash: "PRIVATE PUBLIC HASH",
    rawCsv: "PRIVATE PUBLIC CSV",
  };
  let state = { snapshot: rawSnapshot, status: "ready" };
  let refreshCalls = 0;
  const listeners = new Set();
  const browserListeners = { online: new Set(), offline: new Set() };
  const browserEnvironment = {
    navigator: { onLine: false },
    addEventListener(type, listener) {
      browserListeners[type]?.add(listener);
    },
    removeEventListener(type, listener) {
      browserListeners[type]?.delete(listener);
    },
    setOnline(online) {
      this.navigator.onLine = online;
      for (const listener of browserListeners[online ? "online" : "offline"]) listener();
    },
  };
  const emitFeed = () => {
    for (const listener of listeners) listener(state);
  };
  const feed = {
    get() {
      return state;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async refresh() {
      if (!browserEnvironment.navigator.onLine) return state;
      refreshCalls++;
      state = { snapshot: rawSnapshot, status: "loading" };
      emitFeed();
      await Promise.resolve();
      state = { snapshot: rawSnapshot, status: "ready" };
      emitFeed();
      return state;
    },
  };
  fixture.Etalon.seoPublic = publicModel;
  fixture.Etalon.seoPublicFeed = feed;
  fixture.browserEnvironment = browserEnvironment;
  fixture.setFeedState = (next) => {
    state = next;
    emitFeed();
  };
  fixture.getRefreshCalls = () => refreshCalls;
  return { ...fixture, publicModel, rawSnapshot, feed };
}

test("growth SEO runtime exposes and subscribes to sanitized public feed state", async () => {
  const { vytvorGrowthRuntime } = await import("./ui/growth-runtime.mjs");
  const fixture = createPublicSeoRuntimeFixture();
  const runtime = vytvorGrowthRuntime(fixture.Etalon, fixture.fetchImpl, undefined, fixture.browserEnvironment);

  const result = await runtime.read("seo");
  assert.equal(result.publicAudit.status, "ready");
  assert.equal(result.publicAudit.online, false);
  assert.deepEqual(result.publicAudit.snapshot, fixture.publicModel.sanitize(fixture.rawSnapshot));
  assert.equal(Object.hasOwn(result.publicAudit.snapshot, "privateHash"), false);
  assert.equal(Object.hasOwn(result.publicAudit.snapshot, "rawCsv"), false);

  const updates = [];
  const unsubscribe = runtime.subscribeSeoPublic((state) => updates.push(state));
  fixture.browserEnvironment.setOnline(true);
  assert.equal(updates.at(-1).online, true);
  assert.equal(updates.at(-1).status, "ready");
  assert.equal(fixture.getRefreshCalls(), 0, "online events update state without refreshing the feed");

  const refresh = runtime.refreshSeoPublic();
  assert.equal(updates.at(-1).status, "loading", "refreshing is distinct from an available prior snapshot");
  const refreshed = await refresh;
  assert.equal(fixture.getRefreshCalls(), 1);
  assert.equal(refreshed.status, "ready");
  assert.equal(updates.at(-1).status, "ready");

  fixture.setFeedState({ snapshot: fixture.rawSnapshot, status: "error" });
  assert.equal(updates.at(-1).snapshot.score, 87, "an error can preserve the last report");
  fixture.setFeedState({ snapshot: null, status: "error" });
  assert.equal(updates.at(-1).snapshot, null, "an error without a prior report stays distinct");
  fixture.setFeedState({ snapshot: null, status: "unavailable" });
  assert.equal(updates.at(-1).status, "unavailable");
  assert.equal(updates.at(-1).snapshot, null, "unavailable with no report is explicit");

  fixture.browserEnvironment.setOnline(false);
  assert.equal(updates.at(-1).online, false);
  assert.equal(fixture.getRefreshCalls(), 1, "offline events do not create feed requests");
  const updateCount = updates.length;
  unsubscribe();
  fixture.browserEnvironment.setOnline(true);
  fixture.setFeedState({ snapshot: fixture.rawSnapshot, status: "loading" });
  assert.equal(updates.length, updateCount, "unsubscribed listeners receive no further changes");
});

test("growth SEO runtime resolves a public client audit without exposing its hash", async () => {
  const { vytvorGrowthRuntime } = await import("./ui/growth-runtime.mjs");
  const fixture = createPublicSeoRuntimeFixture();
  const privateHash = "ab".repeat(32);
  let finishDigest;
  let digestInput = "";
  const digestResult = new Promise((resolve) => {
    finishDigest = resolve;
  });
  const cryptoImpl = {
    subtle: {
      digest(algorithm, data) {
        assert.equal(algorithm, "SHA-256");
        digestInput = new TextDecoder().decode(data);
        return digestResult;
      },
    },
  };
  const web = {
    otisk: privateHash,
    stav: "ok",
    stranek: 3,
    skore: 87,
    kategorie: { technika: { skore: 90, nahrada: false, vaha: 2 } },
    nalezy: [{
      kod: "T01",
      zavaznost: "vysoka",
      text: "Unsafe <script> title",
      cesta: "/articles/1",
      oprava: "Add a useful title",
      kategorie: "technika",
      secret: "private",
    }],
    minule: { vzniklo: "2026-10-16", skore: 80 },
    drift: [{
      pravidlo: "T01",
      zavaznost: "vysoka",
      cesta: "/articles/1",
      text: "Unsafe <script> drift",
    }],
    posudek: "Review the title",
  };
  const hashes = [];
  fixture.Etalon.zvenku = {
    seoProWeb(hash) {
      hashes.push(hash);
      return hash === privateHash ? web : null;
    },
    seoMeze() {
      return { strop: 14, archiv: 60 };
    },
  };
  const runtime = vytvorGrowthRuntime(fixture.Etalon, fixture.fetchImpl, cryptoImpl);

  const resolution = runtime.resolveSeoClient("HTTPS://Client.Example..");
  assert.equal(resolution.status, "pending");
  await Promise.resolve();
  assert.equal(digestInput, "client.example");
  finishDigest(Uint8Array.from({ length: 32 }, () => 0xab).buffer);
  const resolved = await resolution;

  assert.equal(resolution.status, "client-match");
  assert.equal(resolved.status, "client-match");
  assert.equal(resolved.feedStatus, "ready");
  assert.equal(resolved.snapshotDate, fixture.rawSnapshot.snapshot_date);
  assert.deepEqual(resolved.limits, { staleAfterDays: 14, archiveAfterDays: 60 });
  assert.equal(resolved.audit.state, "ok");
  assert.equal(resolved.audit.score, 87);
  assert.equal(resolved.audit.pages, 3);
  assert.equal(resolved.audit.categories[0].id, "technika");
  assert.equal(resolved.audit.findings[0].path, "/articles/1");
  assert.equal(resolved.audit.findings[0].text.includes("<"), false);
  assert.equal(resolved.audit.drift[0].text.includes("<"), false);
  assert.equal(Object.hasOwn(resolved.audit, "otisk"), false);
  assert.equal(JSON.stringify(resolved).includes(privateHash), false);
  assert.equal(JSON.stringify(resolved).includes("PRIVATE PUBLIC HASH"), false);
  assert.equal(JSON.stringify(resolved).includes("<script>"), false);
  assert.deepEqual(hashes, [privateHash]);
});

test("growth SEO runtime reports unavailable crypto without resolving a client match", async () => {
  const { vytvorGrowthRuntime } = await import("./ui/growth-runtime.mjs");
  const fixture = createPublicSeoRuntimeFixture();
  let lookups = 0;
  fixture.Etalon.zvenku = {
    seoProWeb() {
      lookups++;
      return null;
    },
    seoMeze() {
      return { strop: 14, archiv: 60 };
    },
  };
  const runtime = vytvorGrowthRuntime(fixture.Etalon, fixture.fetchImpl, {
    subtle: {
      async digest() {
        throw new Error("crypto unavailable");
      },
    },
  });

  const resolution = runtime.resolveSeoClient("client.example");
  assert.equal(resolution.status, "pending");
  const result = await resolution;
  assert.equal(resolution.status, "crypto-error");
  assert.equal(result.status, "crypto-error");
  assert.equal(Object.hasOwn(result, "audit"), false);
  assert.equal(lookups, 0);
});
