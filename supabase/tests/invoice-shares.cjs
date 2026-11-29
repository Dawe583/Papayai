/* Ověření invoice share links (D111): migrace je idempotentní, RPC stráže
 * přístup, token čte jen allowlistovaná data a audit se zapisuje.
 * Spouští se jen v izolované PGlite databázi, nikdy proti Supabase projektu. */
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migrationPath = path.resolve(__dirname, '../migrations/20261129120000_invoice_shares.sql');
const migration = fs.readFileSync(migrationPath, 'utf8');

for (const marker of [
  'create table if not exists public.invoice_shares',
  'create or replace function public.invoice_create_share(invoice_id text',
  'create or replace function public.invoice_revoke_share(share_id uuid)',
  'create or replace function public.invoice_read_share(share_token text)',
  'grant execute on function public.invoice_read_share(text) to anon, authenticated',
  'revoke all on function public.invoice_create_share(text, jsonb) from public,anon',
  'revoked_at',
  'expires_at',
  'last_viewed_at',
]) {
  assert.ok(migration.toLowerCase().includes(marker.toLowerCase()), `migration marker: ${marker}`);
}

/* Povinný allowlist: interní poznámka (poznamka) ani hodinová sazba se do
   payloadu nikdy nedostanou. */
const readFn = migration.slice(migration.indexOf('invoice_read_share'));
assert.ok(!readFn.includes('inv.poznamka'), 'poznamka se do share payloadu nevraci');
assert.ok(!/cenatyp|hodinov/.test(readFn), 'zadna cenova interni data v payloadu');

const { PGlite } = require('./pglite-bez-modulu.cjs').PGlite('invoice-shares');
const db = new PGlite();

(async () => {
  await db.exec(`
    create schema extensions;
    create function extensions.gen_random_bytes(n integer) returns bytea language sql as $$
      select decode(md5(random()::text || clock_timestamp()::text), 'hex')::bytea
    $$;
  `);
  await db.exec(`
    create role authenticated;
    create role anon;
    create schema auth;
    create table auth.users(id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create table public.klienti(id text primary key, jmeno text, data jsonb not null default '{}'::jsonb);
    create table public.zakazky(id text primary key);
    create function public.je_nas() returns boolean language sql stable as $$ select true $$;
    create function public.dotkni_se() returns trigger language plpgsql as $$
      begin new.zmeneno := now(); return new; end
    $$;
    insert into auth.users values ('00000000-0000-0000-0000-00000000000a', 'a@example.test');
    insert into public.klienti values ('k1', 'Klient A', '{"ico":"12345678","dic":"CZ12345678"}'::jsonb);
    insert into public.zakazky values ('j1');
  `);

  const baseMigration = fs.readFileSync(path.resolve(__dirname, '../migrations/20261119230000_faktury_table.sql'), 'utf8');
  await db.exec(baseMigration);
  await db.exec(`
    insert into public.faktury (id, cislo, klient, zakazka, castka, vystaveno, splatnost, stav, poznamka, data)
    values ('f1', 'FA-2026-001', 'k1', 'j1', 12500, '2026-11-01', '2026-11-15', 'open', 'interni poznamka',
      '{"mena":"CZK","popis":"Webove stranky","sazbaDph":"21","zakladDph":"10330","castkaDph":"2170"}'::jsonb);
  `);

  /* PGlite pgcrypto nema - schema a gen_random_bytes jsou stubovane vyse,
     proto se z migrace vyskoci create extension radek. V produkci extension
     existuje. */
  const migrationForTest = migration.replace(/create extension[^\n]*\n/, '');
  await db.exec(migrationForTest);
  await db.exec(migrationForTest);

  /* Anon bez tokenu nevytvori share - create_share vyzaduje auth.uid(). */
  await db.exec('set role anon');
  await assert.rejects(
    db.query(`select public.invoice_create_share('f1', '{}'::jsonb)`),
    /Sign in with an allowed Papayai account|permission denied/,
    'anon cannot create a share'
  );

  /* Authenticated uzivatel share vytvori. */
  await db.exec(`
    reset role;
    set role authenticated;
    select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
  `);
  const created = await db.query(
    `select public.invoice_create_share('f1', '{"supplierName":"David","iban":"CZ6508000000192000145399"}'::jsonb) as share`
  );
  const share = created.rows[0].share;
  assert.ok(share.token && share.token.length >= 32, 'token je dost dlouhy');

  /* Share neexistujici faktury odmitne. */
  await assert.rejects(
    db.query(`select public.invoice_create_share('neexistuje', '{}'::jsonb)`),
    /Invoice not found/,
    'share missing invoice fails'
  );

  /* Anon cteni tokenem: jen allowlist, poznamka nikdy. */
  await db.exec('set role anon');
  const read = await db.query('select public.invoice_read_share($1) as payload', [share.token]);
  const payload = read.rows[0].payload;
  assert.equal(payload.invoice.cislo, 'FA-2026-001');
  assert.equal(Number(payload.invoice.castka), 12500);
  assert.equal(payload.invoice.mena, 'CZK');
  assert.equal(payload.invoice.popis, 'Webove stranky');
  assert.equal(payload.invoice.sazbaDph, '21');
  assert.equal(payload.client.jmeno, 'Klient A');
  assert.equal(payload.client.ico, '12345678');
  assert.equal(payload.supplier.iban, 'CZ6508000000192000145399');
  assert.ok(!('poznamka' in payload.invoice), 'interni poznamka neni v payloadu');
  assert.ok(!('zakazka' in payload.invoice), 'navaznost na zakazku neni v payloadu');

  /* Audit: views se zvysi a last_viewed_at se zapise. */
  await db.exec('reset role');
  const audit = await db.query('select views, last_viewed_at from public.invoice_shares where token = $1', [share.token]);
  assert.equal(audit.rows[0].views, 1);
  assert.ok(audit.rows[0].last_viewed_at, 'audit zapisuje cas cteni');

  /* Neplatny token skonci chybou. */
  await db.exec('set role anon');
  await assert.rejects(
    db.query(`select public.invoice_read_share('000000000000000000000000000000000000000000000000')`),
    /This link is not valid/,
    'unknown token fails'
  );

  /* Revokace okamzite zablokuje cteni. */
  await db.exec(`
    reset role;
    set role authenticated;
    select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
  `);
  await db.query('select public.invoice_revoke_share($1)', [share.id]);
  await db.exec('set role anon');
  await assert.rejects(
    db.query('select public.invoice_read_share($1)', [share.token]),
    /This link was revoked/,
    'revoked share fails immediately'
  );

  console.log('invoice-shares: OK');
  await db.close();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
