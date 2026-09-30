'use strict';
// Ziva regrese AP-06/07: clear je tlacitko, ne WebKit-only krizek.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 402, height: 874 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('file://' + path.join(__dirname, 'knihovna.html'));
    const search = page.locator('.q-hledani').first();
    const input = search.locator('input[type="search"]');
    const clear = search.locator('.q-hledani-clear');
    assert.equal(await clear.count(), 1, 'Kazde hledani ma prave jedno pojmenovane clear tlacitko');
    assert.equal(await clear.getAttribute('aria-label'), 'Clear search');
    assert.equal(await clear.isVisible(), false, 'Prazdne hledani nema aktivni clear');
    await input.fill('probe');
    assert.equal(await clear.isVisible(), true);
    const target = await clear.boundingBox();
    assert.ok(target.width >= 44 && target.height >= 44, 'Clear ma skutecny cil 44 x 44');
    // Blur pri vstupu na clear nativne potvrdi napsany dotaz. Merime
    // pouze udalosti samotneho vymazani, ne predchozi opusteni pole.
    await clear.focus();
    await input.evaluate(el => {
      window.clearEvents = { input: 0, change: 0 };
      el.addEventListener('input', () => window.clearEvents.input++);
      el.addEventListener('change', () => window.clearEvents.change++);
    });
    await page.keyboard.press('Enter');
    assert.equal(await input.inputValue(), '');
    assert.equal(await input.evaluate(el => document.activeElement === el), true, 'Clear vraci fokus poli');
    assert.deepEqual(await page.evaluate(() => window.clearEvents), { input: 1, change: 1 });
    assert.equal(await clear.isVisible(), false);
    await page.evaluate(() => {
      Etalon.soucastky.navesit(document);
      Etalon.soucastky.navesit(document);
    });
    assert.equal(await clear.count(), 1, 'Opakovane naveseni neprida druhy clear');
    await input.fill('readonly');
    await input.evaluate(el => { el.readOnly = true; });
    await clear.click();
    assert.equal(await input.inputValue(), 'readonly', 'Readonly pole clear neprepisuje');
    await input.evaluate(el => { el.readOnly = false; el.disabled = true; });
    await clear.click();
    assert.equal(await input.inputValue(), 'readonly', 'Disabled pole clear neprepisuje');
    assert.deepEqual(errors, []);
    console.log('PASS search-clear: hidden, input, 44px, keyboard, focus, input/change, idempotence, readonly, disabled');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
