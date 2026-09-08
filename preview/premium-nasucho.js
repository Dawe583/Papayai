/* Global premium UI contract. Every device keeps tactile feedback; capability
   tiers only lower visual cost and never make behavior depend on animation. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const playwright = process.env.PLAYWRIGHT_PATH || '/opt/node22/lib/node_modules/playwright';
const { chromium } = require(playwright);
const { bezSite } = require('./sit');
const root = path.resolve(process.env.PAPAYAI_OUT || path.join(__dirname, '..'));

(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  });
  const errors = [];
  try {
    const css = fs.readFileSync(path.join(__dirname, 'premium.css'), 'utf8');
    const js = fs.readFileSync(path.join(__dirname, 'premium.js'), 'utf8');
    assert.match(css, /@supports not .*backdrop-filter/s, 'A solid fallback must exist without backdrop-filter');
    assert.match(css, /@media \(hover: hover\).*pointer: fine/s, 'Hover effects must be limited to precise pointers');
    assert.match(css, /@media \(pointer: coarse\)/, 'Touch must have its own feedback path');
    assert.match(css, /@media \(forced-colors: active\)/, 'Forced colors must retain visible controls');
    assert.match(css, /@media \(prefers-reduced-motion: reduce\)/, 'Reduced motion must retain immediate state feedback');
    assert(!/(?:duration|delay)[^;:]*:\s*(?:[5-9]\d\d|[1-9]\d{3,})ms/.test(css), 'No premium interaction may exceed 420ms');
    assert(!/setInterval\s*\(/.test(js), 'Premium motion must not wake the CPU on a permanent timer');

    for (const reducedMotion of ['no-preference', 'reduce']) {
      const page = await browser.newPage({ viewport: { width: 402, height: 874 }, reducedMotion });
      await bezSite(page);
      page.on('pageerror', error => errors.push(error.message));
      const key = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8').match(/var KLIC = '([^']+)'/)[1];
      await page.addInitScript(key => {
        localStorage.setItem(key + '-zarizeni', JSON.stringify({ skin: 'skin-den', plochy: true, uvidel: true }));
      }, key);
      await page.goto('file://' + path.join(root, 'index.html'));
      await page.waitForFunction(() => window.Etalon && Etalon.app && Etalon.premium);
      await page.evaluate(() => document.getElementById('zamek')?.click());
      await page.evaluate(() => Etalon.app.jdi('prehled'));
      await page.waitForTimeout(450);

      const contract = await page.evaluate(() => {
        const P = Etalon.premium;
        return {
          root: document.documentElement.classList.contains('ui-premium'),
          tier: document.documentElement.dataset.fx,
          safe: P.trida({ motion: false, hover: false, cores: 1, memory: 1, saveData: true }),
          lite: P.trida({ motion: true, hover: false, cores: 4, memory: 4, saveData: false }),
          full: P.trida({ motion: true, hover: true, cores: 8, memory: 8, saveData: false })
        };
      });
      assert.equal(contract.root, true);
      assert.match(contract.tier, /^(full|lite|safe)$/);
      assert.deepEqual([contract.safe, contract.lite, contract.full], ['safe', 'lite', 'full']);

      const control = page.locator('.view.on button:not([hidden]), .view.on [role="button"]:not([hidden])').first();
      await control.focus();
      assert.equal(await control.evaluate(el => getComputedStyle(el).outlineStyle), 'solid');
      const before = await control.evaluate(el => getComputedStyle(el).transform);
      await control.dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 7, isPrimary: true });
      // The visible pressed state is sampled after one rendered frame. Reading
      // it in the same task sees the start of a valid CSS transition.
      await page.waitForTimeout(reducedMotion === 'reduce' ? 16 : 90);
      const pressed = await control.evaluate(el => ({ active: el.classList.contains('fx-pressed'), transform: getComputedStyle(el).transform }));
      assert.equal(pressed.active, true, 'Touch must receive immediate tactile state');
      assert.notEqual(pressed.transform, before, 'Tactile state must remain visible even with reduced motion');
      assert.equal(await control.locator('.fx-wave').count(), 1, 'A bounded local touch wave must confirm activation');
      await control.dispatchEvent('pointerup', { pointerType: 'touch', pointerId: 7, isPrimary: true });
      assert.equal(await control.evaluate(el => el.classList.contains('fx-pressed')), false);

      const surface = await page.locator('.view.on .screen').evaluate(el => {
        const s = getComputedStyle(el);
        return { background: s.backgroundColor, family: s.fontFamily };
      });
      assert.match(surface.family, /Space Grotesk|SF Pro|system-ui/i);
      assert.notEqual(surface.background, 'rgba(0, 0, 0, 0)');
      const overflow = await page.evaluate(() => document.querySelector('.view.on .stage').scrollWidth - document.querySelector('.view.on .stage').clientWidth);
      assert(overflow <= 1, 'Premium layer must not add horizontal overflow');
      await page.close();
    }

    const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await bezSite(desktop);
    await desktop.goto('file://' + path.join(root, 'index.html'));
    await desktop.waitForFunction(() => window.Etalon && Etalon.app && Etalon.premium);
    await desktop.evaluate(() => document.getElementById('zamek')?.click());
    await desktop.evaluate(() => Etalon.app.jdi('klienti'));
    await desktop.waitForTimeout(450);
    const statusDisplay = await desktop.locator('.view.on .statusbar').evaluate(el => getComputedStyle(el).display);
    assert.equal(statusDisplay, 'none', 'Phone status bar must not leak into desktop chrome');
    await desktop.close();

    assert.deepEqual(errors, []);
    console.log('Premium UI: tiers, fallbacks, touch, keyboard, reduced motion and mobile overflow passed.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
