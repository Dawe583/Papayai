/* CommandPalette: Spotlight search - filtrace, klavesova navigace, akce.
 *
 * PROC. Cmd+K je primarni navigacni povrch aplikace - prohledava zaznamy
   napric kolekcemi (jobs/clients/invoices). Regrese ve filtraci nebo
   klavesove navigaci znemozni rychlou praci, pritom zadny jiny test tuto
   obrazovku nespousti. */
import { test, before, afterEach } from "node:test";
import assert from "node:assert/strict";
import { installDom, renderInto, cleanupDom } from "./testDomHarness.js";

let React, createRoot, act, CommandPalette, window;

before(async () => {
  window = installDom();
  globalThis.localStorage = window.localStorage;
  React = (await import("react")).default;
  createRoot = (await import("react-dom/client")).createRoot;
  act = React.act;
  CommandPalette = (await import("../test-compiled/components/CommandPalette.js")).default;
});

afterEach(async () => {
  await cleanupDom(act);
  window.localStorage.clear();
});

const SCREENS = [
  { key: "dashboard", title: "Dashboard", group: "Workspace" },
  { key: "jobs", title: "Jobs", group: "Workspace" },
  { key: "cash", title: "Cash", group: "Finance" },
];

const DATA = {
  jobs: [
    { id: "j1", nazev: "Redesign webu Ateso", faze: 4, klient: "c1", cena: 85000 },
    { id: "j2", nazev: "E-shop kavarna", faze: 2, klient: "c2", cena: 45000 },
  ],
  clients: [
    { id: "c1", jmeno: "Ateso Systems" },
    { id: "c2", jmeno: "Kavarna U Lisky" },
  ],
  invoices: [
    { id: "i1", cislo: "2026/015", castka: 20000, stav: "sent", klient: "c1", zakazka: "j1" },
  ],
  deadlines: [],
  payments: [],
};

function renderPalette(props = {}) {
  const calls = { navigated: [], closed: 0 };
  const merged = {
    open: true,
    onClose: () => { calls.closed += 1; },
    screens: SCREENS,
    data: DATA,
    mode: "dark",
    onNavigate: (screen, intent) => calls.navigated.push({ screen, intent }),
    onToggleTheme: () => {},
    ...props,
  };
  return renderInto(
    function Wrapped() {
      return React.createElement(CommandPalette, merged);
    },
    {},
    React,
    createRoot,
    act
  ).then((res) => ({ ...res, calls }));
}

/* React controlled input: primy zapis do .value React nezachyti - musi se
   pouzit nativni setter z prototypu, jinak se query state neaktualizuje
   (stejny pattern jako fillField v testDomHarness). */
function typeQuery(input, value) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  setter.call(input, value);
  input.dispatchEvent(new window.Event("input", { bubbles: true }));
  input.dispatchEvent(new window.Event("change", { bubbles: true }));
}

test("query 'ateso' najde job i klienta, nepodobne zmizi", async () => {
  const { container } = await renderPalette();
  const input = container.querySelector("input");
  assert.ok(input, "search input existuje");
  await act(async () => {
    typeQuery(input, "ateso");
  });
  const titles = [...container.querySelectorAll(".cmdk-item__title")].map((el) => el.textContent);
  const joined = titles.join(" | ");
  assert.ok(/Redesign webu Ateso/.test(joined), "job viditelny: " + joined);
  assert.ok(/Ateso Systems/.test(joined), "klient viditelny: " + joined);
  assert.ok(!/E-shop kavarna/.test(joined), "nepodobny job zmizel");
});

test("Prism lze zapnout bez opusteni rozpracovane obrazovky", async () => {
  const { readAppearance } = await import("../test-compiled/themeData.js");
  const { container, calls } = await renderPalette();
  await act(async () => typeQuery(container.querySelector("input"), "prism"));
  await act(async () => container.querySelector('[role="option"]').click());
  assert.equal(readAppearance().surface, "prism");
  assert.equal(calls.closed, 1);
  assert.deepEqual(calls.navigated, []);
});

test("Enter na aktivnim vysledku naviguje a zavira paletu", async () => {
  const { container, calls } = await renderPalette();
  const input = container.querySelector("input");
  await act(async () => {
    typeQuery(input, "redesign");
  });
  const item = [...container.querySelectorAll(".cmdk-item")].find((el) =>
    /Redesign webu Ateso/.test(el.textContent)
  );
  assert.ok(item, "job vysledek existuje");
  await act(async () => {
    item.dispatchEvent(new window.MouseEvent("mouseenter", { bubbles: true }));
  });
  await act(async () => {
    input.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  });
  assert.equal(calls.navigated.length, 1, "navigace zavolana");
  assert.equal(calls.navigated[0].screen, "jobs", "naviguje do jobs");
  assert.equal(calls.closed, 1, "paleta se zavre");
});

test("Escape zavira paletu bez navigace", async () => {
  const { container, calls } = await renderPalette();
  const input = container.querySelector("input");
  await act(async () => {
    input.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });
  assert.equal(calls.closed, 1);
  assert.equal(calls.navigated.length, 0);
});

test("ArrowDown presune aktivni polozku na dalsi vysledek", async () => {
  const { container } = await renderPalette();
  const input = container.querySelector("input");
  /* query 'a' matchne vice polozek - je z kam posouvat. */
  await act(async () => {
    typeQuery(input, "a");
  });
  const titlesOf = () =>
    [...container.querySelectorAll(".cmdk-item")].map((el) => ({
      title: el.textContent,
      active: el.classList.contains("is-active"),
    }));
  const before = titlesOf();
  assert.ok(before.length >= 2, "aspon 2 vysledky pro posun: " + before.length);
  const activeIdxBefore = before.findIndex((t) => t.active);
  assert.ok(activeIdxBefore >= 0, "nejaka polozka aktivni na zacatku");
  await act(async () => {
    input.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
  });
  const after = titlesOf();
  const activeIdxAfter = after.findIndex((t) => t.active);
  assert.equal(
    activeIdxAfter,
    (activeIdxBefore + 1) % after.length,
    `ArrowDown posune aktivni z ${activeIdxBefore} na dalsi (nebo wrap) - ne z ${activeIdxAfter}`
  );
  /* ArrowUp se vrati zpet. */
  await act(async () => {
    input.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
  });
  const final = titlesOf();
  assert.equal(final.findIndex((t) => t.active), activeIdxBefore, "ArrowUp se vrati na puvodni");
});
