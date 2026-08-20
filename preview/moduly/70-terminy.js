/* ============================================================
   Etalon, termínovník povinností, v liště Deadlines.

   Oddíl A z docs/08-cim-nahradit-cas.md. Ze všech prověřených nápadů
   je to jediná položka, která má naráz datum, dozorový orgán
   i fakturovatelný výstup. Proto je z ní obrazovka.

   Není to feed. Je to tabulka o sedmi řádcích, která se mění jednou
   za rok, takže tady není stahování ze sítě, filtrování ani hledání.
   Řádky drží data.js v terminovnik(), tenhle soubor je jen kreslí.

   Obrazovka odpovídá na jednu otázku: co z toho prodám. Proto je nahoře
   počet povinností, které už platí, a proto je v každém řádku poslední
   a nejtmavší věta ta o prodeji.

   Povinnost sama nikam nezazvoní. Appka hlídá jen tři věci, viz hori()
   v data.js, a povinnost mezi ně nepatří. Do notifikací se dostane
   jedinou cestou: plachta z ní udělá slib s termínem.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  // Pohyb a zvuk jsou volitelné vrstvy sestavení, obrazovka se o ně
  // nesmí opřít. Náhrady končí ve stejném stavu, jen okamžitě.
  var P = window.Etalon.pohyb || {
    lamely: function () {},
    zmena: function (el, t) { if (el) el.textContent = t; }
  };
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // Rám se skládá až za moduly, takže se hledá při každém použití.
  function A() { return window.Etalon.app; }

  function rekni(text) { var a = A(); if (a) a.rekni(text); }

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
      změně dat a přepisování DOM naslepo by shodilo stisk pod prstem. */
  function slozeni(el, kod) {
    if (!el || el.dataset.slozeno === kod) return el;
    el.innerHTML = kod;
    el.dataset.slozeno = kod;
    return el;
  }

  /** Texty povinností jsou psané v kódu, ale slib z nich vzniká a čte se
      zpátky ze slibů, kam se dá psát rukou. Do značek nesmí nic syrového. */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /** Texty povinností jsou psané jako pokračování věty ("kdo nasazuje
      chatboty"). Na panelu stojí samostatně, tak začínají velkým. */
  function velke(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

  function kusy(n, jedna, dve, pet) {
    if (n === 1) return jedna;
    if (n >= 2 && n <= 4) return dve;
    return pet;
  }

  /* Prázdný stav tenhle modul nemá a nikdy mít nebude. Proč, stojí
     u funkce seznam() níž: terminovnik() vrací sedm řádků psaných v kódu,
     takže se seznam vyprázdnit nedá. Funkce prazdno(), která tu do dneška
     stála, se volala jedinkrát a z větve, na kterou se nedá dostat. */

  /** Co se má rozjet, až obrazovka dosedne, ne při každém překreslení.
      Rám kreslí a příchod obrazovky pouští hned za kreslením, takže se
      v kresli() o něm ještě neví. Fronta mikroúloh doběhne na konci téhož
      kroku, tedy už po příchodu a ještě před vykreslením snímku: třída
      příchodu v tu chvíli na ploše leží a nic mezitím neproblikne. */
  function priPrichodu(el, co) {
    if (!window.Promise) return;
    Promise.resolve().then(function () {
      var plocha = el.querySelector('.stage') || el;
      if (plocha.classList.contains('najezd')) co();
    });
  }

  /** Datum i s rokem. Deadlines sahají přes čtyři roky, takže samotný
      den a měsíc by lhaly. */
  function datumRok(s) {
    var d = D.zDne(s);
    return d.getDate() + '. ' + (d.getMonth() + 1) + '. ' + d.getFullYear();
  }

  /** Za jak dlouho. Do dvou měsíců ve dnech, dál v měsících: "za 484 dní"
      se nedá přečíst, "za 16 měsíců" ano. */
  function lhuta(x) {
    if (x.plati) return 'platí';
    if (x.dnu < 60) return D.zbyva(x.kdy);
    var m = Math.round(x.dnu / 30.4);
    return 'za ' + m + ' ' + kusy(m, 'měsíc', 'měsíce', 'měsíců');
  }

  // ============================================================
  // SLIB Z POVINNOSTI
  //
  // Slib je tvar, kterému appka rozumí: má termín, hlídá ho hori()
  // a odškrtává se v Slibech. Povinnost se do něj překlopí jednou větou.
  //
  // Věta se skládá jen z povinnosti, takže se dá napodruhé poznat.
  // Díky tomu appka ví, co už je slíbené, aniž by si k tomu vedla
  // vlastní tabulku a aniž by se sahalo na tvar dat.
  // ============================================================

  var STROP_SLIBU = 90;

  function bezTecky(s) { return String(s || '').trim().replace(/\.$/, ''); }

  function textSlibu(x) {
    var t = x.stav === 'daleko'
      ? 'Podívat se na ' + x.co
      : 'Nabídnout: ' + bezTecky(x.prodam);
    return t.slice(0, STROP_SLIBU).trim();
  }

  function slibKPovinnosti(x) {
    var t = textSlibu(x);
    return D.db.sliby.filter(function (s) {
      return !s.splneno && s.text === t;
    })[0] || null;
  }

  /** Zápis do dat jedinou povolenou cestou. Tvar záznamu sedí na osivo,
      jinak se rozbije export i migrace, ne jen tahle obrazovka. */
  function novySlib(text, termin) {
    return D.zmen(function (d) {
      var id = 's' + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
      d.sliby.push({ id: id, text: text, komu: null, termin: termin, splneno: false });
      return id;
    });
  }

  // ============================================================
  // SEZNAM
  // ============================================================

  /** Řádek povinnosti. Tři pruhy: název s kontrolkou, jeden potlačený
      řádek s termínem, adresátem a dozorem, a věta o prodeji. Termín
      a dozor jsou schválně v jednom odstavci: každý na vlastním řádku
      vypadá jako tabulka o sedmi sloupcích a řádek naroste o půl výšky.
      Věta o prodeji stojí poslední a má plnou tuš, protože kvůli ní
      se sem chodí. */
  /** Blízkost termínu jako štítek. Do 20. srpna to byla doutnavka před
      názvem, tedy kontrolka, a doktrína ji nahradila štítkem se slovem
      (docs/03-design.md, "Co se stalo se starými předměty"): tuš sama
      neřekne, jestli je to za týden nebo za čtyři roky, a barvu navíc
      nerozezná každý.

      Čtyři stupně a nic mezi tím. Co platí, je pozor; do sedmi dnů
      varování; do jedenatřiceti akcent; dál bez barvy. Meze jsou tytéž,
      podle kterých se dělí seznam (PREDELY níž), takže štítek nikdy
      neřekne něco jiného než nadpis nad ním. */
  function stitekBlizkosti(x) {
    if (x.plati) return { trida: 'pozor', text: 'Platí' };
    if (x.dnu <= 7) return { trida: 'varovani', text: velke(lhuta(x)) };
    if (x.dnu <= 31) return { trida: 'akcent', text: velke(lhuta(x)) };
    return { trida: '', text: velke(lhuta(x)) };
  }

  function radekPovinnosti(x) {
    var daleko = x.stav === 'daleko';
    var slib = slibKPovinnosti(x);
    var st = stitekBlizkosti(x);
    var pod = (x.plati ? 'Platí od ' : 'Od ') + datumRok(x.kdy) +
      (x.plati ? '' : ', ' + lhuta(x)) + ', ' + x.koho +
      (x.dozor ? ', dozor ' + x.dozor : '');
    // Řádek seznamu z knihovny (.q-polozka), ne vlastní .item: tělo je
    // sloupec tří pruhů, akce vpravo nese štítek blízkosti. Tlačítko,
    // protože se na řádek ťuká a plachta se otevírá i Enterem.
    return '<button class="q-polozka klik' + (daleko ? ' dalek dim' : '') + '"' +
      ' data-akce="otevri" data-kdy="' + esc(x.kdy) + '">' +
      '<span class="telo">' +
      '<span class="nazev">' + esc(x.co) + '</span>' +
      '<span class="druhy">' + esc(pod) + '</span>' +
      // Rytá visačka před větou o prodeji, doslova značka modulu
      // Proposals: věta o prodeji JE nabídka a jedno znamení má
      // v appce znamenat jednu věc. U dalekého řádku ji ztlumí
      // zděděná tuš 2 z .dim.
      '<span class="prodam"><svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M20.5 12.5l-8 8-9-9v-8h8z"/><circle cx="7.5" cy="7.5" r="1.5"/>' +
      '</svg> ' + esc(x.prodam) + '</span>' +
      (slib ? '<span class="druhy slibeno">Slíbeno, ' + esc(D.zbyva(slib.termin)) + '</span>' : '') +
      '</span>' +
      '<span class="akce"><span class="q-chip mala prijel' +
      (st.trida ? ' ' + st.trida : '') + '">' + esc(st.text) + '</span></span>' +
      '</button>';
  }

  /** Předěly v seznamu. Do dneška šel seznam jedním chodem bez jediného
      předělu, takže tento týden a za rok vypadaly stejně.

      NEJSOU TO DOSLOVNÉ TÝDNY, A JE TO ZÁMĚR. Termínovník sahá přes čtyři
      roky, tedy přes dvě stě týdnů, a z nich by jich šest neslo řádek
      a zbytek by byl prázdný nadpis. Předěly jdou po tom, jak se člověk
      ptá: co platí, co je tenhle týden, co příští, co do měsíce, co letos
      a co potom. Blízko dneška je krok týden, dál se rozšiřuje, protože
      dál se stejně nerozhoduje.

      Meze jsou ve dnech od dneška a čtou se jako "do". Sedm je týden,
      čtrnáct druhý týden, jedenatřicet měsíc a 365 rok, tedy čísla
      kalendáře, ne stupnice mezer. */
  var PREDELY = [
    { doDnu: 0, nadpis: 'Už platí' },
    { doDnu: 7, nadpis: 'Tento týden' },
    { doDnu: 14, nadpis: 'Příští týden' },
    { doDnu: 31, nadpis: 'Do měsíce' },
    { doDnu: 365, nadpis: 'Letos' }
  ];
  var PREDEL_DAL = 'Později';

  function predel(x) {
    for (var i = 0; i < PREDELY.length; i++) {
      if (x.dnu <= PREDELY[i].doDnu) return PREDELY[i].nadpis;
    }
    return PREDEL_DAL;
  }

  /** Prázdný stav tady NENÍ, a je to vědomé smazání mrtvého kódu.
      terminovnik() v data.js mapuje POVINNOSTI, což je sedm řádků psaných
      v kódu, takže seznam nemůže být prázdný nikdy: nestahuje se ze sítě,
      nefiltruje se a nemaže se. Prázdný stav, na který se nedá dostat, je
      slib, který obrazovka nikdy nesplní, a zároveň text, který nikdo
      nikdy nepřečte a nikdo neopraví. Až povinnosti někdy přijdou zvenku,
      přijde s nimi i prázdno; do té doby by tu stálo jen proto, že to tak
      vypadá zodpovědně. */
  function seznam(vse) {
    var kod = '';
    var posledni = '';
    vse.forEach(function (x) {
      var nadpis = predel(x);
      if (nadpis !== posledni) {
        kod += '<div class="skupina">' + esc(nadpis) + '</div>';
        posledni = nadpis;
      }
      kod += radekPovinnosti(x);
    });
    return kod;
  }

  /** Dvě čtení k hlavnímu číslu, obě do boku. Po termínu je počet platných
      povinností BEZ slibu, tedy skutečný dluh: hlavní číslo říká, kolik
      jich platí, tohle říká, kolik z nich jsem ještě nezvedl. Tento týden
      je počet povinností s termínem do sedmi dnů, tedy to, co se má stihnout
      teď. */
  function souhrn(vse) {
    return {
      plati: vse.filter(function (x) { return x.plati; }).length,
      bezSlibu: vse.filter(function (x) {
        return x.plati && !slibKPovinnosti(x);
      }).length,
      tydenPocet: vse.filter(function (x) {
        return x.dnu > 0 && x.dnu <= 7;
      }).length,
      dalsi: vse.filter(function (x) { return !x.plati; })[0] || null
    };
  }

  // ============================================================
  // PLACHTA
  // Celý text povinnosti se na řádek nevejde a na panel nepatří,
  // tak se vysune. Je to zároveň jediné místo, odkud vede cesta
  // z povinnosti do slibů.
  // ============================================================

  function pole(popisek, text, tridy) {
    return '<div class="pair mt3"><span class="lbl">' + esc(popisek) + '</span>' +
      '<div class="txt' + (tridy ? ' ' + tridy : '') + '">' + esc(text) + '</div></div>';
  }

  function otevri(kdy) {
    var a = A();
    if (!a) return;
    var x = D.terminovnik().filter(function (y) { return y.kdy === kdy; })[0];
    if (!x) return;

    var daleko = x.stav === 'daleko';
    var slib = slibKPovinnosti(x);
    // Nadpis plachty je štítek verzálkami, a do toho se název zákona
    // nevejde. Nese ho proto rytý titulek uvnitř, kde má šířku i velikost.
    var telo = a.plachta('Povinnost',
      '<div class="title sm">' + esc(x.co) + '</div>' +
      pole('Termín', datumRok(x.kdy) + ', ' + lhuta(x)) +
      pole('Koho se to týká', velke(x.koho)) +
      (x.dozor ? pole('Dozor', x.dozor) : '') +
      '<div class="rule bleed mt4"></div>' +
      pole('Co z toho prodám', x.prodam, daleko ? 'muted' : '') +
      // Rozdělaný stav. Slib na totéž už leží v Slibech, tak se nenabízí
      // podruhé: druhý stejný řádek by byl jen šum.
      (slib
        ? '<div class="txt muted mt4">Slíbeno, ' + esc(D.zbyva(slib.termin)) + '.</div>' +
          '<div class="center mt2"><button class="pill ghost" data-sliby>Otevřít sliby</button></div>'
        : '<div class="center mt4"><button class="pill ' + (daleko ? 'ghost' : 'solid') +
          '" data-slib>' + (daleko ? 'Připomenout' : 'Slíbit') + '</button></div>'));
    if (!telo) return;

    var doSlibu = telo.querySelector('[data-slib]');
    if (doSlibu) doSlibu.addEventListener('click', function () { zeptejSeNaLhutu(x); });

    var naSliby = telo.querySelector('[data-sliby]');
    if (naSliby) naSliby.addEventListener('click', function () {
      Z.cvak('guma');
      a.zavriPlochu();
      a.jdi('sliby');
    });
  }

  /** Druhý krok, lhůta. Slib bez termínu neexistuje, tak se termín
      nevypisuje, ale vybírá. Zavřením výběru slib nevznikne. */
  function zeptejSeNaLhutu(x) {
    var a = A();
    if (!a) return;
    var lhuty = [
      { nadpis: 'Do týdne', dnu: 7 },
      { nadpis: 'Do měsíce', dnu: 30 }
    ];
    // Týden před termínem dává smysl jen u povinnosti, která ještě
    // nezačala platit a je dost daleko na to, aby to nebylo dneska.
    if (x.dnu > 14) lhuty.push({ nadpis: 'Týden před termínem', dnu: x.dnu - 7 });

    a.vyber('Do kdy', lhuty.map(function (l) {
      var kdy = D.den(D.posun(D.dnes(), l.dnu));
      return { nadpis: l.nadpis, pod: D.datum(kdy), termin: kdy };
    }), function (volba) {
      novySlib(textSlibu(x), volba.termin);
      Z.cvak('cedule');
      rekni('Slíbeno, ' + D.zbyva(volba.termin));
    });
  }

  // ============================================================
  // OBRAZOVKA
  // ============================================================

  O.terminy = {

    sestav: function (el) {
      // Bez vlastního cvaknutí. Plachta se ozve mechanikou sama a dvě
      // ozvěny po jednom doteku znějí jako porucha.
      el.addEventListener('click', function (e) {
        var r = e.target.closest('[data-akce="otevri"]');
        if (r) otevri(r.dataset.kdy);
      });
    },

    kresli: function (el) {
      kresliDoPlochy(el);
      // Povinnosti dosednou po řádcích, ale jen při vstupu na obrazovku.
      // Při aktualizaci se přepíše jen to, co se změnilo, a seznam se
      // pod rukama nerozsype.
      priPrichodu(el, function () { P.lamely(p(el, 'seznam')); });
    }
  };

  /** Vykreslení termínovníku do libovolné plochy, která nese jeho sloty.

      PROČ TO NENÍ ROVNOU V kresli(). Podle mapy sloučení (docs/16-backlog.md,
      položka 12) Radar pohlcuje Deadlines: je to druhá poloha jeho voliče,
      tedy táž tabulka na jiné desce. Kreslení proto stojí zvlášť a Radar si
      ho zavolá na svoji plochu; kdyby si Radar kreslil povinnosti sám,
      existovaly by dvě kopie téhož a rozešly by se při první opravě.

      Sloty se jménem shodují na obou obrazovkách, takže tahle funkce
      o tom, kde stojí, vědět nemusí. Radar si kvůli tomu přejmenoval svoje
      dva sloty na pocetNalezu a nalezy: jméno seznam a pocet patří tomu,
      kdo je sdílí, ne tomu, kdo je má první. */
  function kresliDoPlochy(el) {
    var vse = D.terminovnik();
    var s = souhrn(vse);

    // Hlavní číslo je počet povinností, které už platí, protože z nich
    // plyne práce teď. Ostatní jsou kalendář, ne úkol. Změněný kus
    // dosedne jako číslice na vodoměru, nezměněné číslo se nehne.
    var poc = p(el, 'pocet');
    if (poc) P.zmena(poc, String(s.plati));
    pis(el, 'popis', s.plati
      ? kusy(s.plati, 'povinnost už platí', 'povinnosti už platí', 'povinností už platí')
      : 'zatím nic neplatí');

    // Dvě čtení k tomu číslu a předpověď, všechno do boku. Hlavička drží
    // jednu otázku, ne dvě.
    var bez = p(el, 'bezSlibu');
    if (bez) P.zmena(bez, String(s.bezSlibu));
    var tyden = p(el, 'tydenPocet');
    if (tyden) P.zmena(tyden, String(s.tydenPocet));
    pis(el, 'dalsi', s.dalsi ? 'Další ' + lhuta(s.dalsi) + '.' : 'Dál nic nepřibývá.');

    slozeni(p(el, 'seznam'), seznam(vse));
  }

  // Termínovník pro Radar, tedy pro druhou polohu jeho voliče. Vystavuje
  // se jen to, co se odjinud opravdu volá: kreslení a otevření plachty.
  window.Etalon.terminovnik = { kresli: kresliDoPlochy, otevri: otevri };
})();
