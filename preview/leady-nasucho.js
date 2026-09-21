'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node22/lib/node_modules/playwright');
const { bezSite } = require('./sit');
const root = path.resolve(process.env.PAPAYAI_OUT || path.join(__dirname, '..'));

(async () => {
  const browser = await chromium.launch({ headless: true,
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
  try {
    for (const width of [402, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 874 } });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await bezSite(page);
      await page.goto('file://' + path.join(root, 'index.html'));
      await page.waitForFunction(() => window.Etalon?.app);
      // Technical IDs and hostile markup, no fabricated business identities or contacts.
      await page.evaluate(() => {
        Etalon.ucet.mam = () => true;
        Etalon.data.db.li_companies = [];
        Etalon.data.db.li_leads = Array.from({ length: 51 }, (_, i) => ({
          id: 'probe-' + i, stage: 'NEW', data: { contacts: i === 50 ? {
            emails: ['<b data-injected>unsafe</b>'], phones: [], websites: [], addresses: [], people: []
          } : {} }
        }));
        Etalon.app.jdi('automation-leads');
      });
      await page.waitForFunction(() => document.querySelector('.view.on [data-p="filtryStav"]').textContent.includes('51'));
      const own = page.locator('.view.on [data-p="mujSeznam"]');
      assert.equal(await own.locator('[data-radek]').count(), 50);
      assert.equal(await page.locator('.view.on.rozbite').count(), 0, 'A populated canonical source must render without remote connection metadata');
      await own.locator('[data-akce="viceLeadu"]').click();
      assert.equal(await own.locator('[data-radek]').count(), 51);
      const last = own.locator('[data-radek="li_leads:probe-50"]');
      await last.locator('summary').click();
      assert.equal(await last.locator('details').evaluate(el => el.open), true);
      assert((await last.innerText()).includes('<b data-injected>unsafe</b>'));
      assert.equal(await page.locator('[data-injected]').count(), 0, 'Contact values are text, never markup');
      const layout = await last.evaluate(row => {
        const body = row.querySelector('.telo').getBoundingClientRect();
        const bounds = row.getBoundingClientRect();
        return { width: body.width, rowWidth: bounds.width, outside: [...row.querySelectorAll('button')].some(button => {
          const r = button.getBoundingClientRect(); return r.left < bounds.left - 1 || r.right > bounds.right + 1;
        }) };
      });
      assert(layout.width >= layout.rowWidth - 32 && !layout.outside, 'Actions must not squeeze contacts out of their row');
      // A sync update must bypass the remote response cache and update stage counts.
      await page.evaluate(() => {
        Etalon.data.db.li_leads[50].stage = 'REPLIED';
        Etalon.app.jdi('prehled');
        Etalon.app.jdi('automation-leads');
      });
      await page.waitForSelector('.view.on [data-akce="filtr"][data-id="REPLIED"]');
      await page.locator('.view.on [data-akce="filtr"][data-id="REPLIED"]').click();
      assert.equal(await page.locator('.view.on [data-p="seznam"] .q-polozka').count(), 1);
      await page.evaluate(() => {
        const D = Etalon.data;
        D.zmen(db => {
          db.li_leads[0].data.hunter = {
            source: 'hlidac', source_id: 'probe-hunter', source_url: '',
            observed_at: D.den(D.dnes()), nadpis: 'li_leads', veta: 'data.hunter', castka: 0, do: null
          };
        });
      });
      assert.deepEqual(await page.evaluate(() => Etalon.zvenku.nalezy().map(n => n.id)), ['probe-hunter'],
        'A synchronized Hunter publication must reach the app without a static deployment');
      await page.evaluate(() => Etalon.app.jdi('radar'));
      assert((await page.locator('.view.on').innerText()).includes('li_leads'),
        'Radar must display the canonical finding');
      await page.evaluate(() => Etalon.data.zmen(db => { db.li_leads[0].stage = 'CLOSED'; }));
      assert.deepEqual(await page.evaluate(() => Etalon.zvenku.nalezy()), [],
        'Closing a finding must remove it from the live feed');
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
  console.log('Leads: complete paging, fresh stage counts, escaped contacts and readable row geometry passed at 402 and 1440.');
})().catch(error => { console.error(error); process.exitCode = 1; });
