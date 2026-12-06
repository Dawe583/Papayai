/* pdfEngine pure funkce: formatovani, hex encoding, mereni textu.
 *
 * PROC. Faktury jdou klientum - rozbita ceska diakritika nebo spatne
   formatovane castky v PDF jsou user-facing chyby na oficialnim dokladu.
   pdfHexText encoding do Identity-H composite fontu je krehky: control
   chars se strippuji, non-BMP = surrogate pair, hex uppercase.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanText, date10, formatPdfAmount, pdfHexText, measurePdfText, PAGE_W, PAGE_H } from "./pdfEngine.js";

test("cleanText: null/undefined -> prazdny string", () => {
  assert.equal(cleanText(null), "");
  assert.equal(cleanText(undefined), "");
  assert.equal(cleanText(0), "0");
  assert.equal(cleanText("  text  "), "text");
});

test("date10: ISO timestamp oreze na datum", () => {
  assert.equal(date10("2026-12-06T14:30:00Z"), "2026-12-06");
  assert.equal(date10("2026-12-06"), "2026-12-06");
  assert.equal(date10(null), "");
});

test("formatPdfAmount: ceska typografie - tisice mezerou, desetinna carka", () => {
  assert.equal(formatPdfAmount(12500.5), "12 500,50");
  assert.equal(formatPdfAmount(0), "0,00");
  assert.equal(formatPdfAmount(1000000), "1 000 000,00");
  assert.equal(formatPdfAmount(999), "999,00");
});

test("formatPdfAmount: zaporne castky se znamenkem pred", () => {
  assert.equal(formatPdfAmount(-12500.5), "-12 500,50");
  assert.equal(formatPdfAmount(-0.5), "-0,50");
});

test("formatPdfAmount: neplatne vstupy -> 0,00", () => {
  assert.equal(formatPdfAmount(NaN), "0,00");
  assert.equal(formatPdfAmount(undefined), "0,00");
  assert.equal(formatPdfAmount("abc"), "0,00");
});

test("pdfHexText: ASCII jako UTF-16BE hex uppercase", () => {
  // 'A' = U+0041 -> '0041'
  assert.equal(pdfHexText("A"), "0041");
  // 'AB' = 0041 0042
  assert.equal(pdfHexText("AB"), "00410042");
});

test("pdfHexText: ceska diakritika jeden CID na znak", () => {
  // 'ě' = U+011B, 'š' = U+0161, 'č' = U+010D, 'ř' = U+0159, 'ž' = U+017E
  assert.equal(pdfHexText("ě"), "011B");
  assert.equal(pdfHexText("ščřž"), "0161010D0159017E");
});

test("pdfHexText: control chars se strippuji", () => {
  assert.equal(pdfHexText("a\nb\tc"), "006100620063");
  assert.equal(pdfHexText("\x00\x1f"), "");
});

test("pdfHexText: non-BMP znak = surrogate pair", () => {
  // emoji U+1F600 -> D83D DE00
  assert.equal(pdfHexText("\u{1F600}"), "D83DDE00");
});

test("pdfHexText: hex je uppercase", () => {
  const hex = pdfHexText("ž"); // 017E - obsahuje hex digit E
  assert.equal(hex, hex.toUpperCase());
  assert.match(hex, /^[0-9A-F]+$/);
});

test("measurePdfText: sirka roste s font size a delkou", () => {
  const w10 = measurePdfText("aaaa", 10, "F1");
  const w20 = measurePdfText("aaaa", 20, "F1");
  assert.ok(w20 > w10, "dvojnasobny font size = sirsi text");
  const wShort = measurePdfText("aa", 10, "F1");
  assert.ok(w10 > wShort, "delsi text = sirsi");
});

test("measurePdfText: neznamy znak fallback na notdef sirku", () => {
  // exoticky znak mimo subset fontu - nemusi byt v cmap
  const w = measurePdfText("\u{4e00}", 10, "F1"); // cjk znak
  assert.ok(w > 0, "fallback sirka je kladna");
  assert.ok(Number.isFinite(w));
});

test("measurePdfText: prazdny text nulova sirka", () => {
  assert.equal(measurePdfText("", 10, "F1"), 0);
});

test("measurePdfText: bold F2 ma vlastni width tabulku", () => {
  const wF1 = measurePdfText("test", 10, "F1");
  const wF2 = measurePdfText("test", 10, "F2");
  // obe jsou kladna finite cisla; typicky bold je sirsi, ale hlavne: zadny crash
  assert.ok(Number.isFinite(wF1) && wF1 > 0);
  assert.ok(Number.isFinite(wF2) && wF2 > 0);
});

test("stranka A4 rozmery", () => {
  assert.ok(Math.abs(PAGE_W - 595.28) < 0.01);
  assert.ok(Math.abs(PAGE_H - 841.89) < 0.01);
});
