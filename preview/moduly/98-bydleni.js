/* ============================================================
   Etalon, zazemi. BUSINESS vlna 13.

   Evidence toho, na cem firma stoji: registr smluv (dodavatel, cena,
   vypovedni lhuta, pripominka 30 dni pred koncem), majetek s odpisem,
   pojistky a revize (druh zaznamu ve smlouvach) a kilometrovnik.
   Tri obrazovky: smlouvy, majetek a cesty. Jen cteni z D.db a zapisy
   pres D.zmen(), kolekce smlouvy, majetek a cesty jsou lokalni.

   Kresli() se smi spustit kolikrat chce a musi skoncit vzdycky stejne.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  var P = window.Etalon.pohyb || {
    zmena: function (el, t) { if (el) el.textContent = t; },
    cislo: function (el, t) { if (el) el.textContent = t; },
    lamely: function () {}
  };
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  function A() { return window.Etalon.app; }
  function rekni(text) { var a = A(); if (a) a.rekni(text); }
  function projev() { var a = A(); if (a) a.prekresli(); }

  function p(el, klic) { return el.querySelector('[data-p="' + klic + '"]'); }

  function pis(el, klic, text) {
    var x = p(el, klic);
    if (x && x.textContent !== text) x.textContent = text;
    return x;
  }

  function slozeni(el, kod) {
    if (!el || el.dataset.slozeno === kod) return el;
    el.innerHTML = kod;
    el.dataset.slozeno = kod;
    return el;
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function cislo(n) { return D.cislo(n || 0); }
  function kc(n) { return cislo(n) + ' Kc'; }

  function noveId(predpona) {
    return predpona + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
  }

  function jeDatum(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || ''); }

  // ============================================================
  // SMLOUVY
  //
  // Jeden registr na vsechno, co bezi na papire: smlouvy s dodavateli,
  // pojistky i revize. Druh je druh zaznamu, ne filtr na obrazovce.
  // Pripominka je vzdy 30 dni pred koncem a pocita se, neuklada.
  // ============================================================

  var SMLOUVA_DRUHY = ['contract', 'insurance', 'inspection'];

  function smSeznam() {
    return ((D.db.smlouvy) || []).slice().sort(function (a, b) {
      var x = (a && a.konec) || '9999';
      var y = (b && b.konec) || '9999';
      return x < y ? -1 : (x > y ? 1 : 0);
    });
  }

  function smPridej(pole) {
    var dodavatel = String((pole && pole.dodavatel) || '').trim().slice(0, 80);
    if (!dodavatel) return null;
    var druh = String((pole && pole.druh) || 'contract');
    if (SMLOUVA_DRUHY.indexOf(druh) < 0) druh = 'contract';
    var z = {
      id: noveId('m'),
      druh: druh,
      dodavatel: dodavatel,
      nazev: String((pole && pole.nazev) || '').trim().slice(0, 120),
      cena: Math.max(0, Math.round(Number((pole && pole.cena)) || 0)),
      zacatek: jeDatum(pole && pole.zacatek) ? pole.zacatek : '',
      konec: jeDatum(pole && pole.konec) ? pole.konec : '',
      vypoved: Math.max(0, Math.round(Number((pole && pole.vypoved)) || 0)),
      poznamka: String((pole && pole.poznamka) || '').trim().slice(0, 200)
    };
    D.zmen(function (d) { (d.smlouvy = d.smlouvy || []).unshift(z); });
    return z.id;
  }

  function smSmaz(id) {
    if (!id) return false;
    var bylo = false;
    D.zmen(function (d) {
      var pred = (d.smlouvy || []).length;
      d.smlouvy = (d.smlouvy || []).filter(function (x) { return x && x.id !== id; });
      bylo = d.smlouvy.length < pred;
    });
    return bylo;
  }

  /** Smlouvy, ktere konci do 30 dni. Tohle cislo patri do alert centra
      na Home a jako udalosti do kalendare (65-kalendar.js). */
  function smKonci() {
    var dnes = D.den(D.dnes());
    var hranice = D.den(D.posun(D.dnes(), 30));
    return smSeznam().filter(function (s) {
      return s.konec && s.konec >= dnes && s.konec <= hranice;
    });
  }

  /** Mesicni naklad na zazemi ze smluv: rocni cena delena dvanacti.
      Jde do odtoku bokem, ne do nej: odtok v data.js cte naklady
      a smlouva neni naklad, dokud se nezaplati. */
  function smMesicne() {
    return smSeznam().reduce(function (a, s) {
      return a + Math.round((Number(s.cena) || 0) / 12);
    }, 0);
  }

  // ============================================================
  // MAJETEK
  //
  // Evidence s linearnim odpisem. Cena a pocet let staci: rocni odpis
  // je cena delena lety, zustatek je to, co z ceny jeste zbyva.
  // Odpis je odhad pro prehled, ne ucetnictvi.
  // ============================================================

  function mjSeznam() {
    return ((D.db.majetek) || []).slice().sort(function (a, b) {
      return String(a.nazev || '') < String(b.nazev || '') ? -1 : 1;
    });
  }

  function mjPridej(pole) {
    var nazev = String((pole && pole.nazev) || '').trim().slice(0, 80);
    var cena = Math.round(Number((pole && pole.cena)) || 0);
    if (!nazev || !(cena > 0)) return null;
    var doba = Math.max(1, Math.round(Number((pole && pole.let)) || 3));
    var z = {
      id: noveId('j'),
      nazev: nazev,
      cena: cena,
      porizeno: jeDatum(pole && pole.porizeno) ? pole.porizeno : D.den(D.dnes()),
      let: doba
    };
    D.zmen(function (d) { (d.majetek = d.majetek || []).unshift(z); });
    return z.id;
  }

  function mjSmaz(id) {
    if (!id) return false;
    var bylo = false;
    D.zmen(function (d) {
      var pred = (d.majetek || []).length;
      d.majetek = (d.majetek || []).filter(function (x) { return x && x.id !== id; });
      bylo = d.majetek.length < pred;
    });
    return bylo;
  }

  /** Odpis kusu majetku. Mesicu za sebou se pocita od porizeni, dal
      uz jen nasobeni. Zustatek nikdy pod nulu. */
  function mjOdpis(kus) {
    var cena = Number(kus.cena) || 0;
    var doba = Math.max(1, Number(kus.let) || 1);
    var rocne = Math.round(cena / doba);
    var mesicu = 0;
    if (jeDatum(kus.porizeno)) {
      var od = D.zDne(kus.porizeno);
      var dnes = D.dnes();
      mesicu = Math.max(0, (dnes.getFullYear() - od.getFullYear()) * 12 +
        (dnes.getMonth() - od.getMonth()));
    }
    var odepsano = Math.min(cena, Math.round(rocne / 12 * mesicu));
    return { rocne: rocne, mesicne: Math.round(rocne / 12),
             odepsano: odepsano, zustatek: cena - odepsano };
  }

  function mjSouhrn() {
    var cena = 0, zustatek = 0;
    mjSeznam().forEach(function (k) {
      var o = mjOdpis(k);
      cena += Number(k.cena) || 0;
      zustatek += o.zustatek;
    });
    return { cena: cena, zustatek: zustatek, pocet: mjSeznam().length };
  }

  // ============================================================
  // CESTAK
  //
  // Kilometrovnik: datum, odkud, kam, km a ucel. Sazba se pise ke kazde
  // jizde, protoze se meni, a naklad je km krat sazba. Soucty po
  // mesicich, protoze do uctovani jdou mesicne.
  // ============================================================

  function csPridej(pole) {
    var km = Math.round(Number((pole && pole.km)) || 0);
    if (!(km > 0)) return null;
    var z = {
      id: noveId('e'),
      datum: jeDatum(pole && pole.datum) ? pole.datum : D.den(D.dnes()),
      odkud: String((pole && pole.odkud) || '').trim().slice(0, 80),
      kam: String((pole && pole.kam) || '').trim().slice(0, 80),
      km: km,
      ucel: String((pole && pole.ucel) || '').trim().slice(0, 120),
      sazba: Math.max(0, Number((pole && pole.sazba)) || 0)
    };
    D.zmen(function (d) { (d.cesty = d.cesty || []).unshift(z); });
    return z.id;
  }

  function csSmaz(id) {
    if (!id) return false;
    var bylo = false;
    D.zmen(function (d) {
      var pred = (d.cesty || []).length;
      d.cesty = (d.cesty || []).filter(function (x) { return x && x.id !== id; });
      bylo = d.cesty.length < pred;
    });
    return bylo;
  }

  function csSeznam() {
    return ((D.db.cesty) || []).slice().sort(function (a, b) {
      return String(a.datum || '') < String(b.datum || '') ? 1 : -1;
    });
  }

  /** Km a naklad za dany mesic. Sazba u jizdy bez sazby je nula, takova
      jizda se do nakladu nepocita, ale z kilometrovniku nezmizi. */
  function csMesic(kdy) {
    var m = kdy || D.dnes();
    var km = 0, naklad = 0;
    (D.db.cesty || []).forEach(function (c) {
      if (!c || !c.datum || !D.stejnyMesic(D.zDne(c.datum), m)) return;
      km += Number(c.km) || 0;
      naklad += Math.round((Number(c.km) || 0) * (Number(c.sazba) || 0));
    });
    return { km: km, naklad: naklad };
  }

  window.Etalon.zazemi = {
    druhy: function () { return SMLOUVA_DRUHY.slice(); },
    smlouvy: smSeznam,
    pridejSmlouvu: smPridej,
    smazSmlouvu: smSmaz,
    smlouvyKonci: smKonci,
    smlouvyMesicne: smMesicne,
    majetek: mjSeznam,
    pridejMajetek: mjPridej,
    smazMajetek: mjSmaz,
    odpis: mjOdpis,
    majetekSouhrn: mjSouhrn,
    cesty: csSeznam,
    pridejCestu: csPridej,
    smazCestu: csSmaz,
    cestyMesic: csMesic
  };

  // ============================================================
  // OBRAZOVKY
  // ============================================================

  function radek(k, v) {
    return '<div class="row"><span class="k">' + k +
      '</span><span class="v">' + v + '</span></div>';
  }

  O.smlouvy = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        if (b.dataset.akce === 'smaz') {
          smSmaz(b.dataset.id);
          Z.cvak('guma');
          projev();
        }
      });
    },

    kresli: function (el) {
      var vse = smSeznam();
      var konci = smKonci();
      pis(el, 'smPocet', String(vse.length));
      pis(el, 'smMesicne', kc(smMesicne()));
      slozeni(p(el, 'smKonci'), konci.length
        ? konci.map(function (s) {
          return radek(esc(s.dodavatel) + ', ' + esc(s.druh),
            '<span class="tab">' + esc(D.zbyva(s.konec)) + '</span>');
        }).join('')
        : radek('<span class="muted">Nothing ends soon</span>', ''));
      slozeni(p(el, 'smSeznam'), vse.length
        ? vse.map(function (s) {
          return '<div class="row" data-id="' + esc(s.id) + '"><span class="k">' +
            esc(s.dodavatel) + ' <span class="muted">' + esc(s.druh) + '</span></span>' +
            '<span class="v tab">' + esc(cislo(s.cena)) + ' <button class="q-btn tichy" ' +
            'data-akce="smaz" data-id="' + esc(s.id) + '">Delete</button></span></div>';
        }).join('')
        : '<div class="prazdno"><b>No contracts yet</b>' +
          'Add the first supplier to start the register.</div>');
      if (P.lamely) P.lamely(p(el, 'smSeznam'));
    }
  };

  O.majetek = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        if (b.dataset.akce === 'smaz') {
          mjSmaz(b.dataset.id);
          Z.cvak('guma');
          projev();
        }
      });
    },

    kresli: function (el) {
      var vse = mjSeznam();
      var s = mjSouhrn();
      pis(el, 'mjCena', kc(s.cena));
      pis(el, 'mjZustatek', kc(s.zustatek));
      slozeni(p(el, 'mjSeznam'), vse.length
        ? vse.map(function (k) {
          var o = mjOdpis(k);
          return radek(esc(k.nazev) + ' <span class="muted">' + esc(kc(k.cena)) +
            ', left ' + esc(kc(o.zustatek)) + '</span>',
            '<span class="tab">' + esc(kc(o.rocne)) + ' / yr</span>');
        }).join('')
        : '<div class="prazdno"><b>No assets yet</b>' +
          'What the company owns and how it depreciates.</div>');
      if (P.lamely) P.lamely(p(el, 'mjSeznam'));
    }
  };

  O.cesty = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        if (b.dataset.akce === 'smaz') {
          csSmaz(b.dataset.id);
          Z.cvak('guma');
          projev();
        }
      });
    },

    kresli: function (el) {
      var vse = csSeznam().slice(0, 30);
      var m = csMesic();
      pis(el, 'csKm', String(m.km));
      pis(el, 'csNaklad', kc(m.naklad));
      slozeni(p(el, 'csSeznam'), vse.length
        ? vse.map(function (c) {
          return radek(esc(c.odkud || '') + ' to ' + esc(c.kam || '') +
            ' <span class="muted">' + esc(c.datum || '') + '</span>',
            '<span class="tab">' + esc(String(c.km)) + ' km</span>');
        }).join('')
        : '<div class="prazdno"><b>No trips yet</b>' +
          'Log the first ride to start the mileage book.</div>');
      if (P.lamely) P.lamely(p(el, 'csSeznam'));
    }
  };
})();
