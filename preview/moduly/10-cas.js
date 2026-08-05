/* ============================================================
   Etalon, čas. Etapa 1 z docs/07-dodelani.md.

   Sedm obrazovek, které dohromady umí jedinou věc: změřit odvedenou
   práci a ukázat, co se naměřilo. Panel, Týden, Zakázky, Detail zakázky,
   Nová zakázka, Stopky a Výkaz.

   Zkouška etapy zní "čtrnáct dní měřím veškerou práci jen v Etalonu",
   a z toho plynou tři pravidla, která tenhle soubor drží:

   1. Vložit údaj musí být levnější než ho nevložit. Proto se hodiny dají
      dopsat ručně, zakázka se přepisuje rovnou v detailu a stopky se
      startují jedním výběrem, ne formulářem.
   2. Prázdno je stav, ne chyba. Každý seznam má napsané, co s tím, když
      v něm nic není. První spuštění vypadá stejně dobře jako sté.
   3. Nic se tu nepočítá dvakrát. Čísla se berou z data.js, tenhle soubor
      je jen kreslí. Když nesedí, chyba je v datech, ne v obrazovce.

   Kresli() se smí spustit kolikrát chce a musí skončit vždycky stejně.
   Proto se obsah skládá do řetězce a zapisuje se, jen když se změnil:
   překreslování naslepo by shodilo rozepsané pole a stisk pod prstem.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  // Pohyb a zvuk jsou volitelné vrstvy. V sestavení jsou vždycky, ale
  // obrazovka se o ně nesmí opřít: bez nich má číslo naskočit, ne zmizet.
  var P = window.Etalon.pohyb || {
    odometr: function (el, t) { if (el) el.textContent = t; },
    rucicka: function () {},
    zamitni: function () {},
    najezd: function () {}
  };
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // Rám se skládá až za moduly, takže se hledá při každém použití.
  function A() { return window.Etalon.app; }

  // ============================================================
  // NÁŘADÍ
  // ============================================================

  function p(el, klic) { return el.querySelector('[data-p="' + klic + '"]'); }

  function pis(el, klic, text) {
    var x = p(el, klic);
    if (x && x.textContent !== text) x.textContent = text;
    return x;
  }

  /** Zapíše obsah, jen když se opravdu změnil. Kresli() běží při každé
      změně dat, tik() každou vteřinu. Přepisovat DOM pokaždé by zahodilo
      rozepsané pole i stisk, který je zrovna pod prstem. */
  function slozeni(el, kod) {
    if (!el || el.dataset.slozeno === kod) return el;
    el.innerHTML = kod;
    el.dataset.slozeno = kod;
    return el;
  }

  /** Jména klientů a názvy zakázek píše uživatel, takže se do značek
      nesmí dostat syrová. */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function velke(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

  /** Počet česky. Jeden zápis, dva zápisy, pět zápisů. */
  function kusy(n, jeden, dva, pet) {
    if (n === 1) return n + ' ' + jeden;
    if (n >= 2 && n <= 4) return n + ' ' + dva;
    return n + ' ' + pet;
  }

  function cislo(n) { return D.cislo(n || 0); }

  function prazdno(nadpis, veta) {
    return '<div class="prazdno"><b>' + esc(nadpis) + '</b>' + esc(veta) + '</div>';
  }

  function radek(k, v, atr) {
    return '<div class="row"' + (atr || '') + '><span class="k">' + k +
      '</span><span class="v">' + v + '</span></div>';
  }

  /** Číslo z pole, do kterého se píše rukou. Mezery v tisících a tečky
      se ignorují, protože se částky opisují z faktury tak, jak jsou. */
  function zPole(v) {
    var c = String(v || '').replace(/[^0-9]/g, '');
    return c ? parseInt(c, 10) : 0;
  }

  /** Do pole, do kterého se právě píše, se nesahá. Kresli() běží při každé
      změně dat a hodnota by uprostřed psaní uskočila zpátky. */
  function vloz(el, pole, hodnota) {
    var x = el.querySelector('[data-pole="' + pole + '"]');
    if (!x || x === document.activeElement) return;
    if (x.value !== hodnota) x.value = hodnota;
  }

  /** Zamítnutí. Prvek zavrtí hlavou, ozve se chyba a řekne se proč.
      Tiché nic by znamenalo, že appka neví, co se stalo. */
  function odmitni(x, veta) {
    P.zamitni(x);
    Z.cvak('chyba');
    if (A()) A().rekni(veta);
    if (x && x.focus) x.focus();
  }

  /** Id zakázky, na kterou se dívám. Rám ho drží v arg, ale při studeném
      startu z odkazu se obrazovka může kreslit dřív, než rám vznikne,
      takže se sáhne i do adresy. */
  function argument() {
    var a = A();
    if (a) return a.arg;
    return (location.hash || '').replace('#', '').split(':')[1] || null;
  }

  /** Zakázka jednou řádkou. Když se název kryje s fází, píše se jednou:
      poptávka jménem Poptávka nemá být Poptávka, poptávka. */
  function popisPrace(z) {
    var faze = D.FAZE[z.faze];
    return z.nazev.toLowerCase() === faze ? velke(faze) : z.nazev + ', ' + faze;
  }

  /** Nabídka pro stopky: živé zakázky a k nim kategorie času, které
      k žádné zakázce nepatří. Jedna nabídka, protože se rozhoduje
      jednou, totiž na čem měřím. */
  function coMerit() {
    var out = D.zive().map(function (z) {
      return {
        nadpis: esc(z.cislo + ' ' + D.jmenoKlienta(z.klient)),
        pod: esc(popisPrace(z)),
        zakazka: z.id,
        kategorie: 'zakázka'
      };
    });
    D.KATEGORIE.forEach(function (k) {
      if (k === 'zakázka') return;
      out.push({ nadpis: velke(k), pod: 'bez zakázky', zakazka: null, kategorie: k });
    });
    return out;
  }

  /** Co se právě měří, jedním řádkem. Kategorie je v něm schválně:
      na ní stojí, jestli se čas dá dát na fakturu. */
  function copopis(s) {
    var z = s.zakazka ? D.zakazka(s.zakazka) : null;
    if (z) return D.jmenoKlienta(z.klient) + ', ' + s.kategorie;
    return velke(s.kategorie);
  }

  function placenaKategorie(k) { return k === 'zakázka' || k === 'školení'; }

  // ============================================================
  // PANEL
  // Odpověď na jedinou otázku: jak na tom jsem. Hlavní číslo je měsíc,
  // statistiky nesou svůj rozsah v popisku, kontrolka drží jednu věc,
  // která hoří nejdéle.
  // ============================================================

  /** Probuzení panelu. Hlavní číslo se protočí z nuly při prvním otevření
      dne. Příznak se zapisuje mimo zmen(): překreslení uprostřed rozjetého
      počítadla by ho zastavilo a na tenhle údaj se nikdo jiný nedívá. */
  function probudit() {
    var dnes = D.den(D.dnes());
    if (D.db.nastaveni.probuzeno === dnes) return false;
    D.db.nastaveni.probuzeno = dnes;
    D.uloz();
    return true;
  }

  /** Hlavní číslo. Počítadlo se protáčí při probuzení a potom už jen když
      se číslo změní. Kdyby se protočilo při každém návratu na panel, je to
      atrakce, ne přístroj. */
  function hlavni(el, text, budi) {
    if (!el) return;
    if (budi || el.classList.contains('odo')) P.odometr(el, text);
    else if (el.textContent !== text) el.textContent = text;
  }

  O.panel = {
    kresli: function (el) {
      var d0 = D.dnes();
      var pen = D.penize();

      pis(el, 'datum', D.DNY[d0.getDay()] + ' ' + d0.getDate() + '. ' + D.MESICE[d0.getMonth()]);
      hlavni(p(el, 'mesic'), cislo(pen.hotovo), probudit());
      pis(el, 'tyden', D.hodiny(D.minutyTydne()));
      pis(el, 'faktura', cislo(pen.nefakturovano));
      pis(el, 'lhuta', cislo(pen.poSplatnosti));

      // Kontrolka drží jednu věc, tu nejstarší. Když nehoří nic, zhasne
      // a řádek to napíše, protože hloubka ani jas nesmí nést stav sám.
      var h = D.hori();
      var lampa = p(el, 'lampa');
      var pruh = p(el, 'horiRadek');
      if (lampa) {
        lampa.classList.toggle('off', h.length === 0);
        lampa.classList.toggle('poplach', h.length > 0 && h[0].druh === 'peníze');
      }
      pis(el, 'hori', h.length ? h[0].text : 'Čisto, nic nehoří');
      if (pruh) {
        if (h.length) pruh.setAttribute('data-go', h[0].kam);
        else pruh.removeAttribute('data-go');
      }

      // Dnešek. Běžící stopky, sliby na dnes a čekající hromádka.
      var s = D.db.stopky;
      var kod = '';
      if (s.bezi) {
        kod += radek('Měřím, ' + esc(copopis(s)), '<span data-p="beh">00:00:00</span>',
                     ' data-go="stopky"');
      }
      D.dnesek().forEach(function (u) {
        kod += radek(esc(u.text), '<span class="muted">' + esc(u.hodnota) + '</span>');
      });
      var ceka = D.nezarazene().length;
      if (ceka) {
        kod += radek('Na hromádce', esc(kusy(ceka, 'zápis', 'zápisy', 'zápisů')),
                     ' data-go="hromadka"');
      }
      slozeni(p(el, 'dnesek'), kod || prazdno('Dnes nic nečeká',
        'Spusť stopky, nebo si založ zakázku. Prázdno tady znamená uklizeno.'));
    },

    tik: function (el) {
      var beh = p(el, 'beh');
      if (beh && D.db.stopky.bezi) {
        beh.textContent = D.trvani(Date.now() - D.db.stopky.od);
      }
    }
  };

  // ============================================================
  // TÝDEN
  // Okno je kalendářní týden od pondělí. Tažením do stran se listuje
  // zpátky, dopředu ne: příští týden se ještě nestal.
  // ============================================================

  var tydenPosun = 0;

  function dnyTydne(od) {
    var out = [];
    for (var i = 0; i < 7; i++) {
      var d = D.posun(od, i);
      if (d > D.dnes()) break;
      out.push({ popisek: D.DNY_2[d.getDay()], minuty: D.minutyDne(d),
                 dnes: D.den(d) === D.den(D.dnes()) });
    }
    return out;
  }

  /** Co se za týden stalo. Zatím jen posuny fází, protože to je jediná
      událost, kterou si data pamatují s datem. */
  function udalostiTydne(od, doKdy) {
    var out = [];
    D.db.zakazky.forEach(function (z) {
      (z.historie || []).forEach(function (h) {
        var kdy = D.zDne(h.kdy);
        if (kdy < od || kdy > doKdy) return;
        out.push({ kdy: kdy, text: D.jmenoKlienta(z.klient) + ', ' + D.FAZE[h.faze] });
      });
    });
    return out.sort(function (a, b) { return b.kdy - a.kdy; });
  }

  function listuj(el, smer) {
    if (smer > 0 && tydenPosun >= 0) {
      odmitni(p(el, 'sloupce'), 'Příští týden se ještě nestal');
      return;
    }
    tydenPosun += smer;
    Z.cvak('mechanika');
    A().prekresli();
    // Nový týden přijede jako nová deska, ne jako přepsaná čísla.
    P.najezd(el);
  }

  O.tyden = {
    sestav: function (el) {
      // Listování je tah, ne tlačítko: týden je plocha, která se posouvá
      // pod prstem. Svislý tah patří rolování obsahu, proto ta podmínka.
      var x0 = 0, y0 = 0, tah = false;
      el.addEventListener('pointerdown', function (e) {
        // Lišta má vlastní gesta, otáčení medailonu není listování týdny.
        if (e.target.closest('.dock')) { tah = false; return; }
        x0 = e.clientX; y0 = e.clientY; tah = true;
      });
      el.addEventListener('pointercancel', function () { tah = false; });
      el.addEventListener('pointerup', function (e) {
        if (!tah) return;
        tah = false;
        var dx = e.clientX - x0;
        var dy = e.clientY - y0;
        if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
        listuj(el, dx > 0 ? -1 : 1);
      });
    },

    kresli: function (el) {
      var od = D.posun(D.pondeli(D.dnes()), tydenPosun * 7);
      var doKdy = D.posun(od, 6);
      var pristi = D.posun(od, 7);

      pis(el, 'rozsah', D.datum(D.den(od)) + ' až ' + D.datum(D.den(doKdy)));

      var minut = D.minutyTydne(od);
      var placene = D.minutyPlacene(od, pristi);
      pis(el, 'hodin', D.hodiny(minut));
      pis(el, 'placeno', D.hodiny(placene));
      pis(el, 'rezie', D.hodiny(minut - placene));
      pis(el, 'hodnota', cislo(placene / 60 * D.db.nastaveni.sazba));

      // Sloupečky se měří k nejdelšímu dni v týdnu, ne k pevné stupnici.
      // Týden se srovnává sám se sebou, ne s ideálem.
      var dny = dnyTydne(od);
      var strop = dny.reduce(function (a, d) { return Math.max(a, d.minuty); }, 0) || 1;
      slozeni(p(el, 'sloupce'), dny.map(function (d) {
        var v = Math.max(3, Math.round(d.minuty / strop * 84));
        return '<div class="bar' + (d.dnes ? ' hi' : '') + '"><i style="height:' + v +
          'px"></i><span>' + d.popisek + '</span></div>';
      }).join(''));

      var u = udalostiTydne(od, doKdy);
      slozeni(p(el, 'udalosti'), u.length
        ? u.slice(0, 4).map(function (x) {
            return radek('Posun fáze', esc(x.text));
          }).join('')
        : prazdno(minut ? 'Klidný týden' : 'Za tenhle týden nic',
                  'Žádný posun fáze. Změřený čas je výš ve sloupečcích.'));
    }
  };

  // ============================================================
  // ZAKÁZKY
  // Ponk, tedy rozdělaná práce. Doplacené jdou do zásuvky, péče zůstává
  // na stole, ale potlačená.
  // ============================================================

  function polozkaZakazky(z) {
    var zd = D.zdravi(z);
    var pod = popisPrace(z);
    // Přetížení nese tvar police i text. Hloubka ani ohyb nesmí být
    // jediný kanál, viz přístupnost v docs/03-design.md.
    if (zd.pretizeno) pod += ', ' + D.hodiny(zd.hodin * 60) + ' z ' + zd.odhad + ' hodin';
    var tridy = 'item' +
      (z.faze === 7 || z.faze === 0 ? ' muted' : '') +
      (zd.pretizeno ? ' prohnuta' : '');
    return '<div class="' + tridy + '" data-go="zakazka" data-id="' + esc(z.id) + '">' +
      '<div><div class="txt">' + esc(z.cislo + ' ' + D.jmenoKlienta(z.klient)) + '</div>' +
      '<div class="sub">' + esc(pod) + '</div></div>' +
      // Cena se píše jen u toho, co na stole opravdu leží. Péče je
      // doplacená a poptávka ještě není zakázka, tam by číslo lhalo.
      (z.cena && z.faze < 6 ? '<span class="side txt tab">' + cislo(z.cena) + '</span>' : '') +
      '</div>';
  }

  O.zakazky = {
    kresli: function (el) {
      var zive = D.zive();
      var pece = D.vPeci();
      var soucet = zive.reduce(function (a, z) { return a + (z.cena || 0); }, 0);
      pis(el, 'soucet', cislo(soucet) + ' Kč');

      var kod = zive.map(polozkaZakazky).join('') + pece.map(polozkaZakazky).join('');
      // Prázdno mluví řečí téhle obrazovky. Nahoře stojí Na stole, tak se
      // i tady leží na stole. Ponk je zavržené jméno appky z 01-koncept.md,
      // ne slovo, kterému má rozumět někdo mimo dílnu.
      slozeni(p(el, 'seznam'), kod || prazdno('Na stole nic neleží',
        'Založ první zakázku. Bez ní se nedá měřit čas ani nic vyfakturovat.'));

      var archiv = D.archiv();
      var zasuvka = p(el, 'zasuvka');
      if (zasuvka) zasuvka.hidden = archiv.length === 0;
      pis(el, 'zasuvkaPopis', 'Zásuvka, ' +
        kusy(archiv.length, 'doplacená', 'doplacené', 'doplacených'));
      slozeni(p(el, 'archiv'), archiv.map(function (z) {
        return radek(esc(z.cislo + ' ' + z.nazev), cislo(z.cena),
                     ' data-go="zakazka" data-id="' + esc(z.id) + '"');
      }).join(''));
    }
  };

  // ============================================================
  // DETAIL ZAKÁZKY
  // Karta práce. Co je spočítané, stojí u popisku, co se dá změnit,
  // stojí jako hodnota a jde přepsat rovnou tady.
  // ============================================================

  function zakazkaVDetailu() { return D.zakazka(argument()); }

  function zaplacenoZa(id) {
    return D.db.platby.reduce(function (a, x) {
      return (x.zakazka === id && x.zaplaceno) ? a + x.castka : a;
    }, 0);
  }

  function seznamZakazky(z) {
    return D.db.checklisty.filter(function (c) { return c.id === z.checklist; })[0] || null;
  }

  function ulozPole(pole, hodnota) {
    var z = zakazkaVDetailu();
    if (!z) return;
    var id = z.id;
    D.zmen(function (d) {
      var x = d.zakazky.filter(function (y) { return y.id === id; })[0];
      if (!x) return;
      // Název je jediné pole, které nesmí zůstat prázdné: bez něj by
      // zakázka zmizela ze seznamu jako bezejmenný řádek.
      if (pole === 'nazev') x.nazev = hodnota.trim() || x.nazev;
      if (pole === 'cena') x.cena = zPole(hodnota);
      if (pole === 'odhad') x.odhad = zPole(hodnota);
      if (pole === 'termin') x.termin = hodnota || '';
      if (pole === 'krok') x.dalsiKrok = hodnota.trim();
    });
    Z.cvak('cedule');
    A().rekni('Uloženo');
  }

  /** Fáze a její historie. Na panel patří stav, ne log, takže se historie
      vysune do plochy spolu s posunem. Obojí je o tomtéž pásku. */
  function plochaFazi() {
    var z = zakazkaVDetailu();
    if (!z) return;
    var telo = A().plachta('Fáze zakázky ' + esc(z.cislo),
      '<div class="list tight" data-faze></div>' +
      '<div class="rule bleed mt4"></div>' +
      '<span class="lbl mt3">Jak dlouho kde ležela</span>' +
      '<div class="list tight" data-hist></div>');
    if (!telo) return;

    var volba = telo.querySelector('[data-faze]');
    volba.innerHTML = D.FAZE.map(function (f, i) {
      return radek(esc(velke(f)), i === z.faze ? 'teď' : '', ' data-i="' + i + '"');
    }).join('');

    var hist = D.historieFazi(z);
    telo.querySelector('[data-hist]').innerHTML = hist.length
      ? hist.map(function (h) {
          return radek(esc(velke(h.faze)), esc(D.datum(h.kdy) + ', ' + D.dnu(h.dnu)));
        }).join('')
      : prazdno('Zatím nic', 'Historie se zapisuje při každém posunu fáze.');

    volba.addEventListener('click', function (e) {
      var r = e.target.closest('[data-i]');
      if (!r) return;
      var cil = Number(r.dataset.i);
      A().zavriPlochu();
      if (cil === z.faze) return;
      var nova = D.posunFazi(z.id, cil - z.faze);
      Z.cvak('kov');
      if (nova) A().rekni('Fáze ' + nova);
    });
  }

  /** Kontrolní seznam z Mozku. Odškrtává se, takže potřebuje místo,
      a to na kartě není. Na kartě zůstane počet, tedy stav. */
  function plochaSeznamu() {
    var z = zakazkaVDetailu();
    if (!z) return;
    var c = seznamZakazky(z);
    var telo = A().plachta(c ? esc(c.nazev) : 'Kontrolní seznam',
      '<div data-body></div>');
    if (!telo) return;
    var telo2 = telo.querySelector('[data-body]');

    function nakresli() {
      telo2.innerHTML = (c && c.polozky.length)
        ? c.polozky.map(function (x, i) {
            return '<div class="chk' + (x.done ? ' done' : '') + '" data-i="' + i + '">' +
              '<i class="box"></i><span>' + esc(x.text) + '</span></div>';
          }).join('')
        : prazdno('Žádný seznam', 'Pro tenhle typ práce zatím není co odškrtávat.');
    }
    nakresli();

    telo2.addEventListener('click', function (e) {
      var r = e.target.closest('[data-i]');
      if (!r || !c) return;
      D.odskrtni(c.id, Number(r.dataset.i));
      Z.cvak('guma');
      nakresli();
    });
  }

  function meritZakazku() {
    var z = zakazkaVDetailu();
    if (!z) return;
    // Běžící měření se nezahazuje, zapíše se. Jinak by se ztratil úsek,
    // který jsem opravdu odpracoval.
    var min = D.db.stopky.bezi ? D.stopStopek() : 0;
    D.startStopek(z.id, 'zakázka', '');
    Z.cvak('mechanika');
    A().rekni(min ? 'Zapsáno ' + D.hodiny(min) + ' h, měřím ' + z.cislo
                  : 'Měřím ' + z.cislo);
    A().jdi('stopky');
  }

  function smazZakazku() {
    var z = zakazkaVDetailu();
    if (!z) return;
    var id = z.id;
    var popis = z.cislo;
    D.zmen(function (d) {
      d.zakazky = d.zakazky.filter(function (x) { return x.id !== id; });
      // Záznamy času se nemažou, jen se odvážou. Odpracovaná hodina se
      // stala, i když zakázka zmizela, a musí zůstat ve výkazu.
      d.zaznamy.forEach(function (c) { if (c.zakazka === id) c.zakazka = null; });
      if (d.stopky.zakazka === id) d.stopky.zakazka = null;
    });
    Z.cvak('mechanika');
    A().rekni('Zakázka ' + popis + ' smazána');
    A().zpet();
  }

  O.zakazka = {
    sestav: function (el) {
      el.addEventListener('change', function (e) {
        var x = e.target.closest('[data-pole]');
        if (x) ulozPole(x.dataset.pole, x.value);
      });
      // Datum v řádku seznamu nemá ikonu kalendáře, na to tam není místo.
      // Otvírá ho celé pole, což je stejně to, kam prst míří.
      el.addEventListener('click', function (e) {
        var d = e.target.closest('input[type="date"]');
        if (d && d.showPicker) { try { d.showPicker(); } catch (chyba) {} }
      });
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        if (b.dataset.akce === 'faze') plochaFazi();
        if (b.dataset.akce === 'checklist') plochaSeznamu();
        if (b.dataset.akce === 'mer') meritZakazku();
        if (b.dataset.akce === 'smaz') smazZakazku();
      });
    },

    kresli: function (el) {
      var z = zakazkaVDetailu();
      var telo = p(el, 'telo');
      var chybi = p(el, 'chybi');
      if (telo) telo.hidden = !z;
      if (chybi) chybi.hidden = !!z;
      if (!z) { pis(el, 'hlavicka', 'Zakázka'); return; }

      var zd = D.zdravi(z);

      pis(el, 'hlavicka', 'Zakázka ' + z.cislo + ', ' + D.jmenoKlienta(z.klient));
      vloz(el, 'nazev', z.nazev);
      // Kolikátá fáze to je, ukazuje pásek vedle. Popisek nese jméno.
      pis(el, 'faze', velke(D.FAZE[z.faze]));
      slozeni(p(el, 'pasek'), D.FAZE.map(function (f, i) {
        return '<i class="' + (i < z.faze ? 'done' : (i === z.faze ? 'now' : '')) + '"></i>';
      }).join(''));

      pis(el, 'zaplacenoLbl', 'Zaplaceno ' + cislo(zaplacenoZa(z.id)));
      vloz(el, 'cena', z.cena ? cislo(z.cena) : '');
      pis(el, 'terminLbl', z.termin ? 'Termín, ' + D.zbyva(z.termin) : 'Termín, není');
      vloz(el, 'termin', z.termin || '');
      pis(el, 'hodinyLbl', 'Hodiny, ' + D.hodiny(zd.hodin * 60) + ' z');
      vloz(el, 'odhad', z.odhad ? String(z.odhad) : '');
      // U pevné ceny je zajímavá skutečná sazba, tedy cena dělená
      // odpracovanými hodinami. Klesá s každou hodinou a je to jediné
      // číslo, které řekne, jestli byla cena spočítaná dobře.
      // U hodinovky je sazba domluvená a nemění se.
      pis(el, 'sazbaLbl', z.cenaTyp === 'pevná' ? 'Skutečná sazba' : 'Sazba');
      pis(el, 'sazba', z.cenaTyp === 'pevná'
        ? cislo(zd.sazba) + ' Kč/h' + (zd.podSazbou ? ', pod sazbou' : '')
        : cislo(D.db.nastaveni.sazba) + ' Kč/h, hodinově');

      var c = seznamZakazky(z);
      pis(el, 'seznam', c
        ? 'Seznam ' + c.polozky.filter(function (x) { return x.done; }).length +
          ' z ' + c.polozky.length
        : 'Seznam není');

      vloz(el, 'krok', z.dalsiKrok || '');

      // Krytka se při každém vstupu sklopí zpátky. Otevřená krytka je
      // rozdělaný úkon, ne stav zakázky.
      var krytka = el.querySelector('.krytka');
      if (krytka) krytka.classList.remove('odklopena');
    }
  };

  // ============================================================
  // NOVÁ ZAKÁZKA
  // Formulář, který zakázku opravdu založí. Klient se najde podle jména,
  // nebo se založí nový, aby se kvůli první zakázce nemuselo nikam chodit.
  // ============================================================

  var TYPY = ['Web', 'Automatizace', 'Agent', 'Audit', 'Školení'];

  function hintKlienta(el) {
    var pole = el.querySelector('[data-pole="klient"]');
    var v = (pole ? pole.value : '').trim().toLowerCase();
    var pocet = D.db.klienti.length;
    var zna = D.db.klienti.some(function (k) { return k.jmeno.toLowerCase() === v; });
    if (!v) {
      pis(el, 'klientHint', pocet
        ? 'Vybrat z kartotéky, ' + kusy(pocet, 'klient', 'klienti', 'klientů')
        : 'Kartotéka je prázdná, založí se nový');
      return;
    }
    pis(el, 'klientHint', zna ? 'V kartotéce' : 'Nový klient, založí se');
  }

  function najdiKlienta(jmeno) {
    var q = jmeno.trim().toLowerCase();
    var k = D.db.klienti.filter(function (x) { return x.jmeno.toLowerCase() === q; })[0];
    if (k) return k.id;
    return D.zmen(function (d) {
      var id = 'k' + Date.now().toString(36);
      d.klienti.push({
        id: id, jmeno: jmeno.trim(), ico: '', kontakt: '', odkud: 'ručně',
        mesto: '', poznamka: '', prvni: D.den(D.dnes())
      });
      return id;
    });
  }

  function zalozZakazku(el) {
    function pole(n) { return el.querySelector('[data-pole="' + n + '"]'); }
    var klient = pole('klient');
    var nazev = pole('nazev');
    if (!klient.value.trim()) { odmitni(klient, 'Bez klienta to nejde'); return; }
    if (!nazev.value.trim()) { odmitni(nazev, 'Napiš, co to je'); return; }

    var id = D.novaZakazka({
      klient: najdiKlienta(klient.value),
      nazev: nazev.value.trim(),
      typ: p(el, 'typ').textContent.trim(),
      cenaTyp: p(el, 'cenaTyp').textContent.trim(),
      cena: zPole(pole('cena').value),
      odhad: zPole(pole('odhad').value),
      termin: pole('termin').value || ''
    });

    el.querySelectorAll('[data-pole]').forEach(function (x) { x.value = ''; });
    Z.cvak('cedule');
    A().rekni('Zakázka ' + D.zakazka(id).cislo + ' založena');
    A().jdi('zakazka', id);
  }

  O.nova = {
    sestav: function (el) {
      // Vyplněný formulář ve fragmentu je návrhová pravda pro galerii.
      // V appce se otevírá prázdný, jinak by jedno ťuknutí založilo
      // zakázku pro cizího klienta.
      el.querySelectorAll('[data-pole]').forEach(function (x) { x.value = ''; });

      el.addEventListener('input', function (e) {
        if (e.target.closest('[data-pole="klient"]')) hintKlienta(el);
      });

      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        var akce = b.dataset.akce;
        if (akce === 'zaloz') { zalozZakazku(el); return; }
        if (akce === 'typ') {
          A().vyber('Typ práce', TYPY.map(function (t) { return { nadpis: t }; }),
            function (v) { pis(el, 'typ', v.nadpis); Z.cvak('kov'); });
          return;
        }
        if (akce === 'cenaTyp') {
          // Dva stavy, tak se přehazují jako páčka, ne vybírají ze seznamu.
          var ted = p(el, 'cenaTyp').textContent.trim();
          pis(el, 'cenaTyp', ted === 'pevná' ? 'hodinová' : 'pevná');
          Z.cvak('kov');
          return;
        }
        if (akce === 'klient') {
          if (!D.db.klienti.length) { A().rekni('Kartotéka je zatím prázdná'); return; }
          A().vyber('Klient', D.db.klienti.map(function (k) {
            return { nadpis: esc(k.jmeno), pod: esc(k.mesto || ''), jmeno: k.jmeno };
          }), function (v) {
            el.querySelector('[data-pole="klient"]').value = v.jmeno;
            hintKlienta(el);
          });
        }
      });
    },

    kresli: function (el) {
      hintKlienta(el);
    }
  };

  // ============================================================
  // STOPKY
  // Vteřinovka jede plynule, protože ji táhne mechanika. Minutovka
  // v podciferníku cvakne o dílek. Dvě měřítka, dvě chování.
  // ============================================================

  function zivyCifernik(el) {
    var s = D.db.stopky;
    var ms = s.bezi ? Date.now() - s.od : 0;
    var z = s.zakazka ? D.zakazka(s.zakazka) : null;
    var sazba = D.db.nastaveni.sazba;

    pis(el, 'kdo', s.bezi ? copopis(s) : 'Nic neběží');
    pis(el, 'cas', D.trvani(ms));
    P.rucicka(p(el, 'rucicka'), Math.floor(ms / 1000) * 6, s.bezi);
    P.rucicka(p(el, 'minutovka'), Math.floor(ms / 60000) % 60 * 6, false);

    var pod;
    if (!s.bezi) {
      pod = D.zive().length
        ? 'Stiskni Start a vyber, na čem měříš.'
        : 'Zatím žádná zakázka. Čas se dá měřit i na režii.';
    } else if (!placenaKategorie(s.kategorie)) {
      pod = 'Neplacený čas, ' + D.hodiny(ms / 60000) + ' hodiny';
    } else if (z && z.odhad) {
      pod = cislo(ms / 3600000 * sazba) + ' Kč, ' +
        D.hodiny(D.minutyZakazky(z.id) + ms / 60000) + ' z ' + z.odhad + ' hodin v odhadu';
    } else {
      pod = cislo(ms / 3600000 * sazba) + ' Kč při ' + cislo(sazba) + ' Kč za hodinu';
    }
    pis(el, 'pod', pod);

    pis(el, 'spinac', s.bezi ? 'Stop' : 'Start');
    var prepni = p(el, 'prepni');
    if (prepni) prepni.hidden = !s.bezi;
  }

  function spustStopky(nadpis) {
    A().vyber(nadpis, coMerit(), function (v) {
      var min = D.db.stopky.bezi ? D.stopStopek() : 0;
      D.startStopek(v.zakazka, v.kategorie, '');
      Z.cvak('mechanika');
      A().rekni(min ? 'Zapsáno ' + D.hodiny(min) + ' h, měřím dál' : 'Měřím');
    });
  }

  O.stopky = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        var akce = b.dataset.akce;
        if (akce === 'spinac') {
          if (!D.db.stopky.bezi) { spustStopky('Na čem měřím'); return; }
          var min = D.stopStopek();
          Z.cvak('mechanika');
          A().rekni(min ? 'Zapsáno ' + D.hodiny(min) + ' h'
                        : 'Míň než minuta, nezapisuje se');
          return;
        }
        if (akce === 'prepni') { spustStopky('Přepnout na'); return; }
        if (akce === 'kategorie') {
          if (!D.db.stopky.bezi) { A().rekni('Nic neběží'); return; }
          A().vyber('Kategorie času', D.KATEGORIE.map(function (k) {
            return { nadpis: velke(k), pod: placenaKategorie(k) ? 'jde na fakturu' : 'režie',
                     kategorie: k };
          }), function (v) {
            D.zmen(function (d) { d.stopky.kategorie = v.kategorie; });
            Z.cvak('kov');
          });
        }
      });
    },

    kresli: zivyCifernik,
    tik: zivyCifernik
  };

  // ============================================================
  // VÝKAZ
  // Rozpis odpracovaného času za měsíc. Hodiny, které se nezměřily
  // stopkami, se dopisují ručně: po prvním zapomenutém startu by výkaz
  // přestal sedět a appka by přestala mít cenu.
  // ============================================================

  var mesicPosun = 0;

  function mesicVykazu() {
    var d0 = D.dnes();
    return new Date(d0.getFullYear(), d0.getMonth() + mesicPosun, 1);
  }

  function formularHodin(v) {
    var telo = A().plachta('Dopsat hodiny',
      '<div class="pair"><span class="lbl">Kolik hodin</span>' +
      '<input class="psaci tab" data-h inputmode="decimal" placeholder="1,5"></div>' +
      '<div class="pair mt3"><span class="lbl">Kdy</span>' +
      '<input class="psaci" type="date" data-d value="' + D.den(D.dnes()) + '"></div>' +
      '<div class="pair mt3"><span class="lbl">Na čem, ' + esc(v.nadpis) + '</span>' +
      '<input class="psaci" data-t placeholder="Krátká poznámka"></div>' +
      '<div class="center mt4"><button class="pill solid" data-ok>Zapsat</button></div>');
    if (!telo) return;

    var hodin = telo.querySelector('[data-h]');
    setTimeout(function () { hodin.focus(); }, 280);

    telo.querySelector('[data-ok]').addEventListener('click', function () {
      // Hodiny se píšou desetinnou čárkou, protože tak je má člověk
      // v hlavě. Tečka projde taky, ať se nemusí přemýšlet.
      var h = parseFloat(String(hodin.value).replace(',', '.'));
      if (!(h > 0)) { odmitni(hodin, 'Napiš, kolik hodin'); return; }
      var minut = Math.round(h * 60);
      D.pridejZaznam(v.zakazka, minut, v.kategorie,
                     telo.querySelector('[data-t]').value.trim(),
                     telo.querySelector('[data-d]').value || D.den(D.dnes()));
      A().zavriPlochu();
      Z.cvak('cedule');
      A().rekni('Zapsáno ' + D.hodiny(minut) + ' h');
    });
  }

  O.vykaz = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        var akce = b.dataset.akce;
        if (akce === 'mesic-zpet' || akce === 'mesic-vpred') {
          if (akce === 'mesic-vpred' && mesicPosun >= 0) {
            odmitni(b, 'Tenhle měsíc ještě neskončil');
            return;
          }
          mesicPosun += akce === 'mesic-vpred' ? 1 : -1;
          Z.cvak('tik');
          A().prekresli();
          P.najezd(el);
          return;
        }
        if (akce === 'dopsat') {
          A().vyber('Na co dopisuji', coMerit(), formularHodin);
        }
      });
    },

    kresli: function (el) {
      var m = mesicVykazu();
      var pristi = new Date(m.getFullYear(), m.getMonth() + 1, 1);
      var vse = D.minutyMesice(m);
      var placene = D.minutyPlacene(m, pristi);

      pis(el, 'mesic', D.MESICE_1[m.getMonth()] +
        (m.getFullYear() === D.dnes().getFullYear() ? '' : ' ' + m.getFullYear()));
      pis(el, 'hodin', D.hodiny(vse));
      pis(el, 'fakturace', D.hodiny(placene));
      pis(el, 'rezie', D.hodiny(vse - placene));
      pis(el, 'koruny', cislo(placene / 60 * D.db.nastaveni.sazba));

      var zaznamy = D.db.zaznamy.filter(function (c) {
        return D.stejnyMesic(D.zDne(c.den), m);
      }).sort(function (a, b) {
        if (a.den === b.den) return (b.zacatek || 0) - (a.zacatek || 0);
        return a.den < b.den ? 1 : -1;
      });

      slozeni(p(el, 'rozpis'), zaznamy.length
        ? zaznamy.map(function (c) {
            var z = c.zakazka ? D.zakazka(c.zakazka) : null;
            var text = D.datumKratce(c.den) + ' ' +
              (z ? D.jmenoKlienta(z.klient) : velke(c.kategorie));
            if (z && !c.fakturovatelne) text += ', ' + c.kategorie;
            return radek(esc(text), D.hodiny(c.minuty));
          }).join('')
        : prazdno('Za tenhle měsíc nic', 'Spusť stopky, nebo hodiny dopiš ručně.'));
    }
  };
})();
