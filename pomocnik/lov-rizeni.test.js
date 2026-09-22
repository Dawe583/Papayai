'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {vytvorLov,RETRY_MS}=require('./lov-rizeni');
async function fixture(run){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'papayai-hunt-backoff-'));
 try{await run(dir);}finally{for(const file of fs.readdirSync(dir))fs.unlinkSync(path.join(dir,file));fs.rmdirSync(dir);}
}
test('failed hunt waits fifteen minutes across helper restarts and logs failure once',()=>fixture(async profile=>{
 let time=1000000,calls=0;const logs=[];
 const run=async()=>{calls++;if(calls===1)throw new Error('source unavailable');return {leads:1};};
 const options={profile,account:'sender',run,now:()=>time,log:m=>logs.push(m)};
 let controller=vytvorLov(options);
 assert.equal((await controller.start()).failed,true);assert.equal(calls,1);assert.equal(logs.length,1);
 assert.equal((await controller.start()).backoff,true);assert.equal(calls,1);
 time+=RETRY_MS-1;controller=vytvorLov(options);
 assert.equal((await controller.start()).backoff,true);assert.equal(calls,1);assert.equal(logs.length,1);
 time+=2;
 assert.deepEqual(await controller.start(),{leads:1});assert.equal(calls,2);assert.equal(controller.retryAt,0);
 assert.equal(vytvorLov(options).retryAt,0);
}));
test('skipped hunt with no lease does not create retry backoff',()=>fixture(async profile=>{
 let calls=0;
 const options={profile,account:'sender',run:async()=>{calls++;return {skipped:true};},now:()=>1000000};
 const controller=vytvorLov(options);
 assert.deepEqual(await controller.start(),{skipped:true});assert.equal(controller.retryAt,0);
 await vytvorLov(options).start();assert.equal(calls,2);
}));
test('only one hunt is in flight in the process',()=>fixture(async profile=>{
 let complete,calls=0;
 const controller=vytvorLov({profile,account:'sender',run:()=>{calls++;return new Promise(resolve=>{complete=resolve;});}});
 const first=controller.start(),second=controller.start();
 assert.equal(first,second);
 await new Promise(resolve=>setImmediate(resolve));assert.equal(calls,1);
 complete({leads:1});await first;assert.equal(controller.running,false);
}));
test('only an explicit new Papayai request can bypass local error backoff',()=>fixture(async profile=>{
 let requested=false,calls=0;
 const controller=vytvorLov({profile,account:'sender',now:()=>1000000,canRetry:async()=>requested,run:async()=>{calls++;if(calls===1)throw Error('failure');return {leads:1};}});
 await controller.start();
 assert.equal((await controller.start()).backoff,true);assert.equal(calls,1);
 requested=true;
 assert.equal((await controller.start()).leads,1);assert.equal(calls,2);
}));
