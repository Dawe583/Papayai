/* D89 - ciste metriky volatility z realneho cenoveho radu. Zadne vymyslene
   udaje, zadny import store ani view, zadne vedlejsi ucinky. Vstup se nikdy
   nemeni. Komentare cesky, vystupy anglicky. Vsechny znaky jsou ASCII,
   zakazane pomlcky U+2010 az U+2015 a U+2212 se sem nedostanou. */

/* Vraci true pouze pro konecne cislo. Text se nikdy neprevadi, aby se nic
   nevycitalo z neplatnych udaju. */
function finiteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

/* Vsechny tri vypoctove funkce berou stejny vstup: pole cen. Vystupem jsou
   desetinny vynosy (0.05 znamena 5 procent), kazdy index odpovida vstupu.
   Prvni polozka je null, protoze nema predchozi cenu. Tam kde je predchozi
   nebo aktualni cena nulova ci neplatna, je vystup take null. */
export function returns(values) {
  if (!Array.isArray(values)) return [];
  const out = new Array(values.length).fill(null);
  for (let i = 1; i < values.length; i += 1) {
    const prev = values[i - 1];
    const curr = values[i];
    if (!finiteNumber(prev) || !finiteNumber(curr) || prev === 0) continue;
    out[i] = (curr - prev) / prev;
  }
  return out;
}

/* Populacni smerodajna odchylka vynosu z cenoveho radu. Nejprve se spocitaji
   vynosy, pak se vyberou jen platna cisla a vypocita odchylka s delitelem N.
   Menez nez dve platne hodnoty znamena null. */
export function stddev(values) {
  const r = returns(values);
  const valid = [];
  for (const value of r) {
    if (finiteNumber(value)) valid.push(value);
  }
  if (valid.length < 2) return null;
  let sum = 0;
  for (const value of valid) sum += value;
  const mean = sum / valid.length;
  let sq = 0;
  for (const value of valid) {
    const d = value - mean;
    sq += d * d;
  }
  return Math.sqrt(sq / valid.length);
}

/* Rocni volatilita v procentech. Vezme populacni odchylku vynosu, nasobi ji
   druhou odmocninou z 365 a prevede na procenta. Kdyz odchylka neni k
   dispozici, vraci null. Konstanta 365 je pocet dnu v roce. */
export function annualizedVol(values) {
  const sd = stddev(values);
  if (sd === null) return null;
  return sd * Math.sqrt(365) * 100;
}

/* Popisek podle pasem rocni volatility v procentech: pod 30 nizka, pod 60
   stredni, pod 100 vysoka, jinak extremni. Neplatny vstup vraci null, aby se
   z chybejicich udaju nevyrobal popisek. */
export function volatilityLabel(annualPct) {
  if (!finiteNumber(annualPct)) return null;
  if (annualPct < 30) return "Low";
  if (annualPct < 60) return "Moderate";
  if (annualPct < 100) return "High";
  return "Extreme";
}
