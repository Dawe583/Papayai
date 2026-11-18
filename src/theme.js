/* D86 - MUI theme odvozeny from CSS tokenu. */
import { createTheme } from "@mui/material/styles";

const v = (name) => `var(--${name})`;

export const theme = createTheme({
  palette: {
    mode: "light",
    primary: { main: v("accent"), contrastText: v("accent-contrast") },
    error: { main: v("danger") },
    success: { main: v("success") },
    warning: { main: v("warning") },
    background: { default: v("bg"), paper: v("surface-2") },
    text: { primary: v("text"), secondary: v("text-secondary") },
    divider: v("separator"),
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
      styleOverrides: { root: { borderRadius: 10, background: v("surface-2") } },
    },
    MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
    MuiCard: { defaultProps: { elevation: 0 } },
  },
});
