/* Pomocnik, hlavni smycka. Bezi na domacim pocitaci na pozadi.
 *
 * Jednou za minutu se podiva do fronty a kdyz je co delat, udela to.
 * Jednou za 3 hodiny zkontroluje prijate pozvanky a schranku, a to pro
 * KAZDY ucet zvlast. Po checkpointu ma ucet klid 24 hodin.
 *
 * Tri zasady, ktere se nikdy neobchazeji (opsane z lauotomation):
 *   NANECISTO JE VYCHOZI. Ostry rezim vyzaduje --live a zapnuty
 *     autopilot (nebo rucni ulohu): jedno bez druheho nestaci.
 *   STROP HLIDA DATABAZE, NE TENHLE SOUBOR. Kdyz trigger akci odmitne,
 *     ucet pro dnesek konci a zkusi to zitra.
 *   CHECKPOINT ZNAMENA STOP. Overeni uctu = klid 24 hodin + veta do appky.
 *
 * PORADI ZAPIS AZ KLIK (prace.py). Akce se zapise do databaze driv, nez
 * se klikne: trigger se stropy ji projede a teprve pak jde ven. Kdyz to
 * spadne mezi, vznikne zapoctena akce, ktera neodesla. Chyba na bezpecnou
 * stranu: radsi dnes o jednu min.
 *
 * Pouziti:  node pomocnik/smycka.js
 *            node pomocnik/smycka.js --live     (ostre, jen s autopilotem)
 *            POMOCNIK_URL=... POMOCNIK_KLIC=... node pomocnik/smycka.js
 * Prihlaseni: promenne POMOCNIK_EMAIL + POMOCNIK_HESLO jednou, pak uz
 * nikdy (vozi se refresh token z profil/). */

'use strict';

const path = require('path');
const { Klient } = require('./klient');
const { smiSe, cekaniPred, pracovniDoba } = require('./rozpocet');
const { smiUloha, seradFrontu, cistychSchvaleni } = require('./fronta');
const { opravStage } = require('./oprava');
const { Prohlizec, Checkpoint } = require('./prohlizec');
const { zaloguj } = require('./zaznam');

const PAUZA_MEZI_KOLY = 60000;
const UDRZBA_PO_MINUTACH = 180;
const KLID_PO_CHECKPOINTU = 24 * 3600000;
const DAVKA = 20;

function cekej(ms) {
  return new Promise(function (res) { setTimeout(res, ms); });
}

async function hlavni() {
  const zivi = process.argv.indexOf('--live') >= 0;
  const url = String(process.env.POMOCNIK_URL || '').replace(/\/+$/, '');
  const klic = String(process.env.POMOCNIK_KLIC || '');
  if (!/^https:\/\/[^/]+/i.test(url) || !klic) {
    console.log('SMYCKA chybi POMOCNIK_URL nebo POMOCNIK_KLIC, neni kam sahnout.');
    process.exit(2);
  }
  const klient = new Klient(url, klic);
  if (!(await klient.prihlasTokenem())) {
    const email = String(process.env.POMOCNIK_EMAIL || '');
    const heslo = String(process.env.POMOCNIK_HESLO || '');
    if (!email || !heslo) {
      console.log('SMYCKA bez relace a bez POMOCNIK_EMAIL/HESLO se neprihlasi.');
      process.exit(2);
    }
    await klient.prihlasMailem(email, heslo);
  }
  zaloguj('prihlasen, rezim ' + (zivi ? 'OSTRY' : 'nanecisto'));
  if (!zivi) {
    zaloguj('prvni den se jen pocita a zapisuje, na LinkedIn se nesaha');
  }

  const prohlizec = new Prohlizec(path.join(__dirname, 'profil', 'prohlizec'), zivi);
  const pauzaDo = {};
  const posledniUdrzba = {};
  const prep = { stop: false, autopilotZprav: false };

  async function ozviSe(ucet, stav) {
    try {
      await klient.oprav('li_accounts', '?id=eq.' + encodeURIComponent(ucet), {
        worker_seen_at: new Date().toISOString(),
        worker_status: String(stav).slice(0, 200)
      });
    } catch (e) {
      zaloguj('stav se nepodarilo nahlasit (' + ucet + ')');
    }
  }

  async function prepinace() {
    try {
      const radky = await klient.cti('li_settings', '?select=key,value&key=like.autopilot*');
      const mapa = {};
      (Array.isArray(radky) ? radky : []).forEach(function (r) {
        if (r) mapa[r.key] = r.value === true;
      });
      prep.stop = mapa.autopilot_stop === true;
      prep.autopilotZprav = mapa.autopilot_message === true;
      return mapa;
    } catch (e) {
      return null;
    }
  }

  async function ucty() {
    try {
      return await klient.cti('li_accounts', '?select=id,label,active,autopilot&active=eq.true&order=id.asc');
    } catch (e) {
      return [];
    }
  }

  async function udelejUlohu(ucet, uloha, poradi) {
    /* Lead vcetne firmy jednim dotazem (PostgREST vnori pres klic). */
    const leady = await klient.cti('li_leads',
      '?select=id,full_name,linkedin_url,stage,variant,account,opener,company_id' +
      '&id=eq.' + encodeURIComponent(uloha.lead_id));
    const lead = (Array.isArray(leady) && leady[0]) || null;
    if (!lead) {
      await klient.oprav('li_jobs', '?id=eq.' + encodeURIComponent(uloha.id),
        { status: 'failed', last_error: 'lead zmizel', finished_at: new Date().toISOString() });
      return;
    }
    /* Oprava stavu pri cteni: fakt z li_actions proti nazoru ve stage. */
    try {
      const akce = await klient.cti('li_actions',
        '?select=kind,dry_run&lead_id=eq.' + encodeURIComponent(lead.id) + '&limit=50');
      const novy = opravStage(lead, akce);
      if (novy) {
        await klient.oprav('li_leads', '?id=eq.' + encodeURIComponent(lead.id), { stage: novy });
        lead.stage = novy;
      }
    } catch (e) { /* oprava je pomoc, ne zavazek */ }

    await cekej(cekaniPred(poradi) * 1000);
    await prohlizec.otevri();
    if (uloha.kind === 'invite') {
      if (!lead.linkedin_url) throw new Error('lead bez profilu');
      await klient.vloz('li_actions', [{
        lead_id: lead.id, kind: 'invite', account: ucet, detail: 'fronta ' + uloha.id, dry_run: !zivi
      }]);
      const vysledek = await prohlizec.pozvi(lead.linkedin_url);
      await klient.oprav('li_leads', '?id=eq.' + encodeURIComponent(lead.id),
        { stage: 'INVITED', invited_at: new Date().toISOString() });
      await klient.oprav('li_jobs', '?id=eq.' + encodeURIComponent(uloha.id),
        { status: 'done', finished_at: new Date().toISOString() });
      zaloguj(ucet + ': ' + (vysledek.nahled || 'pozvanka odeslana'));
    } else if (uloha.kind === 'message') {
      const text = (uloha.payload && uloha.payload.text) || lead.opener || '';
      if (!text) throw new Error('zprava bez textu');
      await klient.vloz('li_actions', [{
        lead_id: lead.id, kind: 'message', account: ucet, detail: 'fronta ' + uloha.id, dry_run: !zivi
      }]);
      const vysledek = await prohlizec.zprava(lead.linkedin_url, text);
      await klient.oprav('li_leads', '?id=eq.' + encodeURIComponent(lead.id),
        { last_msg_at: new Date().toISOString(), opener_status: 'sent' });
      await klient.oprav('li_jobs', '?id=eq.' + encodeURIComponent(uloha.id),
        { status: 'done', finished_at: new Date().toISOString() });
      zaloguj(ucet + ': ' + (vysledek.nahled || 'zprava odeslana'));
    } else {
      await klient.oprav('li_jobs', '?id=eq.' + encodeURIComponent(uloha.id),
        { status: 'done', finished_at: new Date().toISOString() });
      zaloguj(ucet + ': uloha ' + uloha.kind + ' odskrtnuta');
    }
  }

  async function koloUctu(ucet) {
    const ted = Date.now();
    if (pauzaDo[ucet.id] && ted < pauzaDo[ucet.id]) return;
    let rozpocet = 0;
    try {
      rozpocet = await klient.rozpocet(ucet.id);
    } catch (e) {
      zaloguj(ucet.id + ': rozpocet se nedal precist');
      return;
    }
    const duvod = smiSe(ucet, { ted: ted, pauzaDo: pauzaDo[ucet.id] || 0, rozpocet: rozpocet });
    if (duvod) return;
    const mapa = await prepinace();
    if (!mapa) return;
    if (prep.stop) {
      zaloguj('rucni brzda, dnes se nesaha na nic');
      return;
    }
    /* Cista schvaleni pro pravidlo zprav: leady uctu jednim dotazem. */
    let cistych = 0;
    try {
      const lide = await klient.cti('li_leads',
        '?select=account,opener_status&account=eq.' + encodeURIComponent(ucet.id) + '&limit=2000');
      cistych = cistychSchvaleni(lide, ucet.id);
    } catch (e) { cistych = 0; }

    let hotovo = 0;
    for (let i = 0; i < DAVKA; i++) {
      let uloha = null;
      try {
        uloha = await klient.berUlohu(ucet.id);
      } catch (e) {
        zaloguj(ucet.id + ': fronta se nedala precist');
        break;
      }
      if (!uloha) break;
      const povolena = smiUloha(uloha, {
        stop: prep.stop,
        autopilotUctu: ucet.autopilot === true,
        autopilotZprav: prep.autopilotZprav
      }, cistych);
      if (!povolena) {
        await klient.oprav('li_jobs', '?id=eq.' + encodeURIComponent(uloha.id),
          { status: 'pending', started_at: null });
        break;
      }
      try {
        await udelejUlohu(ucet.id, uloha, hotovo);
        hotovo++;
      } catch (e) {
        if (e && e.checkpoint) {
          pauzaDo[ucet.id] = Date.now() + KLID_PO_CHECKPOINTU;
          await ozviSe(ucet.id, 'LinkedIn chce overeni, klid 24 hodin');
          zaloguj(ucet.id + ': CHECKPOINT, klid 24 hodin');
          try { await prohlizec.zavri(); } catch (e2) { /* ticho */ }
          break;
        }
        const text = String((e && e.message) || e).slice(0, 200);
        await klient.oprav('li_jobs', '?id=eq.' + encodeURIComponent(uloha.id),
          { status: 'failed', last_error: text, finished_at: new Date().toISOString() });
        zaloguj(ucet.id + ': uloha padla: ' + text);
        if (/strop|pracovni dob|working|cap|limit/i.test(text)) break;
      }
    }
    await ozviSe(ucet.id, hotovo ? ('ok, odeslano ' + hotovo) : 'ok, fronta prazdna');
  }

  async function udrzbaUctu(ucet) {
    /* Prijate pozvanky a schranka, pro kazdy ucet zvlast. Nalez vzdy
       K POTVRZENI: autor se pozna jen podle predpony uryvku. */
    try {
      await prohlizec.otevri();
      const nalezy = await prohlizec.prectiSchranku();
      for (const n of (nalezy || [])) {
        await klient.oprav('li_leads', '?id=eq.' + encodeURIComponent(n.leadId),
          { reply_needs_review: true, replied_at: new Date().toISOString() });
      }
      if (nalezy && nalezy.length) zaloguj(ucet.id + ': ' + nalezy.length + ' odpovedi k potvrzeni');
    } catch (e) {
      if (e && e.checkpoint) {
        pauzaDo[ucet.id] = Date.now() + KLID_PO_CHECKPOINTU;
        await ozviSe(ucet.id, 'LinkedIn chce overeni, klid 24 hodin');
      } else {
        zaloguj(ucet.id + ': udrzba padla: ' + String((e && e.message) || e).slice(0, 120));
      }
    }
  }

  for (;;) {
    try {
      const seznam = await ucty();
      for (const ucet of seznam) {
        await koloUctu(ucet);
        const ted = Date.now();
        if (!posledniUdrzba[ucet.id] ||
            ted - posledniUdrzba[ucet.id] > UDRZBA_PO_MINUTACH * 60000) {
          posledniUdrzba[ucet.id] = ted;
          await udrzbaUctu(ucet.id);
        }
      }
    } catch (e) {
      zaloguj('kolo padlo: ' + String((e && e.message) || e).slice(0, 120));
    }
    await cekej(PAUZA_MEZI_KOLY);
  }
}

if (require.main === module) hlavni().catch(function (e) {
  console.log('SMYCKA spadla: ' + String((e && e.message) || e));
  process.exit(1);
});

module.exports = { hlavni: hlavni };
