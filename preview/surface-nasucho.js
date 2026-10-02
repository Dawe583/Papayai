/* Regrese kontrastu plného ovladače v prázdné živé appce.
   Galerie neobsahovala New client, proto přehlédla rám pod tuší. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');
function jas(rgb) {
  return rgb.map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))
    .reduce((v, x, i) => v + x * [0.2126, 0.7152, 0.0722][i], 0);
}
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await bezSite(page);
    await page.goto('file://' + path.resolve(process.env.PAPAYAI_OUT || path.join(__dirname, '..'), 'index.html'));
    await page.waitForFunction(() => window.Etalon && Etalon.app);
    for (const skin of ['den', 'noc']) {
      // KUZ SE PISE DVAKRAT: selektor skin-den.skin-den v neu.css a
      // etalon.css bez druhe instance nikdy nesestavil.
      await page.evaluate(skin => { document.body.className = 'app plochy skin-' + skin + ' skin-' + skin; Etalon.app.jdi('klienti'); }, skin);
      // Přepnutí kůže má přechod barvy; měří se klidový stav.
      await page.waitForTimeout(500);
      const button = page.getByRole('button', { name: 'New client', exact: true });
      const colors = await button.evaluate(el => {
        const s = getComputedStyle(el);
        return { ink: s.color, gradient: s.backgroundImage };
      });
      const rgb = value => (value.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
      const stops = colors.gradient.match(/rgba?\([^)]*\)/g) || [];
      assert.ok(stops.length >= 2, colors.gradient);
      for (const stop of stops.slice(0, 2)) {
        const a = jas(rgb(colors.ink)), b = jas(rgb(stop));
        assert.ok((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 4.5, skin + JSON.stringify(colors));
      }
    }
    console.log('Surface: primary button contrast passes at both opaque gradient endpoints in day and night.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
