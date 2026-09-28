/* Papayai backend executes research; local helpers only perform approved sends.
 * The batch stays in memory. Supabase lease prevents duplicate paid research. */
'use strict';
const {randomUUID} = require('node:crypto');
const {over} = require('./overit');
const {sber,najdiProfilyOsob} = require('./sber');
const {audit} = require('./audit');
const {priprav} = require('./analyza');
const {researchPerson} = require('./profile-research');
const {publicHttp}=require('./public-http');
const {renderBalicek} = require('../zpravy/render');
const plan = require('./plan');
const DEFAULTS = {inzeraty:false};
// These bounds keep one Edge invocation short. They are batch sizes, not
// weekly or monthly quotas, and they are not a budget: raising them costs
// Serper and Places credits, which is a decision the operator makes in
// Papayai, not here. What actually ends a run is the wall clock, checked
// by beforeDeadline, and a partial run still records what it found.
const RUN_COMPANIES = 20, RUN_SERPER_REQUESTS = 120, RUN_PLACES_REQUESTS = 20;
// Retries of a known person are worth doing, but they must never cost a
// run its search. See proved(): this is a share of the batch, not a
// branch that replaces it.
const RETRY_NA_BEH = 3;
// PostgreSQL JSONB rejects NUL and lone UTF-16 surrogates. Sanitize after
// all excerpt truncation, which can otherwise split a valid astral character.
function databaseValue(value) {
  return JSON.parse(JSON.stringify(value,(_key,item)=>typeof item==='string'?item.replace(/\u0000/g,'').toWellFormed():item));
}
function profile(value) {
  try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password && !u.port && /^(www\.)?linkedin\.com$/.test(u.hostname) && /^\/in\/[^/]+\/?$/.test(u.pathname) ? 'https://www.linkedin.com' + u.pathname.replace(/\/$/,'').toLowerCase() : ''; } catch { return ''; }
}
function verifiedDraft(url,draft) {
  const data=draft&&draft.data;
  return !!(profile(url)&&draft&&String(draft.opener||'').trim()&&data&&
    data.generated_opener===draft.opener&&!data.draft_error&&
    data.profileResearch?.status==='verified'&&profile(data.profileResearch.url)===profile(url)&&
    data.personalization?.status==='ready');
}
async function all(client, table, query) {
  const rows = [];
  for (let offset=0;;offset+=500) {
    const page = await client.cti(table,query+'&limit=500&offset='+offset);
    if (!Array.isArray(page)) throw new Error('Invalid '+table+' response');
    rows.push(...page); if(page.length<500) return rows;
  }
}
async function beforeDeadline(promise,signal) {
  if(!signal)return promise;
  if(signal.aborted)throw new Error('Backend research deadline reached');
  let abort;
  try{return await Promise.race([promise,new Promise((_,reject)=>{abort=()=>reject(new Error('Backend research deadline reached'));signal.addEventListener('abort',abort,{once:true});})]);}
  finally{signal.removeEventListener('abort',abort);}
}
function config(settings, targets, cursor=0) {
  const c = {...DEFAULTS,...settings};
  if(c.mode!==undefined&&!['services','manual'].includes(c.mode))throw new Error('Invalid discovery mode');
  if(c.mode==='services')targets=plan.targets(c,cursor);
  // Ignore old user-configured provider budgets. Provider exhaustion is
  // reported by the provider and a replacement key makes the next run work.
  c.tydenniLimit=RUN_COMPANIES;
  c.serperNaBeh=RUN_SERPER_REQUESTS;
  c.placesNaBeh=RUN_PLACES_REQUESTS;
  c.cile=targets.filter(t=>t.active&&!t.smazano).flatMap(t=>(t.countries?.length?t.countries:['CZ']).map(country=>({
    id:t.id,label:t.label,segment:t.segment,zeme:country,aktivni:true,service_id:t.service_id||t.data?.service_id,
    pozitivni:t.keywords||[],negativni:t.data?.negative_keywords||[],kraje:t.regions||[],nace:t.nace_prefixes||[],
    places:t.data?.places||{dotazy:[]},jobs_cz_rubriky:t.data?.jobs_cz_rubriky||[],profesia_rubriky:t.data?.profesia_rubriky||[]
  })));
  return c;
}
function untouchedDraft(lead,owner) {
  if(!lead?.id||lead.smazano||lead.stage!=='NEW'||lead.opener_status!=='draft'||typeof lead.zmeneno!=='string'||!lead.zmeneno)return false;
  if(!lead.opener)return true;
  if(!lead.data?.researched_at)return false;
  if(typeof lead.data.generated_opener==='string'&&lead.data.generated_opener===lead.opener)return true;
  if(!owner||!lead.data.kontext||!lead.data.balicek)return false;
  const rendered=renderBalicek(lead.data.balicek,lead.data.kontext,{li_accounts:[owner]});
  return !rendered.chyba&&rendered.msg1===lead.opener;
}
function retryBatch(companies,leads,accounts,account,requestedAt) {
  const sender=accounts.find(a=>a.id===account&&a.active&&!a.smazano&&a.owner_user_id);
  if(!sender)return [];
  const allowedKinds=['registry','job_listing','places','search_result','company_website'];
  const sources=value=>(Array.isArray(value)?value:[]).filter(s=>s&&allowedKinds.includes(s.kind)).slice(0,20).map(s=>({
    url:s.url,title:String(s.title||'').slice(0,300),quote:String(s.quote||'').slice(0,1000),kind:s.kind,
    ...(['ares_api','listing_html','places_api','serper_api','html'].includes(s.retrievedVia)?{retrievedVia:s.retrievedVia}:{}),pageFetched:s.pageFetched===true&&s.kind!=='places'&&s.kind!=='search_result'
  }));
  const terminalResearchError=value=>/^(Current profile identity\/company could not be verified|No bounded profile evidence returned|Analysis returned an unsupported profile quote|Profile researched, but no supported service proposal was found|Service proposal has no valid supporting profile evidence)$/.test(String(value||''));
  const candidates=leads.filter(l=>l.account===account&&profile(l.linkedin_url)&&l.data?.researched_at&&untouchedDraft(l,sender)&&
    (l.data.research_version!=='profile-personalization-v1'||l.data.profileResearch?.status!=='verified'||l.data.personalization?.status!=='ready'||l.data.draft_error)&&
    (l.data.profileResearch?.status==='pending'||Date.parse(l.data.researched_at)<=Date.now()-86400000||
      (Date.parse(requestedAt)>Date.parse(l.data.researched_at)&&!/^Profile scraper HTTP [45][0-9]{2}$/.test(String(l.data.profileResearch?.error||''))&&
       !terminalResearchError(l.data.profileResearch?.error))))
    .sort((a,b)=>Date.parse(a.data.researched_at)-Date.parse(b.data.researched_at));
  for(const lead of candidates){
    const f=companies.find(c=>c.id===lead.company_id&&!c.smazano&&!c.excluded);if(!f)continue;
    const batch=[{name:f.name,nameNorm:f.name_norm,zeme:f.country,segment:f.segment,score:f.score||0,excluded:false,
      jobSalaryMin:f.job_salary_min||0,jobTitle:f.job_title||'',jobUrl:f.job_url||'',jobPosted:f.job_posted||null,ico:f.ico||'',nace:f.nace||'',region:f.region||'',
      website:f.data?.website||'',audit:f.data?.audit||[],sources:sources(f.data?.sources),
      ...(f.data?.service_id?{service_id:f.data.service_id}:{}),...(f.data?.websiteEvidence?{websiteEvidence:f.data.websiteEvidence}:{}),
      lide:[{jmeno:lead.full_name,funkce:lead.title||'',linkedinUrl:profile(lead.linkedin_url),xrayUrl:'',sources:sources(lead.data?.sources)}]}];
    if(!over(batch)){
      Object.defineProperty(batch[0].lide[0],'cachedResearch',{value:lead.data?.profileResearch||null,enumerable:false});
      return batch;
    }
  }
  return [];
}
async function importuj(client, batch, accounts, targets, beforeWrite=async()=>{}, preferredAccount='', serviceIds=null, research=researchPerson) {
  const invalid = over(batch); if(invalid) throw new Error('Invalid hunt batch: '+invalid);
  const companies = await all(client,'li_companies','?select=id,name_norm,country,segment,excluded,smazano,discovery_completed_at&order=id.asc');
  const leads = await all(client,'li_leads','?select=*&order=id.asc');
  const key=f=>[f.name_norm||f.nameNorm,f.country||f.zeme,f.segment].join('|');
  const known = new Map(companies.map(f=>[key(f),f]));
  const profiles = new Set(leads.map(l=>profile(l.linkedin_url)).filter(Boolean));
  const people = new Set(leads.map(l=>l.company_id+'|'+String(l.full_name).toLocaleLowerCase()));
  const senders=accounts.filter(a=>a.active&&!a.smazano);
  let added=0,created=0,drafts=0,updated=0,foundProfiles=0;
  for(const f of batch) {
    let company=known.get(key(f))||companies.find(row=>row.name_norm===f.nameNorm&&row.country===f.zeme);
    if(!company) {
      company={id:'lc'+randomUUID(),name:f.name,name_norm:f.nameNorm,country:f.zeme,segment:f.segment,
        target:targets.find(t=>t.active&&t.segment===f.segment&&(t.countries||[]).includes(f.zeme))?.id||null,
        ico:f.ico||'',nace:f.nace||'',region:f.region||'',job_title:f.jobTitle||'',job_url:f.jobUrl||'',
        job_salary_min:f.jobSalaryMin||0,job_posted:f.jobPosted||null,score:f.score||0,
        excluded:!!f.excluded,excluded_why:f.excludedWhy||'',data:{website:f.website||'',audit:f.audit||[],sources:f.sources||[],selectionReasons:f.selectionReasons||[],service_id:f.service_id||null,websiteEvidence:f.websiteEvidence||null}};
      await beforeWrite(); await client.vloz('li_companies',databaseValue([company])); known.set(key(f),company); created++;
    }
    if(company.excluded||company.smazano||f.excluded) continue;
    for(const c of f.lide||[]) {
      const url=profile(c.linkedinUrl), name=company.id+'|'+String(c.jmeno).toLocaleLowerCase();
      const eligible=senders.filter(a=>(a.segments||[]).includes(f.segment)||a.id===preferredAccount&&!(a.segments||[]).length);
      const sender=eligible.find(a=>a.id===preferredAccount)||eligible.sort((a,b)=>a.id.localeCompare(b.id))[0];
      const existing=leads.find(l=>(url&&profile(l.linkedin_url)===url)||(l.company_id===company.id&&String(l.full_name).toLocaleLowerCase()===String(c.jmeno).toLocaleLowerCase()));
      if(url)foundProfiles++;
      if(existing) {
        if(existing.company_id!==company.id)continue;
        // Enrich an incomplete, untouched discovery on a later successful search.
        // Never replace human edits, approval, conversation state or sender ownership.
        const owner=existing.account?senders.find(a=>a.id===existing.account):sender;
        if(untouchedDraft(existing,owner)) {
          const subject=serviceIds?{...f,service_ids:serviceIds}:f;
          await beforeWrite();
          const evidence=await research(subject,c);
          const draft=priprav(subject,{...c,...evidence},owner);
          const changes={...draft,data:{...existing.data,...draft.data},profile_needs_review:!verifiedDraft(url||existing.linkedin_url,draft)};
          if(!existing.account&&owner)changes.account=owner.id;
          if(!existing.linkedin_url&&url)changes.linkedin_url=url;
          await beforeWrite();
          const openerMatch=existing.opener?'&opener=eq.'+encodeURIComponent(existing.opener):'&or=(opener.is.null,opener.eq.)';
          const query='?id=eq.'+encodeURIComponent(existing.id)+'&stage=eq.NEW&opener_status=eq.draft'+openerMatch+'&smazano=eq.false&zmeneno=eq.'+encodeURIComponent(existing.zmeneno);
          const rows=await client.pozadavek('li_leads'+query,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(databaseValue(changes))});
          if(Array.isArray(rows)&&rows.length){updated++;if(draft.opener)drafts++;}
        }
        continue;
      }
      if((url&&profiles.has(url))||people.has(name)) continue;
      const subject=serviceIds?{...f,service_ids:serviceIds}:f;
      await beforeWrite();
      const evidence=await research(subject,c);
      const draft=priprav(subject,{...c,...evidence},sender);
      await beforeWrite();
      await client.vloz('li_leads',databaseValue([{id:'ll'+randomUUID(),company_id:company.id,full_name:c.jmeno||'',title:c.funkce||'',
        linkedin_url:url||null,xray_url:c.xrayUrl||'',stage:'NEW',variant:'A',account:sender?.id||null,
        profile_needs_review:!verifiedDraft(url,draft),...draft}]));
      if(draft.opener)drafts++;
      if(url) profiles.add(url); people.add(name); added++;
    }
    // Mark only after every lead write succeeds. A crash after company insertion
    // must leave that company eligible for recovery in a later discovery run.
    if(!company.discovery_completed_at){
      await beforeWrite();
      await client.oprav('li_companies','?id=eq.'+encodeURIComponent(company.id),{discovery_completed_at:new Date().toISOString()});
    }
  }
  return {companies:created,leads:added,updated,drafts,profiles:foundProfiles};
}
async function proved(client, account, deps={}) {
  const env=deps.env||process.env;
  // `li_hunt_state` ma uz radek na kazdou schranku, ne jeden radek
  // vsech. Filtr na `account` je tu proto, aby si tri lovici nepletli
  // stav: bez nej by kazdy videl posledni beh kohokoli.
  const previous=await client.cti('li_hunt_state','?select=status,last_finished_at,requested_at,last_started_at,run_number&account=eq.'+encodeURIComponent(account)+'&limit=1');
  const requestedAt=previous[0]?.requested_at;
  const retryAt=Date.parse(previous[0]?.last_finished_at)+15*60000;
  if(previous[0]?.status==='failed'&&retryAt>Date.now()&&!(Date.parse(requestedAt)>Date.parse(previous[0]?.last_finished_at)))return {skipped:true,retryAt:new Date(retryAt).toISOString()};
  const token=await client.rpc('li_claim_hunt',{account_key:account});
  if(!token) return {skipped:true};
  try {
    const rows=await client.cti('li_settings','?select=key,value&key=eq.hunt_config');
    const targets=await all(client,'li_targets','?select=*&order=id.asc');
    const runState=await client.cti('li_hunt_state','?select=run_number&account=eq.'+encodeURIComponent(account)+'&limit=1');
    const c=config(rows[0]?.value||{},targets,Math.max(0,Number(runState[0]?.run_number||1)-1));
    if(!c.cile.length) throw new Error('Add an active search target in Papayai');
    const existingCompanies=await all(client,'li_companies','?select=*&order=id.asc');
    const accounts=await all(client,'li_accounts','?select=*&order=id.asc');
    const sender=accounts.find(a=>a.id===account&&a.active&&!a.smazano&&a.owner_user_id);
    c.tydenniLimit=Math.min(RUN_COMPANIES,deps.maxCompanies||RUN_COMPANIES);
    if(!env.SERPER_KEY&&!deps.collect&&!deps.research) throw new Error('SERPER_KEY is missing from Papayai backend secrets.');
    const month=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Prague',year:'numeric',month:'2-digit'}).format(new Date()).slice(0,7);
    const assertAllowed=async()=>{
      if(deps.signal?.aborted)throw new Error('Backend research deadline reached');
      // LEASE JE NA UCETU. Kontroluje se token a konec
      // rezervace stejneho uctu, ne ciziho behu.
      // hunt_enabled se od 20260926190000 porovnava na
      // true, ne na false: sloupec je boolean not null
      // default false, takze radek stavu je sám povoleni a
      // rezervace bez zapnuteho radku vubec nevznikne
      // (li_claim_hunt vraci null). Toto cteni je druhy
      // kovovy zamek proti behu, ktery nekontroluje
      // udaj, na kterem rezervace vznikla, takze chybi sloupce
      // nebo jineho uctu ma byt stejne zastaveni jako
      // vypnuty vypinac. Dve rozpoctove fixture
      // (lihunt/recurring-test.cjs a lihunt/pipeline-test.cjs)
      // sloupec od 26. zari nesou, takze stricte porovnani
      // neni obchod za jejich svet.
      const state=await client.cti('li_hunt_state','?select=status,run_token,lease_expires_at,hunt_enabled&account=eq.'+encodeURIComponent(account)+'&limit=1');
      if(state[0]?.status!=='running'||state[0]?.run_token!==token||state[0]?.hunt_enabled!==true||!(Date.parse(state[0]?.lease_expires_at)>Date.now())) throw new Error('Hunt lease expired; stopped before another request');
      // Vypinac lovu je na uctu, ne v jednom nastaveni pro
      // cely pocet, takze se tu porovnava jen autopilot_stop a
      // autopilot_hunt.
      const switches=await client.cti('li_settings','?select=key,value&key=in.(autopilot_stop,autopilot_hunt)');
      const s=Object.fromEntries(switches.map(x=>[x.key,x.value]));
      if(s.autopilot_stop===true||s.autopilot_hunt!==true) throw new Error('Hunting stopped from Papayai');
      const sender=await client.cti('li_accounts','?select=active,smazano,owner_user_id&id=eq.'+encodeURIComponent(account)+'&limit=1');
      if(!sender[0]?.active||sender[0]?.smazano||!sender[0]?.owner_user_id)throw new Error('Hunting account is no longer active or bound');
    };
    const onUsage=async (source,credits=1)=>{
      await assertAllowed();
      // SPOTREBA JDE SKRZ FUNKCI, NE DO TABULKY. Klient bezi na
      // service_role, ktery RLS obchazi, takze kontrola v tomhle
      // souboru by byla obejitelná a nestala by nic.
      // public.li_record_search_usage si strop precte z
      // li_settings.linkedin_search_monthly, spocte mesic a
      // odmítne, až když je prekrocen. Sber ji volá pred tim,
      // než pošle placený dotaz, takže odmítnutí zastaví běh
      // dřív, než peníze vyjdou.
      return client.rpc('li_record_search_usage',{usage_account:account,usage_source:source,usage_month:month,usage_credits:credits});
    };
    const boundedHttp=(url,options={})=>publicHttp(url,{...options,signal:deps.signal});
    // Hledani profilu pro lidi, ktere uz existuji, stoji pred nactenim
    // `existingLeads` vyse: ty nove URL musi videt i bežný research
    // v tomhle behu, jinak by se pustily az priste kolo. Stoji AZ po
    // `onUsage`, aby se kazdy dotaz zapsal do `li_search_usage` a
    // `assertAllowed` stal pred kazdym z nich.
    const dohledane=await dohledejProfily(client,account,{env,onUsage,findProfiles:deps.findProfiles},existingCompanies,sender);
    if(dohledane.nalezeno)zaloguj('dohledano '+dohledane.nalezeno+' profilu z '+dohledane.hledano+' jmen');
    // AZ TED se ctou leady, protoze az do ted nemeli sve nove URL a
    // `retryBatch` by je videl bez profilu a neposlal by je do vyzkumu.
    const existingLeads=await all(client,'li_leads','?select=*&stage=eq.NEW&opener_status=eq.draft&account=eq.'+encodeURIComponent(account)+'&smazano=eq.false&order=id.asc');
    const retry=retryBatch(existingCompanies,existingLeads,accounts,account,requestedAt);
    if(!retry.length&&!c.inzeraty&&!c.cile.some(t=>t.places?.dotazy?.some(q=>String(q).trim()))) throw new Error('Add Places queries to an active search target in Papayai');
    if(!retry.length&&!c.inzeraty&&!env.PLACES_KEY&&!deps.collect) throw new Error('PLACES_KEY is missing from Papayai backend secrets.');
    // Hledani NIKDY nesmi byt preskoceno kvuli retry. Drive to bylo
    // `retry.length ? {davka:retry} : sber(...)`, takze jediny lead s
    // blokovanou investigaci posadil kolo na neurcitou dobu a kolo
    // prevy nebylo nove firmy. Namereno: 100+ behu, 0 firem, Serper
    // devetkrat za cely zari. Retry si bere tri sloty a hledani jde
    // vzdy.
    const nalezene=await beforeDeadline((deps.collect||sber)({cile:c,memory:true,onUsage,env,http:boundedHttp,excludeCompanies:existingCompanies.filter(f=>f.discovery_completed_at||f.smazano||f.excluded)}),deps.signal);
    const davka=[...retry.slice(0,RETRY_NA_BEH),...nalezene.davka];
    if(davka.length)await beforeDeadline((deps.audit||audit)({davka,memory:true,noPaidSearch:true,http:boundedHttp}),deps.signal);
    await assertAllowed();
    let scrapes=0;
    const research=(company,person)=>(deps.research||researchPerson)(company,person,{env,signal:deps.signal,modelExchange:deps.modelExchange,beforeRequest:assertAllowed,onScrape:async()=>{
      if(scrapes>=2)throw new Error('Profile scrape limit reached for this run');
      await onUsage('serper',10);scrapes++;
    }});
    const result=davka.length?await importuj(client,davka,accounts,targets,assertAllowed,account,c.mode==='services'?(c.serviceIds||plan.DEFAULTS.serviceIds):null,research):{companies:0,leads:0,updated:0,drafts:0,profiles:0};
    if(retry.length)result.researched_existing=true;
    if(!nalezene.davka.length)result.reason='No new companies in this search. The next run tries another query.';
    else if(!nalezene.davka.some(f=>!f.excluded&&(f.lide||[]).length))result.reason='Companies researched; no current contact person found in public registry data.';
    else if(result.leads+result.updated>0&&!result.drafts)result.reason='Research saved. Evidence or sender signature is insufficient for a message draft; see Leads.';
    if(await client.rpc('li_finish_hunt',{account_key:account,run_token:token,success:true,result_detail:JSON.stringify(result)})!==true) throw new Error('Hunt completion was not recorded');
    return result;
  } catch(e) {
    await client.rpc('li_finish_hunt',{account_key:account,run_token:token,success:false,result_detail:String(e.message).slice(0,200)}).catch(()=>{});
    throw e;
  }
}
/* Vyhleda profily pro leady, ktere uz v databazi jsou, maji jmeno a
 * profil jeste nemaji. Vraci {hledano, nalezeno}.
 *
 * Ciste rozhodneni je vyjadreno selekci v dotazu, pristup k internetu
 * je az v `najdiProfilyOsob`. Testovatelne bez site: mock klient vrati
 * prazdne pole a bez klice se nic neptace. */
const HLEDANI_COOLDOWN_DNI = 14;
const HLEDANI_LIMIT = 200;

async function dohledejProfily(client, account, deps, companies, sender) {
  const env=deps.env||process.env;
  if(!env.SERPER_KEY||deps.collect||!sender)return {hledano:0,nalezeno:0};
  const leady=await client.cti('li_leads',
    '?select=id,full_name,title,company_id,data' +
    '&stage=eq.NEW&opener_status=eq.draft&linkedin_url=is.null&smazano=eq.false' +
    '&or=(account.is.null,account.eq.'+encodeURIComponent(account)+')' +
    '&order=id.asc&limit='+HLEDANI_LIMIT);
  if(!Array.isArray(leady)||!leady.length)return {hledano:0,nalezeno:0};
  const hledanoOd=Date.now()-HLEDANI_COOLDOWN_DNI*86400000;
  const nazvy=new Map(companies.map(f=>[f.id,f.name]));
  const osoby=leady
    .filter(l=>l.full_name&&l.full_name.trim()&&nazvy.get(l.company_id)&&
      // Neopakovat stejnou osobu po dva tydny. Bez toho by kazdy beh
      // znovu platil za vsechny, ktere se nepodarilo najit.
      Date.parse(l.data?.profileSearch?.searchedAt||0)<=hledanoOd)
    .map(l=>({leadId:l.id,jmeno:l.full_name,firma:nazvy.get(l.company_id),row:l}));
  if(!osoby.length)return {hledano:0,nalezeno:0};
  // Injektovatelne, jako `deps.collect` a `deps.research`: test nesmi
  // chodit na sit a vBeh testu dosazuje vlastni.
  const find=deps.findProfiles||najdiProfilyOsob;
  const nalezene=await find(
    osoby.map(({leadId,jmeno,firma})=>({leadId,jmeno,firma})),
    env.SERPER_KEY,Math.min(RUN_SERPER_REQUESTS,osoby.length),deps.onUsage);
  let zapsano=0;
  for(const n of nalezene){
    const r=osoby.find(o=>o.leadId===n.leadId);
    if(!r)continue;
    await client.oprav('li_leads','?id=eq.'+encodeURIComponent(n.leadId)+'&smazano=eq.false',{
      linkedin_url:n.profil,
      data:{...(r.row.data||{}),profileSearch:{searchedAt:new Date().toISOString(),
        dotaz:n.dotaz,confidence:n.confidence,matchedCompany:n.matchedCompany,
        candidates:n.candidates,sources:n.sources}}
    });
    zapsano++;
  }
  // I ty, ktere se nenasly, si odhlasuji pokus. Bez toho by kazdy beh
  // znovu zkousel stejne lidi a nikdy se nedostal k dalsim.
  for(const o of osoby){
    if(nalezene.some(n=>n.leadId===o.leadId))continue;
    await client.oprav('li_leads','?id=eq.'+encodeURIComponent(o.leadId)+'&smazano=eq.false&linkedin_url=is.null',{
      data:{...(o.row.data||{}),profileSearch:{searchedAt:new Date().toISOString(),confidence:'not_found'}}
    });
  }
  return {hledano:osoby.length,nalezeno:zapsano};
}

module.exports={proved,importuj,config,profile,databaseValue,retryBatch,untouchedDraft,verifiedDraft,dohledejProfily,
  RUN_SERPER_REQUESTS:RUN_SERPER_REQUESTS,RUN_PLACES_REQUESTS:RUN_PLACES_REQUESTS,RUN_COMPANIES:RUN_COMPANIES,RETRY_NA_BEH:RETRY_NA_BEH};
