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
      /* The host carries one control per button FAMILY, not three variants
         of one. .q-btn.plny, .q-btn.tichy, .q-fab and .q-chip.klik are
         four different press rules in the shipped cascade
         (preview/knihovna.css:3794 and :5606), so the press state below is
         asserted per family instead of on .q-btn alone. */
      host.innerHTML = '<button class="q-btn plny">Primary</button><button class="q-btn tichy">Secondary</button><button class="q-btn" disabled>Disabled</button>'
        + '<button class="q-fab siroka" aria-label="Compose">Compose</button>'
        + '<button class="q-chip klik" type="button">Filter</button>';
      document.body.append(host);
    });
    for (const skin of ['den', 'noc']) {
      await page.mouse.move(0, 0);
      await page.evaluate(async s => {
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        document.body.className = 'app skin-' + s;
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
      // Apple, buttons: a press has to be visible where it acts. The shipped
      // cascade paints the press per family (preview/knihovna.css:3794 for
      // .q-btn.plny, .q-btn.tichy and .q-fab, :5606 for .q-chip.klik), so the
      // pointer is really held down on each family and the resting paint is
      // compared with the held one. A family that repaints nothing under the
      // finger has no press feedback at all, which is what this catches.
      for (const rodina of ['.q-btn.plny', '.q-btn.tichy', '.q-fab', '.q-chip.klik']) {
        const prvek = page.locator('#control-states ' + rodina).first();
        await page.mouse.move(0, 0);
        const klid = await prvek.evaluate(el => {
          const s = getComputedStyle(el);
          return [s.transform, s.boxShadow, s.backgroundImage, s.backgroundColor].join('|');
        });
        const ramecek = await prvek.boundingBox();
        await page.mouse.move(ramecek.x + ramecek.width / 2, ramecek.y + ramecek.height / 2);
        await page.mouse.down();
        const stisk = await prvek.evaluate(el => {
          const s = getComputedStyle(el);
          return [s.transform, s.boxShadow, s.backgroundImage, s.backgroundColor].join('|');
        });
        await page.mouse.up();
        assert.notEqual(stisk, klid,
          skin + ': ' + rodina + ' must repaint while it is held down');
      }
      console.log(skin + (touch ? ' touch' : ' pointer') + ': quiet secondary, correct hover, keyboard focus, 44px target, inert disabled control, press state on .q-btn.plny/.q-btn.tichy/.q-fab/.q-chip.klik');
    }
    await page.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
