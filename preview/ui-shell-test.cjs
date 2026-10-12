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
  const { routeRegistry, resolveRoute, routeTarget } = await import("./ui/route-registry.mjs");
  const buildSource = fs.readFileSync(path.join(root, "preview", "build.py"), "utf8");
  const viewBlock = buildSource.match(/OBRAZOVKY = \[([\s\S]*?)\n\]/);
  assert.ok(viewBlock, "preview/build.py must expose the registered screen list");
  const registeredViews = [...viewBlock[1].matchAll(/^\s*\("([^"]+)",\s*"([^"]+)",\s*"([^"]+)"\),?$/gm)]
    .map(([, fragment, id, label]) => ({ id, label }));
  assert.deepEqual(routeRegistry.map(route => route.id), registeredViews.map(route => route.id),
    "every registered screen must have exactly one Vision route state");
  assert.deepEqual(routeRegistry.map(route => route.screenLabel), registeredViews.map(route => route.label),
    "Vision route labels must retain the registered screen identity");
  assert.equal(new Set(routeRegistry.map(route => route.id)).size, routeRegistry.length,
    "Vision route IDs must be unique");
  assert.equal(routeRegistry.every(route => ["partial", "flow", "unavailable"].includes(route.status)), true,
    "every registered screen must resolve to a partial view, a reachable flow, or an explicit unavailable state");
  assert.deepEqual(routeRegistry.filter(route => route.status === "partial").map(route => route.id).sort(),
    ["hledani", "kalendar", "kasa", "klienti", "nabidky", "prehled", "sliby", "soukromi", "vyhled", "zakazky", "zapis"],
    "Privacy policy joins the existing partial pages; no unavailable route implies full parity");
  assert.deepEqual(routeRegistry.filter(route => route.status === "flow").map(route => route.id).sort(),
    ["klient", "nabidka", "zakazka"], "detail and main-menu destinations must map through existing flows");
  assert.equal(routeRegistry.filter(route => route.status === "unavailable").length, registeredViews.length - 14,
    "every remaining route must be explicitly unavailable");
  assert.equal(routeTarget("hledani"), "Search");
  assert.equal(routeTarget("kasa"), "Cash");
  assert.equal(routeTarget("vyhled"), "Runway");
  assert.equal(routeTarget("kalendar"), "Calendar");
  assert.equal(routeTarget("zapis"), "Capture");
  assert.equal(routeTarget("soukromi"), "Privacy policy");
  assert.equal(routeTarget("zakazka"), "Jobs");
  assert.equal(routeTarget("klient"), "Clients");
  assert.equal(routeTarget("nabidka"), "Overview");
  assert.equal(routeTarget("pripojeni"), "Connections");
  assert.equal(routeTarget("Automation"), "Automations");
  assert.equal(routeTarget("unregistered-route"), "unregistered-route",
    "unknown route IDs must not be redirected to an unrelated screen");
  assert.equal(resolveRoute("klient-plus").status, "unavailable",
    "the unfinished client contacts route must remain explicit");
  const unregisteredRoute = resolveRoute("unregistered-route");
  assert.equal(unregisteredRoute.status, "unavailable");
  assert.equal(unregisteredRoute.target, null);
  assert.equal(unregisteredRoute.label, "unregistered-route");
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
  assert.equal(await page.evaluate(() => typeof window.Etalon.slovnik?.odkud === "function"), true,
    "Vision build must include the shared CRM vocabulary without loading legacy screen modules");
  assert.equal(await page.evaluate(() => window.Etalon.slovnik.stav("přijatá")), "accepted");
  assert.equal(await page.evaluate(() => window.Etalon.slovnik.odkud("doporučení")), "referral");
  assert.equal(await page.evaluate(() => window.Etalon.slovnik.typ("Automatizace")), "Automation");
  assert.equal(await page.evaluate(() => window.Etalon.slovnik.aktivita("Hovor: text")), "Call: text");
  assert.equal(await page.evaluate(() => window.Etalon.slovnik.aktivita("Proposal přijatá")), "Proposal accepted");
  assert.equal(await page.evaluate(() => window.Etalon.slovnik.aktivita("Stav: Status lead to klient: reason")), "Status lead to client: reason");
  assert.equal(await page.evaluate(() => typeof window.Etalon.klientiPlus?.historie === "function"), true,
    "Vision build must expose the CRM history projection");
  assert.equal(await page.evaluate(() => typeof window.Etalon.mrizka?.snimek === "function"), true,
    "Vision build must preserve the existing shared GitHub contribution-grid API");
  assert.equal(await page.evaluate(() => typeof window.Etalon.mrizka?.popisky === "function"), true,
    "Vision Home must use the shared contribution legend labels");
  assert.deepEqual(await page.evaluate(() => window.Etalon.mrizka.popisky(window.Etalon.mrizka.prahy([0, 1, 2]))),
    ["0", "1", "2-3", "4-7", "8+"]);
  assert.equal(await page.evaluate(() => window.Etalon.mrizka.snimek()), null,
    "a missing GitHub snapshot must remain unknown instead of drawing an empty grid");
  assert.equal(await page.getByRole("button", { name: "Update now", exact: true }).count(), 0,
    "the update notice must stay hidden until a service worker reports a waiting version");
  await page.evaluate(() => {
    window.__pwaUpdateCalls = 0;
    window.PapayaiPWA = {
      isUpdateAvailable: () => false,
      applyUpdate: () => { window.__pwaUpdateCalls++; return true; }
    };
    window.dispatchEvent(new CustomEvent("papayai:pwa-update-available"));
  });
  const updateButton = page.getByRole("button", { name: "Update now", exact: true });
  await updateButton.waitFor({ timeout: 5000 });
  assert.equal(await page.getByText("A new Papayai version is ready.", { exact: true }).count(), 1);
  await updateButton.click();
  assert.equal(await page.evaluate(() => window.__pwaUpdateCalls), 1,
    "the notice must call the waiting service worker through PapayaiPWA");
  await page.getByRole("button", { name: "Updating...", exact: true }).waitFor({ timeout: 5000 });
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("papayai:pwa-updated")));
  await page.getByRole("button", { name: "Update now", exact: true }).waitFor({ state: "detached" });

  const headerSearchAccessibilityProbe = page.getByRole("searchbox", { name: "Search Papayai" });
  assert.equal(await headerSearchAccessibilityProbe.getAttribute("id"), "papayai-search");
  assert.equal(await headerSearchAccessibilityProbe.getAttribute("name"), "q");

  const bodyImage = await page.locator("body").evaluate(element => getComputedStyle(element).backgroundImage);
  assert.match(bodyImage, /data:image\/png;base64,/, "Vision UI background image must be embedded locally");
  const selectedNav = page.getByRole("button", { name: "Overview" });
  const routeNavigation = page.getByRole("navigation", { name: "Main navigation" });
  const routeButtons = routeNavigation.locator("button[data-route-id]");
  const routeRows = await routeButtons.evaluateAll(buttons => buttons.map(button => ({
    id: button.getAttribute("data-route-id"),
    status: button.getAttribute("data-route-status"),
    disabled: button.disabled,
    name: button.innerText.trim()
  })));
  const moduleRouteIds = await page.evaluate(() => window.Etalon.data.MODULY.map(item => item.kam));
  assert.deepEqual(routeRows.map(row => row.id).sort(), [...moduleRouteIds, "zapis", "ukony", "soukromi"].sort(),
    "The sidebar must expose every main-menu destination and the public privacy-policy route; this does not assert all 40 registered views");
  assert.deepEqual(routeRows.filter(row => row.status === "partial").map(row => row.id).sort(),
    ["kalendar", "kasa", "klienti", "nabidky", "prehled", "sliby", "soukromi", "vyhled", "zakazky", "zapis"],
    "sidebar destinations with implemented content must disclose partial parity");
  assert.equal(routeRows.find(row => row.id === "soukromi").status, "partial");
  const unavailableRows = routeRows.filter(row => row.status === "unavailable");
  assert.equal(unavailableRows.length, 13, "unimplemented main-menu routes must stay explicitly unavailable");
  assert.equal(unavailableRows.every(row => !row.disabled && /Unavailable/.test(row.name)), true,
    "unmapped routes must remain navigable and visibly marked unavailable");
  const groupHeadingIds = await page.locator('nav[aria-label="Main navigation"] h2[id^="papayai-navigation-"]')
    .evaluateAll(headings => headings.map(heading => heading.id));
  assert.equal(new Set(groupHeadingIds).size, groupHeadingIds.length,
    "desktop and mobile navigation groups must use unique heading ids");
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
  assert.equal(await home.getByText("Sign-in and password recovery are not available in the Vision UI build.").isVisible(), true);
  assert.equal(await home.locator("[data-home-value]").count(), 0,
    "signed-out users must not see empty-looking business metrics");
  await routeNavigation.getByRole("button", { name: "Capture", exact: true }).click();
  const signedOutCapture = page.locator('section[data-route-id="zapis"]');
  assert.equal(await signedOutCapture.getAttribute("data-route-status"), "partial");
  assert.equal(await signedOutCapture.getByText("Sign-in and password recovery are not available in the Vision UI build.", { exact: true }).isVisible(), true,
    "signed-out users must not see capture content");
  await routeNavigation.getByRole("button", { name: "Overview", exact: true }).click();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Jobs" }).click();
  const signedOutJobs = page.getByRole("region", { name: "Jobs workspace" });
  assert.equal(await signedOutJobs.getByText("Sign-in and password recovery are not available in the Vision UI build.").isVisible(), true);
  assert.equal(await signedOutJobs.locator("[data-job-row]").count(), 0,
    "signed-out users must not see any job records");
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Clients" }).click();
  const signedOutClients = page.getByRole("region", { name: "Clients workspace" });
  assert.equal(await signedOutClients.getByText("Sign-in and password recovery are not available in the Vision UI build.").isVisible(), true);
  const signedOutSearchInput = page.getByRole("searchbox", { name: "Search Papayai" });
  await signedOutSearchInput.fill("signed-out query");
  await signedOutSearchInput.press("Enter");
  const signedOutSearchRoute = page.locator('section[data-route-id="hledani"]');
  assert.equal(await signedOutSearchRoute.getAttribute("data-route-status"), "partial");
  assert.equal(await signedOutSearchRoute.getByText("Sign-in and password recovery are not available in the Vision UI build.").isVisible(), true,
    "the header search must never expose records before sign-in");
  assert.equal(await page.getByRole("searchbox", { name: "Search Papayai" }).inputValue(), "signed-out query");
  await routeNavigation.getByRole("button", { name: "Privacy policy" }).click();
  const privacyWorkspace = page.getByRole("region", { name: "Privacy policy workspace" });
  assert.equal(await privacyWorkspace.getByRole("heading", { name: "Privacy Policy", level: 1 }).count(), 1);
  assert.equal(await privacyWorkspace.getByRole("navigation", { name: "On this page" }).getByRole("link").count(), 6);
  assert.equal(await privacyWorkspace.getByText("Sign-in and password recovery are not available in the Vision UI build.").count(), 0,
    "the public privacy policy is available while signed out");
  await page.getByRole("button", { name: "Overview", exact: true }).click();

  await page.setViewportSize({ width: 390, height: 480 });
  await page.getByRole("button", { name: "Open navigation" }).click();
  const mobileNavigation = page.getByRole("navigation", { name: "Main navigation" });
  const mobileNavScroll = mobileNavigation.locator("[data-nav-scroll-region]");
  const mobileScrollState = await mobileNavScroll.evaluate(region => {
    const settings = region.querySelector('button[data-route-id="nastaveni"]');
    const initialTop = settings.getBoundingClientRect().top;
    region.scrollTop = region.scrollHeight;
    const regionBounds = region.getBoundingClientRect();
    const settingsBounds = settings.getBoundingClientRect();
    const state = {
      overflow: region.scrollHeight > region.clientHeight,
      scrolled: region.scrollTop > 0,
      settingsVisible: settingsBounds.top >= regionBounds.top && settingsBounds.bottom <= regionBounds.bottom,
      moved: settingsBounds.top < initialTop
    };
    region.scrollTop = 0;
    return state;
  });
  assert.equal(mobileScrollState.overflow, true, "the full menu must scroll at short phone heights");
  assert.equal(mobileScrollState.scrolled, true, "the menu must scroll to the last destination");
  assert.equal(mobileScrollState.settingsVisible, true, "the final menu destination must remain reachable");
  assert.equal(mobileScrollState.moved, true, "scrolling must move later destinations into view");
  const cashNavigation = mobileNavigation.getByRole("button", { name: "Cash" });
  assert.equal(await cashNavigation.isEnabled(), true);
  await cashNavigation.click();
  assert.equal(await page.getByRole("heading", { name: "Cash" }).count(), 1);
  const cashWorkspace = page.getByRole("region", { name: "Cash workspace" });
  assert.equal(await cashWorkspace.getAttribute("data-route-id"), "kasa");
  assert.equal(await cashWorkspace.getAttribute("data-route-status"), "partial");
  assert.equal(await cashWorkspace.getByText("Sign-in and password recovery are not available in the Vision UI build.").isVisible(), true);
  assert.equal(await cashWorkspace.locator("[data-cash-value]").count(), 0,
    "signed-out users must not see any cash values");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Runway" }).click();
  const signedOutRunway = page.getByRole("region", { name: "Runway workspace" });
  assert.equal(await signedOutRunway.getByText("Sign-in and password recovery are not available in the Vision UI build.").isVisible(), true);
  assert.equal(await signedOutRunway.locator("[data-runway-value]").count(), 0,
    "signed-out users must not see any runway values");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Calendar" }).click();
  const signedOutCalendar = page.getByRole("region", { name: "Calendar workspace" });
  assert.equal(await signedOutCalendar.getByText("Sign-in and password recovery are not available in the Vision UI build.").isVisible(), true);
  assert.equal(await signedOutCalendar.getByRole("region", { name: "Calendar schedule" }).count(), 0,
    "signed-out users must not see private calendar entries");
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
      db.kontakty.push({ id: "vision-directory-person", klient: "vision-directory-orchard", jmeno: "Private Contact" });
      for (let index = 0; index < 22; index++) {
        db.aktivity.push({
          id: `vision-client-activity-${index}`,
          klient: "vision-directory-orchard",
          druh: "hovor",
          text: `Activity record ${index}`,
          kdy: D.den(new Date(D.dnes().getTime() - index * D.DEN))
        });
      }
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
  const directoryRowCountBeforeDetail = await clientRows.count();
  const openOrchard = clientsWorkspace.getByRole("button", { name: "Open Orchard Studio client profile" });
  assert.equal(await openOrchard.count(), 1, "a client row must open its detail without losing the owner id");
  await openOrchard.click();
  const orchardDetail = signedInPage.getByRole("region", { name: "Client detail" });
  const orchardHeading = orchardDetail.getByRole("heading", { name: "Orchard Studio" });
  assert.equal(await orchardHeading.evaluate(heading => heading === document.activeElement), true,
    "opening a client must move keyboard focus to its detail heading");
  assert.equal(await orchardDetail.getAttribute("data-client-detail-id"), "vision-directory-orchard");
  assert.equal(await orchardDetail.getByRole("heading", { name: "Orchard Studio" }).count(), 1);
  assert.equal(await orchardDetail.getByText("hello@orchard.test").isVisible(), true);
  const activitySection = orchardDetail.getByRole("region", { name: "Activity" });
  const activityList = activitySection.getByRole("list");
  assert.equal(await activityList.getByRole("listitem").count(), 20, "client history must cap the newest events at 20");
  assert.equal(await activityList.getByText("Call: Activity record 0", { exact: true }).isVisible(), true,
    "client history must translate stored Czech activity kinds");
  assert.equal(await activityList.getByText("Call: Activity record 21", { exact: true }).count(), 0,
    "client history must not show events beyond its 20-row limit");
  assert.equal(await activityList.getByText("Person: Private Contact", { exact: true }).count(), 0,
    "contact people must stay in People, not the activity timeline");
  const clientSourceLabels = await signedInPage.evaluate(() => {
    const stored = window.Etalon.data.db.klienti.find(client => client.id === "vision-directory-orchard")?.odkud;
    return {
      stored,
      dictionary: typeof window.Etalon.slovnik?.odkud === "function" ? window.Etalon.slovnik.odkud(stored) : null,
      projection: window.PapayaiRuntime.ctiKlienta("vision-directory-orchard")?.sourceText
    };
  });
  const clientSourceLabelRendered = await orchardDetail.getByText(clientSourceLabels.projection).isVisible();
  for (const heading of ["Contact details", "Client profile", "Activity"]) {
    assert.equal(await orchardDetail.getByRole("heading", { name: heading }).isVisible(), true,
      `client detail must render the ${heading.toLowerCase()} section`);
  }
  await signedInPage.setViewportSize({ width: 390, height: 844 });
  assert.equal(await signedInPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true,
    "the client detail must fit a phone viewport");
  const clientDetailBackHeight = await orchardDetail.getByRole("button", { name: "Back to clients" }).evaluate(button => button.getBoundingClientRect().height);
  assert.ok(clientDetailBackHeight >= 44, "client detail navigation must keep a 44px touch target");
  await signedInPage.setViewportSize({ width: 1440, height: 900 });
  await orchardDetail.getByRole("button", { name: "Back to clients" }).click();
  await clientsWorkspace.waitFor({ state: "visible" });
  const orchardProfileButton = clientsWorkspace.getByRole("button", { name: "Open Orchard Studio client profile" });
  assert.equal(await orchardProfileButton.evaluate(button => button === document.activeElement), true,
    "returning to the directory must restore focus to the opened client");
  assert.deepEqual(clientSourceLabels, { stored: "doporučení", dictionary: "referral", projection: "referral" });
  assert.equal(clientSourceLabelRendered, true,
    `the detail must render the existing CRM source label: ${JSON.stringify(clientSourceLabels)}`);
  assert.equal(await clientRows.count(), directoryRowCountBeforeDetail, "Back must return to the directory with existing rows");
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
  const unavailableConnections = signedInHome.getByRole("button", { name: "GitHub connections (Unavailable)" });
  assert.equal(await unavailableConnections.count(), 1, "the unavailable connection destination must be labeled honestly");
  await unavailableConnections.click();
  assert.equal(await signedInPage.getByRole("heading", { name: "Connections" }).count(), 1);
  const connectionsWorkspace = signedInPage.getByRole("region", { name: "Connections workspace" });
  assert.equal(await connectionsWorkspace.getAttribute("data-route-id"), "pripojeni");
  assert.equal(await connectionsWorkspace.getAttribute("data-route-status"), "unavailable");
  assert.equal(await signedInPage.getByText("This screen is unavailable in the Vision UI build.").isVisible(), true);
  await signedInPage.getByRole("button", { name: "Overview" }).click();
  await signedInHome.waitFor();
  const unavailableRouteBefore = await signedInPage.evaluate(() => window.location.hash);
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Settings (Unavailable)" }).click();
  assert.equal(await signedInPage.getByRole("heading", { name: "Settings", exact: true }).count(), 1,
    "a deliberately unavailable route must render its explicit unavailable page");
  assert.equal(await signedInPage.getByText("This screen is unavailable in the Vision UI build.").isVisible(), true);
  assert.equal(await signedInPage.evaluate(() => window.location.hash), unavailableRouteBefore,
    "unavailable Vision routes must not rewrite the legacy hash/history");
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Overview", exact: true }).click();
  await signedInHome.waitFor();
  const proposalsQuickLink = signedInHome.getByRole("button", { name: "Proposals", exact: true });
  assert.equal(await proposalsQuickLink.count(), 1);
  await proposalsQuickLink.click();
  assert.equal(await signedInPage.getByRole("heading", { name: "Proposals", exact: true }).count(), 1,
    "the Proposals quick link must target the registered Proposals route");
  const proposalsRoute = signedInPage.getByRole("region", { name: "Proposals route" });
  assert.equal(await proposalsRoute.getAttribute("data-route-id"), "nabidky");
  assert.equal(await proposalsRoute.getAttribute("data-route-status"), "partial");
  const proposalsWorkspace = signedInPage.getByRole("region", { name: "Proposals workspace" });
  assert.equal(await proposalsWorkspace.getByRole("heading", { name: "Proposal desk" }).count(), 1);
  await signedInPage.evaluate(() => {
    const D = window.Etalon.data;
    const today = D.den(D.dnes());
    D.zmen(db => db.nabidky.push({
      id: "vision-accepted-proposal",
      klient: "vision-directory-orchard",
      zakazka: null,
      cena: 12500,
      stav: "přijatá",
      odeslano: today,
      odpoved: today,
      duvod: "",
      polozky: [],
      kdo: D.ja()
    }));
  });
  await signedInPage.waitForFunction(() => window.PapayaiRuntime.cti().proposals?.rows.some(row => row.id === "vision-accepted-proposal"));
  const jobsBeforeProposalHandoff = await signedInPage.evaluate(() => window.Etalon.data.db.zakazky.length);
  await proposalsWorkspace.getByRole("button", { name: "Start job from proposal accepted", exact: true }).click();
  const proposalJobDialog = signedInPage.getByRole("dialog", { name: "New job" });
  await proposalJobDialog.waitFor({ timeout: 5000 });
  assert.equal(await proposalJobDialog.getByRole("combobox", { name: "Client" }).innerText(), "Orchard Studio");
  assert.equal(await proposalJobDialog.getByLabel("Job name").inputValue(), "");
  assert.equal(await proposalJobDialog.getByLabel("Price").inputValue(), "12500");
  assert.equal(await proposalJobDialog.getByRole("combobox", { name: "Owner" }).innerText(), "fixture@example.test");
  assert.equal(await proposalJobDialog.getByText("the proposal for Orchard Studio", { exact: true }).count(), 1);
  assert.equal(await signedInPage.evaluate(() => window.Etalon.data.db.zakazky.length), jobsBeforeProposalHandoff,
    "opening the prefilled form must not create a job");
  await proposalJobDialog.getByLabel("Job name").fill("Accepted Orchard project");
  await proposalJobDialog.getByRole("button", { name: "Create job", exact: true }).click();
  await signedInPage.waitForFunction(() => window.Etalon.data.db.zakazky.some(job => job.nazev === "Accepted Orchard project"));
  const acceptedJob = await signedInPage.evaluate(() => {
    const job = window.Etalon.data.db.zakazky.find(item => item.nazev === "Accepted Orchard project");
    return { client: job?.klient, amount: job?.cena, owner: job?.kdo };
  });
  assert.deepEqual(acceptedJob, {
    client: "vision-directory-orchard",
    amount: 12500,
    owner: "vision-fixture"
  }, "saving must use Papayai's canonical job owner and preserve the proposal's client, amount, and owner");
  await signedInPage.getByRole("button", { name: "Overview" }).click();
  await signedInHome.waitFor();
  await signedInPage.evaluate(() => {
    const D = window.Etalon.data;
    const today = D.den(D.dnes());
    D.nastavFiltr("sliby", "vsichni");
    const tomorrow = new Date(D.dnes());
    tomorrow.setDate(tomorrow.getDate() + 1);
    D.zmen(db => {
      db.klienti.push({ id: "vision-fixture-client", jmeno: "Fixture client", stav: "klient", stitky: [] });
      db.zakazky.push({ id: "vision-fixture-job", cislo: "1", klient: "vision-fixture-client", nazev: "Fixture job", faze: 1, cena: 0, termin: D.den(tomorrow) });
      db.platby.push({ id: "vision-fixture-payment", zaplaceno: today, castka: 10000 });
      db.sliby.push({ id: "vision-fixture-promise", text: "Fixture promise", komu: "vision-fixture-client", termin: D.den(tomorrow), splneno: false, kdo: D.ja() });
      db.zapisy.push({ id: "vision-fixture-note", zarazeno: false });
      db.github = { pocty: [0, 1, 2], od: today, celkem: 3, zdroj: "github" };
    });
  });
  await signedInPage.waitForFunction(() => document.querySelectorAll('[data-home-value]').length === 7);
  await signedInPage.evaluate(() => { window.location.hash = "#zapis"; });
  const captureWorkspace = signedInPage.getByRole("region", { name: "Capture workspace" });
  await captureWorkspace.waitFor({ timeout: 5000 });
  const captureRoute = signedInPage.locator('section[data-route-id="zapis"]');
  assert.equal(await captureRoute.getAttribute("data-route-status"), "partial");
  await captureWorkspace.getByRole("textbox", { name: "Write a note" }).fill("Vision typed capture integration");
  await captureWorkspace.getByRole("button", { name: "Save to Inbox", exact: true }).click();
  await captureWorkspace.getByRole("status").filter({ hasText: "Saved to Inbox." }).waitFor({ timeout: 5000 });
  await captureWorkspace.getByRole("list", { name: "Recent notes" }).getByText("Vision typed capture integration", { exact: true }).waitFor({ timeout: 5000 });
  assert.equal(await signedInPage.evaluate(() => window.Etalon.data.db.zapisy.filter(note => note.prepis === "Vision typed capture integration").length), 1,
    "Vision Capture must use the canonical Papayai note owner");
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Overview", exact: true }).click();
  await signedInHome.waitFor();
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Promises", exact: true }).click();
  const promisesRoute = signedInPage.locator('section[data-route-id="sliby"]');
  assert.equal(await promisesRoute.getAttribute("data-route-status"), "partial");
  const promisesWorkspace = signedInPage.getByRole("region", { name: "Promises workspace" });
  await promisesWorkspace.getByText("Fixture promise", { exact: true }).waitFor({ timeout: 5000 });
  await signedInPage.getByRole("button", { name: "Overview" }).click();
  await signedInHome.waitFor();
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Cash" }).click();
  const signedInCash = signedInPage.getByRole("region", { name: "Cash workspace" });
  assert.equal(await signedInCash.getAttribute("data-route-status"), "partial");
  const paidThisMonth = signedInCash.locator('[data-cash-value="paid"]');
  assert.match(await paidThisMonth.innerText(), /10,000/,
    "Cash must project current-month payments from Papayai data");

  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Runway" }).click();
  const signedInRunway = signedInPage.getByRole("region", { name: "Runway workspace" });
  assert.equal(await signedInRunway.getAttribute("data-route-status"), "partial");
  const runwayDetails = signedInRunway.getByRole("region", { name: "Runway details" });
  assert.equal(await runwayDetails.locator("[data-runway-value]").innerText(), "Unknown");
  assert.equal(await runwayDetails.getByText("Add a balance to see the forecast.", { exact: true }).isVisible(), true,
    "Runway must not invent a starting balance or forecast");

  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Calendar" }).click();
  const signedInCalendar = signedInPage.getByRole("region", { name: "Calendar workspace" });
  assert.equal(await signedInCalendar.getAttribute("data-route-status"), "partial");
  const calendarSchedule = signedInCalendar.getByRole("region", { name: "Calendar schedule" });
  assert.equal(await calendarSchedule.getByText("Fixture job", { exact: true }).isVisible(), true,
    "Calendar must show events projected by the existing Papayai runtime");
  await calendarSchedule.getByRole("button", { name: "Fixture job", exact: true }).click();
  const calendarTargetJobs = signedInPage.getByRole("region", { name: "Jobs workspace" });
  await calendarTargetJobs.waitFor();
  assert.equal(await calendarTargetJobs.getAttribute("data-route-target"), "zakazky",
    "Calendar event routes must resolve through the existing destination registry");

  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Overview" }).click();
  await signedInHome.waitFor();
  assert.equal(await signedInHome.locator('[data-home-value="jobs"]').innerText(), "2",
    "the accepted proposal job and the later fixture job both count as active work");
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
  await signedInPage.waitForFunction(() => window.PapayaiRuntime.cti().jobs?.rows.length === 3);
  const headerSearch = signedInPage.getByRole("searchbox", { name: "Search Papayai" });
  await headerSearch.fill("Fixture job");
  await headerSearch.press("Enter");
  const searchRoute = signedInPage.locator('section[data-route-id="hledani"]');
  assert.equal(await searchRoute.getAttribute("data-route-status"), "partial");
  const searchWorkspace = signedInPage.getByRole("region", { name: "Search workspace" });
  const searchQuery = searchWorkspace.getByRole("searchbox", { name: "Search" });
  assert.equal(await searchQuery.inputValue(), "Fixture job");
  assert.equal(await headerSearch.inputValue(), "Fixture job", "the header and Search page must share the canonical query");
  const searchJobResult = searchWorkspace.getByRole("region", { name: "Jobs" })
    .getByRole("button", { name: "Open 1 Fixture client" });
  await searchJobResult.click();
  const searchTargetJob = signedInPage.getByRole("region", { name: "1 Fixture job" });
  await searchTargetJob.waitFor({ timeout: 5000 });
  assert.equal(await searchTargetJob.getByText("Fixture client", { exact: true }).isVisible(), true,
    "Search must open the matching Papayai record through its registered Jobs flow");
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Overview", exact: true }).click();
  await signedInHome.waitFor();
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
  assert.equal(await jobsWorkspace.locator("[data-job-row]").count(), 3,
    "the accepted proposal job remains in the active owner-scoped list");
  const openFixtureJob = jobsWorkspace.getByRole("button", { name: "Open job 1 Fixture job" });
  assert.equal(await openFixtureJob.count(), 1, "job rows must open their detail summary");
  await openFixtureJob.click();
  const fixtureJobDetail = signedInPage.getByRole("region", { name: "1 Fixture job" });
  assert.equal(await fixtureJobDetail.isVisible(), true);
  assert.equal(await fixtureJobDetail.getByText("Fixture client", { exact: true }).isVisible(), true);
  assert.equal(await fixtureJobDetail.getByText("Call", { exact: true }).isVisible(), true);
  assert.equal(await fixtureJobDetail.getByText("Anyone", { exact: true }).isVisible(), true);

  const jobOwnerOptions = await signedInPage.evaluate(() => window.PapayaiRuntime.cti().jobs.ownerOptions);
  const jobOwnerOption = jobOwnerOptions.find(option => option.id);
  assert.ok(jobOwnerOption, "signed-in Papayai owners must supply a real assignment option");
  const jobOwnerSelect = fixtureJobDetail.getByRole("combobox", { name: "Owner" });
  assert.equal(await jobOwnerSelect.count(), 1, "Job detail must expose the owner control");
  await jobOwnerSelect.click();
  await signedInPage.getByRole("option", { name: jobOwnerOption.label, exact: true }).click();
  await signedInPage.waitForFunction(ownerId =>
    window.Etalon.data.zakazka("vision-fixture-job")?.kdo === ownerId,
  jobOwnerOption.id, { timeout: 1500 });
  await fixtureJobDetail.getByRole("combobox", { name: "Owner" }).click();
  await signedInPage.getByRole("option", { name: "Anyone", exact: true }).click();
  await signedInPage.waitForFunction(() => window.Etalon.data.zakazka("vision-fixture-job")?.kdo === "", null, { timeout: 1500 });

  const jobPhaseOptions = await signedInPage.evaluate(() => window.PapayaiRuntime.cti().jobs.phaseOptions);
  const targetPhase = jobPhaseOptions.find(option => option.phase === 2);
  assert.ok(targetPhase, "all canonical phases must be available in Job detail");
  const historyLengthBeforeMove = await signedInPage.evaluate(() =>
    window.Etalon.data.zakazka("vision-fixture-job")?.historie?.length || 0);
  const jobPhaseSelect = fixtureJobDetail.getByRole("combobox", { name: "Phase" });
  assert.equal(await jobPhaseSelect.count(), 1, "Job detail must expose the phase control");
  await jobPhaseSelect.click();
  await signedInPage.getByRole("option", { name: targetPhase.label, exact: true }).click();
  await signedInPage.waitForFunction(expectedLength => {
    const job = window.Etalon.data.zakazka("vision-fixture-job");
    return job?.faze === 2 && job?.historie?.length === expectedLength + 1 && job.historie.at(-1)?.faze === 2;
  }, historyLengthBeforeMove, { timeout: 1500 });
  await jobPhaseSelect.click();
  await signedInPage.getByRole("option", { name: "Call", exact: true }).click();
  await signedInPage.waitForFunction(() => window.Etalon.data.zakazka("vision-fixture-job")?.faze === 1, null, { timeout: 1500 });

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
  const focusPoint = { x: jobNameControlBox.x + jobNameControlBox.width / 2, y: jobNameControlBox.y + 1 };
  await signedInPage.waitForFunction(({ x, y }) => {
    const input = document.getElementById("job-field-nazev");
    return Boolean(input && document.elementFromPoint(x, y) === input.parentElement);
  }, focusPoint, { timeout: 1500 });
  await signedInPage.mouse.click(focusPoint.x, focusPoint.y);
  assert.equal(await jobNameField.evaluate(element => element === document.activeElement), true,
    "the full input control must focus its field when tapped");
  await signedInPage.setViewportSize({ width: 1440, height: 900 });
  assert.equal(await jobsWorkspace.getByRole("heading", { name: "1 Sync-updated fixture job", exact: true }).isVisible(), true);
  await jobsWorkspace.getByRole("button", { name: "Back to Jobs" }).click();
  assert.equal(await jobsWorkspace.locator("[data-job-row]").count(), 3,
    "back returns to the active list after edits, including the accepted proposal job");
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
  assert.equal(await jobsWorkspace.locator("[data-job-row]").count(), 3);
  await jobsWorkspace.getByRole("button", { name: "Everyone" }).click();
  assert.equal(await jobsWorkspace.getByText("Other fixture job").isVisible(), true,
    "Everyone must reuse the shared owner filter");
  assert.equal(await jobsWorkspace.locator("[data-job-row]").count(), 4);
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
