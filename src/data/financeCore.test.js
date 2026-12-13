import test from "node:test";
import assert from "node:assert/strict";
import {
  parseUtcDate,
  jeKalendarniDatum,
  diffCalendarDays,
  cisloFaze,
  wholeInRange,
  safeText,
  jeVydaj,
} from "./financeCore.js";

test("parseUtcDate vrati UTC pulnoc pro platne datum", () => {
  const dt = parseUtcDate("2024-03-15");
  assert.ok(dt instanceof Date);
  assert.equal(dt.toISOString(), "2024-03-15T00:00:00.000Z");
});

test("parseUtcDate DST edge: prechod na letni cas neovlivni UTC vypocet", () => {
  // Evropa prechazi na letni cas 31.3.2024; UTC datum zustava stabilni.
  const dt = parseUtcDate("2024-03-31");
  assert.equal(dt.toISOString().slice(0, 10), "2024-03-31");
  assert.equal(dt.getUTCHours(), 0);
});

test("parseUtcDate odmitne neplatne a pretahle datum", () => {
  assert.equal(parseUtcDate("2024-02-30"), null);
  assert.equal(parseUtcDate("2024-13-01"), null);
  assert.equal(parseUtcDate("nesmysl"), null);
  assert.equal(parseUtcDate(null), null);
  assert.equal(parseUtcDate(2024), null);
});

test("parseUtcDate oreze delsi retezec na prvnich 10 znaku", () => {
  const dt = parseUtcDate("2024-01-05T12:00:00");
  assert.equal(dt.toISOString().slice(0, 10), "2024-01-05");
});

test("jeKalendarniDatum overi format i validitu", () => {
  assert.equal(jeKalendarniDatum("2024-02-29"), true); // prestupny rok
  assert.equal(jeKalendarniDatum("2023-02-29"), false); // neprestupny rok
  assert.equal(jeKalendarniDatum("2024-04-31"), false);
  assert.equal(jeKalendarniDatum("15-03-2024"), false);
  assert.equal(jeKalendarniDatum("2024-3-5"), false);
  assert.equal(jeKalendarniDatum(""), false);
});

test("diffCalendarDays pocita rozdil kalendarnich dnu", () => {
  assert.equal(diffCalendarDays("2024-01-01", "2024-01-10"), 9);
  assert.equal(diffCalendarDays("2024-01-10", "2024-01-01"), -9);
  assert.equal(diffCalendarDays("2024-01-01", "2024-01-01"), 0);
});

test("diffCalendarDays prechody mesicu a roku", () => {
  assert.equal(diffCalendarDays("2024-01-31", "2024-02-01"), 1);
  assert.equal(diffCalendarDays("2024-02-28", "2024-03-01"), 2); // prestupny unor
  assert.equal(diffCalendarDays("2023-02-28", "2023-03-01"), 1); // neprestupny unor
  assert.equal(diffCalendarDays("2023-12-31", "2024-01-01"), 1);
});

test("diffCalendarDays vrati null pro neplatny vstup", () => {
  assert.equal(diffCalendarDays("nesmysl", "2024-01-01"), null);
  assert.equal(diffCalendarDays("2024-01-01", null), null);
});

test("cisloFaze bezpecne prevede fazi", () => {
  assert.equal(cisloFaze({ faze: 3 }), 3);
  assert.equal(cisloFaze({ faze: "4" }), 4);
  assert.equal(cisloFaze({}), 0);
  assert.equal(cisloFaze(null), 0);
  assert.equal(cisloFaze({ faze: "abc" }), 0);
});

test("wholeInRange hlida cele cislo v rozsahu", () => {
  assert.equal(wholeInRange(5, 0, 10), true);
  assert.equal(wholeInRange(0, 0, 10), true);
  assert.equal(wholeInRange(10, 0, 10), true);
  assert.equal(wholeInRange(11, 0, 10), false);
  assert.equal(wholeInRange(1.5, 0, 10), false);
  assert.equal(wholeInRange("5", 0, 10), false);
});

test("safeText propusti jen retezce", () => {
  assert.equal(safeText("abc"), "abc");
  assert.equal(safeText(""), "");
  assert.equal(safeText(5), "");
  assert.equal(safeText(null), "");
  assert.equal(safeText(undefined), "");
});

test("jeVydaj: explicitni typ vyhrava, unie klicu, znamenko jako fallback", () => {
  assert.equal(jeVydaj({ typ: "expense", castka: 100 }), true);
  assert.equal(jeVydaj({ typ: "income", castka: -100 }), false);
  assert.equal(jeVydaj({ data: { typ: "expense" }, castka: 100 }), true);
  assert.equal(jeVydaj({ direction: "income", castka: -100 }), false);
  assert.equal(jeVydaj({ druh: "vydaj", castka: 100 }), true);
  assert.equal(jeVydaj({ druh: "prijem", typ: "out", castka: -50 }), false);
  assert.equal(jeVydaj({ data: { type: "DEBIT", amount: 80 } }), true);
  assert.equal(jeVydaj({ data: { direction: "credit", castka: -80 } }), false);
  assert.equal(jeVydaj({ data: { castka: -80 } }), true);
  assert.equal(jeVydaj({ castka: -100 }), true);
  assert.equal(jeVydaj({ castka: 100 }), false);
  assert.equal(jeVydaj(null), false);
});
