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
  assert.equal(toCSV(rows, SLOUPCE), "A,B\n1,x\n2,y");
});

test("toCSV: column without a label uses its key", () => {
  assert.equal(toCSV([{ a: 1 }], [{ key: "a" }]), "a\n1");
});

test("toCSV: only the listed columns are exported, in column order", () => {
  const columns = [
    { key: "b", label: "B" },
    { key: "a", label: "A" },
  ];
  assert.equal(toCSV([{ a: 1, b: 2, c: 3 }], columns), "B,A\n2,1");
});

test("toCSV: a comma is quoted", () => {
  assert.equal(toCSV([{ a: "x,y", b: 1 }], SLOUPCE), 'A,B\n"x,y",1');
});

test("toCSV: a quote is doubled and the cell is quoted", () => {
  assert.equal(toCSV([{ a: 'say "hi"', b: 1 }], SLOUPCE), 'A,B\n"say ""hi""",1');
});

test("toCSV: line breaks are quoted", () => {
  assert.equal(toCSV([{ a: "x\ny", b: "x\ry" }], SLOUPCE), 'A,B\n"x\ny","x\ry"');
});

test("toCSV: the header is quoted by the same rules", () => {
  assert.equal(toCSV([{ a: 1 }], [{ key: "a", label: 'A, "B"' }]), '"A, ""B"""\n1');
});

test("toCSV: null and undefined are empty, zero and false are kept", () => {
  const rows = [
    { a: null, b: undefined },
    { a: 0, b: false },
    {},
  ];
  assert.equal(toCSV(rows, SLOUPCE), "A,B\n,\n0,false\n,");
});

test("toCSV: a missing row is a line of empty cells", () => {
  assert.equal(toCSV([null, { a: 1, b: 2 }], SLOUPCE), "A,B\n,\n1,2");
});

test("toCSV: a missing column is an empty cell and does not throw", () => {
  assert.equal(toCSV([{ a: 1 }], [{ key: "a" }, null]), "a,\n1,");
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
