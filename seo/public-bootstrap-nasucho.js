/* Isolated build-input fixtures. Never writes a deployable root JSON. */
'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const api = require('../preview/seo-public');
const root = path.resolve(__dirname,'..');
const raw = JSON.parse(fs.readFileSync(path.join(root,'seo.json'),'utf8'));
function probe(publicValue, literal) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'papayai-bootstrap-'));
  try {
    fs.writeFileSync(path.join(dir,'seo.json'),JSON.stringify(raw));
    if(publicValue !== undefined) fs.writeFileSync(path.join(dir,'seo-public.json'),literal ? publicValue : JSON.stringify(publicValue));
    const code = "import pathlib,runpy,sys; ns=runpy.run_path('preview/build.py'); ns['osivo_seo_public'].__globals__['ROOT']=pathlib.Path(sys.argv[1]); print(ns['osivo_seo_public']())";
    return spawnSync('python3',['-c',code,dir],{cwd:root,encoding:'utf8',timeout:10000});
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
}
test('bootstrap uses the actual canonical public artifact before older raw crawl input',()=>{
  const value = api.project(raw); value.score=73;
  const result=probe(value); assert.equal(result.status,0,result.stderr);
  assert.equal(JSON.parse(result.stdout).score,73);
});
test('absent public artifact retains the legacy projection with unknown measurement time',()=>{
  const result=probe(undefined); assert.equal(result.status,0,result.stderr);
  assert.deepEqual(JSON.parse(result.stdout),api.sanitize(api.project(raw)));
});
test('a served public file must be canonical: private fields or invalid content fail without leaking it',()=>{
  const value=api.project(raw); value.private_note='PUBLIC_BOUNDARY_PRIVATE_SENTINEL';
  for(const input of [value,{...api.project(raw),score:101},null]) {
    const result=probe(input); assert.notEqual(result.status,0);
    assert.equal((result.stdout+result.stderr).includes('PUBLIC_BOUNDARY_PRIVATE_SENTINEL'),false);
  }
});
test('public artifact rejects malformed or oversized bytes with bounded, payload-free errors',()=>{
  for(const input of ['PUBLIC_BOUNDARY_PRIVATE_SENTINEL', ' '.repeat(131073)]) {
    const result=probe(input,true); assert.notEqual(result.status,0);
    assert.equal((result.stdout+result.stderr).includes('PUBLIC_BOUNDARY_PRIVATE_SENTINEL'),false);
  }
});
test('canonical validation does not depend on JSON object key order',()=>{
  const value=api.project(raw), reversed=Object.fromEntries(Object.entries(value).reverse());
  const result=probe(reversed); assert.equal(result.status,0,result.stderr);
  assert.deepEqual(JSON.parse(result.stdout),value);
});

test('duplicate public JSON keys cannot hide private bytes from canonical validation',()=>{
  const value=api.project(raw), canonical=JSON.stringify(value);
  const cases=[
    '{"site_id":"PUBLIC_BOUNDARY_PRIVATE_SENTINEL",'+canonical.slice(1),
    canonical.replace('"measured_pages":','"measured_pages":"PUBLIC_BOUNDARY_PRIVATE_SENTINEL","measured_pages":')
  ];
  for(const input of cases) {
    const result=probe(input,true); assert.notEqual(result.status,0);
    assert.equal((result.stdout+result.stderr).includes('PUBLIC_BOUNDARY_PRIVATE_SENTINEL'),false);
  }
});
