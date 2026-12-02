/* Testy pred-exportni ISDOC validace. Spusteni: node --test src/data/isdocValidation.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { validateInvoiceForIsdoc, validateInvoicesForIsdoc } from "./isdocValidation.js";

const PROFILE = {
  companyName: "David Novak",
  ico: "12345678",
  dic: "CZ12345678",
  vatPayer: true,
};

const CLIENT = {
  id: "cli-1",
  jmeno: "Klient s.r.o.",
  data: { ico: "87654321", dic: "CZ87654321" },
};

const INVOICE = {
  id: "inv-1",
  klient: "cli-1",
  cislo: "2026/007",
  castka: 12100,
  vystaveno: "2026-11-15",
  splatnost: "2026-11-29",
  data: { popis: "SEO retainer", dphSazba: 21, duzp: "2026-11-15", mena: "CZK" },
};

test("validateInvoiceForIsdoc: kompletni faktura je validni bez chyb i warnings", () => {
  const out = validateInvoiceForIsdoc(INVOICE, PROFILE, CLIENT);
  assert.equal(out.valid, true);
  assert.deepEqual(out.errors, []);
  assert.deepEqual(out.warnings, []);
});

test("validateInvoiceForIsdoc: chybejici ICO dodavatele je error", () => {
  const out = validateInvoiceForIsdoc(INVOICE, { ...PROFILE, ico: "" }, CLIENT);
  assert.equal(out.valid, false);
  assert.ok(out.errors.some((e) => /Supplier ICO/.test(e)));
});

test("validateInvoiceForIsdoc: chybejici DUZP je warning, export padne zpet na vystaveno", () => {
  const inv = { ...INVOICE, data: { ...INVOICE.data, duzp: undefined } };
  const out = validateInvoiceForIsdoc(inv, PROFILE, CLIENT);
  assert.equal(out.valid, true);
  assert.equal(out.errors.length, 0);
  assert.ok(out.warnings.some((w) => /DUZP/.test(w)));
});

test("validateInvoiceForIsdoc: nevalidni DUZP hodnota zustava errorem", () => {
  const inv = { ...INVOICE, data: { ...INVOICE.data, duzp: "not-a-date" } };
  const out = validateInvoiceForIsdoc(inv, PROFILE, CLIENT);
  assert.equal(out.valid, false);
  assert.ok(out.errors.some((e) => /DUZP/.test(e)));
});

test("validateInvoiceForIsdoc: chybejici popis a sazba jsou warnings, ne errory", () => {
  const inv = { ...INVOICE, data: { duzp: "2026-11-15", mena: "CZK" } };
  const out = validateInvoiceForIsdoc(inv, PROFILE, CLIENT);
  assert.equal(out.valid, true);
  assert.equal(out.errors.length, 0);
  assert.equal(out.warnings.length, 2);
  assert.ok(out.warnings.some((w) => /description/.test(w)));
  assert.ok(out.warnings.some((w) => /VAT rate/.test(w)));
});

test("validateInvoiceForIsdoc: klient s DIC ale bez ICO je error", () => {
  const client = { id: "cli-1", jmeno: "X s.r.o.", data: { dic: "CZ111" } };
  const out = validateInvoiceForIsdoc(INVOICE, PROFILE, client);
  assert.equal(out.valid, false);
  assert.ok(out.errors.some((e) => /DIC but no ICO/.test(e)));
});

test("validateInvoicesForIsdoc: summary pres davku faktur", () => {
  /* inv-2 bez explicitniho DUZP je platna (fallback na vystaveno, jen warning);
     inv-3 bez cisla je neplatna. */
  const bad = { ...INVOICE, id: "inv-2", cislo: "2026/008", klient: "cli-1", data: { duzp: undefined } };
  const broken = { ...INVOICE, id: "inv-3", cislo: "", data: { duzp: "2026-11-15" } };
  const out = validateInvoicesForIsdoc([INVOICE, bad, broken], PROFILE, [CLIENT]);
  assert.equal(out.total, 3);
  assert.equal(out.validCount, 2);
  assert.equal(out.invalidCount, 1);
  assert.ok(out.errorCount >= 1);
  assert.ok(out.warningCount >= 1);
  assert.equal(out.perInvoice.length, 3);
  assert.equal(out.perInvoice[0].cislo, "2026/007");
  assert.equal(out.perInvoice[0].valid, true);
  assert.equal(out.perInvoice[2].valid, false);
});
