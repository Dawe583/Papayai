/* D110 - cislovani faktur: serverova sekvence (dalsi_cislo_faktury) s offline
   fallbackem. Kanonicka rada: "2026/004" pro faktury, "ZAL 2026/004" pro
   zalohy. Fallback scanuje existujici faktury a vezme max+1 v rade aktualniho
   roku - pro single-user offline praci bezpecne, pri sync zpet online se
   serverova rada dorovna sama (cislo neni unique sloupec, kolize je jen
   kosmeticka a uzivatel ji muze rucne prepsat). */

/* DOB rada pro dobropisy: vlastni sekvence podle ceske praxe, oddelena od
   beznych faktur i zaloh. parseInvoiceNumberSeries vraci credit priznak. */
const SERIES_RE = /^(ZAL |DOB )?(\d{4})\/(\d{3,})$/;

/* Rozparsovani kanonickeho cisla. Vraci {deposit, year, seq} nebo null pro
   cokoliv mimo kanonickou radu (ruzne rucni formaty se do rady nepocitaji). */
export function parseInvoiceNumberSeries(cislo) {
  if (typeof cislo !== "string") return null;
  const m = SERIES_RE.exec(cislo.trim());
  if (!m) return null;
  return {
    deposit: m[1] === "ZAL ",
    credit: m[1] === "DOB ",
    year: Number(m[2]),
    seq: Number(m[3]),
  };
}

function padSeq(seq) {
  const digits = String(seq);
  return digits.padStart(Math.max(3, digits.length), "0");
}

/* Dalsi lokalne odhadnute cislo v rade daneho roku. Scanuje jen ne-smazane
   faktury; deposit rada je oddelena od bezne. */
export function nextLocalInvoiceNumber(invoices, { deposit = false, credit = false, year } = {}) {
  const list = Array.isArray(invoices) ? invoices : [];
  const targetYear = Number.isFinite(year) ? year : new Date().getFullYear();
  let max = 0;
  for (const row of list) {
    if (!row || row.smazano) continue;
    const parsed = parseInvoiceNumberSeries(row.cislo);
    if (!parsed || parsed.deposit !== deposit || Boolean(parsed.credit) !== Boolean(credit) || parsed.year !== targetYear) continue;
    if (parsed.seq > max) max = parsed.seq;
  }
  const next = padSeq(max + 1);
  const prefix = credit ? "DOB " : deposit ? "ZAL " : "";
  return prefix + targetYear + "/" + next;
}

/* Vygenerovani cisla pro novou fakturu. fetchServer je injektovana async funkce
   vracejici serverove cislo (RPC dalsi_cislo_faktury/zalohy) nebo null/throw
   pri offline/neautentizovanem stavu. Server ma prednost; fallback je lokalni
   scan - jedina autorita pri offline praci. */
export async function resolveNextInvoiceNumber(invoices, { deposit = false, credit = false, year, fetchServer } = {}) {
  if (typeof fetchServer === "function") {
    try {
      const serverNumber = await fetchServer();
      /* Serverova hodnota se akceptuje jen kdyz je v kanonicke rade -
         nepredpokladany format by uzivatele zmatl. */
      if (typeof serverNumber === "string" && parseInvoiceNumberSeries(serverNumber) !== null) {
        return serverNumber;
      }
    } catch {
      /* Offline nebo bez prav - fallback pokrýva. */
    }
  }
  return nextLocalInvoiceNumber(invoices, { deposit, credit, year });
}
