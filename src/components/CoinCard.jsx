/* D88 - detailni karta vybraneho coinu. Vsechny hodnoty z props, nic se nevymysli. */
import CoinSparkline from "./CoinSparkline.jsx";
import {
  formatPrice,
  formatMarketCap,
  formatVolume,
  formatPercent,
  formatSupply,
} from "../data/format.js";

/* Sipky pres unicode escape, zdrojovy soubor zustava cisty ASCII. */
const SIPKA_ZPET = "\u2190";
const SIPKA_NAHORU = "\u2191";
const SIPKA_DOLU = "\u2193";

/* Jeden udaj v mrizce statistik. */
function Stat({ label, value }) {
  return (
    <div className="coin-card__stat">
      <span className="coin-card__stat-label">{label}</span>
      <span className="coin-card__stat-value">{value}</span>
    </div>
  );
}

/* Procentni zmena: sipka, cislo a barva podle znamenka. */
function PriceChange({ label, value }) {
  const cislo = Number(value);
  const nahoru = Number.isFinite(cislo) && cislo > 0;
  const dolu = Number.isFinite(cislo) && cislo < 0;

  let trida = "coin-card__change";
  if (nahoru) trida += " coin-card__change--up";
  else if (dolu) trida += " coin-card__change--down";

  const sipka = nahoru ? SIPKA_NAHORU : dolu ? SIPKA_DOLU : "";

  return (
    <div className={trida}>
      <span className="coin-card__change-label">{label}</span>{" "}
      <span className="coin-card__change-value">
        {sipka} {formatPercent(value)}
      </span>
    </div>
  );
}

export default function CoinCard({ coin, chart, loading, onBack }) {
  const data = coin || {};

  const symbol = data.symbol ? String(data.symbol).toUpperCase() : "";
  const obrazek = typeof data.image === "string" && data.image ? data.image : null;

  /* Body grafu z chart.prices. Bez platnych cisel zustane placeholder. */
  const rawPrices = chart && Array.isArray(chart.prices) ? chart.prices : [];
  const hodnoty = rawPrices
    .map((bod) => (Array.isArray(bod) ? bod[1] : bod))
    .filter((v) => typeof v === "number" && Number.isFinite(v));
  const maGraf = hodnoty.length > 0;

  const tridaKarty = loading ? "coin-card coin-card--loading" : "coin-card";

  return (
    <section className={tridaKarty} aria-busy={loading ? "true" : undefined}>
      <header className="coin-card__header">
        <button
          type="button"
          className="coin-card__back"
          onClick={onBack}
          aria-label="Back to market"
        >
          {SIPKA_ZPET}
        </button>

        {obrazek && <img className="coin-card__image" src={obrazek} alt="" />}

        <div className="coin-card__identity">
          <div className="coin-card__title">
            {symbol && <span className="coin-card__symbol">{symbol}</span>}
            <span className="coin-card__name">{data.name || "Not recorded"}</span>
          </div>
          {data.market_cap_rank != null && (
            <span className="coin-card__rank">#{data.market_cap_rank}</span>
          )}
        </div>
      </header>

      <div className="coin-card__hero">
        <div className="coin-card__price">{formatPrice(data.current_price)}</div>
        <div className="coin-card__changes">
          <PriceChange label="24h" value={data.price_change_percentage_24h} />
          <PriceChange label="7d" value={data.price_change_percentage_7d_in_currency} />
        </div>
      </div>

      <div className="coin-card__stats">
        <Stat label="Market Cap" value={formatMarketCap(data.market_cap)} />
        <Stat label="Volume (24h)" value={formatVolume(data.total_volume)} />
        <Stat label="ATH" value={formatPrice(data.ath)} />
        <Stat label="ATH Change" value={formatPercent(data.ath_change_percentage)} />
        <Stat label="Circulating Supply" value={formatSupply(data.circulating_supply, symbol)} />
        <Stat label="Total Supply" value={formatSupply(data.total_supply, symbol)} />
      </div>

      <div className="coin-card__chart">
        {maGraf ? (
          <CoinSparkline
            chart={chart}
            data={chart}
            prices={rawPrices}
            values={hodnoty}
          />
        ) : (
          <div className="coin-card__chart-empty">Chart unavailable</div>
        )}
      </div>
    </section>
  );
}
