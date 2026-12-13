/* Mileage tracking - cestovne nahrady kilometricke pro ceske freelancery.

   Zakladni amortizacni sazba za km se meni vyhlaskou Ministerstva
   prace a socialnich veci; tabulka nize je overena proti e-Sbirce pro
   roky 2024-2026 (vyhlasky c. 398/2023, 475/2024 a 573/2025 Sb.). Pri
   zmene vyhlasky pro dalsi rok je potreba tabulku doplnit - Papayai
   negarantuje danovou spravnost, uzivatel si sazbu overi u ucetniho.

   OSVČ: kilometricke je danove uznatelny vydaj pri pouziti vlastniho
   auta k pracovni ceste (par. 24 ZDP), jizdy je nutne evidovat
   (kniha jizd: datum, odkud, kam, ucel, km). */
import { czkAmount, paymentDate } from "./accountantExport.js";
import { jeVydaj } from "./financeCore.js";
import { toCSV } from "./export.js";

/* Sazby prokazatelne overene proti e-Sbirce (audit 2026-12):
   2024: vyhlaska c. 398/2023 Sb. - auto 5.60, moto 1.50
   2025: vyhlaska c. 475/2024 Sb. - auto 5.80, moto 1.60
   2026: vyhlaska c. 573/2025 Sb. - auto 5.90, moto 1.60
   Sazba se vybira podle ROKU JIZDY, ne podle data zadani - jizda z prosince
   2025 zadana v lednu 2026 patri do sazby 2025. Rok mimo tabulku se primkne
   k nejblizsi zname hranici. */
export const MILEAGE_RATES_BY_YEAR = Object.freeze({
  2024: Object.freeze({ car_personal: 5.6, motorcycle: 1.5 }),
  2025: Object.freeze({ car_personal: 5.8, motorcycle: 1.6 }),
  2026: Object.freeze({ car_personal: 5.9, motorcycle: 1.6 }),
});
const MILEAGE_YEARS = Object.keys(MILEAGE_RATES_BY_YEAR).map(Number);

export function mileageRatesFor(isoDate) {
  const year = Number(String(isoDate || "").slice(0, 4));
  const latest = MILEAGE_YEARS.at(-1);
  const selected = year ? Math.max(MILEAGE_YEARS[0], Math.min(year, latest)) : latest;
  return MILEAGE_RATES_BY_YEAR[selected];
}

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
export function mileageClaim(km, vehicleType = DEFAULT_VEHICLE, isoDate = "", storedRate = null) {
  const n = validniKm(km);
  if (n === null) return null;
  const saved = Number(storedRate);
  const rate = Number.isFinite(saved) && saved > 0
    ? saved
    : mileageRatesFor(isoDate)[vehicleType === "motorcycle" ? vehicleType : DEFAULT_VEHICLE];
  /* Zaokrouhleni na 2 desetina - ceske danove priznani pracuje s halere,
     zaokrouhleni na cele koruny az v souhrnu je na uzivateli. */
  const amountCzk = Math.round(n * rate * 100) / 100;
  return { km: n, rate, amountCzk, vehicleType };
}

/* U historickych editaci zachovame skutecnou platbu i vypoctenou nahradu.
   Vydaj je pro porovnani kladny, prijem zaporny. */
export function paymentMileageClaim(payment) {
  const m = payment?.data?.mileage;
  if (!m) return null;
  const claim = mileageClaim(m.km, m.vehicleType, paymentDate(payment), m.rate);
  if (!claim) return null;
  const booked = Math.abs(czkAmount(payment)) * (jeVydaj(payment) ? 1 : -1);
  return { ...claim, bookedExpenseCzk: Number(booked.toFixed(2)) };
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
  let mismatchCount = 0;
  let totalBookedCzk = 0;
  for (const entry of entries || []) {
    if (!entry) continue;
    const claim = mileageClaim(entry.km, entry.vehicleType, entry.date, entry.rate);
    if (!claim) continue;
    const { amountCzk } = claim;
    const booked = entry.bookedExpenseCzk ?? amountCzk;
    if (booked !== amountCzk) mismatchCount++;
    totalBookedCzk += booked;
    const month = orez(entry.date).slice(0, 7) || "unknown";
    if (!months[month]) months[month] = { km: 0, amountCzk: 0, count: 0 };
    months[month].km += claim.km;
    months[month].amountCzk += amountCzk;
    months[month].count += 1;
    totalKm += claim.km;
    totalAmountCzk += amountCzk;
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
    mismatchCount,
    totalBookedCzk: Math.round(totalBookedCzk * 100) / 100,
    count,
  };
}

/* paymentFromMileage(entry): preved jednu jizdu na payment draft pro
   formular/ulozeni jako vydaj. Popis ve formatu "Mileage: from-to (X km)"
   - anglicky prefix kvuli konzistenci UI, kniha jizd detailu zustava
   v data bucketu (schema envelope: business data v record.data.*). */
export function paymentFromMileage(entry) {
  if (!entry) return null;
  const claim = mileageClaim(entry.km, entry.vehicleType || DEFAULT_VEHICLE, entry.date);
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
      vehicle: orez(entry.vehicle),
      from,
      to,
      purpose: orez(entry.purpose),
    },
  };
}

/* Jen platne jizdy: podle tohoto seznamu se nabizeji roky v prehledu. */
export function mileageEntries(payments) {
  const out = [];
  for (const p of payments || []) {
    if (!p || p.smazano) continue;
    const claim = paymentMileageClaim(p);
    if (!claim) continue;
    const m = p.data.mileage;
    out.push({
      date: paymentDate(p),
      km: claim.km,
      bookedExpenseCzk: claim.bookedExpenseCzk,
      from: orez(m.from),
      to: orez(m.to),
      purpose: orez(m.purpose),
      vehicleType: m.vehicleType || DEFAULT_VEHICLE,
      vehicle: orez(m.vehicle),
      rate: claim.rate,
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

/* Uz vybrane jizdy seradime az pri exportu, ne pri kazdem vykresleni. */
export function mileageLogRows(entries) {
  const rows = [];
  for (const entry of entries) {
    const claim = mileageClaim(entry.km, entry.vehicleType, entry.date, entry.rate);
    if (!claim) continue;
    rows.push({
      date: entry.date,
      from: entry.from,
      to: entry.to,
      purpose: entry.purpose,
      km: claim.km,
      /* Identifikace vozidla (SPZ/znacka) pro prokazatelnou evidenci par. 24
         ZDP; bez uzivatelskeho oznaceni aspon interni typ. */
      vehicle: entry.vehicle || entry.vehicleType,
      rateCzkPerKm: claim.rate,
      amountCzk: claim.amountCzk,
      bookedExpenseCzk: entry.bookedExpenseCzk ?? claim.amountCzk,
    });
  }
  rows.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return rows;
}

/* Soucet je posledni radek CSV, nikoli dalsi jizda ani dalsi platba. */
export function mileageLogCsv(entries, summary = mileageLogSummary(entries)) {
  if (!summary.count) return "";
  const rows = mileageLogRows(entries);
  rows.push({ purpose: "TOTAL", km: summary.totalKm, amountCzk: summary.totalAmountCzk, bookedExpenseCzk: summary.totalBookedCzk });
  const columns = summary.mismatchCount
    ? [...MILEAGE_LOG_COLUMNS, { key: "bookedExpenseCzk", label: "Booked expense CZK" }]
    : MILEAGE_LOG_COLUMNS;
  return toCSV(rows, columns, { delimiter: ";" });
}
