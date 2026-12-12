/* D87 - hledani napric realnimi kolekcemi z store.data. Zadna data se nevymysli.
   UI anglicky, komentare cesky, zakazane pomlcky se neobjevi. */
import { useMemo, useState } from "react";
import { Search as SearchIcon, X } from "lucide-react";
import EmptyState from "../components/EmptyState";
import ErrorState from "../components/ErrorState";
import { useStore } from "../data/store";
import { useDebounced } from "../data/hooks";
import { useMarkets } from "../data/marketHooks";
import { formatPrice } from "../data/format";

const LIMIT = 30;

/* Nazvy poli odpovidaji sloupcum v Supabase, title/text/name pokryvaji nove radky. */
const GROUPS = [
  { key: "jobs", label: "Jobs", fields: ["title", "name", "nazev", "cislo"] },
  { key: "clients", label: "Clients", fields: ["name", "title", "jmeno", "kontakt"] },
  { key: "notes", label: "Notes", fields: ["text", "title", "nazev", "prepis"] },
  { key: "invoices", label: "Invoices", fields: ["title", "text", "name", "cislo"] },
  { key: "promises", label: "Promises", fields: ["text", "title", "name", "komu"] },
  { key: "deadlines", label: "Deadlines", fields: ["title", "text", "name", "nazev"] },
  { key: "assets", label: "Assets", fields: ["nazev", "name", "title"] },
];

function textOf(row, fields) {
  return fields
    .map((field) => (typeof row[field] === "string" ? row[field] : ""))
    .join(" ")
    .trim();
}

export default function Search() {
  const { data } = useStore();
  const { markets, error: marketsError, refresh: refreshMarkets } = useMarkets();
  const marketsErrorMessage =
    typeof marketsError === "string"
      ? marketsError
      : (marketsError && marketsError.message) || "Unable to load market data.";
  const [query, setQuery] = useState("");
  /* Vysledky se spousti az po 200 ms od posledniho stisku, pole reaguje hned. */
  const debounced = useDebounced(query, 200);
  const needle = debounced.trim().toLowerCase();

  const groups = useMemo(() => {
    if (!needle) return [];
    const found = [];
    let total = 0;
    for (const group of GROUPS) {
      if (total >= LIMIT) break;
      const rows = Array.isArray(data[group.key]) ? data[group.key] : [];
      const items = [];
      for (let i = 0; i < rows.length && total + items.length < LIMIT; i += 1) {
        const row = rows[i];
        if (!row || typeof row !== "object") continue;
        const text = textOf(row, group.fields);
        if (!text || !text.toLowerCase().includes(needle)) continue;
        items.push({ key: String(row.id ?? i), text });
      }
      if (items.length) {
        found.push({ key: group.key, label: group.label, items });
        total += items.length;
      }
    }
    /* Mince z trzniho polleru jako deep-link karty na coin detail. Bez minci
       by hledani 'bitcoin' vracelo nulu prestoze sekce Markets je plna. */
    const seznamTrhu = Array.isArray(markets) ? markets : [];
    const coinItems = seznamTrhu
      .filter((coin) => {
        if (!coin) return false;
        return [coin.id, coin.symbol, coin.name].some(
          (hodnota) => hodnota != null && String(hodnota).toLowerCase().includes(needle)
        );
      })
      .slice(0, 8)
      .map((coin) => ({
        key: "coin-" + String(coin.id),
        id: coin.id,
        symbol: coin.symbol,
        name: coin.name,
        price: coin.current_price,
      }));
    if (coinItems.length) {
      found.push({ key: "coins", label: "Coins", items: coinItems });
    }
    return found;
  }, [data, needle, markets]);

  const count = groups.reduce((sum, group) => sum + group.items.length, 0);
  const clear = () => setQuery("");

  /* Mince se ridi hashem #coin/<id>, stejne jako watchlist a markets. */
  const openCoin = (id) => {
    if (id !== undefined && id !== null) {
      window.location.hash = "#coin/" + id;
    }
  };
  const goMarkets = () => {
    window.location.hash = "#markets";
  };

  return (
    <div className="app-section">
      <div className="app-list">
        <div className="app-list-item">
          <SearchIcon size={20} aria-hidden="true" />
          <div className="app-list-main">
            <label className="app-kpi-label" htmlFor="search-query">Search</label>
            <input
              id="search-query"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") clear();
              }}
              autoComplete="off"
              style={{ width: "100%", minHeight: "var(--touch)" }}
            />
          </div>
          <button
            type="button"
            className="app-icon-btn"
            aria-label="Clear search"
            onClick={clear}
            disabled={!query}
            style={{ minWidth: "var(--touch)", minHeight: "var(--touch)" }}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
      </div>
      <p
        className="app-kpi-label"
        role="status"
        aria-live="polite"
        style={{ fontVariantNumeric: "tabular-nums" }}
      >
        {needle ? String(count) + " results" : ""}
      </p>
      {!markets && marketsError ? (
        <ErrorState
          compact
          title="Coin search unavailable"
          message={marketsErrorMessage}
          onRetry={refreshMarkets}
          retryLabel="Retry"
        />
      ) : null}

      {!needle ? (
        <EmptyState
          icon={SearchIcon}
          title="Start typing to search."
          detail="Search jobs, clients, notes, invoices, and crypto markets."
          action={{ label: "Browse markets", onClick: goMarkets }}
        />
      ) : count === 0 ? (
        <EmptyState
          icon={SearchIcon}
          title="Nothing found."
          detail="Try a different keyword or clear the search."
          action={{ label: "Clear search", onClick: clear }}
        />
      ) : (
        groups.map((group) => (
          <section className="app-section" key={group.key} aria-label={group.label}>
            <div className="app-section-head">
              <h2>{group.label}</h2>
            </div>
            <div className="app-list">
              {group.key === "coins"
                ? group.items.map((item) => (
                    <div className="app-list-item" key={item.key}>
                      <button
                        type="button"
                        className="app-nav-btn search-coin-link"
                        style={{ minWidth: 0 }}
                        onClick={() => openCoin(item.id)}
                      >
                        <span className="crypto-card__symbol">{item.symbol}</span>
                        <span className="crypto-card__name">{item.name}</span>
                        <strong className="crypto-card__price" style={{ fontVariantNumeric: "tabular-nums" }}>
                          {formatPrice(item.price)}
                        </strong>
                      </button>
                    </div>
                  ))
                : group.items.map((item) => (
                    <div className="app-list-item" key={item.key}>
                      <div className="app-list-main">{item.text}</div>
                    </div>
                  ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
