import { scopedStorage } from "./storageScope.js";

export const CASH_FORECAST_STORAGE_KEY = "papayai-cash-forecast-v1";

function emptyState() {
  return { asOfDate: null, openingBalances: {}, estimates: [] };
}

function resolveStorage(explicitStorage) {
  if (explicitStorage) return explicitStorage;
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

function normalizeState(state) {
  const source = state && typeof state === "object" ? state : {};
  const openingBalances = source.openingBalances && typeof source.openingBalances === "object" &&
    !Array.isArray(source.openingBalances) ? { ...source.openingBalances } : {};
  const estimates = Array.isArray(source.estimates)
    ? source.estimates.filter((estimate) => estimate && typeof estimate === "object" && !Array.isArray(estimate))
    : [];
  return {
    asOfDate: typeof source.asOfDate === "string" ? source.asOfDate : null,
    openingBalances,
    estimates,
  };
}

export function readCashForecastState(userId, explicitStorage) {
  try {
    const storage = scopedStorage(resolveStorage(explicitStorage), userId);
    const raw = storage.getItem(CASH_FORECAST_STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return emptyState();
    return normalizeState(parsed);
  } catch {
    return emptyState();
  }
}

export function writeCashForecastState(state, userId, explicitStorage) {
  try {
    const storage = scopedStorage(resolveStorage(explicitStorage), userId);
    storage.setItem(CASH_FORECAST_STORAGE_KEY, JSON.stringify(normalizeState(state)));
    return true;
  } catch {
    return false;
  }
}
