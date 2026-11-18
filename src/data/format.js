/* D87 - ciste formatovaci helpery. Vstup se nemeni, vystup je vzdy text pro UI. */

const NOT_RECORDED = "Not recorded";

/* Penize pres Intl podle meny. Chyba meny nesmi zrusit render. */
export function money(value, currency = "CZK") {
  if (value == null) return NOT_RECORDED;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return String(value);
  }
}

/* Zkraceni velkych cisel na jedno desetinarne misto: 1200 -> 1.2k, 3400000 -> 3.4M. */
export function compact(value) {
  if (value == null) return NOT_RECORDED;
  const n = Number(value);
  if (!Number.isFinite(n)) return NOT_RECORDED;
  const abs = Math.abs(n);
  const steps = [
    [1e9, "B"],
    [1e6, "M"],
    [1e3, "k"],
  ];
  for (const [limit, suffix] of steps) {
    if (abs >= limit) {
      const scaled = Math.round((n / limit) * 10) / 10;
      return `${scaled}${suffix}`;
    }
  }
  return String(n);
}

/* Kratke datum v anglictine, napr. Nov 19, 2026. */
export function dateLabel(iso) {
  if (iso == null) return NOT_RECORDED;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return NOT_RECORDED;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

/* Procenta uz jako cislo, napr. 42 -> 42%. */
export function percent(value, digits = 0) {
  if (value == null) return NOT_RECORDED;
  const n = Number(value);
  if (!Number.isFinite(n)) return NOT_RECORDED;
  return `${n.toFixed(digits)}%`;
}

/* Dnes a vcera podle kalendarnich dnu, jinak kratke datum. */
export function relativeDay(iso) {
  if (iso == null) return NOT_RECORDED;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return NOT_RECORDED;
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const today = startOfDay(new Date());
  const thatDay = startOfDay(date);
  const diff = Math.round((today.getTime() - thatDay.getTime()) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return dateLabel(iso);
}

/* Signed cislo se znamenkem, napr. 42 -> +42, -12 -> -12. */
export function signed(value) {
  if (value == null) return NOT_RECORDED;
  const n = Number(value);
  if (!Number.isFinite(n)) return NOT_RECORDED;
  const prefix = n > 0 ? "+" : "";
  return `${prefix}${n}`;
}
