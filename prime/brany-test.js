/* Runner contract. All children and filesystem writes are isolated; no build or network. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, 'brany.js'), 'utf8');
const root = path.resolve(__dirname, '..');
const ratchets = ['MEZERY_ZNOVU', 'KOMPOZICE_ZNOVU', 'PRETEK_ZNOVU'];
function run(args = [], options = {}) {
  const calls = [], logs = new Map(), output = [];
  let code = null, temp = 0;
  const stopped = {};
  const fakeFs = {
    existsSync(file) { return options.missing === path.relative(root, file) ? false : fs.existsSync(file); },
    readdirSync: fs.readdirSync,
    mkdtempSync(prefix) { return prefix + (++temp); },
    writeFileSync(file, text) { if (options.logFailure) throw new Error('log unavailable'); logs.set(file, text); },
    appendFileSync(file, text) { logs.set(file, (logs.get(file) || '') + text); },
  };
  const env = { PLAYWRIGHT_PATH: '/isolated/playwright', ...Object.fromEntries(ratchets.map(k => [k, '1'])), ...options.env };
  const sandbox = {
    __dirname, console: { log: (...a) => output.push(a.join(' ')), error: (...a) => output.push(a.join(' ')) },
    process: { argv: ['node', 'prime/brany.js', ...args], env, exit(c) { code = c; throw stopped; } },
    require(name) {
      if (name === 'fs') return fakeFs;
      if (name === 'child_process') return { spawnSync(command, argv, opts) {
        calls.push({ command, argv: Array.from(argv), opts });
        return options.child ? options.child(calls.length) : { status: 0, stdout: 'ok\n', stderr: '' };
      } };
      if (name === 'path' || name === 'os') return require(name);
      throw new Error('Unexpected import: ' + name);
    },
  };
  sandbox.require.resolve = (name) => { assert.equal(name, 'playwright'); return '/installed/project/playwright'; };
  try { vm.runInNewContext(source, sandbox, { timeout: 3000 }); }
  catch (error) { if (error !== stopped) throw error; }
  return { code, calls, logs, output: output.join('\n'), env };
}

test('full manifest covers maintained gates and existing gate files', () => {
  const result = run();
  assert.equal(result.code, 0);
  const commands = result.calls.map(c => c.argv.join(' '));
  for (const command of [
    "preview/session-nasucho.js",
    "--test preview/storage-privacy-test.cjs",
    "--test preview/accessibility-nasucho.cjs",
    "preview/kompozice-motion-test.cjs",
    "preview/gh-session-nasucho.js",
    "preview/fixture-regression-test.cjs",
    "preview/pipeline-design-test.cjs --built",
    "preview/pipeline-design-test.cjs --built --navigation",
    "preview/pipeline-design-test.cjs --built --navigation --responsive",
    "preview/shoda-pipeline-test.cjs",
    "preview/gsc-scope-nasucho.js",
    "preview/gsc-ui-nasucho.js",
    "preview/lautomation-nasucho.js",
    "preview/lautomation-browser-test.cjs",
    "--test seo/public-bootstrap-nasucho.js",
    "seo/public-nasucho.js",
    "seo/public-feed-nasucho.js",
    "seo/public-view-nasucho.js",
    "seo/public-artifact-nasucho.js",
    "preview/public-seo-browser-test.cjs",
    "seo/public-zapis-nasucho.js",
    "preview/sw-nasucho.js",
    "preview/vercel-config-test.cjs",
    "hunter/systemd/install-node-nasucho.js",
    "pomocnik/nasucho.js",
    "zpravy/opener-nasucho.js",
    "test --config supabase/functions/lovec-hunt/deno.json supabase/functions/lovec-hunt/nasucho_test.ts",
    'prime/brany-test.js', 'preview/build.py', 'preview/projdi.js', 'preview/check.js', 'preview/elevace.js',
    'preview/prazdno.cjs',
    'preview/shoda.js --prisne', 'preview/shoda.js --prisne --skeu',
    'preview/skeu-test.js', 'preview/grafy-test.js', 'preview/soucastky-test.js',
    'preview/search-clear-test.cjs', 'preview/apple-inputs-regression-test.cjs',
    'preview/apple-hit-role-test.cjs',
    'preview/vzhled-test.js', 'preview/shoda-test.js', 'preview/kompozice-test.js',
    'preview/control-states-test.js', 'preview/console-design-test.js', 'preview/ux-states-test.js --built',
    'hunter/mozek-nasucho.js', 'hunter/nasucho.js', 'hunter/outreach-nasucho.js',
    'hunter/systemd/install-nasucho.js', 'tym/nasucho.js', 'seo/nasucho.js',
    'ios/Papayai/nasucho.py', 'ios/Papayai/store.py', 'preview/stul.js',
    'preview/mezery.js', 'preview/kompozice.js', 'preview/pretek.js',
  ]) assert.ok(commands.includes(command), 'Missing gate: ' + command);
  assert.ok(result.calls.some(c => c.argv[0] === 'preview/fikce.py'));
  assert.ok(!commands.some(c => c.startsWith('lovec/')));
  assert.equal(new Set(commands).size, commands.length);
  // Soubor, ktery brana cte, se nesmije vypadnout jen tim, ze ma jine
  // prepinace. Kde ma brana vyslovne udane skript, pouzije se on; jinak
  // se hleda podle pozice, coz plati pro `node soubor` a `node --test`.
  // Soubor, ktery brana cte, se nesmije vypadnout jen tim, ze ma jine
  // prepinace: hleda se ten argument, ktery v repu existuje, a ma
  // znamenko skriptu. Tvrdi to vlastnost ("kazda brana ukazuje na
  // existujici soubor"), ne tvar manifestu.
  for (const c of result.calls) {
    // Kazdy argument, ktery vypada jako cesta k souboru, musi existovat.
    // Tvrdi to vlastnost ("brana nema co cist, coz neni v repu"), ne
    // tvar manifestu: dvojici pro ui02-ack bere skript z pole skript,
    // deno ho z posledniho argumentu a fikce jich ma desitky.
    const soubory = c.argv.filter(a => /^[\w][\w/.-]*\.(js|cjs|mjs|py|ts|json)$/.test(a));
    assert.ok(soubory.length, c.command + ' ' + c.argv.join(' '));
    for (const f of soubory) assert.ok(fs.existsSync(path.join(root, f)), f);
  }
});
test('missing selected child fails preflight before any build', () => {
  const r = run(['build', 'check'], { missing: 'preview/check.js' });
  assert.notEqual(r.code, 0);
  assert.equal(r.calls.length, 0);
  assert.match(r.output, /preview\/check.js/);
});
test('missing unselected child does not prevent a scoped run', () => {
  const r = run(['check'], { missing: 'preview/build.py' });
  assert.equal(r.code, 0); assert.equal(r.calls.length, 1);
  assert.match(r.output, /[Dd]ílčí|[Ss]ubset/);
});
test('unknown gate fails with 64 without running children', () => {
  // Klic musi opravdu chybet v manifestu; drive existujici brany by test necekal 64.
  const r = run(['brana-co-neni-v-manifestu']);
  assert.equal(r.code, 64); assert.equal(r.calls.length, 0);
  assert.match(r.output, /brana-co-neni-v-manifestu/);
});
test('subset follows manifest order and deduplicates requests', () => {
  const r = run(['check', 'build', 'check']);
  assert.deepEqual(r.calls.map(c => c.argv[0]), ['preview/build.py', 'preview/check.js']);
});
test('failed child preserves exact exit and stops subsequent gates', () => {
  const r = run(['build', 'check'], { child: () => ({ status: 7, stdout: 'failure', stderr: 'detail' }) });
  assert.equal(r.code, 7); assert.equal(r.calls.length, 1); assert.match(r.output, /nespuštěno/);
});
for (const [name, child] of [
  ['spawn error', { error: new Error('spawn ENOENT'), status: null }],
  ['signal', { status: null, signal: 'SIGTERM' }],
]) test(name + ' is a failure', () => {
  const r = run(['build', 'check'], { child: () => child });
  assert.notEqual(r.code, 0); assert.equal(r.calls.length, 1);
  if (child.signal) assert.ok([...r.logs.values()].some(l => l.includes(child.signal)), 'Signal must be diagnosable');
});
test('ratchet variables are removed only from child environment', () => {
  const r = run(['check']);
  for (const key of ratchets) { assert.equal(r.calls[0].opts.env[key], undefined); assert.equal(r.env[key], '1'); }
  assert.equal(r.calls[0].opts.env.PLAYWRIGHT_PATH, '/isolated/playwright');
  assert.equal(r.calls[0].opts.shell, false); assert.equal(r.calls[0].opts.cwd, root);
});
test('complete stdout and stderr are saved per gate without truncation', () => {
  const stdout = 'x'.repeat(100000) + '\nlast line\n', stderr = 'diagnostic\n';
  const r = run(['build', 'check'], { child: () => ({ status: 0, stdout, stderr }) });
  assert.equal(r.code, 0); assert.equal(r.logs.size, 2);
  for (const log of r.logs.values()) { assert.ok(log.startsWith(stdout)); assert.ok(log.endsWith(stderr)); }
});
test('log failure cannot report success', () => {
  assert.throws(() => run(['check'], { logFailure: true }), /log unavailable/);
});

test('list is explicit inventory only and never executes a gate', () => {
  const r = run(['--list']); assert.equal(r.code, 0); assert.equal(r.calls.length, 0);
  assert.match(r.output, /INVENTORY/); assert.match(r.output, /retired-edge/);
});
test('preflight checks selected scripts but never builds or executes gates', () => {
  const r = run(['--preflight', 'build', 'retired-edge']);
  assert.equal(r.code, 0); assert.equal(r.calls.length, 0); assert.match(r.output, /PREFLIGHT/); assert.match(r.output, /SUBSET/);
  const bad = run(['--preflight','retired-edge'], {missing:'supabase/functions/lovec-hunt/nasucho_test.ts'});
  assert.notEqual(bad.code,0); assert.equal(bad.calls.length,0);
});
test('retired Edge gets native Deno test without elevated permissions', () => {
  const r=run(['retired-edge']); assert.equal(r.code,0);
  assert.equal(r.calls[0].command,'deno');
  // Config musi ukazovat na soubor, ktery existuje, jinak by brana
  // spadla az po startu, a nesmi v sobe mit zadne --allow.
  assert.deepEqual(r.calls[0].argv,['test','--config','supabase/functions/lovec-hunt/deno.json','supabase/functions/lovec-hunt/nasucho_test.ts']);
  assert.equal(r.calls[0].argv.some(a=>/^--allow/.test(a)),false);
  assert.match(r.calls[0].argv[2],/deno\.json$/);
});

test('installed project Playwright fills only an absent explicit path', () => {
  const r=run(['check'],{env:{PLAYWRIGHT_PATH:undefined}});
  assert.equal(r.code,0);assert.equal(r.calls[0].opts.env.PLAYWRIGHT_PATH,'/installed/project/playwright');
});
test('list and preflight cannot be combined into an ambiguous success',()=>{
  const r=run(['--list','--preflight']);assert.equal(r.code,64);assert.equal(r.calls.length,0);
});
test('new build-dependent Pipeline gates never silently inject source',()=>{
  const r=run(['pipeline','pipeline-navigation','pipeline-responsive']);assert.equal(r.code,0);
  for(const call of r.calls) assert.ok(call.argv.includes('--built'));
  assert.match(r.output,/SUBSET/);
});

test('Node --test preflight checks its actual script, never the flag',()=>{
  const bad=run(['--preflight','seo-public-bootstrap'],{missing:'seo/public-bootstrap-nasucho.js'});
  assert.notEqual(bad.code,0);assert.equal(bad.calls.length,0);
  assert.match(bad.output,/seo.public-bootstrap-nasucho.js/);
  const ok=run(['seo-public-bootstrap']);assert.equal(ok.code,0);
  assert.deepEqual(ok.calls[0].argv,['--test','seo/public-bootstrap-nasucho.js']);
});

for (const [key, file] of [
  ['storage-privacy', 'preview/storage-privacy-test.cjs'],
  ['accessibility', 'preview/accessibility-nasucho.cjs'],
]) test(key + ' preflight checks its script and dispatches native Node --test', () => {
  const missing = run(['--preflight', key], { missing: file });
  assert.equal(missing.code, 1); assert.equal(missing.calls.length, 0);
  assert.ok(missing.output.includes(file));
  const preflight = run(['--preflight', key]);
  assert.equal(preflight.code, 0); assert.equal(preflight.calls.length, 0);
  const selected = run([key]);
  assert.equal(selected.code, 0); assert.equal(selected.calls.length, 1);
  assert.equal(selected.calls[0].command, 'node');
  assert.deepEqual(selected.calls[0].argv, ['--test', file]);
});
