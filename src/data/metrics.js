/* D87 - metriky pro Whoop/Fomo prepis. Vsechny hodnoty jen ze store.data,
   zadna vymyslena data. UI anglicky, komentare cesky. Pomlcky v kodu i v
   textech jsou vzdy ASCII (U+002D), zakazane znaky U+2010 az U+2015 a
   U+2212 se do souboru nedostanou. */

import { amountInCzk } from "./invoiceCurrency.js";
import { cisloFaze, jeVydaj } from "./financeCore.js";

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

/* Strain: podil vydaju na celkovem peniznim toku za trailing 30 dni.
   Kalendarni mesic byl zacatkem mesice strukturalne 100% Heavy pro kazdeho
   (vydaje uz jsou, prijmy jeste neprišly) - ring tak prvni polovinu mesice
   krical falesny poplach a zbytecne stresoval (QA 2026-12-09). Trailing okno
   zachycuje i minulomesicni prijmy, ratio je stabilni a ve smerodatne
   interpretaci: kolik procent peněz, co ti protece, je outflow. Priznak
   zateze zustava: 100% = jen vydaje bez prijmu = skutecny problem.
   options.today umoznuje injekci data pro deterministicke testy. */
export function strainScore(data, options = {}) {
  const payments = aktivni(data && data.payments);
  /* String ISO "YYYY-MM-DD" se bere primo - new Date(str) je UTC ponoc
     a lokalni komponenty by v zapornych offsetech posunuly den zpet. */
  const dnesStr =
    typeof options.today === "string" && Number.isFinite(Date.parse(String(options.today).slice(0, 10) + "T00:00:00"))
      ? String(options.today).slice(0, 10)
      : (() => {
          const dnesRaw = options.today instanceof Date ? options.today : new Date();
          return (
            dnesRaw.getFullYear() + "-" + String(dnesRaw.getMonth() + 1).padStart(2, "0") + "-" + String(dnesRaw.getDate()).padStart(2, "0")
          );
        })();
  const msDne = Date.parse(dnesStr + "T00:00:00");
  if (!Number.isFinite(msDne)) return null;
  const msOknoStart = msDne - 29 * 86400000;
  let income = 0;
  let expense = 0;
  for (const p of payments) {
    const converted = castkaCzk(p);
    if (converted === null) continue;
    const d = datum(p);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
    const msRow = Date.parse(d + "T00:00:00");
    if (!Number.isFinite(msRow) || msRow > msDne || msRow < msOknoStart) continue;
    if (jeVydaj(p)) expense += Math.abs(converted);
    else income += Math.abs(converted);
  }
  const total = income + expense;
  if (total <= 0) return null;
  return Math.round((100 * expense) / total);
}

/* Mesicni vypal pro runway: trailing okno max 90 dni, normalizovane na mesic
   podle realneho pokryti daty. Month-to-date vydaje jako mesicni burn systematicky
   nadhodnocuji runway zacatkem mesice (9. den jsou vydaje jen 9 dni, ale delilo
   se jimi jako plnym mesicem - runway 3x vyssin nez realita, QA 2026-12-09).
   Pokryti = dny od nejstarsiho zaznamu, clamp 7..90: pod 7 dny je extrapolace
   sum, nad 90 staci okno. Freelance vydaje jsou prevazne mesicni recurring,
   trailing prumer je pro ne presny a jednorazovky vyhladi. */
function mesicniVypal(payments, dnesOverride) {
  const dnes = dnesOverride instanceof Date ? dnesOverride : new Date();
  const dnesStr =
    dnes.getFullYear() + "-" + String(dnes.getMonth() + 1).padStart(2, "0") + "-" + String(dnes.getDate()).padStart(2, "0");
  const msDne = Date.parse(dnesStr + "T00:00:00");
  if (!Number.isFinite(msDne)) return 0;
  const msOknoStart = msDne - 89 * 86400000;
  let total = 0;
  let nejstarsi = null;
  for (const p of payments) {
    const converted = castkaCzk(p);
    if (converted === null) continue;
    const d = datum(p);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
    if (!nejstarsi || d < nejstarsi) nejstarsi = d;
    /* Vydaje pocitame jen uvnitr trailing okna - starsi jsou mimo aktualni
       burn rate a nafoukavaly by ho (2 roky historie vs clamp 90 dni). */
    const msRow = Date.parse(d + "T00:00:00");
    if (jeVydaj(p) && Number.isFinite(msRow) && msRow >= msOknoStart) total += Math.abs(converted);
  }
  if (total <= 0 || !nejstarsi) return 0;
  const msStart = Date.parse(nejstarsi + "T00:00:00");
  if (!Number.isFinite(msStart)) return 0;
  const dnyRealne = Math.round((msDne - msStart) / 86400000) + 1;
  /* Pod tyden dat zadny odhad: burn z jednoho dne je fikce v libovolnem
     smeru a runway ring by ukazoval vymyslenou presnost - radsi No data,
     stejny princip jako focusScore (vlna metrics QA 2026-12-09). */
  if (dnyRealne < 7) return 0;
  const dnyPokryti = Math.min(90, dnyRealne);
  return (total / dnyPokryti) * 30.44;
}

/* Runway: mesice pokryti z zustatku a mesicniho vypalu, prevedene na ring
   0 az 100 (12 mesicu = plny ring). Bez vypalu nebo bez kladneho zustatku
   vraci null, vysledek je vzdy omezen na 100. */
export function runwayScore(data, options = {}) {
  const payments = aktivni(data && data.payments);
  const { balance } = penizniTok(payments);
  const dnesOverride = typeof options.today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(options.today)
    ? new Date(options.today + "T12:00:00")
    : null;
  const burn = mesicniVypal(payments, dnesOverride);
  if (burn <= 0 || balance <= 0) return null;
  const months = balance / burn;
  return Math.min(100, Math.round((months / PLNE_MESICU) * 100));
}

/* Barva je odkaz na token z design systemu, ne raw hex. Diky tomu se obe
   temy (tmava i svetla) prepnou same a do kodu se nedostane nova barva. */
function focusBand(value) {
  if (value === null) return { hint: "No data", color: "var(--track)" };
  if (value >= 67) return { hint: "Mostly delivered", color: "var(--accent-lime)" };
  if (value >= 34) return { hint: "In progress", color: "var(--warning)" };
  /* "Loading" znelo jako systemovy stav (data se nacitaji), ne jako stav
     prace - uzivatel cetl Focus 0 + Loading jako broken app. Just started
     je workload copy konzistentni s Mostly delivered / In progress. */
  return { hint: "Just started", color: "var(--danger)" };
}

function strainBand(value) {
  if (value === null) return { hint: "No data", color: "var(--track)" };
  if (value >= 67) return { hint: "Heavy", color: "var(--danger)" };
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
export function deriveMetrics(data, options = {}) {
  return {
    focus: metric("Focus", focusScore(data), focusBand),
    strain: metric("Strain", strainScore(data, options), strainBand),
    runway: metric("Runway", runwayScore(data, options), runwayBand),
  };
}
