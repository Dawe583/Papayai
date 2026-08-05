/* ============================================================
   Etalon, obsluha web appky.
   Přepíná obrazovky, drží historii a obsluhuje medailon.
   Žádná data, žádný stav. Je to průchozí náhled, ne hotová appka.
   ============================================================ */

(function () {
  'use strict';

  var pohledy = {};
  var historie = [];
  var aktualni = null;

  document.querySelectorAll('.view').forEach(function (v) {
    pohledy[v.dataset.view] = v;
  });

  var hlaska = document.getElementById('hlaska');
  var casovacHlasky = null;

  function rekni(text) {
    if (!hlaska) return;
    hlaska.textContent = text;
    hlaska.classList.add('on');
    clearTimeout(casovacHlasky);
    casovacHlasky = setTimeout(function () { hlaska.classList.remove('on'); }, 1800);
  }

  function jdi(jmeno, zpet) {
    var cil = pohledy[jmeno];
    if (!cil || jmeno === aktualni) return;
    if (aktualni) {
      pohledy[aktualni].classList.remove('on', 'zpet');
      if (!zpet) historie.push(aktualni);
    }
    cil.classList.add('on');
    if (zpet) cil.classList.add('zpet');
    cil.querySelectorAll('.stage').forEach(function (s) { s.scrollTop = 0; });
    aktualni = jmeno;
    try { location.hash = jmeno; } catch (e) {}
    document.title = 'Etalon, ' + (cil.dataset.nazev || jmeno);
  }

  function zpet() {
    var kam = historie.pop();
    jdi(kam || 'panel', true);
  }

  // ===== Kliknutí =====
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-back]');
    if (b) { e.preventDefault(); zpet(); return; }

    var g = e.target.closest('[data-go]');
    if (!g) return;
    e.preventDefault();
    if (g.dataset.drzeni === '1') { g.dataset.drzeni = '0'; return; }
    var kam = g.dataset.go;
    if (kam === 'zatim-ne') {
      rekni((g.dataset.nazev || 'Tenhle modul') + ' zatím není nakreslený');
      return;
    }
    jdi(kam);
  });

  // ===== Medailon: stisk otevře nabídku, podržení spustí zápis =====
  document.querySelectorAll('[data-hold]').forEach(function (m) {
    var casovac = null;
    var start = function () {
      clearTimeout(casovac);
      casovac = setTimeout(function () {
        m.dataset.drzeni = '1';
        if (navigator.vibrate) navigator.vibrate(12);
        jdi(m.dataset.hold);
      }, 420);
    };
    var konec = function () { clearTimeout(casovac); };
    m.addEventListener('pointerdown', start);
    m.addEventListener('pointerup', konec);
    m.addEventListener('pointercancel', konec);
    m.addEventListener('pointerleave', konec);
    m.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });

  // ===== Tažení dolů od horní hrany otevře hledání =====
  var y0 = null;
  document.addEventListener('touchstart', function (e) {
    y0 = e.touches[0].clientY < 90 ? e.touches[0].clientY : null;
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (y0 === null) return;
    var dy = e.changedTouches[0].clientY - y0;
    y0 = null;
    if (dy > 70 && aktualni !== 'hledani') jdi('hledani');
  }, { passive: true });

  // ===== Skin =====
  var ulozeny = null;
  try { ulozeny = localStorage.getItem('etalon-skin'); } catch (e) {}
  function nastavSkin(s) {
    document.body.classList.remove('skin-den', 'skin-noc');
    document.body.classList.add(s);
    try { localStorage.setItem('etalon-skin', s); } catch (e) {}
    var m = document.querySelector('meta[name="theme-color"]:not([media])');
    if (m) m.setAttribute('content', s === 'skin-noc' ? '#0b0b0b' : '#ececec');
  }
  if (ulozeny) {
    nastavSkin(ulozeny);
  } else {
    var tma = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    nastavSkin(tma ? 'skin-noc' : 'skin-den');
  }
  document.querySelectorAll('[data-skin]').forEach(function (p) {
    p.addEventListener('click', function () {
      nastavSkin(document.body.classList.contains('skin-noc') ? 'skin-den' : 'skin-noc');
      p.classList.toggle('on');
      p.setAttribute('aria-checked', p.classList.contains('on') ? 'true' : 'false');
    });
  });

  // ===== První spuštění =====
  var uvod = document.getElementById('uvod');
  var videl = null;
  try { videl = localStorage.getItem('etalon-uvod'); } catch (e) {}
  if (uvod && !videl) {
    uvod.classList.add('on');
    uvod.addEventListener('click', function () {
      uvod.classList.remove('on');
      try { localStorage.setItem('etalon-uvod', '1'); } catch (e) {}
    });
  }

  // ===== Start =====
  var zacatek = (location.hash || '').replace('#', '');
  jdi(pohledy[zacatek] ? zacatek : 'panel');

  window.addEventListener('popstate', function () {
    var h = (location.hash || '').replace('#', '');
    if (pohledy[h] && h !== aktualni) jdi(h, true);
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    });
  }
})();
