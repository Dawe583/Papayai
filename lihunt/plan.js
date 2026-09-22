/* Shared by Papayai and its helper. These are search hypotheses, not company facts.
 * Services come from the approved message packages; sectors from existing cile.json.
 * A persistent run number rotates the queries, including after helper restarts. */
(function () {
  'use strict';
  var node=typeof module!=='undefined'&&module.exports;
  var packages=node?require('../zpravy/render').BALICKY:window.Etalon.liBalicky;
  var RULES={
    automatizace:{segment:'admin',terms:['velkoobchod','výrobní firma','logistika'],keywords:['administrativ','evidence','fakturant']},
    leadgen:{segment:'sales',terms:['developerská firma','velkoobchod'],keywords:['obchod','akvizice']},
    agenti:{segment:'sales',terms:['e-shop','velkoobchod'],keywords:['zákaznická podpora']},
    weby:{segment:'sales',terms:['výrobní firma','developerská firma'],keywords:['web']}
  };
  var DEFAULTS={mode:'services',serviceIds:Object.keys(RULES),regions:['Jihomoravský kraj','Olomoucký kraj','Moravskoslezský kraj'],intervalHours:24,
    inzeraty:false};
  function preview(config) {
    var c=Object.assign({},DEFAULTS,config),ids=c.serviceIds,regions=c.regions;
    if(!Array.isArray(ids)||!ids.length||ids.length>4||ids.some(function(id){return !RULES[id]||!packages[id];}))throw new Error('Choose at least one supported service.');
    if(!Array.isArray(regions)||!regions.length||regions.length>10||regions.some(function(r){return typeof r!=='string'||!r.trim()||r.length>100||/[\r\n]/.test(r);}))throw new Error('Choose 1 to 10 search regions.');
    var rows=[];
    // Interleave services so small daily budgets do not always favour the first one.
    regions.forEach(function(region,regionIndex){
      for(var i=0;i<3;i++)new Set(ids).forEach(function(id){
        var rule=RULES[id]; if(i>=rule.terms.length)return;
        rows.push({id:'service_'+id+'_'+regionIndex+'_'+i,service_id:id,label:packages[id].nazev,
          query:rule.terms[i]+' '+region.trim(),segment:rule.segment,keywords:rule.keywords});
      });
    });
    return rows;
  }
  function targets(config,cursor) {
    var rows=preview(config),start=Math.max(0,Math.floor(Number(cursor)||0))%rows.length;
    return rows.slice(start).concat(rows.slice(0,start)).map(function(row){return {
      id:row.id,label:row.label,segment:row.segment,active:true,countries:['CZ'],keywords:row.keywords,
      regions:[],nace_prefixes:[],data:{service_id:row.service_id,places:{dotazy:[row.query]}},service_id:row.service_id
    };});
  }
  var api={DEFAULTS:DEFAULTS,preview:preview,targets:targets};
  if(node)module.exports=api;else window.Etalon.liHuntPlan=api;
})();
