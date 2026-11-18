/* D87 - MUI theme. MUI potrebuje konkretni hex hodnoty (ne CSS var),
   proto drzi barvy shodne s tokeny v tokens.css. Tma je vychozi rezim,
   svetlo se zapina pres data-theme a exportovany lightTheme. */
import { createTheme } from "@mui/material/styles";

const systemFont =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

/* Spolecna cast pro oba rezimy, lisici se jen paletou a pozadim vstupu. */
function createAppTheme({ mode, palette, outlinedBg }) {
  return createTheme({
    palette: { mode, ...palette },
    shape: { borderRadius: 10 },
    spacing: 8,
    typography: {
      fontFamily: systemFont,
      button: { textTransform: "none", fontWeight: 600 },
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
        styleOverrides: { root: { borderRadius: 10, background: outlinedBg } },
      },
      MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
      MuiCard: { defaultProps: { elevation: 0 } },
    },
  });
}

/* Tmavy zaklad. Primarni teal, sekundarni cyan, doplnky syte. */
export const theme = createAppTheme({
  mode: "dark",
  palette: {
    primary: { main: "#00F19F", contrastText: "#0A0A0C" },
    secondary: { main: "#00E5FF" },
    error: { main: "#FF0026" },
    warning: { main: "#FFDE00" },
    success: { main: "#16EC06" },
    background: { default: "#0A0A0C", paper: "#16161A" },
    text: { primary: "#FFFFFF", secondary: "#A1A1AA" },
    divider: "#2A2A30",
  },
  outlinedBg: "#16161A",
});

/* Svetla alternativa pro data-theme="light". Modry akcent. */
export const lightTheme = createAppTheme({
  mode: "light",
  palette: {
    primary: { main: "#1565C0", contrastText: "#FFFFFF" },
    secondary: { main: "#0093E7" },
    error: { main: "#C62836" },
    warning: { main: "#8A4F00" },
    success: { main: "#1A7F5A" },
    background: { default: "#FFFFFF", paper: "#F2F4F7" },
    text: { primary: "#1C2430", secondary: "#465065" },
    divider: "#DCE3EC",
  },
  outlinedBg: "#FFFFFF",
});
