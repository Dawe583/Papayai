import { readFileSync } from 'fs';
const d = JSON.parse(readFileSync('.ua/tmp/arch-input.json', 'utf8'));
const { flnodes, imports, edges } = d;
function pathOf(n) { return n.filePath || n.id.replace(/^[^:]+:/, '').split(':')[0]; }

// src/data breakdown: tests vs non-tests
const dataNodes = flnodes.filter(n => pathOf(n).startsWith('src/data/'));
const tests = dataNodes.filter(n => /\.test\.(js|jsx)$/.test(pathOf(n)));
const nonTests = dataNodes.filter(n => !/\.test\.(js|jsx)$/.test(pathOf(n)));
console.log(`src/data: total=${dataNodes.length} tests=${tests.length} non-tests=${nonTests.length}`);

// schema nodes - what are they?
console.log('\n=== SCHEMA NODES ===');
for (const n of flnodes.filter(n => n.type === 'schema')) {
  console.log(`${n.id}  summary=${(n.summary||'').slice(0,80)}`);
}

// src top-level files
console.log('\n=== src/ TOP-LEVEL FILES ===');
for (const n of flnodes.filter(n => /^src\/[^/]+$/.test(pathOf(n)))) {
  console.log(`${n.type}: ${n.id}  ${(n.summary||'').slice(0,70)}`);
}

// supabase/functions breakdown
console.log('\n=== supabase/functions ===');
for (const n of flnodes.filter(n => pathOf(n).startsWith('supabase/functions'))) {
  console.log(`${n.type}: ${n.id}`);
}

// supabase/tests breakdown
console.log('\n=== supabase/tests ===');
for (const n of flnodes.filter(n => pathOf(n).startsWith('supabase/tests'))) {
  console.log(`${n.type}: ${n.id}`);
}

// sync-related files in src/data
console.log('\n=== src/data sync-related (supabase/sync keywords) ===');
for (const n of nonTests) {
  if (/sync|supabase/i.test(pathOf(n))) console.log(`${n.type}: ${n.id}  ${(n.summary||'').slice(0,80)}`);
}

// what does src/data non-test import from supabase functions or migrations?
// check edges from src/data to table nodes
console.log('\n=== edges file->table or ->schema types (non-migrates) ===');
const misc = edges.filter(e => !['contains','exports','imports','calls','tested_by','depends_on','migrates','documents','configures','deploys'].includes(e.type));
console.log('other edge count:', misc.length);

// what references table nodes?
const tblRefs = edges.filter(e => e.target.startsWith('table:') && e.type !== 'migrates');
console.log('edges targeting table nodes (non-migrates):', tblRefs.length);
for (const e of tblRefs.slice(0,10)) console.log(`  ${e.type}: ${e.source} -> ${e.target}`);

// imports between src/data files and migrations?
const d2m = imports.filter(e => e.target.includes('migrations'));
console.log('imports targeting migrations:', d2m.length);

// sql files in src/data?
const sqlish = flnodes.filter(n => /\.sql/.test(pathOf(n)) && !pathOf(n).startsWith('supabase'));
console.log('\nsql files outside supabase/:');
for (const n of sqlish) console.log(`  ${n.id}`);

// prototypes
console.log('\n=== prototypes ===');
for (const n of flnodes.filter(n => pathOf(n).startsWith('prototypes'))) console.log(`${n.type}: ${n.id} ${(n.summary||'').slice(0,60)}`);

// public + graphify + tasks + docs/examples
console.log('\n=== misc dirs ===');
for (const n of flnodes.filter(n => /^(public|graphify-out|tasks|docs|\.github)/.test(pathOf(n)))) {
  console.log(`${n.type}: ${n.id}`);
}
