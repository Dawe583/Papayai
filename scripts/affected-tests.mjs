/* Staticky graf lokalnich importu. Nic nespousti ani nezapisuje na disk. */
import { build } from "esbuild";
import { existsSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const args = process.argv.slice(2);
const gaps = args.length === 1 && args[0] === "--gaps";
if (!args.length) {
  console.error("Usage: node scripts/affected-tests.mjs <source>... | --gaps");
  process.exit(2);
}
const functions = "supabase/functions";
const sources = ["src", functions].flatMap((root) =>
  readdirSync(root, { recursive: true }).filter((name) => /\.(?:jsx?|mjs|ts)$/.test(name) && name !== "li-discovery/worker.js").map((name) => join(root, name))
);
const tests = new Set(sources.filter((file) => /\.test\.m?js$/.test(file)));
const { metafile } = await build({
  entryPoints: sources, bundle: true, splitting: true, format: "esm", packages: "external",
  platform: "node", loader: { ".js": "jsx" }, external: ["https://*", "npm:*", "*.css"],
  write: false, metafile: true, outdir: "affected-tests",
  plugins: [{
    name: "dom-test-sources",
    setup(builder) {
      /* Volitelny worker je generovany z neverejnych zdroju mimo projekt. */
      const discovery = resolve(functions, "li-discovery");
      builder.onResolve({ filter: /^(?:\.\/worker\.js|\.\.\/\.\.\/\.\.\/lihunt\/)/ }, ({ path, resolveDir }) =>
        resolveDir === discovery ? { path, external: true } : undefined
      );
      builder.onResolve({ filter: /\/test-compiled\// }, ({ path, resolveDir }) => {
        const js = resolve(resolveDir, path.replace("/test-compiled/", "/src/"));
        return { path: existsSync(js) ? js : js + "x" };
      });
    },
  }],
});

const edges = new Map();
function link(source, target) {
  const from = gaps ? target : source;
  if (!edges.has(from)) edges.set(from, []);
  edges.get(from).push(gaps ? source : target);
}
for (const [file, input] of Object.entries(metafile.inputs)) {
  for (const dep of input.imports) if (!dep.external) link(dep.path, file);
}
/* Edge e2e test pred spustenim sestavi handler pomoci esbuild, nikoli importem. */
for (const file of tests) {
  if (file.endsWith("/index.e2e.test.mjs")) link(file.replace(/index\.e2e\.test\.mjs$/, "index.ts"), file);
}
const seen = new Set(gaps ? tests : args.map((name) => relative(process.cwd(), resolve(name))));
for (const file of seen) {
  if (!(file in metafile.inputs)) {
    console.error("Not a project module:", file);
    process.exit(2);
  }
  for (const next of edges.get(file) || []) seen.add(next);
}
const result = sources.filter((file) => gaps ? !seen.has(file) : tests.has(file) && seen.has(file));
for (const file of result.sort()) console.log(file);
if (!gaps && !result.length) {
  console.error("No test imports these modules. Check runtime and browser coverage separately.");
  process.exitCode = 1;
}
