/* D110 A3a/extended - sdileny PDF 1.4 engine pro hand-rolled dokumenty
   (faktury v invoicePdf.js, cenove nabidky v pdfProposal.js). Zadne externi
   zavislosti, cisty Uint8Array. Obsahuje font embedding (Roboto subset
   regular+bold, Identity-H composite fonty), hex/measure utility, low-level
   object builder (xref offsety se pocitaji nad Uint8Array segmenty, ne nad
   string delkami) a jednostrankovy assembler. Komentare cesky bez diakritiky,
   pouze ASCII. */

import {
  FONT_B64,
  FONT_UNITS_PER_EM,
  FONT_BBOX,
  FONT_ASCENDER,
  FONT_DESCENDER,
  FONT_CAP_HEIGHT,
  FONT_WIDTHS,
  FONT_CID_TO_GID,
  BOLD_FONT_B64,
  BOLD_FONT_BBOX,
  BOLD_FONT_ASCENDER,
  BOLD_FONT_DESCENDER,
  BOLD_FONT_CAP_HEIGHT,
  BOLD_FONT_WIDTHS,
  BOLD_FONT_CID_TO_GID,
} from "./invoiceFont.js";

export const PAGE_W = 595.28;
export const PAGE_H = 841.89;

function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

const FONT_BYTES = base64ToBytes(FONT_B64);
const CID_TO_GID = new Map(FONT_CID_TO_GID);
const BOLD_FONT_BYTES = base64ToBytes(BOLD_FONT_B64);
const BOLD_CID_TO_GID = new Map(BOLD_FONT_CID_TO_GID);

/* Sirky glyfu podle vahy: F1 = regular, F2 = bold. Text ops berou fontKey. */
const WIDTH_TABLES = { F1: { widths: FONT_WIDTHS, cmap: CID_TO_GID }, F2: { widths: BOLD_FONT_WIDTHS, cmap: BOLD_CID_TO_GID } };

export function cleanText(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

export function date10(value) {
  return cleanText(value).slice(0, 10);
}

/* Ciselne formatovani castky: tisice oddelene obycejnou mezerou, ceska
   desetinna carka. 12500.5 -> "12 500,50". */
export function formatPdfAmount(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "0,00";
  const fixed = Math.abs(num).toFixed(2);
  const [intPart, frac] = fixed.split(".");
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  /* Ceska typografie: desetinna carka, tisice oddelene mezerou. ISDOC/XML
     export pouziva tecku podle schematu - tohle je jen vizualni PDF vrstva. */
  return (num < 0 ? "-" : "") + grouped + "," + frac;
}

/* Text jako UTF-16BE hex string pro Identity-H composite font.
   BMP znak = jeden CID (2 bajty), non-BMP = surrogate pair (2 CID). */
export function pdfHexText(str) {
  const parts = [];
  for (const ch of String(str)) {
    const cp = ch.codePointAt(0);
    if (cp < 0x20) continue;
    if (cp > 0xffff) {
      const u = cp - 0x10000;
      parts.push((0xd800 + (u >> 10)).toString(16).padStart(4, "0"));
      parts.push((0xdc00 + (u & 0x3ff)).toString(16).padStart(4, "0"));
    } else {
      parts.push(cp.toString(16).padStart(4, "0"));
    }
  }
  return parts.join("").toUpperCase();
}

/* Sirka textu v pt pro dany font size. Widths jsou v glyph units upem=2048;
   znak bez glyphu v subsetu ma sirku .notdef (500/1000 em odhad). */
export function measurePdfText(str, size, fontKey) {
  const table = WIDTH_TABLES[fontKey] || WIDTH_TABLES.F1;
  let units = 0;
  for (const ch of String(str)) {
    const cp = ch.codePointAt(0);
    const gid = table.cmap.get(cp);
    if (gid !== undefined && table.widths[gid] !== undefined) units += table.widths[gid];
    else units += Math.round(FONT_UNITS_PER_EM * 0.5);
  }
  return (units / FONT_UNITS_PER_EM) * size;
}

/* Tovarna na content stream helpers: ops je mutable pole op stringu,
   pozice se pocitaji odspodu stranky (y roste nahoru). */
/* Akcentova paleta pro client-facing dokumenty: tmavy slate navy misto ciste
   cerni - tiskovy premium standard. PDF operatory: rg = fill (text), RG =
   stroke (cary). Pouziva se pres push ops v jednotlivych builderech. */
export const PDF_ACCENT_RGB = "0.122 0.227 0.376";

export function makeContentHelpers(ops) {
  const line = (x, y, size, str, fontKey) => {
    const font = fontKey === "F2" ? "F2" : "F1";
    ops.push(
      "BT /" + font + " " + size + " Tf " + x.toFixed(2) + " " + y.toFixed(2) + " Td <" +
        pdfHexText(str) + "> Tj ET"
    );
  };
  const lineRight = (xRight, y, size, str, fontKey) => {
    const w = measurePdfText(str, size, fontKey);
    line(xRight - w, y, size, str, fontKey);
  };
  const hline = (x1, x2, y) => {
    ops.push(x1.toFixed(2) + " " + y.toFixed(2) + " m " + x2.toFixed(2) + " " + y.toFixed(2) + " l S");
  };
  return { line, lineRight, hline };
}

function utf8Bytes(str) {
  return new TextEncoder().encode(str);
}

/* Widths array pro CIDFont: kompaktne jen pouzite CID, jako runy [c [w...]]. */
function buildWidthsArray(widths, cmap) {
  const scale = 1000 / FONT_UNITS_PER_EM;
  const cids = [...cmap.keys()].sort((a, b) => a - b);
  const runs = [];
  let i = 0;
  while (i < cids.length) {
    const start = cids[i];
    const ws = [];
    let j = i;
    while (j < cids.length && cids[j] === start + (j - i)) {
      const gid = cmap.get(cids[j]);
      ws.push(Math.round((widths[gid] || 0) * scale));
      j += 1;
    }
    runs.push(start + " [" + ws.join(" ") + "]");
    i = j;
  }
  return "[" + runs.join(" ") + "]";
}

/* ToUnicode CMap: CID je unicode codepoint, mapovani je identita v UTF-16BE.
   Vyzaduje se pro copy-paste a hledani v PDF. */
function buildToUnicodeCmap() {
  /* union CID regular+bold: mapovani je identita unicode->unicode, sdileny
     objekt pro oba fonty je validni (ToUnicode nezavisi na vaze). */
  const union = new Set([...CID_TO_GID.keys(), ...BOLD_CID_TO_GID.keys()]);
  const cids = [...union].sort((a, b) => a - b);
  const lines = [];
  for (let i = 0; i < cids.length; i += 100) {
    const chunk = cids.slice(i, i + 100);
    lines.push(chunk.length + " beginbfchar");
    for (const cp of chunk) {
      const hex = cp.toString(16).padStart(4, "0").toUpperCase();
      lines.push("<" + hex + "> <" + hex + ">");
    }
    lines.push("endbfchar");
  }
  return [
    "/CIDInit /ProcSet findresource begin",
    "12 dict begin",
    "begincmap",
    "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def",
    "/CMapName /Adobe-Identity-UCS def",
    "/CMapType 2 def",
    "1 begincodespacerange",
    "<0000> <FFFF>",
    "endcodespacerange",
    ...lines,
    "endcmap",
    "CMapName currentdict /CMap defineresource pop",
    "end",
    "end",
  ].join("\n") + "\n";
}

/* CIDToGIDMap stream: pro kazdy CID (unicode) index glyfu v embeddovane
   subsetu. Bez nej ctecky predpokladaji identitu a subset by se rendroval
   spatne - glyfy subsetu jsou reindexovane. */
function buildCidToGidStream(cmap) {
  const cids = [...cmap.keys()];
  const maxCid = cids.length > 0 ? Math.max(...cids) : 0;
  const out = new Uint8Array((maxCid + 1) * 2);
  for (const [cp, gid] of cmap) {
    out[cp * 2] = (gid >> 8) & 0xff;
    out[cp * 2 + 1] = gid & 0xff;
  }
  return out;
}

/* assembleSinglePagePdf(content) -> Uint8Array. Content je text content
   streamu jedne A4 stranky. Objektova struktura:
   1 catalog, 2 pages, 3 page, 4-9 regular font strom, 11-15 bold font strom,
   16 content stream. xref offsety jsou bajtove presne i pres binarni font
   streamy (pocitaji se nad segmenty, ne stringy). */
export function assembleSinglePagePdf(content) {
  const scale = 1000 / FONT_UNITS_PER_EM;
  const bbox = FONT_BBOX.map((v) => Math.round(v * scale)).join(" ");
  const ascent = Math.round(FONT_ASCENDER * scale);
  const descent = Math.round(FONT_DESCENDER * scale);
  const capHeight = Math.round(FONT_CAP_HEIGHT * scale);

  const segments = [];
  const offsets = [];
  let pos = 0;
  const push = (bytes) => {
    segments.push(bytes);
    pos += bytes.length;
  };
  const obj = (n, bodyText) => {
    offsets[n] = pos;
    push(utf8Bytes(n + " 0 obj\n" + bodyText + "\nendobj\n"));
  };
  const objStream = (n, dictText, streamBytes) => {
    offsets[n] = pos;
    push(utf8Bytes(n + " 0 obj\n<< " + dictText + " /Length " + streamBytes.length + " >>\nstream\n"));
    push(streamBytes);
    push(utf8Bytes("\nendstream\nendobj\n"));
  };

  const headerBytes = utf8Bytes("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  push(headerBytes);

  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(3, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + PAGE_W + " " + PAGE_H + "] /Resources << /Font << /F1 4 0 R /F2 11 0 R >> >> /Contents 16 0 R >>");
  obj(4, "<< /Type /Font /Subtype /Type0 /BaseFont /RobotoCZ /Encoding /Identity-H /DescendantFonts [5 0 R] /ToUnicode 8 0 R >>");
  obj(5, "<< /Type /Font /Subtype /CIDFontType2 /BaseFont /RobotoCZ /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor 6 0 R /W " + buildWidthsArray(FONT_WIDTHS, CID_TO_GID) + " /CIDToGIDMap 9 0 R >>");
  obj(6, "<< /Type /FontDescriptor /FontName /RobotoCZ /Flags 4 /FontBBox [" + bbox + "] /Ascent " + ascent + " /Descent " + descent + " /CapHeight " + capHeight + " /StemV 80 /FontFile2 7 0 R >>");
  objStream(7, "/Length1 " + FONT_BYTES.length, FONT_BYTES);
  objStream(8, "", utf8Bytes(buildToUnicodeCmap()));
  objStream(9, "", buildCidToGidStream(CID_TO_GID));
  /* Bold varianta: stejny subsetting pipeline, BaseFont /RobotoCZ-Bold.
     Pouziva se pro titulek, hlavicky a zaverecnou castku. */
  const boldScale = 1000 / FONT_UNITS_PER_EM;
  const boldBbox = BOLD_FONT_BBOX.map((v) => Math.round(v * boldScale)).join(" ");
  obj(11, "<< /Type /Font /Subtype /Type0 /BaseFont /RobotoCZ-Bold /Encoding /Identity-H /DescendantFonts [12 0 R] /ToUnicode 8 0 R >>");
  obj(12, "<< /Type /Font /Subtype /CIDFontType2 /BaseFont /RobotoCZ-Bold /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor 13 0 R /W " + buildWidthsArray(BOLD_FONT_WIDTHS, BOLD_CID_TO_GID) + " /CIDToGIDMap 15 0 R >>");
  obj(13, "<< /Type /FontDescriptor /FontName /RobotoCZ-Bold /Flags 4 /FontBBox [" + boldBbox + "] /Ascent " + Math.round(BOLD_FONT_ASCENDER * boldScale) + " /Descent " + Math.round(BOLD_FONT_DESCENDER * boldScale) + " /CapHeight " + Math.round(BOLD_FONT_CAP_HEIGHT * boldScale) + " /StemV 120 /FontFile2 14 0 R >>");
  objStream(14, "/Length1 " + BOLD_FONT_BYTES.length, BOLD_FONT_BYTES);
  objStream(15, "", buildCidToGidStream(BOLD_CID_TO_GID));
  objStream(16, "", utf8Bytes(content));

  const xrefStart = pos;
  const count = 17;
  let xref = "xref\n0 " + count + "\n0000000000 65535 f \n";
  for (let n = 1; n < count; n += 1) {
    xref += String(offsets[n]).padStart(10, "0") + " 00000 n \n";
  }
  xref += "trailer\n<< /Size " + count + " /Root 1 0 R >>\nstartxref\n" + xrefStart + "\n%%EOF\n";
  push(utf8Bytes(xref));

  const total = segments.reduce((sum, s) => sum + s.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const seg of segments) {
    out.set(seg, at);
    at += seg.length;
  }
  return out;
}
