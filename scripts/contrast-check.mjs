#!/usr/bin/env node
/* Kontrastni brana design systemu: parsuje tokeny z tokens.css a themes.css,
   resolvuje var() a pocita WCAG 2.1 kontrast pro zakladni par textu a UI.
   Exit 1 pri kazdem FAIL. Bez browseru, deterministicke. */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

/* Jednoduche CSS bloky. Media wrappery se ignoruji, protoze nemaji tokeny;
   vnorene selektory uvnitr media se parsuji jako samostatne bloky. */
function blocks(css) {
  const out = [];
  /* Komentare pred selektorem jinak zustanou v match[1] a rozbiji presne
     porovnani (":root", "[data-theme=...]") - proto je nejdriv odstranime. */
  const source = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let match;
  while ((match = re.exec(source))) {
    const selector = match[1].trim().replace(/\s+/g, " ");
    const vars = {};
    for (const declaration of match[2].split(";")) {
      const index = declaration.indexOf(":");
      if (index < 0) continue;
      const name = declaration.slice(0, index).trim();
      const value = declaration.slice(index + 1).trim();
      if (name.startsWith("--")) vars[name] = value;
    }
    if (Object.keys(vars).length) out.push({ selector, vars });
  }
  return out;
}

const tokenBlocks = blocks(read("src/styles/tokens.css"));
const themeBlocks = blocks(read("src/styles/themes.css"));
const allBlocks = [...tokenBlocks, ...themeBlocks];

function collect(predicate) {
  const merged = {};
  for (const block of allBlocks) {
    if (predicate(block.selector)) Object.assign(merged, block.vars);
  }
  return merged;
}

function paletteScopes() {
  const scopes = [];
  const darkBase = collect((s) => s === ":root");
  const lightBase = collect((s) => s === '[data-theme="light"]');
  /* Prepinace rezimu na konci themes.css (--on-danger) plati pro vsechny
     palety daneho rezimu, takze je nutne je do scope promitnout. */
  const darkMode = collect((s) => s === '[data-theme="dark"]' || s === '[data-palette][data-theme="dark"]');
  scopes.push({ name: "cupertino dark", vars: { ...darkBase, ...darkMode } });
  scopes.push({ name: "cupertino light", vars: { ...darkBase, ...lightBase } });
  const palettes = [...new Set(
    themeBlocks
      .map((b) => (/^\[data-palette="([^"]+)"\](?:\[data-theme="light"\])?$/.exec(b.selector) || [])[1])
      .filter(Boolean)
  )];
  for (const palette of palettes) {
    const dark = collect((s) => s === `[data-palette="${palette}"]`);
    const light = collect((s) => s === `[data-palette="${palette}"][data-theme="light"]`);
    /* Svetla varianta dedi :root aliasy (--error: var(--danger)), ktere sama
       neprepisuje - bez darkBase by zustaly neresolvovane. */
    scopes.push({ name: `${palette} dark`, vars: { ...darkBase, ...dark, ...darkMode } });
    scopes.push({ name: `${palette} light`, vars: { ...darkBase, ...lightBase, ...light } });
  }
  return scopes;
}

/* var() retezove resolvovani s fallbackem. */
function resolveValue(name, vars, depth = 0) {
  if (depth > 12) return null;
  const raw = vars[name];
  if (raw === undefined) return null;
  const whole = /^var\((--[a-z0-9-]+)(?:,\s*([^)]+))?\)$/i.exec(raw.trim());
  if (whole) {
    const resolved = resolveValue(whole[1], vars, depth + 1);
    if (resolved !== null) return resolved;
    return whole[2] ? whole[2].trim() : null;
  }
  return raw;
}

function parseColor(value) {
  if (!value) return null;
  const text = String(value).trim();
  let match = /^#([0-9a-f]{3,8})$/i.exec(text);
  if (match) {
    let hex = match[1];
    if (hex.length === 3 || hex.length === 4) hex = hex.split("").map((c) => c + c).join("");
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
    return { r, g, b, a };
  }
  match = /^rgba?\(([^)]+)\)$/i.exec(text);
  if (match) {
    const parts = match[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    if (parts.length >= 3 && parts.slice(0, 3).every(Number.isFinite)) {
      return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
    }
  }
  if (text === "white") return { r: 255, g: 255, b: 255, a: 1 };
  if (text === "black") return { r: 0, g: 0, b: 0, a: 1 };
  return null;
}

function composite(fg, bg) {
  if (fg.a >= 1) return fg;
  const a = fg.a;
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
    a: 1,
  };
}

function luminance(color) {
  const channel = (value) => {
    const v = value / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
}

function contrast(fgValue, bgValue, vars) {
  const fgRaw = parseColor(resolveValue(fgValue, vars));
  const bgRaw = parseColor(resolveValue(bgValue, vars));
  if (!fgRaw || !bgRaw) return null;
  const bg = bgRaw.a < 1 ? composite(bgRaw, { r: 0, g: 0, b: 0, a: 1 }) : bgRaw;
  const fg = composite(fgRaw, bg);
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  return Math.round(ratio * 100) / 100;
}

const TEXT_PAIRS = [
  ["--text", "--bg"], ["--text", "--surface"],
  ["--text-2", "--bg"], ["--text-2", "--surface"],
  ["--text-3", "--bg"], ["--text-3", "--surface"], ["--text-3", "--surface-2"], ["--text-3", "--surface-3"],
  ["--text-meta", "--bg"], ["--text-meta", "--surface"], ["--text-meta", "--surface-3"],
  ["--on-accent", "--accent"], ["--on-danger", "--danger"],
  ["--accent-text", "--surface"],
];
const UI_PAIRS = [
  ["--danger", "--bg"], ["--warning", "--bg"], ["--success", "--bg"], ["--accent", "--bg"],
];

/* Maticovy rezim: 6 palet x dark/light. Textove dvojice potrebuji 4.5:1,
   ramecky/akcenty jako UI 3:1. Border a accent-soft jsou dekorativni vrstvy
   (translucentni 8-40 %), u nich 3:1 nedava smysl - dokumentovana vyjimka. */
const MATRIX_TEXT_PAIRS = [
  ["--text", "--bg"], ["--text", "--surface"], ["--text", "--surface-2"], ["--text", "--surface-3"],
  ["--text-2", "--surface"], ["--text-2", "--surface-2"], ["--text-2", "--surface-3"],
  ["--text-3", "--surface"], ["--text-3", "--surface-2"], ["--text-3", "--surface-3"],
  ["--text-meta", "--surface"], ["--text-meta", "--surface-2"], ["--text-meta", "--surface-3"],
  ["--on-accent", "--accent"], ["--on-danger", "--danger"],
  ["--accent-text", "--surface"], ["--accent-text", "--surface-2"], ["--accent-text", "--surface-3"],
  /* Semanticke stavy jako TEXT (badges, pills, record stitky) - od vlny
     2026-12-09 light palety nesou ztmavene hodnoty, ktere drzi 4.5:1 i na
     surface-3. UI pouziti (ikony, grafy) tim splnuje 3:1 automaticky. */
  ["--danger", "--surface"], ["--danger", "--surface-2"], ["--danger", "--surface-3"],
  ["--warning", "--surface"], ["--warning", "--surface-2"], ["--warning", "--surface-3"],
  ["--success", "--surface"], ["--success", "--surface-2"], ["--success", "--surface-3"],
];
const MATRIX_UI_PAIRS = [
  ["--accent", "--surface"], ["--accent", "--surface-3"], ["--accent", "--bg"],
  ["--success", "--surface"], ["--success", "--surface-3"], ["--warning", "--surface"],
  ["--warning", "--surface-3"], ["--error", "--surface"], ["--error", "--surface-3"],
  ["--focus", "--surface"], ["--focus", "--bg"],
];
const MATRIX_EXCEPTIONS = new Set(["--border", "--accent-soft"]);

function runDefault() {
  let failures = 0;
  console.log("palette/mode            fg              bg              ratio  min  result");
  for (const scope of paletteScopes()) {
    for (const [fg, bg] of TEXT_PAIRS) {
      const ratio = contrast(fg, bg, scope.vars);
      if (ratio === null) continue;
      const ok = ratio >= 4.5;
      if (!ok) failures++;
      if (!ok) console.log(`${scope.name.padEnd(22)} ${fg.padEnd(15)} ${bg.padEnd(15)} ${String(ratio).padEnd(6)} 4.5  ${ok ? "PASS" : "FAIL"}`);
    }
    for (const [fg, bg] of UI_PAIRS) {
      const ratio = contrast(fg, bg, scope.vars);
      if (ratio === null) continue;
      const ok = ratio >= 3;
      if (!ok) failures++;
      if (!ok) console.log(`${scope.name.padEnd(22)} ${fg.padEnd(15)} ${bg.padEnd(15)} ${String(ratio).padEnd(6)} 3.0  ${ok ? "PASS" : "FAIL"}`);
    }
  }
  console.log(failures === 0 ? "contrast: all pairs pass" : `contrast: ${failures} failing pair(s)`);
  process.exit(failures === 0 ? 0 : 1);
}

function runMatrix() {
  let failures = 0;
  const header = "palette/mode".padEnd(22) + "fg".padEnd(15) + "bg".padEnd(13) + "ratio".padEnd(7) + "min".padEnd(5) + "result";
  console.log(header);
  for (const scope of paletteScopes()) {
    const rows = [
      ...MATRIX_TEXT_PAIRS.map(([fg, bg]) => [fg, bg, 4.5]),
      ...MATRIX_UI_PAIRS.map(([fg, bg]) => [fg, bg, 3]),
      ["--border", "--surface", 3, true],
      ["--accent-soft", "--surface", 3, true],
    ];
    for (const [fg, bg, min, exception = false] of rows) {
      const ratio = contrast(fg, bg, scope.vars);
      if (ratio === null) {
        failures++;
        console.log(`${scope.name.padEnd(22)} ${fg.padEnd(15)} ${bg.padEnd(13)} ${"n/a".padEnd(7)} ${String(min).padEnd(5)} FAIL (unresolved)`);
        continue;
      }
      const documented = exception && MATRIX_EXCEPTIONS.has(fg);
      const ok = documented || ratio >= min;
      if (!ok) failures++;
      const label = documented ? "SKIP (decorative exception)" : ok ? "PASS" : "FAIL";
      console.log(`${scope.name.padEnd(22)} ${fg.padEnd(15)} ${bg.padEnd(13)} ${String(ratio).padEnd(7)} ${String(min).padEnd(5)} ${label}`);
    }
  }
  console.log(failures === 0 ? "contrast matrix: all pairs pass" : `contrast matrix: ${failures} failing pair(s)`);
  process.exit(failures === 0 ? 0 : 1);
}

if (process.argv.slice(2).includes("--matrix")) runMatrix();
else runDefault();
