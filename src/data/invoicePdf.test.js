/* D110 A3a - testy hand-rolled PDF generatoru faktur. Overuji strukturu
   PDF 1.4 (hlavicka, xref offsety, EOF), escapovani textu, strip diakritiky
   a ciselne formatovani. Ciste node testy bez DOM. */
import test from "node:test";
import assert from "node:assert/strict";
import {
  buildInvoicePdf,
  pdfEscapeText,
  stripPdfDiacritics,
  formatPdfAmount,
} from "./invoicePdf.js";

const INVOICE = {
  id: "inv-1",
  cislo: "2026-007",
  castka: 12500,
  vystaveno: "2026-11-01",
  splatnost: "2026-11-15",
  data: { popis: "Vyvoj webu (listopad)", mena: "CZK" },
};

const PROFILE = {
  companyName: "Jan Novak",
  ico: "12345678",
  dic: "CZ12345678",
  iban: "CZ6508000000192000145399",
  address: "Vodickova 1, 110 00 Praha 1",
};

const CLIENT = { jmeno: "Klient (Test) s.r.o.", data: { ico: "87654321" }, mesto: "Brno" };

test("formatPdfAmount formatuje tisice a desetinna mista", () => {
  assert.equal(formatPdfAmount(12500), "12 500.00");
  assert.equal(formatPdfAmount(0), "0.00");
  assert.equal(formatPdfAmount(1234567.5), "1 234 567.50");
  assert.equal(formatPdfAmount("42.1"), "42.10");
  assert.equal(formatPdfAmount(NaN), "0.00");
});

test("pdfEscapeText escapuje zavorky a zpetna lomitka", () => {
  assert.equal(pdfEscapeText("a(b)c\\d"), "a\\(b\\)c\\\\d");
  assert.equal(pdfEscapeText(""), "");
});

test("stripPdfDiacritics odstrani ceskou diakritiku pro core fonty", () => {
  assert.equal(stripPdfDiacritics("Příliš žluťoučký kůň"), "Prilis zlutoucky kun");
  assert.equal(stripPdfDiacritics("Invoice 2026"), "Invoice 2026");
});

test("buildInvoicePdf vraci validni PDF 1.4 s hlavickou a EOF markerem", () => {
  const bytes = buildInvoicePdf(INVOICE, { profile: PROFILE, client: CLIENT });
  assert.ok(bytes instanceof Uint8Array);
  const head = new TextDecoder("latin1").decode(bytes.slice(0, 8));
  assert.equal(head, "%PDF-1.4");
  const tailStr = new TextDecoder("latin1").decode(bytes.slice(-64));
  assert.ok(tailStr.includes("%%EOF"), "PDF musi koncit EOF markerem");
  assert.ok(tailStr.includes("startxref"), "PDF musi obsahovat startxref");
});

test("xref tabulka ma spravne offsety objektu", () => {
  const bytes = buildInvoicePdf(INVOICE, { profile: PROFILE, client: CLIENT });
  const latin = new TextDecoder("latin1").decode(bytes);
  const xrefPos = latin.indexOf("\nxref");
  assert.ok(xrefPos > 0, "xref sekce existuje");
  /* startxref musi ukazovat presne na zacatek xref klicoveho slova. */
  const m = /startxref\s*(\d+)\s*%%EOF/.exec(latin);
  assert.ok(m, "startxref parsable");
  const start = Number(m[1]);
  assert.equal(latin.slice(start, start + 4), "xref");
  /* Kazdy offset v xref tabulce ukazuje na 'N 0 obj'. */
  const entries = [...latin.matchAll(/^(\d{10}) 00000 n\s*$/gm)];
  assert.ok(entries.length >= 4, "aspon 4 objekty (catalog/pages/page/content)");
  for (const entry of entries) {
    const off = Number(entry[1]);
    const objHead = latin.slice(off, off + 16);
    assert.ok(/^\d+ 0 obj/.test(objHead), "offset ukazuje na zacatek objektu: " + objHead);
  }
});

test("texty v PDF jsou escapovane a bez diakritiky", () => {
  const bytes = buildInvoicePdf(
    { ...INVOICE, data: { popis: "Konzultace (záloha) \\ test", mena: "CZK" } },
    { profile: { ...PROFILE, companyName: "Řehoř Žluťoučký" }, client: CLIENT }
  );
  const latin = new TextDecoder("latin1").decode(bytes);
  /* Popis obsahoval zavorky a backslash - v streamu musi byt escapovane. */
  assert.ok(latin.includes("Konzultace \\(zaloha\\) \\\\ test"), "escapovany popis v streamu");
  assert.ok(latin.includes("Rehor Zlutoucky"), "dodavatel bez diakritiky");
  assert.ok(!latin.includes("Řehoř"), "zadna surova diakritika v PDF");
});

test("PDF obsahuje cislo faktury a castku", () => {
  const latin = new TextDecoder("latin1").decode(buildInvoicePdf(INVOICE, { profile: PROFILE, client: CLIENT }));
  assert.ok(latin.includes("2026-007"), "cislo faktury");
  assert.ok(latin.includes("12 500.00"), "castka");
  assert.ok(latin.includes("12345678"), "ICO dodavatele");
  assert.ok(latin.includes("87654321"), "ICO klienta");
});

test("QR matice se vlozi jako vektorove cary (rect ops) do content streamu", () => {
  const n = 21;
  const matrix = Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => ((r + c) % 2 === 0 ? 1 : 0))
  );
  const withQr = buildInvoicePdf(INVOICE, { profile: PROFILE, client: CLIENT, qrMatrix: matrix });
  const without = buildInvoicePdf(INVOICE, { profile: PROFILE, client: CLIENT });
  assert.ok(withQr.length > without.length, "QR verze je delsi");
  const latin = new TextDecoder("latin1").decode(withQr);
  assert.ok(/\d+(\.\d+)? \d+(\.\d+)? \d+(\.\d+)? \d+(\.\d+)? re/.test(latin), "obsahuje rect operace");
});

test("vadne vstupy hazi srozumitelnou chybu", () => {
  assert.throws(() => buildInvoicePdf(null, { profile: PROFILE }), /invoice/i);
  assert.throws(() => buildInvoicePdf({}, { profile: PROFILE }), /amount|number|cislo/i);
});
