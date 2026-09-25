const test = require('node:test');
const assert = require('node:assert/strict');
const { smiUloha } = require('./fronta');
const { profilUrl, Prohlizec } = require('./prohlizec');
test('global stop blocks manual jobs too', () => assert.equal(smiUloha({requested_by:'owner'}, {stop:true}, 0), false));
test('reject profile URLs outside LinkedIn and non-profile URLs', () => {
 for (const url of ['https://evil.test/in/a','https://linkedin.com.evil.test/in/a','https://linkedin.com/feed','javascript:alert(1)']) assert.throws(() => profilUrl(url));
 assert.equal(profilUrl('https://cz.linkedin.com/in/alice/?trk=a'), 'https://www.linkedin.com/in/alice/');
});
test('dry run never opens a browser or claims delivery', async () => {
 const p = new Prohlizec('unused',false);
 assert.equal((await p.pozvi('https://www.linkedin.com/in/alice/')).poslano,false);
 assert.equal((await p.zprava('https://www.linkedin.com/in/alice/','Hello')).poslano,false);
 assert.equal(p.prohlizec,null);
});
test('delayed LinkedIn login redirect requires login without a checkpoint pause', async () => {
 const {chromium}=require('playwright');const browser=await chromium.launch({headless:true,...(process.env.POMOCNIK_TEST_BROWSER?{channel:process.env.POMOCNIK_TEST_BROWSER}:{})});
 try {
  const page=await browser.newPage();
  await page.route('https://www.linkedin.com/**',route=>new URL(route.request().url()).pathname==='/feed/'
   ? route.fulfill({contentType:'text/html',body:'<main>Feed</main><script>setTimeout(()=>location.href="/login/",150)</script>'})
   : route.fulfill({contentType:'text/html',body:'<main>Sign in</main>'}));
  const p=new Prohlizec('unused',true);p.prohlizec=browser;p.stranka=page;
  await assert.rejects(p.overPrihlaseni(),error=>error.loginRequired===true&&error.checkpoint!==true);
  await page.goto('https://www.linkedin.com/authwall');
  await assert.rejects(p.overSession(),error=>error.loginRequired===true&&error.checkpoint!==true);
  await page.goto('https://www.linkedin.com/checkpoint/');
  await assert.rejects(p.overSession(),error=>error.checkpoint===true&&error.loginRequired!==true);
 }finally{await browser.close();}
});

test('browser fixture confirms invitation only after reservation and visible Pending', async () => {
 const {chromium}=require('playwright'); const browser=await chromium.launch({headless:true,...(process.env.POMOCNIK_TEST_BROWSER ? {channel:process.env.POMOCNIK_TEST_BROWSER} : {})});
 try {
  const page=await browser.newPage();
  await page.route('https://www.linkedin.com/**', route=>route.fulfill({contentType:'text/html',body:`<main><button id="connect" onclick="document.querySelector('[role=dialog]').hidden=false">Connect</button></main><div role="dialog" hidden><button onclick="document.getElementById('connect').textContent='Pending';this.parentElement.remove()">Send without a note</button></div>`}));
  const p=new Prohlizec('unused',true);p.prohlizec=browser;p.stranka=page;
  let reserved=0;
  const result=await p.pozvi('https://www.linkedin.com/in/alice/',async()=>{reserved++; assert.equal(await page.getByRole('button',{name:'Pending'}).count(),0);});
  assert.equal(reserved,1);assert.equal(result.poslano,true);
 }finally{await browser.close();}
});
test('profile-specific Connect link sends only after reservation and visible Pending', async () => {
 const {chromium}=require('playwright');const browser=await chromium.launch({headless:true,...(process.env.POMOCNIK_TEST_BROWSER?{channel:process.env.POMOCNIK_TEST_BROWSER}:{})});
 try {
  const page=await browser.newPage();
  await page.route('https://www.linkedin.com/**',route=>route.fulfill({contentType:'text/html',body:`<main><a href="/preload/custom-invite/?vanityName=alice" aria-label="Invite profile to connect" onclick="this.removeAttribute('href');this.removeAttribute('aria-label');this.textContent='Pending';return false">Connect</a><a href="/preload/custom-invite/?vanityName=other">Connect</a><a hidden href="/preload/custom-invite/?vanityName=alice">Connect</a></main>`}));
  const p=new Prohlizec('unused',true);p.prohlizec=browser;p.stranka=page;let reserved=0;
  const result=await p.pozvi('https://www.linkedin.com/in/alice/',async()=>{reserved++;assert.equal(await page.getByText('Pending').count(),0);});
  assert.equal(result.poslano,true);assert.equal(reserved,1);
  assert.equal(await page.locator('a[href="/preload/custom-invite/?vanityName=other"]').count(),1);
 }finally{await browser.close();}
});
test('browser fixture stop at reservation never clicks final send', async () => {
 const {chromium}=require('playwright');const browser=await chromium.launch({headless:true,...(process.env.POMOCNIK_TEST_BROWSER ? {channel:process.env.POMOCNIK_TEST_BROWSER} : {})});
 try {
  const page=await browser.newPage();await page.route('https://www.linkedin.com/**',r=>r.fulfill({contentType:'text/html',body:`<main><button onclick="document.querySelector('[role=dialog]').hidden=false">Connect</button></main><div role="dialog" hidden><button onclick="document.body.dataset.sent='yes'">Send without a note</button></div>`}));
  const p=new Prohlizec('unused',true);p.prohlizec=browser;p.stranka=page;
  await assert.rejects(p.pozvi('https://www.linkedin.com/in/alice/',async()=>{throw new Error('STOP');}),/STOP/);
  assert.equal(await page.locator('body').getAttribute('data-sent'),null);
 }finally{await browser.close();}
});
test('message fixture confirms newly added exact text',async()=>{
 const {chromium}=require('playwright');const browser=await chromium.launch({headless:true,...(process.env.POMOCNIK_TEST_BROWSER ? {channel:process.env.POMOCNIK_TEST_BROWSER} : {})});
 try{
  const page=await browser.newPage();await page.route('https://www.linkedin.com/**',r=>r.fulfill({contentType:'text/html',body:`<main><section><h1>Alice</h1><span>1st</span><a href="#message" onclick="document.querySelector('.msg-overlay-conversation-bubble').hidden=false">Message</a></section><section><a href="#other">Message</a></section></main><div class="msg-overlay-conversation-bubble" hidden><div role="textbox" contenteditable="true"></div><button onclick="let p=document.createElement('p');p.className='msg-s-event-listitem__body';p.textContent=document.querySelector('[contenteditable]').textContent;this.parentElement.append(p);document.querySelector('[contenteditable]').textContent=''">Send</button></div>`}));
  const p=new Prohlizec('unused',true);p.prohlizec=browser;p.stranka=page;
  assert.equal((await p.zprava('https://www.linkedin.com/in/alice/','Hello Alice',async()=>{})).poslano,true);
 }finally{await browser.close();}
});

test('message is blocked before reservation unless LinkedIn shows first-degree connection',async()=>{
 const {chromium}=require('playwright');const browser=await chromium.launch({headless:true,...(process.env.POMOCNIK_TEST_BROWSER?{channel:process.env.POMOCNIK_TEST_BROWSER}:{})});
 try{
  const page=await browser.newPage();await page.route('https://www.linkedin.com/**',r=>r.fulfill({contentType:'text/html',body:`<main><section><h1>Alice</h1><a href="#message">Message</a></section></main>`}));
  const p=new Prohlizec('unused',true);p.prohlizec=browser;p.stranka=page;let reserved=false;
  await assert.rejects(p.zprava('https://www.linkedin.com/in/alice/','Hello',async()=>{reserved=true;}),/spojeni 1\. stupne/);
  assert.equal(reserved,false);
 }finally{await browser.close();}
});

test('client refreshes expired session once and does not replay transport failures', async()=>{
 const {Klient}=require('./klient');const old=global.fetch;
 try{
  const c=new Klient('https://example.supabase.co','public');let calls=0,refresh=0;
  c.prihlasTokenem=async()=>{refresh++;c.token='new';return true;};
  global.fetch=async()=>{calls++;return calls===1?new Response('',{status:401}):new Response('[{"id":"a"}]',{status:200});};
  assert.equal((await c.cti('li_jobs',''))[0].id,'a');assert.equal(refresh,1);assert.equal(calls,2);
  calls=0;global.fetch=async()=>{calls++;throw new Error('lost response');};
  await assert.rejects(c.rpc('li_begin_job',{job_key:'x'}),/lost response/);assert.equal(calls,1);
 }finally{global.fetch=old;}
});
test('received reply blocks automatic message before reservation',async()=>{
 const {chromium}=require('playwright');const browser=await chromium.launch({headless:true,...(process.env.POMOCNIK_TEST_BROWSER?{channel:process.env.POMOCNIK_TEST_BROWSER}:{})});
 try{
  const page=await browser.newPage();await page.route('https://www.linkedin.com/**',r=>r.fulfill({contentType:'text/html',body:`<main><span>1st</span><button onclick="document.querySelector('.msg-overlay-conversation-bubble').hidden=false">Message</button></main><div class="msg-overlay-conversation-bubble" hidden><div class="msg-s-message-list__event"><a href="/in/alice/">Alice</a><p>Thanks</p></div><div role="textbox" contenteditable="true"></div><button>Send</button></div>`}));
  const p=new Prohlizec('unused',true);p.prohlizec=browser;p.stranka=page;let reserved=false;
  await assert.rejects(p.zprava('https://www.linkedin.com/in/alice/','Follow-up',async()=>{reserved=true;}),e=>e.replyDetected===true);
  assert.equal(reserved,false);
 }finally{await browser.close();}
});
test('direct Connect layout reserves before first click and confirms Pending',async()=>{
 const {chromium}=require('playwright');const browser=await chromium.launch({headless:true,...(process.env.POMOCNIK_TEST_BROWSER?{channel:process.env.POMOCNIK_TEST_BROWSER}:{})});
 try{
  const page=await browser.newPage();await page.route('https://www.linkedin.com/**',r=>r.fulfill({contentType:'text/html',body:`<main><button onclick="this.textContent='Pending'">Connect</button></main>`}));
  const p=new Prohlizec('unused',true);p.prohlizec=browser;p.stranka=page;let reserves=0;
  const result=await p.pozvi('https://www.linkedin.com/in/alice/',async()=>{reserves++;assert.equal(await page.getByRole('button',{name:'Connect'}).count(),1);});
  assert.equal(result.poslano,true);assert.equal(reserves,1);
 }finally{await browser.close();}
});
test('Czech Connect labels remain valid UTF-8 and reserve before send',async()=>{
 const {chromium}=require('playwright');const browser=await chromium.launch({headless:true,...(process.env.POMOCNIK_TEST_BROWSER?{channel:process.env.POMOCNIK_TEST_BROWSER}:{})});
 try{
  const page=await browser.newPage();await page.route('https://www.linkedin.com/**',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:`<meta charset="utf-8"><main><button onclick="this.textContent='Nevy\u0159\u00edzeno'">Nav\u00e1zat spojen\u00ed</button></main>`}));
  const p=new Prohlizec('unused',true);p.prohlizec=browser;p.stranka=page;let reserves=0;
  assert.equal((await p.pozvi('https://www.linkedin.com/in/alice/',async()=>{reserves++;})).poslano,true);assert.equal(reserves,1);
 }finally{await browser.close();}
});
