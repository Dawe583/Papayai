/* Datová cesta bez sítě a bez provozních záznamů. Jen strukturální
   pole, číselné identifikátory a hodnoty názvů polí v paměti VM. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function prostredi() {
  const tables = new Map();
  const calls = [];
  let beforePost = null;
  let failPage = false;
  const ctx = {
    window: { Etalon: {}, addEventListener() {} },
    console: { error() {}, info() {} }, Date, AbortController,
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    navigator: { onLine: true }, location: { protocol: 'https:' },
    async fetch(raw, options) {
      const url = new URL(raw);
      const table = url.pathname.split('/').pop();
      calls.push({ table, method: options.method, url });
      let rows = tables.get(table) || [];
      if (options.method === 'POST') {
        const parsed = JSON.parse(options.body);
        const body = Array.isArray(parsed) ? parsed : [parsed];
        if (beforePost) { const hook = beforePost; beforePost = null; await hook(); }
        body.forEach(row => {
          rows = rows.filter(old => old.id !== row.id);
          rows.push({ ...row, zmeneno: new Date(0).toISOString() });
        });
        tables.set(table, rows);
        if (options.headers.Prefer === 'return=representation') return new Response(JSON.stringify(rows.filter(r => body.some(b => b.id === r.id))), {status:201});
        return new Response(null, { status: 201 });
      }
      if (options.method === 'PATCH') {
        if (url.searchParams.get('id').startsWith('eq.')) {
          const found = rows.filter(row => row.id === url.searchParams.get('id').slice(3) &&
            (!url.searchParams.get('zmeneno') || row.zmeneno === url.searchParams.get('zmeneno').slice(3)));
          found.forEach(row => Object.assign(row, JSON.parse(options.body)));
          return new Response(JSON.stringify(found), {status:200});
        }
        const ids = JSON.parse('[' + url.searchParams.get('id').slice(4, -1) + ']');
        rows.forEach(row => { if (ids.includes(row.id)) Object.assign(row, JSON.parse(options.body)); });
        return new Response(null, { status: 204 });
      }
      if (url.searchParams.get('id')?.startsWith('eq.')) rows = rows.filter(row => row.id === url.searchParams.get('id').slice(3));
      const offset = Number(url.searchParams.get('offset')) || 0;
      if (failPage && table === 'klienti' && offset > 0) return new Response('{}', { status: 500 });
      // Nižší serverový limit než požadovaných 200 ověřuje Content-Range.
      const take = Math.min(Number(url.searchParams.get('limit')) || 1000, 137);
      const page = rows.slice(offset, offset + take);
      return new Response(JSON.stringify(page), { headers: {
        'content-range': page.length ? offset + '-' + (offset + page.length - 1) + '/' + rows.length : '*/' + rows.length
      } });
    }
  };
  ctx.window.Etalon.ucet = {
    mam: () => true, token: () => 'token', klic: () => 'key',
    adresa: () => 'https://database.invalid', kdo: () => ({ uid: '' })
  };
  vm.createContext(ctx);
  for (const file of ['data.js', 'sklad.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, file), 'utf8'), ctx);
  const D = ctx.window.Etalon.data;
  D.skladZapis(new Date(0).toISOString(), '');
  return { D, S: ctx.window.Etalon.sklad, tables, calls,
    intercept: fn => { beforePost = fn; }, fail: value => { failPage = value; } };
}

(async () => {
  const { D, S, tables, intercept } = prostredi();
  assert.equal(D.MODULY.length, 15);
  assert.equal(new Set(D.MODULY.map(x => x.kam)).size, 15);
  assert(D.KOLEKCE_NAHORU.includes('aktivity'));
  assert(D.KOLEKCE_NAHORU.indexOf('aktivity') > D.KOLEKCE_NAHORU.indexOf('kontakty'));
  D.zmen(db => {
    db.klienti.push({ id: '1', web: 'Web', stitky: ['Label'] });
    db.kontakty.push({ id: '1', klient: '1', role: 'Role' });
    db.aktivity.push({ id: '1', klient: '1', kontakt: '1', text: 'Text', dalsiKrok: 'Next step' });
    db.seoData = { slova: [], audit: [], gsc: { radky: [] } };
  });
  assert.equal((await S.odesli()).zbylo, 0);
  assert.equal(tables.get('klienti')[0].web, 'Web');
  assert.equal(tables.get('aktivity')[0].dalsikrok, 'Next step');
  assert.equal(tables.get('seodata')[0].id, 'hlavni');
  D.zmen(db => { db.klienti = []; db.kontakty = []; db.aktivity = []; db.seoData = {}; }, true);
  assert.equal((await S.stahni(true)).veta, '');
  assert.equal(D.db.aktivity[0].dalsiKrok, 'Next step');
  assert.equal(D.db.klienti[0].web, 'Web');
  assert.equal(D.db.klienti[0].stitky[0], 'Label');
  assert.equal(D.db.kontakty[0].role, 'Role');
  assert(Array.isArray(D.db.seoData.gsc.radky));

  // Helper reads SQL columns directly, not the generic data extension.
  const li = prostredi();
  li.D.zmen(db => {
    db.li_accounts.push({ id: 'test-account', label: 'Test', segments: ['admin'], active: true,
      autopilot: false, data: { podpis: 'Test signature' } });
    db.li_jobs.push({ id: 'test-job', account: 'test-account', kind: 'message',
      lead_id: 'test-lead', status: 'navrh', payload: { text: 'Approved text' } });
  });
  assert.equal((await li.S.odesli()).zbylo, 0);
  assert.deepEqual(li.tables.get('li_accounts')[0].segments, ['admin']);
  assert.equal(li.tables.get('li_accounts')[0].data.podpis, 'Test signature');
  assert.equal(li.tables.get('li_jobs')[0].payload.text, 'Approved text');
  li.tables.get('li_accounts')[0].worker_status = 'online';
  li.tables.get('li_accounts')[0].owner_user_id = 'owner-id';
  li.tables.get('li_jobs')[0].last_error = 'Needs review';
  li.D.zmen(db => { db.li_accounts = []; db.li_jobs = []; }, true);
  assert.equal((await li.S.stahni(true)).veta, '');
  assert.equal(li.D.db.li_accounts[0].data.podpis, 'Test signature');
  assert.equal(li.D.db.li_accounts[0].worker_status, 'online');
  assert.equal(li.D.db.li_accounts[0].owner_user_id, 'owner-id');
  assert.equal(li.D.db.li_jobs[0].payload.text, 'Approved text');
  assert.equal(li.D.db.li_jobs[0].last_error, 'Needs review');
  li.D.zmen(db => { db.li_accounts[0].data.podpis = 'Updated signature'; });
  assert.equal((await li.S.odesli()).zbylo, 0);
  assert.equal(li.tables.get('li_accounts')[0].worker_status, 'online');
  assert.equal(li.tables.get('li_accounts')[0].owner_user_id, 'owner-id');
  li.tables.get('li_accounts')[0].worker_status = 'nahled';
  li.tables.get('li_accounts')[0].worker_seen_at = new Date(2000).toISOString();
  li.tables.get('li_accounts')[0].zmeneno = new Date(2000).toISOString();
  li.D.zmen(db => { db.li_accounts[0].data.podpis = 'Signature after heartbeat'; });
  assert.equal((await li.S.odesli()).zbylo, 0, 'heartbeat alone must not block editing a signature');
  assert.equal(li.tables.get('li_accounts')[0].data.podpis, 'Signature after heartbeat');
  assert.equal(li.tables.get('li_accounts')[0].worker_status, 'nahled');
  li.tables.get('li_accounts')[0].data.podpis = 'Concurrent signature';
  li.tables.get('li_accounts')[0].zmeneno = new Date(3000).toISOString();
  li.D.zmen(db => { db.li_accounts[0].data.podpis = 'Conflicting signature'; });
  assert.equal((await li.S.odesli()).zbylo, 1, 'real account edits must still conflict');
  assert.equal(li.tables.get('li_accounts')[0].data.podpis, 'Concurrent signature');
  // Resolve the deliberately queued conflict before testing the independent job race.
  li.tables.get('li_accounts')[0].data.podpis = 'Signature after heartbeat';
  li.tables.get('li_accounts')[0].zmeneno = new Date(2000).toISOString();
  assert.equal((await li.S.odesli()).zbylo, 0);
  li.tables.get('li_jobs')[0].status = 'done';
  li.tables.get('li_jobs')[0].zmeneno = new Date(1000).toISOString();
  li.D.zmen(db => { db.li_jobs[0].status = 'pending'; });
  assert.equal((await li.S.odesli()).zbylo, 1);
  assert.equal(li.tables.get('li_jobs')[0].status, 'done', 'stale UI must never requeue a delivered job');

  // Odpověď na první editaci nesmí vyhodit druhou editaci z fronty.
  D.zmen(db => { db.aktivity[0].text = 'Text 1'; });
  intercept(() => { D.zmen(db => { db.aktivity[0].text = 'Text 2'; }); });
  assert.equal((await S.odesli()).zbylo, 1);
  assert.equal(tables.get('aktivity')[0].text, 'Text 1');
  assert.equal((await S.odesli()).zbylo, 0);
  assert.equal(tables.get('aktivity')[0].text, 'Text 2');

  // Smazání nového záznamu během POST musí po jeho doběhnutí poslat PATCH.
  D.zmen(db => { db.aktivity.push({ id: '2', text: 'Text' }); });
  intercept(() => { D.zmen(db => { db.aktivity = db.aktivity.filter(x => x.id !== '2'); }); });
  assert.equal((await S.odesli()).zbylo, 1);
  assert.equal((await S.odesli()).zbylo, 0);
  assert.equal(tables.get('aktivity').find(x => x.id === '2').smazano, true);

  const rules = prostredi();
  rules.D.nastav('vypnutaPravidla', ['R5', 'TICHO', 'RUNWAY', 'ZALOHA']);
  assert.equal((await rules.S.odesli()).zbylo, 0);
  assert.deepEqual(rules.tables.get('firma')?.[0].data.vypnutaPravidla, ['R5', 'TICHO', 'RUNWAY', 'ZALOHA']);
  const fresh = prostredi();
  fresh.tables.set('firma', JSON.parse(JSON.stringify(rules.tables.get('firma'))));
  assert.equal((await fresh.S.stahni(true)).veta, '');
  assert.deepEqual(Array.from(fresh.D.db.nastaveni.vypnutaPravidla), ['R5', 'TICHO', 'RUNWAY', 'ZALOHA']);
  fresh.D.nastav('vypnutaPravidla', []);
  assert.equal((await fresh.S.odesli()).zbylo, 0);
  assert.deepEqual(fresh.tables.get('firma')[0].data.vypnutaPravidla, []);
  rules.tables.set('firma', JSON.parse(JSON.stringify(fresh.tables.get('firma'))));
  assert.equal((await rules.S.stahni(true)).veta, '');
  assert.deepEqual(Array.from(rules.D.db.nastaveni.vypnutaPravidla), []);
  const legacy = prostredi();
  legacy.tables.set('firma', [{ id: 1, data: {} }]);
  assert.equal((await legacy.S.stahni(true)).veta, '');
  assert.deepEqual(Array.from(legacy.D.db.nastaveni.vypnutaPravidla), []);

  const bulk = prostredi();
  bulk.tables.set('klienti', Array.from({ length: 401 }, (_, i) => ({ id: String(i + 1), zmeneno: new Date(0).toISOString() })));
  assert.equal((await bulk.S.stahni(true)).stazeno, 401);
  assert.equal(bulk.D.db.klienti.length, 401);
  assert.equal(bulk.calls.filter(x => x.table === 'klienti').length, 3);
  const last = bulk.D.skladStav().kdy;
  bulk.fail(true);
  assert((await bulk.S.stahni(true)).veta);
  assert.equal(bulk.D.skladStav().kdy, last, 'Částečné stažení nesmí posunout značku');
  assert.equal(bulk.D.db.klienti.length, 401);
  console.log('Sklad: 15 roots, CRM/contact/SEO roundtrip, edit/delete races, 401 rows over 3 pages, failed-page atomicity passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
