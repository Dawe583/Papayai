'use strict';
// Structural labels only; requests are replayed locally and never reach an API.
const assert = require('node:assert/strict');
const {sber} = require('./sber');
async function run() {
  const oldFetch=global.fetch,oldTimer=global.setTimeout;
  const oldPlaces=process.env.PLACES_KEY,oldSerper=process.env.SERPER_KEY;
  process.env.PLACES_KEY='test'; process.env.SERPER_KEY='test';
  global.setTimeout=(fn,ms,...args)=>oldTimer(fn,ms<5000?0:ms,...args);
  const target=(id,segment='admin')=>({id,segment,zeme:'CZ',service_id:'service-'+id,places:{dotazy:[id]},pozitivni:[]});
  const calls=[];
  let responses=[],placesStatus=200,serperStatus=200,withPerson=false;
  global.fetch=async(url,req={})=>{
    calls.push({url:String(url),body:req.body?JSON.parse(req.body):null});
    if(String(url).includes('places.googleapis'))return {status:placesStatus,json:async()=>({places:(responses.shift()||[]).map(name=>({displayName:{text:name}}))})};
    if(String(url).includes('google.serper'))return {status:serperStatus,json:async()=>({organic:[]})};
    if(String(url).endsWith('/vyhledat'))return {status:200,json:async()=>withPerson?({ekonomickeSubjekty:[{obchodniJmeno:'Company A',ico:'registry-id'}]}):({ekonomickeSubjekty:[]})};
    if(String(url).includes('ekonomicke-subjekty-vr'))return {status:200,json:async()=>({zaznamy:[{statutarniOrgany:[{clenoveOrganu:[{fyzickaOsoba:{jmeno:'Given',prijmeni:'Surname'},clenstvi:{funkce:{nazev:'role'}}}]}]}]})};
    if(String(url).includes('ekonomicke-subjekty-res'))return {status:200,json:async()=>({zaznamy:[]})};
    return {status:200,json:async()=>({obchodniJmeno:'Company A',ico:'registry-id'})};
  };
  async function collect(targets,limit,excludeCompanies=[]) {
    calls.length=0;
    return sber({memory:true,excludeCompanies,cile:{inzeraty:false,tydenniLimit:limit,placesNaBeh:10,serperNaBeh:10,cile:targets}});
  }
  try {
    responses=[['Company Known s.r.o.','Company A']];
    let result=await collect([target('a')],1,[{name_norm:'company known',country:'CZ'}]);
    assert.deepEqual(result.davka.map(x=>x.name),['Company A']);
    assert.equal(result.davka[0].service_id,'service-a');
    assert.deepEqual(calls.filter(x=>x.url.endsWith('/vyhledat')).map(x=>x.body.obchodniJmeno),['Company A'],'known company must not spend ARES or Serper calls');
    responses=[['Company A'],['Company A','Company B','Company C'],['Company D']];
    result=await collect([target('a'),target('b','sales'),target('c')],2);
    assert.deepEqual(result.davka.map(x=>x.name),['Company A','Company B']);
    assert.equal(result.spotreba.places,2,'global company cap stops later paid target');
    assert.equal(calls.filter(x=>x.url.endsWith('/vyhledat')).length,2,'cross-segment company is enriched once');
    responses=[['Company Known']];
    result=await collect([target('a')],2,[{name_norm:'company known',country:'CZ'}]);
    assert.equal(result.davka.length,0,'known-only successful search is a healthy empty run');
    assert.equal(calls.length,1);
    placesStatus=403;
    await assert.rejects(collect([target('a')],2),/Places HTTP 403/);
    placesStatus=200;withPerson=true;serperStatus=401;responses=[['Company A']];
    await assert.rejects(collect([target('a')],2),/Serper HTTP 401/);
    console.log('Recurring collector: known-first, global cap, cross-segment dedupe, service attribution, empty success and API failures passed.');
  } finally {
    global.fetch=oldFetch;global.setTimeout=oldTimer;
    if(oldPlaces===undefined)delete process.env.PLACES_KEY;else process.env.PLACES_KEY=oldPlaces;
    if(oldSerper===undefined)delete process.env.SERPER_KEY;else process.env.SERPER_KEY=oldSerper;
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
