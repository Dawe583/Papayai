/* Built or private-output browser test, with no external requests. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = path.resolve(__dirname, '..');
const output = process.env.PAPAYAI_OUT || root;
const html = fs.readFileSync(path.join(output, 'index.html'), 'utf8');
const model = require('./seo-public');
const report = model.project(JSON.parse(fs.readFileSync(path.join(root, 'seo.json'), 'utf8')));
const deviceKey = fs.readFileSync(path.join(__dirname,'data.js'),'utf8').match(/var KLIC = '([^']+)'/)[1] + '-zarizeni';
for (const width of [320,390,768,1440]) for (const skin of ['den','noc']) for (const mode of ['anonymous','signed']) {
  const signed = mode === 'signed';
  test(`public report ${width} ${skin} ${mode}`, async () => {
    const browser = await chromium.launch({headless:true});
    const context = await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});
    const page = await context.newPage(); const requests = [], errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*', async route => {
      const url = new URL(route.request().url()); requests.push(url.href);
      if (url.origin !== 'https://app.test') return route.abort();
      if (url.pathname === '/index.html') return route.fulfill({contentType:'text/html',body:html});
      if (url.pathname === '/seo-public.json') return route.fulfill({contentType:'application/json',body:JSON.stringify(report)});
      if (url.pathname.startsWith('/fonts/')) {
        const file = path.join(root,url.pathname); if(fs.existsSync(file)) return route.fulfill({body:fs.readFileSync(file)});
      }
      return route.abort();
    });
    await page.addInitScript(({signed,skin,deviceKey}) => {
      localStorage.setItem(deviceKey,JSON.stringify({skin,plochy:true,uvidel:true}));
      if(signed) localStorage.setItem('etalon-ucet',JSON.stringify({verze:1,relace:{token:'synthetic-access',obnova:'synthetic-refresh',
        uid:'00000000-0000-4000-8000-000000000001',mail:'synthetic@example.invalid',platnost:Date.now()+3600000,kdy:'2026-09-23'}}));
      const original = window.fetch; window.__privateRequests = [];
      window.fetch = function(url, options) {
        if(String(url).includes('.supabase.co/')) {
          window.__privateRequests.push(String(url));
          if(String(url).includes('/auth/v1/settings')) return Promise.resolve(new Response('{}',{status:200}));
          return new Promise(()=>{});
        }
        return original.call(this,url,options);
      };
    },{signed,skin,deviceKey});
    try {
      await page.goto('https://app.test/index.html',{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.Etalon?.app);
      const reportCard = page.locator('[data-ui="vision-app-shell"] [data-public-seo-react]');
      await reportCard.waitFor({ state: 'visible' });
      await reportCard.scrollIntoViewIfNeeded();
      const state = await page.evaluate(() => {
        const host=document.querySelector('[data-ui="vision-app-shell"] [data-public-seo-react]');
        if(!host)return {missing:true,route:Etalon.app.aktualni};
        const r=host.getBoundingClientRect(),g=host.querySelector('.public-seo-score-ring .MuiCircularProgress-root').getBoundingClientRect();
        const top=document.elementFromPoint(r.x+r.width/2,Math.min(r.bottom-8,r.y+32));
        const overflow=[...document.querySelectorAll('#papayai-vision-shell-root, #papayai-vision-shell-root *')]
          .filter(el=>getComputedStyle(el).display!=='none')
          .map(el=>({el,r:el.getBoundingClientRect()}))
          .filter(({r})=>r.width>0&&r.right>innerWidth+1&&r.left<innerWidth)
          .slice(0,8)
          .map(({el,r})=>({tag:el.tagName,cls:String(el.className||''),text:el.textContent.trim().slice(0,24),right:r.right,width:r.width}));
        return {missing:false,route:Etalon.app.aktualni,width:document.documentElement.scrollWidth,viewport:innerWidth,
          y:r.y,bottom:r.bottom,gauge:g.width,covered:!host.contains(top),coveredBy:top ? {tag:top.tagName,id:top.id,classes:top.className} : null,score:host.querySelector('[data-public-score]').textContent,
          overflow,
          privateSyncUnresolved:Etalon.sklad.vazany() && !Etalon.sklad.stav().kdy,
          privateRequests:window.__privateRequests.filter(x=>x.includes('/rest/v1/'))};
      });
      assert.equal(state.missing,false,JSON.stringify(state));
      assert.equal(state.covered,false,'auth/private loading must not cover the public report: '+JSON.stringify(state));
      assert.ok(state.y < 844 && state.bottom > 0,JSON.stringify(state));
      assert.ok(state.gauge >= 170 && state.gauge <= 200,JSON.stringify(state));
      assert.ok(state.width<=state.viewport,JSON.stringify(state));
      assert.ok(state.score.includes(String(report.score)));
      if(!signed) assert.deepEqual(state.privateRequests,[]);
      else assert.equal(state.privateSyncUnresolved,true,'exercise a bound account with no private snapshot');
      if(process.env.PUBLIC_SEO_SCREENSHOTS) {
        fs.mkdirSync(process.env.PUBLIC_SEO_SCREENSHOTS,{recursive:true});
        await page.screenshot({path:path.join(process.env.PUBLIC_SEO_SCREENSHOTS,`${width}-${skin}-${mode}.png`)});
      }
      const summary=reportCard.locator('summary');
      await summary.click();
      const refresh=reportCard.locator('[data-public-refresh]');
      assert.ok((await refresh.boundingBox()).height>=44);
      await refresh.click();
      await page.waitForFunction(()=>Etalon.seoPublicFeed.get().status==='ready');
      assert.equal(await page.evaluate(()=>document.activeElement.matches('[data-public-refresh]')),true,'refresh retains keyboard focus');
      assert.ok(requests.some(url=>url.endsWith('/seo-public.json')));
      assert.equal(requests.some(url=>url.endsWith('/seo.json')),false);
      assert.deepEqual(errors,[]);
    } finally {await context.close();await browser.close();}
  });
}
