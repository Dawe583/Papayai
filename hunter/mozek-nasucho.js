/* The free NVIDIA endpoint remains the only route for every runtime step. */
'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const mozek = require('./mozek');
const EXPECTED = 'nvidia/nemotron-3.5-lightning-30b-a3b';
const ZALOHA = mozek.ZALOHA;
process.env.NVIDIA_API_KEY = 'test-only-not-a-credential';
process.env.HUNTER_MOZEK = 'nvidia';
const schema = { type: 'object', additionalProperties: false, required: ['ready'],
  properties: { ready: { type: 'boolean' } } };
const question = { model: mozek.MODEL, uziv: 'Return ready true.', schema, maxTokens: 128 };
const answer = () => new Response(JSON.stringify({ model: mozek.MODEL,
  choices: [{ finish_reason: 'stop', message: { content: '{"ready":true}' } }] }), { status: 200 });

test('Hunter, briefing and Outreach share the requested model', () => {
  assert.equal(mozek.MODEL, EXPECTED);
  assert.doesNotMatch(mozek.MODEL, /1\.0-preview/);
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

/* Tahle kontrola dřív hlídala, že po HTTP 410 nejkde volání nikam jinam,
   protože záloha žádná nebyla. Od vlny 3 položky 3.4 je záloha jedna a
   je to právě tento případ, který má zachytit: primární model je ve
   verzi 1.0-preview, může skončit, a bez druhého pokusu by Lov skončil
   s chybou, i když by NVIDIA klíč i trial byl v pořádku. Proto se tady
   čekají DVA dotazy na stejný endpoint a druhý je ten záložní model.
   Kdyby záloha vypadla z kandidátů, propadla by tato kontrola. */
test('HTTP 410 přejde na záložní model ve stejném repu', async () => {
  const dotazy = [];
  await assert.rejects(mozek.volej({ ...question, stahni: async (url, options) => {
    dotazy.push(JSON.parse(options.body).model);
    return new Response('{}', { status: 410 });
  } }), /410/);
  assert.deepEqual(dotazy, [mozek.MODEL, ZALOHA],
    'po 410 se nezkousila zaloha, takze je retezec neduplikaty: ' + JSON.stringify(dotazy));
});

/* Záloha musí být jiný model než primární. Kdyby to byl tentýž, Lov by
   zopakoval stejný dotaz a dostal stejnou odpověď, takže by řetězec
   vypadal dlouhý a nefungoval by. */
test('záloha je jiný model, ne jen tentýž dotaz znovu', () => {
  assert.notEqual(mozek.kandidati()[1].model, mozek.MODEL);
  assert.notEqual(mozek.kandidati()[1].provider, mozek.kandidati()[0].provider);
  assert.doesNotMatch(mozek.kandidati()[1].model, /1\.0-preview/,
    'zaloha ve verzi 1.0-preview by nesla stejne riziko jako primarni model');
});

/* Záloha nesmí být na jiném trialu jiného poskytovatele jen proto, že byl
   přidán. Musí jet přes stejný endpoint a stejný klíč jako primární. */
test('záloha jde přes stejný endpoint a stejný klíč jako primární model', () => {
  const [primarni, zaloha] = mozek.kandidati();
  assert.equal(zaloha.url, primarni.url);
  assert.equal(zaloha.keyEnv, primarni.keyEnv);
  assert.equal(zaloha.url, mozek.API);
});

test('a provider response for a different model is rejected', async () => {
  await assert.rejects(mozek.volej({ ...question, stahni: async () => new Response(JSON.stringify({
    model: 'paid-other-model', choices: [{ finish_reason: 'stop', message: { content: '{"ready":true}' } }],
  })) }), /jiný model/);
});

test('konfigurovaný model nahrazuje výchozí bez preview pinu', async () => {
  const puvodni = process.env.HUNTER_NVIDIA_MODEL;
  process.env.HUNTER_NVIDIA_MODEL = 'nvidia/aktualni-model';
  try {
    const dotazy = [];
    delete require.cache[require.resolve('./mozek')];
    const nakonfigurovany = require('./mozek');
    const vysledek = await nakonfigurovany.volej({ ...question, model: nakonfigurovany.MODEL, stahni: async (url, options) => {
      dotazy.push(JSON.parse(options.body).model);
      return Response.json({ model: 'nvidia/aktualni-model',
        choices: [{ finish_reason: 'stop', message: { content: '{"ready":true}' } }] });
    } });
    assert.deepEqual(vysledek, { ready: true });
    assert.deepEqual(dotazy, ['nvidia/aktualni-model']);
    assert.equal(nakonfigurovany.MODEL, 'nvidia/aktualni-model');
  } finally {
    if (puvodni === undefined) delete process.env.HUNTER_NVIDIA_MODEL;
    else process.env.HUNTER_NVIDIA_MODEL = puvodni;
    delete require.cache[require.resolve('./mozek')];
  }
});

test('kandidáti se zkoušejí v pořadí', async () => {
  const puvodni = process.env.HUNTER_MOZEK_KANDIDATI;
  const puvodniKlic = process.env.HUNTER_FALLBACK_API_KEY;
  process.env.HUNTER_MOZEK_KANDIDATI = JSON.stringify([
    { provider: 'bez-klice', model: 'alternativa-a', url: 'https://api.provider.test/v1/chat/completions' },
    { provider: 'zaloha', model: 'alternativa-b', url: 'https://api.provider.test/v1/chat/completions' },
  ]);
  process.env.HUNTER_FALLBACK_API_KEY = 'test-only';
  try {
    const dotazy = [];
    const vysledek = await mozek.volej({ ...question, stahni: async (url, options) => {
      const model = JSON.parse(options.body).model;
      dotazy.push([url, model]);
      if (model === mozek.MODEL) return new Response('', { status: 410 });
      if (model === 'alternativa-a') return new Response('', { status: 410 });
      return Response.json({ model, choices: [{ finish_reason: 'stop', message: { content: '{"ready":true}' } }] });
    } });
    assert.deepEqual(vysledek, { ready: true });
    assert.deepEqual(dotazy.map((d) => d[1]), [mozek.MODEL, 'alternativa-a', 'alternativa-b']);
  } finally {
    if (puvodni === undefined) delete process.env.HUNTER_MOZEK_KANDIDATI;
    else process.env.HUNTER_MOZEK_KANDIDATI = puvodni;
    if (puvodniKlic === undefined) delete process.env.HUNTER_FALLBACK_API_KEY;
    else process.env.HUNTER_FALLBACK_API_KEY = puvodniKlic;
  }
});

test('náhrada může pracovat bez klíče primárního poskytovatele', async () => {
  const klic = process.env.NVIDIA_API_KEY;
  const kandidati = process.env.HUNTER_MOZEK_KANDIDATI;
  const zaloha = process.env.HUNTER_FALLBACK_API_KEY;
  delete process.env.NVIDIA_API_KEY;
  process.env.HUNTER_FALLBACK_API_KEY = 'test-only';
  process.env.HUNTER_MOZEK_KANDIDATI = JSON.stringify([
    { provider: 'zaloha', model: 'alternativa', url: 'https://api.provider.test/v1/chat/completions' },
  ]);
  try {
    assert.equal(mozek.maDostupnyKlic(), true);
    const dotazy = [];
    const vysledek = await mozek.volej({ ...question, sMetadaty: true, stahni: async (url, options) => {
      dotazy.push(JSON.parse(options.body).model);
      return Response.json({ model: 'alternativa',
        choices: [{ finish_reason: 'stop', message: { content: '{"ready":true}' } }] });
    } });
    assert.deepEqual(dotazy, ['alternativa']);
    assert.deepEqual(vysledek, { odpoved: { ready: true }, provider: 'zaloha', model: 'alternativa' });
  } finally {
    if (klic !== undefined) process.env.NVIDIA_API_KEY = klic;
    if (kandidati === undefined) delete process.env.HUNTER_MOZEK_KANDIDATI;
    else process.env.HUNTER_MOZEK_KANDIDATI = kandidati;
    if (zaloha === undefined) delete process.env.HUNTER_FALLBACK_API_KEY;
    else process.env.HUNTER_FALLBACK_API_KEY = zaloha;
  }
});

test('bez dostupného poskytovatele se přizná chyba a vynechaný klíč', async () => {
  const puvodni = process.env.HUNTER_MOZEK_KANDIDATI;
  const puvodniKlic = process.env.HUNTER_FALLBACK_API_KEY;
  process.env.HUNTER_MOZEK_KANDIDATI = JSON.stringify([
    { provider: 'zaloha', model: 'alternativa', url: 'https://api.provider.test/v1/chat/completions' },
  ]);
  delete process.env.HUNTER_FALLBACK_API_KEY;
  try {
    await assert.rejects(mozek.volej({ ...question, stahni: async () => new Response('', { status: 410 }) }),
      /nvidia.*zaloha.*chybí HUNTER_FALLBACK_API_KEY.*410/s);
  } finally {
    if (puvodni === undefined) delete process.env.HUNTER_MOZEK_KANDIDATI;
    else process.env.HUNTER_MOZEK_KANDIDATI = puvodni;
    if (puvodniKlic !== undefined) process.env.HUNTER_FALLBACK_API_KEY = puvodniKlic;
  }
});

test('bez klíče se nic nevolá a chyba se vypíše operátorovi', async () => {
  const klic = process.env.NVIDIA_API_KEY;
  const kandidati = process.env.HUNTER_MOZEK_KANDIDATI;
  const log = console.error;
  const zpravy = [];
  delete process.env.NVIDIA_API_KEY;
  delete process.env.HUNTER_MOZEK_KANDIDATI;
  console.error = (message) => zpravy.push(message);
  try {
    await assert.rejects(mozek.volej({ ...question, stahni: async () => {
      throw new Error('Síť se neměla volat');
    } }), /přeskočeno: nvidia \(chybí NVIDIA_API_KEY\).*poslední chyba: chybí klíč/s);
    assert.match(zpravy.join('\n'), /zkoušeno: nic.*chybí NVIDIA_API_KEY/s);
  } finally {
    console.error = log;
    if (klic === undefined) delete process.env.NVIDIA_API_KEY;
    else process.env.NVIDIA_API_KEY = klic;
    if (kandidati === undefined) delete process.env.HUNTER_MOZEK_KANDIDATI;
    else process.env.HUNTER_MOZEK_KANDIDATI = kandidati;
  }
});

test('produkční krok předá konfigurovaný model i klíč skutečnému child procesu', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hunter-model-env-'));
  const script = path.join(dir, 'posud.js');
  const result = path.join(dir, 'result.json');
  const names = ['HUNTER_NVIDIA_MODEL', 'HUNTER_MOZEK_KANDIDATI', 'HUNTER_FALLBACK_API_KEY',
    'HUNTER_ALTERNATIVA_API_KEY'];
  const old = names.map((name) => process.env[name]);
  fs.writeFileSync(script, `require('node:fs').writeFileSync(${JSON.stringify(result)}, JSON.stringify({
    model: process.env.HUNTER_NVIDIA_MODEL,
    candidates: process.env.HUNTER_MOZEK_KANDIDATI,
    key: process.env.HUNTER_FALLBACK_API_KEY,
    secondKey: process.env.HUNTER_ALTERNATIVA_API_KEY,
    unrelated: process.env.UNRELATED_SECRET
  }));`);
  process.env.HUNTER_NVIDIA_MODEL = 'nvidia/aktualni-model';
  process.env.HUNTER_MOZEK_KANDIDATI = JSON.stringify([
    { provider: 'zaloha', model: 'alternativa', url: 'https://api.provider.test/v1/chat/completions' },
    { provider: 'druha', model: 'alternativa-2', url: 'https://api.provider.test/v1/chat/completions',
      keyEnv: 'HUNTER_ALTERNATIVA_API_KEY' },
  ]);
  process.env.HUNTER_FALLBACK_API_KEY = 'test-only';
  process.env.HUNTER_ALTERNATIVA_API_KEY = 'second-test-only';
  process.env.UNRELATED_SECRET = 'not-for-child';
  try {
    await require('./beh').krok(path.relative(__dirname, script), [], ['NVIDIA_API_KEY']);
    assert.deepEqual(JSON.parse(fs.readFileSync(result, 'utf8')), {
      model: 'nvidia/aktualni-model',
      candidates: process.env.HUNTER_MOZEK_KANDIDATI,
      key: 'test-only',
      secondKey: 'second-test-only',
    });
    fs.writeFileSync(script, `console.error('cizí soukromý obsah se nesmí zalogovat');
      console.error('mozek: žádný model neodpověděl; zkoušeno: nvidia; přeskočeno: zaloha; poslední chyba: HTTP 410');
      process.exitCode = 1;`);
    const log = console.error;
    const zpravy = [];
    console.error = (message) => zpravy.push(message);
    try {
      await assert.rejects(require('./beh').krok(path.relative(__dirname, script), [], ['NVIDIA_API_KEY']),
        /krok .* selhal/);
    } finally { console.error = log; }
    assert.match(zpravy.join('\n'), /zkoušeno: nvidia; přeskočeno: zaloha; poslední chyba: HTTP 410/);
    assert.doesNotMatch(zpravy.join('\n'), /soukromý obsah/);
  } finally {
    names.forEach((name, i) => {
      if (old[i] === undefined) delete process.env[name];
      else process.env[name] = old[i];
    });
    delete process.env.UNRELATED_SECRET;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
