/* Zpravy, follow-up stroj pro MSG2/MSG3.
 *
 * Sleduje leady v li_leads a zaradi ulohy pro MSG2 (po 4 dnech
 * bez odpovedi) a MSG3 (po 7 dnech). Vola ho smycka pomocnika
 * jednou za kolo uctu. Sam nic neodesila: jen pise do li_jobs.
 *
 * Dokud je automaticke odesilani vypnute, zustava text jako navrh na
 * jedine kliknuti Approve & queue v appce.
 * Text se skládá z balicku 'automatizace' pres render.js: kdyz
 * sablona neprojde validatorem, uloha nevznikne (neposila se
 * polotovar). Deduplikaci jisti unikat v databazi: 409 znamena
 * preskoceno, ne chybu. */

'use strict';

const render = require('./render');

const DEN = 24 * 60 * 60 * 1000;
/* MSG2 je due po 4 dnech. Tri dny jsou nejnižší bezpečný okraj: lead se
 * do dotazu dostane dřív, než je due, nikdy později. */
const OMEZ_DNI = 3;
const FAZE_MSG2 = ['MSG1'];
const FAZE_MSG3 = ['MSG1', 'MSG2'];

function idUlohy() {
  return 'lj' + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
}

/* Ciste rozhodnuti bez site: ktery lead chce kterou fazi. Odpovezene
   a zavrene se necha byt, bez odeslane zpravy neni na co navazovat.
   Testuje to pomocnik/nasucho.js. */
function vyberFollowup(leady, odeslanychZprav, ted) {
  const ven = [];
  (Array.isArray(leady) ? leady : []).forEach(function (l) {
    if (!l || !l.id || !l.account) return;
    if (l.stage === 'REPLIED' || l.stage === 'CLOSED' || l.reply_needs_review || l.profile_needs_review || l.smazano) return;
    if (l.opener_status !== 'approved' && l.opener_status !== 'sent') return;
    if (!l.last_msg_at) return;
    const stari = ted - new Date(l.last_msg_at).getTime();
    if (!isFinite(stari) || stari < 0) return;
    const pocet = (odeslanychZprav && odeslanychZprav[l.id]) || 0;
    if (pocet < 1) return;
    if (stari >= 7 * DEN && pocet >= 2 && FAZE_MSG3.indexOf(l.stage) >= 0) {
      ven.push({ lead: l, faze: 'msg3' });
    } else if (stari >= 4 * DEN && pocet === 1 && FAZE_MSG2.indexOf(l.stage) >= 0) {
      ven.push({ lead: l, faze: 'msg2' });
    }
  });
  return ven;
}

async function frontaObsazena(klient, ucet, leadId) {
  const radky = await klient.cti('li_jobs',
    '?select=id&account=eq.' + encodeURIComponent(ucet) +
    '&kind=eq.message&lead_id=eq.' + encodeURIComponent(leadId) +
    '&status=in.(navrh,pending,running)&limit=5');
  return Array.isArray(radky) && radky.length > 0;
}

async function kontextZpravy(klient, ucet, lead) {
  let firma = null;
  if (lead.company_id) {
    try {
      const firmy = await klient.cti('li_companies',
        '?select=id,name,target&id=eq.' + encodeURIComponent(lead.company_id) +
        '&limit=1');
      firma = (Array.isArray(firmy) && firmy[0]) || null;
    } catch (e) { firma = null; }
  }
  let pain = '';
  if (firma && firma.target) {
    try {
      const cile = await klient.cti('li_targets',
        '?select=id,pain&id=eq.' + encodeURIComponent(firma.target) + '&limit=1');
      pain = (Array.isArray(cile) && cile[0] && cile[0].pain) || '';
    } catch (e) { pain = ''; }
  }
  let db = { li_accounts: [] };
  try {
    const ucty = await klient.cti('li_accounts',
      '?select=id,data&id=eq.' + encodeURIComponent(ucet) + '&limit=1');
    if (Array.isArray(ucty) && ucty.length) db = { li_accounts: ucty };
  } catch (e) { /* bez podpisu text nevznikne, render to rekne */ }
  const nazev = (firma && firma.name) || '';
  return {
    kontext: {
      balicekId: (lead.data && lead.data.balicek) || 'automatizace',
      osloveni: render.osloveni(lead.full_name),
      ucetId: ucet,
      firmaPopis: nazev ? 'u ' + nazev : '',
      painVeta: pain,
      prikladyAgend: '',
      firmaNazev: nazev,
      pozorovaniSit: '',
      situaceZakaznika: '',
      sousediVycet: '',
      nalez: ''
    },
    db: db
  };
}

/* Jedno kolo follow-upu pro ucet. Vraci {vytvoreno, preskoceno}.
   opts.autopilot rozhoduje pending (true) proti navrh (false). */
async function planuj(klient, ucet, opts) {
  const autopilot = !!(opts && opts.autopilot);
  const ted = Date.now();
  let vytvoreno = 0;
  let preskoceno = 0;

  async function pages(table, query) {
    const rows=[];
    for(let offset=0;;offset+=200) {
      const page=await klient.cti(table,query+'&order=id.asc&limit=200&offset='+offset);
      if(!Array.isArray(page))throw new Error('Invalid '+table+' response');
      rows.push(...page);if(page.length<200)return rows;
    }
  }
  const leady = await pages('li_leads',
    '?select=id,account,stage,full_name,opener,opener_status,last_msg_at,company_id,linkedin_url,data,reply_needs_review,profile_needs_review' +
    '&smazano=eq.false' +
    '&account=eq.' + encodeURIComponent(ucet) +
    '&stage=in.(MSG1,MSG2)' +
    // Bez tohoto datoveho filtru se cetla cela historie MSG leadov pri
    // kazdem kole, to znamena 60x za hodinu na 200 radku po strance.
    '&last_msg_at=not.is.null&last_msg_at=lt.' + new Date(ted - OMEZ_DNI * DEN).toISOString());
  if (!Array.isArray(leady) || !leads.length) return { vytvoreno: 0, preskoceno: 0 };

  /* Spocte se jen akce techhle leadu, ne cela historie uctu. Vazane na
   * lead_id, ne na datum: kdyby se filtrovalo jen datumem, starsi
   * zprava by se nepoctala, pocet by byl nizsi a msg2 by se poslal
   * podruhe. */
  let akce = [];
  try {
    const ids = leady
      .map((l) => '"' + String(l.id).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"')
      .map(encodeURIComponent).join(',');
    akce = await pages('li_actions',
      '?select=lead_id,kind,dry_run&kind=eq.message&lead_id=in.(' + ids + ')');
  } catch (e) { throw new Error('Cannot verify previous messages; follow-ups stopped.'); }
  const odeslano = {};
  (Array.isArray(akce) ? akce : []).forEach(function (a) {
    if (a && a.lead_id && a.dry_run === false) {
      odeslano[a.lead_id] = (odeslano[a.lead_id] || 0) + 1;
    }
  });

  const kandidati = vyberFollowup(leady, odeslano, ted);
  for (const k of kandidati) {
    try {
      if (await frontaObsazena(klient, ucet, k.lead.id)) { preskoceno++; continue; }
      const podklady = await kontextZpravy(klient, ucet, k.lead);
      const balicekId = podklady.kontext.balicekId;
      const kontext = Object.assign({}, podklady.kontext, k.lead.data && k.lead.data.kontext, {ucetId: ucet});
      const rendered = render.renderMsg(render.BALICKY[balicekId], k.faze, kontext, podklady.db);
      if (!rendered || rendered.chyba || !rendered.text) { preskoceno++; continue; }
      await klient.vloz('li_jobs', [{
        id: idUlohy(),
        account: ucet,
        kind: 'message',
        lead_id: k.lead.id,
        payload: { text: rendered.text, faze: k.faze, autopilot: autopilot },
        status: autopilot ? 'pending' : 'navrh',
        requested_by: ''
      }]);
      vytvoreno++;
    } catch (e) {
      /* Unikat v databazi (409) i zavod s rucni davkou: preskocit. */
      preskoceno++;
    }
  }
  return { vytvoreno: vytvoreno, preskoceno: preskoceno };
}

module.exports = {
  planuj: planuj,
  vyberFollowup: vyberFollowup
};
