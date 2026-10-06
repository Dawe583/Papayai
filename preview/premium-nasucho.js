/* Global premium UI contract. Every device keeps tactile feedback; capability
   tiers only lower visual cost and never make behavior depend on animation. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');
const root = path.resolve(process.env.PAPAYAI_OUT || path.join(__dirname, '..'));

(async () => {
  // CHROME_PATH only when set: sibling brany (leady-nasucho.js:9-10) let Playwright
  // resolve its own Chromium, a hardcoded /Applications path measured 0 s here.
  const browser = await chromium.launch({ headless: true,
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
  const errors = [];
  try {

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


      const control = page.locator('.view.on button:not([hidden]), .view.on [role="button"]:not([hidden])').first();
      await control.focus();
      assert.equal(await control.evaluate(el => getComputedStyle(el).outlineStyle), 'solid');
      const target = await control.evaluate(el => el.getBoundingClientRect().toJSON());
      assert(target.width >= 44 && target.height >= 44,
        'The primary mobile control must keep the Apple 44px minimum target');
      const headingTracking = await page.locator('.view.on h1').first().evaluate(el => {
        const style = getComputedStyle(el);
        const expected = parseFloat(getComputedStyle(document.body).getPropertyValue('--t2-ls')) * parseFloat(style.fontSize);
        return { actual: parseFloat(style.letterSpacing), expected };
      });
      assert(Math.abs(headingTracking.actual - headingTracking.expected) < 0.01,
        'The main heading must follow the current T2 tracking token');
      const before = await control.evaluate(el => ({
        transform: getComputedStyle(el).transform,
        box: el.getBoundingClientRect().toJSON()
      }));
      await control.evaluate(el => Etalon.premium.wave(el, null));
      const waved = await control.evaluate(el => ({
        transform: getComputedStyle(el).transform,
        box: el.getBoundingClientRect().toJSON()
      }));
      assert.equal(waved.transform, before.transform, 'Premium wave must preserve structural transforms');
      for (const axis of ['x', 'y', 'width', 'height']) {
        assert(Math.abs(waved.box[axis] - before.box[axis]) < .01,
          'Press feedback must preserve the hit target ' + axis);
      }
      await page.waitForTimeout(350);

      const surface = await page.locator('.view.on .screen').evaluate(el => {
        const s = getComputedStyle(el);
        return { background: s.backgroundColor, family: s.fontFamily };
      });
      assert.match(surface.family, /Space Grotesk|SF Pro|system-ui/i);
      assert.notEqual(surface.background, 'rgba(0, 0, 0, 0)');
      const overflow = await page.evaluate(() => document.querySelector('.view.on .stage').scrollWidth - document.querySelector('.view.on .stage').clientWidth);
      assert(overflow <= 1, 'Premium layer must not add horizontal overflow');
      await page.evaluate(() => Etalon.app.jdi('zakazky'));
      await page.waitForTimeout(16);
      const navState = await page.locator('.view.on .dock').evaluate(dock => {
        const active = dock.querySelector('.slot.on');
        const inactive = dock.querySelector('.slot:not(.on)');
        const a = getComputedStyle(active);
        const i = getComputedStyle(inactive);
        return {
          activeColor: a.color,
          inactiveColor: i.color,
          activeBackground: a.backgroundColor,
          inactiveBackground: i.backgroundColor
        };
      });
      assert.notEqual(navState.activeColor, navState.inactiveColor,
        'Selected mobile navigation must not rely on a subtle shadow alone');
      assert.notEqual(navState.activeBackground, navState.inactiveBackground,
        'Selected mobile navigation needs a distinct face');
      await page.close();
    }

    const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await bezSite(desktop);
    await desktop.goto('file://' + path.join(root, 'index.html'));
    await desktop.waitForFunction(() => window.Etalon && Etalon.app && Etalon.premium);
    await desktop.evaluate(() => document.getElementById('zamek')?.click());
    await desktop.evaluate(() => Etalon.app.jdi('klienti'));
    await desktop.waitForTimeout(16);
    const desktopStage = await desktop.locator('.view.on .stage.crm-shell').boundingBox();
    assert(desktopStage && desktopStage.x >= 0 &&
      desktopStage.x + desktopStage.width <= 1441,
      'CRM workspace must remain within the desktop viewport');
    await desktop.evaluate(() => Etalon.app.jdi('prehled'));
    await desktop.waitForTimeout(16);
    const desktopNavState = await desktop.locator('.view.on .dock').evaluate(dock => {
      const active = dock.querySelector('.slots .slot.on');
      const inactive = dock.querySelector('.slots .slot:not(.on)');
      const a = getComputedStyle(active);
      const i = getComputedStyle(inactive);
      return {
        activeColor: a.color,
        inactiveColor: i.color,
        activeBackground: a.backgroundColor,
        inactiveBackground: i.backgroundColor
      };
    });
    assert.notEqual(desktopNavState.activeColor, desktopNavState.inactiveColor,
      'Selected desktop navigation needs a distinct foreground token');
    assert.notEqual(desktopNavState.activeBackground, desktopNavState.inactiveBackground,
      'Selected desktop navigation needs a distinct face');
    await desktop.close();

    const tablet = await browser.newPage({ viewport: { width: 820, height: 1180 } });
    await bezSite(tablet);
    await tablet.goto('file://' + path.join(root, 'index.html'));
    await tablet.waitForFunction(() => window.Etalon && Etalon.app && Etalon.premium);
    await tablet.evaluate(() => document.getElementById('zamek')?.click());
    await tablet.evaluate(() => Etalon.app.jdi('nastaveni'));
    const dateTargets = await tablet.locator('.view.on .datum :is(.rucne, .klic)').evaluateAll(elements =>
      elements.map(el => ({ width: el.getBoundingClientRect().width, height: el.getBoundingClientRect().height })));
    assert(dateTargets.length >= 2, 'Settings must expose both manual date entry and calendar trigger');
    assert(dateTargets.every(box => box.width >= 48 && box.height >= 48),
      'Phone and tablet date controls must keep a 48px target');
    await tablet.close();

    assert.deepEqual(errors, []);
    console.log('Premium UI: touch geometry, keyboard focus, selection and mobile overflow passed.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
