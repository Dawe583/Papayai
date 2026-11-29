/* D110 A5 - pausalni dan OSVC: pasma, limity prijmu a vyuziti limitu.
   Rocne zavisla tabulka - 2026 overeno u zdroje 28. 11. 2026 (verejny.cz /
   financni sprava): 1. pasmo zpetne snizeno z 9 984 na 9 162 Kc z duvodu
   navratu socialniho pojisteni na 35 % prumerne mzdy.
   Limity prijmu paušálního rezimu: 1. pasmo do 1 mil., 2. do 1,5 mil.,
   3. do 2 mil. Kc (od novek 2023). */

export const FLAT_TAX_YEARS = {
  "2026": {
    bands: [
      { band: 1, monthlyCzk: 9162, limitCzk: 1000000 },
      { band: 2, monthlyCzk: 16745, limitCzk: 1500000 },
      { band: 3, monthlyCzk: 27139, limitCzk: 2000000 },
    ],
  },
  /* 2025 pred zpetnou novelou - bez oficialniho overeni v teto codebaze,
     drzime dosavadni konstanty a oznacujeme fallback. */
  fallback: {
    bands: [
      { band: 1, monthlyCzk: 9984, limitCzk: 1000000 },
      { band: 2, monthlyCzk: 16745, limitCzk: 1500000 },
      { band: 3, monthlyCzk: 27139, limitCzk: 2000000 },
    ],
  },
};

export function flatTaxTableForYear(year) {
  const key = String(year);
  return FLAT_TAX_YEARS[key] || FLAT_TAX_YEARS.fallback;
}

/* Mesicni castka pasma pro dany rok - zdroj pravdy i pro TAX_RESERVE_MODES. */
export function flatBandMonthlyCzk(band, year) {
  const table = flatTaxTableForYear(year);
  const row = table.bands.find((b) => b.band === Number(band));
  return row ? row.monthlyCzk : null;
}

/* Povinne pasmo podle YTD prijmu: 1/2/3 nebo null nad limit 2 mil.
   (pausalni rezim pak neni mozny). Hranice jsou inklinzivni shora. */
export function requiredFlatBand(ytdIncomeCzk, year) {
  const income = Number(ytdIncomeCzk);
  if (!Number.isFinite(income) || income < 0) return null;
  const table = flatTaxTableForYear(year);
  for (const row of table.bands) {
    if (income <= row.limitCzk) return row.band;
  }
  return null;
}

/* Kompletni widget summary: zvolene pasmo (modeId cz_band_N) vs povinne
   pasmo z YTD prijmu, vyuziti limitu, projekce do konce roku, mesicni
   zaloha a rezerva za ubehle mesice.
   - elapsedMonths: mesice hodnoceneho roku (taxReserveSummary pocita stejne)
   - projection: linearni YTD/elapsed * 12 - orientacni, ne vyrok */
function text(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

/* Stejny kontrakt jako jeVydaj v finance.js: explicitni druh ma prednost,
   znamenko castky je fallback. Cizi mena se bere pres data.castkaCzk, kdyz
   je zamcena - limit pasma je v CZK, takze prijmy musi byt v CZK. */
function jeVydajPlatby(p) {
  const typ = text((p && (p.druh || p.typ || p.type || p.kind)) || (p && p.data && p.data.typ)).toLowerCase();
  if (["expense", "out", "vydaj", "naklad", "debit"].includes(typ)) return true;
  if (["income", "in", "prijem", "credit"].includes(typ)) return false;
  return Number(p && (p.castka != null ? p.castka : p.amount)) < 0;
}

function castkaCzkPlatby(p) {
  if (p && p.data && typeof p.data.castkaCzk === "number" && Number.isFinite(p.data.castkaCzk)) {
    return Math.abs(p.data.castkaCzk);
  }
  /* Cizomenova platba bez zamcene castkaCzk se face-value NEmicha do CZK
     souctu - 1000 EUR by se pocitalo jako 1000 Kc a podhodnotilo limit
     pasma (review high #18). Konzervativni skip; kurzove dolozene platby
     pres amountInCzk pokryva data.castkaCzk z create-paths. */
  const mena = text(p && p.data && p.data.mena).toUpperCase();
  if (mena !== "" && mena !== "CZK") {
    const kurz = Number(p && p.data && p.data.kurzCzk);
    if (!(Number.isFinite(kurz) && kurz > 0)) return 0;
    const n = Number(p && (p.castka != null ? p.castka : p.amount));
    return Number.isFinite(n) ? Math.abs(n) * kurz : 0;
  }
  const n = Number(p && (p.castka != null ? p.castka : p.amount));
  return Number.isFinite(n) ? Math.abs(n) : 0;
}

function datumPlatby(p) {
  const v = p && (p.zaplaceno || p.datum || p.date || p.vystaveno || p.paidAt);
  return v === null || v === undefined || v === "" ? "" : String(v).slice(0, 10);
}

export function flatTaxSummary(payments = [], { modeId = null, year, elapsedMonths } = {}) {
  const rows = (Array.isArray(payments) ? payments : []).filter((p) => p && !p.smazano);
  const targetYear = String(year || new Date().getFullYear());
  let ytdIncome = 0;
  for (const p of rows) {
    if (jeVydajPlatby(p)) continue;
    if (datumPlatby(p).slice(0, 4) !== targetYear) continue;
    ytdIncome += castkaCzkPlatby(p);
  }
  const table = flatTaxTableForYear(targetYear);
  const months = Number.isFinite(elapsedMonths) ? Math.max(0, Math.min(12, elapsedMonths)) : null;
  const required = requiredFlatBand(ytdIncome, targetYear);
  const selectedRow = modeId && /^cz_band_(\d)$/.exec(modeId)
    ? table.bands.find((b) => b.band === Number(/^cz_band_(\d)$/.exec(modeId)[1])) || null
    : null;
  const requiredRow = required === null ? null : table.bands.find((b) => b.band === required) || null;
  const activeRow = requiredRow || table.bands[table.bands.length - 1];
  const utilization = activeRow ? ytdIncome / activeRow.limitCzk : null;
  const projectedAnnual = months && months > 0 ? Math.round((ytdIncome / months) * 12) : null;
  const projectedBand = projectedAnnual === null ? null : requiredFlatBand(projectedAnnual, targetYear);
  return {
    year: targetYear,
    ytdIncome: Math.round(ytdIncome),
    requiredBand: required,
    overLimit: required === null,
    selectedBand: selectedRow ? selectedRow.band : null,
    selectedMonthlyCzk: selectedRow ? selectedRow.monthlyCzk : null,
    activeMonthlyCzk: activeRow ? activeRow.monthlyCzk : null,
    limitCzk: activeRow ? activeRow.limitCzk : null,
    utilization,
    utilizationPct: utilization === null ? null : Math.round(utilization * 100),
    headroomCzk: activeRow ? Math.max(0, activeRow.limitCzk - Math.round(ytdIncome)) : null,
    projectedAnnual,
    projectedBand,
    reserveSoFarCzk: months && activeRow ? activeRow.monthlyCzk * months : null,
    elapsedMonths: months,
    mismatch: selectedRow && requiredRow ? selectedRow.band !== requiredRow.band : false,
  };
}
