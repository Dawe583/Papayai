/* Skeleton XML kontrolniho hlaseni DPH podle XSD DPHKH1
   (adisspr.mfcr.cz/adis/jepo/schema/dphkh1_epo2.xsd, stazeno 2026-12-07).
   Vydane faktury patri do A.4 (DIC odberatele, hodnota nad 10 000 Kc vc.
   dane) nebo do agregatu A.5 (ostatni). B.2/B.3 patri prijatym plnenim.

   NENI kompletni podani: chybi povinne identifikacni udaje VetaD/VetaP
   (c_ufo apod.), ktere musi doplnit ucetni a overit proti aktualnimu XSD.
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

/* Kmenova cast DIC: XSD vyzaduje jen cislice, max 10 znaku. */
function dicDigits(value) {
  return String(value === null || value === undefined ? "" : value)
    .replace(/\D/g, "")
    .slice(0, 10);
}

/* Cislo dokladu bez mezer na koncich, max 60 znaku dle XSD. */
function documentNumber(value) {
  return String(value === null || value === undefined ? "" : value).trim().slice(0, 60);
}

/* ISO datum -> DD.MM.RRRR (dateInMultiFormat v XSD). */
function dppd(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ""));
  return match ? match[3] + "." + match[2] + "." + match[1] : "";
}

function money(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(2) : "0.00";
}

/* Slot sazby v KH: 1 = zakladni (21 %), 2 = snizena (12 %),
   3 = druha snizena/historicka (napr. 10 %). */
function rateSlot(rate) {
  const value = Number(rate);
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 20) return 1;
  if (value >= 11) return 2;
  return 3;
}

/* Jeden radek A.4. Povinne atributy dle XSD: dic_odb, c_evid_dd, dppd,
   kod_rezim_pl, zdph_44. */
function a4RowXml(row, index) {
  const slot = rateSlot(row.sazbaDph);
  const attributes = [
    'c_radku="' + index + '"',
    'dic_odb="' + xmlEscape(dicDigits(row.dicOdberatele)) + '"',
    'c_evid_dd="' + xmlEscape(documentNumber(row.cisloFaktury)) + '"',
    'dppd="' + xmlEscape(dppd(row.datumZdanitelnehoPlneni)) + '"',
    'kod_rezim_pl="0"',
    'zdph_44="N"',
  ];
  if (slot) {
    attributes.push('zakl_dane' + slot + '="' + money(row.zakladDane) + '"');
    attributes.push('dan' + slot + '="' + money(row.danVystup) + '"');
  }
  return "    <VetaA4 " + attributes.join(" ") + "/>";
}

/* Agregat A.5 po sazbach. Vraci null, kdyz nejsou zadne radky. */
function a5Xml(rows) {
  if (!rows.length) return null;
  const sums = { 1: { zaklad: 0, dan: 0 }, 2: { zaklad: 0, dan: 0 }, 3: { zaklad: 0, dan: 0 } };
  for (const row of rows) {
    const slot = rateSlot(row.sazbaDph);
    if (!slot) continue;
    sums[slot].zaklad += Number(row.zakladDane) || 0;
    sums[slot].dan += Number(row.danVystup) || 0;
  }
  const attributes = [];
  for (const slot of [1, 2, 3]) {
    const sum = sums[slot];
    if (sum.zaklad || sum.dan) {
      attributes.push('zakl_dane' + slot + '="' + money(sum.zaklad) + '"');
      attributes.push('dan' + slot + '="' + money(sum.dan) + '"');
    }
  }
  if (!attributes.length) return null;
  return "    <VetaA5 " + attributes.join(" ") + "/>";
}

/* buildKhXml(rows, options):
   rows - pole radku z khExportRows().rows (nebo cely vysledek s .rows)
   options: { dic, quarter, year, zkType, cUfo, typDs } - dic platce,
   quarter 1-4, year napr. 2026, zkType: 'N' radne (default) / 'D' dodatecne,
   cUfo volitelne cislo financniho uradu (bez nej se VetaP nevygeneruje).
   Vraci XML string s deklaraci UTF-8, odsazeni 2 mezery. */
export function buildKhXml(rowsInput, options = {}) {
  const rows = Array.isArray(rowsInput)
    ? rowsInput
    : rowsInput && Array.isArray(rowsInput.rows)
      ? rowsInput.rows
      : [];

  const year = Number.isFinite(Number(options.year)) ? Number(options.year) : new Date().getFullYear();
  const quarter = Number.isFinite(Number(options.quarter)) ? Number(options.quarter) : Math.floor(new Date().getMonth() / 3) + 1;
  const zkType = options.zkType === "D" ? "N" : "B";
  const cUfo = String(options.cUfo === null || options.cUfo === undefined ? "" : options.cUfo).trim();
  const typDs = options.typDs === "F" ? "F" : "P";

  const issued = rows.filter((row) => row && (row.sekce === "A4" || row.sekce === "A5"));
  const a4Rows = issued.filter((row) => row.sekce === "A4");
  const a5Rows = issued.filter((row) => row.sekce === "A5");

  const lines = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push('<Pisemnost nazevSw="Papayai" verzePis="KH1.0">');
  lines.push("  <DPHKH1>");
  lines.push('    <VetaD rok="' + year + '" ctvrt="' + quarter + '" khdph_forma="' + zkType + '"/>');
  if (cUfo) {
    lines.push(
      '    <VetaP c_ufo="' + xmlEscape(cUfo) +
      '" dic="' + xmlEscape(dicDigits(options.dic)) +
      '" typ_ds="' + typDs + '"/>'
    );
  }
  a4Rows.forEach((row, index) => lines.push(a4RowXml(row, index + 1)));
  const aggregate = a5Xml(a5Rows);
  if (aggregate) lines.push(aggregate);
  lines.push("  </DPHKH1>");
  lines.push("</Pisemnost>");
  return lines.join("\n") + "\n";
}
