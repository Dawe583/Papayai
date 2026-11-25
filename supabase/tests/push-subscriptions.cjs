/* Deterministicke overeni RLS a triggeru push_subscriptions (D108b).
 * Bezi jen v izolovane PGlite databazi, nikdy proti Supabase projektu. */
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migrationPath = path.resolve(__dirname, '../migrations/20261125120000_push_subscriptions.sql');
const migration = fs.readFileSync(migrationPath, 'utf8');

for (const marker of [
  'create table if not exists public.push_subscriptions',
  'endpoint text not null unique',
  'owner_user_id uuid not null references auth.users(id) on delete cascade',
  'enable row level security',
  'create policy push_subscriptions_owner on public.push_subscriptions',
  'create trigger push_subscription_owner',
]) {
  assert.ok(migration.includes(marker), `migration marker: ${marker}`);
}
assert.doesNotMatch(migration.replace(/--[^\n]*/g, ''), /drop table|delete from public\.push_subscriptions/, 'migration must not drop or delete data');

const { PGlite } = require('./pglite-bez-modulu.cjs').PGlite('push-subscriptions');
const db = new PGlite();

const USER_A = '00000000-0000-0000-0000-00000000000a';
const USER_B = '00000000-0000-0000-0000-00000000000b';

(async () => {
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
    insert into auth.users values ('${USER_A}', 'a@example.test'), ('${USER_B}', 'b@example.test');
  `);
  await db.exec(migration);
  await db.exec(migration);
  await db.exec('grant select, insert, update, delete on public.push_subscriptions to authenticated');

  /* Owner A zaklada subscription; trigger doplni ownera a updated_at. */
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${USER_A}', false)`);
  await db.exec(`insert into public.push_subscriptions (owner_user_id, endpoint, p256dh, auth, hour, minute, timezone)
    values ('${USER_A}', 'https://push.test/a1', 'p-a', 's-a', 8, 30, 'Europe/Prague')`);
  let rows = await db.query(`select owner_user_id, enabled, updated_at from public.push_subscriptions where endpoint = 'https://push.test/a1'`);
  assert.equal(rows.rows[0].owner_user_id, USER_A, 'owner stored');
  assert.equal(rows.rows[0].enabled, true, 'enabled defaults true');
  assert.ok(rows.rows[0].updated_at, 'updated_at maintained');

  /* RLS: B nevidi ani nemuze sahat na radky A. */
  await db.exec(`select set_config('request.jwt.claim.sub', '${USER_B}', false)`);
  rows = await db.query(`select count(*)::int as n from public.push_subscriptions`);
  assert.equal(rows.rows[0].n, 0, 'B cannot read A subscriptions');
  await assert.rejects(
    db.exec(`insert into public.push_subscriptions (owner_user_id, endpoint, p256dh, auth, hour, minute, timezone)
      values ('${USER_A}', 'https://push.test/b1', 'p-b', 's-b', 8, 0, 'UTC')`),
    /row-level security|push subscription owner/,
    'B cannot insert a subscription owned by A'
  );
  const updated = await db.query(`update public.push_subscriptions set enabled = false where endpoint = 'https://push.test/a1' returning id`);
  assert.equal(updated.rows.length, 0, 'B cannot update A rows');

  /* Trigger brani vlozeni ciziho ownera i vlastnikovi samotnemu. */
  await db.exec(`select set_config('request.jwt.claim.sub', '${USER_A}', false)`);
  await assert.rejects(
    db.exec(`insert into public.push_subscriptions (owner_user_id, endpoint, p256dh, auth, hour, minute, timezone)
      values ('${USER_B}', 'https://push.test/a2', 'p-a2', 's-a2', 8, 0, 'UTC')`),
    /push subscription owner/,
    'trigger rejects foreign owner even for the caller'
  );

  /* Vlastni update a delete projdou. */
  await db.exec(`update public.push_subscriptions set hour = 7 where endpoint = 'https://push.test/a1'`);
  rows = await db.query(`select hour from public.push_subscriptions where endpoint = 'https://push.test/a1'`);
  assert.equal(rows.rows[0].hour, 7, 'owner updates own subscription');
  await db.exec(`delete from public.push_subscriptions where endpoint = 'https://push.test/a1'`);
  rows = await db.query(`select count(*)::int as n from public.push_subscriptions`);
  assert.equal(rows.rows[0].n, 0, 'owner deletes own subscription');

  /* Check constraints: neplatna hodina/minuta se odmitnou. */
  await assert.rejects(
    db.exec(`insert into public.push_subscriptions (owner_user_id, endpoint, p256dh, auth, hour, minute, timezone)
      values ('${USER_A}', 'https://push.test/bad', 'p', 's', 24, 0, 'UTC')`),
    /violates check constraint/,
    'hour out of range rejected'
  );

  /* Endpoint uniqueness napric vlastniky. */
  await db.exec(`insert into public.push_subscriptions (owner_user_id, endpoint, p256dh, auth, hour, minute, timezone)
    values ('${USER_A}', 'https://push.test/shared', 'p-a', 's-a', 8, 0, 'UTC')`);
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false)`);
  /* Service kontext (null auth.uid) zapisuje volne - trigger ho nevynucuje,
     takze probehne az na unique constraint endpointu. */
  await assert.rejects(
    db.exec(`insert into public.push_subscriptions (owner_user_id, endpoint, p256dh, auth, hour, minute, timezone)
      values ('${USER_B}', 'https://push.test/shared', 'p-b', 's-b', 8, 0, 'UTC')`),
    /duplicate key|unique/i,
    'endpoint is globally unique'
  );
  /* Service kontext muze vlozit radku pro jineho uzivatele - backend digest ji spravuje. */
  await db.exec(`insert into public.push_subscriptions (owner_user_id, endpoint, p256dh, auth, hour, minute, timezone)
    values ('${USER_B}', 'https://push.test/service-b', 'p-b', 's-b', 8, 0, 'UTC')`);
  rows = await db.query(`select count(*)::int as n from public.push_subscriptions where endpoint = 'https://push.test/service-b'`);
  assert.equal(rows.rows[0].n, 1, 'service context can provision subscriptions');

  await db.exec('reset role');
  console.log('push-subscriptions: all checks passed');
  process.exit(0);
})().catch((error) => {
  console.error('push-subscriptions FAILED:', error && error.message ? error.message : error);
  process.exit(1);
});
