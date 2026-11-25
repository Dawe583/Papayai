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

export const FORECAST_BASELINE_STORAGE_KEY = "papayai-cash-forecast-baseline-v1";

function normalizeBaseline(state) {
  if (!state || typeof state !== "object" || Array.isArray(state)) return null;
  if (typeof state.asOfDate !== "string" || !Array.isArray(state.weeks)) return null;
  return {
    savedAt: typeof state.savedAt === "string" ? state.savedAt : null,
    asOfDate: state.asOfDate,
    openingBalances:
      state.openingBalances && typeof state.openingBalances === "object" && !Array.isArray(state.openingBalances)
        ? { ...state.openingBalances }
        : {},
    weeks: state.weeks,
  };
}

export function readForecastBaseline(userId, explicitStorage) {
  try {
    const storage = scopedStorage(resolveStorage(explicitStorage), userId);
    const raw = storage.getItem(FORECAST_BASELINE_STORAGE_KEY);
    if (!raw) return null;
    return normalizeBaseline(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeForecastBaseline(baseline, userId, explicitStorage) {
  try {
    const normalized = normalizeBaseline(baseline);
    if (!normalized) return false;
    const storage = scopedStorage(resolveStorage(explicitStorage), userId);
    storage.setItem(FORECAST_BASELINE_STORAGE_KEY, JSON.stringify(normalized));
    return true;
  } catch {
    return false;
  }
}

export function deleteForecastBaseline(userId, explicitStorage) {
  try {
    const storage = scopedStorage(resolveStorage(explicitStorage), userId);
    storage.removeItem(FORECAST_BASELINE_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
