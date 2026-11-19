/* D89 - cisty trzni filtr (screener). Vstup se nemeni, zadne vedlejsi ucinky,
   zadny import store ani view. Komentare cesky bez diakritiky, vystupy anglicky.
   Vsechny znaky jsou ASCII, zakazane pomlcky U+2010 az U+2015 a U+2212 se sem
   nedostanou. */

/* Vychozi filtry: null znamena ignorovat prah, onlyPositive je vypnuty. */
export const SCREENER_DEFAULTS = {
  minCap: null,
  maxCap: null,
  minVolume: null,
  minChange24h: null,
  maxChange24h: null,
  onlyPositive: false,
};

/* Klicove pole realneho marketu pro jednotlive prahy. */
const CAP_KEY = "market_cap";
const VOLUME_KEY = "total_volume";
const CHANGE_KEY = "price_change_percentage_24h";

/* Prevod na konecne cislo, vse ostatni je pro nas chybejici hodnota. */
function cislo(hodnota) {
  if (hodnota === null || hodnota === undefined || hodnota === "") return null;
  const n = Number(hodnota);
  return Number.isFinite(n) ? n : null;
}

/* Spojeni vlozenych filtru s vychozimi, cizi klice se ignoruji. */
function normalize(filters) {
  const out = {};
  for (const key of Object.keys(SCREENER_DEFAULTS)) {
    const value = filters && typeof filters === "object" ? filters[key] : undefined;
    out[key] = value === undefined ? SCREENER_DEFAULTS[key] : value;
  }
  return out;
}

/* Test jednoho numerickeho prahu. Chybejici hodnota marketu neprojde, pokud je
   prah aktivni. min pouziva >= a max pouziva <=. */
function splnujePrah(hodnota, min, max) {
  const n = cislo(hodnota);
  if (n === null) return false;
  if (min !== null && !(n >= Number(min))) return false;
  if (max !== null && !(n <= Number(max))) return false;
  return true;
}

/* Filtr realnych marketu podle vlozenych prahu. Null prah se ignoruje,
   onlyPositive vyzaduje kladnou 24h zmenu. Vstupni pole ani jeho polozky se
   nemeni, vraci se nove pole. */
export function screenMarkets(markets, filters) {
  const seznam = Array.isArray(markets) ? markets : [];
  const f = normalize(filters);

  return seznam.filter((market) => {
    const m = market && typeof market === "object" ? market : {};

    if (f.minCap !== null || f.maxCap !== null) {
      if (!splnujePrah(m[CAP_KEY], f.minCap, f.maxCap)) return false;
    }
    if (f.minVolume !== null) {
      if (!splnujePrah(m[VOLUME_KEY], f.minVolume, null)) return false;
    }
    if (f.minChange24h !== null || f.maxChange24h !== null) {
      if (!splnujePrah(m[CHANGE_KEY], f.minChange24h, f.maxChange24h)) return false;
    }
    if (f.onlyPositive) {
      const zmena = cislo(m[CHANGE_KEY]);
      if (zmena === null || !(zmena > 0)) return false;
    }

    return true;
  });
}

/* Pocet aktivnich filtru. Ciselny prah je aktivni, kdyz neni null,
   onlyPositive je aktivni, kdyz je true. */
export function activeFilterCount(filters) {
  const f = normalize(filters);
  let pocet = 0;
  for (const key of Object.keys(SCREENER_DEFAULTS)) {
    const value = f[key];
    if (key === "onlyPositive") {
      if (value === true) pocet += 1;
    } else if (value !== null) {
      pocet += 1;
    }
  }
  return pocet;
}
