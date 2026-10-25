/* Datová cesta bez sítě a bez provozních záznamů. Jen strukturální
   pole, číselné identifikátory a hodnoty názvů polí v paměti VM. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Mirrors only the quoted IN shape emitted here, not a general REST parser.
// PostgREST QueryParams.hs pQuotedValue: backslash escapes the next character;
// JSON \n / \u escapes are not interpreted by this grammar.
function quotedIn(value) {
  assert(value.startsWith('in.(') && value.endsWith(')'));
  const body = value.slice(4, -1), values = [];
  let i = 0;
  while (i < body.length) {
    assert.equal(body[i++], '"');
    let item = '', closed = false;
    while (i < body.length) {
      const c = body[i++];
      if (c === '\\') { assert(i < body.length); item += body[i++]; }
      else if (c === '"') { closed = true; break; }
      else item += c;
    }
    assert(closed); values.push(item);
    if (i < body.length) { assert.equal(body[i++], ','); assert(i < body.length); }
  }
  return values;
}

function prostredi(sharedTables) {
  const tables = sharedTables || new Map();
  const calls = [];
  let fetchReply = null;
  let identity = 'A', accessToken = 'token-old', lastIdentity = identity;
  let accountEpoch = 0, refreshReply = null;
  let D = null, S = null;
  function sessionEpoch() {
    if (identity !== lastIdentity) {
      lastIdentity = identity;
      accountEpoch++;
      if (S) S.resetRelace();
      if (D) D.resetRelace();
    }
    return accountEpoch;
  }
  let beforeWrite = null;
  let failPage = false;
  let afterGet = null;
  let writeReply = null;
  let repeatPage = false;
  let timer = null;
  const ctx = {
    window: { Etalon: {}, addEventListener() {} },
    console: { error() {}, info() {} }, Date, AbortController,
    setTimeout: () => 0, clearTimeout() {}, setInterval(fn) { timer = fn; return 0; },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    navigator: { onLine: true }, location: { protocol: 'https:' },
    async fetch(raw, options) {
      const url = new URL(raw);
      const table = url.pathname.split('/').pop();
      calls.push({ table, method: options.method, url,
        authorization: options.headers && options.headers.Authorization });
      if (fetchReply) {
        const response = await fetchReply({ table, method: options.method, url, options,
          authorization: options.headers && options.headers.Authorization });
        if (response !== null && response !== undefined) return response;
      }
      let rows = tables.get(table) || [];
      if (options.method === 'POST') {
        // Telo neni vzdy davka. Běžné kolekce se posílají po dávkách
        // (pole), ale Lov posílá jeden objekt, když je záznam nový, a
        // jeho compare-and-swap je na jednom id. Dvojka, ktera by čekala
        // vzdy pole, spadla by na forEach a chyba by vyšla jako síť,
        // tedy ticho a fronta by nikdy nevyprázdnila.
        const parsed = JSON.parse(options.body);
        const body = Array.isArray(parsed) ? parsed : [parsed];
        if (beforeWrite) { const hook = beforeWrite; beforeWrite = null; await hook(); }
        body.forEach(row => {
          rows = rows.filter(old => old.id !== row.id);
          rows.push({ ...row, zmeneno: new Date(0).toISOString() });
        });
        tables.set(table, rows);
        if (writeReply) return writeReply(body, options);
        return new Response(JSON.stringify(body), { status: 201 });
      }
      if (options.method === 'PATCH') {
        // Porovnani a zapis v jednom: Lov posila eq.<id> a vedle nej
        // zmeneno=eq.<cas>, aby se soucasny zapis nepridal, kdyz ho
        // mezitim prepsal jin. in.(...) je casove deleni na vypnimute
        // zakazky a zustava.
        const filtr = url.searchParams.get('id') || '';
        const cas = url.searchParams.get('zmeneno') || '';
        const verze = url.searchParams.get('verze') || '';
        const dotcene = filtr.startsWith('eq.')
          ? rows.filter(row => String(row.id) === filtr.slice(3) &&
            (!cas || row.zmeneno === cas.slice(3)) &&
            (!verze || Number(row.verze) === Number(verze.slice(3))))
          : rows.filter(row => quotedIn(filtr).includes(String(row.id)));
        if (beforeWrite) { const hook = beforeWrite; beforeWrite = null; await hook(); }
        const affected = dotcene;
        affected.forEach(row => {
          const verze = Number.isInteger(row.verze) ? row.verze + 1 : null;
          Object.assign(row, JSON.parse(options.body));
          if (verze !== null) row.verze = verze;
        });
        if (writeReply) return writeReply(affected, options);
        return new Response(JSON.stringify(affected));
      }
      // A filter that this narrow REST double cannot model must fail closed.
      for (const [key, value] of url.searchParams) {
        assert(['select', 'order', 'offset', 'limit', 'zmeneno', 'verze', 'id', 'uid'].includes(key), 'Unsupported REST parameter: ' + key);
        if (key === 'select') assert.equal(value, '*');
        if (key === 'zmeneno') {
          assert(value.startsWith('gte.') || value.startsWith('eq.'));
          rows = value.startsWith('eq.')
            ? rows.filter(row => row.zmeneno === value.slice(3))
            : rows.filter(row => row.zmeneno >= value.slice(4));
        }
        if (key === 'verze') {
          assert(value.startsWith('eq.'));
          rows = rows.filter(row => Number(row.verze) === Number(value.slice(3)));
        }
        if (key === 'id' || key === 'uid') {
          // PostgREST pSingleVal keeps raw URL-decoded scalar text. Unlike
          // in.(...) list elements, gt./eq. do not strip quotation marks.
          assert(value.startsWith('gt.') || value.startsWith('eq.'));
          if (value.startsWith('eq.')) { rows = rows.filter(row => row[key] === value.slice(3)); continue; }
          const boundary = value.slice(3);
          if (!repeatPage) rows = rows.filter(row => row[key] > boundary);
        }
      }
      // Porovnani a zapis v jednom si po ridku sahaji i na order: GET
      // /rest/v1/li_accounts?id=eq.<id>&select=* ho neposila, protoze
      // jeden radek neni co tridit. Bez toho by dvojka spadla na prazdnem
      // order a chyba by vyrazila jako sit, tedy ticho.
      const order = url.searchParams.get('order');
      if (order !== null) {
        assert(['zmeneno.asc,id.asc', 'zmeneno.asc,uid.asc', 'id.asc', 'uid.asc'].includes(order), 'Unsupported REST order');
      }
      const keys = (order || 'id.asc').split(',').map(x => x.split('.')[0]);
      rows = rows.slice().sort((a, b) => {
        for (const key of keys) { if (a[key] < b[key]) return -1; if (a[key] > b[key]) return 1; }
        return 0;
      });
      const offset = Number(url.searchParams.get('offset')) || 0;
      if (failPage && table === 'klienti' && (offset > 0 || url.searchParams.has('id'))) return new Response('{}', { status: 500 });
      // The server can cap a page below the requested 200 rows.
      const take = Math.min(Number(url.searchParams.get('limit')) || 1000, 137);
      const page = rows.slice(offset, offset + take);
      const response = new Response(JSON.stringify(page), { headers: {
        'content-range': page.length ? offset + '-' + (offset + page.length - 1) + '/' + rows.length : '*/' + rows.length
      } });
      if (afterGet) await afterGet({ table, url, page });
      return response;
    }
  };
  ctx.window.Etalon.ucet = {
    mam: () => !!accessToken, token: () => accessToken, klic: () => 'key',
    adresa: () => 'https://database.invalid', kdo: () => ({ uid: identity }),
    epoch: sessionEpoch, obnov: () => Promise.resolve(refreshReply ? refreshReply() : 'ticho')
  };
  vm.createContext(ctx);
  for (const file of ['data.js', 'sklad.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, file), 'utf8'), ctx);
  D = ctx.window.Etalon.data;
  S = ctx.window.Etalon.sklad;
  D.skladZapis(new Date(0).toISOString(), '');
  return { ctx, D, S, tables, calls, tick: () => timer && timer(), respond: fn => { fetchReply = fn; },
    intercept: fn => { beforeWrite = fn; }, afterGet: fn => { afterGet = fn; }, reply: fn => { writeReply = fn; },
    repeat: value => { repeatPage = value; }, fail: value => { failPage = value; },
    session: {
      epoch: sessionEpoch, setToken: value => { accessToken = String(value); },
      setIdentity: value => { identity = String(value); accessToken = 'token-' + identity; },
      refresh: fn => { refreshReply = fn; }
    }
  };
}

(async () => {
  const { D, S, tables, intercept } = prostredi();
  assert.equal(D.MODULY.length, 20);
  assert.equal(new Set(D.MODULY.map(x => x.kam)).size, 20);
  assert(D.KOLEKCE_NAHORU.includes('aktivity'));
  assert(D.KOLEKCE_NAHORU.indexOf('aktivity') > D.KOLEKCE_NAHORU.indexOf('kontakty'));
  D.zmen(db => {
    db.klienti.push({ id: '1', web: 'Web', stitky: ['Label'] });
    db.kontakty.push({ id: '1', klient: '1', role: 'Role' });
    db.aktivity.push({ id: '1', klient: '1', kontakt: '1', text: 'Text', dalsiKrok: 'Next step' });
    db.seoData = { slova: [], audit: [], gsc: { radky: [] } };
  });
  assert.equal((await S.odesli()).zbylo, 0);
  assert.equal(tables.get('klienti')[0].verze, 0, 'version is persisted as a SQL column');
  assert.equal(tables.get('klienti')[0].data.verze, undefined, 'version is not hidden in JSON data');
  assert.equal(tables.get('klienti')[0].web, 'Web');
  assert.equal(tables.get('aktivity')[0].dalsikrok, 'Next step');
  assert.equal(tables.get('seodata')[0].id, 'hlavni');
  D.zmen(db => { db.klienti = []; db.kontakty = []; db.aktivity = []; db.seoData = {}; }, true);
  const localCas = prostredi();
  localCas.D.zmen(db => { db.klienti.push({ id: 'cas-local', verze: 2, jmeno: 'Current' }); });
  let localRan = false;
  const staleLocal = db => { localRan = true; db.klienti[0].jmeno = 'Overwritten'; };
  staleLocal._verze = { 'klienti/cas-local': 1 };
  assert.throws(() => localCas.D.zmen(staleLocal), error => error.kod === 'konflikt');
  assert.equal(localRan, false, 'stale local CAS must reject before applying its mutation');
  assert.equal(localCas.D.db.klienti[0].jmeno, 'Current', 'CAS conflict must preserve local data');
  localCas.D.zmen(db => { db.klienti[0].jmeno = 'Accepted local edit'; });
  assert.equal(localCas.D.db.klienti[0].verze, 3, 'successful local edit advances its record version');

  const remoteCas = prostredi();
  remoteCas.D.zmen(db => { db.klienti.push({ id: 'cas-remote', verze: 3, jmeno: 'Old' }); });
  remoteCas.D.zmen(db => { db.klienti[0] = { id: 'cas-remote', verze: 7, jmeno: 'Server' }; }, true);
  assert.equal(remoteCas.D.db.klienti[0].verze, 7, 'silent server update preserves authoritative version');


  assert.equal((await S.stahni(true)).veta, '');
  assert.equal(D.db.aktivity[0].dalsiKrok, 'Next step');
  assert.equal(D.db.klienti[0].web, 'Web');
  assert.equal(D.db.klienti[0].stitky[0], 'Label');
  assert.equal(D.db.kontakty[0].role, 'Role');
  assert(Array.isArray(D.db.seoData.gsc.radky));

  const cas = prostredi();
  cas.tables.set('klienti', [{
    id: 'cas', jmeno: 'Server value', verze: 0, data: { verze: 99 }, zmeneno: new Date(0).toISOString()
  }]);
  await cas.S.stahni(true);
  assert.equal(cas.D.db.klienti[0].verze, 0, 'SQL version wins over a stale JSON field');
  cas.D.zmen(db => { db.klienti[0].jmeno = 'Local stale value'; });
  cas.tables.get('klienti')[0].jmeno = 'Concurrent server value';
  cas.tables.get('klienti')[0].verze = 1;
  const casResult = await cas.S.odesli();
  assert.equal(casResult.zbylo, 1, 'stale write remains queued for conflict resolution');
  assert.equal(cas.tables.get('klienti')[0].jmeno, 'Concurrent server value', 'stale client must not overwrite server update');
  const staleDelete = prostredi();
  staleDelete.tables.set('klienti', [{
    id: 'cas-delete', jmeno: 'Server value', verze: 0, zmeneno: new Date(0).toISOString()
  }]);
  await staleDelete.S.stahni(true);
  staleDelete.D.zmen(db => { db.klienti = []; });
  staleDelete.tables.get('klienti')[0].verze = 1;
  staleDelete.tables.get('klienti')[0].jmeno = 'Concurrent server value';
  const deleteResult = await staleDelete.S.odesli();
  assert.equal(deleteResult.zbylo, 1, 'stale delete remains queued for conflict resolution');
  assert.equal(staleDelete.tables.get('klienti')[0].smazano, undefined, 'stale delete must not tombstone newer server data');
  const burst = prostredi();
  burst.tables.set('klienti', [{
    id: 'burst', jmeno: 'Initial', web: 'Before', verze: 0, zmeneno: new Date(0).toISOString()
  }]);
  await burst.S.stahni(true);
  burst.D.zmen(db => { db.klienti[0].jmeno = 'First edit'; });
  burst.D.zmen(db => { db.klienti[0].web = 'Second edit'; });
  assert.equal(burst.D.db.klienti[0].verze, 2, 'coalesced offline edits advance locally');
  assert.equal((await burst.S.odesli()).zbylo, 0);
  assert.equal(burst.tables.get('klienti')[0].verze, 1, 'one coalesced request advances server once');
  assert.equal(burst.D.db.klienti[0].verze, 1, 'ack reconciles local version to server authority');
  burst.D.zmen(db => { db.klienti[0].jmeno = 'Third edit'; });
  assert.equal(burst.D.fronta()[0].ocekavanaVerze, 1, 'next edit uses acknowledged server version');
  assert.equal((await burst.S.odesli()).zbylo, 0);
  assert.equal(burst.tables.get('klienti')[0].verze, 2);


  const shared = new Map([['klienti', [{
    id: 'two-devices', jmeno: 'Before', verze: 0, zmeneno: new Date(0).toISOString()
  }]]]);
  const deviceA = prostredi(shared);
  const deviceB = prostredi(shared);
  await deviceA.S.stahni(true);
  await deviceB.S.stahni(true);
  deviceA.D.zmen(db => { db.klienti[0].jmeno = 'Device A'; });
  deviceB.D.zmen(db => { db.klienti[0].jmeno = 'Device B'; });
  assert.equal((await deviceA.S.odesli()).zbylo, 0);
  assert.equal((await deviceB.S.odesli()).zbylo, 1, 'second stale device must keep conflicting edit queued');
  assert.equal(shared.get('klienti')[0].jmeno, 'Device A', 'second device cannot overwrite first device');
  const distinct = new Map([['klienti', [{
    id: 'two-fields', jmeno: 'Name', web: 'Old website', verze: 0, zmeneno: new Date(0).toISOString()
  }]]]);
  const nameDevice = prostredi(distinct);
  const webDevice = prostredi(distinct);
  await nameDevice.S.stahni(true);
  await webDevice.S.stahni(true);
  nameDevice.D.zmen(db => { db.klienti[0].jmeno = 'New name'; });
  webDevice.D.zmen(db => { db.klienti[0].web = 'New website'; });
  assert.equal((await nameDevice.S.odesli()).zbylo, 0);
  assert.equal((await webDevice.S.odesli()).zbylo, 1, 'different-field stale edit must also conflict');
  assert.equal(distinct.get('klienti')[0].jmeno, 'New name');
  assert.equal(distinct.get('klienti')[0].web, 'Old website');
  assert.equal(webDevice.S.doruceni(), 'conflict', 'conflict state is explicit');
  const beforeTick = webDevice.calls.length;
  webDevice.tick();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(webDevice.calls.length, beforeTick, 'automatic sync stays paused after conflict');

  await S.stahni(true);
  D.frontaUber(D.fronta());
  // Odpověď na první editaci nesmí vyhodit druhou editaci z fronty.
  D.zmen(db => { db.aktivity[0].text = 'Text 1'; });
  intercept(() => { D.zmen(db => { db.aktivity[0].text = 'Text 2'; }); });
  const inFlight = await S.odesli();
  assert.equal(inFlight.zbylo, 1, JSON.stringify(D.fronta()));
  assert.equal(tables.get('aktivity')[0].text, 'Text 1');
  const followUp = await S.odesli();
  assert.equal(followUp.zbylo, 0, JSON.stringify({ result: followUp, queue: D.fronta() }));
  assert.equal(tables.get('aktivity')[0].text, 'Text 2');

  // Smazání nového záznamu během POST musí po jeho doběhnutí poslat PATCH.
  D.zmen(db => { db.aktivity.push({ id: '2', text: 'Text' }); });
  intercept(() => { D.zmen(db => { db.aktivity = db.aktivity.filter(x => x.id !== '2'); }); });
  assert.equal((await S.odesli()).zbylo, 1);
  const deletedAfterPost = await S.odesli();
  assert.equal(deletedAfterPost.zbylo, 0, JSON.stringify({ result: deletedAfterPost, queue: D.fronta(), row: tables.get('aktivity').find(x => x.id === '2') }));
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

  const concurrent = prostredi();
  concurrent.D.zmen(db => db.aktivity.push({ id: 'one-send', text: 'Text' }));
  let release;
  const held = new Promise(resolve => { release = resolve; });
  concurrent.intercept(() => held);
  const send1 = concurrent.S.odesli();
  const send2 = concurrent.S.odesli();
  release();
  await Promise.all([send1, send2]);
  assert.equal(concurrent.calls.filter(c => c.method === 'POST').length, 1, 'Concurrent sends share the same in-flight queue');

  // A successful status with no affected identity cannot acknowledge a write.
  for (const status of [200, 204]) {
    const ack = prostredi();
    ack.D.zmen(db => db.aktivity.push({ id: 'ack', text: 'Text' }));
    ack.reply(() => new Response(status === 200 ? '[]' : null, { status }));
    const result = await ack.S.odesli();
    assert.equal(result.poslano, 0, 'Empty 2xx response cannot count as saved');
    assert.equal(ack.D.fronta().length, 1);
    assert.equal(result.delivery, 'unknown');
  }
  const wrongIdentity = prostredi();
  wrongIdentity.D.zmen(db => db.aktivity.push({ id: 'expected', text: 'Text' }));
  wrongIdentity.reply(() => new Response('[{"id":"other"}]'));
  assert.equal((await wrongIdentity.S.odesli()).delivery, 'unknown');
  assert.equal(wrongIdentity.D.fronta().length, 1);
  const missingDelete = prostredi();
  missingDelete.D.zmen(db => db.aktivity.push({ id: 'deleted', text: 'Text' }));
  assert.equal((await missingDelete.S.odesli()).delivery, 'acknowledged');
  missingDelete.D.zmen(db => { db.aktivity = []; });
  missingDelete.reply(() => new Response('[]'));
  assert.equal((await missingDelete.S.odesli()).delivery, 'conflict');
  assert.equal(missingDelete.D.fronta().length, 1);

  const quoted = prostredi();
  const quotedId = 'quote"\\and,comma\nline';
  quoted.D.zmen(db => db.aktivity.push({ id: quotedId, text: 'Text' }));
  await quoted.S.odesli();
  quoted.D.zmen(db => { db.aktivity = []; });
  assert.equal((await quoted.S.odesli()).delivery, 'acknowledged', 'Delete must preserve the exact primary key');
  assert.equal(quoted.tables.get('aktivity')[0].smazano, true);

  const unknown = prostredi();
  unknown.D.zmen(db => db.aktivity.push({ id: 'unknown', text: 'Text' }));
  unknown.reply(() => { throw new Error('response lost after server commit'); });
  assert.equal((await unknown.S.odesli()).delivery, 'unknown');
  const writeCount = unknown.calls.filter(c => c.method === 'POST').length;
  await unknown.S.odesli();
  assert.equal(unknown.calls.filter(c => c.method === 'POST').length, writeCount, 'Unknown commit cannot trigger blind upsert retry');
  assert.equal(unknown.D.fronta().length, 1);
  const denied = prostredi();
  denied.D.zmen(db => db.aktivity.push({ id: 'denied', text: 'Text' }));
  denied.reply(() => new Response('{}', { status: 403 }));
  assert.equal((await denied.S.odesli()).delivery, 'failed');
  assert.equal(denied.D.fronta().length, 1);
  // Po 401 se refresh pustí jen jednou a retry musí nést nový token.
  const refreshed = prostredi();
  let firstWrite = true;
  refreshed.respond(async () => {
    if (!firstWrite) return null;
    firstWrite = false;
    return new Response('{}', { status: 401 });
  });
  refreshed.session.refresh(() => {
    refreshed.session.setToken('token-new');
    return 'ok';
  });
  refreshed.D.zmen(db => db.aktivity.push({ id: 'refresh', text: 'Text' }));
  const refreshedResult = await refreshed.S.odesli();
  const refreshedPosts = refreshed.calls.filter(call => call.method === 'POST');
  assert.equal(refreshedPosts.length, 2, '401 allows exactly one signed retry');
  assert.deepEqual(refreshedPosts.map(call => call.authorization), ['Bearer token-old', 'Bearer token-new']);
  assert.equal(refreshedResult.poslano, 1);
  assert.equal(refreshedResult.delivery, 'acknowledged');
  assert.equal(refreshed.D.fronta().length, 0);
  assert.equal(refreshed.tables.get('aktivity')[0].id, 'refresh');

  for (const refreshResult of ['konec', 'ticho']) {
    const stale = prostredi();
    stale.respond(() => new Response('{}', { status: 401 }));
    stale.session.refresh(() => refreshResult);
    stale.D.zmen(db => db.aktivity.push({ id: 'stale', text: 'Text' }));
    const result = await stale.S.odesli();
    assert.equal(result.poslano, 0);
    assert.equal(result.delivery, 'failed');
    assert.equal(stale.D.fronta().length, 1);
    assert.equal(stale.calls.filter(call => call.method === 'POST').length, 1);
    assert(!stale.tables.has('aktivity'), '401 must not be applied as a server write');
  }

  const fenced = prostredi();
  let releaseA, enteredA, delayedAuthorization;
  const heldA = new Promise(resolve => { releaseA = resolve; });
  const requestA = new Promise(resolve => { enteredA = resolve; });
  fenced.respond(async ({ authorization }) => {
    delayedAuthorization = authorization;
    enteredA();
    await heldA;
    return new Response('[{"id":"epoch"}]', { status: 201 });
  });
  fenced.D.zmen(db => db.aktivity.push({ id: 'epoch', text: 'Text' }));
  const sendA = fenced.S.odesli();
  await requestA;
  assert.equal(delayedAuthorization, 'Bearer token-old');
  fenced.session.setIdentity('B');
  releaseA();
  const fencedResult = await sendA;
  assert.equal(fencedResult.delivery, 'cancelled');
  assert.equal(fencedResult.poslano, 0);
  assert.equal(fenced.session.epoch(), 1);
  assert.equal(fenced.D.db.aktivity.length, 0);
  assert.equal(fenced.calls.filter(call => call.method === 'POST').length, 1);
  assert(!fenced.calls.some(call => call.authorization === 'Bearer token-B'));
  assert(!fenced.tables.has('aktivity'));

  const sameIdentity = prostredi();
  let releaseSame, enteredSame;
  const heldSame = new Promise(resolve => { releaseSame = resolve; });
  const requestSame = new Promise(resolve => { enteredSame = resolve; });
  sameIdentity.respond(async () => { enteredSame(); await heldSame; return null; });
  sameIdentity.D.zmen(db => db.aktivity.push({ id: 'same', text: 'Text' }));
  const sameEpoch = sameIdentity.session.epoch();
  const sendSame = sameIdentity.S.odesli();
  await requestSame;
  sameIdentity.session.setToken('token-new');
  assert.equal(sameIdentity.session.epoch(), sameEpoch);
  releaseSame();
  const sameResult = await sendSame;
  const samePosts = sameIdentity.calls.filter(call => call.method === 'POST');
  assert.equal(sameResult.poslano, 1);
  assert.equal(sameResult.delivery, 'acknowledged');
  assert.equal(sameIdentity.D.fronta().length, 0);
  assert.equal(samePosts.length, 1);
  assert.equal(samePosts[0].authorization, 'Bearer token-old');
  assert.equal(sameIdentity.tables.get('aktivity')[0].id, 'same');

  // A's update commits after A was read but before B advances the old watermark.
  const race = prostredi();
  race.tables.set('klienti', [{ id: '1', jmeno: 'Before', zmeneno: '2026-01-01T00:00:01Z' }]);
  race.tables.set('zakazky', [{ id: '1', nazev: 'Before', zmeneno: '2026-01-01T00:00:01Z' }]);
  let changed = false;
  race.afterGet(({ table }) => {
    if (table !== 'klienti' || changed) return;
    changed = true;
    race.tables.get('klienti')[0].jmeno = 'After';
    race.tables.get('klienti')[0].zmeneno = '2026-01-01T00:00:02Z';
    race.tables.get('zakazky')[0].zmeneno = '2026-01-01T00:00:03Z';
  });
  await race.S.stahni(true);
  await race.S.stahni(false);
  assert.equal(race.D.db.klienti[0].jmeno, 'After', 'A update must not disappear below B watermark');
  // Transaction-start now() can precede the previous pull even if it commits later.
  race.tables.get('klienti')[0].jmeno = 'Late commit';
  race.tables.get('klienti')[0].zmeneno = '2026-01-01T00:00:00Z';
  await race.S.stahni(false);

  assert.equal(race.D.db.klienti[0].jmeno, 'Late commit');

  const bulk = prostredi();
  bulk.tables.set('klienti', Array.from({ length: 401 }, (_, i) => ({ id: String(i + 1), zmeneno: new Date(0).toISOString() })));
  assert.equal((await bulk.S.stahni(true)).stazeno, 401);
  assert.equal(bulk.D.db.klienti.length, 401);
  assert.equal(bulk.calls.filter(x => x.table === 'klienti').length, 4, 'Three capped pages plus explicit EOF');
  const last = bulk.D.skladStav().kdy;
  bulk.fail(true);
  assert((await bulk.S.stahni(true)).veta);
  assert.equal(bulk.D.skladStav().kdy, last, 'Částečné stažení nesmí posunout značku');
  assert.equal(bulk.D.db.klienti.length, 401);
  const moving = prostredi();
  moving.tables.set('klienti', Array.from({ length: 401 }, (_, i) => ({
    id: String(i + 1).padStart(4, '0'), jmeno: 'Before', zmeneno: '2026-01-01T00:00:00Z'
  })));
  let moved = false;
  moving.afterGet(({ table }) => {
    if (table !== 'klienti' || moved) return;
    moved = true;
    moving.tables.get('klienti')[0].jmeno = 'After';
    moving.tables.get('klienti')[0].zmeneno = '2026-02-01T00:00:00Z';
    moving.tables.get('klienti')[399].smazano = true;
    moving.tables.get('klienti').push({ id: '0000', jmeno: 'Inserted behind cursor', zmeneno: '2025-01-01T00:00:00Z' });
  });
  await moving.S.stahni(true);
  assert.equal(moving.D.db.klienti.length, 400, 'Timestamp change must not displace a later page row');
  assert(!moving.D.db.klienti.some(x => x.id === '0400'), 'Tombstone must be applied');
  await moving.S.stahni(false);
  assert.equal(moving.D.db.klienti.find(x => x.id === '0001').jmeno, 'After');
  assert(moving.D.db.klienti.some(x => x.id === '0000'), 'Next full scan includes inserts behind the prior cursor');
  moving.D.zmen(db => { db.klienti.find(x => x.id === '0001').jmeno = 'Pending'; });
  await moving.S.stahni(false);
  assert.equal(moving.D.db.klienti.find(x => x.id === '0001').jmeno, 'Pending');
  const stuck = prostredi();
  stuck.tables.set('klienti', [{ id: '1', jmeno: 'Never applied' }]);
  stuck.repeat(true);
  assert((await stuck.S.stahni(true)).veta, 'Non-progress page must fail, not spin or partially apply');
  assert.equal(stuck.D.db.klienti.length, 0);

  // Lov (automatizace, vetev automatizace-final). Tyhle kontroly nebyly
  // v mainu, hlavni cast tohoto souboru je. Ctyri veci: podpis uctu
  // se nesmí ztratit jen proto, ze prisel heartbeat, skutecny spor dvou
  // editaci musi zustat ve fronte, a rozhrani, ktere ma v databazi
  // hotovou práci, nesmí poslat znovu.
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


  console.log('Sklad: CRM/SEO roundtrip, queue races, affected-row ack, unknown commit, full-read interleavings, cap137, tombstones, failed-page atomicity and Lov account/job races passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
