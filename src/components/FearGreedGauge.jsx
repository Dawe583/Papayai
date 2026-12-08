/* D89 - kruhovy indikator Fear & Greed s barevnymi pasmy, ticks a markerem.
   UI anglicky, komentare cesky. Zadne vymyslene hodnoty, jen API input. */

/* Popisek i barvu bereme ze spolecneho modulu, aby pasma sedela vsude. */
import { sentimentLabel, sentimentColor } from "../data/sentiment.js";

/* Polomer v uzivatelskych souradnicich viewBoxu 140x140. */
const RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/* Pasma indexu 0-100 podle alternative.me a barvy z token skaly. */
const ZONES = [
  { to: 25, color: "var(--danger)" },
  { to: 45, color: "var(--warning)" },
  { to: 55, color: "var(--text-secondary)" },
  { to: 75, color: "var(--accent-lime)" },
  { to: 100, color: "var(--success)" },
];

const MAX = 100;

/* Chybejici nebo neplatna hodnota neni nula, ale stav "bez dat". */
function valueOf(sentiment) {
  if (!sentiment || sentiment.value === null || sentiment.value === undefined) return null;
  const value = Number(sentiment.value);
  if (!Number.isFinite(value)) return null;
  return Math.min(MAX, Math.max(0, value));
}

/* Bod na kruznici podle hodnoty 0-100; kruh zacina ve 12 hodin, otoci se o -90. */
function bodNaKruznici(hodnota, radius) {
  const uhel = (hodnota / MAX) * 2 * Math.PI - Math.PI / 2;
  return {
    x: 70 + radius * Math.cos(uhel),
    y: 70 + radius * Math.sin(uhel),
  };
}

export default function FearGreedGauge({ sentiment, loading }) {
  /* Bhem nacitani neukazujeme zadne vymyslene cislo. */
  const value = loading ? null : valueOf(sentiment);
  const hasData = value !== null;

  const offset = CIRCUMFERENCE * (1 - (hasData ? value / MAX : 0));
  const fillColor = hasData ? sentimentColor(value) : "var(--text-tertiary)";
  const display = hasData ? String(value) : "No data";
  const label = hasData ? sentimentLabel(value) : "";

  /* Hrany mezi pasmy - jemne znacky na obvodu plus ukazatele 0/100. */
  const ticks = [0, 25, 45, 55, 75, 100].map((t) => {
    const outer = bodNaKruznici(t, RADIUS + 10);
    const inner = bodNaKruznici(t, RADIUS + 6);
    return { t, x1: inner.x, y1: inner.y, x2: outer.x, y2: outer.y };
  });

  /* Marker aktualni hodnoty - bod na obvodu v barve pasma. */
  const marker = hasData ? bodNaKruznici(value, RADIUS) : null;

  /* Popisek pro asistivni techniku: hodnota, pasmo a pripadna klasifikace API. */
  const parts = [display, label];
  const classification = sentiment && sentiment.classification;
  if (classification && classification.toLowerCase() !== label.toLowerCase()) {
    parts.push(classification);
  }
  const ariaLabel = parts.filter(Boolean).join(", ");

  /* Souhrn a tabulka pro ctecky; vizualni gauge zustava beze zmeny. */
  const souhrn = hasData
    ? `Fear and Greed index: ${display}${label ? ", " + label : ""}.`
    : "Fear and Greed index: no data recorded.";

  /* Segmenty pasem pres cely obvod: kazde pasmo presne svuj dil.
     Bez dat se pasma vykresli neutralne sede, aby gauge nevypadal jako
     realna mereni (barevne zony bez cisla imitovaly ziva data). */
  const segmenty = [];
  let zacatek = 0;
  for (const zone of ZONES) {
    const dil = (zone.to - zacatek) / MAX;
    segmenty.push({
      color: hasData ? zone.color : "var(--text-tertiary)",
      delka: Math.max(CIRCUMFERENCE * dil - 2, 0),
      posun: -CIRCUMFERENCE * (zacatek / MAX),
    });
    zacatek = zone.to;
  }

  return (
    <>
    <div
      className="gauge gauge--feargreed"
      style={{ color: fillColor }}
      role="img"
      aria-label={ariaLabel}
    >
      <div className="gauge-ring">
      {/* Rotaci o -90 stupnu nastavuje trida gauge-svg v gauge.css. */}
      <svg className="gauge-svg" viewBox="0 0 140 140">
        <circle className="gauge-track" cx="70" cy="70" r={RADIUS} />

        {/* Barevna pasma kontextu - tlumeny podklad pod hlavni vypln. */}
        {segmenty.map((seg, i) => (
          <circle
            key={`zone-${i}`}
            cx="70"
            cy="70"
            r={RADIUS + 8}
            fill="none"
            stroke={seg.color}
            strokeWidth="3"
            strokeDasharray={`${seg.delka} ${CIRCUMFERENCE}`}
            strokeDashoffset={seg.posun}
            opacity="0.55"
          />
        ))}

        {/* Ticks na hranach pasem */}
        {ticks.map((tick) => (
          <line
            key={`tick-${tick.t}`}
            x1={tick.x1}
            y1={tick.y1}
            x2={tick.x2}
            y2={tick.y2}
            stroke="var(--text-tertiary)"
            strokeWidth="1.2"
            opacity="0.6"
          />
        ))}

        {/* Hlavni vypln aktualni hodnoty */}
        <circle
          className="gauge-fill"
          cx="70"
          cy="70"
          r={RADIUS}
          stroke="currentColor"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
        />

        {/* Marker na hrane vyplne s glow efektem */}
        {marker && (
          <circle
            cx={marker.x}
            cy={marker.y}
            r="4.5"
            fill="var(--bg)"
            stroke="currentColor"
            strokeWidth="2.6"
            style={{ filter: "drop-shadow(0 0 6px currentColor)" }}
          />
        )}
        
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
    </div>
    <p className="sr-only">{souhrn}</p>
    <table className="sr-only">
      <caption>Fear and Greed index values</caption>
      <thead>
        <tr><th scope="col">Metric</th><th scope="col">Value</th></tr>
      </thead>
      <tbody>
        <tr><th scope="row">Index</th><td>{display}</td></tr>
        <tr><th scope="row">Sentiment</th><td>{label || "Not recorded"}</td></tr>
        <tr><th scope="row">Scale</th><td>0 to 100</td></tr>
      </tbody>
    </table>
    </>
  );
}
