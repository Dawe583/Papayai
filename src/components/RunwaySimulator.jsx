/* D103 - Interaktivni 12-mesicni Runway Simulator s multi-line SVG grafem,
   2 slidery a 3 KPI dlazdicemi. Zadne zelene barvy, pouze CSS tokeny a ASCII. */
import { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { deriveRunwayBaseline, simulateRunwayScenarios } from "../data/scenarios";
import { compact, money } from "../data/format";
import Card from "./Card";

const SCENARIOS = [
  { key: "ambitious", label: "Ambitious", color: "var(--accent)" },
  { key: "realistic", label: "Realistic", color: "var(--accent-2)" },
  { key: "conservative", label: "Conservative", color: "var(--warning)" },
];

const VB_W = 640;
const VB_H = 236;
const PAD = { top: 18, right: 18, bottom: 28, left: 62 };

function signedMoney(value) {
  if (value === 0) return money(0);
  const prefix = value > 0 ? "+" : "-";
  return prefix + money(Math.abs(value));
}

function buildPolylinePath(points, xAt, yAt) {
  if (!points.length) return "";
  return points
    .map((pt, idx) => {
      const cmd = idx === 0 ? "M" : "L";
      return `${cmd} ${xAt(idx).toFixed(1)},${yAt(pt.cash).toFixed(1)}`;
    })
    .join(" ");
}

export default function RunwaySimulator({ payments = [], jobs = [], invoices = [] }) {
  const baseline = useMemo(() => deriveRunwayBaseline(payments), [payments]);

  const [burnDelta, setBurnDelta] = useState(0);
  const [extraRevenue, setExtraRevenue] = useState(0);
  const [visible, setVisible] = useState({
    conservative: true,
    realistic: true,
    ambitious: true,
  });
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const effectiveBurn = Math.max(0, baseline.monthlyBurn + burnDelta);
  const burnMin = -Math.max(50000, baseline.monthlyBurn);
  const burnMax = Math.max(100000, baseline.monthlyBurn);
  const revMax = Math.max(200000, baseline.monthlyBurn * 3);

  const sim = useMemo(
    () =>
      simulateRunwayScenarios({
        startingCash: baseline.startingCash,
        monthlyBurn: effectiveBurn,
        jobs,
        invoices,
        extraMonthlyRevenue: extraRevenue,
        months: 12,
      }),
    [baseline.startingCash, effectiveBurn, jobs, invoices, extraRevenue]
  );

  const toggleCurve = (key) => {
    setVisible((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!next.conservative && !next.realistic && !next.ambitious) {
        return prev;
      }
      return next;
    });
  };

  const resetSliders = () => {
    setBurnDelta(0);
    setExtraRevenue(0);
  };

  const activeScenarios = SCENARIOS.filter((s) => visible[s.key]);

  /* Textovy souhrn vsech tri scenaru: konecna hotovost a mesic vycerpani. */
  const souhrnScenare = (sc) => {
    const curve = sim[sc.key];
    return (
      sc.label +
      " ends at " +
      money(curve.endingCash) +
      (curve.zeroCashMonth !== null ? ", runs out in month " + curve.zeroCashMonth : ", stays solvent")
    );
  };
  const souhrn =
    "12-month cash runway scenarios. Starting cash " +
    money(baseline.startingCash) +
    ". " +
    SCENARIOS.map(souhrnScenare).join("; ") +
    ".";

  /* Vypocet rozsahu osy Y vzdy zahrnuje 0 CZK pro jasnou carkovanou referenci. */
  const { minY, maxY } = useMemo(() => {
    const values = [0];
    for (const s of activeScenarios) {
      for (const pt of sim[s.key].points) {
        values.push(pt.cash);
      }
    }
    let lo = Math.min(...values);
    let hi = Math.max(...values);
    if (lo === hi) {
      lo -= 10000;
      hi += 10000;
    } else {
      const span = hi - lo;
      lo -= span * 0.08;
      hi += span * 0.08;
    }
    return { minY: lo, maxY: hi };
  }, [activeScenarios, sim]);

  const plotW = VB_W - PAD.left - PAD.right;
  const plotH = VB_H - PAD.top - PAD.bottom;

  const xAt = (idx) => PAD.left + (idx / 11) * plotW;
  const yAt = (val) => PAD.top + ((maxY - val) / (maxY - minY)) * plotH;
  const zeroY = yAt(0);

  const inspectIdx = hoveredIdx !== null ? hoveredIdx : 11;
  const inspectLabel =
    sim.realistic.points[inspectIdx]
      ? sim.realistic.points[inspectIdx].shortLabel +
        " (" +
        sim.realistic.points[inspectIdx].monthLabel +
        ")"
      : "M12";

  const isModified = burnDelta !== 0 || extraRevenue !== 0;

  return (
    <Card
      subtitle={
        "Starting cash: " +
        money(baseline.startingCash) +
        " | Baseline burn: " +
        money(baseline.monthlyBurn) +
        "/mo"
      }
    >
      <div className="runway-sim">
        <div className="runway-sim__toolbar">
          <div className="runway-sim__toggles" role="group" aria-label="Scenario curves">
            {SCENARIOS.map((sc) => {
              const active = Boolean(visible[sc.key]);
              return (
                <button
                  key={sc.key}
                  type="button"
                  className="runway-toggle"
                  aria-pressed={active}
                  onClick={() => toggleCurve(sc.key)}
                >
                  <span
                    className="runway-toggle__dot"
                    style={{ background: sc.color }}
                    aria-hidden="true"
                  />
                  <span>{sc.label}</span>
                </button>
              );
            })}
          </div>

          <div className="runway-sim__readout" aria-live="polite">
            <span className="runway-sim__readout-month">{inspectLabel}</span>
            {activeScenarios.map((sc) => {
              const pt = sim[sc.key].points[inspectIdx];
              return (
                <span key={sc.key} className="runway-sim__readout-item">
                  <span
                    className="runway-toggle__dot"
                    style={{ background: sc.color }}
                    aria-hidden="true"
                  />
                  <span>{compact(pt ? pt.cash : 0)}</span>
                </span>
              );
            })}
          </div>
        </div>

        <div
          className="runway-chart"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <svg
            className="runway-chart__svg"
            viewBox={`0 0 ${VB_W} ${VB_H}`}
            role="img"
            aria-label={souhrn}
          >
            {/* Vodorovne pomocne linky */}
            <line
              x1={PAD.left}
              y1={PAD.top}
              x2={VB_W - PAD.right}
              y2={PAD.top}
              className="runway-chart__grid"
            />
            <line
              x1={PAD.left}
              y1={VB_H - PAD.bottom}
              x2={VB_W - PAD.right}
              y2={VB_H - PAD.bottom}
              className="runway-chart__grid"
            />

            {/* Popisky osy Y */}
            <text
              x={PAD.left - 8}
              y={PAD.top + 4}
              textAnchor="end"
              className="runway-chart__label"
            >
              {compact(Math.round(maxY))}
            </text>
            <text
              x={PAD.left - 8}
              y={VB_H - PAD.bottom}
              textAnchor="end"
              className="runway-chart__label"
            >
              {compact(Math.round(minY))}
            </text>

            {/* Vodorovna carkovana osa 0 CZK */}
            <line
              x1={PAD.left}
              y1={zeroY}
              x2={VB_W - PAD.right}
              y2={zeroY}
              className="runway-chart__zero-line"
            />
            <text
              x={PAD.left - 8}
              y={Math.max(PAD.top + 14, Math.min(VB_H - PAD.bottom - 10, zeroY + 3))}
              textAnchor="end"
              className="runway-chart__zero-label"
            >
              0 CZK
            </text>

            {/* Vertikalni vodici linka pro vybrany mesic */}
            <line
              x1={xAt(inspectIdx)}
              y1={PAD.top}
              x2={xAt(inspectIdx)}
              y2={VB_H - PAD.bottom}
              className="runway-chart__crosshair"
            />

            {/* Krivky jednotlivych scenaru (kreslime od Conservative po Ambitious) */}
            {["conservative", "realistic", "ambitious"].map((key) => {
              if (!visible[key]) return null;
              const meta = SCENARIOS.find((s) => s.key === key);
              const pts = sim[key].points;
              const d = buildPolylinePath(pts, xAt, yAt);
              const activePt = pts[inspectIdx];
              return (
                <g key={key}>
                  <path
                    d={d}
                    fill="none"
                    stroke={meta.color}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {activePt ? (
                    <circle
                      cx={xAt(inspectIdx)}
                      cy={yAt(activePt.cash)}
                      r="4.5"
                      fill={meta.color}
                      stroke="var(--surface-2)"
                      strokeWidth="2"
                    />
                  ) : null}
                </g>
              );
            })}

            {/* Osa X - vybrane mesice */}
            {[0, 2, 5, 8, 11].map((idx) => {
              const pt = sim.realistic.points[idx];
              if (!pt) return null;
              return (
                <text
                  key={pt.shortLabel}
                  x={xAt(idx)}
                  y={VB_H - 8}
                  textAnchor={idx === 0 ? "start" : idx === 11 ? "end" : "middle"}
                  className="runway-chart__label"
                >
                  {pt.shortLabel} ({pt.monthLabel})
                </text>
              );
            })}

            {/* Interaktivni neviditelne sloupce pro kazdy z 12 mesicu */}
            {sim.realistic.points.map((pt, idx) => {
              const stepW = plotW / 11;
              const x = Math.max(PAD.left, xAt(idx) - stepW / 2);
              const width =
                idx === 0 || idx === 11 ? stepW / 2 : stepW;
              return (
                <rect
                  key={pt.month}
                  x={x}
                  y={PAD.top}
                  width={width}
                  height={plotH}
                  fill="transparent"
                  tabIndex={0}
                  aria-label={
                    pt.shortLabel +
                    " (" +
                    pt.monthLabel +
                    "): Ambitious " +
                    money(sim.ambitious.points[idx].cash) +
                    ", Realistic " +
                    money(sim.realistic.points[idx].cash) +
                    ", Conservative " +
                    money(sim.conservative.points[idx].cash)
                  }
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onFocus={() => setHoveredIdx(idx)}
                  onClick={() => setHoveredIdx(idx)}
                />
              );
            })}
          </svg>
        </div>

        <p className="sr-only">{souhrn}</p>
        <table className="sr-only">
          <caption>12-month runway scenario data</caption>
          <thead>
            <tr>
              <th scope="col">Month</th>
              {SCENARIOS.map((sc) => (
                <th scope="col" key={sc.key}>{sc.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sim.realistic.points.map((pt, idx) => (
              <tr key={pt.month}>
                <th scope="row">{pt.monthLabel}</th>
                {SCENARIOS.map((sc) => (
                  <td key={sc.key}>{money(sim[sc.key].points[idx].cash)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        <div className="runway-sliders">
          <div className="runway-slider-field">
            <div className="runway-slider-head">
              <label htmlFor="runway-burn-slider" className="form-label">
                Monthly burn adjustment
              </label>
              <span className="runway-slider-val">
                {signedMoney(burnDelta)} (Burn: {money(effectiveBurn)}/mo)
              </span>
            </div>
            <input
              id="runway-burn-slider"
              type="range"
              className="runway-range"
              min={burnMin}
              max={burnMax}
              step={1000}
              value={burnDelta}
              onChange={(e) => setBurnDelta(Number(e.target.value))}
            />
          </div>

          <div className="runway-slider-field">
            <div className="runway-slider-head">
              <label htmlFor="runway-rev-slider" className="form-label">
                Target new monthly revenue
              </label>
              <span className="runway-slider-val">
                +{money(extraRevenue)}/mo
              </span>
            </div>
            <input
              id="runway-rev-slider"
              type="range"
              className="runway-range"
              min={0}
              max={revMax}
              step={2500}
              value={extraRevenue}
              onChange={(e) => setExtraRevenue(Number(e.target.value))}
            />
          </div>
        </div>

        {isModified ? (
          <div className="runway-sim__actions">
            <button
              type="button"
              className="studio__reset-btn"
              onClick={resetSliders}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Reset simulation sliders</span>
            </button>
          </div>
        ) : null}

        <div className="runway-kpis" aria-label="12-month scenario outcomes">
          {SCENARIOS.map((sc) => {
            const curve = sim[sc.key];
            const depleted = curve.zeroCashMonth !== null;
            return (
              <div
                key={sc.key}
                className="runway-kpi"
                style={{ borderTopColor: sc.color }}
              >
                <span className="runway-kpi__label">{sc.label} (M12)</span>
                <span className="runway-kpi__value">{money(curve.endingCash)}</span>
                <span
                  className={
                    "runway-kpi__status" + (depleted ? " is-warning" : " is-safe")
                  }
                >
                  {depleted
                    ? "Zero cash in Month " + curve.zeroCashMonth
                    : "Positive all 12 mo"}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}
