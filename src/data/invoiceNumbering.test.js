/* D110 - testy cislovani faktur. Bez site, injektovane fetchServer.
   Spusteni: node --test src/data/invoiceNumbering.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { parseInvoiceNumberSeries, nextLocalInvoiceNumber, resolveNextInvoiceNumber } from "./invoiceNumbering.js";

test("parseInvoiceNumberSeries rozparsuje kanonickou radu", () => {
  assert.deepEqual(parseInvoiceNumberSeries("2026/004"), { deposit: false, credit: false, year: 2026, seq: 4 });
  assert.deepEqual(parseInvoiceNumberSeries("ZAL 2026/012"), { deposit: true, credit: false, year: 2026, seq: 12 });
  assert.equal(parseInvoiceNumberSeries("FA-2026-001"), null);
  assert.equal(parseInvoiceNumberSeries(""), null);
  assert.equal(parseInvoiceNumberSeries(null), null);
  assert.equal(parseInvoiceNumberSeries(42), null);
});

test("parseInvoiceNumberSeries: viceciferne poradi a padding", () => {
  assert.deepEqual(parseInvoiceNumberSeries("2026/1234"), { deposit: false, credit: false, year: 2026, seq: 1234 });
});

test("nextLocalInvoiceNumber bere max+1 v aktualni rade", () => {
  const invoices = [
    { id: "1", cislo: "2026/001" },
    { id: "2", cislo: "2026/003" },
    { id: "3", cislo: "2026/002", smazano: true },
    { id: "4", cislo: "ZAL 2026/001" },
    { id: "5", cislo: "2025/099" },
  ];
  assert.equal(nextLocalInvoiceNumber(invoices, { year: 2026 }), "2026/004");
  assert.equal(nextLocalInvoiceNumber(invoices, { deposit: true, year: 2026 }), "ZAL 2026/002");
  assert.equal(nextLocalInvoiceNumber(invoices, { year: 2027 }), "2027/001");
});

test("nextLocalInvoiceNumber: prazdna rada startuje 001", () => {
  assert.equal(nextLocalInvoiceNumber([], { year: 2026 }), "2026/001");
  assert.equal(nextLocalInvoiceNumber(null, { year: 2026 }), "2026/001");
});

test("resolveNextInvoiceNumber: server ma prednost", async () => {
  const invoices = [{ id: "1", cislo: "2026/001" }];
  const out = await resolveNextInvoiceNumber(invoices, {
    year: 2026,
    fetchServer: async () => "2026/047",
  });
  assert.equal(out, "2026/047");
});

test("resolveNextInvoiceNumber: nekanonicka serverova hodnota se odmitne", async () => {
  const out = await resolveNextInvoiceNumber([], {
    year: 2026,
    fetchServer: async () => "DIVNO/42",
  });
  assert.equal(out, "2026/001");
});

test("resolveNextInvoiceNumber: offline fallback na lokalni scan", async () => {
  const invoices = [{ id: "1", cislo: "2026/007" }];
  const out = await resolveNextInvoiceNumber(invoices, {
    year: 2026,
    fetchServer: async () => { throw new Error("offline"); },
  });
  assert.equal(out, "2026/008");
});

test("resolveNextInvoiceNumber: bez fetchServer ciste lokalni", async () => {
  const out = await resolveNextInvoiceNumber([{ cislo: "ZAL 2026/003" }], { deposit: true, year: 2026 });
  assert.equal(out, "ZAL 2026/004");
});

test("parseInvoiceNumberSeries rozparsuje DOB dobropisovou radu", () => {
  assert.deepEqual(parseInvoiceNumberSeries("DOB 2026/003"), { deposit: false, credit: true, year: 2026, seq: 3 });
  const zal = parseInvoiceNumberSeries("ZAL 2026/001");
  assert.equal(zal.credit, false);
});

test("nextLocalInvoiceNumber credit rada je oddelena od bezne i zalohove", () => {
  const invoices = [
    { id: "1", cislo: "2026/009" },
    { id: "2", cislo: "ZAL 2026/004" },
    { id: "3", cislo: "DOB 2026/002" },
  ];
  assert.equal(nextLocalInvoiceNumber(invoices, { credit: true, year: 2026 }), "DOB 2026/003");
});

/* Vlna 16: detekce mezer v ciselne rade - financni urad se pri kontrole
   pta na chybejici cisla, smazana faktura je legitimni duvod mezery. */
import { numberingGaps } from "./invoiceNumbering.js";

test("numberingGaps: souvisla rada bez mezer", () => {
  const invoices = [
    { id: "1", cislo: "2026/001" },
    { id: "2", cislo: "2026/002" },
    { id: "3", cislo: "2026/003" },
  ];
  const out = numberingGaps(invoices, { year: 2026 });
  assert.deepEqual(out.gaps, []);
  assert.equal(out.maxCislo, "2026/003");
  assert.equal(out.totalCount, 3);
  assert.equal(out.coverage, 100);
});

test("numberingGaps: mezera missing detekovana", () => {
  const invoices = [
    { id: "1", cislo: "2026/001" },
    { id: "2", cislo: "2026/003" },
    { id: "3", cislo: "2026/005" },
  ];
  const out = numberingGaps(invoices, { year: 2026 });
  assert.deepEqual(out.gaps, [
    { cislo: "2026/002", reason: "missing" },
    { cislo: "2026/004", reason: "missing" },
  ]);
  assert.equal(out.maxCislo, "2026/005");
  assert.equal(out.totalCount, 3);
  assert.equal(out.coverage, 60);
});

test("numberingGaps: smazana faktura tvori mezeru s reason voided", () => {
  const invoices = [
    { id: "1", cislo: "2026/001" },
    { id: "2", cislo: "2026/002", smazano: true },
    { id: "3", cislo: "2026/003" },
  ];
  const out = numberingGaps(invoices, { year: 2026 });
  assert.deepEqual(out.gaps, [{ cislo: "2026/002", reason: "voided" }]);
  assert.equal(out.coverage, 100);
});
