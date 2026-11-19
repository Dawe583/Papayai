/* D89 - tlacitka pro export radku do CSV a JSON. Nic nezapisuje trvale,
   vsechno probiha v pameti pres exportni helpery z data/export. UI anglicky,
   komentare cesky bez diakritiky. Zakazane pomlcky a CJK se sem nedostanou. */
import { toCSV, toJSON, downloadText } from "../data/export.js";

/* Sousedni tlacitka. Prazdne radky vypnou obe tlacitka. */
const WRAPPER_STYLE = {
  display: "flex",
  flexWrap: "wrap",
  gap: "var(--s2)",
};

export default function ExportButtons({ rows, columns, filename = "market-data" }) {
  const seznam = Array.isArray(rows) ? rows : [];
  const disabled = seznam.length === 0;

  function exportCSV() {
    downloadText(toCSV(seznam, columns), `${filename}.csv`, "text/csv;charset=utf-8");
  }

  function exportJSON() {
    downloadText(toJSON(seznam), `${filename}.json`, "application/json;charset=utf-8");
  }

  return (
    <div className="export-buttons" style={WRAPPER_STYLE} role="group" aria-label="Export data">
      <button type="button" className="app-nav-btn" onClick={exportCSV} disabled={disabled}>
        Export CSV
      </button>
      <button type="button" className="app-nav-btn" onClick={exportJSON} disabled={disabled}>
        Export JSON
      </button>
    </div>
  );
}
