"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");
const { build } = require("esbuild");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const months = Array.from({ length: 12 }, (_, index) => ({
  label: `Month ${index + 1}`,
  amountText: index === 11 ? "10,000" : "0"
}));
const forecast = Array.from({ length: 12 }, (_, index) => ({
  label: `Month ${index + 1}`,
  balanceText: index === 0 ? "-10,000" : "0"
}));
const model = {
  periodLabel: "October 2026",
  metrics: [
    { key: "paid", label: "Collected this month", valueText: "10,000" },
    { key: "awaiting", label: "Open invoices", valueText: "10,000" },
    { key: "overdue", label: "Past due", valueText: "10,000" },
    { key: "unbilled", label: "Unbilled work", valueText: "0" }
  ],
  invoices: [
    { id: "paid-invoice", number: "cislo", client: "klient", amountText: "10,000", baseText: "10,000", vatText: "0", issued: "date", due: "date", status: "Paid", paid: true },
    { id: "overdue-invoice", number: "cislo", client: "klient", amountText: "10,000", baseText: "10,000", vatText: "0", issued: "date", due: "date", status: "Past due", paid: false }
  ],
  openAmountText: "10,000",
  annualIncome: months,
  annualIncomeTotalText: "10,000",
  annualForecast: forecast,
  calendarYear: { year: 2026, turnoverText: "10,000", baseText: "10,000", vatText: "0", limitText: "Not recorded", remainingText: "Not recorded", exceeds: false },
  hasBalance: true
};

const harness = `
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { VisionUIControllerProvider } from "context";
import CashWorkspace from "./preview/ui/features/finance/CashWorkspace.jsx";
import { visionTheme } from "./preview/ui/theme.js";

const rootNode = createRoot(document.getElementById("root"));
window.__renderCash = model => rootNode.render(
  <ThemeProvider theme={visionTheme}>
    <VisionUIControllerProvider><CashWorkspace model={model} /></VisionUIControllerProvider>
  </ThemeProvider>
);
window.__renderCash(${JSON.stringify(model)});
`;

test("Cash renders an invoice ledger and a separate annual sheet", async t => {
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

  const cash = page.getByRole("region", { name: "Cash invoice ledger" });
  await cash.waitFor({ timeout: 5000 });
  assert.equal(await cash.locator("[data-cash-invoice]").count(), 2);
  assert.equal(await cash.locator('[data-cash-invoice="paid-invoice"]').getByText("Paid", { exact: true }).count(), 1);
  assert.equal(await cash.locator('[data-cash-invoice="overdue-invoice"]').getByText("Past due", { exact: true }).count(), 1);
  assert.equal(await cash.locator("[data-cash-value]").count(), 4);
  assert.equal(await cash.getByRole("button", { name: "Open annual sheet" }).count(), 1);

  await cash.getByRole("button", { name: "Open annual sheet" }).click();
  const sheet = page.getByRole("dialog", { name: "Annual sheet" });
  await sheet.waitFor({ state: "visible" });
  await sheet.getByRole("button", { name: "Forecast balance", exact: true }).click();
  assert.equal(await sheet.locator("[data-forecast-month]").count(), 12);
  assert.match(await sheet.locator("[data-forecast-month]").first().innerText(), /-10,000/);
  await page.keyboard.press("Escape");
  await sheet.waitFor({ state: "hidden" });

  const unrecordedYearModel = {
    ...model,
    calendarYear: {
      ...model.calendarYear,
      turnoverText: "Not recorded",
      baseText: "Not recorded",
      vatText: "Not recorded",
      limitText: "Not recorded",
      remainingText: "Not recorded"
    }
  };
  await page.evaluate(async nextModel => {
    window.__renderCash(nextModel);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, unrecordedYearModel);
  assert.equal(await cash.getByText("Not recorded CZK", { exact: true }).count(), 0,
    "Cash must not attach a currency to calendar-year fields that are not recorded");
  await cash.getByRole("button", { name: "Open annual sheet" }).click();
  await sheet.waitFor({ state: "visible" });
  assert.equal(await sheet.getByText("Not recorded CZK", { exact: true }).count(), 0,
    "the annual sheet must not attach a currency to calendar-year fields that are not recorded");
  await page.keyboard.press("Escape");
  await sheet.waitFor({ state: "hidden" });
  const unknownForecastModel = {
    ...model,
    hasBalance: false,
    annualForecast: forecast.map(month => ({ ...month, balanceText: "Unknown" }))
  };
  await page.evaluate(async nextModel => {
    window.__renderCash(nextModel);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, unknownForecastModel);
  await cash.getByRole("button", { name: "Open annual sheet" }).click();
  await sheet.waitFor({ state: "visible" });
  await sheet.getByRole("button", { name: "Forecast balance", exact: true }).click();
  assert.equal(await sheet.locator("[data-forecast-month]").count(), 12);
  assert.equal(await sheet.getByText("Unknown CZK", { exact: true }).count(), 0,
    "an unknown forecast balance must not receive a currency suffix");
  assert.equal(await sheet.getByText("Unknown", { exact: true }).count(), 12,
    "an unrecorded forecast must retain the plain Unknown label in each month");
  await page.keyboard.press("Escape");
  await sheet.waitFor({ state: "hidden" });



  await page.evaluate(() => window.__renderCash(null));
  await page.getByText("Cash data is unavailable.", { exact: true }).waitFor({ timeout: 5000 });
  assert.deepEqual(pageErrors, []);
  await page.close();
});
