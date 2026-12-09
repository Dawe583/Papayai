/* Sdilene bajtove identicke utility extrahovane z finance.js, report.js,
   metrics.js, scenarios.js, kanban.js, brief.js a pushSubscription.js.
   Extrahovany POUZE verze shodne napric moduly; odlisne varianty zustavaji
   v puvodnich modulech beze zmeny chovani. */

const MS_PER_DAY = 86400000;

function text(hodnota) {
  return hodnota === null || hodnota === undefined ? "" : String(hodnota);
}

export function safeText(value) {
  return typeof value === "string" ? value : "";
}

export function wholeInRange(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

export function jeKalendarniDatum(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === s;
}

/* Faze muze chybet nebo byt retezcem, bezpecny prevod jako v Jobs.jsx. */
export function cisloFaze(job) {
  const f = Number(job && job.faze);
  return Number.isFinite(f) ? f : 0;
}

export function parseUtcDate(ymd) {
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

export function diffCalendarDays(fromStr, toStr) {
  const fromDt = parseUtcDate(fromStr);
  const toDt = parseUtcDate(toStr);
  if (!fromDt || !toDt) return null;
  return Math.round((toDt.getTime() - fromDt.getTime()) / MS_PER_DAY);
}

function castkaZaznamu(record) {
  const raw = record && (record.castka != null ? record.castka : record.amount);
  const number = Number(raw);
  return Number.isFinite(number) ? number : 0;
}

/* Kanonicka klasifikace prijmu/vydaje: explicitni typ ma prednost pred
   znamenkem. Sjednocuje drivejsi varianty z finance, metrics, cashScenarios
   a flatTax (druh/typ/type/kind/direction i data.typ). */
export function jeVydaj(record) {
  const data = record && record.data && typeof record.data === "object" ? record.data : {};
  const typ = text(
    (record && (record.druh || record.typ || record.type || record.kind || record.direction)) || data.typ
  ).trim().toLowerCase();
  if (["expense", "out", "vydaj", "naklad", "debit"].includes(typ)) return true;
  if (["income", "in", "prijem", "credit"].includes(typ)) return false;
  return castkaZaznamu(record) < 0;
}


/* Kanonicky zdroj odhadu hodin zakazky: DB sloupec odhad (jobFields/JobForm
   ho zapisuje). data.estimatedHours/estimatedHours jsou legacy/import varianty.
   Centralizovano - capacity, completionForecast a deadlineRisk mely tri
   privatni kopie, ktere odhad necetly (disconnect opraveny 2026-12-09). */
export function jobEstimatedHours(job) {
  if (!job || typeof job !== "object") return null;
  const raw = (job.data && job.data.estimatedHours) || job.estimatedHours || job.odhad;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}
