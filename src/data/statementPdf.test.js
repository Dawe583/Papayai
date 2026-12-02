/* Vlna 13 - testy PDF vypisu pohybu klienta (statementPdf.js).
   Overuji PDF 1.4 strukturu, obsazeni jmena klienta v content streamu
   (UTF-16BE hex) a validni prazdny vypis bez pohybu. */
import test from "node:test";
import assert from "node:assert/strict";
import { buildStatementPdf } from "./statementPdf.js";
import { pdfHexText } from "./invoicePdf.js";

const PROFILE = {
  companyName: "Jan Novak",
  ico: "12345678",
  dic: "CZ12345678",
  address: "Vodickova 1, 110 00 Praha 1",
};

const CLIENT = { jmeno: "Klient s.r.o.", data: { ico: "87654321" }, mesto: "Brno" };

const ROWS = [
  {
    cislo: "2026-001",
    vystaveno: "2026-01-05",
    splatnost: "2026-01-19",
    zakazka: "Web",
    castka_czk: 10000,
    mena: "CZK",
    status: "paid",
    zaplaceno: "2026-01-18",
  },
  {
    cislo: "2026-002",
    vystaveno: "2026-02-05",
    splatnost: "2026-02-19",
    zakazka: "Web",
    castka_czk: 5000,
    mena: "CZK",
    status: "open",
    zaplaceno: "",
  },
];

function latin1(bytes) {
  return new TextDecoder("latin1").decode(bytes);
}

test("buildStatementPdf vraci validni PDF zacinajici %PDF magic bytes", () => {
  const bytes = buildStatementPdf(CLIENT, ROWS, PROFILE);
  assert.ok(bytes instanceof Uint8Array);
  assert.equal(latin1(bytes.slice(0, 8)), "%PDF-1.4");
  const tail = latin1(bytes.slice(-64));
  assert.ok(tail.includes("%%EOF"), "PDF musi koncit EOF markerem");
});

test("vypis obsahuje jmeno klienta v content streamu (UTF-16BE hex)", () => {
  const bytes = buildStatementPdf(CLIENT, ROWS, PROFILE);
  const latin = latin1(bytes);
  const hexName = pdfHexText("Klient s.r.o.");
  assert.ok(latin.includes(hexName), "content stream obsahuje jmeno klienta");
  /* Titulek vypisu musi byt pritomen take. */
  assert.ok(latin.includes(pdfHexText("Vypis pohybu").slice(0, 16)) ||
    latin.includes(pdfHexText("Výpis pohybů")), "titulek vypisu je v PDF");
});

test("prazdne rows generuji validni vypis bez pohybu", () => {
  const bytes = buildStatementPdf(CLIENT, [], PROFILE);
  assert.ok(bytes instanceof Uint8Array);
  assert.equal(latin1(bytes.slice(0, 8)), "%PDF-1.4");
  const latin = latin1(bytes);
  assert.ok(latin.includes("%%EOF"), "validni konec");
  assert.ok(latin.includes(pdfHexText("Klient s.r.o.")), "jmeno klienta i bez pohybu");
});
