/* Testy weeklyDigest: tydenni sumar pro Monday review. */
import test from "node:test";
import assert from "node:assert/strict";
import { weeklyDigest } from "./weeklyDigest.js";

const TODAY = "2026-12-02"; // streda; tyden 2026-11-26 az 2026-12-02

function sampleData() {
  return {
    payments: [
      // tento tyden income
      { id: "p1", druh: "income", castka: 10000, mena: "CZK", zaplaceno: "2026-11-28", klient: "c2" },
      { id: "p2", druh: "income", castka: 5000, mena: "CZK", zaplaceno: "2026-11-26", klient: "c4" },
      // predchozi tyden income
      { id: "p3", druh: "income", castka: 10000, mena: "CZK", zaplaceno: "2026-11-24", klient: "c4" },
      // vydaj tento tyden
      { id: "p4", druh: "expense", castka: 1500, mena: "CZK", zaplaceno: "2026-11-30" },
      // vydaj predchozi tyden - nesmi v expensesWeek
      { id: "p5", druh: "expense", castka: 900, mena: "CZK", zaplaceno: "2026-11-20" },
      // stara platba klienta c1 - pro winback je to posledni aktivita pred 90+ dny
      { id: "p6", druh: "income", castka: 3000, mena: "CZK", zaplaceno: "2026-06-01", klient: "c1" },
      // smazana platba se preskoci
      { id: "p7", druh: "income", castka: 99999, mena: "CZK", zaplaceno: "2026-11-28", klient: "c2", smazano: true },
    ],
    invoices: [
      // vystavena tento tyden
      { id: "i1", cislo: "2026-01", vystaveno: "2026-11-27", castka: 10000, mena: "CZK", klient: "c2" },
      // zaplacena tento tyden
      { id: "i2", cislo: "2026-02", vystaveno: "2026-11-20", zaplaceno: "2026-11-29", castka: 8000, mena: "CZK", klient: "c1" },
      // po splatnosti, nezaplacena - overdue
      { id: "i3", cislo: "2026-03", vystaveno: "2026-10-01", splatnost: "2026-11-15", castka: 2000, mena: "CZK", klient: "c1" },
      // jeste nesplacena, ale v terminu - ne overdue
      { id: "i4", cislo: "2026-04", vystaveno: "2026-12-01", splatnost: "2026-12-20", castka: 4000, mena: "CZK", klient: "c2" },
    ],
    jobs: [
      {
        id: "j1",
        nazev: "Web",
        data: {
          sessions: [
            { start: "2026-11-28T09:00:00Z", minutes: 120 },
            { start: "2026-12-01T10:00:00Z", minutes: 90 },
            { start: "2026-11-22T10:00:00Z", minutes: 60 }, // predchozi tyden - nepocita se
          ],
        },
      },
      {
        id: "j2",
        nazev: "Retainer",
        data: {
          sessions: [
            { start: "2026-11-30T08:00:00Z", minutes: 90 },
          ],
        },
      },
    ],
    clients: [
      { id: "c1", name: "Acme", email: "acme@example.com" }, // winback: nic od cervna
      { id: "c4", name: "Delta", email: "delta@example.com" }, // aktivni platba v listopadu
      { id: "c2", name: "Beta", email: "beta@example.com" }, // aktivni (platba 28.11.)
      { id: "c3", name: "Ghost" }, // bez emailu - nikdy winback
    ],
    deadlines: [
      { id: "d1", text: "Deliver mockups", deadline: "2026-12-05", hotovo: false },
      { id: "d2", text: "Invoice review", termin: "2026-12-02", hotovo: false },
      { id: "d3", text: "Old done task", deadline: "2026-12-04", hotovo: true },
      { id: "d4", text: "Far future", deadline: "2026-12-20", hotovo: false },
      { id: "d5", text: "Past deadline", deadline: "2026-11-30", hotovo: false },
    ],
    activities: [
      { id: "a1", klient: "c1", datum: "2026-08-15", typ: "note" }, // stara aktivita c1
    ],
  };
}

test("prazdna data: validni sumar s nulami a spravnym rozpetim", () => {
  const digest = weeklyDigest({}, { today: TODAY });
  assert.equal(digest.weekStart, "2026-11-26");
  assert.equal(digest.weekEnd, "2026-12-02");
  assert.equal(digest.income.current, 0);
  assert.equal(digest.income.previous, 0);
  assert.equal(digest.income.deltaPct, null);
  assert.equal(digest.hoursTracked, 0);
  assert.equal(digest.invoicesSent, 0);
  assert.equal(digest.invoicesPaid, 0);
  assert.deepEqual(digest.overdue, { count: 0, amount: 0 });
  assert.deepEqual(digest.upcomingDeadlines, []);
  assert.equal(digest.winbackCount, 0);
  assert.equal(digest.expensesWeek, 0);
  assert.equal(digest.topClient, null);
});

test("income tento tyden vs predchozi s delta procenty", () => {
  const digest = weeklyDigest(sampleData(), { today: TODAY });
  assert.equal(digest.income.current, 15000);
  assert.equal(digest.income.previous, 10000);
  assert.equal(digest.income.deltaPct, 50);
});

test("smer ma prednost pred znamenkem i u bankovni obalky", () => {
  const payments = [
    { direction: "credit", amount: -90, date: TODAY },
    { data: { type: "debit", castka: 50, datum: TODAY } },
    { data: { castka: -30, datum: TODAY } },
  ];
  const digest = weeklyDigest({ payments }, { today: TODAY });
  assert.equal(digest.income.current, 90);
  assert.equal(digest.expensesWeek, 80);
});

test("deltaPct null kdyz predchozi tyden nula", () => {
  const data = sampleData();
  data.payments = data.payments.filter((p) => p.id !== "p3");
  const digest = weeklyDigest(data, { today: TODAY });
  assert.equal(digest.income.previous, 0);
  assert.equal(digest.income.deltaPct, null);
});

test("hoursTracked suma sessions minut v tydnu pres start datum", () => {
  const digest = weeklyDigest(sampleData(), { today: TODAY });
  // 120 + 90 + 90 = 300 minut = 5 hodin (session z 22.11. se nepocita)
  assert.equal(digest.hoursTracked, 5);
});

test("invoicesSent a invoicesPaid pocitaji udalosti v tydnu", () => {
  const digest = weeklyDigest(sampleData(), { today: TODAY });
  assert.equal(digest.invoicesSent, 2); // i1 (27.11.) + i4 (1.12.)
  assert.equal(digest.invoicesPaid, 1); // i2 zaplacena 29.11.
});

test("overdue count a amount z aging k datu today", () => {
  const digest = weeklyDigest(sampleData(), { today: TODAY });
  assert.equal(digest.overdue.count, 1);
  assert.equal(digest.overdue.amount, 2000);
});

test("upcomingDeadlines: pristich 7 dni, nehotove, serazene s daysUntil", () => {
  const digest = weeklyDigest(sampleData(), { today: TODAY });
  assert.equal(digest.upcomingDeadlines.length, 2);
  const first = digest.upcomingDeadlines[0];
  assert.equal(first.text, "Invoice review");
  assert.equal(first.datum, "2026-12-02");
  assert.equal(first.daysUntil, 0);
  const second = digest.upcomingDeadlines[1];
  assert.equal(second.text, "Deliver mockups");
  assert.equal(second.daysUntil, 3);
});

test("winbackCount: klient bez aktivity a plateb 90+ dni s emailem", () => {
  const digest = weeklyDigest(sampleData(), { today: TODAY });
  assert.equal(digest.winbackCount, 1); // jen c1; c2 aktivni, c3 bez emailu
});

test("expensesWeek sumuje jen vydaje aktualniho tydne", () => {
  const digest = weeklyDigest(sampleData(), { today: TODAY });
  assert.equal(digest.expensesWeek, 1500);
});

test("topClient je klient nejvetsi income platby tydne", () => {
  const digest = weeklyDigest(sampleData(), { today: TODAY });
  assert.deepEqual(digest.topClient, { name: "Beta", amount: 10000 });
});

test("envelope schema: zaznamy v data obalce se ctou spravne", () => {
  const data = {
    payments: [
      { id: "p1", data: { typ: "income", castka: 4000, zaplaceno: "2026-12-01", klient: "c1" } },
    ],
    jobs: [],
    clients: [{ id: "c1", name: "Env", email: "e@e.cz" }],
    deadlines: [],
    invoices: [],
    activities: [],
  };
  const digest = weeklyDigest(data, { today: TODAY });
  assert.equal(digest.income.current, 4000);
  assert.equal(digest.topClient.amount, 4000);
});

test("today jako Date objekt", () => {
  const digest = weeklyDigest({}, { today: new Date(2026, 11, 2) });
  assert.equal(digest.weekEnd, "2026-12-02");
});

test("mimo okno data se ignoruji: velmi stara i budouci platby", () => {
  const data = {
    payments: [
      { id: "x1", druh: "income", castka: 1000, zaplaceno: "2025-01-01" },
      { id: "x2", druh: "income", castka: 2000, zaplaceno: "2027-01-01" },
    ],
  };
  const digest = weeklyDigest(data, { today: TODAY });
  assert.equal(digest.income.current, 0);
  assert.equal(digest.income.previous, 0);
  assert.equal(digest.topClient, null);
});

test("topClient fallback na clientId kdyz klient nenalezen", () => {
  const data = {
    payments: [{ id: "p1", druh: "income", castka: 7000, zaplaceno: "2026-11-27", klient: "missing" }],
    clients: [],
  };
  const digest = weeklyDigest(data, { today: TODAY });
  assert.equal(digest.topClient.name, "missing");
});

test("pokryti celeho tydne vcetne hranicnich dnu", () => {
  const data = {
    payments: [
      { id: "s1", druh: "income", castka: 100, zaplaceno: "2026-11-26" }, // prvni den tydne
      { id: "s2", druh: "income", castka: 100, zaplaceno: "2026-12-02" }, // posledni den (today)
      { id: "s3", druh: "income", castka: 100, zaplaceno: "2026-11-25" }, // den pred
      { id: "s4", druh: "income", castka: 100, zaplaceno: "2026-11-19" }, // hranice predchoziho
      { id: "s5", druh: "income", castka: 100, zaplaceno: "2026-11-18" }, // mimo
    ],
  };
  const digest = weeklyDigest(data, { today: TODAY });
  assert.equal(digest.income.current, 200);
  assert.equal(digest.income.previous, 200);
});

test("weeklyDigest: topClient se rozlisi pres zakazka->job.klient kdyz primy klient chybi", () => {
  const weekAgo = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
  const data = {
    clients: [{ id: "c1", jmeno: "Firma ABC" }],
    jobs: [{ id: "j1", klient: "c1" }],
    payments: [{ id: "p1", castka: 22000, datum: weekAgo, zakazka: "j1" }],
    deadlines: [], activities: [], invoices: [],
  };
  const out = weeklyDigest(data);
  assert.equal(out.topClient && out.topClient.name, "Firma ABC");
});

test("weeklyDigest: topClient se rozlisi pres payment.data.faktura -> invoice.klient", () => {
  const data = {
    clients: [{ id: "c1", jmeno: "Martin Dvorak" }],
    invoices: [{ id: "i1", cislo: "2026/014", klient: "c1", castka: 28000 }],
    payments: [{ id: "p1", castka: 28000, zaplaceno: "2026-11-30", data: { faktura: "i1" } }],
    jobs: [], deadlines: [], activities: [],
  };
  const out = weeklyDigest(data, { today: TODAY });
  assert.deepEqual(out.topClient, { name: "Martin Dvorak", amount: 28000 });
});

test("weeklyDigest: topClient pouzije fallback invoice.zakazka -> job.klient", () => {
  const data = {
    clients: [{ id: "c2", name: "Ateso Systems" }],
    jobs: [{ id: "j2", klient: "c2" }],
    invoices: [{ id: "i2", cislo: "2026/015", zakazka: "j2", castka: 25000 }],
    payments: [{ id: "p2", castka: 25000, zaplaceno: "2026-12-01", data: { faktura: "i2" } }],
    deadlines: [], activities: [],
  };
  const out = weeklyDigest(data, { today: TODAY });
  assert.deepEqual(out.topClient, { name: "Ateso Systems", amount: 25000 });
});

test("winbackList: jmeno, clientId, posledni kontakt a daysSince pro drill-down", () => {
  const digest = weeklyDigest(sampleData(), { today: TODAY });
  assert.equal(digest.winbackList.length, 1);
  const kandidat = digest.winbackList[0];
  assert.equal(kandidat.clientId, "c1");
  assert.equal(kandidat.name, "Acme");
  // posledni kontakt c1: aktivita 2026-08-15 (platba 2026-06-01 je starsi)
  assert.equal(kandidat.lastContact, "2026-08-15");
  assert.equal(kandidat.daysSince, 109); // 2026-08-15 -> 2026-12-02
});

test("winbackList: klient bez jakehokoliv kontaktu ma daysSince null a jde prvni", () => {
  const data = sampleData();
  // c5 nema zadnou platbu ani aktivitu - nikdy kontaktovany
  data.clients.push({ id: "c5", name: "Never", email: "never@example.com" });
  const digest = weeklyDigest(data, { today: TODAY });
  assert.equal(digest.winbackCount, 2);
  assert.equal(digest.winbackList[0].clientId, "c5");
  assert.equal(digest.winbackList[0].daysSince, null);
  assert.equal(digest.winbackList[0].lastContact, "");
  assert.equal(digest.winbackList[1].clientId, "c1");
});

test("winbackList: razeni sestupne podle tichych dni, aktivni klienti chybi", () => {
  const data = {
    payments: [
      { id: "p1", druh: "income", castka: 100, mena: "CZK", zaplaceno: "2026-06-01", klient: "k1" },
      { id: "p2", druh: "income", castka: 100, mena: "CZK", zaplaceno: "2026-03-01", klient: "k2" },
      { id: "p3", druh: "income", castka: 100, mena: "CZK", zaplaceno: "2026-11-30", klient: "k3" },
    ],
    invoices: [], jobs: [], deadlines: [], activities: [],
    clients: [
      { id: "k1", name: "Tichy Kratsi", email: "k1@example.com" }, // 184 dni
      { id: "k2", name: "Tichy Delsi", email: "k2@example.com" }, // 276 dni
      { id: "k3", name: "Aktivni", email: "k3@example.com" }, // 2 dny - neni kandidat
    ],
  };
  const digest = weeklyDigest(data, { today: TODAY });
  assert.deepEqual(
    digest.winbackList.map((k) => k.clientId),
    ["k2", "k1"]
  );
  assert.equal(digest.winbackList[0].daysSince, 276);
  assert.equal(digest.winbackList[1].daysSince, 184);
});

test("winbackList: prazdna data vraci prazdny seznam", () => {
  const digest = weeklyDigest({}, { today: TODAY });
  assert.deepEqual(digest.winbackList, []);
});
