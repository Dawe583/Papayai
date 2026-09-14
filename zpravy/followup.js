/* Zpravy, follow-up stroj pro automatické MSG2/MSG3.
 *
 * Sleduje leady v li_leads a vytváří úlohy pro MSG2 (po 4 dnech)
 * a MSG3 (po 7 dnech) když lead neodpoví.
 *
 * Používá se v pomocník smyčce. */

'use strict';

const terminy = require('./render').terminy;
const { zaradDoFronty } = require('../moduly/96-lautomation');

/* ============================================================
 * MSG2: po 4 dnech bez odpovědi
 * ============================================================ */

async function vytvorMsg2(k, db) {
  /* Lead musí být ve stavu INVITED, ACCEPTED, MSG1, MSG2, MSG3
     a musí mít opener_status = 'approved' */
  const lide = await kliLeady(db, { 
    opener_status: 'approved',
    stage: ['INVITED', 'ACCEPTED', 'MSG1', 'MSG2', 'MSG3']
  });
  
  if (!lide.length) return { vytvoreno: 0, preskoceno: 0 };
  
  const filtrovani = lide.filter(x => {
    if (!x.last_msg_at) return false;
    const d = new Date(x.last_msg_at);
    const rozdil = Date.now() - d.getTime();
    return rozdil >= 4 * 24 * 60 * 60 * 1000; /* 4 dny */
  });
  
  let vytvoreno = 0, preskoceno = 0;
  for (const lead of filtrovani) {
    if (!lead.account) continue;
    const dupl = await db.li_jobs.findOne({
      lead_id: lead.id,
      kind: 'message',
      status: { $in: ['navrh', 'pending', 'running'] }
    });
    if (dupl) { preskoceno++; continue; }
    
    const text = lead.opener || 'Má smysl si povídat o spolupráci?';
    await zaradDoFronty(lead.account, 'message', [lead.id], text);
    vytvoreno++;
  }
  
  return { vytvoreno, preskoceno };
}

/* ============================================================
 * MSG3: po 7 dnech bez odpovědi (uzavření)
 * ============================================================ */

async function vytvorMsg3(k, db) {
  const lide = await kliLeady(db, { 
    stage: ['MSG1', 'MSG2', 'MSG3'],
    opener_status: 'sent'
  });
  
  if (!lide.length) return { vytvoreno: 0, preskoceno: 0 };
  
  const filtrovani = lide.filter(x => {
    if (!x.last_msg_at) return false;
    const d = new Date(x.last_msg_at);
    const rozdil = Date.now() - d.getTime();
    return rozdil >= 7 * 24 * 60 * 60 * 1000; /* 7 dní */
  });
  
  let vytvoreno = 0, preskoceno = 0;
  for (const lead of filtrovani) {
    if (!lead.account) continue;
    const dupl = await db.li_jobs.findOne({
      lead_id: lead.id,
      kind: 'message',
      status: { $in: ['navrh', 'pending', 'running'] }
    });
    if (dupl) { preskoceno++; continue; }
    
    const text = 'Chápu, že teď není prostor. Nechám to být. Kdyby se agenda ozvala, víte, kde mě najdete.';
    await zaradDoFronty(lead.account, 'message', [lead.id], text);
    vytvoreno++;
  }
  
  return { vytvoreno, preskoceno };
}

/* ============================================================
 * Hlavní funkce: spustí obě fáze
 * ============================================================ */

async function spustFollowup(db) {
  const msg2 = await vytvorMsg2(db);
  const msg3 = await vytvorMsg3(db);
  
  return { msg2, msg3 };
}

/* Pomocná: načtení leadů podle filtru */
async function kliLeady(db, filtr) {
  /* Implementace podle schématu li_leads */
  /* Pro jednoduchost vrací prázdné pole - implementace podle potřeby */
  return [];
}

module.exports = {
  vytvorMsg2,
  vytvorMsg3,
  spustFollowup,
  kliLeady
};