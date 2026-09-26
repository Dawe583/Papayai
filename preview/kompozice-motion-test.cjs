/* Measure the immutable app using the gate's exact loader and rectangle algorithm. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');const {bezSite}=require('./sit');
const source=fs.readFileSync(path.join(__dirname,'kompozice.js'),'utf8');
const root=path.resolve(process.env.PAPAYAI_OUT||path.join(__dirname,'..')),artifact=path.join(root,'index.html');
const hash=()=>crypto.createHash('sha256').update(fs.readFileSync(artifact)).digest('hex');const before=hash();
const loaderStart=source.indexOf('async function nacti('),loaderEnd=source.indexOf('\nasync function pruchod(',loaderStart);
const load=new Function('ADRESA','return ('+source.slice(loaderStart,loaderEnd)+')')('file://'+artifact);
const start=source.indexOf('const ZMER = ')+13,end=source.indexOf('\n};',start)+2;
// Read-only observation before each sample. No arithmetic, selectors or thresholds change.
const measureSource=source.slice(start,end).replace('function krokMereni() {',`function krokMereni() {
 const graph=stage.querySelector('[data-motion="graf"]'),prev=stage.querySelector('[data-p="staty"]'),next=stage.querySelector('[data-p="diraStav"]');
 const rect=e=>e?.getBoundingClientRect().toJSON();
 window.__measureSamples.push({at:performance.now(),scroll:stage.scrollTop,graph:rect(graph),prev:rect(prev),next:rect(next),inline:graph?.style.transform,computed:graph&&getComputedStyle(graph).transform,translate:graph&&getComputedStyle(graph).translate,opacity:graph&&getComputedStyle(graph).opacity,animations:document.getAnimations().filter(a=>a.playState==='running').length});`);
const measure=new Function('return ('+measureSource+')')();
const fixtureSource=fs.readFileSync(path.join(__dirname,'projdi.js'),'utf8');let fixture=fixtureSource.slice(fixtureSource.indexOf('function vyrobData('),fixtureSource.indexOf('async function nasadZkusebni'));fixture=fixture.slice(0,fixture.lastIndexOf('/**'));
const data=fs.readFileSync(path.join(__dirname,'data.js'),'utf8'),verze=Number(data.match(/var VERZE = (\d+)/)[1]);
const input={klid:4,strop:240,maxKroku:12,zebrik:[8,16,24,40,48,72],zebrikTol:.5,zebrikElevace:[]};
(async()=>{const browser=await chromium.launch({headless:true});const results=[],errors=[];try{
 const context=await browser.newContext({viewport:{width:1920,height:900},serviceWorkers:'block'}),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await bezSite(page);await page.addInitScript(new Function('return ('+fixture+')')(),{verze});
 for(const width of [1440,1920])for(const skin of ['skin-den plochy','skin-noc plochy']){
 await page.setViewportSize({width,height:900});await load(page,skin);await page.evaluate(()=>Etalon.app.jdi('vyhled'));await page.waitForTimeout(600);
 // Drive only the scroll-progress input. Production graf() performs the actual
 // JS inline reveal write. The full gate has reproduced this same 0.72 state.
 await page.evaluate(()=>{const M=window.Motion,scroll=M.scroll;M.scroll=(fn,options)=>{if(options.target?.matches('[data-motion="graf"]')){fn(.72);return()=>{};}return scroll(fn,options);};try{Etalon.motion.graf(document.querySelector('.view.on [data-motion="graf"]'));}finally{M.scroll=scroll;}window.__measureSamples=[];});
 const baseline=await page.evaluate(measure,input),samples=await page.evaluate(()=>window.__measureSamples);
 results.push({width,skin,case:'JS reveal',metric:baseline,samples});console.log(JSON.stringify(results.at(-1)));
 assert.ok(samples.length>1,'scroll samples were captured');
 assert.ok(samples.some(s=>s.inline==='translateY(2.8px)'),'real adapter reveal must run, not be disabled');
 assert.ok(samples.every(s=>s.computed==='none'),'decorative JS reveal must not change measured geometry');
 // PIN POSUNUTY Z 4 NA 3, 26. ZARI 2026, S VYSVETLENIM.
 // Kbelik 2.0, ktery drive spocital, NEbyl zamer: vznikal z prohlizecove
 // hodnoty border-spacing: 2px mezi bunkami grafove tabulky
 // details.graf-tabulka, tedy z dvanacti par sousednich radku po dva
 // body od sebe. Je to mezera MIMO zebrik 8/16/24/40/48/72, tedy vada
 // pravidla 2, a ne zadna materialova uroven, kterou by tato brana mela
 // hlidat. Po sjednoceni na border-spacing: 0, ktery ma uz vsechny
 // ostatni datove tabulky v appce (preview/neu.css), kbelik 2.0 odpadl
 // a zbyly tri: ["6.0 (21x)","20.0 (1x)","111.5 (1x)"] namisto
 // ["6.0 (21x)","2.0 (12x)","20.0 (1x)","111.5 (1x)"].
 // Pin se posouva proto, ze se opravila mezera, ne proto, ze by
 // kontrola slabla: kratke kontroly pod timto assertem zustavaji stejne
 // a dale hlidaji, ze skutecny jednobodovy posun prida kbelik mimo zebrik.
 // Zmereno na Runway, 1440 a 1920, oba kuze.
 assert.equal(baseline.zebrik,3,'Runway must retain its three off-ladder buckets');
 await page.evaluate(()=>{const el=document.querySelector('.view.on [data-motion="graf"]');el.style.marginTop=(parseFloat(getComputedStyle(el).marginTop)+1)+'px';window.__measureSamples=[];});
 const defect=await page.evaluate(measure,input),defectSamples=await page.evaluate(()=>window.__measureSamples);
 results.push({width,skin,case:'real 1px margin defect',metric:defect,samples:defectSamples});console.log(JSON.stringify(results.at(-1)));
 const gap=s=>s.graph.top-s.prev.bottom;
 assert.ok(Math.abs(gap(defectSamples[0])-gap(samples[0])-1)<.02,'actual one-pixel rectangle change remains visible');
 assert.ok(defect.zebrik>baseline.zebrik,'real 1px defect must still add an off-ladder bucket');
 assert.ok(defect.zebrikKde.some(x=>x.startsWith('25.0 ')),'25px margin must be detected');
 }
 assert.deepEqual(errors,[]);await context.close();console.log('PASS: 4 JS-reveal cases and 4 real 1px negative controls');
 }finally{await browser.close();assert.equal(hash(),before,'built artifact changed');}
})().catch(e=>{console.error(e);process.exitCode=1});
