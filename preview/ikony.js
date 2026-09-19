/* Consistent local UI symbols derived from Lucide's 24px outline grammar.
   Only the five paths used by glyph-only Papayai controls ship; no icon font,
   CDN or runtime package. */
window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  var CESTY = {
    minus: '<path d="M5 12h14"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M17 7 7 17M7 7l10 10"/>',
    'trash-2': '<path d="M4 6h16M9 6V4h6v2M6 6l1 14h10l1-14M10 10v6M14 10v6"/>',
    paperclip: '<path d="m21 21-4.3-4.3M16.25 3.5a4.5 4.5 0 0 0-6.36 0L3.5 9.9a4.5 4.5 0 0 0 6.36 6.36l6.39-6.39a2.5 2.5 0 0 0-3.54-3.54L6.5 12.1"/>'
  };

  var VYBER = [
    '[data-cislo-menis]', '[data-cislo-vic]', '[data-krok="-1"]', '[data-krok="1"]',
    '.q-hlas-zavri', '.q-chip .smaz',
    'button[aria-label="Close"]', 'button[aria-label="Dismiss"]',
    'button[aria-label="Zavřít"]',
    '.q-psaci-pole-sponka > span[aria-hidden="true"]',
    'button[aria-label="Delete expense"]'
  ].join(',');

  function svg(jmeno) {
    var obal = document.createElement('span');
    obal.innerHTML = '<svg class="ui-ikona" data-ikona="' + jmeno +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"' +
      ' stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      CESTY[jmeno] + '</svg>';
    return obal.firstChild;
  }

  function jmeno(el) {
    if (el.matches('[data-cislo-menis],[data-krok="-1"]')) return 'minus';
    if (el.matches('[data-cislo-vic],[data-krok="1"]')) return 'plus';
    if (el.matches('button[aria-label="Delete expense"]')) return 'trash-2';
    if (el.matches('.q-psaci-pole-sponka > span')) return 'paperclip';
    if (el.matches('.q-hlas-zavri,.q-chip .smaz')) return 'x';
    if (el.matches('button[aria-label="Close"],button[aria-label="Dismiss"],button[aria-label="Zavřít"]') &&
        /^[x×]$/i.test(el.textContent.trim())) return 'x';
    return null;
  }

  function nahrad(el) {
    if (!el || el.querySelector(':scope > svg.ui-ikona')) return;
    var druh = jmeno(el);
    if (!druh || !CESTY[druh]) return;
    el.textContent = '';
    el.appendChild(svg(druh));
  }

  function projdi(koren) {
    if (!koren) return;
    if (koren.nodeType === 1 && koren.matches(VYBER)) nahrad(koren);
    if (!koren.querySelectorAll) return;
    var vse = koren.querySelectorAll(VYBER);
    for (var i = 0; i < vse.length; i++) nahrad(vse[i]);
  }

  if (window.MutationObserver) {
    var cekaji = new Set();
    var naplanovano = false;
    function splachni() {
      naplanovano = false;
      var koreny = Array.from(cekaji);
      var mnozina = new Set(koreny);
      cekaji.clear();
      for (var i = 0; i < koreny.length; i++) {
        var koren = koreny[i];
        if (!koren.isConnected) continue;
        var rodic = koren.parentElement;
        while (rodic && !mnozina.has(rodic)) rodic = rodic.parentElement;
        if (!rodic) projdi(koren);
      }
    }
    new MutationObserver(function (zmeny) {
      for (var i = 0; i < zmeny.length; i++) {
        var uzly = zmeny[i].addedNodes;
        for (var j = 0; j < uzly.length; j++) if (uzly[j].nodeType === 1) cekaji.add(uzly[j]);
      }
      if (cekaji.size && !naplanovano) {
        naplanovano = true;
        queueMicrotask(splachni);
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { projdi(document); });
  else projdi(document);

  window.Etalon.ikony = { nahrad: nahrad, projdi: projdi, svg: svg };
})();
