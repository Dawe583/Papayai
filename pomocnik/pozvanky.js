'use strict';
const {randomUUID}=require('node:crypto');
function profil(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/^(www\.)?linkedin\.com$/i.test(u.hostname)&&/^\/in\/[^/]+\/?$/.test(u.pathname)?'https://www.linkedin.com'+u.pathname.replace(/\/$/,'').toLowerCase():'';}catch(_){return '';}}
function overenyVyzkum(lead){const data=lead&&lead.data;return !!(profil(lead&&lead.linkedin_url)&&String(lead&&lead.opener||'').trim()&&data&&data.generated_opener===lead.opener&&!data.draft_error&&data.profileResearch&&data.profileResearch.status==='verified'&&profil(data.profileResearch.url)===profil(lead.linkedin_url)&&data.personalization&&data.personalization.status==='ready');}
// Keyset pagination crosses irrelevant segments without repeatedly scanning the first page.
async function naplanujPozvanky(klient, ucet, rozpocet) {
  if (rozpocet <= 0) return 0;
  const queue=await klient.cti('li_jobs','?select=id&account=eq.'+encodeURIComponent(ucet)+'&kind=eq.invite&status=in.(pending,running)&limit=100');
  let misto=Math.min(rozpocet-queue.length,10);
  if(misto<=0) return 0;
  const accounts=await klient.cti('li_accounts','?select=segments&id=eq.'+encodeURIComponent(ucet));
  if(!accounts.length) return 0;
  const segments=accounts[0].segments;
  let after='', added=0;
  while(misto>0) {
    const leads=await klient.cti('li_leads','?select=id,account,stage,linkedin_url,profile_needs_review,company_id,opener,data'+
      '&stage=eq.NEW&smazano=eq.false&linkedin_url=not.is.null'+
      '&or=(account.eq.'+encodeURIComponent(ucet)+',account.is.null)&order=id.asc&limit=100'+
      (after ? '&id=gt.'+encodeURIComponent(after) : ''));
    if(!leads.length) break;
    const companies=[...new Set(leads.map(l=>l.company_id).filter(Boolean))];
    const companyRows=companies.length ? await klient.cti('li_companies','?select=id,segment&id=in.('+companies.map(id=>'"'+String(id).replace(/\\/g,'\\\\').replace(/"/g,'\\"')+'"').map(encodeURIComponent).join(',')+')&smazano=eq.false') : [];
    const companySegments=new Map(companyRows.map(c=>[c.id,c.segment || 'admin']));
    for(const lead of leads) {
      if(misto<=0) break;
      if(!lead.id || !lead.linkedin_url || (lead.account && lead.account!==ucet)) continue;
      if(lead.profile_needs_review){
        if(!overenyVyzkum(lead))continue;
        const released=await klient.pozadavek('li_leads?id=eq.'+encodeURIComponent(lead.id)+'&stage=eq.NEW&smazano=eq.false&profile_needs_review=eq.true&linkedin_url=eq.'+encodeURIComponent(lead.linkedin_url),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({profile_needs_review:false})});
        if(!Array.isArray(released)||!released.length)continue;
        lead.profile_needs_review=false;
      }
      if(Array.isArray(segments) && segments.length && !segments.includes(companySegments.get(lead.company_id)||'admin')) continue;
      try {
        if(!lead.account) {
          const claimed=await klient.pozadavek('li_leads?id=eq.'+encodeURIComponent(lead.id)+'&account=is.null&stage=eq.NEW&smazano=eq.false',{
            method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({account:ucet})
          });
          if(!Array.isArray(claimed) || !claimed.length) continue;
        }
        await klient.vloz('li_jobs',[{id:'lj'+randomUUID().replace(/-/g,''),account:ucet,kind:'invite',lead_id:lead.id,payload:{},status:'pending',requested_by:''}]);
        added++;misto--;
      } catch(e) { if(!/409|duplicate/i.test(e.message)) throw e; }
    }
    if(leads.length<100) break;
    const next=leads[leads.length-1].id;
    if(next===after) throw new Error('Strankovani leadu se neposunulo.');
    after=next;
  }
  return added;
}
module.exports={naplanujPozvanky,overenyVyzkum};
