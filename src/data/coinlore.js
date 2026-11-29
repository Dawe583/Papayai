/* D90 - trzni fallback z verejneho CoinLore API, bez klice. */
/* Jen jednoduchy GET bez vlastnich hlavicek, predbezny dotaz by selhal (405). */

const BASE = "https://api.coinlore.net/api/tickers/";
const TICKER = "https://api.coinlore.net/api/ticker/";

/* Mapovani coinlore nameid slug -> canonical CoinGecko id pro mince, kde se
   lisi. Overeno 2026-11 proti CoinGecko /coins/list a /search; zbytek top
   ~100 ma shodne slugy (bitcoin, ethereum, ripple, solana...). Bez mapy by
   fallback radky nesla sparovat s watchlistem, alerty a detail/chart
   endpointy, ktere bezi proti CoinGecko (review high, coinlore pairing).
   U neznamych novych minci zustane coinlore slug jako id - lepsi nez nic,
   detail tehdy proste neobservuje (stejne jako drive u vsech minci). */
const SLUG_TO_COINGECKO = {
  "binance-coin": "binancecoin",
  "near-protocol": "near",
  avalanche: "avalanche-2",
  quant: "quant-network",
  dfinity: "internet-computer",
  aster: "aster-2",
  render: "render-token",
  pancakeswap: "pancakeswap-token",
  trueusd: "true-usd",
  stacks: "blockstack",
  pi: "pi-network",
  "world-liberty-financial-wlfi": "world-liberty-financial",
  toncoin: "the-open-network",
  "gnosis-gno": "gnosis",
  "ether-fi-ethfi": "ether-fi",
  eurc: "euro-coin",
  flare: "flare-networks",
  wbnb: "wbnb",
  "xinfin-network": "xdce-crowd-sale",
  "bitcoin-cash-sv": "bitcoin-cash-sv",
  "terra-luna": "terra-luna",
  fetch: "fetch-ai",
  "lido-dao": "lido-dao",
  "pudgy-penguins": "pudgy-penguins",
  "virtual-protocol": "virtual-protocol",
  layerzero: "layerzero",
  tezos: "tezos",
  aptos: "aptos",
  celestia: "celestia",
  spx6900: "spx6900",
  "pyth-network": "pyth-network",
  raydium: "raydium",
  vechain: "vechain",
  filecoin: "filecoin",
  maker: "maker",
  weth: "weth",
  "wrapped-bitcoin": "wrapped-bitcoin",
  "wrapped-steth": "wrapped-steth",
  "wrapped-beacon-eth": "wrapped-beacon-eth",
  "wrapped-bnb": "wbnb",
  "first-digital-usd": "first-digital-usd",
  "matic-network": "matic-network",
  "derive": "derive",
  "sei-network": "sei-network",
  "dohrnii": "dohrnii-2",
  "bitget-token": "bitget-token",
};

/* Inverzni mapa coingecko id -> coinlore slug pro zpetne hledani detailu. */
const COINGECKO_TO_SLUG = {};
for (const [slug, cg] of Object.entries(SLUG_TO_COINGECKO)) {
  /* Prvni slug pro stejne cg id vyhrava - duplicity (flare, fetch) resi
     obe varianty coinlore nazvu, zpetne staci jedna. */
  if (!(cg in COINGECKO_TO_SLUG)) COINGECKO_TO_SLUG[cg] = slug;
}

/* Bezpecne cislo: prazdny text a NaN/Infinity vedou na null, ne na NaN. */
function num(v) {
  if (v === "" || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/* Canonical CoinGecko id pro coinlore zaznam: mapovany slug, jinak slug sam,
   jinak numericke id jako posledni zachrana (nesparuje se, ale nespadne). */
export function canonicalId(record) {
  const slug = record && record.nameid ? String(record.nameid) : null;
  if (slug) return SLUG_TO_COINGECKO[slug] || slug;
  return record && record.id != null ? String(record.id) : null;
}

/* Coinlore slug pro canonical CoinGecko id - pro zpetne hledani v tickeru.
   Id, ktere neni v mape, se povazuje uz primo za coinlore slug. */
export function coinloreSlugFor(coingeckoId) {
  return COINGECKO_TO_SLUG[coingeckoId] || coingeckoId;
}

/* Runtime cache tickeru pro preklad slug -> numericke coinlore id. Naplni
   se pri kazdem uspesnem nacteni trhu, takze po prvnim fallbacku uz je
   kompletni; bez site zustava prazdna a detail fallback se spolehne na
   slug - ticker endpoint akceptuje jen numericke id, proto se cache hodi. */
const numericBySlug = new Map();

function rememberRows(rows) {
  for (const r of rows || []) {
    if (r && r.nameid && r.id != null) numericBySlug.set(String(r.nameid), String(r.id));
  }
}

/* Test-only reset sdilene cache - produkce ji nikdy nemaze. */
export function resetCoinloreCache() {
  numericBySlug.clear();
}

/* Numericke coinlore id pro ticker dotaz. Nejdrive cache z trhu, potom
   jednorazovy lookup v tickers - ticker endpoint slugu neprijme (overeno
   live: 200 s prazdnym telem). Null znamena "nemapuji, nedotazuj". */
async function numericIdFor(slug) {
  if (/^\d+$/.test(slug)) return slug;
  const hit = numericBySlug.get(slug);
  if (hit) return hit;
  /* Cache miss - zkusit nacist prvni stranky trhu a najit slug. */
  try {
    const res = await fetch(BASE + "?start=0&limit=100");
    if (res.ok) {
      const raw = await res.json();
      const rows = raw && Array.isArray(raw.data) ? raw.data : [];
      rememberRows(rows);
    }
  } catch {
    /* bez site zustava cache prazdna */
  }
  return numericBySlug.get(slug) || null;
}

/* Stazeni trhu a prevedeni zaznamu na tvar odpovidajici CoinGecko /coins/markets.
   id je canonical CoinGecko id, aby fallback radky parovaly s watchlistem,
   alerty a detail navigaci (issue #58, review high coinlore pairing). */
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
  rememberRows(raw.data);
  return raw.data.map((r) => ({
    id: canonicalId(r),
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

/* Detail jedne mince z ticker endpointu ve tvaru fetchCoin z crypto.js.
   Vstupem je canonical CoinGecko id; ticker bere jen numericke coinlore id,
   proto preklad pres slug a runtime cache trhu. Mince mimo coinlore top100
   a mimo cache vraci null - volajici pak hlasi nedostupnost jako obvykle. */
export async function fetchCoinLoreCoin(coingeckoId) {
  const slug = coinloreSlugFor(coingeckoId);
  const numeric = await numericIdFor(slug);
  if (!numeric) return null;
  let rows;
  try {
    const res = await fetch(TICKER + "?id=" + encodeURIComponent(numeric));
    if (!res.ok) return null;
    rows = await res.json();
  } catch {
    return null;
  }
  const r = Array.isArray(rows) && rows.length ? rows[0] : null;
  if (!r) return null;
  return {
    id: coingeckoId,
    symbol: r.symbol ?? null,
    name: r.name ?? null,
    image: null,
    current_price: num(r.price_usd),
    market_cap: num(r.market_cap_usd),
    market_cap_rank: num(r.rank),
    total_volume: num(r.volume24),
    price_change_percentage_24h: num(r.percent_change_24h),
    price_change_percentage_7d_in_currency: num(r.percent_change_7d),
    ath: null,
    ath_change_percentage: null,
    circulating_supply: num(r.csupply),
    total_supply: num(r.tsupply),
  };
}

/* Staticka informace o limitu, bez mereni. */
export function coinloreRateLimit() {
  return "No strict limit, ~1 req/s recommended";
}
