import test from "node:test";
import assert from "node:assert/strict";
import { khExportRows, khExportCsv } from "./khExport.js";

const invoice = (over = {}) => ({
  id: "inv-1",
  cislo: "2026-001",
  castka: 12100,
  mena: "CZK",
  zaplaceno: "2026-02-10",
  klient: "cli-1",
  data: { dphSazba: 21 },
  ...over,
});

const client = (over = {}) => ({
  id: "cli-1",
  jmeno: "Klient A",
  data: { dic: "CZ12345678" },
  ...over,
});

test("zakladna faktura s 21% sazbou se spravne rozdeli na zaklad a dan", () => {
  const result = khExportRows([invoice()], [client()], { quarter: 1, year: 2026 });
  assert.equal(result.rows.length, 1);
  const row = result.rows[0];
  assert.equal(row.sekce, "A4");
  assert.equal(row.cisloFaktury, "2026-001");
  assert.equal(row.datumZdanitelnehoPlneni, "2026-02-10");
  assert.equal(row.zakladDane, 10000);
  assert.equal(row.danVystup, 2100);
  assert.equal(row.sazbaDph, 21);
  assert.equal(row.dicOdberatele, "CZ12345678");
});

test("totals sectou zaklad a dan pres vice faktur", () => {
  const result = khExportRows(
    [invoice(), invoice({ id: "inv-2", cislo: "2026-002", castka: 6050, zaplaceno: "2026-03-01" })],
    [client()],
    { quarter: 1, year: 2026 }
  );
  assert.equal(result.rows.length, 2);
  assert.equal(result.totals.zaklad, 15000);
  assert.equal(result.totals.dan, 3150);
});

test("klient bez DIC vyvola warning a dic je prazdne", () => {
  const result = khExportRows(
    [invoice()],
    [client({ data: {} })],
    { quarter: 1, year: 2026 }
  );
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].sekce, "A5", "bez DIC patri vydany doklad do A.5");
  assert.equal(result.rows[0].dicOdberatele, "");
  assert.equal(result.warnings.length, 1);
  assert.equal(result.warnings[0].reason, "missing-client-dic");
});

test("cizi mena se prevede pres amountInCzk se zamcenym kurzem", () => {
  /* 1000 EUR * 25 = 25000 CZK vcetne DPH; zaklad 20661.16, dan 4338.84. */
  const fx = invoice({
    castka: 1000,
    mena: "EUR",
    data: { dphSazba: 21, mena: "EUR", kurzCzk: 25 },
  });
  const result = khExportRows([fx], [client()], { quarter: 1, year: 2026 });
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].castkaCzk, 25000);
  assert.equal(result.rows[0].zakladDane, 20661.16);
  assert.equal(result.rows[0].danVystup, 4338.84);
  assert.equal(result.rows[0].mena, "EUR");
});

test("kvartal filtr: nezaplcene a mimokvartalni faktury se preskoci", () => {
  const inQ = invoice();
  const otherQuarter = invoice({ id: "inv-3", cislo: "2026-003", zaplaceno: "2026-07-05" });
  const unpaid = invoice({ id: "inv-4", cislo: "2026-004", zaplaceno: null });
  const zeroVat = invoice({ id: "inv-5", cislo: "2026-005", zaplaceno: "2026-02-11", data: { dphSazba: 0 } });
  const result = khExportRows([inQ, otherQuarter, unpaid, zeroVat], [client()], { quarter: 1, year: 2026 });
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].cisloFaktury, "2026-001");
  assert.equal(result.quarterLabel, "Q1 2026");
});

test("CSV pouziva stredniky a cz desetinnou carku", () => {
  const result = khExportRows([invoice()], [client()], { quarter: 1, year: 2026 });
  const csv = khExportCsv(result);
  const lines = csv.split("\r\n");
  assert.equal(lines[0], "sekce;dic_odberatele;cislo_faktury;duzp;zaklad;sazba;dan");
  assert.equal(lines[1], "A4;CZ12345678;2026-001;2026-02-10;10000,00;21;2100,00");
});

test("limit 10 000 Kc: presne 10 000 jde do A.5, 10 001 uz do A.4", () => {
  const presne = invoice({ castka: 10000, id: "inv-10k", cislo: "2026-010" });
  const nad = invoice({ castka: 10001, id: "inv-10k1", cislo: "2026-011" });
  const result = khExportRows([presne, nad], [client()], { quarter: 1, year: 2026 });
  const [rowPresne, rowNad] = result.rows;
  assert.equal(rowPresne.sekce, "A5");
  assert.equal(rowPresne.dicOdberatele, "");
  assert.equal(rowNad.sekce, "A4");
  assert.equal(rowNad.dicOdberatele, "CZ12345678");
});

test("A.4 jen pro tuzemske DIC: bezny kmen projde, cizi DIC ne", () => {
  const bezPrefixu = khExportRows([invoice()], [client({ data: { dic: "12345678" } })], { quarter: 1, year: 2026 });
  assert.equal(bezPrefixu.rows[0].sekce, "A4");
  const cizi = khExportRows([invoice()], [client({ data: { dic: "DE123456789" } })], { quarter: 1, year: 2026 });
  assert.equal(cizi.rows[0].sekce, "A5");
  assert.equal(cizi.rows[0].dicOdberatele, "");
});

test("prazdny vstup vrati prazdne radky bez padu", () => {
  const result = khExportRows(null, null, { quarter: 1, year: 2026 });
  assert.deepEqual(result.rows, []);
  assert.equal(result.totals.zaklad, 0);
  assert.equal(khExportCsv(result), "sekce;dic_odberatele;cislo_faktury;duzp;zaklad;sazba;dan");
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
    const result = khExportRows([invoice({ zaplaceno: "2027-01-05" })], [client()]);
    assert.equal(result.rows.length, 1, "Q1 2027 se odvodi z lokalniho data");
  } finally {
    globalThis.Date = RealDate;
  }
});
