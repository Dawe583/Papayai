/* D110 B7 - testy nakladu a marzi.
   Spusteni: node --test src/data/costMargins.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import {
  suggestCategory, clientMargins, jobMargins, jobMarginDetail, costBreakdown } from "./costMargins.js";

const PAYMENTS = [
  { id: "p1", zakazka: "j1", castka: 40000, druh: "income", data: {} },
  { id: "p2", zakazka: "j1", castka: -8000, druh: "expense", data: { kategorie: "Software" } },
  { id: "p3", zakazka: "j1", castka: -2000, druh: "expense", data: { kategorie: "Hardware" } },
  { id: "p4", zakazka: "j2", castka: 15000, druh: "income", data: {} },
  { id: "p5", zakazka: null, castka: -500, druh: "expense", data: { kategorie: "Software" } },
  { id: "p6", zakazka: "j1", castka: -1000, druh: "expense", smazano: true, data: {} },
];

test("jobMargins: prijmy minus naklady per zakazka", () => {
  const rows = jobMargins(PAYMENTS);
  const j1 = rows.find((r) => r.jobId === "j1");
  const j2 = rows.find((r) => r.jobId === "j2");
  assert.equal(j1.income, 40000);
  assert.equal(j1.costs, 10000);
  assert.equal(j1.margin, 30000);
  assert.equal(j1.marginPct, 75);
  assert.equal(j2.costs, 0);
  assert.equal(j2.marginPct, 100);
  assert.equal(rows.some((r) => r.jobId === "null"), false, "bez zakazky nejsou");
  assert.equal(j1.income, 40000, "smazana platba se ignoruje");
});

test("jobMarginDetail: marginPerHour z job.data.hours", () => {
  const job = { id: "j1", nazev: "Web", data: { hours: 40 } };
  const m = jobMarginDetail(job, PAYMENTS);
  assert.equal(m.margin, 30000);
  assert.equal(m.marginPerHour, 750, "30000 / 40h");
  assert.equal(jobMarginDetail({ id: "empty" }, PAYMENTS), null);
});

test("costBreakdown: rozpad podle kategorii, serazeno", () => {
  const rows = costBreakdown(PAYMENTS);
  assert.equal(rows[0].category, "Software");
  assert.equal(rows[0].total, 8500, "8000 + 500 (bez smazaneho)");
  assert.equal(rows[1].category, "Hardware");
  assert.equal(rows[1].total, 2000);
});

test("clientMargins: agregace marginu per klient pres zakazky, serazeno", () => {
  const jobs = [
    { id: "j1", klient: "c1" },
    { id: "j2", klient: "c1" },
    { id: "j3", klient: "c2" },
  ];
  const clients = [
    { id: "c1", jmeno: "Firma A" },
    { id: "c2", jmeno: "Firma B" },
  ];
  const payments = [
    { id: "p1", zakazka: "j1", castka: 40000, druh: "income", data: {} },
    { id: "p2", zakazka: "j1", castka: -10000, druh: "expense", data: {} },
    { id: "p3", zakazka: "j2", castka: 20000, druh: "income", data: {} },
    { id: "p4", zakazka: "j3", castka: 5000, druh: "income", data: {} },
    { id: "p5", zakazka: "j3", castka: -9000, druh: "expense", data: {} },
  ];
  const rows = clientMargins(clients, jobs, payments);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].clientId, "c1");
  assert.equal(rows[0].margin, 50000);
  assert.equal(rows[0].income, 60000);
  assert.equal(rows[0].costs, 10000);
  assert.equal(rows[1].margin, -4000);
  assert.equal(rows[1].marginPct, -80);
});


test("suggestCategory: historie popisu navrhne kategorii pro novy vydej", () => {
  const history = [
    { popis: "Adobe Creative Cloud", kategorie: "software", data: {} },
    { popis: "Figma Professional", kategorie: "software", data: {} },
    { popis: "Konzultace pravnik", kategorie: null, data: { kategorie: "legal" } },
  ];
  assert.equal(suggestCategory("Adobe CC renewal", history), "software");
  assert.equal(suggestCategory("figma monthly", history), "software");
  assert.equal(suggestCategory("Uplne neco jineho xyz", history), null);
  assert.equal(suggestCategory("", history), null);
  assert.equal(suggestCategory("Adobe", []), null);
});

test("suggestCategory: case insensitive, token overlap scoring", () => {
  const history = [
    { popis: "Coworking center Prague monthly", data: { kategorie: "office" } },
    { popis: "Uber client meeting", data: { kategorie: "travel" } },
  ];
  assert.equal(suggestCategory("COWORKING Prague", history), "office");
  assert.equal(suggestCategory("uber ride", history), "travel");
});

/* D-w16: danova uznatelnost nakladu - software plne, reprezentace pulka,
   osobni spotreba vubec. */
import { DEDUCTIBILITY_RULES, deductibleExpenseAmount, deductibleExpenseSummary } from "./costMargins.js";

test("deductibleExpenseAmount: software je plne uznatelny", () => {
  const p = { castka: -1000, druh: "expense", data: { kategorie: "Software" } };
  assert.equal(deductibleExpenseAmount(p), 1000);
});

test("deductibleExpenseAmount: reprezentace jen z poloviny", () => {
  const p = { castka: -1000, druh: "expense", data: { kategorie: "Meals" } };
  assert.equal(deductibleExpenseAmount(p), 500);
});

test("deductibleExpenseAmount: osobni spotreba neni uznatelna", () => {
  const p = { castka: -1000, druh: "expense", data: { kategorie: "Personal" } };
  assert.equal(deductibleExpenseAmount(p), 0);
  assert.equal(DEDUCTIBILITY_RULES.personal, 0);
});

test("deductibleExpenseSummary: agregace total vs deductible a rozpad", () => {
  const payments = [
    { castka: -1000, druh: "expense", data: { kategorie: "Software" } },
    { castka: -2000, druh: "expense", data: { kategorie: "Meals" } },
    { castka: -3000, druh: "expense", data: { kategorie: "Personal" } },
    { castka: -500, druh: "expense", data: {}, smazano: true },
    { castka: 50000, druh: "income", data: {} },
  ];
  const s = deductibleExpenseSummary(payments);
  assert.equal(s.totalExpenses, 6000);
  assert.equal(s.deductibleExpenses, 2000, "1000 + 1000 (pulka z 2000)");
  assert.equal(s.nonDeductible, 4000);
  assert.equal(Math.round(s.deductiblePct * 10) / 10, 33.3);
  const meals = s.byCategory.find((r) => r.category === "Meals");
  assert.equal(meals.total, 2000);
  assert.equal(meals.deductible, 1000);
  assert.equal(s.byCategory.some((r) => r.category === "smazano"), false);
});
