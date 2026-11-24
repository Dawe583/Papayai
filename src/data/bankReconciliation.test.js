import test from "node:test";
import assert from "node:assert/strict";
import {
  deduplicateImportedPayments,
  matchImportedPayments,
} from "./bankReconciliation.js";

const invoice = (id, number, amount, currency = "CZK") => ({
  id,
  cislo: number,
  castka: amount,
  stav: "unpaid",
  data: { mena: currency },
});
const payment = (id, amount, reference, currency = "CZK", invoiceId = null) => ({
  id,
  cislo: reference,
  castka: amount,
  druh: "income",
  data: { mena: currency, ...(invoiceId ? { faktura: invoiceId } : {}) },
});

test("deduplicateImportedPayments skips only stable bank import keys", () => {
  const existing = [payment("old", 100, "INV-1")];
  existing[0].data.importKey = "bank:tx-1";
  const first = payment("new", 100, "INV-1");
  first.data.importKey = "bank:tx-1";
  const second = payment("next", 100, "INV-1");
  second.data.importKey = "bank:tx-2";
  const manual = payment("manual", 100, "INV-1");

  assert.deepEqual(deduplicateImportedPayments([first, second, manual], existing), {
    rows: [second, manual],
    duplicateCount: 1,
  });
});

test("matchImportedPayments suggests an exact reference match and preserves partial remainder", () => {
  const rows = [payment("new", 40, "INV-1")];
  const invoices = [invoice("i1", "INV-1", 100)];
  const payments = [payment("old", 30, "INV-1", "CZK", "i1")];

  const [result] = matchImportedPayments(rows, invoices, payments);
  assert.equal(result.suggestedInvoiceId, "i1");
  assert.deepEqual(result.candidateInvoiceIds, ["i1"]);
});

test("matchImportedPayments does not auto-select ambiguous amount-only matches", () => {
  const [result] = matchImportedPayments(
    [payment("new", 100, "")],
    [invoice("i1", "INV-1", 100), invoice("i2", "INV-2", 100)],
    []
  );
  assert.equal(result.suggestedInvoiceId, null);
  assert.deepEqual(result.candidateInvoiceIds, ["i1", "i2"]);
});

test("matchImportedPayments requires the same currency and ignores expenses", () => {
  const results = matchImportedPayments(
    [payment("eur", 100, "INV-1", "EUR"), { ...payment("out", -100, "INV-1"), druh: "expense" }],
    [invoice("i1", "INV-1", 100)],
    []
  );
  assert.equal(results[0].suggestedInvoiceId, null);
  assert.deepEqual(results[0].candidateInvoiceIds, []);
  assert.deepEqual(results[1].candidateInvoiceIds, []);
});

test("matchImportedPayments does not suggest fully paid invoices", () => {
  const [result] = matchImportedPayments(
    [payment("new", 10, "INV-1")],
    [invoice("i1", "INV-1", 100)],
    [payment("old", 100, "INV-1", "CZK", "i1")]
  );
  assert.equal(result.suggestedInvoiceId, null);
  assert.deepEqual(result.candidateInvoiceIds, []);
});
