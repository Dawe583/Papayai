/* D89 - ciste srovnani dvou realnych cenovych rad z grafu. Zadne vymyslene
   udaje, zadny import store ani view, zadne vedlejsi ucinky. Vstup se nemeni.
   Vsechny znaky v souboru jsou ASCII, zakazane pomlcky U+2010 az U+2015
   a U+2212 se sem nedostanou. Komentare cesky, vystupy anglicky. */

/* Cislo pouzijeme jen kdyz je konecne. Vsechno ostatni vcetne null, NaN
   a neciselnych hodnot prevedeme na null, aby se nic nevycitalo. */
function cislo(value) {
  return Number.isFinite(value) ? value : null;
}

/* Procentni zmena od startu do konce. Start musi byt kladne konecne cislo,
   jinak by deleni nulou dalo nekonecno. Vysledek je zase jen konecne cislo. */
function pctChange(start, end) {
  if (start === null || end === null || start <= 0) return null;
  const result = ((end - start) / start) * 100;
  return Number.isFinite(result) ? result : null;
}

/* Normalizace dvou rad na spolecnou osu indexu. Zakladnou kazde rady je jeji
   prvni cena, pocita se procentni zmena od te zakladny. Rady se srovnavaji
   podle indexu, vysledek je tak dlouhy jako kratsi z nich. Neplatna cena nebo
   neplatna zakladna daji null, nic se nedoplnuje a nic se nevymysli. */
export function normalizeSeries(pricesA, pricesB) {
  const a = Array.isArray(pricesA) ? pricesA : [];
  const b = Array.isArray(pricesB) ? pricesB : [];
  const baseA = cislo(a[0]);
  const baseB = cislo(b[0]);
  const length = Math.min(a.length, b.length);
  const rows = [];
  for (let i = 0; i < length; i += 1) {
    rows.push({
      x: i,
      a: pctChange(baseA, cislo(a[i])),
      b: pctChange(baseB, cislo(b[i])),
    });
  }
  return rows;
}

/* Zakladni statistiky rady: prvni a posledni cista cena a procentni zmena
   mezi nimi. Prazdna rada nebo neplatna zakladna zustava null. */
function stats(prices) {
  const arr = Array.isArray(prices) ? prices : [];
  const start = cislo(arr[0]);
  const end = cislo(arr[arr.length - 1]);
  return { start, end, changePct: pctChange(start, end) };
}

/* Souhrn srovnani dvou rad. Spread je rozdil procentnich zmen A minus B,
   tedy o kolik procent rada A predstihla radu B. Kdyz jedna zmena neni
   cislo, spread je null, aby se neporovnavalo s nevim cim. */
export function compareStats(a, b) {
  const sa = stats(a);
  const sb = stats(b);
  let spread = null;
  if (sa.changePct !== null && sb.changePct !== null) {
    const value = sa.changePct - sb.changePct;
    spread = Number.isFinite(value) ? value : null;
  }
  return {
    aStart: sa.start,
    aEnd: sa.end,
    aChangePct: sa.changePct,
    bStart: sb.start,
    bEnd: sb.end,
    bChangePct: sb.changePct,
    spread,
  };
}
