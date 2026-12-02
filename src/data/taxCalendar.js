/* Vlna 23 - cesky danovy kalendar pro OSVC. Generuje povinne terminy:
   - OSSZ zalohy: mesicne, splatne do konce nasledujiciho mesice
   - VZP zalohy: mesicne, splatne do 8. dne nasledujiciho mesice
   - zalohy na dan z prijmu: ctvrtletne 15.6/15.9/15.12 (pri zaloze >30k;
     pololetni varianta pri nizsich zalohach je v praxi ridisi - generujeme
     ctvrtletni jako bezpecny default, komentar v UI)
   - danove priznani: papir 1.4., elektronicke 2.5.
   Vikendove datumy se posouvaji na nejblizsi nasledujici pracovni den
   (cesky spravni standard - lhuta konci nasledujici pracovni den). */

function pad2(n) {
  return String(n).padStart(2, "0");
}

function iso(y, m, d) {
  return y + "-" + pad2(m) + "-" + pad2(d);
}

function isWeekend(y, m, d) {
  const day = new Date(y, m - 1, d).getDay();
  return day === 0 || day === 6;
}

/* Posun datum na nasledujici pracovni den pokud padne na vikend. */
function shiftWeekend(y, m, d) {
  let dd = d;
  let mm = m;
  let yy = y;
  while (isWeekend(yy, mm, dd)) {
    const next = new Date(yy, mm - 1, dd + 1);
    yy = next.getFullYear();
    mm = next.getMonth() + 1;
    dd = next.getDate();
  }
  return iso(yy, mm, dd);
}

function daysInMonth(y, m) {
  return new Date(y, m, 0).getDate();
}

export function czechTaxDeadlines(year) {
  const y = Number(year);
  if (!Number.isInteger(y) || y < 2000 || y > 2100) return [];
  const out = [];
  /* Mesicni zalohy: zaloha za mesic M splatna v mesici M+1.
     Generujeme pro období M = 1..12 daneho roku. */
  for (let m = 1; m <= 12; m++) {
    const nextM = m === 12 ? 1 : m + 1;
    const nextY = m === 12 ? y + 1 : y;
    const monthKey = y + "-" + pad2(m);
    /* OSSZ: posledni den nasledujiciho mesice */
    const osszDay = daysInMonth(nextY, nextM);
    out.push({
      key: "ossz-zaloha-" + monthKey,
      label: "OSSZ zaloha " + monthKey,
      datum: shiftWeekend(nextY, nextM, osszDay),
      recurrence: "monthly",
      authority: "OSSZ",
      amount: null,
    });
    /* VZP: 8. den nasledujiciho mesice */
    out.push({
      key: "vzp-zaloha-" + monthKey,
      label: "VZP zaloha " + monthKey,
      datum: shiftWeekend(nextY, nextM, 8),
      recurrence: "monthly",
      authority: "VZP",
      amount: null,
    });
  }
  /* Zalohy na dan z prijmu - ctvrtletni schema */
  for (const [month, day] of [[6, 15], [9, 15], [12, 15]]) {
    out.push({
      key: "zaloha-dan-" + y + "-" + pad2(month),
      label: "Zaloha na dan z prijmu " + pad2(month) + "/" + y,
      datum: shiftWeekend(y, month, day),
      recurrence: "quarterly",
      authority: "FU",
      amount: null,
    });
  }
  /* Danove priznani za predchozi rok - termin v danem roce */
  out.push({
    key: "priznani-papir-" + y,
    label: "Danove priznani (papir) za " + (y - 1),
    datum: shiftWeekend(y, 4, 1),
    recurrence: "annual",
    authority: "FU",
    amount: null,
  });
  out.push({
    key: "priznani-elektronicke-" + y,
    label: "Danove priznani (elektronicke) za " + (y - 1),
    datum: shiftWeekend(y, 5, 2),
    recurrence: "annual",
    authority: "FU",
    amount: null,
  });
  return out.sort((a, b) => a.datum.localeCompare(b.datum));
}

/* Sync proti existing deadlines kolekci: match primarne pres data.taxKey,
   fallback label+datum kombinace (pro rucne zadane bez znacky). */
export function taxCalendarSync(existingDeadlines, year, options = {}) {
  const generated = czechTaxDeadlines(year);
  const existing = Array.isArray(existingDeadlines) ? existingDeadlines : [];
  const existingKeys = new Set();
  const existingLabelDate = new Set();
  for (const dl of existing) {
    if (!dl || dl.smazano) continue;
    const env = dl.data || {};
    if (env.taxKey) existingKeys.add(String(env.taxKey));
    const label = String(dl.text || dl.nazev || "").trim();
    const datum = String(dl.deadline || dl.termin || "").slice(0, 10);
    if (label && datum) existingLabelDate.add(label + "|" + datum);
  }
  const missing = [];
  const matched = [];
  for (const gen of generated) {
    if (existingKeys.has(gen.key) || existingLabelDate.has(gen.label + "|" + gen.datum)) {
      matched.push(gen);
    } else {
      missing.push(gen);
    }
  }
  return {
    missing,
    existing: matched,
    upToDate: missing.length === 0,
  };
}
