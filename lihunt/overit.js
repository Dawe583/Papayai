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
  if(typeof x!=='string'||x.length>2048)return false;
  try {const u=new URL(x);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&u.hostname.includes('.')&&!u.hostname.endsWith('.local');}
  catch{return false;}
}

function retezce(value,max=20) {
  return Array.isArray(value)&&value.length<=max&&value.every(x=>typeof x==='string'&&x.length<=500);
}
function zdroje(value,candidate=false) {
  if(!Array.isArray(value)||value.length>(candidate?5:20))return false;
  return value.every(s=>{
    if(!s||typeof s!=='object'||Array.isArray(s))return false;
    const allowed=candidate?['url','title','quote']:['url','title','quote','kind','retrievedVia','pageFetched'];
    if(Object.keys(s).some(k=>!allowed.includes(k))||!jeUrl(s.url)||typeof s.title!=='string'||s.title.length>300)return false;
    if(s.quote!==undefined&&(typeof s.quote!=='string'||s.quote.length>1000))return false;
    if(candidate&&!require('./sber').profilUrl(s.url))return false;
    if(s.kind!==undefined&&!['registry','job_listing','places','search_result','company_website'].includes(s.kind))return false;
    if(s.retrievedVia!==undefined&&!['ares_api','listing_html','places_api','serper_api','html'].includes(s.retrievedVia))return false;
    if(s.pageFetched!==undefined&&typeof s.pageFetched!=='boolean')return false;
    if((s.kind==='search_result'||s.kind==='places')&&s.pageFetched===true)return false;
    return true;
  });
}
function profileEvidence(value) {
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!['confidence','needsReview','matchedName','matchedCompany','candidates'].includes(k)))return false;
  return ['none','name_only','name_and_company','ambiguous'].includes(value.confidence)&&value.needsReview===true&&
    typeof value.matchedName==='boolean'&&typeof value.matchedCompany==='boolean'&&zdroje(value.candidates,true);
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
    'region', 'score', 'segment', 'website', 'zeme','sources','selectionReasons','observations','service_id','websiteEvidence'];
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
  if(f.service_id!==undefined&&!['automatizace','leadgen','agenti','weby'].includes(f.service_id))return 'spatna sluzba';
  if(f.websiteEvidence!==undefined) {
    const e=f.websiteEvidence;
    if(!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).some(k=>!['url','pageFetched','retrieved_at','text'].includes(k))||!jeUrl(e.url)||e.pageFetched!==true||typeof e.text!=='string'||e.text.length>18000||typeof e.retrieved_at!=='string'||!Number.isFinite(Date.parse(e.retrieved_at)))return 'spatny obsah webu';
    if(!require('./public-http').sameWebsite(f.website,e.url))return 'obsah pochazi z jineho webu';
  }
  if (f.jobUrl && !jeUrl(f.jobUrl)) return 'spatna adresa inzeratu';
  if (!pocet(f.jobSalaryMin, 10000000)) return 'spatna mzda';
  if (f.jobPosted !== null && f.jobPosted !== undefined && !jeDen(f.jobPosted)) {
    return 'spatne datum inzeratu';
  }
  if (!pocet(f.score, 1000)) return 'spatne skore';
  if (typeof f.excluded !== 'boolean') return 'spatny priznak vyrazeni';
  if(f.sources!==undefined&&!zdroje(f.sources))return 'spatne zdroje firmy';
  if(f.selectionReasons!==undefined&&!retezce(f.selectionReasons))return 'spatne duvody vyberu';
  if(f.observations!==undefined&&!retezce(f.observations))return 'spatna pozorovani firmy';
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
  const required=['funkce','jmeno','linkedinUrl','xrayUrl'];
  const allowed=required.concat(['sources','observations','profileEvidence']);
  if(Object.keys(c).some(k=>!allowed.includes(k))||required.some(k=>typeof c[k]!=='string'))return 'spatne klice cloveka';
  if (typeof c.jmeno !== 'string' || !c.jmeno.trim()) return 'clovek bez jmena';
  if (c.linkedinUrl && !jeUrl(c.linkedinUrl)) return 'spatna adresa profilu';
  if (c.linkedinUrl && !require('./sber').profilUrl(c.linkedinUrl)) {
    return 'profil neni LinkedIn';
  }
  if (c.xrayUrl && typeof c.xrayUrl !== 'string') return 'spatny xray odkaz';
  if(c.xrayUrl&&!jeUrl(c.xrayUrl))return 'spatny xray odkaz';
  if(c.sources!==undefined&&!zdroje(c.sources))return 'spatne zdroje osoby';
  if(c.observations!==undefined&&!retezce(c.observations))return 'spatna pozorovani osoby';
  if(c.profileEvidence!==undefined&&!profileEvidence(c.profileEvidence))return 'spatne dukazy profilu';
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
