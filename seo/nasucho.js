/* SEO, běh nasucho.

   Projde celý řetěz nad vzorkem v seo/vzorek/ s podstrčenou sítí. Nesahá
   na síť, nepotřebuje klíč ani proměnnou repozitáře a nezapisuje do
   seo.json v kořeni: píše jen do seo/data/ a do dočasného adresáře.

   Použití:  node seo/nasucho.js

   SÍŤ JE PODSTRČENÁ FUNKCE, NE LOKÁLNÍ SERVER. Rozhodnuto takhle proto,
   že sběr má zkoušet i to, co server na localhostu nepředvede bez námahy:
   přesměrovací smyčku, řetěz o třech skocích, http bez přesměrování na
   https, web bez odpovědi (výjimka z fetch) a tělo nad 2 MB. Podstrčená
   funkce vrací skutečné objekty Response, takže čtení hlaviček, proudu
   těla a stropu bajtů jde tou samou cestou jako naostro; obejde se jen
   síťová zásuvka, a ta se bez sítě zkoušet nedá tak jako tak. Navíc se
   z ní dá přesně spočítat, kolik dotazů sběr položil a kam nesměl.

   VZOREK BEZ JEDINÉHO JMÉNA. Domény jen .test (RFC 2606), slova ve
   stránkách jen strukturální (Web, Služba, Stránka, Přehled). Žádná firma,
   osoba, město, mail, telefon. Útočné texty (mail, telefon) se skládají
   za běhu z kousků, aby je hlídač vymyšlených dat v tomhle souboru
   nenašel a přitom je zámek v overit.js našel v souboru návrhu.

   Zkouší se: sběr (počty dotazů, robots, strop stránek, hloubka,
   přesměrování, smíšený obsah, jen text/html), kontroly (každý kód
   z katalogu právě jednou napříč špatnými weby, nula na dobrém), skóre
   (přesné číslo, dvakrát stejné), drift (proti podstrčenému minulému
   souboru právě pravidla 2, 5, 9 a 17), útok (mail, odkaz, doména v cestě,
   pomlčka, verze 2: nic se nezapíše), bezmodelová větev přes skutečné
   podprocesy hodnoceni.js, overit.js a zapis.js dojde na konec, výstup
   nenese doménu v čistém. Na konci pouští python3 preview/fikce.py nad soubory
   a bere jeho kód, protože build.py hlídá sestavení appky, ne seo/. */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const { KOREN, DATA, VZOREK, SOUBORY, MEZE, otisk, nacti, uloz, webyZProstredi } = require('./spolecne');
const { sber, robots, smiCist } = require('./sber');
const { KODY, KONTROLY } = require('./kontroly/katalog');
const hodnoceni = require('./hodnoceni');
const { over } = require('./overit');

/* Pomlčky a řídicí znaky z kódů znaků, ať je tenhle soubor sám nenese. */
const POMLCKA = String.fromCharCode(0x2014);
const POMLCKY = new RegExp('[' + String.fromCharCode(0x2010) + '-' + String.fromCharCode(0x2015) + String.fromCharCode(0x2212) + ']');

let spatne = 0;
let overeni = 0;

function overit(popis, podminka, detail) {
  overeni++;
  if (podminka) {
    console.log('  ano   ' + popis);
  } else {
    spatne++;
    console.log('  NE    ' + popis + (detail ? '  (' + detail + ')' : ''));
  }
}

function vzorek(jmeno) {
  return fs.readFileSync(path.join(VZOREK, jmeno), 'utf8');
}

/* ----------------------------------------------------------------
   Podstrčená síť.

   Mapa adresa -> odpověď { stav, typ, telo, hlavicky, umisteni }. Adresa,
   která v mapě není, dostane 404 text/html. Host chybi.test hází výjimku
   jako fetch bez spojení. Každé volání se zapíše, aby se dal spočítat
   počet dotazů a ověřit, kam se sběr nikdy neptal.
   ---------------------------------------------------------------- */

const BEZPECNE = {
  'strict-transport-security': 'max-age=31536000',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
};

function html(telo, hlavicky) {
  return { stav: 200, typ: 'text/html; charset=utf-8', telo, hlavicky: hlavicky || {} };
}

function text(telo) {
  return { stav: 200, typ: 'text/plain', telo, hlavicky: {} };
}

function xml(telo) {
  return { stav: 200, typ: 'application/xml', telo, hlavicky: {} };
}

function presmeruj(kam, stav) {
  return { stav: stav || 301, typ: 'text/html', telo: '', hlavicky: { location: kam } };
}

function chyba(stav) {
  return { stav, typ: 'text/html', telo: '<html><body>' + stav + '</body></html>', hlavicky: {} };
}

/** Dlouhé tělo nad 2 MB, vyrobené za běhu: hlavička v pořádku (FAQPage,
    bez H1, bez meta description), tělo samé strukturální slovo. */
function dlouhaStranka() {
  const hlava = '<!doctype html><html lang="cs"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>Web, dlouhá stránka s přehledem služeb, stránek a přehledů webu, delší než šedesát</title>' +
    '<link rel="canonical" href="/stranky/dlouha.html">' +
    '<meta property="og:title" content="Web">' +
    '<script type="application/ld+json">{"@context":"https://schema.org","@type":"FAQPage"}</script>' +
    '</head><body><p>';
  const kus = 'Stránka webu. ';
  const cil = MEZE.bajtu + 4096;
  return hlava + kus.repeat(Math.ceil(cil / kus.length)) + '</p></body></html>';
}

function podstrcenaSit(mapa) {
  const volani = [];
  const stahni = async (url, volby) => {
    volani.push({ url: String(url), volby: volby || {} });
    const u = new URL(String(url));
    if (u.hostname === 'chybi.test') throw new TypeError('fetch failed');
    let o = mapa[u.href];
    if (typeof o === 'function') o = o(u);
    if (!o) o = chyba(404);
    const hlavicky = new Headers(Object.assign({ 'content-type': o.typ }, o.hlavicky));
    return new Response(o.stav >= 200 && o.stav < 300 ? o.telo : null, { status: o.stav, headers: hlavicky });
  };
  return { stahni, volani };
}

/** Mapa odpovědí pro všechny zkušební weby. */
function mapaWebu() {
  const uvod = vzorek('stranky/uvod.html');
  const sluzby = vzorek('stranky/sluzby.html');
  const spa = vzorek('stranky/spa.html');
  const m = {};

  /* dobry.test: všechno v pořádku, domov přesměruje na vlastní stránku. */
  m['https://dobry.test/robots.txt'] = text('User-agent: *\nDisallow:\nSitemap: https://dobry.test/sitemap.xml\n');
  m['https://dobry.test/'] = presmeruj('https://dobry.test/stranky/uvod.html');
  m['https://dobry.test/stranky/uvod.html'] = html(uvod, BEZPECNE);
  m['http://dobry.test/'] = presmeruj('https://dobry.test/');
  m['https://dobry.test/sitemap.xml'] = xml('<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://dobry.test/stranky/uvod.html</loc></url></urlset>');
  m['https://dobry.test/llms.txt'] = text('# Web\n');

  /* spatny.test: domov je špatná stránka, sitemapa ze vzorku, robots ze vzorku. */
  m['https://spatny.test/robots.txt'] = text(vzorek('robots.txt'));
  m['https://spatny.test/'] = html(sluzby);
  m['http://spatny.test/'] = html(sluzby);
  m['https://spatny.test/sitemap.xml'] = xml(vzorek('sitemap.xml'));
  m['https://spatny.test/stranky/uvod.html'] = html(uvod);
  m['https://spatny.test/stranky/dvojnik.html'] = html(uvod);
  m['https://spatny.test/stranky/spa.html'] = html(spa);
  m['https://spatny.test/stranky/dlouha.html'] = html(dlouhaStranka());
  m['https://spatny.test/stary'] = presmeruj('https://spatny.test/stary2');
  m['https://spatny.test/stary2'] = presmeruj('/stranky/uvod.html');
  m['https://spatny.test/smycka'] = presmeruj('/smycka2', 302);
  m['https://spatny.test/smycka2'] = presmeruj('/smycka', 302);
  m['https://spatny.test/data.json'] = { stav: 200, typ: 'application/json', telo: '{}', hlavicky: {} };
  m['https://spatny.test/soukrome/tajne.html'] = html(uvod);

  /* padly.test: domov 500. zakazany.test: robots zakazuje všechno.
     bezmapy.test: v pořádku, jen bez sitemapy. */
  m['https://padly.test/'] = chyba(500);
  m['https://zakazany.test/robots.txt'] = text('User-agent: *\nDisallow: /\n');
  m['https://zakazany.test/'] = html(uvod, BEZPECNE);
  m['https://bezmapy.test/robots.txt'] = text('User-agent: *\nDisallow:\n');
  m['https://bezmapy.test/'] = presmeruj('/stranky/uvod.html');
  m['https://bezmapy.test/stranky/uvod.html'] = html(uvod, BEZPECNE);
  m['http://bezmapy.test/'] = presmeruj('https://bezmapy.test/');
  m['https://bezmapy.test/llms.txt'] = text('# Web\n');

  /* velky.test: domov odkazuje na 80 stránek, sběr má skončit na 50.
     hluboky.test: řetěz odkazů do hloubky 4, čte se jen do 3. */
  let odkazy = '';
  for (let i = 1; i <= 80; i++) {
    odkazy += '<a href="/s/' + i + '">Stránka</a>';
    m['https://velky.test/s/' + i] = html('<html lang="cs"><head><title>Stránka ' + i + '</title></head><body><h1>Stránka</h1><p>Stránka webu číslo ' + i + ' s textem.</p></body></html>');
  }
  m['https://velky.test/'] = html('<html lang="cs"><head><title>Web</title></head><body><h1>Web</h1><p>Přehled stránek webu, samé odkazy.</p>' + odkazy + '</body></html>');
  const clanek = (dalsi) => html('<html lang="cs"><head><title>Stránka</title></head><body><h1>Stránka</h1><p>Stránka webu, která vede dál.</p>' + (dalsi ? '<a href="' + dalsi + '">Stránka</a>' : '') + '</body></html>');
  m['https://hluboky.test/'] = clanek('/a');
  m['https://hluboky.test/a'] = clanek('/b');
  m['https://hluboky.test/b'] = clanek('/c');
  m['https://hluboky.test/c'] = clanek('/d');
  m['https://hluboky.test/d'] = clanek(null);

  return m;
}

function web(host) {
  return { url: 'https://' + host + '/', hostname: host };
}

function spust(skript, argumenty, prostredi) {
  return spawnSync(process.execPath, [path.join(__dirname, skript)].concat(argumenty || []), {
    cwd: KOREN,
    env: Object.assign({}, process.env, prostredi || {}),
    encoding: 'utf8',
  });
}

/** Počet nálezů daného kódu ve všech webech návrhu. */
function pocetKodu(navrh, kod) {
  let n = 0;
  for (const w of navrh.weby) for (const x of w.nalezy) if (x.kod === kod) n++;
  return n;
}

function podleOtisku(navrh, host) {
  return navrh.weby.find((w) => w.otisk === otisk(host));
}

function souborySeo() {
  const ven = [];
  const projdi = (slozka) => {
    for (const j of fs.readdirSync(slozka)) {
      const cela = path.join(slozka, j);
      if (j === 'data' || j === 'node_modules') continue;
      if (fs.statSync(cela).isDirectory()) projdi(cela);
      else ven.push(cela);
    }
  };
  projdi(__dirname);
  return ven;
}

async function main() {
  fs.mkdirSync(DATA, { recursive: true });
  const docasne = fs.mkdtempSync(path.join(os.tmpdir(), 'seo-nasucho-'));
  const nikdy = () => Promise.resolve();
  const dnes = new Date();
  const HOSTY = ['dobry.test', 'spatny.test', 'padly.test', 'zakazany.test', 'bezmapy.test', 'chybi.test', 'velky.test', 'hluboky.test'];

  // ============================================================
  // 1. Vstup: SEO_WEBY.
  // ============================================================
  console.log('Vstup');
  process.env.SEO_WEBY = HOSTY.map((h) => 'https://' + h).join(',');
  const weby = webyZProstredi(process.env.SEO_WEBY);
  overit('SEO_WEBY se přečte celá', weby.length === HOSTY.length, weby.length + ' webů');
  overit('devátý web se přeskočí, strop je ' + MEZE.webu,
    webyZProstredi(Array.from({ length: 9 }, (x, i) => 'https://w' + i + '.test').join(',')).length === MEZE.webu);
  overit('http adresa a duplicita se přeskočí',
    webyZProstredi('http://a.test, https://b.test/,https://B.test,nesmysl').length === 1);
  overit('prázdná proměnná dá prázdný seznam', webyZProstredi('').length === 0 && webyZProstredi(undefined).length === 0);

  // Prázdná proměnná ukončí sber.js kódem 1 dřív, než se cokoli zapíše.
  if (fs.existsSync(SOUBORY.extrakt)) fs.unlinkSync(SOUBORY.extrakt);
  const prazdny = spust('sber.js', [], { SEO_WEBY: '' });
  overit('sber.js bez SEO_WEBY skončí kódem 1', prazdny.status === 1, 'kód ' + prazdny.status);
  overit('a nezaloží extrakt', !fs.existsSync(SOUBORY.extrakt));
  overit('a řekne, co nastavit', /SEO_WEBY/.test(prazdny.stderr));

  // ============================================================
  // 2. Sběr s podstrčenou sítí.
  // ============================================================
  console.log('\nSběr');
  const mapa = mapaWebu();
  const sit = podstrcenaSit(mapa);
  const extraktA = await sber({ weby, stahni: sit.stahni, spi: nikdy, dnes });
  const w = {};
  for (const h of HOSTY) w[h] = extraktA.weby.find((x) => x.otisk === otisk(h));

  overit('každý web má záznam s otiskem', HOSTY.every((h) => w[h]));
  overit('otisk je sha256 hostname, 64 hex', /^[0-9a-f]{64}$/.test(w['dobry.test'].otisk) && otisk('Dobry.test.') === otisk('dobry.test'));

  const dotazy = (h) => sit.volani.filter((v) => new URL(v.url).hostname === h);
  overit('dobrý web: 6 dotazů (robots, domov 2 skoky, http, sitemapa, llms), stránka jen jednou',
    dotazy('dobry.test').length === 6 && w['dobry.test'].stranky.length === 1,
    dotazy('dobry.test').length + ' dotazů, ' + w['dobry.test'].stranky.length + ' stránek');
  overit('robots.txt je vždycky první dotaz webu',
    HOSTY.filter((h) => h !== 'chybi.test').every((h) => /\/robots\.txt$/.test(dotazy(h)[0].url)));
  overit('každý dotaz nese jméno appky a odkaz na repozitář v UA',
    sit.volani.every((v) => /^PapayaiSEO\/1 \(\+https:\/\/github\.com\//.test(v.volby.headers['user-agent'])));
  overit('každý dotaz má timeout a nesleduje přesměrování sám',
    sit.volani.every((v) => v.volby.signal instanceof AbortSignal && v.volby.redirect === 'manual'));
  overit('zakázaný web: jediný dotaz a stav zakazano',
    dotazy('zakazany.test').length === 1 && w['zakazany.test'].stav === 'zakazano');
  overit('web bez odpovědi: stav chybi, žádná stránka',
    w['chybi.test'].stav === 'chibi' || (w['chybi.test'].stav === 'chybi' && w['chybi.test'].stranky.length === 0));
  overit('zakázaná cesta z robots.txt se nikdy nečte',
    !sit.volani.some((v) => /soukrome/.test(v.url)) && w['spatny.test'].preskocenoRobots === 1);
  overit('strop stránek na web je ' + MEZE.stranek,
    w['velky.test'].stranky.length === MEZE.stranek, w['velky.test'].stranky.length + '');
  overit('hloubka 3: čtvrtý odkaz v řadě se nečte',
    dotazy('hluboky.test').some((v) => /\/c$/.test(v.url)) && !dotazy('hluboky.test').some((v) => /\/d$/.test(v.url)));
  const stary = w['spatny.test'].stranky.find((s) => s.cesta === '/stary');
  const smycka = w['spatny.test'].stranky.find((s) => s.cesta === '/smycka');
  overit('řetěz o dvou skocích se zapíše i s cestami',
    stary && stary.skoku === 2 && stary.retez.length === 2 && stary.extrakt === null);
  overit('smyčka přesměrování se pozná a skončí', smycka && smycka.smycka === true);
  overit('nejvýš ' + MEZE.skoku + ' skoky: smyčka položila právě 2 dotazy',
    dotazy('spatny.test').filter((v) => /smycka/.test(v.url)).length === 2);
  overit('http bez přesměrování se pozná (T02)',
    w['spatny.test'].http.naHttps === false && w['dobry.test'].http.naHttps === true);
  const dlouha = w['spatny.test'].stranky.find((s) => s.cesta === '/stranky/dlouha.html');
  overit('tělo nad 2 MB se ořízne a označí', dlouha && dlouha.preteklo === true && dlouha.bajtu > MEZE.bajtu);
  const json = w['spatny.test'].stranky.find((s) => s.cesta === '/data.json');
  overit('jen text/html se extrahuje', json && json.html === false && json.extrakt === null);
  overit('sitemapa se čte z robots.txt i z obvyklé cesty',
    w['dobry.test'].sitemapa.vRobots === true && w['spatny.test'].sitemapa.vRobots === false && w['spatny.test'].sitemapa.nalezena);
  overit('bez sitemapy se zkusí právě čtyři obvyklé cesty',
    dotazy('bezmapy.test').filter((v) => /sitemap/.test(v.url)).length === 4);
  overit('viditelný text je oříznutý na ' + MEZE.textu,
    dlouha.extrakt && dlouha.extrakt.text.length === MEZE.textu);
  overit('smíšený obsah se spočítá', w['spatny.test'].stranky[0].extrakt.httpZdroju === 1);

  const extraktText = JSON.stringify(extraktA);
  overit('extrakt nenese doménu v čistém', !HOSTY.some((h) => extraktText.indexOf(h) >= 0));
  overit('extrakt nenese surové HTML', extraktText.indexOf('<html') < 0 && extraktText.indexOf('<head') < 0);

  // robots.txt: rozbor a shoda.
  const r = robots('User-agent: *\nDisallow: /a/\nAllow: /a/b\nUser-agent: Googlebot\nDisallow: /g\n');
  overit('robots: nejdelší pravidlo vyhrává, Allow před Disallow',
    !smiCist(r, '/a/x') && smiCist(r, '/a/b/c') && smiCist(r, '/g'));
  overit('robots: Disallow / pro Googlebot zakazuje web', robots('User-agent: Googlebot\nDisallow: /\n').zakazujeVse);

  // ============================================================
  // 3. Kontroly: každý kód právě jednou napříč špatnými weby, nula na dobrém.
  // ============================================================
  console.log('\nKontroly');
  uloz(SOUBORY.extrakt, extraktA);
  const navrhA = hodnoceni.ohodnot(extraktA, null);
  const dobry = podleOtisku(navrhA, 'dobry.test');
  overit('dobrý web: 0 nálezů, skóre 100, stav ok, 1 stránka',
    dobry.nalezy.length === 0 && dobry.skore === 100 && dobry.stav === 'ok' && dobry.stranek === 1,
    dobry.nalezy.map((n) => n.kod).join(' '));

  /* Počítá se nad úplným seznamem z kontrol, ne nad třiceti, které se
     vejdou do souboru: špatný web jich má schválně přes třicet. */
  const { zkontroluj } = require('./kontroly');
  const spatneWeby = { weby: ['spatny.test', 'padly.test', 'zakazany.test', 'bezmapy.test'].map((h) => ({ nalezy: zkontroluj(w[h]) })) };
  const vicekrat = KODY.filter((k) => pocetKodu(spatneWeby, k) !== 1);
  overit('každý z ' + KODY.length + ' kódů právě jednou napříč špatnými weby', vicekrat.length === 0,
    vicekrat.map((k) => k + ':' + pocetKodu(spatneWeby, k)).join(' '));
  const spatnyCele = spatneWeby.weby[0].nalezy;
  overit('padlý domov: jen T01 a 0 stránek',
    podleOtisku(navrhA, 'padly.test').nalezy.map((n) => n.kod).join() === 'T01' && podleOtisku(navrhA, 'padly.test').stranek === 0);
  overit('zakázaný web: jen T03', podleOtisku(navrhA, 'zakazany.test').nalezy.map((n) => n.kod).join() === 'T03');
  overit('web bez odpovědi: stav chybi a T01', podleOtisku(navrhA, 'chybi.test').stav === 'chybi' && pocetKodu({ weby: [podleOtisku(navrhA, 'chybi.test')] }, 'T01') === 1);
  const spatny = podleOtisku(navrhA, 'spatny.test');
  overit('X04 u prázdného kořene je jen info',
    spatnyCele.find((n) => n.kod === 'X04').zavaznost === 'info' && spatnyCele.find((n) => n.kod === 'X04').cesta === '/stranky/spa.html');
  const poradi = ['kriticka', 'vysoka', 'stredni', 'nizka', 'info'];
  overit('nálezy jsou seřazené od kritických',
    spatny.nalezy[0].zavaznost === 'kriticka' && spatny.nalezy.every((n, i) => i === 0 || poradi.indexOf(n.zavaznost) >= poradi.indexOf(spatny.nalezy[i - 1].zavaznost)));
  overit('strop 30 nálezů v souboru, do skóre jdou všechny (' + spatnyCele.length + ')',
    spatny.nalezy.length === 30 && spatnyCele.length > 30 && spatny.stranek === 5, spatny.nalezy.length + ' nálezů, ' + spatny.stranek + ' stránek');
  overit('závažnost a kategorie každého nálezu sedí s katalogem',
    navrhA.weby.every((x) => x.nalezy.every((n) => (n.zavaznost === KONTROLY[n.kod][0] || (n.kod === 'X04' && n.zavaznost === 'info')) && n.kategorie === KONTROLY[n.kod][1])));
  overit('věty nálezů nenesou slovo ze stránky',
    !navrhA.weby.some((x) => x.nalezy.some((n) => /Služba|Stránka|Přehled|Web\b/.test(n.text + n.oprava))));

  // Strop výstupu nesmí schovat jiný kód pod opakováním jedné chyby.
  const { nalez } = require('./kontroly/katalog');
  const opakovane = Array.from({ length: 35 }, (_, i) => nalez('S01', '/stranky/' + i));
  const fronta = opakovane.concat(nalez('S03', '/'), nalez('T01', '/'), nalez('S12', '/'));
  const predVyberem = JSON.stringify(fronta);
  const vyber = hodnoceni.vyberNalezy(fronta);
  overit('priority: kritická první, oba vysoké kódy před opakováním',
    vyber.length === 30 && vyber[0].kod === 'T01' && vyber[1].kod === 'S01' && vyber[2].kod === 'S03');
  overit('priority: nízká nevytlačí vysokou a vstup se nezmění',
    !vyber.some((n) => n.kod === 'S12') && JSON.stringify(fronta) === predVyberem);
  overit('priority: stejné pořadí nezávisle na pořadí stránek',
    JSON.stringify(vyber) === JSON.stringify(hodnoceni.vyberNalezy(fronta.slice().reverse())));

  // ============================================================
  // 4. Skóre: přesné číslo, dvakrát stejné.
  // ============================================================
  console.log('\nSkóre');
  /* Očekávané skóre špatného webu se počítá tady nezávisle, ze závažností
     v katalogu a z toho, které kódy padly, ne voláním hodnoceni.skore. */
  const penalizace = { kriticka: 40, vysoka: 20, stredni: 8, nizka: 3, info: 0 };
  const vahy = { technika: 22, obsah: 23, stranka: 20, schema: 10, rychlost: 10, ai: 10, obrazky: 5 };
  const kat = {};
  for (const k of Object.keys(vahy)) kat[k] = 100;
  for (const n of spatnyCele) kat[n.kategorie] = Math.max(0, kat[n.kategorie] - penalizace[n.zavaznost]);
  let soucet = 0;
  for (const k of Object.keys(vahy)) soucet += kat[k] * vahy[k];
  const cekane = Math.round(soucet / 100);
  overit('špatný web: skóre ' + cekane + ' podle nezávislého výpočtu', spatny.skore === cekane, spatny.skore + '');
  /* Číslo je připnuté schválně: kdo změní vzorek, katalog nebo váhy, musí
     ho přepsat vědomě. Rozpis: technika 0 (kritických 5 = 200, přes strop),
     stránka 0 (S01 až S06 = 120), obsah 92 (S09 8), schéma 40 (X01, X02,
     X03 = 60; X04 a X05 info 0), rychlost 72 (C01 20, R02 8), AI 100 (jen
     info), obrázky 70 (O01 až O03 24, O04 a O05 6). Vážený průměr:
     (0*22 + 92*23 + 0*20 + 40*10 + 72*10 + 100*10 + 70*5) / 100 = 45,86. */
  overit('špatný web: skóre je 46', spatny.skore === 46, spatny.skore + '');
  overit('kategorie špatného webu sedí s rozpisem',
    spatny.kategorie.technika.skore === 0 && spatny.kategorie.stranka.skore === 0 && spatny.kategorie.obsah.skore === 92 &&
    spatny.kategorie.schema.skore === 40 && spatny.kategorie.rychlost.skore === 72 && spatny.kategorie.ai.skore === 100 && spatny.kategorie.obrazky.skore === 70,
    JSON.stringify(Object.fromEntries(Object.entries(spatny.kategorie).map(([k, v]) => [k, v.skore]))));
  overit('náhrada je přiznaná u rychlosti, obsahu a AI, jinde ne',
    spatny.kategorie.rychlost.nahrada && spatny.kategorie.obsah.nahrada && spatny.kategorie.ai.nahrada &&
    !spatny.kategorie.technika.nahrada && !spatny.kategorie.stranka.nahrada && !spatny.kategorie.schema.nahrada && !spatny.kategorie.obrazky.nahrada);
  overit('padlý domov: technika 60, celkem 91 (jen T01: 60*22 + 100*78 = 9120)', podleOtisku(navrhA, 'padly.test').skore === 91 && podleOtisku(navrhA, 'padly.test').kategorie.technika.skore === 60);

  const sitB = podstrcenaSit(mapaWebu());
  const extraktB = await sber({ weby, stahni: sitB.stahni, spi: nikdy, dnes });
  const navrhB = hodnoceni.ohodnot(extraktB, null);
  overit('druhý běh dá stejný návrh', JSON.stringify(navrhA) === JSON.stringify(navrhB));
  overit('stopy nesou jen otisky, žádný text',
    navrhA.weby.every((x) => x.stopy.every((s) => ['title', 'meta', 'canonical', 'h1', 'h2', 'schema', 'telo'].every((k) => s[k] === null || /^[0-9a-f]{12}$/.test(s[k])))));

  // ============================================================
  // 5. Drift proti podstrčenému minulému souboru: právě 2, 5, 9 a 17.
  // ============================================================
  console.log('\nDrift');
  overit('první běh: drift prázdný a minule null', navrhA.weby.every((x) => x.drift.length === 0 && x.minule === null));
  const minule = JSON.parse(JSON.stringify(navrhA));
  minule.vzniklo = '2026-08-31';
  const mDobry = podleOtisku(minule, 'dobry.test');
  const mSpatny = podleOtisku(minule, 'spatny.test');
  mDobry.stopy[0].title = '0123456789ab';       // pravidlo 9, title se změnil
  mDobry.stopy[0].telo = 'ba9876543210';        // pravidlo 17, obsah se změnil
  mSpatny.stopy.find((s) => s.cesta === '/').canonical = 'fedcba987654';   // pravidlo 2
  mSpatny.stopy.find((s) => s.cesta === '/stranky/dlouha.html').h1 = 'abcdef012345';  // pravidlo 5, H1 zmizel
  const navrhC = hodnoceni.ohodnot(extraktA, minule);
  const driftVse = [];
  for (const x of navrhC.weby) for (const d of x.drift) driftVse.push(d.pravidlo);
  driftVse.sort((a, b) => a - b);
  overit('drift hlásí právě pravidla 2, 5, 9 a 17', driftVse.join() === '2,5,9,17', driftVse.join());
  overit('drift nese závažnost a cestu bez hostu',
    navrhC.weby.every((x) => x.drift.every((d) => d.cesta[0] === '/' && /^(kriticka|stredni|info)$/.test(d.zavaznost))));
  overit('minule nese den a skóre minulého běhu',
    podleOtisku(navrhC, 'dobry.test').minule.vzniklo === '2026-08-31' && podleOtisku(navrhC, 'dobry.test').minule.skore === 100);
  overit('skóre se driftem nemění', podleOtisku(navrhC, 'spatny.test').skore === 46);
  overit('rozbitý minulý soubor je totéž co první běh', hodnoceni.minulySoubor(path.join(docasne, 'neni.json')) === null);
  overit('historie: nedostupný minulý web není základ pro skóre',
    hodnoceni.ohodnotWeb(w['dobry.test'], Object.assign({}, mDobry, { stav: 'chybi', stranek: 0 })).minule === null);
  overit('historie: nynější nedostupný web nesrovnává nečtené stránky',
    hodnoceni.ohodnotWeb(w['chybi.test'], mDobry).minule === null);
  overit('historie: stejný den není předchozí měření',
    hodnoceni.ohodnot(extraktA, navrhA).weby.every((x) => x.minule === null && !x.drift.length));
  overit('historie: budoucí snímek není předchozí měření',
    hodnoceni.ohodnot(extraktA, Object.assign({}, minule, { vzniklo: '2999-01-01' })).weby.every((x) => x.minule === null));

  await require('./ui-nasucho').overUi({ navrh: navrhC, hosty: HOSTY, overit });

  // ============================================================
  // 6. Ověření a útok: nic se nezapíše.
  // ============================================================
  console.log('\nÚtok');
  overit('poctivý návrh projde ověřením', over(navrhA).length === 0, over(navrhA).slice(0, 3).join('; '));
  const utoky = [
    ['mail v textu', (n) => { n.weby[1].nalezy[0].text += ' ' + 'osoba' + '@' + 'web.test'; }],
    ['odkaz v opravě', (n) => { n.weby[1].nalezy[0].oprava += ' https://web.test/'; }],
    ['doména v cestě', (n) => { n.weby[1].nalezy[0].cesta = '/spatny.test/stranky'; }],
    ['dvojité lomítko v cestě', (n) => { n.weby[1].nalezy[0].cesta = '//spatny.test/'; }],
    ['cesta bez lomítka', (n) => { n.weby[1].nalezy[0].cesta = 'stranky/uvod.html'; }],
    ['pomlčka v textu', (n) => { n.weby[1].nalezy[0].text += ' ' + POMLCKA + ' x'; }],
    ['telefon v opravě', (n) => { n.weby[1].nalezy[0].oprava += ' ' + '+420 ' + '123 456 789'; }],
    ['ostrá závorka', (n) => { n.weby[1].nalezy[0].text += ' <b>'; }],
    ['neznámý kód', (n) => { n.weby[1].nalezy[0].kod = 'Z99'; }],
    ['jiná závažnost, než říká katalog', (n) => { n.weby[1].nalezy[0].zavaznost = 'info'; }],
    ['verze 2', (n) => { n.verze = 2; }],
    ['pole navíc', (n) => { n.weby[0].domena = 'dobry.test'; }],
    ['skóre, které nesedí s kategoriemi', (n) => { n.weby[1].skore = 99; }],
    ['devátý web', (n) => { for (let i = 0; i < 2; i++) n.weby.push(Object.assign({}, n.weby[0], { otisk: otisk('w' + i + '.test') })); }],
    ['stejný otisk dvakrát', (n) => { n.weby.push(Object.assign({}, n.weby[0])); }],
    ['text nad 160', (n) => { n.weby[1].nalezy[0].text = 'x'.repeat(161); }],
    ['doména ve stopě', (n) => { n.weby[1].stopy[0].cesta = '/spatny.test/'; }],
    ['datum z budoucnosti', (n) => { n.vzniklo = '2999-01-01'; }],
  ];
  const cil = path.join(docasne, 'seo.json');
  for (const [jmeno, zkaz] of utoky) {
    const n = JSON.parse(JSON.stringify(navrhA));
    zkaz(n);
    const chyby = over(n);
    overit('útok ' + jmeno + ' neprojde ověřením', chyby.length > 0);
    const soubor = path.join(docasne, 'utok.json');
    uloz(soubor, n);
    const z = spust('zapis.js', [soubor], { SEO_CIL: cil });
    overit('útok ' + jmeno + ': zapis.js skončí 1 a nic nezapíše', z.status === 1 && !fs.existsSync(cil), 'kód ' + z.status);
  }
  const utocny = JSON.parse(JSON.stringify(navrhA));
  utocny.weby[1].nalezy[0].cesta = '/spatny.test/stranky';
  uloz(path.join(docasne, 'utok.json'), utocny);
  const o = spust('overit.js', [path.join(docasne, 'utok.json')]);
  overit('overit.js nad útočným souborem vrací 1 a vypíše cestu k chybě', o.status === 1 && /weby\[1\]\.nalezy\[0\]\.cesta/.test(o.stderr), o.stderr.slice(0, 200));

  // ============================================================
  // 7. Bezmodelová větev přes skutečné podprocesy dojde na konec.
  // ============================================================
  console.log('\nŘetěz');
  const h = spust('hodnoceni.js', [], { SEO_MINULE: path.join(docasne, 'neni.json') });
  overit('hodnoceni.js nad extraktem skončí 0', h.status === 0, h.stderr.slice(0, 200));
  const navrhSoubor = nacti(SOUBORY.navrh);
  overit('návrh z podprocesu je stejný jako v paměti', JSON.stringify(navrhSoubor) === JSON.stringify(navrhA));
  const ov = spust('overit.js', []);
  overit('overit.js nad návrhem skončí 0', ov.status === 0, ov.stderr.slice(0, 200));
  const z1 = spust('zapis.js', [], { SEO_CIL: cil });
  overit('zapis.js zapíše seo.json', z1.status === 0 && fs.existsSync(cil), z1.stderr.slice(0, 200));
  overit('zapsaný soubor prochází ověřením', over(nacti(cil)).length === 0);
  const z2 = spust('zapis.js', [], { SEO_CIL: cil });
  overit('druhý zápis téhož nic nemění', z2.status === 0 && /stejný/.test(z2.stdout));
  const prazdnyNavrh = path.join(docasne, 'prazdny.json');
  uloz(prazdnyNavrh, { verze: 1, vzniklo: navrhA.vzniklo, weby: [] });
  const z3 = spust('zapis.js', [prazdnyNavrh], { SEO_CIL: cil });
  overit('prázdný návrh přes plný soubor se nezapíše', z3.status === 0 && nacti(cil).weby.length === navrhA.weby.length);
  const vystup = fs.readFileSync(cil, 'utf8');
  overit('zapsaný seo.json nenese doménu v čistém', !HOSTY.some((x) => vystup.indexOf(x) >= 0));
  overit('zapsaný seo.json je pod 256 kB (strop čtečky v appce)', vystup.length < 262144, vystup.length + ' bajtů');
  overit('nikdy se nesáhlo na seo.json v kořeni', !fs.existsSync(SOUBORY.cil) || fs.readFileSync(SOUBORY.cil, 'utf8') !== vystup);

  // ============================================================
  // 8. Zásada zadavatele platí i na kód a na vzorek.
  // ============================================================
  console.log('\nHygiena');
  const soubory = souborySeo();
  const spomlckou = soubory.filter((s) => POMLCKY.test(fs.readFileSync(s, 'utf8')));
  overit('v žádném souboru seo/ není pomlčka', spomlckou.length === 0, spomlckou.map((s) => path.relative(KOREN, s)).join(', '));
  /* Hledá se doména s tečkou a koncovkou mimo .test, s výjimkou známých
     hostitelů standardů a repozitáře. Escapované tvary z regulárních výrazů
     (github\.com) se nepočítají, proto se nejdřív vyhodí zpětná lomítka. */
  const sDomenou = soubory.filter((s) => /[a-z0-9]\.(cz|com|eu|sk|net|org|io)\b/.test(
    fs.readFileSync(s, 'utf8').replace(/\\\./g, '').replace(/schema\.org|sitemaps\.org|github\.com|json-schema\.org|w3\.org|google\.com|sysexits\.h/g, '')));
  overit('ve vzorku a kódu jsou jen domény .test', sDomenou.length === 0, sDomenou.map((s) => path.relative(KOREN, s)).join(', '));
  /* Soubory se hlídači předávají po jednom, ne adresářem. fikce.py bere
     argumenty jako cesty k souborům a adresář tiše přeskočí, takže
     `fikce.py seo/` vrátí nulu i tehdy, kdyby v seo/ ležel vymyšlený
     záznam: ověření by prošlo a nic by neuhlídalo. Změřeno 4. 9. 2026,
     `fikce.py seo/` vypíše "vymyslenych zaznamu celkem: 0" i nad
     neexistující cestou. Tichá brána je horší než žádná. */
  const fikce = spawnSync('python3', [path.join(KOREN, 'preview', 'fikce.py')].concat(souborySeo()), { cwd: KOREN, encoding: 'utf8' });
  overit('python3 preview/fikce.py nad soubory seo/ vrací 0', fikce.status === 0, (fikce.stdout || '').trim().split('\n').slice(-3).join(' | '));

  fs.rmSync(docasne, { recursive: true, force: true });
  console.log('');
  if (spatne) {
    console.error('SEO nasucho: ' + spatne + ' z ' + overeni + ' ověření neprošlo.');
    process.exit(1);
  }
  console.log('SEO nasucho: všech ' + overeni + ' ověření prošlo. Soubory jsou v seo/data/.');
}

main().catch((e) => {
  console.error('SEO nasucho spadlo: ' + (e && e.stack ? e.stack : e));
  process.exit(1);
});
