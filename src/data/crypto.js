/* D86 - crypto tracker z verejneho CoinGecko API, bez klice. */
import { fetchCoinLoreCoin, fetchCoinLoreMarkets } from "./coinlore.js";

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

/* Cele cislo oriznute do rozsahu; neciselny vstup dostane vychozi hodnotu.
   Slouzi pro clamping parametru dotazu, ktere se jinak interpolovaly do
   URL nekontrolovane (review low). */
function clampInt(value, min, max, fallback) {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

/* Konecne cislo, jinak null. Neciselne hodnoty z API se nepropaguji do UI
   jako pravdive ceny (review low per-coin resilience). */
function finiteOrNull(value) {
  return Number.isFinite(value) ? value : null;
}

export async function fetchCrypto() {
  const res = await fetch(API, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error("Rates unavailable");
  const raw = await res.json();
  /* Review low: error-shaped ci uplne vadne telo se drive tise zmenilo
     v same null ceny - uzivatel videl prazdne hodnoty bez chyby. Malformed
     odpoved je chyba endpointu a hlasi se, at ji muze UI zobrazit.
     CoinGecko vraci pro rate-limit telo {status:{error_code,...}}. */
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || raw.status) {
    throw new Error("Rates unavailable");
  }
  return MAP.map((coin) => {
    /* Vadny zaznam jednoho coinu se preskoci (null), ostatni mince zustanou. */
    const r = raw[coin.id] && typeof raw[coin.id] === "object" ? raw[coin.id] : {};
    return {
      ...coin,
      czk: finiteOrNull(r.czk),
      usd: finiteOrNull(r.usd),
      change: finiteOrNull(r.usd_24h_change),
    };
  });
}

/* D95 - money je jedina implementace ve format.js. Zdejsi kopie mela stejnou
   chybu (NaN v UI), proto se jen preposila, aby se opravy nerozchazely. */
export { money } from "./format.js";

/* Spolecny GET a kontrola odpovedi, chyby se hlasuji anglicky. */
async function getJson(path, errorMessage) {
  const res = await fetch(BASE + path, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(errorMessage);
  /* CoinGecko hlasi i rate-limit a cast chyb jako HTTP 200 s telem
     {status:{error_code,...}} - bez kontroly se error-shaped odpoved
     normalizovala na prazdna data a ulozila do cache jako validni
     (review views medium reziduum). */
  const body = await res.json();
  if (body && typeof body === "object" && !Array.isArray(body) && body.status && typeof body.status === "object") {
    throw new Error(errorMessage);
  }
  return body;
}

/* Single-flight + TTL cache pro sdilene endpointy (markets, global). Kazdy
   useMarkets/useGlobal consumer predtim spustil vlastni poller - se tremi
   aktivnimi views to znamenalo 3x traffic na stejny endpoint ve stejnem
   okne (review views medium). In-flight promise se sdili, hotova data se
   drzi TTL po dobu polling intervalu; rucni refresh muze cache obejit. */
const endpointCache = new Map();
const ENDPOINT_TTL_MS = 55000;

/* Test-only reset: cache je modul-level a testy mezi sebou nesmi sdilet
   vysledky predchozich dotazu. V produkci se nikdy nevola. */
export function resetEndpointCache() {
  endpointCache.clear();
}

function cachedFetch(key, producer) {
  const now = Date.now();
  const hit = endpointCache.get(key);
  if (hit) {
    if (hit.promise) return hit.promise;
    if (now - hit.time < ENDPOINT_TTL_MS) return Promise.resolve(hit.value);
  }
  const promise = producer()
    .then((value) => {
      endpointCache.set(key, { time: Date.now(), value });
      return value;
    })
    .catch((err) => {
      endpointCache.delete(key);
      throw err;
    });
  endpointCache.set(key, { promise });
  return promise;
}

/* Seznam trhu, volitelna mena, pocet a stranka, chybejici pole jako null. */
export async function fetchMarkets({ vsCurrency = "usd", perPage = 50, page = 1 } = {}) {
  /* Review low: hodnoty se interpolovaly primo do URL. CoinGecko povoluje
     per_page 1-250, page je kladne cele cislo; neciselny vstup dostane
     vychozi hodnotu, aby nedoslo k poskozene adrese. */
  const size = clampInt(perPage, 1, 250, 50);
  const stranka = clampInt(page, 1, Number.MAX_SAFE_INTEGER, 1);
  const path =
    "/coins/markets?vs_currency=" +
    encodeURIComponent(vsCurrency) +
    "&order=market_cap_desc&per_page=" +
    size +
    "&page=" +
    stranka +
    "&sparkline=true&price_change_percentage=24h,7d";
  let raw;
  try {
    raw = await cachedFetch("markets:" + vsCurrency + ":" + size + ":" + stranka, () =>
      getJson(path, "Markets unavailable")
    );
  } catch {
    /* Fallback na CoinLore pri libovolne chybe CoinGecko. */
    try {
      return await fetchCoinLoreMarkets(perPage);
    } catch {
      throw new Error("Markets unavailable");
    }
  }
  /* CoinGecko vraci pri rate-limit/erroru obcas 200 s objektem misto pole
       ({status:{error_code}}). Prazdne pole je validni stranka, ale ne-pole
       je chyba a ma zaktivovat fallback, ne tise vratit "zadna data"
       (review views medium). */
  if (!Array.isArray(raw)) {
    try {
      return await fetchCoinLoreMarkets(perPage);
    } catch {
      throw new Error("Markets unavailable");
    }
  }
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
  let raw;
  try {
    raw = await cachedFetch("global", () => getJson("/global", "Global data unavailable"));
  } catch {
    /* Vypadek CoinGecko: odhad z CoinLore trhu. Kapitalizace a objem se
       sectou pres zaznamy, dominanci BTC dopocita podil - mene presne
       nez /global (jen top N), ale lepsi nez prazdna obrazovka. Logiku
       drive nesl mrtvy marketFallback.js, ktery nic nevolalo. */
    let markets;
    try {
      markets = await fetchCoinLoreMarkets();
    } catch {
      throw new Error("Global data unavailable");
    }
    const sum = (key) => {
      let total = 0;
      let seen = false;
      for (const m of markets) {
        const v = m && typeof m[key] === "number" && Number.isFinite(m[key]) ? m[key] : null;
        if (v != null) {
          total += v;
          seen = true;
        }
      }
      return seen ? total : null;
    };
    const totalCap = sum("market_cap");
    const btc = markets.find(
      (m) => m && typeof m.symbol === "string" && m.symbol.toUpperCase() === "BTC"
    );
    return {
      total_market_cap_usd: totalCap,
      total_volume_usd: sum("total_volume"),
      market_cap_percentage_btc:
        btc && btc.market_cap != null && totalCap ? (btc.market_cap / totalCap) * 100 : null,
      market_cap_percentage_eth: null,
      market_cap_change_percentage_24h_usd: null,
      active_cryptocurrencies: markets.length,
    };
  }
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
  /* Review low: days se interpolovalo bez kontroly. Free tier CoinGecko
     market_chart vraci pro vetsi rozsahy chybu, proto clamp 1-365. */
  const dny = clampInt(days, 1, 365, 7);
  const path =
    "/coins/" +
    encodeURIComponent(id) +
    "/market_chart?vs_currency=usd&days=" +
    dny;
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
  let raw;
  try {
    raw = await getJson(path, "Coin unavailable");
  } catch (err) {
    /* Vypadek CoinGecko: zkusit CoinLore ticker. Id uz je canonical diky
       mape v coinlore.js, takze parovani s watchlistem a alerty zustava.
       Bez pokryti coinlorem (mimo top100/cache) propadne puvodni chyba. */
    const fallback = await fetchCoinLoreCoin(id);
    if (fallback) return fallback;
    throw err;
  }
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
    /* /coins/{id} vraci 7d zmenu ve dvou tvarech: skalarni
       price_change_percentage_7d a mapu _in_currency podle meny. Karta
       potrebuje cislo, proto z mapy bereme usd - jinak by formatPercent
       dostal objekt a ukazal "Not recorded". */
    price_change_percentage_7d_in_currency:
      m.price_change_percentage_7d_in_currency?.usd ?? m.price_change_percentage_7d ?? null,
    ath: usd("ath"),
    ath_change_percentage:
      m.ath_change_percentage && m.ath_change_percentage.usd != null
        ? m.ath_change_percentage.usd
        : null,
    circulating_supply: m.circulating_supply ?? null,
    total_supply: m.total_supply ?? null,
  };
}
