/* Private Synx to Papayai lead import.
   Real records stay in Supabase and memory. This file never writes a snapshot.
   Default mode is a read-only plan. Applying requires both authorization flags. */
'use strict';
const crypto = require('crypto');

const DESTINATION = 'https://bsjsrzrdryrltjoobqdv.supabase.co';
const PAGE = 500;
const CONTACT_KEYS = ['emails', 'phones', 'websites', 'addresses'];

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}
function object(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}
function unique(values, normalize = (value) => value) {
  const found = new Map();
  for (const value of values || []) {
    const clean = text(value);
    const key = normalize(clean);
    if (clean && key && !found.has(key)) found.set(key, clean);
  }
  return [...found.values()];
}
function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]));
}
function same(a, b) {
  return JSON.stringify(stable(a)) === JSON.stringify(stable(b));
}
function hash(prefix, value) {
  return prefix + crypto.createHash('sha256').update(value).digest('hex').slice(0, 24);
}
function nameNorm(value) {
  return text(value).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim();
}
function emailNorm(value) {
  return text(value).toLowerCase();
}
function phoneNorm(value) {
  return text(value).replace(/\D/g, '');
}
function urlNorm(value) {
  try {
    const url = new URL(text(value));
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return '';
    url.hash = '';
    return url.toString().replace(/\/$/, '').toLowerCase();
  } catch (_) { return ''; }
}
function domain(value) {
  try { return new URL(text(value)).hostname.toLowerCase().replace(/^www\./, ''); }
  catch (_) { return ''; }
}
function contacts(data) {
  const source = object(object(data).contacts);
  const result = {};
  for (const key of CONTACT_KEYS) result[key] = unique(source[key]);
  result.people = Array.isArray(source.people) ? source.people.filter((item) => item && typeof item === 'object') : [];
  return result;
}
function mergeContacts(left, right) {
  const result = {};
  for (const key of CONTACT_KEYS) {
    const normalize = key === 'emails' ? emailNorm : key === 'phones' ? phoneNorm : key === 'websites' ? urlNorm : undefined;
    result[key] = unique([...(left[key] || []), ...(right[key] || [])], normalize);
  }
  const people = new Map();
  for (const person of [...(left.people || []), ...(right.people || [])]) {
    const key = JSON.stringify(stable(person));
    if (!people.has(key)) people.set(key, person);
  }
  result.people = [...people.values()];
  return result;
}
function mergeData(current, incoming) {
  const left = object(current), right = object(incoming);
  const result = { ...left, ...right };
  result.contacts = mergeContacts(contacts(left), contacts(right));
  result.synx = { ...object(left.synx), ...object(right.synx) };
  const ids = unique([...(object(left.synx).source_ids || []), ...(object(right.synx).source_ids || [])]);
  if (ids.length) result.synx.source_ids = ids.sort();
  return result;
}

function extractSource(lead, notes) {
  const emails = [lead.email], phones = [lead.phone], websites = [], people = [];
  let linkedin = '', ico = text(lead.ico);
  const noteRows = notes.slice().sort((a, b) => text(a.created_at).localeCompare(text(b.created_at)) || text(a.id).localeCompare(text(b.id)));
  for (const note of noteRows) {
    const body = text(note.body);
    for (const match of body.matchAll(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)) emails.push(match[0]);
    for (const match of body.matchAll(/(?:tel|telefon)\s*:\s*([^\u00b7]+)/giu)) phones.push(match[1].replace(/\([^)]*\).*/, '').trim());
    for (const match of body.matchAll(/(?:web(?:site)?(?:\s+NALEZEN)?)\s*:\s*(https?:\/\/[^\s\u00b7,)]+)/giu)) websites.push(match[1]);
    for (const match of body.matchAll(/https?:\/\/[^\s\u00b7,)]+/giu)) {
      if (/linkedin\.com$/i.test(domain(match[0]))) linkedin ||= match[0];
    }
    const representative = /jednatel[e\u00e9]*\s*:\s*([^\u00b7(]+)/iu.exec(body);
    if (representative) {
      for (const name of representative[1].split(',')) {
        const clean = text(name);
        if (clean) people.push({ name: clean, source: 'synx' });
      }
    }
    if (!ico) ico = (/I[C\u010c]O\s*:?\s*(\d{8})/iu.exec(body) || [])[1] || '';
  }
  const tagSet = new Set(Array.isArray(lead.tags) ? lead.tags.map(text) : []);
  if (!tagSet.has('prospekt') && text(lead.name)) people.unshift({ name: text(lead.name), source: 'synx' });
  const contactData = {
    emails: unique(emails, emailNorm),
    phones: unique(phones, phoneNorm),
    websites: unique(websites, urlNorm),
    addresses: [],
    people,
  };
  return { contacts: contactData, linkedin: urlNorm(linkedin), ico, tags: [...tagSet] };
}

function stageFor(lead, tags) {
  if (lead.status === 'uzavren' || tags.includes('nezasilat')) return 'CLOSED';
  if (lead.status === 'kontaktovan') return 'MSG1';
  return 'NEW';
}
function sourceData(lead, notes, extracted) {
  const raw = { ...lead };
  delete raw.assignee;
  return {
    contacts: extracted.contacts,
    synx: {
      source_id: text(lead.id),
      source_table: 'leads',
      source: raw,
      notes: notes.map((note) => ({ id: note.id, body: note.body, author_id: note.author_id, created_at: note.created_at })),
    },
    ...(extracted.tags.includes('nezasilat') ? { opt_out: true } : {}),
  };
}
function plannedCompany(lead, extracted) {
  const normalized = nameNorm(lead.name) || hash('source-', text(lead.id));
  return {
    id: hash('synx-company-', 'CZ\n' + normalized),
    name: text(lead.name),
    name_norm: normalized,
    country: 'CZ',
    segment: 'synx',
    ico: extracted.ico,
    score: Number.isFinite(Number(lead.score)) ? Number(lead.score) : 0,
    excluded: false,
    data: { contacts: extracted.contacts, synx: { source_ids: [text(lead.id)] } },
  };
}
function plannedLead(lead, companyId, notes, extracted) {
  const stage = stageFor(lead, extracted.tags);
  return {
    id: hash('synx-lead-', text(lead.id)),
    company_id: companyId,
    full_name: extracted.tags.includes('prospekt') ? '' : text(lead.name),
    linkedin_url: extracted.linkedin || null,
    stage,
    opener: '',
    opener_status: stage === 'NEW' ? 'draft' : 'sent',
    data: sourceData(lead, notes, extracted),
  };
}

function addIndex(index, key, row) {
  if (!key) return;
  if (!index.has(key)) index.set(key, new Map());
  index.get(key).set(row.id, row);
}
function oneCandidate(indexes) {
  const candidates = new Map();
  for (const [index, values] of indexes) {
    for (const value of values) {
      const rows = index.get(value);
      if (rows) for (const row of rows.values()) candidates.set(row.id, row);
    }
  }
  return candidates.size === 1 ? [...candidates.values()][0] : null;
}
function indexes(companies, leads) {
  const result = {
    companiesBySource: new Map(), companiesByName: new Map(), companiesByIco: new Map(), companiesByDomain: new Map(),
    leadsBySource: new Map(), leadsByEmail: new Map(), leadsByPhone: new Map(), leadsByLinkedin: new Map(),
  };
  for (const company of companies) {
    const data = object(company.data), synx = object(data.synx), found = contacts(data);
    for (const id of synx.source_ids || []) addIndex(result.companiesBySource, text(id), company);
    addIndex(result.companiesByName, (company.country || 'CZ') + '\n' + nameNorm(company.name_norm || company.name), company);
    addIndex(result.companiesByIco, text(company.ico), company);
    for (const website of found.websites) addIndex(result.companiesByDomain, domain(website), company);
  }
  for (const lead of leads) {
    const data = object(lead.data), found = contacts(data);
    addIndex(result.leadsBySource, text(object(data.synx).source_id), lead);
    for (const email of found.emails) addIndex(result.leadsByEmail, emailNorm(email), lead);
    for (const phone of found.phones) addIndex(result.leadsByPhone, phoneNorm(phone), lead);
    addIndex(result.leadsByLinkedin, urlNorm(lead.linkedin_url), lead);
  }
  return result;
}
function replaceRow(rows, row) {
  const at = rows.findIndex((current) => current.id === row.id);
  if (at === -1) rows.push(row);
  else rows[at] = row;
}
function rebuildIndexes(index, companies, leads) {
  Object.assign(index, indexes(companies, leads));
}
function matchCompany(index, lead, extracted, planned) {
  const source = index.companiesBySource.get(text(lead.id));
  if (source && source.size === 1) return [...source.values()][0];
  return oneCandidate([
    [index.companiesByIco, [text(extracted.ico)]],
    [index.companiesByDomain, extracted.contacts.websites.map(domain)],
    [index.companiesByName, [(planned.country || 'CZ') + '\n' + planned.name_norm]],
  ]);
}
function matchLead(index, lead, extracted) {
  const source = index.leadsBySource.get(text(lead.id));
  if (source && source.size === 1) return [...source.values()][0];
  return oneCandidate([
    [index.leadsByLinkedin, [extracted.linkedin]],
    [index.leadsByEmail, extracted.contacts.emails.map(emailNorm)],
    [index.leadsByPhone, extracted.contacts.phones.map(phoneNorm)],
  ]);
}
function fillEmpty(current, incoming, keys) {
  const result = {};
  for (const key of keys) if (!text(current[key]) && text(incoming[key])) result[key] = incoming[key];
  return result;
}
function companyPatch(current, incoming) {
  return {
    ...fillEmpty(current, incoming, ['name', 'name_norm', 'country', 'segment', 'ico']),
    ...(Number(current.score || 0) === 0 && incoming.score ? { score: incoming.score } : {}),
    data: mergeData(current.data, incoming.data),
  };
}
function leadPatch(current, incoming) {
  return {
    ...fillEmpty(current, incoming, ['full_name', 'title', 'linkedin_url', 'xray_url', 'note']),
    data: mergeData(current.data, incoming.data),
  };
}
function changed(current, patch) {
  return Object.keys(patch).some((key) => !same(current[key], patch[key]));
}

function restClient(name, rawUrl, key, fixedOrigin) {
  const url = new URL(rawUrl || 'https://invalid');
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash ||
      !url.hostname.endsWith('.supabase.co') || (fixedOrigin && url.origin !== fixedOrigin)) {
    throw new Error(name + ': invalid Supabase URL');
  }
  if (!key || key.length < 20) throw new Error(name + ': missing usable service key');
  async function request(path, { method = 'GET', body, prefer } = {}) {
    const response = await fetch(url.origin + '/rest/v1/' + path, {
      method, redirect: 'error', signal: AbortSignal.timeout(30000),
      headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(name + ': HTTP ' + response.status);
    }
    if (response.status === 204) return null;
    return response.json();
  }
  return { origin: url.origin, request };
}
async function all(client, table, select = '*') {
  const rows = [];
  let after = null;
  while (true) {
    const query = new URLSearchParams({ select, order: 'id.asc', limit: String(PAGE) });
    if (after !== null) query.set('id', 'gt.' + after);
    const page = await client.request(table + '?' + query);
    if (!Array.isArray(page)) throw new Error(table + ': invalid page');
    rows.push(...page);
    if (page.length < PAGE) break;
    const next = text(page.at(-1).id);
    if (!next || next === after) throw new Error(table + ': pagination did not advance');
    after = next;
  }
  return rows;
}
async function insert(client, table, row) {
  const saved = await client.request(table + '?on_conflict=id', {
    method: 'POST', body: row, prefer: 'resolution=ignore-duplicates,return=representation',
  });
  if (!Array.isArray(saved) || saved.length !== 1) throw new Error(table + ': concurrent insert conflict');
  return saved[0];
}
async function patch(client, table, current, body) {
  const query = new URLSearchParams({ id: 'eq.' + current.id, zmeneno: 'eq.' + current.zmeneno });
  const saved = await client.request(table + '?' + query, { method: 'PATCH', body, prefer: 'return=representation' });
  if (!Array.isArray(saved) || saved.length !== 1) throw new Error(table + ': concurrent update conflict');
  return saved[0];
}

async function run({ source, destination, apply }) {
  if (source.origin === destination.origin) throw new Error('Synx source and Papayai destination must differ');
  const [sourceLeads, sourceNotes, companies, leads] = await Promise.all([
    all(source, 'leads'), all(source, 'lead_notes'), all(destination, 'li_companies'), all(destination, 'li_leads'),
  ]);
  const notesByLead = new Map();
  for (const note of sourceNotes) {
    const id = text(note.lead_id);
    if (!notesByLead.has(id)) notesByLead.set(id, []);
    notesByLead.get(id).push(note);
  }
  const stats = { source_leads: sourceLeads.length, source_notes: sourceNotes.length,
    companies_inserted: 0, companies_updated: 0, companies_unchanged: 0,
    leads_inserted: 0, leads_updated: 0, leads_unchanged: 0 };
  const index = indexes(companies, leads);

  for (const sourceLead of sourceLeads) {
    if (!text(sourceLead.id) || !text(sourceLead.name)) continue;
    const noteRows = notesByLead.get(text(sourceLead.id)) || [];
    const extracted = extractSource(sourceLead, noteRows);
    const companyPlan = plannedCompany(sourceLead, extracted);
    let company = matchCompany(index, sourceLead, extracted, companyPlan);
    if (!company) {
      company = apply ? await insert(destination, 'li_companies', companyPlan) : { ...companyPlan, zmeneno: '' };
      stats.companies_inserted++;
      replaceRow(companies, company);
      rebuildIndexes(index, companies, leads);
    } else {
      const body = companyPatch(company, companyPlan);
      if (changed(company, body)) {
        company = apply ? await patch(destination, 'li_companies', company, body) : { ...company, ...body };
        stats.companies_updated++;
        replaceRow(companies, company);
        rebuildIndexes(index, companies, leads);
      } else stats.companies_unchanged++;
    }

    const leadPlan = plannedLead(sourceLead, company.id, noteRows, extracted);
    let lead = matchLead(index, sourceLead, extracted);
    if (!lead) {
      lead = apply ? await insert(destination, 'li_leads', leadPlan) : { ...leadPlan, zmeneno: '' };
      stats.leads_inserted++;
      replaceRow(leads, lead);
      rebuildIndexes(index, companies, leads);
    } else {
      const body = leadPatch(lead, leadPlan);
      if (changed(lead, body)) {
        if (lead.company_id !== company.id) body.data = mergeData(body.data, { synx: { matched_company_id: company.id } });
        lead = apply ? await patch(destination, 'li_leads', lead, body) : { ...lead, ...body };
        stats.leads_updated++;
        replaceRow(leads, lead);
        rebuildIndexes(index, companies, leads);
      } else stats.leads_unchanged++;
    }
  }
  return stats;
}

async function main() {
  const apply = process.env.SYNX_IMPORT_APPLY === '1';
  if (apply && process.env.PAPAYAI_RUNTIME_AUTHORIZED !== '1') throw new Error('Synx import apply is not authorized');
  const source = restClient('Synx', process.env.SYNX_SUPABASE_URL, process.env.SYNX_SUPABASE_SERVICE_ROLE_KEY);
  const destination = restClient('Papayai', process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, DESTINATION);
  const stats = await run({ source, destination, apply });
  console.log('Synx import ' + (apply ? 'applied' : 'plan') + ': ' + JSON.stringify(stats));
}
if (require.main === module) main().catch((error) => {
  console.error('Synx import failed: ' + error.message);
  process.exitCode = 1;
});
module.exports = { run, extractSource, plannedCompany, plannedLead, companyPatch, leadPatch, matchCompany, matchLead, indexes };
