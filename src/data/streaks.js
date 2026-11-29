/* D87 - cisty vypocet streakyu a denni aktivity vyhradne z dat vlastnich poznimek.
   Zadne socialni udaje, zadne zebricky, zadne odhady, zadna data navic.
   activityFeed zobecnuje vstup: pracovni aktivita = poznamky + focus sessions
   z jobu, obe vlastni uzivatelovo rucni zaznamy. */

/* Sestaveni kalendarniho dne v mistnim case do tvaru RRRR-MM-DD. */
function key(r, m, d) {
  return r + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
}

/* Vrat RRRR-MM-DD z ISO retezce nebo z Date, vzdy podle mistniho casu.
   Cisty datum nechame bez posunu, timestamp prevedeme na lokalni den. */
export function dayKey(value) {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return "";
    return key(value.getFullYear(), value.getMonth() + 1, value.getDate());
  }
  if (typeof value !== "string") return "";
  const cast = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!cast) return "";
  const r = Number(cast[1]);
  const m = Number(cast[2]);
  const d = Number(cast[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return key(r, m, d);
  const datum = new Date(value);
  if (Number.isNaN(datum.getTime())) return "";
  return key(datum.getFullYear(), datum.getMonth() + 1, datum.getDate());
}

/* Mnozina dni, ve kterych si uzivatel neco zapsal. */
function daySet(notes) {
  const seznam = Array.isArray(notes) ? notes : [];
  const dny = new Set();
  for (const n of seznam) {
    const klic = dayKey(n && n.cas);
    if (klic) dny.add(klic);
  }
  return dny;
}

/* Pocet po sob jdoucich dnu musi koncit dnes nebo vcera. Starsi posledni
   zaznam znamena nulu. lastDate je den, na kterem streak konci. */
export function noteStreak(notes) {
  const dny = daySet(notes);
  if (dny.size === 0) return { count: 0 };

  const dnes = new Date();
  const dnesKlic = key(dnes.getFullYear(), dnes.getMonth() + 1, dnes.getDate());
  const vcera = new Date(dnes.getFullYear(), dnes.getMonth(), dnes.getDate() - 1);
  const vceraKlic = key(vcera.getFullYear(), vcera.getMonth() + 1, vcera.getDate());

  let kotevni = null;
  if (dny.has(dnesKlic)) kotevni = dnes;
  else if (dny.has(vceraKlic)) kotevni = vcera;
  if (!kotevni) return { count: 0 };

  const lastDate = key(kotevni.getFullYear(), kotevni.getMonth() + 1, kotevni.getDate());
  let pocet = 0;
  const kurzor = new Date(kotevni.getFullYear(), kotevni.getMonth(), kotevni.getDate());
  while (dny.has(key(kurzor.getFullYear(), kurzor.getMonth() + 1, kurzor.getDate()))) {
    pocet += 1;
    kurzor.setDate(kurzor.getDate() - 1);
  }
  return { count: pocet, lastDate };
}

/* Poslednich N dnu od nejstarsiho po nejnovejsi. active znamena vlastni
   zaznam daneho dne, zadne odvozovani ani doplnovani dat. */
export function heatDays(notes, count = 28) {
  const dny = daySet(notes);
  const n = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 28;
  const dnes = new Date();
  const zaklad = new Date(dnes.getFullYear(), dnes.getMonth(), dnes.getDate());
  const vysledek = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    const den = new Date(zaklad.getFullYear(), zaklad.getMonth(), zaklad.getDate() - i);
    const klic = key(den.getFullYear(), den.getMonth() + 1, den.getDate());
    vysledek.push({ date: klic, active: dny.has(klic) });
  }
  return vysledek;
}

/* Sjednoceni zdroju aktivity pro streak widget: poznamky (cas) a focus
   sessions (startedAt) se prevedou na jeden tvar {cas}, ktery daySet umi.
   Sessions bez casu se preskakuji - zadne odvozovani z createdAt zaznamu,
   jinak by streak fungoval i pri cistem importu bez realne aktivity. */
export function activityFeed(notes, jobs) {
  const out = [];
  for (const n of Array.isArray(notes) ? notes : []) {
    if (!n || n.smazano) continue;
    const cas = typeof n.cas === "string" ? n.cas : null;
    if (cas) out.push({ cas });
  }
  for (const job of Array.isArray(jobs) ? jobs : []) {
    if (!job || job.smazano || !job.data) continue;
    const sessions = Array.isArray(job.data.sessions) ? job.data.sessions : [];
    for (const s of sessions) {
      if (!s || typeof s !== "object") continue;
      const cas = typeof s.startedAt === "string" ? s.startedAt : null;
      if (cas) out.push({ cas });
    }
  }
  return out;
}
