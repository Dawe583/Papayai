/* D89 - souhrn portfolia ze ctyr dlazdic. Vykresli jen predana data,
   nic nevymysli. UI anglicky, komentare cesky. Zadne zakazane pomlcky
   ani CJK. Smer PnL nese hint s sipkou, ne barva: StatTile zna jen
   odstiny lime/cyan/violet, odstin danger nema. */
import StatTile from "./StatTile";
import EmptyState from "./EmptyState";
import { formatPercent, formatPrice } from "../data/format";

/* Rozvrzeni ctiri dlazdic v rade. */
const TILES_STYLE = {
  display: "flex",
  flexWrap: "wrap",
  gap: "var(--s2)",
};

/* Sipka a slovo podle znamenka. Nula nebo neplatne cislo zadny hint nema.
   Misto barvy pouzijeme hint text se sipkou, protoze danger neni k dispozici. */
function pnlHint(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n === 0) return null;
  return n > 0 ? "↑ Gain" : "↓ Loss";
}

export default function PortfolioSummary({ stats }) {
  const rows = stats && Array.isArray(stats.rows) ? stats.rows : [];

  if (rows.length === 0) {
    return (
      <EmptyState
        title="No holdings yet."
        detail="Add your first holding below to see portfolio statistics."
      />
    );
  }

  return (
    <div className="portfolio-summary" style={TILES_STYLE} aria-label="Portfolio summary" role="group">
      <StatTile label="Total value" value={formatPrice(stats.totalValue)} />
      <StatTile label="Total cost" value={formatPrice(stats.totalCost)} />
      <StatTile label="Total P&L" value={formatPrice(stats.totalPnl)} hint={pnlHint(stats.totalPnl)} />
      <StatTile label="P&L %" value={formatPercent(stats.pnlPct)} hint={pnlHint(stats.pnlPct)} />
    </div>
  );
}
