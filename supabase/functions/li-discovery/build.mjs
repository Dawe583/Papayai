import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';
const cwd = fileURLToPath(new URL('.', import.meta.url));
const result = spawnSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', [
  '--yes', 'esbuild@0.25.10', 'worker-entry.mjs', '--bundle', '--platform=node', '--format=esm',
  '--target=es2022', '--outfile=worker.js',
], { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
if (result.status === 0) {
  const output = new URL('./worker.js', import.meta.url);
  writeFileSync(output, 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url); const __dirname = "/tmp";\n' + readFileSync(output, 'utf8'));
}
