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
