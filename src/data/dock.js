/* D105 - Konfigurace spodniho mobilniho doku (4 libovolne obrazovky kolem Menu).
   Cista logika kompatibilni s node --test. Komentare cesky bez diakritiky, jen ASCII. */

export const DOCK_KEY = "papayai-dock-v1";
export const DOCK_EVENT = "papayai-dock-change";
const DOCK_SLOT_COUNT = 4;

export const DEFAULT_DOCK = Object.freeze([
  "dashboard",
  "jobs",
  "cash",
  "markets",
]);

export const DOCK_SCREENS = Object.freeze([
  { key: "dashboard", label: "Home", fullLabel: "Dashboard" },
  { key: "growth", label: "Growth", fullLabel: "Growth" },
  { key: "jobs", label: "Jobs", fullLabel: "Jobs" },
  { key: "tasks", label: "Tasks", fullLabel: "Tasks" },
  { key: "clients", label: "Clients", fullLabel: "Clients" },
  { key: "activity", label: "Activity", fullLabel: "Activity" },
  { key: "documents", label: "Docs", fullLabel: "Documents" },
  { key: "tax", label: "Tax", fullLabel: "Tax hub" },
  { key: "cash", label: "Cash", fullLabel: "Cash" },
  { key: "expenses", label: "Costs", fullLabel: "Expenses" },
  { key: "collections", label: "Collect", fullLabel: "Collections" },
  { key: "assets", label: "Assets", fullLabel: "Assets" },
  { key: "insights", label: "Insights", fullLabel: "Insights" },
  { key: "markets", label: "Markets", fullLabel: "Markets" },
  { key: "portfolio", label: "Portfolio", fullLabel: "Portfolio" },
  { key: "trends", label: "Trends", fullLabel: "Trends" },
  { key: "screener", label: "Screen", fullLabel: "Screener" },
  { key: "compare", label: "Compare", fullLabel: "Compare" },
  { key: "converter", label: "Convert", fullLabel: "Converter" },
  { key: "watchlist", label: "Watchlist", fullLabel: "Watchlist" },
  { key: "search", label: "Search", fullLabel: "Search" },
  { key: "settings", label: "Settings", fullLabel: "Settings" },
]);

const SCREEN_BY_KEY = new Map(DOCK_SCREENS.map((item) => [item.key, item]));

export function getDockScreenMeta(key) {
  return SCREEN_BY_KEY.get(key) || null;
}

/* Normalizuje pole na presne 4 unikatni platne obrazovky. */
export function normalizeDock(raw) {
  const input = Array.isArray(raw) ? raw : [];
  const next = [];
  const seen = new Set();

  for (const item of input) {
    const key = typeof item === "string" ? item.trim() : "";
    if (!key || !SCREEN_BY_KEY.has(key) || seen.has(key)) continue;
    seen.add(key);
    next.push(key);
    if (next.length === DOCK_SLOT_COUNT) return next;
  }

  for (const fallback of DEFAULT_DOCK) {
    if (seen.has(fallback)) continue;
    seen.add(fallback);
    next.push(fallback);
    if (next.length === DOCK_SLOT_COUNT) return next;
  }

  for (const screen of DOCK_SCREENS) {
    if (seen.has(screen.key)) continue;
    seen.add(screen.key);
    next.push(screen.key);
    if (next.length === DOCK_SLOT_COUNT) break;
  }

  return next;
}

function defaultStorage() {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

function defaultEventTarget() {
  return typeof window !== "undefined" ? window : null;
}

export function readDock(storage = defaultStorage()) {
  if (!storage) return [...DEFAULT_DOCK];
  try {
    const raw = storage.getItem(DOCK_KEY);
    if (!raw) return [...DEFAULT_DOCK];
    const parsed = JSON.parse(raw);
    return normalizeDock(parsed);
  } catch {
    return [...DEFAULT_DOCK];
  }
}

function emitDockChange(next, target) {
  if (!target || typeof target.dispatchEvent !== "function") return;
  try {
    if (typeof CustomEvent === "function") {
      target.dispatchEvent(new CustomEvent(DOCK_EVENT, { detail: next }));
      return;
    }
    if (typeof Event === "function") {
      target.dispatchEvent(new Event(DOCK_EVENT));
    }
  } catch {
    /* prostredi bez DOM eventu */
  }
}

export function writeDock(
  keys,
  storage = defaultStorage(),
  eventTarget = defaultEventTarget()
) {
  const next = normalizeDock(keys);
  try {
    if (storage) {
      storage.setItem(DOCK_KEY, JSON.stringify(next));
    }
  } catch {
    /* anonymni rezim prohlizece */
  }
  emitDockChange(next, eventTarget);
  return next;
}

export function resetDock(
  storage = defaultStorage(),
  eventTarget = defaultEventTarget()
) {
  return writeDock([...DEFAULT_DOCK], storage, eventTarget);
}

/* Nastavi obrazovku na dany slot (0..3). Pokud uz je jinde, vymeni pozice. */
export function setDockSlot(currentKeys, slotIndex, screenKey) {
  const current = normalizeDock(currentKeys);
  const idx = Number(slotIndex);
  if (!Number.isInteger(idx) || idx < 0 || idx >= DOCK_SLOT_COUNT) return current;
  if (!SCREEN_BY_KEY.has(screenKey)) return current;

  const next = [...current];
  const existingIdx = next.indexOf(screenKey);
  if (existingIdx === idx) return current;
  if (existingIdx !== -1) {
    next[existingIdx] = next[idx];
  }
  next[idx] = screenKey;
  return normalizeDock(next);
}

export function isDefaultDock(keys) {
  const current = normalizeDock(keys);
  return DEFAULT_DOCK.every((key, idx) => current[idx] === key);
}
