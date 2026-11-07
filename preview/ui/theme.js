import { createTheme } from "@mui/material/styles";
import theme from "./vendor/vision-ui/src/assets/theme/index.js";
import colors from "./vendor/vision-ui/src/assets/theme/base/colors.js";

export const visionColors = {
  body: colors.dark.body,
  dark: colors.secondary.main,
  text: "#cbd5e1",
  textOnDark: "#cbd5e1",
  white: colors.white.main,
  primary: colors.primary.main,
  brand: colors.brand.main,
  brandOnDark: "#8fc5ff",
  success: colors.success.main,
  warning: colors.warning.main,
  error: colors.error.main,
  card: `linear-gradient(${colors.gradients.cardDark.deg}deg, ${colors.gradients.cardDark.main}, ${colors.gradients.cardDark.state})`,
  templateCard: `linear-gradient(${colors.gradients.card.deg}deg, ${colors.gradients.card.main}, ${colors.gradients.card.state})`,
  sidenav: `linear-gradient(${colors.gradients.sidenav.deg}deg, ${colors.gradients.sidenav.main}, ${colors.gradients.sidenav.state})`
};

const lightBackground = "#f4f6fb";

function paletteWithDarkSurfaceTokens(palette) {
  return {
    ...palette,
    text: { ...palette.text, onDark: visionColors.textOnDark },
    primary: { ...palette.primary, onDark: visionColors.brandOnDark }
  };
}



export function visionTheme(mode = "dark") {
  const light = mode === "light";
  const palette = paletteWithDarkSurfaceTokens(light
    ? {
        ...theme.palette,
        mode: "light",
        background: {
          ...theme.palette.background,
          default: lightBackground,
          paper: colors.white.main
        },
        text: {
          ...theme.palette.text,
          main: "#475467",
          focus: "#1f2937",
          primary: "#1f2937",
          secondary: "#475467"
        },
        gradients: {
          ...theme.palette.gradients,
          sidenav: {
            ...theme.palette.gradients.sidenav,
            main: `${colors.secondary.main} 19.41%`,
            state: `${colors.dark.focus} 76.65%`
          }
        },
        dark: { ...colors.dark, body: lightBackground }
      }
    : { ...theme.palette, mode: "dark" });
  const baseStyles = theme.components.MuiCssBaseline?.styleOverrides || {};

  return light
    ? createTheme({
        ...theme,
        palette,
        components: {
          ...theme.components,
          MuiCssBaseline: {
            ...theme.components.MuiCssBaseline,
            styleOverrides: {
              ...baseStyles,
              html: { ...baseStyles.html, background: lightBackground, backgroundColor: lightBackground },
              body: {
                ...baseStyles.body,
                background: lightBackground,
                backgroundColor: lightBackground,
                backgroundImage: "none",
                minHeight: "100vh",
                "--vision-text-on-dark": "#1f2937",
                "--vision-text-strong": "#1f2937",
                "--vision-primary-on-dark": "#005ac5"
              }
            }
          },
          MuiFormControlLabel: {
            ...theme.components.MuiFormControlLabel,
            styleOverrides: {
              ...theme.components.MuiFormControlLabel?.styleOverrides,
              label: {
                ...theme.components.MuiFormControlLabel?.styleOverrides?.label,
                color: "var(--vision-text-strong, #1f2937)"
              }
            }
          },
          MuiDialog: {
            ...theme.components.MuiDialog,
            styleOverrides: {
              ...theme.components.MuiDialog?.styleOverrides,
              paper: {
                ...theme.components.MuiDialog?.styleOverrides?.paper,
                backgroundColor: colors.white.main,
                backgroundImage: "none",
                border: "1px solid #d0d5dd",
                borderRadius: theme.borders.borderRadius.lg,
                color: "#1f2937"
              }
            }
          },
          MuiDialogTitle: {
            ...theme.components.MuiDialogTitle,
            styleOverrides: {
              ...theme.components.MuiDialogTitle?.styleOverrides,
              root: { ...theme.components.MuiDialogTitle?.styleOverrides?.root, color: "#1f2937" }
            }
          }
        }
      })
    : {
        ...theme,
        palette,
        components: {
          ...theme.components,
          MuiCssBaseline: {
            ...theme.components.MuiCssBaseline,
            styleOverrides: {
              ...baseStyles,
              body: {
                ...baseStyles.body,
                "--vision-text-on-dark": visionColors.textOnDark,
                "--vision-text-strong": visionColors.white,
                "--vision-primary-on-dark": visionColors.brandOnDark
              }
            }
          },
          MuiFormControlLabel: {
            ...theme.components.MuiFormControlLabel,
            styleOverrides: {
              ...theme.components.MuiFormControlLabel?.styleOverrides,
              label: {
                ...theme.components.MuiFormControlLabel?.styleOverrides?.label,
                color: "var(--vision-text-strong, #ffffff)"
              }
            }
          },
          MuiDialog: {
            ...theme.components.MuiDialog,
            styleOverrides: {
              ...theme.components.MuiDialog?.styleOverrides,
              paper: {
                ...theme.components.MuiDialog?.styleOverrides?.paper,
                backgroundColor: colors.secondary.main,
                backgroundImage: "none",
                border: `1px solid ${colors.borderCol.main}`,
                borderRadius: theme.borders.borderRadius.lg,
                color: colors.white.main
              }
            }
          },
          MuiDialogTitle: {
            ...theme.components.MuiDialogTitle,
            styleOverrides: {
              ...theme.components.MuiDialogTitle?.styleOverrides,
              root: { ...theme.components.MuiDialogTitle?.styleOverrides?.root, color: colors.white.main }
            }
          }
        }
      };
}
