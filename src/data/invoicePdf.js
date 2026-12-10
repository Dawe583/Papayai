/* D110 A3a - layout ceske faktury nad sdilenym PDF 1.4 enginem (pdfEngine.js).
   Hand-rolled generator bez externich zavislosti, cisty Uint8Array.
   Texty jsou jako hex UTF-16BE stringy v content streamu (embedded composite
   fonty Identity-H), jinak by ceska diakritika v latin1 nemohla existovat.
   QR platba se kresli jako vektorove ctverce ze SPD matice. */

import {
  PDF_ACCENT_RGB,
  PAGE_W,
  PAGE_H,
  assembleSinglePagePdf,
  cleanText,
  date10,
  formatPdfAmount,
  makeContentHelpers,
} from "./pdfEngine.js";

/* Zpetne kompatibilni re-exporty - testy i volajici je importuji odsud. */
export { formatPdfAmount, measurePdfText, pdfHexText } from "./pdfEngine.js";

const MARGIN = 56;

/* Variabilni symbol z cisla faktury: jen cislice, max 10 (shoda se SPD QR). */
function variableSymbol(cislo) {
  return String(cislo || "").replace(/\D/g, "").slice(0, 10);
}

function buildContentStream({ invoice, profile, client, qrMatrix }) {
  const cislo = cleanText(invoice.cislo) || cleanText(invoice.number);
  const currency = cleanText(invoice.data && invoice.data.mena).toUpperCase() || "CZK";
  const amount = Math.abs(Number(invoice.castka != null ? invoice.castka : invoice.amount));
  const desc = cleanText((invoice.data && invoice.data.popis) || invoice.popis || invoice.description);
  const issued = date10(invoice.vystaveno);
  const due = date10(invoice.splatnost || invoice.dueDate);
  const vs = variableSymbol(cislo);

  const supplierName = cleanText(profile.companyName) || cleanText(profile.ownerName);
  const supplierIco = cleanText(profile.ico);
  const supplierDic = cleanText(profile.dic);
  const supplierAddress = cleanText(profile.address);
  const iban = cleanText(profile.iban);

  const clientName = cleanText(client && (client.jmeno || client.name));
  const clientIco = cleanText(client && client.data && client.data.ico) || cleanText(client && client.ico);
  const clientDic = cleanText(client && client.data && client.data.dic) || cleanText(client && client.dic);
  const clientCity = cleanText(client && client.mesto);
  /* Adresa klienta: faktura bez adresy odberatele je formalne nekompletni.
     cte se z data.adresa nebo top-level adresa, mesto doplni zvlast. */
  const clientAddress = cleanText(client && client.data && client.data.adresa) || cleanText(client && client.adresa);

  const ops = [];
  /* pozice se pocitaji odspodu stranky; y roste nahoru. */
  const { line, lineRight, hline } = makeContentHelpers(ops);
  /* Akcentova paleta: tmavy slate navy pro hlavicky a pruvodci linky -
     premium tiskovy standard misto ciste cerno-bileho Word looku.
     rg = fill (text), RG = stroke (linkovani). */
  const setAccent = () => ops.push(PDF_ACCENT_RGB + " rg " + PDF_ACCENT_RGB + " RG");
  const setBody = () => ops.push("0 0 0 rg 0 0 0 RG");

  let y = PAGE_H - MARGIN;

  /* Hlavicka. */
  setAccent();
  line(MARGIN, y, 20, "FAKTURA" + (cislo ? " " + cislo : ""), "F2");
  y -= 16;
  line(MARGIN, y, 9, "Daňový doklad - vystaveno podle českého práva");
  setBody();
  y -= 24;

  /* Dodavatel / odberatel ve dvou sloupcich. */
  const col2x = MARGIN + 270;
  const blockStart = y;
  const party = (x, label, lines) => {
    let yy = blockStart;
    setAccent();
    line(x, yy, 9, label, "F2");
    setBody();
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
    clientAddress || clientCity,
    clientAddress && clientCity ? clientCity : "",
  ]);
  y = Math.min(supplierEnd, clientEnd) - 12;

  setAccent();
  hline(MARGIN, PAGE_W - MARGIN, y);
  setBody();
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

  /* Celkem - dominantni radek faktury: accent cara + vetsi sazba. Klient
     hleda castku jako prvni, vizualne ji proto zvedneme ze zbytku. */
  y += 4;
  setAccent();
  hline(MARGIN, PAGE_W - MARGIN, y);
  setBody();
  y -= 16;
  line(MARGIN, y, 13, "Celkem", "F2");
  lineRight(PAGE_W - MARGIN, y, 13, formatPdfAmount(amount) + " " + currency, "F2");
  y -= 28;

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

/* buildInvoicePdf(invoice, { profile, client, qrMatrix }) -> Uint8Array.
   qrMatrix je vystup generateQrMatrix z qr.js (2D pole 0/1); bez nej se QR
   na fakture nevykresli. */
export function buildInvoicePdf(invoice, { profile, client, qrMatrix } = {}) {
  if (!invoice || typeof invoice !== "object") {
    throw new Error("buildInvoicePdf: invoice object is required.");
  }
  const amount = Number(invoice.castka != null ? invoice.castka : invoice.amount);
  if (!cleanText(invoice.cislo) && !Number.isFinite(amount)) {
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

  return assembleSinglePagePdf(content);
}
