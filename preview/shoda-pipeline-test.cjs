/* Comparable Pipeline state must retain all components on both devices. */
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH);
const { bezSite } = require('./sit');
const { ZMER, DRUHY, VZOREK, DATOVE_MRIZKY, NASTAV_STAV } = require('./shoda');
const motion = fs.readFileSync(path.join(__dirname, 'pohyb.js'), 'utf8');
const USAZENI = (Number((motion.match(/var PRICHOD_HOTOV = (\d+)/) || [])[1]) || 520) + 60;
(async () => {
  assert.equal(typeof NASTAV_STAV, 'function', 'shared explicit state contract must exist');
  const src = fs.readFileSync(path.join(__dirname, 'projdi.js'), 'utf8');
  const piece = src.slice(src.indexOf('function vyrobData('), src.indexOf('async function nasadZkusebni'));
  const fixture = new Function('return (' + piece.slice(0, piece.lastIndexOf('/**')) + ')')();
  const verze = Number(fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8').match(/var VERZE = (\d+)/)[1]);
  const b = await chromium.launch({ headless: true });
  try {
    const counts = [];
    for (const width of [402, 1440]) {
      const c = await b.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
      const p = await c.newPage(); await bezSite(p); await p.addInitScript(fixture, { verze });
      await p.goto('file://' + path.resolve(process.env.PAPAYAI_OUT || path.join(__dirname, '..'), 'index.html'));
      await p.evaluate(() => { document.querySelector('#zamek')?.classList.remove('on'); Etalon.data.nastav('uvidel', true); document.body.className = 'app skin-den'; Etalon.app.jdi('pipeline'); });
      const state = await p.evaluate(NASTAV_STAV, 'pipeline');
      assert.deepEqual(state, { view: 'pipeline', scope: 'all', layout: 'list' });
      // Match shoda's entrance wait, finish offscreen motion, then its final 60ms.
      await p.waitForTimeout(USAZENI);
      await p.evaluate(() => Etalon.app.dojedVse());
      await p.waitForTimeout(60);
      const args = { druhy: DRUHY, vzorek: VZOREK, datoveMrizky: DATOVE_MRIZKY };
      const count = m => Object.fromEntries(Object.entries(m.druhy).map(([key, value]) => [key, value.pocet]));
      counts.push(count(await p.evaluate(ZMER, args)));
      await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.deepEqual(count(await p.evaluate(ZMER, args)), counts.at(-1), 'baseline is stable before damage');
      /* The legacy List card carried no native field or label, so removing
         one changed only tlačítka. The React draft price label owns exactly
         one field (cena), one button (Use estimate) and one .lbl label, so
         the same expected[key]-- control now measures a real drawing. */
      await p.evaluate(() => document.querySelector('[data-ui="vision-app-shell"] [data-view="pipeline"] [data-p="crmDraftPrice"]').remove());
      const damaged = count(await p.evaluate(ZMER, args));
      const expected = { ...counts.at(-1) };
      for (const key of ['pole', 'tlačítka', 'štítky']) expected[key]--;
      assert.deepEqual(damaged, expected, 'one removed List card removes exactly one field, button and label');
      await c.close();
    }
    assert.deepEqual(counts[0], counts[1], 'All/List component populations must match exactly');
    console.log(JSON.stringify({ cases: 2, states: 'all/list', counts }));
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
