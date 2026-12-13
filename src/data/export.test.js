/* D95 - testy exportu do CSV a JSON. downloadText pracuje s Blob a DOM, je
   to vedlejsi ucinek a netestuje se. Jen node:test a node:assert, zadne
   zavislosti. Spusteni: node --test src/data/export.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { toCSV, toJSON } from "./export.js";

const SLOUPCE = [
  { key: "a", label: "A" },
  { key: "b", label: "B" },
];

/* --- toCSV --- */

test("toCSV: header from labels and one line per row", () => {
  const rows = [
    { a: 1, b: "x" },
    { a: 2, b: "y" },
  ];
  assert.equal(toCSV(rows, SLOUPCE), "A,B\r\n1,x\r\n2,y");
});

test("toCSV: column without a label uses its key", () => {
  assert.equal(toCSV([{ a: 1 }], [{ key: "a" }]), "a\r\n1");
});

test("toCSV: only the listed columns are exported, in column order", () => {
  const columns = [
    { key: "b", label: "B" },
    { key: "a", label: "A" },
  ];
  assert.equal(toCSV([{ a: 1, b: 2, c: 3 }], columns), "B,A\r\n2,1");
});

test("toCSV: a comma is quoted", () => {
  assert.equal(toCSV([{ a: "x,y", b: 1 }], SLOUPCE), 'A,B\r\n"x,y",1');
});

test("toCSV: a quote is doubled and the cell is quoted", () => {
  assert.equal(toCSV([{ a: 'say "hi"', b: 1 }], SLOUPCE), 'A,B\r\n"say ""hi""",1');
});

test("toCSV: line breaks are quoted", () => {
  assert.equal(toCSV([{ a: "x\ny", b: "x\ry" }], SLOUPCE), 'A,B\r\n"x\ny","x\ry"');
});

test("toCSV: the header is quoted by the same rules", () => {
  assert.equal(toCSV([{ a: 1 }], [{ key: "a", label: 'A, "B"' }]), '"A, ""B"""\r\n1');
});

test("toCSV: null and undefined are empty, zero and false are kept", () => {
  const rows = [
    { a: null, b: undefined },
    { a: 0, b: false },
    {},
  ];
  assert.equal(toCSV(rows, SLOUPCE), "A,B\r\n,\r\n0,false\r\n,");
});

test("toCSV: a missing row is a line of empty cells", () => {
  assert.equal(toCSV([null, { a: 1, b: 2 }], SLOUPCE), "A,B\r\n,\r\n1,2");
});

test("toCSV: a missing column is an empty cell and does not throw", () => {
  assert.equal(toCSV([{ a: 1 }], [{ key: "a" }, null]), "a,\r\n1,");
});

test("toCSV: empty or missing rows or columns give an empty string", () => {
  assert.equal(toCSV([], SLOUPCE), "");
  assert.equal(toCSV(null, SLOUPCE), "");
  assert.equal(toCSV(undefined, SLOUPCE), "");
  assert.equal(toCSV("x", SLOUPCE), "");
  assert.equal(toCSV([{ a: 1 }], []), "");
  assert.equal(toCSV([{ a: 1 }], null), "");
  assert.equal(toCSV([{ a: 1 }]), "");
});

test("toCSV: input is not changed", () => {
  const rows = [{ a: "x,y", b: 1 }];
  const snapshot = JSON.stringify(rows);
  toCSV(rows, SLOUPCE);
  assert.equal(JSON.stringify(rows), snapshot);
});

/* --- toJSON --- */

test("toJSON: pretty output with two spaces", () => {
  assert.equal(toJSON([{ a: 1 }]), '[\n  {\n    "a": 1\n  }\n]');
});

test("toJSON: reads back to the same rows", () => {
  const rows = [{ a: 1, b: "x,y", c: null }, { a: 'q"q' }];
  assert.deepEqual(JSON.parse(toJSON(rows)), rows);
});

test("toJSON: empty list and null", () => {
  assert.equal(toJSON([]), "[]");
  assert.equal(toJSON(null), "null");
});

test("csvCell: formula injection se neutralizuje apostrofem (issue #58)", () => {
  const rows = [
    { popis: "=cmd|'/c calc'!A1", castka: -500 },
    { popis: "+420777123456", castka: 100 },
    { popis: "@evil.com", castka: 0 },
    { popis: "- sleva na zakazku", castka: 42 },
  ];
  const csv = toCSV(rows, [
    { key: "popis", label: "Popis" },
    { key: "castka", label: "Castka" },
  ]);
  const lines = csv.split("\n");
  assert.ok(lines[1].startsWith("'="), "rovnitko prefixovano: " + lines[1]);
  assert.ok(lines[2].includes("'+420777"), "plus prefixovano");
  assert.ok(lines[3].includes("'@evil"), "zavinac prefixovan");
  assert.ok(lines[4].includes("'- sleva"), "minus+text prefixovan");
  assert.ok(lines[1].includes(",-500"), "zaporne CISLO zustava cislem bez apostrofu");
});

test("csvCell: cista cisla a bezpecny text projdou beze zmeny", () => {
  const csv = toCSV([{ a: "normalni text", b: -123.5 }], [{ key: "a" }, { key: "b" }]);
  const dataLine = csv.split("\n")[1];
  assert.equal(dataLine, "normalni text,-123.5");
});

test("toCSV: volitelny strednikovy delimiter pro cesky Excel", () => {
  const rows = [{ a: "x;y", b: 1000.5 }, { a: "plain", b: 2 }];
  const cols = [{ key: "a" }, { key: "b" }];
  const csv = toCSV(rows, cols, { delimiter: ";" });
  const lines = csv.split("\r\n");
  assert.equal(lines[0], "a;b");
  /* bunka obsahujici strednik se musi quotovat, jinak se rozpadne sloupec */
  assert.equal(lines[1], '"x;y";1000.5');
  assert.equal(lines[2], "plain;2");
});

test("toCSV: default zustava carka (RFC 4180 zpetna kompatibilita)", () => {
  const rows = [{ a: "x,y", b: 1 }];
  const cols = [{ key: "a" }, { key: "b" }];
  const csv = toCSV(rows, cols);
  assert.equal(csv.split("\r\n")[1], '"x,y",1');
});
