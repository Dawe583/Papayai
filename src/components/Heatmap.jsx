/* D88 - tepelna mapa trhu. Vykresli jen radky z buildHeatmap, zadne
   vymyslene hodnoty. UI anglicky, komentare cesky. Vsechny znaky jsou ASCII,
   zakazane pomlcky U+2010 az U+2015 a U+2212 se sem nedostanou. */
import { buildHeatmap } from "../data/heatmap";
import { formatPercent } from "../data/format";

/* Cela jmena nejsou soucasti radku z buildHeatmap. Dohledam je z puvodnich
   trhu podle id. Bez jmena pouziji alespon symbol, nic nevymyslim. */
function jmena(markets) {
  const mapa = new Map();
  const pole = Array.isArray(markets) ? markets : [];
  for (const market of pole) {
    if (!market || typeof market !== "object") continue;
    const id = market.id ?? market.coinId;
    if (id == null) continue;
    if (typeof market.name === "string" && market.name) {
      mapa.set(id, market.name);
    }
  }
  return mapa;
}

export default function Heatmap({ markets, loading }) {
  /* Nacitani je samostatny stav, zadne casticove ci falesne bunky. */
  if (loading) {
    return (
      <div className="heatmap-grid" role="status" aria-label="Loading heatmap">
        <span className="heatmap-loading">Loading heatmap...</span>
      </div>
    );
  }

  const { rows } = buildHeatmap(markets);

  /* Bez radku neni co zobrazit, zadna vymyslena data. */
  if (rows.length === 0) {
    return (
      <div className="heatmap-grid" role="status">
        No heatmap data.
      </div>
    );
  }

  const mapaJmen = jmena(markets);

  return (
    <div className="heatmap-grid" role="list" aria-label="Market heatmap">
      {rows.map((row, i) => {
        /* Titulek nese celo jmeno mince, symbol je jen pojistka. */
        const jmeno = mapaJmen.get(row.coinId) || row.symbol || "Unknown";
        return (
          <div
            className={"heatmap-cell " + row.cellClass}
            role="listitem"
            key={row.coinId ?? row.symbol ?? i}
            title={jmeno}
          >
            <span className="heatmap-symbol">{row.symbol}</span>
            <span className="heatmap-change">{formatPercent(row.change)}</span>
          </div>
        );
      })}
    </div>
  );
}
