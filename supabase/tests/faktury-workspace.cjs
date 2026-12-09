/* Ověření, že faktury používají stejnou owner/workspace RLS hranici jako ostatní sync data.
 * Spouští se jen v izolované PGlite databázi, nikdy proti Supabase projektu. */
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const migrationPath = path.resolve(__dirname, '../migrations/20261122000000_faktury_workspace.sql');
const migration = fs.readFileSync(migrationPath, 'utf8');

for (const marker of [
  'add column if not exists owner_user_id uuid references auth.users(id) on delete cascade',
  'add column if not exists workspace_id uuid references public.workspace(id)',
  'create trigger vlastnik_faktury before insert on public.faktury',
  'create trigger workspace_faktury before insert on public.faktury',
  'create policy cte_workspace_faktury on public.faktury',
  'create policy pis_workspace_faktury on public.faktury',
  'drop policy if exists cte_faktury on public.faktury',
  'drop policy if exists pis_faktury on public.faktury',
]) {
  assert.ok(migration.toLowerCase().includes(marker.toLowerCase()), `migration marker: ${marker}`);
}
assert.match(migration, /owner_user_id = \(select auth\.uid\(\)\)/);
assert.match(migration, /private\.workspace_role\(public\.faktury\.workspace_id\) is not null/);
assert.doesNotMatch(migration.replace(/--[^\n]*/g, ''), /update public\.faktury|delete from public\.faktury/,
  'migration must not assign ownership or delete existing invoices');

const syncSource = fs.readFileSync(path.resolve(__dirname, '../../src/data/supabaseSync.js'), 'utf8');
const syncBlock = syncSource.match(/export const SYNC_TABLES = \{([\s\S]*?)\};/);
assert.ok(syncBlock, 'SYNC_TABLES is present');
const syncedTables = [...syncBlock[1].matchAll(/:\s*"([a-z_]+)"/g)].map(match => match[1]);
const workspaceMigration = fs.readFileSync(path.resolve(__dirname, '../migrations/20261025000000_workspace_membership.sql'), 'utf8');
for (const table of syncedTables) {
  if (table === 'faktury') {
    assert.ok(migration.includes('owner_user_id') && migration.includes('workspace_id'), 'faktury has owner/workspace fields');
  } else if (table === 'leady') {
    /* leady je nova tabulka z 20261209120000 - vznikla az po workspace retrofitu,
       takze nemuze byt ve starych loops; jeji machinery je inline ve vlastni
       migraci a live RLS overuje supabase/tests/leady-workspace.cjs. */
    const leadyMigration = fs.readFileSync(path.resolve(__dirname, '../migrations/20261209120000_leady_sync.sql'), 'utf8');
    for (const marker of ['workspace_id uuid references public.workspace(id)', 'create trigger workspace_leady',
        'create policy cte_workspace_leady', 'create policy pis_workspace_leady']) {
      assert.ok(leadyMigration.toLowerCase().includes(marker.toLowerCase()), `leady migration marker: ${marker}`);
    }
  } else {
    assert.equal((workspaceMigration.match(new RegExp("'" + table + "'", 'g')) || []).length, 4,
      `${table} appears in all four workspace migration loops`);
  }
}

const { PGlite } = require('./pglite-bez-modulu.cjs').PGlite('faktury-workspace');
const db = new PGlite();
const baseMigration = fs.readFileSync(path.resolve(__dirname, '../migrations/20261119230000_faktury_table.sql'), 'utf8');

(async () => {
  await db.exec(`
    create role authenticated;
    create schema auth;
    create schema private;
    create table auth.users(id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create table public.workspace(id uuid primary key, nazev text not null);
    create table public.workspace_clen(
      workspace_id uuid not null references public.workspace(id),
      uzivatel_id uuid not null references auth.users(id), role text not null,
      unique(workspace_id, uzivatel_id)
    );
    create table public.klienti(id text primary key);
    create table public.zakazky(id text primary key);
    create function public.je_nas() returns boolean language sql stable as $$ select true $$;
    create function public.dotkni_se() returns trigger language plpgsql as $$
      begin new.zmeneno := now(); return new; end
    $$;
    create function public.dopln_vlastnika() returns trigger language plpgsql
      set search_path = pg_catalog as $$
      begin if new.owner_user_id is null then new.owner_user_id := auth.uid(); end if; return new; end
    $$;
    create function public.dopln_workspace() returns trigger language plpgsql
      set search_path = pg_catalog as $$
      begin
        if new.workspace_id is null then
          select wc.workspace_id into new.workspace_id from public.workspace_clen wc
          where wc.uzivatel_id = auth.uid() order by wc.workspace_id limit 1;
        end if;
        return new;
      end
    $$;
    create function private.workspace_role(p_workspace_id uuid) returns text
      language sql stable security definer set search_path = pg_catalog as $$
      select wc.role from public.workspace_clen wc
      where wc.workspace_id = p_workspace_id and wc.uzivatel_id = auth.uid() limit 1
    $$;
    grant usage on schema public, auth, private to authenticated;
    grant select on public.workspace, public.workspace_clen to authenticated;
    grant execute on function auth.uid(), private.workspace_role(uuid),
      public.dopln_vlastnika(), public.dopln_workspace(), public.je_nas(), public.dotkni_se() to authenticated;
    insert into auth.users values
      ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
      ('00000000-0000-0000-0000-00000000000b', 'b@example.test'),
      ('00000000-0000-0000-0000-00000000000c', 'c@example.test');
    insert into public.workspace values
      ('10000000-0000-0000-0000-00000000000a', 'A'),
      ('10000000-0000-0000-0000-00000000000b', 'B');
    insert into public.workspace_clen values
      ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'owner'),
      ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', 'member'),
      ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'owner');
  `);
  await db.exec(baseMigration);
  await db.exec("insert into public.faktury (id, cislo, kdo) values ('legacy', 'OLD-1', 'old@example.test')");
  await db.exec(migration);
  await db.exec(migration);
  await db.exec(`
    insert into public.faktury (id, cislo, kdo, owner_user_id, workspace_id) values
      ('a', 'A-1', 'a@example.test', '00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a'),
      ('b', 'B-1', 'b@example.test', '00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-00000000000b');
    grant select, insert, update, delete on public.faktury to authenticated;
    set role authenticated;
    select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
  `);
  let visible = await db.query('select id from public.faktury order by id');
  assert.deepEqual(visible.rows.map(row => row.id), ['a'], 'A sees only invoices owned by A');

  await db.exec(`insert into public.faktury (id, cislo, kdo) values ('a-new', 'A-2', 'a@example.test')`);
  const owned = await db.query("select owner_user_id, workspace_id from public.faktury where id = 'a-new'");
  assert.deepEqual(owned.rows[0], {
    owner_user_id: '00000000-0000-0000-0000-00000000000a',
    workspace_id: '10000000-0000-0000-0000-00000000000a',
  }, 'insert triggers derive owner and workspace from authenticated membership');

  await assert.rejects(
    db.exec(`insert into public.faktury (id, cislo, kdo, owner_user_id, workspace_id)
      values ('foreign', 'B-2', 'b@example.test', '00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-00000000000b')`),
    /row-level security policy/,
    'A cannot insert a row owned by B'
  );
  visible = await db.query('select id from public.faktury order by id');
  assert.deepEqual(visible.rows.map(row => row.id), ['a', 'a-new'], 'old allowlist policies do not widen visibility');

  await db.query("select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false)");
  visible = await db.query('select id from public.faktury order by id');
  assert.deepEqual(visible.rows, [], 'a workspace member cannot read another owner’s private invoice');
  await db.query("select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false)");

  await db.exec('reset role');
  const policies = await db.query(`select policyname from pg_policies where schemaname='public' and tablename='faktury' order by policyname`);
  assert.deepEqual(policies.rows.map(row => row.policyname), ['cte_workspace_faktury', 'pis_workspace_faktury']);
  const legacy = await db.query("select owner_user_id, workspace_id from public.faktury where id = 'legacy'");
  assert.deepEqual(legacy.rows, [{ owner_user_id: null, workspace_id: null }],
    'legacy invoices are preserved but remain unassigned and therefore hidden by RLS');
  await db.close();
  console.log('Faktury workspace RLS: repeatable migration, owner/workspace insert triggers, cross-owner isolation and allowlist policy removal verified.');
})().catch(async error => {
  await db.close();
  console.error(error);
  process.exitCode = 1;
});
