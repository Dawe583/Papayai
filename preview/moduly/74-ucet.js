/* ============================================================
   Etalon, Přihlášení. Položka 7 z docs/16-backlog.md.

   Síť a trezor dělá preview/ucet.js, tenhle soubor je obrazovka nad ním:
   sebere e-mail a heslo, pošle je, a řekne větou, co se stalo.
   Znamení je preview/screens/34-prihlaseni.html.

   TŘI VĚCI, KTERÉ SE TADY NESMÍ POKAZIT

   1. Heslo se nikdy nevypisuje zpátky. Ani zkrácené, ani do popisku,
      ani do hlášky, ani do konzole. Pole se po každém pokusu maže,
      nejen po tom úspěšném: kdo se překlepl, má psát znovu, ne
      opravovat neviditelný řetězec.
   2. Kresli() běží při každé změně dat, ale během přihlašování se do
      průběhu nesmí sáhnout. Proto bezi: běžící pokus si obrazovku drží
      sám a překreslení mu nesmí přepsat větu pod tlačítkem.
   3. Sestavení bez preview/ucet.js je legitimní, stejně jako je dnes
      legitimní sestavení bez gh.js. Appka pak umí všechno kromě
      přihlášení a obrazovka to řekne větou místo pádu.

   PRÁZDNÝ STAV JE HLAVNÍ STAV. Nepřihlášeno není chyba a nikde se to
   nehlásí červeně. Je to výchozí poloha přístroje. Červená je až
   odmítnutý pokus, tedy něco, co se právě stalo.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var O = window.Etalon.obrazovky;
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  function A() { return window.Etalon.app || null; }
  function rekni(t) { var a = A(); if (a) a.rekni(t); }

  /** Účet a trezor. Sestavení bez ucet.js je legitimní, viz hlavička. */
  function U() { return window.Etalon.ucet || null; }

  function p(el, klic) { return el.querySelector('[data-p="' + klic + '"]'); }

  function pis(el, klic, text) {
    var x = p(el, klic);
    if (x && x.textContent !== text) x.textContent = text;
    return x;
  }

  function ukaz(el, klic, ano) {
    var x = p(el, klic);
    if (x) x.hidden = !ano;
    return x;
  }

  function pole(el, jmeno) { return el.querySelector('[data-pole="' + jmeno + '"]'); }

  // Běžící pokus. Drží obrazovku, aby jí překreslení nepřepsalo průběh.
  var bezi = false;

  /** Hlášení odmítnutého pokusu. Píše se tudy, ne přes pis(): slot
      prihChyba je ve znamení prázdný schválně a musí prázdný zůstat
      i v sestavené appce. */
  function chyba(el, veta) {
    var x = p(el, 'prihChyba');
    if (!x) return;
    x.textContent = veta || '';
    x.hidden = !veta;
  }

  /** Den z trezoru na větu, kterou přečte člověk. Trezor drží
      YYYY-MM-DD, protože se to dá porovnat; obrazovka chce 18. srpna. */
  var MESICE = ['ledna', 'února', 'března', 'dubna', 'května', 'června',
    'července', 'srpna', 'září', 'října', 'listopadu', 'prosince'];

  function denSlovy(kdy) {
    if (typeof kdy !== 'string') return '';
    var k = kdy.split('-');
    if (k.length !== 3) return '';
    var m = parseInt(k[1], 10);
    var d = parseInt(k[2], 10);
    if (!(m >= 1 && m <= 12) || !(d >= 1 && d <= 31)) return '';
    return d + '. ' + MESICE[m - 1];
  }

  function vycistiHeslo(el) {
    var h = pole(el, 'prihHeslo');
    if (h) h.value = '';
  }

  function prihlasSe(el) {
    if (bezi) return;
    var u = U();
    if (!u) {
      chyba(el, 'Tohle sestavení appky neumí přihlášení.');
      return;
    }
    var m = pole(el, 'prihMail');
    var h = pole(el, 'prihHeslo');
    var adresa = m ? m.value : '';
    var tajne = h ? h.value : '';
    if (!String(adresa).trim() || !String(tajne)) {
      chyba(el, 'Vyplň e-mail i heslo.');
      return;
    }

    bezi = true;
    chyba(el, '');
    ukaz(el, 'prihPrubeh', true);
    Z.cvak('mechanika');

    u.prihlas(adresa, tajne).then(function (kdo) {
      bezi = false;
      // Heslo z pole mizí vždycky, ať to dopadlo jakkoliv.
      vycistiHeslo(el);
      ukaz(el, 'prihPrubeh', false);
      rekni('Přihlášeno jako ' + kdo.mail);
      kresli(el);
      var a = A();
      if (a && a.poPrihlaseni) a.poPrihlaseni();
    }, function (e) {
      bezi = false;
      vycistiHeslo(el);
      ukaz(el, 'prihPrubeh', false);
      chyba(el, (e && e.message) || 'Přihlášení se nepovedlo.');
    });
  }

  function odhlasSe(el) {
    if (bezi) return;
    var u = U();
    if (!u) return;
    bezi = true;
    Z.cvak('mechanika');
    u.odhlas().then(function () {
      bezi = false;
      rekni('Odhlášeno, přihlášení smazané');
      kresli(el);
      var a = A();
      if (a && a.poOdhlaseni) a.poOdhlaseni();
    });
  }

  function kresli(el) {
    var u = U();

    // Sestavení bez ucet.js. Obrazovka to řekne větou a pole nenabízí:
    // vyplněný formulář, který nemá kam odejít, je horší než jeho
    // nepřítomnost.
    if (!u) {
      ukaz(el, 'prihUcet', false);
      ukaz(el, 'prihNikdo', true);
      ukaz(el, 'prihZpet', false);
      ukaz(el, 'prihPrubeh', false);
      pis(el, 'prihStav', 'Nedostupné');
      pis(el, 'prihVeta', 'Tohle sestavení appky přihlášení neumí. ' +
        'Data zůstávají v přístroji a všechno ostatní funguje.');
      chyba(el, '');
      return;
    }

    // Běžící pokus si obrazovku drží sám, viz hlavička, bod 2.
    if (bezi) return;

    var prihlasen = u.mam();
    ukaz(el, 'prihNikdo', !prihlasen);
    ukaz(el, 'prihUcet', prihlasen);
    ukaz(el, 'prihPrubeh', false);
    // Šipka zpátky je vidět vždycky, i nepřihlášenému. Ve znamení se
    // původně ukazovala jen přihlášenému, protože obrazovka byla
    // navržená jako brána při startu, kde je historie prázdná. Dokud
    // brána povinná není (viz BRANA v app.js), chodí se sem z Nastavení,
    // a obrazovka bez lišty a bez šipky je past: dovnitř se dá, ven ne.
    ukaz(el, 'prihZpet', true);

    if (prihlasen) {
      var k = u.kdo();
      pis(el, 'prihStav', 'Přihlášeno');
      pis(el, 'prihKdo', k.mail || 'účet bez adresy');
      var den = denSlovy(k.kdy);
      pis(el, 'prihOd', den ? 'Přihlášeno ' + den + '.' : 'Přihlášeno.');
      chyba(el, '');
      return;
    }

    pis(el, 'prihStav', 'Nepřihlášeno');

    // Vypršelá relace se pojmenuje, ale jen v tomhle běhu appky. Po
    // restartu je obrazovka zase jen prázdný hlavní stav, protože důvod
    // se neukládá: vysvětluje něco, co člověk před chvílí viděl.
    if (u.duvod() === 'vyprsela') {
      pis(el, 'prihVeta', 'Přihlášení vypršelo a server ho neprodloužil. ' +
        'Přihlas se znovu, data v přístroji zůstala.');
    } else {
      pis(el, 'prihVeta', 'Přihlas se e-mailem a heslem. ' +
        'Účty se zakládají mimo appku, tady se jen přihlašuje.');
    }
  }

  O.prihlaseni = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        if (b.dataset.akce === 'prihlas') prihlasSe(el);
        if (b.dataset.akce === 'odhlas') odhlasSe(el);
      });

      // Enter v poli dělá totéž co tlačítko. Z e-mailu se skáče na
      // heslo, z hesla se odesílá: je to jediná cesta, jak se přihlásit
      // bez sáhnutí na displej, a klávesnice iOS to slibuje popiskem
      // enterkeyhint už ve znamení.
      el.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        var m = e.target.closest('[data-pole="prihMail"]');
        if (m) {
          e.preventDefault();
          var h = pole(el, 'prihHeslo');
          if (h) h.focus();
          return;
        }
        if (e.target.closest('[data-pole="prihHeslo"]')) {
          e.preventDefault();
          prihlasSe(el);
        }
      });

      // Odhlášení je řádek, ne tlačítko, takže si klávesnici musí
      // obsloužit samo. Bez toho by se na něj tabulátorem dalo dojet
      // a nedalo zmáčknout.
      el.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var r = e.target.closest('[data-akce="odhlas"]');
        if (!r) return;
        e.preventDefault();
        odhlasSe(el);
      });
    },

    kresli: kresli
  };
}());
