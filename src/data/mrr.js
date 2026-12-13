/* Vlna 23 - MRR: monthly recurring revenue jako metrika stability prijmu.
   Dva zdroje: formalni contracts (retainery) a organic repeat klienti
   (2+ zaplacene faktury za posledni 3 mesice bez contractu). Dedupe:
   klient s aktivnim contractem se do organic nepocita - jinak dvoji
   pocitani tehoz prijmu. */
import { normalizeContract } from "./growth.js";
import { jeVydaj, parseUtcDate } from "./financeCore.js";
import { amountInCzk, isCreditNote, paymentAmountCzk } from "./invoiceCurrency.js";
import { localDate } from "./records.js";

function mesicPred(isoDatum, months) {
  const d = parseUtcDate(isoDatum);
  if (!d) return "";
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() - months + 1, 0);
  d.setUTCDate(Math.min(day, d.getUTCDate()));
  return d.toISOString().slice(0, 10);
}

function monthlyValue(cyklus, castka) {
  if (cyklus === "monthly") return castka;
  if (cyklus === "quarterly") return castka / 3;
  if (cyklus === "yearly") return castka / 12;
  return 0;
}

export function mrrAnalysis(invoices, contracts, payments, options = {}) {
  const today = String(options.today || localDate()).slice(0, 10);
  const invoiceList = Array.isArray(invoices) ? invoices : [];
  const contractList = Array.isArray(contracts) ? contracts : [];
  const paymentList = Array.isArray(payments) ? payments : [];

  /* Contract MRR: aktivni recurring smlouvy normalizovane na mesic. */
  const contractClients = new Set();
  const topContracts = [];
  let contractMrr = 0;
  let contractCount = 0;
  for (const raw of contractList) {
    if (!raw || raw.smazano) continue;
    const norm = normalizeContract(raw);
    if (!norm) continue;
    if (norm.stav !== "active") continue;
    if (norm.cyklus === "one-off") continue;
    const monthly = monthlyValue(norm.cyklus, norm.castka);
    if (!(monthly > 0)) continue;
    contractMrr += monthly;
    contractCount += 1;
    if (norm.klient) contractClients.add(String(norm.klient));
    const clientNameLookup = typeof options.clientName === "function" ? options.clientName : null;
    const resolvedName = clientNameLookup && norm.klient ? clientNameLookup(norm.klient) : null;
    /* Nazev smlouvy ma prednost; pak resolvovane jmeno klienta z kolekce; az nakonec
       surove id - jinak UI ukazuje "c4"/"c2" misto jmen (audit vlna 24). */
    topContracts.push({ clientId: norm.klient, clientName: norm.nazev || resolvedName || norm.klient || "Contract", monthlyValue: Math.round(monthly) });
  }
  contractMrr = Math.round(contractMrr);
  topContracts.sort((a, b) => b.monthlyValue - a.monthlyValue);

  /* Organic MRR: klienti bez contractu s 2+ zaplacenymi fakturami v poslednich
     3 mesicich - opakovany prijem bez formalniho retaineru. Prumer za 3 mesice. */
  const window3 = mesicPred(today, 3);
  const byClient = new Map();
  for (const inv of invoiceList) {
    if (!inv || inv.smazano || isCreditNote(inv)) continue;
    const env = inv.data || inv;
    const cid = inv.klient || env.klient;
    if (!cid || contractClients.has(String(cid))) continue;
    const zaplaceno = String(env.zaplaceno || inv.zaplaceno || "").slice(0, 10);
    if (!zaplaceno || zaplaceno < window3 || zaplaceno > today) continue;
    const castka = amountInCzk(inv);
    if (castka === null || castka <= 0) continue;
    const key = String(cid);
    const bucket = byClient.get(key) || { count: 0, total: 0 };
    bucket.count += 1;
    bucket.total += castka;
    byClient.set(key, bucket);
  }
  let organicMrr = 0;
  let organicClientCount = 0;
  for (const { count, total } of byClient.values()) {
    if (count < 2) continue;
    organicMrr += total / 3;
    organicClientCount += 1;
  }
  organicMrr = Math.round(organicMrr);

  const totalMrr = contractMrr + organicMrr;

  /* Stability score: totalMrr vs avg monthly income za 12 mesicu z payments.
     Fallback na zaplacene faktury kdyz payments prazdne - stejny pattern
     jako currencyExposureAnalysis, zadne dvoji pocitani. */
  const window12 = mesicPred(today, 12);
  let incomeTotal = 0;
  let hasPayments = false;
  for (const p of paymentList) {
    if (!p || p.smazano || jeVydaj(p)) continue;
    const env = p.data || {};
    const datum = String(p.zaplaceno || env.zaplaceno || p.datum || env.datum || "").slice(0, 10);
    if (!datum || datum < window12 || datum > today) continue;
    const castka = paymentAmountCzk(p);
    if (castka === null || castka <= 0) continue;
    incomeTotal += castka;
    hasPayments = true;
  }
  if (!hasPayments) {
    for (const inv of invoiceList) {
      if (!inv || inv.smazano) continue;
      const env = inv.data || inv;
      const zaplaceno = String(env.zaplaceno || inv.zaplaceno || "").slice(0, 10);
      if (!zaplaceno || zaplaceno < window12 || zaplaceno > today) continue;
      const castka = amountInCzk(inv);
      if (castka !== null) incomeTotal += isCreditNote(inv) ? -Math.abs(castka) : castka;
    }
  }
  const avgMonthlyIncome = incomeTotal / 12;
  const stabilityScore = avgMonthlyIncome > 0
    ? Math.round((totalMrr / avgMonthlyIncome) * 100) / 100
    : 0;

  /* Growth: srovnani organic+contract zakladny je vypocetne narocne zpetne;
     jako proxy: MRR share trend nechavame na dalsi iteraci - growthPct null. */
  return {
    totalMrr,
    contractMrr,
    organicMrr,
    contractCount,
    organicClientCount,
    growthPct: null,
    stabilityScore: Math.min(1, stabilityScore),
    topContracts: topContracts.slice(0, 5),
  };
}
