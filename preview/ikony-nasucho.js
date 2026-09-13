/* Lucide-derived SVG controls replace typographic ASCII glyphs without a runtime package. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node22/lib/node_modules/playwright');

(async function () {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent(`
      <button data-cislo-menis aria-label="One less">-</button>
      <button data-cislo-vic aria-label="One more">+</button>
      <button data-krok="-1" aria-label="Fewer people">-</button>
      <button data-krok="1" aria-label="More people">+</button>
      <button class="q-btn holy" aria-label="Close">&times;</button>
      <button class="q-btn holy" aria-label="Zavřít">&times;</button>
      <button class="q-btn holy" aria-label="Delete expense">&times;</button>
      <label class="q-psaci-pole-sponka" aria-label="Attach"><span aria-hidden="true">+</span></label>
      <div class="q-alert uspech"><span class="znak" aria-hidden="true">+</span><span>Done</span></div>
    `);
    await page.addScriptTag({ path: path.join(__dirname, 'ikony.js') });
    await page.waitForFunction(() => document.querySelectorAll('svg.ui-ikona').length >= 8);
    const state = await page.evaluate(() => ({
      minus: document.querySelector('[data-cislo-menis] svg')?.dataset.ikona,
      plus: document.querySelector('[data-cislo-vic] svg')?.dataset.ikona,
      stepMinus: document.querySelector('[data-krok="-1"] svg')?.dataset.ikona,
      stepPlus: document.querySelector('[data-krok="1"] svg')?.dataset.ikona,
      close: document.querySelector('[aria-label="Close"] svg')?.dataset.ikona,
      closeCzech: document.querySelector('[aria-label="Zavřít"] svg')?.dataset.ikona,
      trash: document.querySelector('[aria-label="Delete expense"] svg')?.dataset.ikona,
      attach: document.querySelector('[aria-label="Attach"] svg')?.dataset.ikona,
      statusIsText: document.querySelector('.q-alert.uspech .znak').textContent.trim(),
      statusHasSvg: !!document.querySelector('.q-alert.uspech .znak svg'),
      rawControl: [...document.querySelectorAll('button,[aria-label="Attach"] > span')]
        .some(el => /^[+\-×]$/.test(el.textContent.trim()))
    }));
    assert.deepEqual(state, {
      minus: 'minus', plus: 'plus', stepMinus: 'minus', stepPlus: 'plus', close: 'x',
      closeCzech: 'x', trash: 'trash-2', attach: 'paperclip', statusIsText: '+',
      statusHasSvg: false, rawControl: false
    });
    await page.evaluate(() => {
      const close = document.createElement('button');
      close.className = 'q-hlas-zavri'; close.setAttribute('aria-label', 'Dismiss');
      close.textContent = '×'; document.body.appendChild(close);
    });
    await page.waitForFunction(() => document.querySelector('.q-hlas-zavri svg[data-ikona="x"]'));

    const perf = await page.evaluate(async () => {
      const originalContains = Node.prototype.contains;
      const originalQuery = Element.prototype.querySelectorAll;
      let contains = 0, queries = 0, broad = 0;
      Node.prototype.contains = function () { contains++; return originalContains.apply(this, arguments); };
      Element.prototype.querySelectorAll = function () {
        queries++;
        if (this === document.documentElement || this === document.body) broad++;
        return originalQuery.apply(this, arguments);
      };
      const host = document.createElement('div');
      document.body.appendChild(host);
      for (let i = 0; i < 240; i++) {
        const button = document.createElement('button');
        button.className = 'q-hlas-zavri';
        button.setAttribute('aria-label', 'Dismiss');
        button.textContent = 'x';
        host.appendChild(button);
      }
      await new Promise(resolve => setTimeout(resolve, 0));
      const icons = host.querySelectorAll('svg.ui-ikona').length;
      Node.prototype.contains = originalContains;
      Element.prototype.querySelectorAll = originalQuery;
      return { contains, queries, broad, icons };
    });
    assert.equal(perf.icons, 240, 'One mutation batch must replace every dynamic glyph control');
    assert.equal(perf.broad, 0, 'A dynamic batch must never rescan documentElement or body');
    assert(perf.contains < 960, 'Batch root pruning must stay linear: ' + JSON.stringify(perf));
    console.log('Icons: controls use local SVG; batch metrics ' + JSON.stringify(perf) + '.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
