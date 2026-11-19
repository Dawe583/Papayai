/* D89 - cista linearni regrese cenove rady vyhradne z realne historie. Zadne
   vymyslene udaje, zadny import store ani view, zadne vedlejsi ucinky. Vstup
   se nikdy nemeni. Vsechny znaky jsou ASCII, zakazane pomlcky U+2010 az
   U+2015 a U+2212 se do souboru nedostanou. Komentare cesky bez diakritiky,
   vystupy (popisky) anglicky. */

/* Ochrana pred zbytecne velkym vystupem z project(). */
const MAX_STEPS = 1000;

/* Pomer z prumeru, pod kterym je sklon povazovan za plochy (0,01 % na krok). */
const REL_FLAT = 0.0001;

/* Absolutni prah pro plochou radu, kdyz prumer k dispozici neni. */
const ABS_FLAT = 1e-9;

/* Regrese dava smysl jen na alespon dvou konecnych cislech. Cokoli jineho
   (prazdne pole, jeden prvek, null, NaN, retezce) vratime jako null. */
function rad(values) {
  if (!Array.isArray(values) || values.length < 2) return null;
  for (const y of values) {
    if (!Number.isFinite(y)) return null;
  }
  return values;
}

/* Linearni regrese metodou nejmensi ctyrcu. Nezavisle x jsou indexy 0 az
   n-1, zavisle y jsou realne ceny ze vstupu. Vraci sklon, prusecik s osou
   y, urcenost r2 a puvodni body. Vstup se nemeni, bodum se nemeni poradi. */
export function trendLine(values) {
  const v = rad(values);
  if (!v) return null;

  const n = v.length;
  const points = v.map((y, x) => ({ x, y }));

  let sumaY = 0;
  for (const y of v) sumaY += y;
  const prumerY = sumaY / n;
  const prumerX = (n - 1) / 2;

  let sxx = 0;
  let sxy = 0;
  let sstot = 0;
  for (let x = 0; x < n; x += 1) {
    const dx = x - prumerX;
    const dy = v[x] - prumerY;
    sxx += dx * dx;
    sxy += dx * dy;
    sstot += dy * dy;
  }

  const slope = sxy / sxx;
  const intercept = prumerY - slope * prumerX;

  let ssres = 0;
  for (let x = 0; x < n; x += 1) {
    const rozdil = v[x] - (slope * x + intercept);
    ssres += rozdil * rozdil;
  }

  let r2;
  if (sstot === 0) {
    /* Konstantni rada je presne vysvetlena, odchylka neni definovana. */
    r2 = 1;
  } else {
    r2 = 1 - ssres / sstot;
    if (!Number.isFinite(r2)) r2 = 0;
  }

  return { slope, intercept, r2, points };
}

/* Odhad dalsich hodnot z prolozene primky. Jde ciste o modelovy odhad
   odvozeny z realne historie, nikoli o nova namerena data. Bez platne
   historie nebo pri nulovem kroku vracime prazdne pole. */
export function project(values, steps) {
  const line = trendLine(values);
  if (!line) return [];

  let pocet = Number(steps);
  if (!Number.isFinite(pocet) || pocet < 0) pocet = 0;
  pocet = Math.floor(pocet);
  if (pocet > MAX_STEPS) pocet = MAX_STEPS;

  const n = line.points.length;
  const vystup = [];
  for (let i = 0; i < pocet; i += 1) {
    const x = n + i;
    vystup.push(line.slope * x + line.intercept);
  }
  return vystup;
}

/* Popisek smeru trendu. Volitelny prumer zapne relativni posouzeni plochosti
   vzhledem ke stredni hodnote rady. Bez prumeru se pouzije absolutni prah. */
export function trendLabel(slope, mean) {
  if (!Number.isFinite(slope)) return "Flat";
  const prah = Number.isFinite(mean) && mean > 0 ? Math.abs(mean) * REL_FLAT : ABS_FLAT;
  if (Math.abs(slope) <= prah) return "Flat";
  return slope > 0 ? "Uptrend" : "Downtrend";
}
