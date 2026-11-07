"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");
const { build } = require("esbuild");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const harness = `
import React from "react";
import { createRoot } from "react-dom/client";
import * as ReactDOM from "react-dom";
import { ThemeProvider } from "@mui/material/styles";
import { VisionUIControllerProvider } from "context";
import { visionTheme } from "./preview/ui/theme.js";
import SettingsWorkspace from "./preview/ui/features/settings/SettingsWorkspace.jsx";

const rootNode = createRoot(document.getElementById("root"));
window.__settingsCalls = [];
const callbacks = {
  onSettingCommit: (key, value) => window.__settingsCalls.push(["commit", key, value]),
  onSettingChange: (key, value) => window.__settingsCalls.push(["setting", key, value]),
  onRuleChange: (key, enabled) => window.__settingsCalls.push(["rule", key, enabled]),
  onEditPerson: id => window.__settingsCalls.push(["person", id]),
  onSignOut: () => window.__settingsCalls.push(["sign-out"]),
  onDockSlotSelect: index => window.__settingsCalls.push(["dock", index]),
  onNavigate: route => window.__settingsCalls.push(["navigate", route]),
  onSyncNow: () => window.__settingsCalls.push(["sync"]),
  onAutomationTest: () => window.__settingsCalls.push(["automation"]),
  onExportBackup: () => window.__settingsCalls.push(["export"]),
  onRestoreBackup: file => window.__settingsCalls.push(["restore", file.name, file.type]),
  onImportInvoices: file => window.__settingsCalls.push(["invoices", file.name, file.type]),
  onRestoreSessionBackup: () => window.__settingsCalls.push(["session-restore"]),
  onEraseEverything: () => window.__settingsCalls.push(["erase"]),
  onSortCollections: (key, direction) => window.__settingsCalls.push(["sort", key, direction]),
  onCollectionPage: page => window.__settingsCalls.push(["page", page])
};
window.__renderSettings = (section, model, mode = "dark") => ReactDOM.flushSync(() => rootNode.render(
  <ThemeProvider theme={visionTheme(mode)}>
    <VisionUIControllerProvider>
      <SettingsWorkspace section={section} model={model} {...callbacks} />
    </VisionUIControllerProvider>
  </ThemeProvider>
));
`;

const bundlePromise = build({
  absWorkingDir: root,
  stdin: { contents: harness, resolveDir: root, sourcefile: "settings-workspace-harness.jsx", loader: "jsx" },
  bundle: true,
  write: false,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  alias: {
    assets: path.join(root, "preview/ui/vendor/vision-ui/src/assets"),
    components: path.join(root, "preview/ui/vendor/vision-ui/src/components"),
    context: path.join(root, "preview/ui/vendor/vision-ui/src/context"),
    examples: path.join(root, "preview/ui/vendor/vision-ui/src/examples")
  },
  jsx: "automatic",
  loader: { ".js": "jsx", ".png": "dataurl", ".woff2": "dataurl", ".css": "empty" },
  legalComments: "none"
});

const settingsModel = {
  settings: {
    finance: {
      balance: { value: "321000", asOf: "2026-10-10", note: "Runtime balance note" },
      personalDraw: "30000",
      taxMode: "pausalni",
      flatTax: "9984",
      reservePercent: "30",
      priceList: [{ type: "Web", label: "Web", value: "60000" }],
      vatLimit: "2000000",
      burnRows: [{ label: "Total", valueText: "Runtime burn total" }],
      runwayRows: [{ label: "Runway", valueText: "Runtime runway" }]
    },
    appearance: { skin: "auto", movingLight: true, liquidGlass: false },
    device: { interfaceSounds: false, haptics: true, hapticsAvailable: true, coverAtOpen: false, microphone: false },
    account: { signedIn: true, name: "Fixture signed-in account", email: "fixture@example.test" },
    people: [{ id: "fixture-person-1", name: "Fixture person", githubName: "fixture-github" }],
    dock: [{ label: "First from left", module: "Fixture module" }],
    sync: { available: true, rows: [{ label: "Sync state", valueText: "Runtime sync status" }], canSync: true },
    github: { rows: [{ label: "Connection", valueText: "Runtime GitHub status" }] },
    automation: { status: "Runtime automation status", result: "Runtime test result" },
    rules: [{ key: "R5", label: "Fixture rule", enabled: true }]
  },
  backup: {
    sinceText: "Runtime data period",
    counts: [
      { label: "Jobs", valueText: "Runtime jobs count" },
      { label: "Payments", valueText: "Runtime payments count" },
      { label: "Clients", valueText: "Runtime clients count" }
    ],
    sizeText: "Runtime backup size",
    sizePercent: 37,
    statusText: "Runtime backup status",
    invoiceImportAvailable: true,
    sessionBackupAvailable: true,
    groups: [{ name: "Fixture work group", countText: "Runtime group count", collections: [{ name: "Fixture nested collection", countText: "Runtime nested count" }] }],
    collections: [{ name: "Fixture collection", countText: "Runtime row count", group: "Fixture work group" }],
    sort: { key: "name", direction: "ascending" },
    collectionSummary: "Runtime collection summary",
    page: 1,
    pageCount: 2
  }
};

async function renderHarness(t) {
  const bundle = await bundlePromise;
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage({ viewport: { width: 402, height: 874 } });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setContent('<!doctype html><html><body><div id="root"></div></body></html>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  return { page, pageErrors };
}

test("SettingsWorkspace renders supplied settings and forwards setting callbacks", async t => {
  const { page, pageErrors } = await renderHarness(t);
  await page.evaluate(model => window.__renderSettings("settings", model), settingsModel);
  const workspace = page.getByRole("region", { name: "Settings workspace" });
  await workspace.waitFor({ timeout: 5000 });

  for (const text of [
    "Runtime balance note",
    "Runtime burn total",
    "Runtime runway",
    "Fixture signed-in account",
    "Runtime sync status",
    "Runtime GitHub status",
    "Runtime automation status",
    "Runtime jobs count",
    "Runtime backup status"
  ]) {
    assert.equal(await workspace.getByText(text, { exact: true }).count(), 1, `Missing supplied settings text: ${text}`);
  }
  assert.equal(await workspace.getByText("Fixture signed-in account", { exact: true }).count(), 1);
  assert.equal(await workspace.getByLabel("Web, from (CZK)", { exact: true }).inputValue(), "60000");
  assert.equal(await workspace.getByText("0", { exact: true }).count(), 0, "The leaf must not invent zero totals");

  await workspace.getByLabel("Account balance (CZK)", { exact: true }).fill("654321");
  await page.keyboard.press("Tab");
  await workspace.getByRole("radio", { name: "Tax prepayments", exact: true }).click();
  await workspace.getByLabel("Interface sounds", { exact: true }).click();
  await workspace.getByLabel("Fixture rule", { exact: true }).click();
  await workspace.getByRole("button", { name: "Open data and backup", exact: true }).click();
  await workspace.getByRole("button", { name: "Save backup", exact: true }).click();
  await workspace.getByRole("button", { name: "Sign out", exact: true }).click();

  assert.deepEqual(await page.evaluate(() => window.__settingsCalls), [
    ["commit", "zustatek", "654321"],
    ["commit", "zustatekKdy", "2026-10-10"],
    ["setting", "danovyRezim", "zalohy"],
    ["setting", "zvuk", true],
    ["rule", "R5", false],
    ["navigate", "data"],
    ["export"],
    ["sign-out"]
  ]);
  assert.deepEqual(pageErrors, []);
});

test("Settings labels float clear of populated field values", async t => {
  const { page } = await renderHarness(t);
  const workspace = page.getByRole("region", { name: "Settings workspace" });
  for (const mode of ["dark", "light"]) {
    await page.evaluate(({ model, mode }) => window.__renderSettings("settings", model, mode), { model: settingsModel, mode });
    await workspace.waitFor({ timeout: 5000 });

    const fields = await workspace.locator(".MuiTextField-root").evaluateAll(nodes => nodes.map(field => {
    const input = field.querySelector("input");
    const label = field.querySelector(".MuiInputLabel-root");
    if (!input || !label) return null;
    const inputRect = input.getBoundingClientRect();
    const labelRect = label.getBoundingClientRect();
    return {
      label: label.textContent.trim(),
      shrink: label.dataset.shrink,
      color: getComputedStyle(label).color,
      labelBottom: labelRect.bottom,
      inputTop: inputRect.top
    };
    }).filter(Boolean));

    assert.ok(fields.length >= 7, `Expected finance fields, got ${fields.length}`);
    const unreadable = fields.filter(field => field.color !== "rgb(203, 213, 225)");
    assert.deepEqual(unreadable, [], `${mode} field labels do not use the dark-surface text token: ${JSON.stringify(fields)}`);
    const accountBalance = workspace.getByLabel("Account balance (CZK)", { exact: true });
    await accountBalance.focus();
    const focusedColor = await accountBalance.evaluate(input => getComputedStyle(input.closest(".MuiFormControl-root").querySelector(".MuiInputLabel-root")).color);
    assert.equal(focusedColor, "rgb(203, 213, 225)", `${mode} focused label must keep its contrast token`);
    await accountBalance.evaluate(input => input.blur());
    const overlaps = fields.filter(field => field.shrink !== "true" || field.inputTop < field.labelBottom + 2);
    assert.deepEqual(overlaps, [], `${mode} field labels overlap their values: ${JSON.stringify(fields)}`);
  }
});

test("Data and backup forwards files, collection controls, and guarded erase", async t => {
  const { page, pageErrors } = await renderHarness(t);
  await page.evaluate(model => window.__renderSettings("data", model), settingsModel);
  const workspace = page.getByRole("region", { name: "Data and backup workspace" });
  await workspace.waitFor({ timeout: 5000 });
  assert.equal(await workspace.getByText("Fixture collection", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("Runtime collection summary", { exact: true }).count(), 1);
  assert.equal(await workspace.getByRole("progressbar", { name: "Backup size" }).getAttribute("aria-valuenow"), "37");

  await workspace.getByRole("button", { name: "Collection", exact: true }).click();
  await workspace.getByRole("button", { name: "Next page", exact: true }).click();
  await workspace.locator('input[aria-label="Backup file to restore"]').setInputFiles({
    name: "fixture-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}")
  });
  await workspace.locator('input[aria-label="Invoice export from Fakturoid"]').setInputFiles({
    name: "fixture-invoices.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}")
  });
  await workspace.getByRole("button", { name: "Restore previous session backup", exact: true }).click();
  await workspace.getByRole("button", { name: "Save backup", exact: true }).click();

  assert.deepEqual(await page.evaluate(() => window.__settingsCalls), [
    ["sort", "name", "descending"],
    ["page", 2],
    ["restore", "fixture-backup.json", "application/json"],
    ["invoices", "fixture-invoices.json", "application/json"],
    ["session-restore"],
    ["export"]
  ]);

  await workspace.getByRole("button", { name: "Erase everything", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Erase everything" });
  await dialog.waitFor({ timeout: 5000 });
  const hold = dialog.getByRole("button", { name: "Hold to erase", exact: true });
  assert.equal(await hold.isDisabled(), true);
  await dialog.getByRole("checkbox", { name: "I understand this cannot be undone", exact: true }).check();
  assert.equal(await hold.isEnabled(), true);
  await hold.click();
  assert.deepEqual(await page.evaluate(() => window.__settingsCalls.slice(-1)), [["export"]], "A short click must not erase data");
  await page.keyboard.press("Escape");
  await page.getByRole("dialog", { name: "Erase everything" }).waitFor({ state: "hidden", timeout: 5000 });
  assert.deepEqual(pageErrors, []);
});
