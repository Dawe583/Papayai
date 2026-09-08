/* Regrese hlavního vzhledu: start, uložená volba, obnova a data mimo disk.
   Běží nad skutečným sestavením v izolovaném profilu bez odchozí sítě. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node22/lib/node_modules/playwright');
const { bezSite } = require('./sit');
const root = path.resolve(process.env.PAPAYAI_OUT || path.join(__dirname, '..'));
const key = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8').match(/var KLIC = '([^']+)'/)[1];
(async () => {
  const browser = await chromium.launch();
  try {
    for (const colorScheme of ['light', 'dark']) {
      const context = await browser.newContext({ colorScheme, viewport: { width: 402, height: 874 } });
      const page = await context.newPage();
      await bezSite(page);
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto('file://' + path.join(root, 'index.html'));
      await page.waitForFunction(() => window.Etalon?.app);
      await page.waitForSelector('#start', { state: 'detached' });
      assert.equal(await page.evaluate(() => Etalon.data.db.nastaveni.plochy), true);
      assert.equal(await page.evaluate(() => document.body.classList.contains('plochy')), true);
      assert.equal(await page.evaluate(() => document.body.classList.contains('skin-noc')), colorScheme === 'dark');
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
        assert.equal(await page.evaluate(() => document.body.classList.contains('plochy')), true);
        const stored = await page.evaluate(k => JSON.parse(localStorage.getItem(k + '-zarizeni')), key);
        assert.deepEqual(Object.keys(stored).sort(), ['plochy', 'skin', 'uvidel']);
        assert.equal(stored.plochy, flat);
        assert.equal(await page.evaluate(k => localStorage.getItem(k), key), null);
        const theme = await page.evaluate(() => ({
          meta: document.querySelector('meta[name="theme-color"]:not([media])').content,
          page: getComputedStyle(document.body).getPropertyValue('--page').trim()
        }));
        assert.equal(theme.meta, theme.page);
      }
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
