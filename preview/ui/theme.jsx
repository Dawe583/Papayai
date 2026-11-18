/*
 * Jeden MUI theme pro React vrstvu Papayai (D73 technicky, D79 vizualni prestavba).
 * Barvy zustavaji v JS jako konketni hex odvozene z --apa-* tokenu: MUI
 * colorManipulator (alpha, lighten, getContrastText) neum var(), takze by mu
 * z var() vzniklo NaN a vypocty kontrastu by se zrutily. CSS promenne ridi
 * kuzi, kontrast a transparentnost bez prepisovani theme objektu za behu a bez
 * druheho theme (Apple dark-mode.md zakazuje aplikacni prepinac vzhledu).
 *
 * D79 smazal rozdil mezi MUI a CSS typografii. Drive se MUI ridil vychozimi
 * 16/14 px, zatimco --apa-font-size-* zil v CSS jako 15/13 px; vysledkem byly
 * dve rozdilne stupnice v jednom okne. Typography nyni konzumuje stejny token
 * slovnik jako zbytek vrstvy (TYPE_SCALE nize). Paleta ma skutecny hover odstin
 * z --apa-accent-hover, komponenty maji doplnene chybejici 44 px cile a globals
 * nesou vsechny tri HIG vetve (contrast, reduced transparency, forced colors).
 * Kazdy textovy par v LIGHT_TOKENS/DARK_TOKENS je >= 4,5:1 a kazda interaktivni
 * komponenta ma cil >= 44 px (--apa-touch). Zadna latka, rohatka ani snapshot se
 * v tomto souboru nemeni; zmenu geometrie a barev meri integrator pod zamkem.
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

/* Presny seznam vsech CSS promennych. Brana muze overit, ze zadna nechybi.
 * D79: zadny novy --apa-* token pridan nebyl; vsech 50 jmen uz existuje v
 * tokens.css. Rozsah se tuto zustava uzavreny. */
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
 * Vse nad 4,5:1 (WCAG AA, Apple accessibility.md). D79 hodnoty nemeni. */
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

/* D79: MUI ciselne spacing(6) vraci 48 px, ale --apa-s6 je 72 px. App kod,
 * ktery potrebuje posledni step reskalovaneho slouku, nema jak se k nemu pres
 * theme.spacing dostat. Helper vraci sam token, takze hodnota zustava systemova
 * v obou kuzich i pod contrast; mimo 1 az 6 se nic nevygeneruje. */
export const spacingToken = (step) => {
  if (!Object.prototype.hasOwnProperty.call(SPACING, `s${step}`)) return 0;
  return cssVar(`s${step}`);
};

/* D79: jedna mapa z MUI variant na --apa-* tokeny. Drive mela kazda varianta
 * jen fontWeight a velikost/radkovani brala z MUI vychozich hodnot (16/14 px),
 * takze MUI text a CSS text mely dve stupnice. Mapa je exportovana, aby brana
 * mohla overit, ze se zadna varianta nevratila k literalu. Vahy jsou 400/500/600
 * (HIG typography.md zakazuje light vahy) a velikosti 11/13/15/20/28/34 px z
 * tokens.css:71-76; minimum 11 px drzi Dynamic Type (02-apple-hig-requirements). */
export const TYPE_SCALE = Object.freeze({
  h1: { size: "font-size-hero", weight: "weight-semibold", line: "line-tight" },
  h2: { size: "font-size-xl", weight: "weight-semibold", line: "line-tight" },
  h3: { size: "font-size-lg", weight: "weight-semibold", line: "line-tight" },
  h4: { size: "font-size-lg", weight: "weight-semibold", line: "line-tight" },
  h5: { size: "font-size-lg", weight: "weight-medium", line: "line-base" },
  h6: { size: "font-size-md", weight: "weight-semibold", line: "line-base" },
  subtitle1: { size: "font-size-md", weight: "weight-medium", line: "line-base" },
  subtitle2: { size: "font-size-sm", weight: "weight-medium", line: "line-base" },
  body1: { size: "font-size-md", weight: "weight-regular", line: "line-base" },
  body2: { size: "font-size-sm", weight: "weight-regular", line: "line-base" },
  caption: { size: "font-size-xs", weight: "weight-regular", line: "line-base" },
  overline: { size: "font-size-xs", weight: "weight-medium", line: "line-loose" },
  button: { size: "font-size-sm", weight: "weight-semibold", line: "line-base" },
});

const typeVariant = (name) => ({
  fontSize: cssVar(TYPE_SCALE[name].size),
  fontWeight: cssVar(TYPE_SCALE[name].weight),
  lineHeight: cssVar(TYPE_SCALE[name].line),
});

/* MUI vola alpha() a getContrastRatio() nad barvami palety (napr. ripple a
 * hover). colorManipulator neum var(--apa-*), proto paleta nese konketni
 * hex hodnoty z LIGHT_TOKENS. CSS promenne zustavaji pro vlastni CSS a pro
 * prefers-color-scheme; hodnoty se od stejnych tokenu odvozuji. */
const palette = {
  mode: "light",
  /* D79 oprava: light i dark byly drive totozne s main, takze se odstin tlacitka
   * pri hover/restisku vubec nemenil, prestoze --apa-accent-hover (#005bbb,
   * 6,53:1 s bílou) v tokens.css existuje. Dark nyni nese realny press odstin;
   * main zustava schvalena hodnota --ui-accent z kuzi Den (#0066d6). */
  primary: {
    main: LIGHT_TOKENS.accent,
    light: LIGHT_TOKENS.accent,
    dark: LIGHT_TOKENS.accentHover,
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
    dark: LIGHT_TOKENS.accentHover,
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
    /* D14: MenuItem/TableRow/Autocomplete/Chip/Skeleton cti action.hover primo,
     * Button/IconButton/ToggleButton pres alpha(_, hoverOpacity). Opaqni #48484a
     * a hoverOpacity 0 daly plne pruhledny, tedy zadny hover. Navrat k defaultu. */
    hover: "rgba(0, 0, 0, 0.04)",
    /* Vychozi vypln MuiChip byla #d2d2d7, tedy 256 mereni mimo slovnik.
     * #f5f5f7 je vypoctena hodnota --ui-page v kuzi Den. */
    selected: LIGHT_TOKENS.surface,
    disabled: LIGHT_TOKENS.textTertiary,
    disabledBackground: LIGHT_TOKENS.surface,
    focus: LIGHT_TOKENS.focus,
    hoverOpacity: 0.04,
    selectedOpacity: 0,
    focusOpacity: 0,
    activatedOpacity: 0,
    disabledOpacity: 0,
  },
};

/* HIG typography.md: "in general, avoid light font weights". fontWeightLight
 * je 400, aby ani pozdejsi variant nemohl sklouznout na 300. textTransform none
 * drzi popisky v title style misto MUI vychozich velkych pismen. Rodina je
 * sjednena se skutecnym @font-face v sestavenem artefaktu (build.mjs:26
 * prejmenuje "Plus Jakarta Sans Variable" na "Plus Jakarta Display" v CSS). */
const typography = {
  fontFamily:
    '"Plus Jakarta Display", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  fontWeightLight: cssVar("weight-regular"),
  fontWeightRegular: cssVar("weight-regular"),
  fontWeightMedium: cssVar("weight-medium"),
  fontWeightBold: cssVar("weight-semibold"),
  h1: typeVariant("h1"),
  h2: typeVariant("h2"),
  h3: typeVariant("h3"),
  h4: typeVariant("h4"),
  h5: typeVariant("h5"),
  h6: typeVariant("h6"),
  subtitle1: typeVariant("subtitle1"),
  subtitle2: typeVariant("subtitle2"),
  body1: typeVariant("body1"),
  body2: typeVariant("body2"),
  caption: typeVariant("caption"),
  overline: typeVariant("overline"),
  button: { ...typeVariant("button"), textTransform: "none" },
};

/* HIG motion.md a tokens.css:49-51: themeOptions do ted nemel klic transitions,
 * takze MUI bezely na vychozich 150/200/250/300/375 ms (a 225/195 ms pro
 * obrazovky). Zrcadlime --apa-duration-fast (120 ms), --apa-duration-base
 * (220 ms) a --apa-ease. Cisla jsou literal, protoze MUI transitions.create
 * neum var(). Kratka vetev pro navrat a odchod, delsi pro vstup a zmenu
 * rozvrzeni; zadna z men neni soucasti geometrie ci barev. */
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

/* Globalni pravidla v CssBaseline: vidtelny focus, jediny nosic skla a vsechny
 * HIG vetve pro vnimani. .apa-glass je opt-in trida pro navigaci a prechodne
 * ovladace. Karta, radek, tabulka ani graf ji nedostane, takze obsahova vrstva
 * zustava standardni. */
const globals = `
  :root { color-scheme: light dark; }
  /* Brana projdi fokusuje programove (focus() nespusti :focus-visible) a
   * overuje dvojce .je-zaostreno. Obrys je mimo rozvrzeni, takze posun
   * geometrie zustava 0 bodu; 2 px zustavaji v obou vetvich. */
  :focus-visible, .je-zaostreno {
    /* controls.css:26-31 zdokumentoval 3 tlacitka s outline none 0 px, kdyz
     * token nebyl nahrany. Fallback drzi 2 px i bez tokens.css. */
    outline: var(--apa-focus-width, 2px) solid var(--apa-focus, currentColor);
    outline-offset: var(--apa-focus-offset, 2px);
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
   * ButtonBase). D79 pridava i Popover, Snackbar a Skeleton, aby zadna cast
   * MUI vrstvy nezustala na plnem casu. Cas cte z tokenu, jehoz reduce-motion
   * vetev v tokens.css nastavuje 1 ms, takze pohyb skonci deterministicky. */
  @media (prefers-reduced-motion: reduce) {
    .MuiButtonBase-root,
    .MuiDrawer-paper,
    .MuiDialog-paper,
    .MuiBackdrop-root,
    .MuiPopover-paper,
    .MuiSnackbar-root,
    .MuiSkeleton-root {
      transition-duration: ${cssVar("duration-fast")};
      animation-duration: ${cssVar("duration-fast")};
    }
  }
  /* Apple accessibility.md: Increase Contrast a Reduce Transparency nesmi
   * nechat pruhledne sklo snizit kontrast textu. Hodnoty jsou totozne s vetvemi
   * v tokens.css:144-170, takze se nic noveho nevyviji; duplicita v CssBaseline
   * je zamerne bezpecna, protoze .apa-glass muze zit i mimo tokens.css. */
  @media (prefers-contrast: more), (prefers-reduced-transparency: reduce) {
    .apa-glass {
      background: ${cssVar("surface")};
      border-color: ${cssVar("separator")};
      box-shadow: none;
      -webkit-backdrop-filter: none;
      backdrop-filter: none;
    }
  }
  /* Forced colors (Windows High Contrast): system barvy musi vyhrat nad
   * vlastnimi hex hodnotami, jinak se obrys a sklo ztrati. */
  @media (forced-colors: active) {
    .apa-glass {
      background: Canvas;
      border-color: CanvasText;
      box-shadow: none;
      -webkit-backdrop-filter: none;
      backdrop-filter: none;
    }
    :focus-visible, .je-zaostreno { outline-color: CanvasText; }
  }
  /* MUI drzi light palette i v tmave kuzi (colorManipulator neum var()). Text
   * a outline vstupu proto v Noci prebira --apa-* tokeny, aby se neobjevil
   * tmavy inkoust na tmavem podklade. Vyplne se zde nemeni, material gate
   * je meren oddelene. */
  @media (prefers-color-scheme: dark) {
    .MuiInputBase-input, .MuiSelect-select { color: ${cssVar("text")}; }
    .MuiInputLabel-root, .MuiFormLabel-root, .MuiFormHelperText-root {
      color: ${cssVar("text-secondary")};
    }
    .MuiOutlinedInput-notchedOutline { border-color: ${cssVar("separator")}; }
    /* Dialog, menu a popover sedi v portalu mimo app-content. MUI jim dava
     * light palette, tedy bily papir, zatimco predchozi radek dal light text.
     * Vysledek byl #f5f5f7 na #ffffff, cca 1,09:1. Pozadi z tokenu to opravi. */
    .MuiDialog-paper, .MuiMenu-paper, .MuiPopover-paper {
      color: ${cssVar("text")};
      background-color: ${cssVar("surface-2")};
      background-image: none;
    }
    .MuiTooltip-tooltip {
      background-color: ${cssVar("surface-2")};
      color: ${cssVar("text")};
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
        fontWeight: cssVar("weight-semibold"),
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
  /* D79 doplnuje chybejici cilove plochy. Autocomplete option mel 44 px jen
   * lokalne v Inbox.jsx (slotProps.popper.sx), takze se pri zmene slotu ztratil;
   * centralizace do theme drzi HIG buttons.md pro vsechny workspaces. */
  MuiAutocomplete: {
    styleOverrides: { option: { minHeight: cssVar("touch") } },
  },
  MuiInputBase: {
    styleOverrides: { root: { minHeight: cssVar("touch") } },
  },
  MuiFab: {
    styleOverrides: {
      root: { minWidth: cssVar("touch"), minHeight: cssVar("touch") },
    },
  },
  /* Tvar kapsle z --apa-radius-capsule; HIG jmenuje "capsule shape", ne cislo. */
  MuiChip: {
    styleOverrides: { root: { borderRadius: cssVar("radius-capsule") } },
  },
  MuiTooltip: {
    styleOverrides: {
      tooltip: {
        backgroundColor: cssVar("surface-2"),
        color: cssVar("text"),
        fontSize: cssVar("font-size-xs"),
      },
    },
  },
  MuiDivider: {
    styleOverrides: { root: { borderColor: cssVar("separator") } },
  },
};

/* Ladici objekt je exportovany pro Wave 5: brana ho muze nacist bez toho,
 * aby musela prochazet hotovy theme. Aplikace pouziva jedinou instanci theme. */
export const themeOptions = Object.freeze({
  palette,
  typography,
  transitions,
  spacing: SPACING.u,
  /* 8 px zustava cislem, protoze MUI shape.borderRadius vstupuje do vypoctu
   * dalsich radionu; hodnota se shoduje s --apa-radius-control (tokens.css:40). */
  shape: { borderRadius: 8 },
  components,
});

export const theme = createTheme(themeOptions);

export default theme;
