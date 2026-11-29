/* D110 A3a - testy hand-rolled PDF generatoru faktur. Overuji strukturu
   PDF 1.4 (hlavicka, xref offsety nad binarnim dokumentem, EOF), UTF-16BE
   hex kodovani textu pro embedded composite font a ciselne formatovani.
   Ciste node testy bez DOM. */
import test from "node:test";
import assert from "node:assert/strict";
import {
  buildInvoicePdf,
  pdfHexText,
  measurePdfText,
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

const CLIENT = { jmeno: "Klient s.r.o.", data: { ico: "87654321" }, mesto: "Brno" };

function latin1(bytes) {
  return new TextDecoder("latin1").decode(bytes);
}

test("formatPdfAmount formatuje tisice a desetinna mista", () => {
  assert.equal(formatPdfAmount(12500), "12 500,00");
  assert.equal(formatPdfAmount(0), "0,00");
  assert.equal(formatPdfAmount(1234567.5), "1 234 567,50");
  assert.equal(formatPdfAmount("42.1"), "42,10");
  assert.equal(formatPdfAmount(NaN), "0,00");
});

test("pdfHexText koduje unicode jako UTF-16BE hex (CID = codepoint)", () => {
  /* 'A' = U+0041, 'ř' = U+0159 - hex musi obsahovat oba codepointy. */
  assert.equal(pdfHexText("A"), "0041");
  assert.equal(pdfHexText("ř"), "0159");
  assert.equal(pdfHexText("Ař"), "00410159");
  /* Control znaky se stripuji - rozbijely by content stream layout. */
  assert.equal(pdfHexText("a\nb"), "00610062");
  /* Non-BMP znak = surrogate pair (2 CID). */
  const emoji = pdfHexText("\u{1F600}");
  assert.equal(emoji, "D83DDE00");
});

test("measurePdfText meri sirku v pt podle embedded widths", () => {
  const narrow = measurePdfText("iii", 10);
  const wide = measurePdfText("WWW", 10);
  assert.ok(wide > narrow, "siroke znaky jsou sirsi nez uzke");
  assert.ok(narrow > 0, "kladna sirka");
  /* Skalovani s font size je linearni. */
  assert.ok(Math.abs(measurePdfText("WWW", 20) - wide * 2) < 0.01, "2x size = 2x sirka");
});

test("buildInvoicePdf vraci validni PDF 1.4 s hlavickou a EOF markerem", () => {
  const bytes = buildInvoicePdf(INVOICE, { profile: PROFILE, client: CLIENT });
  assert.ok(bytes instanceof Uint8Array);
  const head = latin1(bytes.slice(0, 8));
  assert.equal(head, "%PDF-1.4");
  const tailStr = latin1(bytes.slice(-64));
  assert.ok(tailStr.includes("%%EOF"), "PDF musi koncit EOF markerem");
  assert.ok(tailStr.includes("startxref"), "PDF musi obsahovat startxref");
});

test("xref tabulka ma spravne bajtove offsety objektu i pres binarni font stream", () => {
  const bytes = buildInvoicePdf(INVOICE, { profile: PROFILE, client: CLIENT });
  const latin = latin1(bytes);
  const m = /startxref\s*(\d+)\s*%%EOF/.exec(latin);
  assert.ok(m, "startxref parsable");
  const start = Number(m[1]);
  assert.equal(latin.slice(start, start + 4), "xref");
  /* Kazdy offset ukazuje na 'N 0 obj' - klicovy test, protoze font stream
     je binarni a chybne pocitane offsety (string vs byte length) by ukazovaly
     vedle. */
  const entries = [...latin.matchAll(/^(\d{10}) 00000 n\s*$/gm)];
  assert.ok(entries.length >= 9, "aspon 9 objektu vcetne font stromu");
  for (const entry of entries) {
    const off = Number(entry[1]);
    const objHead = latin.slice(off, off + 16);
    assert.ok(/^\d+ 0 obj/.test(objHead), "offset ukazuje na zacatek objektu: " + objHead);
  }
});

test("PDF embedduje composite font s CIDFontType2 a FontFile2", () => {
  const latin = latin1(buildInvoicePdf(INVOICE, { profile: PROFILE, client: CLIENT }));
  assert.ok(latin.includes("/Subtype /Type0"), "composite Type0 font");
  assert.ok(latin.includes("/CIDFontType2"), "CIDFontType2 descendant");
  assert.ok(latin.includes("/Identity-H"), "Identity-H encoding");
  assert.ok(latin.includes("/FontFile2"), "embedded font stream");
  assert.ok(latin.includes("/CIDToGIDMap"), "glyph mapa pro subset reindexing");
  assert.ok(latin.includes("/ToUnicode"), "copy-paste mapa");
});

test("time faktura rendruje rozpis sessions pod hlavni radkou", () => {
  const invoice = {
    cislo: "2026/099",
    popis: "Time 3,5h - Web redesign",
    castka: 5250,
    vystaveno: "2026-11-29",
    splatnost: "2026-12-13",
    data: {
      dphSazba: 21,
      timeLines: [
        { hours: 1.5, note: "API integrace" },
        { hours: 2, note: "Testy a review" },
      ],
    },
  };
  const pdf = buildInvoicePdf(invoice, { companyName: "Test", iban: "CZ00" }, { jmeno: "Klient" }, []);
  /* obsah je v hex UTF-16BE - dekodovat content stream a hledat poznamky */
  const latin = Buffer.from(pdf).toString("latin1");
  const decodeHex = (needle) => {
    const hex = Buffer.from(needle, "utf16le").swap16().toString("hex").toUpperCase();
    return latin.includes(hex);
  };
  assert.ok(decodeHex("API integrace"), "poznamka session je v PDF");
  assert.ok(decodeHex("Testy a review"), "druha poznamka je v PDF");
  assert.ok(decodeHex("1,5h"), "hodinovy udaj radku");
});

test("timeLines bez poznamek se na PDF nerendruji jako prazdne radky", () => {
  const invoice = {
    cislo: "2026/100",
    popis: "Konference fee",
    castka: 1000,
    vystaveno: "2026-11-29",
    splatnost: "2026-12-13",
    popis: "Konference fee",
    data: { timeLines: [{ hours: 2, note: null }] },
  };
  const pdf = buildInvoicePdf(invoice, { companyName: "Test", iban: "CZ00" }, { jmeno: "Klient" }, []);
  const latin = Buffer.from(pdf).toString("latin1");
  /* null poznamka nerendruje radku - "2h" by se objevilo jen z rozpisu,
     hlavni popis zadne hodiny neobsahuje. */
  const hexBare = Buffer.from("2h", "utf16le").swap16().toString("hex").toUpperCase();
  assert.ok(!latin.includes(hexBare), "radka bez poznamky se netiskne");
});

test("cesky text je v content streamu jako hex UTF-16BE, ne escapovany latin", () => {
  const bytes = buildInvoicePdf(
    { ...INVOICE, data: { popis: "Konzultace žluťoučká", mena: "CZK" } },
    { profile: { ...PROFILE, companyName: "Řehoř Žluťoučký" }, client: CLIENT }
  );
  const latin = latin1(bytes);
  /* 'ř' U+0159 a 'ů' U+016F musi byt v hex kodovani nekde ve streamu. */
  assert.ok(latin.includes("0159"), "codepoint ř v hex streamu");
  assert.ok(latin.includes("016F"), "codepoint ů v hex streamu");
  /* Texty NEjsou v literal zavorkach - composite font pouziva hex stringy. */
  assert.ok(!latin.includes("(Konzultace"), "zadny latin literal popisu");
});

test("PDF obsahuje cislo faktury a castku (hex kodovane, overitelne dekodovanim)", () => {
  const latin = latin1(buildInvoicePdf(INVOICE, { profile: PROFILE, client: CLIENT }));
  /* Cislo faktury 2026/007: '2026' = 32 30 32 36 -> hex '0032003000320036'. */
  assert.ok(latin.includes("0032003000320036"), "cislo faktury v hex");
  /* Castka '12 500.00' zacina '1' = U+0031. */
  assert.ok(latin.includes("0031"), "castka pritomna");
});

test("QR matice se vlozi jako vektorove cary (rect ops) do content streamu", () => {
  const n = 21;
  const matrix = Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => ((r + c) % 2 === 0 ? 1 : 0))
  );
  const withQr = buildInvoicePdf(INVOICE, { profile: PROFILE, client: CLIENT, qrMatrix: matrix });
  const without = buildInvoicePdf(INVOICE, { profile: PROFILE, client: CLIENT });
  assert.ok(withQr.length > without.length, "QR verze je delsi");
  const latin = latin1(withQr);
  assert.ok(/\d+(\.\d+)? \d+(\.\d+)? \d+(\.\d+)? \d+(\.\d+)? re/.test(latin), "obsahuje rect operace");
});

test("vadne vstupy hazi srozumitelnou chybu", () => {
  assert.throws(() => buildInvoicePdf(null, { profile: PROFILE }), /invoice/i);
  assert.throws(() => buildInvoicePdf({}, { profile: PROFILE }), /amount|number|cislo/i);
});
