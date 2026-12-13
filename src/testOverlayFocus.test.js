/* Overlay focus regrese: Tab/Shift+Tab past a navrat focusu v MenuSheet,
   CommandPalette a vnorenem Dialogu.
 *
 * PROC. Tyto overlaye nepouzivaji nativni <dialog>; bez explicitni pasti Tab
 * unikl do pozadi a po zavreni focus zanikal na body. Testy cilene kryji
 * Spotlight tabindex=-1 vysledky, Escape/scrim/navigaci a vnoreny dialog. */
import { test, before, afterEach } from "node:test";
import assert from "node:assert/strict";
import { installDom, renderInto, cleanupDom } from "./testDomHarness.js";

let React, createRoot, act, CommandPalette, MenuSheet, Dialog, window;

before(async () => {
  window = installDom();
  globalThis.localStorage = window.localStorage;
  React = (await import("react")).default;
  createRoot = (await import("react-dom/client")).createRoot;
  act = React.act;
  CommandPalette = (await import("../test-compiled/components/CommandPalette.js")).default;
  MenuSheet = (await import("../test-compiled/components/MenuSheet.js")).default;
  Dialog = (await import("../test-compiled/components/ui/Dialog.js")).Dialog;
});

afterEach(async () => {
  await cleanupDom(act);
  window.localStorage.clear();
});

const SCREENS = [{ key: "jobs", title: "Jobs", group: "Workspace" }];
const DATA = { jobs: [], clients: [], invoices: [], deadlines: [], payments: [] };
const SECTIONS = [
  { group: "Workspace", items: [{ key: "jobs", title: "Jobs", subtitle: "Work" }] },
];

function pressKey(target, key, shiftKey = false) {
  target.dispatchEvent(new window.KeyboardEvent("keydown", { key, shiftKey, bubbles: true }));
}

async function flushTimers(ms = 8) {
  await act(async () => {
    await new Promise((resolve) => window.setTimeout(resolve, ms));
  });
}

function renderHarness(Component) {
  return renderInto(Component, {}, React, createRoot, act);
}

function commandHarness(calls) {
  return function CommandHarness() {
    const [open, setOpen] = React.useState(false);
    return React.createElement(
      React.Fragment,
      null,
      React.createElement(
        "button",
        { id: "cmdk-trigger", type: "button", onClick: () => setOpen(true) },
        "Open palette"
      ),
      React.createElement(CommandPalette, {
        open,
        onClose: () => setOpen(false),
        screens: SCREENS,
        data: DATA,
        mode: "dark",
        onNavigate: (screen, intent) => calls.navigated.push({ screen, intent }),
        onToggleTheme: () => {},
      })
    );
  };
}

async function openCommandPalette(container) {
  const trigger = container.querySelector("#cmdk-trigger");
  trigger.focus();
  await act(async () => trigger.click());
  return { trigger, input: document.querySelector(".cmdk-bar__input") };
}

function menuHarness(calls) {
  return function MenuHarness() {
    const [open, setOpen] = React.useState(false);
    return React.createElement(
      React.Fragment,
      null,
      React.createElement(
        "button",
        { id: "menu-trigger", type: "button", onClick: () => setOpen(true) },
        "Open menu"
      ),
      React.createElement(MenuSheet, {
        open,
        onClose: () => setOpen(false),
        route: "dashboard",
        activeTitle: "Dashboard",
        onGo: (target) => calls.navigated.push(target),
        sections: SECTIONS,
        counts: {},
        themeChoice: "dark",
        palette: "cupertino",
      })
    );
  };
}

async function openMenu(container) {
  const trigger = container.querySelector("#menu-trigger");
  trigger.focus();
  await act(async () => trigger.click());
  return { trigger, sheet: document.querySelector(".menu-sheet") };
}

test("CommandPalette: Tab a Shift+Tab cykli input/Esc a ignoruji tabindex=-1 vysledky", async () => {
  const calls = { navigated: [] };
  const { container } = await renderHarness(commandHarness(calls));
  const { input } = await openCommandPalette(container);

  assert.equal(document.activeElement, input, "otevreni focusne input");
  const result = document.querySelector(".cmdk-item");
  assert.ok(result, "nejaky Spotlight vysledek existuje");
  assert.equal(result.getAttribute("tabindex"), "-1", "vysledek zustava mimo Tab poradi");

  const esc = document.querySelector(".cmdk-esc");
  await act(async () => pressKey(input, "Tab"));
  assert.equal(document.activeElement, esc, "Tab z inputu jde na Esc, ne do tabindex=-1 vysledku");
  await act(async () => pressKey(esc, "Tab"));
  assert.equal(document.activeElement, input, "Tab z posledniho prvku wrapuje na input");
  await act(async () => pressKey(input, "Tab", true));
  assert.equal(document.activeElement, esc, "Shift+Tab z prvniho prvku wrapuje na Esc");
});

test("CommandPalette: Escape vrati focus na trigger", async () => {
  const calls = { navigated: [] };
  const { container } = await renderHarness(commandHarness(calls));
  const { trigger, input } = await openCommandPalette(container);

  await act(async () => pressKey(input, "Escape"));
  assert.ok(!document.querySelector(".cmdk-dialog"), "paleta se zavrela");
  await flushTimers();
  assert.equal(document.activeElement, trigger, "focus se vrati na trigger");
});

test("CommandPalette: klik mimo i navigace vrati focus na trigger", async () => {
  const calls = { navigated: [] };
  const { container } = await renderHarness(commandHarness(calls));

  const first = await openCommandPalette(container);
  await act(async () => document.querySelector(".cmdk-scrim").click());
  await flushTimers();
  assert.equal(document.activeElement, first.trigger, "scrim close vraci focus");

  const second = await openCommandPalette(container);
  await act(async () => pressKey(second.input, "Enter"));
  assert.equal(calls.navigated.length, 1, "Enter naviguje aktivni vysledek");
  await flushTimers();
  assert.equal(document.activeElement, second.trigger, "navigace vraci focus");
});

test("MenuSheet: Shift+Tab z prvniho prvku wrapuje v panelu a Tab se vrati", async () => {
  const calls = { navigated: [] };
  const { container } = await renderHarness(menuHarness(calls));
  const { sheet } = await openMenu(container);

  const close = sheet.querySelector(".menu-sheet__close");
  close.focus();
  await act(async () => pressKey(close, "Tab", true));
  const wrapped = document.activeElement;
  assert.ok(sheet.contains(wrapped), "Shift+Tab neunikne z menu");
  assert.notEqual(wrapped, close, "Shift+Tab skutecne wrapuje z prvniho prvku");

  await act(async () => pressKey(wrapped, "Tab"));
  assert.equal(document.activeElement, close, "Tab z posledniho prvku wrapuje na close");
});

test("MenuSheet: klik mimo i navigace vrati focus na trigger", async () => {
  const calls = { navigated: [] };
  const { container } = await renderHarness(menuHarness(calls));

  const first = await openMenu(container);
  await act(async () => document.querySelector(".menu-scrim").click());
  await flushTimers();
  assert.equal(document.activeElement, first.trigger, "scrim close vraci focus");

  const second = await openMenu(container);
  await act(async () => document.querySelector(".menu-tile").click());
  assert.deepEqual(calls.navigated, ["jobs"], "tile naviguje");
  await flushTimers();
  assert.equal(document.activeElement, second.trigger, "navigace vraci focus");
});

test("Dialog: Tab v obou smerech preskoci skryty vyber prilohy", async () => {
  function Upload() {
    return React.createElement(Dialog, { open: true, "aria-label": "Upload" },
      React.createElement("button", { id: "attach" }, "Attach"),
      React.createElement("input", { type: "file", style: { display: "none" } }),
      React.createElement("button", { id: "save" }, "Save"));
  }
  await renderHarness(Upload);
  const attach = document.querySelector("#attach");
  const save = document.querySelector("#save");
  attach.focus();
  await act(async () => pressKey(attach, "Tab"));
  assert.equal(document.activeElement, save);
  await act(async () => pressKey(save, "Tab", true));
  assert.equal(document.activeElement, attach);
});

test("vnoreny Dialog: MenuSheet nepretahne focus ani pri svem zavreni", async () => {
  const calls = { navigated: [] };
  const MenuWithDialog = menuHarness(calls);
  function Harness() {
    const [dialogOpen, setDialogOpen] = React.useState(false);
    return React.createElement(
      React.Fragment,
      null,
      React.createElement(MenuWithDialog),
      React.createElement(
        "button",
        { id: "dialog-trigger", type: "button", onClick: () => setDialogOpen(true) },
        "Open dialog"
      ),
      React.createElement(
        Dialog,
        { open: dialogOpen, onClose: () => setDialogOpen(false), "aria-label": "Nested" },
        React.createElement("button", { id: "inside-dialog", type: "button" }, "Inside")
      )
    );
  }

  const overflow = document.body.style.overflow;
  const { container } = await renderHarness(Harness);
  await openMenu(container);
  await act(async () => container.querySelector("#dialog-trigger").click());
  await flushTimers(50);

  const inside = document.querySelector("#inside-dialog");
  assert.equal(document.activeElement, inside, "vrchni dialog ma focus");
  await act(async () => pressKey(inside, "Tab"));
  assert.equal(document.activeElement, inside, "Tab obsluhuje jen vrchni dialog");

  await act(async () => document.querySelector(".menu-scrim").click());
  await flushTimers();
  assert.equal(document.activeElement, inside, "zavreni MenuSheet focus z dialogu nepretahne");
  assert.equal(document.body.style.overflow, "hidden", "dialog stale drzi zamek");
  await act(async () => pressKey(inside, "Escape"));
  assert.equal(document.querySelector("#inside-dialog"), null);
  assert.equal(document.body.style.overflow, overflow, "posledni dialog odemkl stranku");
});
