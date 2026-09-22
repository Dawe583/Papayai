'use strict';
const assert=require('node:assert/strict');
const {createPublicHttp,denoResponse}=require('./public-http');
const parse=(text,ended=true)=>denoResponse(Buffer.from(text),'GET',1000,ended);
assert.equal(parse('HTTP/1.1 200 OK\r\nContent-Length: 5\r\n\r\nhello').telo,'hello');
assert.equal(parse('HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n5\r\nhello\r\n0\r\n\r\n').telo,'hello');
assert.equal(parse('HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n5\r\nhello\r\n0\r\nX-Trailer: value\r\n\r\n').telo,'hello');
assert.equal(parse('HTTP/1.1 200 OK\r\nContent-Length: 5\r\n\r\nhel',false),null);
assert.throws(()=>parse('HTTP/1.1 200 OK\r\nContent-Length: 5\r\n\r\nhel'),/Incomplete/);
assert.throws(()=>parse('HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\nContent-Length: 1\r\n\r\n'),/Unsupported/);
assert.throws(()=>parse('HTTP/1.1 200 OK\r\nContent-Length: 1\r\nContent-Length: 2\r\n\r\na'),/Ambiguous/);
assert.throws(()=>parse('HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\nffffffff\r\n'),/exceeds/);
assert.throws(()=>parse('HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n1\r\naXX'),/chunk ending/);
function runtime(response,tlsError=false){const state={connections:[],tls:[],closed:0,writes:[]};let read=false;const socket={close(){state.closed++;},async write(bytes){state.writes.push(Buffer.from(bytes).toString());return bytes.length;},async read(buffer){if(read)return null;read=true;const bytes=Buffer.from(response);buffer.set(bytes);return bytes.length;},async handshake(){if(tlsError)throw new Error('certificate hostname mismatch');}};return {state,async connect(options){state.connections.push(options);return socket;},async startTls(_socket,options){state.tls.push(options);return socket;}};}
(async()=>{
 const deno=runtime('HTTP/1.1 200 OK\r\nContent-Length: 5\r\n\r\nhello');
 const http=createPublicHttp({deno,lookup:async()=>[{address:'93.184.216.34',family:4}]});
 assert.equal((await http('https://example.com')).telo,'hello');
 assert.equal(deno.state.connections[0].hostname,'93.184.216.34');assert.equal(deno.state.tls[0].hostname,'example.com');assert.match(deno.state.writes.join(''),/host: example.com/);assert(deno.state.closed);
 const invalid=runtime('HTTP/1.1 200 OK\r\n\r\n',true);
 await assert.rejects(createPublicHttp({deno:invalid,lookup:async()=>[{address:'93.184.216.34',family:4}]})('https://example.com'),/certificate/);
 const redirect=runtime('HTTP/1.1 302 Found\r\nLocation: http://127.0.0.1/\r\n\r\n');
 await assert.rejects(createPublicHttp({deno:redirect,lookup:async()=>[{address:'93.184.216.34',family:4}]})('https://example.com'),/private or reserved/);
 assert.equal(redirect.state.connections.length,1,'private redirect must never connect');
 console.log('Deno pinned HTTP framing, TLS failure and private redirect tests passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
