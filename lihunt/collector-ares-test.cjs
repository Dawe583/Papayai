'use strict';
const assert=require('node:assert/strict');
const {aresNameVariants,aresObohaceni,nejlepsiShoda}=require('./sber');
(async()=>{
  assert.deepEqual(aresNameVariants('Company s.r.o. - Promotional suffix'),['Company s.r.o. - Promotional suffix','Company s.r.o.']);
  assert.deepEqual(aresNameVariants('Company, spol. s r.o. - Promotional suffix'),['Company, spol. s r.o. - Promotional suffix','Company, spol. s r.o.']);
  assert.deepEqual(aresNameVariants('Company a.s. Promotion'),['Company a.s. Promotion','Company a.s.']);
  assert.deepEqual(aresNameVariants('Company - Store'),['Company - Store','Company']);
  assert.deepEqual(aresNameVariants('Brand-Cash&Carry'),['Brand-Cash&Carry'],'unspaced brand punctuation is not a separator');
  assert.equal(nejlepsiShoda('Company',[{obchodniJmeno:'Company s.r.o.'},{obchodniJmeno:'Company a.s.'}]),null,'ambiguous legal entities stay unresolved');
  assert.equal(nejlepsiShoda('Company Name s.r.o.',[{obchodniJmeno:'Company-Name s.r.o.',ico:'one'}]).ico,'one','hyphen vs space in legal name is punctuation only');
  const originalFetch=global.fetch,originalTimer=global.setTimeout;
  global.setTimeout=(fn,ms,...args)=>originalTimer(fn,ms<5000?0:ms,...args);
  const calls=[];let status=200,ambiguous=false,missingDetail=false,brand=false,detailStatus=200;
  global.fetch=async(url,req)=>{
    calls.push({url,body:req.body&&JSON.parse(req.body)});
    if(url.endsWith('/vyhledat'))return {status,json:async()=>({ekonomickeSubjekty:brand?[]:JSON.parse(req.body).obchodniJmeno==='Company s.r.o.'?ambiguous?[{obchodniJmeno:'Company s.r.o.',ico:'one'},{obchodniJmeno:'Company a.s.',ico:'two'}]:[{obchodniJmeno:'Company s.r.o.',ico:'one'}]:[]})};
    return {status:missingDetail?404:detailStatus,json:async()=>({obchodniJmeno:'Company s.r.o.',ico:'one',zaznamy:[]})};
  };
  try {
    let found=await aresObohaceni('Company s.r.o. - Promotional suffix');
    assert.equal(found.ico,'one');
    assert.deepEqual(calls.filter(x=>x.body).map(x=>x.body.obchodniJmeno),['Company s.r.o. - Promotional suffix','Company s.r.o.']);
    ambiguous=true;
    assert.equal(await aresObohaceni('Company s.r.o. - Promotional suffix'),null);
    ambiguous=false;missingDetail=true;
    found=await aresObohaceni('Company s.r.o.');
    assert.equal(found.ico,'one');assert.equal(found.cinitele.length,0,'missing optional record is not an outage');
    missingDetail=false;detailStatus=503;
    await assert.rejects(aresObohaceni('Company s.r.o.'),/ARES HTTP 503/,'registry detail outage must not look like no contacts');
    detailStatus=200;
    status=503;
    await assert.rejects(aresObohaceni('Company'),/ARES HTTP 503/);
    status=404;
    await assert.rejects(aresObohaceni('Company'),/ARES HTTP 404/,'missing search endpoint is an outage');
    status=200;brand=true;
    assert.equal(await aresObohaceni('Brand-Cash&Carry'),null);
    console.log('ARES variants: bounded legal/promo suffix, strict ambiguity, missing record vs endpoint failure passed.');
  } finally {global.fetch=originalFetch;global.setTimeout=originalTimer;}
})().catch(e=>{console.error(e);process.exitCode=1;});
