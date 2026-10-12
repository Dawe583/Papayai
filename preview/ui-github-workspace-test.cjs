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
  onDisconnect: () => window.__githubCalls.push(["disconnect"])
};
window.__renderGitHub = (routeId, model, options = {}) => rootNode.render(
  <ThemeProvider theme={visionTheme}>
    <VisionUIControllerProvider>
      <GitHubWorkspace routeId={routeId} model={model} {...callbacks} {...options} />
    </VisionUIControllerProvider>
  </ThemeProvider>
);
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

const populatedModel = {
  connection: {
    state: "connected",
    statusText: "Runtime connection status",
    token: "must-never-render-this-token",
    accountLabel: "runtime-github-account",
    snapshotLabel: "Runtime saved snapshot",
    people: [{ id: "person-1", name: "Runtime person", statusLabel: "Connected", isCurrent: true }]
  },
  personal: {
    state: "ready",
    valueText: "Runtime contribution total",
    periodLabel: "Runtime year window",
    snapshotLabel: "Runtime personal snapshot",
    sourceLabel: "Runtime contribution source",
    gridLabel: "Runtime contribution grid description",
    metrics: [{ key: "active-days", label: "Runtime active days", valueText: "Runtime day count" }],
    cells: [{ id: "day-1", dateLabel: "Runtime day", valueText: "Runtime daily value", level: 2 }]
  },
  team: {
    state: "ready",
    windowLabel: "Runtime team window",
    snapshotLabel: "Runtime team snapshot",
    statusLabel: "Runtime team status",
    metrics: [{ key: "commits", label: "Runtime team commits", valueText: "Runtime commit total" }],
    people: [{ id: "member-1", name: "Runtime contributor", valueText: "Runtime person total" }],
    repositories: [{ id: "repo-1", name: "Runtime repository", valueText: "Runtime repository total", statusLabel: "Runtime repository state" }],
    queues: [{ id: "pull-requests", label: "Runtime pull requests", items: [{ id: "pr-1", title: "Runtime pull request", detail: "Runtime pull request detail", dateLabel: "Runtime pull request date" }], emptyText: "Runtime empty queue" }]
  }
};

const disconnectedModel = {
  connection: {
    state: "not-connected",
    statusText: "Runtime not-connected status",
    people: [{ id: "person-1", name: "Runtime member", statusLabel: "Not connected", isCurrent: true }]
  },
  personal: null,
  team: { state: "empty", emptyText: "Runtime empty team report" }
};

test("GitHubWorkspace renders supplied snapshot values and forwards route navigation", async t => {
  const { page, pageErrors } = await renderHarness(t);
  await page.evaluate(model => window.__renderGitHub("github", model), populatedModel);
  const workspace = page.getByRole("region", { name: "GitHub workspace" });
  await workspace.waitFor({ timeout: 5000 });
  for (const text of [
    "Runtime contribution total",
    "Runtime year window",
    "Runtime contribution source",
    "Runtime team window",
    "Runtime team status",
    "Runtime commit total",
    "Runtime contributor",
    "Runtime repository",
    "Runtime pull request"
  ]) {
    assert.equal(await workspace.getByText(text, { exact: true }).count(), 1, `Missing supplied GitHub text: ${text}`);
  }
  assert.equal(await workspace.getByRole("img", { name: "Runtime contribution grid description" }).count(), 1);
  assert.equal(await workspace.getByText("must-never-render-this-token", { exact: true }).count(), 0);
  await workspace.getByRole("button", { name: "Manage connection", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__githubCalls), [["navigate", "pripojeni"]]);
  assert.equal(await workspace.locator("a[href]").count(), 0, "The leaf must not create external GitHub links");
  assert.deepEqual(pageErrors, []);
});

test("GitHubWorkspace sends a password token only to the submit callback and clears the field", async t => {
  const { page, pageErrors } = await renderHarness(t);
  await page.evaluate(model => window.__renderGitHub("pripojeni", model), disconnectedModel);
  const workspace = page.getByRole("region", { name: "GitHub connection workspace" });
  await workspace.waitFor({ timeout: 5000 });
  assert.equal(await workspace.getByText("Runtime not-connected status", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("Runtime member, you", { exact: true }).count(), 1);

  const token = "temporary-test-token-do-not-display";
  const input = workspace.getByLabel("GitHub token", { exact: true });
  assert.equal(await input.getAttribute("type"), "password");
  assert.equal(await input.getAttribute("autocomplete"), "off");
  assert.equal(await input.getAttribute("placeholder"), null);
  await input.fill(token);
  await workspace.getByRole("button", { name: "Connect GitHub", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__githubCalls), [["connect", token]]);
  assert.equal(await input.inputValue(), "");
  assert.equal(await workspace.getByText(token, { exact: true }).count(), 0);
  assert.equal(await page.evaluate(() => document.body.innerText.includes("temporary-test-token-do-not-display")), false);
  assert.deepEqual(pageErrors, []);
});

test("GitHubWorkspace imports or disconnects only after an explicit connected-state action", async t => {
  const { page, pageErrors } = await renderHarness(t);
  await page.evaluate(model => window.__renderGitHub("pripojeni", model), populatedModel);
  const workspace = page.getByRole("region", { name: "GitHub connection workspace" });
  await workspace.waitFor({ timeout: 5000 });
  assert.equal(await workspace.getByText("runtime-github-account", { exact: true }).count(), 1);
  assert.equal(await workspace.getByRole("textbox", { name: "GitHub token" }).count(), 0);
  assert.deepEqual(await page.evaluate(() => window.__githubCalls), [], "Rendering must not start an import");

  await workspace.getByRole("button", { name: "Import data", exact: true }).click();
  await workspace.getByRole("button", { name: "Disconnect GitHub", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__githubCalls), [["import"], ["disconnect"]]);
  assert.deepEqual(pageErrors, []);
});

test("GitHubWorkspace uses the supplied empty state instead of invented zero totals", async t => {
  const { page, pageErrors } = await renderHarness(t);
  await page.evaluate(model => window.__renderGitHub("github", model), disconnectedModel);
  const workspace = page.getByRole("region", { name: "GitHub workspace" });
  await workspace.waitFor({ timeout: 5000 });
  assert.equal(await workspace.getByText("Runtime empty team report", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("0", { exact: true }).count(), 0);
  assert.deepEqual(pageErrors, []);
});
