/* D89 - kategorie trhu z verejneho CoinGecko API, bez klice. Zadne vymyslene
   udaje, zadny import store ani view, zadne vedlejsi ucinky. Vsechny znaky
   v souboru jsou ASCII, zakazane pomlcky U+2010 az U+2015 a U+2212 se sem
   nedostanou. Komentare cesky, vystupy anglicky. */

const BASE = "https://api.coingecko.com/api/v3";

/* Spolecny GET a kontrola odpovedi, chyby se hlasuji anglicky. */
async function getJson(path, errorMessage) {
  const res = await fetch(BASE + path, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(errorMessage);
  return res.json();
}

/* Prvnich patnact kategorii serazenych podle trzni kapitalizace. Endpoint uz
   vraci sestupne, pole jen orezeme. Chybejici pole nechame null, nic
   nedoplnujeme a nic nevymyslime. */
export async function fetchCategories() {
  const raw = await getJson("/coins/categories?order=market_cap_desc", "Categories unavailable");
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 15).map((c) => ({
    id: c.category_id ?? null,
    name: c.name ?? null,
    market_cap: c.market_cap ?? null,
    market_cap_change_24h: c.market_cap_change_24h ?? null,
    volume_24h: c.volume_24h ?? null,
    top_3_coins_ids: c.top_3_coins_ids ?? null,
  }));
}
