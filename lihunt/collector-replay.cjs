/* Replays the actual Places -> ARES -> VR -> Serper collector functions.
 * Invented records only, no API requests. Keep sequential: fetch/env are restored
 * in finally. Exported for the parent discovery/audit/draft/import integration test. */
'use strict';
const assert=require('node:assert/strict');
const {sber}=require('./sber');
const {over}=require('./overit');
async function collectFixture(options={}) {
  const savedFetch=global.fetch;
  const savedPlaces=process.env.PLACES_KEY,savedSerper=process.env.SERPER_KEY;
  const calls=[];
  const company={ico:'99999999',obchodniJmeno:'Vzorkova Servis s.r.o.',pravniForma:'112',czNace2008:['47110'],datumVzniku:'2010-01-01',sidlo:{nazevKraje:'Jihomoravsky kraj',nazevObce:'Brno'}};
  const person={fyzickaOsoba:{jmeno:'Vzorkova',prijmeni:'Osoba'},clenstvi:{funkce:{nazev:'jednatel'}}};
  global.fetch=async function(url,request={}) {
    calls.push({url:String(url),method:request.method||'GET'});
    let body;
    if(String(url)==='https://places.googleapis.com/v1/places:searchText')body={places:[{id:'fixture-place',displayName:{text:company.obchodniJmeno},formattedAddress:'Brno, Cesko',websiteUri:'https://example.com'}]};
    else if(String(url).endsWith('/ekonomicke-subjekty/vyhledat'))body={ekonomickeSubjekty:[company]};
    else if(String(url).endsWith('/ekonomicke-subjekty/99999999'))body=company;
    else if(String(url).endsWith('/ekonomicke-subjekty-res/99999999'))body={zaznamy:[{primarniZaznam:true,statistickeUdaje:{kategoriePoctuPracovniku:'130'}}]};
    else if(String(url).endsWith('/ekonomicke-subjekty-vr/99999999'))body={icoId:'99999999',zaznamy:[{primarniZaznam:true,statutarniOrgany:[{nazevOrganu:'Jednatele',clenoveOrganu:[person]}]}]};
    else if(String(url)==='https://google.serper.dev/search')body={organic:[
      {title:'Vzorkova Osoba | Other Business',link:'https://www.linkedin.com/in/other-fixture',snippet:'Other Business'},
      {title:'Vzorkova Osoba',link:'https://cz.linkedin.com/in/Chosen-Fixture/?trk=search',snippet:'Jednatel ve Vzorkova Servis s.r.o.'}
    ]};
    else throw new Error('Unexpected fixture request: '+url);
    return {status:200,json:async()=>structuredClone(body)};
  };
  process.env.PLACES_KEY='fixture-only';process.env.SERPER_KEY='fixture-only';
  try {
    const result=await sber({memory:true,onUsage:options.onUsage,cile:{inzeraty:false,tydenniLimit:5,serperNaBeh:2,placesNaBeh:1,cile:[{
      id:'fixture-target',label:'Fixture services',segment:'admin',zeme:'CZ',aktivni:true,pozitivni:[],negativni:[],kraje:[],nace:['47'],places:{dotazy:['fixture services']}
    }]}});
    assert.equal(over(result.davka),null);
    assert.equal(result.davka.length,1);
    assert.equal(result.davka[0].lide.length,1);
    assert.equal(result.davka[0].lide[0].linkedinUrl,'https://www.linkedin.com/in/chosen-fixture');
    assert.equal(result.davka[0].lide[0].profileEvidence.needsReview,true);
    assert.equal(result.davka[0].lide[0].profileEvidence.confidence,'name_and_company');
    assert.ok(result.davka[0].sources.some(s=>s.kind==='places'&&s.pageFetched===false));
    assert.ok(result.davka[0].lide[0].sources.some(s=>s.kind==='registry'&&s.pageFetched===true));
    assert.ok(result.davka[0].lide[0].sources.some(s=>s.kind==='search_result'&&s.pageFetched===false));
    assert.ok(result.davka[0].selectionReasons.length);
    assert.equal(calls.length,6);
    return {...result,calls};
  } finally {
    global.fetch=savedFetch;
    if(savedPlaces===undefined)delete process.env.PLACES_KEY;else process.env.PLACES_KEY=savedPlaces;
    if(savedSerper===undefined)delete process.env.SERPER_KEY;else process.env.SERPER_KEY=savedSerper;
  }
}
module.exports={collectFixture};
if(require.main===module)collectFixture().then(()=>console.log('Collector replay: 6 actual API code paths, company -> person -> profile candidate -> evidence, no network.')).catch(e=>{console.error(e);process.exitCode=1;});
