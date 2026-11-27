/* Ověření RLS konsistency po review 2026-11 (issue #56):
 * 1. signup provision gatuje pres povoleni allowlistu
 * 2. workspace_clen SELECT ukazuje cleny tehoz workspace navzajem
 * 3. pis_profily povoluje zapis jen vlastni radky
 * Spousti se jen v izolované PGlite databázi, nikdy proti Supabase projektu. */
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const migrationPath = path.resolve(__dirname, '../migrations/20261128000001_rls_consistency_fix.sql');
const migration = fs.readFileSync(migrationPath, 'utf8');

// Staticka kontrola markru v migraci
for (const marker of [
  'create or replace function private.zajisti_workspace_po_registraci()',
  'create or replace function private.zajisti_vlastni_workspace()',
  'drop policy if exists workspace_clen_cte on public.workspace_clen',
  'or private.workspace_role(workspace_id) is not null',
  'drop policy if exists pis_profily on public.profily',
  'using (uid = auth.uid() and public.je_nas())',
]) {
  assert.ok(migration.toLowerCase().includes(marker.toLowerCase()), `migration marker: ${marker}`);
}
// Signup gate nesmi zavolat je_nas() - v signup kontextu neni prihlaseny uzivatel
const signupFn = migration.match(/create or replace function private\.zajisti_workspace_po_registraci\(\)[\s\S]*?\$\$;/);
assert.ok(signupFn, 'signup function exists in migration');
assert.doesNotMatch(signupFn[0], /je_nas\(\)/, 'signup gate must not use je_nas() - no session exists at signup time');
assert.match(signupFn[0], /public\.povoleni/, 'signup gate reads povoleni allowlist');

const { PGlite } = require('./pglite-bez-modulu.cjs').PGlite('rls-consistency');
const db = new PGlite();

(async () => {
  // Minimalni schema: auth.users, povoleni, workspace, workspace_clen, profily
  await db.exec(`
    create role authenticated;
    create schema auth;
    create schema private;
    create table auth.users(id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create function auth.jwt() returns jsonb language sql stable as $$
      select jsonb_build_object('email', current_setting('request.jwt.claim.email', true))
    $$;
    create function auth.role() returns text language sql stable as $$
      select case when auth.uid() is null then 'anon' else 'authenticated' end
    $$;
    create table public.povoleni(mail text primary key, clovek text not null default '', pridano timestamptz not null default now());
    alter table public.povoleni enable row level security;
    create table public.workspace(id uuid primary key default gen_random_uuid(), nazev text not null);
    create table public.workspace_clen(
      workspace_id uuid not null references public.workspace(id),
      uzivatel_id uuid not null references auth.users(id),
      role text not null default 'member',
      created_at timestamptz not null default now(),
      unique(workspace_id, uzivatel_id)
    );
    create table public.profily(
      uid uuid primary key references auth.users(id) on delete cascade,
      clovek text not null unique, jmeno text not null default '', gh text not null default '',
      zmeneno timestamptz not null default now()
    );
    alter table public.profily enable row level security;
    alter table public.workspace_clen enable row level security;
    create function public.je_nas() returns boolean language sql stable security definer set search_path = public as $$
      select auth.role() = 'authenticated'
         and exists (select 1 from public.povoleni p where lower(p.mail) = lower(coalesce(auth.jwt() ->> 'email', '')))
    $$;
    create function private.workspace_role(p_workspace_id uuid) returns text
      language sql stable security definer set search_path = pg_catalog as $$
      select wc.role from public.workspace_clen wc
      where wc.workspace_id = p_workspace_id and wc.uzivatel_id = auth.uid() limit 1
    $$;
    create function private.workspace_has_membership() returns boolean
      language sql stable security definer set search_path = pg_catalog as $$
      select exists(select 1 from public.workspace_clen where uzivatel_id = auth.uid())
    $$;
    create function private.workspace_bez_clenu(p uuid) returns boolean
      language sql stable security definer set search_path = pg_catalog as $$
      select not exists(select 1 from public.workspace_clen where workspace_id = p)
    $$;
    -- puvodni (zadna) SELECT politika: jen vlastni radek - simulace buggy stavu
    create policy workspace_clen_cte on public.workspace_clen
      for select to authenticated using (uzivatel_id = auth.uid());
    -- puvodni buggy pis_profily z 0001: je_nas() FOR ALL
    create policy pis_profily on public.profily
      for all to authenticated using (public.je_nas()) with check (public.je_nas());
    create policy cte_profily on public.profily for select to authenticated using (public.je_nas());
    grant usage on schema public, auth, private to authenticated;
    grant select, insert, update, delete on public.profily, public.workspace_clen, public.workspace to authenticated;
    grant execute on function auth.uid(), auth.jwt(), auth.role(), public.je_nas(), private.workspace_role(uuid) to authenticated;
    insert into auth.users values
      ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
      ('00000000-0000-0000-0000-00000000000b', 'b@example.test'),
      ('00000000-0000-0000-0000-00000000000e', 'evil@stranger.test');
    insert into public.povoleni values ('a@example.test', 'a', now()), ('b@example.test', 'b', now());
    insert into public.profily values
      ('00000000-0000-0000-0000-00000000000a', 'a', 'Alice', '', now()),
      ('00000000-0000-0000-0000-00000000000b', 'b', 'Bob', '', now());
  `);

  // === Pred migraci: B muze prepsat profil A (bug) ===
  await db.exec(`
    set role authenticated;
    select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
    select set_config('request.jwt.claim.email', 'b@example.test', false);
  `);
  const before = await db.query(`update public.profily set jmeno = 'HACKED' where uid = '00000000-0000-0000-0000-00000000000a' returning jmeno`);
  assert.equal(before.rows.length, 1, 'pred migraci buggy politika umoznuje cizi write - sanace testu');
  await db.exec(`reset role; update public.profily set jmeno = 'Alice' where uid = '00000000-0000-0000-0000-00000000000a'`);

  // === Aplikace migrace (2x pro idempotenci) ===
  await db.exec(migration);
  await db.exec(migration);

  // === 1. pis_profily: cizi write selze ===
  await db.exec(`
    set role authenticated;
    select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
    select set_config('request.jwt.claim.email', 'b@example.test', false);
  `);
  const denied = await db.query(`update public.profily set jmeno = 'HACKED' where uid = '00000000-0000-0000-0000-00000000000a' returning jmeno`);
  assert.equal(denied.rows.length, 0, 'cizi write do profilu je RLS odmitnut');
  const own = await db.query(`update public.profily set jmeno = 'Bob Junior' where uid = '00000000-0000-0000-0000-00000000000b' returning jmeno`);
  assert.equal(own.rows.length, 1, 'vlastni write prochazi');

  // === 2. workspace_clen_cte: clen vidi kolegu ve workspace ===
  await db.exec('reset role');
  await db.exec(`
    insert into public.workspace values ('10000000-0000-0000-0000-00000000000a', 'A-ws');
    insert into public.workspace_clen values
      ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'owner', now()),
      ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 'member', now());
    set role authenticated;
  `);
  let rows = await db.query('select uzivatel_id from public.workspace_clen order by uzivatel_id');
  assert.equal(rows.rows.length, 2, 'B vidi vlastni i A-uv membership radek ve sdilenem workspace');
  await db.query("select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000e', false)");
  await db.query("select set_config('request.jwt.claim.email', 'evil@stranger.test', false)");
  rows = await db.query('select uzivatel_id from public.workspace_clen');
  assert.equal(rows.rows.length, 0, 'cizi uzivatel nevidi zadne membership radky');
  await db.exec('reset role');

  // === 3. signup provision gate ===
  // allowlisted email -> workspace vznika
  await db.exec(`
    create trigger workspace_po_registraci after insert on auth.users
      for each row execute function private.zajisti_workspace_po_registraci();
    insert into auth.users values ('00000000-0000-0000-0000-00000000000d', 'a@example.test');
  `);
  const prov = await db.query(`select count(*)::int as n from public.workspace_clen where uzivatel_id = '00000000-0000-0000-0000-00000000000d'`);
  assert.equal(prov.rows[0].n, 1, 'allowlisted signup dostane workspace');
  // cizi email -> zadny workspace
  await db.exec(`insert into auth.users values ('00000000-0000-0000-0000-00000000000f', 'nope@stranger.test')`);
  const stranger = await db.query(`select count(*)::int as n from public.workspace_clen where uzivatel_id = '00000000-0000-0000-0000-00000000000f'`);
  assert.equal(stranger.rows[0].n, 0, 'cizi signup nedostane workspace - allowlist gate');

  // === 4. lazy provision pro nepovoleneho selze, pro povoleneho projde ===
  await db.exec(`
    set role authenticated;
    select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000f', false);
    select set_config('request.jwt.claim.email', 'nope@stranger.test', false);
  `);
  await assert.rejects(
    db.query('select private.zajisti_vlastni_workspace()'),
    /allowlisted/,
    'lazy provision odmitne nepovoleneho uzivatele'
  );
  await db.exec(`
    reset role;
    insert into public.povoleni values ('nope@stranger.test', '', now());
    set role authenticated;
  `);
  const lazy = await db.query('select private.zajisti_vlastni_workspace() as ws');
  assert.ok(lazy.rows[0].ws, 'po pridani do allowlisty lazy provision projde');
  const lazy2 = await db.query('select private.zajisti_vlastni_workspace() as ws');
  assert.equal(lazy2.rows[0].ws, lazy.rows[0].ws, 'opakovane volani je idempotentni');

  await db.close();
  console.log('RLS consistency: profily owner-write gate, workspace_clen member visibility, povoleni-gated signup provision a lazy provision overeny.');
})().catch(async error => {
  await db.close();
  console.error(error);
  process.exitCode = 1;
});
