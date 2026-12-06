/* D87 - krypto radek. Vykresli jen predane props, zadna vymyslena data.
   UI anglicky, komentare cesky. Zadne zakazane pomlcky ani CJK. */
import { ArrowDown, ArrowUp } from "lucide-react";
import { money } from "../data/crypto";
import Skeleton from "./Skeleton";

/* Sipka a cislo nesou vyznam, barva je jen doplnek (token design systemu). */
function Zmena({ value }) {
  if (value == null) {
    return <span className="crypto-card__change">Not recorded</span>;
  }
  const cislo = Number(value);
  if (!Number.isFinite(cislo)) {
    return <span className="crypto-card__change">Not recorded</span>;
  }
  const roste = cislo >= 0;
  const Icon = roste ? ArrowUp : ArrowDown;
  const mod = roste ? "crypto-card__change--up" : "crypto-card__change--down";
  const text = (roste ? "+" : "") + cislo.toFixed(2) + "%";
  return (
    <span className={"crypto-card__change " + mod}>
      <Icon className="crypto-card__arrow" size={14} aria-hidden="true" /> 24h {text}
    </span>
  );
}

/* Kostra pro stav nacteni. Tri polozky odpovidaji budoucim mincum. */
function Kostra() {
  return (
    <div className="crypto-card" aria-busy="true" aria-label="Loading rates">
      {[0, 1, 2].map((i) => (
        <div className="crypto-card__item" key={i}>
          <Skeleton width={40} height={11} />
          <Skeleton width={80} height={20} />
          <Skeleton width={70} height={12} />
        </div>
      ))}
    </div>
  );
}

export default function CryptoRow({ coins, loading, error, onRetry }) {
  if (loading) return <Kostra />;

  if (error) {
    return (
      <div className="crypto-card" role="alert">
        <div className="crypto-card__item" style={{ gridColumn: "1 / -1" }}>
          <span className="crypto-card__change">Rates unavailable</span>
          <button type="button" className="app-nav-btn" onClick={onRetry}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  const seznam = Array.isArray(coins) ? coins : [];

  return (
    <div className="crypto-card" role="group" aria-label="Cryptocurrency rates">
      {seznam.map((coin, i) => (
        <div className="crypto-card__item" key={(coin && coin.symbol) || i}>
          <span className="crypto-card__symbol">{coin && coin.symbol}</span>
          <strong className="crypto-card__price money-value">{money(coin && coin.czk, "CZK")}</strong>
          <span className="crypto-card__price money-value">{money(coin && coin.usd, "USD")}</span>
          <Zmena value={coin && coin.change} />
        </div>
      ))}
    </div>
  );
}
