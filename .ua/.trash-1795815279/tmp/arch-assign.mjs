import { readFileSync, writeFileSync } from 'fs';
const d = JSON.parse(readFileSync('.ua/tmp/arch-input.json', 'utf8'));
const { flnodes } = d;
function pathOf(n) { return n.filePath || n.id.replace(/^[^:]+:/, '').split(':')[0]; }
const isTestFile = p => /\.test\.(js|jsx|mjs|cjs|ts)$/.test(p) || /_test\.(ts|js)$/.test(p) || /(^|\/)auth-test\.cjs$/.test(p);

const layers = {
  'app-shell': [],
  'views': [],
  'ui-presentation': [],
  'domain-logic': [],
  'sync-engine': [],
  'database-schema': [],
  'edge-functions': [],
  'tests': [],
  'documentation': [],
  'build-infra': [],
};

const unmatched = [];
for (const n of flnodes) {
  const p = pathOf(n);
  const id = n.id;
  let layer = null;

  // sync engine (before generic domain logic)
  if (p === 'src/data/supabaseSync.js') layer = 'sync-engine';
  // tests
  else if (p.startsWith('supabase/tests/') && n.type === 'file') layer = 'tests';
  else if (isTestFile(p) && (p.startsWith('src/') || p.startsWith('supabase/functions/'))) layer = 'tests';
  // edge functions (non-test, incl. local deno.json configs)
  else if (p.startsWith('supabase/functions/') && (n.type === 'file' || n.type === 'config')) layer = 'edge-functions';
  // database schema
  else if (p.startsWith('supabase/migrations/') && (n.type === 'file' || n.type === 'table')) layer = 'database-schema';
  // app shell: entry + theme system
  else if (['src/main.jsx', 'src/App.jsx', 'src/theme.js', 'src/themeData.js'].includes(p)) layer = 'app-shell';
  else if (/^schema:const:src\/theme(Data)?\.js:/.test(id)) layer = 'app-shell';
  // views
  else if (p.startsWith('src/views/')) layer = 'views';
  // ui presentation: components + styles
  else if (p.startsWith('src/components/') || p.startsWith('src/styles/')) layer = 'ui-presentation';
  // domain logic: rest of src/data
  else if (p.startsWith('src/data/')) layer = 'domain-logic';
  else if (/^schema:const:src\/data\/dock\.js:/.test(id)) layer = 'domain-logic';
  // documentation: docs, READMEs, graphify report, prototypes
  else if (n.type === 'document') layer = 'documentation';
  else if (p.startsWith('docs/')) layer = 'documentation';
  else if (p.startsWith('prototypes/')) layer = 'documentation';
  // build/infra: everything config/pipeline left + build.mjs
  else if (n.type === 'config' || n.type === 'pipeline') layer = 'build-infra';
  else if (p === 'build.mjs' || p === 'public/sw.js') layer = 'build-infra';

  if (!layer) { unmatched.push(`${n.type}: ${id}`); continue; }
  layers[layer].push(id);
}

console.log('UNMATCHED:', unmatched.length);
for (const u of unmatched) console.log('  ', u);

// validation: coverage + exclusivity
const allIds = flnodes.map(n => n.id);
const assigned = Object.values(layers).flat();
const setA = new Set(assigned);
console.log('total nodes:', allIds.length, 'assigned:', assigned.length, 'unique assigned:', setA.size);
const missing = allIds.filter(x => !setA.has(x));
console.log('missing:', missing.length, missing.slice(0, 10));
// dup check
const seen = new Set(), dups = [];
for (const x of assigned) { if (seen.has(x)) dups.push(x); seen.add(x); }
console.log('duplicates across layers:', dups.length, dups.slice(0,5));

for (const [k, v] of Object.entries(layers)) console.log(`${k}: ${v.length}`);

if (unmatched.length || missing.length || dups.length) { console.error('VALIDATION FAILED'); process.exit(1); }

const descriptions = {
  'app-shell': ['Application Shell', 'Composition root and app-wide infrastructure: entry point (main.jsx), root shell with hash routing and providers (App.jsx), and the multi-theme system (theme.js, themeData.js and its exported constants) wired at the application level.'],
  'views': ['Views / Screens', 'Full-screen routed pages in src/views (Dashboard, Cash, Portfolio, Markets, Settings, etc.). Highest fan-out importers: they compose UI components and domain-logic modules into screens.'],
  'ui-presentation': ['UI Components & Styles', 'Reusable React components in src/components plus the stylesheet bundle in src/styles. Import matrix shows this layer depends almost exclusively on domain-logic (111 component→data imports) and is consumed by views (91 view→component imports).'],
  'domain-logic': ['Data Domain Logic', 'Pure business/domain logic and client-side data services in src/data: finance, records, portfolio, market data, formatting, storage adapters, hooks. Highest fan-in layer (format.js 51, records.js 31, store.js 21 importers) — the shared core everything depends on.'],
  'sync-engine': ['Sync Engine', 'supabaseSync.js — bidirectional adapters between the local-first store and the Supabase schema plus offline queue handling. The single architectural bridge between client domain logic and the backend.'],
  'database-schema': ['Database Schema', 'Supabase SQL migrations and the tables/RLS they create. Internal depends_on chain (later migrations build on 0001/0007/0015); migrates edges connect each migration file to its table nodes. No frontend imports cross into this layer.'],
  'edge-functions': ['Edge Functions', 'Deno edge functions in supabase/functions (morning-brief, li-discovery, lovec-hunt): server-side TypeScript/JavaScript compute including per-function deno.json configs and helper modules.'],
  'tests': ['Tests', 'All automated verification: colocated frontend unit tests (src/*.test.js), backend pglite/SQL/RLS harnesses (supabase/tests), and edge-function test files. tested_by edges connect them to the modules they verify.'],
  'documentation': ['Documentation & Prototypes', 'Design docs, architecture notes, runbooks and READMEs across docs/ and package directories, plus the e5 client-portal prototype (design exploration artifact referenced only by tests). documents edges fan out from these nodes onto the code they describe.'],
  'build-infra': ['Build & Infrastructure', 'Build/deploy/runtime configuration: build.mjs static build pipeline, package.json, vercel.json, CI workflow, PWA manifest, Supabase project config, graphify artifacts and process-tracking YAML.'],
};

const order = ['app-shell','views','ui-presentation','domain-logic','sync-engine','database-schema','edge-functions','tests','documentation','build-infra'];
const out = order.map(k => ({
  id: `layer:${k}`,
  name: descriptions[k][0],
  description: descriptions[k][1],
  nodeIds: layers[k].sort(),
}));
writeFileSync('.ua/intermediate/layers.json', JSON.stringify(out, null, 2));
console.log('\nWROTE .ua/intermediate/layers.json — layers:', out.length, 'total nodeIds:', out.reduce((s,l)=>s+l.nodeIds.length,0));
