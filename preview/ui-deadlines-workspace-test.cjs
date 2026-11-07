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
import DeadlinesWorkspace from "./preview/ui/features/planning/DeadlinesWorkspace.jsx";

const model = {
  summary: [
    { label: "Obligations in force", valueText: "0" },
    { label: "Without promise", valueText: "0" },
    { label: "This week", valueText: "0" },
    { label: "Promised", valueText: "0" },
    { label: "Later", valueText: "0" }
  ],
  obligations: [
    {
      id: "obligation-id",
      title: "title",
      dateLabel: "date",
      appliesTo: "appliesTo",
      supervisor: "supervisor",
      offer: "offer",
      statusLabel: "In force",
      promise: null
    },
    {
      id: "promised-obligation-id",
      title: "title",
      dateLabel: "date",
      appliesTo: "appliesTo",
      supervisor: "supervisor",
      offer: "offer",
      statusLabel: "In force",
      promise: { dueLabel: "due" }
    }
  ],
  range: "all",
  ranges: [
    { value: "overdue", label: "Overdue" },
    { value: "today", label: "Today" },
    { value: "upcoming", label: "Upcoming" },
    { value: "all", label: "All" }
  ],
  dueGroups: [
    {
      label: "Today",
      items: [
        {
          id: "invoice-id",
          kindLabel: "Invoice",
          title: "title",
          detail: "detail",
          dateLabel: "date",
          dueLabel: "due",
          route: "kasa",
          routeId: "invoice-id"
        },
        {
          id: "task-id",
          kindLabel: "Task",
          title: "title",
          detail: "detail",
          dateLabel: "date",
          dueLabel: "due",
          route: "provoz",
          routeId: "task-id",
          taskId: "task-id"
        }
      ]
    },
    {
      label: "Later",
      items: [
        {
          id: "contract-id",
          kindLabel: "Contract",
          title: "title",
          detail: "detail",
          dateLabel: "date",
          dueLabel: "due",
          route: "provoz",
          routeId: "contract-id"
        },
        {
          id: "personal-date-id",
          kindLabel: "Personal date",
          title: "title",
          detail: "detail",
          dateLabel: "date",
          dueLabel: "due",
          route: "radar",
          routeId: "personal-date-id"
        }
      ]
    }
  ]
};

const rootNode = createRoot(document.getElementById("root"));
window.__deadlineCalls = [];
window.__renderDeadlines = nextModel => rootNode.render(
  <ThemeProvider theme={visionTheme}>
    <VisionUIControllerProvider>
      <DeadlinesWorkspace
        model={nextModel}
        onRangeChange={range => window.__deadlineCalls.push(["range", range])}
        onNavigate={(route, id) => window.__deadlineCalls.push(["navigate", route, id || null])}
        onAddTask={input => { window.__deadlineCalls.push(["add-task", input]); return "task-id"; }}
        onCompleteTask={id => window.__deadlineCalls.push(["complete-task", id])}
        onPromiseObligation={id => window.__deadlineCalls.push(["promise-obligation", id])}
      />
    </VisionUIControllerProvider>
  </ThemeProvider>
);
window.__renderDeadlines(model);
`;

async function renderHarness(t) {
  const bundle = await build({
    absWorkingDir: root,
    stdin: { contents: harness, resolveDir: root, sourcefile: "deadlines-workspace-harness.jsx", loader: "jsx" },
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
  await page.setContent('<!doctype html><html><body style="margin:0;background:#060b26"><div id="root"></div></body></html>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  return { page, pageErrors };
}

test("DeadlinesWorkspace presents supplied obligations, due items, tasks, and promise actions", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const workspace = page.getByRole("region", { name: "Deadlines workspace" });
  await workspace.waitFor({ timeout: 5000 });

  const surfaces = ["Deadline summary", "Statutory obligations", "Dated deadlines"];
  for (const label of surfaces) {
    const card = workspace.getByRole("region", { name: label });
    assert.equal(await card.evaluate(element => element.classList.contains("MuiCard-root")), true,
      `${label} uses the pinned Card surface`);
    const style = await card.evaluate(element => {
      const computed = getComputedStyle(element);
      return { radius: computed.borderRadius, shadow: computed.boxShadow, padding: computed.padding,
        gap: computed.gap, background: computed.backgroundImage, backdrop: computed.backdropFilter };
    });
    assert.equal(style.radius, "20px");
    assert.notEqual(style.shadow, "none");
    assert.equal(style.padding, "24px");
    assert.equal(style.gap, "16px");
    assert.match(style.background, /^linear-gradient\(/);
    assert.equal(style.backdrop, "blur(120px)");
  }

  const summary = workspace.getByRole("region", { name: "Deadline summary" });
  assert.equal(await summary.getByText("Obligations in force", { exact: true }).count(), 1);
  assert.equal(await summary.getByText("0", { exact: true }).count(), 5);
  assert.equal(await summary.locator("dt").count(), 5, "summary counts must remain a semantic metric ledger");
  assert.equal(await summary.locator("dd").count(), 5, "each deadline metric must retain its supplied value");

  const obligations = workspace.getByRole("region", { name: "Statutory obligations" });
  assert.equal(await obligations.getByText("appliesTo", { exact: true }).count(), 2);
  assert.equal(await obligations.getByText("supervisor", { exact: true }).count(), 2);
  assert.equal(await obligations.getByText("offer", { exact: true }).count(), 2);
  await obligations.getByRole("button", { name: "Promise title", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__deadlineCalls.at(-1)), ["promise-obligation", "obligation-id"]);
  await obligations.getByRole("button", { name: "Open promises", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__deadlineCalls.at(-1)), ["navigate", "sliby", null]);

  const deadlines = workspace.getByRole("region", { name: "Dated deadlines" });
  const desktopLayout = await page.evaluate(() => {
    const bounds = label => {
      const rect = document.querySelector(`[aria-label="${label}"]`).getBoundingClientRect();
      return { left: rect.left, right: rect.right, width: rect.width, top: rect.top };
    };
    return {
      deadlines: bounds("Dated deadlines"),
      obligations: bounds("Statutory obligations"),
      summary: bounds("Deadline summary")
    };
  });
  assert.ok(
    desktopLayout.deadlines.width > desktopLayout.obligations.width * 1.5
      && desktopLayout.deadlines.right < desktopLayout.obligations.left
      && desktopLayout.obligations.width === desktopLayout.summary.width,
    `Desktop must place the timeline beside a compact support column: ${JSON.stringify(desktopLayout)}`
  );
  const todayTimeline = deadlines.getByRole("list", { name: "Today deadlines" });
  assert.equal(await todayTimeline.getByRole("heading", { name: "title", exact: true }).count(), 2,
    "each dated item must be a navigable heading inside its due-period timeline");
  const timelineRail = await todayTimeline.locator("li").first().evaluate(item => {
    const style = getComputedStyle(item, "::after");
    return {
      content: style.content,
      width: style.borderRightWidth,
      style: style.borderRightStyle,
      height: style.height
    };
  });
  assert.ok(
    timelineRail.content !== "none" && timelineRail.width !== "0px" && timelineRail.style !== "none" && timelineRail.height !== "0px",
    `Timeline items need a visible connecting rail: ${JSON.stringify(timelineRail)}`
  );
  assert.equal(await obligations.evaluate((work, metrics) => Boolean(work.compareDocumentPosition(metrics) & Node.DOCUMENT_POSITION_FOLLOWING), await summary.elementHandle()),
    true, "obligation work must precede summary metrics");
  assert.equal(await deadlines.evaluate((work, metrics) => Boolean(work.compareDocumentPosition(metrics) & Node.DOCUMENT_POSITION_FOLLOWING), await summary.elementHandle()),
    true, "dated work must precede summary metrics");
  assert.equal(await deadlines.getByText("Invoice", { exact: true }).count(), 1);
  assert.equal(await deadlines.getByText("Task", { exact: true }).count(), 1);
  assert.equal(await deadlines.getByText("Contract", { exact: true }).count(), 1);
  assert.equal(await deadlines.getByText("Personal date", { exact: true }).count(), 1);
  assert.equal(await deadlines.getByText("Without date", { exact: true }).count(), 0);
  await deadlines.getByRole("group", { name: "Deadline range" }).getByRole("button", { name: "Upcoming", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__deadlineCalls.at(-1)), ["range", "upcoming"]);
  await deadlines.getByRole("button", { name: "Open invoice title", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__deadlineCalls.at(-1)), ["navigate", "kasa", "invoice-id"]);
  await deadlines.getByRole("button", { name: "Mark task complete", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__deadlineCalls.at(-1)), ["complete-task", "task-id"]);
  await deadlines.getByRole("button", { name: "Add a task", exact: true }).click();
  const taskDialog = page.getByRole("dialog", { name: "Add a task" });
  await taskDialog.getByLabel("Task title").fill("Prepare filing");
  await taskDialog.getByLabel("Due date (optional)").fill("2026-10-31");
  await taskDialog.getByRole("button", { name: "Save task", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__deadlineCalls.at(-1)), [
    "add-task",
    { text: "Prepare filing", deadline: "2026-10-31", priority: 2 }
  ]);
  await taskDialog.waitFor({ state: "hidden" });
  await deadlines.getByRole("button", { name: "Calendar", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__deadlineCalls.at(-1)), ["navigate", "kalendar", null]);
  assert.deepEqual(pageErrors, []);
});
