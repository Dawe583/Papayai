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
