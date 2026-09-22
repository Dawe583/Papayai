'use strict';
const fs=require('node:fs');
const path=require('node:path');
const RETRY_MS=15*60*1000;
function vytvorLov({profile,account,run,canRetry,log=()=>{},now=Date.now}) {
 const file=path.join(profile,'hunt-retry-'+encodeURIComponent(account)+'.json');
 let retryAt=0,inFlight=null;
 try {
  const saved=JSON.parse(fs.readFileSync(file,'utf8'));
  if(!Number.isFinite(saved.retryAt)||saved.retryAt<0)throw new Error('Invalid retry time');
  retryAt=saved.retryAt;
 }catch(e){if(e.code!=='ENOENT')throw new Error('Nelze nacist mistni pauzu vyhledavani; zkontrolujte hunt-retry soubor v profilu.');}
 function save(value) {
  fs.mkdirSync(profile,{recursive:true});
  const temp=file+'.tmp';
  fs.writeFileSync(temp,JSON.stringify({account,retryAt:value}),{mode:0o600});
  fs.renameSync(temp,file);
  retryAt=value;
 }
 function start() {
  if(inFlight)return inFlight;
  if(now()<retryAt&&!canRetry)return Promise.resolve({skipped:true,backoff:true,retryAt});
  inFlight=Promise.resolve().then(async()=>{
   if(now()<retryAt&&!await canRetry().catch(()=>false))return {skipped:true,backoff:true,retryAt};
   // Persist before requesting paid work too: a crash cannot immediately repeat it.
   save(now()+RETRY_MS);
   const result=await run();
   save(0); // Includes skipped/no lease: they must not delay the next eligible check.
   return result;
  }).catch(error=>{
   retryAt=now()+RETRY_MS;
   let diskError=false;
   try{save(retryAt);}catch(_){diskError=true;}
   log('vyhledavani selhalo, dalsi pokus nejdrive '+new Date(retryAt).toISOString()+': '+String(error.message||error).slice(0,200)+(diskError?' (pauzu nelze ulozit; dalsi beh bez zapisu na disk nezacne)':''));
   return {failed:true,retryAt};
  }).finally(()=>{inFlight=null;});
  return inFlight;
 }
 return {start,get retryAt(){return retryAt;},get running(){return !!inFlight;}};
}
module.exports={vytvorLov,RETRY_MS};
