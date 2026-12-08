/* D89 - TrendLine: prolozena regresni primka jako prekryti nad cenovym grafem.
   UI anglicky, komentare cesky bez diakritiky. Vstup se nemeni, zadne vedlejsi
   ucinky. Vsechny znaky jsou ASCII, zakazane pomlcky se do souboru nedostanou. */
import { trendLine, trendLabel } from "../data/regression";

/* Stejne rozvrzeni jako PriceChart, aby prekryti sedelo na jeho souradnice. */
const SIRKA = 800;
const VLEVO = 78;
const VPRAVO = 16;
const NAHORE = 28;
const DOLE = 26;

export default function TrendLine({ prices, height = 300 }) {
  /* Pripustim i radky [timestamp, cena], regrese sama pracuje s cisly. */
  const hodnoty =
    Array.isArray(prices) && prices.length > 0 && Array.isArray(prices[0])
      ? prices.map((r) => Number(r[1]))
      : prices;
  const line = trendLine(hodnoty);

  /* Bez platne historie (mene nez dva body) se nic nekresli. */
  if (!line) return null;

  const h = Number.isFinite(height) ? height : 300;
  const n = line.points.length;
  const ceny = line.points.map((p) => p.y);
  const min = Math.min(...ceny);
  const max = Math.max(...ceny);
  const rozpeti = max - min;
  const plotVyska = Math.max(h - NAHORE - DOLE, 0);
  const plotSirka = SIRKA - VLEVO - VPRAVO;

  /* Mapovani ceny na y stejne jako v PriceChart, vcetne konstantni rady. */
  const yPro = (cena) =>
    rozpeti === 0
      ? NAHORE + plotVyska / 2
      : NAHORE + (1 - (cena - min) / rozpeti) * plotVyska;

  /* Prolozena primka od prvniho do posledniho indexu historie. */
  const casti = line.points.map((p, i) => {
    const x = VLEVO + (i / (n - 1)) * plotSirka;
    const y = yPro(line.slope * p.x + line.intercept);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });
  const cesta = "M " + casti.join(" L ");

  let soucet = 0;
  for (const y of ceny) soucet += y;
  const popisek = trendLabel(line.slope, soucet / n);

  /* Krajni body prolozene primky pro textovy souhrn a tabulku. */
  const fitStart = line.slope * line.points[0].x + line.intercept;
  const fitEnd = line.slope * line.points[n - 1].x + line.intercept;
  const souhrn =
    "Trend line: " +
    popisek +
    ", " +
    n +
    " points, fitted from " +
    fitStart.toFixed(2) +
    " to " +
    fitEnd.toFixed(2) +
    ".";

  return (
    <>
    <p className="sr-only">{souhrn}</p>
    <svg
      viewBox={`0 0 ${SIRKA} ${h}`}
      width="100%"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={souhrn}
      className="trend-line trend-none"
    >
      <path
        className="trend-line-path"
        d={cesta}
        style={{
          fill: "none",
          stroke: "var(--accent-violet)",
          strokeWidth: 2,
          strokeDasharray: "7 5",
          vectorEffect: "non-scaling-stroke",
        }}
      />
      <text
        className="trend-line-label trend-axis"
        x={SIRKA - VPRAVO}
        y={NAHORE - 10}
        textAnchor="end"
      >
        {popisek}
      </text>
    </svg>
    <table className="sr-only">
      <caption>Trend line summary</caption>
      <thead>
        <tr><th scope="col">Metric</th><th scope="col">Value</th></tr>
      </thead>
      <tbody>
        <tr><th scope="row">Trend</th><td>{popisek}</td></tr>
        <tr><th scope="row">Points</th><td>{n}</td></tr>
        <tr><th scope="row">Fitted start</th><td>{fitStart.toFixed(2)}</td></tr>
        <tr><th scope="row">Fitted end</th><td>{fitEnd.toFixed(2)}</td></tr>
      </tbody>
    </table>
    </>
  );
}
