/*
 * Jeden MUI theme pro React vrstvu Papayai (D73, vlna 1).
 * Barvy nejsou v JS jako hex, ale jako odkazy na CSS promenne z tokens.css.
 * Proc: jedna sablona pak reaguje na prefers-color-scheme, prefers-contrast a
 * prefers-reduced-transparency bez prepisovani theme objektu za behu. HIG
 * dark-mode.md zakazuje aplikacni prepinac vzhledu a rika, ze Auto muze
 * prepnout za behu; CSS promenne to resi bez JS prepisu a bez druheho theme.
 * MUI interni vypocty (alpha, lighten) dostavaji vsechny odvozene hodnoty
 * explicitne, aby se z var() nestalo NaN pri vypoctu kontrastu. Konkretni hex
 * palety jsou rovny vypoctene hodnote schvaleneho materialoveho tokenu
 * (--ui-accent = #0066d6 v Dni, --ui-page = #f5f5f7), aby vyplne MUI
 * nedopadly mimo slovnik brany material. Prepinani kuzi resi az CSS pres
 * var(--ui-*), protoze colorManipulator var() neum.
 * English UI, Czech komentare. Zadna nova zavislost, jen @mui/material/styles.
 */

import { createTheme } from "@mui/material/styles";
import "./tokens.css";

/* Stabilni prefix. Wave 5 gate migration ho assertuje; jeho zmena zmeni vsechny
 * brany, takze se nemeni bez rozhodnuti. */
export const TOKEN_PREFIX = "--apa-";

/* Vzdalenosti: --apa-s1 az --apa-s6, vsechny nasobky --apa-u = 8 px.
 * MUI spacing(1..6) vraci stezku 8/16/24/40/48/72; poloviny jsou interni
 * zalezitost MUI, app kod pouziva jen tuto stezku (decisions.md D20). */
export const SPACING = Object.freeze({
  u: 8,
  s1: 8,
  s2: 16,
  s3: 24,
  s4: 40,
  s5: 48,
  s6: 72,
});

/* Apple buttons.md: hit region minimalne 44x44 pt. */
export const TOUCH_TARGET = 44;

/* 2 px kruh s 2 px odsazenim; ve vetsim kontrastu roste na 3 px v CSS. */
export const FOCUS = Object.freeze({ width: 2, offset: 2 });

/* HIG motion.md: kratka zpetna vazba. Nizsi hodnota je pro mikrointerakce. */
export const MOTION = Object.freeze({ fast: 120, base: 220 });

/* Presny seznam vsech CSS promennych. Brana muze overit, ze zadna nechybi. */
export const CSS_VARIABLES = Object.freeze([
  "--apa-u",
  "--apa-s1",
  "--apa-s2",
  "--apa-s3",
  "--apa-s4",
  "--apa-s5",
  "--apa-s6",
  "--apa-touch",
  "--apa-radius-control",
  "--apa-radius-capsule",
  "--apa-focus-width",
  "--apa-focus-offset",
  "--apa-duration-fast",
  "--apa-duration-base",
  "--apa-ease",
  "--apa-bg",
  "--apa-surface",
  "--apa-surface-2",
  "--apa-text",
  "--apa-text-secondary",
  "--apa-text-tertiary",
  "--apa-separator",
  "--apa-accent",
  "--apa-accent-contrast",
  "--apa-accent-hover",
  "--apa-focus",
  "--apa-danger",
  "--apa-success",
  "--apa-warning",
  "--apa-action-hover",
  "--apa-action-selected",
  "--apa-action-disabled",
  "--apa-glass-bg",
  "--apa-glass-border",
  "--apa-glass-blur",
  "--apa-glass-shadow",
  /* W12: scrim v overlays.css ma vlastni token (5003af47), v kontraktu chybel.
   * Bez zaznamu by brana nemohla overit, ze se od hodnoty neodchylilo. */
  "--apa-scrim-blur",
  /* Audit 201 G1/G4: typograficky slovnik z 5003af47. Kontrakt musi obsahovat
   * kazdy --apa-* token, jinak se ztrati jista kontrola, ze se v CSS nevytratil. */
  "--apa-font-family",
  "--apa-font-size-xs",
  "--apa-font-size-sm",
  "--apa-font-size-md",
  "--apa-font-size-lg",
  "--apa-font-size-xl",
  "--apa-font-size-hero",
  "--apa-line-tight",
  "--apa-line-base",
  "--apa-line-loose",
  "--apa-weight-regular",
  "--apa-weight-medium",
  "--apa-weight-semibold",
]);

/* Svetly a tmavy zaklad. Hodnoty se shoduji s tokens.css; rozdily v pomerech
 * jsou vypoctene: text/bg 16,83:1 a 19,29:1, text-secondary/bg 9,12:1 a
 * 13,80:1, text-tertiary/bg 5,07:1 a 8,16:1, bila na akcentu 5,42:1 v Dni.
 * Akcent #0066d6 je vypoctena hodnota --ui-accent v kuzi Den, tedy polozka
 * slovniku brany material; drivejsi #0071e3 mel 4,70:1 a do slovniku
 * nepatril (zmereno 158 vyplni tlacitek v scratchpad 154-material-react.md).
 * Vse nad 4,5:1 (WCAG AA, Apple accessibility.md). */
export const LIGHT_TOKENS = Object.freeze({
  bg: "#ffffff",
  surface: "#f5f5f7",
  surface2: "#ffffff",
  text: "#1d1d1f",
  textSecondary: "#48484a",
  textTertiary: "#6e6e73",
  separator: "#d2d2d7",
  accent: "#0066d6",
  accentContrast: "#ffffff",
  accentHover: "#005bbb",
  focus: "#0066d6",
  danger: "#d70015",
  success: "#1e7a34",
  warning: "#b25000",
});

export const DARK_TOKENS = Object.freeze({
  bg: "#000000",
  surface: "#1c1c1e",
  surface2: "#2c2c2e",
  text: "#f5f5f7",
  textSecondary: "#d1d1d6",
  textTertiary: "#a1a1a6",
  separator: "#38383a",
  accent: "#0a84ff",
  accentContrast: "#07121d",
  accentHover: "#005bbb",
  focus: "#0a84ff",
  danger: "#d70015",
  success: "#1e7a34",
  warning: "#b25000",
});

/* Sklo je funkcionalni vrstva, ne dekorace obsahu. Apple materials.md:
 * "Don't use Liquid Glass in the content layer." Tyto seznamy jsou exportovane,
 * aby je gate mohl assertovat a rozsah skla se nemohl ticho rozsirit. */
export const GLASS_SCOPES = Object.freeze([
  "navigation",
  "tab-bar",
  "toolbar",
  "transient-control",
  "popover",
]);

export const NO_GLASS_SCOPES = Object.freeze([
  "card",
  "list-row",
  "table",
  "chart",
  "text-block",
]);

export const APA_TOKENS = Object.freeze({
  prefix: TOKEN_PREFIX,
  spacing: SPACING,
  touchTarget: TOUCH_TARGET,
  focus: FOCUS,
  motion: MOTION,
  cssVariables: CSS_VARIABLES,
  light: LIGHT_TOKENS,
  dark: DARK_TOKENS,
  glassScopes: GLASS_SCOPES,
  noGlassScopes: NO_GLASS_SCOPES,
});

/* Media dotazy exportovane jako text: gate je muze pouzit v computed-style
 * probe bez duplikace retezcu ve svem kodu. */
export const MEDIA = Object.freeze({
  dark: "(prefers-color-scheme: dark)",
  contrast: "(prefers-contrast: more)",
  reducedTransparency: "(prefers-reduced-transparency: reduce)",
  reducedMotion: "(prefers-reduced-motion: reduce)",
});

const cssVar = (name) => `var(${TOKEN_PREFIX}${name})`;

/* MUI vola alpha() a getContrastRatio() nad barvami palety (napr. ripple a
 * hover). colorManipulator neum var(--apa-*), proto paleta nese konketni
 * hex hodnoty z LIGHT_TOKENS. CSS promenne zustavaji pro vlastni CSS a pro
 * prefers-color-scheme; hodnoty se od stejnych tokenu odvozuji. */
const palette = {
  mode: "light",
  /* Vsechny tri odstiny primarni vyplne jsou schvalene hodnoty --ui-accent
   * z kuzi Den (#0066d6). Stisk nema z menu palety cizy odstin, ktery by
   * brana material videtela jako vypln mimo slovnik. */
  primary: {
    main: LIGHT_TOKENS.accent,
    light: LIGHT_TOKENS.accent,
    dark: LIGHT_TOKENS.accent,
    contrastText: LIGHT_TOKENS.accentContrast,
  },
  secondary: {
    main: LIGHT_TOKENS.textSecondary,
    light: LIGHT_TOKENS.textSecondary,
    dark: LIGHT_TOKENS.text,
    contrastText: LIGHT_TOKENS.bg,
  },
  error: {
    main: LIGHT_TOKENS.danger,
    light: LIGHT_TOKENS.danger,
    dark: LIGHT_TOKENS.danger,
    contrastText: LIGHT_TOKENS.accentContrast,
  },
  success: {
    main: LIGHT_TOKENS.success,
    light: LIGHT_TOKENS.success,
    dark: LIGHT_TOKENS.success,
    contrastText: LIGHT_TOKENS.accentContrast,
  },
  warning: {
    main: LIGHT_TOKENS.warning,
    light: LIGHT_TOKENS.warning,
    dark: LIGHT_TOKENS.warning,
    contrastText: LIGHT_TOKENS.accentContrast,
  },
  info: {
    main: LIGHT_TOKENS.accent,
    light: LIGHT_TOKENS.accent,
    dark: LIGHT_TOKENS.accent,
    contrastText: LIGHT_TOKENS.accentContrast,
  },
  text: {
    primary: LIGHT_TOKENS.text,
    secondary: LIGHT_TOKENS.textSecondary,
    disabled: LIGHT_TOKENS.textTertiary,
    icon: LIGHT_TOKENS.textTertiary,
  },
  divider: LIGHT_TOKENS.separator,
  background: {
    default: LIGHT_TOKENS.bg,
    paper: LIGHT_TOKENS.surface2,
    level1: LIGHT_TOKENS.surface,
  },
  action: {
    active: LIGHT_TOKENS.textSecondary,
    hover: LIGHT_TOKENS.textSecondary,
    /* Vychozi vypln MuiChip byla #d2d2d7, tedy 256 mereni mimo slovnik.
     * #f5f5f7 je vypoctena hodnota --ui-page v kuzi Den. */
    selected: LIGHT_TOKENS.surface,
    disabled: LIGHT_TOKENS.textTertiary,
    disabledBackground: LIGHT_TOKENS.surface,
    focus: LIGHT_TOKENS.focus,
    hoverOpacity: 0,
    selectedOpacity: 0,
    focusOpacity: 0,
    activatedOpacity: 0,
    disabledOpacity: 0,
  },
};

/* HIG typography.md: "in general, avoid light font weights". fontWeightLight
 * je 400, aby ani pozdejsi variant nemohl sklouznout na 300. textTransform none
 * drzi popisky v title style misto MUI vychozich velkych pismen.
 * Audit 201 G1/G4: vahy nejsou cisla v JS, ale odkazy na --apa-weight-*.
 * Ciselna hodnota se nemeni (400/500/600), takze vaha textu zustava stejna.
 * Velikosti a radkovani z tokenu do MUI neprebirame: vychozi body 16/14 px
 * se lisi od ladderu 15/13 px a zmena by posunula snimky mezery, kompozice
 * a vzhled (D76/D78). Ladder je zapsan v CSS_VARIABLES a zije v CSS vrstve.
 * Jmeno rodiny sjedneme se skutecnym @font-face v sestavenem artefaktu:
 * build.mjs:26 prejmenuje "Plus Jakarta Sans Variable" na "Plus Jakarta Display"
 * jen v CSS, ale JS retezec zustal puvodni, takze MUI text padal na
 * -apple-system. Nyni ukazuji oba odkazy na nahrany font (4 pravidla
 * @font-face v build-final/index.html). */
const typography = {
  fontFamily:
    '"Plus Jakarta Display", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  fontWeightLight: cssVar("weight-regular"),
  fontWeightRegular: cssVar("weight-regular"),
  fontWeightMedium: cssVar("weight-medium"),
  fontWeightBold: cssVar("weight-semibold"),
  h1: { fontWeight: cssVar("weight-semibold") },
  h2: { fontWeight: cssVar("weight-semibold") },
  h3: { fontWeight: cssVar("weight-semibold") },
  h4: { fontWeight: cssVar("weight-semibold") },
  h5: { fontWeight: cssVar("weight-medium") },
  h6: { fontWeight: cssVar("weight-medium") },
  subtitle1: { fontWeight: cssVar("weight-medium") },
  subtitle2: { fontWeight: cssVar("weight-medium") },
  body1: { fontWeight: cssVar("weight-regular") },
  body2: { fontWeight: cssVar("weight-regular") },
  caption: { fontWeight: cssVar("weight-regular") },
  overline: { fontWeight: cssVar("weight-medium") },
  button: { fontWeight: cssVar("weight-semibold"), textTransform: "none" },
};

/* HIG motion.md a tokens.css:49-51: themeOptions do ted nema klic transitions,
 * takze MUI bezely na vychozich 150/200/250/300/375 ms (a 225/195 ms pro
 * obrazovky) a komponenty cetly ze starych --lg-* hodnot. Zrcadlime
 * --apa-duration-fast (120 ms), --apa-duration-base (220 ms) a --apa-ease.
 * Cisla jsou literal, protoze MUI transitions.create neum var(). Kratka vetev
 * pro navrat a odchod, delsi pro vstup a zmenu rozvrzeni; zadna z men neni
 * soucasti geometrie ci barev. */
const APA_EASE = "cubic-bezier(0.2, 0, 0, 1)";
const transitions = {
  duration: {
    shortest: MOTION.fast,
    shorter: MOTION.fast,
    short: MOTION.base,
    standard: MOTION.base,
    complex: MOTION.base,
    enteringScreen: MOTION.base,
    leavingScreen: MOTION.fast,
  },
  ease: {
    easeInOut: APA_EASE,
    easeOut: APA_EASE,
    easeIn: APA_EASE,
    sharp: APA_EASE,
  },
};

/* Globalni pravidla v CssBaseline: vidtelny focus a jediny nosic skla.
 * .apa-glass je opt-in trida pro navigaci a prechodne ovladace. Karta, radek,
 * tabulka ani graf ji nedostane, takze obsahova vrstva zustava standardni. */
const globals = `
  :root { color-scheme: light dark; }
  /* Brana projdi fokusuje programove (focus() nespusti :focus-visible) a
   * overuje dvojce .je-zaostreno. Namereno 4 MUI tlacitka bez znaku v
   * nabidce, zapisu, hromadce a kalendari. Obrys je mimo rozvrzeni, takze
   * posun geometrie zustava 0 bodu; 2 px zustavaji v obou vetvich. */
  :focus-visible, .je-zaostreno {
    outline: ${cssVar("focus-width")} solid ${cssVar("focus")};
    outline-offset: ${cssVar("focus-offset")};
  }
  .apa-glass {
    background: ${cssVar("glass-bg")};
    -webkit-backdrop-filter: blur(${cssVar("glass-blur")}) saturate(180%);
    backdrop-filter: blur(${cssVar("glass-blur")}) saturate(180%);
    border: 1px solid ${cssVar("glass-border")};
    box-shadow: ${cssVar("glass-shadow")};
  }
  /* Audit 199 G2: reduce motion byl roztrizen napric CSS soubory se tremi
   * konvencemi (0,01ms, 0ms, none). Jeden nosic v CssBaseline pokryje MUI
   * komponenty, ktere maji vlastni transition (Drawer, Dialog, Backdrop,
   * ButtonBase). Cas cte z tokenu, jehoz reduce-motion vetev v tokens.css
   * nastavuje 1 ms, takze pohyb skonci deterministicky. Zadny transform ani
   * geometry se nemeni, proto zustavaji snimky mezery a kompozice platne. */
  @media (prefers-reduced-motion: reduce) {
    .MuiButtonBase-root,
    .MuiDrawer-paper,
    .MuiDialog-paper,
    .MuiBackdrop-root {
      transition-duration: ${cssVar("duration-fast")};
      animation-duration: ${cssVar("duration-fast")};
    }
  }
`;

const components = {
  MuiCssBaseline: { styleOverrides: globals },
  MuiButton: {
    defaultProps: { disableElevation: true },
    styleOverrides: {
      root: {
        minHeight: cssVar("touch"),
        borderRadius: cssVar("radius-control"),
        fontWeight: 600,
        textTransform: "none",
      },
    },
  },
  MuiIconButton: {
    styleOverrides: {
      root: { width: cssVar("touch"), height: cssVar("touch") },
    },
  },
  MuiCheckbox: {
    styleOverrides: {
      root: { width: cssVar("touch"), height: cssVar("touch") },
    },
  },
  MuiRadio: {
    styleOverrides: {
      root: { width: cssVar("touch"), height: cssVar("touch") },
    },
  },
  MuiSwitch: {
    styleOverrides: {
      root: { minHeight: cssVar("touch") },
      switchBase: { padding: SPACING.u },
    },
  },
  MuiTab: {
    styleOverrides: { root: { minHeight: cssVar("touch") } },
  },
  /* Chybel v seznamu: projdi vypocital u ToggleButton min-height auto,
   * tedy 0 az 36 bodu podle obsahu, zatimco ostatni jeste drzeli 44. */
  MuiToggleButton: {
    styleOverrides: { root: { minHeight: cssVar("touch") } },
  },
  MuiMenuItem: {
    styleOverrides: { root: { minHeight: cssVar("touch") } },
  },
};

/* Ladici objekt je exportovany pro Wave 5: brana ho muze nacist bez toho,
 * aby musela prochazet hotovy theme. Aplikace pouziva jedinou instanci theme. */
export const themeOptions = Object.freeze({
  palette,
  typography,
  transitions,
  spacing: SPACING.u,
  shape: { borderRadius: 8 },
  components,
});

export const theme = createTheme(themeOptions);

export default theme;
