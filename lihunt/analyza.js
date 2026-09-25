'use strict';
const {renderBalicek}=require('../zpravy/render');
const clean=value=>String(value||'').replace(/[\u2010-\u2015\u2212]/g,' ').replace(/\s+/g,' ').trim().slice(0,500);
const normalize=value=>String(value||'').normalize('NFKC').replace(/\s+/g,' ').trim().toLocaleLowerCase('cs');
const SERVICES={automatizace:'Automatizace rutin',leadgen:'Lead generation',agenti:'AI agenti na web',weby:'Ukázka nového webu'};
const REQUIRED={automatizace:['firmaPopis','painVeta','prikladyAgend'],leadgen:['pozorovaniSit','situaceZakaznika','sousediVycet'],agenti:['profileObservation'],weby:['nalez']};
const capital=value=>value?value.charAt(0).toLocaleUpperCase('cs')+value.slice(1):value;
function safeSource(source) {
  try {
    const u=new URL(source.url);
    if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return null;
    return {url:u.href,title:clean(source.title),quote:clean(source.quote),kind:clean(source.kind),retrievedVia:clean(source.retrievedVia),pageFetched:source.pageFetched===true};
  } catch {return null;}
}
function profileUrl(value) {
  try {const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||!/^(?:(?:www|[a-z]{2})\.)?linkedin\.com$/i.test(u.hostname)||!/^\/in\/[^/]+\/?$/.test(u.pathname))return '';return 'https://www.linkedin.com'+u.pathname.replace(/\/$/,'').toLowerCase();}catch{return '';}
}
// A scraped profile and a source-linked decision are mandatory. Discovery results
// and registry identity checks never substitute for reading the person's profile.
function researchGate(company,person) {
  const r=person.profileResearch,p=person.personalization,missing=[],facts=[];
  const url=profileUrl(person.linkedinUrl);
  if(!url)missing.push('Dohledejte konkrétní LinkedIn profil osoby.');
  if(!r||r.status!=='verified')missing.push('Chybí ověřený obsah LinkedIn profilu; spusťte výzkum přes scraper.');
  if(r) {
    if(!url||profileUrl(r.url)!==url)missing.push('Výzkum nepatří k dohledanému LinkedIn profilu.');
    if(!normalize(r.full_name)||normalize(r.full_name)!==normalize(person.jmeno))missing.push('Jméno v profilu neodpovídá dohledané osobě.');
    if(!normalize(r.current_company)||normalize(r.current_company)!==normalize(company.name))missing.push('Aktuální firma osoby není ověřena proti profilu.');
    const when=Date.parse(r.fetched_at);
    if(!Number.isFinite(when)||when>Date.now()+300000)missing.push('Chybí platný čas načtení profilu.');
    if(typeof r.text!=='string'||r.text.trim().length<80||r.text.length>30000)missing.push('Scraper nevrátil dostatečný obsah profilu v povoleném rozsahu.');
    if(typeof r.current_role_quote!=='string'||r.current_role_quote.trim().length<12||r.current_role_quote.length>1500||!normalize(r.text).includes(normalize(r.current_role_quote)))missing.push('Aktuální role není doložena citací z načteného profilu.');
    if(!Array.isArray(r.facts)||r.facts.length>12)missing.push('Zjištění z profilu překračují povolený rozsah.');
    const seen=new Set();
    for(const f of Array.isArray(r.facts)?r.facts.slice(0,12):[]) {
      if(!f||typeof f.id!=='string'||!f.id.trim()||f.id.length>40||seen.has(f.id)||typeof f.text!=='string'||f.text.length>500||!clean(f.text)||typeof f.quote!=='string'||f.quote.trim().length<12||f.quote.length>1500||profileUrl(f.source_url)!==url||!normalize(r.text).includes(normalize(f.quote))) {
        missing.push('Zjištění nemá ověřitelnou citaci z načteného profilu.');continue;
      }
      seen.add(f.id);facts.push({id:f.id,text:clean(f.text),quote:f.quote,source_url:url});
    }
    if(!facts.length)missing.push('Chybí konkrétní doložená zjištění z profilu.');
  }
  const enabled=Array.isArray(company.service_ids)?company.service_ids:[company.service_id||'automatizace'];
  const id=p?.service_id||'';
  if(!p||p.status!=='ready')missing.push('Chybí dokončená personalizace založená na profilu.');
  if(!Object.hasOwn(SERVICES,id)||!enabled.includes(id))missing.push('Návrh nevybral povolenou službu.');
  if(typeof p?.reason!=='string'||p.reason.length>500||!clean(p.reason))missing.push('Chybí vysvětlení vhodnosti služby pro tuto osobu.');
  if(!Array.isArray(p?.evidence_ids)||!p.evidence_ids.length||p.evidence_ids.length>12||p.evidence_ids.some(id=>!facts.some(f=>f.id===id)))missing.push('Personalizace neodkazuje na doložená zjištění z profilu.');
  const ctx={balicekId:id,firmaNazev:clean(company.name)};
  for(const key of REQUIRED[id]||[]) {
    const value=p?.context?.[key];
    if(typeof value!=='string'||!value.trim()||value.length>500||/\[[A-Z_]+\]/.test(value))missing.push('Doplňte doložený údaj pro zprávu: '+key+'.');
    else ctx[key]=clean(value);
  }
  if(id==='automatizace') {
    ctx.firmaPopis=ctx.firmaPopis?.replace(/^všiml jsem si,\s*že\s+/i,'').replace(/^třeba\s+/i,'');
    ctx.painVeta=capital(ctx.painVeta?.replace(/^třeba\s+/i,''));
    ctx.prikladyAgend=ctx.prikladyAgend?.replace(/^(?:třeba\s+|jako možnost můžeme zmínit\s+|můžeme zmínit\s+)/i,'');
    if(!ctx.firmaPopis||!ctx.painVeta||!ctx.prikladyAgend)missing.push('Modelový kontext automatizace obsahuje jen šablonovou frázi bez konkrétního údaje.');
  }
  if(id==='weby') {
    const web=company.websiteEvidence;
    const fetched=web?.pageFetched===true&&typeof web.text==='string'&&web.text.trim()&&safeSource({url:web.url});
    const same=fetched&&company.website&&require('./public-http').sameWebsite(company.website,web.url);
    const measured=(company.audit||[]).some(f=>f.kod==='odkazy'&&normalize(clean(f.veta))===normalize(ctx.nalez));
    if(!same||!measured)missing.push('Nález pro nabídku webu musí odpovídat přímo ověřenému nefunkčnímu odkazu na načteném webu firmy.');
  }
  if(id==='agenti') {
    const web=company.websiteEvidence;
    if(web?.pageFetched!==true||typeof web.text!=='string'||web.text.trim().length<250||!company.website||!require('./public-http').sameWebsite(company.website,web.url))missing.push('Nabídka agenta vyžaduje načtený obsah odpovídajícího firemního webu, alespoň 250 znaků.');
  }
  if(Object.values(ctx).some(v=>/veřejn[éeémho ]+rejstřík|verejn[eho ]+rejstrik/i.test(v)))missing.push('Úvod nesmí nahrazovat výzkum zmínkou o veřejném rejstříku.');
  return {id,ctx,missing:[...new Set(missing)],facts,url};
}
function priprav(company,person,sender) {
  const gate=researchGate(company,person),missing=[...gate.missing];
  if(!sender?.id||!sender?.data?.podpis)missing.push('Přiřaďte aktivního odesílatele s podpisem.');
  const rawSources=[...(company.sources||[]),...(person.sources||[])].map(safeSource).filter(Boolean);
  for(const f of gate.facts)rawSources.push({url:f.source_url,title:'LinkedIn profil',quote:clean(f.quote),kind:'linkedin_profile',retrievedVia:'scraper',pageFetched:true});
  const sources=[...new Map(rawSources.map(source=>[[source.url,source.kind,source.quote].join('|'),source])).values()];
  const observations=gate.facts.map(f=>({id:f.id,text:f.text,quote:f.quote,source_url:f.source_url}));
  const reason=clean(person.personalization?.reason);
  const analysis={summary:observations.slice(0,2).map(o=>o.text).join('. '),observations,
    pain:'Hypotéza k ověření: '+reason,offer_angle:reason,selected_service:gate.id,
    service_reasons:reason?[reason]:[],considered_services:gate.id?[{service_id:gate.id,qualified:!missing.length,reasons:[reason],missing}]:[],
    confidence:missing.length?'Výzkum nebo personalizace vyžaduje doplnění.':'Návrh vychází z citovaných údajů načteného profilu; vhodnost nabídky vyžaduje kontrolu.',
    missing,selection_reasons:(company.selectionReasons||[]).map(clean)};
  const data={analysis,sources,profileEvidence:person.profileEvidence||null,profileResearch:person.profileResearch||null,personalization:person.personalization||null,
    balicek:gate.id,research_version:'profile-personalization-v1',researched_at:new Date().toISOString(),generated_opener:'',opener_has_signature:false};
  if(missing.length)return {opener:'',opener_status:'draft',data:{...data,draft_error:missing.join(' ')}};
  const context={...gate.ctx,ucetId:sender.id};
  const rendered=renderBalicek(gate.id,context,{li_accounts:[sender]});
  if(rendered.chyba)return {opener:'',opener_status:'draft',data:{...data,draft_error:rendered.chyba}};
  return {opener:rendered.msg1,opener_status:'draft',data:{...data,kontext:context,generated_opener:rendered.msg1,opener_has_signature:true,draft_error:''}};
}
module.exports={priprav,safeSource,researchGate,profileUrl};
