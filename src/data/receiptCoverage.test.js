/* Vlna 19: testy auditu pokryti doklady. */
import test from "node:test";
import assert from "node:assert/strict";
import { receiptCoverageAudit } from "./receiptCoverage.js";

function expense(id, castka, datum, extra = {}) {
  return { id, druh: "expense", castka, zaplaceno: datum, ...extra };
}

test("4 platby, 3 s doklady = 75 procent coverage", () => {
  const payments = [
    expense("p1", -1000, "2025-01-05"),
    expense("p2", -2000, "2025-01-10"),
    expense("p3", -3000, "2025-02-15"),
    expense("p4", -4000, "2025-02-20"),
  ];
  const index = {
    "payment:p1": 1,
    "payment:p2": 2,
    "payment:p3": 1,
  };
  const result = receiptCoverageAudit(payments, index, { year: "2025" });
  assert.equal(result.totalCount, 4);
  assert.equal(result.coveredCount, 3);
  assert.equal(result.missingCount, 1);
  assert.equal(result.coveragePct, 75);
});

test("critical gap nad 5000 bez dokladu je detekovan", () => {
  const payments = [
    expense("p1", -20000, "2025-03-01", { popis: "notebook" }),
    expense("p2", -300, "2025-03-02"),
  ];
  const result = receiptCoverageAudit(payments, {}, { year: "2025" });
  assert.equal(result.criticalCount, 1);
  assert.equal(result.criticalGaps.length, 1);
  assert.equal(result.criticalGaps[0].id, "p1");
  assert.equal(result.criticalGaps[0].amount, 20000);
  /* maly vydaj bez dokladu neni critical */
  assert.ok(!result.criticalGaps.some((g) => g.id === "p2"));
});

test("monthly breakdown agreguje per mesic", () => {
  const payments = [
    expense("p1", -1000, "2025-01-05"),
    expense("p2", -1000, "2025-01-10"),
    expense("p3", -1000, "2025-02-15"),
  ];
  const index = { "payment:p1": 1, "payment:p3": 1 };
  const result = receiptCoverageAudit(payments, index, { year: "2025" });
  assert.equal(result.byMonth.length, 2);
  const jan = result.byMonth.find((m) => m.month === "2025-01");
  const feb = result.byMonth.find((m) => m.month === "2025-02");
  assert.equal(jan.total, 2);
  assert.equal(jan.covered, 1);
  assert.equal(jan.coveragePct, 50);
  assert.equal(feb.total, 1);
  assert.equal(feb.coveragePct, 100);
});

test("empty state: zadne vydaje = coverage 100, prazdne rozpadlosti", () => {
  const result = receiptCoverageAudit([], {}, { year: "2025" });
  assert.equal(result.totalCount, 0);
  assert.equal(result.coveragePct, 100);
  assert.equal(result.missingCount, 0);
  assert.deepEqual(result.criticalGaps, []);
  assert.deepEqual(result.byMonth, []);
  assert.deepEqual(result.byCategory, []);
});

test("attachments index jako pole zaznamu z vaultu funguje", () => {
  const payments = [expense("p1", -1000, "2025-01-05")];
  const rows = [{ entityKey: "payment:p1", name: "uctenka.pdf" }];
  const result = receiptCoverageAudit(payments, rows, { year: "2025" });
  assert.equal(result.coveredCount, 1);
});
