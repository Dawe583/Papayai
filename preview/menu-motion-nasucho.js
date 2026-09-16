/* Real-time menu motion regression. No animation finishing or CSS overrides.
   Isolated file browser with blocked network and empty operational data. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node22/lib/node_modules/playwright');
const { bezSite } = require('./sit');
const root = path.resolve(process.env.PAPAYAI_OUT || path.join(__dirname, '..'));
const menu = '.view[data-view="nabidka"]';
const results = [];
const failures = [];
function check(ok, tag, detail) { if (!ok) failures.push({ tag, detail }); }
async function snapshot(page) {
  return page.evaluate(() => {
    const state = el => {
      const s = getComputedStyle(el), r = el.getBoundingClientRect();
      return { tag: el.tagName, cls: el.className, opacity: s.opacity, visibility: s.visibility,
        display: s.display, transform: s.transform, translate: s.translate, scale: s.scale,
        background: s.backgroundColor, shadow: s.boxShadow, outline: s.outlineStyle,
        inline: el.getAttribute('style'), width: r.width, height: r.height };
    };
    const view = document.querySelector('.view.on:not(.odchazi):not(.odchazi-zpet)');
    const stage = view?.querySelector('.stage');
    return { route: view?.dataset.view, hidden: document.hidden, rootClass: document.documentElement.className,
      sampledAt: performance.now(), on: [...document.querySelectorAll('.view.on')].map(el => el.dataset.view),
      stages: stage ? [view, view.querySelector('.screen'), stage, ...stage.querySelectorAll('.console-main,.mods,.mod,.q-polozka')].filter(Boolean).map(state) : [],
      pending: [...document.querySelectorAll('.stisk,.fx-wave,.fx-wave-host')].map(el => ({ cls: el.className, route: el.closest('.view')?.dataset.view })),
      animations: document.getAnimations().filter(a => a.effect?.target?.closest?.('.view.on')).map(a => ({
        name: a.animationName || a.transitionProperty || 'WAAPI', target: a.effect.target.className,
        state: a.playState, pending: a.pending, currentTime: a.currentTime, startTime: a.startTime,
        duration: a.effect.getTiming().duration, iterations: a.effect.getTiming().iterations })),
      focus: { route: document.activeElement?.dataset.go, cls: document.activeElement?.className,
        visible: !!document.activeElement?.getBoundingClientRect().width }
    };
  });
}
function restingTransform(value) {
  // A zero-tilt reflector retains perspective(900px). It is structural,
  // not a stuck animation, and does not move its flat hit target.
  return ['none', 'matrix(1, 0, 0, 1, 0, 0)',
    'matrix3d(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, -0.00111111, 0, 0, 0, 1)'].includes(value);
}
function settled(s, route, tag) {
  check(s.route === route && s.on.length === 1, tag + '/route', s);
  check(s.stages.length >= 3 && s.stages.every(x => Number(x.opacity) >= .99 && x.visibility === 'visible' && x.display !== 'none'), tag + '/visible', { stages: s.stages, hidden: s.hidden, rootClass: s.rootClass, animations: s.animations });
  check(s.stages.every(x => restingTransform(x.transform) && ['none', '0px', '0px 0px'].includes(x.translate) && ['none', '1', '1 1'].includes(x.scale)), tag + '/transform', s.stages.filter(x => !restingTransform(x.transform) || x.translate !== 'none' || x.scale !== 'none'));
  check(s.pending.length === 0, tag + '/press-cleanup', s.pending);
}
async function go(page, route, delay = 650) {
  await page.evaluate(route => Etalon.app.jdi(route), route);
  await page.waitForTimeout(delay);
}
async function point(page, locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('No pointer target box');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  return box;
}
(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
  try {
    for (const [width, height] of [[402, 874], [1440, 900]]) {
      for (const reducedMotion of ['no-preference', 'reduce']) {
        const tag = width + 'x' + height + '/' + reducedMotion;
        const context = await browser.newContext({ viewport: { width, height }, reducedMotion, serviceWorkers: 'block' });
        const page = await context.newPage();
        page.setDefaultTimeout(3500);
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
        await bezSite(page);
        const key = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8').match(/var KLIC = '([^']+)'/)[1];
        await page.addInitScript(key => localStorage.setItem(key + '-zarizeni', JSON.stringify({ skin: 'skin-den', plochy: true, uvidel: true })), key);
        try {
          await page.goto('file://' + path.join(root, 'index.html'), { waitUntil: 'domcontentloaded' });
          await page.waitForFunction(() => window.Etalon?.app && Etalon.premium);
          await page.evaluate(() => document.getElementById('zamek')?.click());
          await go(page, 'vyhled');
          const dockSelection = await page.evaluate(() => {
            const active = document.querySelector('.view.on .dock .slot.on');
            const style = active && getComputedStyle(active);
            const before = active && getComputedStyle(active, '::before');
            return { found: !!active, background: style?.backgroundColor, image: style?.backgroundImage,
              shadow: style?.boxShadow, before: before?.content };
          });
          check(dockSelection.found && dockSelection.background !== 'rgba(0, 0, 0, 0)' &&
            dockSelection.image === 'none' && dockSelection.shadow === 'none' && dockSelection.before === 'none',
            tag + '/dock-selection-is-one-flat-full-tile', dockSelection);
          await go(page, 'prehled');
          const timeline = await page.evaluate(async () => {
            Etalon.app.jdi('nabidka');
            const frames = [], start = performance.now();
            while (performance.now() - start < 850) {
              const view = document.querySelector('.view[data-view="nabidka"]');
              const els = [view, view.querySelector('.stage'), view.querySelector('.console-main'), ...view.querySelectorAll('.mods .mod')].filter(Boolean);
              frames.push({ t: Math.round(performance.now() - start), elements: els.map(el => {
                const s = getComputedStyle(el);
                const r = el.getBoundingClientRect();
                return { cls: el.className, opacity: s.opacity, transform: s.transform, translate: s.translate,
                  rect: { x: r.x, y: r.y, width: r.width, height: r.height }, animator: el.dataset.animator || '',
                  animations: el.getAnimations().map(a => ({ name: a.animationName || a.transitionProperty || 'WAAPI', state: a.playState })) };
              }) });
              await new Promise(requestAnimationFrame);
            }
            return frames;
          });
          settled(await snapshot(page), 'nabidka', tag + '/entry');
          const observed = timeline.some(f => f.t >= 50 && f.elements.some(e => !restingTransform(e.transform) || Number(e.opacity) < .99));
          const rowMotion = timeline.some(f => f.t >= 50 && f.elements.some(e => /(^|\s)mod(\s|$)/.test(e.cls) && (!restingTransform(e.transform) || Number(e.opacity) < .99)));
          check(reducedMotion === 'reduce' || observed, tag + '/normal-motion-present', timeline);
          check(!rowMotion, tag + '/menu-rows-do-not-redraw', timeline.filter(f => f.t >= 50 && f.elements.some(e => /(^|\s)mod(\s|$)/.test(e.cls) && (!restingTransform(e.transform) || Number(e.opacity) < .99))));
          check(reducedMotion !== 'reduce' || !observed, tag + '/reduced-motion-settled-by-50ms', timeline.filter(f => f.t >= 50 && f.elements.some(e => !restingTransform(e.transform) || Number(e.opacity) < .99)));
          if (width < 900) {
            const launcher = page.locator(menu + ' .menu-spoustec');
            check(await launcher.getAttribute('aria-expanded') === 'true', tag + '/launcher-expanded', await snapshot(page));
            check(await launcher.getAttribute('aria-label') === 'Close workspace menu', tag + '/launcher-close-label', await snapshot(page));
          }
          await page.keyboard.press('Escape');
          await page.waitForTimeout(650);
          const escapeFocus = await page.evaluate(() => ({ route: document.querySelector('.view.on')?.dataset.view,
            launcher: document.activeElement?.matches('.menu-spoustec'),
            module: document.activeElement?.dataset.go,
            tag: document.activeElement?.tagName }));
          check(escapeFocus.route === 'prehled', tag + '/escape-route', escapeFocus);
          check(width < 900 ? escapeFocus.launcher : escapeFocus.module === 'prehled', tag + '/escape-focus-return', escapeFocus);
          await go(page, 'nabidka');
          const routes = await page.locator(menu + ' .mods .mod').evaluateAll(els => els.map(el => el.dataset.go));
          check(routes.length === 16 && new Set(routes).size === routes.length, tag + '/route-inventory', routes);
          const row = page.locator(menu + ' .mods .mod').first();
          const face = row.locator('.q-polozka');
          const engines = await page.evaluate(() => ({
            panel: document.querySelector('.view.on .console-main')?.dataset.animator,
            indicators: document.querySelectorAll('.view.on .menu-vyber').length
          }));
          check(reducedMotion === 'reduce' || engines.panel === 'motion', tag + '/motion-panel-runtime', engines);
          check(engines.indicators === 0, tag + '/no-separate-selection-indicator', engines);
          const redrawnSelection = await page.evaluate(async () => {
            const mods = document.querySelector('.view.on .mods');
            delete mods.dataset.slozeno;
            Etalon.app.prekresli();
            await new Promise(resolve => requestAnimationFrame(resolve));
            const current = document.querySelector('.view.on .mod.je-aktualni');
            const face = current?.querySelector('.q-polozka');
            const style = face && getComputedStyle(face);
            return { current: current?.dataset.go, aria: current?.getAttribute('aria-current'),
              background: style?.backgroundColor, shadow: style?.boxShadow };
          });
          check(!!redrawnSelection.current && redrawnSelection.aria === 'location' &&
            redrawnSelection.background !== 'rgba(0, 0, 0, 0)' && redrawnSelection.shadow === 'none',
            tag + '/selection-survives-live-redraw', redrawnSelection);
          await page.mouse.move(1, 1);
          const idle = await face.evaluate(el => ({ transform: getComputedStyle(el).transform, background: getComputedStyle(el).backgroundColor }));
          await point(page, row);
          await page.waitForTimeout(200);
          const hover = await snapshot(page);
          await page.mouse.down();
          await page.waitForTimeout(130);
          const pressed = await snapshot(page);
          check(pressed.pending.some(x => /stisk/.test(x.cls)), tag + '/pointer-feedback', pressed);
          const innerTranslate = await face.evaluate(el => getComputedStyle(el).translate);
          check(['none', '0px', '0px 0px'].includes(innerTranslate), tag + '/single-press-owner', innerTranslate);
          await page.mouse.move(1, 1, { steps: 8 });
          await page.mouse.up();
          await page.waitForTimeout(650);
          const released = await snapshot(page);
          settled(released, 'nabidka', tag + '/drag-out');
          const reset = await face.evaluate(el => ({ transform: getComputedStyle(el).transform, background: getComputedStyle(el).backgroundColor }));
          check(JSON.stringify(reset) === JSON.stringify(idle), tag + '/hover-reset', { idle, reset });
          await go(page, 'nabidka');
          await page.locator(menu + ' .mods [data-go="' + routes[0] + '"]').click();
          const quietExit = await page.evaluate(() => {
            const oldMenu = document.querySelector('.view[data-view="nabidka"]');
            const dock = document.querySelector('.view.on .dock');
            return { active: [...document.querySelectorAll('.view.on')].map(x => x.dataset.view),
              oldClasses: oldMenu.className,
              oldAnimations: oldMenu.getAnimations({ subtree: true }).length,
              dockAnimations: dock ? [...dock.querySelectorAll('.slot')].reduce((n, slot) => n + slot.getAnimations({ subtree: true }).length, 0) : 0 };
          });
          check(quietExit.active.length === 1 && quietExit.active[0] === routes[0], tag + '/quiet-exit-route', quietExit);
          check(!/odchazi/.test(quietExit.oldClasses) && quietExit.oldAnimations === 0, tag + '/menu-does-not-slide-on-choice', quietExit);
          check(quietExit.dockAnimations === 0, tag + '/dock-does-not-shift-on-choice', quietExit);
          const navigated = [];
          for (const route of routes) {
            await go(page, 'nabidka');
            await page.locator(menu + ' .mods [data-go="' + route + '"]').click();
            await page.mouse.move(1, 1);
            await page.waitForTimeout(650);
            settled(await snapshot(page), route, tag + '/pointer/' + route);
            navigated.push(route);
          }
          await go(page, 'nabidka');
          await row.focus();
          await page.keyboard.press('Tab');
          check(await page.evaluate(() => document.activeElement?.dataset.go) === routes[1], tag + '/tab-forward', await snapshot(page));
          await page.keyboard.press('Shift+Tab');
          check(await page.evaluate(() => document.activeElement?.dataset.go) === routes[0], tag + '/tab-back', await snapshot(page));
          const keyboard = [];
          for (const [i, route] of routes.entries()) {
            await go(page, 'nabidka');
            const target = page.locator(menu + ' .mods [data-go="' + route + '"]');
            await target.focus();
            check(await target.evaluate(el => getComputedStyle(el).outlineStyle === 'solid'), tag + '/focus-ring/' + route, await snapshot(page));
            await page.keyboard.press(i % 2 ? 'Space' : 'Enter');
            await page.waitForTimeout(650);
            const s = await snapshot(page);
            settled(s, route, tag + '/keyboard/' + route);
            check(s.focus.visible, tag + '/focus-visible/' + route, s.focus);
            keyboard.push({ route, key: i % 2 ? 'Space' : 'Enter' });
          }
          // Raw pointer input skips Playwright's stability wait so route arrivals overlap.
          await go(page, 'nabidka');
          const rapid = [];
          await page.evaluate(() => {
            window.__menuPointerTrace = [];
            for (const type of ['pointerdown', 'pointerup', 'click']) {
              document.addEventListener(type, e => {
                const target = e.target.closest('[data-go]');
                window.__menuPointerTrace.push({ type, route: target?.dataset.go,
                  view: e.target.closest('.view')?.dataset.view, x: e.clientX, y: e.clientY,
                  time: performance.now() });
              }, true);
            }
          });
          for (const route of routes.slice(0, 8)) {
            await go(page, 'nabidka', 25);
            await point(page, page.locator(menu + ' .mods [data-go="' + route + '"]'));
            await page.mouse.down();
            await page.mouse.up();
            await page.waitForTimeout(25);
            rapid.push(await page.evaluate(expected => ({ expected, hash: location.hash,
              events: window.__menuPointerTrace.splice(0) }), route));
          }
          check(rapid.every(x => x.hash === '#' + x.expected), tag + '/rapid-pointer', rapid);
          await go(page, 'nabidka');
          await page.mouse.move(1, 1);
          settled(await snapshot(page), 'nabidka', tag + '/rapid-settled');
          // Repeated same-task switches expose stale exit callbacks on returning views.
          const burstEndedAt = await page.evaluate(routes => {
            for (const route of routes) { Etalon.app.jdi(route); Etalon.app.jdi('nabidka'); }
            return performance.now();
          }, routes);
          await page.waitForTimeout(850);
          const final = await snapshot(page);
          final.burstElapsed = final.sampledAt - burstEndedAt;
          settled(final, 'nabidka', tag + '/burst-settled');
          check(errors.length === 0, tag + '/console', errors);
          results.push({ tag, observed, timeline, idle, hover, pressed, released, navigated, keyboard, rapid, final, errors });
        } catch (error) {
          failures.push({ tag: tag + '/harness', detail: error.stack });
        } finally { await context.close(); }
      }
    }
  } finally { await browser.close(); }
  const report = { results, failures };
  if (process.env.PAPAYAI_MENU_MOTION_REPORT) fs.writeFileSync(process.env.PAPAYAI_MENU_MOTION_REPORT, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ cases: results.map(x => ({ tag: x.tag, motionObserved: x.observed, pointerRoutes: x.navigated.length, keyboardRoutes: x.keyboard.length })), failures }, null, 2));
  process.exitCode = failures.length ? 1 : 0;
})().catch(error => { console.error(error); process.exitCode = 1; });
