/* Lazy MUI theme bridge (2026-11-30): App.jsx ho lazy-importuje, takze cely
   MUI+emotion runtime (180k minifikovane) zustava mimo entry chunk a nacina
   se az s prvnim vykreslenim. App shell mezitim ukaze fallback; instalovana
   PWA ma chunk v precache, takze prodleva je jen pri uplne prvni navsteve.
   UI anglicky, komentare cesky bez diakritiky, pouze ASCII. */
import { useMemo } from "react";
import { ThemeProvider, CssBaseline } from "@mui/material";
import { createAppTheme } from "../theme";

export default function MuiThemeBridge({ mode, appearance, children }) {
  const muiTheme = useMemo(
    () => createAppTheme(mode, appearance),
    [mode, appearance]
  );
  return (
    <ThemeProvider theme={muiTheme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
}
