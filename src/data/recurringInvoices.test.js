/* D110 - testy recurring fakturace z retainer smluv.
   Spusteni: node --test src/data/recurringInvoices.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { contractDuePeriods, recurringInvoiceQueue, buildRecurringInvoice, processRecurringQueue, autoIssueDueInvoices } from "./recurringInvoices.js";

const CONTRACT = {
  id: "c1",
  nazev: "SEO retainer",
  klient: "kl-1",
  castka: 12000,
  cyklus: "monthly",
  zacatek: "2026-01-15",
  stav: "active",
  data: {},
};

test("contractDuePeriods: mesicni smlouva produkuje periody od zacatku", () => {
  const out = contractDuePeriods(CONTRACT, "2026-03-20");
  assert.deepEqual(out.map((p) => p.period), ["2026-01-15", "2026-02-15", "2026-03-15"]);
});

test("contractDuePeriods: budouci start nic negeneruje", () => {
  assert.deepEqual(contractDuePeriods(CONTRACT, "2026-01-10"), []);
});

test("contractDuePeriods: posledniFakturace preskakuje zpracovane periody", () => {
  const c = { ...CONTRACT, data: { posledniFakturace: "2026-02-15" } };
  const out = contractDuePeriods(c, "2026-03-20");
  assert.deepEqual(out.map((p) => p.period), ["2026-03-15"]);
});

test("contractDuePeriods: konec smlouvy usekne periody", () => {
  const c = { ...CONTRACT, konec: "2026-02-10" };
  const out = contractDuePeriods(c, "2026-03-20");
  assert.deepEqual(out.map((p) => p.period), ["2026-01-15"]);
});

test("contractDuePeriods: clamp dne pres konec mesice bez driftu", () => {
  const c = { ...CONTRACT, zacatek: "2026-01-31" };
  const out = contractDuePeriods(c, "2026-04-30");
  assert.deepEqual(out.map((p) => p.period), ["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]);
});

test("contractDuePeriods: yearly cyklus", () => {
  const c = { ...CONTRACT, cyklus: "yearly" };
  const out = contractDuePeriods(c, "2028-02-01");
  assert.deepEqual(out.map((p) => p.period), ["2026-01-15", "2027-01-15", "2028-01-15"]);
});

test("contractDuePeriods: neaktivni/one-off/bez castky nic negeneruji", () => {
  assert.deepEqual(contractDuePeriods({ ...CONTRACT, stav: "ended" }, "2026-03-20"), []);
  assert.deepEqual(contractDuePeriods({ ...CONTRACT, cyklus: "one-off" }, "2026-03-20"), []);
  assert.deepEqual(contractDuePeriods({ ...CONTRACT, castka: 0 }, "2026-03-20"), []);
  assert.deepEqual(contractDuePeriods({ ...CONTRACT, zacatek: null }, "2026-03-20"), []);
});

test("contractDuePeriods: cap na 12 zpetnych period", () => {
  const c = { ...CONTRACT, zacatek: "2024-01-15" };
  const out = contractDuePeriods(c, "2026-11-28");
  assert.equal(out.length, 12);
  assert.equal(out[0].period, "2025-12-15");
});

test("recurringInvoiceQueue: bucket overdue/due a razeni", () => {
  const queue = recurringInvoiceQueue([CONTRACT], "2026-01-15");
  assert.equal(queue.length, 1);
  assert.equal(queue[0].bucket, "due");
  const queue2 = recurringInvoiceQueue([CONTRACT], "2026-02-15");
  assert.equal(queue2.length, 2);
  assert.equal(queue2[0].period, "2026-01-15");
  assert.equal(queue2[0].bucket, "overdue");
  assert.equal(queue2[1].period, "2026-02-15");
  assert.equal(queue2[1].bucket, "due");
});

test("recurringInvoiceQueue: smazane smlouvy preskakuje", () => {
  assert.equal(recurringInvoiceQueue([{ ...CONTRACT, smazano: true }], "2026-03-01").length, 0);
});

test("buildRecurringInvoice: payload obsahuje vazbu a periodu", () => {
  const item = recurringInvoiceQueue([CONTRACT], "2026-01-15")[0];
  const inv = buildRecurringInvoice(item, { cislo: "2026/001", today: "2026-01-15" });
  assert.equal(inv.cislo, "2026/001");
  assert.equal(inv.castka, 12000);
  assert.equal(inv.klient, "kl-1");
  assert.equal(inv.stav, "unpaid");
  assert.equal(inv.splatnost, "2026-01-29", "splatnost +14 dnu");
  assert.equal(inv.data.recurringFromContract, "c1");
  assert.equal(inv.data.recurringPeriod, "2026-01-15");
  assert.match(inv.popis, /SEO retainer/);
});

test("buildRecurringInvoice: null pro neplatnou polozku", () => {
  assert.equal(buildRecurringInvoice(null), null);
  assert.equal(buildRecurringInvoice({}), null);
});
test("processRecurringQueue: due item generuje payload se spravnou castkou a splatnosti", () => {
  const queue = recurringInvoiceQueue([CONTRACT], "2026-02-15");
  const out = processRecurringQueue(queue, [CONTRACT], { today: "2026-02-15", startCislo: "2026/001" });
  assert.equal(out.length, 2);
  assert.equal(out[0].payload.castka, 12000);
  assert.equal(out[0].payload.cislo, "2026/001");
  assert.equal(out[0].payload.splatnost, "2026-03-01", "splatnost +14 dnu od vystaveni");
  assert.equal(out[0].payload.stav, "unpaid");
  assert.match(out[0].label, /SEO retainer/);
  /* Cislovani se v ramci davky inkrementuje - kazda faktura unikatni cislo. */
  assert.equal(out[1].payload.cislo, "2026/002");
});

test("processRecurringQueue: vazba na smlouvu pres data.contractId i contractId v polozce", () => {
  const queue = recurringInvoiceQueue([CONTRACT], "2026-01-15");
  const out = processRecurringQueue(queue, [CONTRACT], { today: "2026-01-15", startCislo: "2026/001" });
  assert.equal(out.length, 1);
  assert.equal(out[0].contractId, "c1");
  assert.equal(out[0].payload.data.contractId, "c1");
  assert.equal(out[0].payload.data.recurringFromContract, "c1");
  assert.equal(out[0].payload.klient, "kl-1");
});

test("processRecurringQueue: prazdna fronta vraci prazdny vystup", () => {
  assert.deepEqual(processRecurringQueue([], [CONTRACT], { today: "2026-01-15" }), []);
  assert.deepEqual(processRecurringQueue(null, null, { today: "2026-01-15" }), []);
});

test("autoIssueDueInvoices: smlouva s autoIssue generuje payload", () => {
  const c = { ...CONTRACT, data: { autoIssue: true } };
  const queue = recurringInvoiceQueue([c], "2026-01-15");
  const out = autoIssueDueInvoices(queue, [c], { today: "2026-01-15", startCislo: "2026/001" });
  assert.equal(out.payloads.length, 1);
  assert.equal(out.payloads[0].payload.cislo, "2026/001");
  assert.equal(out.payloads[0].contractId, "c1");
  assert.equal(out.skipped.length, 0);
});

test("autoIssueDueInvoices: smlouva bez autoIssue jde do skipped", () => {
  const queue = recurringInvoiceQueue([CONTRACT], "2026-01-15");
  const out = autoIssueDueInvoices(queue, [CONTRACT], { today: "2026-01-15", startCislo: "2026/001" });
  assert.equal(out.payloads.length, 0);
  assert.equal(out.skipped.length, 1);
  assert.equal(out.skipped[0].contractId, "c1");
});

test("autoIssueDueInvoices: mix dvou smluv spravne rozdeleny", () => {
  const auto = { ...CONTRACT, id: "c-auto", data: { autoIssue: true } };
  const manual = { ...CONTRACT, id: "c-manual" };
  const queue = recurringInvoiceQueue([auto, manual], "2026-01-15");
  const out = autoIssueDueInvoices(queue, [auto, manual], { today: "2026-01-15", startCislo: "2026/001" });
  assert.equal(out.payloads.length, 1);
  assert.equal(out.payloads[0].contractId, "c-auto");
  assert.equal(out.skipped.length, 1);
  assert.equal(out.skipped[0].contractId, "c-manual");
});
