/* Vercel receives prebuilt files: .vercelignore removes the Python sources.
   Adding a package.json for local tests must not enable an npm build there. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const config = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
assert.equal(config.framework, null, 'Deploy as a static site, without framework detection');
assert.equal(config.buildCommand, '', 'Do not run the source build after sources are excluded');
assert.equal(config.installCommand, '', 'Development dependencies are not deployment dependencies');
assert.equal(config.outputDirectory, '.', 'Serve the committed static artifacts');
const ignored = fs.readFileSync(path.join(root, '.vercelignore'), 'utf8').split(/\r?\n/);
for (const directory of ['preview/', 'ios/', 'docs/', 'lovec/', 'tym/']) {
  assert(ignored.includes(directory), directory + ' must stay excluded');
}
for (const file of ['index.html', 'nahled/index.html', 'sw.js', 'manifest.webmanifest']) {
  assert(fs.statSync(path.join(root, file)).size > 0, file + ' must be prebuilt');
}
console.log('Vercel static deployment contract: PASS');
