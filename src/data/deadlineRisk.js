/* Vlna 21 - deadline risk scoring. Kombinuje termin deadline, odhadovany
   objem zakazky (estimatedHours) a realne odpracovane sessions: kolik hodin
   denne musi freelancer delat, aby stihl termin. Rucni hlidani selhava,
   protoze sessions rostou a terminy se nehýbou. Cista domena. */

const MS_PER_DAY = 86400000;

/* Schema envelope: data.estimatedHours ma prednost, legacy muze byt top-level. */
function estimatedHoursOf(job) {
  const raw = job && ((job.data && job.data.estimatedHours) || job.estimatedHours);
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function sessionsOf(job, sessions) {
  if (Array.isArray(sessions)) return sessions;
  return job && job.data && Array.isArray(job.data.sessions) ? job.data.sessions : [];
}

/* Odpracovane hodiny ze sessions; neplatne zaznamy se preskakuji. */
function hoursOf(sessions) {
  let total = 0;
  for (const s of sessions) {
    const m = Number(s && s.minutes);
    if (Number.isFinite(m) && m > 0) total += m / 60;
  }
  return total;
}

function parseDay(iso) {
  if (!iso) return null;
  const s = String(iso).slice(0, 10);
  const ms = Date.parse(s + "T00:00:00");
  if (!Number.isFinite(ms)) return null;
  return new Date(ms);
}

/* Pocet pracovnich dnu (Po-Pa) od today do deadline vcetne obou kraju.
   Deadline pred today -> 0. Den se pocita podle lokalniho data, vikendy
   se preskakuji - freelancer v sobotu a nedeli konzervativne nepracuje. */
export function workdaysUntil(deadlineDate, today) {
  const due = deadlineDate instanceof Date ? deadlineDate : parseDay(deadlineDate);
  const now = today instanceof Date ? today : parseDay(today) || new Date();
  if (!due) return 0;
  const dueMs = Date.UTC(due.getFullYear(), due.getMonth(), due.getDate());
  const nowMs = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  if (dueMs < nowMs) return 0;
  let count = 0;
  for (let ms = nowMs; ms <= dueMs; ms += MS_PER_DAY) {
    const dow = new Date(ms).getUTCDay();
    if (dow >= 1 && dow <= 5) count += 1;
  }
  return count;
}

const SEVERITY = { "on-track": 0, tight: 1, "at-risk": 2, critical: 3 };

function severityOf(risk) {
  return SEVERITY[risk] || 0;
}

/* Riziko jednoho deadline navazaneho na zakazku.
   Vystup: { deadlineId, jobId, risk, remainingHours, workdaysUntil,
   requiredPerDay, ratio } nebo null bez estimatedHours / bez data terminu.
   Kapacita 4 h/den je konzervativni default - freelancer ma vedlejsi
   aktivity (administrativa, akvizice, komunikace), ne jen billable praci. */
export function deadlineRiskScore(deadline, job, sessions, options = {}) {
  if (!deadline || !job || !job.id) return null;
  const estimated = estimatedHoursOf(job);
  if (estimated === null) return null;
  const dueRaw = deadline.deadline || deadline.termin;
  if (!dueRaw) return null;

  const worked = hoursOf(sessionsOf(job, sessions));
  const remainingHours = Math.max(0, Math.round((estimated - worked) * 100) / 100);
  const today = options.today instanceof Date ? options.today : new Date();
  const days = workdaysUntil(dueRaw, today);
  /* Konzervativni default 4h/den - freelancer ma vedlejsi aktivity
     (administrativa, akvizice), celych 8h billable nikdy neudrzi. */
  const capacityPerDay = Number(options.hoursPerDay) > 0 ? Number(options.hoursPerDay) : 4;

  /* Deadline je tady nebo davno a prace neni hotova -> primo critical
     (interne overdue-risk). Hotova prace bez dnu je on-track. */
  if (days <= 0) {
    if (remainingHours > 0) {
      return {
        deadlineId: deadline.id || null,
        jobId: job.id,
        risk: "critical",
        remainingHours,
        workdaysUntil: days,
        requiredPerDay: null,
        ratio: null,
      };
    }
    return {
      deadlineId: deadline.id || null,
      jobId: job.id,
      risk: "on-track",
      remainingHours,
      workdaysUntil: days,
      requiredPerDay: 0,
      ratio: 0,
    };
  }

  const requiredPerDay = Math.round((remainingHours / days) * 100) / 100;
  const ratio = Math.round((requiredPerDay / capacityPerDay) * 1000) / 1000;
  let risk = "on-track";
  if (ratio > 1.5) risk = "critical";
  else if (ratio > 1.0) risk = "at-risk";
  else if (ratio > 0.8) risk = "tight";

  return {
    deadlineId: deadline.id || null,
    jobId: job.id,
    risk,
    remainingHours,
    workdaysUntil: days,
    requiredPerDay,
    ratio,
  };
}

/* Aktivni deadline pro report: nesmazany a nehotovy. */
function jeAktivniDeadline(d) {
  return Boolean(d) && !d.smazano && !d.hotovo;
}

/* Souhrnny report pres vsechny aktivni deadlines s navazanou zakazkou
   (deadline.zakazka == job.id). Serazeno dle severity desc, pak datumu asc.
   Vystup: { items, counts: { critical, atRisk, tight, onTrack }, worstRisk }. */
export function deadlineRiskReport(deadlines, jobs, options = {}) {
  const dlist = Array.isArray(deadlines) ? deadlines : [];
  const jlist = Array.isArray(jobs) ? jobs : [];
  const byId = new Map();
  for (const j of jlist) {
    if (j && j.id && !j.smazano) byId.set(String(j.id), j);
  }

  const items = [];
  const counts = { critical: 0, atRisk: 0, tight: 0, onTrack: 0 };
  for (const d of dlist) {
    if (!jeAktivniDeadline(d)) continue;
    if (!d.zakazka) continue;
    const job = byId.get(String(d.zakazka));
    if (!job) continue;
    const score = deadlineRiskScore(d, job, null, options);
    if (!score) continue;
    const due = String(d.deadline || d.termin || "").slice(0, 10);
    items.push({ ...score, deadlineDate: due });
    if (score.risk === "critical") counts.critical += 1;
    else if (score.risk === "at-risk") counts.atRisk += 1;
    else if (score.risk === "tight") counts.tight += 1;
    else counts.onTrack += 1;
  }

  items.sort((a, b) => {
    const sev = severityOf(b.risk) - severityOf(a.risk);
    if (sev !== 0) return sev;
    return (a.deadlineDate || "").localeCompare(b.deadlineDate || "");
  });

  const worstRisk = items.length > 0 ? items[0].risk : null;
  return { items, counts, worstRisk };
}
