import { advanceSubscriptionDate } from "./records.js";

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

  for (const invoice of Array.isArray(invoices) ? invoices : []) {
    if (!invoice || invoice.smazano || !isUnpaidInvoice(invoice)) continue;
    const date = dateOnly(invoice.splatnost || invoice.dueDate || invoice.due);
    if (!date) {
      warn("invoice-missing-due-date", invoice);
      continue;
    }
    if (date < asOfDate) {
      warn("overdue-invoice", invoice);
      continue;
    }
    if (date >= horizonEnd) continue;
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
    addItem({
      id: invoice.id ?? null,
      date,
      label: invoice.cislo || invoice.popis || "Invoice",
      amount: Math.abs(amount),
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
      occurrence = advanceSubscriptionDate(occurrence, cycle);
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
