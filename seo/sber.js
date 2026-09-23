/* SEO, krok 1: sběr.

   Projde weby ze SEO_WEBY a uloží z každého strukturální extrakt do
   seo/data/extrakt.json. Nic víc: žádné hodnocení, žádný model, žádný
   zápis do repozitáře. Tenhle proces jediný v řetězu čte cizí web, a proto
   nesmí mít právo zápisu (viz .github/workflows/seo.yml, práce sber).

   Použití:  SEO_WEBY=https://a.test,https://b.test node seo/sber.js

   VSTUP JEN Z PROSTŘEDÍ (docs/41, S3). Seznam webů je seznam Davidových
   klientů, tedy záznam jeho businessu, a do repozitáře nejde ani jako
   soubor. Prázdná nebo chybějící proměnná ukončí běh kódem 1 dřív, než
   se cokoli zapíše, po vzoru věty o prázdném seznamu v lovec/sber.js:41.

   JAK SE ČTE CIZÍ WEB (docs/41, S4), čísla drží MEZE v spolecne.js:
   robots.txt první a ctí se (i pro vlastního robota PapayaiSEO), sitemap
   z robots a ze čtyř obvyklých cest, hloubka 3 od domova, nejvýš 50
   stránek, 1 dotaz za sekundu a 1 souběžně, timeout 30 s, nejvýš 3 skoky
   přesměrování, strop těla 2 MB, jen text/html. Z odpovědi se ukládá jen
   extrakt (extrakt.js) a viditelný text do 4000 znaků; surové HTML se
   zahodí hned po extrakci.

   Síť je podstrčitelná: sber({ stahni, spi }) bere funkci místo fetch
   a funkci místo čekání, tak to zkouší nasucho.js bez jediného dotazu. */

'use strict';

const { SOUBORY, MEZE, UA, otisk, uloz, den, spi, konec, webyZProstredi } = require('./spolecne');
const { extrakt } = require('./extrakt');
const { randomUUID } = require('node:crypto');

/* Verze extraktu. Hodnocení si ji ověří, aby nečetlo starý artefakt. */
const VERZE = 1;

/* Čtyři obvyklé cesty k sitemapě, když ji robots.txt neuvádí. */
const SITEMAPY_OBVYKLE = ['/sitemap.xml', '/sitemap_index.xml', '/sitemap-index.xml', '/sitemap/sitemap.xml'];

/* Roboti AI, jejichž zákaz v robots.txt se jen vypisuje (A01, info).
   Seznam z claude-seo seo-geo, oddíl AI Crawler Detection. */
const ROBOTI_AI = ['gptbot', 'claudebot', 'anthropic-ai', 'perplexitybot', 'google-extended', 'ccbot', 'bytespider', 'applebot-extended', 'meta-externalagent'];

/* Jméno vlastního robota v robots.txt, malými písmeny. */
const JA = 'papayaiseo';

/* Bezpečnostní hlavičky (H01 až H04). Hledá se jen přítomnost. */
const HLAVICKY = ['strict-transport-security', 'x-content-type-options', 'x-frame-options', 'referrer-policy'];

/* ----------------------------------------------------------------
   robots.txt
   ---------------------------------------------------------------- */

/** Vzor Disallow na regulární výraz: * je cokoli, $ je konec. */
function vzorNaRegexp(vzor) {
  const u = vzor.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp('^' + (u.endsWith('$') ? u.slice(0, -1) + '$' : u));
}

/** Rozbor robots.txt. Vrací skupiny podle user-agenta, sitemapy a příznaky
    pro T03 a A01. Prázdný text znamená "všechno povoleno". */
function robots(text) {
  const ven = { existuje: typeof text === 'string', skupiny: {}, sitemapy: [], zakazujeVse: false, ai: [] };
  if (!ven.existuje) return ven;
  let aktualni = [];
  for (const radekSyrovy of text.split(/\r?\n/)) {
    const radek = radekSyrovy.replace(/#.*$/, '').trim();
    if (!radek) continue;
    const m = radek.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const klic = m[1].toLowerCase();
    const hodnota = m[2].trim();
    if (klic === 'user-agent') {
      const ua = hodnota.toLowerCase();
      /* Několik User-agent za sebou tvoří jednu skupinu; nový začíná až po
         pravidle. Drží se to příznakem, jestli poslední řádek byl agent. */
      if (aktualni.length && aktualni.poPravidle) aktualni = [];
      if (!ven.skupiny[ua]) ven.skupiny[ua] = [];
      aktualni.push(ua);
      aktualni.poPravidle = false;
      continue;
    }
    if (klic === 'sitemap') {
      if (hodnota) ven.sitemapy.push(hodnota);
      continue;
    }
    if (klic === 'disallow' || klic === 'allow') {
      for (const ua of aktualni) ven.skupiny[ua].push({ povol: klic === 'allow', vzor: hodnota });
      aktualni.poPravidle = true;
    }
  }
  const zakazujeCele = (ua) => (ven.skupiny[ua] || []).some((p) => !p.povol && p.vzor === '/');
  ven.zakazujeVse = zakazujeCele('*') || zakazujeCele('googlebot') || zakazujeCele(JA);
  ven.ai = ROBOTI_AI.filter(zakazujeCele);
  return ven;
}

/** Smí se cesta číst? Nejdelší shodné pravidlo vyhrává, Allow před Disallow
    při stejné délce, jako u Googlu. Platí skupina vlastního robota, jinak *. */
function smiCist(r, cesta) {
  const skupina = r.skupiny[JA] || r.skupiny['*'] || [];
  let nejdelsi = -1;
  let povoleno = true;
  for (const p of skupina) {
    if (!p.vzor) continue;
    if (!vzorNaRegexp(p.vzor).test(cesta)) continue;
    const delka = p.vzor.length;
    if (delka > nejdelsi || (delka === nejdelsi && p.povol)) {
      nejdelsi = delka;
      povoleno = p.povol;
    }
  }
  return povoleno;
}

/* ----------------------------------------------------------------
   Jeden dotaz.
   ---------------------------------------------------------------- */

/** Přečte tělo nejvýš do MEZE.bajtu + 1, aby se poznalo přetečení, a dál
    nečte: dvoumegabajtová stránka se neposuzuje podle celého obsahu, jen
    se hlásí (C01). */
async function precti(odpoved) {
  if (!odpoved.body) return { telo: await odpoved.text(), bajtu: 0, preteklo: false };
  const ctecka = odpoved.body.getReader();
  const kusy = [];
  let bajtu = 0;
  let preteklo = false;
  for (;;) {
    const { done, value } = await ctecka.read();
    if (done) break;
    kusy.push(value);
    bajtu += value.length;
    if (bajtu > MEZE.bajtu) {
      preteklo = true;
      try { await ctecka.cancel(); } catch (e) { /* proud už může být zavřený */ }
      break;
    }
  }
  return { telo: Buffer.concat(kusy).toString('utf8'), bajtu, preteklo };
}

/** Jeden HTTP dotaz bez sledování přesměrování. Vrací { stav, hlavicky,
    umisteni, typ, telo, bajtu, preteklo, ms } nebo hází při chybě sítě. */
async function dotaz(prostredi, url, sTelem) {
  const zacatek = Date.now();
  const odpoved = await prostredi.stahni(url, {
    method: 'GET',
    redirect: 'manual',
    headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml,text/plain,application/xml;q=0.9,*/*;q=0.5' },
    signal: AbortSignal.timeout(MEZE.timeoutMs),
  });
  prostredi.dotazu++;
  const ms = Date.now() - zacatek;
  const typ = (odpoved.headers.get('content-type') || '').toLowerCase();
  const hlavicky = {};
  for (const h of HLAVICKY) hlavicky[h] = odpoved.headers.has(h);
  const umisteni = odpoved.headers.get('location');
  let telo = '';
  let bajtu = 0;
  let preteklo = false;
  if (sTelem && odpoved.status >= 200 && odpoved.status < 300) {
    const p = await precti(odpoved);
    telo = p.telo; bajtu = p.bajtu; preteklo = p.preteklo;
  } else {
    try { await odpoved.body?.cancel(); } catch (e) { /* nic */ }
  }
  return { stav: odpoved.status, hlavicky, umisteni, typ, telo, bajtu, preteklo, ms };
}

/** Dotaz se sledováním přesměrování, nejvýš MEZE.skoku, jen na stejný
    host. Vrací { odpoved, retez, skoku, smycka, prekroceno, cizi, konecna }. */
async function stahniSRetezem(prostredi, host, url, sTelem) {
  const retez = [];
  let aktualni = new URL(url);
  let videne = new Set();
  for (let skok = 0; ; skok++) {
    const klic = aktualni.href;
    if (videne.has(klic)) return { odpoved: null, retez, skoku: skok, smycka: true, prekroceno: false, cizi: false, konecna: aktualni };
    videne.add(klic);
    if (skok > 0) await prostredi.spi(MEZE.prodlevaMs);
    const o = await dotaz(prostredi, aktualni.href, sTelem);
    if (o.stav < 300 || o.stav >= 400 || !o.umisteni) {
      return { odpoved: o, retez, skoku: skok, smycka: false, prekroceno: false, cizi: false, konecna: aktualni };
    }
    let dalsi;
    try {
      dalsi = new URL(o.umisteni, aktualni);
    } catch (e) {
      return { odpoved: o, retez, skoku: skok, smycka: false, prekroceno: false, cizi: false, konecna: aktualni };
    }
    retez.push(dalsi.pathname + dalsi.search);
    if (dalsi.hostname.toLowerCase() !== host) {
      return { odpoved: o, retez, skoku: skok + 1, smycka: false, prekroceno: false, cizi: true, konecna: dalsi };
    }
    if (skok + 1 >= MEZE.skoku) {
      return { odpoved: o, retez, skoku: skok + 1, smycka: false, prekroceno: true, cizi: false, konecna: dalsi };
    }
    aktualni = dalsi;
  }
}

/* ----------------------------------------------------------------
   Sitemapa.
   ---------------------------------------------------------------- */

function locZeSitemapy(xml) {
  const ven = [];
  const re = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;
  let m;
  while ((m = re.exec(xml)) !== null) ven.push(m[1].replace(/&amp;/g, '&'));
  return ven;
}

/** Najde sitemapu: nejdřív adresy z robots.txt, pak čtyři obvyklé cesty.
    Vrací { nalezena, cesta, vRobots, adresy (cesty), zastarale }. */
async function sitemapa(prostredi, host, r) {
  const kandidati = [];
  for (const s of r.sitemapy) {
    try {
      const u = new URL(s);
      if (u.hostname.toLowerCase() === host) kandidati.push({ cesta: u.pathname + u.search, vRobots: true });
    } catch (e) { /* vadný řádek Sitemap se přeskočí */ }
  }
  for (const c of SITEMAPY_OBVYKLE) kandidati.push({ cesta: c, vRobots: false });

  const ven = { nalezena: false, cesta: null, vRobots: false, adresy: [], zastarale: false };
  for (const k of kandidati) {
    await prostredi.spi(MEZE.prodlevaMs);
    let o;
    try {
      o = await stahniSRetezem(prostredi, host, 'https://' + host + k.cesta, true);
    } catch (e) {
      continue;
    }
    if (!o.odpoved || o.odpoved.stav !== 200 || !/<(urlset|sitemapindex)\b/i.test(o.odpoved.telo)) continue;
    ven.nalezena = true;
    ven.cesta = k.cesta;
    ven.vRobots = k.vRobots;
    let xml = o.odpoved.telo;
    ven.zastarale = /<(priority|changefreq)>/i.test(xml);
    let adresy = [];
    if (/<sitemapindex\b/i.test(xml)) {
      let dilcich = 0;
      for (const dite of locZeSitemapy(xml)) {
        if (dilcich >= MEZE.sitemap) break;
        let u;
        try { u = new URL(dite); } catch (e) { continue; }
        if (u.hostname.toLowerCase() !== host) continue;
        dilcich++;
        await prostredi.spi(MEZE.prodlevaMs);
        try {
          const d = await stahniSRetezem(prostredi, host, u.href, true);
          if (d.odpoved && d.odpoved.stav === 200) {
            if (/<(priority|changefreq)>/i.test(d.odpoved.telo)) ven.zastarale = true;
            adresy = adresy.concat(locZeSitemapy(d.odpoved.telo));
          }
        } catch (e) { /* dílčí sitemapa spadla, jde se dál */ }
      }
    } else {
      adresy = locZeSitemapy(xml);
    }
    for (const a of adresy) {
      let u;
      try { u = new URL(a); } catch (e) { continue; }
      if (u.hostname.toLowerCase() !== host) continue;
      const cesta = u.pathname + u.search;
      if (ven.adresy.indexOf(cesta) < 0) ven.adresy.push(cesta);
      if (ven.adresy.length >= MEZE.stranek) break;
    }
    return ven;
  }
  return ven;
}

/* ----------------------------------------------------------------
   Jeden web.
   ---------------------------------------------------------------- */

/** Záznam stránky bez těla: cesta, stav, řetěz přesměrování, otisk domova. */
function zaznamStranky(cesta, hloubka, o, ms) {
  return {
    cesta,
    hloubka,
    stav: o.odpoved ? o.odpoved.stav : 0,
    skoku: o.skoku,
    retez: o.retez,
    smycka: o.smycka,
    prekroceno: o.prekroceno,
    cizi: o.cizi,
    html: false,
    bajtu: o.odpoved ? o.odpoved.bajtu : 0,
    preteklo: o.odpoved ? o.odpoved.preteklo : false,
    ms,
    extrakt: null,
  };
}

async function sberWebu(web, prostredi) {
  const host = web.hostname;
  const ven = {
    otisk: otisk(host),
    stav: 'ok',
    dotazu: 0,
    robots: null,
    http: { stav: 0, naHttps: false, chyba: false },
    sitemapa: null,
    llms: false,
    hlavicky: null,
    ms: null,
    stranky: [],
    preskocenoRobots: 0,
  };
  const p = Object.assign({}, prostredi, { dotazu: 0 });

  /* 1. robots.txt první. Když neexistuje, je všechno povolené. */
  let r;
  try {
    const o = await stahniSRetezem(p, host, 'https://' + host + '/robots.txt', true);
    r = robots(o.odpoved && o.odpoved.stav === 200 ? o.odpoved.telo : null);
  } catch (e) {
    /* Web bez odpovědi ani na robots.txt: zkusí se ještě domov, ten
       rozhodne mezi chybi a ok. */
    r = robots(null);
  }
  ven.robots = { existuje: r.existuje, zakazujeVse: r.zakazujeVse, ai: r.ai, sitemap: r.sitemapy.length > 0 };
  if (r.zakazujeVse) {
    ven.stav = 'zakazano';
    ven.dotazu = p.dotazu;
    return ven;
  }

  /* 2. Domov. Bez něj není co posuzovat: síťová chyba dá stav chybi. */
  await p.spi(MEZE.prodlevaMs);
  let domov;
  try {
    const zacatek = Date.now();
    domov = await stahniSRetezem(p, host, web.url, true);
    ven.ms = Date.now() - zacatek;
  } catch (e) {
    ven.stav = 'chybi';
    ven.dotazu = p.dotazu;
    return ven;
  }
  const domovZaznam = zaznamStranky('/', 0, domov, ven.ms);
  /* Domov, který přesměruje na vlastní stránku (třeba /uvod), se posuzuje
     pod cestou /, a ta cílová cesta se už podruhé nečte: byla by to táž
     stránka dvakrát a duplicitní title sám na sebe. */
  if (domov.odpoved && domov.odpoved.stav === 200) {
    ven.hlavicky = domov.odpoved.hlavicky;
  }
  zpracujTelo(domovZaznam, domov, host);
  ven.stranky.push(domovZaznam);

  /* 3. http bez přesměrování (T02). Jeden dotaz, nesleduje se. */
  await p.spi(MEZE.prodlevaMs);
  try {
    const o = await dotaz(p, 'http://' + host + '/', false);
    ven.http.stav = o.stav;
    ven.http.naHttps = o.stav >= 300 && o.stav < 400 && /^https:\/\//i.test(o.umisteni || '');
  } catch (e) {
    /* Port 80 zavřený je z pohledu robota v pořádku: není co přesměrovat. */
    ven.http.chyba = true;
  }

  /* 4. Sitemapa a llms.txt. */
  ven.sitemapa = await sitemapa(p, host, r);
  await p.spi(MEZE.prodlevaMs);
  try {
    const o = await stahniSRetezem(p, host, 'https://' + host + '/llms.txt', true);
    ven.llms = !!(o.odpoved && o.odpoved.stav === 200 && /^text\//.test(o.odpoved.typ || 'text/plain'));
  } catch (e) {
    ven.llms = false;
  }

  /* 5. Průchod: sitemapa v hloubce 1, odkazy dál až do hloubky 3. */
  const fronta = [];
  const videne = new Set(['/']);
  if (domov.skoku > 0 && !domov.cizi && domov.konecna) videne.add(domov.konecna.pathname + domov.konecna.search);
  const pridej = (cesta, hloubka) => {
    if (typeof cesta !== 'string' || !cesta.startsWith('/')) return;
    if (videne.has(cesta) || hloubka > MEZE.hloubka) return;
    videne.add(cesta);
    fronta.push({ cesta, hloubka });
  };
  for (const c of ven.sitemapa.adresy) pridej(c, 1);
  if (domovZaznam.extrakt) for (const c of domovZaznam.extrakt.odkazy.interni) pridej(c, 1);

  while (fronta.length && ven.stranky.length < MEZE.stranek) {
    const { cesta, hloubka } = fronta.shift();
    if (!smiCist(r, cesta)) {
      ven.preskocenoRobots++;
      continue;
    }
    await p.spi(MEZE.prodlevaMs);
    let o;
    const zacatek = Date.now();
    try {
      o = await stahniSRetezem(p, host, 'https://' + host + cesta, true);
    } catch (e) {
      ven.stranky.push({ cesta, hloubka, stav: 0, skoku: 0, retez: [], smycka: false, prekroceno: false, cizi: false, html: false, bajtu: 0, preteklo: false, ms: Date.now() - zacatek, extrakt: null });
      continue;
    }
    const z = zaznamStranky(cesta, hloubka, o, Date.now() - zacatek);
    /* Přesměrovaná stránka se neextrahuje: obsah patří cílové adrese,
       která se zařadí do fronty sama. Kdyby se extrahoval i tady, měl by
       web tutéž stránku dvakrát a hlásil by duplicitní title sám na sebe. */
    if (o.skoku === 0) zpracujTelo(z, o, host);
    else if (!o.cizi && !o.smycka && !o.prekroceno) pridej(o.konecna.pathname + o.konecna.search, hloubka);
    ven.stranky.push(z);
    if (z.extrakt) for (const c of z.extrakt.odkazy.interni) pridej(c, hloubka + 1);
  }

  ven.dotazu = p.dotazu;
  return ven;
}

/** Z odpovědi udělá extrakt, když je to HTML se stavem 200, a tělo zahodí. */
function zpracujTelo(z, o, host) {
  if (!o.odpoved || o.odpoved.stav !== 200) return;
  if (!/text\/html|application\/xhtml/.test(o.odpoved.typ)) return;
  z.html = true;
  const zaklad = new URL('https://' + host + (o.konecna ? o.konecna.pathname + o.konecna.search : z.cesta));
  z.extrakt = extrakt(o.odpoved.telo, zaklad);
  o.odpoved.telo = '';
}

/* ----------------------------------------------------------------
   Řetěz.
   ---------------------------------------------------------------- */

/** Sběr všech webů. volby: { weby, stahni, spi, dnes }. */
async function sber(volby) {
  const v = volby || {};
  const dnes = v.dnes || new Date();
  const weby = v.weby || webyZProstredi(process.env.SEO_WEBY);
  const prostredi = {
    stahni: v.stahni || globalThis.fetch,
    spi: v.spi || spi,
  };
  const now = v.now || (() => new Date());
  const ven = { verze: VERZE, vzniklo: den(dnes), weby: [], mereni: {
    method: 'static-html-audit', method_version: '1.0.0',
    run_id: v.run_id || (process.env.GITHUB_RUN_ID ? process.env.GITHUB_RUN_ID + '.' + (process.env.GITHUB_RUN_ATTEMPT || '1') : randomUUID()),
    source_commit: v.source_commit || process.env.GITHUB_SHA || null,
  } };
  for (const web of weby) {
    const w = await sberWebu(web, prostredi);
    const measured = w.stranky.filter(page => page.html).length;
    // Successful internal redirects are deliberately not extracted twice above.
    // Keep HTTP/network/loop/limit failures, but do not call a final 200 a failure.
    const failed = w.stranky.filter(page => !page.html && !(page.skoku > 0 && page.stav === 200 &&
      !page.smycka && !page.prekroceno && !page.cizi)).length;
    w.mereni = {
      // Completion of this actual crawl, never the legacy content date or publication time.
      measured_at: now().toISOString(), successful: w.stav === 'ok' && measured > 0,
      measured_pages: measured, failed_pages: failed + (w.stav === 'chybi' && w.stranky.length === 0 ? 1 : 0),
      discovered_pages: null,
    };
    ven.weby.push(w);
    console.log('SEO: web ' + w.otisk.slice(0, 12) + ' stav ' + w.stav + ', stránek ' +
      w.stranky.length + ', dotazů ' + w.dotazu + '.');
  }
  return ven;
}

async function main() {
  const weby = webyZProstredi(process.env.SEO_WEBY);
  /* Prázdný seznam není prázdný týden, je to chybějící nastavení. Skončí se
     dřív, než vznikne extrakt: prázdný extrakt by prošel hodnocením
     a zapsal by seo.json bez webů, tedy smazal minulý běh. */
  if (!weby.length) konec('SEO_WEBY je prázdná nebo chybí. Nastav proměnnou repozitáře SEO_WEBY (adresy https oddělené čárkou, nejvýš ' + MEZE.webu + '), viz docs/42-seo.md. Nic se nezapsalo.');
  let vysledek;
  try {
    vysledek = await sber({ weby });
  } catch (e) {
    konec('sběr se nepovedl: ' + e.message);
  }
  uloz(SOUBORY.extrakt, vysledek);
  console.log('SEO: hotovo, ' + vysledek.weby.length + ' webů, uloženo do ' + SOUBORY.extrakt);
}

if (require.main === module) main();

module.exports = { sber, sberWebu, robots, smiCist, stahniSRetezem, locZeSitemapy, VERZE, ROBOTI_AI, SITEMAPY_OBVYKLE };
