/* SEO, společné kousky.

   Cesty, čtení a zápis JSONu, datum, spánek, otisk domény a meze sběru.
   Jedno místo, odkud si to berou všechny kroky řetězu, aby se cesty
   a čísla nerozešly. Vzor je lovec/spolecne.js a platí tu totéž: bez
   jediné závislosti, protože proces, který čte cizí web, má mít co
   nejmenší plochu k napadení. Node 22 umí fetch i sha256 sám. */

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const KOREN = path.resolve(__dirname, '..');
const DATA = path.join(__dirname, 'data');
const VZOREK = path.join(__dirname, 'vzorek');

/* Mezikroky. Do repozitáře nepatří (seo/.gitignore), jsou to předávky
   mezi pracemi, které si nesmí předat nic jiného než soubor. */
const SOUBORY = {
  extrakt: path.join(DATA, 'extrakt.json'),
  navrh: path.join(DATA, 'navrh.json'),
  cil: path.join(KOREN, 'seo.json'),
};

/* Kód "nespadl jsem, jen čekám", stejný jako u Lovce (EX_TEMPFAIL). Ve
   vlně 18 ho nic nevrací, protože posudek modelem tu ještě není; číslo
   je tu proto, aby ho seo.yml znal dřív, než posud.js vznikne. */
const CEKAM = 75;

/* Meze sběru, doslova z docs/41-vlna18.md, S4. Kdo mění číslo, mění
   i docs/42-seo.md, oddíl Jak se čte cizí web. */
const MEZE = {
  webu: 8,              // nejvýš webů z SEO_WEBY
  stranek: 50,          // nejvýš stránek na web
  hloubka: 3,           // odkazy do hloubky 3 od domova
  prodlevaMs: 1000,     // 1 dotaz za sekundu, 1 souběžně
  timeoutMs: 30000,     // 30 s na jednu odpověď
  skoku: 3,             // nejvýš 3 přesměrování za sebou
  bajtu: 2 * 1024 * 1024, // strop těla 2 MB
  textu: 4000,          // viditelný text se ořízne na 4000 znaků
  sitemap: 5,           // nejvýš 5 dílčích sitemap z indexu
};

/* Jméno, kterým se sběr hlásí cizímu serveru. Jméno appky a odkaz na
   repozitář, aby si správce webu mohl přečíst, kdo a proč ho čte. */
const UA = 'PapayaiSEO/1 (+https://github.com/Dawe583/dsakapp)';

/** Otisk domény: sha256 hostname, 64 hex. Do /seo.json nejde doména
    v čistém, protože soubor visí na veřejné adrese a seznam webů klientů
    je seznam klientů (docs/41, S2). Appka si otisk spočítá z klient.web
    stejným vzorcem: malá písmena, bez koncové tečky. */
function otisk(hostname) {
  const h = String(hostname || '').trim().toLowerCase().replace(/\.$/, '');
  return crypto.createHash('sha256').update(h).digest('hex');
}

/** Krátký otisk obsahu (12 hex) pro stopy stránek: stačí na porovnání
    mezi dvěma běhy a nenese z textu nic zpět. */
function otiskTextu(text) {
  if (text === null || text === undefined) return null;
  return crypto.createHash('sha256').update(String(text)).digest('hex').slice(0, 12);
}

function nacti(soubor) {
  return JSON.parse(fs.readFileSync(soubor, 'utf8'));
}

/** Zapisuje s odsazením a koncovým řádkem, aby diff ukázal změněný nález,
    ne celý jeden řádek. */
function uloz(soubor, data) {
  fs.mkdirSync(path.dirname(soubor), { recursive: true });
  fs.writeFileSync(soubor, JSON.stringify(data, null, 2) + '\n');
}

/** Datum jako YYYY-MM-DD, stejně jako den() v preview/data.js. */
function den(d) {
  return d.getFullYear() + '-' +
    String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
}

function spi(ms) {
  return new Promise((hotovo) => setTimeout(hotovo, ms));
}

/** Jediné místo, kde skript umírá. Nenulový kód říká GitHub Actions,
    že se nemá pokračovat na zápis. */
function konec(zprava) {
  console.error('SEO: ' + zprava);
  process.exit(1);
}

/** Seznam webů z proměnné prostředí SEO_WEBY (docs/41, S3). Žádný soubor
    se seznamem v repozitáři není a nesmí být: doména Davidova webu je
    záznam jeho businessu. Vrací pole { url, hostname } bez duplicit,
    jen https, nejvýš MEZE.webu; adresy navíc se přeskočí s hláškou.
    Prázdno vrací prázdné pole a o konci běhu rozhoduje volající, aby
    se dalo zkoušet bez process.exit. */
function webyZProstredi(hodnota) {
  const ven = [];
  const videne = new Set();
  for (const kus of String(hodnota || '').split(',')) {
    const s = kus.trim();
    if (!s) continue;
    let u;
    try {
      u = new URL(s);
    } catch (e) {
      console.warn('SEO: adresa v SEO_WEBY není platná URL, přeskakuji ji.');
      continue;
    }
    if (u.protocol !== 'https:') {
      console.warn('SEO: adresa v SEO_WEBY není https, přeskakuji ji (T02 měří http zvlášť).');
      continue;
    }
    const host = u.hostname.toLowerCase();
    if (videne.has(host)) continue;
    if (ven.length >= MEZE.webu) {
      console.warn('SEO: v SEO_WEBY je víc než ' + MEZE.webu + ' webů, další se přeskakují.');
      break;
    }
    videne.add(host);
    ven.push({ url: 'https://' + host + '/', hostname: host });
  }
  return ven;
}

module.exports = {
  KOREN, DATA, VZOREK, SOUBORY, CEKAM, MEZE, UA,
  otisk, otiskTextu, nacti, uloz, den, spi, konec, webyZProstredi,
};
