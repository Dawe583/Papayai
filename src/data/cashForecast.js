import { isCreditNote } from "./invoiceCurrency.js";
import { advanceSubscriptionDate } from "./records.js";
import { invoiceRemainingInOwnCurrency } from "./bankReconciliation.js";
import { clientPaymentPattern, predictedPaymentDate } from "./paymentPrediction.js";


const DAYS_PER_WEEK = 7;
const FORECAST_WEEKS = 13;
const MS_PER_DAY = 86400000;
const SUPPORTED_CURRENCIES = new Set(["CZK", "EUR", "USD"]);

function isCalendarDate(value) {
  if (typeof value !== "string") return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return (
    date.getUTCFullYear() === Number(match[1]) &&
    date.getUTCMonth() === Number(match[2]) - 1 &&
    date.getUTCDate() === Number(match[3])
  );
}

function dateOnly(value) {
  if (typeof value !== "string") return null;
  const date = value.slice(0, 10);
  return isCalendarDate(date) ? date : null;
}

function addDays(date, days) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function amountOrNull(value) {
  if (value === null || value === undefined || String(value).trim() === "") return null;
  const amount = Number(value);
  return Number.isFinite(amount) ? roundMoney(amount) : null;
}

function roundMoney(amount) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function isUnpaidInvoice(invoice) {
  const status = String(invoice.status || invoice.stav || "").trim().toLowerCase();
  if (["paid", "zaplaceno"].includes(status)) return false;
  if (["unpaid", "nezaplaceno"].includes(status)) return true;
  return !invoice.zaplaceno;
}

function currencyOrNull(value) {
  const currency = String(value || "").trim().toUpperCase();
  return SUPPORTED_CURRENCIES.has(currency) ? currency : null;
}

function dateIndex(date, asOfDate) {
  const [year, month, day] = asOfDate.split("-").map(Number);
  const [targetYear, targetMonth, targetDay] = date.split("-").map(Number);
  const start = Date.UTC(year, month - 1, day);
  const target = Date.UTC(targetYear, targetMonth - 1, targetDay);
  return Math.floor((target - start) / MS_PER_DAY / DAYS_PER_WEEK);
}

export function buildCashForecast({
  asOfDate,
  openingBalances = {},
  payments = [],
  invoices = [],
  subscriptions = [],
  estimates = [],
  contracts = [],
} = {}) {
  if (!isCalendarDate(asOfDate)) {
    throw new Error("asOfDate must be a valid date in YYYY-MM-DD format.");
  }

  const horizonEnd = addDays(asOfDate, FORECAST_WEEKS * DAYS_PER_WEEK);
  const warnings = [];
  const currencies = new Set();
  const opening = {};
  const weeks = Array.from({ length: FORECAST_WEEKS }, (_, index) => ({
    start: addDays(asOfDate, index * DAYS_PER_WEEK),
    end: addDays(asOfDate, (index + 1) * DAYS_PER_WEEK),
    items: [],
    totals: {},
  }));

  const warn = (type, row, currency) => {
    warnings.push({ type, id: row && row.id != null ? row.id : null, currency: currency || null });
  };

  for (const [rawCurrency, rawAmount] of Object.entries(openingBalances || {})) {
    const currency = currencyOrNull(rawCurrency);
    if (!currency) {
      warn("unsupported-currency", null, rawCurrency);
      continue;
    }
    currencies.add(currency);
    const amount = amountOrNull(rawAmount);
    if (amount === null) {
      if (rawAmount !== null && rawAmount !== undefined && rawAmount !== "") {
        warn("invalid-opening-balance", null, currency);
      }
      continue;
    }
    opening[currency] = { amount, asOfDate, classification: "actual" };
  }

  const addItem = (item) => {
    const index = dateIndex(item.date, asOfDate);
    if (index < 0 || index >= FORECAST_WEEKS) return;
    currencies.add(item.currency);
    weeks[index].items.push(item);
  };

  for (const payment of Array.isArray(payments) ? payments : []) {
    if (!payment || payment.smazano) continue;
    const date = dateOnly(payment.zaplaceno || payment.date || payment.datum || payment.paidAt);
    if (!date) warn("payment-invalid-date", payment);
    else if (date >= asOfDate) warn("payment-after-opening-balance", payment);
  }
  /* Platebni predikce per klient: zaplacene faktury v seznamu davaji
     historii platebni discipliny. Neprazdne predikce posouvaji scheduled
     prijem z idealni splatnosti na realisticky den zaplaceni - klient
     platci konzistentne 20 dni po splatnosti jinak forecast lhal. */
  const patternCache = new Map();
  const patternFor = (clientId) => {
    const key = clientId === undefined || clientId === null ? "" : String(clientId);
    if (!patternCache.has(key)) {
      patternCache.set(key, clientPaymentPattern(invoices, clientId));
    }
    return patternCache.get(key);
  };


  for (const invoice of Array.isArray(invoices) ? invoices : []) {
    if (!invoice || invoice.smazano || !isUnpaidInvoice(invoice)) continue;
    /* Dobropis neni pohledavka - jeho efekt je zapocitany v effective zbytku
       navazane faktury. Bez preskoceni by se zaporna castka forecastovala
       jako kladny prijem (abs v amount()). */
    if (isCreditNote(invoice)) continue;
    const date = dateOnly(invoice.splatnost || invoice.dueDate || invoice.due);
    if (!date) {
      warn("invoice-missing-due-date", invoice);
      continue;
    }
    if (date < asOfDate) {
      warn("overdue-invoice", invoice);
      continue;
    }
    /* Klient s medium+ confidence historii: scheduled prijem planujeme na
       predikovane datum zaplaceni, ne na idealni splatnost. Predikce mimo
       horizont nebo pred asOf = faktura z okna vypada stejne jako splatnost
       mimo horizont. */
    const pattern = patternFor(invoice.klient);
    const predicted = pattern ? predictedPaymentDate(invoice, pattern) : null;
    const effective = dateOnly(predicted) || date;
    if (effective < asOfDate) continue;
    /* Horizont ridi effective: predikovany prijem muze byt uvnitr i kdyz
       syrova splatnost je za hranici. Bez predikce je effective = splatnost,
       takze stejne pravidlo plati i pro faktury bez historie. */
    if (effective >= horizonEnd) continue;
    const amount = amountOrNull(invoice.castka);
    const currency = currencyOrNull(invoice.mena || (invoice.data && invoice.data.mena) || "CZK");
    if (amount === null || amount === 0) {
      warn("invalid-invoice-amount", invoice, currency);
      continue;
    }
    if (!currency) {
      warn("unsupported-currency", invoice, invoice.mena || (invoice.data && invoice.data.mena));
      continue;
    }
    /* Forecast naplanuje jen ZBYTEK faktury - castecne prijate platby se
       nikdy nepocitaji dvakrat (issue #57). invoiceRemainingInOwnCurrency
       dedukuje v mene faktury; null (nevalidni vstup) znamena konzervativne
       cely gross. */
    const remaining = invoiceRemainingInOwnCurrency(invoice, payments, invoices);
    const scheduled = remaining === null ? Math.abs(amount) : remaining;
    if (scheduled <= 0) continue;
    addItem({
      id: invoice.id ?? null,
      date: effective,
      label: invoice.cislo || invoice.popis || "Invoice",
      amount: scheduled,
      currency,
      classification: "scheduled",
      source: "invoice",
    });
  }

  for (const subscription of Array.isArray(subscriptions) ? subscriptions : []) {
    if (!subscription || subscription.smazano) continue;
    const date = dateOnly(subscription.dalsi);
    const data = subscription.data && typeof subscription.data === "object" ? subscription.data : {};
    if (!date) {
      warn("subscription-missing-date", subscription);
      continue;
    }
    if (date < asOfDate) {
      warn("subscription-date-before-forecast", subscription);
      continue;
    }
    const cycle = data.cyklus || subscription.cyklus || "monthly";
    if (cycle !== "monthly" && cycle !== "yearly") {
      warn("subscription-invalid-cycle", subscription);
      continue;
    }
    const amount = amountOrNull(subscription.castka);
    const currency = currencyOrNull(data.mena || subscription.mena || "CZK");
    if (amount === null || amount === 0) {
      warn("invalid-subscription-amount", subscription, currency);
      continue;
    }
    if (!currency) {
      warn("unsupported-currency", subscription, data.mena || subscription.mena);
      continue;
    }

    /* Iterace z KOTVY, ne z predchoziho clampovaneho vysledku: predplatne
       ze 31.1. by jinak po unoru driftovalo na 28. a uz se nevratilo
       (review domain medium). anchor = puvodni datum zaznamu. */
    let periods = 0;
    let occurrence = date;
    while (occurrence < horizonEnd) {
      addItem({
        id: subscription.id ?? null,
        date: occurrence,
        label: subscription.nazev || "Subscription",
        amount: -Math.abs(amount),
        currency,
        classification: "scheduled",
        source: "subscription",
      });
      periods += 1;
      occurrence = advanceSubscriptionDate(date, cycle, periods);
    }
  }

  /* Retainer smlouvy (growth contracts): active monthly/yearly smlouva produkuje
     prijem kotveny na zacatek, iterace anchor-based stejne jako subscriptions.
     konec smlouvy projekci usekne; posledniFakturace forecast neovlivnuje -
     forecast planuje prijem, ne fakturaci. */
  for (const contract of Array.isArray(contracts) ? contracts : []) {
    if (!contract || contract.smazano) continue;
    const data = contract.data && typeof contract.data === "object" ? contract.data : {};
    const stav = String(contract.stav ?? data.stav ?? "active").toLowerCase();
    if (stav !== "active") continue;
    const cycle = String(contract.cyklus ?? data.cyklus ?? "monthly").toLowerCase();
    if (cycle !== "monthly" && cycle !== "yearly") continue;
    const anchor = dateOnly(contract.zacatek ?? data.zacatek);
    if (!anchor) continue;
    const amount = amountOrNull(contract.castka ?? contract.cena ?? data.castka);
    const currency = currencyOrNull(data.mena || contract.mena || "CZK");
    if (amount === null || amount === 0) {
      warn("invalid-contract-amount", contract, currency);
      continue;
    }
    if (!currency) {
      warn("unsupported-currency", contract, data.mena || contract.mena);
      continue;
    }
    const endDate = dateOnly(contract.konec ?? data.konec);
    let periods = 0;
    let occurrence = anchor;
    while (occurrence < horizonEnd) {
      if (endDate && occurrence > endDate) break;
      if (occurrence >= asOfDate) {
        addItem({
          id: contract.id ?? null,
          date: occurrence,
          label: contract.nazev || contract.klient || data.klient || "Retainer",
          amount: Math.abs(amount),
          currency,
          classification: "scheduled",
          source: "contract",
        });
      }
      periods += 1;
      const next = advanceSubscriptionDate(anchor, cycle, periods);
      if (next <= occurrence) break;
      occurrence = next;
    }
  }

  for (const estimate of Array.isArray(estimates) ? estimates : []) {
    if (!estimate || estimate.smazano) continue;
    const date = dateOnly(estimate.date);
    const currency = currencyOrNull(estimate.currency);
    if (!date) {
      warn("estimate-invalid-date", estimate, currency);
      continue;
    }
    if (date < asOfDate || date >= horizonEnd) {
      warn("estimate-outside-horizon", estimate, currency);
      continue;
    }
    const amount = amountOrNull(estimate.amount);
    if (amount === null || amount <= 0 || !["income", "expense"].includes(estimate.direction)) {
      warn("invalid-estimate", estimate, currency);
      continue;
    }
    if (!currency) {
      warn("unsupported-currency", estimate, estimate.currency);
      continue;
    }
    addItem({
      id: estimate.id ?? null,
      date,
      label: estimate.label || "Estimate",
      amount: estimate.direction === "expense" ? -amount : amount,
      currency,
      classification: "estimate",
      source: "assumption",
    });
  }

  const orderedCurrencies = [...currencies].sort();
  for (const currency of orderedCurrencies) {
    if (!opening[currency]) warnings.push({ type: "missing-opening-balance", id: null, currency });
  }

  for (const week of weeks) {
    week.items.sort((a, b) =>
      a.date.localeCompare(b.date) || a.classification.localeCompare(b.classification) ||
      String(a.id).localeCompare(String(b.id))
    );
  }

  const runningBalances = Object.fromEntries(
    orderedCurrencies.map((currency) => [currency, opening[currency] ? opening[currency].amount : null])
  );
  for (const week of weeks) {
    for (const currency of orderedCurrencies) {
      const scheduled = week.items
        .filter((item) => item.currency === currency && item.classification === "scheduled")
        .reduce((total, item) => total + Math.round(item.amount * 100), 0) / 100;
      const estimate = week.items
        .filter((item) => item.currency === currency && item.classification === "estimate")
        .reduce((total, item) => total + Math.round(item.amount * 100), 0) / 100;
      const netChange = roundMoney(scheduled + estimate);
      if (runningBalances[currency] !== null) {
        runningBalances[currency] = roundMoney(runningBalances[currency] + netChange);
      }
      week.totals[currency] = {
        scheduled,
        estimate,
        netChange,
        balance: runningBalances[currency],
      };
    }
  }

  return {
    asOfDate,
    horizonEnd,
    currencies: orderedCurrencies,
    openingBalances: opening,
    weeks,
    warnings,
  };
}

/* Cisty pohled na prispevky jednoho tydne v jedne mene: nic nemení, jen mapuje
   polozky forecastu na routing metadata pro UI (invoice/subscription = zdrojovy
   zaznam, estimate = lokalni editovatelný odhad). */
export function weekContributors(forecast, weekIndex, currency) {
  if (!forecast || !Array.isArray(forecast.weeks)) return [];
  const week = forecast.weeks[weekIndex];
  if (!week || !Array.isArray(week.items)) return [];
  return week.items
    .filter((item) => item.currency === currency)
    .map((item) => ({
      id: item.id,
      date: item.date,
      label: item.label,
      amount: item.amount,
      currency: item.currency,
      classification: item.classification,
      source: item.source,
      sourceKind: item.source === "assumption" ? "estimate" : item.source,
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)));
}

/* Tydenni pohyb zaznamenanych plateb: jen CZK radky, jen zaplacena data, jen zive
   zaznamy. Neni to ucetni rekonziliace - slouzi jen pro srovnani s forecast baseline. */
export function weeklyActuals(payments, asOfDate, weekCount = FORECAST_WEEKS) {
  const list = Array.isArray(payments) ? payments : [];
  const buckets = Array.from({ length: Math.max(0, weekCount) }, (_, index) => ({
    start: addDays(asOfDate, index * DAYS_PER_WEEK),
    end: addDays(asOfDate, (index + 1) * DAYS_PER_WEEK),
    amount: 0,
  }));
  for (const payment of list) {
    if (!payment || payment.smazano) continue;
    const currency = String((payment.data && payment.data.mena) || payment.mena || "CZK").trim().toUpperCase();
    if (currency !== "CZK") continue;
    const date = dateOnly(payment.zaplaceno || payment.date || payment.datum || payment.paidAt);
    if (!date) continue;
    const index = dateIndex(date, asOfDate);
    if (index < 0 || index >= buckets.length) continue;
    const amount = Number(payment.castka);
    if (!Number.isFinite(amount)) continue;
    buckets[index].amount = Math.round((buckets[index].amount + amount) * 100) / 100;
  }
  return buckets;
}

/* Srovnani ulozene baseline s nahranymi tydennimi pohyby plateb. Read-only,
   nic nemení. difference = actualNet - plannedNet (kladne = lepsi nez plan). */
export function compareForecastBaseline(baseline, payments) {
  if (!baseline || typeof baseline !== "object" || typeof baseline.asOfDate !== "string" || !isCalendarDate(baseline.asOfDate)) {
    return null;
  }
  const weeks = Array.isArray(baseline.weeks) ? baseline.weeks : [];
  const actuals = weeklyActuals(payments, baseline.asOfDate, weeks.length);
  return {
    currency: "CZK",
    label: "Recorded CZK payments only",
    asOfDate: baseline.asOfDate,
    savedAt: typeof baseline.savedAt === "string" ? baseline.savedAt : null,
    weeks: weeks.map((week, index) => {
      const planned = week && week.totals && week.totals.CZK ? Number(week.totals.CZK.netChange) || 0 : 0;
      const actual = actuals[index] ? actuals[index].amount : 0;
      return {
        start: week && typeof week.start === "string" ? week.start : (actuals[index] ? actuals[index].start : null),
        plannedNet: planned,
        actualNet: actual,
        difference: Math.round((actual - planned) * 100) / 100,
      };
    }),
  };
}
