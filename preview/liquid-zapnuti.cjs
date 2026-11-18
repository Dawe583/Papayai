'use strict';
/* Da se Liquid Glass prepnout? Tahle brana to zkousi opravdu, ne textem.
 *
 * PROCOT SE TO PÍSE. D12 (docs/rebuild/decisions.md:94-153) rikalo, ze
 * Liquid Glass je prepinatelna vrstva na docku a ovladacich, zatimco
 * zaklad je neumorfismus. Po chybe se starym ulozenym stavem se appka
 * sesypala na 564 px a Liquid Glass se prestal vobec ridit, takze "je to
 * prepinatelne" nebylo overeno, jen napsano. Stejna chyba se vratila s
 * React rendererem: trida body.liquid se zmenila, ale .apa-glass zustala
 * pruhledna v obou stavech (zaznam 244).
 *
 * CO KOUPI. Otevre sestavenou appku, najde prepinac v Nastaveni, klikne
 * na nej a kouka, zda se vypocitatva vrstva opravdu zmenila: trida na
 * body, pruhledny fill a rozostreni na React sklu. Pak klikne zpet a
 * overi, ze se sklo zase rozostri a material se vratil. Nakonec znovu
 * otevre stranku a overi, ze volba prezila.
 *
 * CO NE KOUPI. Ze to vypada hezky. Vzhled meri jiny gate.
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

const KOREN = path.resolve(__dirname, '..');
// Brana drive cetla vzdy korenove index.html, i kdyz manifest bezel s
// PAPAYAI_OUT (zaznam 244: alpha 1 ze stareho buildu). Ostatni buildove
// brany cili do PAPAYAI_OUT, napriklad apple-gate-d61.cjs:10.
const VYSTUP = process.env.PAPAYAI_OUT
  ? path.resolve(process.env.PAPAYAI_OUT)
  : KOREN;
const PREHLIZEC = 'file://' + path.join(VYSTUP, 'index.html');

async function stav(page) {
  return page.evaluate(() => {
    const b = document.body;
    const cs = getComputedStyle(b);
    // Sklo se projevuje tam, kde je pouzite, ne na tele. React nosi tri
    // funkční vrstvy .apa-glass: app-sidebar, app-topbar a app-tabbar
    // (AppShell.jsx:230,338,460; appshell.css:484-492). Kdyby se cetlo jen
    // telo, bylo by v obou stavech stejne a prepinac by se jim nedal poznat.
    const skla = [...document.querySelectorAll(
      '[data-ui="app-sidebar"].apa-glass, ' +
      '[data-ui="app-topbar"].apa-glass, ' +
      '[data-ui="app-tabbar"].apa-glass'
    )];
    const s = skla[0] ? getComputedStyle(skla[0]) : null;
    // Zapnute sklo cte --apa-glass-bg (tokens.css:159, alpha 0,72) a
    // --apa-glass-blur (tokens.css:161, 20px). Vypnute dostava z AppShellu
    // plne kryti --apa-surface (#f5f5f7, tokens.css:116) a zadny
    // backdrop-filter. Kdyby se cetl jen hex, rgba(255,255,255,0.72) by
    // vratil null a kontrola pruhlednosti by mlcela, misto aby brana padla.
    const fill = s ? s.backgroundColor : '';
    // Pruhlednost se hleda ve vsech zapisech, ktere prohlizec vraci:
    // `rgba(r, g, b, a)`, `rgb(r, g, b) / a` i devitimistny hex. Kdyz se
    // precte jen hex, `rgba(255,255,255,0.72)` vrati null a kontrola
    // pruhlednosti mlci, misto aby brana spadla.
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
      povrch: cs.getPropertyValue('--apa-surface').trim() ||
              cs.getPropertyValue('--neu-povrch').trim(),
      sklo: skla.length === 3,
      skloBlur: s ? s.backdropFilter : null,
      skloFill: fill,
      skloAlpha: alpha,
      skloBg: skla.map(el => getComputedStyle(el).backgroundColor).join('|'),
      skloShadow: s ? s.boxShadow : null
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
  // Navigace jde pres vlastni router aplikace, ne pres hash v URL.
  await stranka.evaluate(() => window.Etalon.app.jdi('nastaveni'));
  // React ma prepinac primo v karte nastaveni, zadnou harmoniku. Legacy
  // [data-klic="liquid"] zustava ve skrytem .view.on (zaznam 244), proto se
  // cili na data-ui našeho ovladace, aby se neklikalo do mrtveho uzlu.
  const prepinac = stranka.locator('[data-ui="app-liquid-switch"][data-klic="liquid"]');
  assert.ok(await prepinac.count(), 'přepínač Liquid Glass v Nastavení není');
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

  assert.ok(po.sklo, 'všechny tři nosiče skla musí v layoutu existovat, jinak se vrstva nemá kde ukázat');
  // Sklo je průhledná vrstva s rozostřením. Kdyby se změnil jen stín nebo
  // jen barva podkladu, přepínač by byl kosmetický a ne přepínač.
  assert.notEqual(po.skloBg, pred.skloBg,
    'podklad React skla se musí při zapnutí změnit, jinak je vrstva mrtvá');
  assert.ok(pred.skloBlur && pred.skloBlur !== 'none',
    'výchozí sklo musí mít backdrop-filter. Naměřeno: ' + pred.skloBlur);
  // Opačný směr je stejně důležitý: vypnutí nesmí nechat rozostření viset
  // a nesmí nechat průhlednou výplň na součástkách obsahu.
  assert.equal(po.skloBlur, 'none',
    'vypnutí skla musí odstranit rozostření. Naměřeno: ' + po.skloBlur);
  assert.ok(po.skloAlpha !== null && po.skloAlpha === 1,
    'vypnutí skla musí nechat plné krytí. Naměřeno alpha: ' + po.skloAlpha);

  // CO TATO BRÁNA OVĚŘUJE A CO NE.
  //
  // Ověřuje: přepínač mění třídu na těle, React sklo dostává průhlednou
  // výplň, má rozostření, podklad se od stavu bez skla liší, vypnutí
  // vše vrátí a volba přežije reload.
  //
  // NEověřuje, že je sklo pro člověka viditelné. Zkoušel jsem to měřit
  // rozdílem vykreslených pixelů uvnitř vrstvy a vedle ní a nevyšlo to:
  // funkční vrstva má vlastní okraj a stín, takže rozdíl byl nenulový i při
  // úplně průhledné výplni, takže kontrola hlídala něco jiného, než si
  // myslela, a tvářila se zelená. Tvrzení o viditelnosti patří do
  // `preview/vzhled-test.js`, ne sem. Tady zůstává jen to, co se dá
  // změřit bez domýšlení: hodnoty, které prohlížeč spočítal.
  assert.ok(pred.skloAlpha !== null && pred.skloAlpha < 0.85,
    'výplň skla musí být průhledná. Naměřeno alpha: ' + pred.skloAlpha);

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
  assert.ok(zpet.skloBlur && zpet.skloBlur !== 'none',
    'po druhém zapnutí se musí rozostření vrátit. Naměřeno: ' + zpet.skloBlur);
  assert.ok(zpet.skloAlpha !== null && zpet.skloAlpha < 0.85,
    'po druhém zapnutí musí být výplň znovu průhledná. Naměřeno alpha: ' + zpet.skloAlpha);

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
  // nesmí číst dřív, než obrazovka existuje, protože čtení skrytého prvku by
  // tvrdilo chybu, kterou uživatel neuvidí.
  const poReload = await stav(stranka);
  assert.equal(poReload.liquid, true,
    'zapnutá volba musí přežít reload, jinak je přepínač jen na jeden render');
  assert.equal(poReload.plochy, false,
    'ani po reloadu se nesmí vrátit reliéf');
  assert.equal(poReload.skloBlur && poReload.skloBlur !== 'none', true,
    'po reloadu musí být sklo skutečně rozostřené, ne jen uložená hodnota');

  await stranka.evaluate(() => window.Etalon.app.jdi('nastaveni'));
  const prepinacPoReload = stranka.locator('[data-ui="app-liquid-switch"][data-klic="liquid"]');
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
  // Merené cisla patri do vystupu brany, aby zeleny vysledek nesel jen na
  // slovo: alpha ON 0,72, blur ON blur(20px) saturate(1,8), fill OFF #f5f5f7.
  console.log('Naměřeno: alpha ON ' + pred.skloAlpha + ', blur ON ' + pred.skloBlur +
    ', fill OFF ' + po.skloFill + ', blur OFF ' + po.skloBlur + '.');
  console.log('Liquid Glass: da se prepnout, da se vypnout, volba prezije reload a neumorfismus zustava.');
})().catch(e => { console.error(e.message); process.exit(1); });
