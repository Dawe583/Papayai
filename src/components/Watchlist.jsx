/* D88 - watchlist. Filtruje predane trhy podle id ulozenych v market store.
   Vykresli jen data z props, zadne vymyslene hodnoty.
   UI anglicky, komentare cesky. Zadne zakazane pomlcky ani CJK. */
import { ArrowDown, ArrowUp, Bookmark, X } from "lucide-react";
import { useMarket } from "../data/marketStore";
import { formatPercent, formatPrice } from "../data/format";
import EmptyState from "./EmptyState";

/* Sipka a text zmeny za 24h. Pri chybejici nebo neplatne hodnote
   zustava jen text z formatovaciho helperu bez sipky. */
function Zmena({ value }) {
  const cislo = Number(value);
  if (value == null || !Number.isFinite(cislo)) {
    return <span className="crypto-card__change">24h {formatPercent(value)}</span>;
  }
  const roste = cislo >= 0;
  const Icon = roste ? ArrowUp : ArrowDown;
  const mod = roste ? "crypto-card__change--up" : "crypto-card__change--down";
  return (
    <span className={"crypto-card__change " + mod}>
      <Icon className="crypto-card__arrow" size={14} aria-hidden="true" /> 24h {formatPercent(cislo)}
    </span>
  );
}

export default function Watchlist({ markets, onSelect }) {
  const { watchlist, toggleWatch } = useMarket();

  /* Vstup muze byt cokoliv, bezpecne prepadne na prazdne pole. */
  const seznam = Array.isArray(markets) ? markets : [];
  const watched = seznam.filter((m) => watchlist.includes(m && m.id));

  if (watched.length === 0) {
    return (
      <EmptyState
        icon={Bookmark}
        title="Your watchlist is empty."
        detail="Add a coin from Markets to track it here."
      />
    );
  }

  return (
    <div className="crypto-card" aria-label="Watchlist">
      {watched.map((m) => (
        <div className="crypto-card__item watchlist-row" key={m.id}>
          <button
            type="button"
            className="app-nav-btn watchlist-row__main"
            onClick={() => (onSelect ? onSelect(m) : undefined)}
          >
            {m.image ? (
              <img className="crypto-card__coin-icon" src={m.image} alt="" width="18" height="18" loading="lazy" />
            ) : null}
            <span className="crypto-card__symbol">{m.symbol}</span>
            <span className="crypto-card__name">{m.name}</span>
            <strong className="crypto-card__price">{formatPrice(m.current_price)}</strong>
            <Zmena value={m.price_change_percentage_24h} />
          </button>
          <button
            type="button"
            className="app-nav-btn watchlist-row__remove"
            onClick={() => toggleWatch(m.id)}
            aria-label={"Remove " + (m.symbol || "coin") + " from watchlist"}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
