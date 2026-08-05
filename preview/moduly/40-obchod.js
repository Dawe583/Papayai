/* ============================================================
   Etalon, obchod. Etapa čtyři z docs/07-dodelani.md.

   Čtyři obrazovky: kartotéka, karta klienta, nabídky a sliby. Zkouška
   etapy zní "žádná nabídka neleží bez odpovědi déle než týden, aniž bych
   o tom věděl". Z toho plyne, co tenhle soubor dělá a co vědomě nedělá.

   Dělá tři věci:

   1. Hlídá ticho. Nabídka bez odpovědi sedm dní se hlásí sama, stejnou
      lhůtou, jakou má hori() v data.js. Kdyby se lhůty rozešly, panel by
      hlásil ticho, které tenhle seznam nezná, a jedna z nich by lhala.
   2. Měří teplo vztahu. Dny od posledního kontaktu proti tomu, co si
      u mě klient nechal. Měsíc ticha u klienta za tři sta tisíc je
      zanedbání, u poptávky, která zatím nic nepřinesla, normální provoz.
      Jedna lhůta pro všechny by tenhle rozdíl zahodila.
   3. Drží sliby s termínem. Slib bez termínu neexistuje, proto se termín
      nevypisuje, ale vybírá ze čtyř lhůt: bez vybrané lhůty slib nevznikne.

   Nedělá stavbu nabídky z ceníku ani export dokumentu. 07-dodelani.md to
   v oddílu "Co škrtnout" vyškrtlo a sólo projekt umře na rozsah, ne na
   složitost. Nabídka je tady záznam o stavu, ne papír.

   Data se mění jedinou povolenou cestou, tedy přes zmen(). Kartotéka,
   nabídky a sliby nemají v data.js vlastní úkony, tak si je tenhle soubor
   píše sám, ale tvar záznamu drží přesně podle osiva. Kdyby se pole
   rozešla, rozbije se export i migrace, ne jen obrazovka.

   Kresli() se smí spustit kolikrát chce a musí skončit vždycky stejně.
   Obsah se proto skládá do řetězce a zapisuje se, jen když se změnil.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  // Pohyb a zvuk jsou volitelné vrstvy. V sestavení jsou vždycky, ale
  // obrazovka se o ně nesmí opřít: bez nich má stav naskočit, ne zmizet.
  var P = window.Etalon.pohyb || { zamitni: function () {}, najezd: function () {} };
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
      změně dat. Přepisovat DOM naslepo by shodilo stisk pod prstem
      a rozjelo animace, které se hýbat nemají. */
  function slozeni(el, kod) {
    if (!el || el.dataset.slozeno === kod) return el;
    el.innerHTML = kod;
    el.dataset.slozeno = kod;
    return el;
  }

  /** Jména klientů a texty slibů píše uživatel, takže se do značek
      nesmí dostat syrová. */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function velke(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

  /** Počet česky. Jedna nabídka, dvě nabídky, pět nabídek. */
  function kusy(n, jedna, dve, pet) {
    if (n === 1) return n + ' ' + jedna;
    if (n >= 2 && n <= 4) return n + ' ' + dve;
    return n + ' ' + pet;
  }

  function cislo(n) { return D.cislo(n || 0); }
  function kc(n) { return cislo(n) + ' Kč'; }

  function prazdno(nadpis, veta) {
    return '<div class="prazdno"><b>' + esc(nadpis) + '</b>' + esc(veta) + '</div>';
  }

  function radek(k, v, atr) {
    return '<div class="row"' + (atr || '') + '><span class="k">' + k +
      '</span><span class="v">' + v + '</span></div>';
  }

  /** Číslo z pole, do kterého se píše rukou. Mezery v tisících i tečky se
      ignorují, protože se částky opisují z nabídky tak, jak jsou napsané. */
  function zPole(v) {
    var c = String(v || '').replace(/[^0-9]/g, '');
    return c ? parseInt(c, 10) : 0;
  }

  /** První řádek zapsaného textu. Do jednořádkového pole se dá vložit
      odstavec a seznam by se tím rozjel do výšky. */
  function veta(text, strop) {
    var t = String(text || '').split('\n')[0].trim();
    return strop ? t.slice(0, strop) : t;
  }

  /** Id věci, na kterou se dívám. Rám ho drží v arg, ale při studeném
      startu z odkazu se obrazovka může kreslit dřív, než rám vznikne,
      takže se sáhne i do adresy. */
  function argument() {
    var a = A();
    if (a) return a.arg;
    return (location.hash || '').replace('#', '').split(':')[1] || null;
  }

  function noveId(predpona) {
    return predpona + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
  }

  function rekni(text) { var a = A(); if (a) a.rekni(text); }

  /** Zamítnutí. Prvek zavrtí hlavou, ozve se chyba a řekne se proč.
      Tiché nic by znamenalo, že appka neví, co se stalo. */
  function odmitni(x, text) {
    P.zamitni(x);
    Z.cvak('chyba');
    rekni(text);
  }

  function dnuOd(datum) {
    if (!datum) return 0;
    return Math.round((D.dnes() - D.zDne(datum)) / D.DEN);
  }

  // ============================================================
  // ZÁPISY DO DAT
  // data.js má úkony na zakázky, čas a peníze, na kartotéku, nabídky
  // a sliby ne. Píšou se proto odsud, ale pořád jedinou povolenou cestou,
  // tedy přes zmen(): ta uloží a řekne to obrazovkám.
  // ============================================================

  function novyKlient(jmeno, odkud) {
    return D.zmen(function (d) {
      var id = noveId('k');
      d.klienti.push({
        id: id, jmeno: jmeno, ico: '', kontakt: '', odkud: odkud || 'ručně',
        mesto: '', poznamka: '', prvni: D.den(D.dnes())
      });
      return id;
    });
  }

  function upravKlienta(id, pole, hodnota) {
    D.zmen(function (d) {
      d.klienti.forEach(function (k) { if (k.id === id) k[pole] = hodnota; });
    });
  }

  /** Nová nabídka. Položky zůstávají prázdné: nabídka se tady nestaví
      z ceníku, jen se hlídá její stav. Pole ale musí existovat, aby tvar
      záznamu seděl na osivo. */
  function novaNabidka(klientId, cena) {
    return D.zmen(function (d) {
      var id = noveId('n');
      d.nabidky.push({
        id: id, klient: klientId, zakazka: null, cena: cena,
        stav: 'rozepsaná', odeslano: '', odpoved: null, duvod: '', polozky: []
      });
      return id;
    });
  }

  /** Posun stavu nabídky. Datum se dopisuje sem, ne do obrazovky: hlídání
      ticha stojí na tom, kdy nabídka odešla, a to se nesmí dát obejít. */
  function posunNabidku(id, stav, duvod) {
    D.zmen(function (d) {
      d.nabidky.forEach(function (n) {
        if (n.id !== id) return;
        n.stav = stav;
        if (stav === 'odeslaná') {
          n.odeslano = D.den(D.dnes());
          n.odpoved = null;
          n.duvod = '';
        }
        if (stav === 'přijatá' || stav === 'odmítnutá') n.odpoved = D.den(D.dnes());
        if (stav === 'odmítnutá') n.duvod = duvod || '';
      });
    });
  }

  function novySlib(text, termin, komu) {
    return D.zmen(function (d) {
      var id = noveId('s');
      d.sliby.push({ id: id, text: text, komu: komu || null, termin: termin, splneno: false });
      return id;
    });
  }

  // ============================================================
  // KLIENT V ČÍSLECH
  // Nic se neukládá podruhé. Všechno, co karta ukazuje, se počítá ze
  // zakázek, plateb a záznamů času, takže to nemůže zastarat.
  // ============================================================

  function zakazkyKlienta(id) {
    return D.db.zakazky.filter(function (z) { return z.klient === id; });
  }

  /** Rejstřík zakázek klienta. Platby i záznamy času visí na zakázce,
      ne na klientovi, takže se přes něj musí projít při každém součtu. */
  function jehoZakazky(id) {
    var mapa = {};
    zakazkyKlienta(id).forEach(function (z) { mapa[z.id] = true; });
    return mapa;
  }

  /** Co u mě klient utratil. Ze zaplacených faktur, ne z cen zakázek:
      cena je dohoda, zaplaceno je fakt. */
  function utratil(id) {
    var jeho = jehoZakazky(id);
    return D.db.platby.reduce(function (a, x) {
      return (x.zaplaceno && jeho[x.zakazka]) ? a + x.castka : a;
    }, 0);
  }

  function minutyKlienta(id) {
    var jeho = jehoZakazky(id);
    return D.db.zaznamy.reduce(function (a, c) {
      return jeho[c.zakazka] ? a + c.minuty : a;
    }, 0);
  }

  /** Jak platí. Otevřená faktura po splatnosti přebije všechno ostatní,
      protože to je stav, ne historie. Jinak rozhoduje průměrné zpoždění
      zaplacených faktur proti jejich splatnosti. */
  function plati(id) {
    var jeho = jehoZakazky(id);
    var poSplatnosti = 0, ceka = 0, zpozdeni = 0, pocet = 0;
    D.db.platby.forEach(function (x) {
      if (!jeho[x.zakazka] || !x.vystaveno) return;
      if (!x.zaplaceno) {
        ceka++;
        if (D.zDne(x.splatnost) < D.dnes()) poSplatnosti++;
        return;
      }
      zpozdeni += Math.round((D.zDne(x.zaplaceno) - D.zDne(x.splatnost)) / D.DEN);
      pocet++;
    });
    if (poSplatnosti) {
      return { text: kusy(poSplatnosti, 'faktura', 'faktury', 'faktur') + ' po splatnosti',
               pozde: true };
    }
    if (!pocet) return { text: ceka ? 'faktura čeká' : 'zatím nefakturováno', pozde: false };
    var prumer = Math.round(zpozdeni / pocet);
    if (prumer < -1) return { text: 'platí dřív', pozde: false };
    if (prumer <= 3) return { text: 'platí včas', pozde: false };
    return { text: 'platí o ' + D.dnu(prumer) + ' později', pozde: false };
  }

  /** Poslední kontakt. Nikde se neukládá, skládá se ze stop, které po sobě
      klient v datech nechal: posun fáze, zapsaná hodina, faktura, nabídka,
      zápis z hovoru. Vlastní pole by znamenalo další věc, kterou musím
      ručně udržovat, a přesně na tom osobní nástroje umírají. */
  function posledniKontakt(k) {
    var jeho = jehoZakazky(k.id);
    var kdy = k.prvni || '';
    function novejsi(d) { if (d && d > kdy) kdy = d; }

    zakazkyKlienta(k.id).forEach(function (z) {
      (z.historie || []).forEach(function (h) { novejsi(h.kdy); });
    });
    D.db.zaznamy.forEach(function (c) { if (jeho[c.zakazka]) novejsi(c.den); });
    D.db.platby.forEach(function (x) {
      if (!jeho[x.zakazka]) return;
      novejsi(x.vystaveno);
      novejsi(x.zaplaceno);
    });
    D.db.nabidky.forEach(function (n) {
      if (n.klient !== k.id) return;
      novejsi(n.odeslano);
      novejsi(n.odpoved);
    });
    D.db.zapisy.forEach(function (w) {
      if (jeho[w.vazba]) novejsi(D.den(new Date(w.cas)));
    });
    return kdy;
  }

  // Lhůta chladnutí ve dnech. Klient bez obratu má devadesát dní, ten,
  // kdo mi vydělal nejvíc, třicet. Mezi tím se přechází plynule podle
  // podílu na obratu, aby si stupnici nemusel nikdo nastavovat.
  var LHUTA_KLID = 90;
  var LHUTA_NEJ = 30;

  function nejvyssiObrat() {
    return D.db.klienti.reduce(function (a, k) {
      return Math.max(a, utratil(k.id));
    }, 0);
  }

  /** Teplo vztahu. Není to čas od kontaktu, je to čas od kontaktu proti
      tomu, co si u mě klient nechal. Plný sloupec je čerstvý kontakt,
      prázdný znamená ticho delší, než u tohohle klienta smí být. */
  function teplota(k, strop) {
    var kdy = posledniKontakt(k);
    var dnu = kdy ? Math.max(0, dnuOd(kdy)) : 0;
    var podil = strop > 0 ? Math.min(1, utratil(k.id) / strop) : 0;
    var lhuta = Math.round(LHUTA_KLID - (LHUTA_KLID - LHUTA_NEJ) * podil);
    return {
      kdy: kdy,
      dnu: dnu,
      lhuta: lhuta,
      teplo: Math.max(0, Math.min(1, 1 - dnu / lhuta))
    };
  }

  function popisTepla(t) {
    return 'Teploměr vztahu, poslední kontakt ' + D.predDny(t.dnu) +
      ', lhůta ' + D.dnu(t.lhuta);
  }

  // ============================================================
  // KARTOTÉKA
  // Krabice s kartami. Karta je otisk do papíru, ne polštář, takže
  // rozpočet ploch zůstává celý na tlačítku dole.
  // ============================================================

  /** Pořadí v krabici není abeceda. Nahoře je ten, u koho ticho stojí
      nejvíc, tedy nejchladnější karta. Při stejném chladu rozhoduje obrat:
      u toho, kdo mi vydělal víc, je ticho dražší. */
  function poradiKaret() {
    var strop = nejvyssiObrat();
    return D.db.klienti.map(function (k) {
      return { k: k, t: teplota(k, strop), obrat: utratil(k.id) };
    }).sort(function (a, b) {
      if (a.t.teplo !== b.t.teplo) return a.t.teplo - b.t.teplo;
      return b.obrat - a.obrat;
    });
  }

  function karta(x) {
    var kde = x.k.mesto ? ', ' + x.k.mesto : '';
    return '<div class="karta" data-go="klient" data-id="' + esc(x.k.id) + '">' +
      '<div class="hlava">' +
      '<span class="jmeno">' + esc(x.k.jmeno) + '</span>' +
      '<span class="kdy">' + esc(velke(D.predDny(x.t.dnu))) + '</span>' +
      '</div>' +
      '<div class="odkud">' + esc(velke(x.k.odkud || 'neznámo odkud') + kde) + '</div>' +
      '<div class="gauge teplomer mt1" role="img" aria-label="' + esc(popisTepla(x.t)) + '">' +
      '<i class="hladina" style="width:' + (x.t.teplo * 100).toFixed(1) + '%"></i>' +
      '</div></div>';
  }

  // Odkud klienti chodí. Krátký seznam schválně: po roce je z něj jediné
  // číslo, které řekne, kam má smysl dávat energii, a to jde přečíst jen
  // tehdy, když se stejná věc pokaždé jmenuje stejně.
  var ODKUD = ['doporučení', 'formulář na webu', 'osobně', 'LinkedIn', 'jinak'];

  /** Nová karta ve dvou krocích. Jméno a odkud přišel, nic víc: IČO a sídlo
      doplní ARES, až bude, a bez nich karta funguje. Karta vzniká hned po
      jménu, takže se zavřením druhého kroku nic neztratí.

      Po založení se rovnou otevře, protože nová karta je v krabici ta
      nejteplejší, tedy úplně dole, a hledat ji po založení očima by byla
      přesně ta otrava, na které osobní nástroje umírají. */
  function novaKarta() {
    var a = A();
    if (!a) return;
    a.dialog('Nový klient', 'Jméno firmy', function (text) {
      var jmeno = veta(text, 60);
      if (!jmeno) { rekni('Bez jména to není karta'); return; }
      var id = novyKlient(jmeno, 'ručně');
      Z.cvak('cedule');
      a.jdi('klient', id);
      a.vyber('Odkud přišel', ODKUD.map(function (o) {
        return { nadpis: velke(o), odkud: o };
      }), function (v) {
        upravKlienta(id, 'odkud', v.odkud);
        Z.cvak('kov');
      });
    });
  }

  O.klienti = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        if (e.target.closest('[data-akce="novy"]')) novaKarta();
      });
    },

    kresli: function (el) {
      var karty = poradiKaret();
      pis(el, 'pocet', String(karty.length));
      slozeni(p(el, 'seznam'), karty.map(karta).join('') || prazdno(
        'Kartotéka je prázdná',
        'Karta vznikne sama, když založíš zakázku. Přidat se dá i tady, ' +
        'třeba když je zatím jen o čem mluvit.'));
    }
  };

  // ============================================================
  // KARTA KLIENTA
  // Odpověď na jednu otázku: mám se ozvat, a s čím.
  // ============================================================

  function klientVDetailu() { return D.klient(argument()); }

  /** Další krok. Slib s nejbližším termínem má přednost před krokem
      zakázky: slib je závazek vůči člověku, krok je poznámka pro mě. */
  function dalsiKrok(k) {
    var jeho = D.db.sliby.filter(function (s) {
      return !s.splneno && s.komu === k.id && s.termin;
    }).sort(function (a, b) { return a.termin < b.termin ? -1 : 1; });
    if (jeho.length) return veta(jeho[0].text) + ', ' + D.zbyva(jeho[0].termin);

    var prace = zakazkyKlienta(k.id).filter(function (z) {
      return z.faze < 6 && z.dalsiKrok;
    });
    if (prace.length) return prace[0].dalsiKrok;
    return 'Nic nečeká. Ozvat se dřív, než vychladne.';
  }

  // Delší seznam se nekrátí písmem, ale počtem řádků. Zbytek se sečte do
  // jednoho řádku, aby karta zůstala kartou a ne výpisem.
  var ZAKAZEK_STROP = 5;

  function seznamZakazek(k) {
    var jeho = zakazkyKlienta(k.id).slice().sort(function (a, b) {
      return b.cislo.localeCompare(a.cislo);
    });
    if (!jeho.length) {
      return prazdno('Zatím žádná zakázka',
        'Klient v kartotéce je, práce ještě ne. Nová zakázka se zakládá v Zakázkách.');
    }
    var s = D.db.stopky;
    var kod = jeho.slice(0, ZAKAZEK_STROP).map(function (z) {
      // Rozdělaný stav: na téhle zakázce zrovna běží stopky, takže cena
      // v tuhle chvíli neplatí, roste. Radši to říct, než potichu lhát.
      var mer = s.bezi && s.zakazka === z.id;
      var hodnota = mer ? '<span class="muted">měřím</span>'
        : (z.cena ? '<span class="tab">' + cislo(z.cena) + '</span>'
                  : '<span class="muted">' + esc(D.FAZE[z.faze]) + '</span>');
      return radek(esc(z.cislo + ' ' + z.nazev), hodnota,
                   ' data-go="zakazka" data-id="' + esc(z.id) + '"');
    }).join('');
    if (jeho.length > ZAKAZEK_STROP) {
      kod += radek('<span class="muted">a další</span>',
                   '<span class="muted">' + (jeho.length - ZAKAZEK_STROP) + '</span>');
    }
    return kod;
  }

  /** Kontakt. Bez adresy nemá odkaz kam vést, tak se z něj stane pozvánka
      ji doplnit. Prázdné pole je práce, ne stav, kterým se dá projít. */
  function kresliKontakt(el, k) {
    var odkaz = p(el, 'mail');
    pis(el, 'adresa', k.kontakt || 'Doplnit kontakt');
    if (!odkaz) return;
    if (k.kontakt) odkaz.setAttribute('href', 'mailto:' + k.kontakt);
    else odkaz.removeAttribute('href');
    odkaz.title = k.kontakt ? 'Napsat na ' + k.kontakt : 'Kontakt zatím není';
  }

  function dopisKontakt() {
    var k = klientVDetailu();
    var a = A();
    if (!k || !a) return;
    a.dialog('Kontakt', 'Mail na klienta', function (text) {
      var adresa = veta(text, 80);
      if (!adresa) return;
      upravKlienta(k.id, 'kontakt', adresa);
      Z.cvak('cedule');
      rekni('Kontakt doplněn');
    });
  }

  O.klient = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var odkaz = e.target.closest('[data-p="mail"]');
        if (odkaz && !odkaz.getAttribute('href')) { e.preventDefault(); dopisKontakt(); return; }
        var b = e.target.closest('[data-akce]');
        if (b && b.dataset.akce === 'slib') {
          var k = klientVDetailu();
          if (k) zeptejSeNaSlib(k.id, k.jmeno);
        }
      });
    },

    kresli: function (el) {
      var k = klientVDetailu();
      var telo = p(el, 'telo');
      var chybi = p(el, 'chybi');
      if (telo) telo.hidden = !k;
      if (chybi) chybi.hidden = !!k;
      if (!k) return;

      var t = teplota(k, nejvyssiObrat());
      var jakPlati = plati(k.id);
      var utraceno = utratil(k.id);

      pis(el, 'jmeno', k.jmeno);
      pis(el, 'odkud', velke(k.odkud || 'neznámo odkud') + (k.mesto ? ', ' + k.mesto : ''));
      var stav = pis(el, 'plati', velke(jakPlati.text));
      if (stav) stav.classList.toggle('pozde', jakPlati.pozde);

      // Teploměr je stálý prvek, ne přepisovaná značka, takže hladina
      // dojede plynule, jako když rtuť klesá. Viz .gauge v pohyb.css.
      var teplomer = p(el, 'teplomer');
      if (teplomer) {
        teplomer.setAttribute('aria-label', popisTepla(t));
        var hladina = teplomer.querySelector('.hladina');
        if (hladina) hladina.style.width = (t.teplo * 100).toFixed(1) + '%';
      }
      pis(el, 'kontakt', velke(D.predDny(t.dnu)));

      var utracenoText = cislo(utraceno);
      var cifer = utracenoText.replace(/[^0-9]/g, '').length;
      var pole = pis(el, 'utratil', utracenoText);
      if (pole) pole.classList.toggle('uzke', cifer >= 7);
      pis(el, 'zakazek', String(zakazkyKlienta(k.id).length));
      pis(el, 'hodin', D.hodiny(minutyKlienta(k.id)));

      pis(el, 'krok', dalsiKrok(k));
      slozeni(p(el, 'zakazky'), seznamZakazek(k));
      kresliKontakt(el, k);
    }
  };

  // ============================================================
  // NABÍDKY
  //
  // Hlídání ticha je jediná věc, kvůli které se tenhle modul otvírá.
  // Sedm dní je stejná lhůta, jakou má hori() v data.js: kdyby se
  // rozešly, panel by hlásil ticho, které tenhle seznam nezná.
  // ============================================================

  var TICHO_DNU = 7;
  var TICHO_POPLACH = 14;

  function nabidka(id) {
    return D.db.nabidky.filter(function (n) { return n.id === id; })[0] || null;
  }

  function dnuTicha(n) {
    if (n.stav !== 'odeslaná' || !n.odeslano) return 0;
    return Math.max(0, dnuOd(n.odeslano));
  }

  function mlci(n) { return dnuTicha(n) >= TICHO_DNU; }

  function uzavrena(n) { return n.stav === 'přijatá' || n.stav === 'odmítnutá'; }

  /** Pořadí. Nahoře to, co mlčí nejdéle, pak rozepsané, které mám na stole
      já, pak odeslané, u kterých lhůta ještě běží, a nakonec uzavřené.
      Uzavřené nemizí: úspěšnost a důvody odmítnutí se počítají z nich. */
  function poradiNabidek() {
    return D.db.nabidky.map(function (n) {
      var ticho = dnuTicha(n);
      var vaha = 3;
      if (mlci(n)) vaha = 0;
      else if (n.stav === 'rozepsaná') vaha = 1;
      else if (n.stav === 'odeslaná') vaha = 2;
      return { n: n, ticho: ticho, vaha: vaha };
    }).sort(function (a, b) {
      if (a.vaha !== b.vaha) return a.vaha - b.vaha;
      if (a.vaha === 0) return b.ticho - a.ticho;
      return b.n.cena - a.n.cena;
    });
  }

  function popisNabidky(x) {
    var n = x.n;
    if (n.stav === 'rozepsaná') return 'Rozepsaná, ještě neodešla';
    if (n.stav === 'odeslaná') {
      return 'Odeslaná ' + D.predDny(x.ticho) + (mlci(n) ? ', ticho' : '');
    }
    if (n.stav === 'přijatá') return 'Přijatá ' + D.predDny(dnuOd(n.odpoved));
    return 'Odmítnutá' + (n.duvod ? ', ' + n.duvod : '');
  }

  function polozkaNabidky(x) {
    var n = x.n;
    var lampa = mlci(n)
      ? '<i class="lamp' + (x.ticho >= TICHO_POPLACH ? ' poplach' : '') + '"></i>' : '';
    return '<div class="item' + (uzavrena(n) ? ' muted' : '') +
      '" data-akce="posun" data-id="' + esc(n.id) + '">' +
      '<div><div class="txt">' + esc(D.jmenoKlienta(n.klient) || 'Bez klienta') + '</div>' +
      '<div class="sub">' + lampa + esc(popisNabidky(x)) + '</div></div>' +
      '<span class="side txt tab">' + cislo(n.cena) + '</span></div>';
  }

  /** Úspěšnost. Počítá se jen z nabídek, které dopadly. Kdyby se počítala
      ze všech, klesala by pokaždé, když odejde nová, a to není zpráva
      o obchodu, to je zpráva o tempu. */
  function uspesnost() {
    var prijate = 0, odmitnute = 0;
    D.db.nabidky.forEach(function (n) {
      if (n.stav === 'přijatá') prijate++;
      if (n.stav === 'odmítnutá') odmitnute++;
    });
    var rozhodnuto = prijate + odmitnute;
    return {
      prijate: prijate,
      odmitnute: odmitnute,
      rozhodnuto: rozhodnuto,
      podil: rozhodnuto ? Math.round(prijate / rozhodnuto * 100) : 0
    };
  }

  /** Důvod se ukládá krátký a malými písmeny, aby se dvě podoby téhož
      důvodu počítaly jako jeden. Bez toho by z nejčastějšího důvodu byl
      po dvaceti nabídkách seznam dvaceti různých vět. */
  function ocisti(text) {
    return veta(text, 24).toLowerCase();
  }

  function nejcastejsiDuvod() {
    var mapa = {}, nej = '', kolik = 0;
    D.db.nabidky.forEach(function (n) {
      if (n.stav !== 'odmítnutá') return;
      var d = ocisti(n.duvod);
      if (!d) return;
      mapa[d] = (mapa[d] || 0) + 1;
      if (mapa[d] > kolik) { kolik = mapa[d]; nej = d; }
    });
    return { duvod: nej, kolik: kolik };
  }

  /** Ťuknutí posune stav dál. Rozepsaná odejde, u odeslané se cesta dělí,
      tak se ptám. Uzavřená se neposouvá, ta už dopadla, jen řekne jak. */
  function tukniNaNabidku(id) {
    var n = nabidka(id);
    var a = A();
    if (!n || !a) return;

    if (n.stav === 'rozepsaná') {
      posunNabidku(id, 'odeslaná');
      Z.cvak('cedule');
      rekni('Odeslaná, hlídám ticho od dneška');
      return;
    }

    if (n.stav === 'odeslaná') {
      var jmeno = D.jmenoKlienta(n.klient) || 'nabídka';
      a.vyber('Nabídka ' + esc(jmeno), [
        { nadpis: 'Přijali', pod: kc(n.cena), stav: 'přijatá' },
        { nadpis: 'Odmítli', pod: 'zeptám se proč', stav: 'odmítnutá' },
        { nadpis: 'Poslal jsem znovu', pod: 'ticho začne od dneška', stav: 'odeslaná' }
      ], function (v) {
        if (v.stav === 'odmítnutá') { zeptejSeNaDuvod(id); return; }
        posunNabidku(id, v.stav);
        Z.cvak(v.stav === 'přijatá' ? 'cedule' : 'kov');
        rekni(v.stav === 'přijatá' ? 'Přijatá, ' + kc(n.cena) : 'Lhůta běží od dneška');
      });
      return;
    }

    rekni(n.stav === 'přijatá'
      ? 'Přijatá, ' + kc(n.cena)
      : 'Odmítnutá' + (n.duvod ? ', ' + n.duvod : ', důvod není'));
  }

  /** Jeden důvod odmítnutí. Po dvaceti nabídkách je to to nejcennější
      v celém modulu, protože je to jediné místo, kde je vidět, na čem
      obchod padá. Zavřením plochy se stav neposune: odmítnutí bez ptaní
      by ten záznam tiše zahodilo. */
  function zeptejSeNaDuvod(id) {
    var a = A();
    if (!a) return;
    a.dialog('Proč odmítli', 'Jedno slovo stačí, třeba cena', function (text) {
      var duvod = ocisti(text);
      posunNabidku(id, 'odmítnutá', duvod);
      Z.cvak('mechanika');
      rekni(duvod ? 'Odmítnuto, ' + duvod : 'Odmítnuto bez důvodu');
    });
  }

  /** Zápis nové nabídky. Komu a kolik, nic víc. Stavba nabídky z ceníku
      a export dokumentu jsou vědomě venku, viz 07-dodelani.md. */
  function zapisNabidku(tlacitko) {
    var a = A();
    if (!a) return;
    if (!D.db.klienti.length) {
      odmitni(tlacitko, 'Nejdřív karta klienta');
      return;
    }
    a.vyber('Komu', D.db.klienti.map(function (k) {
      return { nadpis: esc(k.jmeno), pod: esc(k.mesto || ''), id: k.id };
    }), function (v) {
      a.dialog('Nabídka', 'Kolik, v korunách', function (text) {
        var cena = zPole(text);
        if (!cena) { rekni('Nabídka bez ceny není nabídka'); return; }
        novaNabidka(v.id, cena);
        Z.cvak('cedule');
        rekni('Zapsaná, zatím rozepsaná');
      });
    });
  }

  O.nabidky = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        if (b.dataset.akce === 'posun') tukniNaNabidku(b.dataset.id);
        if (b.dataset.akce === 'nova') zapisNabidku(b);
      });
    },

    kresli: function (el) {
      var poradi = poradiNabidek();
      var ceka = 0, mlcici = 0, nejdele = 0;
      poradi.forEach(function (x) {
        if (x.n.stav !== 'odeslaná') return;
        ceka += x.n.cena;
        if (!mlci(x.n)) return;
        mlcici++;
        nejdele = Math.max(nejdele, x.ticho);
      });

      var soucet = cislo(ceka);
      var host = p(el, 'ceka');
      if (host) {
        // Nad deset milionů se číslo do šířky panelu nevejde. Zmenší se
        // počítadlo, ne panel.
        host.classList.toggle('uzke', soucet.replace(/[^0-9]/g, '').length >= 8);
        if (host.textContent !== soucet) host.textContent = soucet;
      }

      // Kontrolka drží ticho, ne počet nabídek. Když nemlčí nikdo, zhasne
      // a řádek to napíše, protože jas nesmí nést údaj sám.
      var lampa = p(el, 'lampa');
      if (lampa) {
        lampa.classList.toggle('off', mlcici === 0);
        lampa.classList.toggle('poplach', nejdele >= TICHO_POPLACH);
      }
      pis(el, 'ticho', mlcici
        ? mlcici + ' mlčí ' + D.dnu(nejdele)
        : (ceka ? 'lhůta běží' : 'nikdo nemlčí'));

      slozeni(p(el, 'seznam'), poradi.map(polozkaNabidky).join('') || prazdno(
        'Žádná nabídka',
        'Zapiš tu, kterou jsi poslal, ať víš, jak dlouho leží bez odpovědi.'));

      var u = uspesnost();
      var duvod = nejcastejsiDuvod();
      pis(el, 'uspesnost', u.rozhodnuto ? u.podil + ' %' : 'nic');
      pis(el, 'duvod', duvod.duvod ? velke(duvod.duvod) : 'nic');
    }
  };

  // ============================================================
  // SLIBY
  //
  // Co jsem komu slíbil a do kdy. Prošlé jsou nahoře, ne schované:
  // schovat prošlý slib by znamenalo udělat z nástroje kamaráda,
  // který mlčí.
  // ============================================================

  // Čtyři lhůty místo psaní data. Termín je povinný, tak se nevypisuje,
  // ale vybírá: bez vybrané lhůty slib nevznikne.
  var LHUTY = [
    { nadpis: 'Dnes', dnu: 0 },
    { nadpis: 'Zítra', dnu: 1 },
    { nadpis: 'Do tří dnů', dnu: 3 },
    { nadpis: 'Do týdne', dnu: 7 }
  ];

  /** Stav slibu. Hoří všechno, co má termín do 24 hodin, tedy dnes,
      zítra a co je prošlé. Je to stejná lhůta jako v hori() v data.js,
      aby panel a tenhle seznam říkaly totéž. */
  function stavSlibu(s) {
    if (!s.termin) return { zbyva: 0, proslo: false, hori: !s.splneno, text: 'bez termínu' };
    var r = Math.round((D.zDne(s.termin) - D.dnes()) / D.DEN);
    return {
      zbyva: r,
      proslo: r < 0,
      hori: r <= 1 && !s.splneno,
      text: s.splneno ? 'splněno' : (r < 0 ? 'prošlo ' + D.predDny(-r) : D.zbyva(s.termin))
    };
  }

  /** Řazení. Nesplněné podle termínu vzestupně, takže prošlé leží první.
      Splněné propadnou dolů a mezi sebou jdou od nejčerstvějšího. */
  function poradiSlibu() {
    return D.db.sliby.slice().sort(function (a, b) {
      if (!a.splneno !== !b.splneno) return a.splneno ? 1 : -1;
      if (a.termin === b.termin) return 0;
      if (a.splneno) return a.termin < b.termin ? 1 : -1;
      return a.termin < b.termin ? -1 : 1;
    });
  }

  // Splněných se vypíše jen pár. Zbytek se nezamlčí, jen se sečte:
  // odškrtnutý slib je doklad, ne obsah, na který se dívám každý den.
  var SPLNENYCH_STROP = 4;

  function polozkaSlibu(s) {
    var st = stavSlibu(s);
    var komu = s.komu ? D.jmenoKlienta(s.komu) : '';
    var tridy = 'chk' + (s.splneno ? ' done' : '') + (st.hori ? ' hori' : '');
    return '<div class="' + tridy + '" data-akce="splnit" data-id="' + esc(s.id) + '">' +
      '<i class="box"></i>' +
      '<span class="co">' + esc(veta(s.text) || 'Slib') +
      (komu ? '<i class="komu">' + esc(komu) + '</i>' : '') + '</span>' +
      (st.hori ? '<i class="lamp' + (st.proslo ? ' poplach' : '') + '"></i>' : '') +
      '<span class="kdy">' + esc(st.text) + '</span></div>';
  }

  function seznamSlibu() {
    var vse = poradiSlibu();
    var otevrene = vse.filter(function (s) { return !s.splneno; });
    var splnene = vse.filter(function (s) { return s.splneno; });
    if (!vse.length) {
      return prazdno('Nikomu nic nedlužíš',
        'Prázdný seznam slibů je dobrá zpráva, ne nedodělek. Až něco slíbíš, ' +
        'zapiš to hned, ať to nemusí držet hlava.');
    }
    var kod = otevrene.map(polozkaSlibu).join('') +
      splnene.slice(0, SPLNENYCH_STROP).map(polozkaSlibu).join('');
    if (splnene.length > SPLNENYCH_STROP) {
      kod += '<div class="vic">a dalších ' + (splnene.length - SPLNENYCH_STROP) +
        ' splněných</div>';
    }
    if (!otevrene.length) {
      kod = prazdno('Všechno splněno',
        'Nic nevisí. Splněné leží pod tím, kdyby ses chtěl podívat, co bylo.') + kod;
    }
    return kod;
  }

  /** Nový slib ve dvou krocích, věta a lhůta. Zavřením druhého kroku slib
      nevznikne, a to je záměr: slib bez termínu je přání, ne závazek. */
  function zeptejSeNaSlib(komu, jmeno) {
    var a = A();
    if (!a) return;
    a.dialog(jmeno ? 'Slib, ' + esc(jmeno) : 'Nový slib', 'Co jsem slíbil', function (text) {
      var co = veta(text, 90);
      if (!co) { rekni('Prázdný slib není slib'); return; }
      a.vyber('Do kdy', LHUTY.map(function (l) {
        var kdy = D.den(D.posun(D.dnes(), l.dnu));
        return { nadpis: l.nadpis, pod: D.datum(kdy), termin: kdy };
      }), function (v) {
        novySlib(co, v.termin, komu || null);
        Z.cvak('cedule');
        rekni('Slíbeno, ' + D.zbyva(v.termin));
      });
    });
  }

  O.sliby = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        if (b.dataset.akce === 'novy') { zeptejSeNaSlib(null, ''); return; }
        if (b.dataset.akce !== 'splnit') return;
        // Odškrtnutí se dá vzít zpátky, proto je to přepínač a ne úkon.
        // Splněný slib je doklad, ne smazaný řádek.
        var splneno = b.classList.contains('done');
        D.splnSlib(b.dataset.id);
        Z.cvak(splneno ? 'guma' : 'kov');
        rekni(splneno ? 'Zpátky mezi nesplněné' : 'Splněno');
      });
    },

    kresli: function (el) {
      var otevrenych = D.db.sliby.filter(function (s) { return !s.splneno; }).length;
      pis(el, 'pocet', String(otevrenych));
      slozeni(p(el, 'seznam'), seznamSlibu());
    }
  };
})();
