import test from "node:test";
import assert from "node:assert/strict";
import { mileageClaim, mileageLogSummary, paymentFromMileage } from "./mileage.js";

test("mileageClaim: 100 km osobnim autem = 560 Kc pri sazbe 5.60", () => {
  const claim = mileageClaim(100, "car_personal");
  assert.equal(claim.km, 100);
  assert.equal(claim.rate, 5.6);
  assert.equal(claim.amountCzk, 560);
  assert.equal(claim.vehicleType, "car_personal");
});

test("mileageLogSummary agreguje jizdy per mesic a celkem", () => {
  const entries = [
    { date: "2026-01-10", km: 100, from: "Praha", to: "Brno", purpose: "klient A", vehicleType: "car_personal" },
    { date: "2026-01-20", km: 50, from: "Praha", to: "Kolin", purpose: "klient B", vehicleType: "car_personal" },
    { date: "2026-02-05", km: 80, from: "Praha", to: "Plzen", purpose: "klient C", vehicleType: "car_personal" },
    { date: "2026-02-07", km: 0, from: "x", to: "y", purpose: "nevalidni", vehicleType: "car_personal" },
  ];
  const out = mileageLogSummary(entries);
  assert.equal(out.count, 3);
  assert.equal(out.totalKm, 230);
  assert.equal(out.totalAmountCzk, 1288);
  assert.equal(out.byMonth.length, 2);
  assert.deepEqual(out.byMonth[0], { month: "2026-01", km: 150, amountCzk: 840, count: 2 });
  assert.deepEqual(out.byMonth[1], { month: "2026-02", km: 80, amountCzk: 448, count: 1 });
});

test("paymentFromMileage: payment draft jako vydaj s popisem trasy", () => {
  const draft = paymentFromMileage({
    date: "2026-03-01",
    km: 100,
    from: "Praha",
    to: "Brno",
    purpose: "schuzka",
    vehicleType: "car_personal",
  });
  assert.equal(draft.druh, "expense");
  assert.equal(draft.castka, "560");
  assert.equal(draft.zaplaceno, "2026-03-01");
  assert.equal(draft.popis, "Mileage: Praha-Brno (100 km)");
  assert.equal(draft.kategorie, "travel");
  assert.equal(draft.mileage.km, 100);
  assert.equal(draft.mileage.rate, 5.6);
});

test("invalid km: nula, zaporne a NaN vraci null", () => {
  assert.equal(mileageClaim(0, "car_personal"), null);
  assert.equal(mileageClaim(-50, "car_personal"), null);
  assert.equal(mileageClaim("abc", "car_personal"), null);
  assert.equal(paymentFromMileage({ date: "2026-01-01", km: 0, from: "a", to: "b" }), null);
  assert.equal(paymentFromMileage(null), null);
});
