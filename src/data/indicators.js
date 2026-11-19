/* D89 - ciste technicke indikatory z pole cen. Zadne vymyslene udaje, zadny
   import store ani view, zadne vedlejsi ucinky. Vstup se nikdy nemeni.
   Komentare cesky, vystupy anglicky. Vsechny znaky jsou ASCII, zakazane
   pomlcky U+2010 az U+2015 a U+2212 se sem nedostanou. */

/* Vraci vycistene pole cisel, nebo null kdyz vstup neni pole, je prazdny
   nebo obsahuje cokoliv jineho nez konecne cislo. Cisla se nikdy
   neprevadeji z textu, aby se nic nevycitalo z neplatnych udaju. */
function sanitize(values) {
  if (!Array.isArray(values) || values.length === 0) return null;
  const out = [];
  for (const value of values) {
    if (typeof value !== "number" || !Number.isFinite(value)) return null;
    out.push(value);
  }
  return out;
}

/* Perioda musi byt cele kladne cislo. Jinak indikator nema co pocitat. */
function validPeriod(period) {
  return Number.isInteger(period) && period >= 1;
}

/* RSI z prumerneho zisku a ztraty. Nulova ztrata znamna maximum, obe nuly
   znamnaji klidny trh, tedy neutralni 50. Vysledek je vzdy v intervalu 0 az 100. */
function rsiValue(avgGain, avgLoss) {
  if (avgLoss === 0) return avgGain === 0 ? 50 : 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

/* Jednoduchy klouzavy prumer. Prvni perioda minus jedna polozek je null,
   dale je prumer poslednich period hodnot. */
export function sma(values, period = 14) {
  if (!validPeriod(period)) return [];
  const v = sanitize(values);
  if (!v) return [];
  const out = [];
  let sum = 0;
  for (let i = 0; i < v.length; i += 1) {
    sum += v[i];
    if (i >= period) sum -= v[i - period];
    out.push(i >= period - 1 ? sum / period : null);
  }
  return out;
}

/* Exponencialni klouzavy prumer. Prvni hodnota je prumer prvni periody,
   dale se vyhlazuje koeficientem 2 deleno perioda plus jedna. */
export function ema(values, period = 14) {
  if (!validPeriod(period)) return [];
  const v = sanitize(values);
  if (!v) return [];
  const out = new Array(v.length).fill(null);
  if (v.length < period) return out;
  const k = 2 / (period + 1);
  let seed = 0;
  for (let i = 0; i < period; i += 1) seed += v[i];
  let prev = seed / period;
  out[period - 1] = prev;
  for (let i = period; i < v.length; i += 1) {
    prev = (v[i] - prev) * k + prev;
    out[i] = prev;
  }
  return out;
}

/* Wilderuv RSI. Potrebuje perioda plus jedna ceni, prvni hodnota je tedy
   az na indexu perioda. Zisky a ztraty se od druheho indexu vyhlazuji. */
export function rsi(values, period = 14) {
  if (!validPeriod(period)) return [];
  const v = sanitize(values);
  if (!v) return [];
  const out = new Array(v.length).fill(null);
  if (v.length <= period) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i += 1) {
    const d = v[i] - v[i - 1];
    if (d > 0) gain += d;
    else loss -= d;
  }
  let avgGain = gain / period;
  let avgLoss = loss / period;
  out[period] = rsiValue(avgGain, avgLoss);
  for (let i = period + 1; i < v.length; i += 1) {
    const d = v[i] - v[i - 1];
    const g = d > 0 ? d : 0;
    const l = d < 0 ? -d : 0;
    avgGain = (avgGain * (period - 1) + g) / period;
    avgLoss = (avgLoss * (period - 1) + l) / period;
    out[i] = rsiValue(avgGain, avgLoss);
  }
  return out;
}

/* Posledni nenulova hodnota z vysledku funkce fn, nebo null kdyz neni.
   Funkce dostava stejne vstupni pole a periodu, zadna data se nevymysli. */
export function latest(values, fn, period) {
  if (typeof fn !== "function") return null;
  const arr = fn(values, period);
  if (!Array.isArray(arr)) return null;
  for (let i = arr.length - 1; i >= 0; i -= 1) {
    const value = arr[i];
    if (typeof value === "number" && Number.isFinite(value)) return value;
  }
  return null;
}
