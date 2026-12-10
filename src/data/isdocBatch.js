/* D110 B5 - batch ISDOC export pro ucetni: vsechny faktury roku do jednoho
   ZIPu. Cista domena - zadne IO. ZIP je rucne staveny (store method, bez
   komprese): XML uz jsou mala a komprimovat je znamena tahat deflate do
   prohlizece bez pridane hodnoty. Ucetni systemy (Money, Pohoda...) chteji
   validni kontejner, ne kompresni pomer. */

import { buildIsdocInvoice } from "./isdoc.js";

/* CRC-32 (IEEE, polynom 0xEDB88320) pres predpocitanou tabulku. */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/* Cislo faktury na bezpecne jmeno souboru - stejne schema jako single export. */
function safeFilename(cislo) {
  const base = String(cislo || "faktura").replace(/[^0-9A-Za-z]+/g, "-").replace(/^-+|-+$/g, "") || "faktura";
  return "isdoc-" + base + ".xml";
}

/* Priprava batch exportu: faktury vystavene v danem roce, ne-smazane.
   Nevalidni se NEPRESKAKUJI mlcky - sbiraji se do errors s duvodem, aby je
   UI mohlo vypsat. clientById(id) -> buyer { name, ico, dic, address }.
   Vraci { entries: [{ invoice, filename, xml }], errors: [{ invoice, filename, error }], total }. */
export function isdocBatchRows(invoices, year, { profile = {}, clientById } = {}) {
  const entries = [];
  const errors = [];
  const usedNames = new Set();
  const list = Array.isArray(invoices) ? invoices : [];
  const rows = list.filter((f) => {
    if (!f || f.smazano) return false;
    return f.vystaveno && String(f.vystaveno).slice(0, 4) === String(year);
  });
  let total = 0;
  for (const invoice of rows) {
    /* Faktura bez cisla presto potrebuje unikatni jmeno pro error report. */
    let filename = safeFilename(invoice.cislo);
    let suffix = 2;
    while (usedNames.has(filename)) {
      filename = safeFilename(invoice.cislo).replace(/\.xml$/, "-" + suffix + ".xml");
      suffix += 1;
    }
    usedNames.add(filename);
    total += 1;
    const buyer = typeof clientById === "function" && invoice.klient ? clientById(invoice.klient) : null;
    const result = buildIsdocInvoice(invoice, profile, buyer);
    if (result.ok) {
      entries.push({ invoice, filename, xml: result.xml });
    } else {
      errors.push({ invoice, filename, error: result.error });
    }
  }
  return { entries, errors, total };
}

/* Hand-rolled ZIP, store method (method 0, bez komprese).
   Layout: local file headery + data, pak central directory, pak EOCD.
   UTF-8 filenames pres flag bit 11 - cestina v cisle faktury se nestrasi,
   ale safeFilename ji stejne normalizuje. entries: [{ filename, xml }]. */
export function buildZip(entries) {
  const encoder = new TextEncoder();
  const items = (Array.isArray(entries) ? entries : []).map((entry) => ({
    nameBytes: encoder.encode(String(entry.filename)),
    /* M3 accountant package: prilohy (PDF/jpg uctenky) jsou binarni -
       entry.data jako Uint8Array ma prednost, entry.xml zustava legacy
       textova cesta pro ISDOC. String byl by pro binarni data fatalni:
       TextEncoder prekoduje byte hodnoty >127 na vicerbytove UTF-8 sekvence
       a obrazek/PDF se poskodi. */
    data: entry && entry.data instanceof Uint8Array
      ? entry.data
      : encoder.encode(String((entry && entry.xml) || "")),
  }));
  const crcs = items.map((item) => crc32(item.data));

  let size = 22; // EOCD
  for (const item of items) {
    size += 30 + item.nameBytes.length + item.data.length; // local header + data
    size += 46 + item.nameBytes.length; // central directory entry
  }
  const out = new Uint8Array(size);
  const view = new DataView(out.buffer);
  let pos = 0;
  const offsets = [];

  /* Local file headery */
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    offsets.push(pos);
    view.setUint32(pos, 0x04034b50, true); pos += 4;
    view.setUint16(pos, 20, true); pos += 2; // version needed
    view.setUint16(pos, 0x0800, true); pos += 2; // UTF-8 flag
    view.setUint16(pos, 0, true); pos += 2; // store method
    view.setUint16(pos, 0, true); pos += 2; // mod time
    view.setUint16(pos, 0, true); pos += 2; // mod date
    view.setUint32(pos, crcs[i], true); pos += 4;
    view.setUint32(pos, item.data.length, true); pos += 4; // compressed = uncompressed
    view.setUint32(pos, item.data.length, true); pos += 4;
    view.setUint16(pos, item.nameBytes.length, true); pos += 2;
    view.setUint16(pos, 0, true); pos += 2; // extra len
    out.set(item.nameBytes, pos); pos += item.nameBytes.length;
    out.set(item.data, pos); pos += item.data.length;
  }

  /* Central directory */
  const cdStart = pos;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    view.setUint32(pos, 0x02014b50, true); pos += 4;
    view.setUint16(pos, 20, true); pos += 2; // version made by
    view.setUint16(pos, 20, true); pos += 2; // version needed
    view.setUint16(pos, 0x0800, true); pos += 2; // UTF-8 flag
    view.setUint16(pos, 0, true); pos += 2; // store method
    view.setUint16(pos, 0, true); pos += 2; // mod time
    view.setUint16(pos, 0, true); pos += 2; // mod date
    view.setUint32(pos, crcs[i], true); pos += 4;
    view.setUint32(pos, item.data.length, true); pos += 4;
    view.setUint32(pos, item.data.length, true); pos += 4;
    view.setUint16(pos, item.nameBytes.length, true); pos += 2;
    view.setUint16(pos, 0, true); pos += 2; // extra len
    view.setUint16(pos, 0, true); pos += 2; // comment len
    view.setUint16(pos, 0, true); pos += 2; // disk number
    view.setUint16(pos, 0, true); pos += 2; // internal attrs
    view.setUint32(pos, 0, true); pos += 4; // external attrs
    view.setUint32(pos, offsets[i], true); pos += 4; // local header offset
    out.set(item.nameBytes, pos); pos += item.nameBytes.length;
  }
  const cdSize = pos - cdStart;

  /* End of central directory */
  view.setUint32(pos, 0x06054b50, true); pos += 4;
  view.setUint16(pos, 0, true); pos += 2; // disk number
  view.setUint16(pos, 0, true); pos += 2; // cd start disk
  view.setUint16(pos, items.length, true); pos += 2; // entries on disk
  view.setUint16(pos, items.length, true); pos += 2; // entries total
  view.setUint32(pos, cdSize, true); pos += 4;
  view.setUint32(pos, cdStart, true); pos += 4;
  view.setUint16(pos, 0, true); pos += 2; // comment len
  return out;
}
