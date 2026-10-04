/* Cílené regrese grafů: skutečné SVG, klávesnice, dotyk a shoda rozměrů.
   node preview/grafy-test.js (playwright z node_modules) */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 402, height: 874 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setContent('<body class="skin-den liquid"><div id="line"></div><div id="spark"></div><div id="gauge"></div><div id="hist"></div><div id="empty"></div><div id="legend"></div><div class="graf"><div id="bars" class="bars"></div></div></body>');
    await page.addStyleTag({ path: path.join(__dirname, 'etalon.css') });
    await page.addStyleTag({ path: path.join(__dirname, 'grafy.css') });
    await page.addStyleTag({ path: path.join(__dirname, 'neu.css') });
    await page.addStyleTag({ content: 'body{padding:32px;margin:0}body>div{margin-bottom:24px;max-width:100%}#bars{height:74px;--graf-pas:74px;--graf-zaklad:20px}#bars>div{width:24px;height:40px}' });
    await page.evaluate(() => { window.Etalon = {}; });
    await page.addScriptTag({ path: path.join(__dirname, 'moduly/05-graf.js') });
    await page.addScriptTag({ path: path.join(__dirname, 'vendor/floating-ui/core-1.8.0.umd.min.js') });
    await page.addScriptTag({ path: path.join(__dirname, 'vendor/floating-ui/dom-1.8.0.umd.min.js') });
    await page.addScriptTag({ path: path.join(__dirname, 'pohyb.js') });
    await page.addScriptTag({ path: path.join(__dirname, 'kresba.js') });
    await page.addScriptTag({ path: path.join(__dirname, 'kresby.js') });
    await page.addStyleTag({ path: path.join(__dirname, 'chart-design.css') });
    const chartCss = ['chart-design.css', 'grafy.css'].map(file =>
      fs.readFileSync(path.join(__dirname, file), 'utf8')).join('\n')
      .replace(/\/\*[\s\S]*?\*\//g, '');
    const retiredChartColors = ['#f7fafb', '#16232b', '#2e4450', '#0b6a74', '#0e7c86', '#6fd08c'];
    assert.deepEqual(retiredChartColors.filter(color => chartCss.toLowerCase().includes(color)), [],
      'Chart styles must not retain active D55 palette literals');
    const chartMeasurements = await page.evaluate(() => {
      const results = {};
      for (const skin of ['den', 'noc']) {
        document.body.className = 'skin-' + skin;
        const style = getComputedStyle(document.body);
        results[skin] = Object.fromEntries(['paper', 'ink', 'label', 'primary', 'series-2', 'series-3', 'series-4']
          .map(name => [name, style.getPropertyValue('--chart-' + name).trim()]));
        for (const [chartName, neuName] of [['paper', 'povrch'], ['ink', 'ink'], ['label', 'ink-2'], ['primary', 'focus']]) {
          if (results[skin][chartName] !== style.getPropertyValue('--neu-' + neuName).trim()) {
            throw new Error('Chart ' + chartName + ' must follow the D60 token in ' + skin);
          }
        }
      }
      return results;
    });
    assert(!JSON.stringify(chartMeasurements).toLowerCase().includes('#0e7c86'),
      'Night chart series must not keep the retired D55 turquoise');
    const data = await page.evaluate(() => {
      const K = Etalon.kresba, G = Etalon.graf, q = id => document.getElementById(id);
      q('line').setAttribute('role', 'img');
      q('line').style.setProperty('--graf-pas', '256px');
      q('line').setAttribute('aria-label', 'Clicks chart');
      K.cara(q('line'), { kompaktni: true, rady: [{ jmeno: 'Clicks', hodnoty: [0, 20, 10], plocha: true }], popisky: ['Sep 1', 'Sep 2', 'Sep 3'], zaklad: 20, popis: 'Clicks over time' });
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
    const finish = await page.locator('#line').evaluate(host => {
      const face = getComputedStyle(host), svgFace = getComputedStyle(host.querySelector('svg')), guide = host.querySelector('.vodic');
      const label = host.querySelector('text.kon-cifra');
      const point = host.querySelector('.vzorek');
      return { background: face.backgroundColor, image: face.backgroundImage, shadow: face.boxShadow, svgShadow: svgFace.boxShadow, svgBackground: svgFace.backgroundColor,
        borders: ['Top', 'Right', 'Bottom', 'Left'].map(side => parseFloat(face['border' + side + 'Width'])),
        dots: host.querySelectorAll('.rastr-tecka').length, guides: host.querySelectorAll('.vodic').length,
        guideDash: guide ? getComputedStyle(guide).strokeDasharray : '',
        label: label ? { text: label.textContent, stroke: getComputedStyle(label).strokeWidth } : null,
        pointOpacity: point ? getComputedStyle(point).opacity : null, height: host.querySelector('svg').getAttribute('height') };
    });
    assert.equal(finish.height, '256', 'Compact primary chart honors its responsive height token');
    assert.equal(finish.background, 'rgba(0, 0, 0, 0)', 'Shared line chart must use the parent surface');
    assert.equal(finish.image, 'none', 'Shared line chart must not paint an inner card');
    assert.equal(finish.shadow, 'none', 'Shared line chart must not paint an inset well');
    assert.equal(finish.svgShadow, 'none', 'Shared line SVG must not paint an inset well');
    assert.equal(finish.svgBackground, 'rgba(0, 0, 0, 0)', 'Shared line SVG stays open to the parent surface');
    assert(finish.borders.every(value => value === 0), 'Shared line chart must not paint a perimeter');
    assert.equal(finish.dots, 0, 'Shared line chart must not use dotted wallpaper');
    assert(finish.guides > 0 && ['none', ''].includes(finish.guideDash), 'Shared line chart uses quiet solid guides');
    assert(finish.label && finish.label.text === '10' && parseFloat(finish.label.stroke) === 0,
      'Shared line chart prints one clean direct end value');
    assert.equal(finish.pointOpacity, '0', 'Intermediate samples stay available to interaction without visual clutter');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const reducedDurations = await page.locator('#line').evaluate(host =>
      host.getAnimations({ subtree: true }).map(animation => animation.effect && animation.effect.getTiming().duration).filter(Number.isFinite));
    assert(reducedDurations.every(duration => duration <= 0.01), 'Reduced motion keeps chart data settled');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const stages = await page.evaluate(() => {
      const h = document.createElement('div'); h.id = 'stage-bars'; h.style.width = '320px'; document.body.appendChild(h);
      Etalon.kresby.trychtyr(h, { faze: [
        { jmeno: 'First', hodnota: 10 }, { jmeno: 'Larger', hodnota: 40 }, { jmeno: 'Zero', hodnota: 0 }
      ] }, { sirka: 300, popis: 'Stage amounts' });
      return { widths: [...h.querySelectorAll('.faze-hmota')].map(e => +e.getAttribute('width')),
        labels: [...h.querySelectorAll('.faze-hodnota')].map(e => e.textContent),
        targets: h.querySelectorAll('.cil').length };
    });
    assert.equal(stages.widths[1] / stages.widths[0], 4, 'Later larger stage must not be clipped to first-stage size');
    assert.equal(stages.widths[2], 0, 'Zero stage has no filled value');
    assert.deepEqual(stages.labels, ['10', '40', '0']);
    assert.equal(stages.targets, 3);
    await page.locator('#stage-bars').scrollIntoViewIfNeeded();
    await page.waitForTimeout(100);
    const stageTarget = await page.locator('#stage-bars .cil').nth(1).boundingBox();
    await page.mouse.move(stageTarget.x + stageTarget.width / 2, stageTarget.y + stageTarget.height / 2);
    await page.waitForTimeout(120);
    assert.match(await page.locator('.graf-bublina').textContent(), /Larger.*40/s, 'Pointer selects the correct horizontal row');
    await page.locator('#stage-bars svg').focus();
    await page.keyboard.press('End');
    assert.match(await page.locator('.graf-hlas').textContent(), /Zero.*0/s, 'Keyboard reaches the final zero-valued stage');
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.getElementById('stage-bars').remove());
    await page.evaluate(() => {
      const h = document.createElement('div'); h.id = 'responsive-history'; h.style.width = '320px'; document.body.appendChild(h);
      Etalon.kresba.cara(h, { vyplnit: true, pas: 256, osaY: true,
        rady: [{ jmeno: 'Paid', hodnoty: [0, 20, 10], plocha: true }], popisky: ['One', 'Two', 'Three'] });
    });
    await page.waitForTimeout(100);
    await page.evaluate(() => document.getElementById('responsive-history').style.width = '240px');
    await page.waitForFunction(() => {
      const h = document.getElementById('responsive-history'), svg = h.querySelector('svg');
      return svg && svg.getBoundingClientRect().right <= h.getBoundingClientRect().right + 1;
    });
    assert.equal(await page.locator('#responsive-history svg').getAttribute('height'), '256');
    const heights = await page.evaluate(() => {
      const h = document.getElementById('responsive-history');
      const options = { rady: [{ jmeno: 'Series', hodnoty: [1, 2, 3] }], popisky: ['One', 'Two', 'Three'] };
      const explicit = Etalon.kresba.cara(h, { ...options, pas: 320 }).getAttribute('height');
      h.style.setProperty('--graf-pas', '144px');
      const implicit = Etalon.kresba.cara(h, options).getAttribute('height');
      const compact = Etalon.kresba.cara(h, { ...options, pas: 96 }).getAttribute('height');
      return { explicit, implicit, compact };
    });
    assert.deepEqual(heights, { explicit: '320', implicit: '320', compact: '96' }, 'Explicit plot geometry and implicit full-plot minimum are separate contracts');
    await page.evaluate(() => {
      const h = document.getElementById('responsive-history'); Etalon.kresba.prazdno(h, 'No history');
      if (h.querySelector('svg.kresba')) throw new Error('Empty state retained a stale plotted history');
      h.remove();
    });


    const zeroRing = await page.evaluate(() => {
      const h = document.createElement('div'); document.body.appendChild(h);
      const svg = Etalon.kresba.prstenec(h, { dily: [{ jmeno: 'Clicks', hodnota: 0 }] });
      const result = !!svg && svg.querySelector('.stred-cifra').textContent === '0';
      h.remove(); return result;
    });
    assert.equal(zeroRing, true, 'Zero shares are measured zeros, not missing data');

    /* Regression: the material highlight is decoration, not a data series.
       On hover it must never overpower the donut segments and turn the chart
       into one pale ring. The chart itself remains unframed. */
    await page.evaluate(() => {
      const h = document.createElement('div');
      h.id = 'hover-ring';
      h.setAttribute('data-sirka', '120');
      h.setAttribute('data-vyska', '120');
      document.body.appendChild(h);
      Etalon.kresba.prstenec(h, { dily: [
        { jmeno: 'Paid', hodnota: 60, tuz: 'd0' },
        { jmeno: 'Waiting', hodnota: 25, tuz: 'd1' },
        { jmeno: 'Overdue', hodnota: 15, tuz: 'd2' }
      ], stred: '100%', stredPopis: 'Total' });
    });
    await page.locator('#hover-ring').scrollIntoViewIfNeeded();
    const hoverPoint = await page.locator('#hover-ring .dil.d1').evaluate(el => {
      const svg = el.ownerSVGElement, box = svg.getBoundingClientRect();
      const from = Number(el.dataset.od), to = Number(el.dataset.do);
      const angle = ((from + to) / 2) * Math.PI * 2 - Math.PI / 2;
      const radius = box.width * .36;
      return { x: box.x + box.width / 2 + Math.cos(angle) * radius,
        y: box.y + box.height / 2 + Math.sin(angle) * radius };
    });
    await page.mouse.move(hoverPoint.x, hoverPoint.y);
    await page.waitForFunction(() => {
      const active = document.querySelector('#hover-ring .dil.mirim');
      return active && Number(getComputedStyle(active).opacity) > .99;
    });
    const hoverRing = await page.locator('#hover-ring').evaluate(host => {
      const svg = host.querySelector('svg'), active = svg.querySelector('.dil.mirim');
      const neighbours = [...svg.querySelectorAll('.dil:not(.mirim)')];
      const material = svg.querySelector('.sk-telo');
      const centre = svg.querySelector('.stred-cifra');
      const hs = getComputedStyle(host);
      return {
        active: active && active.classList.contains('d1') && Number(getComputedStyle(active).opacity),
        neighbours: neighbours.map(el => Number(getComputedStyle(el).opacity)),
        material: Number(getComputedStyle(material).opacity),
        centre: { text: centre.textContent, children: centre.childElementCount },
        frame: [hs.borderTopWidth, hs.borderRightWidth, hs.borderBottomWidth, hs.borderLeftWidth],
        shadow: hs.boxShadow,
        background: hs.backgroundColor
      };
    });
    assert.equal(hoverRing.active, 1, 'The hovered donut segment must stay fully legible');
    assert(hoverRing.neighbours.every(value => value >= .7), 'Neighbouring donut data must remain visible during hover');
    assert(hoverRing.material <= .45, 'The decorative ring highlight must not overpower the data during hover');
    assert.deepEqual(hoverRing.centre, { text: '25', children: 0 },
      'The SVG centre value must remain renderable when hover changes it');
    assert.deepEqual(hoverRing.frame, ['0px', '0px', '0px', '0px'], 'The donut must not gain its own box or frame');
    assert.equal(hoverRing.shadow, 'none', 'The donut must not gain a card shadow');
    await page.evaluate(() => document.getElementById('hover-ring').remove());

    const reportGrid = await page.evaluate(() => {
      const h = document.createElement('div'); h.className = 's-report';
      h.innerHTML = '<div class="mrizka-host"><svg class="mrizka pevna" width="765" height="110"><text x="750" y="10">Sep</text></svg></div>';
      document.body.appendChild(h);
      const label = h.querySelector('text'), svg = h.querySelector('svg');
      const result = { font: getComputedStyle(label).fontSize, width: svg.getBoundingClientRect().width, scroll: getComputedStyle(h.firstElementChild).overflowX };
      h.remove(); return result;
    });
    assert.equal(reportGrid.font, '12px');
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
    await page.keyboard.press('End');
    assert.match(await page.locator('.graf-hlas').textContent(), /2026-09-02.*7 commits/);
    await page.evaluate(() => document.querySelector('#external-grid').remove());
    await page.locator('#line svg').focus();
    await page.locator('#line svg').scrollIntoViewIfNeeded();
    const lineBounds = await page.locator('#line svg').boundingBox();
    for (let i = 0; i < 250; i++) await page.mouse.move(
      lineBounds.x + lineBounds.width * ((i % 3) + .5) / 3,
      lineBounds.y + lineBounds.height / 2);
    const monthPill = await page.evaluate(() => {
      return { spans: [...document.querySelectorAll('.graf-pilulka .valec')].map(x => x.querySelectorAll('.kus').length),
        liveRegions: document.querySelectorAll('.graf-hlas').length,
        floating: typeof window.FloatingUIDOM?.computePosition };
    });
    assert(monthPill.spans.length > 0 && monthPill.spans.every(n => n === 1), '250 pointer moves must leave one persistent month span per axis-pill part');
    assert.equal(monthPill.liveRegions, 1, 'Chart interaction must reuse one accessible live region');
    assert.equal(monthPill.floating, 'function', 'Load the real vendored Floating UI implementation');
    await page.waitForFunction(() => !!document.querySelector('.graf-bublina')?.dataset.placement);
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowRight');
    assert.match(await page.locator('.graf-hlas').textContent(), /Sep 2.*Clicks 20/);
    await page.keyboard.press('End');
    assert.match(await page.locator('.graf-hlas').textContent(), /Sep 3.*Clicks 10/);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.graf-bublina.je').count(), 0);
    await page.locator('#bars').focus();
    await page.evaluate(() => document.querySelector('#bars>div').setAttribute('title', 'September, 25'));
    await page.keyboard.press('Home');
    assert.match(await page.locator('.graf-hlas').textContent(), /25/);
    await page.locator('#spark svg').focus();
    await page.keyboard.press('Home');
    assert.match(await page.locator('.graf-hlas').textContent(), /Goal rank 1/);
    const mobile = await page.locator('#line svg').boundingBox();
    await page.setViewportSize({ width: 1440, height: 1000 });
    // ResizeObserver obnovuje SVG; měření musí počkat na dokončenou kresbu.
    await page.waitForFunction(() => { const s = document.querySelector('#line svg'); return s && s.getBoundingClientRect().width > 0; });
    const desktop = await page.locator('#line svg').boundingBox();
    assert.equal(mobile.width, desktop.width);
    assert.equal(mobile.height, desktop.height);
    await page.evaluate(() => Etalon.kresba.merak(document.querySelector('#gauge'), { hodnota: 0, max: 100 }));
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
    await page.locator('#gauge svg').scrollIntoViewIfNeeded();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const gauge = await page.locator('#gauge svg').boundingBox();
    await page.locator('#gauge svg').dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 7, clientX: gauge.x + gauge.width / 2, clientY: gauge.y + 10 });
    assert.match(await page.locator('.graf-bublina.je').textContent(), /0 of 100/);
    // Merge guard: novější záporné osy, čitelné popisky a interakce
    // musí fungovat spolu s nulovými stavy a naším veřejným helperem.
    const merged = await page.evaluate(() => {
      const K = Etalon.kresba, G = Etalon.graf;
      const host = document.createElement('div'); host.id = 'merged-chart';
      document.body.appendChild(host);
      const chart = K.cara(host, {
        rady: [{ jmeno: 'Balance', hodnoty: [-100, 0, 100], bilance: true },
          { jmeno: 'Forecast', hodnoty: [10, 20, 30], carkovana: true }],
        popisky: ['One', 'Two', 'Three'], osaY: true, druh: 'kc',
        znacky: [{ index: 1, nadpis: 'Invoice', popis: 'Issued' }]
      });
      const stackedHost = document.createElement('div'); document.body.appendChild(stackedHost);
      const stacked = K.skladane(stackedHost, { sloupce: [{ dily: [2, 3] }, { dily: [4, 1] }], popisky: ['A', 'B'] });
      const histogramHost = document.createElement('div'); document.body.appendChild(histogramHost);
      const histogram = K.histogram(histogramHost, { pasma: [{ popis: 'Missing', pocet: null }, { popis: 'Zero', pocet: 0 }, { popis: 'Paid', pocet: 10 }] });
      const values = Array.from(histogram.querySelectorAll('.cil'), el => el.getAttribute('data-bublina'));
      let escaped = 0;
      const outside = e => { if (e.key === 'ArrowRight') escaped++; };
      document.addEventListener('keydown', outside);
      chart.focus();
      chart.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }));
      chart.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
      document.removeEventListener('keydown', outside);
      const result = {
        negativeAxis: G.osa(100, 0, -100), boundedAxis: G.osa(1, 0, -50000).length,
        negativeUnit: G.formatOsy('kc')(-100, true),
        negativePath: !!chart.querySelector('.cara.zaporny'),
        axisText: Array.from(chart.querySelectorAll('.osa-y'), el => el.textContent),
        marker: !!host.querySelector('.znacka[aria-label="Invoice"]'),
        dashedLegend: !!host.querySelector('.graf-legenda .vzorek.carkovana'),
        stackedLabels: Array.from(stacked.querySelectorAll('.popisek'), el => el.textContent),
        values, escaped,
        spoken: document.querySelector('.graf-hlas').textContent,
        resize: typeof K.obnovKresbu === 'function' && typeof K.sledujKresbu === 'function'
      };
      stackedHost.remove(); histogramHost.remove();
      return result;
    });
    assert.ok(merged.negativeAxis.some(tick => tick.hodnota < 0));
    assert.ok(merged.negativeAxis.some(tick => tick.nula && tick.hodnota === 0));
    assert.ok(merged.boundedAxis <= 101, 'Deep signed axis must have bounded tick count');
    assert.equal(merged.negativeUnit, '-100 Kč');
    assert.equal(merged.negativePath, true);
    assert.ok(merged.axisText.some(text => text.startsWith('-')));
    assert.equal(merged.marker, true);
    assert.equal(merged.dashedLegend, true);
    assert.deepEqual(merged.stackedLabels, ['A', 'B']);
    assert.deepEqual(merged.values, ['Missing\nNo data', 'Zero\n0', 'Paid\n10']);
    assert.equal(merged.escaped, 0, 'Chart arrows must not reach app screen navigation');
    assert.match(merged.spoken, /Two.*Balance 0/);
    assert.equal(merged.resize, true);
    assert.deepEqual(errors, []);
    if (process.env.PAPAYAI_GRAFY_SNIMEK) {
      await page.setViewportSize({ width: 402, height: 874 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: process.env.PAPAYAI_GRAFY_SNIMEK, fullPage: true });
    }
    console.log('Grafy: osy, outlier, null a nula, legenda, klávesnice, obnovená data, cíl SEO, dotyk a shoda rozměrů prošly.');
    console.log('D60 barvy grafů, Den/Noc: ' + JSON.stringify(chartMeasurements));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
