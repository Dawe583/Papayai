/* D107 - testy pro Executive Monthly Business Report (report.js).
   Overuji agregaci skutecnych dat, cisty Markdown a zakazane pomlcky. */
import test from "node:test";
import assert from "node:assert/strict";
import {
  buildMonthlyExecutiveReport,
  formatExecutiveReportMarkdown,
} from "./report.js";

const SAMPLE_DATA = {
  clients: [
    { id: "c1", jmeno: "Acme Studio" },
    { id: "c2", jmeno: "Nordic Labs" },
    { id: "c3", jmeno: "Orbit Media" },
    { id: "c4", jmeno: "Deleted Client", smazano: true },
  ],
  jobs: [
    {
      id: "j1",
      nazev: "Brand Redesign",
      klient: "c1",
      faze: 6,
      cena: 80000,
      created_at: "2026-04-02T10:00:00Z",
      zmeneno: "2026-04-20T12:00:00Z",
      data: {
        sessions: [
          { id: "s1", minutes: 600, startedAt: "2026-04-05T09:00:00Z" },
          { id: "s2", minutes: 300, startedAt: "2026-03-28T09:00:00Z" },
        ],
      },
    },
    {
      id: "j2",
      nazev: "Mobile App UI",
      klient: "c2",
      faze: 3,
      cena: 120000,
      created_at: "2026-04-10T10:00:00Z",
      data: {
        sessions: [{ id: "s3", minutes: 300, startedAt: "2026-04-12T10:00:00Z" }],
      },
    },
    {
      id: "j3",
      nazev: "Old Pipeline",
      klient: "c3",
      faze: 2,
      cena: 45000,
      created_at: "2026-03-01T10:00:00Z",
    },
    {
      id: "j4",
      nazev: "Deleted Job",
      klient: "c1",
      faze: 1,
      cena: 999999,
      smazano: true,
    },
  ],
  payments: [
    {
      id: "p1",
      castka: 80000,
      druh: "income",
      zaplaceno: "2026-04-21",
      zakazka: "j1",
      cislo: "2026-001",
      data: { faktura: "i1", typ: "income" },
    },
    {
      id: "p2",
      castka: 50000,
      druh: "income",
      zaplaceno: "2026-04-25",
      zakazka: "j2",
    },
    {
      id: "p3",
      castka: -30000,
      druh: "expense",
      zaplaceno: "2026-04-15",
    },
    {
      id: "p4",
      castka: 40000,
      druh: "income",
      zaplaceno: "2026-03-20",
      zakazka: "j3",
    },
    {
      id: "p5",
      castka: 500000,
      druh: "income",
      zaplaceno: "2026-04-26",
      smazano: true,
    },
  ],
  invoices: [
    {
      id: "i1",
      cislo: "2026-001",
      klient: "c1",
      zakazka: "j1",
      castka: 80000,
      stav: "paid",
      vystaveno: "2026-04-05",
      zaplaceno: "2026-04-21",
    },
    {
      id: "i2",
      cislo: "2026-002",
      klient: "c3",
      zakazka: "j3",
      castka: 45000,
      stav: "unpaid",
      vystaveno: "2026-04-01",
      splatnost: "2026-04-15",
    },
    {
      id: "i3",
      cislo: "2026-003",
      klient: "c2",
      castka: 25000,
      stav: "unpaid",
      vystaveno: "2026-04-20",
      splatnost: "2026-05-10",
    },
  ],
};

test("buildMonthlyExecutiveReport: computes accurate monthly KPIs, pipeline, invoices, clients, and focus metrics", () => {
  const report = buildMonthlyExecutiveReport({
    data: SAMPLE_DATA,
    month: "2026-04",
    companyProfile: {
      companyName: "Papayai Studio",
      ico: "12345678",
      defaultRateCzk: 2000,
    },
    taxMode: "pct_20",
    today: "2026-04-28",
  });

  assert.equal(report.month, "2026-04");
  assert.equal(report.income, 130000);
  assert.equal(report.expenses, 30000);
  assert.equal(report.netProfit, 100000);
  assert.equal(report.marginPct, 76.9);

  // YTD up to 2026-04: income 170000, expense 30000, net 140000 -> 20% = 28000, spendable = 112000
  assert.equal(report.taxReserve, 28000);
  assert.equal(report.spendableCash, 112000);

  // Active pipeline: j2 (120000) + j3 (45000) = 165000
  assert.equal(report.activePipelineValue, 165000);
  assert.equal(report.completedJobsCount, 1);
  assert.equal(report.newJobsCount, 2);

  // Open invoices: i2 (45000, overdue on 2026-04-28) + i3 (25000, current) = 70000
  assert.equal(report.openInvoicesTotal, 70000);
  assert.equal(report.overdueInvoicesCount, 1);

  // Focus hours in 2026-04: 600 + 300 = 900m = 15h; effective rate = 130000 / 15 = 8667
  assert.equal(report.focusHours, 15);
  assert.equal(report.effectiveHourlyRate, 8667);

  // Top clients: c1 (80000 paid), c2 (50000 paid), c3 (45000 invoiced)
  assert.equal(report.topClients.length, 3);
  assert.equal(report.topClients[0].name, "Acme Studio");
  assert.equal(report.topClients[0].paid, 80000);
  assert.equal(report.topClients[1].name, "Nordic Labs");
  assert.equal(report.topClients[1].paid, 50000);
  assert.equal(report.topClients[2].name, "Orbit Media");
  assert.equal(report.topClients[2].invoiced, 45000);
});

test("mesicni vykaz, klient a danova rezerva vychazeji ze stejne korunove platby", () => {
  const payments = [
    { klient: "a", castka: 100, zaplaceno: "2026-04-15", data: { mena: "EUR", castkaCzk: 2500 } },
    { druh: "vydaj", castka: 20, zaplaceno: "2026-04-15", data: { mena: "USD", castkaCzk: -500 } },
  ];
  const report = buildMonthlyExecutiveReport({ data: { payments }, month: "2026-04", today: "2026-04-30", taxMode: "pct_20" });
  assert.equal(report.topClients[0].paid, 2500);
  assert.equal(report.netProfit, 2000);
  assert.equal(report.taxReserve, 400);
});

test("buildMonthlyExecutiveReport: platba visici jen na fakture patri klientovi faktury", () => {
  const report = buildMonthlyExecutiveReport({
    data: {
      clients: [{ id: "c1", jmeno: "Acme Studio" }],
      jobs: [],
      invoices: [
        {
          id: "i1",
          cislo: "2026/001",
          klient: "c1",
          castka: 30000,
          stav: "paid",
          vystaveno: "2026-04-02",
          zaplaceno: "2026-04-10",
        },
      ],
      payments: [
        { id: "p1", castka: 30000, zaplaceno: "2026-04-10", data: { faktura: "i1" } },
      ],
    },
    month: "2026-04",
    taxMode: "pct_20",
    today: "2026-04-28",
  });

  assert.equal(report.topClients.length, 1);
  assert.equal(report.topClients[0].clientId, "c1");
  assert.equal(report.topClients[0].name, "Acme Studio");
  /* Platba i zaplacena faktura patri stejnemu klientovi - nesmi se scitat dvakrat. */
  assert.equal(report.topClients[0].paid, 30000);
});

test("buildMonthlyExecutiveReport: empty data produces zeros and null rates without NaN", () => {
  const report = buildMonthlyExecutiveReport({
    data: {},
    month: "2026-04",
    taxMode: "pct_20",
    today: "2026-04-28",
  });

  assert.equal(report.income, 0);
  assert.equal(report.expenses, 0);
  assert.equal(report.netProfit, 0);
  assert.equal(report.marginPct, null);
  assert.equal(report.taxReserve, 0);
  assert.equal(report.spendableCash, 0);
  assert.equal(report.activePipelineValue, 0);
  assert.equal(report.completedJobsCount, 0);
  assert.equal(report.newJobsCount, 0);
  assert.equal(report.openInvoicesTotal, 0);
  assert.equal(report.overdueInvoicesCount, 0);
  assert.deepEqual(report.topClients, []);
  assert.equal(report.focusHours, 0);
  assert.equal(report.effectiveHourlyRate, null);
});

test("formatExecutiveReportMarkdown: generates clean Obsidian/Notion Markdown with zero forbidden dashes", () => {
  const report = buildMonthlyExecutiveReport({
    data: SAMPLE_DATA,
    month: "2026-04",
    companyProfile: { companyName: "Papayai Studio", ico: "12345678" },
    taxMode: "pct_20",
    today: "2026-04-28",
  });

  const md = formatExecutiveReportMarkdown(report);
  assert.ok(md.includes("# Monthly Executive Report - April 2026 (2026-04)"));
  assert.ok(md.includes("Papayai Studio"));
  assert.ok(md.includes("## Financial Summary"));
  assert.ok(md.includes("## Pipeline & Operations"));
  assert.ok(md.includes("## Top Clients"));
  assert.ok(md.includes("Acme Studio"));
  assert.equal(/[\u2010-\u2015\u2212]/.test(md), false);
});

test("report: aging v backdated mesici se pocita ke konci mesice, ne k dnesku", () => {
  /* Faktura splatna 2026-10-20: v reportu za rijen 2026 (today=2026-11-28)
     by mela byt "current" (po splatnosti nebyla ke konci rijne), ne overdue. */
  /* Faktura splatna 2026-11-15: v rijnovem reportu (ke dni 2026-10-31) jeste
     po splatnosti nebyla, v listopadovem (2026-11-30) uz ano. Bez fixu by se
     aging pocital k realnemu dnesku a rijnovy report ukazoval overdue=1. */
  const data = {
    invoices: [
      { id: "inv-1", cislo: "I-1", castka: 1000, stav: "unpaid", splatnost: "2026-11-15", vystaveno: "2026-10-20", smazano: false },
    ],
    payments: [],
    jobs: [],
    clients: [],
  };
  const report = buildMonthlyExecutiveReport({ data, month: "2026-10", today: "2026-11-28" });
  assert.equal(report.overdueInvoicesCount, 0, "ke konci rijna jeste nebyla po splatnosti");
  assert.equal(report.openInvoicesTotal, 1000);
  const nov = buildMonthlyExecutiveReport({ data, month: "2026-11", today: "2026-11-28" });
  assert.equal(nov.overdueInvoicesCount, 1, "ke konci listopadu uz po splatnosti je");
});

test("report: platby bez platneho data se nepocitaji do kumulativni danove rezervy", () => {
  /* Review low: prazdne zaplaceno davalo pYm="" a "" <= targetMonth je true,
     takze nedatovane/nevalidni platby tise zvedaly kumulativni zaklad pro
     danovou rezervu. Validni datum je podminka zarazeni, ne bonus. */
  const data = {
    payments: [
      { id: "ok", castka: 100000, druh: "income", zaplaceno: "2026-04-10" },
      { id: "no-date", castka: 50000, druh: "income" },
      { id: "bad-date", castka: 50000, druh: "income", zaplaceno: "neplatne" },
      { id: "bad-cal", castka: 50000, druh: "income", zaplaceno: "2026-13-40" },
    ],
    invoices: [],
    jobs: [],
    clients: [],
  };
  const report = buildMonthlyExecutiveReport({ data, month: "2026-04", taxMode: "pct_20", today: "2026-04-28" });
  assert.equal(report.income, 100000);
  /* Jen validni platba 100000, 20% = 20000; bez fixu by bylo 50000+ (vse). */
  assert.equal(report.taxReserve, 20000);
  assert.equal(report.spendableCash, 80000);
});
