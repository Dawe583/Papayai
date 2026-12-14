/* W17 testy detekce recurring vydaju. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { detectRecurringExpenses } from "./recurringDetection.js";

function vydaj(popis, castka, datum) {
  return { id: `${popis}-${datum}`, castka: -Math.abs(castka), zaplaceno: datum, data: { popis, typ: "expense" } };
}

test("tri mesicni platby Adobe 599 se detekuji jako monthly navrh", () => {
  const platby = [
    vydaj("Adobe Creative Cloud", 599, "2026-09-03"),
    vydaj("Adobe Creative Cloud", 599, "2026-10-03"),
    vydaj("Adobe Creative Cloud", 599, "2026-11-03"),
  ];
  const navrhy = detectRecurringExpenses(platby, []);
  assert.equal(navrhy.length, 1);
  assert.equal(navrhy[0].frequency, "monthly");
  assert.equal(navrhy[0].amount, 599);
  assert.equal(navrhy[0].occurrences, 3);
  assert.equal(navrhy[0].description, "adobe creative cloud");
});

test("jednorazovy vydaj se nedetekuje", () => {
  const platby = [
    vydaj("Kancelarska zidle", 4500, "2026-10-12"),
    vydaj("Adobe Creative Cloud", 599, "2026-10-03"),
    vydaj("Adobe Creative Cloud", 599, "2026-11-03"),
  ];
  const navrhy = detectRecurringExpenses(platby, []);
  assert.equal(navrhy.length, 1);
  assert.equal(navrhy[0].amount, 599);
});

test("existujici subscription se stejnym nazvem se nenabizi znovu", () => {
  const platby = [
    vydaj("Adobe Creative Cloud", 599, "2026-10-03"),
    vydaj("Adobe Creative Cloud", 599, "2026-11-03"),
    vydaj("iCloud", 79, "2026-10-05"),
    vydaj("iCloud", 79, "2026-11-05"),
  ];
  const subs = [{ nazev: "adobe creative cloud", castka: 599, dalsi: "2026-12-03" }];
  const navrhy = detectRecurringExpenses(platby, subs);
  assert.equal(navrhy.length, 1);
  assert.equal(navrhy[0].description, "icloud");
});

test("tolerance castky +-10 procent: male odchylky projdou, velke ne", () => {
  const stabilni = [
    vydaj("Coworking", 3000, "2026-09-01"),
    vydaj("Coworking", 3100, "2026-10-01"),
    vydaj("Coworking", 2950, "2026-11-01"),
  ];
  assert.equal(detectRecurringExpenses(stabilni, []).length, 1);

  const volatilni = [
    vydaj("Hosting", 500, "2026-09-01"),
    vydaj("Hosting", 500, "2026-10-01"),
    vydaj("Hosting", 900, "2026-11-01"),
  ];
  assert.equal(detectRecurringExpenses(volatilni, []).length, 0);
});

test("stejny popis v ruznych menach tvori samostatne navrhy", () => {
  const platby = [
    { id: "e1", castka: -20, zaplaceno: "2026-09-01", mena: "EUR", data: { popis: "Adobe", typ: "expense", mena: "EUR" } },
    { id: "e2", castka: -20, zaplaceno: "2026-10-01", mena: "EUR", data: { popis: "Adobe", typ: "expense", mena: "EUR" } },
    { id: "c1", castka: -20, zaplaceno: "2026-09-01", mena: "CZK", data: { popis: "Adobe", typ: "expense", mena: "CZK" } },
    { id: "c2", castka: -20, zaplaceno: "2026-10-01", mena: "CZK", data: { popis: "Adobe", typ: "expense", mena: "CZK" } },
  ];
  const navrhy = detectRecurringExpenses(platby, []);
  assert.equal(navrhy.length, 2);
  assert.deepEqual(navrhy.map((n) => n.currency).sort(), ["CZK", "EUR"]);
  assert.ok(navrhy.every((n) => n.amount === 20));
});

test("existujici subscription suppress jen stejnou menu", () => {
  const platby = [
    { id: "e1", castka: -20, zaplaceno: "2026-09-01", mena: "EUR", data: { popis: "Adobe", typ: "expense", mena: "EUR" } },
    { id: "e2", castka: -20, zaplaceno: "2026-10-01", mena: "EUR", data: { popis: "Adobe", typ: "expense", mena: "EUR" } },
    { id: "c1", castka: -20, zaplaceno: "2026-09-01", mena: "CZK", data: { popis: "Adobe", typ: "expense", mena: "CZK" } },
    { id: "c2", castka: -20, zaplaceno: "2026-10-01", mena: "CZK", data: { popis: "Adobe", typ: "expense", mena: "CZK" } },
  ];
  const subs = [{ nazev: "Adobe", mena: "CZK", dalsi: "2026-12-01" }];
  const navrhy = detectRecurringExpenses(platby, subs);
  assert.equal(navrhy.length, 1);
  assert.equal(navrhy[0].currency, "EUR");
});
