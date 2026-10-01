/* Real Chromium DOM and source modules. Every external request is blocked. */
'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
let browser;
before(async()=>{browser=await chromium.launch({headless:true});});
after(async()=>{if(browser)await browser.close();});
async function setup(t){
 const page=await browser.newPage();page.setDefaultTimeout(3000);t.after(()=>page.close());
 const errors=[];page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
 await page.route('**/*',route=>route.abort());
 await page.setContent('<main id="studio" data-view="seo">'+fs.readFileSync(path.join(__dirname,'screens/50-seo.html'),'utf8')+'</main>');
 await page.evaluate(()=>{
  window.authFixture={uid:'a',epoch:1};window.notifications=[];
  window.fetch=()=>Promise.reject(new Error('Network forbidden in source test'));
  window.Etalon={ucet:{mam:()=>true,kdo:()=>({uid:authFixture.uid}),epoch:()=>authFixture.epoch},
   app:{rekni:t=>notifications.push(t),prekresli(){}}};
 });
 // esc.js stojí v sestavení úplně první a moduly si jeho esc jen půjčují
 // na vrcholu svého obalu (41-seo.js:79, 90-radar.js:180). Tahle stránka
 // si moduly natahuje sama, ne ze sestavení, takže musí dostat i esc.js.
 // Bez něj je v obou esc neexistující a první kreslení spadne na
 // "esc is not a function".
 for(const file of ['esc.js','data.js','moduly/90-radar.js','moduly/41-seo.js'])await page.addScriptTag({content:fs.readFileSync(path.join(__dirname,file),'utf8')});
 await page.evaluate(()=>{
  window.el=document.querySelector('#studio');window.api=Etalon.seo;
  window.scope={property:'sc-domain:a.invalid',from:'2026-01-01',to:'2026-01-31',type:'web'};
  window.csv='Query,Clicks,Impressions\nshared,2,20';
  window.add=(text=csv,metadata=scope)=>api.ulozGsc(api.parseGsc(text,metadata));
  window.draw=()=>Etalon.obrazovky.seo.kresli(el);Etalon.obrazovky.seo.sestav(el);
  window.change=(selector,value)=>{const n=el.querySelector(selector);if(!n)throw new Error('Missing '+selector);n.value=value;n.dispatchEvent(new Event('change',{bubbles:true}));};
 });return page;
}
async function select(page,index=0,property='sc-domain:a.invalid'){
 await page.evaluate(({index,property})=>{
  change('[data-seo-batch]',api.data().gscImporty[index].id);
  change('[data-seo-property]',JSON.stringify(property));
 },{index,property});
}
test('no selection has no totals; two properties are never summed',async t=>{
 const p=await setup(t);await p.evaluate(()=>{add();add(csv,{...scope,property:'https://b.invalid/'});draw();});
 assert.equal(await p.locator('[data-p="seoClicks"]').textContent(),'No data');
 assert.match(await p.locator('[data-p="seoCoverage"]').textContent(),/Select an import/);
 await select(p);assert.equal(await p.locator('[data-p="seoClicks"]').textContent(),'2');
 await select(p,1,'https://b.invalid/');assert.equal(await p.locator('[data-p="seoClicks"]').textContent(),'2');
});
test('one CSV containing two periods requires explicit report scope',async t=>{
 const p=await setup(t);await p.evaluate(()=>{
  add('Property,Start Date,End Date,Search Type,Query,Clicks,Impressions\nsc-domain:a.invalid,2026-01-01,2026-01-31,web,q,2,20\nsc-domain:a.invalid,2026-02-01,2026-02-28,web,q,3,30',{});draw();
 });await select(p);
 assert.equal(await p.locator('[data-p="seoClicks"]').textContent(),'No data');
 await p.evaluate(()=>{const n=el.querySelector('[data-seo-report]');change('[data-seo-report]',n.options[1].value);});
 assert.equal(await p.locator('[data-p="seoClicks"]').textContent(),'2');
});
test('redraw preserves selections and unsaved metadata; stale selection clears',async t=>{
 const p=await setup(t);await p.evaluate(()=>{add();draw();});await select(p);
 await p.locator('[data-seo-scope-controls] summary').click();
 await p.locator('[data-seo-import-property]').fill('https://unsaved.invalid/');
 await p.evaluate(()=>{draw();draw();});
 assert.equal(await p.locator('[data-seo-import-property]').inputValue(),'https://unsaved.invalid/');
 assert.equal(await p.locator('[data-seo-property]').inputValue(),JSON.stringify('sc-domain:a.invalid'));
 assert.equal(await p.locator('[data-seo-batch]').count(),1);
 await p.evaluate(()=>{Etalon.data.zmen(d=>{d.seoData.gscImporty=[];d.seoData.gsc=[];});draw();});
 assert.equal(await p.locator('[data-seo-batch]').inputValue(),'');assert.equal(await p.locator('[data-p="seoClicks"]').textContent(),'No data');
});
test('legacy selection is explicitly unscoped and does not claim totals',async t=>{
 const p=await setup(t);await p.evaluate(()=>{Etalon.data.zmen(d=>{d.seoData={gsc:[{dotaz:'old',prokliky:99,zobrazeni:100}]};});draw();change('[data-seo-batch]','legacy');});
 assert.equal(await p.locator('[data-p="seoClicks"]').textContent(),'No data');assert.match(await p.locator('[data-p="seoCoverage"]').textContent(),/unscoped|unknown/i);
 assert.match(await p.locator('[data-p="seoQueries"]').textContent(),/old/);
});
for(const outcome of ['resolve','reject','resolved'])test('file.text '+outcome+' cannot mutate the next session',async t=>{
 const p=await setup(t);await p.evaluate(outcome=>{
  let done,fail;const text=outcome==='resolved'?Promise.resolve(csv):new Promise((r,j)=>{done=r;fail=j;});
  const f=el.querySelector('[data-seo-file]');Object.defineProperty(f,'files',{configurable:true,value:[{size:100,text:()=>text}]});
  f.dispatchEvent(new Event('change',{bubbles:true}));authFixture.uid='b';authFixture.epoch++;
  if(outcome==='resolve')done(csv);if(outcome==='reject')fail(new Error('old A failure'));
 },outcome);
 await p.evaluate(()=>new Promise(r=>setTimeout(r,0)));
 assert.equal(await p.evaluate(()=>api.data().gscImporty.length),0);
 assert.equal(await p.locator('[data-p="seoError"]').textContent(),'');
});
test('explicit metadata imports without changing dirty selection; conflict is not saved',async t=>{
 const p=await setup(t);await p.evaluate(()=>{draw();});
 await p.locator('[data-seo-scope-controls] summary').click();
 await p.locator('[data-seo-import-property]').fill('sc-domain:a.invalid');
 await p.locator('[data-seo-import-from]').fill('2026-01-01');await p.locator('[data-seo-import-to]').fill('2026-01-31');
 await p.locator('[data-seo-import-type]').fill('web');
 await p.locator('[data-seo-file]').setInputFiles({name:'ignored-site-name.csv',mimeType:'text/csv',buffer:Buffer.from('Query,Clicks,Impressions\nq,2,20')});
 await p.waitForFunction(()=>Etalon.seo.data().gscImporty.length===1);
 assert.equal(await p.locator('[data-seo-batch]').inputValue(),'');
 assert.equal(await p.evaluate(()=>api.data().gsc[0].gscScope.property),'sc-domain:a.invalid');
 await p.locator('[data-seo-file]').setInputFiles({name:'other.csv',mimeType:'text/csv',buffer:Buffer.from('Query,Clicks,Impressions\nq,3,20')});
 await p.waitForFunction(()=>document.querySelector('[data-p="seoError"]').textContent.includes('conflict'));
 assert.equal(await p.evaluate(()=>api.data().gsc[0].prokliky),2);
 assert(!/saved/i.test(await p.locator('[data-p="seoNotice"]').textContent()));
});

test('dated queries honor the selected window and display their actual dimensions',async t=>{
 const p=await setup(t);await p.evaluate(()=>{
  add('Query,Date,Page,Country,Device,Clicks,Impressions\nq,2026-01-01,/early,CZ,mobile,7,70\nq,2026-01-31,/latest,CZ,desktop,2,20');draw();
 });await select(p);
 assert.equal(await p.locator('[data-p="seoClicks"]').textContent(),'2');
 const table=await p.locator('[data-p="seoQueries"]').textContent();assert(table.includes('/latest'));assert(table.includes('desktop'));assert(!table.includes('/early'));
 await p.evaluate(()=>change('[data-seo-period]','550'));
 assert.equal(await p.locator('[data-p="seoClicks"]').textContent(),'9');
});
test('missing metadata remains unknown even with an unrelated selected client site',async t=>{
 const p=await setup(t);await p.evaluate(()=>{el.dataset.seoProject='unrelated-client';draw();});
 await p.locator('[data-seo-file]').setInputFiles({name:'sc-domain.fake.com-January.csv',mimeType:'text/csv',buffer:Buffer.from('Query,Clicks,Impressions\nq,1,2')});
 await p.waitForFunction(()=>Etalon.seo.data().gscImporty.length===1);
 assert.deepEqual(await p.evaluate(()=>api.data().gsc[0].gscScope),{property:null,from:null,to:null,type:null});
 await select(p,0,null);assert.match(await p.locator('[data-p="seoCoverage"]').textContent(),/Unknown property/);
});
test('same-user refresh accepts pending file; import never claims durable save',async t=>{
 const p=await setup(t);await p.evaluate(()=>{
  let finish;const read=new Promise(r=>finish=r),f=el.querySelector('[data-seo-file]');
  Object.defineProperty(f,'files',{configurable:true,value:[{size:100,text:()=>read}]});
  f.dispatchEvent(new Event('change',{bubbles:true}));authFixture.access='refreshed';finish(csv);
 });await p.waitForFunction(()=>Etalon.seo.data().gscImporty.length===1);
 assert.match(await p.locator('[data-p="seoNotice"]').textContent(),/staged for sync/);
});
test('stale property cannot silently select another property from the batch',async t=>{
 const p=await setup(t);await p.evaluate(()=>{add();draw();});await select(p);
 await p.evaluate(()=>{Etalon.data.zmen(d=>{d.seoData.gsc[0].gscScope.property='https://other.invalid/';});draw();});
 assert.equal(await p.locator('[data-seo-property]').inputValue(),'');
 assert.equal(await p.locator('[data-p="seoClicks"]').textContent(),'No data');
});

test('in-flight import preserves a newer explicit batch/property selection',async t=>{
 const p=await setup(t);await p.evaluate(()=>{add();add(csv,{...scope,property:'https://b.invalid/'});draw();});await select(p);
 await p.evaluate(()=>{
  window.finishImport=null;const read=new Promise(r=>finishImport=r),f=el.querySelector('[data-seo-file]');
  Object.defineProperty(f,'files',{configurable:true,value:[{size:100,text:()=>read}]});f.dispatchEvent(new Event('change',{bubbles:true}));
 });await select(p,1,'https://b.invalid/');
 await p.evaluate(()=>finishImport('Query,Clicks,Impressions\nnew,1,2'));
 await p.waitForFunction(()=>Etalon.seo.data().gscImporty.length===3);
 assert.equal(await p.locator('[data-seo-property]').inputValue(),JSON.stringify('https://b.invalid/'));
 assert.equal(await p.locator('[data-p="seoClicks"]').textContent(),'2');
});
test('dimensioned daily rows never become a last-row-wins trend',async t=>{
 const p=await setup(t);await p.evaluate(()=>{
  window.series=[];Etalon.kresba={cara:(host,config)=>series.push(config.rady[0].hodnoty)};
  add('Date,Device,Clicks,Impressions\n2026-01-31,mobile,2,20\n2026-01-31,desktop,3,30');draw();
 });await select(p);
 assert.deepEqual(await p.evaluate(()=>series[series.length-1]),[]);
 const text=await p.locator('[data-p="seoQueries"]').textContent();assert(text.includes('mobile'));assert(text.includes('desktop'));
});
test('UI provenance batch limit rejection retains previous imports with no save claim',async t=>{
 const p=await setup(t);await p.evaluate(()=>{
  for(let i=0;i<api.limityGsc().batches;i++)add(csv.replace('shared','query'+i),{});draw();
 });
 await p.locator('[data-seo-file]').setInputFiles({name:'new.csv',mimeType:'text/csv',buffer:Buffer.from('Query,Clicks,Impressions\nnew,1,2')});
 await p.waitForFunction(()=>document.querySelector('[data-p="seoError"]').textContent.includes('limit'));
 assert.equal(await p.evaluate(()=>api.data().gscImporty.length),32);
 assert(!/staged|saved/i.test(await p.locator('[data-p="seoNotice"]').textContent()));
});

test('stale report period never silently selects the remaining period',async t=>{
 const p=await setup(t);await p.evaluate(()=>{
  add('Property,Start Date,End Date,Search Type,Query,Clicks,Impressions\nsc-domain:a.invalid,2026-01-01,2026-01-31,web,q,2,20\nsc-domain:a.invalid,2026-02-01,2026-02-28,web,q,3,30',{});draw();
 });await select(p);await p.evaluate(()=>{
  const n=el.querySelector('[data-seo-report]');change('[data-seo-report]',n.options[1].value);
  Etalon.data.zmen(d=>{d.seoData.gsc=d.seoData.gsc.filter(r=>r.gscScope.from==='2026-02-01');});draw();draw();
 });
 assert.equal(await p.locator('[data-seo-report]').inputValue(),'');assert.equal(await p.locator('[data-p="seoClicks"]').textContent(),'No data');
});
