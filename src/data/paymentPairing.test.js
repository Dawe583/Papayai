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

test("pairPaymentWithInvoice: FX faktura se sparuje platbou ve stejne mene", () => {
  const { store, updateRecord } = fixture();
  store.invoices.push({ id: "invEur", cislo: "2026/030", castka: 500, stav: "sent", data: { mena: "EUR" } });
  const fields = { castka: 500, data: { faktura: "invEur", mena: "EUR" } };
  const ok = pairPaymentWithInvoice({ fields, invoices: store.invoices, payments: [], jobs: [], updateRecord });
  assert.equal(ok, true, "EUR platba vuci EUR fakture - zadna konverze, exaktni shoda");
  assert.equal(store.invoices[0].stav, "paid");
});

test("pairPaymentWithInvoice: cross-currency manualni parovani zustava vylouceno", () => {
  const { store, updateRecord } = fixture();
  store.invoices.push({ id: "invEur", cislo: "2026/030", castka: 500, stav: "sent", data: { mena: "EUR" } });
  const fields = { castka: 12500, data: { faktura: "invEur", mena: "CZK" } };
  const ok = pairPaymentWithInvoice({ fields, invoices: store.invoices, payments: [], jobs: [], updateRecord });
  assert.equal(ok, false, "CZK platba vuci EUR fakture bez dokladu kurzu se neparuje rucne");
  assert.equal(store.invoices[0].stav, "sent");
});

test("pairPaymentWithInvoice: FX faktura ignoruje platby v jine mene pri scitani", () => {
  const { store, updateRecord } = fixture();
  store.invoices.push({ id: "invEur", cislo: "2026/030", castka: 500, stav: "sent", data: { mena: "EUR" } });
  /* existujici CZK platba naparovana na EUR fakturu se nepocita do sumy;
     doplatek v EUR musi pokryt celou castku sam */
  const existing = [{ id: "p1", castka: 12500, data: { faktura: "invEur", mena: "CZK" } }];
  const fields = { castka: 499, data: { faktura: "invEur", mena: "EUR" } };
  const ok = pairPaymentWithInvoice({ fields, invoices: store.invoices, payments: existing, jobs: [], updateRecord });
  assert.equal(ok, false, "499 EUR + necitana CZK platba nepokryva 500 EUR");
  const fields2 = { castka: 500, data: { faktura: "invEur", mena: "EUR" } };
  const ok2 = pairPaymentWithInvoice({ fields: fields2, invoices: store.invoices, payments: existing, jobs: [], updateRecord });
  assert.equal(ok2, true, "500 EUR pokryva");
});
