/* D89 - radek portfolia. Vykresli jen predane props, zadna vymyslena data.
   UI anglicky, komentare cesky. Zadne zakazane pomlcky ani CJK. */
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { formatPercent, formatPrice } from "../data/format";

/* Mnozstvi je pocet minci, ne cena. Pri chybejici nebo neplatne
   hodnote zustava "Not recorded". */
function amountLabel(value) {
  if (value == null) return "Not recorded";
  const cislo = Number(value);
  if (!Number.isFinite(cislo)) return "Not recorded";
  return String(cislo);
}

/* Zhodnoceni nesou sipka, text z formatovaciho helperu a barva jako
   doplnek (token design systemu). Bez platne hodnoty se sipka skryje. */
function PnL({ value }) {
  const cislo = Number(value);
  if (value == null || !Number.isFinite(cislo)) {
    return <span className="crypto-card__change">{formatPercent(value)}</span>;
  }
  const roste = cislo >= 0;
  const Icon = roste ? ArrowUp : ArrowDown;
  const mod = roste ? "crypto-card__change--up" : "crypto-card__change--down";
  return (
    <span className={"crypto-card__change " + mod}>
      <Icon className="crypto-card__arrow" size={14} aria-hidden="true" /> {formatPercent(cislo)}
    </span>
  );
}

/* Jeden radek drzby: symbol, mnozstvi, nakupni cena, aktualni hodnota,
   zhodnoceni a tlacitko odebrani. onRemove dostane row.id, aby sedel
   na removeHolding(id) z portfolio logiky. */
export default function PortfolioRow({ row, onRemove }) {
  const data = row || {};

  return (
    <div className="crypto-card__item portfolio-holding-row">
      <span className="crypto-card__symbol portfolio-holding-row__symbol">{data.symbol}</span>
      <span className="portfolio-holding-row__cell">
        <span className="portfolio-holding-row__label">Amount</span>
        <span className="crypto-card__price">{amountLabel(data.amount)}</span>
      </span>
      <span className="portfolio-holding-row__cell">
        <span className="portfolio-holding-row__label">Buy price</span>
        <span className="crypto-card__price">{formatPrice(data.priceBuy)}</span>
      </span>
      <span className="portfolio-holding-row__cell">
        <span className="portfolio-holding-row__label">Value</span>
        <strong className="crypto-card__price">{formatPrice(data.value)}</strong>
      </span>
      <span className="portfolio-holding-row__cell">
        <span className="portfolio-holding-row__label">P&amp;L</span>
        <PnL value={data.pnlPct} />
      </span>
      <button
        type="button"
        className="alert-row__remove"
        onClick={() => (onRemove ? onRemove(data.id) : undefined)}
        aria-label={"Remove " + (data.symbol || "holding") + " from portfolio"}
      >
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
