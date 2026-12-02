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

/* Vlna 37 audit - cross-tab data loss: forecast write byl plny snapshot
   pameti tabu. Fix: openingBalances se merguji per-key a estimates per-id
   proti aktualne ulozenemu stavu. Radek odhadnuty v druhem tabu prezije;
   konflikt tehoz klice/id vyhrava lokalni (cerstvejsi) verze - write je
   reakce na uzivateluv akt v tomto tabu. */
function mergeForecastStates(local, stored) {
  const next = normalizeState(local);
  const base = stored && typeof stored === "object" ? stored : {};
  const storedBalances = base.openingBalances && typeof base.openingBalances === "object" &&
    !Array.isArray(base.openingBalances) ? base.openingBalances : {};
  next.openingBalances = { ...storedBalances, ...next.openingBalances };
  const storedEstimates = Array.isArray(base.estimates) ? base.estimates : [];
  const seen = new Set();
  for (const estimate of next.estimates) {
    if (estimate && estimate.id != null) seen.add(String(estimate.id));
  }
  const mergedEstimates = [...next.estimates];
  for (const estimate of storedEstimates) {
    if (!estimate || estimate.id == null || seen.has(String(estimate.id))) continue;
    mergedEstimates.push(estimate);
  }
  next.estimates = mergedEstimates;
  return next;
}
export function writeCashForecastState(state, userId, explicitStorage) {
  try {
    const storage = scopedStorage(resolveStorage(explicitStorage), userId);
    let stored = null;
    try {
      const raw = storage.getItem(CASH_FORECAST_STORAGE_KEY);
      if (raw) stored = JSON.parse(raw);
    } catch {
      stored = null;
    }
    storage.setItem(CASH_FORECAST_STORAGE_KEY, JSON.stringify(mergeForecastStates(state, stored)));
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

/* Ciste funkce pro praci s manualnimi odhady (estimates) v ulozenem state. */

export function validateEstimate(estimate) {
  if (!estimate || typeof estimate !== "object" || Array.isArray(estimate)) return false;
  if (typeof estimate.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(estimate.date)) return false;
  const parsed = new Date(`${estimate.date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== estimate.date) return false;
  const amount = Number(estimate.amount);
  if (!Number.isFinite(amount) || amount === 0) return false;
  if (typeof estimate.currency !== "string" || !/^[A-Za-z]{3}$/.test(estimate.currency)) return false;
  if (!["income", "expense"].includes(estimate.direction)) return false;
  return true;
}

function normalizeEstimate(estimate) {
  return {
    ...estimate,
    amount: Number(estimate.amount),
    currency: String(estimate.currency).toUpperCase(),
  };
}

/* Vrati nove pole nebo null pri nevalidnim odhadu; nic nemutuje. */
export function addEstimate(estimates, estimate) {
  if (!validateEstimate(estimate)) return null;
  const list = Array.isArray(estimates) ? estimates : [];
  const withId = estimate.id
    ? estimate
    : { ...estimate, id: `estimate-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` };
  return [...list, normalizeEstimate(withId)];
}

export function updateEstimate(estimates, id, patch) {
  const list = Array.isArray(estimates) ? estimates : [];
  const index = list.findIndex((estimate) => estimate && estimate.id === id);
  if (index === -1) return null;
  const merged = normalizeEstimate({ ...list[index], ...patch, id });
  if (!validateEstimate(merged)) return null;
  const next = list.slice();
  next[index] = merged;
  return next;
}

export function removeEstimate(estimates, id) {
  const list = Array.isArray(estimates) ? estimates : [];
  if (!list.some((estimate) => estimate && estimate.id === id)) return list.slice();
  return list.filter((estimate) => estimate && estimate.id !== id);
}
