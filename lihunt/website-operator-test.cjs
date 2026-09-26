'use strict';
const assert=require('node:assert/strict');
const {validIco,identifiers,websiteOperator}=require('./website-operator');
const {aresObohaceni}=require('./sber');
(async()=>{
  assert.ok(validIco('00000019'));assert.ok(validIco('00000027'));
  assert.equal(validIco('12345678'),false);
  assert.equal(validIco('000000190'),false,'nine digits are not an IČO even when the first eight carry a valid check digit');
  assert.equal(identifiers('IČO: 000000190').length,0,'a longer digit run is never truncated into a valid IČO');
  assert.equal(identifiers('Order 00000019').length,0);
  assert.equal(identifiers('<script>IČO: 00000019</script>').length,0);
  assert.equal(identifiers('IČO: 00000019').length,1);
  assert.equal(identifiers('IČ: 00 00 00 19').length,1);
  assert.equal(identifiers('IČ.: 00000019').length,1);
  let calls=[];
  const fixture=pages=>async url=>{calls.push(url);return {status:200,telo:pages[url]?'<html>'+pages[url]+'</html>':'',finalUrl:url};};
  const base='https://example.com/';
  let result=await websiteOperator(base,fixture({[base]:'IČO: 00000019'}));
  assert.equal(result.ico,'00000019');assert.equal(result.source.pageFetched,true);
  assert.equal(await websiteOperator(base,fixture({[base]:'IČO: 00000019 IČO: 00000027'})),null);
  calls=[];
  result=await websiteOperator(base,fixture({[base]:'<a href="/kontakt">Kontakt</a><a href="https://other.example/terms">Terms</a>',[base+'kontakt']:'IČO: 00000019'}));
  assert.equal(result.ico,'00000019');assert.deepEqual(calls,[base,base+'kontakt']);
  calls=[];
  result=await websiteOperator(base,fixture({[base]:'<a href="/kontakt">Kontakt</a><a href="/terms">Terms</a><a href="/contact3">Contact</a>',[base+'kontakt']:'IČO: 00000019',[base+'terms']:'IČO: 00000027'}));
  assert.equal(result,null,'conflicting contact/legal identities are ambiguous');assert.equal(calls.length,3,'homepage plus at most two legal pages');
  result=await websiteOperator(base,async()=>({status:200,telo:'IČO: 00000019',finalUrl:'https://other.example/'}));
  assert.equal(result,null,'cross-domain redirect cannot prove operator identity');
  const fetchSaved=global.fetch,timerSaved=global.setTimeout;
  global.setTimeout=(fn,ms,...args)=>timerSaved(fn,ms<5000?0:ms,...args);
  global.fetch=async url=>({status:200,json:async()=>url.endsWith('/vyhledat')?{ekonomickeSubjekty:[]}:url.includes('/ekonomicke-subjekty/')?{ico:'00000019',obchodniJmeno:'Legal company'}:{zaznamy:[]}});
  try {
    result=await aresObohaceni('Brand',base,fixture({[base]:'IČO: 00000019'}));
    assert.equal(result.ico,'00000019');assert.equal(result.nazev,'Legal company');
    assert.ok(result.sources.some(x=>x.kind==='company_website'&&x.quote.includes('00000019')));
  }finally{global.fetch=fetchSaved;global.setTimeout=timerSaved;}
  console.log('Website operator: labels/checksum, ambiguity, bounded legal links, redirect rejection, ARES fallback provenance passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
