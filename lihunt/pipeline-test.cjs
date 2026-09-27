/* End-to-end discovery code with external API/HTTP replies replayed in memory.
 * No live database, searches or LinkedIn actions. */
'use strict';
const assert=require('node:assert/strict');
const {collectFixture}=require('./collector-replay.cjs');
const {proved}=require('./beh');
const {audit}=require('./audit');
const {researchFixture}=require('./research-fixture.cjs');
async function main(){
 const tables={li_companies:[],li_leads:[],li_jobs:[],li_search_usage:[],
  li_accounts:[{id:'sender',active:true,owner_user_id:'owner',segments:[],data:{podpis:'Podpis'}}],
  li_targets:[{id:'target',active:true,segment:'admin',countries:['CZ'],keywords:['evidence'],data:{places:{dotazy:['fixture services']}}}],
  li_settings:[{key:'hunt_config',value:{tydenniLimit:1,serperNaBeh:2,placesNaBeh:1}},{key:'hunt_account',value:'sender'},{key:'autopilot_hunt',value:true},{key:'autopilot_stop',value:false},{key:'autopilot_invite',value:false},{key:'autopilot_message',value:false}],
 // Stav lovu je od 20260926190000 radek na ucet, takze fixture
 // nese ucet i povoleni a cteni filtruje podle uctu. Bez toho
 // by se v beh.js dalo porovnavat hunt_enabled jen na false.
 li_hunt_state:[{account:'sender',status:'running',run_token:'lease',hunt_enabled:true,lease_expires_at:new Date(Date.now()+3600000).toISOString()}]};
 const calls=[];
 const client={cti:async(t,q)=>{
   if(t==='li_settings'&&q.includes('key=eq.hunt_config'))return tables[t].filter(x=>x.key==='hunt_config');
   if(t==='li_hunt_state'){
     const wanted=new URLSearchParams(q.slice(q.indexOf('?')+1)).get('account');
     assert.ok(wanted,'hunt state is read per account, not as one shared row');
     return structuredClone(tables[t].filter(s=>'eq.'+s.account===wanted));
   }
   return structuredClone(tables[t]||[]);
  },oprav:async(t,q,changes)=>{assert.equal(t,'li_companies');Object.assign(tables[t][0],changes);},vloz:async(t,rows)=>{assert.notEqual(t,'li_jobs','discovery must never queue sending');tables[t].push(...structuredClone(rows));},
 rpc:async(name,args)=>{calls.push(name);if(name==='li_claim_hunt'){const row=tables.li_hunt_state.find(s=>s.account===args.account_key);return row&&row.hunt_enabled?row.run_token:null;}if(name==='li_record_search_usage'){assert.ok(args.usage_credits>=1&&args.usage_credits<=100,'one usage row carries 1 to 100 credits');tables.li_search_usage.push({account:args.usage_account,source:args.usage_source,month:args.usage_month,credits:args.usage_credits});return 0;}if(name==='li_finish_hunt'){assert.equal(args.success,true,args.result_detail);return true;}throw Error('Unexpected RPC '+name);}};
 const result=await proved(client,'sender',{collect:collectFixture,research:researchFixture,audit:opts=>audit({...opts,http:async()=>({status:200,telo:'<html lang="cs"><head><title>Firma</title></head><body><h1>Firma</h1><p>'+('Obsah '.repeat(90))+'</p></body></html>',ms:50})})});
 assert.equal(result.leads,1);assert.equal(result.drafts,1);assert.equal(result.profiles,1);
 const lead=tables.li_leads[0];
 assert.equal(lead.account,'sender','designated sender with empty segments owns discovery');
 assert.equal(lead.stage,'NEW');assert.equal(lead.opener_status,'draft');assert.equal(lead.profile_needs_review,false);
 assert.ok(lead.opener.includes('předávání objednávek mezi obchodem a skladem'));assert.ok(lead.opener.endsWith('Podpis'));
 assert.ok(!/rejstřík|jednatel/.test(lead.opener),'identity verification never becomes outreach hook');
 assert.equal(lead.data.profileResearch.status,'verified');assert.equal(lead.data.personalization.status,'ready');
 assert.equal(lead.data.research_version,'profile-personalization-v1');
 assert.ok(lead.data.analysis.observations.length>=2);assert.ok(lead.data.analysis.pain.startsWith('Hypotéza'));
 assert.ok(lead.data.sources.some(s=>s.kind==='registry'));assert.ok(lead.data.sources.some(s=>s.kind==='search_result'&&!s.pageFetched));
 assert.equal(tables.li_search_usage.length,3);assert.equal(tables.li_search_usage.filter(x=>x.source==='serper').reduce((n,x)=>n+x.credits,0),11);assert.equal(tables.li_jobs.length,0);
 assert.deepEqual(calls.filter(n=>n!=='li_record_search_usage'),['li_claim_hunt','li_finish_hunt']);
 assert.equal(tables.li_settings.find(x=>x.key==='autopilot_message').value,false);
 tables.li_companies=[];tables.li_leads=[];tables.li_search_usage=[];calls.length=0;
 const missing=await proved(client,'sender',{collect:async opts=>{const batch=await collectFixture(opts);batch.davka[0].lide[0].linkedinUrl='';return batch;},audit:async()=>{},research:researchFixture});
 assert.equal(missing.leads,1);assert.equal(missing.profiles,0);assert.equal(missing.drafts,0);
 assert.equal(tables.li_leads[0].opener,'');assert.ok(tables.li_leads[0].data.draft_error);
 assert.equal(tables.li_search_usage.length,2,'no profile means no paid scrape');
 console.log('Backend pipeline passed: actual collector, audit, scraper/model validation, signed personalized draft and persistence; missing profile saves blocked research, no draft. Autopilot OFF, no send jobs. EXTERNAL RESPONSES ARE FIXTURES.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
