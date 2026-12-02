/* Cash flow what-if scenario planner. Ciste funkce nad vstupy buildCashForecast:
   applyScenario transformuje zdrojova data (deep copy, vstupy se nemutuji),
   compareScenarios spousti forecast pro baseline i scenare a pocita dopady.
   Pozor: src/data/scenarios.js je runway simulator (D103) - jiny modul, jiny ucel. */

import { buildCashForecast } from "./cashForecast.js";

const MS_PER_DAY = 86400000;
const FORECAST_WEEKS = 13;

function seznam(arr) {
  return Array.isArray(arr) ? arr : [];
}

function deepCopy(value) {
  if (Array.isArray(value)) return value.map(deepCopy);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, val]) => [key, deepCopy(val)]));
  }
  return value;
}

function datumPlatby(row) {
  const raw = row && (row.zaplaceno || row.date || row.datum || row.paidAt);
  if (!raw) return "";
  return String(raw).slice(0, 10);
}

function posunDatum(dateStr, days) {
  const date = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Date(date.getTime() + days * MS_PER_DAY).toISOString().slice(0, 10);
}

function jeVydaj(row) {
  const typ = String((row && (row.typ || row.type || row.direction)) || "").toLowerCase();
  if (typ === "expense" || typ === "vydaj") return true;
  if (typ === "income" || typ === "prijem") return false;
  return Number(row && row.castka) < 0;
}

/* Klient muze byt v zaznamu jako id nebo jako jmeno - matching kryje oboje. */
function matchKlient(row, clientId) {
  if (!row || clientId === undefined || clientId === null) return false;
  const needle = String(clientId);
  const raw = row.klient ?? (row.data && row.data.klient);
  if (raw !== undefined && raw !== null && String(raw) === needle) return true;
  return false;
}

function applyLoseClient(state, clientId, clients) {
  /* Klient identifikovany id; pro jmeno-only zaznamy se zkusi i jmeno klienta. */
  const client = seznam(clients).find((c) => c && String(c.id) === String(clientId));
  const name = client ? String(client.jmeno || client.name || "").trim().toLowerCase() : "";
  const isClient = (row) => {
    if (matchKlient(row, clientId)) return true;
    if (!name) return false;
    const raw = row && (row.klient ?? (row.data && row.data.klient));
    return typeof raw === "string" && raw.trim().toLowerCase() === name;
  };

  const zaplaceno = (inv) => {
    const status = String(inv.status || inv.stav || "").trim().toLowerCase();
    return ["paid", "zaplaceno"].includes(status) || Boolean(inv.zaplaceno);
  };
  /* Nezaplacene faktury klienta se smazou z projekce, zaplacene zustavaji v historii. */
  state.invoices = state.invoices.filter((inv) => !(inv && isClient(inv) && !zaplaceno(inv)));
  /* Recurring income payments klienta: nezaplacene/budouci income platby vypadnou. */
  state.payments = state.payments.filter((payment) => {
    if (!payment || !isClient(payment)) return true;
    if (jeVydaj(payment)) return true;
    return Boolean(datumPlatby(payment));
  });
  state.contracts = seznam(state.contracts).filter((contract) => !isClient(contract));
  return state;
}

function applyDelayPayment(state, invoiceId, delayDays) {
  const days = Number(delayDays) || 0;
  state.invoices = state.invoices.map((inv) => {
    if (!inv || String(inv.id) !== String(invoiceId)) return inv;
    const copy = deepCopy(inv);
    const due = String(copy.splatnost || copy.dueDate || copy.due || "").slice(0, 10);
    if (!due) return copy;
    const shifted = posunDatum(due, days);
    if (copy.splatnost) copy.splatnost = shifted;
    else if (copy.dueDate) copy.dueDate = shifted;
    else copy.due = shifted;
    return copy;
  });
  return state;
}

function applyExpenseIncrease(state, percent) {
  const factor = 1 + (Number(percent) || 0) / 100;
  /* Expense polozky projekce = expense estimates + subscriptions (recurring naklady). */
  state.estimates = seznam(state.estimates).map((estimate) => {
    if (!estimate || estimate.direction !== "expense") return estimate;
    const copy = deepCopy(estimate);
    const amount = Number(copy.amount);
    if (Number.isFinite(amount)) copy.amount = Math.round(amount * factor * 100) / 100;
    return copy;
  });
  state.subscriptions = seznam(state.subscriptions).map((sub) => {
    if (!sub) return sub;
    const copy = deepCopy(sub);
    const amount = Number(copy.castka ?? copy.amount);
    if (Number.isFinite(amount) && amount !== 0) copy.castka = Math.round(amount * factor * 100) / 100;
    return copy;
  });
  return state;
}

/* Pure transformace vstupu pro buildCashForecast. Vraci NOVE objekty,
   vstupni pole/objekty se nikdy nemutuji. contracts/estimates/subscriptions
   jsou volitelne - compareScenarios je predava pres options. */
export function applyScenario(payments, invoices, scenario, extras = {}) {
  const state = {
    payments: deepCopy(seznam(payments)),
    invoices: deepCopy(seznam(invoices)),
    subscriptions: deepCopy(seznam(extras.subscriptions)),
    estimates: deepCopy(seznam(extras.estimates)),
    contracts: deepCopy(seznam(extras.contracts)),
  };
  if (!scenario || typeof scenario !== "object") return state;
  if (scenario.type === "lose-client") {
    applyLoseClient(state, scenario.clientId, extras.clients);
  } else if (scenario.type === "delay-payment") {
    applyDelayPayment(state, scenario.invoiceId, scenario.delayDays);
  } else if (scenario.type === "expense-increase") {
    applyExpenseIncrease(state, scenario.percent);
  }
  return state;
}

function currencyMetrics(forecast, currency) {
  /* Agregace tydnu pro jednu menu: end/min balance, tyden minima a runway
     (index prvniho zaporneho tydne; FORECAST_WEEKS = nikdy nezaporny). */
  let endBalance = null;
  let minBalance = null;
  let minBalanceWeek = null;
  let negativeWeek = FORECAST_WEEKS;
  let seen = false;
  forecast.weeks.forEach((week, index) => {
    const totals = week.totals[currency];
    if (!totals || totals.balance === null || totals.balance === undefined) return;
    seen = true;
    endBalance = totals.balance;
    if (minBalance === null || totals.balance < minBalance) {
      minBalance = totals.balance;
      minBalanceWeek = index;
    }
    if (totals.balance < 0 && negativeWeek === FORECAST_WEEKS) negativeWeek = index;
  });
  return seen
    ? { currency, endBalance, minBalance, minBalanceWeek, negativeWeek }
    : { currency, endBalance: null, minBalance: null, minBalanceWeek: null, negativeWeek: FORECAST_WEEKS };
}

function round2(value) {
  return value === null ? null : Math.round(value * 100) / 100;
}

function diffRunway(baseWeeks, scenWeeks) {
  /* Zaporne = runway se zkratil, kladne = prodlouzil. FORECAST_WEEKS znamena
     "behem horizontu nikdy zaporne", takze prechod na nej vraci kladny posun. */
  return scenWeeks - baseWeeks;
}

/* Spusti buildCashForecast pro baseline vstupy a pro kazdy scenar transformovane
   vstupy, porovna vysledky. baseline = vysledek buildCashForecast na nezmenenych
   datech (predpocitany volajicim). options: asOfDate, openingBalances, subscriptions,
   estimates, contracts, clients, currency. */
export function compareScenarios(payments, invoices, baseline, scenarios, options = {}) {
  if (!baseline || !Array.isArray(baseline.weeks)) {
    throw new Error("baseline must be a buildCashForecast result.");
  }
  const extras = {
    subscriptions: options.subscriptions,
    estimates: options.estimates,
    contracts: options.contracts,
    clients: options.clients,
  };
  const preferred = options.currency;
  const currency = preferred && baseline.currencies.includes(preferred)
    ? preferred
    : baseline.currencies.includes("CZK")
      ? "CZK"
      : baseline.currencies[0] || null;
  const baseMetrics = currency ? currencyMetrics(baseline, currency) : null;

  return seznam(scenarios).map((scenario) => {
    const transformed = applyScenario(payments, invoices, scenario, extras);
    const forecast = buildCashForecast({
      asOfDate: options.asOfDate,
      openingBalances: options.openingBalances || {},
      payments: transformed.payments,
      invoices: transformed.invoices,
      subscriptions: transformed.subscriptions,
      estimates: transformed.estimates,
      contracts: transformed.contracts,
    });
    const metrics = currency ? currencyMetrics(forecast, currency) : null;
    const delta = metrics && baseMetrics && metrics.endBalance !== null && baseMetrics.endBalance !== null
      ? round2(metrics.endBalance - baseMetrics.endBalance)
      : null;
    return {
      scenario,
      currency,
      endBalance: metrics ? round2(metrics.endBalance) : null,
      minBalance: metrics ? round2(metrics.minBalance) : null,
      minBalanceWeek: metrics ? metrics.minBalanceWeek : null,
      deltaVsBaseline: delta,
      runwayImpact: metrics && baseMetrics ? diffRunway(baseMetrics.negativeWeek, metrics.negativeWeek) : 0,
    };
  });
}

function invoiceAmountInCzk(invoice) {
  /* Pro preset ranking staci nominalni castka - presne FX prepocty tu nejsou vhledne,
     vetsina faktur je CZK a jde jen o vyber "nejvetsi" faktury. */
  return Math.abs(Number(invoice && invoice.castka) || 0);
}

/* Automaticke navrhy scenaru pro UI: nejvetsi revenue klient, nejvetsi nezaplacena
   faktura +30 dni, univerzalni expenses +20 %. */
export function scenarioPresets(invoices, clients) {
  const rows = seznam(invoices).filter((inv) => inv && !inv.smazano);
  const liveClients = seznam(clients).filter((c) => c && !c.smazano);
  const presets = [];

  const revenueByClient = new Map();
  for (const inv of rows) {
    const key = inv.klient ?? (inv.data && inv.data.klient);
    if (key === undefined || key === null || key === "") continue;
    const id = String(key);
    revenueByClient.set(id, (revenueByClient.get(id) || 0) + invoiceAmountInCzk(inv));
  }
  let topId = null;
  let topRevenue = 0;
  for (const [id, total] of revenueByClient) {
    if (total > topRevenue) {
      topRevenue = total;
      topId = id;
    }
  }
  if (topId !== null) {
    const client = liveClients.find((c) => String(c.id) === topId);
    const name = client
      ? String(client.jmeno || client.name || topId)
      : String(topId);
    presets.push({
      key: "lose-top-client",
      label: `Lose top client (${name})`,
      scenario: { type: "lose-client", clientId: client ? client.id : topId },
    });
  }

  const zaplaceno = (inv) => {
    const status = String(inv.status || inv.stav || "").trim().toLowerCase();
    return ["paid", "zaplaceno"].includes(status) || Boolean(inv.zaplaceno);
  };
  let biggest = null;
  for (const inv of rows) {
    if (zaplaceno(inv)) continue;
    if (!inv.splatnost && !inv.dueDate && !inv.due) continue;
    if (!biggest || invoiceAmountInCzk(inv) > invoiceAmountInCzk(biggest)) biggest = inv;
  }
  if (biggest) {
    const label = biggest.cislo || biggest.popis || `invoice ${biggest.id}`;
    presets.push({
      key: "delay-biggest-invoice",
      label: `Biggest invoice ${label} +30 days`,
      scenario: { type: "delay-payment", invoiceId: biggest.id, delayDays: 30 },
    });
  }

  presets.push({
    key: "expenses-plus-20",
    label: "Expenses +20 %",
    scenario: { type: "expense-increase", percent: 20 },
  });
  return presets;
}
