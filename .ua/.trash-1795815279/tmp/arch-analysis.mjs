import { readFileSync, writeFileSync } from 'fs';

const d = JSON.parse(readFileSync('.ua/tmp/arch-input.json', 'utf8'));
const { flnodes, imports, edges } = d;

// helper: file path of a node id like file:src/foo.js or table:...
function pathOf(n) {
  return n.filePath || n.id.replace(/^[^:]+:/, '').split(':')[0];
}

// 1. Directory grouping: top-level dir after common prefix
function dirGroup(p) {
  const parts = p.split('/');
  if (parts.length === 1) return '(root)';
  // collapse first two levels for common deep dirs
  return parts.slice(0, Math.min(2, parts.length - 1)).join('/');
}
function topDir(p) {
  const parts = p.split('/');
  if (parts.length === 1) return '(root)';
  return parts[0];
}

const groups = {};
for (const n of flnodes) {
  const p = pathOf(n);
  const g = dirGroup(p);
  (groups[g] ??= []).push(n);
}

console.log('=== DIRECTORY GROUPS (top-2-level) ===');
for (const [g, ns] of Object.entries(groups).sort((a,b) => b[1].length - a[1].length)) {
  const tcount = {};
  for (const n of ns) tcount[n.type] = (tcount[n.type]||0)+1;
  console.log(`${g}: ${ns.length} nodes  types=${JSON.stringify(tcount)}`);
}

console.log('\n=== NODE TYPE GROUPING ===');
const byType = {};
for (const n of flnodes) (byType[n.type] ??= []).push(n);
for (const [t, ns] of Object.entries(byType)) {
  console.log(`${t}: ${ns.length}`);
  // sample paths
  const paths = ns.slice(0, 5).map(n => pathOf(n));
  console.log(`  sample: ${paths.join(', ')}`);
}

// 2. Import adjacency: fan-in/fan-out per file, aggregated per dir group
const fileFanOut = {}, fileFanIn = {};
const impEdges = imports; // already import edges
for (const e of impEdges) {
  fileFanOut[e.source] = (fileFanOut[e.source]||0)+1;
  fileFanIn[e.target] = (fileFanIn[e.target]||0)+1;
}

console.log('\n=== TOP FAN-IN FILES (imported by many) ===');
const fi = Object.entries(fileFanIn).sort((a,b)=>b[1]-a[1]).slice(0,20);
for (const [f, c] of fi) console.log(`${c} <- ${f}`);

console.log('\n=== TOP FAN-OUT FILES (imports many) ===');
const fo = Object.entries(fileFanOut).sort((a,b)=>b[1]-a[1]).slice(0,15);
for (const [f, c] of fo) console.log(`${c} -> ${f}`);

// 3. Directory-level import matrix
const idGroup = {};
for (const n of flnodes) idGroup[n.id] = dirGroup(pathOf(n));
const dirMatrix = {};
for (const e of impEdges) {
  const gs = idGroup[e.source], gt = idGroup[e.target];
  if (!gs || !gt || gs === gt) continue;
  const key = `${gs} -> ${gt}`;
  dirMatrix[key] = (dirMatrix[key]||0)+1;
}
console.log('\n=== DIRECTORY IMPORT MATRIX (cross-group) ===');
for (const [k, c] of Object.entries(dirMatrix).sort((a,b)=>b[1]-a[1]).slice(0,30)) {
  console.log(`${c}\t${k}`);
}

// 4. Cross-category dependency counts by edge type between node-type groups
console.log('\n=== CROSS-CATEGORY EDGE COUNTS (non-import edge types) ===');
const catEdges = {};
for (const e of edges) {
  if (['contains','exports','imports','calls'].includes(e.type)) continue;
  const key = `${e.type}`;
  (catEdges[key] ??= []).push(e);
}
for (const [t, es] of Object.entries(catEdges)) {
  console.log(`-- ${t}: ${es.length}`);
  for (const e of es.slice(0, 12)) {
    console.log(`   ${e.source} -> ${e.target}`);
  }
}

// 5. calls edges - who calls whom (function-level mostly), but look at file-level callers
console.log('\n=== CALLS edges sample ===');
const callEdges = edges.filter(e => e.type === 'calls');
for (const e of callEdges.slice(0, 10)) console.log(`   ${e.source} -> ${e.target}`);

// root-level files
console.log('\n=== ROOT-LEVEL FILES ===');
for (const n of flnodes.filter(n => topDir(pathOf(n)) === '(root)')) {
  console.log(`${n.type}: ${pathOf(n)}`);
}
