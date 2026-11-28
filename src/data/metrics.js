/* D87 - metriky pro Whoop/Fomo prepis. Vsechny hodnoty jen ze store.data,
   zadna vymyslena data. UI anglicky, komentare cesky. Pomlcky v kodu i v
   textech jsou vzdy ASCII (U+002D), zakazane znaky U+2010 az U+2015 a
   U+2212 se do souboru nedostanou. */

import { amountInCzk } from "./invoiceCurrency.js";

const FAZE_HANDOVER = 5; // predani dila, v UI "In delivery"
const PLNE_MESICU = 12; // platny cil pro plny runway ring, ne data

/* Pomocniky prevezmeme verbatim z Dashboard.jsx, Jobs.jsx a Cash.jsx.
   Modul data nesmi importovat view, proto je logika zde zkopirovana se
   stejnou semantikou, ne s jinym vykladem. */

/* Pole z kontextu muze byt nedefinovane, vzdy vratime pole. */
function seznam(arr) {
  return Array.isArray(arr) ? arr : [];
}

/* Smazane zaznamy se nepocitaji, vsechny tabulky maji smazano. */
function aktivni(arr) {
  return seznam(arr).filter((r) => r && !r.smazano);
}

/* Supabase vraci ceske sloupce, anglicke klice jsou fallbackem. Nula je
   platna hodnota, proto ji test vynechava jen pri null/undefined/prazdnem retezci. */
function pole(rad, ...klice) {
  for (const klic of klice) {
    const hodnota = rad && rad[klic];
    if (hodnota !== null && hodnota !== undefined && hodnota !== "") return hodnota;
  }
  return "";
}

function text(hodnota) {
  return hodnota === null || hodnota === undefined ? "" : String(hodnota);
}

/* Faze muze chybet nebo byt retezcem, bezpecny prevod jako v Jobs.jsx. */
function cisloFaze(job) {
  const f = Number(job && job.faze);
  return Number.isFinite(f) ? f : 0;
}

/* Castka se jen cte z dat, nikdy se nevymysli. */
function castka(rad) {
  const n = Number(pole(rad, "amount", "castka"));
  return Number.isFinite(n) ? n : 0;
}

/* Datum z db je RRRR-MM-DD nebo ISO timestamp, klic mesice je prvnich 7 znaku. */
function datum(rad) {
  const hodnota = pole(rad, "date", "datum", "zaplaceno", "vystaveno", "paidAt");
  if (hodnota === null || hodnota === undefined || hodnota === "") return "";
  return String(hodnota).slice(0, 10);
}

function klicMesice(hodnota) {
  return text(hodnota).slice(0, 7);
}

function mesicDnes() {
  const n = new Date();
  return String(n.getFullYear()) + "-" + String(n.getMonth() + 1).padStart(2, "0");
}

/* Prijem versus vydaj urci explicitni typ, jinak znamenko castky. */
function castkaCzk(rad) {
  return amountInCzk(rad);
}

function jeVydaj(rad) {
  /* data.typ je primarni kanonicky kanal - sync vrstva ho tam zapisuje;
     top-level typ/type/kind jsou legacy. Bez nej se expense platby pocitaly
     jako prijmy, kdyz nemely zapornou castku (review domain low). */
  const typ = text(pole(rad, "type", "typ", "kind", "druh") || (rad && rad.data && rad.data.typ)).toLowerCase();
  if (["expense", "out", "vydaj", "naklad", "debit"].includes(typ)) return true;
  if (["income", "in", "prijem", "credit"].includes(typ)) return false;
  return castka(rad) < 0;
}

/* Penizni tok z plateb: zustatek, prijem a vydaj v aktualnim mesici.
   Identicky s vypoctem kpi v Cash.jsx, aby se cisla nikdy nerozlisila. */
function penizniTok(payments) {
  let balance = 0;
  let income = 0;
  let expense = 0;
  const mesic = mesicDnes();
  for (const p of payments) {
    const converted = castkaCzk(p);
    if (converted === null) continue;
    const n = Math.abs(converted);
    const vydaj = jeVydaj(p);
    balance += vydaj ? -n : n;
    if (klicMesice(datum(p)) === mesic) {
      if (vydaj) expense += n;
      else income += n;
    }
  }
  return { balance, income, expense };
}

/* Focus: podil dokoncenych zakazek a terminu na vsech zivych zaznamech.
   Zakazka je hotova fazi >= 5 nebo priznakem dokonceni, u terminu staci hotovo.
   Bez zaznamu vraci null, nikdy nulu z cizich dat. */
export function focusScore(data) {
  const jobs = aktivni(data && data.jobs);
  const deadlines = aktivni(data && data.deadlines);
  const universe = jobs.length + deadlines.length;
  if (universe === 0) return null;
  const hotoveJobs = jobs.filter(
    (j) => cisloFaze(j) >= FAZE_HANDOVER || Boolean(j.hotovo || j.completed || j.done)
  ).length;
  const hotoveTasks = deadlines.filter((d) => Boolean(d.hotovo)).length;
  return Math.round((100 * (hotoveJobs + hotoveTasks)) / universe);
}

/* Strain: podil vydaju na celkovem peniznim toku v aktualnim mesici.
   Castka / typ / datum cteny pres helpery z Cash.jsx, zadny novy udaj.
   Bez mesicniho toku vraci null. */
export function strainScore(data) {
  const payments = aktivni(data && data.payments);
  const { income, expense } = penizniTok(payments);
  const total = income + expense;
  if (total <= 0) return null;
  return Math.round((100 * expense) / total);
}

/* Runway: mesice pokryti z zustatku a mesicniho vypalu, prevedene na ring
   0 az 100 (12 mesicu = plny ring). Bez vypalu nebo bez kladneho zustatku
   vraci null, vysledek je vzdy omezen na 100. */
export function runwayScore(data) {
  const payments = aktivni(data && data.payments);
  const { balance, expense: burn } = penizniTok(payments);
  if (burn <= 0 || balance <= 0) return null;
  const months = balance / burn;
  return Math.min(100, Math.round((months / PLNE_MESICU) * 100));
}

/* Barva je odkaz na token z design systemu, ne raw hex. Diky tomu se obe
   temy (tmava i svetla) prepnou same a do kodu se nedostane nova barva. */
function focusBand(value) {
  if (value === null) return { hint: "No data", color: "var(--track)" };
  if (value >= 67) return { hint: "Most work delivered", color: "var(--accent-lime)" };
  if (value >= 34) return { hint: "Work in progress", color: "var(--warning)" };
  return { hint: "Pipeline loading", color: "var(--danger)" };
}

function strainBand(value) {
  if (value === null) return { hint: "No data", color: "var(--track)" };
  if (value >= 67) return { hint: "Heavy outflow", color: "var(--danger)" };
  if (value >= 34) return { hint: "Steady load", color: "var(--accent-violet)" };
  return { hint: "Light load", color: "var(--accent-cyan)" };
}

function runwayBand(value) {
  if (value === null) return { hint: "No data", color: "var(--track)" };
  if (value >= 50) return { hint: "Runway healthy", color: "var(--accent-lime)" };
  if (value >= 25) return { hint: "Runway watch", color: "var(--warning)" };
  return { hint: "Runway short", color: "var(--danger)" };
}

/* Sestavi popisky pro tri ringy. value je cislo nebo null pro no-data stav. */
function metric(label, value, band) {
  const { hint, color } = band(value);
  return { value, label, hint, color };
}

/* Verejny vstup pro ScoreHero: tri hotove objekty bez dalsiho vypoctu ve view. */
export function deriveMetrics(data) {
  return {
    focus: metric("Focus", focusScore(data), focusBand),
    strain: metric("Strain", strainScore(data), strainBand),
    runway: metric("Runway", runwayScore(data), runwayBand),
  };
}
