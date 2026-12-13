/* Testy kurzovych rozdilu - vlna 31 R5#11. */
import test from "node:test";
import assert from "node:assert/strict";
import { fxGainLossRows } from "./fxGainLoss.js";

const invEur = {
  id: "f1",
  cislo: "2026-001",
  castka: 1000,
  mena: "EUR",
  data: { mena: "EUR", kurzCzk: 25, castkaCzk: 25000 },
};

test("plne zaplacena EUR faktura: rozdil mezi zamcenou a skutecne pripsanou castkou", () => {
  const payments = [
    { id: "p1", castka: 25600, mena: "CZK", zaplaceno: "2026-03-15", druh: "income", data: { faktura: "f1" } },
  ];
  const out = fxGainLossRows([invEur], payments, { year: "2026" });
  assert.equal(out.rows.length, 1);
  /* Banka pripisala 25 600 misto zamcenych 25 000 -> kurzovy zisk 600. */
  assert.equal(out.rows[0].rozdil, 600);
  assert.equal(out.rows[0].paidAt, "2026-03-15");
  assert.equal(out.totals.gainCzk, 600);
  assert.equal(out.totals.lossCzk, 0);
  assert.equal(out.totals.netCzk, 600);
});

test("vratka snizi uhrazeny nominal i realizovany kurzovy rozdil", () => {
  const incoming = { castka: 1000, data: { faktura: "f1", mena: "EUR", castkaCzk: 25100 } };
  const refund = { castka: 100, druh: "vydaj", data: { faktura: "f1", mena: "EUR", castkaCzk: -2510 } };
  assert.deepEqual(fxGainLossRows([invEur], [incoming, refund]).rows, []);
  const balance = { castka: 2500, data: { faktura: "f1" } };
  assert.equal(fxGainLossRows([invEur], [incoming, refund, balance]).totals.netCzk, 90);
});

test("kurzova ztrata: plne nominalni pokryti v EUR s horsim kurzem", () => {
  /* Klient zaplati presne 1000 EUR, ale banka pripise v kurzu 24.3 misto
     zamcenych 25 - kurzova ztrata 700 CZK. */
  const payments = [
    { id: "p1", castka: 1000, zaplaceno: "2026-03-15", druh: "income", data: { faktura: "f1", mena: "EUR", kurzCzk: 24.3, castkaCzk: 24300 } },
  ];
  const out = fxGainLossRows([invEur], payments, { year: "2026" });
  assert.equal(out.rows.length, 1);
  assert.equal(out.rows[0].rozdil, -700);
  assert.equal(out.totals.lossCzk, 700);
  assert.equal(out.totals.netCzk, -700);
});

test("korunovy nedoplatek neni kurzova ztrata - nerealizovane, preskoci se", () => {
  /* Pripsano 24 300 CZK proti zamcenym 25 000 bez dalsi platby = nedoplatek,
     nominal faktury neni pokryt (24 300/25 = 972 EUR < 1000 EUR). */
  const payments = [
    { id: "p1", castka: 24300, mena: "CZK", zaplaceno: "2026-03-15", druh: "income", data: { faktura: "f1" } },
  ];
  const out = fxGainLossRows([invEur], payments, { year: "2026" });
  assert.equal(out.rows.length, 0);
});

test("castecne zaplacena faktura se preskoci - rozdil jeste neni realizovany", () => {
  const payments = [
    { id: "p1", castka: 10000, mena: "CZK", zaplaceno: "2026-03-15", druh: "income", data: { faktura: "f1" } },
  ];
  const out = fxGainLossRows([invEur], payments, { year: "2026" });
  assert.equal(out.rows.length, 0);
});

test("CZK faktura kurzovy rozdil negeneruje", () => {
  const inv = { id: "f2", cislo: "2026-002", castka: 5000, data: { mena: "CZK" } };
  const payments = [{ id: "p1", castka: 5000, zaplaceno: "2026-03-15", data: { faktura: "f2" } }];
  const out = fxGainLossRows([inv], payments, { year: "2026" });
  assert.equal(out.rows.length, 0);
});

test("platba bez dolozene konverze znehodnoti radek - preskoci se", () => {
  /* Platba v EUR bez kurzCzk - amountInCzk vrati null. */
  const payments = [
    { id: "p1", castka: 1000, data: { faktura: "f1", mena: "EUR" }, zaplaceno: "2026-03-15" },
  ];
  const out = fxGainLossRows([invEur], payments, { year: "2026" });
  assert.equal(out.rows.length, 0);
});

test("vicenasobne platby se sectou, datum realizace je posledni platba", () => {
  const payments = [
    { id: "p1", castka: 13000, mena: "CZK", zaplaceno: "2026-03-10", data: { faktura: "f1" } },
    { id: "p2", castka: 13000, mena: "CZK", zaplaceno: "2026-04-20", data: { faktura: "f1" } },
  ];
  const out = fxGainLossRows([invEur], payments, { year: "2026" });
  assert.equal(out.rows.length, 1);
  assert.equal(out.rows[0].paidCzk, 26000);
  assert.equal(out.rows[0].rozdil, 1000);
  assert.equal(out.rows[0].paidAt, "2026-04-20");
  assert.equal(out.rows[0].paymentsCount, 2);
});

test("rocni filtr: realizace v jinem roce se vyradi", () => {
  const payments = [
    { id: "p1", castka: 25000, mena: "CZK", zaplaceno: "2025-12-20", data: { faktura: "f1" } },
  ];
  const out = fxGainLossRows([invEur], payments, { year: "2026" });
  assert.equal(out.rows.length, 0);
});

test("nulovy rozdil (kurz se nezmenil) radek vykaze s nulou", () => {
  const payments = [
    { id: "p1", castka: 25000, mena: "CZK", zaplaceno: "2026-03-15", data: { faktura: "f1" } },
  ];
  const out = fxGainLossRows([invEur], payments, { year: "2026" });
  assert.equal(out.rows.length, 1);
  assert.equal(out.rows[0].rozdil, 0);
  assert.equal(out.totals.netCzk, 0);
});
