import { scopedStorage } from "./storageScope.js";

export const MARKET_STORAGE_KEY = "papayai-market-v1";
const EMPTY_MARKET_STATE = { watchlist: [], alerts: [] };

export function readMarketState(userId, explicitStorage) {
  try {
    const raw = scopedStorage(explicitStorage || localStorage, userId).getItem(MARKET_STORAGE_KEY);
    if (!raw) return EMPTY_MARKET_STATE;
    const data = JSON.parse(raw);
    return {
      watchlist: Array.isArray(data.watchlist) ? data.watchlist : [],
      alerts: Array.isArray(data.alerts) ? data.alerts : [],
    };
  } catch {
    return EMPTY_MARKET_STATE;
  }
}

export function writeMarketState(state, userId, explicitStorage) {
  try {
    scopedStorage(explicitStorage || localStorage, userId).setItem(
      MARKET_STORAGE_KEY,
      JSON.stringify(state)
    );
    return true;
  } catch {
    return false;
  }
}

/* Vlna 37 audit - cross-tab data loss: writeMarketState zapisoval plny snapshot
   pameti tabu a dva taby si prepisovaly watchlist/alerty (stejna trida chyby
   jako v central store, opraveno merge-on-write v zapsat). Tady ale nelze
   merge-by-id unionem - toggle watch je add/remove tehoz primitivniho id
   a union by remove zrusil. Spravny fix je transakcni update: mutace se
   aplikuje na cerstve precteny stav tesne pred zapisem, takze se vzdalene
   zmeny nemazou. Race okno zustava mikrosekundove (mezi read a write bez
   mezikroku), prakticky nedosazitelne lidskym klikanim. */
export function updateMarketState(mutate, userId, explicitStorage) {
  if (typeof mutate !== "function") return EMPTY_MARKET_STATE;
  try {
    const current = readMarketState(userId, explicitStorage);
    const next = mutate(current);
    if (!next || typeof next !== "object") return current;
    /* Bez zapisu nema probehnout nahrada stavu kopii z JSON.parse.
       Volajici v takovem pripade aplikuje mutaci na stav v pameti. */
    if (next === current) return null;
    return writeMarketState(next, userId, explicitStorage) ? next : null;
  } catch {
    return null;
  }
}
