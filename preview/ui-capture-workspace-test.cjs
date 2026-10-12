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
import CaptureWorkspace from "./preview/ui/features/capture/CaptureWorkspace.jsx";

const rootNode = createRoot(document.getElementById("root"));
window.__captures = [];
window.__openInbox = 0;
window.__captureHandler = async () => "capture-id";
window.__renderCapture = recentNotes => rootNode.render(
  <ThemeProvider theme={visionTheme}>
    <VisionUIControllerProvider>
      <CaptureWorkspace
        recentNotes={recentNotes}
        onCapture={text => {
          window.__captures.push(text);
          return window.__captureHandler(text);
        }}
        onOpenInbox={() => { window.__openInbox++; }}
      />
    </VisionUIControllerProvider>
  </ThemeProvider>
);
window.__renderCapture([]);
`;

async function renderHarness(t) {
  const bundle = await build({
    absWorkingDir: root,
    stdin: { contents: harness, resolveDir: root, sourcefile: "capture-harness.jsx", loader: "jsx" },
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
  const page = await browser.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setContent('<!doctype html><html><body><div id="root"></div></body></html>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  return { page, pageErrors };
}

test("Capture accepts a trimmed note and only shows supplied recent notes", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const workspace = page.getByRole("region", { name: "Capture workspace" });
  await workspace.waitFor({ timeout: 5000 });
  const note = workspace.getByRole("textbox", { name: "Write a note" });
  const save = workspace.getByRole("button", { name: "Save to Inbox" });
  assert.equal(await save.isDisabled(), true);
  assert.equal(await workspace.getByText("No recent captures yet.", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("Voice capture is not available yet.", { exact: true }).count(), 1);
  await note.fill("  A note to remember  ");
  assert.equal(await save.isEnabled(), true);
  await save.click();
  await workspace.getByText("Saved to Inbox.", { exact: true }).waitFor({ timeout: 5000 });
  assert.deepEqual(await page.evaluate(() => window.__captures), ["A note to remember"]);
  assert.equal(await note.inputValue(), "");
  await workspace.getByRole("button", { name: "Open Inbox" }).click();
  assert.equal(await page.evaluate(() => window.__openInbox), 1);
  assert.deepEqual(pageErrors, []);

  await page.evaluate(() => window.__renderCapture([
    { id: "note-1", text: "Existing note", capturedLabel: "Today" }
  ]));
  const existingNote = workspace.getByText("Existing note", { exact: true });
  await existingNote.waitFor({ timeout: 5000 });
  assert.equal(await existingNote.count(), 1);
  assert.equal(await workspace.getByText("Today", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("No recent captures yet.", { exact: true }).count(), 0);
});

test("Capture keeps the draft and reports failure while saving", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const workspace = page.getByRole("region", { name: "Capture workspace" });
  const note = workspace.getByRole("textbox", { name: "Write a note" });
  await note.fill("Keep this draft");
  await page.evaluate(() => {
    window.__captureHandler = () => new Promise(resolve => { window.__releaseCapture = resolve; });
  });
  await workspace.getByRole("button", { name: "Save to Inbox" }).click();
  const saving = workspace.getByRole("button", { name: "Saving..." });
  await saving.waitFor({ timeout: 5000 });
  assert.equal(await saving.isDisabled(), true);
  await page.evaluate(() => window.__releaseCapture("capture-id"));
  await workspace.getByText("Saved to Inbox.", { exact: true }).waitFor({ timeout: 5000 });
  assert.equal(await note.inputValue(), "");

  await page.evaluate(() => { window.__captureHandler = async () => { throw new Error("offline"); }; });
  await note.fill("Keep me after failure");
  await workspace.getByRole("button", { name: "Save to Inbox" }).click();
  await workspace.getByRole("alert").getByText("Note could not be saved. Try again.", { exact: true }).waitFor({ timeout: 5000 });
  assert.equal(await note.inputValue(), "Keep me after failure");
  assert.deepEqual(pageErrors, []);
});
