#!/usr/bin/env node
// Sestaví pět referenčních stránek Vision UI do jednoho samostatného HTML
// a v prohlížeči ověří, že se opravdu vykreslily.
//
// Proč samostatné HTML a ne dev server: referent se porovnává s appkou ručně
// očima i snímkem, takže soubor musí jít otevřít bez sítě. Proto se každý
// obrázek a font vkládá jako data URL a v prohlížeči se nesmí objevit jediný
// požadavek mimo file:, data: a blob:.

import { build } from "esbuild";
import { existsSync, statSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(HERE, "..", "..", "..");
const CACHE = join(HERE, ".cache");
const CACHE_SRC = join(CACHE, "src");
const VENDORED_ROOT = join(REPO_ROOT, "preview", "ui", "vendor", "vision-ui");
const SHIMS = join(HERE, "shims");
const OUT_DIR = "/tmp/papayai-upstream-reference";
const BUILD_DIR = join(OUT_DIR, ".build");

// Markery jsou texty, které upstream opravdu vykresluje; ověřeno čtením
// stažených souborů, ne odhadem. Shoda je case-insensitive, protože
// PlatformSettings má v DOM "platform settings" a kapitalizuje až CSS.
const PAGES = [
  { page: "dashboard", entry: "layouts/dashboard", marker: "Sales Overview" },
  { page: "tables", entry: "layouts/tables", marker: "Authors table" },
  { page: "billing", entry: "layouts/billing", marker: "Payment Method" },
  { page: "profile", entry: "layouts/profile", marker: "platform settings" },
  { page: "sign-in", entry: "layouts/authentication/sign-in", marker: "Nice to see you!" },
];

// Stejné kořeny aliasů jako preview/ui/build.mjs, plus "variables", které
// upstream používá díky baseUrl "src" v jsconfig.
const ALIAS_ROOTS = ["assets", "components", "context", "examples", "layouts", "variables"];
// Konec cesty nebo lomítko: upstream importuje i holé "context".
const ALIAS_RE = new RegExp(`^(${ALIAS_ROOTS.join("|")})(/|$)`);
const LOADERS = {
  ".js": "jsx",
  ".jsx": "jsx",
  ".css": "css",
  ".png": "dataurl",
  ".jpg": "dataurl",
  ".jpeg": "dataurl",
  ".gif": "dataurl",
  ".svg": "dataurl",
  ".woff": "dataurl",
  ".woff2": "dataurl",
};

function extOf(path) {
  const base = path.slice(path.lastIndexOf("/") + 1);
  const idx = base.lastIndexOf(".");
  return idx > 0 ? base.slice(idx).toLowerCase() : "";
}

function candidates(path) {
  if (extOf(path)) return [path];
  return [path, `${path}.js`, `${path}/index.js`];
}

// Vendorovaný strom má přednost před cache: jeho typography.css je záměrně
// prázdný, kdežto upstream kopie na tom místě importuje font z CDN. Kdyby
// vyhrála cache, vznikl by v HTML požadavek na cizí server.
function resolveAlias(spec, importer) {
  for (const root of [VENDORED_ROOT, CACHE_SRC]) {
    // isFile, ne jen existence: bez toho by "assets/theme" prošlo jako složka
    // a esbuild by spadl až na "is a directory".
    for (const candidate of candidates(join(root, "src", spec))) {
      if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
    }
  }
  throw new Error(`alias "${spec}" z ${importer} není ani ve vendorovaném stromu, ani v cache. Spusť fetch.mjs.`);
}

const aliasPlugin = {
  name: "vision-alias",
  setup(pluginBuild) {
    pluginBuild.onResolve({ filter: ALIAS_RE }, args => ({
      path: resolveAlias(args.path, args.importer),
    }));
    pluginBuild.onResolve({ filter: /^react-router-dom$/ }, () => ({ path: join(SHIMS, "react-router-dom.jsx") }));
    pluginBuild.onResolve({ filter: /^uuid$/ }, () => ({ path: join(SHIMS, "uuid.js") }));
    pluginBuild.onResolve({ filter: /^@mui\/material\/Icon$/ }, () => ({ path: join(SHIMS, "material-icon.jsx") }));
  },
};

function entrySource(page) {
  return `
import React from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import theme from "assets/theme";
import { VisionUIControllerProvider } from "context";
import { MemoryRouter } from "react-router-dom";
import Page from "${page.entry}";

const root = createRoot(document.getElementById("root"));
root.render(
  <MemoryRouter>
    <VisionUIControllerProvider>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Page />
      </ThemeProvider>
    </VisionUIControllerProvider>
  </MemoryRouter>
);
`;
}

function htmlFor(page, script, style) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Vision UI reference: ${page.page}</title>
<style>${style}</style>
</head>
<body>
<div id="root"></div>
<script>${script}</script>
</body>
</html>
`;
}

async function assertCacheComplete() {
  const manifestPath = join(CACHE, "manifest.json");
  if (!existsSync(manifestPath)) throw new Error("chybí .cache/manifest.json, spusť nejdřív fetch.mjs");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const missing = [];
  for (const entry of manifest.entries) {
    const local = entry.status === "fetched" ? join(CACHE_SRC, entry.path) : join(REPO_ROOT, entry.vendoredPath);
    if (!existsSync(local)) missing.push(entry.path);
  }
  if (missing.length > 0) throw new Error(`cache je neúplná, chybí ${missing.length} souborů (první: ${missing[0]}), spusť fetch.mjs`);
  return manifest;
}

async function buildPage(page) {
  const outfile = join(BUILD_DIR, `${page.page}.js`);
  await build({
    stdin: { contents: entrySource(page), resolveDir: join(CACHE_SRC, "src"), sourcefile: "reference-entry.jsx", loader: "jsx" },
    outfile,
    bundle: true,
    format: "iife",
    platform: "browser",
    target: ["es2020"],
    define: { "process.env.NODE_ENV": "\"production\"" },
    jsx: "automatic",
    loader: LOADERS,
    legalComments: "none",
    logLevel: "silent",
    plugins: [aliasPlugin],
  });

  const script = await readFile(outfile, "utf8");
  const cssPath = join(BUILD_DIR, `${page.page}.css`);
  const style = existsSync(cssPath)
    ? (await readFile(cssPath, "utf8")).replaceAll("Plus Jakarta Sans Variable", "Plus Jakarta Display")
    : "";
  const htmlPath = join(OUT_DIR, `${page.page}.html`);
  const html = htmlFor(page, script, style);
  await writeFile(htmlPath, html);
  return { htmlPath, bytes: Buffer.byteLength(html) };
}

function loadAverage() {
  return os.loadavg()[0];
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function verify(pages) {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  const results = [];
  try {
    for (const item of pages) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 1200 } });
      const page = await context.newPage();
      const pageErrors = [];
      const consoleErrors = [];
      const externalRequests = [];
      page.on("pageerror", error => pageErrors.push(error.message));
      page.on("console", message => {
        if (message.type() === "error") consoleErrors.push(message.text());
      });
      await page.route(/^https?:/, route => {
        externalRequests.push(route.request().url());
        return route.abort();
      });

      let markerFound = false;
      let markerError = null;
      let iconReport = { count: 0, unresolved: [] };
      try {
        await page.goto(`file://${item.htmlPath}`, { waitUntil: "load", timeout: 30000 });
        await page.waitForFunction(
          text => document.body.innerText.toLowerCase().includes(text.toLowerCase()),
          item.marker,
          { timeout: 20000 }
        );
        markerFound = true;
        iconReport = await page.evaluate(() => {
          const icons = [...document.querySelectorAll(".material-icons-round")];
          return {
            count: icons.length,
            unresolved: icons.filter(icon => icon.tagName.toLowerCase() !== "svg" || icon.textContent.trim())
              .map(icon => icon.textContent.trim() || icon.tagName.toLowerCase())
          };
        });
      } catch (error) {
        markerError = error.message.split("\n")[0];
      }
      await context.close();
      results.push({
        page: item.page,
        html: item.htmlPath,
        bytes: item.bytes,
        marker: item.marker,
        markerFound,
        markerError,
        iconReport,
        pageErrors,
        consoleErrors,
        externalRequests,
      });
    }
  } finally {
    await browser.close();
  }
  return results;
}

async function main() {
  const manifest = await assertCacheComplete();
  await mkdir(BUILD_DIR, { recursive: true });

  const built = [];
  for (const page of PAGES) {
    const result = await buildPage(page);
    built.push({ ...page, ...result });
  }

  const load = loadAverage();
  if (load > 8) {
    // Jeden prohlížeč navíc by na tomhle stroji sebral všechno ostatní práci,
    // proto se čeká jedno kolo a pak se to řekne, místo aby se měřilo špatně.
    await sleep(60000);
    if (loadAverage() > 8) {
      console.log(JSON.stringify({
        verification: "skipped-load-average",
        loadAverage: Number(loadAverage().toFixed(2)),
        pages: built.map(item => ({ page: item.page, html: item.htmlPath, bytes: item.bytes })),
      }, null, 2));
      process.exit(2);
    }
  }

  const results = await verify(built);
  console.log(JSON.stringify({ commit: manifest.commit, verification: "playwright", pages: results }, null, 2));
  const failed = results.filter(result => !result.markerFound || result.iconReport.count === 0 || result.iconReport.unresolved.length > 0 || result.pageErrors.length > 0 || result.externalRequests.length > 0);
  if (failed.length > 0) process.exit(1);
}

main().catch(error => {
  console.error(`render.mjs: ${error.message}`);
  process.exit(1);
});
