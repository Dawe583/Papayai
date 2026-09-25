'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {nactiVyhledavaciKlice}=require('./vyhledavaci-klice');
function fixture(run){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'papayai-keys-'));
 const file=path.join(dir,'search-keys.json');
 try{return run(dir,file);}finally{if(fs.existsSync(file))fs.unlinkSync(file);fs.rmdirSync(dir);}
}
test('missing credential file does not invent keys or fail preview prerequisites',()=>fixture((dir)=>{
 const env={};assert.deepEqual(nactiVyhledavaciKlice(dir,env),{SERPER_KEY:false,PLACES_KEY:false});assert.deepEqual(env,{});
}));
test('only supported string keys load and existing environment wins',()=>fixture((dir,file)=>{
 fs.writeFileSync(file,JSON.stringify({SERPER_KEY:'file-serper',PLACES_KEY:' file-places ',NODE_OPTIONS:'--injected',POMOCNIK_UCET:'other'}));
 const env={SERPER_KEY:'environment-serper'};
 assert.deepEqual(nactiVyhledavaciKlice(dir,env),{SERPER_KEY:true,PLACES_KEY:true});
 assert.deepEqual(env,{SERPER_KEY:'environment-serper',PLACES_KEY:'file-places'});
}));
test('invalid key types are ignored and malformed JSON errors never expose values',()=>fixture((dir,file)=>{
 fs.writeFileSync(file,JSON.stringify({SERPER_KEY:123,PLACES_KEY:{value:'hidden'}}));
 const env={};assert.deepEqual(nactiVyhledavaciKlice(dir,env),{SERPER_KEY:false,PLACES_KEY:false});
 fs.writeFileSync(file,'{"SERPER_KEY":"secret-value-that-must-not-be-logged');
 assert.throws(()=>nactiVyhledavaciKlice(dir,{}),e=>e.message.includes('search-keys.json')&&!e.message.includes('secret-value'));
}));
