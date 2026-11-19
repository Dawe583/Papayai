/* D88 - cista logika cenovych upozorneni (alertu). Zadne vymyslene udaje,
   zadny import store ani view, zadne vedlejsi ucinky mimo predane objekty.
   Vsechny znaky v souboru jsou ASCII, zakazane pomlcky U+2010 az U+2015
   a U+2212 se do souboru nedostanou. Komentare cesky, vystupy anglicky. */

/* Vstupni pole muze chybet nebo mit jiny typ, vzdy vratime pole. */
function seznam(alerts) {
  return Array.isArray(alerts) ? alerts : [];
}

/* Cena pro dany coin. Mapa prices ma tvar { coinId: currentPrice }.
   Neznamy coin nebo neciselna cena znamena, ze alert nemuze spustit. */
function cena(prices, coinId) {
  if (!prices || typeof prices !== "object") return undefined;
  const hodnota = prices[coinId];
  return Number.isFinite(hodnota) ? hodnota : undefined;
}

/* Splneni podminky: pri smeru above musi cena dosahne nebo prekroci cil,
   pri smeru below musi cenu dosahnout nebo klesnout pod cil. Ostatni smery
   se nikdy nespousti a zustavaji aktivni. */
function splneno(alert, aktualniCena) {
  const cil = alert.target;
  if (!Number.isFinite(cil)) return false;
  if (aktualniCena === undefined) return false;
  if (alert.direction === "above") return aktualniCena >= cil;
  if (alert.direction === "below") return aktualniCena <= cil;
  return false;
}

/* Vyhodnoti vsechny alerty vuci aktualnim cenam. Vstup se nikdy nemeni:
   kazdy zaznam v triggered je nova kopie doplnena o triggered, cenu v_case
   spusteni a casovou znacku. Uz drive spustene alerty zustavaji v triggered
   beze zmeny, nesplnene zustavaji v active. */
export function checkAlerts(alerts, prices) {
  const triggered = [];
  const aktivni = [];
  const cas = new Date().toISOString();

  for (const alert of seznam(alerts)) {
    if (!alert || typeof alert !== "object") continue;
    if (alert.triggered) {
      triggered.push(alert);
      continue;
    }
    const aktualniCena = cena(prices, alert.coinId);
    if (splneno(alert, aktualniCena)) {
      triggered.push({
        ...alert,
        triggered: true,
        triggeredPrice: aktualniCena,
        triggeredAt: cas,
      });
    } else {
      aktivni.push(alert);
    }
  }

  return { triggered, active: aktivni };
}

/* Prehled poctu podle priznaku triggered. Null a cizi hodnoty se pocitaji
   jako aktivni, aby prehled vzdy sedel s delkami vystupu z checkAlerts. */
export function summarizeAlerts(alerts) {
  let aktivni = 0;
  let spustene = 0;
  for (const alert of seznam(alerts)) {
    if (alert && alert.triggered) spustene += 1;
    else aktivni += 1;
  }
  return { active: aktivni, triggered: spustene };
}

/* Overeni noveho alertu. Chybove zpravy jsou anglicky, po uspesne kontrole
   je error prazdny retezec. Target musi byt konecne cislo vetsi nez nula,
   direction je pouze above nebo below a coinId musi byt neprazdny retezec. */
export function validateAlert(alert) {
  /* D95 - vychozi hodnota parametru nekryje null, ten by pri rozkladu spadl. */
  const { coinId, target, direction } = alert || {};
  if (typeof coinId !== "string" || coinId.trim().length === 0) {
    return { ok: false, error: "coinId must be a non-empty string" };
  }
  if (!Number.isFinite(target) || target <= 0) {
    return { ok: false, error: "target must be a finite number greater than 0" };
  }
  if (direction !== "above" && direction !== "below") {
    return { ok: false, error: "direction must be 'above' or 'below'" };
  }
  return { ok: true, error: "" };
}
