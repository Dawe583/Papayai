'use strict';

const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const preview = path.resolve(__dirname, '..', '..');
const root = path.resolve(preview, '..');
const appUrl = 'file://' + path.join(root, 'index.html');

function sourceStyles(file) {
  const source = fs.readFileSync(path.join(preview, 'screens', file), 'utf8');
  return [...source.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(match => match[1]).join('\n');
}

function dataFactory() {
  const source = fs.readFileSync(path.join(preview, 'projdi.js'), 'utf8');
  const start = source.indexOf('function vyrobData(vstup) {');
  let depth = 0;
  let end = -1;
  for (let i = source.indexOf('{', start); i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) { end = i + 1; break; }
  }
  return new Function('return (' + source.slice(start, end) + ')')();
}

(async () => {
  const dataSource = fs.readFileSync(path.join(preview, 'data.js'), 'utf8');
  const key = (dataSource.match(/var KLIC = '([^']+)'/) || [])[1];
  const version = Number((dataSource.match(/var VERZE = (\d+)/) || [])[1]);
  const styles = ['23-vyhled.html', '22-data.html'].map(sourceStyles).join('\n');
  const failures = [];
  const browser = await chromium.launch({ headless: true });
  try {
    for (const skin of ['den', 'noc']) {
      const measured = {};
      for (const [width, height] of [[402, 874], [1440, 900]]) {
        const page = await browser.newPage({ viewport: { width, height } });
        await page.addInitScript(dataFactory(), { klic: key, verze: version });
        await page.goto(appUrl);
        await page.waitForFunction(() => window.Etalon && window.Etalon.app);
        await page.addStyleTag({ content: styles });
        await page.evaluate(value => {
          document.body.className = 'app skin-' + value + ' plochy';
          const lock = document.getElementById('zamek');
          if (lock) lock.classList.remove('on');
        }, skin);

        measured[width] = {};
        for (const [view, selector] of [['vyhled', '[data-p="diraStav"]'], ['data', '[data-p="zalohaStav"]']]) {
          await page.evaluate(name => window.Etalon.app.jdi(name), view);
          await page.waitForTimeout(650);
          const measurement = await page.locator('.view.on ' + selector).evaluate(el => {
            const text = el.querySelector('.telo');
            const range = document.createRange();
            if (text) range.selectNodeContents(text);
            return { height: el.getBoundingClientRect().height, scrollHeight: el.scrollHeight,
              clientHeight: el.clientHeight, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth,
              textScrollHeight: text ? text.scrollHeight : 0, textClientHeight: text ? text.clientHeight : 0,
              textScrollWidth: text ? text.scrollWidth : 0, textClientWidth: text ? text.clientWidth : 0,
              textLines: text ? range.getClientRects().length : 0 };
          });
          measured[width][view] = measurement;
        }
        await page.close();
      }
      for (const width of [402, 1440]) {
        for (const view of ['vyhled', 'data']) {
          const status = measured[width][view];
          if (status.height < 70) failures.push(skin + ' ' + width + ' ' + view + ': status is below its 70px minimum');
          if (status.scrollHeight > status.clientHeight || status.scrollWidth > status.clientWidth ||
              status.textScrollHeight > status.textClientHeight || status.textScrollWidth > status.textClientWidth)
            failures.push(skin + ' ' + width + ' ' + view + ': status text is clipped (' + status.textLines + ' lines)');
        }
      }
    }
    assert.deepEqual(failures, [], 'Runway and Data status minimum-height or clipping regressions');
    console.log('Dráha C: Runway and Data status minimum height and text fit passed in both skins.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
