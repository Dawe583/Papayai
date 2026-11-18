/* D86 - MUI theme. MUI potrebuje konkretni barvy (ne CSS var),
   proto drzi hex hodnoty shodne s tokeny v tokens.css. */
import { createTheme } from "@mui/material/styles";

export const theme = createTheme({
  palette: {
    mode: "light",
    primary: { main: "#1a73d6", contrastText: "#ffffff" },
    error: { main: "#c62836" },
    success: { main: "#1a7f5a" },
    warning: { main: "#a85c00" },
    background: { default: "#ffffff", paper: "#ffffff" },
    text: { primary: "#1c2430", secondary: "#5a6675" },
    divider: "#dce3ec",
  },
  shape: { borderRadius: 10 },
  spacing: 8,
  typography: {
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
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
      styleOverrides: { root: { borderRadius: 10, background: "#ffffff" } },
    },
    MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
    MuiCard: { defaultProps: { elevation: 0 } },
  },
});
