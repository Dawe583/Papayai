/* OPS09: legacy generator nesmi otevrit sit ani vytvorit nahradni draft. */
'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
function load() {
  const attempts = [];
  const sandbox = { Buffer, module: { exports: {} }, require(name) {
    assert.ok(['https', 'node:https'].includes(name), 'Unexpected runtime import: ' + name);
    return { request() { attempts.push('https'); throw new Error('NETWORK_FORBIDDEN'); } };
  } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'opener.js'), 'utf8'), sandbox);
  return { opener: sandbox.module.exports, attempts };
}
for (const [name, context, key] of [
  ['no credentials', { lead: {}, firma: {} }, ''],
  ['argument credential', { lead: {}, firma: {} }, 'fake-not-a-secret'],
  ['context credential', { lead: {}, firma: {}, openRouterKey: 'fake-context' }, ''],
  ['missing context', undefined, undefined],
]) test('generator disabled: ' + name, async () => {
  const { opener, attempts } = load();
  const result = await opener.generujOpener(context, key);
  assert.equal(result.disabled, true);
  assert.equal(result.code, 'LEGACY_OPENER_DISABLED');
  assert.equal(typeof result.chyba, 'string');
  assert.equal(result.opener, undefined);
  assert.equal(result.koncept, undefined);
  assert.equal(attempts.length, 0);
});
test('direct paid transport rejects without network', async () => {
  const { opener, attempts } = load();
  await assert.rejects(opener.volejOpenRouter('fake-key', 'fake-prompt'), { code: 'LEGACY_OPENER_DISABLED' });
  assert.equal(attempts.length, 0);
});
test('Hunter validator stays importable without secrets or runtime globals', () => {
  const { opener, attempts } = load();
  const question = 'Mělo by to pro Vás využití?';
  assert.equal(opener.overOtevreny('Dobrý den, u firmy pracujete na webu. ' + question), null);
  assert.notEqual(opener.overOtevreny(''), null);
  assert.notEqual(opener.overOtevreny('a'.repeat(501)), null);
  assert.notEqual(opener.overOtevreny('Bez otázky.'), null);
  assert.notEqual(opener.overOtevreny('sloty ' + question), null);
  for (const value of [0x2010, 0x2011, 0x2012, 0x2013, 0x2014, 0x2015, 0x2212]) {
    assert.notEqual(opener.overOtevreny(String.fromCodePoint(value) + question), null);
  }
  assert.equal(attempts.length, 0);
});

test('canonical Hunter still validates drafts with an injected offline model', async () => {
  const { navrhProLead } = require('../hunter/pisar');
  const company = { name: 'Test Firma', data: {} };
  const text = 'Test Firma řeší web. Mělo by to pro Vás využití?';
  const result = await navrhProLead({}, company, async () => ({
    odpoved: { opener: text, opora: 'firma' }, provider: 'offline', model: 'test',
  }));
  assert.deepEqual(result, { opener: text, opora: 'firma', provider: 'offline', model: 'test' });
  await assert.rejects(navrhProLead({}, company, async () => ({
    odpoved: { opener: 'Test Firma bez povinné otázky.', opora: 'firma' }, provider: 'offline', model: 'test',
  })), { neplatnyNavrh: true });
});
