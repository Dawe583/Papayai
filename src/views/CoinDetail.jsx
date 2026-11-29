/* D88 - obrazovka detailu coinu: karta, cena, alerty a watchlist.
   UI anglicky, komentáře česky. Žádné zakázané pomlčky ani CJK. */
import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import CoinCard from "../components/CoinCard";
import PriceChart from "../components/PriceChart";
import IndicatorPanel from "../components/IndicatorPanel";
import TrendLine from "../components/TrendLine";
import AlertForm from "../components/AlertForm";
import AlertRow from "../components/AlertRow";
import EmptyState from "../components/EmptyState";
import { priceValues } from "../data/priceArray";
import { useChart, useMarkets } from "../data/marketHooks";
import { useMarket } from "../data/marketStore";

/* Hash má tvar #coin/<id>. Bez prefixu coin/ není žádný coin vybrán. */
function readCoinId() {
  const raw = typeof window !== "undefined" ? window.location.hash || "" : "";
  const hash = raw.replace(/^#/, "");
  if (!hash.startsWith("coin/")) return null;
  return hash.slice("coin/".length) || null;
}

export default function CoinDetail() {
  /* Id načítáme z hash a sledujeme změnu, aby se detail přepnul i bez zásahu zvenčí. */
  const [coinId, setCoinId] = useState(readCoinId);

  useEffect(() => {
    const onHash = () => setCoinId(readCoinId());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const { markets, loading: marketsLoading } = useMarkets();
  /* Casove okno grafu v dnech - prepinani primo v hlavicce chart panelu. */
  const [days, setDays] = useState(7);
  const { chart, loading: chartLoading } = useChart(coinId, days);
  const { watchlist, alerts, toggleWatch, removeAlert } = useMarket();

  /* Ceny z grafu rozbalime na ploche pole, aby indikatory a trend dostaly
     cisla, nikoli paru [timestamp, price], kterou vraci fetchChart. */
  const prices = priceValues(chart && chart.prices);

  const seznam = Array.isArray(markets) ? markets : [];
  const coin = coinId ? seznam.find((m) => m && m.id === coinId) || null : null;
  const watched = Boolean(coinId) && watchlist.includes(coinId);
  const coinAlerts = Array.isArray(alerts)
    ? alerts.filter((a) => a && a.coinId === coinId)
    : [];

  const goMarkets = () => {
    window.location.hash = "#markets";
  };

  /* Bez coin id zobrazíme jen výzvu s odkazem zpět na trhy. */
  if (!coinId) {
    return (
      <EmptyState
        icon={Star}
        title="No coin selected."
        detail={<>Select a coin from <a href="#markets">Markets</a>.</>}
      />
    );
  }

  return (
    <div className="coin-detail">
      <CoinCard
        coin={coin}
        chart={chart}
        loading={marketsLoading || chartLoading}
        onBack={goMarkets}
      />

      <div className="coin-detail__controls">
        <button
          type="button"
          className="app-nav-btn"
          onClick={() => toggleWatch(coinId)}
          aria-pressed={watched}
          aria-label={watched ? "Remove from watchlist" : "Add to watchlist"}
        >
          <Star
            size={16}
            aria-hidden="true"
            fill={watched ? "currentColor" : "none"}
          />{" "}
          {watched ? "Watching" : "Add to watchlist"}
        </button>
      </div>

      <section className="coin-detail__chart" aria-label="Price history">
        <div className="coin-detail__chart-head">
          <h2 className="coin-detail__title">Price history</h2>
          <div className="coin-detail__ranges" role="group" aria-label="Chart range">
            {[1, 7, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                className={
                  "coin-detail__range" + (days === d ? " coin-detail__range--active" : "")
                }
                aria-pressed={days === d}
                onClick={() => setDays(d)}
              >
                {d === 1 ? "24H" : d + "D"}
              </button>
            ))}
          </div>
        </div>
        <div className="coin-detail__chart-stage">
          <PriceChart chart={chart} height={300} />
          <TrendLine prices={prices} height={300} />
        </div>
      </section>

      <div className="coin-detail__indicators">
        <IndicatorPanel prices={prices} />
      </div>

      <section className="coin-detail__alerts" aria-label="Price alerts">
        <h2 className="coin-detail__title">Price alerts</h2>
        <AlertForm markets={seznam} coinId={coinId} />
        {coinAlerts.length > 0 ? (
          <div className="coin-detail__alert-list">
            {coinAlerts.map((alert) => (
              <AlertRow key={alert.id} alert={alert} onRemove={removeAlert} />
            ))}
          </div>
        ) : (
          <p className="coin-detail__alerts-empty">No alerts for this coin yet.</p>
        )}
      </section>
    </div>
  );
}
