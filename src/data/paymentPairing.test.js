import test from "node:test";
import assert from "node:assert/strict";
import { pairPaymentWithInvoice } from "./paymentPairing.js";

function fixture() {
  const store = { invoices: [], jobs: [] };
  const updateRecord = (col, id, patch) => {
    const row = store[col].find((r) => String(r.id) === String(id));
    if (row) Object.assign(row, patch);
  };
  return { store, updateRecord };
}

test("pairPaymentWithInvoice: plna castka oznaci fakturu jako zaplacenou", () => {
  const { store, updateRecord } = fixture();
  store.invoices.push({ id: "inv1", cislo: "2026/001", castka: 20000, stav: "unpaid" });
  const fields = { castka: 20000, data: { faktura: "inv1" } };
  const ok = pairPaymentWithInvoice({ fields, invoices: store.invoices, payments: [], jobs: [], updateRecord });
  assert.equal(ok, true);
  assert.equal(store.invoices[0].stav, "paid");
  assert.ok(store.invoices[0].zaplaceno, "zaplaceno datum nastaveno");
});

test("pairPaymentWithInvoice: dilci castka fakturu neoznaci", () => {
  const { store, updateRecord } = fixture();
  store.invoices.push({ id: "inv1", cislo: "2026/001", castka: 20000, stav: "unpaid" });
  const fields = { castka: 5000, data: { faktura: "inv1" } };
  const ok = pairPaymentWithInvoice({ fields, invoices: store.invoices, payments: [], jobs: [], updateRecord });
  assert.equal(ok, false);
  assert.equal(store.invoices[0].stav, "unpaid");
});

test("pairPaymentWithInvoice: scita existujici parovane platby (doplatek)", () => {
  const { store, updateRecord } = fixture();
  store.invoices.push({ id: "inv1", cislo: "2026/001", castka: 20000, stav: "unpaid" });
  const existing = [{ id: "p1", castka: 15000, data: { faktura: "inv1" } }];
  const fields = { castka: 5000, data: { faktura: "inv1" } };
  const ok = pairPaymentWithInvoice({ fields, invoices: store.invoices, payments: existing, jobs: [], updateRecord });
  assert.equal(ok, true, "15000 + 5000 pokryva 20000");
  assert.equal(store.invoices[0].stav, "paid");
});

test("pairPaymentWithInvoice: bez vazby nebo bez updateRecord no-op", () => {
  assert.equal(pairPaymentWithInvoice({ fields: { castka: 1, data: {} }, invoices: [], payments: [], updateRecord: () => {} }), false);
  assert.equal(pairPaymentWithInvoice({ fields: { castka: 1, data: { faktura: "x" } }, invoices: [], payments: [] }), false);
});
