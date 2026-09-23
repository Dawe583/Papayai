/* No private API, credentials, fixtures on disk, or external requests. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const api = require('../preview/seo-public');
const baseline = api.project(JSON.parse(fs.readFileSync(path.join(__dirname, '../seo.json'), 'utf8')));
function setup(fetcher, bootstrap = baseline) {
  const timers = new Map(), events = new Map(); let id = 0;
  const window = { Etalon: { seoPublic: api, seoPublicOsivo: bootstrap }, fetch: fetcher,
    location: { protocol: 'https:', href: 'https://app.test/nested/index.html' },
    setTimeout(fn) { timers.set(++id, fn); return id; }, clearTimeout(id) { timers.delete(id); },
    addEventListener(name, callback) { events.set(name, callback); },
    AbortController, TextDecoder, TextEncoder };
  const source = path.join(__dirname, '../preview/seo-public-feed.js');
  if (fs.existsSync(source)) vm.runInNewContext(fs.readFileSync(source, 'utf8'), { window, URL, Promise, Date, Uint8Array });
  assert.ok(window.Etalon.seoPublicFeed, 'public feed is missing');
  return { store: window.Etalon.seoPublicFeed, timers, window, events };
}
function response(value, status = 200, tag = '"public-1"') {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return { status, ok: status === 200, headers: { get: k => k === 'etag' ? tag : null },
    body: new Response(text).body, text: async () => text };
}
test('bootstrap is synchronous and allowlisted before any auth or network', () => {
  const poisoned = structuredClone(baseline); poisoned.private_note = 'must-not-publish';
  let calls = 0; const { store } = setup(() => { calls++; }, poisoned);
  assert.equal(store.get().snapshot.site_id, 'dsak-tech');
  assert.equal(JSON.stringify(store.get()).includes('must-not-publish'), false);
  assert.equal(calls, 0);
});
test('missing or invalid bootstrap is explicit unavailable, never fake zero', () => {
  const { store } = setup(() => {}, { schema_version: 99 });
  assert.equal(store.get().snapshot, null); assert.equal(store.get().status, 'unavailable');
});
test('fetch is public-only and relative to deployed subpath', async () => {
  const calls = []; const { store } = setup(async (url, options) => { calls.push({url, options}); return response(baseline); });
  await store.refresh();
  assert.equal(calls.length, 1); assert.equal(calls[0].url, 'https://app.test/nested/seo-public.json');
  assert.equal(calls[0].options.credentials, 'omit'); assert.equal(calls[0].options.referrerPolicy, 'no-referrer');
  assert.equal(calls[0].options.method, 'GET'); assert.equal(calls[0].options.headers.Authorization, undefined);
  assert.equal(store.get().status, 'ready');
});
test('304 keeps the snapshot without reading an empty body and sends ETag conditionally', async () => {
  let calls = 0;
  const { store } = setup(async (url, options) => {
    if (++calls === 1) return response(baseline);
    assert.equal(options.headers['If-None-Match'], '"public-1"');
    return { status: 304, text() { throw Error('304 body was parsed'); } };
  });
  await store.refresh(); const previous = store.get().snapshot; await store.refresh();
  assert.equal(store.get().snapshot, previous); assert.equal(store.get().status, 'ready');
});
test('malformed, private-tainted and older responses cannot replace a good snapshot', async () => {
  const older = structuredClone(baseline); older.snapshot_date = '2026-09-20';
  const bad = structuredClone(baseline); bad.site_id = 'private-client';
  for (const body of ['{bad', bad, older]) {
    const { store } = setup(async () => response(body)); const previous = store.get().snapshot;
    await store.refresh(); assert.equal(store.get().snapshot, previous); assert.equal(store.get().status, 'error');
    assert.equal(JSON.stringify(store.get()).includes('private-client'), false);
  }
});
test('404, 500, network rejection and 304 without bootstrap remain honest', async () => {
  for (const fetcher of [async () => response(null, 404), async () => response(null, 500), async () => { throw Error('private detail'); }, async () => response(null, 304)]) {
    const { store } = setup(fetcher, null); await store.refresh();
    assert.equal(store.get().snapshot, null); assert.equal(store.get().status, 'error');
    assert.equal(JSON.stringify(store.get()).includes('private detail'), false);
  }
});
test('deadline settles even when transport ignores abort; calls coalesce', async () => {
  let calls = 0, signal;
  const { store, timers } = setup((url, options) => { calls++; signal = options.signal; return new Promise(() => {}); });
  const first = store.refresh(), second = store.refresh();
  assert.equal(first, second); assert.equal(calls, 1);
  for (const fn of [...timers.values()]) fn();
  await first; assert.equal(signal.aborted, true); assert.equal(store.get().status, 'error');
  assert.equal(store.get().snapshot.score, baseline.score); assert.equal(timers.size, 0);
});
test('oversized streamed responses stop reading and keep the bootstrap', async () => {
  let reads = 0, cancelled = false;
  const r = response(null); r.body = { getReader: () => ({ read: async () => { reads++; return {done: false, value: new Uint8Array(70000)}; }, cancel: async () => { cancelled = true; } }) };
  const { store } = setup(async () => r); await store.refresh();
  assert.equal(reads, 2); assert.equal(cancelled, true); assert.equal(store.get().snapshot.score, baseline.score);
  assert.equal(store.get().status, 'error');
});
test('a newer valid snapshot is atomic and subscribers see only sanitized data', async () => {
  const newer = structuredClone(baseline); newer.measured_at = newer.snapshot_date + 'T04:17:00.000Z';
  newer.last_success_at = newer.measured_at; newer.method_version = '1.0.0'; newer.private_note = 'must-not-publish';
  const { store } = setup(async () => response(newer)); const notifications = [];
  const unsubscribe = store.subscribe(value => notifications.push(value));
  await store.refresh(); unsubscribe();
  assert.equal(store.get().snapshot.measured_at, newer.measured_at);
  assert.ok(notifications.some(value => value.status === 'ready'));
  assert.equal(JSON.stringify(notifications).includes('must-not-publish'), false);
});

test('redirects and response URL substitution are refused without credential forwarding', async () => {
  for (const change of [r => { r.redirected = true; }, r => { r.url = 'https://private.test/rest/v1/clients'; }]) {
    const r = response(baseline); change(r);
    let receivedOptions;
    const { store } = setup(async (url, options) => { receivedOptions = options; return r; });
    await store.refresh();
    assert.equal(receivedOptions.redirect, 'error'); assert.equal(receivedOptions.mode, 'same-origin');
    assert.equal(store.get().status, 'error');
  }
});
test('a missing readable stream never falls back to an unbounded text allocation', async () => {
  const r = response(baseline); r.body = null; let calls = 0;
  r.text = async () => { calls++; return JSON.stringify(baseline); };
  const { store } = setup(async () => r); await store.refresh();
  assert.equal(calls, 0); assert.equal(store.get().status, 'error');
});
test('deadline cancels an open stream and late chunks do not start more reads', async () => {
  let resolveRead, reads = 0, cancelled = 0, opened;
  const opening = new Promise(resolve => { opened = resolve; });
  const r = response(baseline); r.body = { getReader: () => ({
    read() { reads++; opened(); return new Promise(resolve => { resolveRead = resolve; }); },
    async cancel() { cancelled++; }
  }) };
  const { store, timers } = setup(async () => r);
  const task = store.refresh(); await opening;
  for (const fn of [...timers.values()]) fn();
  await task; assert.equal(cancelled, 1); assert.equal(store.get().status, 'error');
  resolveRead({ done: false, value: new TextEncoder().encode('{}') });
  await Promise.resolve(); await Promise.resolve();
  assert.equal(reads, 1); assert.equal(store.get().snapshot.score, baseline.score);
});

test('connectivity recovery retries the public feed without auth or duplicate pending requests', async () => {
  let offline=true,calls=0;
  const {store,events}=setup(async()=>{calls++;if(offline)throw Error('offline');return response(baseline);});
  await store.refresh(); assert.equal(store.get().status,'error'); assert.equal(calls,1);
  assert.equal(typeof events.get('online'),'function'); offline=false;
  await Promise.all([events.get('online')(),events.get('online')()]);
  assert.equal(calls,2); assert.equal(store.get().status,'ready');
});
