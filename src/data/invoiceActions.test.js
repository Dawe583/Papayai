import test from "node:test";
import assert from "node:assert/strict";
import { invoicePaymentFields, createInvoiceActions } from "./invoiceActions.js";

test("invoicePaymentFields: EUR invoice carries currency and locked FX", () => {
  const fields = invoicePaymentFields(
    {
      cislo: "EUR-1",
      castka: 100,
      mena: "EUR",
      data: { mena: "EUR", kurzCzk: 25, kurzDatum: "2026-12-01", kurzProDatum: "2026-12-01", castkaCzk: 2500 },
    },
    "2026-12-15"
  );
  assert.equal(fields.castka, 100);
  assert.equal(fields.zaplaceno, "2026-12-15");
  assert.equal(fields.data.mena, "EUR");
  assert.equal(fields.data.kurzCzk, 25);
  assert.equal(fields.data.kurzDatum, "2026-12-01");
});

test("invoicePaymentFields: CZK invoice keeps CZK without FX", () => {
  const fields = invoicePaymentFields(
    { cislo: "CZK-1", castka: 5000, mena: "CZK", data: { mena: "CZK" } },
    "2026-12-15"
  );
  assert.equal(fields.data.mena, "CZK");
  assert.equal(fields.data.kurzCzk, undefined);
});

test("invoicePaymentFields: empty castka falls back to amount, signed stays signed", () => {
  const fields = invoicePaymentFields(
    { cislo: "X", amount: 100, castka: "", data: { mena: "CZK" } },
    "2026-12-15"
  );
  assert.equal(fields.castka, 100);
  const credit = invoicePaymentFields(
    { cislo: "CN", castka: -100, data: { mena: "CZK" } },
    "2026-12-15"
  );
  assert.equal(credit.castka, -100);
});

test("invoicePaymentFields: canonical castka wins over conflicting amount", () => {
  const conflicting = invoicePaymentFields(
    { cislo: "CN-2", castka: -100, amount: 100, data: { mena: "CZK" } },
    "2026-12-15"
  );
  assert.equal(conflicting.castka, -100);
});

test("oznacitZaplaceno: noInvoiceLink payment does not count as linked", () => {
  const added = [];
  const invoice = { id: "i1", cislo: "CZK-1", castka: 1000, data: { mena: "CZK" } };
  const actions = createInvoiceActions({
    invoices: [invoice],
    payments: [{ id: "p1", castka: 100, data: { importReference: "CZK-1", noInvoiceLink: true } }],
    jobs: [],
    clients: [],
    contacts: [],
    activities: [],
    userId: null,
    addRecord: (collection, fields) => added.push({ collection, fields }),
    updateRecord: () => {},
    notify: () => {},
  });
  actions.oznacitZaplaceno(invoice);
  assert.ok(added.some((x) => x.collection === "payments"));
});

test("oznacitZaplaceno: stale importReference does not block the receipt", () => {
  const added = [];
  const invoice = { id: "inv-1", cislo: "CZK-1", castka: 1000, data: { mena: "CZK" } };
  const actions = createInvoiceActions({
    invoices: [invoice],
    payments: [{ id: "p1", castka: 400, data: { faktura: "inv-2", importReference: "CZK-1", mena: "CZK" } }],
    jobs: [],
    clients: [],
    contacts: [],
    activities: [],
    userId: null,
    addRecord: (collection, fields) => added.push({ collection, fields }),
    updateRecord: () => {},
    notify: () => {},
  });
  actions.oznacitZaplaceno(invoice);
  assert.ok(added.some((x) => x.collection === "payments" && x.fields.castka === 1000));
});
