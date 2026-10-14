import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const output = process.argv[2];
if (!output) throw new Error("Expected an output file path");

const source = resolve("third_party/vision-ui-dashboard-react/src");
await build({
  entryPoints: [resolve("preview/ui/entry.jsx")],
  outfile: resolve(output),
  bundle: true,
  minify: true,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  define: { "process.env.NODE_ENV": "\"production\"" },
  alias: {
    assets: resolve(source, "assets"),
    components: resolve(source, "components"),
    context: resolve(source, "context"),
    examples: resolve(source, "examples"),
  },
  jsx: "automatic",
  loader: { ".js": "jsx", ".woff2": "dataurl", ".png": "dataurl" },
  legalComments: "none",
});

const stylesheet = resolve(output.replace(/\.js$/, ".css"));
const css = readFileSync(stylesheet, "utf8")
  .replace(/@import\s*["']https:\/\/cdn\.jsdelivr\.net\/npm\/@xz\/fonts@1\/serve\/plus-jakarta-display\.min\.css["'];?/g, "")
  .replace(/\/\*![\s\S]*?\*\//g, "")
  .replaceAll("Plus Jakarta Sans Variable", "Plus Jakarta Display");
const remote = [...css.matchAll(/https?:\/\/[^)'"\s]+/gi)].map(match => match[0]);
if (remote.length) throw new Error("Vision UI CSS contains remote resources: " + remote.join(", "));
writeFileSync(stylesheet, css);
