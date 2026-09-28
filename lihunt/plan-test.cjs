'use strict';
const assert=require('node:assert/strict');
const {DEFAULTS,preview,targets,KRAJE_CR,STROP_KRAJU}=require('./plan');
const plan=preview(DEFAULTS);
assert.equal(new Set(plan.map(x=>x.service_id)).size,4);
assert.ok(plan.every(x=>x.query&&x.label));
assert.equal(targets(DEFAULTS,0)[0].service_id,'automatizace');
assert.notEqual(targets(DEFAULTS,1)[0].service_id,targets(DEFAULTS,0)[0].service_id,'next run rotates services');
assert.deepEqual(targets(DEFAULTS,plan.length),targets(DEFAULTS,0),'rotation wraps');
assert.ok(targets({...DEFAULTS,serviceIds:['weby']},2).every(t=>t.service_id==='weby'));
assert.throws(()=>preview({...DEFAULTS,serviceIds:[]}),/service/);
assert.throws(()=>preview({...DEFAULTS,serviceIds:['invented']}),/service/);
assert.throws(()=>preview({...DEFAULTS,regions:[]}),/region/);
// Vsechny kraje CR se musi vejit. Strop byl 10, coz pro 14 kraju
// nestacilo a cast zeme se proste nehledala.
assert.equal(KRAJE_CR.length,14,'the Czech Republic has fourteen regions and all of them must be searchable');
assert.ok(preview({...DEFAULTS,regions:KRAJE_CR}).length>0,'all fourteen regions pass validation');
assert.ok(STROP_KRAJU>=KRAJE_CR.length,'the cap has to fit the country');
assert.throws(()=>preview({...DEFAULTS,regions:Array(STROP_KRAJU+1).fill('Kraj')}),/region/);
assert.ok(KRAJE_CR.every(r=>/^[^\x00-\x1f]+$/.test(r)&&!/\?/.test(r)),'region names carry no replacement characters');
assert.ok(targets(DEFAULTS,0).every(t=>t.countries[0]==='CZ'&&t.active));
console.log('Service plan: four approved packages, validation, rotation and saved scope passed.');
