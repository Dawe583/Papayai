/* D89 - CompareChart: srovnani dvou normalizovanych cenovych rad jako dve SVG
   krivky. Rady beru z normalizeSeries, popisky legende z compareStats. Zadne
   vymyslene udaje, zadne importy store ci view, zadne vedlejsi ucinky. Vstup
   se nemeni. Vsechny znaky souboru jsou ASCII, zakazane pomlcky U+2010 az
   U+2015 a U+2212 se sem nedostanou. Komentare cesky bez diakritiky, vystupy
   anglicky. */
import { useRef, useState } from "react";
import { normalizeSeries, compareStats } from "../data/compare";
import EmptyState from "./EmptyState";
import { formatPercent } from "../data/format";
import { hladkaCesta } from "../data/smoothPath";

/* Pevna sirka viewBoxu, graf se roztahne pres container (width 100%). */
const SIRKA = 800;

/* Okraje plotu: vlevo procentni popisky, ostatni male okraje. */
const VLEVO = 52;
const VPRAVO = 10;
const NAHORE = 14;
const DOLE = 14;

/* Pocet vodorovnych mrizkovych linii. */
const MRIZKA = 4;

/* Z radku vybere platne body jedne rady a rozdeli je do useku. Null hodnota
   radek rozdeli, aby se nepropojovaly body pres diry v datech. Hladka
   interpolace se aplikuje jen na useky s aspon tremi body. */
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
      return hladkaCesta(casti);
    })
    .join(" ");
}

export default function CompareChart({ pricesA, pricesB, symbolA, symbolB, height = 260 }) {
  const svgRef = useRef(null);
  const [hover, setHover] = useState(null);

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
      <EmptyState
        title="No comparison data."
        detail="Pick two coins with price history to compare them."
      />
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

  /* Textovy souhrn pro ctecky: rozsah a posledni hodnota obou rad. */
  const hodnotyA = rows.map((r) => r.a).filter((v) => v !== null && Number.isFinite(v));
  const hodnotyB = rows.map((r) => r.b).filter((v) => v !== null && Number.isFinite(v));
  const souhrnCast = (nazev, hodnoty) => {
    if (hodnoty.length === 0) return nazev + " no data";
    return (
      nazev +
      " min " +
      formatPercent(Math.min(...hodnoty)) +
      ", max " +
      formatPercent(Math.max(...hodnoty)) +
      ", last " +
      formatPercent(hodnoty[hodnoty.length - 1])
    );
  };
  const souhrn = "Comparison summary: " + souhrnCast(jmenoA, hodnotyA) + "; " + souhrnCast(jmenoB, hodnotyB) + ".";

  /* Nulova linka je referencni zakladna, zobrazim ji jen kdyz je v rozsahu. */
  const zeroY =
    rozpeti === 0
      ? NAHORE + plotVyska / 2
      : NAHORE + (1 - (0 - min) / rozpeti) * plotVyska;
  const hasZero = min <= 0 && max >= 0;

  /* Mrizkove hladiny procent rovnomerne v rozsahu. */
  const hladiny = Array.from({ length: MRIZKA + 1 }, (_, i) => {
    const v = rozpeti === 0 ? min : min + (rozpeti * i) / MRIZKA;
    return { v, y: yPro(v) };
  });

  /* Hover: x pozice -> nejblizsi index radku, tooltip s hodnotami obou rad. */
  const onMove = (event) => {
    if (!svgRef.current || posledni < 1) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (!rect.width) return;
    const xView = ((event.clientX - rect.left) / rect.width) * SIRKA;
    const t = (xView - VLEVO) / plotSirka;
    if (t < 0 || t > 1) {
      setHover(null);
      return;
    }
    const idx = Math.max(0, Math.min(posledni, Math.round(t * posledni)));
    const row = rows[idx];
    if (!row) return;
    setHover({
      x: xPro(idx),
      ya: row.a !== null && Number.isFinite(row.a) ? yPro(row.a) : null,
      yb: row.b !== null && Number.isFinite(row.b) ? yPro(row.b) : null,
      a: row.a,
      b: row.b,
    });
  };

  return (
    <div className="compare-chart">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${SIRKA} ${height}`}
        width="100%"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={popis}
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
      >
        {/* Vodorovna mrizka s procentnimi popisky */}
        {hladiny.map((h, i) => (
          <g key={`grid-${i}`}>
            <line
              x1={VLEVO}
              x2={SIRKA - VPRAVO}
              y1={h.y}
              y2={h.y}
              stroke="var(--separator)"
              strokeWidth="1"
              strokeDasharray={i === 0 || i === MRIZKA ? "none" : "3 5"}
            />
            <text
              x={VLEVO - 8}
              y={h.y + 3.5}
              textAnchor="end"
              className="cmp-axis"
            >
              {h.v >= 0 ? "+" : ""}
              {h.v.toFixed(1)}%
            </text>
          </g>
        ))}

        {hasZero ? (
          <line
            x1={VLEVO}
            x2={SIRKA - VPRAVO}
            y1={zeroY}
            y2={zeroY}
            className="cmp-grid"
          />
        ) : null}

        <path
          d={cestaA}
          className="cmp-line-a"
        />
        <path
          d={cestaB}
          className="cmp-line-b"
        />

        {/* Koncove body obou rad */}
        {rows.length > 1 && rows[posledni] && rows[posledni].a !== null && (
          <circle
            cx={xPro(posledni)}
            cy={yPro(rows[posledni].a)}
            r="3.4"
            className="cmp-dot-a"
          />
        )}
        {rows.length > 1 && rows[posledni] && rows[posledni].b !== null && (
          <circle
            cx={xPro(posledni)}
            cy={yPro(rows[posledni].b)}
            r="3.4"
            className="cmp-dot-b"
          />
        )}

        {/* Hover crosshair + tooltip s obema radami */}
        {hover && (
          <g pointerEvents="none">
            <line
              x1={hover.x}
              x2={hover.x}
              y1={NAHORE}
              y2={height - DOLE}
              stroke="var(--text-tertiary)"
              strokeWidth="1"
              strokeDasharray="2 4"
              opacity="0.6"
            />
            {hover.ya !== null && (
              <circle
                cx={hover.x}
                cy={hover.ya}
                r="4"
                className="cmp-dot-a2"
              />
            )}
            {hover.yb !== null && (
              <circle
                cx={hover.x}
                cy={hover.yb}
                r="4"
                className="cmp-dot-b2"
              />
            )}
            <g transform={`translate(${Math.min(Math.max(hover.x, VLEVO + 74), SIRKA - VPRAVO - 74)}, ${NAHORE - 2})`}>
              <rect
                x="-70"
                y="-10"
                width="140"
                height="46"
                rx="8"
                className="cmp-marker"
              />
              <text
                x="-58"
                y="6"
                className="cmp-label-a"
              >
                {jmenoA} {formatPercent(hover.a)}
              </text>
              <text
                x="-58"
                y="22"
                className="cmp-label-b"
              >
                {jmenoB} {formatPercent(hover.b)}
              </text>
            </g>
          </g>
        )}
      </svg>
      <div
        className="compare-legend cmp-legend"
      >
        <span className="cmp-legend-item">
          <span
            aria-hidden="true"
            className="cmp-swatch-a"
          />
          <span>{jmenoA}</span>
          <span className="cmp-pct">{formatPercent(stats.aChangePct)}</span>
        </span>
        <span className="cmp-legend-item">
          <span
            aria-hidden="true"
            className="cmp-swatch-b"
          />
          <span>{jmenoB}</span>
          <span className="cmp-pct">{formatPercent(stats.bChangePct)}</span>
        </span>
      </div>
      <p className="sr-only">{souhrn}</p>
      <table className="sr-only">
        <caption>{`Comparison data: ${jmenoA} vs ${jmenoB}`}</caption>
        <thead>
          <tr>
            <th>Index</th>
            <th>{`${jmenoA} %`}</th>
            <th>{`${jmenoB} %`}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.x}>
              <td>{i + 1}</td>
              <td>{formatPercent(row.a)}</td>
              <td>{formatPercent(row.b)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td>Total</td>
            <td>{formatPercent(stats.aChangePct)}</td>
            <td>{formatPercent(stats.bChangePct)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
