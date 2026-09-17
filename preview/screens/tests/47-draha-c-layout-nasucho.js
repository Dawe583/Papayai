'use strict';

const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node22/lib/node_modules/playwright');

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
          measured[width][view] = await page.locator('.view.on ' + selector).evaluate(el => el.getBoundingClientRect().height);
        }
        await page.close();
      }
      if (measured[402].vyhled !== measured[1440].vyhled) failures.push(skin + ': Runway status ' + measured[402].vyhled + ' != ' + measured[1440].vyhled);
      if (measured[402].data !== measured[1440].data) failures.push(skin + ': Data backup status ' + measured[402].data + ' != ' + measured[1440].data);
    }
    assert.deepEqual(failures, [], 'screen-specific device parity regressions');
    console.log('Dráha C: Runway and Data alert geometry passed in both skins.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
