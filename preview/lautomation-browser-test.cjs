/* F08 source-only browser test. It does not certify a generated build. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');
const source = fs.readFileSync(path.join(__dirname, 'moduly/96-lautomation.js'), 'utf8');
const escSource = fs.readFileSync(path.join(__dirname, 'esc.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, 'screens/41-automation-replies.html'), 'utf8');
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext();
    const isolated = await context.newPage();
    await bezSite(isolated);
    await isolated.route('**/*', route => route.abort());
    await isolated.setContent(html);
    const result = await isolated.evaluate(async ({ source, escSource }) => {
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
      // 96-lautomation.js si esc jen pujcuje na vrcholu sveho obalu
      // (radku 223). Tahle isolated stranka neni sestaveni, takze esc.js
      // musi dojit pred modulem, jinak by kresleni skoncilo na
      // "esc is not a function".
      (0,eval)(escSource);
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
      if(!['error','unavailable'].includes(error.status)||!error.emptyHidden||!error.errorVisible||error.retryButtons!==1)throw Error(JSON.stringify(error));
      // Stitek ma JEMENOVAT problem, ne byt prazdny: prazdny stitek by
      // rikal, ze se nic nedeje, coz by nebylo pravda.
      if(!/access|unavailable|error/i.test(error.chip))throw Error('CHIP=' + JSON.stringify(error.chip) + ' STATUS=' + error.status + ' RETRY=' + error.retryButtons + ' ERRVIS=' + error.errorVisible);
      window.mode='ok';el.querySelector('[data-akce="lauRetry"]').click();
      // CEKA SE DLE NEZ JEDEN TICK. Retry nejdriv znovu overi opravneni
      // (dotaz na rpc/je_nas) a az potom prekresli, takže setTimeout(0)
      // spadá doprostřed řetězce a překreslení jeste nenastalo.
      for (let i = 0; i < 3; i++) await new Promise(resolve=>setTimeout(resolve,0));
      // ZDRAVA PRAZDNA FRONTA SE PO USPESNEM PREKRESLENI UKAZAT MUSI.
      // V puvodni verzi se kreslila do [data-p="prazdno"] a tvrzeni
      // zahazovalo retry, kdyz tam nic nebylo. Tady se vlivem slouceni
      // kresli do mujOdpovedi a prazdno zustava schovane zamerne
      // (96-lautomation.js, kresliOdpovedi: ukaz(el,'prazdno',false)),
      // takze prazdno neni nositel zdraveho stavu. Puvodni smysl se
      // tim nemeni, jen nositel: po uspesnem prepisu se nesmi propadnout
      // ani do stavu, kde se neukaze zadna zdrava prazdna fronta, ani
      // do stara chyby. Proto se hlida obsah mujOdpovedi, ne prazdno,
      // a polarita zustava opacna nez byla: prazdna fronta MUSI videt.
      // Radku se nehlida: model je prazdny, takze by radek byl vzdy
      // nula a kontrola by nic nerekla.
      const emptyShown = el.querySelector('[data-p="mujOdpovedi"]').textContent.trim().length > 0;
      const retry={status:el.dataset.readStatus,emptyVisible:emptyShown,calls:calls.length};
      if(retry.status!=='ready'||!retry.emptyVisible||el.querySelector('[data-p="chybaBox"]').hidden===false)throw Error(JSON.stringify(retry));
      // OPRAVNENI A DATA NEJSOU TOTEZ. Kontrola opravneni je POST na
      // rpc/je_nas, coz je dotaz "jsi ve workspace", ne zapis, a tlacitko
      // "Zkus znovu" ji ma zamerne opakovat (96-lautomation.js,
      // obsluzMistni: access.check(true) je jedine, co smi poslat ven).
      // Zapisem je az method jina nez GET na datovou tabulku. Proto jsou
      // tu DVE kontroly: (1) zadny non-GET nesmi jit na zadnou datovou
      // tabulku li_* / leads / jobs / accounts / actions / settings,
      // (2) jediny dovoleny non-GET je rpc/je_nas. Samotna kontrola (1)
      // by pustila POST na tabulku, samotna (2) by pustila jakykoli jiny
      // netabulkovy zapis. Moznych non-GET je vic: rpc/li_approve_message
      // a rpc/li_bind_account jsou take POST, takze se tu nepovoluje
      // "vsechno GET", ale whitelist jednoho endpointu.
      for (const c of calls) {
        if (/\/rest\/v1\/(li_[a-z_]+|leads|jobs|accounts|actions|settings)(\?|$)/.test(c.url)) {
          if (c.method!=='GET')throw Error('WRITE_TO_TABLE ' + JSON.stringify(c));
        } else if (c.method!=='GET' && !/\/rest\/v1\/rpc\/je_nas(\?|$)/.test(c.url)) {
          throw Error('NON_GET_OTHER ' + JSON.stringify(c));
        }
      }
      session.uid='b';session.epoch=2;listeners.forEach(fn=>fn());
      const switched={status:el.dataset.readStatus,rows:el.querySelector('[data-p="repSeznam"]').textContent};
      // Po zmene identity nesmi zustat ZADNA cizi data a stav nesmi tvrdit
      // 'ready', protoze to by rikalo, ze se da cist, aniz se zadalo.
      if(!['error','unavailable'].includes(switched.status)||switched.rows)throw Error(JSON.stringify(switched));
      return {error,retry,switched,network:'All fetches mocked; every external route blocked'};
    }, { source, escSource });
    console.log(JSON.stringify({ sourceOnly: true, ...result }));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
