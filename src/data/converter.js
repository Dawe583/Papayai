/* D88 - čistý převodník mincí. Vstup se nemění, výsledek je číslo nebo null. */

/* Kontrola, zda je hodnota skutečně konečné číslo. Řetězce se nepřevádí. */
function isNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

/* Převod částky mince A na minci B podle jejich cen v USD.
   Vzorec: amount * fromPriceUsd / toPriceUsd.
   Neplatný vstup, nulová cena nebo přetečení vrátí null. */
export function convert(amount, fromPriceUsd, toPriceUsd) {
  if (!isNumber(amount) || !isNumber(fromPriceUsd) || !isNumber(toPriceUsd)) return null;
  if (fromPriceUsd <= 0 || toPriceUsd <= 0) return null;
  const result = (amount * fromPriceUsd) / toPriceUsd;
  return Number.isFinite(result) ? result : null;
}

/* Kurz: 1 jednotka A odpovídá kolika jednotkám B.
   Vzorec: fromPriceUsd / toPriceUsd. Neplatný vstup vrátí null. */
export function rate(fromPriceUsd, toPriceUsd) {
  if (!isNumber(fromPriceUsd) || !isNumber(toPriceUsd)) return null;
  if (fromPriceUsd <= 0 || toPriceUsd <= 0) return null;
  const result = fromPriceUsd / toPriceUsd;
  return Number.isFinite(result) ? result : null;
}

/* Rozbor textu částky ve formátu '1,234.56' nebo '1234.56'.
   Tisícové čárky se odstraní, desetinná tečka zůstane.
   Neplatný nebo prázdný text vrátí null. Konečné číslo projde. */
export function parseAmount(text) {
  if (isNumber(text)) return text;
  if (typeof text !== "string") return null;
  const cleaned = text.trim().replace(/,/g, "");
  if (cleaned === "") return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

/* Možnosti mincí pro výběr: pouze položky s reálnými daty.
   Položka musí mít id, symbol, název a číselnou cenu.
   Položky označené jako demo, mock nebo placeholder se přeskočí. */
export function coinOptions(markets) {
  if (!Array.isArray(markets)) return [];
  const options = [];
  for (const market of markets) {
    if (!market || typeof market !== "object") continue;
    if (market.demo || market.mock || market.placeholder || market.isDemo === true) continue;
    const { id, symbol, name } = market;
    const price = market.current_price != null ? market.current_price : market.price;
    if (typeof id !== "string" || id === "") continue;
    if (typeof symbol !== "string" || symbol === "") continue;
    if (typeof name !== "string" || name === "") continue;
    if (!isNumber(price)) continue;
    options.push({ id, symbol, name, price });
  }
  return options;
}

/* Kurz fiat meny vuci USD z mechanismu fetchFiatRates (frankfurter).
   UsdPerUnit rika, kolik USD stoji jedna jednotka fiat meny: frankfurter
   vraci CZK za 1 USD, takze usdPerUnit je 1 / rate. Nula, zaporna hodnota
   nebo neciselny vstup vrati null a mena se v nabidce neobjevi. */
export function fiatUsdPrice(rateUsdToFiat) {
  if (!isNumber(rateUsdToFiat) || rateUsdToFiat <= 0) return null;
  const result = 1 / rateUsdToFiat;
  return Number.isFinite(result) ? result : null;
}
