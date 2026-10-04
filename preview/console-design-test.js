/* Navigation geometry and focus, with empty data and no network.
   --source replaces only the bundled console layer in place, preserving cascade
   order while the integrator owns build.py and the generated output. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');
const root = path.resolve(__dirname, '..');
if (process.argv.includes('--static')) {
  const consoleCss = fs.readFileSync(path.join(__dirname, 'console.css'), 'utf8');
  const crm = fs.readFileSync(path.join(__dirname, 'crm-console.css'), 'utf8');
  const premium = fs.readFileSync(path.join(__dirname, 'premium.css'), 'utf8');
  assert.match(consoleCss, /\.skin-noc \.s-leads \.row \.k \{ color:\s*var\(--neu-ink\)/,
    'lead text must use the D60 night-skin ink token');
  assert.match(crm, /\.crm-panel \.crm-contact-actions \{ gap:\s*var\(--s2\)/,
    'CRM contact action gap must retain the measured 16px threshold');
  assert.match(crm, /\.screen \.stage\.crm-shell\s*\{[^}]*gap:\s*var\(--s3\)/s,
    'CRM chassis gap must use the approved 24px spacing token');
  assert.match(crm, /border-left:\s*1px solid var\(--mat-separator\)/,
    'CRM metric separator must use the D60 material token');
  assert.match(crm, /\.crm-shell input,[^{]+\{[^}]*border:\s*1px solid var\(--neu-ink-3\);/s,
    'CRM field boundaries must use the D60 ink token with at least 3:1 contrast');
  assert.match(crm, /border-bottom:\s*1px solid var\(--mat-separator\)/,
    'CRM table separators must use the D60 material token');
  assert.match(premium, /--fx-hairline:\s*var\(--lg-regular-label\)/,
    'premium hairline must use the D60 glass-edge token');
  assert.doesNotMatch(premium, /rgba\(44,\s*58,\s*72,\s*\.17\)|rgba\(225,\s*236,\s*247,\s*\.15\)/,
    'premium layer must not retain the D55 light or dark hairline colors');
  console.log('static: CRM spacing and D60 color tokens pass');
  process.exit(0);
}
const out = path.resolve(process.env.ETALON_OUT || path.join(root, 'scratchpad/prime-design-nav'));
const source = process.argv.includes('--source');
const phase = source ? 'source' : 'built';
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true });
  const failures = [], measurements = [], errors = [];
  function check(ok, message) { if (!ok) failures.push(message); }
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    await bezSite(page);
    page.on('pageerror', error => errors.push(error.message));
    const key = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8').match(/var KLIC = '([^']+)'/)[1];
    await page.addInitScript(key => {
      localStorage.setItem(key + '-zarizeni', JSON.stringify({ skin: 'skin-den', uvidel: true }));
    }, key);
    await page.goto('file://' + path.join(root, 'index.html'));
    await page.waitForFunction(() => window.Etalon && Etalon.app);
    await page.evaluate(() => document.getElementById('zamek')?.click());
    if (source) {
      const css = fs.readFileSync(path.join(__dirname, 'console.css'), 'utf8');
      // Removal matters: appending new CSS cannot undo a deleted outline:0.
      const replaced = await page.evaluate(css => {
        const start = 'body.app { --bok-sirka:0px;';
        const end = 'body {\n  --chart-paper:';
        for (const style of document.querySelectorAll('style')) {
          const text = style.textContent, a = text.indexOf(start), b = text.indexOf(end, a);
          if (a >= 0 && b > a) {
            style.textContent = text.slice(0, a) + css + '\n' + text.slice(b);
            return true;
          }
        }
        return false;
      }, css);
      assert(replaced, 'Bundled console layer boundaries must exist');
    }
    async function settle() {
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await page.locator('.view.on').evaluate(view => Promise.allSettled(view.getAnimations({ subtree: true })
        .filter(animation => Number.isFinite(animation.effect.getComputedTiming().endTime))
        .map(animation => animation.finished)));
    }
    async function open(width, height, view, skin) {
      await page.setViewportSize({ width, height });
      await settle();
      await page.evaluate(({ view, skin }) => {
        document.body.classList.remove('skin-den', 'skin-noc');
        document.body.classList.add('skin-' + skin);
        Etalon.app.jdi(view);
      }, { view, skin });
      await settle();
    }
    for (const skin of ['den', 'noc']) {
      for (const width of [320, 375, 402, 899, 900, 1024, 1279, 1280, 1440, 1920]) {
        await open(width, width === 900 ? 600 : 874, 'zakazky', skin);
        const active = page.locator('.view.on .dock .slot[aria-current="page"]').first();
        await page.keyboard.press('Tab');
        await active.focus();
        await settle();
        const m = await page.evaluate(() => {
          const q = selector => document.querySelector('.view.on ' + selector);
          const dock = q('.dock').getBoundingClientRect();
          const stage = q('.stage').getBoundingClientRect();
          const selected = q('.dock .slot[aria-current="page"]');
          const s = getComputedStyle(selected), label = getComputedStyle(selected.querySelector('.nm'));
          const rows = [...document.querySelectorAll('.view.on .dock .slot')]
            .filter(el => el.getBoundingClientRect().height > 0);
          return { width: innerWidth, dockRight: dock.right, stageLeft: stage.left,
            rowHeights: rows.map(el => el.getBoundingClientRect().height),
            font: label.fontSize, lineHeight: label.lineHeight,
            focusTop: selected.getBoundingClientRect().top - dock.top,
            focusBottom: dock.bottom - selected.getBoundingClientRect().bottom,
            focusVisible: selected.matches(':focus-visible'), outlineWidth: parseFloat(s.outlineWidth),
            outlineStyle: s.outlineStyle,
            pageWidth: document.documentElement.scrollWidth };
        });
        measurements.push({ skin, ...m });
        const name = skin + ' ' + width;
        check(m.focusVisible && m.outlineWidth >= 2 && m.outlineStyle !== 'none', name + ': active navigation must show keyboard focus');
        check(m.rowHeights.every(height => height >= 44), name + ': navigation hit targets must be >=44px');
        check(m.pageWidth <= width, name + ': no viewport-wide horizontal scroll');
        if (width >= 900) {
          check(m.focusTop >= 4 && m.focusBottom >= 4, name + ': rail must not clip active focus ring');
          check(Math.abs(m.dockRight - m.stageLeft) <= 1, name + ': rail edge must match stage origin');
          check(m.font === '13px' && m.lineHeight === '20px', name + ': desktop navigation type must stay 13/20px');
        }
        if ([402, 1024, 1440].includes(width)) {
          await page.screenshot({ path: path.join(out, phase + '-' + skin + '-' + width + '.png') });
        }
        if (width >= 900) {
          await page.keyboard.press('ArrowDown');
          check(await page.evaluate(() => document.activeElement?.matches('.view.on .dock .slot')), name + ': arrow navigation must retain focus in rail');
          await page.keyboard.press('End');
          await settle();
          const end = await page.evaluate(() => {
            const el = document.activeElement, r = el.getBoundingClientRect();
            return { inRail: el.matches('.view.on .dock .slot'), top: r.top, bottom: r.bottom, height: innerHeight };
          });
          check(end.inRail && end.top >= 4 && end.bottom <= end.height - 4, name + ': final rail destination must remain reachable by keyboard ' + JSON.stringify(end));
        }
      }
    }
    // Simulated safe-area values exercise the shared CSS without device data.
    for (const [width, height, safe] of [[402, 874, [59, 0, 34, 0]], [874, 402, [0, 59, 21, 59]]]) {
      for (const view of ['zakazky', 'nabidka']) {
        await open(width, height, view, 'den');
        await page.evaluate(safe => ['t', 'r', 'b', 'l'].forEach((side, i) => {
          document.body.style.setProperty('--sa-' + side, safe[i] + 'px');
        }), safe);
        await settle();
        const m = await page.locator('.view.on .stage').evaluate(stage => {
          const s = getComputedStyle(stage), r = stage.getBoundingClientRect();
          const dock = stage.parentElement.querySelector('.dock').getBoundingClientRect();
          return { padding: [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].map(parseFloat),
            scrollBottom: parseFloat(s.scrollPaddingBottom), dockCover: r.bottom - dock.top };
        });
        measurements.push({ width, height, view, safe, ...m });
        check(m.padding[0] >= safe[0] + 20, width + ' ' + view + ': content clears top safe-area');
        check(m.padding[1] >= safe[1] + 16 && m.padding[3] >= safe[3] + 16, width + ' ' + view + ': content clears side safe-areas');
        check(m.padding[2] >= m.dockCover + 8 && m.scrollBottom >= m.dockCover + 8, width + ' ' + view + ': content and scroll inset clear floating dock');
        if (view === 'nabidka') {
          const last = page.locator('.view.on .mods .mod').last();
          await last.focus();
          await last.scrollIntoViewIfNeeded();
          await settle();
          const lastBox = await last.boundingBox();
          const dockBox = await page.locator('.view.on .dock').boundingBox();
          check(lastBox.y + lastBox.height <= dockBox.y - 2, width + ': final menu destination stays above dock');
        }
        await page.screenshot({ path: path.join(out, phase + '-safe-' + view + '-' + width + '.png') });
        await page.evaluate(() => ['t', 'r', 'b', 'l'].forEach(side => document.body.style.removeProperty('--sa-' + side)));
      }
    }
    await open(402, 874, 'zakazky', 'den');
    await page.locator('.view.on .medallion').click();
    check(await page.locator('.view.on').getAttribute('data-view') === 'nabidka', 'mobile launcher must open Menu');
    await page.emulateMedia({ forcedColors: 'active' });
    await open(1024, 768, 'zakazky', 'den');
    await page.keyboard.press('Tab');
    await page.locator('.view.on .dock .slot[aria-current="page"]').first().focus();
    const forced = await page.evaluate(() => ({ visible: document.activeElement.matches(':focus-visible'), style: getComputedStyle(document.activeElement).outlineStyle }));
    check(forced.visible && forced.style !== 'none', 'forced-colors keeps navigation focus');
    check(errors.length === 0, 'no page errors: ' + errors.join('; '));
    fs.writeFileSync(path.join(out, phase + '-measurements.json'), JSON.stringify({ measurements, failures, errors }, null, 2));
    for (const failure of failures) console.error('FAIL:', failure);
    console.log(phase + ': ' + measurements.length + ' measurements, ' + failures.length + ' failures, ' + errors.length + ' page errors');
    assert.equal(failures.length, 0, 'Navigation design regressions');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
