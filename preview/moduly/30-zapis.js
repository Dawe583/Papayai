/* ============================================================
   Etalon, zápis, v liště Capture. Etapa tři z docs/07-dodelani.md.

   Tři obrazovky a jedna služba:
     zapis                nahrávání, tedy co je vidět, dokud držím medailon
     hromadka             Inbox, tedy nezařazené zápisy a potvrzení, kam patří
     hledani              Search, hledání přes všechno a příkazy, při psaní
     Etalon.zapis.prepis  rozpoznávání řeči v prohlížeči

   07-dodelani.md říká, že nejdůležitější funkce není žádný modul, ale
   vkládání dat, protože osobní nástroje umírají na to, že do nich něco
   dostat je otrava. Z toho plynou tři pravidla, která tenhle soubor drží:

   1. Nejdřív uložit, pak třídit. Nahrávka je zapsaná v okamžiku, kdy
      pustím medailon. Přepis do ní dopadne, až doběhne rozpoznávání,
      a když nedoběhne, zůstane délka. Nikdy se nečeká.
   2. Zařazení je rozhodnutí, ne domněnka. Appka umí hádat, ale hádání
      musí potvrdit prst, proto ťuknutí na položku otevře výběr.
   3. Search nemá tlačítko Hledat. Každý úkon navíc je důvod appku
      neotevřít. Hledá se přitom v obou směrech: v datech, tedy v tom,
      co v přístroji leží, a mezi úkony, tedy v tom, co se dá udělat.

   Nic se tu nepočítá podruhé. Čísla i návrhy zařazení chodí z data.js,
   tenhle soubor je jen kreslí a ptá se prstu.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  // Pohyb a zvuk jsou volitelné vrstvy. Bez nich se má obsah objevit,
  // ne zmizet, takže je zaskočí náhrady, které skončí stejně, jen hned.
  var P = window.Etalon.pohyb || {
    odeber: function (el, hotovo) {
      if (el && el.parentNode) el.parentNode.removeChild(el);
      if (hotovo) hotovo();
    },
    zmena: function (el, t) { if (el) el.textContent = t; },
    lamely: function () {},
    tikni: function () {},
    bezPohybu: function () { return true; }
  };
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // Rám se skládá až za moduly, takže se na něj sahá až za běhu.
  function A() { return window.Etalon.app || null; }
  function rekni(text) { var a = A(); if (a) a.rekni(text); }

  /** Překreslení bez zápisu do dat. Přehození filtru nic neukládá, je to
      poloha oka, ne stav přístroje, takže se o něm posluchači zmen()
      nedozvědí a obrazovku musí požádat sama. */
  function projev() { var a = A(); if (a) a.prekresli(); }

  // ============================================================
  // NÁŘADÍ
  // ============================================================

  function p(el, klic) { return el.querySelector('[data-p="' + klic + '"]'); }

  function pis(el, klic, text) {
    var x = p(el, klic);
    if (x && x.textContent !== text) x.textContent = text;
    return x;
  }

  function ukaz(el, klic, stav) {
    var x = p(el, klic);
    if (x) x.hidden = !stav;
    return x;
  }

  /** Zapíše obsah, jen když se opravdu změnil. Kresli běží při každé
      změně dat, tik každou vteřinu. Přepis DOM naslepo by zahodil stisk,
      který je zrovna pod prstem, a rozepsaný dotaz v drážce. */
  function slozeni(el, kod) {
    if (!el || el.dataset.slozeno === kod) return el;
    el.innerHTML = kod;
    el.dataset.slozeno = kod;
    return el;
  }

  // ============================================================
  // POHYB OBRAZOVKY
  //
  // Dvě věci, které si CSS samo nespustí: příchod plochy po řádcích a
  // řádek, který v seznamu opravdu přibyl.
  // ============================================================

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

  /** Nová položka se do seznamu zasune shora. Třídu si nasazuje modul,
      takže si ji musí i sundat: výplň animace by na řádku zůstala ležet
      a příští přírůstek by se nespustil. */
  function zasun(radek) {
    if (!radek || P.bezPohybu()) return;
    radek.classList.add('prirustek');
    setTimeout(function () { radek.classList.remove('prirustek'); }, 380);
  }

  /** Součástka, která se na místě proměnila v jinou. Nepřijíždí, vyroste:
      .prijel je v pohyb.css MUI Grow, tedy scale 0.75 na 1 za 225 ms,
      a knihovna ho zná u štítku, odznaku, podobizny a hvězdy. Třídu
      nasazuje modul, takže si ji musí i sundat, jinak by výplň animace
      zůstala ležet a příště by se nespustila. Dvě stě šedesát je 225
      a k tomu rezerva na snímek, ve kterém se animace teprve rozjede. */
  function vyrost(x) {
    if (!x || P.bezPohybu()) return;
    x.classList.remove('prijel');
    void x.offsetWidth;   // bez přepočtu by se animace nespustila znovu
    x.classList.add('prijel');
    setTimeout(function () { x.classList.remove('prijel'); }, 260);
  }

  /** Odkrytí se pohybem. Součástka, která se objeví, musí přijet, ne
      skočit, a atribut hidden se animovat nedá: mezi none a blokem není
      nic mezi. Pohyb se proto nasadí až v tom kroku, kdy prvek opravdu
      přibyl, a je to tentýž .prirustek z pohyb.css, jaký dostane nový
      řádek v seznamu.

      Beze změny stavu se nespustí nic. Kresli běží při každé změně dat
      a tik každou vteřinu, takže by se jinak pruh nahrávání rozjížděl
      pořád dokola. */
  function objev(el, klic, stav) {
    var x = p(el, klic);
    if (!x || x.hidden === !stav) return x;
    x.hidden = !stav;
    if (stav) zasun(x);
    return x;
  }

  /** První písmeno jména do podobizny. Bere se z vypsaného jména, ne
      z klíče člověka: klíč je technický a nemusí začínat písmenem. */
  function iniciala(kdo) {
    var jm = (D.jmenoCloveka(kdo) || '').trim();
    return jm ? jm.charAt(0).toUpperCase() : '';
  }

  // Kolik řádků smí přibýt po jednom. Když se vymění celý seznam, není to
  // přírůstek, ale jiný obsah, a ten přijede jako deska, viz najezd().
  var PRIRUSTKU = 3;

  /** Seznam, který ví, co v něm přibylo. Skládá se jedním zápisem, protože
      přepisovat DOM po řádcích při každé změně dat by zahodilo stisk pod
      prstem, ale k zápisu si drží klíče řádků: nový zápis se pak do Inboxu
      zasune a zbytek stojí. */
  function seznam(host, radky, prazdneKod) {
    if (!host) return;
    var kod = radky.map(function (r) { return r.kod; }).join('') || prazdneKod || '';
    if (host.dataset.slozeno === kod) return;

    // Poprvé se nic nezasouvá. V ploše do té chvíle leží obsah z fragmentu,
    // tedy návrhová pravda, a ta se vyměňuje celá.
    var prvni = host.dataset.klice === undefined;
    var stare = host.dataset.klice ? host.dataset.klice.split('\n') : [];
    var nove = radky.map(function (r) { return r.klic; });

    host.innerHTML = kod;
    host.dataset.slozeno = kod;
    host.dataset.klice = nove.join('\n');
    if (prvni || P.bezPohybu()) return;

    var pribylo = [];
    var zustalo = 0;
    nove.forEach(function (klic, i) {
      if (stare.indexOf(klic) < 0) pribylo.push(i);
      else zustalo++;
    });
    if (!pribylo.length || pribylo.length > PRIRUSTKU) return;
    // Vyměnily se všechny řádky, tedy je to jiný obsah, ne přírůstek.
    if (!zustalo && stare.length) return;
    pribylo.forEach(function (i) { zasun(host.children[i]); });
  }

  /** Zápisy píše člověk a přepis diktuje mikrofon, takže se do značek
      nesmí dostat syrové. */
  var esc = window.Etalon.esc;

  function velke(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

  /** Prázdný stav se kresbou z písma. Značka modulu odešla s ASCII
      rodinou z etalonu (docs/23-vlna4-promakanost.md, rozhodnutí 3):
      jedna kresba pro celou rodinu zápisu, tuš 3, bez akcentu. Parametr
      kam ve voláních zůstává, protože říká, o kterou obrazovku jde,
      a volající ho pořád posílají. */
  var KRESBA_ZAPISU =
    ' ___\n' +
    '| o |\n' +
    '|_-_|\n' +
    ' /_/';

  function prazdno(nadpis, veta, kam, akce) {
    return '<div class="prazdno">' +
      '<pre class="ascii" aria-hidden="true">' + KRESBA_ZAPISU + '</pre>' +
      '<b>' + esc(nadpis) + '</b>' + esc(veta) + (akce || '') + '</div>';
  }

  /** Prázdný nález na Hledání, druhá vlna (Kokonut UI
      background-paths.tsx 1.0.0, kreslí kokonut.js do .q-prazdno-kresba).

      Ascii kresba zůstává všude jinde a je to schválně: je to značka
      Capture, tedy stav "nic tu není, ale je čím začít", a stojí u ní
      cesta. Prázdný VÝSLEDEK hledání je jiná věc: dotaz je napsaný,
      nic se nenašlo a začínat se nemá čím, tak tam stojí dvanáct
      sinusových cest v jednom tónu, tedy plocha bez obsahu. Rozměr je
      v bodech (240 na 96 z viewBoxu), takže se na telefonu a na stole
      nakreslí stejně velká.

      AKCE JE PARAMETR, JAKO U prazdno() VÝŠ. Prázdný stav, u kterého
      není co nabídnout, ji vynechá a brána prázdno má na čisté stavy
      výslovně zapsané; stav, který má kam jít, ji musí nést.

      ODKUD JE TA VĚTA. Apple, writing, /primaryContentSections/0/content/18:
      "Provide clear next steps on any blank screens." a tytéž
      /content/18/inlineContent/1/text: "An empty screen can be daunting if
      it isn't obvious what to do next, so guide people on actions they
      can take, and give them a button or link to do so if possible."
      Slovo "if possible" tu neplatí: co nabídnout tady existuje, drážka
      je plná neznámého slova. */
  function prazdnoKresba(nadpis, veta, akce) {
    return '<div class="prazdno">' +
      '<svg class="q-prazdno-kresba" aria-hidden="true" width="240" height="96" viewBox="-120 -48 240 96"></svg>' +
      '<b>' + esc(nadpis) + '</b>' + esc(veta) + (akce || '') + '</div>';
  }

  function zapisPodle(id) {
    return D.db.zapisy.filter(function (w) { return w.id === id; })[0] || null;
  }

  // Odkud zápis přišel. Klíč zůstává v datech český, protože ho zapisuje
  // data.js a leží ve všech uložených zápisech; překládá se až to, co jde
  // na displej. Dvě tabulky, protože ve větě stojí zdroj jinak než ve
  // štítku: "from voice, 2 h ago" proti holému "voice".
  var ZDROJE = {
    'hlas': 'from voice',
    'psaní': 'typed by hand',
    'sdílení': 'from a share',
    'hovor': 'from a call'
  };

  var DRUHY = {
    'hlas': 'voice',
    'psaní': 'typed',
    'sdílení': 'shared',
    'hovor': 'call'
  };

  function odkud(zdroj) { return ZDROJE[zdroj] || ('from ' + zdroj); }

  function druh(zdroj) { return DRUHY[zdroj] || zdroj; }

  /** Zakázka jedním řádkem, tak jak stojí v seznamu i ve výběru. Když
      klient chybí, nastoupí název: číslo a za ním prázdno vypadá jako
      chyba vykreslení. */
  function stitek(z) {
    return (z.cislo + ' ' + (D.jmenoKlienta(z.klient) || z.nazev)).trim();
  }

  /** Obrazovky, které v appce zatím nejsou. Search nachází i rozhodnutí
      a klienty, jejich moduly ale přijdou až v dalších etapách. Odkaz na
      chybějící obrazovku rám tiše odklidí na panel, což vypadá jako chyba
      appky, tak se takový nález radši rovnou označí. */
  var maObrazovku = (function () {
    var znam = {};
    return function (kam) {
      if (znam[kam] === undefined) {
        znam[kam] = !!document.querySelector('.view[data-view="' + kam + '"]');
      }
      return znam[kam];
    };
  })();

  // ============================================================
  // PŘEPIS HLASU
  //
  // 07-dodelani.md: bez přepisu nemá Zápis smysl. Ve webu to umí
  // webkitSpeechRecognition v Safari i v Chrome, jinde ne. Celá služba
  // je proto psaná jako věc, která smí kdykoliv selhat: když chybí,
  // odmítne se nebo se po cestě rozbije, nahrávka se uloží stejně,
  // jen s délkou místo věty.
  //
  // Nic odsud nesmí vyletět ven. Rozpoznávání se spouští uprostřed
  // gesta, kdy prst drží medailon, a výjimka by to gesto utrhla.
  // ============================================================

  // Kolikrát se smí rozpoznávání nasadit znovu, když skončí samo.
  // Delší ticho uprostřed diktátu je normální, nekonečná smyčka ne.
  var RESTARTY = 3;

  // Jak dlouho se čeká na doznění poslední věty po puštění medailonu.
  // Přístroj nesmí čekat na něco, co nemusí přijít.
  var DOZNENI = 1200;

  function jdePrepis() {
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  /** Ovladač jednoho přepisu. start() nasadí rozpoznávání, stop(hotovo)
      si vyžádá výsledek. Výsledek chodí zpětným voláním, protože poslední
      věta dojde až po puštění, a průběžná slova chodí do prubezne(),
      aby bylo vidět, že přístroj slyší.

      Druhý argument prubezne() říká, jestli se právě uzavřela věta. Je to
      rozdíl mezi domněnkou a hotovým slovem, a obrazovka na něm staví
      pohyb: rozepsaná slova se jen píšou, potvrzená dosednou. */
  function prepis(prubezne) {
    var Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    var rec = null;
    var text = '';
    var bezi = false;
    var skoncilo = false;
    var doruceno = false;
    var restartu = 0;
    var konec = null;
    var hlidac = null;

    function doruc() {
      if (doruceno || !konec) return;
      doruceno = true;
      clearTimeout(hlidac);
      var f = konec;
      konec = null;
      f(text.trim());
    }

    function zavri() {
      bezi = false;
      skoncilo = true;
      if (!rec) return;
      try { rec.abort(); } catch (e) {}
      rec = null;
    }

    function nastav() {
      rec.lang = 'cs-CZ';
      rec.continuous = true;       // zápis je věta i odstavec, ne jedno slovo
      rec.interimResults = true;   // slova mají být vidět, dokud mluvím
      rec.maxAlternatives = 1;

      rec.onresult = function (e) {
        var rozepsane = '';
        var dosedlo = false;
        for (var i = e.resultIndex; i < e.results.length; i++) {
          var r = e.results[i];
          if (r.isFinal) { text += r[0].transcript; dosedlo = true; }
          else rozepsane += r[0].transcript;
        }
        if (!prubezne) return;
        try { prubezne((text + ' ' + rozepsane).trim(), dosedlo); } catch (x) {}
      };

      // Chyba se nehlásí. Nahrávka je uložená tak jako tak a hláška
      // o mikrofonu uprostřed držení medailonu by k ničemu nebyla.
      rec.onerror = function () {};

      rec.onend = function () {
        // Rozpoznávání umí skončit samo po delším tichu. Dokud drží prst,
        // patří ticho pořád k téhle nahrávce, tak se nasadí znovu.
        if (bezi && restartu < RESTARTY) {
          restartu++;
          try { rec.start(); return; } catch (e) {}
        }
        bezi = false;
        skoncilo = true;
        doruc();
      };
    }

    return {
      /** Vrací, jestli se rozpoznávání opravdu rozjelo. Obrazovka podle
          toho píše nápovědu, aby neslibovala přepis, který nebude. */
      start: function () {
        if (!Rec || rec) return false;
        try {
          rec = new Rec();
          nastav();
          rec.start();
          bezi = true;
          return true;
        } catch (e) {
          rec = null;
          bezi = false;
          skoncilo = true;
          return false;
        }
      },

      stop: function (hotovo) {
        konec = typeof hotovo === 'function' ? hotovo : null;
        if (!rec || skoncilo) { doruc(); return; }
        bezi = false;
        hlidac = setTimeout(function () { zavri(); doruc(); }, DOZNENI);
        try { rec.stop(); } catch (e) { zavri(); doruc(); }
      }
    };
  }

  // ============================================================
  // OBRAZOVKA ZÁPIS
  //
  // Gesto obsluhuje rám: podržení medailonu spustí nahrávání, puštění
  // ho ukončí a zápis uloží. Tahle obrazovka jenom ukazuje stav, takže
  // se ptá jediné věci, totiž jestli medailon nahrává. Vlastní příznak
  // by se s rámem dřív nebo později rozešel.
  //
  // OBRAZOVKA, NA KTERÉ SE NĚCO DĚJE, TO MUSÍ BÝT VIDĚT. Od 20. srpna
  // nese stav trojice součástek z knihovny a všechny tři se hýbou:
  // štítek s tečkou (běží záznam), neurčitý pruh (délka se zatím neví)
  // a kostra místo slov (čeká se na první větu z přepisu). Kreslí je
  // kresliZapis() a kresliCekani() níž, obojí se pouští při každé změně
  // stavu i z tiku jako pojistka.
  //
  // Tlačítko zpátky je vidět jen v klidu, kdy se sem člověk dostal
  // odjinud než gestem a jinak by neměl kudy ven.
  // ============================================================

  var nahravka = null;

  function nahrava(el) {
    var med = el.querySelector('.medallion');
    return !!(med && med.classList.contains('nahrava'));
  }

  /** Slova, jak je přepis chytá. Rozepsaná věta se jen píše, protože
      přístroj zatím jen hádá, co slyší, a rozepsaná slova chodí několikrát
      za vteřinu: hýbat s nimi by bylo blikání, ne mechanika. Potvrzená věta
      dosedne shora, stejně jako číslice na vodoměru. Pohyb tak nese
      sdělení, že přístroj rozuměl, ne že se něco přepsalo. */
  /* MYSLÍCÍ TEXT A PSACÍ STROJ, druhá vlna.

     Kokonut UI ai-text-loading.tsx 1.0.0 (q-mysli) a type-writer.tsx
     1.0.0 (Etalon.kokonut.pise). Obojí za stráží: sestavení bez
     kokonut.js je legitimní a končí v témže stavu, jen okamžitě.

     SMYČKU ŘÍDÍ MODUL, NE ZNAČKA. Značka data-mysli ve fragmentu
     schválně není: kokonut.js by ji roztočil hned po sestavení a věta
     by se střídala i ve schovaném bloku, tedy mimo obraz (riziko 1
     plánu vlny, smyčky pod ohybem). Modul ji dopíše z data-vety
     v okamžiku, kdy přepis opravdu běží, a zvedne příznak k1mysli, aby
     ji navesit() z app.js nechytil podruhé. */
  var mysleni = null;

  function mysliZapni(el, zapnout) {
    var host = p(el, 'cekamText');
    var K = window.Etalon.kokonut;
    if (!host || !K || typeof K.mysli !== 'function') return;
    if (!zapnout) {
      if (mysleni) mysleni.stop();
      return;
    }
    if (!mysleni) {
      if (!host.getAttribute('data-mysli')) {
        host.setAttribute('data-mysli', host.getAttribute('data-vety') || '');
      }
      host.dataset.k1mysli = '1';
      mysleni = K.mysli(host);
      return;
    }
    mysleni.start();
  }

  function ukazSlova(el, slova, dosedlo) {
    var x = p(el, 'slova');
    var K = window.Etalon.kokonut;
    /* POTVRZENÁ VĚTA SE PÍŠE PO ZNACÍCH, rozepsaná ne. Rozepsaná slova
       chodí několikrát za vteřinu a psací stroj by je přepisoval sám
       přes sebe; potvrzená přijde jednou a je to příjezd dat, tedy smí
       trvat déle než strop 0,45 s (kokonut.css, oddíl PSACÍ STROJ):
       50 ms na znak, věta o třiceti znacích dojede za 1,5 s.
       Kurzor jsou 2 body akcentu a bliká jen dokud se píše. */
    if (x && dosedlo && slova && K && typeof K.pise === 'function') {
      x.classList.add('q-psaci-stroj');
      x.dataset.pise = '1';
      K.pise(x, String(slova), { naZnak: 50, rozptyl: 0.4 }).then(function () {
        delete x.dataset.pise;
      });
      kresliCekani(el);
      return;
    }
    if (x) {
      x.classList.remove('q-psaci-stroj');
      delete x.dataset.pise;
    }
    x = pis(el, 'slova', slova || '');
    if (x && dosedlo) P.tikni(x);
    kresliCekani(el);
  }

  /** Kostra místo slov, dokud přepis nevrátí první větu. Je to jediné
      místo v Capture, kde se opravdu čeká na data, a čeká se vteřiny:
      rozpoznávání se rozjíždí, když už mikrofon slyší.

      Kostra a slova se střídají, nestojí pod sebou. Oba bloky mají
      výšku dvou řádků T5, tedy 40 bodů, takže při prvním slově nic
      neposkočí. Když přepis neběží, tedy když je mikrofon vypnutý nebo
      ho prohlížeč neumí, kostra se nekreslí vůbec: čekat na něco, co
      nepřijde, by byla lež. Důvod v takovém případě řekne nápověda
      pod medailonem. */
  function kresliCekani(el) {
    var slova = p(el, 'slova');
    // Psací stroj začíná prázdným textem, takže by na prvních 50 ms
    // vypadal jako "ještě nic nepřišlo" a kostra by problikla; příznak
    // pise na prvku říká, že věta je na cestě.
    var ceka = !!(nahravka && nahravka.prepisuje) &&
      !(slova && (slova.textContent || slova.dataset.pise));
    if (slova) slova.hidden = ceka;
    objev(el, 'cekam', ceka);
    mysliZapni(el, ceka);
  }

  /* SLOUPKY HLASU, druhá vlna (Kokonut UI ai-voice.tsx 1.0.0,
     Etalon.kokonut.hlas). Rám volá P.vlna dál (app.js:1754) a zapisuje
     sloupkům inline scaleY; při nahrávání ho přebije klíčová animace
     q-hlas-puls z kokonut.css, protože animace má přednost před
     obyčejným stylem. Bez kokonut.js žádná animace není a zapsaný
     scaleY se projeví, tedy vlna se hýbe jako dřív.
     Řízení se drží v proměnné, protože start a stop chodí z různých
     míst (pozorovatel medailonu a konec přepisu). */
  var hlasovani = null;

  function hlasZapni(el, zapnout) {
    var host = p(el, 'vlna');
    var K = window.Etalon.kokonut;
    if (!host || !K || typeof K.hlas !== 'function') return;
    if (!hlasovani) hlasovani = K.hlas(host);
    if (zapnout) hlasovani.start();
    else hlasovani.stop();
  }

  function zacniPrepis(el) {
    nahravka = { prepisuje: false, sluzba: null };
    hlasZapni(el, true);
    // Přepis jde přes mikrofon, a ten se zapíná v nastavení. Nechtěné
    // povolení mikrofonu je přesně ta věc, kterou si osobní nástroj
    // nesmí vzít sám.
    if (D.db.nastaveni.mikrofon !== true) return;
    var sluzba = prepis(function (slova, dosedlo) { ukazSlova(el, slova, dosedlo); });
    nahravka.sluzba = sluzba;
    nahravka.prepisuje = sluzba.start();
  }

  function skonciPrepis(el) {
    var n = nahravka;
    nahravka = null;
    hlasZapni(el, false);
    mysliZapni(el, false);
    ukazSlova(el, '');
    if (n && n.sluzba) n.sluzba.stop(ulozPrepis);
  }

  // Náhradní text, který za nahrávku zapíše rám, dokud není co přepsat.
  // Anglicky od vlny 2 (app.js píše 'Recording N s'); český tvar zůstal
  // kvůli nahrávkám uloženým před překladem, jinak by přepis nenašel
  // svůj zápis a zůstal by ležet náhradní text.
  var NAHRAVKA = /^(Nahrávka|Recording) \d+ s$/;

  /** Zápis, do kterého přepis patří. Hledá se podle náhradního textu,
      ne podle pořadí: mezi puštěním medailonu a doznění poslední věty
      můžu stihnout napsat jiný zápis rukou. */
  function cerstvaNahravka() {
    var nej = null;
    D.db.zapisy.forEach(function (w) {
      if (w.zarazeno || w.zdroj !== 'hlas' || !NAHRAVKA.test(w.text)) return;
      if (Date.now() - w.cas > 120000) return;
      if (!nej || w.cas > nej.cas) nej = w;
    });
    return nej;
  }

  /** Přepis dopadne do zápisu, který rám uložil hned po puštění.
      Zakládá se znovu a náhradní se zahodí, protože kam zápis patří,
      hádá data.js podle jména klienta v textu, a to jméno přináší
      teprve přepis. Hádání zůstane na jednom místě. */
  function ulozPrepis(text) {
    var t = String(text || '').trim();
    if (!t) return;
    var stary = cerstvaNahravka();
    if (!stary) return;
    var novy = D.novyZapis(velke(t), 'hlas');
    D.zmen(function (d) {
      d.zapisy.forEach(function (w) {
        // Čas nahrávky, ne čas přepisu. V Inboxu se řadí podle toho,
        // kdy jsem mluvil.
        if (w.id === novy) w.cas = stary.cas;
      });
      d.zapisy = d.zapisy.filter(function (w) { return w.id !== stary.id; });
    });
  }

  function napovedaZapisu() {
    if (!nahravka) return 'Tap the voice control to start. Tap it again to save the note in Inbox.';
    if (nahravka.prepisuje) return 'Tap again and it saves';
    if (D.db.nastaveni.mikrofon !== true) return 'Tap again and it saves. Transcript is off in Settings.';
    if (!jdePrepis()) return 'Tap again and it saves. This browser cannot transcribe.';
    return 'Tap again and it saves. Transcript did not start, the length stays.';
  }

  function kresliZapis(el) {
    var bezi = !!nahravka;
    pis(el, 'stav', bezi ? 'Recording' : 'Capture');
    // Štítek stavu. Barva a tečka patří běžícímu záznamu, tedy stavu,
    // který něco znamená; v klidu je štítek neutrální a tečka se
    // nekreslí vůbec. Text se píše do vnitřního span, ne do štítku,
    // jinak by se s ním přepsala i tečka.
    // Když se stav přehodí, štítek vyroste: je to jiná součástka na
    // témž místě, ne přepsané slovo, a přepsané slovo se nedá poznat
    // koutkem oka. Roste jenom při změně, ne při každém překreslení.
    var chip = p(el, 'stavChip');
    if (chip && chip.classList.contains('pozor') !== bezi) {
      chip.classList.toggle('pozor', bezi);
      vyrost(chip);
    }
    ukaz(el, 'tecka', bezi);
    // Neurčitý pruh běží jen při nahrávání. Délka nahrávky je známá až
    // v okamžiku, kdy se pustí medailon, takže určitý pruh by musel
    // lhát o procentech.
    objev(el, 'pruh', bezi);
    // Čas při nahrávání píše rám, tady se jen sráží zpátky na nulu,
    // aby na obrazovce nezůstala viset délka minulé nahrávky.
    // Se slovy je to stejné, a navíc: ve fragmentu je pod vlnou ukázková
    // věta, protože galerie má obrazovku ukázat při práci. V klidu se
    // nemluví, takže se návrhová pravda sundá, jinak by přístroj tvrdil,
    // že rozumí něčemu, co nikdo neřekl.
    if (!bezi) {
      pis(el, 'cas', '00:00');
      ukazSlova(el, '');
    }
    // Při nahrávání se o kostru stará ukazSlova(), ale první snímek
    // přijde dřív než první slovo: bez tohohle řádku by kostra naskočila
    // až s prvním výsledkem přepisu, tedy přesně v tu chvíli, kdy už
    // není na co čekat.
    kresliCekani(el);
    pis(el, 'napoveda', napovedaZapisu());
    objev(el, 'zpatky', !bezi);
    // Ruční doplnění je vidět jen v klidu: při nahrávání nad ním běží
    // vlna a psát jednou rukou, která drží medailon, stejně nejde.
    // Důvod, proč pole na Capture vůbec je, stojí u značky
    // v 10-zapis.html (vypnutý mikrofon je dnes slepá ulička).
    objev(el, 'psaniRukou', !bezi);

    // BOKY. Tři sloupce vedle čela na 1920 (docs/23-vlna4-promakanost.md,
    // rozhodnutí 5): dnešní součet, poslední zápisy a nápověda syntaxe.
    // Počítají se při každém kreslení, protože kresli běží i za tikem rámu
    // a zápis může přibýt kdykoli; složení si drží minulý kód, takže se
    // značky nepřepisují naslepo.
    slozeni(p(el, 'zapisDnes'), kodZapisuDnes());
    slozeni(p(el, 'zapisPosledni'), kodPoslednich());
    slozeni(p(el, 'zapisSyntax'), kodSyntaxe());
    slozeni(p(el, 'zapisMost'), kodMostu(D.nezarazene()));
  }

  // ============================================================
  // BOKY CAPTURE
  //
  // Dnešní součet, poslední zápisy a nápověda syntaxe rychlého zápisu.
  // Nápověda neopisuje hádání z novyZapis() v data.js slovo od slova,
  // ale říká totéž jinak: jméno klienta nebo zakázky v textu znamená
  // zápis zařazený, cokoli jiného zůstává v Inboxu. Kdyby se hádání
  // změnilo, změní se tahle věta s ním.
  // ============================================================

  /** Dnešní zápisy. Den se počítá od půlnoci přes D.dnes(), tedy stejně
      jako všude jinde v appce; zápisů starších se seznam nedotýká. */
  function kodZapisuDnes() {
    var zacatek = D.dnes().getTime();
    var dnesni = D.db.zapisy.filter(function (w) { return w.cas >= zacatek; });
    var ceka = dnesni.filter(function (w) { return !w.zarazeno; }).length;
    return '<span class="lbl">TODAY · CAPTURED</span>' +
      '<div class="list tight mt1">' +
      radekBoku('Captured', String(dnesni.length)) +
      radekBoku('Waiting in Inbox', String(ceka)) +
      radekBoku('Filed', String(dnesni.length - ceka)) +
      '</div>';
  }

  /** Poslední zápisy napříč dny. Text bere z w.text, který už data.js
      srazila na první řádek a 46 znaků; delší řádek by v dráze o 270
      bodech nesl čas mimo hranu boku. */
  function kodPoslednich() {
    var posledni = D.db.zapisy.slice().sort(function (a, b) {
      return b.cas - a.cas;
    }).slice(0, 4);
    if (!posledni.length) {
      return '<span class="lbl">LAST · NOTES</span>' +
        '<div class="neu-card-well mt1">Nothing captured yet.</div>';
    }
    return '<span class="lbl">LAST · NOTES</span>' +
      '<div class="list tight mt1">' + posledni.map(function (w) {
        return radekBoku(w.text, D.pred(w.cas));
      }).join('') + '</div>';
  }

  /** Nápověda syntaxe. Nezávisí na datech, tak stojí v jedné konstantě
      a složení ji zapíše jednou; příklady ukazují obě větve hádání,
      tu zařazenou i tu, která v Inboxu čeká. */
  function kodSyntaxe() {
    return '<span class="lbl">SYNTAX · QUICK NOTE</span>' +
      '<div class="pod mt1">Name a client or a job in the text and the note ' +
      'files itself. Anything else waits in Inbox.</div>' +
      '<div class="list tight mt1">' +
      radekBoku('Draft for client name', 'files itself') +
      radekBoku('Buy a new SSD', 'waits in Inbox') +
      '</div>';
  }

  /** Srovnání s rámem. Volá se z pozorovatele hned, jak se medailon
      přepne, a ještě jednou za vteřinu z tiku jako pojistka. */
  function srovnej(el) {
    var bezi = nahrava(el);
    if (bezi === !!nahravka) return;
    if (bezi) zacniPrepis(el);
    else skonciPrepis(el);
    kresliZapis(el);
  }

  O.zapis = {
    sestav: function (el) {
      // Psací pole si odeslání obsluhuje samo a jen vystřelí událost
      // (kokonut.js, q-psaci-pole). Zdroj je psaní, tedy tentýž jako
      // u Write by hand v Inboxu: jedno hádání cíle na jednom místě
      // (data.js, novyZapis).
      el.addEventListener('q-odeslano', function (e) {
        var text = String((e.detail && e.detail.text) || '').trim();
        if (!text) return;
        D.novyZapis(velke(text), 'psaní');
        Z.cvak('cedule');
        rekni('In Inbox');
        projev();
      });

      var med = el.querySelector('.medallion');
      // Ve fragmentu medailon nahrává, protože galerii má obrazovka
      // ukázat při práci. V appce stav nasazuje rám, tak se návrhová
      // pravda jednou sundá.
      if (med) med.classList.remove('nahrava');

      // Rám neoznamuje začátek nahrávání, jen přehodí třídu na medailonu.
      // Pozorovatel je tak jediný způsob, jak přepis začít od prvního
      // slova. Bez MutationObserver se přepis přeskočí, appka běží dál.
      if (med && window.MutationObserver) {
        new MutationObserver(function () {
          try { srovnej(el); } catch (e) {}
        }).observe(med, { attributes: true, attributeFilter: ['class'] });
      }
    },

    kresli: function (el) {
      try { srovnej(el); } catch (e) {}
      kresliZapis(el);
    },

    tik: function (el) {
      try { srovnej(el); } catch (e) {}
    }
  };

  // ============================================================
  // HROMÁDKA
  //
  // Nezařazené zápisy. U každého návrh, kam patří, ale zařadí se až
  // ťuknutím, protože 07-dodelani.md říká, že jádro Inboxu je
  // potvrzení zařazení. Zařadit poslepu umí jediné tlačítko dole
  // a to o sobě řekne, co udělalo.
  //
  // Prázdný Inbox je stav, ne chyba. Je uklizeno a nic víc.
  // ============================================================

  function popisNavrhu(w) {
    var z = w.navrh ? D.zakazka(w.navrh) : null;
    if (z) return 'looks like ' + stitek(z);
    return 'no guess yet';
  }

  /** Řádek Inboxu, tedy .q-polozka o dvou řádcích s akcí vpravo.

      VLEVO PODOBIZNA, kdo zápis pořídil, ale jen když se kreslí celému
      seznamu: podmínka je táž jako u přepínače Já a Všichni, tedy že
      v hromádce leží zápisy víc lidí. Seznam se dvěma různými začátky
      řádku se nedá přejet okem a jedno písmeno u každého řádku pod
      filtrem Já nenese žádnou informaci. Iniciála je pro oči, ne pro
      odečítač: písmeno D se nahlas přečíst nedá, tak je podobizna
      aria-hidden a jméno stojí celé v titulku a v otevřeném zápisu,
      tedy tam, kde se dá i přepsat.

      VPRAVO ŠTÍTEK S DRUHEM, tedy odkud zápis přišel. Doktrína nahrazuje
      doutnavku právě tímhle tvarem (03-design.md, Co se stalo se starými
      předměty): tečka 8 bodů a slovo. Barvu nemá, druh záznamu je
      kategorie, ne stav, a barva se v appce objeví jen tam, kde něco
      znamená.

      Čas se přestěhoval do podřádku k návrhu. Vpravo je místo pro jednu
      věc a druh záznamu je ta, podle které se pozná, co s řádkem bude:
      hlas se přečte, fotka se zařadí. */
  function polozkaZapisu(w, sPodobiznou) {
    var kdo = sPodobiznou && iniciala(w.kdo);
    // data-popis-prava kreslí vrstvu pod řádkem při přejezdu prstem
    // (pohyb.css, .prejizdi::after). Doleva už se od vlny 16 přejíždí
    // taky, ale jinak: odkrývají se akce, viz obal q-svih níž.
    var radek = '<button class="q-polozka klik q-svih-obsah" type="button"' +
      ' data-akce="zarad" data-id="' + esc(w.id) + '" data-popis-prava="File">' +
      (kdo ? '<span class="q-avatar mala" aria-hidden="true" title="' +
        esc(D.jmenoCloveka(w.kdo)) + '">' + esc(kdo) + '</span>' : '') +
      '<span class="telo"><span>' + esc(w.text) + '</span>' +
      '<span class="druhy">' + esc(popisNavrhu(w) + ', ' + D.pred(w.cas)) +
      '</span></span>' +
      '<span class="akce"><span class="q-chip mala"><i class="tecka"></i>' +
      esc(druh(w.zdroj)) + '</span></span>' +
      '</button>';

    /* PŘEJEZD DOLEVA ODKRYJE DVA ÚKONY (q-svih, knihovna.css:4326,
       vzorník 101, značka data-svih obsluhovaná v soucastky.js).

       PROČ VEDLE PŘEJEZDU DOPRAVA, KTERÝ TU UŽ JE. Doprava se zápis
       ZAŘADÍ podle návrhu, tedy potvrdí se odhad; je to zkratka, která
       nemá co ukázat, protože se hned provede. Doleva se naopak nic
       nestane, jen se ukáže, co se stát může, a je to jediná cesta ke
       druhému úkonu (uklidit zápis z Inboxu bez zakázky), který se do
       téhle vlny dal udělat jedině přes Confirm all, tedy nad celou
       hromádkou naráz.

       KAŽDÝ ÚKON JE I TLAČÍTKO, takže klávesnice gesto nepotřebuje:
       šipka vlevo řádek otevře, vpravo zavře (soucastky.js). Na stole
       je to jediná cesta k oběma úkonům, protože tam prst není.

       File JE ZAKÁZANÝ BEZ NÁVRHU. Bez odhadu není co potvrdit
       a tlačítko, které nic neudělá, je horší než tlačítko, které tam
       není; aria-disabled řekne odečítači totéž, co barva očím.

       Clear NENÍ MAZÁNÍ. Zápis se označí za vyřízený a nikam se
       neváže, tedy přesně do toho stavu, do kterého ho dnes dá
       Confirm all u zápisu bez návrhu (D.zaradVse, hlavička 30-zapis
       .js). Text ani nic jiného se neztrácí a Undo v oznámení ho vrátí
       přesně tam, kde byl. */
    return '<div class="q-svih" data-svih>' +
      '<span class="q-svih-akce">' +
      '<button class="uspech" type="button" data-akce="svihZarad" data-id="' + esc(w.id) + '"' +
      (w.navrh ? '' : ' aria-disabled="true"') + '>File</button>' +
      '<button class="pozor" type="button" data-akce="svihUklid" data-id="' + esc(w.id) + '">Clear</button>' +
      '</span>' + radek + '</div>';
  }

  // Filtr Já a Všichni. Od 20. srpna jsou to záložky z knihovny
  // (.q-tabs podtrzene), ne dvě slova vedle sebe: stav nesl do té chvíle
  // jedině kontrast tuše, tedy rozdíl, který se dá přehlédnout. Kreslí
  // se jen tehdy, když je v Inboxu víc lidí než jeden. Nad prázdnou
  // appkou se proto nekreslí vůbec: přepínač nad nulou řádků je šum.
  // Slot zůstane prázdný a .filtr:empty ve fragmentu ho složí na nulu,
  // takže hlavička drží stejnou výšku jako bez lidí.
  //
  // Poloha se do značek nepíše, přehazuje se až atributem. Kdyby ji nesl
  // zápis, přepnutí by slova přepsalo a zaostření by spadlo z tlačítka,
  // které se právě stisklo. Atribut je aria-selected, protože na něm
  // stojí i kresba vybrané záložky (.q-tab[aria-selected] v knihovně).
  var KOD_FILTRU =
    '<i class="q-tabs-ukazatel"></i>' +
    '<button class="q-tab" type="button" data-akce="kdo" data-kdo="ja">Me</button>' +
    '<button class="q-tab" type="button" data-akce="kdo" data-kdo="vsichni">Everyone</button>';

  // Poloha jezdce. Dvě záložky, tedy každá přesně půlka pásu, a jezdec
  // je 80 procent své záložky, tedy 40 procent pásu; zbylých 20 se dělí
  // na obě strany, proto 5 a 55. Počítá se v procentech pásu, ne
  // z naměřené šířky prvku: obrazovka, která zrovna není vidět, měří
  // nula bodů a měřený jezdec by se posadil na nulu a zůstal tam.
  var JEZDEC = { ja: '5%', vsichni: '55%' };

  // Poslední poloha filtru, kvůli směru, ze kterého seznam přijede.
  // Null znamená, že se ještě nepřepínalo, a pak seznam nepřijíždí
  // odnikud: příchod obrazovky si drží plocha sama.
  var minulyFiltr = null;

  function kresliFiltr(el, kresli) {
    var host = slozeni(p(el, 'filtr'), kresli ? KOD_FILTRU : '');
    if (!host) return;
    var ted = D.filtr('hromadka');

    /* SMĚROVÝ PŘÍCHOD SEZNAMU, druhá vlna (Kokonut UI smooth-tab.tsx
       1.0.0; třídy .prijel-zprava a .prijel-zleva drží knihovna.css).
       Přepnutí na Everyone jde doprava, tak seznam přijede zprava;
       zpátky na Me zleva. Posun 24 bodů a 375 ms, jen transform
       a opacity. Obsluha data-panel ze soucastky.js se nepoužije,
       protože ta schovává panely mimo vybraný a tady je seznam
       JEDEN, ne dva; důvod stojí i u značky v 11-hromadka.html. */
    var seznam = p(el, 'seznam');
    if (seznam && minulyFiltr && minulyFiltr !== ted) {
      var doprava = minulyFiltr === 'ja';
      seznam.classList.remove('prijel-zprava', 'prijel-zleva');
      void seznam.offsetWidth;
      seznam.classList.add(doprava ? 'prijel-zprava' : 'prijel-zleva');
    }
    minulyFiltr = ted;
    host.querySelectorAll('[data-kdo]').forEach(function (b) {
      b.setAttribute('aria-selected', b.dataset.kdo === ted ? 'true' : 'false');
    });
    var jezdec = host.querySelector('.q-tabs-ukazatel');
    if (!jezdec) return;
    jezdec.style.setProperty('--tab-x', JEZDEC[ted] || JEZDEC.ja);
    jezdec.style.setProperty('--tab-w', '40%');
  }

  /** Kdo zápis pořídil. Výběr z lidí, ne formulář: je to stejné gesto
      jako změna cíle zápisu na Panelu, tedy ťuknutí na popisek. Nikomu
      je poctivá volba, protože zápis z Inboxu majitele mít nemusí. */
  function zeptejSeNaMajitele(id) {
    var a = A();
    var w = zapisPodle(id);
    if (!a || !w) return;
    var volby = D.lide().map(function (c) {
      return {
        nadpis: c.jm,
        pod: c.id === w.kdo ? 'captured it' : (c.id === D.ja() ? 'that is me' : ''),
        kdo: c.id
      };
    });
    volby.push({ nadpis: 'Nobody', pod: 'the note stays unassigned', kdo: '' });
    a.vyber('Who captured the note', volby, function (v) {
      D.prirad('zapisy', id, v.kdo);
      Z.cvak('kov');
      rekni(v.kdo ? 'Note belongs to ' + D.jmenoCloveka(v.kdo) : 'Note has no owner');
    });
  }

  /** Nabídka pro zařazení. Návrh stojí první a je označený jako návrh:
      potvrzení má být jedno ťuknutí, ale musí být vidět, že se potvrzuje
      odhad, ne fakt. Poslední volba nechává zápis ležet, protože
      nerozhodnout se je taky odpověď. */
  function kamPatri(w) {
    var out = [];
    var navrh = w.navrh ? D.zakazka(w.navrh) : null;
    if (navrh) {
      out.push({ nadpis: stitek(navrh), pod: 'the app guesses', zakazka: navrh.id,
                 popis: stitek(navrh) });
    }
    D.zive().concat(D.vPeci()).forEach(function (z) {
      if (navrh && z.id === navrh.id) return;
      out.push({ nadpis: stitek(z), pod: D.FAZE[z.faze], zakazka: z.id,
                 popis: stitek(z) });
    });
    out.push({ nadpis: 'Leave it', pod: 'stays in Inbox', lezet: true });
    return out;
  }

  function zarad(radek) {
    var w = zapisPodle(radek.dataset.id);
    if (!w) return;
    var a = A();
    if (!a) return;
    // Výběr z jediné možnosti není výběr. Když ještě není kam zařazovat,
    // řekne se to rovnou a zápis zůstane ležet.
    if (!D.db.zakazky.length) {
      rekni('Nowhere to file it yet, add a job');
      return;
    }
    // Plocha přejede celou obrazovku, takže si musí nést i to, co se
    // právě zařazuje. Popiskem výběru je proto text zápisu.
    a.vyber(w.text, kamPatri(w), function (v) {
      if (v.lezet) { rekni('Stays in Inbox'); return; }
      Z.cvak('cedule');
      // Zařazená položka odjede stranou a teprve pak se zapíše. Kdyby se
      // zapsala dřív, překreslení by řádek zahodilo dřív, než by se hnul.
      P.odeber(radek, function () {
        D.zarad(w.id, v.zakazka);
        rekni('Filed to ' + v.popis);
      });
    });
  }

  // Rozestup, se kterým odcházejí řádky při hromadném zařazení, a strop
  // na počet kroků. Čtyři kroky po 32 ms a k tomu 0.3 s odchodu je 0.43 s,
  // tedy pod stropem doktríny i pro plný Inbox. Bez stropu by dvacátý
  // řádek odjížděl ještě za vteřinu.
  var SMET_KROK = 32;
  var SMET_STROP = 4;

  /** Smete seznam ze stolu. Řádky odcházejí po sobě, ne naráz, jako když
      ruka srovná štos a odsune ho stranou. Data se zapíšou až potom:
      kdyby se zapsala dřív, překreslení by řádky zahodilo dřív, než by se
      stačily hnout. */
  function smet(el, hotovo) {
    var host = p(el, 'seznam');
    var radky = host ? [].slice.call(host.children) : [];
    if (!radky.length || P.bezPohybu()) { hotovo(); return; }

    /* JEDEN SLED MÍSTO ŘADY ČASOVAČŮ, druhá vlna (motion.dev/docs/animate,
       Motion 12.23: sekvence s "at", a stagger nad ní).

       Do téhle vlny měl každý řádek vlastní setTimeout a v něm vlastní
       P.odeber, tedy tolik nezávislých animací, kolik je řádků; když se
       obrazovka mezitím překreslila, dojely některé z nich do prázdna.
       P.sled je jedna sekvence se společným stropem: ořezává zpoždění,
       ne dobu kroku, takže i plný Inbox skončí do 420 ms. Naměřeno:
       čtyři kroky po 32 ms a 280 ms poslední animace je 408 ms.

       Řádek se nejdřív ZAMÁČKNE (scale 0,96 v 35 procentech dráhy)
       a teprve pak odjede nahoru: je vidět, že se potvrdil, ne že
       zmizel. Odebrání z DOM je až po dojezdu, jinak by překreslení
       zahodilo řádek dřív, než by se hnul. */
    if (typeof P.sled === 'function') {
      P.sled(radky.map(function (r, i) {
        return [r,
          [{ transform: 'none', opacity: 1 },
           { transform: 'scale(0.96)', opacity: 1, offset: 0.35 },
           { transform: 'translate3d(0, -8px, 0) scale(0.96)', opacity: 0 }],
          { at: Math.min(i, SMET_STROP) * SMET_KROK, doba: 280, fill: 'forwards' }];
      })).then(function () {
        radky.forEach(function (r) { if (r.parentNode) r.parentNode.removeChild(r); });
        hotovo();
      });
      return;
    }

    var zbyva = radky.length;
    radky.forEach(function (r, i) {
      setTimeout(function () {
        P.odeber(r, function () {
          zbyva--;
          if (!zbyva) hotovo();
        });
      }, Math.min(i, SMET_STROP) * SMET_KROK);
    });
  }

  // ============================================================
  // OZNÁMENÍ O HROMADNÉM ZAŘAZENÍ
  //
  // q-toast pod seznamem, s možností Zpět. Zařazení naslepo je jediný
  // úkon v Inboxu, po kterém se na obrazovce zůstává a zmizí z ní celý
  // obsah, takže je zároveň jediný, u kterého se nedá poznat, co se
  // vlastně stalo. Hláška rámu to říkala jednou větou a zmizela; tady
  // je věta i cesta zpátky.
  //
  // ZPĚT VRACÍ DATA, ne jen oznámení. Ukládá se stav před zařazením,
  // tedy vazba a příznak u každého dotčeného zápisu, protože zápis
  // mohl mít vazbu z dřívějška a zaradVse() ji přepíše návrhem.
  //
  // VYSLEDEK UNDO SE JMENUJE (Apple, undo-and-redo,
  // /primaryContentSections/0/content/4): "Sometimes, the most recent
  // action that people want to undo affects content or an area that's
  // no longer visible. In cases like this, it's crucial to highlight
  // the result of each undo and redo to keep people from thinking
  // that the action had no effect". Oznaceni Undo, ktere je v
  // q-toast, tuhle vetu neprevezme, takze po vraceni jmenuje zapis
  // primo rekni(). Za jeden zapis se jmenuje, protoze jeden zapis je
  // jediny, koho se veta tyka; za hromadne Confirm all zustava
  // veta o miste, kam se veci vratily, protoze jednoho jmena tam
  // neni a vymyslet si ho by byla hodnota, kterou v zaznamu neni.
  // Prazdny text se nikdy nevypisuje: zapis bez textu vraci vetu
  // beze jmena, ne prazdnou mezeru.
  //
  // Doba je MUI Snackbar autoHideDuration: 6000 ms u zprávy s akcí,
  // tedy dvojnásobek proti krátkému sdělení. Za šest vteřin se dá
  // přečíst, kolik se toho zařadilo, a rozmyslet si to; delší oznámení
  // by přežilo odchod z obrazovky.
  //
  // OZNÁMENÍ NAHRADILO HLÁŠKU RÁMU, nepřibylo k ní. Obojí je živá
  // oblast a obojí leží u dolní hrany, takže by táž věta stála na
  // obrazovce dvakrát a odečítač by ji dvakrát přečetl. Role status
  // je proto na oznámení ve fragmentu.
  // ============================================================

  var OZNAM_VIDET = 6000;
  var OZNAM_ODCHOD = 195;
  var casovacOznamu = null;
  var casovacUklidu = null;
  // Stav před posledním hromadným zařazením. Prázdno znamená, že není
  // co vracet.
  var vratit = null;

  /** Za jeden zapis jeho vlastni text, jinak veta o miste. Text se
      bere z realneho zaznamu (w.text), ne sklada z id: id by
      odecitac precetl jako cislo a nikdo by se pod nim nic nedoznal.
      Nazev jde do hlasky cely, stejne jako v radku hromadky
      (polozkaZapisu, esc(w.text)); nezkracuje se. */
  function vetaVratit(byly) {
    if (byly.length !== 1) return 'Back in Inbox';
    var nazev = String(byly[0].nazev || '').trim();
    if (!nazev) return 'Back in Inbox';
    return 'Note ' + nazev + ' back in Inbox';
  }

  function schovejOznam(el) {
    var x = p(el, 'toast');
    clearTimeout(casovacOznamu);
    clearTimeout(casovacUklidu);
    vratit = null;
    if (!x) return;
    x.hidden = true;
    x.classList.remove('odchazi');
  }

  function oznam(el, veta) {
    var x = p(el, 'toast');
    if (!x) return;
    clearTimeout(casovacOznamu);
    clearTimeout(casovacUklidu);
    x.classList.remove('odchazi');
    pis(el, 'toastText', veta);
    // Skrytí a odkrytí spustí příchod znovu, protože se mění display.
    // Druhé oznámení tak přijede, nepřepíše se pod rukou.
    x.hidden = true;
    void x.offsetWidth;
    x.hidden = false;
    casovacOznamu = setTimeout(function () {
      x.classList.add('odchazi');
      casovacUklidu = setTimeout(function () { schovejOznam(el); }, OZNAM_ODCHOD);
    }, OZNAM_VIDET);
  }

  /** Zpět. Vrátí zápisy do hromádky přesně do stavu, ve kterém byly,
      a řekne to i nahlas: oznámení je pro oči, rekni() pro odečítač.
      Veti je pojmenovany vysledek, ne jen misto, kam se veci vratily,
      viz vetaVratit vyse a Apple undo-and-redo
      /primaryContentSections/0/content/4. */
  function vratHromadne(el) {
    var byly = vratit;
    schovejOznam(el);
    if (!byly || !byly.length) return;
    D.zmen(function (d) {
      d.zapisy.forEach(function (w) {
        for (var i = 0; i < byly.length; i++) {
          if (byly[i].id !== w.id) continue;
          w.zarazeno = byly[i].zarazeno;
          w.vazba = byly[i].vazba;
          return;
        }
      });
    });
    Z.cvak('kov');
    rekni(vetaVratit(byly));
  }

  /** Úkony odkryté přejezdem doleva (q-svih).

      File potvrdí odhad, tedy dělá přesně to, co přejezd doprava a co
      první volba v nabídce po ťuknutí. Bez odhadu není co potvrdit
      a tlačítko je zakázané, tak se sem ani nedostane; kdyby přece,
      řekne to větou a zápis zůstane ležet.

      Clear vezme zápis z Inboxu a nikam ho neváže. NENÍ TO MAZÁNÍ:
      text zůstává v datech celý a je to tentýž stav, do kterého zápis
      bez odhadu dá Confirm all (D.zaradVse, "zařadí se bez zakázky").
      Vrací ho Undo v oznámení, které se tím odkryje, takže se za gesto
      neschovává nic nevratného. */
  function svihZarad(id) {
    var w = zapisPodle(id);
    if (!w) return;
    if (!w.navrh) { rekni('No guess to confirm, tap to pick'); return; }
    var z = D.zakazka(w.navrh);
    Z.cvak('cedule');
    D.zarad(w.id, w.navrh);
    rekni('Filed to ' + (z ? stitek(z) : 'the guess'));
  }

  function svihUklid(el, id) {
    var w = zapisPodle(id);
    if (!w) return;
    // Stav před úkonem se schová dřív, než se zapíše: Undo vrací
    // přesně to, co bylo, ne to, co si modul pamatuje ze zobrazení.
    // Nazev nejde do zapisu zpetky, ale jde do hlasky po Undu, aby
    // veta rekla, KTERY zapis se vratil, viz vetaVratit.
    var stav = [{ id: w.id, vazba: w.vazba, zarazeno: !!w.zarazeno, nazev: w.text }];
    var a = A();
    function proved() {
      Z.cvak('kov');
      D.zmen(function (d) {
        d.zapisy.forEach(function (x) {
          if (x.id !== w.id) return;
          x.zarazeno = true;
          x.vazba = null;
        });
      });
      vratit = stav;
      // Oznámení mluví za sebe, hláška rámu (rekni) se nevolá: obojí je
      // živá oblast a odečítač by tutéž větu přečetl dvakrát. Týž důvod
      // jako u Confirm all níž.
      oznam(el, 'Cleared from Inbox, no job');
    }
    // Uklid je destruktivni: zapis zmizi z hromadky. Proto se predem
    // potvrzuje vyberem, Undo v oznameni zustava jako druha zachrana.
    if (!a || typeof a.vyber !== 'function') { proved(); return; }
    a.vyber('Clear this note?', [
      { nadpis: 'Clear', pod: 'leaves the pile without a job', clear: true },
      { nadpis: 'Keep', pod: 'stays in Inbox' }
    ], function (v) {
      if (v && v.clear) proved();
      else rekni('Stays in Inbox');
    });
  }

  function potvrdVse(el) {
    // Jen to, co je pod filtrem vidět. Zařadit jedním ťuknutím i cizí
    // zápisy, které nejsou na obrazovce, by znamenalo rozhodnout za
    // někoho jiného o něčem, co nevidím.
    var ceka = D.podleFiltru('hromadka', D.nezarazene());
    if (!ceka.length) { rekni('Inbox is empty'); return; }
    var slepych = ceka.filter(function (w) { return !w.navrh; }).length;
    var ids = ceka.map(function (w) { return w.id; });
    var stav = ceka.map(function (w) {
      return { id: w.id, vazba: w.vazba, zarazeno: !!w.zarazeno, nazev: w.text };
    });
    function proved() {
      Z.cvak('cedule');
      smet(el, function () {
        var n = D.zaradVse(ids);
        vratit = stav;
        // Zápis bez návrhu se zařadí bez zakázky. Není to chyba, ale appka
        // to musí říct, jinak by tvrdila, že roztřídila i to, co netušila.
        var veta = slepych
          ? 'Filed ' + n + ', ' + slepych + ' of them without a job'
          : 'Filed ' + D.kusy(n, 'note');
        // Oznámení mluví za sebe. Hláška rámu (rekni) se tu nevolá
        // schválně: obojí je živá oblast, takže by odečítač přečetl tutéž
        // větu dvakrát, a hláška rámu leží nad lištou, takže by se táž
        // věta i dvakrát vykreslila. Naměřeno na 402 na 874: dvě stejné
        // cedule pod sebou, jedna s tlačítkem Zpět a jedna bez něj.
        oznam(el, veta);
      });
    }
    // Confirm all vyprazdni celou hromadku, tak se predem potvrzuje.
    // Undo v oznameni pak vraci presne ten stav, co byl.
    var a = A();
    if (!a || typeof a.vyber !== 'function') { proved(); return; }
    a.vyber('File ' + D.kusy(ceka.length, 'note') + '?', [
      { nadpis: 'File all', pod: slepych ? slepych + ' of them without a job' : 'by the guess', file: true },
      { nadpis: 'Keep', pod: 'stays in Inbox' }
    ], function (v) {
      if (v && v.file) proved();
      else rekni('Stays in Inbox');
    });
  }

  /* INBOX MOST. Zachytit prvni, tridit pozdeji: kolik ceka, kolik ma odhad
     a kam to spadne. Jen cteni z dat, zadna nova vazba. Chipy nese lg. */
  function kodMostu(ceka) {
    var sGuessem = ceka.filter(function (w) { return !!w.navrh; }).length;
    return '<span class="neu-chip">Capture first</span>' +
      '<span class="neu-chip">Sort later</span>' +
      '<span class="neu-chip">' + ceka.length +
      (ceka.length === 1 ? ' waiting' : ' waiting') + '</span>' +
      '<span class="neu-chip">' + sGuessem + ' with a guess</span>';
  }

  /** Psaní rukou. Od druhé vlny se píše rovnou na desce do
      q-psaci-pole (Kokonut UI ai-input-search.tsx 1.0.0), ne do dialogu
      rámu: důvod s čísly stojí u značky v 11-hromadka.html. Tlačítko
      pole odkrývá a schovává, protože prázdné pole nad seznamem by
      tvrdilo, že se sem chodí psát.

      Dialog zůstává jako záloha pro sestavení bez kokonut.js: kdyby se
      pole nenavěsilo, Enter by neodeslal nic a tlačítko by nedělalo nic
      vůbec. */
  function psatRukou(el) {
    var pole = el && el.querySelector('[data-psaci-pole]');
    var tl = el && el.querySelector('[data-akce="rucne"]');
    if (pole && window.Etalon.kokonut) {
      var otevrit = pole.hidden;
      pole.hidden = !otevrit;
      if (tl) tl.setAttribute('aria-expanded', otevrit ? 'true' : 'false');
      if (otevrit) {
        var vstup = pole.querySelector('.q-psaci-pole-vstup');
        if (vstup) { try { vstup.focus(); } catch (e) {} }
      }
      Z.cvak('mechanika');
      return;
    }
    var a = A();
    if (!a) return;
    a.dialog('Capture', 'What should I remember', function (text) {
      if (!text) return;
      D.novyZapis(text, 'psaní');
      Z.cvak('cedule');
      rekni('In Inbox');
    });
  }

  /** Odeslané z psacího pole. Kdo zápis pořídil, nese detail.kdo
      z voliče v patě; jméno se převádí na id přes seznam lidí, protože
      data drží id, ne jméno. Nobody je poctivá volba: zápis z Inboxu
      majitele mít nemusí. */
  function zapisZPole(el, detail) {
    var text = String((detail && detail.text) || '').trim();
    if (!text) return;
    var id = D.novyZapis(velke(text), 'psaní');
    var jmeno = String((detail && detail.kdo) || '').trim();
    if (jmeno && jmeno !== 'Nobody') {
      var kdo = '';
      D.lide().forEach(function (c) { if (c && c.jm === jmeno) kdo = c.id; });
      if (kdo) D.prirad('zapisy', id, kdo);
    } else if (jmeno === 'Nobody') {
      D.prirad('zapisy', id, '');
    }
    Z.cvak('cedule');
    rekni('In Inbox');
  }

  function radekBoku(k, v) {
    return '<div class="row"><span class="k">' + esc(k) + '</span>' +
      '<span class="v tab">' + esc(v) + '</span></div>';
  }

  /** Rozpad hromádky po druhu záznamu, do BOKU. Nahoře stojí součet,
      tady sčítanci: hlas se přečte, fotka se zařadí, a co je čeho, se
      z řádků pod sebou nespočítá. Druh, který v hromádce není, se
      nevypisuje: nula u čtyř druhů jsou čtyři nuly a žádná zpráva. */
  function kodZdroju(ceka) {
    var poc = {};
    var poradi = [];
    ceka.forEach(function (w) {
      var d = druh(w.zdroj);
      if (poc[d] === undefined) { poc[d] = 0; poradi.push(d); }
      poc[d]++;
    });
    return '<span class="lbl">By source</span>' +
      (poradi.length
        ? '<div class="list tight mt1">' + poradi.map(function (d) {
            return radekBoku(velke(d), String(poc[d]));
          }).join('') + '</div>'
        : '<div class="neu-card-well mt1">Nothing in the pile.</div>');
  }

  /** Kam hromádka spadne, do BOKU. Potvrdit vše je jedno ťuknutí a po
      něm je pozdě; tohle je jediné místo, kde je předem vidět, na které
      zakázky návrh míří a kolik zápisů zůstane bez zakázky. */
  function kodCilu(ceka) {
    var poc = {};
    var poradi = [];
    var bez = 0;
    ceka.forEach(function (w) {
      var z = w.navrh ? D.zakazka(w.navrh) : null;
      if (!z) { bez++; return; }
      if (poc[z.id] === undefined) { poc[z.id] = 0; poradi.push(z.id); }
      poc[z.id]++;
    });
    var radky = poradi.map(function (id) {
      var z = D.zakazka(id);
      var jm = z ? stitek(z) : 'Job';
      return '<div class="row" data-go="zakazka" data-id="' + esc(id) + '">' +
        '<span class="k">' + esc(jm) + '</span>' +
        '<span class="v tab">' + poc[id] + '</span></div>';
    }).join('');
    if (bez) radky += radekBoku('Without a job', String(bez));
    return '<span class="lbl">Where it lands</span>' +
      (radky
        ? '<div class="list tight mt1">' + radky + '</div>'
        : '<div class="neu-card-well mt1">Nothing in the pile.</div>');
  }

  /** Kdo hromádku nasbíral, do BOKU. Podobizna u řádku je jedno písmeno
      pro oči; tady stojí jméno a počet, a to i pod filtrem Já, kde je
      odpověď jednořádková. */
  function kodLidi(ceka) {
    var poc = {};
    var poradi = [];
    ceka.forEach(function (w) {
      var jm = w.kdo ? D.jmenoCloveka(w.kdo) : 'No owner';
      if (poc[jm] === undefined) { poc[jm] = 0; poradi.push(jm); }
      poc[jm]++;
    });
    return '<span class="lbl">By person</span>' +
      (poradi.length
        ? '<div class="list tight mt1">' + poradi.map(function (jm) {
            return radekBoku(jm, String(poc[jm]));
          }).join('') + '</div>'
        : '<div class="neu-card-well mt1">Nothing in the pile.</div>');
  }

  /** Otevřený zápis. Z hledání se do Inboxu chodí s konkrétním
      zápisem, a ten už může být zařazený, takže v seznamu nestojí.
      Ukáže se proto v BOKU i s celým přepisem, který se do řádku nevejde.

      Je to karta, tedy skupina obsahu s vlastní hranicí: hlavička nese
      podobiznu, název a v podnadpisu kam zápis patří, tělo celý text
      a pata jediný úkon, který se s ním dá udělat, tedy přepsat, kdo ho
      pořídil. Do 20. srpna to byly čtyři řádky pod sebou a pod nimi
      linka, tedy hranice nakreslená, ale neuzavřená. */
  function kresliOtevreny(el) {
    var a = A();
    var w = a && a.arg ? zapisPodle(a.arg) : null;
    var blok = ukaz(el, 'otevreny', !!w);
    // Otevřený zápis je jiný kus papíru, ne přepsaný řádek: když se vymění,
    // dosedne po řádcích. Při stejném zápisu se nehne, jinak by se text
    // sesypával při každé změně dat, tedy jednou za vteřinu.
    var jiny = blok && blok.dataset.zapis !== (w ? w.id : '');
    if (blok) blok.dataset.zapis = w ? w.id : '';
    if (!w) return;
    if (jiny) P.lamely(blok);
    pis(el, 'otevrenyText', w.prepis || w.text);
    var z = w.vazba ? D.zakazka(w.vazba) : null;
    var kde = z ? 'Filed to ' + stitek(z)
                : (w.zarazeno ? 'Filed without a job' : 'Waiting in Inbox');
    pis(el, 'otevrenyKde', kde + ', ' + odkud(w.zdroj) + ', ' + D.pred(w.cas));
    // Majitel je vidět u otevřeného zápisu vždycky, i když je všechno
    // moje: je to jediné místo, odkud se dá zápis přiřadit, a cíl, který
    // se objeví až ve chvíli, kdy je potřeba, se nedá najít.
    var radekKdo = pis(el, 'otevrenyKdo', w.kdo
      ? 'Captured by ' + D.jmenoCloveka(w.kdo)
      : 'No owner');
    if (radekKdo) radekKdo.dataset.id = w.id;
    // Podobizna v hlavičce karty. U zápisu bez majitele se nekreslí:
    // otazník v kolečku by tvrdil, že se jméno nepovedlo přečíst, a ono
    // žádné není. Jméno stojí celé v patě karty, tak je iniciála pro
    // oči a odečítač ji přeskočí.
    var ini = p(el, 'otevrenyIni');
    if (ini) ini.hidden = !w.kdo;
    if (w.kdo) pis(el, 'otevrenyIni', iniciala(w.kdo));
  }

  O.hromadka = {
    sestav: function (el) {
      // Psací pole si odeslání obsluhuje samo a jen vystřelí událost
      // (kokonut.js, q-psaci-pole): obrazovka nic nevolá, jen poslouchá.
      el.addEventListener('q-odeslano', function (e) {
        try { zapisZPole(el, e.detail); } catch (ch) {}
      });

      /* PŘEJEZD PRSTEM PO ŘÁDKU, druhá vlna (motion.dev/docs/react-drag,
         Motion 12.23: drag="x", dragDirectionLock, dragElastic;
         P.prejezd v pohyb.js, práh 64 bodů, mez 96, elasticita 0,3).

         Doprava se zápis zařadí podle NÁVRHU, tedy potvrdí se odhad,
         který stojí v druhém řádku ("looks like" a číslo a jméno
         uhodnuté zakázky). Je to
         zkratka k témuž, co dělá ťuknutí a v něm první volba nabídky;
         zápis bez návrhu se přejezdem zařadit nedá, protože by nebylo
         co potvrdit, a řádek se vrátí pružinou.

         DOLEVA SE NEPŘEJÍŽDÍ, a je to rozhodnutí. Plán chtěl smazání,
         jenže data.js nemá funkci na smazání zápisu (grep: zarad,
         zaradVse, novyZapis, nic víc) a psát ho sem znamená schovat
         nevratné smazání obsahu za gesto bez potvrzení a bez Zpět.
         P.prejezd bez funkce leva ten směr rovnou odmítne, takže tah
         doleva prostě roluje. Návrh pro vlastníka data.js je v závěrečné
         zprávě.

         Na stole i na klávesnici zůstává ťuknutí, přejezd je zkratka. */
      var seznamHost = p(el, 'seznam');
      if (seznamHost && typeof P.prejezd === 'function') {
        P.prejezd(seznamHost, {
          prava: function (id, radek) {
            var w = zapisPodle(id);
            if (!w || !w.navrh) { rekni('No guess to confirm, tap to pick'); return false; }
            var z = D.zakazka(w.navrh);
            Z.cvak('cedule');
            P.odeber(radek, function () {
              D.zarad(w.id, w.navrh);
              rekni('Filed to ' + (z ? stitek(z) : 'the guess'));
            });
            return true;
          }
        });
      }

      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        var akce = b.dataset.akce;
        if (akce === 'zarad') { zarad(b); return; }
        if (akce === 'svihZarad') { svihZarad(b.dataset.id); return; }
        if (akce === 'svihUklid') { svihUklid(el, b.dataset.id); return; }
        if (akce === 'prirad') { zeptejSeNaMajitele(b.dataset.id); return; }
        if (akce === 'kdo') {
          D.nastavFiltr('hromadka', b.dataset.kdo);
          Z.cvak('kov');
          projev();
          return;
        }
        if (akce === 'potvrdit') { potvrdVse(el); return; }
        if (akce === 'zpet') { vratHromadne(el); return; }
        if (akce === 'rucne') psatRukou(el);
      });
    },

    kresli: function (el) {
      // Filtr se ptá celého Inboxu, ne toho vyfiltrovaného: jinak by
      // zmizel v tu chvíli, kdy by se jím schoval poslední cizí zápis,
      // a nebylo by se čím vrátit zpátky.
      var vse = D.nezarazene();
      var ceka = D.podleFiltru('hromadka', vse)
        .slice().sort(function (a, b) { return b.cas - a.cas; });

      // Zápisy víc lidí v hromádce rozhodují o dvou věcech naráz:
      // kreslí se přepínač Já a Všichni a kreslí se podobizny u řádků.
      // Je to jedna otázka, tak se ptá jednou.
      var vicLidi = D.jsouCizi(vse);

      // Počet do hlavy už nejde. Do 1. října 2026 stál v nadpisu jako
      // odznak a psal se sem (pisPocet na 'pocet'); D32
      // (decisions.md:654) poslal odznak na dlaždici, kterou Hromádka
      // nemá. Počet se čte na dlaždici Inboxu v hlavní nabídce
      // (znackaModulu v 50-system.js:350, ceka() na :225) a na dlaždici
      // Inboxu na Přehledu (data-p="inbox", 08-prehled.js:191).

      kresliFiltr(el, vicLidi);
      // Prázdno má dvě příčiny a každá si zaslouží jinou větu. Uklizeno
      // je jen tehdy, když je prázdný celý Inbox: pod filtrem Já může
      // hromádka ležet dál, jen není moje.
      var uklizeno = (!vse.length || D.filtr('hromadka') === 'vsichni')
        ? prazdno('All clear', 'Hold the medallion and say what must not get lost.',
                  'hromadka')
        : prazdno('Nothing of yours here',
                  'Under Me the pile is empty. Switch to Everyone to see ' +
                  'what the others collected.', 'hromadka');
      seznam(p(el, 'seznam'), ceka.map(function (w) {
        return { klic: w.id, kod: polozkaZapisu(w, vicLidi) };
      }), uklizeno);

      // Štos dosedne po řádcích, ale jen při vstupu na obrazovku. Při
      // aktualizaci se hýbe to, co se změnilo, ne celý Inbox.
      priPrichodu(el, function () { P.lamely(p(el, 'seznam')); });

      // Potvrdit vše nemá co potvrzovat, když je Inbox prázdný.
      // Psaní rukou zůstává, to je jediná cesta, jak sem něco dostat
      // bez hlasu. Tlačítko se objevuje s prvním zápisem, takže přijede
      // shora jako každý řádek, který v ploše přibyl.
      objev(el, 'potvrdit', ceka.length > 0);

      // Pod počtem stával řádek se zakázkou, na kterou se zapisovalo
      // naposled. Vysvětloval, odkud bere novyZapis() návrh, když v textu není
      // jméno klienta ani zakázky: sáhl po zakázce z posledního zápisu
      // hodin. Hodiny se nezapisují, takže ten řádek neměl co číst
      // a odešel i s odkazem na zakázku pod ním.
      //
      // Záložní větev v novyZapis() odešla s datovou vrstvou a nic ji
      // nenahradilo: zápis, ve kterém není jméno klienta ani zakázky,
      // zůstane nezařazený a zařadí ho člověk. Uhodnout zakázku z toho,
      // co appka sbírá dnes, není z čeho.

      // BOK. Tři rozpady téže hromádky: čím přišla, kam spadne a kdo ji
      // nasbíral. Počítají se ze zápisů pod filtrem, tedy z týchž řádků,
      // které jsou vidět: bok, který počítá něco jiného než seznam vedle
      // něj, je druhá pravda o téže hromádce.
      slozeni(p(el, 'hromadkaZdroje'), kodZdroju(ceka));
      slozeni(p(el, 'hromadkaCile'), kodCilu(ceka));
      slozeni(p(el, 'hromadkaLide'), kodLidi(ceka));
      slozeni(p(el, 'inboxMost'), kodMostu(ceka));

      // Volič v patě psacího pole. Znamení v něm psalo natvrdo Max,
      // David a Oliver (11-hromadka.html) a nikdo je nepřekresloval, takže
      // volba na nich nenapsala vlastníka, kterého by filtr Já ukázal.
      // kokonut.naplnKdo() je překreslí ze seznamu lidí, tady ve tvaru
      // .q-nabidka-polozka, a poslední položka (Nobody) zůstává, protože
      // zápis v Inboxu majitele mít nemusí.
      var K2 = window.Etalon.kokonut;
      if (K2 && typeof K2.naplnKdo === 'function') {
        K2.naplnKdo(el.querySelector('#hrom-kdo'), 'jmeno');
      }

      kresliOtevreny(el);
    }
  };

  // ============================================================
  // HLEDÁNÍ
  //
  // Hledá se při psaní. Nálezy chodí z data.js jako plochý seznam
  // a tady se jen seskupí, protože skupina je jediná hierarchie, kterou
  // obrazovka má: od 20. srpna jedna karta na skupinu, s hlavičkou
  // a seznamem řádků.
  //
  // Sto nálezů se nevysype. Z každé skupiny je vidět prvních pár
  // a v podnadpisu karty stojí, kolik jich je celkem, protože počet je
  // odpověď sám o sobě: dvanáct zakázek s tímhle slovem znamená hledat
  // jinak.
  // ============================================================

  var VE_SKUPINE = 5;
  var POSLEDNICH = 6;

  function poleDotazu(el) { return el.querySelector('[data-pole="dotaz"]'); }

  /** Bez dotazu se ukazují poslední zakázky. Prázdná drážka není důvod
      k prázdné desce, a nejčastější hledaná věc je stejně ta, na které
      zrovna dělám. */
  function posledniZakazky() {
    return D.db.zakazky.slice().sort(function (a, b) {
      return String(b.cislo).localeCompare(String(a.cislo));
    }).slice(0, POSLEDNICH).map(function (z) {
      return {
        skupina: 'Recent jobs',
        nadpis: stitek(z),
        pod: D.popisZakazky(z),
        strana: z.cena ? D.cislo(z.cena) : '',
        kam: 'zakazka',
        id: z.id
      };
    });
  }

  /** Zdroj zápisu chodí z dat holým jménem, tedy z hlas. Do řádku patří
      v sedmém pádu, jak stojí ve fragmentu obrazovky. Věta je věc
      obrazovky, ne dat, tak se skládá tady. */
  function opravZdroj(n) {
    if (n.kam !== 'hromadka') return n;
    var w = zapisPodle(n.id);
    if (w) n.pod = odkud(w.zdroj) + ', ' + D.pred(w.cas);
    return n;
  }

  function polozkaNalezu(n) {
    var atr = maObrazovku(n.kam)
      ? ' data-go="' + esc(n.kam) + '"' + (n.id ? ' data-id="' + esc(n.id) + '"' : '')
      : ' data-akce="chybi"';
    return '<button class="q-polozka klik" type="button"' + atr + '>' +
      '<span class="telo"><span>' + esc(n.nadpis) + '</span>' +
      (n.pod ? '<span class="druhy">' + esc(n.pod) + '</span>' : '') + '</span>' +
      (n.strana ? '<span class="akce tab">' + esc(n.strana) + '</span>' : '') +
      '</button>';
  }

  /** Seskupení v pořadí, v jakém nálezy přišly z dat. Pořadí skupin je
      pořadí, ve kterém je data.js prohledává, tedy od zakázek k nabídkám,
      a to je zároveň pořadí, jak často je hledám. */
  function poSkupinach(nalezy) {
    var poradi = [];
    var mapa = {};
    nalezy.forEach(function (n) {
      if (!mapa[n.skupina]) { mapa[n.skupina] = []; poradi.push(n.skupina); }
      mapa[n.skupina].push(n);
    });
    return poradi.map(function (jm) { return { nazev: jm, polozky: mapa[jm] }; });
  }

  function kodNalezu(skupiny) {
    return skupiny.map(function (s) {
      var vidno = s.polozky.slice(0, VE_SKUPINE);
      var zbyva = s.polozky.length - vidno.length;
      // JEDNA SKUPINA, JEDNA KARTA. Do 20. srpna tu stál lepivý nadpis
      // .skupina a pod ním holý seznam, tedy hranice nakreslená jenom
      // shora. Karta je uzavřená skupina obsahu: je vidět, kde začíná
      // a kde končí, i když je nadpis odrolovaný. Lepivá hlavička uvnitř
      // karty nejde, karta má overflow: hidden (knihovna.css, KARTA).
      //
      // Počet stojí v podnadpisu, jen když se skupina nevešla celá.
      // Jinak si ho oko spočítá z řádků a číslo by bylo jen šum.
      //
      // Značka data-skupina sedí na kartě, ne na nadpisu: cílem ťuknutí
      // v rozcestníku je celá skupina, viz kodRozcestniku().
      return '<div class="q-karta mt3" data-skupina="' + esc(s.nazev) + '">' +
        '<div class="q-karta-hlava"><span class="telo">' +
        '<span class="nadpis">' + esc(s.nazev) + '</span>' +
        (zbyva > 0
          ? '<span class="podnadpis">' +
            D.kusy(s.polozky.length, 'hit') + '</span>'
          : '') +
        '</span></div>' +
        '<div class="q-seznam">' + vidno.map(polozkaNalezu).join('') + '</div>' +
        (zbyva
          ? '<div class="q-karta-pata"><span class="txt muted">' +
            D.kusy(zbyva, 'more hit') + ', narrow the query.</span></div>'
          : '') +
        '</div>';
    }).join('');
  }

  // ============================================================
  // PŘÍKAZY
  //
  // Search hledá v datech a od téhle chvíle nabízí i to, co se dá
  // UDĚLAT. Kdo napíše faktura, dostane kromě nálezů řádek Podklad
  // k faktuře. Tím je úkon na dvě ťuknutí odkudkoli, i ten, na který se
  // pod medailonem nedostalo: pětice na desce Actions je zkratka pro
  // ruku, tohle je zkratka pro toho, kdo ví, co chce, a umí to
  // pojmenovat. Oddíl 4 v docs/15-rozdelovnik-reporty-github.md.
  //
  // SEZNAM ÚKONŮ SE TU NEOPISUJE. Stojí na desce Actions a čte se z ní,
  // celý řádek i s místem pro údaj pod názvem. Druhý seznam by se s tím
  // prvním rozešel v den, kdy někdo úkon přidá nebo přejmenuje, a nikdo
  // by si toho nevšiml: obě obrazovky by dál vypadaly správně.
  //
  // POUŠTÍ JE MODUL ÚKONŮ, ne tenhle soubor. Obslouží ťuknutí na
  // libovolný řádek s data-ukon uvnitř plochy, kterou dostane, takže se
  // mu podá i plocha nálezů. Sem se tím nedostane ani kus toho, co úkon
  // dělá, ani kus toho, kdy se dá udělat: podklad se vystaví stejně jako
  // na desce, ztlumí se stejně a stejně řekne, proč zrovna teď nejde.
  //
  // PŘÍKAZY JSOU POZNAT OD NÁLEZŮ. Mají vlastní skupinu s vlastním
  // popiskem a stojí nad nálezy. Nález někam vede, příkaz něco udělá,
  // a to je větší rozdíl než mezi dvěma druhy nálezu. Nahoře jsou proto,
  // že je jich pár řádků: pod stovkou nálezů a větou "ještě šedesát,
  // zpřesni dotaz" by se k nim nikdo nedostal.
  // ============================================================

  // Kratší dotaz než dvě písmena se za příkaz nepovažuje. Jedno písmeno
  // sedí na půlku úkonů a byl by z toho seznam, který se musí louskat,
  // tedy přesně to, čemu se deska Actions vyhýbá.
  var PRIKAZ_OD = 2;

  // Kolik písmen ze slova se srovnává. Čeština skloňuje a název úkonu je
  // věta, ne heslo: na desce stojí "Podklad k faktuře", ale člověk píše
  // faktura. Pět písmen je kořen, na kterém se ty dva tvary potkají
  // (faktu), a přitom to ještě nespojí dvě různá slova: zápis a zakázka
  // se rozejdou na třetím. Změřeno na těch šesti názvech, co na desce
  // jsou, ne odhadnuto.
  var KOREN = 5;

  /** Slovo bez háčků a bez velkých písmen. Příkazů je pár a jsou to
      česká slova: kdo na počítači píše zakazka nebo faktura, musí je
      najít, jinak zkratka není zkratka. Nálezy se takhle nesrovnávají,
      ty srovnává hledej() v data.js, a cizí text se ohýbat nemá. */
  function proste(s) {
    var t = String(s === null || s === undefined ? '' : s).toLowerCase();
    // Prohlížeč bez normalize() hledá dál, jen s háčky. Výjimka
    // uprostřed psaní by byla horší než přísnější hledání.
    if (!t.normalize) return t;
    return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  /** Úkony tak, jak stojí na desce Actions: klíč, jméno a hotový řádek.
      Čte se to jednou, protože obrazovky v appce leží vedle sebe od
      začátku a žádná další už nepřibude.

      Kopie se čistí. Údaj pod názvem a ztlumení dopisuje modul úkonů při
      kreslení, takže co v ní zůstalo z desky, je z jiné chvíle a lhalo by
      do chvíle, než se přepíše. Zaostření a roli dopíše rám sám, viz
      dosah() v app.js. */
  var ukonyDesky = (function () {
    var mam = null;
    return function () {
      if (mam) return mam;
      var deska = document.querySelector('.view[data-view="ukony"]');
      // Bez desky nebo bez modulu úkonů se příkazy nenabízejí. Není to
      // chyba: appka se dá sestavit i bez Actions a Search v ní musí dál
      // hledat v datech. Nic se v tu chvíli nezapamatuje, ať se to dá
      // ještě jednou zkusit.
      if (!deska || !O.ukony) return [];
      var out = [];
      deska.querySelectorAll('[data-ukon]').forEach(function (radek) {
        // Název úkonu je první řádek položky. Od přestavby desky na
        // .q-polozka je to .telo > span:first-child; .txt zůstává jako
        // záloha pro řádek, který se na součástku ještě nepřepsal.
        var jm = radek.querySelector('.telo > span') || radek.querySelector('.txt');
        var nazev = jm ? jm.textContent.trim() : '';
        if (!radek.dataset.ukon || !nazev) return;
        var kopie = radek.cloneNode(true);
        kopie.classList.remove('nelze');
        kopie.removeAttribute('aria-disabled');
        kopie.removeAttribute('tabindex');
        kopie.removeAttribute('role');
        kopie.querySelectorAll('[data-p]').forEach(function (s) { s.textContent = ''; });
        out.push({ klic: radek.dataset.ukon, nazev: nazev, kod: kopie.outerHTML });
      });
      mam = out;
      return mam;
    };
  })();

  /** Sedí dotaz na název úkonu? Srovnávají se začátky slov, ne kus
      textu kdekoli uvnitř: název úkonu je krátká věta a hledá se v něm
      sloveso nebo podstatné jméno, ne slabika. Napsaných slov musí sedět
      každé, takže "nová zakázka" najde jediný úkon, kdežto "nový"
      najde všechny, které tím slovem začínají. */
  function sediPrikaz(nazev, slova) {
    var vNazvu = proste(nazev).split(/\s+/);
    return slova.every(function (q) {
      var koren = q.slice(0, KOREN);
      return vNazvu.some(function (s) { return s.indexOf(koren) === 0; });
    });
  }

  function prikazy(dotaz) {
    var slova = proste(dotaz).split(/\s+/).filter(function (s) { return s; });
    // Krátí se to podle písmen, ne podle počtu slov: dvě jednopísmenná
    // slova jsou pořád jen dvě písmena a nabídnout na ně půlku desky
    // by bylo hádání.
    if (slova.join('').length < PRIKAZ_OD) return [];
    return ukonyDesky().filter(function (u) {
      return sediPrikaz(u.nazev, slova);
    });
  }

  /** Skupina příkazů. Nekrátí se jako nálezy: úkonů je pět, celá
      skupina se vejde, a zamlčený příkaz by se hledal na desce, tedy
      právě tou cestou, kterou má Search nahradit.

      PŘÍKAZY JDOU DO PANELU NAŠEPTÁVAČE, ne na desku mezi nálezy. Je to
      rozdíl mezi tím, co se dá UDĚLAT, a tím, co se dá otevřít: nabídka
      pod polem se vybírá, deska pod ní se prohlíží. Panel je součástka
      q-naseptavac z knihovny, tedy MUI Autocomplete: pole a pod ním
      vyskočený seznam na elevaci 8. Nadpis skupiny je .q-nabidka-nadpis
      z téže knihovny, protože je to nadpis uvnitř nabídky, ne nad
      seznamem na desce.

      Obal nese jméno desky úkonů schválně. Řádky jsou její řádky, takže
      si berou i její sazbu, včetně toho, jak vypadá ztlumený úkon.
      Opsat tu sazbu sem by znamenalo druhou a ty dvě se jednoho dne
      rozejdou. Pravidla jsou psaná na potomky, ne na obrazovku, takže
      se tím nepřenáší nic z jejího rozvržení; jediná výjimka, tedy
      záporné okraje seznamu, se ruší ve fragmentu obrazovky. */
  function kodPrikazu(prik) {
    if (!prik.length) return '';
    return '<div class="q-nabidka-nadpis">Commands</div>' +
      '<div class="s-ukony"><div class="q-seznam">' +
      prik.map(function (u) { return u.kod; }).join('') +
      '</div></div>';
  }

  /** ROZCESTNÍK V BOKU. Kolik je čeho a kudy se k tomu skočí.

      Není to druhý seznam nálezů, je to jejich obsah: skupina a počet.
      Odpovídá na otázku, kterou nad dlouhým výpisem nejde přečíst
      z řádků, tedy jestli je toho víc v zakázkách nebo v klientech,
      a ťuknutím přiveze svoji skupinu k horní hraně plochy. Cíl hledá
      podle data-skupina, tedy podle téhož slova, které stojí v lepivém
      nadpisu; druhý seznam jmen by se s tím prvním jednoho dne rozešel.

      Nad jedinou skupinou se nekreslí vůbec: rozcestník o jedné položce
      je opis nadpisu pod ním. Prázdný ho složí na nulu .list:empty
      ve fragmentu. */
  function kodRozcestniku(skupiny) {
    if (!skupiny.length) return '';
    // Nadpis je součást slotu, ne značka nad ním: bok bez řádků má
    // zhasnout celý a osamělý popisek nad prázdnem je prázdný sloupec
    // s cedulkou.
    return '<span class="lbl">Groups</span><div class="q-seznam mt1">' +
      skupiny.map(function (s) {
      // Řádek se dá zmáčknout, takže je to .q-polozka, ne etalonový
      // .row: etalonový řádek nese údaj, tenhle někam vede
      // (knihovna.css, oddíl SEZNAM). Cíl dotyku 44 bodů si součástka
      // drží sama.
      return '<button class="q-polozka klik" type="button" data-akce="skoc" ' +
        'data-skupina="' + esc(s.nazev) + '">' +
        '<span class="telo"><span>' + esc(s.nazev) + '</span></span>' +
        '<span class="akce tab">' + s.polozky.length + '</span></button>';
      }).join('') + '</div>';
  }

  /** PATNÁCT SKUPIN, JEDEN SLOVNÍK. Seznam, který prochází hledej(), a
      výpis "In the data" v BOKU jsou dva zápisy téže věci: jméno skupiny
      a její počet. Kdyby měl každý svůj, rozešly by se, štítek rozsahu
      by ukázal skupinu, jejíž počet bok neuvádí, a věta o dosahu
      hledání by lhala proti seznamu vedle. Zdrojem pravdy je hledej()
      v datech, kde každá kolekce nese skupina; sem se opisuje jeho
      pořadí, protože pořadí skupin je pořadí, v jakém se data prohledávají,
      tedy pořadí, jak člověk hledá. */
  var SKUPINY_HLEDANI = [
    ['Jobs', 'zakazky'], ['Clients', 'klienti'], ['Capture', 'zapisy'],
    ['Decisions', 'rozhodnuti'], ['Proposals', 'nabidky'],
    ['Invoices', 'platby'], ['Tasks', 'ukoly'], ['Promises', 'sliby'],
    ['Contacts', 'kontakty'], ['Costs', 'naklady'],
    ['Subscriptions', 'predplatne'], ['Contracts', 'smlouvy'],
    ['Orders', 'objednavky'], ['Assets', 'majetek'], ['Trips', 'cesty']
  ];

  /** ROZSAH HLEDÁNÍ: ŘADA ŠTÍTKŮ NAD NÁLEZY.

      Citace, obě z Appleho vlastních dat. searching.json, oddíl
      primaryContentSections/0/content/7: "Clearly display the current
      scope of a search." search-fields.json,
      primaryContentSections/0/content/8: "For example, you can include a
      scope bar in the search results content area to help people quickly
      and easily filter search results."

      Řada je q-filtry z knihovny, stejná jako na Zakázkách, na Radaru a
      v Automatizaci: štítek vysoký 44 bodů, jeden výběr, stav v obou
      atributech, které radiogroup čte. Nová třída ani nový skript nebyly
      potřeba, a jméno štítku je jeho přístupný název, protože nic jiného
      v tlačítku není schováno.

      ALL JE PRVNÍ A SKUPINA SE PŘIDÁ, AŽ MÁ CO UKÁZAT. Patnáct skupin
      už stojí v BOKU ve výpisu "In the data", kde se čte jako počet
      v datech. Tady by patnáct štítků tlačilo výsledky dolů a většina by
      byla prázdná. Širší rozsah je výchozí a zužuje se teprve když je
      čím, což je i slovo Apple: "Default to a broader scope and let
      people refine it as they need."

      POČET JE V ŠTÍTKU. Bez něj je řada jen seznam názvů a nepoznáš,
      že v zakázkách je nálezů víc než v zápisech.

      JMÉNO SKUPINY JDE Z NÁLEZŮ, NE Z LITERÁLU. Zdrojem jsou položky,
      které vrátilo hledej(); protáhnou se SKUPINAMI_HLEDANI, aby se v
      řadě neobjevilo jméno, kterému neodpovídá řádek v BOKU.

      NAD JEDNOU SKUPINOU SE NEKRESLÍ, stejně jako rozcestník v BOKU.
      Štítek All sám o sobě není volba, je to opis stavu, a stav se
      říká i slovy na kartách. Zúžit na jedinou skupinu, která tam je,
      není co.

      ALL NESE PRÁZDNÝ KLÍČ, NE JMÉNO. Klíč skupiny musí být jméno,
      kterému odpovídá řádek v BOKU, a All mezi jmény nepatří. Kdyby
      neslo "All", zapsalo by se do stavu skupina, kterou hledej()
      nevrací, a hned by se zase zahodila. */
  function kodRozsahu(skupiny, rozsah) {
    if (skupiny.length < 2) return '';
    var pocet = {};
    skupiny.forEach(function (s) { pocet[s.nazev] = s.polozky.length; });
    function stitek(id, jm, n, zap) {
      return '<button class="q-chip klik' + (zap ? ' akcent' : '') +
        '" type="button" role="radio" data-akce="rozsah"' +
        ' data-skupina="' + esc(id) + '"' +
        ' aria-checked="' + (zap ? 'true' : 'false') + '"' +
        ' aria-pressed="' + (zap ? 'true' : 'false') + '">' +
        (zap ? '<i class="tecka"></i>' : '') + esc(jm) + ' ' + n + '</button>';
    }
    var celkem = skupiny.reduce(function (a, s) { return a + s.polozky.length; }, 0);
    var rad = [stitek('', 'All', celkem, !rozsah)];
    SKUPINY_HLEDANI.forEach(function (x) {
      var n = pocet[x[0]];
      if (n === undefined) return;
      rad.push(stitek(x[0], x[0], n, rozsah === x[0]));
    });
    return rad.join('');
  }

  /** Co je v datech, do BOKU. Odpovídá na otázku, kterou prázdný výpis
      neumí: nenašlo se nic proto, že tam nic není, nebo proto, že se
      hledá špatně? Jsou to počty celku, ne počty nálezů; nálezy počítá
      rozcestník ve sloupci vedle.

      PATNÁCT ŘÁDKŮ, TEDY TOLIK, KOLIK KOLEKCÍ HLEDÁNÍ PROHLEDÁVÁ. Do
      vlny 16 jich tu byly čtyři a hledej() v datové vrstvě jich uměl
      pět; od vlny 16 jich umí patnáct (mezera M18) a bok, který jich
      počítá čtyři, na svou vlastní otázku odpovídá jen z pětiny.
      Jména skupin i jejich pořadí jsou TÁŽ jako v hledej(), aby
      rozcestník nálezů a tenhle výpis nemluvily o týchž datech dvěma
      slovníky ("Notes" tu stálo proti "Capture" v nálezech).

      NULA SE PÍŠE. Řádek s nulou je odpověď, ne šum: říká, že se ten
      druh záznamu prohledal a v datech žádný není. */
  function kodKorpusu() {
    var d = D.db;
    return SKUPINY_HLEDANI.map(function (x) {
      return '<div class="row"><span class="k">' + x[0] + '</span>' +
        '<span class="v tab">' + ((d[x[1]] || []).length) + '</span></div>';
    }).join('');
  }

  /** Ikona našeptávače podle toho, jestli je v poli co odeslat. Volá
      se z psaní i z kreslení, aby se stav nerozešel po překreslení
      obrazovky (návrat od nálezu zpátky nechá dotaz v poli). */
  function naseptavacStav(el) {
    var host = el.querySelector('.q-naseptavac');
    var pole = poleDotazu(el);
    if (!host || !pole) return;
    host.classList.toggle('ma-text', !!pole.value.trim());
  }

  function kresliHledani(el) {
    var pole = poleDotazu(el);
    var dotaz = pole ? pole.value.trim() : '';
    naseptavacStav(el);
    var nalezy = (dotaz ? D.hledej(dotaz) : posledniZakazky()).map(opravZdroj);
    // Skupiny se počítají jednou a kreslí se z nich trojí podoba téhož
    // seznamu: karty nad deskou, štítky rozsahu a rozcestník v BOKU.
    // Rozdíl mezi nimi je jen ten, kdo je zobrazí.
    var skupiny = poSkupinach(nalezy);

    // Zvolený rozsah žije na obrazovce, ne v posledním výsledku, takže
    // přežije každé další písmeno v poli. Když v novém dotazu v té skupině
    // nic není, rozsah se vrací na All: stisknutý štítek, který nic
    // nezužuje, by byl ovládč, který lže. Stejně to dělá filtr nálezů na
    // Radaru, kde mizí, jakmile jím nic neprojde.
    var rozsah = (el.dataset.hledaniRozsah || '');
    if (rozsah && !skupiny.some(function (s) { return s.nazev === rozsah; })) {
      rozsah = '';
      delete el.dataset.hledaniRozsah;
    }
    var ukazane = rozsah
      ? skupiny.filter(function (s) { return s.nazev === rozsah; })
      : skupiny;
    // Bez dotazu se příkazy nenabízejí. Prázdná drážka ukazuje poslední
    // zakázky, tedy kde jsem, a vysypat pod to celou desku úkonů by z ní
    // udělalo druhé Actions. Příkaz je odpověď na napsané slovo.
    var prik = dotaz ? prikazy(dotaz) : [];

    // Příkazy do panelu pod polem, nálezy na desku pod něj. Prázdný
    // panel se schová docela: plocha s elevací 8 a nic na ní vypadá
    // jako porucha.
    var panel = slozeni(p(el, 'prikazy'), kodPrikazu(prik));
    if (panel) panel.hidden = !prik.length;

    // Štítky rozsahu stojí nad nálezy, protože ovládají to, co je pod
    // nimi. Bez nálezů není co zužovat, takže slot zůstane prázdný a
    // pravidlo [data-p="hledaniRozsah"]:empty ve fragmentu ho schová.
    slozeni(p(el, 'hledaniRozsah'), kodRozsahu(skupiny, rozsah));

    var kod = '';
    if (nalezy.length) kod += kodNalezu(ukazane);
    else if (dotaz) {
      // Když nad tím stojí příkaz, není pravda, že k dotazu nic není.
      // Něco tu je, jen se to nedá najít v datech, a to je jiná věta.
      // Věta o dosahu hledání musí sedět s hledej() v datové vrstvě.
      // Do vlny 16 tu stálo pět kolekcí a hledej() jich od té vlny umí
      // patnáct (mezera M18); slíbený dosah menší než skutečný nechá
      // člověka hledat fakturu nebo úkol jinde, i když by je našel tady.
      // Vymazat dotaz je jediný krok, který je tady pravdivý: hledání
      // pokrývá všech patnáct druzí, takže nehledá se špatně, jen se
      // hledá cizí slovo. Vzor akce je stejný jako "Nobody matches" na
      // Klientech (40-obchod.js:1632, filtrVypni), stejná sazba
      // q-btn tichy a stejný obal center mt3 (40-obchod.js:419).
      var akceVypni = '<div class="center mt3">' +
        '<button class="q-btn tichy" type="button" data-akce="dotazVypni">' +
        'Clear search</button></div>';
      kod += prazdnoKresba(prik.length ? 'Nothing in the data' : 'No hit for that',
        'Search covers all fifteen kinds of record, from jobs and clients ' +
        'to invoices, tasks and contracts. Try a shorter word or a job number.',
        akceVypni);

    } else {
      kod += prazdno('Nothing to search yet',
        'Add a job or record a note. Then search covers all of it at once.',
        'hledani', '<div class="center mt3">' +
          '<button class="q-btn tichy" type="button" data-go="nova">New job</button></div>');
    }
    slozeni(p(el, 'nalezy'), kod);

    // Rozcestník v BOKU se skládá z týchž skupin jako nálezy, jen se
    // v něm počítají řádky místo toho, aby se vypisovaly. Příkazy do něj
    // nejdou: příkaz něco udělá, nález někam vede, a rozcestník je
    // o tom, kde nálezy leží.
    slozeni(p(el, 'rozcestnik'), kodRozcestniku(ukazane));
    slozeni(p(el, 'hledaniKorpus'), kodKorpusu());

    // Údaj pod názvem příkazu a ztlumení nemožného úkonu počítá modul
    // úkonů, ať na obou místech stojí totéž slovo. Čte se to při každém
    // kreslení, protože se mezitím mohla změnit data: Inbox se vysypal
    // jinde a příkaz Zařadit Inbox už nemá co dělat.
    if (panel && prik.length && O.ukony && O.ukony.kresli) {
      try { O.ukony.kresli(panel); } catch (x) {}
    }
  }

  O.hledani = {
    sestav: function (el) {
      var pole = poleDotazu(el);
      // V drážce stojí ukázkový dotaz, návrhová pravda pro galerii.
      // Appka začíná prázdná.
      if (pole) pole.value = '';

      // Ťuknutí na příkaz obsluhuje modul úkonů, i když se na něj ťuklo
      // tady. Umí obsloužit libovolný řádek s data-ukon uvnitř plochy,
      // kterou dostane, takže mu stačí podat panel s příkazy: pak se
      // úkon spustí, ztlumí i odmítne přesně tak jako na desce Actions,
      // a to včetně zavrtění hlavou, které dostane ten řádek, na který
      // prst opravdu sáhl. Kdyby se to psalo znovu tady, byly by
      // z jednoho úkonu dva a v den, kdy se jeden změní, by se rozešly.
      var panel = p(el, 'prikazy');
      if (panel && O.ukony && O.ukony.sestav) {
        try { O.ukony.sestav(panel); } catch (x) {}
      }

      el.addEventListener('input', function (e) {
        if (!e.target.closest('[data-pole="dotaz"]')) return;
        // Výměna lupy za šipku odeslání (Kokonut UI
        // action-search-bar.tsx 1.0.0). Třída, ne výměna uzlu: důvod
        // stojí u značky v 12-hledani.html.
        naseptavacStav(el);
        // Překresluje rám, ne tenhle soubor rovnou. Rám za kreslením
        // dopisuje roli a tabulátor (dosah() v app.js) a bez toho by se
        // na čerstvě vypsané nálezy a příkazy nedalo stoupnout
        // klávesnicí: na PC se chodí tabulátorem a hledání se dělá
        // hlavně na PC.
        projev();
      });

      el.addEventListener('click', function (e) {
        if (e.target.closest('[data-akce="chybi"]')) {
          rekni('That screen is not here yet');
          return;
        }
        // Prázdný nález nabízí vymazání dotazu. Pole se vyprázdní,
        // překreslí se a kurzor se do něj vrátí, protože člověk po
        // vymazání chce psát dál, ne hledat znovu tlačítkem. Rozsah
        // jde na All, aby se zpět nevrátil stisknutý štítek na skupinu,
        // která v prázdné desce není (kresliHledani to stejně srovnává).
        // Věta se řekne nahlas: je to změna stavu obrazovky, ne jen
        // její překreslení. Tlačítko je normální <button>, takže je na
        // něm tabulátor a Enter i mezerník ho stisknou samy.
        var v = e.target.closest('[data-akce="dotazVypni"]');
        if (v) {
          var ps = poleDotazu(el);
          if (!ps) return;
          ps.value = '';
          delete el.dataset.hledaniRozsah;
          Z.cvak('kov');
          projev();
          try { ps.focus(); } catch (x) {}
          rekni('Search cleared');
          return;
        }
        // Štítek rozsahu zužuje výpis na jednu skupinu. Opětovné ťuknutí
        // na zapnutý štítek vrací All, stejně jako filtr nálezů na Radaru:
        // zapnutý přepínač, který nejde vypnout, je past. Změna jen
        // překreslí, nic se nezapisuje, proto projev() a ne zmen().
        var r = e.target.closest('[data-akce="rozsah"]');
        if (r) {
          var nova = r.dataset.skupina || '';
          if ((el.dataset.hledaniRozsah || '') === nova) nova = '';
          el.dataset.hledaniRozsah = nova;
          Z.cvak('kov');
          projev();
          return;
        }
        // Rozcestník přiveze skupinu k horní hraně plochy, tedy celou
        // kartu i s hlavičkou. Chybějící cíl se mlčky přejde: skupina
        // mohla mezitím zmizet dopsaným písmenem v poli.
        //
        // Karta se hledá i podle třídy, ne jen podle značky. Značku
        // data-skupina nese i řádek rozcestníku, a ten stojí v témže
        // pohledu: bez .q-karta by ťuknutí přijelo samo k sobě.
        var s = e.target.closest('[data-akce="skoc"]');
        if (!s) return;
        var cil = el.querySelector('.q-karta[data-skupina="' +
          String(s.dataset.skupina || '').replace(/"/g, '\\"') + '"]');
        if (!cil) return;
        Z.cvak('kov');
        try { cil.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
        catch (x) { cil.scrollIntoView(); }
      });

      // Hledání se otevírá tahem od horní hrany, tedy gestem, po kterém
      // člověk rovnou píše. Kurzor proto sedne do drážky, jakmile
      // obrazovka dojede. Když je v drážce rozepsaný dotaz, je to návrat
      // od nálezu zpátky a kurzor se nevnucuje.
      el.addEventListener('animationend', function (e) {
        var a = A();
        if (String(e.animationName).indexOf('prichod') !== 0) return;
        if (!pole || pole.value || !a || a.aktualni !== 'hledani') return;
        try { pole.focus(); } catch (x) {}
      });
    },

    /** Nálezy se při psaní překreslují po každém znaku, takže se hýbat
        nesmí: rozsypat je při každém písmenu by nebylo hledání, ale
        blikání. Po skupinách dosednou jen při vstupu na obrazovku, tedy
        když deska přijede a kartotéka na ni spadne. */
    kresli: function (el) {
      kresliHledani(el);
      priPrichodu(el, function () { P.lamely(p(el, 'nalezy')); });
    }
  };

  // Přepis je služba, ne obrazovka: sahá na něj i nastavení, až se bude
  // zkoušet mikrofon, a případná nativní verze má proti čemu psát.
  window.Etalon.zapis = { prepis: prepis, jde: jdePrepis };
})();
