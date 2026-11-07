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

  var esc = window.Etalon.esc;

  function cislo(n) { return D.cislo(n || 0); }
  function kc(n) { return cislo(n) + ' Kc'; }

  function noveId(predpona) {
    return predpona + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
  }

  function jeDatum(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || ''); }
  function cislaKonecna(pole, klice) {
    if (!pole) return true;
    for (var i = 0; i < klice.length; i++) {
      try {
        var hodnota = pole[klice[i]];
        if (hodnota !== undefined && !Number.isFinite(Number(hodnota))) return false;
      } catch (e) {
        return false;
      }
    }
    return true;
  }

  function jeObjektPole(pole) {
    return !!pole && typeof pole === 'object' && !Array.isArray(pole);
  }

  function maVlastniPole(pole, klic) {
    return Object.prototype.hasOwnProperty.call(pole, klic) && pole[klic] !== undefined;
  }

  function hodnotaAktualizace(pole, puvodni, klic) {
    return maVlastniPole(pole, klic) ? pole[klic] : puvodni[klic];
  }

  function zmenenaPole(pole, normalizovane) {
    var zmena = {};
    Object.keys(normalizovane).forEach(function (klic) {
      if (maVlastniPole(pole, klic)) zmena[klic] = normalizovane[klic];
    });
    return zmena;
  }

  function zaznamPodleId(kolekce, id) {
    return ((D.db[kolekce]) || []).filter(function (zaznam) {
      return zaznam && zaznam.id === id;
    })[0] || null;
  }

  function ulozZmenu(kolekce, id, zmena) {
    D.zmen(function (d) {
      var zaznam = (d[kolekce] || []).filter(function (x) {
        return x && x.id === id;
      })[0];
      if (!zaznam) return;
      Object.keys(zmena).forEach(function (klic) {
        zaznam[klic] = zmena[klic];
      });
    });
  }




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
  function smNormalizuj(pole) {
    var dodavatel = String((pole && pole.dodavatel) || '').trim().slice(0, 80);
    var druh = String((pole && pole.druh) || 'contract');
    if (SMLOUVA_DRUHY.indexOf(druh) < 0) druh = 'contract';
    return {
      druh: druh,
      dodavatel: dodavatel,
      nazev: String((pole && pole.nazev) || '').trim().slice(0, 120),
      cena: Math.max(0, Math.round(Number((pole && pole.cena)) || 0)),
      zacatek: jeDatum(pole && pole.zacatek) ? pole.zacatek : '',
      konec: jeDatum(pole && pole.konec) ? pole.konec : '',
      vypoved: Math.max(0, Math.round(Number((pole && pole.vypoved)) || 0)),
      poznamka: String((pole && pole.poznamka) || '').trim().slice(0, 200)
    };
  }

  function smPridej(pole) {
    if (!cislaKonecna(pole, ['cena', 'vypoved'])) return null;
    var z = smNormalizuj(pole);
    if (!z.dodavatel) return null;
    z.id = noveId('m');
    D.zmen(function (d) { (d.smlouvy = d.smlouvy || []).unshift(z); });
    return z.id;
  }

  function smUprav(id, fields) {
    if (typeof id !== 'string' || !id || !jeObjektPole(fields)) return null;
    var puvodni = zaznamPodleId('smlouvy', id);
    if (!puvodni || !cislaKonecna(fields, ['cena', 'vypoved'])) return null;
    var normalizovane = smNormalizuj({
      druh: hodnotaAktualizace(fields, puvodni, 'druh'),
      dodavatel: hodnotaAktualizace(fields, puvodni, 'dodavatel'),
      nazev: hodnotaAktualizace(fields, puvodni, 'nazev'),
      cena: hodnotaAktualizace(fields, puvodni, 'cena'),
      zacatek: hodnotaAktualizace(fields, puvodni, 'zacatek'),
      konec: hodnotaAktualizace(fields, puvodni, 'konec'),
      vypoved: hodnotaAktualizace(fields, puvodni, 'vypoved'),
      poznamka: hodnotaAktualizace(fields, puvodni, 'poznamka')
    });
    if (!normalizovane.dodavatel) return null;
    var zmena = zmenenaPole(fields, normalizovane);
    if (!Object.keys(zmena).length) return id;
    ulozZmenu('smlouvy', id, zmena);
    return id;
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

  function mjNormalizuj(pole) {
    return {
      nazev: String((pole && pole.nazev) || '').trim().slice(0, 80),
      cena: Math.round(Number((pole && pole.cena)) || 0),
      porizeno: jeDatum(pole && pole.porizeno) ? pole.porizeno : D.den(D.dnes()),
      let: Math.max(1, Math.round(Number((pole && pole.let)) || 3))
    };
  }

  function mjPridej(pole) {
    if (!cislaKonecna(pole, ['cena', 'let'])) return null;
    var z = mjNormalizuj(pole);
    if (!z.nazev || !(z.cena > 0)) return null;
    z.id = noveId('j');
    D.zmen(function (d) { (d.majetek = d.majetek || []).unshift(z); });
    return z.id;
  }

  function mjUprav(id, fields) {
    if (typeof id !== 'string' || !id || !jeObjektPole(fields)) return null;
    var puvodni = zaznamPodleId('majetek', id);
    if (!puvodni || !cislaKonecna(fields, ['cena', 'let'])) return null;
    var normalizovane = mjNormalizuj({
      nazev: hodnotaAktualizace(fields, puvodni, 'nazev'),
      cena: hodnotaAktualizace(fields, puvodni, 'cena'),
      porizeno: hodnotaAktualizace(fields, puvodni, 'porizeno'),
      let: hodnotaAktualizace(fields, puvodni, 'let')
    });
    if (!normalizovane.nazev || !(normalizovane.cena > 0)) return null;
    var zmena = zmenenaPole(fields, normalizovane);
    if (!Object.keys(zmena).length) return id;
    ulozZmenu('majetek', id, zmena);
    return id;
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

  function csNormalizuj(pole) {
    return {
      datum: jeDatum(pole && pole.datum) ? pole.datum : D.den(D.dnes()),
      odkud: String((pole && pole.odkud) || '').trim().slice(0, 80),
      kam: String((pole && pole.kam) || '').trim().slice(0, 80),
      km: Math.round(Number((pole && pole.km)) || 0),
      ucel: String((pole && pole.ucel) || '').trim().slice(0, 120),
      sazba: Math.max(0, Number((pole && pole.sazba)) || 0)
    };
  }

  function csPridej(pole) {
    if (!cislaKonecna(pole, ['km', 'sazba'])) return null;
    var z = csNormalizuj(pole);
    if (!(z.km > 0)) return null;
    z.id = noveId('e');
    D.zmen(function (d) { (d.cesty = d.cesty || []).unshift(z); });
    return z.id;
  }

  function csUprav(id, fields) {
    if (typeof id !== 'string' || !id || !jeObjektPole(fields)) return null;
    var puvodni = zaznamPodleId('cesty', id);
    if (!puvodni || !cislaKonecna(fields, ['km', 'sazba'])) return null;
    var normalizovane = csNormalizuj({
      datum: hodnotaAktualizace(fields, puvodni, 'datum'),
      odkud: hodnotaAktualizace(fields, puvodni, 'odkud'),
      kam: hodnotaAktualizace(fields, puvodni, 'kam'),
      km: hodnotaAktualizace(fields, puvodni, 'km'),
      ucel: hodnotaAktualizace(fields, puvodni, 'ucel'),
      sazba: hodnotaAktualizace(fields, puvodni, 'sazba')
    });
    if (!(normalizovane.km > 0)) return null;
    var zmena = zmenenaPole(fields, normalizovane);
    if (!Object.keys(zmena).length) return id;
    ulozZmenu('cesty', id, zmena);
    return id;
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
    upravSmlouvu: smUprav,
    smazSmlouvu: smSmaz,
    smlouvyKonci: smKonci,
    smlouvyMesicne: smMesicne,
    majetek: mjSeznam,
    pridejMajetek: mjPridej,
    upravMajetek: mjUprav,
    smazMajetek: mjSmaz,
    odpis: mjOdpis,
    majetekSouhrn: mjSouhrn,
    cesty: csSeznam,
    pridejCestu: csPridej,
    upravCestu: csUprav,
    smazCestu: csSmaz,
    cestyMesic: csMesic
  };

  // ============================================================
  // ROZPAD ODTOKU JAKO SLUNCE (47-provoz.html, slot pvOdtok)
  //
  // PROC. Operations rikaji, kolik firma ma smluv, majetku a kilometru,
  // ale ne KAM za mesic tecou penize. Odtok je pritom jedno cislo slozene
  // ze sesti a to slozeni je cela odpoved: mesic, ve kterem drtivou
  // vetsinu delaji smlouvy, se skrti jinak nez mesic, ktery drzi dan.
  // Do vlny 16 stala na obrazovce znacka data-kresba="slunce" a slot
  // pvOdtok, do ktereho nikdo nepsal, takze v nem stalo "Nothing to
  // show yet" nad daty, ktera D.odtok() ma hotova.
  //
  // DVE UROVNE. Vnitrni prstenec je, komu penize patri (provoz, ja,
  // stat), vnejsi za co. Slunce si hloubku samo orizne na dve, takze
  // hlubsi strom by se stejne nenakreslil; drobecky nad kresbou a vrtani
  // tuknutim vraci treti pohled, aniz by se odchazelo z obrazovky.
  //
  // KRESLI SE PRES API, NE PRES data-data. pripravHosta() v kresby.js
  // sazi hostiteli data-kresba-hotovo, takze navesit() zivou kresbu
  // nesmaze; data-data v atributu by znamenalo mit tytez penize zapsane
  // dvakrat, jednou v pameti a jednou v HTML.
  //
  // NULOVY ODTOK SCHOVA HOSTITELE CELEHO. Prazdne slunce nad nulou nic
  // nerika a kruh bez dilu vypada jako porucha; prazdny stav appky je
  // "zacni tady", a zacit se tady neda, protoze odtok se nezadava, ten
  // se skladá z nakladu, predplatneho, smluv a nastaveni.
  // ============================================================

  /** Strom odtoku pro slunce. Nulove vetve se vynechavaji: nula neni
      podil a v legende by zabrala radek, ktery nic nerika. */
  function odtokStrom(o) {
    function vetev(jmeno, kusy) {
      var deti = kusy.filter(function (x) { return x[1] > 0; })
        .map(function (x) { return { name: x[0], value: x[1] }; });
      if (!deti.length) return null;
      return deti.length === 1
        ? { name: jmeno, value: deti[0].value }
        : { name: jmeno, children: deti };
    }
    var deti = [
      vetev('Operations', [['Costs', o.naklady], ['Subscriptions', o.predplatne],
                           ['Contracts', o.smlouvy]]),
      (o.odber > 0 ? { name: 'Personal', value: o.odber } : null),
      vetev('Tax', [['Income tax', o.dan], ['VAT', o.dph]])
    ].filter(Boolean);
    return deti.length ? { name: 'Outflow', children: deti } : null;
  }

  function kresliOdtok(el) {
    var host = p(el, 'pvOdtok');
    if (!host) return;
    var o = D.odtok();
    var strom = (o && o.celkem > 0) ? odtokStrom(o) : null;
    if (!strom) {
      host.hidden = true;
      // Priznak musi sednout i tady: bez nej by navesit() nasel
      // hostitele bez data-data a nakreslil do nej prazdne slunce.
      host.setAttribute('data-kresba-hotovo', '1');
      return;
    }
    host.hidden = false;
    var k2 = window.Etalon.kresby;
    if (!k2 || !k2.slunce) return;
    // Prekresluje se jen pri zmene cisel. Kresli() bezi pri kazde zmene
    // dat a slunce ma prichod od stredu; prehravat ho nad nezmenenymi
    // penezi vypada na stojicim obrazu jako porucha.
    var klic = JSON.stringify(strom);
    if (host.dataset.slunce === klic) return;
    host.dataset.slunce = klic;
    k2.slunce(host, { strom: strom }, {
      sirka: 120, vyska: 120,
      jednotka: 'Kc',
      stredPopis: 'per month',
      popis: 'Monthly outflow of ' + cislo(o.celkem) +
        ' Kc split into operations, personal draw and tax',
      prazdno: 'Nothing flows out yet'
    });
  }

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
      // HODNOTA A UKON JSOU DVA PRVKY, NE JEDEN. Tlacitko Delete tady do
      // vlny 16 stalo UVNITR .v, tedy uvnitr pole s hodnotou, a hodnotu
      // to na 402 bodech utlacilo primo k nemu. NAMERENO na sestavene
      // appce (Playwright, 402 na 874, prvni radek registru smluv):
      // inkoust castky koncil na 311 bodech a tlacitko zacinalo na 311,
      // tedy nula bodu mezi cislem a ukonem. Sourozenci maji mezeru s2
      // z .list > .row a cislo si drzi tabular-nums, protoze .v zustava
      // cistou hodnotou. Popisek tlacitka nese jmeno dodavatele: "Delete"
      // ctyrikrat pod sebou je ctyrikrat tentyz slib o jine smlouve.
      slozeni(p(el, 'smSeznam'), vse.length
        ? vse.map(function (s) {
          return '<div class="row" data-id="' + esc(s.id) + '"><span class="k">' +
            esc(s.dodavatel) + ' <span class="muted">' + esc(s.druh) + '</span></span>' +
            '<span class="v tab">' + esc(cislo(s.cena)) + '</span>' +
            '<button class="q-btn tichy" data-akce="smaz" data-id="' + esc(s.id) +
            '" aria-label="Delete ' + esc(s.dodavatel) + '">Delete</button></div>';
        }).join('')
        // Cisty stav, ne vyzva: obrazovka nema pridavaci ovladac a
        // pridejSmlouvu (window.Etalon.zazemi) nema zadneho volajiciho,
        // takze tlacitko zde by bylo jen ozdobou. Veta proto netyka
        // zapisu a rika, co je pravda: v registru neni nic.
        : '<div class="prazdno"><b>No contracts yet</b>' +
          'No supplier, insurance or inspection is on file, so there is ' +
          'nothing to watch here.</div>');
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

  /* Rozpad odtoku neni samostatny pohled, je to oddil Operations,
     stejne jako smlouvy, majetek a cesty vyse. Sklada je O['provoz']
     v moduly/99-provoz.js. */
  O.odtok = {
    sestav: function () {},
    kresli: kresliOdtok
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
