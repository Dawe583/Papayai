/* ============================================================
   QuantX, sdílené nářadí grafů.

   Krok 2 z plánu přestavby grafů. Do téhle chvíle si měřítko počítala
   každá z pěti obrazovek sama a pokaždé jinak, a každá si k tomu držela
   vlastní konstantu výšky, která musela ručně sedět s <style> ve svém
   fragmentu. Byly to čtyři rovnice mezi CSS a JS (60-vyhled.js VYSKA 48,
   20-penize.js 380, 75-report.js VYSKA_OKNA 28, 72-github.js 85) a jedna
   z nich už byla rozejitá.

   TŘI VADY, KTERÉ TOHLE OPRAVUJE. Všechny tři jsou změřené, ne tušené.

   1. NULA SE NEKRESLILA VŮBEC. Sloupec s nulovou částkou dostal výšku 0,
      takže po něm nezbylo nic. Nad prázdnou appkou zmizelo 11 z 12
      sloupců, nad běžnými daty freelancera 6 z 12, protože pipeline je
      napravo vždycky prázdná. Výsledek byl graf o třech dlaždicích vlevo
      a dvou stech bodech prázdna vpravo, pod kterým visely popisky, co
      nad sebou neměly nic. Tohle je to divné prázdné místo, na které si
      David stěžoval, a nebyla to smůla na data.

      Oprava není kreslit nulu jako čáru nahoře. Nula není malá hodnota,
      nula je nic a lhát by se nemělo. Kreslí se STOPA: krátká rytina na
      základně, která říká tady ten měsíc je a je prázdný. Dvanáct pozic
      se pak čte jako stupnice, ne jako tři osamocené sloupce.

   2. JEDNA VELKÁ HODNOTA SRAZILA CELÝ GRAF. Měřítko šlo po maximum, takže
      zakázka za 900 000 proti měsícům za 60, 40 a 30 tisíc udělala sloupce
      vysoké 3, 2 a 2 body: šedesát tisíc a třicet tisíc vypadaly stejně.
      Strop se proto bere z 95. percentilu a hlava, která přes něj přeteče,
      se usekne a označí. Useknutá hlava je poctivější než graf, ve kterém
      se nedají rozeznat čísla, která se rozeznat mají.

   3. VÝŠKA SE PSALA V BODECH. Modul zapisoval px do plochy, jejíž výšku
      znal jen z komentáře. Když se rozešly, CSS to tiše dorovnalo flexem
      a slíbené minimum přestalo platit: změřeno, modul zapsal 50 bodů do
      pásu vysokého 48. Píšou se proto procenta a výšku pásu drží jedině
      CSS, přes --pas.

   Co tenhle soubor NEDĚLÁ: nekreslí. Kreslení zůstává v modulech
   obrazovek, protože každá má jiný tvar dat. Tady je jen počítání, které
   bylo pětkrát opsané.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  // Nejmenší viditelná výška dílu v procentech pásu. Pod tímhle se
  // sloupec čte jako smítko, ne jako hodnota. Při pásu 96 bodů jsou to
  // necelé dva body, což je nejtenčí věc, kterou rytina unese.
  var MIN_DIL = 1.8;

  // Kolik procent pásu si bere stopa prázdného měsíce. Není to hodnota,
  // je to značka pozice, tak musí být zřetelně menší než nejmenší
  // skutečný díl, jinak by se prázdno četlo jako malá částka.
  var STOPA = 0.9;

  // Hezké kroky stupnice. Graf, jehož strop je 137 480, se nedá přečíst.
  // Strop se proto zvedne na nejbližší hezké číslo, aby se dal odhadnout
  // i bez popisku osy.
  var KROKY = [1, 2, 2.5, 5, 10];

  /** Percentil z pole čísel. Bere jen kladné hodnoty: nuly by percentil
      stáhly dolů a strop by pak usekával i běžné měsíce. */
  function percentil(hodnoty, p) {
    var kladne = hodnoty.filter(function (x) {
      return typeof x === 'number' && isFinite(x) && x > 0;
    }).sort(function (a, b) { return a - b; });
    if (!kladne.length) return 0;
    var i = (kladne.length - 1) * p;
    var dolni = Math.floor(i);
    var horni = Math.ceil(i);
    if (dolni === horni) return kladne[dolni];
    return kladne[dolni] + (kladne[horni] - kladne[dolni]) * (i - dolni);
  }

  /** Zaokrouhlení nahoru na hezký krok. 137 480 dá 150 000, 4 200 dá
      5 000. Bez tohohle by strop byl pokaždé jiné ošklivé číslo a osa by
      se nedala odhadnout. */
  function hezky(x) {
    if (!(x > 0)) return 0;
    var rad = Math.pow(10, Math.floor(Math.log(x) / Math.LN10));
    var podil = x / rad;
    for (var i = 0; i < KROKY.length; i++) {
      if (podil <= KROKY[i] + 1e-9) return KROKY[i] * rad;
    }
    return 10 * rad;
  }

  /**
   * Strop stupnice pro řadu hodnot.
   *
   * @param hodnoty pole čísel, klidně s nulami a s undefined
   * @param mez     hodnota, která se do grafu MUSÍ vejít, i kdyby byla
   *                nad percentilem. Runway sem dává odtok: kdyby linka
   *                odtoku utekla nad plochu, obrazovka by lhala o tom,
   *                co je hlavní sdělení.
   *
   * Vrací { strop, useknuto }, kde useknuto je počet hodnot, které přes
   * strop přetekly a budou mít useknutou hlavu.
   */
  function stupnice(hodnoty, mez) {
    var pole = Array.isArray(hodnoty) ? hodnoty : [];
    var horni = percentil(pole, 0.95);
    var m = (typeof mez === 'number' && isFinite(mez) && mez > 0) ? mez : 0;
    // Mez se do stropu počítá vždycky, percentil ji nesmí useknout.
    var strop = hezky(Math.max(horni, m));
    if (!strop) strop = 1;
    var useknuto = 0;
    pole.forEach(function (x) {
      if (typeof x === 'number' && isFinite(x) && x > strop) useknuto++;
    });
    return { strop: strop, useknuto: useknuto };
  }

  /**
   * Díl sloupce v procentech pásu.
   *
   * Nula vrací nula, a je to schválně: prázdný měsíc kreslí stopu, ne
   * dílek. Kdyby se nula kreslila jako nejmenší dílek, nedal by se
   * prázdný měsíc odlišit od měsíce za pár stovek.
   *
   * Hodnota nad stropem se ořízne na sto procent. Že přetekla, se pozná
   * z příznaku useknuto ze stupnice(), ne z výšky.
   */
  function pomer(castka, strop) {
    if (!(castka > 0) || !(strop > 0)) return 0;
    var p = castka / strop * 100;
    if (p > 100) return 100;
    return Math.max(MIN_DIL, p);
  }

  /** Přeteklo tohle číslo přes strop? Podle toho se sloupci nasadí
      useknutá hlava, tedy zoubkovaný horní okraj. */
  function pretekla(castka, strop) {
    return castka > 0 && strop > 0 && castka > strop;
  }

  window.Etalon.graf = {
    stupnice: stupnice,
    pomer: pomer,
    pretekla: pretekla,
    MIN_DIL: MIN_DIL,
    STOPA: STOPA
  };
})();
