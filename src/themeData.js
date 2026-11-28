/* D99 - Cista logika multi-theme systemu bez MUI ESM importu (testovatelna v Node i browseru).
   Zadne zelene odstiny (hue 85-165 deg zakazan), pouze ASCII znaky, komentare cesky bez diakritiky. */

export const THEME_KEY = "papayai-theme";
export const APPEARANCE_KEY = "papayai-appearance-v1";
export const SKEUO_MIGRATION_KEY = "papayai-skeuo-migrated-v1";

export const THEME_EVENT = "papayai-theme-change";

export const DEFAULT_APPEARANCE = Object.freeze({
  mode: "dark",
  palette: "cupertino",
  surface: "skeuo",
  corners: "apple",
  density: "comfortable",
  font: "apple",
});

export const MODE_OPTIONS = [
  { id: "dark", label: "Dark" },
  { id: "light", label: "Light" },
  { id: "system", label: "System" },
];

export const SURFACE_OPTIONS = [
  { id: "skeuo", label: "Skeuomorphic", hint: "Tactile materials, lit edges & depth" },
  { id: "glass", label: "Liquid Glass", hint: "Translucent blur & specular edges" },
  { id: "matte", label: "Matte Studio", hint: "Opaque crisp cards, zero blur" },
  { id: "oled", label: "True OLED", hint: "Pure black canvas in dark mode" },
];

export const CORNER_OPTIONS = [
  { id: "apple", label: "Apple Rounded", hint: "16px continuous geometry" },
  { id: "sharp", label: "Sharp Studio", hint: "Architectural 6px / 4px corners" },
  { id: "soft", label: "Soft Tactile", hint: "22px rounded surfaces" },
];

export const DENSITY_OPTIONS = [
  { id: "comfortable", label: "Comfortable", hint: "Standard breathing room" },
  { id: "compact", label: "Compact Pro", hint: "Tighter padding for dense data" },
];

export const FONT_OPTIONS = [
  { id: "apple", label: "Apple Sans", hint: "Native SF Pro & system sans" },
  { id: "editorial", label: "Editorial", hint: "Serif headings with clean sans body" },
  { id: "terminal", label: "Terminal", hint: "Quant monospace numbers & headings" },
];

export const PALETTES = [
  {
    id: "cupertino",
    name: "Cupertino Blue",
    subtitle: "Apple Blue & Electric Sky",
    dark: {
      bg: "#090b10",
      bgElevated: "#111520",
      surface: "#111520",
      surface2: "#171c29",
      surface3: "#202738",
      track: "#242c3f",
      border: "rgba(255, 255, 255, 0.08)",
      borderStrong: "rgba(255, 255, 255, 0.16)",
      separator: "rgba(255, 255, 255, 0.07)",
      text: "#f5f7fa",
      textSecondary: "#9ba4b8",
      textTertiary: "#6d768c",
      textMeta: "#8b95ab",
      accent: "#0a84ff",
      accentHover: "#409cff",
      onAccent: "#ffffff",
      accentSoft: "rgba(10, 132, 255, 0.16)",
      accentBorder: "rgba(10, 132, 255, 0.38)",
      accent2: "#38bdf8",
      violet: "#a78bfa",
      warning: "#fbbf24",
      danger: "#ff453a",
      success: "#38bdf8",
      focus: "#38bdf8",
      onPositive: "#090b10",
      onDanger: "#ffffff",
      ring1: "#0a84ff",
      ring2: "#38bdf8",
      ring3: "#a78bfa",
      themeColor: "#090b10",
    },
    light: {
      bg: "#f5f6fa",
      bgElevated: "#ffffff",
      surface: "#eef1f6",
      surface2: "#ffffff",
      surface3: "#e4e9f2",
      track: "#dce3ee",
      border: "rgba(15, 23, 42, 0.09)",
      borderStrong: "rgba(15, 23, 42, 0.18)",
      separator: "rgba(15, 23, 42, 0.07)",
      text: "#0f172a",
      textSecondary: "#475569",
      textTertiary: "#64748b",
      textMeta: "#526077",
      accent: "#0071e3",
      accentHover: "#005bb5",
      onAccent: "#ffffff",
      accentSoft: "rgba(0, 113, 227, 0.11)",
      accentBorder: "rgba(0, 113, 227, 0.34)",
      accent2: "#0284c7",
      violet: "#6d28d9",
      warning: "#b45309",
      danger: "#dc2626",
      success: "#0284c7",
      focus: "#0071e3",
      onPositive: "#ffffff",
      onDanger: "#ffffff",
      ring1: "#0071e3",
      ring2: "#0284c7",
      ring3: "#6d28d9",
      themeColor: "#f5f6fa",
    },
  },
  {
    id: "titanium",
    name: "Natural Titanium",
    subtitle: "Champagne Gold & Silver",
    dark: {
      bg: "#0c0b0a",
      bgElevated: "#161412",
      surface: "#161412",
      surface2: "#1e1b18",
      surface3: "#292521",
      track: "#332e29",
      border: "rgba(247, 244, 239, 0.09)",
      borderStrong: "rgba(247, 244, 239, 0.18)",
      separator: "rgba(247, 244, 239, 0.07)",
      text: "#f7f4ef",
      textSecondary: "#b8afa4",
      textTertiary: "#857c72",
      textMeta: "#9e9488",
      accent: "#d6a26c",
      accentHover: "#e2b483",
      onAccent: "#0c0b0a",
      accentSoft: "rgba(214, 162, 108, 0.17)",
      accentBorder: "rgba(214, 162, 108, 0.40)",
      accent2: "#cbd5e1",
      violet: "#fb923c",
      warning: "#fbbf24",
      danger: "#f43f5e",
      success: "#cbd5e1",
      focus: "#d6a26c",
      onPositive: "#0c0b0a",
      onDanger: "#ffffff",
      ring1: "#d6a26c",
      ring2: "#cbd5e1",
      ring3: "#fb923c",
      themeColor: "#0c0b0a",
    },
    light: {
      bg: "#f6f4f0",
      bgElevated: "#ffffff",
      surface: "#ede9e3",
      surface2: "#ffffff",
      surface3: "#e2dcd3",
      track: "#d7d0c5",
      border: "rgba(28, 25, 23, 0.10)",
      borderStrong: "rgba(28, 25, 23, 0.20)",
      separator: "rgba(28, 25, 23, 0.08)",
      text: "#1c1917",
      textSecondary: "#57534e",
      textTertiary: "#78716c",
      textMeta: "#665f59",
      accent: "#a46b35",
      accentHover: "#8a5728",
      onAccent: "#ffffff",
      accentSoft: "rgba(164, 107, 53, 0.12)",
      accentBorder: "rgba(164, 107, 53, 0.36)",
      accent2: "#475569",
      violet: "#c2410c",
      warning: "#b45309",
      danger: "#e11d48",
      success: "#475569",
      focus: "#a46b35",
      onPositive: "#ffffff",
      onDanger: "#ffffff",
      ring1: "#a46b35",
      ring2: "#475569",
      ring3: "#c2410c",
      themeColor: "#f6f4f0",
    },
  },
  {
    id: "ultraviolet",
    name: "Cosmic Indigo",
    subtitle: "Iris Indigo & Orchid",
    dark: {
      bg: "#080712",
      bgElevated: "#100e20",
      surface: "#100e20",
      surface2: "#17142b",
      surface3: "#221d3d",
      track: "#2b244d",
      border: "rgba(244, 243, 255, 0.09)",
      borderStrong: "rgba(244, 243, 255, 0.18)",
      separator: "rgba(244, 243, 255, 0.07)",
      text: "#f4f3ff",
      textSecondary: "#a8a2cc",
      textTertiary: "#7871a3",
      textMeta: "#928bb8",
      accent: "#818cf8",
      accentHover: "#a5b4fc",
      onAccent: "#080712",
      accentSoft: "rgba(129, 140, 248, 0.17)",
      accentBorder: "rgba(129, 140, 248, 0.42)",
      accent2: "#c084fc",
      violet: "#38bdf8",
      warning: "#f59e0b",
      danger: "#fb7185",
      success: "#38bdf8",
      focus: "#a5b4fc",
      onPositive: "#080712",
      onDanger: "#ffffff",
      ring1: "#818cf8",
      ring2: "#c084fc",
      ring3: "#38bdf8",
      themeColor: "#080712",
    },
    light: {
      bg: "#f6f5ff",
      bgElevated: "#ffffff",
      surface: "#eceaf9",
      surface2: "#ffffff",
      surface3: "#e1ddf5",
      track: "#d3cef0",
      border: "rgba(30, 27, 75, 0.10)",
      borderStrong: "rgba(30, 27, 75, 0.20)",
      separator: "rgba(30, 27, 75, 0.08)",
      text: "#1e1b4b",
      textSecondary: "#4c477a",
      textTertiary: "#6b6699",
      textMeta: "#5a5588",
      accent: "#4f46e5",
      accentHover: "#4338ca",
      onAccent: "#ffffff",
      accentSoft: "rgba(79, 70, 229, 0.11)",
      accentBorder: "rgba(79, 70, 229, 0.36)",
      accent2: "#9333ea",
      violet: "#0284c7",
      warning: "#b45309",
      danger: "#e11d48",
      success: "#0284c7",
      focus: "#4f46e5",
      onPositive: "#ffffff",
      onDanger: "#ffffff",
      ring1: "#4f46e5",
      ring2: "#9333ea",
      ring3: "#0284c7",
      themeColor: "#f6f5ff",
    },
  },
  {
    id: "sunset",
    name: "Solaris Ember",
    subtitle: "Tangerine & Rose Quartz",
    dark: {
      bg: "#10090c",
      bgElevated: "#1a1014",
      surface: "#1a1014",
      surface2: "#23151b",
      surface3: "#311e26",
      track: "#3d2630",
      border: "rgba(253, 246, 245, 0.09)",
      borderStrong: "rgba(253, 246, 245, 0.18)",
      separator: "rgba(253, 246, 245, 0.07)",
      text: "#fdf6f5",
      textSecondary: "#c7aeb5",
      textTertiary: "#8f737b",
      textMeta: "#ab8e96",
      accent: "#ff6b35",
      accentHover: "#ff8559",
      onAccent: "#10090c",
      accentSoft: "rgba(255, 107, 53, 0.17)",
      accentBorder: "rgba(255, 107, 53, 0.42)",
      accent2: "#fb7185",
      violet: "#a78bfa",
      warning: "#fbbf24",
      danger: "#ff453a",
      success: "#fbbf24",
      focus: "#ff8559",
      onPositive: "#10090c",
      onDanger: "#ffffff",
      ring1: "#ff6b35",
      ring2: "#fb7185",
      ring3: "#fbbf24",
      themeColor: "#10090c",
    },
    light: {
      bg: "#fcf6f4",
      bgElevated: "#ffffff",
      surface: "#f5eae6",
      surface2: "#ffffff",
      surface3: "#ebd9d3",
      track: "#dfc8c0",
      border: "rgba(35, 19, 23, 0.10)",
      borderStrong: "rgba(35, 19, 23, 0.20)",
      separator: "rgba(35, 19, 23, 0.08)",
      text: "#231317",
      textSecondary: "#664b52",
      textTertiary: "#886870",
      textMeta: "#75575f",
      accent: "#ea580c",
      accentHover: "#c2410c",
      onAccent: "#ffffff",
      accentSoft: "rgba(234, 88, 12, 0.11)",
      accentBorder: "rgba(234, 88, 12, 0.36)",
      accent2: "#e11d48",
      violet: "#7c3aed",
      warning: "#b45309",
      danger: "#dc2626",
      success: "#b45309",
      focus: "#ea580c",
      onPositive: "#ffffff",
      onDanger: "#ffffff",
      ring1: "#ea580c",
      ring2: "#e11d48",
      ring3: "#7c3aed",
      themeColor: "#fcf6f4",
    },
  },
  {
    id: "nordic",
    name: "Glacier Frost",
    subtitle: "Ice Cyan & Arctic Cobalt",
    dark: {
      bg: "#070d14",
      bgElevated: "#0e1722",
      surface: "#0e1722",
      surface2: "#14202f",
      surface3: "#1c2d42",
      track: "#243952",
      border: "rgba(241, 246, 251, 0.09)",
      borderStrong: "rgba(241, 246, 251, 0.18)",
      separator: "rgba(241, 246, 251, 0.07)",
      text: "#f1f6fb",
      textSecondary: "#9ab0c7",
      textTertiary: "#69819b",
      textMeta: "#8299b2",
      accent: "#38bdf8",
      accentHover: "#7dd3fc",
      onAccent: "#070d14",
      accentSoft: "rgba(56, 189, 248, 0.16)",
      accentBorder: "rgba(56, 189, 248, 0.40)",
      accent2: "#60a5fa",
      violet: "#818cf8",
      warning: "#fbbf24",
      danger: "#ff453a",
      success: "#38bdf8",
      focus: "#7dd3fc",
      onPositive: "#070d14",
      onDanger: "#ffffff",
      ring1: "#38bdf8",
      ring2: "#60a5fa",
      ring3: "#818cf8",
      themeColor: "#070d14",
    },
    light: {
      bg: "#f2f7fc",
      bgElevated: "#ffffff",
      surface: "#e6eff8",
      surface2: "#ffffff",
      surface3: "#d7e5f3",
      track: "#c6d9ec",
      border: "rgba(12, 28, 46, 0.10)",
      borderStrong: "rgba(12, 28, 46, 0.20)",
      separator: "rgba(12, 28, 46, 0.08)",
      text: "#0c1c2e",
      textSecondary: "#405975",
      textTertiary: "#607994",
      textMeta: "#4e6782",
      accent: "#0284c7",
      accentHover: "#0369a1",
      onAccent: "#ffffff",
      accentSoft: "rgba(2, 132, 199, 0.11)",
      accentBorder: "rgba(2, 132, 199, 0.36)",
      accent2: "#2563eb",
      violet: "#4f46e5",
      warning: "#b45309",
      danger: "#dc2626",
      success: "#0284c7",
      focus: "#0284c7",
      onPositive: "#ffffff",
      onDanger: "#ffffff",
      ring1: "#0284c7",
      ring2: "#2563eb",
      ring3: "#4f46e5",
      themeColor: "#f2f7fc",
    },
  },
  {
    id: "monochrome",
    name: "Editorial Mono",
    subtitle: "High-Contrast Ink & Chalk",
    dark: {
      bg: "#09090b",
      bgElevated: "#121216",
      surface: "#121216",
      surface2: "#18181d",
      surface3: "#24242b",
      track: "#2e2e36",
      border: "rgba(250, 250, 250, 0.10)",
      borderStrong: "rgba(250, 250, 250, 0.22)",
      separator: "rgba(250, 250, 250, 0.08)",
      text: "#fafafa",
      textSecondary: "#a1a1aa",
      textTertiary: "#71717a",
      textMeta: "#8b8b96",
      accent: "#f4f4f5",
      accentHover: "#ffffff",
      onAccent: "#09090b",
      accentSoft: "rgba(244, 244, 245, 0.14)",
      accentBorder: "rgba(244, 244, 245, 0.38)",
      accent2: "#a1a1aa",
      violet: "#d4d4d8",
      warning: "#f59e0b",
      danger: "#ef4444",
      success: "#e4e4e8",
      focus: "#f4f4f5",
      onPositive: "#09090b",
      onDanger: "#ffffff",
      ring1: "#f4f4f5",
      ring2: "#a1a1aa",
      ring3: "#f59e0b",
      themeColor: "#09090b",
    },
    light: {
      bg: "#fafafa",
      bgElevated: "#ffffff",
      surface: "#f0f0f3",
      surface2: "#ffffff",
      surface3: "#e4e4e8",
      track: "#d4d4dc",
      border: "rgba(9, 9, 11, 0.10)",
      borderStrong: "rgba(9, 9, 11, 0.22)",
      separator: "rgba(9, 9, 11, 0.08)",
      text: "#09090b",
      textSecondary: "#52525b",
      textTertiary: "#71717a",
      textMeta: "#5f5f68",
      accent: "#18181b",
      accentHover: "#27272a",
      onAccent: "#ffffff",
      accentSoft: "rgba(24, 24, 27, 0.09)",
      accentBorder: "rgba(24, 24, 27, 0.32)",
      accent2: "#52525b",
      violet: "#3f3f46",
      warning: "#b45309",
      danger: "#dc2626",
      success: "#18181b",
      focus: "#18181b",
      onPositive: "#ffffff",
      onDanger: "#ffffff",
      ring1: "#18181b",
      ring2: "#52525b",
      ring3: "#b45309",
      themeColor: "#fafafa",
    },
  },
];

export const PALETTE_MAP = Object.freeze(
  Object.fromEntries(PALETTES.map((p) => [p.id, p]))
);

const VALID_MODES = new Set(MODE_OPTIONS.map((o) => o.id));
const VALID_PALETTES = new Set(PALETTES.map((p) => p.id));
const VALID_SURFACES = new Set(SURFACE_OPTIONS.map((o) => o.id));
const VALID_CORNERS = new Set(CORNER_OPTIONS.map((o) => o.id));
const VALID_DENSITIES = new Set(DENSITY_OPTIONS.map((o) => o.id));
const VALID_FONTS = new Set(FONT_OPTIONS.map((o) => o.id));

const systemFont =
  '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const editorialDisplayFont =
  'Georgia, "Iowan Old Style", "Palatino Linotype", serif';
const terminalMonoFont =
  'ui-monospace, "SF Mono", Menlo, Monaco, Consolas, "Liberation Mono", monospace';

function getStorage(storage) {
  if (storage) return storage;
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

export function normalizeAppearance(raw, legacyMode) {
  const input = raw && typeof raw === "object" ? raw : {};
  const fallbackMode = VALID_MODES.has(legacyMode)
    ? legacyMode
    : DEFAULT_APPEARANCE.mode;
  return {
    mode: VALID_MODES.has(input.mode) ? input.mode : fallbackMode,
    palette: VALID_PALETTES.has(input.palette)
      ? input.palette
      : DEFAULT_APPEARANCE.palette,
    surface: VALID_SURFACES.has(input.surface)
      ? input.surface
      : DEFAULT_APPEARANCE.surface,
    corners: VALID_CORNERS.has(input.corners)
      ? input.corners
      : DEFAULT_APPEARANCE.corners,
    density: VALID_DENSITIES.has(input.density)
      ? input.density
      : DEFAULT_APPEARANCE.density,
    font: VALID_FONTS.has(input.font) ? input.font : DEFAULT_APPEARANCE.font,
  };
}

export function readAppearance(storage) {
  const store = getStorage(storage);
  if (!store) return { ...DEFAULT_APPEARANCE };
  let legacyMode = null;
  try {
    const rawLegacy = store.getItem(THEME_KEY);
    if (VALID_MODES.has(rawLegacy)) legacyMode = rawLegacy;
  } catch {
    /* Ignorujeme nedostupne uloziste. */
  }
  try {
    const rawJson = store.getItem(APPEARANCE_KEY);
    if (rawJson) {
      const parsed = JSON.parse(rawJson);
      const next = normalizeAppearance(parsed, legacyMode);
      /* Jednorazova migrace na skeuomorfni povrch (2026-11 redesign):
         ulozene nastaveni migruje surface na skeuo, dokud neni migrace
         oznacena separatnim klicem. Uzivatelova pozdejsi zmena povrchu
         zustane zachovana, protoze priznak se nastavi uz pri migraci. */
      if (next.surface !== "skeuo") {
        let migrated = false;
        try {
          migrated = store.getItem(SKEUO_MIGRATION_KEY) === "1";
        } catch {
          migrated = true;
        }
        if (!migrated) {
          next.surface = "skeuo";
          try {
            store.setItem(SKEUO_MIGRATION_KEY, "1");
          } catch {
            /* Uloziste nedostupne - migrace se zkusi pri pristim cteni. */
          }
        }
      }
      return next;
    }
  } catch {
    /* Poskozeny JSON spadne na vychozi hodnoty se zachovanim legacy mode. */
  }
  return normalizeAppearance(null, legacyMode);
}

export function writeAppearance(nextOrPatch, storage, targetWindow) {
  const current = readAppearance(storage);
  const candidate =
    typeof nextOrPatch === "function"
      ? nextOrPatch(current)
      : { ...current, ...(nextOrPatch || {}) };
  const normalized = normalizeAppearance(candidate);
  const store = getStorage(storage);
  if (store) {
    try {
      store.setItem(APPEARANCE_KEY, JSON.stringify(normalized));
      store.setItem(THEME_KEY, normalized.mode);
    } catch {
      /* Soukromy rezim nebo plne uloziste. */
    }
  }
  const win = targetWindow || (typeof window !== "undefined" ? window : null);
  if (win && typeof win.dispatchEvent === "function" && typeof CustomEvent === "function") {
    win.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: normalized }));
  }
  return normalized;
}

export function resetAppearance(storage, targetWindow) {
  return writeAppearance({ ...DEFAULT_APPEARANCE }, storage, targetWindow);
}

export function prefersDark(targetWindow) {
  const win = targetWindow || (typeof window !== "undefined" ? window : null);
  return Boolean(
    win &&
      typeof win.matchMedia === "function" &&
      win.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

export function resolveMode(mode, targetWindow) {
  if (mode === "light") return "light";
  if (mode === "dark") return "dark";
  return prefersDark(targetWindow) ? "dark" : "light";
}

export function getPaletteDefinition(paletteId) {
  return PALETTE_MAP[paletteId] || PALETTE_MAP[DEFAULT_APPEARANCE.palette];
}

export function getThemeColor(resolvedMode, appearance) {
  const normalized = normalizeAppearance(appearance);
  const modeKey = resolvedMode === "light" ? "light" : "dark";
  if (normalized.surface === "oled") {
    return modeKey === "dark" ? "#000000" : "#ffffff";
  }
  const pal = getPaletteDefinition(normalized.palette);
  return pal[modeKey].themeColor;
}

export function applyAppearanceToDom(appearance, doc, targetWindow) {
  const targetDoc = doc || (typeof document !== "undefined" ? document : null);
  const normalized = normalizeAppearance(appearance);
  const resolvedMode = resolveMode(normalized.mode, targetWindow);
  const themeColor = getThemeColor(resolvedMode, normalized);

  if (targetDoc && targetDoc.documentElement) {
    const root = targetDoc.documentElement;
    root.setAttribute("data-theme", resolvedMode);
    root.setAttribute("data-palette", normalized.palette);
    root.setAttribute("data-surface", normalized.surface);
    root.setAttribute("data-corners", normalized.corners);
    root.setAttribute("data-density", normalized.density);
    root.setAttribute("data-font", normalized.font);
  }

  if (targetDoc && typeof targetDoc.querySelector === "function") {
    let meta = targetDoc.querySelector('meta[name="theme-color"]');
    if (!meta && targetDoc.head && typeof targetDoc.createElement === "function") {
      meta = targetDoc.createElement("meta");
      meta.setAttribute("name", "theme-color");
      targetDoc.head.appendChild(meta);
    }
    if (meta && typeof meta.setAttribute === "function") {
      meta.setAttribute("content", themeColor);
    }
  }

  return { resolvedMode, appearance: normalized, themeColor };
}

export function buildAppThemeOptions(resolvedMode = "dark", appearance = DEFAULT_APPEARANCE) {
  const modeKey = resolvedMode === "light" ? "light" : "dark";
  const normalized = normalizeAppearance(
    typeof appearance === "string" ? { palette: appearance } : appearance
  );
  const pal = getPaletteDefinition(normalized.palette);
  const tokens = pal[modeKey];

  const isOledDark = normalized.surface === "oled" && modeKey === "dark";
  const isOledLight = normalized.surface === "oled" && modeKey === "light";
  const bgDefault = isOledDark ? "#000000" : isOledLight ? "#ffffff" : tokens.bg;
  const bgPaper = isOledDark ? "#0a0a0d" : tokens.surface2;
  const outlinedBg = isOledDark ? "#060608" : modeKey === "light" ? "#ffffff" : tokens.surface;

  const baseRadius =
    normalized.corners === "sharp" ? 4 : normalized.corners === "soft" ? 16 : 12;
  const buttonRadius = normalized.corners === "sharp" ? 6 : 999;

  const isEditorial = normalized.font === "editorial";
  const isTerminal = normalized.font === "terminal";
  const bodyFont = systemFont;
  const headingFont = isEditorial
    ? editorialDisplayFont
    : isTerminal
      ? terminalMonoFont
      : systemFont;
  const headingStyle =
    isEditorial || isTerminal
      ? { fontFamily: headingFont, letterSpacing: isEditorial ? "-0.015em" : "-0.02em" }
      : undefined;

  return {
    palette: {
      mode: modeKey,
      primary: { main: tokens.accent, contrastText: tokens.onAccent },
      secondary: { main: tokens.violet, contrastText: tokens.onAccent },
      error: { main: tokens.danger, contrastText: tokens.onDanger },
      warning: {
        main: tokens.warning,
        contrastText: modeKey === "dark" ? tokens.bg : "#ffffff",
      },
      success: { main: tokens.success, contrastText: tokens.onPositive },
      background: { default: bgDefault, paper: bgPaper },
      text: { primary: tokens.text, secondary: tokens.textSecondary },
      divider: tokens.border,
    },
    shape: { borderRadius: baseRadius },
    spacing: 8,
    typography: {
      fontFamily: bodyFont,
      ...(headingStyle
        ? {
            h1: headingStyle,
            h2: headingStyle,
            h3: headingStyle,
            h4: headingStyle,
            h5: headingStyle,
            h6: headingStyle,
          }
        : {}),
      button: { textTransform: "none", fontWeight: 600, letterSpacing: "-0.01em" },
    },
    components: {
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: {
            minHeight: normalized.density === "compact" ? 40 : 44,
            borderRadius: buttonRadius,
            textTransform: "none",
            fontWeight: 600,
          },
        },
      },
      MuiTextField: { defaultProps: { variant: "outlined", fullWidth: true } },
      MuiOutlinedInput: {
        styleOverrides: {
          root: { borderRadius: baseRadius, background: outlinedBg },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: { backgroundImage: "none", borderRadius: baseRadius },
        },
      },
      MuiCard: { defaultProps: { elevation: 0 } },
    },
  };
}
