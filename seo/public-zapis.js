/* SEO public artifact publisher. Pure projection + one local atomic rename.
 * No crawl, model, credentials, network, app build or deployment here. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const api = require('../preview/seo-public');
function fail(message) { throw new Error('SEO public: ' + message); }
function content(value) {
  return JSON.stringify([value.state, value.method, value.method_version, value.score,
    [value.coverage.measured_pages, value.coverage.discovered_pages, value.coverage.failed_pages], value.categories, value.findings]);
}
function projectRun(report, metadata, previous = null, options = {}) {
  const projected = api.project(report);
  if (!projected) fail('invalid public source');
  if (projected.state === 'recorded' && projected.coverage.measured_pages === 0) {
    projected.state = 'unavailable'; projected.score = null;
    projected.categories = []; projected.findings = [];
  }
  const old = previous === null ? null : api.sanitize(previous);
  if (previous !== null && !old) fail('invalid previous public artifact');
  if (!metadata) {
    if (!options.legacy || (old && old.measured_at)) fail('measurement metadata required');
    return api.sanitize(projected);
  }
  const hash = createHash('sha256').update(JSON.stringify(report)).digest('hex');
  if (metadata.schema_version !== 1 || metadata.method !== 'static-html-audit' ||
      typeof metadata.run_id !== 'string' || !(/^(?:[0-9]{1,20}\.[0-9]{1,6}|[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/.test(metadata.run_id)) ||
      !(metadata.source_commit === null || (typeof metadata.source_commit === 'string' && /^[0-9a-f]{40}$/.test(metadata.source_commit))) ||
      metadata.report_sha256 !== hash || !Array.isArray(metadata.weby) || metadata.weby.length > 8) fail('invalid or mismatched metadata');
  const source = report.weby.find(web => api.matchesHash(web.otisk));
  const matches = metadata.weby.filter(web => web && web.otisk === source.otisk);
  if (matches.length !== 1) fail('measurement identity is not unique');
  const measurement = matches[0];
  if (typeof measurement.successful !== 'boolean' || measurement.measured_pages !== source.stranek ||
      !Number.isInteger(measurement.failed_pages) || measurement.failed_pages < 0 ||
      measurement.failed_pages + measurement.measured_pages > 50 ||
      (measurement.successful && (source.stav !== 'ok' || source.stranek === 0))) fail('inconsistent measurement');
  const next = { ...projected, measured_at: measurement.measured_at,
    method_version: metadata.method_version, run_id: metadata.run_id, source_commit: metadata.source_commit,
    coverage: { measured_pages: measurement.measured_pages, failed_pages: measurement.failed_pages,
      discovered_pages: measurement.discovered_pages },
    last_success_at: measurement.successful ? measurement.measured_at : old && old.last_success_at || null,
    last_changed_at: null, history: [],
  };
  if (!measurement.successful) {
    next.state = source.stav === 'zakazano' ? 'blocked' : 'unavailable';
    next.score = null; next.categories = []; next.findings = [];
  }
  next.last_changed_at = old && content(old) === content(next) ? old.last_changed_at : next.measured_at;
  if (old) {
    next.history = old.history.filter(row => row.method_version === next.method_version);
    if (old.measured_at && Date.parse(next.measured_at) < Date.parse(old.measured_at)) fail('older measurement');
    if (old.run_id === next.run_id && old.measured_at !== next.measured_at) fail('run identity reused');
  }
  if (measurement.successful && !next.history.some(row => Date.parse(row.measured_at) === Date.parse(next.measured_at))) {
    next.history.push({ measured_at: next.measured_at, score: next.score, method_version: next.method_version });
  }
  next.history = next.history.slice(-52);
  const clean = api.sanitize(next);
  if (!clean) fail('public measurement failed validation');
  // The public allowlist is the sole output boundary, not a spread of crawler metadata.
  if (old && old.measured_at && Date.parse(clean.measured_at) === Date.parse(old.measured_at) &&
      JSON.stringify(clean) !== JSON.stringify(old)) fail('contradictory measurement replay');
  return clean;
}
function readJSON(filename, maximum) {
  const fd = fs.openSync(filename, 'r');
  try {
    if (!fs.fstatSync(fd).isFile() || fs.fstatSync(fd).size > maximum) fail('input exceeds size limit');
    // Read at most limit+1 even when a file grows after fstat.
    const bytes = Buffer.alloc(maximum + 1);
    let size = 0, count;
    while (size < bytes.length && (count = fs.readSync(fd, bytes, size, bytes.length - size, null))) size += count;
    if (size > maximum) fail('input exceeds size limit');
    return JSON.parse(bytes.subarray(0, size).toString('utf8'));
  } finally { fs.closeSync(fd); }
}
function publish(options) {
  if (!options || !options.input || !options.output || (!options.metadata && !options.legacy) ||
      (options.metadata && options.legacy)) fail('explicit input, metadata (or legacy), and output required');
  const destination = path.resolve(options.output);
  if ([options.input, options.metadata].filter(Boolean).some(file => path.resolve(file) === destination)) fail('output must not replace an input');
  const report = readJSON(options.input, 1024 * 1024);
  const metadata = options.metadata ? readJSON(options.metadata, 65536) : null;
  const previous = fs.existsSync(destination) ? readJSON(destination, 131072) : null;
  const document = projectRun(report, metadata, previous, { legacy: !!options.legacy });
  const text = JSON.stringify(document, null, 2) + '\n';
  if (Buffer.byteLength(text) > 131072) fail('public artifact exceeds size limit');
  if (previous && JSON.stringify(document) === JSON.stringify(api.sanitize(previous))) return { changed: false, document };
  const directory = path.dirname(destination);
  fs.mkdirSync(directory, { recursive: true });
  const temporary = destination + '.tmp-' + randomUUID();
  let fd;
  try {
    fd = fs.openSync(temporary, 'wx', 0o600);
    fs.writeFileSync(fd, text, 'utf8');
    fs.fchmodSync(fd, 0o644); // Reader permissions must be final before the atomic rename.
    fs.fsyncSync(fd);
    fs.closeSync(fd); fd = undefined;
    fs.renameSync(temporary, destination);
    const directoryFD = fs.openSync(directory, 'r');
    try { fs.fsyncSync(directoryFD); } finally { fs.closeSync(directoryFD); }
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
    if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
  }
  return { changed: true, document };
}
function main(args) {
  const options = {};
  for (let i = 0; i < args.length; i++) {
    const key = args[i].slice(2);
    if (!['--input', '--metadata', '--output', '--legacy'].includes(args[i]) || Object.hasOwn(options, key)) fail('invalid CLI arguments');
    if (key === 'legacy') options.legacy = true;
    else { if (!args[i + 1] || args[i + 1].startsWith('--')) fail('missing CLI value'); options[key] = args[++i]; }
  }
  const result = publish(options);
  console.log('SEO public: ' + (result.changed ? 'local artifact updated' : 'unchanged replay') + '; repository-only, no deployment.');
}
if (require.main === module) {
  try { main(process.argv.slice(2)); } catch (_) { console.error('SEO public: publication failed; inspect local inputs and output permissions.'); process.exitCode = 1; }
}
module.exports = { projectRun, publish };
