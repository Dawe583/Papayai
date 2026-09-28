/* Regrese hlavního vzhledu: start, uložená volba, obnova a data mimo disk.
   Běží nad skutečným sestavením v izolovaném profilu bez odchozí sítě. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');
const root = path.resolve(process.env.PAPAYAI_OUT || path.join(__dirname, '..'));
const key = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8').match(/var KLIC = '([^']+)'/)[1];

function luminance(hex) {
  const rgb = hex.match(/[\da-f]{2}/gi).map(x => parseInt(x, 16) / 255);
  const linear = rgb.map(x => x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4));
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrastRatio(foreground, background) {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

/* LAŤKA VELIKOSTI PÍSMA. Apple, typography: výchozí velikost pro iOS je
   17 bodů a nejmenší, jakou má být text čitelný, je 11 bodů. Měří se
   viditelný text, tedy uzel, který má vlastní obsah: prázdný uzel velikost
   písma nemá a skrytá plocha se na obrazovce nečte. Tvrzení je o chování
   (žádný viditelný text pod jedenácti body), ne o konkrétní hodnotě, aby
   posun žebříku o dva body nerozbil nic, co by kdy šlo vidět. */
async function zadniVelikostPisma(p, kde) {
  const drobne = await p.evaluate(() => {
    const out = [];
    const videt = el => {
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    for (const el of document.querySelectorAll('.view.on, .view.on *')) {
      if (!videt(el)) continue;
      let text = '';
      for (const uzel of el.childNodes) if (uzel.nodeType === 3) text += uzel.nodeValue;
      if (!text.trim()) continue;
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size < 11) out.push({ text: text.trim().slice(0, 30), size });
    }
    return out;
  });
  assert.equal(drobne.length, 0,
    kde + ': viditelný text pod 11 body, laťka Apple pro iOS. Naměřeno: ' + JSON.stringify(drobne));
  return drobne;
}

/* Průhlednost barvy, kterou prohlížeč vrací. Tento test už dlouho držel
   konkrétní hodnoty výplně skla (0,6 a 0,78) místo tvrzení o chování, takže
   jediná přípustná změna průhlednosti skla ho složila, aniž by se pokazilo
   něco, co by kdy šlo vidět. Tady je jedno místo, které říká, co sklo
   MEZ nimi dělá: je polopruhledné, není plné a není neviditelné. */
function pruhlednost(c) {
  const m = /^rgba?\(([^)]+)\)$/i.exec(String(c || '').trim());
  if (!m) return null;
  const x = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
  if (x.length >= 4) return x[3];
  if (x.length === 3) return 1;
  return null;
}

function jePolopruhledne(c, klic) {
  const a = pruhlednost(c);
  assert.ok(a !== null, klic + ' musí být barva s průhledností, naměřeno: ' + c);
  assert.ok(a > 0 && a < 0.85,
    klic + ' musí být polopruhledná, ne plná ani ne neviditelná. Naměřeno alpha: ' + a);
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const colorScheme of ['light', 'dark']) {
      const context = await browser.newContext({ colorScheme, viewport: { width: 402, height: 874 }, deviceScaleFactor: 2 });
      const page = await context.newPage();
      await bezSite(page);
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto('file://' + path.join(root, 'index.html'));
      await page.waitForFunction(() => window.Etalon?.app);
      await page.waitForSelector('#start', { state: 'detached' });
      assert.equal(await page.evaluate(() => Etalon.data.db.nastaveni.plochy), true);
      assert.equal(await page.evaluate(() => document.body.classList.contains('plochy')), true);
      assert.equal(await page.evaluate(() => document.body.classList.contains('liquid')), false);
      assert.equal(await page.evaluate(() => document.body.classList.contains('skin-noc')), colorScheme === 'dark');
      const contrast = await page.evaluate(() => ({
        foreground: getComputedStyle(document.body).getPropertyValue('--ink-3').trim(),
        backgrounds: [
          getComputedStyle(document.body).getPropertyValue('--neu-well').trim(),
          getComputedStyle(document.body).getPropertyValue('--neu-top').trim()
        ]
      }));
      assert.ok(Math.min(...contrast.backgrounds.map(bg => contrastRatio(contrast.foreground, bg))) >= 4.5,
        'ink-3 contrast on the darkest well stop must meet 4.5:1: ' + JSON.stringify(contrast));
      await zadniVelikostPisma(page, 'Úvod, ' + colorScheme);
      if (colorScheme === 'dark') {
        await page.evaluate(() => Etalon.app.jdi('nastaveni'));
        await page.locator('.q-harmonika-hlava').filter({ hasText: 'Device' }).click();
        const darkSwitch = page.locator('[data-akce="packa"][data-klic="liquid"]');
        await darkSwitch.click();
        await page.waitForFunction(() => document.body.classList.contains('liquid'));
        const darkGlass = await page.evaluate(() => {
          const dock = document.querySelector('.view.on .dock');
          const css = getComputedStyle(document.body);
          return {
            fill: css.getPropertyValue('--lg-glass-fill').trim(),
            elevated: css.getPropertyValue('--lg-glass-fill-elevated').trim(),
            dockFill: getComputedStyle(dock).backgroundColor,
            filter: getComputedStyle(dock).backdropFilter
          };
        });
        jePolopruhledne(darkGlass.fill, 'sklo v Noc: výplň');
        jePolopruhledne(darkGlass.elevated, 'sklo v Noc: výplň nad obsahem');
        jePolopruhledne(darkGlass.dockFill, 'sklo v Noc: podklad docku');
        assert.notEqual(darkGlass.filter, 'none');
        const media = await context.newCDPSession(page);
        for (const preference of [
          { name: 'prefers-reduced-transparency', value: 'reduce' },
          { name: 'prefers-contrast', value: 'more' }
        ]) {
          await media.send('Emulation.setEmulatedMedia', { features: [preference] });
          await page.waitForFunction(() => !document.querySelector('.view.on .screen')?.getAnimations({ subtree: true })
            .some(a => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity), null, { timeout: 5000 });
          const accessibleGlass = await page.evaluate(() => {
            const dock = document.querySelector('.view.on .dock');
            const style = getComputedStyle(dock);
            return {
              reduced: matchMedia('(prefers-reduced-transparency: reduce)').matches,
              more: matchMedia('(prefers-contrast: more)').matches,
              background: style.backgroundColor,
              image: style.backgroundImage,
              filter: style.backdropFilter,
              border: [style.borderTopColor, style.borderRightColor, style.borderBottomColor, style.borderLeftColor]
            };
          });
          assert.equal(accessibleGlass.reduced, preference.name === 'prefers-reduced-transparency');
          assert.equal(accessibleGlass.more, preference.name === 'prefers-contrast');
          assert.match(accessibleGlass.background, /^rgb\(/);
          assert.equal(accessibleGlass.image, 'none');
          assert.equal(accessibleGlass.filter, 'none');
          if (preference.name === 'prefers-contrast') {
            assert.equal(new Set(accessibleGlass.border).size, 1);
            assert.match(accessibleGlass.border[0], /^rgb\(/);
          }
        }
        await media.send('Emulation.setEmulatedMedia', { features: [] });
        await page.waitForFunction(() => !document.querySelector('.view.on .screen')?.getAnimations({ subtree: true })
          .some(a => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity), null, { timeout: 5000 });
        await media.detach();
        assert.notEqual(await page.evaluate(() => getComputedStyle(document.querySelector('.view.on .dock')).backdropFilter), 'none');
        await darkSwitch.click();
        await page.waitForFunction(() => !document.body.classList.contains('liquid'));
      }
      for (const flat of [false, true]) {
        await page.evaluate(value => {
          Etalon.data.nastav('plochy', value);
          Etalon.data.nastav('skin', 'skin-den');
          Etalon.data.nastav('uvidel', true);
        }, flat);
        await page.waitForTimeout(350);
        await page.reload();
        await page.waitForFunction(() => window.Etalon?.app);
        await page.waitForSelector('#start', { state: 'detached' });
        assert.equal(await page.evaluate(() => Etalon.data.db.nastaveni.plochy), flat);
        assert.equal(await page.evaluate(() => document.body.classList.contains('plochy')), true);
        const stored = await page.evaluate(k => JSON.parse(localStorage.getItem(k + '-zarizeni')), key);
        assert.deepEqual(Object.keys(stored).sort(), ['liquid', 'plochy', 'skin', 'uvidel']);
        assert.equal(stored.plochy, flat);
        assert.equal(stored.liquid, false);
        assert.equal(await page.evaluate(k => localStorage.getItem(k), key), null);
        await page.setViewportSize({ width: 3008, height: 1485 });
        await page.evaluate(() => Etalon.app.jdi('vyhled'));
        await page.waitForSelector('.view.on .console-layout');
        const wide = await page.evaluate(() => {
          const stage = document.querySelector('.view.on .stage');
          const layout = stage.querySelector('.console-layout');
          const main = layout.querySelector('.console-main');
          return {
            stage: stage.clientWidth,
            layout: Math.round(layout.getBoundingClientRect().width),
            main: Math.round(main.getBoundingClientRect().width),
            overflow: document.documentElement.scrollWidth - window.innerWidth
          };
        });
        assert.ok(wide.layout >= wide.stage * 0.95, 'wide layout uses at least 95% of the stage: ' + JSON.stringify(wide));
        assert.ok(wide.main >= wide.stage * 0.65, 'wide main column uses at least 65% of the stage: ' + JSON.stringify(wide));
        assert.ok(wide.overflow <= 2, 'wide view has no horizontal page overflow: ' + JSON.stringify(wide));
        await zadniVelikostPisma(page, 'Přehled na stole, ' + colorScheme);
        const theme = await page.evaluate(() => ({
          meta: document.querySelector('meta[name="theme-color"]:not([media])').content,
          page: getComputedStyle(document.body).getPropertyValue('--page').trim()
        }));
        assert.equal(theme.meta, theme.page);
        await page.evaluate(() => Etalon.app.jdi('nastaveni'));
        await page.locator('.q-harmonika-hlava').filter({ hasText: 'Device' }).click();
        const glassSwitch = page.locator('[data-akce="packa"][data-klic="liquid"]');
        assert.equal(await glassSwitch.getAttribute('aria-label'), 'Liquid Glass');
        const dockBefore = await page.evaluate(() => {
          const dock = document.querySelector('.view.on .dock');
          const style = getComputedStyle(dock);
          return { image: style.backgroundImage, color: style.backgroundColor, shadow: style.boxShadow };
        });
        await glassSwitch.click();
        await page.waitForFunction(() => document.body.classList.contains('plochy') && document.body.classList.contains('liquid'));
        assert.equal(await glassSwitch.getAttribute('aria-checked'), 'true');
        const glass = await page.evaluate(() => {
          const dock = document.querySelector('.view.on .dock');
          const css = getComputedStyle(document.body);
          return {
            filter: getComputedStyle(dock).backdropFilter,
            fill: css.getPropertyValue('--lg-glass-fill').trim(),
            elevated: css.getPropertyValue('--lg-glass-fill-elevated').trim(),
            dockFill: getComputedStyle(dock).backgroundColor,
            dockImage: getComputedStyle(dock).backgroundImage,
            dockShadow: getComputedStyle(dock).boxShadow
          };
        });
        assert.notEqual(glass.filter, 'none');
        assert.equal(glass.dockImage, 'none');
        assert.notEqual(glass.dockShadow, dockBefore.shadow);
        // ŽÁDNÉ ZADRÁTANÉ HODNOTY. Původně tu stálo /,\s*0\.6\s*\)$/ a
        // totéž pro 0,78: test držel dvě konkrétní čísla, ne chování, a
        // přepnutí výplně na průhlednější ho složilo, aniž by se cokoliv
        // pokazilo. Tvrzení je tu o tom, co sklo MEZ nimi dělá: výplň je
        // polopruhledná, nesmí být plná a nesmí splynout s pozadím stránky.
        const pruhlednost = c => {
          const m = /^rgba?\(([^)]+)\)$/i.exec((c || '').trim());
          if (!m) return null;
          const x = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
          return x.length >= 4 ? x[3] : (x.length === 3 ? 1 : null);
        };
        jePolopruhledne(glass.fill, 'sklo ve Dni: výplň');
        jePolopruhledne(glass.elevated, 'sklo ve Dni: výplň nad obsahem');
        jePolopruhledne(glass.dockFill, 'sklo ve Dni: podklad docku');
        // A hlavně: složená na pozadí stránky se výplň od pozadí musí lišit,
        // jinak je sklo vypnuté i při zapnutém přepínači.
        const rozdilOdPozadi = await page.evaluate(() => {
          const barva = c => {
            const m = /^rgba?\(([^)]+)\)$/i.exec((c || '').trim());
            if (!m) return null;
            const x = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
            return x.length >= 3 ? { r: x[0], g: x[1], b: x[2], a: x.length >= 4 ? x[3] : 1 } : null;
          };
          const pozadi = barva(getComputedStyle(document.body).backgroundColor);
          const vrstva = barva(getComputedStyle(document.querySelector('.view.on .dock')).backgroundColor);
          if (!pozadi || !vrstva) return null;
          const sloz = k => Math.round(vrstva[k] * vrstva.a + pozadi[k] * (1 - vrstva.a));
          return Math.abs(sloz('r') - pozadi.r) + Math.abs(sloz('g') - pozadi.g) + Math.abs(sloz('b') - pozadi.b);
        });
        assert.ok(rozdilOdPozadi !== null && rozdilOdPozadi >= 8,
          'sklo složené na pozadí se od pozadí nesmí lišit o méně než 8 jednotek RGB, ' +
          'jinak je přepínač zapnutý a sklo stejně nevidět. Naměřeno: ' + rozdilOdPozadi);
        await glassSwitch.click();
        await page.waitForFunction(() => document.body.classList.contains('plochy') && !document.body.classList.contains('liquid'));
        assert.equal(await glassSwitch.getAttribute('aria-checked'), 'false');
        assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.view.on .dock')).backdropFilter), 'none');
        await page.waitForFunction(before => {
          const style = getComputedStyle(document.querySelector('.view.on .dock'));
          return style.backgroundImage === before.image && style.backgroundColor === before.color && style.boxShadow === before.shadow;
        }, dockBefore);
        await page.setViewportSize({ width: 402, height: 874 });
      }
      await page.setViewportSize({ width: 1400, height: 900 });
      await page.evaluate(() => {
        Etalon.data.nastav('liquid', true);
        Etalon.app.nastavRezimy();
        Etalon.app.jdi('knihovna');
      });
      await zadniVelikostPisma(page, 'Knihovna, ' + colorScheme);
      await page.waitForFunction(() => document.querySelector('.view.on .q-fab'));
      const fab = await page.evaluate(() => {
        const button = document.querySelector('.view.on .q-fab');
        const style = getComputedStyle(button);
        return { fill: style.backgroundColor, image: style.backgroundImage, shadow: style.boxShadow, filter: style.backdropFilter };
      });
      jePolopruhledne(fab.fill, 'sklo na plovoucím tlačítku');
      assert.equal(fab.image, 'none');
      assert.notEqual(fab.filter, 'none');
      const fabMedia = await context.newCDPSession(page);
      for (const preference of [
        { name: 'prefers-reduced-transparency', value: 'reduce' },
        { name: 'prefers-contrast', value: 'more' }
      ]) {
        await fabMedia.send('Emulation.setEmulatedMedia', { features: [preference] });
        await page.waitForFunction(() => !document.querySelector('.view.on .screen')?.getAnimations({ subtree: true })
          .some(a => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity), null, { timeout: 5000 });
        const accessibleFab = await page.evaluate(() => {
          const style = getComputedStyle(document.querySelector('.view.on .q-fab'));
          return {
            reduced: matchMedia('(prefers-reduced-transparency: reduce)').matches,
            more: matchMedia('(prefers-contrast: more)').matches,
            background: style.backgroundColor,
            image: style.backgroundImage,
            filter: style.backdropFilter,
            border: [style.borderTopColor, style.borderRightColor, style.borderBottomColor, style.borderLeftColor]
          };
        });
        assert.equal(accessibleFab.reduced, preference.name === 'prefers-reduced-transparency');
        assert.equal(accessibleFab.more, preference.name === 'prefers-contrast');
        assert.match(accessibleFab.background, /^rgb\(/);
        assert.equal(accessibleFab.image, 'none');
        assert.equal(accessibleFab.filter, 'none');
        if (preference.name === 'prefers-contrast') {
          assert.equal(new Set(accessibleFab.border).size, 1);
          assert.match(accessibleFab.border[0], /^rgb\(/);
        }
      }
      await fabMedia.send('Emulation.setEmulatedMedia', { features: [] });
      await page.waitForFunction(() => !document.querySelector('.view.on .screen')?.getAnimations({ subtree: true })
        .some(a => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity), null, { timeout: 5000 });
      await fabMedia.detach();
      const guard = await page.evaluate(() => {
        const D = Etalon.data;
        const id = D.novaZakazka({ nazev: 'Test phase guard' });
        const invalid = [NaN, Infinity, 0.5, '1'].map(n => D.posunFazi(id, n));
        const before = D.zakazka(id).faze;
        const valid = D.posunFazi(id, 1);
        const after = D.zakazka(id).faze;
        return { invalid, before, valid, after };
      });
      assert.deepEqual(guard.invalid, [null, null, null, null]);
      assert.equal(guard.before, 0);
      assert.equal(guard.after, 1);
      assert.equal(guard.valid, 'call');
      assert.deepEqual(errors, []);
      await context.close();
      console.log('OK: ' + colorScheme + ', neumorphism i pro obě staré uložené volby, metadata, jen vzhled na disku, validace fází');
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
