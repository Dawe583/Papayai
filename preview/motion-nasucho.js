/* Skutečný přibalený Motion, bez sítě a bez provozních dat.
   Dokončená animace nesmí držet inline průhlednost ani transformaci. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

(async function () {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.route(/^https?:/, route => route.abort());
    await page.setContent('<main><button id="control" class="q-btn plny">Control</button><div id="pulse" data-motion="zvyraznit">Pulse</div><div id="entry">Entry</div><div id="spring">Spring</div><div id="list"><span>One</span><span>Two</span></div></main>');
    await page.evaluate(() => {
      // KUZ SE PISE DVAKRAT: selektor skin-den.skin-den v neu.css a
      // etalon.css bez druhe instance nikdy nesestavil.
      document.body.className = 'app plochy skin-den skin-den';
      document.documentElement.classList.add('ui-premium');
    });
    await page.addStyleTag({ path: path.join(__dirname, 'etalon.css') });
    await page.addStyleTag({ path: path.join(__dirname, 'pohyb.css') });
    await page.addStyleTag({ path: path.join(__dirname, 'neu.css') });
    await page.addStyleTag({ path: path.join(__dirname, 'povel.css') });
    await page.addStyleTag({ path: path.join(__dirname, 'premium.css') });
    await page.addScriptTag({ path: path.join(__dirname, 'motion/motion.min.js') });
    await page.addScriptTag({ path: path.join(__dirname, 'pohyb.js') });
    await page.addScriptTag({ path: path.join(__dirname, 'motion.js') });
    await page.evaluate(async () => {
      const m = Etalon.motion;
      await m.vstup(document.querySelector('#entry'));
      m.rada(document.querySelector('#list'));
      m.pruzina(document.querySelector('#spring'));
    });
    await page.waitForTimeout(1200);
    const styles = await page.locator('#entry, #spring, #list > *').evaluateAll(els =>
      els.map(el => ({ text: el.textContent, opacity: el.style.opacity, transform: el.style.transform })));
    assert.ok(styles.every(el => !el.opacity && !el.transform), JSON.stringify(styles));
    assert.equal(await page.locator('#entry').evaluate(el => getComputedStyle(el).opacity), '1');
    await page.locator('#pulse').dispatchEvent('mouseover');
    await page.waitForTimeout(320);
    assert.equal(await page.locator('#pulse').evaluate(el => el.style.transform), '',
      'A completed declarative hover must remove its inline transform');

    const control = page.locator('#control');
    const state = () => control.evaluate(el => {
      const c = getComputedStyle(el);
      const matrix = c.transform === 'none' ? null : new DOMMatrix(c.transform);
      const scale = !c.scale || c.scale === 'none'
        ? (matrix ? Math.hypot(matrix.a, matrix.b) : 1)
        : Number(c.scale.split(' ')[0]);
      const translate = !c.translate || c.translate === 'none'
        ? [0, 0]
        : c.translate.split(' ').slice(0, 2).map(parseFloat);
      const travel = [translate[0] + (matrix ? matrix.e : 0), translate[1] + (matrix ? matrix.f : 0)];
      return {
        scale, translate, travel, pressed: el.classList.contains('stisk'),
        width: el.offsetWidth, height: el.offsetHeight,
        inline: { scale: el.style.scale, transform: el.style.transform, translate: el.style.translate }
      };
    });
    const rest = await state();
    const box = await control.boundingBox();
    await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2);
    await page.waitForTimeout(180);
    const hover = await state();
    assert.equal(hover.scale, 1, 'Motion must not add scale to native controls');
    assert(hover.translate[1] < 0, 'Fine-pointer hover uses the existing native lift');
    assert.deepEqual([hover.width, hover.height], [rest.width, rest.height], 'Hover must not shift layout');

    await page.mouse.down();
    await page.waitForTimeout(100);
    let pressed = await state();
    assert.equal(pressed.scale, 1, 'A physical key travels and never shrinks');
    assert.equal(pressed.pressed, true, 'Pointer down enters the shared native press state');
    assert(pressed.travel[1] > 0, 'Press travels into the material: ' + JSON.stringify(pressed));
    assert.deepEqual([pressed.width, pressed.height], [rest.width, rest.height], 'Press must not shift layout');
    await page.mouse.move(box.x + box.width + 2, box.y + box.height / 2);
    pressed = await state();
    assert.equal(pressed.pressed, true, 'A short drag-out keeps press ahead of hover leave');
    await page.mouse.up();
    await page.waitForTimeout(110);
    let released = await state();
    assert.equal(released.pressed, false, 'Drag-out release clears press');
    assert.deepEqual(released.inline, { scale: '', transform: '', translate: '' },
      'Release leaves no inline transform state');

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width + 20, box.y + box.height / 2);
    assert.equal((await state()).pressed, true,
      'Mouse drag-out keeps press until release even beyond the touch scroll threshold');
    await page.mouse.up();
    await page.waitForTimeout(110);
    assert.equal((await state()).pressed, false, 'Long mouse drag-out release clears press');

    await control.dispatchEvent('pointerdown', {
      pointerType: 'touch', pointerId: 2, button: 0,
      clientX: box.x + box.width / 2, clientY: box.y + box.height / 2
    });
    await control.dispatchEvent('pointermove', {
      pointerType: 'touch', pointerId: 2,
      clientX: box.x + box.width + 20, clientY: box.y + box.height / 2
    });
    assert.equal((await state()).pressed, false,
      'Touch movement beyond the scroll threshold cancels press');

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await control.dispatchEvent('pointercancel', { pointerType: 'mouse', pointerId: 1 });
    await page.mouse.up();
    released = await state();
    assert.equal(released.pressed, false, 'Pointer cancellation clears press immediately');
    assert.deepEqual(released.inline, { scale: '', transform: '', translate: '' },
      'Cancellation leaves no inline transform state');

    await control.focus();
    await page.keyboard.down('Enter');
    assert.equal((await state()).pressed, true, 'Keyboard press enters the same native state');
    await page.keyboard.up('Enter');
    await page.waitForTimeout(110);
    assert.equal((await state()).pressed, false, 'Keyboard release clears press');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.keyboard.down(' ');
    assert.equal((await state()).pressed, true, 'Reduced motion preserves immediate tactile state');
    await page.keyboard.up(' ');
    await page.waitForTimeout(110);
    released = await state();
    assert.equal(released.pressed, false, 'Reduced-motion keyboard release clears press');
    assert.deepEqual(released.inline, { scale: '', transform: '', translate: '' },
      'Reduced motion leaves no inline transform state');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    const reduced = await page.evaluate(() => {
      const el = document.querySelector('#entry');
      el.style.opacity = '0';
      el.style.transform = 'translateY(12px)';
      const result = Etalon.motion.vstup(el);
      return { result, opacity: el.style.opacity, transform: el.style.transform };
    });
    assert.deepEqual(reduced, { result: null, opacity: '', transform: '' });

    const command = await browser.newPage();
    await command.setContent('<div class="povel on"><div class="povel-deska"><div class="povel-hlava"><input class="povel-vstup" value="Command" aria-activedescendant="result"></div><div class="povel-seznam"><div id="result" class="povel-polozka" role="option" aria-selected="true">Result</div></div></div></div>');
    await command.addStyleTag({ path: path.join(__dirname, 'etalon.css') });
    await command.addStyleTag({ path: path.join(__dirname, 'neu.css') });
    await command.addStyleTag({ path: path.join(__dirname, 'povel.css') });
    const commandStates = [];
    for (const skin of ['skin-den', 'skin-noc']) {
      await command.evaluate(skin => { document.body.className = 'plochy ' + skin + ' ' + skin; }, skin);
      await command.locator('.povel-vstup').focus();
      await command.locator('.povel-vstup').evaluate(el => el.select());
      commandStates.push(await command.evaluate(() => {
        const input = document.querySelector('.povel-vstup');
        const item = document.querySelector('.povel-polozka');
        const board = document.querySelector('.povel-deska');
        const pixel = value => {
          const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
          const context = canvas.getContext('2d'); context.clearRect(0, 0, 1, 1);
          context.fillStyle = value; context.fillRect(0, 0, 1, 1);
          return [...context.getImageData(0, 0, 1, 1).data];
        };
        const selected = getComputedStyle(item);
        const selection = getComputedStyle(input, '::selection');
        return {
          skin: document.body.classList.contains('skin-den') ? 'day' : 'night',
          focused: document.activeElement === input,
          activeDescendant: input.getAttribute('aria-activedescendant'),
          selectedPixel: pixel(selected.backgroundColor),
          selectionPixel: pixel(selection.backgroundColor),
          selectionInk: pixel(selection.color),
          itemRadius: parseFloat(selected.borderRadius),
          boardRadius: parseFloat(getComputedStyle(board).borderRadius)
        };
      }));
    }
    const day = commandStates[0];
    assert(day.selectedPixel[3] < 128 || day.selectedPixel.slice(0, 3).some(channel => channel > 48),
      'Light Command selected result must not be an opaque black block: ' + JSON.stringify(day));
    assert(day.selectionPixel.slice(0, 3).some(channel => channel > 48),
      'Light Command text selection must use a light face: ' + JSON.stringify(day));
    assert(day.selectionInk.slice(0, 3).every(channel => channel < 128),
      'Light Command text selection must retain dark ink: ' + JSON.stringify(day));
    assert(commandStates.every(value => value.focused && value.activeDescendant === 'result'),
      'Command input focus must retain the selected active descendant in both skins');
    assert(commandStates.every(value => value.itemRadius >= 8 && value.itemRadius <= value.boardRadius),
      'Command selected/focus shape must remain rounded and concentric: ' + JSON.stringify(commandStates));
    await command.close();

    const fallback = await browser.newPage();
    await fallback.setContent('<div id="entry">Visible without Motion</div>');
    await fallback.addScriptTag({ path: path.join(__dirname, 'motion.js') });
    assert.equal(await fallback.evaluate(() => Etalon.motion.vstup(document.querySelector('#entry'))), null);
    console.log('Motion: completion, spring, stagger, reduced motion and missing-library fallback passed.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
