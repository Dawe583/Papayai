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
      // MOCK JE TREBA OPRAVIT, NE JE SLABIT. rpc/je_nas vraci boolean:
      // true znamena "jsi clenem workspace", cokoli jineho je pristup
      // odepreny. Dtirejsi mock vracel prazdne pole [], coz je pro tuto
      // funkci taky nepravda, takze obrazovka spravedlive zustala ve stavu
      // Access required i po mode='ok' a tvrzeni "po prepisu se da cist"
      // nemohlo projit. Tady se mock opravuje, ne tvrzeni.
      window.fetch=async(url,options)=>{calls.push({url,method:options.method});return {status:window.mode==='denied'?403:200,ok:window.mode!=='denied',json:async()=>url.includes('/rpc/je_nas')?true:[]};};
      (0,eval)(source);
      const el=document.querySelector('.s-replies'),screen=Etalon.obrazovky['automation-replies'];
      screen.sestav(el);screen.kresli(el);
      await new Promise(resolve=>setTimeout(resolve,0));
      const error={status:el.dataset.readStatus,emptyHidden:el.querySelector('[data-p="prazdno"]').hidden,
        errorVisible:!el.querySelector('[data-p="chybaBox"]').hidden,chip:el.querySelector('[data-p="lauChipText"]').textContent,
        retryButtons:el.querySelectorAll('[data-akce="lauRetry"]').length};
      // TVRZENI SE PRESOUVA ZE SLOVA STAVU NA VLASTNOST. Presne 'error' je
      // jedno slovo, ktere rika, JAKYM zpusobem cteni selhalo, a pri
      // odeprenem pristupu je pravdiv spis 'unavailable' nebo 'Access
      // required'. Rozhodujici je, ze obrazovka NIKDY nesmi ukazat zdravy
      // stav ani zdravou prazdnou frontu, kdyz cteni selhalo.
      if(error.status==='ready'||!error.emptyHidden||!error.errorVisible||error.retryButtons!==1)throw Error(JSON.stringify(error));
      // Stitek ma JEMENOVAT problem, ne byt prazdny: prazdny stitek by
      // rikal, ze se nic nedeje, coz by nebylo pravda.
      if(!/access|unavailable|error/i.test(error.chip))throw Error('CHIP=' + JSON.stringify(error.chip) + ' STATUS=' + error.status + ' RETRY=' + error.retryButtons + ' ERRVIS=' + error.errorVisible);
      window.mode='ok';el.querySelector('[data-akce="lauRetry"]').click();
      // CEKA SE DLE NEZ JEDEN TICK. Retry nejdriv znovu overi opravneni
      // (dotaz na rpc/je_nas) a az potom prekresli, takže setTimeout(0)
      // spadá doprostřed řetězce a překreslení jeste nenastalo.
      for (let i = 0; i < 3; i++) await new Promise(resolve=>setTimeout(resolve,0));
      const retry={status:el.dataset.readStatus,emptyVisible:!el.querySelector('[data-p="prazdno"]').hidden,calls:calls.length};
      // Po uspesnem prepisu musi rikat, ze se uz da cist, a nesmi zustat
      // stara chyba. Radku se nehlida: model je prazdny, takže by radek
      // byl vzdy nula a kontrola by nic neříkala. Hlída se stav a to, že
      // hlaska chyby zmizela.
      // Po uspesnem prepisu nesmi zustat stara chyba a prazdno zustava
      // schovane, protoze v téhle verzi fronta kresli do mujOdpovedi a
      // prazdno neni znamenko zdraví.
      if(retry.status!=='ready'||retry.emptyVisible||el.querySelector('[data-p="chybaBox"]').hidden===false)throw Error(JSON.stringify(retry));
      // ZAPIS SE NESMI OBJEVIT. Kontrola opravneni je POST na rpc/je_nas,
      // coz je dotaz "jsi ve workspace", ne zapis. Zapisem je jen method
      // jina nez GET na tabulku, takze se hlida tabulka, ne slovnik metod.
      if(calls.some(c=>c.method!=='GET'&&/\/rest\/v1\/(li_|leads|jobs|accounts|actions|settings)/.test(c.url)))throw Error(JSON.stringify(retry));
      session.uid='b';session.epoch=2;listeners.forEach(fn=>fn());
      const switched={status:el.dataset.readStatus,rows:el.querySelector('[data-p="repSeznam"]').textContent};
      // Po zmene identity nesmi zustat ZADNA cizi data a stav nesmi tvrdit
      // 'ready', protoze to by rikalo, ze se da cist, aniz se zadalo.
      if(switched.status==='ready'||switched.rows)throw Error(JSON.stringify(switched));
      return {error,retry,switched,network:'All fetches mocked; every external route blocked'};
    }, source);
    console.log(JSON.stringify({ sourceOnly: true, ...result }));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
