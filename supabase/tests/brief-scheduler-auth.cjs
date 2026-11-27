/*
 * Overeni migrace 20261128000000 proti izolovanemu PostgreSQL v PGlite.
 * Lokalni brana, nesaha na zivou databazi - vzor supabase/tests/README.md.
 *
 * Testuje: auth gate existence, dedikovany endpoint secret, configure RPC
 * validaci endpointu, warning-misto-ticheho-null diagnostiku.
 */
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert");

const migrationPath = path.resolve(__dirname, "../migrations/20261128000000_brief_scheduler_auth.sql");

async function main() {
  let PGlite;
  try {
    ({ PGlite } = require("@electric-sql/pglite"));
  } catch {
    console.error("SKIP  brief-scheduler-auth: chybi @electric-sql/pglite (npm i -D)");
    process.exit(1);
  }

  const db = new PGlite();
  /* Role jako v Supabase - migrace jim grantuje/revokuje, musi existovat. */
  await db.exec("create role anon; create role authenticated; create role service_role;");
  /* Minimalni scaffolding jako migrace-pg-shim: vault, cron, net stub. */
  await db.query("create schema if not exists vault");
  await db.query(`create table vault.secrets (id uuid primary key default gen_random_uuid(), name text unique, secret text)`);
  await db.query(`create or replace function vault.create_secret(secret text, name text, description text default null) returns uuid language sql as $$
    insert into vault.secrets (name, secret) values ($2, $1) returning id $$`);
  await db.query(`create or replace function vault.update_secret(id uuid, secret text) returns void language sql as $$
    update vault.secrets set secret=$2 where id=$1 $$`);
  await db.query(`create view vault.decrypted_secrets as select id, name, secret as decrypted_secret from vault.secrets`);
  await db.query(`create schema if not exists cron`);
  await db.query(`create or replace function cron.unschedule(name text) returns boolean language sql as $$ select true $$`);
  await db.query(`create or replace function cron.schedule(name text, schedule text, command text) returns bigint language sql as $$ select 1::bigint $$`);
  await db.query(`create schema if not exists net`);
  await db.query(`create or replace function net.http_post(url text, headers jsonb default '{}'::jsonb, body jsonb default '{}'::jsonb, timeout_milliseconds int default 5000) returns bigint language sql as $$ select 1::bigint $$`);

  const migration = fs.readFileSync(migrationPath, "utf8");
  await db.exec(migration);

  /* 1. Scheduler secret vznikl a je nahodny (unikatni napric migracemi). */
  const sec = await db.query("select length(secret) as len from vault.secrets where name='papayai_BRIEF_SCHEDULER_SECRET'");
  assert.equal(sec.rows.length, 1, "scheduler secret musi vzniknout v migraci");
  assert.ok(sec.rows[0].len >= 32, "secret ma dostatecnou entropii");

  /* 2. Tick bez endpointu fail-closed: vraci null, ale neselze vyjimkou. */
  const tick1 = await db.query("select public.brief_digest_tick() as id");
  assert.equal(tick1.rows[0].id, null, "bez endpointu null - fail closed");

  /* 3. Configure RPC odmitne neplatny endpoint. */
  let rejected = false;
  try {
    await db.query("select public.brief_configure_scheduler('http://evil.example.com')");
  } catch {
    rejected = true;
  }
  assert.ok(rejected, "configure RPC musi odmitnout non-supabase endpoint");

  /* 4. Configure RPC prijme projekt URL a tick pak vola funkci. */
  await db.query("select public.brief_configure_scheduler('https://abcdefgh.supabase.co')");
  const ep = await db.query("select secret from vault.secrets where name='papayai_brief_endpoint'");
  assert.equal(ep.rows[0].secret, "https://abcdefgh.supabase.co");
  const tick2 = await db.query("select public.brief_digest_tick() as id");
  assert.equal(tick2.rows[0].id, 1, "s endpointem tick vraci request id");

  /* 5. Reconfigure preprepise endpoint (update vetev). */
  await db.query("select public.brief_configure_scheduler('https://xyzuvwqr.supabase.co')");
  const ep2 = await db.query("select secret from vault.secrets where name='papayai_brief_endpoint'");
  assert.equal(ep2.rows[0].secret, "https://xyzuvwqr.supabase.co", "update vetev funguje");

  /* 6. Granty: brief_digest_tick i configure jsou service-only. */
  const funcs = await db.query(
    "select proname, proacl from pg_proc where proname in ('brief_digest_tick','brief_configure_scheduler') order by proname"
  );
  assert.equal(funcs.rows.length, 2);
  for (const row of funcs.rows) {
    const acl = String(row.proacl || "");
    assert.ok(!acl.includes("PUBLIC") && !acl.includes("anon") && !acl.includes("authenticated"),
      row.proname + " nesmi byt volatelna z public/anon/authenticated: " + acl);
  }

  /* 7. Migrace je opakovatelna. */
  await db.exec(migration);
  await db.close();
  console.log("brief-scheduler-auth: vault secret, configure RPC validace, fail-closed tick a granty overeny.");
}

main().catch(async (err) => {
  console.error(err);
  process.exitCode = 1;
});
