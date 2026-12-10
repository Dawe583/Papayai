/* D87 - kruhovy indikator (SVG gauge) pro health karty. UI anglicky, komentare cesky. */

/* Polomer v uzivatelskych souradnicich viewBoxu 120x120. */
const RADIUS = 52;

/* Obvod drahy. Pouziva se pro stroke-dasharray i vypocet posunu. */
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/* Chybejici nebo neplatna hodnota neni nula, ale stav "bez dat". */
function ratioOf(value, max) {
  if (value === null || value === undefined) return null;
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return 0;
  return Math.min(1, Math.max(0, value / max));
}

/* Stupnice stavu: nizko cervena, stred jantar, vysoko nebeska modra. */
function recoveryColor(pct) {
  if (pct < 34) return "var(--danger)";
  if (pct < 67) return "var(--warning)";
  return "var(--success)";
}

export default function Gauge({ value, max = 100, label, color, hint, size }) {
  const ratio = ratioOf(value, max);
  const hasData = ratio !== null;

  /* Prazdny kruh pri chybejicich datech, jinak cast obvodu podle pomeru. */
  const offset = CIRCUMFERENCE * (1 - (hasData ? ratio : 0));
  const pct = hasData ? ratio * 100 : 0;

  /* Barva prop ma prednost, jinak odvodena podle skore. */
  const fillColor = color || (hasData ? recoveryColor(pct) : "var(--accent)");
  const display = hasData ? String(value) : "No data";

  /* Popisek pro asistivni techniku: nazev, hodnota a pripadna napoveda. */
  /* Jedina accessibility encoding: role=img + aria-label. Drive tu byl jeste
     sr-only odstavec a tabulka - ctecka oznamila totez 3x za sebou, coz je
     horsi zazitek nez jeden cisty popisek. */
  const ariaLabel = [
    label,
    hasData ? `${display} of ${max}, ${pct.toFixed(0)}% filled` : "No data",
    hint,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <>
    <div
      className="gauge"
      style={{ color: fillColor }}
      role="img"
      aria-label={ariaLabel}
    >
      <div
        className="gauge-ring"
        style={size ? { width: size, height: size } : undefined}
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
      {/* Hint POD kruhem, ne uvnitr: pri hodnote kolem 50 % konci oblouk presne
          uprostred spodku kruhu - jakakoliv pozice textu uvnitr s nim koliduje
          (round linecap + glow). Venku je citelny vzdy, uvnitr zustane ciste
          cislo a label. Bez dat se "No data" neopakuje (uz je v display). */}
      {hint && hasData ? (
        <div className="gauge-hint">{hint}</div>
      ) : null}
    </div>
    </>
  );
}
