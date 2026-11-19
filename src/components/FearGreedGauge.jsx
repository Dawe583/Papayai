/* D89 - kruhovy indikator Fear & Greed (SVG gauge). UI anglicky, komentare cesky. */

/* Popisek i barvu bereme ze spolecneho modulu, aby pasma sedela vsude. */
import { sentimentLabel, sentimentColor } from "../data/sentiment.js";

/* Polomer v uzivatelskych souradnicich viewBoxu 120x120 (jako Gauge). */
const RADIUS = 52;

/* Obvod drahy pouzijeme pro stroke-dasharray i vypocet posunu. */
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/* Rozsah indexu alternative.me je pevny 0 az 100. */
const MAX = 100;

/* Chybejici nebo neplatna hodnota neni nula, ale stav "bez dat". */
function valueOf(sentiment) {
  if (!sentiment || sentiment.value === null || sentiment.value === undefined) return null;
  const value = Number(sentiment.value);
  if (!Number.isFinite(value)) return null;
  return Math.min(MAX, Math.max(0, value));
}

export default function FearGreedGauge({ sentiment, loading }) {
  /* Bhem nacitani neukazujeme zadne vymyslene cislo. */
  const value = loading ? null : valueOf(sentiment);
  const hasData = value !== null;

  const offset = CIRCUMFERENCE * (1 - (hasData ? value / MAX : 0));
  const fillColor = hasData ? sentimentColor(value) : "var(--accent)";
  const display = hasData ? String(value) : "No data";
  const label = hasData ? sentimentLabel(value) : "";

  /* Popisek pro asistivni techniku: hodnota, pasmo a pripadna klasifikace API. */
  const parts = [display, label];
  const classification = sentiment && sentiment.classification;
  if (classification && classification.toLowerCase() !== label.toLowerCase()) {
    parts.push(classification);
  }
  const ariaLabel = parts.filter(Boolean).join(", ");

  return (
    <div
      className="gauge"
      style={{ color: fillColor }}
      role="img"
      aria-label={ariaLabel}
    >
      {/* Rotaci o -90 stupnu nastavuje trida gauge-svg v gauge.css. */}
      <svg className="gauge-svg" viewBox="0 0 120 120">
        <circle className="gauge-track" cx="60" cy="60" r={RADIUS} />
        <circle
          className="gauge-fill"
          cx="60"
          cy="60"
          r={RADIUS}
          stroke="currentColor"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="gauge-center">
        <div
          className="gauge-value"
          style={
            hasData
              ? undefined
              : { fontSize: "calc(var(--gauge-size) * 0.12 * var(--gauge-scale))" }
          }
        >
          {display}
        </div>
        {label ? <div className="gauge-label">{label}</div> : null}
      </div>
    </div>
  );
}
