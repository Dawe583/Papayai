// Jeden vlastnik obsluhuje oba buildy: legacy i Vision, bez duplicitnich pravidel.
(function () {
  'use strict';

  var D = window.Etalon.data;

  function noveId(predpona) {
    return predpona + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
  }

  // Tri zdroje se scitaji zde, aby obe rozhrani ukazovala stejne mesicni saldo.
  function opakujici() {
    var prijmy = (D.db.zakazky || []).reduce(function (a, z) {
      return (z && z.faze === 7) ? a + (Number(z.pausal) || 0) : a;
    }, 0);
    var provoz = (D.db.naklady || []).reduce(function (a, n) {
      return (n && n.mesicne) ? a + (Number(n.castka) || 0) : a;
    }, 0);
    var predpl = (D.db.predplatne || []).reduce(function (a, p) {
      return a + (Number(p && p.castka) || 0);
    }, 0);
    return { prijmy: prijmy, vydaje: provoz + predpl, saldo: prijmy - provoz - predpl };
  }

  // Chybejici datum razeni patri na konec; nepredstavuje dluh.
  function predplatne() {
    return (D.db.predplatne || []).slice().sort(function (a, b) {
      var x = (a && a.dalsi) || '9999';
      var y = (b && b.dalsi) || '9999';
      return x < y ? -1 : (x > y ? 1 : 0);
    });
  }

  function pridejPredplatne(pole) {
    var castka = Math.round(Number(pole && pole.castka));
    if (!isFinite(castka) || castka <= 0) return null;
    var z = {
      id: noveId('f'),
      nazev: String((pole && pole.nazev) || '').trim(),
      castka: castka,
      dalsi: (/^\d{4}-\d{2}-\d{2}$/.test(pole && pole.dalsi))
        ? pole.dalsi : D.den(D.dnes()),
      poznamka: String((pole && pole.poznamka) || '').trim()
    };
    D.zmen(function (d) { (d.predplatne = d.predplatne || []).unshift(z); });
    return z.id;
  }

  function smazPredplatne(id) {
    if (!id) return false;
    var bylo = false;
    D.zmen(function (d) {
      var pred = (d.predplatne || []).length;
      d.predplatne = (d.predplatne || []).filter(function (x) { return x && x.id !== id; });
      bylo = d.predplatne.length < pred;
    });
    return bylo;
  }

  // Jedinou zmenou je dalsi datum; platba se nezapisuje.
  function zaplatPredplatne(id) {
    D.zmen(function (d) {
      (d.predplatne || []).forEach(function (p) {
        if (!p || p.id !== id) return;
        var zaklad = (/^\d{4}-\d{2}-\d{2}$/.test(p.dalsi)) ? D.zDne(p.dalsi) : D.dnes();
        p.dalsi = D.den(new Date(zaklad.getFullYear(), zaklad.getMonth() + 1, zaklad.getDate()));
      });
    });
  }

  // Tri podminky drzi upominku jen na vystavene, nezaplacene a prosle fakture.
  function overdue() {
    var dnes = D.dnes();
    return (D.db.platby || []).filter(function (p) {
      return p && !p.zaplaceno && p.vystaveno && p.splatnost &&
        D.zDne(p.splatnost) < dnes;
    }).map(function (p) {
      var dnu = Math.round((dnes - D.zDne(p.splatnost)) / D.DEN);
      return { platba: p, dnu: dnu, stupen: Math.min(2, Number(p.upominka) || 0) };
    }).sort(function (a, b) { return b.dnu - a.dnu; });
  }

  // Jediny vystup je navrh; e-mail se neposila.
  function textUpominky(radek) {
    var p = radek.platba;
    var castka = D.cislo(p.castka) + ' Kc';
    if (radek.stupen >= 2) {
      return 'Second reminder, invoice ' + p.cislo + ' for ' + castka +
        ' is ' + radek.dnu + ' days past due. Please pay within 7 days.';
    }
    return 'Friendly reminder, invoice ' + p.cislo + ' for ' + castka +
      ' was due ' + radek.dnu + ' days ago. Thank you for settling it soon.';
  }

  function zvedniUpominku(id) {
    D.zmen(function (d) {
      (d.platby || []).forEach(function (p) {
        if (p && p.id === id) p.upominka = Math.min(2, (Number(p.upominka) || 0) + 1);
      });
    });
  }

  // Prvni faktura je zaloha, dalsi faktury doplatek.
  function zalohy() {
    var podleZakazky = {};
    (D.db.platby || []).forEach(function (p) {
      if (!p || !p.vystaveno) return;
      var k = p.zakazka || '';
      (podleZakazky[k] = podleZakazky[k] || []).push(p);
    });
    var zalohy = 0, doplatky = 0, stare = [];
    Object.keys(podleZakazky).forEach(function (k) {
      var radky = podleZakazky[k].sort(function (a, b) {
        return String(a.vystaveno) < String(b.vystaveno) ? -1 : 1;
      });
      radky.forEach(function (p, i) {
        if (i === 0) {
          zalohy += p.castka;
          var stari = Math.round((D.dnes() - D.zDne(p.vystaveno)) / D.DEN);
          if (stari > 14 && radky.length < 2) stare.push({ platba: p, dnu: stari });
        } else {
          doplatky += p.castka;
        }
      });
    });
    return { zalohy: zalohy, doplatky: doplatky, stare: stare };
  }

  function dphDopad() {
    if (typeof D.dphDopad === 'function') return D.dphDopad();
    var platce = !!(D.db.nastaveni && D.db.nastaveni.dphPlatce);
    var o = D.odtok();
    var dph = Number(o.dph) || 0;
    return {
      platce: platce, odvod: dph,
      odtokBez: o.celkem - dph, odtokSDph: o.celkem
    };
  }

  function prepnoutDph() {
    D.zmen(function (d) {
      d.nastaveni = d.nastaveni || {};
      d.nastaveni.dphPlatce = !d.nastaveni.dphPlatce;
    });
    return !!(D.db.nastaveni && D.db.nastaveni.dphPlatce);
  }

  window.Etalon.cashflow = {
    opakujici: opakujici,
    predplatne: predplatne,
    pridejPredplatne: pridejPredplatne,
    smazPredplatne: smazPredplatne,
    zaplatPredplatne: zaplatPredplatne,
    overdue: overdue,
    textUpominky: textUpominky,
    zvedniUpominku: zvedniUpominku,
    zalohy: zalohy,
    dphDopad: dphDopad,
    prepnoutDph: prepnoutDph
  };
})();
