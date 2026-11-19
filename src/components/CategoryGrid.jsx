/* D89 - mrizka kategorii trhu. Vykresli jen predana data, nic nevymysli.
   UI anglicky, komentare cesky bez diakritiky. Zakazane pomlcky ani CJK
   se do souboru nedostanou. */
import { formatMarketCap, formatPercent } from "../data/format.js";

/* Barva zmeny je jen doplnek: smer nese znamenko z formatPercent. */
function Zmena({ value }) {
  const cislo = Number(value);
  let trida = "category-tile__change";
  if (Number.isFinite(cislo) && cislo > 0) {
    trida += " category-tile__change--up";
  } else if (Number.isFinite(cislo) && cislo < 0) {
    trida += " category-tile__change--down";
  }
  return <span className={trida}>{formatPercent(value)}</span>;
}

/* Jedna dlazdice: nazev, kapitalizace a zmena za 24h. */
function Dlazdice({ category }) {
  const data = category || {};
  return (
    <div className="category-tile">
      <div className="category-tile__name">{data.name || "Not recorded"}</div>
      <div className="category-tile__cap">{formatMarketCap(data.market_cap)}</div>
      <Zmena value={data.market_cap_change_24h} />
    </div>
  );
}

export default function CategoryGrid({ categories, loading }) {
  const seznam = Array.isArray(categories) ? categories : [];

  if (seznam.length === 0) {
    return (
      <div className="category-grid app-empty" role="status">
        <p className="app-empty-detail">No categories.</p>
      </div>
    );
  }

  const gridClass = ["category-grid", loading ? "category-grid--loading" : ""]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={gridClass}
      aria-busy={loading ? "true" : undefined}
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
        gap: "12px",
      }}
    >
      {seznam.map((category, index) => (
        <Dlazdice key={(category && category.id) || index} category={category} />
      ))}
    </div>
  );
}
