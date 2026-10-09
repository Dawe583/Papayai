import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const output = process.argv[2];
if (!output) throw new Error("Expected an output file path");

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
    assets: resolve("preview/ui/vendor/vision-ui/src/assets"),
    components: resolve("preview/ui/vendor/vision-ui/src/components"),
    context: resolve("preview/ui/vendor/vision-ui/src/context"),
    examples: resolve("preview/ui/vendor/vision-ui/src/examples")
  },
  jsx: "automatic",
  loader: { ".js": "jsx", ".png": "dataurl", ".woff2": "dataurl" },
  legalComments: "none"
});

const stylesheet = resolve(output.replace(/\.js$/, ".css"));
const css = readFileSync(stylesheet, "utf8").replaceAll("Plus Jakarta Sans Variable", "Plus Jakarta Display");
writeFileSync(stylesheet, css);
