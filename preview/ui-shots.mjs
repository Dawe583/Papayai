#!/usr/bin/env node
/* ROUTE SHOTS. Every registered Vision route is captured at the three
   widths the visual contract names, in both colour schemes, plus the three
   interactive surfaces that no route screenshot can show (a sheet, a
   dialog, a drawer). The run writes PNGs and a manifest.json with the
   measurements that make a shot checkable instead of decorative.

   It builds nothing and asserts nothing. preview/ui-routes-test.cjs owns
   the coverage claim; this harness is the evidence behind it. Run it as:
     node preview/ui-shots.mjs [bundleDir]
   The bundle must already exist, because a harness that builds would
   measure a different artifact than the one the reviewer opened. */

import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";  // load average only
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
/* Playwright is CommonJS in this repo, so a named ESM import of it throws. */
const { chromium } = require("playwright");
const { routeRegistry, resolveRoute } = await import("./ui/route-registry.mjs");

const DEFAULT_BUNDLE_DIR = "/tmp/settings-slice";
/* A literal path, not os.tmpdir(): on macOS the latter is a per-user
   /var/folders directory, and a reviewer told to look in /tmp would find
   nothing there. */
const DEFAULT_SHOTS_DIR = "/tmp/papayai-route-shots";
const BUILD_COMMAND = dir => `PAPAYAI_OUT=${dir} PAPAYAI_UI=vision python3 preview/build.py`;
const PLACEHOLDER_TEXT = "This screen is unavailable in the Vision UI build.";
/* Above this one minute load the machine is busy enough that a route can
   drift past its waitFor timeout and the timings stop meaning anything. */
const MAX_LOAD = 8;
const LOAD_RECHECK_MS = 60000;
const ROUTE_TIMEOUT_MS = 8000;
const SURFACE_TIMEOUT_MS = 5000;
/* Long enough for the React commit and the layout behind it, short enough
   that 258 shots stay inside the timebox. Chart animations are off in the
   app itself, so there is nothing slower to wait for. */
const SETTLE_MS = 100;
/* A layout that overflows only while it is still settling is not a defect;
   preview/ui-routes-test.cjs draws the same line at 300 ms. */
const OVERFLOW_RECHECK_MS = 300;

const WIDTHS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
  /* 1920 je čtvrtá šířka, kterou jmenuje vizuální kontrakt; bez ní
     chybí důkaz pro nejširší stůl, kde se rozvržení láme jinak než na
     1440. Výška 1080 drží stejný poměr jako 1440 x 900. */
  { width: 1920, height: 1080 }
];
const SCHEMES = ["light", "dark"];

/* Each surface is opened the way a person opens it, through a control the
   surface itself renders. Nothing is forced open through React state,
   because a shot of a component that the route never shows would be a
   picture of code, not of the app. */
const SURFACES = [
  {
    name: "annual-sheet",
    route: "kasa",
    /* The Vision reading of the legacy "Year and forecast" plate: twelve
       actual months beside the owner forecast. */
    open: page => page.getByRole("button", { name: "Open annual sheet", exact: true }),
    ready: '[role="dialog"][aria-labelledby="annual-sheet-title"]'
  },
  {
    name: "scenarios",
    route: "vyhled",
    open: page => page.getByRole("button", { name: "Explore scenarios", exact: true }),
    ready: '[role="dialog"][aria-labelledby="runway-scenarios-title"]'
  },
  {
    name: "invoice",
    route: "kasa",
    /* The ledger's own record button needs an issued invoice in the
       current period; the create form is the invoice surface that exists
       for every fixture, so it is the one captured. */
    open: page => page.locator('section[data-route-id="kasa"]').getByRole("button", { name: "New invoice", exact: true }),
    ready: '[role="dialog"][aria-labelledby="invoice-workspace-title"]'
  }
];

/* The shell resolves a hash twice: preview/ui/App.jsx turns the id into the
   label the sidenav uses, and PreviewDashboard resolves that label again.
   Reading the same two steps here keeps `section[data-route-id]` honest
   for the flow routes, where the surface id is not the link id. */
function surfaceIdOf(route) {
  return resolveRoute(route.target || route.label).id;
}

function sha256(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function firstLine(message) {
  return String(message || "").split("\n")[0].trim();
}

/* The fixture has to sit between the data layer and the React bundle:
   after preview/data.js has published window.Etalon, before App.jsx reads
   the account, or it would seed a shell that already rendered signed out. */
function injectFixture(html, fixture) {
  const coreEnd = html.indexOf("</script>");
  if (coreEnd === -1) return null;
  return html.slice(0, coreEnd + 9) + `<script>${fixture}</script>` + html.slice(coreEnd + 9);
}

function routeFixture() {
  /* Signed-in owner, started device, and a fetch stub that answers every
     request locally: no business data leaves the page, and no screenshot
     depends on a server being reachable. The stub is installed before the
     bundle runs so not even the first sync can reach the network. */
  return `
window.Etalon.ucet = Object.assign({}, window.Etalon.ucet, {
  mam: () => true,
  kdo: () => ({ mail: "routes@example.test", uid: "routes-owner", kdy: "2026-10-01" }),
  adresa: () => "https://fixture.supabase.co",
  klic: () => "fixture-key",
  token: () => "fixture-token",
  priRelaci: () => () => {},
  obnov: () => Promise.resolve("ticho")
});
window.Etalon.sklad.stav = () => ({ vazany: true, fronta: 0, kdy: "", bezi: false });
window.Etalon.sklad.zaloha = () => null;
window.Etalon.data.nastav("uvidel", true);
window.fetch = async () => new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
`;
}

async function settle(page, ms = SETTLE_MS) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  if (ms > 0) await page.waitForTimeout(ms);
}

async function measure(page, targetId) {
  return page.evaluate(({ id, placeholderText }) => {
    const section = document.querySelector(`section[data-route-id="${id}"]`);
    const heading = section ? section.querySelector("h1, h2, h3, h4, h5, h6") : null;
    return {
      rendered: Boolean(section),
      heading: heading ? heading.textContent.trim().replace(/\s+/g, " ") : "",
      placeholder: Boolean(section && section.textContent.includes(placeholderText)),
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth
    };
  }, { id: targetId, placeholderText: PLACEHOLDER_TEXT });
}

async function measureSurface(page) {
  return page.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]');
    const heading = dialog ? dialog.querySelector("h1, h2, h3, h4, h5, h6") : null;
    return {
      rendered: Boolean(dialog),
      heading: heading ? heading.textContent.trim().replace(/\s+/g, " ") : "",
      placeholder: false,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth
    };
  });
}

async function visitRoute(page, route) {
  const targetId = surfaceIdOf(route);
  await page.evaluate(id => { window.location.hash = "#" + id; }, route.id);
  /* A missing surface is measured and reported, not thrown: the shot of
     what the route really drew is the evidence worth keeping. */
  await page
    .locator(`section[data-route-id="${targetId}"]`)
    .first()
    .waitFor({ state: "attached", timeout: ROUTE_TIMEOUT_MS })
    .catch(() => {});
  await settle(page);
  return targetId;
}

async function dismissSurfaces(page) {
  await page.keyboard.press("Escape");
  await page.locator('[role="dialog"]').first().waitFor({ state: "hidden", timeout: SURFACE_TIMEOUT_MS }).catch(() => {});
  await settle(page, 0);
}

function flag(flags, key, reason) {
  if (!flags.has(key)) flags.set(key, new Set());
  flags.get(key).add(reason);
}

async function main() {
  const bundleDir = path.resolve(process.argv[2] || DEFAULT_BUNDLE_DIR);
  const bundleIndex = path.join(bundleDir, "index.html");
  if (!fs.existsSync(bundleIndex)) {
    console.error(`ui-shots: no built Vision app at ${bundleIndex}`);
    console.error("Build it first, then run this harness against that directory:");
    console.error(`  ${BUILD_COMMAND(bundleDir)}`);
    process.exitCode = 1;
    return;
  }

  const outDir = path.resolve(process.env.SHOTS_OUT || DEFAULT_SHOTS_DIR);
  fs.mkdirSync(outDir, { recursive: true });
  /* A PNG from an older run would sit beside the fresh ones and look like
     evidence for a route this run never visited, so the shots go. */
  for (const name of fs.readdirSync(outDir)) {
    if (name.endsWith(".png") || name === "manifest.json") fs.rmSync(path.join(outDir, name));
  }

  const startedAt = Date.now();
  const load = { before: os.loadavg()[0], waited: false, after: os.loadavg()[0] };
  if (load.before > MAX_LOAD) {
    /* One re-check is cheap and often enough; a retry loop would turn a
       busy machine into a harness that never finishes. */
    await new Promise(resolve => setTimeout(resolve, LOAD_RECHECK_MS));
    load.waited = true;
    load.after = os.loadavg()[0];
  }

  const html = fs.readFileSync(bundleIndex, "utf8");
  const fixtureHtml = injectFixture(html, routeFixture());
  if (!fixtureHtml) {
    console.error("ui-shots: the built app has no inline core script to inject the fixture into");
    process.exitCode = 1;
    return;
  }

  const shots = [];
  const flags = new Map();
  const notCaptured = [];
  const timings = {};
  const pageErrors = [];
  /* Proof that the fetch stub held: every http(s) request the browser made
     is listed, so "no business data left the page" is measured, not
     promised. The fixture answers in page before the network is reached. */
  const networkHits = [];
  let browser = null;

  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    page.on("pageerror", error => pageErrors.push(firstLine(error.message)));
    page.on("request", request => {
      const url = request.url();
      if (url.startsWith("http://") || url.startsWith("https://")) networkHits.push(url);
    });

    const setupStart = Date.now();
    await page.setContent(fixtureHtml);
    await page.locator('[data-ui="vision-ready"]').waitFor({ timeout: 15000 });
    await page.waitForFunction(() => window.PapayaiRuntime?.cti().pripraveno, null, { timeout: 15000 });
    await page.evaluate(() => document.fonts.ready);
    /* Seeded records go through the real data API so the screens render
       the shapes they will meet in use. Proposals and promises have no
       creator in preview/data.js and are not validated on write, so they
       are pushed inside one zmen() call, the same way the route test does. */
    await page.evaluate(() => {
      const D = window.Etalon.data;
      const today = D.den(D.dnes());
      const client = D.novyKlient({ jmeno: "Routes Studio", stav: "klient" });
      const lead = D.novyKlient({ jmeno: "Routes Lead", stav: "lead" });
      const done = D.novaZakazka({ klient: client, nazev: "Routes web", typ: "Web", cena: 60000, odhad: 0, termin: "", dalsiKrok: "", kdo: D.ja() });
      D.novaZakazka({ klient: lead, nazev: "Routes care", typ: "Péče", cena: 24000, odhad: 0, termin: today, dalsiKrok: "", kdo: D.ja() });
      /* A job only becomes invoiceable at handover, and the invoice ledger
         and the report screen need an issued invoice to have anything to
         draw, so the first job walks its own phase ladder. */
      for (let step = 0; step < 8 && D.posunFazi(done, 1) !== "handover"; step += 1) {
        /* walk the ladder one phase at a time; bounded so a renamed phase
           cannot spin here */
      }
      D.fakturuj(done, "2026-101");
      D.novyZapis("Routes note", "ručně");
      D.zmen(db => {
        db.nastaveni.zustatek = 180000;
        db.nastaveni.zustatekKdy = today;
        db.nastaveni.osobniOdber = 35000;
        db.nastaveni.cenik = { Web: 60000, "Péče": 24000 };
        db.nabidky.push({ id: "routes-proposal", klient: client, cena: 60000, stav: "odeslaná", odeslano: today, odpoved: "", duvod: "", polozky: [], kdo: D.ja() });
        db.sliby.push({ id: "routes-promise", text: "Routes promise", kdo: D.ja(), termín: today, splneno: false, klient: client });
      });
    });
    await page.waitForFunction(() => window.PapayaiRuntime.cti().pripraveno);
    timings.setup = Date.now() - setupStart;

    const routesStart = Date.now();
    const perCombo = [];
    for (const scheme of SCHEMES) {
      /* The shell reads the scheme through prefers-color-scheme unless a
         skin is stored, and the fixture leaves the skin at auto, so this is
         the one switch that reaches the theme. */
      await page.emulateMedia({ colorScheme: scheme });
      for (const { width, height } of WIDTHS) {
        const comboStart = Date.now();
        await page.setViewportSize({ width, height });
        await settle(page, 200);
        for (const route of routeRegistry) {
          const targetId = await visitRoute(page, route);
          let state = await measure(page, targetId);
          if (state.scrollWidth > state.innerWidth + 1) {
            await page.waitForTimeout(OVERFLOW_RECHECK_MS);
            state = await measure(page, targetId);
          }
          const file = `${route.id}@${width}-${scheme}.png`;
          const buffer = await page.screenshot({
            path: path.join(outDir, file),
            fullPage: true,
            animations: "disabled",
            caret: "hide"
          });
          const overflow = state.scrollWidth > state.innerWidth + 1;
          const errors = [...pageErrors];
          shots.push({
            kind: "route",
            route: route.id,
            width,
            scheme,
            file,
            routeTarget: targetId,
            registryStatus: route.status,
            heading: state.heading,
            placeholder: state.placeholder,
            scrollWidth: state.scrollWidth,
            innerWidth: state.innerWidth,
            overflow,
            pageErrors: errors,
            sha256: sha256(buffer)
          });
          if (!state.rendered) flag(flags, route.id, `${width}/${scheme}: no surface for ${targetId}`);
          if (overflow) flag(flags, route.id, `${width}/${scheme}: document scrolls sideways`);
          if (state.placeholder) flag(flags, route.id, `${width}/${scheme}: unavailable placeholder`);
          if (errors.length) flag(flags, route.id, `${width}/${scheme}: ${errors[0]}`);
        }
        perCombo.push({ scheme, width, ms: Date.now() - comboStart });
      }
    }
    timings.routes = Date.now() - routesStart;
    timings.combos = perCombo;

    const surfacesStart = Date.now();
    for (const scheme of SCHEMES) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const { width, height } of WIDTHS) {
        await page.setViewportSize({ width, height });
        await settle(page, 200);
        for (const surface of SURFACES) {
          const host = resolveRoute(surface.route);
          const targetId = await visitRoute(page, host);
          const file = `surface-${surface.name}@${width}-${scheme}.png`;
          let reason = "";
          try {
            await surface.open(page).first().click({ timeout: SURFACE_TIMEOUT_MS });
            await page.locator(surface.ready).first().waitFor({ state: "visible", timeout: SURFACE_TIMEOUT_MS });
          } catch (error) {
            reason = firstLine(error.message);
          }
          if (reason) {
            /* An empty frame in place of an unopened surface would be a
               screenshot that claims something the run never saw. */
            notCaptured.push({ kind: "surface", surface: surface.name, route: surface.route, width, scheme, reason });
            await dismissSurfaces(page);
            continue;
          }
          await settle(page, 200);
          const state = await measureSurface(page);
          /* A dialog and a bottom sheet are fixed overlays: a full page
             shot would stretch the page behind them and push the surface
             to the top of a tall image. The viewport is the surface. */
          const buffer = await page.screenshot({ path: path.join(outDir, file), animations: "disabled", caret: "hide" });
          const overflow = state.scrollWidth > state.innerWidth + 1;
          const errors = [...pageErrors];
          shots.push({
            kind: "surface",
            surface: surface.name,
            route: surface.route,
            width,
            scheme,
            file,
            routeTarget: targetId,
            registryStatus: host.status,
            heading: state.heading,
            placeholder: state.placeholder,
            scrollWidth: state.scrollWidth,
            innerWidth: state.innerWidth,
            overflow,
            pageErrors: errors,
            sha256: sha256(buffer)
          });
          if (!state.rendered) flag(flags, `surface-${surface.name}`, `${width}/${scheme}: no dialog element`);
          if (overflow) flag(flags, `surface-${surface.name}`, `${width}/${scheme}: document scrolls sideways`);
          if (errors.length) flag(flags, `surface-${surface.name}`, `${width}/${scheme}: ${errors[0]}`);
          await dismissSurfaces(page);
        }
      }
    }
    timings.surfaces = Date.now() - surfacesStart;
  } finally {
    /* The browser must not outlive the run, including after a throw: a
       leftover Chromium holds the bundle open and skews the next timing. */
    if (browser) await browser.close().catch(() => {});
  }

  timings.total = Date.now() - startedAt;
  const slowestCombo = [...timings.combos].sort((a, b) => b.ms - a.ms)[0];

  const manifest = {
    harness: "preview/ui-shots.mjs",
    generatedAt: new Date().toISOString(),
    bundle: bundleIndex,
    outDir,
    widths: WIDTHS.map(entry => entry.width),
    schemes: SCHEMES,
    routes: routeRegistry.map(route => ({ id: route.id, target: surfaceIdOf(route), status: route.status })),
    surfaces: SURFACES.map(surface => ({ name: surface.name, route: surface.route })),
    load,
    network: { requests: networkHits.length, sample: [...new Set(networkHits)].slice(0, 5) },
    timings,
    counts: {
      routes: routeRegistry.length,
      surfaces: SURFACES.length,
      shots: shots.length,
      notCaptured: notCaptured.length
    },
    shots,
    notCaptured
  };
  fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");

  const lines = [];
  lines.push(`ui-shots: ${shots.length} PNG in ${outDir}`);
  lines.push(`bundle: ${bundleIndex}`);
  lines.push(`manifest: ${path.join(outDir, "manifest.json")}`);
  for (const { width } of WIDTHS) {
    lines.push(`  width ${width}: ${shots.filter(shot => shot.width === width).length} shots`);
  }
  for (const scheme of SCHEMES) {
    lines.push(`  scheme ${scheme}: ${shots.filter(shot => shot.scheme === scheme).length} shots`);
  }
  lines.push(`  routes ${routeRegistry.length}, surfaces ${SURFACES.length}, not captured ${notCaptured.length}`);
  if (slowestCombo) lines.push(`  slowest: ${slowestCombo.scheme} at ${slowestCombo.width} (${(slowestCombo.ms / 1000).toFixed(1)} s)`);
  lines.push(`  total: ${(timings.total / 1000).toFixed(1)} s${timings.total > 240000 ? " (over the 4 minute box)" : ""}`);
  if (load.waited) {
    lines.push(`  load average ${load.before.toFixed(2)} above ${MAX_LOAD}: waited 60 s once, then ${load.after.toFixed(2)}; the run continued on a busy machine`);
  }
  lines.push(`  network: ${networkHits.length} http(s) request(s) left the page`);
  if (flags.size) {
    lines.push("flagged:");
    for (const [key, reasons] of flags) lines.push(`  ${key}: ${[...reasons].join("; ")}`);
  } else {
    lines.push("flagged: nothing");
  }
  for (const entry of notCaptured) {
    lines.push(`not captured: surface ${entry.surface} on ${entry.route} at ${entry.width}/${entry.scheme}: ${entry.reason}`);
  }
  console.log(lines.join("\n"));
}

await main();
