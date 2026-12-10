/* D86G1 - jednoduchy build. React + CSS do jednoho HTML. */
import { build, context } from "esbuild";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, cpSync, existsSync, rmSync, readdirSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

/* VAPID verejny klic pro web push (D108). Verejny klic neni tajny - je
   distribuovany klientum v bundle, stejne jako publishable anon key v
   src/data/client.js. Privatni JWK zustava v edge function secrets.
   Env VITE_VAPID_PUBLIC_KEY ho muze prebit (napr. rotace bez rebuildu). */
const DEFAULT_VAPID_PUBLIC_KEY = "BHYuLMmFmnqceyduBKs4nLe7xEag-vzLEwQRzFYAAtaP0MO3PWk8GeEc12D4rLrZ4uXKABkRoQL16Y7m1dkSJoo";

const outArg = process.argv.includes("--out")
  ? process.argv[process.argv.indexOf("--out") + 1]
  : "dist";
if (typeof outArg !== "string" || !outArg || outArg.startsWith("--")) {
  throw new Error("Chybi hodnota za --out, napr. --out dist");
}
const OUT = outArg;
const WATCH = process.argv.includes("--watch");
const root = resolve(".");
const dist = resolve(root, OUT);

/* Watch je dev rezim: rychly rebundle bez hash pipeline a SW verzovani,
   produkcni `npm run build` prochazi celym post-processingem jako driv. */
if (WATCH) {
  const ctx = await context({
    entryPoints: [resolve(root, "src/main.jsx")],
    outfile: resolve(dist, "app.js"),
    bundle: true,
    minify: false,
    format: "iife",
    platform: "browser",
    target: ["es2020"],
    define: {
      "process.env.NODE_ENV": '"development"',
      PROCESS_ENV_SUPABASE_URL: JSON.stringify(process.env.VITE_SUPABASE_URL || ""),
      PROCESS_ENV_SUPABASE_ANON_KEY: JSON.stringify(process.env.VITE_SUPABASE_ANON_KEY || ""),
      PROCESS_ENV_VAPID_PUBLIC_KEY: JSON.stringify(process.env.VITE_VAPID_PUBLIC_KEY || DEFAULT_VAPID_PUBLIC_KEY),
    },
    jsx: "automatic",
    loader: { ".js": "jsx", ".jsx": "jsx", ".woff2": "dataurl", ".svg": "dataurl" },
    legalComments: "none",
    external: [],
  });
  await ctx.rebuild();
  /* Dev shell: stabilni jmena app.js/app.css, zadne hashovani - prohlizec
     proste refresne. Bez tohohle dist-dev nemelo vstupni stranku. */
  const devHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Papayai dev</title>
<link rel="stylesheet" href="app.css">
</head>
<body>
<div id="root"></div>
<script src="app.js"></script>
</body>
</html>`;
  writeFileSync(resolve(dist, "index.html"), devHtml);
  const publicDir = resolve(root, "public");
  if (existsSync(publicDir)) cpSync(publicDir, dist, { recursive: true });
  await ctx.watch();
  console.log("watching src/ for changes, serve", dist);
  await new Promise(() => {});
}

/* Chybejici VITE_ promenne se jinak potichu zapekou jako prazdne stringy
   do produkcniho bundle a Supabase sync pak zdrcne funguje (review infra
   low). Lokalne jen varovani - offline build bez backendu je legitimni
   rezim. Na Vercelu (VERCEL=1) je to ale vzdy chyba konfigurace projektu:
   failneme build misto nasazeni rozbité produkce. */
for (const envName of ["VITE_SUPABASE_URL", "VITE_SUPABASE_ANON_KEY"]) {
  if (!process.env[envName]) {
    if (process.env.VERCEL) {
      throw new Error(
        "build failed: " + envName + " is missing in the Vercel project environment - refusing to deploy a build without cloud sync"
      );
    }
    console.warn("build warning: chybi", envName, "- do bundle se zapece prazdny retezec, cloud sync bude vypnuty");
  }
}

/* Cisty dist pred zapisem (review infra): build kopiruje public/ a sam
   zapise vsechno ostatni, takze cokoli, co do dist nepatri, je zbytek
   predchoziho buildu a do deploy artefaktu se nema dostat. rm+mkdir je
   atomicky az vuci tomuto buildu; deploy cte dist az po skonceni. */
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

await build({
  entryPoints: [resolve(root, "src/main.jsx")],
  outdir: dist,
  entryNames: "app",
  chunkNames: "chunks/[name]-[hash]",
  bundle: true,
  minify: true,
  /* ESM + splitting (2026-11-30): route-level lazy chunks z App.jsx.
     Target es2020 pokryva vsechny prohlizece s module support. */
  format: "esm",
  splitting: true,
  platform: "browser",
  target: ["es2020"],
  define: {
    "process.env.NODE_ENV": '"production"',
    PROCESS_ENV_SUPABASE_URL: JSON.stringify(process.env.VITE_SUPABASE_URL || ""),
    PROCESS_ENV_SUPABASE_ANON_KEY: JSON.stringify(process.env.VITE_SUPABASE_ANON_KEY || ""),
    PROCESS_ENV_VAPID_PUBLIC_KEY: JSON.stringify(process.env.VITE_VAPID_PUBLIC_KEY || DEFAULT_VAPID_PUBLIC_KEY),
  },
  jsx: "automatic",
  loader: { ".js": "jsx", ".jsx": "jsx", ".woff2": "dataurl", ".svg": "dataurl" },
  legalComments: "none",
  external: [],
});

const cssPath = resolve(dist, "app.css");
let css = readFileSync(cssPath, "utf8");
/* Zakazane pomlcky - build tvrdě pada (D86G1). */
const bad = /[\u2010-\u2015\u2212]/;
if (bad.test(css)) throw new Error("Zakazana pomlcka v CSS");
const js = readFileSync(resolve(dist, "app.js"), "utf8");
if (bad.test(js)) throw new Error("Zakazana pomlcka v JS");

/* D2026 - content-hash v nazvech assetu. Fixni jmena app.js/app.css se
   v browser cache i v SW precache zasekavala na starych verzich: uzivatele
   videli mix noveho HTML se starym JS. Hashovane nazvy jsou immutable,
   index.html je jedina vymenitelna cast. */
function hashOf(text) {
  return createHash("sha256").update(text).digest("hex").slice(0, 8);
}
const jsName = `app.${hashOf(js)}.js`;
const cssName = `app.${hashOf(css)}.css`;
/* Zaseknuti artefakty predchozich buildu: hashovane soubory jsou immutable,
   takze stare verze jen smazat - nikdy se nerecycluji. */
/* Poradi zapisu je race-safe: nejdriv vzniknou nove hashovane soubory, az pak
   se maze - ctenar na webu vzdycky najde kompletni par index+assety. */
writeFileSync(resolve(dist, jsName), js);
writeFileSync(resolve(dist, cssName), css);
rmSync(resolve(dist, "app.js"), { force: true });
rmSync(resolve(dist, "app.css"), { force: true });
for (const entry of readdirSync(dist)) {
  if (/^app\.[a-f0-9]{8}\.(js|css)$/.test(entry) && entry !== jsName && entry !== cssName) {
    rmSync(resolve(dist, entry), { force: true });
  }
}

/* D94 - staticka PWA: manifest, ikona a service worker z public/ do dist/. */
const publicDir = resolve(root, "public");
if (existsSync(publicDir)) cpSync(publicDir, dist, { recursive: true });
/* M4 PDF scan: pdfjs worker musi byt skutecny staticky asset - esbuild nema
   vite ?url importy, takze worker zkopirujeme z node_modules primo. Verze
   je vzdy parovana s knihovnou, protoze pochazi z tehoz balicku. */
const pdfWorkerSrc = resolve(root, "node_modules/pdfjs-dist/build/pdf.worker.min.mjs");
if (existsSync(pdfWorkerSrc)) {
  cpSync(pdfWorkerSrc, resolve(dist, "pdf.worker.min.mjs"));
}

/* Build metadata pro provozni sondu (deploy-hook-retry): Vercel poskytuje
   VERCEL_GIT_COMMIT_SHA, lokalne fallback na git rev-parse. Meta tag v
   index.html umoznuje overeni produkce proti main bez Vercel API tokenu. */
import { execSync } from "node:child_process";
let buildCommit = process.env.VERCEL_GIT_COMMIT_SHA || process.env.SOURCE_COMMIT_SHA || "";
if (!buildCommit) {
  try {
    buildCommit = execSync("git rev-parse HEAD", { cwd: root, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch { buildCommit = "unknown"; }
}

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#090b10">
<meta name="description" content="Personal work and money dashboard with live market tracking.">
<meta name="build-commit" content="${buildCommit}">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="manifest" href="manifest.json">
<link rel="preconnect" href="https://joibquoxyefqvhfiywem.supabase.co" crossorigin>
<link rel="dns-prefetch" href="https://api.coingecko.com">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="icon-180.png">
<title>Papayai</title>
<link rel="stylesheet" href="${cssName}">
</head>
<body>
<div id="root"><div id="boot-splash" aria-hidden="true">
<style>
/* Boot splash: zobrazi se jen do prvniho React renderu, pak ho shell
   prepise. Driv tu byla cista bila obrazovka 200-500 ms pri studenem startu
   (polish 2026-11-30). Barvy fixni - theme tokeny jeste nejsou aplikovane,
   tmava varianta se vybere podle systemu. */
#boot-splash{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;gap:16px;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;background:#f6f7f9;color:#5b6472}
#boot-splash .boot-logo{width:44px;height:44px;border-radius:12px;background:linear-gradient(135deg,#0a84ff,#30b0c7);animation:bootPulse 1.6s ease-in-out infinite}
#boot-splash .boot-name{font-size:15px;font-weight:600;letter-spacing:0.02em}
@keyframes bootPulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.72;transform:scale(.94)}}
@media (prefers-color-scheme:dark){#boot-splash{background:#16181d;color:#9aa3b2}}
@media (prefers-reduced-motion:reduce){#boot-splash .boot-logo{animation:none}}
</style>
<div class="boot-logo"></div>
<div class="boot-name">Papayai</div>
</div></div>
<script type="module" src="${jsName}"></script>
</body>
</html>`;
writeFileSync(resolve(dist, "index.html"), html);

/* D96 - deterministicky SHA-256 otisk z dist/app.js, dist/app.css a dist/index.html
   pro spolehlivou invalidaci offline cache v dist/sw.js (public/sw.js zustava cisty). */
/* Do otisku patri i zdrojovy sw.js a manifest: zmena jen SW logiky (trim,
   strategie) bez zmeny JS/CSS/HTML by jinak zanechala stejny nazev cache
   a stary SW s rozbitou logikou by prezil nedefinovane (VerifyPwa edge).
   Cte se z public - dist kopie jeste nemusi existovat a stejne je to zdroj. */
const swTemplatePath = resolve(root, "public", "sw.js");
const swTemplate = existsSync(swTemplatePath) ? readFileSync(swTemplatePath, "utf8") : "";
const buildHash = createHash("sha256")
  .update(js)
  .update(css)
  .update(html)
  .update(swTemplate)
  .digest("hex")
  .slice(0, 10);

const distSwPath = resolve(dist, "sw.js");
if (existsSync(distSwPath)) {
  const swSource = readFileSync(distSwPath, "utf8");
  const cachePattern = /const CACHE = "papayai-[^"]+";/;
  if (!cachePattern.test(swSource)) {
    throw new Error("Chybi deklarace CACHE v sw.js");
  }
  let swVersioned = swSource.replace(cachePattern, `const CACHE = "papayai-${buildHash}";`);
  /* Precache shell musi odkazovat na hashovane nazvy, jinak by instalace
     nove verze tahala neexistujici app.js/app.css a addAll by selhal. */
  swVersioned = swVersioned.replaceAll('"./app.js"', `"./${jsName}"`).replaceAll('"./app.css"', `"./${cssName}"`);
  /* Route chunks jsou immutable (content-hash v nazvu) - precache vsechny,
     jinak by offline prvni navigace na lazy route spadla. Cesty relativne
     k scope, stejny tvar jako zbytek SHELL v public/sw.js. */
  const chunkFiles = [];
  const chunksDir = resolve(dist, "chunks");
  if (existsSync(chunksDir)) {
    for (const entry of readdirSync(chunksDir).sort()) {
      if (entry.endsWith(".js")) chunkFiles.push(`"./chunks/${entry}"`);
    }
  }
  const shellLine = `const SHELL = ["./", "./index.html", "./${jsName}", "./${cssName}", "./manifest.json", "./icon.svg", "./icon-192.png"${chunkFiles.length ? ", " + chunkFiles.join(", ") : ""}];`;
  const shellPattern = /const SHELL = \[[^\]]*\];/;
  if (!shellPattern.test(swVersioned)) {
    throw new Error("Chybi deklarace SHELL v sw.js");
  }
  swVersioned = swVersioned.replace(shellPattern, shellLine);
  if (bad.test(swVersioned)) throw new Error("Zakazana pomlcka v sw.js");
  writeFileSync(distSwPath, swVersioned);
}

console.log("build ok:", dist, "cache:", `papayai-${buildHash}`);
