/* Vlna 20 - rozpoctove obalky (envelope budgeting) per kategorie nakladu.
   Cesky OSVC nema finance department, sam si hlida mesicni utratu. Obalka
   nastavi limit per kategorie, prepocet vuci aktualnimu mesici ukaze
   ok/warning/over driv, nez je pozde.
   Cista domena - zadny zapis ani sync. */

/* Orientacni mesicni limity v CZK pro ceskeho freelancera. Individualni,
   zatim hardcoded jako WIP limits - settings pridej pozdeji. Klice jsou
   malymi pismeny, kategorie plateb se normalizuji. */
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
