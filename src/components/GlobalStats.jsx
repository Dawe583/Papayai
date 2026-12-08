/* D88 - globalni pasek trznich statistik. Vykresli jen predana data, nic nevymysli.
   UI anglicky, komentare cesky. Zadne zakazane pomlcky ani CJK. */
import { ArrowDown, ArrowUp } from "lucide-react";
import { formatMarketCap, formatPercent, formatVolume } from "../data/format";
import StatTile from "./StatTile";
import Skeleton from "./Skeleton";

/* Pasek je rad dlazdic. Rozvrzeni drzime v inline stylech, aby magnet byl nezavisly na CSS. */
/* Unslop: dlazdice v gridu s uniformni sirkou (minmax), ne flex-wrap - karty
   se roztahely nestejne a magnet plaval. Grid drzi rytmus. */
const STRIP_STYLE = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
  gap: "var(--s2)",
  alignItems: "stretch",
};

const TILES_STYLE = {
  display: "contents",
};

const CHANGE_STYLE = {
  display: "flex",
  justifySelf: "start",
  alignSelf: "center",
  width: "fit-content",
  alignItems: "center",
  gap: "var(--s1)",
  padding: "var(--s1) var(--s2)",
  borderRadius: "var(--radius-capsule)",
  background: "var(--surface)",
  border: "1px solid var(--border)",
  fontVariantNumeric: "tabular-nums",
};

/* Cista hodnota bez zkratky, napr. 14523 zustane 14523. Chyba neni nula. */
function rawNumber(value) {
  if (value == null) return "Not recorded";
  const n = Number(value);
  if (!Number.isFinite(n)) return "Not recorded";
  return String(n);
}

/* Sipka a barva nesou vyznam, color pochazi z design tokenu. */
function MarketChange({ value }) {
  if (value == null) return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const rising = n >= 0;
  const Icon = rising ? ArrowUp : ArrowDown;
  const color = rising ? "var(--success)" : "var(--danger)";
  return (
    <div style={{ ...CHANGE_STYLE, color }} aria-label="24h market change">
      <Icon size={14} aria-hidden="true" />
      <span>{formatPercent(n)}</span>
      <span>24h</span>
    </div>
  );
}

/* Kostra ctyr dlazdic. Zadna hodnota se vymyslet nesmi. */
function SkeletonTiles() {
  return (
    <div className="global-stats" style={STRIP_STYLE} aria-busy="true" aria-label="Loading global market stats">
      <div style={TILES_STYLE}>
        {[0, 1, 2, 3].map((i) => (
          <div className="stat-card" key={i}>
            <Skeleton width={90} height={11} />
            <Skeleton width={120} height={24} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function GlobalStats({ global, loading }) {
  if (loading) return <SkeletonTiles />;

  if (!global || typeof global !== "object") {
    return (
      <div className="global-stats" style={STRIP_STYLE} role="status">
        <span className="app-label">Global data unavailable</span>
      </div>
    );
  }

  return (
    <div className="global-stats" style={STRIP_STYLE} aria-label="Global market stats">
      <div style={TILES_STYLE}>
        <StatTile label="Total Market Cap" value={formatMarketCap(global.total_market_cap_usd)} />
        <StatTile label="24h Volume" value={formatVolume(global.total_volume_usd)} />
        <StatTile label="BTC Dominance" value={formatPercent(global.market_cap_percentage_btc)} />
        <StatTile label="Active Cryptocurrencies" value={rawNumber(global.active_cryptocurrencies)} />
      </div>
      <MarketChange value={global.market_cap_change_percentage_24h_usd} />
    </div>
  );
}
