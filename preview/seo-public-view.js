/* One public-only report, shared by bootstrap generation and the browser. */
(function () {
  'use strict';
  var browser = typeof window !== 'undefined';
  var model = browser ? window.Etalon.seoPublic : require('./seo-public.js');
  var LABELS = { technika: 'Technical', obsah: 'Content', stranka: 'On-page', schema: 'Structured data',
    rychlost: 'Performance', ai: 'AI discoverability', obrazky: 'Images' };
  function esc(value) { return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function render(input, status) {
    var value = model.sanitize(input);
    var heading = '<div class="public-seo-heading"><div><span class="public-seo-domain">dsak.tech</span><h2>Website health</h2></div>' +
      '</div>';
    var warning = status === 'error' ? '<p class="public-seo-status" role="status">Could not refresh. ' + (value ? 'The last valid snapshot stays visible.' : 'No saved measurement is available.') + '</p>' : '';
    var retry = '<button class="public-seo-refresh" type="button" data-public-refresh' + (status === 'loading' ? ' aria-disabled="true"' : '') + '>' +
      (status === 'loading' ? 'Refreshing public report' : 'Refresh public report') + '</button>';
    if (!value) return heading + '<p>No measurement available</p>' + warning + retry;
    var recorded = value.state === 'recorded';
    var age = value.measured_at ? Math.floor((Date.now() - Date.parse(value.measured_at)) / 86400000) : null;
    var freshness = age === null ? 'Measurement time not recorded' : age > 14 ? 'Stale measurement' : age > 8 ? 'Update due' : 'Recorded measurement';
    var score = recorded ? '<strong data-public-score>' + value.score + '<small>/100</small></strong>' : '';
    var scoreBar = recorded ? '<meter class="public-seo-score-meter" min="0" max="100" value="' + value.score +
      '" aria-label="Static audit score ' + value.score + ' out of 100">' + value.score + '</meter>' : '';
    var summary = '<div class="public-seo-summary"><p class="public-seo-state">' + score +
      '<span>' + (recorded ? freshness : value.state === 'blocked' ? 'Crawl blocked' : 'Site unavailable') + '</span></p>' + scoreBar +
      '<p>' + value.coverage.measured_pages + ' pages in the assessed sample. Content snapshot <time datetime="' +
      value.snapshot_date + '">' + value.snapshot_date + '</time>.</p>' +
      (value.measured_at ? '<p>Measured <time datetime="' + esc(value.measured_at) + '">' + esc(value.measured_at) + '</time>.</p>' : '') + '</div>';
    var categories = value.categories.map(function (category) {
      return '<div class="public-seo-category" data-public-category="' + category.id + '"><div><span>' + LABELS[category.id] +
        (category.proxy ? ' <span class="public-seo-proxy">Proxy</span>' : '') + '</span><b>' + category.score + '/100</b></div>' +
        '<meter min="0" max="100" value="' + category.score + '" aria-label="' + LABELS[category.id] + ': ' + category.score + ' out of 100">' + category.score + '</meter></div>';
    }).join('');
    var findings = value.findings.slice(0, 3).map(function (finding) {
      var copy = browser && window.Etalon.seoKarta ? window.Etalon.seoKarta.prelozNalez({kod:finding.code,zavaznost:finding.severity,text:''}).text : 'Audit check ' + finding.code;
      return '<li><strong>' + esc(copy) + '</strong><span>' + finding.count + ' recorded finding' + (finding.count === 1 ? '' : 's') + ' · ' + finding.code + '</span></li>';
    }).join('');
    var history = value.history.length < 2 ? '<p>History needs at least two recorded measurements.</p>' :
      '<ol class="public-seo-history">' + value.history.map(function (point) { return '<li><time datetime="' + esc(point.measured_at) + '">' + esc(point.measured_at) + '</time><b>' + point.score + '/100</b></li>'; }).join('') + '</ol>';
    return heading + summary + warning + '<details class="public-seo-details"><summary>View public report</summary><div class="public-seo-detail-body">' +
      '<p>Static HTML audit, not Google ranking. Only the assessed sample is covered. Proxies are not field Core Web Vitals.</p>' + categories +
      (findings ? '<h3>Priority findings</h3><ol class="public-seo-findings">' + findings + '</ol>' : '<p>No public findings recorded.</p>') +
      history + '<p>Method: static HTML audit' + (value.method_version ? ' ' + esc(value.method_version) : '; version not recorded') + '.</p>' + retry + '</div></details>';
  }
  var api = { render: render };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (!browser) return;
  window.Etalon.seoPublicView = api;
  api.mount = function () {
    var feed = window.Etalon.seoPublicFeed;
    if (!feed) return;
    function draw() {
      var state = feed.get();
      document.querySelectorAll('[data-public-seo]').forEach(function (host) {
        var details = host.querySelector('details'), open = details && details.open;
        var focused = host.contains(document.activeElement) ? document.activeElement : null;
        var focus = focused && focused.matches('summary') ? 'summary' : focused && focused.matches('[data-public-refresh]') ? '[data-public-refresh]' : '';
        host.innerHTML = render(state.snapshot, state.status);
        details = host.querySelector('details');
        if (details) details.open = open || window.location.hash === '#prihlaseni:public-report';
        if (focus && host.querySelector(focus)) host.querySelector(focus).focus({preventScroll:true});
        if (!host.__publicBound) {
          host.addEventListener('click', function (event) {
            var button = event.target.closest('[data-public-refresh]');
            if (button && button.getAttribute('aria-disabled') !== 'true') feed.refresh();
          });
          host.__publicBound = true;
        }
      });
    }
    draw();
    if (!api.unsubscribe) api.unsubscribe = feed.subscribe(draw);
  };
}());
