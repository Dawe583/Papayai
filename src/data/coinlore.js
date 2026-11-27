/* D90 - trzni fallback z verejneho CoinLore API, bez klice. */
/* Jen jednoduchy GET bez vlastnich hlavicek, predbezny dotaz by selhal (405). */

const BASE = "https://api.coinlore.net/api/tickers/";

/* Bezpecne cislo: prazdny text a NaN/Infinity vedou na null, ne na NaN. */
function num(v) {
  if (v === "" || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/* Stazeni trhu a prevedeni zaznamu na tvar odpovidajici CoinGecko /coins/markets. */
export async function fetchCoinLoreMarkets(limit = 50) {
  let raw;
  try {
    const res = await fetch(BASE + "?start=0&limit=" + limit);
    if (!res.ok) throw new Error("HTTP " + res.status);
    raw = await res.json();
  } catch {
    throw new Error("Fallback markets unavailable");
  }
  if (!raw || !Array.isArray(raw.data)) return [];
  return raw.data.map((r) => ({
    /* nameid je slugove id kompatibilni s CoinGecko pro top mince (bitcoin,
       ethereum) - pouziva se pro navigaci na detail, protoze detail/chart
       endpointy bezi proti CoinGecko. Numericke coinlore id by na detailu
       nic nenaslo (issue #58). nameid zustava v raw pod data.coinloreId
       pro ladeni. */
    id: r.nameid ? String(r.nameid) : String(r.id),
    symbol: r.symbol ?? null,
    name: r.name ?? null,
    current_price: num(r.price_usd),
    market_cap: num(r.market_cap_usd),
    market_cap_rank: num(r.rank),
    total_volume: num(r.volume24),
    price_change_percentage_24h: num(r.percent_change_24h),
    price_change_percentage_7d_in_currency: num(r.percent_change_7d),
    sparkline_in_7d: { price: [] },
    image: null,
    ath: null,
    ath_change_percentage: null,
    circulating_supply: num(r.csupply),
    max_supply: num(r.msupply),
  }));
}

/* Staticka informace o limitu, bez mereni. */
export function coinloreRateLimit() {
  return "No strict limit, ~1 req/s recommended";
}
