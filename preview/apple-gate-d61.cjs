/* D61 hlídá aktivní kompozici podle Apple HIG: sklo patří navigaci,
   obsahové plochy zůstávají neprůhledné a přístupnost vypne rozostření. */
'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');

const root = path.resolve(process.env.PAPAYAI_OUT || path.join(__dirname, '..'));

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const [skin, colorScheme] of [['skin-den', 'light'], ['skin-noc', 'dark']]) {
      for (const [width, height] of [[402, 874], [1440, 900]]) {
      const page = await browser.newPage({ viewport: { width, height }, colorScheme });
      await bezSite(page);
      await page.addInitScript(({ skin }) => {
        localStorage.setItem('etalon-data-zarizeni', JSON.stringify({
          skin, liquid: true, uvidel: true
        }));
      }, { skin });
      await page.goto('file://' + path.join(root, 'index.html'));
      await page.waitForFunction(() => window.Etalon?.app);
      await page.evaluate(() => Etalon.app.jdi('prehled'));
      const base = await page.evaluate(() => {
        const dock = document.querySelector('.view.on .dock');
        const content = document.querySelector('.view.on .neu-card, .view.on .q-karta, .view.on .console-main');
        const dockStyle = getComputedStyle(dock);
        const contentStyle = content && getComputedStyle(content);
        const box = dock.getBoundingClientRect();
        const skla = ['.console-toolbar', '.slots'].map(selector => {
          const node = dock.querySelector(selector);
          if (!node) return null;
          const style = getComputedStyle(node);
          const rect = node.getBoundingClientRect();
          return {
            selector,
            filter: style.backdropFilter,
            background: style.backgroundColor,
            rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
          };
        });
        return {
          width: innerWidth,
          height: innerHeight,
          skin: document.body.classList.contains('skin-den') ? 'skin-den' : 'skin-noc',
          liquid: document.body.classList.contains('liquid'),
          dockPosition: dockStyle.position,
          dockRect: { x: box.x, y: box.y, width: box.width, height: box.height },
          skla,
          contentFilter: contentStyle && contentStyle.backdropFilter,
          overflow: document.documentElement.scrollWidth - innerWidth,
          ascii: [...document.querySelectorAll('.view.on pre.ascii')].map(node => {
            const style = getComputedStyle(node);
            return { color: style.color, size: style.fontSize, image: style.backgroundImage };
          })
        };
      });
      assert.equal(base.skin, skin, 'uložený vzhled se musí propsat do těla appky');
      assert.equal(base.liquid, true, 'Liquid Glass je výchozí');
      assert.equal(base.dockPosition, 'fixed', 'obal navigace je připnutý k oknu');
      assert.ok(base.skla.every(s => s && s.filter.includes('blur')),
        'sklo patří horní liště a navigaci: ' + JSON.stringify(base.skla));
      if (base.width >= 900) {
        const box = base.skla.find(s => s.selector === '.slots').rect;
        assert.ok(box.x >= 0 && box.x <= 16 && box.width >= 200 && box.width <= 240 &&
          box.y > 0 && box.height >= base.height - 40,
        'desktop sklo je postranní navigace: ' + JSON.stringify({ ...base, box }));
      } else {
        const box = base.skla.find(s => s.selector === '.slots').rect;
        assert.ok(box.y > 0 && box.height >= 60 && box.height <= 80,
          'mobilní sklo je kompaktní spodní navigace: ' + JSON.stringify({ ...base, box }));
      }
      assert.ok(base.contentFilter === null || base.contentFilter === 'none',
        'obsahová plocha nesmí používat Liquid Glass: ' + JSON.stringify(base));
      assert.equal(base.overflow, 0, 'stránka nesmí přetékat do stran');
      for (const state of base.ascii) {
        assert.equal(state.size, '0px', 'ASCII kresba se nesmí vykreslit');
        assert.notEqual(state.image, 'none', 'místo ASCII je lokální ikona');
      }
      const media = await page.context().newCDPSession(page);
      await media.send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }]
      });
      const reduced = await page.locator('.view.on .dock').evaluate(node =>
        ['.console-toolbar', '.slots'].map(selector => {
          const style = getComputedStyle(node.querySelector(selector));
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 1;
          const context = canvas.getContext('2d');
          context.fillStyle = style.backgroundColor;
          context.fillRect(0, 0, 1, 1);
          return {
            selector,
            filter: style.backdropFilter,
            color: style.backgroundColor,
            opaque: context.getImageData(0, 0, 1, 1).data[3] === 255
          };
        })
      );
      assert.ok(reduced.every(s => s.filter === 'none'),
        'omezená průhlednost odstraní blur: ' + JSON.stringify(reduced));
      assert.ok(reduced.every(s => s.opaque),
        'náhradní plochy jsou neprůhledné: ' + JSON.stringify(reduced));
      await media.detach();
      await page.close();
      }
    }
    console.log('Apple HIG D61: dock, obsahové plochy, ASCII náhrada a reduced transparency prošly');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
