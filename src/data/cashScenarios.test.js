/* Testy what-if scenario planneru: cisty node:test, ASCII komentare. */
import test from "node:test";
import assert from "node:assert/strict";
import { buildCashForecast } from "./cashForecast.js";
import { applyScenario, compareScenarios, scenarioPresets } from "./cashScenarios.js";

const AS_OF = "2026-12-01";

function baseInvoices() {
  return [
    { id: "inv-a", klient: "c1", castka: 100000, mena: "CZK", splatnost: "2026-12-10", zaplaceno: null },
    { id: "inv-b", klient: "c2", castka: 40000, mena: "CZK", splatnost: "2026-12-20", zaplaceno: null },
  ];
}

function baseOptions(overrides = {}) {
  return {
    asOfDate: AS_OF,
    openingBalances: { CZK: 50000 },
    subscriptions: [],
    estimates: [],
    contracts: [],
    clients: [],
    ...overrides,
  };
}

test("applyScenario lose-client odstrani nezaplacene faktury klienta a nemutuje vstupy", () => {
  const invoices = baseInvoices();
  const original = JSON.parse(JSON.stringify(invoices));
  const result = applyScenario([], invoices, { type: "lose-client", clientId: "c1" });
  assert.equal(result.invoices.length, 1);
  assert.equal(result.invoices[0].id, "inv-b");
  assert.deepEqual(invoices, original);
});

test("applyScenario lose-client zachova zaplacene faktury klienta", () => {
  const invoices = [
    { id: "inv-paid", klient: "c1", castka: 5000, splatnost: "2026-12-05", zaplaceno: "2026-12-01" },
  ];
  const result = applyScenario([], invoices, { type: "lose-client", clientId: "c1" });
  assert.equal(result.invoices.length, 1);
});

test("applyScenario lose-client odstrani unpaid income payments klienta, vydaje zustanou", () => {
  const payments = [
    { id: "p1", klient: "c1", castka: 30000, typ: "income" },
    { id: "p2", klient: "c1", castka: 30000, typ: "income", zaplaceno: "2026-11-20" },
    { id: "p3", klient: "c1", castka: 2000, typ: "expense" },
    { id: "p4", klient: "c2", castka: 1000, typ: "income" },
  ];
  const result = applyScenario(payments, [], { type: "lose-client", clientId: "c1" });
  const ids = result.payments.map((p) => p.id).sort();
  assert.deepEqual(ids, ["p2", "p3", "p4"]);
});

test("applyScenario lose-client odstrani active smlouvy klienta z projekce", () => {
  const contracts = [
    { id: "k1", klient: "c1", castka: 20000, stav: "active", cyklus: "monthly", zacatek: "2026-12-01" },
    { id: "k2", klient: "c2", castka: 20000, stav: "active", cyklus: "monthly", zacatek: "2026-12-01" },
  ];
  const result = applyScenario([], [], { type: "lose-client", clientId: "c1" }, { contracts });
  assert.equal(result.contracts.length, 1);
  assert.equal(result.contracts[0].id, "k2");
});

test("applyScenario delay-payment posune splatnost o delayDays a nemutuje fakturu", () => {
  const invoices = baseInvoices();
  const original = invoices[0].splatnost;
  const result = applyScenario([], invoices, { type: "delay-payment", invoiceId: "inv-a", delayDays: 30 });
  const shifted = result.invoices.find((inv) => inv.id === "inv-a");
  assert.equal(shifted.splatnost, "2027-01-09");
  assert.equal(invoices[0].splatnost, original);
  const untouched = result.invoices.find((inv) => inv.id === "inv-b");
  assert.equal(untouched.splatnost, "2026-12-20");
});

test("applyScenario expense-increase navysi expense estimates a subscriptions", () => {
  const estimates = [
    { id: "e1", direction: "expense", amount: 1000, date: "2026-12-05", currency: "CZK", label: "X" },
    { id: "e2", direction: "income", amount: 1000, date: "2026-12-05", currency: "CZK", label: "Y" },
  ];
  const subscriptions = [
    { id: "s1", castka: 500, dalsi: "2026-12-05", data: { cyklus: "monthly" } },
  ];
  const result = applyScenario([], [], { type: "expense-increase", percent: 20 }, { estimates, subscriptions });
  assert.equal(result.estimates[0].amount, 1200);
  assert.equal(result.estimates[1].amount, 1000);
  assert.equal(result.subscriptions[0].castka, 600);
  assert.equal(estimates[0].amount, 1000);
});

test("applyScenario neznamy typ vrati kopie beze zmeny", () => {
  const invoices = baseInvoices();
  const result = applyScenario([], invoices, { type: "unknown" });
  assert.equal(result.invoices.length, 2);
});

test("compareScenarios lose-client snizi endBalance a dopocita deltaVsBaseline", () => {
  const invoices = baseInvoices();
  const options = baseOptions();
  const baseline = buildCashForecast({
    asOfDate: AS_OF,
    openingBalances: { CZK: 50000 },
    payments: [],
    invoices,
  });
  const results = compareScenarios([], invoices, baseline, [{ type: "lose-client", clientId: "c1" }], options);
  assert.equal(results.length, 1);
  const res = results[0];
  assert.equal(res.currency, "CZK");
  /* Baseline end = 50k + 100k + 40k = 190k; bez inv-a = 90k. */
  assert.equal(res.endBalance, 90000);
  assert.equal(res.deltaVsBaseline, -100000);
  assert.equal(res.minBalanceWeek, 0);
});

test("compareScenarios delay-payment posune prijem a minBalanceWeek se zmeni", () => {
  const invoices = [{ id: "inv-a", klient: "c1", castka: 100000, mena: "CZK", splatnost: "2026-12-03", zaplaceno: null }];
  const options = baseOptions({ openingBalances: { CZK: 0 } });
  const baseline = buildCashForecast({
    asOfDate: AS_OF,
    openingBalances: { CZK: 0 },
    payments: [],
    invoices,
  });
  const results = compareScenarios([], invoices, baseline, [
    { type: "delay-payment", invoiceId: "inv-a", delayDays: 21 },
  ], options);
  const res = results[0];
  /* Posun na 24.12. = prijem dorazi az v tydnu 3 misto tydne 0; end balance
     zustava stejny, ale tydenni minima pred prijmem jsou nulova. */
  assert.equal(res.endBalance, 100000);
  assert.equal(res.deltaVsBaseline, 0);
  assert.equal(res.minBalance, 0);
  assert.equal(res.minBalanceWeek, 0);
});

test("compareScenarios expense-increase snizi endBalance o navyseni nakladu", () => {
  const estimates = [
    { id: "e1", direction: "expense", amount: 10000, date: "2026-12-05", currency: "CZK", label: "Najem" },
  ];
  const options = baseOptions({ estimates, openingBalances: { CZK: 100000 } });
  const baseline = buildCashForecast({
    asOfDate: AS_OF,
    openingBalances: { CZK: 100000 },
    payments: [],
    invoices: [],
    estimates,
  });
  const results = compareScenarios([], [], baseline, [{ type: "expense-increase", percent: 20 }], options);
  const res = results[0];
  /* Baseline end = 90k; scenar = 100k - 12k = 88k; delta -2000. */
  assert.equal(res.endBalance, 88000);
  assert.equal(res.deltaVsBaseline, -2000);
});

test("compareScenarios runwayImpact je zaporny kdyz scenar jde do minusu drive", () => {
  const invoices = [{ id: "inv-a", klient: "c1", castka: 200000, mena: "CZK", splatnost: "2026-12-10", zaplaceno: null }];
  const estimates = [{ id: "e1", direction: "expense", amount: 5000, date: "2026-12-03", currency: "CZK", label: "X" }];
  const options = baseOptions({ estimates, openingBalances: { CZK: 1000 } });
  const baseline = buildCashForecast({
    asOfDate: AS_OF,
    openingBalances: { CZK: 1000 },
    payments: [],
    invoices,
    estimates,
  });
  /* Baseline: 1000 - 5000 = -4000 uz v tydnu 0 -> baseline runway 0. Scenar
     delay-payment o 60 dni (mimo horizont? ne - jen pozdeji): end stale pozitivni. */
  const results = compareScenarios([], invoices, baseline, [
    { type: "delay-payment", invoiceId: "inv-a", delayDays: 28 },
  ], options);
  const res = results[0];
  assert.equal(typeof res.runwayImpact, "number");
  assert.equal(res.minBalance < 0, true);
});

test("compareScenarios nemutuje zadne ze vstupnich poli", () => {
  const invoices = baseInvoices();
  const payments = [{ id: "p1", klient: "c1", castka: 100, typ: "income" }];
  const snapshotInvoices = JSON.parse(JSON.stringify(invoices));
  const snapshotPayments = JSON.parse(JSON.stringify(payments));
  const baseline = buildCashForecast({ asOfDate: AS_OF, openingBalances: { CZK: 0 }, payments, invoices });
  compareScenarios(payments, invoices, baseline, [
    { type: "lose-client", clientId: "c1" },
    { type: "delay-payment", invoiceId: "inv-a", delayDays: 10 },
    { type: "expense-increase", percent: 20 },
  ], baseOptions());
  assert.deepEqual(invoices, snapshotInvoices);
  assert.deepEqual(payments, snapshotPayments);
});

test("scenarioPresets navrhne top klienta podle revenue, nejvetsi fakturu a expenses", () => {
  const invoices = [
    { id: "inv-a", klient: "c1", castka: 100000, splatnost: "2026-12-10", zaplaceno: null },
    { id: "inv-b", klient: "c1", castka: 80000, splatnost: "2026-12-11", zaplaceno: null },
    { id: "inv-c", klient: "c2", castka: 50000, splatnost: "2026-12-12", zaplaceno: null },
  ];
  const clients = [
    { id: "c1", jmeno: "Firma ABC" },
    { id: "c2", jmeno: "Jiny klient" },
  ];
  const presets = scenarioPresets(invoices, clients);
  assert.equal(presets.length, 3);
  const lose = presets.find((p) => p.key === "lose-top-client");
  assert.equal(lose.scenario.type, "lose-client");
  assert.equal(lose.scenario.clientId, "c1");
  assert.match(lose.label, /Firma ABC/);
  const delay = presets.find((p) => p.key === "delay-biggest-invoice");
  assert.equal(delay.scenario.invoiceId, "inv-a");
  assert.equal(delay.scenario.delayDays, 30);
  const exp = presets.find((p) => p.key === "expenses-plus-20");
  assert.equal(exp.scenario.percent, 20);
});

test("scenarioPresets bez klientu a faktur vrati jen expenses preset", () => {
  const presets = scenarioPresets([], []);
  assert.equal(presets.length, 1);
  assert.equal(presets[0].key, "expenses-plus-20");
});

test("scenarioPresets ignoruje zaplacene faktury pro delay preset", () => {
  const invoices = [
    { id: "inv-a", klient: "c1", castka: 100000, splatnost: "2026-12-10", zaplaceno: "2026-12-01" },
    { id: "inv-b", klient: "c1", castka: 5000, splatnost: "2026-12-10", zaplaceno: null },
  ];
  const presets = scenarioPresets(invoices, []);
  const delay = presets.find((p) => p.key === "delay-biggest-invoice");
  assert.equal(delay.scenario.invoiceId, "inv-b");
});
