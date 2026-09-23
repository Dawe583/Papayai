/* Pure HTML renderer: public fields only, no auth or database context. */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = path.join(__dirname, '../preview/seo-public-view.js');
const api = fs.existsSync(source) ? require(source) : {};
const model = require('../preview/seo-public');
const baseline = model.project(JSON.parse(fs.readFileSync(path.join(__dirname, '../seo.json'), 'utf8')));
function render(value, status) { assert.equal(typeof api.render, 'function'); return api.render(value, status); }
test('public summary identifies site, score, coverage and actual content date', () => {
  const html = render(baseline, 'ready');
  for (const text of ['dsak.tech', 'Website health', String(baseline.score), baseline.snapshot_date, '29 pages', 'Measurement time not recorded', 'not Google ranking']) assert.ok(html.includes(text), text);
  assert.ok(html.includes('<details')); assert.ok(html.includes('<summary')); assert.ok(html.includes('View public report'));
});
test('invalid or absent measurement is explicit unavailable with no fabricated zero score', () => {
  const html = render(null, 'unavailable');
  assert.ok(html.includes('No measurement available')); assert.equal(html.includes('data-public-score'), false);
});
test('error keeps last-known-good content and provides an explicit retry', () => {
  const html = render(baseline, 'error');
  assert.ok(html.includes('Could not refresh')); assert.ok(html.includes('data-public-refresh'));
  assert.ok(html.includes(baseline.snapshot_date)); assert.ok(html.includes('data-public-score'));
});
test('categories are labeled comparable measures and proxies are explicit', () => {
  const html = render(baseline, 'ready');
  assert.equal((html.match(/data-public-category=/g) || []).length, 7);
  assert.ok(html.includes('Proxy')); assert.ok(html.includes('out of 100'));
});
test('no invented trend, private context, raw finding text or path enters the public renderer', () => {
  const value = structuredClone(baseline); value.private_note = '<img src=x onerror=must_not_publish>';
  value.findings.forEach(f => { f.text = 'must_not_publish'; f.path = '/must_not_publish'; });
  const html = render(value, 'ready');
  assert.equal(html.includes('must_not_publish'), false);
  assert.ok(html.includes('History needs at least two recorded measurements'));
  assert.equal(html.includes('sparkline'), false);
});
test('blocked state never presents a zero score as a healthy measurement', () => {
  const value = structuredClone(baseline); value.state = 'blocked'; value.score = null; value.categories = []; value.findings = [];
  const html = render(value, 'ready');
  assert.ok(html.includes('Crawl blocked')); assert.equal(html.includes('data-public-score'), false);
});

test('a failed first load does not claim to display a saved measurement', () => {
  const html = render(null, 'error');
  assert.ok(html.includes('Could not refresh'));
  assert.equal(html.includes('last valid snapshot stays visible'), false);
});
