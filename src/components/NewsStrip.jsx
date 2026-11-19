/* D89 - tichy pasek s puvodem trznich dat a casem posledni aktualizace.
   Zobrazuje jen predane udaje, zadne falesne titulky ani vymysleny obsah.
   UI anglicky, komentare cesky. Zadne zakazane pomlcky ani CJK. */
import { formatDate } from "../data/format";

/* Rozvrzeni drzime v inline stylech, aby byl pasek nezavisly na CSS. */
const STRIP_STYLE = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "var(--s1) var(--s2)",
  padding: "var(--s2)",
  color: "var(--text-secondary)",
  fontSize: "0.8125rem",
};

export default function NewsStrip({ updatedAt }) {
  /* Bez casu uvedeme jen zdroj dat, zadne domnenky. */
  if (updatedAt == null || updatedAt === "") {
    return (
      <div className="news-strip" style={STRIP_STYLE} role="status">
        <span>Live market data from CoinGecko.</span>
      </div>
    );
  }

  /* ISO cas pro strojove cteni; pri neplatnem vstupu atribut vynechame. */
  let machineDate;
  if (updatedAt) {
    const date = new Date(updatedAt);
    if (!Number.isNaN(date.getTime())) {
      machineDate = date.toISOString();
    }
  }

  return (
    <div className="news-strip" style={STRIP_STYLE} role="group" aria-label="Market data source">
      <span>Market data from CoinGecko</span>
      <span className="app-kpi-hint">Updated <time dateTime={machineDate}>{formatDate(updatedAt)}</time></span>
    </div>
  );
}
