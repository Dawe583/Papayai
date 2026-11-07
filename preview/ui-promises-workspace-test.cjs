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
import PromisesWorkspace from "./preview/ui/features/work/PromisesWorkspace.jsx";

function dateAtOffset(offset) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

const model = {
  ownerFilter: "mine",
  canFilterEveryone: true,
  owners: [{ id: "owner-id", label: "owner" }],
  clients: [{ id: "client-id", label: "client" }],
  dateOptions: [
    { value: dateAtOffset(0), label: "Today" },
    { value: dateAtOffset(1), label: "Tomorrow" },
    { value: dateAtOffset(3), label: "In three days" },
    { value: dateAtOffset(7), label: "In a week" }
  ],
  metrics: [
    { label: "Due today", valueText: "0" },
    { label: "Overdue", valueText: "0" },
    { label: "This week", valueText: "0" },
    { label: "Completed", valueText: "0" }
  ],
  rows: [{
    id: "promise-id",
    text: "text",
    clientId: "client-id",
    clientName: "client",
    liveJobCount: 0,
    dueDate: dateAtOffset(0),
    dueLabel: "today",
    dueTone: "attention",
    ownerId: "",
    ownerLabel: "Nobody",
    completed: false
  }],
  todayQueue: {
    rows: [{ clientId: "today-client-id", clientName: "client", statusLabel: "Today", reasonText: "detail" }],
    buckets: [
      { label: "Overdue", valueText: "0" },
      { label: "Today", valueText: "0" },
      { label: "This week", valueText: "0" },
      { label: "Later", valueText: "0" }
    ],
    nextSteps: [{ clientId: "client-id", clientName: "client", stepText: "text", dueLabel: "tomorrow" }],
    emptyText: "No follow-ups due today.",
    emptyNextStepsText: "No next step scheduled."
  }
};

const rootNode = createRoot(document.getElementById("root"));
window.__promiseCalls = [];
window.__renderPromises = nextModel => {
  window.__lastPromiseModel = nextModel;
  return rootNode.render(
    <ThemeProvider theme={visionTheme}>
    <VisionUIControllerProvider>
      <PromisesWorkspace
        model={nextModel}
        onOwnerFilterChange={filter => window.__promiseCalls.push(["filter", filter])}
        onCreatePromise={input => { window.__promiseCalls.push(["create", input]); return "created-id"; }}
        onTogglePromise={id => { window.__promiseCalls.push(["toggle", id]); return true; }}
        onAssignPromiseOwner={(id, ownerId) => { window.__promiseCalls.push(["assign", id, ownerId]); return true; }}
        onReschedulePromise={(id, dueDate) => { window.__promiseCalls.push(["reschedule", id, dueDate]); return true; }}
        onNavigate={(route, id) => window.__promiseCalls.push(["navigate", route, id])}
      />
    </VisionUIControllerProvider>
    </ThemeProvider>
  );
};
window.__promiseDateAtOffset = dateAtOffset;
window.__renderPromises(model);
`;

async function renderHarness(t) {
  const bundle = await build({
    absWorkingDir: root,
    stdin: { contents: harness, resolveDir: root, sourcefile: "promises-harness.jsx", loader: "jsx" },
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

test("PromisesWorkspace keeps promise actions separate from the client follow-up queue", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const workspace = page.getByRole("region", { name: "Promises workspace" });
  await workspace.waitFor({ timeout: 5000 });

  const mine = workspace.getByRole("button", { name: "Mine", exact: true });
  const promiseList = workspace.getByRole("region", { name: "Promises list" });
  const promiseMetrics = workspace.getByRole("region", { name: "Promise metrics" });
  assert.equal(await promiseList.evaluate((list, metrics) => Boolean(list.compareDocumentPosition(metrics) & Node.DOCUMENT_POSITION_FOLLOWING), await promiseMetrics.elementHandle()),
    true, "the commitment list must come before summary metrics");
  const everyone = workspace.getByRole("button", { name: "Everyone", exact: true });
  assert.equal(await mine.getAttribute("aria-pressed"), "true");
  assert.equal(await everyone.getAttribute("aria-pressed"), "false");
  await everyone.click();
  assert.deepEqual(await page.evaluate(() => window.__promiseCalls.at(-1)), ["filter", "everyone"]);

  const checkbox = workspace.getByRole("checkbox", { name: "Mark text complete", exact: true });
  assert.equal(await checkbox.getAttribute("aria-checked"), "false");
  await workspace.getByRole("button", { name: "Mark text complete", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__promiseCalls.at(-1)), ["toggle", "promise-id"]);

  await workspace.getByRole("button", { name: "Assign owner for text", exact: true }).click();
  const assignment = page.getByRole("dialog", { name: "Assign promise owner" });
  await assignment.getByRole("radio", { name: "owner", exact: true }).check();
  await assignment.getByRole("button", { name: "Save assignment", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__promiseCalls.at(-1)), ["assign", "promise-id", "owner-id"]);
  await workspace.getByRole("button", { name: "Assign owner for text", exact: true }).click();
  const nobodyAssignment = page.getByRole("dialog", { name: "Assign promise owner" });
  await nobodyAssignment.getByRole("radio", { name: "Nobody", exact: true }).check();
  await nobodyAssignment.getByRole("button", { name: "Save assignment", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__promiseCalls.at(-1)), ["assign", "promise-id", ""]);
  await workspace.getByRole("button", { name: "Reschedule text", exact: true }).click();
  const reschedule = page.getByRole("dialog", { name: "Reschedule promise" });
  await reschedule.getByLabel("Due date").fill(await page.evaluate(() => window.__promiseDateAtOffset(7)));
  await reschedule.getByRole("button", { name: "Save date", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__promiseCalls.at(-1)), [
    "reschedule",
    "promise-id",
    await page.evaluate(() => window.__promiseDateAtOffset(7))
  ]);

  await workspace.getByRole("button", { name: "Due today", exact: true }).click();
  assert.equal(await workspace.getByRole("region", { name: "Promises list" }).isVisible(), false);
  const today = page.getByRole("region", { name: "Due today follow-ups" });
  await today.waitFor({ timeout: 5000 });
  assert.equal(await today.getByText("detail", { exact: true }).count(), 1);
  const nextSteps = today.getByRole("region", { name: "Next steps" });
  assert.equal(await nextSteps.getByText("text", { exact: true }).count(), 1);
  assert.equal(await nextSteps.getByText("tomorrow", { exact: true }).count(), 1);
  assert.equal(await today.getByRole("button", { name: "Open client client", exact: true }).count(), 1);
  await today.getByRole("button", { name: "Open client client", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__promiseCalls.at(-1)), ["navigate", "clients", "today-client-id"]);

  await workspace.getByRole("button", { name: "All promises", exact: true }).click();
  await workspace.getByRole("button", { name: "New promise", exact: true }).click();
  const creation = page.getByRole("dialog", { name: "Create promise" });
  const create = creation.getByRole("button", { name: "Create promise", exact: true });
  const promiseText = creation.getByRole("textbox", { name: "Promise text", exact: true });
  await promiseText.fill("  \n  ");
  assert.equal(await create.isDisabled(), true, "creation must reject empty text");
  await creation.getByRole("radio", { name: "Tomorrow", exact: true }).check();
  assert.equal(await create.isDisabled(), true, "creation must reject empty text even with a deadline");
  assert.equal(await page.evaluate(() => window.__promiseCalls.filter(call => call[0] === "create").length), 0);
  await promiseText.fill("  text\nsecondary  ");
  assert.equal(await create.isDisabled(), false);
  await create.click();
  const createCall = await page.evaluate(() => window.__promiseCalls.find(call => call[0] === "create"));
  assert.deepEqual(createCall, ["create", { text: "text", dueDate: await page.evaluate(() => window.__promiseDateAtOffset(1)), clientId: null }]);

  await workspace.getByRole("button", { name: "New promise", exact: true }).click();
  const lengthForm = page.getByRole("dialog", { name: "Create promise" });
  await lengthForm.getByRole("textbox", { name: "Promise text", exact: true }).fill("text".repeat(30));
  await lengthForm.getByRole("radio", { name: "Today", exact: true }).check();
  await lengthForm.getByRole("button", { name: "Create promise", exact: true }).click();
  const createCalls = await page.evaluate(() => window.__promiseCalls.filter(call => call[0] === "create"));
  assert.equal(createCalls[1][1].text.length, 90, "promise text must stop at 90 characters");
  assert.equal(createCalls[1][1].dueDate, await page.evaluate(() => window.__promiseDateAtOffset(0)));
  assert.equal(createCalls[1][1].clientId, null);

  const noFilterModel = await page.evaluate(() => ({ ...window.__lastPromiseModel, canFilterEveryone: false }));
  const emptyModel = { ...noFilterModel, rows: [], todayQueue: { rows: [], buckets: [], nextSteps: [], emptyText: "No follow-ups due today.", emptyNextStepsText: "No next step scheduled." } };
  await page.evaluate(model => window.__renderPromises(model), emptyModel);
  assert.equal(await workspace.getByRole("button", { name: "Everyone", exact: true }).count(), 0);
  await page.getByText("No promises yet.", { exact: true }).waitFor({ timeout: 5000 });
  assert.equal(await page.getByText("No promises yet.", { exact: true }).isVisible(), true);
  await workspace.getByRole("button", { name: "Due today", exact: true }).click();
  await page.getByText("No follow-ups due today.", { exact: true }).waitFor({ timeout: 5000 });
  await page.getByText("No next step scheduled.", { exact: true }).waitFor({ timeout: 5000 });
  assert.deepEqual(pageErrors, []);
});
