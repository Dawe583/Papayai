/* D110 A3a - hand-rolled PDF 1.4 generator ceske faktury. Zadne externi
   zavislosti (bundle je staticky esbuild bez serveru), cisty Uint8Array.

   Technicka rozhodnuti:
   - Core font Helvetica s WinAnsiEncoding nema ceskou diakritiku; text pro
     PDF proto prochazi stripPdfDiacritics (NFD strip kombinacnich znaku).
     Faktura zustane citelna, jmena firem a popisy se ctou bez hacku a carek.
     Font subsetting (vlozeny TTF) by pridal desitky az stovky KB kazdeho
     dokumentu i buildu - neumerne pro jednostrankovou fakturu.
   - QR kod se NEvklada jako rasterovy obrazek: qr.js generuje matici
     (generateQrMatrix), ktera se kresli primo vektorovymi rect operacemi
     do content streamu. Vyhodou je ostry tisk v libovolnem meritku a zadne
     PNG kodovani v generatoru.
   - Stranka A4 (595.28 x 841.89 pt), jedna stranka, jednoladkova faktura
     (Papayai faktura = castka + popis, stejne jako ISDOC scope). */

/* Strip diakritiky pro core fonty: NFD rozlozi hacky a carky na kombinacni
   znaky, ty se odstrani. Vse mimo Latin-1 se zahodi (neznama glyph). */
export function stripPdfDiacritics(value) {
  return String(value === null || value === undefined ? "" : value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x00-\xff]/g, "");
}

/* Escape pro PDF textovy literal v zavorkach: \, (, ) maji zvlastni vyznam. */
export function pdfEscapeText(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

/* Ciselne formatovani castky: tisice oddelene obycejnou mezerou, 2 desetinna
   mista s teckou (PDF je dokument, ne locale text). 12500.5 -> "12 500.50". */
export function formatPdfAmount(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "0.00";
  const fixed = Math.abs(num).toFixed(2);
  const [intPart, frac] = fixed.split(".");
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return (num < 0 ? "-" : "") + grouped + "." + frac;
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

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 56;

/* Helvetica sirky jsou v core fontu pevne; pro zarovnani castek vpravo staci
   odhad 0.5 em na znak (cislice jsou v Helvetica tabular, 556/1000 em). */
function estimateTextWidth(str, size) {
  return String(str).length * size * 0.5;
}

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
  const clientCity = text(client && client.mesto);

  const ops = [];
  /* pozice se pocitaji odspodu stranky; y roste nahoru. */
  const line = (x, y, size, str) => {
    ops.push(
      "BT /F1 " + size + " Tf " + x.toFixed(2) + " " + y.toFixed(2) + " Td (" +
        pdfEscapeText(stripPdfDiacritics(str)) + ") Tj ET"
    );
  };
  const lineRight = (xRight, y, size, str) => {
    const w = estimateTextWidth(stripPdfDiacritics(str), size);
    line(xRight - w, y, size, str);
  };
  const hline = (x1, x2, y) => {
    ops.push(x1.toFixed(2) + " " + y.toFixed(2) + " m " + x2.toFixed(2) + " " + y.toFixed(2) + " l S");
  };

  let y = PAGE_H - MARGIN;

  /* Hlavicka. */
  line(MARGIN, y, 20, "INVOICE" + (cislo ? " " + cislo : ""));
  y -= 16;
  line(MARGIN, y, 9, "Tax document - issued under Czech law");
  y -= 24;

  /* Dodavatel / odberatel ve dvou sloupcich. */
  const col2x = MARGIN + 270;
  const blockStart = y;
  const party = (x, label, lines) => {
    let yy = blockStart;
    line(x, yy, 9, label);
    yy -= 14;
    for (const l of lines) {
      if (!l) continue;
      line(x, yy, 10, l);
      yy -= 13;
    }
    return yy;
  };
  const supplierEnd = party(MARGIN, "Supplier", [
    supplierName,
    supplierIco ? "ICO: " + supplierIco + (supplierDic ? "   DIC: " + supplierDic : "") : supplierDic ? "DIC: " + supplierDic : "",
    supplierAddress,
    iban ? "IBAN: " + iban : "",
  ]);
  const clientEnd = party(col2x, "Bill to", [
    clientName || "Client",
    clientIco ? "ICO: " + clientIco : "",
    clientCity,
  ]);
  y = Math.min(supplierEnd, clientEnd) - 12;

  hline(MARGIN, PAGE_W - MARGIN, y);
  y -= 20;

  /* Data faktury. */
  const meta = [
    ["Issued", issued || "-"],
    ["Due date", due || "-"],
    ["Variable symbol", vs || "-"],
  ];
  for (const [label, val] of meta) {
    line(MARGIN, y, 10, label + ":  " + val);
    y -= 14;
  }
  y -= 10;

  /* Polozkova tabulka: jedna radka popis + castka (jednoladkova faktura). */
  hline(MARGIN, PAGE_W - MARGIN, y);
  y -= 16;
  line(MARGIN, y, 9, "Description");
  lineRight(PAGE_W - MARGIN, y, 9, "Amount " + currency);
  y -= 6;
  hline(MARGIN, PAGE_W - MARGIN, y);
  y -= 16;
  /* Dlouhy popis se usekne, aby nepretekl pres sloupec castky. */
  const maxDescChars = 78;
  const shortDesc = desc.length > maxDescChars ? desc.slice(0, maxDescChars - 1) + "." : desc;
  line(MARGIN, y, 10, shortDesc || "Services");
  lineRight(PAGE_W - MARGIN, y, 10, formatPdfAmount(amount));
  y -= 8;
  hline(MARGIN, PAGE_W - MARGIN, y);
  y -= 20;

  /* Celkem. */
  line(MARGIN, y, 11, "Total");
  lineRight(PAGE_W - MARGIN, y, 11, formatPdfAmount(amount) + " " + currency);
  y -= 26;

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
    line(qx, qy - 12, 8, "Scan to pay (SPD*1.0)");
    y = Math.min(y, qy - 24);
  }

  /* Paticka. */
  if (!profile.vatPayer) {
    line(MARGIN, 90, 9, "The supplier is not a VAT payer.");
  }
  line(MARGIN, 72, 8, "Generated by Papayai");

  return ops.join("\n") + "\n";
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

  /* PDF 1.4 objekty: 1 catalog, 2 pages, 3 page, 4 font, 5 content stream. */
  const streamHeader = "5 0 obj\n<< /Length " + content.length + " >>\nstream\n";
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " +
      PAGE_W + " " + PAGE_H + "] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n",
    streamHeader + content + "endstream\nendobj\n",
  ];

  const header = "%PDF-1.4\n";
  let body = "";
  const offsets = [];
  let pos = header.length;
  for (const obj of objects) {
    offsets.push(pos);
    body += obj;
    pos += obj.length;
  }
  const xrefStart = pos;

  let xref = "xref\n0 " + (objects.length + 1) + "\n";
  xref += "0000000000 65535 f \n";
  for (const off of offsets) {
    xref += String(off).padStart(10, "0") + " 00000 n \n";
  }
  const trailer =
    "trailer\n<< /Size " + (objects.length + 1) + " /Root 1 0 R >>\nstartxref\n" +
    xrefStart + "\n%%EOF\n";

  /* Obsah je cisty ASCII/Latin-1 - latin1 kodovani odpovida bajtove delce. */
  const latin1 = header + body + xref + trailer;
  const bytes = new Uint8Array(latin1.length);
  for (let i = 0; i < latin1.length; i += 1) {
    bytes[i] = latin1.charCodeAt(i) & 0xff;
  }
  return bytes;
}
