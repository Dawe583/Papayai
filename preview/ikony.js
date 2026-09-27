/* Mistni obrysove znacky v geometrii Lucide a sjednoteni tahu pres appku.
   Vlna 1 upgradu, agent 3 (soucastky a pohyb), uloha B6.

   PROC JE TO TADY A NE V MODULU. Kazda obrazovka si dosud kreslila znacky
   vlastni cestou: namereny tah 1.5 (81 znacek), 1.6 (11), 1.8 (2) a 121
   bez tahu vubec, konce jen u 36 z 215. Zadani chce tah 2, kulaté konce
   a mrizku 24 vsude. Obrazovky patri agentum vlny 2, takze se nesahaji:
   tenhle soubor je behova vrstva, ktera geometrii sjednoti dodatecne
   a modulum nabizi hotove znacky pres window.Etalon.ikony.svg.

   ODKUD JSOU CESTY. Balicek lucide-static 1.47.0 z npm (ISC licence),
   stazeny pres npm pack do scratchpadu a tam rozbaleny; do repozitare
   z nej nelezi ani jeden soubor. Cesty jsou opsane znak po znaku ze
   s/lucide/package/icons/*.svg vcetne licence v hlavicce kazdeho
   souboru. Kopirovat se smi jen Lucide (ISC), Apple SF Symbols nikdy.

   GEOMETRIE. Mrizka 24, tah 2, kulaté konce i spoje, bez vyplne. Sjednot
   nastavuje tah primo na prvek (el.style), protoze ho jinak prebije
   cizi CSS (app.css a etalon.css drzi 1.5). Sahne jen na obrysove znacky
   v mrizce 24; grafy, mrizku roku, jiskry a plne znacky (fill) necha
   byt. Zamerny duraz pres 2 (stisk 2.1, caru grafu 2.5) taky necha:
   sjednocuje se zaklad, ne signal stavu. */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  /* Presne cesty z lucide-static 1.47.0, s/lucide/package/icons/. Klic je
     jmeno souboru bez .svg, hodnota vnitrek znacky. Petice minus, plus, x,
     trash-2 a paperclip tu byla od zacatku; zbytek jsou znacky, ktere si
     moduly dosud kreslily vlastni cestou (chevron-down 24 uziti, sipky,
     check, search, calendar, clock, bell, user, download, info). */
  var CESTY = {
    minus: '<path d="M5 12h14"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    'trash-2': '<path d="M10 11v6"/><path d="M14 11v6"/>' +
      '<path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/>' +
      '<path d="M3 6h18"/>' +
      '<path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    paperclip: '<path d="m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551"/>',
    search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    calendar: '<path d="M8 2v3"/><path d="M16 2v3"/>' +
      '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/>' +
      '<path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/>' +
      '<circle cx="12" cy="7" r="4"/>',
    'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    'arrow-left': '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    download: '<path d="M12 15V3"/>' +
      '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>' +
      '<path d="m7 10 5 5 5-5"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/>' +
      '<path d="M12 8h.01"/>',
    settings: '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/>' +
      '<circle cx="12" cy="12" r="3"/>',
    command: '<path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"/>',
    'sliders-horizontal': '<path d="M10 5H3"/><path d="M12 19H3"/>' +
      '<path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/>' +
      '<path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/>' +
      '<path d="M8 12H3"/>',
    /* Osm znacek pro detail klienta, pridanych 27. zari 2026 pri sjednoceni
       18-klient a 46-klient. Pred tim je tahalo z CDN unpkg.com/lucide, coz
       bralo check.js (chyba v konzoli) a odporovalo PWA bez site. Cesty jsou
       opisane znak po znaku z lucide-static 1.48.0 (ISC), stejne jako vyse,
       takze do repa nejde ani jeden soubor balicku. */
    briefcase: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>' +
      '<rect width="20" height="14" x="2" y="6" rx="2"/>',
    tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/>' +
      '<circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
    'user-check': '<path d="m16 11 2 2 4-4"/>' +
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>' +
      '<circle cx="9" cy="7" r="4"/>',
    'user-x': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>' +
      '<circle cx="9" cy="7" r="4"/>' +
      '<line x1="17" x2="22" y1="8" y2="13"/><line x1="22" x2="17" y1="8" y2="13"/>',
    history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>' +
      '<path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
    'check-circle': '<path d="M21.801 10A10 10 0 1 1 17 3.335"/><path d="m9 11 3 3L22 4"/>',
    phone: '<path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"/>',
    'trending-up': '<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/>',
    mail: '<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/>' +
      '<rect x="2" y="4" width="20" height="16" rx="2"/>'
  };

  var VYBER = [
    '[data-cislo-menis]', '[data-cislo-vic]', '[data-krok="-1"]', '[data-krok="1"]',
    '.q-hlas-zavri', '.q-chip .smaz',
    'button[aria-label="Close"]', 'button[aria-label="Dismiss"]',
    'button[aria-label="Zavřít"]',
    '.q-psaci-pole-sponka > span[aria-hidden="true"]',
    'button[aria-label="Delete expense"]'
  ].join(',');

  /* Kontejnery, jejichz svg se nesmi dotknout ani sjednot: kresby grafu,
     mrizka roku, jiskry a sloupce. Pozna se podle predka, ne podle tridy
     samotneho svg, protoze kresba si tridy vymysli za behu. */
  var VYJIMKY = '.kresba, .graf, .mrizka, .bars, .spark, .q-graf, .q-mrizka';

  function svg(jmeno) {
    var obal = document.createElement('span');
    obal.innerHTML = '<svg class="ui-ikona" data-ikona="' + jmeno +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"' +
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

  /* Sjednoti tah obrysove znacky na 2 a konce na kulaté. Sahne jen na svg
     v mrizce 24 mimo grafy a mimo plne znacky (fill): 189 znacek v mrizce
     24 je obrysovych, jedna plna se nechava. Zamerny tah pres 2 (stisk)
     se nechava taky. Vola se pri startu i pri kazde zmene DOM, protoze
     moduly znacky dokresluji za behu. */
  function sjednotZnacku(el) {
    if (!el || el.nodeName !== 'svg') return;
    if (el.getAttribute('viewBox') !== '0 0 24 24') return;
    if (el.closest && el.closest(VYJIMKY)) return;
    var pln = (el.getAttribute('fill') || '').trim().toLowerCase();
    if (pln !== '' && pln !== 'none') return;
    var maTah = el.hasAttribute('stroke');
    var merTah = '';
    try {
      merTah = window.getComputedStyle ? window.getComputedStyle(el).stroke : '';
    } catch (chyba) { merTah = ''; }
    if (!maTah && (!merTah || merTah === 'none')) return;
    var tah = 0;
    try {
      var mer = window.getComputedStyle ? window.getComputedStyle(el).strokeWidth : '';
      tah = parseFloat(mer) || 0;
    } catch (chyba2) { tah = 0; }
    if (tah > 0 && tah >= 2) return;
    el.style.strokeWidth = '2';
    el.style.strokeLinecap = 'round';
    el.style.strokeLinejoin = 'round';
    if (maTah && !el.hasAttribute('fill')) el.setAttribute('fill', 'none');
  }

  function projdi(koren) {
    if (!koren) return;
    if (koren.nodeType === 1 && koren.matches(VYBER)) nahrad(koren);
    if (!koren.querySelectorAll) return;
    var vse = koren.querySelectorAll(VYBER);
    for (var i = 0; i < vse.length; i++) nahrad(vse[i]);
    var znacky = koren.querySelectorAll
      ? koren.querySelectorAll('svg')
      : [];
    if (koren.nodeName === 'svg') sjednotZnacku(koren);
    for (var j = 0; j < znacky.length; j++) sjednotZnacku(znacky[j]);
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

  var seznam = [];
  for (var klic in CESTY) {
    if (Object.prototype.hasOwnProperty.call(CESTY, klic)) seznam.push(klic);
  }
  window.Etalon.ikony = { nahrad: nahrad, projdi: projdi, svg: svg, seznam: seznam };
})();
