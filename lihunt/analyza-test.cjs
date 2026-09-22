'use strict';
const assert=require('node:assert/strict');
const {priprav,researchGate}=require('./analyza');
// Structural fixtures are isolated from the application and never persisted.
const company={name:'Název firmy',service_ids:['automatizace','leadgen','agenti','weby'],sources:[]};
const quote='Řídím evidenci objednávek a koordinuji předávání informací mezi obchodem a skladem.';
const url='https://www.linkedin.com/in/test-profile';
const person={jmeno:'Jméno osoby',linkedinUrl:url,profileResearch:{status:'verified',url,full_name:'Jméno osoby',current_company:company.name,
  fetched_at:new Date().toISOString(),current_role_quote:quote,text:quote+' Profesní popis aktuální odpovědnosti.',facts:[{id:'role',text:quote,quote,source_url:url}]},
  personalization:{status:'ready',service_id:'automatizace',reason:'Profil popisuje koordinaci objednávek mezi obchodem a skladem.',evidence_ids:['role'],
    context:{firmaPopis:'koordinujete předávání objednávek mezi obchodem a skladem',painVeta:'Pokud údaje mezi těmito odděleními přepisujete, může pomoci automatický přenos',prikladyAgend:'předání objednávky z obchodu do skladu'}}};
const sender={id:'sender',data:{podpis:'Podpis'}};
const clone=()=>JSON.parse(JSON.stringify(person));
let checks=0;
function blocked(change,label,co=company){const p=clone();change(p);const out=priprav(co,p,sender);assert.equal(out.opener,'',label);assert.ok(out.data.draft_error,label);checks++;}
const result=priprav(company,person,sender);
assert.ok(result.opener.includes(person.personalization.context.firmaPopis));
assert.ok(result.opener.endsWith(sender.data.podpis));
assert.equal(result.data.research_version,'profile-personalization-v1');
assert.equal(result.data.opener_has_signature,true);
assert.equal(result.data.profileResearch,person.profileResearch);
assert.ok(!result.opener.includes('rejstřík'));
const boiler=clone();boiler.personalization.context={firmaPopis:'všiml jsem si, že koordinujete předávání objednávek',painVeta:'pokud se údaje přepisují, může pomoci automatický přenos',prikladyAgend:'jako možnost můžeme zmínit automatické předání objednávky'};
const normalized=priprav(company,boiler,sender).opener;
assert.ok(normalized.includes('všiml jsem si, že koordinujete'));assert.ok(!normalized.includes('všiml jsem si, že všiml jsem si'));
assert.ok(normalized.includes('. Pokud se údaje'));assert.ok(normalized.includes('Třeba automatické předání'));
const repeated={url:'https://example.test/source',title:'Zdroj',quote:'Stejná citace',kind:'company_website',pageFetched:true};
const deduped=priprav({...company,sources:[repeated,repeated]},person,sender);
assert.equal(deduped.data.sources.filter(x=>x.url===repeated.url).length,1,'retries do not duplicate identical sources');
blocked(p=>delete p.profileResearch,'registry and discovery never substitute profile');
blocked(p=>delete p.personalization,'no deterministic generic fallback');
blocked(p=>p.profileResearch.status='candidate','unverified profile');
blocked(p=>p.linkedinUrl='','missing actual profile');
blocked(p=>p.profileResearch.url=url+'-other','different profile');
blocked(p=>p.profileResearch.full_name='Jiné jméno','different name');
blocked(p=>p.profileResearch.current_company='Jiná firma','different company');
blocked(p=>p.profileResearch.fetched_at='invalid','missing fetch timestamp');
blocked(p=>p.profileResearch.fetched_at=new Date(Date.now()+86400000).toISOString(),'future timestamp');
blocked(p=>p.profileResearch.text='snippet','snippet is not full research');
blocked(p=>p.profileResearch.facts=[],'no facts');
blocked(p=>delete p.profileResearch.current_role_quote,'no current role evidence');
blocked(p=>p.profileResearch.current_role_quote='Citace která v načteném obsahu není','fabricated current role');
blocked(p=>p.profileResearch.facts=Array(13).fill(p.profileResearch.facts[0]),'unbounded fact list');
blocked(p=>p.linkedinUrl='https://private.linkedin.com/in/test-profile','unexpected profile subdomain');
blocked(p=>p.linkedinUrl=url+'?tracking=1','uncanonical query');
blocked(p=>p.linkedinUrl=url+'#fragment','uncanonical fragment');
blocked(p=>p.linkedinUrl='https://www.linkedin.com:8443/in/test-profile','profile port');
blocked(p=>p.profileResearch.facts[0].quote='Text který profil neobsahuje','fabricated quote');
blocked(p=>p.profileResearch.facts[0].source_url='https://example.test','unread external source');
blocked(p=>p.profileResearch.facts.push({...p.profileResearch.facts[0]}),'duplicate fact id');
blocked(p=>p.personalization.evidence_ids=[],'no cited facts');
blocked(p=>p.personalization.evidence_ids=['invented'],'nonexistent cited fact');
blocked(p=>p.personalization.reason='','no service reason');
blocked(p=>p.personalization.context.painVeta='','missing personalized context');
blocked(p=>p.personalization.context.firmaPopis='ve veřejném rejstříku společnosti je funkce','registry intro');
blocked(()=>{},'disabled service',{...company,service_ids:['weby']});
blocked(()=>{},'no enabled services',{...company,service_ids:[]});
assert.equal(priprav(company,person,{id:'sender',data:{}}).opener,'');
for(const [service_id,context] of Object.entries({leadgen:{pozorovaniSit:'partnerské spolupráci',situaceZakaznika:'předávání objednávek',sousediVycet:'dodavatele skladových systémů'},agenti:{profileObservation:'koordinujete dotazy kolem objednávek'},weby:{nalez:'nefunkčního odkazu na kontaktní formulář'}})){
  const p=clone();p.personalization.service_id=service_id;p.personalization.context=context;
  const co=['weby','agenti'].includes(service_id)?{...company,website:'https://example.test',websiteEvidence:{url:'https://example.test',text:'Obsah webu a informace pro zákazníky. '.repeat(10),pageFetched:true},audit:[{kod:'odkazy',veta:context.nalez}]}:company;
  assert.deepEqual(researchGate(co,p).missing,[],service_id+' validated source-linked contract');
  const rendered=priprav(co,p,sender);assert.ok(rendered.opener,service_id+' renders all required personalized slots: '+rendered.data.draft_error);
  if(service_id==='weby')assert.equal(priprav(company,p,sender).opener,'','profile alone cannot prove a broken website');
  if(service_id==='agenti'){
    assert.equal(priprav(company,p,sender).opener,'','profile alone cannot prove website content');
    assert.equal(priprav({...co,websiteEvidence:{...co.websiteEvidence,url:'https://different.test'}},p,sender).opener,'','different website content rejected');
    assert.equal(priprav({...co,websiteEvidence:{...co.websiteEvidence,text:'FAQ'}},p,sender).opener,'','insufficient website content rejected');
  }
  for(const key of Object.keys(context)){const bad=JSON.parse(JSON.stringify(p));delete bad.personalization.context[key];assert.equal(priprav(company,bad,sender).opener,'',service_id+' requires '+key);checks++;}
}
console.log('Profile-personalization draft gate: '+checks+' rejection cases plus source-linked success and service contracts passed.');
