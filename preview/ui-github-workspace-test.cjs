"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");
const { build } = require("esbuild");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const harness = `
import React from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { VisionUIControllerProvider } from "context";
import { visionTheme } from "./preview/ui/theme.js";
import GitHubWorkspace from "./preview/ui/features/integrations/GitHubWorkspace.jsx";

const rootNode = createRoot(document.getElementById("root"));
window.__githubCalls = [];
const callbacks = {
  onNavigate: route => window.__githubCalls.push(["navigate", route]),
  onConnect: token => window.__githubCalls.push(["connect", token]),
  onImport: () => window.__githubCalls.push(["import"]),
  onDisconnect: confirmed => {
    window.__githubCalls.push(["disconnect", confirmed]);
    return { status: "disconnected", snapshotRetained: true };
  }
};
window.__renderGitHub = (routeId, model) => flushSync(() => rootNode.render(
  <ThemeProvider theme={visionTheme}>
    <VisionUIControllerProvider>
      <GitHubWorkspace routeId={routeId} model={model} {...callbacks} />
    </VisionUIControllerProvider>
  </ThemeProvider>
));
`;
const bundlePromise = build({
  absWorkingDir: root,
  stdin: { contents: harness, resolveDir: root, sourcefile: "github-workspace-harness.jsx", loader: "jsx" },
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

async function renderHarness(t, routeId, model) {
  const bundle = await bundlePromise;
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage({ viewport: { width: 402, height: 874 } });
  page.setDefaultTimeout(5000);
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setContent('<!doctype html><html><body><div id="root"></div></body></html>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  await page.evaluate(({ routeId, model }) => window.__renderGitHub(routeId, model), { routeId, model });
  return { page, pageErrors };
}

const connectedModel = {
  state: "ready",
  busy: false,
  busyLabel: "",
  error: "",
  notice: "",
  readOnlyLabel: "Papayai only reads GitHub data.",
  snapshotStorageLabel: "The contribution snapshot uses Papayai's normal data layer. The GitHub token stays local.",
  connection: {
    state: "connected",
    severity: "success",
    statusText: "GitHub is connected on this device.",
    accountLabel: "account-name",
    snapshotLabel: "Imported Oct 9, 2026.",
    storageLabel: "The token stays on this device."
  },
  personal: {
    state: "ready",
    totalLabel: "At least 17 known commits",
    periodLabel: "Jan 1, 2026 to Oct 9, 2026",
    snapshotLabel: "Imported Oct 9, 2026.",
    sourceLabel: "Partial lower bound from accessible repository commits. Missing days remain unknown.",
    gridLabel: "Personal GitHub activity, 2 known days, 17 commits.",
    days: 2,
    metrics: [
      { key: "active-days", label: "Active days", valueText: "2" },
      { key: "known-days", label: "Days with data", valueText: "2" },
      { key: "repositories", label: "Repositories in snapshot", valueText: "1" },
      { key: "missing-days", label: "Days unavailable", valueText: "0" }
    ],
    cells: [
      { id: "2026-10-08", dateLabel: "2026-10-08, 17 commits", level: 3, unknown: false },
      { id: "2026-10-09", dateLabel: "2026-10-09, No data", level: 0, unknown: true }
    ],
    repositories: [{ id: "account/repo", name: "account/repo", language: "JavaScript", commits: 17, statusLabel: "Available" }],
    languages: [{ id: "JavaScript", name: "JavaScript", repositoryCount: 1 }]
  }
};

const disconnectedModel = {
  state: "ready",
  busy: false,
  error: "",
  notice: "",
  snapshotStorageLabel: "Credentials are not synced.",
  connection: {
    state: "not-connected",
    severity: "warning",
    statusText: "GitHub is not connected on this device.",
    accountLabel: "",
    snapshotLabel: "No personal snapshot has been imported.",
    storageLabel: "The token stays in this device's local storage and is never added to Papayai backups or sync."
  },
  personal: { state: "empty", emptyText: "No personal GitHub snapshot has been imported." }
};

test("GitHub shows a personal snapshot only and routes to connection controls", async t => {
  const { page, pageErrors } = await renderHarness(t, "github", connectedModel);
  const workspace = page.getByRole("region", { name: "GitHub workspace" });
  await workspace.waitFor({ timeout: 5000 });
  for (const text of ["At least 17 known commits", "Jan 1, 2026 to Oct 9, 2026", "account/repo", "JavaScript"]) {
    assert.equal(await workspace.getByText(text, { exact: true }).count(), 1, `Missing GitHub snapshot data: ${text}`);
  }
  assert.equal(await workspace.getByText("Partial lower bound from accessible repository commits. Missing days remain unknown.", { exact: false }).count(), 1);
  assert.equal(await workspace.getByRole("img", { name: connectedModel.personal.gridLabel }).count(), 1);
  await workspace.getByRole("button", { name: "Manage connection", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__githubCalls), [["navigate", "Connections"]]);
  assert.equal(await page.locator("a[href]").count(), 0);
  const text = await page.locator("body").innerText();
  for (const forbidden of ["Team", "People", "Pull requests", "must-never-render-this-token"]) assert.equal(text.includes(forbidden), false);
  assert.deepEqual(pageErrors, []);
});

test("GitHub token field is password-only, clears on submit, and never renders the value", async t => {
  const { page, pageErrors } = await renderHarness(t, "pripojeni", disconnectedModel);
  const workspace = page.getByRole("region", { name: "GitHub connection workspace" });
  await workspace.waitFor({ timeout: 5000 });
  const token = "temporary-test-token-do-not-display";
  const input = workspace.getByLabel("GitHub token", { exact: false });
  assert.equal(await input.getAttribute("type"), "password");
  assert.equal(await input.getAttribute("autocomplete"), "off");
  await input.fill(token);
  await workspace.getByRole("button", { name: "Verify and connect", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__githubCalls), [["connect", token]]);
  assert.equal(await input.inputValue(), "");
  assert.equal((await page.locator("body").innerText()).includes(token), false);
  assert.deepEqual(pageErrors, []);
});

test("GitHub import is explicit and disconnect requires confirmation while preserving the snapshot", async t => {
  const { page, pageErrors } = await renderHarness(t, "pripojeni", connectedModel);
  const workspace = page.getByRole("region", { name: "GitHub connection workspace" });
  await workspace.waitFor({ timeout: 5000 });
  assert.equal(await workspace.getByRole("textbox", { name: "GitHub token" }).count(), 0);
  assert.deepEqual(await page.evaluate(() => window.__githubCalls), []);

  await workspace.getByRole("button", { name: "Import personal snapshot", exact: true }).click();
  await workspace.getByRole("button", { name: "Disconnect this device", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__githubCalls), [["import"]]);
  assert.equal(await workspace.getByText(/The imported Papayai snapshot remains/).count(), 1);
  await workspace.getByRole("button", { name: "Confirm disconnect", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__githubCalls), [["import"], ["disconnect", true]]);
  assert.equal(await workspace.getByText("The device token was removed. The Papayai snapshot remains.", { exact: true }).count(), 1);
  assert.deepEqual(pageErrors, []);
});

test("GitHub empty snapshot stays empty instead of inventing totals", async t => {
  const { page, pageErrors } = await renderHarness(t, "github", disconnectedModel);
  const workspace = page.getByRole("region", { name: "GitHub workspace" });
  await workspace.waitFor({ timeout: 5000 });
  assert.equal(await workspace.getByText("No personal GitHub snapshot has been imported.", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("0", { exact: true }).count(), 0);
  assert.deepEqual(pageErrors, []);
});
