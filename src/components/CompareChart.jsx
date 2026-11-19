/* D89 - CompareChart: srovnani dvou normalizovanych cenovych rad jako dve SVG
   krivky. Rady beru z normalizeSeries, popisky legende z compareStats. Zadne
   vymyslene udaje, zadne importy store ci view, zadne vedlejsi ucinky. Vstup
   se nemeni. Vsechny znaky souboru jsou ASCII, zakazane pomlcky U+2010 az
   U+2015 a U+2212 se sem nedostanou. Komentare cesky bez diakritiky, vystupy
   anglicky. */
import { normalizeSeries, compareStats } from "../data/compare";
import { formatPercent } from "../data/format";

/* Pevna sirka viewBoxu, graf se roztahne pres container (width 100%). */
const SIRKA = 800;

/* Okraje plotu, body se na ne vejdou i pri kratkem grafu. */
const VLEVO = 8;
const VPRAVO = 8;
const NAHORE = 12;
const DOLE = 12;

/* Z radku vybere platne body jedne rady a rozdeli je do useku. Null hodnota
   radek rozdeli, aby se nepropojovaly body pres diry v datech. */
function useky(rows, key, xPro, yPro) {
  const vysledek = [];
  let aktualni = [];
  for (const row of rows) {
    const value = row[key];
    if (value === null || !Number.isFinite(value)) {
      if (aktualni.length > 0) {
        vysledek.push(aktualni);
        aktualni = [];
      }
      continue;
    }
    aktualni.push([xPro(row.x), yPro(value)]);
  }
  if (aktualni.length > 0) vysledek.push(aktualni);

  return vysledek
    .map((body) => {
      // Jeden bod natahnu na kratkou vodorovnou linku, aby byl videt.
      const casti =
        body.length === 1
          ? [[body[0][0], body[0][1]], [body[0][0] + 0.01, body[0][1]]]
          : body;
      const text = casti.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`);
      return "M " + text.join(" L ");
    })
    .join(" ");
}

export default function CompareChart({ pricesA, pricesB, symbolA, symbolB, height = 240 }) {
  const rows = normalizeSeries(pricesA, pricesB);
  const stats = compareStats(pricesA, pricesB);

  /* Vsechny platne hodnoty obou rad pro spolecnou osu y. */
  const hodnoty = [];
  for (const row of rows) {
    if (row.a !== null && Number.isFinite(row.a)) hodnoty.push(row.a);
    if (row.b !== null && Number.isFinite(row.b)) hodnoty.push(row.b);
  }

  /* Bez radku nebo bez jedine platne hodnoty zadny graf, jen stavovy text. */
  if (rows.length === 0 || hodnoty.length === 0) {
    return (
      <div className="compare-chart" role="img" aria-label="No comparison data.">
        No comparison data.
      </div>
    );
  }

  const min = Math.min(...hodnoty);
  const max = Math.max(...hodnoty);
  const rozpeti = max - min;
  const plotVyska = Math.max(height - NAHORE - DOLE, 0);
  const plotSirka = SIRKA - VLEVO - VPRAVO;
  const posledni = rows.length - 1;

  /* Vyssi procento = mensi y. Pri konstantnich datech linka uprostred plotu. */
  const yPro = (value) =>
    rozpeti === 0
      ? NAHORE + plotVyska / 2
      : NAHORE + (1 - (value - min) / rozpeti) * plotVyska;
  const xPro = (i) =>
    posledni === 0 ? VLEVO + plotSirka / 2 : VLEVO + (i / posledni) * plotSirka;

  const cestaA = useky(rows, "a", xPro, yPro);
  const cestaB = useky(rows, "b", xPro, yPro);

  /* Chybejici symbol nahradim jednim pismenem, aby legenda zustala ctena. */
  const jmenoA = symbolA == null || symbolA === "" ? "A" : String(symbolA);
  const jmenoB = symbolB == null || symbolB === "" ? "B" : String(symbolB);
  const popis = `Comparison: ${jmenoA} ${formatPercent(stats.aChangePct)}, ${jmenoB} ${formatPercent(stats.bChangePct)}.`;

  /* Nulova linka je referencni zakladna, zobrazim ji jen kdyz je v rozsahu. */
  const zeroY =
    rozpeti === 0
      ? NAHORE + plotVyska / 2
      : NAHORE + (1 - (0 - min) / rozpeti) * plotVyska;
  const hasZero = min <= 0 && max >= 0;

  return (
    <div className="compare-chart">
      <svg
        viewBox={`0 0 ${SIRKA} ${height}`}
        width="100%"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={popis}
      >
        {hasZero ? (
          <line
            x1={VLEVO}
            x2={SIRKA - VPRAVO}
            y1={zeroY}
            y2={zeroY}
            style={{ stroke: "var(--surface-3)", strokeWidth: 1, strokeDasharray: "4 4" }}
          />
        ) : null}
        <path
          d={cestaA}
          style={{
            fill: "none",
            stroke: "var(--accent-cyan)",
            strokeWidth: 2,
            vectorEffect: "non-scaling-stroke",
          }}
        />
        <path
          d={cestaB}
          style={{
            fill: "none",
            stroke: "var(--accent-violet)",
            strokeWidth: 2,
            vectorEffect: "non-scaling-stroke",
          }}
        />
      </svg>
      <div
        className="compare-legend"
        style={{ display: "flex", gap: "var(--s3)", flexWrap: "wrap", marginTop: "var(--s1)" }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <span
            aria-hidden="true"
            style={{ width: 10, height: 10, borderRadius: 2, background: "var(--accent-cyan)", flex: "0 0 auto" }}
          />
          <span>{jmenoA}</span>
          <span style={{ color: "var(--text-secondary)" }}>{formatPercent(stats.aChangePct)}</span>
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <span
            aria-hidden="true"
            style={{ width: 10, height: 10, borderRadius: 2, background: "var(--accent-violet)", flex: "0 0 auto" }}
          />
          <span>{jmenoB}</span>
          <span style={{ color: "var(--text-secondary)" }}>{formatPercent(stats.bChangePct)}</span>
        </span>
      </div>
    </div>
  );
}
