'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('./pglite-bez-modulu.cjs').PGlite('dat-cas');

const db = new PGlite();
const migration = fs.readFileSync(path.resolve(__dirname, '../migrations/20261025000001_verze_cas.sql'), 'utf8');
const tables = ['klienti', 'zakazky', 'platby', 'sliby', 'zapisy', 'nabidky', 'naklady',
  'rozhodnuti', 'checklisty', 'kontakty', 'aktivity', 'smlouvy', 'majetek', 'ukoly', 'cesty',
  'predplatne', 'objednavky', 'schuzky', 'sekvence'];

(async () => {
  await db.exec(tables.map(name =>
    `create table public.${name}(id text primary key, verze integer not null default 0, hodnota text);`
  ).join('\n'));
  await db.exec(migration);
  await db.exec(migration);

  await db.exec("insert into public.klienti(id, hodnota) values ('client', 'created')");
  let rows = (await db.query("select verze from public.klienti where id='client'")).rows;
  assert.equal(rows[0].verze, 0, 'insert starts at version zero');

  await db.exec("update public.klienti set hodnota='legacy update' where id='client'");
  rows = (await db.query("select verze from public.klienti where id='client'")).rows;
  assert.equal(rows[0].verze, 1, 'legacy update advances the SQL version');

  rows = (await db.query("update public.klienti set hodnota='stale write' where id='client' and verze=0 returning id")).rows;
  assert.equal(rows.length, 0, 'stale compare-and-swap updates no row');
  rows = (await db.query("update public.klienti set hodnota='current write', verze=2 where id='client' and verze=1 returning verze")).rows;
  assert.equal(rows[0].verze, 2, 'successful CAS advances exactly once');
  rows = (await db.query("select hodnota, verze from public.klienti where id='client'")).rows;
  assert.deepEqual(rows[0], { hodnota: 'current write', verze: 2 });

  await db.close();
  console.log('DAT-03 SQL CAS: migration is repeatable, legacy updates advance versions, stale writes do not match, current CAS advances once.');
})().catch(async error => {
  await db.close();
  console.error(error);
  process.exitCode = 1;
});
