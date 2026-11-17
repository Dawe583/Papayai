/* Public projection uses the existing crawl snapshot, never client fixtures. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const source = path.join(root, 'preview/seo-public.js');
const window = { Etalon: {} };
if (fs.existsSync(source)) vm.runInNewContext(fs.readFileSync(source, 'utf8'), { window, Date, URL });
const api = window.Etalon.seoPublic || {};
function project(value) {
  assert.equal(typeof api.project, 'function', 'public projection is missing');
  return api.project(value);
}
const baseline = JSON.parse(fs.readFileSync(path.join(root, 'seo.json'), 'utf8'));
const clone = () => structuredClone(baseline);
const plain = (v) => JSON.parse(JSON.stringify(v));
const WWW = '8ef1bfe92f1bd101da6fcc9b7b6b9e7f82569a49b8db227243426ba2696d908e';
const APEX = '5fd3adc50d105252238c1f2eb3311c916402b911c19e6d54cec86c7de9b904b2';
test('a public projection exists independently of auth, CRM and crypto digest', () => {
  assert.equal(typeof api.project, 'function', 'public projection is missing');
  const result = project(baseline);
  assert.equal(result.site_id, 'dsak-tech');
  assert.equal(result.canonical_url, 'https://www.dsak.tech/');
  assert.equal(result.score, baseline.weby.find((w) => w.otisk === WWW).skore);
  assert.equal(result.schema_version, 1);
});
test('explicit apex alias resolves to the same public identity', () => {
  const value = clone(); value.weby[0].otisk = APEX;
  assert.equal(project(value).site_id, 'dsak-tech');
  value.weby[0].otisk = '0'.repeat(64);
  assert.equal(project(value), null);
});
test('a public projection copies only approved aggregate fields', () => {
  const value = clone();
  value.private_note = 'must-not-publish';
  Object.assign(value.weby[0], { token: 'must-not-publish', client_id: 'must-not-publish' });
  value.weby[0].nalezy.forEach((n) => {
    n.cesta = '/must-not-publish'; n.text = 'must-not-publish'; n.oprava = 'must-not-publish';
  });
  value.weby[0].stopy = [{ cesta: '/must-not-publish' }];
  value.weby[0].kategorie.technika.token = 'must-not-publish';
  const result = plain(project(value));
  assert.equal(JSON.stringify(result).includes('must-not-publish'), false);
  assert.equal(result.coverage.measured_pages, value.weby[0].stranek);
  assert.ok(result.categories.every((c) => Object.keys(c).sort().join() === 'id,proxy,score'));
  assert.ok(result.findings.every((n) => Object.keys(n).sort().join() === 'code,count,severity'));
  assert.equal(JSON.stringify(value).includes('must-not-publish'), true, 'input is not mutated');
});
test('legacy content date does not become measured time or success heartbeat', () => {
  const result = project(baseline);
  assert.equal(result.snapshot_date, baseline.vzniklo);
  assert.equal(result.measured_at, null);
  assert.equal(result.last_success_at, null);
  assert.equal(result.method_version, null);
  assert.deepEqual(plain(result.history), []);
});
test('invalid document, dates, scores and category values fail closed', () => {
  assert.equal(project(null), null);
  for (const alter of [
    (v) => { v.verze = 2; }, (v) => { v.vzniklo = '2026-02-30'; },
    (v) => { v.weby[0].skore = 101; }, (v) => { v.weby[0].skore = '70'; },
    (v) => { v.weby[0].stranek = -1; },
    (v) => { v.weby[0].kategorie.technika.nahrada = 'false'; },
    (v) => { delete v.weby[0].kategorie.schema; },
  ]) { const value = clone(); alter(value); assert.equal(project(value), null); }
});
test('blocked or failed crawl is not a zero score or healthy empty report', () => {
  for (const state of ['chybi', 'zakazano']) {
    const value = clone(); value.weby[0].stav = state;
    const result = project(value);
    assert.equal(result.score, null);
    assert.equal(result.state, state === 'chybi' ? 'unavailable' : 'blocked');
    assert.deepEqual(plain(result.categories), []);
  }
});
test('duplicate identity is rejected and unrelated sites are not copied', () => {
  const value = clone(); value.weby.push(structuredClone(value.weby[0]));
  assert.equal(project(value), null);
  value.weby[1].otisk = '0'.repeat(64);
  assert.equal(project(value).site_id, 'dsak-tech');
  assert.equal('weby' in project(value), false);
});

test('the producer imports exactly the same pure projection in Node without window', () => {
  const producer = require('../preview/seo-public.js');
  assert.equal(typeof producer.project, 'function');
  assert.deepEqual(producer.project(baseline), plain(project(baseline)));
});

test('public feed and bootstrap pass through the same allowlist again', () => {
  assert.equal(typeof api.sanitize, 'function');
  const value = plain(project(baseline));
  value.private_note = 'must-not-publish';
  value.coverage.client_id = 'must-not-publish';
  value.categories[0].private_note = 'must-not-publish';
  assert.deepEqual(plain(api.sanitize(value)), plain(project(baseline)));
  assert.equal(JSON.stringify(api.sanitize(value)).includes('must-not-publish'), false);
});
test('canonical feed rejects wrong identity, malformed aggregates and fictional history', () => {
  assert.equal(typeof api.sanitize, 'function');
  for (const alter of [
    v => { v.site_id = 'other'; }, v => { v.canonical_url = 'https://other.test/'; },
    v => { v.schema_version = 2; }, v => { v.score = '70'; },
    v => { v.categories.push(v.categories[0]); }, v => { v.categories[0].proxy = 'false'; },
    v => { v.findings[0].count = 0; }, v => { v.coverage.measured_pages = -1; },
    v => { v.measured_at = 'not-a-date'; }, v => { v.last_success_at = '2026-02-30T00:00:00Z'; },
    v => { v.history = [{score: 10}]; },
  ]) { const value = plain(project(baseline)); alter(value); assert.equal(api.sanitize(value), null); }
});
test('actual timestamped history is copied narrowly, not synthesized from snapshot date', () => {
  assert.equal(typeof api.sanitize, 'function');
  const value = plain(project(baseline));
  value.measured_at = '2026-09-21T04:17:00Z'; value.last_success_at = value.measured_at;
  value.method_version = '1.0.0';
  value.history = [{ measured_at: value.measured_at, score: value.score, method_version: '1.0.0', private_note: 'must-not-publish' }];
  const clean = api.sanitize(value);
  assert.equal(clean.history.length, 1);
  assert.equal(clean.measured_at, value.measured_at);
  assert.equal(JSON.stringify(clean).includes('must-not-publish'), false);
  value.history.push(value.history[0]); assert.equal(api.sanitize(value), null, 'duplicate times are not a trend');
});

test('producer ISO milliseconds work and equivalent history instants are duplicates', () => {
  const value = plain(project(baseline));
  value.measured_at = '2026-09-21T04:17:00.000Z'; value.last_success_at = value.measured_at;
  value.method_version = '1.0.0';
  value.history = [{ measured_at: '2026-09-21T04:17:00Z', score: value.score, method_version: '1.0.0' }];
  assert.ok(api.sanitize(value));
  value.history.push({ ...value.history[0], measured_at: value.measured_at });
  assert.equal(api.sanitize(value), null);
});
test('future claimed measurements and impossible coverage fail closed', () => {
  const value = plain(project(baseline));
  value.measured_at = '2999-01-01T00:00:00Z';
  assert.equal(api.sanitize(value), null);
  value.measured_at = null; value.coverage.discovered_pages = 0;
  assert.equal(api.sanitize(value), null);
});

test('Python build obtains a public-only bootstrap from the shared Node sanitizer', () => {
  // 199a3df (2. 11. 2026) nahradil seo-public.json skutečným měřením run 41444985644.1, skóre 62;
  // build.py:1086-1111 ho proto správně preferuje a bez izolace ROOT vrací kanonický artefakt,
  // zatímco tato kontrola ověřuje legacy cestu (všechna měření jsou null). Izolujeme ROOT na
  // dočasný adresář s jediným seo.json, bez seo-public.json, podle public-bootstrap-nasucho.js:12-20.
  const { spawnSync } = require('node:child_process');
  const os = require('node:os');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'papayai-public-'));
  try {
    fs.writeFileSync(path.join(dir, 'seo.json'), JSON.stringify(baseline));
    const code = "import pathlib,runpy,sys; ns=runpy.run_path('preview/build.py'); ns['osivo_seo_public'].__globals__['ROOT']=pathlib.Path(sys.argv[1]); print(ns['osivo_seo_public']())";
    const result = spawnSync('python3', ['-c', code, dir], { cwd: root, encoding: 'utf8', timeout: 10000 });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), plain(project(baseline)));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('future content dates cannot poison snapshot ordering', () => {
  const legacy = clone(); legacy.vzniklo = '2999-01-01'; assert.equal(project(legacy), null);
  const value = plain(project(baseline)); value.snapshot_date = '2999-01-01';
  assert.equal(api.sanitize(value), null);
});
test('recorded timestamps require matching successful measurement and known method', () => {
  const value = plain(project(baseline));
  value.measured_at = '2026-09-20T04:17:00Z'; value.last_success_at = '2026-09-21T04:17:00Z';
  value.method_version = '1.0.0'; assert.equal(api.sanitize(value), null);
  value.last_success_at = value.measured_at; value.method_version = null;
  assert.equal(api.sanitize(value), null);
  value.measured_at = null; assert.equal(api.sanitize(value), null);
});

test('legacy cards adapt only the validated public aggregate without raw findings or other sites', () => {
  assert.equal(typeof api.legacy, 'function');
  const value = plain(project(baseline)); value.private_note = 'must-not-publish';
  const adapted = api.legacy(value);
  assert.equal(adapted.kdy, baseline.vzniklo); assert.equal(adapted.weby.length, 1);
  assert.equal(adapted.weby[0].otisk, WWW); assert.equal(adapted.weby[0].skore, value.score);
  assert.equal(adapted.weby[0].nalezy.length, value.findings.reduce((sum, f) => sum + f.count, 0));
  assert.ok(adapted.weby[0].nalezy.every(n => n.cesta === '' && n.text === n.kod && n.oprava === ''));
  assert.equal(adapted.weby[0].minule, null); assert.equal(JSON.stringify(adapted).includes('must-not-publish'), false);
  assert.deepEqual(plain(api.legacy(null)), {kdy:'',weby:[]});
});
test('only the two approved domain fingerprints match the public identity', () => {
  assert.equal(typeof api.matchesHash, 'function');
  assert.equal(api.matchesHash(WWW), true); assert.equal(api.matchesHash(APEX), true);
  assert.equal(api.matchesHash('0'.repeat(64)), false); assert.equal(api.matchesHash(null), false);
});

test('public producer trace fields are bounded and copied only in the approved forms', () => {
  const value = plain(project(baseline));
  assert.equal(value.run_id, null); assert.equal(value.source_commit, null); assert.equal(value.last_changed_at, null);
  Object.assign(value, {measured_at:'2026-09-21T04:17:00Z',last_success_at:'2026-09-21T04:17:00Z',method_version:'1.0.0',
    run_id:'123456789.2',source_commit:'a'.repeat(40),last_changed_at:'2026-09-21T04:17:00Z'});
  const clean = api.sanitize(value);
  assert.equal(clean.run_id,value.run_id); assert.equal(clean.source_commit,value.source_commit);
  assert.equal(clean.last_changed_at,value.last_changed_at);
  value.run_id = '12345678-1234-4123-8123-123456789abc'; assert.ok(api.sanitize(value));
  for (const alter of [v=>{v.run_id='must-not-publish';},v=>{v.source_commit='secret';},
    v=>{v.last_changed_at='2026-09-22T04:17:00Z';}]) {
    const bad = structuredClone(value); alter(bad); assert.equal(api.sanitize(bad),null);
  }
});

test('a recorded public audit must include at least one assessed HTML page', () => {
  const value = plain(project(baseline)); value.coverage.measured_pages = 0;
  assert.equal(api.sanitize(value), null);
});

test('public history rejects scores measured by a different audit method version', () => {
  const value=plain(project(baseline));
  value.measured_at=value.last_success_at='2026-09-21T12:00:00Z'; value.method_version='1.0.0';
  value.history=[{measured_at:'2026-09-21T11:00:00Z',score:70,method_version:'2.0.0'}];
  assert.equal(api.sanitize(value),null);
});
