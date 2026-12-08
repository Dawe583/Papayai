/* D95 - testy formatovacich helperu. Jen node:test a node:assert, zadne
   zavislosti. Vstupy jsou trivialni cisla. Datumy zavisle na dnesku se
   skladaji az uvnitr testu. Spusteni: node --test src/data/format.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import {
  money,
  compact,
  dateLabel,
  weekdayDateLabel,
  percent,
  relativeDay,
  signed,
  formatPrice,
  formatMarketCap,
  formatVolume,
  formatPercent,
  formatSupply,
  formatDate,
} from "./format.js";

const NR = "Not recorded";

/* Intl vklada mezi menu a cislo nedelitelnou mezeru, pro porovnani ji
   prevedeme na obycejnou. */
function plain(text) {
  return String(text).replace(/\s/g, " ");
}

/* Mistni den ve tvaru RRRR-MM-DD. */
function den(d) {
  return (
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
}

/* Spusti fn v casovem pasmu zapadne od UTC a pasmo pak vrati zpet. Kazdy
   testovaci soubor bezi ve vlastnim procesu, jine soubory to neovlivni. */
function zapadneOdUtc(fn) {
  const puvodni = process.env.TZ;
  process.env.TZ = "America/Los_Angeles";
  try {
    fn();
  } finally {
    if (puvodni === undefined) delete process.env.TZ;
    else process.env.TZ = puvodni;
  }
}

/* --- money --- */

test("money: missing value is Not recorded", () => {
  assert.equal(money(null), NR);
  assert.equal(money(undefined), NR);
});

test("money: formats whole amounts with the currency", () => {
  assert.equal(plain(money(1234.5)), "CZK 1,235");
  assert.equal(money(1234.5, "USD"), "$1,235");
  assert.equal(plain(money("12.5")), "CZK 13");
  assert.equal(plain(money(-50)), "-CZK 50");
});

test("money: zero is a valid amount", () => {
  assert.equal(plain(money(0)), "CZK 0");
});

test("money: non-numeric or non-finite value never shows NaN or infinity", () => {
  assert.equal(money(NaN), NR);
  assert.equal(money("abc"), NR);
  assert.equal(money(Infinity), NR);
  assert.equal(money(-Infinity), NR);
});

test("money: unknown currency code does not throw", () => {
  assert.equal(money(100, "NOT A CODE"), "100");
});

/* --- compact --- */

test("compact: missing or non-numeric value is Not recorded", () => {
  assert.equal(compact(null), NR);
  assert.equal(compact(undefined), NR);
  assert.equal(compact("abc"), NR);
  assert.equal(compact(NaN), NR);
  assert.equal(compact(Infinity), NR);
});

test("compact: shortens thousands, millions and billions to one decimal", () => {
  assert.equal(compact(0), "0");
  assert.equal(compact(999), "999");
  assert.equal(compact(1000), "1K");
  assert.equal(compact(1200), "1.2K");
  assert.equal(compact(3400000), "3.4M");
  assert.equal(compact(2000000000), "2B");
  assert.equal(compact(-1500), "-1.5K");
});

test("compact: rounding up to a thousand moves to the next unit", () => {
  assert.equal(compact(999950), "1M");
  assert.equal(compact(999999999), "1B");
  assert.equal(compact(-999999), "-1M");
});

/* --- dateLabel a formatDate --- */

test("dateLabel: missing or invalid date is Not recorded", () => {
  assert.equal(dateLabel(null), NR);
  assert.equal(dateLabel(undefined), NR);
  assert.equal(dateLabel(""), NR);
  assert.equal(dateLabel("not a date"), NR);
  assert.equal(dateLabel("2021-13-01"), NR);
  assert.equal(dateLabel(new Date(NaN)), NR);
});

test("dateLabel: short English date from a Date and from a date string", () => {
  assert.equal(dateLabel(new Date(2021, 0, 15, 12)), "Jan 15, 2021");
  assert.equal(dateLabel("2021-01-15"), "Jan 15, 2021");
  assert.equal(dateLabel("2021-12-31"), "Dec 31, 2021");
});

test("dateLabel: date-only string keeps its calendar day west of UTC", () => {
  zapadneOdUtc(() => {
    assert.equal(dateLabel("2021-01-15"), "Jan 15, 2021");
    assert.equal(dateLabel("2021-01-01"), "Jan 1, 2021");
  });
});

test("weekdayDateLabel: weekday, short month, day and year", () => {
  assert.equal(weekdayDateLabel("2026-12-01"), "Tuesday, Dec 1, 2026");
  assert.equal(weekdayDateLabel("2026-11-29"), "Sunday, Nov 29, 2026");
  assert.equal(weekdayDateLabel(null), NR);
  assert.equal(weekdayDateLabel("not-a-date"), NR);
});

test("formatDate: millisecond timestamp gives the same label", () => {
  const ts = new Date(2021, 0, 15, 12).getTime();
  assert.equal(formatDate(ts), "Jan 15, 2021");
  assert.equal(formatDate(null), NR);
});

/* --- relativeDay --- */

test("relativeDay: missing or invalid date is Not recorded", () => {
  assert.equal(relativeDay(null), NR);
  assert.equal(relativeDay("not a date"), NR);
});

test("relativeDay: today and yesterday by calendar day", () => {
  const n = new Date();
  const vcera = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1);
  assert.equal(relativeDay(n), "Today");
  assert.equal(relativeDay(n.toISOString()), "Today");
  assert.equal(relativeDay(den(n)), "Today");
  assert.equal(relativeDay(vcera), "Yesterday");
  assert.equal(relativeDay(den(vcera)), "Yesterday");
});

test("relativeDay: older and future days fall back to the date label", () => {
  const n = new Date();
  const predevcirem = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 2);
  const zitra = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
  assert.equal(relativeDay(predevcirem), dateLabel(predevcirem));
  assert.equal(relativeDay(zitra), dateLabel(zitra));
});

test("relativeDay: today's date-only string is Today west of UTC", () => {
  zapadneOdUtc(() => {
    const n = new Date();
    const vcera = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1);
    assert.equal(relativeDay(den(n)), "Today");
    assert.equal(relativeDay(den(vcera)), "Yesterday");
  });
});

/* --- percent a signed --- */

test("percent: number with a percent sign and optional decimals", () => {
  assert.equal(percent(42), "42%");
  assert.equal(percent(0), "0%");
  assert.equal(percent(42.567, 1), "42.6%");
  assert.equal(percent(null), NR);
  assert.equal(percent("abc"), NR);
});

test("signed: plus only for positive numbers", () => {
  assert.equal(signed(42), "+42");
  assert.equal(signed(-12), "-12");
  assert.equal(signed(0), "0");
  assert.equal(signed(null), NR);
  assert.equal(signed(NaN), NR);
});

/* --- formatPrice --- */

test("formatPrice: decimals adapt to the size of the price", () => {
  assert.equal(formatPrice(0.5), "$0.5000");
  assert.equal(formatPrice(5), "$5.00");
  assert.equal(formatPrice(99.99), "$99.99");
  assert.equal(formatPrice(150), "$150");
  assert.equal(formatPrice(1234.56), "$1,235");
});

test("formatPrice: the 1 and 100 boundaries belong to the shorter form", () => {
  assert.equal(formatPrice(0.9999), "$0.9999");
  assert.equal(formatPrice(1), "$1.00");
  assert.equal(formatPrice(100), "$100");
});

/* Ceny pod jednim centem drzi 4 vyznamove cislice, aby SHIB/PEPE nebyly
   $0.0000. Rozmezi je 6 az 8 desetinnych mist. */
test("formatPrice: sub-cent prices keep meaningful digits", () => {
  assert.equal(formatPrice(0.00001234), "$0.00001234");
  assert.equal(formatPrice(0.0004), "$0.0004000");
  assert.equal(formatPrice(0.009), "$0.009000");
  assert.equal(formatPrice(0.42), "$0.4200");
  assert.equal(formatPrice(47402), "$47,402");
});

test("formatPrice: missing or non-numeric price is Not recorded", () => {
  assert.equal(formatPrice(null), NR);
  assert.equal(formatPrice(undefined), NR);
  assert.equal(formatPrice("abc"), NR);
  assert.equal(formatPrice(NaN), NR);
  assert.equal(formatPrice(Infinity), NR);
});

/* --- formatMarketCap, formatVolume, formatSupply --- */

test("formatMarketCap: shortens to K, M, B and T", () => {
  assert.equal(formatMarketCap(12), "12");
  assert.equal(formatMarketCap(1500), "1.5K");
  assert.equal(formatMarketCap(890000000), "890M");
  assert.equal(formatMarketCap(45300000000), "45.3B");
  assert.equal(formatMarketCap(1200000000000), "1.2T");
  assert.equal(formatMarketCap(0), "0");
});

test("formatMarketCap: rounding up to a thousand moves to the next unit", () => {
  assert.equal(formatMarketCap(999950), "1M");
  assert.equal(formatMarketCap(999999999), "1B");
  assert.equal(formatMarketCap(999999999999), "1T");
});

test("formatMarketCap: missing or non-numeric value is Not recorded", () => {
  assert.equal(formatMarketCap(null), NR);
  assert.equal(formatMarketCap("abc"), NR);
  assert.equal(formatMarketCap(NaN), NR);
});

test("formatVolume: shortened amount with a dollar sign", () => {
  assert.equal(formatVolume(45300000000), "$45.3B");
  assert.equal(formatVolume(999999999999), "$1T");
  assert.equal(formatVolume(null), NR);
  assert.equal(formatVolume("abc"), NR);
});

test("formatSupply: shortened amount with an optional symbol", () => {
  assert.equal(formatSupply(19800000, "BTC"), "19.8M BTC");
  assert.equal(formatSupply(19800000), "19.8M");
  assert.equal(formatSupply(null, "BTC"), NR);
});

/* --- formatPercent --- */

test("formatPercent: signed percent with two decimals by default", () => {
  assert.equal(formatPercent(2.34), "+2.34%");
  assert.equal(formatPercent(-1.2), "-1.20%");
  assert.equal(formatPercent(0), "0.00%");
  assert.equal(formatPercent(2.34, 1), "+2.3%");
});

test("formatPercent: missing or non-numeric value is Not recorded", () => {
  assert.equal(formatPercent(null), NR);
  assert.equal(formatPercent(undefined), NR);
  assert.equal(formatPercent("abc"), NR);
  assert.equal(formatPercent(NaN), NR);
});
