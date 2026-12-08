/* D107 - cista logika mesicniho executive reportu a Markdown exportu.
   Vsechna cisla jen ze skutecnych dat ze store.data, zadna vymyslena data.
   Komentare cesky bez diakritiky, pouze ASCII a zadne zakazane pomlcky. */

import { invoiceAging, taxReserveSummary } from "./finance.js";
import { amountInCzk } from "./invoiceCurrency.js";
import { money, percent } from "./format.js";
import { localDate } from "./records.js";
import { normalizeCompanyProfile } from "./companyProfile.js";
import { jeKalendarniDatum, cisloFaze } from "./financeCore.js";

const FAZE_HANDOVER = 5;
const FAZE_PAID = 6;
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function seznam(arr) {
  return Array.isArray(arr) ? arr : [];
}

function aktivni(arr) {
  return seznam(arr).filter((row) => row && !row.smazano);
}

function pole(rad, ...klice) {
  for (const klic of klice) {
    const hodnota = rad && rad[klic];
    if (hodnota !== null && hodnota !== undefined && hodnota !== "") return hodnota;
  }
  return "";
}

function text(hodnota) {
  return hodnota === null || hodnota === undefined ? "" : String(hodnota);
}

function castka(rad) {
  const n = Number(pole(rad, "castka", "amount"));
  return Number.isFinite(n) ? n : 0;
}

function castkaCzk(rad) {
  const value = amountInCzk(rad);
  return value === null ? 0 : value;
}

function jeVydaj(rad) {
  const typ = text(
    pole(rad, "druh", "typ", "type", "kind") || (rad && rad.data && rad.data.typ)
  ).toLowerCase();
  if (["expense", "out", "vydaj", "naklad", "debit"].includes(typ)) return true;
  if (["income", "in", "prijem", "credit"].includes(typ)) return false;
  return castka(rad) < 0;
}

/* Platby bez platneho kalendarniho data nelze zaradit do mesice. Prazdny
   mesicni klic "" by prosel testem "" <= targetMonth a nedatovane platby by
   tise nafoukly kumulativni danovou rezervu (review low). */

function datumPlatby(rad) {
  const hodnota = pole(rad, "zaplaceno", "datum", "date", "vystaveno", "paidAt");
  const s = hodnota ? String(hodnota).slice(0, 10) : "";
  return jeKalendarniDatum(s) ? s : "";
}

function jeZaplacenaFaktura(rad) {
  const status = text(pole(rad, "stav", "status")).toLowerCase();
  if (status === "paid" || status === "zaplaceno") return true;
  if (status === "unpaid" || status === "nezaplaceno") return false;
  return Boolean(pole(rad, "zaplaceno", "paidAt"));
}

function datumVznikuZakazky(job) {
  const hodnota = pole(job, "created_at", "vytvoreno", "datum", "date", "termin");
  return hodnota ? String(hodnota).slice(0, 10) : "";
}

export function datumDokonceniZakazky(job) {
  const hodnota = pole(
    job,
    "dokonceno",
    "completedAt",
    "zmeneno",
    "updated_at",
    "termin",
    "datum",
    "date",
    "created_at",
    "vytvoreno"
  );
  return hodnota ? String(hodnota).slice(0, 10) : "";
}


function jeDokoncenaZakazka(job) {
  return cisloFaze(job) >= FAZE_HANDOVER || Boolean(job && (job.hotovo || job.completed || job.done));
}

function jeAktivniPipeline(job) {
  if (!job) return false;
  if (job.hotovo || job.completed || job.done) return false;
  const f = cisloFaze(job);
  return f >= 0 && f < FAZE_PAID;
}

function normalizeMonth(month) {
  const s = text(month).trim().slice(0, 7);
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(s)) return s;
  return localDate().slice(0, 7);
}

function endOfMonthYmd(ym) {
  const year = Number(ym.slice(0, 4));
  const mon = Number(ym.slice(5, 7));
  const lastDay = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  return ym + "-" + String(lastDay).padStart(2, "0");
}

function formatMonthLabel(ym) {
  const clean = normalizeMonth(ym);
  const year = clean.slice(0, 4);
  const idx = Number(clean.slice(5, 7)) - 1;
  return (MONTH_NAMES[idx] || clean) + " " + year;
}

/* Ziska seznam mesicu YYYY-MM z realnych dat pro vyber v report modalu. */
export function availableReportMonths(data, currentMonth = localDate().slice(0, 7)) {
  const set = new Set();
  const addYm = (raw) => {
    const s = text(raw).trim().slice(0, 7);
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(s)) set.add(s);
  };

  addYm(currentMonth);
  const d = data && typeof data === "object" ? data : {};
  for (const p of aktivni(d.payments)) addYm(datumPlatby(p));
  for (const inv of aktivni(d.invoices)) {
    addYm(pole(inv, "vystaveno", "zaplaceno", "splatnost", "datum", "date"));
  }
  for (const job of aktivni(d.jobs)) {
    addYm(datumVznikuZakazky(job));
    const sessions = job && job.data && Array.isArray(job.data.sessions) ? job.data.sessions : [];
    for (const ses of sessions) addYm(ses && (ses.startedAt || ses.savedAt));
  }

  return Array.from(set).sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
}

/* Sestaveni mesicniho executive reportu ze skutecnych dat. */
export function buildMonthlyExecutiveReport({
  data = {},
  month,
  companyProfile = null,
  taxMode = "pct_20",
  today = localDate(),
} = {}) {
  const targetMonth = normalizeMonth(month);
  const safeData = data && typeof data === "object" ? data : {};
  const profile = normalizeCompanyProfile(companyProfile);
  const refToday = /^\d{4}-\d{2}-\d{2}$/.test(text(today).slice(0, 10))
    ? text(today).slice(0, 10)
    : localDate();

  const payments = aktivni(safeData.payments);
  const invoices = aktivni(safeData.invoices);
  const jobs = aktivni(safeData.jobs);
  const allClients = seznam(safeData.clients);

  const clientNameMap = new Map();
  for (const c of allClients) {
    if (!c || c.id == null) continue;
    clientNameMap.set(String(c.id), text(c.jmeno || c.name).trim() || String(c.id));
  }

  const jobClientMap = new Map();
  for (const j of jobs) {
    if (j && j.id != null && j.klient != null && j.klient !== "") {
      jobClientMap.set(String(j.id), String(j.klient));
    }
  }

  /* Platba casto visi jen na fakture (payment.data.faktura), klienta primo
     nema. Bez teto mapy spadla do "(no client linked)" i fakturovana platba. */
  const invoiceClientMap = new Map();
  for (const inv of invoices) {
    if (!inv || inv.id == null) continue;
    const cid =
      inv.klient != null && inv.klient !== ""
        ? String(inv.klient)
        : inv.zakazka != null
          ? jobClientMap.get(String(inv.zakazka)) || ""
          : "";
    if (cid) invoiceClientMap.set(String(inv.id), cid);
  }

  let income = 0;
  let expenses = 0;
  const paymentsUpToMonth = [];
  const monthIncomePayments = [];

  for (const p of payments) {
    const pDate = datumPlatby(p);
    const pYm = pDate.slice(0, 7);
    if (!pYm || pYm <= targetMonth) {
      paymentsUpToMonth.push(p);
    }
    if (pYm === targetMonth) {
      const amt = Math.abs(castkaCzk(p));
      if (jeVydaj(p)) {
        expenses += amt;
      } else {
        income += amt;
        monthIncomePayments.push(p);
      }
    }
  }

  const netProfit = income - expenses;
  const marginPct = income > 0 ? Math.round((netProfit / income) * 1000) / 10 : null;

  const taxSummary = taxReserveSummary(paymentsUpToMonth, {
    mode: taxMode || "pct_20",
    year: targetMonth.slice(0, 4),
    today: endOfMonthYmd(targetMonth),
  });

  let activePipelineValue = 0;
  let completedJobsCount = 0;
  let newJobsCount = 0;
  let focusMinutes = 0;

  for (const job of jobs) {
    if (jeAktivniPipeline(job)) {
      const price = Number(pole(job, "cena", "price"));
      if (Number.isFinite(price) && price > 0) activePipelineValue += price;
    }

    const createdYm = datumVznikuZakazky(job).slice(0, 7);
    if (createdYm === targetMonth) newJobsCount += 1;

    if (jeDokoncenaZakazka(job)) {
      const doneYm = datumDokonceniZakazky(job).slice(0, 7);
      if (doneYm === targetMonth) completedJobsCount += 1;
    }

    const sessions = job && job.data && Array.isArray(job.data.sessions) ? job.data.sessions : [];
    for (const ses of sessions) {
      if (!ses || typeof ses !== "object") continue;
      const mins = Number(ses.minutes);
      if (!Number.isFinite(mins) || mins <= 0) continue;
      const sesYm = text(ses.startedAt || ses.savedAt).slice(0, 7);
      if (sesYm ? sesYm === targetMonth : createdYm === targetMonth) {
        focusMinutes += mins;
      }
    }
  }

  const focusHours = Math.round((focusMinutes / 60) * 10) / 10;
  const effectiveHourlyRate =
    focusMinutes > 0 && income > 0 ? Math.round(income / (focusMinutes / 60)) : null;

  /* Aging v backdated reportu se pocita ke konci ciloveho mesice, ne k dnesku:
     faktura splatna v listopadu by v reportu za rijen jinak vypadala aktualne
     (dnes je po splatnosti), prestoze v rijnu jeste po splatnosti nebyla
     (review domain medium). Pro aktualni mesic zustava refToday. */
  const agingRef = targetMonth < refToday.slice(0, 7) ? endOfMonthYmd(targetMonth) : refToday;
  const aging = invoiceAging(invoices, agingRef, paymentsUpToMonth);

  /* Top 5 klientu podle uhrazenych a vyfakturovanych castek v danem mesici. */
  const clientTotals = new Map();
  const ensureClient = (cid) => {
    const key = String(cid);
    if (!clientTotals.has(key)) {
      clientTotals.set(key, {
        clientId: key,
        name: clientNameMap.get(key) || key,
        paid: 0,
        invoiced: 0,
      });
    }
    return clientTotals.get(key);
  };

  const linkedInvoiceIds = new Set();
  const linkedInvoiceNumbers = new Set();

  for (const p of monthIncomePayments) {
    if (p.data && p.data.faktura) linkedInvoiceIds.add(String(p.data.faktura));
    if (p.cislo) linkedInvoiceNumbers.add(String(p.cislo));

    const cid =
      (p.klient != null && p.klient !== "" && String(p.klient)) ||
      (p.data && p.data.klient != null && p.data.klient !== "" && String(p.data.klient)) ||
      (p.zakazka != null && jobClientMap.get(String(p.zakazka))) ||
      (p.data && p.data.faktura != null && p.data.faktura !== "" && invoiceClientMap.get(String(p.data.faktura))) ||
      null;
    if (!cid) continue;
    ensureClient(cid).paid += Math.abs(castkaCzk(p));
  }

  for (const inv of invoices) {
    const cid = inv.id != null ? invoiceClientMap.get(String(inv.id)) || null : null;
    if (!cid) continue;

    const amt = Math.abs(castkaCzk(inv));
    if (amt <= 0) continue;

    const paidYm = text(pole(inv, "zaplaceno", "paidAt")).slice(0, 7);
    const issuedYm = text(pole(inv, "vystaveno", "datum", "date")).slice(0, 7) || paidYm;
    const isPaid = jeZaplacenaFaktura(inv);

    if (issuedYm === targetMonth) {
      ensureClient(cid).invoiced += amt;
    }

    if (isPaid && paidYm === targetMonth) {
      const hasLinked =
        (inv.id != null && linkedInvoiceIds.has(String(inv.id))) ||
        (inv.cislo && linkedInvoiceNumbers.has(String(inv.cislo)));
      if (!hasLinked) {
        ensureClient(cid).paid += amt;
      }
    }
  }

  const topClients = Array.from(clientTotals.values())
    .map((entry) => ({
      ...entry,
      amount: entry.paid > 0 ? entry.paid : entry.invoiced,
    }))
    .filter((entry) => entry.amount > 0)
    .sort((a, b) => {
      if (b.amount !== a.amount) return b.amount - a.amount;
      if (b.paid !== a.paid) return b.paid - a.paid;
      return a.name.localeCompare(b.name);
    })
    .slice(0, 5);

  return {
    month: targetMonth,
    monthLabel: formatMonthLabel(targetMonth),
    generatedDate: refToday,
    companyProfile: profile,
    taxMode: taxSummary.mode,
    taxModeLabel: taxSummary.modeLabel,
    taxModeHint: taxSummary.modeHint,
    income,
    expenses,
    netProfit,
    marginPct,
    taxReserve: taxSummary.estimatedReserve,
    grossCash: taxSummary.grossCash,
    spendableCash: taxSummary.spendableCash,
    activePipelineValue,
    completedJobsCount,
    newJobsCount,
    openInvoicesTotal: aging.totalUnpaid,
    overdueInvoicesCount: aging.overdueCount,
    topClients,
    focusMinutes,
    focusHours,
    effectiveHourlyRate,
  };
}

/* Cisty Markdown report pro Obsidian / Notion bez zakazanych Unicode pomlcek. */
export function formatExecutiveReportMarkdown(report) {
  const r = report || buildMonthlyExecutiveReport();
  const profile = normalizeCompanyProfile(r.companyProfile);
  const lines = [];

  lines.push("# Monthly Executive Report - " + r.monthLabel + " (" + r.month + ")");
  lines.push("");

  const companyMeta = [
    profile.companyName || profile.ownerName,
    profile.ico ? "ICO " + profile.ico : "",
    profile.dic ? "DIC " + profile.dic : "",
    profile.email,
  ].filter(Boolean);

  if (companyMeta.length > 0) {
    lines.push("**Entity:** " + companyMeta.join(" | "));
  }
  if (profile.address) {
    lines.push("**Address:** " + profile.address);
  }
  lines.push("**Generated:** " + r.generatedDate + " | **Tax mode:** " + (r.taxModeHint || r.taxModeLabel));
  lines.push("");

  lines.push("## Financial Summary");
  lines.push("");
  lines.push("| Metric | Value |");
  lines.push("| --- | ---: |");
  lines.push("| Monthly Income | " + money(r.income) + " |");
  lines.push("| Monthly Expenses | " + money(r.expenses) + " |");
  lines.push("| Net Profit | " + money(r.netProfit) + " |");
  lines.push(
    "| Profit Margin | " + (r.marginPct !== null ? percent(r.marginPct, 1) : "Not recorded") + " |"
  );
  lines.push("| Gross Cash Balance | " + money(r.grossCash) + " |");
  lines.push("| Estimated Tax Reserve (YTD) | " + money(r.taxReserve) + " |");
  lines.push("| True Spendable Cash | " + money(r.spendableCash) + " |");
  lines.push("");

  lines.push("## Pipeline & Operations");
  lines.push("");
  lines.push("| Metric | Value |");
  lines.push("| --- | ---: |");
  lines.push("| Active Pipeline Value | " + money(r.activePipelineValue) + " |");
  lines.push("| New Jobs Created | " + String(r.newJobsCount) + " |");
  lines.push("| Completed Jobs | " + String(r.completedJobsCount) + " |");
  lines.push("| Open Invoices Total | " + money(r.openInvoicesTotal) + " |");
  lines.push("| Overdue Invoices | " + String(r.overdueInvoicesCount) + " |");
  lines.push("| Focus Hours Logged | " + String(r.focusHours) + "h |");
  lines.push(
    "| Effective Hourly Rate | " +
      (r.effectiveHourlyRate !== null ? money(r.effectiveHourlyRate) + "/h" : "Not recorded") +
      " |"
  );
  lines.push("");

  lines.push("## Top Clients");
  lines.push("");
  if (Array.isArray(r.topClients) && r.topClients.length > 0) {
    lines.push("| # | Client | Paid | Invoiced |");
    lines.push("| --- | --- | ---: | ---: |");
    r.topClients.forEach((c, idx) => {
      lines.push(
        "| " +
          String(idx + 1) +
          " | " +
          c.name +
          " | " +
          money(c.paid) +
          " | " +
          money(c.invoiced) +
          " |"
      );
    });
  } else {
    lines.push("No client payments or invoices recorded for this month.");
  }
  lines.push("");

  return lines.join("\n");
}
