/* D89 - vysledky trzneho filtru. Vykresli jen predane props a vysledek
   screenMarkets, zadna vymyslena data ani vedlejsi ucinky. UI anglicky,
   komentare cesky bez diakritiky. Zakazane pomlcky a CJK se sem nedostanou. */
import { useState } from "react";
import { sortMarkets } from "../data/rank.js";
import { screenMarkets } from "../data/screener.js";
import MarketTable from "./MarketTable.jsx";

export default function ScreenerResults({ markets, filters, onSelect, loading }) {
  /* Razeni ma stejny mechanismus jako Markets: stejny klic prepne smer,
     novy klic zacne descentne. */
  const [sortKey, setSortKey] = useState("market_cap");
  const [sortDir, setSortDir] = useState("desc");

  function razeni(key) {
    if (key === sortKey) {
      setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  }

  const seznam = Array.isArray(markets) ? markets : [];
  /* Prvni nacteni: data jeste neprisla, takze skeleton. Prazdny vysledek
     hlasime az z existujiciho pole, jinak by reload ukazal falesne
     "0 of 0 coins match". */
  const prvniNacteni = Boolean(loading) && !Array.isArray(markets);
  const vysledky = sortMarkets(screenMarkets(markets, filters), sortKey, sortDir);

  return (
    <div className="screener-results">
      {prvniNacteni ? (
        <p className="screener-results__count" role="status">
          Loading market data
        </p>
      ) : (
        <p className="screener-results__count">
          {vysledky.length} of {seznam.length} coins match
        </p>
      )}
      {prvniNacteni || vysledky.length > 0 ? (
        <MarketTable
          markets={vysledky}
          sortKey={sortKey}
          sortDir={sortDir}
          onSort={razeni}
          onSelect={onSelect}
          loading={prvniNacteni}
        />
      ) : (
        <p className="market-table__empty" role="status">
          No coins match these filters.
        </p>
      )}
    </div>
  );
}
