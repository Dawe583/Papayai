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
import * as ReactDOM from "react-dom";
import { ThemeProvider } from "@mui/material/styles";
import { VisionUIControllerProvider } from "context";
import { visionTheme } from "./preview/ui/theme.js";
import OperationsWorkspace from "./preview/ui/features/operations/OperationsWorkspace.jsx";

const models = {
  operations: {
    route: "provoz",
    summary: [
      { label: "Contracts", valueText: "contracts-value" },
      { label: "Open tasks", valueText: "tasks-value" },
      { label: "Km this month", valueText: "mileage-value" }
    ],
    operations: {
      contractsEnding: [{ id: "ending-id", title: "ending-contract", dueLabel: "due-label" }],
      contracts: [{ id: "contract-id", title: "contract-title", kindLabel: "contract-kind", amountText: "contract-amount" }],
      assets: {
        purchasePriceText: "purchase-total",
        remainingText: "remaining-total",
        rows: [{ id: "asset-id", title: "asset-title", detail: "asset-detail", annualText: "annual-amount" }]
      },
      mileage: {
        costThisMonthText: "mileage-cost",
        rows: [{ id: "trip-id", title: "trip-title", dateLabel: "trip-date", distanceText: "trip-distance" }]
      },
      tasks: [{ id: "task-id", title: "task-title", priorityLabel: "P1", dueLabel: "task-date" }],
      outflow: { totalText: "outflow-total", items: [{ label: "outflow-category", valueText: "outflow-value" }] }
    }
  },
  documents: {
    route: "dokumenty",
    summary: [
      { label: "Invoices and deposits", valueText: "invoice-count" },
      { label: "Contracts", valueText: "contract-count" },
      { label: "Open orders", valueText: "order-count" }
    ],
    documents: {
      archiveResults: [{ id: "archive-id", title: "archive-title", detail: "archive-detail", valueText: "archive-value", route: "kasa", routeId: "invoice-id" }],
      orders: [{ id: "order-id", number: "order-number", supplier: "supplier-name", amountText: "order-amount" }]
    }
  },
  driver: {
    route: "ridic",
    summary: [
      { label: "Runway days", valueText: "runway-value" },
      { label: "Cash this month", valueText: "cash-value" },
      { label: "Overdue", valueText: "overdue-value" },
      { label: "Weighted pipeline", valueText: "pipeline-value" },
      { label: "Tasks today", valueText: "today-value" },
      { label: "Contracts ending", valueText: "contracts-ending-value" }
    ],
    driver: {
      alerts: [{ id: "alert-id", text: "alert-text", severityLabel: "Warning" }],
      today: [{ label: "Tasks", valueText: "task-count" }],
      reportText: "report-text"
    }
  }
};

window.__models = models;
const rootNode = createRoot(document.getElementById("root"));
window.__operationsCalls = [];
window.__renderOperations = model => ReactDOM.flushSync(() => rootNode.render(
  <ThemeProvider theme={visionTheme}>
    <VisionUIControllerProvider>
      <OperationsWorkspace
        model={model}
        onNavigate={(route, id) => window.__operationsCalls.push(["navigate", route, id || null])}
        onCompleteTask={id => window.__operationsCalls.push(["complete-task", id])}
        onDeleteContract={id => window.__operationsCalls.push(["delete-contract", id])}
        onDeleteAsset={id => window.__operationsCalls.push(["delete-asset", id])}
        onDeleteTrip={id => window.__operationsCalls.push(["delete-trip", id])}
        onSearchArchive={query => window.__operationsCalls.push(["search-archive", query])}
        onCreateOrder={() => window.__operationsCalls.push(["create-order"])}
        onExportAccounting={format => window.__operationsCalls.push(["export-accounting", format])}
      />
    </VisionUIControllerProvider>
  </ThemeProvider>
));
window.__renderOperations(models.operations);
`;

async function renderHarness(t) {
  const bundle = await build({
    absWorkingDir: root,
    stdin: { contents: harness, resolveDir: root, sourcefile: "operations-workspace-harness.jsx", loader: "jsx" },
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

test("OperationsWorkspace presents supplied operations data and invokes existing actions", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const workspace = page.getByRole("region", { name: "Operations workspace" });
  await workspace.waitFor({ timeout: 5000 });

  const operations = workspace.getByRole("region", { name: "Contracts" });
  assert.equal(await workspace.getByText("contracts-value", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("outflow-category", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("trip-date", { exact: true }).count(), 1);
  await operations.getByRole("button", { name: "Delete contract-title", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__operationsCalls.at(-1)), ["delete-contract", "contract-id"]);
  await workspace.getByRole("button", { name: "Delete asset-title", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__operationsCalls.at(-1)), ["delete-asset", "asset-id"]);
  await workspace.getByRole("button", { name: "Delete trip-title", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__operationsCalls.at(-1)), ["delete-trip", "trip-id"]);
  await workspace.getByRole("button", { name: "Mark task complete", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__operationsCalls.at(-1)), ["complete-task", "task-id"]);

  await page.evaluate(() => window.__renderOperations(window.__models.documents));
  const documents = page.getByRole("region", { name: "Documents workspace" });
  await documents.waitFor({ timeout: 5000 });
  await documents.getByRole("searchbox", { name: "Search invoices, orders and contracts" }).fill("invoice query");
  await documents.getByRole("button", { name: "Search", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__operationsCalls.at(-1)), ["search-archive", "invoice query"]);
  await documents.getByRole("button", { name: "New order", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__operationsCalls.at(-1)), ["create-order"]);
  await documents.getByRole("button", { name: "JSON", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__operationsCalls.at(-1)), ["export-accounting", "json"]);
  await documents.getByRole("button", { name: "CSV", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__operationsCalls.at(-1)), ["export-accounting", "csv"]);
  await documents.getByRole("button", { name: "Open jobs", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__operationsCalls.at(-1)), ["navigate", "zakazky", null]);
  await documents.getByRole("button", { name: "Open archive-title", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__operationsCalls.at(-1)), ["navigate", "kasa", "invoice-id"]);

  await page.evaluate(() => window.__renderOperations(window.__models.driver));
  await page.waitForTimeout(0);
  const driver = page.getByRole("region", { name: "Driver overview workspace" });
  assert.equal(await driver.getByText("pipeline-value", { exact: true }).count(), 1);
  assert.equal(await driver.getByText("alert-text", { exact: true }).count(), 1);
  assert.equal(await driver.getByText("report-text", { exact: true }).count(), 1);
  assert.equal(await driver.getByRole("button", { name: "Send by mail" }).count(), 0);
  assert.equal(await driver.getByRole("button", { name: "Copy text" }).count(), 0);
  assert.deepEqual(pageErrors, []);
});
