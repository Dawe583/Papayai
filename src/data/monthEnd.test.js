import test from "node:test";
import assert from "node:assert/strict";
import { mergeMonthEndState, monthEndChecklist, monthEndStorageKey } from "./monthEnd.js";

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
  assert.match(reserve.detail, /CZK\s1,800/);
  assert.match(reserve.detail, /est\. 15% of monthly income, simplified/);
  assert.doesNotMatch(reserve.detail, /orientacni|\bKc\b/);
});
/* Vlna 14 - interaktivni checkoff: manualni odskrtnuti prekryva jen povolene
   polozky, automaticka detekce (uninvoiced apod.) se manualu nepodklada. */
function pendingTaxChecklist() {
  return monthEndChecklist(
    {
      jobs: [
        { id: "j1", nazev: "Web", faze: 5, cena: 10000 },
      ],
      invoices: [],
      payments: [
        { id: "p1", druh: "income", castka: 8000, zaplaceno: "2026-11-05", mena: "CZK", data: { faktura: "i1" } },
      ],
      deadlines: [],
      promises: [],
    },
    { today }
  );
}

test("manual checkoff prekryje pending u manual-checkable polozky", () => {
  const base = pendingTaxChecklist();
  assert.equal(item(base, "tax-reserve").status, "pending");
  const merged = mergeMonthEndState(base, {
    "tax-reserve": { done: true, doneAt: "2026-11-28T10:00:00.000Z" },
  });
  const row = item(merged, "tax-reserve");
  assert.equal(row.status, "done");
  assert.equal(row.isManual, true);
  /* Progress se zvysi, protoze pending polozek je mene. */
  assert.ok(merged.overallProgress > base.overallProgress);
});

test("automaticke detekce ignoruji manual checkoff", () => {
  const base = pendingTaxChecklist();
  assert.equal(item(base, "uninvoiced-completed").status, "pending");
  const merged = mergeMonthEndState(base, {
    "uninvoiced-completed": { done: true, doneAt: "2026-11-28T10:00:00.000Z" },
  });
  const row = item(merged, "uninvoiced-completed");
  assert.equal(row.status, "pending");
  assert.equal(row.isManual, false);
  /* 'na' polozka se manualne odskrtnout neda. */
  const mergedNa = mergeMonthEndState(base, {
    "unmatched-payments": { done: true, doneAt: "2026-11-28T10:00:00.000Z" },
  });
  assert.equal(item(mergedNa, "unmatched-payments").status, "na");
});

test("monthEndStorageKey format papayai-monthend-YYYY-MM", () => {
  assert.equal(monthEndStorageKey("2026-11-28"), "papayai-monthend-2026-11");
  assert.equal(monthEndStorageKey("2026-01-03"), "papayai-monthend-2026-01");
});
