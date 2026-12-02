/* D95 - testy prevodniku minci. Jen node:test a node:assert, zadne
   zavislosti. Vstupy jsou trivialni cisla a minimalni objekty.
   Spusteni: node --test src/data/converter.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { convert, rate, parseAmount, coinOptions, fiatUsdPrice } from "./converter.js";

/* --- convert --- */

test("convert: amount times source price divided by target price", () => {
  assert.equal(convert(2, 100, 50), 4);
  assert.equal(convert(1, 50, 100), 0.5);
  assert.equal(convert(0, 100, 50), 0);
  assert.equal(convert(-2, 100, 50), -4);
});

test("convert: zero or negative price returns null, never infinity", () => {
  assert.equal(convert(1, 100, 0), null);
  assert.equal(convert(1, 0, 100), null);
  assert.equal(convert(1, -1, 100), null);
  assert.equal(convert(1, 100, -1), null);
});

test("convert: non-numeric input returns null", () => {
  assert.equal(convert("1", 100, 50), null);
  assert.equal(convert(1, "100", 50), null);
  assert.equal(convert(1, 100, null), null);
  assert.equal(convert(NaN, 100, 50), null);
  assert.equal(convert(1, Infinity, 50), null);
  assert.equal(convert(), null);
});

test("convert: overflow returns null", () => {
  assert.equal(convert(Number.MAX_VALUE, Number.MAX_VALUE, 1), null);
});

/* --- rate --- */

test("rate: one unit of the source in units of the target", () => {
  assert.equal(rate(100, 50), 2);
  assert.equal(rate(50, 100), 0.5);
  assert.equal(rate(7, 7), 1);
});

test("rate: invalid or zero price returns null", () => {
  assert.equal(rate(100, 0), null);
  assert.equal(rate(0, 100), null);
  assert.equal(rate(-1, 100), null);
  assert.equal(rate("100", 50), null);
  assert.equal(rate(null, 50), null);
  assert.equal(rate(NaN, 50), null);
  assert.equal(rate(), null);
});

/* --- parseAmount --- */

test("parseAmount: plain and thousands-separated text", () => {
  assert.equal(parseAmount("1234.56"), 1234.56);
  assert.equal(parseAmount("1,234.56"), 1234.56);
  assert.equal(parseAmount("  42  "), 42);
  assert.equal(parseAmount("0"), 0);
  assert.equal(parseAmount("-5"), -5);
});

test("parseAmount: a finite number passes through", () => {
  assert.equal(parseAmount(12.5), 12.5);
  assert.equal(parseAmount(0), 0);
});

test("parseAmount: empty or invalid input returns null", () => {
  assert.equal(parseAmount(""), null);
  assert.equal(parseAmount("   "), null);
  assert.equal(parseAmount("abc"), null);
  assert.equal(parseAmount("12abc"), null);
  assert.equal(parseAmount("Infinity"), null);
  assert.equal(parseAmount(null), null);
  assert.equal(parseAmount(undefined), null);
  assert.equal(parseAmount(NaN), null);
  assert.equal(parseAmount(Infinity), null);
  assert.equal(parseAmount({}), null);
});

/* Soucasne chovani, nikoli potvrzeny zamer: carka je vzdy oddelovac tisicu,
   takze desetinna carka da jine cislo. Otazka je v reportu D95. */
test("parseAmount: current behaviour treats every comma as a thousands separator", () => {
  assert.equal(parseAmount("1,5"), 15);
});

/* --- coinOptions --- */

test("coinOptions: keeps id, symbol, name and price of complete markets", () => {
  const out = coinOptions([
    { id: "a", symbol: "A", name: "An", current_price: 10, extra: 1 },
    { id: "b", symbol: "B", name: "Bn", price: 0 },
  ]);
  assert.deepEqual(out, [
    { id: "a", symbol: "A", name: "An", price: 10 },
    { id: "b", symbol: "B", name: "Bn", price: 0 },
  ]);
});

test("coinOptions: skips incomplete, non-numeric and demo entries", () => {
  const out = coinOptions([
    null,
    "x",
    { symbol: "A", name: "An", current_price: 1 },
    { id: "a", name: "An", current_price: 1 },
    { id: "a", symbol: "A", current_price: 1 },
    { id: "a", symbol: "A", name: "An" },
    { id: "a", symbol: "A", name: "An", current_price: "1" },
    { id: "a", symbol: "A", name: "An", current_price: NaN },
    { id: "", symbol: "A", name: "An", current_price: 1 },
    { id: "a", symbol: "A", name: "An", current_price: 1, demo: true },
    { id: "a", symbol: "A", name: "An", current_price: 1, mock: true },
    { id: "a", symbol: "A", name: "An", current_price: 1, placeholder: true },
    { id: "a", symbol: "A", name: "An", current_price: 1, isDemo: true },
  ]);
  assert.deepEqual(out, []);
});

test("coinOptions: missing list is an empty list", () => {
  assert.deepEqual(coinOptions(null), []);
  assert.deepEqual(coinOptions(undefined), []);
  assert.deepEqual(coinOptions({}), []);
  assert.deepEqual(coinOptions([]), []);
});

/* --- fiatUsdPrice --- */

test("fiatUsdPrice: inverts a positive USD-to-fiat rate", () => {
  assert.equal(fiatUsdPrice(25), 0.04);
  assert.equal(fiatUsdPrice(1), 1);
  assert.ok(Math.abs(fiatUsdPrice(23.456) - 1 / 23.456) < 1e-12);
});

test("fiatUsdPrice: zero, negative or invalid rate returns null", () => {
  assert.equal(fiatUsdPrice(0), null);
  assert.equal(fiatUsdPrice(-25), null);
  assert.equal(fiatUsdPrice(null), null);
  assert.equal(fiatUsdPrice(undefined), null);
  assert.equal(fiatUsdPrice("25"), null);
  assert.equal(fiatUsdPrice(NaN), null);
  assert.equal(fiatUsdPrice(Infinity), null);
});
