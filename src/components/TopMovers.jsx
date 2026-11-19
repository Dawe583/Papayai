/* D88 - prehled nejvetsich rustu a poklesu za 24h. Vsechny hodnoty pochazi
   z predaneho props, zadne vymyslene udaje. UI anglicky, komentare cesky bez
   diakritiky. Zakazane pomlcky ani CJK se do souboru nedostanou. */
import { topMovers } from "../data/rank";
import { formatPercent, formatPrice } from "../data/format";

/* Sipky pres unicode escape, zdrojovy soubor zustava cisty ASCII. */
const SIPKA_NAHORU = "\u2191";
const SIPKA_DOLU = "\u2193";

/* Jeden radek se symbolem, cenou a zmenou za 24h. Klik odesle id coinu. */
function Radek({ market, onSelect }) {
  const id = market && market.id;
  const zmena = market && market.price_change_percentage_24h;
  const cislo = Number(zmena);
  const roste = Number.isFinite(cislo) && cislo >= 0;
  const sipka = roste ? SIPKA_NAHORU : SIPKA_DOLU;
  const mod = roste ? "crypto-card__change--up" : "crypto-card__change--down";

  return (
    <button
      type="button"
      className="app-nav-btn"
      onClick={() => (onSelect ? onSelect(id) : undefined)}
    >
      <span className="crypto-card__symbol">{market && market.symbol}</span>
      <strong className="crypto-card__price">
        {formatPrice(market && market.current_price)}
      </strong>
      <span className={"crypto-card__change " + mod}>
        <span className="crypto-card__arrow" aria-hidden="true">
          {sipka}
        </span>{" "}
        24h {formatPercent(zmena)}
      </span>
    </button>
  );
}

/* Sloupec s nadpisem a az peti radky. */
function Sloupec({ title, data, onSelect }) {
  return (
    <div className="crypto-card__item">
      <h3 className="crypto-card__symbol">{title}</h3>
      {data.map((market) => (
        <Radek key={market && market.id} market={market} onSelect={onSelect} />
      ))}
    </div>
  );
}

export default function TopMovers({ markets, onSelect }) {
  /* Vstup muze byt cokoliv, bezpecne prepadne na prazdne pole. */
  const seznam = Array.isArray(markets) ? markets : [];
  const { gainers, losers } = topMovers(seznam);

  if (gainers.length === 0 && losers.length === 0) {
    return (
      <div className="app-empty" role="status">
        <p className="app-empty-detail">No movers yet.</p>
      </div>
    );
  }

  return (
    <div
      className="crypto-card"
      aria-label="Top movers"
      style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}
    >
      <Sloupec title="Gainers" data={gainers} onSelect={onSelect} />
      <Sloupec title="Losers" data={losers} onSelect={onSelect} />
    </div>
  );
}
