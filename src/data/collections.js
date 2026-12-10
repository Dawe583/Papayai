/* M3 - cista logika inkasni fronty (collections queue).
   Spojuje neuhrazene castky faktur (vcetne dobropisu a castecnych plateb)
   s eskalacnim modelem upominek a kontaktem na klienta. Zadny React ani IO.
   Komentare cesky bez diakritiky, pouze ASCII znaky. */

import { localDate } from "./records.js";
import { invoiceEffectiveAmount } from "./finance.js";
import { invoiceRemainingInOwnCurrency } from "./bankReconciliation.js";
import { amountInCzk, normalizeInvoiceCurrency } from "./invoiceCurrency.js";
import { diffCalendarDays, jeKalendarniDatum, parseUtcDate } from "./financeCore.js";
import { reminderEscalationLevel, resolveClientEmail } from "./reminders.js";

function seznam(arr) {
  return Array.isArray(arr) ? arr : [];
}

function aktivni(arr) {
  return seznam(arr).filter((row) => row && !row.smazano);
}

function text(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function pole(rad, ...klice) {
  for (const klic of klice) {
    const val = rad && rad[klic];
    if (val !== null && val !== undefined && val !== "") return val;
    const dataVal = rad && rad.data && rad.data[klic];
    if (dataVal !== null && dataVal !== undefined && dataVal !== "") return dataVal;
  }
  return "";
}

function castka(rad) {
  const n = Number(pole(rad, "castka", "amount"));
  return Number.isFinite(n) ? n : 0;
}

function jeZaplacenaFaktura(rad) {
  const status = text(pole(rad, "stav", "status")).toLowerCase();
  if (status === "paid" || status === "zaplaceno") return true;
  if (status === "unpaid" || status === "nezaplaceno") return false;
  return Boolean(pole(rad, "zaplaceno", "paidAt"));
}

function datumSplatnosti(rad) {
  const hodnota = pole(rad, "splatnost", "dueDate", "due");
  if (hodnota === null || hodnota === undefined || hodnota === "") return "";
  return String(hodnota).slice(0, 10);
}

function popisFaktury(rad) {
  const cislo = text(pole(rad, "cislo", "number", "invoiceNumber"));
  const popis = text(pole(rad, "popis", "description", "nazev"));
  if (cislo && popis) return cislo + " - " + popis;
  return cislo || popis || "Invoice";
}

function resolveToday(todayArg) {
  if (todayArg instanceof Date) return localDate(todayArg);
  const s = text(todayArg).slice(0, 10);
  if (s && parseUtcDate(s)) return s;
  return localDate();
}

function resolveRemainingCzk(invoice, remainingOwn, grossOwn) {
  const data = invoice && invoice.data && typeof invoice.data === "object" ? invoice.data : {};
  const rawCurrency = data.mena ?? (invoice && invoice.mena);
  const upperCurrency = text(rawCurrency).toUpperCase();
  if (upperCurrency === "" || upperCurrency === "CZK") {
    return round2(remainingOwn);
  }
  const grossCzk = amountInCzk(invoice);
  if (grossCzk === null || !(grossOwn > 0)) return null;
  const rawRate = Number(data.kurzCzk ?? (invoice && invoice.kurzCzk));
  const rate = Number.isFinite(rawRate) && rawRate > 0 ? rawRate : Math.abs(grossCzk) / grossOwn;
  return round2(remainingOwn * rate);
}

function compareOverdue(a, b) {
  if (b.daysOverdue !== a.daysOverdue) return b.daysOverdue - a.daysOverdue;
  const valA = a.remainingCzk !== null ? a.remainingCzk : a.remaining;
  const valB = b.remainingCzk !== null ? b.remainingCzk : b.remaining;
  if (valB !== valA) return valB - valA;
  if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
  return a.cislo.localeCompare(b.cislo);
}

function compareDueSoon(a, b) {
  if (a.daysUntilDue !== b.daysUntilDue) return a.daysUntilDue - b.daysUntilDue;
  const valA = a.remainingCzk !== null ? a.remainingCzk : a.remaining;
  const valB = b.remainingCzk !== null ? b.remainingCzk : b.remaining;
  if (valB !== valA) return valB - valA;
  if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
  return a.cislo.localeCompare(b.cislo);
}

/* Sestavi pracovni inkasni frontu z aktivnich neuhrazenych faktur.
   Rozdeli je na overdue (daysOverdue > 0) a dueSoon (0..horizonDays do splatnosti).
   Vylouci dobropisy, plne uhrazene faktury a faktury bez platne splatnosti. */
export function buildCollectionsQueue(
  invoices = [],
  payments = [],
  clients = [],
  activities = [],
  todayArg = localDate(),
  optionsArg = {}
) {
  let rawToday = todayArg;
  let opts = optionsArg;
  if (todayArg && typeof todayArg === "object" && !(todayArg instanceof Date)) {
    opts = todayArg;
    rawToday = opts.today;
  }
  const contacts = Array.isArray(opts) ? opts : seznam(opts && opts.contacts);
  const horizonDays =
    opts && !Array.isArray(opts) && Number.isFinite(Number(opts.horizonDays))
      ? Math.max(0, Number(opts.horizonDays))
      : 7;
  const today = resolveToday(rawToday);

  const liveInvoices = aktivni(invoices);
  const livePayments = aktivni(payments);
  const liveClients = aktivni(clients);
  const liveActivities = aktivni(activities);
  const liveContacts = aktivni(contacts);

  const clientById = new Map();
  for (const client of liveClients) {
    if (client.id !== undefined && client.id !== null) {
      clientById.set(String(client.id), client);
    }
  }

  const overdue = [];
  const dueSoon = [];
  let overdueTotalCzk = 0;
  let upcomingTotalCzk = 0;

  for (const inv of liveInvoices) {
    if ((inv.data && inv.data.creditNoteFor) || inv.creditNoteFor) continue;
    if (jeZaplacenaFaktura(inv)) continue;

    const due = datumSplatnosti(inv);
    if (!due || !jeKalendarniDatum(due)) continue;

    const grossRaw = castka(inv);
    if (!(grossRaw > 0)) continue;
    const grossOwn = Math.abs(grossRaw);
    const effectiveOwn = invoiceEffectiveAmount(inv, liveInvoices);
    if (!(effectiveOwn > 0.009)) continue;

    const rawRemainingOwn = invoiceRemainingInOwnCurrency(inv, livePayments);
    const paidOwn = rawRemainingOwn === null ? 0 : Math.max(0, grossOwn - rawRemainingOwn);
    const remaining = round2(Math.max(0, effectiveOwn - paidOwn));
    if (!(remaining > 0.009)) continue;

    const daysDiff = diffCalendarDays(due, today);
    if (daysDiff === null) continue;

    let status = null;
    let daysOverdue = 0;
    let daysUntilDue = 0;
    if (daysDiff > 0) {
      status = "overdue";
      daysOverdue = daysDiff;
    } else if (-daysDiff <= horizonDays) {
      status = "dueSoon";
      daysUntilDue = daysDiff === 0 ? 0 : -daysDiff;
    } else {
      continue;
    }

    const data = inv.data && typeof inv.data === "object" ? inv.data : {};
    const currency = normalizeInvoiceCurrency(data.mena ?? inv.mena);
    const remainingCzk = resolveRemainingCzk(inv, remaining, grossOwn);

    const clientId = inv.klient ?? inv.client ?? null;
    const client =
      clientId !== null && clientId !== undefined
        ? clientById.get(String(clientId)) || null
        : null;
    const clientName = client ? text(client.jmeno || client.name || client.id) : "";
    /* resolveClientEmail uz samo pokryva kontaktni osoby, plaintext kontakt
       i strukturovana email/mail pole - zadny dalsi fallback netreba. */
    const clientEmail = resolveClientEmail(client, liveContacts) || null;

    const escInvoice = inv.splatnost === due ? inv : { ...inv, splatnost: due };
    const escalation = reminderEscalationLevel(escInvoice, liveActivities, { today });
    const cislo = text(pole(inv, "cislo", "number", "invoiceNumber"));

    const entry = {
      id: inv.id || cislo || due,
      invoice: inv,
      cislo,
      title: popisFaktury(inv),
      status,
      dueDate: due,
      daysOverdue,
      daysUntilDue,
      currency,
      grossAmount: round2(grossOwn),
      effectiveAmount: round2(effectiveOwn),
      remaining,
      remainingCzk,
      client,
      clientId: client ? client.id : clientId,
      clientName,
      clientEmail,
      escalation,
      canRemind: Boolean(clientEmail),
    };

    if (status === "overdue") {
      overdue.push(entry);
      if (remainingCzk !== null) overdueTotalCzk += remainingCzk;
    } else {
      dueSoon.push(entry);
      if (remainingCzk !== null) upcomingTotalCzk += remainingCzk;
    }
  }

  overdue.sort(compareOverdue);
  dueSoon.sort(compareDueSoon);

  const items = [...overdue, ...dueSoon];
  const roundedOverdueCzk = round2(overdueTotalCzk);
  const roundedUpcomingCzk = round2(upcomingTotalCzk);

  return {
    items,
    overdue,
    dueSoon,
    overdueCount: overdue.length,
    dueSoonCount: dueSoon.length,
    totalCount: items.length,
    overdueTotalCzk: roundedOverdueCzk,
    upcomingTotalCzk: roundedUpcomingCzk,
    totalCzk: round2(roundedOverdueCzk + roundedUpcomingCzk),
    today,
  };
}

/* Aging bucket klice zarovnane s invoiceAging z finance.js: current (jeste
   nesplatne / dueSoon), d1_30, d31_60, d60plus. Slouzi pro click-to-filter
   ve Collections workbenchi - bucket vizual a fronta musi souhlasit. */
export function agingBucketKey(entry) {
  if (!entry || entry.status !== "overdue") return "current";
  const days = Number(entry.daysOverdue);
  if (!Number.isFinite(days) || days <= 0) return "current";
  if (days <= 30) return "d1_30";
  if (days <= 60) return "d31_60";
  return "d60plus";
}

/* Seskupi polozky inkasni fronty podle klienta: klient s N overdue fakturami
   dostane jednu digest upominku misto N emailu. Skupina nese CZK soucet
   (neocenitelne FX polozky se nepocitaji, hlasi se zvlast), nejvyssi
   eskalacni level a nejdelsi prodleni pro razeni priority. */
export function groupQueueByClient(items) {
  const list = Array.isArray(items) ? items : [];
  const byClient = new Map();
  for (const item of list) {
    if (!item) continue;
    const key = item.clientId !== null && item.clientId !== undefined ? String(item.clientId) : null;
    if (!byClient.has(key)) byClient.set(key, []);
    byClient.get(key).push(item);
  }
  const groups = [];
  for (const [key, rows] of byClient) {
    let totalCzk = 0;
    let unpricedCount = 0;
    let maxEscalationLevel = 0;
    let maxDaysOverdue = 0;
    let totalRemaining = 0;
    for (const row of rows) {
      if (row.remainingCzk === null || row.remainingCzk === undefined) {
        unpricedCount += 1;
      } else {
        totalCzk += Number(row.remainingCzk) || 0;
      }
      totalRemaining += Number(row.remaining) || 0;
      const level = row.escalation && Number(row.escalation.level);
      if (Number.isFinite(level) && level > maxEscalationLevel) maxEscalationLevel = level;
      const days = Number(row.daysOverdue);
      if (Number.isFinite(days) && days > maxDaysOverdue) maxDaysOverdue = days;
    }
    const first = rows[0];
    groups.push({
      clientId: first.clientId !== null && first.clientId !== undefined ? first.clientId : null,
      clientName: first.clientName || "",
      client: first.client || null,
      clientEmail: first.clientEmail || null,
      items: rows,
      count: rows.length,
      totalCzk: round2(totalCzk),
      totalRemaining: round2(totalRemaining),
      unpricedCount,
      maxEscalationLevel,
      maxDaysOverdue,
    });
  }
  /* Razeni: nejvetsi otevrena CZK castka nejdrive - tam je nejvetsi cash impact. */
  groups.sort((a, b) => b.totalCzk - a.totalCzk || b.maxDaysOverdue - a.maxDaysOverdue);
  return groups;
}
