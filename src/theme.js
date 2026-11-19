/* D95 - MUI theme sladene s Apple Titanium a Cobalt tokeny v tokens.css.
   Tma je vychozi rezim, svetlo se zapina pres data-theme a lightTheme.
   Zadne zelene barvy, komentare cesky bez diakritiky. */
import { createTheme } from "@mui/material/styles";

const systemFont =
  '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

/* Spolecna konfigurace komponent pro oba rezimy. */
function createAppTheme({ mode, palette, outlinedBg }) {
  return createTheme({
    palette: { mode, ...palette },
    shape: { borderRadius: 12 },
    spacing: 8,
    typography: {
      fontFamily: systemFont,
      button: { textTransform: "none", fontWeight: 600, letterSpacing: "-0.01em" },
    },
    components: {
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { minHeight: 44, borderRadius: 999, textTransform: "none", fontWeight: 600 },
        },
      },
      MuiTextField: { defaultProps: { variant: "outlined", fullWidth: true } },
      MuiOutlinedInput: {
        styleOverrides: { root: { borderRadius: 12, background: outlinedBg } },
      },
      MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
      MuiCard: { defaultProps: { elevation: 0 } },
    },
  });
}

/* Tmavy zaklad: Apple System Blue, Iris a Electric Sky. */
export const theme = createAppTheme({
  mode: "dark",
  palette: {
    primary: { main: "#0A84FF", contrastText: "#FFFFFF" },
    secondary: { main: "#A78BFA", contrastText: "#FFFFFF" },
    error: { main: "#FF453A", contrastText: "#FFFFFF" },
    warning: { main: "#FBBF24", contrastText: "#090B10" },
    success: { main: "#38BDF8", contrastText: "#090B10" },
    background: { default: "#090B10", paper: "#171C29" },
    text: { primary: "#F5F7FA", secondary: "#9BA4B8" },
    divider: "rgba(255, 255, 255, 0.08)",
  },
  outlinedBg: "#111520",
});

/* Svetla alternativa pro data-theme="light": Apple Blue a ciste bile karty. */
export const lightTheme = createAppTheme({
  mode: "light",
  palette: {
    primary: { main: "#0071E3", contrastText: "#FFFFFF" },
    secondary: { main: "#6D28D9", contrastText: "#FFFFFF" },
    error: { main: "#DC2626", contrastText: "#FFFFFF" },
    warning: { main: "#B45309", contrastText: "#FFFFFF" },
    success: { main: "#0284C7", contrastText: "#FFFFFF" },
    background: { default: "#F5F6FA", paper: "#FFFFFF" },
    text: { primary: "#0F172A", secondary: "#475569" },
    divider: "rgba(15, 23, 42, 0.09)",
  },
  outlinedBg: "#FFFFFF",
});
