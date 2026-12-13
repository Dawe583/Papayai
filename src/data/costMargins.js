/* D110 B7 - naklady a marze zakazek. Platby spojene se zakazkou
   (payment.zakazka) rozdelene na prijmy a naklady, marze a efektivni marze
   v % nebo vuci hodinove praci. Cista domena - zadny zapis ani sync. */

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

/* Marze jedne zakazky vcetne hodinove prace. Vraci null, kdyz zakazka nema
   ani platbu ani session. hours z job.data.hours (D110 A2). */
export function jobMarginDetail(job, payments) {
  if (!job || !job.id) return null;
  const list = (Array.isArray(payments) ? payments : []).filter(
    (p) => p && !p.smazano && String(p.zakazka) === String(job.id)
  );
  let income = 0;
  let costs = 0;
  for (const p of list) {
    if (isExpense(p)) costs += czkOf(p);
    else income += czkOf(p);
  }
  const hours = num(job.data && job.data.hours);
  if (income === 0 && costs === 0 && hours === 0) return null;
  const margin = income - costs;
  return {
    income: Math.round(income * 100) / 100,
    costs: Math.round(costs * 100) / 100,
    margin: Math.round(margin * 100) / 100,
    marginPct: income > 0 ? Math.round((margin / income) * 1000) / 10 : null,
    marginPerHour: hours > 0 ? Math.round((margin / hours) * 100) / 100 : null,
  };
}

/* Agregace marginu per klient pres jeho zakazky: kdo je skutecne ziskovy.
   Zakazky bez klienta se nezapocitavaji - platby bez zakazky (obecne naklady)
   taky ne, protoze nejdou priradit. Serazeno od nejvyssiho marginu. */
export function clientMargins(clients, jobs, payments) {
  const clientList = Array.isArray(clients) ? clients : [];
  const jobList = Array.isArray(jobs) ? jobs : [];
  const jobClient = new Map();
  for (const j of jobList) {
    if (!j || !j.id) continue;
    if (j.klient) jobClient.set(String(j.id), String(j.klient));
  }
  const buckets = new Map();
  for (const p of Array.isArray(payments) ? payments : []) {
    if (!p || p.smazano) continue;
    const clientId = jobClient.get(String(p.zakazka));
    if (!clientId) continue;
    const bucket = buckets.get(clientId) || { income: 0, costs: 0 };
    if (isExpense(p)) bucket.costs += czkOf(p);
    else bucket.income += czkOf(p);
    buckets.set(clientId, bucket);
  }
  const rows = [];
  for (const c of clientList) {
    if (!c || c.smazano || !c.id) continue;
    const bucket = buckets.get(String(c.id));
    if (!bucket) continue;
    const margin = bucket.income - bucket.costs;
    rows.push({
      clientId: c.id,
      name: String(c.jmeno || c.name || "Unnamed client"),
      income: Math.round(bucket.income * 100) / 100,
      costs: Math.round(bucket.costs * 100) / 100,
      margin: Math.round(margin * 100) / 100,
      marginPct: bucket.income > 0 ? Math.round((margin / bucket.income) * 1000) / 10 : null,
    });
  }
  rows.sort((a, b) => b.margin - a.margin);
  return rows;
}

/* Category suggestion: podle historie popisu vydeju navrhne kategorii pro
   novy zaznam. Token-overlap scoring - "Adobe Creative Cloud" a "Adobe CC
   renewal" sdileji token adobe. Minimalne 1 silny token (>2 znaky) shody,
   jinak null - lepsi zadna suggest nez spatna. Kategorie z data bucketu
   nebo top-level pole, case insensitive. */
export function suggestCategory(popis, payments = []) {
  const words = String(popis || "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2);
  if (!words.length) return null;
  const scores = new Map();
  for (const p of payments || []) {
    if (!p || p.smazano) continue;
    const cat = (p.data && p.data.kategorie) || p.kategorie;
    if (!cat) continue;
    const histWords = String(p.popis || "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2);
    const overlap = words.filter((w) => histWords.includes(w)).length;
    if (!overlap) continue;
    const key = String(cat);
    scores.set(key, (scores.get(key) || 0) + overlap);
  }
  if (!scores.size) return null;
  return [...scores.entries()].sort((a, b) => b[1] - a[1])[0][0];
}


/* D-w16: danova uznatelnost nakladu pro OSVC podle zakona c. 586/1992 Sb.
   Reprezentace (pohosteni, zabava, darky pro klienty) je podle par. 25 odst. 1
   pism. j) ZDP danove NEUZNATELNA CELA - drive tu bylo 0.5 podle "internich
   pravidel firem", coz je pro danovou evidenci OSVC primo spatne a zpusobilo
   by podceneni zakladu dane (audit 2026-12). Vlastni stravovani na sluzebnich
   cestach se resi stravnym, ne uctenkami - kategorie meals tedy rovnez 0.
   Osobni spotreba 0 %. Software/hardware/doprava plne. Default 1.0. */
export const DEDUCTIBILITY_RULES = {
  software: 1.0,
  icloud: 1.0,
  hardware: 1.0,
  travel: 1.0,
  doprava: 1.0,
  meals: 0.0,
  reprezentace: 0.0,
  personal: 0.0,
  osobni: 0.0,
  other: 1.0,
  ostatni: 1.0,
};

function deductibilityRatio(kategorie) {
  const key = String(kategorie || "").trim().toLowerCase();
  if (key && key in DEDUCTIBILITY_RULES) return DEDUCTIBILITY_RULES[key];
  return 1.0;
}

/* Uznatelna cast jednoho vydaje: castka * ratio dle kategorie. Prijmy = 0. */
export function deductibleExpenseAmount(payment) {
  if (!payment || payment.smazano) return 0;
  if (!isExpense(payment)) return 0;
  const cat = (payment.data && payment.data.kategorie) || payment.kategorie || "";
  const amount = czkOf(payment) * deductibilityRatio(cat);
  return Math.round(amount * 100) / 100;
}

/* Souhrn uznatelnosti pres vsechny vydaje: total vs deductible, rozdil =
   non-deductible, plus rozpad per kategorie. */
export function deductibleExpenseSummary(payments, options) {
  const list = Array.isArray(payments) ? payments : [];
  const buckets = new Map();
  let total = 0;
  let deductible = 0;
  for (const p of list) {
    if (!p || p.smazano || !isExpense(p)) continue;
    const cat = String((p.data && p.data.kategorie) || p.kategorie || "Uncategorized");
    const amount = czkOf(p);
    const ded = Math.round(amount * deductibilityRatio(cat) * 100) / 100;
    total += amount;
    deductible += ded;
    const bucket = buckets.get(cat) || { total: 0, deductible: 0 };
    bucket.total += amount;
    bucket.deductible += ded;
    buckets.set(cat, bucket);
  }
  const round = (v) => Math.round(v * 100) / 100;
  return {
    totalExpenses: round(total),
    deductibleExpenses: round(deductible),
    nonDeductible: round(total - deductible),
    deductiblePct: total > 0 ? Math.round((deductible / total) * 1000) / 10 : null,
    byCategory: [...buckets.entries()]
      .map(([category, b]) => ({ category, total: round(b.total), deductible: round(b.deductible) }))
      .sort((a, b) => b.total - a.total),
  };
}
