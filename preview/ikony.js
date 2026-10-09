/* Mistni obrysove znacky v geometrii Lucide a sjednoteni tahu pres appku.
   Vlna 1 upgradu, agent 3 (soucastky a pohyb), uloha B6.

   PROC JE TO TADY A NE V MODULU. Kazda obrazovka si dosud kreslila znacky
   vlastni cestou: namereny tah 1.5 (81 znacek), 1.6 (11), 1.8 (2) a 121
   bez tahu vubec, konce jen u 36 z 215. Zadani chce tah 2, kulaté konce
   a mrizku 24 vsude. Obrazovky patri agentum vlny 2, takze se nesahaji:
   tenhle soubor je behova vrstva, ktera geometrii sjednoti dodatecne
   a modulum nabizi hotove znacky pres window.Etalon.ikony.svg.

   ODKUD JSOU CESTY. Balicky lucide-static 1.47.0 a 1.48.0 z npm (ISC),
   stazene pres npm pack do scratchpadu; do repozitare z nich nelezi
   zadny soubor. Cesty jsou opsane znak po znaku ze s/lucide/package/
   icons/*.svg vcetne licence v hlavicce kazdeho souboru. Kopirovat se
   smi jen Lucide (ISC), Apple SF Symbols nikdy.

   GEOMETRIE. Mrizka 24, tah 2, kulaté konce i spoje, bez vyplne. Sjednot
   nastavuje tah primo na prvek (el.style), protoze ho jinak prebije
   cizi CSS (app.css a etalon.css drzi 1.5). Sahne jen na obrysove znacky
   v mrizce 24; grafy, mrizku roku, jiskry a plne znacky (fill) necha
   byt. Zamerny duraz pres 2 (stisk 2.1, caru grafu 2.5) taky necha:
   sjednocuje se zaklad, ne signal stavu. */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  /* Presne cesty z lucide-static 1.47.0 (a 1.48.0 u ikonek detailu
     klienta), s/lucide/package/icons/. Klic je jmeno souboru bez .svg,
     hodnota vnitrek znacky. Do repa z balicku nejde ani jeden soubor.

     CO TU ZUSTAVA A CO BYLO SMAZANO 2. RIJNA 2026. Slovnik mel 30
     položek, ale kreslilo se pet: minus, plus, x, trash-2 a paperclip,
     tyhle pykne VYBER podle selektoru na tlacitku. Tucet dalsich
     jmen nebylo kam vykreslit ani jednou: ne rendering (`jmeno()`), ani
     popisek v markupu. Zmereno 2. rijna 2026 pres cely repo:

      * `data-ikona="..."` se v repu objevuje jen v
        `preview/screens/18-klient.html`, 14x (radky 376, 467, 515,
        518, 519, 535, 549, 586, 592, 595, 596, 598, 611 a 626),
        a jmenuje 13 ruznych ikon: `mail` se opakuje dvakrat
        (586 a 596). Z tech zadna neni `x`, takze vsech 13 jmen
        zustalo jen kvuli markupu.
      * mimo tenhle fragment neni `data-ikona` nikde, ani v
        `preview/moduly/*.js` (prevereno grepem 6. rijna 2026).

     Tech trinact set jmen se nesmazalo, protoze kresba detailu
     klienta si cestu pise primo do markupu a je s CESTY shodna
     bajt po bajtu. K 2. rijna 2026 byly nepouzivane arrow-right, bell,
     calendar, command, download, info, settings a sliders-horizontal z CESTY
     smazane. 9. rijna 2026 se arrow-right, calendar a info vratily v knihovne.
     Knihovna byla 9. rijna 2026 sjednocena s D60: 89 pojmenovanych glyphu
     ve 23 rodinach; dve animovane fajfky prevodu zustaly vlastnimi stavy.
     Cesty jsou z lucide-static 1.48.0 (ISC), brana porovnava byte po bytu. */
  var CESTY = {
    minus: '<path d="M5 12h14"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/>' +
      '<path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    menu: '<path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    'trash-2': '<path d="M10 11v6"/><path d="M14 11v6"/>' +
      '<path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/>' +
      '<path d="M3 6h18"/>' +
      '<path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    paperclip: '<path d="m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    'arrow-left': '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/>' +
      '<circle cx="12" cy="7" r="4"/>',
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
      '<rect x="2" y="4" width="20" height="16" rx="2"/>',
    inbox: '<path d="M4 4h16l2 10v5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-5z"/>' +
      '<path d="M2 14h5l2 3h6l2-3h5"/>',
    wallet: '<rect x="3" y="5" width="18" height="15" rx="2"/>' +
      '<path d="M3 8h15a3 3 0 0 1 3 3v3h-5a2 2 0 0 1 0-4h5"/><path d="M17 12h.01"/>',
    /* Kalendář je lucide, ne mřížka dnů: `preview/knihovna.html:2841`
       nese tuto geometrii doslova a brána ikony ji porovnává bajt po
       bajtu. Mřížka dnů se kreslí jinde, kde je kýžená. */
    calendar: '<path d="M8 2v3"/><path d="M16 2v3"/>' +
      '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/>',
    'git-branch': '<circle cx="6" cy="3" r="2"/><circle cx="6" cy="21" r="2"/>' +
      '<circle cx="18" cy="6" r="2"/><path d="M6 5v14M18 8a6 6 0 0 1-6 6H6"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    radar: '<circle cx="12" cy="12" r="9"/><path d="M12 3v9l6.4 6.4M12 12l7-7"/>',
    'chart-column': '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
    workflow: '<rect x="3" y="3" width="7" height="7" rx="1"/>' +
      '<rect x="14" y="14" width="7" height="7" rx="1"/><path d="M10 6h3a2 2 0 0 1 2 2v6M14 17h-3a2 2 0 0 1-2-2v-2"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/>' +
      '<path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/>',
    'layout-dashboard': '<rect x="3" y="3" width="8" height="8" rx="1"/>' +
      '<rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/>' +
      '<rect x="3" y="13" width="8" height="8" rx="1"/>',
    'file-text': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>' +
      '<path d="M14 2v6h6M8 13h8M8 17h8"/>',
    database: '<ellipse cx="12" cy="5" rx="9" ry="3"/>' +
      '<path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3"/>',
    /* Knihovna sjednocuje 23 glyphu ve 15 rodinach, zmerenych 9. rijna 2026.
       Cesty jsou opsane z lucide-static 1.48.0 (ISC); dve animovane fajfky
       prevodu zustavaji vlastnimi stavovymi znackami kvuli pathLength. */
    'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    circle: '<circle cx="12" cy="12" r="10"/>',
    'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    bold: '<path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8"/>',
    italic: '<line x1="19" x2="10" y1="4" y2="4"/>' +
      '<line x1="14" x2="5" y1="20" y2="20"/>' +
      '<line x1="15" x2="9" y1="4" y2="20"/>',
    underline: '<path d="M6 4v6a6 6 0 0 0 12 0V4"/>' +
      '<line x1="4" x2="20" y1="20" y2="20"/>',
    strikethrough: '<path d="M16 4H9a3 3 0 0 0-2.83 4"/>' +
      '<path d="M14 12a4 4 0 0 1 0 8H6"/>' +
      '<line x1="4" x2="20" y1="12" y2="12"/>',
    list: '<path d="M3 5h.01"/><path d="M3 12h.01"/><path d="M3 19h.01"/>' +
      '<path d="M8 5h13"/><path d="M8 12h13"/><path d="M8 19h13"/>',
    'layout-grid': '<rect width="7" height="7" x="3" y="3" rx="1"/>' +
      '<rect width="7" height="7" x="14" y="3" rx="1"/>' +
      '<rect width="7" height="7" x="14" y="14" rx="1"/>' +
      '<rect width="7" height="7" x="3" y="14" rx="1"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/>' +
      '<path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/>' +
      '<path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/>' +
      '<path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/>' +
      '<path d="m19.07 4.93-1.41 1.41"/>',
    upload: '<path d="M12 3v12"/><path d="m17 8-5-5-5 5"/>' +
      '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>' +
      '<path d="M16 3.128a4 4 0 0 1 0 7.744"/>' +
      '<path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/>' +
      '<path d="M12 8h.01"/>'
  };

  /* data-krok nese dve ruzne veci: u .q-cislo je to velikost kroku cisla
     (data-krok="1" znamená po jednom), u tlacitka .q-tym-volic je to
     kolik lidi tlacitko ubere nebo prida. Bez :not(.q-cislo) se ciselnik
     s krokem jedna spadal do druhe veci a nahrad() mu vymetl vsechny
     deti a nechal v sobe jednu plusovou ikonu: ZMERENO v Chromiu nad
     sestavenou appkou na scenari, kde ma paka Time off krok 1. */
  var VYBER = [
    '[data-cislo-menis]', '[data-cislo-vic]',
    '[data-krok="-1"]:not(.q-cislo)', '[data-krok="1"]:not(.q-cislo)',
    '.q-hlas-zavri', '.q-chip .smaz', 'button.q-hledani-clear',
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
    if (el.matches('[data-cislo-menis],[data-krok="-1"]:not(.q-cislo)')) return 'minus';
    if (el.matches('[data-cislo-vic],[data-krok="1"]:not(.q-cislo)')) return 'plus';
    if (el.matches('button[aria-label="Delete expense"]')) return 'trash-2';
    if (el.matches('.q-psaci-pole-sponka > span')) return 'paperclip';
    if (el.matches('.q-hlas-zavri,.q-chip .smaz,button.q-hledani-clear')) return 'x';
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

  /** One restrained outline symbol replaces text drawings in empty states. */
  function prazdno(jmeno) {
    var obrazek = svg(CESTY[jmeno] ? jmeno : 'inbox');
    return '<span class="empty-illustration" aria-hidden="true">' +
      obrazek.outerHTML + '</span>';
  }

  function naplnPrazdneIkony(koren) {
    if (!koren || !koren.querySelectorAll) return;
    var polozky = [];
    if (koren.matches && koren.matches('[data-empty-icon]')) polozky.push(koren);
    polozky = polozky.concat([].slice.call(koren.querySelectorAll('[data-empty-icon]')));
    polozky.forEach(function (el) {
      if (el.dataset.emptyReady === '1') return;
      var obrazek = svg(CESTY[el.dataset.emptyIcon] ? el.dataset.emptyIcon : 'inbox');
      el.classList.add('empty-illustration');
      el.setAttribute('aria-hidden', 'true');
      el.textContent = '';
      el.appendChild(obrazek);
      el.dataset.emptyReady = '1';
    });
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
    naplnPrazdneIkony(koren);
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
  window.Etalon.ikony = { nahrad: nahrad, prazdno: prazdno, projdi: projdi, svg: svg, seznam: seznam };
})();
