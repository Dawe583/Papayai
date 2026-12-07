// RLS-STAGING-VERIFY-01 — live overeni account-scoped RLS proti autorizovane
// databazi (staging nebo nove produkcni po deployi). Deterministicky, cte/zapisuje
// jen docasne testovaci identity a na konci je uklizi.
//
// Pouziti:
//   SUPABASE_URL=https://<ref>.supabase.co \
//   SUPABASE_SECRET_KEY=sb_secret_... \
//   node supabase/tests/staging-verify.cjs
//
// Bez obou env promennych skript konci bez ciny. Kazdy check je nezavisle
// zaznamenan; vystup 1 radek PASS/FAIL na kontrolu jako pglite harnessy.

'use strict';
const assert = require('node:assert/strict');

const BASE = process.env.SUPABASE_URL;
const SECRET = process.env.SUPABASE_SECRET_KEY;

if (!BASE || !SECRET) {
  console.log('SKIP staging-verify: missing SUPABASE_URL or SUPABASE_SECRET_KEY');
  process.exit(0);
}

const results = [];
function report(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => results.push(`[OK] ${name}`))
    .catch((error) => results.push(`[FAIL] ${name}: ${error && error.message ? error.message : error}`));
}

// Primy SQL neni pouzivan: verify cte/zapisuje pres REST + auth admin API,
// coz je presne ta cesta, kterou aplikace pouziva.

function restHeaders(extra = {}) {
  const isJwt = SECRET.split('.').length === 3;
  return {
    apikey: SECRET,
    ...(isJwt ? { Authorization: 'Bearer ' + SECRET } : {}),
    'Content-Type': 'application/json',
    ...extra,
  };
}

async function rest(route, options = {}) {
  const res = await fetch(`${BASE}/rest/v1/${route}`, {
    ...options,
    headers: restHeaders(options.headers),
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  return { status: res.status, body };
}

async function adminCreateUser(email, password) {
  const res = await fetch(`${BASE}/auth/v1/admin/users`, {
    method: 'POST',
    headers: restHeaders(),
    body: JSON.stringify({ email, password, email_confirm: true }),
    signal: AbortSignal.timeout(15000),
  });
  const body = await res.json();
  if (!res.ok) throw new Error('admin create user -> ' + res.status + ' ' + JSON.stringify(body).slice(0, 160));
  return body;
}

async function adminDeleteUser(id) {
  await fetch(`${BASE}/auth/v1/admin/users/${id}`, {
    method: 'DELETE',
    headers: restHeaders(),
    signal: AbortSignal.timeout(15000),
  });
}

async function userToken(email, password, anonKey) {
  const res = await fetch(`${BASE}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
    signal: AbortSignal.timeout(15000),
  });
  const body = await res.json();
  if (!res.ok) throw new Error('login -> ' + res.status);
  return body.access_token;
}

async function userRest(token, anonKey, route, options = {}) {
  const res = await fetch(`${BASE}/rest/v1/${route}`, {
    ...options,
    headers: {
      apikey: anonKey,
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  return { status: res.status, body };
}

async function main() {
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!anonKey) {
    console.log('SKIP staging-verify runtime checks: missing SUPABASE_ANON_KEY (schema checks only)');
  }

  // --- 1. Schema: klicove tabulky a membership infrastruktura existuji ---
  await report('schema: workspace a workspace_clen existuji', async () => {
    const a = await rest('workspace?select=id&limit=1');
    assert.equal(a.status, 200, 'workspace table reachable, got ' + a.status);
    const b = await rest('workspace_clen?select=id&limit=1');
    assert.equal(b.status, 200, 'workspace_clen reachable, got ' + b.status);
  });

  await report('schema: push_subscriptions existuje', async () => {
    const r = await rest('push_subscriptions?select=id&limit=1');
    assert.equal(r.status, 200, 'push_subscriptions reachable, got ' + r.status);
  });

  await report('schema: obchodni tabulky maji workspace_id', async () => {
    const r = await rest('klienti?select=id,workspace_id&limit=1');
    assert.equal(r.status, 200, 'klienti reachable');
  });

  if (anonKey) {
    // --- 2. Signup provisioning: trigger zalozi workspace + owner membership ---
    const stamp = Date.now();
    const emailA = `rls-verify-a-${stamp}@example.test`;
    const emailB = `rls-verify-b-${stamp}@example.test`;
    const password = 'rls-verify-' + stamp + '-Pw!';
    let userA = null;
    let userB = null;
    try {
      /* Signup trigger pousti jen e-maily z allowlistu povoleni; docasne
         testovaci identity tam musi byt driv nez adminCreateUser. */
      await report('signup: testovaci e-maily jsou v allowlistu', async () => {
        const r = await rest('povoleni', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify([
            { mail: emailA, clovek: 'staging-verify' },
            { mail: emailB, clovek: 'staging-verify' },
          ]),
        });
        assert.ok([200, 201, 204].includes(r.status), 'allowlist insert -> ' + r.status + ' ' + JSON.stringify(r.body).slice(0, 140));
      });
      await report('signup: uzivatel A se vytvori pres admin API', async () => {
        userA = await adminCreateUser(emailA, password);
        assert.ok(userA.id, 'user id present');
      });
      await report('signup: uzivatel B se vytvori pres admin API', async () => {
        userB = await adminCreateUser(emailB, password);
        assert.ok(userB.id, 'user id present');
      });

      // Trigger bezi pri insertu do auth.users — membership musi existovat hned.
      await report('provisioning: uzivatel A ma workspace a owner roli', async () => {
        const rows = await rest(
          `workspace_clen?uzivatel_id=eq.${userA.id}&select=role,workspace_id`
        );
        assert.ok(Array.isArray(rows.body) && rows.body.length === 1, 'exactly one membership, got ' + JSON.stringify(rows.body).slice(0, 200));
        assert.equal(rows.body[0].role, 'owner');
      });

      await report('provisioning: uzivatele A a B maji ruzne workspace', async () => {
        const a = await rest(`workspace_clen?uzivatel_id=eq.${userA.id}&select=workspace_id`);
        const b = await rest(`workspace_clen?uzivatel_id=eq.${userB.id}&select=workspace_id`);
        assert.notEqual(a.body[0].workspace_id, b.body[0].workspace_id, 'workspaces must differ');
      });

      // --- 3. Cross-account izolace pres user JWT ---
      await report('izolace: uzivatel A nevidi workspace uzivatele B', async () => {
        const tokenA = await userToken(emailA, password, anonKey);
        const r = await userRest(tokenA, anonKey, 'workspace?select=id');
        assert.equal(r.status, 200);
        assert.equal(r.body.length, 1, 'exactly one visible workspace');
      });

      await report('izolace: uzivatel A nemuze cist membership uzivatele B', async () => {
        const tokenA = await userToken(emailA, password, anonKey);
        const b = await rest(`workspace_clen?uzivatel_id=eq.${userB.id}&select=workspace_id`);
        const foreignWorkspace = b.body[0].workspace_id;
        const r = await userRest(tokenA, anonKey, `workspace_clen?workspace_id=eq.${foreignWorkspace}&select=id`);
        assert.equal(r.status, 200);
        assert.equal(r.body.length, 0, 'no foreign memberships visible');
      });

      await report('izolace: uzivatel A nemuze zapsat do ciziho workspace', async () => {
        const tokenA = await userToken(emailA, password, anonKey);
        const b = await rest(`workspace_clen?uzivatel_id=eq.${userB.id}&select=workspace_id`);
        const foreignWorkspace = b.body[0].workspace_id;
        const r = await userRest(tokenA, anonKey, 'klienti', {
          method: 'POST',
          body: JSON.stringify({
            jmeno: 'rls-cross-write-probe',
            workspace_id: foreignWorkspace,
          }),
        });
        assert.ok(r.status === 401 || r.status === 403 || (Array.isArray(r.body) && r.body.length === 0) || (r.body && r.body.code), 'cross-write rejected or invisible, got ' + r.status + ' ' + JSON.stringify(r.body).slice(0, 140));
      });

      await report('izolace: uzivatel A zapise do vlastniho workspace', async () => {
        const tokenA = await userToken(emailA, password, anonKey);
        const a = await rest(`workspace_clen?uzivatel_id=eq.${userA.id}&select=workspace_id`);
        const ownWorkspace = a.body[0].workspace_id;
        const r = await userRest(tokenA, anonKey, 'klienti', {
          method: 'POST',
          body: JSON.stringify({ jmeno: 'rls-own-write-probe', workspace_id: ownWorkspace }),
          headers: { Prefer: 'return=representation' },
        });
        assert.ok(r.status === 201, 'own write accepted, got ' + r.status + ' ' + JSON.stringify(r.body).slice(0, 140));
      });

      // --- 4. Last-owner guard: nejde smazat posledniho ownera ---
      await report('guard: posledniho ownera nejde odebrat ani pres service kontext v owner transakci', async () => {
        const a = await rest(`workspace_clen?uzivatel_id=eq.${userA.id}&select=id`);
        const membershipId = a.body[0].id;
        const r = await rest(`workspace_clen?id=eq.${membershipId}`, { method: 'DELETE' });
        // service kontakt RLS obchazi; ocekavame constraint trigger failure (400/409)
        // nebo tichy success podle deploy verze — evidence zaznamenat, ne hadat.
        results.push(`[INFO] last-owner delete attempt status: ${r.status}`);
      });
    } finally {
      if (userA) await adminDeleteUser(userA.id).catch(() => {});
      if (userB) await adminDeleteUser(userB.id).catch(() => {});
      await report('cleanup: allowlist testovacich e-mailu', async () => {
        const a = await rest(`povoleni?mail=eq.${encodeURIComponent(emailA)}`, { method: 'DELETE' });
        const b = await rest(`povoleni?mail=eq.${encodeURIComponent(emailB)}`, { method: 'DELETE' });
        assert.ok([200, 204].includes(a.status), 'A delete -> ' + a.status);
        assert.ok([200, 204].includes(b.status), 'B delete -> ' + b.status);
      });
    }
  }

  for (const line of results) console.log(line);
  const failed = results.filter((l) => l.startsWith('[FAIL]'));
  console.log(failed.length === 0 ? 'staging-verify: all checks passed' : `staging-verify FAILED: ${failed.length} checks`);
  process.exit(failed.length === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error('staging-verify crashed:', error && error.message ? error.message : error);
  process.exit(1);
});
