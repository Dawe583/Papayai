import { createRoot } from "react-dom/client";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import Button from "@mui/material/Button";
import "@fontsource-variable/plus-jakarta-sans/wght.css";

// D73: React a MUI se vracejí do sestavení. Tohle je jen minimální zkouška,
// zda se bundle sestaví a MUI tlačítko vykreslí do rootu, který přidává build.py.
// Téma podle tokenů přijde ve vlně 1 a shell ve vlně 3 (docs/32-react-mui-rebuild.md).
const root = document.getElementById("papayai-vision-shell-root");
if (root) {
  createRoot(root).render(
    <ThemeProvider theme={createTheme()}>
      <Button variant="contained">React smoke</Button>
    </ThemeProvider>
  );
}
