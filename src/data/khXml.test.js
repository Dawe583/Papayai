import test from "node:test";
import assert from "node:assert/strict";
import { buildKhXml, xmlEscape } from "./khXml.js";

const ROWS = [
  {
    sekce: "B2",
    dicOdberatele: "CZ12345678",
    cisloFaktury: "FV-2026-001",
    datumZdanitelnehoPlneni: "2026-01-15",
    zakladDane: 10000,
    sazbaDph: 21,
    danVystup: 2100,
  },
];

test("XML declaration a root element Pisemnost", () => {
  const xml = buildKhXml(ROWS, { dic: "CZ99999999", quarter: 1, year: 2026 });
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), "zacina XML deklaraci");
  assert.match(xml, /<Pisemnost /);
  assert.ok(xml.trimEnd().endsWith("</Pisemnost>"), "konci root elementem");
  assert.match(xml, /<dic>CZ99999999<\/dic>/);
  assert.match(xml, /<ctvrt>1<\/ctvrt>/);
  assert.match(xml, /<rok>2026<\/rok>/);
  assert.match(xml, /<zkhnl>N<\/zkhnl>/);
});

test("escaping specialnich znaku v cisle dokladu", () => {
  const tricky = [{ ...ROWS[0], cisloFaktury: 'F&<">\'x' }];
  const xml = buildKhXml(tricky, { dic: "CZ1", quarter: 2, year: 2026 });
  assert.match(xml, /cislo_dokl="F&amp;&lt;&quot;&gt;&apos;x"/);
  assert.equal(xmlEscape("&<>\"'"), "&amp;&lt;&gt;&quot;&apos;");
});

test("B2 radek elementy pritomne", () => {
  const xml = buildKhXml(ROWS, { dic: "CZ1", quarter: 1, year: 2026 });
  assert.match(xml, /<B2>/);
  assert.match(xml, /<VetaB2/);
  assert.match(xml, /c_zdph_44="CZ12345678"/);
  assert.match(xml, /duzp="2026-01-15"/);
  assert.match(xml, /zakl_dane1="10000"/);
  assert.match(xml, /dan1="2100"/);
  assert.match(xml, /szb_dph="21"/);
});

test("prazdne rows davaji validni prazdnou sekci B2", () => {
  const xml = buildKhXml([], { dic: "CZ1", quarter: 3, year: 2026 });
  assert.match(xml, /<B2>\s*<\/B2>/, "B2 je prazdna ale pritomna");
  assert.ok(!xml.includes("VetaB2"), "zadne radky");
  /* Syntakticka kontrola parovych znacek hlavnich elementu. */
  assert.equal((xml.match(/<Pisemnost /g) || []).length, 1);
  assert.equal((xml.match(/<\/Pisemnost>/g) || []).length, 1);
});
