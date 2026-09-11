/* Console rebuild: exact 3D recipes, fifteen destinations, full-width
   desktop workspace, both skins, keyboard focus and reduced motion.
   No operational data is created; all network requests are blocked. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node22/lib/node_modules/playwright');
const { bezSite } = require('./sit');
const { ELEVACE_CONSOLE, ELEVACE_CONSOLE_NOC } = require('./elevace');
const root = path.resolve(process.env.PAPAYAI_OUT || path.join(__dirname, '..'));
(async () => {
  const browser = await chromium.launch({ headless: true });
  const errors = [];
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    await bezSite(page);
    page.on('pageerror', e => errors.push(e.message));
    const key = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8').match(/var KLIC = '([^']+)'/)[1];
    await page.addInitScript(key => {
      localStorage.setItem(key + '-zarizeni', JSON.stringify({ skin: 'skin-den', plochy: false, uvidel: true }));
    }, key);
    await page.goto('file://' + path.join(root, 'index.html'));
    await page.waitForFunction(() => window.Etalon && Etalon.app);
    await page.waitForTimeout(500);
    // Open the cosmetic cover through its handler so keyboard inert state also clears.
    await page.evaluate(() => document.getElementById('zamek')?.click());
    await page.waitForFunction(() => !document.getElementById('zamek')?.classList.contains('on'));
    assert(await page.evaluate(() => document.body.classList.contains('plochy')), 'Stara volba skla nesmi vratit druhy material');
    assert.equal(await page.locator('[data-klic="plochy"]').count(), 0, 'V appce zustal prepinac materialu');
    let measured = 0;
    for (const width of [402, 1024, 1440]) {
      await page.setViewportSize({ width, height: width === 402 ? 874 : (width === 1024 ? 768 : 900) });
      for (const skin of ['den', 'noc']) {
        await page.evaluate(skin => { document.body.className = 'app plochy skin-' + skin; }, skin);
        const views = await page.locator('.view[data-view]').evaluateAll(xs => xs.map(x => x.dataset.view).filter(x => x !== 'rejstrik'));
        assert.equal(views.length, 41, 'Root modules and internal detail views must all remain reachable');
        for (const view of views) {
          await page.evaluate(view => Etalon.app.jdi(view), view);
          const result = await page.evaluate(() => {
            const view = document.querySelector('.view.on');
            const s = getComputedStyle(view.querySelector('.screen'));
            const dataTables = [...view.querySelectorAll('table.q-tabulka, table.crm-table')];
            const owners = dataTables.map(t =>
              t.classList.contains('crm-table') ? t.closest('.crm-table-wrap') :
              (t.classList.contains('tb-mrizka') ? t.closest('.tb-okno') : t));
            const frames = [...new Set(owners.filter(Boolean))];
            return {
              view: view.dataset.view, color: s.backgroundColor, image: s.backgroundImage,
              hidden: [...view.querySelectorAll('[hidden]')].filter(x => getComputedStyle(x).display !== 'none').length,
              blur: [...view.querySelectorAll('*')].filter(x => getComputedStyle(x).backdropFilter !== 'none').length,
              raisedHeaders: [...view.querySelectorAll('.head-line')].filter(x => getComputedStyle(x).boxShadow !== 'none').length,
              tableFrames: owners.every(Boolean) && frames.every(x => {
                const c = getComputedStyle(x);
                return parseFloat(c.borderTopWidth) >= 1 && parseFloat(c.borderRightWidth) >= 1 &&
                  parseFloat(c.borderBottomWidth) >= 1 && parseFloat(c.borderLeftWidth) >= 1 && c.boxShadow !== 'none';
              }),
              tableBottoms: dataTables.every(t => [...t.querySelectorAll('tbody tr:last-child > td')]
                .every(td => parseFloat(getComputedStyle(td).borderBottomWidth) === 0))
            };
          });
          assert.equal(result.view, view);
          assert.equal(result.color, skin === 'den' ? 'rgb(213, 219, 226)' : 'rgb(32, 40, 50)', view);
          assert.equal(result.image, 'none', view);
          assert.equal(result.hidden, 0, view + ': hidden');
          assert.equal(result.blur, 0, view + ': blur');
          assert.equal(result.raisedHeaders, 0, view + ': headings must not become nested raised objects');
          assert(result.tableFrames, view + ': every data table must have one complete raised perimeter');
          assert(result.tableBottoms, view + ': the last row must not paint a second bottom edge');
          measured++;
        }
        await page.evaluate(() => Etalon.app.jdi('prehled'));
        const layout = await page.evaluate(() => {
          const stage = document.querySelector('.view.on .stage').getBoundingClientRect();
          const dock = document.querySelector('.view.on .dock').getBoundingClientRect();
          return { stageWidth: stage.width, stageX: stage.x, stagePaddingTop: parseFloat(getComputedStyle(document.querySelector('.view.on .stage')).paddingTop), dockX: dock.x, dockY: dock.y, dockWidth: dock.width, dockHeight: dock.height,
            navigation: [...document.querySelectorAll('.view.on .dock .slots [data-go]')].map(x => x.dataset.go) };
        });
        assert(Math.abs(layout.stageWidth - width) <= 1 && Math.abs(layout.stageX) <= 1, 'Workspace must use the viewport, without the former left rail');
        if (width === 1024) {
          assert(layout.dockHeight <= 161, 'Intermediate desktop navigation must stay compact');
          assert(layout.stagePaddingTop <= 192, 'Intermediate desktop content must begin within one quarter of the viewport');
          for (const crmView of ['klienti', 'nabidky', 'sliby', 'pipeline', 'klient-plus']) {
            await page.evaluate(view => Etalon.app.jdi(view), crmView);
            const crmStage = await page.locator('.view.on .stage.crm-shell').boundingBox();
            assert(crmStage && Math.abs(crmStage.x) <= 1 && Math.abs(crmStage.width - width) <= 1,
              crmView + ': simulated phone status bar must not shift the desktop workspace');
          }
          await page.evaluate(() => Etalon.app.jdi('prehled'));
        }
        if (width === 1440) {
          assert.equal(layout.navigation.length, 15, 'Desktop navigation must expose exactly fifteen modules');
          assert.equal(new Set(layout.navigation).size, 15, 'Navigation destinations must be unique');
          assert(layout.navigation.includes('github') && layout.navigation.includes('seo'), 'GitHub and SEO must be direct destinations');
          assert.equal(layout.dockX, 24); assert.equal(layout.dockY, 16); assert.equal(layout.dockWidth, width - 48);
          const brand = await page.locator('.view.on .console-emblem').evaluate(el => ({
            text: el.textContent.trim(), image: getComputedStyle(el).backgroundImage
          }));
          assert.equal(brand.text, '', 'Desktop brand must not fall back to the old p. monogram');
          assert.notEqual(brand.image, 'none', 'Desktop brand must use the Papayai fruit mark');
          assert.equal(await page.locator('.view.on .console-tools .console-emblem').count(), 0,
            'The Papayai fruit mark belongs to the upper-left brand, not beside Capture');
          assert.equal(await page.locator('.view.on .pr-logo').count(), 0,
            'Overview must not duplicate the Papayai fruit mark beside Capture');
        }
        if (width === 402) {
          const menu = page.locator('.view.on [data-medailon]');
          const box = await menu.boundingBox();
          assert.equal(box.width, 52, 'Console module launcher must retain its 52px touch target');
          assert.equal(box.height, 52);
          const plus = await menu.evaluate(el => {
            const nodes = [el, ...el.querySelectorAll('*')];
            return nodes.flatMap(node => [node.textContent, getComputedStyle(node, '::before').content, getComputedStyle(node, '::after').content]).join(' ');
          });
          assert(!plus.includes('+'), 'The workspace launcher must not expose the old plus sign');
          assert.equal(await menu.locator('.menu-znak').count(), 1, 'The launcher must use the four-field workspace mark');
          const slots = await page.locator('.view.on .dock .slots .slot').evaluateAll(xs => xs.map(x => {
            const b = x.getBoundingClientRect(), hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
            return { width: b.width, height: b.height, left: b.left, right: b.right, clickable: x === hit || x.contains(hit) };
          }));
          assert.equal(slots.length, 4, 'Mobile quick routes must flank the module launcher');
          assert(slots.every(x => x.width >= 44 && x.height >= 44 && x.left >= 0 && x.right <= width && x.clickable), 'Every mobile quick route must fit, retain its target and receive pointer hits');
          const response = await menu.evaluate(async el => {
            const t = performance.now();
            el.click();
            const sync = performance.now() - t;
            const frame = await new Promise(resolve => requestAnimationFrame(() => resolve(performance.now() - t)));
            const durations = [...document.querySelectorAll('.view.on .stage')].flatMap(x => x.getAnimations({ subtree: true })).map(x => x.effect && x.effect.getTiming().duration).filter(Number.isFinite);
            return { sync, frame, max: durations.length ? Math.max(...durations) : 0 };
          });
          assert(response.sync < 50, 'Launcher handler must not block the first response: ' + JSON.stringify(response));
          assert(response.frame < 80, 'Launcher must paint within five frames: ' + JSON.stringify(response));
          assert(response.max <= 300, 'Menu arrival must settle within 300 ms: ' + JSON.stringify(response));
          assert.equal(await page.locator('.view.on').getAttribute('data-view'), 'nabidka');
          await page.evaluate(() => Etalon.app.jdi('prehled'));
          await page.waitForTimeout(240);
          await menu.hover();
          await page.mouse.down();
          await page.waitForTimeout(600);
          await page.mouse.up();
          await page.waitForTimeout(50);
          assert.equal(await page.locator('.view.on').getAttribute('data-view'), 'nabidka', 'Holding or tapping the launcher may only open the workspace menu');
          assert.equal(await page.locator('.view.on .mods > .mod:not([data-menu-utility])').count(), 15, 'Mobile menu must retain all fifteen destinations');
          assert.equal(await page.locator('.view.on .mods > .mod[data-menu-utility][data-go="zapis"]').count(), 1, 'Voice capture must be one explicit menu utility');
          const centered = await page.locator('.view.on .console-main').evaluate(x => {
            const b = x.getBoundingClientRect();
            return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
          });
          assert(Math.abs(centered.x - 201) <= 1, 'Mobile workspace menu must be horizontally centered');
          assert(Math.abs(centered.y - 437) <= 24, 'Mobile workspace menu must be visually centered in the phone viewport: ' + JSON.stringify(centered));
          await page.locator('.view.on [data-menu-utility][data-go="zapis"]').click();
          assert.equal(await page.locator('.view.on').getAttribute('data-view'), 'zapis', 'Voice utility must open Capture without using the launcher');
          assert.equal(await page.locator('.view.on [data-hlas-toggle]').count(), 1, 'Capture must expose its own recording control');
          const voiceControl = page.locator('.view.on [data-hlas-toggle]');
          await voiceControl.click();
          assert(await voiceControl.evaluate(x => x.classList.contains('nahrava') && x.getAttribute('aria-pressed') === 'true'), 'Capture control must start recording on its own click');
          await page.waitForTimeout(1100);
          await voiceControl.click();
          assert.equal(await page.locator('.view.on').getAttribute('data-view'), 'hromadka', 'Second Capture click must stop and save the note');
          await page.evaluate(() => Etalon.app.jdi('nabidka'));
          const held = page.locator('.view.on .mods > .mod[data-go="prehled"]');
          await held.hover();
          await page.mouse.down();
          await page.waitForTimeout(600);
          await page.mouse.up();
          assert.equal(await page.locator('.view.on').getAttribute('data-view'), 'prehled', 'Holding a module must activate it normally, not enter the removed edit mode');
          await page.evaluate(() => Etalon.app.jdi('prehled'));
        }
        const values = page.locator('.view.on .pr-values').first();
        await values.locator('summary').click();
        assert.equal(await values.locator('dd').count(), 6);
        assert(await values.locator('dl').isVisible());
        await values.locator('summary').click();
        assert(!(await values.locator('dl').isVisible()));
        const balance = page.locator('.view.on .pr-chart-empty [data-go="nastaveni"]');
        await balance.click();
        assert.equal(await page.locator('.view.on').getAttribute('data-view'), 'nastaveni', 'Zadani zustatku musi vest do Settings');
        await page.evaluate(() => Etalon.app.jdi('prehled'));
        const card = page.locator('.view.on .pr-hero');
        const recipes = skin === 'den' ? ELEVACE_CONSOLE : ELEVACE_CONSOLE_NOC;
        const material = await page.evaluate(recipes => {
          const probe = document.createElement('div'); probe.style.transition = 'none'; document.body.appendChild(probe);
          const expected = {};
          for (const [key, recipe] of Object.entries(recipes)) {
            probe.style.setProperty('box-shadow', recipe, 'important');
            expected[key] = getComputedStyle(probe).boxShadow;
          }
          probe.remove();
          const read = selector => { const x = document.querySelector('.view.on ' + selector), s = getComputedStyle(x); return { shadow: s.boxShadow, image: s.backgroundImage }; };
          return { expected, raised: read('.pr-hero'), well: read('.pr-bars'), key: read('.pr-cta'), chassis: read('.dock') };
        }, recipes);
        assert.equal(material.raised.shadow, material.expected.consoleOut, 'Raised financial instrument must have the exact four-layer recipe');
        assert.equal(material.well.shadow, material.expected.consoleIn, 'Inset revenue plot must have its inner depth plus edge');
        assert.equal(material.key.shadow, material.expected.consoleKey, 'Primary control must have the exact raised-key recipe');
        assert.equal(material.chassis.shadow, material.expected.consoleFloat, 'Console chassis must have the floating recipe');
        assert.match(material.raised.image, /^linear-gradient\(145deg,/, 'Instrument face must carry directional light');
        assert.match(material.well.image, /^linear-gradient\(145deg,/, 'Recess must carry directional light');
        const capture = page.locator('.view.on .pr-cta');
        await page.keyboard.press('Tab');
        await capture.focus();
        assert.equal(await capture.evaluate(x => getComputedStyle(x).outlineStyle), 'solid');
        // surface.css preserves a .01ms completion event under reduced motion.
        assert(await capture.evaluate(x => getComputedStyle(x).transitionDuration.split(',').every(n => parseFloat(n) <= .00001)), 'Reduced motion must be immediate, at most .01ms');
        assert.equal(await capture.evaluate(x => getComputedStyle(x).color), skin === 'den' ? 'rgb(29, 40, 52)' : 'rgb(20, 32, 43)');
        const contrast = await capture.evaluate(x => {
          const s = getComputedStyle(x);
          const rgb = text => (text.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
          const lum = c => c.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0);
          const ink = lum(rgb(s.color));
          return (s.backgroundImage.match(/rgb\([^)]*\)/g) || []).map(c => { const face = lum(rgb(c)); return (Math.max(ink, face) + .05) / (Math.min(ink, face) + .05); });
        });
        assert(contrast.length >= 2 && contrast.every(n => n >= 4.5), 'Primary text must meet 4.5:1 against every gradient stop');
        const days = page.locator('.view.on .pr-week .pr-day');
        assert.equal(await days.count(), 7, 'The weekly agenda must keep all seven days');
        for (const day of await days.all()) {
          await day.scrollIntoViewIfNeeded();
          const b = await day.boundingBox();
          assert(b.width >= 44 && b.height >= 44, 'Agenda day must retain its own 44px target in the horizontal scroller');
        }
        await days.last().click();
        assert.equal(await page.locator('.view.on').getAttribute('data-view'), 'kalendar', 'Agenda day must open the real calendar');
        await page.evaluate(() => Etalon.app.jdi('prehled'));
        await page.evaluate(() => { document.activeElement?.blur(); document.querySelector('.view.on .stage').scrollTop = 0; });
        await page.screenshot({ path: '/tmp/papayai-console-' + width + '-' + skin + '.png' });
        console.log(width + 'px ' + skin + ': 41 views, navigation, material and contrast passed');
      }
    }
    assert.deepEqual(errors, []);
    console.log('Console: ' + measured + ' view/skin/width combinations; exact 3D recipes, 15 modules, full-width layout, contrast, hidden, focus and reduced motion passed.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
