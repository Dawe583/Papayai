/* Migrace proti SKUTECNEMU PostgreSQL, ne proti textu.
 *
 * PROČ TATO BRÁNA VZNIKLA. Do 27. září 2026 se obě nové migrace ověřovaly
 * jen čtením textu (`li-hunt-po-uctatech.cjs`, `lead-na-zakazku.cjs`). To
 * nedokáže potvrdit, že plpgsql vůbec zkompiluje, že `setval` a `on
 * conflict (account) where account is not null` chovají tak, jak text tvrdí,
 * že `revoke` a `grant` skutečně platí, ani že se při opakování migrace
 * nezapne Lov, který vlastník vypnul. Tady se to všechno spustí.
 *
 * CO DĚLÁ. Zvedne si vlastní cluster v dočasném adresáři a projde migrace
 * v pořadí. Před workspace migrací vloží legacy klienty dvou uživatelů;
 * migraci pak spustí znovu nad řádky bez workspace_id. Nakonec nasadí
 * běžící data, čtyři nové migrace a `pg-dukaz.sql`. Cluster smaže.
 *
 * CO NENÍ PRODUKCE. Shim v `pg-shim.sql` nahrazuje to, co dává jen
 * Supabase: role `anon` a `authenticated`, schéma `auth` s `auth.uid()`,
 * `auth.role()` a `auth.jwt()`, tabulku povoleni, `vault` a `net` a
 * funkce `cron.schedule`. Dvě věty `create extension pg_cron` a
 * `create extension pg_net` se vyhazují, protože holý Postgres tyto
 * rozšíření nemá. To je jediná úprava, která se na souborech dělá, a je
 * zapsaná tady i v `pg-shim.sql`.
 *
 * BEZ PostgreSQLu na stroji brána neselhává tiše: vypíše, že `initdb`
 * chybí, a skončí kódem 0, protože bez databáze se to nedá posoudit a
 * tichý zelený by byl lež. Ostatní chyby jsou červené.
 *
 * Použití: node supabase/tests/migrace-pg.cjs
 */
'use strict';
const { execFileSync, spawnSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');
const migrace = path.join(root, 'supabase', 'migrations');
const shim = path.join(__dirname, 'pg-shim.sql');
const dukaz = path.join(__dirname, 'pg-dukaz.sql');
const dukazRozpoctu = path.join(__dirname, 'pg-rozpocet-serazene.sql');
const data = path.join(os.tmpdir(), 'papayai-pg-data-' + process.pid);
const sock = path.join(os.tmpdir(), 'papayai-pg-' + process.pid);
const port = 55432 + (process.pid % 500);
const db = 'papayai';

function tool(name) {
  const hit = spawnSync('which', [name], { encoding: 'utf8' });
  return hit.status === 0 ? hit.stdout.trim() : null;
}
const have = ['initdb', 'pg_ctl', 'createdb', 'dropdb', 'psql'].map(tool);
if (have.some(x => !x)) {
  console.log('SKIP  migrace-pg: na tomhle stroji chybí ' +
    have.map((x, i) => ['initdb', 'pg_ctl', 'createdb', 'dropdb', 'psql'][i] + (x ? '' : '')).join(', ') +
    '. Bez skutecneho PostgreSQLu se migrace nedaji posoudit jinak nez ctenim textu.');
  process.exit(0);
}

// stderr se standardne propouzeti do terminalu, takze by brana chrlila
// stovky NOTICE z migraci. Potichne se a pri chybe se vypise chyba.
const pgEnv = { ...process.env };
delete pgEnv.PGHOSTADDR;

const psql = (args, opts = {}) => {
  const r = spawnSync('psql', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: pgEnv, ...opts });
  if (r.status !== 0) {
    const radka = String(r.stderr || '').split('\n').find(l => l.includes('ERROR')) || ('exit ' + r.status);
    throw new Error(radka.replace(/^psql:[^ ]+: /, ''));
  }
  return r.stdout || '';
};
const Q = (...a) => ['-h', sock, '-p', String(port), '-U', process.env.USER || 'me', '-d', db, '-q', '-v', 'ON_ERROR_STOP=1', ...a];

let up = false;
function cleanup() {
  if (!up) return;
  spawnSync('pg_ctl', ['-D', data, '-m', 'immediate', 'stop'], { encoding: 'utf8' });
  fs.rmSync(data, { recursive: true, force: true });
  fs.rmSync(sock, { recursive: true, force: true });
  up = false;
}
process.on('exit', cleanup);
process.on('SIGINT', () => { cleanup(); process.exit(130); });

/* Dve `create extension` vypadaji, protoze je holý Postgres nemá. Zapis je
   tady schvalne, protoze kdokoliv bude cist migrations, ktera se chybi. */
const BEZ_ROZSIRENI = /^\s*create extension[^;]*(pg_cron|pg_net)[^;]*;/;
// Dve nove migrace se ve smyce pres vsechny soubory NEPOUSTI. Poradi musi
// byt: staré migrace -> data odpovídající běžícímu datovci -> až pak dvě
// nové, protože přesně tak to vypadá u Supabase. Kdyby se pustily ve smyce,
// nestihly by data a poslední krok by neověřoval přesun, který má ověřovat.
const NOVE = ['20260926190000_li_hunt_po_uctatech.sql', '20260926200000_lead_na_zakazku.sql', '20260927020000_li_rozpocet.sql', '20260927150000_li_rozpocet_serazene.sql'];
let soubory = 0;
let nasazeno = 0;
// Dve nezavisla spojeni: druhe musi skutecne cekat na advisory zamek
// prvniho. Druhy beh kombinuje stary primy vloz a RPC bez uctu.
async function soubeh(mesic, prvni, druhy, primo = false) {
  const sqlA = primo
    ? `insert into public.li_search_usage(account,source,month,credits) values (${prvni},'serper','${mesic}',100);`
    : `select public.li_record_search_usage(${prvni},'serper','${mesic}',100);`;
  const sqlB = `select public.li_record_search_usage(${druhy},'serper','${mesic}',1);`;
  const a = spawn('psql', Q('-X', '-A', '-t'), { stdio: ['pipe', 'pipe', 'pipe'] });
  let vysledekA = '', chybaA = '';
  a.stdout.on('data', chunk => { vysledekA += chunk; });
  a.stderr.on('data', chunk => { chybaA += chunk; });
  a.stdin.write('set role service_role;\nbegin;\n' + sqlA + "\nselect 'ZAMEK_DRZEN';\n");
  let b;
  try {
    for (let n = 0; n < 100 && !vysledekA.includes('ZAMEK_DRZEN'); n++)
      await new Promise(resolve => setTimeout(resolve, 20));
    if (!vysledekA.includes('ZAMEK_DRZEN')) throw new Error('prvni transakce nedrzi zamek: ' + chybaA);
    b = spawn('psql', Q('-X', '-A', '-t', '-c', 'set role service_role; ' + sqlB), { stdio: ['ignore', 'pipe', 'pipe'] });
    let chybaB = '';
    b.stderr.on('data', chunk => { chybaB += chunk; });
    const dokonceniB = new Promise(resolve => b.on('close', resolve));
    let ceka = false;
    for (let n = 0; n < 100; n++) {
      const probe = psql(Q('-A', '-t', '-c',
        "select count(*) from pg_stat_activity where wait_event='advisory' and query like '%li_record_search_usage%' and pid <> pg_backend_pid()"));
      if (Number(probe.trim()) > 0) { ceka = true; break; }
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    if (!ceka) throw new Error('druha transakce necekala na mesicni zamek: ' + chybaB);
    const dokonceniA = new Promise(resolve => a.on('close', resolve));
    a.stdin.end('commit;\n');
    const kodB = await dokonceniB;
    const kodA = await dokonceniA;
    if (kodA !== 0 || kodB === 0 || !chybaB.includes('Mesicni rozpocet placeneho hledani vycerpan'))
      throw new Error('soubeh neocekavane vysel: A=' + kodA + ' B=' + kodB + ' ' + chybaA + ' ' + chybaB);
    const utraceno = Number(psql(Q('-A', '-t', '-c',
      `select coalesce(sum(credits),0) from public.li_search_usage where month='${mesic}'`)).trim());
    if (utraceno !== 100) throw new Error('po soubehu utraceno ' + utraceno + ' misto 100');
    console.log('PASS  soubeh ' + mesic + ': druha transakce cekala na zamek a po potvrzeni prvni prekroceni odmitla');
  } finally {
    if (a.exitCode === null) a.kill();
    if (b && b.exitCode === null) b.kill();
  }
}

(async () => {
try {
  // Socketový adresář musí existovat dřív, než se server startuje; jinak
  // server vypíše "could not create lock file" a nepohne se.
  fs.mkdirSync(sock, { recursive: true });
  execFileSync('initdb', ['-D', data, '-U', process.env.USER || 'me', '-E', 'UTF8', '--locale=C'], { encoding: 'utf8' });
  execFileSync('pg_ctl', ['-D', data, '-o', `-p ${port} -k ${sock} -c listen_addresses=''`, '-l', path.join(os.tmpdir(), 'papayai-pg.log'), 'start'], { encoding: 'utf8' });
  up = true;
  execFileSync('createdb', ['-h', sock, '-p', String(port), '-U', process.env.USER || 'me', db], { env: pgEnv });
  psql(Q('-f', shim));

  for (const jmeno of fs.readdirSync(migrace).filter(x => x.endsWith('.sql') && !NOVE.includes(x)).sort()) {
    soubory++;
    const zdroj = fs.readFileSync(path.join(migrace, jmeno), 'utf8')
      .split('\n').filter(r => !BEZ_ROZSIRENI.test(r)).join('\n');
    const cil = path.join(os.tmpdir(), 'papayai-pg-run-' + process.pid + '.sql');
    fs.writeFileSync(cil, zdroj);
    try {
      // Dva vlastnici s klienty bez workspace_id napodobuji legacy data.
      if (jmeno === '20261025000000_workspace_membership.sql') {
        psql(Q('-c', "insert into auth.users (id,email) values ('11111111-1111-4111-8111-111111111111','a@example.test'),('22222222-2222-4222-8222-222222222222','b@example.test') on conflict do nothing; insert into public.klienti (id,jmeno,owner_user_id) values ('workspace-backfill-a','Backfill A','11111111-1111-4111-8111-111111111111'),('workspace-backfill-b','Backfill B','22222222-2222-4222-8222-222222222222') on conflict do nothing"));
      }
      psql(Q('-f', cil));
      if (jmeno === '20261025000000_workspace_membership.sql') {
        // Druhy beh musi najit existujici clenstvi a priradit kazdemu
        // uzivateli jen jeho vlastni radky.
        psql(Q('-c', "update public.klienti set workspace_id = null where id in ('workspace-backfill-a','workspace-backfill-b')"));
        psql(Q('-f', cil));
        const backfilledOwners = psql(Q('-A', '-t', '-c', "select count(*) from public.klienti c where c.id in ('workspace-backfill-a','workspace-backfill-b') and exists (select 1 from public.workspace_clen wc where wc.uzivatel_id = c.owner_user_id and wc.role = 'owner' and wc.workspace_id = c.workspace_id)"));
        if (Number(backfilledOwners.trim()) !== 2)
          throw new Error('workspace backfill did not restore each legacy row to its owner workspace');
      }
      nasazeno++;
    }
    catch (e) { throw new Error('migrace ' + jmeno + ' neprosla: ' + String(e.message).split('\n')[0]); }
  }
  if (nasazeno !== soubory) throw new Error('stare migrace neprosly vsechny: ' + nasazeno + ' z ' + soubory);
  soubory += NOVE.length; nasazeno += NOVE.length;

  // Data odpovídajici beziici datovci: vsechno krome dvou novych migraci.
  psql(Q('-f', path.join(__dirname, 'pg-data.sql')));

  // Dve nove migrace NAHORE na beziicich datech, to je poradi u Supabase.
  for (const jmeno of NOVE) {
    const cil = path.join(os.tmpdir(), 'papayai-pg-nova-' + process.pid + '.sql');
    fs.writeFileSync(cil, fs.readFileSync(path.join(migrace, jmeno), 'utf8').split('\n').filter(r => !BEZ_ROZSIRENI.test(r)).join('\n'));
    psql(Q('-f', cil));
  }
  psql(Q('-f', path.join(__dirname, 'workspace-rls.sql')));

  // psql posílá NOTICE na stderr, takže PASS řádky jsou v stderr, ne ve
  // stdout. Čte se obojí a NOTICe se filtrují, jinak by brána mlčela.
  const beh = spawnSync('psql', Q('-f', dukaz), { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  // psql lepí ke kazdému vypisu `soubor:radek: NOTICE:`. Prefix se odstrani
  // az potom se filtruje, jinak by se zbytecně zahodilo i to, co je PASS.
  const radky = String(beh.stdout || '').split('\n').concat(String(beh.stderr || '').split('\n'))
    .map(r => r.trim().replace(/^psql:[^ ]+: (NOTICE|ERROR|WARNING):\s*/, ''))
    .filter(r => r.startsWith('PASS') || r.startsWith('FAIL') || r.startsWith('CONTEXT'));
  const seli = radky.filter(r => r.startsWith('PASS  '));
  const pady = radky.filter(r => r.startsWith('FAIL'));
  const chyby = String(beh.stderr || '').split('\n').map(r => r.trim())
    .filter(r => r.startsWith('psql:') && r.includes('ERROR') && !r.includes('FAIL'));
  for (const r of pady.concat(chyby)) throw new Error(r.replace(/^psql:[^ ]+ /, ''));
  if (seli.length < 20) throw new Error('cekalo se nejmene 20 potvrzeni, prislo ' + seli.length);
  for (const r of seli) console.log(r);
  const nove = spawnSync('psql', Q('-f', dukazRozpoctu), { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  if (nove.status !== 0) throw new Error(String(nove.stderr).split('\n').find(r => r.includes('ERROR')) || 'novy dukaz SQL selhal');
  const noveRadky = String(nove.stderr).split('\n').map(r => r.replace(/^.*NOTICE:\s*/, '')).filter(r => r.startsWith('PASS  '));
  if (noveRadky.length < 7) throw new Error('novy dukaz SQL nema sedm potvrzeni: ' + noveRadky.length);
  for (const r of noveRadky) console.log(r);
  await soubeh('2026-12', "'ucet-a'", "'ucet-a'");
  await soubeh('2027-01', 'null', "'ucet-a'", true);
  console.log('migrace ' + nasazeno + ' z ' + soubory + ' na skutecnem PostgreSQL, potvrzeni ' + seli.length + ', pad ' + pady.length);
} catch (e) {
  cleanup();
  console.error('migrace-pg: ' + String(e.message || e).split('\n')[0]);
  process.exit(1);
}
cleanup();
})().catch(e => { cleanup(); console.error('migrace-pg: ' + String(e.message || e)); process.exitCode = 1; });
