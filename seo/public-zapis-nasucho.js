/* SEO02/03: synthetic crawl responses and tmp-only atomic publication. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { sber } = require('./sber');
const scoring = require('./hodnoceni');
const projection = require('../preview/seo-public');
const publisherPath = path.join(__dirname, 'public-zapis.js');
const publisher = fs.existsSync(publisherPath) ? require(publisherPath) : {};
const baseline = JSON.parse(fs.readFileSync(path.join(__dirname, '../seo.json'), 'utf8'));
const T1 = '2026-09-21T04:17:00.000Z', T2 = '2026-09-22T04:17:00.000Z';
function metadata(report, time = T1, run = '123.1', version = '1.0.0') {
  return { schema_version: 1, method: 'static-html-audit', method_version: version,
    run_id: run, source_commit: 'a'.repeat(40),
    report_sha256: crypto.createHash('sha256').update(JSON.stringify(report)).digest('hex'),
    weby: report.weby.map(w => ({ otisk: w.otisk, measured_at: time,
      successful: w.stav === 'ok' && w.stranek > 0, measured_pages: w.stranek,
      failed_pages: 0, discovered_pages: null })) };
}
function build(report, meta, previous = null, options) {
  assert.equal(typeof publisher.projectRun, 'function', 'measurement-aware projection is missing');
  return publisher.projectRun(report, meta, previous, options);
}
function temporary(run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'papayai-public-'));
  try { return run(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
function inputs(dir, report = baseline, meta = metadata(report)) {
  const input = path.join(dir, 'navrh.json'), sidecar = path.join(dir, 'navrh.mereni.json'), output = path.join(dir, 'public.json');
  fs.writeFileSync(input, JSON.stringify(report)); fs.writeFileSync(sidecar, JSON.stringify(meta));
  return { input, metadata: sidecar, output };
}
test('crawler records actual completion clock, not legacy content date', async () => {
  let requests = 0;
  const extract = await sber({ weby: [{hostname:'www.dsak.tech',url:'https://www.dsak.tech/'}],
    dnes: new Date('2026-09-01T00:00:00Z'), now: () => new Date(T1), run_id:'123.1', source_commit:'a'.repeat(40),
    spi: async () => {}, stahni: async url => { requests++; const home = new URL(url).pathname === '/';
      return new Response(home ? '<html><head><title>Stranka</title></head><body><h1>Nadpis</h1><p>Obsah stranky</p></body></html>' : '', {status:home?200:404,headers:{'content-type':home?'text/html':'text/plain'}}); } });
  assert.ok(requests > 0);
  assert.equal(extract.mereni.run_id, '123.1');
  assert.equal(extract.weby[0].mereni.measured_at, T1);
  assert.equal(extract.weby[0].mereni.successful, true);
  const report = scoring.ohodnot(extract, null);
  assert.equal(report.mereni, undefined, 'legacy schema stays unchanged');
  const sidecar = scoring.mereniProNavrh(extract, report);
  assert.equal(sidecar.report_sha256, metadata(report).report_sha256);
  assert.equal(sidecar.weby[0].measured_at, T1);
});
test('first actual success adds one real history point and trace only', () => {
  const report=structuredClone(baseline); report.private_note='DO_NOT_PUBLISH';
  report.weby[0].private_note='DO_NOT_PUBLISH';
  const out=build(report, metadata(report));
  assert.equal(out.measured_at,T1); assert.equal(out.last_success_at,T1);
  assert.equal(out.method_version,'1.0.0'); assert.equal(out.run_id,'123.1');
  assert.equal(out.source_commit,'a'.repeat(40)); assert.equal(out.last_changed_at,T1);
  assert.equal(out.history.length,1); assert.equal(out.history[0].measured_at,T1);
  assert.equal(JSON.stringify(out).includes('DO_NOT_PUBLISH'),false);
  assert.deepEqual(projection.sanitize(out),out);
});
test('unchanged content advances measurement heartbeat but not last_changed_at', () => {
  const first=build(baseline,metadata(baseline));
  const second=build(baseline,metadata(baseline,T2,'124.1'),first);
  assert.equal(second.measured_at,T2); assert.equal(second.last_success_at,T2);
  assert.equal(second.last_changed_at,T1); assert.equal(second.history.length,2);
  assert.deepEqual(second.categories,first.categories); assert.deepEqual(second.findings,first.findings);
  assert.equal(second.score,first.score);
});
test('same run replay is idempotent and contradictory replay is rejected', () => {
  const meta=metadata(baseline), first=build(baseline,meta);
  assert.deepEqual(build(baseline,meta,first),first);
  const changed=structuredClone(baseline); changed.weby[0].skore = changed.weby[0].skore === 100 ? 99 : 100;
  assert.throws(()=>build(changed,metadata(changed),first));
});
test('zero HTML pages cannot create a successful score or history', () => {
  const report=structuredClone(baseline); report.weby[0].stranek=0;
  const out=build(report,metadata(report));
  assert.equal(out.state,'unavailable'); assert.equal(out.score,null);
  assert.equal(out.last_success_at,null); assert.equal(out.history.length,0);
  assert.equal(out.measured_at,T1);
});
test('failed attempt retains the last actual success without an invented score', () => {
  const first=build(baseline,metadata(baseline)); const report=structuredClone(baseline); report.weby[0].stav='chybi'; report.weby[0].stranek=0;
  const next=build(report,metadata(report,T2,'124.1'),first);
  assert.equal(next.state,'unavailable'); assert.equal(next.measured_at,T2);
  assert.equal(next.last_success_at,T1); assert.deepEqual(next.history,first.history);
  assert.equal(next.score,null);
});
test('legacy timestamps remain unknown and historical minule never invents a point', () => {
  const out=build(baseline,null,null,{legacy:true});
  assert.equal(out.measured_at,null); assert.equal(out.last_success_at,null);
  assert.equal(out.run_id,null); assert.equal(out.source_commit,null); assert.equal(out.last_changed_at,null);
  assert.deepEqual(out.history,[]);
  const actual=build(baseline,metadata(baseline),out); assert.equal(actual.history.length,1);
  assert.throws(()=>build(baseline,null));
  assert.throws(()=>build(baseline,null,actual,{legacy:true}));
});
test('future and older measurements, stale sidecars and malformed provenance fail closed', () => {
  const first=build(baseline,metadata(baseline));
  for(const mutate of [m=>m.weby[0].measured_at='2999-01-01T00:00:00.000Z',m=>m.weby[0].measured_at='2026-01-01T00:00:00.000Z',
    m=>m.report_sha256='0'.repeat(64),m=>m.run_id='invalid run id',m=>m.source_commit='not-a-sha',
    m=>m.weby[0].measured_pages=49,m=>m.weby.push(m.weby[0])]) {
    const meta=metadata(baseline,T2,'124.1');mutate(meta);assert.throws(()=>build(baseline,meta,first));
  }
});
test('method changes start a new comparable series; saved rows are bounded', () => {
  const first=build(baseline,metadata(baseline));
  const changed=build(baseline,metadata(baseline,T2,'124.1','2.0.0'),first);
  assert.equal(changed.history.length,1);assert.equal(changed.history[0].method_version,'2.0.0');
  let previous=null;
  for(let i=0;i<60;i++) {
    const time=new Date(Date.parse('2026-06-01T00:00:00.000Z')+i*86400000).toISOString();
    previous=build(baseline,metadata(baseline,time,String(1000+i)+'.1'),previous);
  }
  assert.equal(previous.history.length,52);
});
test('atomic file is sanitized, readable before rename, and failed rename keeps old bytes', () => temporary(dir=>{
  assert.equal(typeof publisher.publish,'function','atomic publisher is missing');
  const options=inputs(dir); const beforeRename=fs.renameSync;
  let checked=false;
  fs.renameSync=function(from,to){ assert.equal(fs.statSync(from).mode&0o777,0o644); assert.ok(projection.sanitize(JSON.parse(fs.readFileSync(from,'utf8'))));checked=true;return beforeRename(from,to); };
  try {publisher.publish(options);} finally {fs.renameSync=beforeRename;}
  assert.equal(checked,true); const old=fs.readFileSync(options.output,'utf8');
  fs.writeFileSync(options.metadata,JSON.stringify(metadata(baseline,T2,'124.1')));
  fs.renameSync=()=>{throw Error('TEST_RENAME_FAILURE');};
  try {assert.throws(()=>publisher.publish(options));} finally {fs.renameSync=beforeRename;}
  assert.equal(fs.readFileSync(options.output,'utf8'),old);
  assert.equal(fs.readdirSync(dir).some(name=>name.includes('.tmp-')),false);
}));
test('CLI uses explicit tmp paths, validates before replacing, and never builds the app',()=>temporary(dir=>{
  const options=inputs(dir);
  const args=[publisherPath,'--input',options.input,'--metadata',options.metadata,'--output',options.output];
  const result=spawnSync(process.execPath,args,{encoding:'utf8'}); assert.equal(result.status,0,result.stderr);
  const old=fs.readFileSync(options.output,'utf8');
  fs.writeFileSync(options.metadata,'{}');
  const invalid=spawnSync(process.execPath,args,{encoding:'utf8'});assert.notEqual(invalid.status,0);
  assert.equal(fs.readFileSync(options.output,'utf8'),old);
}));

test('CI publishes fresh arithmetic metadata without model or app build activation', () => {
  const workflow = fs.readFileSync(path.join(__dirname, '../.github/workflows/seo.yml'), 'utf8');
  assert.doesNotMatch(workflow, /OPENROUTER|ANTHROPIC|prime-agent|seo\/posud\.js|preview\/build\.py/);
  assert.match(workflow, /node seo\/public-zapis\.js --input seo\/data\/navrh\.json --metadata seo\/data\/navrh\.mereni\.json --output seo-public\.json/);
  assert.match(workflow, /git add seo\.json seo-public\.json/);
  assert.match(workflow, /navrh\.mereni\.json/);
  assert.match(workflow, /62934141\+Dawe583@users\.noreply\.github\.com/);
});

test('new content changes last_changed_at while zero-page legacy remains unavailable', () => {
  const first=build(baseline,metadata(baseline)); const changed=structuredClone(baseline);
  changed.weby[0].skore=changed.weby[0].skore === 100 ? 99 : 100;
  assert.equal(build(changed,metadata(changed,T2,'124.1'),first).last_changed_at,T2);
  changed.weby[0].stranek=0;
  assert.equal(build(changed,null,null,{legacy:true}).state,'unavailable');
});
test('crawl page budget and explicit modern provenance are validated',()=>{
  for(const mutate of [m=>delete m.run_id,m=>delete m.source_commit,m=>m.weby[0].failed_pages=50]) {
    const meta=metadata(baseline);mutate(meta);assert.throws(()=>build(baseline,meta));
  }
});
test('file fsync failure preserves old bytes; directory fsync follows readable rename',()=>temporary(dir=>{
  const options=inputs(dir); publisher.publish(options);const old=fs.readFileSync(options.output,'utf8');
  fs.writeFileSync(options.metadata,JSON.stringify(metadata(baseline,T2,'124.1')));
  const originalSync=fs.fsyncSync,originalRename=fs.renameSync;let syncedFile=false,syncedDirectory=false,renamed=false;
  fs.fsyncSync=()=>{throw Error('TEST_FSYNC_FAILURE');};
  try{assert.throws(()=>publisher.publish(options));}finally{fs.fsyncSync=originalSync;}
  assert.equal(fs.readFileSync(options.output,'utf8'),old);
  fs.fsyncSync=fd=>{if(fs.fstatSync(fd).isDirectory()){assert.equal(renamed,true);syncedDirectory=true;}else{syncedFile=true;}return originalSync(fd);};
  fs.renameSync=(from,to)=>{assert.equal(syncedFile,true);assert.equal(fs.statSync(from).mode&0o777,0o644);const result=originalRename(from,to);renamed=true;return result;};
  try{publisher.publish(options);}finally{fs.fsyncSync=originalSync;fs.renameSync=originalRename;}
  assert.equal(syncedDirectory,true);assert.equal(fs.readdirSync(dir).some(name=>name.includes('.tmp-')),false);
}));
test('legacy writer content dedupe does not suppress a real public heartbeat',()=>temporary(dir=>{
  const options=inputs(dir),legacy=path.join(dir,'legacy.json');
  const command=()=>spawnSync(process.execPath,[path.join(__dirname,'zapis.js'),options.input],{env:{...process.env,SEO_CIL:legacy},encoding:'utf8'});
  assert.equal(command().status,0);publisher.publish(options);const oldLegacy=fs.readFileSync(legacy,'utf8');
  fs.writeFileSync(options.metadata,JSON.stringify(metadata(baseline,T2,'124.1')));
  assert.equal(command().status,0);assert.equal(fs.readFileSync(legacy,'utf8'),oldLegacy);
  const updated=publisher.publish(options);assert.equal(updated.changed,true);assert.equal(updated.document.last_success_at,T2);
  const unchanged=publisher.publish(options);assert.equal(unchanged.changed,false);
}));

test('failed homepage attempt is counted, robots block is not a failed fetch', async () => {
  const options={weby:[{hostname:'www.dsak.tech',url:'https://www.dsak.tech/'}],dnes:new Date(T1),now:()=>new Date(T1),spi:async()=>{}};
  const failed=await sber({...options,stahni:async()=>{throw Error('offline fixture');}});
  assert.equal(failed.weby[0].mereni.successful,false);assert.equal(failed.weby[0].mereni.failed_pages,1);
  const blocked=await sber({...options,stahni:async()=>new Response('User-agent: *'+String.fromCharCode(10)+'Disallow: /',{status:200,headers:{'content-type':'text/plain'}})});
  assert.equal(blocked.weby[0].stav,'zakazano');assert.equal(blocked.weby[0].mereni.successful,false);
  assert.equal(blocked.weby[0].mereni.failed_pages,0);
});


test('healthy internal redirect is skipped coverage, not a failed page; errors remain failures', async () => {
  for (const target of ['ok', 'error', 'loop']) {
    const extract = await sber({
      weby: [{ hostname: 'www.dsak.tech', url: 'https://www.dsak.tech/' }],
      dnes: new Date(T1), now: () => new Date(T1), spi: async () => {},
      stahni: async input => {
        const url = new URL(input);
        if (url.protocol === 'http:') return new Response('', { status: 301, headers: { location: 'https://www.dsak.tech/' } });
        if (url.pathname === '/') return new Response('<html><title>Stranka</title><h1>Nadpis</h1><a href="/old">Odkaz</a></html>',
          { status: 200, headers: { 'content-type': 'text/html' } });
        if (url.pathname === '/old') return new Response('', { status: 301, headers: { location: '/target' } });
        if (url.pathname === '/target') {
          if (target === 'loop') return new Response('', { status: 301, headers: { location: '/old' } });
          return new Response('<html><title>Stranka</title><h1>Nadpis</h1></html>',
            { status: target === 'ok' ? 200 : 503, headers: { 'content-type': 'text/html' } });
        }
        return new Response('', { status: 404, headers: { 'content-type': 'text/plain' } });
      },
    });
    const web = extract.weby[0], report = scoring.ohodnot(extract, null);
    const result = build(report, scoring.mereniProNavrh(extract, report));
    assert.equal(web.mereni.measured_pages, target === 'ok' ? 2 : 1, target);
    assert.equal(web.mereni.failed_pages, target === 'ok' ? 0 : target === 'error' ? 2 : 1, target);
    assert.equal(web.mereni.discovered_pages, null, 'skipped redirect must not invent total coverage');
    assert.deepEqual(result.coverage, { measured_pages: web.mereni.measured_pages, failed_pages: web.mereni.failed_pages, discovered_pages: null });
    assert(web.stranky.length <= 50, 'crawl page budget remains bounded');
  }
});
