/* D89 - kurzy fiat men z verejneho Frankfurter API, bez klice.
   Prima adresa api.frankfurter.dev/v1: stara api.frankfurter.app presmerovava
   301 a preflight pres redirect bez CORS hlavicek browser zablokuje
   (produkcni converter CORS), takze kurzy nikdy nedorazily. */
const API =
  "https://api.frankfurter.dev/v1/latest?from=USD&to=CZK,EUR,GBP";
const HISTORICAL_API = "https://api.frankfurter.dev/v2";

function validDay(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  if (!match) return false;
  const parsed = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/* Historicky referencni kurz meny vuci CZK. */
export async function fetchHistoricalCzkRate(currency, date) {
  const base = String(currency || "").trim().toUpperCase();
  const day = String(date || "");
  if (!validDay(day) || !["CZK", "EUR", "USD"].includes(base)) {
    throw new Error("Historical FX rate unavailable");
  }
  if (base === "CZK") return { date: day, forDate: day, rate: 1 };
  try {
    const url = HISTORICAL_API + "/rate/" + base.toLowerCase() + "/czk?date=" + encodeURIComponent(day);
    const res = await fetch(url, { headers: { accept: "application/json" } });
    if (!res.ok) throw new Error("rate unavailable");
    const raw = await res.json();
    const rate = Number(raw && raw.rate);
    const returnedDate = String(raw && raw.date || "");
    if (
      String(raw && raw.base || "").toUpperCase() !== base ||
      String(raw && raw.quote || "").toUpperCase() !== "CZK" ||
      !Number.isFinite(rate) || rate <= 0 ||
      !validDay(returnedDate)
    ) throw new Error("invalid rate");
    return { date: returnedDate, forDate: day, rate };
  } catch {
    throw new Error("Historical FX rate unavailable");
  }
}

/* Aktualni kurzy vuci USD, chybejici pole jako null, chyba anglicky. */
export async function fetchFiatRates() {
  let raw;
  try {
    const res = await fetch(API, { headers: { accept: "application/json" } });
    if (!res.ok) throw new Error("Fiat rates unavailable");
    raw = await res.json();
  } catch {
    /* Sitove chyby i chybna odpoved anglicky, bez raw TypeError. */
    throw new Error("Fiat rates unavailable");
  }
  const rates = raw && raw.rates ? raw.rates : {};
  return {
    date: raw && raw.date != null ? raw.date : null,
    rates: {
      CZK: rates.CZK ?? null,
      EUR: rates.EUR ?? null,
      GBP: rates.GBP ?? null,
    },
  };
}
