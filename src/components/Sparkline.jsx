/* D87 - Sparkline: krivka s vyplnenou plochou. UI anglicky, komentare cesky. */
import { useId } from "react";
import { hladkaCesta } from "../data/smoothPath";

// Pevna sirka viewBoxu, obdoba se roztahne pres container (preserveAspectRatio none).
const SIRKA = 100;

// Okraj, aby tah linky ne byl v horizontalnim viewBoxu odstrizen.
const OKRAJ = 2;

// useId vraci retezec s dvojteckami, pro SVG id a url(#...) jej vycistim.
function cistyId(surovy) {
  return String(surovy).replace(/[^a-zA-Z0-9_-]/g, "");
}

export default function Sparkline({ values, color = "var(--accent-cyan)", height = 48 }) {
  const gradientId = "spark-" + cistyId(useId());

  // Pole muze byt nedefinovane nebo obsahovat necisla, radsi vzdy filtruji.
  const cisla = (Array.isArray(values) ? values : []).filter(
    (v) => typeof v === "number" && Number.isFinite(v)
  );

  const viewBox = `0 0 ${SIRKA} ${height}`;

  // Bez dat zobrazim plochou vodorovnou linku, zadne vymyslene hodnoty.
  if (cisla.length === 0) {
    return (
      <svg
        className="sparkline"
        viewBox={viewBox}
        preserveAspectRatio="none"
        role="img"
        aria-label="No data"
      >
        <path
          d={`M 0,${height / 2} L ${SIRKA},${height / 2}`}
          className="line spark-grid"
        />
      </svg>
    );
  }

  const min = Math.min(...cisla);
  const max = Math.max(...cisla);
  const rozpeti = max - min;

  /* Textovy souhrn a tabulkovy preps pro ctecky: hodnoty se zaokrouhli
     jen pro cteni, samotna krivka zustava presna. */
  const cislo = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(2));
  const souhrn =
    "Trend sparkline: " +
    cisla.length +
    " points, from " +
    cislo(cisla[0]) +
    " to " +
    cislo(cisla[cisla.length - 1]) +
    ", min " +
    cislo(min) +
    ", max " +
    cislo(max) +
    ".";
  const uzitna = Math.max(height - 2 * OKRAJ, 0);

  // Vyssi hodnota = mensi y. Pri konstantnich datech linka uprostred.
  const yPro = (v) =>
    rozpeti === 0 ? height / 2 : OKRAJ + (1 - (v - min) / rozpeti) * uzitna;

  // Jeden bod natahnu na celou sirku, aby vznikla vodorovna linka.
  let body;
  if (cisla.length === 1) {
    const y = yPro(cisla[0]);
    body = [
      [0, y],
      [SIRKA, y],
    ];
  } else {
    body = cisla.map((v, i) => [(i / (cisla.length - 1)) * SIRKA, yPro(v)]);
  }

  /* Hladka interpolace jako u hlavniho cenoveho grafu - jednotny jazyk
     krivek v cele aplikaci, bez falesnych spiku mezi body. */
  const cesta = hladkaCesta(body);
  const plocha = `${cesta} L ${SIRKA},${height} L 0,${height} Z`;

  return (
    <>
    <p className="sr-only">{souhrn}</p>
    <svg
      className="sparkline"
      viewBox={viewBox}
      preserveAspectRatio="none"
      role="img"
      aria-label={souhrn}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.45" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        className="area"
        d={plocha}
        style={{ fill: `url(#${gradientId})`, opacity: 1 }}
      />
      <path
        className="line"
        d={cesta}
        style={{ stroke: color, strokeLinejoin: "round", strokeLinecap: "round" }}
      />
      {/* Koncovy bod krivky - orientacni znacka aktualni hodnoty. */}
      {body.length > 1 ? (
        <circle
          cx={body[body.length - 1][0]}
          cy={body[body.length - 1][1]}
          r="2.6"
          style={{ fill: color, opacity: 0.9 }}
        />
      ) : null}
    </svg>
    <table className="sr-only">
      <caption>Sparkline summary</caption>
      <thead>
        <tr><th scope="col">Point</th><th scope="col">Value</th></tr>
      </thead>
      <tbody>
        <tr><th scope="row">First</th><td>{cislo(cisla[0])}</td></tr>
        <tr><th scope="row">Minimum</th><td>{cislo(min)}</td></tr>
        <tr><th scope="row">Maximum</th><td>{cislo(max)}</td></tr>
        <tr><th scope="row">Last</th><td>{cislo(cisla[cisla.length - 1])}</td></tr>
      </tbody>
    </table>
    </>
  );
}
