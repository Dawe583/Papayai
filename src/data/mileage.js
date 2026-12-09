/* Mileage tracking - cestovne nahrady kilometricke pro ceske freelancery.

   POZOR na sazby: zakladni amortizacni sazba za km se meni vyhlaskou
   Ministerstva prace a socialnich veci (v roce 2025 zmena pres novelu
   vyhlasky c. 398/2024 Sb.). Hodnoty nize jsou ORIENTACNI pro rok 2026
   a je na uzivateli, aby si aktualni sazbu overil u sveho ucetniho nebo
   v aktualni vyhlasce - Papayai negarantuje danovou spravnost.

   OSVČ: kilometricke je danove uznatelny vydaj pri pouziti vlastniho
   auta k pracovni ceste (par. 24 ZDP), jizdy je nutne evidovat
   (kniha jizd: datum, odkud, kam, ucel, km). */

export const MILEAGE_RATES = Object.freeze({
  /* Osobni automobil: 5.60 Kc/km - orientacne pro 2026, sazba se meni
     vyhlaskou, uzivatel musi overit. */
  car_personal: 5.6,
  /* Motocykl: historicky ctvrtinova sazba oproti autu - opet orientacni,
     overit v aktualni vyhlasce. */
  motorcycle: 1.4,
});

export const DEFAULT_VEHICLE = "car_personal";

function orez(value) {
  return String(value == null ? "" : value).trim();
}

function validniKm(km) {
  const n = Number(String(km).replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/* mileageClaim(km, vehicleType): cista kalkulace nahrady za jednu jizdu.
   Nevalidni km (nula, zaporne, NaN) vraci null - zadna nahrada z nulove
   jizdy nevznikne. */
export function mileageClaim(km, vehicleType = DEFAULT_VEHICLE) {
  const n = validniKm(km);
  if (n === null) return null;
  const rate = MILEAGE_RATES[vehicleType] || MILEAGE_RATES[DEFAULT_VEHICLE];
  /* Zaokrouhleni na 2 desetina - ceske danove priznani pracuje s halere,
     zaokrouhleni na cele koruny az v souhrnu je na uzivateli. */
  const amountCzk = Math.round(n * rate * 100) / 100;
  return { km: n, rate, amountCzk, vehicleType };
}

/* mileageLogSummary(entries): agregace knihy jizd pro danovou evidenci.
   entries: [{ date, km, from, to, purpose, vehicleType }] - date je ISO
   "YYYY-MM-DD" (nebo cokoliv s prefixem YYYY-MM). Vystup seskupeny per
   mesic + celkovy soucet; polozky bez validnich km se preskoci. */
export function mileageLogSummary(entries) {
  const months = {};
  let totalKm = 0;
  let totalAmountCzk = 0;
  let count = 0;
  for (const entry of entries || []) {
    if (!entry) continue;
    const claim = mileageClaim(entry.km, entry.vehicleType || DEFAULT_VEHICLE);
    if (!claim) continue;
    const month = orez(entry.date).slice(0, 7) || "unknown";
    if (!months[month]) months[month] = { km: 0, amountCzk: 0, count: 0 };
    months[month].km += claim.km;
    months[month].amountCzk += claim.amountCzk;
    months[month].count += 1;
    totalKm += claim.km;
    totalAmountCzk += claim.amountCzk;
    count += 1;
  }
  /* Zahalime mesice do frozen kopie se zaokrouhlenim - sumace floatu
     jinak unosuje halerove zbytky. */
  const byMonth = Object.keys(months)
    .sort()
    .map((month) => ({
      month,
      km: Math.round(months[month].km * 100) / 100,
      amountCzk: Math.round(months[month].amountCzk * 100) / 100,
      count: months[month].count,
    }));
  return {
    byMonth,
    totalKm: Math.round(totalKm * 100) / 100,
    totalAmountCzk: Math.round(totalAmountCzk * 100) / 100,
    count,
  };
}

/* paymentFromMileage(entry): preved jednu jizdu na payment draft pro
   formular/ulozeni jako vydaj. Popis ve formatu "Mileage: from-to (X km)"
   - anglicky prefix kvuli konzistenci UI, kniha jizd detailu zustava
   v data bucketu (schema envelope: business data v record.data.*). */
export function paymentFromMileage(entry) {
  if (!entry) return null;
  const claim = mileageClaim(entry.km, entry.vehicleType || DEFAULT_VEHICLE);
  if (!claim) return null;
  const from = orez(entry.from);
  const to = orez(entry.to);
  const route = from && to ? from + "-" + to : from || to || "trip";
  return {
    druh: "expense",
    castka: String(claim.amountCzk),
    zaplaceno: orez(entry.date),
    popis: "Mileage: " + route + " (" + claim.km + " km)",
    kategorie: "travel",
    /* Detaily knihy jizd se z formularovych poli do data bucketu dostanou
     pres paymentFields jen castecne - view je predava zvlast (viz Cash). */
    mileage: {
      km: claim.km,
      rate: claim.rate,
      vehicleType: claim.vehicleType,
      from,
      to,
      purpose: orez(entry.purpose),
    },
  };
}

/* mileageEntries(payments): vysecka jednotlive jizdy z expense plateb
   s data.mileage bucketem do stejneho tvaru, jaky konzumuje
   mileageLogSummary - sdilena extrakce pro summary i CSV export, at se
   kniha jizd nerozjezd s agregatem. Smazane platby se preskakuji. */
export function mileageEntries(payments) {
  const out = [];
  for (const p of payments || []) {
    if (!p || p.smazano) continue;
    const m = p.data && p.data.mileage;
    if (!m) continue;
    out.push({
      date: orez(p.zaplaceno || (p.data && p.data.zaplaceno)).slice(0, 10),
      km: m.km,
      from: orez(m.from),
      to: orez(m.to),
      purpose: orez(m.purpose),
      vehicleType: m.vehicleType || DEFAULT_VEHICLE,
      rate: Number(m.rate) > 0 ? Number(m.rate) : null,
    });
  }
  return out;
}

/* Sloupce CSV knihy jizd pro ucetni - par. 24 ZDP vyzaduje datum, odkud,
   kam, ucel a km; sazba a castka jsou navic pro kontrolu vykazane nahrady. */
export const MILEAGE_LOG_COLUMNS = Object.freeze([
  { key: "date", label: "Date" },
  { key: "from", label: "From" },
  { key: "to", label: "To" },
  { key: "purpose", label: "Purpose" },
  { key: "km", label: "Km" },
  { key: "vehicle", label: "Vehicle" },
  { key: "rateCzkPerKm", label: "Rate CZK/km" },
  { key: "amountCzk", label: "Amount CZK" },
]);

/* mileageLogRows(payments): jednotlive jizdy jako radky CSV knihy jizd,
   serazene chronologicky (kniha jizd je chronologicka evidence). Polozky
   bez validnich km se preskoci - stejne pravidlo jako mileageLogSummary,
   takze export sedi na agregat v UI. Castka se pocita z km a sazby
   ulozene u jizdy; bez ulozene sazby z aktualni vyhlaskove sazby. */
export function mileageLogRows(payments) {
  const rows = [];
  for (const entry of mileageEntries(payments)) {
    const claim = mileageClaim(entry.km, entry.vehicleType);
    if (!claim) continue;
    const rate = entry.rate || claim.rate;
    rows.push({
      date: entry.date,
      from: entry.from,
      to: entry.to,
      purpose: entry.purpose,
      km: claim.km,
      vehicle: entry.vehicleType,
      rateCzkPerKm: rate,
      amountCzk: Math.round(claim.km * rate * 100) / 100,
    });
  }
  rows.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return rows;
}
