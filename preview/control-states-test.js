/* Shared control states, tested against the shipped cascade in both skins. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');

(async () => {
  const browser = await chromium.launch();
  try {
    for (const touch of [false, true]) {
    const page = await browser.newPage({ viewport: { width: touch ? 402 : 1440, height: 874 }, hasTouch: touch, isMobile: touch });
    await bezSite(page);
    await page.goto('file://' + path.resolve(__dirname, '../index.html'));
    if (process.argv.includes('--source')) await page.addStyleTag({ path: path.join(__dirname, 'neu.css') });
    await page.evaluate(() => {
      const host = document.createElement('section');
      host.id = 'control-states';
      host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;padding:32px;background:var(--neu-bg);display:flex;align-items:start;gap:24px;flex-wrap:wrap';
      host.innerHTML = '<button class="q-btn plny">Primary</button><button class="q-btn tichy">Secondary</button><button class="q-btn" disabled>Disabled</button>';
      document.body.append(host);
    });
    for (const skin of ['den', 'noc']) {
      await page.mouse.move(0, 0);
      await page.evaluate(async s => {
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        // KUZ SE PISE DVAKRAT: selektor skin-den.skin-den v neu.css a
        // etalon.css bez druhe instance nikdy nesestavil.
        document.body.className = 'app skin-' + s + ' skin-' + s;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }, skin);
      // Skin and focus transitions are paint only. Measure the resting target,
      // never an interpolated frame left by the preceding skin.
      await page.waitForTimeout(260);
      const secondary = page.locator('#control-states .tichy');
      const resting = await secondary.evaluate(el => ({
        shadow: getComputedStyle(el, '::before').boxShadow,
        height: el.getBoundingClientRect().height
      }));
      assert.equal(resting.shadow, 'none', skin + ': secondary action must not have a raised resting face');
      assert.ok(resting.height >= 44, skin + ': preserve the 44px touch target');
      await secondary.hover();
      const hoverPaint = await secondary.evaluate(el => getComputedStyle(el, '::before').backgroundColor);
      assert.equal(await page.evaluate(() => matchMedia('(hover: none)').matches), touch);
      if (touch) assert.equal(hoverPaint, 'rgba(0, 0, 0, 0)', skin + ': no sticky hover face on touch');
      else assert.notEqual(hoverPaint, 'rgba(0, 0, 0, 0)', skin + ': hover feedback remains visible');
      await page.locator('#control-states .plny').focus();
      await page.keyboard.press('Tab');
      assert.ok(await secondary.evaluate(el => document.activeElement === el && getComputedStyle(el).outlineStyle !== 'none'), skin + ': secondary action keeps keyboard focus');
      const disabled = page.locator('#control-states [disabled]');
      const box = await disabled.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      const inert = await disabled.evaluate(el => ({ transform: getComputedStyle(el).transform, cursor: getComputedStyle(el).cursor }));
      await page.mouse.up();
      assert.equal(inert.transform, 'none', skin + ': disabled control must not depress');
      assert.equal(inert.cursor, 'not-allowed', skin + ': disabled control must not advertise a click');
      console.log(skin + (touch ? ' touch' : ' pointer') + ': quiet secondary, correct hover, keyboard focus, 44px target, inert disabled control');
    }
    await page.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
