/* D110 - recurring faktury z retainer smluv. Cista domenova logika:
   aktivni smlouva s cyklem monthly/yearly produkuje fakturacni periody
   kotvene na den zacatku. Potvrzovaci flow: uzivatel v Cash vidi frontu
   due periodu a explicitne vytvori fakturu; nic se negeneruje automaticky. */

import { normalizeContract } from "./growth.js";
import { localDate } from "./records.js";
import { nextLocalInvoiceNumber, parseInvoiceNumberSeries } from "./invoiceNumbering.js";

const MS_PER_DAY = 86400000;

function pad2(n) {
  return String(n).padStart(2, "0");
}

function toYmd(d) {
  return d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate());
}

function parseYmd(s) {
  if (typeof s !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s.trim());
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return Number.isNaN(d.getTime()) ? null : d;
}

function daysInUtcMonth(year, monthIndex) {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

/* Posun o jednu periodu (monthly/yearly) se zachovanim dne v mesici;
   prekroceni konce mesice se clampuje (31.1 -> 28.2, stejne jako u subscriptions). */
function advancePeriod(date, cyklus) {
  const step = cyklus === "yearly" ? 12 : 1;
  const totalMonths = date.getUTCFullYear() * 12 + date.getUTCMonth() + step;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = totalMonths % 12;
  const day = Math.min(date.getUTCDate(), daysInUtcMonth(targetYear, targetMonth));
  return new Date(Date.UTC(targetYear, targetMonth, day));
}

/* Fakturacni periody jedne smlouvy splatne do today (vcetne).
   Pravidla:
   - jen active smlouvy s monthly/yearly cyklem a castkou > 0 a zacatkem
   - periody zacinaji na zacatku (kotva), pokracuji krokem cyklu
   - konec smlouvy periody usekne (perioda po konci se negeneruje)
   - data.posledniFakturace (YYYY-MM-DD) preskoci periody <= te hodnote
   Vraci pole { period: 'YYYY-MM-DD' } serazene vzestupne, max 12 zpetnych. */
export function contractDuePeriods(contract, today = localDate()) {
  const norm = normalizeContract(contract);
  if (!norm) return [];
  if (norm.stav !== "active" || norm.cyklus === "one-off") return [];
  if (!(norm.castka > 0)) return [];
  const start = parseYmd(norm.zacatek);
  if (!start) return [];
  const todayDate = parseYmd(today);
  if (!todayDate) return [];
  const end = parseYmd(norm.konec);
  const lastBilled = parseYmd(norm.data && norm.data.posledniFakturace);

  /* Anchor-based iterace: kazda perioda se pocita z originalniho zacatku.
     Advance z clampnuteho data (31.1 -> 28.2) by zanesl drift do vsech
     dalsich period (stejny princip jako oprava subscriptions drift). */
  const periods = [];
  let guard = 0;
  let cursor = start;
  while (cursor.getTime() <= todayDate.getTime() && guard < 600) {
    guard += 1;
    if (end && cursor.getTime() > end.getTime()) break;
    if (!lastBilled || cursor.getTime() > lastBilled.getTime()) {
      periods.push({ period: toYmd(cursor) });
    }
    let next = advancePeriod(cursor, norm.cyklus);
    /* Clamp zpusobil ztratu dne (28.2 + mesic = 28.3): vratit zpet na
       anchorovany den, pokud cilovy mesic unese. */
    const anchorDay = start.getUTCDate();
    if (cursor.getUTCDate() !== anchorDay) {
      const dim = daysInUtcMonth(next.getUTCFullYear(), next.getUTCMonth());
      if (anchorDay <= dim) {
        next = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth(), anchorDay));
      }
    }
    cursor = next;
  }
  /* Max 12 zpetnych period - starsi backlog se nevali na uzivatele najednou;
     po zpracovani prvnich 12 se dalsi objevi (posledniFakturace se posouva). */
  return periods.slice(-12);
}

/* Fronta recurring faktur napric smlouvami. Polozka: co je potreba
   zafakturovat, vcetne bucketu overdue/due (stejny model jako follow-up). */
export function recurringInvoiceQueue(contracts, today = localDate()) {
  const list = Array.isArray(contracts) ? contracts : [];
  const todayDate = parseYmd(today);
  const out = [];
  for (const contract of list) {
    if (!contract || contract.smazano) continue;
    const norm = normalizeContract(contract);
    if (!norm) continue;
    const due = contractDuePeriods(contract, today);
    for (const item of due) {
      const periodDate = parseYmd(item.period);
      const ageDays = todayDate && periodDate
        ? Math.round((todayDate.getTime() - periodDate.getTime()) / MS_PER_DAY)
        : 0;
      out.push({
        contractId: norm.id,
        nazev: norm.nazev,
        klient: norm.klient,
        castka: norm.castka,
        cyklus: norm.cyklus,
        period: item.period,
        ageDays,
        bucket: ageDays > 0 ? "overdue" : "due",
      });
    }
  }
  out.sort((a, b) => (a.period < b.period ? -1 : a.period > b.period ? 1 : 0));
  return out;
}

/* Payload nove faktury za periodu. Cislo doplnuje invoiceNumbering vrstva,
   splatnost defaultuje +14 dnu od vystaveni (bezny cesky standard). */
export function buildRecurringInvoice(item, { cislo = null, today = localDate() } = {}) {
  if (!item || !item.contractId) return null;
  const issued = parseYmd(today) || new Date();
  const dueDate = new Date(issued.getTime() + 14 * MS_PER_DAY);
  return {
    cislo,
    popis: (item.nazev || "Retainer") + " - " + item.period.slice(0, 7),
    klient: item.klient,
    zakazka: null,
    castka: item.castka,
    stav: "unpaid",
    vystaveno: today,
    splatnost: toYmd(dueDate),
    zaplaceno: null,
    data: {
      recurringFromContract: item.contractId,
      recurringPeriod: item.period,
    },
  };
}
/* Inkrementace kanonickeho cisla faktury v rade (2026/004 -> 2026/005).
   Vraci null pro cokoliv mimo kanonickou radu - batch pak zustane na
   zadanem/prvnim cisle a kolidujici cisla si uzivatel presepise rucne. */
function incrementInvoiceNumber(cislo) {
  const parsed = parseInvoiceNumberSeries(cislo);
  if (!parsed || parsed.deposit || parsed.credit) return null;
  return parsed.year + "/" + String(parsed.seq + 1).padStart(3, "0");
}

/* D110 batch: priprava payloadu pro celou frontu recurring faktur najednou.
   Cista funkce bez side-effectu - cislovani zacina bud od startCislo
   (pred-resolvovane serverove cislo ma prednost) nebo lokalnim scanem
   existujicich faktur, a v ramci davky se inkrementuje, protoze store
   snapshot se mezi vlozenimi neobnovi. Kazda faktura nese vazbu na smlouvu
   v data.contractId (a legacy recurringFromContract pro zpetnou kompatibilitu). */
export function processRecurringQueue(queue, contracts, { today = localDate(), startCislo = null, invoices = [] } = {}) {
  const items = Array.isArray(queue) ? queue : [];
  if (items.length === 0) return [];
  const year = (parseYmd(today) || new Date()).getUTCFullYear();
  let cislo = startCislo || nextLocalInvoiceNumber(invoices, { year });
  const out = [];
  for (const item of items) {
    if (!item || !item.contractId) continue;
    /* Castka a klient primarne ze smlouvy - item ve fronte je snapshot,
       smlouva muze byt novejsi autorita. */
    const contract = (Array.isArray(contracts) ? contracts : []).find((c) => c && c.id === item.contractId);
    const norm = contract ? normalizeContract(contract) : null;
    const enriched = norm
      ? { ...item, castka: norm.castka > 0 ? norm.castka : item.castka, klient: norm.klient || item.klient, nazev: norm.nazev || item.nazev }
      : item;
    const payload = buildRecurringInvoice(enriched, { cislo, today });
    if (!payload) continue;
    payload.data = { ...(payload.data || {}), contractId: item.contractId };
    out.push({ contractId: item.contractId, payload, label: payload.popis });
    const next = incrementInvoiceNumber(cislo);
    if (next) cislo = next;
  }
  return out;
}

/* Rozdeleni splatne fronty recurring faktur podle opt-in auto-issue na smlouve.
   Smlouvy se zapnutym autoIssue (v data.autoIssue nebo top-level autoIssue -
   import z JSON muze donest cokoliv) jdou do davky pres processRecurringQueue,
   zbytek zustane ve skipped pro rucni Issue all. Cista funkce. */
export function autoIssueDueInvoices(queue, contracts, { today = localDate(), startCislo = null, invoices = [] } = {}) {
  const items = Array.isArray(queue) ? queue : [];
  const list = Array.isArray(contracts) ? contracts : [];
  const auto = [];
  const skipped = [];
  for (const item of items) {
    if (!item || !item.contractId) continue;
    const contract = list.find((c) => c && c.id === item.contractId);
    const flag = contract ? Boolean((contract.data && contract.data.autoIssue) || contract.autoIssue) : false;
    if (flag) auto.push(item);
    else skipped.push(item);
  }
  const payloads = processRecurringQueue(auto, list, { today, startCislo, invoices });
  return { payloads, skipped };
}
