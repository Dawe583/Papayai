/* Build in memory. Never rewrite the immutable index/gallery under browser gates. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const SENTINEL = 'PRIVATE_PUBLIC_BOUNDARY_SENTINEL';
const raw = JSON.parse(fs.readFileSync(path.join(root, 'seo.json'), 'utf8'));
raw.private_note = SENTINEL; raw.weby[0].nalezy[0].text = SENTINEL; raw.weby[0].nalezy[0].cesta = '/' + SENTINEL;
raw.weby.push({ ...raw.weby[0], otisk: '0'.repeat(64), private_client: SENTINEL });
let artifact;
function build() {
  if (artifact) return artifact;
  const python = "import contextlib,io,json,runpy,sys; ns=runpy.run_path('preview/build.py'); raw=sys.stdin.read(); ns['osivo_seo'].__globals__['osivo_seo']=lambda:raw\nwith contextlib.redirect_stdout(io.StringIO()):\n app=ns['sestav_appku'](''); gallery=ns['sestav_galerii']('')\nsys.stdout.write(json.dumps({'app':app,'gallery':gallery}))";
  const result = spawnSync('python3', ['-c', python], { cwd: root, input: JSON.stringify(raw), encoding: 'utf8', timeout: 30000, maxBuffer: 16 * 1024 * 1024 });
  assert.equal(result.status, 0, result.stderr); artifact = JSON.parse(result.stdout); return artifact;
}
test('all built HTML excludes raw SEO private fields and unrelated sites', () => {
  for (const [name, html] of Object.entries(build())) {
    assert.equal(html.includes(SENTINEL), false, name + ' leaks unreviewed raw input');
    assert.equal(html.includes('window.Etalon.seoOsivo ='), false, name + ' embeds the raw legacy snapshot');
  }
});
test('public report is present in login, overview and SEO before private initialization', () => {
  const { app } = build();
  assert.ok(app.includes('window.Etalon.seoPublicOsivo ='));
  // D73 mounts the React shell into #papayai-vision-shell-root. Its runtime
  // hooks data-ui="vision-app-shell" and data-ui="app-content" come from the
  // bundled JS. Check those contracts directly: the old indexOf('data-view="'
  // + route + '"') landed in the CSS selector .view[data-view="prihlaseni"]
  // and sliced CSS, so the real marker was never reached.
  assert.ok(app.includes('id="papayai-vision-shell-root"'));
  assert.ok(app.includes('"data-ui":"vision-app-shell"'));
  assert.ok(app.includes('"data-ui":"app-content"'));
  for (const route of ['prihlaseni','prehled','seo']) {
    const opened = '<div class="view" data-view="' + route + '"';
    const start = app.indexOf(opened);
    assert.ok(start >= 0, route + ': view missing from build');
    const next = app.indexOf('<div class="view" data-view="', start + opened.length);
    const cast = app.slice(start, next < 0 ? undefined : next);
    // app.js:3429 and :3501 both accept these hooks. The overview root carries
    // data-public-seo-first-run; login and SEO carry the real data-public-seo
    // panel emitted by build.py:395 from the PUBLIC_SEO marker.
    const hook = route === 'prehled' ? 'data-public-seo-first-run' : 'data-public-seo';
    assert.ok(cast.includes(hook), route + ': public report marker missing from view');
  }
  assert.ok(app.includes('Website health')); assert.ok(app.includes('Measurement time not recorded'));
  assert.ok(app.indexOf('E.seoPublicFeed =') < app.indexOf('var relaceRestartuje ='));
});
test('deployment excludes raw crawl data, private tests and source while public JSON remains deployable', () => {
  const ignored = fs.readFileSync(path.join(root, '.vercelignore'), 'utf8').split(/\r?\n/).map(s => s.trim());
  for (const item of ['seo.json','seo/','scratchpad/','supabase/','tasks/','.prime/','fix_nacti.py','.graphifyignore']) assert.ok(ignored.includes(item), item);
  assert.equal(ignored.includes('seo-public.json'), false);
});

test('legacy crawl cards subscribe to the public read model and never fetch raw seo.json', async () => {
  const vm = require('node:vm'); const model = require('../preview/seo-public');
  const source = fs.readFileSync(path.join(root, 'preview/app.js'), 'utf8');
  const start = source.indexOf('  function seoNacti() {');
  const end = source.indexOf('  /** Až na volnoběh', start);
  assert.ok(start > 0 && end > start);
  const clean = model.project(JSON.parse(fs.readFileSync(path.join(root, 'seo.json'), 'utf8')));
  const requests = [], subscriptions = [];
  const fetch = async url => { requests.push(url); return {ok:true,headers:{get:()=>null},json:async()=>({})}; };
  const context = { window: {fetch, Etalon: {seoPublic:model,seoPublicFeed:{get:()=>({snapshot:clean}),subscribe:fn=>subscriptions.push(fn)}}},
    seo:null,seoBezi:false,seoZivy:false,seoVerejnePripojeno:false,aktualni:'seo',fetch,prekresli(){},
    location:{protocol:'https:'},navigator:{onLine:true},setTimeout:()=>0,clearTimeout(){},
    SEO_KDE:'/seo.json',SEO_BAJTU:131072,ZVENKU_CEKANI:8000,seoZpracuj:()=>({kdy:''}) };
  vm.createContext(context); vm.runInContext(source.slice(start,end)+'\nseoNacti();seoNacti();',context);
  assert.deepEqual(requests,[]); assert.equal(subscriptions.length,1);
  assert.equal(context.seo.weby[0].skore,clean.score);
});
