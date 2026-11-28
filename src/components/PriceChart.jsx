/* D88 - PriceChart: cenova historie jako SVG krivka s vyplni, mrizkou,
   hladkou interpolaci a hover crosshairem. UI anglicky, komentare cesky.
   Zadne externi knihovny, vse ciste SVG. */
import { useId, useMemo, useRef, useState } from "react";
import { formatDate, formatPrice } from "../data/format";

/* Pro kratke rozsahy (do dvou dnu dat) ma vetsi smysl hodina nez datum. */
function casOsa(ts, intraday) {
  const d = new Date(ts);
  if (!Number.isFinite(d.getTime())) return formatDate(ts);
  if (intraday) {
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
  }
  return formatDate(ts);
}

// Pevna sirka viewBoxu, graf se roztahne pres container (width 100%).
const SIRKA = 800;

// Okraje plotu: vlevo pro cenove popisky, dole pro datum, nahore pro maximum.
const VLEVO = 78;
const VPRAVO = 16;
const NAHORE = 28;
const DOLE = 26;

// Pocet vodorovnych mrizkovych linii vcetne dna a stropu.
const MRIZKA = 4;

// useId vraci retezec s dvojteckami, pro SVG id a url(#...) jej vycistim.
function cistyId(surovy) {
  return String(surovy).replace(/[^a-zA-Z0-9_-]/g, "");
}

/* Monotonni kubicka interpolace (Fritsch-Carlson): hladka krivka, ktera
   nikdy nepreceni mezi body - zadne falesne spike v cenovem grafu. */
function hladkaCesta(body) {
  if (body.length < 3) {
    return "M " + body.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" L ");
  }
  const n = body.length;
  const dx = [];
  const dy = [];
  const sklon = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(body[i + 1][0] - body[i][0]);
    dy.push(body[i + 1][1] - body[i][1]);
    sklon.push(dx[i] === 0 ? 0 : dy[i] / dx[i]);
  }
  const tecny = [sklon[0]];
  for (let i = 1; i < n - 1; i++) {
    if (sklon[i - 1] * sklon[i] <= 0) {
      tecny.push(0);
    } else {
      const w1 = 2 * dx[i] + dx[i - 1];
      const w2 = dx[i] + 2 * dx[i - 1];
      const denom = sklon[i - 1] === 0 && sklon[i] === 0 ? 1 : w1 / sklon[i - 1] + w2 / sklon[i];
      tecny.push(denom === 0 ? 0 : (w1 + w2) / denom);
    }
  }
  tecny.push(sklon[n - 2]);

  let d = `M ${body[0][0].toFixed(2)},${body[0][1].toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const x0 = body[i][0];
    const y0 = body[i][1];
    const x1 = body[i + 1][0];
    const y1 = body[i + 1][1];
    const t0 = tecny[i];
    const t1 = tecny[i + 1];
    const seg = dx[i] / 3;
    d += ` C ${(x0 + seg).toFixed(2)},${(y0 + t0 * seg).toFixed(2)} ${(x1 - seg).toFixed(2)},${(y1 - t1 * seg).toFixed(2)} ${x1.toFixed(2)},${y1.toFixed(2)}`;
  }
  return d;
}

export default function PriceChart({ chart, height = 300 }) {
  const gradientId = "price-" + cistyId(useId());
  const glowId = "priceglow-" + cistyId(useId());
  const svgRef = useRef(null);
  const [hover, setHover] = useState(null);

  // Kazdy radek musi byt [timestamp, cena], oba cisla. Nic nevymyslim.
  const surove = chart && Array.isArray(chart.prices) ? chart.prices : [];
  const rady = useMemo(
    () =>
      surove
        .filter(
          (r) =>
            Array.isArray(r) &&
            r.length >= 2 &&
            Number.isFinite(Number(r[0])) &&
            Number.isFinite(Number(r[1]))
        )
        .map((r) => [Number(r[0]), Number(r[1])]),
    [surove]
  );

  const model = useMemo(() => {
    if (rady.length === 0) return null;
    const ceny = rady.map((r) => r[1]);
    const min = Math.min(...ceny);
    const max = Math.max(...ceny);
    const rozpeti = max - min;
    const plotVyska = Math.max(height - NAHORE - DOLE, 0);
    const plotSirka = SIRKA - VLEVO - VPRAVO;
    const dno = height - DOLE;
    const yPro = (cena) =>
      rozpeti === 0
        ? NAHORE + plotVyska / 2
        : NAHORE + (1 - (cena - min) / rozpeti) * plotVyska;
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
    const cesta = hladkaCesta(body);
    const posledni = body[body.length - 1];
    const plocha = `${cesta} L ${posledni[0].toFixed(2)},${dno.toFixed(2)} L ${body[0][0].toFixed(2)},${dno.toFixed(2)} Z`;
    return { body, cesta, plocha, min, max, rozpeti, plotVyska, dno, yPro };
  }, [rady, height]);

  if (!model) {
    return <div className="price-chart price-chart--empty">No chart data</div>;
  }

  const { body, cesta, plocha, min, rozpeti, dno, yPro } = model;

  /* Rozpeti pod dvou dny = intraday, casova osa ukazuje hodiny. */
  const spanMs = rady.length > 1 ? rady[rady.length - 1][0] - rady[0][0] : 0;
  const intraday = spanMs > 0 && spanMs < 2.5 * 24 * 3600 * 1000;

  /* Mrizkove hladiny rovnomerne mezi min a max, popisky zarovnane vlevo. */
  const hladiny = Array.from({ length: MRIZKA + 1 }, (_, i) => {
    const cena = rozpeti === 0 ? min : min + (rozpeti * i) / MRIZKA;
    return { cena, y: yPro(cena) };
  });

  /* Start, prostredek a konec osy casu - jen tri popisky, nic preplacane. */
  const casy = [0, Math.floor((rady.length - 1) / 2), rady.length - 1]
    .filter((v, i, a) => a.indexOf(v) === i)
    .map((i) => ({
      x: body.length > 1 ? body[i][0] : SIRKA / 2,
      datum: casOsa(rady[Math.min(i, rady.length - 1)][0], intraday),
      konec: i === rady.length - 1,
    }));

  /* Hover: x v procentech viewBoxu -> nejblizsi datovy bod. */
  const onMove = (event) => {
    if (!svgRef.current || body.length < 2) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (!rect.width) return;
    const xView = ((event.clientX - rect.left) / rect.width) * SIRKA;
    const t = (xView - VLEVO) / (SIRKA - VLEVO - VPRAVO);
    if (t < 0 || t > 1) {
      setHover(null);
      return;
    }
    const idx = Math.round(t * (rady.length - 1));
    const kolo = Math.max(0, Math.min(rady.length - 1, idx));
    setHover({
      x: body[kolo][0],
      y: body[kolo][1],
      cena: rady[kolo][1],
      cas: rady[kolo][0],
    });
  };

  const zmena =
    rady.length > 1 && rady[0][1] !== 0
      ? ((rady[rady.length - 1][1] - rady[0][1]) / rady[0][1]) * 100
      : 0;
  const pozitivni = zmena >= 0;
  const barvaLinie = "var(--accent-cyan)";

  return (
    <svg
      ref={svgRef}
      className="price-chart"
      viewBox={`0 0 ${SIRKA} ${height}`}
      width="100%"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`Price chart, ${zmena >= 0 ? "up" : "down"} ${Math.abs(zmena).toFixed(1)} percent over the period`}
      onMouseMove={onMove}
      onMouseLeave={() => setHover(null)}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent-cyan)" stopOpacity="0.40" />
          <stop offset="55%" stopColor="var(--accent-cyan)" stopOpacity="0.14" />
          <stop offset="100%" stopColor="var(--accent-cyan)" stopOpacity="0" />
        </linearGradient>
        <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Vodorovna mrizka s cenovymi popisky */}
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
            className="price-chart-axis"
            style={{ fill: "var(--text-tertiary)", fontSize: 10 }}
          >
            {formatPrice(h.cena)}
          </text>
        </g>
      ))}

      {/* Vyplnena plocha pod krivkou */}
      <path d={plocha} style={{ fill: `url(#${gradientId})` }} />

      {/* Hladka cenova krivka s jemnym vnejsim glow */}
      <path
        d={cesta}
        style={{
          fill: "none",
          stroke: barvaLinie,
          strokeWidth: 2.4,
          strokeLinejoin: "round",
          strokeLinecap: "round",
          vectorEffect: "non-scaling-stroke",
          filter: `url(#${glowId})`,
        }}
      />

      {/* Posledni cena - pulsujici bod na konci krivky */}
      {rady.length > 1 && (
        <g>
          <circle
            cx={body[body.length - 1][0]}
            cy={body[body.length - 1][1]}
            r="7"
            style={{ fill: "var(--accent-cyan)", opacity: 0.18 }}
          />
          <circle
            cx={body[body.length - 1][0]}
            cy={body[body.length - 1][1]}
            r="3.2"
            style={{
              fill: "var(--accent-cyan)",
              stroke: "var(--bg)",
              strokeWidth: 1.4,
            }}
          />
        </g>
      )}

      {/* Hover crosshair + tooltip */}
      {hover && (
        <g pointerEvents="none">
          <line
            x1={hover.x}
            x2={hover.x}
            y1={NAHORE}
            y2={dno}
            stroke="var(--text-tertiary)"
            strokeWidth="1"
            strokeDasharray="2 4"
            opacity="0.6"
          />
          <circle
            cx={hover.x}
            cy={hover.y}
            r="4.4"
            style={{
              fill: "var(--bg)",
              stroke: "var(--accent-cyan)",
              strokeWidth: 2,
            }}
          />
          <g transform={`translate(${Math.min(Math.max(hover.x, VLEVO + 80), SIRKA - VPRAVO - 80)}, ${NAHORE - 6})`}>
            <rect
              x="-76"
              y="-14"
              width="152"
              height="34"
              rx="8"
              style={{
                fill: "var(--surface-3)",
                stroke: "var(--border-strong)",
                strokeWidth: 1,
              }}
            />
            <text
              textAnchor="middle"
              y="0"
              style={{
                fill: "var(--text)",
                fontSize: 12,
                fontWeight: 700,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {formatPrice(hover.cena)}
            </text>
            <text
              textAnchor="middle"
              y="13"
              style={{ fill: "var(--text-tertiary)", fontSize: 9.5 }}
            >
              {intraday ? casOsa(hover.cas, true) + " " + formatDate(hover.cas) : formatDate(hover.cas)}
            </text>
          </g>
        </g>
      )}

      {/* Casova osa - start, prostredek, konec */}
      {casy.map((c, i) => (
        <text
          key={`date-${i}`}
          x={c.x}
          y={height - 8}
          textAnchor={i === 0 ? "start" : c.konec ? "end" : "middle"}
          className="price-chart-axis"
          style={{ fill: "var(--text-tertiary)", fontSize: 10 }}
        >
          {c.datum}
        </text>
      ))}

      {/* Zmena za obdobi v rohu */}
      <text
        x={SIRKA - VPRAVO}
        y="16"
        textAnchor="end"
        style={{
          fill: pozitivni ? "var(--accent-cyan)" : "var(--danger)",
          fontSize: 11,
          fontWeight: 700,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {pozitivni ? "+" : ""}
        {zmena.toFixed(1)}%
      </text>
    </svg>
  );
}
