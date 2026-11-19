/* D89 - Fear & Greed index z verejneho alternative.me API, bez klice. */
const BASE = "https://api.alternative.me/fng/";

/* Spolecny GET a kontrola odpovedi, chyby se hlasuji anglicky. */
async function getJson(path, errorMessage) {
  try {
    const res = await fetch(BASE + path, { headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(errorMessage);
    return await res.json();
  } catch (e) {
    /* Surova chyba site nebo parsovani se prevede na deklarovanou anglickou chybu. */
    throw new Error(errorMessage);
  }
}

/* Aktualni hodnota indexu. Chybejici pole vrati null, zadna vymyslena data. */
export async function fetchFearGreed() {
  const raw = await getJson("?limit=1&format=json", "Sentiment unavailable");
  const d = raw && Array.isArray(raw.data) ? raw.data[0] : null;
  if (!d || d.value == null || d.value_classification == null || d.timestamp == null) {
    return null;
  }
  return {
    value: Number(d.value),
    classification: String(d.value_classification),
    timestamp: String(d.timestamp),
  };
}

/* Popisek podle pasem 0-24 / 25-44 / 45-54 / 55-74 / 75-100. */
export function sentimentLabel(value) {
  if (value < 25) return "Extreme fear";
  if (value < 45) return "Fear";
  if (value < 55) return "Neutral";
  if (value < 75) return "Greed";
  return "Extreme greed";
}

/* Barva jako CSS token, stejna pasma jako popisek. */
export function sentimentColor(value) {
  if (value < 25) return "var(--danger)";
  if (value < 45) return "var(--warning)";
  if (value < 55) return "var(--text-secondary)";
  if (value < 75) return "var(--accent-lime)";
  return "var(--success)";
}
