/* Public dsak.tech projection. No CRM, auth, URLs from findings or raw text.
   Legacy vzniklo is a content date, not a successful measurement heartbeat. */
(function () {
  'use strict';
  var HASHES = [
    '8ef1bfe92f1bd101da6fcc9b7b6b9e7f82569a49b8db227243426ba2696d908e',
    '5fd3adc50d105252238c1f2eb3311c916402b911c19e6d54cec86c7de9b904b2'
  ];
  var CATEGORIES = ['technika', 'obsah', 'stranka', 'schema', 'rychlost', 'ai', 'obrazky'];
  var SEVERITIES = ['kriticka', 'vysoka', 'stredni', 'nizka', 'info'];
  function object(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function number(v, max) { return Number.isInteger(v) && v >= 0 && v <= max; }
  function day(v) {
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
    var d = new Date(v + 'T00:00:00Z');
    return Number.isFinite(d.getTime()) && d.getTime() <= Date.now() + 300000 && d.toISOString().slice(0, 10) === v;
  }
  function project(input) {
    if (!object(input) || input.verze !== 1 || !day(input.vzniklo) ||
        !Array.isArray(input.weby) || input.weby.length > 8) return null;
    var matches = input.weby.filter(function (w) {
      return object(w) && HASHES.indexOf(w.otisk) !== -1;
    });
    if (matches.length !== 1) return null;
    var w = matches[0];
    if (['ok', 'chybi', 'zakazano'].indexOf(w.stav) === -1 ||
        !number(w.skore, 100) || !number(w.stranek, 50) ||
        !object(w.kategorie) || !Array.isArray(w.nalezy) || w.nalezy.length > 30) return null;
    var categories = [];
    for (var i = 0; i < CATEGORIES.length; i++) {
      var id = CATEGORIES[i], c = w.kategorie[id];
      if (!object(c) || !number(c.skore, 100) || typeof c.nahrada !== 'boolean') return null;
      categories.push({ id: id, score: c.skore, proxy: c.nahrada });
    }
    var findings = [], counts = Object.create(null);
    for (var j = 0; j < w.nalezy.length; j++) {
      var n = w.nalezy[j];
      if (!object(n) || typeof n.kod !== 'string' || !/^[A-Z][0-9]{2}$/.test(n.kod) ||
          SEVERITIES.indexOf(n.zavaznost) === -1) return null;
      var key = n.zavaznost + ':' + n.kod;
      if (!counts[key]) {
        counts[key] = { code: n.kod, severity: n.zavaznost, count: 0 };
        findings.push(counts[key]);
      }
      counts[key].count++;
    }
    findings.sort(function (a, b) {
      return SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity) ||
        b.count - a.count || a.code.localeCompare(b.code);
    });
    return {
      schema_version: 1, site_id: 'dsak-tech', canonical_url: 'https://www.dsak.tech/',
      state: w.stav === 'ok' ? 'recorded' : w.stav === 'chybi' ? 'unavailable' : 'blocked',
      snapshot_date: input.vzniklo, measured_at: null, last_success_at: null,
      run_id: null, source_commit: null, last_changed_at: null,
      method: 'static-html-audit', method_version: null,
      score: w.stav === 'ok' ? w.skore : null,
      coverage: { measured_pages: w.stranek, discovered_pages: null, failed_pages: null },
      categories: w.stav === 'ok' ? categories : [],
      findings: w.stav === 'ok' ? findings : [], history: []
    };
  }
  function timestamp(v) {
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(v) || !day(v.slice(0, 10))) return false;
    var d = new Date(v), canonical = v.length === 20 ? v.slice(0, -1) + '.000Z' : v;
    return Number.isFinite(d.getTime()) && d.getTime() <= Date.now() + 300000 && d.toISOString() === canonical;
  }
  function version(v) { return typeof v === 'string' && /^[0-9]+\.[0-9]+\.[0-9]+$/.test(v) && v.length <= 24; }
  function sanitize(v) {
    if (!object(v) || v.schema_version !== 1 || v.site_id !== 'dsak-tech' ||
        v.canonical_url !== 'https://www.dsak.tech/' || !day(v.snapshot_date) ||
        ['recorded', 'unavailable', 'blocked'].indexOf(v.state) < 0 ||
        v.method !== 'static-html-audit' || (v.method_version !== null && !version(v.method_version)) ||
        (v.measured_at !== null && !timestamp(v.measured_at)) ||
        (v.last_success_at !== null && !timestamp(v.last_success_at)) || !object(v.coverage) ||
        !number(v.coverage.measured_pages, 50) ||
        (v.coverage.discovered_pages !== null && !number(v.coverage.discovered_pages, 10000)) ||
        (v.coverage.failed_pages !== null && !number(v.coverage.failed_pages, 50)) ||
        !Array.isArray(v.categories) || !Array.isArray(v.findings) || v.findings.length > 30 ||
        !Array.isArray(v.history) || v.history.length > 52) return null;
    if (v.coverage.discovered_pages !== null && v.coverage.measured_pages + (v.coverage.failed_pages || 0) > v.coverage.discovered_pages) return null;
    if (v.measured_at === null ? v.last_success_at !== null || v.method_version !== null :
        v.method_version === null || (v.last_success_at !== null && Date.parse(v.last_success_at) > Date.parse(v.measured_at)) ||
        (v.state === 'recorded' && Date.parse(v.last_success_at) !== Date.parse(v.measured_at))) return null;
    var run = v.run_id == null ? null : v.run_id;
    var commit = v.source_commit == null ? null : v.source_commit;
    var changed = v.last_changed_at == null ? null : v.last_changed_at;
    if ((run !== null && (typeof run !== 'string' || !/^(?:[0-9]{1,20}\.[0-9]{1,6}|[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/.test(run))) ||
        (commit !== null && (typeof commit !== 'string' || !/^[0-9a-f]{40}$/.test(commit))) ||
        (changed !== null && (!timestamp(changed) || !v.measured_at || Date.parse(changed) > Date.parse(v.measured_at))) ||
        (v.measured_at === null && (run !== null || commit !== null))) return null;
    var recorded = v.state === 'recorded';
    if (recorded ? v.coverage.measured_pages === 0 || !number(v.score, 100) || v.categories.length !== CATEGORIES.length :
        v.score !== null || v.categories.length || v.findings.length) return null;
    var categories = [], seen = Object.create(null), findings = [], total = 0;
    for (var i = 0; i < v.categories.length; i++) {
      var c = v.categories[i];
      if (!object(c) || CATEGORIES.indexOf(c.id) < 0 || seen[c.id] || !number(c.score, 100) || typeof c.proxy !== 'boolean') return null;
      seen[c.id] = true;
      categories.push({ id: c.id, score: c.score, proxy: c.proxy });
    }
    seen = Object.create(null);
    for (var j = 0; j < v.findings.length; j++) {
      var n = v.findings[j];
      if (!object(n) || typeof n.code !== 'string' || !/^[A-Z][0-9]{2}$/.test(n.code) ||
          SEVERITIES.indexOf(n.severity) < 0 || !number(n.count, 30) || n.count === 0 || seen[n.severity + ':' + n.code]) return null;
      seen[n.severity + ':' + n.code] = true;
      total += n.count;
      findings.push({ code: n.code, severity: n.severity, count: n.count });
    }
    if (total > 30) return null;
    var history = [], previous = -Infinity;
    for (var k = 0; k < v.history.length; k++) {
      var h = v.history[k];
      if (!object(h) || !timestamp(h.measured_at) || Date.parse(h.measured_at) <= previous ||
          !number(h.score, 100) || !version(h.method_version) || h.method_version !== v.method_version || !v.last_success_at || Date.parse(h.measured_at) > Date.parse(v.last_success_at)) return null;
      previous = Date.parse(h.measured_at);
      history.push({ measured_at: h.measured_at, score: h.score, method_version: h.method_version });
    }
    return { schema_version: 1, site_id: 'dsak-tech', canonical_url: 'https://www.dsak.tech/',
      state: v.state, snapshot_date: v.snapshot_date, measured_at: v.measured_at, last_success_at: v.last_success_at,
      run_id: run, source_commit: commit, last_changed_at: changed,
      method: 'static-html-audit', method_version: v.method_version, score: v.score,
      coverage: { measured_pages: v.coverage.measured_pages, discovered_pages: v.coverage.discovered_pages, failed_pages: v.coverage.failed_pages },
      categories: categories, findings: findings, history: history };
  }
  function matchesHash(value) { return HASHES.indexOf(value) !== -1; }
  function legacy(value) {
    var clean = sanitize(value);
    if (!clean) return { kdy: '', weby: [] };
    var categories = {}, findings = [];
    clean.categories.forEach(function (c) {
      categories[c.id] = { skore: c.score, nahrada: c.proxy, vaha: null };
    });
    clean.findings.forEach(function (finding) {
      for (var i = 0; i < finding.count; i++) {
        findings.push({ kod: finding.code, zavaznost: finding.severity, text: finding.code,
          cesta: '', oprava: '', kategorie: '' });
      }
    });
    return { kdy: clean.snapshot_date, weby: [{ otisk: HASHES[0],
      stav: clean.state === 'recorded' ? 'ok' : clean.state === 'blocked' ? 'zakazano' : 'chybi',
      skore: clean.score, stranek: clean.coverage.measured_pages, kategorie: categories,
      nalezy: findings, minule: null, drift: [], posudek: '' }] };
  }
  var api = { project: project, sanitize: sanitize, matchesHash: matchesHash, legacy: legacy };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') {
    window.Etalon = window.Etalon || {};
    window.Etalon.seoPublic = api;
  }
}());
