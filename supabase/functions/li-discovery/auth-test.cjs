'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {stripTypeScriptTypes}=require('node:module');
const {webcrypto}=require('node:crypto');
const source=fs.readFileSync(__dirname+'/index.ts','utf8').replace("import { proved, researchPerson } from './worker.js';",'');
async function setup(overrides={}) {
  let handler,dispatched=0;const requests=[],background=[];
  const env={SUPABASE_URL:'https://project.invalid',SUPABASE_SERVICE_ROLE_KEY:'server-fixture',SERPER_KEY:'fixture',PLACES_KEY:'fixture',PAPAYAI_NVIDIA_KEY:'fixture',LI_DISCOVERY_SCHEDULER_SECRET:'scheduler-fixture',...overrides};
  const ctx=vm.createContext({Deno:{env:{toObject:()=>env},serve:fn=>handler=fn},EdgeRuntime:{waitUntil:p=>background.push(p)},crypto:webcrypto,TextEncoder,TextDecoder,Response,Request,AbortController,AbortSignal,setTimeout,clearTimeout,console,
    proved:async(_db,_account,deps)=>{assert.equal(deps.maxCompanies,1);dispatched++;return{};},researchPerson:()=>{},fetch:async(url,options)=>{
      requests.push({url,options});
      if(url.endsWith('/rpc/li_discovery_server_config'))return Response.json(overrides.VAULT_CONFIG || {});
      if(url.endsWith('/auth/v1/user'))return Response.json({id:options.headers.Authorization==='Bearer owner-fixture'?'owner':'outsider'});
      if(url.endsWith('/rpc/je_nas'))return Response.json(true);
      if(url.includes('/li_settings?'))return Response.json([{value:'sender'}]);
      if(url.includes('/li_accounts?'))return Response.json([{active:true,owner_user_id:'owner'}]);
      if(url.endsWith('/rpc/li_request_hunt')){assert.equal(options.body,'{}');return Response.json(overrides.REQUEST_ACCEPTED !== false);}
      throw new Error('Unexpected request '+url);
    }});
  vm.runInContext(stripTypeScriptTypes(source),ctx);
  return {call:async(headers={},body={action:'health'})=>handler(new Request('https://function.invalid',{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(body)})),requests,background,count:()=>dispatched};
}
(async()=>{
  let x=await setup();assert.equal((await x.call()).status,401);assert(x.requests.every(r=>r.url.endsWith('/rpc/li_discovery_server_config')));
  assert.equal((await x.call({Authorization:'Bearer outsider-fixture'})).status,403);
  assert.equal((await x.call({Authorization:'Bearer owner-fixture'})).status,200);assert.equal(x.count(),0);
  assert.equal((await x.call({'x-discovery-secret':'wrong'})).status,401);
  assert.equal((await x.call({'x-discovery-secret':'scheduler-fixture'},{action:'run'})).status,202);await Promise.all(x.background);assert.equal(x.count(),1);
  assert(!x.requests.some(r=>r.url.endsWith('/rpc/li_request_hunt')),'scheduler must respect the regular interval');
  assert.equal((await x.call({Authorization:'Bearer owner-fixture'},{action:'run'})).status,202);await Promise.all(x.background);assert.equal(x.count(),2);
  assert(x.requests.some(r=>r.url.endsWith('/rpc/li_request_hunt')));
  x=await setup({PAPAYAI_NVIDIA_KEY:''});assert.equal((await x.call({Authorization:'Bearer owner-fixture'})).status,503);assert.equal(x.count(),0);
  x=await setup({REQUEST_ACCEPTED:false});assert.equal((await x.call({Authorization:'Bearer owner-fixture'},{action:'run'})).status,409);assert.equal(x.count(),0);
  assert.equal((await x.call({Authorization:'Bearer owner-fixture'},{padding:'x'.repeat(17000)})).status,413);
  assert.equal((await x.call({Authorization:'Bearer owner-fixture'},[])).status,400);
  x=await setup({PAPAYAI_NVIDIA_KEY:'',VAULT_CONFIG:{PAPAYAI_NVIDIA_KEY:'vault-nvidia-key'}});
  const health=await x.call({Authorization:'Bearer owner-fixture'});assert.equal(health.status,200);assert(!(await health.text()).includes('vault-nvidia-key'));
  console.log('Discovery backend authorization and dispatch tests passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
