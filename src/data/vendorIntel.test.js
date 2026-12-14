/* Vlna 23 - vendor intelligence testy.
   Spusteni: node --test src/data/vendorIntel.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { vendorSpendAnalysis, normalizeVendorName } from "./vendorIntel.js";

const NOW = "2026-12-02";

function expense(id, castka, popis, datum) {
  return { id, castka, druh: "expense", popis, datum };
}

test("normalizeVendorName: lowercase, trim, collapse whitespace", () => {
  assert.equal(normalizeVendorName("  Adobe   Systems "), "adobe systems");
});

test("normalizeVendorName: strip trailing ciselne tokeny", () => {
  assert.equal(normalizeVendorName("Adobe 12345"), "adobe");
  assert.equal(normalizeVendorName("HOSTING WEDOS faktura 2026-0041"), "hosting wedos faktura");
  assert.equal(normalizeVendorName("Adobe invoice 123"), "adobe invoice");
});

test("normalizeVendorName: strip trailing alfanumericke kody delky 4+", () => {
  assert.equal(normalizeVendorName("Adobe A1B2C3"), "adobe");
  assert.equal(normalizeVendorName("Adobe CREATIVE CLOUD"), "adobe creative cloud");
});

test("normalizeVendorName: prazdny a necitelny vstup", () => {
  assert.equal(normalizeVendorName(""), "");
  assert.equal(normalizeVendorName(null), "");
  assert.equal(normalizeVendorName("12345"), "12345");
});

test("vendorSpendAnalysis: zakladni agregace za 12 mesicu", () => {
  const payments = [
    expense("p1", -1000, "Adobe", "2026-06-01"),
    expense("p2", -500, "Adobe", "2026-09-01"),
    expense("p3", -3000, "Wedos hosting", "2026-11-01"),
  ];
  const out = vendorSpendAnalysis(payments, { now: NOW });
  assert.equal(out.vendorCount, 2);
  assert.equal(out.totalSpend, 4500);
  const adobe = out.vendors.find((v) => v.vendor === "adobe");
  assert.equal(adobe.totalCzk, 1500);
  assert.equal(adobe.paymentCount, 2);
  assert.equal(adobe.monthlyAvg, 125);
  assert.equal(adobe.lastPayment, "2026-09-01");
  // serazeno desc podle totalCzk
  assert.equal(out.vendors[0].vendor, "wedos hosting");
});

test("vendorSpendAnalysis: income a smazane se ignoruji", () => {
  const payments = [
    { id: "i1", castka: 5000, druh: "income", popis: "Adobe", datum: "2026-06-01" },
    { id: "d1", castka: -999, druh: "expense", popis: "Adobe", datum: "2026-06-01", smazano: true },
    expense("p1", -1000, "Adobe", "2026-06-01"),
  ];
  const out = vendorSpendAnalysis(payments, { now: NOW });
  assert.equal(out.vendorCount, 1);
  assert.equal(out.totalSpend, 1000);
});

test("vendorSpendAnalysis: zaporna castka bez druhu je expense", () => {
  const payments = [{ id: "x", castka: -800, popis: "Kancelar", datum: "2026-10-01" }];
  const out = vendorSpendAnalysis(payments, { now: NOW });
  assert.equal(out.totalSpend, 800);
});

test("vendorSpendAnalysis: envelope fallback data.popis a data.castkaCzk", () => {
  const payments = [
    {
      id: "e1",
      druh: "expense",
      datum: "2026-10-01",
      data: { popis: "Adobe", castkaCzk: 1200, castka: 1200 },
      castka: -1200,
    },
  ];
  const out = vendorSpendAnalysis(payments, { now: NOW });
  assert.equal(out.vendors[0].vendor, "adobe");
  assert.equal(out.totalSpend, 1200);
});

test("vendorSpendAnalysis neoznaci nominal cizi meny za koruny", () => {
  const payments = [
    { druh: "expense", datum: "2026-10-01", data: { popis: "Adobe", castka: 20, mena: "EUR", kurzCzk: 25 } },
    { druh: "expense", datum: "2026-10-01", castka: 20, data: { popis: "Adobe", mena: "USD" } },
  ];
  assert.equal(vendorSpendAnalysis(payments, { now: NOW }).totalSpend, 500);
});

test("vendorSpendAnalysis: platby starsi 12 mesicu se nepocitaji do totalu", () => {
  const payments = [
    expense("old", -5000, "Adobe", "2024-06-01"),
    expense("new", -1000, "Adobe", "2026-06-01"),
  ];
  const out = vendorSpendAnalysis(payments, { now: NOW });
  assert.equal(out.totalSpend, 1000);
  assert.equal(out.vendors[0].growthPct, null);
});

test("vendorSpendAnalysis: yearOverYear growth", () => {
  const payments = [
    expense("cur", -2400, "Adobe", "2026-06-01"),
    expense("prev", -1200, "Adobe", "2025-06-01"),
  ];
  const out = vendorSpendAnalysis(payments, { now: NOW });
  const adobe = out.vendors[0];
  assert.equal(adobe.growthPct, 100);
});

test("vendorSpendAnalysis: pokles je zaporny growth", () => {
  const payments = [
    expense("cur", -600, "Adobe", "2026-06-01"),
    expense("prev", -1200, "Adobe", "2025-06-01"),
  ];
  const out = vendorSpendAnalysis(payments, { now: NOW });
  assert.equal(out.vendors[0].growthPct, -50);
});

test("vendorSpendAnalysis: subscription vendor 3+ stejne mesicni platby", () => {
  const payments = [
    expense("s1", -500, "Netflix", "2026-09-05"),
    expense("s2", -500, "Netflix", "2026-10-05"),
    expense("s3", -500, "Netflix", "2026-11-05"),
  ];
  const out = vendorSpendAnalysis(payments, { now: NOW });
  assert.equal(out.vendors[0].isSubscriptionVendor, true);
});

test("vendorSpendAnalysis: tolerance 1% u subscription castek", () => {
  const payments = [
    expense("s1", -500, "SaaS tool", "2026-09-05"),
    expense("s2", -504, "SaaS tool", "2026-10-05"),
    expense("s3", -498, "SaaS tool", "2026-11-05"),
  ];
  const out = vendorSpendAnalysis(payments, { now: NOW });
  assert.equal(out.vendors[0].isSubscriptionVendor, true);
});

test("vendorSpendAnalysis: nahodne castky nejsou subscription", () => {
  const payments = [
    expense("r1", -100, "Obcerstveni", "2026-09-05"),
    expense("r2", -777, "Obcerstveni", "2026-10-05"),
    expense("r3", -250, "Obcerstveni", "2026-11-05"),
  ];
  const out = vendorSpendAnalysis(payments, { now: NOW });
  assert.equal(out.vendors[0].isSubscriptionVendor, false);
});

test("vendorSpendAnalysis: stejne castky v tyennim intervalu nejsou subscription", () => {
  const payments = [
    expense("w1", -500, "Kurier", "2026-09-05"),
    expense("w2", -500, "Kurier", "2026-09-12"),
    expense("w3", -500, "Kurier", "2026-09-19"),
  ];
  const out = vendorSpendAnalysis(payments, { now: NOW });
  assert.equal(out.vendors[0].isSubscriptionVendor, false);
});

test("vendorSpendAnalysis: topVendorShare concentration", () => {
  const payments = [
    expense("a1", -3000, "Adobe", "2026-06-01"),
    expense("w1", -1000, "Wedos", "2026-06-01"),
  ];
  const out = vendorSpendAnalysis(payments, { now: NOW });
  assert.equal(out.topVendorShare, 75);
});

test("vendorSpendAnalysis: prazdny vstup", () => {
  const out = vendorSpendAnalysis([], { now: NOW });
  assert.deepEqual(out, {
    vendors: [],
    totalSpend: 0,
    vendorCount: 0,
    topVendorShare: 0,
  });
  assert.deepEqual(vendorSpendAnalysis(null, { now: NOW }).vendors, []);
});

test("vendorSpendAnalysis: platba bez popisku spadne do other", () => {
  const payments = [expense("x", -100, "", "2026-06-01")];
  const out = vendorSpendAnalysis(payments, { now: NOW });
  assert.equal(out.vendors[0].vendor, "other");
});

test("chybejici now se bere z lokalniho kalendare, ne z UTC", () => {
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
    const out = vendorSpendAnalysis([expense("p", -1000, "Adobe", "2027-01-01")]);
    assert.equal(out.vendorCount, 1, "platba z lokalniho 1. 1. patri do okna");
    assert.equal(out.totalSpend, 1000);
  } finally {
    globalThis.Date = RealDate;
  }
});
