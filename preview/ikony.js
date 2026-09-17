/* Consistent local UI symbols derived from Lucide's 24px outline grammar.
   Only the five paths used by glyph-only Papayai controls ship; no icon font,
   CDN or runtime package. */
window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  var CESTY = {
    minus: '<path d="M5 12h14"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    'trash-2': '<path d="M3 6h18M19 6l-1 14H6L5 6M8 6V4h8v2M10 11v5M14 11v5"/>',
    paperclip: '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>'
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
