'use strict';
const assert=require('node:assert/strict');
const {proved,importuj,config,profile,databaseValue}=require('./beh');
const sample=require('./vzorek/davka.json');
(async()=>{
  assert.deepEqual(databaseValue({nested:['a\u0000b','\ud800','\ud83d\ude00']}),{nested:['ab','\ufffd','\ud83d\ude00']},'JSONB-safe boundary preserves valid Unicode and repairs invalid source text');
  assert.equal(profile('https://evil.test/in/test'),'');
  assert.equal(profile('https://www.linkedin.com/in/test/?tracking=yes'),'https://www.linkedin.com/in/test');
  // Davky na beh jsou od RUN_SERPER_REQUESTS, ne ze starych providerovych
  // kvot v nastaveni. Hodnota se tu zamerne neopakuje z bezne citanky,
  // protoze by se pri zmeně davky musela upravit na dvou mistech.
  const {RUN_SERPER_REQUESTS,RUN_PLACES_REQUESTS}=require('./beh');
  assert.equal(config({serperNaBeh:0,serperMesicne:0,tydenniLimit:0},[]).serperNaBeh,RUN_SERPER_REQUESTS,'legacy provider and company quotas are ignored');
  assert.equal(config({},[]).placesNaBeh,RUN_PLACES_REQUESTS);
  assert.ok(RUN_SERPER_REQUESTS>=100,'one run has to be able to search enough people to be worth the invocation');
  const writes=[];
  const completed=[];
  const client={cti:async table=>table==='li_companies'?[{id:'existing',name_norm:sample[0].nameNorm,country:'CZ',segment:'admin'}]:[],vloz:async(t,r)=>writes.push([t,r]),oprav:async(...args)=>completed.push(args)};
  const batch=structuredClone(sample);batch[0].lide=[{jmeno:'Sample Person',funkce:'Owner',linkedinUrl:'https://www.linkedin.com/in/sample/',xrayUrl:''}];
  const result=await importuj(client,batch,[{id:'sender',active:true,segments:['admin']}],[]);
  assert.equal(result.companies,0);assert.equal(result.leads,1,'existing company must receive newly found contacts');
  assert.equal(writes[0][1][0].company_id,'existing');assert.equal(writes[0][1][0].account,'sender');
  assert.equal(writes[0][1][0].linkedin_url,'https://www.linkedin.com/in/sample');
  assert.equal(completed.length,1,'completed marker follows lead writes');
  completed.length=0;
  await assert.rejects(()=>importuj({...client,vloz:async()=>{throw Error('interrupted write');}},batch,[{id:'sender',active:true,segments:['admin']}],[]),/interrupted/);
  assert.equal(completed.length,0,'interrupted company remains eligible for recovery');
  const researchCompany=structuredClone(batch);
  researchCompany[0].lide[0].sources=[{url:'https://ares.gov.cz/record',kind:'registry',title:'Registry'}];
  let patches=[];
  const incomplete={id:'lead',company_id:'other-company',full_name:'Sample Person',linkedin_url:'https://www.linkedin.com/in/sample',account:'inactive',stage:'NEW',opener:'',opener_status:'draft',zmeneno:'2026-09-19T00:00:00Z'};
  const enrichment={cti:async t=>t==='li_companies'?[{id:'existing',name_norm:sample[0].nameNorm,country:'CZ',segment:'admin'}]:[incomplete],vloz:async()=>assert.fail('duplicate'),oprav:async()=>{},pozadavek:async(p,o)=>{patches.push(JSON.parse(o.body));return [{}];}};
  const active=[{id:'sender',active:true,segments:['admin'],data:{podpis:'Other sender'}}];
  await importuj(enrichment,researchCompany,active,[]);
  assert.equal(patches.length,0,'profile at another company must not be enriched with new company facts');
  incomplete.company_id='existing';
  await importuj(enrichment,researchCompany,active,[]);
  assert.equal(patches[0].opener,'','inactive assigned sender must not borrow another signature');
  assert.equal(patches[0].account,undefined,'assigned sender remains unchanged');
  let calls=0;
  assert.deepEqual(await proved({cti:async()=>[],rpc:async()=>null},'sender',{collect:async()=>{calls++;}}),{skipped:true});
  assert.equal(calls,0,'no lease means no requests');
  const cooling=await proved({cti:async()=>[{status:'failed',last_finished_at:new Date().toISOString()}],rpc:async()=>assert.fail('must not claim during shared cooldown')},'sender');
  assert.equal(cooling.skipped,true);assert.ok(cooling.retryAt);
  const finish=[];
  await assert.rejects(()=>proved({rpc:async(name,args)=>{if(name==='li_claim_hunt')return 'lease';finish.push(args);return true;},cti:async()=>[]},'sender'),/active search target/);
  assert.equal(finish[0].success,false,'errors must reach Papayai');

  /* Hledani profilu pro osoby, ktere uz v databazi jsou. Chybejici kus
   * puvodni architektury: vyzkum umi profil cist, ale ne ho najit, takze
   * lead s jmenem a bez URL byl zaseknuty napravo. */
  const {dohledejProfily}=require('./beh');
  const companies=[{id:'c1',name:'Acme Systems s.r.o.',smazano:false}];
  const boundSender={id:'sender',active:true,smazano:false,owner_user_id:'owner'};
  const oldMs=Date.now()-30*86400000, freshMs=Date.now()-2*86400000, insideMs=Date.now()-10*86400000;
  const leady=[
    {id:'l-hledat',full_name:'Jan Novak',company_id:'c1',data:{}},
    {id:'l-znova',full_name:'Petr Svoboda',company_id:'c1',data:{profileSearch:{searchedAt:new Date(oldMs).toISOString(),confidence:'not_found'}}},
    {id:'l-v-chlazeni',full_name:'Pavel Novotny',company_id:'c1',data:{profileSearch:{searchedAt:new Date(insideMs).toISOString()}}},
    {id:'l-cerstvy',full_name:'Jiri Dvorak',company_id:'c1',data:{profileSearch:{searchedAt:new Date(freshMs).toISOString()}}},
    {id:'l-bez-jmena',full_name:'',company_id:'c1',data:{}},
    {id:'l-bez-firmy',full_name:'Jan Bez firmy',company_id:'nope',data:{}}
  ];
  const ask=[];
  const client1={cti:async()=>leady,oprav:async(t,q,patch)=>{ask.push([q,patch]);}};
  const findCalls=[];
  const findOsoby=async(osoby)=>{findCalls.push(...osoby.map(o=>o.jmeno));return [];};
  const r1=await dohledejProfily(client1,'sender',{env:{SERPER_KEY:'x'},onUsage:async()=>{},findProfiles:findOsoby},companies,boundSender);
  // Hledaji se dva: ten bez pokusu a ten, komu vyprselo chlazeni.
  // Uvnitr chlazeni se nehleda, at kazdy beh neplatil za vsechny.
  assert.equal(r1.hledano,2,'only names with no attempt or an expired cooldown are searched');
  assert.deepEqual(findCalls.sort(),['Jan Novak','Petr Svoboda']);
  assert.equal(ask.length,2,'an unsuccessful search is recorded too, or every run repeats it forever');
  const neuspesny=ask.find(([q])=>/id=eq\.l-hledat/.test(q));
  assert.ok(neuspesny,'the lead with no previous attempt is the one written');
  assert.match(neuspesny[0],/id=eq\.l-hledat/);
  assert.match(neuspesny[0],/smazano=eq\.false/,'a write never touches a deleted lead');
  assert.equal(neuspesny[1].data.profileSearch.confidence,'not_found');
  assert.equal(neuspesny[1].linkedin_url,undefined,'a failed search writes no profile');
  // Nalezeny profil se zapise na lead a jde do dalsiho vyzkumu v tom
  // samem behu.
  const r1b=await dohledejProfily(client1,'sender',{env:{SERPER_KEY:'x'},onUsage:async()=>{},
    findProfiles:async()=>[{leadId:'l-hledat',profil:'https://www.linkedin.com/in/jan-novak',confidence:'ambiguous',matchedCompany:false,dotaz:'Jan Novak Acme Systems site:linkedin.com/in',candidates:[],sources:[]}]},companies,boundSender);
  assert.equal(r1b.nalezeno,1);
  const zapsany=ask.find(([q,patch])=>/id=eq\.l-hledat/.test(q)&&patch.linkedin_url);
  assert.equal(zapsany[1].linkedin_url,'https://www.linkedin.com/in/jan-novak');
  assert.equal(zapsany[1].data.profileSearch.confidence,'ambiguous','an unverified candidate is never written as confirmed');
  const r2=await dohledejProfily({cti:async()=>assert.fail('no key means no query'),oprav:async()=>{}},'sender',{env:{},onUsage:async()=>{},findProfiles:findOsoby},companies,boundSender);
  assert.deepEqual(r2,{hledano:0,nalezeno:0},'without a Serper key nothing is read or written');
  const r3=await dohledejProfily(client1,'sender',{env:{SERPER_KEY:'x'},onUsage:async()=>{},findProfiles:findOsoby},companies,null);
  assert.deepEqual(r3,{hledano:0,nalezeno:0},'an unbound sender never hunts, so never searches');

  /* Kandidati z nejednoznacne shody nesmi vyjit jako potvrzeni. */
  const s=require('./sber');
  const hits=[{link:'https://www.linkedin.com/in/jan-novak',title:'Jan Novak',snippet:'Acme Systems'}];
  assert.equal(s.serperVyber('q',{organic:hits},'Jan Novak','').sediFirma,false,'an unknown company is never reported as a match');
  assert.equal(s.serperVyber('q',{organic:hits},'Jan Novak','Acme Systems s.r.o.').sediFirma,true);
  assert.equal(s.serperVyber('q',{organic:[]},'Jan Novak','Acme Systems s.r.o.'),null,'no organic results means no candidate, not an empty one');

  /* V databazi jsou dva druhy poskozeni SMICENE: UTF-8 bajty ctene jako
   * Latin-1 (jedno pismeno s carou jako dva znaky, z nichz jeden je C1
   * ridici znak) a hodnoty ulozene SPRAVNE, ktere opravit nesmi.
   *
   * Rozhodnici neni U+FFFD, to selhalo: `Š` (U+0160) v Latin-1 neni, takze
   * ho Node pri prevodu ztrati BEZ U+FFFD a spravne jmeno se pri vlastnim
   * behu poslalo do hledani rozpadle. Rozhodnici je prítomnost C1
   * ridiciho znaku, coz se ve jmenem nevyskytne. */
  const tok=s.dotazTokeny;
  const C=String.fromCharCode;
  const dvojite=C(0xc3,0x8d);
  assert.deepEqual(tok('LUBOM'+dvojite+'R MAL'+dvojite+'K',[]),['lubomir','malik'],
    'double-encoded name is repaired before tokenising');
  // Tyhle tri jsou v databazi SPRAVNE a nesmi se rozpadnout.
  assert.deepEqual(tok('IGOR BARTO'+C(0x160),[]),['igor','bartos'],'a correct Š survives: U+0160 is not in Latin-1');
  assert.deepEqual(tok('Petr Mal'+C(0xed)+'k',[]),['petr','malik'],'an intact í is not damaged by the repair');
  assert.deepEqual(tok('Petr Malik',[]),['petr','malik'],'pure ASCII is untouched');
  assert.deepEqual(tok('V'+C(0xe1)+'clav '+C(0x17d)+'lut'+C(0xfd),[]),['vaclav','zluty'],'correct á, Ž and ý all survive');
  assert.deepEqual(tok('Peka?stvA? Kollingerovi, v.o.s.',['sro','s','r','o']),['pekastva','kollingerovi'],
    'a word permanently mangled to ? stays one token');
  assert.deepEqual(tok('Ing. Pavel Novotny, PhD.',['ing','phdr','phd']),['pavel','novotny'],'honorifics and their dots are dropped');
  console.log('Hunt: existing-company import, sender assignment, normalized profiles, quota removal, lease and failure reporting passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
