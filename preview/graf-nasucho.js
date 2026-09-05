/* Geometrie a interakce nad číselnými mezemi, ne obchodními daty. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node22/lib/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route(/^https?:/, r => r.abort());
    await page.setContent('<body class="plochy skin-den"><div id="plot" style="width:80vw" data-kresba="rozptyl"></div></body>');
    for (const file of ['etalon.css', 'grafy.css', 'surface.css']) await page.addStyleTag({ path: path.join(__dirname, file) });
    for (const file of ['moduly/05-graf.js', 'kresba.js', 'kresby.js']) await page.addScriptTag({ path: path.join(__dirname, file) });
    await page.evaluate(() => {
      Etalon.kresby.rozptyl(document.querySelector('#plot'), { body: [
        { x: 0, y: -1, popis: 'Value', id: 'value' }, { x: 0, y: 1, popis: 'Value' },
        { x: NaN, y: 0 }, { x: 1, y: Infinity }
      ] });
    });
    for (const width of [900, 402, 1440, 402]) {
      await page.setViewportSize({ width, height: 600 });
      await page.waitForTimeout(250);
      await page.evaluate(() => {
        const el = document.querySelector('#plot');
        el.removeAttribute('data-kresba-hotovo');
        Etalon.kresby.navesit(document.body);
      });
      assert.equal(await page.locator('#plot .cil.bod').count(), 2);
      const geometry = await page.locator('#plot svg').evaluate(svg => {
        const box = svg.getBoundingClientRect();
        return { width: box.width, host: svg.parentElement.clientWidth,
          valid: !/NaN|Infinity/.test(svg.outerHTML) };
      });
      assert.ok(geometry.valid && geometry.width <= geometry.host + 1, JSON.stringify(geometry));
    }
    await page.locator('#plot svg').focus();
    await page.keyboard.press('ArrowRight');
    assert.match(await page.locator('.graf-hlas').textContent(), /1 \/ 2/);
    await page.evaluate(() => document.querySelector('#plot').addEventListener('click', e => {
      if (e.target.closest('[data-id="value"]')) window.openedValue = true;
    }));
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => window.openedValue), true);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.graf-hlas').textContent(), '');
    assert.deepEqual(errors, []);
    console.log('Charts: resize, retained data, signed and equal-X points, invalid data, keyboard and dismissal passed.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
