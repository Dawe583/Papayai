/* D89 - seznam prave trendujicich minci. Vykresli jen predane polozky,
   zadne vymyslene hodnoty. UI anglicky, komentare cesky bez diakritiky.
   Zakazane pomlcky ani CJK se do souboru nedostanou. */
import { Flame } from "lucide-react";
import EmptyState from "./EmptyState";


/* Jeden radek trending mince. Poradi, symbol, nazev, skore a pripadny
   obrazek. Klik odesle celou polozku, pokud je onSelect predan. */
function Radek({ item, onSelect }) {
  const rank = item && (item.market_cap_rank ?? item.rank);
  const symbol = item && item.symbol;
  const name = item && item.name;
  const score = item && item.score;
  /* CoinGecko score je zero-based, pro uzivatele zobrazujeme 1-based. */
  const trendingRank =
    score != null && Number.isFinite(Number(score)) ? Number(score) + 1 : null;
  const thumb = item && item.thumb;

  return (
    <button
      type="button"
      className="app-nav-btn"
      onClick={() => (onSelect ? onSelect(item) : undefined)}
    >
      <span className="trending-list__rank">{rank != null ? "#" + rank : ""}</span>
      {thumb ? (
        <img
          className="trending-list__thumb"
          src={thumb}
          alt=""
          width={22}
          height={22}
          loading="lazy"
        />
      ) : null}
      <span className="crypto-card__symbol">{symbol}</span>
      <span className="crypto-card__name">{name}</span>
      {trendingRank != null ? (
        <span className="trending-list__score" title="Position in the trending ranking">
          trending #{trendingRank}
        </span>
      ) : null}
    </button>
  );
}

export default function TrendingList({ items, loading, onSelect }) {
  /* Nacitani je samostatny stav, zadne casticove ci falesne radky. */
  if (loading) {
    return (
      <EmptyState title="Loading trending coins..." />
    );
  }

  /* Vstup muze byt cokoliv, bezpecne prepadne na prazdne pole. */
  const seznam = Array.isArray(items) ? items : [];

  if (seznam.length === 0) {
    return (
      <EmptyState
        icon={Flame}
        title="No trending coins."
        detail="Trending coins will appear here once market data loads."
      />
    );
  }

  return (
    <div className="crypto-card" role="group" aria-label="Trending coins">
      {seznam.map((item, i) => (
        <div className="crypto-card__item" key={(item && item.id) || i}>
          <Radek item={item} onSelect={onSelect} />
        </div>
      ))}
    </div>
  );
}
