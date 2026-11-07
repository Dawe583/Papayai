"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");
const { build } = require("esbuild");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");

const harness = `
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { VisionUIControllerProvider } from "context";
import { visionTheme } from "./preview/ui/theme.js";
import SearchWorkspace from "./preview/ui/features/search/SearchWorkspace.jsx";

const initialModel = {
  query: "needle",
  scope: "",
  commands: [{ id: "command-fixture", label: "Fixture command", detail: "Runtime command" }],
  scopeOptions: [
    { value: "", label: "All", count: 2 },
    { value: "Jobs", label: "Jobs", count: 1 },
    { value: "Capture", label: "Capture", count: 1 }
  ],
  groups: [
    {
      name: "Jobs",
      count: 1,
      results: [{ id: "record-fixture", title: "Fixture result", detail: "Fixture detail", valueText: "Fixture value", route: "zakazka" }]
    },
    {
      name: "Capture",
      count: 1,
      results: [{ id: "capture-fixture", title: "Second fixture", detail: "Second detail", valueText: "", route: "hromadka", disabled: true, disabledText: "Unavailable in fixture" }]
    }
  ],
  collections: [{ label: "Fixture collection", count: 3 }],
  coverageText: "Runtime coverage description.",
  emptyState: null
};

const rootNode = createRoot(document.getElementById("root"));
window.__searchEvents = [];
let activeModel = initialModel;

function renderSearch(model, mode = "dark") {
  activeModel = model;
  rootNode.render(
    <ThemeProvider theme={visionTheme(mode)}>
      <VisionUIControllerProvider>
        <SearchWorkspace
          model={activeModel}
          onQueryChange={query => {
            window.__searchEvents.push(["query", query]);
            renderSearch({ ...activeModel, query });
          }}
          onScopeChange={scope => {
            window.__searchEvents.push(["scope", scope]);
            renderSearch({ ...activeModel, scope });
          }}
          onNavigate={(route, id) => window.__searchEvents.push(["navigate", route, id || null])}
          onRunCommand={id => window.__searchEvents.push(["command", id])}
        />
      </VisionUIControllerProvider>
    </ThemeProvider>
  );
}

window.__renderSearch = renderSearch;
window.__searchInitialModel = initialModel;
renderSearch(initialModel);
`;

async function renderHarness(t) {
  const bundle = await build({
    absWorkingDir: root,
    stdin: { contents: harness, resolveDir: root, sourcefile: "search-workspace-harness.jsx", loader: "jsx" },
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

test("SearchWorkspace shows the supplied model and forwards search actions", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const search = page.getByRole("region", { name: "Search workspace" });
  await search.waitFor({ timeout: 5000 });
  const query = search.getByRole("searchbox", { name: "Search" });
  assert.equal(await query.inputValue(), "needle");
  assert.equal(await search.getByRole("button", { name: "Clear search" }).isVisible(), true);
  const jobsSurface = search.getByRole("region", { name: "Jobs" });
  const jobsSurfaceStyle = await jobsSurface.evaluate(element => ({
    image: getComputedStyle(element).backgroundImage,
    radius: getComputedStyle(element).borderRadius
  }));
  assert.match(jobsSurfaceStyle.image, /127\.09deg/, `Search uses the pinned Vision Card gradient: ${JSON.stringify(jobsSurfaceStyle)}`);
  assert.equal(jobsSurfaceStyle.radius, "20px", "Search result groups use the pinned Vision Card radius");
  assert.equal(await search.getByRole("button", { name: "Open Fixture result" }).count(), 1);
  const unavailableResult = search.getByRole("button", { name: "Unavailable in this build: Second fixture" });
  assert.equal(await unavailableResult.isDisabled(), true);
  assert.equal(await search.getByText("Unavailable in fixture", { exact: true }).count(), 1);
  assert.equal(await search.getByText("Fixture detail", { exact: true }).count(), 1);
  assert.equal(await search.getByText("Fixture value", { exact: true }).count(), 1);
  assert.equal(await search.getByText("Fixture collection", { exact: true }).count(), 1);
  assert.equal(await search.getByText("Runtime coverage description.", { exact: true }).count(), 1);

  await query.fill("updated query");
  assert.deepEqual(await page.evaluate(() => window.__searchEvents), [["query", "updated query"]]);
  await search.getByRole("radio", { name: "Jobs 1" }).click();
  await search.getByRole("button", { name: "Open Fixture result" }).click();
  await search.getByRole("button", { name: "Fixture command" }).click();
  await search.getByRole("button", { name: "Clear search" }).click();
  assert.deepEqual(await page.evaluate(() => window.__searchEvents), [
    ["query", "updated query"],
    ["scope", "Jobs"],
    ["navigate", "zakazka", "record-fixture"],
    ["command", "command-fixture"],
    ["query", ""],
    ["scope", ""]
  ]);
  assert.deepEqual(pageErrors, []);
});

test("VisionCard keeps the pinned night surface and accessible day contrast", async t => {
  const { page } = await renderHarness(t);
  await page.evaluate(() => window.__renderSearch(window.__searchInitialModel, "light"));
  const jobsSurface = page.getByRole("region", { name: "Jobs" });
  const details = jobsSurface.getByText("Fixture detail", { exact: true });
  const dayStyle = await page.evaluate(() => {
    const surface = document.querySelector("#search-group-0");
    const detail = [...surface.querySelectorAll("*")].find(element => element.textContent === "Fixture detail");
    return { image: getComputedStyle(surface).backgroundImage, text: getComputedStyle(detail).color };
  });
  assert.match(dayStyle.image, /rgba\(6, 11, 40, 0\.74\)/, `day surfaces use the contrast-safe card token: ${JSON.stringify(dayStyle)}`);
  assert.equal(dayStyle.text, "rgb(203, 213, 225)", "muted text retains the shared on-dark contrast token");
  await page.evaluate(() => window.__renderSearch(window.__searchInitialModel, "dark"));
  await jobsSurface.waitFor();
  assert.match(await jobsSurface.evaluate(element => getComputedStyle(element).backgroundImage), /127\.09deg/);
  assert.equal(await details.count(), 1);
});

test("SearchWorkspace Escape clears the scoped query and restores search focus", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const search = page.getByRole("region", { name: "Search workspace" });
  const query = search.getByRole("searchbox", { name: "Search" });
  await query.fill("no result query");
  await search.getByRole("radio", { name: "Jobs 1" }).click();
  await query.focus();
  await query.press("Escape");

  assert.equal(await query.inputValue(), "");
  assert.equal(await query.evaluate(input => input === document.activeElement), true,
    "Escape must keep keyboard focus in the cleared search field");
  assert.deepEqual(await page.evaluate(() => window.__searchEvents), [
    ["query", "no result query"],
    ["scope", "Jobs"],
    ["query", ""],
    ["scope", ""]
  ]);
  assert.deepEqual(pageErrors, []);
});


test("SearchWorkspace shows only the empty state supplied by the runtime", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const emptyModel = {
    query: "",
    scope: "",
    commands: [],
    scopeOptions: [],
    groups: [],
    collections: [],
    coverageText: "Runtime coverage description.",
    emptyState: {
      title: "Runtime empty title",
      description: "Runtime empty description.",
      actionLabel: "Runtime empty action",
      actionRoute: "nova"
    }
  };
  await page.evaluate(model => window.__renderSearch(model), emptyModel);
  const search = page.getByRole("region", { name: "Search workspace" });
  await search.getByText("Runtime empty title", { exact: true }).waitFor({ timeout: 5000 });
  assert.equal(await search.getByText("Runtime empty description.", { exact: true }).count(), 1);
  assert.equal(await search.getByRole("button", { name: "Open Fixture result" }).count(), 0);
  await search.getByRole("button", { name: "Runtime empty action" }).click();
  assert.deepEqual(await page.evaluate(() => window.__searchEvents), [["navigate", "nova", null]]);
  assert.deepEqual(pageErrors, []);
});
