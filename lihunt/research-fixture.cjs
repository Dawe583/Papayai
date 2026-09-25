// Provider replay used only by isolated tests; never imported by production.
'use strict';
const assert=require('node:assert/strict');
const {researchPerson}=require('./profile-research');
async function researchFixture(company,person,options={}) {
 const role=person.jmeno+' aktuálně pracuje ve společnosti '+company.name+' a koordinuje objednávky';
 const activity='Předávám objednávky mezi obchodem a skladem a připravuji pravidelné přehledy o jejich stavu';
 const text='Experience Current About. '+role+'. '+activity+'. '+'Profesní informace o současné pracovní činnosti. '.repeat(8);
 let requests=0;
 const result=await researchPerson(company,person,{...options,env:{SERPER_KEY:'fixture-only',PAPAYAI_NVIDIA_KEY:'fixture-only'},fetch:async(url,request)=>{
  requests++;
  if(url==='https://scrape.serper.dev')return new Response(JSON.stringify({text,url:person.linkedinUrl,credits:10}));
  assert.equal(url,'https://integrate.api.nvidia.com/v1/chat/completions');
  const input=JSON.parse(request.body);assert.equal(input.model,'z-ai/glm-5.3-flash');assert.equal(input.store,undefined);
  assert.ok(input.messages[1].content.includes(activity),'model receives actual fetched profile text');
  const decision={
   identity:{matches:true,full_name:person.jmeno,current_company:company.name,current_role_quote:role},
   facts:[{id:'p1',text:role,quote:role,source_url:person.linkedinUrl},{id:'p2',text:activity,quote:activity,source_url:person.linkedinUrl}],
   personalization:{status:'ready',service_id:'automatizace',reason:'Profil popisuje předávání objednávek mezi obchodem a skladem.',evidence_ids:['p1','p2'],
    context:{firmaPopis:'koordinujete předávání objednávek mezi obchodem a skladem',painVeta:'Pokud údaje přepisujete, může pomoci jejich automatické předání',prikladyAgend:'předání objednávky do skladu a přehled jejího stavu'}}
  };
  return new Response('data: '+JSON.stringify({choices:[{delta:{content:JSON.stringify(decision)},finish_reason:'stop'}]})+'\n\ndata: [DONE]\n\n');
 }});
 assert.equal(requests,person.linkedinUrl?2:0,'only scraper and model, never LinkedIn people search');
 return result;
}
module.exports={researchFixture};
