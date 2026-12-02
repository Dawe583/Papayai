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

  useEffect(() => {
    let alive = true;
    fetchFiatRates()
      .then((res) => {
        if (alive && res && res.rates && Number.isFinite(res.rates.CZK)) {
          setUsdToCzk(res.rates.CZK);
        }
      })
      .catch(() => {
        /* Kurz je optional - bez site konvertor nabidne jen USD a mince. */
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <section className="app-section" aria-labelledby="converter-view-title">
      <div className="app-section-head">
        <h2 id="converter-view-title">Currency converter</h2>
        <p className="app-kpi-hint">Rates update every 60 seconds from CoinGecko.</p>
      </div>
      <Converter markets={markets} usdToCzk={usdToCzk} />
    </section>
  );
}
