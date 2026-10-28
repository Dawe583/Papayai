"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { build } = require("esbuild");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const sourcePath = path.join(root, "docs/30-soukromi.md");

const harness = `
import React from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { VisionUIControllerProvider } from "context";
import { visionTheme } from "./preview/ui/theme.js";
import PrivacyPolicyWorkspace from "./preview/ui/features/settings/PrivacyPolicyWorkspace.jsx";

const rootNode = createRoot(document.getElementById("root"));
rootNode.render(
  <ThemeProvider theme={visionTheme}>
    <VisionUIControllerProvider>
      <PrivacyPolicyWorkspace />
    </VisionUIControllerProvider>
  </ThemeProvider>
);
`;

function currentPolicyParagraphs() {
  const source = fs.readFileSync(sourcePath, "utf8");
  const marker = "### Privacy Policy\n";
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, "canonical English privacy policy heading exists");
  const policy = source.slice(start + marker.length);
  const end = policy.indexOf("\n---\n");
  assert.notEqual(end, -1, "canonical English privacy policy has a closing rule");
  return policy.slice(0, end)
    .split(/\r?\n\s*\r?\n/)
    .map(block => block.trim())
    .filter(block => block && !block.startsWith("#### "))
    .map(block => block.replace(/\n/g, " ").replace(/\*\*(.*?)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1").replace(/\s+/g, " ").trim());
}

async function renderHarness(t) {
  const bundle = await build({
    absWorkingDir: root,
    stdin: { contents: harness, resolveDir: root, sourcefile: "privacy-policy-workspace-harness.jsx", loader: "jsx" },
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

test("PrivacyPolicyWorkspace renders the canonical English policy and working section links", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const workspace = page.getByRole("region", { name: "Privacy policy workspace" });
  await workspace.getByRole("heading", { name: "Privacy Policy", level: 1 }).waitFor({ timeout: 5000 });
  const cards = workspace.locator("section.MuiCard-root");
  assert.equal(await cards.count(), 8, "each privacy panel uses the pinned Card surface");
  const cardStyle = await cards.first().evaluate(element => {
    const style = getComputedStyle(element);
    return { radius: style.borderRadius, shadow: style.boxShadow, padding: style.padding,
      gradient: style.backgroundImage, backdrop: style.backdropFilter };
  });
  assert.equal(cardStyle.radius, "20px");
  assert.notEqual(cardStyle.shadow, "none");
  assert.equal(cardStyle.padding, "16px");
  assert.match(cardStyle.gradient, /^linear-gradient\(/);
  assert.equal(cardStyle.backdrop, "blur(120px)");

  assert.deepEqual(await workspace.locator("p").allTextContents(), currentPolicyParagraphs());
  assert.equal(await workspace.getByText("Last updated October 12, 2026.", { exact: true }).count(), 1);

  const contents = workspace.getByRole("navigation", { name: "On this page" });
  const sections = [
    ["What leaves this device", "privacy-what-leaves"],
    ["What stays on this device", "privacy-what-stays"],
    ["The two servers this app can reach", "privacy-servers"],
    ["Microphone and dictation", "privacy-microphone"],
    ["How long it is kept", "privacy-retention"],
    ["How to have it deleted", "privacy-deletion"]
  ];
  assert.equal(await contents.getByRole("link").count(), sections.length);
  for (const [title, id] of sections) {
    const link = contents.getByRole("link", { name: title, exact: true });
    assert.equal(await link.getAttribute("href"), `#${id}`);
    assert.equal(await workspace.locator(`#${id}`).getByRole("heading", { name: title, level: 2 }).count(), 1);
  }
  assert.deepEqual(pageErrors, []);
});
