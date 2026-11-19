/* D105 - Ciste pomocne funkce pro mesicni kalendar v Tasks.
   Zadny React, zadny DOM, kompatibilni s node --test. Komentare cesky bez diakritiky. */
import { localDate } from "./records.js";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const WEEKDAY_LABELS = Object.freeze([
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
]);

function text(value) {
  return value === null || value === undefined ? "" : String(value);
}

export function normalizeYmd(value) {
  const s = text(value).trim().slice(0, 10);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return "";
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== mo - 1 ||
    dt.getUTCDate() !== d
  ) {
    return "";
  }
  return s;
}

export function yearMonthFromYmd(ymd) {
  const clean = normalizeYmd(ymd) || localDate();
  return {
    year: Number(clean.slice(0, 4)),
    month: Number(clean.slice(5, 7)),
  };
}

export function formatMonthTitle(year, month) {
  const name = MONTH_NAMES[(month - 1 + 12) % 12] || "Month";
  return name + " " + String(year);
}

export function shiftMonth(year, month, delta) {
  const total = year * 12 + (month - 1) + Number(delta || 0);
  const nextYear = Math.floor(total / 12);
  const nextMonth = ((total % 12) + 12) % 12 + 1;
  return { year: nextYear, month: nextMonth };
}

function formatUtcYmd(dt) {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return y + "-" + m + "-" + d;
}

/* Sestavi mrizku tydnu (Po..Ne) pro zadany mesic (1..12) vcetne okrajovych dnu. */
export function buildMonthGrid(year, month) {
  const firstDay = new Date(Date.UTC(year, month - 1, 1));
  const lastDay = new Date(Date.UTC(year, month, 0));
  const startDow = (firstDay.getUTCDay() + 6) % 7;
  const endDow = (lastDay.getUTCDay() + 6) % 7;
  const totalDays = lastDay.getUTCDate();
  const totalCells = startDow + totalDays + (6 - endDow);

  const cells = [];
  for (let idx = 0; idx < totalCells; idx += 1) {
    const dt = new Date(Date.UTC(year, month - 1, 1 - startDow + idx));
    const ymd = formatUtcYmd(dt);
    const inMonth = dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1;
    cells.push({
      date: ymd,
      day: dt.getUTCDate(),
      inMonth,
    });
  }
  return cells;
}

function isInvoicePaid(inv) {
  const s = text(inv && (inv.stav || inv.status)).toLowerCase();
  if (s === "paid" || s === "zaplaceno") return true;
  if (s === "unpaid" || s === "nezaplaceno") return false;
  return Boolean(inv && inv.zaplaceno);
}

function ensureBucket(map, date) {
  if (!map[date]) {
    map[date] = {
      deadlines: [],
      promises: [],
      invoices: [],
      dots: {
        deadline: false,
        promise: false,
        invoice: false,
      },
    };
  }
  return map[date];
}

/* Seskupi otevrene i hotove terminy, sliby a splatne faktury podle data YYYY-MM-DD. */
export function collectCalendarEvents(
  { deadlines = [], promises = [], invoices = [] } = {},
  todayStr = localDate()
) {
  const byDate = {};
  const today = normalizeYmd(todayStr) || localDate();

  for (const d of Array.isArray(deadlines) ? deadlines : []) {
    if (!d || d.smazano) continue;
    const ymd = normalizeYmd(d.deadline || d.termin);
    if (!ymd) continue;
    const bucket = ensureBucket(byDate, ymd);
    bucket.deadlines.push(d);
    if (!d.hotovo) bucket.dots.deadline = true;
  }

  for (const p of Array.isArray(promises) ? promises : []) {
    if (!p || p.smazano) continue;
    const ymd = normalizeYmd(p.termin);
    if (!ymd) continue;
    const bucket = ensureBucket(byDate, ymd);
    bucket.promises.push(p);
    if (!p.splneno) bucket.dots.promise = true;
  }

  for (const inv of Array.isArray(invoices) ? invoices : []) {
    if (!inv || inv.smazano) continue;
    if (isInvoicePaid(inv)) continue;
    const ymd = normalizeYmd(inv.splatnost || inv.dueDate || inv.due);
    if (!ymd) continue;
    const bucket = ensureBucket(byDate, ymd);
    bucket.invoices.push({
      ...inv,
      _overdue: ymd < today,
    });
    bucket.dots.invoice = true;
  }

  return byDate;
}

export function eventsForDay(byDate, ymd) {
  const key = normalizeYmd(ymd);
  const bucket = key && byDate && byDate[key];
  if (!bucket) {
    return {
      deadlines: [],
      promises: [],
      invoices: [],
      dots: { deadline: false, promise: false, invoice: false },
    };
  }
  return bucket;
}
