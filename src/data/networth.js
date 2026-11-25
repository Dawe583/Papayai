/* D101 - cista vypocetni logika pro Unified Net Worth a 6-mesicni Cash Flow.
   Vsechna cisla vychazeji vyhradne ze skutecnych dat (store.data, portfolio,
   trzni ceny). Zadne vymyslene hodnoty, zadne zelene barvy, pouze ASCII. */

import { amountInCzk, outstandingInvoiceInCzk } from "./invoiceCurrency.js";

const SHORT_MONTHS = [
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

function seznam(arr) {
  return Array.isArray(arr) ? arr : [];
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
  const n = Number(pole(rad, "amount", "castka"));
  return Number.isFinite(n) ? n : 0;
}

function datum(rad) {
  const hodnota = pole(rad, "date", "datum", "zaplaceno", "vystaveno", "paidAt");
  if (hodnota === null || hodnota === undefined || hodnota === "") return "";
  return String(hodnota).slice(0, 10);
}

function amountCzk(rad) {
  const value = amountInCzk(rad);
  return value === null ? null : value;
}

function jeVydaj(rad) {
  const typ = text(
    pole(rad, "type", "typ", "kind", "druh") || (rad && rad.data && rad.data.typ)
  ).toLowerCase();
  if (["expense", "out", "vydaj", "naklad", "debit"].includes(typ)) return true;
  if (["income", "in", "prijem", "credit"].includes(typ)) return false;
  return castka(rad) < 0;
}

function jeZaplacenaFaktura(inv) {
  const status = text(pole(inv, "status", "stav")).toLowerCase();
  if (status === "paid" || status === "zaplaceno") return true;
  if (status === "unpaid" || status === "nezaplaceno") return false;
  return Boolean(pole(inv, "zaplaceno"));
}

/* Zustatek hotovosti ze skutecnych plateb, shodny s vypoctem v Cash.jsx a metrics.js. */
export function computeCashBalance(payments) {
  let balance = 0;
  for (const p of seznam(payments)) {
    if (!p || p.smazano) continue;
    const converted = amountCzk(p);
    if (converted === null) continue;
    const n = Math.abs(converted);
    if (!Number.isFinite(n) || n === 0) continue;
    balance += jeVydaj(p) ? -n : n;
  }
  return balance;
}

/* Sestavi mapu aktualnich cen v CZK podle coinId a symbolu z predanych trzních dat. */
function buildCzkPriceMaps(marketCoins, usdToCzk) {
  const byId = new Map();
  const bySymbol = new Map();
  const fxNum = Number(usdToCzk);
  const validFx =
    usdToCzk !== null &&
    usdToCzk !== undefined &&
    usdToCzk !== "" &&
    Number.isFinite(fxNum) &&
    fxNum > 0;

  for (const coin of seznam(marketCoins)) {
    if (!coin || typeof coin !== "object") continue;

    let czkPrice = null;
    const rawCzk = coin.czk;
    if (
      rawCzk !== null &&
      rawCzk !== undefined &&
      rawCzk !== "" &&
      Number.isFinite(Number(rawCzk)) &&
      Number(rawCzk) >= 0
    ) {
      czkPrice = Number(rawCzk);
    } else if (validFx) {
      const rawUsd = coin.current_price != null ? coin.current_price : coin.usd;
      if (
        rawUsd !== null &&
        rawUsd !== undefined &&
        rawUsd !== "" &&
        Number.isFinite(Number(rawUsd)) &&
        Number(rawUsd) >= 0
      ) {
        czkPrice = Number(rawUsd) * fxNum;
      }
    }

    if (czkPrice === null) continue;

    if (coin.id != null && coin.id !== "") {
      const idKey = String(coin.id).toLowerCase();
      if (!byId.has(idKey)) byId.set(idKey, czkPrice);
    }
    if (coin.symbol != null && coin.symbol !== "") {
      const symKey = String(coin.symbol).toLowerCase();
      if (!bySymbol.has(symKey)) bySymbol.set(symKey, czkPrice);
    }
  }

  return { byId, bySymbol };
}

/* Sjednoceny vypocet cisteho jmeni: hotovost + neuhrazene faktury + krypto portfolio v CZK. */
export function computeUnifiedNetWorth({
  cashBalance = 0,
  invoices = [],
  payments = [],
  portfolioHoldings = [],
  marketCoins = [],
  usdToCzk = null,
} = {}) {
  const cashNum = Number(cashBalance);
  const cash = Number.isFinite(cashNum) ? cashNum : 0;

  let openReceivables = 0;
  let unpaidInvoiceCount = 0;
  for (const inv of seznam(invoices)) {
    if (!inv || inv.smazano) continue;
    if (jeZaplacenaFaktura(inv)) continue;
    unpaidInvoiceCount += 1;
    const converted = outstandingInvoiceInCzk(inv, payments);
    if (converted !== null && Number.isFinite(converted) && converted > 0) {
      openReceivables += converted;
    }
  }

  const { byId, bySymbol } = buildCzkPriceMaps(marketCoins, usdToCzk);
  let cryptoValueCzk = 0;
  let holdingsCount = 0;
  let pricedHoldingsCount = 0;
  let unpricedHoldingsCount = 0;

  for (const holding of seznam(portfolioHoldings)) {
    if (!holding || typeof holding !== "object") continue;
    const amount = Number(holding.amount);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    holdingsCount += 1;

    let priceCzk = null;
    if (holding.coinId != null && holding.coinId !== "") {
      const found = byId.get(String(holding.coinId).toLowerCase());
      if (found !== undefined) priceCzk = found;
    }
    if (priceCzk === null && holding.symbol != null && holding.symbol !== "") {
      const found = bySymbol.get(String(holding.symbol).toLowerCase());
      if (found !== undefined) priceCzk = found;
    }

    if (priceCzk !== null) {
      cryptoValueCzk += amount * priceCzk;
      pricedHoldingsCount += 1;
    } else {
      unpricedHoldingsCount += 1;
    }
  }

  const totalNetWorth = cash + openReceivables + cryptoValueCzk;

  const posCash = Math.max(0, cash);
  const posRec = Math.max(0, openReceivables);
  const posCrypto = Math.max(0, cryptoValueCzk);
  const positiveTotal = posCash + posRec + posCrypto;

  const pctOf = (v) => (positiveTotal > 0 ? (v / positiveTotal) * 100 : 0);

  const segments = [
    {
      key: "cash",
      label: "Cash",
      amount: cash,
      pct: pctOf(posCash),
      color: "var(--accent)",
    },
    {
      key: "receivables",
      label: "Receivables",
      amount: openReceivables,
      pct: pctOf(posRec),
      color: "var(--accent-2)",
    },
    {
      key: "crypto",
      label: "Crypto",
      amount: cryptoValueCzk,
      pct: pctOf(posCrypto),
      color: "var(--accent-violet)",
    },
  ];

  return {
    cash,
    openReceivables,
    cryptoValueCzk,
    totalNetWorth,
    segments,
    unpaidInvoiceCount,
    holdingsCount,
    pricedHoldingsCount,
    unpricedHoldingsCount,
  };
}

/* Cisty mesicni cashflow rozpad za poslednich N mesicu ze skutecnych plateb. */
export function computeMonthlyCashSeries(payments, months = 6, now = new Date()) {
  const rawCount = Number(months);
  const count =
    Number.isFinite(rawCount) && rawCount >= 1
      ? Math.min(36, Math.floor(rawCount))
      : 6;

  const ref = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
  const series = [];
  const byMonth = new Map();

  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(ref.getFullYear(), ref.getMonth() - i, 1);
    const month =
      String(d.getFullYear()) + "-" + String(d.getMonth() + 1).padStart(2, "0");
    const entry = {
      month,
      label: SHORT_MONTHS[d.getMonth()],
      inflow: 0,
      outflow: 0,
      net: 0,
      cumulative: 0,
    };
    series.push(entry);
    byMonth.set(month, entry);
  }

  for (const p of seznam(payments)) {
    if (!p || p.smazano) continue;
    const mKey = datum(p).slice(0, 7);
    if (!byMonth.has(mKey)) continue;
    const converted = amountCzk(p);
    if (converted === null) continue;
    const amt = Math.abs(converted);
    if (!Number.isFinite(amt) || amt === 0) continue;
    const bucket = byMonth.get(mKey);
    if (jeVydaj(p)) bucket.outflow += amt;
    else bucket.inflow += amt;
  }

  let running = 0;
  for (const bucket of series) {
    bucket.net = bucket.inflow - bucket.outflow;
    running += bucket.net;
    bucket.cumulative = running;
  }

  return series;
}
