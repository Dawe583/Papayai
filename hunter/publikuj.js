/* Hunter zapisuje nové nálezy do Papayai. Existující firmy, leady a texty
   nemění. Osobní kontakty si nevymýšlí; nález firmy má prázdné full_name. */
'use strict';
const path = require('path');
const crypto = require('crypto');
const { klient, filtr } = require('./databaze');
const { nacti, SOUBORY } = require('./spolecne');
const { normalizuj } = require('./posud');
const { over } = require('./overit');
const { povolen } = require('./outreach');

const idPro = (typ, klic) => 'hunter-' + typ + '-' + crypto.createHash('sha256').update(klic).digest('hex').slice(0, 24);
const nameNorm = (s) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
async function publikuj(db, surove, navrh) {
  if (over(navrh).length) throw new Error('publikuj: nálezy neprošly schématem');
  const zdroje = new Map((surove.zaznamy || []).map(normalizuj).filter(Boolean).map((z) => [z.id, z]));
  const pocet = { nove: 0, existujici: 0, preskoceno: 0 };
  for (const n of navrh.nalezy) {
    const z = zdroje.get(n.id);
    if (!z?.zadavatel || !nameNorm(z.zadavatel)) { pocet.preskoceno++; continue; }
    const leadId = idPro('lead', n.zdroj + ':' + n.id);
    const existujici = await db.dotaz('li_leads?' + new URLSearchParams({ select: 'id', id: filtr('eq', leadId), limit: '1' }));
    if (existujici.length) { pocet.existujici++; continue; }
    const normalni = nameNorm(z.zadavatel);
    const parametry = new URLSearchParams({ select: '*', name_norm: filtr('eq', normalni), country: 'eq.CZ', order: 'id.asc', limit: '100' });
    let firmy = await db.dotaz('li_companies?' + parametry);
    // Vyloučení stejné firmy platí i mezi segmenty. Nikdy ho neobcházet novým řádkem.
    if (firmy.some((f) => !povolen({ stage: 'NEW', opener_status: 'draft' }, f))) { pocet.preskoceno++; continue; }
    if (!firmy.length) {
      await db.dotaz('li_companies?on_conflict=id', { method: 'POST', prefer: 'resolution=ignore-duplicates,return=representation', body: {
        id: idPro('company', normalni), name: z.zadavatel, name_norm: normalni, country: 'CZ', segment: 'hunter',
        data: { hunter: { source: n.zdroj, source_id: n.id, source_url: n.url, observed_at: navrh.vzniklo } },
      } });
      firmy = await db.dotaz('li_companies?' + parametry);
    }
    const firma = firmy[0];
    if (!firma || !povolen({ stage: 'NEW', opener_status: 'draft' }, firma)) { pocet.preskoceno++; continue; }
    const vlozene = await db.dotaz('li_leads?on_conflict=id', { method: 'POST', prefer: 'resolution=ignore-duplicates,return=representation', body: {
      id: leadId, company_id: firma.id, full_name: '', stage: 'NEW', opener: '', opener_status: 'draft',
      data: { hunter: { source: n.zdroj, source_id: n.id, source_url: n.url, observed_at: navrh.vzniklo,
        nadpis: n.nadpis, veta: n.veta, castka: n.castka, do: n.do } },
    } });
    if (vlozene.length) pocet.nove++; else pocet.existujici++;
  }
  return pocet;
}
async function main() {
  if (process.env.PAPAYAI_RUNTIME_AUTHORIZED !== '1') throw new Error('publikuj: produkční zápis není autorizovaný');
  const zdroj = process.argv[2] ? path.resolve(process.argv[2]) : SOUBORY.osloveni;
  const pocet = await publikuj(klient(), nacti(SOUBORY.surove), nacti(zdroj));
  console.log('Hunter DB: ' + JSON.stringify(pocet));
}
if (require.main === module) main().catch((e) => { console.error(e.message); process.exitCode = 1; });
module.exports = { publikuj };
