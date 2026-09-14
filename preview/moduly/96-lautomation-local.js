/* Automatizace, místní čtečka li_* tabulek.
 *
 * Nahrazuje volání k externímu LAutomation projektu čtením
 * z vlastních tabulek li_accounts, li_targets, li_companies,
 * li_leads, li_jobs, li_actions, li_settings, li_search_usage.
 *
 * Všechny funkce vracejí Promise pro konzistenci s původním API. */

'use strict';

/* ============================================================
 * Leady s vazbou na firmy
 * ============================================================ */

function nactiLeadyLokalne(db) {
  if (!db) return Promise.resolve([]);
  
  const leady = db.li_leads || [];
  const firmy = db.li_companies || [];
  
  /* Vytvoří mapu firem pro rychlé vyhledávání */
  const mapaFirem = {};
  firmy.forEach(function (f) {
    if (f && f.id) mapaFirem[f.id] = f;
  });
  
  return Promise.resolve(
    leady
      .filter(function (l) { return l && l.id; })
      .map(function (l) {
        const firma = l.company_id ? mapaFirem[l.company_id] : null;
        return {
          id: l.id,
          full_name: l.full_name || '',
          title: l.title || '',
          stage: l.stage || 'NEW',
          linkedin_url: l.linkedin_url || '',
          xray_url: l.xray_url || '',
          created_at: l.created_at || '',
          company_id: l.company_id || '',
          company: firma ? {
            name: firma.name || '',
            segment: firma.segment || '',
            job_url: firma.job_url || '',
            job_title: firma.job_title || ''
          } : null
        };
      })
      .sort(function (a, b) { return (b.id || 0) - (a.id || 0); })
      .slice(0, 50)
  );
}

/* ============================================================
 * Sends: akce dne + limity
 * ============================================================ */

function nactiPosilaniLokalne(db) {
  if (!db) return Promise.resolve({
    akce: [], limity: { invite: 15, message: 30 }, fronta: 0, dny: [], cekaNa: 0
  });
  
  const den = new Date().toISOString().slice(0, 10);
  const akce = (db.li_actions || [])
    .filter(function (a) { 
      return a && a.day === den && a.dry_run === false; 
    });
  
  const limity = { invite: 15, message: 30 };
  (db.li_settings || []).forEach(function (s) {
    if (s && s.key === 'daily_invite_limit') limity.invite = Number(s.value) || 15;
    if (s && s.key === 'daily_message_limit') limity.message = Number(s.value) || 30;
  });
  
  const pozvanky = akce.filter(function (a) { return a.kind === 'invite'; }).length;
  const zpravy = akce.filter(function (a) { return a.kind === 'message'; }).length;
  
  const fronta = (db.li_jobs || [])
    .filter(function (j) { return j && j.kind === 'invite' && j.status === 'pending'; })
    .length;
  
  const cekajici = (db.li_leads || [])
    .filter(function (l) { return l && l.opener_status === 'draft'; })
    .length;
  
  /* Čtrnáct dní historie */
  const odKdy = new Date(Date.now() - 13 * 24 * 60 * 60 * 1000);
  const odDen = odKdy.toISOString().slice(0, 10);
  const dny = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(new Date().getDate() - i);
    const denStr = d.toISOString().slice(0, 10);
    const pocet = (db.li_actions || [])
      .filter(function (a) { 
        return a && a.day === denStr && a.dry_run === false; 
      }).length;
    dny.push({ jmeno: ['Ne','Po','Út','St','Čt','Pá','So'][new Date(denStr).getDay()], hodnota: pocet });
  }
  
  const limityDnes = { invite: 15, message: 30 };
  return {
    akce, limityDnes: { invite: 15, message: 30 }, fronta, dny, cekaNa: 0
  };
}

/* ============================================================
 * Accounts: schránky a jejich výkon
 * ============================================================ */

function nactiUctyLokalne(db) {
  if (!db) return Promise.resolve({ ucty: [], limity: { invite: 15, message: 30 }, strop: 15 + 30, dnesCelkem: 0 });
  
  const ucty = (db.li_accounts || []).filter(function (u) { return u && u.id && u.active !== false; });
  const akce = db.li_actions || [];
  const limity = { invite: 15, message: 30 };
  
  (db.li_settings || []).forEach(function (s) {
    if (s && s.key === 'daily_invite_limit') limity.invite = Number(s.value) || 15;
    if (s && s.key === 'daily_message_limit') limity.message = Number(s.value) || 30;
  });
  
  const strop = 15 + 30;
  const den = new Date().toISOString().slice(0, 10);
  const od = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  
  const mapa = {};
  const poradi = [];
  
  (db.li_actions || []).forEach(function (a) {
    if (!a || a.dry_run) return;
    if (a.day < od || a.day > den) return;
    const k = a.account ? String(a.account).trim().toLowerCase().split('@')[0] : '';
    if (!k) return;
    if (!mapa[k]) {
      mapa[k] = { jmeno: a.account, dnes: 0, chyby: 0, odeslano: '', chyba: '', duvod: '', stav: '', strop: 0 };
      poradi.push(k);
    }
    const r = mapa[k];
    if (a.day === new Date().toISOString().slice(0, 10) && !/fail|error/i.test(String(a.kind || ''))) {
      r.dnes++;
      r.odeslano = a.day;
    }
    if (/fail|error/i.test(String(a.kind || ''))) {
      r.chyby++;
      r.duvod = String(a.detail || '').slice(0, 40);
      if (!r.posledniChyba || a.day > r.posledniChyba) r.posledniChyba = a.day;
    }
  });
  
  const uctySeznam = poradi.map(function (k) {
    return mapa[k];
  });
  
  const dnesCelkem = Object.values(mapa).reduce((s, u) => s + (u.dnes || 0), 0);
  
  return { ucty, limity: { invite: 15, message: 30 }, strop: 15 + 30, dnesCelkem: 0 };
}

/* ============================================================
 * Replies: odpovědi a koncepty
 * ============================================================ */

function nactiOdpovediLokalne(db) {
  if (!db) return Promise.resolve({ seznam: [], pocty: {}, koncepty: 0 });
  
  const lide = db.li_leads || [];
  const odpovedi = lide.filter(function (l) { 
    return l && l.reply_needs_review && l.stage !== 'CLOSED'; 
  });
  
  const pocty = { ceka: 0, odpoved: 0, koncept: 0 };
  lide.forEach(function (l) {
    if (!l) return;
    if (l.reply_needs_review) pocty.ceka++;
    if (l.stage === 'REPLIED') pocty.odpoved++;
    if (l.opener_status === 'draft' && l.opener) pocty.koncept++;
  });
  
  const seznam = odpovedi
    .sort(function (a, b) { return (b.last_msg_at || '').localeCompare(a.last_msg_at || ''); })
    .slice(0, 20)
    .map(function (x) {
      return {
        id: x.id,
        full_name: x.full_name || '',
        title: x.title || '',
        linkedin_url: x.linkedin_url || '',
        xray_url: x.xray_url || '',
        stage: x.stage || 'NEW',
        opener: x.opener || '',
        opener_status: x.opener_status || 'draft',
        reply_needs_review: x.reply_needs_review || false,
        last_msg_at: x.last_msg_at || '',
        replied_at: x.replied_at || ''
      };
    });
  
  return { seznam, pocty, koncepty: 0 };
}

/* ============================================================
 * Hlavní export
 * ============================================================ */

module.exports = {
  nactiLeadyLokalne,
  nactiPosilaniLokalne,
  nactiUctyLokalne,
  nactiOdpovediLokalne
};