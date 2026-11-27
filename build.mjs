/* D86G1 - jednoduchy build. React + CSS do jednoho HTML. */
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, cpSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const OUT = process.argv.includes("--out")
  ? process.argv[process.argv.indexOf("--out") + 1]
  : "dist";
const root = resolve(".");
const dist = resolve(root, OUT);

await build({
  entryPoints: [resolve(root, "src/main.jsx")],
  outfile: resolve(dist, "app.js"),
  bundle: true,
  minify: true,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  define: {
    "process.env.NODE_ENV": '"production"',
    PROCESS_ENV_SUPABASE_URL: JSON.stringify(process.env.VITE_SUPABASE_URL || ""),
    PROCESS_ENV_SUPABASE_ANON_KEY: JSON.stringify(process.env.VITE_SUPABASE_ANON_KEY || ""),
    PROCESS_ENV_VAPID_PUBLIC_KEY: JSON.stringify(process.env.VITE_VAPID_PUBLIC_KEY || ""),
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
writeFileSync(cssPath, css);

/* D94 - staticka PWA: manifest, ikona a service worker z public/ do dist/. */
const publicDir = resolve(root, "public");
if (existsSync(publicDir)) cpSync(publicDir, dist, { recursive: true });

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#090b10">
<meta name="description" content="Personal work and money dashboard with live market tracking.">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="manifest" href="/manifest.json">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icon-180.png">
<title>Papayai</title>
<link rel="stylesheet" href="app.css">
</head>
<body>
<div id="root"></div>
<script src="app.js"></script>
</body>
</html>`;
writeFileSync(resolve(dist, "index.html"), html);

/* D96 - deterministicky SHA-256 otisk z dist/app.js, dist/app.css a dist/index.html
   pro spolehlivou invalidaci offline cache v dist/sw.js (public/sw.js zustava cisty). */
const buildHash = createHash("sha256")
  .update(js)
  .update(css)
  .update(html)
  .digest("hex")
  .slice(0, 10);

const distSwPath = resolve(dist, "sw.js");
if (existsSync(distSwPath)) {
  const swSource = readFileSync(distSwPath, "utf8");
  const cachePattern = /const CACHE = "papayai-[^"]+";/;
  if (!cachePattern.test(swSource)) {
    throw new Error("Chybi deklarace CACHE v sw.js");
  }
  const swVersioned = swSource.replace(cachePattern, `const CACHE = "papayai-${buildHash}";`);
  if (bad.test(swVersioned)) throw new Error("Zakazana pomlcka v sw.js");
  writeFileSync(distSwPath, swVersioned);
}

console.log("build ok:", dist, "cache:", `papayai-${buildHash}`);
