import test from "node:test";
import assert from "node:assert/strict";
import { mileageClaim, mileageEntries, mileageLogSummary, mileageLogRows, paymentFromMileage } from "./mileage.js";

test("mileageClaim: 100 km osobnim autem bez data = nejnovejsi vyhlaskova sazba", () => {
  const claim = mileageClaim(100, "car_personal");
  assert.equal(claim.km, 100);
  assert.equal(claim.rate, 5.9, "bez data se pouzije sazba nejnovejsiho znameho roku");
  assert.equal(claim.amountCzk, 590);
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
  assert.equal(out.totalAmountCzk, 1357, "590 + 295 + 472 sazbou 5.9 pro rok 2026");
  assert.equal(out.byMonth.length, 2);
  assert.deepEqual(out.byMonth[0], { month: "2026-01", km: 150, amountCzk: 885, count: 2 });
  assert.deepEqual(out.byMonth[1], { month: "2026-02", km: 80, amountCzk: 472, count: 1 });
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
  assert.equal(draft.castka, "590");
  assert.equal(draft.zaplaceno, "2026-03-01");
  assert.equal(draft.popis, "Mileage: Praha-Brno (100 km)");
  assert.equal(draft.kategorie, "travel");
  assert.equal(draft.mileage.km, 100);
  assert.equal(draft.mileage.rate, 5.9);
});

test("invalid km: nula, zaporne a NaN vraci null", () => {
  assert.equal(mileageClaim(0, "car_personal"), null);
  assert.equal(mileageClaim(-50, "car_personal"), null);
  assert.equal(mileageClaim("abc", "car_personal"), null);
  assert.equal(paymentFromMileage({ date: "2026-01-01", km: 0, from: "a", to: "b" }), null);
  assert.equal(paymentFromMileage(null), null);
});

test("mileageLogRows: chronologicke radky knihy jizd s hlavickovymi udaji par. 24", async () => {
  const { mileageLogRows, MILEAGE_LOG_COLUMNS } = await import("./mileage.js");
  const payments = [
    {
      id: "p2",
      zaplaceno: "2026-02-05",
      data: { mileage: { km: 80, rate: 5.6, vehicleType: "car_personal", from: "Praha", to: "Plzen", purpose: "klient C" } },
    },
    {
      id: "p1",
      zaplaceno: "2026-01-10",
      data: { mileage: { km: 100, rate: 5.6, vehicleType: "car_personal", from: "Praha", to: "Brno", purpose: "klient A" } },
    },
    { id: "p3", zaplaceno: "2026-01-15", data: {} }, // bez mileage bucketu - mimo knihu jizd
    { id: "p4", zaplaceno: "2026-01-20", data: { mileage: { km: 0, from: "x", to: "y" } } }, // nevalidni km
  ];
  const rows = mileageLogRows(mileageEntries(payments));
  assert.equal(rows.length, 2, "jen validni mileage jizdy");
  assert.equal(rows[0].date, "2026-01-10", "chronologicke razeni");
  assert.equal(rows[0].from, "Praha");
  assert.equal(rows[0].to, "Brno");
  assert.equal(rows[0].purpose, "klient A");
  assert.equal(rows[0].km, 100);
  assert.equal(rows[0].vehicle, "car_personal");
  assert.equal(rows[0].rateCzkPerKm, 5.6);
  assert.equal(rows[0].amountCzk, 560);
  assert.equal(rows[1].date, "2026-02-05");
  assert.ok(MILEAGE_LOG_COLUMNS.some((c) => c.key === "purpose"), "ucel jizdy v exportu");
});

test("mileageLogRows: smazane platby a chybejici sazba fallback na vyhlaskovou", async () => {
  const { mileageLogRows } = await import("./mileage.js");
  const rows = mileageLogRows(mileageEntries([
    { id: "p1", zaplaceno: "2026-01-10", smazano: true, data: { mileage: { km: 100, from: "a", to: "b" } } },
    { id: "p2", zaplaceno: "2026-01-11", data: { mileage: { km: 10, vehicleType: "motorcycle", from: "a", to: "b" } } },
  ]));
  assert.equal(rows.length, 1, "smazana platba se do knihy jizd nedostane");
  assert.equal(rows[0].rateCzkPerKm, 1.6, "bez ulozene sazby se pouzije vyhlaskova sazba roku jizdy (2026: 1.6 moto)");
  assert.equal(rows[0].amountCzk, 16);
});

test("mileageEntries: sdilena extrakce sedi na mileageLogSummary vstup", async () => {
  const { mileageEntries, mileageLogSummary } = await import("./mileage.js");
  const payments = [
    { id: "p1", zaplaceno: "2026-01-10", data: { mileage: { km: 100, rate: 5.6, vehicleType: "car_personal", from: "Praha", to: "Brno" } } },
  ];
  const entries = mileageEntries(payments);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].date, "2026-01-10");
  const summary = mileageLogSummary(entries);
  assert.equal(summary.count, 1);
  assert.equal(summary.totalKm, 100);
});

test("mileageClaim: sazba podle roku jizdy (vyhlasky 2024/2025/2026)", () => {
  /* e-Sbirka: 2024 = 5.60 (398/2023), 2025 = 5.80 (475/2024), 2026 = 5.90 (573/2025) */
  assert.equal(mileageClaim(100, "car_personal", "2024-06-15").rate, 5.6);
  assert.equal(mileageClaim(100, "car_personal", "2025-12-20").rate, 5.8);
  assert.equal(mileageClaim(100, "car_personal", "2026-01-05").rate, 5.9);
  assert.equal(mileageClaim(100, "car_personal", "2026-01-05").amountCzk, 590);
  assert.equal(mileageClaim(100, "motorcycle", "2025-03-01").rate, 1.6);
  assert.equal(mileageClaim(100, "motorcycle", "2024-03-01").rate, 1.5);
});

test("mileageClaim: rok mimo tabulku se primkne k nejblizsi hranici", () => {
  assert.equal(mileageClaim(100, "car_personal", "2020-01-01").rate, 5.6, "2020 -> nejstarsi znama 2024");
  assert.equal(mileageClaim(100, "car_personal", "2029-01-01").rate, 5.9, "2029 -> nejnovejsi znama 2026");
});

test("mileageLogSummary: ulozena historicka sazba ma prednost pred aktualni", () => {
  /* Audit 2026-12: summary prepisovalo zauctovane castky aktualni sazbou -
     rozpor 550 vs 560 Kc vuci CSV exportu i penezni evidenci. */
  const entries = [
    { date: "2025-11-10", km: 100, vehicleType: "car_personal", rate: 5.5, from: "A", to: "B" },
  ];
  const s = mileageLogSummary(entries);
  assert.equal(s.totalAmountCzk, 550, "stored rate 5.5, ne aktualni vyhlaskova");
  /* bez ulozene sazby se pouzije sazba roku jizdy */
  const s2 = mileageLogSummary([{ date: "2025-11-10", km: 100, vehicleType: "car_personal" }]);
  assert.equal(s2.totalAmountCzk, 580);
});

test("mileageLogRows: vehicle label (SPZ) ma prednost pred internim typem", () => {
  const payments = [{
    castka: "-550", druh: "expense", zaplaceno: "2025-11-10",
    data: { mileage: { km: 100, rate: 5.5, vehicleType: "car_personal", vehicle: "1AB 2345", from: "Praha", to: "Brno", purpose: "klient" } },
  }];
  const rows = mileageLogRows(mileageEntries(payments));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].vehicle, "1AB 2345", "SPZ pro prokazatelnou evidenci par. 24 ZDP");
  assert.equal(rows[0].amountCzk, 550);
});

test("mileageClaim: zaokrouhleni halerovych zbytku", () => {
  const claim = mileageClaim(3, "car_personal", "2026-01-01");
  assert.equal(claim.amountCzk, 17.7, "3 km x 5.9 = 17.7 bez float artefaktu");
});

test("validniKm pres claim: carkove desetinne vstupy", () => {
  const claim = mileageClaim("12,5", "car_personal", "2026-01-01");
  assert.equal(claim.km, 12.5);
});
