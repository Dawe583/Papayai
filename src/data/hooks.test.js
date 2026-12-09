/* hooks.test.js: useDebounced - zpozdeni hodnoty pro hledaci pole.
 *
 * PROC. useDebounced zivi globalni Search (#search). Regrese typu "hodnota se
 * meni okamzite" by zpusobila dotaz na kazde stisknuti klavesy (zbytecne
 * rendery nad velkym datasetem), regrese "hodnota se nikdy nemeni" by zabila
 * hledani. Testy pouzivaji kratke realne delay (30 ms) a harness pattern
 * renderInto/cleanupDom z testDomHarness.
 */
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { installDom, renderInto, cleanupDom } from "../testDomHarness.js";
import { useDebounced } from "./hooks.js";

installDom();

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/* Probe zapisuje aktualni debounced hodnotu do DOM podle zmeny props. */
function DebounceProbe({ value, delay }) {
  const debounced = useDebounced(value, delay);
  return React.createElement("span", { "data-testid": "out" }, debounced);
}

function readOut(container) {
  return container.querySelector('[data-testid="out"]')?.textContent;
}

afterEach(async () => {
  await cleanupDom(act);
});

test("useDebounced: pocatecni hodnota je dostupna hned bez cekani", async () => {
  const { container } = await renderInto(DebounceProbe, { value: "alpha", delay: 30 }, React, createRoot, act);
  assert.equal(readOut(container), "alpha");
});

test("useDebounced: zmena se projevi az po uplynuti delay, ne okamzite", async () => {
  const { container, root } = await renderInto(DebounceProbe, { value: "alpha", delay: 30 }, React, createRoot, act);
  await act(async () => {
    root.render(React.createElement(DebounceProbe, { value: "beta", delay: 30 }));
  });
  // Bez prostupu casu musi platit stale puvodni hodnota.
  assert.equal(readOut(container), "alpha");
  await act(async () => {
    await sleep(60);
  });
  assert.equal(readOut(container), "beta");
});

test("useDebounced: rychle zmeny za sebou se slouci do jedne finalni hodnoty", async () => {
  const { container, root } = await renderInto(DebounceProbe, { value: "a", delay: 40 }, React, createRoot, act);
  for (const v of ["ab", "abc", "abcd"]) {
    await act(async () => {
      root.render(React.createElement(DebounceProbe, { value: v, delay: 40 }));
      await sleep(10);
    });
  }
  // Prostredni hodnoty nikdy nepronikly - plati posledni stabilni stav.
  await act(async () => {
    await sleep(80);
  });
  assert.equal(readOut(container), "abcd");
});
