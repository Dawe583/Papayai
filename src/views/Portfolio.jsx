/* D89 - Obrazovka portfolia. Drzby ctene z localStorage, ceny z trhu.
   Vsechna data prochazeji cistou logikou z data/portfolio.js, view
   nic nepocita a nic nevymysli. UI anglicky, komentare cesky.
   Zadne zakazane pomlcky ani CJK. */
import { useState } from "react";
import {
  addHolding,
  portfolioStats,
  readHoldings,
  removeHolding,
  writeHoldings,
} from "../data/portfolio";
import { useMarkets } from "../data/marketHooks";
import PortfolioSummary from "../components/PortfolioSummary";
import AllocationChart from "../components/AllocationChart";
import PortfolioForm from "../components/PortfolioForm";
import PortfolioRow from "../components/PortfolioRow";

export default function Portfolio() {
  /* Lazy inicializace cte drzby z localStorage jen jednou pri mountu. */
  const [holdings, setHoldings] = useState(readHoldings);
  const { markets } = useMarkets();

  /* Souhrn i alokace vychazeji ze stejnych dat, zadny prepocet ve view. */
  const stats = portfolioStats(holdings, markets);
  const rows = stats && Array.isArray(stats.rows) ? stats.rows : [];

  /* Pridani: logika vrati novy seznam, ktery ulozime take do localStorage. */
  const onAdd = (drzba) => {
    const dalsi = addHolding(holdings, drzba);
    setHoldings(dalsi);
    writeHoldings(dalsi);
  };

  /* Odebrani: row.id sedi na id, ktere ocekava removeHolding. */
  const onRemove = (id) => {
    const dalsi = removeHolding(holdings, id);
    setHoldings(dalsi);
    writeHoldings(dalsi);
  };

  return (
    <div>
      <section className="app-section" aria-labelledby="portfolio-summary-title">
        <div className="app-section-head">
          <h2 id="portfolio-summary-title">Portfolio summary</h2>
          <p className="app-kpi-hint">Values follow live market prices.</p>
        </div>
        <PortfolioSummary stats={stats} />
      </section>

      <section className="app-section" aria-labelledby="portfolio-allocation-title">
        <div className="app-section-head">
          <h2 id="portfolio-allocation-title">Allocation</h2>
        </div>
        <div className="app-card">
          <AllocationChart rows={rows} />
        </div>
      </section>

      <section className="app-section" aria-labelledby="portfolio-add-title">
        <div className="app-section-head">
          <h2 id="portfolio-add-title">Add holding</h2>
        </div>
        <div className="app-card">
          <PortfolioForm markets={markets} onAdd={onAdd} />
        </div>
      </section>

      {/* Prazdny stav resi potomek (PortfolioSummary), seznam se zobrazi jen
          kdyz jsou nejake drzby. */}
      {rows.length > 0 ? (
        <section className="app-section" aria-labelledby="portfolio-holdings-title">
          <div className="app-section-head">
            <h2 id="portfolio-holdings-title">Holdings</h2>
            <span className="app-kpi-hint">{rows.length} recorded</span>
          </div>
          <div className="app-card">
            {rows.map((row) => (
              <PortfolioRow key={row.id} row={row} onRemove={onRemove} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
