/* D102 - ciste helpery pro Kanban pipeline, filtrovani terminu (Tasks) a CRM LTV (Clients).
   Zadny React, zadny DOM, kompatibilni s node --test. Komentare cesky bez diakritiky. */

import { clientFinancials } from "./finance.js";
import { deadlineFields, localDate } from "./records.js";
import { parseUtcDate } from "./financeCore.js";

export const JOBS_VIEW_KEY = "papayai-jobs-view-v1";
export const JOBS_VIEW_OPTIONS = ["List", "Kanban"];

export const JOB_PHASES = [
  "Inquiry",
  "Call",
  "Proposal",
  "Deposit",
  "In build",
  "In delivery",
  "Paid",
  "Care",
];

/* 5 prehlednych Kanban sloupcu pokrvajicich vsech 8 fazi pipeline (0..7). */
export const KANBAN_COLUMNS = [
  {
    id: "discovery",
    title: "Discovery",
    phaseRange: "0-1",
    phases: [0, 1],
    targetPhase: 0,
    tone: "blue",
  },
  {
    id: "proposal",
    title: "Proposal",
    phaseRange: "2-3",
    phases: [2, 3],
    targetPhase: 2,
    tone: "cyan",
  },
  {
    id: "building",
    title: "Building",
    phaseRange: "4",
    phases: [4],
    targetPhase: 4,
    tone: "violet",
  },
  {
    id: "delivery",
    title: "Delivery",
    phaseRange: "5",
    phases: [5],
    targetPhase: 5,
    tone: "amber",
  },
  {
    id: "paid",
    title: "Paid & Done",
    phaseRange: "6-7",
    phases: [6, 7],
    targetPhase: 6,
    tone: "accent",
  },
];

export const TASK_FILTERS = [
  { id: "open", label: "All Open" },
  { id: "overdue", label: "Overdue" },
  { id: "today", label: "Due Today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "completed", label: "Completed" },
];

export const CLIENT_FILTERS = [
  { id: "all", label: "All" },
  { id: "active", label: "Active Jobs" },
  { id: "balance", label: "Open Balance" },
  { id: "completed", label: "Completed" },
];

const MS_PER_DAY = 86400000;
const FAZE_PAID = 6;

function text(value) {
  return value === null || value === undefined ? "" : String(value);
}


function diffDays(fromStr, toStr) {
  const fromDt = parseUtcDate(fromStr);
  const toDt = parseUtcDate(toStr);
  if (!fromDt || !toDt) return null;
  return Math.round((toDt.getTime() - fromDt.getTime()) / MS_PER_DAY);
}

export function readJobsView(storage = typeof localStorage !== "undefined" ? localStorage : null) {
  try {
    const saved = storage ? storage.getItem(JOBS_VIEW_KEY) : null;
    return JOBS_VIEW_OPTIONS.includes(saved) ? saved : "Kanban";
  } catch {
    return "Kanban";
  }
}

export function writeJobsView(view, storage = typeof localStorage !== "undefined" ? localStorage : null) {
  const next = JOBS_VIEW_OPTIONS.includes(view) ? view : "Kanban";
  try {
    if (storage) storage.setItem(JOBS_VIEW_KEY, next);
  } catch {
    /* anonymni rezim prohlizece */
  }
  return next;
}

export function normalizeJobPhase(jobOrPhase) {
  const raw =
    jobOrPhase && typeof jobOrPhase === "object" ? jobOrPhase.faze : jobOrPhase;
  const n = Number(raw);
  if (!Number.isFinite(n)) return 0;
  const rounded = Math.trunc(n);
  if (rounded < 0) return 0;
  if (rounded >= JOB_PHASES.length) return JOB_PHASES.length - 1;
  return rounded;
}

export function phaseLabel(jobOrPhase, phases = JOB_PHASES) {
  const idx = normalizeJobPhase(jobOrPhase);
  return (Array.isArray(phases) && phases[idx]) || JOB_PHASES[idx] || "Inquiry";
}

export function columnForPhase(phase) {
  const p = normalizeJobPhase(phase);
  return (
    KANBAN_COLUMNS.find((col) => col.phases.includes(p)) || KANBAN_COLUMNS[0]
  );
}

export function nextColumnForPhase(phase) {
  const current = columnForPhase(phase);
  const idx = KANBAN_COLUMNS.findIndex((col) => col.id === current.id);
  if (idx < 0 || idx >= KANBAN_COLUMNS.length - 1) return null;
  return KANBAN_COLUMNS[idx + 1];
}

export function nextStageTargetPhase(phase) {
  const next = nextColumnForPhase(phase);
  return next ? next.targetPhase : null;
}

/* Vyhodnoti stav terminu zakazky pro varovny chip na Kanban karte. */
export function jobDeadlineState(job, todayStr = localDate()) {
  if (!job || typeof job !== "object") return null;
  const rawDate = text(job.termin).slice(0, 10);
  if (!parseUtcDate(rawDate)) return null;

  const today = parseUtcDate(todayStr) ? text(todayStr).slice(0, 10) : localDate();
  const phase = normalizeJobPhase(job);
  if (phase >= FAZE_PAID) {
    return {
      date: rawDate,
      status: "done",
      daysUntil: null,
      label: rawDate,
    };
  }

  const daysUntil = diffDays(today, rawDate);
  if (daysUntil === null) return null;
  if (daysUntil < 0) {
    return {
      date: rawDate,
      status: "overdue",
      daysUntil,
      label: "Overdue " + rawDate,
    };
  }
  if (daysUntil === 0) {
    return {
      date: rawDate,
      status: "today",
      daysUntil: 0,
      label: "Due today",
    };
  }
  if (daysUntil <= 3) {
    return {
      date: rawDate,
      status: "soon",
      daysUntil,
      label: "Due in " + daysUntil + "d",
    };
  }
  return {
    date: rawDate,
    status: "upcoming",
    daysUntil,
    label: rawDate,
  };
}
/* Auto-advance zakazky do faze Paid po uhrazeni faktury. Vrati patch
   { faze: FAZE_PAID } kdyz vsechny faktury napojene na zakazku jsou
   zaplacene a zakazka jeste neni v Paid/Care fazi. Jinak null.
   Faktura je napojena pres invoice.zakazka nebo invoice.data.zakazka,
   coz je id zakazky (jobs). Zaplacenost: stav paid/zaplaceno nebo
   vyplnene datum zaplaceno/paidAt - stejna logika jako ve finance.js. */
function invoiceLinkedJobId(invoice) {
  if (!invoice || typeof invoice !== "object") return "";
  const direct = text(invoice.zakazka);
  if (direct) return direct;
  const nested = invoice.data && typeof invoice.data === "object" ? invoice.data.zakazka : "";
  return text(nested);
}

function invoiceIsPaid(invoice) {
  if (!invoice || typeof invoice !== "object") return false;
  const status = text(invoice.stav || invoice.status || "").toLowerCase();
  if (status === "paid" || status === "zaplaceno") return true;
  if (status === "unpaid" || status === "nezaplaceno") return false;
  return Boolean(invoice.zaplaceno || invoice.paidAt);
}

export function jobAutoAdvancePatch(job, invoices = []) {
  if (!job || typeof job !== "object") return null;
  if (!job.id) return null;
  const phase = normalizeJobPhase(job);
  if (phase >= FAZE_PAID) return null;
  const linked = (Array.isArray(invoices) ? invoices : []).filter(
    (inv) => invoiceLinkedJobId(inv) === String(job.id)
  );
  if (linked.length === 0) return null;
  if (!linked.every(invoiceIsPaid)) return null;
  /* Zalohova faktura nesmi posunout zakazku do Paid: zaplacena zaloha
     znamena zahajeni prace, ne dokonceni. Posun povolen jen kdyz existuje
     aspon jedna nezalohova (finalni/bezna) faktura - jinak by zakazka
     skocila do faze Paid jeste pred zahajenim (vlna 43 dogfooding). */
  const hasNonDeposit = linked.some((inv) => !(inv && inv.data && inv.data.deposit));
  if (!hasNonDeposit) return null;
  return { faze: FAZE_PAID };
}


/* Rozdeli zive zakazky do 5 Kanban sloupcu se soucty cen a pocty. */
export function groupJobsIntoKanban(jobs = []) {
  const buckets = KANBAN_COLUMNS.map((col) => ({
    ...col,
    jobs: [],
    count: 0,
    totalValue: 0,
    pricedCount: 0,
  }));
  const byId = new Map(buckets.map((b) => [b.id, b]));

  const list = Array.isArray(jobs) ? jobs : [];
  for (const job of list) {
    if (!job || job.smazano) continue;
    const col = columnForPhase(job);
    const bucket = byId.get(col.id);
    if (!bucket) continue;
    bucket.jobs.push(job);
    bucket.count += 1;
    const rawPrice = job.cena;
    if (rawPrice !== null && rawPrice !== undefined && rawPrice !== "") {
      const price = Number(rawPrice);
      if (Number.isFinite(price) && price >= 0) {
        bucket.totalValue += price;
        bucket.pricedCount += 1;
      }
    }
  }

  return buckets;
}

/* --- Pomocne funkce pro Tasks (Deadlines) --- */

function deadlineDate(task) {
  const raw = task && (task.deadline || task.termin);
  const sliced = raw ? String(raw).slice(0, 10) : "";
  return parseUtcDate(sliced) ? sliced : "";
}

export function sortDeadlines(a, b) {
  const ha = Boolean(a && a.hotovo);
  const hb = Boolean(b && b.hotovo);
  if (ha !== hb) return ha ? 1 : -1;
  const da = deadlineDate(a);
  const db = deadlineDate(b);
  if (da && db && da !== db) return da < db ? -1 : 1;
  if (da && !db) return -1;
  if (!da && db) return 1;
  const pa = Number(a && a.priorita) || 99;
  const pb = Number(b && b.priorita) || 99;
  return pa - pb;
}

export function classifyDeadline(task, todayStr = localDate()) {
  if (!task || typeof task !== "object") return "open";
  if (task.hotovo) return "completed";
  const today = parseUtcDate(todayStr) ? text(todayStr).slice(0, 10) : localDate();
  const due = deadlineDate(task);
  if (!due) return "nodate";
  if (due < today) return "overdue";
  if (due === today) return "today";
  return "upcoming";
}

export function countDeadlineFilters(deadlines = [], todayStr = localDate()) {
  const counts = {
    open: 0,
    overdue: 0,
    today: 0,
    upcoming: 0,
    completed: 0,
  };
  const list = Array.isArray(deadlines) ? deadlines : [];
  for (const item of list) {
    if (!item || item.smazano) continue;
    const kind = classifyDeadline(item, todayStr);
    if (kind === "completed") {
      counts.completed += 1;
    } else {
      counts.open += 1;
      if (kind === "overdue") counts.overdue += 1;
      else if (kind === "today") counts.today += 1;
      else if (kind === "upcoming") counts.upcoming += 1;
    }
  }
  return counts;
}

export function filterDeadlines(deadlines = [], filterId = "open", todayStr = localDate()) {
  const list = Array.isArray(deadlines) ? deadlines.filter((d) => d && !d.smazano) : [];
  const sorted = [...list].sort(sortDeadlines);
  if (filterId === "completed") return sorted.filter((d) => Boolean(d.hotovo));
  if (filterId === "overdue") {
    return sorted.filter((d) => classifyDeadline(d, todayStr) === "overdue");
  }
  if (filterId === "today") {
    return sorted.filter((d) => classifyDeadline(d, todayStr) === "today");
  }
  if (filterId === "upcoming") {
    return sorted.filter((d) => classifyDeadline(d, todayStr) === "upcoming");
  }
  return sorted.filter((d) => !d.hotovo);
}

/* Pripravi cisty payload pro 1-sekundove Quick-Add zadani terminu. */
export function quickDeadlinePayload(rawTitle, rawDueDate = "") {
  const title = text(rawTitle).trim();
  if (!title) return null;
  const due = text(rawDueDate).trim();
  if (due !== "" && !parseUtcDate(due)) return null;
  return deadlineFields({
    text: title,
    deadline: due,
    hotovo: false,
  });
}

/* --- Pomocne funkce pro Clients CRM & LTV Health --- */

export function enrichClientsWithHealth(clients = [], jobs = [], invoices = [], payments = []) {
  const list = Array.isArray(clients) ? clients.filter((c) => c && !c.smazano) : [];
  return list.map((client) => {
    const fin = clientFinancials(client, jobs, invoices, payments);
    const hasActiveJobs = fin.activeJobCount > 0;
    const hasOpenBalance = fin.unpaidTotal > 0;
    const isCompleted = fin.jobCount > 0 && fin.activeJobCount === 0 && fin.unpaidTotal === 0;
    return {
      client,
      financials: fin,
      health: {
        hasActiveJobs,
        hasOpenBalance,
        isCompleted,
      },
    };
  });
}

export function countClientFilters(enrichedClients = []) {
  const counts = {
    all: 0,
    active: 0,
    balance: 0,
    completed: 0,
  };
  const list = Array.isArray(enrichedClients) ? enrichedClients : [];
  for (const row of list) {
    if (!row || !row.client) continue;
    counts.all += 1;
    if (row.health.hasActiveJobs) counts.active += 1;
    if (row.health.hasOpenBalance) counts.balance += 1;
    if (row.health.isCompleted) counts.completed += 1;
  }
  return counts;
}

export function filterClients(enrichedClients = [], filterId = "all", searchQuery = "") {
  const list = Array.isArray(enrichedClients) ? enrichedClients : [];
  const query = text(searchQuery).trim().toLowerCase();

  return list.filter((row) => {
    if (!row || !row.client) return false;
    if (filterId === "active" && !row.health.hasActiveJobs) return false;
    if (filterId === "balance" && !row.health.hasOpenBalance) return false;
    if (filterId === "completed" && !row.health.isCompleted) return false;

    if (!query) return true;
    const c = row.client;
    const fields = [
      c.name,
      c.jmeno,
      c.contact,
      c.kontakt,
      c.city,
      c.mesto,
      c.email,
      c.mail,
      c.data && c.data.email,
    ];
    return fields.some((val) => text(val).toLowerCase().includes(query));
  });
}

/* WIP limits per faze: pomaha udrzet focus, freelancer si nenatrhne 20 zakazek
   do faze In build. Vstup limits je mapovani cislo faze -> max pocet zakazek.
   Faze bez limitu hlasi status 'ok' a limit null. Smazane zakazky se nepocitaji.
   Vystup: { [phase]: { count, limit, status }, violations: [...] } kde status
   je 'ok' | 'at-limit' | 'over-limit' a violations jsou cisla fazi nad limitem. */
export function wipLimitStatus(jobs = [], phases = JOB_PHASES, limits = {}) {
  const counts = {};
  const list = Array.isArray(jobs) ? jobs : [];
  for (const job of list) {
    if (!job || job.smazano) continue;
    const p = normalizeJobPhase(job);
    counts[p] = (counts[p] || 0) + 1;
  }

  const lim = limits && typeof limits === "object" ? limits : {};
  const out = {};
  const len = Array.isArray(phases) && phases.length ? phases.length : JOB_PHASES.length;
  const violations = [];
  for (let p = 0; p < len; p += 1) {
    const count = counts[p] || 0;
    const rawLimit = lim[p];
    const limit = Number.isFinite(Number(rawLimit)) && Number(rawLimit) > 0 ? Math.trunc(Number(rawLimit)) : null;
    let status = "ok";
    if (limit !== null) {
      if (count > limit) status = "over-limit";
      else if (count === limit) status = "at-limit";
    }
    out[p] = { count, limit, status };
    if (status === "over-limit") violations.push(p);
  }
  out.violations = violations;
  return out;
}

/* Agregace WIP stavu fazi do 5 Kanban sloupcu: limit sloupce je soucet limitu
   jeho fazi; bez limitu je null a status vzdy 'ok'. */
export function wipLimitStatusByColumn(jobs = [], limits = {}) {
  const perPhase = wipLimitStatus(jobs, JOB_PHASES, limits);
  return KANBAN_COLUMNS.map((col) => {
    let count = 0;
    let limit = 0;
    let hasLimit = false;
    for (const p of col.phases) {
      const row = perPhase[p] || { count: 0, limit: null };
      count += row.count;
      if (row.limit !== null) {
        hasLimit = true;
        limit += row.limit;
      }
    }
    let status = "ok";
    if (hasLimit) {
      if (count > limit) status = "over-limit";
      else if (count === limit) status = "at-limit";
    }
    return {
      id: col.id,
      title: col.title,
      count,
      limit: hasLimit ? limit : null,
      status,
    };
  });
}
