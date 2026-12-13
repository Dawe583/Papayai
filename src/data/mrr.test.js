/* Vlna 23 - MRR testy. Spusteni: node --test src/data/mrr.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { mrrAnalysis } from "./mrr.js";

test("mrrAnalysis: monthly contract je primo MRR, yearly deli 12", () => {
  const contracts = [
    { id: "k1", klient: "c1", castka: 15000, cyklus: "monthly", stav: "active", zacatek: "2026-01-01" },
    { id: "k2", klient: "c2", castka: 120000, cyklus: "yearly", stav: "active", zacatek: "2026-01-01" },
  ];
  const out = mrrAnalysis([], contracts, [], { today: "2026-12-02" });
  assert.equal(out.contractMrr, 25000);
  assert.equal(out.contractCount, 2);
});

test("mrrAnalysis: neaktivni a one-off smlouvy se nepocitaji", () => {
  const contracts = [
    { id: "k1", klient: "c1", castka: 15000, cyklus: "monthly", stav: "ended", zacatek: "2026-01-01" },
    { id: "k2", klient: "c2", castka: 50000, cyklus: "one-off", stav: "active", zacatek: "2026-01-01" },
  ];
  const out = mrrAnalysis([], contracts, [], { today: "2026-12-02" });
  assert.equal(out.contractMrr, 0);
  assert.equal(out.contractCount, 0);
});

test("mrrAnalysis: organic repeat client 2+ faktury za 3 mesice", () => {
  const invoices = [
    { id: "i1", klient: "c3", castka: 30000, zaplaceno: "2026-10-10", vystaveno: "2026-10-01", mena: "CZK" },
    { id: "i2", klient: "c3", castka: 30000, zaplaceno: "2026-11-15", vystaveno: "2026-11-01", mena: "CZK" },
  ];
  const out = mrrAnalysis(invoices, [], [], { today: "2026-12-02" });
  assert.ok(out.organicMrr > 0);
  assert.equal(out.organicClientCount, 1);
});

test("mrrAnalysis: klient s contractem se do organic nepocita - dedupe", () => {
  const contracts = [
    { id: "k1", klient: "c1", castka: 10000, cyklus: "monthly", stav: "active", zacatek: "2026-01-01" },
  ];
  const invoices = [
    { id: "i1", klient: "c1", castka: 10000, zaplaceno: "2026-10-10", mena: "CZK" },
    { id: "i2", klient: "c1", castka: 10000, zaplaceno: "2026-11-10", mena: "CZK" },
  ];
  const out = mrrAnalysis(invoices, contracts, [], { today: "2026-12-02" });
  assert.equal(out.totalMrr, 10000);
  assert.equal(out.organicClientCount, 0);
});

test("mrrAnalysis: stabilityScore podil mrr na celkovem prijmu", () => {
  const contracts = [
    { id: "k1", klient: "c1", castka: 10000, cyklus: "monthly", stav: "active", zacatek: "2025-01-01" },
  ];
  /* rocni prijem 120k z contractu + 120k jednorazove = mrr 10k z celkovych 20k/mesic = 0.5 */
  const payments = [];
  for (let m = 1; m <= 12; m++) {
    payments.push({ id: "in" + m, druh: "income", castka: 10000, zaplaceno: "2026-" + String(m).padStart(2, "0") + "___", data: { typ: "income" } });
    payments.push({ id: "inX" + m, druh: "income", castka: 10000, zaplaceno: "2026-" + String(m).padStart(2, "0") + "___", data: { typ: "income" } });
  }
  for (const p of payments) {
    const parts = p.zaplaceno.split("___");
    p.zaplaceno = parts[0] + "-01";
  }
  const out = mrrAnalysis([], contracts, payments, { today: "2026-12-02" });
  assert.ok(Math.abs(out.stabilityScore - 0.5) < 0.05);
});

test("MRR: konec unora, prepocty faktur a prijem z banky", () => {
  const invoices = [
    { klient: "k", zaplaceno: "2026-02-28", castka: 60, data: { mena: "EUR", kurzCzk: 25 } },
    { klient: "k", zaplaceno: "2026-04-01", castka: 1500 },
    { klient: "k", zaplaceno: "2026-05-01", castka: 100, data: { mena: "USD" } },
    { klient: "k", zaplaceno: "2026-05-02", castka: 400, data: { creditNoteFor: "inv" } },
  ];
  const payments = [
    { druh: "prijem", zaplaceno: "2026-05-01", data: { typ: "in", castkaCzk: 24000 } },
    { type: "expense", zaplaceno: "2026-05-01", castka: 3000 },
    { druh: "income", zaplaceno: "2026-05-01", castka: 500, mena: "EUR" },
  ];
  const result = mrrAnalysis(invoices, [], payments, { today: "2026-05-31" });
  assert.equal(result.organicMrr, 1000);
  assert.equal(result.stabilityScore, 0.5);
});

test("mrrAnalysis: prazdny vstup null-safe", () => {
  const out = mrrAnalysis([], [], [], { today: "2026-12-02" });
  assert.equal(out.totalMrr, 0);
  assert.equal(out.stabilityScore, 0);
});
