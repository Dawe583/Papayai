/* D110: kvartalni DPH souhrn pro platce DPH. Jen vystupni DPH z income
   plateb (jednodussi varianta - expense se ignoruje). Castky plateb jsou
   VCETNE DPH; zaklad a dph se dopocitaji ze sazby na platbe.
   Ciste funkce, zadny IO. */

import { amountInCzk } from "./invoiceCurrency.js";

const DEFAULT_SAEBA = 21;

function roundMoney(amount) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

/* Hranice kvartalu jako ISO datumy; zaplaceno platby urcuje kvartal. */
export function vatQuarterBounds(year, quarter) {
  const y = Number(year);
  const q = Number(quarter);
  const startMonth = (q - 1) * 3 + 1;
  const mm = String(startMonth).padStart(2, "0");
  const endDay = new Date(Date.UTC(y, startMonth + 2, 0)).getUTCDate();
  const endMonth = String(startMonth + 2).padStart(2, "0");
  return {
    from: `${y}-${mm}-01`,
    to: `${y}-${endMonth}-${String(endDay).padStart(2, "0")}`,
  };
}

/* Sazba DPH platby: data.dphSazba (kopie z faktury) ma prednost, pak
   top-level sazba; chybejici sazba = default 21 %. Sazba 0 = bez DPH. */
function paymentVatRate(p) {
  const data = p && p.data && typeof p.data === "object" ? p.data : {};
  const raw = data.dphSazba ?? p.sazba;
  if (raw === null || raw === undefined || raw === "") return DEFAULT_SAEBA;
  const rate = Number(raw);
  return Number.isFinite(rate) && rate >= 0 ? rate : DEFAULT_SAEBA;
}

/* Souhrn vystupni DPH za kvartal. FX platby se prevedou pres amountInCzk;
   null kurz = platba se preskoci (zadna ticha nula). */
export function vatQuarterlySummary(payments, year, quarter) {
  const { from, to } = vatQuarterBounds(year, quarter);
  const list = Array.isArray(payments) ? payments : [];
  const byRate = new Map();
  let zaklad = 0;
  let dph = 0;
  let paymentCount = 0;

  for (const p of list) {
    if (!p || typeof p !== "object" || p.smazano) continue;
    const data = p.data && typeof p.data === "object" ? p.data : {};
    const kind = data.typ || p.druh;
    if (kind === "expense") continue;
    const date = typeof p.zaplaceno === "string" ? p.zaplaceno.slice(0, 10) : "";
    if (date < from || date > to) continue;

    const amountCzk = amountInCzk({ castka: Math.abs(Number(p.castka ?? p.amount) || 0), mena: data.mena ?? p.mena, data, kurzCzk: p.kurzCzk });
    if (amountCzk === null || !Number.isFinite(amountCzk) || amountCzk <= 0) continue;

    const sazba = paymentVatRate(p);
    const base = roundMoney(amountCzk / (1 + sazba / 100));
    const vat = roundMoney(amountCzk - base);

    zaklad = roundMoney(zaklad + base);
    dph = roundMoney(dph + vat);
    paymentCount += 1;

    const bucket = byRate.get(sazba) || { sazba, zaklad: 0, dph: 0 };
    bucket.zaklad = roundMoney(bucket.zaklad + base);
    bucket.dph = roundMoney(bucket.dph + vat);
    byRate.set(sazba, bucket);
  }

  return {
    zaklad,
    dph,
    paymentCount,
    byRate: [...byRate.values()].sort((a, b) => b.sazba - a.sazba),
  };
}

/* D-w10: hlidani obratu k limitu povinne registrace DPH (2M CZK za 12 po
   sobe jdoucich mesicu). Rolling okno 12 mesicu zpet od today, NE kalendarni
   rok. Zapocte se jen zaplacene income platby v CZK pres amountInCzk. */

function shiftMonthsBack(isoDate, months) {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  /* orez na konec mesice pri preklopeni (31.1 -> 28/29.2 atd.) */
  const target = new Date(Date.UTC(y, m - 1 - months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

export function vatRegistrationWatch(payments, options = {}) {
  const today = typeof options.today === "string" ? options.today.slice(0, 10) : new Date().toISOString().slice(0, 10);
  const limitCzk = Number.isFinite(Number(options.limitCzk)) && Number(options.limitCzk) > 0 ? Number(options.limitCzk) : 2000000;
  const from = shiftMonthsBack(today, 12);
  const list = Array.isArray(payments) ? payments : [];

  let rolling = 0;
  for (const p of list) {
    if (!p || typeof p !== "object" || p.smazano) continue;
    const data = p.data && typeof p.data === "object" ? p.data : {};
    const kind = data.typ || p.druh;
    if (kind === "expense") continue;
    const date = typeof p.zaplaceno === "string" ? p.zaplaceno.slice(0, 10) : "";
    if (!date || date < from || date > today) continue;
    const amountCzk = amountInCzk({ castka: Math.abs(Number(p.castka ?? p.amount) || 0), mena: data.mena ?? p.mena, data, kurzCzk: p.kurzCzk });
    if (amountCzk === null || !Number.isFinite(amountCzk) || amountCzk <= 0) continue;
    rolling += amountCzk;
  }
  rolling = roundMoney(rolling);

  const percentUsed = Math.round((rolling / limitCzk) * 1000) / 10;
  const monthlyAvg = roundMoney(rolling / 12);

  let monthsToLimit = null;
  if (rolling < limitCzk && monthlyAvg > 0) {
    monthsToLimit = Math.round(((limitCzk - rolling) / monthlyAvg) * 10) / 10;
  }

  const status =
    rolling >= limitCzk ? "exceeded"
    : rolling >= limitCzk * 0.9 ? "critical"
    : rolling >= limitCzk * 0.8 ? "warning"
    : "ok";

  return { rollingTurnover: rolling, limitCzk, percentUsed, status, monthsToLimit, monthlyAvg };
}
