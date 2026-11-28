/* D89 - seznam prave trendujicich minci. Vykresli jen predane polozky,
   zadne vymyslene hodnoty. UI anglicky, komentare cesky bez diakritiky.
   Zakazane pomlcky ani CJK se do souboru nedostanou. */

/* Jeden radek trending mince. Poradi, symbol, nazev, skore a pripadny
   obrazek. Klik odesle celou polozku, pokud je onSelect predan. */
function Radek({ item, onSelect }) {
  const rank = item && (item.market_cap_rank ?? item.rank);
  const symbol = item && item.symbol;
  const name = item && item.name;
  const score = item && item.score;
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
      <span className="trending-list__score" title="Position in the trending ranking">
          trending #{score}
        </span>
    </button>
  );
}

export default function TrendingList({ items, loading, onSelect }) {
  /* Nacitani je samostatny stav, zadne casticove ci falesne radky. */
  if (loading) {
    return (
      <div className="app-empty" role="status" aria-label="Loading trending coins">
        <p className="app-empty-detail">Loading trending coins...</p>
      </div>
    );
  }

  /* Vstup muze byt cokoliv, bezpecne prepadne na prazdne pole. */
  const seznam = Array.isArray(items) ? items : [];

  if (seznam.length === 0) {
    return (
      <div className="app-empty" role="status">
        <p className="app-empty-detail">No trending coins.</p>
      </div>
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
