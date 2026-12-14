import { parseUtcDate, diffCalendarDays } from "./financeCore.js";

/* Predikce data zaplaceni faktury per klient. Cash forecast historicky
   predpokladal, ze faktura dorazi ke splatnosti - realita je, ze kazdy
   klient ma vlastni platebni disciplinu (nekdo plati 5 dni pred splatnosti,
   jiny konzistentne 20 dni po). Ze zaplacenych faktur klienta vychazime
   prumerny odstup a posouvame nim predikovane datum prijmu v forecastu. */

function daysBetween(fromStr, toStr) {
  return diffCalendarDays(fromStr, toStr);
}

function addDays(ymd, days) {
  const dt = parseUtcDate(ymd);
  if (!dt || !Number.isFinite(days)) return null;
  const next = new Date(dt.getTime() + Math.round(days) * 86400000);
  return next.toISOString().slice(0, 10);
}

function mean(values) {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function stdDev(values, avg) {
  if (values.length < 2) return 0;
  const variance =
    values.reduce((sum, value) => sum + (value - avg) * (value - avg), 0) /
    (values.length - 1);
  return Math.sqrt(variance);
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

/* Zaplacena faktura musi mit splatnost i datum zaplaceni, jinak se do
   statistiky nepocita. Klient filtr: pokud je zadan, bereme jen faktury
   shodneho klienta (invoices typicky uz klient-filterovane prijdou, ale
   volajici muze predat cely seznam). */
function collectRows(invoices, clientId) {
  const rows = [];
  for (const inv of Array.isArray(invoices) ? invoices : []) {
    if (!inv || inv.smazano) continue;
    const hasClient = clientId !== undefined && clientId !== null && String(clientId) !== "";
    if (hasClient) {
      /* Jmenovity klient nesmi nasavat nezarazene faktury: ty patri
         globalnimu vzoru, ne jeho platebni discipline. */
      if (inv.klient === undefined || inv.klient === null) continue;
      if (String(inv.klient) !== String(clientId)) continue;
    }
    const due = String(inv.splatnost || (inv.data && inv.data.splatnost) || "").slice(0, 10);
    const paid = String(inv.zaplaceno || inv.paidAt || "").slice(0, 10);
    if (!parseUtcDate(due) || !parseUtcDate(paid)) continue;
    const late = daysBetween(due, paid);
    if (late === null) continue;
    rows.push({
      vystaveno: String(inv.vystaveno || inv.issueDate || paid),
      daysLate: late,
    });
  }
  rows.sort((a, b) => a.vystaveno.localeCompare(b.vystaveno));
  return rows;
}

/* Trend porovna starsi a novejsi polovinu historie: worsening = novejsi
   faktury placene v primeru o 3+ dny pozdeji, improving = o 3+ dny driv.
   Prag 3 dny je empiricky - drobne kolísani u malych freelanceru je sum. */
function detectTrend(rows) {
  if (rows.length < 2) return "insufficient data";
  const half = Math.max(1, Math.floor(rows.length / 2));
  const firstAvg = mean(rows.slice(0, half).map((row) => row.daysLate));
  const lastAvg = mean(rows.slice(-half).map((row) => row.daysLate));
  if (lastAvg - firstAvg >= 3) return "worsening";
  if (firstAvg - lastAvg >= 3) return "improving";
  return "stable";
}

export function clientPaymentPattern(invoices, clientId) {
  const rows = collectRows(invoices, clientId);
  if (!rows.length) return null;
  const values = rows.map((row) => row.daysLate);
  const avg = mean(values);
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length % 2 === 1
    ? sorted[(sorted.length - 1) / 2]
    : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
  const sampleSize = rows.length;
  const confidence = sampleSize >= 6 ? "high" : sampleSize >= 3 ? "medium" : "low";
  return {
    avgDaysLate: round1(avg),
    medianDaysLate: round1(middle),
    consistency: round1(stdDev(values, avg)),
    trend: detectTrend(rows),
    sampleSize,
    confidence,
  };
}

/* Predikovane datum = splatnost + avgDaysLate (muze byt zaporne = klient
   plati pred splatnosti). Fallback na splatnost pokud pattern chybi nebo
   je low confidence - malo dat, predikce je hura nez nic. */
export function predictedPaymentDate(invoice, pattern) {
  const due = String(
    (invoice && (invoice.splatnost || (invoice.data && invoice.data.splatnost))) || ""
  ).slice(0, 10);
  if (!parseUtcDate(due)) return null;
  if (!pattern || !Number.isFinite(pattern.avgDaysLate)) return due;
  if (pattern.confidence === "low") return due;
  return addDays(due, pattern.avgDaysLate) || due;
}
