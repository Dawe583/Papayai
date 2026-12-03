/* D89/D107 - Obrazovka portfolia. Drzby ctene z localStorage, ceny z trhu.
   Vsechna data prochazeji cistou logikou z data/portfolio.js a data/portfolioPro.js,
   view nic nepocita a nic nevymysli. UI anglicky, komentare cesky.
   Zadne zakazane pomlcky, zadna zelena barva ani CJK. */
import { useMemo, useState } from "react";
import Button from "../components/ui/Button";
import { ArrowDown, ArrowUp, Download, TrendingUp } from "lucide-react";
import {
  addHolding,
  portfolioStats,
  readHoldings,
  removeHolding,
  writeHoldings,
} from "../data/portfolio";
import {
  PORTFOLIO_CSV_COLUMNS,
  analyzePortfolioPro,
  buildPortfolioCsvRows,
} from "../data/portfolioPro";
import { downloadText, toCSV } from "../data/export";
import { formatPercent, formatPrice } from "../data/format";
import { localDate } from "../data/records";
import { useMarkets } from "../data/marketHooks";
import { useStore } from "../data/store";
import Card from "../components/Card";
import PortfolioSummary from "../components/PortfolioSummary";
import AllocationChart from "../components/AllocationChart";
import PortfolioForm from "../components/PortfolioForm";
import PortfolioRow from "../components/PortfolioRow";

function pnlToneColor(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n === 0) return "var(--text)";
  return n > 0 ? "var(--accent-2)" : "var(--danger)";
}

function PerformerStat({ label, performer }) {
  if (!performer) {
    return (
      <div className="form-stat">
        <span className="form-stat__label">{label}</span>
        <span className="form-stat__value">Not recorded</span>
      </div>
    );
  }
  const pct = Number(performer.unrealizedPnlPct);
  const gain = Number.isFinite(pct) && pct >= 0;
  const Icon = gain ? ArrowUp : ArrowDown;
  const color = pnlToneColor(pct);
  const symbol = String(performer.symbol || performer.coinId || "").toUpperCase();
  return (
    <div className="form-stat">
      <span className="form-stat__label">{label}</span>
      <span
        className="form-stat__value"
        style={{ color, display: "inline-flex", alignItems: "center", gap: 4 }}
      >
        <Icon size={15} aria-hidden="true" />
        {symbol} {formatPercent(performer.unrealizedPnlPct)}
      </span>
      <span className="app-kpi-hint">
        {formatPrice(performer.unrealizedPnl)} ({formatPrice(performer.currentValue)})
      </span>
    </div>
  );
}

export default function Portfolio() {
  const { user } = useStore();
  const userId = user?.id ?? null;
  return (
    <PortfolioForUser
      key={userId === null ? "guest" : "user:" + userId}
      userId={userId}
    />
  );
}

function PortfolioForUser({ userId }) {
  const { notify } = useStore();
  const [holdings, setHoldings] = useState(() => readHoldings(userId));
  const { markets, error: marketsError, refresh: refreshMarkets } = useMarkets();

  /* Souhrn i alokace vychazeji ze stejnych dat, zadny prepocet ve view. */
  const stats = useMemo(() => portfolioStats(holdings, markets), [holdings, markets]);
  const pro = useMemo(() => analyzePortfolioPro(holdings, markets), [holdings, markets]);
  const rows = stats && Array.isArray(stats.rows) ? stats.rows : [];

  /* Pridani: logika vrati novy seznam, ktery ulozime take do localStorage. */
  const onAdd = (drzba) => {
    const dalsi = addHolding(holdings, drzba);
    setHoldings(dalsi);
    writeHoldings(dalsi, userId);
  };

  /* Odebrani: row.id sedi na id, ktere ocekava removeHolding. */
  const onRemove = (id) => {
    const dalsi = removeHolding(holdings, id);
    setHoldings(dalsi);
    writeHoldings(dalsi, userId);
  };

  const exportCsv = () => {
    if (rows.length === 0) {
      if (typeof notify === "function") notify("No portfolio holdings to export");
      return;
    }
    const csvRows = buildPortfolioCsvRows(pro);
    const csv = toCSV(csvRows, PORTFOLIO_CSV_COLUMNS);
    downloadText(csv, "papayai-portfolio-" + localDate() + ".csv", "text/csv;charset=utf-8");
    if (typeof notify === "function") notify("Portfolio CSV exported", "success");
  };

  return (
    <div>
      <section className="app-section" aria-labelledby="portfolio-summary-title">
        <div className="app-section-head record-head">
          <div>
            <h2 id="portfolio-summary-title">Portfolio summary</h2>
            <p className="app-kpi-hint">Values follow live market prices.</p>
            {/* Review low: pri vypadku market fetchu se soucty pocitaly
                ze zbylych (stale) cen bez jakekoli indikace. Error hooku
                se zobrazi u souctu spolu s retry, ktery vola rucni refresh
                sdileneho polleru. */}
            {marketsError ? (
              <p className="app-kpi-hint" role="alert" style={{ color: "var(--warning)" }}>
                Live prices unavailable - totals may be missing or outdated.{" "}
                <button type="button" className="app-nav-btn" onClick={refreshMarkets}>
                  Retry
                </button>
              </p>
            ) : null}
          </div>
          <div className="record-head__tools">
            <Button
              variant="outlined"
              startIcon={<Download size={18} aria-hidden="true" />}
              disabled={rows.length === 0}
              onClick={exportCsv}
            >
              Export Portfolio CSV
            </Button>
          </div>
        </div>
        <PortfolioSummary stats={stats} />
      </section>

      <section className="app-section" aria-labelledby="portfolio-pro-title">
        <div className="app-section-head">
          <h2 id="portfolio-pro-title">
            <TrendingUp size={20} aria-hidden="true" /> Performance &amp; Leaders
          </h2>
          <span className="app-kpi-hint">
            {pro.pricedCount} priced{pro.unpricedCount > 0 ? " | " + pro.unpricedCount + " unpriced" : ""}
          </span>
        </div>
        <Card>
          <div className="form-stats" aria-label="Portfolio performance and leaders">
            <div className="form-stat">
              <span className="form-stat__label">Cost Basis</span>
              <span className="form-stat__value">{formatPrice(pro.costBasis)}</span>
              <span className="app-kpi-hint">Current: {formatPrice(pro.currentValue)}</span>
            </div>
            <div className="form-stat">
              <span className="form-stat__label">Unrealized P&amp;L</span>
              <span
                className="form-stat__value"
                style={{ color: pnlToneColor(pro.unrealizedPnl) }}
              >
                {formatPrice(pro.unrealizedPnl)}
              </span>
              <span
                className="app-kpi-hint"
                style={{ color: pnlToneColor(pro.unrealizedPnlPct) }}
              >
                {formatPercent(pro.unrealizedPnlPct)}
              </span>
            </div>
            <PerformerStat label="Best Performer" performer={pro.bestPerformer} />
            <PerformerStat label="Worst Performer" performer={pro.worstPerformer} />
          </div>
        </Card>
      </section>

      <section className="app-section" aria-labelledby="portfolio-allocation-title">
        <div className="app-section-head">
          <h2 id="portfolio-allocation-title">Allocation</h2>
        </div>
        <div className="app-card">
          <AllocationChart rows={rows} />
        </div>
      </section>

      <section className="app-section" aria-labelledby="portfolio-add-title">
        <div className="app-section-head">
          <h2 id="portfolio-add-title">Add holding</h2>
        </div>
        <div className="app-card">
          <PortfolioForm markets={markets} onAdd={onAdd} />
        </div>
      </section>

      {/* Prazdny stav resi potomek (PortfolioSummary), seznam se zobrazi jen
          kdyz jsou nejake drzby. */}
      {rows.length > 0 ? (
        <section className="app-section" aria-labelledby="portfolio-holdings-title">
          <div className="app-section-head">
            <h2 id="portfolio-holdings-title">Holdings</h2>
            <span className="app-kpi-hint">{rows.length} recorded</span>
          </div>
          <div className="app-card">
            {rows.map((row) => (
              <PortfolioRow key={row.id} row={row} onRemove={onRemove} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
