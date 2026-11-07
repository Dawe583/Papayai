/* Real data/GitHub/auth modules, synthetic localStorage and fetch only. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const FAKE_VALUE = 'synthetic-gh-token-not-live';
function response(data, status = 200) { return new Response(JSON.stringify(data), { status }); }
function session(id) { return { access_token: 'access-' + id, refresh_token: 'refresh-' + id,
  expires_in: 3600, user: { id, email: id + '@example.invalid' } }; }
function environment(vault, options = {}) {
  const storage = new Map(), listeners = new Map(), calls = [], pending = [], logs = [];
  const githubStatuses = { ...(options.githubStatuses || {}) };
  if (vault) storage.set('etalon-gh', JSON.stringify(vault));
  let hold = '';
  const ctx = { window: { Etalon: {}, addEventListener(name, fn) {
    if (!listeners.has(name)) listeners.set(name, []); listeners.get(name).push(fn);
  } }, localStorage: { getItem: k => storage.get(k) || null,
    setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k) },
    console: { error: (...v) => logs.push(v), log: (...v) => logs.push(v) },
    Date, AbortController, setTimeout: () => 0, clearTimeout() {},
    location: { protocol: 'https:', hash: '' }, navigator: { onLine: true },
    async fetch(raw, options) {
      const url = new URL(raw); calls.push({ url, options });
      if (url.hostname === 'api.github.com') {
        if (hold === url.pathname) { hold = ''; return new Promise(resolve => pending.push(resolve)); }
        if (url.pathname === '/user') return response({ login: 'synthetic-gh-user' }, githubStatuses[url.pathname] || 200);
        if (url.pathname === '/graphql') return response({ errors: [{ message: 'synthetic unavailable' }] }, githubStatuses[url.pathname] || 200);
        if (url.pathname === '/user/repos') return response([], githubStatuses[url.pathname] || 200);
        throw new Error('Unexpected synthetic GitHub route');
      }
      if (url.pathname.endsWith('/token')) {
        const body = JSON.parse(options.body);
        return response(session(body.email ? body.email.split('@')[0] : body.refresh_token.slice(8)));
      }
      return response({});
    }
  };
  vm.createContext(ctx);
  // esc.js stojí v sestavení úplně první a moduly si jeho esc jen
  // půjčují, takže ho musí dostat i tenhle samostatný vm kontext.
  for (const file of ['esc.js','data.js','gh.js','ucet.js']) vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),ctx);
  const E = ctx.window.Etalon;
  // Mirrors the root app hookup, after ucet exists and before reload listener.
  if (options.localOnly) E.gh.pripojPouzeMisto();
  else if (E.gh.pripojRelaci) E.gh.pripojRelaci();
  return { ctx, G:E.gh, U:E.ucet, D:E.data, storage, localStorage:ctx.localStorage, calls, pending, logs,
    hold(p) { hold = p; },
    setGithubStatus(pathname, status) { githubStatuses[pathname] = status; },
    emit() { (listeners.get('storage') || []).forEach(fn => fn({ key:'etalon-ucet' })); },
    async sign(id) { await E.ucet.prihlas(id+'@example.invalid','synthetic-password'); }
  };
}
const ghCalls = e => e.calls.filter(c => c.url.hostname === 'api.github.com');
const cancelled = e => e && e.code === 'session_changed';

test('unowned legacy vault is never adopted by signed-in B', async () => {
  const e=environment({verze:1,kdo:{same:{token:FAKE_VALUE,gh:'old-a'}}});
  const original=e.storage.get('etalon-gh'); await e.sign('b');
  assert.equal(e.G.token('same'),''); assert.equal(e.G.ucet('same'),'');
  assert.equal(e.G.pripojen('same'),false); assert.equal(e.storage.get('etalon-gh'),original);
});
test('anonymous and UID-less auth cannot save or send a GitHub token', async () => {
  const e=environment(); assert.equal(e.G.uloz('same',FAKE_VALUE,'gh'),false);
  await assert.rejects(e.G.kdoJsem(FAKE_VALUE),cancelled);
  await assert.rejects(e.G.importuj(FAKE_VALUE),cancelled);
  assert.equal(ghCalls(e).length,0);
  e.storage.set('etalon-ucet',JSON.stringify({verze:1,relace:{obnova:'refresh',mail:'david@dsak.tech'}}));
  assert.equal(e.G.uloz('same',FAKE_VALUE,'gh'),false);
});
test('vault belongs to auth UID, never shared UI slot; token is absent from export/logs', async () => {
  const e=environment(); await e.sign('a'); assert.equal(e.G.uloz('same',FAKE_VALUE,'gh-a'),true);
  const stored=JSON.parse(e.storage.get('etalon-gh'));
  assert.equal(stored.verze,2); assert.equal(stored.owner,'a');
  assert.equal(e.G.token('same'),FAKE_VALUE); assert.equal(e.D.export().includes(FAKE_VALUE),false);
  assert.equal(JSON.stringify(e.logs).includes(FAKE_VALUE),false);
  await e.sign('b'); assert.equal(e.G.token('same'),''); assert.equal(e.G.ucet('same'),'');
  assert.equal(e.storage.has('etalon-gh'),false);
});
test('same-user refresh keeps vault and in-flight scope valid', async () => {
  const e=environment(); await e.sign('a'); e.G.uloz('same',FAKE_VALUE,'gh-a');
  const scope=e.G.zachytRelaci(), before=e.storage.get('etalon-gh');
  await e.U.obnov(); assert.equal(e.G.platiRelace(scope),true);
  assert.equal(e.storage.get('etalon-gh'),before); assert.equal(e.G.token('same'),FAKE_VALUE);
});
test('logout removes owner vault and A-B-A cannot revive a captured operation', async () => {
  const e=environment(); await e.sign('a'); e.G.uloz('same',FAKE_VALUE,'gh-a');
  const scope=e.G.zachytRelaci(); await e.U.odhlas();
  assert.equal(e.storage.has('etalon-gh'),false); await e.sign('b'); await e.sign('a');
  assert.equal(e.G.platiRelace(scope),false);
  assert.equal(e.G.uloz('same',FAKE_VALUE,'gh-a',scope),false);
});
test('storage-event A-to-B does not delete newly written B vault', async () => {
  const e=environment(); await e.sign('a'); e.G.uloz('same',FAKE_VALUE,'gh-a');
  const auth=JSON.parse(e.storage.get('etalon-ucet'));auth.relace.uid='b';auth.relace.obnova='refresh-b';
  e.storage.set('etalon-ucet',JSON.stringify(auth));
  const vault=JSON.stringify({verze:2,owner:'b',kdo:{same:{token:'synthetic-b',gh:'gh-b'}}});
  e.storage.set('etalon-gh',vault); e.emit();
  assert.equal(e.storage.get('etalon-gh'),vault);assert.equal(e.G.token('same'),'synthetic-b');
});
test('late verification cannot run token-save callback in B', async () => {
  const e=environment();await e.sign('a');e.hold('/user');let saved=false;
  const work=e.G.kdoJsem(FAKE_VALUE).then(k=>{saved=true;e.G.uloz('same',FAKE_VALUE,k.gh);});
  const rejection=assert.rejects(work,cancelled);await e.sign('b');
  e.pending.shift()(response({login:'old-a'}));await rejection;
  assert.equal(saved,false);assert.equal(e.G.token('same'),'');assert.equal(ghCalls(e).length,1);
});
test('late import cannot write B data or send follow-up request', async () => {
  const e=environment();await e.sign('a');e.hold('/user');let writes=0,progress=0;
  const work=e.G.importuj(FAKE_VALUE,()=>progress++).then(x=>{writes++;e.D.githubUloz(x);});
  const rejection=assert.rejects(work,cancelled);await e.sign('b');const before=progress;
  e.pending.shift()(response({login:'old-a'}));await rejection;
  assert.equal(writes,0);assert.equal(progress,before);assert.equal(ghCalls(e).length,1);
});
test('response-body parsing is fenced after identity change', async () => {
  const e=environment();await e.sign('a');e.hold('/user');
  const work=e.G.kdoJsem(FAKE_VALUE);const rejection=assert.rejects(work,cancelled);
  let complete;const bodyStarted=new Promise(resolve=>{
    e.pending.shift()({status:200,ok:true,headers:new Headers(),json(){resolve();return new Promise(r=>complete=r);}});
  });
  await bodyStarted;await e.sign('b');complete({login:'old-a'});await rejection;
});
test('successful import stays token-free and explicit callback guard rejects stale data', async () => {
  const e=environment();await e.sign('a');const scope=e.G.zachytRelaci();
  const result=await e.G.importuj(FAKE_VALUE);assert.equal(JSON.stringify(result).includes(FAKE_VALUE),false);
  e.D.githubUloz(result);assert.equal(e.D.export().includes(FAKE_VALUE),false);
  await e.sign('b');assert.equal(e.G.platiRelace(scope),false);
});

function ui(e) {
  const nodes=new Map(), handlers={}, mutations=[], notices=[];
  function node(key) {
    if (!nodes.has(key)) {
      const n={dataset:{},classList:{toggle(){},remove(){}},closest(){return null;},
        querySelector(){return null;},querySelectorAll(){return [];},focus(){}};
      for (const prop of ['textContent','hidden','innerHTML','value']) {
        let value=prop==='hidden'?false:'';
        Object.defineProperty(n,prop,{get:()=>value,set(v){value=v;mutations.push([key,prop,v]);}});
      }
      nodes.set(key,n);
    }
    return nodes.get(key);
  }
  const el={dataset:{},querySelector:node,addEventListener:(name,fn)=>handlers[name]=fn};
  node('[data-pole="token"]').value=FAKE_VALUE;
  e.ctx.window.Etalon.app={rekni:t=>notices.push(t)};
  vm.runInContext(fs.readFileSync(path.join(__dirname,'moduly/73-pripojeni.js'),'utf8'),e.ctx);
  e.ctx.window.Etalon.obrazovky.pripojeni.sestav(el);
  return {nodes,mutations,notices,click(action){handlers.click({target:{closest:()=>({dataset:{akce:action}})}});}};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
for (const outcome of ['success','failure']) test('UI verification '+outcome+' callback cannot touch B', async()=>{
  const e=environment();await e.sign('a');const view=ui(e);
  let settle;e.G.kdoJsem=()=>new Promise((resolve,reject)=>settle=outcome==='success'?resolve:reject);
  view.click('pripoj');await e.sign('b');const writes=view.mutations.length;
  settle(outcome==='success'?{gh:'old-a'}:new Error('old A error'));await flush();
  assert.equal(e.G.token(e.D.ja()),'');assert.equal(view.mutations.length,writes);
  assert.equal(view.notices.length,0);
});
for (const outcome of ['success','failure']) test('UI import progress and '+outcome+' are session fenced',async()=>{
  const e=environment();await e.sign('a');e.G.uloz(e.D.ja(),FAKE_VALUE,'gh-a');const view=ui(e);
  let progress,settle;e.G.importuj=(tok,fn)=>{progress=fn;return new Promise((resolve,reject)=>settle=outcome==='success'?resolve:reject);};
  let saved=0;e.D.githubUloz=()=>saved++;
  view.click('import');await e.sign('b');const writes=view.mutations.length;
  progress('old A progress');settle(outcome==='success'?{zdroj:'kalendar',celkem:0}:new Error('old A error'));await flush();
  assert.equal(saved,0);assert.equal(view.mutations.length,writes);assert.equal(view.notices.length,0);
});

test('explicit missing async scope never falls back to a newly signed-in user',async()=>{
  const e=environment();const scope=e.G.zachytRelaci();await e.sign('b');
  assert.equal(scope,null);assert.equal(e.G.uloz('same',FAKE_VALUE,'old-a',scope),false);
});
test('auth fixture and successful GitHub import write no business archive',async()=>{
  const e=environment();await e.sign('a');e.G.uloz('same',FAKE_VALUE,'gh-a');
  e.D.githubUloz(await e.G.importuj(FAKE_VALUE));
  assert.equal(e.storage.has('etalon-data'),false);
  assert.equal([...e.storage.keys()].every(k=>['etalon-ucet','etalon-gh','etalon-data-zarizeni'].includes(k)),true);
});
test('same-user refresh allows verification UI result and owns the saved token',async()=>{
  const e=environment();await e.sign('a');const view=ui(e);let complete;
  e.G.kdoJsem=()=>new Promise(resolve=>complete=resolve);
  view.click('pripoj');await e.U.obnov();complete({gh:'verified-a'});await flush();
  assert.equal(e.G.token(e.D.ja()),FAKE_VALUE);
  assert.equal(JSON.parse(e.storage.get('etalon-gh')).owner,'a');
  assert(view.notices.includes('Connected as verified-a'));
});

test('actual app binds GitHub identity cleanup before its reload observer', () => {
  const source = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const start = source.indexOf('  var D = window.Etalon.data;');
  const end = source.indexOf('  var SPINAC_MENU', start);
  assert.ok(start > 0 && end > start);
  const order = [], observers = [];
  // app.js si esc jen pujcuje na vrcholu sveho obalu (app.js:129), tedy az za
  // znamkou var SPINAC_MENU, kterou usek dole bere. esc.js se proto musi
  // dodat rucne, jinak by v useku nebylo odkud esc vzit.
  const window = { Etalon: { esc: require('./esc.js'), data: {},
    gh: { pripojRelaci() { order.push('github'); } },
    ucet: { priRelaci(fn) { order.push('reload'); observers.push(fn); } } } };
  vm.runInNewContext(source.slice(start, end) + '\nvar esc = window.Etalon.esc;',
    { window, document: { body: { replaceChildren() {} } }, location: { reload() {} } });
  assert.deepEqual(order, ['github', 'reload']);
  assert.equal(observers.length, 1);
});

const tokenRpcCalls = e => e.calls.filter(call => /gh_token_(precti|uloz|smaz)/.test(call.url.pathname));

test('local-only GitHub startup, verify, import, and disconnect never sync credentials', async () => {
  const e = environment(undefined, { localOnly: true });
  await e.sign('a');
  const { vytvorGitHubRuntime } = await import('./ui/github-runtime.mjs');
  const github = vytvorGitHubRuntime(e.ctx.window.Etalon, { storage: e.localStorage });
  assert.equal(tokenRpcCalls(e).length, 0);

  const connected = await github.connect(FAKE_VALUE);
  assert.equal(connected.status, 'connected');
  assert.equal(github.cti().connection.accountLabel, 'synthetic-gh-user');
  assert.equal(e.storage.has('etalon-gh'), false);
  assert.equal(e.storage.get('papayai-vision-gh-token').includes(FAKE_VALUE), true);
  assert.equal(tokenRpcCalls(e).length, 0);

  const imported = await github.import();
  assert.equal(imported.status, 'success');
  assert.equal(Boolean(e.D.db.github), true);
  assert.equal(e.D.export().includes(FAKE_VALUE), false);
  assert.equal(JSON.stringify(e.logs).includes(FAKE_VALUE), false);
  const gitRequests = ghCalls(e);
  assert.equal(gitRequests.some(call => call.url.pathname === '/user' && call.options.method === 'GET'), true);
  assert.equal(gitRequests.some(call => call.url.pathname === '/graphql' && call.options.method === 'POST' &&
    JSON.parse(call.options.body).query.startsWith('query')), true);
  assert.equal(gitRequests.every(call => call.options.method !== 'POST' ||
    (call.url.pathname === '/graphql' && JSON.parse(call.options.body).query.startsWith('query'))), true);

  assert.equal(github.disconnect().status, 'confirmation-required');
  assert.equal(e.storage.has('papayai-vision-gh-token'), true);
  const disconnected = github.disconnect(true);
  assert.equal(disconnected.status, 'disconnected');
  assert.equal(disconnected.snapshotRetained, true);
  assert.equal(e.storage.has('papayai-vision-gh-token'), false);
  assert.equal(Boolean(e.D.db.github), true);
  assert.equal(tokenRpcCalls(e).length, 0);
});

test('GitHub verification and import surface safe 401/403 errors without saving a failed credential', async () => {
  const verify = environment(undefined, { localOnly: true, githubStatuses: { '/user': 401 } });
  await verify.sign('a');
  const { vytvorGitHubRuntime } = await import('./ui/github-runtime.mjs');
  const first = vytvorGitHubRuntime(verify.ctx.window.Etalon, { storage: verify.localStorage });
  const rejected = await first.connect(FAKE_VALUE);
  assert.equal(rejected.status, 'error');
  assert.match(rejected.error, /Token neplatí/i);
  assert.equal(rejected.error.includes(FAKE_VALUE), false);
  assert.equal(verify.storage.has('papayai-vision-gh-token'), false);
  assert.equal(tokenRpcCalls(verify).length, 0);

  const importing = environment(undefined, { localOnly: true });
  await importing.sign('a');
  const second = vytvorGitHubRuntime(importing.ctx.window.Etalon, { storage: importing.localStorage });
  assert.equal((await second.connect(FAKE_VALUE)).status, 'connected');
  importing.setGithubStatus('/user/repos', 403);
  const denied = await second.import();
  assert.equal(denied.status, 'error');
  assert.match(denied.error, /GitHub dotaz odmítl/i);
  assert.equal(denied.error.includes(FAKE_VALUE), false);
  assert.equal(Boolean(importing.D.db.github), false);
  assert.equal(tokenRpcCalls(importing).length, 0);
});

test('local GitHub credentials stay owner-bound when the Papayai identity changes', async () => {
  const e = environment(undefined, { localOnly: true });
  await e.sign('a');
  const { vytvorGitHubRuntime } = await import('./ui/github-runtime.mjs');
  const github = vytvorGitHubRuntime(e.ctx.window.Etalon, { storage: e.localStorage });
  assert.equal((await github.connect(FAKE_VALUE)).status, 'connected');
  await e.sign('b');
  assert.equal(github.reconcileAccount(), true);
  assert.equal(e.storage.has('papayai-vision-gh-token'), false);
  assert.equal(github.cti().connection.state, 'not-connected');
  assert.equal(tokenRpcCalls(e).length, 0);
});

test('GitHub runtime stays safe when the browser blocks localStorage access', async () => {
  const e = environment(undefined, { localOnly: true });
  await e.sign('a');
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('blocked'); } });
  try {
    const { vytvorGitHubRuntime } = await import('./ui/github-runtime.mjs');
    const github = vytvorGitHubRuntime(e.ctx.window.Etalon);
    assert.equal(github.cti().connection.state, 'unavailable');
    assert.equal((await github.connect(FAKE_VALUE)).status, 'unavailable');
    assert.equal(ghCalls(e).length, 0);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});
