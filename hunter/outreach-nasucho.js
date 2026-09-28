/* Regrese: zápisy mění stránkovanou množinu; offset by vynechal leady.
   Pouze strukturální pole, žádné kontakty a žádná síť. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const docasne = fs.mkdtempSync(path.join(os.tmpdir(), 'papayai-outreach-'));
process.env.HUNTER_DATA_DIR = docasne;
const { pruchod, povolen } = require('./outreach');
const { navrhProLead } = require('./pisar');
const mozek = require('./mozek');
async function main() {
  const firma = { id: 'firma', name: 'Firma', zmeneno: '2026-09-21T00:00:00Z', data: {} };
  const lead = { id: 'lead', stage: 'NEW', opener: '', opener_status: 'draft', zmeneno: firma.zmeneno, data: {} };
  for (const stav of ['approved', 'sent']) assert.equal(povolen({ ...lead, opener_status: stav }, firma), false);
  assert.equal(povolen({ ...lead, opener: 'Rozepsaný text' }, firma), false);
  assert.equal(povolen({ ...lead, stage: 'CLOSED' }, firma), false);
  assert.equal(povolen({ ...lead, data: { opt_out: true } }, firma), false);
  assert.equal(povolen({ ...lead, data: { consent: false } }, firma), false);
  assert.equal(povolen(lead, { ...firma, excluded: true }), false);
  assert.equal(povolen(lead, { ...firma, data: { outreach: { do_not_contact: true } } }), false);
  assert.equal(povolen(lead, { ...firma, data: { consent: false } }), false);
  const radky = Array.from({ length: 205 }, (_, i) => ({ ...lead, id: String(i).padStart(4, '0'), firma, data: { contacts: {} } }));
  let dotazu = 0;
  const db = { async dotaz(cesta, volby) {
    if (cesta.startsWith('li_leads?')) {
      dotazu++;
      const q = new URLSearchParams(cesta.split('?')[1]);
      const po = q.has('id') ? JSON.parse(q.get('id').slice(3)) : '';
      // Menší serverový limit než vyžádaný. Konec je až prázdná stránka.
      return radky.filter((r) => r.id > po && !r.opener).slice(0, 17);
    }
    assert.equal(cesta, 'rpc/hunter_save_draft');
    const r = radky.find((r) => r.id === volby.body.p_id);
    if (r.id === '0001') { r.opener = 'Ruční návrh'; return false; }
    r.opener = volby.body.p_opener;
    return true;
  } };
  const vysledek = await pruchod(db, async () => ({
    opener: 'Návrh', opora: 'firma', provider: 'nvidia', model: mozek.MODEL,
  }));
  assert.equal(vysledek.navrzeno, 204);
  assert.equal(vysledek.soubeh, 1);
  assert.equal(radky[1].opener, 'Ruční návrh');
  assert.ok(radky.every((r) => r.opener));
  assert.ok(dotazu > 2);
  const podruhe = await pruchod(db, async () => { throw new Error('Existující návrh se nesmí znovu generovat'); });
  assert.equal(podruhe.navrzeno, 0);
  const ulozene = [];
  const malyDb = { async dotaz(cesta, volby) {
    if (cesta.startsWith('li_leads?')) return ulozene.length ? [] : [{ ...lead, id: 'skutecna-provenience', firma }];
    ulozene.push(volby.body.p_outreach);
    return true;
  } };
  const stare = ['NVIDIA_API_KEY', 'HUNTER_MOZEK_KANDIDATI', 'HUNTER_FALLBACK_API_KEY'].map((k) => process.env[k]);
  process.env.NVIDIA_API_KEY = 'test-only';
  process.env.HUNTER_MOZEK_KANDIDATI = JSON.stringify([
    { provider: 'zaloha', model: 'alternativa', url: 'https://api.provider.test/v1/chat/completions' },
  ]);
  process.env.HUNTER_FALLBACK_API_KEY = 'test-only';
  const opener = 'Firma řeší web. Mělo by to pro Vás využití?';
  try {
    const model = (p) => mozek.volej({ ...p, stahni: async (url, options) => {
      const id = JSON.parse(options.body).model;
      if (id === mozek.MODEL) return new Response('', { status: 410 });
      return Response.json({ model: id, choices: [{ finish_reason: 'stop',
        message: { content: JSON.stringify({ opener, opora: 'firma' }) } }] });
    } });
    await pruchod(malyDb, (l, f) => navrhProLead(l, f, model));
    assert.equal(ulozene.length, 1);
    assert.equal(ulozene[0].provider, 'zaloha');
    assert.equal(ulozene[0].model, 'alternativa');

    const zadnyZapis = { async dotaz(cesta) {
      if (cesta.startsWith('li_leads?')) return [{ ...lead, id: 'vypadek', firma }];
      throw new Error('Po selhání modelů nesmí vzniknout záznam poskytovatele');
    } };
    await assert.rejects(pruchod(zadnyZapis, (l, f) => navrhProLead(l, f,
      (p) => mozek.volej({ ...p, stahni: async () => new Response('', { status: 410 }) }))), /žádný model neodpověděl/);
  } finally {
    ['NVIDIA_API_KEY', 'HUNTER_MOZEK_KANDIDATI', 'HUNTER_FALLBACK_API_KEY'].forEach((k, i) => {
      if (stare[i] === undefined) delete process.env[k];
      else process.env[k] = stare[i];
    });
  }
  console.log('Outreach nasucho: stránkování, souběh, opakovaný průchod a zákazy prošly.');
}
main().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => fs.rmSync(docasne, { recursive: true, force: true }));
