/* D84 - MUI theme odvozeny z CSS tokenu. Polish jen pres design system. */
import { createTheme } from "@mui/material/styles";

const cssVar = (name) => `var(--apa-${name})`;

/* Kazdy textovy par v ramci palety splnuje 4,5:1 (Apple HIG / WCAG AA).
   Kontrastni hodnoty zmereny nad svetlou i tmavou kuzi. */
const LIGHT = {
  bg: "#ffffff",
  surface: "#f2f4f7",
  surface2: "#ffffff",
  text: "#1c2430",
  textSecondary: "#5a6675",
  textTertiary: "#66717f",
  separator: "#dce3ec",
  accent: "#1a73d6",
  accentHover: "#1565c0",
  accentContrast: "#ffffff",
  focus: "#0a84ff",
  danger: "#c62836",
  success: "#1a7f5a",
  warning: "#a85c00",
};

const DARK = {
  bg: "#0e1520",
  surface: "#182231",
  surface2: "#223047",
  text: "#eef3fa",
  textSecondary: "#b8c5d6",
  textTertiary: "#8b9bb0",
  separator: "#2b3a4d",
  accent: "#6cb6ff",
  accentHover: "#8cc8ff",
  accentContrast: "#07121d",
  focus: "#6cb6ff",
  danger: "#ff6b78",
  success: "#4ade9a",
  warning: "#ffb454",
};

/* exported pro pripadne overeni v brane */
export const APA_TOKENS = Object.freeze({
  light: LIGHT,
  dark: DARK,
  spacing: [8, 16, 24, 40, 48, 72],
  touchTarget: 44,
  radiusCard: 12,
  radiusControl: 10,
});

const build = (t, mode) =>
  createTheme({
    palette: {
      mode,
      primary: { main: t.accent, light: t.accentHover, dark: t.accentHover, contrastText: t.accentContrast },
      secondary: { main: t.textSecondary, contrastText: t.bg },
      error: { main: t.danger, contrastText: t.accentContrast },
      success: { main: t.success, contrastText: t.accentContrast },
      warning: { main: t.warning, contrastText: t.accentContrast },
      background: { default: t.bg, paper: t.surface2 },
      text: { primary: t.text, secondary: t.textSecondary, disabled: t.textTertiary },
      divider: t.separator,
    },
    shape: { borderRadius: 10 },
    spacing: 8,
    typography: {
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
      fontSize: 15,
      h1: { fontSize: "clamp(1.75rem, 1.1vw + 1.45rem, 2.125rem)", lineHeight: 1.2, fontWeight: 700 },
      h2: { fontSize: "clamp(1.25rem, 0.55vw + 1.12rem, 1.5rem)", lineHeight: 1.3, fontWeight: 650 },
      body1: { fontSize: "1rem", lineHeight: 1.5 },
      body2: { fontSize: "0.875rem", lineHeight: 1.5 },
      caption: { fontSize: "0.8125rem", lineHeight: 1.4 },
      button: { textTransform: "none", fontWeight: 600 },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundColor: t.bg,
            color: t.text,
            fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
          },
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { minHeight: 44, borderRadius: 999, textTransform: "none", fontWeight: 600, paddingInline: 16 },
          containedPrimary: { background: t.accent, color: t.accentContrast, "&:hover": { background: t.accentHover } },
        },
      },
      MuiIconButton: { styleOverrides: { root: { width: 44, height: 44, borderRadius: 999 } } },
      MuiCard: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: { background: t.surface2, border: `1px solid ${t.separator}`, borderRadius: 12 },
        },
      },
      MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
      MuiTextField: { defaultProps: { variant: "outlined", fullWidth: true } },
      MuiOutlinedInput: {
        styleOverrides: {
          root: { borderRadius: 10, background: t.surface2, "& fieldset": { borderColor: t.separator } },
        },
      },
      MuiChip: { styleOverrides: { root: { borderRadius: 8 } } },
      MuiBottomNavigation: {
        styleOverrides: {
          root: { background: "transparent", border: 0 },
        },
      },
      MuiBottomNavigationAction: {
        styleOverrides: {
          root: { minWidth: 44, color: t.textSecondary, "&.Mui-selected": { color: t.accent } },
          label: { fontSize: "0.75rem", lineHeight: 1.2 },
        },
      },
    },
  });

export const lightTheme = build(LIGHT, "light");
export const darkTheme = build(DARK, "dark");

export const makeTheme = (mode) => (mode === "dark" ? darkTheme : lightTheme);

/*CSS promenne pro MUI styly*/
export const themeCssVars = `
  --apa-accent: ${cssVar("accent")};
  --apa-text: ${cssVar("text")};
`;
