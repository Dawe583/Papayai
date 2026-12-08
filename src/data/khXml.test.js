import test from "node:test";
import assert from "node:assert/strict";
import { buildKhXml, xmlEscape } from "./khXml.js";

const A4_ROWS = [
  {
    sekce: "A4",
    dicOdberatele: "CZ12345678",
    cisloFaktury: "FV-2026-001",
    datumZdanitelnehoPlneni: "2026-01-15",
    zakladDane: 10000,
    sazbaDph: 21,
    danVystup: 2100,
  },
];

const A5_ROWS = [
  {
    sekce: "A5",
    dicOdberatele: "",
    cisloFaktury: "PAR-1",
    datumZdanitelnehoPlneni: "2026-01-20",
    zakladDane: 500,
    sazbaDph: 21,
    danVystup: 105,
  },
  {
    sekce: "A5",
    dicOdberatele: "",
    cisloFaktury: "PAR-2",
    datumZdanitelnehoPlneni: "2026-01-21",
    zakladDane: 1000,
    sazbaDph: 12,
    danVystup: 120,
  },
  {
    sekce: "A5",
    dicOdberatele: "",
    cisloFaktury: "PAR-3",
    datumZdanitelnehoPlneni: "2026-01-22",
    zakladDane: 200,
    sazbaDph: 10,
    danVystup: 20,
  },
];

test("XML declaration a zakladni struktura Pisemnost/DPHKH1/VetaD", () => {
  const xml = buildKhXml(A4_ROWS, { dic: "CZ99999999", quarter: 1, year: 2026 });
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), "zacina XML deklaraci");
  assert.match(xml, /<Pisemnost /);
  assert.match(xml, /<DPHKH1>/);
  assert.match(xml, /<VetaD rok="2026" ctvrt="1" khdph_forma="B"\/>/);
  assert.ok(xml.trimEnd().endsWith("</Pisemnost>"), "konci root elementem");
});

test("escaping specialnich znaku v cisle dokladu", () => {
  const tricky = [{ ...A4_ROWS[0], cisloFaktury: 'F&<">\'x' }];
  const xml = buildKhXml(tricky, { quarter: 2, year: 2026 });
  assert.match(xml, /c_evid_dd="F&amp;&lt;&quot;&gt;&apos;x"/);
  assert.equal(xmlEscape("&<>\"'"), "&amp;&lt;&gt;&quot;&apos;");
});

test("A.4 radek ma atributy podle XSD a numerickou cast DIC", () => {
  const xml = buildKhXml(A4_ROWS, { quarter: 1, year: 2026 });
  assert.match(xml, /<VetaA4 /);
  assert.match(xml, /dic_odb="12345678"/);
  assert.match(xml, /c_evid_dd="FV-2026-001"/);
  assert.match(xml, /dppd="15\.01\.2026"/);
  assert.match(xml, /zakl_dane1="10000\.00"/);
  assert.match(xml, /dan1="2100\.00"/);
  assert.match(xml, /kod_rezim_pl="0"/);
  assert.match(xml, /zdph_44="N"/);
  assert.ok(!xml.includes("VetaB2"), "vydane doklady nesmi byt v B.2");
});

test("A.5 se agreguje po sazbach, ne po dokladech", () => {
  const xml = buildKhXml(A5_ROWS, { quarter: 1, year: 2026 });
  assert.ok(!xml.includes("<VetaA4"), "zadny radek A.4");
  assert.match(xml, /<VetaA5 /);
  assert.match(xml, /zakl_dane1="500\.00"/);
  assert.match(xml, /dan1="105\.00"/);
  assert.match(xml, /zakl_dane2="1000\.00"/);
  assert.match(xml, /dan2="120\.00"/);
  assert.match(xml, /zakl_dane3="200\.00"/);
  assert.match(xml, /dan3="20\.00"/);
  assert.equal((xml.match(/<VetaA5 /g) || []).length, 1);
});

test("VetaP jen kdyz je zadane c_ufo", () => {
  const withoutUfo = buildKhXml(A4_ROWS, { dic: "CZ99999999", quarter: 1, year: 2026 });
  assert.ok(!withoutUfo.includes("VetaP"), "bez c_ufo se VetaP nevygeneruje");
  const withUfo = buildKhXml(A4_ROWS, { dic: "CZ99999999", cUfo: "123", quarter: 1, year: 2026 });
  assert.match(withUfo, /<VetaP c_ufo="123" dic="99999999" typ_ds="P"\/>/);
});

test("prazdne rows davaji prazdne sekce A.4/A.5", () => {
  const xml = buildKhXml([], { quarter: 3, year: 2026 });
  assert.ok(!xml.includes("<VetaA4"), "zadne radky A.4");
  assert.ok(!xml.includes("<VetaA5"), "zadny agregat A.5");
  assert.match(xml, /<\/DPHKH1>/);
  assert.equal((xml.match(/<Pisemnost /g) || []).length, 1);
  assert.equal((xml.match(/<\/Pisemnost>/g) || []).length, 1);
});
