/* Offline service-worker policy, no browser cache or network is touched. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
function setup() {
  const handlers = {}, deleted = [];
  const ctx = { self: { addEventListener: (name, fn) => { handlers[name] = fn; }, clients: { claim: async () => {} } },
    caches: { keys: async () => [ctx.current, 'etalon-old', 'linetapp-v1', 'other-app-v1'], delete: async key => { deleted.push(key); },
      match: async () => null, open: async () => ({ put() {} }) },
    location: { origin: 'https://app.test' }, URL, fetch: async () => ({ok:false}) };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8'), ctx);
  ctx.current = vm.runInContext('KES', ctx);
  return {handlers, deleted};
}
test('activation only deletes obsolete Papayai caches, not LINET or another app', async () => {
  const {handlers, deleted} = setup(); let task;
  handlers.activate({waitUntil(value) {task=value;}}); await task;
  assert.deepEqual(deleted, ['etalon-old']);
});
test('public SEO feed bypasses Cache Storage at root and deployed subpaths', () => {
  for (const pathname of ['/seo-public.json', '/nested/seo-public.json', '/seo.json']) {
    const {handlers} = setup(); let intercepted = false;
    handlers.fetch({request:{method:'GET',url:'https://app.test'+pathname,headers:{get:()=>null},mode:'cors'},respondWith(){intercepted=true;}});
    assert.equal(intercepted,false,pathname);
  }
});
