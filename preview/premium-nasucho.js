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
    const etalon = fs.readFileSync(path.join(__dirname, 'etalon.css'), 'utf8');
    const appCss = fs.readFileSync(path.join(__dirname, 'app.css'), 'utf8');
    const neu = fs.readFileSync(path.join(__dirname, 'neu.css'), 'utf8');
    const apple = fs.readFileSync(path.join(__dirname, '../docs/apple-design.md'), 'utf8');
    const home = fs.readFileSync(path.join(__dirname, 'screens/36-prehled.html'), 'utf8');
    assert.match(apple, /VoltAgent\/awesome-design-md\/blob\/main\/design-md\/apple\/DESIGN\.md/,
      'The Apple contract must name the exact public source instead of an implied local file');
    assert.match(etalon, /--t1-ls:\s*-0\.00833em/,
      'Display type must retain the documented tight tracking');
    assert.match(etalon, /--t4:\s*1rem/,
      'Papayai keeps its documented 16px body override instead of silently drifting to the Apple web scale');
    for (const side of ['top', 'right', 'bottom', 'left']) {
      assert.match(appCss, new RegExp('env\\(safe-area-inset-' + side + ', 0px\\)'),
        'The installed PWA must account for the ' + side + ' safe area');
    }
    assert.match(neu, /:active\s*\{[^}]*transform:translateY\(2px\)[^}]*box-shadow:var\(--neu-in\)/s,
      'The console must keep an immediate physical press response');
    assert.match(css, /@supports not .*backdrop-filter/s, 'A solid fallback must exist without backdrop-filter');
    assert(!/:hover/.test(css) || /@media \(hover: hover\).*pointer: fine/s.test(css),
      'Any premium hover effect must be limited to precise pointers');
    assert.match(css, /@media \(pointer: coarse\)/, 'Touch must have its own feedback path');
    assert.match(css, /@media \(forced-colors: active\)/, 'Forced colors must retain visible controls');
    assert.match(css, /@media \(prefers-reduced-motion: reduce\)/, 'Reduced motion must retain immediate state feedback');
    assert.match(css, /html\.ui-premium body\.skin-noc\s*\{[^}]*color-scheme:\s*dark/s,
      'Night controls need a fallback that does not depend on :has()');
    assert(!/(?:duration|delay)[^;:]*:\s*(?:[5-9]\d\d|[1-9]\d{3,})ms/.test(css), 'No premium interaction may exceed 420ms');
    assert(!/setInterval\s*\(/.test(js), 'Premium motion must not wake the CPU on a permanent timer');
    assert(!/revealSelector|pointerTarget|fx-pressed|fx-activated/.test(js),
      'Premium polish must not duplicate the existing reveal, press, or swipe state machine');
    assert.doesNotMatch(css, /scrollbar-gutter\s*:/,
      'Premium finish must not change structural desktop width');
    assert(!/transition\s*:[^;]*box-shadow/.test(home),
      'Surface shadow levels must switch immediately, never interpolate');
    assert.doesNotMatch(home, /\.pr-ikona\s*\{[^}]*border-radius:\s*9px/s,
      'Overview must use the established Surface radius ladder');
    assert.match(home, /@media \(hover: hover\) and \(pointer: fine\)[\s\S]*\.pr-logo:hover/,
      'Home hover treatments must be limited to a precise pointer');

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
      const target = await control.evaluate(el => el.getBoundingClientRect().toJSON());
      assert(target.width >= 44 && target.height >= 44,
        'The primary mobile control must keep the Apple 44px minimum target');
      const headingTracking = await page.locator('.view.on h1').first().evaluate(el =>
        parseFloat(getComputedStyle(el).letterSpacing));
      assert(headingTracking < 0, 'The main heading must retain tight display tracking');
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
      assert(Math.abs(waved.box.width - before.box.width) < .01 && Math.abs(waved.box.height - before.box.height) < .01,
        'Premium wave must not change the mobile hit target');
      assert.equal(await control.locator('.fx-wave').count(), 1, 'A bounded local touch wave must confirm activation');
      await page.waitForTimeout(350);
      assert.equal(await control.locator('.fx-wave').count(), 0, 'Touch wave must clean itself up');
      assert.equal(await control.evaluate(el => el.classList.contains('fx-wave-host')), false, 'Wave host must not keep clipping controls');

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
          activeBackground: a.backgroundImage,
          inactiveBackground: i.backgroundImage
        };
      });
      assert.notEqual(navState.activeColor, navState.inactiveColor,
        'Selected mobile navigation must not rely on a subtle shadow alone');
      assert.notEqual(navState.activeBackground, navState.inactiveBackground,
        'Selected mobile navigation needs a distinct Surface key face');
      await page.close();
    }

    const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await bezSite(desktop);
    await desktop.goto('file://' + path.join(root, 'index.html'));
    await desktop.waitForFunction(() => window.Etalon && Etalon.app && Etalon.premium);
    await desktop.evaluate(() => document.getElementById('zamek')?.click());
    await desktop.evaluate(() => Etalon.app.jdi('klienti'));
    await desktop.waitForTimeout(16);
    const hiddenContent = await desktop.locator('.view.on .fx-reveal').evaluateAll(elements =>
      elements.filter(el => getComputedStyle(el).opacity === '0').length);
    assert.equal(hiddenContent, 0, 'Motion may enhance content but must never be required to see it');
    const desktopChrome = await desktop.locator('.view.on .statusbar').evaluate(el => {
      const style = getComputedStyle(el);
      return {
        display: style.display,
        visibility: style.visibility,
        pointerEvents: style.pointerEvents,
        height: el.getBoundingClientRect().height
      };
    });
    assert.notEqual(desktopChrome.display, 'none', 'Desktop status-bar space must remain stable');
    assert.equal(desktopChrome.visibility, 'hidden', 'Phone status bar must not leak into desktop chrome');
    assert.equal(desktopChrome.pointerEvents, 'none', 'Hidden desktop phone chrome must not intercept input');
    assert(desktopChrome.height > 0, 'Hidden desktop phone chrome must preserve layout geometry');
    await desktop.evaluate(() => Etalon.app.jdi('prehled'));
    await desktop.waitForTimeout(16);
    const desktopNavState = await desktop.locator('.view.on .dock').evaluate(dock => {
      const active = dock.querySelector('.slots .slot.on');
      const inactive = dock.querySelector('.slots .slot:not(.on)');
      const a = getComputedStyle(active);
      const i = getComputedStyle(inactive);
      const probe = document.createElement('i');
      probe.style.cssText = 'position:fixed;visibility:hidden;background:var(--neu-key-top)';
      document.body.appendChild(probe);
      const keyTop = getComputedStyle(probe).backgroundColor;
      probe.style.background = 'var(--neu-key-bottom)';
      const keyBottom = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return {
        activeColor: a.color,
        inactiveColor: i.color,
        activeBackground: a.backgroundImage,
        inactiveBackground: i.backgroundImage,
        keyTop,
        keyBottom
      };
    });
    assert.notEqual(desktopNavState.activeColor, desktopNavState.inactiveColor,
      'Selected desktop navigation needs a distinct foreground token');
    assert.notEqual(desktopNavState.activeBackground, desktopNavState.inactiveBackground,
      'Selected desktop navigation needs the same distinct key face as mobile');
    assert(desktopNavState.activeBackground.includes(desktopNavState.keyTop),
      'Selected desktop navigation must use --neu-key-top');
    assert(desktopNavState.activeBackground.includes(desktopNavState.keyBottom),
      'Selected desktop navigation must use --neu-key-bottom');
    await desktop.close();

    const mobileLarge = await browser.newPage({ viewport: { width: 480, height: 900 } });
    await bezSite(mobileLarge);
    await mobileLarge.goto('file://' + path.join(root, 'index.html'));
    await mobileLarge.waitForFunction(() => window.Etalon && Etalon.app && Etalon.premium);
    await mobileLarge.evaluate(() => document.getElementById('zamek')?.click());
    await mobileLarge.evaluate(() => Etalon.app.jdi('klienti'));
    const mobileStatus = await mobileLarge.locator('.view.on .statusbar').evaluate(el => getComputedStyle(el).display);
    assert.equal(mobileStatus, 'none', 'The PWA must use the real mobile safe area, not simulated OS chrome');
    await mobileLarge.close();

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
    console.log('Premium UI: tiers, fallbacks, touch, keyboard, reduced motion and mobile overflow passed.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
