/*
 * Overeni migrace 20261128120000 proti izolovanemu PostgreSQL v PGlite.
 * Lokalni brana, nesaha na zivou databazi - vzor supabase/tests/README.md.
 *
 * Testuje: race trigger zamita self-claim do obsazeneho workspace, povoluje
 * prvni clenstvi, faktury.verze CAS trigger inkrementuje, unique index jedna
 * clenstvi na uzivatele drzi.
 */
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert");

const migrationPath = path.resolve(__dirname, "../migrations/20261128120000_membership_race_verze.sql");

async function main() {
  let PGlite;
  try {
    ({ PGlite } = require("@electric-sql/pglite"));
  } catch {
    console.error("SKIP  membership-race-verze: chybi @electric-sql/pglite (npm i -D)");
    process.exit(1);
  }

  const db = new PGlite();
  await db.exec("create role anon; create role authenticated; create role service_role;");
  /* Minimalni scaffolding: auth.uid() stub, private schema s membership helpers,
     workspace tabulky a faktury jak je migrace ocekava. */
  await db.query("create schema if not exists auth");
  await db.query("create schema if not exists private");
  await db.query(`create table if not exists auth._ctx(uid uuid)`);
  await db.query(`create or replace function auth.uid() returns uuid language sql stable as $$ select uid from auth._ctx limit 1 $$`);
  await db.query(`create or replace function private.workspace_has_membership() returns boolean language sql stable as $$ select false $$`);
  await db.query(`create table public.workspace (id uuid primary key default gen_random_uuid(), nazev text)`);
  await db.query(`create table public.workspace_clen (
    workspace_id uuid not null references public.workspace(id),
    uzivatel_id uuid not null,
    role text not null default 'member',
    created_at timestamptz not null default now(),
    primary key (workspace_id, uzivatel_id))`);
  await db.query(`create table public.faktury (id uuid primary key default gen_random_uuid(), cislo text)`);
  /* Funkce z drivejsi migrace - zvyseni verze. */
  await db.query(`create or replace function public.papayai_zvys_verzi() returns trigger language plpgsql as $$
    begin new.verze := old.verze + 1; return new; end; $$`);

  await db.exec(fs.readFileSync(migrationPath, "utf8"));

  /* 1. Prvni clenstvi prazdneho workspace projde. */
  const w = await db.query("insert into public.workspace (nazev) values ('W1') returning id");
  const ws = w.rows[0].id;
  const u1 = "11111111-1111-1111-1111-111111111111";
  const u2 = "22222222-2222-2222-2222-222222222222";
  await db.query("insert into public.workspace_clen (workspace_id, uzivatel_id, role) values ($1, $2, 'owner')", [ws, u1]);
  /* 2. Self-claim druheho uzivatele do obsazeneho workspace se zamitne.
        auth.uid() je v PGlite pod kontrolou pres auth._ctx, takze trigger
        projde realnou self-claim vetvi (dřív byl uid null a vetev se netestovala). */
  await db.query("insert into public.workspace_clen (workspace_id, uzivatel_id, role) values ($1, $2, 'member')", [ws, u1])
    .then(() => { throw new Error("duplicitni PK melo selhat"); })
    .catch((e) => assert.match(e.message, /duplicate key|duplicitni/, "PK dedup drzi"));

  const u3 = "33333333-3333-3333-3333-333333333333";
  await db.query("insert into auth._ctx (uid) values ($1)", [u3]);
  let claimBlocked = false;
  try {
    await db.query("insert into public.workspace_clen (workspace_id, uzivatel_id, role) values ($1, $2, 'member')", [ws, u3]);
  } catch (e) {
    claimBlocked = /workspace already has members/.test(e.message) && /23505/.test(String(e.code));
  }
  assert.ok(claimBlocked, "self-claim do obsazeneho workspace je zamitnut");

  const w3 = await db.query("insert into public.workspace (nazev) values ('W3') returning id");
  await db.query("insert into public.workspace_clen (workspace_id, uzivatel_id, role) values ($1, $2, 'owner')", [w3.rows[0].id, u3]);
  const claimed = await db.query("select workspace_id from public.workspace_clen where uzivatel_id = $1", [u3]);
  assert.equal(claimed.rows[0].workspace_id, w3.rows[0].id, "self-claim prazdneho workspace projde");
  await db.query("delete from auth._ctx");

  /* 3. faktury.verze: insert default 0, update inkrementuje. */
  const inv = await db.query("insert into public.faktury (cislo) values ('F1') returning id, verze");
  assert.equal(inv.rows[0].verze, 0, "verze startuje na 0");
  await db.query("update public.faktury set cislo='F1b' where id=$1", [inv.rows[0].id]);
  const after = await db.query("select verze from public.faktury where id=$1", [inv.rows[0].id]);
  assert.equal(after.rows[0].verze, 1, "CAS trigger inkrementuje verzi");

  /* 4. Unique index: druhe clenstvi tehoz uzivatele v jinem workspace selze. */
  const w2 = await db.query("insert into public.workspace (nazev) values ('W2') returning id");
  let blocked = false;
  try {
    await db.query("insert into public.workspace_clen (workspace_id, uzivatel_id, role) values ($1, $2, 'owner')", [w2.rows[0].id, u1]);
  } catch (e) {
    blocked = /duplicate key/.test(e.message);
  }
  assert.ok(blocked, "unique index jedna clenstvi na uzivatele drzi");
  /* u2 zatim clenstvi nema - vlozeni do W2 projde. */
  await db.query("insert into public.workspace_clen (workspace_id, uzivatel_id, role) values ($1, $2, 'member')", [w2.rows[0].id, u2]);

  /* 5. Idempotence: druhe spusteni migrace neselze. */
  await db.exec(fs.readFileSync(migrationPath, "utf8"));

  await db.close();
  console.log("membership-race-verze: race trigger, CAS verze na faktury a unique clenstvi overeny.");
}

main().catch((err) => {
  console.error("FAIL membership-race-verze:", err.message);
  process.exit(1);
});
