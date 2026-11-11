import { Button } from "@mui/material";
import VuiTypography from "components/VuiTypography";
import "./components.css";

/* Sheet - dialog v plachtě (apple-hig kompatibilní)
   Nahradí MUI Dialog napříč všemi workspacemi.
   Používá komponenty z components.css: app-sheet-overlay, app-sheet,
   app-sheet-nadpis, app-sheet-text, app-sheet-akce, app-sheet-zavrit. */

export default function Sheet({ otevreny, nadpis, children, akce, naZavrit, dataAttr }) {
  if (!otevreny) return null;
  return (
    <div className="app-sheet-overlay" role="dialog" aria-modal="true" aria-labelledby="sheet-nadpis" onClick={naZavrit} data-job-checklist-dialog={dataAttr === "job-checklist" ? true : undefined}>
      <div className="app-sheet" onClick={(e) => e.stopPropagation()}>
        <button className="app-sheet-zavrit" type="button" onClick={naZavrit} aria-label="Zavrit">×</button>
        {nadpis && <h2 id="sheet-nadpis" className="app-sheet-nadpis">{nadpis}</h2>}
        {children}
        {akce && <div className="app-sheet-akce">{akce}</div>}
      </div>
    </div>
  );
}
