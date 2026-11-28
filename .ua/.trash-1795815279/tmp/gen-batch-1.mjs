import fs from 'fs';
import path from 'path';

const root = '/Users/dawe/Developer/Claude-Projects/Papayai';
const ua = root + '/.ua';

const d = JSON.parse(fs.readFileSync(ua + '/tmp/ua-file-extract-results-1.json', 'utf8'));
const batches = JSON.parse(fs.readFileSync(ua + '/intermediate/batches.json', 'utf8'));
const batch = batches.batches.find(b => b.batchIndex === 1);
const files = batch.files;
const results = new Map(d.results.map(r => [r.path, r]));

function parseCreateTables(content) {
  const re = /create\s+table\s+(?:if\s+not\s+exists\s+)?((?:public\s*\.\s*)?[a-zA-Z_][\w]*)\s*\(([^)]*)\)/gis;
  const out = [];
  let m;
  while ((m = re.exec(content))) {
    const name = m[1].split('.').pop().trim();
    const cols = [...m[2].matchAll(/^\s*"?([a-zA-Z_][\w]*)"?\s/gm)].map(x => x[1]);
    out.push({ name, cols });
  }
  return out;
}

const complexity = (lines) => lines < 50 ? 'simple' : lines <= 200 ? 'moderate' : 'complex';

const nodes = [];
const edges = [];

for (const f of files) {
  const r = results.get(f.path);
  if (!r) continue;
  const content = fs.readFileSync(path.join(root, f.path), 'utf8');
  const tables = parseCreateTables(content);
  const defs = r.definitions || [];
  const nTables = defs.filter(x => x.kind === 'table').length;
  const nIndexes = defs.filter(x => x.kind === 'index').length;
  const names = tables.map(t => t.name);
  const summary = `SQL migration for ${f.path} (` +
    `${r.nonEmptyLines} non-empty lines). ` +
    (names.length
      ? `Defines tables: ${names.slice(0, 5).join(', ')}${names.length > 5 ? ', …' : ''}.` +
        (nTables ? ` (${nTables} table, ${nIndexes} index definitions extracted.)` : '')
      : `No CREATE TABLE statements (ALTER/RLS/data-change only); extractor found ${nTables} table, ${nIndexes} index definitions.`);

  nodes.push({
    id: `table:${f.path}`,
    type: 'table',
    name: f.path.split('/').pop(),
    filePath: f.path,
    summary,
    tags: ['migration', 'database', 'sql'],
    complexity: complexity(r.nonEmptyLines),
  });

  const seen = new Set();
  for (const t of tables) {
    if (seen.has(t.name)) continue;
    seen.add(t.name);
    const tId = `table:${f.path}:${t.name}`;
    nodes.push({
      id: tId,
      type: 'table',
      name: t.name,
      filePath: f.path,
      summary: `SQL table \`${t.name}\` defined by migration ${f.path}` +
        (t.cols.length ? ` (columns: ${t.cols.slice(0, 8).join(', ')}${t.cols.length > 8 ? ', …' : ''}).` : '.'),
      tags: ['database', 'table', 'sql'],
      complexity: 'simple',
    });
    edges.push({
      source: `table:${f.path}`,
      target: tId,
      type: 'migrates',
      direction: 'forward',
      weight: 0.7,
    });
  }
}

// Step B/C: split if >60 nodes or >120 edges
const nodeCount = nodes.length;
const edgeCount = edges.length;
let parts = 1;
if (nodeCount > 60 || edgeCount > 120) {
  parts = Math.ceil(Math.max(nodeCount / 60, edgeCount / 120));
}
const chunkSize = Math.ceil(files.length / parts);
const sortedFiles = [...files].sort((a, b) => a.path.localeCompare(b.path));

const groupFiles = [];
for (let i = 0; i < sortedFiles.length; i += chunkSize) groupFiles.push(sortedFiles.slice(i, i + chunkSize));

const written = [];
for (let k = 1; k <= parts; k++) {
  const fileSet = new Set(groupFiles[k - 1].map(f => f.path));
  const partNodes = nodes.filter(n => n.filePath && fileSet.has(n.filePath));
  // Step C: edges whose source is in this part's nodes
  const ids = new Set(partNodes.map(n => n.id));
  const partEdges = edges.filter(e => ids.has(e.source));
  // Step E self-validate: every edge source/target exists in part nodes
  const bad = partEdges.filter(e => !ids.has(e.source) || !ids.has(e.target));
  const fn = `batch-1${parts > 1 ? `-part-${k}` : ''}.json`;
  fs.writeFileSync(ua + '/intermediate/' + fn, JSON.stringify({ nodes: partNodes, edges: partEdges }, null, 2));
  written.push({ file: fn, nodes: partNodes.length, edges: partEdges.length, files: fileSet.size, bad });
}

const extractorTableSum = files.reduce((s, f) => s + (results.get(f.path)?.definitions?.filter(x => x.kind === 'table').length || 0), 0);
console.log(JSON.stringify({
  files: files.length,
  extractorTableDefs: extractorTableSum,
  parsedCreateTables: edges.length,
  nodes: nodeCount,
  edges: edgeCount,
  parts,
  written: written.map(w => ({ file: w.file, nodes: w.nodes, edges: w.edges, files: w.files, bad: w.bad.length }))
}, null, 2));
