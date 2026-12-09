/* Vlna 20 - rozpoctove obalky (envelope budgeting) per kategorie nakladu.
   Cesky OSVC nema finance department, sam si hlida mesicni utratu. Obalka
   nastavi limit per kategorie, prepocet vuci aktualnimu mesici ukaze
   ok/warning/over driv, nez je pozde.
   Vypocet budgetStatus je cisty; vlastni limity se ukladaji sparse
   (jen prepsane kategorie) do per-user localStorage a pri cteni se
   merguji s defaulty. */
import { scopedStorage } from "./storageScope.js";

/* Per-user storage klic pro sparse prepisy rozpoctu a udalost zmeny,
   na kterou reaguje nastaveni i wiring v Insights. */
export const BUDGET_STORAGE_KEY = "papayai-budgets-v1";
export const BUDGETS_EVENT = "papayai-budgets-change";

/* Horni mez jednoho mesicniho limitu - max 7 cislic v CZK, vic je preklep. */
export const MAX_BUDGET_LIMIT = 9999999;

/* Orientacni mesicni limity v CZK pro ceskeho freelancera. Individualni
   prepisy se ukladaji v Settings; klice jsou malymi pismeny, kategorie
   plateb se normalizuji. */
export const DEFAULT_BUDGETS = {
  software: 2000,
  hardware: 8000,
  travel: 5000,
  meals: 3000,
  other: 5000,
};

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function isExpense(row) {
  const typ = String(
    (row && (row.druh || row.typ || row.type)) || (row && row.data && row.data.typ) || ""
  ).toLowerCase();
  if (["expense", "out", "vydaj", "naklad", "debit"].includes(typ)) return true;
  if (["income", "in", "prijem", "credit"].includes(typ)) return false;
  return num(row && row.castka) < 0;
}

function czkOf(row) {
  if (row && row.data && typeof row.data.castkaCzk === "number") return row.data.castkaCzk;
  return Math.abs(num(row && row.castka));
}

/* Kategorie z obalky record.data s fallbackem na legacy top-level,
   normalizovana malymi pismeny proti klicum rozpoctu. */
function categoryOf(row) {
  const cat = (row && row.data && row.data.kategorie) || (row && row.kategorie) || "";
  return String(cat).trim().toLowerCase() || "other";
}

function dateOf(row) {
  const v = row.date || row.datum || row.zaplaceno || row.paidAt ||
    (row && row.data && (row.data.date || row.data.datum));
  return v ? String(v).slice(0, 10) : "";
}

/* Klic mesice RRRR-MM z today (lokalne). */
function monthKey(d) {
  return String(d.getFullYear()) + "-" + String(d.getMonth() + 1).padStart(2, "0");
}

/* Stav obalek pro aktualni mesic. Payments = vsechny platby, filtruje se
   samo na vydaje mesice z options.today. Budgety mimo DEFAULT se prictou
   do celkoveho limitu ale kategorie bez obalky se hlida nema. */
export function budgetStatus(payments, options) {
  const opts = options || {};
  const budgets = opts.budgets || DEFAULT_BUDGETS;
  const today = opts.today instanceof Date ? opts.today : new Date();
  const month = monthKey(today);

  const spent = new Map();
  for (const p of Array.isArray(payments) ? payments : []) {
    if (!p || p.smazano) continue;
    if (!isExpense(p)) continue;
    if (dateOf(p).slice(0, 7) !== month) continue;
    const cat = categoryOf(p);
    spent.set(cat, (spent.get(cat) || 0) + czkOf(p));
  }

  const byCategory = {};
  let totalSpent = 0;
  let totalBudget = 0;
  let overBudgetCount = 0;
  let worstCategory = null;
  let worstUtilization = -1;

  const cats = new Set([...Object.keys(budgets), ...spent.keys()]);
  for (const cat of cats) {
    const budget = num(budgets[cat]);
    const amount = Math.round((spent.get(cat) || 0) * 100) / 100;
    const utilization = budget > 0 ? Math.round((amount / budget) * 100) : (amount > 0 ? 999 : 0);
    const status = utilization > 100 ? "over" : utilization > 80 ? "warning" : "ok";
    byCategory[cat] = { budget, spent: amount, utilization, status };
    totalSpent += amount;
    totalBudget += budget;
    if (status === "over") overBudgetCount += 1;
    if (utilization > worstUtilization) {
      worstUtilization = utilization;
      worstCategory = cat;
    }
  }

  totalSpent = Math.round(totalSpent * 100) / 100;
  return {
    byCategory,
    totalSpent,
    totalBudget,
    overBudgetCount,
    worstCategory: worstUtilization > 0 ? worstCategory : null,
  };
}

/* ---------- persist vlastnich rozpoctu (sparse prepisy defaultu) ---------- */

function resolveStorage(explicitStorage) {
  if (explicitStorage) return explicitStorage;
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

function emitBudgetsChange(merged, explicitTarget) {
  const target = explicitTarget || (typeof window !== "undefined" ? window : null);
  if (!target || typeof target.dispatchEvent !== "function") return;
  try {
    const evt =
      typeof CustomEvent === "function"
        ? new CustomEvent(BUDGETS_EVENT, { detail: merged })
        : { type: BUDGETS_EVENT, detail: merged };
    target.dispatchEvent(evt);
  } catch {
    /* prostredi bez Event konstruktoru - persist probehl i tak */
  }
}

/* Validace a normalizace jednoho mesicniho limitu: cele cislo v CZK,
   0 az MAX_BUDGET_LIMIT. Cokoli jineho (NaN, zaporne, nekonecno, prazdny
   retezec, presah) vraci null - takova hodnota se nikdy neuklada. */
export function normalizeBudgetValue(raw) {
  if (raw === null || raw === undefined) return null;
  const text = String(raw).trim();
  if (text === "") return null;
  const n = Number(text);
  if (!Number.isFinite(n) || n < 0 || n > MAX_BUDGET_LIMIT) return null;
  return Math.round(n);
}

/* Ocisti sparse mapu prepisu: jen zname kategorie z DEFAULT_BUDGETS,
   jen validni hodnoty, hodnoty shodne s defaultem se zahazuji - sparse
   princip rika, ze prepis je jen skutecna odchylka. */
function cleanOverrides(input) {
  const out = {};
  if (!input || typeof input !== "object") return out;
  for (const key of Object.keys(DEFAULT_BUDGETS)) {
    if (!(key in input)) continue;
    const value = normalizeBudgetValue(input[key]);
    if (value === null) continue;
    if (value === DEFAULT_BUDGETS[key]) continue;
    out[key] = value;
  }
  return out;
}

/* Cte sparse prepisy z per-user localStorage. Poskozeny JSON, nezname
   kategorie i nevalidni hodnoty se tise zahazuji. */
export function readBudgetOverrides(userId, explicitStorage) {
  const storage = scopedStorage(resolveStorage(explicitStorage), userId);
  if (!storage || typeof storage.getItem !== "function") return {};
  try {
    const raw = storage.getItem(BUDGET_STORAGE_KEY);
    if (!raw) return {};
    return cleanOverrides(JSON.parse(raw));
  } catch {
    return {};
  }
}

/* Merzovane rozpocty pro vypocet: defaulty + validni prepisy. Vraci
   plnou mapu vsech kategorii, primy vstup pro budgetStatus. */
export function readBudgets(userId, explicitStorage) {
  return { ...DEFAULT_BUDGETS, ...readBudgetOverrides(userId, explicitStorage) };
}

/* Zapis kompletni sady prepisu najednou (formular v Settings odesila
   vsechny kategorie). Uklada se jen ocisteny sparse tvar; zapisuje se
   i prazdny objekt, aby se drivejsi prepisy smazaly. Vraci merged
   rozpocty po zapisu. */
export function writeBudgetOverrides(overrides, userId, explicitStorage, explicitTarget) {
  const storage = scopedStorage(resolveStorage(explicitStorage), userId);
  const clean = cleanOverrides(overrides);
  if (storage && typeof storage.setItem === "function") {
    try {
      storage.setItem(BUDGET_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      /* soukromy rezim - zustane jen v pameti tabu */
    }
  }
  const merged = { ...DEFAULT_BUDGETS, ...clean };
  emitBudgetsChange(merged, explicitTarget);
  return merged;
}

/* Transakcni zapis jedne kategorie: nejdriv se prectou cerstve prepisy,
   mutace se aplikuje a zapise zpet - vzdalene zmeny jine kategorie se
   nemazou (stejny duvod jako merge-on-write v central store). Hodnota
   null/undefined znamena reset kategorie na default. Neznamou kategorii
   ci nevalidni hodnotu ignoruje a vraci aktualni merged stav. */
export function writeBudgetOverride(category, rawValue, userId, explicitStorage, explicitTarget) {
  const cat = String(category || "").trim().toLowerCase();
  if (!(cat in DEFAULT_BUDGETS)) {
    return readBudgets(userId, explicitStorage);
  }
  const current = readBudgetOverrides(userId, explicitStorage);
  if (rawValue === null || rawValue === undefined) {
    delete current[cat];
  } else {
    const value = normalizeBudgetValue(rawValue);
    if (value === null) {
      return { ...DEFAULT_BUDGETS, ...current };
    }
    if (value === DEFAULT_BUDGETS[cat]) {
      delete current[cat];
    } else {
      current[cat] = value;
    }
  }
  return writeBudgetOverrides(current, userId, explicitStorage, explicitTarget);
}

/* Reset vsech prepisu - kategorie se vrati na defaultni limity. */
export function resetBudgetOverrides(userId, explicitStorage, explicitTarget) {
  const storage = scopedStorage(resolveStorage(explicitStorage), userId);
  if (storage && typeof storage.removeItem === "function") {
    try {
      storage.removeItem(BUDGET_STORAGE_KEY);
    } catch {
      /* soukromy rezim */
    }
  }
  const merged = { ...DEFAULT_BUDGETS };
  emitBudgetsChange(merged, explicitTarget);
  return merged;
}
