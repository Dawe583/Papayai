'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {zamkniProfil}=require('./zamek');
test('same profile refuses a second worker before it can touch tokens',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'papayai-lock-'));
 let release;
 try {
  release=await zamkniProfil(dir);
  await assert.rejects(zamkniProfil(dir),/uz pouziva/);
  await release();release=null;
  release=await zamkniProfil(dir);
 }finally{if(release)await release();fs.rmdirSync(dir);}
});
test('OS releases profile lock after forced worker termination without stale files',{timeout:10000},async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'papayai-lock-kill-'));
 const code="require('./zamek').zamkniProfil(process.argv[1]).then(()=>{process.send('locked');setInterval(()=>{},1000);}).catch(e=>{process.send(e.message);process.exit(1);});";
 const child=spawn(process.execPath,['-e',code,dir],{cwd:__dirname,stdio:['ignore','ignore','pipe','ipc']});
 let release;
 try {
  const [message]=await once(child,'message');assert.equal(message,'locked');
  await assert.rejects(zamkniProfil(dir),/uz pouziva/);
  const exited=once(child,'exit');child.kill();await exited;
  release=await zamkniProfil(dir);
  assert.deepEqual(fs.readdirSync(dir),[]);
 }finally{
  if(child.exitCode===null && child.signalCode===null)child.kill();
  if(release)await release();fs.rmdirSync(dir);
 }
});
test('installation preflight waits for delayed profile release without bypassing it',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'papayai-lock-wait-'));
 let first=await zamkniProfil(dir),second;
 let timer;
 try{
  const started=Date.now();
  timer=setTimeout(async()=>{await first();first=null;},250);
  second=await zamkniProfil(dir,{waitMs:1500});
  assert.ok(Date.now()-started>=200);
  await assert.rejects(zamkniProfil(dir),/uz pouziva/);
 }finally{clearTimeout(timer);if(first)await first();if(second)await second();fs.rmdirSync(dir);}
});
test('installation preflight times out while old worker still owns the profile',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'papayai-lock-timeout-'));
 const release=await zamkniProfil(dir);
 try{
  const started=Date.now();
  await assert.rejects(zamkniProfil(dir,{waitMs:150}),/uz pouziva/);
  assert.ok(Date.now()-started>=100);
  await assert.rejects(zamkniProfil(dir),/uz pouziva/);
 }finally{await release();fs.rmdirSync(dir);}
});
