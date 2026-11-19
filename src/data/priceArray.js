/* D91 - normalizace cenoveho radu na ploche pole cisel. Cisty helper bez
   vedlejsich ucinku, vstup se nikdy nemeni. Zadne vymyslene udaje: z vstupu
   se jen vyteci skutecna konecna cisla, nic se nedoplnuje. Komentare cesky,
   vystupy (nazvy funkci a navratove hodnoty) anglicky. Vsechny znaky jsou
   ASCII, zakazane pomlcky U+2010 az U+2015 a U+2212 se sem nedostanou. */

/* Rozbaleni vstupu na kandidatni pole. Prijmame rovnou pole, objekt s polozkou
   prices a take obal { data: { prices: ... } }. Vsechno ostatni je neplatne. */
function unwrap(input) {
  if (Array.isArray(input)) return input;
  if (input && typeof input === "object") {
    if (Array.isArray(input.prices)) return input.prices;
    const data = input.data;
    if (data && typeof data === "object" && Array.isArray(data.prices)) {
      return data.prices;
    }
  }
  return null;
}

/* Ploche pole konecnych cisel z libovolneho podporovaneho tvaru vstupu.
   Cislo bereme primo, nebo jako druhou polozku paru [timestamp, price],
   ktery vraci CoinGecko. Neplatne a nekonecne hodnoty preskocime, vystup je
   vzdy nove pole a neobsahuje nic navic. */
export function priceValues(input) {
  const arr = unwrap(input);
  if (!arr) return [];
  const out = [];
  for (const item of arr) {
    if (Array.isArray(item)) {
      const price = item[1];
      if (typeof price === "number" && Number.isFinite(price)) out.push(price);
    } else if (typeof item === "number" && Number.isFinite(item)) {
      out.push(item);
    }
  }
  return out;
}

/* Body pro graf: kazdemu cistemu cislu priradime indexove x a jeho y. Poradi
   odpovida vycistenemu poli cen, zadna hodnota se nepocita ani nevhazuje. */
export function pricePoints(input) {
  return priceValues(input).map((y, x) => ({ x, y }));
}
