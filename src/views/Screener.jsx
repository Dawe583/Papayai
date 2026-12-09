/* D89 - Screener view: formular filtru a vysledky nad trhy z hooku.
   Filtry drzi lokalni stav, data ctena vyhradne z useMarkets.
   UI anglicky, komentare cesky bez diakritiky. Zakazane pomlcky ani CJK
   se do souboru nedostanou, vsechny znaky jsou ASCII. */
import { useState } from "react";
import { SCREENER_DEFAULTS } from "../data/screener.js";
import { useMarkets } from "../data/marketHooks.js";
import ScreenerForm from "../components/ScreenerForm.jsx";
import ScreenerResults from "../components/ScreenerResults.jsx";
import ErrorState from "../components/ErrorState.jsx";

export default function Screener() {
  const { markets, loading, error, refresh } = useMarkets();
  const errorMessage =
    typeof error === "string"
      ? error
      : (error && error.message) || "Unable to load market data.";
  /* Pocatecni filtry jsou kopii vychozich hodnot, aby se nemenil sdileny objekt. */
  const [filters, setFilters] = useState(() => ({ ...SCREENER_DEFAULTS }));

  /* Vyber radku nese id, otevreme detail pres existujici hash #coin/<id>. */
  const onSelect = (id) => {
    if (id !== undefined && id !== null) {
      window.location.hash = "#coin/" + id;
    }
  };

  return (
    <div className="screener-view">
      <section className="app-section" aria-labelledby="screener-title">
        <div className="app-section-head">
          <h2 id="screener-title">Market screener</h2>
        </div>
        <div className="app-card">
          <ScreenerForm filters={filters} onChange={setFilters} />
        </div>
      </section>

      <section className="app-section" aria-labelledby="screener-results-title">
        <div className="app-section-head">
          <h2 id="screener-results-title">Results</h2>
        </div>
        {!markets && error && !loading ? (
          <ErrorState
            title="Market data unavailable"
            message={errorMessage}
            onRetry={refresh}
          />
        ) : (
          <>
            {error && markets ? (
              <p className="app-kpi-hint" role="status">
                Live data unavailable - showing cached values.
              </p>
            ) : null}
            <ScreenerResults
              markets={markets}
              filters={filters}
              onSelect={onSelect}
              loading={loading}
            />
          </>
        )}
      </section>
    </div>
  );
}
