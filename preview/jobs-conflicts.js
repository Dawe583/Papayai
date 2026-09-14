/* Revize patri skladu, dialog jen porovnava a nabizi vedome rozhodnuti. */
(function () {
  'use strict';
  var E = window.Etalon;
  E.reviewJobs = function () {
    if (document.querySelector('[data-job-conflict-dialog]')) return;
    var s = E.sklad, items = s.conflicts();
    if (!items.length) return;
    var conflict = items[0], id = conflict.id;
    var local = E.data.db.zakazky.find(function (r) { return r.id === id; });
    var pending = E.data.fronta().find(function (p) { return p.kolekce === 'zakazky' && p.id === id; });
    var snapshot = JSON.stringify(local || null);
    var dialog = document.createElement('dialog');
    dialog.className = 'reliability-dialog'; dialog.dataset.jobConflictDialog = '';
    dialog.setAttribute('aria-labelledby','job-conflict-title');
    dialog.innerHTML = '<h2 id="job-conflict-title">Review a changed Job</h2><p>Another device changed this Job. Your unsent edit is still in memory.</p><h3>Your current edit</h3><pre data-local></pre><h3>Latest server version</h3><pre data-server></pre><p role="status"></p><div class="reliability-actions"><button type="button" class="neu-btn" data-close>Keep for later</button><button type="button" class="neu-btn" data-server-choice>Use server version</button><button type="button" class="neu-btn" data-local-choice>Resubmit my edit</button></div>';
    dialog.querySelector('[data-local]').textContent = pending && pending.smazano ? 'Delete this Job' : JSON.stringify(local, null, 2);
    dialog.querySelector('[data-server]').textContent = !conflict.server ? 'No server record' : conflict.server.smazano ? 'Deleted on another device' : JSON.stringify(conflict.server, null, 2);
    var focus = document.activeElement;
    function close() { dialog.close(); dialog.remove(); if (focus && focus.isConnected) focus.focus(); }
    dialog.querySelector('[data-close]').onclick = close;
    dialog.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
    function choose(keep) {
      var now = E.data.db.zakazky.find(function (r) { return r.id === id; });
      if (JSON.stringify(now || null) !== snapshot || !s.resolveConflict(id, keep, pending, conflict)) {
        dialog.querySelector('[role="status"]').textContent = 'The Job changed while this review was open. Close and review it again.';
        return;
      }
      close();
      if (keep) E.reliability.retry();
      if (E.app) E.app.prekresli();
    }
    dialog.querySelector('[data-local-choice]').onclick = function () { choose(true); };
    dialog.querySelector('[data-server-choice]').onclick = function () { choose(false); };
    document.body.appendChild(dialog); dialog.showModal(); dialog.querySelector('[data-close]').focus();
  };
}());
