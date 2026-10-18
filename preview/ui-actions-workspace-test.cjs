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
window.__renderActions = (model, mode = "dark") => flushSync(() => rootNode.render(
  <ThemeProvider theme={visionTheme(mode)}>
    <VisionUIControllerProvider>
      <ActionsWorkspace
        model={model}
        onOpenAction={id => window.__actionCalls.push(["open", id])}
        onFileInbox={ids => {
          window.__actionCalls.push(["file", ids]);
          return { status: "success", count: ids.length, undoAvailable: true, detail: \`Filed \${ids.length} visible Inbox notes.\` };
        }}
        onUndoInbox={() => {
          window.__actionCalls.push(["undo"]);
          return { status: "undone", changedData: true, detail: "The last Inbox filing was reversed." };
        }}
        onNavigate={route => window.__actionCalls.push(["navigate", route])}
      />
    </VisionUIControllerProvider>
  </ThemeProvider>
));
`;
const bundlePromise = build({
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

async function renderHarness(t, model, mode = "dark") {
  const bundle = await bundlePromise;
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage({ viewport: { width: 402, height: 874 } });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  const background = mode === "light" ? "#f4f6fb" : "#060b26";
  await page.setContent(`<!doctype html><html><body style="margin:0;background:${background}"><div id="root"></div></body></html>`);
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  await page.evaluate(({ data, colorMode }) => window.__renderActions(data, colorMode), { data: model, colorMode: mode });
  return { page, pageErrors };
}

const model = {
  state: "ready",
  inbox: {
    visibleCount: 2,
    withoutSuggestionCount: 1,
    ids: ["note-suggested", "note-unassigned"],
    items: [
      { id: "note-suggested", title: "A dated follow-up", detail: "Captured from a call", suggestionLabel: "Renewal", canFileSuggestion: true },
      { id: "note-unassigned", title: "A loose thought", detail: "", suggestionLabel: "", canFileSuggestion: false }
    ],
    canUndo: false,
    emptyText: "No Inbox notes are waiting."
  },
  actions: [
    { id: "capture", label: "Capture a note", detail: "Add a thought to Inbox.", route: "zapis", available: true },
    { id: "invoice", label: "Review invoicing", detail: "No current job is ready for invoice review.", route: "kasa", available: false }
  ],
  history: []
};
function luminance(color) {
  const channels = color.match(/\d+/g).slice(0, 3).map(Number).map(channel => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrastRatio(foreground, background) {
  const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test("Actions text meets normal-text contrast on light and dark canvases", async t => {
  for (const mode of ["light", "dark"]) {
    const { page, pageErrors } = await renderHarness(t, model, mode);
    const colors = await page.getByRole("region", { name: "Actions workspace" })
      .locator(".MuiTypography-root")
      .evaluateAll(elements => elements.map(element => ({
        text: element.textContent.trim(),
        color: getComputedStyle(element).color,
        background: getComputedStyle(document.body).backgroundColor
      })));
    const failing = colors
      .map(item => ({ ...item, ratio: contrastRatio(item.color, item.background) }))
      .filter(item => item.text && item.ratio < 4.5);
    assert.deepEqual(pageErrors, []);
    assert.deepEqual(failing, [], `Actions text must meet 4.5:1 on the ${mode} page canvas: ${JSON.stringify(failing)}`);
  }
});


test("Actions requires confirmation, files visible IDs, and reports the actual outcome", async t => {
  const { page, pageErrors } = await renderHarness(t, model);
  const workspace = page.getByRole("region", { name: "Actions workspace" });
  await workspace.waitFor({ timeout: 5000 });
  assert.equal(await workspace.getByText("A dated follow-up", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("A loose thought", { exact: true }).count(), 1);

  await workspace.getByRole("button", { name: "Review filing", exact: true }).click();
  assert.equal(await workspace.getByRole("alert").count(), 1);
  assert.deepEqual(await page.evaluate(() => window.__actionCalls), []);
  await workspace.getByRole("button", { name: "Cancel", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__actionCalls), []);

  await workspace.getByRole("button", { name: "Review filing", exact: true }).click();
  await workspace.getByRole("button", { name: "Confirm filing of 2", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__actionCalls), [["file", ["note-suggested", "note-unassigned"]]]);
  assert.equal(await workspace.getByRole("status").getByText("Filed 2 visible Inbox notes.", { exact: true }).count(), 1);

  await page.evaluate(nextModel => window.__renderActions({
    ...nextModel,
    inbox: { ...nextModel.inbox, canUndo: true },
    history: [{ id: "action-1", actionId: "file-inbox", outcome: "success", detail: "Filed 2 visible Inbox notes." }]
  }), model);
  await workspace.getByRole("button", { name: "Undo last filing", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__actionCalls), [
    ["file", ["note-suggested", "note-unassigned"]],
    ["undo"]
  ]);
  assert.equal(await workspace.getByText("The last Inbox filing was reversed.", { exact: true }).count(), 1);
  assert.deepEqual(pageErrors, []);
});

test("Actions opens only available route owners and labels session outcomes honestly", async t => {
  const modelWithHistory = {
    ...model,
    history: [{ id: "action-2", actionId: "report", outcome: "opened", detail: "Opened last week's report. No business data was changed." }]
  };
  const { page, pageErrors } = await renderHarness(t, modelWithHistory);
  const workspace = page.getByRole("region", { name: "Actions workspace" });
  assert.equal(await workspace.getByText("This session only", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("Opened last week's report. No business data was changed.", { exact: true }).count(), 1);
  assert.equal(await workspace.getByRole("button", { name: "Unavailable", exact: true }).isDisabled(), true);
  await workspace.getByRole("button", { name: "Open destination", exact: true }).click();
  await workspace.getByRole("button", { name: "Open Inbox", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__actionCalls), [["open", "capture"], ["navigate", "Inbox"]]);
  assert.equal(await page.getByText(/Team summary|Generic action/i).count(), 0);
  assert.deepEqual(pageErrors, []);
});
