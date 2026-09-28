'use strict';
// Local integration fixtures only: no network or real prospect records.
const assert=require('node:assert/strict');
const {proved,retryBatch,untouchedDraft}=require('./beh');
const plan=require('./plan');
const {researchFixture}=require('./research-fixture.cjs');
const {renderBalicek}=require('../zpravy/render');
function memory(config={},companies=[],opts={}) {
  const db={li_companies:structuredClone(companies),li_leads:[],li_search_usage:[]};
  const writes=[],finishes=[];
  const state={status:'running',run_number:2,run_token:'fixture-lease',hunt_enabled:opts.huntEnabled!==false,lease_expires_at:new Date(Date.now()+600000).toISOString()};
  const sender={id:'fixture-sender',active:true,owner_user_id:'fixture-owner',segments:[],data:{podpis:'Fixture sender'}};
  const client={
    async cti(table,query='') {
      // Radku v li_hunt_state se cte s filtrem na ucet, protoze tabulka
      // ma radek na kazdou schranku. Falesny klient to musi umet,
      // jinak by test nechytil, ze se schranky pletou.
      if(table==='li_hunt_state')return query.includes('account=eq.')?[{...structuredClone(state),account:sender.id}]:[structuredClone(state)];
      if(table==='li_settings')return query.includes('key=eq.hunt_config')?[{key:'hunt_config',value:{...plan.DEFAULTS,regions:['Fixture region'],serviceIds:['leadgen','automatizace'],...config}}]:[{key:'autopilot_stop',value:false},{key:'autopilot_hunt',value:true}];
      if(table==='li_targets')return [];
      if(table==='li_accounts')return [sender];
      return structuredClone(db[table]||[]);
    },
    async rpc(name,args){if(name==='li_claim_hunt')return opts.huntEnabled===false?null:'fixture-lease';assert.equal(name,'li_finish_hunt');finishes.push(args);return true;},
    async vloz(table,rows){assert.notEqual(table,'li_jobs','discovery must never create outgoing jobs');writes.push({table,rows:structuredClone(rows)});db[table].push(...structuredClone(rows));},
    async oprav(table,query,patch){writes.push({table,patch:structuredClone(patch)});const row=db[table].find(r=>query==='?id=eq.'+encodeURIComponent(r.id));assert.ok(row);Object.assign(row,patch);},
    async pozadavek(url,options){
      assert.equal(options.method,'PATCH');assert.ok(url.startsWith('li_leads?'));
      const q=new URLSearchParams(url.slice(url.indexOf('?')+1)),row=db.li_leads.find(l=>'eq.'+l.id===q.get('id'));
      assert.ok(q.get('zmeneno'),'CAS always includes original version');
      if(!row||'eq.'+row.zmeneno!==q.get('zmeneno')||row.stage!=='NEW'||row.opener_status!=='draft'||row.smazano)return [];
      if(q.has('opener')&&q.get('opener').slice(3)!==row.opener)return [];
      if(q.has('or')&&row.opener)return [];
      const patch=JSON.parse(options.body);writes.push({table:'li_leads',patch});Object.assign(row,patch,{zmeneno:new Date().toISOString()});return [structuredClone(row)];
    }
  };
  return {client,db,writes,finishes,sender,state};
}
(async()=>{
  const originalFetch=global.fetch;global.fetch=()=>{throw new Error('External requests forbidden in recurring regression');};
  try {
    const existing=[{id:'complete',name_norm:'completed fixture',country:'CZ',discovery_completed_at:new Date().toISOString(),created_at:'2020-01-01'},
      {id:'deleted',name_norm:'deleted fixture',country:'CZ',smazano:true},
      {id:'excluded',name_norm:'excluded fixture',country:'CZ',excluded:true},
      {id:'partial',name_norm:'partial fixture',country:'CZ'}];
    const m=memory({},existing);let collectCalls=0;
    const company={...structuredClone(require('./vzorek/davka.json')[0]),name:'Integration Fixture Company',nameNorm:'integration fixture company',service_id:'leadgen',website:'https://fixture.invalid',
      websiteEvidence:{url:'https://fixture.invalid',pageFetched:true,retrieved_at:new Date().toISOString(),text:'Velkoobchod a sklad. Zpracování objednávek pro firmy.'},
      sources:[],lide:[{jmeno:'Fixture Person',funkce:'jednatel',xrayUrl:'',linkedinUrl:'https://www.linkedin.com/in/fixture-person',sources:[{url:'https://ares.gov.cz/fixture',kind:'registry',title:'Fixture registry evidence'}]}]};
    const result=await proved(m.client,m.sender.id,{collect:async options=>{
      collectCalls++;
      assert.equal(options.cile.cile[0].places.dotazy[0],plan.targets({...plan.DEFAULTS,regions:['Fixture region'],serviceIds:['leadgen','automatizace']},1)[0].data.places.dotazy[0],'persisted run number rotates the generated plan');
      assert.deepEqual(options.excludeCompanies.map(c=>c.id),['complete','deleted','excluded'],'partial company remains eligible for recovery');
      await options.onUsage('places');return {davka:[company]};
    },audit:async()=>{},research:researchFixture});
    assert.equal(collectCalls,1);assert.equal(result.drafts,1);
    assert.equal(m.db.li_leads[0].data.analysis.selected_service,'automatizace','enabled alternative reaches real analysis through import');
    assert.equal(m.db.li_leads[0].opener_status,'draft');assert.equal(m.db.li_leads[0].profile_needs_review,false,'verified exact profile proceeds without a manual profile click');
    assert.equal(m.db.li_leads[0].data.analysis.considered_services[0].qualified,true);
    assert.equal(m.db.li_leads[0].data.profileResearch.status,'verified');
    const leadWrite=m.writes.findIndex(w=>w.table==='li_leads');const completedWrite=m.writes.findIndex(w=>w.patch?.discovery_completed_at);
    assert.ok(completedWrite>leadWrite,'completion marker is persisted after lead');
    assert.equal(m.finishes[0].success,true);assert.equal(JSON.parse(m.finishes[0].result_detail).drafts,1);
    const full=memory({tydenniLimit:0,serperMesicne:0,placesMesicne:0},[{id:'recent',created_at:'2020-01-01',discovery_completed_at:new Date().toISOString()}]);
    let unlimitedCalls=0;
    const unlimited=await proved(full.client,full.sender.id,{collect:async()=>{unlimitedCalls++;return {davka:[]};},audit:async()=>assert.fail('empty batch needs no audit')});
    assert.equal(unlimitedCalls,1,'legacy company and provider quotas never stop discovery');
    assert.match(unlimited.reason,/next run tries another query/);assert.equal(full.finishes[0].success,true);
    const empty=memory();const noNew=await proved(empty.client,empty.sender.id,{collect:async()=>({davka:[]}),audit:async()=>assert.fail('empty batch needs no audit')});
    assert.match(noNew.reason,/next run tries another query/);assert.equal(empty.finishes[0].success,true,'empty run must advance successful recurring schedule');
    assert.equal(empty.writes.length,0);
    const old=new Date(Date.now()-2*86400000).toISOString();
    const retryCompany={id:'retry-company',name:'Název firmy',name_norm:'nazev firmy',country:'CZ',segment:'admin',score:0,job_salary_min:0,discovery_completed_at:new Date().toISOString(),data:{}};
    const retryLead={id:'retry-lead',company_id:retryCompany.id,full_name:'Jméno osoby',linkedin_url:'https://www.linkedin.com/in/retry-profile',account:'fixture-sender',stage:'NEW',opener_status:'draft',opener:'',zmeneno:old,data:{researched_at:old,research_version:'profile-personalization-v1',profileResearch:{status:'blocked'},personalization:{status:'blocked'},draft_error:'Transient provider failure'}};
    const retry=memory({tydenniLimit:1,placesNaBeh:0,serperNaBeh:0},[retryCompany]);retry.db.li_leads.push(structuredClone(retryLead));
    assert.equal(retryBatch(retry.db.li_companies,retry.db.li_leads,[retry.sender],retry.sender.id).length,1,'old blocked profile enters retry batch');
    // Zmenilo se to, ze retry NESMI nahradit hledani. Drive to bylo
    // `retry.length ? retry : sber()`, takze jediny lead s blokovanou
    // investigaci zastavil hledani na neurcitou dobu; namereno 100+
    // behu, 0 novych firem, Serper devetkrat za cely zari. Proto se
    // hledani pusti vzdy a retry si bere tri sloty vedle.
    let searchCalls=0;
    const noNewCompanies=async()=>{searchCalls++;return {davka:[]};};
    const failed=await proved(retry.client,retry.sender.id,{collect:noNewCompanies,audit:async()=>{},research:async(_c,_p,options)=>{
      await options.onScrape();return {profileResearch:{status:'blocked'},personalization:{status:'blocked'}};
    }});
    assert.equal(searchCalls,1,'a retry must never take the run\'s search slot');
    assert.equal(failed.updated,1);assert.equal(failed.drafts,0);assert.equal(failed.researched_existing,true);
    assert.equal(retry.db.li_leads[0].profile_needs_review,true,'blocked research remains a visible exception');
    assert.equal(retry.db.li_search_usage[0].credits,10);
    assert.deepEqual(retryBatch(retry.db.li_companies,retry.db.li_leads,[retry.sender],retry.sender.id),[],'failed research has per-person 24h cooldown');
    // Po neuspesnem behu se pta, jestli uz od te doby nebezel novy.
    retry.state.requested_at=new Date(Date.now()+1000).toISOString();
    const recovered=await proved(retry.client,retry.sender.id,{collect:noNewCompanies,audit:async()=>{},research:researchFixture});
    assert.equal(recovered.updated,1);assert.equal(recovered.drafts,1);assert.equal(recovered.companies,0);
    assert.equal(retry.db.li_leads[0].data.generated_opener,retry.db.li_leads[0].opener);
    assert.equal(retry.db.li_companies[0].discovery_completed_at,retryCompany.discovery_completed_at,'research retries do not renew weekly company quota');
    assert.deepEqual(retry.db.li_search_usage.map(x=>[x.source,x.credits]),[['serper',10],['serper',10]]);
    assert.deepEqual(retryBatch(retry.db.li_companies,retry.db.li_leads,[retry.sender],retry.sender.id,retry.state.requested_at),[],'successful research is not retried');
    // Vypnuto jeste pred zacatkem: databaze vraci prazdny token, beh se
    // vubec nespusti a nestrati se ani jediny kredit.
    const off=memory({tydenniLimit:1,placesNaBeh:0,serperNaBeh:0},[retryCompany],{huntEnabled:false});
    off.db.li_leads.push({...structuredClone(retryLead),zmeneno:old});
    let offCollected=0;
    assert.deepEqual(await proved(off.client,off.sender.id,{collect:async()=>{offCollected++;return {davka:[]};},audit:async()=>{}}),{skipped:true});
    assert.equal(offCollected,0,'a refused account collects nothing');
    assert.equal(off.db.li_search_usage.length,0);
    assert.equal(off.finishes.length,0,'no lease, so no completion to record');
    // Vypnuto AZ BEHEM, kdyz uz bezi. Tady musi `assertAllowed` spadnout
    // pred prvnim placenym requestem, jinak by se utratil kredit.
    const mid=memory({tydenniLimit:1,placesNaBeh:0,serperNaBeh:0},[retryCompany]);
    mid.db.li_leads.push({...structuredClone(retryLead),zmeneno:old});
    await assert.rejects(()=>proved(mid.client,mid.sender.id,{collect:noNewCompanies,audit:async()=>{},research:async(_c,_p,options)=>{
      mid.state.hunt_enabled=false;
      await options.onScrape();
      return {profileResearch:{status:'blocked'},personalization:{status:'blocked'}};
    }}),/Hunting stopped/);
    assert.equal(mid.db.li_search_usage.length,0,'a run stopped by the switch spends nothing');
    assert.equal(mid.finishes.length,1);assert.equal(mid.finishes[0].success,false,'the stop is recorded as a failed run');
    const unavailable={...retryLead,data:{...retryLead.data,researched_at:new Date().toISOString(),profileResearch:{status:'blocked',error:'Profile scraper HTTP 500'}}};
    assert.deepEqual(retryBatch([retryCompany],[unavailable],[retry.sender],retry.sender.id,new Date().toISOString()),[],'manual runs do not repeatedly spend credits on a scraper-unavailable profile during cooldown');
    const edited={...retryLead,opener:'Human text',data:{...retryLead.data,generated_opener:'Original generated text'}};
    assert.equal(untouchedDraft(edited,retry.sender),false,'edited text is never regenerated');
    const legacyContext={ucetId:retry.sender.id,balicekId:'automatizace',firmaPopis:'ve veřejném rejstříku společnosti je uvedena funkce jednatel',painVeta:'Pokud údaje přepisujete, může pomoci automatizace',prikladyAgend:'přenos údajů mezi systémy'};
    const legacyText=renderBalicek('automatizace',legacyContext,{li_accounts:[retry.sender]}).msg1;
    assert.ok(legacyText);
    const legacyLead={...retryLead,opener:legacyText,data:{researched_at:old,balicek:'automatizace',kontext:legacyContext}};
    assert.equal(untouchedDraft(legacyLead,retry.sender),true,'exact legacy renderer output can be replaced');
    assert.equal(untouchedDraft({...legacyLead,opener:legacyText+' Human edit'},retry.sender),false,'legacy human edits are preserved');
    const legacy=memory({tydenniLimit:1},[retryCompany]);legacy.db.li_leads.push(legacyLead);
    const regenerated=await proved(legacy.client,legacy.sender.id,{collect:noNewCompanies,audit:async()=>{},research:researchFixture});
    assert.equal(regenerated.drafts,1);assert.equal(regenerated.updated,1);
    const legacyPatch=legacy.writes.find(w=>w.table==='li_leads'&&w.patch);assert.ok(legacyPatch,'legacy retry reaches the guarded update');
    assert.ok(!legacy.db.li_leads[0].opener.includes('rejstříku'),'exact legacy generic message replaced with profile-based draft');
    for(const patch of [{smazano:true},{opener_status:'approved'},{stage:'REPLIED'},{zmeneno:''}])assert.equal(untouchedDraft({...retryLead,...patch},retry.sender),false);
    for(const patch of [{linkedin_url:null},{account:'other'}])assert.deepEqual(retryBatch([retryCompany],[{...retryLead,...patch}],[retry.sender],retry.sender.id),[]);
    const race=memory({tydenniLimit:1},[retryCompany]);race.db.li_leads.push(structuredClone(retryLead));
    const raced=await proved(race.client,race.sender.id,{collect:noNewCompanies,audit:async()=>{},research:async(c,p,options)=>{
      const result=await researchFixture(c,p,options);race.db.li_leads[0].opener='Concurrent human edit';race.db.li_leads[0].zmeneno=new Date().toISOString();return result;
    }});
    assert.equal(raced.updated,0);assert.equal(raced.drafts,0);assert.equal(race.db.li_leads[0].opener,'Concurrent human edit','CAS preserves concurrent human editing');
    console.log('Recurring integration passed: rotated discovery without provider quotas, no outgoing jobs; blocked research retries without rediscovery, cooldown/manual retry, exact generated text tracking, owner/edit/stage guards, concurrent-edit CAS.');
  } finally {global.fetch=originalFetch;}
})().catch(error=>{console.error(error);process.exitCode=1;});
