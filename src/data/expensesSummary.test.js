/* Testy pro M1 summarizeExpenses: prazdny vstup, filtrovani roku a vydaju,
   kategorizace + uznatelnost, parovani priloh podle entityId a razeni
   nepodlozenych plateb. */

import test from "node:test";
import assert from "node:assert/strict";
import { summarizeExpenses } from "./expensesSummary.js";

test("prazdny vstup vraci nulove soucty a prazdna pole", () => {
  const res = summarizeExpenses([], [], { year: 2026 });
  assert.deepEqual(res, {
    year: 2026,
    totalCount: 0,
    totalCzk: 0,
    deductibleCzk: 0,
    backedCount: 0,
    unbackedCount: 0,
    coveragePct: 0,
    categories: [],
    unbackedPayments: [],
  });
});

test("ignoruje prijmy, smazane zaznamy a jine roky", () => {
  const payments = [
    { id: "p-inc", castka: 25000, zaplaceno: "2026-05-10", popis: "Faktura" },
    { id: "p-inc-exp", castka: 5000, type: "income", zaplaceno: "2026-05-11", popis: "Prijem" },
    { id: "p-del", castka: 1200, type: "expense", zaplaceno: "2026-05-12", smazano: true },
    { id: "p-old", castka: 900, type: "expense", zaplaceno: "2025-12-31" },
    { id: "p-ok", castka: 450, type: "expense", zaplaceno: "2026-06-01", popis: "Figma" },
  ];
  const res = summarizeExpenses(payments, [], { year: 2026 });
  assert.equal(res.totalCount, 1);
  assert.equal(res.totalCzk, 450);
  assert.equal(res.deductibleCzk, 450);
  assert.equal(res.backedCount, 0);
  assert.equal(res.unbackedCount, 1);
  assert.equal(res.coveragePct, 0);
  assert.equal(res.unbackedPayments.length, 1);
  assert.equal(res.unbackedPayments[0].id, "p-ok");
});

test("kategorizace s Uncategorized fallbackem a uznatelnost podle kategorie", () => {
  const payments = [
    { id: "e1", castka: 2000, type: "expense", zaplaceno: "2026-03-01", data: { kategorie: "software" } },
    { id: "e2", castka: 1000, type: "expense", zaplaceno: "2026-03-02", data: { kategorie: "meals" } },
    { id: "e3", castka: 500, type: "expense", zaplaceno: "2026-03-03", data: { kategorie: "personal" } },
    { id: "e4", castka: -800, zaplaceno: "2026-03-04" },
  ];
  const res = summarizeExpenses(payments, [], { year: 2026 });
  assert.equal(res.totalCount, 4);
  assert.equal(res.totalCzk, 4300);
  // software 2000 + Uncategorized 800; meals a personal jsou neuznatelne
  assert.equal(res.deductibleCzk, 2800);
  assert.deepEqual(
    res.categories.map((c) => [c.category, c.totalCzk, c.deductibleCzk, c.count]),
    [
      ["software", 2000, 2000, 1],
      ["meals", 1000, 0, 1],
      ["Uncategorized", 800, 800, 1],
      ["personal", 500, 0, 1],
    ]
  );
});

test("parovani priloh podle entityId a entityType payment, coveragePct a razeni nepodlozenych", () => {
  const payments = [
    { id: 101, castka: 450, type: "expense", zaplaceno: "2026-12-01", popis: "Figma", data: { kategorie: "software" } },
    { id: "102", castka: 3500, type: "expense", zaplaceno: "2026-12-02", popis: "Coworking", data: { kategorie: "office" } },
    { id: "103", castka: 2800, type: "expense", zaplaceno: "2026-12-03", popis: "MacBook", data: { kategorie: "hardware" } },
    { id: "104", castka: 600, type: "expense", zaplaceno: "2026-12-04", popis: "Vercel", data: { kategorie: "software" } },
  ];
  const attachments = [
    { id: "att-1", entityType: "payment", entityId: "101", name: "figma.pdf" },
    { id: "att-2", entityType: "payment", entityId: "104", name: "vercel.pdf" },
    // Cizi entityType se nesmi zapocitat k platbe 102
    { id: "att-3", entityType: "job", entityId: "102", name: "spec.pdf" },
    // Duplicitni priloha pro 101 nesmi zdvojit backedCount
    { id: "att-4", entityType: "payment", entityId: "101", name: "figma-2.pdf" },
  ];

  const res = summarizeExpenses(payments, attachments, { year: 2026 });
  assert.equal(res.totalCount, 4);
  assert.equal(res.backedCount, 2);
  assert.equal(res.unbackedCount, 2);
  assert.equal(res.coveragePct, 50);
  assert.equal(res.totalCzk, 7350);

  // Kategorie serazene podle celkove castky sestupne
  assert.equal(res.categories[0].category, "office");
  assert.equal(res.categories[0].coveragePct, 0);
  const sw = res.categories.find((c) => c.category === "software");
  assert.equal(sw.count, 2);
  assert.equal(sw.backedCount, 2);
  assert.equal(sw.coveragePct, 100);

  // Nepodlozene vydaje serazene od nejvyssi castky
  assert.deepEqual(
    res.unbackedPayments.map((p) => [p.id, p.amountCzk]),
    [
      ["102", 3500],
      ["103", 2800],
    ]
  );
});

test("prepocet cizi meny pres amountInCzk", () => {
  const payments = [
    {
      id: "fx-1",
      castka: 100,
      type: "expense",
      zaplaceno: "2026-11-10",
      popis: "Cloud EUR",
      data: { mena: "EUR", kurzCzk: 25.2, kategorie: "software" },
    },
  ];
  const res = summarizeExpenses(payments, [], { year: 2026 });
  assert.equal(res.totalCzk, 2520);
  assert.equal(res.deductibleCzk, 2520);
  assert.equal(res.unbackedPayments[0].amountCzk, 2520);
});
