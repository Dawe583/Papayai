/* D-w14: skeleton XML kontrolniho hlaseni DPH podle oficialniho schematu
   financni spravy (Pisemnost / DPHKH1). ORIENTACNI SKELETON - pred realnym
   pouzitim overit proti aktualnimu XSD financni spravy, schema se meni.
   Hlavicka + sekce B2 (vydane doklady tuzemskym platcum). Ucetni muze
   dozpracovat nebo importovat do nastroje, ktery validuje proti XSD.

   Ciste funkce, zadny IO. Vstupem jsou radky z khExportRows (rows pole). */

/* XML escaping pro textove hodnoty: & < > " ' */
export function xmlEscape(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function cleanDic(value) {
  return String(value === null || value === undefined ? "" : value)
    .replace(/\s+/g, "")
    .toUpperCase();
}

function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? String(Math.round(n)) : "0";
}

/* Jeden radek B2. Pole z khExportRows:
   dicOdberatele, cisloFaktury, datumZdanitelnehoPlneni, zakladDane,
   danVystup, sazbaDph. */
function b2RowXml(row, indent) {
  const pad = "  ".repeat(indent);
  const inner = "  ".repeat(indent + 1);
  const lines = [
    pad + "<VetaB2",
    inner + 'c_zdph_44="' + xmlEscape(row.dicOdberatele || "") + '"',
    inner + 'cislo_dokl="' + xmlEscape(row.cisloFaktury || "") + '"',
    inner + 'duzp="' + xmlEscape(row.datumZdanitelnehoPlneni || "") + '"',
    inner + 'zakl_dane1="' + num(row.zakladDane) + '"',
    inner + 'dan1="' + num(row.danVystup) + '"',
    inner + 'szb_dph="' + num(row.sazbaDph) + '"',
    pad + "/>",
  ];
  return lines.join("\n");
}

/* buildKhXml(rows, options):
   rows - pole radku z khExportRows().rows (nebo cely vysledek s .rows)
   options: { dic, quarter, year, zkType } - dic dodavatele/platce,
   quarter 1-4, year napr. 2026, zkType: 'N' radne (default) / 'D' dodatecne.
   Vraci XML string s deklaraci UTF-8, odsazeni 2 mezery. */
export function buildKhXml(rowsInput, options = {}) {
  const rows = Array.isArray(rowsInput)
    ? rowsInput
    : rowsInput && Array.isArray(rowsInput.rows)
      ? rowsInput.rows
      : [];

  const dic = cleanDic(options.dic);
  const year = Number.isFinite(Number(options.year)) ? Number(options.year) : new Date().getFullYear();
  const quarter = Number.isFinite(Number(options.quarter)) ? Number(options.quarter) : Math.floor(new Date().getMonth() / 3) + 1;
  const zkType = options.zkType === "D" ? "D" : "N";

  const lines = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push('<Pisemnost nazevSw="Papayai" verzePis="KH1.0">');
  lines.push('  <DPHKH1 verzePis="KH1.0">');

  /* Hlavicka: identifikace platce, obdobi, typ podani. */
  lines.push("    <Hlavicka>");
  lines.push('      <dic>' + xmlEscape(dic) + "</dic>");
  lines.push('      <zkhnl>' + xmlEscape(zkType) + "</zkhnl>");
  lines.push("      <rok>" + year + "</rok>");
  lines.push("      <ctvrt>" + quarter + "</ctvrt>");
  lines.push("    </Hlavicka>");

  /* Sekce B2: vydane doklady tuzemskym platcum. Elementy bez diakritiky
     podle nazvoslovi XSD financni spravy. */
  lines.push("    <B2>");
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    lines.push(b2RowXml(row, 3));
  }
  lines.push("    </B2>");

  lines.push("  </DPHKH1>");
  lines.push("</Pisemnost>");
  return lines.join("\n") + "\n";
}
