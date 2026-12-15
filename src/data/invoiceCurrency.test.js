import test from "node:test";
import assert from "node:assert/strict";
import { normalizeInvoiceCurrency, lockInvoiceFx, amountInCzk, outstandingInvoiceInCzk } from "./invoiceCurrency.js";

test("normalizeInvoiceCurrency accepts supported codes and defaults legacy invoices to CZK", () => {
  assert.equal(normalizeInvoiceCurrency("eur"), "EUR");
  assert.equal(normalizeInvoiceCurrency("USD"), "USD");
  assert.equal(normalizeInvoiceCurrency(undefined), "CZK");
  assert.equal(normalizeInvoiceCurrency("GBP"), "CZK");
});

test("lockInvoiceFx stores the invoice-date rate and CZK equivalent without mutating source", () => {
  const invoice = { castka: 100, mena: "EUR" };
  assert.deepEqual(lockInvoiceFx(invoice, { date: "2026-11-22", rate: 25.2 }), {
    mena: "EUR", kurzDatum: "2026-11-22", kurzProDatum: "2026-11-22", kurzCzk: 25.2, castkaCzk: 2520,
  });
  assert.deepEqual(invoice, { castka: 100, mena: "EUR" });
});

test("lockInvoiceFx rejects invalid amount, date, or rate instead of inventing a value", () => {
  assert.equal(lockInvoiceFx({ castka: 100, mena: "USD" }, { date: "bad", rate: 23 }), null);
  assert.equal(lockInvoiceFx({ castka: 100, mena: "USD" }, { date: "2026-11-22", rate: 0 }), null);
  assert.equal(lockInvoiceFx({ castka: "x", mena: "USD" }, { date: "2026-11-22", rate: 23 }), null);
  assert.equal(lockInvoiceFx({ castka: 100, mena: "GBP" }, { date: "2026-11-22", rate: 1 }), null);
  assert.equal(lockInvoiceFx({ castka: 100, mena: "EUR" }, { date: "2026-02-30", rate: 23 }), null);
});

test("amountInCzk converts a locked payment while preserving its sign and never guesses a missing FX rate", () => {
  assert.equal(amountInCzk({ castka: -10, data: { mena: "EUR", kurzDatum: "2026-11-20", kurzCzk: 25, castkaCzk: 250 } }), -250);
  assert.equal(amountInCzk({ castka: 10, data: { mena: "EUR" } }), null);
  assert.equal(amountInCzk({ castka: -10 }), -10);
  assert.equal(amountInCzk({ castka: 10, data: { mena: "GBP", kurzCzk: 30, kurzDatum: "2026-11-20" } }), null);
});

test("outstandingInvoiceInCzk subtracts linked partial payments in the invoice currency", () => {
  const invoice = { id: "i1", cislo: "INV-1", castka: 100, data: { mena: "EUR", kurzDatum: "2026-03-01", kurzCzk: 25 } };
  const payments = [
    { castka: 40, data: { faktura: "i1", mena: "EUR", kurzDatum: "2026-10-02", kurzCzk: 26 } },
    { castka: 20, data: { faktura: "other", mena: "EUR", kurzDatum: "2026-10-02", kurzCzk: 26 } },
  ];
  assert.equal(outstandingInvoiceInCzk(invoice, payments), 1500);
});

test("lockInvoiceFx records CZK as a one-to-one conversion", () => {
  assert.deepEqual(lockInvoiceFx({ castka: 123, mena: "CZK" }, { date: "2026-11-22", rate: 1 }), {
    mena: "CZK", kurzDatum: "2026-11-22", kurzProDatum: "2026-11-22", kurzCzk: 1, castkaCzk: 123,
  });
});

test("outstandingInvoiceInCzk: noInvoiceLink payment is not subtracted", () => {
  const invoice = { id: "i1", cislo: "CZK-1", castka: 1000, mena: "CZK", data: { mena: "CZK" } };
  const locked = {
    id: "p1",
    castka: 100,
    mena: "EUR",
    data: { importReference: "CZK-1", mena: "EUR", kurzCzk: 25, kurzDatum: "2026-12-01" },
  };
  assert.equal(outstandingInvoiceInCzk(invoice, [locked]), 0);
  assert.equal(
    outstandingInvoiceInCzk(invoice, [{ ...locked, data: { ...locked.data, noInvoiceLink: true } }]),
    1000
  );
});
