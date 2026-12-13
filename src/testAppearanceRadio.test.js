/* Appearance radio pattern: exkluzivni volby vzhledu maji radiogroup,
   jeden tab stop, wrap na okrajich a cteckou citelny aria-checked stav.
   Dock zustava multi/toggle ovladanim a nesmi se prevest na radio. */
import { test, before, afterEach } from "node:test";
import assert from "node:assert/strict";
import { installDom, renderInto, cleanupDom } from "./testDomHarness.js";

let React, createRoot, act, AppearanceStudio, MenuSheet, window;

const BASE_APPEARANCE = {
  mode: "dark",
  palette: "cupertino",
  surface: "skeuo",
  corners: "apple",
  density: "comfortable",
  font: "apple",
};

before(async () => {
  window = installDom();
  globalThis.localStorage = window.localStorage;
  React = (await import("react")).default;
  createRoot = (await import("react-dom/client")).createRoot;
  act = React.act;
  AppearanceStudio = (await import("../test-compiled/components/AppearanceStudio.js")).default;
  MenuSheet = (await import("../test-compiled/components/MenuSheet.js")).default;
});

afterEach(async () => {
  await cleanupDom(act);
  window.localStorage.clear();
});

function ControlledAppearanceStudio() {
  const [appearance, setAppearance] = React.useState(BASE_APPEARANCE);
  return React.createElement(AppearanceStudio, {
    appearance,
    onChange: (patch) => setAppearance((current) => ({ ...current, ...patch })),
  });
}

function ControlledMenuSheet() {
  const [themeChoice, setThemeChoice] = React.useState("dark");
  const [palette, setPalette] = React.useState("cupertino");
  return React.createElement(MenuSheet, {
    open: true,
    onClose: () => {},
    route: "dashboard",
    activeTitle: "Dashboard",
    onGo: () => {},
    sections: [],
    counts: {},
    themeChoice,
    palette,
    onThemeChange: setThemeChoice,
    onPaletteChange: setPalette,
    sync: null,
  });
}

function groupByLabel(container, label) {
  const group = [...container.querySelectorAll('[role="radiogroup"]')]
    .find((el) => el.getAttribute("aria-label") === label);
  assert.ok(group, "radiogroup nenalezena: " + label);
  return group;
}

function radios(group) {
  return [...group.querySelectorAll('[role="radio"]')];
}

function keydown(node, key) {
  node.dispatchEvent(new window.KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
  }));
}

function assertSingleTabStop(group) {
  const items = radios(group);
  assert.equal(items.filter((item) => item.tabIndex === 0).length, 1, "prave jeden tab stop");
  const checked = items.find((item) => item.getAttribute("aria-checked") === "true");
  assert.ok(checked, "jedna polozka je aria-checked");
  assert.equal(checked.tabIndex, 0, "tab stop sedi na vybrane polozce");
  return { items, checked };
}

test("Settings: vsechny exkluzivni volby vzhledu jsou radiogroup, dock radio nepouziva", async () => {
  const { container } = await renderInto(ControlledAppearanceStudio, {}, React, createRoot, act);

  const expected = {
    "Color mode": 3,
    "Color palettes": 6,
    "Surface material": 5,
    "Corner geometry": 3,
    "Layout density": 2,
    "Typography preset": 3,
  };
  for (const [label, count] of Object.entries(expected)) {
    const group = groupByLabel(container, label);
    assert.equal(radios(group).length, count, label + " ma spravny pocet radio voleb");
    assertSingleTabStop(group);
  }

  assert.equal(container.querySelectorAll('.dock-screen-btn[role="radio"]').length, 0,
    "multi volby dostupnych obrazovek doku nesmi byt radio");
  assert.equal(container.querySelectorAll('.dock-slot[role="radio"]').length, 0,
    "sloty doku zustavaji editacnim toggle ovladanim, ne radio");
});

test("Settings: sipky na okraji radio skupiny prechazeji pres konec a vybiraji", async () => {
  const { container } = await renderInto(ControlledAppearanceStudio, {}, React, createRoot, act);
  const group = groupByLabel(container, "Color mode");

  await act(async () => keydown(radios(group)[0], "ArrowLeft"));
  let items = radios(group);
  assert.equal(items[2].getAttribute("aria-checked"), "true", "ArrowLeft z prvni volby zabali na System");
  assert.equal(document.activeElement, items[2], "fokus nasleduje vyber na konci");
  assertSingleTabStop(group);

  await act(async () => keydown(items[2], "ArrowRight"));
  items = radios(group);
  assert.equal(items[0].getAttribute("aria-checked"), "true", "ArrowRight z posledni volby zabali na Dark");
  assert.equal(document.activeElement, items[0], "fokus nasleduje vyber na zacatku");
  assertSingleTabStop(group);
});

test("Settings: material ma radio stav a popis pro ctecku po kliknuti", async () => {
  const { container } = await renderInto(ControlledAppearanceStudio, {}, React, createRoot, act);
  const group = groupByLabel(container, "Surface material");
  const glass = radios(group).find((item) => item.getAttribute("aria-label") === "Liquid Glass");
  assert.ok(glass, "Liquid Glass radio existuje");

  await act(async () => glass.click());
  assert.equal(glass.getAttribute("aria-checked"), "true", "klik oznaci material jako radio");
  assertSingleTabStop(group);

  const hintId = glass.getAttribute("aria-describedby");
  assert.equal(hintId, "material-hint-glass", "radio odkazuje na svuj hint");
  assert.ok(container.querySelector("#" + hintId), "hint pro ctecku existuje");
});

test("Menu: paleta i rezim jsou radiogroup a rezim zalamuje sipkami", async () => {
  const { container } = await renderInto(ControlledMenuSheet, {}, React, createRoot, act);

  const paletteGroup = groupByLabel(container, "Theme palette");
  assert.equal(radios(paletteGroup).length, 6, "menu paleta ma 6 radio voleb");
  assertSingleTabStop(paletteGroup);

  const modeGroup = groupByLabel(container, "Appearance");
  assert.equal(radios(modeGroup).length, 3, "menu rezim ma 3 radio volby");
  assertSingleTabStop(modeGroup);

  await act(async () => keydown(radios(modeGroup)[0], "ArrowLeft"));
  const items = radios(modeGroup);
  assert.equal(items[2].getAttribute("aria-checked"), "true", "menu rezim zabali ArrowLeft na System");
  assert.equal(document.activeElement, items[2], "menu fokus nasleduje vyber");
  assertSingleTabStop(modeGroup);
});
