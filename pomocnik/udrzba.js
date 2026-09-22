'use strict';
// Apply browser observations only while the row still matches the observed snapshot.
async function zapisNalezy(klient, ucet, snapshot, nalezy) {
  const puvodni = new Map(snapshot.map(l => [l.id, l]));
  for (const nalez of nalezy || []) {
    const lead = puvodni.get(nalez.leadId);
    if (!lead || !['INVITED','ACCEPTED','MSG1','MSG2','MSG3'].includes(lead.stage)) continue;
    if (nalez.accepted && lead.stage !== 'INVITED') continue;
    if (!nalez.accepted && !nalez.reply && !nalez.connectionLost) continue;
    const filter = '?id=eq.' + encodeURIComponent(lead.id) + '&account=eq.' + encodeURIComponent(ucet) +
      '&stage=eq.' + encodeURIComponent(lead.stage) + '&smazano=eq.false' +
      (lead.linkedin_url ? '&linkedin_url=eq.' + encodeURIComponent(lead.linkedin_url) : '');
    const changes = nalez.accepted
      ? {stage:'ACCEPTED', accepted_at:new Date().toISOString()}
      : nalez.connectionLost
        ? {stage:'INVITED', accepted_at:null, opener_status:'draft'}
        : {stage:'REPLIED', reply_needs_review:true, replied_at:new Date().toISOString()};
    await klient.oprav('li_leads', filter, changes);
  }
}
module.exports = {zapisNalezy};
