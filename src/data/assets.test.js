import test from "node:test";
import assert from "node:assert/strict";
import {
  validateAsset,
  assetFields,
  depreciationSchedule,
  depreciationForYear,
  doubleDeductionRisk,
  depreciationStatus,
  assetRegisterSummary,
  assetRegisterRows,
  isBelowThreshold,
  ASSET_REGISTER_COLUMNS,
} from "./assets.js";

test("validateAsset: povinne nazev/cena/porizeno/let, typy a rozsahy", () => {
  const errors = validateAsset({});
  assert.ok(errors.nazev && errors.cena && errors.porizeno && errors.let);
  assert.ok(validateAsset({ nazev: "Notebook", cena: "45000", porizeno: "2026-01-15", let: "3" }).nazev === undefined);
  assert.deepEqual(validateAsset({ nazev: "Notebook", cena: "45000", porizeno: "2026-01-15", let: "3" }), {});
  assert.ok(validateAsset({ nazev: "X", cena: "-100", porizeno: "2026-01-15", let: "3" }).cena);
  assert.ok(validateAsset({ nazev: "X", cena: "abc", porizeno: "2026-01-15", let: "3" }).cena);
  assert.ok(validateAsset({ nazev: "X", cena: "1000", porizeno: "15.1.2026", let: "3" }).porizeno);
  assert.ok(validateAsset({ nazev: "X", cena: "1000", porizeno: "2026-01-15", let: "0" }).let);
  assert.ok(validateAsset({ nazev: "X", cena: "1000", porizeno: "2026-01-15", let: "2.5" }).let);
  assert.ok(validateAsset({ nazev: "X", cena: "1000", porizeno: "2026-01-15", let: "51" }).let);
});

test("assetFields: sloupce tabulky majetek, data merge-preservovana", () => {
  const out = assetFields({ nazev: "  MacBook  ", cena: " 60000 ", porizeno: "2026-03-01", let: "3", poznamka: "pracovni" });
  assert.equal(out.nazev, "MacBook");
  assert.equal(out.cena, 60000);
  assert.equal(out.porizeno, "2026-03-01");
  assert.equal(out.let, 3);
  assert.equal(out.data.poznamka, "pracovni");
  /* editace zachova ostatni data klice */
  const existing = { data: { poznamka: "stara", skupina: 1, custom: "x" } };
  const edited = assetFields({ nazev: "MacBook", cena: "60000", porizeno: "2026-03-01", let: "3" }, existing);
  assert.equal(edited.data.poznamka, "stara", "undefined input nemaze poznamku");
  assert.equal(edited.data.custom, "x");
  /* explicitni smazani poznamky */
  const cleared = assetFields({ nazev: "M", cena: "1", porizeno: "2026-01-01", let: "1", poznamka: "" }, existing);
  assert.ok(!("poznamka" in cleared.data));
  /* skupina validni se ulozi, nevalidni se maze */
  const grp = assetFields({ nazev: "M", cena: "1", porizeno: "2026-01-01", let: "3", skupina: "2" }, {});
  assert.equal(grp.data.skupina, 2);
});

test("depreciationSchedule: rovnomerne rozlozeni, posledni rok doboy zbytek", () => {
  const rows = depreciationSchedule({ cena: 100000, porizeno: "2026-01-15", let: 3 });
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map((r) => r.rok), [2026, 2027, 2028]);
  const sum = rows.reduce((s, r) => s + r.odpis, 0);
  assert.equal(Math.round(sum * 100) / 100, 100000, "soucet odpisu je presne cena");
  assert.equal(rows[2].zaklad, 0, "na konci je nulova zustatkova");
  /* zaokrouhlovaci zbytek naleze do posledniho roku - 100/3 neni celociselne */
  const odd = depreciationSchedule({ cena: 100, porizeno: "2026-06-01", let: 3 });
  const oddSum = odd.reduce((s, r) => s + r.odpis, 0);
  assert.equal(Math.round(oddSum * 100) / 100, 100);
});

test("depreciationSchedule: invalidni vstupy vraci prazdne pole", () => {
  assert.deepEqual(depreciationSchedule(null), []);
  assert.deepEqual(depreciationSchedule({ cena: 0, porizeno: "2026-01-01", let: 3 }), []);
  assert.deepEqual(depreciationSchedule({ cena: 1000, porizeno: "", let: 3 }), []);
  assert.deepEqual(depreciationSchedule({ cena: 1000, porizeno: "2026-01-01", let: 0 }), []);
});

test("depreciationStatus: rok porizeni pocita jako rok 1, zustatkova klesa", () => {
  const asset = { cena: 90000, porizeno: "2024-06-01", let: 3, data: {} };
  /* rok 2024 = 1. rok: odepsano 30000 */
  const y1 = depreciationStatus(asset, "2024-11-05");
  assert.equal(y1.odepsano, 30000);
  assert.equal(y1.zustatkova, 60000);
  assert.equal(y1.yearsIn, 1);
  assert.equal(y1.fullyDepreciated, false);
  /* rok 2026 = 3. rok: plne odepsan */
  const y3 = depreciationStatus(asset, "2026-04-01");
  assert.equal(y3.odepsano, 90000);
  assert.equal(y3.zustatkova, 0);
  assert.equal(y3.fullyDepreciated, true);
  assert.equal(y3.rocnikOdpis, 30000, "letosni odpis je treti splatka");
});

test("depreciationStatus: vyrazeny majetek se odpisuje jen do roku vyrazeni", () => {
  const asset = { cena: 90000, porizeno: "2024-01-10", let: 3, data: { vyrazeno: "2025-08-20" } };
  const st = depreciationStatus(asset, "2026-12-01");
  assert.equal(st.odepsano, 60000, "jen 2024+2025, ne 2026");
  assert.equal(st.zustatkova, 30000);
  assert.equal(st.vyrazeno, "2025-08-20");
  /* vyrazeni pred porizenim nedava smysl, ale nezhavaruje */
  const weird = depreciationStatus({ cena: 1000, porizeno: "2026-01-01", let: 1, data: { vyrazeno: "2020-01-01" } }, "2026-01-01");
  assert.ok(Number.isFinite(weird.odepsano));
});

test("assetRegisterSummary: agregace rocni odpis a zustatkova portfolia", () => {
  const assets = [
    { cena: 90000, porizeno: "2025-01-01", let: 3, data: {} },
    { cena: 30000, porizeno: "2024-01-01", let: 3, data: {} },
    { cena: 60000, porizeno: "2020-01-01", let: 3, data: {}, smazano: true },
    { cena: 100000, porizeno: "2023-01-01", let: 5, data: { vyrazeno: "2024-05-01" } },
  ];
  const sum = assetRegisterSummary(assets, "2026-06-01");
  assert.equal(sum.count, 3, "smazany se nepocita");
  assert.equal(sum.vyrazene, 1);
  /* aktivni: 90000/3 -> rok 2026 je 2. rok = 30000; 30000/3 -> 2. rok = 10000. spolu 40000 */
  assert.equal(sum.rocniOdpisLetos, 40000);
  /* zustatkova: 90000-60000=30000 + 30000-30000=0 (2026 je pro nej 3./posledni rok,
     plne odepsan) = 30000, vyrazeny se nepocita */
  assert.equal(sum.zustatkovaCelkem, 30000);
  const empty = assetRegisterSummary([], "2026-01-01");
  assert.equal(empty.count, 0);
  assert.equal(empty.rocniOdpisLetos, 0);
});

test("isBelowThreshold: pod 80k je drobny majetek", () => {
  assert.equal(isBelowThreshold({ cena: 79999 }), true);
  assert.equal(isBelowThreshold({ cena: 80000 }), false);
  assert.equal(isBelowThreshold({ cena: 120000 }), false);
  assert.equal(isBelowThreshold({ cena: 0 }), false);
  assert.equal(isBelowThreshold({}), false);
});

test("assetRegisterRows: CSV export s hlavickovym poradim a stavem", () => {
  const rows = assetRegisterRows([
    { nazev: "NB", cena: 90000, porizeno: "2025-01-01", let: 3, data: {} },
    { nazev: "Auto", cena: 300000, porizeno: "2020-01-01", let: 5, data: {} },
  ], "2026-06-01");
  assert.equal(rows.length, 2);
  assert.equal(rows[0].length, ASSET_REGISTER_COLUMNS.length);
  assert.equal(rows[0][0], "NB");
  assert.equal(rows[0][7], "aktivni");
  assert.equal(rows[1][7], "odepsan", "pet let uz uplynulo - plne odepsan");
});

test("depreciationForYear: suma odpisu za zdanovaci rok, vyrazeni se pocita vcetne sveho roku", () => {
  const assets = [
    { nazev: "A", cena: 90000, porizeno: "2025-01-01", let: 3, data: {} },
    { nazev: "B", cena: 30000, porizeno: "2024-06-01", let: 3, data: { vyrazeno: "2025-09-01" } },
    { nazev: "C", cena: 50000, porizeno: "2020-01-01", let: 3, data: {}, smazano: true },
  ];
  const r2025 = depreciationForYear(assets, 2025);
  /* A: 30000 (rok 1), B: 10000 (vyrazen 2025 - jeste se pocita) = 40000 */
  assert.equal(r2025.total, 40000);
  assert.equal(r2025.items.length, 2);
  const r2026 = depreciationForYear(assets, 2026);
  /* A: 30000, B: vyrazen pred 2026 - uz ne */
  assert.equal(r2026.total, 30000);
  const r2028 = depreciationForYear(assets, 2028);
  /* A skoncila 2027 - nic */
  assert.equal(r2028.total, 0);
});

test("doubleDeductionRisk: zachyti vydajovou platbu odpovidajici cene majetku v roce porizeni", () => {
  const asset = { cena: 65000, porizeno: "2025-03-15", let: 3, data: {} };
  const payments = [
    { id: "p1", castka: 64990, zaplaceno: "2025-03-14", data: { typ: "out" } },
    { id: "p2", castka: 3000, zaplaceno: "2025-03-14", data: { typ: "out" } },
    { id: "p3", castka: 65000, zaplaceno: "2026-01-10", data: { typ: "out" } },
    { id: "p4", castka: 65000, zaplaceno: "2025-03-14", data: { typ: "in" } },
    { id: "p5", castka: 64990, zaplaceno: "2025-03-14", data: { typ: "out" }, smazano: true },
  ];
  const risk = doubleDeductionRisk(asset, payments);
  /* jen p1: p2 moc mala castka, p3 jiny rok, p4 prijem, p5 smazana */
  assert.equal(risk.length, 1);
  assert.equal(risk[0].paymentId, "p1");
  /* bez ceny nebo porizeni zadne riziko */
  assert.equal(doubleDeductionRisk({ cena: 0, porizeno: "2025-01-01" }, payments).length, 0);
});
