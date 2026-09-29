/* Jeden soubor na cteni sluzebniho klice Supabase, ktery volaji tri
   mista: supabase/functions/li-discovery/index.ts, hunter/databaze.js
   a lihunt/zapis.js (pres lihunt/sber.js a lihunt/kontrola.js).
 *
 * PROC TO EXISTUJE
 *
 * Supabase do konce roku 2026 odebere JWT verzi klicu `anon` a
 * `service_role` a nahradi ji kratkymi retezci `sb_publishable_` a
 * `sb_secret_`. Dnes kazde z tech tri mist cte klic jinak a posila ho
 * v jine podobe:
 *
 *   supabase/functions/li-discovery/index.ts  SUPABASE_SERVICE_ROLE_KEY
 *   hunter/databaze.js                        SUPABASE_SERVICE_ROLE_KEY
 *   lihunt/zapis.js, sber.js, kontrola.js     HUNT_SUPABASE_KLIC
 *
 * Prechod na novy klic by tedy byl tri zasahy do tri souboru ve
 * tri adresarich, z nichz dva bezi na jinem stroji nez treti. Tahle
 * funkce z teto zmeny dela jednu: meni se klic a ne klienti.
 *
 * Misto v repu
 *
 * Soubor lezi v lihunt/, protoze prave tam ho ma k dispozici
 * worker-entry.mjs, ktery esbuild sestavuje do worker.js a ktery
 * index.ts importuje. Cteni klice v Deno tedy nepobezi jako
 * samostatny import, ale uvnitr bundlu, coz je jedina cesta, ktera
 * funguje: index.ts smi importovat jen './worker.js', coz kontroluje
 * brana supabase/tests/li-discovery-sestaveni.cjs. hunter/databaze.js
 * si ji vyzada pres require('../lihunt/klic'), coz je stejny vzor
 * jako hunter/pisar.js a lihunt/beh.js delaji s ../zpravy/render.
 *
 * TAJEMSTVI
 *
 * Hodnota klice se nikdy nevypisuje, neloguje ani nevraci v chybove
 * hlasce. Chyba jmenuje jen promennou, ktera chybi, nebo tvar, ktery
 * se nepodarilo precist. Ani tato hlaska neni s diakritikou, protoze
 * jde do logu na Raspberry Pi stejne jako zbytek hunteru.
 *
 * CO KLIC JE A CO NENI
 *
 * `sb_secret_` neni JWT. Dva nasledky, na ktere se da narazit potichu,
 * a proto jsou vypsane tady i u hlavicky():
 *
 *   1. Klic se posila v hlavicce `apikey`, ne jako
 *      `Authorization: Bearer`. Server ho zkouma jako JWT a takovy
 *      klic odmitne.
 *   2. Stejny retezec nesmi byt v `apikey` i v `Authorization`
 *      soucasne, protoze to pak neni ani jeden platny klic.
 *
 * STARA CESTA ZUSTAVA
 *
 * Legacy klic je porad platny a v repu jsou vyplnene jen ony, takze
 * vypnout starou vetev by zlomilo dnesni lov, ktery nikdo znovu
 * nenastavil. Proto se nejprve zkousi novy klic a stary je druhy, ne
 * odwijk. Zahodit starou vetev je az vlastnikuv krok spojeny s
 * vypnutim legacy klicu v Dashboardu, protoze to je nevratne.
 *
 * POUZITI  node lihunt/klic-nasucho.js   (brana `lihunt-testy`) */

'use strict';

/* Jmeno promenne se slovnikem klicu. Stejne jmeno pouziva runtime
   Supabase, i kdyz ho v Deno cte jinak, takze to neni jen nas nazev,
   kteremu by o poloze nic nevedelo. */
const SLOVNIK = 'SUPABASE_SECRET_KEYS';

/* Nove klice se v runtime Supabase ctou takhle:
     JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS'))['default']
   Slovnik je objekt, jehoz klic je jmeno klice. `default` je jmeno,
   ktere dashboard dava prvnimu klici, a je to hodnota z dokumentace. */
const VYCHOZI_JMENO = 'default';

/* Promenne se starym klicem v tomto poradi. hunter zna tu prvni
   (service_role), Lov z prikazove radky druhou (vlastni jmeno, aby
   Lov a Synx nesmely sdilet klic jen nahodou). */
const STARE = ['SUPABASE_SERVICE_ROLE_KEY', 'HUNT_SUPABASE_KLIC'];

/* Tvar noveho klice. Kratky, ne JWT. Tahle kontrola chrani pred dvema
   tichymi chybami: ze se ve slovniku objevi hodnota, ktera klic neni,
   a ze se jako klic pouzije JWT ze stare cesty, ktery by po
   `sb_secret_` stejne neprosel.

   Tvar stareho klice se zbytecne nerozpoznava. JWT poznam podle
   `sb_secret_` opacne, takze dalsi regexp by byl jen vedlejsi kod,
   ktery by hlídal vlastní sebe a nic jineho. */
const NOVY = /^sb_secret_[A-Za-z0-9_-]+$/;

/* Je hodnota JWT? Rozhoduje, ktera hlavicka se pouzije, a proto nesmi
   vychazet z jmena promenne, ale z hodnoty samotne.
   Hodnota, ktera neni novy klic, se bere jako JWT, i kdyby se v ni
   nepoznal: to je tvar, ktery funguje u obou verzi, takze nejde o
   vypadek kvuli nepodobne hodnote. Novy klic poznam, takze ten se od
   JWT odlisit da. */
function jeJwt(v) { return !NOVY.test(v); }

/** Promenna, podle ni se v hlasce da poznat, co chybi. */
function hodnota(env, jmeno) {
  const v = env && typeof env[jmeno] === 'string' ? env[jmeno].trim() : '';
  return v;
}

/** Novy klic ze slovniku v prostredi, prazdno kdyz tam neni nebo je rozbity. */
function zSlovniku(env) {
  const surove = hodnota(env, SLOVNIK);
  if (!surove) return '';
  let slovnik;
  try { slovnik = JSON.parse(surove); } catch (_) { return ''; }
  if (!slovnik || typeof slovnik !== 'object' || Array.isArray(slovnik)) return '';
  const vybrany = slovnik[VYCHOZI_JMENO];
  if (typeof vybrany !== 'string') return '';
  const v = vybrany.trim();
  return NOVY.test(v) ? v : '';
}

/** Stary sluzebni klic z prostredi, prazdno kdyz tam neni. */
function stary(env) {
  for (const jmeno of STARE) {
    const v = hodnota(env, jmeno);
    if (v) return { klic: v, zpusob: jmeno };
  }
  return { klic: '', zpusob: '' };
}

/**
 * Sluzebni klic pro REST volani, nebo prazdno.
 *
 * `env` je v Node `process.env` a v Deno slovnik promennych. Volajici
 * si ji posila sam, aby slo testovat bez Deno a bez site, a proto
 * tahle funkce nezna ani Supabase, ani Deno, a jde spustit v obou.
 *
 * Vrati `{ klic, zpusob, jeStary }`, ne samotny retezec: volajici
 * potrebuje vedet, kterou cestou klic prisel.
 *
 * `jeStary` se nerozhoduje podle JMENA promenne, ale podle TVARU klice,
 * a to je schvalne. Promenna rika, odkud klic prisel, tvar rika, jestli
 * je to JWT. Kdyby to byla jedna a tataz vec, stacilo by do promenne
 * `SUPABASE_SERVICE_ROLE_KEY` dat `sb_secret_` a vsechny tri klienty
 * by posilaly klic jako Bearer, ktery server odmitne. Tvar totiz umi
 * rozhodnout i u hodnoty, ktera nejde precist ze slovniku.
 *
 * Hodnota, ktera nesedi v ani jednom tvaru, se stejne pouzije, protoze
 * odmitnout ji tady by znamenalo, ze chyba o klici prijde z mista,
 * ktery o nem nic nevi. Co se s takovou hodnotou stane, rozhodne server.
 * Tvar slouzi jen k volbe hlavicky, ne jako poustka.
 *
 * Prazdno znamena, ze klic v prostredi neni, a to je bezny stav sucheho
 * behu, ne chyba.
 */
function klic(env) {
  const novy = zSlovniku(env);
  if (novy) return { klic: novy, zpusob: SLOVNIK, jeStary: jeJwt(novy) };
  const legacy = stary(env);
  if (legacy.klic) return { klic: legacy.klic, zpusob: legacy.zpusob, jeStary: jeJwt(legacy.klic) };
  return { klic: '', zpusob: '', jeStary: false };
}

/**
 * Hlavicky jednoho REST volani.
 *
 * Tady je ta past, kterou je potreba znat: `sb_secret_` neni JWT. Server
 * ho v `Authorization: Bearer` odmitne, takze novy klic jde jen do
 * `apikey`. Stary klic je JWT, a proto musi jet v obou hlavickach,
 * jinak by volani neproslo. `apikey` a `Authorization` tak nikdy nejsou
 * stejny retezec, protoze to by nebyl ani jeden platny klic.
 *
 * `typ` je Content-Type a nic jineho: hlavicky, ktere sem nepatří, si
 * pridava kazdy volajici pres spread na sve miste, aby sem nesmelo
 * vplizt neco, co by klic prepsalo.
 */
function hlavicky(z, typ) {
  const h = { 'Content-Type': typ || 'application/json' };
  if (!z || !z.klic) return h;
  h.apikey = z.klic;
  if (z.jeStary) h.Authorization = 'Bearer ' + z.klic;
  return h;
}

/** Chybova hlaska bez hodnoty. Jmenuje promenne, ne to, co v nich bylo. */
function chyba(kde) {
  return kde + ': chybi sluzebni klic Supabase; nastav ' + SLOVNIK + ' nebo ' + STARE.join(' nebo ');
}

module.exports = { SLOVNIK, VYCHOZI_JMENO, STARE, NOVY, klic, hlavicky, chyba };
