/* D88 - WatchlistView: obrazovka s watchlistem a cenovymi alerty.
   Data ctena vyhradne z hooku a store, zadne vymyslene hodnoty.
   UI anglicky, komentare cesky. Zadne zakazane pomlcky ani CJK. */
import { useEffect } from "react";
import { Bell, Bookmark } from "lucide-react";
import { useMarkets } from "../data/marketHooks";
import { useMarket } from "../data/marketStore";
import { checkAlerts, summarizeAlerts } from "../data/alerts";
import Watchlist from "../components/Watchlist";
import AlertRow from "../components/AlertRow";
import EmptyState from "../components/EmptyState";
import ErrorState from "../components/ErrorState";

/* Pole z hooku muze chybet nebo mit jiny typ, vzdy vratime pole. */
function seznam(arr) {
  return Array.isArray(arr) ? arr : [];
}

export default function WatchlistView() {
  const { markets, loading, error, refresh } = useMarkets();
  const { watchlist, alerts, removeAlert, syncAlerts } = useMarket();

  const rady = seznam(markets);
  const seznamWatchlistu = seznam(watchlist);
  const vsechnyAlerty = seznam(alerts);
  const errorMessage =
    typeof error === "string"
      ? error
      : (error && error.message) || "Unable to load market data.";

  /* Navigace z prazdneho stavu na trzni prehled. */
  const goMarkets = () => {
    window.location.hash = "#markets";
  };

  /* Mapa cen { coinId: current_price } z aktualnich trhu. Zaznam bez id
     se do mapy nedostane, checkAlerts jej nikdy nevyhodnoti. */
  const prices = {};
  for (const m of rady) {
    if (m && m.id !== undefined && m.id !== null) {
      prices[m.id] = m.current_price;
    }
  }

  /* D88 - uloz spustene alerty do store, aby souhrn a clearTriggered
     pracovaly se skutecnym stavem, ne jen s docasnou mapou. */
  useEffect(() => {
    if (rady.length) syncAlerts(prices);
    /* Sync jen pri novych datech z API - prices je odvozeny z markets. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markets, syncAlerts]);

  const { triggered } = checkAlerts(vsechnyAlerty, prices);
  const prehled = summarizeAlerts(vsechnyAlerty);

  /* Klik na polozku watchlistu otevre detail prislusne mince pres hash. */
  const onSelect = (m) => {
    if (m && m.id !== undefined && m.id !== null) {
      window.location.hash = "#coin/" + m.id;
    }
  };

  return (
    <div>
      <section className="app-section" aria-labelledby="watchlist-title">
        <div className="app-section-head">
          <h2 id="watchlist-title">Watchlist</h2>
        </div>
        {seznamWatchlistu.length === 0 ? (
          <EmptyState
            icon={Bookmark}
            title="Your watchlist is empty."
            detail="Add a coin from Markets to track it here."
            action={{ label: "Browse markets", onClick: goMarkets }}
          />
        ) : !markets && error && !loading ? (
          <ErrorState
            title="Market data unavailable"
            message={errorMessage}
            onRetry={refresh}
          />
        ) : !markets && loading ? (
          <div className="app-empty" role="status">
            <p className="app-empty-detail">Loading watchlist prices...</p>
          </div>
        ) : (
          <>
            {error && markets ? (
              <p className="app-kpi-hint" role="status">
                Live data unavailable - showing cached values.
              </p>
            ) : null}
            <Watchlist markets={rady} onSelect={onSelect} />
          </>
        )}
      </section>

      {triggered.length > 0 ? (
        <section className="app-section" aria-labelledby="watchlist-triggered-title">
          <div className="app-section-head">
            <h2 id="watchlist-triggered-title">
              <Bell size={20} aria-hidden="true" /> Triggered alerts
            </h2>
          </div>
          <div className="coin-detail__alert-list">
            {triggered.map((alert) => (
              <AlertRow key={alert.id} alert={alert} onRemove={removeAlert} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="app-section" aria-labelledby="watchlist-all-alerts-title">
        <div className="app-section-head">
          <h2 id="watchlist-all-alerts-title">All alerts</h2>
          <span className="app-kpi-hint" style={{ fontVariantNumeric: "tabular-nums" }}>
            {prehled.active} active, {prehled.triggered} triggered
          </span>
        </div>
        {vsechnyAlerty.length > 0 ? (
          <div className="coin-detail__alert-list">
            {vsechnyAlerty.map((alert) => (
              <AlertRow key={alert.id} alert={alert} onRemove={removeAlert} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Bell}
            title="No price alerts configured."
            detail="Set an alert on a coin detail page to watch its price."
            action={{ label: "Browse markets", onClick: goMarkets }}
          />
        )}
      </section>
    </div>
  );
}
