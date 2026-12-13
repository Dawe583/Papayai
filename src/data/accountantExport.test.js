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

test("accountantPaymentRows: rozhoduje stejne datum pro filtr i vystup", () => {
  const payments = [
    { zaplaceno: "2025-12-31", datum: "2026-01-01", castka: -100 },
    { data: { zaplaceno: "2026-01-02" }, castka: -200 },
  ];
  assert.deepEqual(accountantPaymentRows(payments, "2025").map((r) => r.date), ["2025-12-31"]);
  assert.deepEqual(accountantPaymentRows(payments, "2026").map((r) => r.date), ["2026-01-02"]);
});

test("rows jsou prazdne pro rok bez dat", () => {
  assert.equal(accountantInvoiceRows(INVOICES, "2024").length, 0);
  assert.equal(accountantPaymentRows([], "2026").length, 0);
});

/* D110 B2: platce DPH potrebuje v exportu rozpad - sazba, zaklad, dph. */
test("accountantPaymentRows: vat sloupce se exportuji pro platby se sazbou", () => {
  const rows = accountantPaymentRows([
    { id: "p1", castka: 12100, druh: "income", zaplaceno: "2026-03-05", zaklad: 10000, sazba: 21, dph: 2100, popis: "Faktura 001", data: {} },
    { id: "p2", castka: 500, druh: "expense", zaplaceno: "2026-03-06", data: {} },
  ], "2026", {});
  assert.equal(rows[0].vat_rate, "21");
  assert.equal(rows[0].base_czk, "10000.00");
  assert.equal(rows[0].vat_czk, "2100.00");
  assert.equal(rows[1].vat_rate, "");
  assert.equal(rows[1].base_czk, "");
});

test("accountantPaymentRows: cizi mena se do CZK prepocita i pro DPH, bez kurzu zustanou prazdne bunky", () => {
  const common = { castka: -121, zaplaceno: "2026-03-05", sazba: 21, zaklad: 100, dph: 21, mena: "EUR" };
  const [priced, missing] = accountantPaymentRows([{ ...common, kurzCzk: 25 }, common], "2026");
  assert.equal(priced.currency, "EUR");
  assert.deepEqual([priced.amount_czk, priced.base_czk, priced.vat_czk], ["3025.00", "2500.00", "525.00"]);
  assert.deepEqual([missing.amount_czk, missing.base_czk, missing.vat_czk], ["", "", ""]);
});

test("accountantInvoiceRows: vat sloupce z invoice data", () => {
  const rows = accountantInvoiceRows([
    { id: "i1", cislo: "2026-1", castka: 12100, vystaveno: "2026-03-01", data: { dphSazba: 21, zakladDph: 10000, dphCastka: 2100 } },
  ], "2026", {});
  assert.equal(rows[0].vat_rate, "21");
  assert.equal(rows[0].base_czk, "10000.00");
  assert.equal(rows[0].vat_czk, "2100.00");
});

test("accountantInvoiceRows: credit note exportuje zaporne a status fallback z zaplaceno", () => {
  const rows = accountantInvoiceRows(
    [
      { id: "f1", cislo: "2026/001", castka: 60000, klient: "c1", vystaveno: "2026-11-01", zaplaceno: "2026-11-15", data: {} },
      { id: "f2", cislo: "DOB 2026/001", castka: -60000, klient: "c1", vystaveno: "2026-11-20", data: { creditNoteFor: "f1" } },
    ],
    "2026"
  );
  assert.equal(rows.length, 2);
  /* Credit note bez znamenka by ucetni zapocetl obrat dvakrat - regression guard. */
  assert.equal(rows[1].amount_czk, "-60000.00");
  assert.equal(rows[0].amount_czk, "60000.00");
  /* Faktura bez explicitniho stavu ale se zaplaceno je zaplacena. */
  assert.equal(rows[0].status, "paid");
  assert.equal(rows[1].status, "unpaid");
});

test("accountantPaymentRows: expense castka je absolutni, direction nese znamenko", () => {
  const rows = accountantPaymentRows(
    [{ id: "p1", castka: -2500, zaplaceno: "2026-11-29", druh: "vydaj", data: { typ: "expense" } }],
    "2026"
  );
  assert.equal(rows[0].direction, "expense");
  assert.equal(rows[0].amount_czk, "2500.00");
});
