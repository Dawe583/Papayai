/* D87 - ciste formatovaci helpery. Vstup se nemeni, vystup je vzdy text pro UI. */

const NOT_RECORDED = "Not recorded";

/* Penize pres Intl podle meny. Chyba meny nesmi zrusit render. */
export function money(value, currency = "CZK") {
  if (value == null) return NOT_RECORDED;
  /* D95 - neciselna nebo nekonecna castka se nesmi vypsat jako NaN ci nekonecno. */
  const n = Number(value);
  if (!Number.isFinite(n)) return NOT_RECORDED;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(n);
  } catch {
    return String(value);
  }
}

/* Zkraceni velkych cisel na jedno desetinne misto: 1200 -> 1.2K, 3400000 -> 3.4M.
   Jedina implementace pro celou appku - market cap, supply i volume sdili stupne. */
export function compact(value) {
  const out = shorten(value);
  return out == null ? NOT_RECORDED : out;
}

/* D95 - cisty datum RRRR-MM-DD je kalendarni den, ne pulnoc v UTC. Bez toho
   se v pasmech zapadne od UTC zobrazil predchozi den. Vse ostatni cte Date. */
function parseDate(iso) {
  const date = new Date(iso);
  if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return date;
  if (Number.isNaN(date.getTime())) return date;
  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/* Kratke datum v anglictine, napr. Nov 19, 2026. */
export function dateLabel(iso) {
  if (iso == null) return NOT_RECORDED;
  const date = parseDate(iso);
  if (Number.isNaN(date.getTime())) return NOT_RECORDED;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

/* Den v tydnu a kratke datum, napr. Tuesday, Dec 1, 2026. */
export function weekdayDateLabel(iso) {
  if (iso == null) return NOT_RECORDED;
  const date = parseDate(iso);
  if (Number.isNaN(date.getTime())) return NOT_RECORDED;
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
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
  const date = parseDate(iso);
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

/* Interni zkracovani castky na T/B/M/K. Vraci null pri neplatnem vstupu. */
function shorten(value) {
  if (value == null) return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const abs = Math.abs(n);
  const steps = [
    [1e12, "T"],
    [1e9, "B"],
    [1e6, "M"],
    [1e3, "K"],
  ];
  for (let i = 0; i < steps.length; i += 1) {
    const [limit, suffix] = steps[i];
    if (abs >= limit) {
      const scaled = Math.round((n / limit) * 10) / 10;
      /* D95 - zaokrouhleni muze dat 1000 jednotek, to uz patri o stupen vys. */
      if (i > 0 && Math.abs(scaled) >= 1000) return `${scaled / 1000}${steps[i - 1][1]}`;
      return `${scaled}${suffix}`;
    }
  }
  return String(n);
}

/* Cena s prizpusobivym poctem desetinnych mist a dolarovou znackou. */
export function formatPrice(value) {
  if (value == null) return NOT_RECORDED;
  const n = Number(value);
  if (!Number.isFinite(n)) return NOT_RECORDED;
  const abs = Math.abs(n);
  /* Male ceny potrebuji vic mist nez 4: SHIB/PEPE pod $0.01 jinak vyjdou
     jako $0.0000. Pod $0.01 drzime 4 vyznamove cislice v rozmezi 6 az 8
     desetinnych mist, pod $1 zustavaji 4 mista, vyssi ceny 2 nebo 0. */
  const digits =
    abs > 0 && abs < 0.01
      ? Math.min(8, Math.max(6, 3 - Math.floor(Math.log10(abs))))
      : abs < 1
        ? 4
        : abs < 100
          ? 2
          : 0;
  /* Tisicove oddelovace jako money() - "$13,914" misto "$13914" (audit vlna 24). */
  return "$" + n.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/* Trzni kapitalizace jako zkracena castka, napr. 1.2T nebo 890M. */
export function formatMarketCap(value) {
  const out = shorten(value);
  return out == null ? NOT_RECORDED : out;
}

/* Objem jako zkracena castka s dolarovou znackou, napr. $45.3B. */
export function formatVolume(value) {
  const out = shorten(value);
  return out == null ? NOT_RECORDED : `$${out}`;
}

/* Procento se znamenkem, napr. 2.34 -> +2.34%, -1.2 -> -1.20%. */
export function formatPercent(value, digits = 2) {
  if (value == null) return NOT_RECORDED;
  const n = Number(value);
  if (!Number.isFinite(n)) return NOT_RECORDED;
  const prefix = n > 0 ? "+" : "";
  return `${prefix}${n.toFixed(digits)}%`;
}

/* Nabidka (supply) se zkratkou a symbolem, napr. 19.8M BTC. */
export function formatSupply(value, symbol) {
  const out = shorten(value);
  if (out == null) return NOT_RECORDED;
  return symbol ? `${out} ${symbol}` : out;
}

/* Kratke datum z casove znacky, tedy timestampu v milisekundach. */
export function formatDate(ts) {
  return dateLabel(ts);
}
