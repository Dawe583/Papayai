'use strict';
/* Da se Liquid Glass prepnout? Tahle brana to zkousi opravdu, ne textem.
 *
 * PROCOT SE TO PÍSE. D12 (docs/rebuild/decisions.md:94-153) rikalo, ze
 * Liquid Glass je prepinatelna vrstva na docku a ovladacich, zatimco
 * zaklad je neumorfismus. Po chybe se starym ulozenym stavem se appka
 * sesypala na 564 px a Liquid Glass se prestal vobec ridit, takze "je to
 * prepinatelne" nebylo overeno, jen napsano.
 *
 * CO KOUPI. Otevre sestavenou appku, najde prepinac v Nastaveni, klikne
 * na nej a kouka, zda se vypocitatva vrstva opravdu zmenila: trida na
 * body, pruhledny fill, rozostreni na doku. Pak klikne zpet a overi, ze
 * se vrstva zase snedla a material se vratil. Nakonec znovu otevre
 * stranku a overi, ze volba prezila.
 *
 * CO NE KOUPI. Ze to vypada hezky. Vzhled meri jiny gate.
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

const KOREN = path.resolve(__dirname, '..');
const PREHLIZEC = 'file://' + path.resolve(__dirname, '..', 'index.html');

async function stav(page) {
  return page.evaluate(() => {
    const b = document.body;
    const cs = getComputedStyle(b);
    // Sklo se projevuje tam, kde je použité, ne na těle. Po opravě D12 se
    // --lg-* tokeny dědí z design-system.css, takže tělo je v obou stavech
    // stejné a přepínač by se jím nedal poznat.
    const dock = document.querySelector('.view.on .dock') ||
                 document.querySelector('.q-dock') || document.querySelector('.dock');
    // Celoplošný dock je jen host; sklo nesou horní lišta a navigace.
    const skla = dock ? [...dock.querySelectorAll('.console-toolbar, .slots')] : [];
    const d = skla[0] ? getComputedStyle(skla[0]) : null;
    // --lg-glass-fill byl prejmenovan na --lg-regular (design-system.css,
    // poznamka "DVOU VYPLNI BY BYLY DVE SKLA NAD SEBE"): jedna vyplne
    // misto dvou, cislo 0,42 se nezmenilo. Kdyby tu zostalo stare
    // jmeno, brana by cetla prazdno, alpha by vyselo null a padla by
    // vety "vypeln skla musi byt pruhledna" nad vyplni, ktera v repu
    // je a ma alpha 0,42.
    const fill = d ? d.backgroundColor : '';
    // Průhlednost se hledá ve všech zápisech, které prohlížeč vrací:
    // `rgba(r, g, b, a)`, `rgb(r, g, b) / a` i devítimístný hex. Když se
    // přečte jen hex, `rgba(255,255,255,0.42)` vrátí null a kontrola
    // průhlednosti mlčí, místo aby brána spadla.
    const alpha = (() => {
      const rgba = /^rgba?\(([^)]+)\)$/i.exec(fill);
      if (rgba) {
        const casti = rgba[1].split(/[,\s/]+/).filter(Boolean).map(Number);
        if (casti.length >= 4) return casti[3];
        if (casti.length === 3) return 1;
      }
      const srgb = /^color\(srgb\s+[^/]+\/\s*([\d.]+)\)$/i.exec(fill);
      if (srgb) return Number(srgb[1]);
      if (fill.length === 9 && fill.startsWith('#')) return parseInt(fill.slice(7), 16) / 255;
      return null;
    })();
    return {
      plochy: b.classList.contains('plochy'),
      liquid: b.classList.contains('liquid'),
      povrch: cs.getPropertyValue('--neu-povrch').trim(),
      dock: !!dock && skla.length === 2,
      dockBlur: d ? d.backdropFilter : null,
      dockFill: fill,
      dockAlpha: alpha,
      dockBg: skla.map(el => getComputedStyle(el).backgroundColor).join('|'),
      dockShadow: d ? d.boxShadow : null
    };
  });
}

(async () => {
  const prohlizec = await chromium.launch();
  const stranka = await prohlizec.newPage({ viewport: { width: 402, height: 874 } });
  const chyby = [];
  stranka.on('console', m => { if (m.type() === 'error') chyby.push(m.text()); });
  stranka.on('pageerror', e => chyby.push(String(e)));

  await stranka.goto(PREHLIZEC, { waitUntil: 'load' });
  await stranka.waitForFunction(() => window.Etalon && window.Etalon.app,
    null, { timeout: 15000 });
  // Navigace jde přes vlastní router aplikace, ne přes hash v URL.
  await stranka.evaluate(() => window.Etalon.app.jdi('nastaveni'));
  // Přepínač leží v harmonice, jejíž obsah je zpočátku zavřený a který
  // překrývá jiná harmonika nad ním, takže na přepínač nelze dojet myší.
  // Cílí se na hlavu přes `aria-controls`, ne přes text: text "Device" by
  // seděl i na jiné hlavě, která klik jenom posunout.
  const prepinac = stranka.locator('[data-klic="liquid"]');
  const panel = await prepinac.evaluate(el => el.closest('.q-harmonika-telo').id);
  const hlava = stranka.locator('.q-harmonika-hlava[aria-controls="' + panel + '"]').first();
  assert.ok(await hlava.count(), 'hlava harmoniky ' + panel + ' v Nastavení není');
  if ((await hlava.getAttribute('aria-expanded')) === 'false') await hlava.click();
  await prepinac.waitFor({ state: 'visible', timeout: 15000 });
  assert.equal(await prepinac.getAttribute('aria-checked'), 'true',
    'přepínač Liquid Glass musí být na začátku zapnutý');

  const pred = await stav(stranka);
  assert.equal(pred.plochy, false, 'výchozí kůže nesmí zapnout reliéf');
  assert.equal(pred.liquid, true, 'Liquid Glass je výchozí vrstva');
  assert.ok(pred.povrch, 'obsah musí mít vlastní materiál');

  // Vypnutí skla nechává obsahové materiály na místě.
  await prepinac.click();
  await stranka.waitForFunction(() => !document.body.classList.contains('liquid'),
    null, { timeout: 5000 }).catch(() => assert.fail('po kliknutí zůstala třída liquid na body'));
  await stranka.waitForTimeout(250);

  const po = await stav(stranka);
  assert.equal(await prepinac.getAttribute('aria-checked'), 'false',
    'přepínač má po kliknutí hlásit vypnutý stav');
  assert.equal(po.plochy, false, 'vypnutí skla nesmí zapnout reliéf');
  assert.equal(po.liquid, false, 'třída liquid musí z body zmizet');

  assert.ok(po.dock, 'dock musí v layoutu existovat, jinak se vrstva nemá kde ukázat');
  // Sklo je průhledná vrstva s rozostřením. Kdyby se změnil jen stín nebo
  // jen barva podkladu, přepínač by byl kosmetický a ne přepínač.
  assert.notEqual(po.dockBg, pred.dockBg,
    'podklad docku se musí při zapnutí skla změnit, jinak je vrstva mrtvá');
  assert.ok(pred.dockBlur && pred.dockBlur !== 'none',
    'výchozí dok musí mít backdrop-filter. Naměřeno: ' + pred.dockBlur);

  // CO TATO BRÁNA OVĚŘUJE A CO NE.
  //
  // Ověřuje: přepínač mění třídu na těle, dock dostává průhlednou
  // výplň, má rozostření, podklad se od stavu bez skla liší, vypnutí
  // vše vrátí a volba přežije reload.
  //
  // NEověřuje, že je sklo pro člověka viditelné. Zkoušel jsem to měřit
  // rozdílem vykreslených pixelů uvnitř docku a vedle něj a nevyšlo to:
  // dock má vlastní okraj a stín, takže rozdíl byl nenulový i při úplně
  // průhledné výplni, takže kontrola hlídala něco jiného, než si myslela,
  // a tvářila se zelená. Tvrzení o viditelnosti patří do
  // `preview/vzhled-test.js`, ne sem. Tady zůstává jen to, co se dá
  // změřit bez domýšlení: hodnoty, které prohlížeč spočítal.
  assert.ok(pred.dockAlpha !== null && pred.dockAlpha < 0.85,
    'výplň skla musí být průhledná. Naměřeno alpha: ' + pred.dockAlpha);

  // Návrat skla musí obnovit původní výpočetní styl.
  await prepinac.click();
  await stranka.waitForFunction(() => document.body.classList.contains('liquid'),
    null, { timeout: 5000 }).catch(() => assert.fail('třída liquid se po druhém kliknutí nevrátila'));
  await stranka.waitForTimeout(250);

  const zpet = await stav(stranka);
  assert.equal(zpet.liquid, true, 'po zapnutí se musí třída liquid vrátit');
  assert.equal(await prepinac.getAttribute('aria-checked'), 'true',
    'přepínač má hlásit zapnutý stav');
  assert.equal(zpet.povrch, pred.povrch,
    'obsahový materiál se přepnutím skla nesmí změnit');

  // --- přežití volby ------------------------------------------------
  // `uloz()` v preview/data.js:1489-1504 odkládá zápis do localStorage o
  // 120 ms. Čekat pevnou dobu by test prošel i v den, kdy by se prodleva
  // zvětšila, takže se čeká na to, že je hodnota opravdu na disku.
  const naDisku = () => stranka.evaluate(() => {
    const klic = Object.keys(localStorage).find(k => /zarizeni$/.test(k));
    if (!klic) return null;
    try { return JSON.parse(localStorage.getItem(klic)).liquid; } catch (e) { return null; }
  });
  await stranka.waitForFunction(() => document.body.classList.contains('liquid'),
    null, { timeout: 5000 });
  await stranka.waitForFunction(() => {
    const klic = Object.keys(localStorage).find(k => /zarizeni$/.test(k));
    if (!klic) return false;
    try { return JSON.parse(localStorage.getItem(klic)).liquid === true; } catch (e) { return false; }
  }, null, { timeout: 5000 })
    .catch(() => assert.fail('zapnutí Liquid Glass se nezapsalo na disk; volba by se po restartu ztratila'));
  assert.equal(await naDisku(), true, 'zapsaná hodnota musí být true');
  await stranka.reload({ waitUntil: 'load' });
  await stranka.waitForFunction(() => window.Etalon && window.Etalon.app,
    null, { timeout: 15000 });
  // Po reloadu se nejprve obnoví vrstva, pak se teprve vykreslí obrazovka
  // Nastavení a přepínač se dorovná hodnotě v datech. Před otevřením
  // obrazovky je ve statickém HTML zapsané aria-checked="false", takže se
  // nesmí číst dřív, než obrazovka existuje — čtení skrytého prvku by
  // tvrdilo chybu, kterou uživatel neuvidí.
  const poReload = await stav(stranka);
  assert.equal(poReload.liquid, true,
    'zapnutá volba musí přežít reload, jinak je přepínač jen na jeden render');
  assert.equal(poReload.plochy, false,
    'ani po reloadu se nesmí vrátit reliéf');
  assert.equal(poReload.dockBlur && poReload.dockBlur !== 'none', true,
    'po reloadu musí být sklo na doku skutečně rozostřené, ne jen uložená hodnota');

  await stranka.evaluate(() => window.Etalon.app.jdi('nastaveni'));
  const prepinacPoReload = stranka.locator('[data-klic="liquid"]');
  const hlavaPoReload = stranka
    .locator('.q-harmonika-hlava[aria-controls="' + panel + '"]').first();
  if (await hlavaPoReload.count() &&
      (await hlavaPoReload.getAttribute('aria-expanded')) === 'false') {
    await hlavaPoReload.click();
  }
  await prepinacPoReload.waitFor({ state: 'visible', timeout: 15000 });
  assert.equal(await prepinacPoReload.getAttribute('aria-checked'), 'true',
    'po reloadu má přepínač v Nastavení ukazovat, že sklo zůstalo zapnuté');

  // Service worker se na `file://` vůbec neregistruje a appka to do konzole
  // píše. To je vlastnost protokolu, ne chyba aplikace, a ostatní testy
  // v `preview/` tenhle souřadný soubor stejně potlačují. Zbytek konzole
  // musí být čistý.
  const SKUTECNE = chyby.filter(x => !/service worker did not register/.test(x));
  assert.deepEqual(SKUTECNE, [], 'chyby v konzoli: ' + SKUTECNE.join(' | '));

  await prohlizec.close();
  console.log('Liquid Glass: da se prepnout, da se vypnout, volba prezije reload a neumorfismus zustava.');
})().catch(e => { console.error(e.message); process.exit(1); });
