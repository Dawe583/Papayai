'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {vyberRezim,popisRezimu,vykonejKolo}=require('./rezim');
test('default preview never starts discovery, sending or LinkedIn maintenance',async()=>{
 const mode=vyberRezim([]),calls=[];
 await vykonejKolo(mode,{presence:async()=>calls.push('heartbeat'),preview:async()=>calls.push('preview'),hunt:()=>assert.fail('hunt'),send:()=>assert.fail('send'),maintenance:()=>assert.fail('browser')});
 assert.deepEqual(calls,['heartbeat','preview']);assert.equal(mode.send,false);
});
test('legacy discovery flag cannot run hunter, claim/send jobs or inspect LinkedIn',async()=>{
 const mode=vyberRezim(['--discover']),calls=[];
 await vykonejKolo(mode,{presence:async()=>calls.push(popisRezimu(mode)),hunt:()=>assert.fail('local discovery forbidden'),preview:async()=>calls.push('read-only-queue'),send:()=>assert.fail('claim or send'),maintenance:()=>assert.fail('browser')});
 assert.deepEqual(calls,['vyhledavani bezi v Papayai, tento pomocnik neodesila','read-only-queue']);
 assert.equal(mode.send,false);assert.equal(mode.hunt,false);
 assert.equal(popisRezimu(mode,true),'vyhledavani bezi v Papayai, tento pomocnik neodesila');
});
test('only explicit live mode dispatches sending and browser maintenance',async()=>{
 const calls=[];
 const mode=vyberRezim(['--live']);assert.equal(mode.hunt,false);
 await vykonejKolo(mode,{presence:async()=>calls.push('heartbeat'),hunt:()=>assert.fail('local discovery forbidden'),preview:()=>assert.fail('preview'),send:async()=>calls.push('send'),maintenance:async()=>calls.push('browser')});
 assert.deepEqual(calls,['heartbeat','send','browser']);
 assert.throws(()=>vyberRezim(['--live','--discover']),/Vyber jen/);
});
