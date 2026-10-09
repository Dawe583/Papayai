"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");

test("Vision UI shell renders and navigation works on desktop, tablet, and phone", async t => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "papayai-vision-shell-"));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const output = path.join(temp, "out");
  const build = spawnSync("python3", ["preview/build.py"], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, PAPAYAI_OUT: output, PAPAYAI_UI: "vision" }
  });
  assert.equal(build.status, 0, `${build.stdout}
${build.stderr}`);
  const html = fs.readFileSync(path.join(output, "index.html"), "utf8");

  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setContent(html);
  await page.locator('[data-ui="vision-ready"]').waitFor();
  const bodyImage = await page.locator("body").evaluate(element => getComputedStyle(element).backgroundImage);
  assert.match(bodyImage, /data:image\/png;base64,/, "Vision UI background image must be embedded locally");
  const selectedNav = page.getByRole("button", { name: "Overview" });
  assert.equal(await selectedNav.evaluate(element => getComputedStyle(element).backgroundColor), "rgb(26, 31, 55)");
  assert.equal(await page.locator(".MuiDrawer-paper").first().evaluate(element => getComputedStyle(element).backdropFilter), "blur(120px)");
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-current")), "page");
  assert.notEqual(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), "none");
  assert.equal(await page.getByRole("heading", { name: "Overview" }).count(), 1);
  assert.equal(await page.getByText("No sample business data is shown in this preview.").isVisible(), true);
  await page.getByRole("button", { name: "Jobs" }).click();
  assert.equal(await page.getByRole("heading", { name: "Jobs" }).count(), 1);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("button", { name: "Cash" }).click();
  assert.equal(await page.getByRole("heading", { name: "Cash" }).count(), 1);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);

  await page.setViewportSize({ width: 768, height: 1024 });
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("button", { name: "Clients" }).click();
  assert.equal(await page.getByRole("heading", { name: "Clients" }).count(), 1);
  assert.deepEqual(pageErrors, []);
});
