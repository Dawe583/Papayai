import theme from "./vendor/vision-ui/src/assets/theme/index.js";
import colors from "./vendor/vision-ui/src/assets/theme/base/colors.js";

export const visionColors = {
  body: colors.dark.body,
  dark: colors.secondary.main,
  text: colors.text.main,
  white: colors.white.main,
  primary: colors.primary.main,
  brand: colors.brand.main,
  success: colors.success.main,
  warning: colors.warning.main,
  error: colors.error.main,
  card: `linear-gradient(${colors.gradients.cardDark.deg}deg, ${colors.gradients.cardDark.main}, ${colors.gradients.cardDark.state})`,
  sidenav: `linear-gradient(${colors.gradients.sidenav.deg}deg, ${colors.gradients.sidenav.main}, ${colors.gradients.sidenav.state})`
};

export const visionTheme = theme;
