import test from "node:test";
import assert from "node:assert/strict";
import { deductibleAnnualReport } from "./deductibleReport.js";

function exp(over) {
  return { typ: "expense", castka: 1000, zaplaceno: "2026-03-10", ...over };
}

test("empty input returns zeroed report", () => {
  const r = deductibleAnnualReport([], { year: 2026 });
  assert.equal(r.year, 2026);
  assert.equal(r.totalGross, 0);
  assert.equal(r.totalDeductible, 0);
  assert.equal(r.totalNonDeductible, 0);
  assert.equal(r.effectiveDeductiblePct, null);
  assert.deepEqual(r.byMonth, []);
  assert.deepEqual(r.byCategory, []);
  assert.deepEqual(r.topNonDeductible, []);
});

test("filters expenses of given year, ignores income and other years", () => {
  const payments = [
    exp({ castka: 1000, zaplaceno: "2026-01-05" }),
    exp({ castka: 2000, zaplaceno: "2025-12-31" }),
    { typ: "income", castka: 5000, zaplaceno: "2026-02-01" },
    exp({ castka: 500, zaplaceno: "2026-06-20", smazano: true }),
  ];
  const r = deductibleAnnualReport(payments, { year: 2026 });
  assert.equal(r.totalGross, 1000);
  assert.equal(r.totalDeductible, 1000);
});

test("category buckets apply DEDUCTIBILITY_RULES ratios", () => {
  const payments = [
    exp({ castka: 1000, kategorie: "software" }),
    exp({ castka: 1000, kategorie: "meals" }),
    exp({ castka: 1000, kategorie: "personal" }),
    exp({ castka: 1000, kategorie: "unknowncat" }),
  ];
  const r = deductibleAnnualReport(payments, { year: 2026 });
  assert.equal(r.totalGross, 4000);
  assert.equal(r.totalDeductible, 2500);
  assert.equal(r.totalNonDeductible, 1500);
  assert.equal(r.effectiveDeductiblePct, 62.5);
  const byCat = Object.fromEntries(r.byCategory.map((c) => [c.category, c]));
  assert.equal(byCat.software.deductible, 1000);
  assert.equal(byCat.meals.deductible, 500);
  assert.equal(byCat.personal.deductible, 0);
  assert.equal(byCat.unknowncat.deductible, 1000);
  assert.equal(byCat.meals.count, 1);
});

test("envelope fallback data.kategorie and castkaCzk for foreign currency", () => {
  const payments = [
    exp({ castka: -50, kategorie: undefined, data: { kategorie: "software", castkaCzk: 1250 } }),
  ];
  const r = deductibleAnnualReport(payments, { year: 2026 });
  assert.equal(r.totalGross, 1250);
  assert.equal(r.totalDeductible, 1250);
  assert.equal(r.byCategory[0].category, "software");
});

test("monthly breakdown aggregates gross and deductible", () => {
  const payments = [
    exp({ castka: 1000, zaplaceno: "2026-01-10", kategorie: "software" }),
    exp({ castka: 400, zaplaceno: "2026-01-20", kategorie: "meals" }),
    exp({ castka: 600, zaplaceno: "2026-03-01", kategorie: "meals" }),
  ];
  const r = deductibleAnnualReport(payments, { year: 2026 });
  assert.deepEqual(r.byMonth, [
    { month: "2026-01", gross: 1400, deductible: 1200 },
    { month: "2026-03", gross: 600, deductible: 300 },
  ]);
});

test("topNonDeductible lists biggest non-deductible parts, top 5", () => {
  const payments = [];
  for (let i = 1; i <= 7; i += 1) {
    payments.push(exp({ castka: i * 100, kategorie: "meals", popis: "Obed " + i, zaplaceno: "2026-02-0" + Math.min(i, 9) }));
  }
  payments.push(exp({ castka: 100, kategorie: "software", popis: "Plne uznatelny" }));
  const r = deductibleAnnualReport(payments, { year: 2026 });
  assert.equal(r.topNonDeductible.length, 5);
  assert.equal(r.topNonDeductible[0].popis, "Obed 7");
  assert.equal(r.topNonDeductible[0].nonDeductiblePart, 350);
  assert.equal(r.topNonDeductible[0].kategorie, "meals");
  assert.equal(r.topNonDeductible[0].castka, 700);
  assert.ok(!r.topNonDeductible.some((t) => t.popis === "Plne uznatelny"));
});

test("datum field fallback when zaplaceno missing", () => {
  const r = deductibleAnnualReport([exp({ zaplaceno: undefined, datum: "2026-05-05", castka: 300 })], { year: 2026 });
  assert.equal(r.totalGross, 300);
});

test("default year is current year", () => {
  const r = deductibleAnnualReport([]);
  assert.equal(r.year, new Date().getFullYear());
});

test("deductibleReportCsvRows: stejna struktura jako report - kategorie, total, mesice, top polozky", async () => {
  const { deductibleReportCsvRows, DEDUCTIBLE_REPORT_COLUMNS } = await import("./deductibleReport.js");
  const payments = [
    exp({ castka: 1000, kategorie: "software", zaplaceno: "2026-01-05" }),
    exp({ castka: 1000, kategorie: "meals", zaplaceno: "2026-02-10", popis: "Obed s klientem" }),
  ];
  const report = deductibleAnnualReport(payments, { year: 2026 });
  const rows = deductibleReportCsvRows(report);
  const sections = rows.map((r) => r.section);
  assert.ok(sections.includes("category"), "radky per kategorie");
  assert.ok(sections.includes("total"), "souctovy radek");
  assert.ok(sections.includes("month"), "mesicni rozpad");
  assert.ok(sections.includes("non-deductible item"), "top neuznatelne polozky");
  const total = rows.find((r) => r.section === "total");
  assert.equal(total.grossCzk, 2000);
  assert.equal(total.deductibleCzk, 1500);
  assert.equal(total.nonDeductibleCzk, 500);
  const meals = rows.find((r) => r.section === "category" && r.key === "meals");
  assert.equal(meals.count, 1);
  assert.equal(meals.deductibleCzk, 500);
  const feb = rows.find((r) => r.section === "month" && r.key === "2026-02");
  assert.equal(feb.grossCzk, 1000);
  assert.equal(feb.nonDeductibleCzk, 500);
  const item = rows.find((r) => r.section === "non-deductible item");
  assert.equal(item.key, "Obed s klientem");
  assert.equal(item.nonDeductibleCzk, 500);
  assert.ok(DEDUCTIBLE_REPORT_COLUMNS.some((c) => c.key === "nonDeductibleCzk"), "sloupec neuznatelne casti");
});

test("deductibleReportCsvRows: prazdny/null report vraci prazdne pole", async () => {
  const { deductibleReportCsvRows } = await import("./deductibleReport.js");
  assert.deepEqual(deductibleReportCsvRows(null), []);
  assert.deepEqual(deductibleReportCsvRows(deductibleAnnualReport([], { year: 2026 })), []);
});

test("deductibleAnnualReport: assets odpisy pridaji syntetickou kategorii a navysi total", () => {
  const payments = [
    { castka: 10000, zaplaceno: "2026-03-10", data: { typ: "out", kategorie: "Software" } },
  ];
  const assets = [
    { nazev: "MacBook", cena: 90000, porizeno: "2025-01-01", let: 3, data: {} },
  ];
  const bez = deductibleAnnualReport(payments, { year: 2026 });
  const sAssets = deductibleAnnualReport(payments, { year: 2026, assets });
  /* bez assets: jen software 10000 */
  assert.equal(bez.totalDeductible, 10000);
  /* s assets: + 30000 rocni odpis macbooku (90000/3, rok 2026 je rok 2) */
  assert.equal(sAssets.totalDeductible, 40000);
  const cat = sAssets.byCategory.find((c) => c.category === "Depreciation (assets)");
  assert.ok(cat, "kategorie v reportu");
  assert.equal(cat.deductible, 30000);
  assert.equal(cat.count, 1);
  /* rok mimo plan - zadna synteticka kategorie */
  const r2030 = deductibleAnnualReport(payments, { year: 2030, assets });
  assert.equal(r2030.byCategory.some((c) => c.category === "Depreciation (assets)"), false);
});
