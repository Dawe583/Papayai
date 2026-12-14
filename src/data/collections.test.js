/* M3 - testy inkasni fronty (buildCollectionsQueue).
   Overuje castecne platby, dobropisy, razeni overdue vs dueSoon,
   chybejici splatnost, CZK agregace a eskalace z CRM aktivit.
   Komentare cesky bez diakritiky, pouze ASCII znaky. */

import test from "node:test";
import assert from "node:assert/strict";
import { agingBucketKey, buildCollectionsQueue, groupQueueByClient } from "./collections.js";
import { buildDigestEmail } from "./reminders.js";

const TODAY = "2026-12-09";

test("buildCollectionsQueue: rozdeli overdue a dueSoon (0..7 dni), ignoruje pozdejsi a zaplacene", () => {
  const clients = [
    { id: "c1", jmeno: "Ateso s.r.o.", kontakt: "Petr <petr@ateso.cz>" },
    { id: "c2", jmeno: "Kavarna U Lisky", kontakt: "majitel@ulisky.cz" },
  ];
  const invoices = [
    {
      id: "inv-over-1",
      cislo: "2026/010",
      stav: "sent",
      mena: "CZK",
      castka: 15000,
      splatnost: "2026-11-27", // 12 dni po splatnosti
      klient: "c1",
      data: { popis: "Audit webu" },
    },
    {
      id: "inv-soon-today",
      cislo: "2026/011",
      stav: "unpaid",
      mena: "CZK",
      castka: 5000,
      splatnost: "2026-12-09", // splatna dnes (0 dni)
      klient: "c2",
    },
    {
      id: "inv-soon-3",
      cislo: "2026/012",
      stav: "sent",
      mena: "CZK",
      castka: 8000,
      splatnost: "2026-12-12", // za 3 dny
      klient: "c1",
    },
    {
      id: "inv-soon-7",
      cislo: "2026/013",
      stav: "sent",
      mena: "CZK",
      castka: 2000,
      splatnost: "2026-12-16", // presne 7 dni (vcetne)
      klient: "c2",
    },
    {
      id: "inv-later-8",
      cislo: "2026/014",
      stav: "sent",
      mena: "CZK",
      castka: 99000,
      splatnost: "2026-12-17", // 8 dni -> mimo 7denni okno
      klient: "c1",
    },
    {
      id: "inv-paid",
      cislo: "2026/001",
      stav: "paid",
      zaplaceno: "2026-11-10",
      mena: "CZK",
      castka: 30000,
      splatnost: "2026-11-01",
      klient: "c1",
    },
    {
      id: "inv-deleted",
      cislo: "2026/002",
      stav: "sent",
      smazano: true,
      mena: "CZK",
      castka: 12000,
      splatnost: "2026-11-01",
      klient: "c1",
    },
  ];

  const q = buildCollectionsQueue(invoices, [], clients, [], TODAY);
  assert.equal(q.overdueCount, 1);
  assert.equal(q.dueSoonCount, 3);
  assert.equal(q.totalCount, 4);
  assert.equal(q.overdueTotalCzk, 15000);
  assert.equal(q.upcomingTotalCzk, 15000);
  assert.equal(q.totalCzk, 30000);

  assert.deepEqual(
    q.items.map((x) => x.id),
    ["inv-over-1", "inv-soon-today", "inv-soon-3", "inv-soon-7"]
  );
  assert.equal(q.overdue[0].daysOverdue, 12);
  assert.equal(q.overdue[0].clientName, "Ateso s.r.o.");
  assert.equal(q.overdue[0].clientEmail, "petr@ateso.cz");
  assert.equal(q.dueSoon[0].daysUntilDue, 0);
  assert.equal(q.dueSoon[1].daysUntilDue, 3);
  assert.equal(q.dueSoon[2].daysUntilDue, 7);
});

test("buildCollectionsQueue: castecne platby snizi zbytek a plna uhrada fakturu vyradi", () => {
  const invoices = [
    {
      id: "inv-part",
      cislo: "2026/020",
      stav: "sent",
      mena: "CZK",
      castka: 20000,
      splatnost: "2026-12-01",
    },
    {
      id: "inv-covered",
      cislo: "2026/021",
      stav: "sent", // stav jeste nezmenen na paid, ale platba pokryva 100 %
      mena: "CZK",
      castka: 10000,
      splatnost: "2026-12-01",
    },
  ];
  const payments = [
    { id: "p1", castka: 7500, data: { faktura: "inv-part", mena: "CZK" } },
    { id: "p2", castka: 10000, data: { faktura: "inv-covered", mena: "CZK" } },
    { id: "p3", castka: 5000, smazano: true, data: { faktura: "inv-part", mena: "CZK" } },
  ];

  const q = buildCollectionsQueue(invoices, payments, [], [], TODAY);
  assert.equal(q.overdueCount, 1);
  assert.equal(q.items[0].id, "inv-part");
  assert.equal(q.items[0].remaining, 12500);
  assert.equal(q.items[0].remainingCzk, 12500);
  assert.equal(q.overdueTotalCzk, 12500);
});

test("buildCollectionsQueue: dobropisy jsou vylouceny a partial credit snizuje pohledavku", () => {
  const invoices = [
    {
      id: "inv-a",
      cislo: "2026/030",
      stav: "sent",
      mena: "CZK",
      castka: 30000,
      splatnost: "2026-12-02",
    },
    {
      id: "cn-a",
      cislo: "DOB 2026/001",
      stav: "unpaid",
      mena: "CZK",
      castka: -10000,
      splatnost: "2026-12-02",
      data: { creditNoteFor: "inv-a", partialCredit: true },
    },
    {
      id: "inv-full-credited",
      cislo: "2026/031",
      stav: "sent",
      mena: "CZK",
      castka: 12000,
      splatnost: "2026-12-01",
    },
    {
      id: "cn-full",
      cislo: "DOB 2026/002",
      stav: "unpaid",
      mena: "CZK",
      castka: -12000,
      splatnost: "2026-12-01",
      data: { creditNoteFor: "inv-full-credited" },
    },
  ];
  const payments = [
    { id: "p-a", castka: 5000, data: { faktura: "inv-a", mena: "CZK" } },
  ];

  const q = buildCollectionsQueue(invoices, payments, [], [], TODAY);
  assert.equal(q.totalCount, 1);
  assert.equal(q.items[0].id, "inv-a");
  // 30000 - 10000 (dobropis) - 5000 (platba) = 15000
  assert.equal(q.items[0].effectiveAmount, 20000);
  assert.equal(q.items[0].remaining, 15000);
  assert.equal(q.overdueTotalCzk, 15000);
});

test("buildCollectionsQueue: razeni overdue (nejdelsi prodleni pak vyssi castka) a dueSoon", () => {
  const invoices = [
    {
      id: "over-short-big",
      cislo: "2026/040",
      stav: "sent",
      mena: "CZK",
      castka: 90000,
      splatnost: "2026-12-05", // 4d overdue
    },
    {
      id: "over-long-small",
      cislo: "2026/041",
      stav: "sent",
      mena: "CZK",
      castka: 4000,
      splatnost: "2026-11-20", // 19d overdue -> vyssi priorita nez 4d
    },
    {
      id: "over-long-big",
      cislo: "2026/042",
      stav: "sent",
      mena: "CZK",
      castka: 25000,
      splatnost: "2026-11-20", // 19d overdue a vyssi castka nez 4000
    },
    {
      id: "soon-5",
      cislo: "2026/043",
      stav: "sent",
      mena: "CZK",
      castka: 50000,
      splatnost: "2026-12-14", // +5d
    },
    {
      id: "soon-1",
      cislo: "2026/044",
      stav: "sent",
      mena: "CZK",
      castka: 3000,
      splatnost: "2026-12-10", // +1d
    },
  ];

  const q = buildCollectionsQueue(invoices, [], [], [], TODAY);
  assert.deepEqual(
    q.items.map((x) => x.id),
    ["over-long-big", "over-long-small", "over-short-big", "soon-1", "soon-5"]
  );
});

test("buildCollectionsQueue: chybejici nebo neplatna splatnost neshodi vypocet", () => {
  const invoices = [
    { id: "no-due", cislo: "2026/050", stav: "sent", mena: "CZK", castka: 10000 },
    { id: "bad-due", cislo: "2026/051", stav: "sent", mena: "CZK", castka: 10000, splatnost: "2026-02-30" },
    { id: "valid", cislo: "2026/052", stav: "sent", mena: "CZK", castka: 7000, splatnost: "2026-12-08" },
  ];

  const q = buildCollectionsQueue(invoices, [], [], [], TODAY);
  assert.equal(q.totalCount, 1);
  assert.equal(q.items[0].id, "valid");
  assert.equal(q.overdueTotalCzk, 7000);
});

test("buildCollectionsQueue: FX konverze do CZK agregace a neocenena FX faktura", () => {
  const invoices = [
    {
      id: "fx-eur",
      cislo: "2026/060",
      stav: "sent",
      mena: "EUR",
      castka: 1000,
      splatnost: "2026-12-01",
      data: { mena: "EUR", kurzCzk: 25 },
    },
    {
      id: "fx-no-rate",
      cislo: "2026/061",
      stav: "sent",
      mena: "USD",
      castka: 500,
      splatnost: "2026-12-11",
      data: { mena: "USD" },
    },
  ];
  const payments = [
    { id: "p-eur", castka: 400, data: { faktura: "fx-eur", mena: "EUR" } },
  ];

  const q = buildCollectionsQueue(invoices, payments, [], [], TODAY);
  assert.equal(q.overdueCount, 1);
  assert.equal(q.dueSoonCount, 1);
  // 1000 EUR - 400 EUR = 600 EUR * 25 = 15000 CZK
  assert.equal(q.overdue[0].remaining, 600);
  assert.equal(q.overdue[0].currency, "EUR");
  assert.equal(q.overdue[0].remainingCzk, 15000);
  assert.equal(q.overdueTotalCzk, 15000);

  // Neocenena FX zustava ve fronte s remainingCzk null, soucet nespadne na NaN
  assert.equal(q.dueSoon[0].remaining, 500);
  assert.equal(q.dueSoon[0].remainingCzk, null);
  assert.equal(q.upcomingTotalCzk, 0);
});

test("buildCollectionsQueue: eskalace z reminder aktivit a prednost contacts pred client.kontakt", () => {
  const clients = [
    { id: "c1", jmeno: "Client One", kontakt: "legacy@one.cz" },
  ];
  const contacts = [
    { id: "ct1", klient: "c1", mail: "billing@one.cz" },
  ];
  const invoices = [
    {
      id: "inv-l1",
      cislo: "2026/070",
      stav: "sent",
      mena: "CZK",
      castka: 10000,
      splatnost: "2026-12-04", // 5d overdue, 0 reminders -> level 1
      klient: "c1",
    },
    {
      id: "inv-l2",
      cislo: "2026/071",
      stav: "sent",
      mena: "CZK",
      castka: 10000,
      splatnost: "2026-12-02", // 7d overdue, 1 reminder -> level 2
      klient: "c1",
    },
    {
      id: "inv-l3",
      cislo: "2026/072",
      stav: "sent",
      mena: "CZK",
      castka: 10000,
      splatnost: "2026-11-01", // 38d overdue -> level 3
      klient: "c1",
    },
  ];
  const activities = [
    { id: "a1", data: { reminderForInvoice: "inv-l2" } },
    { id: "a-del", smazano: true, data: { reminderForInvoice: "inv-l1" } },
  ];

  const q = buildCollectionsQueue(invoices, [], clients, activities, TODAY, contacts);
  const byId = new Map(q.items.map((item) => [item.id, item]));
  assert.equal(byId.get("inv-l1").escalation.level, 1);
  assert.equal(byId.get("inv-l1").escalation.remindersSent, 0);
  assert.equal(byId.get("inv-l1").clientEmail, "billing@one.cz");

  assert.equal(byId.get("inv-l2").escalation.level, 2);
  assert.equal(byId.get("inv-l2").escalation.remindersSent, 1);

  assert.equal(byId.get("inv-l3").escalation.level, 3);
  assert.equal(byId.get("inv-l3").escalation.recommendedAction, "final");
});

test("agingBucketKey: mapuje overdue dny na buckety shodne s invoiceAging", () => {
  assert.equal(agingBucketKey({ status: "dueSoon", daysOverdue: 0 }), "current");
  assert.equal(agingBucketKey({ status: "overdue", daysOverdue: 1 }), "d1_30");
  assert.equal(agingBucketKey({ status: "overdue", daysOverdue: 30 }), "d1_30");
  assert.equal(agingBucketKey({ status: "overdue", daysOverdue: 31 }), "d31_60");
  assert.equal(agingBucketKey({ status: "overdue", daysOverdue: 60 }), "d31_60");
  assert.equal(agingBucketKey({ status: "overdue", daysOverdue: 61 }), "d60plus");
  assert.equal(agingBucketKey({ status: "overdue", daysOverdue: 300 }), "d60plus");
  assert.equal(agingBucketKey(null), "current");
});

test("groupQueueByClient: seskupi polozky podle klienta se soucty a nejvyssi eskalaci", () => {
  const items = [
    { id: "a", clientId: "c1", clientName: "Alpha", remaining: 1000, remainingCzk: 1000, currency: "CZK", daysOverdue: 40, escalation: { level: 2 } },
    { id: "b", clientId: "c1", clientName: "Alpha", remaining: 500, remainingCzk: 500, currency: "CZK", daysOverdue: 10, escalation: { level: 1 } },
    { id: "c", clientId: "c2", clientName: "Beta", remaining: 2000, remainingCzk: 2000, currency: "CZK", daysOverdue: 70, escalation: { level: 3 } },
  ];
  const groups = groupQueueByClient(items);
  assert.equal(groups.length, 2);
  /* Razeni: nejvyssi open CZK nejdrive. */
  assert.equal(groups[0].clientId, "c2");
  assert.equal(groups[0].totalCzk, 2000);
  assert.equal(groups[1].clientId, "c1");
  assert.equal(groups[1].totalCzk, 1500);
  assert.equal(groups[1].items.length, 2);
  /* Nejvyssi eskalace a nejdelsi prodleni v skupine. */
  assert.equal(groups[1].maxEscalationLevel, 2);
  assert.equal(groups[1].maxDaysOverdue, 40);
  assert.equal(groups[0].maxEscalationLevel, 3);
});

test("groupQueueByClient: faktury bez klienta padaji do vlastni skupiny a neocenitelne se nepocitaji do CZK", () => {
  const items = [
    { id: "x", clientId: null, clientName: "", remaining: 100, remainingCzk: 100, currency: "CZK", daysOverdue: 5, escalation: { level: 1 } },
    { id: "y", clientId: "c1", clientName: "Alpha", remaining: 50, remainingCzk: null, currency: "EUR", daysOverdue: 5, escalation: { level: 1 } },
  ];
  const groups = groupQueueByClient(items);
  assert.equal(groups.length, 2);
  const noClient = groups.find((g) => g.clientId === null);
  assert.ok(noClient, "skupina bez klienta existuje");
  assert.equal(noClient.clientName, "");
  const alpha = groups.find((g) => g.clientId === "c1");
  assert.equal(alpha.totalCzk, 0, "neocenitelna FX faktura neprispiva do CZK souctu");
  assert.equal(alpha.unpricedCount, 1);
});

test("groupQueueByClient: prazdny vstup vraci prazdne pole", () => {
  assert.deepEqual(groupQueueByClient([]), []);
  assert.deepEqual(groupQueueByClient(null), []);
});

test("buildCollectionsQueue -> buildDigestEmail: EUR partial payment uses remaining", () => {
  const invoices = [
    {
      id: "inv-eur",
      cislo: "EUR-1",
      klient: "c1",
      stav: "sent",
      mena: "EUR",
      castka: 100,
      splatnost: "2026-12-01",
      data: { mena: "EUR" },
    },
  ];
  const payments = [
    { id: "p-eur", castka: 40, data: { faktura: "inv-eur", mena: "EUR" } },
  ];
  const clients = [{ id: "c1", jmeno: "Firma", data: { email: "firma@example.com" } }];
  const q = buildCollectionsQueue(invoices, payments, clients, [], TODAY);
  const overdue = q.items.filter((item) => item.status === "overdue");
  assert.equal(overdue.length, 1);
  const group = groupQueueByClient(overdue)[0];
  const rows = group.items.map((item) => ({
    ...item.invoice,
    remaining: item.remaining,
    currency: item.currency,
  }));
  const mail = buildDigestEmail({ clientName: "Firma", issuerName: "Jan", invoices: rows }, TODAY);
  assert.match(mail.body, /60\.00 EUR/);
  assert.doesNotMatch(mail.body, /100\.00 EUR/);
});
