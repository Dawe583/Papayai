/* Prohlížečová zkouška sestavení nebo soukromého výstupu, bez externích požadavků. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = path.resolve(__dirname, '..');
const output = process.env.PAPAYAI_OUT || root;
const html = fs.readFileSync(path.join(output, 'index.html'), 'utf8');
// Kanonický artefakt, který server skutečně podává na /seo-public.json.
// model.project(seo.json) vracel measured_at null a feed ho v seo-public-feed.js:78
// odmítal jako starší než vestavěné osivo, takže status nikdy nedosáhl ready.
// Čteme tedy totéž, co build.py:1082 používá jako osivo sestavení.
let report;
try { report = JSON.parse(fs.readFileSync(path.join(root,'seo-public.json'),'utf8')); }
catch (_) { report = require('./seo-public').project(JSON.parse(fs.readFileSync(path.join(root,'seo.json'),'utf8'))); }
const deviceKey = fs.readFileSync(path.join(__dirname,'data.js'),'utf8').match(/var KLIC = '([^']+)'/)[1] + '-zarizeni';
// D73: aktivní je React slupka v #papayai-vision-shell-root. Její uzel nese
// data-ui="vision-app-shell" s data-route a uvnitř data-ui="app-content"
// pracovní [data-view]. Legacy .view.on je skrytá (shell.css:24), proto se z ní
// už nesmí nic měřit. Veřejná zpráva je v DOM přítomná jako sekce
// data-public-seo, kterou vkládá build.py:395 z markeru PUBLIC_SEO. Anonymní
// i přihlášený režim startují na #prihlaseni, kde se oba stavy ověřují.
const SHELL = '[data-ui="vision-app-shell"][data-route]';
const CONTENT_VIEW = '[data-ui="app-content"] [data-view]';
const SEO_MARKER = '[data-public-seo]';
const OVERFLOW_NODES = '[data-ui="app-content"] [data-view] *';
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
      await page.goto('https://app.test/index.html#prihlaseni',{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.Etalon?.app);
      await page.waitForSelector(SHELL);
      const state = await page.evaluate(({shellSel,viewSel,markerSel,overflowSel}) => {
        const shell = document.querySelector(shellSel);
        const view = document.querySelector(viewSel);
        const marker = document.querySelector(markerSel);
        const nodes = [...document.querySelectorAll(overflowSel)];
        const viditelne = nodes.filter(el => {
          const s = getComputedStyle(el); const r = el.getBoundingClientRect();
          return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0;
        });
        const pretok = viditelne.filter(el => {
          const r = el.getBoundingClientRect();
          return r.right > innerWidth + 1 && r.left < innerWidth;
        }).slice(0,8).map(el => {
          const r = el.getBoundingClientRect();
          return {tag:el.tagName,cls:String(el.className||''),right:r.right,width:r.width};
        });
        const score = marker && marker.querySelector('[data-public-score]');
        return {missing:!shell||!view,route:shell?shell.dataset.route:null,viewName:view?view.dataset.view:null,
          active:document.documentElement.classList.contains('papayai-vision-active') &&
            document.body.classList.contains('papayai-vision-active'),
          markers:document.querySelectorAll(markerSel).length,
          score:score?score.textContent:null,
          nodes:nodes.length,viditelne:viditelne.length,pretok,
          width:document.documentElement.scrollWidth,viewport:innerWidth,
          privateSyncUnresolved:Etalon.sklad.vazany() && !Etalon.sklad.stav().kdy,
          privateRequests:window.__privateRequests.filter(x=>x.includes('/rest/v1/'))};
      },{shellSel:SHELL,viewSel:CONTENT_VIEW,markerSel:SEO_MARKER,overflowSel:OVERFLOW_NODES});
      assert.equal(state.missing,false,JSON.stringify(state));
      assert.equal(state.route,'prihlaseni',JSON.stringify(state));
      assert.equal(state.viewName,'prihlaseni',JSON.stringify(state));
      assert.equal(state.active,true,'React shell must own the route: '+JSON.stringify(state));
      assert.ok(state.markers>=1,'public SEO marker must be present on the sign-in route: '+JSON.stringify(state));
      assert.ok(state.score&&state.score.includes(String(report.score)),JSON.stringify(state));
      // Původní výběr .view.on [data-public-seo] * četl skrytý legacy DOM a byl
      // prázdný, takže kontrola prošla bez měření. Teď měříme reálné uzly
      // Reactové app-content a vyžadujeme nenulovou množinu, aby nemohlo dojít
      // k tichému prázdnu. Žádný viditelný uzel nesmí přetéct pravý okraj.
      assert.ok(state.viditelne>0,'overflow sweep measured an empty node set: '+JSON.stringify(state));
      assert.deepEqual(state.pretok,[],JSON.stringify(state));
      assert.ok(state.width<=state.viewport,JSON.stringify(state));
      if(!signed) assert.deepEqual(state.privateRequests,[]);
      else assert.equal(state.privateSyncUnresolved,true,'exercise a bound account with no private snapshot');
      if(process.env.PUBLIC_SEO_SCREENSHOTS) {
        fs.mkdirSync(process.env.PUBLIC_SEO_SCREENSHOTS,{recursive:true});
        await page.screenshot({path:path.join(process.env.PUBLIC_SEO_SCREENSHOTS,`${width}-${skin}-${mode}.png`)});
      }
      await page.waitForFunction(()=>Etalon.seoPublicFeed.get().status==='ready');
      assert.ok(requests.some(url=>url.endsWith('/seo-public.json')));
      assert.equal(requests.some(url=>url.endsWith('/seo.json')),false);
      assert.deepEqual(errors,[]);
    } finally {await context.close();await browser.close();}
  });
}
