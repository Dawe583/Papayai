/* D88 - tabulka trznich dat. Vykresli jen predane props, zadna vymyslena data.
   UI anglicky, komentare cesky bez diakritiky. Zadne zakazane pomlcky ani CJK.
   Barvy a rozvrzeni resi market.css pres tridy, zadne inline barvy. */
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import {
  formatMarketCap,
  formatPercent,
  formatPrice,
  formatVolume,
} from "../data/format.js";
import { rankLabel } from "../data/rank.js";
import CoinSparkline from "./CoinSparkline";
import Skeleton from "./Skeleton";

/* Popisy sloupcu. Klic urcuje razeni, klic null znamena sloupec bez razeni. */
const SLOUPCE = [
  { key: "market_cap_rank", label: "#", typ: "rank" },
  { key: null, label: "Coin", typ: "coin" },
  { key: "current_price", label: "Price", typ: "num" },
  { key: "price_change_percentage_24h", label: "24h%", typ: "num" },
  { key: "price_change_percentage_7d_in_currency", label: "7d%", typ: "num" },
  { key: "market_cap", label: "Market Cap", typ: "num" },
  { key: "total_volume", label: "Volume", typ: "num" },
  { key: null, label: "7d chart", typ: "chart" },
];

/* Pocet kostrovych radku pri nacitani. */
const POCET_KOSTRA = 8;

/* Sipka a cislo nesou vyznam, barva je jen doplnek pres tridu z tokenu. */
function Zmena({ value }) {
  if (value == null) {
    return <span className="market-table__change">Not recorded</span>;
  }
  const cislo = Number(value);
  if (!Number.isFinite(cislo)) {
    return <span className="market-table__change">Not recorded</span>;
  }
  const roste = cislo >= 0;
  const mod = roste ? "market-table__change--up" : "market-table__change--down";
  const Icon = roste ? ArrowUp : ArrowDown;
  return (
    <span className={"market-table__change " + mod}>
      <Icon className="market-table__arrow" size={14} aria-hidden="true" />
      {formatPercent(value)}
    </span>
  );
}

/* Hlavicka sloupce. Sloupce s klicem maji tlacitko pro razeni. */
function Hlavicka({ sloupec, sortKey, sortDir, onSort }) {
  const { key, label, typ } = sloupec;
  const trida = [
    "market-table__head-cell",
    typ === "num" ? "market-table__head-cell--num" : "",
    typ === "chart" ? "market-table__head-cell--chart" : "",
  ]
    .filter(Boolean)
    .join(" ");

  if (!key) {
    return (
      <th className={trida} scope="col">
        <span className="market-table__head-label">{label}</span>
      </th>
    );
  }

  const aktivni = sortKey === key;
  const ariaSort = aktivni ? (sortDir === "asc" ? "ascending" : "descending") : "none";
  const Icon = aktivni ? (sortDir === "asc" ? ArrowUp : ArrowDown) : ChevronsUpDown;
  return (
    <th className={trida} scope="col" aria-sort={ariaSort}>
      <button
        type="button"
        className={"market-table__sort" + (aktivni ? " market-table__sort--active" : "")}
        onClick={() => {
          if (typeof onSort === "function") onSort(key);
        }}
      >
        <span className="market-table__sort-label">{label}</span>
        <Icon className="market-table__sort-icon" size={13} aria-hidden="true" />
      </button>
    </th>
  );
}

/* Kostra mista misto radku, dokud nejsou data. Zadne vymyslene hodnoty. */
function Kostra() {
  return (
    <tbody className="market-table__body" aria-busy="true" aria-label="Loading market data">
      {Array.from({ length: POCET_KOSTRA }, (_, i) => (
        <tr className="market-table__row market-table__row--skeleton" key={i}>
          {SLOUPCE.map((sloupec, j) => (
            <td className="market-table__cell" key={j}>
              <Skeleton
                width={sloupec.typ === "chart" ? 90 : 60}
                height={sloupec.typ === "coin" ? 20 : 12}
              />
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  );
}

/* Klavesova obsluha radku, Enter a mezera spousti vyber stejne jako klik. */
function klavesa(e, id, onSelect) {
  if (e.key !== "Enter" && e.key !== " " && e.key !== "Spacebar") return;
  e.preventDefault();
  if (typeof onSelect === "function") onSelect(id);
}

export default function MarketTable({
  markets,
  sortKey = "market_cap",
  sortDir = "desc",
  onSort,
  onSelect,
  loading,
}) {
  const seznam = Array.isArray(markets) ? markets : [];

  return (
    <div className="market-table" aria-label="Cryptocurrency markets">
      <table className="market-table__table">
        <thead className="market-table__head">
          <tr>
            {SLOUPCE.map((sloupec) => (
              <Hlavicka
                key={sloupec.key || sloupec.typ}
                sloupec={sloupec}
                sortKey={sortKey}
                sortDir={sortDir}
                onSort={onSort}
              />
            ))}
          </tr>
        </thead>
        {loading ? (
          <Kostra />
        ) : (
          <tbody className="market-table__body">
            {seznam.length === 0 ? (
              <tr>
                <td className="market-table__empty" colSpan={SLOUPCE.length}>
                  No market data.
                </td>
              </tr>
            ) : (
              seznam.map((market, index) => {
                const id = market ? market.id : null;
                const rank =
                  market && market.market_cap_rank != null
                    ? market.market_cap_rank
                    : index + 1;
                const ceny =
                  market &&
                  market.sparkline_in_7d &&
                  Array.isArray(market.sparkline_in_7d.price)
                    ? market.sparkline_in_7d.price
                    : [];
                return (
                  <tr
                    className="market-table__row"
                    key={id != null ? id : index}
                    tabIndex={0}
                    onClick={() => {
                      if (typeof onSelect === "function") onSelect(id);
                    }}
                    onKeyDown={(e) => klavesa(e, id, onSelect)}
                    aria-label={
                      market && market.name ? "Select " + market.name : "Select market"
                    }
                  >
                    <td className="market-table__cell market-table__cell--rank">
                      <span className="market-table__rank">{rankLabel(rank)}</span>
                    </td>
                    <td className="market-table__cell market-table__cell--coin">
                      <span className="market-table__coin">
                        {market && market.image ? (
                          <img
                            className="market-table__coin-image"
                            src={market.image}
                            alt=""
                            width={22}
                            height={22}
                            loading="lazy"
                          />
                        ) : null}
                        <span className="market-table__coin-text">
                          <span className="market-table__coin-symbol">
                            {market ? String(market.symbol || "").toUpperCase() : ""}
                          </span>
                          <span className="market-table__coin-name">
                            {market ? market.name : ""}
                          </span>
                        </span>
                      </span>
                    </td>
                    <td className="market-table__cell market-table__cell--num">
                      <span className="market-table__price">
                        {formatPrice(market ? market.current_price : null)}
                      </span>
                    </td>
                    <td className="market-table__cell market-table__cell--num">
                      <Zmena value={market ? market.price_change_percentage_24h : null} />
                    </td>
                    <td className="market-table__cell market-table__cell--num">
                      <Zmena
                        value={market ? market.price_change_percentage_7d_in_currency : null}
                      />
                    </td>
                    <td className="market-table__cell market-table__cell--num">
                      {formatMarketCap(market ? market.market_cap : null)}
                    </td>
                    <td className="market-table__cell market-table__cell--num">
                      {formatVolume(market ? market.total_volume : null)}
                    </td>
                    <td className="market-table__cell market-table__cell--chart">
                      <span className="market-table__chart">
                        <CoinSparkline
                          values={ceny}
                          prices={ceny}
                          change={market ? market.price_change_percentage_7d_in_currency : null}
                        />
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        )}
      </table>
    </div>
  );
}
