/* Installer regression without root or host writes. PATH contains only stubs. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

if (process.argv[2] === '--promotion') { promotion(); process.exit(0); }
const installer = process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, 'install.sh');
const units = ['papayai-hunter.service', 'papayai-outreach.service', 'papayai-hunter.timer', 'papayai-outreach.timer'];
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'papayai-install-'));
const log = path.join(temp, 'calls.jsonl');
const stub = String.raw`#!${process.execPath}
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const command = path.basename(process.argv[1]);
const args = process.argv.slice(2);
fs.appendFileSync(process.env.TEST_LOG, JSON.stringify([command, ...args]) + '\n');
if (command === 'id') { console.log(process.env.TEST_UID); }
else if (command === 'dirname') { console.log(path.dirname(args.at(-1))); }
else if (command === 'install' || command === 'python3') { /* Never invoke host writes. */ }
else if (command === 'systemctl') {
  const config = JSON.parse(process.env.TEST_STATES)[args.at(-1)] || 'inactive';
  const state = typeof config === 'string' ? config : config.active || 'inactive';
  if (args[0] === 'daemon-reload') process.exit(0);
  if (state === 'error') process.exit(1);
  if (args[0] === 'is-active') process.exit(['active', 'reloading', 'refreshing'].includes(state) ? 0 : 3);
  if (args[0] !== 'show' || !args.includes('--value')) process.exit(99);
  const property = args.find(a => a.startsWith('--property='))?.slice(11);
  if (property !== 'ActiveState') {
    const defaults = { LoadState: state === 'absent' ? 'not-found' : 'loaded', UnitFileState: args.at(-1).endsWith('.timer') ? 'disabled' : 'static', MainPID: args.at(-1).endsWith('.timer') ? '' : '0', ControlPID: args.at(-1).endsWith('.timer') ? '' : '0', ControlGroup: '' };
    if (!(property in defaults)) process.exit(99);
    console.log(typeof config === 'object' && property in config ? config[property] : defaults[property]);
    process.exit(0);
  }
  // systemctl show reports ActiveState=inactive even for LoadState=not-found.
  console.log(state === 'absent' ? 'inactive' : state === 'empty' ? '' : state);
} else process.exit(99);
`;
let failed = 0;
let passed = 0;
function check(name, states, allowed, uid = '0', argv = []) {
  fs.writeFileSync(log, '');
  const result = spawnSync('/bin/sh', [installer, ...argv], {
    encoding: 'utf8', timeout: 10000,
    env: { PATH: temp, TEST_LOG: log, TEST_STATES: JSON.stringify(states), TEST_UID: uid },
  });
  const calls = fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
  const writes = calls.filter((c) => c[0] === 'install' || c[0] === 'python3');
  try {
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    if (uid === '0' && !argv.length) assert.ok(calls.some((c) => c[0] === 'systemctl'), 'Reached systemd preflight');
    if (allowed === 'preflight') {
      assert.equal(result.status, 0); assert.equal(writes.length, 0);
    } else if (allowed) {
      assert.equal(result.status, 0, result.stderr);
      assert.ok(writes.length > 0, 'A stopped installation must reach the staged copies');
      assert.ok(['systemctl', 'python3'].includes(calls.at(-1)[0]));
      if (calls.at(-1)[0] === 'python3') assert.equal(calls.at(-1)[1], '-I');
    } else {
      assert.notEqual(result.status, 0, 'An unsafe or unknown state must reject installation');
      assert.equal(writes.length, 0, 'Rejection must happen before any install write');
      assert.ok(!calls.some((c) => c[0] === 'systemctl' && c[1] === 'daemon-reload'));
    }
    assert.ok(!calls.some((c) => c[0] === 'systemctl' && ['start', 'stop', 'enable', 'disable', 'restart'].includes(c[1])));
    console.log('PASS ' + name);
    passed++;
  } catch (e) {
    console.error('FAIL ' + name + ': ' + e.message);
    failed++;
  }
}
try {
  for (const command of ['id', 'dirname', 'install', 'systemctl', 'python3']) {
    fs.writeFileSync(path.join(temp, command), stub, { mode: 0o700 });
  }
  check('first installation with all units absent', Object.fromEntries(units.map((u) => [u, 'absent'])), true);
  check('stopped installation', {}, true);
  check('failed units with no process', Object.fromEntries(units.map((u) => [u, 'failed'])), true);
  for (const unit of units) {
    for (const property of ['MainPID', 'ControlPID']) check(unit + ' live ' + property, { [unit]: { [property]: '42' } }, false);
    check(unit + ' nonempty cgroup', { [unit]: { ControlGroup: '/system.slice/leftover.service' } }, false);
    check(unit + ' unknown load state', { [unit]: { LoadState: 'error' } }, false);
  }
  for (const unit of units.filter(u => u.endsWith('.timer'))) {
    for (const state of ['enabled', 'enabled-runtime', 'static', '', 'unknown']) check(unit + ' timer ' + state, { [unit]: { UnitFileState: state } }, false);
  }
  check('preflight-only makes no writes', {}, 'preflight', '0', ['--preflight-only']);
  check('credential replacement rejected', {}, false, '0', ['/untrusted/config']);
  for (const unit of units.filter(u => u.endsWith('.service'))) check(unit + ' enabled', { [unit]: { UnitFileState: 'enabled' } }, false);
  check('non-root rejected before writes', {}, false, '1000');
  for (const unit of units) {
    for (const state of ['active', 'activating', 'deactivating', 'reloading', 'unknown', 'empty', 'error']) {
      check(unit + ' ' + state, { [unit]: state }, false);
    }
  }
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
console.log('Installer nasucho: ' + passed + ' passed, ' + failed + ' failed.');
if (failed) process.exitCode = 1;


function promotion() {
  const script = fs.readFileSync(path.join(__dirname, 'install.sh'), 'utf8');
  for (const name of ['papayai-hunter.service', 'papayai-outreach.service']) {
    const unit = fs.readFileSync(path.join(__dirname, name), 'utf8');
    assert.ok(unit.includes('/opt/papayai-runtime/node-current/bin/node --dns-result-order=ipv4first /opt/papayai-runtime/current/hunter/'), 'Explicit isolated interpreter and current release');
    assert.ok(unit.includes('WorkingDirectory=/opt/papayai-runtime/current'));
  }
  assert.ok(script.includes('# PYTHON_PROMOTION\n'), 'Installer must stage and atomically promote instead of copying live files');
  const payload = script.split('# PYTHON_PROMOTION\n')[1].split('\nPY\n')[0];
  const python = String.raw`
import os, pathlib, tempfile, subprocess, sys
ns = {'__name__': 'test_payload'}
exec(sys.argv[1], ns)
source = pathlib.Path(sys.argv[2])
for scenario in ['success', 'reload_failure', 'unit_write_failure', 'unsafe_current', 'unsafe_env', 'unsafe_node', 'owner_base', 'owner_config', 'owner_env', 'owner_binary', 'reuse_symlink', 'reuse_writable', 'reuse_owner', 'rollback_failure', 'wrong_node_pin', 'wrong_node_bytes', 'restrictive_umask']:
    if sys.argv[3] and scenario != sys.argv[3]: continue
    exec(sys.argv[1], ns)
    with tempfile.TemporaryDirectory(prefix='papayai-promotion-') as d:
        root = pathlib.Path(d)
        base, config, units = root/'runtime', root/'config', root/'units'
        for p in (base, config, units): p.mkdir(mode=0o700 if p == config else 0o755)
        (base/'releases').mkdir()
        previous = base/'releases'/'previous'
        previous.mkdir()
        (previous/'sentinel').write_text('old runtime')
        (base/'current').symlink_to('releases/previous')
        (base/'nodes').mkdir()
        node_target = ns.get('NODE_TARGET', 'nodes/verified')
        (base/node_target).mkdir()
        (base/'node-current').symlink_to(node_target)
        (base/'node-current'/'bin').mkdir()
        (base/'node-current'/'bin'/'node').write_text('not executed in test')
        os.chmod(base/'node-current'/'bin'/'node', 0o755)
        if 'NODE_SHA256' in ns:
            assert ns['NODE_SHA256'] == '0f8949d1028f6d61506b2d5bc57e7e6fe893d7b1997509b7847294fc9c616584'
            assert ns['NODE_TARGET'] == 'nodes/v24.21.0-6ad1325edbdb5649'
            ns['NODE_SHA256'] = __import__('hashlib').sha256(b'not executed in test').hexdigest()
        if scenario == 'wrong_node_pin':
            os.rename(base/node_target, base/'nodes'/'different-version')
            (base/'node-current').unlink(); (base/'node-current').symlink_to('nodes/different-version')
        if scenario == 'wrong_node_bytes': (base/'node-current'/'bin'/'node').write_text('not the verified binary')

        for name in ['nvidia.env','database.env','hunter.env','outreach.env']:
            (config/name).write_bytes(b'PAPAYAI_RUNTIME_AUTHORIZED=0\nSECRET=kept-byte-for-byte\n')
            os.chmod(config/name, 0o600)
        for name in ns['UNITS']:
            (units/name).write_text('previous '+name)
        saved = {p.name:p.read_bytes() for p in config.iterdir()}
        saved_units = {p.name:p.read_bytes() for p in units.iterdir()}
        original_stat, original_lstat = pathlib.Path.stat, pathlib.Path.lstat
        owner_paths = {'owner_base':base, 'owner_config':config, 'owner_env':config/'nvidia.env', 'owner_binary':base/'node-current'/'bin'/'node'}
        def wrong_uid(method):
            def read(path, *args, **kwargs):
                result = method(path, *args, **kwargs)
                if path == owner_paths.get(scenario):
                    values = list(result); values[4] += 1; return os.stat_result(values)
                return result
            return read
        pathlib.Path.stat, pathlib.Path.lstat = wrong_uid(original_stat), wrong_uid(original_lstat)
        calls = []
        def run(args, **kwargs):
            calls.append(args)
            assert args == ['systemctl','daemon-reload'], args
            if scenario in ('reload_failure', 'rollback_failure'): raise subprocess.CalledProcessError(1,args)
            return subprocess.CompletedProcess(args,0)
        ns['subprocess'].run = run
        original_replace = ns['replace_file']
        broken = [False]
        def fail_once(path, *args):
            if scenario == 'rollback_failure' and path == units/ns['UNITS'][0] and args[0] == saved_units[path.name]:
                raise OSError('simulated rollback write failure')
            if scenario == 'unit_write_failure' and path == units/ns['UNITS'][1] and not broken[0]:
                broken[0] = True
                raise OSError('simulated unit write failure')
            return original_replace(path, *args)
        ns['replace_file'] = fail_once
        if scenario == 'unsafe_node':
            (base/'node-current').unlink()
            (base/'node-current').symlink_to(base/node_target)

        if scenario == 'unsafe_current':
            (base/'current').unlink(); (base/'current').symlink_to(root/'outside')
        if scenario == 'unsafe_env':
            (config/'nvidia.env').unlink(); (config/'nvidia.env').symlink_to(root/'outside')
        if scenario.startswith('reuse_'):
            ns['install_release'](source,base,config,units)
            old_current = os.readlink(base/'current')
            release = base/old_current
            if scenario == 'reuse_symlink':
                os.rename(release/'hunter', root/'other-hunter')
                (release/'hunter').symlink_to(root/'other-hunter')
            elif scenario == 'reuse_writable': os.chmod(release/'hunter'/'beh.js', 0o666)
            else: owner_paths[scenario] = release/'hunter'/'beh.js'
            saved_units = {p.name:p.read_bytes() for p in units.iterdir()}
        error = None
        old_umask = os.umask(0o077) if scenario == 'restrictive_umask' else None
        try:
            ns['install_release'](source,base,config,units)
            assert scenario in ('success', 'restrictive_umask'), scenario+' accepted'
        except (OSError, ValueError, RuntimeError, subprocess.CalledProcessError) as exc:
            error = exc
            assert scenario not in ('success','restrictive_umask'), 'good install rejected'
        if old_umask is not None: os.umask(old_umask)
        if scenario in ('success', 'restrictive_umask'):
            assert (base/'current'/'hunter'/'beh.js').read_bytes() == (source/'hunter'/'beh.js').read_bytes()
            assert (base/'current'/'zpravy'/'opener.js').is_file()
            for directory in [base/'current'/'hunter',base/'current'/'hunter'/'zdroje',base/'current'/'zpravy',base/'current'/'systemd']:
                assert directory.stat().st_mode & 0o777 == 0o755, 'DynamicUser cannot traverse release'
            current = os.readlink(base/'current')
            ns['install_release'](source,base,config,units)
            assert os.readlink(base/'current') == current, 'non-idempotent release'
            assert calls and all(c == ['systemctl','daemon-reload'] for c in calls)
        elif scenario.startswith('reuse_'): assert os.readlink(base/'current') == old_current
        elif scenario != 'unsafe_current':
            assert os.readlink(base/'current') == 'releases/previous', 'pointer not rolled back'
        if scenario != 'unsafe_env':
            assert {p.name:p.read_bytes() for p in config.iterdir()} == saved, 'credential bytes changed'
        if scenario == 'rollback_failure':
            for name in ns['UNITS'][1:]: assert (units/name).read_bytes() == saved_units[name], 'remaining units not restored'
            assert error is not None and 'rollback' in str(error).lower(), 'maintenance failure must explain rollback'
        elif scenario not in ('success','restrictive_umask'):
            assert {p.name:p.read_bytes() for p in units.iterdir()} == saved_units, 'units not rolled back'
        pathlib.Path.stat, pathlib.Path.lstat = original_stat, original_lstat
        assert (previous/'sentinel').read_text() == 'old runtime'
        ns['replace_file'] = original_replace
        if scenario == 'unit_write_failure': assert calls == [], 'reload before transaction completed'
        print('PASS promotion '+scenario)
`;
  const result = spawnSync('python3', ['-c', python, payload, path.resolve(__dirname, '../..'), process.argv[3] || ''], { encoding: 'utf8', timeout: 10000 });
  process.stdout.write(result.stdout || ''); process.stderr.write(result.stderr || '');
  assert.ifError(result.error); assert.equal(result.status, 0, 'Atomic promotion tests failed');
}
if (!process.argv[2]) promotion();
