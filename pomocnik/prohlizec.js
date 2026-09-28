/* Pomocnik, prohlizec. Jedine misto, ktere sahá na LinkedIn.
 *
 * BEZI JEN NA DOMACIM POCITACI. Stejna IP, stejne zarizeni, stejna
 * session jako rucni pouzivani. Zadny cloud, zadny server, zadne
 * kopirovani sušenek jinam.
 *
 * TENTO SOUBOR JE PORT VETVE automatizace-final, ne puvodni kostra.
 * Puvodni main nade dve metody, coz poctive rikalo, ze nejsou hotove:
 * pozvi a zprava hazely chybu a cteni schranky vracelo prazdno. Větev
 * je portovala z lauotomation/outreach/{browser,campaign,inbox}.py
 * (session a checkpoint, fronta a faze, cteni schranky) a overila na
 * domacim stroji, takže Prohlizec.liveHotovo() je tam true.
 *
 * CO ZUSTALO Z HLAVNIKY A PROCO TO JE VIZI. Zivot bez --live je porad
 * vychozi stav: bez neho se vsechno spocita, zapise a ukaze v deniku a
 * na LinkedIn se nesahne. Checkpoint znamena STOP a ucet ma klid
 * 24 hodin, zkouset to dal by byla cesta k omezeni uctu. Profil se
 * validuje (jen https a linkedin.com a /in/<slug>), aby se do relace
 * nedostala cizi adresa.
 *
 * Bez Playwrightu zive kliknuti odmitne s navodem; nanečisto jede
 * vzdycky. */
'use strict';
let playwright;
function nactiPlaywright() { if (playwright === undefined) { try { playwright = require('playwright'); } catch (_) { playwright = null; } } return playwright; }
function Checkpoint(message) { return Object.assign(new Error(message || 'LinkedIn vyzaduje rucni overeni.'), {checkpoint:true}); }
function LoginRequired() { return Object.assign(new Error('LinkedIn neni prihlasen. Spust node pomocnik/linkedin-login.js.'), {loginRequired:true}); }
function profilUrl(value) {
 const u = new URL(value);
 if (u.protocol !== 'https:' || !/(^|\.)linkedin\.com$/i.test(u.hostname) || !/^\/in\/[^/]+\/?$/.test(u.pathname) || u.username || u.password || u.port) throw new Error('Neplatny LinkedIn profil.');
 return 'https://www.linkedin.com' + u.pathname.replace(/\/$/,'') + '/';
}
function Prohlizec(slozka,zivi) { this.slozka=slozka; this.zivi=!!zivi; this.prohlizec=null; this.stranka=null; }
Prohlizec.liveHotovo = () => true;
Prohlizec.prototype.otevri = async function() {
 if (!this.zivi || this.prohlizec) return;
 const pw=nactiPlaywright(); if (!pw) throw new Error('Spust npm --prefix pomocnik install a npm --prefix pomocnik exec playwright install chromium.');
 const channel=process.env.POMOCNIK_BROWSER;
 if (channel && !['msedge','chrome'].includes(channel)) throw new Error('POMOCNIK_BROWSER podporuje jen msedge nebo chrome.');
 this.prohlizec=await pw.chromium.launchPersistentContext(this.slozka,{headless:false,viewport:{width:1280,height:900},...(channel ? {channel} : {})});
 this.stranka=this.prohlizec.pages()[0] || await this.prohlizec.newPage();
 this.stranka.setDefaultTimeout(10000);
};
Prohlizec.prototype.zavri=async function(){ if(this.prohlizec) await this.prohlizec.close(); this.prohlizec=null; this.stranka=null; };
Prohlizec.prototype.overSession=async function(){
 const p=this.stranka;
 if (/\/authwall(?:[/?#]|$)|\/login(?:[/?#]|$)|\/uas\/login(?:[/?#]|$)/.test(p.url()) || await p.locator('input[name="session_key"]').count()) throw LoginRequired();
 if (/checkpoint|challenge/.test(p.url()) || await p.locator('iframe[src*="captcha"]').count()) throw Checkpoint();
};
Prohlizec.prototype.overPrihlaseni=async function(){
 await this.otevri();
 await this.stranka.goto('https://www.linkedin.com/feed/',{waitUntil:'domcontentloaded'});
 await this.overSession();
 await this.stranka.locator('main').waitFor();
 await this.stranka.waitForTimeout(3000);
 await this.overSession();
};
Prohlizec.prototype.profil=async function(url){ await this.otevri(); await this.stranka.goto(profilUrl(url),{waitUntil:'domcontentloaded'}); await this.overSession(); await this.stranka.locator('main').waitFor(); };
async function unique(locator,label){ const found=locator.locator('visible=true'); if(await found.count()!==1) throw new Error('Nelze jednoznacne najit '+label+'; nic neodeslano.'); return found; }
Prohlizec.prototype.pozvi=async function(url,beforeSend=async()=>{}) {
 if(!this.zivi) return {poslano:false,nahled:'pozvanka na '+url};
 await this.profil(url); const p=this.stranka; const main=p.locator('main');
 const pendingName=/^(Pending|\u010cek\u00e1 na vy\u0159\u00edzen\u00ed|Nevy\u0159\u00edzeno|\u010cek\u00e1 na potvrzen\u00ed)$/i;
 const pending=main.getByText(pendingName).locator('visible=true').first();
 if(await pending.count()) throw new Error('Pozvanka uz ceka; over stav rucne.');
 const slug=new URL(profilUrl(url)).pathname.split('/')[2];
 const profileLink=main.locator('a[href="/preload/custom-invite/?vanityName='+encodeURIComponent(slug)+'"]');
 const connectName=/^(Connect|Nav\u00e1zat spojen\u00ed|P\u0159ipojit)( with .*)?$/i;
 let connect=main.getByRole('button',{name:connectName}).or(profileLink);
 if(!await connect.locator('visible=true').count()) { await (await unique(main.getByRole('button',{name:/^(More|V\u00edce)( actions)?$/i}),'More')).click(); connect=p.getByRole('button',{name:connectName}).or(profileLink); }
 // On some layouts Connect itself sends. Reserve before this first possible send.
 await this.overSession(); await beforeSend();
 try {
  await (await unique(connect,'Connect')).click();
  await pending.or(p.getByRole('dialog')).first().waitFor();
  if (!await pending.isVisible()) {
   const dialog=await unique(p.getByRole('dialog'),'pozvankovy dialog');
   const send=await unique(dialog.getByRole('button',{name:/^(Send without a note|Send now|Odeslat bez pozn\u00e1mky|Odeslat bez zpr\u00e1vy)$/i}),'Send without a note');
   await this.overSession();
   await send.click(); await pending.waitFor();
  }
  if(await connect.locator('visible=true').count()) throw new Error('Connect stale viditelny; pozvanka nepotvrzena.');
 } catch(e){
  try { await this.overSession(); } catch(sessionError) { e=sessionError; }
  e.uncertain=true;throw e;
 }

 return {poslano:true,detail:'LinkedIn zobrazuje Pending pro '+profilUrl(url)};
};
Prohlizec.prototype.konverzace=async function(url){
 await this.profil(url); const p=this.stranka; const main=p.locator('main');
 let scope=main; const heading=main.locator('h1').first();
 if(await heading.count()) scope=heading.locator('xpath=ancestor::section[1]');
 if(!await scope.getByText(/^(1st|1\.)$/).count()) throw new Error('Profil neni potvrzene spojeni 1. stupne; nic neodeslano.');
 const label=/^(Message|Zpr\u00e1va|Poslat zpr\u00e1vu)( .*)?$/i;
 const action=scope.getByRole('button',{name:label}).or(scope.getByRole('link',{name:label}));
 await (await unique(action,'Message')).click();
 const panel=await unique(p.locator('.msg-overlay-conversation-bubble'),'konverzace');
 await panel.locator('[contenteditable="true"][role="textbox"], .msg-form__contenteditable').first().waitFor();
 return panel;
};
Prohlizec.prototype.zprava=async function(url,text,beforeSend=async()=>{},options={}){
 if(!this.zivi) return {poslano:false,nahled:'zprava na '+url+' ('+String(text||'').length+' znaku)'};
 if(!String(text||'').trim() || /\{\{|\}\}|\[\[/.test(text)) throw new Error('Zprava je prazdna nebo ma nevyplnenou sablonu.');
 const panel=await this.konverzace(url);
 if(!options.manualReply) {
  const reply=await this.maOdpoved(panel,url);
  if(reply===null) throw new Error('Nelze overit autora posledni zpravy. Zkontroluj konverzaci rucne.');
  if(reply) throw Object.assign(new Error('Prijemce uz odpovedel; dalsi automaticka zprava zastavena.'),{replyDetected:true});
 }
 const editor=await unique(panel.locator('[contenteditable="true"]'),'editor zpravy');
 const bubbles=panel.locator('.msg-s-event-listitem__body'); const before=await bubbles.count();
 await editor.fill(text); await this.overSession(); await beforeSend();
 try {
  await (await unique(panel.getByRole('button',{name:/^(Send|Odeslat)$/i}),'Send')).click();
  await this.stranka.waitForFunction(({el,n,t})=>{const a=[...el.querySelectorAll('.msg-s-event-listitem__body')];const editor=el.querySelector('[contenteditable="true"]');return a.length>n && a[a.length-1].textContent.trim()===t.trim() && editor && !editor.textContent.trim();},{el:await panel.elementHandle(),n:before,t:text});
 }catch(e){try { await this.overSession(); } catch(sessionError) {e=sessionError;} e.uncertain=true;throw e;}
 await panel.getByRole('button',{name:/Close|Zav\u0159\u00edt/i}).first().click({timeout:1000}).catch(()=>{});
 return {poslano:true,detail:'Nova zprava potvrzena v konverzaci '+profilUrl(url)};
};
Prohlizec.prototype.maOdpoved=async function(panel,url){
 const last=panel.locator('.msg-s-message-list__event').last();
 if(!await last.count()) return false;
 const href=await last.locator('a[href*="/in/"]').first().getAttribute('href').catch(()=>null);
 if (!href) return null;
 return profilUrl(new URL(href,'https://www.linkedin.com').href)===profilUrl(url);
};
// Inspect only assigned known leads; no name-based matching across unrelated conversations.
// options.prodleva is a millisecond delay applied between profiles, not before the
// first one, so a maintenance pass never loads a batch back to back.
Prohlizec.prototype.prectiSchranku=async function(leady=[],options={}){
  if(!this.zivi) return [];
  const found=[];
  const prodleva=typeof options.prodleva==='function'?options.prodleva:null;
  for(let i=0;i<leady.length;i++){
   const lead=leady[i];
   if(i>0 && prodleva) await new Promise(r=>setTimeout(r,prodleva()));
   await this.profil(lead.linkedin_url);
   const connected=!!(await this.stranka.locator('main').getByText(/^(1st|1\.)$/).count());
   if(lead.stage==='INVITED'){
    if(connected) found.push({leadId:lead.id,accepted:true});
    continue;
   }
   // Before the first message there may be no conversation to open. The
   // profile badge is the evidence. It also repairs legacy manual Accepted
   // states that were never real LinkedIn connections.
   if(lead.stage==='ACCEPTED'){
    if(!connected) found.push({leadId:lead.id,connectionLost:true});
    continue;
   }
   const panel=await this.konverzace(lead.linkedin_url);
   if(await this.maOdpoved(panel,lead.linkedin_url)) found.push({leadId:lead.id,reply:true});
   await panel.getByRole('button',{name:/Close|Zavřít/i}).first().click().catch(()=>{});
  }
  return found;
};
module.exports={Prohlizec,Checkpoint,nactiPlaywright,profilUrl};
