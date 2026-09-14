/* Stav nacitani a potvrzeni zapisu cte jednu frontu. Provozni data
   zustavaji v pameti; varovani pri odchodu neni zaloha. */
(function () {
  'use strict';
  var E = window.Etalon;
  function stav() {
    var s = E.sklad, d = E.data;
    var x = s && s.stav ? s.stav() : {};
    var pending = d ? d.fronta().length : 0;
    var signed = !!(s && s.vazany());
    var offline = navigator.onLine === false || !!(s && !s.poSiti());
    var error = (s && s.potiz()) || '';
    var data = !signed ? 'signed-out' : x.nacteno ? 'loaded' :
      offline || error ? 'unavailable' : 'loading';
    var save = pending ? !signed || offline ? 'waiting' : error ? 'failed' : 'saving' :
      x.nacteno && signed ? 'saved' : 'idle';
    return { data: data, save: save, pending: pending, busy: !!x.bezi, error: error };
  }
  function odchod(e) {
    if (!stav().pending) return;
    e.preventDefault();
    e.returnValue = '';
  }
  function retry() {
    if (E.sklad && !E.sklad.stav().nacteno) return E.sklad.stahni(true);
    return E.sync ? E.sync.ted() : Promise.resolve();
  }
  function text(el, value) { if (el.textContent !== value) el.textContent = value; }
  var bar, label, retryButton, previousData;
  function kresli() {
    if (!bar) return;
    var x = stav();
    if (bar.hidden !== (x.save === 'idle')) bar.hidden = x.save === 'idle';
    if (bar.dataset.saveState !== x.save) bar.dataset.saveState = x.save;
    var pendingText = String(x.pending > 0);
    if (document.body.dataset.savePending !== pendingText) document.body.dataset.savePending = pendingText;
    var labels = { saved: 'Saved to server', saving: 'Saving changes', waiting: 'Changes waiting for connection', failed: 'Changes could not be saved' };
    text(label, (labels[x.save] || '') + (x.pending ? ' (' + x.pending + '). Keep this tab open.' : ''));
    if (retryButton.hidden !== !x.pending) retryButton.hidden = !x.pending;
    if (retryButton.disabled !== x.busy) retryButton.disabled = x.busy;
    if (previousData !== x.data) {
      previousData = x.data;
      if (E.app && E.app.prekresli) E.app.prekresli();
    }
  }
  var signout;
  function predOdhlasenim() {
    if (!stav().pending) return Promise.resolve(true);
    if (signout) return signout;
    signout = new Promise(function (resolve) {
      var dialog = document.createElement('dialog');
      dialog.className = 'reliability-dialog';
      dialog.setAttribute('aria-labelledby', 'pending-title');
      dialog.innerHTML = '<h2 id="pending-title">Changes are not saved yet</h2><p>Keep this tab open to save them. Discarding removes unsent work from this device.</p><p role="status"></p><div class="reliability-actions"><button type="button" class="neu-btn" data-wait>Keep working</button><button type="button" class="neu-btn" data-retry>Retry saving</button><button type="button" class="neu-btn" data-discard>Discard and sign out</button></div>';
      var focus = document.activeElement;
      function done(ok) { dialog.close(); dialog.remove(); signout = null; if (focus && focus.isConnected) focus.focus(); resolve(ok); }
      dialog.addEventListener('cancel', function (e) { e.preventDefault(); done(false); });
      dialog.querySelector('[data-wait]').onclick = function () { done(false); };
      dialog.querySelector('[data-discard]').onclick = function () { done(true); };
      dialog.querySelector('[data-retry]').onclick = function () {
        var button = this; button.disabled = true;
        retry().then(function () {
          button.disabled = false;
          if (!stav().pending) done(true);
          else text(dialog.querySelector('[role="status"]'), 'Changes are still waiting. Keep working or retry when connected.');
        });
      };
      document.body.appendChild(dialog); dialog.showModal();
      dialog.querySelector('[data-wait]').focus();
    });
    return signout;
  }
  function spust() {
    if (!document.body.classList.contains('app')) return;
    bar = document.createElement('aside');
    bar.className = 'reliability-status';
    bar.setAttribute('aria-label', 'Save status');
    bar.innerHTML = '<span role="status" aria-live="polite"></span><button type="button" class="neu-btn">Retry</button><button type="button" class="neu-btn" data-go="nastaveni">Details</button><button type="button" class="neu-btn" data-conflicts hidden>Review Jobs conflicts</button>';
    label = bar.querySelector('span'); retryButton = bar.querySelector('button');
    retryButton.onclick = retry;
    bar.querySelector('[data-conflicts]').onclick = function () { if (E.sklad.reviewConflicts) E.sklad.reviewConflicts(); };
    document.body.appendChild(bar);
    E.data.pri(kresli);
    window.addEventListener('online', kresli); window.addEventListener('offline', kresli);
    setInterval(function () {
      if (document.hidden) return;
      kresli();
      var button = bar.querySelector('[data-conflicts]');
      var hide = !(E.sklad.conflicts && E.sklad.conflicts().length);
      if (button.hidden !== hide) button.hidden = hide;
    }, 500);
    kresli();
  }
  E.reliability = { stav: stav, predOdhlasenim: predOdhlasenim, odchod: odchod, retry: retry };
  window.addEventListener('beforeunload', odchod);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', spust);
  else spust();
}());
