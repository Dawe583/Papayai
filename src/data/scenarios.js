/* D103 - cista logika 12-mesicniho Runway Simulatoru a Attention Feedu.
   Vsechna cisla jen ze skutecnych dat, zadne vedlejsi ucinky, pouze ASCII. */

import { localDate } from "./records.js";
import { money } from "./format.js";

const MS_PER_DAY = 86400000;
const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export const PIPELINE_PHASE_WEIGHTS = Object.freeze({
  0: 0.15,
  1: 0.25,
  2: 0.4,
  3: 0.6,
  4: 0.75,
  5: 0.9,
  6: 0.95,
});

function seznam(arr) {
  return Array.isArray(arr) ? arr : [];
}

function aktivni(arr) {
  return seznam(arr).filter((row) => row && !row.smazano);
}

function pole(rad, ...klice) {
  for (const klic of klice) {
    const hodnota = rad && rad[klic];
    if (hodnota !== null && hodnota !== undefined && hodnota !== "") return hodnota;
  }
  return "";
}

function text(hodnota) {
  return hodnota === null || hodnota === undefined ? "" : String(hodnota);
}

function finiteNum(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function castka(rad) {
  return finiteNum(pole(rad, "castka", "amount"), 0);
}

function jeVydaj(rad) {
  const typ = text(
    pole(rad, "druh", "typ", "type", "kind") || (rad && rad.data && rad.data.typ)
  ).toLowerCase();
  if (["expense", "out", "vydaj", "naklad", "debit"].includes(typ)) return true;
  if (["income", "in", "prijem", "credit"].includes(typ)) return false;
  return castka(rad) < 0;
}

function datumPlatby(rad) {
  const hodnota = pole(rad, "zaplaceno", "datum", "date", "vystaveno", "paidAt");
  return hodnota ? String(hodnota).slice(0, 10) : "";
}

function jeZaplacenaFaktura(rad) {
  const status = text(pole(rad, "stav", "status")).toLowerCase();
  if (status === "paid" || status === "zaplaceno") return true;
  if (status === "unpaid" || status === "nezaplaceno") return false;
  return Boolean(pole(rad, "zaplaceno", "paidAt"));
}

function datumSplatnosti(rad) {
  const hodnota = pole(rad, "splatnost", "dueDate", "due");
  return hodnota ? String(hodnota).slice(0, 10) : "";
}

function parseUtcDate(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text(ymd).slice(0, 10));
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== mo - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

function diffCalendarDays(fromStr, toStr) {
  const fromDt = parseUtcDate(fromStr);
  const toDt = parseUtcDate(toStr);
  if (!fromDt || !toDt) return null;
  return Math.round((toDt.getTime() - fromDt.getTime()) / MS_PER_DAY);
}

function monthMetaForOffset(todayStr, offsetZeroBased) {
  const dt = parseUtcDate(todayStr) || new Date();
  const baseYear = dt.getUTCFullYear();
  const baseMonth = dt.getUTCMonth();
  const target = new Date(Date.UTC(baseYear, baseMonth + offsetZeroBased + 1, 1));
  const year = target.getUTCFullYear();
  const monthIdx = target.getUTCMonth();
  const shortYear = String(year).slice(2);
  return {
    dateKey: String(year) + "-" + String(monthIdx + 1).padStart(2, "0"),
    monthLabel: MONTH_NAMES[monthIdx] + " " + shortYear,
    shortLabel: "M" + (offsetZeroBased + 1),
  };
}

function buildCurve(monthCount, startCash, inflows, burn, todayStr) {
  const points = [];
  let cash = startCash;
  let zeroCashMonth = null;

  for (let i = 0; i < monthCount; i += 1) {
    const inflow = Math.round(inflows[i] || 0);
    const outflow = Math.round(burn);
    cash = Math.round(cash + inflow - outflow);
    if (zeroCashMonth === null && cash <= 0) {
      zeroCashMonth = i + 1;
    }
    const meta = monthMetaForOffset(todayStr, i);
    points.push({
      month: i + 1,
      shortLabel: meta.shortLabel,
      monthLabel: meta.monthLabel,
      dateKey: meta.dateKey,
      inflow,
      outflow,
      cash,
    });
  }

  const endingCash = points.length > 0 ? points[points.length - 1].cash : startCash;
  return {
    points,
    endingCash,
    zeroCashMonth,
  };
}

/* Odvozuje vychozi hotovost a prumerny mesicni burn z poslednich 3 mesicu plateb. */
export function deriveRunwayBaseline(payments = [], todayArg = undefined) {
  const todayStr = parseUtcDate(todayArg) ? String(todayArg).slice(0, 10) : localDate();
  const dt = parseUtcDate(todayStr) || new Date();
  const baseYear = dt.getUTCFullYear();
  const baseMonth = dt.getUTCMonth();

  const recentMonths = new Set();
  for (let i = 0; i < 3; i += 1) {
    const d = new Date(Date.UTC(baseYear, baseMonth - i, 1));
    recentMonths.add(
      String(d.getUTCFullYear()) + "-" + String(d.getUTCMonth() + 1).padStart(2, "0")
    );
  }

  let balance = 0;
  const monthExpenses = new Map();

  for (const p of aktivni(payments)) {
    const amt = Math.abs(castka(p));
    const expense = jeVydaj(p);
    balance += expense ? -amt : amt;

    if (expense) {
      const ym = datumPlatby(p).slice(0, 7);
      if (recentMonths.has(ym)) {
        monthExpenses.set(ym, (monthExpenses.get(ym) || 0) + amt);
      }
    }
  }

  let totalRecentExpense = 0;
  for (const val of monthExpenses.values()) {
    totalRecentExpense += val;
  }
  const activeMonths = monthExpenses.size;
  const monthlyBurn = activeMonths > 0 ? Math.round(totalRecentExpense / activeMonths) : 0;

  return {
    startingCash: Math.round(balance),
    monthlyBurn,
  };
}

/* Spocita 3 mesicni runway krivky (conservative, realistic, ambitious). */
export function simulateRunwayScenarios(options = {}) {
  const opts = options && typeof options === "object" ? options : {};
  const todayStr = parseUtcDate(opts.today) ? String(opts.today).slice(0, 10) : localDate();
  const startCash = Math.round(finiteNum(opts.startingCash, 0));
  const burn = Math.max(0, Math.round(finiteNum(opts.monthlyBurn, 0)));
  const extraRev = Math.max(0, Math.round(finiteNum(opts.extraMonthlyRevenue, 0)));
  const rawMonths = Math.floor(finiteNum(opts.months, 12));
  const monthCount = Math.max(1, Math.min(36, rawMonths > 0 ? rawMonths : 12));

  const conservativeInflows = new Array(monthCount).fill(0);
  const pipelineInflows = new Array(monthCount).fill(0);

  /* 1. Otevrene faktury pro Conservative (bez proslych 90d+). */
  for (const inv of aktivni(opts.invoices)) {
    if (jeZaplacenaFaktura(inv)) continue;
    const amt = Math.abs(castka(inv));
    if (amt <= 0) continue;

    const due = datumSplatnosti(inv);
    if (!due) {
      conservativeInflows[0] += amt;
      continue;
    }

    const daysOverdue = diffCalendarDays(due, todayStr);
    if (daysOverdue === null) {
      conservativeInflows[0] += amt;
      continue;
    }
    if (daysOverdue >= 90) continue;

    const daysUntilDue = -daysOverdue;
    const monthIdx = daysUntilDue <= 30 ? 0 : Math.floor((daysUntilDue - 1) / 30);
    if (monthIdx < monthCount) {
      conservativeInflows[monthIdx] += amt;
    }
  }

  /* 2. Vazena pipeline rozpracovanych zakazek pro Realistic. */
  for (const job of aktivni(opts.jobs)) {
    if (job.hotovo || job.completed || job.done) continue;
    const rawFaze = Number(job.faze);
    const faze = Number.isFinite(rawFaze) ? Math.trunc(rawFaze) : 0;
    const weight = PIPELINE_PHASE_WEIGHTS[faze];
    if (weight === undefined) continue;

    const price = finiteNum(pole(job, "cena", "price"), 0);
    if (price <= 0) continue;

    const weightedAmt = Math.round(price * weight);
    const deadline = text(pole(job, "termin", "deadline")).slice(0, 10);
    let monthIdx;

    if (deadline && parseUtcDate(deadline)) {
      const daysUntil = diffCalendarDays(todayStr, deadline);
      monthIdx = daysUntil <= 30 ? 0 : Math.floor((daysUntil - 1) / 30);
    } else {
      const defaultOffset = faze >= 4 ? 0 : faze >= 2 ? 1 : 2;
      monthIdx = Math.min(defaultOffset, monthCount - 1);
    }

    if (monthIdx >= 0 && monthIdx < monthCount) {
      pipelineInflows[monthIdx] += weightedAmt;
    }
  }

  const realisticInflows = conservativeInflows.map((v, i) => v + pipelineInflows[i]);
  const ambitiousInflows = realisticInflows.map((v) => v + extraRev);

  return {
    months: monthCount,
    startingCash: startCash,
    monthlyBurn: burn,
    extraMonthlyRevenue: extraRev,
    conservative: buildCurve(monthCount, startCash, conservativeInflows, burn, todayStr),
    realistic: buildCurve(monthCount, startCash, realisticInflows, burn, todayStr),
    ambitious: buildCurve(monthCount, startCash, ambitiousInflows, burn, todayStr),
  };
}

/* Sestavi serazeny seznam akcnich upozorneni ze zivych dat aplikace. */
export function buildAttentionFeed(input = {}) {
  const opts = input && typeof input === "object" ? input : {};
  const todayStr = parseUtcDate(opts.today) ? String(opts.today).slice(0, 10) : localDate();
  const items = [];

  /* 1. Prosle terminy a terminy dnes */
  for (const d of aktivni(opts.deadlines)) {
    if (d.hotovo) continue;
    const due = text(pole(d, "deadline", "termin")).slice(0, 10);
    if (!due || !parseUtcDate(due)) continue;

    const daysOverdue = diffCalendarDays(due, todayStr);
    if (daysOverdue === null || daysOverdue < 0) continue;

    const title = text(pole(d, "text", "nazev", "title", "ukol")).trim() || "Untitled deadline";
    if (daysOverdue > 0) {
      items.push({
        id: "deadline-" + String(d.id || title + due),
        type: "deadline_overdue",
        severity: "high",
        title,
        detail: daysOverdue + "d overdue (due " + due + ")",
        date: due,
        daysOverdue,
        route: "tasks",
        intent: { type: "openTask", taskId: d.id },
      });
    } else {
      items.push({
        id: "deadline-" + String(d.id || title + due),
        type: "deadline_today",
        severity: "medium",
        title,
        detail: "Due today",
        date: due,
        daysOverdue: 0,
        route: "tasks",
        intent: { type: "openTask", taskId: d.id },
      });
    }
  }

  /* 2. Faktury po splatnosti */
  for (const inv of aktivni(opts.invoices)) {
    if (jeZaplacenaFaktura(inv)) continue;
    const due = datumSplatnosti(inv);
    if (!due || !parseUtcDate(due)) continue;

    const daysOverdue = diffCalendarDays(due, todayStr);
    if (daysOverdue === null || daysOverdue <= 0) continue;

    const title =
      text(pole(inv, "cislo", "number")).trim() ||
      text((inv.data && inv.data.popis) || pole(inv, "popis", "description")) ||
      "Overdue invoice";
    const amt = Math.abs(castka(inv));

    items.push({
      id: "invoice-" + String(inv.id || title + due),
      type: "invoice_overdue",
      severity: "high",
      title: "Invoice " + title,
      detail: daysOverdue + "d overdue - " + money(amt),
      date: due,
      daysOverdue,
      route: "cash",
      intent: { type: "openInvoice", invoiceId: inv.id },
    });
  }

  /* 3. Otevrene sliby po terminu */
  for (const p of aktivni(opts.promises)) {
    if (p.splneno) continue;
    const due = text(pole(p, "termin", "deadline")).slice(0, 10);
    if (!due || !parseUtcDate(due)) continue;

    const daysOverdue = diffCalendarDays(due, todayStr);
    if (daysOverdue === null || daysOverdue <= 0) continue;

    const title = text(pole(p, "text", "nazev")).trim() || "Open promise";
    const who = text(p.komu).trim();
    items.push({
      id: "promise-" + String(p.id || title + due),
      type: "promise_overdue",
      severity: daysOverdue >= 7 ? "high" : "medium",
      title,
      detail: (who ? "To " + who + " - " : "") + daysOverdue + "d overdue",
      date: due,
      daysOverdue,
      route: "tasks",
      intent: { type: "openPromise", promiseId: p.id },
    });
  }

  /* 4. Aktivovane krypto cenove alerty */
  for (const alert of seznam(opts.marketAlerts)) {
    if (!alert || !alert.triggered) continue;
    const symbol = text(alert.symbol || alert.coinId).toUpperCase() || "CRYPTO";
    const dir = alert.direction === "below" ? "below" : "above";
    const target = Number.isFinite(Number(alert.target)) ? "$" + Number(alert.target) : "";
    const hit = Number.isFinite(Number(alert.triggeredPrice))
      ? " (hit $" + Number(alert.triggeredPrice) + ")"
      : "";

    items.push({
      id: "alert-" + String(alert.id || symbol + dir + target),
      type: "market_alert",
      severity: "medium",
      title: symbol + " alert triggered",
      detail: "Price " + dir + " " + target + hit,
      date: text(alert.triggeredAt || alert.created).slice(0, 10),
      daysOverdue: 0,
      route: "watchlist",
      intent: { type: "openAlert", alertId: alert.id, coinId: alert.coinId },
    });
  }

  items.sort((a, b) => {
    const rankA = a.severity === "high" ? 0 : 1;
    const rankB = b.severity === "high" ? 0 : 1;
    if (rankA !== rankB) return rankA - rankB;
    if (a.daysOverdue !== b.daysOverdue) return b.daysOverdue - a.daysOverdue;
    if (a.date && b.date && a.date !== b.date) return a.date < b.date ? -1 : 1;
    return a.title.localeCompare(b.title);
  });

  return items;
}
