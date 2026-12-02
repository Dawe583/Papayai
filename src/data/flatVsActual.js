/* Vlna 27 R5#4 - porovnani pausalni dan vs bezne zdaneni (vydajovy pausal
   procentem nebo skutecne vydaje). Orientacni odhad pro rozhodnuti, NE
   danove poradenstvi - mezni pripady resi ucetni.

   Konstanty 2026 (overeno zivnostenskylist.cz / fakturoid 2026):
   - sleva na poplatnika 30 840 Kc/rok
   - dan z prijmu 15 % (23 % az nad 36x prumerna mzda - freelancerske
     prijmy do 2M ji nikdy nedosahnou, proto zjednodusene jen 15 %)
   - OSSZ/VZP sazby a minima ze socialHealth.js (single source)
   - vydajove pausaly: 80 % remeslna, 60 % ostatni zivnost (vychozi pro
     freelance vyvojare), 40 % jine podnikani, 30 % najem */

import { flatBandMonthlyCzk } from "./flatTax.js";
import { insuranceAdvanceEstimate } from "./socialHealth.js";

const INCOME_TAX_RATE = 0.15;
const TAXPAYER_DISCOUNT = 30840;
/* Vychozi pausal 60 % - ostatni zivnost, typicky freelance vyvoj/design.
   80 % plati jen remeslne zivnosti, ktere v appce nepredpokladame. */
const DEFAULT_EXPENSE_RATIO = 0.6;

function cislo(v) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

/* rocniZakladne(incomeCzk, expenseCzk, expenseRatio)
   Zaklad dane pro obe varianty beznaho zdaneni:
   - vydajovy pausal: income * (1 - ratio)
   - skutecne vydaje: income - expenseCzk
   Zisk nikdy nejde pod nulu (ztratu zde neodelisujeme - porovnani je
   pro rozhodnuti o rezimu, ne pro priznani). */
function zakladPausal(income, ratio) {
  return Math.max(0, income * (1 - ratio));
}
function zakladSkutecne(income, expenses) {
  return Math.max(0, income - expenses);
}

/* Rocni dan + odvody pro bezny rezim pri danem zakladu.
   Dan je max(0, 15% zakladu - sleva). Pojistne z insuranceAdvanceEstimate,
   ktery pocita minima hlavni cinnosti. */
function standardCost(zaklad, year) {
  const danPredSlevou = zaklad * INCOME_TAX_RATE;
  const dan = Math.max(0, danPredSlevou - TAXPAYER_DISCOUNT);
  const ins = insuranceAdvanceEstimate(zaklad, { year, isMainActivity: true });
  const ossz = ins && ins.ossz ? ins.ossz.annualEstimate : 0;
  const vzp = ins && ins.vzp ? ins.vzp.annualEstimate : 0;
  return { dan: Math.round(dan), ossz, vzp, total: Math.round(dan + ossz + vzp) };
}

/* flatVsActualComparison(payments, options)
   - payments: kolekce plateb (income i expenses za cilovy rok)
   - options.year: rok konstant (default aktualni)
   - options.expenseRatio: vydajovy pausal (default 0.6)
   Vraci null pri nulovych prijmech - neni co porovnavat.
   flatAnnualCzk: 12x mesicni zaloha aktivniho pasma (zvolene nebo povinne).
   Porovnani dav smysl jen v pausalnim rezimu (do 2M), nad limitem je
   flatCost null a verdict "not-eligible". */
export function flatVsActualComparison(payments = [], { year, expenseRatio = DEFAULT_EXPENSE_RATIO } = {}) {
  const rows = (Array.isArray(payments) ? payments : []).filter((p) => p && !p.smazano);
  const targetYear = String(year || new Date().getFullYear());
  const ratio = Number.isFinite(Number(expenseRatio)) && expenseRatio > 0 && expenseRatio < 1
    ? Number(expenseRatio)
    : DEFAULT_EXPENSE_RATIO;

  let income = 0;
  let expenses = 0;
  for (const p of rows) {
    const typ = String((p.druh || p.typ || p.type || p.kind || (p.data && p.data.typ) || "")).toLowerCase();
    const isExpense = ["expense", "out", "vydaj", "naklad", "debit"].includes(typ)
      || (!["income", "in", "prijem", "credit"].includes(typ) && Number(p.castka != null ? p.castka : p.amount) < 0);
    const datum = String(p.zaplaceno || p.datum || p.date || "").slice(0, 10);
    if (datum.slice(0, 4) !== targetYear) continue;
    const n = Math.abs(Number(p.data && typeof p.data.castkaCzk === "number" ? p.data.castkaCzk : (p.castka != null ? p.castka : p.amount)) || 0);
    if (isExpense) expenses += n;
    else income += n;
  }
  if (!(income > 0)) return null;

  const zakladP = zakladPausal(income, ratio);
  const zakladS = zakladSkutecne(income, expenses);
  const standardPausal = standardCost(zakladP, targetYear);
  const standardActual = standardCost(zakladS, targetYear);

  /* Pausalni dan: povinne pasmo z prijmu. Nad 2M null - rezim nepristupny. */
  const monthly = flatBandMonthlyCzk(
    income <= 1000000 ? 1 : income <= 1500000 ? 2 : income <= 2000000 ? 3 : null,
    targetYear
  );
  const flatAnnualCzk = monthly === null ? null : monthly * 12;

  /* Lepsi ze dvou beznych variant je mensi z pausalu/skutecnych - uzivatel
     muze svobodne zvolit vyhodnejsi evidenci vydaju. */
  const bestStandard = Math.min(standardPausal.total, standardActual.total);
  const bestStandardKind = standardPausal.total <= standardActual.total ? "flat-expense" : "actual-expense";

  let verdict = null;
  let savingCzk = null;
  if (flatAnnualCzk !== null) {
    savingCzk = bestStandard - flatAnnualCzk;
    verdict = savingCzk > 0 ? "flat-cheaper" : savingCzk < 0 ? "standard-cheaper" : "even";
  } else {
    verdict = "not-eligible";
  }

  return {
    year: targetYear,
    income: Math.round(income),
    actualExpenses: Math.round(expenses),
    expenseRatio: ratio,
    flatAnnualCzk,
    standard: {
      flatExpense: standardPausal,
      actualExpense: standardActual,
      bestTotalCzk: bestStandard,
      bestKind: bestStandardKind,
    },
    verdict,
    savingCzk,
  };
}
