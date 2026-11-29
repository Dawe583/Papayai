/* Ověření LWW kauzality (review 2026-11, docs/35 §2.2): trigger dotkni_se
 * klientem nesene zmeneno zachova a serverovy cas doplni jen pri chybejici
 * hodnote. Offline editace flushnuta pozdeji nesmi vypadat cerstvejsi nez
 * skutecne novejsi editace. Spousti se jen v izolovane PGlite databazi. */
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migrationPath = path.resolve(__dirname, '../migrations/20261129140000_zmeneno_client_causality.sql');
const migration = fs.readFileSync(migrationPath, 'utf8');

for (const marker of [
  'create or replace function public.dotkni_se()',
  'if new.zmeneno is null then',
]) {
  assert.ok(migration.toLowerCase().includes(marker.toLowerCase()), `migration marker: ${marker}`);
}

/* Stara varianta (new.zmeneno = now() bez podminky) v migraci nesmi zustat. */
const bezPodminky = migration.replace(/\s+/g, ' ');
assert.ok(
  !/new\.zmeneno\s*=\s*now\(\);\s*return new/.test(bezPodminky),
  'trigger nesmi bezpodminecne prepisovat zmeneno'
);

const { PGlite } = require('./pglite-bez-modulu.cjs').PGlite('zmeneno-lww');
const db = new PGlite();

(async () => {
  await db.exec(`
    create table public.klienti(
      id text primary key,
      jmeno text,
      zmeneno timestamptz not null default now(),
      smazano boolean not null default false
    );
    -- puvodni poskozeny trigger z 0001: prepsal zmeneno vzdy serverovym casem
    create function public.dotkni_se() returns trigger language plpgsql as $$
      begin new.zmeneno := now(); return new; end
    $$;
    create trigger dotkni_klienti before insert or update on public.klienti
      for each row execute function public.dotkni_se();
  `);

  /* Kontrola ze stary trigger opravdu prestempluje: klientem neseny cas
     z minuleho tydne se po upsertu zmeni na serverove now. */
  const staryCas = '2026-11-01T10:00:00Z';
  await db.query(`insert into public.klienti values ('k1', 'A', $1, false)`, [staryCas]);
  const pred = await db.query(`select zmeneno from public.klienti where id = 'k1'`);
  assert.notEqual(
    new Date(pred.rows[0].zmeneno).toISOString().slice(0, 10),
    '2026-11-01',
    'stary trigger klientem neseny cas prepsal - reprodukce bugu'
  );

  /* Aplikace migrace - nova verze funkce. */
  await db.exec(migration);
  await db.exec(migration); /* idempotentni create or replace */

  /* 1) Klientem nesene zmeneno se po upsertu zachova - LWW merge klientu
     tak porovnava skutecne casy editaci, ne casy prichodu na server. */
  await db.query(`delete from public.klienti`);
  await db.query(`insert into public.klienti values ('k1', 'A', $1, false)`, [staryCas]);
  const poInsert = await db.query(`select zmeneno from public.klienti where id = 'k1'`);
  assert.equal(
    new Date(poInsert.rows[0].zmeneno).toISOString().slice(0, 10),
    '2026-11-01',
    'klientem nesene zmeneno se po insertu zachova'
  );

  await db.query(`update public.klienti set jmeno = 'B', zmeneno = $1 where id = 'k1'`, [
    '2026-11-05T10:00:00Z',
  ]);
  const poUpdate = await db.query(`select zmeneno from public.klienti where id = 'k1'`);
  assert.equal(
    new Date(poUpdate.rows[0].zmeneno).toISOString().slice(0, 10),
    '2026-11-05',
    'klientem nesene zmeneno se po update zachova'
  );

  /* 2) Kauzalni scenar z review: offline editace (stara) se flushne pozdeji
     nez online editace (novsi). Se starym triggerem by offline flush mela
     cerstejsi serverove zmeneno a LWW by ji nechal vyhrat - ztrata novych
     dat. Po oprave zustavaji klientske casy a novejsi editace vyhrava. */
  await db.query(`delete from public.klienti`);
  // online editace v T2 dorazi na server v T3
  await db.query(`insert into public.klienti values ('k2', 'online', '2026-11-20T10:00:00Z', false)`);
  await new Promise((r) => setTimeout(r, 20));
  // offline editace v T1 dorazi na server az v T4 (pozdeji) - upsert prepise radek
  await db.query(
    `insert into public.klienti values ('k2', 'offline-stale', '2026-11-18T10:00:00Z', false)
     on conflict (id) do update set jmeno = excluded.jmeno, zmeneno = excluded.zmeneno`
  );
  const konflikt = await db.query(`select zmeneno from public.klienti where id = 'k2'`);
  assert.equal(
    new Date(konflikt.rows[0].zmeneno).toISOString().slice(0, 10),
    '2026-11-18',
    'pozde dorazeny offline zapis si nese svuj stary cas - merge mu novsi nepreda'
  );

  /* 3) Chybejici zmeneno (server-side mutace, legacy import) doplni server. */
  await db.query(`delete from public.klienti`);
  await db.query(`insert into public.klienti (id, jmeno, zmeneno) values ('k3', 'C', null)`);
  const nullRadek = await db.query(`select zmeneno from public.klienti where id = 'k3'`);
  assert.ok(nullRadek.rows[0].zmeneno, 'null zmeneno doplni serverovy cas');
  assert.ok(
    Math.abs(Date.now() - new Date(nullRadek.rows[0].zmeneno).getTime()) < 10000,
    'doplneny cas je cerstvy serverovy now'
  );

  console.log('zmeneno-lww-causality: OK');
  await db.close();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
