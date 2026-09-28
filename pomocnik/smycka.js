/* Papayai worker: one local account/session, database-owned leases and budgets.
 * Dry run reads queue and writes presence only. Reserve immediately before click;
 * record delivery only with browser evidence. Ambiguous attempts never auto-retry. */

'use strict';

const path = require('path');
const fs = require('fs');
const { Klient, adresarProfilu } = require('./klient');
const {zamkniProfil}=require('./zamek');
// `pracovniDoba` tu schvalne neni. Pred 20260923165603 se pouzivala ve
// stavu 'ceka na pracovni dobu', ale po odstraneni casove brany z
// `smiSe` nemel `smycka.js` uz jedine pouziti a tahle radka by bila
// nepouzitou promennou. V `rozpocet.js` zustava vyexportovana, protoze
// ji testuje `nasucho.js` a jeste porad popisuje, kdy je casovy ramec.
const { smiSe, cekaniPred, prodlevaCteni } = require('./rozpocet');
const { smiUloha, cistychSchvaleni } = require('./fronta');
const { Prohlizec } = require('./prohlizec');
const { zaloguj } = require('./zaznam');
const {zapisNalezy}=require('./udrzba');
const {naplanujPozvanky,overenyVyzkum}=require('./pozvanky');
const {vyberRezim,popisRezimu,vykonejKolo}=require('./rezim');
/* Follow-up planovac zije ve zpravy/ vedle pomocnik/. Kdo si zkopiroval
   jen samotny pomocnik/, jede frontu bez planovani follow-upu: lepsi
   nez padat na chybejicim require pri kazdem startu sluzby. */
let followup = null;
try {
  followup = require('../zpravy/followup');
} catch (e) {
  followup = null;
}
let followupZprava = false;


const PAUZA_MEZI_KOLY = 60000;
/* Ud rzba chodila kazdych 15 minut a brala 50 leadu: 32 pruchodu denne
 * po 50 nacteni, tedy 1600 nacteni na ucet, zatimco odeslani delalo
 * 14 pozvanek. Cteni bylo 99 procent kontaktu se strankou a bez jedine
 * pauzy mezi profily. Dve rychle cisla: interval 4 hodiny a 20 leadu
 * dava 6 pruchodu denne po 20, tedy 120 nacteni, misto 1600. */
const UDRZBA_PO_MINUTACH = 240;
const UDRZBA_LIMIT = 20;
/* Pozvanka na LinkedInu po ~3 tydnech vyprsi. Starší INVITED už nemá
 * co potvrdit, takže se nedává do dotazu a nezvedá počet nactení. */
const POZVAN_DNI = 21;
/* Po tomto věku konverzace může mít odpověď nebo visí follow-up. */
const UDRZBA_IDLE_DNI = 3;
const KLID_PO_CHECKPOINTU = 24 * 3600000;
const DAVKA = 20;

function cekej(ms) {
  return new Promise(function (res) { setTimeout(res, ms); });
}

/* Ktery radek z li_accounts smi tenhle stroj brat. Vraci prazdno,
 * kdyz ucet v seznamu neni nebo je vypnuty: stroj pak nebere nic,
 * ale cizi frontu nevezme nikdy. Ciste kvuli testu nasucho. */
function vyberUcty(seznam, mujUcet) {
  return (Array.isArray(seznam) ? seznam : []).filter(function (u) {
    return u && u.id === mujUcet && u.active !== false;
  });
}

/* Cte jen leady, ktere maji otevrenou otazku: neodpovezenou pozvanku
 * uvnitr vyprseni, prijate spojeni cekajici na prvni zpravu, nebo
 * konverzaci, ktera lezi tak dlouho, ze pripadne prisla odpoved nebo je
 * due follow-up. Vsechno ostatni na LinkedInu neotevira vubec.
 *
 * Ciste: vraci retezec dotazu, zadna sit. */
function udrzbaDotaz(ucet, ted, limit, offset) {
  const den = (d) => new Date(ted - d * 86400000).toISOString().replace(/\.\d+Z$/, 'Z');
  return '?select=id,linkedin_url,stage' +
    '&account=eq.' + encodeURIComponent(ucet) +
    '&smazano=eq.false' +
    '&or=(' +
      'and(stage.eq.INVITED,invited_at.gte.' + den(POZVAN_DNI) + '),' +
      'and(stage.eq.ACCEPTED,last_msg_at.is.null),' +
      'and(stage.in.(MSG1,MSG2,MSG3),last_msg_at.lt.' + den(UDRZBA_IDLE_DNI) + ')' +
    ')' +
    /* Nejstarsi konverzace first, aby se neprechodily, prazdne
     * last_msg_at (INVITED) hned za nimi. */
    '&order=last_msg_at.asc.nullsfirst,id.asc' +
    '&limit=' + limit +
    '&offset=' + (offset || 0);
}

async function hlavni() {
  const rezim = vyberRezim(process.argv);
  const zivi = rezim.send;
  const url = String(process.env.POMOCNIK_URL || '').replace(/\/+$/, '');
  const klic = String(process.env.POMOCNIK_KLIC || '');
  const mujUcet = String(process.env.POMOCNIK_UCET || '').trim();
  if (!/^https:\/\/[^/]+/i.test(url) || !klic) {
    console.log('SMYCKA chybi POMOCNIK_URL nebo POMOCNIK_KLIC, neni kam sahnout.');
    process.exit(2);
  }
  if (!/^[a-z0-9_]{1,40}$/.test(mujUcet)) {
    console.log('SMYCKA chybi POMOCNIK_UCET: jedno zarizeni obsluhuje prave jeden ucet (napr. max).');
    process.exit(2);
  }
  await zamkniProfil(adresarProfilu());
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
  zaloguj('prihlasen, rezim ' + popisRezimu(rezim));
  if (rezim.name === 'discovery') zaloguj('vyhledavani ridi Papayai; ulohy k odeslani se neprebiraji');

  /* Lov nepatri sem. Hledani, stahovani profilu a koncepty ma Papayai
     na backendu (supabase/functions/li-discovery, RPC li_backend_hunt
     jen pro service_role). Pomocnik nevyhledava, takze neni co spoustet
     ani hlidat pauzu po chybe; jen to rika popisRezimu. */
  function stavVyhledavani() {
    return popisRezimu(rezim);
  }
  const prohlizec = new Prohlizec(path.join(adresarProfilu(), 'prohlizec', mujUcet), zivi);
  const stavCesta = path.join(adresarProfilu(),'pauzy.json');
  let pauzaDo = {};
  try { pauzaDo = JSON.parse(fs.readFileSync(stavCesta,'utf8')); } catch (_) {}
  function ulozPauzy() { fs.mkdirSync(path.dirname(stavCesta),{recursive:true}); fs.writeFileSync(stavCesta,JSON.stringify(pauzaDo)); }
  const posledniUdrzba = {};
  const udrzbaOffset = {};
  const prihlaseniChybi = {};
  const prep = { stop: false, autopilotZprav: false };

  const posledniStav = {};
  async function ozviSe(ucet, stav) {
    posledniStav[ucet] = stav;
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
      prep.autopilotPozvanky = mapa.autopilot_invite === true;
      return mapa;
    } catch (e) {
      prep.stop = true;
      return null;
    }
  }

  /* Jen muj ucet, nikdy fronta cizich. Kdyz muj radek v tabulce
     neni nebo je vypnuty, stroj stoji a ceka: lepsi nez sahnout vedle. */
  async function ucty() {
    try {
      const vse = await klient.cti('li_accounts', '?select=id,label,active,autopilot,owner_user_id,data&smazano=eq.false&order=id.asc');
      const moje = vyberUcty(vse, mujUcet);
      if (!moje.length) zaloguj('ucet ' + mujUcet + ' neni aktivni, cekam');
      return moje;
    } catch (e) {
      return [];
    }
  }

  async function udelejUlohu(ucet, uloha, poradi) {
    /* Lead vcetne firmy jednim dotazem (PostgREST vnori pres klic). */
    const leady = await klient.cti('li_leads',
      '?select=id,full_name,linkedin_url,stage,variant,account,opener,opener_status,profile_needs_review,reply_needs_review,data&' +
      'id=eq.' + encodeURIComponent(uloha.lead_id));
    const lead = (Array.isArray(leady) && leady[0]) || null;
    if (!lead) {
      await klient.rpc('li_finish_job',{job_key:uloha.id,lease_token:uloha.claim_token,outcome:'failed',result_detail:'Lead zmizel.'});
      return;
    }
    /* Straz stavu: triage je rychlejsi nez fronta. Kdo mezitim
       odepsal nebo byl vyrazen, toho uz nic nechodi: uloha se rusi,
       ne odesila. */
    if ((lead.stage === 'REPLIED' && !(uloha.requested_by && uloha.payload && uloha.payload.manual_reply === true)) || lead.stage === 'CLOSED') {
      await klient.rpc('li_finish_job',{job_key:uloha.id,lease_token:uloha.claim_token,outcome:'cancelled',result_detail:'Lead je '+lead.stage});
      zaloguj(ucet + ': uloha zrusena, lead je ' + lead.stage);
      return;
    }
    if (lead.account !== ucet || lead.profile_needs_review || (lead.reply_needs_review && !(uloha.requested_by && uloha.payload && uloha.payload.manual_reply === true))) throw new Error('Profil nebo odpoved ceka na kontrolu, pripadne jiny vlastnik.');
    if (!['invite', 'message'].includes(uloha.kind)) throw new Error('Nepodporovana uloha: ' + uloha.kind);
    if (uloha.kind === 'invite' && !uloha.requested_by && !overenyVyzkum(lead)) throw new Error('Automaticka pozvanka vyzaduje overeny profil a relevantni navrh.');
    uloha.observedLead = {id:lead.id,stage:lead.stage,linkedin_url:lead.linkedin_url};
    await cekej(cekaniPred(poradi) * 1000);
    // Reserve only immediately before the irreversible click, after browser preparation.
    const doklad = path.join(adresarProfilu(),'doklady', encodeURIComponent(uloha.id)+'.json');
    const beforeSend = async function () {
      if (fs.existsSync(doklad)) throw new Error('Existuje mistni doklad pokusu. Nutna rucni kontrola.');
      fs.mkdirSync(path.dirname(doklad),{recursive:true});
      fs.writeFileSync(doklad,JSON.stringify({job:uloha.id,account:ucet,lease:uloha.claim_token,state:'attempt',at:new Date().toISOString()}),{flag:'wx',mode:0o600});
      const allowed = await klient.rpc('li_begin_job', {job_key:uloha.id, lease_token:uloha.claim_token});
      if (allowed !== true) throw new Error('Odeslani zastaveno databazi (stop, limit, stav nebo rezervace).');
    };
    let vysledek;
    if (uloha.kind === 'invite') vysledek = await prohlizec.pozvi(lead.linkedin_url, beforeSend);
    else {
      const text = (uloha.payload && uloha.payload.text) || (lead.opener_status === 'approved' ? lead.opener : '');
      if (!text) throw new Error('Opener neschvalen nebo prazdny.');
      vysledek = await prohlizec.zprava(lead.linkedin_url, text, beforeSend, {manualReply:!!(uloha.requested_by && uloha.payload && uloha.payload.manual_reply)});
    }
    if (!vysledek || vysledek.poslano !== true) throw new Error('Prohlizec nepotvrdil odeslani.');
    // If this request fails, the reserved running job must never be retried automatically.
    fs.writeFileSync(doklad,JSON.stringify({job:uloha.id,account:ucet,lease:uloha.claim_token,state:'confirmed',detail:vysledek.detail,at:new Date().toISOString()}));
    try { const saved = await klient.rpc('li_finish_job', {job_key:uloha.id,lease_token:uloha.claim_token,outcome:'done',result_detail:vysledek.detail || ''}); if (saved !== true) throw new Error('Doruceni potvrzeno v prohlizeci, databaze doklad neprijala. Nutna rucni kontrola.'); }
    catch(e) { e.uncertain=true; throw e; }
    const ulozeny=JSON.parse(fs.readFileSync(doklad,'utf8')); ulozeny.synced=true; fs.writeFileSync(doklad,JSON.stringify(ulozeny));
    zaloguj(ucet + ': potvrzeno ' + uloha.kind);
  }

  /* Nahled fronty pro suchy rezim: precte cekajici, zaloguje, co by
     prislo na radu, a na nic nesahne. Fronta zustane plna na ostry den:
     suchy beh nic nespotrebuje, ani ulohu, ani stage, ani pokus. */
  async function nahledFronty(ucet) {
    let ulohy = [];
    try {
      ulohy = await klient.cti('li_jobs',
        '?select=id,kind,lead_id&account=eq.' + encodeURIComponent(ucet) +
        '&status=eq.pending&order=created_at.asc&limit=20');
    } catch (e) {
      zaloguj(ucet + ': fronta se nedala precist');
      return;
    }
    if (!ulohy.length) {
      zaloguj(ucet + ': fronta prazdna, neslo by nic');
      return;
    }
    zaloguj(ucet + ': neslo by ' + ulohy.length + ' uloh, prvni ' +
      ulohy[0].kind + ' na ' + (ulohy[0].lead_id || 'neznamy lead'));
  }

  async function samoobsluha(ucet, rozpocet) {
    const pridano=await naplanujPozvanky(klient,ucet,rozpocet);
    if(pridano) zaloguj(ucet+': autopilot zaradil '+pridano+' pozvanek');
  }

  /* Replay only durable confirmed delivery evidence after a failed database write.
     Expired uncertain jobs are never requeued and browser actions never repeated. */
  async function obnovDoklady() {
    const dir=path.join(adresarProfilu(),'doklady');
    if (!fs.existsSync(dir)) return;
    for (const file of fs.readdirSync(dir).filter(f=>f.endsWith('.json'))) {
      const cesta=path.join(dir,file);
      let d; try {d=JSON.parse(fs.readFileSync(cesta,'utf8'));} catch(_){continue;}
      if (d.account!==mujUcet || d.state!=='confirmed' || d.synced || !d.lease) continue;
      // Reconcile evidence only. A browser action is NEVER repeated here.
      if(await klient.rpc('li_finish_job',{job_key:d.job,lease_token:d.lease,outcome:'done',result_detail:d.detail || ''})) {
        d.synced=true;fs.writeFileSync(cesta,JSON.stringify(d));zaloguj('obnoven doklad '+d.job);
      }
    }
  }

  async function koloUctu(ucet) {
    const ted = Date.now();
    await ozviSe(ucet.id, !zivi ? stavVyhledavani() : (pauzaDo[ucet.id]>ted ? 'LinkedIn chce overeni, klid 24 hodin' : (prihlaseniChybi[ucet.id] ? 'LinkedIn neni prihlasen' : 'pripojen')));
    if (!zivi) { await nahledFronty(ucet.id); return; }
    if (pauzaDo[ucet.id] && ted < pauzaDo[ucet.id]) return;
    let rozpocet = 0;
    try {
      rozpocet = await klient.rozpocet(ucet.id);
    } catch (e) {
      zaloguj(ucet.id + ': rozpocet se nedal precist');
      return;
    }
    const duvod = smiSe(ucet, { ted: ted, pauzaDo: pauzaDo[ucet.id] || 0, rozpocet: 1, kind: 'message' });
    if (duvod) return;
    const mapa = await prepinace();
    if (!mapa) return;
    if (prep.stop) {
      zaloguj('rucni brzda, dnes se nesaha na nic');
      return;
    }
    /* Suchy rezim: nahled a dost. Zadne brani, zadne zapisy. */
    if (!zivi) {
      await nahledFronty(ucet.id);
      await ozviSe(ucet.id, 'ok, rezim nahled');
      return;
    }
    try {
      await prohlizec.overPrihlaseni();
      prihlaseniChybi[ucet.id] = false;
    } catch (e) {
      prihlaseniChybi[ucet.id] = !!(e && e.loginRequired);
      if (e && e.checkpoint) {
        pauzaDo[ucet.id] = Date.now() + KLID_PO_CHECKPOINTU; ulozPauzy();
        await ozviSe(ucet.id, 'LinkedIn chce overeni, klid 24 hodin');
      } else {
        await ozviSe(ucet.id, e && e.loginRequired ? 'LinkedIn neni prihlasen' : 'LinkedIn nelze overit: ' + String((e && e.message) || e).slice(0, 120));
      }
      return;
    }
    /* Samozakladani autopilota: pozvanky si bere sam do rozpoctu. */
    if (prep.autopilotPozvanky && ucet.autopilot === true) {
      await samoobsluha(ucet.id, rozpocet);
    }
    /* Follow-up MSG2/MSG3: jen zaradi navrhy do fronty, nic neodesila.
       Pri vypnutych automatickych zpravach ceka navrh na jedine kliknuti
       Approve & queue v appce. Bez
       slozky zpravy/ vedle pomocnik/ se neplanuje, fronta jede dal. */
    if (!followup) {
      if (!followupZprava) {
        followupZprava = true;
        zaloguj('follow-up se neplanuje: vedle pomocnik/ chybi zpravy/');
      }
    } else {
      try {
        const fr = await followup.planuj(klient, ucet.id, {
          autopilot: prep.autopilotZprav === true && ucet.autopilot === true
        });
        if (fr && (fr.vytvoreno || fr.preskoceno)) {
          zaloguj(ucet.id + ': follow-up ' + fr.vytvoreno + ' zarazeno, ' +
            fr.preskoceno + ' preskoceno');
        }
      } catch (e) {
        zaloguj(ucet.id + ': follow-up se nepovedl: ' +
          String((e && e.message) || e).slice(0, 120));
      }
    }
    /* Cista schvaleni pro pravidlo zprav: leady uctu jednim dotazem. */
    let cistych = 0;
    try {
      const lide = await klient.cti('li_leads',
        '?select=account,opener_status&account=eq.' + encodeURIComponent(ucet.id) + '&limit=2000');
      cistych = cistychSchvaleni(lide, ucet.id);
    } catch (e) { cistych = 0; }

    // First messages are eligible only after an accepted connection and human-approved text.
    if (ucet.autopilot === true && prep.autopilotZprav && cistych >= 20) {
      const prvni = await klient.cti('li_leads','?select=id,opener,data&account=eq.'+encodeURIComponent(ucet.id)+'&stage=eq.ACCEPTED&opener_status=eq.approved&profile_needs_review=eq.false&reply_needs_review=eq.false&smazano=eq.false&limit=100');
      for (const lead of prvni) {
        if (!String(lead.opener || '').trim()) continue;
        const podpis=String(ucet.data && ucet.data.podpis || '').trim();
        if (!podpis) { zaloguj(ucet.id+': chybi podpis, prvni zprava nezarazena'); continue; }
        const text=lead.opener + (lead.data && lead.data.opener_has_signature ? '' : '\n\n'+podpis);
        try {
          await klient.vloz('li_jobs',[{id:'lj'+require('crypto').randomUUID().replace(/-/g,''),account:ucet.id,kind:'message',lead_id:lead.id,payload:{text:text,faze:'msg1'},status:'pending',requested_by:''}]);
        } catch(e) {
          // The database unique index prevents duplicates, including UI/helper races.
          if (!/409|duplicate/i.test(e.message)) throw e;
        }
      }
    }

    let hotovo = 0;
    let posledniChyba = "";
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
        autopilotPozvanky: prep.autopilotPozvanky,
        autopilotZprav: prep.autopilotZprav
      }, cistych);
      if (!povolena) {
        await klient.rpc('li_finish_job', {job_key:uloha.id,lease_token:uloha.claim_token,outcome:'cancelled',result_detail:'Autopilot nema souhlas.'});
        continue;
      }
      try {
        await udelejUlohu(ucet.id, uloha, hotovo);
        hotovo++;
      } catch (e) {
        if (e.replyDetected && uloha.observedLead) await zapisNalezy(klient,ucet.id,[uloha.observedLead],[{leadId:uloha.lead_id,reply:true}]);
        await klient.rpc('li_finish_job', {job_key:uloha.id,lease_token:uloha.claim_token,outcome:e.uncertain ? 'uncertain' : 'failed',result_detail:String(e.message || e).slice(0,200)}).catch(()=>{});
        if (e && e.checkpoint) {
          pauzaDo[ucet.id] = Date.now() + KLID_PO_CHECKPOINTU; ulozPauzy();
          await ozviSe(ucet.id, 'LinkedIn chce overeni, klid 24 hodin');
          zaloguj(ucet.id + ': CHECKPOINT, klid 24 hodin');
          try { await prohlizec.zavri(); } catch (e2) { /* ticho */ }
          return;
        }
        const text = String((e && e.message) || e).slice(0, 200);
        posledniChyba = text;

        zaloguj(ucet.id + ': uloha padla: ' + text);
        if (/strop|pracovni dob|working|cap|limit/i.test(text)) break;
      }
    }
    await ozviSe(ucet.id, posledniChyba ? ('chyba: ' + posledniChyba) : (hotovo ? ('ok, odeslano ' + hotovo) : 'ok, fronta prazdna'));
  }

  async function udrzbaUctu(ucet) {
    /* Match replies by sender profile; optimistic writes preserve concurrent triage. */
    try {
      await prohlizec.otevri();
      const leady = await klient.cti('li_leads', udrzbaDotaz(ucet.id, Date.now(), UDRZBA_LIMIT, udrzbaOffset[ucet.id] || 0));
      udrzbaOffset[ucet.id] = leady.length < UDRZBA_LIMIT ? 0 : (udrzbaOffset[ucet.id] || 0) + UDRZBA_LIMIT;
      const nalezy = await prohlizec.prectiSchranku(leady, {prodleva: prodlevaCteni});
      await zapisNalezy(klient,ucet.id,leady,nalezy);
      if (nalezy && nalezy.length) zaloguj(ucet.id + ': ' + nalezy.length + ' odpovedi k potvrzeni');
    } catch (e) {
      if (e && e.checkpoint) {
        pauzaDo[ucet.id] = Date.now() + KLID_PO_CHECKPOINTU; ulozPauzy();
        await ozviSe(ucet.id, 'LinkedIn chce overeni, klid 24 hodin');
      } else {
        zaloguj(ucet.id + ': udrzba padla: ' + String((e && e.message) || e).slice(0, 120));
      }
    }
  }

  // Keep presence fresh during pacing waits; status is not evidence of delivery.
  const heartbeat = setInterval(()=>ozviSe(mujUcet,!zivi ? stavVyhledavani() : (pauzaDo[mujUcet]>Date.now() ? 'LinkedIn chce overeni, klid 24 hodin' : (posledniStav[mujUcet] || 'pripojen'))),60000);
  heartbeat.unref();
  process.once('SIGINT',async()=>{clearInterval(heartbeat);await prohlizec.zavri();process.exit(0);});
  process.once('SIGTERM',async()=>{clearInterval(heartbeat);await prohlizec.zavri();process.exit(0);});
  for (;;) {
    try {
      // Expired leases are resolved atomically by li_claim_job; never requeue a possible send.
      if (zivi) await obnovDoklady();
      const seznam = await ucty();
      for (const ucet of seznam) {
        await vykonejKolo(rezim, {
          presence:()=>ozviSe(ucet.id,stavVyhledavani()),
          preview:()=>nahledFronty(ucet.id),
          // Klic hunt schvalne chybi: vyberRezim vraci hunt:false a
          // pomocnik nema vlastni lov. Kdyby ho nekdo zapnul, kolo to
          // hlasite napise, misto aby lov ticho spustil a nic nesdelal.
          send:()=>koloUctu(ucet),
          maintenance:async()=>{
            const ted=Date.now();
            if (!prep.stop && !prihlaseniChybi[ucet.id] && !(pauzaDo[ucet.id]>ted) &&
                (!posledniUdrzba[ucet.id] || ted-posledniUdrzba[ucet.id]>UDRZBA_PO_MINUTACH*60000)) {
              posledniUdrzba[ucet.id]=ted;
              await udrzbaUctu(ucet);
            }
          }
        });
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

module.exports = { hlavni: hlavni, vyberUcty: vyberUcty, udrzbaDotaz: udrzbaDotaz };
