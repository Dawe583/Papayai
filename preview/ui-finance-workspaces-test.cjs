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
function compositeRgba(foreground, background) {
  const overlay = foreground.match(/[\d.]+/g)?.map(Number);
  const canvas = background.match(/[\d.]+/g)?.slice(0, 3).map(Number);
  assert.equal(overlay?.length, 4, `Expected an RGBA overlay, received ${foreground}`);
  assert.equal(canvas?.length, 3, `Expected an RGB canvas, received ${background}`);
  return `rgb(${overlay.slice(0, 3).map((channel, index) => Math.round(channel * overlay[3] + canvas[index] * (1 - overlay[3]))).join(", ")})`;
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
window.__invoiceSequence = 0;
window.__invoiceNumberFailure = false;
window.__financeRequests = [];
window.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === "string" ? input : input.url, window.location.href);
  window.__financeRequests.push({ url: url.href, method: init.method || "GET" });
  if (url.href === "https://papayai-finance.invalid/rest/v1/rpc/je_nas" && init.method === "POST") {
    return new Response("true", { status: 200, headers: { "Content-Type": "application/json" } });
  }
  if (url.href === "https://papayai-finance.invalid/rest/v1/rpc/dalsi_cislo_faktury" && init.method === "POST") {
    if (window.__invoiceNumberFailure) return new Response("", { status: 503 });
    return new Response(JSON.stringify("INV-TEST-" + String(++window.__invoiceSequence).padStart(3, "0")), { status: 200, headers: { "Content-Type": "application/json" } });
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
  await page.getByRole("button", { name: "Open Overview", exact: true }).click();
  await page.locator('section[data-route-id="prehled"]').waitFor();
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
  assert.equal(await cashflow.getByRole("heading", { name: "Recurring obligations", exact: true }).count(), 1,
    "Cashflow must lead with its own workflow title");
  const commitmentsPanel = cashflow.getByRole("region", { name: "Monthly commitments", exact: true });
  const commitmentsSurface = await commitmentsPanel.evaluate(section => {
    const style = getComputedStyle(section);
    return {
      radius: style.borderRadius,
      shadow: style.boxShadow,
      background: style.backgroundColor,
      image: style.backgroundImage
    };
  });
  assert.deepEqual(commitmentsSurface, {
    radius: "0px",
    shadow: "none",
    background: "rgba(0, 0, 0, 0)",
    image: "none"
  }, `Cashflow must use a flat ledger surface, not the legacy dark gradient cards: ${JSON.stringify(commitmentsSurface)}`);
  assert.equal(await cashflow.locator('[data-subscription-id="finance-existing-sub"]').count(), 1);
  assert.equal(await cashflow.locator('[data-overdue-invoice="finance-overdue"]').count(), 1);
  const dueLedger = cashflow.getByRole("region", { name: "Due ledger", exact: true });
  assert.equal(await dueLedger.count(), 1, "Cashflow must group upcoming subscriptions and overdue invoices in one dated ledger");
  assert.equal(await cashflow.getByRole("region", { name: "Subscriptions", exact: true }).count(), 0,
    "Cashflow must not split the dated commitments back into a separate subscription panel");
  assert.equal(await cashflow.getByRole("region", { name: "Overdue invoices", exact: true }).count(), 0,
    "Cashflow must not split overdue items from the dated ledger");
  const dueRows = dueLedger.getByRole("listitem");
  assert.equal(await dueRows.count(), 2, "the dated ledger must contain one row per existing due item");
  assert.match(await dueRows.nth(0).innerText(), /cislo/,
    "an overdue invoice dated before the subscription must appear first");
  assert.match(await dueRows.nth(1).innerText(), /predplatne/,
    "the later subscription date must follow the overdue invoice");
  assert.equal(await page.evaluate(() => typeof window.Etalon.cashflow?.pridejPredplatne), "function",
    "Vision must load the shared Cashflow data owner without loading its legacy renderer");
  const advanceAction = cashflow.locator('[data-subscription-id="finance-existing-sub"]').getByRole("button", { name: "Advance next date for predplatne" });
  const advanceActionStyle = await advanceAction.evaluate(element => ({
    foreground: getComputedStyle(element).color,
    background: getComputedStyle(document.body).backgroundColor
  }));
  assert.ok(contrastRatio(advanceActionStyle.foreground, advanceActionStyle.background) >= 4.5,
    `secondary subscription actions must remain readable on the Cashflow canvas: ${JSON.stringify(advanceActionStyle)}`);
  const vatLabelStyle = await cashflow.getByText("Not recorded as a VAT payer").evaluate(element => ({
    foreground: getComputedStyle(element).color,
    background: getComputedStyle(document.body).backgroundColor
  }));
  assert.ok(contrastRatio(vatLabelStyle.foreground, vatLabelStyle.background) >= 4.5,
    `the VAT payer label must remain readable on the Cashflow canvas: ${JSON.stringify(vatLabelStyle)}`);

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
  await removeSubscription.getByRole("button", { name: "Cancel", exact: true }).click();
  assert.equal(await page.evaluate(() => window.Etalon.data.db.predplatne.some(item => item.nazev === "nazev")), true,
    "canceling subscription removal must preserve the canonical record");
  await removeSubscription.waitFor({ state: "hidden" });
  await addedSubscription.getByRole("button", { name: "Remove nazev" }).click();
  await removeSubscription.getByRole("button", { name: "Remove subscription", exact: true }).click();
  await addedSubscription.waitFor({ state: "detached" });
  await page.evaluate(() => window.Etalon.data.zmen(db => { db.predplatne = []; }));
  await cashflow.getByText("No recurring subscriptions recorded. Add one to track its next date.", { exact: true }).waitFor();
  assert.equal(await dueLedger.getByRole("listitem").count(), 1,
    "clearing subscriptions must leave the overdue invoice in the shared due ledger");
  assert.equal(await cashflow.getByRole("button", { name: "Add subscription", exact: true }).isVisible(), true,
    "the empty subscriptions state must keep its create action available");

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
  const reminderButtonStyle = await reminder.getByRole("button", { name: "Mark reminder sent", exact: true }).evaluate(element => ({
    foreground: getComputedStyle(element).color,
    background: getComputedStyle(document.body).backgroundColor
  }));
  assert.ok(contrastRatio(reminderButtonStyle.foreground, reminderButtonStyle.background) >= 4.5,
    `reminder acknowledgement must remain readable on the Cashflow canvas: ${JSON.stringify(reminderButtonStyle)}`);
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
  const incomeSvg = incomeChart.locator("svg.apexcharts-svg");
  await incomeSvg.waitFor();
  assert.equal(await incomeChart.locator(".apexcharts-series").count(), 2,
    "Runway income confidence must render committed and weighted series through the pinned Apex chart");
  const incomeStrokes = await incomeChart.locator(".apexcharts-series path[stroke]").evaluateAll(paths =>
    paths.map(path => path.getAttribute("stroke")?.toLowerCase())
  );
  assert.deepEqual(incomeStrokes, ["#0075ff", "#ffb547"],
    `Committed and weighted series must retain Vision brand and warning colors: ${JSON.stringify(incomeStrokes)}`);
  const balanceChart = runway.getByRole("img", { name: /projected account balance/i });
  await balanceChart.locator("svg.apexcharts-svg").waitFor();
  assert.equal(await balanceChart.locator(".apexcharts-series").count(), 1,
    "Monthly cash path must render the owner balance series through the pinned Apex chart");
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

async function measureElementBounds(locator) {
  return locator.evaluate(element => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x, y, width, height, right: x + width, bottom: y + height };
  });
}

async function assertSideBySide(first, second, label) {
  const [a, b] = await Promise.all([measureElementBounds(first), measureElementBounds(second)]);
  const separated = a.right <= b.x + 1 || b.right <= a.x + 1;
  const overlapY = a.y < b.bottom && b.y < a.bottom;
  assert.ok(separated && overlapY, `${label} must be side-by-side: ${JSON.stringify({ first: a, second: b })}`);
}

async function assertStacked(first, second, label) {
  const [a, b] = await Promise.all([measureElementBounds(first), measureElementBounds(second)]);
  const sameColumn = Math.abs(a.x - b.x) <= 1 && Math.abs(a.width - b.width) <= 2;
  const separated = a.bottom <= b.y + 1 || b.bottom <= a.y + 1;
  assert.ok(sameColumn && separated, `${label} must stack: ${JSON.stringify({ first: a, second: b })}`);
}

async function assertNoPageOverflow(page, label) {
  const size = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth
  }));
  assert.ok(size.document <= size.viewport, `${label} must not overflow horizontally: ${JSON.stringify(size)}`);
}

test("Cash and Runway route copy describes distinct financial workflows", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.stack || error.message));

  try {
    await page.setContent(html);
    await page.locator('[data-ui="vision-ready"]').waitFor();
    await page.waitForFunction(() => window.PapayaiRuntime?.cti().pripraveno && window.PapayaiRuntime.cti().ucet.prihlasen);

    const navigation = page.getByRole("navigation", { name: "Main navigation" });
    await navigation.getByRole("button", { name: "Cash", exact: true }).click();
    const cashDescription = page.locator('[data-route-id="kasa"] .MuiTypography-body2').first();
    await cashDescription.waitFor({ state: "visible", timeout: 5000 });
    const cashCopy = (await cashDescription.innerText()).trim();

    await navigation.getByRole("button", { name: "Runway", exact: true }).click();
    const runwayDescription = page.locator('[data-route-id="vyhled"] .MuiTypography-body2').first();
    await runwayDescription.waitFor({ state: "visible", timeout: 5000 });
    const runwayCopy = (await runwayDescription.innerText()).trim();

    assert.notEqual(cashCopy, runwayCopy, "Cash and Runway must describe distinct workflows");
    assert.match(cashCopy, /invoices/i, "Cash copy must mention invoices");
    assert.match(cashCopy, /receivables|work ready to bill/i,
      "Cash copy must mention receivables or work ready to bill");
    assert.match(runwayCopy, /recorded (?:account )?balance/i,
      "Runway copy must explain the need for a recorded balance");
    assert.match(runwayCopy, /committed/i, "Runway copy must mention committed income");
    assert.match(runwayCopy, /weighted/i, "Runway copy must mention weighted income");
    assert.match(runwayCopy, /income/i, "Runway copy must identify income");
    assert.match(runwayCopy, /monthly outflow/i, "Runway copy must mention monthly outflow");
    assert.doesNotMatch(runwayCopy, /This Papayai destination is unavailable in this build\\./,
      "Runway must not use unavailable-destination fallback copy");
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.close();
  }
});

test("Cash leads with a semantic receivables position and keeps invoice records distinct", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.stack || error.message));

  try {
    await page.setContent(html);
    await page.locator('[data-ui="vision-ready"]').waitFor();
    await page.waitForFunction(() => window.PapayaiRuntime?.cti().pripraveno && window.PapayaiRuntime.cti().ucet.prihlasen);
    await page.evaluate(() => {
      const D = window.Etalon.data;
      const today = D.den(D.dnes());
      D.zmen(db => {
        db.nastaveni.dphPlatce = false;
        db.platby.push({
          id: "cash-layout-invoice",
          zakazka: null,
          klient: null,
          cislo: "cislo",
          castka: 10000,
          zaklad: 10000,
          dph: 0,
          sazba: 0,
          druh: "doplatek",
          vystaveno: today,
          splatnost: today,
          zaplaceno: null
        });
      });
    });

    const navigation = page.getByRole("navigation", { name: "Main navigation" });
    await navigation.getByRole("button", { name: "Cash", exact: true }).click();
    const cash = page.getByRole("region", { name: "Cash workspace" });
    await cash.waitFor({ timeout: 5000 });
    const receivables = cash.getByRole("region", { name: "Receivables position", exact: true });
    const issuedInvoices = cash.getByRole("region", { name: "Issued invoices", exact: true });
    const readyToInvoice = cash.getByRole("region", { name: "Ready to invoice", exact: true });
    assert.equal(await receivables.count(), 1, "Cash must expose one receivables position");
    assert.equal(await issuedInvoices.count(), 1, "Cash must expose issued invoice records separately");
    assert.equal(await readyToInvoice.count(), 1, "Cash must expose a separate billing queue");
    const invoiceSurfaces = await Promise.all([issuedInvoices, readyToInvoice].map(section => section.evaluate(element => {
      const style = getComputedStyle(element);
      return {
        radius: style.borderRadius,
        shadow: style.boxShadow,
        backgroundImage: style.backgroundImage,
        backdropFilter: style.backdropFilter,
        padding: style.padding
      };
    })));
    for (const [index, surface] of invoiceSurfaces.entries()) {
      assert.equal(surface.radius, "20px", `Billing Card ${index} must use the pinned xl radius: ${JSON.stringify(surface)}`);
      assert.notEqual(surface.shadow, "none", `Billing Card ${index} must keep the pinned elevation: ${JSON.stringify(surface)}`);
      assert.match(surface.backgroundImage, /^linear-gradient\(/, `Billing Card ${index} must use the pinned card gradient: ${JSON.stringify(surface)}`);
      assert.equal(surface.backdropFilter, "blur(120px)", `Billing Card ${index} must match pinned Card material: ${JSON.stringify(surface)}`);
      assert.equal(surface.padding, "22px", `Billing Card ${index} must use pinned card padding: ${JSON.stringify(surface)}`);
    }
    assert.deepEqual(await receivables.locator("dt").allTextContents(),
      ["Collected this month", "Open invoices", "Past due", "Unbilled work"]);
    const receivableValues = await receivables.locator("dd").allTextContents();
    assert.equal(receivableValues.length, 4, "each receivables label must have its own value");
    assert.match(receivableValues[1], /10,000 CZK/,
      `the seeded unpaid invoice must remain visible as an open receivable: ${receivableValues[1]}`);
    assert.equal(await cash.getByRole("region", { name: "Receivables overview", exact: true }).count(), 0,
      "Cash must no longer use the generic receivables card grid");
    const [receivablesBounds, invoiceBounds] = await Promise.all([
      measureElementBounds(receivables),
      measureElementBounds(issuedInvoices)
    ]);
    assert.ok(receivablesBounds.bottom <= invoiceBounds.y + 1,
      `Cash must lead with its receivables position before the invoice ledger: ${JSON.stringify({ receivablesBounds, invoiceBounds })}`);
    const desktopBillingColumns = await Promise.all([
      measureElementBounds(readyToInvoice),
      measureElementBounds(issuedInvoices)
    ]);
    assert.ok(desktopBillingColumns[0].x < desktopBillingColumns[1].x,
      `Cash billing work must lead the main column, with issued invoices in the right sidebar: ${JSON.stringify(desktopBillingColumns)}`);
    await assertSideBySide(issuedInvoices, readyToInvoice, "Cash invoice ledger and billing queue");
    await page.setViewportSize({ width: 1024, height: 900 });
    const lgBillingColumns = await Promise.all([
      measureElementBounds(issuedInvoices),
      measureElementBounds(readyToInvoice)
    ]);
    assert.ok(Math.abs(lgBillingColumns[0].width / (lgBillingColumns[0].width + lgBillingColumns[1].width) - 5 / 12) < 0.02,
      `Cash issued invoices must occupy the pinned Billing lg sidebar: ${JSON.stringify(lgBillingColumns)}`);
    assert.ok(lgBillingColumns[1].x < lgBillingColumns[0].x,
      `Cash ready-to-invoice work must stay in the left lg primary column: ${JSON.stringify(lgBillingColumns)}`);

    await page.setViewportSize({ width: 1440, height: 900 });
    const xlBillingColumns = await Promise.all([
      measureElementBounds(issuedInvoices),
      measureElementBounds(readyToInvoice)
    ]);
    assert.ok(Math.abs(xlBillingColumns[0].width / (xlBillingColumns[0].width + xlBillingColumns[1].width) - 4 / 12) < 0.02,
      `Cash issued invoices must occupy the pinned Billing xl sidebar: ${JSON.stringify(xlBillingColumns)}`);
    assert.ok(xlBillingColumns[1].x < xlBillingColumns[0].x,
      `Cash ready-to-invoice work must stay in the left xl primary column: ${JSON.stringify(xlBillingColumns)}`);


    const invoiceList = issuedInvoices.getByRole("list");
    assert.equal(await invoiceList.count(), 1, "issued invoices must use the pinned vertical-list composition");
    const invoiceListItem = invoiceList.getByRole("listitem").filter({ hasText: "cislo" });
    assert.equal(await invoiceListItem.count(), 1, "the seeded 10,000 CZK invoice must appear as one issued-invoice list item");
    assert.equal(await invoiceListItem.getByRole("button", { name: "Open invoice cislo", exact: true }).count(), 1,
      "the issued invoice item must retain its real detail action");
    const invoiceStatus = invoiceListItem.locator(".MuiChip-root");
    assert.equal(await invoiceStatus.innerText(), "Open", "the invoice status must remain explicit");
    assert.equal(await invoiceStatus.evaluate(element => getComputedStyle(element).color), "rgb(255, 255, 255)",
      "invoice status must use the pinned Card's white foreground");
    assert.equal(await cash.getByRole("region", { name: /Calendar-year turnover/ }).count(), 1,
      "Cash must retain its calendar-year information panel");

    await page.setViewportSize({ width: 390, height: 844 });
    await assertStacked(receivables, issuedInvoices, "Cash receivables and invoices at 390px");
    await assertStacked(readyToInvoice, issuedInvoices, "Cash billing work and invoice sidebar at 390px");
    await assertNoPageOverflow(page, "Cash at 390px");
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.close();
  }
});

test("Runway adapts the pinned Vision Dashboard composition", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.stack || error.message));

  try {
    await page.setContent(html);
    await page.locator('[data-ui="vision-ready"]').waitFor();
    await page.waitForFunction(() => window.PapayaiRuntime?.cti().pripraveno && window.PapayaiRuntime.cti().ucet.prihlasen);
    await page.evaluate(() => {
      const D = window.Etalon.data;
      const today = D.den(D.dnes());
      D.zmen(db => {
        db.nastaveni.zustatek = 10000;
        db.nastaveni.zustatekKdy = today;
      });
    });

    await page.getByRole("navigation", { name: "Main navigation" })
      .getByRole("button", { name: "Runway", exact: true }).click();
    const runway = page.getByRole("region", { name: "Runway workspace" });
    await runway.waitFor({ timeout: 5000 });
    const figures = runway.getByRole("region", { name: "Runway figures", exact: true });
    const figureCards = figures.locator("[data-runway-figure]");
    const figureNames = await figures.locator("[data-runway-figure-title]").allTextContents();
    const figureValues = await figures.locator("[data-runway-figure-value]").allTextContents();
    assert.equal(await figureCards.count(), 4, "Runway must use the pinned Dashboard's four KPI cards");
    assert.deepEqual(figureNames, ["Account balance", "Committed income", "Weighted pipeline", "Monthly outflow"],
      "Runway KPI cards must retain the four canonical finance facts");
    assert.ok(figureValues[0].includes("10,000"), `recorded balance must remain visible: ${figureValues[0]}`);
    const valueDigits = text => text.replace(/[^\d]/g, "");
    assert.equal(await figureCards.locator("svg[aria-hidden='true'] path[d]").count(), 4,
      "each Runway KPI card must render its vector icon instead of a missing icon font");
    assert.equal(valueDigits(figureValues[1]), "0", `committed income must preserve its real zero: ${figureValues[1]}`);
    assert.equal(valueDigits(figureValues[2]), "0", `weighted pipeline must preserve its real zero: ${figureValues[2]}`);
    assert.equal(valueDigits(figureValues[3]), "9984", `monthly outflow must remain canonical: ${figureValues[3]}`);
    await assertSideBySide(figureCards.nth(0), figureCards.nth(1), "Runway KPI cards at 1440px");
    await assertSideBySide(figureCards.nth(1), figureCards.nth(2), "Runway KPI cards at 1440px");
    await assertSideBySide(figureCards.nth(2), figureCards.nth(3), "Runway KPI cards at 1440px");
    const [firstFigureBounds, secondFigureBounds, thirdFigureBounds, fourthFigureBounds] = await Promise.all([
      measureElementBounds(figureCards.nth(0)),
      measureElementBounds(figureCards.nth(1)),
      measureElementBounds(figureCards.nth(2)),
      measureElementBounds(figureCards.nth(3))
    ]);
    assert.ok(
      Math.max(firstFigureBounds.width, secondFigureBounds.width, thirdFigureBounds.width, fourthFigureBounds.width)
        - Math.min(firstFigureBounds.width, secondFigureBounds.width, thirdFigureBounds.width, fourthFigureBounds.width) < 2,
      `At 1440px, four Runway KPI cards must have equal width: ${JSON.stringify([firstFigureBounds, secondFigureBounds, thirdFigureBounds, fourthFigureBounds])}`
    );
    const outlook = runway.getByRole("region", { name: "Runway outlook", exact: true });
    const outlookValue = await outlook.locator("[data-runway-value]").innerText();
    const expectedRunwayWeeks = await page.evaluate(() => window.Etalon.data.vyhled().runwayTydnu);
    assert.equal(outlookValue, String(expectedRunwayWeeks),
      "the Runway outlook must display the canonical owner's date-derived projection");
    assert.equal(await runway.getByRole("button", { name: "Save balance", exact: true }).count(), 1,
      "Runway must retain its current balance action");
    assert.equal(await runway.getByRole("button", { name: "Explore scenarios", exact: true }).count(), 1,
      "Runway must retain its current scenario action");

    const monthlyPath = runway.getByRole("region", { name: "Monthly cash path", exact: true });
    const incomeConfidence = runway.getByRole("region", { name: "Income confidence", exact: true });
    const balanceChart = monthlyPath.getByRole("img", { name: /projected account balance/i });
    const incomeChart = incomeConfidence.getByRole("img", { name: /committed and weighted/i });
    assert.equal(await balanceChart.count(), 1, "Monthly cash path must expose its accessible balance line chart");
    assert.equal(await balanceChart.locator("svg.apexcharts-svg").count(), 1, "Monthly cash path must render the pinned Apex chart");
    assert.equal(await balanceChart.locator(".apexcharts-series").count(), 1, "Monthly cash path must preserve one owner balance series");
    assert.equal(await incomeChart.count(), 1, "Income confidence must expose the committed/weighted chart");
    const runwayTablePanel = runway.getByRole("region", { name: "Twelve-month runway", exact: true });
    const monthlyOutflow = runway.getByRole("region", { name: "Monthly outflow", exact: true });
    const monthlyTable = runwayTablePanel.getByRole("table", { name: "Twelve-month runway" });
    assert.equal(await monthlyTable.getByRole("rowheader").count(), 12,
      "Twelve-month runway must expose one semantic row header for each month");
    const tableLayout = await monthlyTable.evaluate(table => {
      const viewport = table.parentElement;
      const viewportRect = viewport.getBoundingClientRect();
      const balanceHeader = [...table.querySelectorAll("thead th")].find(header => header.innerText.trim() === "Balance");
      const balanceValue = table.querySelector('tbody tr[data-runway-month] td:last-child');
      const bounds = element => {
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        return { left: rect.left, right: rect.right, width: rect.width };
      };
      const fullyVisible = element => {
        if (!element) return false;
        const rect = element.getBoundingClientRect();
        return rect.left >= viewportRect.left - 1 && rect.right <= viewportRect.right + 1;
      };
      return {
        monthCount: table.querySelectorAll("tbody tr[data-runway-month]").length,
        scrollWidth: viewport.scrollWidth,
        clientWidth: viewport.clientWidth,
        maxScrollLeft: Math.max(0, viewport.scrollWidth - viewport.clientWidth),
        scrollLeft: viewport.scrollLeft,
        tableWidth: table.getBoundingClientRect().width,
        balanceHeader: balanceHeader?.innerText.trim() ?? null,
        balanceValue: balanceValue?.innerText.trim() ?? null,
        balanceHeaderBounds: bounds(balanceHeader),
        balanceValueBounds: bounds(balanceValue),
        balanceHeaderVisible: fullyVisible(balanceHeader),
        balanceValueVisible: fullyVisible(balanceValue)
      };
    });
    const [monthlyPathBounds, incomeConfidenceBounds, incomeChartBounds, runwayBounds, runwayTablePanelBounds, monthlyOutflowBounds] = await Promise.all([
      measureElementBounds(monthlyPath),
      measureElementBounds(incomeConfidence),
      measureElementBounds(incomeChart),
      measureElementBounds(runway),
      measureElementBounds(runwayTablePanel),
      measureElementBounds(monthlyOutflow)
    ]);
    const chartPanelWidthRatio = monthlyPathBounds.width / (monthlyPathBounds.width + incomeConfidenceBounds.width);
    assert.ok(
      chartPanelWidthRatio >= 0.56 && chartPanelWidthRatio <= 0.61,
      `At 1440px, Runway charts must follow the pinned Dashboard's xl 7/5 split: ${JSON.stringify({ chartPanelWidthRatio, monthlyPathBounds, incomeConfidenceBounds })}`
    );
    const runwayTablePanelWidthRatio = runwayTablePanelBounds.width / (runwayTablePanelBounds.width + monthlyOutflowBounds.width);
    assert.ok(
      runwayTablePanelWidthRatio >= 0.63 && runwayTablePanelWidthRatio <= 0.71,
      `Twelve-month runway and monthly outflow must follow the pinned 8/4 Dashboard split: ${JSON.stringify({ runwayTablePanelWidthRatio, runwayBounds, runwayTablePanelBounds })}`
    );
    await assertSideBySide(runwayTablePanel, monthlyOutflow, "Runway table and monthly outflow");
    const incomeSpaceBelowChart = Math.round(Math.max(0, incomeConfidenceBounds.bottom - incomeChartBounds.bottom));
    assert.ok(
      incomeSpaceBelowChart <= 64,
      `Income confidence must not stretch more than 64px below its chart: ${JSON.stringify({ incomeConfidenceBounds, incomeChartBounds, incomeSpaceBelowChart })}`
    );
    assert.equal(tableLayout.monthCount, 12, "Twelve-month runway must retain all twelve rows");
    assert.ok(
      tableLayout.scrollWidth <= tableLayout.clientWidth
      && tableLayout.balanceHeader === "Balance"
      && tableLayout.balanceValue
      && tableLayout.balanceHeaderVisible
      && tableLayout.balanceValueVisible,
      `At 1440px, the Twelve-month runway panel must show the full Balance column without horizontal scrolling; chart/table composition: ${JSON.stringify({ tableLayout, monthlyPathBounds, incomeConfidenceBounds, incomeChartBounds, incomeSpaceBelowChart })}`
    );
    const incomeText = await incomeConfidence.innerText();
    assert.match(incomeText, /Committed:/);
    assert.match(incomeText, /Weighted:/);
    assert.match(incomeText, /Monthly outflow:\s*9,984(?:\D|$)/,
      "Runway must show the canonical 9,984 CZK monthly outflow for the isolated fixture");
    await assertSideBySide(monthlyPath, incomeConfidence, "Runway cash path and income confidence");
    await page.setViewportSize({ width: 1024, height: 900 });
    const [tabletTableBounds, tabletOutflowBounds] = await Promise.all([
      measureElementBounds(runwayTablePanel),
      measureElementBounds(monthlyOutflow)
    ]);
    const tabletRowRatio = tabletTableBounds.width / (tabletTableBounds.width + tabletOutflowBounds.width);
    assert.ok(tabletRowRatio >= 0.63 && tabletRowRatio <= 0.71,
      `At 1024px, Runway lower row must follow the pinned Dashboard's lg 8/4 split: ${JSON.stringify({ tabletRowRatio, tabletTableBounds, tabletOutflowBounds })}`);
    await assertSideBySide(figureCards.nth(0), figureCards.nth(1), "Runway KPI cards at 1024px");
    await assertStacked(figureCards.nth(0), figureCards.nth(2), "Runway KPI cards at 1024px");
    const [lgCashPathBounds, lgIncomeBounds] = await Promise.all([
      measureElementBounds(monthlyPath),
      measureElementBounds(incomeConfidence)
    ]);
    const lgChartRatio = lgCashPathBounds.width / (lgCashPathBounds.width + lgIncomeBounds.width);
    assert.ok(lgChartRatio >= 0.47 && lgChartRatio <= 0.53,
      `At 1024px, Runway charts must follow the pinned Dashboard's lg 6/6 split: ${JSON.stringify({ lgChartRatio, lgCashPathBounds, lgIncomeBounds })}`);
    await assertSideBySide(monthlyPath, incomeConfidence, "Runway charts at 1024px");
    await assertNoPageOverflow(page, "Runway at 1024px");

    await page.setViewportSize({ width: 768, height: 900 });
    await assertSideBySide(figureCards.nth(0), figureCards.nth(1), "Runway KPI cards at 768px");
    await assertStacked(figureCards.nth(0), figureCards.nth(2), "Runway KPI cards at 768px");
    const [mdTableBounds, mdOutflowBounds] = await Promise.all([
      measureElementBounds(runwayTablePanel),
      measureElementBounds(monthlyOutflow)
    ]);
    const mdRowRatio = mdTableBounds.width / (mdTableBounds.width + mdOutflowBounds.width);
    assert.ok(mdRowRatio >= 0.47 && mdRowRatio <= 0.53,
      `At 768px, Runway lower row must follow the pinned Dashboard's md 6/6 split: ${JSON.stringify({ mdRowRatio, mdTableBounds, mdOutflowBounds })}`);
    await assertSideBySide(runwayTablePanel, monthlyOutflow, "Runway lower row at 768px");
    await assertStacked(monthlyPath, incomeConfidence, "Runway charts at 768px");
    await assertNoPageOverflow(page, "Runway at 768px");


    await page.setViewportSize({ width: 390, height: 844 });
    await assertStacked(figureCards.nth(0), figureCards.nth(1), "Runway KPI cards at 390px");
    await assertStacked(runwayTablePanel, monthlyOutflow, "Runway lower row at 390px");

    await assertStacked(monthlyPath, incomeConfidence, "Runway charts at 390px");
    await assertNoPageOverflow(page, "Runway at 390px");
    const mobileTableLayout = await monthlyTable.evaluate(async table => {
      const viewport = table.parentElement;
      const viewportBounds = viewport.getBoundingClientRect();
      const panelBounds = table.closest('section[aria-label="Twelve-month runway"]')?.getBoundingClientRect();
      const maxScrollLeft = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
      viewport.scrollLeft = maxScrollLeft;
      await new Promise(resolve => requestAnimationFrame(resolve));
      const balanceCell = table.querySelector('tbody tr[data-runway-month] td:last-child');
      const cellBounds = balanceCell?.getBoundingClientRect();
      const afterScrollViewportBounds = viewport.getBoundingClientRect();
      return {
        viewportWidth: viewportBounds.width,
        viewportLeft: viewportBounds.left,
        viewportRight: viewportBounds.right,
        panelWidth: panelBounds?.width ?? null,
        viewportBounded: Boolean(panelBounds)
          && viewportBounds.left >= panelBounds.left - 1
          && viewportBounds.right <= panelBounds.right + 1
          && viewportBounds.left >= -1
          && viewportBounds.right <= window.innerWidth + 1,
        overflowX: getComputedStyle(viewport).overflowX,
        scrollWidth: viewport.scrollWidth,
        clientWidth: viewport.clientWidth,
        maxScrollLeft,
        scrollLeft: viewport.scrollLeft,
        balanceCellVisible: Boolean(cellBounds)
          && cellBounds.left >= afterScrollViewportBounds.left - 1
          && cellBounds.right <= afterScrollViewportBounds.right + 1
      };
    });
    assert.ok(
      mobileTableLayout.viewportBounded
      && ["auto", "scroll"].includes(mobileTableLayout.overflowX)
      && mobileTableLayout.scrollWidth > mobileTableLayout.clientWidth
      && mobileTableLayout.maxScrollLeft > 0,
      `Twelve-month runway table must be bounded and horizontally scrollable at 390px: ${JSON.stringify(mobileTableLayout)}`
    );
    assert.ok(mobileTableLayout.balanceCellVisible,
      `Balance cells must be visible at the right end of the 390px table viewport: ${JSON.stringify(mobileTableLayout)}`);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.close();
  }
});

test("Cash and Runway text stay legible in both system schemes", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const pageErrors = [];
  const measurements = [];
  page.on("pageerror", error => pageErrors.push(error.stack || error.message));
  const measure = (colorScheme, label, foreground, background) => {
    measurements.push({
      colorScheme,
      label,
      foreground,
      background,
      ratio: contrastRatio(foreground, background)
    });
  };
  const sampleBodyCanvasAt = element => element.evaluate(async label => {
    const body = document.body;
    const bodyStyle = getComputedStyle(body);
    const imageUrl = bodyStyle.backgroundImage.match(/^url\(["']?(data:image\/[^)"']+)["']?\)$/)?.[1];
    if (!imageUrl) throw new Error(`Expected a data-URL body background image: ${bodyStyle.backgroundImage}`);
    if (bodyStyle.backgroundSize !== "cover") throw new Error(`Expected body background-size: cover, received ${bodyStyle.backgroundSize}`);

    const image = new Image();
    image.src = imageUrl;
    await image.decode();

    const range = document.createRange();
    range.selectNodeContents(label);
    const labelRect = range.getBoundingClientRect();
    if (!labelRect.width || !labelRect.height) throw new Error("Could not locate the label text to sample its canvas background");
    const bodyRect = body.getBoundingClientRect();
    const bodyDocumentX = bodyRect.left + window.scrollX;
    const bodyDocumentY = bodyRect.top + window.scrollY;
    const areaWidth = body.clientWidth;
    const areaHeight = body.clientHeight;
    if (!areaWidth || !areaHeight) throw new Error(`Body background area is empty: ${areaWidth}x${areaHeight}`);

    const scale = Math.max(areaWidth / image.naturalWidth, areaHeight / image.naturalHeight);
    const imageWidth = image.naturalWidth * scale;
    const imageHeight = image.naturalHeight * scale;
    const position = bodyStyle.backgroundPosition.trim().split(/\s+/);
    const positionOffset = (value, freeSpace) => {
      if (value.endsWith("%")) return freeSpace * Number.parseFloat(value) / 100;
      if (value === "center") return freeSpace / 2;
      if (value === "right" || value === "bottom") return freeSpace;
      if (value === "left" || value === "top") return 0;
      return Number.parseFloat(value) || 0;
    };
    const offsetX = positionOffset(position[0] || "0%", areaWidth - imageWidth);
    const offsetY = positionOffset(position[1] || "0%", areaHeight - imageHeight);
    const sampleX = labelRect.left + window.scrollX - bodyDocumentX + labelRect.width / 2;
    const sampleY = labelRect.top + window.scrollY - bodyDocumentY + labelRect.height / 2;

    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(areaWidth);
    canvas.height = Math.ceil(areaHeight);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Could not create the background sampling canvas");
    context.fillStyle = getComputedStyle(document.documentElement).backgroundColor;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = bodyStyle.backgroundColor;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, offsetX, offsetY, imageWidth, imageHeight);

    const pixelX = Math.max(0, Math.min(canvas.width - 1, Math.floor(sampleX)));
    const pixelY = Math.max(0, Math.min(canvas.height - 1, Math.floor(sampleY)));
    const [red, green, blue] = context.getImageData(pixelX, pixelY, 1, 1).data;
    return `rgb(${red}, ${green}, ${blue})`;
  });
  const assertRgb = (color, label) =>
    assert.match(color, /^rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)$/, `${label} must be an RGB sample, received ${color}`);

  try {
    await page.setContent(html);
    await page.locator('[data-ui="vision-ready"]').waitFor();
    await page.waitForFunction(() => window.PapayaiRuntime?.cti().pripraveno && window.PapayaiRuntime.cti().ucet.prihlasen);
    const navigation = page.getByRole("navigation", { name: "Main navigation" });

    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

      await navigation.getByRole("button", { name: "Cash", exact: true }).click();
      const cash = page.getByRole("region", { name: "Cash workspace" });
      await cash.waitFor({ timeout: 5000 });
      const solidCanvas = colorScheme === "light"
        ? await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
        : null;
      const heading = cash.getByRole("heading").first();
      const receivables = cash.getByRole("region", { name: "Receivables position", exact: true });
      const receivablesHeading = receivables.getByRole("heading");
      const receivablesSurface = await receivables.evaluate(element => getComputedStyle(element).backgroundImage);
      assert.match(receivablesSurface, /^linear-gradient\(/,
        `Receivables position must use the shared theme-aware card material: ${receivablesSurface}`);
      const receivablesStops = [...receivablesSurface.matchAll(/rgba?\(([^)]+)\)/g)]
        .map(match => `rgba(${match[1]})`);
      assert.ok(receivablesStops.length >= 2, `Receivables position must retain both Vision card gradient stops: ${receivablesSurface}`);
      const receivablesForeground = await receivablesHeading.evaluate(element => getComputedStyle(element).color);
      const receivablesCanvas = colorScheme === "dark" ? await sampleBodyCanvasAt(receivablesHeading) : solidCanvas;
      for (const stop of receivablesStops) {
        const background = compositeRgba(stop, receivablesCanvas);
        measure(colorScheme, "Receivables heading on shared card", receivablesForeground, background);
      }
      const headingForeground = await heading.evaluate(element => getComputedStyle(element).color);
      const headingCanvas = colorScheme === "dark" ? await sampleBodyCanvasAt(heading) : solidCanvas;
      assertRgb(headingCanvas, "Cash heading canvas");
      measure(colorScheme, "Cash first heading on body canvas", headingForeground, headingCanvas);
      const readyPanel = cash.getByRole("region", { name: "Ready to invoice", exact: true });
      const readyHeading = readyPanel.getByRole("heading", { name: "Ready to invoice", exact: true });
      const readySurface = await readyPanel.evaluate(element => getComputedStyle(element).backgroundImage);
      const readyStops = [...readySurface.matchAll(/rgba?\(([^)]+)\)/g)].map(match => `rgba(${match[1]})`);
      assert.ok(readyStops.length >= 2, `Cash panels must keep the shared gradient surface: ${readySurface}`);
      const readyCanvas = colorScheme === "dark" ? await sampleBodyCanvasAt(readyHeading) : solidCanvas;
      const readyForeground = await readyHeading.evaluate(element => getComputedStyle(element).color);
      for (const stop of readyStops) {
        measure(colorScheme, "Ready-to-invoice panel title", readyForeground, compositeRgba(stop, readyCanvas));
      }
      const collectedLabel = await cash.getByText("Collected this month", { exact: true }).evaluate(element => ({
        foreground: getComputedStyle(element).color,
        background: getComputedStyle(element.closest("[data-cash-value]")).backgroundColor
      }));
      measure(colorScheme, "Collected this month on its card", collectedLabel.foreground, collectedLabel.background);
      const cashflowAction = cash.getByRole("button", { name: "Open Cashflow" });
      const cashflowForeground = await cashflowAction.evaluate(element => getComputedStyle(element).color);
      const cashflowCanvas = colorScheme === "dark" ? await sampleBodyCanvasAt(cashflowAction) : solidCanvas;
      assertRgb(cashflowCanvas, "Cashflow action canvas");
      measure(colorScheme, "Cashflow action on body canvas", cashflowForeground, cashflowCanvas);
      await navigation.getByRole("button", { name: "Runway", exact: true }).click();
      const runway = page.getByRole("region", { name: "Runway workspace" });
      await runway.waitFor({ timeout: 5000 });
      const runwayFigures = runway.getByRole("region", { name: "Runway figures" });
      const figureCard = runwayFigures.locator("[data-runway-figure]").first();
      const figureLabelElement = figureCard.locator("[data-runway-figure-title]");
      const { figureLabel, figureValue, figureBackgroundImage } = await figureCard.evaluate(card => {
        const style = getComputedStyle(card);
        return {
          figureLabel: getComputedStyle(card.querySelector("[data-runway-figure-title]")).color,
          figureValue: getComputedStyle(card.querySelector("[data-runway-figure-value]")).color,
          figureBackgroundImage: style.backgroundImage
        };
      });
      const figureCanvas = colorScheme === "dark"
        ? await sampleBodyCanvasAt(figureLabelElement)
        : solidCanvas;
      const figureBackgrounds = [...figureBackgroundImage.matchAll(/rgba?\(([^)]+)\)/g)]
        .map(match => compositeRgba(`rgba(${match[1]})`, figureCanvas));
      assert.ok(figureBackgrounds.length >= 2, `Runway KPI cards must preserve their gradient surfaces: ${figureBackgroundImage}`);
      for (const background of figureBackgrounds) {
        assertRgb(background, "Runway KPI card gradient stop");
        measure(colorScheme, "Runway KPI label on card surface", figureLabel, background);
        measure(colorScheme, "Runway KPI value on card surface", figureValue, background);
      }
      const startingBalance = runway.getByRole("region", { name: "Starting balance", exact: true });
      const balanceField = startingBalance.getByRole("textbox", { name: "Current account balance (CZK)" });
      const balanceLabel = startingBalance.locator("label").filter({ hasText: "Current account balance (CZK)" });
      const gradientStops = await startingBalance.evaluate(element =>
        [...getComputedStyle(element).backgroundImage.matchAll(/rgba?\([^)]*\)/g)].map(match => match[0])
      );
      assert.ok(gradientStops.length >= 2, `Starting balance must expose its dark gradient stops: ${JSON.stringify(gradientStops)}`);
      const [labelForeground, inputForeground] = await Promise.all([
        balanceLabel.evaluate(element => getComputedStyle(element).color),
        balanceField.evaluate(element => getComputedStyle(element).color)
      ]);
      const balanceFieldSurface = await balanceField.evaluate(element => getComputedStyle(element.closest(".MuiOutlinedInput-root")).backgroundColor);
      assertRgb(balanceFieldSurface, "Runway balance input surface");
      measure(colorScheme, "Current-balance input on its own field surface", inputForeground, balanceFieldSurface);
      for (const background of gradientStops) {
        measure(colorScheme, "Current-balance field label on Starting balance", labelForeground, background);
        measure(colorScheme, "Current-balance input on Starting balance", inputForeground, background);
      }
    }

    assert.deepEqual(pageErrors, []);
    const details = measurements.map(({ colorScheme, label, foreground, background, ratio }) =>
      `${colorScheme} ${label}: ${foreground} on ${background} = ${ratio.toFixed(2)}:1`
    ).join("\n");
    assert.ok(measurements.every(({ ratio }) => ratio >= 4.5),
      `Cash and Runway text must meet WCAG 4.5:1 in both system schemes.\n${details}`);
  } finally {
    await page.close();
  }
});
test("Invoice workflow loads, creates, issues, shares, prints, pays, cancels, and restores keyboard focus", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.stack || error.message));
  try {
    await page.setContent(html);
    await page.locator('[data-ui="vision-ready"]').waitFor();
    await page.waitForFunction(() => window.PapayaiRuntime?.cti().pripraveno && window.PapayaiRuntime.cti().ucet.prihlasen);
    await page.evaluate(() => {
      const D = window.Etalon.data;
      const today = D.den(D.dnes());
      const due = D.den(new Date(D.dnes().getTime() + 14 * D.DEN));
      D.zmen(db => {
        db.nastaveni.dphPlatce = false;
        db.klienti.push({ id: "invoice-client", jmeno: "Client", mail: "client@example.test" });
        db.zakazky.push({
          id: "invoice-job",
          cislo: "JOB-TEST-001",
          nazev: "Completed work",
          klient: "invoice-client",
          faze: 5,
          cena: 30000,
          zaloha: 0,
          termin: today,
          kdo: "owner",
          odhad: 30000,
          dalsiKrok: ""
        });
        db.platby.push({
          id: "invoice-existing",
          zakazka: null,
          klient: "invoice-client",
          cislo: "INV-EXISTING",
          castka: 10000,
          zaklad: 10000,
          dph: 0,
          sazba: 0,
          druh: "doplatek",
          vystaveno: today,
          splatnost: due,
          zaplaceno: null
        });
      });
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: async value => { window.__invoiceClipboard = value; } }
      });
    });

    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Cash", exact: true }).click();
    const cash = page.getByRole("region", { name: "Cash workspace" });
    await cash.waitFor({ timeout: 5000 });
    const existingOpener = cash.getByRole("button", { name: "Open invoice INV-EXISTING", exact: true });
    assert.equal(await existingOpener.count(), 1, "the ledger must expose a real invoice detail action");
    await existingOpener.click();
    const invoiceDialog = page.getByRole("dialog", { name: "Invoice workspace" });
    await invoiceDialog.waitFor({ state: "visible" });
    await page.emulateMedia({ media: "print" });
    const printState = await page.evaluate(() => {
      const dialog = document.querySelector("[data-invoice-print-dialog]");
      const app = document.getElementById("papayai-react-root");
      const paper = dialog?.querySelector(".MuiDialog-paper");
      return {
        dialogVisible: Boolean(dialog && getComputedStyle(dialog).visibility === "visible"),
        appHidden: Boolean(app && getComputedStyle(app).visibility === "hidden"),
        paperBackground: paper ? getComputedStyle(paper).backgroundColor : "",
        visibleControls: [...(dialog?.querySelectorAll("button") || [])].filter(button => {
          const style = getComputedStyle(button);
          return style.display !== "none" && style.visibility !== "hidden";
        }).length
      };
    });
    assert.deepEqual(printState, {
      dialogVisible: true,
      appHidden: true,
      paperBackground: "rgb(255, 255, 255)",
      visibleControls: 0
    }, "Save as PDF must print only the white invoice document, without app chrome or controls");
    await page.emulateMedia({ media: "screen" });
    assert.equal(await invoiceDialog.getByText("INV-EXISTING", { exact: true }).count(), 1);
    assert.equal(await invoiceDialog.getByRole("button", { name: "Mark paid", exact: true }).count(), 1);
    const qrCode = invoiceDialog.getByRole("img", { name: "QR payment", exact: true });
    assert.ok(await qrCode.locator("i.on").count() > 0, "the existing QR renderer must draw the payment code");
    for (const width of [320, 390, 402, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const layout = await invoiceDialog.evaluate(element => {
        const content = element.querySelector("[data-invoice-state]");
        return {
          viewport: window.innerWidth,
          dialog: element.getBoundingClientRect().width,
          document: document.documentElement.scrollWidth,
          content: content ? [content.clientWidth, content.scrollWidth] : null
        };
      });
      assert.ok(layout.dialog <= width && layout.document <= width,
        `the invoice dialog must fit the ${width}px viewport: ${JSON.stringify(layout)}`);
      assert.ok(!layout.content || layout.content[1] <= layout.content[0] + 1,
        `invoice content must not overflow its panel at ${width}px: ${JSON.stringify(layout)}`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.keyboard.press("Escape");
    await invoiceDialog.waitFor({ state: "hidden" });
    assert.equal(await existingOpener.evaluate(element => element === document.activeElement), true,
      "closing a loaded invoice must return focus to its ledger row");

    const createOpener = cash.getByRole("button", { name: "New invoice", exact: true });
    assert.equal(await createOpener.count(), 1, "Cash must offer manual invoice creation");
    await createOpener.click();
    await invoiceDialog.waitFor({ state: "visible" });
    for (const width of [320, 402]) {
      await page.setViewportSize({ width, height: 900 });
      const layout = await invoiceDialog.evaluate(element => {
        const form = element.querySelector('[data-invoice-state="create"]');
        return {
          viewport: window.innerWidth,
          dialog: element.getBoundingClientRect().width,
          document: document.documentElement.scrollWidth,
          form: form ? [form.clientWidth, form.scrollWidth] : null
        };
      });
      assert.ok(layout.dialog <= width && layout.document <= width,
        `the invoice form must fit the ${width}px viewport: ${JSON.stringify(layout)}`);
      assert.ok(!layout.form || layout.form[1] <= layout.form[0] + 1,
        `invoice fields must not overflow at ${width}px: ${JSON.stringify(layout)}`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await invoiceDialog.getByRole("button", { name: "Cancel", exact: true }).click();
    await invoiceDialog.waitFor({ state: "hidden" });
    assert.equal(await createOpener.evaluate(element => element === document.activeElement), true,
      "cancelling a new invoice must return focus to its opener");

    await createOpener.click();
    await invoiceDialog.waitFor({ state: "visible" });
    await invoiceDialog.getByRole("combobox", { name: "Client" }).click();
    await page.getByRole("option", { name: "Client", exact: true }).click();
    await invoiceDialog.getByRole("spinbutton", { name: "Amount (CZK)" }).fill("25000");
    await invoiceDialog.getByRole("textbox", { name: "What for" }).fill("Structural invoice fixture");
    const dueDate = await page.evaluate(() => {
      const D = window.Etalon.data;
      return D.den(new Date(D.dnes().getTime() + 14 * D.DEN));
    });
    await invoiceDialog.getByRole("textbox", { name: "Due date" }).fill(dueDate);
    await page.evaluate(() => { window.__invoiceNumberFailure = true; });
    await invoiceDialog.getByRole("button", { name: "Issue invoice", exact: true }).click();
    await invoiceDialog.getByRole("alert").waitFor({ state: "visible" });
    assert.equal(await page.evaluate(() => window.Etalon.data.db.platby.some(item => item && item.cislo === "INV-TEST-001")), false,
      "signed-in invoice creation must not fall back to a locally invented number");
    await page.evaluate(() => { window.__invoiceNumberFailure = false; });
    await invoiceDialog.getByRole("button", { name: "Issue invoice", exact: true }).click();
    await page.waitForFunction(() => window.Etalon.data.db.platby.some(item => item && item.cislo === "INV-TEST-001"));
    const issued = await page.evaluate(() => {
      const item = window.Etalon.data.db.platby.find(invoice => invoice && invoice.cislo === "INV-TEST-001");
      return { id: item.id, client: item.klient, amount: item.castka, title: item.nazev, paid: item.zaplaceno };
    });
    assert.equal(issued.client, "invoice-client");
    assert.equal(issued.amount, 25000);
    assert.equal(issued.title, "Structural invoice fixture");
    assert.equal(issued.paid, null);
    assert.equal(typeof issued.id, "string", "the issued invoice must use its canonical data-layer record ID");
    assert.ok(await page.evaluate(() => window.__financeRequests.some(request =>
      request.url === "https://papayai-finance.invalid/rest/v1/rpc/dalsi_cislo_faktury" && request.method === "POST"
    )), "a signed-in invoice must use the server-issued invoice number");
    assert.equal(await invoiceDialog.getByRole("heading", { name: "Issued invoice", exact: true }).count(), 1);

    await invoiceDialog.getByRole("button", { name: "Copy invoice details", exact: true }).click();
    await page.waitForFunction(() => typeof window.__invoiceClipboard === "string");
    const copied = await page.evaluate(() => window.__invoiceClipboard);
    assert.match(copied, /INV-TEST-001/);
    assert.match(copied, /Client/);
    assert.match(copied, /25[,\s\u00a0]?000/);

    await invoiceDialog.getByRole("button", { name: "Mark paid", exact: true }).click();
    await page.waitForFunction(id => Boolean(window.Etalon.data.db.platby.find(item => item && item.id === id)?.zaplaceno), issued.id);
    assert.equal(await invoiceDialog.getByText("Paid", { exact: true }).count(), 1,
      "payment must update the canonical invoice record and its detail state");

    const deleteButton = invoiceDialog.getByRole("button", { name: "Delete invoice", exact: true });
    await deleteButton.click();
    let confirmation = page.getByRole("dialog", { name: "Delete invoice?" });
    await confirmation.waitFor({ state: "visible" });
    assert.match(await confirmation.innerText(), /everyone who shares this database/i);
    assert.match(await confirmation.innerText(), /cannot be undone/i);
    await confirmation.getByRole("button", { name: "Cancel", exact: true }).click();
    await confirmation.waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.activeElement?.textContent?.trim() === "Delete invoice");
    assert.equal(await deleteButton.evaluate(element => element === document.activeElement), true,
      "cancelling deletion must return focus to its trigger");
    assert.equal(await invoiceDialog.getByText("INV-TEST-001", { exact: true }).count(), 1,
      "cancelling deletion must preserve the invoice");

    await deleteButton.click();
    confirmation = page.getByRole("dialog", { name: "Delete invoice?" });
    await confirmation.waitFor({ state: "visible" });
    await confirmation.getByRole("button", { name: "Delete invoice for everyone", exact: true }).click();
    await invoiceDialog.waitFor({ state: "hidden" });
    await page.waitForFunction(id => !window.Etalon.data.db.platby.some(item => item && item.id === id), issued.id);
    assert.equal(await createOpener.evaluate(element => element === document.activeElement), true,
      "closing after deletion must restore focus to the action that opened the invoice workspace");
    const jobOpener = cash.getByRole("button", { name: "Prepare invoice for JOB-TEST-001", exact: true });
    assert.equal(await jobOpener.count(), 1, "handed-over work with an uninvoiced balance must be offered for billing");
    await jobOpener.click();
    await invoiceDialog.waitFor({ state: "visible" });
    assert.equal(await invoiceDialog.getByRole("heading", { name: "Invoice draft", exact: true }).count(), 1);
    await invoiceDialog.getByRole("button", { name: "Issue invoice", exact: true }).click();
    await page.waitForFunction(() => window.Etalon.data.db.platby.some(item => item && item.cislo === "INV-TEST-002"));
    const jobInvoice = await page.evaluate(() => {
      const item = window.Etalon.data.db.platby.find(invoice => invoice && invoice.cislo === "INV-TEST-002");
      return { id: item.id, job: item.zakazka, number: item.cislo, base: item.zaklad, total: item.castka };
    });
    assert.equal(jobInvoice.job, "invoice-job");
    assert.equal(jobInvoice.number, "INV-TEST-002");
    assert.equal(jobInvoice.base, 30000);
    assert.equal(jobInvoice.total, 30000);
    assert.equal(await invoiceDialog.getByText("INV-TEST-002", { exact: true }).count(), 1);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.close();
  }
});
test("Documents issues the first supplier order through the canonical owner", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.stack || error.message));

  try {
    await page.setContent(html);
    await page.locator('[data-ui="vision-ready"]').waitFor();
    await page.waitForFunction(() => window.PapayaiRuntime?.cti().pripraveno && window.PapayaiRuntime.cti().ucet.prihlasen);
    await page.getByRole("button", { name: "Documents", exact: true }).click();
    await page.setViewportSize({ width: 390, height: 844 });

    const route = page.getByRole("region", { name: "Documents route" });
    await route.waitFor();
    assert.equal(await route.getAttribute("data-route-status"), "partial");
    const title = route.getByRole("heading", { level: 1, name: "Documents" });
    assert.equal(await title.count(), 1);
    const titleContrast = await title.evaluate(element => ({
      foreground: getComputedStyle(element).color,
      background: getComputedStyle(document.body).backgroundColor
    }));
    assert.ok(contrastRatio(titleContrast.foreground, titleContrast.background) >= 4.5,
      `Documents title must contrast against the light page canvas: ${JSON.stringify(titleContrast)}`);
    await page.getByText("No orders yet. Issue the first order to start the number range.", { exact: true }).waitFor();

    const invalidWrites = await page.evaluate(() => {
      const nextNumber = value => Number.isFinite(Number(value)) ? Number(value) : null;
      const beforeNumber = nextNumber(window.Etalon.data.db.nastaveni.objednavkaDalsi);
      const missingSupplier = window.PapayaiRuntime.documents.vytvorObjednavku({ dodavatel: " ", castka: 10000 });
      const nonPositiveAmount = window.PapayaiRuntime.documents.vytvorObjednavku({ dodavatel: "Supplier", castka: 0 });
      const infiniteAmount = window.PapayaiRuntime.documents.vytvorObjednavku({ dodavatel: "Supplier", castka: Infinity });
      return {
        missingSupplier,
        nonPositiveAmount,
        infiniteAmount,
        orderCount: window.Etalon.data.db.objednavky.length,
        nextNumber: nextNumber(window.Etalon.data.db.nastaveni.objednavkaDalsi),
        previousNextNumber: beforeNumber
      };
    });
    assert.equal(invalidWrites.missingSupplier, null);
    assert.equal(invalidWrites.nonPositiveAmount, null);
    assert.equal(invalidWrites.infiniteAmount, null);
    assert.equal(invalidWrites.orderCount, 0);
    assert.equal(invalidWrites.nextNumber, invalidWrites.previousNextNumber);

    await page.getByRole("button", { name: "New order", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "New order" });
    await dialog.getByLabel("Supplier").fill("Supplier");
    await dialog.getByLabel("Amount (CZK)").fill("10000");
    await dialog.getByRole("button", { name: "Issue order", exact: true }).click();
    await page.getByText(/^OBJ \d{4}\/001 Supplier$/).waitFor();

    const order = await page.evaluate(() => window.Etalon.data.db.objednavky[0]);
    const year = await page.evaluate(() => new Date().getFullYear());
    const orderTitle = `OBJ ${year}/001 Supplier`;
    assert.equal(order.cislo, `OBJ ${year}/001`);
    assert.equal(order.dodavatel, "Supplier");
    assert.equal(order.castka, 10000);
    assert.equal(order.stav, "open");

    const orders = page.getByRole("region", { name: "Orders" });
    await orders.getByText(orderTitle, { exact: true }).waitFor();
    const archive = page.getByRole("region", { name: "Archive search" });
    await archive.getByRole("searchbox").fill("Supplier");
    await archive.getByRole("button", { name: "Search", exact: true }).click();
    await archive.getByText(orderTitle, { exact: true }).waitFor();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "JSON", exact: true }).click();
    assert.equal((await downloadPromise).suggestedFilename(), "ucto.json");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.close();
  }
});
test("Driver overview renders canonical metrics, alerts, weekly report, and today's tasks", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.stack || error.message));

  try {
    await page.setContent(html);
    await page.locator('[data-ui="vision-ready"]').waitFor();
    await page.waitForFunction(() => window.PapayaiRuntime?.cti().pripraveno && window.PapayaiRuntime.cti().ucet.prihlasen);
    const owners = await page.evaluate(() => ({
      driver: typeof window.Etalon.ridic?.kpi === "function",
      tasks: typeof window.Etalon.ukoly?.dnes === "function",
      contracts: typeof window.Etalon.zazemi?.smlouvyKonci === "function"
    }));
    assert.deepEqual(owners, { driver: true, tasks: true, contracts: true });

    await page.evaluate(() => {
      const D = window.Etalon.data;
      const today = D.den(D.dnes());
      const dueSoon = D.den(D.posun(D.dnes(), 10));
      window.Etalon.ukoly.pridej("task", 0, today);
      window.Etalon.zazemi.pridejSmlouvu({ dodavatel: "supplier", nazev: "contract", cena: 10000, konec: dueSoon });
    });
    await page.getByRole("button", { name: "Driver overview", exact: true }).click();

    const route = page.getByRole("region", { name: "Driver overview route" });
    await route.waitFor();
    assert.equal(await route.getAttribute("data-route-status"), "partial");
    const title = route.getByRole("heading", { level: 1, name: "Driver overview" });
    assert.equal(await title.count(), 1);
    const titleContrast = await title.evaluate(element => ({
      foreground: getComputedStyle(element).color,
      background: getComputedStyle(document.body).backgroundColor
    }));
    assert.ok(contrastRatio(titleContrast.foreground, titleContrast.background) >= 4.5,
      `Driver overview title must contrast against the light page canvas: ${JSON.stringify(titleContrast)}`);

    const summary = page.getByRole("list", { name: "Driver overview metrics" });
    const tasks = await summary.getByText("Tasks today", { exact: true }).evaluate(element => element.closest("li").innerText);
    const contracts = await summary.getByText("Contracts ending", { exact: true }).evaluate(element => element.closest("li").innerText);
    assert.match(tasks, /Tasks today\s+1/);
    assert.match(contracts, /Contracts ending\s+1/);
    await page.getByRole("region", { name: "Alert center" }).getByText(/Contract ends, supplier,/).waitFor();
    await page.getByRole("region", { name: "Weekly report" }).getByText(/Tasks today: 1/).waitFor();
    const today = page.getByRole("region", { name: "Today" });
    await today.getByText("task", { exact: true }).waitFor();
    await today.getByText(/Priority 2/).waitFor();

    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    const navbarText = await page.locator("header").innerText();
    assert.equal(navbarText.trim(), "");
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.close();
  }
});
async function prepareOperationsPage(page) {
  await page.setContent(html);
  await page.locator('[data-ui="vision-ready"]').waitFor();
  await page.waitForFunction(() => window.PapayaiRuntime?.cti().pripraveno && window.PapayaiRuntime.cti().ucet.prihlasen);
}

async function navigateToOperations(page) {
  const navigation = page.getByRole("navigation", { name: "Main navigation" });
  const work = navigation.getByRole("heading", { name: "Work", exact: true }).locator("..");
  const operations = work.getByRole("button", { name: "Operations", exact: true });
  assert.equal(await operations.count(), 1, "Work navigation should expose Operations as available");
  assert.equal(await operations.getAttribute("data-route-status"), "partial");
  await operations.click();

  const route = page.getByRole("region", { name: "Operations route" });
  await route.waitFor();
  assert.equal(await route.getAttribute("data-route-status"), "partial");
  return route;
}

async function openOperations(page) {
  await prepareOperationsPage(page);
  return navigateToOperations(page);
}

function operationsCreateButton(section, record) {
  return section.getByRole("button", { name: new RegExp(`^(New|Add|Create|Log) ${record}$`, "i") });
}

function operationsSubmitButton(dialog) {
  return dialog.getByRole("button", { name: /^(Save|Create|Add|Log|Update) /i });
}

async function operationIds(page, collection) {
  return page.evaluate(collection => {
    const owners = window.Etalon.zazemi;
    const records = collection === "contracts"
      ? owners.smlouvy()
      : collection === "assets"
        ? owners.majetek()
        : collection === "tasks"
          ? window.Etalon.ukoly.seznam()
          : owners.cesty();
    return records.map(record => record.id);
  }, collection);
}

async function decideOperationsDelete(page, row, accept) {
  const prompt = page.waitForEvent("dialog");
  const click = row.getByRole("button", { name: /^Delete /i }).click();
  const dialog = await prompt;
  assert.equal(dialog.type(), "confirm");
  if (accept) await dialog.accept();
  else await dialog.dismiss();
  await click;
}


test("Operations route exposes an accessible empty workspace and mobile layout", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.stack || error.message));

  try {
    const route = await openOperations(page);
    const title = route.getByRole("heading", { level: 1, name: "Operations", exact: true });
    assert.equal(await title.count(), 1);
    const titleContrast = await title.evaluate(element => ({
      foreground: getComputedStyle(element).color,
      background: getComputedStyle(document.body).backgroundColor
    }));
    assert.ok(contrastRatio(titleContrast.foreground, titleContrast.background) >= 4.5,
      `Operations title must contrast against the page canvas: ${JSON.stringify(titleContrast)}`);

    for (const name of ["Contracts", "Assets", "Mileage", "Tasks"]) {
      const section = page.getByRole("region", { name, exact: true });
      await section.getByRole("status").waitFor();
      assert.equal(await section.getByRole("list").count(), 0, `${name} should start empty`);
      assert.ok(await section.getByRole("button", { name: /^(New|Add|Create|Log)/i }).count() > 0,
        `${name} empty state should expose a create action`);
    }
    await page.getByRole("region", { name: "Monthly outflow", exact: true }).waitFor();

    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.close();
  }
});
test("Operations create and delete labels meet WCAG contrast on the page canvas", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  try {
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await prepareOperationsPage(page);
      const today = await page.evaluate(() => {
        const data = window.Etalon.data;
        return data.den(data.dnes());
      });
      const contractId = await page.evaluate(date => window.Etalon.zazemi.pridejSmlouvu({
        druh: "contract",
        dodavatel: "Supplier",
        nazev: "Name",
        cena: 10000,
        zacatek: date,
        konec: date,
        vypoved: 0,
        poznamka: ""
      }), today);
      assert.ok(contractId, "canonical contract owner should create the structural row");

      await navigateToOperations(page);
      const contracts = page.getByRole("region", { name: "Contracts", exact: true });
      const row = contracts.getByRole("listitem").filter({ hasText: "Name" });
      await row.waitFor();
      const tasks = page.getByRole("region", { name: "Tasks", exact: true });
      const controls = [
        { label: "New contract", locator: contracts.getByRole("button", { name: "New contract", exact: true }) },
        { label: "Delete Name", locator: row.getByRole("button", { name: "Delete Name", exact: true }) },
        { label: "Contracts heading", locator: contracts.getByRole("heading", { name: "Contracts", exact: true }) },
        { label: "No operations tasks", locator: tasks.getByRole("status") },
        { label: "Supplier metadata", locator: row.getByText("Supplier: Supplier", { exact: true }) }
      ];
      const measurements = await Promise.all(controls.map(async ({ label, locator }) => {
        const colors = await locator.evaluate(element => {
          const parseColor = value => {
            const channels = value.match(/[\d.]+/g)?.map(Number) || [];
            return channels.length >= 3
              ? { rgb: channels.slice(0, 3), alpha: channels[3] === undefined ? 1 : channels[3] }
              : { rgb: [0, 0, 0], alpha: 0 };
          };
          const chain = [];
          for (let current = element; current; current = current.parentElement) chain.push(current);
          let background = [255, 255, 255];
          let opacity = 1;
          for (const current of chain.reverse()) {
            const style = getComputedStyle(current);
            const ownOpacity = Number.parseFloat(style.opacity);
            opacity *= Number.isFinite(ownOpacity) ? ownOpacity : 1;
            const layer = parseColor(style.backgroundColor);
            const alpha = layer.alpha * opacity;
            background = background.map((channel, index) => layer.rgb[index] * alpha + channel * (1 - alpha));
          }
          const computedForeground = getComputedStyle(element).color;
          const foreground = parseColor(computedForeground);
          const effectiveForeground = foreground.rgb.map((channel, index) =>
            channel * foreground.alpha * opacity + background[index] * (1 - foreground.alpha * opacity)
          );
          const rgb = channels => `rgb(${channels.map(channel => Math.round(channel)).join(", ")})`;
          return {
            computedForeground,
            effectiveForeground: rgb(effectiveForeground),
            background: rgb(background)
          };
        });
        return { label, ...colors, ratio: contrastRatio(colors.effectiveForeground, colors.background) };
      }));
      const details = measurements.map(({ label, computedForeground, effectiveForeground, background, ratio }) =>
        `${label}: computed ${computedForeground}, effective ${effectiveForeground}, canvas ${background}, ${ratio.toFixed(2)}:1`
      ).join("; ");
      assert.ok(
        measurements.every(({ ratio }) => ratio >= 4.5),
        `${colorScheme} Operations text and action labels must meet WCAG 4.5:1 contrast on the page canvas. ${details}`
      );
    }
  } finally {
    await page.close();
  }
});

test("Operations labels task priority using the canonical deadline buckets", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  try {
    await prepareOperationsPage(page);
    const today = await page.evaluate(() => {
      const data = window.Etalon.data;
      return data.den(data.dnes());
    });
    const ids = await page.evaluate(deadline => {
      const tasks = window.Etalon.ukoly;
      return [
        tasks.pridej("Task", 1, deadline),
        tasks.pridej("Name", 2, deadline),
        tasks.pridej("Purpose", 3, deadline)
      ];
    }, today);
    assert.ok(ids.every(Boolean), "canonical task owner should create all three records");

    await navigateToOperations(page);
    const taskList = page.getByRole("region", { name: "Tasks", exact: true });
    const cases = [
      { title: "Task", priority: 1, label: "Today" },
      { title: "Name", priority: 2, label: "This week" },
      { title: "Purpose", priority: 3, label: "Someday" }
    ];
    for (const item of cases) {
      const row = taskList.getByRole("listitem").filter({ hasText: item.title });
      assert.equal(await row.count(), 1, `${item.title} should appear once`);
      assert.equal(await row.getByText(`Priority ${item.priority}`, { exact: true }).count(), 0,
        `${item.title} should not expose its raw priority`);
      assert.equal(await row.getByText(item.label, { exact: true }).count(), 1,
        `${item.title} should use the ${item.label} bucket`);
    }
  } finally {
    await page.close();
  }
});


test("Operations creates and edits canonical records and completes tasks", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  try {
    await openOperations(page);
    const today = await page.evaluate(() => {
      const data = window.Etalon.data;
      return data.den(data.dnes());
    });
    const expectedDateLabel = await page.evaluate(date => window.Etalon.data.datum(date), today);
    const tomorrow = await page.evaluate(() => {
      const data = window.Etalon.data;
      return data.den(data.posun(data.dnes(), 1));
    });

    const contracts = page.getByRole("region", { name: "Contracts", exact: true });
    await operationsCreateButton(contracts, "contract").click();
    let dialog = page.getByRole("dialog").last();
    await dialog.getByLabel("Supplier").fill("Supplier");
    await dialog.getByLabel("Name").fill("Name");
    await dialog.getByLabel(/Price/i).fill("10000");
    await dialog.getByLabel(/Start date/i).fill(today);
    await dialog.getByLabel(/End date/i).fill(today);
    await operationsSubmitButton(dialog).click();

    let contract = await page.evaluate(() => window.Etalon.zazemi.smlouvy()[0]);
    assert.equal(contract.dodavatel, "Supplier");
    assert.equal(contract.nazev, "Name");
    assert.equal(contract.cena, 10000);
    const contractRow = contracts.getByRole("listitem").filter({ hasText: "Name" });
    const contractRowText = await contractRow.innerText();
    assert.ok(
      contractRowText.includes(`Start: ${expectedDateLabel} · End: ${expectedDateLabel}`),
      `Expected contract dates ${expectedDateLabel}; rendered row: ${contractRowText}`
    );
    await contractRow.getByRole("button", { name: /^Edit /i }).click();
    dialog = page.getByRole("dialog").last();
    await dialog.getByLabel("Name").fill("Contract");
    await operationsSubmitButton(dialog).click();
    contract = await page.evaluate(() => window.Etalon.zazemi.smlouvy()[0]);
    assert.equal(contract.nazev, "Contract");
    assert.equal(await page.evaluate(() => window.Etalon.zazemi.smlouvy().length), 1);

    const assets = page.getByRole("region", { name: "Assets", exact: true });
    await operationsCreateButton(assets, "asset").click();
    dialog = page.getByRole("dialog").last();
    await dialog.getByLabel("Name").fill("Asset");
    await dialog.getByLabel(/Purchase price/i).fill("10000");
    await dialog.getByLabel(/Purchase date/i).fill(today);
    await operationsSubmitButton(dialog).click();
    let asset = await page.evaluate(() => window.Etalon.zazemi.majetek()[0]);
    assert.equal(asset.nazev, "Asset");
    assert.equal(asset.cena, 10000);
    const assetRow = assets.getByRole("listitem").filter({ hasText: "Asset" });
    const assetRowText = await assetRow.innerText();
    assert.ok(
      assetRowText.includes(`Purchase date: ${expectedDateLabel}`),
      `Expected purchase date ${expectedDateLabel}; rendered row: ${assetRowText}`
    );
    await assetRow.getByRole("button", { name: /^Edit /i }).click();
    dialog = page.getByRole("dialog").last();
    await dialog.getByLabel("Name").fill("Name");
    await operationsSubmitButton(dialog).click();
    asset = await page.evaluate(() => window.Etalon.zazemi.majetek()[0]);
    assert.equal(asset.nazev, "Name");
    assert.equal(await page.evaluate(() => window.Etalon.zazemi.majetek().length), 1);

    const mileage = page.getByRole("region", { name: "Mileage", exact: true });
    await operationsCreateButton(mileage, "trip").click();
    dialog = page.getByRole("dialog").last();
    await dialog.getByLabel(/Date/i).fill(today);
    await dialog.getByLabel("From").fill("From");
    await dialog.getByLabel("To").fill("To");
    await dialog.getByLabel(/Distance/i).fill("10000");
    await dialog.getByLabel("Purpose").fill("Purpose");
    await operationsSubmitButton(dialog).click();
    let trip = await page.evaluate(() => window.Etalon.zazemi.cesty()[0]);
    assert.equal(trip.odkud, "From");
    assert.equal(trip.kam, "To");
    assert.equal(trip.km, 10000);
    const tripRow = mileage.getByRole("listitem").filter({ hasText: "From" });
    await tripRow.getByRole("button", { name: /^Edit /i }).click();
    dialog = page.getByRole("dialog").last();
    await dialog.getByLabel("To").fill("Purpose");
    await operationsSubmitButton(dialog).click();
    trip = await page.evaluate(() => window.Etalon.zazemi.cesty()[0]);
    assert.equal(trip.kam, "Purpose");
    assert.equal(await page.evaluate(() => window.Etalon.zazemi.cesty().length), 1);

    const tasks = page.getByRole("region", { name: "Tasks", exact: true });
    await operationsCreateButton(tasks, "task").click();
    dialog = page.getByRole("dialog").last();
    await dialog.getByLabel(/Task|Title/i).fill("Task");
    await dialog.getByLabel(/Due date/i).fill(today);
    await operationsSubmitButton(dialog).click();
    const originalTask = await page.evaluate(() => window.Etalon.ukoly.seznam()[0]);
    assert.equal(originalTask.text, "Task");
    const taskRow = tasks.getByRole("listitem").filter({ hasText: "Task" });
    await taskRow.getByRole("button", { name: /^Edit /i }).click();
    dialog = page.getByRole("dialog").last();
    await dialog.getByLabel(/Task|Title/i).fill("Name");
    await dialog.getByLabel(/Due date/i).fill(tomorrow);
    await operationsSubmitButton(dialog).click();
    const editedTask = await page.evaluate(() => window.Etalon.ukoly.seznam().find(task => task.text === "Name"));
    assert.equal(editedTask.id, originalTask.id);
    assert.equal(editedTask.text, "Name");
    assert.equal(editedTask.deadline, tomorrow);
    await tasks.getByRole("button", { name: /Mark task complete|Complete task|Done/i }).click();
    const completedTask = await page.evaluate(id => window.Etalon.data.db.ukoly.find(task => task && task.id === id), originalTask.id);
    assert.equal(completedTask.hotovo, true);
    assert.equal(completedTask.text, "Name");
    assert.equal(completedTask.deadline, tomorrow);
    assert.equal(await page.evaluate(id => window.Etalon.ukoly.seznam().some(task => task.id === id), originalTask.id), false);
  } finally {
    await page.close();
  }
});

test("Operations deletion asks before removal and affects only the selected row", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  try {
    await prepareOperationsPage(page);
    const ids = await page.evaluate(() => {
      const data = window.Etalon.data;
      const today = data.den(data.dnes());
      const owners = window.Etalon.zazemi;
      const contractSelectedId = owners.pridejSmlouvu({ dodavatel: "Supplier", nazev: "Contract", cena: 10000, konec: today });
      const contractOtherId = owners.pridejSmlouvu({ dodavatel: "Supplier", nazev: "Name", druh: "insurance", cena: 10000, konec: today });
      const assetSelectedId = owners.pridejMajetek({ nazev: "Asset", cena: 10000, porizeno: today });
      const assetOtherId = owners.pridejMajetek({ nazev: "Name", cena: 10000, porizeno: today });
      const tripSelectedId = owners.pridejCestu({ datum: today, odkud: "From", kam: "To", km: 10000, ucel: "Purpose", sazba: 0 });
      const tripOtherId = owners.pridejCestu({ datum: today, odkud: "From", kam: "Date", km: 10000, ucel: "Purpose", sazba: 0 });
      const taskSelectedId = window.Etalon.ukoly.pridej("Task", 2, today);
      const taskOtherId = window.Etalon.ukoly.pridej("Name", 2, today);
      return {
        contracts: { selectedId: contractSelectedId, ids: [contractSelectedId, contractOtherId] },
        assets: { selectedId: assetSelectedId, ids: [assetSelectedId, assetOtherId] },
        trips: { selectedId: tripSelectedId, ids: [tripSelectedId, tripOtherId] },
        tasks: { selectedId: taskSelectedId, ids: [taskSelectedId, taskOtherId] }
      };
    });
    await navigateToOperations(page);

    const cases = [
      { section: "Contracts", record: "Contract", collection: "contracts", ids: ids.contracts.ids, selectedId: ids.contracts.selectedId },
      { section: "Assets", record: "Asset", collection: "assets", ids: ids.assets.ids, selectedId: ids.assets.selectedId },
      { section: "Mileage", record: "From / To", collection: "trips", ids: ids.trips.ids, selectedId: ids.trips.selectedId },
      { section: "Tasks", record: "Task", collection: "tasks", ids: ids.tasks.ids, selectedId: ids.tasks.selectedId }
    ];
    for (const item of cases) {
      const section = page.getByRole("region", { name: item.section, exact: true });
      const row = section.getByRole("listitem").filter({ hasText: item.record });
      assert.equal(await row.count(), 1,
        `${item.section} expected one selected row; rendered rows: ${JSON.stringify(await section.getByRole("listitem").allInnerTexts())}`);

      await decideOperationsDelete(page, row, false);
      assert.deepEqual((await operationIds(page, item.collection)).sort(), item.ids.slice().sort(),
        `${item.section} cancellation should preserve both records`);
      assert.equal(await row.count(), 1);

      await decideOperationsDelete(page, row, true);
      assert.deepEqual((await operationIds(page, item.collection)).sort(), item.ids.filter(id => id !== item.selectedId).sort(),
        `${item.section} confirmation should remove only the selected record`);
    }
  } finally {
    await page.close();
  }
});

test("Operations rejects zero values entered through its create forms", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  try {
    await openOperations(page);
    const today = await page.evaluate(() => {
      const data = window.Etalon.data;
      return data.den(data.dnes());
    });
    const cases = [
      {
        section: "Contracts",
        record: "contract",
        collection: "contracts",
        fields: [["Supplier", "Supplier"], ["Name", "Name"], [/Start date/i, today], [/End date/i, today]],
        numeric: /Price/i
      },
      {
        section: "Assets",
        record: "asset",
        collection: "assets",
        fields: [["Name", "Asset"], [/Purchase date/i, today]],
        numeric: /Purchase price/i
      },
      {
        section: "Mileage",
        record: "trip",
        collection: "trips",
        fields: [[/Date/i, today], ["From", "From"], ["To", "To"], ["Purpose", "Purpose"]],
        numeric: /Distance/i
      }
    ];

    for (const item of cases) {
      const section = page.getByRole("region", { name: item.section, exact: true });
      await operationsCreateButton(section, item.record).click();
      const dialog = page.getByRole("dialog").last();
      for (const [label, value] of item.fields) await dialog.getByLabel(label).fill(value);
      await dialog.getByLabel(item.numeric).fill("0");
      const before = await operationIds(page, item.collection);
      const submit = operationsSubmitButton(dialog);
      if (await submit.isEnabled()) await submit.click();
      assert.deepEqual((await operationIds(page, item.collection)).sort(), before.sort(),
        `${item.section} must reject zero without writing an owner record`);
      const cancel = dialog.getByRole("button", { name: /Cancel/i });
      if (await cancel.count()) await cancel.click();
    }
  } finally {
    await page.close();
  }
});

test("Operations owners reject non-finite values in every numeric field", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  try {
    await prepareOperationsPage(page);
    const outcomes = await page.evaluate(() => {
      const owners = window.Etalon.zazemi;
      const collections = {
        contracts: () => owners.smlouvy().map(record => record.id),
        assets: () => owners.majetek().map(record => record.id),
        trips: () => owners.cesty().map(record => record.id)
      };
      const snapshot = () => ({
        contracts: collections.contracts(),
        assets: collections.assets(),
        trips: collections.trips()
      });
      const attempts = [
        () => owners.pridejSmlouvu({ dodavatel: "Supplier", cena: Infinity }),
        () => owners.pridejSmlouvu({ dodavatel: "Supplier", vypoved: Infinity }),
        () => owners.pridejMajetek({ nazev: "Asset", cena: Infinity }),
        () => owners.pridejMajetek({ nazev: "Asset", cena: 10000, let: Infinity }),
        () => owners.pridejCestu({ odkud: "From", kam: "To", ucel: "Purpose", km: Infinity }),
        () => owners.pridejCestu({ odkud: "From", kam: "To", ucel: "Purpose", km: 10000, sazba: Infinity })
      ];
      return attempts.map(attempt => {
        const before = snapshot();
        const result = attempt();
        return { result, unchanged: JSON.stringify(snapshot()) === JSON.stringify(before) };
      });
    });
    assert.deepEqual(outcomes, [
      { result: null, unchanged: true },
      { result: null, unchanged: true },
      { result: null, unchanged: true },
      { result: null, unchanged: true },
      { result: null, unchanged: true },
      { result: null, unchanged: true }
    ]);
  } finally {
    await page.close();
  }
});

test("Operations task owner update preserves completion, owner and link state", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  try {
    await prepareOperationsPage(page);
    const dates = await page.evaluate(() => {
      const data = window.Etalon.data;
      return {
        today: data.den(data.dnes()),
        tomorrow: data.den(data.posun(data.dnes(), 1))
      };
    });
    const taskId = await page.evaluate(today => window.Etalon.ukoly.pridej("Task", 2, today), dates.today);
    assert.ok(taskId);
    await page.evaluate(id => window.Etalon.ukoly.spln(id), taskId);
    const readTask = id => page.evaluate(taskId => {
      const task = window.Etalon.data.db.ukoly.find(record => record && record.id === taskId);
      return task && {
        id: task.id,
        text: task.text,
        priority: task.priorita,
        deadline: task.deadline,
        complete: task.hotovo,
        owner: task.kdo,
        job: task.zakazka,
        client: task.klient
      };
    }, id);
    const before = await readTask(taskId);
    assert.equal(before.complete, true);

    assert.equal(await page.evaluate(() => typeof window.Etalon.ukoly.uprav), "function",
      "Etalon.ukoly.uprav should be available");
    const updatedId = await page.evaluate(({ id, priority, deadline }) => (
      window.Etalon.ukoly.uprav(id, "Name", priority, deadline)
    ), { id: taskId, priority: before.priority, deadline: dates.tomorrow });
    assert.equal(updatedId, taskId);
    const updated = await readTask(taskId);
    assert.equal(updated.id, before.id);
    assert.equal(updated.text, "Name");
    assert.equal(updated.deadline, dates.tomorrow);
    assert.equal(updated.complete, before.complete);
    assert.equal(updated.owner, before.owner);
    assert.equal(updated.job, before.job);
    assert.equal(updated.client, before.client);

    const blankTextResult = await page.evaluate(({ id, priority, deadline }) => (
      window.Etalon.ukoly.uprav(id, " ", priority, deadline)
    ), { id: taskId, priority: updated.priority, deadline: dates.tomorrow });
    assert.equal(blankTextResult, null);
    assert.deepEqual(await readTask(taskId), updated);

    const missingIdResult = await page.evaluate(({ priority, deadline }) => (
      window.Etalon.ukoly.uprav("missing", "Name", priority, deadline)
    ), { priority: updated.priority, deadline: dates.tomorrow });
    assert.equal(missingIdResult, null);
    assert.deepEqual(await readTask(taskId), updated);
  } finally {
    await page.close();
  }
});

