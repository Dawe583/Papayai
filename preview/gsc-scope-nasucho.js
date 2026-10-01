/* Pure source modules with ephemeral business state. No GSC network or disk data. */
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
function environment(){
 const disk=new Map();
 const c={window:{Etalon:{}},localStorage:{getItem:k=>disk.get(k)||null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)},Date,TextEncoder,console,setTimeout:()=>0,clearTimeout(){}};
 vm.createContext(c);
 for(const file of ['esc.js','data.js','moduly/90-radar.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),c);
 return {ctx:c,api:c.window.Etalon.seo,D:c.window.Etalon.data,disk};
}
const scope={property:'https://a.example.invalid/',from:'2026-09-01',to:'2026-09-21',type:'web'};
const csv='Query,Clicks,Impressions,Position\nshared query,2,20,3';
function save(e,text=csv,s=scope){const parsed=e.api.parseGsc(text,s);assert(!parsed.chyba,parsed.chyba);e.api.ulozGsc(parsed);return parsed;}

test('same query on two supplied properties stays separate',()=>{
 const e=environment();save(e);save(e,csv,{...scope,property:'https://b.example.invalid/'});
 assert.equal(e.api.data().gsc.length,2);
});
test('same query in different actual periods or search types stays separate',()=>{
 const e=environment();save(e);save(e,csv,{...scope,from:'2026-08-01',to:'2026-08-31'});save(e,csv,{...scope,type:'image'});
 assert.equal(e.api.data().gsc.length,3);
});
test('CSV dimensions preserve site page query date country and device independently',()=>{
 const e=environment();const rows=[
 'https://a.example.invalid/,/one,repeat,2026-09-01,CZE,mobile,1,10',
 'https://a.example.invalid/,/two,repeat,2026-09-01,CZE,mobile,1,10',
 'https://a.example.invalid/,/one,repeat,2026-09-02,CZE,mobile,1,10',
 'https://a.example.invalid/,/one,repeat,2026-09-01,CZE,desktop,1,10',
 'https://b.example.invalid/,/one,repeat,2026-09-01,CZE,mobile,1,10',
 'https://a.example.invalid/,/one,repeat,2026-09-01,DEU,mobile,1,10'];
 const p=save(e,'Property,Page,Query,Date,Country,Device,Clicks,Impressions\n'+rows.join('\n'),{from:scope.from,to:scope.to,type:'web'});
 assert.equal(p.druh,'dotazy');assert.equal(e.api.data().gsc.length,6);
 const r=e.api.data().gsc[0];assert.equal(r.dotaz,'repeat');assert.equal(r.den,'2026-09-01');
 assert.equal(r.gscScope.property,'https://a.example.invalid/');
 assert.equal(r.gscDimensions.page,'/one');assert.equal(r.gscDimensions.country,'CZE');assert.equal(r.gscDimensions.device,'mobile');
});
test('exact reimport is idempotent and does not enqueue another optimistic write',()=>{
 const e=environment();save(e);const before=e.D.export(),queue=e.D.fronta().length;
 save(e);assert.equal(e.D.export(),before);assert.equal(e.D.fronta().length,queue);
});
test('unknown metadata is explicit and distinct unknown imports never overwrite',()=>{
 const e=environment();const p=save(e,csv,{});save(e,csv.replace('2,20','3,20'),{});
 assert.equal(e.api.data().gsc.length,2);assert.equal(p.radky[0].gscScope.property,null);
 assert.equal(p.radky[0].gscScope.from,null);assert.equal(p.radky[0].gscScope.to,null);assert.equal(p.radky[0].gscScope.type,null);
});
test('legacy unscoped rows are preserved without inferred owner or period',()=>{
 const e=environment();const old={dotaz:'shared query',prokliky:99,zobrazeni:100,pozice:1};
 e.D.zmen(db=>{db.seoData={gsc:[old]};});save(e);
 assert.equal(e.api.data().gsc.length,2);assert.equal(JSON.stringify(e.api.data().gsc[0]),JSON.stringify(old));
});
test('same fully known identity with changed metrics is an explicit atomic conflict',()=>{
 const e=environment();save(e);const before=e.D.export();
 assert.throws(()=>save(e,csv.replace('2,20','3,20')),/conflict/i);assert.equal(e.D.export(),before);
});
test('row property cannot silently disagree with supplied import scope',()=>{
 const e=environment();const parsed=e.api.parseGsc('Property,Query,Clicks,Impressions\nhttps://b.example.invalid/,q,1,2',scope);
 assert(parsed.chyba);assert.equal(parsed.radky.length,0);
});
test('malformed CSV does not change any imported history',()=>{
 const e=environment();save(e);const before=e.D.export();
 const parsed=e.api.parseGsc('Query,Clicks,Impressions\n"broken,1,2',scope);
 assert(parsed.chyba);assert.equal(parsed.radky.length,0);assert.equal(e.D.export(),before);
});
test('input stays in ephemeral state, never restores business localStorage',()=>{
 const e=environment();save(e);assert.equal(e.disk.has('etalon-data'),false);
});

test('batch selection never includes another site or unknown legacy rows',()=>{
 const e=environment();save(e);save(e,csv,{...scope,property:'https://b.example.invalid/'});
 const batches=e.api.data().gscImporty;assert.equal(batches.length,2);
 const a=e.api.vyberGsc(batches[0].id);assert.equal(a.gsc.length,1);assert.equal(a.gsc[0].gscScope.property,scope.property);
 assert.equal(e.api.vyberGsc('missing').gsc.length,0);
});
test('batch count limit rejects atomically without deleting old provenance',()=>{
 const e=environment();const max=e.api.limityGsc().batches;
 for(let i=0;i<max;i++)save(e,csv.replace('shared query','query '+i),{});
 const before=e.D.export();assert.throws(()=>save(e,csv,{}),/limit/i);assert.equal(e.D.export(),before);
});
test('UTF8 provenance byte limit rejects atomically',()=>{
 const e=environment();save(e);const before=e.D.export(),size=e.api.limityGsc().bytes;
 assert.throws(()=>save(e,'Query,Clicks,Impressions\n"'+('ž'.repeat(size))+'",1,2'),/limit/i);
 assert.equal(e.D.export(),before);
});
test('long distinct queries are never identified by a truncated display prefix',()=>{
 const e=environment();const prefix='q'.repeat(121);
 save(e,'Query,Clicks,Impressions\n'+prefix+'A,1,10\n'+prefix+'B,1,10');assert.equal(e.api.data().gsc.length,2);
});

test('read model mutations cannot bypass D.zmen or alter provenance',()=>{
 const e=environment();save(e);const before=e.D.export(),id=e.api.data().gscImporty[0].id;
 const view=e.api.vyberGsc(id);view.gsc[0].gscScope.property='changed';view.gsc[0].prokliky=999;
 view.batch.metadata.type='changed';assert.equal(e.D.export(),before);
});
test('malformed quote placement is rejected, not repaired into a query',()=>{
 const e=environment();const p=e.api.parseGsc('Query,Clicks,Impressions\n"bad"quote,1,2',scope);
 assert(p.chyba);assert.equal(p.radky.length,0);
});
test('query whitespace inside quotes is data and never merges identities',()=>{
 const e=environment();save(e,'Query,Clicks,Impressions\n" query ",1,2\nquery,1,2');
 assert.equal(e.api.data().gsc.length,2);
});
test('structured conflicts have a stable code and no optimistic write',()=>{
 const e=environment();save(e);let writes=0;const real=e.D.zmen;e.D.zmen=(fn)=>{writes++;return real(fn);};
 assert.throws(()=>save(e,csv.replace('2,20','3,20')),err=>err.code==='gsc_conflict');assert.equal(writes,0);
});

test('combined provenance bytes include metadata and reject without any D.zmen',()=>{
 const e=environment();const padded=csv+'\n'.repeat(Math.floor(e.api.limityGsc().bytes/3));
 save(e,padded);const before=e.D.export();let writes=0;e.D.zmen=()=>writes++;
 assert.throws(()=>save(e,padded+'\n'),err=>err.code==='gsc_limit');assert.equal(writes,0);assert.equal(e.D.export(),before);
});
for(const kind of ['load','error'])test('legacy radar FileReader '+kind+' cannot affect the next auth session',()=>{
 const e=environment(),handlers={},notices=[];let reader,epoch=1,uid='a';
 e.ctx.window.Etalon.ucet={epoch:()=>epoch,mam:()=>true,kdo:()=>({uid})};
 e.ctx.window.Etalon.app={rekni:t=>notices.push(t),prekresli(){}};
 e.ctx.FileReader=e.ctx.window.FileReader=function(){reader=this;this.readAsText=()=>{};};
 e.ctx.document={createElement:()=>({files:[{size:100}],click(){this.onchange();}})};
 e.ctx.window.Etalon.obrazovky.radar.sestav({dataset:{},addEventListener:(type,fn)=>handlers[type]=fn});
 handlers.click({target:{closest:selector=>selector==='[data-akce^="seo"]'?{dataset:{akce:'seoGsc'}}:null}});
 uid='b';epoch++;reader.result=csv;
 if(kind==='load')reader.onload();else reader.onerror();
 assert.equal(e.api.data().gsc.length,0);assert.equal(notices.length,0);
});

test('legacy Web renderer never sums two property batches or loses their provenance',()=>{
 const e=environment();save(e);save(e,csv,{...scope,property:'https://b.example.invalid/'});
 const before=e.D.export(),handlers={},nodes={};
 for(const key of ['webKliky','webImprese','webCtr','webObdobi','webGscZdroj','webGsc'])
   nodes['[data-p="'+key+'"]']={textContent:'stale',innerHTML:'stale',dataset:{}};
 const el={dataset:{},querySelector:selector=>nodes[selector]||null,addEventListener:(name,fn)=>handlers[name]=fn};
 const renderer=e.ctx.window.Etalon.obrazovky.radar;
 renderer.sestav(el);
 handlers.click({target:{closest:selector=>selector==='[data-akce="poloha"]'?{dataset:{id:'web'}}:null}});
 renderer.kresli(el);
 assert.equal(nodes['[data-p="webKliky"]'].textContent,'No data');
 assert.equal(nodes['[data-p="webImprese"]'].textContent,'No data');
 assert.equal(nodes['[data-p="webObdobi"]'].textContent,'Open SEO to select an import batch and property.');
 assert(!nodes['[data-p="webGsc"]'].innerHTML.includes('shared query'));
 assert.equal(e.D.export(),before);assert.equal(e.api.data().gscImporty.length,2);
});
