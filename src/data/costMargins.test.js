/* D110 B7 - testy nakladu a marzi.
   Spusteni: node --test src/data/costMargins.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { clientMargins, jobMargins, jobMarginDetail, costBreakdown } from "./costMargins.js";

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
