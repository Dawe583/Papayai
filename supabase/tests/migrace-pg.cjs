/* Migrace proti SKUTECNEMU PostgreSQL, ne proti textu.
 *
 * PROČ TATO BRÁNA VZNIKLA. Do 27. září 2026 se obě nové migrace ověřovaly
 * jen čtením textu (`li-hunt-po-uctatech.cjs`, `lead-na-zakazku.cjs`). To
 * nedokáže potvrdit, že plpgsql vůbec zkompiluje, že `setval` a `on
 * conflict (account) where account is not null` chovají tak, jak text tvrdí,
 * že `revoke` a `grant` skutečně platí, ani že se při opakování migrace
 * nezapne Lov, který vlastník vypnul. Tady se to všechno spustí.
 *
 * CO DĚLÁ. Zvedne si vlastní cluster v dočasném adresáři, projde všech 44
 * migrací v pořadí, nasadí data odpovídající běžícímu stavu, nasadí dvě
 * nové migrace NA NICH, a pustí `pg-dukaz.sql`, který tvrdí 25 věcí o
 * chování. Cluster pak zhasne a smaže se.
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
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');
const migrace = path.join(root, 'supabase', 'migrations');
const shim = path.join(__dirname, 'pg-shim.sql');
const dukaz = path.join(__dirname, 'pg-dukaz.sql');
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
const psql = (args, opts = {}) => {
  const r = spawnSync('psql', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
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
const NOVE = ['20260926190000_li_hunt_po_uctatech.sql', '20260926200000_lead_na_zakazku.sql', '20260927020000_li_rozpocet.sql'];
let soubory = 0;
let nasazeno = 0;
try {
  // Socketový adresář musí existovat dřív, než se server startuje; jinak
  // server vypíše "could not create lock file" a nepohne se.
  fs.mkdirSync(sock, { recursive: true });
  execFileSync('initdb', ['-D', data, '-U', process.env.USER || 'me', '-E', 'UTF8', '--locale=C'], { encoding: 'utf8' });
  execFileSync('pg_ctl', ['-D', data, '-o', `-p ${port} -k ${sock} -c listen_addresses=''`, '-l', path.join(os.tmpdir(), 'papayai-pg.log'), 'start'], { encoding: 'utf8' });
  up = true;
  execFileSync('createdb', ['-h', sock, '-p', String(port), '-U', process.env.USER || 'me', db]);
  psql(Q('-f', shim));

  for (const jmeno of fs.readdirSync(migrace).filter(x => x.endsWith('.sql') && !NOVE.includes(x)).sort()) {
    soubory++;
    const zdroj = fs.readFileSync(path.join(migrace, jmeno), 'utf8')
      .split('\n').filter(r => !BEZ_ROZSIRENI.test(r)).join('\n');
    const cil = path.join(os.tmpdir(), 'papayai-pg-run-' + process.pid + '.sql');
    fs.writeFileSync(cil, zdroj);
    try { psql(Q('-f', cil)); nasazeno++; }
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
  console.log('migrace ' + nasazeno + ' z ' + soubory + ' na skutecnem PostgreSQL, potvrzeni ' + seli.length + ', pad ' + pady.length);
} catch (e) {
  cleanup();
  console.error('migrace-pg: ' + String(e.message || e).split('\n')[0]);
  process.exit(1);
}
cleanup();
