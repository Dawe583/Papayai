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
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Jobs" }).click();
  const signedOutJobs = page.getByRole("region", { name: "Jobs workspace" });
  assert.equal(await signedOutJobs.getByText("Sign in to see your Papayai data.").isVisible(), true);
  assert.equal(await signedOutJobs.locator("[data-job-row]").count(), 0,
    "signed-out users must not see any job records");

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
  await signedInPage.evaluate(() => {
    const D = window.Etalon.data;
    D.zmen(db => {
      db.klienti.push(
        { id: "vision-directory-orchard", jmeno: "Orchard Studio", kontakt: "hello@orchard.test", mail: "billing@orchard.test", tel: "+420 111 222", web: "https://orchard.example", mesto: "Brno", stitky: ["Branding"], odkud: "doporučení", stav: "klient", prvni: D.den(D.dnes()) },
        { id: "vision-directory-lead", jmeno: "New Lead", kontakt: "lead@example.test", mesto: "Olomouc", stitky: [], odkud: "ručně", stav: "lead", prvni: D.den(D.dnes()) },
        { id: "vision-directory-lost", jmeno: "Closed Lead", stav: "ztraceny", stitky: [] }
      );
    });
  });
  await signedInPage.waitForFunction(() => window.PapayaiRuntime.cti().clients?.rows.length === 3);
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Clients" }).click();
  const clientsWorkspace = signedInPage.getByRole("region", { name: "Clients workspace" });
  const clientRows = clientsWorkspace.locator("[data-client-row]");
  assert.equal(await clientRows.count(), 3, "the directory must show existing CRM records only");
  const clientSearch = clientsWorkspace.getByRole("searchbox", { name: "Search clients" });
  for (const query of ["Orchard Studio", "hello@orchard.test", "billing@orchard.test", "+420 111 222", "orchard.example", "Branding", "Brno"]) {
    await clientSearch.fill(query);
    assert.equal(await clientRows.count(), 1, `client search must match ${query}`);
    assert.equal(await clientRows.getAttribute("data-client-row"), "vision-directory-orchard");
  }
  await clientSearch.fill("");
  const clientStatusFilters = clientsWorkspace.getByRole("group", { name: "Filter clients by status" });
  await clientStatusFilters.getByRole("button", { name: "Leads" }).click();
  assert.equal(await clientRows.count(), 1);
  assert.equal(await clientRows.getAttribute("data-client-row"), "vision-directory-lead");
  await clientStatusFilters.getByRole("button", { name: "Lost" }).click();
  assert.equal(await clientRows.count(), 1);
  assert.equal(await clientRows.getAttribute("data-client-row"), "vision-directory-lost");
  await clientStatusFilters.getByRole("button", { name: "All clients" }).click();

  await clientsWorkspace.getByRole("button", { name: "New client" }).click();
  let clientDialog = signedInPage.getByRole("dialog", { name: "New client" });
  await clientDialog.getByRole("textbox", { name: "Client name" }).fill("Canceled Vision client");
  await clientDialog.getByRole("button", { name: "Cancel" }).click();
  assert.equal(await signedInPage.evaluate(() => window.Etalon.data.db.klienti.some(client => client.jmeno === "Canceled Vision client")), false,
    "cancel must not write a client record");

  await clientsWorkspace.getByRole("button", { name: "New client" }).click();
  clientDialog = signedInPage.getByRole("dialog", { name: "New client" });
  await clientDialog.getByRole("textbox", { name: "Client name" }).fill("New Vision client");
  await clientDialog.getByRole("combobox", { name: "Client origin" }).click();
  await signedInPage.getByRole("option", { name: "Referral" }).click();
  await clientDialog.getByRole("button", { name: "Create client" }).click();
  await signedInPage.waitForFunction(() => window.Etalon.data.db.klienti.some(client =>
    client.jmeno === "New Vision client" && client.odkud === "doporučení"));
  await clientsWorkspace.waitFor({ state: "visible" });
  assert.equal(await clientRows.count(), 1, "a successful create focuses the new client in the directory");
  assert.equal(await clientRows.getAttribute("data-client-row"),
    await signedInPage.evaluate(() => window.Etalon.data.db.klienti.find(client => client.jmeno === "New Vision client").id));
  await clientSearch.fill("");
  await clientStatusFilters.getByRole("button", { name: "All clients" }).click();
  await signedInPage.evaluate(() => {
    const D = window.Etalon.data;
    D.zmen(db => {
      for (let index = 0; index < 32; index++) {
        db.klienti.push({ id: `vision-directory-page-${index}`, jmeno: `Directory client ${index}`, stav: "klient", stitky: [] });
      }
    });
  });
  await signedInPage.waitForFunction(() => window.PapayaiRuntime.cti().clients?.rows.length === 36);
  assert.equal(await clientRows.count(), 30, "the directory must render the first 30 clients per batch");
  await clientsWorkspace.getByRole("button", { name: "Show more clients" }).click();
  assert.equal(await clientRows.count(), 36, "Show more must append the next client batch");
  await signedInPage.setViewportSize({ width: 390, height: 844 });
  assert.equal(await signedInPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true,
    "the client directory must fit a phone viewport");
  const clientButtonHeights = await clientsWorkspace.getByRole("button").evaluateAll(buttons =>
    buttons.map(button => button.getBoundingClientRect().height));
  assert.ok(clientButtonHeights.every(height => height >= 44), "Clients controls must keep 44px touch targets");
  await signedInPage.setViewportSize({ width: 1440, height: 900 });
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Overview" }).click();
  await signedInHome.waitFor();

  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Jobs" }).click();
  const emptyJobs = signedInPage.getByRole("region", { name: "Jobs workspace" });
  assert.equal(await emptyJobs.getByText("Nothing on the bench").isVisible(), true);
  assert.equal(await emptyJobs.locator("[data-job-row]").count(), 0,
    "an empty database must not produce placeholder job rows");
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Overview" }).click();
  await signedInHome.waitFor();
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
  await signedInPage.evaluate(() => {
    window.Etalon.data.zmen(db => {
      db.zakazky.push(
        { id: "vision-fixture-job-other", cislo: "2", klient: "vision-fixture-client", nazev: "Other fixture job", faze: 3, cena: 5000, termin: "", kdo: "another-owner" },
        { id: "vision-fixture-care-job", cislo: "3", klient: "vision-fixture-client", nazev: "Fixture care job", faze: 7, cena: 12000, termin: "", kdo: "vision-fixture" },
        { id: "vision-fixture-paid-job", cislo: "4", klient: "vision-fixture-client", nazev: "Paid fixture job", faze: 6, cena: 2500, termin: "", kdo: "another-owner" }
      );
    });
  });
  await signedInPage.waitForFunction(() => window.PapayaiRuntime.cti().jobs?.rows.length === 2);
  await signedInHome.getByRole("button", { name: /Fixture job/ }).click();
  assert.equal(await signedInPage.getByRole("heading", { name: "Jobs", exact: true }).count(), 1,
    "Home agenda actions must keep their legacy destination");
  const jobsWorkspace = signedInPage.getByRole("region", { name: "Jobs workspace" });
  assert.equal(await jobsWorkspace.locator('[data-job-row="vision-fixture-job"]').isVisible(), true);
  assert.equal(await jobsWorkspace.getByText("Fixture care job").isVisible(), true);
  assert.equal(await jobsWorkspace.getByText("Other fixture job").count(), 0,
    "Mine must retain the existing owner scope");
  assert.equal(await jobsWorkspace.getByText("Paid fixture job").isVisible(), true,
    "paid jobs remain in the separate archive");
  assert.equal(await jobsWorkspace.locator("[data-job-row]").count(), 2);
  const openFixtureJob = jobsWorkspace.getByRole("button", { name: "Open job 1 Fixture job" });
  assert.equal(await openFixtureJob.count(), 1, "job rows must open their detail summary");
  await openFixtureJob.click();
  const fixtureJobDetail = signedInPage.getByRole("region", { name: "1 Fixture job" });
  assert.equal(await fixtureJobDetail.isVisible(), true);
  assert.equal(await fixtureJobDetail.getByText("Fixture client", { exact: true }).isVisible(), true);
  assert.equal(await fixtureJobDetail.getByText("Call", { exact: true }).isVisible(), true);
  assert.equal(await fixtureJobDetail.getByText("Anyone", { exact: true }).isVisible(), true);
  const nextStepField = jobsWorkspace.getByRole("textbox", { name: "Next step" });
  assert.equal(await nextStepField.count(), 1, "next step must be editable in its detail");
  assert.equal(await nextStepField.getAttribute("placeholder"), "No next step");
  const jobNameField = jobsWorkspace.getByRole("textbox", { name: "Job name" });
  assert.equal(await jobNameField.count(), 1, "job name must be editable in its detail");
  await jobNameField.fill("Updated fixture job");
  await jobNameField.press("Tab");
  await signedInPage.waitForFunction(() => window.Etalon.data.zakazka("vision-fixture-job")?.nazev === "Updated fixture job");
  await jobNameField.focus();
  await signedInPage.evaluate(() => window.Etalon.data.zmen(db => {
    const job = db.zakazky.find(item => item.id === "vision-fixture-job");
    job.nazev = "Sync-updated fixture job";
    return true;
  }));
  await signedInPage.waitForFunction(() => window.Etalon.data.zakazka("vision-fixture-job")?.nazev === "Sync-updated fixture job");
  await signedInPage.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await jobNameField.evaluate(element => element.blur());
  await signedInPage.waitForFunction(() =>
    window.Etalon.data.zakazka("vision-fixture-job")?.nazev === "Sync-updated fixture job" &&
    document.getElementById("job-field-nazev")?.value === "Sync-updated fixture job",
  null, { timeout: 1000 });
  const priceField = jobsWorkspace.getByRole("textbox", { name: "Price" });
  await priceField.fill("16,250");
  await priceField.press("Tab");
  await signedInPage.waitForFunction(() => window.Etalon.data.zakazka("vision-fixture-job")?.cena === 16250);
  const estimateField = jobsWorkspace.getByRole("textbox", { name: "Estimated scope" });
  await estimateField.fill("40");
  await estimateField.press("Tab");
  await signedInPage.waitForFunction(() => window.Etalon.data.zakazka("vision-fixture-job")?.odhad === 40);
  const deadlineField = jobsWorkspace.getByLabel("Deadline");
  await deadlineField.fill("2026-10-12");
  await signedInPage.waitForFunction(() => window.Etalon.data.zakazka("vision-fixture-job")?.termin === "2026-10-12");
  await nextStepField.fill("Send the revised preview");
  await nextStepField.press("Tab");
  await signedInPage.waitForFunction(() => window.Etalon.data.zakazka("vision-fixture-job")?.dalsiKrok === "Send the revised preview");
  await signedInPage.setViewportSize({ width: 390, height: 844 });
  assert.equal(await signedInPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true,
    "job detail fields must fit a phone viewport");
  const fieldTargets = await jobsWorkspace.locator('[aria-labelledby^="job-field-"]').evaluateAll(elements =>
    elements.map(element => {
      const root = element.closest(".MuiInputBase-root");
      return root ? root.getBoundingClientRect().height : 0;
    }));
  assert.equal(fieldTargets.length, 5);
  assert.equal(fieldTargets.every(height => height >= 44), true,
    `job detail controls must meet the 44px touch target: ${fieldTargets.join(", ")}`);
  const jobNameControl = jobNameField.locator("xpath=..");
  const jobNameControlBox = await jobNameControl.boundingBox();
  assert.ok(jobNameControlBox);
  await signedInPage.mouse.click(jobNameControlBox.x + jobNameControlBox.width / 2, jobNameControlBox.y + 1);
  assert.equal(await jobNameField.evaluate(element => element === document.activeElement), true,
    "the full input control must focus its field when tapped");
  await signedInPage.setViewportSize({ width: 1440, height: 900 });
  assert.equal(await jobsWorkspace.getByRole("heading", { name: "1 Sync-updated fixture job", exact: true }).isVisible(), true);
  await jobsWorkspace.getByRole("button", { name: "Back to Jobs" }).click();
  assert.equal(await jobsWorkspace.locator("[data-job-row]").count(), 2,
    "back returns to the active list after edits");
  assert.equal(await jobsWorkspace.getByRole("button", { name: "Open job 1 Sync-updated fixture job" }).count(), 1);
  await jobsWorkspace.getByRole("button", { name: "Call 1" }).click();
  assert.equal(await jobsWorkspace.locator("[data-job-row]").count(), 1,
    "phase chips filter the active list");
  assert.equal(await jobsWorkspace.getByText("Fixture care job").count(), 0);
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Overview" }).click();
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Jobs" }).click();
  assert.equal(await jobsWorkspace.getByRole("button", { name: "Call 1" }).getAttribute("aria-pressed"), "true",
    "phase filters stay selected while switching views");
  await jobsWorkspace.getByRole("button", { name: "Clear phase filters" }).click();
  assert.equal(await jobsWorkspace.locator("[data-job-row]").count(), 2);
  await jobsWorkspace.getByRole("button", { name: "Everyone" }).click();
  assert.equal(await jobsWorkspace.getByText("Other fixture job").isVisible(), true,
    "Everyone must reuse the shared owner filter");
  assert.equal(await jobsWorkspace.locator("[data-job-row]").count(), 3);
  await jobsWorkspace.getByRole("button", { name: "Deposit 1" }).click();
  assert.equal(await jobsWorkspace.locator("[data-job-row]").count(), 1);
  assert.equal(await jobsWorkspace.getByText("Other fixture job").isVisible(), true);
  await signedInPage.setViewportSize({ width: 390, height: 844 });
  assert.equal(await signedInPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true,
    "the Jobs table must stay inside the phone viewport");
  const jobButtonHeights = await jobsWorkspace.getByRole("button").evaluateAll(buttons =>
    buttons.map(button => button.getBoundingClientRect().height));
  assert.ok(jobButtonHeights.every(height => height >= 44), "Jobs controls must keep 44px touch targets");
  assert.deepEqual(signedInErrors, []);
});
