/* D88 - vyhledavani trhu podle id, symbolu nebo nazvu.
   UI anglicky, komentare cesky bez diakritiky, zadne zakazane pomlcky ani CJK.
   Vysledky se odvozuji vyhradne z predanych trhu, maximum deset radku. */
import { useMemo } from "react";
import { X } from "lucide-react";
import { formatPrice } from "../data/format";

/* Horni hranice poctu radku v rozbalenem seznamu. */
const LIMIT = 10;

export default function MarketSearch({ markets, query, onChange, onSelect }) {
  /* Vstup muze byt cokoliv, bezpecne prepadne na prazdne pole. */
  const seznam = Array.isArray(markets) ? markets : [];
  const text = typeof query === "string" ? query.trim().toLowerCase() : "";

  /* Porovname id, symbol i nazev, bez ohledu na velikost pismen. */
  const vysledky = useMemo(() => {
    if (!text) return [];
    return seznam
      .filter((m) => {
        if (!m) return false;
        return [m.id, m.symbol, m.name].some(
          (hodnota) =>
            hodnota != null && String(hodnota).toLowerCase().includes(text)
        );
      })
      .slice(0, LIMIT);
  }, [seznam, text]);

  return (
    <div className="market-search">
      <label className="market-search__label" htmlFor="market-search-input">
        Search markets
      </label>
      <input
        id="market-search-input"
        className="market-search__input"
        type="search"
        placeholder="Search by name or symbol"
        value={typeof query === "string" ? query : ""}
        onChange={(e) => (onChange ? onChange(e.target.value) : undefined)}
        autoComplete="off"
      />
      {text ? (
        <button
          type="button"
          className="app-nav-btn market-search__clear"
          aria-label="Clear search"
          onClick={() => (onChange ? onChange("") : undefined)}
        >
          <X size={14} aria-hidden="true" />
        </button>
      ) : null}

      {text ? (
        <div className="crypto-card market-search__results" role="listbox" aria-label="Market results">
          {vysledky.length === 0 ? (
            <p className="app-empty-detail" role="status">No markets found.</p>
          ) : (
            vysledky.map((m) => (
              <button
                type="button"
                role="option"
                aria-selected="false"
                className="app-nav-btn crypto-card__item"
                key={m.id}
                onClick={() => (onSelect ? onSelect(m) : undefined)}
              >
                {m.image ? (
                  <img className="crypto-card__coin-icon" src={m.image} alt="" width="18" height="18" loading="lazy" />
                ) : null}
                <span className="crypto-card__symbol">{m.symbol}</span>
                <span className="crypto-card__name">{m.name}</span>
                <strong className="crypto-card__price">{formatPrice(m.current_price)}</strong>
              </button>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
