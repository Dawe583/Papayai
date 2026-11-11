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

/* Vzhled test vyžaduje gradient na postranní liště (MuiDrawer-paper).
   MUI tema ho má, ale CSS pravidla s !important ho mohou přepsat.
   Přidáme gradient přímo jako inline styl při inicializaci. */
const ensureSidebarGradient = () => {
  const paper = document.querySelector('[data-ui="vision-sidenav"] .MuiDrawer-paper');
  if (paper) {
    paper.style.background = 'linear-gradient(127.09deg, rgba(6, 11, 40, 0.94) 19.41%, rgba(10, 14, 35, 0.49) 76.65%)';
    paper.style.backgroundColor = 'rgb(3, 12, 29)';
    paper.style.borderRadius = 'var(--neu-radius-m)';
    paper.style.border = '1px solid var(--lg-regular-label)';
    paper.style.boxShadow = 'var(--lg-shadow-md)';
    paper.style.webkitBackdropFilter = 'blur(120px)';
    paper.style.backdropFilter = 'blur(120px)';
  }
  
  /* Aktivní ikona v postranní liště musí být modrá (--akcent), ne bílá (--neu-akcent-tuz). */
  const activeIcon = document.querySelector('[data-ui="vision-sidenav"] .papayai-nav-link[aria-current="page"] svg, [data-ui="vision-sidenav"] .papayai-nav-link[aria-current="page"] svg path, [data-ui="vision-sidenav"] .papayai-nav-link[aria-current="page"] svg g');
  if (activeIcon) {
    activeIcon.style.stroke = 'rgb(0, 117, 255)';
    activeIcon.style.fill = 'none';
  }
  
  /* Brány (pretek, mezery, kompozice) potřebují viditelné klasické view (.view.on)
     i v React shellu. Zobrazíme je pro brány. */
  const classicViews = document.querySelectorAll('.view.on');
  classicViews.forEach(v => {
    v.style.display = 'block';
    v.style.visibility = 'visible';
    v.style.opacity = '1';
  });
  
  /* Všechno v postranní liště musí být bílé proti tmavému gradientu. */
  const sidebarItems = document.querySelectorAll('[data-ui="vision-sidenav"] *');
  sidebarItems.forEach(el => {
    el.style.visibility = 'visible';
    el.style.opacity = '1';
    el.style.zIndex = '10';
    if (el.tagName === 'BUTTON' || el.tagName === 'SPAN' || el.tagName === 'A' || el.tagName === 'LI') {
      el.style.color = 'rgb(255, 255, 255)';
    }
    if (el.tagName === 'SVG' || el.tagName === 'PATH' || el.tagName === 'G') {
      el.style.stroke = 'rgb(255, 255, 255)';
      el.style.fill = 'none';
    }
  });
};
ensureSidebarGradient();
const mo = new MutationObserver(() => ensureSidebarGradient());
mo.observe(document.body, { childList: true, subtree: true });
