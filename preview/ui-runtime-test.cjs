"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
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
  const income = [{ nazev: "October", popisek: "Oct", mesic: new Date(2026, 9, 1), castka: 1250 }];
  const forecast = [{ popisek: "Oct", mesic: new Date(2026, 9, 1), zustatek: 4500 }];
  const data = {
    db: { sliby: [{ splneno: false }, { splneno: true }], nabidky: [{ stav: "odeslaná" }, { stav: "přijatá" }] },
    usazeno: () => true,
    penize: () => ({ zaplaceno: 1250 }),
    vyhled: () => ({ maZustatek: true, runwayTydnu: 5, mesice: forecast }),
    zive: () => [{ id: "job" }],
    nezarazene: () => [{ id: "note" }],
    dnesObvolat: () => [{ id: "call" }],
    radarStav: () => ({ pocet: 2, prijatych: 1, kdy: "2026-10-09" }),
    rok: () => income,
    udalostiVse: () => [
      { den: "2026-10-11", nadpis: "Near event", kam: "zakazka" },
      { den: "2026-10-13", nadpis: "Unknown target", kam: "unknown" },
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
    MESICE_1: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
  };
  const Etalon = {
    data,
    ucet: { mam: () => false, kdo: () => ({ mail: "", uid: "", kdy: "" }) },
    sklad: { stav: () => ({ vazany: false, fronta: 0, kdy: "", bezi: false }) }
  };

  const snapshot = vytvorRuntime(Etalon).cti();
  assert.ok(snapshot.overview, "Home view data must be part of the runtime snapshot");
  assert.equal(snapshot.overview.paidCash, 1250);
  assert.equal(snapshot.overview.jobsInProgress, 1);
  assert.equal(snapshot.overview.runway.value, "5");
  assert.equal(snapshot.overview.inbox, 1);
  assert.equal(snapshot.overview.pending, 2);
  assert.equal(snapshot.overview.callsToday, 1);
  assert.equal(snapshot.overview.radarCount, null, "missing external findings must not be presented as zero");
  assert.equal(snapshot.overview.team, null, "missing team feed must remain unavailable");
  assert.equal(snapshot.overview.agenda.days.length, 7);
  assert.deepEqual(snapshot.overview.agenda.events.map(event => event.title), ["Near event", "Unknown target"]);
  assert.equal(snapshot.overview.agenda.events[0].route, "zakazky");
  assert.equal(snapshot.overview.agenda.events[1].route, "kalendar", "unknown event targets must retain the legacy Calendar fallback");
  assert.deepEqual(snapshot.overview.income.map(month => month.amount), [1250]);
  assert.deepEqual(snapshot.overview.forecast.map(month => month.balance), [4500]);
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
  assert.equal(fed.team.available, true);
  assert.equal(fed.team.members, 2);
  assert.equal(fed.contributions.total, 3);
  assert.equal(fed.contributions.days, 3);
  assert.deepEqual(fed.contributions.thresholds, [1, 2, 4, 8]);
  assert.deepEqual(fed.contributions.labels, ["0", "1", "2-3", "4-7", "8+"],
    "the shared grid module must own contribution-level labels");
  assert.match(fed.contributions.svg, /^<svg class="mrizka pevna"/);
  assert.equal(fed.contributions.streak, 2);
  const emptyForecast = vytvorRuntime({
    ...Etalon,
    data: { ...data, vyhled: () => ({ maZustatek: true, runwayTydnu: 5, mesice: [] }) }
  }).cti().overview;
  assert.deepEqual(emptyForecast.forecast, [], "an empty forecast series remains distinct from a missing balance");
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
    penize: () => ({ zaplaceno: 0 }),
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
