/* D88 - Obrazovka prevodniku. Trhy bere z useMarkets a predava je
   komponente Converter, ktera resi nacteni i prazdny stav. UI anglicky,
   komentare cesky. Zadne zakazane pomlcky ani CJK. */
import { useEffect, useState } from "react";
import { useMarkets } from "../data/marketHooks";
import { fetchFiatRates } from "../data/fiat";
import Converter from "../components/Converter";
import Button from "../components/ui/Button";
import ErrorState from "../components/ErrorState";

export default function ConverterView() {
  const { markets, loading, error: marketsError, refresh: refreshMarkets } = useMarkets();
  const marketsErrorMessage =
    typeof marketsError === "string"
      ? marketsError
      : (marketsError && marketsError.message) || "Unable to load market data.";
  /* Kurz USD->CZK pres stavajici frankfurter mechanismus appky. Bez nej
     CZK v nabidce chybi, konvertor zustane ciste USD/CZK-first aplikace. */
  const [usdToCzk, setUsdToCzk] = useState(null);
  /* Selhani nacteni kurzu neni tiche - uzivatel vidi kratkou poznamku a
     muze fetch zkusit znovu bez obnoveni cele stranky. */
  const [rateError, setRateError] = useState(false);
  const [rateAttempt, setRateAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setRateError(false);
    fetchFiatRates()
      .then((res) => {
        if (!alive) return;
        const czk = res && res.rates ? Number(res.rates.CZK) : NaN;
        if (Number.isFinite(czk) && czk > 0) {
          setUsdToCzk(czk);
        } else {
          setRateError(true);
        }
      })
      .catch(() => {
        if (alive) setRateError(true);
      });
    return () => {
      alive = false;
    };
  }, [rateAttempt]);

  return (
    <section className="app-section" aria-labelledby="converter-view-title">
      <div className="app-section-head">
        <h2 id="converter-view-title">Currency converter</h2>
        <p className="app-kpi-hint">Rates update every 60 seconds from CoinGecko.</p>
      </div>
      {rateError ? (
        <div
          className="app-kpi-hint"
          role="alert"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "var(--s1)",
            flexWrap: "wrap",
            marginBottom: "var(--s2)",
          }}
        >
          <span>CZK rate unavailable.</span>
          <Button
            variant="outlined"
            style={{ minHeight: "var(--touch)" }}
            onClick={() => setRateAttempt((n) => n + 1)}
          >
            Retry
          </Button>
        </div>
      ) : null}
      {!markets && marketsError && !loading ? (
        <ErrorState
          title="Market data unavailable"
          message={marketsErrorMessage}
          onRetry={refreshMarkets}
        />
      ) : !markets && loading ? (
        <div className="app-empty" role="status">
          <p className="app-empty-detail">Loading market rates...</p>
        </div>
      ) : (
        <>
          {marketsError && markets ? (
            <p className="app-kpi-hint" role="status">
              Live data unavailable - showing cached values.
            </p>
          ) : null}
          <Converter markets={markets} usdToCzk={usdToCzk} />
        </>
      )}
    </section>
  );
}
