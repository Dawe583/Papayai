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
      canFileSuggestion: true,
      suggestionId: "job-id",
      suggestionLabel: "001 Orchard"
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
    emptyText: "runtime people empty text"
  },
  openNote: {
    id: "open-entry-id",
    title: "runtime open note title",
    detail: "runtime open note detail",
    body: "runtime supplied full note",
    ownerId: "owner-one",
    ownerLabel: "Runtime owner one",
    ownerOptions: [
      { id: "", label: "Nobody" },
      { id: "owner-one", label: "Runtime owner one" },
      { id: "owner-two", label: "Runtime owner two" }
    ]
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
  destinationOptions: [{ id: "job-id", label: "001 Orchard" }],
  hasUndo: true,
  toast: { text: "runtime supplied status", undoable: true }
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
          onOpenNote={id => window.__inboxCalls.push(["open-note", id])}
          onChooseDestination={id => window.__inboxCalls.push(["choose-destination", id])}
          onFileDestination={(id, jobId) => window.__inboxCalls.push(["file-destination", id, jobId])}
          onFileSuggestion={id => window.__inboxCalls.push(["file-suggestion", id])}
          onClearNote={id => window.__inboxCalls.push(["clear-note", id])}
          onAssignOwner={(id, ownerId) => window.__inboxCalls.push(["assign-owner", id, ownerId])}
          onConfirmAll={visibleIds => window.__inboxCalls.push(["confirm-all", visibleIds])}
          onUndo={() => window.__inboxCalls.push(["undo"])}
        />
      </VisionUIControllerProvider>
    </ThemeProvider>
  );
}

window.__model = model;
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
  page.on("console", message => {
    if (message.type() === "error") pageErrors.push(message.text());
  });
  await page.setContent('<!doctype html><html><body><div id="root"></div></body></html>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  return { page, pageErrors };
}

test("InboxWorkspace renders supplied content and forwards keyboard and action callbacks", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const workspace = page.getByRole("region", { name: "Inbox workspace" });
  await workspace.waitFor({ timeout: 5000 });
  assert.deepEqual(pageErrors, [], `render errors: ${pageErrors.join("; ")}`);
  assert.equal(await workspace.getByRole("heading", { name: "Inbox", exact: true }).count(), 0,
    "the route shell owns the Inbox page title");
  const entriesList = workspace.getByRole("list", { name: "Inbox entries" });
  assert.equal(await workspace.getByText("runtime waiting value", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("runtime suggestion value", { exact: true }).count(), 1);
  assert.equal(await entriesList.getByText("runtime supplied detail", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("runtime source row", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("runtime destination row", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("runtime person row", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("runtime supplied full note", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("runtime supplied status", { exact: true }).count(), 1);
  assert.equal(await entriesList.count(), 1, "phone Inbox rows should remain readable without a sideways table");
  assert.equal(await entriesList.getByRole("listitem").count(), 1);
  assert.equal(await entriesList.getByRole("button", { name: "Open note runtime entry title", exact: true }).count(), 1);
  await page.setViewportSize({ width: 320, height: 720 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true,
    "the mobile Inbox list must not force page-level horizontal scrolling");
  assert.equal(await entriesList.evaluate(element => element.scrollWidth <= element.clientWidth), true,
    "mobile Inbox entries must stay inside the screen");
  await page.setViewportSize({ width: 768, height: 874 });
  assert.equal(await entriesList.isVisible(), true, "tablet widths should keep the compact Inbox list");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true,
    "tablet Inbox rows should not force page-level horizontal scrolling");
  await page.setViewportSize({ width: 1024, height: 874 });
  assert.equal(await entriesList.isVisible(), true, "narrow desktop widths should keep the compact Inbox list beside details");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true,
    "narrow desktop Inbox rows should not force page-level horizontal scrolling");
  await page.setViewportSize({ width: 1440, height: 900 });
  const inboxBounds = await workspace.getByRole("region", { name: "Inbox entries", exact: true }).boundingBox();
  const detailBounds = await workspace.getByRole("region", { name: "runtime open note title" }).boundingBox();
  assert.ok(inboxBounds && detailBounds, "the primary Inbox surface and selected note should both be visible");
  assert.equal(Math.round(inboxBounds.y), Math.round(detailBounds.y),
    "desktop Inbox should keep the entries and selected note in one working row");
  assert.ok(inboxBounds.x < detailBounds.x, "the entries table must lead the detail column");
  assert.ok(detailBounds.height <= inboxBounds.height,
    "the selected-note panel must not stretch past the Inbox table's working height");
  const entriesTable = workspace.getByRole("table", { name: "Inbox entries" });
  assert.equal(await entriesTable.count(), 1, "wide desktop Inbox entries must use the pinned Vision table-card pattern");
  assert.equal(await entriesTable.getByRole("row").count(), 2, "each visible note must occupy one table row");
  assert.deepEqual(await entriesTable.getByRole("columnheader").allTextContents(), ["Note", "Source", "Captured by", "Next action"],
    "wide layout should expose all Inbox fields");
  assert.equal(await entriesTable.getByRole("button", { name: "Open note runtime entry title", exact: true }).count(), 1);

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
  await draft.press("Enter");
  await workspace.getByRole("button", { name: "Assign owner for runtime open note title", exact: true }).click();
  const ownerDialog = page.getByRole("dialog", { name: "Assign Inbox owner" });
  await ownerDialog.getByRole("combobox", { name: "Owner" }).selectOption("owner-two");
  await ownerDialog.getByRole("button", { name: "Save assignment", exact: true }).click();
  await workspace.getByRole("button", { name: "Choose destination for runtime entry title", exact: true }).click();
  const destinationDialog = page.getByRole("dialog", { name: "Choose destination" });
  const renderedDialogs = await page.locator('[role="dialog"]').evaluateAll(nodes => nodes.map(node => ({
    label: node.getAttribute("aria-labelledby"),
    text: node.innerText
  })));
  assert.ok(renderedDialogs.some(dialog => dialog.label === "inbox-destination-dialog-title"),
    `destination callback: ${JSON.stringify(await page.evaluate(() => window.__inboxCalls.at(-1)))}; dialogs: ${JSON.stringify(renderedDialogs)}`);
  const destinationDialogText = await destinationDialog.innerText();
  assert.equal(await destinationDialog.locator("#inbox-destination-choice").count(), 1, destinationDialogText);
  await destinationDialog.locator("#inbox-destination-choice").selectOption("job-id");
  await destinationDialog.getByRole("button", { name: "File to job", exact: true }).click();
  await workspace.getByRole("button", { name: "File suggestion for runtime entry title", exact: true }).click();
  await workspace.getByRole("button", { name: "Clear runtime entry title from Inbox", exact: true }).click();
  const clearDialog = page.getByRole("dialog", { name: "Clear note?" });
  await clearDialog.getByRole("button", { name: "Clear note", exact: true }).click();
  await workspace.getByRole("button", { name: "Confirm all", exact: true }).click();
  const confirmDialog = page.getByRole("dialog", { name: "File all visible notes?" });
  await confirmDialog.getByRole("button", { name: "Confirm all", exact: true }).click();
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
    ["assign-owner", "open-entry-id", "owner-two"],
    ["choose-destination", "entry-id"],
    ["file-destination", "entry-id", "job-id"],
    ["file-suggestion", "entry-id"],
    ["clear-note", "entry-id"],
    ["confirm-all", ["entry-id"]],
    ["undo"]
  ]);
  assert.deepEqual(pageErrors, []);
});
test("Inbox capture controls stay inside its primary triage surface", async t => {
  const { page } = await renderHarness(t);
  const workspace = page.getByRole("region", { name: "Inbox workspace" });
  const inbox = workspace.getByRole("region", { name: "Inbox entries", exact: true });

  assert.equal(await inbox.getByRole("status", { name: "Inbox status" }).count(), 1);
  assert.equal(await inbox.getByRole("button", { name: "Capture", exact: true }).count(), 1);
  assert.equal(await inbox.getByRole("button", { name: "Write a note", exact: true }).count(), 1);
});

test("InboxWorkspace confirms only IDs in the currently visible model", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const allItems = [
    { id: "visible-note-id", title: "Visible note", canFileSuggestion: false },
    { id: "other-owner-note-id", title: "Other owner note", canFileSuggestion: false }
  ];
  await page.evaluate(items => window.__renderInbox({ ...window.__model, activeFilter: "everyone", items }), allItems);
  await page.evaluate(items => window.__renderInbox({ ...window.__model, activeFilter: "me", items }), [allItems[0]]);

  const workspace = page.getByRole("region", { name: "Inbox workspace" });
  const entriesList = workspace.getByRole("list", { name: "Inbox entries" });
  assert.equal(await entriesList.getByText("Visible note", { exact: true }).count(), 1);
  assert.equal(await entriesList.getByText("Other owner note", { exact: true }).count(), 0);
  await workspace.getByRole("button", { name: "Confirm all", exact: true }).click();
  const confirmDialog = page.getByRole("dialog", { name: "File all visible notes?" });
  await confirmDialog.getByRole("button", { name: "Confirm all", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__inboxCalls.at(-1)), ["confirm-all", ["visible-note-id"]]);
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
