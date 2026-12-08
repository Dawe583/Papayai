/* D87 - maly kruhovy indikator progressu, odvozeny z gauge.css. */

/* Polomer v uzivatelskych souradnicich viewBoxu 100x100. */
const RADIUS = 42;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/* Chybejici nebo neplatna hodnota = prazdny kruh, ne nula. */
function ratioOf(value, max) {
  if (value === null || value === undefined) return 0;
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return 0;
  return Math.min(1, Math.max(0, value / max));
}

export default function ProgressRing({ value, max = 100, color, children, size = 64 }) {
  const ratio = ratioOf(value, max);
  const offset = CIRCUMFERENCE * (1 - ratio);
  const fillColor = color || "var(--accent)";
  const label = value === null || value === undefined
    ? "Progress not recorded"
    : `Progress ${value} of ${max}`;

  const souhrn =
    value === null || value === undefined
      ? "Progress not recorded."
      : `${label}, ${(ratio * 100).toFixed(0)}% complete.`;

  /* .gauge ma v CSS fixni box z --gauge-size (240px pro velky Fear and
     Greed gauge). Maly ProgressRing si velikost ridi propem size, takze
     vnejsi box musi mit stejnou velikost jako vnitrni ring - jinak karta
     v hero rade roste o 240px prazdneho prostoru (Clients). */
  return (
    <>
    <div
      className="gauge gauge--ring"
      style={{ color: fillColor, width: size, height: size }}
      role="img"
      aria-label={label}
    >
      <div className="gauge-ring" style={{ width: size, height: size }}>
      <svg className="gauge-svg" viewBox="0 0 100 100">
        <circle className="gauge-track" cx="50" cy="50" r={RADIUS} />
        <circle
          className="gauge-fill"
          cx="50"
          cy="50"
          r={RADIUS}
          stroke="currentColor"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="gauge-center">{children}</div>
      </div>
    </div>
    <p className="sr-only">{souhrn}</p>
    <table className="sr-only">
      <caption>Progress values</caption>
      <thead>
        <tr><th scope="col">Metric</th><th scope="col">Value</th></tr>
      </thead>
      <tbody>
        <tr><th scope="row">Current</th><td>{value === null || value === undefined ? "Not recorded" : value}</td></tr>
        <tr><th scope="row">Maximum</th><td>{max}</td></tr>
        <tr><th scope="row">Progress</th><td>{(ratio * 100).toFixed(0)}%</td></tr>
      </tbody>
    </table>
    </>
  );
}
