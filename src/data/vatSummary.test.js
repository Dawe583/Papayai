/* D110: testy pro vatSummary - kvartalni DPH souhrn pro platce DPH. */
import test from "node:test";
import assert from "node:assert/strict";
import { vatQuarterlySummary, vatQuarterBounds } from "./vatSummary.js";

test("zakladni vypocet 21%: castka 12100 -> zaklad 10000, dph 2100", () => {
  const payments = [
    { id: "1", druh: "income", castka: 12100, zaplaceno: "2026-02-10", data: { typ: "income" } },
  ];
  const out = vatQuarterlySummary(payments, 2026, 1);
  assert.equal(out.zaklad, 10000);
  assert.equal(out.dph, 2100);
  assert.equal(out.paymentCount, 1);
  assert.equal(out.byRate.length, 1);
  assert.equal(out.byRate[0].sazba, 21);
  assert.equal(out.byRate[0].zaklad, 10000);
  assert.equal(out.byRate[0].dph, 2100);
});

test("byRate rozpad pro vice sazeb serazeny desc", () => {
  const payments = [
    { id: "1", druh: "income", castka: 12100, zaplaceno: "2026-01-15", sazba: 21 },
    { id: "2", druh: "income", castka: 11200, zaplaceno: "2026-01-16", sazba: 12 },
    { id: "3", druh: "income", castka: 5000, zaplaceno: "2026-01-17", sazba: 0 },
  ];
  const out = vatQuarterlySummary(payments, 2026, 1);
  assert.equal(out.byRate.length, 3);
  assert.equal(out.byRate[0].sazba, 21);
  assert.equal(out.byRate[1].sazba, 12);
  assert.equal(out.byRate[2].sazba, 0);
  /* 12%: zaklad = 11200/1.12 = 10000, dph 1200 */
  assert.equal(out.byRate[1].zaklad, 10000);
  assert.equal(out.byRate[1].dph, 1200);
  /* sazba 0 = bez DPH: zaklad = cela castka, dph 0 */
  assert.equal(out.byRate[2].zaklad, 5000);
  assert.equal(out.byRate[2].dph, 0);
  assert.equal(out.paymentCount, 3);
  assert.equal(out.zaklad, 10000 + 10000 + 5000);
  assert.equal(out.dph, 2100 + 1200);
});

test("kvartal boundaries Q1 = 01-01 az 03-31", () => {
  assert.deepEqual(vatQuarterBounds(2026, 1), { from: "2026-01-01", to: "2026-03-31" });
  assert.deepEqual(vatQuarterBounds(2026, 2), { from: "2026-04-01", to: "2026-06-30" });
  assert.deepEqual(vatQuarterBounds(2026, 3), { from: "2026-07-01", to: "2026-09-30" });
  assert.deepEqual(vatQuarterBounds(2026, 4), { from: "2026-10-01", to: "2026-12-31" });
  /* prestupny rok - unor 29 dni, Q1 konci stale 03-31 */
  assert.deepEqual(vatQuarterBounds(2024, 1), { from: "2024-01-01", to: "2024-03-31" });
});

test("platby mimo kvartal se ignoruji", () => {
  const payments = [
    { id: "1", druh: "income", castka: 12100, zaplaceno: "2026-03-31", sazba: 21 },
    { id: "2", druh: "income", castka: 12100, zaplaceno: "2026-04-01", sazba: 21 },
    { id: "3", druh: "income", castka: 12100, zaplaceno: "2025-12-31", sazba: 21 },
  ];
  const out = vatQuarterlySummary(payments, 2026, 1);
  assert.equal(out.paymentCount, 1);
  assert.equal(out.dph, 2100);
});

test("expense platby se ignoruji", () => {
  const payments = [
    { id: "1", druh: "expense", castka: -12100, zaplaceno: "2026-02-10", sazba: 21, data: { typ: "expense" } },
    { id: "2", druh: "income", castka: 12100, zaplaceno: "2026-02-10", sazba: 21 },
  ];
  const out = vatQuarterlySummary(payments, 2026, 1);
  assert.equal(out.paymentCount, 1);
  assert.equal(out.zaklad, 10000);
});

test("null kurz FX platby se preskoci", () => {
  const payments = [
    { id: "1", druh: "income", castka: 100, zaplaceno: "2026-02-10", sazba: 21, data: { typ: "income", mena: "EUR" } },
    { id: "2", druh: "income", castka: 100, zaplaceno: "2026-02-10", sazba: 21, data: { typ: "income", mena: "EUR", kurzCzk: 25 } },
  ];
  const out = vatQuarterlySummary(payments, 2026, 1);
  /* jen druha platba: 100 EUR * 25 = 2500 CZK vcetne DPH */
  assert.equal(out.paymentCount, 1);
  const expectedZaklad = Math.round((2500 / 1.21) * 100) / 100;
  assert.equal(out.zaklad, expectedZaklad);
  assert.equal(out.dph, Math.round((2500 - expectedZaklad) * 100) / 100);
});

test("sazba z data.dphSazba ma prednost, chybejici sazba = default 21", () => {
  const payments = [
    { id: "1", druh: "income", castka: 11200, zaplaceno: "2026-02-10", sazba: 21, data: { typ: "income", dphSazba: 12 } },
  ];
  const out = vatQuarterlySummary(payments, 2026, 1);
  assert.equal(out.byRate[0].sazba, 12);
});

test("prazdny vstup vraci nulovy souhrn", () => {
  const out = vatQuarterlySummary([], 2026, 1);
  assert.equal(out.zaklad, 0);
  assert.equal(out.dph, 0);
  assert.equal(out.paymentCount, 0);
  assert.deepEqual(out.byRate, []);
});

/* D-w10: hlidani obratu k 2M limitu povinne registrace DPH. */
import { vatRegistrationWatch } from "./vatSummary.js";

function mesicniPlatby(zacatekIso, mesicu, castka) {
  /* pomocnik: castka zaplacena vzdy 10. den mesice, od zacatku, N mesicu */
  const out = [];
  const [y, m] = zacatekIso.split("-").map(Number);
  for (let i = 0; i < mesicu; i++) {
    const d = new Date(Date.UTC(y, m - 1 + i, 10));
    out.push({ id: "p" + i, druh: "income", castka, zaplaceno: d.toISOString().slice(0, 10), data: { typ: "income" } });
  }
  return out;
}

test("ok status pod 80% limitu", () => {
  /* 12 mesicu po 100k = 1.2M = 60% */
  const payments = mesicniPlatby("2025-12-01", 12, 100000);
  const out = vatRegistrationWatch(payments, { today: "2026-12-02" });
  assert.equal(out.rollingTurnover, 1200000);
  assert.equal(out.status, "ok");
  assert.equal(out.percentUsed, 60);
  assert.equal(out.limitCzk, 2000000);
});

test("warning status nad 80% limitu", () => {
  /* 12 mesicu po 140k = 1.68M = 84% */
  const payments = mesicniPlatby("2025-12-01", 12, 140000);
  const out = vatRegistrationWatch(payments, { today: "2026-12-02" });
  assert.equal(out.status, "warning");
  assert.equal(out.percentUsed, 84);
});

test("exceeded status nad 100% limitu", () => {
  /* 12 mesicu po 180k = 2.16M */
  const payments = mesicniPlatby("2025-12-01", 12, 180000);
  const out = vatRegistrationWatch(payments, { today: "2026-12-02" });
  assert.equal(out.status, "exceeded");
  assert.equal(out.monthsToLimit, null);
});

test("monthsToLimit odhad mesicu do limitu pri aktualnim tempu", () => {
  /* rolling 1.2M, avg 100k/mesic -> (2M-1.2M)/100k = 8 mesicu */
  const payments = mesicniPlatby("2025-12-01", 12, 100000);
  const out = vatRegistrationWatch(payments, { today: "2026-12-02" });
  assert.equal(out.monthlyAvg, 100000);
  assert.equal(out.monthsToLimit, 8);
});

test("rolling window: platba pred 13 mesici se nepocita", () => {
  const payments = [
    { id: "old", druh: "income", castka: 900000, zaplaceno: "2025-11-15", data: { typ: "income" } },
    ...mesicniPlatby("2025-12-01", 12, 100000),
  ];
  const out = vatRegistrationWatch(payments, { today: "2026-12-02" });
  /* 2025-11-15 je pred 2025-12-02 minus 12 mesicu -> mimo okno */
  assert.equal(out.rollingTurnover, 1200000);
});

test("expense platby a null kurz se ignoruji, prazdny vstup ok", () => {
  const out = vatRegistrationWatch([], { today: "2026-12-02" });
  assert.equal(out.rollingTurnover, 0);
  assert.equal(out.status, "ok");
  assert.equal(out.monthsToLimit, null);
});

/* Vlna 21: projekce prekroceni 2M limitu DPH pri soucasnem tempu. */
import { vatThresholdProjection } from "./vatSummary.js";

test("DPH i projekce odlisuji vydaje z banky od prijmu s dolozenou castkou", () => {
  const today = "2026-03-12";
  const payments = [
    { zaplaceno: today, castka: 100, druh: "vydaj", data: { typ: "in" } },
    { zaplaceno: today, castka: 900, data: { typ: "out" } },
    { zaplaceno: today, castka: -50 },
    { zaplaceno: today, castka: -5, direction: "credit", data: { mena: "EUR", castkaCzk: 121 } },
    { zaplaceno: today, castka: 200, data: { mena: "USD" } },
  ];
  const quarter = vatQuarterlySummary(payments, 2026, 1);
  assert.equal(quarter.paymentCount, 1);
  assert.equal(quarter.zaklad, 100);
  assert.equal(quarter.dph, 21);
  assert.equal(vatRegistrationWatch(payments, { today }).rollingTurnover, 121);
  assert.equal(vatThresholdProjection([], payments, { today }).rollingObrat12m, 121);
});

test("projekce watch: 8 mesicu pri 100k/mesic tempe", () => {
  const payments = mesicniPlatby("2025-12-01", 12, 100000);
  const out = vatThresholdProjection([], payments, { today: "2026-12-02" });
  assert.equal(out.rollingObrat12m, 1200000);
  assert.equal(out.monthlyRate, 100000);
  assert.equal(out.remaining, 800000);
  assert.equal(out.monthsToThreshold, 8);
  assert.equal(out.projectedDate, "2027-08");
  assert.equal(out.status, "watch");
  assert.equal(out.utilizationPct, 60);
});

test("projekce exceeded: rolling nad 2M", () => {
  const payments = mesicniPlatby("2025-12-01", 12, 200000);
  const out = vatThresholdProjection([], payments, { today: "2026-12-02" });
  assert.equal(out.rollingObrat12m, 2400000);
  assert.equal(out.status, "exceeded");
  assert.equal(out.monthsToThreshold, 0);
  assert.equal(out.remaining, 0);
});

test("projekce critical: zrychlene tempo posledni 3 mesice", () => {
  /* 9 mesicu po 100k + 3 mesice po 200k = rolling 1.5M, rate 200k,
     remaining 500k -> 2.5 mesice -> critical */
  const payments = [
    ...mesicniPlatby("2025-12-01", 9, 100000),
    ...mesicniPlatby("2026-09-01", 3, 200000),
  ];
  const out = vatThresholdProjection([], payments, { today: "2026-12-02" });
  assert.equal(out.rollingObrat12m, 1500000);
  assert.equal(out.monthlyRate, 200000);
  assert.equal(out.monthsToThreshold, 2.5);
  assert.equal(out.status, "critical");
  assert.equal(out.projectedDate, "2027-02");
});

test("projekce safe: pomale tempo, prekroceni za 15 mesicu", () => {
  const payments = mesicniPlatby("2025-12-01", 12, 30000);
  const out = vatThresholdProjection([], payments, { today: "2026-12-02" });
  /* rolling 360k, remaining 1.64M, rate 30k -> 54.6 mesicu */
  assert.equal(out.monthsToThreshold, 54.7);
  assert.equal(out.status, "safe");
});

test("projekce insufficient-data: zadne platby", () => {
  const out = vatThresholdProjection([], [], { today: "2026-12-02" });
  assert.equal(out.status, "insufficient-data");
  assert.equal(out.monthsToThreshold, null);
  assert.equal(out.projectedDate, null);
  assert.equal(out.rollingObrat12m, 0);
});

test("projekce fallback na zaplacene faktury kdyz nejsou income platby", () => {
  const invoices = [
    { id: "f1", castka: 100000, data: { castka: 100000, zaplaceno: "2026-11-05" } },
    { id: "f2", castka: 100000, data: { castka: 100000, zaplaceno: "2026-10-05" } },
    { id: "f3", castka: 100000, data: { castka: 100000, zaplaceno: "2026-09-05" } },
  ];
  const out = vatThresholdProjection(invoices, [], { today: "2026-12-02" });
  assert.equal(out.rollingObrat12m, 300000);
  assert.equal(out.monthlyRate, 100000);
  assert.equal(out.status, "safe");
});

test("projekce fallback na 12m prumer kdyz posledni 3 mesice bez obratu", () => {
  /* 9 mesicu po 150k v minulosti, posledni 3 mesice nic */
  const payments = mesicniPlatby("2025-12-01", 9, 150000);
  const out = vatThresholdProjection([], payments, { today: "2026-12-02" });
  assert.equal(out.rollingObrat12m, 1350000);
  /* rate z 12m prumeru: 1350000/12 = 112500 */
  assert.equal(out.monthlyRate, 112500);
  assert.equal(out.monthsToThreshold, 5.8);
  assert.equal(out.status, "warning");
});

test("projekce expense platby ignoruje", () => {
  const payments = [
    { id: "e1", druh: "expense", castka: -500000, zaplaceno: "2026-11-10", data: { typ: "expense" } },
    ...mesicniPlatby("2025-12-01", 12, 100000),
  ];
  const out = vatThresholdProjection([], payments, { today: "2026-12-02" });
  assert.equal(out.rollingObrat12m, 1200000);
});

test("chybejici today se bere z lokalniho kalendare (watch i projekce)", () => {
  /* Lokalne je 1. 1. 2027, UTC jeste 31. 12. 2026: platba k 1. 1. patri do okna. */
  const RealDate = Date;
  class FakeDate extends RealDate {
    constructor(...args) {
      super(...(args.length ? args : ["2026-12-31T23:30:00.000Z"]));
      this.fakeNow = args.length === 0;
    }
    getFullYear() { return this.fakeNow ? 2027 : super.getFullYear(); }
    getMonth() { return this.fakeNow ? 0 : super.getMonth(); }
    getDate() { return this.fakeNow ? 1 : super.getDate(); }
  }
  globalThis.Date = FakeDate;
  try {
    const payments = [{ id: "p", druh: "income", castka: 100, zaplaceno: "2027-01-01", data: { typ: "income" } }];
    assert.equal(vatRegistrationWatch(payments).rollingTurnover, 100);
    assert.equal(vatThresholdProjection([], payments).rollingObrat12m, 100);
  } finally {
    globalThis.Date = RealDate;
  }
});
