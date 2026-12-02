/* D-wave 22 - ekonomika fazi pipeline: kde se v zakazkach ztraci cas a penize.
   Ciste funkce, kompatibilni s node --test. Komentare cesky bez diakritiky.

   POZOR - simplifikace: historie zmen fazi se netrackuje, proto se vsechny
   sessions priradi k AKTUALNI fazi jobu. Je to aproximace: pro finalni nebo
   fakturovane zakazky dominantni cas stejne vznikl v build fazi, takze
   rozlozeni napric portfoliem sedi dostatecne pro bottleneck/value-leak
   signal. Casem lze zlepsit zapisem phase-history do job.data pri prechodu. */

import { JOB_PHASES } from "./kanban.js";
import { amountInCzk } from "./invoiceCurrency.js";

const STUCK_DAYS = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function seznam(arr) {
  return Array.isArray(arr) ? arr : [];
}

/* Schema envelope: hodnota muze byt v data podobjektu nebo primo na zaznamu. */
function env(record, key) {
  return (record && record.data && record.data[key]) || (record && record[key]);
}

function minutesOf(job) {
  const sessions = env(job, "sessions");
  if (!Array.isArray(sessions)) return 0;
  let total = 0;
  for (const s of sessions) {
    const m = Number(s && s.minutes);
    if (Number.isFinite(m) && m > 0) total += m;
  }
  return total;
}

/* Fakturovana castka jobu v CZK: soucet faktur navazanych na job.id
   (zakazka), prevedenych pres amountInCzk. Smazane faktury se ignoruji. */
function billedCzk(job, invoices) {
  const jobId = String(job && job.id);
  if (!jobId) return 0;
  let total = 0;
  for (const inv of seznam(invoices)) {
    if (!inv || inv.smazano) continue;
    const link = env(inv, "zakazka");
    if (String(link || "") !== jobId) continue;
    const czk = amountInCzk(inv);
    if (czk !== null && czk > 0) total += czk;
  }
  return total;
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

/* Pocet dni od zmeny zaznamu (zmeneno/updatedAt); null kdyz datum neexistuje
   nebo je neplatny - stuck pocitani se pak preskoci. */
function daysSinceChange(job, nowMs) {
  const raw = env(job, "zmeneno") || env(job, "updatedAt");
  if (!raw) return null;
  const ms = new Date(raw).getTime();
  if (!Number.isFinite(ms)) return null;
  return Math.floor((nowMs - ms) / MS_PER_DAY);
}

/* Agregace ekonomiky per faze pipeline.
   Vstup: jobs, invoices, options { now } (now testovatelne, default Date.now).
   Vystup: { byPhase, bottleneckPhase, valueLeakPhase, totalHoursAll }.
   effectiveRateAvg je vazeny prumer (soucet billed / soucet hodin) pres
   fakturovane jobs ve fazi; null kdyz zadna fakturovana zakazka s hodinami. */
export function phaseProfitAnalysis(jobs, invoices, options = {}) {
  const nowRaw = options.now ? new Date(options.now).getTime() : Date.now();
  const nowMs = Number.isFinite(nowRaw) ? nowRaw : Date.now();
  const acc = new Map();
  let totalHoursAll = 0;

  for (const job of seznam(jobs)) {
    if (!job || job.smazano) continue;
    const faze = Number(job.faze);
    if (!Number.isFinite(faze) || faze < 0 || faze >= JOB_PHASES.length) continue;
    const label = JOB_PHASES[faze];
    if (!acc.has(label)) {
      acc.set(label, { hours: 0, jobCount: 0, billedForRate: 0, hoursForRate: 0, stuckCount: 0 });
    }
    const row = acc.get(label);
    row.jobCount += 1;

    const minutes = minutesOf(job);
    const hours = minutes / 60;
    row.hours += hours;
    totalHoursAll += hours;

    const billed = billedCzk(job, invoices);
    if (billed > 0 && hours > 0) {
      row.billedForRate += billed;
      row.hoursForRate += hours;
    }

    const days = daysSinceChange(job, nowMs);
    if (days !== null && days > STUCK_DAYS) row.stuckCount += 1;
  }

  const byPhase = {};
  let bottleneckPhase = null;
  let bottleneckHours = -1;
  let valueLeakPhase = null;
  let valueLeakRate = Infinity;

  for (const [label, row] of acc.entries()) {
    const effectiveRateAvg =
      row.hoursForRate > 0 ? Math.round(row.billedForRate / row.hoursForRate) : null;
    byPhase[label] = {
      totalHours: round1(row.hours),
      jobCount: row.jobCount,
      avgHoursPerJob: row.jobCount > 0 ? round1(row.hours / row.jobCount) : 0,
      effectiveRateAvg,
      stuckCount: row.stuckCount,
    };
    if (row.hours > bottleneckHours) {
      bottleneckHours = row.hours;
      bottleneckPhase = label;
    }
    if (effectiveRateAvg !== null && effectiveRateAvg < valueLeakRate) {
      valueLeakRate = effectiveRateAvg;
      valueLeakPhase = label;
    }
  }

  if (bottleneckHours <= 0) bottleneckPhase = null;

  return {
    byPhase,
    bottleneckPhase,
    valueLeakPhase,
    totalHoursAll: round1(totalHoursAll),
  };
}
