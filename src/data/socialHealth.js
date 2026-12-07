/* D110 vlna 11 - orientacni zalohy OSSZ/VZP pro OSVC v danove evidenci
   (vydajovy pausal nebo skutecne vydaje - profit je vzdy prijmy minus vydaje).
   Konstanty 2026:
   - OSSZ sazba 29.2 % z 55 % zisku (CSSZ: nejnizsi vymerovaci zaklad je
     55 % danoveho zakladu); minimalni zaloha leden-cerven 5 720,
     cervenec-prosinec 5 005 Kc/mesic (CSSZ 2026). Minimalni rocni zaloha =
     vazeny prumer 6x5720 + 6x5005.
   - VZP sazba 13.5 % z 50 % zisku; minimalni zaloha 3 306 Kc/mesic pro 2026
     (VZP: 13.5 % z 50 % prumerne mzdy 48 967 Kc, zaokrouhleno nahoru).
   Vsechny vystupy jsou orientacni odhad, ne podklad pro platbu. */

const OSSZ_RATE = 0.292;
const VZP_RATE = 0.135;
/* Socialni pojisteni: 55 % danoveho zakladu (CSSZ). Zdravotni: 50 %. */
const OSSZ_BASE_RATIO = 0.55;
const VZP_BASE_RATIO = 0.5;

const INSURANCE_YEARS = {
  "2026": {
    /* Novela zpetne snizuje zalohu od cervence 2026 (verejny.cz 28. 11. 2026
       - oznaceno orientacni, overit). */
    osszMinMonthlyFirstHalf: 5720, // leden-cerven, orientacni
    osszMinMonthlySecondHalf: 5005, // cervenec-prosinec, orientacni
    vzpMinMonthly: 3306, // 2026, dle VZP
    /* Rozhodny zisk pro povinnost zaloh pri vedlejsi cinnosti - orientacni
       (~2,4x prumerna mzda rocne nezavisi, de facto ~108-111 tis. 2026). */
    osszSideDecisiveProfit: 111000, // orientacni, overit
  },
  /* Fallback pro nezname roky - konzervativne stejna cisla jako 2026. */
  fallback: {
    osszMinMonthlyFirstHalf: 5720,
    osszMinMonthlySecondHalf: 5005,
    vzpMinMonthly: 3306,
    osszSideDecisiveProfit: 111000,
  },
};

function tableForYear(year) {
  return INSURANCE_YEARS[String(year)] || INSURANCE_YEARS.fallback;
}

/* Zaokrouhleni na 2 desetinna mista - monthly minimum je vazeny prumer
   a muze vyjit x.5, odhad nepotrebuje halere. */
function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/* Mesicni minimum hlavni cinnosti je vazeny prumer obou pulroku; zalohy
   se plati kazdy mesic a prumer je nejrovnomernejsi orientacni cislo. */
function osszMinMonthlyWeighted(t) {
  return (t.osszMinMonthlyFirstHalf * 6 + t.osszMinMonthlySecondHalf * 6) / 12;
}

/* insuranceAdvanceEstimate(profitCzk, options)
   - profitCzk: prijmy minus vydaje za rok v CZK
   - options.monthsElapsed: kolik mesicu roku uz ubehlo (vystupni echo,
     odhad je zjednodusene celorocni)
   - options.year: rok konstant (default 2026)
   - options.isMainActivity: false = vedlejsi cinnost - minima neplati
     a nizke zisky znamenaji nulove zalohy (zjednoduseni, viz nize). */
export function insuranceAdvanceEstimate(profitCzk, options) {
  const opts = options || {};
  const year = opts.year === undefined ? 2026 : opts.year;
  const monthsElapsed = opts.monthsElapsed === undefined ? 12 : opts.monthsElapsed;
  const isMain = opts.isMainActivity !== false;
  const t = tableForYear(year);
  const profit = Number(profitCzk) > 0 ? Number(profitCzk) : 0;

  const monthlyBaseOssz = (profit * OSSZ_BASE_RATIO) / 12;
  const monthlyBaseVzp = (profit * VZP_BASE_RATIO) / 12;
  const osszCalculated = monthlyBaseOssz * OSSZ_RATE;
  const vzpCalculated = monthlyBaseVzp * VZP_RATE;

  let osszMin;
  let vzpMin;
  let osszMonthly;
  let vzpMonthly;
  if (isMain) {
    /* Hlavni cinnost: zaloha je vzdy aspon minimum, i pri nulovem zisku. */
    osszMin = osszMinMonthlyWeighted(t);
    vzpMin = t.vzpMinMonthly;
    osszMonthly = Math.max(osszCalculated, osszMin);
    vzpMonthly = Math.max(vzpCalculated, vzpMin);
  } else {
    /* Vedlejsi cinnost - ZJEDNODUSENI:
       OSSZ: zalohy jsou povinne jen pri zisku nad rozhodnou hranici,
       pod ni nic; nad ni se plati z vypoctene castky (minimum neplati).
       VZP: v praxi se pojistne pri vedlejsi cinnosti nedoplaci zalohove,
       doplatkuje se jednorazove v prehledu - mesicni zaloha tedy 0,
       vypoctena castka zustava v monthlyCalculated pro orientaci. */
    osszMin = 0;
    vzpMin = 0;
    osszMonthly = profit >= t.osszSideDecisiveProfit ? osszCalculated : 0;
    vzpMonthly = 0;
  }

  const osszAnnual = osszMonthly * 12;
  const vzpAnnual = vzpMonthly * 12;

  return {
    ossz: {
      monthlyCalculated: round2(osszCalculated),
      monthlyMinimum: round2(osszMin),
      monthlyEstimate: round2(osszMonthly),
      annualEstimate: round2(osszAnnual),
    },
    vzp: {
      monthlyCalculated: round2(vzpCalculated),
      monthlyMinimum: round2(vzpMin),
      monthlyEstimate: round2(vzpMonthly),
      annualEstimate: round2(vzpAnnual),
    },
    combined: {
      monthlyTotal: round2(osszMonthly + vzpMonthly),
      annualTotal: round2(osszAnnual + vzpAnnual),
    },
    year,
    monthsElapsed,
    isMainActivity: isMain,
    disclaimer: "orientacni odhad",
  };
}
