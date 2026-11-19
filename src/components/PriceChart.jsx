/* D88 - PriceChart: cenova historie jako SVG krivka s vyplni. UI anglicky, komentare cesky. */
import { useId } from "react";
import { formatDate, formatPrice } from "../data/format";

// Pevna sirka viewBoxu, graf se roztahne pres container (width 100%).
const SIRKA = 800;

// Okraje plotu: vlevo pro cenove popisky, dole pro datum, nahore pro maximum.
const VLEVO = 78;
const VPRAVO = 16;
const NAHORE = 28;
const DOLE = 24;

// useId vraci retezec s dvojteckami, pro SVG id a url(#...) jej vycistim.
function cistyId(surovy) {
  return String(surovy).replace(/[^a-zA-Z0-9_-]/g, "");
}

export default function PriceChart({ chart, height = 240 }) {
  const gradientId = "price-" + cistyId(useId());

  // Kazdy radek musi byt [timestamp, cena], oba cisla. Nic nevymyslim.
  const surove = chart && Array.isArray(chart.prices) ? chart.prices : [];
  const rady = surove
    .filter(
      (r) =>
        Array.isArray(r) &&
        r.length >= 2 &&
        Number.isFinite(Number(r[0])) &&
        Number.isFinite(Number(r[1]))
    )
    .map((r) => [Number(r[0]), Number(r[1])]);

  // Bez dat zobrazim jen text, zadne vymyslene hodnoty.
  if (rady.length === 0) {
    return <div className="price-chart">No chart data</div>;
  }

  const ceny = rady.map((r) => r[1]);
  const min = Math.min(...ceny);
  const max = Math.max(...ceny);
  const rozpeti = max - min;

  const plotVyska = Math.max(height - NAHORE - DOLE, 0);
  const plotSirka = SIRKA - VLEVO - VPRAVO;
  const dno = height - DOLE;

  // Vyssi cena = mensi y. Pri konstantnich datech linka uprostred plotu.
  const yPro = (cena) =>
    rozpeti === 0
      ? NAHORE + plotVyska / 2
      : NAHORE + (1 - (cena - min) / rozpeti) * plotVyska;

  // Jeden bod natahnu na celou sirku, aby vznikla vodorovna linka.
  let body;
  if (rady.length === 1) {
    const y = yPro(ceny[0]);
    body = [
      [VLEVO, y],
      [SIRKA - VPRAVO, y],
    ];
  } else {
    body = rady.map(([, cena], i) => [
      VLEVO + (i / (rady.length - 1)) * plotSirka,
      yPro(cena),
    ]);
  }

  const casti = body.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`);
  const cesta = "M " + casti.join(" L ");
  const plocha = `${cesta} L ${(SIRKA - VPRAVO).toFixed(2)},${dno.toFixed(2)} L ${VLEVO.toFixed(2)},${dno.toFixed(2)} Z`;

  const posledniDatum = formatDate(rady[rady.length - 1][0]);

  return (
    <svg
      className="price-chart"
      viewBox={`0 0 ${SIRKA} ${height}`}
      width="100%"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Price chart"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent-cyan)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--accent-cyan)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        className="price-chart-area"
        d={plocha}
        style={{ fill: `url(#${gradientId})` }}
      />
      <path
        className="price-chart-path"
        d={cesta}
        style={{
          fill: "none",
          stroke: "var(--accent-cyan)",
          strokeWidth: 2,
          vectorEffect: "non-scaling-stroke",
        }}
      />
      <text className="price-chart-axis" x="4" y="18" style={{ fill: "var(--text-secondary)" }}>
        {formatPrice(max)}
      </text>
      <text
        className="price-chart-axis"
        x="4"
        y={height - 8}
        style={{ fill: "var(--text-secondary)" }}
      >
        {formatPrice(min)}
      </text>
      <text
        className="price-chart-axis"
        x={SIRKA - VPRAVO}
        y={height - 8}
        textAnchor="end"
        style={{ fill: "var(--text-secondary)" }}
      >
        {posledniDatum}
      </text>
    </svg>
  );
}
