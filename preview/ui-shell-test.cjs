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
  await page.waitForFunction(() => window.PapayaiRuntime?.cti().pripraveno);
  assert.equal(await page.evaluate(() => typeof window.Etalon.mrizka?.snimek === "function"), true,
    "Vision build must preserve the existing shared GitHub contribution-grid API");
  assert.equal(await page.evaluate(() => typeof window.Etalon.mrizka?.popisky === "function"), true,
    "Vision Home must use the shared contribution legend labels");
  assert.deepEqual(await page.evaluate(() => window.Etalon.mrizka.popisky(window.Etalon.mrizka.prahy([0, 1, 2]))),
    ["0", "1", "2-3", "4-7", "8+"]);
  assert.equal(await page.evaluate(() => window.Etalon.mrizka.snimek()), null,
    "a missing GitHub snapshot must remain unknown instead of drawing an empty grid");
  const bodyImage = await page.locator("body").evaluate(element => getComputedStyle(element).backgroundImage);
  assert.match(bodyImage, /data:image\/png;base64,/, "Vision UI background image must be embedded locally");
  const selectedNav = page.getByRole("button", { name: "Overview" });
  assert.equal(await selectedNav.evaluate(element => getComputedStyle(element).backgroundColor), "rgb(26, 31, 55)");
  assert.equal(await page.locator(".MuiDrawer-paper").first().evaluate(element => getComputedStyle(element).backdropFilter), "blur(120px)");
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-current")), "page");
  assert.notEqual(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), "none");
  assert.equal(await page.getByRole("heading", { name: "Overview" }).count(), 1);
  const home = page.getByRole("region", { name: "Home overview" });
  assert.equal(await home.isVisible(), true);
  assert.equal(await home.getByText("Not displayed yet").count(), 0, "Overview must not show placeholder business data");
  assert.equal(await home.getByText("No account is signed in.").isVisible(), true);
  assert.equal(await home.getByText("Sign in to see your Papayai data.").isVisible(), true);
  assert.equal(await home.locator("[data-home-value]").count(), 0,
    "signed-out users must not see empty-looking business metrics");
  await page.getByRole("button", { name: "Jobs" }).click();
  assert.equal(await page.getByRole("heading", { name: "Jobs" }).count(), 1);
  assert.equal(await page.getByText("This workspace view is not mapped to Vision UI yet.").isVisible(), true);
  assert.equal(await page.getByText("Papayai data, account, and sync stay with the existing app while this view is mapped.").isVisible(), true);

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

  const fixtureScript = `window.Etalon.ucet = {
    ...window.Etalon.ucet,
    mam: () => true,
    kdo: () => ({ mail: "fixture@example.test", uid: "vision-fixture" }),
    priRelaci: () => () => {},
    obnov: () => Promise.resolve("ticho")
  };`;
  const coreEnd = html.indexOf("</script>");
  assert.notEqual(coreEnd, -1, "built HTML must have an inline core script before the Vision UI bundle");
  const fixtureHtml = html.slice(0, coreEnd + 9) + `<script>${fixtureScript}</script>` + html.slice(coreEnd + 9);
  const signedInPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const signedInErrors = [];
  signedInPage.on("pageerror", error => signedInErrors.push(error.message));
  await signedInPage.setContent(fixtureHtml);
  await signedInPage.locator('[data-ui="vision-ready"]').waitFor();
  await signedInPage.waitForFunction(() => window.PapayaiRuntime?.cti().pripraveno && window.PapayaiRuntime.cti().ucet.prihlasen);
  const signedInHome = signedInPage.getByRole("region", { name: "Home overview" });
  assert.equal(await signedInHome.getByText("Signed in as fixture@example.test").isVisible(), true);
  assert.equal(await signedInHome.getByText("No GitHub contribution snapshot is available in this build.").isVisible(), true);
  assert.equal(await signedInHome.getByText("Team summary unavailable.").isVisible(), true);
  await signedInHome.getByRole("button", { name: "Open GitHub connections" }).click();
  assert.equal(await signedInPage.getByRole("heading", { name: "Connections" }).count(), 1);
  assert.equal(await signedInPage.getByText("This workspace view is not mapped to Vision UI yet.").isVisible(), true);
  await signedInPage.getByRole("button", { name: "Overview" }).click();
  await signedInPage.getByRole("region", { name: "Home overview" }).waitFor();
  await signedInPage.evaluate(() => {
    const D = window.Etalon.data;
    const today = D.den(D.dnes());
    const tomorrow = new Date(D.dnes());
    tomorrow.setDate(tomorrow.getDate() + 1);
    D.zmen(db => {
      db.klienti.push({ id: "vision-fixture-client", jmeno: "Fixture client", stav: "klient", stitky: [] });
      db.zakazky.push({ id: "vision-fixture-job", cislo: "1", klient: "vision-fixture-client", nazev: "Fixture job", faze: 1, cena: 0, termin: D.den(tomorrow) });
      db.platby.push({ id: "vision-fixture-payment", zaplaceno: today, castka: 10000 });
      db.sliby.push({ id: "vision-fixture-promise", splneno: false });
      db.zapisy.push({ id: "vision-fixture-note", zarazeno: false });
      db.github = { pocty: [0, 1, 2], od: today, celkem: 3, zdroj: "github" };
    });
  });
  await signedInPage.waitForFunction(() => document.querySelectorAll('[data-home-value]').length === 7);
  assert.equal(await signedInHome.locator('[data-home-value="jobs"]').innerText(), "1");
  assert.match(await signedInHome.locator('[data-home-value="paid-cash"]').innerText(), /10,000/);
  assert.equal(await signedInHome.locator('[data-home-value="radar"]').innerText(), "Unavailable");
  assert.equal(await signedInHome.getByText("Radar data is unavailable in this Home build.").isVisible(), true);
  assert.equal(await signedInHome.getByText("Fixture job").isVisible(), true);
  const contributionSvg = signedInPage.locator(".mrizka-host svg");
  await contributionSvg.waitFor();
  assert.equal(await contributionSvg.locator("rect").count(), 3);
  assert.deepEqual(await contributionSvg.locator("rect").evaluateAll(elements => elements.map(element => element.getAttribute("class"))), ["u0", "u1", "u2"]);
  assert.deepEqual(await signedInPage.getByRole("list", { name: "Contribution levels" }).getByRole("listitem").allTextContents(),
    ["0", "1", "2-3", "4-7", "8+"], "the rendered legend must retain the shared grid boundaries");
  assert.equal(await contributionSvg.getAttribute("role"), "img");
  await signedInPage.evaluate(() => {
    window.Etalon.mrizka.svg = () => '<svg class="mrizka pevna" width="10" height="10" viewBox="0 0 10 10" preserveAspectRatio="xMinYMid meet" role="img" aria-label="Safe test"><script>alert(1)</script><foreignObject><img src="https://evil.test/x" /></foreignObject><rect class="u1" x="0.5" y="0.5" width="9" height="9" rx="2" fill="url(javascript:alert(1))" onload="alert(1)" href="javascript:alert(1)" /></svg>';
    window.Etalon.data.zmen(db => { db.github = { ...db.github, celkem: 4 }; });
  });
  await signedInPage.waitForFunction(() => document.querySelector(".mrizka-host svg")?.getAttribute("aria-label") === "Safe test");
  const sanitizedRect = signedInPage.locator(".mrizka-host svg rect");
  assert.equal(await signedInPage.locator(".mrizka-host svg script, .mrizka-host svg foreignObject").count(), 0);
  assert.equal(await sanitizedRect.getAttribute("fill"), null);
  assert.equal(await sanitizedRect.getAttribute("onload"), null);
  assert.equal(await sanitizedRect.getAttribute("href"), null);
  await signedInPage.getByRole("button", { name: /Fixture job/ }).click();
  assert.equal(await signedInPage.getByRole("heading", { name: "Jobs" }).count(), 1,
    "Home agenda actions must keep their legacy destination");
  assert.deepEqual(signedInErrors, []);
});
