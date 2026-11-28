/* D99 - Testy multi-theme systemu, migrace preferenci, HSL kontroly bez zelene a MUI theme. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import {
  APPEARANCE_KEY,
  CORNER_OPTIONS,
  DEFAULT_APPEARANCE,
  DENSITY_OPTIONS,
  FONT_OPTIONS,
  MODE_OPTIONS,
  PALETTES,
  SURFACE_OPTIONS,
  THEME_EVENT,
  THEME_KEY,
  applyAppearanceToDom,
  buildAppThemeOptions,
  getThemeColor,
  normalizeAppearance,
  readAppearance,
  resetAppearance,
  resolveMode,
  writeAppearance,
} from "./themeData.js";

const require = createRequire(import.meta.url);
const { createTheme } = require("@mui/material/styles");

function hexToHsl(hex) {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : clean;
  const num = Number.parseInt(full, 16);
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  return { h, s, l };
}

function makeMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => {
      map.set(key, String(value));
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

test("PALETTES exposes all 6 curated palettes with complete dark and light token sets", () => {
  assert.equal(PALETTES.length, 6);
  const ids = PALETTES.map((p) => p.id);
  assert.deepEqual(ids, [
    "cupertino",
    "titanium",
    "ultraviolet",
    "sunset",
    "nordic",
    "monochrome",
  ]);

  const requiredKeys = [
    "bg",
    "bgElevated",
    "surface",
    "surface2",
    "surface3",
    "track",
    "border",
    "borderStrong",
    "separator",
    "text",
    "textSecondary",
    "textTertiary",
    "textMeta",
    "accent",
    "accentHover",
    "onAccent",
    "accentSoft",
    "accentBorder",
    "accent2",
    "violet",
    "warning",
    "danger",
    "success",
    "focus",
    "onPositive",
    "onDanger",
    "ring1",
    "ring2",
    "ring3",
    "themeColor",
  ];

  for (const pal of PALETTES) {
    assert.ok(pal.name && pal.subtitle);
    for (const mode of ["dark", "light"]) {
      const tokens = pal[mode];
      assert.ok(tokens, `Missing ${mode} tokens on ${pal.id}`);
      for (const key of requiredKeys) {
        assert.ok(tokens[key], `Missing ${pal.id}.${mode}.${key}`);
      }
    }
  }
});

test("zero green colors exist in any palette (HSL hue never in 85..165 deg)", () => {
  for (const pal of PALETTES) {
    for (const mode of ["dark", "light"]) {
      for (const [key, val] of Object.entries(pal[mode])) {
        if (typeof val !== "string" || !val.startsWith("#")) continue;
        const { h } = hexToHsl(val);
        assert.equal(
          h >= 85 && h <= 165,
          false,
          `Forbidden green hue ${h.toFixed(1)} deg in ${pal.id}.${mode}.${key} (${val})`
        );
      }
    }
  }
});

test("theme files contain zero forbidden green keywords, hexes, or Unicode dashes", () => {
  const forbiddenColors = [
    "#10b981",
    "#22c55e",
    "#34d399",
    "#16a34a",
    "#059669",
    "#4ade80",
    "emerald",
    "mint",
    "teal",
    "green",
  ];
  const badDashes = /[\u2010-\u2015\u2212]/;
  const files = [
    resolve(process.cwd(), "src/themeData.js"),
    resolve(process.cwd(), "src/theme.js"),
    resolve(process.cwd(), "src/styles/themes.css"),
    resolve(process.cwd(), "src/components/AppearanceStudio.jsx"),
    resolve(process.cwd(), "src/components/MenuSheet.jsx"),
    resolve(process.cwd(), "src/components/NotificationCenter.jsx"),
    resolve(process.cwd(), "src/components/RunwaySimulator.jsx"),
    resolve(process.cwd(), "src/components/TopBar.jsx"),
    resolve(process.cwd(), "src/views/Insights.jsx"),
    resolve(process.cwd(), "src/views/Settings.jsx"),
    resolve(process.cwd(), "src/data/scenarios.js"),
    resolve(process.cwd(), "src/App.jsx"),
  ];

  for (const filePath of files) {
    const content = readFileSync(filePath, "utf8");
    assert.equal(badDashes.test(content), false, `Forbidden dash in ${filePath}`);
    const lower = content.toLowerCase();
    for (const token of forbiddenColors) {
      assert.equal(
        lower.includes(token),
        false,
        `Forbidden green token "${token}" in ${filePath}`
      );
    }
  }
});

test("normalizeAppearance validates fields and migrates legacy mode safely", () => {
  assert.deepEqual(normalizeAppearance(null, null), DEFAULT_APPEARANCE);
  assert.deepEqual(normalizeAppearance(null, "light"), {
    ...DEFAULT_APPEARANCE,
    mode: "light",
  });
  assert.deepEqual(
    normalizeAppearance({
      mode: "invalid",
      palette: "unknown",
      surface: "oled",
      corners: "sharp",
      density: "compact",
      font: "terminal",
    }),
    {
      mode: "dark",
      palette: "cupertino",
      surface: "oled",
      corners: "sharp",
      density: "compact",
      font: "terminal",
    }
  );
  assert.equal(normalizeAppearance({ font: "invalid" }).font, "apple");
});

test("readAppearance and writeAppearance migrate legacy key and persist structured preferences", () => {
  const storage = makeMemoryStorage({ [THEME_KEY]: "light" });
  const migrated = readAppearance(storage);
  assert.equal(migrated.mode, "light");
  assert.equal(migrated.palette, "cupertino");

  const dispatched = [];
  const fakeWindow = {
    dispatchEvent: (ev) => dispatched.push(ev),
  };
  const updated = writeAppearance(
    { palette: "titanium", surface: "oled", corners: "sharp", density: "compact", font: "editorial" },
    storage,
    fakeWindow
  );

  assert.deepEqual(updated, {
    mode: "light",
    palette: "titanium",
    surface: "oled",
    corners: "sharp",
    density: "compact",
    font: "editorial",
  });
  assert.equal(storage.getItem(THEME_KEY), "light");
  assert.deepEqual(JSON.parse(storage.getItem(APPEARANCE_KEY)), updated);
  assert.equal(dispatched.length, 1);
  assert.equal(dispatched[0].type, THEME_EVENT);

  const corruptStorage = makeMemoryStorage({
    [THEME_KEY]: "system",
    [APPEARANCE_KEY]: "{broken json",
  });
  assert.deepEqual(readAppearance(corruptStorage), {
    ...DEFAULT_APPEARANCE,
    mode: "system",
  });

  const reset = resetAppearance(storage, fakeWindow);
  assert.deepEqual(reset, DEFAULT_APPEARANCE);
});

test("resolveMode and getThemeColor handle system preference and true OLED surfaces", () => {
  const darkWin = { matchMedia: () => ({ matches: true }) };
  const lightWin = { matchMedia: () => ({ matches: false }) };

  assert.equal(resolveMode("dark", lightWin), "dark");
  assert.equal(resolveMode("light", darkWin), "light");
  assert.equal(resolveMode("system", darkWin), "dark");
  assert.equal(resolveMode("system", lightWin), "light");

  assert.equal(
    getThemeColor("dark", { palette: "ultraviolet", surface: "glass" }),
    "#080712"
  );
  assert.equal(
    getThemeColor("dark", { palette: "ultraviolet", surface: "oled" }),
    "#000000"
  );
  assert.equal(
    getThemeColor("light", { palette: "titanium", surface: "oled" }),
    "#ffffff"
  );
});

test("applyAppearanceToDom sets all 6 data attributes and updates meta theme-color", () => {
  const attrs = new Map();
  const metaAttrs = new Map([["name", "theme-color"]]);
  const meta = {
    getAttribute: (k) => metaAttrs.get(k) || null,
    setAttribute: (k, v) => metaAttrs.set(k, v),
  };
  const fakeDoc = {
    documentElement: {
      setAttribute: (k, v) => attrs.set(k, v),
    },
    querySelector: (selector) =>
      selector === 'meta[name="theme-color"]' ? meta : null,
  };

  const result = applyAppearanceToDom(
    {
      mode: "system",
      palette: "nordic",
      surface: "matte",
      corners: "soft",
      density: "compact",
      font: "terminal",
    },
    fakeDoc,
    { matchMedia: () => ({ matches: false }) }
  );

  assert.equal(result.resolvedMode, "light");
  assert.equal(attrs.get("data-theme"), "light");
  assert.equal(attrs.get("data-palette"), "nordic");
  assert.equal(attrs.get("data-surface"), "matte");
  assert.equal(attrs.get("data-corners"), "soft");
  assert.equal(attrs.get("data-density"), "compact");
  assert.equal(attrs.get("data-font"), "terminal");
  assert.equal(metaAttrs.get("content"), "#f2f7fc");
});

test("createTheme with buildAppThemeOptions builds valid MUI themes for every palette, mode, and axis", () => {
  for (const pal of PALETTES) {
    for (const mode of ["dark", "light"]) {
      const mui = createTheme(
        buildAppThemeOptions(mode, {
          palette: pal.id,
          surface: "glass",
          corners: "apple",
          density: "comfortable",
        })
      );
      assert.equal(mui.palette.mode, mode);
      assert.equal(mui.palette.primary.main, pal[mode].accent);
      assert.equal(mui.palette.background.default, pal[mode].bg);
      assert.equal(mui.palette.background.paper, pal[mode].surface2);
      assert.equal(mui.shape.borderRadius, 12);

      for (const hex of [
        mui.palette.primary.main,
        mui.palette.secondary.main,
        mui.palette.success.main,
        mui.palette.warning.main,
        mui.palette.error.main,
      ]) {
        const { h } = hexToHsl(hex);
        assert.equal(h >= 85 && h <= 165, false);
      }
    }
  }

  const oledSharp = createTheme(
    buildAppThemeOptions("dark", {
      palette: "sunset",
      surface: "oled",
      corners: "sharp",
      density: "compact",
    })
  );
  assert.equal(oledSharp.palette.background.default, "#000000");
  assert.equal(oledSharp.palette.background.paper, "#0a0a0d");
  assert.equal(oledSharp.shape.borderRadius, 4);

  const soft = createTheme(
    buildAppThemeOptions("light", {
      palette: "monochrome",
      surface: "matte",
      corners: "soft",
      density: "comfortable",
    })
  );
  assert.equal(soft.shape.borderRadius, 16);
  assert.equal(MODE_OPTIONS.length, 3);
  assert.equal(SURFACE_OPTIONS.length, 4);
  assert.equal(CORNER_OPTIONS.length, 3);
  assert.equal(DENSITY_OPTIONS.length, 2);
  assert.deepEqual(
    FONT_OPTIONS.map((o) => o.id),
    ["apple", "editorial", "terminal"]
  );
  assert.deepEqual(
    SURFACE_OPTIONS.map((o) => o.id),
    ["skeuo", "glass", "matte", "oled"]
  );


  const editorialMui = createTheme(
    buildAppThemeOptions("dark", { font: "editorial" })
  );
  assert.match(editorialMui.typography.h1.fontFamily, /Georgia/);

  const terminalMui = createTheme(
    buildAppThemeOptions("dark", { font: "terminal" })
  );
  assert.match(terminalMui.typography.h1.fontFamily, /monospace/);
});
