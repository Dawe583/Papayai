/* D99 - MUI theme bridge nad themeData.js. */
import { createTheme } from "@mui/material/styles";
import { DEFAULT_APPEARANCE, buildAppThemeOptions } from "./themeData";

export * from "./themeData";

export function createAppTheme(resolvedMode = "dark", appearance = DEFAULT_APPEARANCE) {
  return createTheme(buildAppThemeOptions(resolvedMode, appearance));
}

export const theme = createAppTheme("dark", DEFAULT_APPEARANCE);
export const lightTheme = createAppTheme("light", DEFAULT_APPEARANCE);
