/* smoothPath: Fritsch-Carlson monotonni kubicka interpolace SVG cest.
 *
 * PROC. Falesne spike v grafech = uzivatel vidi extremy, ktere v datech
 nejsou (danove odhady, cash flow). Monotonni invariant: interpolovana
 krivka mezi sousednimi body NIKDY nepreceni jejich hodnoty. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { hladkaCesta } from "./smoothPath.js";

test("prazdny vstup -> prazdny path", () => {
  assert.equal(hladkaCesta([]), "");
  assert.equal(hladkaCesta(null), "");
  assert.equal(hladkaCesta(undefined), "");
});

test("jeden bod -> lomena s jednim M prikazem", () => {
  const d = hladkaCesta([[10, 20]]);
  assert.ok(d.startsWith("M 10.00,20.00"), d);
  assert.ok(!d.includes("C "), "bez kubickych useku");
});

test("dva body -> lomena cara bez interpolace", () => {
  const d = hladkaCesta([[0, 0], [100, 50]]);
  assert.ok(d.startsWith("M 0.00,0.00 L 100.00,50.00"), d);
  assert.ok(!d.includes("C "), "dva body nemaji co hladit");
});

test("tri a vice bodu -> kubicka interpolace (C prikazy)", () => {
  const d = hladkaCesta([[0, 0], [50, 100], [100, 0]]);
  assert.ok(d.includes("C "), "kubicka interpolace pritomna");
  // vsechny useky krome prvniho musi byt C
  const segments = d.split(" L ").length - 1 + d.split("C ").length - 1;
  assert.equal(d.split("C ").length - 1, 2, "dva useky = dva C prikazy");
});

test("MONOTONNI INVARIANT: extrem nikdy nepreceni mezi body", () => {
  // strmy narust a pokles - kde bezecna kubika precenuje
  const body = [[0, 0], [10, 0], [20, 100], [30, 100], [40, 0]];
  const d = hladkaCesta(body);
  // parsuj vsechna Y cisla z path - zadne nesmi presahnout 100 nebo klesnout pod 0
  const cisla = d.match(/-?\d+\.\d+/g).map(Number);
  const ys = cisla.filter((_, i) => i % 2 === 1);
  for (const y of ys) {
    assert.ok(y <= 100.01, `y=${y} nepreceni maximum 100`);
    assert.ok(y >= -0.01, `y=${y} neklesne pod minimum 0`);
  }
});

test("plocha data (vsechna y stejna) - zadny overshoot do stran", () => {
  const d = hladkaCesta([[0, 50], [10, 50], [20, 50], [30, 50]]);
  const cisla = d.match(/-?\d+\.\d+/g).map(Number);
  const ys = cisla.filter((_, i) => i % 2 === 1);
  for (const y of ys) {
    assert.ok(Math.abs(y - 50) < 0.51, `plocha zustava plochou, y=${y}`);
  }
});

test("koncove body interpolace prochazeji presne vstupnimi body", () => {
  const body = [[0, 10], [30, 40], [60, 20], [90, 70]];
  const d = hladkaCesta(body);
  assert.ok(d.startsWith("M 0.00,10.00"), "start v prvnim bode");
  assert.ok(d.includes("90.00,70.00"), "konec v poslednim bode");
});

test("duplicitni x-ove souradnice neprodukuji NaN", () => {
  const d = hladkaCesta([[10, 5], [10, 15], [20, 25]]);
  assert.ok(!d.includes("NaN"), `zadne NaN v: ${d}`);
});

test("vstupni pole se nemutuje", () => {
  const body = [[0, 0], [10, 50], [20, 10]];
  const kopie = JSON.parse(JSON.stringify(body));
  hladkaCesta(body);
  assert.deepEqual(body, kopie);
});
