/* PDF generator cenovych nabidek (proposals) nad sdilenym enginem
   pdfEngine.js. Jednostrankovy A4 dokument: titulek, dodavatel z company
   profilu, klient, castka v CZK, platnost, poznamka, datum vystaveni.
   Zadne QR - nabidka se neplati. Komentare cesky bez diakritiky, ASCII. */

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
import { localDate } from "./records.js";

const MARGIN = 56;

function buildContentStream({ proposal, profile, client, issued }) {
  const title = cleanText(proposal.nazev) || "Nabidka";
  const amount = Math.abs(Number(proposal.castka));
  const validity = date10(proposal.platnost);
  const note = cleanText(proposal.poznamka);

  const supplierName = cleanText(profile.companyName) || cleanText(profile.ownerName);
  const supplierIco = cleanText(profile.ico);
  const supplierDic = cleanText(profile.dic);
  const supplierAddress = cleanText(profile.address);
  const supplierEmail = cleanText(profile.email);

  const clientName = cleanText(client && (client.jmeno || client.name)) || cleanText(proposal.klient);
  /* B2B nabidka bez identifikace klienta je formalne slabo uctenka - ICO/DIC
     a adresa stejne jako faktura (parity fix, invoicePdf je vzor). */
  const clientIco = cleanText(client && client.data && client.data.ico) || cleanText(client && client.ico);
  const clientDic = cleanText(client && client.data && client.data.dic) || cleanText(client && client.dic);
  const clientAddress = cleanText(client && client.data && client.data.adresa) || cleanText(client && client.adresa);
  const clientCity = cleanText(client && client.mesto);

  const ops = [];
  const { line, lineRight, hline } = makeContentHelpers(ops);
  const setAccent = () => ops.push(PDF_ACCENT_RGB + " rg " + PDF_ACCENT_RGB + " RG");
  const setBody = () => ops.push("0 0 0 rg 0 0 0 RG");

  let y = PAGE_H - MARGIN;

  /* Hlavicka: anglicky dokumentni titulek (klient-facing export), nazev
     nabidky primo pod nim. */
  setAccent();
  line(MARGIN, y, 20, "Price quote", "F2");
  setBody();
  y -= 18;
  const maxTitleChars = 60;
  const shortTitle = title.length > maxTitleChars ? title.slice(0, maxTitleChars - 1) + "." : title;
  line(MARGIN, y, 13, shortTitle, "F2");
  y -= 22;

  /* Dodavatel / klient ve dvou sloupcich, stejny rytmus jako faktura. */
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
    supplierEmail ? "E-mail: " + supplierEmail : "",
  ]);
  const clientEnd = party(col2x, "Klient", [
    clientName,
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

  /* Meta data nabidky. */
  const meta = [
    ["Vystaveno", issued || "-"],
    ["Platnost do", validity || "-"],
  ];
  for (const [label, val] of meta) {
    line(MARGIN, y, 10, label + ":  " + val);
    y -= 14;
  }
  y -= 10;

  /* Castka jako hlavni radek - jedina polozka nabidky. */
  hline(MARGIN, PAGE_W - MARGIN, y);
  y -= 16;
  line(MARGIN, y, 9, "Popis", "F2");
  lineRight(PAGE_W - MARGIN, y, 9, "Částka CZK", "F2");
  y -= 6;
  hline(MARGIN, PAGE_W - MARGIN, y);
  y -= 16;
  const maxDescChars = 78;
  const shortDesc = title.length > maxDescChars ? title.slice(0, maxDescChars - 1) + "." : title;
  line(MARGIN, y, 10, shortDesc);
  lineRight(PAGE_W - MARGIN, y, 10, formatPdfAmount(amount));
  y -= 8;
  hline(MARGIN, PAGE_W - MARGIN, y);
  y -= 20;

  y += 4;
  setAccent();
  hline(MARGIN, PAGE_W - MARGIN, y);
  setBody();
  y -= 16;
  line(MARGIN, y, 13, "Celkem", "F2");
  lineRight(PAGE_W - MARGIN, y, 13, formatPdfAmount(amount) + " CZK", "F2");
  y -= 26;

  /* Poznamka: jednoduchy zalomeny odstavec, max 6 radku aby se vesla
     na jednu stranku. Zalamovani po slovech na sirku textu. */
  if (note) {
    line(MARGIN, y, 9, "Poznámka", "F2");
    y -= 14;
    const words = note.split(/\s+/).filter(Boolean);
    const maxChars = 95;
    const rows = [];
    let row = "";
    for (const w of words) {
      const next = row ? row + " " + w : w;
      if (next.length > maxChars && row) {
        rows.push(row);
        row = w;
      } else {
        row = next;
      }
      if (rows.length >= 6) break;
    }
    if (row && rows.length < 6) rows.push(row);
    for (const r of rows) {
      line(MARGIN, y, 9, r);
      y -= 13;
    }
    y -= 8;
  }

  /* Paticka: cenova nabidka neni danovy doklad. */
  line(MARGIN, 90, 9, "Tento dokument není daňovým dokladem.");
  line(MARGIN, 72, 8, "Vygenerováno aplikací Papayai");

  return ops.join("\n") + "\n";
}

/* buildProposalPdf(proposal, { profile, client }) -> Uint8Array.
   proposal: nazev, castka, platnost, poznamka, klient (jmeno fallback).
   profile: company profil z readCompanyProfile. client je optional -
   klient se jinak bere z proposal.klient jako plaintext jmeno. */
export function buildProposalPdf(proposal, { profile, client } = {}) {
  if (!proposal || typeof proposal !== "object") {
    throw new Error("buildProposalPdf: proposal object is required.");
  }
  if (!cleanText(proposal.nazev)) {
    throw new Error("buildProposalPdf: proposal needs a title (nazev).");
  }
  const amount = Number(proposal.castka);
  if (!Number.isFinite(amount)) {
    throw new Error("buildProposalPdf: proposal amount must be a finite number.");
  }

  /* Datum vystaveni je den generovani - nabidka nema persistovane vystaveno,
     vznikla az stazenim PDF. */
  const issued = localDate();

  const content = buildContentStream({
    proposal,
    profile: profile || {},
    client: client || null,
    issued,
  });

  return assembleSinglePagePdf(content);
}
