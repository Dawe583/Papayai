// ============================================================
// KALENDAR (skeleton vlny 5B, docs/25-vlna5-funkce.md).
// Modul zakládá registrace; plné chování dodá agent vlny 5B.
// Jeden pohled na to, co přichází, z dat, která už appka má:
// fáze a termíny zakázek (D.FAZE, terminovnik), lhůty faktur
// (hori()), sliby (db.sliby) a nálezy Radaru (nalezy.json).
// ============================================================
(function () {
'use strict';

var O = window.Etalon;

/** Zápis textu jen při změně, týž vzor jako v ostatních modulech:
    kresli běží při každé změně dat a zbytečný zápis rozhýbe přechody. */
function pis(el, klic, text) {
  var x = el.querySelector('[data-p="' + klic + '"]');
  if (x && x.textContent !== text) x.textContent = text;
  return x;
}

O.kalendar = {
  sestav: function (el) {
    // Skeleton: žádné posluchače, dokud nepřijde plná implementace.
  },

  kresli: function (el) {
    if (!el.querySelector('[data-p="mrizka"]')) return;
    pis(el, 'mrizka', '');
    pis(el, 'mesic', 'Calendar');
    pis(el, 'rok', 'loads with the next wave');
  }
};

})();
