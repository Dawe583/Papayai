/* Cílené regrese grafů: skutečné SVG, klávesnice, dotyk a shoda rozměrů.
   PLAYWRIGHT_PATH=/cesta/playwright node preview/grafy-test.js */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node22/lib/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 402, height: 874 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setContent('<body class="plochy"><div id="line"></div><div id="spark"></div><div id="gauge"></div><div id="hist"></div><div id="empty"></div><div id="legend"></div><div class="graf"><div id="bars" class="bars"></div></div></body>');
    await page.addStyleTag({ path: path.join(__dirname, 'etalon.css') });
    await page.addStyleTag({ path: path.join(__dirname, 'grafy.css') });
    await page.addStyleTag({ content: 'body{padding:32px;margin:0}body>div{margin-bottom:24px;max-width:100%}#bars{height:74px;--graf-pas:74px;--graf-zaklad:20px}#bars>div{width:24px;height:40px}' });
    await page.evaluate(() => { window.Etalon = {}; });
    await page.addScriptTag({ path: path.join(__dirname, 'moduly/05-graf.js') });
    await page.addScriptTag({ path: path.join(__dirname, 'kresba.js') });
    const data = await page.evaluate(() => {
      const K = Etalon.kresba, G = Etalon.graf, q = id => document.getElementById(id);
      q('line').setAttribute('role', 'img');
      q('line').setAttribute('aria-label', 'Clicks chart');
      K.cara(q('line'), { rady: [{ jmeno: 'Clicks', hodnoty: [0, 20, 10] }], popisky: ['Sep 1', 'Sep 2', 'Sep 3'], zaklad: 20, popis: 'Clicks over time' });
      K.jiskra(q('spark'), { hodnoty: [2, 5, 8], cil: 9, cilPopis: 'Goal rank 1' });
      K.merak(q('gauge'), { hodnota: 75, max: 100, popis: 'Health' });
      K.histogram(q('hist'), { pasma: Array.from({ length: 25 }, (_, i) => ({ popis: 'Band ' + i, pocet: i === 24 ? 1000 : 1 })) });
      K.merak(q('empty'), { hodnota: null });
      q('legend').appendChild(K.legenda([{ jmeno: 'No clicks', hodnota: 0 }]));
      q('bars').innerHTML = '<div title="September, 10"></div>';
      G.osad(q('bars'), 1, true, 90000, 'kc');
      return { arc: q('gauge').querySelector('.hodnota').getAttribute('d'),
        minY: Math.min(...Array.from(q('hist').querySelectorAll('.sloupec'), e => +e.getAttribute('y'))),
        noData: !!q('empty').querySelector('.graf-prazdno'),
        zeroLegend: q('legend').textContent,
        fractional: G.formatOsy('procenta')(0.5, true),
        axis: G.osa(90000, 0, 54),
        nonFiniteAxis: G.osa(Infinity).length };
    });
    assert.match(data.arc, / 0 0 1 /, 'Gauge must use the short arc');
    assert.ok(data.minY >= 0, 'Histogram outlier must fit its axis');
    assert.equal(data.noData, true);
    assert.equal(await page.locator('#line').getAttribute('role'), 'group');
    assert.equal(await page.locator('#line').getAttribute('aria-label'), 'Clicks chart');
    assert.match(data.zeroLegend, /0/);
    assert.equal(data.fractional, '0.5%');
    assert.equal(data.nonFiniteAxis, 0);
    const zeroRing = await page.evaluate(() => {
      const h = document.createElement('div'); document.body.appendChild(h);
      const svg = Etalon.kresba.prstenec(h, { dily: [{ jmeno: 'Clicks', hodnota: 0 }] });
      const result = !!svg && svg.querySelector('.stred-cifra').textContent === '0';
      h.remove(); return result;
    });
    assert.equal(zeroRing, true, 'Zero shares are measured zeros, not missing data');
    const reportGrid = await page.evaluate(() => {
      const h = document.createElement('div'); h.className = 's-report';
      h.innerHTML = '<div class="mrizka-host"><svg class="mrizka pevna" width="765" height="110"><text x="750" y="10">Sep</text></svg></div>';
      document.body.appendChild(h);
      const label = h.querySelector('text'), svg = h.querySelector('svg');
      const result = { font: getComputedStyle(label).fontSize, width: svg.getBoundingClientRect().width, scroll: getComputedStyle(h.firstElementChild).overflowX };
      h.remove(); return result;
    });
    assert.equal(reportGrid.font, '9px');
    assert.equal(reportGrid.width, 765);
    assert.equal(reportGrid.scroll, 'auto');
    const legendWidths = await page.evaluate(() => {
      const h = document.createElement('div'); h.className = 's-report';
      h.innerHTML='<style>.s-report .legenda i{width:5px;height:8px;flex:none}</style><div class="legenda"><span class="kus"><i>4+</i></span></div>';
      document.body.appendChild(h); const el=h.querySelector('i'), range=document.createRange();range.selectNodeContents(el);
      const fits=el.getBoundingClientRect().width >= range.getBoundingClientRect().width;h.remove();return fits;
    });
    assert.equal(legendWidths,true);

    await page.evaluate(() => {
      Etalon.kresba.pristupny(null);
      Etalon.data = { db: { github: { od: '2026-09-01', pocty: [0, 7], zdroj: 'commity' } },
        zDne: s => new Date(s + 'T12:00:00'), datumKratce: s => s };
      const h = document.createElement('div'); h.id = 'external-grid';
      h.innerHTML = '<svg class="mrizka pevna" width="44" height="44"><rect x="0" y="0" width="11" height="11"/><rect x="0" y="14" width="11" height="11"/></svg>';
      document.body.appendChild(h);
      Etalon.kresba.pristupny(h.firstElementChild);
    });
    await page.locator('#external-grid svg').focus();
    await page.keyboard.press('ArrowDown');
    assert.match(await page.locator('.graf-cteni').textContent(), /2026-09-02.*7 commits/);
    await page.evaluate(() => document.querySelector('#external-grid').remove());
    await page.locator('#line svg').focus();
    await page.keyboard.press('ArrowRight');
    assert.match(await page.locator('.graf-cteni').textContent(), /Sep 2.*Clicks 20/);
    await page.keyboard.press('End');
    assert.match(await page.locator('.graf-cteni').textContent(), /Sep 3.*Clicks 10/);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.graf-bublina.je').count(), 0);
    await page.locator('#bars').focus();
    await page.evaluate(() => document.querySelector('#bars>div').setAttribute('title', 'September, 25'));
    await page.keyboard.press('Home');
    assert.match(await page.locator('.graf-cteni').textContent(), /25/);
    await page.locator('#spark svg').focus();
    assert.match(await page.locator('.graf-cteni').textContent(), /Goal rank 1/);
    const mobile = await page.locator('#line svg').boundingBox();
    await page.setViewportSize({ width: 1440, height: 1000 });
    const desktop = await page.locator('#line svg').boundingBox();
    assert.equal(mobile.width, desktop.width);
    assert.equal(mobile.height, desktop.height);
    await page.evaluate(() => Etalon.kresba.merak(document.querySelector('#gauge'), { hodnota: 0, max: 100 }));
    const gauge = await page.locator('#gauge svg').boundingBox();
    await page.locator('#gauge svg').dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 7, clientX: gauge.x + gauge.width / 2, clientY: gauge.y + 10 });
    assert.match(await page.locator('.graf-bublina.je').textContent(), /0 of 100/);
    assert.deepEqual(errors, []);
    if (process.env.PAPAYAI_GRAFY_SNIMEK) {
      await page.setViewportSize({ width: 402, height: 874 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: process.env.PAPAYAI_GRAFY_SNIMEK, fullPage: true });
    }
    console.log('Grafy: osy, outlier, null a nula, legenda, klávesnice, obnovená data, cíl SEO, dotyk a shoda rozměrů prošly.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
