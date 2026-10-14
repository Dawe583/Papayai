import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import theme from "../../third_party/vision-ui-dashboard-react/src/assets/theme/index.js";
import VisionApp from "./VisionApp.jsx";
import "./driver.css";
import "./overview.css";
import "./shell.css";

const root = document.getElementById("papayai-vision-shell-root");
if (root) {
  createRoot(root).render(
    <ThemeProvider theme={theme}>
      <VisionApp />
    </ThemeProvider>
  );
}
