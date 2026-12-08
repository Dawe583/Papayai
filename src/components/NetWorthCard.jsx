/* D101 - Bento Hero karta pro Unified Net Worth a rozpad likvidity.
   Vsechny hodnoty vychazeji z computeUnifiedNetWorth, zadne zelene barvy, pouze ASCII. */
import { ArrowUpRight, FileText, PieChart, Wallet } from "lucide-react";
import AnimatedNumber from "./AnimatedNumber";
import { money, percent } from "../data/format";

export default function NetWorthCard({
  netWorth,
  cryptoLoading = false,
  onOpenCash,
  onOpenPortfolio,
}) {
  const nw = netWorth || {
    cash: 0,
    openReceivables: 0,
    cryptoValueCzk: 0,
    totalNetWorth: 0,
    segments: [],
    unpaidInvoiceCount: 0,
    holdingsCount: 0,
    pricedHoldingsCount: 0,
    unpricedHoldingsCount: 0,
  };

  const segments = Array.isArray(nw.segments) ? nw.segments : [];
  const hasCryptoHoldings = nw.holdingsCount > 0;
  const cryptoPending = hasCryptoHoldings && nw.unpricedHoldingsCount > 0;

  let statusLabel = "Live totals";
  let statusTone = "sky";
  if (hasCryptoHoldings && cryptoLoading && nw.pricedHoldingsCount === 0) {
    statusLabel = "Pricing crypto...";
    statusTone = "amber";
  } else if (cryptoPending) {
    statusLabel = nw.pricedHoldingsCount === 0 ? "Crypto rates pending" : "Partial crypto FX";
    statusTone = "amber";
  }

  return (
    <section className="bento-card bento-networth" aria-labelledby="networth-title">
      <div className="bento-card__head">
        <div>
          <span className="bento-eyebrow">Balance Sheet</span>
          <h2 id="networth-title" className="bento-title">
            Unified Net Worth
          </h2>
        </div>
        <div className="bento-networth__actions">
          <span className={"bento-status-pill bento-status-pill--" + statusTone}>
            {statusLabel}
          </span>
          <button
            type="button"
            className="bento-link-pill"
            onClick={onOpenCash}
          >
            <span>Cash</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="bento-link-pill"
            onClick={onOpenPortfolio}
          >
            <span>Portfolio</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="networth-hero">
        <div className="networth-hero__value networth-amount money-value">
          {/* Unslop: hlavni cislo dashboardu se animuje pri zmene (sync, FX update). */}
          {Number.isFinite(Number(nw.totalNetWorth)) && nw.totalNetWorth != null ? (
            <AnimatedNumber
              value={Number(nw.totalNetWorth)}
              format={(n) => money(n)}
              springConfig={{ stiffness: 60, damping: 18 }}
            />
          ) : (
            money(nw.totalNetWorth)
          )}
        </div>
        <p className="networth-hero__sub">
          Cash balance + unpaid invoices{hasCryptoHoldings ? " + crypto holdings" : ""}
        </p>
      </div>

      <div
        className="networth-bar"
        role="img"
        aria-label={
          "Net worth breakdown: " +
          segments.map((s) => s.label + " " + percent(s.pct, 0)).join(", ")
        }
      >
        {segments.every((s) => s.pct <= 0) ? (
          <div className="networth-bar__empty" />
        ) : (
          segments.map((seg) =>
            seg.pct > 0 ? (
              <div
                key={seg.key}
                className="networth-bar__segment"
                style={{
                  width: seg.pct.toFixed(2) + "%",
                  background: seg.color,
                }}
                title={seg.label + ": " + money(seg.amount) + " (" + percent(seg.pct, 1) + ")"}
              />
            ) : null
          )
        )}
      </div>

      <p className="sr-only">
        {"Net worth breakdown: total " +
          money(nw.totalNetWorth) +
          ", " +
          segments.map((s) => s.label + " " + money(s.amount) + " (" + percent(s.pct, 0) + ")").join(", ") +
          "."}
      </p>
      <table className="sr-only">
        <caption>Net worth breakdown</caption>
        <thead>
          <tr><th scope="col">Segment</th><th scope="col">Amount</th><th scope="col">Share</th></tr>
        </thead>
        <tbody>
          {segments.map((seg) => (
            <tr key={seg.key}>
              <th scope="row">{seg.label}</th>
              <td>{money(seg.amount)}</td>
              <td>{percent(seg.pct, 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="networth-buckets">
        <button
          type="button"
          className="networth-bucket"
          onClick={onOpenCash}
        >
          <div className="networth-bucket__top">
            <span className="networth-bucket__dot networth-dot--accent" aria-hidden="true" />
            <Wallet size={14} aria-hidden="true" />
            <span className="networth-bucket__label">Cash</span>
            <span className="networth-bucket__pct">
              {percent(segments[0] ? segments[0].pct : 0, 0)}
            </span>
          </div>
          <div className="networth-bucket__val money-value">{money(nw.cash)}</div>
          <div className="networth-bucket__hint">Recorded net liquidity</div>
        </button>

        <button
          type="button"
          className="networth-bucket"
          onClick={onOpenCash}
        >
          <div className="networth-bucket__top">
            <span className="networth-bucket__dot networth-dot--accent2" aria-hidden="true" />
            <FileText size={14} aria-hidden="true" />
            <span className="networth-bucket__label">Receivables</span>
            <span className="networth-bucket__pct">
              {percent(segments[1] ? segments[1].pct : 0, 0)}
            </span>
          </div>
          <div className="networth-bucket__val money-value">{money(nw.openReceivables)}</div>
          <div className="networth-bucket__hint">
            {nw.unpaidInvoiceCount === 0
              ? "No unpaid invoices"
              : nw.unpaidInvoiceCount +
                " unpaid invoice" +
                (nw.unpaidInvoiceCount === 1 ? "" : "s")}
          </div>
        </button>

        <button
          type="button"
          className="networth-bucket"
          onClick={onOpenPortfolio}
        >
          <div className="networth-bucket__top">
            <span className="networth-bucket__dot networth-dot--violet" aria-hidden="true" />
            <PieChart size={14} aria-hidden="true" />
            <span className="networth-bucket__label">Crypto Portfolio</span>
            <span className="networth-bucket__pct">
              {percent(segments[2] ? segments[2].pct : 0, 0)}
            </span>
          </div>
          <div className="networth-bucket__val money-value">
            {!hasCryptoHoldings
              ? money(0)
              : nw.pricedHoldingsCount === 0 && cryptoLoading
                ? "Loading..."
                : money(nw.cryptoValueCzk)}
          </div>
          <div className="networth-bucket__hint">
            {!hasCryptoHoldings
              ? "No holdings recorded"
              : nw.unpricedHoldingsCount > 0
                ? nw.pricedHoldingsCount + "/" + nw.holdingsCount + " holdings priced"
                : nw.holdingsCount + " holding" + (nw.holdingsCount === 1 ? "" : "s") + " live"}
          </div>
        </button>
      </div>
    </section>
  );
}
