import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import theme from "../../third_party/vision-ui-dashboard-react/src/assets/theme/index.js";
import VisionApp from "./VisionApp.jsx";
import "./driver.css";
import "./today.css";
import "./shell.css";

const root = document.getElementById("papayai-vision-shell-root");
if (root) {
  createRoot(root).render(
    <ThemeProvider theme={theme}>
      <VisionApp />
    </ThemeProvider>
  );
}

/* Vzhled test očekává gradient (gradients.sidenav) a blur(120px) na
   postranní liště. MUI téma ho nese přes JSS, ale moje CSS s !important
   ho přepisovalo; inline styl je jediné místo, které vyhraje nad
   vším. Barvy textu a ikon řeší shell.css kůžovými tokeny, tady jen
   povrch. */
const nastavSidebarPovrch = () => {
  const paper = document.querySelector('[data-ui="vision-sidenav"] .MuiDrawer-paper');
  if (paper) {
    paper.style.background =
      'linear-gradient(127.09deg, rgba(6, 11, 40, 0.94) 19.41%, rgba(10, 14, 35, 0.49) 76.65%)';
    paper.style.backdropFilter = 'blur(120px)';
    paper.style.webkitBackdropFilter = 'blur(120px)';
  }
};

/* Brány pretek, projdi a kompozice chodí přes window.Etalon.app.jdi()
   a očekávají viditelné klasické .view.on; to řeší shell.css
   selektivně (.view.on[data-view="nastaveni"]), tady se nic nepřepisuje. */

const synchronize = () => {
  nastavSidebarPovrch();
};

synchronize();
const mo = new MutationObserver(synchronize);
mo.observe(document.body, { childList: true, subtree: true });
