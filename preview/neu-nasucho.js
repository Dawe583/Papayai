/* Neumorphism D10: skutecna kaskada, ulozeny stary material, oba skiny,
   hidden a klavesnicovy focus. Zadna provozni data, vsechny site zavrene. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node22/lib/node_modules/playwright');
const { bezSite } = require('./sit');
const root = path.resolve(process.env.PAPAYAI_OUT || path.join(__dirname, '..'));
(async () => {
  const browser = await chromium.launch({ headless: true });
  const errors = [];
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    await bezSite(page);
    page.on('pageerror', e => errors.push(e.message));
    const key = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8').match(/var KLIC = '([^']+)'/)[1];
    await page.addInitScript(key => {
      localStorage.setItem(key + '-zarizeni', JSON.stringify({ skin: 'skin-den', plochy: false, uvidel: true }));
    }, key);
    await page.goto('file://' + path.join(root, 'index.html'));
    await page.waitForFunction(() => window.Etalon && Etalon.app);
    assert(await page.evaluate(() => document.body.classList.contains('plochy')), 'Stara volba skla nesmi vratit druhy material');
    assert.equal(await page.locator('[data-klic="plochy"]').count(), 0, 'V appce zustal prepinac materialu');
    let measured = 0;
    for (const width of [402, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const skin of ['den', 'noc']) {
        await page.evaluate(skin => { document.body.className = 'app plochy skin-' + skin; }, skin);
        const views = await page.locator('.view[data-view]').evaluateAll(xs => xs.map(x => x.dataset.view).filter(x => x !== 'rejstrik'));
        assert.equal(views.length, 40);
        for (const view of views) {
          await page.evaluate(view => Etalon.app.jdi(view), view);
          const result = await page.evaluate(() => {
            const view = document.querySelector('.view.on');
            const s = getComputedStyle(view.querySelector('.screen'));
            return {
              view: view.dataset.view, color: s.backgroundColor, image: s.backgroundImage,
              hidden: [...view.querySelectorAll('[hidden]')].filter(x => getComputedStyle(x).display !== 'none').length,
              blur: [...view.querySelectorAll('*')].filter(x => getComputedStyle(x).backdropFilter !== 'none').length
            };
          });
          assert.equal(result.view, view);
          assert.equal(result.color, skin === 'den' ? 'rgb(226, 230, 236)' : 'rgb(43, 48, 56)', view);
          assert.equal(result.image, 'none', view);
          assert.equal(result.hidden, 0, view + ': hidden');
          assert.equal(result.blur, 0, view + ': blur');
          measured++;
        }
        await page.evaluate(() => Etalon.app.jdi('prehled'));
        if (width === 402) {
          const menu = page.locator('.view.on [data-medailon]');
          const box = await menu.boundingBox();
          assert.equal(box.width, 44, 'Menu musi mit 44px cil');
          assert.equal(box.height, 44);
          const face = await menu.locator('.face').boundingBox();
          assert(face.width <= 20 && face.height <= 20, 'Znacka menu musi zustat mala');
          assert(Math.abs(face.x + face.width / 2 - box.x - box.width / 2) < 1, 'Znacka neni vystredena');
          await menu.click();
          assert.equal(await page.locator('.view.on').getAttribute('data-view'), 'nabidka');
          await page.evaluate(() => Etalon.app.jdi('prehled'));
        }
        const values = page.locator('.view.on .pr-values').first();
        await values.locator('summary').click();
        assert.equal(await values.locator('dd').count(), 6);
        assert(await values.locator('dl').isVisible());
        await values.locator('summary').click();
        assert(!(await values.locator('dl').isVisible()));
        const balance = page.locator('.view.on .pr-chart-empty [data-go="nastaveni"]');
        await balance.click();
        assert.equal(await page.locator('.view.on').getAttribute('data-view'), 'nastaveni', 'Zadani zustatku musi vest do Settings');
        await page.evaluate(() => Etalon.app.jdi('prehled'));
        const card = page.locator('.view.on .pr-hero');
        assert.match(await card.evaluate(x => getComputedStyle(x).boxShadow), /-5px -5px/, 'Karta nema horni svetlo');
        const capture = page.locator('.view.on .pr-cta');
        await page.keyboard.press('Tab');
        await capture.focus();
        assert.equal(await capture.evaluate(x => getComputedStyle(x).outlineStyle), 'solid');
        assert.equal(await capture.evaluate(x => getComputedStyle(x).transitionDuration), '0s');
        assert.equal(await capture.evaluate(x => getComputedStyle(x).color), 'rgb(255, 255, 255)');
      }
    }
    assert.deepEqual(errors, []);
    console.log('Neumorphism: ' + measured + ' obrazovek a sirky, stary material, hidden, focus a snizeny pohyb prosly.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
