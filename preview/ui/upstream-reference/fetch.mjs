#!/usr/bin/env node
// Stažení připnutého upstream zdroje Vision UI Dashboard React a záznam manifestu.
//
// Proč ruční seznam stránek a ruční průchod importů: referenční stránky
// potřebují jen pět kompozic, ale každá z nich táhne desítky souborů. Ruční
// seznam souborů by tiše zestárl při každé změně upstreamu, proto se importy
// čtou ze staženého textu a chybějící soubor je tvrdá chyba, ne prázdné
// místo na obrazovce.
//
// Co se nikdy nestahuje do cache: cesty, které už jsou ve vendorovaném stromu
// (preview/ui/vendor/vision-ui). Ty se jen změří, aby manifest ukázal, jestli
// se vendorovaná kopie od upstreamu rozešla.

import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";

// Připnuto v docs/rebuild/decisions.md D62/D63. Jiný commit znamená jiný
// vzhled, takže jiná hodnota sem nesmí.
const REPO = "creativetimofficial/vision-ui-dashboard-react";
const COMMIT = "78762699ec3de2882dda9ee9ea3bec164fc94f88";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(HERE, "..", "..", "..");
const CACHE = join(HERE, ".cache");
const CACHE_SRC = join(CACHE, "src");
const VENDORED_ROOT = join(REPO_ROOT, "preview", "ui", "vendor", "vision-ui");

// Kompozice, které slouží jako srovnávací referent pro trasy Papayai.
const PAGE_ENTRIES = [
  "src/layouts/dashboard/index.js",
  "src/layouts/tables/index.js",
  "src/layouts/billing/index.js",
  "src/layouts/profile/index.js",
  "src/layouts/authentication/sign-in/index.js",
];

// Kořeny aliasů jako v preview/ui/build.mjs (baseUrl "src" v jsconfig), plus
// "variables", které upstream sám používá (profile/CarInformations tahá
// "variables/charts"). Bez "variables" by se z něj stal neexistující balíček
// a bundle by spadl až v render.mjs. Co v seznamu není a nezačíná tečkou, je
// balíček z node_modules a nestahuje se.
const ALIAS_ROOTS = ["assets", "components", "context", "examples", "layouts", "variables"];

const SOURCE_EXT = new Set([".js", ".jsx", ".mjs"]);

// Import se hledá jen na začátku řádku. Zakomentovaný import typu
// `// import avatar1 from "..."` tak zůstane stranou a nevyrobí falešnou
// chybu o chybějícím souboru.
const IMPORT_RE = /(?:^|\n)[ \t]*(?:import|export)\s+(?:[^;"']*?\s+from\s+)?["']([^"']+)["']/g;

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function extOf(path) {
  const base = path.slice(path.lastIndexOf("/") + 1);
  const idx = base.lastIndexOf(".");
  return idx > 0 ? base.slice(idx).toLowerCase() : "";
}

function candidatesFor(path) {
  if (extOf(path)) return [path];
  return [path, `${path}.js`, `${path}/index.js`];
}

async function fetchRaw(path) {
  const url = `https://raw.githubusercontent.com/${REPO}/${COMMIT}/${path}`;
  const response = await fetch(url, { redirect: "follow" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`GET ${url} -> ${response.status} ${response.statusText}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  // Prázdné tělo je poškozený přenos, ne prázdný soubor: bez téhle kontroly
  // by se do manifestu dostal nulový otisk a vypadal by jako platný záznam.
  if (buffer.length === 0) throw new Error(`empty body for ${path} at ${COMMIT}`);
  return buffer;
}

// Jeden dotaz na strom commitu dá přesný seznam cest, takže se místo
// hádání přípon rovnou ví, co na commitu existuje. Když API odmítne
// (rate limit), zkusí se kandidáti po jednom a manifest to přizná polem
// resolution, aby se rozdíl nedal přehlédnout.
async function loadTree() {
  const url = `https://api.github.com/repos/${REPO}/git/trees/${COMMIT}?recursive=1`;
  const response = await fetch(url, { headers: { Accept: "application/vnd.github+json" } });
  if (!response.ok) return null;
  const payload = await response.json();
  if (!payload || payload.truncated || !Array.isArray(payload.tree)) return null;
  return new Set(payload.tree.filter(node => node.type === "blob").map(node => node.path));
}

async function resolveUpstream(target, tree) {
  if (tree) {
    for (const candidate of candidatesFor(target)) {
      if (!tree.has(candidate)) continue;
      const buffer = await fetchRaw(candidate);
      if (!buffer) throw new Error(`tree lists ${candidate} but raw returns 404 at ${COMMIT}`);
      return { path: candidate, buffer };
    }
    throw new Error(`missing at ${COMMIT}: ${target}`);
  }
  for (const candidate of candidatesFor(target)) {
    const buffer = await fetchRaw(candidate);
    if (buffer) return { path: candidate, buffer };
  }
  throw new Error(`missing at ${COMMIT}: ${target}`);
}

function importSpecifiers(text) {
  const found = new Set();
  for (const match of text.matchAll(IMPORT_RE)) found.add(match[1]);
  return [...found];
}

function resolveSpecifier(fromPath, spec) {
  if (spec.startsWith("./") || spec.startsWith("../")) {
    return posix.normalize(posix.join(posix.dirname(fromPath), spec));
  }
  const root = spec.split("/")[0];
  if (ALIAS_ROOTS.includes(root)) return `src/${spec}`;
  return null;
}

function packageNameOf(spec) {
  const parts = spec.split("/");
  return spec.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
}

async function main() {
  const tree = await loadTree();
  const resolution = tree ? "git-tree" : "raw-probe";
  await mkdir(CACHE_SRC, { recursive: true });

  const entries = new Map();
  const barePackages = new Set();
  const seen = new Set();
  const queue = [...PAGE_ENTRIES];

  while (queue.length > 0) {
    const target = queue.shift();
    const { path, buffer } = await resolveUpstream(target, tree);
    if (seen.has(path)) continue;
    seen.add(path);

    const vendoredPath = join(VENDORED_ROOT, path);
    const vendored = existsSync(vendoredPath);
    const digest = sha256(buffer);
    const record = { path, bytes: buffer.length, sha256: digest };

    if (vendored) {
      const local = await readFile(vendoredPath);
      record.status = "already-vendored";
      record.vendoredPath = posix.join("preview/ui/vendor/vision-ui", path);
      record.vendoredSha256 = sha256(local);
      record.matchesUpstream = record.vendoredSha256 === digest;
    } else {
      record.status = "fetched";
      const out = join(CACHE_SRC, path);
      await mkdir(dirname(out), { recursive: true });
      await writeFile(out, buffer);
      record.cachePath = posix.join("preview/ui/upstream-reference/.cache/src", path);
      if (SOURCE_EXT.has(extOf(path))) {
        for (const spec of importSpecifiers(buffer.toString("utf8"))) {
          const next = resolveSpecifier(path, spec);
          if (!next) {
            barePackages.add(packageNameOf(spec));
            continue;
          }
          if (!seen.has(next)) queue.push(next);
        }
      }
    }

    entries.set(path, record);
  }

  const sorted = [...entries.values()].sort((a, b) => a.path.localeCompare(b.path));
  const manifest = {
    repo: REPO,
    commit: COMMIT,
    fetchedBy: "preview/ui/upstream-reference/fetch.mjs",
    resolution,
    pageEntries: PAGE_ENTRIES,
    barePackages: [...barePackages].sort(),
    entries: sorted,
  };
  await writeFile(join(CACHE, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);

  const fetched = sorted.filter(entry => entry.status === "fetched");
  const diverged = sorted.filter(entry => entry.status === "already-vendored" && !entry.matchesUpstream);
  console.log(JSON.stringify({
    manifest: "preview/ui/upstream-reference/.cache/manifest.json",
    resolution,
    total: sorted.length,
    fetched: fetched.length,
    alreadyVendored: sorted.length - fetched.length,
    fetchedPaths: fetched.map(entry => entry.path),
    vendoredDivergedFromUpstream: diverged.map(entry => entry.path),
  }, null, 2));
}

main().catch(error => {
  console.error(`fetch.mjs: ${error.message}`);
  process.exit(1);
});
