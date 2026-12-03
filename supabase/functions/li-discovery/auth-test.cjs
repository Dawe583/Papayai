'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {stripTypeScriptTypes}=require('node:module');
const {webcrypto}=require('node:crypto');
/* Import se zde vyhazuje tim, ze se nahradi celym radek, ne tim, ze
 * se najde nejaky presny retezec. Kdyz index.ts nacte o nejaky dalsi
 * symbol z worker.js, tato brana by padla na SyntaxError misto toho, aby
 * rikala, co se zmenilo, a to by byl klam, protoze by brana selhala
 * kvuli sve vlastni citlivosti na text. Vyhazuje se cely radek, ktery
 * na tenhle import ukazuje, at si importuje cokoliv. */
/* Importy se vyhazuji celym radkem: worker.js se injektuje fixturou,
   li-core.mjs se injektuje skutecnym modulem (pure, bez IO), takze brana
   testuje realnou implementaci sameSecret/readBody, ne kopii. */
const source=fs.readFileSync(__dirname+'/index.ts','utf8')
  .replace(/^import\s*\{[^}]*\}\s*from\s*'\.\/worker\.js';\s*$/m,'')
  .replace(/^import\s*\{[^}]*\}\s*from\s*'\.\/li-core\.mjs';\s*$/m,'');
/* Dva ucty jednoho cloveka, zapnuty druhy: takhle vypada stav po
 * 20260926190000, kdy si clovek zapne Lov pro druhou schranku.
 * Fixture bez id a bez radku stavu by k brane nevedela nic, takze
 * by pustila cokoliv. */
async function setup(overrides={},zdroj=source) {
  let handler,dispatched=0;const requests=[],background=[],vykonane=[];
  const env={SUPABASE_URL:'https://project.invalid',SUPABASE_SERVICE_ROLE_KEY:'server-fixture',SERPER_KEY:'fixture',PLACES_KEY:'fixture',PAPAYAI_NVIDIA_KEY:'fixture',LI_DISCOVERY_SCHEDULER_SECRET:'scheduler-fixture',...overrides};
  const accounts=overrides.ACCOUNTS||[{id:'ucet-a',active:true,smazano:false,owner_user_id:'owner'},{id:'ucet-b',active:true,smazano:false,owner_user_id:'owner'}];
  const stavy=overrides.HUNT_STATE||[{account:'ucet-b',hunt_enabled:true}];
  const ctx=vm.createContext({Deno:{env:{toObject:()=>env},serve:fn=>handler=fn},EdgeRuntime:{waitUntil:p=>background.push(p)},crypto:webcrypto,TextEncoder,TextDecoder,Response,Request,AbortController,AbortSignal,setTimeout,clearTimeout,console,
    // Cteni sluzebniho klice sem bezi jako skutecny kod, ne jako fixture.
    // Kdyby to byla konstanta, brana by nikdy nevidela, ze index.ts posila
    // sb_secret_ jen do `apikey`, coz je jedina vec, kterou tahle zmena
    // dela. Puvodni SUPABASE_SERVICE_ROLE_KEY ve fixture zustava, aby se
    // stara cesta taky chovala tak, jak chovala.
    sameSecret:require('./li-core.mjs').sameSecret,
    readBody:require('./li-core.mjs').readBody,
    klic:require('../../../lihunt/klic.js').klic,
    hlavicky:require('../../../lihunt/klic.js').hlavicky,
    proved:async(_db,account,deps)=>{assert.equal(deps.maxCompanies,1);dispatched++;vykonane.push(account);return{};},researchPerson:()=>{},fetch:async(url,options)=>{
      requests.push({url,options});
      if(url.endsWith('/rpc/li_discovery_server_config'))return Response.json(overrides.VAULT_CONFIG || {});
      if(url.endsWith('/auth/v1/user'))return Response.json({id:options.headers.Authorization==='Bearer owner-fixture'?'owner':'outsider'});
      if(url.endsWith('/rpc/je_nas'))return Response.json(true);
      if(url.includes('/li_settings?'))return Response.json([{value:'sender'}]);
      if(url.includes('/li_accounts?'))return Response.json(accounts);
      if(url.includes('/li_hunt_state?'))return Response.json(stavy);
      if(url.endsWith('/rpc/li_request_hunt')){assert.equal(options.body,'{}');return Response.json(overrides.REQUEST_ACCEPTED !== false);}
      throw new Error('Unexpected request '+url);
    }});
  vm.runInContext(stripTypeScriptTypes(zdroj),ctx);
  return {call:async(headers={},body={action:'health'})=>handler(new Request('https://function.invalid',{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(body)})),requests,background,count:()=>dispatched,vykonane:()=>vykonane};
}
/* Spusteni, pri kterem spusti prave ten ucet, ktery zadala
 * databaze. Kdyby vyber uctu nedal na povoleni lovu, tato
 * kontrola padne; MUTACE dole to overuje. */
async function rucniSpusteni(x) {
  const pred=x.count();
  assert.equal((await x.call({Authorization:'Bearer owner-fixture'},{action:'run'})).status,202);
  await Promise.all(x.background);
  assert.deepEqual(x.vykonane().slice(pred),['ucet-b'],'spustil se jiny ucet nez ten, ktery zadala databaze: '+JSON.stringify(x.vykonane().slice(pred)));
}
const MUTACE=[
  ['filtr na povoleni lovu chybi',t=>t.replace('accounts.filter((a) => povolene.has(a.id))','accounts.filter((a) => a.id)')],
  ['funkce bere ucet bez ohledu na stav',t=>t.replace('accounts.filter((a) => povolene.has(a.id))','accounts.filter((a) => true)')],
  ['planovac obehne i vypnute ucty',t=>t.replace('const targets = scheduler ? lovici : lovici.slice(0, 1);','const targets = accounts;')],
];
(async()=>{
  let x=await setup();assert.equal((await x.call()).status,401);assert(x.requests.every(r=>r.url.endsWith('/rpc/li_discovery_server_config')));
  assert.equal((await x.call({Authorization:'Bearer outsider-fixture'})).status,403);
  assert.equal((await x.call({Authorization:'Bearer owner-fixture'})).status,200);assert.equal(x.count(),0);
  assert.equal((await x.call({'x-discovery-secret':'wrong'})).status,401);
  assert.equal((await x.call({'x-discovery-secret':'scheduler-fixture'},{action:'run'})).status,202);await Promise.all(x.background);assert.equal(x.count(),1);
  assert.deepEqual(x.vykonane(),['ucet-b'],'planovac obehlo jen ucet, ktery ma lov zapnuty: '+JSON.stringify(x.vykonane()));
  assert(!x.requests.some(r=>r.url.endsWith('/rpc/li_request_hunt')),'scheduler must respect the regular interval');
  await rucniSpusteni(x);assert.equal(x.count(),2);
  assert(x.requests.some(r=>r.url.endsWith('/rpc/li_request_hunt')));
  x=await setup({PAPAYAI_NVIDIA_KEY:''});assert.equal((await x.call({Authorization:'Bearer owner-fixture'})).status,503);assert.equal(x.count(),0);
  x=await setup({REQUEST_ACCEPTED:false});assert.equal((await x.call({Authorization:'Bearer owner-fixture'},{action:'run'})).status,409);assert.equal(x.count(),0);
  x=await setup({HUNT_STATE:[]});assert.equal((await x.call({Authorization:'Bearer owner-fixture'},{action:'run'})).status,409);assert.equal(x.count(),0);
  assert.equal((await x.call({Authorization:'Bearer owner-fixture'},{padding:'x'.repeat(17000)})).status,413);
  assert.equal((await x.call({Authorization:'Bearer owner-fixture'},[])).status,400);
  x=await setup({PAPAYAI_NVIDIA_KEY:'',VAULT_CONFIG:{PAPAYAI_NVIDIA_KEY:'vault-nvidia-key'}});
  const health=await x.call({Authorization:'Bearer owner-fixture'});assert.equal(health.status,200);assert(!(await health.text()).includes('vault-nvidia-key'));
  let spadlo=0;
  for(const [jmeno,zmutuj] of MUTACE){
    const zmuteny=zmutuj(source);
    assert.notEqual(zmuteny,source,'mutace '+jmeno+' zdroj vubec nezmenila');
    let padne=false;
    try{await rucniSpusteni(await setup({},zmuteny));}catch{padne=true;}
    assert.ok(padne,'brana propustila mutaci: '+jmeno);
    spadlo++;
  }
  console.log('Discovery backend authorization, dispatch and account choice tests passed, with '+spadlo+' mutations the gate must reject');
})().catch(e=>{console.error(e);process.exitCode=1;});
