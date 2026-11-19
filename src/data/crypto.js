/* D86 - crypto tracker z verejneho CoinGecko API, bez klice. */
import { fetchCoinLoreMarkets } from "./coinlore";

const API =
  "https://api.coingecko.com/api/v3/simple/price" +
  "?ids=bitcoin,ethereum,solana&vs_currencies=czk,usd&include_24hr_change=true";

const MAP = [
  { id: "bitcoin", symbol: "BTC", name: "Bitcoin" },
  { id: "ethereum", symbol: "ETH", name: "Ethereum" },
  { id: "solana", symbol: "SOL", name: "Solana" },
];

/* Zakladni URL pro dalsi CoinGecko endpointy, take bez klice. */
const BASE = "https://api.coingecko.com/api/v3";

export async function fetchCrypto() {
  const res = await fetch(API, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error("Rates unavailable");
  const raw = await res.json();
  return MAP.map((coin) => {
    const r = raw[coin.id] || {};
    return {
      ...coin,
      czk: r.czk ?? null,
      usd: r.usd ?? null,
      change: r.usd_24h_change ?? null,
    };
  });
}

export function money(value, currency = "CZK") {
  if (value == null) return "Not recorded";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return String(value);
  }
}

/* Spolecny GET a kontrola odpovedi, chyby se hlasuji anglicky. */
async function getJson(path, errorMessage) {
  const res = await fetch(BASE + path, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(errorMessage);
  return res.json();
}

/* Seznam trhu, volitelna mena, pocet a stranka, chybejici pole jako null. */
export async function fetchMarkets({ vsCurrency = "usd", perPage = 50, page = 1 } = {}) {
  const path =
    "/coins/markets?vs_currency=" +
    encodeURIComponent(vsCurrency) +
    "&order=market_cap_desc&per_page=" +
    perPage +
    "&page=" +
    page +
    "&sparkline=true&price_change_percentage=24h,7d";
  let raw;
  try {
    raw = await getJson(path, "Markets unavailable");
  } catch {
    /* Fallback na CoinLore pri libovolne chybe CoinGecko. */
    try {
      return await fetchCoinLoreMarkets(perPage);
    } catch {
      throw new Error("Markets unavailable");
    }
  }
  if (!Array.isArray(raw)) return [];
  return raw.map((c) => ({
    id: c.id ?? null,
    symbol: c.symbol ?? null,
    name: c.name ?? null,
    image: c.image ?? null,
    current_price: c.current_price ?? null,
    market_cap: c.market_cap ?? null,
    market_cap_rank: c.market_cap_rank ?? null,
    total_volume: c.total_volume ?? null,
    price_change_percentage_24h: c.price_change_percentage_24h ?? null,
    price_change_percentage_7d_in_currency: c.price_change_percentage_7d_in_currency ?? null,
    ath: c.ath ?? null,
    ath_change_percentage: c.ath_change_percentage ?? null,
    circulating_supply: c.circulating_supply ?? null,
    total_supply: c.total_supply ?? null,
    sparkline_in_7d: c.sparkline_in_7d ?? null,
  }));
}

/* Globalni statistiky trhu z endpointu /global. */
export async function fetchGlobal() {
  const raw = await getJson("/global", "Global data unavailable");
  const d = raw && raw.data ? raw.data : {};
  const cap = d.total_market_cap || {};
  const vol = d.total_volume || {};
  const pct = d.market_cap_percentage || {};
  return {
    total_market_cap_usd: cap.usd ?? null,
    total_volume_usd: vol.usd ?? null,
    market_cap_percentage_btc: pct.btc ?? null,
    market_cap_percentage_eth: pct.eth ?? null,
    market_cap_change_percentage_24h_usd: d.market_cap_change_percentage_24h_usd ?? null,
    active_cryptocurrencies: d.active_cryptocurrencies ?? null,
  };
}

/* Historie ceny, kapitalizace a objemu za vybrany pocet dnu. */
export async function fetchChart(id, days = 7) {
  const path =
    "/coins/" +
    encodeURIComponent(id) +
    "/market_chart?vs_currency=usd&days=" +
    days;
  const raw = await getJson(path, "Chart unavailable");
  const d = raw || {};
  return {
    prices: Array.isArray(d.prices) ? d.prices : [],
    market_caps: Array.isArray(d.market_caps) ? d.market_caps : [],
    total_volumes: Array.isArray(d.total_volumes) ? d.total_volumes : [],
  };
}

/* Detail coinu vcetne zakladnich trznich udaju z market_data. */
export async function fetchCoin(id) {
  const path = "/coins/" + encodeURIComponent(id);
  const raw = await getJson(path, "Coin unavailable");
  const d = raw || {};
  const m = d.market_data || {};
  const usd = (key) => (m[key] && m[key].usd != null ? m[key].usd : null);
  return {
    id: d.id ?? null,
    symbol: d.symbol ?? null,
    name: d.name ?? null,
    image: d.image && d.image.large ? d.image.large : null,
    current_price: usd("current_price"),
    market_cap: usd("market_cap"),
    market_cap_rank: d.market_cap_rank ?? null,
    total_volume: usd("total_volume"),
    price_change_percentage_24h: m.price_change_percentage_24h ?? null,
    price_change_percentage_7d_in_currency: m.price_change_percentage_7d_in_currency ?? null,
    ath: usd("ath"),
    ath_change_percentage:
      m.ath_change_percentage && m.ath_change_percentage.usd != null
        ? m.ath_change_percentage.usd
        : null,
    circulating_supply: m.circulating_supply ?? null,
    total_supply: m.total_supply ?? null,
  };
}
