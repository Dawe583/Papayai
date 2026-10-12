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
import InboxWorkspace from "./preview/ui/features/inbox/InboxWorkspace.jsx";

const model = {
  activeFilter: "me",
  filterOptions: [
    { value: "me", label: "Me" },
    { value: "everyone", label: "Everyone" }
  ],
  metrics: [
    { label: "Waiting", valueText: "runtime waiting value" },
    { label: "Suggested destinations", valueText: "runtime suggestion value" }
  ],
  items: [
    {
      id: "entry-id",
      title: "runtime entry title",
      detail: "runtime supplied detail",
      sourceLabel: "runtime source label",
      ownerInitial: "X",
      canFileSuggestion: true
    }
  ],
  emptyState: null,
  sourceSummary: {
    rows: [{ label: "runtime source row", valueText: "runtime source value" }],
    emptyText: "runtime source empty text"
  },
  destinationSummary: {
    rows: [{ label: "runtime destination row", valueText: "runtime destination value" }],
    emptyText: "runtime destination empty text"
  },
  peopleSummary: {
    rows: [{ label: "runtime person row", valueText: "runtime person value" }],
    emptyText: "runtime person empty text"
  },
  openNote: {
    id: "open-entry-id",
    title: "runtime open note title",
    detail: "runtime open note detail",
    body: "runtime supplied full note",
    ownerLabel: "runtime owner label"
  },
  manualNote: {
    open: false,
    draft: "",
    ownerId: "",
    ownerOptions: [
      { id: "", label: "Nobody" },
      { id: "owner-one", label: "Runtime owner one" },
      { id: "owner-two", label: "Runtime owner two" }
    ]
  },
  canConfirmAll: true,
  toast: { text: "runtime supplied status" }
};

const rootNode = createRoot(document.getElementById("root"));
window.__inboxCalls = [];
let activeModel = model;

function renderInbox(nextModel) {
  activeModel = nextModel;
  rootNode.render(
    <ThemeProvider theme={visionTheme}>
      <VisionUIControllerProvider>
        <InboxWorkspace
          model={activeModel}
          onFilterChange={value => {
            window.__inboxCalls.push(["filter", value]);
            renderInbox({ ...activeModel, activeFilter: value });
          }}
          onCapture={() => window.__inboxCalls.push(["capture"])}
          onToggleManualNote={() => {
            const open = !activeModel.manualNote.open;
            window.__inboxCalls.push(["toggle-manual-note", open]);
            renderInbox({ ...activeModel, manualNote: { ...activeModel.manualNote, open } });
          }}
          onDraftChange={draft => {
            window.__inboxCalls.push(["draft", draft]);
            renderInbox({ ...activeModel, manualNote: { ...activeModel.manualNote, draft } });
          }}
          onManualOwnerChange={ownerId => {
            window.__inboxCalls.push(["owner", ownerId]);
            renderInbox({ ...activeModel, manualNote: { ...activeModel.manualNote, ownerId } });
          }}
          onSubmitManualNote={input => window.__inboxCalls.push(["submit-note", input])}
          onChooseDestination={id => window.__inboxCalls.push(["choose-destination", id])}
          onFileSuggestion={id => window.__inboxCalls.push(["file-suggestion", id])}
          onClearNote={id => window.__inboxCalls.push(["clear-note", id])}
          onAssignOwner={id => window.__inboxCalls.push(["assign-owner", id])}
          onConfirmAll={() => window.__inboxCalls.push(["confirm-all"])}
          onUndo={() => window.__inboxCalls.push(["undo"])}
        />
      </VisionUIControllerProvider>
    </ThemeProvider>
  );
}

window.__renderInbox = renderInbox;
renderInbox(model);
`;

async function renderHarness(t) {
  const bundle = await build({
    absWorkingDir: root,
    stdin: { contents: harness, resolveDir: root, sourcefile: "inbox-workspace-harness.jsx", loader: "jsx" },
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
  await page.setContent('<!doctype html><html><body><div id="root"></div></body></html>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  return { page, pageErrors };
}

test("InboxWorkspace renders supplied content and forwards keyboard and action callbacks", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const workspace = page.getByRole("region", { name: "Inbox workspace" });
  await workspace.waitFor({ timeout: 5000 });
  assert.equal(await workspace.getByRole("heading", { name: "Inbox", exact: true }).count(), 1);
  assert.equal(await workspace.getByText("runtime waiting value", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("runtime suggestion value", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("runtime supplied detail", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("runtime source row", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("runtime destination row", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("runtime person row", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("runtime supplied full note", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("runtime supplied status", { exact: true }).count(), 1);

  const filters = workspace.getByRole("group", { name: "Inbox view filter" });
  const me = filters.getByRole("radio", { name: "Me", exact: true });
  const everyone = filters.getByRole("radio", { name: "Everyone", exact: true });
  await everyone.click();
  await me.focus();
  await me.press("ArrowRight");
  assert.equal(await everyone.getAttribute("aria-checked"), "true");
  await everyone.press("ArrowDown");
  assert.equal(await me.getAttribute("aria-checked"), "true");
  await everyone.press("ArrowUp");
  assert.equal(await me.getAttribute("aria-checked"), "true");
  await me.press("ArrowUp");
  assert.equal(await everyone.getAttribute("aria-checked"), "true");
  await everyone.press("ArrowLeft");
  assert.equal(await me.getAttribute("aria-checked"), "true");
  await everyone.click();

  await workspace.getByRole("button", { name: "Capture", exact: true }).click();
  await workspace.getByRole("button", { name: "Write a note", exact: true }).click();
  const draft = workspace.getByRole("textbox", { name: "New note", exact: true });
  await draft.fill("  Draft text  ");
  await workspace.getByRole("combobox", { name: "Who captured this note", exact: true }).selectOption("owner-two");
  await workspace.getByRole("button", { name: "Send note", exact: true }).click();
  await workspace.getByRole("button", { name: "Assign owner for runtime open note title", exact: true }).click();
  await workspace.getByRole("button", { name: "Choose destination for runtime entry title", exact: true }).click();
  await workspace.getByRole("button", { name: "File suggestion for runtime entry title", exact: true }).click();
  await workspace.getByRole("button", { name: "Clear runtime entry title from Inbox", exact: true }).click();
  await workspace.getByRole("button", { name: "Confirm all", exact: true }).click();
  await workspace.getByRole("button", { name: "Undo", exact: true }).click();

  assert.deepEqual(await page.evaluate(() => window.__inboxCalls), [
    ["filter", "everyone"],
    ["filter", "everyone"],
    ["filter", "me"],
    ["filter", "me"],
    ["filter", "everyone"],
    ["filter", "me"],
    ["filter", "everyone"],
    ["capture"],
    ["toggle-manual-note", true],
    ["draft", "  Draft text  "],
    ["owner", "owner-two"],
    ["submit-note", { text: "Draft text", ownerId: "owner-two" }],
    ["assign-owner", "open-entry-id"],
    ["choose-destination", "entry-id"],
    ["file-suggestion", "entry-id"],
    ["clear-note", "entry-id"],
    ["confirm-all"],
    ["undo"]
  ]);
  assert.deepEqual(pageErrors, []);
});

test("InboxWorkspace renders only the runtime supplied empty state", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const emptyModel = {
    activeFilter: "me",
    filterOptions: [],
    metrics: [],
    items: [],
    emptyState: { title: "runtime empty title", description: "runtime empty description" },
    sourceSummary: { rows: [], emptyText: "runtime source empty text" },
    destinationSummary: { rows: [], emptyText: "runtime destination empty text" },
    peopleSummary: { rows: [], emptyText: "runtime people empty text" },
    openNote: null,
    manualNote: { open: false, draft: "", ownerId: "", ownerOptions: [] },
    canConfirmAll: false,
    toast: null
  };
  await page.evaluate(nextModel => window.__renderInbox(nextModel), emptyModel);
  const workspace = page.getByRole("region", { name: "Inbox workspace" });
  await workspace.getByText("runtime empty title", { exact: true }).waitFor({ timeout: 5000 });
  assert.equal(await workspace.getByText("runtime empty description", { exact: true }).count(), 1);
  assert.equal(await workspace.getByRole("button", { name: "Choose destination for runtime entry title", exact: true }).count(), 0);
  assert.equal(await workspace.getByRole("button", { name: "Confirm all", exact: true }).count(), 0);
  assert.equal(await workspace.getByText("runtime source empty text", { exact: true }).count(), 1);
  assert.deepEqual(pageErrors, []);
});
