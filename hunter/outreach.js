/* Outreach: všechny chybějící návrhy z kanonické DB, bez fronty a odesílání.
   Jeden průchod stránkuje podle id. Timer opakuje průchod, ne drahé generování
   existujících návrhů. Odmítnutý vstup se zkusí až po změně nebo za šest hodin. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { klient, filtr } = require('./databaze');
const { navrhProLead } = require('./pisar');
const { DATA } = require('./spolecne');

const ZAKAZY = ['opt_out', 'opted_out', 'do_not_contact', 'unsubscribed', 'excluded', 'blocked'];
function zakaz(uzel) {
  if (!uzel || typeof uzel !== 'object') return false;
  return ZAKAZY.some((k) => uzel[k] === true || uzel[k] === 1 || uzel[k] === 'true') ||
    !!uzel.opted_out_at || !!uzel.unsubscribed_at || uzel.consent === false;
}
function povolen(lead, firma) {
  return !!firma && !lead.smazano && !firma.smazano && !firma.excluded &&
    lead.opener_status === 'draft' && !String(lead.opener || '').trim() &&
    ['NEW', 'INVITED', 'ACCEPTED'].includes(lead.stage) && !lead.last_msg_at && !lead.replied_at &&
    ![lead, lead.data, lead.data?.outreach, firma, firma.data, firma.data?.outreach].some(zakaz);
}
function otisk(lead, firma) {
  return crypto.createHash('sha256').update(JSON.stringify([lead.id, lead.zmeneno, firma.zmeneno])).digest('hex');
}
async function pruchod(db, generuj = navrhProLead) {
  const soubor = path.join(DATA, 'outreach-odmitnute.json');
  const odm = fs.existsSync(soubor) ? JSON.parse(fs.readFileSync(soubor, 'utf8')) : {};
  const ted = Date.now();
  for (const k of Object.keys(odm)) if (odm[k] <= ted) delete odm[k];
  const vysledek = { precteno: 0, navrzeno: 0, preskoceno: 0, odmitnuto: 0, soubeh: 0 };
  function ulozOdmitnute() {
    fs.mkdirSync(DATA, { recursive: true, mode: 0o700 });
    fs.writeFileSync(soubor + '.tmp', JSON.stringify(odm) + '\n', { mode: 0o600 });
    fs.renameSync(soubor + '.tmp', soubor);
  }
  let po = null;
  while (true) {
    const parametry = new URLSearchParams({ select: '*,firma:li_companies(*)', smazano: 'eq.false',
      opener: 'eq.', opener_status: 'eq.draft', stage: 'in.(NEW,INVITED,ACCEPTED)',
      last_msg_at: 'is.null', replied_at: 'is.null', order: 'id.asc', limit: '100' });
    if (po !== null) parametry.set('id', filtr('gt', po));
    const radky = await db.dotaz('li_leads?' + parametry);
    if (!Array.isArray(radky)) throw new Error('outreach: databáze nevrátila stránku leadů');
    if (!radky.length) break;
    for (const lead of radky) {
      vysledek.precteno++;
      const firma = lead.firma;
      if (!povolen(lead, firma)) { vysledek.preskoceno++; continue; }
      const hash = otisk(lead, firma);
      if (odm[hash] > ted) { vysledek.preskoceno++; continue; }
      let navrh;
      try { navrh = await generuj(lead, firma); }
      catch (e) {
        if (!e.neplatnyNavrh) throw e;
        vysledek.odmitnuto++;
        navrh = null;
      }
      if (!navrh) {
        odm[hash] = Date.now() + 6 * 3600000;
        ulozOdmitnute();
        vysledek.preskoceno++;
        continue;
      }
      if (!navrh.provider || !navrh.model) throw new Error('outreach: návrh nemá ověřeného poskytovatele a model');
      // RPC zamyká oba řádky a porovná jejich verze. UI/import vyhrává závod.
      const ulozeno = await db.dotaz('rpc/hunter_save_draft', { method: 'POST', body: {
        p_id: lead.id, p_lead_version: lead.zmeneno, p_company_version: firma.zmeneno,
        p_opener: navrh.opener,
        p_outreach: { provider: navrh.provider, model: navrh.model, generated_at: new Date().toISOString(),
          input_hash: hash, evidence_field: navrh.opora, mode: 'draft-only' },
      } });
      if (ulozeno === true) vysledek.navrzeno++;
      else if (ulozeno === false) vysledek.soubeh++;
      else throw new Error('outreach: neplatná odpověď zápisového RPC');
    }
    const dalsi = radky.at(-1).id;
    if (typeof dalsi !== 'string' || dalsi === po) throw new Error('outreach: stránkování se neposunulo');
    po = dalsi;
  }
  ulozOdmitnute();
  return vysledek;
}
async function main() {
  if (process.env.PAPAYAI_RUNTIME_AUTHORIZED !== '1') throw new Error('outreach: produkční zápis není autorizovaný');
  const vysledek = await pruchod(klient());
  // Jen počty. Žádný kontakt, text zprávy ani klíč do journalu.
  console.log('Outreach: ' + JSON.stringify(vysledek));
}
if (require.main === module) main().catch(() => {
  console.error('Outreach: průchod selhal, existující návrhy zůstávají nedotčené.');
  process.exitCode = 1;
});
module.exports = { pruchod, povolen };
