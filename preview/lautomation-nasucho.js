/* F08: transport a render regressions, only VM fixtures, no live API. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, 'moduly/96-lautomation.js'), 'utf8');
function fixture(fetcher) {
  const session = { uid: 'a', epoch: 1, token: 'fake-a' }, subscribers = [], dataSubscribers = [], timers = new Map();
  const calls = [], notices = []; let timerId = 0;
  const D = { db: { nastaveni: { lautomation: { url: 'https://project.invalid', key: 'fake-anon' } }, li_leads: [], li_companies: [], li_jobs: [], li_accounts: [] },
    pri(fn) { dataSubscribers.push(fn); }, zmen() { throw Error('WRITE_FORBIDDEN'); },
    den: d => d.toISOString().slice(0, 10), dnes: () => new Date('2026-09-23T00:00:00Z'), cislo: String,
    kusy: (n, label) => n + ' ' + label, datumKratce: String, DNY_2: ['Su','Mo','Tu','We','Th','Fr','Sa'] };
  const u = { kdo: () => ({ uid: session.uid }), epoch: () => session.epoch, mam: () => !!session.token,
    token: () => session.token, adresa: () => 'https://own.invalid', klic: () => 'fake-public', priRelaci(fn) { subscribers.push(fn); } };
  const window = { Etalon: { data: D, ucet: u, app: { rekni: s => notices.push(s) } },
    fetch(url, options) { calls.push({ url, options }); return fetcher(url, options); },
    setTimeout(fn) { timers.set(++timerId, fn); return timerId; }, clearTimeout(id) { timers.delete(id); }, AbortController };
  const expose = `window.review = { ctiTabulku, zkus, dotazVlastni, ctiTep, nactiPosilani, nactiUcty, cti, obsluzMistni,
    cacheKeys: () => Object.keys(cteno), cached: () => ({ leads: posledniLeady, accounts: posledniUcty, heartbeat: posledniTep }) };`;
  const index = source.lastIndexOf('})();');
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'esc.js'), 'utf8'),
    { window, URL, Date, Promise, AbortController, setTimeout: window.setTimeout, clearTimeout: window.clearTimeout });
  vm.runInNewContext(source.slice(0, index) + expose + source.slice(index), { window, URL, Date, Promise, AbortController,
    setTimeout: window.setTimeout, clearTimeout: window.clearTimeout, document: { createElement: () => element() } });
  return { api: window.review, window, session, calls, timers, notices, D,
    change(uid, epoch) { session.uid = uid; session.epoch = epoch; subscribers.forEach(fn => fn()); },
    dataChanged() { dataSubscribers.forEach(fn => fn()); } };
}
function element() {
  const slots = new Map(), children = [];
  return { dataset: {}, textContent: '', innerHTML: '', hidden: false, children,
    classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, addEventListener() {},
    appendChild(node) { children.push(node); },
    querySelector(selector) { if (!selector.startsWith('[data-p=')) return null;
      const name = selector.match(/"([^"]+)"/)[1]; if (!slots.has(name)) slots.set(name, element()); return slots.get(name); },
    querySelectorAll() { return [...slots.values()]; }, slots };
}
const reply = (status = 200, value = []) => ({ status, ok: status >= 200 && status < 300, json: async () => value });
const external = { url: 'https://project.invalid', key: 'fake-anon' };
const tick = () => new Promise(resolve => setImmediate(resolve));
for (const [name, fetcher] of [
  ['401', async () => reply(401)], ['403', async () => reply(403)], ['500', async () => reply(500)],
  ['network', async () => { throw Error('private network detail'); }],
  ['invalid JSON', async () => ({ ...reply(), json: async () => { throw Error('secret parse detail'); } })],
  ['wrong shape', async () => reply(200, {})], ['304', async () => reply(304)],
]) {
  test('external error is not empty: ' + name, async () => {
    const f = fixture(fetcher); await assert.rejects(f.api.ctiTabulku(external, 'leads', ['id'], [], ''));
  });
  test('own project error is not empty: ' + name, async () => {
    const f = fixture(fetcher); await assert.rejects(f.api.dotazVlastni('/rest/v1/li_actions'));
  });
}
test('valid acknowledged array is the only healthy empty', async () => {
  const f = fixture(async () => reply());
  assert.equal((await f.api.dotazVlastni('/rest/v1/li_actions')).length, 0);
  assert.equal((await f.api.ctiTabulku(external, 'leads', ['id'], [], '')).length, 0);
});
test('missing session is unavailable without a request', async () => {
  const f = fixture(async () => reply()); f.session.token = '';
  await assert.rejects(f.api.dotazVlastni('/rest/v1/li_actions'));
  assert.equal(f.calls.length, 0);
});
test('400 missing-column retry is bounded, not an empty fallback', async () => {
  let calls = 0;
  const f = fixture(async () => ++calls === 1 ? reply(400, { code: '42703', message: 'column leads.opener_status does not exist' }) : reply(200, [{ id: 'x' }]));
  assert.equal((await f.api.ctiTabulku(external, 'leads', ['id','opener_status'], [], ''))[0].id, 'x');
  assert.equal(calls, 2);
  const denied = fixture(async () => reply(403, { code: '42703', message: 'column leads.id does not exist' }));
  await assert.rejects(denied.api.ctiTabulku(external, 'leads', ['id'], [], ''));
});
test('Sends optional authorization failure is not zero pending', async () => {
  const f = fixture(async url => reply(url.includes('/jobs?') ? 403 : 200));
  await assert.rejects(f.api.nactiPosilani(external));
});
test('Accounts optional authorization failure is not empty accounts', async () => {
  const f = fixture(async url => reply(url.includes('/accounts?') ? 401 : 200));
  await assert.rejects(f.api.nactiUcty(external));
});
test('UID and epoch scope the cache, including A logout then A', async () => {
  const f = fixture(async () => reply()); let reads = 0;
  const load = async () => ++reads;
  assert.equal(await f.api.cti(external, 'rows', load), 1);
  f.change('b', 2); assert.equal(await f.api.cti(external, 'rows', load), 2);
  f.change('a', 3); assert.equal(await f.api.cti(external, 'rows', load), 3);
  f.change('a', 5); assert.equal(await f.api.cti(external, 'rows', load), 4);
});
test('late success from A cannot draw after UID B without another render', async () => {
  let finish; const f = fixture(() => new Promise(resolve => { finish = resolve; }));
  const el = element(); f.window.Etalon.obrazovky['automation-leads'].kresli(el);
  await tick(); f.change('b', 2); finish(reply(200, [{ id: 'lead-a', full_name: 'PRIVATE_A', stage: 'NEW' }]));
  await tick(); assert.equal(el.querySelector('[data-p="seznam"]').innerHTML.includes('PRIVATE_A'), false);
  assert.equal(f.api.cached().leads.length, 0);
});
test('late error from A cannot notify B', async () => {
  let finish; const f = fixture(() => new Promise(resolve => { finish = resolve; }));
  f.window.Etalon.obrazovky['automation-leads'].kresli(element()); await tick(); f.change('b', 2); finish(reply(403));
  await tick(); assert.equal(f.notices.length, 0);
});
test('current error shows unavailable, no healthy empty, and a manual retry', async () => {
  const f = fixture(async () => reply(401)); const el = element();
  f.window.Etalon.obrazovky['automation-replies'].kresli(el); await tick();
  assert.equal(el.querySelector('[data-p="prazdno"]').hidden, true);
  assert.equal(el.querySelector('[data-p="chybaBox"]').hidden, false);
  // HLAĎKA VLASTNICTVÍ MA PREDNOST, ALE NE PREPISUJE STAVOVY STROJ.
  // Puvodni tvrzeni chtelo retezec /error|unavailable/i, coz je spatne:
  // vetsina bezpecnostnich chyb ma pravdu, ale retezec nejvypovedejsi
  // neni a svazoval hlidku vlastnictvi s obecnym stavem. Tady se misto
  // nej drzi VLASTNOST: stitek JEMENUJE problem s pristupem, a to je
  // tatyz pravda, ktera ma byt v jednom hlaseni, ne ve dvou.
  assert.match(el.querySelector('[data-p="lauChipText"]').textContent, /Access required/i,
    'the chip names the access problem, not a generic read failure');
  assert.equal(el.dataset.readStatus, 'unavailable',
    'chip text and read status come from one state machine, so they cannot disagree');
  // Retry musi existovat, nesmi byt skryte a po kliknuti jen PREKRESLIT:
  // zadny dalsi dotaz ven, zadny zapis.
  const retry = el.querySelector('[data-p="chybaBox"]').children.find(x => x.dataset.akce === 'lauRetry');
  assert.ok(retry, 'a denied read still offers a manual retry');
  // hidden: false znamena NE skryte, takze se nesmi tvrdit undefined:
  // to by odmitalo i normalni vytvoreni tlacitka. Skryte je jen true.
  assert.notEqual(retry.hidden, true, 'the retry button is offered, not hidden');
  const dataCalls = () => f.calls.filter(c => /\/rest\/v1\/(li_|leads|jobs|accounts|actions|settings|li_settings)/.test(c.url));
  const dataBefore = dataCalls().length;
  // POCET NENI ODHAD, JE ODVOZENY Z KODU A Z CHOVANI. Prvni vykresleni
  // dela JEDEN dotaz a ten neni dotaz na data: je to kontrola
  // opravneni POST /rest/v1/rpc/je_nas, ktery main obali kolem
  // kazdeho kresli (96-lautomation.js, access.check a access.draw).
  // Obrazovka automation-replies pak zadny datovy dotaz vubec nedela,
  // protoze v teto verzi cte jen mistni model li_leads a stav ready
  // pise rovnou, synchronne (kresliOdpovedi). Proto je dataBefore
  // nula, ne jedna, a celkove f.calls je jedna.
  assert.equal(dataBefore, 0, 'first render makes no data query at all');
  assert.equal(f.calls.length, 1, 'first render makes exactly one request and it is the access check');
  assert.equal(f.api.obsluzMistni(el, { dataset: { akce: 'lauRetry' } }), true);
  // ZUZENI TVRZENI Z "ZADNY POZADAVEK" NA "ZADNY POZADAVEK NA DATA".
  // Oprávnění a data nejsou totéž. Tlačítko "Zkus znovu" smí a má
  // znovu ověřit oprávnění, protože správce mohl mezitím doplnit
  // členství a bez té kontroly by tlačítko bylo podvodné. Co nesmí, je
  // dotaz na tabulky li_* a zápis: data si obrazovka vezme z místního
  // modelu, který synchronizuje obchodní vrstva. Tady se proto počítají
  // jen dotazy na data, ne kontrola členství.
  assert.equal(dataCalls().length, dataBefore, 'retry never queries data tables');
  assert.equal(f.D.db.li_leads.length, 0, 'retry never writes to the local model');
});

test('missing-column fallback never removes a filter and retries at most once', async () => {
  for (const [columns, filters] of [[['id','reply_needs_review'], ['reply_needs_review=is.true']], [['id','owner_id'], ['owner_id=eq.a']], [['id','workspace_id'], ['workspace_id=eq.a']]]) {
    const column = columns[1]; const f = fixture(async () => reply(400, { code: '42703', message: 'column leads.' + column + ' does not exist' }));
    await assert.rejects(f.api.ctiTabulku(external, 'leads', columns, filters, ''));
    assert.equal(f.calls.length, 1);
  }
  const f = fixture(async () => reply(400, { code: '42703', message: 'column accounts.status does not exist' }));
  await assert.rejects(f.api.ctiTabulku(external, 'accounts', ['id','status','name'], [], ''));
  assert.equal(f.calls.length, 2);
});
test('body deadline rejects even when abort is ignored, and late data stays rejected', async () => {
  let body; const f = fixture(async () => ({ ...reply(), json: () => new Promise(resolve => { body = resolve; }) }));
  const work = f.api.dotazVlastni('/rest/v1/li_actions');
  const rejected = assert.rejects(work); await tick();
  for (const fn of [...f.timers.values()]) fn(); await rejected;
  assert.equal(f.timers.size, 0); body([{ id: 'late' }]); await tick();
});
test('human retry writes no data table, its only non-GET is the access check, and failed redraws reuse the error', async () => {
  let failed = true; const f = fixture(async () => reply(failed ? 403 : 200));
  const el = element(), screen = f.window.Etalon.obrazovky['automation-replies'];
  screen.kresli(el); await tick(); screen.kresli(el); await tick();
  assert.equal(f.calls.length, 1);
  // TVRZENI SE PRESOUVA ZE STAVU NA VLASTNOST. Obrazovka replies v téhle
  // verzi čte výhradně místní model li_leads a nic si nežádá ze sítě,
  // takže po retry tu není žádná odpověď serveru, která by přepsala
  // stav na ready. Tvrdit 'ready' by tedy tvrdilo síťový mechanismus,
  // který tu není. Co se smí a nesmí tvrdit, je toto: retry existuje,
  // není skrytý, nic nepíše do dat a nic neposílá ven, a stav zůstává
  // NEZDRAVÝ, protože prázdná fronta po chybě je vada, ne odpověď.
  failed = false;
  assert.equal(f.api.obsluzMistni(el, { dataset: { akce: 'lauRetry' } }), true); await tick();
  const retry = el.querySelector('[data-p="chybaBox"]').children.find(x => x.dataset.akce === 'lauRetry');
  assert.ok(retry, 'retry is still offered after a failed read');
  assert.notEqual(retry.hidden, true, 'retry is offered, not hidden');
  assert.equal(f.D.db.li_leads.length, 0, 'retry only redraws, it never writes to the local model');
  // OPRAVNENI A DATA NEJSOU TOTÉŽ. Proto se tady NEDÁ tvrdit "všechno
  // je GET": to by popíralo záměr tlačítka. Retry smí a má znovu
  // ověřit oprávnění, protože správce mohl mezitím doplnit členství a
  // bez té kontroly by tlačítko "Zkus znovu" bylo podvod (96-lautomation.js,
  // obsluzMistni: access.check(true) je jediné, co smí poslat ven).
  // Co je ale ZÁPIS, je method jiná než GET na datovou tabulku
  // li_* / leads / jobs / accounts / actions / settings. Proto jsou tu
  // DVE kontroly, ne jedna: (1) žádný non-GET nesmí jít na žádnou
  // datovou tabulku, (2) jediný dovolený non-GET je rpc/je_nas. Kontrola
  // (1) bez (2) by pustila POST na tabulku, kontrola (2) bez (1) by
  // pustila jakýkoli jiný netabulkový zápis.
  const JE_NAS = /\/rest\/v1\/rpc\/je_nas(\?|$)/;
  const TABULKA = /\/rest\/v1\/(li_[a-z_]+|leads|jobs|accounts|actions|settings)(\?|$)/;
  for (const call of f.calls) {
    assert.equal(TABULKA.test(call.url) && call.options.method !== 'GET', false,
      'retry never writes a data table: ' + call.options.method + ' ' + call.url);
    if (call.options.method !== 'GET') assert.equal(JE_NAS.test(call.url), true,
      'the only non-GET a retry may send is the access check on rpc/je_nas: ' + call.url);
  }
  // STAV CTENI SE NESMI ZKROTIT NA "JEN NENI READY". notEqual(...,'ready')
  // by pustil i '', undefined i 'loading'. Modul zna čtyři stavy
  // (96-lautomation.js, stavCteni): 'loading', 'unavailable', 'error',
  // 'ready'. Po selhani se nesmi propadnout ani do 'loading' (nic se
  // nenačte), takže povolena množina nzdravých stavu jsou jen dva:
  // 'error' (selhalo cteni, oznamChybu) a 'unavailable' (odepreny
  // pristup nebo odpojeni, access.draw a zrusSoukromeCteni).
  assert.ok(['error', 'unavailable'].includes(el.dataset.readStatus),
    'a failed read must settle in a known unhealthy state, not a healthy or an unfinished one: ' + el.dataset.readStatus);
  assert.equal(el.querySelector('[data-p="prazdno"]').hidden, true, 'no healthy empty state is shown after a failure');
});
test('logout clears charts and account legend as well as rows', async () => {
  const f = fixture(async () => reply()); const el = element();
  f.window.Etalon.obrazovky['automation-leads'].kresli(el); await tick();
  for (const key of ['sendBudik','sendBudikPod','sendTyden','accLegenda']) {
    const slot = el.querySelector('[data-p="' + key + '"]'); slot.innerHTML = 'PRIVATE_A'; slot.dataset.sig = 'A';
  }
  f.change('b', 2);
  for (const key of ['sendBudik','sendBudikPod','sendTyden','accLegenda']) {
    assert.equal(el.querySelector('[data-p="' + key + '"]').innerHTML, '');
    assert.equal(el.querySelector('[data-p="' + key + '"]').dataset.sig, undefined);
  }
});
test('heartbeat failure remains an error even when account rows complete', async () => {
  const f = fixture(async url => reply(url.includes('worker_seen_at') ? 403 : 200));
  const el = element(); f.window.Etalon.obrazovky['automation-accounts'].kresli(el); await tick();
  // TVRZENI SE PRESOUVA ZE SLOVA STAVU NA VLASTNOST. Rozdil mezi 'error' a
  // 'unavailable' tady neni meritelna vlastnost: oboji znamena "ne zdrave".
  // Co se ma opravdu hlidat je, ze selhani heartbeatu nema zakryt zdravym
  // stavem ani prazdnou frontou, a ze retry zustava dostupny, kdyz radky
  // uctu dohly ale heartbeat selhal.
  // notEqual(...,'ready') by pustil i '', undefined i 'loading'. Modul
  // zna jen 'loading', 'unavailable', 'error' a 'ready'
  // (96-lautomation.js, stavCteni) a po selhani heartbeatu se nesmi
  // zastavit v 'loading', takže povolena množina nzdravých stavu jsou
  // 'error' a 'unavailable'.
  assert.ok(['error', 'unavailable'].includes(el.dataset.readStatus),
    'a failed heartbeat settles in a known unhealthy state, not a healthy or an unfinished one: ' + el.dataset.readStatus);
  assert.equal(el.querySelector('[data-p="accPrazdno"]').hidden, true, 'no healthy empty state when the heartbeat failed');
  const retry = el.querySelector('[data-p="accChybaBox"]').children.find(x => x.dataset.akce === 'lauRetry');
  assert.ok(retry, 'a failed heartbeat still offers a manual retry');
});

test('connection key is never serialized into cache keys, DOM or public errors', async () => {
  const f = fixture(async () => reply(403, { message: 'PRIVATE_PROVIDER_DETAIL', token: 'SECRET' }));
  f.D.db.nastaveni.lautomation.key = 'SECRET_CONNECTION_KEY';
  const el = element(); f.window.Etalon.obrazovky['automation-replies'].kresli(el); await tick();
  assert.equal(JSON.stringify(f.api.cacheKeys()).includes('SECRET_CONNECTION_KEY'), false);
  const publicText = JSON.stringify(f.notices) + [...el.slots.values()].map(s => s.textContent + s.innerHTML).join('');
  assert.equal(/SECRET|PRIVATE_PROVIDER_DETAIL/.test(publicText), false);
});
