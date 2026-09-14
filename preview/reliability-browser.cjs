'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const {bezSite} = require('./sit');
const output = path.resolve(process.env.ETALON_OUT || 'test-results/reliability');
fs.mkdirSync(output,{recursive:true});
(async()=>{
  const browser=await chromium.launch();
  try {
    for (const width of [402,1440]) {
      const context=await browser.newContext({viewport:{width,height:874},serviceWorkers:'block'});
      const page=await context.newPage(), errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await bezSite(page);
      let fail=false;
      await page.route('**/*',async route=>{
        const url=new URL(route.request().url());
        if(url.origin==='http://papayai.test' && url.pathname==='/') return route.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')});
        if(url.pathname.endsWith('/rpc/save_job')) return route.fulfill({contentType:'application/json',body:JSON.stringify({status:'conflict',row:{id:'review-job',nazev:'Server version',revize:2,smazano:false}})});
        if(/\/(rest|auth)\/v1\//.test(url.pathname)) return route.fulfill({status:fail?503:200,contentType:'application/json',body:'[]',headers:{'content-range':'*/0'}});
        return route.abort();
      });
      try {
        await page.goto('http://papayai.test/#prehled');
        await page.waitForFunction(()=>window.Etalon?.app && window.Etalon?.data.usazeno());
        await page.evaluate(()=>Etalon.app.jdi('prehled'));
        const screen=page.locator('.view[data-view="prehled"] .s-prehled');
        await screen.locator('[data-pr-signin]').waitFor({state:'visible'});
        assert.equal(await screen.locator('.pr-hero').isVisible(),false);
        if (width >= 900) assert.equal(await page.locator('.bok-ucet').first().textContent().then(x=>x.includes('David')),false);
        await page.screenshot({path:path.join(output,`signed-out-${width}.png`),fullPage:true});
        await screen.locator('[data-pr-signin]').click();
        await page.waitForFunction(()=>Etalon.app.aktualni==='prihlaseni');
        await page.evaluate(()=>{
          const u=Etalon.ucet;
          u.mam=()=>true;u.token=()=> 'test-token';u.adresa=()=> 'http://database.invalid';u.klic=()=> 'test-key';u.kdo=()=>({uid:'test-user',mail:'test@example.invalid'});
          Etalon.app.poPrihlaseni();
        });
        await page.waitForFunction(()=>Etalon.app.aktualni==='prehled');
        fail=true; await page.evaluate(()=>Etalon.sklad.stahni(true));
        await screen.locator('[data-pr-retry]').waitFor({state:'visible'});
        fail=false; await screen.locator('[data-pr-retry]').click();
        await screen.locator('.pr-hero').waitFor({state:'visible'});
        assert.match(await screen.locator('[data-p="penize"]').textContent(),/0/);
        assert.equal(await screen.locator('[data-p="volatDruhy"]').textContent(),'Nothing to call today.');
        await page.waitForFunction(()=>document.querySelector('.reliability-status').dataset.saveState==='saved');
        assert.equal(await page.evaluate(()=>new Promise(resolve=>{
          let mutations=0;
          const observer=new MutationObserver(records=>mutations+=records.length);
          observer.observe(document.querySelector('.reliability-status'),{subtree:true,attributes:true,childList:true,characterData:true});
          setTimeout(()=>{observer.disconnect();resolve(mutations);},1200);
        })),0,'An unchanged status must not keep mutating the DOM');
        await page.screenshot({path:path.join(output,`loaded-${width}.png`),fullPage:true});
        fail=true;
        await page.evaluate(()=>Etalon.data.zmen(db=>db.klienti.push({id:'pending',jmeno:'Pending'})));
        await page.evaluate(()=>Etalon.sklad.odesli());
        await page.waitForFunction(()=>document.querySelector('.reliability-status').dataset.saveState==='failed');
        await page.evaluate(()=>{window.signoutResult=null;Etalon.ucet.odhlas().then(ok=>window.signoutResult=ok);});
        await page.getByRole('button',{name:'Keep working',exact:true}).click();
        await page.waitForFunction(()=>window.signoutResult===false);
        assert.equal(await page.evaluate(()=>Etalon.data.fronta().length),1);
        await page.evaluate(()=>{Etalon.ucet.odhlas().then(ok=>window.signoutResult=ok);});
        await page.getByRole('button',{name:'Discard and sign out',exact:true}).click();
        await page.waitForFunction(()=>window.signoutResult===true);
        assert.equal(await page.evaluate(()=>Etalon.data.fronta().length),0);
        assert.equal(await page.evaluate(()=>Etalon.sklad.stav().nacteno),false);
        fail=false;
        await page.evaluate(async()=>{
          await Etalon.sklad.stahni(true);
          Etalon.data.zmen(db=>db.zakazky.push({id:'review-job',nazev:'Local version'}));
          await Etalon.sklad.odesli();
        });
        await page.getByRole('button',{name:'Review Jobs conflicts',exact:true}).click();
        const conflict=page.locator('[data-job-conflict-dialog]');
        assert.match(await conflict.locator('[data-local]').textContent(),/Local version/);
        assert.match(await conflict.locator('[data-server]').textContent(),/Server version/);
        await page.screenshot({path:path.join(output,`conflict-${width}.png`),fullPage:true});
        await conflict.getByRole('button',{name:'Use server version',exact:true}).click();
        assert.equal(await page.evaluate(()=>Etalon.data.db.zakazky.find(r=>r.id==='review-job').nazev),'Server version');
        assert.equal(await page.evaluate(()=>Etalon.data.fronta().length),0);
        // Site import UI must capture the selected site across async file reads.
        fail=false;
        await page.evaluate(()=>{
          Etalon.data.zmen(db=>{db.klienti=[{id:'a',jmeno:'Site A',web:'https://a.example'},{id:'b',jmeno:'Site B',web:'https://b.example'}];});
          Etalon.app.jdi('seo');
        });
        const site=page.locator('.view[data-view="seo"] [data-seo-site]');
        await site.waitFor({state:'visible'});
        const values=await site.locator('option').evaluateAll(xs=>xs.map(x=>x.value));
        await site.selectOption(values[1]);
        await page.locator('.view[data-view="seo"] [data-seo-file]').setInputFiles({name:'Dates.csv',mimeType:'text/csv',buffer:Buffer.from('Date,Clicks,Impressions,CTR,Position\n2026-09-01,10,100,10%,2')});
        await page.waitForFunction(()=>Etalon.seo.data().gscCas.length===1);
        await site.selectOption(values[2]);
        assert.equal(await page.evaluate(()=>Etalon.seo.data().gscCas.length),0);
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
        assert.equal(overflow,false,`Horizontal overflow at ${width}`);
        await page.screenshot({path:path.join(output,`seo-${width}.png`),fullPage:true});
        assert.deepEqual(errors,[]);
      } catch(error) {
        await page.screenshot({path:path.join(output,`failure-${width}.png`),fullPage:true});
        throw error;
      } finally { await context.close(); }
    }
    console.log('Browser: 402/1440 sign-in return, loading retry, empty totals, failed save, sign-out guard, Job review, idle DOM and site imports passed.');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
