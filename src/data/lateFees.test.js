import test from "node:test";
import assert from "node:assert/strict";
import { LATE_PAYMENT_INTEREST, latePaymentInterest, lateFeesSummary } from "./lateFees.js";

/* 100 000 Kc, 30 dni po splatnosti, 12% rocne:
   denni urok = 100000 * 0.12 / 365 = 32.8767 -> za 30 dni 986.30. */
test("latePaymentInterest: 30 dni po splatnosti na 100k = 986.30 Kc uroku", () => {
  const invoice = { id: "i1", cislo: "2026-001", castka: 100000, mena: "CZK", splatnost: "2026-10-01" };
  const res = latePaymentInterest(invoice, { today: "2026-10-31" });
  assert.equal(res.daysLate, 30);
  assert.equal(res.principal, 100000);
  assert.equal(res.interestCzk, 986.3);
  assert.equal(res.annualRatePct, 12);
  assert.equal(res.totalClaim, 100986.3);
});

test("latePaymentInterest: ne-overdue a zaplacene faktury vraci null", () => {
  const future = { castka: 100000, mena: "CZK", splatnost: "2026-12-31" };
  assert.equal(latePaymentInterest(future, { today: "2026-12-02" }), null);
  const dueToday = { castka: 100000, mena: "CZK", splatnost: "2026-12-02" };
  assert.equal(latePaymentInterest(dueToday, { today: "2026-12-02" }), null);
  const paid = { castka: 100000, mena: "CZK", splatnost: "2026-10-01", stav: "paid" };
  assert.equal(latePaymentInterest(paid, { today: "2026-12-02" }), null);
  const zaplaceno = { castka: 100000, mena: "CZK", splatnost: "2026-10-01", zaplaceno: "2026-11-01" };
  assert.equal(latePaymentInterest(zaplaceno, { today: "2026-12-02" }), null);
  assert.equal(latePaymentInterest(null, { today: "2026-12-02" }), null);
});

test("lateFeesSummary: agreguje vice overdue faktur a preskakuje ostatni", () => {
  const invoices = [
    { id: "a", castka: 100000, mena: "CZK", splatnost: "2026-10-01" },
    { id: "b", castka: 50000, mena: "CZK", splatnost: "2026-11-01" },
    { id: "c", castka: 10000, mena: "CZK", splatnost: "2027-01-01" },
    { id: "d", castka: 10000, mena: "CZK", splatnost: "2026-10-01", stav: "paid" },
  ];
  const sum = lateFeesSummary(invoices, { today: "2026-12-02" });
  assert.equal(sum.count, 2);
  assert.equal(sum.rows[0].invoice.id, "a");
  assert.equal(sum.rows[1].invoice.id, "b");
  /* a: 62 dni * 100000 * 0.12/365 = 2038.36; b: 31 dni * 50000 * 0.12/365 = 509.59 */
  assert.equal(sum.rows[0].interestCzk, 2038.36);
  assert.equal(sum.rows[1].interestCzk, 509.59);
  assert.equal(sum.totalInterest, 2547.95);
  assert.equal(sum.totalPrincipal, 150000);
  assert.equal(sum.totalClaim, 152547.95);
});

test("latePaymentInterest: custom annualRatePct a envelope data schema", () => {
  const invoice = { id: "x", castka: 100000, mena: "CZK", data: { splatnost: "2026-11-02" } };
  const res = latePaymentInterest(invoice, { today: "2026-12-02", annualRatePct: 24 });
  assert.equal(res.daysLate, 30);
  /* dvojnasobna sazba -> dvojnasobny urok oproti 986.30 */
  assert.equal(res.interestCzk, 1972.6);
  assert.equal(res.annualRatePct, 24);
  assert.equal(LATE_PAYMENT_INTEREST.annualRatePct, 12);
});
