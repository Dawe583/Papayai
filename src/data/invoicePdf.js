/* D110 A3a - hand-rolled PDF 1.4 generator ceske faktury. Zadne externi
   zavislosti (bundle je staticky esbuild bez serveru), cisty Uint8Array.

   Technicka rozhodnuti:
   - Ceska diakritika se NEstripuje: faktura embedduje subset Roboto
     (invoiceFont.js, ~32KB base64) jako composite Type0 font s Identity-H
     encoding a CIDFontType2. CID je primo unicode codepoint, takze texty
     se koduji jako UTF-16BE hex stringy a diakritika se rendruje spravne.
     Font subsetting na miru drzi cenu za jednu fakturu na par desitkach KB.
   - QR kod se NEvklada jako rasterovy obrazek: qr.js generuje matici
     (generateQrMatrix), ktera se kresli primo vektorovymi rect operacemi
     do content streamu. Ostry tisk v libovolnem meritku.
   - Stranka A4 (595.28 x 841.89 pt), jedna stranka, jednoladkova faktura
     (Papayai faktura = castka + popis, stejne jako ISDOC scope).
   - Dokument se sklada bajtove: font stream je binarni, takze xref offsety
     se pocitaji nad Uint8Array segmenty, ne nad string delkami. */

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

/* Ciselne formatovani castky: tisice oddelene obycejnou mezerou, 2 desetinna
   mista s teckou (PDF je dokument, ne locale text). 12500.5 -> "12 500.50". */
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

function text(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

function date10(value) {
  return text(value).slice(0, 10);
}

/* Variabilni symbol z cisla faktury: jen cislice, max 10 (shoda se SPD QR). */
function variableSymbol(cislo) {
  return String(cislo || "").replace(/\D/g, "").slice(0, 10);
}

/* Unicode codepointy retezce (bez kombinacnich znaku navigace - NFC vstup
   predpokladame; strip jen control znaku, ktere by rozbily layout). */
function codepoints(str) {
  const out = [];
  for (const ch of String(str)) {
    const cp = ch.codePointAt(0);
    if (cp < 0x20) continue;
    out.push(cp);
  }
  return out;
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

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 56;

function buildContentStream({ invoice, profile, client, qrMatrix }) {
  const cislo = text(invoice.cislo) || text(invoice.number);
  const currency = text(invoice.data && invoice.data.mena).toUpperCase() || "CZK";
  const amount = Math.abs(Number(invoice.castka != null ? invoice.castka : invoice.amount));
  const desc = text((invoice.data && invoice.data.popis) || invoice.popis || invoice.description);
  const issued = date10(invoice.vystaveno);
  const due = date10(invoice.splatnost || invoice.dueDate);
  const vs = variableSymbol(cislo);

  const supplierName = text(profile.companyName) || text(profile.ownerName);
  const supplierIco = text(profile.ico);
  const supplierDic = text(profile.dic);
  const supplierAddress = text(profile.address);
  const iban = text(profile.iban);

  const clientName = text(client && (client.jmeno || client.name));
  const clientIco = text(client && client.data && client.data.ico) || text(client && client.ico);
  const clientDic = text(client && client.data && client.data.dic) || text(client && client.dic);
  const clientCity = text(client && client.mesto);

  const ops = [];
  /* pozice se pocitaji odspodu stranky; y roste nahoru. */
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

  let y = PAGE_H - MARGIN;

  /* Hlavicka. */
  line(MARGIN, y, 20, "FAKTURA" + (cislo ? " " + cislo : ""), "F2");
  y -= 16;
  line(MARGIN, y, 9, "Daňový doklad - vystaveno podle českého práva");
  y -= 24;

  /* Dodavatel / odberatel ve dvou sloupcich. */
  const col2x = MARGIN + 270;
  const blockStart = y;
  const party = (x, label, lines) => {
    let yy = blockStart;
    line(x, yy, 9, label, "F2");
    yy -= 14;
    for (const l of lines) {
      if (!l) continue;
      line(x, yy, 10, l);
      yy -= 13;
    }
    return yy;
  };
  const supplierEnd = party(MARGIN, "Dodavatel", [
    supplierName,
    supplierIco ? "IČO: " + supplierIco + (supplierDic ? "   DIČ: " + supplierDic : "") : supplierDic ? "DIČ: " + supplierDic : "",
    supplierAddress,
    iban ? "IBAN: " + iban : "",
  ]);
  const clientEnd = party(col2x, "Odběratel", [
    clientName || "Klient",
    clientIco ? "IČO: " + clientIco : "",
    clientDic ? "DIČ: " + clientDic : "",
    clientCity,
  ]);
  y = Math.min(supplierEnd, clientEnd) - 12;

  hline(MARGIN, PAGE_W - MARGIN, y);
  y -= 20;

  /* Data faktury. */
  const meta = [
    ["Vystaveno", issued || "-"],
    ["Splatnost", due || "-"],
    ["Variabilní symbol", vs || "-"],
  ];
  for (const [label, val] of meta) {
    line(MARGIN, y, 10, label + ":  " + val);
    y -= 14;
  }
  y -= 10;

  /* Polozkova tabulka: jedna radka popis + castka (jednoladkova faktura). */
  hline(MARGIN, PAGE_W - MARGIN, y);
  y -= 16;
  line(MARGIN, y, 9, "Popis", "F2");
  lineRight(PAGE_W - MARGIN, y, 9, "Částka " + currency, "F2");
  y -= 6;
  hline(MARGIN, PAGE_W - MARGIN, y);
  y -= 16;
  /* Dlouhy popis se usekne, aby nepretekl pres sloupec castky. */
  const maxDescChars = 78;
  const shortDesc = desc.length > maxDescChars ? desc.slice(0, maxDescChars - 1) + "." : desc;
  line(MARGIN, y, 10, shortDesc || "Služby");
  lineRight(PAGE_W - MARGIN, y, 10, formatPdfAmount(amount));
  y -= 8;

  /* Casove faktury: rozpis sessions pod hlavni radkou. Format "1,5h - poznamka",
     mensi sedivejsi sazba, max 8 radku + pripadne "+N dalsich". Radky bez
     poznamky se netisknou (samotna hodinovka klientovi nic nerekne). */
  const timeLines = invoice.data && Array.isArray(invoice.data.timeLines) ? invoice.data.timeLines : [];
  const noted = timeLines.filter((t) => t && typeof t.note === "string" && t.note.trim());
  if (noted.length > 0) {
    const fmtH = (h) => String(Number(h) || 0).replace(".", ",");
    const cap = 8;
    for (const t of noted.slice(0, cap)) {
      y -= 13;
      const rowText = fmtH(t.hours) + "h - " + t.note.trim();
      const short = rowText.length > maxDescChars ? rowText.slice(0, maxDescChars - 1) + "." : rowText;
      line(MARGIN + 12, y, 8, short, "F1");
    }
    if (noted.length > cap) {
      y -= 13;
      line(MARGIN + 12, y, 8, "+" + (noted.length - cap) + " more sessions", "F1");
    }
    y -= 4;
  }
  hline(MARGIN, PAGE_W - MARGIN, y);
  y -= 20;

  /* DPH rozpad pro platce: sazba je ulozena v invoice.data.dphSazba, zaklad
     a dph v data.zakladDph/dphCastka (dopocitava invoiceFields). Ciselne
     hodnoty se berou preferencne z persistu, fallback je dopocet z castky. */
  const vatRate = invoice.data && Number(invoice.data.dphSazba) > 0 ? Number(invoice.data.dphSazba) : 0;
  if (vatRate > 0) {
    const base = invoice.data && Number.isFinite(Number(invoice.data.zakladDph))
      ? Number(invoice.data.zakladDph)
      : Math.round((amount / (1 + vatRate / 100)) * 100) / 100;
    const vatPart = Math.round((amount - base) * 100) / 100;
    line(MARGIN, y, 9, "Základ daně " + vatRate + " %");
    lineRight(PAGE_W - MARGIN, y, 9, formatPdfAmount(base) + " " + currency);
    y -= 14;
    line(MARGIN, y, 9, "DPH " + vatRate + " %");
    lineRight(PAGE_W - MARGIN, y, 9, formatPdfAmount(vatPart) + " " + currency);
    y -= 16;
  }

  /* Celkem. */
  line(MARGIN, y, 11, "Celkem", "F2");
  lineRight(PAGE_W - MARGIN, y, 11, formatPdfAmount(amount) + " " + currency, "F2");
  y -= 26;

  /* Cizomenova faktura: ceska uctarnice potrebuje CZK ekvivalent se zamcenym
     kurzem (lockInvoiceFx persistuje data.castkaCzk/kurzCzk/kurzProDatum). */
  if (currency !== "CZK" && invoice.data && Number.isFinite(Number(invoice.data.castkaCzk))) {
    const fxRate = Number(invoice.data.kurzCzk);
    const fxDate = date10(invoice.data.kurzProDatum || invoice.data.kurzDatum);
    const fxNote = "Přepočet: 1 " + currency + " = " + (Number.isFinite(fxRate) ? String(fxRate) : "?") +
      " CZK" + (fxDate ? " (kurz k " + fxDate + ")" : "");
    line(MARGIN, y, 8, fxNote);
    lineRight(PAGE_W - MARGIN, y, 8, "Celkem " + formatPdfAmount(Number(invoice.data.castkaCzk)) + " CZK");
    y -= 16;
  }

  /* QR platba jako vektorove ctverce (matica z generateQrMatrix). */
  if (Array.isArray(qrMatrix) && qrMatrix.length > 0) {
    const n = qrMatrix.length;
    const quiet = 4;
    const full = n + quiet * 2;
    const box = 96; /* cilova velikost v pt */
    const cell = box / full;
    const qx = PAGE_W - MARGIN - box;
    const qy = y - box - 4;
    ops.push("0 0 0 rg");
    const rects = [];
    for (let r = 0; r < n; r += 1) {
      const row = qrMatrix[r];
      for (let c = 0; c < n; c += 1) {
        if (!row || !row[c]) continue;
        const rx = qx + (c + quiet) * cell;
        const ry = qy + box - (r + quiet + 1) * cell;
        rects.push(rx.toFixed(2) + " " + ry.toFixed(2) + " " + cell.toFixed(2) + " " + cell.toFixed(2) + " re f");
      }
    }
    if (rects.length > 0) ops.push(rects.join("\n"));
    line(qx, qy - 12, 8, "Zaplaťte skenováním (SPD*1.0)");
    y = Math.min(y, qy - 24);
  }

  /* Paticka. */
  if (!profile.vatPayer) {
    line(MARGIN, 90, 9, "Dodavatel není plátcem DPH.");
  }
  line(MARGIN, 72, 8, "Vygenerováno aplikací Papayai");

  return ops.join("\n") + "\n";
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

/* buildInvoicePdf(invoice, { profile, client, qrMatrix }) -> Uint8Array.
   qrMatrix je vystup generateQrMatrix z qr.js (2D pole 0/1); bez nej se QR
   na fakture nevykresli. */
export function buildInvoicePdf(invoice, { profile, client, qrMatrix } = {}) {
  if (!invoice || typeof invoice !== "object") {
    throw new Error("buildInvoicePdf: invoice object is required.");
  }
  const amount = Number(invoice.castka != null ? invoice.castka : invoice.amount);
  if (!text(invoice.cislo) && !Number.isFinite(amount)) {
    throw new Error("buildInvoicePdf: invoice needs a number or amount.");
  }
  if (!Number.isFinite(amount)) {
    throw new Error("buildInvoicePdf: invoice amount must be a finite number.");
  }

  const content = buildContentStream({
    invoice,
    profile: profile || {},
    client: client || null,
    qrMatrix: qrMatrix || null,
  });

  const scale = 1000 / FONT_UNITS_PER_EM;
  const bbox = FONT_BBOX.map((v) => Math.round(v * scale)).join(" ");
  const ascent = Math.round(FONT_ASCENDER * scale);
  const descent = Math.round(FONT_DESCENDER * scale);
  const capHeight = Math.round(FONT_CAP_HEIGHT * scale);

  /* Objektova struktura:
     1 catalog, 2 pages, 3 page, 4 Type0 font, 5 CIDFont, 6 FontDescriptor,
     7 FontFile2 stream, 8 ToUnicode stream, 9 CIDToGIDMap stream, 10 content. */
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
