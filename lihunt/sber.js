/* Lov hledani, krok 1: sber.
 *
 * Nacte inzeraty ze tri verejnych portalu, obohati firmy z registru,
 * oboduje, dohleda LinkedIn profily mimo LinkedIn a slozi davku pro
 * zapis. Na LinkedIn se nesaha vubec: X-ray jde pres Serper (Google),
 * takze se nic nepocita do mesicniho commercial limitu.
 *
 * Pouziti:  node lihunt/sber.js
 *            SERPER_KEY=klic node lihunt/sber.js       (s dohledanim)
 *            PLACES_KEY=klic node lihunt/sber.js       (i Google Places)
 *
 * BEZ KLICU SE DEJE MENE, NE NIC. Bez Serperu se profily nedohledavaji
 * a leady cekaji v K potvrzeni; bez Places se jede jen z inzeratu.
 * Chybejici klic nikdy nepolozí beh: volitelny zdroj se tise preskoci
 * a do deniku se napise proc. Vzor je tym/sber.js.
 *
 * SLUSNOST JE TVRDY POZADAVEK, NE PRANI. Jen cesty, ktere povoluje
 * robots.txt (jobs.cz /prace/, prace.cz /nabidky/, profesia.sk /praca/),
 * seriove, s prodlevou 3 az 5 s mezi vypisy. ARES s prodlevou 0,5 s.
 * Kdyz robots nasemu tvaru zakaze cestu, zdroj se vynecha nahlas a beh
 * jde dal; kdyz spadnou vsechny zdroje, konci kodem 1.
 *
 * SELEKTORY JSOU OPSANE Z OVERENEHO KLIENTA (lauotomation/sources/,
 * overeno proti zivym webum 2026-08), ne odhadnute. Kdyz stranka vrati
 * 200 a parser z ni nevytahne ani kartu, je to varovani, ne ticho:
 * portál zmenil znacky a nekdo se na to musi podivat.
 *
 * Uspesny zdroj bez novych firem je platny prazdny beh. Selhani
 * placeneho API se propaguje jako chyba, nikdy jako prazdny vysledek.
 *
 * Vystup: lihunt/data/davka.json. Adresar data/ do repozitare nepatri
 * (lihunt/.gitignore), je to mezikrok mezi pracemi. */

'use strict';

const fs = require('fs');
const path = require('path');
const {websiteOperator} = require('./website-operator');
const {klic, hlavicky} = require('./klic');

const UA = 'Mozilla/5.0 (compatible; Papayai-lihunt/1; +https://dsakapp.vercel.app)';
const PRODLEVA_VYPIS_MIN = 3000;
const PRODLEVA_VYPIS_MAX = 5000;
const PRODLEVA_ARES = 500;
const LIMIT_STRANEK = 3;
const CERSTVOST_DNU = 14;
const SHODA_MIN = 0.82;
/* Stropy na beh z cile.json, ne z hlavy. MESICNI STROP NENI
   TADY: ten hlida public.li_record_search_usage, ktery si bere
   cislo z li_settings.linkedin_search_monthly a odmítne zapis,
   az když je prekroceny (20260927020000). Co zbyva tady, jsou
   behle stropy, aby jeden beh neutekl pred utekem. */
function strop(cile, klic, vychozi) {
  const n = Math.round(Number(cile[klic]));
  return isFinite(n) && n >= 0 ? n : vychozi;
}

/* Vahy skore, opsane z lauotomation/score.py. Smysl je jediny:
   rozhodnout poradi, protoze tydenni strop je ~100 pozvanek. */
const V_CERSTVY = 30;
const V_ROLE = 25;
const V_ZABEHNUTA = 15;
const V_MZDA = 10;
const V_NACE = 10;
const V_VELIKOST = 20;
const V_HRANICNI = 5;

const VELIKOST_V_SEGMENTU = ['110', '120', '130', '210', '220', '230'];
const VELIKOST_HRANICNI = ['240'];

function cekej(ms) {
  return new Promise(function (res) { setTimeout(res, ms); });
}

function nahodne(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

async function stahni(url, volby) {
  const rizeni = new AbortController();
  const casovac = setTimeout(function () { rizeni.abort(); }, 25000);
  try {
    const r = await fetch(url, Object.assign({
      headers: { 'User-Agent': UA, Accept: 'text/html,application/json' },
      signal: rizeni.signal,
      redirect: 'follow'
    }, volby || {}));
    const telo = await r.text().catch(function () { return ''; });
    return { status: r.status, telo: telo };
  } catch (e) {
    return { status: 0, telo: '' };
  } finally {
    clearTimeout(casovac);
  }
}

/* ---------- robots.txt: jen povolene cesty ---------- */

async function robotsZakazuje(host, cesta) {
  const r = await stahni('https://' + host + '/robots.txt');
  if (r.status !== 200 || !r.telo) return null;
  const zakazy = [];
  let proNas = false;
  r.telo.split('\n').forEach(function (radek) {
    const ciste = String(radek).split('#')[0].trim();
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(ciste);
    if (!m) return;
    const klic = m[1].toLowerCase(), hodnota = m[2].trim();
    if (klic === 'user-agent') {
      proNas = (hodnota === '*' || /papaiyai|lihunt|bot|crawl/i.test(hodnota));
    } else if (klic === 'disallow' && proNas && hodnota) {
      zakazy.push(hodnota);
    }
  });
  for (const z of zakazy) {
    const vzor = '^' + z.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '.*$';
    try {
      if (new RegExp(vzor).test(cesta)) return z;
    } catch (e) { /* vadny vzor v robots, ignoruje se */ }
  }
  return null;
}

/* ---------- pomocne prevody ---------- */

function text(s) {
  return String(s || '').replace(/\s+/g, ' ').trim()
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

function denISO(d) {
  return d.getFullYear() + '-' +
    String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
}

/* Relativni stari cesky a slovensky: Dnes, Vcera, Pred N hodinami/dny,
   Pred tydnem. Neznamy tvar je null, ne dnesek: hadat stari inzeratu
   by byla lez o cerstvosti, ktera vazi 30 bodu. */
function relativniDen(s) {
  const surove = text(s);
  /* Diakritika pryč ("včera" → "vcera", "dňami" → "dnami"): portály
     píšou česky i slovensky a vzory jsou bez ní. */
  const t = surove.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!t) return null;
  const dnes = new Date();
  if (/^(dnes|dnesni|dneska)/.test(t)) return denISO(dnes);
  /* Bez kotvy: karta nese "Pridano vcera", ne samotne "vcera". */
  if (/vcera/.test(t)) return denISO(new Date(dnes.getTime() - 86400000));
  if (/predevcirem|predvcerom|predevčírem|predvčerom/.test(t)) {
    return denISO(new Date(dnes.getTime() - 2 * 86400000));
  }
  let m = /pred\s+(\d+)\s+(hodin|hodinou|hod)/.exec(t);
  if (m) {
    const h = parseInt(m[1], 10);
    if (h < 24) return denISO(dnes);
    return denISO(new Date(dnes.getTime() - Math.floor(h / 24) * 86400000));
  }
  m = /pred\s+(\d+)\s+(dn|dnam|dny|dnom|dnov|dnami)/.exec(t);
  if (m) return denISO(new Date(dnes.getTime() - parseInt(m[1], 10) * 86400000));
  if (/pred\s+tydnem|pred\s+tyzdnem/.test(t)) {
    return denISO(new Date(dnes.getTime() - 7 * 86400000));
  }
  m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(t);
  if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
  return null;
}

/* Mzda v korunach za mesic, minimum z rozpětí. Eura se prepoctou
   pevnym kurzem 25: cislo slouzi k razeni, do textu patri mena
   inzeratu. Bez mzdy je 0, ne odhad. */
function mzdaKc(s) {
  const t = text(s);
  if (!t) return 0;
  const eur = /€|eur/i.test(t);
  /* Tisíce s mezerou ("35 000") se slepí dřív, než se hledají čísla:
     jinak by minimum bylo 35 a ne 35000. */
  const slepeno = t.replace(/(\d)\s+(?=\d)/g, '$1');
  const cisla = slepeno.replace(/[^\d]/g, ' ').split(' ').filter(Boolean).map(Number)
    .filter(function (n) { return isFinite(n) && n > 0; });
  if (!cisla.length) return 0;
  let min = Math.min.apply(null, cisla);
  if (min < 1000) min = min * 1000;
  if (eur) min = Math.round(min * 25);
  return min;
}

function normaNazvu(s) {
  return text(s).toLowerCase()
    .replace(/[.,]/g, '')
    .replace(/\b(sro|a\.s\.|as|spol|spol\.|s r o)\b/g, '')
    .replace(/\s+/g, ' ').trim();
}

/* Podobnost dvou retezcu 0 az 1 (jednoducha Jaccard nad bigramy).
   Pruh 0.82 je opsany z ARES klienta: radsi lead bez ICO nez lead
   prirazeny k cizi firme. */
function podobnost(a, b) {
  const canonical = value => normaNazvu(value).replace(/[-\u2010-\u2015]/g,' ').replace(/\s+/g,' ').trim();
  const x = canonical(a), y = canonical(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  function bigramy(s) {
    const m = {};
    for (let i = 0; i + 1 < s.length; i++) {
      const g = s.slice(i, i + 2);
      m[g] = (m[g] || 0) + 1;
    }
    return m;
  }
  const mx = bigramy(x), my = bigramy(y);
  let prunik = 0, sjednoceni = 0;
  const vse = {};
  Object.keys(mx).forEach(function (k) { vse[k] = true; });
  Object.keys(my).forEach(function (k) { vse[k] = true; });
  Object.keys(vse).forEach(function (k) {
    prunik += Math.min(mx[k] || 0, my[k] || 0);
    sjednoceni += Math.max(mx[k] || 0, my[k] || 0);
  });
  return sjednoceni ? prunik / sjednoceni : 0;
}

/* ---------- parsovani vypisu (overene selektory) ---------- */

/* Odkaz podle tridy kotvy bez ohledu na poradi atributu: zive
   znacky pisi class az za href a naopak. */
function odkazSKlasou(karta, trida) {
  const re = new RegExp('<a\\b[^>]*class="[^"]*' + trida + '[^"]*"[^>]*>', 'i');
  const m = re.exec(karta);
  if (!m) return null;
  const href = /href="([^"]+)"/i.exec(m[0]);
  return href ? href[1] : null;
}

function odkazSTestId(karta, testId) {
  const re = new RegExp('<a\\b[^>]*data-testid\\s*=\\s*[\'"]' + testId + '[\'"][^>]*>', 'i');
  const m = re.exec(karta);
  if (!m) return null;
  const href = /href="([^"]+)"/i.exec(m[0]);
  return href ? href[1] : null;
}

function kartaJobsCz(karta) {
  const adresa = odkazSKlasou(karta, 'SearchResultCard__titleLink');
  if (!adresa) return null;
  let titulek = '';
  const nazevAtribut = /data-test-ad-title="([^"]+)"/i.exec(karta);
  if (nazevAtribut) titulek = nazevAtribut[1];
  if (!titulek) {
    const textOdkazu = /<a[^>]*>([\s\S]*?)<\/a>/i.exec(karta);
    titulek = text(textOdkazu && textOdkazu[1].replace(/<[^>]+>/g, ' '));
  }
  const paticka = /<footer[\s\S]*?<span[^>]*translate\s*=\s*"no"[^>]*>([\s\S]*?)<\/span>/i.exec(karta);
  const firma = text(paticka && paticka[1].replace(/<[^>]+>/g, ' '));
  if (!firma) return null;
  const misto = /data-test\s*=\s*['"]serp-locality['"][^>]*>([\s\S]*?)<\//i.exec(karta);
  const plat = /<span[^>]*class="[^"]*Tag--success[^"]*"[^>]*>([\s\S]*?)<\/span>/i.exec(karta);
  const stari = /data-test-ad-status="([^"]+)"/i.exec(karta) ||
    /data-test-ad-status[^>]*>([\s\S]*?)<\//i.exec(karta);
  return {
    nazev: text(titulek), firma: firma,
    odkaz: adresa.split('?')[0],
    lokalita: text(misto && misto[1].replace(/<[^>]+>/g, ' ')),
    mzda: text(plat && plat[1].replace(/<[^>]+>/g, ' ')),
    zverejneno: text(stari && stari[1]),
    zdroj: 'jobs.cz'
  };
}

function kartaPraceCz(karta) {
  if (karta.indexOf('JobCard') < 0) return null;
  const adresa = odkazSTestId(karta, 'advert-link');
  if (!adresa) return null;
  const titulek = /<a[^>]*data-testid\s*=\s*['"]advert-link['"][^>]*>([\s\S]*?)<\/a>/i.exec(karta);
  function pole(popisek) {
    const re = new RegExp('<span[^>]*class="[^"]*accessibility-hidden[^"]*"[^>]*>\\s*' +
      popisek + '\\s*:?\\s*<\\/span>([\\s\\S]*?)(<span[^>]*class="[^"]*accessibility-hidden|<\\/li>|<\\/div>)', 'i');
    const m = re.exec(karta);
    return text(m && m[1].replace(/<[^>]+>/g, ' '));
  }
  const firma = pole('Název firmy') || pole('Nazev firmy');
  if (!firma) return null;
  const cil = adresa.split('?')[0];
  return {
    nazev: text(titulek && titulek[1].replace(/<[^>]+>/g, ' ')),
    firma: firma,
    odkaz: /^https?:\/\//i.test(cil) ? cil : 'https://www.prace.cz' + cil,
    lokalita: pole('Lokalita'),
    mzda: pole('Plat'),
    zverejneno: '',
    zdroj: 'prace.cz'
  };
}

function kartaProfesia(karta) {
  const odkaz = /<h2[^>]*>\s*<a[^>]*href="([^"]+)"/i.exec(karta);
  const titulek = /<span[^>]*class="[^"]*title[^"]*"[^>]*>([\s\S]*?)<\/span>/i.exec(karta);
  const firma = /<span[^>]*class="[^"]*employer[^"]*"[^>]*>([\s\S]*?)<\/span>/i.exec(karta);
  if (!odkaz || !titulek || !firma || !text(firma[1])) return null;
  const misto = /<span[^>]*class="[^"]*job-location[^"]*"[^>]*>([\s\S]*?)<\/span>/i.exec(karta);
  const plat = /<span[^>]*class="[^"]*label[^"]*"[^>]*>([\s\S]*?)<\/span>/i.exec(karta);
  const stari = /<span[^>]*class="[^"]*info[^"]*"[^>]*>[\s\S]*?<strong>([\s\S]*?)<\/strong>/i.exec(karta);
  const adresa = odkaz[1].split('?')[0];
  return {
    nazev: text(titulek[1].replace(/<[^>]+>/g, ' ')),
    firma: text(firma[1].replace(/<[^>]+>/g, ' ')),
    odkaz: /^https?:\/\//i.test(adresa) ? adresa : 'https://www.profesia.sk' + adresa,
    lokalita: text(misto && misto[1].replace(/<[^>]+>/g, ' ')),
    mzda: text(plat && plat[1].replace(/<[^>]+>/g, ' ')),
    zverejneno: text(stari && stari[1]),
    zdroj: 'profesia.sk'
  };
}

function rozdelKarty(html, portal) {
  if (portal === 'jobs.cz') {
    return String(html).match(/<article[\s\S]*?<\/article>/gi) || [];
  }
  if (portal === 'prace.cz') {
    return String(html).match(/<article[\s\S]*?<\/article>/gi) || [];
  }
  return String(html).match(/<li[^>]*class="[^"]*list-row[^"]*"[\s\S]*?<\/li>/gi) || [];
}

/* ---------- ARES (verejny registr, bez klice) ---------- */

const ARES = 'https://ares.gov.cz/ekonomicke-subjekty-v-be/rest';
let aresKdy = 0;

async function aresPauza() {
  const ted = Date.now();
  if (ted - aresKdy < PRODLEVA_ARES) await cekej(PRODLEVA_ARES - (ted - aresKdy));
  aresKdy = Date.now();
}

async function aresPost(cesta, telo) {
  await aresPauza();
  try {
    const r = await fetch(ARES + cesta, {
      method: 'POST',
      headers: { 'User-Agent': UA, Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(telo),
      signal: AbortSignal.timeout(25000)
    });
    if (r.status !== 200) throw new Error('ARES HTTP '+r.status);
    const body=await r.json();
    if(!body||typeof body!=='object'||Array.isArray(body)||body.kod)throw new Error('ARES invalid response');
    return body;
  } catch (e) {
    throw new Error(/^(ARES HTTP [0-9]+|ARES invalid response)$/.test(e.message)?e.message:'ARES request failed');
  }
}

async function aresGet(url) {
  await aresPauza();
  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'application/json' },
      signal: AbortSignal.timeout(25000)
    });
    if (r.status === 404) return null;
    if (r.status !== 200) throw new Error('ARES HTTP '+r.status);
    const body=await r.json();
    if(!body||typeof body!=='object'||Array.isArray(body)||body.kod)throw new Error('ARES invalid response');
    return body;
  } catch (e) {
    throw new Error(/^(ARES HTTP [0-9]+|ARES invalid response)$/.test(e.message)?e.message:'ARES request failed');
  }
}

/* Nejlepsi shoda podle nazvu, jinak nic. Prisnejsi nez registr:
   dve stejne dobre shody znamenaji retezec a nejistota jde
   na rucni dohledani, ne do davky. */
function nejlepsiShoda(nazev, kandidati) {
  const hledane = normaNazvu(nazev);
  const serazeno = kandidati.map(function (k) {
    return { zaznam: k, shoda: podobnost(hledane, (k.obchodniJmeno || '')) };
  }).sort(function (a, b) { return b.shoda - a.shoda; });
  if (!serazeno.length || serazeno[0].shoda < SHODA_MIN) return null;
  if (serazeno.length > 1 && serazeno[1].shoda >= serazeno[0].shoda - 0.02) return null;
  return serazeno[0].zaznam;
}

function aresRozbor(zaznam) {
  const sidlo = zaznam.sidlo || {};
  return {
    ico: String(zaznam.ico || ''),
    nazev: zaznam.obchodniJmeno || '',
    pravniForma: String(zaznam.pravniForma || ''),
    nace: Array.isArray(zaznam.czNace2008)&&zaznam.czNace2008.length ? zaznam.czNace2008.map(String) :
      Array.isArray(zaznam.czNace)?zaznam.czNace.map(String):[],
    kraj: sidlo.nazevKraje || '',
    obec: sidlo.nazevObce || '',
    vznik: zaznam.datumVzniku || ''
  };
}

/* ARES OpenAPI v1.3.0: dates can close the register record, its organ,
   the person entry, membership or function. Never promote a former member.
   https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/v3/api-docs */
function aresCinitele(rejstrik, ico) {
  const found=[];
  const records=Array.isArray(rejstrik && rejstrik.zaznamy)?rejstrik.zaznamy:[];
  const active=records.filter(r=>r&&!r.datumVymazu);
  const primary=active.some(r=>r.primarniZaznam===true)?active.filter(r=>r.primarniZaznam===true):active;
  for(const record of primary) for(const organ of record.statutarniOrgany||[]) {
    if(!organ||organ.datumVymazu)continue;
    for(const member of organ.clenoveOrganu||[]) {
      const membership=member && member.clenstvi || {};
      const fn=membership.funkce||{};
      if(!member||member.datumVymazu||fn.zanikFunkce||(membership.clenstvi||{}).zanikClenstvi)continue;
      const person=member.fyzickaOsoba||{};
      const jmeno=text(person.jmeno),prijmeni=text(person.prijmeni);
      if(!jmeno||!prijmeni)continue;
      const funkce=text(fn.nazev||member.nazevAngazma||organ.nazevOrganu);
      if(found.some(p=>p.jmeno===jmeno&&p.prijmeni===prijmeni))continue;
      found.push({jmeno,prijmeni,funkce,sources:[{
        url:ARES+'/ekonomicke-subjekty-vr/'+ico,title:'ARES: '+ico,
        quote:funkce,
        kind:'registry',retrievedVia:'ares_api',pageFetched:true
      }]});
    }
  }
  return found;
}

// Places names may append marketing text to a real legal name. Retry only a
// bounded, explicit prefix; never invent a legal entity from a shortened brand.
function aresNameVariants(value) {
  const original=text(value),variants=[original];
  const legal=/^(.+?\b(?:(?:spol\.?\s*)?s\.?\s*r\.?\s*o\.?|a\.\s*s\.))(?=\s|$|[,;])/i.exec(original);
  const dash=/^(.+?)\s+[-\u2013\u2014]\s+/.exec(original);
  const base=text(legal?legal[1]:dash?dash[1]:'');
  if(base&&base!==original&&normaNazvu(base).length>=3)variants.push(base);
  return variants;
}

async function aresObohaceni(nazev, website, http) {
  let shoda=null;
  for(const variant of aresNameVariants(nazev)) {
    const vysledek = await aresPost('/ekonomicke-subjekty/vyhledat',
      { start: 0, pocet: 10, obchodniJmeno: variant });
    if(!Array.isArray(vysledek.ekonomickeSubjekty))throw new Error('ARES invalid search response');
    shoda=nejlepsiShoda(variant,vysledek.ekonomickeSubjekty);
    if(shoda)break;
  }
  let operator=null;
  if(!shoda&&website) {
    operator=await websiteOperator(website,http);
    if(operator) {
      shoda=await aresGet(ARES+'/ekonomicke-subjekty/'+operator.ico);
      if(!shoda||String(shoda.ico)!==operator.ico)return null;
    }
  }
  if (!shoda) return null;
  const zaklad = aresRozbor(shoda);
  const detail = operator?shoda:await aresGet(ARES + '/ekonomicke-subjekty/' + zaklad.ico);
  const plne = detail ? aresRozbor(detail) : zaklad;
  plne.ico = zaklad.ico;
  plne.sources=[{url:ARES+'/ekonomicke-subjekty/'+zaklad.ico,title:('ARES: '+plne.nazev).slice(0,300),
    quote:plne.nazev.slice(0,1000),kind:'registry',retrievedVia:'ares_api',pageFetched:!!detail}];
  if(operator)plne.sources.push(operator.source);
  const velikost = await aresGet(ARES + '/ekonomicke-subjekty-res/' + zaklad.ico);
  let kodVelikosti = '';
  try {
    const zaznamy = (velikost && velikost.zaznamy) || [{}];
    const udaje = (zaznamy.find(z=>z.primarniZaznam===true)||zaznamy[0]).statistickeUdaje || {};
    kodVelikosti = String(udaje.kategoriePoctuPracovniku || '');
  } catch (e) { kodVelikosti = ''; }
  plne.velikost = kodVelikosti;
  if(velikost)plne.sources.push({url:ARES+'/ekonomicke-subjekty-res/'+zaklad.ico,title:'ARES RES: '+zaklad.ico,
    quote:kodVelikosti,kind:'registry',retrievedVia:'ares_api',pageFetched:true});
  const rejstrik = await aresGet(ARES + '/ekonomicke-subjekty-vr/' + zaklad.ico);
  plne.cinitele = aresCinitele(rejstrik,zaklad.ico);
  return plne;
}

/* ---------- Serper X-ray (Google, ne LinkedIn) ---------- */

async function serperHledej(klic, dotaz, rozpoctuZbyva) {
  if (!klic || rozpoctuZbyva <= 0) return null;
  try {
    const r = await fetch('https://google.serper.dev/search', {
      method: 'POST',
      headers: { 'X-API-KEY': klic, 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: dotaz, num: 5 }),
      signal: AbortSignal.timeout(25000)
    });
    if (r.status !== 200) throw new Error('Serper HTTP ' + r.status);
    const body = await r.json();
    if (!body || typeof body !== 'object' || Array.isArray(body) || body.error || body.message) throw new Error('Serper invalid response');
    return body;
  } catch (e) {
    throw new Error(/^(Serper HTTP [0-9]+|Serper invalid response)$/.test(e.message) ? e.message : 'Serper request failed');
  }
}

/* Profil se ulozi jen kdyz sedi jmeno i firma. Jen jmeno znamena
   vlajecku K potvrzeni, nic jineho nic. Spatne prirazeny profil je
   horsi nez zadny. */
function profilUrl(value) {
  try {
    const u=new URL(value);
    if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.port||
      !/^(?:www\.|[a-z]{2,3}\.)?linkedin\.com$/i.test(u.hostname)||!/^\/in\/[^/?#\s]+\/?$/.test(u.pathname))return '';
    return 'https://www.linkedin.com'+u.pathname.replace(/\/$/,'').toLowerCase();
  } catch {return '';}
}
function slova(value) {
  return (text(value).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().match(/[a-z0-9]+/g)||[]);
}
function serperVyber(dotaz, odpoved, jmeno, firma) {
  const hJmeno=slova(jmeno).filter(w=>!['ing','mgr','bc','dr','mudr','phdr','phd','mba'].includes(w));
  const hFirma=slova(normaNazvu(firma)).filter(w=>!['sro','as','spol','firma','inc','ltd','company','group','s','r','o'].includes(w));
  if(hJmeno.length<2)return null;
  const candidates=[];
  for(const v of (odpoved&&Array.isArray(odpoved.organic)?odpoved.organic:[]).slice(0,20)) {
    const url=profilUrl(v&&v.link);if(!url)continue;
    const title=text(v.title).slice(0,300),quote=text(v.snippet).slice(0,1000);
    const nameTokens=slova(title),companyTokens=slova(title+' '+quote);
    if(!hJmeno.every(w=>nameTokens.includes(w)))continue;
    const sediFirma=hFirma.length>0&&hFirma.every(w=>companyTokens.includes(w));
    const old=candidates.find(c=>c.url===url);
    if(old) {if(sediFirma&&!old.sediFirma)Object.assign(old,{title,quote,sediFirma});continue;}
    candidates.push({url,title,quote,sediFirma});
  }
  if(!candidates.length)return null;
  candidates.sort((a,b)=>Number(b.sediFirma)-Number(a.sediFirma));
  const strong=candidates.filter(c=>c.sediFirma);
  const chosen=candidates[0];
  // Drive se profil pri viccere nez jedne shode zahazoval (`profil:''`) a
  // zapisoval ho do xray. Namerno: u beznych ceskych jmen vrati Google
  // nekolik lidi a prazdny profil znamenal, ze se neposlalo nikdy nic.
  // Namereno v zari: 377 leadu ve stavu NEW, z toho 3 s profilem.
  //
  // Uvolneni je bezpecne, protoze tahle vrstva NEMUZI byt brana: dolu
  // pod ni je `profile-research.js`, ktery overuje profil proti
  // zaznamu o firme, a nesmysl posilaji `profile_needs_review` a
  // `pozvanky.js:overenyVyzkum`, ktera pusti jen `status='verified'`.
  // Chybne prirazeni se tedy zastavi na overeni, ne az na kliku.
  const ambiguous=strong.length>1||(!strong.length&&candidates.length>1);
  return {profil:chosen.url,sediJmeno:true,sediFirma:chosen.sediFirma,
    confidence:ambiguous?'ambiguous':chosen.sediFirma?'name_and_company':'name_only',needsReview:true,
    candidates:candidates.slice(0,5).map(({url,title,quote})=>({url,title,quote})),
    sources:candidates.slice(0,5).map(({url,title,quote})=>({url,title,quote,kind:'search_result',retrievedVia:'serper_api',pageFetched:false}))};
}

// Search outside LinkedIn even when the registry has no searchable officer.
// These are only candidates; backend profile research must prove current identity.
function firemniProfily(response,company) {
  const companyWords=slova(normaNazvu(company)).filter(w=>w.length>2&&!['sro','spol','ltd','inc','company'].includes(w));
  if(!companyWords.length)return [];
  const found=[],seen=new Set();
  for(const item of Array.isArray(response?.organic)?response.organic:[]) {
    const url=profilUrl(item.link),title=text(item.title),quote=text(item.snippet);
    if(!url||seen.has(url)||!companyWords.every(w=>slova(title+' '+quote).includes(w)))continue;
    const name=title.split(/\s+[|\-\u2013\u2014]\s+/)[0].trim();
    if(!/^[\p{L}][\p{L}\p{M}.' ]{3,80}$/u.test(name)||name.split(/\s+/).length<2||name.split(/\s+/).length>5||/linkedin|founder|director|company|jednatel|ředitel|manager|CEO/i.test(name))continue;
    seen.add(url);
    found.push({jmeno:name,funkce:'',profil:url,xray:url,
      sources:[{url,title:title.slice(0,300),quote:quote.slice(0,1000),kind:'search_result',retrievedVia:'serper_api',pageFetched:false}],observations:[],
      profileEvidence:{confidence:'name_and_company',needsReview:true,matchedName:true,matchedCompany:true,candidates:[{url,title:title.slice(0,300),quote:quote.slice(0,1000)}]}});
  }
  return found.slice(0,2);
}

/* Chybejici kus puvodni architektury: vyzkum umi profil CIST, ale ne ho
 * NAJIT. `profile-research.js` ma
 *
 *   if(!profilUrl(person.linkedinUrl)) return blocked('LinkedIn profile
 *   not found. Search must identify the person before analysis.');
 *
 * takze lead, ktery uz v databazi je a URL jeste nema, je navěcky
 * zaseknuty. Hledani po jmenu existovalo, ale spoustelo se vyhradne
 * pri objevovani uplne nove firmy (`sber.js` v petlce nad `cinitele`).
 * Namereno: 590 jmen v databazi, tri profily, 100+ behu bez nove firmy.
 *
 * Tato funkce dela chybejici krok: jmeno + firma -> profil.
 * Pouziva `serperVyber`, ktery po uvolneni vraci nejlepsiho
 * kandidata i pri nejednoznacne shode. Neurcitost NEMAZE byt poslan:
 * kandidat jde do `data.profileSearch` a na lead je `linkedin_url`, ale
 * poslat ho muze az overeni v `profile-research.js` a podminka
 * `pozvanky.js:overenyVyzkum`, ktera chce `status='verified'`.
 *
 * Kdyz firma chybi, jde se s prazdnou firmou a `sediFirma` pak vychazi
 * false. Je to ucinene schvalne: prazdna firma by se porovnavala sama se
 * sebou a kazdy kandidat by vypadal jako potvrzeny. */
/* Tokeny pro DOTAZ do vyhledavace.
 *
 * V databazi jsou dva druhy poskozeni SMICENE dohromady:
 *
 *   A) UTF-8 bajty ctene jako Latin-1. Jedno pismeno s carou se
 *      ulozilo jako dva znaky, takze jmeno ma o dva znaky vic.
 *      Overeno na skutecnych datech: `LUBOM<C3><8D>R MAL<C3><8D>K`
 *      ma 15 znaku, spravne `LUBOMIR MALIK` ma 13. Kod 0xc3 nasledovany
 *      0x8d je v UTF-8 právě `Í`.
 *   B) Hodnota v Latin-1 uložená správně, chyby žádné.
 *
 * Oba nejde opravit jedním příkazem: `convert_from(convert_to(...))`
 * v databázi spadne na řádku B s `invalid byte sequence for encoding
 * UTF8`, protože správné `Í` je jeden bajt 0xcd a za ním hned `R`.
 *
 * ROZDĚLÍME JE V JAVASCRIPTU, ALE NE PO U+FFFD. Prvni pokus rozpoznal
 * poskozeni tak, ze prevedeni z latin1 do utf8 vrati U+FFFD kdyz puvodni
 * bajty nebyly UTF-8. To je chybné a na skutecnych datech to selhalo:
 * `IGOR BARTOŠ` je v databazi spravne, ma `Š` (U+0160), ktery v
 * Latin-1 vubec neni, takze ho Node pri prevodu ztaci poskozi BEZ toho,
 * aby vratil U+FFFD, a vysledek byl `IGOR BARTO`. Pri vlastnim behu by
 * to poslalo do hledani spatne jmeno.
 *
 * SPRAVNE POZNAVACI ZNAK: C1 ridici znaky, U+0080 az U+009F.
 * Dvojite kodovana hodnota ma par bajtu, ktery pri cteni jako Latin-1
 * spadnou prave do tohoto rozsahu: `LUBOM<C3><8D>R` obsahuje U+008D.
 * Zadne ceske jmeno ani firemni nazev takovy znak neobsahuje, takze je
 * bezpecne ho pouzit jako rozpoznavaci pridavny pocet.
 */
const DOTAZ_MAZE = /[?!]/g;
const C1 = /[\u0080-\u009f]/;
function opravZnaky(value) {
  const s=text(value);
  if(!C1.test(s))return s;
  const opravene=Buffer.from(s,'latin1').toString('utf8');
  return opravene.indexOf('\uFFFD')>=0?s:opravene;
}
function dotazTokeny(value, rez) {
  return (opravZnaky(value)
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(DOTAZ_MAZE, '')
    .toLowerCase().match(/[a-z0-9]+/g) || [])
    .filter(w => w.length > 1 && rez.indexOf(w) < 0);
}
const REZ_JMENO = ['ing','mgr','bc','dr','mudr','phdr','phd','mba'];
const REZ_FIRMA = ['sro','as','spol','firma','inc','ltd','company','group','s','r','o'];

async function najdiProfilyOsob(osoby, klic, rozpoctuZbyva, onUsage) {
  const nalezene=[];
  if(!klic)return nalezene;
  let zbyva=Math.max(0,Number(rozpoctuZbyva)||0);
  for(const o of (osoby||[])){
    if(zbyva<=0)break;
    const jmeno=dotazTokeny(o&&o.jmeno,REZ_JMENO);
    const firma=dotazTokeny(normaNazvu(text(o&&o.firma)),REZ_FIRMA);
    if(jmeno.length<2)continue;
    // Dedupe: jmeno se castopada opakuje ve firme (`Pavel Rolf` +
    // `Pavel Rolf autodoprava`) a v dotazu by se zbytecne opakovalo.
    const vsechny=[...new Set(jmeno.concat(firma))].slice(0,8);
    const dotaz=vsechny.join(' ')+' site:linkedin.com/in';
    if(onUsage)await onUsage('serper');
    const odp=await serperHledej(klic,dotaz,zbyva);
    zbyva--;
    if(!odp)continue;
    // `serperVyber` si jmeno i firmu znormalizuje sam, takze mu lze
    // poslat puvodni hodnoty a on si spocita stejne tokeny.
    const vyber=serperVyber(dotaz,odp,text(o.jmeno),text(o.firma));
    if(vyber&&vyber.profil)nalezene.push({leadId:o.leadId,profil:vyber.profil,confidence:vyber.confidence,
      matchedCompany:vyber.sediFirma,dotaz:dotaz,candidates:vyber.candidates,sources:vyber.sources});
  }
  return nalezene;
}

/* ---------- Google Places (volitelne, jen s klicem) ---------- */

async function placesHledej(klic, dotaz, okruh) {
  if (!klic) return null;
  try {
    const r = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'X-Goog-Api-Key': klic,
        'Content-Type': 'application/json',
        'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.websiteUri,places.rating'
      },
      body: JSON.stringify({ textQuery: dotaz, languageCode: 'cs', maxResultCount: 20 }),
      signal: AbortSignal.timeout(25000)
    });
    if (r.status !== 200) throw new Error('Places HTTP ' + r.status);
    const body = await r.json();
    if (!body || typeof body !== 'object' || Array.isArray(body) || body.error || body.message) throw new Error('Places invalid response');
    return body;
  } catch (e) {
    throw new Error(/^(Places HTTP [0-9]+|Places invalid response)$/.test(e.message) ? e.message : 'Places request failed');
  }
}

/* ---------- skore a vyrazeni (vahy z lauotomation/score.py) ---------- */

function cerstvy(zverejneno) {
  if (!zverejneno) return false;
  const den = relativniDen(zverejneno) || (/^[0-9]{4}-/.test(zverejneno) ? zverejneno : null);
  if (!den) return false;
  const age=Date.now()-new Date(den+'T00:00:00Z').getTime();
  return age>=0&&age<=CERSTVOST_DNU*86400000;
}

function obsahujeSlovo(t, slova) {
  const x = ' ' + normaNazvu(t) + ' ';
  return slova.some(function (s) { return x.indexOf(normaNazvu(s)) >= 0; });
}

function vyrazeni(firma, obohaceni, cil) {
  const nazev = normaNazvu(firma);
  if (/agentura|personalni|personální|recruit|staffing/.test(nazev)) return 'personální agentura';
  if (/call\s*centr|callcentrum|telemarketing/.test(nazev)) return 'call centrum';
  if (/banka|pojistovna|penzijni/.test(nazev)) return 'banka nebo pojišťovna';
  if (obohaceni) {
    const nace = obohaceni.nace || [];
    if (nace.some(function (n) { return String(n).indexOf('78') === 0; })) return 'NACE 78, agentura';
    if (nace.some(function (n) { return String(n).indexOf('82.2') === 0; })) return 'NACE 82.2, call centrum';
  }
  return '';
}

function skore(inzerat, obohaceni, cil) {
  let body = 0;
  const duvody = [];
  if ((inzerat.den||inzerat.zverejneno) && cerstvy(inzerat.den||inzerat.zverejneno)) {
    body += V_CERSTVY;
    duvody.push('čerstvý inzerát');
  }
  const pozitivni = (cil && cil.pozitivni) || [];
  const negativni = (cil && cil.negativni) || [];
  if (pozitivni.length && obsahujeSlovo(inzerat.nazev, pozitivni)) {
    body += V_ROLE;
    duvody.push('pozice odpovídá segmentu');
  }
  if (negativni.length && obsahujeSlovo(inzerat.nazev, negativni)) {
    return { body: 0, duvody: ['pozice mimo segment'], vyrazeno: true, proc: 'nazev mimo segment' };
  }
  if (inzerat.mzdaCzk > 0) {
    body += V_MZDA;
    duvody.push('mzda v inzerátu');
  }
  if (obohaceni) {
    if (VELIKOST_V_SEGMENTU.indexOf(obohaceni.velikost) >= 0) {
      body += V_VELIKOST;
      duvody.push('velikost 1 až 50');
    } else if (VELIKOST_HRANICNI.indexOf(obohaceni.velikost) >= 0) {
      body += V_HRANICNI;
      duvody.push('velikost na hraně');
    } else if (obohaceni.velikost) {
      return { body: 0, duvody: ['mimo velikost'], vyrazeno: true, proc: 'velikost mimo 1 až 50' };
    }
    const naceCil = ((cil && cil.nace) || []);
    if (naceCil.length && (obohaceni.nace || []).some(function (n) {
      return naceCil.some(function (p) { return String(n).indexOf(p) === 0; });
    })) {
      body += V_NACE;
      duvody.push('obor sedí');
    }
    if (obohaceni.vznik) {
      const stari = Date.now() - new Date(obohaceni.vznik + 'T00:00:00Z').getTime();
      if (isFinite(stari) && stari > 2 * 365 * 86400000) {
        body += V_ZABEHNUTA;
        duvody.push('zaběhnutá firma');
      }
    }
  }
  return { body: body, duvody: duvody, vyrazeno: false, proc: '' };
}

/* ---------- skladani davky (cista funkce, zkousi nasucho) ---------- */

function slozDavku(cil, nalezy) {
  const firmy = [];
  const videne = {};
  nalezy.forEach(function (n) {
    const norma = normaNazvu(n.firma);
    if (!norma || videne[norma + '|' + cil.zeme + '|' + cil.segment]) return;
    videne[norma + '|' + cil.zeme + '|' + cil.segment] = true;
    const o = n.obohaceni;
    firmy.push({
      name: n.firma,
      nameNorm: norma,
      zeme: cil.zeme,
      segment: cil.segment,
      ...(cil.service_id ? {service_id: cil.service_id} : {}),
      ico: (o && o.ico) || '',
      nace: (o && o.nace && o.nace[0]) || '',
      region: (o && o.kraj) || n.kraj || '',
      jobTitle: n.inzerat.nazev || '',
      jobUrl: n.inzerat.nazev ? (n.inzerat.odkaz || '') : '',
      jobSalaryMin: n.inzerat.mzdaCzk || 0,
      jobPosted: n.inzerat.den || null,
      score: n.skore.body || 0,
      selectionReasons: (n.skore.duvody||[]).map(x=>text(x).slice(0,500)).slice(0,20),
      sources: [...(n.sources||[]),...((o&&o.sources)||[])].slice(0,20),
      excluded: !!n.skore.vyrazeno,
      excludedWhy: n.skore.proc || '',
      website: n.web || '',
      audit: n.audit || [],
      lide: (n.lide || []).slice(0, 5).map(function (c) {
        return {
          jmeno: c.jmeno || '',
          funkce: c.funkce || '',
          linkedinUrl: c.profil || '',
          xrayUrl: c.xray || '',
          sources: (c.sources||[]).slice(0,20),
          observations: (c.observations||[]).map(x=>text(x).slice(0,500)).slice(0,20),
          profileEvidence: c.profileEvidence || {confidence:'none',needsReview:true,matchedName:false,matchedCompany:false,candidates:[]}
        };
      })
    });
  });
  return firmy;
}

/* ---------- beh ---------- */


/* CO UZ BYLO ZAPSANO. Kdyz bezi s onUsage (produkcni cesta beh.js),
   kazdy placeny dotaz se rezervuje jeste pred tim, nez vyjde, takze
   ucetnictvi uz v tabulce je a zapis.js to nesmi zapsat podruhe.
   Kdyz onUsage neni (prikazova radka bez klicu), odvedeno zustava
   nula a zapis.js zapise cely soucet, jako drive.

   Rozdil misto dvojiho zapisu resi to, ze sber pise do
   spotreba.json, co uz odvedl, a zapis.js si to odecte. Vraci
   upravenou kopii options, ne meni puvodni objekt: main si necha
   volatele premeny, coz by jim mohlo prepsat konfiguraci behu.

   Jen otevrena sluzba, ktera spocita, ne zapisuje. */
function obalOdvedeneho(options) {
  const odvedeno = {serper: 0, places: 0};
  const puvodni = options && options.onUsage;
  if (!puvodni) return {options: options || {}, odvedeno};
  const zabaleny = Object.assign({}, options, {onUsage: async (source, credits) => {
    const kus = credits || 1;
    const r = await puvodni(source, kus);
    if (source === 'serper') odvedeno.serper += kus;
    else if (source === 'places') odvedeno.places += kus;
    return r;
  }});
  return {options: zabaleny, odvedeno};
}
async function main(options) {
  options = options || {};
  const koren = __dirname;
  const cile = options.cile || JSON.parse(fs.readFileSync(path.join(koren, 'cile.json'), 'utf8'));
  const environment=options.env||process.env;
  const serperKey = String(environment.SERPER_KEY || '').trim();
  const placesKey = String(environment.PLACES_KEY || '').trim();
  if (!serperKey) console.log('SBER bez Serperu: profily se nedohledavaji, leady cekaji v K potvrzeni.');
  if (!placesKey) console.log('SBER bez Places: jede se jen z inzeratu.');

  const aktivni = (cile.cile || []).filter(function (c) { return c && c.aktivni !== false; });
  if (!aktivni.length) {
    console.log('SBER zadny aktivni cil, neni co hledat.');
    throw new Error('No active search targets');
  }

  const davka = [];
  const limit = strop(cile, 'tydenniLimit', 60);
  const knownNames = new Set(), knownIcos = new Set();
  const nameKey = (name,country) => String(country || '').toUpperCase()+'|'+normaNazvu(name);
  for (const company of options.excludeCompanies || []) {
    if(company.name_norm || company.nameNorm || company.name) knownNames.add(nameKey(company.name_norm || company.nameNorm || company.name,company.country || company.zeme));
    if(company.ico) knownIcos.add(String(company.country || company.zeme || '').toUpperCase()+'|'+String(company.ico));
  }
  let accepted = 0, successfulSources = 0;
  function accept(name,country) {
    const norm = normaNazvu(name), key = nameKey(name,country);
    if(!norm || accepted >= limit || knownNames.has(key)) return false;
    knownNames.add(key); accepted++; return true;
  }
  const SERPER_NA_BEH = strop(cile, 'serperNaBeh', 120);
  const PLACES_NA_BEH = strop(cile, 'placesNaBeh', 40);
  let serperZbyva = SERPER_NA_BEH;
  let serperCelkem = 0;
  let placesZbyva = PLACES_NA_BEH;
  let placesCelkem = 0;
  const {options: moznosti, odvedeno} = obalOdvedeneho(options);
  options = moznosti;
  const varovani = [];

  for (const cil of aktivni) {
    if (accepted >= limit) break;
    /* Zdroje firem. Inzeraty jdou kolem dokola vypinacem v cile.json
       (rozhodnuti: lov jede pres Places, registry a LinkedIn, zadne
       portaly). Vypnute zdroje se ani nestahnou, ani nezapoctou. */
    const inzeraty = [];
    const videneOdkazy = {};
    if (cile.inzeraty !== false) {
    const zdroje = [];
    (cil.jobs_cz_rubriky || []).forEach(function (r) {
      zdroje.push({ portal: 'jobs.cz', rubrika: r, zeme: 'CZ' });
    });
    (cil.profesia_rubriky || []).forEach(function (r) {
      zdroje.push({ portal: 'profesia.sk', rubrika: r, zeme: 'SK' });
    });
    for (const zdroj of zdroje) {
      const host = zdroj.portal === 'jobs.cz' ? 'www.jobs.cz' : 'www.profesia.sk';
      const cesta = zdroj.portal === 'jobs.cz'
        ? '/prace/' + zdroj.rubrika + '/'
        : '/praca/' + zdroj.rubrika + '/';
      const zakaz = await robotsZakazuje(host, cesta);
      if (zakaz) {
        varovani.push(zdroj.portal + ' ' + zdroj.rubrika + ': robots zakazuje ' + zakaz);
        continue;
      }
      for (let strana = 1; strana <= LIMIT_STRANEK; strana++) {
        if (accepted >= limit) break;
        const zaklad = 'https://' + host + cesta;
        const url = strana > 1 ? zaklad + '?page=' + strana : zaklad;
        const odp = await stahni(url);
        if (odp.status !== 200 || !odp.telo) break;
        const karty = rozdelKarty(odp.telo, zdroj.portal);
        if (!karty.length) {
          varovani.push(zdroj.portal + ' ' + zdroj.rubrika + ': strana 200 a zadna karta, znacky se zmenily?');
          break;
        }
        successfulSources++;
        let nove = 0;
        karty.forEach(function (karta) {
          const radek = zdroj.portal === 'jobs.cz' ? kartaJobsCz(karta) : kartaProfesia(karta);
          if (!radek || !radek.odkaz || videneOdkazy[radek.odkaz]) return;
          videneOdkazy[radek.odkaz] = true;
          if (!accept(radek.firma,cil.zeme)) return;
          radek.sources=[{url,title:(radek.nazev||radek.firma).slice(0,300),quote:(radek.nazev||radek.firma).slice(0,1000),kind:'job_listing',retrievedVia:'listing_html',pageFetched:true}];
          inzeraty.push(radek);
          nove++;
        });
        if (!nove) break;
        await cekej(nahodne(PRODLEVA_VYPIS_MIN, PRODLEVA_VYPIS_MAX));
      }
    }

    /* prace.cz hleda volnym textem: klicova slova cile. */
    const klicova = (cil.pozitivni || []).slice(0, 4);
    for (const slovo of klicova) {
      if (accepted >= limit) break;
      const zakaz = await robotsZakazuje('www.prace.cz', '/nabidky/');
      if (zakaz) {
        varovani.push('prace.cz: robots zakazuje ' + zakaz);
        break;
      }
      const url = 'https://www.prace.cz/nabidky/?q%5B%5D=' + encodeURIComponent(slovo);
      const odp = await stahni(url);
      if (odp.status !== 200 || !odp.telo) continue;
      const karty = rozdelKarty(odp.telo, 'prace.cz');
      if(karty.length) successfulSources++;
      karty.forEach(function (karta) {
        const radek = kartaPraceCz(karta);
        if (!radek || !radek.odkaz || videneOdkazy[radek.odkaz]) return;
        videneOdkazy[radek.odkaz] = true;
        if (!accept(radek.firma,cil.zeme)) return;
        radek.sources=[{url,title:(radek.nazev||radek.firma).slice(0,300),quote:(radek.nazev||radek.firma).slice(0,1000),kind:'job_listing',retrievedVia:'listing_html',pageFetched:true}];
        inzeraty.push(radek);
      });
      await cekej(nahodne(PRODLEVA_VYPIS_MIN, PRODLEVA_VYPIS_MAX));
    }
    } /* konec vetve inzeraty: pri vypnuti se nejde ani na jeden portal */

    /* Google Places: dotazy cile, kazdy zvlast. Bez vlastniho stropu
       na beh by jeden stihavy cil vycerpal rozpocet za vsechny. */
    const dotazyPlaces = (cil.places && cil.places.dotazy) ||
      ((cil.places && cil.places.dotaz) ? [cil.places.dotaz] : []);
    for (const dotazPlaces of dotazyPlaces) {
      if (!placesKey || placesZbyva <= 0) break;
      if (accepted >= limit) break;
      if (options.onUsage) await options.onUsage('places');
      placesZbyva--;
      placesCelkem++;
      const odp = await placesHledej(placesKey, dotazPlaces);
      successfulSources++;
      const mista = (odp && odp.places) || [];
      mista.forEach(function (m) {
        const jmeno = text(((m && m.displayName) || {}).text);
        if (!accept(jmeno,cil.zeme)) return;
        inzeraty.push({
          nazev: '', firma: jmeno,
          odkaz: ((m && m.websiteUri) || ''),
          lokalita: text(m && m.formattedAddress),
          mzda: '', zverejneno: '', zdroj: 'places',
          sources:[{url:'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(jmeno)+(m.id?'&query_place_id='+encodeURIComponent(m.id):''),
            title:jmeno.slice(0,300),quote:text(m.formattedAddress||'').slice(0,1000),kind:'places',retrievedVia:'places_api',pageFetched:false}]
        });
      });
      await cekej(nahodne(PRODLEVA_VYPIS_MIN, PRODLEVA_VYPIS_MAX));
    }

    /* Obohaceni, skore, profily: firma po firme, seriove. */
    const nalezy = [];
    for (const inz of inzeraty) {
      const mzdaCzk = mzdaKc(inz.mzda);
      const den = inz.zverejneno
        ? (relativniDen(inz.zverejneno) || (/^[0-9]{4}-/.test(inz.zverejneno) ? inz.zverejneno : null))
        : null;
      const inzerat = {
        nazev: inz.nazev, odkaz: inz.odkaz, mzdaCzk: mzdaCzk, den: den,
        kraj: (cil.kraje || []).find(function (k) {
          return inz.lokalita && normaNazvu(inz.lokalita).indexOf(normaNazvu(k).slice(0, 4)) >= 0;
        }) || ''
      };
      // ARES is Czech only. A Slovak name match in the Czech registry would
      // attach a person from an unrelated company; keep SK unverified instead.
      const obohaceni = cil.zeme==='CZ'?await aresObohaceni(inz.firma,inz.zdroj==='places'?inz.odkaz:'',options.http):null;
      if(obohaceni && obohaceni.ico) {
        const icoKey = String(cil.zeme).toUpperCase()+'|'+String(obohaceni.ico);
        if(knownIcos.has(icoKey)) continue;
        knownIcos.add(icoKey);
      }
      const proc = vyrazeni(inz.firma, obohaceni, cil);
      let vysledek;
      if (proc) {
        vysledek = { body: 0, duvody: [], vyrazeno: true, proc: proc };
      } else {
        vysledek = skore(inzerat, obohaceni, cil);
      }
      /* Cinitele: prvni dva rozhodujici, zbytek se necha na priste. */
      const lide = [];
      const cinitele = vysledek.vyrazeno?[]:((obohaceni && obohaceni.cinitele) || []).slice(0, 2);
      for (const cin of cinitele) {
        const cele = text(cin.jmeno + ' ' + cin.prijmeni);
        let nalez = { jmeno: cele, funkce: cin.funkce || '', profil: '', xray: '',
          sources:(cin.sources||[]).slice(),observations:cin.funkce?['ARES uvádí funkci: '+cin.funkce]:[],
          profileEvidence:{confidence:'none',needsReview:true,matchedName:false,matchedCompany:false,candidates:[]} };
        if (serperKey && serperZbyva > 0) {
          const companyName = obohaceni?.nazev || inz.firma;
          const dotaz = cele + ' ' + companyName + ' site:linkedin.com/in';
          if (options.onUsage) await options.onUsage('serper');
          const odp = await serperHledej(serperKey, dotaz, serperZbyva);
          serperZbyva--;
          serperCelkem++;
          nalez.xray = 'https://www.google.com/search?q=' + encodeURIComponent(dotaz);
          const vyber = odp ? serperVyber(dotaz, odp, cele, companyName) : null;
          if(vyber) {
            nalez.sources=nalez.sources.concat(vyber.sources);
            nalez.profileEvidence={confidence:vyber.confidence,needsReview:true,matchedName:vyber.sediJmeno,
              matchedCompany:vyber.sediFirma,candidates:vyber.candidates};
          }
          if (vyber && vyber.profil) {
            // Profil se bere vzdy, kdyz sedi jmeno. Drive to vyzadovalo
            // jeste `vyber.sediFirma`, takze shoda jen na jmeno skoncila
            // tim, ze se profil ulozila do xray a neposlala se. Overeni
            // profilu proti zaznamu o firme je az v `profile-research.js`.
            nalez.profil = vyber.profil;
          }
        }
        lide.push(nalez);
      }
      if(!vysledek.vyrazeno&&!lide.some(p=>p.profil)&&serperKey&&serperZbyva>0) {
        if(options.onUsage)await options.onUsage('serper');
        const companyName=obohaceni?.nazev||inz.firma;
        const found=firemniProfily(await serperHledej(serperKey,companyName+' site:linkedin.com/in (founder OR majitel OR jednatel OR ředitel)',serperZbyva),companyName);
        serperZbyva--;serperCelkem++;
        for(const candidate of found){
          const existing=lide.find(p=>slova(p.jmeno).join(' ')===slova(candidate.jmeno).join(' '));
          if(!existing)lide.push(candidate);
          else if(!existing.profil)Object.assign(existing,{profil:candidate.profil,xray:candidate.xray,profileEvidence:candidate.profileEvidence,sources:existing.sources.concat(candidate.sources)});
        }
      }
      nalezy.push({ firma: inz.firma, inzerat: inzerat, obohaceni: obohaceni, skore: vysledek, lide: lide,sources:inz.sources||[],
        web: (inz.zdroj === 'places' && /^https?:\/\//i.test(inz.odkaz)) ? inz.odkaz.split('?')[0] : '' });
    }

    const firmyCile = slozDavku(cil, nalezy.filter(function (n) {
      return !n.skore.vyrazeno || n.lide.length;
    }));
    firmyCile.forEach(function (f) { davka.push(f); });
  }

  varovani.forEach(function (v) { console.log('SBER varovani: ' + v); });
  if (!davka.length && !successfulSources && limit > 0) {
    console.log('SBER zadna firma, koncim kodem 1.');
    throw new Error('No companies found; check targets and search credentials');
  }
  if (options.memory) return {davka: davka,
    spotreba: {serper: serperCelkem, places: placesCelkem}};
  const cil = path.join(koren, 'data', 'davka.json');
  fs.mkdirSync(path.dirname(cil), { recursive: true });
  fs.writeFileSync(cil, JSON.stringify(davka, null, 2) + '\n');
  /* Spotreba placenych zdroju pro zapis: mesicni strop hlida
     databaze, tenhle soubor je jen jeji vstup. Pole `odvedeno`
     rika, kolik z toho sber uz rezervoval sam pred dotazem, aby
     zapis.js neodectel nikdy dvojite. Bez onUsage je nula a zapis
     zapise cely soucet. */
  const mesic = denISO(new Date()).slice(0, 7);
  fs.writeFileSync(path.join(koren, 'data', 'spotreba.json'),
    JSON.stringify({ mesic: mesic, serper: serperCelkem, places: placesCelkem,
      odvedeno: { serper: odvedeno.serper, places: odvedeno.places } }, null, 2) + '\n');
  console.log('SBER hotovo: ' + davka.length + ' firem, serper dotazu ' + serperCelkem +
    ', places dotazu ' + placesCelkem +
    ' (z toho odvedeno pred dotazem: ' + (odvedeno.serper + odvedeno.places) + ') -> ' + cil);
}


/* REZERVACE Z PRIKAZOVE RADKY. Produkci pocitaji dotazy pred tim, nez
   vyjdou (beh.js predava onUsage). Z prikazove radky se to dlouho
   nedelo, takze sber penize utratil a ucetnictvi dopisal az zapis.js,
   ktery az bezi. Mesicni strop to nemohl zastavit, jen to mohl
   zapsat. Tady se pri klicich zavola stejna databazova funkce pred
   kazdym placenym dotazem, a odmitnuti beh ukonci drive, nez vyjde.

   Bez HUNT_SUPABASE_URL a HUNT_SUPABASE_KLIC se spise bez rezervace
   a zapis.js odecte cely soucet, jako predtim: suchy beh musi zustat
   suchy, ne musi spadnout. */
async function rezervaceZRadky() {
  const url = String(process.env.HUNT_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  /* Cteni klice je v lihunt/klic.js, sdilene se zapisem. Stejne jako
     zapis.js tak bere i novy sb_secret_ ze SUPABASE_SECRET_KEYS, a ten
     nesmi jet v Authorization, protoze to neni JWT. */
  const k = klic(process.env);
  if (!url || !k.klic) return undefined;
  const mesic = denISO(new Date()).slice(0, 7);
  return async (source, credits) => {
    const r = await fetch(url + '/rest/v1/rpc/li_record_search_usage', {
      method: 'POST',
      headers: hlavicky(k),
      body: JSON.stringify({ usage_account: null, usage_source: source,
        usage_month: mesic, usage_credits: credits || 1 })
    });
    const telo = await r.text();
    if (!r.ok) {
      let msg = telo;
      try { msg = (JSON.parse(telo) || {}).message || telo; } catch (e) { /* surovy text */ }
      throw new Error('SBER mesicni strop odmitl ' + source + ': ' + msg);
    }
    try { return JSON.parse(telo); } catch (e) { return telo; }
  };
}

if (require.main === module) rezervaceZRadky()
  .then(onUsage => main({ onUsage }))
  .catch(e => { console.error(e.message); process.exitCode = 1; });

module.exports = {
  firemniProfily,
  sber: main, aresNameVariants, aresObohaceni, nejlepsiShoda,
  slozDavku: slozDavku, skore: skore, vyrazeni: vyrazeni,
  najdiProfilyOsob, dotazTokeny, obalOdvedeneho: obalOdvedeneho,
  relativniDen: relativniDen, mzdaKc: mzdaKc, normaNazvu: normaNazvu,
  podobnost: podobnost, kartaJobsCz: kartaJobsCz, kartaPraceCz: kartaPraceCz,
  kartaProfesia: kartaProfesia, serperVyber: serperVyber, profilUrl:profilUrl,aresCinitele:aresCinitele
};
