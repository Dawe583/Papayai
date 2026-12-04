/* Precompile JSX komponent pro DOM smoke testy.
 *
 * PROC. Node --test neumi JSX. Komponenty se zkompiluji esbuildem do
 * test-compiled/ se stejnou strukturou adresaru, takze relativni importy
 * a node_modules resolvi identicky jako v src/. Externals: balicky.
 * Bezi pred node --test pres npm test chain; watch neni potreba (testy
 * se pousti vzdy cele).
 */
import { build } from "esbuild";
import { readdirSync, mkdirSync, statSync, rmSync } from "node:fs";
import { resolve, join, dirname } from "node:path";

const root = process.cwd();
const srcDir = resolve(root, "src");
const outDir = resolve(root, "test-compiled");

function collect(dir, acc = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      collect(full, acc);
    } else if (/\.(jsx?|css)$/.test(entry) && !entry.endsWith(".test.js")) {
      acc.push(full);
    }
  }
  return acc;
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

await build({
  entryPoints: collect(srcDir).filter((f) => !f.endsWith(".css")),
  outdir: outDir,
  outbase: srcDir,
  bundle: false,           /* transform-only: zachova importy, strkturu */
  format: "esm",
  loader: { ".js": "jsx", ".jsx": "jsx" },
  jsx: "automatic",
  /* CSS importy se v testech resolvuji na prazdny modul - viz plugin */
  plugins: [{
    name: "css-stub",
    setup(b) {
      b.onResolve({ filter: /\.css$/ }, (args) => ({ path: args.path, namespace: "css-stub" }));
      b.onLoad({ filter: /.*/, namespace: "css-stub" }, () => ({ contents: "export default {}", loader: "js" }));
    },
  }],
});
/* Node ESM vyzaduje pripony, zdrojaky je casto nemaji (esbuild resolvi,
   ale necha extensionless specifier). Postprocess: pridej .js za relativni
   importy bez pripony. */
import { readFileSync, writeFileSync } from "node:fs";
function fixExtensions(dir) {
  let fixed = 0;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) { fixed += fixExtensions(full); continue; }
    if (!full.endsWith(".js")) continue;
    const src = readFileSync(full, "utf8");
    const out = src.replace(
      /(from\s+|import\s*\(\s*)("(?:\.{1,2}\/)[^"]*?")/g,
      (m, prefix, spec) => {
        const path = spec.slice(1, -1);
        if (/\.(js|css|json|mjs)$/.test(path)) return m;
        return prefix + JSON.stringify(path + ".js");
      }
    );
    if (out !== src) { writeFileSync(full, out); fixed++; }
  }
  return fixed;
}
const fixedCount = fixExtensions(outDir);
console.log("test-compiled ok, extensions fixed in " + fixedCount + " files");
