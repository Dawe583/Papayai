/* D89 - obrazovka srovnani dvou coinu. Trhy bereme z useMarkets, historii
   z useChart. Vsechna data pochazi z hooku, nic se ve view nevymysli.
   Komponenty CompareChart, IndicatorPanel a VolatilityBadge dostavaji
   jen pole cen z chart.prices. UI anglicky, komentare cesky bez diakritiky.
   Vsechny znaky souboru jsou ASCII, zakazane pomlcky U+2010 az U+2015
   a U+2212 se sem nedostanou. */
import { useState } from "react";
import { useChart, useMarkets } from "../data/marketHooks";
import { priceValues } from "../data/priceArray";
import CompareChart from "../components/CompareChart";
import IndicatorPanel from "../components/IndicatorPanel";
import VolatilityBadge from "../components/VolatilityBadge";

/* Vse mimo pole je prazdny seznam, dal uz pracujeme jen s polem. */
function pole(markets) {
  return Array.isArray(markets) ? markets : [];
}

/* Ceny z chartu. Bez platneho grafu vratime prazdne pole. Pomoci priceValues
   rozbalime paru [timestamp, price] na ciste cislo, aby vsechny nizsi
   komponenty dostaly ploche pole cen. */
function prices(chart) {
  return priceValues(chart && chart.prices);
}

/* Symbol pro legendu. Z trhu, jinak pouzijeme rovnou id coinu. */
function symbol(markets, id) {
  const coin = markets.find((m) => m && m.id === id);
  if (coin && coin.symbol) return String(coin.symbol);
  return id;
}

/* Select jednoho coinu s popiskem a pristupnym spojenim label/input. */
function CoinSelect({ id, label, value, markets, onChange }) {
  return (
    <label className="compare-select" htmlFor={id}>
      <span>{label}</span>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        {pole(markets).map((m) => (
          <option key={m.id} value={m.id}>
            {m.name || m.id}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function Compare() {
  const { markets } = useMarkets();
  const [coinA, setCoinA] = useState("bitcoin");
  const [coinB, setCoinB] = useState("ethereum");

  const { chart: chartA } = useChart(coinA, 7);
  const { chart: chartB } = useChart(coinB, 7);

  const seznam = pole(markets);
  const pricesA = prices(chartA);
  const pricesB = prices(chartB);

  /* Chybejici cenove body aspon jedne rady znamenaji, ze graf nemuzeme
     vykreslit smysluplne - misto neho ukazeme jen stavovy text. */
  const missing = pricesA.length === 0 || pricesB.length === 0;

  /* Bez obou grafu neni co srovnavat, zadna data se nevymysleji. */
  if (!chartA || !chartB) {
    return (
      <section className="app-section compare-view" aria-labelledby="compare-view-title">
        <div className="app-section-head">
          <h2 id="compare-view-title">Compare coins</h2>
        </div>
        <p className="app-kpi-hint" role="status">
          Select coins with history.
        </p>
      </section>
    );
  }

  return (
    <section className="app-section compare-view" aria-labelledby="compare-view-title">
      <div className="app-section-head">
        <h2 id="compare-view-title">Compare coins</h2>
        <p className="app-kpi-hint">Compare two coins over the last 7 days.</p>
      </div>

      <div className="compare-controls">
        <CoinSelect
          id="compare-coin-a"
          label="Coin A"
          value={coinA}
          markets={seznam}
          onChange={setCoinA}
        />
        <CoinSelect
          id="compare-coin-b"
          label="Coin B"
          value={coinB}
          markets={seznam}
          onChange={setCoinB}
        />
      </div>

      {missing ? (
        <p className="app-kpi-hint" role="status">
          Coin history is loading or unavailable - try switching the selection.
        </p>
      ) : (
        <>
          <div className="compare-volatility">
            <VolatilityBadge prices={pricesA} />
            <VolatilityBadge prices={pricesB} />
          </div>

          <div className="compare-chart-wrap">
            <CompareChart
              pricesA={pricesA}
              pricesB={pricesB}
              symbolA={symbol(seznam, coinA)}
              symbolB={symbol(seznam, coinB)}
            />
          </div>

          <div className="compare-indicators">
            <IndicatorPanel prices={pricesA} />
          </div>
        </>
      )}
    </section>
  );
}
