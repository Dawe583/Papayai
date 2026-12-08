/* D101 - Interaktivni 6-mesicni SVG Cash Flow graf bez externich knihoven.
   Podporuje hover, focus i klik pro kazdy mesic, zadna zelena barva, pouze ASCII. */
import { useId, useState } from "react";
import { ArrowUpRight, TrendingUp } from "lucide-react";
import { money } from "../data/format";
import EmptyState from "./EmptyState";

const VB_W = 600;
const VB_H = 190;
const PAD_TOP = 18;
const PAD_BOTTOM = 28;
const PAD_X = 24;

function cleanId(raw) {
  return String(raw).replace(/[^a-zA-Z0-9_-]/g, "");
}

export default function CashFlowChart({ series = [], onOpenCash }) {
  const rows = Array.isArray(series) ? series : [];
  const hasAnyFlow = rows.some((r) => r && (r.inflow > 0 || r.outflow > 0));
  const [activeIdx, setActiveIdx] = useState(rows.length > 0 ? rows.length - 1 : 0);
  const gradId = "cf-line-" + cleanId(useId());

  const totalInflow = rows.reduce((s, r) => s + (r ? r.inflow : 0), 0);
  const totalOutflow = rows.reduce((s, r) => s + (r ? r.outflow : 0), 0);
  const totalNet = totalInflow - totalOutflow;

  const safeIdx =
    rows.length > 0 ? Math.max(0, Math.min(activeIdx, rows.length - 1)) : 0;
  const active = rows[safeIdx] || null;

  const handleKeyNav = (event, idx) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      setActiveIdx(Math.min(rows.length - 1, idx + 1));
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      setActiveIdx(Math.max(0, idx - 1));
    }
  };

  if (!hasAnyFlow) {
    return (
      <section className="bento-card bento-cashflow" aria-labelledby="cashflow-title">
        <div className="bento-card__head">
          <div>
            <span className="bento-eyebrow">6-Month Flow</span>
            <h2 id="cashflow-title" className="bento-title">
              Cash Flow
            </h2>
          </div>
          <button type="button" className="bento-link-pill" onClick={onOpenCash}>
            <span>Open Cash</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </button>
        </div>
        <EmptyState
          title="No payments in the last 6 months"
          detail="Record income or expenses in Cash to unlock your interactive 6-month cashflow sparkline."
          action={{ label: "Add payment", onClick: onOpenCash }}
        />
      </section>
    );
  }

  const maxBar = Math.max(
    1,
    ...rows.map((r) => Math.max(r.inflow || 0, r.outflow || 0))
  );
  const plotW = VB_W - PAD_X * 2;
  const plotH = VB_H - PAD_TOP - PAD_BOTTOM;
  const baseY = PAD_TOP + plotH;
  const colW = plotW / Math.max(1, rows.length);
  const barW = Math.min(20, colW * 0.24);

  const cumVals = rows.map((r) => r.cumulative || 0);
  const minCum = Math.min(0, ...cumVals);
  const maxCum = Math.max(1, ...cumVals);
  const cumSpan = Math.max(1, maxCum - minCum);

  const linePoints = rows.map((r, i) => {
    const x = PAD_X + colW * i + colW / 2;
    const ratio = (r.cumulative - minCum) / cumSpan;
    const y = PAD_TOP + (1 - ratio) * (plotH * 0.86);
    return { x, y };
  });

  const linePath = linePoints
    .map((pt, i) => (i === 0 ? "M " : "L ") + pt.x.toFixed(1) + "," + pt.y.toFixed(1))
    .join(" ");

  const areaPath =
    linePoints.length > 0
      ? linePath +
        " L " +
        linePoints[linePoints.length - 1].x.toFixed(1) +
        "," +
        baseY.toFixed(1) +
        " L " +
        linePoints[0].x.toFixed(1) +
        "," +
        baseY.toFixed(1) +
        " Z"
      : "";

  return (
    <section className="bento-card bento-cashflow" aria-labelledby="cashflow-title">
      <div className="bento-card__head">
        <div>
          <span className="bento-eyebrow">6-Month Flow</span>
          <h2 id="cashflow-title" className="bento-title">
            Cash Flow
          </h2>
        </div>
        <button type="button" className="bento-link-pill" onClick={onOpenCash}>
          <span>Open Cash</span>
          <ArrowUpRight size={14} aria-hidden="true" />
        </button>
      </div>

      <div className="cashflow-summary">
        <div className="cashflow-stat">
          <span className="cashflow-stat__label">Inflow (6m)</span>
          <span className="cashflow-stat__val money-value">{money(totalInflow)}</span>
        </div>
        <div className="cashflow-stat">
          <span className="cashflow-stat__label">Outflow (6m)</span>
          <span className="cashflow-stat__val money-value">{money(totalOutflow)}</span>
        </div>
        <div className="cashflow-stat">
          <span className="cashflow-stat__label">Net (6m)</span>
          <span
            className={
              "cashflow-stat__val money-value " +
              (totalNet >= 0 ? "is-positive" : "is-negative")
            }
          >
            {(totalNet > 0 ? "+" : "") + money(totalNet)}
          </span>
        </div>
      </div>

      {active ? (
        <div className="cashflow-tooltip" role="status" aria-live="polite">
          <div className="cashflow-tooltip__month">
            <TrendingUp size={14} aria-hidden="true" />
            <span>{active.label} ({active.month})</span>
          </div>
          <div className="cashflow-tooltip__metrics">
            <span>
              In: <strong className="money-value">{money(active.inflow)}</strong>
            </span>
            <span>
              Out: <strong className="money-value">{money(active.outflow)}</strong>
            </span>
            <span>
              Net:{" "}
              <strong
                className={
                  "money-value " + (active.net >= 0 ? "is-positive" : "is-negative")
                }
              >
                {(active.net > 0 ? "+" : "") + money(active.net)}
              </strong>
            </span>
          </div>
        </div>
      ) : null}

      <div className="cashflow-svg-wrap">
        <svg
          className="cashflow-svg"
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          role="img"
          aria-label={
            "6-month cash flow chart. Total inflow " +
            money(totalInflow) +
            ", total outflow " +
            money(totalOutflow)
          }
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent-2)" stopOpacity="0.24" />
              <stop offset="100%" stopColor="var(--accent-2)" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          <line
            x1={PAD_X}
            y1={baseY}
            x2={VB_W - PAD_X}
            y2={baseY}
            stroke="var(--separator)"
            strokeWidth="1"
          />
          <line
            x1={PAD_X}
            y1={PAD_TOP + plotH * 0.5}
            x2={VB_W - PAD_X}
            y2={PAD_TOP + plotH * 0.5}
            stroke="var(--separator)"
            strokeDasharray="3 4"
            strokeWidth="1"
          />

          {areaPath ? <path d={areaPath} fill={`url(#${gradId})`} /> : null}

          {rows.map((r, i) => {
            const cx = PAD_X + colW * i + colW / 2;
            const inH = r.inflow > 0 ? Math.max(4, (r.inflow / maxBar) * plotH) : 0;
            const outH = r.outflow > 0 ? Math.max(4, (r.outflow / maxBar) * plotH) : 0;
            const isActive = i === safeIdx;

            return (
              <g key={r.month}>
                {isActive ? (
                  <rect
                    x={PAD_X + colW * i + 4}
                    y={PAD_TOP - 4}
                    width={Math.max(10, colW - 8)}
                    height={plotH + 8}
                    rx="8"
                    fill="var(--accent-soft)"
                    opacity="0.5"
                  />
                ) : null}

                {inH > 0 ? (
                  <rect
                    x={cx - barW - 2}
                    y={baseY - inH}
                    width={barW}
                    height={inH}
                    rx="4"
                    fill="var(--accent)"
                    opacity={isActive ? 1 : 0.72}
                  />
                ) : null}

                {outH > 0 ? (
                  <rect
                    x={cx + 2}
                    y={baseY - outH}
                    width={barW}
                    height={outH}
                    rx="4"
                    fill="var(--danger)"
                    opacity={isActive ? 0.95 : 0.65}
                  />
                ) : null}

                <text
                  x={cx}
                  y={VB_H - 8}
                  textAnchor="middle"
                  className={
                    "cashflow-axis-label" + (isActive ? " is-active" : "")
                  }
                >
                  {r.label}
                </text>
              </g>
            );
          })}

          {linePath ? (
            <path
              d={linePath}
              fill="none"
              stroke="var(--accent-2)"
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}

          {linePoints.map((pt, i) => (
            <circle
              key={rows[i].month + "-pt"}
              cx={pt.x}
              cy={pt.y}
              r={i === safeIdx ? 5 : 3}
              fill={i === safeIdx ? "var(--accent-2)" : "var(--surface-2)"}
              stroke="var(--accent-2)"
              strokeWidth="2"
            />
          ))}
        </svg>

        <div className="cashflow-months" role="tablist" aria-label="Select month details">
          {rows.map((r, i) => {
            const isActive = i === safeIdx;
            return (
              <button
                key={r.month}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={"cashflow-month-btn" + (isActive ? " is-active" : "")}
                onMouseEnter={() => setActiveIdx(i)}
                onFocus={() => setActiveIdx(i)}
                onClick={() => setActiveIdx(i)}
                onKeyDown={(e) => handleKeyNav(e, i)}
                aria-label={
                  r.label +
                  " " +
                  r.month +
                  ": Inflow " +
                  money(r.inflow) +
                  ", Outflow " +
                  money(r.outflow)
                }
              >
                {r.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="cashflow-legend" aria-hidden="true">
        <span>
          <i className="cashflow-legend__dot" style={{ background: "var(--accent)" }} />
          Inflow
        </span>
        <span>
          <i className="cashflow-legend__dot" style={{ background: "var(--danger)" }} />
          Outflow
        </span>
        <span>
          <i className="cashflow-legend__line" style={{ background: "var(--accent-2)" }} />
          Cumulative net
        </span>
      </div>

      <table className="sr-only">
        <caption>6-month cash flow data</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">Inflow</th>
            <th scope="col">Outflow</th>
            <th scope="col">Net</th>
            <th scope="col">Cumulative</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.month + "-row"}>
              <td>{r.month}</td>
              <td>{money(r.inflow)}</td>
              <td>{money(r.outflow)}</td>
              <td>{(r.net > 0 ? "+" : "") + money(r.net)}</td>
              <td>{money(r.cumulative)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
