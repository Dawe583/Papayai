/* D89 - kurzy fiat men vuci USD. Vykresli jen predana data, nic nevymysli.
   UI anglicky, komentare cesky. Zadne zakazane pomlcky ani CJK. */

/* Poradi men je pevne, aby vypis byl vzdy stabilni. */
const CURRENCIES = ["CZK", "EUR", "GBP"];

/* Rozvrzeni drzime v inline stylech, aby byl vypis nezavisly na CSS. */
const ROOT_STYLE = {
  display: "flex",
  flexDirection: "column",
  gap: "var(--s1)",
  padding: "var(--s2)",
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: "var(--radius-capsule)",
};

const GRID_STYLE = {
  display: "flex",
  flexWrap: "wrap",
  gap: "var(--s2)",
};

const ITEM_STYLE = {
  display: "flex",
  flexDirection: "column",
  gap: "2px",
  fontVariantNumeric: "tabular-nums",
};

/* Chybejici pole neni nula. Vratime null, az kdyz hodnota neni cislo. */
function numberOrNull(value) {
  if (value == null || !Number.isFinite(value)) return null;
  return value;
}

/* Format kurzu s maximalne 4 desetinnymi misty. Chyba neni nula. */
function format(value) {
  try {
    return new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 }).format(value);
  } catch {
    return String(value);
  }
}

export default function FiatRates({ rates, loading }) {
  const data = rates && typeof rates === "object" ? rates : {};
  const table = data.rates && typeof data.rates === "object" ? data.rates : {};
  const date = data.date != null ? data.date : null;

  const cells = CURRENCIES.map((code) => ({ code, value: numberOrNull(table[code]) }));
  const hasData = cells.some((item) => item.value != null);

  if (loading) {
    return (
      <section className="fiat-rates" style={ROOT_STYLE} role="status" aria-live="polite">
        <span className="app-label">Loading rates</span>
      </section>
    );
  }

  /* Bez alespon jedne platne hodnoty neni co zobrazit. */
  if (!hasData) {
    return (
      <section className="fiat-rates" style={ROOT_STYLE} role="status">
        <span className="app-label">Rates unavailable.</span>
      </section>
    );
  }

  return (
    <section className="fiat-rates" style={ROOT_STYLE} aria-label="US dollar exchange rates">
      <h2 className="fiat-rates__title">USD rates</h2>
      {date ? <div className="fiat-rates__date app-kpi-hint">As of {date}</div> : null}
      <div className="fiat-rates__grid" style={GRID_STYLE}>
        {cells.map((item) => (
          <span key={item.code} className="fiat-rates__item" style={ITEM_STYLE}>
            <span className="app-label">USD/{item.code}</span>
            <span className="app-kpi-value">
              {item.value == null ? "Not recorded" : format(item.value)}
            </span>
          </span>
        ))}
      </div>
    </section>
  );
}
