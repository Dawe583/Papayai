"use strict";

const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
function relativeLuminance(color) {
  const values = color.match(/[\d.]+/g)?.slice(0, 3).map(Number);
  assert.equal(values?.length, 3, `Expected an RGB color, received ${color}`);
  const channels = values.map(value => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrastRatio(foreground, background) {
  const light = Math.max(relativeLuminance(foreground), relativeLuminance(background));
  const dark = Math.min(relativeLuminance(foreground), relativeLuminance(background));
  return (light + 0.05) / (dark + 0.05);
}
const fixtureScript = `window.Etalon.ucet = {
  ...window.Etalon.ucet,
  mam: () => true,
  kdo: () => ({ mail: "finance@example.test", uid: "finance-fixture" }),
  adresa: () => "https://papayai-finance.invalid",
  token: () => "finance-token",
  klic: () => "finance-key",
  priRelaci: () => () => {},
  obnov: () => Promise.resolve("ticho")
};
window.__financeRequests = [];
window.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === "string" ? input : input.url, window.location.href);
  window.__financeRequests.push({ url: url.href, method: init.method || "GET" });
  if (url.href === "https://papayai-finance.invalid/rest/v1/rpc/je_nas" && init.method === "POST") {
    return new Response("true", { status: 200, headers: { "Content-Type": "application/json" } });
  }
  throw new Error("Unexpected finance fixture request: " + url.href);
};`;

let browser;
let html;
let temporaryDirectory;

before(async () => {
  temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "papayai-finance-ui-"));
  const output = path.join(temporaryDirectory, "out");
  const build = spawnSync("python3", ["preview/build.py"], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, PAPAYAI_OUT: output, PAPAYAI_UI: "vision" }
  });
  assert.equal(build.status, 0, `${build.stdout}\n${build.stderr}`);
  const built = fs.readFileSync(path.join(output, "index.html"), "utf8");
  const coreEnd = built.indexOf("</script>");
  assert.notEqual(coreEnd, -1, "built HTML must contain the data core before the Vision UI bundle");
  html = built.slice(0, coreEnd + 9) + `<script>${fixtureScript}</script>` + built.slice(coreEnd + 9);
  browser = await chromium.launch({ headless: true });
});

after(async () => {
  if (browser) await browser.close();
  if (temporaryDirectory) fs.rmSync(temporaryDirectory, { recursive: true, force: true });
});

test("Cash, Cashflow, annual sheet, Runway, and scenarios use distinct real finance owners", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.stack || error.message));
  await page.setContent(html);
  await page.locator('[data-ui="vision-ready"]').waitFor();
  await page.waitForFunction(() => window.PapayaiRuntime?.cti().pripraveno && window.PapayaiRuntime.cti().ucet.prihlasen);
  const homeCashLink = await page.getByRole("button", { name: "Open cash", exact: true }).evaluate(element => ({
    foreground: getComputedStyle(element).color,
    backgrounds: [...getComputedStyle(element.closest("section")).backgroundImage.matchAll(/rgba?\([^)]*\)/g)]
      .map(match => match[0])
  }));
  assert.ok(Math.min(...homeCashLink.backgrounds.map(background => contrastRatio(homeCashLink.foreground, background))) >= 4.5,
    `Home actions must meet WCAG AA on dark Vision cards: ${JSON.stringify(homeCashLink)}`);

  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Cash", exact: true }).click();
  const cash = page.getByRole("region", { name: "Cash workspace" });
  await cash.waitFor({ timeout: 5000 });
  const ledgerHeading = await cash.getByRole("heading", { name: "Invoice ledger" }).evaluate(element => ({
    foreground: getComputedStyle(element).color,
    background: getComputedStyle(document.body).backgroundColor
  }));
  assert.ok(contrastRatio(ledgerHeading.foreground, ledgerHeading.background) >= 4.5,
    `Cash's ledger heading must remain legible on the light canvas: ${JSON.stringify(ledgerHeading)}`);
  const cashflowAction = await cash.getByRole("button", { name: "Open Cashflow" }).evaluate(element => ({
    foreground: getComputedStyle(element).color,
    background: getComputedStyle(document.body).backgroundColor
  }));
  assert.ok(contrastRatio(cashflowAction.foreground, cashflowAction.background) >= 4.5,
    `Cashflow navigation must remain legible on the light ledger page: ${JSON.stringify(cashflowAction)}`);
  const cashMetric = await cash.getByText("Collected this month", { exact: true }).evaluate(element => ({
    foreground: getComputedStyle(element).color,
    background: getComputedStyle(element.closest("[data-cash-value]")).backgroundColor
  }));
  assert.ok(contrastRatio(cashMetric.foreground, cashMetric.background) >= 4.5,
    `Cash summary labels must remain legible on their cards: ${JSON.stringify(cashMetric)}`);
  await page.evaluate(() => {
    const D = window.Etalon.data;
    const today = D.den(D.dnes());
    const overdueDate = D.den(new Date(D.dnes().getTime() - 10 * D.DEN));
    D.zmen(db => {
      db.nastaveni.zustatek = 10000;
      db.nastaveni.dphPlatce = false;
      db.naklady.push({ id: "finance-monthly-burn", popis: "popis", castka: 10000, mesicne: true, datum: today, druh: "software" });
      db.predplatne.push({ id: "finance-existing-sub", nazev: "predplatne", castka: 10000, dalsi: today });
      db.platby.push(
        { id: "finance-paid", zakazka: null, klient: null, cislo: "cislo", castka: 10000, zaklad: 10000, dph: 0, sazba: 0, druh: "doplatek", vystaveno: today, splatnost: today, zaplaceno: today },
        { id: "finance-overdue", zakazka: null, klient: null, cislo: "cislo", castka: 10000, zaklad: 10000, dph: 0, sazba: 0, druh: "doplatek", vystaveno: overdueDate, splatnost: overdueDate, zaplaceno: null, upominka: 0 }
      );
    });
  });

  assert.equal(await cash.locator("[data-cash-invoice]").count(), 2,
    "Cash must answer with invoice records, not the Runway forecast panels");
  assert.equal(await cash.locator('[data-cash-invoice="finance-paid"]').getByText("Paid", { exact: true }).count(), 1);
  assert.equal(await cash.locator('[data-cash-invoice="finance-overdue"]').getByText("Past due", { exact: true }).count(), 1);
  assert.equal(await cash.locator('[data-cash-invoice="finance-overdue"]').getByRole("button", { name: "Mark cislo paid" }).evaluate(element => getComputedStyle(element).color), "rgb(1, 181, 116)",
    "settling an issued invoice must use the Vision success token");
  assert.equal(await cash.getByRole("button", { name: "Open annual sheet" }).count(), 1);

  const annualOpener = cash.getByRole("button", { name: "Open annual sheet" });
  await annualOpener.click();
  const annual = page.getByRole("dialog", { name: "Annual sheet" });
  await annual.waitFor({ state: "visible" });
  const annualWidth = await annual.evaluate(element => ({ panel: element.getBoundingClientRect().width, viewport: window.innerWidth }));
  assert.ok(annualWidth.panel >= annualWidth.viewport - 1,
    `the annual bottom sheet must span the viewport, not inherit the 250px sidenav width: ${JSON.stringify(annualWidth)}`);
  for (const width of [320, 390, 402, 768, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const sheetLayout = await annual.evaluate(element => ({
      panel: element.getBoundingClientRect().width,
      viewport: window.innerWidth,
      page: document.documentElement.scrollWidth
    }));
    assert.ok(sheetLayout.panel >= width - 1 && sheetLayout.page <= width,
      `the annual sheet must fill the viewport without page overflow at ${width}px: ${JSON.stringify(sheetLayout)}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  assert.equal(await annual.evaluate(element => getComputedStyle(element).backgroundColor), "rgb(255, 255, 255)",
    "Cash's annual sheet must use the light ledger surface");
  assert.equal(await annual.locator("[data-annual-month]").count(), 12,
    "the annual sheet must show all twelve actual paid-income months");
  const forecastTab = annual.getByRole("button", { name: "Forecast balance", exact: true });
  assert.equal(await forecastTab.evaluate(element => getComputedStyle(element).color), "rgb(71, 84, 103)",
    "inactive annual-sheet controls must remain readable on the light sheet");
  await annual.getByRole("button", { name: "Forecast balance", exact: true }).click();
  assert.equal(await annual.locator("[data-forecast-month]").count(), 12,
    "the forecast must keep all twelve projected months");
  assert.match(await annual.locator("[data-forecast-month]").first().innerText(), /-\d/,
    "a negative projected balance must remain visible");
  const safeAreaPadding = await annual.evaluate(element => parseFloat(getComputedStyle(element).paddingBottom));
  assert.ok(safeAreaPadding >= 16, "the bottom sheet must keep space above the device safe area");
  await page.keyboard.press("Escape");
  await annual.waitFor({ state: "hidden" });
  assert.equal(await annualOpener.evaluate(element => element === document.activeElement), true,
    "closing the annual sheet must return focus to its opener");

  for (const width of [320, 390, 402, 768, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await page.evaluate(() => ({
      pageWidth: document.documentElement.scrollWidth,
      offenders: Array.from(document.querySelectorAll("body *"))
        .map(element => {
          const rect = element.getBoundingClientRect();
          return { tag: element.tagName, name: element.getAttribute("aria-label") || element.textContent?.trim().slice(0, 40), left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width), scrollWidth: element.scrollWidth, overflowX: getComputedStyle(element).overflowX };
        })
        .filter(item => item.right > window.innerWidth + 1 || item.left < -1)
        .slice(0, 12)
    }));
    assert.equal(overflow.pageWidth <= width, true,
      `Cash must not create page-level horizontal scrolling at ${width}px: ${JSON.stringify(overflow)}`);
  }


  await cash.getByRole("button", { name: "Open Cashflow", exact: true }).click();
  const cashflow = page.getByRole("region", { name: "Cashflow workspace" });
  await cashflow.waitFor({ timeout: 5000 });
  assert.equal(await cashflow.locator('[data-subscription-id="finance-existing-sub"]').count(), 1);
  assert.equal(await cashflow.locator('[data-overdue-invoice="finance-overdue"]').count(), 1);
  assert.equal(await page.evaluate(() => typeof window.Etalon.cashflow?.pridejPredplatne), "function",
    "Vision must load the shared Cashflow data owner without loading its legacy renderer");
  const advanceAction = cashflow.locator('[data-subscription-id="finance-existing-sub"]').getByRole("button", { name: "Advance next date for predplatne" });
  assert.equal(await advanceAction.evaluate(element => getComputedStyle(element).color), "rgb(203, 213, 225)",
    "secondary actions must use the Vision text token on dark cards");
  assert.equal(await cashflow.getByText("Not recorded as a VAT payer").evaluate(element => getComputedStyle(element).color), "rgb(255, 255, 255)",
    "the VAT payer label must remain readable on the Vision dark surface");

  await cashflow.getByRole("button", { name: "Add subscription", exact: true }).click();
  const subscriptionDialog = page.getByRole("dialog", { name: "New subscription" });
  await subscriptionDialog.waitFor({ state: "visible" });
  await subscriptionDialog.getByRole("textbox", { name: "Subscription name" }).fill("nazev");
  await subscriptionDialog.getByRole("spinbutton", { name: "Monthly amount" }).fill("10000");
  await subscriptionDialog.getByRole("button", { name: "Add subscription", exact: true }).click();
  await page.waitForFunction(() => window.Etalon.data.db.predplatne.some(item => item.nazev === "nazev" && item.castka === 10000));
  const originalNextDate = await page.evaluate(() => window.Etalon.data.db.predplatne.find(item => item.nazev === "nazev").dalsi);
  const addedSubscription = cashflow.locator('[data-subscription-id]').filter({ hasText: "nazev" });
  await addedSubscription.waitFor({ state: "visible" });
  assert.equal(await addedSubscription.count(), 1, "creating a subscription must add its row to Cashflow");

  const paymentCountBeforeAdvance = await page.evaluate(() => window.Etalon.data.db.platby.length);
  await addedSubscription.getByRole("button", { name: "Advance next date for nazev" }).click();
  await page.waitForFunction(previous => window.Etalon.data.db.predplatne.find(item => item.nazev === "nazev")?.dalsi !== previous, originalNextDate);
  assert.equal(await page.evaluate(() => window.Etalon.data.db.platby.length), paymentCountBeforeAdvance,
    "advancing a subscription date must not record a payment");
  await addedSubscription.getByRole("button", { name: "Remove nazev" }).click();
  const removeSubscription = page.getByRole("dialog", { name: "Remove subscription?" });
  await removeSubscription.getByRole("button", { name: "Remove subscription", exact: true }).click();
  await addedSubscription.waitFor({ state: "detached" });

  const vatSwitch = cashflow.getByRole("checkbox", { name: "VAT payer" });
  await vatSwitch.click();
  await page.waitForFunction(() => window.Etalon.data.db.nastaveni.dphPlatce === true);
  await vatSwitch.click();
  await page.waitForFunction(() => window.Etalon.data.db.nastaveni.dphPlatce === false);

  for (const width of [320, 390, 402, 768, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true,
      `Cashflow must not create page-level horizontal scrolling at ${width}px`);
  }


  const reminder = cashflow.locator('[data-overdue-invoice="finance-overdue"]');
  assert.equal(await reminder.getByRole("button", { name: "Mark reminder sent", exact: true }).evaluate(element => getComputedStyle(element).color), "rgb(1, 181, 116)",
    "reminder acknowledgement must use the Vision success token");
  await reminder.getByRole("button", { name: "Mark reminder sent", exact: true }).click();
  const reminderDialog = page.getByRole("dialog", { name: "Record reminder" });
  await reminderDialog.waitFor({ state: "visible" });
  await reminderDialog.getByRole("button", { name: "I sent it", exact: true }).click();
  await page.waitForFunction(() => window.Etalon.data.db.platby.find(item => item.id === "finance-overdue")?.upominka === 1);

  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Runway", exact: true }).click();
  const runway = page.getByRole("region", { name: "Runway workspace" });
  await runway.waitFor({ timeout: 5000 });
  assert.equal(await runway.locator("[data-runway-month]").count(), 12,
    "Runway must chart the full twelve-month owner projection");
  assert.equal(await runway.getByRole("img", { name: /committed and weighted/i }).count(), 1,
    "Runway must distinguish certain income from weighted pipeline");
  assert.equal(await runway.getByRole("button", { name: "Explore scenarios", exact: true }).count(), 1);
  const runwayMutedCopy = await runway.getByText("Committed and weighted income are shown separately; weighted pipeline is not guaranteed cash.", { exact: true }).evaluate(element => ({
    foreground: getComputedStyle(element).color,
    backgrounds: [...getComputedStyle(element.closest('[aria-label="Income confidence"]')).backgroundImage.matchAll(/rgba?\([^)]*\)/g)]
      .map(match => match[0])
  }));
  assert.ok(runwayMutedCopy.backgrounds.length >= 2,
    `Runway copy must remain on the dark forecast surface: ${JSON.stringify(runwayMutedCopy)}`);
  assert.ok(Math.min(...runwayMutedCopy.backgrounds.map(background => contrastRatio(runwayMutedCopy.foreground, background))) >= 4.5,
    `Runway explanatory text must meet WCAG AA against every gradient stop: ${JSON.stringify(runwayMutedCopy)}`);
  const balanceHelp = await runway.getByText("Enter a positive koruna amount. Decimals are rounded to whole korunas; zero is treated as unrecorded.", { exact: true }).evaluate(element => ({
    foreground: getComputedStyle(element).color,
    backgrounds: [...getComputedStyle(element.closest('[aria-label="Starting balance"]')).backgroundImage.matchAll(/rgba?\([^)]*\)/g)]
      .map(match => match[0])
  }));
  assert.ok(Math.min(...balanceHelp.backgrounds.map(background => contrastRatio(balanceHelp.foreground, background))) >= 4.5,
    `Runway balance help must meet WCAG AA against its dark surface: ${JSON.stringify(balanceHelp)}`);
  const incomeChart = runway.getByRole("img", { name: /committed and weighted/i });
  assert.equal(await incomeChart.locator("rect").first().evaluate(element => getComputedStyle(element).fill), "rgb(0, 117, 255)",
    "committed income must use the pinned Vision brand token instead of the browser's default black");
  const weightedBar = await incomeChart.locator("rect").nth(1).evaluate(element => ({
    computed: getComputedStyle(element).fill,
    attribute: element.getAttribute("fill")
  }));
  assert.equal(weightedBar.computed, "rgb(255, 181, 71)",
    `weighted income must use the pinned Vision warning token: ${JSON.stringify(weightedBar)}`);
  assert.equal(await incomeChart.locator("text").first().evaluate(element => getComputedStyle(element).fill), "rgb(203, 213, 225)",
    "chart labels must use the Vision text token");
  const tableVisibility = await runway.getByRole("table", { name: "Twelve-month runway" }).evaluate(table => ({
    tableWidth: table.getBoundingClientRect().width,
    viewportWidth: table.parentElement.clientWidth
  }));
  assert.ok(tableVisibility.viewportWidth >= tableVisibility.tableWidth - 1,
    `All desktop runway columns must be visible without horizontal scrolling: ${JSON.stringify(tableVisibility)}`);


  const balanceField = runway.getByRole("textbox", { name: "Current account balance (CZK)" });
  await balanceField.fill("1,5");
  await runway.getByRole("button", { name: "Save balance", exact: true }).click();
  await page.waitForFunction(() => window.Etalon.data.db.nastaveni.zustatek === 2);
  assert.equal(await page.evaluate(() => window.Etalon.data.db.nastaveni.zustatek), 2,
    "comma-decimal koruna input must round to the nearest whole koruna");
  await balanceField.fill("10000");
  await runway.getByRole("button", { name: "Save balance", exact: true }).click();
  await page.waitForFunction(() => window.Etalon.data.db.nastaveni.zustatekKdy === window.Etalon.data.den(window.Etalon.data.dnes()));
  await runway.getByText(/Current recorded balance:/).waitFor({ state: "visible" });

  const scenarioOpener = runway.getByRole("button", { name: "Explore scenarios", exact: true });
  await scenarioOpener.click();
  const scenario = page.getByRole("dialog", { name: "Runway scenarios" });
  await scenario.waitFor({ state: "visible", timeout: 5000 });
  await page.waitForFunction(dialog => getComputedStyle(dialog.parentElement).opacity === "1",
    await scenario.elementHandle(), { timeout: 5000 });
  assert.equal(await scenario.evaluate(element => getComputedStyle(element).backgroundColor), "rgb(15, 21, 53)",
    "scenario controls must use the same Vision dark surface as finance workspaces");
  assert.equal(await scenario.getByRole("heading", { name: "Runway scenarios" }).evaluate(element => getComputedStyle(element).color), "rgb(255, 255, 255)",
    "scenario title must stay readable on the opaque Vision dialog surface");
  assert.equal(await scenario.evaluate(element => getComputedStyle(element).backgroundImage), "none",
    "scenario modal content must not blend with page text through the translucent card gradient");
  assert.equal(await scenario.getByRole("button", { name: "Reset scenario", exact: true }).evaluate(element => getComputedStyle(element).color), "rgb(203, 213, 225)",
    "scenario reset must be a legible secondary action on the dark dialog");
  assert.equal(await scenario.getByRole("button", { name: "Close", exact: true }).evaluate(element => getComputedStyle(element).color), "rgb(203, 213, 225)",
    "scenario dismissal must be a legible secondary action on the dark dialog");
  const jobSlider = scenario.getByRole("slider", { name: "Job amount" });
  assert.equal(await scenario.getByRole("slider").count(), 4,
    "scenarios must expose the four supported model levers");
  const beforeScenario = await page.evaluate(() => JSON.stringify(window.Etalon.data.db));
  await jobSlider.focus();
  await jobSlider.press("End");
  assert.notEqual(await scenario.getByText("No changes yet", { exact: true }).count(), 1,
    "changing a lever must calculate a scenario");
  assert.equal(await page.evaluate(() => JSON.stringify(window.Etalon.data.db)), beforeScenario,
    "scenario calculations must not write to the real data store");
  await scenario.getByRole("button", { name: "Reset scenario", exact: true }).click();
  assert.equal(await jobSlider.getAttribute("aria-valuenow"), "0",
    "reset must restore the real no-change baseline");
  await page.keyboard.press("Escape");
  await scenario.waitFor({ state: "hidden" });
  assert.equal(await scenarioOpener.evaluate(element => element === document.activeElement), true,
    "closing scenarios must return focus to their opener");
  await runway.getByRole("button", { name: "Clear balance", exact: true }).click();
  const clearBalance = page.getByRole("dialog", { name: "Clear recorded balance?" });
  assert.equal(await clearBalance.getByRole("button", { name: "Cancel", exact: true }).evaluate(element => getComputedStyle(element).color), "rgb(203, 213, 225)",
    "balance-clear cancellation must remain readable on the dark dialog");
  assert.equal(await clearBalance.getByRole("button", { name: "Clear balance", exact: true }).evaluate(element => getComputedStyle(element).color), "rgb(227, 26, 26)",
    "clearing a saved balance must remain visibly destructive");
  await clearBalance.getByRole("button", { name: "Clear balance", exact: true }).click();
  await page.waitForFunction(() => window.Etalon.data.db.nastaveni.zustatek === 0 && window.Etalon.data.db.nastaveni.zustatekKdy === "");
  await runway.getByText("Projected balances are unknown until an account balance is recorded.", { exact: true }).waitFor({ state: "visible" });

  for (const width of [320, 390, 402, 768, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await page.evaluate(() => ({
      pageWidth: document.documentElement.scrollWidth,
      offenders: Array.from(document.querySelectorAll("body *"))
        .map(element => {
          const rect = element.getBoundingClientRect();
          return { tag: element.tagName, name: element.getAttribute("aria-label") || element.textContent?.trim().slice(0, 40), left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width), scrollWidth: element.scrollWidth, overflowX: getComputedStyle(element).overflowX };
        })
        .filter(item => item.right > window.innerWidth + 1 || item.left < -1)
        .slice(0, 12)
    }));
    assert.equal(overflow.pageWidth <= width, true,
      `Runway must not create page-level horizontal scrolling at ${width}px: ${JSON.stringify(overflow)}`);
  }


  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Cash", exact: true }).click();
  const cashAfterCollection = page.getByRole("region", { name: "Cash workspace" });
  await cashAfterCollection.locator('[data-cash-invoice="finance-overdue"]')
    .getByRole("button", { name: "Mark cislo paid" }).click();
  await page.waitForFunction(() => Boolean(window.Etalon.data.db.platby.find(item => item.id === "finance-overdue")?.zaplaceno));
  await cashAfterCollection.locator('[data-cash-invoice="finance-overdue"]').getByText("Paid", { exact: true }).waitFor({ state: "visible" });


  assert.deepEqual(pageErrors, []);
  await page.close();
});
