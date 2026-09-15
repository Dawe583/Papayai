/* Menu regression: real outlines, quiet rows and compact workspace geometry.
   Isolated browser, blocked network, no operational data writes. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node22/lib/node_modules/playwright');
const { bezSite } = require('./sit.js');
const root = path.join(__dirname, '..');
(async () => {
  assert(fs.readFileSync(path.join(__dirname, 'anime', 'anime.umd.min.js'), 'utf8').includes('@version v4.5.0'), 'Vendored Anime.js must remain version 4.5.0');
  const browser = await chromium.launch({ headless: true });
  const results = [];
  const errors = [];
  try {
    for (const [width, height] of [[360, 740], [402, 874], [1024, 768], [1440, 900], [1920, 1080]]) {
      const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      page.on('pageerror', error => errors.push(error.message));
      await bezSite(page, { koren: root });
      await page.goto('file://' + path.join(root, 'index.html'), { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(300);
      for (const skin of ['den', 'noc']) {
        await page.evaluate(skin => {
          document.body.className = 'app plochy skin-' + skin;
          Etalon.app.jdi('nabidka');
        }, skin);
        await page.waitForTimeout(60);
        const data = await page.evaluate(() => {
          const view = document.querySelector('.view.on');
          const main = view.querySelector('.console-main');
          const mods = view.querySelector('.mods');
          const dock = view.querySelector('.dock');
          const rect = e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, bottom: r.bottom }; };
          return {
            main: rect(main), dock: rect(dock),
            headingShadow: getComputedStyle(view.querySelector('.nabHlava .lbl')).textShadow,
            gridShadow: getComputedStyle(mods).boxShadow,
            launcher: (() => {
              const icon = dock.querySelector('.menu-znak');
              return icon ? { paths: icon.querySelectorAll('path').length, rects: icon.querySelectorAll('rect').length } : null;
            })(),
            groups: [...mods.querySelectorAll(':scope > .menu-skupina')].map(group => group.dataset.menuGroup),
            indicator: (() => { const el = mods.querySelector(':scope > .menu-vyber'); return el ? { rect: rect(el), shadow: getComputedStyle(el).boxShadow, opacity: getComputedStyle(el).opacity } : null; })(),
            currentRows: [...mods.querySelectorAll('.mod.je-aktualni')].map(button => ({ route: button.dataset.go, rect: rect(button),
              background: getComputedStyle(button.querySelector('.q-polozka')).backgroundColor,
              shadow: getComputedStyle(button.querySelector('.q-polozka')).boxShadow,
              before: getComputedStyle(button.querySelector('.q-polozka'), '::before').content })),
            libraries: { anime: typeof window.anime?.animate === 'function', motion: !!window.Etalon?.motion?.hotovo },
            desktopDockItems: [...dock.querySelectorAll('.slots > .bok-p')].map(button => {
              const svg = button.querySelector('svg');
              return { font: parseFloat(getComputedStyle(button.querySelector('.nm')).fontSize), icon: rect(svg) };
            }),
            rows: [...mods.querySelectorAll('.mod')].map(button => {
              const row = button.querySelector('.q-polozka');
              const svg = row.querySelector('svg');
              const ss = getComputedStyle(svg);
              const label = button.querySelector('.lbl');
              return { route: button.dataset.go, rect: rect(button), shadow: getComputedStyle(row).boxShadow,
                textShadow: getComputedStyle(label).textShadow, svg: rect(svg), fill: ss.fill, stroke: ss.stroke,
                filter: ss.filter, paths: [...svg.querySelectorAll('path,circle,rect,line,polyline')].map(p => ({ fill: getComputedStyle(p).fill, stroke: getComputedStyle(p).stroke })) };
            }),
            overflow: document.documentElement.scrollWidth > innerWidth + 1
          };
        });
        const tag = width + '/' + skin;
        assert.equal(data.rows.length, 16, tag + ': all routes and Voice capture');
        assert.notEqual(data.gridShadow, 'none', tag + ': menu destinations share one neumorphic surface');
        assert.equal(data.headingShadow, 'none', tag + ': heading must not have an embossed duplicate');
        if (width < 900) {
          assert.equal(data.launcher.rects, 0, tag + ': launcher must not use the generic four-tile mark');
          assert.equal(data.launcher.paths, 3, tag + ': launcher uses three precise menu strokes');
        }
        assert.deepEqual(data.groups, ['focus', 'work', 'system'], tag + ': menu has three clear groups');
        assert(data.libraries.anime, tag + ': Anime.js is loaded locally');
        assert(data.libraries.motion, tag + ': Motion integration is available');
        assert(data.indicator && data.indicator.shadow !== 'none', tag + ': one neumorphic selection indicator exists');
        assert.equal(data.currentRows.length, 1, tag + ': exactly one row owns selection semantics');
        assert.equal(data.currentRows[0].shadow, 'none', tag + ': selected row does not draw a second shadow');
        assert.equal(data.currentRows[0].before, 'none', tag + ': selected row does not draw a duplicate line');
        for (const key of ['x', 'y', 'width', 'height']) {
          assert(Math.abs(data.indicator.rect[key] - data.currentRows[0].rect[key]) <= 1,
            tag + ': selection indicator must match its row on ' + key + ': ' + JSON.stringify({ indicator: data.indicator.rect, row: data.currentRows[0].rect }));
        }
        assert(data.main.width <= 1080, tag + ': menu must not stretch across a wide monitor');
        assert(!data.overflow, tag + ': no document overflow');
        if (width >= 1280) assert(data.dock.height <= 125, tag + ': desktop chrome must stay compact');
        if (width === 1024) {
          assert(data.desktopDockItems.every(item => item.font >= 11), tag + ': intermediate navigation labels stay legible');
          assert(data.desktopDockItems.every(item => item.icon.width >= 20 && item.icon.height >= 20), tag + ': intermediate navigation icons stay legible');
        }
        for (const row of data.rows) {
          assert(row.rect.height >= 44 && row.rect.height <= 60 && row.rect.width >= 44, tag + '/' + row.route + ': compact accessible row');
          assert.equal(row.shadow, 'none', tag + '/' + row.route + ': no permanent raised tile');
          assert.equal(row.textShadow, 'none', tag + '/' + row.route + ': crisp label');
          assert(row.svg.width >= 20 && row.svg.width <= 26 && row.svg.height >= 20 && row.svg.height <= 26, tag + '/' + row.route + ': readable icon size');
          assert.equal(row.fill, 'none', tag + '/' + row.route + ': outlines must not become solid blobs');
          assert.equal(row.filter, 'none', tag + '/' + row.route + ': no inversion of currentColor');
          assert(row.paths.length > 0 && row.paths.every(p => p.stroke !== 'none' && p.fill === 'none'), tag + '/' + row.route + ': all paths must have visible strokes');
        }
        if (width < 900) {
          const clearance = await page.evaluate(() => {
            const view = document.querySelector('.view.on');
            const stage = view.querySelector('.stage');
            stage.scrollTop = stage.scrollHeight;
            const last = view.querySelector('.mods [data-menu-utility]').getBoundingClientRect();
            const dock = view.querySelector('.dock').getBoundingClientRect();
            return { lastBottom: last.bottom, dockTop: dock.top };
          });
          assert(clearance.lastBottom <= clearance.dockTop - 8, tag + ': final menu row clears the dock after scrolling');
          await page.evaluate(() => { document.querySelector('.view.on .stage').scrollTop = 0; });
        }
        if (width === 1440 && skin === 'den') {
          await page.setViewportSize({ width: 800, height });
          await page.waitForTimeout(40);
          const resized = await page.evaluate(() => {
            const row = document.querySelector('.view.on .mod.je-aktualni').getBoundingClientRect();
            const indicator = document.querySelector('.view.on .menu-vyber').getBoundingClientRect();
            return { row: { x: row.x, y: row.y, width: row.width, height: row.height },
              indicator: { x: indicator.x, y: indicator.y, width: indicator.width, height: indicator.height } };
          });
          for (const key of ['x', 'y', 'width', 'height']) {
            assert(Math.abs(resized.indicator[key] - resized.row[key]) <= 1,
              tag + ': selection indicator follows a live breakpoint resize on ' + key + ': ' + JSON.stringify(resized));
          }
          await page.setViewportSize({ width, height });
          await page.waitForTimeout(40);
        }
        if (process.env.PAPAYAI_MENU_SHOTS) {
          fs.mkdirSync(process.env.PAPAYAI_MENU_SHOTS, { recursive: true });
          await page.evaluate(() => document.activeElement?.blur());
          await page.mouse.move(1, 1);
          await page.screenshot({ path: path.join(process.env.PAPAYAI_MENU_SHOTS, width + '-' + skin + '.png') });
        }
        for (const row of data.rows) {
          await page.locator('.view.on .mods [data-go="' + row.route + '"]').click();
          assert.equal(await page.locator('.view.on').getAttribute('data-view'), row.route, tag + ': route ' + row.route);
          await page.evaluate(() => Etalon.app.jdi('nabidka'));
        }
        results.push({ width, skin, main: data.main, dock: data.dock, routes: data.rows.length });
      }
      await context.close();
    }
    assert.deepEqual(errors, []);
    console.log(JSON.stringify(results));
    console.log('Menu coherence: ' + results.length + ' viewport/skin cases passed.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
