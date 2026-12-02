/* Vlna 23 - czech tax calendar testy. Spusteni: node --test src/data/taxCalendar.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { czechTaxDeadlines, taxCalendarSync } from "./taxCalendar.js";

test("czechTaxDeadlines: mesicni OSSZ a VZP zalohy pro cely rok", () => {
  const out = czechTaxDeadlines(2027);
  const ossz = out.filter((d) => d.authority === "OSSZ");
  const vzp = out.filter((d) => d.authority === "VZP");
  assert.equal(ossz.length, 12);
  assert.equal(vzp.length, 12);
  /* zaloha za leden splatna do konce unora */
  const january = ossz.find((d) => d.key.includes("2027-01"));
  assert.equal(january.datum, "2027-03-01");
  /* VZP do 8. dne nasledujiciho mesice */
  const januaryVzp = vzp.find((d) => d.key.includes("2027-01"));
  assert.equal(januaryVzp.datum, "2027-02-08");
});

test("czechTaxDeadlines: rocni danove priznani papir 1.4 a elektronicke 2.5", () => {
  const out = czechTaxDeadlines(2027);
  const priznani = out.filter((d) => d.key.includes("priznani"));
  assert.equal(priznani.length, 2);
  const papir = priznani.find((d) => d.key.includes("papir"));
  const elektro = priznani.find((d) => d.key.includes("elektron"));
  assert.equal(papir.datum, "2027-04-01");
  /* 2.5.2027 je nedele -> posun na pracovni den */
  assert.equal(elektro.datum, "2027-05-03");
});

test("czechTaxDeadlines: ctvrtletni zalohy na dan z prijmu", () => {
  const out = czechTaxDeadlines(2027);
  const zalohy = out.filter((d) => d.key.includes("zaloha-dan"));
  assert.equal(zalohy.length, 3);
  assert.equal(zalohy[0].datum, "2027-06-15");
  assert.equal(zalohy[1].datum, "2027-09-15");
  assert.equal(zalohy[2].datum, "2027-12-15");
});

test("czechTaxDeadlines: vikendy se posouvaji na pracovni den", () => {
  /* 15.6.2027 je utery - zadny posun; 8.5.2027 je sobota pro VZP zalohu za duben */
  const out = czechTaxDeadlines(2027);
  const vzpApril = out.find((d) => d.authority === "VZP" && d.key.includes("2027-04"));
  assert.equal(vzpApril.datum, "2027-05-10");
});

test("taxCalendarSync: detekce missing terminu", () => {
  const generated = czechTaxDeadlines(2027);
  const existing = [
    { id: "d1", text: "OSSZ zaloha 2027-01", deadline: "2027-02-28", data: { taxKey: "ossz-zaloha-2027-01" } },
  ];
  const out = taxCalendarSync(existing, 2027);
  assert.ok(out.missing.length > 0);
  assert.ok(!out.missing.some((d) => d.key === "ossz-zaloha-2027-01"));
  assert.equal(out.upToDate, false);
  const full = taxCalendarSync(
    generated.map((d) => ({ id: d.key, text: d.label, deadline: d.datum, data: { taxKey: d.key } })),
    2027,
  );
  assert.equal(full.upToDate, true);
  assert.equal(full.missing.length, 0);
});
