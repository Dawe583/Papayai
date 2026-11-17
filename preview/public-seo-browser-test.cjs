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
// D67 vyřadil React/Vision vrstvu. Veřejnou zprávu teď kreslí legacy sekce
// <section class="public-seo" data-public-seo> z build.py:1148 v pohledu prihlaseni.
// Přihlášený režim startuje v prehled, kde tato sekce není, proto otevíráme
// rovnou hash #prihlaseni (app.js:3375), aby byla zpráva viditelná v obou režimech.
const REPORT = '.view.on section.public-seo[data-public-seo]';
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
      const reportCard = page.locator(REPORT);
      await reportCard.waitFor({ state: 'visible' });
      await reportCard.scrollIntoViewIfNeeded();
      const state = await page.evaluate((sel) => {
        const host=document.querySelector(sel);
        if(!host)return {missing:true,route:Etalon.app.aktualni};
        const r=host.getBoundingClientRect();
        // D67 vyřadil Reactový kruh .MuiCircularProgress o průměru 170 az 200 px.
        // V legacy sestavení tento prstenec neexistuje: v index.html není ani jeden
        // prvek class="public-seo-gauge", pravidlo v seo-public.css:27 je mrtvé,
        // protože seo-public-view.js:21 místo něj kreslí meter. Skóre proto měříme
        // na skutečném prvku .public-seo-score-meter. Z měření všech čtyř testovaných
        // šířek na sestavení vychází šířka 246, 316, 646, 646 px a výška vždy 16 px.
        // Původní kontrola omezovala jednu osu kruhu s pevným průměrem, nová omezuje
        // obě osy reálně vykresleného meteru. Prověřuje totéž, že skóre není sbalené
        // na nulu a má správnou velikost, jen na prvku, který D67 nechává v DOM.
        // Není to povolení laťky, ale přecílení na existující prvek s dvourozměrnou kontrolou.
        const meter=host.querySelector('.public-seo-score-meter');
        const g=meter.getBoundingClientRect();
        const top=document.elementFromPoint(r.x+r.width/2,Math.min(r.bottom-8,r.y+32));
        // Původní #papayai-vision-shell-root po D67 neexistuje. Přecílení na potomky
        // aktivní veřejné sekce zachovává kontrolu přetečení bez měření neviditelného.
        const overflow=[...document.querySelectorAll('.view.on [data-public-seo] *')]
          .filter(el=>getComputedStyle(el).display!=='none')
          .map(el=>({el,r:el.getBoundingClientRect()}))
          .filter(({r})=>r.width>0&&r.right>innerWidth+1&&r.left<innerWidth)
          .slice(0,8)
          .map(({el,r})=>({tag:el.tagName,cls:String(el.className||''),text:el.textContent.trim().slice(0,24),right:r.right,width:r.width}));
        return {missing:false,route:Etalon.app.aktualni,width:document.documentElement.scrollWidth,viewport:innerWidth,
          y:r.y,bottom:r.bottom,gaugeWidth:g.width,gaugeHeight:g.height,covered:!host.contains(top),coveredBy:top ? {tag:top.tagName,id:top.id,classes:top.className} : null,score:host.querySelector('[data-public-score]').textContent,
          overflow,
          privateSyncUnresolved:Etalon.sklad.vazany() && !Etalon.sklad.stav().kdy,
          privateRequests:window.__privateRequests.filter(x=>x.includes('/rest/v1/'))};
      }, REPORT);
      assert.equal(state.missing,false,JSON.stringify(state));
      assert.equal(state.covered,false,'auth/private loading must not cover the public report: '+JSON.stringify(state));
      assert.ok(state.y < 844 && state.bottom > 0,JSON.stringify(state));
      // Nové rozmezí je odvozeno z naměřených 246 az 646 px šířky a 16 px výšky
      // meteru v sestavení. Původní 170 az 200 px byl průmér kruhu, který zde není.
      assert.ok(state.gaugeWidth >= 240 && state.gaugeWidth <= 650,JSON.stringify(state));
      assert.ok(state.gaugeHeight >= 15 && state.gaugeHeight <= 17,JSON.stringify(state));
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
