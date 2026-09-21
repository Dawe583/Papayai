/* Real pointer input protects the menu hit target and interrupted transitions.
   Empty operational data, isolated browser, no animation finishing or overrides. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node22/lib/node_modules/playwright');
const { bezSite } = require('./sit');
const root = path.resolve(process.env.PAPAYAI_OUT || path.join(__dirname, '..'));
const results = [];

async function route(page) {
  return page.evaluate(() => document.querySelector('.view.on:not(.odchazi):not(.odchazi-zpet)')?.dataset.view);
}
async function geometry(page) {
  return page.evaluate(() => {
    const dock = document.querySelector('.view.on .dock');
    const button = dock.querySelector('.menu-spoustec');
    const r = button.getBoundingClientRect(), d = dock.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, dockX: d.x, dockY: d.y, dockWidth: d.width };
  });
}

(async () => {
  const browser = await chromium.launch({ headless: true,
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
  try {
    for (const width of [360, 402, 820, 1440]) {
      for (const reducedMotion of ['no-preference', 'reduce']) {
        const mobile = width < 900;
        const context = await browser.newContext({ viewport: { width, height: 874 },
          isMobile: mobile, hasTouch: mobile, reducedMotion, serviceWorkers: 'block' });
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await bezSite(page);
        try {
          await page.goto('file://' + path.join(root, 'index.html'));
          await page.waitForFunction(() => window.Etalon?.app);
          // This test exercises local navigation, not Supabase authentication.
          await page.evaluate(() => {
            Etalon.ucet.mam = () => true;
            Etalon.app.jdi('prehled');
          });
          await page.waitForTimeout(350);
          if (mobile) {
            const cdp = await context.newCDPSession(page);
            const before = await geometry(page);
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: before.x, y: before.y }] });
            await page.waitForTimeout(35);
            const pressed = await geometry(page);
            for (const axis of ['x', 'y', 'dockX', 'dockY', 'dockWidth']) {
              assert(Math.abs(pressed[axis] - before[axis]) < 1, 'Press moved the navigation target: ' + axis);
            }
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            await page.waitForFunction(() => location.hash === '#nabidka');
            const opened = await geometry(page);
            assert(Math.abs(opened.dockX - before.dockX) < 1 && Math.abs(opened.dockY - before.dockY) < 1,
              'Opening the menu moved the persistent panel');
            for (let i = 0; i < 6; i++) {
              await page.touchscreen.tap(before.x, before.y);
              assert.equal(await route(page), i % 2 ? 'nabidka' : 'prehled', 'Rapid tap was lost or duplicated');
              await page.waitForTimeout(35);
            }
            await page.waitForTimeout(350);
            const stable = await geometry(page);
            assert(Math.abs(stable.x - before.x) < 1 && Math.abs(stable.y - before.y) < 1,
              'The settled menu target drifted');
            await cdp.send('Input.synthesizePinchGesture', {
              x: width / 2, y: 350, scaleFactor: 1.8, relativeSpeed: 800, gestureSourceType: 'touch'
            });
            await cdp.send('Input.synthesizeScrollGesture', {
              x: width / 2, y: 650, yDistance: -300, speed: 600, gestureSourceType: 'touch'
            });
            const viewport = await page.evaluate(() => ({ scale: visualViewport.scale,
              x: scrollX, y: scrollY, offsetX: visualViewport.offsetLeft,
              scroll: document.querySelector('.view.on .stage').scrollTop }));
            assert.equal(viewport.scale, 1, 'Pinch changed the application scale');
            assert.equal(viewport.x, 0);
            assert.equal(viewport.y, 0);
            assert.equal(viewport.offsetX, 0);
            assert(viewport.scroll > 50, 'The viewport lock disabled content scrolling');
            await cdp.detach();
          } else {
            await page.evaluate(() => Etalon.app.jdi('nabidka'));
          }
          await page.waitForTimeout(350);
          const content = await page.evaluate(() => {
            const stage = document.querySelector('.view.on .stage');
            const s = getComputedStyle(stage);
            return { opacity: Number(s.opacity), transform: s.transform, width: stage.scrollWidth - stage.clientWidth };
          });
          assert.equal(content.opacity, 1, 'Interrupted transition left the content faded');
          assert(['none', 'matrix(1, 0, 0, 1, 0, 0)'].includes(content.transform), 'Interrupted transition left the content displaced');
          assert(content.width <= 1, 'Menu overflows horizontally');
          const jobs = page.locator('.view.on .mods [data-go="zakazky"]');
          await jobs.focus();
          await page.keyboard.press('Enter');
          assert.equal(await route(page), 'zakazky');
          await page.waitForTimeout(350);
          assert.deepEqual(errors, []);
          results.push({ width, reducedMotion, pointerStable: mobile, keyboardRoute: 'zakazky' });
        } finally {
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
  }
  if (process.env.PAPAYAI_MENU_MOTION_REPORT) {
    fs.writeFileSync(process.env.PAPAYAI_MENU_MOTION_REPORT, JSON.stringify({ results }, null, 2));
  }
  console.log(JSON.stringify({ cases: results, failures: [] }, null, 2));
})().catch(error => { console.error(error); process.exitCode = 1; });
