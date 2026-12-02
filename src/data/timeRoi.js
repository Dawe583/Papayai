/* V13 - ROI casoveho trackingu: efektivni hodinova sazba per zakazka.
   Fixed-price zakazka za 50k pri 100 hodinach = 500 Kc/h; freelancer
   potrebuje videt realitu proti cilove sazbe. Cista domena. */
import { amountInCzk } from "./invoiceCurrency.js";

function sessionsOf(job) {
  return job && job.data && Array.isArray(job.data.sessions) ? job.data.sessions : [];
}

function isPaid(inv) {
  const stav = String((inv && (inv.stav || inv.status)) || "").toLowerCase();
  if (stav === "paid" || stav === "zaplaceno") return true;
  if (stav === "unpaid" || stav === "nezaplaceno") return false;
  return Boolean(inv && inv.zaplaceno);
}

/* Souhrn minut ze sessions zakazky. Neplatne zaznamy se preskoci. */
function minutesOf(job) {
  let total = 0;
  for (const s of sessionsOf(job)) {
    const m = Number(s && s.minutes);
    if (Number.isFinite(m) && m > 0) total += m;
  }
  return total;
}

/* Prijem zakazky v CZK: soucet zaplacenych faktur navazanych na job.id
   (invoice.zakazka) prevedeny pres amountInCzk. Zadna faktura = fallback
   na job.cena jako odhad, pokud je kladne cislo. */
function billedCzk(job, invoices) {
  const list = Array.isArray(invoices) ? invoices : [];
  let total = 0;
  for (const inv of list) {
    if (!inv || inv.smazano) continue;
    if (String(inv.zakazka || "") !== String(job.id)) continue;
    if (!isPaid(inv)) continue;
    const czk = amountInCzk(inv);
    if (czk !== null && czk > 0) total += czk;
  }
  if (total > 0) return Math.round(total * 100) / 100;
  /* Fallback na odhad ceny zakazky jen kdyz existuje aspon jedna
     nezaplacena faktura navazana na job? Ne - cena je obecny odhad,
     pouzijeme ho vzdy, kdyz je zadany a zadna faktura neprisla. */
  const cena = Number(job && job.cena);
  if (Number.isFinite(cena) && cena > 0) return Math.round(cena * 100) / 100;
  return 0;
}

/* Efektivni hodinova sazba jedne zakazky. Null bez sessions nebo bez
   prijmu - pak sazba neni definovana. Vystup: { jobId, minutes, hours,
   billedCzk, effectiveRate, targetRate, delta }. delta je zaporna,
   kdyz je zakazka pod cilovou sazbou. */
export function jobEffectiveRate(job, invoices) {
  if (!job || !job.id) return null;
  const minutes = minutesOf(job);
  if (!(minutes > 0)) return null;
  const billed = billedCzk(job, invoices);
  if (!(billed > 0)) return null;
  const hours = minutes / 60;
  const effectiveRate = Math.round(billed / hours);
  if (!Number.isFinite(effectiveRate) || effectiveRate <= 0) return null;
  const rawTarget = Number(job.data && job.data.hourlyRate);
  const targetRate = Number.isFinite(rawTarget) && rawTarget > 0 ? Math.round(rawTarget) : null;
  return {
    jobId: job.id,
    minutes,
    hours: Math.round(hours * 10) / 10,
    billedCzk: billed,
    effectiveRate,
    targetRate,
    delta: targetRate !== null ? effectiveRate - targetRate : null,
  };
}

/* Souhrn pres zakazky: per-job efektivni sazby razene od nejhorsi
   (nejnizsi effectiveRate prvni). jobsBelowTarget pocita jen zakazky,
   ktere cilovou sazbu maji a jsou pod ni. */
export function jobsRoiSummary(jobs, invoices, options = {}) {
  const list = Array.isArray(jobs) ? jobs : [];
  const rows = [];
  for (const job of list) {
    if (!job || job.smazano) continue;
    if (options.activeOnly && job.archivovano) continue;
    const row = jobEffectiveRate(job, invoices);
    if (row) rows.push({ ...row, nazev: String(job.nazev || job.name || "Unnamed job") });
  }
  rows.sort((a, b) => a.effectiveRate - b.effectiveRate);
  let totalMinutes = 0;
  let totalBilled = 0;
  let jobsBelowTarget = 0;
  for (const r of rows) {
    totalMinutes += r.minutes;
    totalBilled += r.billedCzk;
    if (r.delta !== null && r.delta < 0) jobsBelowTarget += 1;
  }
  const totalHours = totalMinutes / 60;
  return {
    rows,
    totalHours: Math.round(totalHours * 10) / 10,
    totalBilled: Math.round(totalBilled * 100) / 100,
    avgRate: totalHours > 0 ? Math.round(totalBilled / totalHours) : null,
    jobsBelowTarget,
  };
}

/* Unbilled sessions leakage: hodiny zaznamenane v sessions, ktere jeste nejsou
   pokryte zadnou fakturou. Freelancer casto trackuje cas ale zapomene ho
   prefakturovat - tady vidi kolik penez mu lezi na stole.
   Heuristika pokryti: zaplacene/nezaplacene faktury navazane na zakazku pocitame
   jako pokryti proporcionalne - jednoducha aproximace bez line-item granularity. */
export function unbilledSessionsSummary(jobs, invoices, options = {}) {
  const hourlyRate = Number.isFinite(options.hourlyRate) && options.hourlyRate > 0 ? options.hourlyRate : 500;
  const rows = [];
  let totalUnbilledMinutes = 0;
  for (const job of Array.isArray(jobs) ? jobs : []) {
    if (!job || !job.id || job.smazano) continue;
    const sessions = job.data && Array.isArray(job.data.sessions) ? job.data.sessions : [];
    const totalMinutes = sessions.reduce((sum, s) => sum + (Number(s && s.minutes) || 0), 0);
    if (!(totalMinutes > 0)) continue;

    /* Pokryti: faktury na zakazku; cena zakazky je target coverage.
       Pokud job.cena existuje a faktury ji pokryvaji, sessions jsou 'fakturovane'.
       Jinak proportionalni odhad unbilled minutes. */
    const linked = (Array.isArray(invoices) ? invoices : []).filter(
      (inv) => inv && !inv.smazano && inv.zakazka === job.id
    );
    const invoicedTotal = linked.reduce((sum, inv) => sum + Math.abs(Number(inv.castka) || 0), 0);
    const jobPrice = Number(job.cena) || 0;

    let unbilledMinutes;
    if (jobPrice > 0 && invoicedTotal >= jobPrice) {
      /* zakazka plne fakturovana - sessions covered */
      unbilledMinutes = 0;
    } else if (invoicedTotal > 0 && jobPrice > 0) {
      /* castecne - proporcionalni odhad */
      const coverageRatio = invoicedTotal / jobPrice;
      unbilledMinutes = Math.round(totalMinutes * (1 - coverageRatio));
    } else {
      /* zadna faktura nebo zadna cena - vsechno unbilled */
      unbilledMinutes = totalMinutes;
    }
    if (unbilledMinutes <= 0) continue;
    totalUnbilledMinutes += unbilledMinutes;
    rows.push({
      jobId: job.id,
      nazev: String(job.nazev || job.name || "Unnamed job"),
      totalMinutes,
      unbilledMinutes,
      estimatedLeakageCzk: Math.round((unbilledMinutes / 60) * hourlyRate),
    });
  }
  rows.sort((a, b) => b.estimatedLeakageCzk - a.estimatedLeakageCzk);
  return {
    totalUnbilledMinutes,
    leakageCzk: rows.reduce((sum, r) => sum + r.estimatedLeakageCzk, 0),
    byJob: rows,
    hourlyRateUsed: hourlyRate,
  };
}

