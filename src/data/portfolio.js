/* D89 - cista logika portfolia (drzene mince a jejich zhodnoceni).
   Zadne vymyslene udaje, zadny import store ani view, zadne vedlejsi
   ucinky mimo predane objekty a localStorage. Vsechny znaky v souboru
   jsou ASCII, zakazane pomlcky U+2010 az U+2015 a U+2212 se do souboru
   nedostanou. Komentare cesky, vystupy anglicky. */

import { scopedStorage } from "./storageScope.js";

const STORAGE_KEY = "papayai-portfolio-v1";

/* Vstupni pole muze chybet nebo mit jiny typ, vzdy vratime pole. */
function seznam(list) {
  return Array.isArray(list) ? list : [];
}

/* Konecne cislo vetsi nez nula, jinak null. Slouzi k validaci mnozstvi
   a nakupni ceny. */
function kladneCislo(hodnota) {
  return Number.isFinite(hodnota) && hodnota > 0 ? hodnota : null;
}

/* Cteni drzeb z localStorage. Chybi-li zaznam nebo je poskozeny, vratime
   prazdne pole. Try/catch kryje private mode, kde je localStorage
   nedostupny. Zadna predvyplnena data. */
export function readHoldings(userId, explicitStorage) {
  try {
    const storage = scopedStorage(explicitStorage || localStorage, userId);
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

/* Zapis drzeb do localStorage. Chyba v private mode se ignoruje. */
export function writeHoldings(list, userId, explicitStorage) {
  try {
    const storage = scopedStorage(explicitStorage || localStorage, userId);
    storage.setItem(STORAGE_KEY, JSON.stringify(seznam(list)));
  } catch {
    /* private mode - jen v pameti */
  }
}

/* Pridani nove pozice. Mnozstvi i nakupni cena musi byt konecna cisla
   vetsi nez nula, jinak se seznam nezmeni. ID je vygenerovane, ostatni
   pole se prebiraji z predaneho objektu bez vymyslenych hodnot. */
export function addHolding(list, holding) {
  /* D95 - vychozi hodnota parametru nekryje null, ten by pri rozkladu spadl. */
  const { coinId, symbol, amount, priceBuy, date } = holding || {};
  const mnozstvi = kladneCislo(amount);
  const nakup = kladneCislo(priceBuy);
  if (mnozstvi === null || nakup === null) return seznam(list);
  const drzba = {
    id: "holding-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8),
    coinId,
    symbol,
    amount: mnozstvi,
    priceBuy: nakup,
    date,
  };
  return [...seznam(list), drzba];
}

/* Odebrani pozice podle id. Puvodni seznam se nemeni. */
export function removeHolding(list, id) {
  return seznam(list).filter((item) => !item || item.id !== id);
}

/* Mapa aktualnich cen { coinId: current_price } z predanych trhu. Zaznam
   bez id nebo s neciselnou cenou se do mapy nedostane. */
function cenovaMapa(markets) {
  const mapa = new Map();
  for (const m of seznam(markets)) {
    if (!m || m.id === undefined || m.id === null) continue;
    if (Number.isFinite(m.current_price)) mapa.set(m.id, m.current_price);
  }
  return mapa;
}

/* Souhrn portfolia. Pro kazdou pozici hledame aktualni cenu podle coinId.
   Chybi-li cena, hodnota i PnL jsou null, nakupni naklad zustava. Do
   celkovych souctu vstupuji jen pozice se znamou cenou, aby totalPnl
   vzdy sedel jako totalValue minus totalCost. Zadne vymyslene hodnoty. */
export function portfolioStats(holdings, markets) {
  const ceny = cenovaMapa(markets);
  const rady = [];
  let totalValue = 0;
  let totalCost = 0;

  for (const drzba of seznam(holdings)) {
    if (!drzba || typeof drzba !== "object") continue;
    const mnozstvi = Number.isFinite(drzba.amount) ? drzba.amount : null;
    const nakup = Number.isFinite(drzba.priceBuy) ? drzba.priceBuy : null;
    const cost = mnozstvi !== null && nakup !== null ? mnozstvi * nakup : null;
    const price = ceny.has(drzba.coinId) ? ceny.get(drzba.coinId) : null;

    let value = null;
    let pnl = null;
    let pnlPct = null;

    if (price !== null && mnozstvi !== null && cost !== null) {
      value = mnozstvi * price;
      pnl = value - cost;
      pnlPct = cost > 0 ? (pnl / cost) * 100 : null;
      totalValue += value;
      totalCost += cost;
    }

    rady.push({
      ...drzba,
      price,
      value,
      cost,
      pnl,
      pnlPct,
    });
  }

  const totalPnl = totalValue - totalCost;
  const pnlPct = totalCost > 0 ? (totalPnl / totalCost) * 100 : null;

  return { totalValue, totalCost, totalPnl, pnlPct, rows: rady };
}
