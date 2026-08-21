/* Ikony appky. Jeden soubor, dvě role.

   1. V PROHLÍŽEČI je to sada, tedy součástka: window.Etalon.ikony vrací
      kresbu (kresba) nebo hotovou značku (ikona). Sám od sebe nic
      nevykreslí a na nic nesahá.
   2. POD NODEM je to pořád generátor ikon appky na plochu telefonu,
      tedy PNG do /icons z loga a designu medailonu. Ten kód běží jenom
      při přímém spuštění (node preview/icons.js), viz větev na konci
      souboru; v prohlížeči se nespustí ani nevyhodnotí.

   PŮVOD KRESBY. Sada je přepsaná z Lucide 1.33.0, licence ISC,
   Copyright (c) 2026 Lucide Icons and Contributors. Licence dovoluje
   užití, kopii i úpravu, takže se kresba přebrat smí. Do repozitáře
   nešel ani jeden soubor z balíčku, jen data cest, přepsaná do tabulky
   SADA níž. Apple SF Symbols se sem nesmí ani omylem: jejich licence
   zakazuje šíření kresby mimo platformy Applu a appka by se tím stala
   nešiřitelnou.

   JEDNA GEOMETRIE, a je to celý smysl souboru. Do dneška kreslila každá
   obrazovka svoje značky sama: živá plocha 3,5 az 20,5 z 24 a tah 1.5
   z listu, vedle toho 1.6 v drobných cestách (09-kasa, 23-vyhled,
   .back, .datum .klic) a 1.2 v radaru. Vedle sebe to bylo vidět.
   Sada má jednu mřížku 24 a jeden tah 2, zaoblené konce i spoje,
   fill none a stroke currentColor. Nic jiného v ní není.

   TAH, VÝPLŇ A KONCE JDOU DO STYLU PRVKU, NE DO ATRIBUTU, a to
   schválně: pravidlo z listu (.slot svg { stroke-width: 1.5 }) atribut
   přebije, styl prvku nepřebije. Sada tím drží tah i na obrazovkách,
   do kterých nesmím sáhnout. BARVA zůstává atributem stroke, aby ji
   list směl obarvit tokenem; ikona sama žádnou barvu nezná, dědí
   currentColor, takže je na stole i na telefonu tatáž. shoda.js má na
   barvu toleranci nula a tohle je ten důvod.

   VELIKOST JDE Z TOKENU. ikona('house', { velikost: 'm' }) sází
   width: var(--ikona-m, 20px). Token nikdo definovat nemusí, pak platí
   záložní číslo; kdo ho definuje (patří do bloku tokenů v etalon.css,
   ten vlastní A2), mění velikost celé sady na jednom místě.

   KDO SI CO MÁ VZÍT. Tabulka ROLE je předávka: role appky vlevo, jméno
   ikony vpravo. Kdo dneska kreslí značku vlastní cestou (data.js
   MODULY, app.js PATA, fragmenty obrazovek), ať volání nahradí za
   kresba(role) nebo ikona(role) a vlastní cestu smaže.

   ZMĚŘENO, NE POSOUZENO OKEM. Sada se vložila do sestaveného
   /index.html a vykreslila dvakrát, v .dock .slot (list má na tah 1.5)
   a v .s-kasa .cesty (1.6), na všech pěti příčkách žebříku. Z 760
   vzorků vyšel jeden tah (computed stroke-width 2px), jedna mřížka
   (viewBox 0 0 24 24), jedna výplň (none), zaoblené konce i spoje
   všude, každá kresba uvnitř mřížky podle getBBox a barva podle hnízda,
   tedy zděděná. Vad nula. Až bude sada v sestavení, patří tohle měření
   do check.js a vlastní ho D1.

   DO SESTAVENÍ SE TENHLE SOUBOR ZATÍM NEDOSTANE. build.py skládá
   jmenovaný seznam (data.js, gh.js, ... , povel.js) a icons.js v něm
   není, protože ve vlně 0 se registrovaly jen soubory, které tehdy
   neexistovaly, a icons.js existoval jako generátor PNG. Kdo vlastní
   build.py, ať ho přidá PŘED data.js: MODULY si pak vezmou kresbu
   odsud a nemusí ji nosit v sobě.
*/

(function () {
  'use strict';

  // Mřížka a tah. Jsou to čísla sady, ne návrh: kdo je změní, změní
  // všechny ikony naráz, a o to jde. Mřížka 24 je Lucide, tah 2 taky.
  var MRIZKA = 24;
  var TAH = 2;

  // Žebřík velikostí. Jména jsou tokeny --ikona-xs az --ikona-xl,
  // čísla jsou záložní hodnoty pro případ, že token nikdo nedefinoval.
  // Appka dneska sází 12, 13, 14, 16, 18, 20, 24 a 28 bodů, tedy osm
  // různých velikostí bez pravidla. Žebřík má pět příček a mezi 12 a 14
  // není rozdíl, který by šel na displeji poznat; kdo přesto potřebuje
  // jiné číslo, pošle ho místo jména a vzdá se tokenu.
  var VELIKOSTI = { xs: 14, s: 16, m: 20, l: 24, xl: 28 };

  // KRESBA. Jméno je jméno z Lucide, obsah je vnitřek jeho <svg>, tedy
  // bez hlavičky a bez jediného atributu barvy nebo tahu: to všechno
  // sází ikona() a nesmí to viset na kresbě, jinak by se sada rozjela
  // ikonu po ikoně, přesně jak se rozjela ta dnešní.
  var SADA = {
    // moduly a lista
    'house': '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    'credit-card': '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>',
    'trending-up': '<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/>',
    'briefcase': '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
    'inbox': '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    'search': '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
    'archive': '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
    'bookmark-check': '<path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"/><path d="m9 10 2 2 4-4"/>',
    'radar': '<path d="M19.07 4.93A10 10 0 0 0 6.99 3.34"/><path d="M4 6h.01"/><path d="M2.29 9.62A10 10 0 1 0 21.31 8.35"/><path d="M16.24 7.76A6 6 0 1 0 8.23 16.67"/><path d="M12 18h.01"/><path d="M17.99 11.66A6 6 0 0 1 15.77 16.67"/><circle cx="12" cy="12" r="2"/><path d="m13.41 10.59 5.66-5.66"/>',
    'git-branch': '<path d="M15 6a9 9 0 0 0-9 9V3"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/>',
    'file-text': '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    'sliders-horizontal': '<path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/>',
    'layout-grid': '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    'upload': '<path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
    'audio-lines': '<path d="M2 10v3"/><path d="M6 6v11"/><path d="M10 3v18"/><path d="M14 8v7"/><path d="M18 5v13"/><path d="M22 10v3"/>',
    'sun': '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    // navigace
    'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'chevron-up': '<path d="m18 15-6-6-6 6"/>',
    'chevrons-up-down': '<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>',
    'arrow-left': '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    'arrow-up': '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
    'arrow-down': '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
    'arrow-up-down': '<path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/>',
    // ukony
    'plus': '<path d="M5 12h14"/><path d="M12 5v14"/>',
    'x': '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    'check': '<path d="M20 6 9 17l-5-5"/>',
    'pencil': '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
    'square-pen': '<path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z"/>',
    'trash-2': '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    'copy': '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    'download': '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
    'filter': '<path d="M10 20a1 1 0 0 0 .553.895l2 1A1 1 0 0 0 14 21v-7a2 2 0 0 1 .517-1.341L21.74 4.67A1 1 0 0 0 21 3H3a1 1 0 0 0-.742 1.67l7.225 7.989A2 2 0 0 1 10 14z"/>',
    'refresh-cw': '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    'external-link': '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    'send': '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
    // stav a hlasky
    'circle': '<circle cx="12" cy="12" r="10"/>',
    'circle-check': '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    'circle-alert': '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
    'triangle-alert': '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    'info': '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    'loader-circle': '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',
    'bell': '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
    // obsah
    'calendar': '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/>',
    'clock': '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    'tag': '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><path d="M7.5 7.5h.01"/>',
    'user': '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    'users': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>',
    'building-2': '<path d="M10 12h4"/><path d="M10 8h4"/><path d="M14 21v-3a2 2 0 0 0-4 0v3"/><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"/><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/>',
    'mail': '<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/>',
    'phone': '<path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"/>',
    'wallet': '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    'receipt': '<path d="M12 17V7"/><path d="M16 8h-6a2 2 0 0 0 0 4h4a2 2 0 0 1 0 4H8"/><path d="M4 3a1 1 0 0 1 1-1 1.3 1.3 0 0 1 .7.2l.933.6a1.3 1.3 0 0 0 1.4 0l.934-.6a1.3 1.3 0 0 1 1.4 0l.933.6a1.3 1.3 0 0 0 1.4 0l.933-.6a1.3 1.3 0 0 1 1.4 0l.934.6a1.3 1.3 0 0 0 1.4 0l.933-.6A1.3 1.3 0 0 1 19 2a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1 1.3 1.3 0 0 1-.7-.2l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.934.6a1.3 1.3 0 0 1-1.4 0l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-1.4 0l-.934-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-.7.2 1 1 0 0 1-1-1z"/>',
    'banknote': '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
    'folder': '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
    // system
    'settings': '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>',
    'keyboard': '<path d="M10 8h.01"/><path d="M12 12h.01"/><path d="M14 8h.01"/><path d="M16 12h.01"/><path d="M18 8h.01"/><path d="M6 8h.01"/><path d="M7 16h10"/><path d="M8 12h.01"/><rect width="20" height="16" x="2" y="4" rx="2"/>',
    'database': '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5V19A9 3 0 0 0 21 19V5"/><path d="M3 12A9 3 0 0 0 21 12"/>',
    'lock': '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    'key': '<path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/>',
    'log-out': '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>',
    'moon': '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
    'cloud-off': '<path d="M10.94 5.274A7 7 0 0 1 15.71 10h1.79a4.5 4.5 0 0 1 4.222 6.057"/><path d="M18.796 18.81A4.5 4.5 0 0 1 17.5 19H9A7 7 0 0 1 5.79 5.78"/><path d="m2 2 20 20"/>',
    'link': '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    // git a cisla
    'git-commit-horizontal': '<circle cx="12" cy="12" r="3"/><line x1="3" x2="9" y1="12" y2="12"/><line x1="15" x2="21" y1="12" y2="12"/>',
    // Svislý commit je v sadě proto, že přesně tuhle značku kreslí
    // dneska GitHub (32-github.html) i řádek připojení v Settings.
    // Vodorovný se hodí do řádku textu, svislý do hlavičky oddílu.
    'git-commit-vertical': '<path d="M12 3v6"/><circle cx="12" cy="12" r="3"/><path d="M12 15v6"/>',
    'git-pull-request': '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M13 6h3a2 2 0 0 1 2 2v7"/><line x1="6" x2="6" y1="9" y2="21"/>',
    'git-merge': '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M6 21V9a9 9 0 0 0 9 9"/>',
    'chart-line': '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="m19 9-5 5-4-4-3 3"/>',
    'chart-column': '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
    'trending-down': '<path d="M16 17h6v-6"/><path d="m22 17-8.5-8.5-5 5L2 7"/>',
    // povel
    'command': '<path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"/>',
    'corner-down-left': '<path d="M20 4v7a4 4 0 0 1-4 4H4"/><path d="m9 10-5 5 5 5"/>',
    'ellipsis': '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    // vzorník součástek. Appka sazbu neformátuje, ale knihovna.html na
    // téhle sedmičce ukazuje rodinu Toggle a bočnici, a kreslí si je
    // dneska sama tahem 1.5. Sada je má proto, aby vzorník ukazoval
    // součástku, ne cizí kresbu vedle ní.
    'bold': '<path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8"/>',
    'italic': '<line x1="19" x2="10" y1="4" y2="4"/><line x1="14" x2="5" y1="20" y2="20"/><line x1="15" x2="9" y1="4" y2="20"/>',
    'underline': '<path d="M6 4v6a6 6 0 0 0 12 0V4"/><line x1="4" x2="20" y1="20" y2="20"/>',
    'strikethrough': '<path d="M16 4H9a3 3 0 0 0-2.83 4"/><path d="M14 12a4 4 0 0 1 0 8H6"/><line x1="4" x2="20" y1="12" y2="12"/>',
    'menu': '<path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16"/>',
    'list': '<path d="M3 5h.01"/><path d="M3 12h.01"/><path d="M3 19h.01"/><path d="M8 5h13"/><path d="M8 12h13"/><path d="M8 19h13"/>',
    'align-left': '<path d="M21 5H3"/><path d="M15 12H3"/><path d="M17 19H3"/>'
  };

  // PŘEDÁVKA. Role appky vlevo, jméno ikony vpravo. Vlevo stojí vnitřní
  // jména (kam u modulů, klíč úkonu, jméno stavu), protože na těch visí
  // adresy a historie a přejmenovat je nemá cenu; vpravo jméno z Lucide,
  // aby se kresba dala dohledat u zdroje.
  //
  // Klienti jsou 'archive', tedy kartotéka, což je táž značka, jakou
  // obrazovka kreslí dneska. Kdyby C3 chtěl lidi místo kartotéky, sada
  // má i 'users' a je to jeho rozhodnutí, ne moje.
  var ROLE = {
    // moduly, data.js MODULY
    prehled: 'house', kasa: 'credit-card', vyhled: 'trending-up',
    zakazky: 'briefcase', hromadka: 'inbox', hledani: 'search',
    klienti: 'archive', sliby: 'bookmark-check', radar: 'radar',
    github: 'git-branch', report: 'file-text', nastaveni: 'sliders-horizontal',
    // pata a lišta, app.js PATA
    nabidka: 'layout-grid', ukony: 'upload', nahravani: 'audio-lines',
    skin: 'sun', skinNoc: 'moon',
    // cesty
    zpet: 'chevron-left', dal: 'chevron-right', rozbal: 'chevron-down',
    sbal: 'chevron-up', razeni: 'chevrons-up-down', ven: 'external-link',
    // úkony
    pridat: 'plus', zavrit: 'x', hotovo: 'check', upravit: 'square-pen',
    psat: 'pencil', smazat: 'trash-2', kopie: 'copy', stahnout: 'download',
    filtr: 'filter', obnovit: 'refresh-cw', poslat: 'send',
    // stav a hlášky, tedy stoh podle Sonneru z B5
    uspech: 'circle-check', chyba: 'circle-alert', pozor: 'triangle-alert',
    poznamka: 'info', ceka: 'loader-circle', zvoneni: 'bell',
    // obsah appky
    termin: 'calendar', cas: 'clock', stitek: 'tag', klient: 'user',
    lide: 'users', firma: 'building-2', posta: 'mail', telefon: 'phone',
    penize: 'wallet', faktura: 'receipt', castka: 'banknote',
    slozka: 'folder',
    // systém
    nastroje: 'settings', klavesnice: 'keyboard', data: 'database',
    zamek: 'lock', klic: 'key', odhlasit: 'log-out',
    pripojeni: 'link', offline: 'cloud-off',
    // GitHub a čísla
    commit: 'git-commit-vertical', pr: 'git-pull-request',
    slouceni: 'git-merge', graf: 'chart-line', sloupce: 'chart-column',
    pokles: 'trending-down',
    // povelová paleta z B5
    povel: 'command', enter: 'corner-down-left', vic: 'ellipsis'
  };

  // Ptát se přes hasOwnProperty, ne přes SADA[co]: jméno 'constructor'
  // nebo 'toString' by z prototypu vrátilo pravdu a sada by pak sázela
  // funkci místo kresby.
  function ma(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  function jmeno(co) {
    if (typeof co !== 'string') return null;
    if (ma(SADA, co)) return co;
    if (ma(ROLE, co) && ma(SADA, ROLE[co])) return ROLE[co];
    return null;
  }

  // Vnitřek značky, tedy to, co se dneska sází do m.ico. Kdo má vlastní
  // <svg> a chce jenom kresbu, bere tohle; hlavičku si pak ale hlídá sám
  // a sada za její tah neručí.
  function kresba(co) {
    var j = jmeno(co);
    if (!j) { chybi(co); return ''; }
    return SADA[j];
  }

  function mira(v) {
    if (typeof v === 'number' && v > 0) return { px: v, token: null };
    var k = v || 'm';
    if (!ma(VELIKOSTI, k)) k = 'm';
    return { px: VELIKOSTI[k], token: '--ikona-' + k };
  }

  function ochrana(t) {
    return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // Hotová značka. volby: velikost (jméno žebříku nebo číslo v bodech),
  // trida (další třída navíc k .ikona), popis (co ikona říká člověku).
  //
  // Bez popisu je ikona ozdoba vedle textu a jde ze čtečky pryč
  // (aria-hidden). S popisem je to obrázek a nese jméno. Třetí možnost,
  // tedy ikona jako jediný obsah tlačítka bez popisu, je vada
  // přístupnosti a sada ji nemá jak poznat; hlídá to projdi.js na
  // tlačítkách.
  function ikona(co, volby) {
    var j = jmeno(co);
    if (!j) { chybi(co); return ''; }
    var v = volby || {};
    var m = mira(v.velikost);
    var d = m.token ? 'var(' + m.token + ', ' + m.px + 'px)' : m.px + 'px';
    // flex: none je součást geometrie, ne sazba: ikona v pružném řádku
    // se bez něj smrskne a mřížka 24 přestane platit.
    var styl = 'width:' + d + ';height:' + d + ';flex:none;fill:none;' +
      'stroke-width:var(--ikona-tah, ' + TAH + ');' +
      'stroke-linecap:round;stroke-linejoin:round';
    return '<svg class="ikona' + (v.trida ? ' ' + v.trida : '') + '"' +
      ' viewBox="0 0 ' + MRIZKA + ' ' + MRIZKA + '"' +
      ' style="' + styl + '" stroke="currentColor" focusable="false"' +
      (v.popis ? ' role="img" aria-label="' + ochrana(v.popis) + '"'
               : ' aria-hidden="true"') +
      '>' + SADA[j] + '</svg>';
  }

  // Chybějící jméno appku nezastaví, jenom se ozve. Ikona je ozdoba
  // vedle textu; vyhozená výjimka by kvůli překlepu ve jméně shodila
  // celou obrazovku, a to je horší než chybějící značka. Ozve se
  // varováním, ne chybou, aby brány padaly na vadách kresby, ne na
  // hlášce o ní.
  var reklamovano = {};
  function chybi(co) {
    if (reklamovano[co]) return;
    reklamovano[co] = 1;
    if (typeof console !== 'undefined' && console.warn) {
      console.warn('ikony: ' + co + ' v sadě není');
    }
  }

  function seznam() { return Object.keys(SADA).sort(); }

  var api = {
    MRIZKA: MRIZKA, TAH: TAH, VELIKOSTI: VELIKOSTI,
    sada: SADA, role: ROLE,
    kresba: kresba, ikona: ikona, seznam: seznam,
    zdroj: 'Lucide 1.33.0, ISC'
  };

  if (typeof window !== 'undefined') {
    window.Etalon = window.Etalon || {};
    window.Etalon.ikony = api;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();

/* ============================================================
   GENERÁTOR IKON APPKY NA PLOCHU. Druhá role souboru a starší z obou.
   Pouští se ručně:  node preview/icons.js

   Ikona je vlastně medailon bez vroubkovaného prstence: černá eloxovaná
   destička, bílá rytina loga, jedno světlo zleva nahoře. Se sadou výš
   nemá společnou kresbu, jenom soubor, a je to tak schválně: tohle je
   obrázek pro systém telefonu, ne součástka appky.

   Podmínka je celá o tom, aby tenhle blok v prohlížeči neožil: v appce
   require ani module neexistují, takže se větev ani nevyhodnotí.
   ============================================================ */
if (typeof require !== 'undefined' && typeof module !== 'undefined' &&
    require.main === module) {
  var fs = require('fs');
  var path = require('path');
  var chromium = require(process.env.PLAYWRIGHT_PATH || '/opt/node22/lib/node_modules/playwright').chromium;

  var root = path.resolve(__dirname, '..');
  var css = fs.readFileSync(path.join(root, 'preview/etalon.css'), 'utf8');
  var logo = (css.match(/--logo:\s*url\("([^"]+)"\)/) || [])[1];
  if (!logo) { console.error('logo se nepodařilo najít v etalon.css'); process.exit(1); }

  var out = path.join(root, 'icons');
  fs.mkdirSync(out, { recursive: true });

  // velikost, jméno, podíl loga na ploše, zaoblení v procentech
  var IKONY = [
    { s: 180, f: 'icon-180.png', logo: 0.46, r: 0 },      // apple touch icon, iOS si roh ořízne sám
    { s: 192, f: 'icon-192.png', logo: 0.46, r: 22 },
    { s: 512, f: 'icon-512.png', logo: 0.46, r: 22 },
    { s: 512, f: 'icon-maskable.png', logo: 0.30, r: 0 }, // maskable má rezervu na ořez
    { s: 32, f: 'favicon-32.png', logo: 0.56, r: 0 }
  ];

  var strana = function (i) {
    return '<!doctype html><meta charset="utf-8"><style>\n' +
      '  * { margin: 0; box-sizing: border-box; }\n' +
      '  body { width: ' + i.s + 'px; height: ' + i.s + 'px; }\n' +
      '  .plate {\n' +
      '    width: 100%; height: 100%;\n' +
      '    border-radius: ' + i.r + '%;\n' +
      '    background: linear-gradient(145deg, #2a2a2a, #000);\n' +
      '    display: grid; place-items: center;\n' +
      '    position: relative; overflow: hidden;\n' +
      '  }\n' +
      '  /* Jedno světlo zleva nahoře, stejné jako v celé appce. */\n' +
      '  .plate::before {\n' +
      '    content: ""; position: absolute; inset: 0;\n' +
      '    background: linear-gradient(145deg, rgba(255,255,255,0.16), rgba(255,255,255,0) 58%);\n' +
      '  }\n' +
      '  .mark {\n' +
      '    position: relative;\n' +
      '    width: ' + Math.round(i.s * i.logo) + 'px; height: ' + Math.round(i.s * i.logo) + 'px;\n' +
      '    background: #fff;\n' +
      '    -webkit-mask: url("' + logo + '") center / contain no-repeat;\n' +
      '    mask: url("' + logo + '") center / contain no-repeat;\n' +
      '    filter: drop-shadow(0 ' + Math.max(1, Math.round(i.s / 180)) + 'px 0 rgba(0,0,0,0.55));\n' +
      '  }\n' +
      '</style><div class="plate"><i class="mark"></i></div>';
  };

  (async function () {
    var b = await chromium.launch();
    for (var k = 0; k < IKONY.length; k++) {
      var i = IKONY[k];
      var p = await b.newPage({ viewport: { width: i.s, height: i.s }, deviceScaleFactor: 1 });
      await p.setContent(strana(i));
      await p.waitForTimeout(120);
      await p.screenshot({ path: path.join(out, i.f), omitBackground: true });
      await p.close();
      console.log(i.f + '  ' + i.s + 'x' + i.s);
    }
    await b.close();
  })();
}
