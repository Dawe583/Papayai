/* Browser contract for the shared RAM-only structural fixture. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node22/lib/node_modules/playwright');
const { bezSite } = require('./sit');
const root = path.resolve(process.env.PAPAYAI_OUT || path.join(__dirname, '..'));
const source = fs.readFileSync(path.join(__dirname, 'projdi.js'), 'utf8');
const slice = source.slice(source.indexOf('function vyrobData('), source.indexOf('async function nasadZkusebni'));
const fixtureText = slice.slice(0, slice.lastIndexOf('/**')).trim();
const fixture = new Function('return (' + fixtureText + ')')();
// Compare delivery to the unchanged pure factory, not to copied sample records.
const pureText = 'function(vstup) {' + fixtureText.slice(fixtureText.indexOf('function data(verze)'), fixtureText.lastIndexOf('}')) + '\nreturn data(vstup.verze); }';
const pure = new Function('return (' + pureText + ')')();
// Execute each real consumer extractor, not a rewritten approximation.
for (const file of ['stul.js', 'shoda.js', 'kompozice.js', 'mezery.js', 'pretek.js', 'skeu-test.js']) {
  const text = fs.readFileSync(path.join(__dirname, file), 'utf8');
  const name = file === 'skeu-test.js' ? 'fixture' : 'vyrizniVyrobData';
  const start = text.indexOf('function ' + name + '(');
  const end = text.indexOf('\n}', start) + 2;
  assert(start >= 0 && end > start, file + ': locate actual extractor');
  const extracted = require('node:vm').runInNewContext('(' + text.slice(start, end) + ')()',
    { fs, path, crypto, assert, __dirname, ZDROJ: __dirname });
  assert.equal(extracted.toString(), fixture.toString(), file + ': exact same shared fixture');
}

const dataSource = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8');
const klic = dataSource.match(/var KLIC\s*=\s*'([^']+)'/)[1];
const verze = Number(dataSource.match(/var VERZE\s*=\s*(\d+)/)[1]);
const html = fs.readFileSync(path.join(root, 'index.html'));
const hash = crypto.createHash('sha256').update(html).digest('hex');
const failures = [], results = [];
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const klientu of [6, 1000]) {
      const context = await browser.newContext({ serviceWorkers: 'block' });
      try {
        const page = await context.newPage();
        page.on('pageerror', e => failures.push(e.message));
        await bezSite(page);
        await page.addInitScript(() => {
          window.__fixtureWrites = [];
          const set = Storage.prototype.setItem;
          Storage.prototype.setItem = function(key, value) {
            window.__fixtureWrites.push({ key, business: /"(?:zakazky|klienti|platby|nabidky)"\s*:/.test(String(value)) });
            return set.call(this, key, value);
          };
          const put = IDBObjectStore.prototype.put, add = IDBObjectStore.prototype.add;
          for (const [name, fn] of [['put', put], ['add', add]]) IDBObjectStore.prototype[name] = function(value, ...args) {
            window.__fixtureWrites.push({ key: 'IDB:' + this.name, business: /"(?:zakazky|klienti|platby|nabidky)"\s*:/.test(JSON.stringify(value)) });
            return fn.call(this, value, ...args);
          };
        });
        await page.addInitScript(fixture, { klic, verze, klientu });
        const url = 'file://' + path.join(root, 'index.html');
        await page.route(url, route => route.fulfill({ contentType: 'text/html', body: html }));
        for (const reload of [false, true]) {
          if (reload) await page.reload(); else await page.goto(url);
          await page.waitForFunction(() => window.Etalon?.app);
          const expected = await page.evaluate(pure, { verze, klientu });
          const actual = await page.evaluate(key => ({ error: window.__osivo, db: Etalon.data.db,
            legacy: localStorage.getItem(key), writes: window.__fixtureWrites }), klic);
          const label = klientu + ' clients/' + (reload ? 'reload' : 'initial');
          try {
            assert.equal(actual.error, null, label + ': generator completed');
            assert.equal(actual.db.zakazky.length, klientu === 6 ? 16 : 1010, label + ': actual RAM jobs including scale branch');
            assert.equal(actual.db.klienti.length, klientu, label + ': actual RAM clients');
            for (const [key, value] of Object.entries(expected)) if (Array.isArray(value)) {
              assert.deepEqual(actual.db[key], value, label + ': exact collection shape ' + key);
            }
            assert.equal(actual.legacy, null, label + ': no legacy business archive');
            assert.deepEqual(actual.writes.filter(w => w.business || w.key.startsWith('IDB:')), [], label + ': no business writes to localStorage or IDB');
            results.push({ label, jobs: actual.db.zakazky.length, clients: actual.db.klienti.length, writes: actual.writes });
          } catch (e) { failures.push(e.message); }
        }
        await page.evaluate(() => Etalon.data.vycisti());
        await page.evaluate(fixture, { klic, verze, klientu });
        assert.equal(await page.evaluate(() => Etalon.data.db.klienti.length), klientu, 'late invocation imports synchronously');
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
  console.log(JSON.stringify({ hash, results, failures }, null, 2));
  assert.deepEqual(failures, []);
})().catch(e => { console.error(e); process.exitCode = 1; });
