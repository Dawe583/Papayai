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
import JobKindCatalog from "./preview/ui/features/work/JobKindCatalog.jsx";

const catalog = [
  { value: "Web", label: "Web", description: "A site or a landing page, from the first sketch to going live." },
  { value: "App", label: "App development", description: "A phone or desktop app, priced only once its scope is known." },
  { value: "Automatizace", label: "Automation", description: "Tools someone already uses, tied together so a routine job runs itself." },
  { value: "Agent", label: "Agent", description: "An assistant that answers and sorts on its own, inside limits agreed upfront." },
  { value: "LeadGen", label: "LeadGen", description: "Finding companies that fit the client and writing the first message to them." },
  { value: "Reklamy", label: "Ads", description: "Campaigns run month to month, with a report on what they brought in." },
  { value: "Audit", label: "Audit", description: "A read of what the client runs today, ending in a written recommendation." },
  { value: "Školení", label: "Training", description: "A day with the people who will use it, so it keeps running without me." }
];
const rootNode = createRoot(document.getElementById("root"));
window.__selectedKinds = [];
window.__renderJobKindCatalog = () => rootNode.render(
  <ThemeProvider theme={visionTheme}>
    <VisionUIControllerProvider>
      <JobKindCatalog items={catalog} onChooseKind={value => window.__selectedKinds.push(value)} />
    </VisionUIControllerProvider>
  </ThemeProvider>
);
window.__renderJobKindCatalog();
`;

async function renderHarness(t) {
  const bundle = await build({
    absWorkingDir: root,
    stdin: { contents: harness, resolveDir: root, sourcefile: "job-kind-catalog-harness.jsx", loader: "jsx" },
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

test("Job kind catalog preserves the legacy copy and routes the selected key", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const catalog = page.getByRole("region", { name: "What we do" });
  await catalog.waitFor({ timeout: 5000 });
  const cards = catalog.locator("li.MuiCard-root");
  assert.equal(await cards.count(), 8, "each job kind uses the pinned Card surface");
  const cardStyle = await cards.first().evaluate(element => {
    const style = getComputedStyle(element);
    return {
      display: style.display,
      alignContent: style.alignContent,
      gap: style.gap,
      padding: style.padding,
      minWidth: style.minWidth,
      radius: style.borderRadius,
      shadow: style.boxShadow,
      background: style.backgroundImage,
      backdrop: style.backdropFilter
    };
  });
  assert.equal(cardStyle.display, "grid");
  assert.equal(cardStyle.alignContent, "start");
  assert.equal(cardStyle.gap, "12px");
  assert.equal(cardStyle.padding, "24px");
  assert.equal(cardStyle.minWidth, "0px");
  assert.equal(cardStyle.radius, "20px");
  assert.notEqual(cardStyle.shadow, "none");
  assert.match(cardStyle.background, /^linear-gradient\(/);
  assert.equal(cardStyle.backdrop, "blur(120px)");
  const entries = [
    ["Web", "A site or a landing page, from the first sketch to going live."],
    ["App development", "A phone or desktop app, priced only once its scope is known."],
    ["Automation", "Tools someone already uses, tied together so a routine job runs itself."],
    ["Agent", "An assistant that answers and sorts on its own, inside limits agreed upfront."],
    ["LeadGen", "Finding companies that fit the client and writing the first message to them."],
    ["Ads", "Campaigns run month to month, with a report on what they brought in."],
    ["Audit", "A read of what the client runs today, ending in a written recommendation."],
    ["Training", "A day with the people who will use it, so it keeps running without me."]
  ];
  for (const [label, description] of entries) {
    assert.equal(await catalog.getByText(label, { exact: true }).count(), 1, `${label} must be visible`);
    assert.equal(await catalog.getByText(description, { exact: true }).count(), 1, `${label} copy must be preserved`);
  }
  await catalog.getByRole("button", { name: "Create Automation job", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__selectedKinds), ["Automatizace"]);
  assert.deepEqual(pageErrors, []);
});
