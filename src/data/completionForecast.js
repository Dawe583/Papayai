/* Vlna 23 - completion forecast: kdy job realisticky skonci pri soucasnem
   tempu. Velocity se meri po aktivnich dnech (dny kdy freelancer opravdu
   pracuje), ne kalendarnich - 2h kazdy druhy den = tempo 2h/aktivni den,
   ale realny cas protahuje activeRatio (aktivni dny / 14). Predikce je
   kalendarni: remaining / velocity / activeRatio dni od dneska. */

function sessionMinutes(s) {
  return Number(s && (s.minutes ?? s.minuty ?? s.durationMinutes)) || 0;
}

function sessionDate(s) {
  const raw = s && (s.start || s.startedAt || s.savedAt || s.at || s.datum);
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isFinite(d.getTime()) ? d : null;
}

function isoDay(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + day;
}

function addDaysIso(date, days) {
  const d = new Date(date.getTime() + days * 86400000);
  return isoDay(d);
}

function parseIsoDay(raw) {
  if (!raw) return null;
  const d = new Date(String(raw).slice(0, 10) + "T12:00:00");
  return Number.isFinite(d.getTime()) ? d : null;
}

export function completionForecast(job, options = {}) {
  const env = (job && job.data) || job || {};
  /* Kanonicky zdroj odhadu je DB sloupec odhad (jobFields/JobForm ho zapisuje).
     data.estimatedHours/estimatedHours jsou legacy/import varianty - bez
       fallbacku na odhad byl forecast vzdy no-estimate (disconnect 2026-12-09). */
  const estimatedRaw = env.estimatedHours ?? job.estimatedHours ?? job.odhad;
  const estimated = Number(estimatedRaw);
  const todayRaw = options.today || new Date();
  const today = todayRaw instanceof Date ? todayRaw : parseIsoDay(todayRaw) || new Date();
  const deadlineRaw = options.deadline || null;

  if (!Number.isFinite(estimated) || estimated <= 0) {
    return {
      jobId: job && job.id,
      status: "no-estimate",
      remainingHours: null,
      velocityHoursPerDay: 0,
      activeDays: 0,
      activeRatio: 0,
      predictedDate: null,
      daysNeededCalendar: null,
      confidence: "low",
    };
  }

  const sessions = Array.isArray(env.sessions) ? env.sessions
    : Array.isArray(job.sessions) ? job.sessions : [];
  const windowStart = new Date(today.getTime() - 13 * 86400000);
  windowStart.setHours(0, 0, 0, 0);

  let totalMinutesAll = 0;
  let windowMinutes = 0;
  const activeDaysSet = new Set();
  for (const s of sessions) {
    const minutes = sessionMinutes(s);
    totalMinutesAll += minutes;
    const d = sessionDate(s);
    if (!d) continue;
    if (d >= windowStart && d <= new Date(today.getTime() + 86400000)) {
      windowMinutes += minutes;
      activeDaysSet.add(isoDay(d));
    }
  }

  const trackedHours = totalMinutesAll / 60;
  const remainingHours = Math.max(0, Math.round((estimated - trackedHours) * 100) / 100);
  const activeDays = activeDaysSet.size;
  const activeRatio = activeDays / 14;

  if (activeDays === 0 || windowMinutes <= 0) {
    return {
      jobId: job && job.id,
      status: "stalled",
      remainingHours,
      velocityHoursPerDay: 0,
      activeDays: 0,
      activeRatio: 0,
      predictedDate: null,
      daysNeededCalendar: null,
      confidence: "low",
    };
  }

  const velocityHoursPerDay = Math.round(((windowMinutes / 60) / activeDays) * 100) / 100;
  const confidence = activeDays >= 7 ? "high" : activeDays >= 3 ? "medium" : "low";

  let predictedDate = null;
  let daysNeededCalendar = null;
  if (remainingHours <= 0) {
    daysNeededCalendar = 0;
    predictedDate = isoDay(today);
  } else if (velocityHoursPerDay > 0 && activeRatio > 0) {
    const workdaysNeeded = remainingHours / velocityHoursPerDay;
    daysNeededCalendar = Math.ceil(workdaysNeeded / activeRatio);
    predictedDate = addDaysIso(today, daysNeededCalendar);
  }

  let status = "on-track";
  const deadline = parseIsoDay(deadlineRaw);
  if (deadline && predictedDate) {
    const diffDays = Math.round((parseIsoDay(predictedDate) - deadline) / 86400000);
    if (diffDays > 0) status = "late";
    else if (diffDays >= -2) status = "tight";
    else status = "on-track";
  }

  return {
    jobId: job && job.id,
    status,
    remainingHours,
    velocityHoursPerDay,
    activeDays,
    activeRatio,
    predictedDate,
    daysNeededCalendar,
    confidence,
  };
}

/* Report napric jobs s linked deadlines: join pres deadline.zakazka === job.id,
   jen nehotove deadlines s existujicim jobem. daysLate = predicted - deadline
   ve dnech (zaporne = stihne). */
export function completionForecastReport(jobs, deadlines, options = {}) {
  const jobList = Array.isArray(jobs) ? jobs : [];
  const deadlineList = Array.isArray(deadlines) ? deadlines : [];
  const jobsById = new Map(jobList.filter((j) => j && j.id != null && !j.smazano).map((j) => [String(j.id), j]));
  const items = [];
  const counts = { "on-track": 0, tight: 0, late: 0, stalled: 0, "no-estimate": 0 };
  const seen = new Set();
  for (const dl of deadlineList) {
    if (!dl || dl.hotovo || dl.smazano) continue;
    const zakazka = dl.zakazka != null ? String(dl.zakazka) : null;
    if (!zakazka || !jobsById.has(zakazka)) continue;
    if (seen.has(zakazka)) continue;
    seen.add(zakazka);
    const job = jobsById.get(zakazka);
    const deadlineDatum = dl.deadline || dl.termin || (dl.data && dl.data.deadline) || null;
    const forecast = completionForecast(job, { ...options, deadline: deadlineDatum });
    let daysLate = null;
    if (forecast.predictedDate && deadlineDatum) {
      daysLate = Math.round((parseIsoDay(forecast.predictedDate) - parseIsoDay(deadlineDatum)) / 86400000);
    }
    counts[forecast.status] = (counts[forecast.status] || 0) + 1;
    items.push({
      ...forecast,
      deadline: deadlineDatum,
      deadlineText: dl.text || dl.nazev || null,
      daysLate,
    });
  }
  const rank = { late: 0, stalled: 1, tight: 2, "on-track": 3, "no-estimate": 4 };
  items.sort((a, b) => (rank[a.status] ?? 5) - (rank[b.status] ?? 5));
  return { items, counts };
}
