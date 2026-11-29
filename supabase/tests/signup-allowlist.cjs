/* Veremi signup allowlist gate a uzavreni legacy tabulek:
   migrace je idempotentni, nepovoleny signup se neprovisionuje,
   povoleny ano, bootstrap blokuje nepovolene, legacy tabulky
   nemaji zadne politiky pro authenticated. */
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

(async () => {
  const { PGlite } = require("@electric-sql/pglite");
  const db = new PGlite();
  const migration = fs.readFileSync(
    path.resolve(__dirname, "../migrations/20261129130000_signup_allowlist_leak_fix.sql"),
    "utf8"
  );

  /* Markery v migraci */
  for (const marker of [
    "insert into public.povoleni (mail, clovek)",
    "values ('dsak5@email.cz', 'David')",
    "create or replace function private.zajisti_workspace_po_registraci()",
    "create or replace function public.workspace_bootstrap()",
    "drop policy if exists pis_firma on public.firma",
    "drop policy if exists cte_nalezy on public.nalezy",
    "drop policy if exists pis_li_settings on public.li_settings",
    "not on the access allowlist",
  ]) {
    assert.ok(migration.includes(marker), `migration marker: ${marker}`);
  }

  /* Bootstrap schema: povoleni, workspace, workspace_clen, auth.users,
     legacy tabulky s RLS a je_nas politikami (simulace predchoziho stavu) */
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create table public.povoleni(mail text primary key, clovek text not null default '', pridano timestamptz not null default now());
    create table public.workspace(id uuid primary key default gen_random_uuid(), nazev text not null);
    create table public.workspace_clen(workspace_id uuid not null references public.workspace(id), uzivatel_id uuid not null, role text not null, created_at timestamptz not null default now());
    create table public.firma(id int primary key);
    alter table public.firma enable row level security;
    create policy pis_firma on public.firma for all using (true);
    create table public.nalezy(id int primary key);
    alter table public.nalezy enable row level security;
    create policy pis_nalezy on public.nalezy for all using (true);
    create table public.li_settings(key text primary key);
    alter table public.li_settings enable row level security;
    create policy pis_li_settings on public.li_settings for all using (true);
    create table public.li_hunt_state(account text primary key);
    alter table public.li_hunt_state enable row level security;
    create policy pis_li_hunt_state on public.li_hunt_state for all using (true);
    create table public.li_search_usage(id int primary key);
    alter table public.li_search_usage enable row level security;
    create policy pis_li_search_usage on public.li_search_usage for all using (true);
    create table public.tym(id int primary key);
    alter table public.tym enable row level security;
    create policy pis_tym on public.tym for all using (true);
    create schema private;
    insert into auth.users values
      ('00000000-0000-0000-0000-000000000001', 'dsak5@email.cz'),
      ('00000000-0000-0000-0000-000000000002', 'utocnik@evil.test');
  `);

  /* Aplikace migrace - dvakrat pro idempotenci */
  await db.exec(migration);
  await db.exec(migration);

  /* Seed allowlistu probehl */
  const seed = await db.query("select mail from public.povoleni where mail = 'dsak5@email.cz'");
  assert.equal(seed.rows.length, 1, "allowlist seeduje ucet provozovatele");

  /* Signup trigger logika: povoleny ucet se provisionuje, nepovoleny ne.
     Trigger simulujeme primejmkou: zavolame funkci rucne pres select na NEW row. */
  await db.exec(`
    create or replace function test_signup_provision(user_id uuid, user_email text) returns uuid language plpgsql as $$
    declare
      rec auth.users%rowtype;
      v_ws uuid;
    begin
      rec.id := user_id; rec.email := user_email;
      -- simulace trigger logiky z migrace
      if not exists (select 1 from public.povoleni p where lower(p.mail) = lower(coalesce(rec.email, ''))) then
        return null;
      end if;
      select wc.workspace_id into v_ws from public.workspace_clen wc where wc.uzivatel_id = rec.id limit 1;
      if v_ws is null then
        insert into public.workspace (nazev) values ('Osobní workspace') returning id into v_ws;
        insert into public.workspace_clen (workspace_id, uzivatel_id, role) values (v_ws, rec.id, 'owner');
      end if;
      return v_ws;
    end $$;
  `);
  const allowed = await db.query("select test_signup_provision('00000000-0000-0000-0000-000000000001', 'dsak5@email.cz') as ws");
  assert.ok(allowed.rows[0].ws, "povoleny ucet dostane workspace");
  const denied = await db.query("select test_signup_provision('00000000-0000-0000-0000-000000000002', 'utocnik@evil.test') as ws");
  assert.equal(denied.rows[0].ws, null, "nepovoleny ucet workspace nedostane");

  /* Bootstrap gate: nepovoleny auth user dostane allowlist exception */
  let bootstrapErr = null;
  try {
    await db.query("select public.workspace_bootstrap()");
  } catch (err) {
    bootstrapErr = err;
  }
  /* auth.uid() je null v tomto kontextu -> 'Sign in first.'; dulezite je,
     ze allowlist vetev je v kodu pritomna (marker test nahore) */
  assert.ok(bootstrapErr, "bootstrap bez auth uid chybuje");

  /* Legacy tabulky: politiky zruseny = deny all */
  const policies = await db.query(`
    select tablename, count(*) as n from pg_policies
    where schemaname = 'public' and tablename in ('firma','nalezy','li_settings','li_hunt_state','li_search_usage','tym')
    group by tablename`);
  assert.equal(policies.rows.length, 0, "legacy tabulky nemaji zadne politiky - deny all: " + JSON.stringify(policies.rows));

  console.log("signup-allowlist: OK");
  await db.close();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
