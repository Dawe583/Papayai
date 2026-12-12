/* Majetek a odpisy - danova evidence hmotneho majetku pro OSVC.

   Domena (Czech income tax, zakon 586/1992 Sb.):
   - majetek do 80 000 Kc lze rozpustit do vydaju rovnou (drobny hmotny
     majetek), nad 80 000 se musi odpisovat po dobu odpisove skupiny.
   - databaze drzi zjednoduseny rovnomerny model: sloupec "let" je pocet
     let odpisu, rocni odpis = cena / let (viz comment v migraci 0008).
   - porizovaci rok pocita jako prvni rok odpisovani (cesky standard),
     posledni rok je porizeno + let - 1.

   Modul je ciste domenovy - zadny React, zadne DOM. */

import { localDate } from "./records.js";

/* Pragmaticke ceske odpisove skupiny pro freelancery. Schema zna jen pocet
   let, skupina je metadata v data.skupina pro typové doporuceni. */
export const DEPRECIATION_GROUPS = Object.freeze({
  1: { years: 3, label: "Group 1 - computers, office machines (3 years)" },
  2: { years: 5, label: "Group 2 - cars, machinery, furniture (5 years)" },
  3: { years: 10, label: "Group 3 - heavy equipment (10 years)" },
});

/* Prag pro okamzite rozpusteni do nakladu - pod nim se majetek neodpisuje. */
export const IMMEDIATE_EXPENSE_THRESHOLD = 80000;

function orez(v) {
  return v === null || v === undefined ? "" : String(v).trim();
}

function cisloNeboNull(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/* Validace formulare majetku. Stejny tvar vysledku jako validateJob. */
export function validateAsset(input) {
  const v = input || {};
  const errors = {};
  if (orez(v.nazev) === "") errors.nazev = "Enter an asset name.";

  const cena = orez(v.cena);
  if (cena === "") {
    errors.cena = "Enter the acquisition cost.";
  } else {
    const n = Number(cena);
    if (!Number.isFinite(n) || n <= 0) errors.cena = "Cost must be a number greater than 0.";
  }

  const porizeno = orez(v.porizeno);
  if (porizeno === "") {
    errors.porizeno = "Enter the acquisition date.";
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(porizeno)) {
    errors.porizeno = "Acquisition date must be in the format YYYY-MM-DD.";
  }

  const letRaw = orez(v.let);
  if (letRaw === "") {
    errors.let = "Enter the depreciation period in years.";
  } else {
    const n = Number(letRaw);
    if (!Number.isInteger(n) || n < 1 || n > 50) {
      errors.let = "Depreciation period must be a whole number of years (1-50).";
    }
  }
  return errors;
}

/* Prevod overeneho vstupu na sloupce tabulky majetek. data se merge-preservuji
   z existujiciho zaznamu - poznamky, skupina, stav zustavaji. */
export function assetFields(input, existingAsset) {
  const v = input || {};
  const data = existingAsset && existingAsset.data && typeof existingAsset.data === "object"
    ? { ...existingAsset.data }
    : {};
  if (v.skupina !== undefined) {
    const sk = Number(orez(v.skupina));
    if (Number.isInteger(sk) && DEPRECIATION_GROUPS[sk]) data.skupina = sk;
    else delete data.skupina;
  }
  if (v.poznamka !== undefined) {
    const p = orez(v.poznamka);
    if (p === "") delete data.poznamka;
    else data.poznamka = p;
  }
  /* Prodej/vyrazeni: datum a cena. Vyrazeny majetek se neodpisuje dal. */
  if (v.vyrazeno !== undefined) {
    const vy = orez(v.vyrazeno);
    if (vy === "") delete data.vyrazeno;
    else data.vyrazeno = vy;
  }
  if (v.prodejCena !== undefined) {
    const pc = cisloNeboNull(orez(v.prodejCena));
    if (pc === null || pc < 0) delete data.prodejCena;
    else data.prodejCena = pc;
  }
  return {
    nazev: orez(v.nazev),
    cena: cisloNeboNull(orez(v.cena)),
    porizeno: orez(v.porizeno) || null,
    let: Number.isInteger(Number(orez(v.let))) ? Number(orez(v.let)) : null,
    data,
  };
}

/* Odpisovy plan majetku - rok po roce od porizeni. Vraci pole
   { rok, odpis, zaklad } s rovnomernym rozlozenim; posledni rok se zkrati
   o zaokrouhlovaci zbytek, aby soucet byl presne cena. Hrani na cele koruny
   (danova evidence v Kc). */
export function depreciationSchedule(asset) {
  if (!asset) return [];
  const cena = cisloNeboNull(asset.cena);
  const letYears = cisloNeboNull(asset.let);
  const rokPorizeni = Number(String(asset.porizeno || "").slice(0, 4));
  if (!cena || cena <= 0 || !letYears || letYears < 1 || !Number.isInteger(rokPorizeni) || rokPorizeni < 1990) {
    return [];
  }
  const years = Math.min(Math.floor(letYears), 50);
  const rocni = Math.floor((cena / years) * 100) / 100;
  const rows = [];
  let zapsano = 0;
  for (let i = 0; i < years; i++) {
    const jePosledni = i === years - 1;
    const odpis = jePosledni ? Math.round((cena - zapsano) * 100) / 100 : rocni;
    zapsano = Math.round((zapsano + odpis) * 100) / 100;
    rows.push({ rok: rokPorizeni + i, odpis, zaklad: Math.round((cena - zapsano) * 100) / 100 });
  }
  return rows;
}

/* Stav odpisu k datu (default dnes): kolik je uz odepsano, zustatkova cena,
   zda je majetek plne odepsan nebo vyrazen. Rok porizeni = rok 1. */
export function depreciationStatus(asset, today) {
  const schedule = depreciationSchedule(asset);
  const cena = cisloNeboNull(asset && asset.cena) || 0;
  if (schedule.length === 0) {
    return { schedule, odepsano: 0, zustatkova: cena, fullyDepreciated: false, yearsIn: 0, rocnikOdpis: 0 };
  }
  const dnes = typeof today === "string" && today ? today : localDate(new Date());
  const aktRok = Number(dnes.slice(0, 4));
  const vyrazeno = asset && asset.data && asset.data.vyrazeno ? String(asset.data.vyrazeno).slice(0, 10) : null;
  /* Vyrazeny majetek se odpisuje jen do roku vyrazeni (vcetne). */
  const ceilRok = vyrazeno ? Math.min(aktRok, Number(vyrazeno.slice(0, 4))) : aktRok;
  let odepsano = 0;
  let yearsIn = 0;
  let rocnikOdpis = 0;
  for (const row of schedule) {
    if (row.rok <= ceilRok) {
      odepsano = Math.round((odepsano + row.odpis) * 100) / 100;
      yearsIn++;
      if (row.rok === ceilRok) rocnikOdpis = row.odpis;
    }
  }
  const zustatkova = Math.round((cena - odepsano) * 100) / 100;
  const konecRoku = schedule[schedule.length - 1].rok;
  return {
    schedule,
    odepsano,
    zustatkova,
    fullyDepreciated: yearsIn >= schedule.length || zustatkova <= 0,
    fullyDepreciatedByEnd: aktRok >= konecRoku,
    yearsIn,
    rocnikOdpis,
    vyrazeno,
    /* progress 0..1 pro progress bar, rok1 = rocni odpis (prvni radek planu,
       u rovnomernych odpisu konstantni az na posledni dobyvajici rok). */
    progress: cena > 0 ? Math.min(1, odepsano / cena) : 0,
    rok1: schedule[0].odpis,
  };
}

/* Agregace pres registr: kolik se letos odepisuje celkem (danovy naklad
   roku), zustatkova cena portfolia a kolik majetku je pod prahem drobneho. */
export function assetRegisterSummary(assets, today) {
  const rows = Array.isArray(assets) ? assets.filter((a) => a && !a.smazano) : [];
  let rocniOdpisLetos = 0;
  let zustatkovaCelkem = 0;
  let aktivni = 0;
  let plneOdepsane = 0;
  let vyrazene = 0;
  for (const asset of rows) {
    const st = depreciationStatus(asset, today);
    if (st.vyrazeno) {
      vyrazene++;
      continue;
    }
    zustatkovaCelkem += st.zustatkova;
    if (st.fullyDepreciated) plneOdepsane++;
    else aktivni++;
    const dnes = typeof today === "string" && today ? today : localDate(new Date());
    const aktRok = Number(dnes.slice(0, 4));
    /* Letosni danovy odpis jen kdyz vyrazni nenastalo pred tinto rokem. */
    if (!st.vyrazeno || Number(st.vyrazeno.slice(0, 4)) >= aktRok) {
      rocniOdpisLetos += st.rocnikOdpis;
    }
  }
  return {
    aktivni,
    plneOdepsane,
    vyrazene,
    rocniOdpisLetos: Math.round(rocniOdpisLetos * 100) / 100,
    zustatkovaCelkem: Math.round(zustatkovaCelkem * 100) / 100,
    count: rows.length,
  };
}

/* Podprahovy majetek: cena pod 80k - podle zakona nemusi do odpisu, muze
   rovnou do nakladu. Vraci pocet a hint flag pro UI. */
/* Detekce dvojiho odpoctu: nákup majetku zadaný zaroven jako nakladova
   platba i jako odpisovany majetek znamena dvoji danove uznaní tehoz vydaje -
   pri kontrole zavadis problem. Heuristika: vydajova platba v roce porizeni
   s castkou v pasme +-5 % ceny majetku. Vraci podezrele platby. */
export function doubleDeductionRisk(asset, payments) {
  if (!asset || !Array.isArray(payments)) return [];
  const cena = cisloNeboNull(asset.cena);
  const rok = String(asset.porizeno || "").slice(0, 4);
  if (!cena || cena <= 0 || !/^\d{4}$/.test(rok)) return [];
  const out = [];
  for (const p of payments) {
    if (!p || p.smazano) continue;
    const typ = String((p.data && p.data.typ) || p.typ || "").toLowerCase();
    const jeVydaj = typ === "out" || typ === "expense" || typ === "vydaj" || typ === "naklad";
    if (!jeVydaj) continue;
    const datum = String((p.data && p.data.datum) || p.zaplaceno || p.datum || "").slice(0, 10);
    if (!datum.startsWith(rok)) continue;
    const castka = Math.abs(Number(p.castka) || 0);
    if (castka <= 0) continue;
    /* +-5 % pasmo: DPH a drobne rozdily v zaokrouhleni nechtejme pod radarem,
       ale skutecny nakup tehoz majetku zachyti. */
    if (Math.abs(castka - cena) / cena <= 0.05) {
      out.push({ paymentId: p.id != null ? String(p.id) : null, castka, datum });
    }
  }
  return out;
}

/* Rocni danovy odpis pro konkretni zdanovaci rok: suma odpisu vsech aktivnich
   majetku v danem roce. Vyrazeny majetek se pocita vcetne roku vyrazeni,
   pozdeji uz ne. Vraci { year, total, items: [{asset, odpis}] }. */
export function depreciationForYear(assets, year) {
  const y = Number(year);
  const items = [];
  if (!Number.isInteger(y)) return { year, total: 0, items };
  const list = Array.isArray(assets) ? assets : [];
  for (const asset of list) {
    if (!asset || asset.smazano) continue;
    const vyrazeno = asset.data && asset.data.vyrazeno ? Number(String(asset.data.vyrazeno).slice(0, 4)) : null;
    if (vyrazeno !== null && vyrazeno < y) continue;
    const row = depreciationSchedule(asset).find((r) => r.rok === y);
    if (!row || row.odpis <= 0) continue;
    items.push({ asset, odpis: row.odpis });
  }
  const total = Math.round(items.reduce((sum, it) => sum + it.odpis, 0) * 100) / 100;
  return { year: y, total, items };
}

export function isBelowThreshold(asset) {
  const cena = cisloNeboNull(asset && asset.cena);
  return cena !== null && cena > 0 && cena < IMMEDIATE_EXPENSE_THRESHOLD;
}

/* CSV export evidence - stejny tvar jako mileageLogRows: headers + rows. */
export const ASSET_REGISTER_COLUMNS = Object.freeze([
  "nazev",
  "cena",
  "porizeno",
  "let",
  "rocniOdpis",
  "odepsano",
  "zustatkovaCena",
  "stav",
]);

export function assetRegisterRows(assets, today) {
  const rows = Array.isArray(assets) ? assets.filter((a) => a && !a.smazano) : [];
  return rows.map((asset) => {
    const st = depreciationStatus(asset, today);
    const stav = st.vyrazeno ? "vyrazen" : st.fullyDepreciated ? "odepsan" : "aktivni";
    return [
      asset.nazev || "",
      String(cisloNeboNull(asset.cena) ?? ""),
      String(asset.porizeno || ""),
      String(cisloNeboNull(asset.let) ?? ""),
      String(st.rocnikOdpis),
      String(st.odepsano),
      String(st.zustatkova),
      stav,
    ];
  });
}
