/* Live PGlite verifikace workspace RLS hranice pro leady (issue #66 sync).
 * Spousti se jen v izolovane PGlite databazi, nikdy proti Supabase projektu. */
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const migrationPath = path.resolve(__dirname, '../migrations/20261209120000_leady_sync.sql');
const migration = fs.readFileSync(migrationPath, 'utf8');

/* Textova uroven: migrace nese kompletni workspace machinery a nesahejici
   na zadna cizi data - zadny update/delete mimo vlastni tabulku. */
for (const marker of [
  'create table if not exists public.leady',
  'workspace_id uuid references public.workspace(id)',
  'create trigger workspace_leady before insert on public.leady',
  'create trigger dotkni_leady before insert or update on public.leady',
  'create policy cte_workspace_leady on public.leady',
  'create policy pis_workspace_leady on public.leady',
  'enable row level security',
]) {
  assert.ok(migration.toLowerCase().includes(marker.toLowerCase()), `migration marker: ${marker}`);
}
assert.match(migration, /private\.workspace_role\(public\.leady\.workspace_id\) is not null/);
assert.doesNotMatch(migration.replace(/--[^\n]*/g, ''), /update public\.(?!leady)|delete from public\.(?!leady)/,
  'migration must not touch rows of other tables');

const { PGlite } = require('./pglite-bez-modulu.cjs').PGlite('leady-workspace');
const db = new PGlite();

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
    create function public.dotkni_se() returns trigger language plpgsql as $$
      begin if new.zmeneno is null then new.zmeneno := now(); end if; return new; end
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
      public.dopln_workspace(), public.dotkni_se() to authenticated;
    insert into auth.users values
      ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
      ('00000000-0000-0000-0000-00000000000b', 'b@example.test');
    insert into public.workspace values
      ('10000000-0000-0000-0000-00000000000a', 'A'),
      ('10000000-0000-0000-0000-00000000000b', 'B');
    insert into public.workspace_clen values
      ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'owner'),
      ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'owner');
  `);
  /* Migrace je idempotentni - aplikuje se dvakrat bez chyby. */
  await db.exec(migration);
  await db.exec(migration);
  await db.exec(`
    insert into public.leady (id, workspace_id, data) values
      ('lead-a', '10000000-0000-0000-0000-00000000000a', '{"jmeno":"A lead"}'),
      ('lead-b', '10000000-0000-0000-0000-00000000000b', '{"jmeno":"B lead"}');
    grant select, insert, update, delete on public.leady to authenticated;
    set role authenticated;
    select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
  `);
  let visible = await db.query('select id from public.leady order by id');
  assert.deepEqual(visible.rows.map(row => row.id), ['lead-a'], 'A vidi jen leady sveho workspace');

  /* Insert trigger odvodi workspace_id z clenstvi, klient ho nemusi poslat. */
  await db.exec(`insert into public.leady (id, data) values ('lead-a-new', '{"jmeno":"Novy"}')`);
  const owned = await db.query("select workspace_id from public.leady where id = 'lead-a-new'");
  assert.equal(owned.rows[0].workspace_id, '10000000-0000-0000-0000-00000000000a',
    'dopln_workspace trigger priradi workspace z clenstvi');

  /* Cross-workspace insert se odmitne RLS checkem. */
  await assert.rejects(
    db.exec(`insert into public.leady (id, workspace_id, data)
      values ('lead-foreign', '10000000-0000-0000-0000-00000000000b', '{}')`),
    /row-level security policy/,
    'A nemuze zapsat lead do ciziho workspace'
  );

  /* Prepnuti na B: vidi jen sve. */
  await db.query("select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false)");
  visible = await db.query('select id from public.leady order by id');
  assert.deepEqual(visible.rows.map(row => row.id), ['lead-b'], 'B vidi jen leady sveho workspace');

  /* Klientem nesene zmeneno se zachova (LWW kauzalita), prazdne doplni server. */
  await db.exec('reset role');
  await db.exec(`insert into public.leady (id, workspace_id, zmeneno, data) values
    ('lead-ts', '10000000-0000-0000-0000-00000000000a', '2026-01-15T10:00:00Z', '{}')`);
  const ts = await db.query("select zmeneno from public.leady where id = 'lead-ts'");
  assert.equal(new Date(ts.rows[0].zmeneno).toISOString(), '2026-01-15T10:00:00.000Z',
    'klientem nesene zmeneno prezije upsert - LWW kauzalita');

  const policies = await db.query(`select policyname from pg_policies where schemaname='public' and tablename='leady' order by policyname`);
  assert.deepEqual(policies.rows.map(row => row.policyname), ['cte_workspace_leady', 'pis_workspace_leady']);
  await db.close();
  console.log('Leady workspace RLS: idempotentni migrace, insert trigger, cross-workspace izolace a zmeneno kauzalita overeny.');
})().catch(async error => {
  await db.close();
  console.error(error);
  process.exitCode = 1;
});
