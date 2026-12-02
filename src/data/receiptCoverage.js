/* Vlna 19: audit pokryti doklady - pripravenost na danovou kontrolu.
   Kazdy vydaj v ceske danove evidenci musi mit doklad; bez dokladu vydaj
   financak neuzna a freelancer doplati dan i penale. Tohle je cista funkce
   nad platebnimi daty a indexem priloh - sama nic nenacita, jen agreguje.
   ASCII-only komentare, UI texty zustavaji v pohledu. */

import { amountInCzk } from "./invoiceCurrency.js";

/* Vychozi hranice pro "velky" vydaj: u maleho doklad muze chybet (blocek
   pod 500 Kc se ztrati), u velkeho ne - kontrola se pta prave na ne. */
export const CRITICAL_RECEIPT_THRESHOLD = 5000;

function text(value) {
  return String(value == null ? "" : value).trim();
}

function pole(rad, ...names) {
  if (!rad || typeof rad !== "object") return "";
  const data = rad.data && typeof rad.data === "object" ? rad.data : null;
  for (const name of names) {
    if (data && data[name] != null && data[name] !== "") return data[name];
    if (rad[name] != null && rad[name] !== "") return rad[name];
  }
  return "";
}

function castka(rad) {
  const n = Number(pole(rad, "castka", "amount"));
  return Number.isFinite(n) ? n : 0;
}

function jeVydaj(rad) {
  const typ = text(pole(rad, "druh", "typ", "type", "kind")).toLowerCase();
  if (["expense", "out", "vydaj", "naklad", "debit"].includes(typ)) return true;
  if (["income", "in", "prijem", "credit"].includes(typ)) return false;
  return castka(rad) < 0;
}

function datumPlatby(rad) {
  return text(pole(rad, "zaplaceno", "datum", "date"));
}

/* Index priloh prijima ve trech formatech, at je volajici v klidu:
   - pole zaznamu z vault listAllAttachments (row.entityKey "payment:<id>")
   - Map nebo plain object entityKey -> count
   - plain object entityKey -> pole priloh (length se pouzije)
   Kazda forma svedci o tom, jestli payment ma aspon jednu prilohu. */
function indexHas(index, key) {
  if (!index || !key) return false;
  if (Array.isArray(index)) {
    for (const row of index) {
      if (row && row.entityKey === key) return true;
    }
    return false;
  }
  if (index instanceof Map) {
    const v = index.get(key);
    if (v == null) return false;
    return Array.isArray(v) ? v.length > 0 : Number(v) > 0 || v === true;
  }
  if (typeof index === "object") {
    const v = index[key];
    if (v == null) return false;
    return Array.isArray(v) ? v.length > 0 : Number(v) > 0 || v === true;
  }
  return false;
}

function emptyMonthRow(month) {
  return { month, total: 0, covered: 0, missing: 0, coveragePct: 100 };
}

/* Hlavni audit: kolik vydaju za rok ma doklad a kolik ne.
   options: { year, threshold } - year defaultne aktualni rok podle systemu,
   threshold defaultne 5000 Kc pro critical gap. */
export function receiptCoverageAudit(payments = [], attachmentsIndex = {}, options = {}) {
  const year = text(options.year) || new Date().getFullYear().toString();
  const threshold = Number.isFinite(Number(options.threshold))
    ? Number(options.threshold)
    : CRITICAL_RECEIPT_THRESHOLD;

  const rows = Array.isArray(payments) ? payments : [];
  let totalCount = 0;
  let coveredCount = 0;
  const criticalGaps = [];
  const byMonth = new Map();
  const byCategory = new Map();

  for (const p of rows) {
    if (!p || p.smazano) continue;
    if (!jeVydaj(p)) continue;
    const datum = datumPlatby(p);
    if (datum.slice(0, 4) !== year) continue;
    const converted = amountInCzk(p);
    if (converted === null) continue;
    const abs = Math.abs(converted);
    if (abs < 0.009) continue;

    const key = "payment:" + text(p.id);
    const hasReceipt = Boolean(text(p.id)) && indexHas(attachmentsIndex, key);
    const month = datum.slice(0, 7) || "unknown";
    const kategorie = text(pole(p, "kategorie", "category")) || "uncategorized";

    totalCount += 1;
    if (hasReceipt) coveredCount += 1;

    if (!byMonth.has(month)) byMonth.set(month, emptyMonthRow(month));
    const mrow = byMonth.get(month);
    mrow.total += 1;
    if (hasReceipt) mrow.covered += 1; else mrow.missing += 1;

    if (!byCategory.has(kategorie)) {
      byCategory.set(kategorie, { kategorie, total: 0, covered: 0, missing: 0, coveragePct: 100 });
    }
    const crow = byCategory.get(kategorie);
    crow.total += 1;
    if (hasReceipt) crow.covered += 1; else crow.missing += 1;

    /* Critical gap: vydaj nad hranici bez dokladu. Uctenka za 200 Kc chybet
       muze, faktura za 20 000 ne - kontrola se pta prave na ty velke. */
    if (!hasReceipt && abs >= threshold) {
      criticalGaps.push({
        id: p.id,
        amount: Math.round(abs),
        datum,
        kategorie,
        popis: text(pole(p, "popis", "poznamka", "note")),
      });
    }
  }

  const monthRows = [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month));
  for (const row of monthRows) {
    row.coveragePct = row.total > 0 ? Math.round((row.covered / row.total) * 1000) / 10 : 100;
  }
  const categoryRows = [...byCategory.values()].sort((a, b) => b.missing - a.missing || b.total - a.total);
  for (const row of categoryRows) {
    row.coveragePct = row.total > 0 ? Math.round((row.covered / row.total) * 1000) / 10 : 100;
  }
  criticalGaps.sort((a, b) => b.amount - a.amount);

  const missingCount = totalCount - coveredCount;
  return {
    year,
    totalCount,
    coveredCount,
    missingCount,
    coveragePct: totalCount > 0 ? Math.round((coveredCount / totalCount) * 1000) / 10 : 100,
    criticalGaps,
    criticalCount: criticalGaps.length,
    byMonth: monthRows,
    byCategory: categoryRows,
  };
}
