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
import CashWorkspace from "./preview/ui/features/finance/CashWorkspace.jsx";
import { visionTheme } from "./preview/ui/theme.js";

const cash = {
  periodLabel: "October 2026",
  metrics: [
    { key: "paid", label: "Paid this month", valueText: "10,000" },
    { key: "invoiced", label: "Invoiced this month", valueText: "0" },
    { key: "awaiting", label: "Awaiting payment", valueText: "0" },
    { key: "overdue", label: "Past due", valueText: "0" },
    { key: "unbilled", label: "Unbilled work", valueText: "0" },
    { key: "reserve", label: "Reserve", valueText: "0" },
    { key: "expenses", label: "Recorded expenses", valueText: "0" }
  ],
  income: [{ label: "October 2026", amountText: "10,000" }],
  forecast: [],
  runway: { value: "Unknown", label: "Runway needs a balance" },
  hasBalance: false
};
const rootNode = createRoot(document.getElementById("root"));
window.__renderCash = value => rootNode.render(
  <ThemeProvider theme={visionTheme}>
    <VisionUIControllerProvider><CashWorkspace cash={value} /></VisionUIControllerProvider>
  </ThemeProvider>
);
window.__renderCash(cash);
`;

test("CashWorkspace renders Papayai amounts, forecast, and unavailable states", async t => {
  const bundle = await build({
    absWorkingDir: root,
    stdin: { contents: harness, resolveDir: root, sourcefile: "cash-workspace-harness.jsx", loader: "jsx" },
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

  const cashData = page.getByRole("region", { name: "Cash data" });
  await cashData.waitFor({ timeout: 5000 });
  assert.equal(await cashData.getByText("Period: October 2026", { exact: true }).count(), 1);
  assert.equal(await cashData.getByText("October 2026", { exact: true }).count(), 1);
  assert.equal(await cashData.locator("[data-cash-value]").count(), 7);
  assert.match(await cashData.locator('[data-cash-value="paid"]').innerText(), /10,000/);
  assert.match(await cashData.locator('[data-cash-value="overdue"]').innerText(), /0/);
  assert.equal(await cashData.getByText("Add a balance to see the forecast.").isVisible(), true);
  assert.equal(await pageErrors.length, 0, pageErrors.join("\n"));

  await page.evaluate(() => window.__renderCash(null));
  await page.getByText("Cash data is unavailable.", { exact: true }).waitFor({ timeout: 5000 });
  assert.equal(await page.locator("[data-cash-value]").count(), 0);
});
