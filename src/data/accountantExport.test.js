/* D110 B3 - testy exportu pro ucetni.
   Spusteni: node --test src/data/accountantExport.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { accountantInvoiceRows, accountantPaymentRows } from "./accountantExport.js";

const INVOICES = [
  { id: "1", cislo: "2026/001", castka: 12500, vystaveno: "2026-01-15", splatnost: "2026-01-29", zaplaceno: "2026-01-28", stav: "paid", klient: "k1", data: { popis: "Retainer" } },
  { id: "2", cislo: "2025/099", castka: 3000, vystaveno: "2025-12-01", stav: "paid", data: {} },
  { id: "3", cislo: "2026/002", castka: 500, vystaveno: "2026-03-01", stav: "unpaid", data: { mena: "EUR", castkaCzk: 12450 } },
  { id: "4", cislo: "2026/003", castka: 100, vystaveno: "2026-04-01", smazano: true, data: {} },
];

test("accountantInvoiceRows: jen rok 2026, bez smazanych, FX pres CZK", () => {
  const rows = accountantInvoiceRows(INVOICES, "2026", { clientName: (id) => (id === "k1" ? "Klient A" : "") });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].number, "2026/001");
  assert.equal(rows[0].amount_czk, "12500.00");
  assert.equal(rows[0].client, "Klient A");
  assert.equal(rows[0].status, "paid");
  assert.equal(rows[1].currency, "EUR");
  assert.equal(rows[1].amount_czk, "12450.00", "FX pres zamcenou castkaCzk");
});

test("accountantPaymentRows: direction a datum", () => {
  const payments = [
    { id: "p1", castka: 40000, zaplaceno: "2026-06-01", popis: "Faktura 001", druh: "income" },
    { id: "p2", castka: -5000, zaplaceno: "2026-06-05", popis: "Kancelar" },
    { id: "p3", castka: 100, zaplaceno: "2025-06-01" },
  ];
  const rows = accountantPaymentRows(payments, "2026", { jobName: () => "" });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].direction, "income");
  assert.equal(rows[1].direction, "expense");
  assert.equal(rows[1].amount_czk, "5000.00");
});

test("rows jsou prazdne pro rok bez dat", () => {
  assert.equal(accountantInvoiceRows(INVOICES, "2024").length, 0);
  assert.equal(accountantPaymentRows([], "2026").length, 0);
});
