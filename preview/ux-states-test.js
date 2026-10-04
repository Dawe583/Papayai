/* Shared UX regressions against current sources, without writing a build.
   Network stays blocked; only the two source modules replace their bundled copies.
   node preview/ux-states-test.js --built checks the unchanged built artifact instead. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test, before, after } = require('node:test');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');
const root = path.resolve(process.env.PAPAYAI_OUT || path.join(__dirname, '..'));
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
for (const [file, marker, api] of (process.argv.includes('--built') ? [] : [
  ['povel.js', 'var S_SOUVISLE =', 'window.Etalon.povel = {'],
  ['app.js', 'var SPINAC_MENU =', 'window.Etalon.app = {']
])) {
  const middle = html.indexOf(marker);
  const start = html.lastIndexOf('window.Etalon = window.Etalon || {};', middle);
  const apiStart = html.indexOf(api, middle);
  const end = html.indexOf('})();', apiStart);
  assert(middle >= 0 && start >= 0 && apiStart > middle && end > apiStart, 'Locate bundled ' + file);
  html = html.slice(0, start) + fs.readFileSync(path.join(__dirname, file), 'utf8') + html.slice(end + 5);
}
let browser;
before(async () => { browser = await chromium.launch({ headless: true }); });
after(async () => { if (browser) await browser.close(); });
async function open(t) {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  t.after(() => context.close());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(() => assert.deepEqual(errors, [], 'No browser errors'));
  await bezSite(page);
  await page.route('http://papayai.test/', route => route.fulfill({ contentType: 'text/html', body: html }));
  await page.goto('http://papayai.test/');
  await page.waitForFunction(() => window.Etalon?.app && !document.querySelector('.start:not(.pryc)'));
  await page.evaluate(() => document.getElementById('zamek')?.click());
  return page;
}

test('IME confirmation and candidate navigation do not execute palette commands', async t => {
  const page = await open(t);
  await page.evaluate(() => Etalon.povel.otevri());
  const input = page.getByRole('combobox', { name: 'Command' });
  assert(await page.evaluate(() => Etalon.povel.jeVenku()), 'Palette is open');
  const selected = await input.getAttribute('aria-activedescendant');
  for (const key of ['ArrowDown', 'End', 'Enter']) {
    const untouched = await input.evaluate((el, key) => el.dispatchEvent(new KeyboardEvent('keydown', {
      key, isComposing: true, bubbles: true, cancelable: true
    })), key);
    assert.equal(untouched, true, key + ' belongs to the IME');
    assert(await page.evaluate(() => Etalon.povel.jeVenku()));
    assert.equal(await input.getAttribute('aria-activedescendant'), selected);
  }
  await input.evaluate(el => el.dispatchEvent(new KeyboardEvent('keydown', {
    key: 'Enter', keyCode: 229, bubbles: true, cancelable: true
  })));
  assert(await page.evaluate(() => Etalon.povel.jeVenku()), 'Legacy IME confirmation keeps the palette open');
  await input.press('ArrowDown');
  assert.notEqual(await input.getAttribute('aria-activedescendant'), selected, 'Normal navigation still works');
  await input.fill('New job');
  await input.press('Enter');
  assert.equal(await page.evaluate(() => Etalon.povel.jeVenku()), false);
  assert.equal(await page.evaluate(() => Etalon.app.aktualni), 'nova');
});

test('Empty palette results have a persistent accessible status outside the listbox', async t => {
  const page = await open(t);
  await page.evaluate(() => Etalon.povel.otevri());
  const input = page.getByRole('combobox', { name: 'Command' });
  const status = page.locator('.povel [role="status"]');
  assert.equal(await status.count(), 1, 'Live region exists before a result update');
  await status.evaluate(el => { window.paletteStatus = el; });
  await input.fill('zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz');
  assert.equal(await page.locator('.povel [role="option"]').count(), 0);
  assert.equal(await input.getAttribute('aria-activedescendant'), null);
  assert.equal(await status.textContent(), 'No matches');
  assert.equal(await status.evaluate(el => !!el.closest('[role="listbox"]')), false);
  assert.match(await status.ariaSnapshot(), /No matches/);
  await input.fill('New job');
  assert(await page.locator('.povel [role="option"]').count() > 0);
  assert.equal(await status.textContent(), '', 'Stale empty-state announcement is cleared');
  assert(await status.evaluate(el => el === window.paletteStatus), 'Live region is not recreated');
});

test('Shared dialog keeps its field name after typing and saves the entered value', async t => {
  const page = await open(t);
  await page.evaluate(() => Etalon.app.dialog('Next step', 'Write a note', value => { window.savedNote = value; }));
  const field = page.getByRole('textbox', { name: 'Next step', exact: true });
  assert.equal(await field.count(), 1, 'Dialog field is named by its visible title');
  await field.fill('Next step');
  assert.equal(await field.count(), 1, 'Field name survives a nonempty value');
  await page.locator('.sheet [data-ok]').click();
  assert.equal(await page.evaluate(() => window.savedNote), 'Next step');
});

/* Apple, alerts: "If there’s a destructive action, include a Cancel button
   to give people a clear, safe way to avoid the action." and "Always use the
   title “Cancel” for a button that cancels an alert’s action."

   Both sentences are measurable, so they are measured on the dialog that
   actually destroys something, the Erase confirmation on Data. The footer
   row is what the rule is about: a confirmation is a promise, and a promise
   with four ways out is not read. The acknowledgement checkbox in the body
   is not a button of the footer and is not counted as one; it is the
   consent, not an exit. */
test('Destructive confirmation keeps one cancel and at most two footer actions', async t => {
  const page = await open(t);
  await page.evaluate(() => Etalon.app.jdi('data'));
  await page.locator('.view.on [data-akce="vycisti"]').click();
  await page.waitForSelector('.view.on [data-p="potvrzeni"]:not([hidden]) .q-dialog');
  const dialog = await page.evaluate(() => {
    const okno = document.querySelector('.view.on [data-p="potvrzeni"] .q-dialog');
    const pata = okno.querySelector('.q-dialog-pata');
    return {
      role: okno.getAttribute('role'),
      modal: okno.getAttribute('aria-modal'),
      popisky: pata ? [...pata.querySelectorAll('button')].map(b => b.textContent.trim()) : [],
      vsech: okno.querySelectorAll('button').length
    };
  });
  assert.equal(dialog.role, 'dialog', 'Confirmation announces itself as a dialog');
  assert.equal(dialog.modal, 'true', 'Confirmation is modal');
  assert.ok(dialog.popisky.length >= 2 && dialog.popisky.length <= 2,
    'Destructive confirmation offers exactly two footer actions: ' + JSON.stringify(dialog));
  assert.equal(dialog.popisky.filter(t => t === 'Cancel').length, 1,
    'Exactly one footer action is titled Cancel: ' + JSON.stringify(dialog));
});

/* Apple, sheets: the grabber is the affordance, so the sheet has to answer
   the gesture it advertises. A sheet that can only be dismissed by hunting
   for a button does not drag. Real TouchEvents are dispatched on the sheet
   content, the same passive document listeners the app registers, and the
   sheet has to be gone afterwards, not merely moved. */
test('Sheet is draggable and a downward drag dismisses it', async t => {
  const page = await open(t);
  // The grabber is the phone affordance; preview/app.css:2305 hides it on
  // the desk layout, so the sheet is measured at the width that shows it.
  await page.setViewportSize({ width: 402, height: 874 });
  await page.evaluate(() => Etalon.app.dialog('Next step', 'Write a note', () => {}));
  await page.waitForSelector('#plocha.on .uchyt');
  const uchyt = await page.evaluate(() => {
    const u = document.querySelector('#plocha.on .uchyt');
    const r = u.getBoundingClientRect();
    return { viditelny: r.width > 0 && r.height > 0, vyska: Math.round(r.height * 10) / 10 };
  });
  assert.ok(uchyt.viditelny, 'Sheet advertises the drag with a visible grabber: ' + JSON.stringify(uchyt));
  await page.evaluate(() => {
    const plachta = document.getElementById('plocha');
    const cil = plachta.querySelector('.stage') || plachta;
    const r = plachta.getBoundingClientRect();
    const y0 = r.top + 12;
    const udalost = (typ, y) => {
      const t = new Touch({ identifier: 1, target: cil, clientX: r.left + 20, clientY: y });
      return new TouchEvent(typ, {
        touches: typ === 'touchend' ? [] : [t],
        targetTouches: typ === 'touchend' ? [] : [t],
        changedTouches: [t], bubbles: true, cancelable: true
      });
    };
    cil.dispatchEvent(udalost('touchstart', y0));
    cil.dispatchEvent(udalost('touchmove', y0 + 60));
    cil.dispatchEvent(udalost('touchmove', y0 + 140));
    cil.dispatchEvent(udalost('touchend', y0 + 140));
  });
  await page.waitForFunction(() => !document.getElementById('plocha').classList.contains('on'),
    null, { timeout: 5000 });
  const poTahu = await page.evaluate(() => {
    const plachta = document.getElementById('plocha');
    return {
      on: plachta.classList.contains('on'),
      inert: plachta.inert === true,
      zavitrany: [...document.querySelectorAll('.view')].some(v => v.inert === true)
    };
  });
  assert.equal(poTahu.on, false, 'A dragged sheet is dismissed, not left half open');
  assert.equal(poTahu.zavitrany, false, 'A dismissed sheet hands the view back to the keyboard');
});
