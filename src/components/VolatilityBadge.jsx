/* D89 - odznak rocni volatility z pole cen. Vypocet i popisek bereme z cistych
   modulu data/volatility, zadna data se nevymysli a vstup se nikdy nemeni.
   UI anglicky, komentare cesky bez diakritiky. Vsechny znaky jsou ASCII,
   zakazane pomlcky U+2010 az U+2015 a U+2212 se do souboru nedostanou. */
import { annualizedVol, volatilityLabel } from "../data/volatility.js";

/* Barva je odkaz na design token, ne raw hex. Pasma sedi na popisku z modulu.
   Nizka a stredni volatilita jsou klidnejsi, vysoka a extremni upozornuji. */
const BAND_COLORS = {
  Low: "var(--success)",
  Moderate: "var(--warning)",
  High: "var(--danger)",
  Extreme: "var(--danger)",
};

/* Popisek pasma slouzi i jako pripona tridy, aby byl jasny i bez CSS. */
function bandClass(label) {
  return "volatility-badge volatility-badge--" + label.toLowerCase();
}

export default function VolatilityBadge({ prices }) {
  const annualPct = annualizedVol(prices);
  const label = volatilityLabel(annualPct);

  /* Bez platneho vypoctu neni co zobrazit, zadna vymyslena nula. */
  if (annualPct === null || label === null) {
    return <span className="volatility-badge volatility-badge--empty">Volatility unavailable</span>;
  }

  const color = BAND_COLORS[label] || "var(--text-secondary)";
  const display = annualPct.toFixed(1) + "%";

  return (
    <span className={bandClass(label)} style={{ color }}>
      {label} {display}
    </span>
  );
}
