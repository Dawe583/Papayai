import test from "node:test";
import assert from "node:assert/strict";
import { clientPaymentPattern, predictedPaymentDate } from "./paymentPrediction.js";

function paidInvoice(due, paid, extra = {}) {
  return {
    stav: "paid",
    splatnost: due,
    zaplaceno: paid,
    castka: 10000,
    klient: "c1",
    ...extra,
  };
}

test("klient platici vzdy 10 dni po splatnosti ma avgDaysLate 10", () => {
  const invoices = [
    paidInvoice("2026-01-10", "2026-01-20", { vystaveno: "2026-01-01" }),
    paidInvoice("2026-02-10", "2026-02-20", { vystaveno: "2026-02-01" }),
    paidInvoice("2026-03-10", "2026-03-20", { vystaveno: "2026-03-01" }),
  ];
  const pattern = clientPaymentPattern(invoices, "c1");
  assert.equal(pattern.avgDaysLate, 10);
  assert.equal(pattern.medianDaysLate, 10);
  assert.equal(pattern.sampleSize, 3);
});

test("trend detekce: worsening kdyz novejsi polovina plati pozdeji", () => {
  const invoices = [
    paidInvoice("2025-01-01", "2025-01-02", { vystaveno: "2024-12-01" }),
    paidInvoice("2025-02-01", "2025-02-02", { vystaveno: "2025-01-05" }),
    paidInvoice("2025-03-01", "2025-03-21", { vystaveno: "2025-02-05" }),
    paidInvoice("2025-04-01", "2025-04-21", { vystaveno: "2025-03-05" }),
  ];
  const pattern = clientPaymentPattern(invoices, "c1");
  assert.equal(pattern.trend, "worsening");

  const improving = [
    paidInvoice("2025-01-01", "2025-01-25", { vystaveno: "2024-12-01" }),
    paidInvoice("2025-02-01", "2025-02-25", { vystaveno: "2025-01-05" }),
    paidInvoice("2025-03-01", "2025-03-01", { vystaveno: "2025-02-05" }),
    paidInvoice("2025-04-01", "2025-04-01", { vystaveno: "2025-03-05" }),
  ];
  const back = clientPaymentPattern(improving, "c1");
  assert.equal(back.trend, "improving");

  const stableRows = [
    paidInvoice("2025-01-01", "2025-01-05", { vystaveno: "2024-12-01" }),
    paidInvoice("2025-02-01", "2025-02-05", { vystaveno: "2025-01-05" }),
    paidInvoice("2025-03-01", "2025-03-06", { vystaveno: "2025-02-05" }),
    paidInvoice("2025-04-01", "2025-04-04", { vystaveno: "2025-03-05" }),
  ];
  assert.equal(clientPaymentPattern(stableRows, "c1").trend, "stable");
});

test("confidence levels dle sampleSize", () => {
  const one = clientPaymentPattern([paidInvoice("2025-01-01", "2025-01-05")], "c1");
  assert.equal(one.confidence, "low");
  assert.equal(one.sampleSize, 1);

  const three = clientPaymentPattern(
    [
      paidInvoice("2025-01-01", "2025-01-05"),
      paidInvoice("2025-02-01", "2025-02-05"),
      paidInvoice("2025-03-01", "2025-03-05"),
    ],
    "c1"
  );
  assert.equal(three.confidence, "medium");

  const six = clientPaymentPattern(
    Array.from({ length: 6 }, (_, i) =>
      paidInvoice(`2025-0${i + 1}-01`, `2025-0${i + 1}-05`)
    ),
    "c1"
  );
  assert.equal(six.confidence, "high");

  assert.equal(clientPaymentPattern([], "c1"), null);
});

test("predictedPaymentDate aplikuje avgDaysLate offset na splatnost", () => {
  const pattern = { avgDaysLate: 10, confidence: "high" };
  const invoice = { splatnost: "2026-03-01" };
  assert.equal(predictedPaymentDate(invoice, pattern), "2026-03-11");

  const early = { avgDaysLate: -5, confidence: "medium" };
  assert.equal(predictedPaymentDate(invoice, early), "2026-02-24");

  assert.equal(predictedPaymentDate(invoice, null), "2026-03-01");
  assert.equal(
    predictedPaymentDate(invoice, { avgDaysLate: 10, confidence: "low" }),
    "2026-03-01"
  );
  assert.equal(predictedPaymentDate({}, pattern), null);
});

test("jmenovity klient ignoruje nezarazene faktury", () => {
  const invoices = [
    paidInvoice("2026-01-10", "2026-01-20", { vystaveno: "2026-01-01", klient: "c1" }),
    paidInvoice("2026-02-10", "2026-02-20", { vystaveno: "2026-02-01", klient: "c1" }),
    /* Nezarazene faktury s jinou disciplinou: nesmi zvednout confidence
       ani posunout prumer klienta c1. */
    paidInvoice("2026-03-10", "2026-03-30", { vystaveno: "2026-03-01", klient: null }),
    paidInvoice("2026-04-10", "2026-04-30", { vystaveno: "2026-04-01", klient: null }),
    paidInvoice("2026-05-10", "2026-05-30", { vystaveno: "2026-05-01", klient: null }),
  ];
  const pattern = clientPaymentPattern(invoices, "c1");
  assert.equal(pattern.sampleSize, 2);
  assert.equal(pattern.avgDaysLate, 10);
  assert.equal(pattern.confidence, "low");
});
