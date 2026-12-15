import { jeVydaj } from "./financeCore.js";

/* Velikost platby bez smeru. Zamceny ekvivalent muze byt zaporny.
   Bez dolozeneho prepoctu cizi meny neni korunova castka znama. */
export function paymentAmountCzk(payment) {
  const locked = payment?.data?.castkaCzk;
  if (Number.isFinite(locked)) return Math.abs(locked);
  const amount = amountInCzk(payment);
  return amount === null ? null : Math.abs(amount);
}

export const SUPPORTED_CURRENCIES = new Set(["CZK", "EUR", "USD"]);

export function normalizeInvoiceCurrency(value) {
  const code = String(value ?? "CZK").trim().toUpperCase();
  return SUPPORTED_CURRENCIES.has(code) ? code : "CZK";
}

function validDate(value) {
  const date = String(value || "");
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return false;
  const parsed = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return parsed.toISOString().slice(0, 10) === date;
}

/* Zachova dolozeny kurz k datu; pro CZK je kurz presne 1. */
export function lockInvoiceFx(invoice, quote) {
  const amount = Number(invoice && invoice.castka);
  const rawCurrency = String(invoice && invoice.mena || "CZK").trim().toUpperCase();
  if (!SUPPORTED_CURRENCIES.has(rawCurrency)) return null;
  const currency = rawCurrency;
  const rate = Number(quote && quote.rate);
  const date = String(quote && quote.date || "");
  const forDate = String(quote && (quote.forDate || quote.date) || "");
  if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(rate) || rate <= 0 || !validDate(date) || !validDate(forDate)) return null;
  if (currency === "CZK" && rate !== 1) return null;
  const castkaCzk = Math.round((amount * rate + Number.EPSILON) * 100) / 100;
  if (!Number.isFinite(castkaCzk)) return null;
  return { mena: currency, kurzDatum: date, kurzProDatum: forDate, kurzCzk: rate, castkaCzk };
}

/* Nezamenuje chybejici FX kurz za nulu; znaminko plateb zachova. */
export function amountInCzk(record) {
  if (!record || typeof record !== "object") return null;
  const rawAmount = Number(record.castka ?? record.amount ?? record.data?.castka ?? record.data?.amount);
  if (!Number.isFinite(rawAmount)) return null;
  const data = record.data && typeof record.data === "object" ? record.data : {};
  const rawCurrency = data.mena ?? record.mena;
  if (rawCurrency != null && String(rawCurrency).trim() !== "" && !SUPPORTED_CURRENCIES.has(String(rawCurrency).trim().toUpperCase())) return null;
  const currency = normalizeInvoiceCurrency(rawCurrency);
  if (currency === "CZK") return rawAmount;
  const rate = Number(data.kurzCzk ?? record.kurzCzk);
  /* Chybejici kurzDatum uz konverzi neblokuje: platny kurz je lepsi odhad
     nez zadna konverze (jinak zaznam tise zmizi z financnich souctu).
     Datum je data-quality udaj, ne podminka prepoctu (review domain low). */
  if (!Number.isFinite(rate) || rate <= 0) return null;
  const converted = Math.round((Math.abs(rawAmount) * rate + Number.EPSILON) * 100) / 100;
  return Number.isFinite(converted) ? Math.sign(rawAmount) * converted : null;
}

export function outstandingInvoiceInCzk(invoice, payments = [], invoices = []) {
  const gross = amountInCzk(invoice);
  if (gross === null || gross <= 0) return gross;
  const invoiceId = String(invoice && invoice.id || "");
  const invoiceNumber = String(invoice && invoice.cislo || "");
  const invoiceData = invoice && invoice.data && typeof invoice.data === "object" ? invoice.data : {};
  const invoiceCurrency = normalizeInvoiceCurrency(invoiceData.mena ?? (invoice && invoice.mena));
  const invoiceRate = Number(invoiceData.kurzCzk ?? (invoice && invoice.kurzCzk));
  const rate = invoiceCurrency === "CZK" ? 1 : invoiceRate;
  const credited = creditNotesTotalFor(invoice, invoices) * rate;
  const linked = (Array.isArray(payments) ? payments : []).reduce((total, payment) => {
    if (!payment || payment.smazano) return total;
    const paymentData = payment.data && typeof payment.data === "object" ? payment.data : {};
    if (paymentData.noInvoiceLink) return total;
    const matches = paymentData.faktura != null && String(paymentData.faktura) !== ""
      ? Boolean(invoiceId && String(paymentData.faktura) === invoiceId)
      : Boolean(invoiceNumber && String(paymentData.importReference || payment.cislo || "") === invoiceNumber);
    if (!matches) return total;
    const direction = jeVydaj(payment) ? -1 : 1;
    const paymentCurrency = String(paymentData.mena || payment.mena || "CZK").trim().toUpperCase();
    const amount = Math.abs(Number(payment.castka ?? payment.amount));
    if (!Number.isFinite(amount)) return total;
    if (paymentCurrency === invoiceCurrency) {
      return total + direction * amount * rate;
    }
    const converted = paymentAmountCzk(payment);
    return converted === null ? total : total + direction * converted;
  }, 0);
  return Math.max(0, Math.round((gross - credited - linked + Number.EPSILON) * 100) / 100);
}

/* Suma aktivnich dobropisu navazanych na fakturu (data.creditNoteFor).
   Leaf implementace sdilena bankReconciliation i finance - finance.js
   importuje bankReconciliation, zpetna hrana by vytvorila cyklus.
   Znamenko creditu se ignoruje: odecita se absolutni hodnota, protoze
   legacy/import data nemaji zapornou castku konzistentne. */
export function creditNotesTotalFor(invoice, invoices = []) {
  if (!invoice || invoice.id === undefined || invoice.id === null) return 0;
  let credited = 0;
  for (const cn of Array.isArray(invoices) ? invoices : []) {
    if (!cn || cn.smazano) continue;
    const link = (cn.data && cn.data.creditNoteFor) || cn.creditNoteFor;
    if (link !== invoice.id) continue;
    const value = Math.abs(Number((cn.data && (cn.data.castka ?? cn.data.amount)) ?? (cn.castka ?? cn.amount)) || 0);
    if (Number.isFinite(value)) credited += value;
  }
  return Math.round(credited * 100) / 100;
}

/* Faktura je dobropis (credit note) navazany na jinou fakturu. */
export function isCreditNote(record) {
  if (!record || typeof record !== "object") return false;
  const link = (record.data && record.data.creditNoteFor) || record.creditNoteFor;
  return link !== undefined && link !== null && link !== "";
}
