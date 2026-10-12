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
import RunwayWorkspace from "./preview/ui/features/finance/RunwayWorkspace.jsx";
import CalendarWorkspace from "./preview/ui/features/planning/CalendarWorkspace.jsx";

const overview = {
  cash: { hasBalance: true },
  runway: { value: "5", label: "weeks of runway" },
  income: [{ label: "October 2026", amountText: "10,000" }],
  forecast: [{ label: "October 2026", balanceText: "10,000" }]
};
const agenda = {
  days: [
    { date: "2026-10-11", label: "Sunday, 1 event", weekday: "Su", dayOfMonth: 11, count: 1, today: true },
    { date: "2026-10-12", label: "Monday, 0 events", weekday: "Mo", dayOfMonth: 12, count: 0, today: false }
  ],
  events: [{ title: "Review", date: "11 Oct", route: "zakazky" }],
  empty: false
};
const rootNode = createRoot(document.getElementById("root"));
window.__navigated = [];
window.__renderWorkspaces = data => rootNode.render(
  <ThemeProvider theme={visionTheme}>
    <VisionUIControllerProvider>
      <RunwayWorkspace overview={data.overview} />
      <CalendarWorkspace agenda={data.agenda} onNavigate={route => window.__navigated.push(route)} />
    </VisionUIControllerProvider>
  </ThemeProvider>
);
window.__renderWorkspaces({ overview, agenda });
`;

async function renderHarness(t) {
  const bundle = await build({
    absWorkingDir: root,
    stdin: { contents: harness, resolveDir: root, sourcefile: "workspaces-harness.jsx", loader: "jsx" },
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

test("RunwayWorkspace renders only supplied runway, income, and forecast values", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const runway = page.getByRole("region", { name: "Runway details" });
  await runway.waitFor({ timeout: 5000 });
  assert.match(await runway.innerText(), /5/);
  assert.match(await runway.innerText(), /weeks of runway/);
  assert.match(await runway.innerText(), /10,000/);
  assert.equal((await runway.innerText()).match(/10,000 CZK/g)?.length, 2,
    "income and forecast values must keep the currency unit");
  assert.equal(await runway.getByText("October 2026", { exact: true }).count(), 2);
  assert.deepEqual(pageErrors, []);

  await page.evaluate(() => window.__renderWorkspaces({ overview: null, agenda: null }));
  await page.getByText("Runway data is unavailable.", { exact: true }).waitFor({ timeout: 5000 });
  assert.equal(await page.locator("[data-runway-value]").count(), 0);
});

test("CalendarWorkspace renders the supplied week and routes events", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const calendar = page.getByRole("region", { name: "Calendar schedule" });
  await calendar.waitFor({ timeout: 5000 });
  assert.equal(await calendar.getByRole("list", { name: "Days this week" }).getAttribute("tabindex"), "0",
    "the horizontally scrollable week strip must be keyboard reachable");
  assert.equal(await calendar.getByText("Sunday, 1 event", { exact: true }).count(), 1);
  assert.equal(await calendar.getByText("Review", { exact: true }).count(), 1);
  await calendar.getByRole("button", { name: "Review", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__navigated), ["zakazky"]);
  assert.deepEqual(pageErrors, []);

  await page.evaluate(() => window.__renderWorkspaces({
    overview: { cash: { hasBalance: false }, runway: { value: "Unknown", label: "Runway needs a balance" }, income: [], forecast: [] },
    agenda: null
  }));
  await page.getByText("Calendar data is unavailable.", { exact: true }).waitFor({ timeout: 5000 });
  await page.evaluate(() => window.__renderWorkspaces({
    overview: { runway: { value: "Unknown", label: "Runway needs a balance" }, income: [], forecast: null },
    agenda: { days: [], events: [], empty: true }
  }));
  await page.getByText("Nothing scheduled this week.", { exact: true }).waitFor({ timeout: 5000 });
  await page.getByText("Add a balance to see the forecast.", { exact: true }).waitFor({ timeout: 5000 });
});
