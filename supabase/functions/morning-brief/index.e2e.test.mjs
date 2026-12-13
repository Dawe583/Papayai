// D108b - end-to-end test orchestrace Edge Function v Node.
// Deno API je shimovano; TypeScript se bundluje esbuildem za behu.
// Mock: Supabase REST + push endpoint pres intercept globalThis.fetch.
// Zadna vymyslena data: digest se skutecne sestavi, zasifruje a "odesle".

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

// --- In-memory Supabase REST -------------------------------------------

function makeRestState() {
  return {
    subscriptions: [],
    invoices: [],
    patched: [],
    deleted: [],
    pushed: [],
  };
}

function installFetchMock(state) {
  const original = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    const method = (init.method || 'GET').toUpperCase();
    const u = new URL(url);

    if (u.hostname === 'push.example.test') {
      const rawBody = init.body;
      const bodyBytes = rawBody instanceof ArrayBuffer
        ? new Uint8Array(rawBody)
        : ArrayBuffer.isView(rawBody)
          ? new Uint8Array(rawBody.buffer, rawBody.byteOffset, rawBody.byteLength)
          : new Uint8Array(0);
      const flatHeaders = {};
      for (const [k, v] of Object.entries(init.headers || {})) flatHeaders[k.toLowerCase()] = v;
      state.pushed.push({ headers: flatHeaders, bodyBytes });
      if (url.includes('dead')) return new Response('gone', { status: 410 });
      return new Response('ok', { status: 201 });
    }

    if (!u.hostname.includes('supabase.test')) return original(input, init);

    const path = u.pathname;
    if (path.endsWith('/rest/v1/push_subscriptions')) {
      if (method === 'GET') {
        const rows = state.subscriptions.filter((s) => s.enabled === true);
        return new Response(JSON.stringify(rows), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (method === 'PATCH') {
        const id = u.searchParams.get('id')?.replace('eq.', '');
        const body = JSON.parse(typeof init.body === 'string' ? init.body : '{}');
        const row = state.subscriptions.find((s) => String(s.id) === id);
        if (row) Object.assign(row, body);
        state.patched.push({ id, body });
        return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (method === 'DELETE') {
        const id = u.searchParams.get('id')?.replace('eq.', '');
        state.deleted.push(id);
        state.subscriptions = state.subscriptions.filter((s) => String(s.id) !== id);
        return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
    }
    if (path.endsWith('/rest/v1/faktury')) {
      const owner = u.searchParams.get('owner_user_id')?.replace('eq.', '');
      const beforeDate = u.searchParams.get('splatnost')?.replace('lt.', '');
      const rows = state.invoices.filter((inv) =>
        inv.owner_user_id === owner && (!beforeDate || inv.splatnost < beforeDate) &&
        (u.searchParams.get('smazano') !== 'eq.false' || !inv.smazano) &&
        (u.searchParams.get('castka') !== 'gt.0' || inv.castka > 0) &&
        (u.searchParams.get('zaplaceno') !== 'is.null' || !inv.zaplaceno) &&
        (u.searchParams.get('stav') !== 'eq.unpaid' || inv.stav === 'unpaid')
      );
      state.fetchedInvoices = rows.map((row) => row.cislo);
      return new Response(JSON.stringify(rows), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response('not found', { status: 404 });
  };
  return () => { globalThis.fetch = original; };
}

// --- Deno shim + bundlovani --------------------------------------------

let handlerFn = null;

before(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mb-e2e-'));
  const out = join(dir, 'index.mjs');
  await build({
    entryPoints: [join(here, 'index.ts')],
    bundle: true,
    format: 'esm',
    outfile: out,
    logLevel: 'silent',
  });

  globalThis.Deno = {
    env: {
      toObject: () => ({
        SUPABASE_URL: 'https://proj.supabase.test',
        SUPABASE_SECRET_KEYS: JSON.stringify({ default: 'sb_secret_test_key' }),
        VAPID_PRIVATE_JWK: process.env.__TEST_VAPID_PRIVATE_JWK,
        VAPID_PUBLIC_KEY: process.env.__TEST_VAPID_PUBLIC_KEY,
        VAPID_SUBJECT: 'mailto:test@example.test',
        BRIEF_SCHEDULER_SECRET: 'test-scheduler-secret-e2e',
      }),
    },
    serve: (handler) => { handlerFn = handler; return { finished: Promise.resolve() }; },
  };
  // Test VAPID keypair: generujeme realny P-256 par, zadne fixni vymyslene hodnoty.
  const { generateKeyPairSync } = await import('node:crypto');
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const privJwk = privateKey.export({ format: 'jwk' });
  const pubJwk = publicKey.export({ format: 'jwk' });
  const uncompressed = Buffer.concat([
    Buffer.from([4]),
    Buffer.from(pubJwk.x, 'base64url'),
    Buffer.from(pubJwk.y, 'base64url'),
  ]);
  process.env.__TEST_VAPID_PRIVATE_JWK = JSON.stringify(privJwk);
  process.env.__TEST_VAPID_PUBLIC_KEY = uncompressed.toString('base64url');
  await import(out);
});

function post(secret = 'test-scheduler-secret-e2e') {
  const headers = {};
  if (secret) headers['x-brief-secret'] = secret;
  return new Request('https://fn.test/', { method: 'POST', headers });
}


// UA (browser) klice: generujeme skutecny P-256 par + 16b auth, jako Push API.
async function makeUaKeys() {
  const pair = await globalThis.crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const raw = new Uint8Array(await globalThis.crypto.subtle.exportKey('raw', pair.publicKey));
  const auth = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const b64u = (bytes) => Buffer.from(bytes).toString('base64url');
  return { p256dh: b64u(raw), auth: b64u(auth) };
}

// --- Testy --------------------------------------------------------------


/* Zmrazeni casu pro casove zavisle scenare: handler cte new Date()/Date.now()
   interne bez injekce, tak test prepise globalni Date na dobu behu. Bezpecne
   v ramci souboru - node runner izoluje soubory do vlastnich procesu. */
function freezeTime(iso) {
  const RealDate = Date;
  const fixed = new RealDate(iso).getTime();
  class MockDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(fixed);
      else super(...args);
    }
    static now() { return fixed; }
  }
  globalThis.Date = MockDate;
  return () => { globalThis.Date = RealDate; };
}

test('e2e: due subscription dostane zasifrovany push a PATCH last_sent', async () => {
  const state = makeRestState();
  state.subscriptions.push({
    id: 'sub-1', owner_user_id: 'user-a', enabled: true,
    endpoint: 'https://push.example.test/live-endpoint',
    ...(await makeUaKeys()),
    hour: 0, minute: 0, timezone: 'UTC', last_sent_local_date: null,
  });
  state.invoices.push(
    { owner_user_id: 'user-a', cislo: 'INV-1', castka: 5000, splatnost: '2020-01-01', zaplaceno: null, stav: 'unpaid' },
    { owner_user_id: 'user-a', cislo: 'INV-2', castka: 1500, splatnost: '2020-06-01', zaplaceno: null, stav: 'unpaid' },
  );
  const restore = installFetchMock(state);
  try {
    const res = await handlerFn(post());
    const report = await res.json();
    assert.equal(report.ok, true);
    assert.equal(report.due, 1);
    assert.equal(report.sent, 1);
    assert.equal(report.failed, 0);

    // Push endpoint dostal presne jedno zasifrovane telo s Web Push hlavickami.
    assert.equal(state.pushed.length, 1);
    const push = state.pushed[0];
    assert.ok(push.bodyBytes.length > 16, 'ciphertext nesmi byt prazdny');
    assert.match(push.headers['authorization'] || push.headers['Authorization'] || '', /^vapid /i);
    assert.equal(push.headers['ttl'], '86400');
    assert.equal(push.headers['content-encoding'], 'aes128gcm');

    // PATCH zapsal dedupe marker: last_sent_local_date odpovida dnesku v UTC.
    assert.equal(state.patched.length, 1);
    const todayUtc = new Date().toISOString().slice(0, 10);
    assert.equal(state.patched[0].body.last_sent_local_date, todayUtc);
    assert.ok(state.patched[0].body.last_sent_at);
  } finally {
    restore();
  }
});

test('e2e: dedupe - druhy beh tentyz den nic neposle', async () => {
  const state = makeRestState();
  const todayUtc = new Date().toISOString().slice(0, 10);
  state.subscriptions.push({
    id: 'sub-2', owner_user_id: 'user-a', enabled: true,
    endpoint: 'https://push.example.test/live-2',
    p256dh: 'x', auth: 'y', hour: 0, minute: 0, timezone: 'UTC',
    last_sent_local_date: todayUtc,
  });
  const restore = installFetchMock(state);
  try {
    const res = await handlerFn(post());
    const report = await res.json();
    assert.equal(report.due, 0);
    assert.equal(report.sent, 0);
    assert.equal(state.pushed.length, 0);
  } finally {
    restore();
  }
});

test('e2e: budouci cas neni due', async () => {
  const state = makeRestState();
  /* Deterministicky fixni cas: drive test pocital "za 2 minuty od ted", coz
     pres pulnoc UTC wraplo na ranni hodiny - a ty jsou podle catch-up semantiky
     (dnesni neposlany brief se dobehne) legitimne due. Flaky ~2 min denne
     plus cele wrap okno. Zmrazeno na pevne UTC poledne, subskripce 12:02. */
  const unfreeze = freezeTime('2026-06-15T12:00:00Z');
  state.subscriptions.push({
    id: 'sub-3', owner_user_id: 'user-a', enabled: true,
    endpoint: 'https://push.example.test/live-3',
    p256dh: 'x', auth: 'y',
    hour: 12, minute: 2, timezone: 'UTC',
    last_sent_local_date: null,
  });
  const restore = installFetchMock(state);
  try {
    const res = await handlerFn(post());
    const report = await res.json();
    assert.equal(report.due, 0);
  } finally {
    restore();
    unfreeze();
  }
});

test('e2e: mrtvy endpoint 410 se smaze a nehlasi failed', async () => {
  const state = makeRestState();
  state.subscriptions.push({
    id: 'sub-4', owner_user_id: 'user-a', enabled: true,
    endpoint: 'https://push.example.test/dead-endpoint',
    ...(await makeUaKeys()), hour: 0, minute: 0, timezone: 'UTC',
    last_sent_local_date: null,
  });
  const restore = installFetchMock(state);
  try {
    const res = await handlerFn(post());
    const report = await res.json();
    assert.equal(report.gone, 1);
    assert.equal(report.failed, 0);
    assert.deepEqual(state.deleted, ['sub-4']);
    assert.equal(state.subscriptions.length, 0);
    // Zadny PATCH: mrtva registrace se nemitla.
    assert.equal(state.patched.length, 0);
  } finally {
    restore();
  }
});

test('e2e: pro odeslani se nactou jen zive nezaplacene pohledavky daneho uzivatele', async () => {
  const state = makeRestState();
  state.subscriptions.push({
    id: 'sub-5', owner_user_id: 'user-a', enabled: true,
    endpoint: 'https://push.example.test/live-5',
    ...(await makeUaKeys()), hour: 0, minute: 0, timezone: 'UTC',
    last_sent_local_date: null,
  });
  const due = { owner_user_id: 'user-a', castka: 100, splatnost: '2020-01-01', stav: 'unpaid' };
  state.invoices.push(
    { ...due, cislo: 'OPEN' },
    { ...due, cislo: 'DELETED', smazano: true },
    { ...due, cislo: 'CREDIT', castka: -100 },
    { ...due, cislo: 'PAID', stav: 'paid' },
    { ...due, cislo: 'SETTLED', zaplaceno: '2020-01-02' },
    { owner_user_id: 'user-b', cislo: 'FOREIGN', castka: 99999, splatnost: '2020-01-01', zaplaceno: null, stav: 'unpaid' },
  );
  const restore = installFetchMock(state);
  try {
    const res = await handlerFn(post());
    const report = await res.json();
    assert.equal(report.sent, 1);
    assert.deepEqual(state.fetchedInvoices, ['OPEN']);
    assert.equal(state.pushed.length, 1);
  } finally {
    restore();
  }
});

test('e2e: OPTIONS a GET metody', async () => {
  const opt = await handlerFn(new Request('https://fn.test/', { method: 'OPTIONS' }));
  assert.equal(opt.status, 200);
  const get = await handlerFn(new Request('https://fn.test/', { method: 'GET' }));
  assert.equal(get.status, 405);
});

// production regression 2026-11-26: REST select v index.ts musi obsahovat sloupec
// enabled - jinak isSubscriptionDue vidi undefined a zadna subscription neni due.
// E2e fixtury sloupec vzdy mely, proto testy production bug neodhalily.
test('e2e regression: select query obsahuje sloupec enabled', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('./index.ts', import.meta.url), 'utf8');
  const m = src.match(/push_subscriptions\?enabled=eq\.true&select=[^'\s]+/);
  assert.ok(m, 'select query not found in index.ts');
  assert.ok(m[0].includes('enabled,'), 'select must include enabled column');
});

// --- Auth gate testy (issue #55) ---------------------------------------

test('auth gate: bez x-brief-secret je 401 a zadna prace se nespusti', async () => {
  const state = makeRestState();
  const restore = installFetchMock(state);
  try {
    const res = await handlerFn(post(null));
    assert.equal(res.status, 401);
    assert.equal(state.pushed.length, 0, 'zadny push bez autentizace');
  } finally {
    restore();
  }
});

test('auth gate: spatny secret je 401, spravny projde', async () => {
  const state = makeRestState();
  const restore = installFetchMock(state);
  try {
    const bad = await handlerFn(post('wrong-secret'));
    assert.equal(bad.status, 401);
    assert.equal(state.pushed.length, 0);
    const good = await handlerFn(post('test-scheduler-secret-e2e'));
    assert.notEqual(good.status, 401);
  } finally {
    restore();
  }
});
