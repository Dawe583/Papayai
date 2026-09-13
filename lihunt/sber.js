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
 * NULA FIREM SHODI BEH S CHYBOU. Naplanovana uloha, ktera tise vraci
 * nuly, je nejhorsi mozny stav: takhle prijde e-mail z GitHubu.
 *
 * Vystup: lihunt/data/davka.json. Adresar data/ do repozitare nepatri
 * (lihunt/.gitignore), je to mezikrok mezi pracemi. */

'use strict';

const fs = require('fs');
const path = require('path');

const UA = 'Mozilla/5.0 (compatible; Papayai-lihunt/1; +https://dsakapp.vercel.app)';
const PRODLEVA_VYPIS_MIN = 3000;
const PRODLEVA_VYPIS_MAX = 5000;
const PRODLEVA_ARES = 500;
const LIMIT_STRANEK = 3;
const CERSTVOST_DNU = 14;
const SHODA_MIN = 0.82;
const SERPER_MESICNE = 500;
/* Stropy na beh z cile.json, ne z hlavy: mesicni stopu hlida soucet
   v li_search_usage (pise ho zapis), behly strop chrani jeden beh
   pred utekem. 4 behy po 120 je 480, tedy pod mesicnich 500. */
function strop(cile, klic, vychozi) {
  const n = Math.round(Number(cile[klic]));
  return isFinite(n) && n > 0 ? n : vychozi;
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
  const x = normaNazvu(a), y = normaNazvu(b);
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
    if (r.status !== 200) return null;
    return await r.json().catch(function () { return null; });
  } catch (e) {
    return null;
  }
}

async function aresGet(url) {
  await aresPauza();
  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'application/json' },
      signal: AbortSignal.timeout(25000)
    });
    if (r.status !== 200) return null;
    return await r.json().catch(function () { return null; });
  } catch (e) {
    return null;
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
    nace: Array.isArray(zaznam.czNace2008) ? zaznam.czNace2008.map(String) : [],
    kraj: sidlo.nazevKraje || '',
    obec: sidlo.nazevObce || '',
    vznik: zaznam.datumVzniku || ''
  };
}

async function aresObohaceni(nazev) {
  const vysledek = await aresPost('/ekonomicke-subjekty/vyhledat',
    { start: 0, pocet: 10, obchodniJmeno: nazev });
  const kandidati = (vysledek && vysledek.ekonomickeSubjekty) || [];
  const shoda = nejlepsiShoda(nazev, kandidati);
  if (!shoda) return null;
  const zaklad = aresRozbor(shoda);
  const detail = await aresGet(ARES + '/ekonomicke-subjekty/' + zaklad.ico);
  const plne = detail ? aresRozbor(detail) : zaklad;
  plne.ico = zaklad.ico;
  const velikost = await aresGet(ARES + '/ekonomicke-subjekty-res/' + zaklad.ico);
  let kodVelikosti = '';
  try {
    const zaznamy = (velikost && velikost.zaznamy) || [{}];
    const udaje = zaznamy[0].statistickeUdaje || {};
    kodVelikosti = String(udaje.kategoriePoctuPracovniku || '');
  } catch (e) { kodVelikosti = ''; }
  plne.velikost = kodVelikosti;
  const rejstrik = await aresGet(ARES + '/ekonomicke-subjekty-vr/' + zaklad.ico);
  const cinitele = [];
  try {
    ((rejstrik && rejstrik.zaznamy) || []).forEach(function (zaznam) {
      ((zaznam && zaznam.statutarniOrgany) || []).forEach(function (organ) {
        ((organ && organ.clenoveOrganu) || []).forEach(function (clen) {
          if (!clen || clen.datumVymazu) return;
          const osoba = clen.fyzickaOsoba || {};
          const jmeno = text(osoba.jmeno), prijmeni = text(osoba.prijmeni);
          if (!prijmeni) return;
          const clenstvi = clen.clenstvi || {};
          const funkce = clenstvi.funkce || {};
          const nazevFunkce = text(funkce.nazev);
          if (!cinitele.some(function (c) { return c.jmeno === jmeno && c.prijmeni === prijmeni; })) {
            cinitele.push({ jmeno: jmeno, prijmeni: prijmeni, funkce: nazevFunkce });
          }
        });
      });
    });
  } catch (e) { /* registr bez organu: firma bez cinitele */ }
  plne.cinitele = cinitele;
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
    if (r.status !== 200) return null;
    return await r.json().catch(function () { return null; });
  } catch (e) {
    return null;
  }
}

/* Profil se ulozi jen kdyz sedi jmeno i firma. Jen jmeno znamena
   vlajecku K potvrzeni, nic jineho nic. Spatne prirazeny profil je
   horsi nez zadny. */
function serperVyber(dotaz, odpoved, jmeno, firma) {
  const vysledky = (odpoved && odpoved.organic) || [];
  const hJmeno = normaNazvu(jmeno).split(' ').filter(Boolean);
  const hFirma = normaNazvu(firma).split(' ').filter(function (w) {
    return w.length > 3 && ['sro', 'spol', 'firma'].indexOf(w) < 0;
  });
  for (const v of vysledky) {
    const odkaz = String((v && v.link) || '');
    if (odkaz.indexOf('linkedin.com/in/') < 0) continue;
    const titulek = normaNazvu((v && v.title) || '');
    const sediJmeno = hJmeno.length > 0 && hJmeno.every(function (w) {
      return w.length < 3 || titulek.indexOf(w) >= 0;
    });
    if (!sediJmeno) continue;
    const sediFirma = hFirma.length > 0 && hFirma.some(function (w) {
      return titulek.indexOf(w) >= 0;
    });
    return { profil: odkaz.split('?')[0], sediJmeno: true, sediFirma: sediFirma };
  }
  return null;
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
    if (r.status !== 200) return null;
    return await r.json().catch(function () { return null; });
  } catch (e) {
    return null;
  }
}

/* ---------- skore a vyrazeni (vahy z lauotomation/score.py) ---------- */

function cerstvy(zverejneno) {
  if (!zverejneno) return false;
  const den = relativniDen(zverejneno) || (/^[0-9]{4}-/.test(zverejneno) ? zverejneno : null);
  if (!den) return false;
  return (Date.now() - new Date(den + 'T00:00:00Z').getTime()) <= CERSTVOST_DNU * 86400000;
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
  if (inzerat.zverejneno && cerstvy(inzerat.zverejneno)) {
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
      ico: (o && o.ico) || '',
      nace: (o && o.nace && o.nace[0]) || '',
      region: (o && o.kraj) || n.kraj || '',
      jobTitle: n.inzerat.nazev || '',
      jobUrl: n.inzerat.odkaz || '',
      jobSalaryMin: n.inzerat.mzdaCzk || 0,
      jobPosted: n.inzerat.den || null,
      score: n.skore.body || 0,
      excluded: !!n.skore.vyrazeno,
      excludedWhy: n.skore.proc || '',
      website: n.web || '',
      audit: n.audit || [],
      lide: (n.lide || []).slice(0, 5).map(function (c) {
        return {
          jmeno: c.jmeno || '',
          funkce: c.funkce || '',
          linkedinUrl: c.profil || '',
          xrayUrl: c.xray || ''
        };
      })
    });
  });
  return firmy;
}

/* ---------- beh ---------- */

async function main() {
  const koren = __dirname;
  const cile = JSON.parse(fs.readFileSync(path.join(koren, 'cile.json'), 'utf8'));
  const serperKey = String(process.env.SERPER_KEY || '').trim();
  const placesKey = String(process.env.PLACES_KEY || '').trim();
  if (!serperKey) console.log('SBER bez Serperu: profily se nedohledavaji, leady cekaji v K potvrzeni.');
  if (!placesKey) console.log('SBER bez Places: jede se jen z inzeratu.');

  const aktivni = (cile.cile || []).filter(function (c) { return c && c.aktivni !== false; });
  if (!aktivni.length) {
    console.log('SBER zadny aktivni cil, neni co hledat.');
    process.exit(1);
  }

  const davka = [];
  const SERPER_NA_BEH = strop(cile, 'serperNaBeh', 120);
  const PLACES_NA_BEH = strop(cile, 'placesNaBeh', 40);
  let serperZbyva = SERPER_NA_BEH;
  let serperCelkem = 0;
  let placesZbyva = PLACES_NA_BEH;
  let placesCelkem = 0;
  const varovani = [];

  for (const cil of aktivni) {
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
        if (inzeraty.length >= cile.tydenniLimit) break;
        const zaklad = 'https://' + host + cesta;
        const url = strana > 1 ? zaklad + '?page=' + strana : zaklad;
        const odp = await stahni(url);
        if (odp.status !== 200 || !odp.telo) break;
        const karty = rozdelKarty(odp.telo, zdroj.portal);
        if (!karty.length) {
          varovani.push(zdroj.portal + ' ' + zdroj.rubrika + ': strana 200 a zadna karta, znacky se zmenily?');
          break;
        }
        let nove = 0;
        karty.forEach(function (karta) {
          const radek = zdroj.portal === 'jobs.cz' ? kartaJobsCz(karta) : kartaProfesia(karta);
          if (!radek || !radek.odkaz || videneOdkazy[radek.odkaz]) return;
          videneOdkazy[radek.odkaz] = true;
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
      if (inzeraty.length >= cile.tydenniLimit) break;
      const zakaz = await robotsZakazuje('www.prace.cz', '/nabidky/');
      if (zakaz) {
        varovani.push('prace.cz: robots zakazuje ' + zakaz);
        break;
      }
      const url = 'https://www.prace.cz/nabidky/?q%5B%5D=' + encodeURIComponent(slovo);
      const odp = await stahni(url);
      if (odp.status !== 200 || !odp.telo) continue;
      const karty = rozdelKarty(odp.telo, 'prace.cz');
      karty.forEach(function (karta) {
        const radek = kartaPraceCz(karta);
        if (!radek || !radek.odkaz || videneOdkazy[radek.odkaz]) return;
        videneOdkazy[radek.odkaz] = true;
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
      if (inzeraty.length >= cile.tydenniLimit) break;
      const odp = await placesHledej(placesKey, dotazPlaces);
      placesZbyva--;
      placesCelkem++;
      const mista = (odp && odp.places) || [];
      mista.forEach(function (m) {
        const jmeno = text(((m && m.displayName) || {}).text);
        if (!jmeno || inzeraty.length >= cile.tydenniLimit) return;
        inzeraty.push({
          nazev: '', firma: jmeno,
          odkaz: ((m && m.websiteUri) || ''),
          lokalita: text(m && m.formattedAddress),
          mzda: '', zverejneno: '', zdroj: 'places'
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
      const obohaceni = await aresObohaceni(inz.firma);
      const proc = vyrazeni(inz.firma, obohaceni, cil);
      let vysledek;
      if (proc) {
        vysledek = { body: 0, duvody: [], vyrazeno: true, proc: proc };
      } else {
        vysledek = skore(inzerat, obohaceni, cil);
      }
      /* Cinitele: prvni dva rozhodujici, zbytek se necha na priste. */
      const lide = [];
      const cinitele = ((obohaceni && obohaceni.cinitele) || []).slice(0, 2);
      for (const cin of cinitele) {
        const cele = text(cin.jmeno + ' ' + cin.prijmeni);
        let nalez = { jmeno: cele, funkce: cin.funkce || '', profil: '', xray: '' };
        if (serperKey && serperZbyva > 0) {
          const dotaz = cele + ' ' + inz.firma + ' site:linkedin.com/in';
          const odp = await serperHledej(serperKey, dotaz, serperZbyva);
          serperZbyva--;
          serperCelkem++;
          nalez.xray = 'https://www.google.com/search?q=' + encodeURIComponent(dotaz);
          const vyber = odp ? serperVyber(dotaz, odp, cele, inz.firma) : null;
          if (vyber && vyber.sediJmeno && vyber.sediFirma) {
            nalez.profil = vyber.profil;
          } else if (vyber && vyber.sediJmeno) {
            nalez.xray = vyber.profil;
          }
        }
        lide.push(nalez);
      }
      nalezy.push({ firma: inz.firma, inzerat: inzerat, obohaceni: obohaceni, skore: vysledek, lide: lide,
        web: (inz.zdroj === 'places' && /^https?:\/\//i.test(inz.odkaz)) ? inz.odkaz.split('?')[0] : '' });
    }

    const firmyCile = slozDavku(cil, nalezy.filter(function (n) {
      return !n.skore.vyrazeno || n.lide.length;
    }));
    firmyCile.forEach(function (f) { davka.push(f); });
  }

  varovani.forEach(function (v) { console.log('SBER varovani: ' + v); });
  if (!davka.length) {
    console.log('SBER zadna firma, koncim kodem 1.');
    process.exit(1);
  }
  const cil = path.join(koren, 'data', 'davka.json');
  fs.mkdirSync(path.dirname(cil), { recursive: true });
  fs.writeFileSync(cil, JSON.stringify(davka, null, 2) + '\n');
  /* Spotreba placenych zdroju pro zapis: mesicni stopu hlida soucet
     v li_search_usage, tenhle soubor je vstup pro nej. */
  const mesic = denISO(new Date()).slice(0, 7);
  fs.writeFileSync(path.join(koren, 'data', 'spotreba.json'),
    JSON.stringify({ mesic: mesic, serper: serperCelkem, places: placesCelkem }, null, 2) + '\n');
  console.log('SBER hotovo: ' + davka.length + ' firem, serper dotazu ' + serperCelkem +
    ', places dotazu ' + placesCelkem + ' -> ' + cil);
}

if (require.main === module) main();

module.exports = {
  slozDavku: slozDavku, skore: skore, vyrazeni: vyrazeni,
  relativniDen: relativniDen, mzdaKc: mzdaKc, normaNazvu: normaNazvu,
  podobnost: podobnost, kartaJobsCz: kartaJobsCz, kartaPraceCz: kartaPraceCz,
  kartaProfesia: kartaProfesia, serperVyber: serperVyber
};
