'use strict';
const assert=require('node:assert/strict');
const s=require('./sber');
const {over}=require('./overit');
const hit=(slug,title,snippet='')=>({link:'https://www.linkedin.com/in/'+slug,title,snippet});
const pick=organic=>s.serperVyber('test query',{organic},'Jan Novák','Acme Systems s.r.o.');
const result=pick([hit('wrong','Jan Novák at Other Company'),hit('right','Jan Novák','Acme Systems')]);
assert.equal(result.profil,'https://www.linkedin.com/in/right','must inspect all candidates, including snippet company evidence');
assert.equal(result.confidence,'name_and_company');
assert.equal(result.needsReview,true,'search agreement is not verified identity');
assert.equal(result.sources[0].pageFetched,false,'a search result is not a fetched LinkedIn page');
assert.equal(result.sources[0].quote,'Acme Systems');
for(const link of ['https://evil.test/linkedin.com/in/person','https://linkedin.com.evil.test/in/person','https://user:secret@linkedin.com/in/person','javascript:linkedin.com/in/person']) {
  assert.equal(pick([{link,title:'Jan Novák Acme Systems'}]),null,'host/credentials rejected');
}
assert.equal(pick([hit('wrong','Jan Novákowski Acme Systems')]),null,'name substrings cannot match');
assert.equal(pick([hit('right','Jan Novak Acme Systems')]).confidence,'name_and_company','diacritics do not break name match');
assert.equal(s.serperVyber('test',{organic:[hit('short','Li Bo Acme Systems')]},'Li Bo','Acme Systems').sediJmeno,true,'short names require real matching tokens');
assert.equal(pick([hit('wrong','Jan Novák Acme Software')]).sediFirma,false,'every meaningful company token must match');
  // Drive se pri viccere nez jedne shode profil zahazoval. Namerno
  // v zari: 377 leadu ve stavu NEW, tri s profilem, protoze Google u
  // beznych ceskych jmen vraci vice lidi. Profil se ted vrati, ale
  // neni to povoleni posilat: nese confidence=ambiguous a needsReview,
  // a poslat ho muze az overeni proti zaznamu o firme v
  // `profile-research.js` a `pozvanky.js:overenyVyzkum`.
  const ambiguous=pick([hit('one','Jan Novák Acme Systems'),hit('two','Jan Novák Acme Systems')]);
  assert.equal(ambiguous.confidence,'ambiguous');
  assert.equal(ambiguous.profil,'https://www.linkedin.com/in/one','an ambiguous search still yields the best candidate for review');
  assert.equal(ambiguous.needsReview,true,'a candidate is never verified identity');
  assert.equal(ambiguous.sediFirma,true,'company match is reported truthfully for every candidate');
  assert.equal(ambiguous.candidates.length,2,'all candidates stay on record for a person to choose');
const registry={zaznamy:[{primarniZaznam:true,statutarniOrgany:[
  {datumVymazu:'2020-01-01',clenoveOrganu:[{fyzickaOsoba:{jmeno:'Old',prijmeni:'Person'}}]},
  {nazevOrganu:'Jednatelé',clenoveOrganu:[
    {fyzickaOsoba:{jmeno:'Jan',prijmeni:'Novák',datumNarozeni:'1990-01-01',bydliste:{ulice:'Private'}},clenstvi:{funkce:{nazev:'jednatel'}}},
    {fyzickaOsoba:{jmeno:'Ended',prijmeni:'Person'},clenstvi:{funkce:{nazev:'jednatel',zanikFunkce:'2020-01-01'}}}
  ]}
]}]};
const people=s.aresCinitele(registry,'12345678');
assert.equal(people.length,1);assert.equal(people[0].prijmeni,'Novák');
assert.ok(!JSON.stringify(people).includes('Private'));assert.ok(!JSON.stringify(people).includes('1990-01-01'));
const batch=s.slozDavku({zeme:'CZ',segment:'admin'},[{firma:'Acme Systems',
  inzerat:{nazev:'Administrator',odkaz:'https://jobs.example/test',mzdaCzk:0,den:null},
  obohaceni:{ico:'12345678',sources:people[0].sources},skore:{body:25,duvody:['pozice odpovídá segmentu']},
  sources:[{url:'https://jobs.example/list',title:'Listing',kind:'job_listing',retrievedVia:'listing_html',pageFetched:true}],
  lide:[{jmeno:'Jan Novák',funkce:'jednatel',profil:result.profil,sources:result.sources,profileEvidence:{confidence:result.confidence,needsReview:true,matchedName:true,matchedCompany:true,candidates:result.candidates}}]
}]);
assert.deepEqual(batch[0].selectionReasons,['pozice odpovídá segmentu']);
assert.ok(batch[0].sources.length);assert.ok(batch[0].lide[0].sources.length);
assert.equal(batch[0].lide[0].profileEvidence.needsReview,true);assert.equal(over(batch),null);
const bad=structuredClone(batch);bad[0].lide[0].sources[0].url='javascript:alert(1)';assert.ok(over(bad));
const extra=structuredClone(batch);extra[0].lide[0].sources[0].token='secret';assert.ok(over(extra));
const unreviewed=structuredClone(batch);unreviewed[0].lide[0].profileEvidence.needsReview=false;assert.ok(over(unreviewed));
const fakeFetched=structuredClone(batch);fakeFetched[0].lide[0].sources[0].pageFetched=true;assert.ok(over(fakeFetched));
const oversized=structuredClone(batch);oversized[0].sources=Array(21).fill(oversized[0].sources[0]);assert.ok(over(oversized));
const recent=s.skore({nazev:'',den:new Date().toISOString().slice(0,10)},null,{});assert.ok(recent.duvody.includes('čerstvý inzerát'),'collector date field must count');
console.log('Collector: identity candidates, registry expiry, provenance, no extra personal data, validation and score passed.');
