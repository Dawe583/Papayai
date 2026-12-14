/* D103 - testy pro 12-mesicni Runway Simulator a Attention Feed.
   Cisty node:test + node:assert/strict, zadna zelena ani Unicode pomlcky. */
import test from "node:test";
import assert from "node:assert/strict";
import {
  PIPELINE_PHASE_WEIGHTS,
  buildAttentionFeed,
  deriveRunwayBaseline,
  simulateRunwayScenarios,
} from "./scenarios.js";

test("PIPELINE_PHASE_WEIGHTS definuje presne pravdepodobnosti fazi 0 az 6", () => {
  assert.deepEqual(PIPELINE_PHASE_WEIGHTS, {
    0: 0.15,
    1: 0.25,
    2: 0.4,
    3: 0.6,
    4: 0.75,
    5: 0.9,
    6: 0.95,
  });
});

test("runway: importovane vydaje jsou v CZK, chybejici kurz nepredstira dalsi mesic", () => {
  const payments = [
    { amount: 5000, direction: "credit", date: "2026-03-01" },
    { amount: 40, direction: "debit", date: "2026-03-12", data: { mena: "EUR", kurzCzk: 25 } },
    { castka: -400, datum: "2026-02-12", mena: "USD" },
  ];
  assert.deepEqual(deriveRunwayBaseline(payments, "2026-03-13"), { startingCash: 4000, monthlyBurn: 1000 });
});

test("simulateRunwayScenarios: prazdny vstup vraci 12 mesicnich bodu pro kazdy scenar", () => {
  const res = simulateRunwayScenarios({ today: "2026-11-19" });
  assert.equal(res.months, 12);
  assert.equal(res.startingCash, 0);
  assert.equal(res.monthlyBurn, 0);

  for (const key of ["conservative", "realistic", "ambitious"]) {
    assert.equal(res[key].points.length, 12);
    assert.equal(res[key].endingCash, 0);
    assert.equal(res[key].zeroCashMonth, 1);
  }
});

test("simulateRunwayScenarios: conservative pocita ubytek burn a otevrene faktury bez 90d+ proslych", () => {
  const invoices = [
    /* Splatna do 30 dnu -> zapocte se v M1 */
    { id: "i1", castka: 40000, stav: "unpaid", splatnost: "2026-12-05" },
    /* Splatna za 45 dnu -> zapocte se v M2 */
    { id: "i2", castka: 30000, stav: "unpaid", splatnost: "2027-01-03" },
    /* Prosla 20 dnu (< 90d) -> zapocte se v M1 */
    { id: "i3", castka: 10000, stav: "unpaid", splatnost: "2026-10-30" },
    /* Prosla presne 90 dnu -> ignoruje se jako nedobytna */
    { id: "i4", castka: 500000, stav: "unpaid", splatnost: "2026-08-21" },
    /* Uz zaplacena -> ignoruje se */
    { id: "i5", castka: 200000, stav: "paid", splatnost: "2026-12-01" },
    /* Smazana -> ignoruje se */
    { id: "i6", castka: 300000, stav: "unpaid", splatnost: "2026-12-01", smazano: true },
  ];

  const res = simulateRunwayScenarios({
    startingCash: 100000,
    monthlyBurn: 30000,
    invoices,
    jobs: [],
    extraMonthlyRevenue: 0,
    today: "2026-11-19",
  });

  /* M1: 100k + 40k + 10k - 30k = 120k */
  assert.equal(res.conservative.points[0].cash, 120000);
  /* M2: 120k + 30k - 30k = 120k */
  assert.equal(res.conservative.points[1].cash, 120000);
  /* M3: 90k, M4: 60k, M5: 30k, M6: 0 -> zeroCashMonth === 6 */
  assert.equal(res.conservative.points[5].cash, 0);
  assert.equal(res.conservative.zeroCashMonth, 6);
  /* M12: 120k - 10 * 30k = -180k */
  assert.equal(res.conservative.endingCash, -180000);
});

test("simulateRunwayScenarios: realistic prida vazenou pipeline a ambitious prida extraMonthlyRevenue", () => {
  const jobs = [
    { id: "j0", faze: 0, cena: 100000, termin: "2026-12-01" }, // 15% = 15k (M1)
    { id: "j1", faze: 1, cena: 100000, termin: "2026-12-01" }, // 25% = 25k (M1)
    { id: "j2", faze: 2, cena: 100000, termin: "2027-01-05" }, // 40% = 40k (M2)
    { id: "j3", faze: 3, cena: 100000, termin: "2027-01-05" }, // 60% = 60k (M2)
    { id: "j4", faze: 4, cena: 100000, termin: "2027-02-10" }, // 75% = 75k (M3)
    { id: "j5", faze: 5, cena: 100000, termin: "2027-02-10" }, // 90% = 90k (M3)
    { id: "j6", faze: 6, cena: 100000, termin: "2027-03-10" }, // 95% = 95k (M4)
    /* Ignorovane: Care (faze 7), hotova nebo smazana */
    { id: "j7", faze: 7, cena: 100000, termin: "2026-12-01" },
    { id: "j8", faze: 3, cena: 100000, hotovo: true, termin: "2026-12-01" },
    { id: "j9", faze: 4, cena: 100000, smazano: true, termin: "2026-12-01" },
  ];

  const res = simulateRunwayScenarios({
    startingCash: 50000,
    monthlyBurn: 20000,
    jobs,
    invoices: [],
    extraMonthlyRevenue: 15000,
    today: "2026-11-19",
  });

  const weightedTotal = 15000 + 25000 + 40000 + 60000 + 75000 + 90000 + 95000; // 400,000
  assert.equal(res.conservative.endingCash, 50000 - 12 * 20000); // -190,000
  assert.equal(res.conservative.zeroCashMonth, 3); // M1: 30k, M2: 10k, M3: -10k

  assert.equal(res.realistic.endingCash, res.conservative.endingCash + weightedTotal); // 210,000
  assert.equal(res.realistic.zeroCashMonth, null);

  assert.equal(res.ambitious.endingCash, res.realistic.endingCash + 12 * 15000); // 390,000
  assert.equal(res.ambitious.zeroCashMonth, null);
});

test("deriveRunwayBaseline: pocita startingCash a prumerny monthlyBurn z plateb", () => {
  const payments = [
    { id: "p1", castka: 300000, druh: "income", zaplaceno: "2026-08-10" },
    { id: "p2", castka: -30000, druh: "expense", zaplaceno: "2026-09-15" },
    { id: "p3", castka: -45000, druh: "expense", zaplaceno: "2026-10-15" },
    { id: "p4", castka: -15000, druh: "expense", zaplaceno: "2026-11-05" },
    { id: "p5", castka: 999999, druh: "income", zaplaceno: "2026-11-10", smazano: true },
  ];

  const base = deriveRunwayBaseline(payments, "2026-11-19");
  assert.equal(base.startingCash, 210000);
  /* Posledni 3 mesice (09, 10, 11): (30k + 45k + 15k) / 3 = 30,000 */
  assert.equal(base.monthlyBurn, 30000);
});

test("buildAttentionFeed: sestavi a seradi upozorneni podle nalhavosti vcetne tras", () => {
  const today = "2026-11-19";
  const feed = buildAttentionFeed({
    today,
    deadlines: [
      { id: "d1", text: "Send contract", deadline: "2026-11-16", hotovo: false },
      { id: "d2", text: "Call client", deadline: "2026-11-19", hotovo: false },
      { id: "d3", text: "Future task", deadline: "2026-11-25", hotovo: false },
      { id: "d4", text: "Done overdue", deadline: "2026-11-10", hotovo: true },
      { id: "d5", text: "Deleted", deadline: "2026-11-10", hotovo: false, smazano: true },
    ],
    invoices: [
      { id: "inv1", cislo: "2026-011", castka: 25000, stav: "unpaid", splatnost: "2026-11-01" },
      { id: "inv2", cislo: "2026-012", castka: 15000, stav: "paid", splatnost: "2026-11-01" },
      { id: "inv3", cislo: "2026-013", castka: 18000, stav: "unpaid", splatnost: "2026-11-25" },
    ],
    promises: [
      { id: "pr1", text: "Share Figma link", komu: "Eva", termin: "2026-11-15", splneno: null },
      { id: "pr2", text: "Fulfilled promise", termin: "2026-11-10", splneno: "2026-11-11" },
    ],
    marketAlerts: [
      { id: "a1", coinId: "bitcoin", symbol: "BTC", direction: "above", target: 95000, triggered: true, triggeredPrice: 96200 },
      { id: "a2", coinId: "ethereum", symbol: "ETH", direction: "below", target: 2500, triggered: false },
    ],
  });

  /* 6 polozek: 5 puvodnich + deadline d3 (6 dni dopredu) v due-soon oknu.
     inv3 (6 dni) je mimo invoice due-soon okno 0-5 dni - zadna polozka navic. */
  assert.equal(feed.length, 6);
  assert.equal(feed[0].severity, "high");
  assert.equal(feed[1].severity, "high");

  const types = new Set(feed.map((item) => item.type));
  assert.ok(types.has("deadline_overdue"));
  assert.ok(types.has("deadline_today"));
  assert.ok(types.has("deadline_due_soon"));
  assert.ok(types.has("invoice_overdue"));
  assert.ok(types.has("promise_overdue"));
  assert.ok(types.has("market_alert"));

  const overdueTask = feed.find((item) => item.type === "deadline_overdue");
  assert.equal(overdueTask.severity, "high");
  assert.equal(overdueTask.route, "tasks");
  assert.deepEqual(overdueTask.intent, { type: "openTask", taskId: "d1" });

  const todayTask = feed.find((item) => item.type === "deadline_today");
  assert.equal(todayTask.severity, "medium");
  assert.equal(todayTask.route, "tasks");

  const overdueInv = feed.find((item) => item.type === "invoice_overdue");
  assert.equal(overdueInv.severity, "high");
  assert.equal(overdueInv.route, "cash");
  assert.deepEqual(overdueInv.intent, { type: "openInvoice", invoiceId: "inv1" });

  const overduePromise = feed.find((item) => item.type === "promise_overdue");
  assert.equal(overduePromise.route, "tasks");
  assert.deepEqual(overduePromise.intent, { type: "openPromise", promiseId: "pr1" });

  const marketItem = feed.find((item) => item.type === "market_alert");
  assert.equal(marketItem.route, "watchlist");
  assert.deepEqual(marketItem.intent, { type: "openAlert", alertId: "a1", coinId: "bitcoin" });
});

test("buildAttentionFeed: integrity findings - orphan platba a duplicitni cislo jsou high severity", () => {
  const feed = buildAttentionFeed({
    invoices: [
      { id: "i1", cislo: "2026-01", castka: 5000, vystaveno: "2026-11-01", splatnost: "2026-12-01", zaplaceno: null },
      { id: "i2", cislo: "2026-01", castka: 5000, vystaveno: "2026-11-02", splatnost: "2026-12-02", zaplaceno: null },
    ],
    payments: [
      { id: "p1", castka: 1200, druh: "income", zaplaceno: "2026-12-01", faktura: "i-deleted" },
    ],
  });
  const orphan = feed.find((it) => it.type === "integrity_orphan_payment");
  assert.ok(orphan, "orphan platba je v feedu");
  assert.equal(orphan.severity, "high");
  const dup = feed.find((it) => it.type === "integrity_duplicate_invoice");
  assert.ok(dup, "duplicitni cislo je v feedu");
  assert.equal(dup.severity, "high");
  assert.ok(dup.title.includes("2026-01"));
});

test("buildAttentionFeed: preplatek a paid-before-issued jsou medium s openInvoice intent", () => {
  const feed = buildAttentionFeed({
    invoices: [
      { id: "i1", cislo: "2026-07", castka: 5000, vystaveno: "2026-11-01", zaplaceno: null },
      { id: "i2", cislo: "2026-08", castka: 3000, vystaveno: "2026-12-05", zaplaceno: "2026-12-01", stav: "paid" },
    ],
    payments: [
      { id: "p1", castka: 6000, druh: "income", zaplaceno: "2026-12-01", data: { faktura: "i1" } },
    ],
  });
  const over = feed.find((it) => it.type === "integrity_overpaid_invoice");
  assert.ok(over, "preplatek je v feedu");
  assert.equal(over.severity, "medium");
  assert.deepEqual(over.intent, { type: "openInvoice", invoiceId: "i1" });
  const chrono = feed.find((it) => it.type === "integrity_paid_before_issued");
  assert.ok(chrono, "chronologie je v feedu");
  assert.equal(chrono.severity, "medium");
});

test("buildAttentionFeed: cista data nepridaji zadne integrity polozky", () => {
  const feed = buildAttentionFeed({
    invoices: [{ id: "i1", cislo: "2026-01", castka: 5000, vystaveno: "2026-11-01", zaplaceno: "2026-11-20", stav: "paid" }],
    payments: [{ id: "p1", castka: 5000, druh: "income", zaplaceno: "2026-11-20", data: { faktura: "i1" } }],
  });
  assert.equal(feed.filter((it) => String(it.type).startsWith("integrity_")).length, 0);
});

test("buildAttentionFeed: invoice due soon - proaktivni okno 0-5 dni, disjunktni s overdue", () => {
  const base = { deadlines: [], promises: [], payments: [] };
  const mk = (id, due, extra = {}) => ({
    id, cislo: "FA-" + id, castka: 5000, splatnost: due, zaplaceno: null, vystaveno: "2026-12-01", ...extra,
  });
  const feed = buildAttentionFeed({
    ...base,
    invoices: [
      mk("today", "2026-12-10"),       // due today -> high
      mk("soon", "2026-12-13"),        // 3d -> medium
      mk("far", "2026-12-20"),         // 10d -> mimo okno
      mk("overdue", "2026-12-05"),     // overdue -> jiny typ
      mk("paid", "2026-12-11", { zaplaceno: "2026-12-08" }), // zaplacena -> nic
    ],
  }, { today: "2026-12-10" });
  const dueSoon = feed.filter((it) => it.type === "invoice_due_soon");
  const overdue = feed.filter((it) => it.type === "invoice_overdue");
  assert.equal(dueSoon.length, 2, "today + soon, ne far/paid");
  assert.equal(overdue.length, 1, "overdue zustava v overdue typu");
  const todayItem = dueSoon.find((it) => String(it.id).includes("today"));
  const soonItem = dueSoon.find((it) => String(it.id).includes("soon") && !String(it.id).includes("overdue"));
  assert.equal(todayItem.severity, "high", "due today je high");
  assert.equal(soonItem.severity, "medium", "due in 3d je medium");
  assert.ok(todayItem.detail.includes("due today"), todayItem.detail);
  assert.ok(soonItem.detail.includes("due in 3d"), soonItem.detail);
});

test("buildAttentionFeed: unbilled aging - sessions starsi 30+ dni, cerstve ne", () => {
  const jobs = [
    {
      id: "j-old", nazev: "Stara zakazka", smazano: false,
      data: { sessions: [{ id: "s1", minutes: 300, startedAt: "2026-10-15T10:00:00Z" }], hourlyRate: 1000 },
    },
    {
      id: "j-fresh", nazev: "Cerstva zakazka", smazano: false,
      data: { sessions: [{ id: "s2", minutes: 300, startedAt: "2026-12-05T10:00:00Z" }], hourlyRate: 1000 },
    },
    {
      id: "j-billed", nazev: "Vyfakturovana", smazano: false,
      data: { sessions: [{ id: "s3", minutes: 300, startedAt: "2026-10-15T10:00:00Z", billedInvoiceId: "inv-1" }], hourlyRate: 1000 },
    },
  ];
  const feed = buildAttentionFeed({ deadlines: [], promises: [], invoices: [], payments: [], jobs }, { today: "2026-12-10" });
  const aging = feed.filter((it) => it.type === "unbilled_aging");
  assert.equal(aging.length, 1, "jen stara nefakturovana zakazka");
  assert.equal(aging[0].intent.jobId, "j-old");
  assert.equal(aging[0].severity, "medium", "56 dni = medium (pod 60)");
  assert.ok(aging[0].detail.includes("5h unbilled"), aging[0].detail);
  assert.ok(aging[0].detail.includes("CZK\u00a05,000"), aging[0].detail);
});

test("buildAttentionFeed: VAT threshold watchdog - warning/high podle blizkosti limitu, platce vynechan", () => {
  const mk = (id, castka, datum) => ({
    id, castka, druh: "income", zaplaceno: datum, smazano: false,
  });
  /* 1.7M za poslednich 12 mesicu = 85% limitu -> warning. */
  const payments = [
    mk("p1", 900000, "2026-06-15"),
    mk("p2", 800000, "2026-09-20"),
  ];
  const base = { deadlines: [], promises: [], invoices: [], jobs: [] };
  const feed = buildAttentionFeed({ ...base, payments }, { today: "2026-12-10" });
  const vat = feed.filter((it) => it.type === "vat_threshold");
  assert.equal(vat.length, 1, "85% limitu -> polozka v feedu");
  assert.equal(vat[0].severity, "medium");
  assert.ok(vat[0].detail.includes("rolling 12m turnover"), vat[0].detail);

  /* Platce DPH: zadna polozka - uz je registrovany. */
  const feedPayer = buildAttentionFeed({ ...base, payments, vatPayer: true }, { today: "2026-12-10" });
  assert.equal(feedPayer.filter((it) => it.type === "vat_threshold").length, 0, "platce vynechan");

  /* 2.1M = exceeded -> high severity. */
  const over = [mk("p3", 2100000, "2026-08-10")];
  const feedOver = buildAttentionFeed({ ...base, payments: over }, { today: "2026-12-10" });
  const vatOver = feedOver.filter((it) => it.type === "vat_threshold");
  assert.equal(vatOver.length, 1);
  assert.equal(vatOver[0].severity, "high");
  assert.equal(vatOver[0].title, "VAT registration required");

  /* Nizky obrat: zadna polozka. */
  const low = [mk("p4", 500000, "2026-08-10")];
  const feedLow = buildAttentionFeed({ ...base, payments: low }, { today: "2026-12-10" });
  assert.equal(feedLow.filter((it) => it.type === "vat_threshold").length, 0);
});

test("buildAttentionFeed: deadline due-soon okno 1-7 dni, severity 2d prah", () => {
  const feed = buildAttentionFeed({
    deadlines: [
      { id: "d-tight", text: "Zitra", deadline: "2026-12-11", hotovo: false },
      { id: "d-week", text: "Za tyden", deadline: "2026-12-17", hotovo: false },
      { id: "d-far", text: "Daleko", deadline: "2026-12-25", hotovo: false },
    ],
    invoices: [], promises: [], payments: [], jobs: [],
  }, { today: "2026-12-10" });
  const soon = feed.filter((it) => it.type === "deadline_due_soon");
  assert.equal(soon.length, 2, "1-7 dni, ne dal");
  const tight = soon.find((it) => it.title === "Zitra");
  const week = soon.find((it) => it.title === "Za tyden");
  assert.equal(tight.severity, "high", "1 den = high");
  assert.equal(week.severity, "medium", "7 dni = medium");
  assert.deepEqual(tight.intent, { type: "openTask", taskId: "d-tight" });
});

test("buildAttentionFeed: promise due-soon okno 0-3 dni vcetne due today", () => {
  const feed = buildAttentionFeed({
    deadlines: [], invoices: [], payments: [], jobs: [],
    promises: [
      { id: "p-today", text: "Dnes", komu: "Eva", termin: "2026-12-10", splneno: null },
      { id: "p-soon", text: "Za 2 dny", termin: "2026-12-12", splneno: null },
      { id: "p-far", text: "Za 10 dni", termin: "2026-12-20", splneno: null },
      { id: "p-overdue", text: "Po terminu", termin: "2026-12-08", splneno: null },
      { id: "p-done", text: "Splneny", termin: "2026-12-10", splneno: "2026-12-09" },
    ],
  }, { today: "2026-12-10" });
  const soon = feed.filter((it) => it.type === "promise_due_soon");
  const overdue = feed.filter((it) => it.type === "promise_overdue");
  assert.equal(soon.length, 2, "today + 2d, ne 10d/done");
  assert.equal(overdue.length, 1, "overdue zustava zvlast");
  const todayItem = soon.find((it) => it.title === "Dnes");
  assert.equal(todayItem.severity, "high");
  assert.ok(todayItem.detail.includes("To Eva"), todayItem.detail);
  assert.ok(todayItem.detail.includes("due today"), todayItem.detail);
});

test("buildAttentionFeed: cash crunch - projektovany zaporny zustatek je high severity", () => {
  const base = { deadlines: [], promises: [], invoices: [], jobs: [], payments: [] };
  const subscriptions = [{ id: "s1", dalsi: "2026-12-15", castka: 3000, data: { cyklus: "monthly" } }];

  /* Kladny cashflow: zadna polozka. */
  const okFeed = buildAttentionFeed({ ...base, subscriptions, cashForecast: { openingBalances: { CZK: 50000 }, estimates: [] } }, { today: "2026-12-10" });
  assert.equal(okFeed.filter((it) => it.type === "cash_crunch").length, 0);

  /* Zaporny v horizontu: polozka s datem tydne. */
  const feed = buildAttentionFeed({ ...base, subscriptions, cashForecast: { openingBalances: { CZK: 5000 }, estimates: [] } }, { today: "2026-12-10" });
  const crunch = feed.filter((it) => it.type === "cash_crunch");
  assert.equal(crunch.length, 1);
  assert.equal(crunch[0].severity, "high");
  assert.equal(crunch[0].route, "cash");
  assert.ok(crunch[0].date >= "2026-12-10", crunch[0].date);

  /* Bez opening balance zadna polozka - vypocet nema smysl. */
  const noBalance = buildAttentionFeed({ ...base, subscriptions, cashForecast: { openingBalances: {}, estimates: [] } }, { today: "2026-12-10" });
  assert.equal(noBalance.filter((it) => it.type === "cash_crunch").length, 0);
  const noInput = buildAttentionFeed({ ...base, subscriptions }, { today: "2026-12-10" });
  assert.equal(noInput.filter((it) => it.type === "cash_crunch").length, 0);
});

test("buildAttentionFeed: budget over - jen 100%+ utracene kategorie, warning pasmo ne", () => {
  const month = "2026-12";
  const base = { deadlines: [], promises: [], invoices: [], jobs: [] };
  const payments = [
    { id: "e1", castka: 2500, druh: "expense", zaplaceno: month + "-05", data: { typ: "expense", kategorie: "software" }, smazano: false },
    { id: "e2", castka: 2500, druh: "expense", zaplaceno: month + "-06", data: { typ: "expense", kategorie: "meals" }, smazano: false },
  ];
  const budgets = { software: 2000, meals: 3000 };
  const feed = buildAttentionFeed({ ...base, payments, budgets }, { today: "2026-12-10" });
  const over = feed.filter((it) => it.type === "budget_over");
  assert.equal(over.length, 1, "jen software (125%), meals 83% je warning pasmo - v feedu ne");
  assert.equal(over[0].severity, "medium");
  assert.equal(over[0].route, "insights");
  assert.ok(over[0].title.includes("Software"), over[0].title);

  /* Bez budgets inputu zadna polozka. */
  const noBudgets = buildAttentionFeed({ ...base, payments }, { today: "2026-12-10" });
  assert.equal(noBudgets.filter((it) => it.type === "budget_over").length, 0);
});

test("buildAttentionFeed: backup risk - never high, stale medium, fresh/no-data nic", () => {
  const base = { deadlines: [], promises: [], invoices: [], jobs: [], payments: [] };

  const never = buildAttentionFeed({ ...base, backupVerdikt: { state: "never", daysSince: null } }, { today: "2026-12-10" });
  const riskNever = never.filter((it) => it.type === "backup_risk");
  assert.equal(riskNever.length, 1);
  assert.equal(riskNever[0].severity, "high");
  assert.equal(riskNever[0].route, "settings");

  const stale = buildAttentionFeed({ ...base, backupVerdikt: { state: "stale", daysSince: 20 } }, { today: "2026-12-10" });
  const riskStale = stale.filter((it) => it.type === "backup_risk");
  assert.equal(riskStale.length, 1);
  assert.equal(riskStale[0].severity, "medium");
  assert.ok(riskStale[0].title.includes("20"), riskStale[0].title);

  const fresh = buildAttentionFeed({ ...base, backupVerdikt: { state: "fresh", daysSince: 1 } }, { today: "2026-12-10" });
  assert.equal(fresh.filter((it) => it.type === "backup_risk").length, 0);

  const noData = buildAttentionFeed({ ...base, backupVerdikt: { state: "no-data", daysSince: null } }, { today: "2026-12-10" });
  assert.equal(noData.filter((it) => it.type === "backup_risk").length, 0);

  const missing = buildAttentionFeed(base, { today: "2026-12-10" });
  assert.equal(missing.filter((it) => it.type === "backup_risk").length, 0);
});

test("buildAttentionFeed: zapomenuty timer 8h+ medium, 24h+ high, cerstvy nic", () => {
  const mkJob = (id, hoursAgo) => ({
    id, nazev: "Job " + id, smazano: false,
    data: { timerStartedAt: new Date(Date.now() - hoursAgo * 3600000).toISOString() },
  });
  const base = { deadlines: [], promises: [], invoices: [], payments: [] };
  const feed = buildAttentionFeed({
    ...base,
    jobs: [
      mkJob("fresh", 2),
      mkJob("long", 10),
      mkJob("overnight", 30),
      { id: "notimer", nazev: "Bez timeru", smazano: false, data: {} },
    ],
  }, { today: "2026-12-10" });
  const timers = feed.filter((it) => it.type === "timer_forgotten");
  assert.equal(timers.length, 2, "jen 10h a 30h, ne 2h/bez timeru");
  const long = timers.find((it) => it.intent.jobId === "long");
  const overnight = timers.find((it) => it.intent.jobId === "overnight");
  assert.equal(long.severity, "medium");
  assert.equal(overnight.severity, "high");
  assert.deepEqual(long.intent, { type: "openJob", jobId: "long" });
  assert.ok(long.detail.includes("forgotten"), long.detail);
});

test("buildAttentionFeed: invoice amounts use remaining and native currency", () => {
  const feed = buildAttentionFeed({
    today: "2026-12-09",
    invoices: [
      { id: "eur-part", cislo: "EUR-1", castka: 100, mena: "EUR", stav: "unpaid", splatnost: "2026-12-01", data: { mena: "EUR" } },
      { id: "eur-covered", cislo: "EUR-2", castka: 100, mena: "EUR", stav: "unpaid", splatnost: "2026-12-01", data: { mena: "EUR" } },
      { id: "eur-untouched", cislo: "EUR-3", castka: 100, mena: "EUR", stav: "unpaid", splatnost: "2026-12-01", data: { mena: "EUR", kurzCzk: 25 } },
    ],
    payments: [
      { id: "p1", castka: 40, mena: "EUR", zaplaceno: "2026-12-02", data: { faktura: "eur-part", mena: "EUR" } },
      { id: "p2", castka: 100, mena: "EUR", zaplaceno: "2026-12-02", data: { faktura: "eur-covered", mena: "EUR" } },
    ],
  });
  const part = feed.find((it) => it.type === "invoice_overdue" && it.intent.invoiceId === "eur-part");
  assert.ok(part);
  assert.match(part.detail, /€60/);
  assert.doesNotMatch(part.detail, /€100/);
  assert.doesNotMatch(part.detail, /late interest/);
  assert.equal(feed.some((it) => it.type === "invoice_overdue" && it.intent.invoiceId === "eur-covered"), false);
  const untouched = feed.find((it) => it.type === "invoice_overdue" && it.intent.invoiceId === "eur-untouched");
  assert.ok(untouched);
  assert.match(untouched.detail, /€100/);
  assert.match(untouched.detail, /late interest/);
});

test("buildAttentionFeed: due-soon invoice uses remaining and native currency", () => {
  const feed = buildAttentionFeed({
    today: "2026-12-09",
    invoices: [{ id: "eur-soon", cislo: "EUR-4", castka: 100, mena: "EUR", stav: "unpaid", splatnost: "2026-12-12", data: { mena: "EUR" } }],
    payments: [{ id: "p3", castka: 40, mena: "EUR", zaplaceno: "2026-12-02", data: { faktura: "eur-soon", mena: "EUR" } }],
  });
  const row = feed.find((it) => it.type === "invoice_due_soon");
  assert.ok(row);
  assert.match(row.detail, /€60/);
  assert.doesNotMatch(row.detail, /€100/);
});

test("buildAttentionFeed: integrity amounts use native currency", () => {
  const feed = buildAttentionFeed({
    invoices: [{ id: "i1", cislo: "EUR-1", castka: 100, mena: "EUR", vystaveno: "2026-11-01", splatnost: "2026-12-01", data: { mena: "EUR" } }],
    payments: [
      { id: "p1", castka: 120, mena: "EUR", druh: "income", zaplaceno: "2026-12-01", data: { faktura: "i1", mena: "EUR" } },
      { id: "p2", castka: 3000, mena: "EUR", druh: "income", zaplaceno: "2026-12-01", data: { faktura: "i999", mena: "EUR" } },
    ],
  });
  const over = feed.find((it) => it.type === "integrity_overpaid_invoice");
  assert.ok(over);
  assert.match(over.detail, /€120/);
  assert.match(over.detail, /€100/);
  assert.match(over.detail, /€20/);
  assert.doesNotMatch(over.detail, /CZK/);
  const orphan = feed.find((it) => it.type === "integrity_orphan_payment");
  assert.ok(orphan);
  assert.match(orphan.detail, /€3/);
  assert.doesNotMatch(orphan.detail, /CZK/);
});
