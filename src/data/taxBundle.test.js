/* Testy kvartalniho danoveho export bundle. Spusteni: node --test src/data/taxBundle.test.js */

import test from "node:test";
import assert from "node:assert/strict";
import { taxBundleContents } from "./taxBundle.js";

const PROFILE = {
  companyName: "Jan Freelance",
  ownerName: "Jan Novak",
  ico: "12345678",
  dic: "CZ12345678",
  address: "Ulice 1, 120 00 Praha",
};

const CLIENT = {
  id: "c1",
  jmeno: "Firma s.r.o.",
  mesto: "Praha",
  data: { ico: "87654321", dic: "CZ87654321" },
};

function invoice(cislo, vystaveno, zaplaceno, castka, sazba = 21) {
  return {
    id: "inv-" + cislo,
    cislo,
    klient: "c1",
    vystaveno,
    zaplaceno,
    castka,
    data: {
      popis: "Prace " + cislo,
      mena: "CZK",
      dphSazba: sazba,
      duzp: vystaveno,
    },
  };
}

test("kvartal s 2 fakturami generuje spravny pocet files a nazvy Q1-2026-*", () => {
  const invoices = [
    invoice("2026-001", "2026-02-01", "2026-02-10", 12100),
    invoice("2026-002", "2026-03-05", "2026-03-20", 24200),
  ];
  const payments = [
    { id: "p1", zaplaceno: "2026-02-10", castka: 12100, popis: "Faktura 2026-001", data: { mena: "CZK", typ: "income" } },
  ];
  const out = taxBundleContents(invoices, payments, [CLIENT], PROFILE, { year: 2026, quarter: 1 });

  /* 2x ISDOC XML + KH CSV + income-expenses CSV + summary CSV = 5 souboru. */
  assert.equal(out.files.length, 5);
  const names = out.files.map((f) => f.name);
  /* Naming konvence Q1-2026-*. */
  for (const name of names) {
    assert.match(name, /^Q1-2026-/, "nazev " + name + " musi zacinat Q1-2026-");
  }
  assert.ok(names.some((n) => n.includes("kh-export") && n.endsWith(".csv")), "chybi kh-export.csv");
  assert.ok(names.some((n) => n.includes("income-expenses") && n.endsWith(".csv")), "chybi income-expenses.csv");
  assert.equal(names.filter((n) => n.endsWith(".xml")).length, 2, "dva isdoc xml");

  /* Obsah XML je skutecny ISDOC. */
  const xml = out.files.find((f) => f.name.endsWith(".xml"));
  assert.match(xml.content, /<Invoice xmlns="http:\/\/isdoc\.cz\/namespace\/2013"/);
  assert.equal(xml.mime, "text/xml");

  /* KH CSV obsahuje obe faktury zaplacene v kvartalu. */
  const kh = out.files.find((f) => f.name.includes("kh-export"));
  assert.ok(kh.content.includes("2026-001") && kh.content.includes("2026-002"));
  assert.equal(kh.mime, "text/csv");

  /* Summary sedi: 2 faktury vystavene v kvartalu, trzba v CZK vcetne DPH. */
  assert.equal(out.summary.invoiceCount, 2);
  assert.equal(out.summary.totalRevenue, 36300);
  assert.equal(out.summary.quarterLabel, "Q1 2026");
});

test("prazdny kvartal generuje jen summary CSV", () => {
  const out = taxBundleContents([], [], [], PROFILE, { year: 2026, quarter: 2 });
  assert.equal(out.files.length, 1);
  assert.equal(out.files[0].name, "Q2-2026-summary.csv");
  assert.ok(out.files[0].content.includes("quarter"));
  assert.equal(out.summary.invoiceCount, 0);
  assert.equal(out.summary.totalRevenue, 0);
});

test("naming konvence: faktura v jinem kvartalu se do bundlu nedostane", () => {
  const invoices = [
    invoice("2026-003", "2026-05-01", "2026-05-10", 12100), /* Q2 */
    invoice("2026-001", "2026-02-01", "2026-02-10", 12100), /* Q1 */
  ];
  const out = taxBundleContents(invoices, [], [CLIENT], PROFILE, { year: 2026, quarter: 1 });
  const xmlFiles = out.files.filter((f) => f.name.endsWith(".xml"));
  assert.equal(xmlFiles.length, 1);
  assert.match(xmlFiles[0].name, /^Q1-2026-/);
  assert.ok(xmlFiles[0].name.includes("2026-001"));
  /* Nevalidni vstup je prazdny kvartal - jen summary. */
  const fallback = taxBundleContents(null, null, null, null, { year: 2026, quarter: 1 });
  assert.equal(fallback.files.length, 1);
  assert.equal(fallback.files[0].name, "Q1-2026-summary.csv");
});

test("chybejici today se bere z lokalniho kalendare, ne z UTC", () => {
  /* Lokalne je 1. 1. 2027, UTC jeste 31. 12. 2026: kvartal musi byt Q1 2027. */
  const RealDate = Date;
  class FakeDate extends RealDate {
    constructor(...args) {
      super(...(args.length ? args : ["2026-12-31T23:30:00.000Z"]));
      this.fakeNow = args.length === 0;
    }
    getFullYear() { return this.fakeNow ? 2027 : super.getFullYear(); }
    getMonth() { return this.fakeNow ? 0 : super.getMonth(); }
    getDate() { return this.fakeNow ? 1 : super.getDate(); }
  }
  globalThis.Date = FakeDate;
  try {
    const result = taxBundleContents(
      [invoice("2027-001", "2027-01-05", "2027-01-10", 12100)],
      [],
      [CLIENT],
      PROFILE
    );
    assert.ok(
      result.files.some((f) => f.name.startsWith("Q1-2027-") && f.name.includes("2027-001")),
      "faktura z 5. 1. 2027 patri do Q1 2027"
    );
    assert.ok(
      !result.files.some((f) => f.name.startsWith("Q4-2026-")),
      "UTC kvartal se nepouzije"
    );
  } finally {
    globalThis.Date = RealDate;
  }
});
