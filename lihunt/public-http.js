/* Public website auditing runs on the account owner's PC. Resolve and pin every
 * connection so an untrusted search result cannot reach localhost or the LAN,
 * including through a redirect or a DNS answer that changes between checks. */
'use strict';
const http = require('node:http');
const https = require('node:https');
const dns = require('node:dns/promises');
const net = require('node:net');
const zlib = require('node:zlib');

function publicAddress(address) {
  const family = net.isIP(address);
  if (family === 4) {
    const [a,b,c] = address.split('.').map(Number);
    if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)) || (b === 88 && c === 99))) return false;
    if (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) return false;
    if (a === 203 && b === 0 && c === 113) return false;
    return true;
  }
  if (family === 6) {
    // Only ordinary globally routed unicast. This deliberately excludes mapped,
    // translated, link-local, multicast, ULA, scoped and transition addresses.
    if (address.includes('%') || address.includes('.')) return false;
    const pieces = address.toLowerCase().split('::');
    const left = pieces[0] ? pieces[0].split(':') : [];
    const right = pieces[1] ? pieces[1].split(':') : [];
    const words = (pieces.length === 2 ? [...left,...Array(8-left.length-right.length).fill('0'),...right] : left).map(x=>parseInt(x,16));
    if (words.length !== 8 || words[0] < 0x2000 || words[0] > 0x3fff) return false;
    if (words[0] === 0x2001 && (words[1] < 0x0200 || words[1] === 0x0db8)) return false;
    if (words[0] === 0x2002 || words[0] === 0x3fff) return false;
    return true;
  }
  return false;
}

function checkedUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('Invalid public website URL'); }
  if (!['http:','https:'].includes(url.protocol) || url.username || url.password) throw new Error('Only public HTTP(S) URLs without credentials can be audited');
  const hostname=url.hostname.replace(/^\[|\]$/g,'').toLowerCase();
  if (hostname==='localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local')) throw new Error('Local website addresses are not allowed');
  return {url,hostname};
}

// Accept canonical host aliases/upgrades without attributing another site's text.
function sameWebsite(original,final) {
  try {
    const a=new URL(original),b=new URL(final);
    if(!['http:','https:'].includes(a.protocol)||!['http:','https:'].includes(b.protocol)||a.username||a.password||b.username||b.password)return false;
    if(a.origin===b.origin)return true;
    if(a.port||b.port)return false;
    if(a.protocol!==b.protocol&&!(a.protocol==='http:'&&b.protocol==='https:'))return false;
    return a.hostname.replace(/^www\./,'')===b.hostname.replace(/^www\./,'');
  } catch { return false; }
}

function wellFormedText(value) {
  const text=String(value || '');
  return (text.toWellFormed?text.toWellFormed():Buffer.from(text,'utf8').toString('utf8')).replace(/\0/g,'');
}
function htmlResponse(response) {
  const type=String(response.contentType||'').split(';')[0].trim().toLowerCase();
  if(type&&!['text/html','application/xhtml+xml'].includes(type))return false;
  return /<(?:!doctype\s+html|html|head|body|title|main|article|div|p|a)(?:\s|>)/i.test(response.telo||'');
}
function decodeBody(body,headers,maxBytes) {
  const encoding=String(headers['content-encoding']||'identity').trim().toLowerCase();
  if(encoding!=='identity'&&encoding!=='') {
    const decode={gzip:zlib.gunzipSync,'x-gzip':zlib.gunzipSync,deflate:zlib.inflateSync,br:zlib.brotliDecompressSync}[encoding];
    if(!decode)throw new Error('Unsupported public website content encoding');
    try {body=decode(body,{maxOutputLength:maxBytes});}
    catch(e){throw new Error(e.code==='ERR_BUFFER_TOO_LARGE'?'Public website response exceeds body limit':'Public website decompression failed');}
  }
  if(body.length>maxBytes)throw new Error('Public website response exceeds body limit');
  const contentType=String(headers['content-type']||'');
  const declared=/charset\s*=\s*["']?([^\s;"'>]+)/i.exec(contentType);
  const meta=/<meta\b[^>]*charset\s*=\s*["']?([^\s;"'>]+)/i.exec(body.subarray(0,4096).toString('ascii'));
  const charset=(declared||meta||[])[1]||'utf-8';
  let decoded;
  try {decoded=new TextDecoder(charset).decode(body);}
  catch {throw new Error('Unsupported public website character encoding');}
  return {telo:wellFormedText(decoded),contentType};
}

// Deno's Node adapter rejects ClientRequest.lookup. Connect to the checked IP,
// then validate TLS against the original hostname; never re-resolve via fetch.
function denoResponse(bytes,method,maxBytes,ended=false) {
  const split=bytes.indexOf('\r\n\r\n');
  if(split<0){if(bytes.length>65536||ended)throw new Error('Invalid public website headers');return null;}
  if(split>65536)throw new Error('Public website headers exceed limit');
  const lines=bytes.subarray(0,split).toString('latin1').split('\r\n');
  const match=/^HTTP\/1\.[01] ([0-9]{3})(?: |$)/.exec(lines.shift());
  if(!match)throw new Error('Invalid public website HTTP status');
  const status=Number(match[1]),headers={};
  for(const line of lines){const colon=line.indexOf(':');if(colon<1)throw new Error('Invalid public website header');const key=line.slice(0,colon).toLowerCase(),value=line.slice(colon+1).trim();if(headers[key]!==undefined&&['content-length','transfer-encoding','location'].includes(key))throw new Error('Ambiguous public website headers');headers[key]=value;}
  if([301,302,303,307,308].includes(status)&&headers.location)return {redirect:headers.location};
  if(method==='HEAD'||status===204||status===304)return {status,telo:'',contentType:headers['content-type']||''};
  let body=bytes.subarray(split+4);
  if(headers['transfer-encoding']){
    if(headers['transfer-encoding'].toLowerCase()!=='chunked'||headers['content-length'])throw new Error('Unsupported public website transfer encoding');
    const chunks=[];let cursor=0,total=0,complete=false;
    while(cursor<body.length){const end=body.indexOf('\r\n',cursor);if(end<0)break;const line=body.subarray(cursor,end).toString('ascii').split(';')[0];if(!/^[0-9a-f]+$/i.test(line))throw new Error('Invalid public website chunk');const size=parseInt(line,16);if(!Number.isSafeInteger(size)||total+size>maxBytes)throw new Error('Public website response exceeds body limit');cursor=end+2;if(!size){complete=body.subarray(cursor,cursor+2).toString()==='\r\n'||body.indexOf('\r\n\r\n',cursor)>=0;break;}if(body.length<cursor+size+2)break;if(body.subarray(cursor+size,cursor+size+2).toString()!=='\r\n')throw new Error('Invalid public website chunk ending');chunks.push(body.subarray(cursor,cursor+size));total+=size;cursor+=size+2;}
    if(!complete){if(ended)throw new Error('Incomplete public website body');return null;}
    body=Buffer.concat(chunks);
  }else if(headers['content-length']!==undefined){
    if(!/^\d+$/.test(headers['content-length']))throw new Error('Invalid public website content length');
    const length=Number(headers['content-length']);if(length>maxBytes)throw new Error('Public website response exceeds body limit');if(body.length<length){if(ended)throw new Error('Incomplete public website body');return null;}body=body.subarray(0,length);
  }else if(!ended){if(body.length>maxBytes)throw new Error('Public website response exceeds body limit');return null;}
  return {status,...decodeBody(body,headers,maxBytes)};
}
async function denoPinnedRequest(runtime,url,chosen,headers,method,signal,maxBytes) {
  let connection;
  const close=()=>{try{connection?.close();}catch{}};
  signal.addEventListener('abort',close,{once:true});
  try {
    connection=await runtime.connect({hostname:chosen.address,port:Number(url.port)||(url.protocol==='https:'?443:80)});
    if(signal.aborted)throw signal.reason;
    if(url.protocol==='https:'){
      connection=await runtime.startTls(connection,{hostname:url.hostname.replace(/^\[|\]$/g,'')});
      if(signal.aborted)throw signal.reason;
      await connection.handshake();
    }
    const fields={...headers,host:url.host,connection:'close'};
    if(Object.values(fields).some(value=>/[\r\n]/.test(value)))throw new Error('Invalid public website request header');
    const wire=Buffer.from(method+' '+url.pathname+url.search+' HTTP/1.1\r\n'+Object.entries(fields).map(([key,value])=>key+': '+value).join('\r\n')+'\r\n\r\n');
    for(let written=0;written<wire.length;){if(signal.aborted)throw signal.reason;written+=await connection.write(wire.subarray(written));}
    let bytes=Buffer.alloc(0);const chunk=new Uint8Array(16384);
    for(;;){if(signal.aborted)throw signal.reason;const count=await connection.read(chunk);if(count!==null)bytes=Buffer.concat([bytes,Buffer.from(chunk.subarray(0,count))]);if(bytes.length>maxBytes+65536)throw new Error('Public website response exceeds body limit');const response=denoResponse(bytes,method,maxBytes,count===null);if(response)return response;if(count===null)throw new Error('Incomplete public website response');}
  }finally{signal.removeEventListener('abort',close);close();}
}

function createPublicHttp(deps={}) {
  const lookup=deps.lookup || ((host,options)=>dns.lookup(host,options));
  const requestHttp=deps.requestHttp || http.request;
  const requestHttps=deps.requestHttps || https.request;
  const now=deps.now || Date.now;
  return async function publicHttp(value,options={}) {
    const method=String(options.method || 'GET').toUpperCase();
    if (!['GET','HEAD'].includes(method)) throw new Error('Website audits allow GET and HEAD only');
    const maxBytes=options.maxBytes === undefined ? 2*1024*1024 : Number(options.maxBytes);
    const timeoutMs=options.timeoutMs === undefined ? 25000 : Number(options.timeoutMs);
    const maxRedirects=options.maxRedirects === undefined ? 4 : Number(options.maxRedirects);
    if (!Number.isInteger(maxBytes) || maxBytes<1 || maxBytes>2*1024*1024 ||
        !Number.isInteger(timeoutMs) || timeoutMs<1 || timeoutMs>25000 ||
        !Number.isInteger(maxRedirects) || maxRedirects<0 || maxRedirects>4) throw new Error('Invalid public HTTP limits');
    const started=now();
    const controller=new AbortController();
    const parentAbort=()=>controller.abort(new Error('Backend research deadline reached'));
    if(options.signal?.aborted)parentAbort();
    else options.signal?.addEventListener('abort',parentAbort,{once:true});
    const timer=setTimeout(()=>controller.abort(new Error('Public website request timed out')),timeoutMs);
    function abortable(promise) {
      return new Promise((resolve,reject)=>{
        const aborted=()=>reject(controller.signal.reason || new Error('Public website request aborted'));
        if(controller.signal.aborted) return aborted();
        controller.signal.addEventListener('abort',aborted,{once:true});
        promise.then(resolve,reject).finally(()=>controller.signal.removeEventListener('abort',aborted));
      });
    }
    try {
      let next=value;
      for(let redirects=0;;redirects++) {
        const {url,hostname}=checkedUrl(next);
        const resolved=net.isIP(hostname) ? [{address:hostname,family:net.isIP(hostname)}] :
          await abortable(Promise.resolve().then(()=>lookup(hostname,{all:true,verbatim:true})));
        if(!Array.isArray(resolved) || !resolved.length || resolved.some(row=>!publicAddress(row.address))) throw new Error('Website resolves to a private or reserved network address');
        if(controller.signal.aborted) throw controller.signal.reason;
        const chosen={address:resolved[0].address,family:net.isIP(resolved[0].address)};
        // A fresh agent/socket per request prevents reuse of a connection that
        // was not checked here. TLS still checks the original URL hostname.
        const pinnedLookup=(_host,lookupOptions,callback)=>{
          if(typeof lookupOptions==='function') { callback=lookupOptions; lookupOptions={}; }
          if(lookupOptions && lookupOptions.all) callback(null,[chosen]);
          else callback(null,chosen.address,chosen.family);
        };
        const headers={'user-agent':'Papayai-public-audit/1','accept':'text/html','accept-encoding':'identity'};
        for(const [key,v] of Object.entries(options.headers || {})) {
          const lower=key.toLowerCase();
          if(['user-agent','accept','accept-language'].includes(lower)) headers[lower]=String(v);
        }
        const deno=deps.deno || (typeof Deno!=='undefined'&&!deps.requestHttp&&!deps.requestHttps?Deno:null);
        const response=deno?await abortable(denoPinnedRequest(deno,url,chosen,headers,method,controller.signal,maxBytes)):await abortable(new Promise((resolve,reject)=>{
          let done=false;
          const settle=(error,result)=>{if(done)return;done=true;error?reject(error):resolve(result);};
          const request=(url.protocol==='https:'?requestHttps:requestHttp)(url,{
            method,headers,lookup:pinnedLookup,agent:false,signal:controller.signal
          },res=>{
            res.on('error',error=>settle(error));
            const status=res.statusCode || 0;
            const location=res.headers.location;
            if([301,302,303,307,308].includes(status) && location) {
              try {settle(null,{redirect:new URL(location,url).href});}
              catch {settle(new Error('Invalid public website redirect'));}
              res.destroy(); return;
            }
            if(method==='HEAD') { settle(null,{status,telo:'',contentType:String(res.headers['content-type']||'')});res.destroy();return; }
            const length=Number(res.headers['content-length']);
            if(Number.isFinite(length) && length>maxBytes) {settle(new Error('Public website response exceeds body limit'));res.destroy();return;}
            const chunks=[];let bytes=0;
            res.on('data',chunk=>{
              const b=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk); bytes+=b.length;
              if(bytes>maxBytes) {settle(new Error('Public website response exceeds body limit'));res.destroy();return;}
              chunks.push(b);
            });
            res.on('end',()=>{
              try {settle(null,{status,...decodeBody(Buffer.concat(chunks),res.headers,maxBytes)});}
              catch(e){settle(e);}
            });
            res.on('aborted',()=>settle(new Error('Public website response aborted')));
          });
          request.on('error',error=>settle(error));
          request.end();
        }));
        if(!response.redirect) return {...response,finalUrl:url.href,ms:now()-started};
        if(redirects>=maxRedirects) throw new Error('Too many public website redirects');
        next=new URL(response.redirect,url).href;
      }
    } finally {clearTimeout(timer);options.signal?.removeEventListener('abort',parentAbort);}
  };
}

const publicHttp=createPublicHttp();
module.exports={publicHttp,createPublicHttp,publicAddress,checkedUrl,sameWebsite,wellFormedText,htmlResponse,denoResponse};
