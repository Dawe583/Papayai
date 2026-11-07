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
window.__microphoneHandler = async () => true;
window.__microphoneCalls = [];
window.__recognitions = [];
let microphoneEnabled = false;
let recentNotes = [];
delete window.SpeechRecognition;
delete window.webkitSpeechRecognition;
window.__installSpeechRecognition = () => {
  window.SpeechRecognition = class FakeSpeechRecognition {
    constructor() {
      this.started = false;
      this.stopped = false;
      this.aborted = false;
      window.__recognitions.push(this);
    }
    start() { this.started = true; }
    stop() {
      if (this.throwOnStop) throw new Error("stop failed");
      this.stopped = true;
      this.onend?.();
    }
    abort() { this.aborted = true; this.onend?.(); }
  };
};
window.__setMicrophonePreference = async enabled => {
  window.__microphoneCalls.push(enabled);
  const result = await window.__microphoneHandler(enabled);
  if (result !== false) microphoneEnabled = enabled;
  window.__renderCapture(recentNotes);
  return result;
};
window.__renderCapture = notes => {
  recentNotes = notes;
  rootNode.render(
    <ThemeProvider theme={visionTheme}>
      <VisionUIControllerProvider>
        <CaptureWorkspace
          recentNotes={recentNotes}
          microphoneEnabled={microphoneEnabled}
          onMicrophoneEnabledChange={window.__setMicrophonePreference}
          onCapture={text => {
            window.__captures.push(text);
            return window.__captureHandler(text);
          }}
          onOpenInbox={() => { window.__openInbox++; }}
        />
      </VisionUIControllerProvider>
    </ThemeProvider>
  );
};
window.__unmountCapture = () => rootNode.unmount();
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
  assert.equal(await workspace.getByText("Voice transcription isn't supported in this browser. You can still type.", { exact: true }).count(), 1);
  assert.equal(await workspace.getByRole("button", { name: "Enable microphone" }).count(), 0);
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

test("Capture requires explicit microphone opt-in and saves editable dictation only on submit", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const workspace = page.getByRole("region", { name: "Capture workspace" });
  const note = workspace.getByRole("textbox", { name: "Write a note" });
  await page.evaluate(() => {
    window.__installSpeechRecognition();
    window.__renderCapture([]);
  });
  await note.fill("Plan for tomorrow");
  await workspace.getByRole("button", { name: "Enable microphone" }).click();
  await workspace.getByText("Microphone transcription is enabled for this session.", { exact: true }).waitFor({ timeout: 5000 });
  assert.deepEqual(await page.evaluate(() => window.__microphoneCalls), [true]);

  await workspace.getByRole("button", { name: "Start voice capture" }).click();
  const settings = await page.evaluate(() => {
    const recognition = window.__recognitions[0];
    return { started: recognition.started, lang: recognition.lang, continuous: recognition.continuous, interimResults: recognition.interimResults };
  });
  assert.deepEqual(settings, { started: true, lang: "cs-CZ", continuous: true, interimResults: true });

  await page.evaluate(() => {
    const interim = Object.assign([{ transcript: "Call the client" }], { isFinal: false });
    window.__recognitions[0].onresult({ results: [interim] });
  });
  await page.waitForFunction(() => document.querySelector("#capture-note")?.value === "Plan for tomorrow\nCall the client", null, { timeout: 5000 });
  assert.equal(await note.inputValue(), "Plan for tomorrow\nCall the client");
  assert.equal(await note.isEditable(), false, "the draft must not race live recognition results");
  assert.deepEqual(await page.evaluate(() => window.__captures), [], "dictation must not save automatically");

  await page.evaluate(() => {
    const final = Object.assign([{ transcript: "Call the client before lunch" }], { isFinal: true });
    window.__recognitions[0].onresult({ results: [final] });
  });
  await page.waitForFunction(() => document.querySelector("#capture-note")?.value === "Plan for tomorrow\nCall the client before lunch", null, { timeout: 5000 });
  assert.equal(await note.inputValue(), "Plan for tomorrow\nCall the client before lunch");
  await workspace.getByRole("button", { name: "Stop voice capture" }).click();
  assert.equal(await note.isEditable(), true);
  await workspace.getByRole("button", { name: "Save to Inbox" }).click();
  await workspace.getByText("Saved to Inbox.", { exact: true }).waitFor({ timeout: 5000 });
  assert.deepEqual(await page.evaluate(() => window.__captures), ["Plan for tomorrow\nCall the client before lunch"]);
  assert.equal(await note.inputValue(), "");
  assert.deepEqual(pageErrors, []);
});

test("Capture keeps typed notes available after microphone denial", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const workspace = page.getByRole("region", { name: "Capture workspace" });
  const note = workspace.getByRole("textbox", { name: "Write a note" });
  await page.evaluate(() => {
    window.__installSpeechRecognition();
    window.__renderCapture([]);
  });
  await workspace.getByRole("button", { name: "Enable microphone" }).click();
  await note.fill("Typed fallback");
  await workspace.getByRole("button", { name: "Start voice capture" }).click();
  await page.evaluate(() => {
    const recognition = window.__recognitions[0];
    recognition.onerror({ error: "not-allowed" });
    recognition.onend();
  });
  await workspace.getByRole("alert").getByText("Microphone permission was denied. You can still type or change browser permissions.", { exact: true }).waitFor({ timeout: 5000 });
  assert.equal(await workspace.getByText("Dictation stopped. Review the editable draft before saving.", { exact: true }).count(), 0,
    "a browser end event after permission failure must not announce a successful stop");
  assert.equal(await note.inputValue(), "Typed fallback");
  assert.equal(await workspace.getByRole("button", { name: "Save to Inbox" }).isEnabled(), true);
  await workspace.getByRole("button", { name: "Save to Inbox" }).click();
  assert.deepEqual(await page.evaluate(() => window.__captures), ["Typed fallback"]);
  await note.fill("Typed after service error");
  await workspace.getByRole("button", { name: "Start voice capture" }).click();
  await page.evaluate(() => {
    const recognition = window.__recognitions[1];
    recognition.onerror({ error: "service-not-allowed" });
    recognition.onend();
  });
  await workspace.getByRole("alert").getByText("The browser speech service is unavailable. You can still type this note.", { exact: true }).waitFor({ timeout: 5000 });
  assert.equal(await workspace.getByText("Dictation stopped. Review the editable draft before saving.", { exact: true }).count(), 0);
  assert.equal(await note.inputValue(), "Typed after service error");
  await workspace.getByRole("button", { name: "Save to Inbox" }).click();
  assert.deepEqual(await page.evaluate(() => window.__captures), ["Typed fallback", "Typed after service error"]);
  assert.deepEqual(pageErrors, []);
});

test("Capture aborts and keeps the draft savable when browser stop throws", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const workspace = page.getByRole("region", { name: "Capture workspace" });
  const note = workspace.getByRole("textbox", { name: "Write a note" });
  await page.evaluate(() => {
    window.__installSpeechRecognition();
    window.__renderCapture([]);
  });
  await workspace.getByRole("button", { name: "Enable microphone" }).click();
  await note.fill("Draft remains savable");
  await workspace.getByRole("button", { name: "Start voice capture" }).click();
  await page.evaluate(() => { window.__recognitions[0].throwOnStop = true; });
  await workspace.getByRole("button", { name: "Stop voice capture" }).click();
  await workspace.getByRole("alert").getByText("Voice transcription could not stop cleanly. Your draft is still available.", { exact: true }).waitFor({ timeout: 5000 });
  assert.equal(await workspace.getByText("Listening in Czech. Stop to edit and save.", { exact: true }).count(), 0);
  assert.equal(await note.isEditable(), true);
  assert.equal(await workspace.getByRole("button", { name: "Save to Inbox" }).isEnabled(), true);
  assert.equal(await page.evaluate(() => window.__recognitions[0].aborted), true);
  await workspace.getByRole("button", { name: "Save to Inbox" }).click();
  assert.deepEqual(await page.evaluate(() => window.__captures), ["Draft remains savable"]);
  assert.deepEqual(pageErrors, []);
});

test("Capture aborts browser recognition when its workspace unmounts", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const workspace = page.getByRole("region", { name: "Capture workspace" });
  await page.evaluate(() => {
    window.__installSpeechRecognition();
    window.__renderCapture([]);
  });
  await workspace.getByRole("button", { name: "Enable microphone" }).click();
  await workspace.getByRole("button", { name: "Start voice capture" }).click();
  await page.evaluate(() => window.__unmountCapture());
  await page.waitForFunction(() => window.__recognitions[0].aborted === true);
  assert.deepEqual(pageErrors, []);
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
