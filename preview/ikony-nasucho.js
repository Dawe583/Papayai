/* Lucide-derived SVG controls replace typographic ASCII glyphs without a runtime package. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

/* SLOVNIK JE JEDINE MISTO, KDE JE ZNAcka napsana.

   2. rijna 2026: pri uklidu slovniku ikony.js se omylem smazaly dve
   ikony, ktere sice nekresli VYBER, ale jmenuji je markup v
   18-klient.html, a tato brana to nevidela, protoze behala jen nad
   strankou, ktera si napise svg rucne. Proto ta cast nize neni
   volitelna a nesmi se zkracet: bere zdroje z repa, najde kazde
   `data-ikona="..."`, a pta se dvou veci.

   1. JMENO MUSI BYT V CESTY. Chybi jmeno je ticha vada: kresba se
      vypise, ale v repu uz neni po czem ji prepsat.
   2. VNITRNI MARKUP MUSI BYT STEJNY, BAJT PO BAJTU. Stejna ikona
      psana dvakrat je dve pravdy, a driv se to taky nechalo projit.
      Toto neni estetika: kdyz se cesty rozejdou, smazani klienta
      nese jinou ikonu nez Vyhledavani. */
function slovnik() {
  const zdroj = fs.readFileSync(path.join(__dirname, 'ikony.js'), 'utf8');
  const zac = zdroj.indexOf('var CESTY = {');
  const kon = zdroj.indexOf('var VYBER', zac);
  assert.ok(zac > 0 && kon > zac, 'ikony.js: CESTY se nalezla');
  const mapa = new Map();
  const vzor = /^\s*'?([a-z0-9-]+)'?:\s*((?:'[^']*'\s*\+\s*)*'[^']*'),?$/gm;
  let dvojice;
  while ((dvojice = vzor.exec(zdroj.slice(zac, kon))) !== null) {
    mapa.set(dvojice[1], dvojice[2].replace(/'\s*\+\s*'/g, '').replace(/^'|'$/g, ''));
  }
  return mapa;
}

function pouziti() {
  const soubory = [];
  const slozka = path.join(__dirname, 'screens');
  for (const jmeno of fs.readdirSync(slozka)) {
    if (jmeno.endsWith('.html')) soubory.push(path.join(slozka, jmeno));
  }
  const moduly = path.join(__dirname, 'moduly');
  for (const jmeno of fs.readdirSync(moduly)) {
    if (jmeno.endsWith('.js')) soubory.push(path.join(moduly, jmeno));
  }
  const nalezeno = [];
  for (const soubor of soubory) {
    const text = fs.readFileSync(soubor, 'utf8');
    const vzor = /<svg class="ui-ikona" data-ikona="([a-z0-9-]+)"[^>]*>([\s\S]*?)<\/svg>/g;
    let dvojice;
    while ((dvojice = vzor.exec(text)) !== null) {
      nalezeno.push({ jmeno: dvojice[1], vnitro: dvojice[2], soubor: path.basename(soubor) });
    }
  }
  return nalezeno;
}

const CESTY = slovnik();
const POUZITI = pouziti();
/* POZOR NA PRAZDNY SEZNAM. Kdyby regex v pouziti() jednou prestal
   sednout, POUZITI by byl prazdny, obe chyby by byly prazdne a brana
   by sverila, ze nic neni spatne, aniz by cokoli změřila. To je presne
   ta vada, kterou ma v repu prominence ("padne i s prázdnou rohatkou")
   a prazdno ("při nulovém počtu stavů brána tvrdě padá"). Proto se
   pocet tady overuje a vypise. Naměřeno 2. října 2026: 14.
   Stejně tak musi byt CESTY neprázdná. */
assert.ok(POUZITI.length > 0,
  'pouziti() nalezlo 0 data-ikona, brana by prosla bez mereni: regex nesedi');
assert.ok(CESTY.size > 0,
  'CESTY je prazdna, brana by prosla bez mereni: hledani selektoru v ikony.js nesedi');
const chybyJmeno = POUZITI.filter(p => !CESTY.has(p.jmeno))
  .map(p => p.jmeno + ' v ' + p.soubor);
assert.deepEqual(chybyJmeno, [],
 'kazde data-ikona musi mit zapis v CESTY, jinak se ikona nedala vykreslit: ' + chybyJmeno.join(', '));
const chybyGeometrie = POUZITI.filter(p => CESTY.get(p.jmeno) !== p.vnitro)
  .map(p => p.jmeno + ' v ' + p.soubor);
assert.deepEqual(chybyGeometrie, [],
 'markup a CESTY musi mit stejnou geometrii, bajt po bajtu: ' + chybyGeometrie.join(', '));
// Bez popisku v markupu, ale jeste kresli VYBER, takze to neni mrtve.
const nevyuzite = [...CESTY.keys()].filter(j => !POUZITI.some(p => p.jmeno === j));

/* DRUHY INVENTAR: VSECHNY inline <svg>, ne jen data-ikona.

   VYSE jde jen o 14 kreseb v jednom fragmentu. Zbytek aplikace si
   kresli rucne: po mereni 6. rijna 2026 je v preview/screens a
   preview/moduly 182 inline <svg>, z toho 168 bez data-ikona, a
   zadna brana nad nimi nema slovo. Tyhle kresby nesly jmeno,
   geometrii ani pristupnost jen slibem.

   Proto tady stoji DRUHY, nezavisly pruch: bere kazde <svg>, at
   ma data-ikona, nebo ne, a ptá se veci, ktere umi zlobit i kresba
   bez jmena. Porovnani s CESTY zustava beze zmeny.

   Neni tu DOM knihovna (v package.json je jen playwright), proto
   se to dela razenim tagu: prichazi jako retezce v .js modulech a
   jako citelne zlomky v .html. Regexy tu jsou schvalne jen na
   `<svg ...>`; kresby generovane za behu (kresba.js, ikony.js)
   se tim nedaji a meri je jina brana.

   RAZOR: prazdny seznam je taky chyba. Kdyby regex jednou prestal
   sednout, SVG by byl prazdny a vsechny tyhle kontroly by
   sverily, ze je vseho v poradku. Proto je i tady pocet overovan. */
const TAG_RE = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g;
/* Bezny HTML bez tagu. Bez nich by kazdy <input> a <br> vrazil
   zbytek souboru do podstromu a rodic svg by byl nesmysl. */
const BEZ_TAGU = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr']);
/* Atributy, ktere jsou geometrie kresby. fill a stroke tady nejsou:
   barva je zadana CSS a nepromeni tvar. */
const GEOMETRIE = ['d', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry',
  'width', 'height', 'points', 'transform'];

function attr(zdroj, jmeno) {
  const dvojice = new RegExp('(?:^|\\s)' + jmeno + '="([^"]*)"').exec(zdroj);
  return dvojice ? dvojice[1] : null;
}

/* <style> a <script> nejsou markup. 18-klient.html:58 obsahuje
   `.s-klient svg.ui-ikona {` v CSS a nasek parsovani by z toho
   udelalo jednu kresbu navic, se stejnym `viewBox` a s prvnim
   path d stejnym jako skutecna ikona z radku 376. Bez toho
   vymazani by kontrola 4 hlásila rozpor, ktery neni pravda.
   Vymazani nechava jen mezery, ale HLAVNI znaky musi zustat,
   jinak se rozpadnou cisla radek. */
function bezKodu(text) {
  return text.replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi,
    blok => blok.replace(/[^\n]/g, ' '));
}

function rozparsuj(text, soubor) {
  const radky = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') radky.push(i);
  const radek = (poz) => {
    let dolni = 0, horni = radky.length - 1;
    while (dolni < horni) {
      const prostredni = (dolni + horni + 1) >> 1;
      if (radky[prostredni] <= poz) dolni = prostredni; else horni = prostredni - 1;
    }
    return dolni + 1;
  };
  const koren = { jmeno: '#root', deti: [], rodic: null, text, soubor, radek: 1 };
  let vrchol = koren;
  TAG_RE.lastIndex = 0;
  let prvek;
  while ((prvek = TAG_RE.exec(text)) !== null) {
    const jmeno = prvek[2].toLowerCase();
    if (prvek[1] === '/') {
      let u = vrchol;
      while (u !== koren && u.jmeno !== jmeno) u = u.rodic;
      if (u !== koren) { u.konec = prvek.index; vrchol = u.rodic; }
      continue;
    }
    const uzel = { jmeno, attr: prvek[3] || '', surovy: prvek[0], zac: prvek.index,
      konec: text.length, rodic: vrchol, deti: [], text, soubor, radek: radek(prvek.index) };
    vrchol.deti.push(uzel);
    if (prvek[4] !== '/' && !BEZ_TAGU.has(jmeno)) vrchol = uzel;
  }
  return koren;
}

function vnitro(uzel) {
  /* Moduly skládají markup z řetězců: '<path d="' + d + '"/>'.
     Slepeni stoho zpet, at se ta geometrie dala porovnat. */
  return uzel.text.slice(uzel.zac + uzel.surovy.length, uzel.konec).replace(/'\s*\+\s*'/g, '');
}

function jeSkryty(uzel) {
  return attr(uzel.attr, 'aria-hidden') === 'true' || uzel.jmeno === 'script' || uzel.jmeno === 'style';
}

/* Text, ktery opravdu vidi ctenar. Skryte podstromy (aria-hidden)
   se zahazuji, ale az na svem miste, ne zbytek razem. */
function viditelny(uzel) {
  const casti = [];
  let poz = uzel.zac + uzel.surovy.length;
  for (const dite of uzel.deti) {
    if (dite.zac > poz) casti.push(uzel.text.slice(poz, dite.zac));
    if (!jeSkryty(dite)) casti.push(viditelny(dite));
    if (dite.konec > poz) poz = dite.konec;
  }
  if (poz < uzel.konec) casti.push(uzel.text.slice(poz, uzel.konec));
  return casti.join(' ').replace(/<[^>]*>/g, ' ')
    .replace(/&[a-z]+;|&#\d+;/gi, ' ').replace(/\s+/g, ' ').trim();
}

/* Totez, ale bez obsahu jednoho uzlu..role="img" s vlastnim
   <text> (napr. wordmark) nese text uvnitr sebe, ne vedle sebe:
   tenhle pripad neni dvoje oznameni, takze se vylouci. */
function viditelnyVYNE(uzel, vynechat) {
  const casti = [];
  let poz = uzel.zac + uzel.surovy.length;
  for (const dite of uzel.deti) {
    if (dite.zac > poz) casti.push(uzel.text.slice(poz, dite.zac));
    if (dite !== vynechat && !jeSkryty(dite)) casti.push(viditelnyVYNE(dite, vynechat));
    if (dite.konec > poz) poz = dite.konec;
  }
  if (poz < uzel.konec) casti.push(uzel.text.slice(poz, uzel.konec));
  return casti.join(' ').replace(/<[^>]*>/g, ' ')
    .replace(/&[a-z]+;|&#\d+;/gi, ' ').replace(/\s+/g, ' ').trim();
}

function maPotomka(uzel, jmeno) {
  return uzel.jmeno === jmeno || uzel.deti.some(dite => maPotomka(dite, jmeno));
}

/* Podpis kresby: viewBox a geometricke atributy vsech jeji casti.
   Atributy jako trida nebo id se sem nedostanou, protože popisuji
   umisteni, ne tvar. */
function podpis(uzel) {
  const casti = [];
  for (const cast of vnitro(uzel).matchAll(/<([a-zA-Z][a-zA-Z0-9-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)\/?>/g)) {
    const atributy = GEOMETRIE.map(k => {
      const hodnota = attr(cast[2], k);
      return hodnota === null ? '' : k + '=' + hodnota;
    }).filter(Boolean).join(' ');
    casti.push(cast[1].toLowerCase() + ' ' + atributy);
  }
  return 'viewBox=' + (attr(uzel.attr, 'viewBox') || '-') + ' ' + casti.join('|');
}

/* IDENTITA KRESBY, ne tridy. Treba zmereno 6. rijna 2026: trida
   neni jmeno ikony. `ui-ikona` v 18-klient.html nese 13 ruznych
   kreseb a `pr-icon` v 36-prehled.html devet; poctu po tridach
   dohromady by kontrola nahlásila 23 rozporu, ktere nejsou vady,
   ale kresby jednoho sly. Jmeno, ktere je v tomhle stromu opravdu
   stabilni, je ve vsech techto vetvich jedno: JAKO PRVNI PATH d.

   Proc to staci: stejna ikona ma v obou vystupech stejny prvni
   tah, a kdyz se rozjede, rozjede se zbytek. Overeno vyzkou:
   zmenou jednoho `<rect width="20" height="16">` na 15 v
   18-klient.html kontrolka spadla na `data-ikona=mail` a jmenovala
   oba radky (586 a 596), takže neni sporna.

   Kresby bez jedineho path d (mrizka, prazdna kresba, kruznice)
   podepis nemaji a meri je az kontrola pristupnosti vyse. */
function identita(uzel) {
  const jmeno = attr(uzel.attr, 'data-ikona');
  if (jmeno) return 'data-ikona=' + jmeno;
  const popis = attr(uzel.attr, 'aria-label');
  if (popis && popis.trim()) return 'aria-label=' + popis.trim();
  const tah = /<path[^>]*\sd="([^"]*)"/.exec(vnitro(uzel));
  return tah ? 'prvni-d=' + tah[1] : null;
}

function vsechnySvg() {
  const nalezeno = [];
  for (const slozka of ['screens', 'moduly']) {
    const cesta = path.join(__dirname, slozka);
    for (const jmeno of fs.readdirSync(cesta)) {
      if (!/\.(html|js)$/.test(jmeno)) continue;
      const soubor = path.join(cesta, jmeno);
      const koren = rozparsuj(bezKodu(fs.readFileSync(soubor, 'utf8')), path.basename(soubor));
      (function chod(uzel) {
        if (uzel.jmeno === 'svg') nalezeno.push(uzel);
        uzel.deti.forEach(chod);
      })(koren);
    }
  }
  return nalezeno;
}

const SVG = vsechnySvg();
/* Stejna pojistka jak nahoře: prazdny seznam by vsechny tri
   kontroly dole prosel naprazdno. Mereno 6. rijna 2026: 182. */
assert.ok(SVG.length > 0,
  'vsechnySvg() nalezlo 0 inline svg, brana by prosla bez mereni: regex nesedi');

/* 1. OVLADAC BEZ JMENA. Tlacitko nebo odkaz, ktery nese jen
   kresbu a zadny text, neni ctenari pojmenovany: rikal by "tlacitko".
   Vyzaduje aria-label, aria-labelledby nebo <title>. */
const bezJmena = SVG.filter(uzel => {
  const rodic = uzel.rodic;
  if (!rodic || (rodic.jmeno !== 'button' && rodic.jmeno !== 'a')) return false;
  if (viditelny(rodic) !== '') return false;
  if (attr(rodic.attr, 'aria-label') || attr(uzel.attr, 'aria-label')) return false;
  if (attr(rodic.attr, 'aria-labelledby') || attr(uzel.attr, 'aria-labelledby')) return false;
  return !(attr(rodic.attr, 'title') || maPotomka(uzel, 'title'));
}).map(uzel => uzel.soubor + ':' + uzel.radek + ' <' + uzel.rodic.jmeno +
  '> jen s <svg>, bez aria-label, aria-labelledby i title');
assert.deepEqual(bezJmena, [],
  'ovladac, ktery nese jen kresbu, musi mit pristupne jmeno: ' + bezJmena.join(', '));

/* 2. DVOJE OZnameni. role="img" s aria-label udela z kresby
   samostatne oznameny obraz. Kdyz uz ten text stoji v okoli jako
   viditelny obsah, ctenar ho uslysi dvakrat.

   Hleda se nejblizsi PREDEK, ktery ten text opravdu nese viditelne.
   Vetsina svg je zabalena v bezne obalke (`<span class="znak">`),
   ktera text nema, takze staci mit prazdneho nejblizsiho predka:
   kresba vedle popisku "Overview" v tlacitku by prošla, kdyby se
   hledal jen v rodici. Obsah samotneho svg se pocita ven, jinak by
   kazdy wordmark s vlastnim <text> hlasiil, ze oznamuje dvakrat. */
function predekSTextem(uzel) {
  let u = uzel.rodic;
  while (u && u.jmeno !== '#root') {
    if (viditelnyVYNE(u, uzel) !== '') return u;
    u = u.rodic;
  }
  return null;
}
const dvojite = SVG.filter(uzel => {
  if (attr(uzel.attr, 'role') !== 'img') return false;
  const popis = attr(uzel.attr, 'aria-label');
  if (!popis || !popis.trim()) return false;
  const predek = predekSTextem(uzel);
  if (!predek) return false;
  return viditelnyVYNE(predek, uzel).toLowerCase().includes(popis.trim().toLowerCase());
}).map(uzel => uzel.soubor + ':' + uzel.radek + ' role="img" aria-label="' +
  attr(uzel.attr, 'aria-label') + '", predek <' + predekSTextem(uzel).jmeno +
  '> uz nese vedle "' + viditelnyVYNE(predekSTextem(uzel), uzel).slice(0, 40) + '"');
assert.deepEqual(dvojite, [],
  'role="img" s textem, ktery uz predek nese viditelne, oznamuje ho dvakrat: ' + dvojite.join(', '));

/* 3. DEKORATIVNI BEZ SKRYTI. Kresba bez jmena, ktera neni
   aria-hidden, se vraci do stromu ctenare a hlasi nesmysl. */
const bezSkryti = SVG.filter(uzel => {
  if (attr(uzel.attr, 'aria-hidden') === 'true') return false;
  const popis = attr(uzel.attr, 'aria-label');
  if (popis && popis.trim()) return false;
  if (attr(uzel.attr, 'aria-labelledby')) return false;
  return !maPotomka(uzel, 'title');
}).map(uzel => uzel.soubor + ':' + uzel.radek);
assert.deepEqual(bezSkryti, [],
  'kresba bez pristupneho jmena musi byt aria-hidden="true": ' + bezSkryti.join(', '));

/* 4. JEDNA IKONA, JENA GEOMETRIE. Stejny podpis, dve kresby. */
const skupiny = new Map();
for (const uzel of SVG) {
  const klic = identita(uzel);
  if (!klic) continue;
  const tvar = podpis(uzel);
  if (!skupiny.has(klic)) skupiny.set(klic, new Map());
  const varianta = skupiny.get(klic);
  if (!varianta.has(tvar)) varianta.set(tvar, []);
  varianta.get(tvar).push(uzel.soubor + ':' + uzel.radek);
}
/* Mereni musi neco najit, jinak by rozpor nemel cim vzit. */
assert.ok(skupiny.size > 0,
  'zadna kresba nema identitu, geometrii by neslo s cim porovnat: ' +
  SVG.length + ' inline svg, 0 s data-ikona, aria-label nebo path d');
const rozporne = [...skupiny].filter(([, varianty]) => varianty.size > 1)
  .map(([klic, varianty]) => klic + ' -> ' + varianty.size + ' geometrii: ' +
    [...varianty].map(([tvar, mista]) => mista.join('+')).join(' / '));
assert.deepEqual(rozporne, [],
  'stejna ikona nesmi mit dve geometrie, jinak je v repu dve pravdy: ' + rozporne.join(', '));

console.log('ikony: ' + CESTY.size + ' jmen v CESTY, ' + POUZITI.length +
  ' data-ikona v markupu, ' + SVG.length + ' inline svg, ' +
  skupiny.size + ' identit, ' + nevyuzite.length + ' jmen bez popisku.');

(async function () {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent(`
      <button data-cislo-menis aria-label="One less">-</button>
      <button data-cislo-vic aria-label="One more">+</button>
      <button data-krok="-1" aria-label="Fewer people">-</button>
      <button data-krok="1" aria-label="More people">+</button>
      <button class="q-btn holy" aria-label="Close">&times;</button>
      <button class="q-btn holy" aria-label="Zavřít">&times;</button>
      <button class="q-btn holy" aria-label="Delete expense">&times;</button>
      <label class="q-psaci-pole-sponka" aria-label="Attach"><span aria-hidden="true">+</span></label>
      <div class="q-alert uspech"><span class="znak" aria-hidden="true">+</span><span>Done</span></div>
    `);
    await page.addScriptTag({ path: path.join(__dirname, 'ikony.js') });
    await page.waitForFunction(() => document.querySelectorAll('svg.ui-ikona').length >= 8);
    const state = await page.evaluate(() => ({
      minus: document.querySelector('[data-cislo-menis] svg')?.dataset.ikona,
      plus: document.querySelector('[data-cislo-vic] svg')?.dataset.ikona,
      stepMinus: document.querySelector('[data-krok="-1"] svg')?.dataset.ikona,
      stepPlus: document.querySelector('[data-krok="1"] svg')?.dataset.ikona,
      close: document.querySelector('[aria-label="Close"] svg')?.dataset.ikona,
      closeCzech: document.querySelector('[aria-label="Zavřít"] svg')?.dataset.ikona,
      trash: document.querySelector('[aria-label="Delete expense"] svg')?.dataset.ikona,
      attach: document.querySelector('[aria-label="Attach"] svg')?.dataset.ikona,
      statusIsText: document.querySelector('.q-alert.uspech .znak').textContent.trim(),
      statusHasSvg: !!document.querySelector('.q-alert.uspech .znak svg'),
      rawControl: [...document.querySelectorAll('button,[aria-label="Attach"] > span')]
        .some(el => /^[+\-×]$/.test(el.textContent.trim()))
    }));
    assert.deepEqual(state, {
      minus: 'minus', plus: 'plus', stepMinus: 'minus', stepPlus: 'plus', close: 'x',
      closeCzech: 'x', trash: 'trash-2', attach: 'paperclip', statusIsText: '+',
      statusHasSvg: false, rawControl: false
    });
    await page.evaluate(() => {
      const close = document.createElement('button');
      close.className = 'q-hlas-zavri'; close.setAttribute('aria-label', 'Dismiss');
      close.textContent = '×'; document.body.appendChild(close);
    });
    await page.waitForFunction(() => document.querySelector('.q-hlas-zavri svg[data-ikona="x"]'));

    const perf = await page.evaluate(async () => {
      const originalContains = Node.prototype.contains;
      const originalQuery = Element.prototype.querySelectorAll;
      let contains = 0, queries = 0, broad = 0;
      Node.prototype.contains = function () { contains++; return originalContains.apply(this, arguments); };
      Element.prototype.querySelectorAll = function () {
        queries++;
        if (this === document.documentElement || this === document.body) broad++;
        return originalQuery.apply(this, arguments);
      };
      const host = document.createElement('div');
      document.body.appendChild(host);
      for (let i = 0; i < 240; i++) {
        const button = document.createElement('button');
        button.className = 'q-hlas-zavri';
        button.setAttribute('aria-label', 'Dismiss');
        button.textContent = 'x';
        host.appendChild(button);
      }
      await new Promise(resolve => setTimeout(resolve, 0));
      const icons = host.querySelectorAll('svg.ui-ikona').length;
      Node.prototype.contains = originalContains;
      Element.prototype.querySelectorAll = originalQuery;
      return { contains, queries, broad, icons };
    });
    assert.equal(perf.icons, 240, 'One mutation batch must replace every dynamic glyph control');
    assert.equal(perf.broad, 0, 'A dynamic batch must never rescan documentElement or body');
    assert(perf.contains < 960, 'Batch root pruning must stay linear: ' + JSON.stringify(perf));
    console.log('Icons: controls use local SVG; batch metrics ' + JSON.stringify(perf) +
      '; registry ' + CESTY.size + ' entries, markup names ' + POUZITI.length +
      ' and all present with identical geometry; kresli VYBER, v markupu nejsou: ' +
      nevyuzite.join(', ') + '.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
