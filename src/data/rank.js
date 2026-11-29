/* D88 - ciste radeni a poradi trznich dat. Vstup se nemeni, chybejici hodnoty
   jsou vzdy na konci a razeni je stabilni. UI anglicky, komentare cesky bez
   diakritiky. Pomlcky jsou vzdy ASCII (U+002D), zakazane U+2010 az U+2015 a
   U+2212 se do souboru nedostanou. */

/* Klice povolene pro razeni. Cizi klic vraci kopii v puvodnim poradi. */
const KEYS = new Set([
  "market_cap",
  "total_volume",
  "price_change_percentage_24h",
  "price_change_percentage_7d_in_currency",
  "current_price",
  "market_cap_rank",
]);

/* Prevod na konecne cislo, vse ostatni je pro nas chybejici hodnota. */
function cislo(hodnota) {
  if (hodnota === null || hodnota === undefined || hodnota === "") return null;
  const n = Number(hodnota);
  return Number.isFinite(n) ? n : null;
}

/* Stabilni razeni podle klice, smer desc nebo asc. Null a necisla jsou vzdy
   na konci bez ohledu na smer. Vstupni pole ani jeho polozky se nemeni. */
export function sortMarkets(markets, key = "market_cap", dir = "desc") {
  const seznam = Array.isArray(markets) ? markets : [];
  if (!KEYS.has(key)) return seznam.slice();
  const asc = dir === "asc";
  return seznam
    .map((market, index) => ({
      market,
      index,
      value: cislo(market && market[key]),
    }))
    .sort((a, b) => {
      if (a.value === null && b.value === null) return a.index - b.index;
      if (a.value === null) return 1;
      if (b.value === null) return -1;
      if (a.value === b.value) return a.index - b.index;
      return asc ? a.value - b.value : b.value - a.value;
    })
    .map((row) => row.market);
}

/* Nejvetsi rust a poklesy za 24h. Jen mince s konecnou zmenou, nulove zmeny
   se vynechaji. Rusty od nejvetsiho, poklesy od nejhorsiho, bez zmeny vstupu. */
export function topMovers(markets, count = 5) {
  const seznam = Array.isArray(markets) ? markets : [];
  const zmeny = seznam
    .map((market, index) => ({
      market,
      index,
      change: cislo(market && market.price_change_percentage_24h),
    }))
    .filter((row) => row.change !== null);
  const gainers = zmeny
    .filter((row) => row.change > 0)
    .sort((a, b) => b.change - a.change || a.index - b.index)
    .slice(0, count)
    .map((row) => row.market);
  const losers = zmeny
    .filter((row) => row.change < 0)
    .sort((a, b) => a.change - b.change || a.index - b.index)
    .slice(0, count)
    .map((row) => row.market);
  return { gainers, losers };
}

/* Jednoduchy textovy odznak poradi - vzdycky holé cislo. Mrizka jen u radu
   4+ pusobila jako chyba renderingu a ctenarsky nic nepridavala: sloupec se
   jmenuje "#" uz v hlavicce (design review markets). */
export function rankLabel(index) {
  return String(Number(index) || index);
}
