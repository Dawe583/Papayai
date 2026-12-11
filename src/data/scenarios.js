/* D103 - cista logika 12-mesicniho Runway Simulatoru a Attention Feedu.
   Vsechna cisla jen ze skutecnych dat, zadne vedlejsi ucinky, pouze ASCII. */

import { localDate } from "./records.js";
import { money } from "./format.js";
import { parseUtcDate, diffCalendarDays } from "./financeCore.js";
import { financialIntegrityReport } from "./finance.js";
import { unbilledJobsQueue } from "./timeBilling.js";
import { vatRegistrationWatch } from "./vatSummary.js";
import { buildCashForecast } from "./cashForecast.js";
import { budgetStatus } from "./budgets.js";
import { latePaymentInterest } from "./lateFees.js";

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export const PIPELINE_PHASE_WEIGHTS = Object.freeze({
  0: 0.15,
  1: 0.25,
  2: 0.4,
  3: 0.6,
  4: 0.75,
  5: 0.9,
  6: 0.95,
});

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

function finiteNum(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function castka(rad) {
  return finiteNum(pole(rad, "castka", "amount"), 0);
}

function jeVydaj(rad) {
  const typ = text(
    pole(rad, "druh", "typ", "type", "kind") || (rad && rad.data && rad.data.typ)
  ).toLowerCase();
  if (["expense", "out", "vydaj", "naklad", "debit"].includes(typ)) return true;
  if (["income", "in", "prijem", "credit"].includes(typ)) return false;
  return castka(rad) < 0;
}

function datumPlatby(rad) {
  const hodnota = pole(rad, "zaplaceno", "datum", "date", "vystaveno", "paidAt");
  return hodnota ? String(hodnota).slice(0, 10) : "";
}

function jeZaplacenaFaktura(rad) {
  const status = text(pole(rad, "stav", "status")).toLowerCase();
  if (status === "paid" || status === "zaplaceno") return true;
  if (status === "unpaid" || status === "nezaplaceno") return false;
  return Boolean(pole(rad, "zaplaceno", "paidAt"));
}

function datumSplatnosti(rad) {
  const hodnota = pole(rad, "splatnost", "dueDate", "due");
  return hodnota ? String(hodnota).slice(0, 10) : "";
}


function monthMetaForOffset(todayStr, offsetZeroBased) {
  const dt = parseUtcDate(todayStr) || new Date();
  const baseYear = dt.getUTCFullYear();
  const baseMonth = dt.getUTCMonth();
  const target = new Date(Date.UTC(baseYear, baseMonth + offsetZeroBased + 1, 1));
  const year = target.getUTCFullYear();
  const monthIdx = target.getUTCMonth();
  const shortYear = String(year).slice(2);
  return {
    dateKey: String(year) + "-" + String(monthIdx + 1).padStart(2, "0"),
    monthLabel: MONTH_NAMES[monthIdx] + " " + shortYear,
    shortLabel: "M" + (offsetZeroBased + 1),
  };
}

function buildCurve(monthCount, startCash, inflows, burn, todayStr) {
  const points = [];
  let cash = startCash;
  let zeroCashMonth = null;

  for (let i = 0; i < monthCount; i += 1) {
    const inflow = Math.round(inflows[i] || 0);
    const outflow = Math.round(burn);
    cash = Math.round(cash + inflow - outflow);
    if (zeroCashMonth === null && cash <= 0) {
      zeroCashMonth = i + 1;
    }
    const meta = monthMetaForOffset(todayStr, i);
    points.push({
      month: i + 1,
      shortLabel: meta.shortLabel,
      monthLabel: meta.monthLabel,
      dateKey: meta.dateKey,
      inflow,
      outflow,
      cash,
    });
  }

  const endingCash = points.length > 0 ? points[points.length - 1].cash : startCash;
  return {
    points,
    endingCash,
    zeroCashMonth,
  };
}

/* Odvozuje vychozi hotovost a prumerny mesicni burn z poslednich 3 mesicu plateb. */
export function deriveRunwayBaseline(payments = [], todayArg = undefined) {
  const todayStr = parseUtcDate(todayArg) ? String(todayArg).slice(0, 10) : localDate();
  const dt = parseUtcDate(todayStr) || new Date();
  const baseYear = dt.getUTCFullYear();
  const baseMonth = dt.getUTCMonth();

  const recentMonths = new Set();
  for (let i = 0; i < 3; i += 1) {
    const d = new Date(Date.UTC(baseYear, baseMonth - i, 1));
    recentMonths.add(
      String(d.getUTCFullYear()) + "-" + String(d.getUTCMonth() + 1).padStart(2, "0")
    );
  }

  let balance = 0;
  const monthExpenses = new Map();

  for (const p of aktivni(payments)) {
    const amt = Math.abs(castka(p));
    const expense = jeVydaj(p);
    balance += expense ? -amt : amt;

    if (expense) {
      const ym = datumPlatby(p).slice(0, 7);
      if (recentMonths.has(ym)) {
        monthExpenses.set(ym, (monthExpenses.get(ym) || 0) + amt);
      }
    }
  }

  let totalRecentExpense = 0;
  for (const val of monthExpenses.values()) {
    totalRecentExpense += val;
  }
  const activeMonths = monthExpenses.size;
  const monthlyBurn = activeMonths > 0 ? Math.round(totalRecentExpense / activeMonths) : 0;

  return {
    startingCash: Math.round(balance),
    monthlyBurn,
  };
}

/* Spocita 3 mesicni runway krivky (conservative, realistic, ambitious). */
export function simulateRunwayScenarios(options = {}) {
  const opts = options && typeof options === "object" ? options : {};
  const todayStr = parseUtcDate(opts.today) ? String(opts.today).slice(0, 10) : localDate();
  const startCash = Math.round(finiteNum(opts.startingCash, 0));
  const burn = Math.max(0, Math.round(finiteNum(opts.monthlyBurn, 0)));
  const extraRev = Math.max(0, Math.round(finiteNum(opts.extraMonthlyRevenue, 0)));
  const rawMonths = Math.floor(finiteNum(opts.months, 12));
  const monthCount = Math.max(1, Math.min(36, rawMonths > 0 ? rawMonths : 12));

  const conservativeInflows = new Array(monthCount).fill(0);
  const pipelineInflows = new Array(monthCount).fill(0);

  /* 1. Otevrene faktury pro Conservative (bez proslych 90d+). */
  for (const inv of aktivni(opts.invoices)) {
    if (jeZaplacenaFaktura(inv)) continue;
    const amt = Math.abs(castka(inv));
    if (amt <= 0) continue;

    const due = datumSplatnosti(inv);
    if (!due) {
      conservativeInflows[0] += amt;
      continue;
    }

    const daysOverdue = diffCalendarDays(due, todayStr);
    if (daysOverdue === null) {
      conservativeInflows[0] += amt;
      continue;
    }
    if (daysOverdue >= 90) continue;

    const daysUntilDue = -daysOverdue;
    const monthIdx = daysUntilDue <= 30 ? 0 : Math.floor((daysUntilDue - 1) / 30);
    if (monthIdx < monthCount) {
      conservativeInflows[monthIdx] += amt;
    }
  }

  /* 2. Vazena pipeline rozpracovanych zakazek pro Realistic. */
  for (const job of aktivni(opts.jobs)) {
    if (job.hotovo || job.completed || job.done) continue;
    const rawFaze = Number(job.faze);
    const faze = Number.isFinite(rawFaze) ? Math.trunc(rawFaze) : 0;
    const weight = PIPELINE_PHASE_WEIGHTS[faze];
    if (weight === undefined) continue;

    const price = finiteNum(pole(job, "cena", "price"), 0);
    if (price <= 0) continue;

    const weightedAmt = Math.round(price * weight);
    const deadline = text(pole(job, "termin", "deadline")).slice(0, 10);
    let monthIdx;

    if (deadline && parseUtcDate(deadline)) {
      const daysUntil = diffCalendarDays(todayStr, deadline);
      monthIdx = daysUntil <= 30 ? 0 : Math.floor((daysUntil - 1) / 30);
    } else {
      const defaultOffset = faze >= 4 ? 0 : faze >= 2 ? 1 : 2;
      monthIdx = Math.min(defaultOffset, monthCount - 1);
    }

    if (monthIdx >= 0 && monthIdx < monthCount) {
      pipelineInflows[monthIdx] += weightedAmt;
    }
  }

  const realisticInflows = conservativeInflows.map((v, i) => v + pipelineInflows[i]);
  const ambitiousInflows = realisticInflows.map((v) => v + extraRev);

  return {
    months: monthCount,
    startingCash: startCash,
    monthlyBurn: burn,
    extraMonthlyRevenue: extraRev,
    conservative: buildCurve(monthCount, startCash, conservativeInflows, burn, todayStr),
    realistic: buildCurve(monthCount, startCash, realisticInflows, burn, todayStr),
    ambitious: buildCurve(monthCount, startCash, ambitiousInflows, burn, todayStr),
  };
}

/* Sestavi serazeny seznam akcnich upozorneni ze zivych dat aplikace.
   Volitelny druhy argument options - zatim jen { today } pro deterministicke
   testy; ma prednost pred input.today. Produkcni volani bez nej bezi dal. */
export function buildAttentionFeed(input = {}, options = {}) {
  const opts = input && typeof input === "object" ? input : {};
  const todayRaw = (options && typeof options === "object" && options.today) || opts.today;
  const todayStr = parseUtcDate(todayRaw) ? String(todayRaw).slice(0, 10) : localDate();
  const items = [];

  /* 1. Prosle terminy, terminy dnes a blizici se terminy (okno 7 dni -
     vetne zakonnych danovych, ktere taxCalendarSync vlije do kolekce:
     OSSZ/VZP zalohy a priznani bez proaktivniho varovani snadno ujedou). */
  for (const d of aktivni(opts.deadlines)) {
    if (d.hotovo) continue;
    const due = text(pole(d, "deadline", "termin")).slice(0, 10);
    if (!due || !parseUtcDate(due)) continue;

    const daysOverdue = diffCalendarDays(due, todayStr);
    if (daysOverdue === null) continue;
    if (daysOverdue < 0) {
      /* Due-soon okno 1-7 dni - dal je zanedbatelny signal/noise tradeoff. */
      const daysUntil = -daysOverdue;
      if (daysUntil > 7) continue;
      const titleSoon = text(pole(d, "text", "nazev", "title", "ukol")).trim() || "Untitled deadline";
      items.push({
        id: "deadline-soon-" + String(d.id || titleSoon + due),
        type: "deadline_due_soon",
        severity: daysUntil <= 2 ? "high" : "medium",
        title: titleSoon,
        detail: "due in " + daysUntil + "d (" + due + ")",
        date: due,
        route: "tasks",
        intent: { type: "openTask", taskId: d.id },
      });
      continue;
    }

    const title = text(pole(d, "text", "nazev", "title", "ukol")).trim() || "Untitled deadline";
    if (daysOverdue > 0) {
      items.push({
        id: "deadline-" + String(d.id || title + due),
        type: "deadline_overdue",
        severity: "high",
        title,
        detail: daysOverdue + "d overdue (due " + due + ")",
        date: due,
        daysOverdue,
        route: "tasks",
        intent: { type: "openTask", taskId: d.id },
      });
    } else {
      items.push({
        id: "deadline-" + String(d.id || title + due),
        type: "deadline_today",
        severity: "medium",
        title,
        detail: "Due today",
        date: due,
        daysOverdue: 0,
        route: "tasks",
        intent: { type: "openTask", taskId: d.id },
      });
    }
  }

  /* 2. Faktury po splatnosti */
  for (const inv of aktivni(opts.invoices)) {
    if (jeZaplacenaFaktura(inv)) continue;
    const due = datumSplatnosti(inv);
    if (!due || !parseUtcDate(due)) continue;

    const daysOverdue = diffCalendarDays(due, todayStr);
    if (daysOverdue === null || daysOverdue <= 0) continue;

    const title =
      text(pole(inv, "cislo", "number")).trim() ||
      text((inv.data && inv.data.popis) || pole(inv, "popis", "description")) ||
      "Overdue invoice";
    const amt = Math.abs(castka(inv));

    /* Urok z prodleni (repo+8pp, cca 12% p.a.) jako motivacni kontext -
       dead-code lateFees zapojene do UI. Orientacni, ne pravni narok. */
    const interest = latePaymentInterest(inv, { today: todayStr });
    const interestNote = interest && interest.interestCzk >= 1
      ? " + " + money(interest.interestCzk) + " late interest"
      : "";

    items.push({
      id: "invoice-" + String(inv.id || title + due),
      type: "invoice_overdue",
      severity: "high",
      title: "Invoice " + title,
      detail: daysOverdue + "d overdue - " + money(amt) + interestNote,
      date: due,
      daysOverdue,
      route: "cash",
      intent: { type: "openInvoice", invoiceId: inv.id },
    });
  }

  /* 2b. Faktury pred splatnosti - proaktivni okno. Ex-post upominka je slabsi
     disciplina nez pratelsky reminder pred due date; feed ukazuje 0-5 dni
     dopredu, aby stihl uzivatel poslat quick nudge. Disjunktni s overdue
     (daysOverdue > 0), zadny overlap. */
  for (const inv of aktivni(opts.invoices)) {
    if (jeZaplacenaFaktura(inv)) continue;
    const due = datumSplatnosti(inv);
    if (!due || !parseUtcDate(due)) continue;

    const daysUntil = -diffCalendarDays(due, todayStr);
    if (daysUntil === null || daysUntil < 0 || daysUntil > 5) continue;

    const title =
      text(pole(inv, "cislo", "number")).trim() ||
      text((inv.data && inv.data.popis) || pole(inv, "popis", "description")) ||
      "Unpaid invoice";
    const amt = Math.abs(castka(inv));

    items.push({
      id: "invoice-due-" + String(inv.id || title + due),
      type: "invoice_due_soon",
      severity: daysUntil === 0 ? "high" : "medium",
      title: "Invoice " + title,
      detail:
        (daysUntil === 0 ? "due today" : "due in " + daysUntil + "d") + " - " + money(amt),
      date: due,
      daysUntil,
      route: "cash",
      intent: { type: "openInvoice", invoiceId: inv.id },
    });
  }

  /* 3. Otevrene sliby po terminu + due-soon okno 3 dni. Slib dany klientovi
     je vaznejsi nez interni deadline - nesplneny v termin poskozuje duveru,
     takze okno je uzsi (3d), aby signal zustal akcny a ne noise. */
  for (const p of aktivni(opts.promises)) {
    if (p.splneno) continue;
    const due = text(pole(p, "termin", "deadline")).slice(0, 10);
    if (!due || !parseUtcDate(due)) continue;

    const daysOverdue = diffCalendarDays(due, todayStr);
    if (daysOverdue === null) continue;

    const title = text(pole(p, "text", "nazev")).trim() || "Open promise";
    const who = text(p.komu).trim();

    if (daysOverdue < 0) {
      const daysUntil = -daysOverdue;
      if (daysUntil > 3) continue;
      items.push({
        id: "promise-soon-" + String(p.id || title + due),
        type: "promise_due_soon",
        severity: daysUntil === 0 ? "high" : "medium",
        title,
        detail: (who ? "To " + who + " - " : "") + (daysUntil === 0 ? "due today" : "due in " + daysUntil + "d"),
        date: due,
        route: "tasks",
        intent: { type: "openPromise", promiseId: p.id },
      });
      continue;
    }
    if (daysOverdue === 0) {
      items.push({
        id: "promise-soon-" + String(p.id || title + due),
        type: "promise_due_soon",
        severity: "high",
        title,
        detail: (who ? "To " + who + " - " : "") + "due today",
        date: due,
        route: "tasks",
        intent: { type: "openPromise", promiseId: p.id },
      });
      continue;
    }
    items.push({
      id: "promise-" + String(p.id || title + due),
      type: "promise_overdue",
      severity: daysOverdue >= 7 ? "high" : "medium",
      title,
      detail: (who ? "To " + who + " - " : "") + daysOverdue + "d overdue",
      date: due,
      daysOverdue,
      route: "tasks",
      intent: { type: "openPromise", promiseId: p.id },
    });
  }

  /* 4. Aktivovane krypto cenove alerty */
  for (const alert of seznam(opts.marketAlerts)) {
    if (!alert || !alert.triggered) continue;
    const symbol = text(alert.symbol || alert.coinId).toUpperCase() || "CRYPTO";
    const dir = alert.direction === "below" ? "below" : "above";
    const target = Number.isFinite(Number(alert.target)) ? "$" + Number(alert.target) : "";
    const hit = Number.isFinite(Number(alert.triggeredPrice))
      ? " (hit $" + Number(alert.triggeredPrice) + ")"
      : "";

    items.push({
      id: "alert-" + String(alert.id || symbol + dir + target),
      type: "market_alert",
      severity: "medium",
      title: symbol + " alert triggered",
      detail: "Price " + dir + " " + target + hit,
      date: text(alert.triggeredAt || alert.created).slice(0, 10),
      daysOverdue: 0,
      route: "watchlist",
      intent: { type: "openAlert", alertId: alert.id, coinId: alert.coinId },
    });
  }

  /* 5. Starnouci nefakturovane hodiny - sessions starsi 30 dni jsou zapomenute
     penize, ne normalni stav (freelancer typicky fakturuje mesicne). Cerstve
     unbilled NEHLASIT - to je bezny workflow a feed by zahltil noise. */
  for (const u of unbilledJobsQueue(aktivni(opts.jobs))) {
    if (!u || !u.oldestAt) continue;
    const ageDays = diffCalendarDays(String(u.oldestAt).slice(0, 10), todayStr);
    if (ageDays === null || ageDays < 30) continue;
    items.push({
      id: "unbilled-" + String(u.jobId),
      type: "unbilled_aging",
      severity: ageDays >= 60 ? "high" : "medium",
      title: u.nazev || "Unbilled time",
      detail:
        u.hours + "h unbilled for " + ageDays + "d" +
        (u.amount != null ? " - ~" + money(u.amount) : "") +
        " - invoice from the job panel",
      date: String(u.oldestAt).slice(0, 10),
      route: "jobs",
      intent: { type: "openJob", jobId: u.jobId },
    });
  }

  /* 6. Datova integrita (R5 invarianty, zapojeni financialIntegrityReport
     do UI): orphan platby, duplicitni cisla faktur, preplatky a chronologie.
     Orphans+duplicity jsou high severity - rozbijeji parovani plateb i
     danove reporty, preplatek/chronologie medium. */
  const integrity = financialIntegrityReport(opts.invoices, opts.payments);
  for (const orphan of integrity.orphanPayments) {
    items.push({
      id: "integrity-orphan-" + String(orphan.paymentId || orphan.invoiceRef),
      type: "integrity_orphan_payment",
      severity: "high",
      title: "Payment references a missing invoice",
      detail: money(Math.abs(Number(orphan.castka) || 0)) + " linked to deleted or unknown invoice " + String(orphan.invoiceRef || "?"),
      date: "",
      daysOverdue: 0,
      route: "cash",
      intent: null,
    });
  }
  for (const dup of integrity.duplicateNumbers) {
    items.push({
      id: "integrity-dup-" + String(dup.cislo).toUpperCase(),
      type: "integrity_duplicate_invoice",
      severity: "high",
      title: "Duplicate invoice number " + dup.cislo,
      detail: dup.ids.length + " invoices share the same number - numbering or import collision",
      date: "",
      daysOverdue: 0,
      route: "cash",
      intent: null,
    });
  }
  for (const over of integrity.overpaid) {
    items.push({
      id: "integrity-overpaid-" + String(over.invoiceId),
      type: "integrity_overpaid_invoice",
      severity: "medium",
      title: "Invoice " + (over.cislo || over.invoiceId) + " overpaid",
      detail: "Paid " + money(over.paid) + " of " + money(over.total) + " (+" + money(over.excess) + ") - consider a credit note",
      date: "",
      daysOverdue: 0,
      route: "cash",
      intent: { type: "openInvoice", invoiceId: over.invoiceId },
    });
  }
  for (const chrono of integrity.paidBeforeIssued) {
    items.push({
      id: "integrity-chrono-" + String(chrono.invoiceId),
      type: "integrity_paid_before_issued",
      severity: "medium",
      title: "Invoice " + (chrono.cislo || chrono.invoiceId) + " paid before its issue date",
      detail: "Issued " + chrono.vystaveno + " but marked paid " + chrono.zaplaceno + " - likely a date typo",
      date: chrono.zaplaceno,
      daysOverdue: 0,
      route: "cash",
      intent: { type: "openInvoice", invoiceId: chrono.invoiceId },
    });
  }

  /* 7. DPH registrace watchdog - prekroceni 2M rolling obratu znamena povinnou
     registraci s penalizaci za prodleni. Time-critical compliance, v TaxHubu
     pasivni - v feedu proaktivni. Platce DPH uz registrovany je, varovani
     je pro nej noise - caller predava vatPayer flag. */
  if (!opts.vatPayer) {
    const watch = vatRegistrationWatch(aktivni(opts.payments), { today: todayStr });
    if (watch && (watch.status === "exceeded" || watch.status === "critical" || watch.status === "warning")) {
      const pct = Math.round(watch.percentUsed);
      items.push({
        id: "vat-threshold",
        type: "vat_threshold",
        severity: watch.status === "warning" ? "medium" : "high",
        title: watch.status === "exceeded" ? "VAT registration required" : "VAT threshold approaching",
        detail:
          "rolling 12m turnover " + money(watch.rollingTurnover) + " = " + pct + "% of the " + money(watch.limitCzk) +
          " limit" + (watch.monthsToLimit != null && watch.status !== "exceeded" ? " - ~" + watch.monthsToLimit + " months to the limit at current pace" : ""),
        date: todayStr,
        route: "tax",
      });
    }
  }

  /* 8. Cash crunch - projektovany zaporny zustatek je existencialni metrika
     freelancera. Forecast zije pasivne v Cash view; v feedu proaktivne.
     Caller predava cashForecast state (opening balances + estimates)
     z localStorage - bez opening balance nema vypocet smysl. */
  const cfInput = opts.cashForecast;
  if (cfInput && cfInput.openingBalances && Object.keys(cfInput.openingBalances).length > 0) {
    const forecast = buildCashForecast({
      asOfDate: todayStr,
      openingBalances: cfInput.openingBalances,
      payments: aktivni(opts.payments),
      invoices: aktivni(opts.invoices),
      subscriptions: aktivni(opts.subscriptions),
      estimates: Array.isArray(cfInput.estimates) ? cfInput.estimates : [],
      contracts: aktivni(opts.contracts),
    });
    if (forecast && Array.isArray(forecast.weeks)) {
      let hit = null;
      for (const week of forecast.weeks) {
        if (!week || !week.totals) continue;
        for (const [currency, totals] of Object.entries(week.totals)) {
          if (!totals || typeof totals.balance !== "number") continue;
          if (totals.balance < 0 && (!hit || week.start < hit.weekStart)) {
            hit = { weekStart: week.start, currency, balance: totals.balance };
          }
        }
      }
      if (hit) {
        items.push({
          id: "cash-crunch-" + hit.weekStart + "-" + hit.currency,
          type: "cash_crunch",
          severity: "high",
          title: "Cash goes negative",
          detail: hit.currency + " balance " + money(hit.balance) + " in the week of " + hit.weekStart + " - check the cash forecast",
          date: hit.weekStart,
          route: "cash",
        });
      }
    }
  }

  /* 9. Prekrocene rozpocty - jen stav "over" (100%+ utraceno): warning pasmo
     80-100% je timing-dependent noise (na zacatku mesice zavanyi jinak nez
     na konci), over je fakt bez ohledu na datum. Caller predava budgets
     z readBudgets - vlastni limity z localStorage. */
  if (opts.budgets && typeof opts.budgets === "object") {
    const status = budgetStatus(aktivni(opts.payments), { budgets: opts.budgets, today: new Date(todayStr + "T00:00:00") });
    if (status && status.byCategory) {
      for (const [cat, row] of Object.entries(status.byCategory)) {
        if (!row || row.status !== "over") continue;
        items.push({
          id: "budget-over-" + cat,
          type: "budget_over",
          severity: "medium",
          title: cat.charAt(0).toUpperCase() + cat.slice(1) + " budget exceeded",
          detail: money(row.spent) + " of " + money(row.budget) + " spent this month (" + row.utilization + "%)",
          date: todayStr,
          route: "insights",
        });
      }
    }
  }

  /* 10. Zaloha - local-first app zije v prohlizeci: bez exportu zalohy je
     workspace jeden browser wipe od ztraty vseho. never = high, stale =
     medium. Viditelne v Settings/SyncHealthDialogu, ale pasivne - data
     safety musi proaktivne. Caller predava verdikt z backupStaleness(). */
  const backup = opts.backupVerdikt;
  if (backup && backup.state === "never") {
    items.push({
      id: "backup-never",
      type: "backup_risk",
      severity: "high",
      title: "No backup has ever been exported",
      detail: "your data exists only in this browser - export a backup in Settings",
      date: todayStr,
      route: "settings",
    });
  } else if (backup && backup.state === "stale") {
    items.push({
      id: "backup-stale",
      type: "backup_risk",
      severity: "medium",
      title: "Backup is " + backup.daysSince + " days old",
      detail: "export a fresh backup in Settings",
      date: todayStr,
      route: "settings",
    });
  }

  /* 11. Zapomenuty timer: bezici 8h+ je temer jiste zapomenuty (nobody bills
     legitime 8h+ v kuse bez zastaveni). Nezastaveny timer nafukuje billable
     cas - preplatkovane faktury nicí duveru klienta. Medium severity -
     informace, ne katastrofa. */
  for (const job of aktivni(opts.jobs)) {
    const timerRaw = job && job.data ? job.data.timerStartedAt : null;
    if (!timerRaw) continue;
    const startMs = Date.parse(timerRaw);
    if (!Number.isFinite(startMs)) continue;
    /* Timer je vterinova zalezitost - todayStr (datum) k vypoctu nestaci,
       proto realny Date.now. Testy proto vytvari timerStartedAt vzhledem
       k aktualnimu casu, ne k fixnimu today. */
    const realElapsed = (Date.now() - startMs) / 3600000;
    if (realElapsed < 8) continue;
    const hoursText = realElapsed < 24
      ? Math.round(realElapsed * 10) / 10 + "h"
      : Math.floor(realElapsed / 24) + "d " + Math.round(realElapsed % 24) + "h";
    items.push({
      id: "timer-forgotten-" + String(job.id),
      type: "timer_forgotten",
      severity: realElapsed >= 24 ? "high" : "medium",
      title: (job.nazev || "Job") + " - timer still running",
      detail: "running for " + hoursText + " - forgotten? stop it or the billed time inflates",
      date: todayStr,
      route: "jobs",
      intent: { type: "openJob", jobId: job.id },
    });
  }

  items.sort((a, b) => {
    const rankA = a.severity === "high" ? 0 : 1;
    const rankB = b.severity === "high" ? 0 : 1;
    if (rankA !== rankB) return rankA - rankB;
    if (a.daysOverdue !== b.daysOverdue) return b.daysOverdue - a.daysOverdue;
    if (a.date && b.date && a.date !== b.date) return a.date < b.date ? -1 : 1;
    return a.title.localeCompare(b.title);
  });

  return items;
}
