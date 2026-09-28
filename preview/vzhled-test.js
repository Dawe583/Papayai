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
        assert.match(darkGlass.fill, /,\s*0\.6\s*\)$/);
        assert.match(darkGlass.elevated, /,\s*0\.72\s*\)$/);
        assert.match(darkGlass.dockFill, /,\s*0\.6\s*\)$/);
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
        assert.match(glass.fill, /,\s*0\.6\s*\)$/);
        assert.match(glass.elevated, /,\s*0\.78\s*\)$/);
        assert.match(glass.dockFill, /,\s*0\.6\s*\)$/);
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
      await page.waitForFunction(() => document.querySelector('.view.on .q-fab'));
      const fab = await page.evaluate(() => {
        const button = document.querySelector('.view.on .q-fab');
        const style = getComputedStyle(button);
        return { fill: style.backgroundColor, image: style.backgroundImage, shadow: style.boxShadow, filter: style.backdropFilter };
      });
      assert.match(fab.fill, /,\s*0\.6\s*\)$/);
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
