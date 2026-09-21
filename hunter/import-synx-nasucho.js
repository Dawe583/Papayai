'use strict';
const assert = require('node:assert/strict');
const { run } = require('./import-synx');

function sourceClient() {
  return {
    origin: 'https://source.invalid',
    async request(path) {
      if (path.startsWith('leads?')) return [
        { id: 'source-record-1', name: 'source-record', status: 'novy', tags: ['prospekt'], created_at: '2026-01-01T00:00:00Z' },
        { id: 'source-record-2', name: 'source-record', status: 'kontaktovan', tags: ['prospekt'], created_at: '2026-01-02T00:00:00Z' },
      ];
      if (path.startsWith('lead_notes?')) return [
        { id: 'source-note-1', lead_id: 'source-record-1', body: 'technical-note', author_id: null, created_at: '2026-01-01T01:00:00Z' },
      ];
      throw new Error('Unexpected source request: ' + path);
    },
  };
}
function destinationClient(initial = {}) {
  const companies = (initial.companies || []).map((row) => structuredClone(row));
  const leads = (initial.leads || []).map((row) => structuredClone(row));
  const writes = [];
  let companyVersion = 0, leadVersion = 0;
  return {
    origin: 'https://destination.invalid', writes, companies, leads,
    async request(path, options = {}) {
      if (!options.method && path.startsWith('li_companies?')) return companies.slice();
      if (!options.method && path.startsWith('li_leads?')) return leads.slice();
      if (options.method === 'POST' && path.startsWith('li_companies?')) {
        const row = { ...options.body, zmeneno: 'company-version-' + (++companyVersion) };
        companies.push(row); writes.push(['company', row]); return [row];
      }
      if (options.method === 'POST' && path.startsWith('li_leads?')) {
        const row = { ...options.body, zmeneno: 'lead-version-' + (++leadVersion) };
        leads.push(row); writes.push(['lead', row]); return [row];
      }
      if (options.method === 'PATCH' && path.startsWith('li_companies?')) {
        const query = new URLSearchParams(path.split('?')[1]);
        const id = query.get('id').slice(3);
        const at = companies.findIndex((row) => row.id === id);
        if (at < 0 || query.get('zmeneno').slice(3) !== companies[at].zmeneno) return [];
        const row = companies[at] = { ...companies[at], ...options.body,
          zmeneno: 'company-version-' + (++companyVersion) };
        writes.push(['company-update', row]); return [row];
      }
      if (options.method === 'PATCH' && path.startsWith('li_leads?')) {
        const query = new URLSearchParams(path.split('?')[1]);
        const id = query.get('id').slice(3);
        const at = leads.findIndex((row) => row.id === id);
        if (at < 0 || query.get('zmeneno').slice(3) !== leads[at].zmeneno) return [];
        const row = leads[at] = { ...leads[at], ...options.body,
          zmeneno: 'lead-version-' + (++leadVersion) };
        writes.push(['lead-update', row]); return [row];
      }
      throw new Error('Unexpected destination request: ' + path);
    },
  };
}

(async () => {
  const planDestination = destinationClient();
  const plan = await run({ source: sourceClient(), destination: planDestination, apply: false });
  assert.deepEqual(plan, {
    source_leads: 2, source_notes: 1,
    companies_inserted: 1, companies_updated: 1, companies_unchanged: 0,
    leads_inserted: 2, leads_updated: 0, leads_unchanged: 0,
  });
  assert.equal(planDestination.writes.length, 0, 'Planning must remain read-only');

  const applyDestination = destinationClient();
  const applied = await run({ source: sourceClient(), destination: applyDestination, apply: true });
  assert.equal(applied.companies_inserted, 1);
  assert.equal(applied.leads_inserted, 2);
  assert.equal(applyDestination.companies.length, 1, 'Exact company names must converge on one company');
  assert.equal(applyDestination.leads.length, 2, 'Every source lead must remain a distinct lead');
  assert.equal(applyDestination.leads[0].data.synx.notes[0].body, 'technical-note');
  assert.equal(applyDestination.leads[1].stage, 'MSG1', 'A contacted source lead must not become a fresh draft');
  assert.equal(applyDestination.leads[1].opener_status, 'sent');

  const existingDestination = destinationClient({ companies: [{
    id: 'existing-company', name: 'source-record', name_norm: 'source record',
    country: 'CZ', segment: 'existing', score: 0, data: { contacts: {}, synx: { source_ids: [] } },
    zmeneno: 'company-version-0',
  }] });
  const converged = await run({ source: sourceClient(), destination: existingDestination, apply: true });
  assert.equal(converged.companies_updated, 2,
    'Both source rows must merge into the same existing company');
  assert.deepEqual(existingDestination.companies[0].data.synx.source_ids,
    ['source-record-1', 'source-record-2'],
    'The second update must retain provenance saved by the first update');
  assert.equal(existingDestination.companies[0].zmeneno, 'company-version-2',
    'The second update must use and advance the version returned by the first update');
  console.log('Synx import: read-only planning, idempotent company matching, provenance and safe stages passed.');
})().catch((error) => { console.error(error); process.exitCode = 1; });
