/* D89 - kurzy fiat men z verejneho Frankfurter API, bez klice. */
const API =
  "https://api.frankfurter.app/latest?from=USD&to=CZK,EUR,GBP";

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
