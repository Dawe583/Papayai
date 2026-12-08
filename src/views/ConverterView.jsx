/* D88 - Obrazovka prevodniku. Trhy bere z useMarkets a predava je
   komponente Converter, ktera resi nacteni i prazdny stav. UI anglicky,
   komentare cesky. Zadne zakazane pomlcky ani CJK. */
import { useEffect, useState } from "react";
import { useMarkets } from "../data/marketHooks";
import { fetchFiatRates } from "../data/fiat";
import Converter from "../components/Converter";

export default function ConverterView() {
  const { markets } = useMarkets();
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
        if (alive && res && res.rates && Number.isFinite(res.rates.CZK)) {
          setUsdToCzk(res.rates.CZK);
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
        <div className="app-kpi-hint" role="alert" style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
          <span>CZK rate unavailable.</span>
          <button type="button" className="app-nav-btn" onClick={() => setRateAttempt((n) => n + 1)}>
            Retry
          </button>
        </div>
      ) : null}
      <Converter markets={markets} usdToCzk={usdToCzk} />
    </section>
  );
}
