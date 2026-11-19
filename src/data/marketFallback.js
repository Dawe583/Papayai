/* D90 - bezpecny obal nad CoinGecko API s fallbackem na CoinLore. */

import { fetchMarkets, fetchGlobal } from "./crypto";
import { fetchCoinLoreMarkets } from "./coinlore";

/* Cislo z API muze byt i textove, neplatne hodnoty vraci jako null. */
function num(value) {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

/* Soucet klice pres trhy, null pokud zadna platna hodnota neexistuje. */
function sumField(markets, key) {
  let total = 0;
  let seen = false;
  for (const m of markets) {
    const v = num(m && m[key]);
    if (v != null) {
      total += v;
      seen = true;
    }
  }
  return seen ? total : null;
}

/* Trzni seznam: Coingecko, pri chybe CoinLore, jinak prazdny vystup. */
export async function safeFetchMarkets(perPage = 50) {
  try {
    const markets = await fetchMarkets({ perPage });
    return { markets, source: "coingecko", error: null };
  } catch {
    /* Padl Coingecko, zkusit dalsi zdroj. */
  }

  try {
    const markets = await fetchCoinLoreMarkets(perPage);
    return { markets, source: "coinlore", error: null };
  } catch {
    return { markets: [], source: null, error: "Markets unavailable" };
  }
}

/* Globalni statistiky: Coingecko, pri chybe odhad z CoinLore trhu. */
export async function safeFetchGlobal() {
  try {
    const global = await fetchGlobal();
    return { global, source: "coingecko", error: null };
  } catch {
    /* Padl Coingecko, vypocitat z CoinLore. */
  }

  try {
    const markets = await fetchCoinLoreMarkets();
    if (!Array.isArray(markets)) throw new Error("Global data unavailable");

    const totalCap = sumField(markets, "market_cap");
    const totalVol = sumField(markets, "total_volume");
    const btc = markets.find(
      (m) => m && typeof m.symbol === "string" && m.symbol.toUpperCase() === "BTC"
    );
    const btcCap = btc ? num(btc.market_cap) : null;
    const btcPct =
      btcCap != null && totalCap != null && totalCap !== 0
        ? (btcCap / totalCap) * 100
        : null;
    const global = {
      total_market_cap_usd: totalCap,
      total_volume_usd: totalVol,
      market_cap_percentage_btc: btcPct,
      active_cryptocurrencies: markets.length,
      market_cap_change_percentage_24h_usd: null,
    };
    return { global, source: "coinlore", error: null };
  } catch {
    const global = {
      total_market_cap_usd: null,
      total_volume_usd: null,
      market_cap_percentage_btc: null,
      active_cryptocurrencies: null,
      market_cap_change_percentage_24h_usd: null,
    };
    return { global, source: null, error: "Global data unavailable" };
  }
}
