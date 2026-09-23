'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {zapisNalezy}=require('./udrzba');
const {naplanujPozvanky}=require('./pozvanky');
function casClient(row) {
 return {async oprav(table,filter,changes){
  assert.equal(table,'li_leads');
  const q=new URLSearchParams(filter);
  for(const [key,value] of q) {
   assert.ok(value.startsWith('eq.'));
   if(String(row[key])!==value.slice(3)) return;
  }
  Object.assign(row,changes);
 }};
}
function verifiedLead(id,companyId='company') {
 const url='https://www.linkedin.com/in/'+id;
 return {id,account:'mine',stage:'NEW',linkedin_url:url,profile_needs_review:false,company_id:companyId,opener:'Reviewed draft',data:{generated_opener:'Reviewed draft',profileResearch:{status:'verified',url},personalization:{status:'ready'},draft_error:''}};
}
for(const newer of [{stage:'CLOSED'},{stage:'REPLIED'},{account:'other'},{smazano:true}]) {
 test('late invitation observation preserves concurrent change '+JSON.stringify(newer),async()=>{
  const observed={id:'l1',stage:'INVITED'};
  const current={id:'l1',stage:'INVITED',account:'mine',smazano:false,...newer};
  const expected={...current};
  await zapisNalezy(casClient(current),'mine',[observed],[{leadId:'l1',accepted:true}]);
  assert.deepEqual(current,expected);
 });
}
test('unchanged invitation advances but fabricated acceptance from MSG1 does not',async()=>{
 const row={id:'l1',stage:'INVITED',account:'mine',smazano:false};
 await zapisNalezy(casClient(row),'mine',[{id:'l1',stage:'INVITED'}],[{leadId:'l1',accepted:true}]);
 assert.equal(row.stage,'ACCEPTED');assert.ok(row.accepted_at);
 row.stage='MSG1';
 await zapisNalezy(casClient(row),'mine',[{id:'l1',stage:'MSG1'}],[{leadId:'l1',accepted:true}]);
 assert.equal(row.stage,'MSG1');
});
test('legacy Accepted state returns to invited when LinkedIn does not show a first-degree connection',async()=>{
 const row={id:'l1',stage:'ACCEPTED',account:'mine',smazano:false,accepted_at:'2026-09-20T10:00:00Z',opener_status:'approved'};
 await zapisNalezy(casClient(row),'mine',[{id:'l1',stage:'ACCEPTED'}],[{leadId:'l1',connectionLost:true}]);
 assert.equal(row.stage,'INVITED');assert.equal(row.accepted_at,null);assert.equal(row.opener_status,'draft');
});
test('reply observation cannot overwrite concurrently closed lead',async()=>{
 const row={id:'l1',stage:'CLOSED',account:'mine',smazano:false};
 await zapisNalezy(casClient(row),'mine',[{id:'l1',stage:'MSG1'}],[{leadId:'l1',reply:true}]);
 assert.equal(row.stage,'CLOSED');assert.equal(row.reply_needs_review,undefined);
});
test('invitation scheduling crosses a full irrelevant segment page and excludes foreign accounts server-side',async()=>{
 const inserted=[];let pages=0;
 const first=Array.from({length:100},(_,i)=>({id:'a'+String(i).padStart(3,'0'),account:'mine',linkedin_url:'https://www.linkedin.com/in/a/',company_id:'wrong'}));
 const client={
  async cti(table,filter){
   const q=new URLSearchParams(filter);
   if(table==='li_jobs')return [];
   if(table==='li_accounts')return [{segments:['sales']}];
   if(table==='li_companies')return [{id:'wrong',segment:'admin'},{id:'right',segment:'sales'}];
   assert.equal(table,'li_leads');assert.equal(q.get('or'),'(account.eq.mine,account.is.null)');
   pages++;
   if(!q.has('id')) return first;
   assert.equal(q.get('id'),'gt.a099');
   return [verifiedLead('b001','right')];
  },async vloz(table,rows){assert.equal(table,'li_jobs');inserted.push(...rows);}
 };
 assert.equal(await naplanujPozvanky(client,'mine',10),1);assert.equal(pages,2);assert.equal(inserted[0].lead_id,'b001');
});
test('competing assignment of an unowned lead cannot be overwritten or queued',async()=>{
 let inserts=0;
 const client={async cti(table){if(table==='li_jobs')return [];if(table==='li_accounts')return [{segments:[]}];return [{id:'a',account:null,linkedin_url:'https://www.linkedin.com/in/a/'}];},
  async pozadavek(endpoint,request){assert.ok(endpoint.includes('account=is.null'));assert.ok(endpoint.includes('stage=eq.NEW'));assert.ok(endpoint.includes('smazano=eq.false'));assert.equal(request.headers.Prefer,'return=representation');return [];},
  async vloz(){inserts++;}
 };
 assert.equal(await naplanujPozvanky(client,'mine',5),0);assert.equal(inserts,0);
});
test('verified backend research clears the legacy profile-review flag and queues the invitation',async()=>{
 const url='https://www.linkedin.com/in/verified';let inserted=0,cleared=0;
 const lead={id:'verified',account:'mine',stage:'NEW',linkedin_url:url,profile_needs_review:true,company_id:'company',opener:'Reviewed draft',data:{generated_opener:'Reviewed draft',profileResearch:{status:'verified',url:url},personalization:{status:'ready'},draft_error:''}};
 const client={
  async cti(table){if(table==='li_jobs')return [];if(table==='li_accounts')return [{segments:[]}];if(table==='li_companies')return [{id:'company',segment:'admin'}];return [lead];},
  async pozadavek(endpoint,request){assert.ok(endpoint.includes('profile_needs_review=eq.true'));assert.deepEqual(JSON.parse(request.body),{profile_needs_review:false});cleared++;lead.profile_needs_review=false;return [lead];},
  async vloz(){inserted++;}
 };
 assert.equal(await naplanujPozvanky(client,'mine',1),1);assert.equal(cleared,1);assert.equal(inserted,1);
});
test('blocked research never clears profile review or queues an invitation',async()=>{
 let writes=0;const client={async cti(table){if(table==='li_jobs')return [];if(table==='li_accounts')return [{segments:[]}];if(table==='li_companies')return [];return [{id:'blocked',account:'mine',stage:'NEW',linkedin_url:'https://www.linkedin.com/in/blocked',profile_needs_review:true,data:{profileResearch:{status:'blocked'}}}];},async pozadavek(){writes++;},async vloz(){writes++;}};
 assert.equal(await naplanujPozvanky(client,'mine',1),0);assert.equal(writes,0);
});
test('automatic invitations queue every verified lead, but never unverified records even when review flag is clear',async()=>{
 const inserted=[];
 const leads=[verifiedLead('first'),{...verifiedLead('unverified'),data:{}},verifiedLead('second')];
 const client={
  async cti(table){if(table==='li_jobs')return [];if(table==='li_accounts')return [{segments:[]}];if(table==='li_companies')return [{id:'company',segment:'admin'}];return leads;},
  async vloz(table,rows){assert.equal(table,'li_jobs');inserted.push(...rows);}
 };
 assert.equal(await naplanujPozvanky(client,'mine',3),2);
 assert.deepEqual(inserted.map(job=>job.lead_id),['first','second']);
 assert.ok(inserted.every(job=>job.kind==='invite'&&job.status==='pending'&&job.requested_by===''));
});
test('profile correction during browser navigation preserves the corrected lead',async()=>{
 const row={id:'l1',stage:'INVITED',account:'mine',smazano:false,linkedin_url:'https://www.linkedin.com/in/corrected/'};
 await zapisNalezy(casClient(row),'mine',[{id:'l1',stage:'INVITED',linkedin_url:'https://www.linkedin.com/in/old/'}],[{leadId:'l1',accepted:true}]);
 assert.equal(row.stage,'INVITED');assert.equal(row.accepted_at,undefined);
});
