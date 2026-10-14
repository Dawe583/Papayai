import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import theme from "../../third_party/vision-ui-dashboard-react/src/assets/theme/index.js";
import "./driver.css";
import DriverWorkspace from "./DriverWorkspace.jsx";

const root = document.getElementById("papayai-driver-react-root");
if (root) createRoot(root).render(
  <ThemeProvider theme={theme}>
    <DriverWorkspace />
  </ThemeProvider>
);
