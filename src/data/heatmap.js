/* D88 - cista data pro tepelnou mapu trhu. Zadne vymyslene udaje, zadny
   import store ani view, zadne vedlejsi ucinky. Vsechny znaky v souboru jsou
   ASCII, zakazane pomlcky U+2010 az U+2015 a U+2212 se sem nedostanou.
   Komentare cesky, vystupy anglicky. */

/* Cislo zmeny pouzijeme jen kdyz je konecne. Vsechno ostatni vcetne null,
   NaN a neciselnych hodnot prevedeme na null, aby se nic nevycitalo. */
function cislo(change) {
  return Number.isFinite(change) ? change : null;
}

/* Trida bunky podle velikosti denni zmeny. Hranice 5 a -5 deli silny
   pohyb od slabsiho. Null zmena vzdy spadne do heat-flat. */
function trida(change) {
  if (change === null) return "heat-flat";
  if (change > 5) return "heat-strong-up";
  if (change < -5) return "heat-strong-down";
  if (change > 0) return "heat-up";
  if (change < 0) return "heat-down";
  return "heat-flat";
}

/* Mapa trid na barevny CSS token. Zadne raw hex, vzdy odkaz na promennou
   z tokens.css. Silny a slabsi pokles sdileji token danger. */
const BARVA = {
  "heat-strong-up": "var(--success)",
  "heat-up": "var(--accent-lime)",
  "heat-flat": "var(--text-tertiary)",
  "heat-down": "var(--danger)",
  "heat-strong-down": "var(--danger)",
};

/* Barva bunky odvozena primo ze zmeny. Pouziva stejne prahy jako trida,
   aby legenda a bunky neverily dvem ruznym pravidlum. */
export function heatColor(change) {
  return BARVA[trida(cislo(change))];
}

/* Sestaveni heatmapy z pole trhu. Vstup se nikdy nemeni. Kazdy radek ma
   coinId, symbol, cistou zmenu a tridu bunky. Min a max se pocitaji jen
   z Konecnych zmen, pri prazdnem vstupu zustavaji null. Buckets je pocet
   radku v kazde tride, vzdy se vsemi peti klici. */
export function buildHeatmap(markets) {
  const rows = [];
  const buckets = {
    "heat-strong-up": 0,
    "heat-up": 0,
    "heat-flat": 0,
    "heat-down": 0,
    "heat-strong-down": 0,
  };
  let min = null;
  let max = null;

  const pole = Array.isArray(markets) ? markets : [];
  for (const market of pole) {
    if (!market || typeof market !== "object") continue;
    const change = cislo(market.price_change_percentage_24h);
    const cellClass = trida(change);
    rows.push({
      coinId: market.id ?? market.coinId ?? null,
      symbol: market.symbol ?? null,
      change,
      cellClass,
      /* Market cap vazi bunky treemapu - velky hrac ma vetsi plochu. */
      cap: cislo(market.market_cap),
    });
    buckets[cellClass] += 1;
    if (change !== null) {
      min = min === null ? change : Math.min(min, change);
      max = max === null ? change : Math.max(max, change);
    }
  }

  return { rows, min, max, buckets };
}
