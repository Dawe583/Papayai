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
  } catch {
    /* private mode - state remains in memory */
  }
}
