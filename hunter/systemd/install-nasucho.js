/* Installer regression without root or host writes. PATH contains only stubs. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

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
else if (command === 'install') { /* Never invoke the host installer. */ }
else if (command === 'systemctl') {
  const state = JSON.parse(process.env.TEST_STATES)[args.at(-1)] || 'inactive';
  if (args[0] === 'daemon-reload') process.exit(0);
  if (state === 'error') process.exit(1);
  if (args[0] === 'is-active') process.exit(['active', 'reloading', 'refreshing'].includes(state) ? 0 : 3);
  if (args[0] !== 'show' || !args.includes('--property=ActiveState') || !args.includes('--value')) process.exit(99);
  // systemctl show reports ActiveState=inactive even for LoadState=not-found.
  console.log(state === 'absent' ? 'inactive' : state === 'empty' ? '' : state);
} else process.exit(99);
`;
let failed = 0;
let passed = 0;
function check(name, states, allowed, uid = '0') {
  fs.writeFileSync(log, '');
  const result = spawnSync('/bin/sh', [path.join(__dirname, 'install.sh')], {
    encoding: 'utf8', timeout: 10000,
    env: { PATH: temp, TEST_LOG: log, TEST_STATES: JSON.stringify(states), TEST_UID: uid },
  });
  const calls = fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
  const writes = calls.filter((c) => c[0] === 'install');
  try {
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    if (uid === '0') assert.ok(calls.some((c) => c[0] === 'systemctl'), 'Reached systemd preflight');
    if (allowed) {
      assert.equal(result.status, 0, result.stderr);
      assert.ok(writes.length > 0, 'A stopped installation must reach the staged copies');
      assert.equal(calls.at(-1).join(' '), 'systemctl daemon-reload');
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
  for (const command of ['id', 'dirname', 'install', 'systemctl']) {
    fs.writeFileSync(path.join(temp, command), stub, { mode: 0o700 });
  }
  check('first installation with all units absent', Object.fromEntries(units.map((u) => [u, 'absent'])), true);
  check('stopped installation', {}, true);
  check('failed units with no process', Object.fromEntries(units.map((u) => [u, 'failed'])), true);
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
