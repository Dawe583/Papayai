/* Vlna 13 - PDF vypis pohybu klienta (statement) nad sdilenym PDF 1.4
   enginem (pdfEngine.js), inspirovano invoicePdf.js. Vypis je evidence
   faktur a uhrad klienta pro jeho ucetnictvi - neni to platebni dokument,
   proto bez QR platby. Jedna stranka A4, rows se pri preteceni zkrati. */

import {
  PDF_ACCENT_RGB,
  PAGE_W,
  PAGE_H,
  assembleSinglePagePdf,
  cleanText,
  formatPdfAmount,
  makeContentHelpers,
} from "./pdfEngine.js";

const MARGIN = 56;
/* Kolik pohybu se maximalne vejde na jednu stranku; zbytek se shrne. */
const MAX_MOVEMENTS = 26;

/* Z clientStatementRows (faktury klienta) posklada pohyby: faktura v den
   vystaveni zvysuje saldo, uhrada v den zaplaceni ho snizuje. Serazeno
   vzestupne podle data, u stejneho dne faktura pred platbou. */
function buildMovements(rows) {
  const moves = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row) continue;
    const amount = Number(row.castka_czk);
    if (!Number.isFinite(amount)) continue;
    const issued = cleanText(row.vystaveno).slice(0, 10);
    const paidDate = cleanText(row.zaplaceno).slice(0, 10);
    const label = cleanText(row.cislo) + (cleanText(row.zakazka) ? " - " + cleanText(row.zakazka) : "");
    if (issued) {
      moves.push({
        datum: issued,
        typ: "invoice",
        popis: label || "Faktura",
        castka: amount,
        order: 0,
      });
    }
    if (paidDate && amount > 0) {
      moves.push({
        datum: paidDate,
        typ: "payment",
        popis: "Uhrada " + cleanText(row.cislo),
        castka: -amount,
        order: 1,
      });
    }
  }
  moves.sort((a, b) => a.datum.localeCompare(b.datum) || a.order - b.order);
  return moves;
}

function buildContentStream({ client, rows, profile }) {
  const supplierName = cleanText(profile.companyName) || cleanText(profile.ownerName);
  const supplierIco = cleanText(profile.ico);
  const supplierDic = cleanText(profile.dic);

  const clientName = cleanText(client && (client.jmeno || client.name));
  const clientIco = cleanText(client && client.data && client.data.ico) || cleanText(client && client.ico);
  const clientDic = cleanText(client && client.data && client.data.dic) || cleanText(client && client.dic);
  const clientCity = cleanText(client && client.mesto);
  const clientAddress = cleanText(client && client.data && client.data.adresa) || cleanText(client && client.adresa);

  const movements = buildMovements(rows);
  const allDates = movements.map((m) => m.datum);
  const periodFrom = allDates.length > 0 ? allDates[0] : "";
  const periodTo = allDates.length > 0 ? allDates[allDates.length - 1] : "";

  let invoiceSum = 0;
  let paymentSum = 0;
  for (const m of movements) {
    if (m.typ === "invoice") invoiceSum += m.castka;
    else paymentSum += -m.castka;
  }
  const finalBalance = Math.round((invoiceSum - paymentSum) * 100) / 100;

  const ops = [];
  /* pozice se pocitaji odspodu stranky; y roste nahoru. */
  const { line, lineRight, hline } = makeContentHelpers(ops);
  const setAccent = () => ops.push(PDF_ACCENT_RGB + " rg " + PDF_ACCENT_RGB + " RG");
  const setBody = () => ops.push("0 0 0 rg 0 0 0 RG");

  let y = PAGE_H - MARGIN;

  /* Hlavicka. */
  setAccent();
  line(MARGIN, y, 20, "Výpis pohybů / Statement", "F2");
  y -= 16;
  line(MARGIN, y, 9, "Evidence faktur a uhrad klienta - není platební ani daňový doklad");
  setBody();
  y -= 24;

  /* Dodavatel / klient ve dvou sloupcich. */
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
    cleanText(profile.address),
  ]);
  const clientEnd = party(col2x, "Klient", [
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
  y -= 18;

  /* Obdobi vypisu z min/max data pohybu. */
  const period = periodFrom && periodTo
    ? "Období:  " + periodFrom + "  –  " + periodTo
    : "Období:  -";
  line(MARGIN, y, 10, period);
  y -= 20;

  /* Tabulka pohybu. */
  const xDate = MARGIN;
  const xType = MARGIN + 78;
  const xDesc = MARGIN + 138;
  const xAmount = PAGE_W - MARGIN - 90;
  const xBalance = PAGE_W - MARGIN;
  const maxDescChars = 44;

  hline(MARGIN, PAGE_W - MARGIN, y);
  y -= 15;
  line(xDate, y, 9, "Datum", "F2");
  line(xType, y, 9, "Typ", "F2");
  line(xDesc, y, 9, "Číslo / popis", "F2");
  lineRight(xAmount, y, 9, "Částka", "F2");
  lineRight(xBalance, y, 9, "Saldo", "F2");
  y -= 6;
  hline(MARGIN, PAGE_W - MARGIN, y);
  y -= 15;

  let balance = 0;
  const shown = movements.slice(0, MAX_MOVEMENTS);
  const hiddenCount = movements.length - shown.length;
  for (const m of shown) {
    balance = Math.round((balance + m.castka) * 100) / 100;
    line(xDate, y, 9, m.datum);
    line(xType, y, 9, m.typ === "invoice" ? "faktura" : "platba");
    const desc = m.popis.length > maxDescChars ? m.popis.slice(0, maxDescChars - 1) + "." : m.popis;
    line(xDesc, y, 9, desc);
    lineRight(xAmount, y, 9, formatPdfAmount(m.castka));
    lineRight(xBalance, y, 9, formatPdfAmount(balance));
    y -= 13;
  }
  if (movements.length === 0) {
    line(MARGIN, y, 9, "Žádné pohyby v evidenci.");
    y -= 13;
  }
  if (hiddenCount > 0) {
    line(MARGIN, y, 8, "+" + hiddenCount + " dalších pohybů (zkráceno, exportujte CSV pro plný výpis)");
    y -= 13;
  }
  /* Konecny zustatek musi odpovidat vsem pohybum, ne jen zobrazenym. */
  balance = finalBalance;

  y -= 4;
  hline(MARGIN, PAGE_W - MARGIN, y);
  y -= 18;

  /* Souhrn. */
  line(MARGIN, y, 10, "Faktury celkem");
  lineRight(xBalance, y, 10, formatPdfAmount(invoiceSum) + " CZK");
  y -= 14;
  line(MARGIN, y, 10, "Úhrady celkem");
  lineRight(xBalance, y, 10, formatPdfAmount(paymentSum) + " CZK");
  /* Accent cara nad zustatkem: 22pt mezera, cara 13pt nad baseline zustatku
     - musi vycist descenders radku uhrad i cap-height zustatku. */
  y -= 22;
  setAccent();
  hline(MARGIN, xBalance, y + 13);
  setBody();
  line(MARGIN, y, 13, "Konečný zůstatek", "F2");
  lineRight(xBalance, y, 13, formatPdfAmount(balance) + " CZK", "F2");

  /* Paticka. */
  line(MARGIN, 72, 8, "Vygenerováno aplikací Papayai");

  return ops.join("\n") + "\n";
}

/* buildStatementPdf(client, rows, profile, options) -> Uint8Array.
   rows jsou vystupem clientStatementRows z finance.js. */
export function buildStatementPdf(client, rows, profile, options = {}) {
  const content = buildContentStream({
    client: client || {},
    rows: Array.isArray(rows) ? rows : [],
    profile: profile || {},
    options: options || {},
  });
  return assembleSinglePagePdf(content);
}
