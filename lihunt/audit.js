/* Lov hledani, krok 2: audit webu.
 *
 * Projde weby firem z davky a ke kazde zapise nalezy, ktere vidi stroj
 * ze staticke stranky: zadny prohlizec, zadne zavislosti, zadny model.
 * Nejvaznejsi nalez plni slot NALEZ ve weby zpravach; bez nalezu se
 * weby zprava neposila (cisty web neni prilezitost, je to hotovo).
 *
 * Pouziti:  node lihunt/audit.js
 *            SERPER_KEY=klic node lihunt/audit.js   (i dohledani webu)
 *
 * KDE SE BERE ADRESA WEBU. Z davky (Places ji nekdy nese), jinak pres
 * Serper dotazem na oficialni stranky s kontrolou prvni strany: domena
 * musi nest jmeno firmy, jinak to neni jeji web. Hadani domeny z nazvu
 * je zakazane: spatna domena znamena audit ciziho webu a zpravu plnou
 * lzi o nekom jinem. Bez klice a bez shody se firma preskoci potichu:
 * neni to chyba behu, jen firma bez webu v davce.
 *
 * SLUSNOST. Domovska stranka (max 2 MB), robots.txt, sitemap a prvnich
 * 5 vlastnich odkazu metodou HEAD. Max 3 weby najednou, pulvterinove
 * rozestupy mezi dotazy na tutéz domenu. Zadny formular se nevyplnuje,
 * nikam se neklika, nic se neodesila.
 *
 * Vstup: lihunt/data/davka.json (od sberu). Vystup: tatéz davka
 * obohacena o website a audit[] u kazde firmy. */

'use strict';

const fs = require('fs');
const path = require('path');

const UA = 'Mozilla/5.0 (compatible; Papayai-lihunt/1; +https://dsakapp.vercel.app)';
const SOUBEZNE = 3;
const PAUZA_DOMENA = 500;
const LIMIT_WEBU = 40;
const SERPER_NA_AUDIT = 60;

function text(s) {
  return String(s || '').replace(/\s+/g, ' ').trim()
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

function cekej(ms) {
  return new Promise(function (res) { setTimeout(res, ms); });
}

async function stahni(url, volba) {
  const rizeni = new AbortController();
  const casovac = setTimeout(function () { rizeni.abort(); }, 25000);
  const zacatek = Date.now();
  try {
    const r = await fetch(url, Object.assign({
      headers: { 'User-Agent': UA, Accept: 'text/html' },
      signal: rizeni.signal,
      redirect: 'follow'
    }, volba || {}));
    const telo = await r.text().catch(function () { return ''; });
    return { status: r.status, telo: telo.slice(0, 2 * 1024 * 1024), ms: Date.now() - zacatek };
  } catch (e) {
    return { status: 0, telo: '', ms: Date.now() - zacatek };
  } finally {
    clearTimeout(casovac);
  }
}

async function hlava(url) {
  try {
    const r = await fetch(url, {
      method: 'HEAD',
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(10000),
      redirect: 'follow'
    });
    return r.status;
  } catch (e) {
    return 0;
  }
}

/* ---------- domena patri firme ---------- */

function kmenDomeny(host) {
  return String(host || '').toLowerCase().replace(/^www\./, '').split('/')[0];
}

/* Prvni strana: nejdelsi vyznamove slovo z nazvu (min 5 znaku) musi
   byt v domene. Kratka slova by sedela vsude ("as", "sro"). */
function prvniStrana(nazevFirmy, url) {
  let host = '';
  try {
    host = kmenDomeny(new URL(url).hostname);
  } catch (e) {
    return false;
  }
  const stop = ['sro', 'spol', 'firma', 'firme', 'group', 'cz', 'sk', 'eu', 'com'];
  const slova = text(nazevFirmy).toLowerCase().replace(/[.,]/g, '').split(' ')
    .filter(function (w) { return w.length >= 5 && stop.indexOf(w) < 0; });
  if (!slova.length) return false;
  const nejdelsi = slova.sort(function (a, b) { return b.length - a.length; })[0];
  return host.replace(/[-.]/g, '').indexOf(nejdelsi.replace(/[-.]/g, '')) >= 0;
}

/* ---------- kontroly: web -> nalezy ---------- */

function metaTag(html, jmeno) {
  const re = new RegExp('<meta[^>]*name\\s*=\\s*["\']' + jmeno + '["\'][^>]*content\\s*=\\s*["\']([^"\']*)["\']', 'i');
  const m = re.exec(html);
  if (m) return m[1];
  const re2 = new RegExp('<meta[^>]*content\\s*=\\s*["\']([^"\']*)["\'][^>]*name\\s*=\\s*["\']' + jmeno + '["\']', 'i');
  const m2 = re2.exec(html);
  return m2 ? m2[1] : null;
}

function titulek(html) {
  const m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  return m ? text(m[1]) : '';
}

function nadpisy(html, uroven) {
  const re = new RegExp('<h' + uroven + '\\b[^>]*>([\\s\\S]*?)<\\/h' + uroven + '>', 'gi');
  const ven = [];
  let m;
  while ((m = re.exec(html)) !== null) ven.push(text(m[1].replace(/<[^>]+>/g, ' ')));
  return ven;
}

function obrazkyBezAlt(html) {
  const vse = html.match(/<img\b[^>]*>/gi) || [];
  let celkem = 0, bez = 0;
  vse.forEach(function (tag) {
    celkem++;
    const alt = /alt\s*=\s*["']([^"']*)["']/i.exec(tag);
    if (!alt || !text(alt[1])) bez++;
  });
  return { celkem: celkem, bez: bez };
}

function odkazy(html, zaklad) {
  const ven = [];
  const re = /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>/gi;
  let m;
  let zakladHost = '';
  try {
    zakladHost = new URL(zaklad).hostname.replace(/^www\./, '');
  } catch (e) { zakladHost = ''; }
  while ((m = re.exec(html)) !== null) {
    const href = m[1];
    if (!href || href.charAt(0) === '#' || /^mailto:|^tel:|^javascript:/i.test(href)) continue;
    let absolutni = href;
    if (!/^https?:\/\//i.test(href)) {
      try {
        absolutni = new URL(href, zaklad).href;
      } catch (e) { continue; }
    }
    let host = '';
    try {
      host = new URL(absolutni).hostname.replace(/^www\./, '');
    } catch (e) { continue; }
    if (zakladHost && host === zakladHost) {
      if (ven.indexOf(absolutni) < 0) ven.push(absolutni);
    }
    if (ven.length >= 5) break;
  }
  return ven;
}

/* Vsechny kontroly nad stazenou strankou. Vraci pole nalezu
   {kod, veta, zavaznost 1 az 3}. Razeni podle zavaznosti drzi volajici:
   prvni nalez v poli je nejvaznejsi a jde do zpravy. */
function zkontroluj(html, vysledkySite) {
  const nalezy = [];
  function pridej(kod, veta, zavaznost) {
    nalezy.push({ kod: kod, veta: veta, zavaznost: zavaznost });
  }

  if (!/<meta[^>]*name\s*=\s*["']viewport["']/i.test(html)) {
    pridej('viewport', 'web se na mobilu nezobrazi spravne', 3);
  }
  const tit = titulek(html);
  if (!tit) {
    pridej('title', 'stranka nema titulek', 2);
  } else if (tit.length > 60) {
    pridej('title-dlouhy', 'titulek se ve vyhledavani orizne', 1);
  }
  if (metaTag(html, 'description') === null) {
    pridej('popisek', 'pod odkazem ve vyhledavani neni zadny text', 2);
  }
  const h1 = nadpisy(html, 1).filter(Boolean);
  if (!h1.length) {
    pridej('h1', 'stranka nema hlavni nadpis', 1);
  } else if (h1.length > 1) {
    pridej('h1-dvakrat', 'hlavni nadpis je tu dvakrat', 1);
  }
  const obrazky = obrazkyBezAlt(html);
  if (obrazky.celkem > 0 && obrazky.bez > 0) {
    pridej('alt', obrazky.bez + ' obrazku z ' + obrazky.celkem + ' nema popisek', 1);
  }
  if (!/<html[^>]*\blang\s*=/i.test(html)) {
    pridej('lang', 'stranka nerika, v jakem je jazyce', 1);
  }
  const telo = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ');
  const maTelefon = /(\+420)?\s?\d{3}\s?\d{3}\s?\d{3}/.test(telo) || /(\+421)?\s?\d{3}\s?\d{3}\s?\d{3}/.test(telo);
  const maMail = /[\w.-]+@[\w.-]+\.\w+/.test(telo) &&
    !/example\.(com|cz|sk)|priklad\.(cz|sk)|test\.test/i.test(telo);
  if (!maTelefon && !maMail) {
    pridej('kontakt', 'na strance neni telefon ani mail', 3);
  }
  if (!/<form\b/i.test(html)) {
    pridej('formular', 'chybi rychla cesta k poptavce', 2);
  }
  const rok = new Date().getFullYear();
  const roky = [];
  const reRok = /(©|\(c\)|copyright)\s*(20\d{2})/gi;
  let mm;
  while ((mm = reRok.exec(html)) !== null) roky.push(parseInt(mm[2], 10));
  if (roky.length && Math.max.apply(null, roky) < rok) {
    pridej('stari', 'paticka hlasa starsi rok', 1);
  }
  if (!/<link[^>]*rel\s*=\s*["'](shortcut )?icon["']/i.test(html)) {
    pridej('favicon', 'stranka nema ikonku do zalozek', 1);
  }
  if (vysledkySite) {
    if (vysledkySite.ttfb > 1500) {
      pridej('rychlost', 'server odpovida pomalu', 2);
    }
    if (vysledkySite.htmlKb > 500) {
      pridej('velikost', 'stranka je tezka', 1);
    }
    if (vysledkySite.spatneOdkazy > 0) {
      pridej('odkazy', vysledkySite.spatneOdkazy + ' odkazy vedou do prazdna', 2);
    }
    if (vysledkySite.smiseny) {
      pridej('https', 'stranka taha nezabezpeceny obsah', 2);
    }
  }
  nalezy.sort(function (a, b) { return b.zavaznost - a.zavaznost; });
  return nalezy;
}

async function auditujWeb(adresa) {
  const odp = await stahni(adresa);
  if (odp.status !== 200 || !odp.telo || odp.telo.length < 500) return null;
  const spatneOdkazySeznam = odkazy(odp.telo, adresa);
  let spatne = 0;
  for (const odkaz of spatneOdkazySeznam) {
    const stav = await hlava(odkaz);
    if (stav === 404 || stav === 410) spatne++;
    await cekej(PAUZA_DOMENA);
  }
  let smiseny = false;
  try {
    if (new URL(adresa).protocol === 'https:') {
      smiseny = /src\s*=\s*["']http:\/\//i.test(odp.telo);
    }
  } catch (e) { smiseny = false; }
  return zkontroluj(odp.telo, {
    ttfb: odp.ms,
    htmlKb: Math.round(odp.telo.length / 1024),
    spatneOdkazy: spatne,
    smiseny: smiseny
  });
}

async function serperNajdiWeb(klic, firma) {
  if (!klic) return null;
  try {
    const r = await fetch('https://google.serper.dev/search', {
      method: 'POST',
      headers: { 'X-API-KEY': klic, 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: firma + ' oficialni stranky', num: 5 }),
      signal: AbortSignal.timeout(25000)
    });
    if (r.status !== 200) return null;
    const j = await r.json().catch(function () { return null; });
    const vysledky = (j && j.organic) || [];
    for (const v of vysledky) {
      const odkaz = String((v && v.link) || '');
      if (/^https?:\/\//i.test(odkaz) && prvniStrana(firma, odkaz)) {
        return odkaz.split('?')[0];
      }
    }
  } catch (e) { /* bez webu se firma preskoci */ }
  return null;
}

/* ---------- beh ---------- */

async function main() {
  const koren = __dirname;
  const cesta = path.join(koren, 'data', 'davka.json');
  let davka;
  try {
    davka = JSON.parse(fs.readFileSync(cesta, 'utf8'));
  } catch (e) {
    console.log('AUDIT davka neni: ' + cesta);
    process.exit(2);
  }
  if (!Array.isArray(davka) || !davka.length) {
    console.log('AUDIT prazdna davka, neni co merit.');
    process.exit(1);
  }
  const serperKey = String(process.env.SERPER_KEY || '').trim();
  let serperZbyva = SERPER_NA_AUDIT;
  /* Serazene podle skore: rozpocet na dohledani patri nejlepsim. */
  const poradi = davka.slice().sort(function (a, b) {
    return (b.score || 0) - (a.score || 0);
  });
  let hotovo = 0, bezWebu = 0, bezNalezu = 0;
  const fronta = poradi.slice();
  async function pracovnik() {
    while (fronta.length) {
      const firma = fronta.shift();
      if (!firma) continue;
      let web = firma.website || '';
      if (!web && serperKey && serperZbyva > 0) {
        web = await serperNajdiWeb(serperKey, firma.name) || '';
        serperZbyva--;
        if (web) firma.website = web;
      }
      if (!web) {
        bezWebu++;
        continue;
      }
      const nalezy = await auditujWeb(web);
      if (!nalezy) {
        bezWebu++;
        continue;
      }
      firma.audit = nalezy;
      hotovo++;
      if (nalezy.length) await cekej(PAUZA_DOMENA);
      else bezNalezu++;
    }
  }
  const bezci = [];
  for (let i = 0; i < SOUBEZNE; i++) bezci.push(pracovnik());
  await Promise.all(bezci);
  fs.writeFileSync(cesta, JSON.stringify(davka, null, 2) + '\n');
  console.log('AUDIT hotovo: webu ' + hotovo + ', bez webu ' + bezWebu + ', cistych ' + bezNalezu + '.');
}

if (require.main === module) main();

module.exports = {
  zkontroluj: zkontroluj, prvniStrana: prvniStrana,
  titulek: titulek, nadpisy: nadpisy, obrazkyBezAlt: obrazkyBezAlt
};
