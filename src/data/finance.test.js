/* D96/D97 - jednotkove testy pro financni agregace, starnuti faktur a danovou rezervu.
   Cisty node:test + node:assert/strict, zadne externi zavislosti, pouze ASCII. */
import * as m from "./finance.js";
import * as fin from "./finance.js";
import { partialCreditNote, invoiceEffectiveAmount, clientEngagementDecay, suggestedPaymentTerms, clientOnboardingAudit, jobsReadyToAutoPaid, duplicateInvoice } from "./finance.js";
import test from "node:test";
import assert from "node:assert/strict";
import { flatBandMonthlyCzk } from "./flatTax.js";
import {
  agingReportRows,
  agingExportCSV,
  dormantClients,
  financialIntegrityReport,
  clientPaymentTrend,
  clientYearlySummary,
  duplicateInvoiceNumbers,
  applyDepositDeduction,
  finalInvoiceStatus,
  recurringExpenseForecast,
  buildCreditNote,
  clientPaymentVelocity,
  jobDepositCoverage,
  clientsVelocityRanking,
  clientStatementRows,
  expenseBreakdown,
  expenseRatioComparison,
  TAX_RESERVE_MODES,
  uhrazenoFaktury,
  checklistStats,
  clientFinancials,
  invoiceAging,
  jobFinancials,
  taxReserveSummary,
} from "./finance.js";

test("checklistStats: prazdny nebo chybejici checklist vraci nuly a pct null", () => {
  assert.deepEqual(checklistStats(null), { total: 0, done: 0, pct: null });
  assert.deepEqual(checklistStats(undefined), { total: 0, done: 0, pct: null });
  assert.deepEqual(checklistStats([]), { total: 0, done: 0, pct: null });
  assert.deepEqual(checklistStats([null, undefined]), { total: 0, done: 0, pct: null });
});

test("checklistStats: pocita hotove polozky a zaokrouhli procenta", () => {
  assert.deepEqual(
    checklistStats([
      { id: "1", text: "Wireframe", done: true },
      { id: "2", text: "Copy", done: false },
      { id: "3", text: "Deploy", done: false },
    ]),
    { total: 3, done: 1, pct: 33 }
  );
  assert.deepEqual(
    checklistStats([
      { id: "1", text: "A", done: true },
      { id: "2", text: "B", done: true },
    ]),
    { total: 2, done: 2, pct: 100 }
  );
});

test("jobFinancials: chybejici zakazka vraci bezpecny prazdny souhrn", () => {
  assert.deepEqual(jobFinancials(null), {
    price: null,
    invoiced: 0,
    paid: 0,
    unpaid: 0,
    progressPct: null,
  });
});

test("jobFinancials: scita faktury a platby bez dvojiteho zapocteni propojene faktury", () => {
  const job = { id: "j1", cena: 100000 };
  const invoices = [
    { id: "inv1", zakazka: "j1", cislo: "2026-001", castka: 40000, stav: "paid" },
    { id: "inv2", zakazka: "j1", cislo: "2026-002", castka: 30000, stav: "paid" },
    { id: "inv3", zakazka: "j1", cislo: "2026-003", castka: 30000, stav: "unpaid" },
    { id: "inv4", zakazka: "j1", cislo: "2026-004", castka: 99999, stav: "unpaid", smazano: true },
    { id: "inv5", zakazka: "j2", cislo: "2026-005", castka: 50000, stav: "paid" },
  ];
  const payments = [
    /* Propojena platba k inv1 pres data.faktura - nesmi se zapocitat dvakrat. */
    { id: "p1", zakazka: "j1", castka: 40000, druh: "income", data: { faktura: "inv1" } },
    /* Naklad na zakazku se do uhrazeni od klienta nepocita. */
    { id: "p2", zakazka: "j1", castka: -5000, druh: "expense" },
    /* Smazana platba se ignoruje. */
    { id: "p3", zakazka: "j1", castka: 25000, druh: "income", smazano: true },
  ];

  assert.deepEqual(jobFinancials(job, invoices, payments), {
    price: 100000,
    invoiced: 100000,
    paid: 70000,
    unpaid: 30000,
    progressPct: 70,
  });

  /* Podpora objektoveho druheho argumentu { invoices, payments }. */
  assert.deepEqual(jobFinancials(job, { invoices, payments }), {
    price: 100000,
    invoiced: 100000,
    paid: 70000,
    unpaid: 30000,
    progressPct: 70,
  });
});

test("jobFinancials: converts foreign invoices and payments using locked rates and subtracts partial payments", () => {
  const result = jobFinancials(
    { id: "j-eur", cena: 2500 },
    [{ id: "inv-eur", zakazka: "j-eur", castka: 100, stav: "unpaid", data: { mena: "EUR", kurzDatum: "2026-02-27", kurzCzk: 25 } }],
    [{ id: "p-eur", castka: 40, data: { mena: "EUR", kurzDatum: "2026-02-27", kurzCzk: 25, faktura: "inv-eur" } }]
  );
  assert.deepEqual(result, { price: 2500, invoiced: 2500, paid: 1000, unpaid: 1500, progressPct: 40 });
});

test("jobFinancials: bez ceny zakazky pocita progressPct vuci vyfakturovane castce", () => {
  const job = { id: "j2", cena: null };
  const invoices = [
    { id: "inv1", zakazka: "j2", castka: 20000, stav: "paid" },
    { id: "inv2", zakazka: "j2", castka: 20000, stav: "unpaid" },
  ];
  assert.deepEqual(jobFinancials(job, invoices, []), {
    price: null,
    invoiced: 40000,
    paid: 20000,
    unpaid: 20000,
    progressPct: 50,
  });
});

test("clientFinancials: agreguje zakazky, aktivni projekty, zaplacene i otevrene castky", () => {
  const client = { id: "c1", jmeno: "Studio North" };
  const data = {
    jobs: [
      { id: "j1", klient: "c1", faze: 3, cena: 80000 },
      { id: "j2", klient: "c1", faze: 6, cena: 50000 },
      { id: "j3", klient: "c1", faze: 2, cena: 40000, smazano: true },
      { id: "j4", klient: "c2", faze: 1, cena: 90000 },
    ],
    invoices: [
      { id: "i1", klient: "c1", zakazka: "j2", cislo: "2026-10", castka: 50000, stav: "paid" },
      { id: "i2", klient: "c1", zakazka: "j1", cislo: "2026-11", castka: 30000, stav: "unpaid" },
      { id: "i3", klient: "c1", zakazka: "j1", castka: 15000, stav: "unpaid", smazano: true },
    ],
    payments: [
      /* Platba propojena s fakturou i1 pres cislo - zapocita se jen jednou. */
      { id: "p1", zakazka: "j2", cislo: "2026-10", castka: 50000, druh: "income" },
      /* Zaloha na j1 bez faktury. */
      { id: "p2", zakazka: "j1", castka: 20000, druh: "income" },
    ],
  };

  assert.deepEqual(clientFinancials(client, data), {
    jobCount: 2,
    activeJobCount: 1,
    totalContractValue: 130000,
    paidTotal: 70000,
    unpaidTotal: 30000,
  });
  assert.deepEqual(clientFinancials(null, data), {
    jobCount: 0,
    activeJobCount: 0,
    totalContractValue: 0,
    paidTotal: 0,
    unpaidTotal: 0,
  });
});

test("invoiceAging: prazdny vstup nebo jen zaplacene faktury vraci same nuly", () => {
  const empty = invoiceAging([], "2026-11-19");
  assert.equal(empty.totalUnpaid, 0);
  assert.equal(empty.unpaidCount, 0);
  assert.equal(empty.overdueCount, 0);
  assert.equal(empty.overdueAmount, 0);
  assert.deepEqual(empty.current, { count: 0, amount: 0 });
  assert.deepEqual(empty.d1_30, { count: 0, amount: 0 });
  assert.deepEqual(empty.d31_60, { count: 0, amount: 0 });
  assert.deepEqual(empty.d60plus, { count: 0, amount: 0 });
  assert.deepEqual(empty.noDueDate, { count: 0, amount: 0 });

  const paidOnly = invoiceAging(
    [
      { id: "1", castka: 10000, stav: "paid", splatnost: "2026-01-01" },
      { id: "2", amount: 5000, status: "zaplaceno", dueDate: "2026-01-01" },
      { id: "3", castka: 7000, zaplaceno: "2026-11-01", splatnost: "2026-10-01" },
      { id: "4", castka: 8000, stav: "unpaid", splatnost: "2026-10-01", smazano: true },
    ],
    "2026-11-19"
  );
  assert.equal(paidOnly.totalUnpaid, 0);
  assert.equal(paidOnly.overdueCount, 0);
});

test("invoiceAging: subtracts confirmed partial payments from foreign-currency receivables", () => {
  const invoice = { id: "i-eur", castka: 100, stav: "unpaid", splatnost: "2026-10-01", data: { mena: "EUR", kurzDatum: "2026-03-01", kurzCzk: 25 } };
  const payment = { castka: 40, data: { faktura: "i-eur", mena: "EUR", kurzDatum: "2026-10-02", kurzCzk: 26 } };
  const result = invoiceAging([invoice], "2026-11-01", [payment]);
  assert.equal(result.totalUnpaid, 1500);
  assert.equal(result.overdueAmount, 1500);
});

test("invoiceAging: presne hrany splatnosti (0, 1, 30, 31, 60, 61 dnu) i faktury bez data", () => {
  const today = "2026-11-19";
  const invoices = [
    /* Budouci splatnost a splatnost dnes -> Current */
    { id: "f1", castka: 1000, stav: "unpaid", splatnost: "2026-11-25" },
    { id: "f2", amount: 2000, status: "unpaid", dueDate: "2026-11-19T12:00:00Z" },
    /* 1 den po splatnosti -> 1-30d */
    { id: "f3", castka: 3000, stav: "unpaid", splatnost: "2026-11-18" },
    /* Presne 30 dnu po splatnosti (2026-11-19 minus 30d = 2026-10-20) -> 1-30d */
    { id: "f4", castka: 4000, stav: "nezaplaceno", splatnost: "2026-10-20" },
    /* Presne 31 dnu po splatnosti (2026-10-19) -> 31-60d */
    { id: "f5", castka: 5000, stav: "unpaid", splatnost: "2026-10-19" },
    /* Presne 60 dnu po splatnosti (2026-09-20) -> 31-60d */
    { id: "f6", castka: 6000, stav: "unpaid", due: "2026-09-20" },
    /* Presne 61 dnu po splatnosti (2026-09-19) -> 60d+ */
    { id: "f7", castka: 7000, stav: "unpaid", splatnost: "2026-09-19" },
    /* Bez splatnosti -> noDueDate, nesmi byt overdue */
    { id: "f8", castka: 8000, stav: "unpaid", splatnost: null },
  ];

  const aging = invoiceAging(invoices, today);
  assert.deepEqual(aging.current, { count: 2, amount: 3000 });
  assert.deepEqual(aging.d1_30, { count: 2, amount: 7000 });
  assert.deepEqual(aging.d31_60, { count: 2, amount: 11000 });
  assert.deepEqual(aging.d60plus, { count: 1, amount: 7000 });
  assert.deepEqual(aging.noDueDate, { count: 1, amount: 8000 });
  assert.equal(aging.unpaidCount, 8);
  assert.equal(aging.totalUnpaid, 36000);
  assert.equal(aging.overdueCount, 5);
  assert.equal(aging.overdueAmount, 25000);
});

test("taxReserveSummary: procentni sazba z letosniho cisteho zisku a spendableCash", () => {
  const payments = [
    /* Lonsky zustatek: ovlivni celkovy balance, ne letosni YTD zaklad dane. */
    { id: "old", castka: 50000, druh: "income", zaplaceno: "2025-12-10" },
    /* Letosni prijem a naklad (CZ i EN klice). */
    { id: "y1", castka: 200000, druh: "income", zaplaceno: "2026-05-01" },
    { id: "y2", amount: 50000, type: "expense", date: "2026-06-15" },
    /* Smazany zaznam se ignoruje. */
    { id: "del", castka: 100000, druh: "income", zaplaceno: "2026-08-01", smazano: true },
  ];

  const res20 = taxReserveSummary(payments, { mode: "pct_20", today: "2026-11-19" });
  assert.equal(res20.year, "2026");
  assert.equal(res20.mode, "pct_20");
  assert.equal(res20.ytdIncome, 200000);
  assert.equal(res20.ytdExpense, 50000);
  assert.equal(res20.ytdNet, 150000);
  assert.equal(res20.ratePct, 20);
  assert.equal(res20.estimatedReserve, 30000);
  assert.equal(res20.balance, 200000);
  assert.equal(res20.grossCash, 200000);
  assert.equal(res20.spendableCash, 170000);

  /* Cislo jako druhy argument nastavi primou procentni sazbu (napr. 25 %). */
  const res25 = taxReserveSummary(payments, 25, "2026-11-19");
  assert.equal(res25.ratePct, 25);
  assert.equal(res25.estimatedReserve, 37500);
  assert.equal(res25.spendableCash, 162500);
});

test("taxReserveSummary: pri zaporne letosni bilanci je rezerva v % rezimu nulova", () => {
  const payments = [
    { id: "1", castka: 20000, druh: "income", zaplaceno: "2026-02-01" },
    { id: "2", castka: -45000, zaplaceno: "2026-03-01" },
  ];
  const res = taxReserveSummary(payments, { mode: "pct_15", today: "2026-11-19" });
  assert.equal(res.ytdNet, -25000);
  assert.equal(res.estimatedReserve, 0);
  assert.equal(res.balance, -25000);
  assert.equal(res.spendableCash, -25000);
});

test("taxReserveSummary: OSVC pausalni pasma Band 1 / Band 2 / Band 3", () => {
  assert.ok(TAX_RESERVE_MODES.some((m) => m.id === "cz_band_1"));
  assert.ok(TAX_RESERVE_MODES.some((m) => m.id === "cz_band_2"));
  assert.ok(TAX_RESERVE_MODES.some((m) => m.id === "cz_band_3"));

  const payments = [
    { id: "1", castka: 400000, druh: "income", zaplaceno: "2026-10-01" },
    { id: "2", castka: 50000, druh: "expense", zaplaceno: "2026-10-15" },
  ];

  /* Listopad (11. mesic) -> 11 * mesicni zaloha prislusneho pasma. */
  const b1 = taxReserveSummary(payments, { mode: "cz_band_1", today: "2026-11-19" });
  const b2 = taxReserveSummary(payments, { mode: "cz_band_2", today: "2026-11-19" });
  const b3 = taxReserveSummary(payments, { mode: "cz_band_3", today: "2026-11-19" });

  /* Mesicni zaloha je rocne zavisla - 2026 pasmo 1 zpetne snizeno z 9 984
     na 9 162 Kc (overeno u zdroje 2026-11-28). Kontrakt drzi tabulku
     flatTax, ne prime konstanty TAX_RESERVE_MODES. */
  assert.equal(b1.estimatedReserve, flatBandMonthlyCzk(1, "2026") * 11);
  assert.equal(b1.estimatedReserve, 9162 * 11);
  assert.equal(b2.estimatedReserve, flatBandMonthlyCzk(2, "2026") * 11);
  assert.equal(b3.estimatedReserve, flatBandMonthlyCzk(3, "2026") * 11);
  assert.equal(b1.spendableCash, 350000 - b1.estimatedReserve);

  /* Bez zadnych penez v pokladne ani prijmu letos je rezerva nulova. */
  const emptyFlat = taxReserveSummary([], { mode: "cz_band_1", today: "2026-11-19" });
  assert.equal(emptyFlat.estimatedReserve, 0);
  assert.equal(emptyFlat.spendableCash, 0);
});

/* === Regression testy issue #57 (review 2026-11) === */

test("uhrazenoFaktury: platba ve mene faktury se odecita 1:1 i bez dolozeneho kurzu (pres aging)", () => {
  /* EUR faktura bez kurzu je neocenitelna v CZK, ale jakmile kurz existuje,
     platba v EUR musi odecist svuj nominal - ne prenasobeny kurz duplikatem.
     Scenar: faktura 1000 EUR kurz 25, platba 400 EUR -> zbytek 600*25=15000. */
  const inv = {
    id: "inv-1", cislo: "F-1", castka: 1000, smazano: false,
    stav: "unpaid", splatnost: "2027-01-01",
    data: { mena: "EUR", kurzCzk: 25, kurzDatum: "2026-01-01" },
  };
  const payment = {
    id: "p-1", castka: 400, smazano: false,
    data: { mena: "EUR", faktura: "inv-1" },
    zaplaceno: "2026-06-01",
  };
  const aging = invoiceAging([inv], "2026-06-15", [payment]);
  assert.equal(aging.totalUnpaid, 15000, "zbytek je (1000-400) EUR * 25");
});

test("invoiceAging: FX faktura bez kurzu se nemaze, hlasi se v unpriced (issue #57)", () => {
  const inv = {
    id: "inv-1", cislo: "F-1", castka: 1000, smazano: false,
    stav: "unpaid", splatnost: "2027-01-01",
    data: { mena: "EUR" },
  };
  const aging = invoiceAging([inv], "2026-06-15", []);
  assert.equal(aging.unpaidCount, 0, "neocenitelna faktura nejde do CZK bucketu");
  assert.equal(aging.unpricedCount, 1, "ale nesmi zmizet - hlasi se zvlast");
  assert.equal(aging.unpricedOriginalAmount, 1000, "v puvodnim nominalu");
});

test("invoiceAging: unpriced FX faktura hlasi zbytek v mene, ne gross (issue #9)", () => {
  const inv = {
    id: "inv-1", cislo: "F-1", castka: 1000, smazano: false,
    stav: "unpaid", splatnost: "2027-01-01",
    data: { mena: "EUR" },
  };
  const castecna = {
    id: "p-1", castka: 400, smazano: false,
    data: { mena: "EUR", faktura: "inv-1" },
    zaplaceno: "2026-06-01",
  };
  const aging = invoiceAging([inv], "2026-06-15", [castecna]);
  assert.equal(aging.unpricedOriginalAmount, 600, "zbytek je 1000 - 400 v EUR, bez kurzu");
  /* Plne uhrazena ve vlastni mene se z unpriced bucketu vypusti. */
  const plna = { ...castecna, castka: 1000 };
  const agingPlna = invoiceAging([inv], "2026-06-15", [plna]);
  assert.equal(agingPlna.unpricedCount, 0, "plne zaplacena neni unpriced pohledavka");
});

test("taxReserveSummary: pausalni pasma se pocitaji za hodnoceny rok (issue #57)", () => {
  const payments = [
    { id: "p-1", castka: 100000, zaplaceno: "2024-03-15", smazano: false, data: {} },
  ];
  /* Rok 2024 hodnoceny v listopadu 2026: mesicu je 12, ne 11. */
  const past = taxReserveSummary(payments, { mode: "cz_band_1", year: "2024", today: "2026-11-19" });
  assert.equal(past.ytdIncome, 100000);
  assert.ok(past.estimatedReserve > 0);
  /* Budouci rok: zadne mesice, zadna rezerva i pri all-time balance > 0. */
  const future = taxReserveSummary(payments, { mode: "cz_band_1", year: "2027", today: "2026-11-19" });
  assert.equal(future.estimatedReserve, 0, "budouci rok nema zadne ubehle mesice");
  /* Rok bez prijmu: gate je ytdIncome, ne all-time balance. */
  const noIncome = taxReserveSummary([], { mode: "cz_band_1", year: "2024", today: "2026-11-19" });
  assert.equal(noIncome.estimatedReserve, 0);
});

test("taxReserveSummary: budouci platby neovlivnuji balance ani ytd", () => {
  const payments = [
    { castka: 10000, zaplaceno: "2026-03-15", druh: "income", smazano: false },
    { castka: 99999, zaplaceno: "2026-12-31", druh: "income", smazano: false },
  ];
  const res = taxReserveSummary(payments, { kind: "percent", ratePct: 10 }, "2026-06-01");
  assert.equal(res.ytdIncome, 10000, "budouci platba se nepocita do ytd");
});

test("uhrazenoFaktury: expense platba navazana na fakturu ji zmensuje (refund), ne zvetsuje", () => {
  const inv = { id: "inv-1", cislo: "INV-1", castka: 1000, data: { mena: "CZK" }, smazano: false };
  const platba = { id: "p-1", cislo: "INV-1", castka: 600, druh: "income", data: { mena: "CZK" }, smazano: false };
  const refund = { id: "p-2", cislo: "INV-1", castka: 200, druh: "expense", data: { mena: "CZK", typ: "expense" }, smazano: false };
  const payments = [platba, refund];
  assert.equal(uhrazenoFaktury(inv, payments), 400, "600 prijem - 200 refund = 400");
});

test("expenseBreakdown: rozpad nakladu podle kategorii, bez kategorie do uncategorized", () => {
  const platby = [
    { typ: "out", castka: -500, zaplaceno: "2026-03-01", data: { kategorie: "infra" } },
    { typ: "out", castka: -1500, zaplaceno: "2026-03-05", data: { kategorie: "software" } },
    { typ: "out", castka: -200, zaplaceno: "2026-04-02", data: {} },
    { typ: "in", castka: 5000, zaplaceno: "2026-03-10", data: {} },
    { typ: "out", castka: -999, zaplaceno: "2025-12-30", data: { kategorie: "infra" } },
  ];
  const vysledek = expenseBreakdown(platby, "2026");
  assert.equal(vysledek.total, 2200);
  assert.equal(vysledek.rows.length, 3);
  assert.equal(vysledek.rows[0].kategorie, "software");
  assert.equal(vysledek.rows[0].amount, 1500);
  assert.equal(vysledek.rows[0].share, 68.2);
  assert.equal(vysledek.rows.find((r) => r.kategorie === "uncategorized").amount, 200);
  assert.equal(expenseBreakdown(platby, "2025").total, 999);
});

test("clientStatementRows: jen faktury klienta, serazene desc, overdue status", () => {
  const faktury = [
    { id: "i1", klient: "c1", cislo: "2026/001", vystaveno: "2026-11-01", splatnost: "2026-11-20", castka: 1000, data: {} },
    { id: "i2", klient: "c1", cislo: "2026/002", vystaveno: "2026-11-15", splatnost: "2026-12-30", castka: 2000, stav: "paid", zaplaceno: "2026-11-28", data: {} },
    { id: "i3", klient: "c2", cislo: "2026/003", vystaveno: "2026-11-10", castka: 999, data: {} },
  ];
  const rows = clientStatementRows("c1", faktury);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].cislo, "2026/002");
  assert.equal(rows[0].status, "paid");
  assert.equal(rows[1].status, "overdue");
  assert.equal(rows[1].castka_czk, 1000);
  assert.equal(clientStatementRows("cx", faktury).length, 0);
});

test("clientPaymentVelocity: prumerne dny do uhrady a po splatnosti", () => {
  const faktury = [
    { id: "i1", klient: "c1", vystaveno: "2026-01-01", splatnost: "2026-01-15", zaplaceno: "2026-01-10", stav: "paid", data: {} },
    { id: "i2", klient: "c1", vystaveno: "2026-02-01", splatnost: "2026-02-15", zaplaceno: "2026-03-01", stav: "paid", data: {} },
    { id: "i3", klient: "c1", vystaveno: "2026-03-01", splatnost: "2026-03-15", stav: "unpaid", data: {} },
    { id: "i4", klient: "c2", vystaveno: "2026-01-01", zaplaceno: "2026-01-05", stav: "paid", data: {} },
  ];
  const v = clientPaymentVelocity("c1", faktury);
  assert.equal(v.paidCount, 2);
  assert.equal(v.avgDaysToPay, 18.5);
  assert.equal(v.lateCount, 1);
  assert.equal(v.avgDaysLate, 14);
  assert.equal(v.lateShare, 50);
  assert.equal(clientPaymentVelocity("cx", faktury), null);
  assert.equal(clientPaymentVelocity(null, faktury), null);
});

test("clientsVelocityRanking: serazeno od nejpomalejsich, bez dat se preskoci", () => {
  const klienti = [
    { id: "c1", jmeno: "Rychlik" },
    { id: "c2", jmeno: "Pomalej" },
    { id: "c3", jmeno: "Bez faktur" },
  ];
  const faktury = [
    { id: "i1", klient: "c1", vystaveno: "2026-01-01", zaplaceno: "2026-01-08", stav: "paid", data: {} },
    { id: "i2", klient: "c2", vystaveno: "2026-01-01", splatnost: "2026-01-15", zaplaceno: "2026-02-20", stav: "paid", data: {} },
  ];
  const ranking = clientsVelocityRanking(klienti, faktury);
  assert.equal(ranking.length, 2);
  assert.equal(ranking[0].name, "Pomalej");
  assert.equal(ranking[0].avgDaysToPay, 50);
  assert.equal(ranking[1].avgDaysToPay, 7);
});

test("jobDepositCoverage: zafakturovana a zaplacena zaloha zakazky", () => {
  const job = { id: "j1", zaloha: 10000 };
  const faktury = [
    { id: "i1", zakazka: "j1", cislo: "ZAL 2026/001", castka: 6000, stav: "paid", zaplaceno: "2026-01-10", data: {} },
    { id: "i2", zakazka: "j1", cislo: "ZAL 2026/002", castka: 2000, stav: "unpaid", data: { deposit: true } },
    { id: "i3", zakazka: "j1", cislo: "2026/005", castka: 30000, stav: "unpaid", data: {} },
  ];
  const cov = jobDepositCoverage(job, faktury);
  assert.equal(cov.invoiced, 8000);
  assert.equal(cov.paid, 6000);
  assert.equal(cov.remaining, 2000);
  assert.deepEqual(jobDepositCoverage({ id: "j2" }, faktury), { zaloha: 0, invoiced: 0, paid: 0, remaining: 0 });
});

test("buildCreditNote: zaporna kopie faktury s DOB cislem a vazbou", () => {
  const original = {
    id: "i1",
    klient: "c1",
    zakazka: "j1",
    cislo: "2026/005",
    castka: 30000,
    vystaveno: "2026-11-01",
    stav: "paid",
    zaplaceno: "2026-11-10",
    data: { popis: "Web redesign", mena: "CZK" },
  };
  const cn = buildCreditNote(original, { cislo: "DOB 2026/001", today: "2026-12-01", reason: "Scope reduction" });
  assert.equal(cn.castka, -30000);
  assert.equal(cn.cislo, "DOB 2026/001");
  assert.equal(cn.klient, "c1");
  assert.equal(cn.zakazka, "j1");
  assert.equal(cn.vystaveno, "2026-12-01");
  assert.equal(cn.stav, "unpaid");
  assert.equal(cn.data.creditNoteFor, "i1");
  assert.equal(cn.data.creditReason, "Scope reduction");
  assert.equal(cn.data.deposit, undefined);
  assert.equal(buildCreditNote(null, {}), null);
  assert.equal(buildCreditNote(original, {}), null);
});

test("applyDepositDeduction: snizi castku finalni faktury o zaplacenou zalohu", () => {
  const job = { id: "j1", zaloha: 10000 };
  const faktury = [
    { id: "z1", zakazka: "j1", cislo: "ZAL 2026/001", castka: 10000, stav: "paid", zaplaceno: "2026-01-10", data: {} },
  ];
  const vysledek = applyDepositDeduction(
    { zakazka: "j1", castka: 60000, data: { popis: "Final invoice" } },
    job,
    faktury
  );
  assert.equal(vysledek.castka, 50000);
  assert.equal(vysledek.data.depositDeducted, 10000);
  assert.equal(vysledek.data.depositInvoiceId, "z1");
  assert.ok(String(vysledek.data.popis).includes("deposit"));
});

test("applyDepositDeduction: bez zalohy nebo bez zaplaceni netika castku", () => {
  const job = { id: "j1", zaloha: 10000 };
  const nezaplacene = [
    { id: "z1", zakazka: "j1", cislo: "ZAL 2026/001", castka: 10000, stav: "unpaid", data: {} },
  ];
  const stejne = applyDepositDeduction({ zakazka: "j1", castka: 60000, data: {} }, job, nezaplacene);
  assert.equal(stejne.castka, 60000);
  const bezJobu = applyDepositDeduction({ zakazka: "", castka: 60000, data: {} }, null, []);
  assert.equal(bezJobu.castka, 60000);
});

test("finalInvoiceStatus: zakazka bez ceny nebo nezaplacena nema canIssue", () => {
  assert.equal(finalInvoiceStatus(null, []).canIssue, false);
  assert.equal(finalInvoiceStatus({ id: "j1" }, []).canIssue, false);
  assert.equal(finalInvoiceStatus({ id: "j1", cena: 0 }, []).canIssue, false);
});

test("finalInvoiceStatus: fixed-price zakazka se zaplacenou zalohou", () => {
  const job = { id: "j1", cena: 60000 };
  const faktury = [
    { id: "z1", zakazka: "j1", cislo: "ZAL 2026/001", castka: 10000, stav: "paid", zaplaceno: "2026-01-10", data: {} },
    { id: "z2", zakazka: "j1", cislo: "ZAL 2026/002", castka: 5000, stav: "unpaid", data: { deposit: true } },
  ];
  const stav = finalInvoiceStatus(job, faktury);
  assert.equal(stav.price, 60000);
  assert.equal(stav.paidDeposits, 10000);
  assert.equal(stav.paidOther, 0);
  assert.equal(stav.remaining, 50000);
  assert.equal(stav.canIssue, true);
});

test("finalInvoiceStatus: plne zaplacena zakazka uz canIssue nema", () => {
  const job = { id: "j1", cena: 60000 };
  const faktury = [
    { id: "z1", zakazka: "j1", cislo: "ZAL 2026/001", castka: 10000, stav: "paid", data: {} },
    { id: "f1", zakazka: "j1", cislo: "FAK 2026/001", castka: 50000, stav: "paid", zaplaceno: "2026-02-01", data: {} },
  ];
  const stav = finalInvoiceStatus(job, faktury);
  assert.equal(stav.remaining, 0);
  assert.equal(stav.canIssue, false);
});

test("finalInvoiceStatus: cizi zakazky a smazane faktury ignoruje", () => {
  const job = { id: "j1", cena: 60000 };
  const faktury = [
    { id: "x1", zakazka: "jine", cislo: "FAK 2026/009", castka: 60000, stav: "paid", zaplaceno: "x", data: {} },
    { id: "x2", zakazka: "j1", cislo: "FAK 2026/010", castka: 60000, stav: "paid", zaplaceno: "x", smazano: true, data: {} },
  ];
  const stav = finalInvoiceStatus(job, faktury);
  assert.equal(stav.paidTotal, 0);
  assert.equal(stav.remaining, 60000);
  assert.equal(stav.canIssue, true);
});

test("recurringExpenseForecast: mesicni burn na 12 mesicu dopredu vcetne yearly", () => {
  const subs = [
    { id: "s1", nazev: "VPS", castka: 500, dalsi: "2026-12-15", data: { cyklus: "monthly", mena: "CZK" } },
    { id: "s2", nazev: "Domena", castka: 600, dalsi: "2027-03-10", data: { cyklus: "yearly", mena: "CZK" } },
    { id: "s3", nazev: "Stare", castka: 999, dalsi: "2025-01-01", smazano: true, data: { cyklus: "monthly" } },
  ];
  const fc = recurringExpenseForecast(subs, { months: 12, today: "2026-12-01" });
  assert.deepEqual(fc.monthlyBurnByCurrency, { CZK: 550 });
  assert.equal(fc.upcoming.length > 0, true);
  const dec = fc.upcoming.find((u) => u.subscriptionId === "s1");
  assert.equal(dec.amount, 500);
  assert.equal(dec.date, "2026-12-15");
  const yearlyHit = fc.upcoming.find((u) => u.subscriptionId === "s2");
  assert.equal(yearlyHit.date, "2027-03-10");
  assert.deepEqual(fc.next30ByCurrency, { CZK: 500 });
  assert.ok(fc.yearByCurrency.CZK > 6000);
});

test("recurringExpenseForecast: 31. ledna se klampuje bez driftu", () => {
  const subs = [
    { id: "s1", nazev: "VPS", castka: 100, dalsi: "2026-01-31", data: { cyklus: "monthly" } },
  ];
  const fc = recurringExpenseForecast(subs, { months: 3, today: "2026-01-01" });
  const dates = fc.upcoming.filter((u) => u.subscriptionId === "s1").map((u) => u.date);
  assert.deepEqual(dates.slice(0, 3), ["2026-01-31", "2026-02-28", "2026-03-31"]);
});

test("recurringExpenseForecast: jednomesicni horizont z 31. 1. konci 28. 2.", () => {
  const subs = [
    { id: "jan", nazev: "A", castka: 100, dalsi: "2026-01-31", data: { cyklus: "monthly" } },
    { id: "feb", nazev: "B", castka: 100, dalsi: "2026-02-28", data: { cyklus: "monthly" } },
    { id: "mar", nazev: "C", castka: 100, dalsi: "2026-03-01", data: { cyklus: "monthly" } },
  ];
  const fc = recurringExpenseForecast(subs, { months: 1, today: "2026-01-31" });
  const ids = fc.upcoming.map((u) => u.subscriptionId);
  assert.ok(ids.includes("jan"));
  assert.ok(ids.includes("feb"));
  assert.ok(!ids.includes("mar"), "brezen je mimo jednomesicni horizont");
});

test("recurringExpenseForecast: 12mesicni cutoff z 29. 2. klampuje na 28. 2.", () => {
  const subs = [
    { id: "feb", nazev: "F", castka: 100, dalsi: "2029-02-28", data: { cyklus: "yearly" } },
    { id: "mar", nazev: "M", castka: 100, dalsi: "2029-03-01", data: { cyklus: "yearly" } },
  ];
  const fc = recurringExpenseForecast(subs, { months: 12, today: "2028-02-29" });
  const ids = fc.upcoming.map((u) => u.subscriptionId);
  assert.ok(ids.includes("feb"));
  assert.ok(!ids.includes("mar"), "brezen 2029 je mimo 12mesicni cutoff");
  assert.deepEqual(fc.yearByCurrency, { CZK: 100 });
});

test("recurringExpenseForecast: zlomkove mesice se normalizuji na cele", () => {
  const subs = [
    { id: "jul", nazev: "Jul", castka: 100, dalsi: "2026-07-01", data: { cyklus: "yearly" } },
  ];
  const fc = recurringExpenseForecast(subs, { months: 6.5, today: "2026-01-01" });
  assert.equal(fc.horizonMonths, 6);
  assert.ok(
    fc.upcoming.some((u) => u.subscriptionId === "jul"),
    "platba v 6. mesici zustava"
  );
});

test("recurringExpenseForecast: stary anchor se dozene do horizontu", () => {
  const subs = [
    { id: "old", nazev: "Old", castka: 100, dalsi: "2020-01-15", data: { cyklus: "monthly" } },
  ];
  const fc = recurringExpenseForecast(subs, { months: 12, today: "2026-12-01" });
  assert.ok(
    fc.upcoming.some((u) => u.subscriptionId === "old" && u.date >= "2026-12-01"),
    "stary anchor se dozene do horizontu"
  );
});

test("recurringExpenseForecast: meny se nesecitaji dohromady", () => {
  const subs = [
    { id: "czk", nazev: "CZK", castka: 500, dalsi: "2026-12-15", data: { cyklus: "monthly", mena: "CZK" } },
    { id: "eur", nazev: "EUR", castka: 20, dalsi: "2026-12-20", data: { cyklus: "monthly", mena: "EUR" } },
  ];
  const fc = recurringExpenseForecast(subs, { months: 1, today: "2026-12-01" });
  assert.deepEqual(fc.next30ByCurrency, { CZK: 500, EUR: 20 });
  assert.deepEqual(fc.monthlyBurnByCurrency, { CZK: 500, EUR: 20 });
  assert.equal(fc.upcoming.find((u) => u.subscriptionId === "eur").currency, "EUR");
  assert.equal(fc.upcoming.find((u) => u.subscriptionId === "czk").currency, "CZK");
});


test("agingReportRows: per-invoice rows pro CSV export uctarne", () => {
  const rows = agingReportRows([
    { id: "i1", cislo: "2026/001", klient: "c1", castka: 30000, vystaveno: "2026-11-01", splatnost: "2026-11-15", zaplaceno: null },
    { id: "i2", cislo: "2026/002", klient: "c2", castka: 15000, vystaveno: "2026-11-20", splatnost: "2026-12-05", zaplaceno: null },
    { id: "i3", cislo: "2026/003", klient: "c1", castka: 9000, vystaveno: "2026-10-01", splatnost: "2026-10-15", zaplaceno: "2026-10-14" },
  ], "2026-12-01");
  assert.equal(rows.length, 2);
  const i1 = rows.find((r) => r.cislo === "2026/001");
  assert.equal(i1.daysOverdue, 16);
  assert.equal(i1.bucket, "1-30");
  assert.equal(i1.castkaCzk, 30000);
  const i2 = rows.find((r) => r.cislo === "2026/002");
  assert.equal(i2.bucket, "current");
  assert.equal(i2.daysOverdue, 0);
});

test("agingReportRows: 60+ bucket a serazeni od nejstarsich", () => {
  const rows = agingReportRows([
    { id: "i1", cislo: "A", klient: "c1", castka: 1000, splatnost: "2026-09-01" },
    { id: "i2", cislo: "B", klient: "c1", castka: 2000, splatnost: "2026-11-20" },
  ], "2026-12-01");
  assert.equal(rows[0].cislo, "A");
  assert.equal(rows[0].bucket, "60+");
  assert.equal(rows[0].daysOverdue, 91);
});

test("agingExportCSV: hlavicka z labelu a hodnoty v bunkach, ne prazdne carky", () => {
  const csv = agingExportCSV([
    { id: "i1", cislo: "2026/001", klient: "c1", mena: "CZK", castka: 30000, vystaveno: "2026-11-01", splatnost: "2026-11-15" },
    { id: "i2", cislo: "2026/002", klient: "c2", mena: "CZK", castka: 15000, vystaveno: "2026-11-20", splatnost: "2026-12-05" },
  ], "2026-12-01");
  const lines = csv.split("\r\n");
  assert.equal(lines.length, 3);
  assert.equal(
    lines[0],
    "Invoice number,Client,Issued,Due date,Amount CZK,Currency,Days overdue,Bucket,Note"
  );
  assert.equal(lines[1], "2026/001,c1,2026-11-01,2026-11-15,30000,CZK,16,1-30,");
  assert.equal(lines[2], "2026/002,c2,2026-11-20,2026-12-05,15000,CZK,0,current,");
  assert.equal(agingExportCSV([]), "");
});

test("agingExportCSV: kdyz jsou predani clients, pouzije citelne jmeno klienta misto ID", () => {
  const clients = [
    { id: "c1", jmeno: "Acme s.r.o." },
    { id: "c2", name: "Beta Studio" },
  ];
  const csv = agingExportCSV([
    { id: "i1", cislo: "2026/001", klient: "c1", mena: "CZK", castka: 30000, vystaveno: "2026-11-01", splatnost: "2026-11-15" },
    { id: "i2", cislo: "2026/002", klient: "c2", mena: "CZK", castka: 15000, vystaveno: "2026-11-20", splatnost: "2026-12-05" },
    { id: "i3", cislo: "2026/003", klient: "unknown-id", mena: "CZK", castka: 5000, vystaveno: "2026-11-21", splatnost: "2026-12-06" },
  ], "2026-12-01", [], clients);
  const lines = csv.split("\r\n");
  assert.equal(lines.length, 4);
  assert.equal(lines[1], "2026/001,Acme s.r.o.,2026-11-01,2026-11-15,30000,CZK,16,1-30,");
  assert.equal(lines[2], "2026/002,Beta Studio,2026-11-20,2026-12-05,15000,CZK,0,current,");
  assert.equal(lines[3], "2026/003,unknown-id,2026-11-21,2026-12-06,5000,CZK,0,current,");
});


test("duplicateInvoiceNumbers: detekce stejneho cisla ve stejnem roce", () => {
  const dupy = duplicateInvoiceNumbers([
    { id: "i1", cislo: "2026/001" },
    { id: "i2", cislo: "2026/001" },
    { id: "i3", cislo: "2026/002" },
    { id: "i4", cislo: "2026/001", smazano: true },
  ]);
  assert.equal(dupy.length, 1);
  assert.equal(dupy[0].cislo, "2026/001");
  assert.deepEqual(dupy[0].ids.sort(), ["i1", "i2"]);
});

test("duplicateInvoiceNumbers: zalohova a bezna rada se nelipsi", () => {
  const dupy = duplicateInvoiceNumbers([
    { id: "i1", cislo: "2026/001" },
    { id: "i2", cislo: "ZAL 2026/001" },
  ]);
  assert.equal(dupy.length, 0);
  assert.deepEqual(duplicateInvoiceNumbers([]), []);
});


test("clientYearlySummary: rocni prijmy per klient pro danove priznani", () => {
  const rows = clientYearlySummary(
    [
      { id: "p1", klient: "c1", castka: 50000, zaplaceno: "2026-03-10", druh: "income" },
      { id: "p2", klient: "c1", castka: 30000, zaplaceno: "2026-09-15", druh: "income" },
      { id: "p3", klient: "c2", castka: 40000, zaplaceno: "2026-06-01", druh: "income" },
      { id: "p4", klient: "c1", castka: 5000, zaplaceno: "2025-12-01", druh: "income" },
      { id: "p5", klient: "c1", castka: -8000, zaplaceno: "2026-04-01", druh: "expense" },
    ],
    2026
  );
  assert.equal(rows.length, 2);
  const c1 = rows.find((r) => r.klient === "c1");
  assert.equal(c1.paidCzk, 80000);
  assert.equal(c1.paymentCount, 2);
  assert.equal(c1.share, 66.67);
});

test("clientYearlySummary: bez klienta vlastni bucket, serazeno desc", () => {
  const rows = clientYearlySummary(
    [
      { id: "p1", klient: "c1", castka: 1000, zaplaceno: "2026-01-10", druh: "income" },
      { id: "p2", klient: null, castka: 5000, zaplaceno: "2026-02-10", druh: "income" },
    ],
    2026
  );
  assert.equal(rows[0].klient, "");
  assert.equal(rows[0].paidCzk, 5000);
});


test("clientPaymentTrend: zhorsujici se platby - posledni 3 faktury pozdeji", () => {
  const trend = clientPaymentTrend("c1", [
    { id: "i1", klient: "c1", splatnost: "2026-09-01", zaplaceno: "2026-09-05", castka: 1000 },
    { id: "i2", klient: "c1", splatnost: "2026-10-01", zaplaceno: "2026-10-12", castka: 1000 },
    { id: "i3", klient: "c1", splatnost: "2026-11-01", zaplaceno: "2026-11-20", castka: 1000 },
  ]);
  assert.equal(trend.direction, "worsening");
  assert.equal(trend.lastAvgLate > trend.firstAvgLate, true);
});

test("clientPaymentTrend: improving a stable bez alaramu", () => {
  const improving = clientPaymentTrend("c1", [
    { id: "i1", klient: "c1", splatnost: "2026-09-01", zaplaceno: "2026-09-20", castka: 1000 },
    { id: "i2", klient: "c1", splatnost: "2026-10-01", zaplaceno: "2026-10-05", castka: 1000 },
    { id: "i3", klient: "c1", splatnost: "2026-11-01", zaplaceno: "2026-11-02", castka: 1000 },
  ]);
  assert.equal(improving.direction, "improving");
  const few = clientPaymentTrend("c1", [
    { id: "i1", klient: "c1", splatnost: "2026-11-01", zaplaceno: "2026-11-02", castka: 1000 },
  ]);
  assert.equal(few.direction, "insufficient data");
});

/* invoicesDueSoon: alert nadchazejicich splatnosti pro dashboard. */
import { invoicesDueSoon } from "./finance.js";

test("invoicesDueSoon: vraci jen nezaplacene faktury splatne v horizontu", () => {
  const clients = [
    { id: "c1", jmeno: "Klient A" },
    { id: "c2", name: "Client B" },
  ];
  const invoices = [
    { id: "i1", klient: "c1", castka: 10000, splatnost: "2026-12-05" },
    { id: "i2", klient: "c2", castka: 5000, splatnost: "2026-12-02" },
    { id: "i3", klient: "c1", castka: 7000, splatnost: "2026-12-20" },
    { id: "i4", klient: "c1", castka: 3000, splatnost: "2026-12-04", stav: "paid", zaplaceno: "2026-12-01" },
    { id: "i5", klient: "c1", castka: 2000, splatnost: "2026-11-25" },
    { id: "i6", klient: "c1", castka: 9000, splatnost: "2026-12-06", smazano: true },
  ];
  const rows = invoicesDueSoon(invoices, clients, { today: "2026-12-02", horizonDays: 7 });
  assert.equal(rows.length, 2);
  /* serazeno podle daysUntilDue asc */
  assert.equal(rows[0].invoice.id, "i2");
  assert.equal(rows[0].daysUntilDue, 0);
  assert.equal(rows[0].clientName, "Client B");
  assert.equal(rows[0].amount, 5000);
  assert.equal(rows[0].amountCzk, 5000);
  assert.equal(rows[0].dueDate, "2026-12-02");
  assert.equal(rows[0].client && rows[0].client.id, "c2");
  assert.equal(rows[1].invoice.id, "i1");
  assert.equal(rows[1].daysUntilDue, 3);
  assert.equal(rows[1].clientName, "Klient A");
});

test("invoicesDueSoon: hranice horizontu vcetne a vychozi 7 dni", () => {
  const invoices = [
    { id: "h1", klient: "c1", castka: 100, splatnost: "2026-12-09" },
    { id: "h2", klient: "c1", castka: 100, splatnost: "2026-12-10" },
  ];
  const rows = invoicesDueSoon(invoices, [], { today: "2026-12-02" });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].invoice.id, "h1");
  assert.equal(rows[0].daysUntilDue, 7);
  /* neznamy klient -> fallback na id z faktury */
  assert.equal(rows[0].client, null);
  assert.equal(rows[0].clientName, "c1");
});

test("invoicesDueSoon: FX faktura bez kurzu ma amountCzk null", () => {
  const invoices = [
    { id: "fx1", klient: "c1", castka: 100, mena: "EUR", splatnost: "2026-12-03" },
    { id: "fx2", klient: "c1", castka: 200, mena: "EUR", kurzCzk: 25, splatnost: "2026-12-04" },
  ];
  const rows = invoicesDueSoon(invoices, [], { today: "2026-12-02", horizonDays: 5 });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].amountCzk, null);
  assert.equal(rows[1].amountCzk, 5000);
});

test("invoicesDueSoon: prazdne vstupy a faktury bez splatnosti", () => {
  assert.deepEqual(invoicesDueSoon([], [], { today: "2026-12-02" }), []);
  assert.deepEqual(invoicesDueSoon(null, null, { today: "2026-12-02" }), []);
  const rows = invoicesDueSoon([{ id: "x", klient: "c1", castka: 100 }], [], { today: "2026-12-02" });
  assert.deepEqual(rows, []);
});


test("dormantClients: klient bez platby 90+ dni je dormant", () => {
  const payments = [
    { id: "p1", klient: "c1", castka: 10000, zaplaceno: "2026-08-01", druh: "income", data: {} },
    { id: "p2", klient: "c2", castka: 5000, zaplaceno: "2026-11-28", druh: "income", data: {} },
  ];
  const result = dormantClients(payments, { today: "2026-12-01" });
  assert.deepEqual(result.map((r) => r.clientId), ["c1"]);
  assert.equal(result[0].daysSinceLastPayment > 90, true);
});

test("dormantClients: cerstvy klient neni dormant; prah konfigurovatelny", () => {
  const payments = [
    { id: "p1", klient: "c1", castka: 10000, zaplaceno: "2026-11-20", druh: "income", data: {} },
  ];
  assert.equal(dormantClients(payments, { today: "2026-12-01" }).length, 0);
  assert.equal(dormantClients(payments, { today: "2026-12-01", dormantDays: 5 }).length, 1);
});

test("dormantClients: expense a smazane se ignoruji; bez klienta preskocit", () => {
  const payments = [
    { id: "p1", klient: "c1", castka: -500, zaplaceno: "2026-12-01", druh: "expense", data: {} },
    { id: "p2", klient: "c1", castka: 1000, zaplaceno: "2026-12-01", druh: "income", smazano: true, data: {} },
    { id: "p3", klient: null, castka: 1000, zaplaceno: "2026-12-01", druh: "income", data: {} },
  ];
  assert.equal(dormantClients(payments, { today: "2026-12-01" }).length, 0);
});


test("financialIntegrityReport: orphan platba na neexistujici fakturu", () => {
  const invoices = [{ id: "i1", cislo: "2026/001", data: {} }];
  const payments = [
    { id: "p1", castka: 5000, druh: "income", data: { faktura: "i1" } },
    { id: "p2", castka: 3000, druh: "income", data: { faktura: "i999" } },
  ];
  const report = financialIntegrityReport(invoices, payments);
  assert.equal(report.orphanPayments.length, 1);
  assert.equal(report.orphanPayments[0].paymentId, "p2");
  assert.equal(report.issueCount >= 1, true);
});

test("financialIntegrityReport: duplicitni cisla a prepaid detekce", () => {
  const invoices = [
    { id: "i1", cislo: "2026/001", castka: 10000, mena: "CZK", data: {} },
    { id: "i2", cislo: "2026/001", castka: 5000, mena: "CZK", data: {} },
  ];
  const payments = [
    { id: "p1", castka: 12000, druh: "income", data: { faktura: "i1" } },
  ];
  const report = financialIntegrityReport(invoices, payments);
  assert.equal(report.duplicateNumbers.length, 1);
  assert.equal(report.overpaid.length, 1);
  assert.equal(report.overpaid[0].excess > 0, true);
});

test("financialIntegrityReport: zdrava data = zadne problemy; smazane ignorovany", () => {
  const invoices = [{ id: "i1", cislo: "2026/001", castka: 10000, mena: "CZK", data: {} }];
  const payments = [
    { id: "p1", castka: 10000, druh: "income", data: { faktura: "i1" } },
    { id: "p2", castka: 3000, druh: "income", smazano: true, data: { faktura: "i999" } },
  ];
  const report = financialIntegrityReport(invoices, payments);
  assert.equal(report.issueCount, 0);
});

/* Pausalni vs skutecne vydaje: porovnani metod pro OSVC ve vydajovem pausalu. */
test("expenseRatioComparison: flat vyhrava pro male skutecne vydaje", () => {
  const platby = [
    { typ: "in", castka: 100000, zaplaceno: "2026-03-10", data: {} },
    { typ: "out", castka: -10000, zaplaceno: "2026-03-05", data: {} },
  ];
  const v = expenseRatioComparison(platby, { year: "2026", ratio: 0.6 });
  assert.equal(v.income, 100000);
  assert.equal(v.actualExpenses, 10000);
  assert.equal(v.flatExpenses, 60000);
  assert.equal(v.taxableBaseFlat, 40000);
  assert.equal(v.taxableBaseActual, 90000);
  assert.equal(v.recommendation, "flat");
  assert.equal(v.taxDiff, Math.round((90000 - 40000) * 0.15));
  assert.equal(v.breakEvenRatio, 0.1);
});

test("expenseRatioComparison: actual vyhrava pro velke skutecne vydaje", () => {
  const platby = [
    { typ: "in", castka: 100000, zaplaceno: "2026-01-10", data: {} },
    { typ: "out", castka: -70000, zaplaceno: "2026-02-05", data: {} },
  ];
  const v = expenseRatioComparison(platby, { year: "2026", ratio: 0.6 });
  assert.equal(v.recommendation, "actual");
  assert.equal(v.taxDiff, Math.round((40000 - 30000) * 0.15));
  assert.equal(v.breakEvenRatio, 0.7);
});

test("expenseRatioComparison: nulovy prijem = insufficient-data", () => {
  const platby = [
    { typ: "out", castka: -5000, zaplaceno: "2026-02-05", data: {} },
  ];
  const v = expenseRatioComparison(platby, { year: "2026" });
  assert.equal(v.income, 0);
  assert.equal(v.recommendation, "insufficient-data");
});

test("expenseRatioComparison: FX platba bez kurzu se preskoci, se zamcenym kurzem pocita", () => {
  const platby = [
    { typ: "in", castka: 100000, zaplaceno: "2026-01-10", data: { mena: "CZK" } },
    { typ: "in", castka: 1000, zaplaceno: "2026-01-11", data: { mena: "EUR" } },
    { typ: "in", castka: 1000, zaplaceno: "2026-01-12", data: { mena: "EUR", kurzCzk: 25 } },
    { typ: "in", castka: 999999, zaplaceno: "2025-12-31", data: {} },
    { typ: "in", castka: 5000, zaplaceno: "2026-01-13", smazano: true, data: {} },
  ];
  const v = expenseRatioComparison(platby, { year: "2026", ratio: 0.6 });
  assert.equal(v.income, 125000);
});


test("tax reserve cz_band_1 odpovida flatTax zdroji pravdy 2026", () => {
  const band = TAX_RESERVE_MODES.find((m) => m.id === "cz_band_1");
  /* 2026 hodnota z flatTax.js (novela zpetne snizena na 9162), ne hardcoded fallback */
  assert.equal(band.monthlyCzk, flatBandMonthlyCzk(1, "2026"));
});


test("promisesDueSignal: slib po terminu je overdue, otevreny v horizontu due", () => {
  const promises = [
    { id: 'pr1', text: 'Doplati fakturu', termin: '2026-11-25', splneno: null },
    { id: 'pr2', text: 'Zavola zpatky', termin: '2026-12-05', splneno: null },
    { id: 'pr3', text: 'Splneno davno', termin: '2026-11-01', splneno: '2026-11-02' },
  ];
  const out = m.promisesDueSignal(promises, { today: '2026-12-02', horizonDays: 7 });
  assert.equal(out.overdue.length, 1);
  assert.equal(out.overdue[0].id, 'pr1');
  assert.equal(out.dueSoon.length, 1);
  assert.equal(out.dueSoon[0].id, 'pr2');
  assert.equal(out.done, 1);
});


test("extractAmountFromFilename: parsuje castku z nazvu souboru", () => {
  assert.equal(m.extractAmountFromFilename("faktura_12500czk.pdf"), 12500);
  assert.equal(m.extractAmountFromFilename("2026-11_adobe-599.pdf"), 599);
  assert.equal(m.extractAmountFromFilename("scan-vyuctovani-1250.50.pdf"), 1250.5);
  assert.equal(m.extractAmountFromFilename("photo.jpg"), null);
  assert.equal(m.extractAmountFromFilename("doklad.pdf"), null);
  /* nezamenovat rok 2026 za castku */
  assert.equal(m.extractAmountFromFilename("2026-12-01_scan.jpg"), null);
});


test("cashFlowStressTest: runway v mesicich bez prijmu", () => {
  const payments = [
    { druh: "expense", castka: -20000, zaplaceno: "2026-11-05" },
    { druh: "expense", castka: -25000, zaplaceno: "2026-10-05" },
    { druh: "income", castka: 100000, zaplaceno: "2026-11-10" },
  ];
  const out = m.cashFlowStressTest(payments, { balanceCzk: 90000, today: "2026-12-02" });
  /* prumerny mesicni vydaj ~22500, runway 90000/22500 = 4 mesice */
  assert.ok(out.runwayMonths >= 3 && out.runwayMonths <= 5);
  assert.equal(out.monthlyExpenses > 0, true);
  assert.equal(typeof out.survivalDate, "string");
});

test("cashFlowStressTest: nulove vydaje = infinite runway", () => {
  const out = m.cashFlowStressTest([], { balanceCzk: 50000, today: "2026-12-02" });
  assert.equal(out.runwayMonths, null);
  assert.equal(out.status, "safe");
});

test("cashFlowStressTest: kratky runway je critical", () => {
  const payments = [{ druh: "expense", castka: -50000, zaplaceno: "2026-11-01" }];
  const out = m.cashFlowStressTest(payments, { balanceCzk: 30000, today: "2026-12-02" });
  assert.equal(out.status, "critical");
});


/* clientConcentrationRisk - vlna 16: jeden dominantni klient = obri riziko
   ztraty prijmu a potencialne svarc-system problematika. */
test("clientConcentrationRisk: rovnomerne portfolio je low risk", () => {
  const invoices = [
    { id: "a1", klient: "c1", castka: 100000, stav: "paid", zaplaceno: "2026-06-01" },
    { id: "a2", klient: "c2", castka: 100000, stav: "paid", zaplaceno: "2026-07-01" },
    { id: "a3", klient: "c3", castka: 100000, stav: "paid", zaplaceno: "2026-08-01" },
    { id: "a4", klient: "c4", castka: 100000, stav: "paid", zaplaceno: "2026-09-01" },
  ];
  const clients = [
    { id: "c1", jmeno: "Alfa" }, { id: "c2", jmeno: "Beta" },
    { id: "c3", jmeno: "Gama" }, { id: "c4", jmeno: "Delta" },
  ];
  const out = m.clientConcentrationRisk(invoices, clients, { today: "2026-12-02" });
  assert.equal(out.riskLevel, "low");
  assert.equal(out.topClient.share, 25);
  assert.equal(out.clientCount, 4);
  assert.equal(out.hhi, 2500);
});

test("clientConcentrationRisk: jeden klient 60 procent je high risk", () => {
  const invoices = [
    { id: "a1", klient: "c1", castka: 60000, stav: "paid", zaplaceno: "2026-06-01" },
    { id: "a2", klient: "c2", castka: 40000, stav: "paid", zaplaceno: "2026-07-01" },
  ];
  const clients = [{ id: "c1", jmeno: "Alfa" }, { id: "c2", jmeno: "Beta" }];
  const out = m.clientConcentrationRisk(invoices, clients, { today: "2026-12-02" });
  assert.equal(out.riskLevel, "high");
  assert.equal(out.topClient.id, "c1");
  assert.equal(out.topClient.name, "Alfa");
  assert.equal(out.topClient.share, 60);
  assert.equal(out.topClient.amount, 60000);
  assert.match(out.recommendation, /60%/);
});

test("clientConcentrationRisk: pres 70 procent je critical", () => {
  const invoices = [
    { id: "a1", klient: "c1", castka: 75000, stav: "paid", zaplaceno: "2026-06-01" },
    { id: "a2", klient: "c2", castka: 25000, stav: "paid", zaplaceno: "2026-07-01" },
  ];
  const clients = [{ id: "c1", jmeno: "Alfa" }, { id: "c2", jmeno: "Beta" }];
  const out = m.clientConcentrationRisk(invoices, clients, { today: "2026-12-02" });
  assert.equal(out.riskLevel, "critical");
  assert.equal(out.topClient.share, 75);
  /* HHI = 75^2 + 25^2 = 5625 + 625 */
  assert.equal(out.hhi, 6250);
});

test("clientConcentrationRisk: prazdna data vrati null; stare faktury se nepocitaji", () => {
  assert.equal(m.clientConcentrationRisk([], []), null);
  assert.equal(m.clientConcentrationRisk(null, null), null);
  /* nezaplacene a starsi 12 mesicu nevstupuji do vypoctu */
  const invoices = [
    { id: "a1", klient: "c1", castka: 50000, stav: "unpaid", zaplaceno: "2026-06-01" },
    { id: "a2", klient: "c1", castka: 50000, stav: "paid", zaplaceno: "2025-11-01" },
  ];
  assert.equal(m.clientConcentrationRisk(invoices, [{ id: "c1", jmeno: "Alfa" }], { today: "2026-12-02" }), null);
});

/* clientAgingAcceleration: eskalace platebniho chovani - linear regrese daysLate. */
import { clientAgingAcceleration } from "./finance.js";

test("clientAgingAcceleration: eskalujici klient ma worsening trend a kladny slope", () => {
  const invoices = [
    { id: "i1", klient: "c1", splatnost: "2026-08-01", zaplaceno: "2026-07-30", castka: 1000 },
    { id: "i2", klient: "c1", splatnost: "2026-09-01", zaplaceno: "2026-09-06", castka: 1000 },
    { id: "i3", klient: "c1", splatnost: "2026-10-01", zaplaceno: "2026-10-16", castka: 1000 },
    { id: "i4", klient: "c1", splatnost: "2026-11-01", zaplaceno: "2026-12-01", castka: 1000 },
  ];
  const out = clientAgingAcceleration(invoices, [{ id: "c1", jmeno: "Eskalator" }]);
  assert.equal(out.length, 1);
  assert.equal(out[0].trend, "worsening");
  assert.ok(out[0].slope > 0);
  assert.ok(out[0].riskScore > 0);
  assert.equal(out[0].invoiceCount, 4);
  assert.equal(out[0].clientName, "Eskalator");
});

test("clientAgingAcceleration: stabilni klient ma stable trend", () => {
  const invoices = [
    { id: "i1", klient: "c1", splatnost: "2026-08-01", zaplaceno: "2026-08-05", castka: 1000 },
    { id: "i2", klient: "c1", splatnost: "2026-09-01", zaplaceno: "2026-09-06", castka: 1000 },
    { id: "i3", klient: "c1", splatnost: "2026-10-01", zaplaceno: "2026-10-04", castka: 1000 },
    { id: "i4", klient: "c1", splatnost: "2026-11-01", zaplaceno: "2026-11-05", castka: 1000 },
  ];
  const out = clientAgingAcceleration(invoices, [{ id: "c1", jmeno: "Stabilni" }]);
  assert.equal(out[0].trend, "stable");
  assert.ok(Math.abs(out[0].slope) < 0.5);
});

test("clientAgingAcceleration: zlepsujici se klient ma zaporny slope a improving trend", () => {
  const invoices = [
    { id: "i1", klient: "c1", splatnost: "2026-08-01", zaplaceno: "2026-08-31", castka: 1000 },
    { id: "i2", klient: "c1", splatnost: "2026-09-01", zaplaceno: "2026-09-16", castka: 1000 },
    { id: "i3", klient: "c1", splatnost: "2026-10-01", zaplaceno: "2026-10-08", castka: 1000 },
    { id: "i4", klient: "c1", splatnost: "2026-11-01", zaplaceno: "2026-11-01", castka: 1000 },
  ];
  const out = clientAgingAcceleration(invoices, [{ id: "c1", jmeno: "Zlepsenec" }]);
  assert.equal(out[0].trend, "improving");
  assert.ok(out[0].slope < 0);
  assert.ok(out[0].riskScore < 0);
});

test("clientAgingAcceleration: nedostatek dat, nezaplacene ignorovany, razeni podle riskScore", () => {
  const invoices = [
    { id: "i1", klient: "c1", splatnost: "2026-11-01", zaplaceno: "2026-11-05", castka: 1000 },
    { id: "i2", klient: "c2", splatnost: "2026-09-01", zaplaceno: "2026-09-01", castka: 1000 },
    { id: "i3", klient: "c2", splatnost: "2026-10-01", zaplaceno: "2026-10-10", castka: 1000 },
    { id: "i4", klient: "c2", splatnost: "2026-11-01", zaplaceno: "2026-11-20", castka: 1000 },
    { id: "i5", klient: "c1", splatnost: "2026-12-15", castka: 500 },
  ];
  const out = clientAgingAcceleration(invoices, [
    { id: "c1", jmeno: "Malovka" },
    { id: "c2", jmeno: "Eskalator" },
  ]);
  assert.equal(out.length, 2);
  const malovka = out.find((r) => r.clientId === "c1");
  assert.equal(malovka.trend, "insufficient data");
  assert.equal(malovka.slope, null);
  assert.equal(out[0].clientId, "c2");
  assert.equal(out[0].trend, "worsening");
  /* prazdne vstupy */
  assert.deepEqual(clientAgingAcceleration([], []), []);
  assert.deepEqual(clientAgingAcceleration(null, null), []);
});

import { clientLifetimeValue } from "./finance.js";

/* Vlna 18 - CLV prediction: historicky lifespan klienta + konzervativni
   odhad zbyvajicich mesicu. Churned klient nikdy nedostane vic nez historii. */
test("clientLifetimeValue: dlouhodoby aktivni klient ma predicted vetsi nez historical", () => {
  /* 12 zaplacenych faktur po 10k mesicne, posledni pred mesicem = aktivni.
     reference 2026-12-02 */
  const invoices = [];
  for (let i = 0; i < 12; i++) {
    const month = String(i + 1).padStart(2, "0");
    invoices.push({
      id: "inv" + i,
      klient: "c1",
      castka: 10000,
      vystaveno: "2025-" + month + "-15",
      zaplaceno: "2025-" + month + "-20",
    });
  }
  invoices.push({
    id: "inv12",
    klient: "c1",
    castka: 10000,
    vystaveno: "2026-11-10",
    zaplaceno: "2026-11-15",
  });
  const out = clientLifetimeValue(invoices, [{ id: "c1", jmeno: "Verny" }], { today: "2026-12-02" });
  assert.equal(out.length, 1);
  const row = out[0];
  assert.equal(row.clientId, "c1");
  assert.equal(row.clientName, "Verny");
  assert.equal(row.status, "active");
  assert.ok(row.historicalRevenue > 0);
  assert.ok(row.predictedClv > row.historicalRevenue, "active klient ma predicted nad historii");
  assert.ok(row.lifespanMonths >= 9);
  assert.ok(row.invoiceCount >= 12);
});

test("clientLifetimeValue: churned klient ma predicted rovne historical", () => {
  const invoices = [
    { id: "i1", klient: "c1", castka: 20000, vystaveno: "2025-01-10", zaplaceno: "2025-01-20" },
    { id: "i2", klient: "c1", castka: 20000, vystaveno: "2025-03-10", zaplaceno: "2025-03-20" },
    { id: "i3", klient: "c1", castka: 20000, vystaveno: "2025-05-10", zaplaceno: "2025-05-20" },
  ];
  const out = clientLifetimeValue(invoices, [{ id: "c1", jmeno: "Odesly" }], { today: "2026-12-02" });
  assert.equal(out.length, 1);
  assert.equal(out[0].status, "churned");
  assert.equal(out[0].predictedClv, out[0].historicalRevenue);
  assert.equal(out[0].historicalRevenue, 60000);
});

test("clientLifetimeValue: novy klient s jednou fakturou nespadne a razeni desc", () => {
  const invoices = [
    { id: "i1", klient: "c1", castka: 5000, vystaveno: "2026-11-25", zaplaceno: "2026-11-30" },
    { id: "i2", klient: "c2", castka: 40000, vystaveno: "2026-11-01", zaplaceno: "2026-11-05" },
  ];
  const out = clientLifetimeValue(invoices, [
    { id: "c1", jmeno: "Novacek" },
    { id: "c2", jmeno: "Velky" },
  ], { today: "2026-12-02" });
  assert.equal(out.length, 2);
  const novacek = out.find((r) => r.clientId === "c1");
  assert.equal(novacek.invoiceCount, 1);
  assert.equal(novacek.status, "active");
  assert.ok(Number.isFinite(novacek.avgMonthlyRevenue));
  assert.ok(Number.isFinite(novacek.predictedClv));
  assert.ok(novacek.predictedClv > 0);
  /* razeno predictedClv desc - velky klient je prvni */
  assert.equal(out[0].clientId, "c2");
});

test("clientLifetimeValue: prazdne data vrati prazdne pole, dormant status v meziprostoru", () => {
  assert.deepEqual(clientLifetimeValue([], []), []);
  assert.deepEqual(clientLifetimeValue(null, null), []);
  assert.deepEqual(clientLifetimeValue([{ id: "i1", klient: "c1", castka: 100 }], [{ id: "c1" }]), []);
  /* posledni platba pred 4 mesici = dormant (mezi 3 a 6), konzervativne jen historie */
  const invoices = [
    { id: "i1", klient: "c1", castka: 30000, vystaveno: "2026-01-10", zaplaceno: "2026-01-20" },
    { id: "i2", klient: "c1", castka: 30000, vystaveno: "2026-07-20", zaplaceno: "2026-07-25" },
  ];
  const out = clientLifetimeValue(invoices, [{ id: "c1", jmeno: "Spici" }], { today: "2026-12-02" });
  assert.equal(out[0].status, "dormant");
  assert.equal(out[0].predictedClv, out[0].historicalRevenue);
  /* data envelope: klient a castka mohou zit v record.data */
  const wrapped = clientLifetimeValue(
    [{ id: "i9", data: { klient: "c9", castka: 9000, zaplaceno: "2026-11-28", vystaveno: "2026-11-20" } }],
    [{ id: "c9", jmeno: "Obalka" }],
    { today: "2026-12-02" }
  );
  assert.equal(wrapped.length, 1);
  assert.equal(wrapped[0].historicalRevenue, 9000);
});


test("duplicateClientCandidates: podobni klienti jako merge kandidati", () => {
  const clients = [
    { id: "c1", jmeno: "Firma ABC s.r.o.", data: {} },
    { id: "c2", jmeno: "Firma ABC", data: {} },
    { id: "c3", jmeno: "Uplne Jina Firma", data: {} },
  ];
  const out = m.duplicateClientCandidates(clients);
  assert.equal(out.length, 1);
  assert.ok(out[0].ids.includes("c1") && out[0].ids.includes("c2"));
  assert.equal(typeof out[0].similarity, "number");
});

test("duplicateClientCandidates: email match je silnejsi signal nez nazev", () => {
  const clients = [
    { id: "c1", jmeno: "Alfa", data: { email: "info@firma.cz" } },
    { id: "c2", jmeno: "Beta sro", data: { email: "info@firma.cz" } },
  ];
  const out = m.duplicateClientCandidates(clients);
  assert.equal(out.length, 1);
  assert.equal(out[0].reason, "email");
});

test("duplicateClientCandidates: zadne duplicity prazdny vysledek", () => {
  const clients = [
    { id: "c1", jmeno: "Alfa", data: {} },
    { id: "c2", jmeno: "Beta", data: {} },
  ];
  assert.equal(m.duplicateClientCandidates(clients).length, 0);
});

/* Vlna 19 - partial credit notes: klient zaplati 80%, zbytek je sleva
   nebo reklamace jedne polozky. Bez dobropisu pod originalni fakturou
   je aging a revenue zkresleny. */

test("partialCreditNote: payload ma zapornou castku a vazbu na fakturu", () => {
  const inv = { id: "inv1", cislo: "2026/004", castka: 100000, klient: "c1", zakazka: "j1" };
  const out = partialCreditNote(inv, 20000, { cislo: "DOB 2026/001", today: "2026-12-02", reason: "sleva 20%" });
  assert.ok(out);
  assert.equal(out.castka, -20000);
  assert.equal(out.cislo, "DOB 2026/001");
  assert.equal(out.klient, "c1");
  assert.equal(out.data.creditNoteFor, "inv1");
  assert.equal(out.data.partialCredit, true);
  assert.equal(out.data.creditReason, "sleva 20%");
  assert.equal(out.data.partialCreditPercent, 20);
});

test("partialCreditNote: castka pres fakturu se zamitne", () => {
  const inv = { id: "inv1", castka: 100000 };
  assert.equal(partialCreditNote(inv, 100001, { cislo: "DOB 2026/001", today: "2026-12-02" }), null);
  assert.equal(partialCreditNote(inv, -5, { cislo: "DOB 2026/001", today: "2026-12-02" }), null);
  assert.equal(partialCreditNote(inv, 0, { cislo: "DOB 2026/001", today: "2026-12-02" }), null);
});

test("invoiceEffectiveAmount: odecita partial credits navazane na fakturu", () => {
  const inv = { id: "inv1", castka: 100000 };
  const credits = [
    { id: "cn1", castka: -20000, data: { creditNoteFor: "inv1", partialCredit: true } },
    { id: "cn2", castka: -10000, data: { creditNoteFor: "inv1", partialCredit: true } },
    { id: "cnx", castka: -99999, data: { creditNoteFor: "other", partialCredit: true } },
  ];
  assert.equal(invoiceEffectiveAmount(inv, credits), 70000);
  assert.equal(invoiceEffectiveAmount(inv, []), 100000);
});

test("partialCreditNote: plna castka zamitnuta - patri do full credit workflow", () => {
  const inv = { id: "inv1", castka: 100000 };
  assert.equal(partialCreditNote(inv, 100000, { cislo: "DOB 2026/001", today: "2026-12-02" }), null);
  assert.equal(partialCreditNote({ id: "x", castka: 100, smazano: true }, 50, { cislo: "DOB 2026/001", today: "2026-12-02" }), null);
  assert.equal(partialCreditNote(null, 50, {}), null);
});

/* Vlna 19: sezonni analyza prijmu - freelancerske prijmy jsou typicky Q4 peak
   a letni slabina, seasonal index pomaha planovat cash forecast. */
test("seasonalIncomeAnalysis: konzistentni Q4 peak detekovan", () => {
  const payments = [];
  for (let rok = 2024; rok <= 2025; rok++) {
    for (let mesic = 1; mesic <= 12; mesic++) {
      const mm = String(mesic).padStart(2, "0");
      const castka = mesic === 12 ? 100000 : mesic === 8 ? 40000 : 60000;
      payments.push({ druh: "income", castka, zaplaceno: rok + "-" + mm + "-15" });
    }
  }
  const out = m.seasonalIncomeAnalysis(payments, [], { today: "2026-01-15" });
  assert.equal(out.peakMonth, 12);
  assert.equal(out.lowMonth, 8);
  assert.ok(out.seasonalIndex[12] > 1.2);
  assert.ok(out.seasonalIndex[8] < 0.8);
  assert.equal(out.confidence, "high");
  assert.equal(out.monthsOfData, 24);
  assert.ok(out.insight.length > 0);
  assert.ok(out.insight.includes("December"));
});

test("seasonalIncomeAnalysis: rovnomerne prijmy maji index kolem 1.0", () => {
  const payments = [];
  for (let mesic = 1; mesic <= 12; mesic++) {
    const mm = String(mesic).padStart(2, "0");
    payments.push({ druh: "income", castka: 50000, zaplaceno: "2025-" + mm + "-15" });
  }
  const out = m.seasonalIncomeAnalysis(payments, [], { today: "2026-01-15" });
  for (let mesic = 1; mesic <= 12; mesic++) {
    assert.ok(Math.abs(out.seasonalIndex[mesic] - 1) < 0.01, "mesic " + mesic + ": " + out.seasonalIndex[mesic]);
  }
  assert.ok(out.peakMonth >= 1 && out.peakMonth <= 12);
  assert.equal(out.confidence, "medium");
});

test("seasonalIncomeAnalysis: malo dat = low confidence", () => {
  const payments = [
    { druh: "income", castka: 50000, zaplaceno: "2025-11-15" },
    { druh: "income", castka: 60000, zaplaceno: "2025-12-15" },
  ];
  const out = m.seasonalIncomeAnalysis(payments, [], { today: "2026-01-15" });
  assert.equal(out.confidence, "low");
  assert.equal(out.monthsOfData, 2);
  assert.ok(out.insight.length > 0);
});

test("seasonalIncomeAnalysis: prazdne a null-ish vstupy nepadaji", () => {
  const empty = m.seasonalIncomeAnalysis([], []);
  assert.equal(empty.monthsOfData, 0);
  assert.equal(empty.confidence, "low");
  assert.equal(empty.peakMonth, null);
  assert.equal(empty.lowMonth, null);
  assert.deepEqual(m.seasonalIncomeAnalysis(null, null), empty);
  assert.deepEqual(m.seasonalIncomeAnalysis(undefined, undefined).monthlyAverages, {});
  /* vydaje se nezahrnuji; envelope data.castka a data.zaplaceno ano */
  const mixed = m.seasonalIncomeAnalysis(
    [
      { druh: "expense", castka: 99999, zaplaceno: "2025-12-01" },
      { data: { castka: 30000, zaplaceno: "2025-12-10" } },
    ],
    [],
    { today: "2026-01-15" }
  );
  assert.equal(mixed.monthlyAverages[12], 30000);
  assert.equal(mixed.monthsOfData, 1);
});

test("invoiceAging: partial credit snizuje splatnou castku a sam se nepocita", () => {
  const inv = { id: "inv1", cislo: "2026/010", castka: 100000, stav: "unpaid", vystaveno: "2026-11-01", splatnost: "2026-12-20" };
  const cn = partialCreditNote(inv, 20000, { cislo: "DOB 2026/002", today: "2026-11-15" });
  cn.id = "cn1";
  const aging = invoiceAging([inv, cn], "2026-12-02", []);
  assert.equal(aging.totalUnpaid, 80000);
  assert.equal(aging.unpaidCount, 1);
});


test("depositReconciliationReport: zalohy cekajici na vyuctovani", () => {
  const jobs = [{ id: "j1", nazev: "Web", klient: "c1", cena: 100000, data: {} }];
  const invoices = [
    { zakazka: "j1", castka: 50000, zaplaceno: "2026-10-01", data: { deposit: true } },
    { zakazka: "j1", castka: 50000, zaplaceno: null, data: {} },
  ];
  const out = m.depositReconciliationReport(jobs, invoices);
  /* deposit 50k zaplacena, final 50k nevystavena/nezaplacena - deposit unreconciled */
  assert.ok(Array.isArray(out.rows));
  const row = out.rows.find((r) => r.jobId === "j1");
  assert.ok(row);
  assert.equal(row.depositsPaid, 50000);
});

test("depositReconciliationReport: zakazka bez zaloh neni v reportu", () => {
  const jobs = [{ id: "j1", nazev: "Web", cena: 100000, data: {} }];
  const invoices = [{ zakazka: "j1", castka: 100000, zaplaceno: "2026-10-01", data: {} }];
  const out = m.depositReconciliationReport(jobs, invoices);
  assert.equal(out.rows.length, 0);
});

test("depositReconciliationReport: plne vyuctovana zakazka je ok", () => {
  const jobs = [{ id: "j1", nazev: "Web", cena: 100000, data: {} }];
  const invoices = [
    { zakazka: "j1", castka: 50000, zaplaceno: "2026-10-01", data: { deposit: true } },
    { zakazka: "j1", castka: 50000, zaplaceno: "2026-11-01", data: {} },
  ];
  const out = m.depositReconciliationReport(jobs, invoices);
  const row = out.rows.find((r) => r.jobId === "j1");
  /* bud row neexistuje (skipnuta jako ok) nebo ma fullyReconciled flag */
  if (row) assert.equal(row.fullyReconciled, true);
  else assert.ok(true);
});

test("currencyExposureAnalysis: 100% CZK prijmy maji nulove exposure a risk low", () => {
  const payments = [
    { druh: "income", castka: 50000, zaplaceno: "2026-06-15" },
    { druh: "income", castka: 60000, zaplaceno: "2026-09-15" },
  ];
  const out = m.currencyExposureAnalysis([], payments, { today: "2026-12-02" });
  assert.equal(out.nonCzkShare, 0);
  assert.equal(out.sensitivity5pct, 0);
  assert.equal(out.riskLevel, "low");
  assert.equal(out.dominantForeign, null);
  assert.equal(out.byCurrency.CZK.amount, 110000);
  assert.equal(out.byCurrency.CZK.share, 100);
});

test("currencyExposureAnalysis: 60% EUR prijem je high risk a EUR dominantni", () => {
  /* 6000 EUR pri kurzu 25 = 150 000 CZK, 100 000 CZK -> 60% exposure */
  const payments = [
    { druh: "income", castka: 6000, mena: "EUR", kurzCzk: 25, zaplaceno: "2026-08-10" },
    { druh: "income", castka: 100000, zaplaceno: "2026-09-10" },
  ];
  const out = m.currencyExposureAnalysis([], payments, { today: "2026-12-02" });
  assert.equal(out.nonCzkShare, 60);
  assert.equal(out.riskLevel, "high");
  assert.equal(out.dominantForeign, "EUR");
  assert.equal(out.byCurrency.EUR.amount, 150000);
  assert.equal(out.byCurrency.CZK.share, 40);
});

test("currencyExposureAnalysis: citlivost 5% pohybu kurzu odpovida 5% cizomenove casti", () => {
  /* 4000 EUR pri kurzu 25 = 100 000 CZK z celkovych 200 000 -> sensitivity 5000 */
  const payments = [
    { druh: "income", castka: 4000, mena: "EUR", kurzCzk: 25, zaplaceno: "2026-07-01" },
    { druh: "income", castka: 100000, zaplaceno: "2026-07-15" },
  ];
  const out = m.currencyExposureAnalysis([], payments, { today: "2026-12-02" });
  assert.equal(out.sensitivity5pct, 5000);
  assert.equal(out.nonCzkShare, 50);
  /* medium hranice: 50% je jeste medium, pres 50 uz high */
  assert.equal(out.riskLevel, "medium");
});

test("currencyExposureAnalysis: prazdny stav a zaznamy mimo okno nepadaji", () => {
  assert.deepEqual(m.currencyExposureAnalysis([], []), {
    byCurrency: {},
    nonCzkShare: 0,
    sensitivity5pct: 0,
    dominantForeign: null,
    riskLevel: "low",
    totalCzk: 0,
    months: 12,
  });
  assert.equal(m.currencyExposureAnalysis(null, null).riskLevel, "low");
  /* prijem starsi nez 12 mesicu se do exposure nepocita */
  const old = m.currencyExposureAnalysis(
    [],
    [{ druh: "income", castka: 5000, mena: "EUR", kurzCzk: 25, zaplaceno: "2025-11-01" }],
    { today: "2026-12-02" }
  );
  assert.equal(old.nonCzkShare, 0);
  /* envelope data: mena a kurz v data.* se ctou spravne */
  const env = m.currencyExposureAnalysis(
    [],
    [{ druh: "income", zaplaceno: "2026-10-01", data: { castka: 2000, mena: "EUR", kurzCzk: 25, zaplaceno: "2026-10-01" } }],
    { today: "2026-12-02" }
  );
  assert.equal(env.nonCzkShare, 100);
  assert.equal(env.riskLevel, "high");
});


test("clientEngagementDecay: klesajici velikost faktur signalizuje odchod klienta", () => {
 const invoices = [
 { id: "i1", klient: "c1", castka: 100000, vystaveno: "2026-01-10", mena: "CZK" },
 { id: "i2", klient: "c1", castka: 95000, vystaveno: "2026-02-10", mena: "CZK" },
 { id: "i3", klient: "c1", castka: 40000, vystaveno: "2026-09-10", mena: "CZK" },
 { id: "i4", klient: "c1", castka: 35000, vystaveno: "2026-11-10", mena: "CZK" },
 ];
 const out = clientEngagementDecay(invoices, [{ id: "c1", jmeno: "Firma ABC" }], { today: "2026-12-02" });
 assert.equal(out.length, 1);
 assert.equal(out[0].clientId, "c1");
 assert.equal(out[0].trend, "declining");
 assert.ok(out[0].decayPct > 50);
});

test("clientEngagementDecay: stabilni klient nema alert", () => {
 const invoices = [
 { id: "i1", klient: "c1", castka: 50000, vystaveno: "2026-01-10", mena: "CZK" },
 { id: "i2", klient: "c1", castka: 52000, vystaveno: "2026-06-10", mena: "CZK" },
 { id: "i3", klient: "c1", castka: 51000, vystaveno: "2026-11-10", mena: "CZK" },
 ];
 const out = clientEngagementDecay(invoices, [{ id: "c1", jmeno: "Firma ABC" }], { today: "2026-12-02" });
 assert.equal(out.length, 0);
});

/* Expense deduplication: freelancer zada stejny vydaj dvakrat - rucne + CSV import.
   Duplicita v danove evidenci je problem pri kontrole, detector hlida pary. */
test("expenseDuplicates: prazdne/null vstupy vraci prazdne pole", () => {
  assert.deepEqual(m.expenseDuplicates(null), []);
  assert.deepEqual(m.expenseDuplicates(undefined), []);
  assert.deepEqual(m.expenseDuplicates([]), []);
  assert.deepEqual(m.expenseDuplicates("nonsense"), []);
});

test("expenseDuplicates: income platby se ignoruji, smazane taky", () => {
  const payments = [
    { id: "p1", amount: -599, description: "Adobe", date: "2026-11-01", data: { typ: "income" } },
    { id: "p2", amount: -599, description: "Adobe", date: "2026-11-02", data: { typ: "income" } },
    { id: "p3", amount: -599, description: "Adobe", date: "2026-11-01", smazano: true, data: { typ: "expense" } },
    { id: "p4", amount: -599, description: "Adobe", date: "2026-11-01", data: { typ: "expense" } },
  ];
  assert.deepEqual(m.expenseDuplicates(payments), []);
});

test("expenseDuplicates: stejne datum+castka+popis je high confidence", () => {
  const payments = [
    { id: "p1", amount: -599, description: "Adobe Creative Cloud", date: "2026-11-10", data: { typ: "expense" } },
    { id: "p2", amount: -599, description: "Adobe Creative Cloud", date: "2026-11-10", data: { typ: "expense" } },
  ];
  const out = m.expenseDuplicates(payments);
  assert.equal(out.length, 1);
  assert.equal(out[0].confidence, "high");
  assert.equal(out[0].daysApart, 0);
  assert.equal(out[0].paymentA.id, "p1");
  assert.equal(out[0].paymentB.id, "p2");
  assert.ok(typeof out[0].reason === "string" && out[0].reason.length > 0);
});

test("expenseDuplicates: stejny popis+castka, datumy do 7 dni je medium", () => {
  const payments = [
    { id: "p1", amount: -599, description: "Adobe", date: "2026-11-01", data: { typ: "expense" } },
    { id: "p2", amount: -599, description: "Adobe", date: "2026-11-05", data: { typ: "expense" } },
  ];
  const out = m.expenseDuplicates(payments);
  assert.equal(out.length, 1);
  assert.equal(out[0].confidence, "medium");
  assert.equal(out[0].daysApart, 4);
});

test("expenseDuplicates: datumy 8-14 dni od sebe je low, pres 14 nic", () => {
  const base = [
    { id: "p1", amount: -599, description: "Adobe", date: "2026-11-01", data: { typ: "expense" } },
    { id: "p2", amount: -599, description: "Adobe", date: "2026-11-11", data: { typ: "expense" } },
    { id: "p3", amount: -599, description: "Adobe", date: "2026-12-20", data: { typ: "expense" } },
  ];
  const out = m.expenseDuplicates(base);
  assert.equal(out.length, 1);
  assert.equal(out[0].confidence, "low");
  assert.equal(out[0].daysApart, 10);
});

test("expenseDuplicates: ruzne castky nebo popisy netvori par", () => {
  const payments = [
    { id: "p1", amount: -599, description: "Adobe", date: "2026-11-01", data: { typ: "expense" } },
    { id: "p2", amount: -600, description: "Adobe", date: "2026-11-01", data: { typ: "expense" } },
    { id: "p3", amount: -599, description: "Figma", date: "2026-11-01", data: { typ: "expense" } },
  ];
  assert.deepEqual(m.expenseDuplicates(payments), []);
});

test("expenseDuplicates: popis jeden obsahuje druhy - normalizace case/trim", () => {
  const payments = [
    { id: "p1", amount: -599, description: "  ADOBE  ", date: "2026-11-01", data: { typ: "expense" } },
    { id: "p2", amount: -599, description: "Adobe Creative Cloud", date: "2026-11-02", data: { typ: "expense" } },
  ];
  const out = m.expenseDuplicates(payments);
  assert.equal(out.length, 1);
  assert.equal(out[0].confidence, "medium");
});

test("expenseDuplicates: data envelope data.popis a data.datum fallback", () => {
  const payments = [
    { id: "p1", data: { typ: "expense", popis: "Notion", castka: 250, datum: "2026-11-01" } },
    { id: "p2", data: { typ: "expense", popis: "Notion", castka: 250, datum: "2026-11-03" } },
  ];
  const out = m.expenseDuplicates(payments);
  assert.equal(out.length, 1);
  assert.equal(out[0].confidence, "medium");
});

test("expenseDuplicates: stejna castka v ruznych menach neni duplicita", () => {
  const payments = [
    { id: "p1", castka: -20, popis: "Adobe", zaplaceno: "2026-12-01", mena: "EUR", data: { typ: "expense" } },
    { id: "p2", castka: -20, popis: "Adobe", zaplaceno: "2026-12-01", mena: "CZK", data: { typ: "expense" } },
  ];
  assert.deepEqual(m.expenseDuplicates(payments), []);
});

test("expenseDuplicates: stejna castka ve stejne mene je duplicita", () => {
  const payments = [
    { id: "p1", castka: -20, popis: "Adobe", zaplaceno: "2026-12-01", mena: "EUR", data: { typ: "expense" } },
    { id: "p2", castka: -20, popis: "Adobe", zaplaceno: "2026-12-01", mena: "EUR", data: { typ: "expense" } },
  ];
  const out = m.expenseDuplicates(payments);
  assert.equal(out.length, 1);
  assert.equal(out[0].currency, "EUR");
  assert.match(out[0].reason, /EUR/);
});

test("expenseDuplicates: par se nevraci dvakrat, platba muze byt ve vice parech", () => {
  const payments = [
    { id: "p1", amount: -599, description: "Adobe", date: "2026-11-01", data: { typ: "expense" } },
    { id: "p2", amount: -599, description: "Adobe", date: "2026-11-01", data: { typ: "expense" } },
    { id: "p3", amount: -599, description: "Adobe", date: "2026-11-01", data: { typ: "expense" } },
  ];
  const out = m.expenseDuplicates(payments);
  assert.equal(out.length, 3);
  const keys = out.map((o) => [o.paymentA.id, o.paymentB.id].sort().join("+")).sort();
  assert.deepEqual(keys, ["p1+p2", "p1+p3", "p2+p3"]);
});

test("expenseDuplicates: serazeno dle confidence pak daysApart", () => {
  const payments = [
    { id: "low1", amount: -100, description: "A tool", date: "2026-11-01", data: { typ: "expense" } },
    { id: "low2", amount: -100, description: "A tool", date: "2026-11-11", data: { typ: "expense" } },
    { id: "high1", amount: -200, description: "B tool", date: "2026-11-01", data: { typ: "expense" } },
    { id: "high2", amount: -200, description: "B tool", date: "2026-11-01", data: { typ: "expense" } },
    { id: "med1", amount: -300, description: "C tool", date: "2026-11-01", data: { typ: "expense" } },
    { id: "med2", amount: -300, description: "C tool", date: "2026-11-03", data: { typ: "expense" } },
  ];
  const out = m.expenseDuplicates(payments);
  assert.deepEqual(out.map((o) => o.confidence), ["high", "medium", "low"]);
});

test("expenseDuplicates: vydaj poznany jen zaporne castkou bez typu", () => {
  const payments = [
    { id: "p1", amount: -599, description: "Adobe", date: "2026-11-01" },
    { id: "p2", amount: -599, description: "Adobe", date: "2026-11-01" },
    { id: "p3", amount: 599, description: "Adobe refund", date: "2026-11-01" },
  ];
  const out = m.expenseDuplicates(payments);
  assert.equal(out.length, 1);
});


test("suggestedPaymentTerms: chronickeho late payera zkratit splatnost", () => {
 const invoices = [
 { id: "i1", klient: "c1", castka: 50000, vystaveno: "2026-01-10", splatnost: "2026-01-24", zaplaceno: "2026-02-15", mena: "CZK" },
 { id: "i2", klient: "c1", castka: 60000, vystaveno: "2026-03-10", splatnost: "2026-03-24", zaplaceno: "2026-04-20", mena: "CZK" },
 { id: "i3", klient: "c1", castka: 55000, vystaveno: "2026-06-10", splatnost: "2026-06-24", zaplaceno: "2026-07-30", mena: "CZK" },
 ];
 const out = suggestedPaymentTerms(invoices, "c1");
 assert.ok(out);
 assert.ok(out.avgDaysLate > 20);
 assert.equal(out.recommendation, "shorten");
 assert.ok(out.suggestedDays <= 14);
});

test("suggestedPaymentTerms: spolehlivy klient standard nebo prodlouzeni", () => {
 const invoices = [
 { id: "i1", klient: "c1", castka: 50000, vystaveno: "2026-01-10", splatnost: "2026-01-24", zaplaceno: "2026-01-20", mena: "CZK" },
 { id: "i2", klient: "c1", castka: 60000, vystaveno: "2026-03-10", splatnost: "2026-03-24", zaplaceno: "2026-03-22", mena: "CZK" },
 ];
 const out = suggestedPaymentTerms(invoices, "c1");
 assert.ok(out);
 assert.equal(out.recommendation, "standard");
});

test("cashConversionCycle: pod 3 zaplacene faktury vraci null", () => {
  assert.equal(m.cashConversionCycle([]), null);
  assert.equal(
    m.cashConversionCycle([
      { id: "i1", vystaveno: "2026-01-01", zaplaceno: "2026-01-15" },
      { id: "i2", vystaveno: "2026-02-01", zaplaceno: "2026-02-15" },
    ]),
    null
  );
});

test("cashConversionCycle: nezaplacene, smazane a faktury bez datumu se preskakuji", () => {
  const invoices = [
    { id: "i1", vystaveno: "2026-01-01", zaplaceno: "2026-01-11" },
    { id: "i2", vystaveno: "2026-01-05", zaplaceno: "2026-01-15" },
    { id: "i3", vystaveno: "2026-01-10", zaplaceno: "2026-01-20" },
    { id: "i4", vystaveno: "2026-01-12" },
    { id: "i5", vystaveno: "2026-01-12", zaplaceno: "2026-01-30", smazano: true },
    { id: "i6", zaplaceno: "2026-01-30" },
  ];
  const out = m.cashConversionCycle(invoices, { todayStr: "2026-02-01" });
  assert.ok(out);
  assert.equal(out.monthlySeries.length, 1);
  assert.equal(out.monthlySeries[0].count, 3);
  assert.equal(out.monthlySeries[0].month, "2026-01");
  assert.equal(out.monthlySeries[0].avgDays, 10);
});

test("cashConversionCycle: zaporne dny (zaloha zaplacena pred vystavenim) se zahrnu a flaguji", () => {
  const invoices = [
    { id: "i1", vystaveno: "2026-01-10", zaplaceno: "2026-01-05" },
    { id: "i2", vystaveno: "2026-01-10", zaplaceno: "2026-01-15" },
    { id: "i3", vystaveno: "2026-01-10", zaplaceno: "2026-01-20" },
  ];
  const out = m.cashConversionCycle(invoices, { todayStr: "2026-02-01" });
  assert.ok(out);
  assert.equal(out.prepaidCount, 1);
  assert.equal(out.monthlySeries[0].count, 3);
  assert.equal(out.monthlySeries[0].avgDays, 3.3);
});

test("cashConversionCycle: zhorsujici se trend pozna positive slope a worsening", () => {
  const months = ["2025-12", "2026-01", "2026-02"];
  const avgs = [15, 20, 25];
  const invoices = [];
  months.forEach((mo, idx) => {
    invoices.push({
      id: "w" + idx,
      vystaveno: mo + "-01",
      zaplaceno: null,
    });
    const paid = new Date(Date.UTC(Number(mo.slice(0, 4)), Number(mo.slice(5, 7)) - 1, 1 + avgs[idx]));
    invoices[idx].zaplaceno = paid.toISOString().slice(0, 10);
  });
  const out = m.cashConversionCycle(invoices, { todayStr: "2026-03-15" });
  assert.ok(out);
  assert.equal(out.trend, "worsening");
  assert.equal(out.interpretation, "worsening");
  assert.ok(out.slope > 0);
  assert.equal(out.latestMonthAvg, 25);
  assert.equal(out.portfolioAvgDays, 20);
  assert.equal(out.portfolioMedianDays, 20);
});

test("cashConversionCycle: stabilni faktury davaji stable a slope blizko nuly", () => {
  const mk = (mo, days, id) => {
    const d = new Date(Date.UTC(2026, Number(mo) - 1, 1 + days));
    return { id, vystaveno: "2026-" + mo + "-01", zaplaceno: d.toISOString().slice(0, 10) };
  };
  const out = m.cashConversionCycle(
    [mk("01", 10, "a"), mk("02", 10, "b"), mk("03", 10, "c"), mk("04", 11, "d")],
    { todayStr: "2026-05-01" }
  );
  assert.ok(out);
  assert.equal(out.trend, "stable");
  assert.ok(Math.abs(out.slope) < 0.5);
});

test("cashConversionCycle: zlepsujici se trend je improving a slope zaporna", () => {
  const mk = (mo, days, id) => {
    const d = new Date(Date.UTC(2026, Number(mo) - 1, 1 + days));
    return { id, vystaveno: "2026-" + mo + "-01", zaplaceno: d.toISOString().slice(0, 10) };
  };
  const out = m.cashConversionCycle(
    [mk("01", 30, "a"), mk("02", 20, "b"), mk("03", 10, "c")],
    { todayStr: "2026-04-01" }
  );
  assert.ok(out);
  assert.equal(out.trend, "improving");
  assert.ok(out.slope < 0);
});

test("cashConversionCycle: mesicni serie je max 12 mesicu a serazena", () => {
  const invoices = [];
  for (let i = 0; i < 15; i++) {
    const d = new Date(Date.UTC(2025, i, 1));
    const mo = d.toISOString().slice(0, 7);
    const paid = new Date(d.getTime() + 10 * 86400000);
    invoices.push({ id: "x" + i, vystaveno: mo + "-01", zaplaceno: paid.toISOString().slice(0, 10) });
  }
  const out = m.cashConversionCycle(invoices, { todayStr: "2026-04-15" });
  assert.ok(out);
  assert.equal(out.monthlySeries.length, 11);
  const keys = out.monthlySeries.map((r) => r.month);
  assert.deepEqual([...keys].sort(), keys);
});

test("cashConversionCycle: envelope data envelope fallback se cte", () => {
  const invoices = [
    { id: "i1", data: { vystaveno: "2026-01-01", zaplaceno: "2026-01-11" } },
    { id: "i2", data: { vystaveno: "2026-01-05", zaplaceno: "2026-01-20" } },
    { id: "i3", data: { vystaveno: "2026-01-10", zaplaceno: "2026-01-25" } },
  ];
  const out = m.cashConversionCycle(invoices, { todayStr: "2026-02-01" });
  assert.ok(out);
  assert.equal(out.portfolioMedianDays, 15);
});

test("cashConversionCycle: yearAgoMonthAvg je null kdyz mesic pred rokem neni", () => {
  const invoices = [
    { id: "i1", vystaveno: "2026-01-01", zaplaceno: "2026-01-11" },
    { id: "i2", vystaveno: "2026-02-01", zaplaceno: "2026-02-11" },
    { id: "i3", vystaveno: "2026-03-01", zaplaceno: "2026-03-11" },
  ];
  const out = m.cashConversionCycle(invoices, { todayStr: "2026-03-15" });
  assert.ok(out);
  assert.equal(out.yearAgoMonthAvg, null);
  assert.equal(out.yearAgoDeltaDays, null);
});

test("cashConversionCycle: yearAgoMonthAvg a delta kdyz mesic pred rokem existuje", () => {
  const mk = (ymd, days, id) => {
    const d0 = parseTestDate(ymd);
    const paid = new Date(d0.getTime() + days * 86400000);
    return { id, vystaveno: ymd, zaplaceno: paid.toISOString().slice(0, 10) };
  };
  function parseTestDate(ymd) {
    const [y, mo, d] = ymd.split("-").map(Number);
    return new Date(Date.UTC(y, mo - 1, d));
  }
  const out = m.cashConversionCycle(
    [
      mk("2025-03-01", 30, "old"),
      mk("2026-01-01", 10, "a"),
      mk("2026-02-01", 10, "b"),
      mk("2026-03-01", 10, "c"),
    ],
    { todayStr: "2026-03-15" }
  );
  assert.ok(out);
  assert.equal(out.yearAgoMonthAvg, 30);
  assert.equal(out.yearAgoDeltaDays, -20);
});

test("cashConversionCycle: zaplaceno jen stavem paid bez data se preskoci", () => {
  const invoices = [
    { id: "i1", vystaveno: "2026-01-01", zaplaceno: "2026-01-11" },
    { id: "i2", vystaveno: "2026-01-05", zaplaceno: "2026-01-15" },
    { id: "i3", vystaveno: "2026-01-10", zaplaceno: "2026-01-20" },
    { id: "i4", vystaveno: "2026-01-12", stav: "paid" },
  ];
  const out = m.cashConversionCycle(invoices, { todayStr: "2026-02-01" });
  assert.ok(out);
  assert.equal(out.monthlySeries[0].count, 3);
});


test("clientOnboardingAudit: aktivni klient bez ICO a emailu je high risk", () => {
 const clients = [
 { id: "c1", jmeno: "Firma ABC", data: {} },
 { id: "c2", jmeno: "Komplet sro", data: { ico: "12345678", dic: "CZ12345678", email: "a@b.cz" } },
 ];
 const invoices = [
 { id: "i1", klient: "c1", castka: 50000, vystaveno: "2026-11-01", mena: "CZK" },
 ];
 const out = clientOnboardingAudit(clients, { invoices });
 const c1 = out.find((r) => r.clientId === "c1");
 assert.ok(c1);
 assert.equal(c1.riskLevel, "high");
 assert.ok(c1.missing.includes("ico"));
 assert.ok(c1.missing.includes("email"));
 const c2 = out.find((r) => r.clientId === "c2");
 assert.ok(!c2 || c2.missing.length === 0);
});

test("clientOnboardingAudit: neaktivni klient bez historie se nehlasi", () => {
 const clients = [{ id: "c1", jmeno: "Stary klient", data: {} }];
 const out = clientOnboardingAudit(clients, { invoices: [] });
 assert.equal(out.length, 0);
});

test("clientYearlySummary: rozlisuje klienta pres zakazka->job.klient", () => {
  const jobs = [{ id: "j1", klient: "Firma ABC" }];
  const payments = [{ id: "p1", castka: 5000, datum: "2026-03-01", zakazka: "j1" }];
  const out = clientYearlySummary(payments, 2026, jobs);
  assert.equal(out.length, 1);
  assert.equal(out[0].klient, "Firma ABC");
});

test("clientYearlySummary: primy klient ma prednost pred zakazka resoluci", () => {
  const jobs = [{ id: "j1", klient: "Pres Zakazku" }];
  const payments = [{ id: "p1", castka: 5000, datum: "2026-03-01", zakazka: "j1", klient: "Primo" }];
  const out = clientYearlySummary(payments, 2026, jobs);
  assert.equal(out[0].klient, "Primo");
});

test("clientYearlySummary: platba pres payment.data.faktura dostane klienta faktury", () => {
  const invoices = [
    { id: "i1", klient: "c1" },
    { id: "i2", zakazka: "j1" },
  ];
  const jobs = [{ id: "j1", klient: "c2" }];
  const payments = [
    { id: "p1", castka: 25000, datum: "2026-03-01", data: { faktura: "i1" } },
    { id: "p2", castka: 8000, datum: "2026-04-01", data: { faktura: "i2" } },
  ];
  const out = clientYearlySummary(payments, 2026, jobs, invoices);
  assert.equal(out.length, 2);
  assert.equal(out[0].klient, "c1");
  assert.equal(out[0].paidCzk, 25000);
  assert.equal(out[1].klient, "c2");
  assert.equal(out[1].paidCzk, 8000);
});

test("financialIntegrityReport: zaplaceno pred vystavenim je chronologicka chyba", () => {
  const out = financialIntegrityReport(
    [{ id: "i1", cislo: "2026-001", castka: 1000, vystaveno: "2026-03-10", zaplaceno: "2026-03-01", data: {} }],
    []
  );
  assert.equal(out.paidBeforeIssued.length, 1);
  assert.equal(out.paidBeforeIssued[0].zaplaceno, "2026-03-01");
  assert.equal(out.issueCount, 1);
});

test("financialIntegrityReport: zaplaceno po vystaveni je v poradku", () => {
  const out = financialIntegrityReport(
    [{ id: "i1", cislo: "2026-001", castka: 1000, vystaveno: "2026-03-01", zaplaceno: "2026-03-10", data: {} }],
    []
  );
  assert.equal(out.paidBeforeIssued.length, 0);
});

test("financialIntegrityReport: faktura bez zaplaceno nebo bez vystaveno se nehlasi", () => {
  const out = financialIntegrityReport(
    [{ id: "i1", cislo: "2026-001", castka: 1000, vystaveno: "2026-03-10", zaplaceno: null, data: {} }],
    []
  );
  assert.equal(out.paidBeforeIssued.length, 0);
});

/* --- mergeClients / clientLinkCounts: merge duplicitnich klientu --- */

test("mergeClients: sam se sebou a chybejici klient vraci null", () => {
  const collections = { clients: [{ id: "c1", jmeno: "Ateso" }] };
  assert.equal(m.mergeClients("c1", "c1", collections), null);
  assert.equal(m.mergeClients("c1", "cX", collections), null);
  assert.equal(m.mergeClients("", "c1", collections), null);
  assert.equal(m.mergeClients(null, null, {}), null);
});

test("mergeClients: prelinkuje vsechny kolekce z drop na keep", () => {
  const collections = {
    clients: [
      { id: "keep", jmeno: "Ateso s.r.o." },
      { id: "drop", jmeno: "Ateso" },
    ],
    jobs: [
      { id: "j1", klient: "drop", nazev: "Web" },
      { id: "j2", klient: "keep", nazev: "Eshop" },
      { id: "j3", klient: "drop", smazano: true },
    ],
    invoices: [
      { id: "i1", klient: "drop", cislo: "2026-001" },
      { id: "i2", klient: "other", cislo: "2026-002" },
    ],
    payments: [
      { id: "p1", klient: "drop", castka: 100 },
      { id: "p2", data: { klient: "drop" }, castka: 200 },
      { id: "p3", klient: "drop", data: { klient: "drop", mena: "CZK" }, castka: 300 },
    ],
    activities: [{ id: "a1", klient: "drop", typ: "Note" }],
    contacts: [{ id: "k1", klient: "drop", jmeno: "Jan" }],
    leads: [{ id: "l1", data: { convertedClientId: "drop" } }],
  };
  const plan = m.mergeClients("keep", "drop", collections);
  assert.ok(plan);
  assert.equal(plan.relinkedCount, 8);
  const byId = new Map(plan.updates.map((u) => [u.collection + ":" + u.id, u.patch]));
  /* jobs: j1 prelinkovan, j2 nedotcen, smazany j3 preskocen */
  assert.deepEqual(byId.get("jobs:j1"), { klient: "keep" });
  assert.equal(byId.has("jobs:j2"), false);
  assert.equal(byId.has("jobs:j3"), false);
  /* invoices: top-level klient */
  assert.deepEqual(byId.get("invoices:i1"), { klient: "keep" });
  assert.equal(byId.has("invoices:i2"), false);
  /* payments: top-level i vnoreny klient, pri obou najednou jeden patch */
  assert.deepEqual(byId.get("payments:p1"), { klient: "keep" });
  assert.deepEqual(byId.get("payments:p2"), { data: { klient: "keep" } });
  assert.deepEqual(byId.get("payments:p3"), { klient: "keep", data: { klient: "keep", mena: "CZK" } });
  /* activities, contacts, leads */
  assert.deepEqual(byId.get("activities:a1"), { klient: "keep" });
  assert.deepEqual(byId.get("contacts:k1"), { klient: "keep" });
  assert.deepEqual(byId.get("leads:l1"), { data: { convertedClientId: "keep" } });
});

test("mergeClients: zadne ztraty - data patch zachova ostatni klice zaznamu", () => {
  const collections = {
    clients: [
      { id: "keep", jmeno: "A" },
      { id: "drop", jmeno: "B" },
    ],
    payments: [
      { id: "p1", data: { klient: "drop", faktura: "i9", mena: "EUR", kurz: 25 } },
    ],
  };
  const plan = m.mergeClients("keep", "drop", collections);
  const patch = plan.updates[0].patch;
  assert.equal(patch.data.klient, "keep");
  assert.equal(patch.data.faktura, "i9");
  assert.equal(patch.data.mena, "EUR");
  assert.equal(patch.data.kurz, 25);
});

test("mergeClients: pole klienta - neprazdne keep vyhrava, prazdne doplni drop", () => {
  const collections = {
    clients: [
      { id: "keep", jmeno: "Ateso s.r.o.", kontakt: "info@ateso.cz", data: { web: "ateso.cz", paymentTermDays: 30 } },
      { id: "drop", jmeno: "Ateso", kontakt: "drop@ateso.cz", mesto: "Praha", poznamka: "retainer", data: { web: "drop.cz", ico: "05277891", dic: "CZ05277891" } },
    ],
    jobs: [],
  };
  const plan = m.mergeClients("keep", "drop", collections);
  assert.ok(plan.clientPatch);
  /* kontakt keep je neprazdny - drop verze prohraje */
  assert.equal(plan.clientPatch.kontakt, undefined);
  /* mesto a poznamka keep nema - doplni se z drop */
  assert.equal(plan.clientPatch.mesto, "Praha");
  assert.equal(plan.clientPatch.poznamka, "retainer");
  /* data: web keep vyhrava, ico/dic se doplni, paymentTermDays zustane */
  assert.equal(plan.clientPatch.data.web, "ateso.cz");
  assert.equal(plan.clientPatch.data.ico, "05277891");
  assert.equal(plan.clientPatch.data.dic, "CZ05277891");
  assert.equal(plan.clientPatch.data.paymentTermDays, 30);
});

test("mergeClients: nula vazeb a nic k doplneni - clientPatch null, updates prazdne", () => {
  const collections = {
    clients: [
      { id: "keep", jmeno: "A", data: { ico: "1" } },
      { id: "drop", jmeno: "B", data: { ico: "1" } },
    ],
    jobs: [{ id: "j1", klient: "someone-else" }],
  };
  const plan = m.mergeClients("keep", "drop", collections);
  assert.ok(plan);
  assert.equal(plan.clientPatch, null);
  assert.equal(plan.updates.length, 0);
  assert.equal(plan.relinkedCount, 0);
});

test("mergeClients: smazany drop klient se nemerguje", () => {
  const collections = {
    clients: [
      { id: "keep", jmeno: "A" },
      { id: "drop", jmeno: "B", smazano: true },
    ],
  };
  assert.equal(m.mergeClients("keep", "drop", collections), null);
});

test("clientLinkCounts: pocita vazby per kolekce bez dvojiteho zapocteni", () => {
  const collections = {
    clients: [{ id: "c1" }],
    jobs: [{ id: "j1", klient: "c1" }, { id: "j2", klient: "c1", smazano: true }],
    payments: [
      { id: "p1", klient: "c1", data: { klient: "c1" } },
      { id: "p2", data: { klient: "c1" } },
    ],
    contacts: [{ id: "k1", klient: "c1" }],
  };
  const out = m.clientLinkCounts("c1", collections);
  /* p1 referencuje obema cestami, pocita se jednou; smazany job ne */
  assert.equal(out.total, 4);
  assert.equal(out.byCollection.jobs, 1);
  assert.equal(out.byCollection.payments, 2);
  assert.equal(out.byCollection.contacts, 1);
  assert.equal(m.clientLinkCounts("cX", collections).total, 0);
  assert.equal(m.clientLinkCounts("", collections).total, 0);
});

test("clientLifetimeValue: jedna faktura neda projekci - run-rate bez recurrence dukazu je fikce", () => {
  /* QA sweep 2026-12-09: klient s jedinou zaplacenou fakturou 24k dostal
     predikci 288k (24k x 12 mesicu). Jednorazova platba neni mesicni prijem
     a nafouknuty odhad klamal prioritizaci klientu. */
  const invoices = [
    { id: "i1", klient: "c1", castka: 24000, vystaveno: "2026-11-20", zaplaceno: "2026-11-28" },
  ];
  const out = clientLifetimeValue(invoices, [{ id: "c1", jmeno: "Jednorazovy" }], { today: "2026-12-09" });
  assert.equal(out.length, 1);
  assert.equal(out[0].status, "active");
  assert.equal(out[0].invoiceCount, 1);
  assert.equal(out[0].predictedClv, out[0].historicalRevenue);
  assert.equal(out[0].predictedClv, 24000);
});

test("clientLifetimeValue: dve faktury aktivniho klienta projekci povoluji", () => {
  const invoices = [
    { id: "i1", klient: "c1", castka: 24000, vystaveno: "2026-09-20", zaplaceno: "2026-09-28" },
    { id: "i2", klient: "c1", castka: 24000, vystaveno: "2026-11-20", zaplaceno: "2026-11-28" },
  ];
  const out = clientLifetimeValue(invoices, [{ id: "c1", jmeno: "Opakovany" }], { today: "2026-12-09" });
  assert.equal(out[0].invoiceCount, 2);
  assert.ok(out[0].predictedClv > out[0].historicalRevenue, "recurrence dukaz povoluje projekci nad historii");
});

/* --- jobsReadyToAutoPaid (R5 vlna 9 #2) --- */

test("jobsReadyToAutoPaid: plne uhrazena zakazka v In delivery je ready", () => {
  const job = { id: "j1", nazev: "Web", cena: 20000, faze: 5, data: {} };
  const invoices = [
    { id: "i1", zakazka: "j1", cislo: "ZAL 2026-01", castka: 8000, stav: "paid", zaplaceno: "2026-10-01" },
    { id: "i2", zakazka: "j1", cislo: "2026-02", castka: 12000, stav: "paid", zaplaceno: "2026-12-01" },
  ];
  assert.deepEqual(jobsReadyToAutoPaid([job], invoices).map((j) => j.id), ["j1"]);
});

test("jobsReadyToAutoPaid: nedokoncena prace se neposouva i kdyz je zaplacena", () => {
  /* Prepaid zakazka ve fazi 0-4: penize neznamenaji predani dila. */
  const invoices = [{ id: "i1", zakazka: "j1", cislo: "2026-01", castka: 10000, stav: "paid", zaplaceno: "2026-12-01" }];
  for (const faze of [0, 1, 2, 3, 4]) {
    const job = { id: "j1", cena: 10000, faze, data: {} };
    assert.equal(jobsReadyToAutoPaid([job], invoices).length, 0, "faze " + faze);
  }
});

test("jobsReadyToAutoPaid: castecne uhrazeni ani nezaplacena faktura nestaci", () => {
  const job = { id: "j1", cena: 10000, faze: 5, data: {} };
  const partial = [{ id: "i1", zakazka: "j1", cislo: "2026-01", castka: 5000, stav: "paid", zaplaceno: "2026-12-01" }];
  assert.equal(jobsReadyToAutoPaid([job], partial).length, 0);
  const unpaid = [{ id: "i1", zakazka: "j1", cislo: "2026-01", castka: 10000, stav: "unpaid", zaplaceno: null }];
  assert.equal(jobsReadyToAutoPaid([job], unpaid).length, 0);
});

test("jobsReadyToAutoPaid: autoPaidAt flag zamezi opakovanemu posunu po revertu", () => {
  /* Uzivatel rucne vratil zakazku zpatky - automatika mu nesmi bojovat. */
  const job = { id: "j1", cena: 10000, faze: 5, data: { autoPaidAt: "2026-12-09T10:00:00Z" } };
  const invoices = [{ id: "i1", zakazka: "j1", cislo: "2026-01", castka: 10000, stav: "paid", zaplaceno: "2026-12-01" }];
  assert.equal(jobsReadyToAutoPaid([job], invoices).length, 0);
});

test("jobsReadyToAutoPaid: hodinove a smazane zakazky se nikdy neposouvaji", () => {
  const invoices = [{ id: "i1", zakazka: "j1", cislo: "2026-01", castka: 10000, stav: "paid", zaplaceno: "2026-12-01" }];
  assert.equal(jobsReadyToAutoPaid([{ id: "j1", cena: null, faze: 5, data: {} }], invoices).length, 0, "bez ceny");
  assert.equal(jobsReadyToAutoPaid([{ id: "j1", cena: 0, faze: 5, data: {} }], invoices).length, 0, "nulova cena");
  assert.equal(jobsReadyToAutoPaid([{ id: "j1", cena: 10000, faze: 5, smazano: true, data: {} }], invoices).length, 0, "smazana");
});

test("jobsReadyToAutoPaid: smazana faktura se jako uhrazena nepocita", () => {
  const job = { id: "j1", cena: 10000, faze: 5, data: {} };
  const invoices = [{ id: "i1", zakazka: "j1", cislo: "2026-01", castka: 10000, stav: "paid", zaplaceno: "2026-12-01", smazano: true }];
  assert.equal(jobsReadyToAutoPaid([job], invoices).length, 0);
});

test("agingReportRows: dobropisy preskoceny a effective castka puvodni faktury", () => {
  /* Core review high #2: faktura 1000 s dobropisem 400 exportuje 600,
     ne 1000 + kladnych 400. Plny dobropis = zadny radek vubec. */
  const inv = { id: "i1", cislo: "FA-1", klient: "c1", castka: 1000, splatnost: "2026-11-01", mena: "CZK" };
  const cn = { id: "cn1", cislo: "DOB-1", castka: -400, data: { creditNoteFor: "i1" }, splatnost: "2026-11-01" };
  const rows = agingReportRows([inv, cn], "2026-12-01");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].cislo, "FA-1");
  assert.equal(rows[0].castkaCzk, 600);
  const cnFull = { id: "cn2", castka: -1000, data: { creditNoteFor: "i1" } };
  assert.equal(agingReportRows([inv, cnFull], "2026-12-01").length, 0);
});

test("agingReportRows: FX faktura bez kurzu v exportu s poznamkou, ne tise zahozena", () => {
  /* Core review high #3: neocenitelna FX faktura se hlasi s null castkou,
     puvodni menou a explicitnim priznakem - ucetni ji dohleda. */
  const fx = { id: "i2", cislo: "FA-EUR", klient: "c2", castka: 100, splatnost: "2026-11-01", data: { mena: "EUR" } };
  const rows = agingReportRows([fx], "2026-12-01");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].castkaCzk, null);
  assert.equal(rows[0].mena, "EUR");
  assert.equal(rows[0].note, "missing FX rate");
  const csv = agingExportCSV([fx], "2026-12-01");
  assert.ok(csv.includes("missing FX rate"), "CSV obsahuje poznamku");
});

test("buildCreditNote: FX dobropis exportuje zapornou castkaCzk, ne kladnou z originalu", () => {
  /* Core review high #4: zkopirovana data obsahuji kladne castkaCzk, ktere
     ma v accountantExport prednost - dobropis by se exportoval jako prijem. */
  const fxInv = {
    id: "i1", cislo: "FA-EUR", castka: 100, klient: "c1",
    data: { mena: "EUR", kurzCzk: 25, kurzDatum: "2026-11-01", castkaCzk: 2500 },
  };
  const full = buildCreditNote(fxInv, { cislo: "DOB-1", today: "2026-12-01" });
  assert.equal(full.data.castkaCzk, -2500);
  assert.equal(full.castka, -100);
});

test("partialCreditNote: FX kurz prezije a castkaCzk je zaporne prepocitana", () => {
  /* Core review high #4: partial 40 EUR pri kurzu 25 = -1000 CZK, ne -40. */
  const fxInv = {
    id: "i1", cislo: "FA-EUR", castka: 100, klient: "c1",
    data: { mena: "EUR", kurzCzk: 25, kurzDatum: "2026-11-01", castkaCzk: 2500 },
  };
  const partial = partialCreditNote(fxInv, 40, { cislo: "DOB-2", today: "2026-12-01" });
  assert.equal(partial.data.kurzCzk, 25);
  assert.equal(partial.data.castkaCzk, -1000);
  /* CZK faktura bez kurzu: zadne castkaCzk, fallback na zapornou castka. */
  const czkInv = { id: "i2", cislo: "FA-CZK", castka: 1000, klient: "c1" };
  const partialCzk = partialCreditNote(czkInv, 300, { cislo: "DOB-3", today: "2026-12-01" });
  assert.equal(partialCzk.data.castkaCzk, undefined);
  assert.equal(partialCzk.castka, -300);
});

test("partialCreditNote: retezec partialu nesmi prekrocit efektivni castku faktury", () => {
  /* Core review #9: faktura 1000, partial 800 + dalsi partial 800 = kredit
     1600, prebytek 600 aging tise vynuluje. Druhy musi byt zamitnut. */
  const inv = { id: "i1", cislo: "FA-1", castka: 1000, klient: "c1" };
  const cn1 = { id: "cn1", castka: -800, data: { creditNoteFor: "i1", partialCredit: true } };
  const second = partialCreditNote(inv, 800, { cislo: "DOB-2", today: "2026-12-01", invoices: [inv, cn1] });
  assert.equal(second, null);
  /* Zbyvajici kredit 200 projde. */
  const fits = partialCreditNote(inv, 200, { cislo: "DOB-2", today: "2026-12-01", invoices: [inv, cn1] });
  assert.ok(fits && fits.castka === -200);
  /* Bez invoices parametru zpetna kompatibilita - validace se preskoci. */
  const legacy = partialCreditNote(inv, 800, { cislo: "DOB-2", today: "2026-12-01" });
  assert.ok(legacy && legacy.castka === -800);
});

test("jobDepositInvoice: pozna zalohu pres data.deposit i ZAL radu, ignoruje smazane a cizi", () => {
  const invoices = [
    { id: "i1", zakazka: "j1", cislo: "2026/001", castka: 5000 },
    { id: "i2", zakazka: "j1", cislo: "ZAL 2026/001", castka: 3000 },
    { id: "i3", zakazka: "j2", cislo: "ZAL 2026/002", castka: 1000 },
    { id: "i4", zakazka: "j1", cislo: "2026/003", castka: 2000, smazano: true, data: { deposit: true } },
  ];
  const hit = m.jobDepositInvoice("j1", invoices);
  assert.equal(hit && hit.id, "i2");
  assert.equal(m.jobDepositInvoice("j3", invoices), null);
  assert.equal(m.jobDepositInvoice(null, invoices), null);
  assert.equal(m.jobDepositInvoice("j1", []), null);
  /* data.deposit priznak bez ZAL prefixu */
  const flagged = [{ id: "i9", zakazka: "j9", cislo: "2026/010", data: { deposit: true } }];
  assert.equal(m.jobDepositInvoice("j9", flagged).id, "i9");
  /* smazana zaloha se nepočítá - reissue je legitimni */
  const deleted = [{ id: "i5", zakazka: "j5", cislo: "ZAL 2026/005", smazano: true }];
  assert.equal(m.jobDepositInvoice("j5", deleted), null);
});

test("jobFinalInvoice: pozna finalni fakturu pres data.finalInvoice, ignoruje smazane a cizi", () => {
  const invoices = [
    { id: "f1", zakazka: "j1", cislo: "2026/001", data: { finalInvoice: true } },
    { id: "f2", zakazka: "j1", cislo: "2026/002" },
    { id: "f3", zakazka: "j2", cislo: "2026/003", data: { finalInvoice: true } },
    { id: "f4", zakazka: "j4", cislo: "2026/004", smazano: true, data: { finalInvoice: true } },
  ];
  assert.equal(m.jobFinalInvoice("j1", invoices).id, "f1");
  assert.equal(m.jobFinalInvoice("j5", invoices), null);
  assert.equal(m.jobFinalInvoice("j4", invoices), null, "smazana se nepocita - reissue legitimni");
  assert.equal(m.jobFinalInvoice(null, invoices), null);
  assert.equal(m.jobFinalInvoice("j1", []), null);
  /* bez finalInvoice priznaku se nenajde - bezna faktura neni final */
  const plain = [{ id: "p1", zakazka: "j9", cislo: "2026/010" }];
  assert.equal(m.jobFinalInvoice("j9", plain), null);
});

test("duplicateInvoice: kopiruje obsah s novym cislem a cistym stavem", () => {
  const original = {
    id: "inv-1",
    klient: "cli-1",
    zakazka: "job-1",
    cislo: "2026/004",
    castka: 18500,
    mena: "CZK",
    vystaveno: "2026-01-05",
    splatnost: "2026-01-26",
    stav: "paid",
    zaplaceno: "2026-01-20",
    data: { popis: "Správa webu", reminderSentAt: "2026-01-30", seriesOf: "abc" },
  };
  const copy = duplicateInvoice(original, { cislo: "2026/009", today: "2026-06-10" });
  assert.equal(copy.cislo, "2026/009");
  assert.equal(copy.castka, 18500);
  assert.equal(copy.mena, "CZK");
  assert.equal(copy.klient, "cli-1");
  assert.equal(copy.zakazka, "job-1");
  assert.equal(copy.vystaveno, "2026-06-10");
  assert.equal(copy.splatnost, "2026-07-01", "offset 21 dni z kopirky");
  assert.equal(copy.stav, "unpaid");
  assert.equal(copy.zaplaceno, null);
  assert.equal(copy.data.popis, "Správa webu");
  assert.equal(copy.data.seriesOf, undefined, "kopie nepatri do serie");
  assert.equal(copy.data.reminderSentAt, undefined);
});

test("duplicateInvoice: stripne recurring a credit vazby", () => {
  const original = {
    id: "inv-2",
    castka: 9000,
    vystaveno: "2026-01-01",
    splatnost: null,
    data: { recurringFromContract: "con-1", recurringPeriod: "2026-01-01", creditNoteFor: "x", deposit: true },
  };
  const copy = duplicateInvoice(original, { cislo: "2026/010", today: "2026-06-10" });
  assert.equal(copy.data.recurringFromContract, undefined);
  assert.equal(copy.data.recurringPeriod, undefined);
  assert.equal(copy.data.creditNoteFor, undefined);
  assert.equal(copy.data.deposit, undefined);
  assert.equal(copy.splatnost, "2026-06-24", "bez offsetu kopirky fallback 14 dni");
});

test("duplicateInvoice: neplatne vstupy vraci null", () => {
  assert.equal(duplicateInvoice(null, { cislo: "x", today: "2026-01-01" }), null);
  assert.equal(duplicateInvoice({ id: "a", castka: 100 }, {}), null, "bez cisla/today");
  assert.equal(duplicateInvoice({ id: "a", castka: 0 }, { cislo: "x", today: "2026-01-01" }), null, "nulova castka");
});

test("applyDepositDeduction: druha faktura na zakazku zalohu neodecte znovu", () => {
  const job = { id: "job1" };
  const invoices = [
    { id: "zal1", zakazka: "job1", cislo: "ZAL 2026/001", castka: 25000, stav: "paid", data: { deposit: true } },
    { id: "fin1", zakazka: "job1", cislo: "2026/010", castka: 25000, stav: "sent", data: { depositDeducted: 25000, depositInvoiceId: "zal1" } },
  ];
  const draft = { zakazka: "job1", castka: 10000, data: { popis: "Extra prace" } };
  const out = applyDepositDeduction(draft, job, invoices);
  assert.equal(Number(out.castka), 10000, "pool je vycerpany prvni finalni - bez dalsiho odectu");
  assert.ok(!(out.data && out.data.depositDeducted), "zadna nova dedukce");
});

test("applyDepositDeduction: castecne vycerpany pool odecetne jen zbytek", () => {
  const job = { id: "job1" };
  const invoices = [
    { id: "zal1", zakazka: "job1", cislo: "ZAL 2026/001", castka: 25000, stav: "paid", data: { deposit: true } },
    { id: "fin1", zakazka: "job1", cislo: "2026/010", castka: 15000, stav: "sent", data: { depositDeducted: 15000, depositInvoiceId: "zal1" } },
  ];
  const draft = { zakazka: "job1", castka: 30000, data: { popis: "Dalsi faze" } };
  const out = applyDepositDeduction(draft, job, invoices);
  /* pool 25000 - 15000 = 10000 zbyva k odecteni */
  assert.equal(Number(out.castka), 20000);
  assert.equal(out.data.depositDeducted, 10000);
});

test("applyDepositDeduction: prvni finalni odecetne plnou zalohu jako drive", () => {
  const job = { id: "job1" };
  const invoices = [
    { id: "zal1", zakazka: "job1", cislo: "ZAL 2026/001", castka: 25000, stav: "paid", zaplaceno: "2026-11-01", data: { deposit: true } },
  ];
  const draft = { zakazka: "job1", castka: 50000, data: { popis: "Finalni" } };
  const out = applyDepositDeduction(draft, job, invoices);
  assert.equal(Number(out.castka), 25000);
  assert.equal(out.data.depositDeducted, 25000);
});

test("financialIntegrityReport: EUR overpaid and orphan carry their currency", () => {
  const invoices = [{ id: "i1", cislo: "EUR-1", castka: 100, mena: "EUR", data: { mena: "EUR" } }];
  const payments = [
    { id: "p1", castka: 120, mena: "EUR", data: { faktura: "i1", mena: "EUR" } },
    { id: "p2", castka: 3000, mena: "EUR", data: { faktura: "i999", mena: "EUR" } },
  ];
  const report = financialIntegrityReport(invoices, payments);
  assert.equal(report.overpaid.length, 1);
  assert.equal(report.overpaid[0].currency, "EUR");
  assert.equal(report.overpaid[0].excess, 20);
  assert.equal(report.orphanPayments.length, 1);
  assert.equal(report.orphanPayments[0].currency, "EUR");
});

test("financialIntegrityReport: CZK payment on EUR invoice converts before overpaid check", () => {
  const invoices = [{ id: "i1", cislo: "EUR-1", castka: 100, mena: "EUR", data: { mena: "EUR", kurzCzk: 25, kurzDatum: "2026-12-01" } }];
  const payments = [{ id: "p1", castka: 3000, mena: "CZK", data: { faktura: "i1", mena: "CZK" } }];
  const report = financialIntegrityReport(invoices, payments);
  assert.equal(report.overpaid.length, 1);
  assert.equal(report.overpaid[0].currency, "EUR");
  assert.equal(report.overpaid[0].excess, 20);
});
