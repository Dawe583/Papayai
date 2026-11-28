#!/usr/bin/env node
// Structural analysis of an architecture-analyzer input file (Phase 1 of the contract).
// Computes directory groups, node-type groups, import adjacency, cross-category
// edges, inter/intra group import density, pattern matches, deployment topology,
// data pipeline, doc coverage and dependency direction from the file graph.
// Usage: node ua-arch-analyze.js <input.json> <output.json>

const fs = require('fs');
const path = require('path');

function fail(msg) { process.stderr.write('ua-arch-analyze: ' + msg + '\n'); process.exit(1); }

const args = process.argv.slice(2);
if (args.length < 2) fail('usage: node ua-arch-analyze.js <input> <output>');
const inputPath = args[0], outputPath = args[1];

let input;
try { input = JSON.parse(fs.readFileSync(inputPath, 'utf8')); }
catch (e) { fail('cannot read input: ' + e.message); }

const fileNodes = Array.isArray(input.fileNodes) ? input.fileNodes : [];
const importEdges = Array.isArray(input.importEdges) ? input.importEdges : [];
const allEdges = Array.isArray(input.allEdges) ? input.allEdges : [];

const nodeById = new Map(fileNodes.map(n => [n.id, n]));
const fileIds = new Set(fileNodes.map(n => n.id));

// ---------- A. Directory grouping ----------
function dirSegment(p) { return (p || '').split('/')[0] || ''; }
function pathSegments(p) { return (p || '').split('/').filter(Boolean); }

const allPaths = fileNodes.map(n => n.filePath || n.path || n.id).filter(Boolean);
// common prefix: split into segments and find common leading segments across all
const splitSegs = allPaths.map(pathSegments);
let common = 0;
if (splitSegs.length > 0) {
  const first = splitSegs[0];
  outer: for (let i = 0; i < first.length; i++) {
    for (let j = 1; j < splitSegs.length; j++) {
      if (splitSegs[j][i] !== first[i]) break outer;
    }
    common++;
  }
  // don't treat a lone filename as a prefix
  if (common === first.length && common > 0 && splitSegs.length > 1) {
    // common is the full first path; if others are shorter it's fine, keep as is
  }
}
const prefix = common > 0 ? splitSegs[0].slice(0, common).join('/') + '/' : '';

function groupOf(p) {
  const segs = pathSegments(p);
  if (segs.length === 0) return '(root)';
  // after common prefix: first remaining segment
  const rest = segs.slice(common);
  if (rest.length === 0) return '(root)';
  if (rest.length === 1) return '(root)'; // file at top level after prefix
  return rest[0];
}

const directoryGroups = {};
for (const n of fileNodes) {
  const g = groupOf(n.filePath || n.path || n.id);
  (directoryGroups[g] = directoryGroups[g] || []).push(n.id);
}

// flat structure fallback: if every file sits directly in the prefix dir, group by extension pattern
const flat = Object.keys(directoryGroups).every(k => k === '(root)') || directoryGroups['(root)'] && Object.keys(directoryGroups).length <= 1;
if (Object.keys(directoryGroups).length <= 1 && fileNodes.length > 0) {
  // re-group by extension/name pattern
  const re = {};
  for (const n of fileNodes) {
    const p = n.filePath || n.path || n.id;
    const name = pathSegments(p).pop() || '';
    let label = 'other';
    if (/\.test\.[^.]+$/.test(name) || /\.spec\.[^.]+$/.test(name)) label = 'test';
    else if (/\.config\.[^.]+$/.test(name) || /\.config$/.test(name)) label = 'config';
    else if (/^index\.[^.]+$/.test(name)) label = 'entry';
    else if (/\.d\.ts$/.test(name)) label = 'types';
    else if (/\.sql$/.test(name)) label = 'data';
    else if (/\.md$/.test(name)) label = 'documentation';
    else if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(name)) label = 'code';
    else label = 'other';
    (re[label] = re[label] || []).push(n.id);
  }
  // only override when there is real structure signal (multiple distinct labels)
  if (Object.keys(re).length > 1) {
    for (const k of Object.keys(directoryGroups)) delete directoryGroups[k];
    Object.assign(directoryGroups, re);
  }
}

// ---------- B. Node type grouping ----------
const nodeTypeGroups = {};
for (const n of fileNodes) {
  (nodeTypeGroups[n.type] = nodeTypeGroups[n.type] || []).push(n.id);
}

// ---------- C. Import adjacency ----------
const importByPair = new Map(); // "from->to"
const fileImports = new Map();   // id -> Set(ids)
const fileImportedBy = new Map(); // id -> Set(ids)
const importEdgesWithMissing = [];
for (const e of importEdges) {
  if (!fileIds.has(e.source) || !fileIds.has(e.target)) { importEdgesWithMissing.push(e); continue; }
  const key = e.source + '->' + e.target;
  importByPair.set(key, (importByPair.get(key) || 0) + 1);
  if (!fileImports.has(e.source)) fileImports.set(e.source, new Set());
  fileImports.get(e.source).add(e.target);
  if (!fileImportedBy.has(e.target)) fileImportedBy.set(e.target, new Set());
  fileImportedBy.get(e.target).add(e.source);
}

const fileFanOut = {};
const fileFanIn = {};
for (const n of fileNodes) {
  const id = n.id;
  fileFanOut[id] = fileImports.has(id) ? fileImports.get(id).size : 0;
  fileFanIn[id] = fileImportedBy.has(id) ? fileImportedBy.get(id).size : 0;
}

// imports between directory groups
const groupImport = new Map(); // "fromGroup->toGroup"
for (const [src, targets] of fileImports) {
  const sg = groupOf(nodeById.get(src).filePath || nodeById.get(src).id);
  for (const t of targets) {
    const tg = groupOf(nodeById.get(t).filePath || nodeById.get(t).id);
    if (sg !== tg) {
      const k = sg + '->' + tg;
      groupImport.set(k, (groupImport.get(k) || 0) + 1);
    }
  }
}

// ---------- D. Cross-category dependency analysis ----------
const crossCategory = new Map(); // fromType -> {toType: {edgeType: count}}
for (const e of allEdges) {
  if (!fileIds.has(e.source) || !fileIds.has(e.target)) continue;
  const ft = nodeById.get(e.source).type, tt = nodeById.get(e.target).type;
  const m = crossCategory.get(ft) || {};
  const m2 = m[tt] || {};
  m2[e.type] = (m2[e.type] || 0) + 1;
  m[tt] = m2;
  crossCategory.set(ft, m);
}
const crossCategoryEdges = [];
for (const [fromT, tos] of crossCategory) {
  for (const [toT, types] of Object.entries(tos)) {
    for (const [edgeType, count] of Object.entries(types)) {
      crossCategoryEdges.push({ fromType: fromT, toType: toT, edgeType, count });
    }
  }
}

// ---------- F. Intra-group import density ----------
const intraGroupDensity = {};
for (const g of Object.keys(directoryGroups)) {
  const members = new Set(directoryGroups[g]);
  let internal = 0, total = 0;
  for (const id of members) {
    for (const t of (fileImports.get(id) || [])) total += 1; // count edges leaving the file
    if (members.has(id)) {}
  }
  // recompute: internal = import edges where both endpoints in group
  for (const [k, v] of importByPair) {
    const [src, tgt] = k.split('->');
    if (members.has(src) && members.has(tgt)) internal += v;
    else total += v;
  }
  // total should count edges incident to the group: internal + outgoing
  let out = 0;
  for (const id of members) {
    for (const t of (fileImports.get(id) || [])) if (!members.has(t)) out += 1;
  }
  total = internal + out;
  intraGroupDensity[g] = {
    internalEdges: internal,
    outgoingEdges: out,
    totalEdges: total,
    density: total > 0 ? +(internal / total).toFixed(3) : 0,
  };
}

// ---------- E. Inter-group import frequency ----------
const interGroupImports = [];
for (const [k, v] of groupImport) {
  interGroupImports.push({ from: k.split('->')[0], to: k.split('->')[1], count: v });
}
interGroupImports.sort((a, b) => b.count - a.count);

// ---------- K. Dependency direction ----------
const dependencyDirection = [];
{
  const gset = Object.keys(directoryGroups);
  for (let i = 0; i < gset.length; i++) {
    for (let j = i + 1; j < gset.length; j++) {
      const a = gset[i], b = gset[j];
      const ab = groupImport.get(a + '->' + b) || 0;
      const ba = groupImport.get(b + '->' + a) || 0;
      if (ab > ba) dependencyDirection.push({ dependent: b, dependsOn: a });
      else if (ba > ab) dependencyDirection.push({ dependent: a, dependsOn: b });
      else if (ab > 0 && ba > 0) {
        dependencyDirection.push({ dependent: a, dependsOn: b, note: 'bidirectional' });
      }
    }
  }
}

// ---------- G. Directory pattern matching ----------
const patternTable = [
  [['routes', 'api', 'controllers', 'endpoints', 'handlers'], 'api'],
  [['services', 'core', 'lib', 'domain', 'logic'], 'service'],
  [['models', 'db', 'data', 'persistence', 'repository', 'entities'], 'data'],
  [['components', 'views', 'pages', 'ui', 'layouts', 'screens'], 'ui'],
  [['middleware', 'plugins', 'interceptors', 'guards'], 'middleware'],
  [['utils', 'helpers', 'common', 'shared', 'tools'], 'utility'],
  [['config', 'constants', 'env', 'settings'], 'config'],
  [['__tests__', 'test', 'tests', 'spec', 'specs'], 'test'],
  [['types', 'interfaces', 'schemas', 'contracts', 'dtos'], 'types'],
  [['hooks'], 'hooks'],
  [['store', 'state', 'reducers', 'actions', 'slices'], 'state'],
  [['assets', 'static', 'public'], 'assets'],
  [['migrations'], 'data'],
  [['management', 'commands'], 'config'],
  [['templatetags'], 'utility'],
  [['signals'], 'service'],
  [['serializers'], 'api'],
  [['cmd'], 'entry'],
  [['internal'], 'service'],
  [['pkg'], 'utility'],
  [['src/main/java'], 'service'],
  [['src/test/java'], 'test'],
  [['dto', 'request', 'response'], 'types'],
  [['entity'], 'data'],
  [['controller'], 'api'],
  [['routers'], 'api'],
  [['composables'], 'service'],
  [['blueprints'], 'api'],
  [['mailers', 'jobs', 'channels'], 'service'],
  [['bin'], 'entry'],
  [['docs', 'documentation', 'wiki'], 'documentation'],
  [['deploy', 'deployment', 'infra', 'infrastructure'], 'infrastructure'],
  [['.github', '.gitlab', '.circleci'], 'ci-cd'],
  [['k8s', 'kubernetes', 'helm', 'charts'], 'infrastructure'],
  [['terraform', 'tf'], 'infrastructure'],
  [['docker'], 'infrastructure'],
  [['sql', 'database', 'schema'], 'data'],
];

function patternMatchesFor(group) {
  for (const [dirs, label] of patternTable) {
    if (dirs.includes(group)) return label;
  }
  return null;
}

const patternMatches = {};
for (const g of Object.keys(directoryGroups)) patternMatches[g] = patternMatchesFor(g) || null;

// file-level patterns
const filePatterns = {};
for (const n of fileNodes) {
  const p = n.filePath || n.path || n.id;
  const name = pathSegments(p).pop() || '';
  let label = null;
  if (/\.test\.[^.]+$/.test(name) || /\.spec\.[^.]+$/.test(name) || /^test_/.test(name) || /_test\.[^.]+$/.test(name) || /Test\.java$/.test(name) || /_spec\.rb$/.test(name) || /Tests\.cs$/.test(name)) label = 'test';
  else if (/\.d\.ts$/.test(name)) label = 'types';
  else if (/^index\.[^.]+$/.test(name) && (pathSegments(p).length > 1)) label = 'entry';
  else if (name === 'manage.py' && dirSegment(p) === '') label = 'entry';
  else if (name === 'wsgi.py' || name === 'asgi.py') label = 'config';
  else if (/\.tf(vars)?$/.test(name)) label = 'infrastructure';
  else if (/\.sql$/.test(name)) label = 'data';
  else if (/\.graphql$|\.gql$|\.proto$/.test(name)) label = 'types';
  else if (/\.md$|\.rst$/.test(name)) label = 'documentation';
  else if (/^(Dockerfile|Makefile|config\.ru)$/.test(name)) label = name === 'Dockerfile' ? 'infrastructure' : name === 'Makefile' ? 'infrastructure' : 'entry';
  if (label) filePatterns[n.id] = label;
}

// ---------- H. Deployment topology ----------
const deploymentTopology = {
  hasDockerfile: false, hasCompose: false, hasK8s: false, hasTerraform: false, hasCI: false,
  infraFiles: [],
};
for (const p of allPaths) {
  const name = pathSegments(p).pop() || '';
  if (name === 'Dockerfile' || name.startsWith('Dockerfile.') || /^docker-compose.*\.ya?ml$/.test(name)) {
    if (name === 'Dockerfile') deploymentTopology.hasDockerfile = true;
    else if (name.startsWith('Dockerfile')) deploymentTopology.hasDockerfile = true;
    if (/^docker-compose/.test(name)) deploymentTopology.hasCompose = true;
    deploymentTopology.infraFiles.push(p);
  } else if (/\.k8s\.|kubernetes|helm|chart/.test(p) || /k8s\//.test(p)) deploymentTopology.hasK8s = true;
  else if (/\.tf(vars)?$/.test(p)) deploymentTopology.hasTerraform = true;
  else if (/^(\.github\/workflows\/|\.gitlab-ci\.yml$|Jenkinsfile$)/.test(p)) { deploymentTopology.hasCI = true; deploymentTopology.infraFiles.push(p); }
}
deploymentTopology.infraFiles = deploymentTopology.infraFiles.slice(0, 30);

// ---------- I. Data pipeline ----------
const dataPipeline = { schemaFiles: [], migrationFiles: [], dataModelFiles: [], apiHandlerFiles: [] };
for (const p of allPaths) {
  const name = pathSegments(p).pop() || '';
  if (/\.sql$/.test(name) && /migrations/.test(p)) dataPipeline.migrationFiles.push(p);
  else if (/\.sql$/.test(name) && !/migrations/.test(p)) dataPipeline.schemaFiles.push(p);
  else if (/\.(graphql|gql|proto)$/.test(name)) dataPipeline.schemaFiles.push(p);
}
for (const n of fileNodes) {
  if (n.type === 'table') dataPipeline.dataModelFiles.push(n.filePath);
}

// ---------- J. Documentation coverage ----------
const docFiles = fileNodes.filter(n => n.type === 'document' || /\.md$/.test(n.filePath || '')).map(n => n.filePath);
const docByGroup = {};
for (const p of docFiles) docByGroup[groupOf(p)] = true;
const undocumentedGroups = Object.keys(directoryGroups).filter(g => !docByGroup[g]);
const docCoverage = {
  groupsWithDocs: Object.keys(directoryGroups).length - undocumentedGroups.length,
  totalGroups: Object.keys(directoryGroups).length,
  coverageRatio: Object.keys(directoryGroups).length > 0 ? +(docByGroup ? Object.keys(directoryGroups).filter(g=>docByGroup[g]).length / Object.keys(directoryGroups).length : 0).toFixed(3) : 0,
  undocumentedGroups,
};

// ---------- fileStats ----------
const filesPerGroup = {};
for (const [g, ids] of Object.entries(directoryGroups)) filesPerGroup[g] = ids.length;

const results = {
  scriptCompleted: true,
  directoryGroups,
  nodeTypeGroups,
  crossCategoryEdges,
  interGroupImports,
  intraGroupDensity,
  patternMatches,
  deploymentTopology,
  dataPipeline: {
    schemaFiles: dataPipeline.schemaFiles.slice(0, 30),
    migrationFiles: dataPipeline.migrationFiles.slice(0, 30),
    dataModelFiles: dataPipeline.dataModelFiles.slice(0, 30),
    apiHandlerFiles: dataPipeline.apiHandlerFiles.slice(0, 30),
  },
  docCoverage,
  dependencyDirection,
  fileStats: {
    totalFileNodes: fileNodes.length,
    filesPerGroup,
    nodeTypeCounts: Object.fromEntries(Object.entries(nodeTypeGroups).map(([k, v]) => [k, v.length])),
  },
  fileFanIn,
  fileFanOut,
  importStats: {
    importEdges: importEdges.length,
    importEdgesWithMissingEndpoint: importEdgesWithMissing.length,
    uniqueImportPairs: importByPair.size,
  },
};

fs.writeFileSync(outputPath, JSON.stringify(results, null, 2));
process.exit(0);
