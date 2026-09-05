/* Skutečný přibalený Motion, bez sítě a bez provozních dat.
   Dokončená animace nesmí držet inline průhlednost ani transformaci. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node22/lib/node_modules/playwright');

(async function () {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.route(/^https?:/, route => route.abort());
    await page.setContent('<main><div id="entry">Entry</div><div id="spring">Spring</div><div id="list"><span>One</span><span>Two</span></div></main>');
    await page.addScriptTag({ path: path.join(__dirname, 'motion/motion.min.js') });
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
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const reduced = await page.evaluate(() => {
      const el = document.querySelector('#entry');
      el.style.opacity = '0';
      el.style.transform = 'translateY(12px)';
      const result = Etalon.motion.vstup(el);
      return { result, opacity: el.style.opacity, transform: el.style.transform };
    });
    assert.deepEqual(reduced, { result: null, opacity: '', transform: '' });
    const fallback = await browser.newPage();
    await fallback.setContent('<div id="entry">Visible without Motion</div>');
    await fallback.addScriptTag({ path: path.join(__dirname, 'motion.js') });
    assert.equal(await fallback.evaluate(() => Etalon.motion.vstup(document.querySelector('#entry'))), null);
    console.log('Motion: completion, spring, stagger, reduced motion and missing-library fallback passed.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
