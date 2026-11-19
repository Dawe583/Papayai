/* D89 - vysledky trzneho filtru. Vykresli jen predane props a vysledek
   screenMarkets, zadna vymyslena data ani vedlejsi ucinky. UI anglicky,
   komentare cesky bez diakritiky. Zakazane pomlcky a CJK se sem nedostanou. */
import { screenMarkets } from "../data/screener.js";
import MarketTable from "./MarketTable.jsx";

/* Noop pro razeni. ScreenerResults samo razeni neobsluhuje. */
function noop() {}

export default function ScreenerResults({ markets, filters, onSelect }) {
  const seznam = Array.isArray(markets) ? markets : [];
  const vysledky = screenMarkets(markets, filters);

  return (
    <div className="screener-results">
      <p className="screener-results__count">
        {vysledky.length} of {seznam.length} coins match
      </p>
      {vysledky.length === 0 ? (
        <p className="market-table__empty" role="status">
          No coins match these filters.
        </p>
      ) : (
        <MarketTable
          markets={vysledky}
          sortKey="market_cap"
          onSort={noop}
          onSelect={onSelect}
        />
      )}
    </div>
  );
}
