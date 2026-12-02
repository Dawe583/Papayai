import test from "node:test";
import assert from "node:assert/strict";
import { buildCashForecast, weekContributors } from "./cashForecast.js";

test("buildCashForecast creates thirteen exclusive date windows and separate currency lanes", () => {
  const forecast = buildCashForecast({
    asOfDate: "2026-11-22",
    openingBalances: { CZK: 1000, EUR: null },
    invoices: [
      { id: "today", stav: "unpaid", castka: 50, splatnost: "2026-11-22" },
      { id: "day-90", stav: "unpaid", castka: 25, splatnost: "2027-02-20" },
      { id: "day-91", stav: "unpaid", castka: 80, splatnost: "2027-02-21" },
    ],
    subscriptions: [
      { id: "eur-sub", nazev: "Hosting", castka: 10, dalsi: "2026-11-22", data: { cyklus: "monthly", mena: "EUR" } },
    ],
    estimates: [
      { id: "usd-estimate", label: "Project cost", date: "2026-11-23", amount: 5, direction: "expense", currency: "USD" },
    ],
  });

  assert.equal(forecast.weeks.length, 13);
  assert.deepEqual(
    forecast.weeks.map(({ start, end }) => [start, end]),
    Array.from({ length: 13 }, (_, index) => {
      const start = new Date(Date.UTC(2026, 10, 22 + index * 7)).toISOString().slice(0, 10);
      const end = new Date(Date.UTC(2026, 10, 29 + index * 7)).toISOString().slice(0, 10);
      return [start, end];
    })
  );
  assert.equal(forecast.openingBalances.CZK.amount, 1000);
  assert.equal(forecast.openingBalances.CZK.classification, "actual");
  assert.equal(forecast.weeks[0].totals.CZK.scheduled, 50);
  assert.equal(forecast.weeks[0].totals.CZK.balance, 1050);
  assert.equal(forecast.weeks[12].items.some((item) => item.id === "day-90"), true);
  assert.equal(forecast.weeks.flatMap((week) => week.items).some((item) => item.id === "day-91"), false);
  assert.equal(forecast.weeks.flatMap((week) => week.items).filter((item) => item.id === "eur-sub").length, 3);
  assert.equal(forecast.weeks[0].totals.EUR.balance, null);
  assert.equal(forecast.weeks[0].totals.USD.estimate, -5);
  assert.equal(forecast.weeks[0].totals.USD.balance, null);
  assert.equal(forecast.totals, undefined);
  assert.ok(forecast.warnings.some((warning) => warning.type === "missing-opening-balance" && warning.currency === "EUR"));
  assert.ok(forecast.warnings.some((warning) => warning.type === "missing-opening-balance" && warning.currency === "USD"));
});

test("buildCashForecast leaves overdue and undated sources out of the projection", () => {
  const forecast = buildCashForecast({
    asOfDate: "2026-11-22",
    invoices: [
      { id: "paid", stav: "paid", castka: 50, splatnost: "2026-11-24" },
      { id: "deleted", stav: "unpaid", castka: 50, splatnost: "2026-11-24", smazano: true },
      { id: "overdue", stav: "unpaid", castka: 50, splatnost: "2026-11-21" },
      { id: "undated", stav: "unpaid", castka: 50, splatnost: null },
    ],
    subscriptions: [
      { id: "no-date", nazev: "Unscheduled", castka: 10, dalsi: null, data: { cyklus: "monthly", mena: "CZK" } },
    ],
  });

  const items = forecast.weeks.flatMap((week) => week.items);
  assert.deepEqual(items, []);
  assert.ok(forecast.warnings.some((warning) => warning.type === "overdue-invoice" && warning.id === "overdue"));
  assert.ok(forecast.warnings.some((warning) => warning.type === "invoice-missing-due-date" && warning.id === "undated"));
  assert.ok(forecast.warnings.some((warning) => warning.type === "subscription-missing-date" && warning.id === "no-date"));
});

test("buildCashForecast rejects an invalid as-of date", () => {
  assert.throws(() => buildCashForecast({ asOfDate: "2026-02-30" }), /valid date/);
});

test("buildCashForecast follows Cash defaults for legacy signed records", () => {
  const forecast = buildCashForecast({
    asOfDate: "2026-11-22",
    openingBalances: { CZK: 50 },
    invoices: [{ id: "credit-signed", stav: "unpaid", castka: -60, splatnost: "2026-11-22" }],
    subscriptions: [{ id: "legacy-monthly", castka: -10, dalsi: "2026-11-22" }],
  });
  assert.equal(forecast.weeks[0].totals.CZK.scheduled, 50);
  assert.equal(forecast.weeks[0].totals.CZK.balance, 100);
  assert.equal(forecast.weeks[0].items.find((item) => item.id === "credit-signed").amount, 60);
  assert.equal(forecast.weeks[0].items.find((item) => item.id === "legacy-monthly").amount, -10);
});

test("buildCashForecast honors Cash date aliases and warns on unusable inputs", () => {
  const forecast = buildCashForecast({
    asOfDate: "2026-11-22",
    openingBalances: { CZK: "not-a-number" },
    payments: [{ id: "cash-date", date: "2026-11-22T14:20:00Z", castka: 10 }],
    invoices: [{ id: "due-alias", status: "unpaid", castka: 10, dueDate: "2026-11-23T14:20:00Z" }],
    estimates: [
      { id: "late-estimate", label: "Later", date: "2027-02-21", amount: 10, direction: "income", currency: "CZK" },
    ],
  });
  assert.equal(forecast.weeks[0].totals.CZK.scheduled, 10);
  assert.equal(forecast.weeks[0].totals.CZK.balance, null);
  assert.ok(forecast.warnings.some((warning) => warning.type === "invalid-opening-balance" && warning.currency === "CZK"));
  assert.ok(forecast.warnings.some((warning) => warning.type === "payment-after-opening-balance" && warning.id === "cash-date"));
  assert.ok(forecast.warnings.some((warning) => warning.type === "estimate-outside-horizon" && warning.id === "late-estimate"));
});

test("buildCashForecast matches Cash unpaid-status rules and keeps currency totals to cents", () => {
  const forecast = buildCashForecast({
    asOfDate: "2026-11-22",
    openingBalances: { CZK: 0 },
    invoices: [
      { id: "status-unpaid", status: "unpaid", castka: 10.25, splatnost: "2026-11-22" },
      { id: "fallback-unpaid", castka: 0.1, splatnost: "2026-11-22" },
      { id: "status-paid", status: "paid", castka: 1000, splatnost: "2026-11-22" },
    ],
    estimates: [
      { id: "estimate-a", date: "2026-11-22", amount: 0.1, direction: "income", currency: "CZK" },
      { id: "estimate-b", date: "2026-11-22", amount: 0.2, direction: "income", currency: "CZK" },
    ],
  });

  assert.equal(forecast.weeks[0].totals.CZK.scheduled, 10.35);
  assert.equal(forecast.weeks[0].totals.CZK.estimate, 0.3);
  assert.equal(forecast.weeks[0].totals.CZK.balance, 10.65);
  assert.equal(forecast.weeks.flatMap((week) => week.items).some((item) => item.id === "status-paid"), false);
});

test("buildCashForecast preserves explicit zero and accepts negative opening balances", () => {
  const zero = buildCashForecast({
    asOfDate: "2026-11-22",
    openingBalances: { CZK: 0 },
    estimates: [
      { id: "income", label: "One-off income", date: "2026-11-22", amount: 0.1, direction: "income", currency: "CZK" },
      { id: "expense", label: "One-off cost", date: "2026-11-22", amount: 0.2, direction: "expense", currency: "CZK" },
    ],
  });
  assert.equal(zero.openingBalances.CZK.amount, 0);
  assert.equal(zero.weeks[0].totals.CZK.balance, -0.1);
  assert.equal(zero.warnings.some((warning) => warning.type === "missing-opening-balance"), false);

  const negative = buildCashForecast({ asOfDate: "2026-11-22", openingBalances: { CZK: -25 } });
  assert.equal(negative.weeks[0].totals.CZK.balance, -25);
});

test("buildCashForecast excludes dated payments already covered by opening cash and deleted sources", () => {
  const forecast = buildCashForecast({
    asOfDate: "2026-11-22",
    openingBalances: { CZK: 1000 },
    payments: [
      { id: "historical", zaplaceno: "2026-11-21", castka: 50 },
      { id: "same-day", zaplaceno: "2026-11-22", castka: -15 },
      { id: "malformed", zaplaceno: "not-a-date", castka: 20 },
    ],
    invoices: [
      { id: "deleted-invoice", stav: "unpaid", castka: 10, splatnost: "2026-11-24", smazano: true },
    ],
    subscriptions: [
      { id: "yearly", nazev: "Annual service", castka: 120, dalsi: "2026-12-22", data: { cyklus: "yearly", mena: "USD" } },
      { id: "deleted-subscription", nazev: "Cancelled", castka: 25, dalsi: "2026-11-24", data: { cyklus: "monthly", mena: "CZK" }, smazano: true },
    ],
  });
  const items = forecast.weeks.flatMap((week) => week.items);
  assert.equal(items.some((item) => item.id === "same-day" || item.id === "malformed"), false);
  assert.equal(items.some((item) => item.id === "deleted-invoice" || item.id === "deleted-subscription"), false);
  assert.equal(items.filter((item) => item.id === "yearly").length, 1);
  assert.equal(items.find((item) => item.id === "yearly").classification, "scheduled");
  assert.equal(items.find((item) => item.id === "yearly").amount, -120);
  assert.ok(forecast.warnings.some((warning) => warning.type === "payment-after-opening-balance" && warning.id === "same-day"));
  assert.ok(forecast.warnings.some((warning) => warning.type === "payment-invalid-date" && warning.id === "malformed"));
  assert.equal(forecast.weeks[4].totals.USD.balance, null);
});

test("weekContributors groups items per week with source routing metadata", () => {
  const forecast = buildCashForecast({
    asOfDate: "2026-11-22",
    openingBalances: { CZK: 1000 },
    invoices: [
      { id: "inv-1", cislo: "INV-01", stav: "unpaid", castka: 100, splatnost: "2026-11-23" },
    ],
    subscriptions: [
      { id: "sub-1", nazev: "Hosting", castka: 20, dalsi: "2026-11-24", data: { cyklus: "monthly", mena: "CZK" } },
    ],
    estimates: [
      { id: "est-1", label: "Cost", date: "2026-11-25", amount: 50, direction: "expense", currency: "CZK" },
    ],
  });

  const contributors = weekContributors(forecast, 0, "CZK");
  assert.equal(contributors.length, 3);
  const invoice = contributors.find((c) => c.source === "invoice");
  const subscription = contributors.find((c) => c.source === "subscription");
  const estimate = contributors.find((c) => c.source === "assumption");
  assert.equal(invoice.sourceKind, "invoice");
  assert.equal(invoice.id, "inv-1");
  assert.equal(invoice.label, "INV-01");
  assert.equal(invoice.amount, 100);
  assert.equal(subscription.sourceKind, "subscription");
  assert.equal(subscription.amount, -20);
  assert.equal(estimate.sourceKind, "estimate");
  assert.equal(estimate.amount, -50);
  assert.deepEqual(
    contributors.map((c) => c.date),
    [...contributors.map((c) => c.date)].sort()
  );
});

test("weekContributors filters by currency and handles empty weeks", () => {
  const forecast = buildCashForecast({
    asOfDate: "2026-11-22",
    invoices: [
      { id: "inv-eur", cislo: "INV-EUR", stav: "unpaid", castka: 100, splatnost: "2026-11-23", mena: "EUR" },
    ],
  });
  assert.deepEqual(weekContributors(forecast, 0, "CZK"), []);
  assert.equal(weekContributors(forecast, 0, "EUR").length, 1);
  assert.deepEqual(weekContributors(forecast, -1, "EUR"), []);
  assert.deepEqual(weekContributors(forecast, 99, "EUR"), []);
  assert.deepEqual(weekContributors(null, 0, "EUR"), []);
});

test("buildCashForecast: castecne zaplacena faktura se planuje jen za zbytek (issue #57)", () => {
  const result = buildCashForecast({
    asOfDate: "2026-06-01",
    openingBalances: { CZK: 0 },
    invoices: [{
      id: "inv-1", cislo: "F-1", castka: 10000, smazano: false,
      stav: "unpaid", splatnost: "2026-06-10",
      mena: "CZK",
    }],
    payments: [{
      id: "p-1", castka: 4000, smazano: false, zaplaceno: "2026-05-20",
      data: { mena: "CZK", faktura: "inv-1" },
    }],
  });
  const allItems = result.weeks.flatMap((w) => w.items);
  const invoiceItems = allItems.filter((i) => i.source === "invoice");
  assert.equal(invoiceItems.length, 1);
  assert.equal(invoiceItems[0].amount, 6000, "planuje se zbytek 10000-4000, ne gross");
});

test("buildCashForecast: plne zaplacena faktura pres platby bez stav=paid se neplanuje vubec", () => {
  const result = buildCashForecast({
    asOfDate: "2026-06-01",
    openingBalances: { CZK: 0 },
    invoices: [{
      id: "inv-1", cislo: "F-1", castka: 10000, smazano: false,
      stav: "unpaid", splatnost: "2026-06-10",
      mena: "CZK",
    }],
    payments: [{
      id: "p-1", castka: 10000, smazano: false, zaplaceno: "2026-05-20",
      data: { mena: "CZK", faktura: "inv-1" },
    }],
  });
  const invoiceItems = result.weeks.flatMap((w) => w.items).filter((i) => i.source === "invoice");
  assert.equal(invoiceItems.length, 0, "zbytek 0 = nic se neplanuje");
});

test("buildCashForecast: mesicni predplatne ze 31. nedriftuje po unoru na 28.", () => {
  const res = buildCashForecast({ asOfDate: "2026-01-15", openingBalances: { CZK: 0 }, payments: [], invoices: [], estimates: [], subscriptions: [
    { id: "s-31", nazev: "Rent", castka: 1000, dalsi: "2026-01-31", data: { cyklus: "monthly", mena: "CZK" }, smazano: false },
  ] });
  const dates = [];
  for (const week of res.weeks || []) {
    for (const item of week.items || []) {
      if (item.source === "subscription") dates.push(item.date);
    }
  }
  assert.ok(dates.includes("2026-01-31"), "leden 31.");
  assert.ok(dates.includes("2026-02-28"), "unor clamp na 28.");
  assert.ok(dates.includes("2026-03-31"), "brezen zpet na 31. - bez driftu");
});

test("buildCashForecast projects monthly retainer contracts as scheduled income in week buckets", () => {
  const forecast = buildCashForecast({
    asOfDate: "2026-11-22",
    openingBalances: { CZK: 0 },
    contracts: [
      { id: "retainer-1", nazev: "Acme retainer", castka: 20000, cyklus: "monthly", zacatek: "2026-11-25", stav: "active", data: { mena: "CZK" } },
    ],
  });

  const items = forecast.weeks.flatMap((week) => week.items).filter((item) => item.source === "contract");
  /* Od 25.11.2026 za 13 tydnu (do 21.2.2027): 25.11, 25.12, 25.1, 25.2? ne - konec horizontu 2027-02-21, tedy 3 vyskyt. */
  assert.equal(items.length, 3);
  assert.ok(items.every((item) => item.amount === 20000 && item.classification === "scheduled" && item.currency === "CZK"));
  assert.equal(items[0].date, "2026-11-25");
  assert.equal(items[0].label, "Acme retainer");
  assert.equal(items[0].id, "retainer-1");
  /* Prvni vyskyt je v tydnu 0, druhy v tydnu 4 (2026-12-20..2026-12-27). */
  assert.equal(forecast.weeks[0].items.some((item) => item.id === "retainer-1"), true);
  assert.equal(forecast.weeks[4].items.some((item) => item.id === "retainer-1" && item.date === "2026-12-25"), true);
  assert.equal(forecast.weeks[0].totals.CZK.scheduled, 20000);
});

test("buildCashForecast projects yearly contracts only once within the horizon", () => {
  const forecast = buildCashForecast({
    asOfDate: "2026-11-22",
    contracts: [
      { id: "yearly-1", nazev: "Annual support", klient: "Beta s.r.o.", castka: 120000, cyklus: "yearly", zacatek: "2027-01-10", stav: "active" },
    ],
  });

  const items = forecast.weeks.flatMap((week) => week.items).filter((item) => item.source === "contract");
  assert.equal(items.length, 1);
  assert.equal(items[0].date, "2027-01-10");
  assert.equal(items[0].amount, 120000);
});

test("buildCashForecast ignores inactive, deleted, one-off and incomplete contracts", () => {
  const forecast = buildCashForecast({
    asOfDate: "2026-11-22",
    contracts: [
      { id: "ended", nazev: "Ended", castka: 1000, cyklus: "monthly", zacatek: "2026-11-25", stav: "ended" },
      { id: "pending", nazev: "Pending", castka: 1000, cyklus: "monthly", zacatek: "2026-11-25", stav: "pending" },
      { id: "deleted", nazev: "Deleted", castka: 1000, cyklus: "monthly", zacatek: "2026-11-25", stav: "active", smazano: true },
      { id: "oneoff", nazev: "One off", castka: 1000, cyklus: "one-off", zacatek: "2026-11-25", stav: "active" },
      { id: "no-amount", nazev: "Free", castka: 0, cyklus: "monthly", zacatek: "2026-11-25", stav: "active" },
      { id: "no-date", nazev: "Unscheduled", castka: 1000, cyklus: "monthly", zacatek: null, stav: "active" },
      { id: "past-end", nazev: "Terminated early", castka: 1000, cyklus: "monthly", zacatek: "2026-11-25", konec: "2026-11-26", stav: "active" },
    ],
  });

  const items = forecast.weeks.flatMap((week) => week.items).filter((item) => item.source === "contract");
  /* past-end: 25.11 je pred koncem 26.11, takze jedna perioda projde; dalsi uz ne. */
  assert.deepEqual(items.map((item) => item.id), ["past-end"]);
});

test("buildCashForecast without contracts keeps output identical to before", () => {
  const input = {
    asOfDate: "2026-11-22",
    openingBalances: { CZK: 1000 },
    invoices: [{ id: "inv", stav: "unpaid", castka: 50, splatnost: "2026-11-24" }],
    subscriptions: [{ id: "sub", nazev: "Hosting", castka: 10, dalsi: "2026-11-25", data: { cyklus: "monthly", mena: "CZK" } }],
    estimates: [{ id: "est", label: "X", date: "2026-11-23", amount: 5, direction: "income", currency: "CZK" }],
  };
  const without = buildCashForecast(input);
  const withEmpty = buildCashForecast({ ...input, contracts: [] });
  assert.deepEqual(withEmpty, without);
  assert.ok(without.weeks.flatMap((week) => week.items).every((item) => item.source !== "contract"));
});
