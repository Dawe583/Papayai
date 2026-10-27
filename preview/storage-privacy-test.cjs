/* Offline real-module privacy and ambiguous-write regression. */
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const fixture=fs.readFileSync(path.join(__dirname,'sklad-nasucho.js'),'utf8');
const factory=vm.runInNewContext(fixture.slice(0,fixture.indexOf('(async () => {')).replace('return { D, S:', 'return { ctx, D, S:')+';prostredi', {require,__dirname,Date,Response,URL,AbortController,console});
const PRIVATE='PRIVATE_RESPONSE_SENTINEL',STREAM='PRIVATE_STREAM_SENTINEL';
function env(){const e=factory();e.logs=[];e.ctx.window.console=true;e.ctx.console.error=(...args)=>e.logs.push(args);return e;}
function clean(e,result){const serialized=JSON.stringify([e.logs,result,e.S.potiz()]);assert.equal(serialized.includes(PRIVATE),false);assert.equal(serialized.includes(STREAM),false);}
function add(e){e.D.zmen(db=>db.klienti.push({id:'1',web:'Web',stitky:[]}));}
function textFailure(){return {ok:true,status:200,headers:new Headers(),text:()=>Promise.reject(new Error(STREAM))};}
for(const status of [401,403,409,503]) test('read HTTP '+status+' omits raw body and keeps controlled message',async()=>{
 const e=env();e.ctx.fetch=async()=>new Response(JSON.stringify({message:PRIVATE,details:PRIVATE,hint:{raw:PRIVATE}}),{status});
 const r=await e.S.stahni(true);assert.equal(r.stazeno,0);assert.ok(r.veta);assert.ok(e.logs.length);assert.equal(e.logs[0][1].status,status);clean(e,r);
 if(status===401||status===403)assert.match(r.veta,/Přihlas se znovu/);
});
for(const mode of ['post','patch']) test('queued '+mode+' HTTP conflict retains queue and sanitized diagnostics',async()=>{
 const e=env();add(e);if(mode==='patch'){await e.S.odesli();e.D.zmen(db=>{db.klienti=[];});}
 e.ctx.fetch=async()=>new Response(JSON.stringify({message:PRIVATE,details:PRIVATE}),{status:409});
 const n=e.D.fronta().length;const r=await e.S.odesli();
 // HTTP 409 je konflikt, ne selhání. Doručení 'conflict' přibylo s CAS
 // verzováním (677616a) a sklad-nasucho.js:363 drží tutéž větu; 'failed'
 // zůstalo pro odmítnutí přístupu (sklad-nasucho.js:385). Tento test
 // tvrdil 'failed' a od té doby padal, ačkoli appka dělá, co má.
 // Co se tady měří: fronta zůstane nevyprázdněná a diagnostika bude
 // řízená, tedy ani tělo odpovědi, ani proud se do logu nedostanou.
 assert.equal(r.delivery,'conflict');assert.equal(e.D.fronta().length,n);assert.ok(e.logs.length);clean(e,r);
});
test('read response.text rejection is normalized and does not apply or advance',async()=>{
 const e=env(),before=JSON.stringify(e.D.db),cursor=JSON.stringify(e.D.skladStav());e.ctx.fetch=async()=>textFailure();
 const r=await e.S.stahni(true);assert.equal(r.stazeno,0);clean(e,r);assert.equal(JSON.stringify(e.D.db),before);assert.equal(JSON.stringify(e.D.skladStav()),cursor);
});
for(const mode of ['post','patch']) test('body failure after '+mode+' remains unknown and cannot blindly retry',async()=>{
 const e=env();add(e);if(mode==='patch'){await e.S.odesli();e.D.zmen(db=>{db.klienti=[];});}
 let writes=0;e.ctx.fetch=async()=>{writes++;return textFailure();};const n=e.D.fronta().length;
 const r=await e.S.odesli();assert.equal(r.delivery,'unknown');assert.match(r.veta,/Keep this tab open/);assert.equal(r.poslano,0);assert.equal(e.D.fronta().length,n);clean(e,r);
 await e.S.odesli();assert.equal(writes,1,'no automatic second write after ambiguous commit');
});
for(const method of ['odesliVse','stahniVse']) test('explicit '+method+' does not expose response.text error in UI',async()=>{
 const e=env();add(e);e.ctx.fetch=async()=>textFailure();const r=await e.S[method]();clean(e,r);assert.ok(r.veta);
 if(method==='odesliVse'){assert.equal(e.S.doruceni(),'unknown');assert.match(r.veta,/Keep this tab open/);}
});
test('empty ACK remains unknown without draining pending writes',async()=>{
 const e=env();add(e);e.ctx.fetch=async()=>new Response('[]',{status:200});const r=await e.S.odesli();assert.equal(r.delivery,'unknown');assert.ok(e.D.fronta().length);clean(e,r);
});
test('successful ACK and data roundtrip unchanged',async()=>{const e=env();add(e);const r=await e.S.odesli();assert.equal(r.delivery,'acknowledged');assert.equal(e.D.fronta().length,0);assert.equal(e.logs.length,0);});
test('stale body rejection cannot report or alter new identity',async()=>{
 const e=env();let reject;let epoch=1;e.ctx.window.Etalon.ucet.epoch=()=>epoch;
 e.ctx.fetch=async()=>({ok:true,status:200,headers:new Headers(),text:()=>new Promise((_,r)=>{reject=r;})});
 const pending=e.S.stahni(true);for(let i=0;i<20&&!reject;i++)await Promise.resolve();assert.ok(reject);epoch=2;e.S.resetRelace();reject(new Error(STREAM));const r=await pending;
 assert.equal(r.veta,'');assert.equal(e.logs.length,0);assert.equal(e.S.potiz(),'');clean(e,r);
});

test('body rejection after explicit upload also blocks another explicit upload',async()=>{
 const e=env();add(e);let writes=0;e.ctx.fetch=async()=>{writes++;return textFailure();};
 const first=await e.S.odesliVse();assert.equal(e.S.doruceni(),'unknown');assert.match(first.veta,/Keep this tab open/);
 const second=await e.S.odesliVse();assert.equal(writes,1);assert.equal(e.S.doruceni(),'unknown');clean(e,second);
});
test('direct fetch failure remains sanitized and ambiguous for a write',async()=>{
 const e=env();add(e);let writes=0;e.ctx.fetch=async()=>{writes++;throw new Error(STREAM);};
 const r=await e.S.odesli();assert.equal(r.delivery,'unknown');clean(e,r);await e.S.odesli();assert.equal(writes,1);
});
