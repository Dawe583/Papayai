/* Weekly review digest: jedna obrazovka sumaru tydne pro pondelni rano.
   Ciste funkce nad existujicimi daty, zadne vymyslene hodnoty. Tyden =
   poslednich 7 dni vcetne today, predchozi tyden je 7 dni pred nim.
   Komentare cesky bez diakritiky, pouze ASCII znaky. */

import { amountInCzk } from "./invoiceCurrency.js";
import { invoiceAging } from "./finance.js";
import { localDate } from "./records.js";
import { jeKalendarniDatum, diffCalendarDays } from "./financeCore.js";

function text(hodnota) {
  return hodnota === null || hodnota === undefined ? "" : String(hodnota);
}

/* Envelope-safe cteni: nejprve r.data.<klic>, pak top-level klice. */
function field(rad, ...klice) {
  if (rad && rad.data && typeof rad.data === "object") {
    for (const klic of klice) {
      const hodnota = rad.data[klic];
      if (hodnota !== null && hodnota !== undefined && hodnota !== "") return hodnota;
    }
  }
  for (const klic of klice) {
    const hodnota = rad && rad[klic];
    if (hodnota !== null && hodnota !== undefined && hodnota !== "") return hodnota;
  }
  return "";
}

function datumIso(hodnota) {
  if (!hodnota) return "";
  const s = String(hodnota).slice(0, 10);
  return jeKalendarniDatum(s) ? s : "";
}

function posunDnu(isoDate, dnu) {
  const base = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) return "";
  base.setUTCDate(base.getUTCDate() + dnu);
  return base.toISOString().slice(0, 10);
}

function zaokrouhli(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/* Rozpoznani vydaje stejne jako finance.jeVydaj: typove sloupce,
   fallback zaporna castka. */
function jeVydaj(rad) {
  const typ = text(field(rad, "druh", "typ", "type", "kind")).toLowerCase();
  if (["expense", "out", "vydaj", "naklad", "debit"].includes(typ)) return true;
  if (["income", "in", "prijem", "credit"].includes(typ)) return false;
  return Number(field(rad, "castka", "amount")) < 0;
}

/* Efektivni zaznam pro amountInCzk: envelope zaznamy maji castku a menu
   v data, amountInCzk cte top-level s fallbackem do data pro menu/kurz. */
function platbaCzk(payment) {
  const shim = {
    ...payment,
    castka: payment.castka ?? (payment.data && payment.data.castka),
    amount: payment.amount ?? payment.castka ?? (payment.data && payment.data.castka),
  };
  return amountInCzk(shim);
}

function emailKlienta(client) {
  const primy = text(field(client, "email", "mail")).trim();
  if (primy) return primy;
  const kontakt = text(field(client, "contact", "kontakt"));
  const nalezeny = kontakt.match(/[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+/);
  return nalezeny ? nalezeny[0] : "";
}

function jmenoKlienta(client) {
  return text(field(client, "name", "jmeno")).trim();
}

function vOkne(datum, start, end) {
  return datum !== "" && datum >= start && datum <= end;
}

/* Posledni znamy kontakt s klientem: prijma platba nebo aktivita. Faktury
   se nepocitaji - vystaveni faktury je akce freelancera, ne klienta;
   zaplacena faktura se projevi jako prijma platba. Vraci ISO datum nebo "". */
function posledniKontaktKlienta(clientId, payments, activities) {
  let last = "";
  const zvaz = (datum) => {
    if (datum !== "" && datum > last) last = datum;
  };
  for (const p of payments) {
    if (!p || p.smazano) continue;
    if (String(field(p, "klient", "clientId")) !== clientId) continue;
    zvaz(datumIso(field(p, "zaplaceno", "datum", "date")));
  }
  for (const a of activities) {
    if (!a || a.smazano) continue;
    if (String(field(a, "klient", "clientId")) !== clientId) continue;
    zvaz(datumIso(field(a, "datum", "date", "kdy", "at", "createdAt")));
  }
  return last;
}

/* Winback kandidat: klient s emailem, jehoz posledni kontakt (platba,
   aktivita) je starsi 90+ dni nebo neexistuje vubec. Vraci serazeny seznam
   pro drill-down v dashboardu: nejdriv klienti bez jakehokoliv kontaktu,
   pak podle poctu tichych dni sestupne. daysSince null = zadny kontakt. */
function winbackKandidati(clients, payments, activities, today) {
  const list = [];
  for (const client of clients) {
    if (!client || client.smazano) continue;
    if (!emailKlienta(client)) continue;
    const id = String(client.id || "");
    if (!id) continue;
    const last = posledniKontaktKlienta(id, payments, activities);
    const days = last === "" ? null : diffCalendarDays(last, today);
    if (days === null && last !== "") continue; // nevalidni datum kontaktu
    if (days !== null && days < 90) continue;
    /* clientId davame ven syrove (nestringovane): Clients.jsx hleda
       inspectora pres striktni === nad raw id ze store. */
    list.push({
      clientId: client.id,
      name: jmenoKlienta(client) || id,
      lastContact: last,
      daysSince: days,
    });
  }
  /* Klient bez kontaktu vubec je nejdele ticho - tridime pred vsechny. */
  list.sort((a, b) => {
    const da = a.daysSince === null ? Infinity : a.daysSince;
    const db = b.daysSince === null ? Infinity : b.daysSince;
    if (da !== db) return da > db ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  return list;
}

/* Tydenni sumar: income s deltou, hodiny, faktury, aging, nadchazejici
   terminy, winback a naklady. Vsechna cisla realna, prazdna data jsou
   validni sumar s nulami. */
export function weeklyDigest(data, options = {}) {
  const zdroj = data && typeof data === "object" ? data : {};
  const dnes =
    options && options.today instanceof Date
      ? localDate(options.today)
      : datumIso(options && options.today);
  const weekEnd = dnes || localDate();
  const weekStart = posunDnu(weekEnd, -6);
  const prevStart = posunDnu(weekEnd, -13);
  const prevEnd = posunDnu(weekEnd, -7);
  const payments = Array.isArray(zdroj.payments) ? zdroj.payments : [];
  const invoices = Array.isArray(zdroj.invoices) ? zdroj.invoices : [];
  const jobs = Array.isArray(zdroj.jobs) ? zdroj.jobs : [];
  const clients = Array.isArray(zdroj.clients) ? zdroj.clients : [];
  const deadlines = Array.isArray(zdroj.deadlines) ? zdroj.deadlines : [];
  const activities = Array.isArray(zdroj.activities) ? zdroj.activities : [];

  const jobClientMap = new Map();
  for (const j of jobs) {
    if (!j || j.smazano || j.id == null) continue;
    const cid = String(field(j, "klient", "clientId") || "");
    if (cid) jobClientMap.set(String(j.id), cid);
  }
  /* Platba casto visi jen na fakture (payment.data.faktura), klienta primo
     nema. Resolvujeme invoice.klient s fallbackem invoice.zakazka -> job.klient. */
  const invoiceClientMap = new Map();
  for (const inv of invoices) {
    if (!inv || inv.smazano || inv.id == null) continue;
    const invClient = String(field(inv, "klient", "clientId") || "");
    const invJob = field(inv, "zakazka", "jobId");
    const cid = invClient || (invJob !== "" ? jobClientMap.get(String(invJob)) || "" : "");
    if (cid) invoiceClientMap.set(String(inv.id), cid);
  }
  /* Income a vydaje: prijmy rozdelene do tydnu, vydaje jen aktualni. */
  let incomeCurrent = 0;
  let incomePrevious = 0;
  let expensesWeek = 0;
  let biggestPayment = null; // { amount, clientId }
  for (const payment of payments) {
    if (!payment || payment.smazano) continue;
    const datum = datumIso(field(payment, "zaplaceno", "datum", "date", "paidAt"));
    const czk = platbaCzk(payment);
    if (czk === null) continue;
    const vydaj = jeVydaj(payment);
    if (vydaj) {
      if (vOkne(datum, weekStart, weekEnd)) expensesWeek += Math.abs(czk);
      continue;
    }
    if (vOkne(datum, weekStart, weekEnd)) {
      incomeCurrent += czk;
      if (!biggestPayment || czk > biggestPayment.amount) {
        /* Vazba pres zakazka->job.klient nebo data.faktura->invoice.klient
           (s fallbackem invoice.zakazka->job.klient), kdyz primy klient chybi. */
        const directClient = String(field(payment, "klient", "clientId") || "");
        const paymentJob = field(payment, "zakazka", "jobId");
        const viaJob = !directClient && paymentJob !== ""
          ? jobClientMap.get(String(paymentJob)) || ""
          : "";
        const paymentInv = field(payment, "faktura", "invoiceId");
        const viaInvoice = !directClient && !viaJob && paymentInv !== ""
          ? invoiceClientMap.get(String(paymentInv)) || ""
          : "";
        biggestPayment = { amount: czk, clientId: directClient || viaJob || viaInvoice };
      }
    } else if (vOkne(datum, prevStart, prevEnd)) {
      incomePrevious += czk;
    }
  }
  incomeCurrent = zaokrouhli(incomeCurrent);
  incomePrevious = zaokrouhli(incomePrevious);
  expensesWeek = zaokrouhli(expensesWeek);
  const deltaPct =
    incomePrevious > 0
      ? Math.round(((incomeCurrent - incomePrevious) / incomePrevious) * 1000) / 10
      : null;

  /* Hodiny ze sessions: datum ze session.start (fallback startedAt/savedAt). */
  let minutesWeek = 0;
  for (const job of jobs) {
    if (!job || job.smazano) continue;
    const sessions = job.data && Array.isArray(job.data.sessions) ? job.data.sessions : [];
    for (const session of sessions) {
      const minutes = Number(session && session.minutes);
      if (!Number.isFinite(minutes) || minutes <= 0) continue;
      const datum = datumIso(session && (session.start || session.startedAt || session.savedAt || session.at));
      if (vOkne(datum, weekStart, weekEnd)) minutesWeek += minutes;
    }
  }
  const hoursTracked = Math.round((minutesWeek / 60 + Number.EPSILON) * 10) / 10;

  /* Faktury: vystavene a zaplacene v tydnu podle vlastnich dat. */
  let invoicesSent = 0;
  let invoicesPaid = 0;
  for (const inv of invoices) {
    if (!inv || inv.smazano) continue;
    const vystaveno = datumIso(field(inv, "vystaveno", "issuedAt"));
    const zaplaceno = datumIso(field(inv, "zaplaceno", "paidAt"));
    if (vOkne(vystaveno, weekStart, weekEnd)) invoicesSent += 1;
    if (vOkne(zaplaceno, weekStart, weekEnd)) invoicesPaid += 1;
  }

  /* Aging k today: kolik je po splatnosti prave ted. */
  const aging = invoiceAging(invoices, weekEnd, payments);
  const overdue = {
    count: aging.overdueCount || 0,
    amount: zaokrouhli(aging.overdueAmount || 0),
  };

  /* Nadchazejici terminy: pristich 7 dni vcetne dneska, nehotove. */
  const limitEnd = posunDnu(weekEnd, 7);
  const upcomingDeadlines = deadlines
    .filter((d) => {
      if (!d || d.smazano || d.hotovo) return false;
      const datum = datumIso(field(d, "deadline", "termin", "dueDate"));
      return vOkne(datum, weekEnd, limitEnd);
    })
    .map((d) => {
      const datum = datumIso(field(d, "deadline", "termin", "dueDate"));
      return {
        text: text(field(d, "text", "nazev", "title", "ukol")).trim() || "Untitled deadline",
        datum,
        daysUntil: diffCalendarDays(weekEnd, datum),
      };
    })
    .sort((a, b) => a.datum.localeCompare(b.datum));

  const winbackList = winbackKandidati(clients, payments, activities, weekEnd);
  const winbackCount = winbackList.length;

  /* Top client: nejvetsi income platba tydne, jmeno klienta nebo id. */
  let topClient = null;
  if (biggestPayment) {
    const client = clients.find(
      (c) => c && !c.smazano && String(c.id || "") === biggestPayment.clientId
    );
    const name = client
      ? jmenoKlienta(client) || biggestPayment.clientId
      : biggestPayment.clientId || "Unknown client";
    topClient = { name, amount: zaokrouhli(biggestPayment.amount) };
  }

  return {
    weekStart,
    weekEnd,
    income: { current: incomeCurrent, previous: incomePrevious, deltaPct },
    hoursTracked,
    invoicesSent,
    invoicesPaid,
    overdue,
    upcomingDeadlines,
    winbackCount,
    winbackList,
    expensesWeek,
    topClient,
  };
}
