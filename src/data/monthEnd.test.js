import test from "node:test";
import assert from "node:assert/strict";
import { monthEndChecklist } from "./monthEnd.js";

const today = "2026-11-28";

function item(result, id) {
  const found = result.items.find((row) => row.id === id);
  assert.ok(found, `item ${id} exists`);
  return found;
}

test("empty workspace: vsechny polozky na a progress nepocten z zadnych pending", () => {
  const result = monthEndChecklist(
    { jobs: [], invoices: [], payments: [], deadlines: [], promises: [] },
    { today }
  );
  assert.equal(result.items.length, 6);
  for (const row of result.items) {
    assert.equal(row.status, "na", `${row.id} na`);
    assert.equal(row.count, 0, `${row.id} count 0`);
  }
  assert.equal(result.overallProgress, 100);
});

test("overdue nezaplacena faktura se hlasi v unpaid-overdue", () => {
  const result = monthEndChecklist(
    {
      jobs: [],
      invoices: [
        { id: "i1", castka: 10000, splatnost: "2026-11-01", stav: "unpaid", mena: "CZK", kurzCzk: 1 },
        { id: "i2", castka: 5000, splatnost: "2026-12-15", stav: "unpaid", mena: "CZK", kurzCzk: 1 },
        { id: "i3", castka: 3000, splatnost: "2026-11-01", stav: "paid", mena: "CZK", kurzCzk: 1 },
      ],
      payments: [],
      deadlines: [],
      promises: [],
    },
    { today }
  );
  const row = item(result, "unpaid-overdue");
  assert.equal(row.status, "pending");
  assert.equal(row.count, 1);
  assert.match(row.detail, /overdue/i);
});

test("dokoncena zakazka bez finalni faktury se hlasi v uninvoiced-completed", () => {
  const result = monthEndChecklist(
    {
      jobs: [{ id: "j1", nazev: "Web", cena: 20000, faze: 5, hotovo: true }],
      invoices: [],
      payments: [],
      deadlines: [],
      promises: [],
    },
    { today }
  );
  const row = item(result, "uninvoiced-completed");
  assert.equal(row.status, "pending");
  assert.equal(row.count, 1);

  /* Jakmile existuje zaplacena finalni faktura pokryvajici cenu, polozka zmizi. */
  const resolved = monthEndChecklist(
    {
      jobs: [{ id: "j1", nazev: "Web", cena: 20000, faze: 5, hotovo: true }],
      invoices: [{ id: "i1", zakazka: "j1", castka: 20000, stav: "paid", zaplaceno: "2026-11-10" }],
      payments: [],
      deadlines: [],
      promises: [],
    },
    { today }
  );
  const resolvedRow = item(resolved, "uninvoiced-completed");
  assert.equal(resolvedRow.status, "na");
  assert.equal(resolvedRow.count, 0);
});

test("income platba bez vazby na fakturu se hlasi v unmatched-payments", () => {
  const result = monthEndChecklist(
    {
      jobs: [],
      invoices: [],
      payments: [
        { id: "p1", druh: "income", castka: 8000, zaplaceno: "2026-11-05", mena: "CZK" },
        { id: "p2", druh: "income", castka: 4000, zaplaceno: "2026-11-07", mena: "CZK", data: { faktura: "i9" } },
        { id: "p3", druh: "expense", castka: 1000, zaplaceno: "2026-11-07", mena: "CZK" },
      ],
      deadlines: [],
      promises: [],
    },
    { today }
  );
  const row = item(result, "unmatched-payments");
  assert.equal(row.status, "pending");
  assert.equal(row.count, 1);

  /* Danova rezerva: 15 % z mesicniho prijmu (8000 + 4000) = 1800. */
  const reserve = item(result, "tax-reserve");
  assert.equal(reserve.status, "pending");
  assert.match(reserve.detail, /1 800|1800/);
});
