'use strict';
const assert=require('node:assert/strict');
const zlib=require('node:zlib');
const {EventEmitter}=require('node:events');
const {createPublicHttp,publicAddress}=require('./public-http');
let checks=0;
const check=(label,value)=>{assert.ok(value,label);checks++;};
async function denied(label,action,pattern){await assert.rejects(action,pattern);checks++;}
function fixture(replies,lookup=async()=>[{address:'93.184.216.34',family:4}]) {
  const calls=[];const resolutions=[];
  const request=(url,options,respond)=>{
    const req=new EventEmitter();
    req.end=()=>queueMicrotask(()=>{
      if(options.signal.aborted) {req.emit('error',new Error('aborted'));return;}
      options.lookup(url.hostname,{all:true},(error,addresses)=>{
        if(error)throw error;
        calls.push({url:String(url),options,addresses});
        const response=replies.shift() || {status:200,body:'ok'};
        if(response.requestError){req.emit('error',new Error('connection failed'));return;}
        const res=new EventEmitter();res.statusCode=response.status||200;res.headers=response.headers||{};
        let destroyed=false;res.destroy=()=>{destroyed=true;};
        respond(res);
        if(!destroyed){for(const chunk of response.chunks||[response.body||''])res.emit('data',Buffer.from(chunk));res.emit('end');}
      });
    });
    return req;
  };
  return {calls,resolutions,run:createPublicHttp({lookup:async(host,options)=>{resolutions.push(host);return lookup(host,options);},requestHttp:request,requestHttps:request})};
}
(async()=>{
  for(const ip of ['0.0.0.0','10.1.2.3','127.0.0.1','100.64.0.1','169.254.169.254','172.16.0.1','172.31.255.255','192.168.0.1','192.0.2.1','198.18.0.1','198.51.100.1','203.0.113.1','224.0.0.1','255.255.255.255','::','::1','::ffff:127.0.0.1','::ffff:7f00:1','fc00::1','fe80::1','ff02::1','2001:db8::1','2002:7f00:1::','64:ff9b::7f00:1','3fff::1']) check('reserved '+ip,!publicAddress(ip));
  for(const ip of ['93.184.216.34','8.8.8.8','172.32.1.1','2001:4860:4860::8888','2606:4700:4700::1111'])check('public '+ip,publicAddress(ip));
  const normal=fixture([{body:'hello'}]);
  assert.deepEqual((await normal.run('https://example.com')).telo,'hello');checks++;
  check('pinned DNS address',normal.calls[0].addresses[0].address==='93.184.216.34');
  check('fresh socket and original TLS hostname',normal.calls[0].options.agent===false&&normal.calls[0].url==='https://example.com/');
  check('one DNS resolution',normal.resolutions.length===1);
  await denied('credentials',()=>fixture([]).run('https://user:password@example.com'),/credentials/);
  await denied('non-http',()=>fixture([]).run('file:///etc/passwd'),/HTTP/);
  await denied('write method',()=>fixture([]).run('https://example.com',{method:'POST'}),/GET and HEAD/);
  for(const url of ['http://127.1','http://0x7f000001','http://2130706433','http://[::ffff:127.0.0.1]','http://localhost'])await denied('literal '+url,()=>fixture([]).run(url),/private|reserved|Local/);
  await denied('private DNS',()=>fixture([],async()=>[{address:'192.168.1.1',family:4}]).run('https://example.com'),/private/);
  await denied('mixed DNS',()=>fixture([],async()=>[{address:'93.184.216.34',family:4},{address:'127.0.0.1',family:4}]).run('https://example.com'),/private/);
  const redirect=fixture([{status:302,headers:{location:'https://other.example/path'}},{body:'there'}]);
  const redirected=await redirect.run('https://example.com');
  check('public redirect works',redirected.telo==='there');
  check('final URL records redirect provenance',redirected.finalUrl==='https://other.example/path');
  check('every redirect resolved',redirect.resolutions.join(',')==='example.com,other.example');
  const internal=fixture([{status:302,headers:{location:'http://169.254.169.254/latest'}}]);
  await denied('private redirect',()=>internal.run('https://example.com'),/private/);
  check('private redirect never requested',internal.calls.length===1);
  const rebound=fixture([{status:302,headers:{location:'/next'}}],async()=>[{address:rebound.resolutions.length===1?'93.184.216.34':'127.0.0.1',family:4}]);
  await denied('redirect DNS rebind',()=>rebound.run('https://example.com'),/private/);
  await denied('redirect bound',()=>fixture(Array.from({length:5},()=>({status:302,headers:{location:'/again'}}))).run('https://example.com'),/Too many/);
  await denied('malformed redirect',()=>fixture([{status:302,headers:{location:'http://['}}]).run('https://example.com'),/Invalid public website redirect/);
  await denied('declared size',()=>fixture([{headers:{'content-length':'2097153'}}]).run('https://example.com'),/body limit/);
  await denied('streamed size',()=>fixture([{chunks:['ab','cd']}]).run('https://example.com',{maxBytes:3}),/body limit/);
  await denied('DNS timeout',()=>fixture([],()=>new Promise(()=>{})).run('https://example.com',{timeoutMs:5}),/timed out/);
  await denied('connection failure',()=>fixture([{requestError:true}]).run('https://example.com'),/connection failed/);
  const head=fixture([{headers:{'content-length':'99999999'},body:'ignored'}]);
  check('HEAD no body',(await head.run('https://example.com',{method:'HEAD'})).telo==='');
  const secrets=fixture([{body:'ok'}]);await secrets.run('https://example.com',{headers:{Authorization:'secret',Cookie:'secret','User-Agent':'test'}});
  check('no credentials forwarded',!secrets.calls[0].options.headers.authorization&&!secrets.calls[0].options.headers.cookie);
  check('safe headers retained',secrets.calls[0].options.headers['user-agent']==='test');
  for(const [encoding,compress] of [['gzip',zlib.gzipSync],['deflate',zlib.deflateSync],['br',zlib.brotliCompressSync]]) {
    const compressed=fixture([{headers:{'content-encoding':encoding,'content-type':'text/html; charset=utf-8'},body:compress(Buffer.from('<html>Český obsah</html>'))}]);
    const decoded=await compressed.run('https://example.com');
    check(encoding+' decoded despite identity request',decoded.telo==='<html>Český obsah</html>');
    check('content type preserved',decoded.contentType==='text/html; charset=utf-8');
  }
  await denied('decompression output bounded',()=>fixture([{headers:{'content-encoding':'gzip'},body:zlib.gzipSync(Buffer.from('x'.repeat(10000)))}]).run('https://example.com',{maxBytes:100}),/body limit/);
  await denied('unknown compression refused',()=>fixture([{headers:{'content-encoding':'unknown'},body:'x'}]).run('https://example.com'),/content encoding/);
  const nul=await fixture([{body:'<html>a\0b</html>'}]).run('https://example.com');
  check('NUL removed before JSON storage',nul.telo==='<html>ab</html>');
  const legacy=await fixture([{headers:{'content-type':'text/html; charset=windows-1250'},body:Buffer.from([0x3c,0x70,0x3e,0xe8,0x3c,0x2f,0x70,0x3e])}]).run('https://example.com');
  check('declared legacy charset decoded',legacy.telo==='<p>č</p>');
  console.log('Public HTTP: '+checks+' checks passed, no network requests.');
})().catch(error=>{console.error(error);process.exitCode=1;});
