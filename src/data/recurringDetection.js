/* W17: detekce opakujicich se vydaju z plateb. Freelancer plati Adobe,
   iCloud ci coworking mesicne, ale nema je zadane jako subscriptions -
   cash forecast je pak nevidina. Cista funkce grupuje vydaje podle
   normalizovaneho popisu a odhaduje frekvenci z intervalu. */

function normalizedPopis(popis) {
  return String(popis || "")
    .toLowerCase()
    .trim()
    /* cisla na konci (cislo faktury, mesic) nejsou soucast identity */
    .replace(/[\s\-#_:]*\d+[\s\-#_:]*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function jeVydajovaPlatba(p) {
  if (!p || p.smazano) return false;
  /* Fallback top-level druh: starsi/importovana data nemusi mit data envelope. */
  const typ = String((p.data && p.data.typ) || p.druh || "").toLowerCase();
  if (typ === "expense") return true;
  if (typ === "income") return false;
  return Number(p.castka) < 0;
}

function mesicKlice(datum) {
  return String(datum || "").slice(0, 7);
}

function dnyMezi(a, b) {
  const ms = Date.parse(b) - Date.parse(a);
  return Math.round(ms / 86400000);
}

/* Odhad frekvence z medianu intervalu v dnech: mesicni okolo 30 dni,
   rocni okolo 365. */
function estimateFrekvence(datumy) {
  if (datumy.length < 2) return "monthly";
  const serazene = [...datumy].sort();
  const intervaly = [];
  for (let i = 1; i < serazene.length; i += 1) {
    intervaly.push(dnyMezi(serazene[i - 1], serazene[i]));
  }
  const stredni = intervaly.slice().sort((a, b) => a - b)[Math.floor(intervaly.length / 2)];
  if (stredni >= 300) return "yearly";
  return "monthly";
}

/* Normalizace nazvu subscription pro dedupe - stejne pravidlo jako popis. */
function normalizedSubNazev(sub) {
  return normalizedPopis((sub && (sub.nazev || sub.name)) || "");
}

/* Detekce recurring patterns. Vstup: platby (min 2+ mesice historie),
   existujici subscriptions pro dedupe. Vystup serazen podle confidence. */
export function detectRecurringExpenses(payments, existingSubscriptions, options = {}) {
  const tolerance = Number.isFinite(options.amountTolerance) ? options.amountTolerance : 0.1;
  const list = Array.isArray(payments) ? payments : [];
  const subs = Array.isArray(existingSubscriptions) ? existingSubscriptions : [];
  const subNazvy = new Set(subs.filter((s) => s && !s.smazano).map(normalizedSubNazev));

  const skupiny = new Map();
  for (const p of list) {
    if (!jeVydajovaPlatba(p)) continue;
    const popis = normalizedPopis((p.data && p.data.popis) || p.popis || "");
    if (!popis) continue;
    const castka = Math.abs(Number(p.castka));
    if (!Number.isFinite(castka) || castka === 0) continue;
    const datum = String(p.zaplaceno || "").slice(0, 10);
    if (!datum) continue;
    const mena = String((p.data && p.data.mena) || p.mena || "CZK").toUpperCase();
    if (!skupiny.has(popis)) skupiny.set(popis, []);
    skupiny.get(popis).push({ castka, datum, mena });
  }

  const navrhy = [];
  for (const [popis, zaznamy] of skupiny) {
    /* dedupe: existujici subscription se stejnym nazvem se nenabizi */
    if (subNazvy.has(popis)) continue;
    const mesice = new Set(zaznamy.map((z) => mesicKlice(z.datum)));
    if (mesice.size < 2) continue;

    const prumer = zaznamy.reduce((s, z) => s + z.castka, 0) / zaznamy.length;
    const vsechnyVToleranci = zaznamy.every(
      (z) => Math.abs(z.castka - prumer) <= prumer * tolerance
    );
    if (!vsechnyVToleranci) continue;

    const mena = zaznamy[0].mena;
    const frekvence = estimateFrekvence(zaznamy.map((z) => z.datum));
    const lastSeen = zaznamy.map((z) => z.datum).sort().slice(-1)[0];
    /* confidence roste s poctem vyskytu, shodnost castky zakladem */
    const confidence = Math.min(0.95, 0.5 + zaznamy.length * 0.15);

    navrhy.push({
      description: popis,
      amount: Math.round(prumer * 100) / 100,
      currency: mena,
      frequency: frekvence,
      occurrences: zaznamy.length,
      confidence: Math.round(confidence * 100) / 100,
      lastSeen,
    });
  }

  return navrhy.sort((a, b) => b.confidence - a.confidence || b.amount - a.amount);
}
