/* M3 - accountant package: jeden ZIP pro ucetni za zvolene obdobi.
   Obsah: ISDOC XMLs vydanych faktur, CSV faktur a plateb, uctenky z vaultu
   jako binarni prilohy a textovy souhrn. Cesky workflow: mesicne/ctvrtletne
   balicky pro ucetni, ne jen rocni export.

   Cista domena pro planovani (zadne IO), async vault sbavareni je oddelene
   a testovatelne pres dependency volti. UI anglicky, komentare cesky. */

import { isdocBatchRows } from "./isdocBatch.js";
import { jeVydaj } from "./financeCore.js";
import { paymentAmountCzk } from "./invoiceCurrency.js";
import {
  accountantInvoiceRows,
  accountantPaymentRows,
  czkAmount,
  paymentDate,
  ACCOUNTANT_INVOICE_COLUMNS,
  ACCOUNTANT_PAYMENT_COLUMNS,
} from "./accountantExport.js";
import { toCSV } from "./export.js";
import { mileageEntries, mileageLogCsv, mileageLogSummary } from "./mileage.js";
import { listAllAttachments, getAttachment } from "./vault.js";

function text(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

/* ISO datum posunuty o mesice v ramci UTC - pro preset hranice. */
function monthStart(year, monthIndex) {
  return year + "-" + pad2(monthIndex + 1) + "-01";
}

function monthEnd(year, monthIndex) {
  /* Posledni den mesice: den 0 nasledujiciho mesice. */
  const d = new Date(Date.UTC(year, monthIndex + 1, 0));
  return d.toISOString().slice(0, 10);
}

/* Period presety pro ucetni balicky. today = ISO datum nebo Date, testy
   si ho pinninguji - zadny skryty cas zevnitr. Vraci { from, to, label }
   s inkluzivnimi ISO hranicemi (string compare staci, ISO je lexicograficke). */
export function resolvePeriod(preset, { today } = {}) {
  const now = today ? new Date(today) : new Date();
  /* Lokalni kalendari, ne UTC - pro ceskeho uzivatele kolem pulnoci se UTC
     posune o den zpatky a preset this-month/last-month vrati spatny mesic. */
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-based
  const quarter = Math.floor(month / 3); // 0-based
  switch (preset) {
    case "this-month":
      return { from: monthStart(year, month), to: monthEnd(year, month), label: year + "-" + pad2(month + 1) };
    case "last-month": {
      const y = month === 0 ? year - 1 : year;
      const m = month === 0 ? 11 : month - 1;
      return { from: monthStart(y, m), to: monthEnd(y, m), label: y + "-" + pad2(m + 1) };
    }
    case "this-quarter": {
      const m0 = quarter * 3;
      return { from: monthStart(year, m0), to: monthEnd(year, m0 + 2), label: year + "-Q" + (quarter + 1) };
    }
    case "last-quarter": {
      const q = quarter === 0 ? 3 : quarter - 1;
      const y = quarter === 0 ? year - 1 : year;
      return { from: monthStart(y, q * 3), to: monthEnd(y, q * 3 + 2), label: y + "-Q" + (q + 1) };
    }
    case "last-year":
      return { from: year - 1 + "-01-01", to: year - 1 + "-12-31", label: String(year - 1) };
    case "this-year":
    default:
      return { from: year + "-01-01", to: year + "-12-31", label: String(year) };
  }
}

export const PERIOD_PRESETS = [
  { id: "this-month", label: "This month" },
  { id: "last-month", label: "Last month" },
  { id: "this-quarter", label: "This quarter" },
  { id: "last-quarter", label: "Last quarter" },
  { id: "this-year", label: "This year" },
  { id: "last-year", label: "Last year" },
];

/* ISO datum v inkluzivnem rozmezi; neplatne/prazdne hodnoty odpadnou. */
function inPeriod(iso, from, to) {
  const d = text(iso).slice(0, 10);
  return d.length === 10 && d >= from && d <= to;
}

function invoiceDate(f) {
  return text(f && f.vystaveno).slice(0, 10);
}

/* Textovy souhrn balicku - ucetni vidi na prvni strance, co v ZIPu je.
   Anglicky jako zbytek exportu (CSV sloupce uz jsou anglicke). */
export function buildPackageSummary({ period, invoices, payments, receiptCount, mileageCount, mileageMismatchCount, isdocCount, errors, missingReceipts } = {}) {
  const p = period || {};
  let unpriced = 0;
  let invTotal = 0;
  for (const invoice of invoices || []) {
    const amount = czkAmount(invoice);
    if (amount === null) unpriced++;
    else invTotal += amount;
  }
  let incomeCount = 0, expenseCount = 0, incomeTotal = 0, expenseTotal = 0;
  for (const row of payments || []) {
    const amount = paymentAmountCzk(row);
    if (amount === null) unpriced++;
    if (jeVydaj(row)) {
      expenseCount++;
      expenseTotal += amount ?? 0;
    } else {
      incomeCount++;
      incomeTotal += amount ?? 0;
    }
  }
  const lines = [
    "Papayai accountant package",
    "Period: " + (p.label || "") + " (" + (p.from || "") + " to " + (p.to || "") + ")",
    "",
    "Invoices issued: " + (invoices || []).length + " (total CZK " + round2(invTotal).toFixed(2) + ")",
    "Payments income: " + incomeCount + " (total CZK " + round2(incomeTotal).toFixed(2) + ")",
    "Payments expenses: " + expenseCount + " (total CZK " + round2(expenseTotal).toFixed(2) + ")",
    "Receipt attachments: " + (receiptCount || 0),
  ];
  if (unpriced) lines.push("Warning: " + unpriced + " record(s) without a CZK equivalent excluded from totals. See blank amounts in the CSV files.");
  if (mileageCount) lines.push("Mileage trips: " + mileageCount + " (included in payments)");
  if (mileageMismatchCount) lines.push("Mileage discrepancies: " + mileageMismatchCount +
    ". Compare Amount CZK with Booked expense CZK in kniha-jizd.csv. Totals use recorded payments.");
  const err = Array.isArray(errors) ? errors : [];
  if (err.length > 0) {
    lines.push("");
    lines.push("ISDOC export warnings (" + err.length + "):");
    for (const e of err) {
      lines.push("- " + text(e && e.filename) + ": " + text(e && e.error));
    }
  }
  const miss = Array.isArray(missingReceipts) ? missingReceipts : [];
  if (miss.length > 0) {
    lines.push("");
    lines.push("MISSING receipt attachments (" + miss.length + ") - these could not be read and are NOT in the ZIP:");
    for (const m of miss) {
      lines.push("- payment " + text(m && m.paymentId) + " / " + text(m && m.name) + ": " + text(m && m.reason));
    }
  }
  lines.push("");
  const contents = [];
  if (isdocCount) contents.push("faktury-isdoc/*.xml");
  if (invoices?.length) contents.push("faktury.csv");
  if (payments?.length) contents.push("platby.csv");
  if (mileageCount) contents.push("kniha-jizd.csv");
  if (receiptCount) contents.push("uctenky/*");
  contents.push("prehled.txt");
  lines.push("Contents: " + contents.join(", "));
  return lines.join("\n") + "\n";
}

/* Slug pro nazvy uctenek - diakritika a mezery pryc, ASCII dashe. */
function slug(value, fallback) {
  const base = text(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^0-9A-Za-z]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  return base || fallback || "doklad";
}

/* Plan balicku bez IO: vsechny textove/XML entries + seznam referenci
   na uctenky, ktere ma async vrstva dohnat z vaultu.
   clientName/jobName: id -> label resolvery jako v accountantExport.
   Vraci { entries, receiptRefs, stats, errors }. */
export function planAccountantPackage({
  invoices,
  payments,
  period,
  profile = {},
  clientName,
  jobName,
  clientById,
} = {}) {
  const p = period && period.from && period.to ? period : null;
  if (!p) return { entries: [], receiptRefs: [], stats: {}, errors: [] };

  const invList = (Array.isArray(invoices) ? invoices : []).filter(
    (f) => f && !f.smazano && inPeriod(invoiceDate(f), p.from, p.to)
  );
  const payList = (Array.isArray(payments) ? payments : []).filter(
    (row) => row && !row.smazano && inPeriod(paymentDate(row), p.from, p.to)
  );

  /* ISDOC entries: isdocBatchRows filtruje interne podle roku, proto mu
     predhodime cely seznam a vysledne entries znova orezeme na period.
     Preset periody jsou max 12 mesicu a mesice/ctvrtleti nikdy nekrizuji
     rok, ale rocni preset muze obsahovat faktury z celeho roku - proto
     projedeme vsechny roky, kterych se period dotyka. */
  const years = new Set();
  for (let y = Number(p.from.slice(0, 4)); y <= Number(p.to.slice(0, 4)); y++) years.add(String(y));
  const isdocEntries = [];
  const errors = [];
  for (const y of years) {
    const batch = isdocBatchRows(invoices, y, { profile, clientById });
    for (const entry of batch.entries) {
      if (inPeriod(invoiceDate(entry.invoice), p.from, p.to)) {
        isdocEntries.push({ filename: "faktury-isdoc/" + entry.filename, xml: entry.xml });
      }
    }
    for (const err of batch.errors) {
      if (inPeriod(invoiceDate(err.invoice), p.from, p.to)) errors.push(err);
    }
  }

  /* CSV: row buildery filtruji interne jeden rok. Custom span pres silvestra
     by s jednim rokem zahodil pozdejsi data, proto skladame radky po vsech
     rocich periody - objekty se proste spoji, hlavicku prida az toCSV. */
  const invRows = [];
  const payRows = [];
  for (const y of years) {
    invRows.push(...accountantInvoiceRows(invList, y, { clientName }));
    payRows.push(...accountantPaymentRows(payList, y, { jobName }));
  }

  const entries = [];
  if (invRows.length > 0) {
    /* Strednikovy delimiter: balicek otevira cesky ucetni v ceskem Excelu,
       kde je strednik vychozi oddelovac (konzistentne s khExport). */
    entries.push({ filename: "faktury.csv", xml: toCSV(invRows, ACCOUNTANT_INVOICE_COLUMNS, { delimiter: ";" }) });
  }
  if (payRows.length > 0) {
    entries.push({ filename: "platby.csv", xml: toCSV(payRows, ACCOUNTANT_PAYMENT_COLUMNS, { delimiter: ";" }) });
  }
  const trips = mileageEntries(payList);
  const mileage = mileageLogSummary(trips);
  if (trips.length) {
    entries.push({ filename: "kniha-jizd.csv", xml: mileageLogCsv(trips, mileage) });
  }
  entries.push(...isdocEntries);

  /* Uctenky: jen expense platby - prijmove doklady ucetni z banky nepotrebuje,
     fyzicka evidence se vaze k nakladum. */
  const receiptRefs = payList.filter(jeVydaj).map((row) => ({
    paymentId: row.id,
    date: paymentDate(row),
    description: text(row.popis || (row.data && row.data.popis)),
  }));

  return {
    entries,
    receiptRefs,
    errors,
    stats: {
      invoiceCount: invList.length,
      paymentCount: payList.length,
      mileageCount: trips.length,
      mileageMismatchCount: mileage.mismatchCount,
      isdocCount: isdocEntries.length,
      receiptCount: receiptRefs.length,
    },
    /* interni pro summary - modal/data layer si je predava dal */
    _invoices: invList,
    _payments: payList,
  };
}

/* Nazev souboru uctenky v balicku: uctenky/YYYY-MM-DD_popis_N.ext.
   index odstrihne kolize v ramci jednoho dne/popisku. */
export function receiptEntryName(ref, attName, index) {
  const ext = (() => {
    const dot = String(attName || "").lastIndexOf(".");
    if (dot > 0) {
      const e = String(attName).slice(dot + 1).toLowerCase();
      if (/^[a-z0-9]{2,5}$/.test(e)) return "." + e;
    }
    return ".bin";
  })();
  const n = index > 0 ? "-" + (index + 1) : "";
  return "uctenky/" + text(ref.date) + "_" + slug(ref.description, "doklad") + n + ext;
}

/* Async sbirka uctenek z vaultu. refs z planAccountantPackage, vaultOpts se
   predavaji do vault API (idbFactory v testech). Kazdy payment muze mit
   vic priloh - listAllAttachments se filtruje entityType/entityId par.
   Chybejici blob se preskoci, nezhodit cely export kvuli jedne priloze. */
export async function collectReceiptEntries(refs, vaultOpts = {}) {
  const list = Array.isArray(refs) ? refs : [];
  if (list.length === 0) return { entries: [], missing: [] };
  /* Legacy fallback: scan prilohy se pred userId fixem ukladaly pod guest
     scopem i prihlasenym. Single-user appka - prilohy jsou majitelovy tak ci
     tak, proto pri userId cteme oba scopy a guest zaznamy mergujeme. */
  let attachments = await listAllAttachments(vaultOpts);
  if (vaultOpts && vaultOpts.userId) {
    const guestOpts = { ...vaultOpts };
    delete guestOpts.userId;
    const guestAttachments = await listAllAttachments(guestOpts);
    const seen = new Set((Array.isArray(attachments) ? attachments : []).map((a) => a && a.id));
    for (const att of Array.isArray(guestAttachments) ? guestAttachments : []) {
      if (att && !seen.has(att.id)) {
        attachments = (Array.isArray(attachments) ? attachments : []).concat(att);
      }
    }
  }
  const byPayment = new Map();
  for (const att of Array.isArray(attachments) ? attachments : []) {
    if (!att || att.entityType !== "payment") continue;
    const key = String(att.entityId);
    if (!byPayment.has(key)) byPayment.set(key, []);
    byPayment.get(key).push(att);
  }
  const entries = [];
  /* Error channel: nectene/prazdne prilohy se nezahazuji potichu - zaznam
     skonci v prehled.txt a warningu modalu, jinak ucetni dostane nekompletni
     ZIP a nikdo se to nedozvi. */
  const missing = [];
  const usedNames = new Set();
  for (const ref of list) {
    const group = byPayment.get(String(ref.paymentId)) || [];
    for (let i = 0; i < group.length; i++) {
      const att = group[i];
      try {
        /* Scope prilohy se ridi jejim vlastnim accountScope zaznamem - guest
           legacy priloha se s userId opts necetla (vault scope filtr). */
        const attScope = att && typeof att.accountScope === "string" ? att.accountScope : "";
        const readOpts = attScope === "guest"
          ? (() => { const o = { ...vaultOpts }; delete o.userId; return o; })()
          : vaultOpts;
        const full = await getAttachment(att.id, readOpts);
        const blob = full && full.blob;
        if (!blob || typeof blob.arrayBuffer !== "function") {
          missing.push({ paymentId: ref.paymentId, name: att.name || "attachment", reason: "empty or unreadable data" });
          continue;
        }
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let name = receiptEntryName(ref, att.name, i);
        /* Kolize napric platbami se stejnym datem/popisem - suffixuj. */
        let suffix = 2;
        while (usedNames.has(name)) {
          name = name.replace(/(\.[^.]+)$/, "-" + suffix + "$1");
          suffix += 1;
        }
        usedNames.add(name);
        entries.push({ filename: name, data: bytes });
      } catch (err) {
        /* Jedna vadna priloha neshodi export ostatnich, ale zaznamename ji. */
        missing.push({ paymentId: ref.paymentId, name: att.name || "attachment", reason: String((err && err.message) || "read error") });
      }
    }
  }
  return { entries, missing };
}
