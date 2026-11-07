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
    ["automation", "automation-accounts", "automation-leads", "automation-replies", "automation-sends", "board", "cashflow", "data", "dokumenty", "github", "hledani", "hromadka", "kalendar", "kasa", "klienti", "nabidky", "nastaveni", "nova", "outreach", "pipeline", "prehled", "prihlaseni", "pripojeni", "provoz", "radar", "report", "ridic", "seo", "sliby", "soukromi", "terminy", "ukony", "uvod", "vyhled", "zakazky", "zapis"],
    "work and GitHub routes use their scoped owner APIs; other unavailable routes stay explicit");
  assert.deepEqual(routeRegistry.filter(route => route.status === "flow").map(route => route.id).sort(),
    ["klient", "klient-plus", "nabidka", "zakazka"], "detail and main-menu destinations must map through existing flows");
  assert.equal(routeRegistry.filter(route => route.status === "unavailable").length, 0,
    "every registered view must now have a real Vision surface");
  assert.equal(routeTarget("hledani"), "Search");
  assert.equal(routeTarget("kasa"), "Cash");
  assert.equal(routeTarget("vyhled"), "Runway");
  assert.equal(routeTarget("cashflow"), "Cashflow");
  assert.equal(routeTarget("terminy"), "Deadlines");
  assert.equal(routeTarget("radar"), "Radar");
  assert.equal(routeTarget("automation-sends"), "Sends");
  assert.equal(routeTarget("automation-accounts"), "Accounts");
  assert.equal(routeTarget("zapis"), "Capture");
  assert.equal(routeTarget("soukromi"), "Privacy policy");
  assert.equal(routeTarget("zakazka"), "Jobs");
  assert.equal(routeTarget("nova"), "New job");
  assert.equal(routeTarget("board"), "Board");
  assert.equal(routeTarget("report"), "Reports");
  assert.equal(routeTarget("ukony"), "Actions");
  assert.equal(routeTarget("github"), "GitHub");
  assert.equal(routeTarget("klient"), "Clients");
  assert.equal(routeTarget("nabidka"), "Overview");
  assert.equal(routeTarget("pripojeni"), "Connections");
  assert.equal(routeTarget("prihlaseni"), "Sign in");
  assert.equal(routeTarget("Automation"), "Automations");
  assert.equal(routeTarget("unregistered-route"), "unregistered-route",
    "unknown route IDs must not be redirected to an unrelated screen");
  assert.equal(resolveRoute("klient-plus").status, "flow",
    "the canonical client card must reach the implemented client detail");
  assert.equal(routeTarget("klient-plus"), "Clients");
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
  const authCoreEnd = html.indexOf("</script>");
  assert.notEqual(authCoreEnd, -1, "built HTML must expose its inline core before the auth fixture");
  const signedOutAuthFixture = `window.__authCalls = []; window.Etalon.ucet = {
    ...window.Etalon.ucet,
    mam: () => false,
    kdo: () => ({ mail: "", uid: "", kdy: "" }),
    prihlas: async (email, password) => {
      window.__authCalls.push({ method: "sign-in", email, passwordReceived: password === "fixture-password" });
      throw Object.assign(new Error("invalid credentials"), { kod: "invalid_credentials" });
    },
    posliObnovu: async email => {
      window.__authCalls.push({ method: "recover", email });
      return "sent";
    }
  };`;
  const signedOutHtml = html.slice(0, authCoreEnd + 9) + `<script>${signedOutAuthFixture}</script>` + html.slice(authCoreEnd + 9);
  await page.setContent(signedOutHtml);
  await page.locator('[data-ui="vision-ready"]').waitFor({ timeout: 5000 }).catch(error => {
    throw new Error(`${error.message}; browser errors: ${pageErrors.join(" | ")}`);
  });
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
  assert.equal(await page.evaluate(() => typeof window.Etalon.sablony?.kanaly === "function"), true,
    "Vision build must include the shared first-contact template contract without legacy screen modules");
  assert.equal(await page.evaluate(() => typeof window.PapayaiRuntime.growth?.read === "function"), true,
    "Vision runtime must expose the Growth read adapter");
  assert.equal(await page.evaluate(() => typeof window.Etalon.seo?.data === "function"), true,
    "Vision build must include the existing SEO data API");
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

  await page.emulateMedia({ colorScheme: "dark" });
  await page.waitForFunction(() => getComputedStyle(document.body).backgroundImage.includes("data:image/png;base64,"));
  const darkBodyImage = await page.locator("body").evaluate(element => getComputedStyle(element).backgroundImage);
  assert.match(darkBodyImage, /data:image\/png;base64,/, "Vision UI dark background image must be embedded locally");
  await page.emulateMedia({ colorScheme: "light" });
  await page.waitForFunction(() => getComputedStyle(document.body).backgroundImage === "none");
  const selectedNav = page.getByRole("button", { name: "Overview", exact: true });
  const routeNavigation = page.getByRole("navigation", { name: "Main navigation" });
  const routeButtons = routeNavigation.locator("button[data-route-id]");
  const routeRows = await routeButtons.evaluateAll(buttons => buttons.map(button => ({
    id: button.getAttribute("data-route-id"),
    status: button.getAttribute("data-route-status"),
    disabled: button.disabled,
    name: button.innerText.trim()
  })));
  const moduleRouteIds = await page.evaluate(() => window.Etalon.data.MODULY.map(item => item.kam));
  assert.deepEqual(routeRows.map(row => row.id).sort(), [...moduleRouteIds, "dokumenty", "nova", "outreach", "provoz", "radar", "ridic", "zapis", "ukony", "soukromi", "terminy", "pripojeni", "prihlaseni"].sort(),
    "The sidebar must expose every main-menu destination plus New job, Documents, Operations, Driver overview, Outreach, Deadlines, Capture, Actions, Connections, Sign in, and Privacy; this does not assert all registered views");
  assert.deepEqual(routeRows.filter(row => row.status === "partial").map(row => row.id).sort(),
    ["automation", "automation-accounts", "automation-leads", "automation-replies", "automation-sends", "board", "dokumenty", "github", "hromadka", "kalendar", "kasa", "klienti", "nabidky", "nastaveni", "nova", "outreach", "pipeline", "prehled", "prihlaseni", "pripojeni", "provoz", "radar", "report", "ridic", "seo", "sliby", "soukromi", "terminy", "ukony", "vyhled", "zakazky", "zapis"],
    "sidebar destinations with implemented content must disclose partial parity");
  assert.equal(routeRows.find(row => row.id === "soukromi").status, "partial");
  const unavailableRows = routeRows.filter(row => row.status === "unavailable");
  assert.deepEqual(unavailableRows.map(row => row.id), [],
    "every main-menu destination must now resolve to a real Vision workspace");
  assert.equal(routeRows.some(row => /Unavailable/.test(row.name)), false,
    "no sidebar destination may still be labelled as unavailable");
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
  assert.equal(await home.getByText("Use Account > Sign in to open your private Papayai data.").isVisible(), true);
  assert.equal(await home.locator("[data-home-value]").count(), 0,
    "signed-out users must not see empty-looking business metrics");
  await routeNavigation.getByRole("button", { name: "Capture", exact: true }).click();
  const signedOutCapture = page.locator('section[data-route-id="zapis"]');
  assert.equal(await signedOutCapture.getAttribute("data-route-status"), "partial");
  assert.equal(await signedOutCapture.getByText("Use Account > Sign in to open your private Papayai data.", { exact: true }).isVisible(), true,
    "signed-out users must not see capture content");

  await routeNavigation.getByRole("button", { name: "Inbox", exact: true }).click();
  const signedOutInbox = page.locator('section[data-route-id="hromadka"]');
  assert.equal(await signedOutInbox.getAttribute("data-route-status"), "partial");
  assert.equal(await signedOutInbox.getByText("Use Account > Sign in to open your private Papayai data.", { exact: true }).isVisible(), true,
    "signed-out users must not see Inbox records");
  for (const [id, label] of [["board", "Board"], ["report", "Reports"], ["ukony", "Actions"], ["github", "GitHub"], ["pripojeni", "Connections"]]) {
    await routeNavigation.getByRole("button", { name: label, exact: true }).click();
    const route = page.locator(`section[data-route-id="${id}"]`);
    await route.waitFor();
    assert.equal(await route.getAttribute("data-route-status"), "partial");
    assert.equal(await route.getByText("Use Account > Sign in to open your private Papayai data.", { exact: true }).isVisible(), true,
      `signed-out users must not see ${label} content`);
  }
  await routeNavigation.getByRole("button", { name: "Overview", exact: true }).click();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Jobs" }).click();
  const signedOutJobs = page.getByRole("region", { name: "Jobs workspace" });
  assert.equal(await signedOutJobs.getByText("Use Account > Sign in to open your private Papayai data.").isVisible(), true);
  assert.equal(await signedOutJobs.locator("[data-job-row]").count(), 0,
    "signed-out users must not see any job records");
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Clients" }).click();
  const signedOutClients = page.getByRole("region", { name: "Clients workspace" });
  assert.equal(await signedOutClients.getByText("Use Account > Sign in to open your private Papayai data.").isVisible(), true);
  const signedOutSearchInput = page.getByRole("searchbox", { name: "Search Papayai" });
  await signedOutSearchInput.fill("signed-out query");
  await signedOutSearchInput.press("Enter");
  const signedOutSearchRoute = page.locator('section[data-route-id="hledani"]');
  assert.equal(await signedOutSearchRoute.getAttribute("data-route-status"), "partial");
  assert.equal(await signedOutSearchRoute.getByText("Use Account > Sign in to open your private Papayai data.").isVisible(), true,
    "the header search must never expose records before sign-in");
  assert.equal(await page.getByRole("searchbox", { name: "Search Papayai" }).inputValue(), "signed-out query");
  await routeNavigation.getByRole("button", { name: "Outreach", exact: true }).click();
  const signedOutOutreach = page.locator('section[data-route-id="outreach"]').last();
  assert.equal(await signedOutOutreach.getAttribute("data-route-status"), "partial");
  await signedOutOutreach.getByText("Sign in to Papayai before opening this workspace.").waitFor({ state: "visible" });
  assert.equal(await signedOutOutreach.getByText("Sign in to Papayai before opening this workspace.").isVisible(), true,
    "Outreach must stay locked until a Papayai session exists");
  await routeNavigation.getByRole("button", { name: "Privacy policy" }).click();
  const privacyWorkspace = page.getByRole("region", { name: "Privacy policy workspace" });
  assert.equal(await privacyWorkspace.getByRole("heading", { name: "Privacy Policy", level: 1 }).count(), 1);
  assert.equal(await privacyWorkspace.getByRole("navigation", { name: "On this page" }).getByRole("link").count(), 6);
  assert.equal(await privacyWorkspace.getByText("Use Account > Sign in to open your private Papayai data.").count(), 0,
    "the public privacy policy is available while signed out");
  await routeNavigation.getByRole("button", { name: "Sign in", exact: true }).click();
  const signInRoute = page.getByRole("region", { name: "Account and synchronization" });
  assert.equal(await signInRoute.getByRole("heading", { name: "Welcome back" }).isVisible(), true);
  assert.equal(await signInRoute.getByRole("textbox", { name: "Email address" }).isVisible(), true);
  const authEmail = signInRoute.getByRole("textbox", { name: "Email address" });
  const authPassword = signInRoute.getByLabel("Password");
  await authEmail.fill("owner@example.test");
  await authPassword.fill("fixture-password");
  await signInRoute.getByRole("button", { name: "Sign in", exact: true }).click();
  await signInRoute.getByText("Email or password is incorrect.", { exact: true }).waitFor();
  assert.equal(await authPassword.inputValue(), "", "the password field must clear after submission");
  await signInRoute.getByRole("button", { name: "Forgot password?" }).click();
  assert.equal(await signInRoute.getByRole("heading", { name: "Reset your password" }).isVisible(), true);
  assert.equal(await signInRoute.getByRole("button", { name: "Send reset instructions" }).isVisible(), true);
  assert.equal(await signInRoute.locator('input[type="password"]').count(), 0,
    "password input must be absent during recovery");
  await signInRoute.getByRole("textbox", { name: "Email address" }).fill("owner@example.test");
  await signInRoute.getByRole("button", { name: "Send reset instructions" }).click();
  await signInRoute.getByText("If this address is linked to a Papayai account, reset instructions will arrive by email.", { exact: true }).waitFor();
  assert.deepEqual(await page.evaluate(() => window.__authCalls), [
    { method: "sign-in", email: "owner@example.test", passwordReceived: true },
    { method: "recover", email: "owner@example.test" }
  ], "sign-in and recovery must call the existing Papayai auth API with the submitted email");
  await signInRoute.getByRole("button", { name: "Back to sign in" }).click();
  assert.equal(await signInRoute.getByRole("heading", { name: "Welcome back" }).isVisible(), true);
  const recoveryPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const recoveryFixture = `let recoveryRequired = true;
  let recoverySignedIn = false;
  let recoveryNotify = null;
  const subscribeToAccount = window.Etalon.ucet.priRelaci;
  window.__passwordChangeCalls = [];
  window.Etalon.ucet = {
    ...window.Etalon.ucet,
    mam: () => recoverySignedIn,
    kdo: () => recoverySignedIn
      ? ({ mail: "recovery@example.test", uid: "vision-recovery", kdy: "" })
      : ({ mail: "", uid: "", kdy: "" }),
    zOdkazu: () => ({ heslo: recoveryRequired, veta: "" }),
    priRelaci: callback => {
      const unsubscribe = subscribeToAccount(callback);
      recoveryNotify = callback;
      return () => {
        if (recoveryNotify === callback) recoveryNotify = null;
        unsubscribe();
      };
    },
    zmenHeslo: password => {
      window.__passwordChangeCalls.push({ receivedExpectedPassword: password === "fixture-new-password" });
      return new Promise(resolve => {
        window.__completePasswordUpdate = () => {
          recoveryRequired = false;
          recoverySignedIn = true;
          recoveryNotify?.();
          resolve("updated");
        };
      });
    }
  };`;
  const recoveryHtml = html.slice(0, authCoreEnd + 9) + `<script>${recoveryFixture}</script>` + html.slice(authCoreEnd + 9);
  await recoveryPage.setContent(recoveryHtml);
  await recoveryPage.locator('[data-ui="vision-ready"]').waitFor();
  const recoveryNavigation = recoveryPage.getByRole("navigation", { name: "Main navigation" });
  await recoveryNavigation.getByRole("button", { name: "Sign in", exact: true }).click();
  const recoveryWorkspace = recoveryPage.getByRole("region", { name: "Account and synchronization" });
  await recoveryWorkspace.getByRole("heading", { name: "Choose a new password" }).waitFor();
  const newPassword = recoveryWorkspace.getByRole("textbox", { name: "New password" });
  assert.equal(await newPassword.getAttribute("autocomplete"), "new-password");
  assert.equal(await newPassword.getAttribute("minlength"), "8");
  await newPassword.fill("fixture-new-password");
  await recoveryWorkspace.getByRole("button", { name: "Update password", exact: true }).click();
  await recoveryPage.waitForFunction(() => window.__passwordChangeCalls.length === 1);
  assert.deepEqual(await recoveryPage.evaluate(() => window.__passwordChangeCalls), [
    { receivedExpectedPassword: true }
  ], "password reset must call the existing password owner without exposing the submitted secret");
  assert.equal(await newPassword.inputValue(), "", "the reset password field must clear before the asynchronous update finishes");
  await recoveryPage.evaluate(() => window.__completePasswordUpdate());
  await recoveryPage.waitForFunction(() => window.PapayaiRuntime.cti().ucet.prihlasen, null, { timeout: 5000 });
  assert.equal(await recoveryPage.evaluate(() => window.PapayaiRuntime.cti().ucet.uzivatel.uid), "vision-recovery",
    "a successful password update must use the reset session as the signed-in account");

  const expiredRecoveryFixture = `window.Etalon.ucet = {
    ...window.Etalon.ucet,
    mam: () => false,
    kdo: () => ({ mail: "", uid: "", kdy: "" }),
    zOdkazu: () => ({ heslo: false, veta: "The reset link has expired or is incomplete. Request a new one." })
  };`;
  const expiredRecoveryHtml = html.slice(0, authCoreEnd + 9) +
    `<script>${expiredRecoveryFixture}</script>` + html.slice(authCoreEnd + 9);
  await recoveryPage.setContent(expiredRecoveryHtml);
  await recoveryPage.locator('[data-ui="vision-ready"]').waitFor();
  const expiredRecoveryNavigation = recoveryPage.getByRole("navigation", { name: "Main navigation" });
  await expiredRecoveryNavigation.getByRole("button", { name: "Sign in", exact: true }).click();
  const expiredRecoveryWorkspace = recoveryPage.getByRole("region", { name: "Account and synchronization" });
  await expiredRecoveryWorkspace.getByRole("heading", { name: "Reset your password" }).waitFor();
  await expiredRecoveryWorkspace.getByRole("status").getByText(
    "This reset link has expired or is incomplete. Request a new one.", { exact: true }
  ).waitFor();
  assert.equal(await expiredRecoveryWorkspace.locator('input[type="password"]').count(), 0,
    "an expired reset token must never expose the new-password form");
  assert.equal(await expiredRecoveryWorkspace.getByRole("textbox", { name: "Email address" }).isVisible(), true,
    "an expired reset link must offer the non-enumerating recovery request");
  await recoveryPage.close();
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
  await mobileNavigation.waitFor({ state: "hidden", timeout: 1000 });
  assert.equal(await page.getByRole("heading", { name: "Cash" }).count(), 1);
  const cashWorkspace = page.getByRole("region", { name: "Cash workspace" });
  assert.equal(await cashWorkspace.getAttribute("data-route-id"), "kasa");
  assert.equal(await cashWorkspace.getAttribute("data-route-status"), "partial");
  assert.equal(await cashWorkspace.getByText("Use Account > Sign in to open your private Papayai data.").isVisible(), true);
  assert.equal(await cashWorkspace.locator("[data-cash-value]").count(), 0,
    "signed-out users must not see any cash values");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Runway" }).click();
  const signedOutRunway = page.getByRole("region", { name: "Runway workspace" });
  assert.equal(await signedOutRunway.getByText("Use Account > Sign in to open your private Papayai data.").isVisible(), true);
  assert.equal(await signedOutRunway.locator("[data-runway-value]").count(), 0,
    "signed-out users must not see any runway values");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Calendar" }).click();
  const signedOutCalendar = page.getByRole("region", { name: "Calendar workspace" });
  assert.equal(await signedOutCalendar.getByText("Use Account > Sign in to open your private Papayai data.").isVisible(), true);
  assert.equal(await signedOutCalendar.getByRole("region", { name: "Calendar schedule" }).count(), 0,
    "signed-out users must not see private calendar entries");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "SEO", exact: true }).click();
  const signedOutSeo = page.locator('section[data-route-id="seo"]').first();
  assert.equal(await signedOutSeo.getAttribute("data-route-status"), "partial");
  const signedOutSeoNotice = signedOutSeo.getByText("Sign in to Papayai before opening this workspace.", { exact: true });
  await signedOutSeoNotice.waitFor({ state: "visible" });
  assert.equal(await signedOutSeoNotice.isVisible(), true,
    "signed-out SEO must use the GrowthWorkspace access message");
  assert.equal(await signedOutSeo.getByRole("tablist", { name: "SEO workspace" }).count(), 0,
    "signed-out users must not see private SEO controls");
  assert.equal(await signedOutSeo.getByText("Keyword register").count(), 0,
    "signed-out users must not see private SEO records");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);

  await page.setViewportSize({ width: 768, height: 1024 });
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("button", { name: "Clients" }).click();
  assert.equal(await page.getByRole("heading", { name: "Clients" }).count(), 1);
  assert.deepEqual(pageErrors, []);
  pageErrors.length = 0;

  const fixtureScript = `window.Etalon.ucet = {
    ...window.Etalon.ucet,
    mam: () => true,
    kdo: () => ({ mail: "fixture@example.test", uid: "vision-fixture" }),
    adresa: () => "https://papayai-fixture.invalid",
    token: () => "fixture-token",
    klic: () => "fixture-key",
    priRelaci: () => () => {},
    obnov: () => Promise.resolve("ticho")
  };
  /* Přístroj je spuštěný: bez toho plášť otevře První spuštění
     (preview/app.js:3350) a všechny obrazovky měřené níž by začínaly
     jinde. Čerstvý přístroj měří zvláštní stránka na konci testu, která
     tenhle řádek obrací na false. */
  window.Etalon.data.nastav("uvidel", true);
  window.__growthFetchCalls = [];
  window.__growthAccessStatus = 200;
  window.__growthAccessPending = false;
  window.__releaseGrowthAccess = null;
  window.__growthTableStatus = {};
  window.__growthAccountReadPending = false;
  window.__releaseGrowthAccountRead = null;
  const today = new Date().toISOString().slice(0, 10);
  const rows = {
    li_actions: [{ id: "action_id", job_id: "job_id", kind: "invite", day: today, dry_run: false, account: "account_id", created_at: new Date().toISOString() }],
    li_settings: [
      { key: "daily_invite_limit", value: 0 },
      { key: "daily_message_limit", value: 0 },
      { key: "autopilot_hunt", value: true },
      { key: "autopilot_invite", value: true },
      { key: "autopilot_message", value: false },
      { key: "autopilot_stop", value: false },
      { key: "hunt_account", value: "account_id" },
      { key: "hunt_config", value: { mode: "services", intervalHours: 0, serviceIds: ["weby"], regions: ["region"], inzeraty: false } }
    ],
    li_jobs: [
      { id: "job_pending", account: "account_id", kind: "invite", status: "pending", created_at: new Date().toISOString() },
      { id: "job_uncertain", account: "account_id", kind: "message", status: "failed", created_at: new Date().toISOString(), dispatch_started_at: new Date().toISOString(), dispatch_outcome: "uncertain" },
      { id: "job_without_audit", account: "account_id", kind: "invite", status: "done", created_at: new Date().toISOString(), dispatch_outcome: "done" }
    ],
    li_accounts: [{
      id: "account_id", label: "label", active: true, autopilot: true,
      worker_seen_at: new Date(Date.now() - 11 * 60 * 1000).toISOString(), worker_status: "checkpoint"
    }],
    li_hunt_state: [{
      account: "account_id", hunt_enabled: true, hunt_decided: true, status: "running",
      lease_expires_at: new Date(Date.now() - 60 * 1000).toISOString(),
      last_started_at: new Date().toISOString(), last_finished_at: "", last_success_at: new Date().toISOString(), requested_at: ""
    }]
  };
  window.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === "string" ? input : input.url, window.location.href);
    window.__growthFetchCalls.push({ url: url.href, method: init.method || "GET" });
    if (url.pathname === "/rest/v1/rpc/je_nas" && init.method === "POST") {
      if (window.__growthAccessPending) {
        return new Promise(resolve => {
          window.__releaseGrowthAccess = status => resolve(
            new Response("true", { status, headers: { "Content-Type": "application/json" } })
          );
        });
      }
      return new Response("true", {
        status: window.__growthAccessStatus,
        headers: { "Content-Type": "application/json" },
      });
    }
    const table = url.pathname.split("/").at(-1);
    if ((init.method || "GET") === "GET" && table === "li_accounts" && window.__growthAccountReadPending) {
      return new Promise(resolve => {
        window.__releaseGrowthAccountRead = status => resolve(
          new Response(JSON.stringify(rows[table]), {
            status,
            headers: { "Content-Type": "application/json" },
          })
        );
      });
    }
    if ((init.method || "GET") === "GET" && Object.prototype.hasOwnProperty.call(rows, table)) {
      const status = window.__growthTableStatus[table] || 200;
      return new Response(JSON.stringify(rows[table]), {
        status,
        headers: { "Content-Type": "application/json" },
      });
    }
    throw new Error("Unexpected fixture request: " + url.href);
  };`;
  const coreEnd = html.indexOf("</script>");
  assert.notEqual(coreEnd, -1, "built HTML must have an inline core script before the Vision UI bundle");
  const fixtureHtml = html.slice(0, coreEnd + 9) + `<script>${fixtureScript}</script>` + html.slice(coreEnd + 9);
  const signedInPage = page;
  const signedInErrors = [];
  signedInPage.on("pageerror", error => signedInErrors.push(error.message));
  await signedInPage.setContent(fixtureHtml);
  await signedInPage.locator('[data-ui="vision-ready"]').waitFor().catch(error => {
    throw new Error(`${error.message}; browser errors: ${signedInErrors.join(" | ")}`);
  });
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
  await signedInPage.evaluate(() => {
    const D = window.Etalon.data;
    D.zmen(db => {
      db.li_companies.push(
        { id: "vision-growth-included-company", name: "name", segment: "segment", job_title: "job_title", excluded: false, excluded_why: "" },
        { id: "vision-growth-excluded-company", name: "name", segment: "segment", job_title: "job_title", excluded: true, excluded_why: "excluded_why" }
      );
      db.li_leads.push(
        { id: "vision-growth-replied", company_id: "vision-growth-included-company", full_name: "full_name", title: "title", stage: "REPLIED", linkedin_url: "https://www.linkedin.com/in/linkedin_url", created_at: D.den(D.dnes()), reply_needs_review: true, opener_status: "sent" },
        { id: "vision-growth-excluded", company_id: "vision-growth-excluded-company", full_name: "full_name", title: "title", stage: "NEW", linkedin_url: "https://www.linkedin.com/in/linkedin_url", created_at: D.den(D.dnes()), reply_needs_review: false, opener_status: "draft" }
      );
    });
  });
  const signedInNavigation = signedInPage.getByRole("navigation", { name: "Main navigation" });

  await signedInPage.getByRole("button", { name: "Open navigation" }).click();
  await signedInNavigation.getByRole("button", { name: "SEO", exact: true }).click();
  const seoRoute = signedInPage.locator('section[data-route-id="seo"]').last();
  assert.equal(await seoRoute.getAttribute("data-route-status"), "partial");
  const seoWorkspace = signedInPage.locator('[data-growth-workspace="seo"]');
  const performanceTab = seoWorkspace.getByRole("tab", { name: "Performance", exact: true });
  await performanceTab.waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
  assert.equal(await performanceTab.count(), 1,
    `SEO must load after verified access; ${await seoRoute.innerText()}; page errors: ${signedInErrors.join(" | ")}`);
  for (const [tab, heading] of [
    ["Performance", "Search Console evidence"],
    ["Client audits", "Client audit feed"],
    ["Keywords", "Keyword register"],
    ["Content", "Content queue"],
    ["Backlinks", "Backlink register"],
    ["AI visibility", "AI visibility observations"]
  ]) {
    await seoWorkspace.getByRole("tab", { name: tab, exact: true }).click();
    const paneHeading = seoWorkspace.getByRole("heading", { name: heading, level: 2 });
    await paneHeading.waitFor({ state: "visible" });
    assert.equal(await paneHeading.isVisible(), true,
      `${tab} must render its visible workspace pane`);
  }
  await seoWorkspace.getByRole("tab", { name: "Keywords", exact: true }).click();
  await seoWorkspace.getByRole("heading", { name: "Keyword register" }).waitFor({ state: "visible", timeout: 5000 });
  const keywordField = seoWorkspace.getByRole("textbox", { name: "Keyword" });
  await keywordField.waitFor({ state: "visible", timeout: 5000 });
  await keywordField.fill("vision fixture keyword");
  await seoWorkspace.getByRole("spinbutton", { name: "Observed position" }).fill("12");
  await seoWorkspace.getByRole("spinbutton", { name: "Target position" }).fill("5");
  await seoWorkspace.getByRole("button", { name: "Save keyword", exact: true }).click();
  await seoWorkspace.getByText("vision fixture keyword", { exact: true }).waitFor({ state: "visible", timeout: 5000 });
  assert.equal(await signedInPage.evaluate(() => window.Etalon.data.db.seoData?.slova?.some(row =>
    row.slovo === "vision fixture keyword" && row.pozice === 12 && row.cil === 5)), true,
    "SEO keyword entry must update the canonical owner and its rendered register");
  

  const outreachNavigationButton = signedInNavigation.getByRole("button", { name: "Outreach", exact: true });
  if (!(await outreachNavigationButton.isVisible())) {
    await signedInPage.getByRole("button", { name: "Open navigation" }).click();
  }
  await outreachNavigationButton.click();
  const outreachWorkspace = signedInPage.locator('[data-growth-workspace="outreach"]');
  const outreachDraft = outreachWorkspace.getByRole("textbox", { name: "Outreach draft" });
  await outreachDraft.waitFor({ state: "visible" });
  assert.equal(await outreachWorkspace.getByRole("button", { name: /send/i }).count(), 0,
    "Outreach must not expose a send control");
  await outreachDraft.fill("draft edit");
  await signedInPage.evaluate(() => {
    window.__clipboardWrites = [];
    window.__clipboardShouldFail = false;
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async value => {
          window.__clipboardWrites.push(value);
          if (window.__clipboardShouldFail) throw new Error("clipboard denied");
        }
      }
    });
  });
  await outreachWorkspace.getByRole("button", { name: "Copy draft", exact: true }).click();
  await outreachWorkspace.getByRole("status").getByText("Draft copied. You send it.", { exact: true }).waitFor({ timeout: 5000 });
  assert.deepEqual(await signedInPage.evaluate(() => window.__clipboardWrites), ["draft edit"]);
  await signedInPage.evaluate(() => { window.__clipboardShouldFail = true; });
  await outreachWorkspace.getByRole("button", { name: "Copy draft", exact: true }).click();
  await outreachWorkspace.getByRole("status").getByText("Copy is unavailable here. Select the draft and copy it manually. Nothing was sent.", { exact: true }).waitFor({ timeout: 5000 });
  assert.deepEqual(await signedInPage.evaluate(() => window.__clipboardWrites), ["draft edit", "draft edit"],
    "clipboard failure keeps the exact draft available for manual copying");
  await signedInPage.setViewportSize({ width: 390, height: 844 });
  assert.equal(await signedInPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true,
    "Outreach must not force page-level horizontal scrolling on a phone");
  await signedInPage.setViewportSize({ width: 402, height: 844 });
  assert.equal(await signedInPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true,
    "Outreach must not force page-level horizontal scrolling at 402px");
  await signedInPage.setViewportSize({ width: 1440, height: 900 });
  const approachContrast = await outreachWorkspace.getByRole("button", { name: "Short", exact: true }).evaluate(button => {
    const channel = value => value.match(/[\d.]+/g).slice(0, 3).map(Number).map(value => value / 255)
      .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
      .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
    const text = channel(getComputedStyle(button).color);
    const background = channel(getComputedStyle(button).backgroundColor);
    return (Math.max(text, background) + 0.05) / (Math.min(text, background) + 0.05);
  });
  assert.ok(approachContrast >= 4.5, "selected Outreach approaches must retain readable text contrast");
  await signedInPage.evaluate(() => { window.__growthAccessPending = true; });
  await signedInNavigation.getByRole("button", { name: "Leads", exact: true }).click();
  const leadsRoute = signedInPage.locator('[data-route-id="automation-leads"]');
  await leadsRoute.getByText("Checking access and loading records...", { exact: true }).waitFor({ state: "visible" });
  assert.equal(await leadsRoute.getByText("No leads in this source", { exact: true }).count(), 0,
    "a pending source read must not be presented as an empty lead set");
  await signedInPage.evaluate(() => {
    window.__growthAccessPending = false;
    window.__releaseGrowthAccess(500);
    window.__releaseGrowthAccess = null;
  });
  await leadsRoute.getByRole("alert")
    .getByText("Could not verify workspace access (HTTP 500).", { exact: true })
    .waitFor({ state: "visible" });
  assert.equal(await leadsRoute.getByText("Unavailable", { exact: true }).isVisible(), true,
    "a failed access check must be visibly unavailable");
  assert.equal(await leadsRoute.getByText("No leads in this source", { exact: true }).count(), 0,
    "a failed source read must not be presented as an empty lead set");
  await leadsRoute.getByRole("button", { name: "Retry read", exact: true }).click();
  const leadsWorkspace = signedInPage.locator('[data-growth-workspace="leads"]');
  await leadsWorkspace.locator("tbody tr").first().waitFor({ state: "visible" });
  assert.equal(await leadsWorkspace.locator("tbody tr").count(), 2, "Retry must recover and show sourced records");
  assert.equal(await leadsRoute.getByText("Connected, read only", { exact: true }).isVisible(), true,
    "successful source reads must disclose their read-only connection");
  await leadsWorkspace.getByRole("button", { name: "Show excluded only", exact: true }).click();
  assert.equal(await leadsWorkspace.locator("tbody tr").count(), 1, "the exclusion filter must show only excluded companies");
  assert.equal(await leadsWorkspace.getByText("excluded_why", { exact: true }).isVisible(), true,
    "the exclusion reason must remain visible in the filtered record");
  await signedInPage.setViewportSize({ width: 390, height: 844 });
  assert.equal(await signedInPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true,
    "Leads must not force page-level horizontal scrolling on a phone");
  await signedInPage.setViewportSize({ width: 402, height: 844 });
  assert.equal(await signedInPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true,
    "Leads must not force page-level horizontal scrolling at 402px");
  await signedInPage.setViewportSize({ width: 1440, height: 900 });
  await signedInNavigation.getByRole("button", { name: "Replies", exact: true }).click();
  const repliesWorkspace = signedInPage.locator('[data-growth-workspace="replies"]');
  await repliesWorkspace.getByText("Reply text is not provided by this integration.").waitFor({ state: "visible" });
  await repliesWorkspace.locator('button[aria-pressed="true"]').waitFor({ state: "visible" });
  assert.equal(await repliesWorkspace.locator('button[aria-pressed="true"]').count(), 1,
    "the reply queue must show the sourced review row");
  assert.equal(await repliesWorkspace.getByText("reply_body", { exact: true }).count(), 0,
    "reply bodies absent from the integration must never be fabricated");
  assert.equal(await repliesWorkspace.getByRole("link", { name: "Open LinkedIn thread" }).getAttribute("rel"),
    "noopener noreferrer", "external reply links must be isolated from the Papayai window");
  await signedInPage.setViewportSize({ width: 390, height: 844 });
  assert.equal(await signedInPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true,
    "Replies must not force page-level horizontal scrolling on a phone");
  await signedInPage.setViewportSize({ width: 402, height: 844 });
  assert.equal(await signedInPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true,
    "Replies must not force page-level horizontal scrolling at 402px");
  await signedInPage.setViewportSize({ width: 1440, height: 900 });
  await signedInPage.waitForFunction(() => window.PapayaiRuntime.cti().clients?.rows.length === 3);
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Clients" }).click();
  const clientsWorkspaceLocator = signedInPage.locator('section[aria-label="Clients workspace"]');
  assert.equal(await clientsWorkspaceLocator.count(), 1,
    `Clients workspace missing; page errors: ${pageErrors.join("; ")}; text: ${(await signedInPage.locator("body").innerText()).slice(-1200)}`);
  const clientsWorkspace = signedInPage.getByRole("region", { name: "Clients workspace" });
  const clientDirectory = clientsWorkspace.locator('section[aria-labelledby="client-directory-title"]');
  assert.equal(await clientDirectory.count(), 1, `Client directory missing; page errors: ${pageErrors.join("; ")}`);
  const clientSurface = await clientDirectory.evaluate(section => {
    const style = getComputedStyle(section);
    return {
      radius: style.borderRadius,
      shadow: style.boxShadow,
      image: style.backgroundImage,
      padding: style.padding,
      background: style.backgroundColor
    };
  });
  assert.equal(clientSurface.radius, "20px", "Clients uses the pinned Vision Card radius");
  assert.notEqual(clientSurface.shadow, "none", "Clients uses the pinned Vision Card shadow");
  assert.match(clientSurface.image, /^linear-gradient\(/, "Clients uses the pinned Vision Card gradient");
  assert.equal(clientSurface.padding, "22px", "Clients uses the pinned Vision Card padding");
  assert.equal(clientSurface.background, "rgb(3, 12, 29)", "Clients Card preserves the pinned dark underlay");
  assert.equal(await clientDirectory.locator("h2").evaluate(element => getComputedStyle(element).color), "rgb(255, 255, 255)",
    "Client directory heading uses the pinned white type");
  const clientRows = clientsWorkspace.locator("[data-client-row]");
  assert.equal(await clientRows.count(), 3, "the directory must show existing CRM records only");
  const clientColumnEdges = await clientDirectory.locator("table").evaluate(table => ({
    head: Array.from(table.tHead.rows[0].cells, cell => Math.round(cell.getBoundingClientRect().left)),
    row: Array.from(table.tBodies[0].rows[0].cells, cell => Math.round(cell.getBoundingClientRect().left))
  }));
  assert.deepEqual(clientColumnEdges.head, clientColumnEdges.row, "Client headers must align with records");
  const firstClientCell = clientRows.first().locator("td").first();
  assert.equal(await firstClientCell.evaluate(cell => getComputedStyle(cell).backgroundColor), "rgba(0, 0, 0, 0)",
    "Client rows use the pinned transparent VuiBox table cells");
  assert.equal(await firstClientCell.locator(".MuiTypography-root").first().evaluate(element => getComputedStyle(element).color),
    "rgb(255, 255, 255)", "Client row labels remain legible on the Vision Card");
  const clientContactText = clientRows.first().locator("td").nth(1).locator(".MuiTypography-root");
  assert.equal(await clientContactText.evaluate(element => getComputedStyle(element).color), "rgb(203, 213, 225)",
    "Client records use the Vision on-dark text token inside the Card");
  const clientSearch = clientsWorkspace.getByRole("searchbox", { name: "Search clients" });
  const clientSearchStyle = await clientSearch.evaluate(input => ({
    color: getComputedStyle(input).color,
    background: getComputedStyle(input.closest(".MuiInputBase-root")).backgroundColor,
    placeholder: getComputedStyle(input, "::placeholder").color
  }));
  assert.deepEqual(clientSearchStyle, {
    color: "rgb(15, 21, 53)",
    background: "rgb(255, 255, 255)",
    placeholder: "rgb(15, 21, 53)"
  }, `Client search must remain legible on the Vision Card: ${JSON.stringify(clientSearchStyle)}`);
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
  await clientsWorkspace.getByRole("button", { name: "Open New Vision client client profile" }).click();
  const emptyClientDetail = signedInPage.getByRole("region", { name: "Client detail" });
  const emptyCommitments = emptyClientDetail.getByRole("region", { name: "Open commitments" });
  for (const label of ["Unpaid invoices", "Overdue invoices", "Owed (CZK)", "Open promises", "Proposals out", "Proposal value (CZK)"]) {
    assert.equal(await emptyCommitments.getByRole("group", { name: label }).getByText("0", { exact: true }).isVisible(), true,
      `${label} must show zero when no linked records exist`);
  }
  await emptyClientDetail.getByRole("button", { name: "Back to clients" }).click();
  await clientsWorkspace.waitFor({ state: "visible" });
  await clientSearch.fill("");
  await clientStatusFilters.getByRole("button", { name: "All clients" }).click();
  const directoryRowCountBeforeDetail = await clientRows.count();
  await signedInPage.evaluate(() => window.Etalon.data.zmen(db => {
    const D = window.Etalon.data;
    const today = D.dnes();
    const yesterday = D.den(new Date(today.getTime() - D.DEN));
    const tomorrow = D.den(new Date(today.getTime() + D.DEN));
    db.zakazky.push(
      {
        id: "vision-orchard-related-job",
        cislo: "OS-01",
        klient: "vision-directory-orchard",
        nazev: "Orchard brand refresh",
        faze: 2,
        cena: 9000,
        termin: "",
        kdo: D.ja()
      },
    );
    db.platby.push(
      { id: "vision-orchard-overdue", zakazka: "vision-orchard-related-job", vystaveno: yesterday, splatnost: yesterday, castka: 1200 },
      { id: "vision-orchard-open", zakazka: "vision-orchard-related-job", vystaveno: today, splatnost: tomorrow, castka: 800 },
      { id: "vision-orchard-paid", zakazka: "vision-orchard-related-job", vystaveno: yesterday, splatnost: yesterday, zaplaceno: today, castka: 5000 },
      { id: "vision-orchard-draft", zakazka: "vision-orchard-related-job", splatnost: yesterday, castka: 700 },
    );
    db.sliby.push(
      { id: "vision-orchard-open-promise", komu: "vision-directory-orchard", splneno: false },
      { id: "vision-orchard-done-promise", komu: "vision-directory-orchard", splneno: true },
      { id: "vision-other-promise", komu: "vision-directory-lead", splneno: false }
    );
    db.nabidky.push(
      { id: "vision-orchard-sent", klient: "vision-directory-orchard", stav: "odeslaná", cena: 3000 },
      { id: "vision-orchard-accepted", klient: "vision-directory-orchard", stav: "přijatá", cena: 9000 }
    );
    return true;
  }));
  const openOrchard = clientsWorkspace.getByRole("button", { name: "Open Orchard Studio client profile" });
  assert.equal(await openOrchard.count(), 1, "a client row must open its detail without losing the owner id");
  await openOrchard.click();
  const orchardDetail = signedInPage.getByRole("region", { name: "Client detail" });
  const orchardHeading = orchardDetail.getByRole("heading", { name: "Orchard Studio" });
  assert.equal(await orchardHeading.evaluate(heading => heading === document.activeElement), true,
    "opening a client must move keyboard focus to its detail heading");
  assert.equal(await orchardDetail.getAttribute("data-client-detail-id"), "vision-directory-orchard");
  const openCommitments = orchardDetail.getByRole("region", { name: "Open commitments" });
  for (const [label, value] of [
    ["Unpaid invoices", "2"],
    ["Overdue invoices", "1"],
    ["Owed (CZK)", "2,000"],
    ["Open promises", "1"],
    ["Proposals out", "1"],
    ["Proposal value (CZK)", "3,000"]
  ]) {
    assert.equal(await openCommitments.getByRole("group", { name: label }).getByText(value, { exact: true }).isVisible(), true,
      `${label} must use only the selected client's canonical records`);
  }
  await signedInPage.evaluate(() => window.Etalon.data.zmen(db => {
    db.platby = db.platby.filter(payment => !payment?.id?.startsWith("vision-orchard-"));
    db.sliby = db.sliby.filter(promise => !promise?.id?.startsWith("vision-orchard-"));
    db.nabidky = db.nabidky.filter(proposal => !proposal?.id?.startsWith("vision-orchard-"));
    return true;
  }));
  await signedInPage.evaluate(() => window.Etalon.data.zmen(db => {
    const client = db.klienti.find(item => item.id === "vision-directory-orchard");
    client.sla = "Weekly";
    client.hodnoceni = 2;
    return true;
  }));
  const agreementForm = orchardDetail.locator('form[aria-label="Edit client agreement"]');
  await agreementForm.getByLabel("Service level").fill("Response within two business days");
  await agreementForm.getByRole("combobox", { name: "Client rating" }).selectOption("4");
  await agreementForm.getByRole("button", { name: "Save agreement", exact: true }).click();
  await signedInPage.waitForFunction(() => {
    const client = window.Etalon.data.db.klienti.find(item => item.id === "vision-directory-orchard");
    return client?.sla === "Response within two business days" && client.hodnoceni === 4;
  });
  assert.deepEqual(await signedInPage.evaluate(() => {
    const client = window.Etalon.data.db.klienti.find(item => item.id === "vision-directory-orchard");
    return { sla: client.sla, rating: client.hodnoceni, tags: client.stitky, status: client.stav };
  }), {
    sla: "Response within two business days",
    rating: 4,
    tags: ["Branding"],
    status: "klient"
  }, "saving Client agreement terms must preserve unrelated client data");
  const orchardPeople = orchardDetail.getByRole("region", { name: "People", exact: true });
  await signedInPage.evaluate(() => window.Etalon.data.zmen(db => {
    db.kontakty = (db.kontakty || []).filter(person => person.klient !== "vision-directory-orchard");
  }));
  assert.deepEqual(await signedInPage.evaluate(() => window.PapayaiRuntime.ctiKlienta("vision-directory-orchard").people), [],
    "the Client detail projection must reflect the canonical empty People list");
  await orchardPeople.getByText("No contact persons saved.", { exact: true }).waitFor();
  const contactForm = orchardPeople.locator('form[aria-label="Add contact person"]');
  await contactForm.getByRole("textbox", { name: "Name", exact: true }).fill("Lee Partner");
  await contactForm.getByRole("textbox", { name: "Role", exact: true }).fill("Finance");
  await contactForm.getByRole("textbox", { name: "Email", exact: true }).fill("lee@orchard.test");
  await contactForm.getByRole("textbox", { name: "Phone", exact: true }).fill("+420 444");
  await contactForm.getByRole("button", { name: "Add contact", exact: true }).click();
  await signedInPage.waitForFunction(() => window.Etalon.data.db.kontakty.some(person =>
    person.klient === "vision-directory-orchard" && person.jmeno === "Lee Partner"));
  const createdContact = await signedInPage.evaluate(() => {
    const person = window.Etalon.data.db.kontakty.find(item =>
      item.klient === "vision-directory-orchard" && item.jmeno === "Lee Partner");
    return { id: person.id, klient: person.klient, jmeno: person.jmeno, role: person.role, mail: person.mail, tel: person.tel };
  });
  assert.equal(createdContact.id.startsWith("o"), true, "contact IDs must use the canonical People prefix");
  assert.deepEqual(createdContact, {
    id: createdContact.id,
    klient: "vision-directory-orchard",
    jmeno: "Lee Partner",
    role: "Finance",
    mail: "lee@orchard.test",
    tel: "+420 444"
  });
  await orchardPeople.getByText("Lee Partner", { exact: true }).waitFor();
  const createdPersonRow = orchardPeople.locator('[data-client-person]').filter({ hasText: "Lee Partner" });
  await createdPersonRow.getByRole("button", { name: "Edit Lee Partner", exact: true }).click();
  const editContactForm = createdPersonRow.locator('form[aria-label="Edit contact person Lee Partner"]');
  await editContactForm.getByRole("textbox", { name: "Role", exact: true }).fill("Controller");
  await editContactForm.getByRole("textbox", { name: "Email", exact: true }).fill("lee.partner@orchard.test");
  await editContactForm.getByRole("textbox", { name: "Phone", exact: true }).fill("+420 555");
  await editContactForm.getByRole("button", { name: "Save contact", exact: true }).click();
  await signedInPage.waitForFunction(id => {
    const person = window.Etalon.data.db.kontakty.find(item => item.id === id);
    return person?.role === "Controller" && person.mail === "lee.partner@orchard.test" && person.tel === "+420 555";
  }, createdContact.id);
  assert.deepEqual(await signedInPage.evaluate(id => {
    const person = window.Etalon.data.db.kontakty.find(item => item.id === id);
    return { id: person.id, klient: person.klient, jmeno: person.jmeno, role: person.role, mail: person.mail, tel: person.tel };
  }, createdContact.id), {
    id: createdContact.id,
    klient: "vision-directory-orchard",
    jmeno: "Lee Partner",
    role: "Controller",
    mail: "lee.partner@orchard.test",
    tel: "+420 555"
  }, "contact edits must preserve the canonical person id and selected Client");
  await signedInPage.evaluate(() => window.Etalon.data.zmen(db => {
    db.kontakty.push(
      { id: "vision-other-person", klient: "vision-directory-lost", jmeno: "Hidden Person", role: "Director", mail: "hidden@example.test", tel: "" }
    );
  }));
  await orchardPeople.getByText("Lee Partner", { exact: true }).waitFor();
  assert.equal(await orchardPeople.getByText("Controller", { exact: true }).isVisible(), true);
  assert.equal(await orchardPeople.getByRole("link", { name: "lee.partner@orchard.test" }).getAttribute("href"), "mailto:lee.partner@orchard.test");
  assert.equal(await orchardPeople.getByText("Hidden Person", { exact: true }).count(), 0,
    "the People section must never reveal another Client's contacts");
  const addPersonForm = orchardPeople.locator('form[aria-label="Add contact person"]');
  await addPersonForm.getByRole("textbox", { name: "Name", exact: true }).fill("Morgan Remove");
  await addPersonForm.getByRole("button", { name: "Add contact", exact: true }).click();
  await orchardPeople.getByText("Morgan Remove", { exact: true }).waitFor();
  const removablePerson = orchardPeople.locator('[data-client-person]').filter({ hasText: "Morgan Remove" });
  const removePersonButton = removablePerson.getByRole("button", { name: "Remove Morgan Remove", exact: true });
  await removePersonButton.click();
  const removalDialog = signedInPage.getByRole("dialog", { name: "Remove contact Morgan Remove", exact: true });
  await removalDialog.getByRole("button", { name: "Keep contact", exact: true }).click();
  assert.equal(await signedInPage.evaluate(() => window.Etalon.data.db.kontakty.some(person =>
    person.klient === "vision-directory-orchard" && person.jmeno === "Morgan Remove")), true,
  "cancel must preserve the contact record");
  await removePersonButton.click();
  await removalDialog.getByRole("button", { name: "Remove contact", exact: true }).click();
  await signedInPage.waitForFunction(() => !window.Etalon.data.db.kontakty.some(person =>
    person.klient === "vision-directory-orchard" && person.jmeno === "Morgan Remove"));
  assert.equal(await removablePerson.count(), 0, "confirmed removal must remove only the selected contact");
  assert.equal(await signedInPage.evaluate(() => window.Etalon.data.db.kontakty.some(person =>
    person.id === "vision-other-person" && person.klient === "vision-directory-lost")), true,
  "removing an Orchard contact must preserve the other Client's contact");
  const orchardJobs = orchardDetail.getByRole("region", { name: "Related jobs", exact: true });
  const orchardJob = orchardJobs.locator('[data-client-job="vision-orchard-related-job"]');
  await orchardJob.getByText("OS-01 Orchard brand refresh", { exact: true }).waitFor();
  assert.equal(await orchardJob.getByText("OS-01 Orchard brand refresh", { exact: true }).isVisible(), true,
    "Client detail must show jobs linked by the canonical client id");
  await orchardJob.getByRole("button", { name: "Open job OS-01 Orchard brand refresh" }).click();
  const openedOrchardJob = signedInPage.getByRole("textbox", { name: "Job name" });
  await openedOrchardJob.waitFor();
  assert.equal(await openedOrchardJob.inputValue(), "Orchard brand refresh",
    "opening a related Client job must show its existing Job detail");
  await signedInNavigation.getByRole("button", { name: "Clients", exact: true }).click();
  await clientsWorkspace.waitFor({ state: "visible" });
  await signedInPage.evaluate(() => window.Etalon.data.zmen(db => {
    db.zakazky = db.zakazky.filter(job => job.id !== "vision-orchard-related-job");
    return true;
  }));
  await openOrchard.click();
  assert.equal(await orchardDetail.getByRole("heading", { name: "Orchard Studio" }).count(), 1);
  assert.equal(await orchardDetail.getByText("hello@orchard.test").isVisible(), true);
  assert.equal(await orchardDetail.getByRole("link", { name: "Email billing@orchard.test" }).getAttribute("href"), "mailto:billing@orchard.test",
    "a valid client email must open the user's mail app");
  assert.equal(await orchardDetail.getByRole("link", { name: "Call +420 111 222" }).getAttribute("href"), "tel:+420111222",
    "a client phone number must be directly callable");
  assert.equal(await orchardDetail.getByRole("link", { name: "Visit https://orchard.example" }).getAttribute("href"), "https://orchard.example/",
    "a saved client website must remain directly reachable");
  for (const name of ["Email billing@orchard.test", "Call +420 111 222", "Visit https://orchard.example"]) {
    const contactLink = orchardDetail.getByRole("link", { name });
    assert.ok(await contactLink.evaluate(link => link.getBoundingClientRect().height >= 44),
      `${name} must keep a 44px touch target`);
  }
  const contactSection = orchardDetail.getByRole("region", { name: "Contact details", exact: true });
  const detailSurface = await contactSection.evaluate(section => {
    const style = getComputedStyle(section);
    return {
      radius: style.borderRadius,
      shadow: style.boxShadow,
      image: style.backgroundImage,
      padding: style.padding,
      background: style.backgroundColor
    };
  });
  assert.equal(detailSurface.radius, "20px", "Client profile sections use the pinned Card radius");
  assert.notEqual(detailSurface.shadow, "none", "Client profile sections use the pinned Card shadow");
  assert.match(detailSurface.image, /^linear-gradient\(/, "Client profile sections use the pinned Card gradient");
  assert.equal(detailSurface.padding, "22px", "Client profile sections use the pinned Card padding");
  assert.equal(detailSurface.background, "rgb(3, 12, 29)", "Client profile sections preserve the pinned dark underlay");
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
  const clientNewJobHeight = await orchardDetail.getByRole("button", { name: "New job for Orchard Studio" }).evaluate(button => button.getBoundingClientRect().height);
  assert.ok(clientNewJobHeight >= 44, "client-to-job action must keep a 44px touch target");
  const clientPromiseHeight = await orchardDetail.getByRole("button", { name: "Promise for Orchard Studio" }).evaluate(button => button.getBoundingClientRect().height);
  assert.ok(clientPromiseHeight >= 44, "client-to-promise action must keep a 44px touch target");
  const clientEditHeight = await orchardDetail.getByRole("button", { name: "Edit client", exact: true }).evaluate(button => button.getBoundingClientRect().height);
  assert.ok(clientEditHeight >= 44, "client profile edit must keep a 44px touch target");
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
  await openOrchard.click();
  const jobsBeforeClientAction = await signedInPage.evaluate(() => window.Etalon.data.db.zakazky.length);
  await orchardDetail.getByRole("button", { name: "New job for Orchard Studio" }).click();
  const clientJobDialog = signedInPage.getByRole("dialog", { name: "New job" });
  await clientJobDialog.waitFor();
  assert.equal(await clientJobDialog.getByRole("combobox", { name: "Client" }).innerText(), "Orchard Studio",
    "New job from a Client profile must preselect the existing client");
  assert.equal(await clientJobDialog.getByLabel("Job name").inputValue(), "",
    "starting a Client job must not invent a job title");
  assert.equal(await clientJobDialog.getByLabel("Price").inputValue(), "",
    "starting a Client job must not invent a price");
  await clientJobDialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await clientJobDialog.waitFor({ state: "hidden" });
  assert.equal(await signedInPage.evaluate(() => window.Etalon.data.db.zakazky.length), jobsBeforeClientAction,
    "canceling a Client job handoff must not create a job");
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Clients", exact: true }).click();
  await clientsWorkspace.waitFor({ state: "visible" });
  assert.equal(await clientRows.count(), directoryRowCountBeforeDetail,
    "canceling a Client job handoff must return to the unchanged directory");
  await openOrchard.click();
  const promisesBeforeClientAction = await signedInPage.evaluate(() => window.Etalon.data.db.sliby.length);
  await orchardDetail.getByRole("button", { name: "Promise for Orchard Studio" }).click();
  const clientPromiseDialog = signedInPage.getByRole("dialog", { name: "Create promise" });
  await clientPromiseDialog.waitFor();
  assert.equal(await clientPromiseDialog.getByRole("combobox", { name: "Client (optional)" }).innerText(), "Orchard Studio",
    "a promise started from a Client profile must preselect that client");
  await clientPromiseDialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await clientPromiseDialog.waitFor({ state: "hidden" });
  assert.equal(await signedInPage.evaluate(() => window.Etalon.data.db.sliby.length), promisesBeforeClientAction,
    "canceling a Client promise handoff must not create a promise");
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Clients", exact: true }).click();
  await clientsWorkspace.waitFor({ state: "visible" });
  await openOrchard.click();
  await orchardDetail.getByRole("button", { name: "Edit client" }).click();
  const clientEditDialog = signedInPage.getByRole("dialog", { name: "Edit Orchard Studio" });
  await clientEditDialog.waitFor();
  assert.equal(await clientEditDialog.getByLabel("Primary contact").inputValue(), "hello@orchard.test");
  await clientEditDialog.getByLabel("Primary contact").fill("updated@orchard.test");
  await clientEditDialog.getByLabel("Tags (comma separated)").fill("Branding, Retainer, Branding");
  await clientEditDialog.getByLabel("Website").fill("example.net");
  await clientEditDialog.getByRole("button", { name: "Save changes" }).click();
  await clientEditDialog.waitFor({ state: "hidden" });
  const editedClient = await signedInPage.evaluate(() => {
    const client = window.Etalon.data.db.klienti.find(item => item.id === "vision-directory-orchard");
    return {
      contact: client.kontakt,
      status: client.stav,
      tags: client.stitky,
      website: client.web,
      city: client.mesto
    };
  });
  assert.deepEqual(editedClient, {
    contact: "updated@orchard.test",
    status: "klient",
    tags: ["Branding", "Retainer"],
    website: "https://example.net",
    city: "Brno"
  }, "editing client contact and website must preserve unrelated profile data");
  assert.equal(await orchardDetail.getByText("updated@orchard.test", { exact: true }).isVisible(), true,
    "saved client contact must update the selected detail immediately");
  await orchardDetail.getByRole("combobox", { name: "Activity type" }).click();
  await signedInPage.getByRole("option", { name: "Call", exact: true }).click();
  await orchardDetail.getByLabel("Activity note").fill("Discussed website renewal");
  await orchardDetail.getByLabel("Next step").fill("Send updated agreement");
  await orchardDetail.getByLabel("Follow-up date").fill("2027-01-15");
  await orchardDetail.getByRole("button", { name: "Log activity", exact: true }).click();
  await signedInPage.waitForFunction(() => window.Etalon.data.db.aktivity.some(activity =>
    activity.klient === "vision-directory-orchard" && activity.text === "Discussed website renewal" &&
    activity.druh === "hovor" && activity.dalsiKrok === "Send updated agreement" &&
    activity.dalsiKdy === "2027-01-15"));
  assert.equal(await orchardDetail.getByText("Call: Discussed website renewal", { exact: true }).isVisible(), true,
    "a typed Client activity must immediately appear in the activity timeline");
  assert.equal(await orchardDetail.getByText("Next step: Send updated agreement by 2027-01-15", { exact: true }).isVisible(), true,
    "a follow-up must be visible beside its activity");
  await orchardDetail.getByRole("button", { name: "Back to clients" }).click();
  await clientsWorkspace.waitFor({ state: "visible" });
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
  assert.equal(await clientRows.count(), 36,
    "the Client job handoff must leave the route usable for directory pagination");
  await signedInPage.setViewportSize({ width: 1440, height: 900 });
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Overview", exact: true }).click();
  await signedInHome.waitFor();

  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Jobs" }).click();
  const emptyJobs = signedInPage.getByRole("region", { name: "Jobs workspace" });
  assert.equal(await emptyJobs.getByText("Nothing on the bench").isVisible(), true);
  assert.equal(await emptyJobs.locator("[data-job-row]").count(), 0,
    "an empty database must not produce placeholder job rows");
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "New job", exact: true }).click();
  const newJobRoute = signedInPage.locator('section[data-route-id="nova"]');
  await newJobRoute.waitFor();
  assert.equal(await newJobRoute.getAttribute("data-route-status"), "partial");
  const routedNewJobDialog = signedInPage.getByRole("dialog", { name: "New job" });
  await routedNewJobDialog.waitFor();
  assert.equal(await routedNewJobDialog.getByLabel("Job name").inputValue(), "");
  await routedNewJobDialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await routedNewJobDialog.waitFor({ state: "hidden" });
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Overview", exact: true }).click();
  await signedInHome.waitFor();
  assert.equal(await signedInHome.getByText("No personal GitHub snapshot is available yet.").isVisible(), true);
  assert.equal(await signedInHome.getByRole("region", { name: "My open commitments" }).isVisible(), true);
  assert.equal(await signedInHome.getByText("Team summary unavailable.").count(), 0);
  const openConnections = signedInHome.getByRole("button", { name: "Open GitHub connections", exact: true });
  assert.equal(await openConnections.count(), 1, "Home must expose the real Connections destination");
  await openConnections.click();
  assert.equal(await signedInPage.getByRole("heading", { name: "Connections" }).count(), 1);
  const connectionsRoute = signedInPage.locator('section[data-route-id="pripojeni"]');
  assert.equal(await connectionsRoute.getAttribute("data-route-status"), "partial");
  const connectionsWorkspace = signedInPage.getByRole("region", { name: "GitHub connection workspace" });
  assert.equal(await connectionsWorkspace.isVisible(), true);
  const connectionModel = await signedInPage.evaluate(() => window.PapayaiRuntime.cti().github.connection);
  assert.ok(["not-connected", "unavailable"].includes(connectionModel.state));
  assert.equal(await signedInPage.getByText("This screen is unavailable in the Vision UI build.").count(), 0);
  await signedInPage.getByRole("button", { name: "Overview", exact: true }).click();
  await signedInHome.waitFor();
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Settings", exact: true }).click();
  const settingsRoute = signedInPage.locator('section[data-route-id="nastaveni"]');
  await settingsRoute.waitFor();
  assert.equal(await settingsRoute.getAttribute("data-route-status"), "partial",
    "Settings must render its workspace, not the unavailable placeholder");
  const settingsWorkspace = signedInPage.getByRole("region", { name: "Settings workspace" });
  assert.equal(await settingsWorkspace.isVisible(), true);
  const settingsSurface = settingsWorkspace.getByRole("region", { name: "Money and burn" });
  const settingsSurfaceStyle = await settingsSurface.evaluate(element => ({
    radius: getComputedStyle(element).borderRadius,
    shadow: getComputedStyle(element).boxShadow,
    image: getComputedStyle(element).backgroundImage,
  }));
  assert.equal(settingsSurfaceStyle.radius, "20px", "Settings uses the pinned Vision Card radius");
  assert.notEqual(settingsSurfaceStyle.shadow, "none", "Settings uses the Vision Card shadow in day mode");
  assert.equal(await signedInPage.getByText("This screen is unavailable in the Vision UI build.").count(), 0);
  /* Peníze a odtok čte model z dat: zůstatek je v testovací databázi
     nula, takže obrazovka musí říct "No balance, no runway", ne nulu
     vydávanou za měření. */
  assert.equal(await settingsWorkspace.getByText("No balance, no runway.", { exact: true }).count(), 1,
    "Settings must derive the balance note from the stored balance");
  assert.equal(await settingsWorkspace.getByLabel("Account balance (CZK)", { exact: true }).count(), 1);
  assert.equal(await settingsWorkspace.getByLabel("Web, from (CZK)", { exact: true }).count(), 1,
    "the price list must keep the six owner-entered starting prices");
  assert.equal(await settingsWorkspace.getByText("Burn per month", { exact: true }).count(), 1);
  assert.equal(await settingsWorkspace.getByText("What it adds up to", { exact: true }).count(), 1);

  /* Přepínač zvuku zapisuje do dat, ne do stavu komponenty; důkaz je
     proto v data.js, ne v DOM. */
  const soundsBefore = await signedInPage.evaluate(() => window.Etalon.data.db.nastaveni.zvuk === true);
  await settingsWorkspace.getByLabel("Interface sounds", { exact: true }).click();
  await signedInPage.waitForFunction(expected => window.Etalon.data.db.nastaveni.zvuk === expected, !soundsBefore);

  /* Noční skin je volba v datech a plášť ji musí opravdu použít, jinak
     by ovladač jen zapisoval hodnotu, kterou nikdo nečte. */
  await settingsWorkspace.getByRole("radio", { name: "Night", exact: true }).click();
  await signedInPage.waitForFunction(() => window.Etalon.data.db.nastaveni.skin === "skin-noc");
  assert.equal(await signedInPage.evaluate(() => window.PapayaiRuntime.cti().nastaveni.settings.appearance.skin), "skin-noc");
  await signedInPage.waitForFunction(() => getComputedStyle(document.querySelector('[aria-labelledby="settings-money-title"]')).backgroundImage.includes("127.09deg"));
  const nightSettingsSurface = await settingsSurface.evaluate(element => getComputedStyle(element).backgroundImage);
  assert.match(nightSettingsSurface, /127\.09deg/, `Settings uses the pinned Vision Card gradient at night: ${nightSettingsSurface}`);
  await settingsWorkspace.getByRole("button", { name: "Follow system", exact: true }).click();
  await signedInPage.waitForFunction(() => window.Etalon.data.db.nastaveni.skin === "auto");

  const settingsDataLink = settingsWorkspace.getByRole("button", { name: "Open data and backup", exact: true });
  await settingsDataLink.first().click();
  const dataRoute = signedInPage.locator('section[data-route-id="data"]');
  await dataRoute.waitFor();
  assert.equal(await dataRoute.getAttribute("data-route-status"), "partial");
  const dataWorkspace = signedInPage.getByRole("region", { name: "Data and backup workspace" });
  assert.equal(await dataWorkspace.isVisible(), true);
  assert.equal(await dataWorkspace.getByRole("region", { name: "Data collections" }).isVisible(), true,
    "the detailed data route must list the loaded collections");
  assert.equal(await dataWorkspace.getByRole("table", { name: "Collections", exact: true }).count(), 1);
  assert.equal(await dataWorkspace.getByRole("button", { name: "Erase everything", exact: true }).count(), 1,
    "the destructive erase stays behind its confirmation dialog on the data route too");
  assert.equal(await dataWorkspace.getByRole("button", { name: "Save backup", exact: true }).count(), 1);
  assert.equal(await signedInPage.getByText("This screen is unavailable in the Vision UI build.").count(), 0);

  /* Kanonická karta klienta. Legacy app.js překlápělo jdi('klient') na
     'klient-plus' (preview/app.js:1035) a hledání i deník odkazovaly
     rovnou na klient-plus s id (preview/data.js:2930). Trasa proto musí
     dovést na detail konkrétního klienta, ne na adresář. */
  await signedInPage.evaluate(() => { window.location.hash = "#klient-plus:vision-directory-orchard"; });
  const plusDetail = signedInPage.getByRole("region", { name: "Client detail" });
  await plusDetail.waitFor({ timeout: 5000 });
  assert.equal(await plusDetail.getByText("Orchard Studio", { exact: true }).count() >= 1, true,
    "the canonical client card must open the named client, not the directory");
  assert.equal(await signedInPage.evaluate(() => window.location.hash), "#klient-plus:vision-directory-orchard");
  await signedInPage.evaluate(() => { window.location.hash = ""; });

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
  const newJobSurface = await proposalJobDialog.evaluate(dialog => {
    const style = getComputedStyle(dialog);
    return {
      background: style.backgroundColor,
      image: style.backgroundImage,
      foreground: style.color
    };
  });
  assert.deepEqual(newJobSurface, {
    background: "rgb(255, 255, 255)",
    image: "none",
    foreground: "rgb(15, 21, 53)"
  }, `New job must open as a clear form instead of a dark template surface: ${JSON.stringify(newJobSurface)}`);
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
    const proposal = window.Etalon.data.db.nabidky.find(item => item.id === "vision-accepted-proposal");
    return { id: job?.id, client: job?.klient, amount: job?.cena, owner: job?.kdo, linkedJobId: proposal?.zakazka };
  });
  assert.equal(typeof acceptedJob.id, "string", "accepted-proposal job must receive an id");
  assert.ok(acceptedJob.id);
  assert.equal(acceptedJob.linkedJobId, acceptedJob.id, "the proposal must retain the created job link");
  assert.deepEqual(
    { client: acceptedJob.client, amount: acceptedJob.amount, owner: acceptedJob.owner },
    { client: "vision-directory-orchard", amount: 12500, owner: "vision-fixture" },
    "job creation must preserve the accepted proposal's client, amount, and owner"
  );
  const duplicateAttempt = await signedInPage.evaluate(() => {
    const count = window.Etalon.data.db.zakazky.length;
    const result = window.PapayaiRuntime.vytvorZakazku({
      klient: "vision-directory-orchard",
      nazev: "Duplicate accepted project",
      typ: "Web",
      cena: 12500,
      odhad: 0,
      termin: "",
      dalsiKrok: "",
      kdo: "vision-fixture",
      nabidkaId: "vision-accepted-proposal"
    });
    return { result, count, after: window.Etalon.data.db.zakazky.length };
  });
  assert.deepEqual(duplicateAttempt, { result: null, count: jobsBeforeProposalHandoff + 1, after: jobsBeforeProposalHandoff + 1 },
    "a stale accepted-proposal form must not create a second job");
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Proposals", exact: true }).click();
  const linkedProposalRow = signedInPage.locator('[data-proposal-row="vision-accepted-proposal"]');
  await linkedProposalRow.getByRole("button", { name: "Open linked job from proposal accepted", exact: true }).waitFor();
  assert.equal(await linkedProposalRow.getByRole("button", { name: "Start job from proposal accepted", exact: true }).count(), 0,
    "a linked accepted proposal must not offer duplicate job conversion");
  await linkedProposalRow.getByRole("button", { name: "Open linked job from proposal accepted", exact: true }).click();
  const linkedJobDetail = signedInPage.getByRole("region", { name: "Jobs workspace" }).getByLabel("Job name");
  await linkedJobDetail.waitFor();
  assert.equal(await linkedJobDetail.inputValue(), "Accepted Orchard project",
    "the linked proposal action must open the created job detail, not a new job form");
  await signedInPage.getByRole("button", { name: "Overview", exact: true }).click();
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
      db.nastaveni = db.nastaveni || {};
      db.nastaveni.lide = [
        ...(Array.isArray(db.nastaveni.lide) ? db.nastaveni.lide : []),
        { id: "vision-other-owner", jm: "Vision teammate" }
      ];
      db.zapisy.push({
        id: "vision-fixture-note",
        text: "Vision clearable note",
        prepis: "Vision clearable note body",
        zdroj: "hlas",
        navrh: null,
        vazba: null,
        zarazeno: false,
        cas: Date.now() - 1000,
        kdo: D.ja()
      });
      db.zapisy.push({
        id: "vision-other-owner-note",
        text: "Vision other owner note",
        prepis: "Private note from another owner",
        zdroj: "sdílení",
        navrh: null,
        vazba: null,
        zarazeno: false,
        cas: Date.now(),
        kdo: "vision-other-owner"
      });
      db.github = { pocty: [0, 1, 2], od: today, celkem: 3, zdroj: "kalendar", kdy: today };
    });
  });
  await signedInPage.waitForFunction(() => document.querySelectorAll('[data-home-value]').length === 3);
  await signedInPage.evaluate(() => {
    window.__voiceRecognitionInstances = [];
    window.SpeechRecognition = class {
      constructor() {
        this.started = false;
        this.stopped = false;
        this.aborted = false;
        window.__voiceRecognitionInstances.push(this);
      }
      start() { this.started = true; }
      stop() { this.stopped = true; this.onend?.(); }
      abort() { this.aborted = true; this.onend?.(); }
    };
  });
  await signedInPage.evaluate(() => { window.location.hash = "#zapis"; });
  const captureWorkspace = signedInPage.getByRole("region", { name: "Capture workspace" });
  await captureWorkspace.waitFor({ timeout: 5000 });
  const captureRoute = signedInPage.locator('section[data-route-id="zapis"]');
  assert.equal(await captureRoute.getAttribute("data-route-status"), "partial");
  assert.equal(await captureWorkspace.getByRole("list", { name: "Recent notes" })
    .getByText("Private note from another owner", { exact: true }).count(), 0,
  "Capture must not expose a note assigned to another owner");
  const captureNote = captureWorkspace.getByRole("textbox", { name: "Write a note" });
  assert.equal(await signedInPage.evaluate(() => window.Etalon.data.db.nastaveni.mikrofon), false,
    "microphone access must start disabled");
  assert.equal(await captureWorkspace.getByText(/Your browser may process spoken audio online/).count(), 1,
    "Capture must disclose possible browser-side online speech processing");
  await captureWorkspace.getByRole("button", { name: "Enable microphone", exact: true }).click();
  await signedInPage.waitForFunction(() => window.Etalon.data.db.nastaveni.mikrofon === true);
  await captureWorkspace.getByRole("button", { name: "Start voice capture", exact: true }).click();
  const voiceOptions = await signedInPage.evaluate(() => {
    const recognition = window.__voiceRecognitionInstances[0];
    return { started: recognition.started, lang: recognition.lang, continuous: recognition.continuous, interimResults: recognition.interimResults };
  });
  assert.deepEqual(voiceOptions, { started: true, lang: "cs-CZ", continuous: true, interimResults: true });
  await signedInPage.evaluate(() => {
    const result = Object.assign([{ transcript: "Vision browser dictation draft" }], { isFinal: true });
    window.__voiceRecognitionInstances[0].onresult({ results: [result] });
  });
  await signedInPage.waitForFunction(() => document.querySelector("#capture-note")?.value === "Vision browser dictation draft", null, { timeout: 5000 });
  assert.equal(await captureNote.inputValue(), "Vision browser dictation draft");
  assert.equal(await captureWorkspace.getByRole("button", { name: "Save to Inbox", exact: true }).isDisabled(), true,
    "a live transcript cannot be saved before recognition stops");
  await captureWorkspace.getByRole("button", { name: "Stop voice capture", exact: true }).click();
  assert.equal(await captureNote.isEditable(), true);
  assert.equal(await signedInPage.evaluate(() => window.Etalon.data.db.zapisy
    .some(note => note.prepis === "Vision browser dictation draft")), false,
  "dictation must remain a draft until Save to Inbox");
  await captureNote.fill("");
  await captureWorkspace.getByRole("button", { name: "Disable microphone", exact: true }).click();
  await signedInPage.waitForFunction(() => window.Etalon.data.db.nastaveni.mikrofon === false);

  await captureNote.fill("Vision typed capture integration");
  await captureWorkspace.getByRole("button", { name: "Save to Inbox", exact: true }).click();
  await captureWorkspace.getByRole("status").filter({ hasText: "Saved to Inbox." }).waitFor({ timeout: 5000 });
  await captureWorkspace.getByRole("list", { name: "Recent notes" }).getByText("Vision typed capture integration", { exact: true }).waitFor({ timeout: 5000 });
  assert.equal(await signedInPage.evaluate(() => window.Etalon.data.db.zapisy.filter(note => note.prepis === "Vision typed capture integration").length), 1,
    "Vision Capture must use the canonical Papayai note owner");
  const inboxIds = await signedInPage.evaluate(() => {
    const D = window.Etalon.data;
    D.nastavFiltr("hromadka", "ja");
    return {
      capture: D.db.zapisy.find(note => note.prepis === "Vision typed capture integration")?.id,
      suggestion: D.novyZapis("Vision note for Fixture job", "psaní"),
      bulk: D.novyZapis("Vision bulk Inbox note", "psaní")
    };
  });
  assert.ok(inboxIds.capture && inboxIds.suggestion && inboxIds.bulk);
  await captureWorkspace.getByRole("button", { name: "Open Inbox", exact: true }).click();
  const inboxRoute = signedInPage.locator('section[data-route-id="hromadka"]');
  const inboxWorkspace = signedInPage.getByRole("region", { name: "Inbox workspace" });
  await inboxWorkspace.waitFor({ timeout: 5000 });
  assert.equal(await signedInPage.getByRole("heading", { name: "Inbox", exact: true }).count(), 1,
    "the route shell must provide one Inbox page title without an internal duplicate");
  assert.equal(await inboxRoute.getAttribute("data-route-status"), "partial");
  const inboxFilter = inboxWorkspace.getByRole("group", { name: "Inbox view filter" });
  const meFilter = inboxFilter.getByRole("radio", { name: "Me", exact: true });
  const everyoneFilter = inboxFilter.getByRole("radio", { name: "Everyone", exact: true });
  assert.equal(await meFilter.getAttribute("aria-checked"), "true");
  assert.equal(await inboxWorkspace.getByRole("button", { name: "Open note Vision typed capture integration", exact: true }).count(), 1);
  assert.equal(await inboxWorkspace.getByRole("button", { name: "Open note Vision other owner note", exact: true }).count(), 0,
    "Me must not expose another owner's captured note");
  await everyoneFilter.click();
  assert.equal(await inboxWorkspace.getByRole("button", { name: "Open note Vision other owner note", exact: true }).count(), 1);
  await meFilter.click();

  await inboxWorkspace.getByRole("button", { name: "File suggestion for Vision note for Fixture job", exact: true }).click();
  await signedInPage.waitForFunction(id => window.Etalon.data.db.zapisy.find(note => note.id === id)?.zarazeno, inboxIds.suggestion);
  await inboxWorkspace.getByRole("button", { name: "Choose destination for Vision typed capture integration", exact: true }).click();
  const destinationDialog = signedInPage.getByRole("dialog", { name: "Choose destination" });
  await destinationDialog.getByRole("combobox", { name: "Destination" }).selectOption("vision-fixture-job");
  await destinationDialog.getByRole("button", { name: "File to job", exact: true }).click();
  await signedInPage.waitForFunction(id => {
    const note = window.Etalon.data.db.zapisy.find(item => item.id === id);
    return note?.zarazeno && note.vazba === "vision-fixture-job";
  }, inboxIds.capture);

  await inboxWorkspace.getByRole("button", { name: "Clear Vision clearable note from Inbox", exact: true }).click();
  const clearDialog = signedInPage.getByRole("dialog", { name: "Clear note?" });
  await clearDialog.getByRole("button", { name: "Clear note", exact: true }).click();
  await signedInPage.waitForFunction(() => {
    const note = window.Etalon.data.db.zapisy.find(item => item.id === "vision-fixture-note");
    return note?.zarazeno && note.vazba === null;
  });
  await inboxWorkspace.getByRole("button", { name: "Undo", exact: true }).click();
  await signedInPage.waitForFunction(() => !window.Etalon.data.db.zapisy.find(item => item.id === "vision-fixture-note")?.zarazeno);

  await inboxWorkspace.getByRole("button", { name: "Write a note", exact: true }).click();
  const inboxComposer = inboxWorkspace.getByRole("textbox", { name: "New note", exact: true });
  await inboxComposer.fill("Vision manual Inbox note");
  await inboxComposer.press("Enter");
  await signedInPage.waitForFunction(() => window.Etalon.data.db.zapisy.some(note =>
    note.prepis === "Vision manual Inbox note" && note.kdo === window.Etalon.data.ja()));
  const manualInboxNoteId = await signedInPage.evaluate(() => window.Etalon.data.db.zapisy
    .find(note => note.prepis === "Vision manual Inbox note")?.id);
  assert.ok(manualInboxNoteId);
  await inboxWorkspace.getByRole("button", { name: "Confirm all", exact: true }).click();
  const confirmInboxDialog = signedInPage.getByRole("dialog", { name: "File all visible notes?" });
  await confirmInboxDialog.getByRole("button", { name: "Confirm all", exact: true }).click();
  const currentInboxIds = ["vision-fixture-note", inboxIds.bulk, manualInboxNoteId];
  await signedInPage.waitForFunction(ids => ids.every(id =>
    window.Etalon.data.db.zapisy.find(note => note.id === id)?.zarazeno), currentInboxIds);
  assert.equal(await signedInPage.evaluate(() => window.Etalon.data.db.zapisy
    .find(note => note.id === "vision-other-owner-note")?.zarazeno), false,
  "Confirm all under Me must never file the hidden other-owner note");
  await inboxWorkspace.getByRole("button", { name: "Undo", exact: true }).click();
  await signedInPage.waitForFunction(ids => ids.every(id =>
    !window.Etalon.data.db.zapisy.find(note => note.id === id)?.zarazeno), currentInboxIds);
  await inboxWorkspace.getByRole("button", { name: "Open note Vision clearable note", exact: true }).click();
  await inboxWorkspace.getByRole("button", { name: "Assign owner for Vision clearable note", exact: true }).click();
  const ownerDialog = signedInPage.getByRole("dialog", { name: "Assign Inbox owner" });
  await ownerDialog.getByRole("combobox", { name: "Owner" }).selectOption("vision-other-owner");
  await ownerDialog.getByRole("button", { name: "Save assignment", exact: true }).click();
  await signedInPage.waitForFunction(() => window.Etalon.data.db.zapisy
    .find(note => note.id === "vision-fixture-note")?.kdo === "vision-other-owner");
  const inboxEntryTable = inboxWorkspace.getByRole("table", { name: "Inbox entries" });
  assert.equal(await inboxEntryTable.getByRole("button", { name: "Open note Vision clearable note", exact: true }).count(), 0,
    "assigning the note to another owner must remove it from the Me view");
  await everyoneFilter.click();
  assert.equal(await inboxEntryTable.getByRole("button", { name: "Open note Vision clearable note", exact: true }).count(), 1,
    "Everyone must reveal the note under its new owner");
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Overview", exact: true }).click();
  await signedInHome.waitFor();
  const imeHeaderSearch = signedInPage.getByRole("searchbox", { name: "Search Papayai" });
  await imeHeaderSearch.fill("vision-search-no-match-4f39");
  const composingEnter = await imeHeaderSearch.evaluate(input => {
    const event = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    Object.defineProperty(event, "isComposing", { value: true });
    input.dispatchEvent(event);
    return {
      prevented: event.defaultPrevented,
      route: document.querySelector("section[data-route-id]")?.getAttribute("data-route-id")
    };
  });
  assert.deepEqual(composingEnter, { prevented: false, route: "prehled" },
    "Enter used to commit an IME composition must not navigate away from the current route");
  await imeHeaderSearch.press("Enter");
  const imeSearchWorkspace = signedInPage.getByRole("region", { name: "Search workspace" });
  await imeSearchWorkspace.getByRole("status").filter({ hasText: "No Papayai records match this query." }).waitFor({ timeout: 5000 });
  assert.equal(await signedInPage.locator('section[data-route-id="hledani"]').getAttribute("data-route-status"), "partial");
  const imeSearchInput = imeSearchWorkspace.getByRole("searchbox", { name: "Search" });
  await imeSearchInput.focus();
  assert.equal(await imeSearchInput.evaluate(input => input === document.activeElement), true);
  await imeSearchInput.press("Escape");
  assert.equal(await imeSearchInput.inputValue(), "");
  assert.equal(await imeSearchInput.evaluate(input => input === document.activeElement), true,
    "Escape must clear Search and return focus to the query field");
  assert.equal(await imeHeaderSearch.inputValue(), "");
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Promises", exact: true }).click();
  const promisesRoute = signedInPage.locator('section[data-route-id="sliby"]');
  assert.equal(await promisesRoute.getAttribute("data-route-status"), "partial");
  const promisesWorkspace = signedInPage.getByRole("region", { name: "Promises workspace" });
  await promisesWorkspace.getByText("Fixture promise", { exact: true }).waitFor({ timeout: 5000 });
  const reschedulePromise = promisesWorkspace.getByRole("button", { name: "Reschedule Fixture promise", exact: true });
  await reschedulePromise.click();
  const rescheduleDialog = signedInPage.getByRole("dialog", { name: "Reschedule promise" });
  await rescheduleDialog.getByLabel("Due date").fill(await signedInPage.evaluate(() => {
    const D = window.Etalon.data;
    return D.den(D.posun(D.dnes(), 3));
  }));
  await rescheduleDialog.getByRole("button", { name: "Save date", exact: true }).click();
  await signedInPage.waitForFunction(() => {
    const D = window.Etalon.data;
    const promise = D.db.sliby.find(item => item.id === "vision-fixture-promise");
    return promise?.termin === D.den(D.posun(D.dnes(), 3));
  });
  const promiseWork = signedInPage.getByRole("region", { name: "Promises list" });
  const promiseMetrics = signedInPage.getByRole("region", { name: "Promise metrics" });
  assert.equal(await promiseWork.evaluate((work, metrics) => Boolean(work.compareDocumentPosition(metrics) & Node.DOCUMENT_POSITION_FOLLOWING), await promiseMetrics.elementHandle()),
    true, "the promise register must precede its summary metrics");
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Deadlines", exact: true }).click();
  const deadlinesRoute = signedInPage.locator('section[data-route-id="terminy"]');
  assert.equal(await deadlinesRoute.getAttribute("data-route-status"), "partial");
  const deadlinesWorkspace = signedInPage.getByRole("region", { name: "Deadlines workspace" });
  await deadlinesWorkspace.getByRole("heading", { name: "Statutory obligations" }).waitFor();
  const deadlinesWork = deadlinesWorkspace.getByRole("region", { name: "Dated deadlines" });
  const deadlineSummary = deadlinesWorkspace.getByRole("region", { name: "Deadline summary" });
  assert.equal(await deadlinesWork.evaluate((work, summary) => Boolean(work.compareDocumentPosition(summary) & Node.DOCUMENT_POSITION_FOLLOWING), await deadlineSummary.elementHandle()),
    true, "dated work and obligations must precede summary numbers");
  const obligation = await signedInPage.evaluate(() => {
    const row = window.Etalon.data.terminovnik()[0];
    return { id: row.kdy, title: row.co };
  });
  const obligationPromiseBefore = await signedInPage.evaluate(() => window.Etalon.data.db.sliby.length);
  await deadlinesWorkspace.getByRole("button", { name: `Create promise ${obligation.title}`, exact: true }).click();
  await signedInPage.waitForFunction(id => window.PapayaiRuntime.cti().deadlines?.obligations.some(item => item.id === id && item.promise), obligation.id);
  const obligationPromise = await signedInPage.evaluate(id => {
    const count = window.Etalon.data.db.sliby.length;
    const result = window.PapayaiRuntime.vytvorSlibZPovinnosti(id);
    return { result, count, after: window.Etalon.data.db.sliby.length };
  }, obligation.id);
  assert.equal(typeof obligationPromise.result, "string");
  assert.equal(obligationPromise.count, obligationPromiseBefore + 1);
  assert.equal(obligationPromise.after, obligationPromiseBefore + 1,
    "repeating a statutory promise action must reuse the existing obligation promise");
  const savedObligationPromise = await signedInPage.evaluate(id => {
    const promise = window.Etalon.data.db.sliby.find(item => item.id === id);
    return { text: promise?.text, dueDate: promise?.termin, owner: promise?.kdo };
  }, obligationPromise.result);
  assert.equal(savedObligationPromise.dueDate, obligation.id);
  assert.equal(typeof savedObligationPromise.text, "string");
  await signedInPage.getByRole("button", { name: "Overview", exact: true }).click();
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
  assert.equal(await signedInRunway.locator("[data-runway-value]").innerText(), "Unknown");
  assert.equal(await signedInRunway.getByText("The account balance is not recorded. Income and outflow are known; account balances and runway are not.", { exact: true }).isVisible(), true,
    "Runway must not invent a starting balance or forecast");

  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Calendar" }).click();
  const signedInCalendar = signedInPage.getByRole("region", { name: "Calendar workspace" });
  assert.equal(await signedInCalendar.getAttribute("data-route-status"), "partial");
  const calendarSchedule = signedInCalendar.getByRole("region", { name: "Calendar schedule" });
  const fixtureDayLabel = await signedInPage.evaluate(() => {
    const agenda = window.PapayaiRuntime.cti().calendar;
    const event = agenda.events.find(item => item.title === "Fixture job");
    return agenda.days.find(day => day.date === event?.dateKey)?.label || null;
  });
  assert.ok(fixtureDayLabel, "fixture job must stay inside the projected week");
  await calendarSchedule.getByRole("group", { name: "Days this week" })
    .getByRole("button", { name: new RegExp(fixtureDayLabel) }).click();
  assert.equal(await calendarSchedule.getByText("Fixture job", { exact: true }).isVisible(), true,
    "Calendar must show events projected by the existing Papayai runtime");
  await calendarSchedule.getByRole("button", { name: "Fixture job", exact: true }).click();
  const calendarTargetJobs = signedInPage.getByRole("region", { name: "Jobs workspace" });
  await calendarTargetJobs.waitFor();
  assert.equal(await calendarTargetJobs.getAttribute("data-route-target"), "zakazky",
    "Calendar event routes must resolve through the existing destination registry");

  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Overview", exact: true }).click();
  await signedInHome.waitFor();
  assert.equal(await signedInHome.getByRole("region", { name: "Overview command center" }).getAttribute("data-overview-layout"), "vision-dashboard",
    "Home must use the pinned Vision UI dashboard composition");
  const incomeSection = signedInHome.getByRole("region", { name: "Paid income by month", exact: true });
  const incomeChart = incomeSection.getByRole("img", { name: "Paid income by month chart" });
  await incomeChart.waitFor();
  for (const colorScheme of ["light", "dark"]) {
    await signedInPage.emulateMedia({ colorScheme });
    await signedInPage.waitForFunction(scheme => {
      const expected = scheme === "light" ? "rgb(244, 246, 251)" : "rgb(3, 12, 29)";
      return getComputedStyle(document.documentElement).backgroundColor === expected;
    }, colorScheme, { timeout: 1000 });
    const sectionTitle = await incomeSection.getByRole("heading", { name: "Paid income by month", exact: true })
      .evaluate(element => getComputedStyle(element).color);
    const queueTitle = await signedInHome.getByRole("region", { name: "Work queue", exact: true }).getByRole("heading", { name: "Work queue", exact: true })
      .evaluate(element => getComputedStyle(element).color);
    const expectedText = colorScheme === "light" ? "rgb(31, 41, 55)" : "rgb(255, 255, 255)";
    await signedInPage.waitForFunction(expected => {
      const button = document.querySelector('[aria-label="Quick links"] button');
      return button && getComputedStyle(button).color === expected;
    }, expectedText, { timeout: 2000 });
    assert.equal(sectionTitle, expectedText, `Overview section titles must contrast with the ${colorScheme} editorial canvas`);
    assert.equal(queueTitle, expectedText, `Work queue title must contrast with the ${colorScheme} editorial canvas`);
    const quickLinkInfo = await signedInHome.getByRole("region", { name: "Quick links", exact: true })
      .getByRole("button", { name: "Jobs", exact: true }).evaluate(element => ({
        color: getComputedStyle(element).color,
        strong: getComputedStyle(element).getPropertyValue("--vision-text-strong").trim(),
        bodyStrong: getComputedStyle(document.body).getPropertyValue("--vision-text-strong").trim(),
        className: element.className
      }));
    assert.equal(quickLinkInfo.color, expectedText,
      `Overview outlined actions must contrast with the ${colorScheme} editorial canvas: ${JSON.stringify(quickLinkInfo)}`);
    const overviewActions = [
      signedInHome.getByRole("button", { name: "Open cash", exact: true }),
      signedInHome.getByRole("button", { name: "Open Board", exact: true })
    ];
    const expectedActionColor = colorScheme === "light" ? "rgb(67, 24, 255)" : "rgb(143, 197, 255)";
    for (const action of overviewActions) {
      assert.equal(await action.evaluate(element => getComputedStyle(element).color), expectedActionColor,
        `Overview text actions must use a contrasting semantic color in ${colorScheme} mode`);
    }
    const calendarButtons = signedInHome.getByRole("group", { name: "Next seven days", exact: true });
    const todayContrast = await calendarButtons.locator('button[aria-current="date"]').evaluate(element => {
      const foreground = getComputedStyle(element).color.match(/[0-9.]+/g).slice(0, 3).map(Number);
      const background = getComputedStyle(element).backgroundColor.match(/[0-9.]+/g).slice(0, 3).map(Number);
      const luminance = channels => channels
        .map(channel => channel / 255)
        .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
        .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
      const lighter = Math.max(luminance(foreground), luminance(background));
      const darker = Math.min(luminance(foreground), luminance(background));
      return { foreground: getComputedStyle(element).color, background: getComputedStyle(element).backgroundColor, ratio: (lighter + 0.05) / (darker + 0.05) };
    });
    assert.ok(todayContrast.ratio >= 4.5,
      `Today's filled calendar control must meet 4.5:1 in ${colorScheme} mode: ${JSON.stringify(todayContrast)}`);
    assert.equal(await calendarButtons.locator('button:not([aria-current="date"])').first().evaluate(element => getComputedStyle(element).color),
      expectedText, `Outlined calendar controls must use the canvas contrast token in ${colorScheme} mode`);
    const navigationGroupColor = await signedInPage.getByRole("navigation", { name: "Main navigation" }).locator("h2").first()
      .evaluate(element => getComputedStyle(element).color);
    assert.equal(navigationGroupColor, "rgb(255, 255, 255)", `Navigation group titles remain white on the ${colorScheme} sidenav`);
  }
  await signedInPage.emulateMedia({ colorScheme: "dark" });
  await incomeChart.waitFor();
  assert.equal(await incomeChart.locator(".apexcharts-svg").count(), 1,
    "the pinned Dashboard income composition must render its live series as a chart");
  const incomeSurface = await incomeSection.evaluate(element => {
    const style = getComputedStyle(element);
    return { shadow: style.boxShadow, image: style.backgroundImage };
  });
  assert.deepEqual(incomeSurface, { shadow: "none", image: "none" },
    "Home's supporting sections must use an editorial canvas, not repeat the raised-card surface");
  const dashboardMetrics = signedInHome.locator("[data-home-stat]");
  assert.deepEqual(await dashboardMetrics.evaluateAll(elements => elements.map(element => element.dataset.homeStat)),
    ["cash", "runway", "jobs", "inbox"],
    "overview must use the template's four-statistics row with real Papayai values");
  assert.match(await signedInHome.locator('[data-home-stat="cash"]').innerText(), /10,000/,
    "the dashboard cash statistic must come from recorded paid invoices");
  assert.equal(await signedInHome.getByRole("region", { name: "Work queue" }).getByRole("listitem").count(), 3,
    "the statistics row owns cash, runway, jobs, and inbox; the remaining queue holds other work signals");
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
        { id: "vision-fixture-job-other", cislo: "2", klient: "vision-fixture-client", nazev: "Other fixture job", faze: 3, cena: 5000, termin: "", kdo: "another-owner", zdroj: "referral" },
        { id: "vision-fixture-care-job", cislo: "3", klient: "vision-fixture-client", nazev: "Fixture care job", faze: 7, cena: 12000, termin: "", kdo: "vision-fixture", doporucitel: "Referral Partner", provize: 10, zdroj: "web" },
        { id: "vision-fixture-paid-job", cislo: "4", klient: "vision-fixture-client", nazev: "Paid fixture job", faze: 6, cena: 2500, termin: "", kdo: "another-owner", zdroj: "portal" }
      );
    });
  });
  await signedInPage.waitForFunction(() => window.PapayaiRuntime.cti().jobs?.rows.length === 3);
  await signedInNavigation.getByRole("button", { name: "Reports", exact: true }).click();
  const reportRoute = signedInPage.locator('section[data-route-id="report"]');
  const reportWorkspace = signedInPage.getByRole("article", { name: "Report workspace" });
  await reportWorkspace.waitFor();
  assert.equal(await reportRoute.getAttribute("data-route-status"), "partial");
  const defaultReport = await signedInPage.evaluate(() => window.PapayaiRuntime.cti().report);
  assert.equal(defaultReport.state, "ready");
  assert.equal(defaultReport.period.key, "tyden");
  await reportWorkspace.getByRole("combobox", { name: "Report period" }).selectOption("odFaktury");
  await signedInPage.waitForFunction(() => window.PapayaiRuntime.cti().report.period.key === "odFaktury");
  const reportModel = await signedInPage.evaluate(() => window.PapayaiRuntime.cti().report);
  assert.equal(reportModel.metrics.cashReceivedAmount, 10000);
  assert.notEqual(reportModel.metrics.issuedAmount, reportModel.metrics.cashReceivedAmount,
    "issued invoices and cash received must remain separate measures");
  await reportWorkspace.getByText(`${reportModel.metrics.cashReceivedAmountText} · ${reportModel.metrics.cashReceivedCount}`, { exact: true }).waitFor();
  await reportWorkspace.getByText("Account-wide; grouped by payment date, not invoice date.", { exact: false }).waitFor();
  const jsonDownloadPromise = signedInPage.waitForEvent("download");
  await reportWorkspace.getByRole("button", { name: "Download JSON", exact: true }).click();
  const jsonDownload = await jsonDownloadPromise;
  const jsonPath = await jsonDownload.path();
  const exportedReport = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  assert.equal(exportedReport.metrics.cashReceivedAmount, reportModel.metrics.cashReceivedAmount);
  assert.equal(Object.hasOwn(exportedReport.scope, "ownerId"), false,
    "the report export must omit the internal profile identifier");
  await reportWorkspace.getByText("JSON report downloaded.", { exact: true }).waitFor();
  await reportWorkspace.getByRole("combobox", { name: "Report period" }).selectOption("mesic");
  const changedPeriodLabel = await signedInPage.waitForFunction(() => window.PapayaiRuntime.cti().report.period.key === "mesic"
    ? window.PapayaiRuntime.cti().report.period.label : null);
  await reportWorkspace.getByRole("heading", { name: await changedPeriodLabel.jsonValue(), exact: true }).waitFor();
  await signedInPage.evaluate(() => {
    const D = window.Etalon.data;
    D.zmen(db => db.nabidky.push({
      id: "vision-pipeline-followup",
      klient: "vision-directory-orchard",
      zakazka: null,
      cena: 8000,
      stav: "odeslaná",
      odeslano: D.den(D.dnes()),
      odpoved: null,
      duvod: "",
      polozky: [],
      kdo: D.ja(),
      followup: ""
    }));
  });
  await signedInNavigation.getByRole("button", { name: "Pipeline", exact: true }).click();
  const pipelineRoute = signedInPage.locator('section[data-route-id="pipeline"]');
  const pipelineWorkspace = signedInPage.getByRole("region", { name: "Pipeline workspace" });
  await pipelineWorkspace.waitFor();
  await pipelineWorkspace.getByText("Proposal for Orchard Studio", { exact: true }).waitFor();
  const pipelineCommission = pipelineWorkspace.getByRole("region", { name: "Commission to pay" });
  await pipelineCommission.getByText("Referral Partner", { exact: true }).waitFor();
  await pipelineCommission.getByText("1,200 CZK", { exact: true }).waitFor();
  const leadSources = pipelineWorkspace.getByRole("region", { name: "Lead sources" });
  await leadSources.getByText("Referral · 1", { exact: true }).waitFor();
  await leadSources.getByText("Web · 1", { exact: true }).waitFor();
  await leadSources.getByText("Portal · 1", { exact: true }).waitFor();
  await leadSources.getByRole("button", { name: "Edit lead attribution", exact: true }).click();
  const attributionForm = pipelineWorkspace.getByRole("form", { name: "Edit lead attribution" });
  await attributionForm.getByRole("combobox", { name: "Job", exact: true }).click();
  const sourceJobOptions = await signedInPage.getByRole("option").allTextContents();
  assert.ok(sourceJobOptions.some(label => label.includes("Fixture care job")),
    `Lead-source jobs were not rendered: ${JSON.stringify(sourceJobOptions)}`);
  await signedInPage.getByRole("option", { name: /Fixture care job/ }).click();
  await attributionForm.getByRole("combobox", { name: "Lead source", exact: true }).click();
  await signedInPage.getByRole("option", { name: "Referral", exact: true }).click();
  await attributionForm.getByRole("textbox", { name: "Referrer", exact: true }).fill("Pipeline Partner");
  await attributionForm.getByRole("spinbutton", { name: "Commission percent", exact: true }).fill("15");
  await attributionForm.getByRole("button", { name: "Save lead attribution", exact: true }).click();
  await attributionForm.getByRole("status").getByText("Lead attribution saved.", { exact: true }).waitFor();
  await leadSources.getByText("Referral · 2", { exact: true }).waitFor();
  await leadSources.getByText("Web · 0", { exact: true }).waitFor();
  await pipelineCommission.getByText("Pipeline Partner", { exact: true }).waitFor();
  await pipelineCommission.getByText("1,800 CZK", { exact: true }).waitFor();
  await signedInPage.waitForFunction(() => {
    const job = window.Etalon.data.db.zakazky.find(row => row.id === "vision-fixture-care-job");
    return job?.zdroj === "referral" && job.doporucitel === "Pipeline Partner" && job.provize === 15;
  });
  await signedInPage.setViewportSize({ width: 390, height: 844 });
  const pipelinePhoneLayout = await pipelineWorkspace.evaluate(workspace => ({
    pageWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth,
    tableOverflow: [...workspace.querySelectorAll('[role="region"]')]
      .map(region => region.scrollWidth > region.clientWidth)
  }));
  assert.equal(pipelinePhoneLayout.pageWidth, pipelinePhoneLayout.viewportWidth,
    "Pipeline tables must not widen the phone page");
  assert.deepEqual(pipelinePhoneLayout.tableOverflow, [true, true, true],
    "each narrow Pipeline table must scroll inside its own region");
  await signedInPage.setViewportSize({ width: 1440, height: 900 });
  assert.equal(await pipelineWorkspace.getByRole("table").count(), 3,
    "Pipeline must retain two Vision summary tables and add the proposal follow-up table");
  const pipelineJobsTable = pipelineWorkspace.getByRole("table", { name: "Open pipeline jobs" });
  const pipelineStagesTable = pipelineWorkspace.getByRole("table", { name: "Pipeline by stage" });
  const proposalFollowupsTable = pipelineWorkspace.getByRole("table", { name: "Proposal follow-ups" });
  const proposalFollowup = proposalFollowupsTable.locator('[data-proposal-followup="vision-pipeline-followup"]');
  assert.equal(await proposalFollowup.getByText("Proposal for Orchard Studio", { exact: true }).count(), 1);
  await proposalFollowup.getByLabel("Next contact date for Proposal for Orchard Studio").fill("2026-11-01");
  await proposalFollowup.getByRole("button", { name: "Save follow-up for Proposal for Orchard Studio", exact: true }).click();
  await signedInPage.waitForFunction(() => window.Etalon.data.db.nabidky
    .find(proposal => proposal.id === "vision-pipeline-followup")?.followup === "2026-11-01");
  await proposalFollowup.getByLabel("Reason for rejecting Proposal for Orchard Studio").fill("Budget paused");
  await proposalFollowup.getByRole("button", { name: "Record rejection for Proposal for Orchard Studio", exact: true }).click();
  await signedInPage.waitForFunction(() => {
    const proposal = window.Etalon.data.db.nabidky.find(item => item.id === "vision-pipeline-followup");
    return proposal?.stav === "odmítnutá" && proposal.odpoved === window.Etalon.data.den(window.Etalon.data.dnes())
      && proposal.duvod === "Budget paused" && proposal.followup === "";
  });
  assert.equal(await proposalFollowup.count(), 0,
    "recording a proposal outcome removes it from the unanswered follow-up queue");
  const pipelineOutcomeSummary = pipelineWorkspace.getByRole("region", { name: "Proposal outcomes summary" });
  await pipelineOutcomeSummary.getByText("1 proposal · 8,000 CZK", { exact: true }).waitFor();
  await pipelineOutcomeSummary.getByText("Budget paused · 1", { exact: true }).waitFor();
  assert.equal(await pipelineJobsTable.getByRole("row", { name: /Fixture job/ }).count(), 1);
  assert.equal(await pipelineStagesTable.getByRole("row", { name: /Call/ }).count(), 1);
  assert.equal(await pipelineRoute.getAttribute("data-route-status"), "partial");
  const pipelineModel = await signedInPage.evaluate(() => window.PapayaiRuntime.cti().pipeline);
  assert.equal(pipelineModel.state, "ready");
  assert.equal(pipelineModel.rows.some(row => row.title === "Fixture job"), true);
  assert.equal(pipelineModel.rows.some(row => row.title === "Other fixture job"), true,
    "the full sales pipeline includes jobs assigned to other profiles");
  assert.equal(pipelineModel.rows.some(row => row.title === "Paid fixture job" || row.title === "Fixture care job"), false,
    "paid and care jobs are not open pipeline work");
  const pipelineScope = pipelineWorkspace.getByRole("combobox", { name: "Pipeline scope" });
  await pipelineScope.click();
  await signedInPage.getByRole("option", { name: "Delivery", exact: true }).click();
  assert.equal(await pipelineJobsTable.getByText("No open jobs in this view.", { exact: true }).count(), 1);
  assert.equal(await pipelineStagesTable.getByRole("row", { name: /Call/ }).count(), 0,
    "the scope filter must apply to both template tables");
  await pipelineScope.click();
  await signedInPage.getByRole("option", { name: "All open work", exact: true }).click();
  const moveFixtureJob = pipelineWorkspace.getByRole("combobox", { name: "Move Fixture job to stage" });
  await moveFixtureJob.click();
  await signedInPage.getByRole("option", { name: "Proposal", exact: true }).click();
  await signedInPage.waitForFunction(() => window.Etalon.data.zakazka("vision-fixture-job")?.faze === 2);
  assert.equal(await signedInPage.evaluate(() => window.Etalon.data.zakazka("vision-fixture-job").historie.at(-1).faze), 2,
    "moving a pipeline item records the canonical phase history through Papayai");
  await moveFixtureJob.click();
  await signedInPage.getByRole("option", { name: "Call", exact: true }).click();
  await signedInPage.waitForFunction(() => window.Etalon.data.zakazka("vision-fixture-job")?.faze === 1);
  await pipelineWorkspace.getByRole("button", { name: "Create from template", exact: true }).click();
  const proposalTemplateForm = signedInPage.getByRole("form", { name: "Create proposal from template" });
  await proposalTemplateForm.getByRole("combobox", { name: "Proposal client" }).click();
  await signedInPage.getByRole("option", { name: "Orchard Studio", exact: true }).click();
  await proposalTemplateForm.getByRole("combobox", { name: "Proposal template" }).click();
  await signedInPage.getByRole("option", { name: "Website", exact: true }).click();
  await proposalTemplateForm.getByLabel("Proposal amount").fill("9000");
  await proposalTemplateForm.getByRole("button", { name: "Create draft from template", exact: true }).click();
  await signedInPage.waitForFunction(() => window.Etalon.data.db.nabidky.some(proposal =>
    proposal.klient === "vision-directory-orchard" && proposal.sablona === "web" && proposal.cena === 9000 &&
    proposal.polozky?.some(item => item.text === "Website including launch and handover" && item.castka === 9000) &&
    proposal.kdo === window.Etalon.data.ja()
  ));
  await proposalTemplateForm.getByRole("button", { name: "Open proposals", exact: true }).click();
  const pipelineProposals = signedInPage.getByRole("region", { name: "Proposals workspace" });
  await pipelineProposals.waitFor();
  assert.equal(await pipelineProposals.getByRole("heading", { name: "Proposal desk" }).count(), 1,
    "Pipeline proposal work must open its canonical Proposals workspace");
  await signedInNavigation.getByRole("button", { name: "Overview", exact: true }).click();
  await signedInHome.waitFor();


  await signedInNavigation.getByRole("button", { name: "Board", exact: true }).click();
  const boardRoute = signedInPage.locator('section[data-route-id="board"]');
  const boardWorkspace = signedInPage.getByRole("region", { name: "Board workspace" });
  await boardWorkspace.waitFor();
  assert.equal(await boardRoute.getAttribute("data-route-status"), "partial");
  const boardModel = await signedInPage.evaluate(() => window.PapayaiRuntime.cti().board);
  assert.equal(boardModel.state, "ready");
  assert.equal(boardModel.rows.some(row => row.title === "Fixture job"), true);
  assert.equal(boardModel.rows.some(row => row.title === "Accepted Orchard project"), true);
  assert.equal(boardModel.rows.some(row => row.title === "Fixture promise"), true);
  assert.equal(boardModel.rows.some(row => row.title === "Other fixture job"), false,
    "the personal Board must exclude work owned by another profile");
  assert.equal(await boardWorkspace.getByText("Fixture job", { exact: true }).isVisible(), true);
  assert.equal(await boardWorkspace.getByText("Accepted Orchard project", { exact: true }).isVisible(), true);
  assert.equal(await boardWorkspace.getByText("Fixture promise", { exact: true }).isVisible(), true);
  assert.equal(await boardWorkspace.getByText("Other fixture job", { exact: true }).count(), 0);
  const boardJob = boardWorkspace.getByRole("button", { name: /Fixture job/ });
  await boardJob.click();
  const boardJobName = signedInPage.getByRole("region", { name: "Jobs workspace" }).getByLabel("Job name");
  await boardJobName.waitFor();
  assert.equal(await boardJobName.inputValue(), "Fixture job",
    "Board commitments must open their real Papayai job");

  await signedInNavigation.getByRole("button", { name: "Actions", exact: true }).click();
  const actionsRoute = signedInPage.locator('section[data-route-id="ukony"]');
  const actionsWorkspace = signedInPage.getByRole("region", { name: "Actions workspace" });
  await actionsWorkspace.waitFor();
  assert.equal(await actionsRoute.getAttribute("data-route-status"), "partial");
  const actionBefore = await signedInPage.evaluate(() => {
    const inbox = window.PapayaiRuntime.cti().actions.inbox;
    return { ids: [...inbox.ids], count: inbox.visibleCount };
  });
  assert.equal(actionBefore.ids.includes("vision-fixture-note"), true);
  await actionsWorkspace.getByRole("button", { name: "Review filing", exact: true }).click();
  await actionsWorkspace.getByRole("button", { name: `Confirm filing of ${actionBefore.count}`, exact: true }).click();
  await signedInPage.waitForFunction(() => {
    const actions = window.PapayaiRuntime.cti().actions;
    return actions.inbox.visibleCount === 0 && actions.history[0]?.outcome === "success";
  });
  assert.equal(await signedInPage.evaluate(() => window.PapayaiRuntime.cti().actions.history[0].actionId), "file-inbox");
  await actionsWorkspace.getByRole("button", { name: "Undo last filing", exact: true }).click();
  await signedInPage.waitForFunction(count => {
    const actions = window.PapayaiRuntime.cti().actions;
    return actions.inbox.visibleCount === count && actions.history[0]?.outcome === "undone";
  }, actionBefore.count);
  assert.deepEqual(await signedInPage.evaluate(() => window.PapayaiRuntime.cti().actions.inbox.ids), actionBefore.ids);

  await signedInNavigation.getByRole("button", { name: "GitHub", exact: true }).click();
  const githubRoute = signedInPage.locator('section[data-route-id="github"]');
  const githubWorkspace = signedInPage.getByRole("region", { name: "GitHub workspace" });
  await githubWorkspace.waitFor();
  assert.equal(await githubRoute.getAttribute("data-route-status"), "partial");
  const personalGitHub = await signedInPage.evaluate(() => window.PapayaiRuntime.cti().github.personal);
  assert.equal(personalGitHub.state, "ready");
  assert.equal(personalGitHub.total, 3);
  assert.match(personalGitHub.sourceLabel, /^GitHub contribution calendar/);
  assert.equal(await githubWorkspace.getByText("Papayai only reads GitHub data. It does not create, update, or delete GitHub items.", { exact: true }).isVisible(), true);
  assert.equal(await githubWorkspace.getByText("Team", { exact: false }).count(), 0);
  await githubWorkspace.getByRole("button", { name: "Manage connection", exact: true }).click();
  await connectionsWorkspace.waitFor();
  assert.equal(await connectionsRoute.getAttribute("data-route-status"), "partial");
  assert.equal(await connectionsWorkspace.getByText("Papayai sends read requests only. GitHub controls the token's permissions.", { exact: true }).isVisible(), true);
  assert.equal(await connectionsWorkspace.getByText("Team", { exact: false }).count(), 0);
  await signedInNavigation.getByRole("button", { name: "Overview", exact: true }).click();
  await signedInHome.waitFor();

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
  const activeJobs = jobsWorkspace.getByRole("region", { name: "Work in progress", exact: true });
  const jobsSurface = await activeJobs.evaluate(section => {
    const style = getComputedStyle(section);
    return {
      radius: style.borderRadius,
      shadow: style.boxShadow,
      background: style.backgroundColor,
      image: style.backgroundImage
    };
  });
  assert.equal(jobsSurface.radius, "20px", "Jobs uses the pinned Vision Card radius");
  assert.equal(jobsSurface.shadow === "none", false, "Jobs uses the pinned Vision Card shadow");
  assert.match(jobsSurface.image, /^linear-gradient\(/, "Jobs uses the pinned Vision Card gradient");
  assert.equal(jobsSurface.background, "rgb(3, 12, 29)", "Jobs Card preserves the pinned dark underlay");
  assert.equal(await activeJobs.evaluate(section => getComputedStyle(section).padding), "22px",
    "Jobs uses the pinned Vision Card padding");
  assert.equal(await activeJobs.locator("h2").evaluate(element => getComputedStyle(element).color), "rgb(255, 255, 255)",
    "Jobs Card headings use the pinned white type");
  assert.equal(await jobsWorkspace.locator('[data-job-row="vision-fixture-job"]').isVisible(), true);
  assert.equal(await jobsWorkspace.getByText("Fixture care job").isVisible(), true);
  assert.equal(await jobsWorkspace.getByText("Other fixture job").count(), 0,
    "Mine must retain the existing owner scope");
  assert.equal(await jobsWorkspace.getByText("Paid fixture job").isVisible(), true,
    "paid jobs remain in the separate archive");
  assert.equal(await jobsWorkspace.locator("[data-job-row]").count(), 3,
    "the accepted proposal job remains in the active owner-scoped list");
  const firstJobCell = jobsWorkspace.locator("[data-job-row] td").first();
  assert.equal(await firstJobCell.evaluate(cell => getComputedStyle(cell).backgroundColor), "rgba(0, 0, 0, 0)",
    "Job rows use the pinned transparent VuiBox table cells");
  const firstJobClient = jobsWorkspace.locator("[data-job-row] td").nth(1).locator(".MuiTypography-root");
  assert.equal(await firstJobClient.evaluate(element => getComputedStyle(element).color), "rgb(203, 213, 225)",
    "Jobs records use the Vision on-dark text token inside the Card");
  const jobColumnEdges = await jobsWorkspace.getByRole("table", { name: "Jobs on the bench" }).evaluate(table => ({
    head: Array.from(table.tHead.rows[0].cells, cell => Math.round(cell.getBoundingClientRect().left)),
    row: Array.from(table.tBodies[0].rows[0].cells, cell => Math.round(cell.getBoundingClientRect().left))
  }));
  assert.deepEqual(jobColumnEdges.head, jobColumnEdges.row, "Job headers must align with records");
  const openFixtureJob = jobsWorkspace.getByRole("button", { name: "Open job 1 Fixture job" });
  assert.equal(await openFixtureJob.count(), 1, "job rows must open their detail summary");
  await openFixtureJob.click();
  const fixtureJobDetail = signedInPage.getByRole("region", { name: "1 Fixture job" });
  assert.equal(await fixtureJobDetail.isVisible(), true);
  const jobDetailSurface = await fixtureJobDetail.evaluate(section => {
    const style = getComputedStyle(section);
    return {
      radius: style.borderRadius,
      shadow: style.boxShadow,
      image: style.backgroundImage,
      padding: style.padding,
      background: style.backgroundColor
    };
  });
  assert.equal(jobDetailSurface.radius, "20px", "job detail uses the pinned Vision Card radius");
  assert.equal(jobDetailSurface.shadow === "none", false, "job detail uses the pinned Vision Card shadow");
  assert.match(jobDetailSurface.image, /^linear-gradient\(/, "job detail uses the pinned Vision Card gradient");
  assert.equal(jobDetailSurface.padding, "22px", "job detail uses the pinned Vision Card padding");
  assert.equal(jobDetailSurface.background, "rgb(3, 12, 29)", "job detail preserves the pinned dark underlay");
  const jobClientColor = await fixtureJobDetail.getByText("Fixture client", { exact: true }).evaluate(element => getComputedStyle(element).color);
  assert.equal(jobClientColor, "rgb(255, 255, 255)", "job detail values use Vision white type on the Card");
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
  await signedInPage.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Overview", exact: true }).click();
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
  await signedInPage.evaluate(() => {
    const D = window.Etalon.data;
    const today = D.den(D.dnes());
    const yesterday = D.den(D.posun(D.dnes(), -1));
    const from = D.den(D.posun(D.dnes(), -7));
    const to = today;
    D.zmen(db => {
      db.li_leads.push(
        { id: "vision-radar-open", stage: "NEW", data: { hunter: { source_id: "source_id", observed_at: yesterday, nadpis: "nadpis", veta: "veta", source: "source", source_url: "https://source.example", castka: 10000, do: D.den(D.posun(D.dnes(), 7)) } } },
        { id: "vision-radar-second", stage: "NEW", data: { hunter: { source_id: "source_id_2", observed_at: today, nadpis: "nadpis", veta: "veta", source: "source", source_url: "https://source.example", castka: 0 } } }
      );
      db.seoData = {
        slova: [{ id: "word_id", slovo: "slovo", pozice: 0, cil: 0, zamer: "", den: today, historie: [] }],
        audit: { titulky: true },
        stranky: [],
        onpage: {},
        linky: [],
        ai: [],
        gscImporty: [{ id: "batch_id", kind: "queries", importedAt: today, keys: ["gsc_key"] }],
        gsc: [
          { gscKey: "gsc_key", dotaz: "dotaz", prokliky: 0, zobrazeni: 0, pozice: 0, gscScope: { property: "sc-domain:property", from, to, type: "web" }, gscDimensions: { query: "dotaz" } },
          { dotaz: "legacy", prokliky: 0, zobrazeni: 0, pozice: 0, gscScope: {}, gscDimensions: { query: "legacy" } }
        ],
        gscCas: []
      };
    });
  });
  await signedInPage.setViewportSize({ width: 1440, height: 900 });
  await signedInNavigation.getByRole("button", { name: "Radar", exact: true }).click();
  const radarRoute = signedInPage.locator('[data-route-id="radar"]');
  const radarWorkspace = signedInPage.locator('[data-growth-workspace="radar"]');
  await radarWorkspace.getByRole("heading", { name: "Radar", exact: true }).waitFor();
  await radarRoute.getByText("Review findings, manual SEO checks, and imported Search Console evidence.", { exact: true }).waitFor();
  await radarWorkspace.getByText("Finding date only. It is not a Hunter heartbeat or successful run.", { exact: true }).waitFor();
  await radarWorkspace.getByRole("region", { name: "Keyword tracker" }).waitFor();
  await radarWorkspace.getByRole("region", { name: "Manual site audit" }).waitFor();
  await radarWorkspace.getByRole("region", { name: "Manual backlink ledger" }).waitFor();
  await radarWorkspace.getByRole("region", { name: "Manual AI citation notes" }).waitFor();
  assert.equal(await radarWorkspace.getByText("Imported query rows (1)", { exact: true }).count(), 0,
    "Search Console data must not be selected implicitly");
  assert.equal(await radarWorkspace.getByText(/legacy rows have no import scope/).count(), 1,
    "legacy Search Console rows stay visibly unscoped");
  const radarWidths = [320, 390, 402, 768, 1440, 1920];
  const assertResponsiveModes = async (routeId, routeName) => {
    for (const colorScheme of ["light", "dark"]) {
      await signedInPage.emulateMedia({ colorScheme });
      await signedInPage.waitForFunction(scheme => {
        const expected = scheme === "light" ? "rgb(244, 246, 251)" : "rgb(3, 12, 29)";
        return getComputedStyle(document.documentElement).backgroundColor === expected;
      }, colorScheme, { timeout: 1000 });
      const headingColor = await signedInPage.locator(`[data-route-id="${routeId}"] h4`).first().evaluate(element => getComputedStyle(element).color);
      assert.equal(headingColor, colorScheme === "light" ? "rgb(52, 71, 103)" : "rgb(255, 255, 255)",
        `${routeName} heading must remain legible in ${colorScheme} mode`);
      const paperMaterial = await signedInPage.locator(`[data-route-id="${routeId}"] .MuiPaper-root`).first().evaluate(element => {
        const style = getComputedStyle(element);
        return {
          backgroundColor: style.backgroundColor,
          pageBackgroundColor: getComputedStyle(document.documentElement).backgroundColor,
          backdropFilter: style.backdropFilter,
          boxShadow: style.boxShadow,
          borderWidth: style.borderTopWidth,
          borderStyle: style.borderTopStyle
        };
      });
      assert.notEqual(paperMaterial.backgroundColor, "rgba(0, 0, 0, 0)",
        `${routeName} content surfaces must have a visible ${colorScheme} fill`);
      assert.notEqual(paperMaterial.backgroundColor, paperMaterial.pageBackgroundColor,
        `${routeName} content surfaces must be distinguishable from the page in ${colorScheme} mode`);
      assert.equal(paperMaterial.backdropFilter, "none",
        `${routeName} content must not use Liquid Glass blur in ${colorScheme} mode`);
      assert.equal(paperMaterial.boxShadow, "none",
        `${routeName} outlined content surfaces must not add shadow in ${colorScheme} mode`);
      assert.notEqual(paperMaterial.borderWidth, "0px",
        `${routeName} content surfaces need a visible material separator in ${colorScheme} mode`);
      assert.equal(paperMaterial.borderStyle, "solid");
      for (const width of radarWidths) {
        await signedInPage.setViewportSize({ width, height: 900 });
        const layout = await signedInPage.evaluate(() => ({
          pageWidth: document.documentElement.scrollWidth,
          windowWidth: window.innerWidth,
          overflowingElements: [...document.querySelectorAll("body *")]
            .map(element => {
              const rect = element.getBoundingClientRect();
              return { tag: element.tagName, id: element.id, className: String(element.className).slice(0, 60), left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width), scrollWidth: element.scrollWidth, clientWidth: element.clientWidth };
            })
            .filter(element => element.right > window.innerWidth + 1)
            .sort((left, right) => right.right - left.right)
            .slice(0, 8)
        }));
        assert.equal(layout.pageWidth <= layout.windowWidth, true,
          `${routeName} must fit ${width}px in ${colorScheme} mode without page-level horizontal scrolling: ${JSON.stringify(layout)}`);
      }
    }
  };
  await assertResponsiveModes("radar", "Radar");
  await signedInPage.setViewportSize({ width: 1440, height: 900 });
  await radarWorkspace.getByRole("combobox", { name: "Import batch" }).click();
  await signedInPage.getByRole("option", { name: /batch_id/ }).click();
  await radarWorkspace.getByRole("combobox", { name: "Search Console property" }).click();
  await signedInPage.getByRole("option", { name: "sc-domain:property", exact: true }).click();
  await radarWorkspace.getByRole("combobox", { name: "Report period and type" }).click();
  await signedInPage.getByRole("option", { name: /web/ }).click();
  await radarWorkspace.getByText("Imported query rows (1)", { exact: true }).waitFor();
  await radarWorkspace.getByText("query: dotaz", { exact: true }).waitFor();
  const acceptRadar = radarWorkspace.locator('[data-radar-row="source_id"]').getByRole("button", { name: "Accept nadpis" });
  await acceptRadar.focus();
  assert.equal(await acceptRadar.evaluate(button => button === document.activeElement), true,
    "Radar decisions must be keyboard reachable");
  assert.ok((await acceptRadar.boundingBox()).height >= 44, "Radar decisions must meet the 44px touch target");
  await acceptRadar.click();
  await signedInPage.waitForFunction(() => Boolean(window.Etalon.data.db.radar.prijate.source_id));
  await radarWorkspace.locator('[data-radar-row="source_id"]').getByText("Accepted in Papayai", { exact: true }).waitFor();
  await radarWorkspace.locator('[data-radar-row="source_id_2"]').getByRole("button", { name: "Dismiss nadpis" }).click();
  await signedInPage.waitForFunction(() => Boolean(window.Etalon.data.db.radar.schovane.source_id_2));
  await radarWorkspace.locator('[data-radar-row="source_id_2"]').waitFor({ state: "detached" });

  await signedInPage.evaluate(() => { window.__growthTableStatus = { li_actions: 401 }; });
  await signedInNavigation.getByRole("button", { name: "Sends", exact: true }).click();
  const sendsRoute = signedInPage.locator('[data-route-id="automation-sends"]');
  await sendsRoute.getByRole("alert").getByText(/HTTP 401/).waitFor();
  assert.equal(await sendsRoute.locator('[data-growth-workspace="automation-sends"]').count(), 0,
    "a denied action read must not become an empty or zero-valued Sends view");
  await signedInPage.evaluate(() => { window.__growthTableStatus = {}; });
  await sendsRoute.getByRole("button", { name: "Retry read", exact: true }).click();
  const sendsWorkspace = signedInPage.locator('[data-growth-workspace="automation-sends"]');
  await sendsWorkspace.getByRole("heading", { name: "Sends", exact: true }).waitFor();
  await sendsRoute.getByText("Inspect confirmed action evidence separately from pending and uncertain work.", { exact: true }).waitFor();
  await sendsWorkspace.getByText("Confirmed action audit", { exact: true }).waitFor();
  await sendsWorkspace.getByText("Uncertain delivery; verify before any retry", { exact: true }).waitFor();
  assert.equal(await sendsWorkspace.getByRole("button").count(), 0, "Sends is read only");
  await assertResponsiveModes("automation-sends", "Sends");

  await signedInPage.setViewportSize({ width: 1440, height: 900 });
  await signedInNavigation.getByRole("button", { name: "Accounts", exact: true }).click();
  const accountsRoute = signedInPage.locator('[data-route-id="automation-accounts"]');
  const accountsWorkspace = signedInPage.locator('[data-growth-workspace="automation-accounts"]');
  await accountsWorkspace.getByRole("heading", { name: "Accounts", exact: true }).waitFor();
  const accountsRoster = accountsWorkspace.getByRole("region", { name: "Sender account roster", exact: true });
  const accountCards = accountsRoster.getByRole("list", { name: "Sender account status" });
  await accountCards.waitFor();
  assert.equal(await accountsRoster.getByRole("table").count(), 0,
    "Accounts must use a responsive account-status view, not repeat Automation's evidence table");
  const accountRows = accountCards.getByRole("listitem");
  assert.equal(await accountRows.count(), 1, "the account status view must contain the fixture account exactly once");
  const accountRow = accountRows.filter({ hasText: "label" });
  assert.equal(await accountRow.count(), 1, "the account card must keep its source label visible");
  assert.equal(await accountRow.getByRole("heading", { name: "label", exact: true }).count(), 1,
    "each account must have a navigable semantic heading");
  const accountText = (await accountRow.innerText()).replace(/\s+/g, " ").trim();
  assert.match(accountText, /Active: Enabled/,
    "the configured active state must remain distinct");
  assert.match(accountText, /Autopilot: Enabled/,
    "the configured autopilot state must remain distinct");
  assert.match(accountText, /LinkedIn authorization: Not reported/,
    "configuration flags must not imply LinkedIn authorization");
  assert.match(accountText, /Stale heartbeat/,
    "the stale helper heartbeat must remain visible");
  assert.match(accountText, /Paused for LinkedIn verification/,
    "the sanitized helper state must remain visible");
  assert.doesNotMatch(accountText, /\bcheckpoint\b/,
    "raw helper status must never be exposed");
  assert.match(accountText, /Enabled: Enabled/,
    "the configured discovery flag must remain visible");
  assert.match(accountText, /Stale running record/,
    "an expired discovery lease must be identified as stale");
  assert.match(accountText, /Last success:/,
    "the reported discovery success timestamp must remain visible");

  await assertResponsiveModes("automation-accounts", "Accounts");
  await signedInPage.setViewportSize({ width: 390, height: 844 });
  assert.equal(await signedInPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true,
    "Accounts must not force page-level horizontal scrolling on a phone");
  const accountCardLayout = await accountRow.evaluate(card => {
    const bounds = card.getBoundingClientRect();
    return {
      width: bounds.width,
      scrollWidth: card.scrollWidth,
      clientWidth: card.clientWidth,
      right: bounds.right,
      viewportWidth: window.innerWidth
    };
  });
  assert.ok(accountCardLayout.width <= 390 && accountCardLayout.right <= 391,
    `the account card must fit the phone viewport: ${JSON.stringify(accountCardLayout)}`);
  assert.ok(accountCardLayout.scrollWidth <= accountCardLayout.clientWidth + 1,
    `account evidence must wrap instead of creating an inner horizontal scroll: ${JSON.stringify(accountCardLayout)}`);
  assert.match((await accountRow.innerText()).replace(/\s+/g, " "), /Stale running record/,
    "the discovery evidence must remain visible in the phone card");

  await signedInPage.setViewportSize({ width: 1440, height: 900 });
  await signedInPage.evaluate(() => { window.__growthAccountReadPending = true; });
  await signedInNavigation.getByRole("button", { name: "Overview", exact: true }).click();
  await signedInNavigation.getByRole("button", { name: "Accounts", exact: true }).click();
  await accountsRoute.getByText("Checking access and loading records...", { exact: true }).waitFor({ state: "visible" });
  await signedInPage.waitForFunction(() => typeof window.__releaseGrowthAccountRead === "function");
  assert.equal(await accountsRoute.getByRole("table").count(), 0,
    "Accounts must not show an inventory while its account read is loading");
  assert.equal(await accountsRoute.getByText("No account rows were returned. Account authorization and helper health are not reported.", { exact: true }).count(), 0,
    "loading must not be presented as an empty account source");
  await signedInPage.evaluate(() => {
    window.__growthAccountReadPending = false;
    window.__releaseGrowthAccountRead(500);
    window.__releaseGrowthAccountRead = null;
  });
  await accountsRoute.getByRole("alert").getByText(/HTTP 500/).waitFor({ state: "visible" });
  assert.equal(await accountsRoute.getByRole("table").count(), 0,
    "a failed account read must not render stale account rows");
  assert.equal(await accountsRoute.getByText("No account rows were returned. Account authorization and helper health are not reported.", { exact: true }).count(), 0,
    "a failed account read must stay distinct from an empty source");
  await signedInPage.evaluate(() => { window.__growthTableStatus = { li_accounts: 200 }; });
  await accountsRoute.getByRole("button", { name: "Retry read", exact: true }).click();
  await accountRows.first().waitFor({ state: "visible" });
  await signedInPage.evaluate(() => { window.__growthTableStatus = {}; });

  await signedInPage.setViewportSize({ width: 1440, height: 900 });
  const automationCallsBeforeMissingCredentials = await signedInPage.evaluate(() =>
    window.__growthFetchCalls.filter(call => call.url.includes("/li_")).length);
  await signedInPage.evaluate(() => { window.Etalon.ucet.token = () => ""; });
  await signedInNavigation.getByRole("button", { name: "Automations", exact: true }).click();
  const automationRoute = signedInPage.locator('[data-route-id="automation"]');
  await automationRoute.getByRole("alert").getByText("Sign in to Papayai first.", { exact: true }).waitFor();
  assert.equal(await automationRoute.locator('[data-growth-workspace="automation"]').count(), 0,
    "missing credentials must not become an empty automation workspace");
  assert.equal(await signedInPage.evaluate(() =>
    window.__growthFetchCalls.filter(call => call.url.includes("/li_")).length), automationCallsBeforeMissingCredentials,
    "missing credentials must stop before reading automation records");
  assert.equal(await signedInPage.getByText(/fixture-token|fixture-key/).count(), 0,
    "credential values must never appear in the UI");
  await signedInPage.evaluate(() => { window.Etalon.ucet.token = () => "fixture-token"; });
  await automationRoute.getByRole("button", { name: "Retry read", exact: true }).click();
  const automationWorkspace = signedInPage.locator('[data-growth-workspace="automation"]');
  await automationWorkspace.getByRole("heading", { name: "Automation", exact: true }).waitFor();
  await automationRoute.getByText("Review configured policy and runtime evidence without changing worker state.", { exact: true }).waitFor();
  await automationWorkspace.getByText("Discovery findings are not messages. A completed discovery run does not confirm any LinkedIn delivery.", { exact: true }).waitFor();
  const automationAccountEvidence = automationWorkspace.getByRole("region", { name: "Automation authorization and health", exact: true });
  const automationAccountsTable = automationAccountEvidence.getByRole("table");
  assert.equal(await automationAccountsTable.count(), 1,
    "Automation must retain the account table in its authorization and health section");
  const automationAccountHeaders = (await automationAccountsTable.getByRole("columnheader").allInnerTexts())
    .map(text => text.replace(/\s+/g, " ").trim());
  assert.deepEqual(automationAccountHeaders, [
    "Account", "Active", "Autopilot", "LinkedIn authorization",
    "Helper heartbeat", "Sanitized helper state", "Discovery"
  ], "Automation keeps the evidence matrix instead of copying the Accounts status cards");
  const automationAccountRow = automationAccountsTable.locator("tbody tr").filter({ hasText: "label" });
  assert.equal(await automationAccountRow.count(), 1,
    "Automation account evidence must preserve the fixture account row");
  const automationAccountRowHeader = automationAccountRow.getByRole("rowheader");
  assert.equal(await automationAccountRowHeader.count(), 1,
    "Automation must preserve the account name as a semantic row header");
  assert.equal((await automationAccountRowHeader.innerText()).trim(), "label");
  const automationAccountCells = automationAccountRow.locator("th, td");
  const authorizationColumn = automationAccountHeaders.indexOf("LinkedIn authorization");
  assert.equal((await automationAccountCells.nth(authorizationColumn).innerText()).trim(), "Not reported",
    "Automation must not imply LinkedIn authorization from configured account flags");
  const automationCallsBefore = await signedInPage.evaluate(() =>
    window.__growthFetchCalls.filter(call => call.url.includes("/li_")).length);
  await assertResponsiveModes("automation", "Automation");
  const unsafeAutomationCalls = await signedInPage.evaluate(() => {
    const tables = /^\/rest\/v1\/(?:li_actions|li_settings|li_jobs|li_accounts|li_hunt_state)$/;
    return window.__growthFetchCalls.filter(call => tables.test(new URL(call.url).pathname) && call.method !== "GET");
  });
  assert.deepEqual(unsafeAutomationCalls, [], "automation data is read with safe GET requests only");
  assert.ok(automationCallsBefore > 0, "the operational routes must load their source records");

  await signedInPage.evaluate(() => {
    const D = window.Etalon.data;
    D.zmen(db => {
      db.li_leads = [];
      db.radar = { prijate: {}, schovane: {} };
      db.seoData = {
        slova: [], audit: {}, stranky: [], onpage: {}, linky: [], ai: [],
        gscImporty: [], gsc: [], gscCas: []
      };
    });
    const previousFetch = window.fetch.bind(window);
    const automationTables = /^\/rest\/v1\/(?:li_actions|li_settings|li_jobs|li_accounts|li_hunt_state)$/;
    window.fetch = async (input, init = {}) => {
      const url = new URL(typeof input === "string" ? input : input.url, window.location.href);
      const method = init.method || "GET";
      if (method === "GET" && automationTables.test(url.pathname)) {
        window.__growthFetchCalls.push({ url: url.href, method });
        return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return previousFetch(input, init);
    };
  });
  await signedInNavigation.getByRole("button", { name: "Radar", exact: true }).click();
  const emptyRadar = signedInPage.locator('[data-growth-workspace="radar"]');
  await emptyRadar.getByText("No current findings or observation date are available. Source freshness is unknown.", { exact: true }).waitFor();
  await emptyRadar.getByText("No manually saved keyword rows.", { exact: true }).waitFor();
  await emptyRadar.getByText("No manually saved pages.", { exact: true }).waitFor();
  await emptyRadar.getByText("No manually saved backlinks.", { exact: true }).waitFor();
  await emptyRadar.getByText("No manually saved AI citation notes.", { exact: true }).waitFor();
  await emptyRadar.getByText("No saved Search Console imports. Import management remains in SEO.", { exact: true }).waitFor();

  await signedInNavigation.getByRole("button", { name: "Sends", exact: true }).click();
  const emptySends = signedInPage.locator('[data-growth-workspace="automation-sends"]');
  await emptySends.getByText("No confirmed action rows were returned for this period.", { exact: true }).waitFor();
  await emptySends.getByText("No recent job rows were returned.", { exact: true }).waitFor();
  await emptySends.getByText("Pending: 0", { exact: true }).waitFor();
  await emptySends.getByText("Running with current evidence: 0", { exact: true }).waitFor();
  assert.equal(await emptySends.getByRole("button").count(), 0, "empty Sends stays read only");

  await signedInNavigation.getByRole("button", { name: "Accounts", exact: true }).click();
  const emptyAccounts = signedInPage.locator('[data-growth-workspace="automation-accounts"]');
  await emptyAccounts.getByText("No account rows were returned. Account authorization and helper health are not reported.", { exact: true }).waitFor();
  assert.equal(await emptyAccounts.getByRole("table").count(), 0,
    "an empty account source must preserve its explicit state instead of rendering an empty table");
  assert.equal(await emptyAccounts.getByText("Authorized", { exact: true }).count(), 0,
    "an empty account source cannot imply authorization");
  assert.equal(await emptyAccounts.getByText("Heartbeat within 10 minutes", { exact: true }).count(), 0,
    "an empty account source cannot imply a healthy worker");

  await signedInNavigation.getByRole("button", { name: "Automations", exact: true }).click();
  const emptyAutomation = signedInPage.locator('[data-growth-workspace="automation"]');
  await emptyAutomation.getByText("No account rows were returned. Account authorization and helper health are not reported.", { exact: true }).waitFor();
  assert.equal(await emptyAutomation.getByText("Enabled", { exact: true }).count(), 0,
    "missing policy rows cannot imply enabled automation");


  /* ČERSTVÝ PŘÍSTROJ. Legacy app.js otevírá Úvod na přístroji, který ho
     ještě neviděl (preview/app.js:3350), a teprve "Start the device"
     zavře příznak uvidel. Tady se to měří na nové stránce s týmž
     fixture, jen bez spuštěného přístroje. */
  const freshScript = fixtureScript.replace('window.Etalon.data.nastav("uvidel", true);', 'window.Etalon.data.nastav("uvidel", false);');
  const freshPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const freshErrors = [];
  freshPage.on("pageerror", error => freshErrors.push(error.message));
  await freshPage.setContent(html.slice(0, coreEnd + 9) + `<script>${freshScript}</script>` + html.slice(coreEnd + 9));
  await freshPage.locator('[data-ui="vision-ready"]').waitFor({ timeout: 5000 });
  await freshPage.waitForFunction(() => window.PapayaiRuntime?.cti().pripraveno);
  const firstRunRoute = freshPage.locator('section[data-route-id="uvod"]');
  await firstRunRoute.waitFor({ timeout: 5000 });
  assert.equal(await firstRunRoute.getAttribute("data-route-status"), "partial");
  const firstRun = freshPage.getByRole("region", { name: "First run", exact: true });
  assert.equal(await firstRun.isVisible(), true);
  const welcomePanel = firstRun.getByRole("region", { name: "Welcome to Papayai" });
  await freshPage.evaluate(() => window.Etalon.data.nastav("skin", "skin-noc"));
  await freshPage.waitForFunction(() => getComputedStyle(document.querySelector('[aria-label="Welcome to Papayai"]')).backgroundImage.includes("127.09deg"));
  const welcomePanelStyle = await welcomePanel.evaluate(element => ({
    image: getComputedStyle(element).backgroundImage,
    radius: getComputedStyle(element).borderRadius
  }));
  assert.match(welcomePanelStyle.image, /127\.09deg/, `First run uses the pinned Vision Card gradient at night: ${JSON.stringify(welcomePanelStyle)}`);
  assert.equal(welcomePanelStyle.radius, "20px", "First run uses the pinned Vision Card radius");
  assert.equal(await freshPage.getByText("This screen is unavailable in the Vision UI build.").count(), 0);
  assert.equal(await firstRun.getByText("Both numbers can stay empty. Without the balance Runway has nothing to count from, and Settings takes them later.", { exact: true }).count(), 1,
    "first run must say that an empty balance is an answer, not an error");
  await firstRun.getByLabel("Balance, CZK", { exact: true }).fill("180000");
  await firstRun.getByLabel("Personal draw, CZK", { exact: true }).fill("35000");
  await firstRun.getByLabel("Your name", { exact: true }).fill("Vision owner");
  await firstRun.getByRole("button", { name: "Start the device", exact: true }).click();
  await freshPage.waitForFunction(() => window.Etalon.data.db.nastaveni.uvidel === true);
  const startedDevice = await freshPage.evaluate(() => {
    const db = window.Etalon.data.db;
    return {
      zustatek: db.nastaveni.zustatek,
      odber: db.nastaveni.osobniOdber,
      kdy: db.nastaveni.zustatekKdy,
      jmeno: window.Etalon.data.jmenoCloveka(window.Etalon.data.ja())
    };
  });
  assert.equal(startedDevice.zustatek, 180000, "first run must store the balance");
  assert.equal(startedDevice.odber, 35000, "first run must store the personal draw");
  assert.equal(startedDevice.jmeno, "Vision owner", "first run must store the name beside the records");
  assert.match(startedDevice.kdy, /^\d{4}-\d{2}-\d{2}$/,
    "a stored balance must carry the day it was entered, otherwise the note under the field has no date");
  assert.equal(await freshPage.getByRole("region", { name: "Home overview" }).isVisible(), true,
    "starting the device must land on Overview, not on First run again");
  assert.deepEqual(freshErrors, []);
  await freshPage.close();

  assert.deepEqual(signedInErrors, []);
});
