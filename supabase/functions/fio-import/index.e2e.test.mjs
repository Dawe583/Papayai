/* D110 - e2e test handleru fio-import. Deno API je shimovano, TypeScript se
   bundluje esbuildem. Mock: vault RPC, Fio API a Supabase REST insert.
   Kryje uspesnou cestu, ktera driv padala na nedefinovanem `txs`; 401 sonda
   se do te vetve vubec nedostane. Kazdy radek musi nest workspace_id, jinak
   ho RLS po insertu service klicem skryje. */

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const SECRET = 'test-fio-secret';
const WS = '4079f6ca-98a6-4dea-a0b7-ccf77a8d86ec';

const movement = {
  column0: { value: '2026-11-28+0100' },
  column1: { value: 15000 },
  column5: { value: '2026001' },
  column10: { value: 'Klient s.r.o.' },
  column16: { value: 'Faktura 2026/001' },
  column22: { value: 24811333777 },
};

function installFetchMock(state) {
  const original = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    const method = (init.method || 'GET').toUpperCase();
    const u = new URL(url);
    if (u.hostname === 'proj.supabase.test' && u.pathname === '/rest/v1/rpc/fio_server_config') {
      state.configHeaders = init.headers;
      const config = { FIO_TOKEN: 'fio-token-test', FIO_SCHEDULER_SECRET: SECRET };
      if (state.workspaceId) config.FIO_WORKSPACE_ID = state.workspaceId;
      return Response.json(config);
    }
    if (u.hostname === 'fioapi.fio.cz') {
      state.fioCalls += 1;
      return Response.json({ accountStatement: { transactionList: { transaction: state.transactions } } });
    }
    if (u.hostname === 'proj.supabase.test' && u.pathname === '/rest/v1/platby' && method === 'POST') {
      state.insertHeaders = init.headers;
      state.inserts.push(JSON.parse(init.body));
      return new Response('', { status: 201 });
    }
    return original(input, init);
  };
  return () => { globalThis.fetch = original; };
}

let handlerFn = null;

before(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fio-e2e-'));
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
      }),
    },
    serve: (handler) => { handlerFn = handler; return { finished: Promise.resolve() }; },
  };
  await import(out);
});

function post(secret = SECRET) {
  const headers = { 'content-type': 'application/json' };
  if (secret) headers['x-fio-secret'] = secret;
  return new Request('https://fn.test/', { method: 'POST', headers, body: '{}' });
}

test('e2e: uspesny import vrati pocty a zapise platby s workspace', async () => {
  const state = { transactions: [movement], inserts: [], fioCalls: 0, workspaceId: WS, configHeaders: null, insertHeaders: null };
  const restore = installFetchMock(state);
  try {
    const res = await handlerFn(post());
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true, fetched: 1, prepared: 1, inserted: 1 });
    assert.equal(state.fioCalls, 1);
    assert.equal(state.inserts.length, 1);
    assert.equal(state.inserts[0][0].id, 'fio:24811333777');
    assert.equal(state.inserts[0][0].druh, 'prijem');
    assert.equal(state.inserts[0][0].workspace_id, WS);
    assert.equal(state.configHeaders.apikey, 'sb_secret_test_key');
    assert.equal(state.insertHeaders.apikey, 'sb_secret_test_key');
    assert.equal(state.insertHeaders.Authorization, undefined);
  } finally {
    restore();
  }
});

test('e2e: prazdny vykaz vrati nuly a nic nezapisuje', async () => {
  const state = { transactions: [], inserts: [], fioCalls: 0, workspaceId: WS };
  const restore = installFetchMock(state);
  try {
    const res = await handlerFn(post());
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true, fetched: 0, prepared: 0, inserted: 0 });
    assert.equal(state.inserts.length, 0);
  } finally {
    restore();
  }
});

test('e2e: chybejici workspace nic nezapise ani nevola Fio', async () => {
  const state = { transactions: [movement], inserts: [], fioCalls: 0, workspaceId: null };
  const restore = installFetchMock(state);
  try {
    const res = await handlerFn(post());
    assert.equal(res.status, 500);
    assert.deepEqual(await res.json(), { error: 'workspace not configured' });
    assert.equal(state.fioCalls, 0);
    assert.equal(state.inserts.length, 0);
  } finally {
    restore();
  }
});

test('e2e: spatny secret je 401 a Fio API se nevola', async () => {
  const state = { transactions: [movement], inserts: [], fioCalls: 0, workspaceId: WS };
  const restore = installFetchMock(state);
  try {
    const res = await handlerFn(post('wrong-secret'));
    assert.equal(res.status, 401);
    assert.equal(state.fioCalls, 0);
    assert.equal(state.inserts.length, 0);
  } finally {
    restore();
  }
});
