/* Session boundaries run real auth/data/storage modules in a private VM.
   Only synthetic records in memory; no network or business data files. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function environment(hash = '', legacy = {}) {
  const storage = new Map(Object.entries(legacy.storage || {})), listeners = new Map(), pending = [], calls = [];
  let holdRead = false, heldPath = '';
  const lifecycle = { reloads: 0, cleared: 0 };
  const disk = { opens: 0, reads: 0, writes: 0, data: legacy.idb };
  const indexedDB = { open() {
    disk.opens++;
    const request = { result: { close() {}, transaction(table, mode) {
      if (mode !== 'readonly') disk.writes++;
      return { objectStore() { return {
        get() {
          disk.reads++;
          const read = { result: disk.data };
          queueMicrotask(() => read.onsuccess());
          return read;
        },
        clear() { disk.data = undefined; }
      }; } };
    } } };
    queueMicrotask(() => request.onsuccess());
    return request;
  } };

  const ctx = {
    indexedDB,
    window: { Etalon: {}, indexedDB, addEventListener(name, fn) {
      if (!listeners.has(name)) listeners.set(name, []);
      listeners.get(name).push(fn);
    } },
    console: { error() {}, info() {} }, Date, AbortController, Set,
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0,
    localStorage: { getItem: k => storage.get(k) || null, setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k) },
    /* STUB DOCUMENTU. Brana meri identitu, ne kresbu, takze staci, aby
       kazdy dotaz vratil prazdno a nic nevyhazoval. Usek app.js se drive
       zastavil pred značkou SPOUSTEC PRACOVNIHO MENU, tedy pred startem,
       a stuk stačil s `body.replaceChildren`. PR #6 (#6 redesign) tuto
       značku odstranilo a usek se prodlouzil az do konce souboru, kde
       start sahá na `document.querySelectorAll('.view')`; bez této
       doplněné stuk brana spadla na `document.querySelectorAll is not a
       function` ve trech testech identity. */
    document: {
      body: { replaceChildren() { lifecycle.cleared++; }, classList: { add() {}, remove() {}, toggle() {}, contains: () => false } },
      querySelectorAll: () => [],
      querySelector: () => null,
      getElementById: () => null,
      getElementsByClassName: () => [],
      createElement: () => ({ style: {}, setAttribute() {}, appendChild() {}, classList: { add() {} } }),
      addEventListener() {},
      documentElement: { classList: { add() {}, remove() {} }, style: {} }
    },
    navigator: { onLine: true }, location: { protocol: 'https:', hash, reload() { lifecycle.reloads++; } },
    async fetch(raw, options) {
      const url = new URL(raw);
      calls.push({ url, options });
      if (heldPath && url.pathname === heldPath) {
        heldPath = '';
        return new Promise(resolve => pending.push(resolve));
      }
      if (url.searchParams.get('grant_type') === 'password') {
        const user = JSON.parse(options.body).email.split('@')[0];
        return response(session(user));
      }
      if (url.searchParams.get('grant_type') === 'refresh_token' && JSON.parse(options.body).refresh_token === 'refresh-b') return response(session('b'));
      if (url.searchParams.get('grant_type') === 'refresh_token' || (holdRead && options.method === 'GET')) {
        holdRead = false;
        return new Promise(resolve => pending.push(resolve));
      }
      if (options.method === 'GET') return response([]);
      return response({});
    }
  };
  vm.createContext(ctx);
  // esc.js stojí v sestavení úplně první, tady z toho důvodu taky. app.js si
  // jeho esc jen půjčuje na vrcholu svého obalu (app.js:129), tedy AŽ za
  // značkou SPOUSTEC PRACOVNIHO MENU, kterou pod attachAppBoundary() usek bere.
  // Bez esc.js by v useku nebylo odkud esc vzít, a první volání před řádkem 129
  // by spadlo na "esc is not a function".
  for (const file of ['esc.js', 'data.js', 'ucet.js', 'sklad.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, file), 'utf8'), ctx);
  const U = ctx.window.Etalon.ucet, D = ctx.window.Etalon.data, S = ctx.window.Etalon.sklad;
  return { U, D, S, storage, pending, calls, lifecycle, disk,
    attachAppBoundary() {
      const source = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
      // Usek je ukrojenej, ne cely soubor, takze si rám nestihne vzít svoji
      // vlastní vazbu. Dostane ji proto tady, právě jako
      // automation-profile-ui-test.cjs.
      //
      // ŘEZ JE NA ZÁVĚRU IIFE, NE NA ZNAČCE V KÓDU. Dřív se usekal na
      // `// SPOUSTEC PRACOVNIHO MENU`, ale PR #6 (redesign/papayai-app) tuto
      // značku z app.js odstranilo. `indexOf` pak vrátil -1, `slice(0, -1)`
      // usekl poslední znak a vm skončil na `SyntaxError: Unexpected token '}'`,
      // takže tři testy hlídky identity spadly dřív, než něco změřily.
      const KONEC = '\n})();';
      const pos = source.lastIndexOf(KONEC);
      assert.ok(pos > 0, 'app.js nemá uzávěr IIFE `})();`, usek by nemel kde skončit');
      vm.runInContext(source.slice(0, pos) + '\nvar esc = window.Etalon.esc;\n}());', ctx);
    },
    holdRead() { holdRead = true; },
    holdPath(value) { heldPath = value; },
    emitStorage(oldValue, newValue) { (listeners.get('storage') || []).forEach(fn => fn({ key: 'etalon-ucet', oldValue, newValue })); }
  };
}
function session(id) {
  return { access_token: 'access-' + id, refresh_token: 'refresh-' + id, expires_in: 1,
    user: { id, email: id + '@example.invalid' } };
}
function response(value, status = 200) { return new Response(JSON.stringify(value), { status }); }
async function signIn(e, id) { await e.U.prihlas(id + '@example.invalid', 'not-a-secret'); }
function fill(e) {
  e.D.skladZapis('2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z');
  e.D.zmen(db => { db.klienti.push({ id: 'private-a', jmeno: 'A' }); });
}

test('late successful refresh must not revive A after logout', async () => {
  const e = environment(); await signIn(e, 'a');
  const refreshing = e.U.obnov();
  assert.equal(e.pending.length, 1);
  await e.U.odhlas();
  e.pending.shift()(response(session('a')));
  await refreshing;
  assert.equal(e.U.mam(), false);
});
for (const status of [200, 401]) test('late refresh ' + status + ' cannot replace or erase B', async () => {
  const e = environment(); await signIn(e, 'a');
  const refreshing = e.U.obnov();
  await e.U.odhlas(); await signIn(e, 'b');
  e.pending.shift()(response(status === 200 ? session('a') : {}, status));
  await refreshing;
  assert.equal(e.U.kdo().uid, 'b');
});

test('logout wipes private data, queue and cursor without writing tombstones', async () => {
  const e = environment(); await signIn(e, 'a'); fill(e);
  await e.U.odhlas();
  assert.equal(e.D.db.klienti.length, 0);
  assert.equal(e.D.fronta().length, 0);
  assert.equal(e.D.skladStav().kdy, '');
  assert.equal(e.D.skladStav().znacka, '');
  assert.equal(e.calls.filter(c => c.options.method === 'PATCH').length, 0);
});

test('same-user refresh retains pending work', async () => {
  const e = environment(); await signIn(e, 'a'); fill(e);
  const refreshing = e.U.obnov();
  e.pending.shift()(response(session('a'))); await refreshing;
  assert.equal(e.D.db.klienti[0].id, 'private-a');
  assert(e.D.fronta().length > 0);
});

test('storage account switch wipes old private state', async () => {
  const e = environment(); await signIn(e, 'a'); fill(e);
  const oldValue = e.storage.get('etalon-ucet');
  const next = JSON.parse(oldValue); next.relace.uid = 'b'; next.relace.mail = 'david@dsak.tech';
  const newValue = JSON.stringify(next); e.storage.set('etalon-ucet', newValue);
  e.emitStorage(oldValue, newValue);
  assert.equal(e.D.db.klienti.length, 0);
  assert.equal(e.D.fronta().length, 0);
});

for (const status of [200, 401]) test('late private read ' + status + ' cannot cross identity or retry as B', async () => {
  const e = environment(); await signIn(e, 'a'); fill(e); e.holdRead();
  const reading = e.S.stahni(true);
  // The table chain starts on a microtask.
  await Promise.resolve(); await Promise.resolve();
  assert.equal(e.pending.length, 1);
  await e.U.odhlas(); await signIn(e, 'b');
  const requestsBefore = e.calls.length;
  e.pending.shift()(response(status === 200 ? [{ id: 1, zustatek: 777 }] : {}, status));
  await reading;
  assert.equal(e.calls.length, requestsBefore, 'Old operation must not issue any B requests');
  assert.equal(e.D.skladStav().kdy, '');
  assert.notEqual(e.D.db.nastaveni.zustatek, 777);
});

test('app clears private DOM and reloads its existing origin exactly once per document', async () => {
  const e = environment(); e.attachAppBoundary();
  assert.equal(e.lifecycle.reloads, 0, 'Cold boot must not reload');
  await signIn(e, 'a');
  assert.equal(e.lifecycle.cleared, 1);
  assert.equal(e.lifecycle.reloads, 1);
  await e.U.odhlas();
  assert.equal(e.lifecycle.reloads, 1, 'Late events cannot start a reload loop');
});
test('same identity refresh does not reload the app', async () => {
  const e = environment(); await signIn(e, 'a'); e.attachAppBoundary(); fill(e);
  const refreshing = e.U.obnov(); e.pending.shift()(response(session('a'))); await refreshing;
  assert.equal(e.lifecycle.reloads, 0);
  assert.equal(e.D.db.klienti[0].id, 'private-a');
});

test('same-user storage refresh retains data and blocks old refresh failure', async () => {
  const e = environment(); await signIn(e, 'a'); e.attachAppBoundary(); fill(e);
  const refreshing = e.U.obnov();
  const oldValue = e.storage.get('etalon-ucet');
  const next = JSON.parse(oldValue); next.relace.obnova = 'rotated-a'; next.relace.token = 'rotated-access-a';
  const newValue = JSON.stringify(next); e.storage.set('etalon-ucet', newValue);
  e.emitStorage(oldValue, newValue);
  e.pending.shift()(response({}, 401)); await refreshing;
  assert.equal(e.U.kdo().uid, 'a');
  assert.equal(e.U.token(), 'rotated-access-a');
  assert.equal(e.D.db.klienti[0].id, 'private-a');
  assert.equal(e.lifecycle.reloads, 0);
});

test('queued logout storage event for A must not wipe new B work', async () => {
  const e = environment(); await signIn(e, 'a');
  const oldValue = e.storage.get('etalon-ucet');
  await e.U.odhlas(); await signIn(e, 'b'); fill(e);
  e.emitStorage(oldValue, null);
  assert.equal(e.D.db.klienti.length, 1);
});

for (const status of [200, 404]) test('late account delete ' + status + ' cannot erase or invoke fallback for B', async () => {
  const e = environment(); await signIn(e, 'a');
  e.holdPath('/rest/v1/rpc/smaz_ucet');
  const deleting = e.U.smazUcet('not-a-secret');
  // Allow the password response and its JSON parsing to start the RPC.
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(e.pending.length, 1);
  await e.U.odhlas(); await signIn(e, 'b');
  const requestsBefore = e.calls.length;
  e.pending.shift()(response({}, status));
  await assert.rejects(deleting, /Session changed/);
  assert.equal(e.U.kdo().uid, 'b');
  assert.equal(e.calls.length, requestsBefore);
});

test('late password grant cannot restore a logged out identity', async () => {
  const e = environment(); e.holdPath('/auth/v1/token');
  const signing = signIn(e, 'a');
  await e.U.odhlas();
  e.pending.shift()(response(session('a')));
  await assert.rejects(signing, /Session changed/);
  assert.equal(e.U.mam(), false);
});

test('late password recovery cannot replace B session', async () => {
  const e = environment('#type=recovery&access_token=link-a&refresh_token=link-refresh-a&expires_in=60');
  e.holdPath('/auth/v1/user');
  const changing = e.U.zmenHeslo('a-valid-password');
  await signIn(e, 'b');
  e.pending.shift()(response({ id: 'a', email: 'david@dsak.tech' }));
  await assert.rejects(changing, /Session changed/);
  assert.equal(e.U.kdo().uid, 'b');
  assert.equal(e.U.zOdkazu().heslo, false);
});

for (const status of [200, 401]) test('late save ' + status + ' cannot clear B queue or send another request', async () => {
  const e = environment(); await signIn(e, 'a'); fill(e);
  e.holdPath('/rest/v1/klienti');
  const saving = e.S.srovnej();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(e.pending.length, 1);
  await e.U.odhlas(); await signIn(e, 'b'); fill(e);
  const requestsBefore = e.calls.length;
  e.pending.shift()(response(status === 200 ? [{ id: 'private-a' }] : {}, status));
  const result = await saving;
  assert.equal(result.delivery, 'cancelled');
  assert.equal(e.D.fronta().length, 1);
  assert.equal(e.calls.length, requestsBefore);
  assert.equal(e.S.doruceni(), 'idle', 'Late operation cannot change B delivery state');
});

for (const kind of ['localStorage', 'IndexedDB']) test('legacy A archive in ' + kind + ' is untouched and never auto-restored as B', async () => {
  const source = environment();
  const archive = JSON.parse(source.D.export());
  archive.klienti = [{ id: 'old-a', jmeno: 'Private A archive' }];
  const bytes = JSON.stringify(archive);
  const account = JSON.stringify({ verze: 1, relace: {
    token: 'access-b', obnova: 'refresh-b', uid: 'b', mail: 'david@dsak.tech', platnost: Date.now() + 3600000
  } });
  const storage = { 'etalon-ucet': account, 'etalon-data-zarizeni': JSON.stringify({ skin: 'noc', uvidel: true }) };
  if (kind === 'localStorage') storage['etalon-data'] = bytes;
  const e = environment('', { storage, idb: kind === 'IndexedDB' ? archive : undefined });
  assert.equal(e.D.db.klienti.length, 0, 'Cold boot may only read device preferences');
  await new Promise(resolve => e.D.pripoj(resolve));
  assert.equal(e.U.kdo().uid, 'b');
  assert.equal(e.D.db.klienti.length, 0, 'Pripoj must not attach an unowned historical archive');
  assert.equal(e.D.db.nastaveni.skin, 'noc');
  assert.equal(e.D.db.nastaveni.uvidel, true);
  assert.equal(e.disk.opens, 0, 'Normal startup never opens historical business IndexedDB');
  assert.equal(e.disk.writes, 0);
  if (kind === 'localStorage') assert.equal(e.storage.get('etalon-data'), bytes);
  else assert.equal(JSON.stringify(e.disk.data), bytes);
  await e.U.odhlas(); await signIn(e, 'b');
  assert.equal(e.D.db.klienti.length, 0);
  if (kind === 'localStorage') assert.equal(e.storage.get('etalon-data'), bytes);
  else assert.equal(JSON.stringify(e.disk.data), bytes);
});
