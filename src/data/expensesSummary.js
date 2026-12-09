/* M1 - souhrn nakladovych dokladu a proof audit pro TaxHub.
   Vybere aktivni vydaje v danem roce, spocita celkove a danove uznatelne
   castky v CZK po kategoriich a spari je s prilohami ve Vaultu. Cista
   domena - zadny zapis ani vedlejsi efekty. Komentare cesky bez diakritiky. */

import { jeVydaj } from "./financeCore.js";
import { deductibleExpenseAmount } from "./costMargins.js";
import { amountInCzk } from "./invoiceCurrency.js";
import { localDate } from "./records.js";

function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function pole(record, ...keys) {
  if (!record || typeof record !== "object") return "";
  const data = record.data && typeof record.data === "object" ? record.data : null;
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null && record[key] !== "") {
      return record[key];
    }
    if (data && data[key] !== undefined && data[key] !== null && data[key] !== "") {
      return data[key];
    }
  }
  return "";
}

function datumPlatby(payment) {
  const raw = pole(payment, "zaplaceno", "datum", "date", "paidAt", "vystaveno");
  return raw === "" ? "" : String(raw).trim().slice(0, 10);
}

function kategoriePlatby(payment) {
  const raw = pole(payment, "kategorie", "category");
  const clean = String(raw || "").trim();
  return clean || "Uncategorized";
}

function popisPlatby(payment) {
  const raw = pole(payment, "popis", "nazev", "name", "poznamka", "note");
  const clean = String(raw || "").trim();
  return clean || "Expense";
}

/* Castka vydaje v CZK pres amountInCzk s fallbackem na Math.abs(castka) pro CZK. */
function expenseAmountCzk(payment) {
  const converted = amountInCzk(payment);
  if (converted !== null) {
    return round2(Math.abs(converted));
  }
  const data = payment && payment.data && typeof payment.data === "object" ? payment.data : {};
  const rawCurrency = data.mena ?? (payment && payment.mena);
  const currency = rawCurrency == null ? "CZK" : String(rawCurrency).trim().toUpperCase();
  if (currency && currency !== "CZK") {
    if (typeof data.castkaCzk === "number" && Number.isFinite(data.castkaCzk)) {
      return round2(Math.abs(data.castkaCzk));
    }
    return 0;
  }
  const raw = Number(payment && (payment.castka ?? payment.amount));
  return Number.isFinite(raw) ? round2(Math.abs(raw)) : 0;
}

/* Index priloh podle entityId pro entityType === "payment". */
function indexPaymentAttachments(attachments) {
  const map = new Map();
  const list = Array.isArray(attachments) ? attachments : [];
  for (const att of list) {
    if (!att || typeof att !== "object") continue;
    const entityType = String(att.entityType || "").trim().toLowerCase();
    const entityId = att.entityId != null ? String(att.entityId).trim() : "";
    if (entityType !== "payment" || !entityId) continue;
    const prev = map.get(entityId);
    if (prev) {
      prev.push(att);
    } else {
      map.set(entityId, [att]);
    }
  }
  return map;
}

export function summarizeExpenses(payments, attachments, options = {}) {
  const opts = options && typeof options === "object" ? options : {};
  const parsedYear = Number(opts.year);
  const defaultYear = Number(localDate().slice(0, 4)) || new Date().getFullYear();
  const year = Number.isInteger(parsedYear) && parsedYear > 0 ? parsedYear : defaultYear;
  const yearPrefix = String(year) + "-";

  const list = Array.isArray(payments) ? payments : [];
  const attByPaymentId = indexPaymentAttachments(attachments);

  const catMap = new Map();
  const unbackedPayments = [];
  let totalCount = 0;
  let totalCzk = 0;
  let deductibleCzk = 0;
  let backedCount = 0;

  for (const p of list) {
    if (!p || p.smazano) continue;
    if (!jeVydaj(p)) continue;
    const date = datumPlatby(p);
    if (!date.startsWith(yearPrefix)) continue;

    const czk = expenseAmountCzk(p);
    const dataObj = p.data && typeof p.data === "object" ? p.data : {};
    const deductible = deductibleExpenseAmount({
      ...p,
      type: "expense",
      castka: czk,
      data: { ...dataObj, castkaCzk: czk },
    });
    const category = kategoriePlatby(p);
    const paymentId = p.id != null ? String(p.id).trim() : "";
    const matched = paymentId ? (attByPaymentId.get(paymentId) || []) : [];
    const backed = matched.length > 0;

    totalCount += 1;
    totalCzk += czk;
    deductibleCzk += deductible;
    if (backed) {
      backedCount += 1;
    } else {
      unbackedPayments.push({
        id: p.id,
        popis: popisPlatby(p),
        date,
        category,
        amountCzk: czk,
        deductibleCzk: deductible,
      });
    }

    const bucket = catMap.get(category) || {
      category,
      count: 0,
      backedCount: 0,
      totalCzk: 0,
      deductibleCzk: 0,
    };
    bucket.count += 1;
    if (backed) bucket.backedCount += 1;
    bucket.totalCzk += czk;
    bucket.deductibleCzk += deductible;
    catMap.set(category, bucket);
  }

  const categories = [...catMap.values()]
    .map((b) => ({
      category: b.category,
      count: b.count,
      backedCount: b.backedCount,
      unbackedCount: b.count - b.backedCount,
      coveragePct: b.count > 0 ? Math.round((b.backedCount / b.count) * 100) : 0,
      totalCzk: round2(b.totalCzk),
      deductibleCzk: round2(b.deductibleCzk),
    }))
    .sort((a, b) => b.totalCzk - a.totalCzk || a.category.localeCompare(b.category));

  unbackedPayments.sort((a, b) => b.amountCzk - a.amountCzk || b.date.localeCompare(a.date));

  const unbackedCount = totalCount - backedCount;
  const coveragePct = totalCount > 0 ? Math.round((backedCount / totalCount) * 100) : 0;

  return {
    year,
    totalCount,
    totalCzk: round2(totalCzk),
    deductibleCzk: round2(deductibleCzk),
    backedCount,
    unbackedCount,
    coveragePct,
    categories,
    unbackedPayments,
  };
}
