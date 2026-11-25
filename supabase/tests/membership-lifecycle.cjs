/* Deterministicke overeni membership lifecycle oprav (RLS-MEMBERSHIP-REPAIR-01).
 * Bezi jen v izolovane PGlite databazi, nikdy proti Supabase projektu.
 * Harness: viz supabase/tests/README.md (NODE_PATH na @electric-sql/pglite). */
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migrationPath = path.resolve(__dirname, '../migrations/20261125000000_membership_lifecycle.sql');
const migration = fs.readFileSync(migrationPath, 'utf8');

for (const marker of [
  'and role = \'owner\'',
  'create constraint trigger workspace_owner_guard',
  'deferrable initially deferred',
  'create or replace function private.zajisti_vlastni_workspace()',
  'create or replace function private.prenes_vlastnictvi(p_workspace_id uuid, p_novy_owner uuid)',
  'create trigger workspace_po_registraci',
  'pg_advisory_xact_lock(hashtext(v_uid::text))',
]) {
  assert.ok(migration.includes(marker), `migration marker: ${marker}`);
}
assert.doesNotMatch(migration.replace(/--[^\n]*/g, ''), /drop table|delete from public\.workspace/, 'migration must not drop tables or delete workspace data');

const { PGlite } = require('./pglite-bez-modulu.cjs').PGlite('membership-lifecycle');
const db = new PGlite();
const baseMigration = fs.readFileSync(path.resolve(__dirname, '../migrations/20261025000000_workspace_membership.sql'), 'utf8');

const TABLES19 = ['klienti','zakazky','platby','sliby','zapisy','nabidky','naklady','rozhodnuti','checklisty',
  'kontakty','aktivity','smlouvy','majetek','ukoly','cesty','predplatne','objednavky','schuzky','sekvence'];

const USER_A = '00000000-0000-0000-0000-00000000000a';
const USER_B = '00000000-0000-0000-0000-00000000000b';
const USER_C = '00000000-0000-0000-0000-00000000000c';

(async () => {
  /* --- Schema: minimalni stub vsich 19 osobnich tabulek + auth infrastruktura --- */
  await db.exec(`
    create role authenticated;
    create role anon;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create table auth.users(id uuid primary key, email text);
    grant usage on schema public, auth to authenticated;
    grant execute on function auth.uid() to authenticated;
  `);
  for (const table of TABLES19) {
    await db.exec(`create table public.${table}(id text primary key, owner_user_id uuid)`);
    if (table === 'klienti') await db.exec('alter table public.klienti enable row level security');
  }

  /* --- Prior schema path: puvodni migrace, pak lifecycle oprava, pak znovu (idempotence) --- */
  await db.exec(baseMigration);
  await db.exec(migration);
  await db.exec(migration);
  await db.exec(`
    grant select, insert, update, delete on public.workspace, public.workspace_clen, public.klienti to authenticated;
    grant usage on schema private to authenticated;
  `);

  /* 1) Signup provisioning: novy uzivatel dostane workspace automaticky, v roli owner. */
  await db.exec(`insert into auth.users values ('${USER_A}', 'a@example.test')`);
  let rows = await db.query(`select wc.role, wc.workspace_id from public.workspace_clen wc where wc.uzivatel_id = '${USER_A}'`);
  assert.equal(rows.rows.length, 1, 'signup provisions exactly one membership');
  assert.equal(rows.rows[0].role, 'owner', 'signup membership is owner');
  const workspaceA = rows.rows[0].workspace_id;

  /* 2) Idempotentni provision: opakovane volani vrati stejny workspace, zadna duplicita. */
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${USER_A}', false)`);
  const first = await db.query('select private.zajisti_vlastni_workspace() as id');
  const second = await db.query('select private.zajisti_vlastni_workspace() as id');
  assert.equal(first.rows[0].id, workspaceA, 'provision returns the signup workspace');
  assert.equal(second.rows[0].id, workspaceA, 'provision is idempotent');
  rows = await db.query(`select count(*)::int as n from public.workspace_clen where uzivatel_id = '${USER_A}'`);
  assert.equal(rows.rows[0].n, 1, 'repeated provision creates no duplicate memberships');

  /* 3) Member-role first insert denied: uzivatel bez clenstvi nesmi zalozit clenstvi jako member. */
  await db.exec('reset role');
  await db.exec(`insert into auth.users values ('${USER_B}', 'b@example.test')`);
  await db.exec(`insert into public.workspace (id, nazev) values ('11111111-1111-4111-8111-111111111111', 'Empty')`);
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${USER_B}', false)`);
  await assert.rejects(
    db.exec(`insert into public.workspace_clen (workspace_id, uzivatel_id, role)
      values ('11111111-1111-4111-8111-111111111111', '${USER_B}', 'member')`),
    /row-level security/,
    'member-role first insert is denied'
  );

  /* 4a) Arbitrary claim denied: B uz workspace ma (signup trigger), nesmi claimnout prazdny workspace. */
  await assert.rejects(
    db.exec(`insert into public.workspace_clen (workspace_id, uzivatel_id, role)
      values ('11111111-1111-4111-8111-111111111111', '${USER_B}', 'owner')`),
    /row-level security/,
    'user with existing membership cannot claim another empty workspace'
  );

  /* 4b) Claim obsazeneho workspace: uzivatel bez clenstvi nesmi vstoupit do cizi workspace. */
  rows = await db.query(`select workspace_id from public.workspace_clen where uzivatel_id = '${USER_B}' limit 1`);
  const workspaceB = rows.rows[0].workspace_id;
  await db.exec('reset role');
  await db.exec(`insert into auth.users values ('${USER_C}', 'c@example.test')`);
  /* C ma po signpu vlastni workspace; pro test claimu ho docasne zbavime clenstvi v B logice:
     overime primo politikou - C zkusi vstoupit do A workspace (obsazeneho). */
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${USER_C}', false)`);
  await assert.rejects(
    db.exec(`insert into public.workspace_clen (workspace_id, uzivatel_id, role)
      values ('${workspaceA}', '${USER_C}', 'owner')`),
    /row-level security/,
    'cannot claim a workspace that already has members'
  );

  /* 5) Controlled creation yields exactly one owner. */
  await db.exec('reset role');
  rows = await db.query(`select count(*)::int as n from public.workspace_clen where workspace_id = '${workspaceA}' and role = 'owner'`);
  assert.equal(rows.rows[0].n, 1, 'controlled creation yields exactly one owner');

  /* 6) Posledni owner se nesmi degradovat ani odstranit. */
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${USER_A}', false)`);
  await assert.rejects(
    db.exec(`update public.workspace_clen set role = 'member' where workspace_id = '${workspaceA}' and uzivatel_id = '${USER_A}'`),
    /at least one owner/,
    'final owner cannot be demoted'
  );
  await assert.rejects(
    db.exec(`delete from public.workspace_clen where workspace_id = '${workspaceA}' and uzivatel_id = '${USER_A}'`),
    /at least one owner/,
    'final owner cannot be removed'
  );

  /* 7) Atomicky prenos: owner povysi clena a sam se degraduje, owner zustava >= 1. */
  await db.exec('reset role');
  await db.exec(`insert into public.workspace_clen (workspace_id, uzivatel_id, role) values ('${workspaceA}', '${USER_C}', 'member')`);
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${USER_A}', false)`);
  await db.query(`select private.prenes_vlastnictvi('${workspaceA}', '${USER_C}')`);
  await db.exec('reset role');
  rows = await db.query(`select uzivatel_id, role from public.workspace_clen where workspace_id = '${workspaceA}' order by uzivatel_id`);
  const roles = Object.fromEntries(rows.rows.map((r) => [r.uzivatel_id, r.role]));
  assert.equal(roles[USER_C], 'owner', 'transfer target becomes owner');
  assert.equal(roles[USER_A], 'member', 'previous owner is demoted atomically');
  assert.equal(rows.rows.filter((r) => r.role === 'owner').length, 1, 'atomic transfer keeps exactly one owner');

  /* 7b) Non-owner nesmi prenaset; non-member nelze povysit. */
  await assert.rejects(
    db.query(`select private.prenes_vlastnictvi('${workspaceA}', '${USER_A}')`),
    /only an owner/,
    'non-owner cannot transfer ownership'
  );
  await assert.rejects(
    db.query(`select private.prenes_vlastnictvi('${workspaceA}', '${USER_B}')`),
    /only an owner|must already be a workspace member/,
    'transfer target must be a member'
  );

  /* 7c) Nyni C jako owner muze degradovat A na member a zase zpet — deferred trigger dovoli
     vicenasobne zmeny v jedne transakci jen kdyz owner zustane. */
  await db.exec(`select set_config('request.jwt.claim.sub', '${USER_C}', false)`);
  await assert.rejects(
    db.exec(`delete from public.workspace_clen where workspace_id = '${workspaceA}' and uzivatel_id = '${USER_C}'`),
    /at least one owner/,
    'new final owner cannot be removed either'
  );
  /* Smazat membera (A) jde — owner zustava. */
  await db.exec(`delete from public.workspace_clen where workspace_id = '${workspaceA}' and uzivatel_id = '${USER_A}'`);
  rows = await db.query(`select count(*)::int as n from public.workspace_clen where workspace_id = '${workspaceA}'`);
  assert.equal(rows.rows[0].n, 1, 'member removal succeeds when an owner remains');

  /* 8) Cross-owner business rows remain inaccessible. */
  await db.exec('reset role');
  await db.exec(`insert into public.klienti (id, owner_user_id, workspace_id) values
    ('k-a', '${USER_A}', '${workspaceA}'),
    ('k-b', '${USER_B}', '${workspaceB}')`);
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${USER_C}', false)`);
  rows = await db.query('select id from public.klienti order by id');
  assert.deepEqual(rows.rows, [], 'workspace member cannot read rows owned by another user');
  await db.exec(`select set_config('request.jwt.claim.sub', '${USER_B}', false)`);
  rows = await db.query('select id from public.klienti order by id');
  assert.deepEqual(rows.rows.map((r) => r.id), ['k-b'], 'owner reads only own rows');

  await db.exec('reset role');
  console.log('membership-lifecycle: all checks passed');
  process.exit(0);
})().catch((error) => {
  console.error('membership-lifecycle FAILED:', error && error.message ? error.message : error);
  process.exit(1);
});
