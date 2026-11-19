/* D89 - trending mince z verejneho CoinGecko endpointu /search/trending, bez
   klice. Zadne vymyslene udaje, zadny import store ani view, zadne vedlejsi
   ucinky. Vsechna data se ctou primo z odpovedi API. Komentare cesky bez
   diakritiky, vystupy anglicky. Zakazane pomlcky U+2010 az U+2015 a U+2212
   se do souboru nedostanou. */

/* Zakladni URL pro CoinGecko endpointy, stejne jako v crypto.js. */
const BASE = "https://api.coingecko.com/api/v3";

/* Spolecny GET a kontrola odpovedi. Kazda chyba (sit, stav, JSON) se hlasuje
   anglicky jednou ustalenou zpravou, zadne podrobnosti z API ven nepustime. */
async function getJson(path, errorMessage) {
  try {
    const res = await fetch(BASE + path, { headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(errorMessage);
    return await res.json();
  } catch {
    throw new Error(errorMessage);
  }
}

/* Normalizace jednoho trending zaznamu. Cte se vyhradne z polozky item,
   povolenych je sest poli, vsechno ostatni se zahodi. Chybejici hodnoty
   zustavaji null, nic se nedohaduje ani nedoplnuje. */
function normalizuj(item) {
  const d = item && typeof item === "object" ? item : {};
  return {
    id: d.id ?? null,
    symbol: d.symbol ?? null,
    name: d.name ?? null,
    market_cap_rank: d.market_cap_rank ?? d.rank ?? null,
    score: d.score ?? null,
    thumb: d.thumb ?? null,
  };
}

/* Seznam prave trendujicich minci. Endpoint vraci coins[].item, z kazdeho
   bereme jen normalizovanych sest poli. Prazdny nebo chybny seznam da
   prazdne pole, chyba vyvola Error("Trending unavailable"). */
export async function fetchTrending() {
  const raw = await getJson("/search/trending", "Trending unavailable");
  const coins = raw && Array.isArray(raw.coins) ? raw.coins : [];
  return coins.map((entry) => normalizuj(entry && entry.item));
}
