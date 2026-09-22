'use strict';
const {publicHttp,sameWebsite,wellFormedText,htmlResponse}=require('./public-http');
function validIco(value) {
  if(!/^\d{8}$/.test(value))return false;
  const sum=value.slice(0,7).split('').reduce((n,d,i)=>n+Number(d)*(8-i),0);
  return Number(value[7])===(11-sum%11)%10;
}
function visible(html) {
  return wellFormedText(html).replace(/<(script|style|noscript|template)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
    .replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;|&#x[aA]0;/g,' ')
    .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Math.min(Number(n),1114111)))
    .replace(/\0/g,'').replace(/\s+/g,' ').trim();
}
function identifiers(html) {
  const body=visible(html),found=[];
  const re=/(?:\bIČO\b|\bICO\b|\bIČ(?=\s|:|\.)|identifikační číslo(?: osoby)?)[\s:.,]*(\d(?:[ \u00a0]?\d){7})(?![ \u00a0]?\d)/gi;
  let m;
  while((m=re.exec(body))) {
    const ico=m[1].replace(/\s/g,'');
    if(validIco(ico)&&!found.some(x=>x.ico===ico))found.push({ico,quote:m[0].slice(0,300)});
  }
  return found;
}
function legalLinks(html,base) {
  const found=[];
  for(const m of String(html).matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    if(!/kontakt|contact|obchodn[ií].*podm[ií]n|terms|provozovatel|o-nas|o_nas|about/i.test(m[1]+' '+visible(m[2])))continue;
    try {const u=new URL(m[1],base);u.hash='';if(u.href!==new URL(base).href&&sameWebsite(base,u.href)&&!found.includes(u.href))found.push(u.href);}catch{}
    if(found.length===2)break;
  }
  return found;
}
async function websiteOperator(url,http=publicHttp) {
  if(!url)return null;
  async function page(address) {
    try {
      const r=await http(address,{method:'GET',timeoutMs:15000,maxBytes:2*1024*1024});
      const final=r.finalUrl||address;
      return r.status===200&&r.telo&&htmlResponse(r)&&sameWebsite(url,final)?{html:r.telo,url:final}:null;
    }catch{return null;}
  }
  const home=await page(url);if(!home)return null;
  let found=identifiers(home.html).map(x=>({...x,url:home.url}));
  if(found.length>1)return null;
  if(!found.length)for(const link of legalLinks(home.html,home.url)) {
    const next=await page(link);if(!next)continue;
    found.push(...identifiers(next.html).map(x=>({...x,url:next.url})));
  }
  const ids=[...new Set(found.map(x=>x.ico))];
  if(ids.length!==1)return null;
  const hit=found.find(x=>x.ico===ids[0]);
  return {ico:hit.ico,source:{url:hit.url,title:'IČO zveřejněné na webu firmy',quote:hit.quote,kind:'company_website',retrievedVia:'html',pageFetched:true}};
}
module.exports={validIco,identifiers,legalLinks,websiteOperator};
