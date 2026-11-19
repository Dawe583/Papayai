/* D90 - trzni fallback z verejneho CoinLore API, bez klice. */
/* Jen jednoduchy GET bez vlastnich hlavicek, predbezny dotaz by selhal (405). */

const BASE = "https://api.coinlore.net/api/tickers/";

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
    id: "coinlore-" + r.id,
    symbol: r.symbol ?? null,
    name: r.name ?? null,
    current_price: Number(r.price_usd),
    market_cap: Number(r.market_cap_usd),
    market_cap_rank: Number(r.rank),
    total_volume: Number(r.volume24),
    price_change_percentage_24h: Number(r.percent_change_24h),
    price_change_percentage_7d_in_currency: Number(r.percent_change_7d),
    sparkline_in_7d: { price: [] },
    image: null,
    ath: null,
    ath_change_percentage: null,
    circulating_supply: Number(r.msupply) || null,
  }));
}

/* Staticka informace o limitu, bez mereni. */
export function coinloreRateLimit() {
  return "No strict limit, ~1 req/s recommended";
}
