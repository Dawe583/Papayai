/* D110 A2 - time tracking -> faktura. Focus sessions ziji v job.data.sessions
   jako { id, minutes, note, startedAt, savedAt }. Fakturace je potvrzovaci:
   uzivatel vidi nevyfakturovane hodiny zakazky a jednim kliknutim vytvori
   fakturu; sessions se oznaci billedInvoiceId (idempotence pres data).
   Hodinova sazba je job.data.hourlyRate (CZK/h) - zakladni datovy kontrakt. */
import { newId } from "./records.js";

function sessionsOf(job) {
  return job && job.data && Array.isArray(job.data.sessions) ? job.data.sessions : [];
}

/* Bezici timer zakazky: data.timerStartedAt je ISO text startu. Nulovy/
   neplatny zaznam = timer nebezi. */
function timerStartedAtOf(job) {
  const raw = job && job.data ? job.data.timerStartedAt : null;
  if (!raw) return null;
  const ms = new Date(raw).getTime();
  return Number.isFinite(ms) ? String(raw) : null;
}

/* Start casoveho mereni na zakazce - patch pro updateRecord v podobe
   { data }. Kdyz timer uz bezi, vraci null (double-start je no-op). Cista
   funkce az na defaultni now. */
export function timerStartPatch(job, now = new Date()) {
  if (!job) return null;
  if (timerStartedAtOf(job)) return null;
  const data = job.data && typeof job.data === "object" ? { ...job.data } : {};
  data.timerStartedAt = (now instanceof Date ? now : new Date(now)).toISOString();
  return { data };
}

/* Stop beziciho timeru: vytvori session (minutes zaokrouhlene na cele
   minuty, minimum 1) a patch, ktery ji prida do data.sessions a odebere
   timerStartedAt. Vraci { session, patch } nebo null, kdyz timer nebezi. */
export function timerStopPayload(job, note, now = new Date()) {
  if (!job) return null;
  const startedAt = timerStartedAtOf(job);
  if (!startedAt) return null;
  const startMs = new Date(startedAt).getTime();
  const endMs = (now instanceof Date ? now : new Date(now)).getTime();
  const minutes = Math.max(1, Math.round((endMs - startMs) / 60000));
  const noteText = orezText(note);
  const session = {
    id: newId(),
    minutes,
    note: noteText === "" ? null : noteText,
    startedAt,
    savedAt: new Date(endMs).toISOString(),
  };
  const data = job.data && typeof job.data === "object" ? { ...job.data } : {};
  delete data.timerStartedAt;
  data.sessions = [...sessionsOf(job), session];
  return { session, patch: { data } };
}

/* Hodinova sazba zakazky v CZK/h. data.hourlyRate ma prednost; validni je
   kladne konecne cislo. 0 se chape jako zadna sazba - faktura za 0 Kc
   nema smysl a zakazka bez sazby se nefakturuje. */
export function hourlyRateForJob(job) {
  const raw = job && job.data ? job.data.hourlyRate : null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

/* Nevyfakturovane sessions jedne zakazky: bez billedInvoiceId, minutes > 0. */
export function unbilledSessions(job) {
  const out = [];
  for (const s of sessionsOf(job)) {
    if (!s || typeof s !== "object") continue;
    if (s.billedInvoiceId) continue;
    const minutes = Number(s.minutes);
    if (!Number.isFinite(minutes) || minutes <= 0) continue;
    out.push({ id: s.id ?? null, minutes, note: s.note || null, startedAt: s.startedAt || null });
  }
  return out;
}

/* Souhrn nevyfakturovane prace jedne zakazky. Vraci null kdyz neni co
   fakturovat (zadne sessions) - sazba chybi zvlast, to hlida UI. */
/* Fakturacni zaokrouhleni: opt-in per-job (job.data.zaokrouhleni minut).
   Standardni praxe freelancru - sessions se zaokrouhli NAHORU na increment
   pri fakturaci, raw minuty zustavaji v zaznamech netknute (zaokrouhleni je
   fakturacni rozhodnuti, ne prepis reality). 0/null/neplatne = exact. */
export function billingIncrementForJob(job) {
  const raw = job && job.data && Number(job.data.zaokrouhleni);
  if (!Number.isFinite(raw) || raw <= 1) return null;
  const step = Math.floor(raw);
  return step >= 2 && step <= 480 ? step : null;
}

/* Zaokrouhli minuty jedne session nahoru na nasobek incrementu. */
export function roundSessionMinutes(minutes, increment) {
  const m = Number.isFinite(minutes) ? minutes : 0;
  if (!Number.isFinite(increment) || increment <= 1) return m;
  if (m <= 0) return m;
  return Math.ceil(m / increment) * increment;
}

export function unbilledTimeSummary(job) {
  if (!job || !job.id) return null;
  const items = unbilledSessions(job);
  if (items.length === 0) return null;
  const increment = billingIncrementForJob(job);
  /* Rounding per-session, ne na sumu: kazdy performance blok se fakturuje
     zvlast zaokrouhleny - standardni freelancerska praxe. billableMinutes
     je fakturacni zaklad, minutes zustava raw pro transparentnost. */
  const rawMinutes = items.reduce((sum, s) => sum + s.minutes, 0);
  const minutes = increment
    ? items.reduce((sum, s) => sum + roundSessionMinutes(s.minutes, increment), 0)
    : rawMinutes;
  const rate = hourlyRateForJob(job);
  const amount = rate === null ? null : Math.round((minutes / 60) * rate);
  return {
    jobId: job.id,
    nazev: job.nazev || job.title || job.name || "Job",
    klient: job.klient || null,
    minutes,
    rawMinutes,
    billingIncrement: increment,
    hours: Math.round((minutes / 60) * 10) / 10,
    hourlyRate: rate,
    amount,
    sessionCount: items.length,
    items,
    oldestAt: items.reduce((min, s) => (s.startedAt && (!min || s.startedAt < min) ? s.startedAt : min), null),
  };
}

/* Fronta zakazek s nevyfakturovanym casem, serazena od nejstarsi session. */
export function unbilledJobsQueue(jobs) {
  const list = Array.isArray(jobs) ? jobs : [];
  const out = [];
  for (const job of list) {
    if (!job || job.smazano) continue;
    const summary = unbilledTimeSummary(job);
    if (summary) out.push(summary);
  }
  out.sort((a, b) => {
    if (!a.oldestAt) return 1;
    if (!b.oldestAt) return -1;
    return a.oldestAt < b.oldestAt ? -1 : a.oldestAt > b.oldestAt ? 1 : 0;
  });
  return out;
}

/* Unslop: pod hodinu citelne minuty ("45 min"), ne "0h" - v popisu faktury
   a hlaskach nula pusobi jako chyba dat. Od hodiny desetinna hodnota. */
function fmtHours(minutes) {
  if (minutes < 60) return minutes + " min";
  const h = minutes / 60;
  return (Math.round(h * 10) / 10).toString().replace(".", ",") + "h";
}

/* Payload faktury za nevyfakturovany cas. cislo doplnuje invoiceNumbering
   vrstva. amount null bez sazby - UI v tu chvili fakturu nevytvari. */
export function buildSessionInvoice(job, summary, { cislo = null, today, splatnost = null } = {}) {
  if (!job || !job.id || !summary || !(summary.minutes > 0)) return null;
  const issued = typeof today === "string" && /^\d{4}-\d{2}-\d{2}/.test(today) ? today.slice(0, 10) : null;
  return {
    cislo,
    popis: "Time " + fmtHours(summary.minutes) + " - " + summary.nazev,
    klient: job.klient || null,
    zakazka: job.id,
    castka: summary.amount,
    stav: "unpaid",
    vystaveno: issued,
    splatnost,
    zaplaceno: null,
    data: {
      fromTimeTracking: true,
      hours: summary.hours,
      /* Transparentnost zaokrouhleni pro PDF/exporty: raw vs billable. */
      rawHours: summary.billingIncrement ? Math.round((summary.rawMinutes / 60) * 10) / 10 : undefined,
      billingIncrementMinutes: summary.billingIncrement || undefined,
      hourlyRate: summary.hourlyRate,
      sessionCount: summary.sessionCount,
      /* Rozpis jednotlivych sessions pro viceradkovy popis na PDF. Hlavni
         popis zustava strohy (ISDOC, exporty, prehledy); timeLines doplnuji
         detail pro klienta - co presne se za hodiny delo. Poznamka chybi =
         null, ne prazdny retezec, at render pozna, ze nema co tisknout. */
      timeLines: (Array.isArray(summary.items) ? summary.items : []).map((s) => ({
        /* Per-line minuty musi byt konzistentni s fakturovanou sumou: pri
           aktivnim incrementu se tiskne zaokrouhlena hodnota, jinak by radky
           na PDF nesedely na celkovou castku. */
        hours: Math.round((roundSessionMinutes(s.minutes, summary.billingIncrement) / 60) * 10) / 10,
        note: typeof s.note === "string" && s.note.trim() ? s.note.trim() : null,
      })),
    },
  };
}

/* Oznaceni sessions jako zafakturovane - merge do job.data. Cista funkce:
   vraci nove data objekt nebo null, kdyz neni co menit. */
export function markSessionsBilled(job, invoiceId) {
  if (!job || !job.data || !invoiceId) return null;
  const sessions = sessionsOf(job);
  let changed = false;
  const nextSessions = sessions.map((s) => {
    if (!s || typeof s !== "object") return s;
    if (s.billedInvoiceId) return s;
    const minutes = Number(s.minutes);
    if (!Number.isFinite(minutes) || minutes <= 0) return s;
    changed = true;
    return { ...s, billedInvoiceId: invoiceId };
  });
  if (!changed) return null;
  return { ...job.data, sessions: nextSessions };
}

function orezText(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

/* Zmena jedne session - jen minuty a poznamka, jen nevyfakturovane.
   Vyfakturovane jsou soucasti fakturacni integrity. Cista funkce: vraci
   nove data objekt nebo null, kdyz neni co menit (neplatne cislo, zafakturovana
   session, nezname id, prazdny patch). */
export function updateSession(job, sessionId, patch) {
  if (!job || !job.data || !sessionId || !patch || typeof patch !== "object") return null;
  const sessions = sessionsOf(job);
  let changed = false;
  const nextSessions = sessions.map((s) => {
    if (!s || typeof s !== "object" || s.id !== sessionId) return s;
    if (s.billedInvoiceId) return s;
    const next = { ...s };
    if (patch.minutes !== undefined) {
      const n = Number(patch.minutes);
      if (!Number.isFinite(n) || n <= 0) return s;
      if (n === Number(s.minutes)) return s;
      next.minutes = n;
    }
    if (patch.note !== undefined) {
      const note = orezText(patch.note);
      const nextNote = note === "" ? null : note;
      if (nextNote !== (s.note || null)) next.note = nextNote;
    }
    if (next.minutes === s.minutes && next.note === s.note) return s;
    changed = true;
    return next;
  });
  if (!changed) return null;
  return { ...job.data, sessions: nextSessions };
}

/* Smazani jedne session - jen nevyfakturovane. Cista funkce: nove data
   objekt nebo null kdyz session neexistuje nebo je zafakturovana. */
export function removeSession(job, sessionId) {
  if (!job || !job.data || !sessionId) return null;
  const sessions = sessionsOf(job);
  const target = sessions.find((s) => s && s.id === sessionId);
  if (!target || target.billedInvoiceId) return null;
  return { ...job.data, sessions: sessions.filter((s) => s && s.id !== sessionId) };
}

/* Timesheet CSV export zakazky: radky pro klienta jako dukaz odpracovanych
   hodin. Serazeno podle startedAt vzestupne (chronologie prace); sessions
   bez startedAt jedou na konec. Sloupce jsou anglicke - klient casto
   necz ech. Cista funkce: zadne IO, jen tvar radku pro toCSV. */
export const TIMESHEET_COLUMNS = [
  { key: "date", label: "date" },
  { key: "minutes", label: "minutes" },
  { key: "hours", label: "hours" },
  { key: "note", label: "note" },
  { key: "billed", label: "billed" },
  { key: "invoice", label: "invoice" },
];

export function timesheetRows(job, { invoiceNumber } = {}) {
  const items = sessionsOf(job)
    .filter((s) => s && Number.isFinite(Number(s.minutes)) && Number(s.minutes) > 0)
    .slice()
    .sort((a, b) => {
      const da = a.startedAt ? String(a.startedAt) : "";
      const db = b.startedAt ? String(b.startedAt) : "";
      if (da === "" && db === "") return 0;
      if (da === "") return 1;
      if (db === "") return -1;
      return da < db ? -1 : da > db ? 1 : 0;
    });
  return items.map((s) => {
    const minutes = Number(s.minutes);
    const hours = Math.round((minutes / 60) * 100) / 100;
    const billed = Boolean(s.billedInvoiceId);
    return {
      date: s.startedAt ? String(s.startedAt).slice(0, 10) : "",
      minutes,
      hours,
      note: s.note || "",
      billed: billed ? "yes" : "no",
      invoice: billed && invoiceNumber ? invoiceNumber(s.billedInvoiceId) || "" : "",
    };
  });
}
