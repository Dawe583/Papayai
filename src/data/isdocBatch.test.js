/* D110 B5 - testy batch ISDOC exportu: priprava radku + rucni ZIP.
   Spusteni: node --test src/data/isdocBatch.test.js */
import test from "node:test";
import assert from "node:assert/strict";
import { isdocBatchRows, buildZip, crc32 } from "./isdocBatch.js";

const PROFILE = {
  companyName: "David Novak",
  ico: "12345678",
  iban: "CZ6508000000192000145399",
  address: "Hlavni 1, 110 00 Praha 1",
  vatPayer: false,
};

const inv = (over) => ({
  id: "inv-1",
  cislo: "2026/001",
  castka: 12500,
  vystaveno: "2026-11-15",
  splatnost: "2026-11-29",
  stav: "unpaid",
  data: { popis: "Prace" },
  ...over,
});

/* Nezavisly bitovy CRC-32 (bez tabulky) - pomaly, ale jina implementace
   nez v produkci, takze chyba v tabulce se odhali. */
function crc32Independent(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/* Mini-parser ZIPu: cte local file headery, central directory a EOCD,
   vraci entries { name, data(bytes), crc, offset } a eocd metadata. */
function parseZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder();
  if (bytes.length > 22) {
    assert.equal(view.getUint32(0, true), 0x04034b50, "zip zacina local file headerem");
  }
  /* EOCD hledame odzadu */
  let eocdAt = -1;
  for (let i = bytes.length - 22; i >= 0; i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocdAt = i; break; }
  }
  assert.ok(eocdAt >= 0, "end of central directory existuje");
  const count = view.getUint16(eocdAt + 10, true);
  const cdSize = view.getUint32(eocdAt + 12, true);
  const cdOffset = view.getUint32(eocdAt + 16, true);
  assert.equal(cdOffset + cdSize, eocdAt, "central directory tesne pred EOCD");
  if (count > 0) {
    assert.equal(view.getUint32(cdOffset, true), 0x02014b50, "central directory signatura");
  }

  /* Central directory entries */
  const entries = [];
  let pos = cdOffset;
  for (let i = 0; i < count; i++) {
    assert.equal(view.getUint32(pos, true), 0x02014b50);
    const flags = view.getUint16(pos + 8, true);
    const method = view.getUint16(pos + 10, true);
    const crc = view.getUint32(pos + 16, true);
    const compSize = view.getUint32(pos + 20, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localOffset = view.getUint32(pos + 42, true);
    const name = decoder.decode(bytes.slice(pos + 46, pos + 46 + nameLen));
    entries.push({ name, crc, compSize, localOffset, flags, method });
    pos += 46 + nameLen + extraLen + commentLen;
  }
  assert.equal(pos, cdOffset + cdSize, "central directory size sedi");

  /* Local headery: data roundtrip pres offsety z central directory */
  for (const entry of entries) {
    const at = entry.localOffset;
    assert.equal(view.getUint32(at, true), 0x04034b50);
    const nameLen = view.getUint16(at + 26, true);
    const extraLen = view.getUint16(at + 28, true);
    const compSize = view.getUint32(at + 18, true);
    assert.equal(entry.method, 0, "store method - zadna komprese");
    assert.ok(entry.flags & 0x0800, "UTF-8 filename flag");
    const dataStart = at + 30 + nameLen + extraLen;
    entry.data = bytes.slice(dataStart, dataStart + compSize);
    const localName = decoder.decode(bytes.slice(at + 30, at + 30 + nameLen));
    assert.equal(localName, entry.name, "lokalni jmeno = centralni jmeno");
  }
  return { entries, count };
}

test("crc32: zname hodnoty", () => {
  const enc = new TextEncoder();
  assert.equal(crc32(enc.encode("")), 0);
  /* crc32("123456789") = 0xCBF43926 - standardni testovaci vektor */
  assert.equal(crc32(enc.encode("123456789")), 0xcbf43926);
});

test("isdocBatchRows: jen faktury roku, ne-smazane, validni do entries", () => {
  const invoices = [
    inv({ id: "a", cislo: "2026/001" }),
    inv({ id: "b", cislo: "2026/002", vystaveno: "2026-02-01" }),
    inv({ id: "c", cislo: "2025/099", vystaveno: "2025-12-01" }),
    inv({ id: "d", cislo: "2026/003", smazano: true }),
  ];
  const out = isdocBatchRows(invoices, "2026", { profile: PROFILE });
  assert.equal(out.entries.length, 2);
  assert.equal(out.errors.length, 0);
  assert.equal(out.total, 2);
  assert.equal(out.entries[0].filename, "isdoc-2026-001.xml");
  assert.ok(out.entries[0].xml.includes("<ID>2026/001</ID>"));
  assert.equal(out.entries[0].invoice.id, "a");
});

test("isdocBatchRows: nevalidni faktury se sbiraji do errors s duvodem", () => {
  const invoices = [
    inv({ id: "a", cislo: "2026/001" }),
    inv({ id: "b", cislo: "", vystaveno: "2026-01-01" }),
    inv({ id: "c", cislo: "2026/003", castka: 0 }),
  ];
  const out = isdocBatchRows(invoices, "2026", { profile: PROFILE });
  assert.equal(out.entries.length, 1);
  assert.equal(out.errors.length, 2);
  assert.equal(out.total, 3);
  assert.equal(out.errors[0].invoice.id, "b");
  assert.ok(out.errors[0].error.length > 0, "duvod je popsany");
  assert.equal(out.errors[1].invoice.id, "c");
});

test("isdocBatchRows: kolize jmen se deduplikuji", () => {
  const invoices = [
    inv({ id: "a", cislo: "2026/001" }),
    inv({ id: "b", cislo: "2026-001" }),
  ];
  const out = isdocBatchRows(invoices, "2026", { profile: PROFILE });
  const names = out.entries.map((e) => e.filename);
  assert.equal(new Set(names).size, 2, "unikatni filenames v zipu");
});

test("isdocBatchRows: clientById predava buyer do XML", () => {
  const invoices = [inv({ klient: "k1" })];
  const out = isdocBatchRows(invoices, "2026", {
    profile: PROFILE,
    clientById: (id) => (id === "k1" ? { name: "Klient s.r.o." } : null),
  });
  assert.ok(out.entries[0].xml.includes("<Name>Klient s.r.o.</Name>"));
});

test("isdocBatchRows: chybejici profil jmeno = vsechny errors", () => {
  const out = isdocBatchRows([inv({})], "2026", { profile: {} });
  assert.equal(out.entries.length, 0);
  assert.equal(out.errors.length, 1);
  assert.match(out.errors[0].error, /profile/i);
});

test("buildZip: struktura validni pro nezavisly parser, roundtrip dat", () => {
  const zip = buildZip([
    { filename: "isdoc-2026-001.xml", xml: "<Invoice>prvni</Invoice>\n" },
    { filename: "isdoc-2026-002.xml", xml: "<Invoice>druhy &amp; entita</Invoice>\n" },
  ]);
  assert.ok(zip instanceof Uint8Array);
  const { entries, count } = parseZip(zip);
  assert.equal(count, 2);
  const decoder = new TextDecoder();
  assert.equal(entries[0].name, "isdoc-2026-001.xml");
  assert.equal(decoder.decode(entries[0].data), "<Invoice>prvni</Invoice>\n");
  assert.equal(decoder.decode(entries[1].data), "<Invoice>druhy &amp; entita</Invoice>\n");
  /* CRC v central directory sedi proti nezavisle spocitanym */
  for (const entry of entries) {
    assert.equal(entry.crc, crc32Independent(entry.data), "CRC-32 " + entry.name);
  }
});

test("buildZip: UTF-8 filename s diakritikou", () => {
  const zip = buildZip([{ filename: "faktura-číšník.xml", xml: "x" }]);
  const { entries } = parseZip(zip);
  assert.equal(entries[0].name, "faktura-číšník.xml");
});

test("buildZip: prazdny vstup = prazdny archiv s EOCD", () => {
  const zip = buildZip([]);
  const { count } = parseZip(zip);
  assert.equal(count, 0);
});

test("integrace: batch rows -> zip roundtrip", () => {
  const invoices = [inv({ cislo: "2026/007" }), inv({ id: "x", cislo: "2026/008", vystaveno: "2026-05-01" })];
  const rows = isdocBatchRows(invoices, "2026", { profile: PROFILE });
  const zip = buildZip(rows.entries);
  const { entries } = parseZip(zip);
  assert.equal(entries.length, 2);
  const decoder = new TextDecoder();
  assert.ok(decoder.decode(entries[0].data).includes("<ID>2026/007</ID>"));
  assert.ok(decoder.decode(entries[1].data).includes("<ID>2026/008</ID>"));
});
