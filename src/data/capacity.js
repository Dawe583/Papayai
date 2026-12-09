/* Vlna 18 - workload capacity planning. Odvozuje sustainable weekly
   kapacitu z realnych sessions (posledni 8 tydnu) a porovnava ji s
   odhadovanym zbyvajicim objemem aktivnich zakazek. Overcommitment je
   hlavni pricina burnout a zpozdenych dodavek - freelancer potrebuje
   videt jednoduche procento vyuziti, ne dalsi tabulku. Cista domena. */

const MS_PER_WEEK = 7 * 86400000;
const WINDOW_WEEKS = 8;

function sessionsOf(job) {
  return job && job.data && Array.isArray(job.data.sessions) ? job.data.sessions : [];
}

/* Cas session: savedAt (primarni z timer stopu), fallback startedAt/at. */
function sessionTime(session) {
  const raw = session && (session.savedAt || session.startedAt || session.at);
  const ms = raw ? Date.parse(raw) : NaN;
  return Number.isFinite(ms) ? ms : null;
}

/* Aktivni zakazka pro ucely zateze: ne smazana, ne archivovana,
   faze jeste ne doplacena (cislo faze < 6; chybejici faze = 0 = ziva). */
function jeAktivni(job) {
  if (!job || job.smazano || job.archivovano) return false;
  const f = Number(job.faze);
  return !(Number.isFinite(f) && f >= 6);
}

/* Odhad zbyvajicich hodin zakazky. Schema envelope: data.estimatedHours
   ma prednost, legacy/importovana data mohou mit top-level estimatedHours. */
function estimatedHoursOf(job) {
  /* Kanonicky zdroj je DB sloupec odhad (jobFields ho zapisuje z JobFormu),
     data.estimatedHours/estimatedHours jsou legacy/import varianty. */
  const raw = (job.data && job.data.estimatedHours) || job.estimatedHours || job.odhad;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/* Tydenni analyza kapacity. Vystup:
     { avgWeeklyHours, maxWeeklyHours, trend, sustainableCapacity,
       currentCommitment, utilizationPct, status }
   trend: 'rising' | 'falling' | 'flat' (porovnani souctu cerstvejsi a
   starsi poloviny osmitydenniho okna s 10% prahem). */
export function weeklyCapacityAnalysis(jobs, options = {}) {
  const list = Array.isArray(jobs) ? jobs : [];
  const now = options.now instanceof Date ? options.now : new Date();
  const nowMs = now.getTime();
  const windowStart = nowMs - WINDOW_WEEKS * MS_PER_WEEK;

  /* Hodiny rozdelene do tydennich bucketu [0..7], bucket 0 = aktualni tyden
     (i castecny - prumery berevahu jen tydny s daty, takze dopad je mirny). */
  const buckets = new Array(WINDOW_WEEKS).fill(0);
  for (const job of list) {
    if (!job || job.smazano) continue;
    for (const session of sessionsOf(job)) {
      const minutes = Number(session && session.minutes);
      if (!Number.isFinite(minutes) || minutes <= 0) continue;
      const at = sessionTime(session);
      if (at === null || at < windowStart || at > nowMs + MS_PER_WEEK) continue;
      const idx = Math.floor((nowMs - at) / MS_PER_WEEK);
      if (idx >= 0 && idx < WINDOW_WEEKS) buckets[idx] += minutes / 60;
    }
  }

  const weeksWithData = buckets.filter((h) => h > 0);
  const totalHours = weeksWithData.reduce((sum, h) => sum + h, 0);
  const avgWeeklyHours =
    weeksWithData.length > 0 ? Math.round((totalHours / weeksWithData.length) * 10) / 10 : 0;
  const maxWeeklyHours = weeksWithData.length > 0
    ? Math.round(Math.max(...buckets) * 10) / 10
    : 0;

  /* Sustainable capacity: min(avg * 1.1, max week).
     10% headroom nad prumerem odrazi ze freelancer dokaze kratkodobe
     vystoupit nad bezny prumer bez zhorseni kvality. Zaroven ale nikdy
     neprekrocime nejvytizenejsi tyden poslednich 8 tydnu - pokud uz se
     ukazalo, ze max week je hranice jeho reality, planovani nad ni
     je presne ten overcommitment, ktery chceme detekovat. */
  const sustainableCapacity =
    avgWeeklyHours > 0
      ? Math.round(Math.min(avgWeeklyHours * 1.1, maxWeeklyHours) * 10) / 10
      : 0;

  /* Trend: soucty cerstvejsi poloviny okna (bucket 0-3) vs starsi (4-7),
     10% prah, aby sum neflipoval stav. Bez dat v jedne polovine = flat. */
  const recent = buckets.slice(0, 4).reduce((sum, h) => sum + h, 0);
  const older = buckets.slice(4).reduce((sum, h) => sum + h, 0);
  let trend = "flat";
  if (older > 0) {
    if (recent >= older * 1.1) trend = "rising";
    else if (recent <= older * 0.9) trend = "falling";
  } else if (recent > 0 && weeksWithData.length >= 4) {
    /* nove nasazena prace bez historie v okne - jen pri dostatecne hustote */
    trend = "rising";
  }

  /* Aktualni zavazek: soucet estimatedHours aktivnich zakazek.
     Jednoducha aproximace - neexistuje distribuce do tydnu, proto se
     porovnava primo s tydenni kapacitou jako hruba kontrola prekmitu. */
  let currentCommitment = 0;
  for (const job of list) {
    if (!jeAktivni(job)) continue;
    currentCommitment += estimatedHoursOf(job);
  }
  currentCommitment = Math.round(currentCommitment * 10) / 10;

  const utilizationPct =
    sustainableCapacity > 0
      ? Math.round((currentCommitment / sustainableCapacity) * 100)
      : null;

  let status = "under";
  if (utilizationPct !== null) {
    if (utilizationPct > 100) status = "over";
    else if (utilizationPct >= 60) status = "balanced";
  }

  return {
    avgWeeklyHours,
    maxWeeklyHours,
    trend,
    sustainableCapacity,
    currentCommitment,
    utilizationPct,
    status,
  };
}
