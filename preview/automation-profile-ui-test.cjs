'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'moduly/96-lautomation.js'),'utf8');
function take(name){const start=source.indexOf('  function '+name+'(');assert(start>=0);const end=source.indexOf('\n  function ',start+1);return source.slice(start,end<0?undefined:end);}
const context=vm.createContext({window:{Etalon:{}},URL,liNajdi:()=>null});
vm.runInContext(fs.readFileSync(path.join(__dirname,'esc.js'),'utf8'),context);
// Vypreparovane funkce si esc hledaji jako volnou promennou, ne pres
// window, takze se jim musi dat do kontextu stejne, jako dostaly jine
// vypreparovane kusy.
vm.runInContext('var esc = window.Etalon.esc;',context);
vm.runInContext(fs.readFileSync(path.join(__dirname,'moduly/01-guard-odkazu.js'),'utf8'),context);
vm.runInContext(['ODK','zdrojLeadu','detailLeadu','duvodBlokaceKonceptu'].map(take).join('\n'),context);
const blocked=context.duvodBlokaceKonceptu,render=context.detailLeadu;
assert.equal(blocked({data:{}}),'','manual draft remains available');
const lead={opener:'Draft',data:{researched_at:'2026-09-19'}};
assert.match(blocked(lead),/Outdated/);
assert.match(render(lead),/not personalized from a fetched LinkedIn profile/);
lead.data.research_version='profile-personalization-v1';
lead.data.profileResearch={status:'blocked',error:'Profile access unavailable'};
assert.match(blocked(lead),/verified LinkedIn/);
assert.match(render(lead),/Profile access unavailable/);
lead.data.profileResearch={status:'verified',url:'https://www.linkedin.com/in/profile',fetched_at:'2026-09-19T12:00:00Z',text:'<script>unsafe</script>',facts:[{text:'Observed fact',quote:'Exact <quote>',source_url:'https://www.linkedin.com/in/profile'}]};
assert.match(blocked(lead),/Personalization is incomplete/);
lead.data.personalization={status:'ready',service_id:'automatizace',reason:'Supported by profile evidence'};
assert.equal(blocked(lead),'');
const html=render(lead);
assert.ok(html.includes('href="'+lead.data.profileResearch.url+'"'),'verified profile retains its guarded source link');
assert.match(html,/Fetched: 2026-09-19T12:00:00Z/);
// '>' se v téhle značce vyskytuje, ať ho nespadne. Tenhle test měl
// vlastní náhradní esc, který '>' neescapoval, takže čekal doslovné
// '>'; všech 29 skutečných definic v repu ho escapovalo a escapuje.
assert.match(html,/<blockquote>Exact &lt;quote&gt;<\/blockquote>/);
assert.match(html,/Supported by profile evidence/);
assert(!html.includes('<script>'));
lead.data.draft_error='Missing evidence';
assert.equal(blocked(lead),'Missing evidence');
assert.equal(context.zdrojLeadu('javascript:alert(1)'),'');
console.log('Profile research UI: legacy blocking, readiness, sources and escaping passed');
