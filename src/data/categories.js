/* D89 - kategorie trhu z verejneho CoinGecko API, bez klice. Zadne vymyslene
   udaje, zadny import store ani view, zadne vedlejsi ucinky. Vsechny znaky
   v souboru jsou ASCII, zakazane pomlcky U+2010 az U+2015 a U+2212 se sem
   nedostanou. Komentare cesky, vystupy anglicky. */

const BASE = "https://api.coingecko.com/api/v3";

/* Spolecny GET a kontrola odpovedi, chyby se hlasuji anglicky. Kdyz fetch
   selze pro sitovou chybu, vyhodi TypeError a my ho prevedeme na chybu
   s danou zpravou. */
async function getJson(path, errorMessage) {
  let res;
  try {
    res = await fetch(BASE + path, { headers: { accept: "application/json" } });
  } catch {
    throw new Error(errorMessage);
  }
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
    id: c.id ?? null,
    name: c.name ?? null,
    market_cap: c.market_cap ?? null,
    market_cap_change_24h: c.market_cap_change_24h ?? null,
    volume_24h: c.volume_24h ?? null,
    /* Live API (ověřeno 2026-11): top_3_coins = array coin ids,
       top_3_coins_id = legacy deprecated pole. Cist obe, novejsi ma prednost. */
    top_3_coins_ids: c.top_3_coins ?? c.top_3_coins_id ?? null,
  }));
}
