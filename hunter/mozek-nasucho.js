/* The free NVIDIA endpoint remains the only route for every runtime step. */
'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const mozek = require('./mozek');
const EXPECTED = 'nvidia/nemotron-3.5-lightning-30b-a3b';
process.env.NVIDIA_API_KEY = 'test-only-not-a-credential';
process.env.HUNTER_MOZEK = 'nvidia';
const schema = { type: 'object', additionalProperties: false, required: ['ready'],
  properties: { ready: { type: 'boolean' } } };
const question = { model: mozek.MODEL, uziv: 'Return ready true.', schema, maxTokens: 128 };
const answer = () => new Response(JSON.stringify({ model: mozek.MODEL,
  choices: [{ finish_reason: 'stop', message: { content: '{"ready":true}' } }] }), { status: 200 });

test('Hunter, briefing and Outreach share the requested model', () => {
  assert.equal(mozek.MODEL, EXPECTED);
  assert.equal(require('./posud').MODEL_TRIDENI, EXPECTED);
  assert.equal(require('./posud').MODEL_POSUDEK, EXPECTED);
  assert.equal(require('./brief').MODEL, EXPECTED);
  assert.equal(require('./pisar').MODEL, EXPECTED);
});

for (const effort of [undefined, 'none', 'high', 'max']) {
  test('Nemotron thinking switch: ' + String(effort), async () => {
    const requests = [];
    const result = await mozek.volej({ ...question, usili: effort, stahni: async (url, options) => {
      requests.push({ url, body: JSON.parse(options.body) });
      return answer();
    } });
    assert.deepEqual(result, { ready: true });
    assert.equal(requests.length, 1);
    assert.equal(requests[0].url, 'https://integrate.api.nvidia.com/v1/chat/completions');
    assert.equal(requests[0].body.model, EXPECTED);
    assert.deepEqual(requests[0].body.chat_template_kwargs, { enable_thinking: ['high', 'max'].includes(effort) });
    assert.equal(Object.hasOwn(requests[0].body, 'reasoning_effort'), false);
    assert.equal(requests[0].body.max_tokens, 128);
    assert.equal(requests[0].body.stream, false);
  });
}

test('removed DeepSeek model is rejected before any request', async () => {
  let calls = 0;
  await assert.rejects(mozek.volej({ ...question, model: 'deepseek-ai/deepseek-v4-flash-0731',
    stahni: async () => { calls++; return answer(); } }), /nepovolený model/);
  assert.equal(calls, 0);
});

test('HTTP 410 stops without another model or provider', async () => {
  const urls = [];
  await assert.rejects(mozek.volej({ ...question, stahni: async (url) => {
    urls.push(url); return new Response('{}', { status: 410 });
  } }), /410/);
  assert.deepEqual(urls, ['https://integrate.api.nvidia.com/v1/chat/completions']);
});

test('a provider response for a different model is rejected', async () => {
  await assert.rejects(mozek.volej({ ...question, stahni: async () => new Response(JSON.stringify({
    model: 'paid-other-model', choices: [{ finish_reason: 'stop', message: { content: '{"ready":true}' } }],
  })) }), /jiný model/);
});
