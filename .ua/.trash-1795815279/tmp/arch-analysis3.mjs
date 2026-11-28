import { readFileSync } from 'fs';
const d = JSON.parse(readFileSync('.ua/tmp/arch-input.json', 'utf8'));
const { flnodes, imports } = d;
function pathOf(n) { return n.filePath || n.id.replace(/^[^:]+:/, '').split(':')[0]; }

// all src/data non-test files
const dataFiles = flnodes.filter(n => pathOf(n).startsWith('src/data/') && n.type === 'file' && !/\.test\.(js|jsx)$/.test(pathOf(n)));
console.log('=== src/data non-test files (' + dataFiles.length + ') ===');
for (const n of dataFiles) console.log(`  ${pathOf(n).replace('src/data/','')}  — ${(n.summary||'').slice(0,75)}`);

// what imports supabaseSync / supabase-client-ish
console.log('\n=== importers of supabaseSync.js / supabaseClient ===');
for (const e of imports.filter(e => /supabase/i.test(e.target))) console.log(`  ${e.source} -> ${e.target}`);

// sync edges: what does supabaseSync import
console.log('\n=== supabaseSync imports ===');
for (const e of imports.filter(e => e.source === 'file:src/data/supabaseSync.js')) console.log(`  -> ${e.target}`);

// styles files
console.log('\n=== src/styles ===');
for (const n of flnodes.filter(n => pathOf(n).startsWith('src/styles'))) console.log(`  ${n.id}`);

// migrations file names list
console.log('\n=== migration files ===');
const mig = flnodes.filter(n => pathOf(n).startsWith('supabase/migrations') && n.type === 'file');
console.log('count:', mig.length);
for (const n of mig.slice(0, 8)) console.log(`  ${pathOf(n)}`);

// views list
console.log('\n=== views ===');
for (const n of flnodes.filter(n => pathOf(n).startsWith('src/views'))) console.log(`  ${pathOf(n)}`);

// theme.test.js importer? check src/themeData/test edge
console.log('\n=== tests in src root ===');
for (const n of flnodes.filter(n => /^src\/[^/]*test/.test(pathOf(n)))) console.log(`  ${n.id}`);

// check duplicates: any dup ids in flnodes?
const ids = flnodes.map(n => n.id);
const dupes = ids.filter((x, i) => ids.indexOf(x) !== i);
console.log('\nduplicate ids:', dupes.length ? [...new Set(dupes)] : 'none');
console.log('total flnodes:', ids.length, 'unique:', new Set(ids).size);

// list all filePaths for root-level src files and check coverage expectations
const testFiles = flnodes.filter(n => /test/i.test(pathOf(n)));
console.log('\n=== all test-ish files (' + testFiles.length + ') ===');
const buckets = {};
for (const n of testFiles) {
  const p = pathOf(n);
  const top = p.split('/').slice(0,2).join('/');
  buckets[top] = (buckets[top]||0)+1;
}
console.log(buckets);
