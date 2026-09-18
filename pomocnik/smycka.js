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
 *            POMOCNIK_URL=... POMOCNIK_KLIC=... POMOCNIK_UCET=max node pomocnik/smycka.js
 * Prihlaseni: jednou rucne `node pomocnik/prihlas.js` s POMOCNIK_URL,
 * POMOCNIK_KLIC (verejny klic), POMOCNIK_EMAIL a POMOCNIK_HESLO. Heslo
 * se pouzije jen pri tom jednom prihlaseni a nikam se neuklada: dal se
 * vozi refresh token ze slozky profil/ (gitignore). Sluzba pak bezi jen
 * s URL, klicem a uctem, heslo v prostredi sluzby nikdy nelezi.
 *
 * JEDNO ZARIZENI, JEDEN UCET. POMOCNIK_UCET (napr. max) rika, ktery
 * radek z li_accounts tenhle stroj obsluhuje. Bez nej se nestartuje:
 * stroj, ktery by bral frontu vsech uctu, by sahal na cizi schranku. */

'use strict';

const path = require('path');
const { Klient } = require('./klient');
const { smiSe, cekaniPred, pracovniDoba } = require('./rozpocet');
const { smiUloha, seradFrontu, cistychSchvaleni, uklidRozhodni } = require('./fronta');
const { opravStage } = require('./oprava');
const { Prohlizec, Checkpoint } = require('./prohlizec');
const { zaloguj } = require('./zaznam');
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
const UDRZBA_PO_MINUTACH = 180;
const KLID_PO_CHECKPOINTU = 24 * 3600000;
const DAVKA = 20;

function cekej(ms) {
  return new Promise(function (res) { setTimeout(res, ms); });
}

/* Ktery radek z li_accounts smi tenhle stroj brat. Vraci prazdno,
   kdyz ucet v seznamu neni nebo je vypnuty: stroj pak nebere nic,
   ale cizi frontu nevezme nikdy. Ciste kvuli testu nasucho. */
function vyberUcty(seznam, mujUcet) {
  return (Array.isArray(seznam) ? seznam : []).filter(function (u) {
    return u && u.id === mujUcet && u.active !== false;
  });
}

async function hlavni() {
  const zivi = process.argv.indexOf('--live') >= 0;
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
  /* Ziva pojistka: klikaci metody v prohlizec.js jsou zatim kostry.
     Ostry rezim by zapsal audit a pak spadl, takze se vubec nespousti.
     Bez --live jede nahled: cte frontu, nic nezapisuje, na nic nesaha. */
  if (zivi && !Prohlizec.liveHotovo()) {
    console.log('SMYCKA zive klikani neni hotove: portuj prohlizec.js doma a over tri akce rucne. Bez --live jede nahled.');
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
      prep.autopilotPozvanky = mapa.autopilot_invite === true;
      return mapa;
    } catch (e) {
      return null;
    }
  }

  /* Jen muj ucet, nikdy fronta cizich. Kdyz muj radek v tabulce
     neni nebo je vypnuty, stroj stoji a ceka: lepsi nez sahnout vedle. */
  async function ucty() {
    try {
      const vse = await klient.cti('li_accounts', '?select=id,label,active,autopilot&order=id.asc');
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
      '?select=id,full_name,linkedin_url,stage,variant,account,opener,opener_status&' +
      'id=eq.' + encodeURIComponent(uloha.lead_id));
    const lead = (Array.isArray(leady) && leady[0]) || null;
    if (!lead) {
      await klient.oprav('li_jobs', '?id=eq.' + encodeURIComponent(uloha.id),
        { status: 'failed', last_error: 'lead zmizel', finished_at: new Date().toISOString() });
      return;
    }
    /* Straz stavu: triage je rychlejsi nez fronta. Kdo mezitim
       odepsal nebo byl vyrazen, toho uz nic nechodi: uloha se rusi,
       ne odesila. */
    if (lead.stage === 'REPLIED' || lead.stage === 'CLOSED') {
      await klient.oprav('li_jobs', '?id=eq.' + encodeURIComponent(uloha.id),
        { status: 'cancelled', last_error: 'lead je ' + lead.stage, finished_at: new Date().toISOString() });
      zaloguj(ucet + ': uloha zrusena, lead je ' + lead.stage);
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
      /* Straz openeru: bez textu od cloveka jde ven jen schvaleny
         opener. Neschvaleny koncept v autopilotu zustane lezet a
         uloha padne s duvodem, neodejde nikdy potichu. */
      let text = (uloha.payload && uloha.payload.text) || '';
      if (!text && lead.opener_status === 'approved') text = lead.opener || '';
      if (!text) {
        await klient.oprav('li_jobs', '?id=eq.' + encodeURIComponent(uloha.id),
          { status: 'failed', last_error: 'opener neschvalen', finished_at: new Date().toISOString() });
        zaloguj(ucet + ': zprava bez schvaleneho textu, uloha padla');
        return;
      }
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

  /* Samozakladani: autopilot si objednava pozvanky sam do rozpoctu.
     Bere nove leady s profilem sveho uctu (nebo bez uctu se shodnym
     segmentem, ty si privlastni), nejstarsi prvni. Unikat v databazi
     jisti dvojklik i zavod s rucni davkou: druhy zapis stejne trojice
     neprojde a tady se preskoci potichu. */
  async function samoobsluha(ucet, rozpocet) {
    if (rozpocet <= 0) return;
    let ceka = 0;
    try {
      const fronta = await klient.cti('li_jobs',
        '?select=id&account=eq.' + encodeURIComponent(ucet) +
        '&kind=eq.invite&status=in.(pending,running)&limit=100');
      ceka = Array.isArray(fronta) ? fronta.length : 0;
    } catch (e) {
      return;
    }
    let misto = Math.min(rozpocet - ceka, 10);
    if (misto <= 0) return;
    let lide = [];
    try {
      lide = await klient.cti('li_leads',
        '?select=id,account,stage,linkedin_url,profile_needs_review,company_id' +
        '&stage=eq.NEW&order=id.asc&limit=100');
    } catch (e) {
      return;
    }
    let firmy = [];
    try {
      firmy = await klient.cti('li_companies', '?select=id,segment&limit=2000');
    } catch (e) { firmy = []; }
    const segment = {};
    (Array.isArray(firmy) ? firmy : []).forEach(function (f) {
      if (f && f.id) segment[f.id] = f.segment || 'admin';
    });
    let segmentyUctu = null;
    try {
      const ucty = await klient.cti('li_accounts',
        '?select=segments&id=eq.' + encodeURIComponent(ucet));
      segmentyUctu = (ucty[0] && ucty[0].segments) || null;
    } catch (e) { segmentyUctu = null; }
    let pridano = 0;
    for (const lead of (Array.isArray(lide) ? lide : [])) {
      if (misto <= 0) break;
      if (!lead || !lead.id || !lead.linkedin_url || lead.profile_needs_review) continue;
      if (lead.account && lead.account !== ucet) continue;
      if (Array.isArray(segmentyUctu) && segmentyUctu.length &&
          segmentyUctu.indexOf(segment[lead.company_id] || 'admin') < 0) continue;
      try {
        if (!lead.account) {
          await klient.oprav('li_leads', '?id=eq.' + encodeURIComponent(lead.id), { account: ucet });
        }
        await klient.vloz('li_jobs', [{
          id: 'lj' + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100),
          account: ucet, kind: 'invite', lead_id: lead.id,
          payload: {}, status: 'pending', requested_by: ''
        }]);
        pridano++;
        misto--;
      } catch (e) {
        /* Unikat nebo zavod s rucni davkou: preskocit a jet dal. */
      }
    }
    if (pridano) zaloguj(ucet + ': autopilot zaradil ' + pridano + ' pozvanek');
  }

  /* Metar uvislych behu: running starsi 15 minut zpet do pending,
     po tretim pokusu do failed. Bez nej by chciplej pomocnik nechal
     ulohu viset naporad a lead by se nikdy neozval. */
  async function uklidBehu() {
    let ulohy = [];
    try {
      ulohy = await klient.cti('li_jobs',
        '?select=id,attempts,started_at&status=eq.running&limit=100');
    } catch (e) {
      return;
    }
    for (const u of (Array.isArray(ulohy) ? ulohy : [])) {
      if (!u || !u.id) continue;
      const zacatek = u.started_at ? new Date(u.started_at).getTime() : 0;
      const verdikt = uklidRozhodni(u.attempts, zacatek, Date.now());
      if (!verdikt) continue;
      try {
        if (verdikt === 'failed') {
          await klient.oprav('li_jobs', '?id=eq.' + encodeURIComponent(u.id),
            { status: 'failed', last_error: 'zaseknuto za behu', finished_at: new Date().toISOString() });
          zaloguj('metar: uloha ' + u.id + ' padla jako zaseknuta');
        } else {
          await klient.oprav('li_jobs', '?id=eq.' + encodeURIComponent(u.id),
            { status: 'pending', started_at: null });
          zaloguj('metar: uloha ' + u.id + ' zpet ve fronte');
        }
      } catch (e) { /* priste */ }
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
    /* Suchy rezim: nahled a dost. Zadne brani, zadne zapisy. */
    if (!zivi) {
      await nahledFronty(ucet.id);
      await ozviSe(ucet.id, 'ok, rezim nahled');
      return;
    }
    /* Samozakladani autopilota: pozvanky si bere sam do rozpoctu. */
    if (prep.autopilotPozvanky && ucet.autopilot === true) {
      await samoobsluha(ucet.id, rozpocet);
    }
    /* Follow-up MSG2/MSG3: jen zaradi navrhy do fronty, nic neodesila.
       S autopilotem jde navrh rovnou jako pending (zapnuty prepinac je
       to schvaleni), bez nej jako navrh na klik Odeslat v appce. Bez
       slozky zpravy/ vedle pomocnik/ se neplanuje, fronta jede dal. */
    if (!followup) {
      if (!followupZprava) {
        followupZprava = true;
        zaloguj('follow-up se neplanuje: vedle pomocnik/ chybi zpravy/');
      }
    } else {
      try {
        const fr = await followup.planuj(klient, ucet.id, {
          autopilot: prep.autopilotZprav === true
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
      await uklidBehu();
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

module.exports = { hlavni: hlavni, vyberUcty: vyberUcty };
