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
  const vysledek = await pruchod(db, async () => ({ opener: 'Návrh', opora: 'firma' }));
  assert.equal(vysledek.navrzeno, 204);
  assert.equal(vysledek.soubeh, 1);
  assert.equal(radky[1].opener, 'Ruční návrh');
  assert.ok(radky.every((r) => r.opener));
  assert.ok(dotazu > 2);
  const podruhe = await pruchod(db, async () => { throw new Error('Existující návrh se nesmí znovu generovat'); });
  assert.equal(podruhe.navrzeno, 0);
  console.log('Outreach nasucho: stránkování, souběh, opakovaný průchod a zákazy prošly.');
}
main().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => fs.rmSync(docasne, { recursive: true, force: true }));
