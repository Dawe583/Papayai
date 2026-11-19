/* D88 - Obrazovka prevodniku. Trhy bere z useMarkets a predava je
   komponente Converter, ktera resi nacteni i prazdny stav. UI anglicky,
   komentare cesky. Zadne zakazane pomlcky ani CJK. */
import { useMarkets } from "../data/marketHooks";
import Converter from "../components/Converter";

export default function ConverterView() {
  const { markets } = useMarkets();

  return (
    <section className="app-section" aria-labelledby="converter-view-title">
      <div className="app-section-head">
        <h2 id="converter-view-title">Currency converter</h2>
        <p className="app-kpi-hint">Rates update every 60 seconds from CoinGecko.</p>
      </div>
      <Converter markets={markets} />
    </section>
  );
}
