"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");
const { build } = require("esbuild");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const harness = `
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { VisionUIControllerProvider } from "context";
import { visionTheme } from "./preview/ui/theme.js";
import ScenariosWorkspace from "./preview/ui/features/finance/ScenariosWorkspace.jsx";

const rootNode = createRoot(document.getElementById("root"));
rootNode.render(
  <ThemeProvider theme={visionTheme}>
    <VisionUIControllerProvider>
      <ScenariosWorkspace
        open={true}
        onClose={() => {}}
        model={{
          values: { job: 0, client: "", retainer: 0, timeOff: 0 },
          clients: [{ id: "client-a", name: "klient" }, { id: "client-b", name: "klient" }],
          result: { beforeWeeks: null, afterWeeks: null, runwayChangeWeeks: null, incomeImpactText: "0", reason: "", warnings: [] }
        }}
        actions={{ setLever() {}, resetScenario() {} }}
      />
    </VisionUIControllerProvider>
  </ThemeProvider>
);
`;

test("Runway scenarios expose four accessible, non-persistent model levers", async t => {
  const bundle = await build({
    absWorkingDir: root,
    stdin: { contents: harness, resolveDir: root, sourcefile: "scenarios-workspace-harness.jsx", loader: "jsx" },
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

  const dialog = page.getByRole("dialog", { name: "Runway scenarios" });
  await dialog.waitFor({ state: "visible", timeout: 5000 });
  assert.equal(await dialog.getByRole("slider").count(), 4);
  for (const name of ["Job amount", "Client loss", "Monthly retainer", "Time off"]) {
    assert.equal(await dialog.getByRole("slider", { name }).count(), 1);
  }
  assert.equal(await dialog.getByRole("slider", { name: "Client loss" }).getAttribute("aria-valuetext"), "No client selected");
  assert.equal(await dialog.getByText("No changes yet", { exact: true }).count(), 1);
  assert.equal(await dialog.getByText("These controls do not save data.", { exact: false }).count(), 1);
  assert.deepEqual(pageErrors, []);
  await page.close();
});
