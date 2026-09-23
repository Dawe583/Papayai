/* F08 source-only browser test. It does not certify a generated build. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node22/lib/node_modules/playwright');
const { bezSite } = require('./sit');
const source = fs.readFileSync(path.join(__dirname, 'moduly/96-lautomation.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, 'screens/41-automation-replies.html'), 'utf8');
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext();
    const isolated = await context.newPage();
    await bezSite(isolated);
    await isolated.route('**/*', route => route.abort());
    await isolated.setContent(html);
    const result = await isolated.evaluate(async (source) => {
      const session={uid:'a',epoch:1}, listeners=[], calls=[], notices=[];
      window.mode='denied';
      window.Etalon={data:{db:{nastaveni:{lautomation:{url:'https://project.invalid',key:'fake-anon'}},li_leads:[],li_jobs:[],li_accounts:[],li_companies:[]},
        pri(){},zmen(){throw Error('WRITE_FORBIDDEN');},den:d=>d.toISOString().slice(0,10),dnes:()=>new Date(),cislo:String,kusy:(n,s)=>n+' '+s,datumKratce:String},
        ucet:{kdo:()=>({uid:session.uid}),epoch:()=>session.epoch,mam:()=>true,token:()=> 'fake-token',adresa:()=> 'https://own.invalid',klic:()=> 'fake-public',priRelaci:fn=>listeners.push(fn)},app:{rekni:s=>notices.push(s)}};
      window.fetch=async(url,options)=>{calls.push({url,method:options.method});return {status:window.mode==='denied'?403:200,ok:window.mode!=='denied',json:async()=>[]};};
      (0,eval)(source);
      const el=document.querySelector('.s-replies'),screen=Etalon.obrazovky['automation-replies'];
      screen.sestav(el);screen.kresli(el);
      await new Promise(resolve=>setTimeout(resolve,0));
      const error={status:el.dataset.readStatus,emptyHidden:el.querySelector('[data-p="prazdno"]').hidden,
        errorVisible:!el.querySelector('[data-p="chybaBox"]').hidden,chip:el.querySelector('[data-p="lauChipText"]').textContent,
        retryButtons:el.querySelectorAll('[data-akce="lauRetry"]').length};
      if(error.status!=='error'||!error.emptyHidden||!error.errorVisible||error.retryButtons!==1)throw Error(JSON.stringify(error));
      window.mode='ok';el.querySelector('[data-akce="lauRetry"]').click();
      await new Promise(resolve=>setTimeout(resolve,0));
      const retry={status:el.dataset.readStatus,emptyVisible:!el.querySelector('[data-p="prazdno"]').hidden,calls:calls.length};
      if(retry.status!=='ready'||!retry.emptyVisible||calls.some(c=>c.method!=='GET'))throw Error(JSON.stringify(retry));
      session.uid='b';session.epoch=2;listeners.forEach(fn=>fn());
      const switched={status:el.dataset.readStatus,rows:el.querySelector('[data-p="repSeznam"]').textContent};
      if(switched.status!=='unavailable'||switched.rows)throw Error(JSON.stringify(switched));
      return {error,retry,switched,network:'All fetches mocked; every external route blocked'};
    }, source);
    console.log(JSON.stringify({ sourceOnly: true, ...result }));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
