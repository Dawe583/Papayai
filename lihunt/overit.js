/* Lov hledani, overeni davky pred zapisem.
 *
 * Overi davku drive, nez se cokoli zapise. Kdyz overeni neprojde,
 * nezapisuje se nic, nikam, a skript konci nenulovym kodem.
 *
 * Pouziti:  node lihunt/overit.js [zdroj]
 *            zdroj je cesta k davka.json, vychozi lihunt/data/davka.json
 *
 * Davka je pole firem, kazda s polem lide. Kontroluje se tvar, ne
 * pravda: jestli adresa skutecne existuje, vi az prohlizec pomocnika.
 *
 * PROC SE TU HLIDA I TO, CO TVAR NEREKNE. Z rejstriku se smi prebirat
 * jen jmeno a funkce. Adresa bydliska a datum narozeni, ktere tam u
 * statutaru jsou, se neprebiraji: klice adresa, narozeni, bydliste a
 * rodneCislo nesmi byt nikde v davce. E-mail se nehada: kontaktni
 * adresa patri jen ta, kterou firma sama zverejnila, a tu hledani
 * nehleda (druhy kanal neexistuje).
 *
 * Vystup: na stdout jedna veta, kod 0 proslo, 1 neproslo, 2 soubor
 * neni nebo se neda precist. */

'use strict';

const fs = require('fs');
const path = require('path');

const ZAKAZANE_KLICE = ['adresa', 'adresaBydliste', 'bydliste', 'narozeni',
  'datumNarozeni', 'rodneCislo', 'email', 'telefon', 'heslo', 'token'];
const POVOLENE_ZEME = ['CZ', 'SK'];
const MAX_FIREM = 200;
const MAX_LIDI_FIRMA = 5;

function jeUrl(x) {
  return typeof x === 'string' && /^https?:\/\/[^/]+\.[^/]{2,}/i.test(x);
}

function jeDen(x) {
  if (typeof x !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(x)) return false;
  const d = new Date(x + 'T00:00:00Z');
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === x;
}

/* Rekurze pres celou davku: zadny zakazany klic nikde. */
function bezZakazaneho(x) {
  if (Array.isArray(x)) return x.every(bezZakazaneho);
  if (x && typeof x === 'object') {
    return Object.keys(x).every(function (k) {
      if (ZAKAZANE_KLICE.indexOf(k) >= 0) return false;
      return bezZakazaneho(x[k]);
    });
  }
  return true;
}

function pocet(x, strop) {
  return Number.isInteger(x) && x >= 0 && x <= strop;
}

function firma(f) {
  if (!f || typeof f !== 'object' || Array.isArray(f)) return 'firma neni objekt';
  /* Auditni klice (website, audit) dopisuje az krok auditu: sber bez
     nej je platna davka taky. Kontroluje se mnozina, ne presny retez. */
  const povolene = ['audit', 'excluded', 'excludedWhy', 'ico', 'jobPosted',
    'jobSalaryMin', 'jobTitle', 'jobUrl', 'lide', 'nace', 'name', 'nameNorm',
    'region', 'score', 'segment', 'website', 'zeme'];
  const povinne = ['excluded', 'lide', 'name', 'nameNorm', 'score', 'segment', 'zeme'];
  for (const k of Object.keys(f)) {
    if (povolene.indexOf(k) < 0) return 'neznamy klic firmy: ' + k;
  }
  for (const k of povinne) {
    if (f[k] === undefined) return 'chybi klic firmy: ' + k;
  }
  if (typeof f.name !== 'string' || !f.name.trim()) return 'firma bez jmena';
  if (typeof f.nameNorm !== 'string' || !f.nameNorm) return 'firma bez normy jmena';
  if (POVOLENE_ZEME.indexOf(f.zeme) < 0) return 'spatna zeme: ' + f.zeme;
  if (typeof f.segment !== 'string' || !f.segment) return 'firma bez segmentu';
  if (f.jobUrl && !jeUrl(f.jobUrl)) return 'spatna adresa inzeratu';
  if (!pocet(f.jobSalaryMin, 10000000)) return 'spatna mzda';
  if (f.jobPosted !== null && f.jobPosted !== undefined && !jeDen(f.jobPosted)) {
    return 'spatne datum inzeratu';
  }
  if (!pocet(f.score, 1000)) return 'spatne skore';
  if (typeof f.excluded !== 'boolean') return 'spatny priznak vyrazeni';
  if (f.website !== undefined && f.website !== '' && !jeUrl(f.website)) {
    return 'spatna adresa webu';
  }
  if (f.audit !== undefined) {
    if (!Array.isArray(f.audit)) return 'audit neni pole';
    if (f.audit.length > 20) return 'nalezu pres 20';
    for (let i = 0; i < f.audit.length; i++) {
      const n = f.audit[i];
      if (!n || typeof n !== 'object') return 'nalez ' + i + ' neni objekt';
      if (typeof n.kod !== 'string' || !n.kod) return 'nalez ' + i + ' bez kodu';
      if (typeof n.veta !== 'string' || !n.veta) return 'nalez ' + i + ' bez vety';
      if (!pocet(n.zavaznost, 3) || n.zavaznost < 1) return 'nalez ' + i + ' mimo 1 az 3';
    }
  }
  if (!Array.isArray(f.lide)) return 'lide nejsou pole';
  if (f.lide.length > MAX_LIDI_FIRMA) return 'lidi je pres ' + MAX_LIDI_FIRMA;
  for (let i = 0; i < f.lide.length; i++) {
    const chyba = clovek(f.lide[i]);
    if (chyba) return 'clovek ' + i + ': ' + chyba;
  }
  return null;
}

function clovek(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return 'neni objekt';
  const klice = Object.keys(c).sort().join(',');
  if (klice !== 'funkce,jmeno,linkedinUrl,xrayUrl') return 'spatne klice cloveka: ' + klice;
  if (typeof c.jmeno !== 'string' || !c.jmeno.trim()) return 'clovek bez jmena';
  if (c.linkedinUrl && !jeUrl(c.linkedinUrl)) return 'spatna adresa profilu';
  if (c.linkedinUrl && c.linkedinUrl.indexOf('linkedin.com/in/') < 0) {
    return 'profil neni LinkedIn';
  }
  if (c.xrayUrl && typeof c.xrayUrl !== 'string') return 'spatny xray odkaz';
  return null;
}

/* Vraci null, kdyz je davka v poradku, jinak vetu s duvodem. */
function over(davka) {
  if (!Array.isArray(davka)) return 'davka neni pole';
  if (!davka.length) return 'davka je prazdna: planovana uloha nesmi tise vracet nuly';
  if (davka.length > MAX_FIREM) return 'firem je pres ' + MAX_FIREM;
  const profily = {};
  for (let i = 0; i < davka.length; i++) {
    const chyba = firma(davka[i]);
    if (chyba) return 'firma ' + i + ': ' + chyba;
    davka[i].lide.forEach(function (c) {
      const u = String(c.linkedinUrl || '').trim().toLowerCase();
      if (u) {
        if (profily[u]) return;
        profily[u] = true;
      }
    });
  }
  const duple = {};
  let duplicit = 0;
  davka.forEach(function (f) {
    const k = f.nameNorm + '|' + f.zeme + '|' + f.segment;
    if (duple[k]) duplicit++;
    duple[k] = true;
  });
  if (duplicit) return 'davka nese ' + duplicit + ' duplicitnich firem';
  if (!bezZakazaneho(davka)) return 'davka nese zakazany klic nebo osobni udaj navic';
  return null;
}

function main() {
  const zdroj = process.argv[2] ||
    path.join(__dirname, 'data', 'davka.json');
  let syrove;
  try {
    syrove = fs.readFileSync(zdroj, 'utf8');
  } catch (e) {
    console.log('OVERIT davka neni: ' + zdroj);
    process.exit(2);
  }
  let davka;
  try {
    davka = JSON.parse(syrove);
  } catch (e) {
    console.log('OVERIT davka neni JSON: ' + e.message);
    process.exit(1);
  }
  const chyba = over(davka);
  if (chyba) {
    console.log('OVERIT neprosel: ' + chyba);
    process.exit(1);
  }
  console.log('OVERIT prosel: ' + zdroj);
}

if (require.main === module) main();

module.exports = { over: over };
