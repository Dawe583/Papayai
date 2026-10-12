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
import ActionsWorkspace from "./preview/ui/features/actions/ActionsWorkspace.jsx";

const rootNode = createRoot(document.getElementById("root"));
window.__actionCalls = [];
window.__renderActions = ({ actionState, enabledActions = [] } = {}) => {
  const callbackNames = {
    capture: "capture",
    inbox: "inbox",
    job: "job",
    invoice: "invoice",
    report: "report"
  };
  const callbacks = Object.fromEntries(Object.entries(callbackNames)
    .filter(([key]) => enabledActions.includes(key))
    .map(([key, name]) => [key, (...args) => window.__actionCalls.push([name, args])]));
  flushSync(() => rootNode.render(
    <ThemeProvider theme={visionTheme}>
      <VisionUIControllerProvider>
        <ActionsWorkspace
          actionState={actionState}
          onCapture={callbacks.capture}
          onFileInbox={callbacks.inbox}
          onNewJob={callbacks.job}
          onInvoiceCandidate={callbacks.invoice}
          onWeeklyReport={callbacks.report}
        />
      </VisionUIControllerProvider>
    </ThemeProvider>
  ));
};
window.__renderActions();
`;

async function renderHarness(t) {
  const bundle = await build({
    absWorkingDir: root,
    stdin: { contents: harness, resolveDir: root, sourcefile: "actions-harness.jsx", loader: "jsx" },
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
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage({ viewport: { width: 402, height: 874 } });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setContent('<!doctype html><html><body style="margin:0"><div id="root"></div></body></html>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  return { page, pageErrors };
}

test("ActionsWorkspace keeps each quick action unavailable until its parent enables it", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const workspace = page.getByRole("region", { name: "Actions workspace" });
  await workspace.waitFor({ timeout: 5000 });
  assert.equal(await workspace.getByRole("heading", { name: "Actions", exact: true }).count(), 1);
  assert.equal(await workspace.getByRole("listitem").count(), 5);

  const names = ["Capture note", "File Inbox", "Create job", "Open invoice candidate", "Open weekly report"];
  for (const name of names) {
    assert.equal(await workspace.getByRole("button", { name, exact: true }).isDisabled(), true);
  }
  assert.equal(await workspace.getByText("Unavailable.", { exact: true }).count(), 5);
  assert.deepEqual(pageErrors, []);
});

test("ActionsWorkspace keeps a supplied available state disabled without its parent callback", async t => {
  const { page } = await renderHarness(t);
  const workspace = page.getByRole("region", { name: "Actions workspace" });
  const actionState = { capture: { available: true, detail: "A note is ready to capture." } };
  await page.evaluate(actionState => window.__renderActions({ actionState }), actionState);
  assert.equal(await workspace.getByRole("button", { name: "Capture note", exact: true }).isDisabled(), true);
  const capture = workspace.getByRole("listitem").filter({ hasText: "Capture note" });
  assert.equal(await capture.getByText("Unavailable.", { exact: true }).count(), 1);
});

test("ActionsWorkspace forwards Inbox filing only when its parent enables the action", async t => {
  const { page } = await renderHarness(t);
  const workspace = page.getByRole("region", { name: "Actions workspace" });
  const actionState = { inbox: { available: true, detail: "Parent confirmed Inbox entries can be filed." } };
  await page.evaluate(actionState => window.__renderActions({ actionState, enabledActions: ["inbox"] }), actionState);
  await workspace.getByRole("button", { name: "File Inbox", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__actionCalls), [["inbox", []]]);
});

test("ActionsWorkspace renders supplied states and calls only enabled parent actions", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const workspace = page.getByRole("region", { name: "Actions workspace" });
  const actionState = {
    capture: { available: true, detail: "A note is ready to capture." },
    inbox: { available: false, unavailableReason: "Inbox filing is unavailable." },
    job: { available: true, detail: "Create a job from the parent form." },
    invoice: { available: true, detail: "Parent supplied invoice candidate.", jobId: "job-candidate-id" },
    report: { available: true, detail: "Parent supplied weekly range.", period: "2026-10-05/2026-10-11" }
  };
  await page.evaluate(actionState => window.__renderActions({
    actionState,
    enabledActions: ["capture", "job", "invoice", "report"]
  }), actionState);

  assert.equal(await workspace.getByText("A note is ready to capture.", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("Inbox filing is unavailable.", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("Parent supplied invoice candidate.", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("Parent supplied weekly range.", { exact: true }).count(), 1);
  assert.equal(await workspace.getByRole("button", { name: "File Inbox", exact: true }).isDisabled(), true);

  for (const name of ["Capture note", "Create job", "Open invoice candidate", "Open weekly report"]) {
    await workspace.getByRole("button", { name, exact: true }).click();
  }
  assert.deepEqual(await page.evaluate(() => window.__actionCalls), [
    ["capture", []],
    ["job", []],
    ["invoice", ["job-candidate-id"]],
    ["report", ["2026-10-05/2026-10-11"]]
  ]);

  const missingValueState = {
    ...actionState,
    invoice: { available: true, detail: "Parent supplied invoice candidate." }
  };
  await page.evaluate(actionState => window.__renderActions({
    actionState,
    enabledActions: ["invoice"]
  }), missingValueState);
  assert.equal(await workspace.getByRole("button", { name: "Open invoice candidate", exact: true }).isDisabled(), true);
  assert.deepEqual(pageErrors, []);
});
