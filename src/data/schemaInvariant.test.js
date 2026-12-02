/* Schema envelope invariant: kontrakt, ze kličova business pole ziji
   konzistentne na jednom miste. Duplikaty top-level vs data.* vedou k bugum
   typu "cena je undefined" pri cteni ze spatne vrstvy. Testuje write path
   (fields funkce) - read path fallbacky jsou defensive coding. */
import test from "node:test";
import assert from "node:assert/strict";
import { jobFields, paymentFields, invoiceFields, clientFields } from "./records.js";
import { readFileSync } from "node:fs";

test("schema invariant: jobFields zapise cena na stabilni misto", () => {
  const out = jobFields({ nazev: "Web", klient: "c1", faze: 2, cena: 50000 });
  /* cena musi byt dostupna deterministicky - bud top-level nebo v data,
     ale ne oboje s ruznymi hodnotami */
  const top = out.cena;
  const nested = out.data ? out.data.cena : undefined;
  if (top !== undefined && top !== null && nested !== undefined && nested !== null) {
    assert.equal(Number(top), Number(nested), "cena duplikovana s ruznymi hodnotami");
  }
  assert.ok(
    (top !== undefined && top !== null) || (nested !== undefined && nested !== null),
    "cena se ztratila uplne"
  );
});

test("schema invariant: paymentFields popis/typ v data envelope", () => {
  const out = paymentFields({ popis: "Adobe", druh: "expense", castka: 599 });
  assert.equal(out.data.popis, "Adobe");
  assert.equal(out.data.typ, "expense");
  /* top-level popis nesmi existovat jako duplikata - canonical je data envelope */
  assert.equal(out.popis, undefined, "popis unikl na top-level mimo envelope");
});

test("schema invariant: invoiceFields mena/dph v data envelope", () => {
  const out = invoiceFields({ cislo: "2026/001", klient: "c1", castka: 10000, mena: "EUR" });
  assert.ok(out.data, "invoice nema data envelope");
  /* mena muze byt top-level legacy nebo data - ale data.mena je canonical */
  assert.ok(
    out.data.mena !== undefined || out.mena !== undefined,
    "mena se ztratila uplne"
  );
});

test("schema invariant: clientFields data envelope pro custom pole", () => {
  const out = clientFields({ jmeno: "Firma", email: "a@b.cz", paymentTermDays: 30 });
  assert.ok(out.data, "client nema data envelope");
  assert.equal(out.jmeno, "Firma");
});


test("schema invariant lint: data funkce ctouci cena/popis/typ maji envelope fallback", () => {
  /* Staticky lint: kazdy grep zasah "data.X" nebo prime cteni klicoveho pole
     v business funkcich musi uvazovat obe vrstvy. Kontrola znamych kritickych
     funkci - finalInvoiceStatus, detectRecurringExpenses, jobEffectiveRate. */
  const finance = readFileSync(new URL("./finance.js", import.meta.url), "utf8");
  /* finalInvoiceStatus musi cist cena z obou vrstev (bug z prosince 2026) */
  const fis = finance.slice(finance.indexOf("export function finalInvoiceStatus"));
  const fisBody = fis.slice(0, fis.indexOf("\nexport ", 10) > 0 ? fis.indexOf("\nexport ", 10) : 1500);
  assert.ok(
    fisBody.includes("job.cena") && fisBody.includes("data.cena"),
    "finalInvoiceStatus ztratil dual-layer cteni ceny"
  );
});
