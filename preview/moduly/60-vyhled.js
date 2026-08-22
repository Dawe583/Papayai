/* ============================================================
   Etalon, výhled, v liště Runway. Oddíl C z docs/08-cim-nahradit-cas.md.

   Jedna obrazovka: vyhled. V liště sedí na místě, kde býval Čas.

   Nic se tady nepočítá podruhé. vyhled(), pipeline(), odtok(),
   konverze() a dobaDoZaplaceni() jsou v data.js, tenhle soubor je jen
   kreslí. Když se změní pravidlo, mění se v datech, ne tady.

   Proč je runway hlavní číslo: podle 05-vyzkum.md jsou výkyvy příjmů
   hlavní bolest a runway je jediné číslo, které z nich udělá datum.
   Bez stavu účtu ho ale spočítat nejde, a to je jediný stav, kdy
   obrazovka místo čísla ukáže výzvu. Nula by byla lež.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  var D = window.Etalon.data;

  // Pohyb je volitelná vrstva sestavení, obrazovka se o ni nesmí opřít.
  // Když chybí, počítadlo jen zapíše text a obrazovka stojí dál. Náhrady
  // proto končí ve stejném stavu jako pohyb, jen okamžitě.
  var P = window.Etalon.pohyb || {
    odometr: function (el, text) { if (el) el.textContent = text; },
    cislo: function (el, text) { if (el) el.textContent = text; },
    zmena: function (el, text) { if (el) el.textContent = text; },
    kontrolka: function (el, sviti) { if (el) el.classList.toggle('off', !sviti); },
    bezPohybu: function () { return true; }
  };

  // Konstanty VYSKA 48 a ZAKLAD 20 odsud odešly. Držela je jediná věc,
  // linka odtoku, která se posazovala v bodech, takže musela sedět
  // s --pas a --zaklad ve fragmentu. Linka je od sloučení obrazovek táž
  // součástka jako ryska průměru na Cash (.graf .ref v etalon.css): měří
  // se procentem vlastní výšky, tedy plochy pásu, a modul žádnou výšku
  // v bodech nezná. Bez toho by se graf nemohl přepínat podle šířky
  // dráhy, protože pás se s ní mění.

  // Kolik položek pipeline se vypíše. Paušál z péče se rozpadá na dvanáct
  // měsíčních plateb, takže bez stropu by seznam přerostl obrazovku a
  // zbytek výhledu by spadl pod okraj.
  var STROP = 8;

  // ============================================================
  // DROBNOSTI
  // ============================================================

  function q(el, klic) { return el.querySelector('[data-p="' + klic + '"]'); }

  /** Zápis textu jen tehdy, když se opravdu liší. Kresli běží při každé
      změně dat a zbytečný zápis by rozhýbal přechody, které se hýbat
      nemají. */
  function pis(el, klic, text) {
    var x = q(el, klic);
    if (x && x.textContent !== text) x.textContent = text;
    return x;
  }

  function ukaz(el, klic, stav) {
    var x = q(el, klic);
    if (x) x.hidden = !stav;
    return x;
  }

  /** Číslo se nepřepisuje, ale přestaví: dosedne jen ta část zápisu,
      která se opravdu změnila, a podle toho, jestli hodnota roste nebo
      klesá. Číslo, které zůstalo, se nehne, a to je tady důležitější než
      pohyb sám: kresli běží při každé změně dat. */
  function pisCislo(el, klic, text) {
    var x = q(el, klic);
    if (x) P.zmena(x, text);
    return x;
  }

  // ============================================================
  // POHYB OBRAZOVKY
  //
  // Dvě věci, které CSS samo nespustí: rozjezd ukazatele při příchodu
  // a přírůstek v seznamu, který se skládá jedním zápisem.
  // ============================================================

  /** Co se má rozjet, až obrazovka dosedne, ne při každém překreslení.
      Rám kreslí a příchod obrazovky pouští hned za kreslením, takže se
      v kresli() o něm ještě neví. Fronta mikroúloh se vyprázdní na konci
      téhož kroku, tedy už po příchodu a ještě před vykreslením snímku:
      třída příchodu v tu chvíli na ploše leží a nic mezitím neproblikne. */
  function priPrichodu(el, co) {
    if (!window.Promise) return;
    Promise.resolve().then(function () {
      var plocha = el.querySelector('.stage') || el;
      if (plocha.classList.contains('najezd')) co();
    });
  }

  /** Postaví prvek na začátek dráhy a hned ho pustí na hodnotu, kterou už
      má zapsanou. Skok na začátek nesmí být vidět, proto se dělá bez
      přechodu a s vynuceným přepočtem mezi tím. Dojezd si drží styl
      prvku, tady se ukazatel jen vrátí na začátek dráhy. */
  function rozjedZe(x, vlastnost, zacatek) {
    if (!x || P.bezPohybu()) return;
    var cil = x.style[vlastnost];
    if (!cil) return;
    x.style.transition = 'none';
    x.style[vlastnost] = zacatek;
    void x.offsetHeight;
    x.style.transition = '';
    x.style[vlastnost] = cil;
  }

  // Kolik řádků smí přibýt po jednom. Když se seznam vymění celý, není to
  // přírůstek, ale jiný obsah, a ten přijíždí jako deska, viz najezd().
  var PRIRUSTKU = 3;

  /** Seznam, který ví, co v něm přibylo. Skládá se pořád jedním zápisem,
      protože přepis naslepo by shodil stisk pod prstem, ale k zápisu si
      drží klíče řádků. Co v seznamu od minule není, se do něj zasune;
      co v něm bylo, stojí. */
  function seznam(host, radky) {
    if (!host) return;
    var kod = radky.map(function (r) { return r.kod; }).join('');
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

  /** Nová položka se do seznamu zasune shora. Třídu si nasazuje modul,
      takže si ji taky musí sundat, jinak by na řádku zůstala ležet
      výplň animace a příští přírůstek by se nespustil. */
  function zasun(radek) {
    if (!radek || P.bezPohybu()) return;
    radek.classList.add('prirustek');
    setTimeout(function () { radek.classList.remove('prirustek'); }, 380);
  }

  /** Jména zakázek a klientů píše uživatel, do značek se nesmí dostat
      syrová. */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function cislo(n) { return D.cislo(n || 0); }
  function kc(n) { return cislo(n) + ' Kč'; }

  // Vlastní kusy() a tydny() odsud odešly 21. srpna. Množné číslo drží
  // D.kusy z data.js a angličtina má dva tvary, ne tři, takže by tady
  // stálo jedno z devatenácti opsaných pravidel pro jednu věc
  // (docs/21-slovnik.md, oddíl Množné číslo).

  function datumDne(d) { return d ? D.datum(D.den(d)) : ''; }

  // ============================================================
  // RUNWAY
  //
  // Tři stavy a všechny tři jsou normální provoz:
  //   číslo     runway v týdnech a datum hned u něj
  //   přes rok  peníze do dvanácti měsíců nedojdou, číslo by lhalo
  //   výzva     není zůstatek, runway se spočítat nedá
  // ============================================================

  function kresliRunway(el, v) {
    ukaz(el, 'vyzva', !v.maZustatek);
    ukaz(el, 'runway', v.maZustatek);
    if (!v.maZustatek) return;

    var znamo = v.runwayTydnu !== null;
    ukaz(el, 'cislo', znamo);
    ukaz(el, 'prekrok', !znamo);

    // Simulace jde na dvanáct měsíců. Dál appka nevidí, tak se místo
    // vymyšleného čísla ukáže slovo. Věta pod ním je ve fragmentu, tady
    // není co dopisovat.
    if (!znamo) return;

    // Datum se čte rychleji než poměr, tak stojí hned u čísla.
    P.odometr(q(el, 'tydnu'), String(v.runwayTydnu));
    // Jednotka stojí vedle číslice, takže se píše bez čísla: D.kusy vrací
    // i počet, a "14 14 weeks" by byla hloupost. Bere se z něj jenom tvar.
    pis(el, 'jednotka', v.runwayTydnu === 1 ? 'week' : 'weeks');
    pis(el, 'doKdy', 'until ' + datumDne(v.doKdy));
    kresliPruh(el, v.runwayTydnu);
  }

  /* Obzor simulace. Dvanáct měsíců, tedy 52 týdnů, a dál appka nevidí:
     runwayTydnu je nad tím null a na desce místo čísla stojí slovo.
     Táž hodnota drží OBZOR v 85-scenarios.js, protože obě obrazovky měří
     touž stupnicí; kdo mění jednu, ať mění obojí. */
  var OBZOR = 52;

  /** Pruh pod hlavním číslem. Číslo říká čtrnáct týdnů, pruh říká, že je
      to čtvrtina obzoru: bez měřítka se čtrnáct nedá přečíst jako moc
      nebo málo.

      BARVA SE ZAPÍNÁ AŽ POD ČTVRTINOU. Runway kratší než tři měsíce je
      to, kvůli čemu se rozhoduje, delší je běžný provoz. Pruh, který
      svítí pořád, neznamená nic. */
  function kresliPruh(el, tydnu) {
    var blok = q(el, 'pruhBlok');
    if (!blok) return;
    var podil = Math.max(0, Math.min(100, Math.round((tydnu || 0) / OBZOR * 100)));
    pis(el, 'pruhPopis', tydnu + ' of ' + OBZOR + ' weeks');
    var pruh = q(el, 'pruh');
    if (!pruh) return;
    var dil = pruh.querySelector('.dil');
    if (dil) dil.style.setProperty('--hodnota', podil + '%');
    pruh.classList.toggle('pozor', podil < 25);
  }

  function kresliStaty(el, v) {
    var jiste = cislo(v.jisteCelkem);
    var vazene = cislo(v.vazeneCelkem);
    var odtok = cislo(v.odtok.celkem);
    // Tři čísla, která se hýbou samostatně. Zaplacená faktura zvedne jisté
    // a pipeline ubere, takže každé z nich dosedne svým směrem.
    pisCislo(el, 'jiste', jiste);
    pisCislo(el, 'vazene', vazene);
    pisCislo(el, 'odtok', odtok);

    // Zmenšování tisku nad milion odešlo. Tři čísla stojí od sloučení
    // obrazovek ve svislé dráze (.stats.sloupec), tedy každé přes celou
    // šířku boku: 270 bodů unese osmimístnou částku v T3 i s popiskem,
    // kdežto vodorovně měla dvojice devadesát bodů a musela se srážet.

    // Kolik z očekávaných peněz nikdo neslíbil. Jisté a vážené stály do
    // 20. srpna jako dvě čísla vedle sebe a poměr se z nich musel počítat
    // okem; pruh ho ukáže. Když nečeká nic, blok zmizí celý: nula ku nule
    // není nula procent, to je otázka bez odpovědi.
    var soucet = (v.jisteCelkem || 0) + (v.vazeneCelkem || 0);
    ukaz(el, 'vahaBlok', soucet > 0);
    if (soucet > 0) {
      var podil = Math.round((v.vazeneCelkem || 0) / soucet * 100);
      pis(el, 'vahaPodil', podil + ' %');
      var dil = q(el, 'vahaDil');
      if (dil) dil.style.setProperty('--hodnota', podil + '%');
    }
  }

  /** Z čeho se skládá odtok. Runway je zůstatek dělený odtokem, takže
      je tohle jmenovatel hlavního čísla rozepsaný na tři položky.
      Nepočítá se tu nic: odtok() v data.js vrací provoz, odběr i daň
      hotové a tenhle blok je jen kreslí.

      Proč to má smysl v boku: odtok byl do 21. srpna jedno číslo v
      legendě grafu, se kterým se nedalo nic dělat. Každá z těch tří
      položek se přitom ovládá jinde (provoz v nákladech, odběr a daň
      v Settings), takže rozpad je první krok k tomu s odtokem pohnout. */
  function kresliOdtok(el, v) {
    pisCislo(el, 'rwProvoz', cislo(v.odtok.provoz));
    pisCislo(el, 'rwOdber', cislo(v.odtok.odber));
    pisCislo(el, 'rwDan', cislo(v.odtok.dan));
  }

  // ============================================================
  // PŘEDPOVĚĎ ZŮSTATKU
  //
  // Slib plánu (docs/20-upgrade.md, agent C2: "graf předpovědi z B2").
  // Hlavní číslo desky je runway, tedy den, kdy účet protne nulu; tohle
  // je totéž číslo nakreslené: hromádka peněz, která se měsíc po měsíci
  // ztenčuje, až dosedne na základnu.
  //
  // KRESLÍ HO KNIHOVNA, ne tenhle modul. plocha() z preview/kresba.js,
  // tedy táž cesta, jakou od 21. srpna jede mřížka příspěvků přes
  // hustota() (72-github.js): modul podá řadu čísel a odnese si hotové
  // SVG. Co z toho appka má, je bublina s hodnotou, která jede na dotyk
  // i myší; ruční značky ve fragmentu ji mít nemůžou, protože nativní
  // title se na dotykovém displeji neukáže nikdy.
  //
  // PROČ PLOCHA A NE ČÁRA. Zůstatek je STAV, ne dvanáct samostatných
  // částek: plocha pod čárou JE ta hromádka peněz a to, že se ztenčuje
  // do ničeho, je celá odpověď obrazovky. Čára by řekla totéž o průběhu,
  // ale ne o množství, a runway se čte jako množství. Recharts to dělí
  // stejně: Area na stav, Line na změnu.
  //
  // PROČ SLOUPCE NÍŽ ZŮSTÁVAJÍ SLOUPCI. Neměří totéž. Pás měří měsíční
  // příjem proti odtoku, každý sloupec má dva díly (jisté a vážené)
  // a jeden z nich navíc díru do výše linky, což je podle hlavičky
  // fragmentu "celý smysl obrazovky". Kresba sloupcový typ nemá; přepsat
  // pás na čáru by ty tři věci ztratilo, a graf, který přijde o svoje
  // sdělení, není napojený na knihovnu, je zmrzačený.
  //
  // POD NULOU SE NEKRESLÍ a je to obhajitelné, ne jen dané knihovnou.
  // radaBodu() z 05-graf.js ořezává zápor na základnu (Math.max(0, ...)),
  // takže záporný zůstatek leží na základně a hloubka díry z kresby
  // vidět není. Kdyby ji stupnice pojala, stálo by to celý graf:
  // změřeno na zkušební databázi se zůstatkem 120 000, kde simulace
  // končí na -382 608 Kč. Stupnice od -400 000 do 120 000 by nechala
  // skutečným penězům 23 procent výšky a 77 procent by patřilo dluhu,
  // který nikdo nedluží; simulace jen dvanáctkrát odečte odtok od účtu,
  // se kterým se dávno něco stalo. Rozlišení patří tam, kde se dá
  // jednat, tedy nad nulu.
  //
  // Ztráta údaje to není: bublina ukazuje SKUTEČNÉ číslo včetně minusu,
  // protože si ho bere z hodnoty a ne z výšky (změřeno: "Nov, -6 736 Kč"
  // až "Jul, -382 608 Kč"), a o kolik chybí v prvním děravém měsíci
  // stojí slovy v hlášce pod pásem (data-p="dira").
  //
  // ŘADA ZAČÍNÁ NA KONCI PRVNÍHO MĚSÍCE, ne dneškem. Dnešní zůstatek
  // stojí číslem v hlavičce boku, protože jako třináctý bod by roztáhl
  // stupnici: 120 000 posune hezky() ze 100 000 na 200 000 a křivka by
  // klesla na 60 procent výšky kvůli jednomu bodu navíc.
  // ============================================================

  function kresliZustatek(el, v) {
    // Bez zůstatku vrací simulace v každém měsíci null a graf by neměl
    // z čeho vyjít. Prázdný stav kresby by tu byl druhý na jedné
    // obrazovce: nad ním už stojí výzva doplnit zůstatek a ta říká totéž,
    // jen s tlačítkem. Proto zmizí celý bok.
    ukaz(el, 'rwZustatek', v.maZustatek);
    if (!v.maZustatek) return;

    // Kolik je na účtu dneska. Runway je tohle číslo dělené odtokem
    // a na desce do téhle chvíle nestálo nikde, ačkoliv je to čitatel
    // hlavního čísla. Křivka z něj vychází, takže patří k ní.
    //
    // Píše se pis(), ne pisCislo(): odometr přestavuje ČÍSLO a tady je
    // před číslem slovo, takže by se překlápěly i písmena. Táž volba,
    // jakou má "9 items" v hlavičce pipeline a "3 findings" u auditu.
    pis(el, 'zustatekDnes', 'Today ' + kc(D.db.nastaveni.zustatek));

    var host = q(el, 'zustatekGraf');
    var K = window.Etalon.kresba;
    // Kresba je volitelná vrstva sestavení (build.py dovoluje prázdný
    // soubor nářadí), tak se na ni musí zeptat, ne ji předpokládat. Bez
    // ní zůstane hostitel prázdný a zbytek desky stojí dál.
    if (!host || !K || typeof K.plocha !== 'function') return;

    var hodnoty = v.mesice.map(function (m) { return m.zustatek; });

    // Překresluje se jen při změně dat. plocha() staví celé SVG znovu,
    // takže by se při každém kresli() rozjela kresba čáry od začátku
    // a bublina by přišla o uzel, na který právě míří.
    var podpis = hodnoty.join('|');
    if (host.dataset.podpis === podpis) return;
    host.dataset.podpis = podpis;

    K.plocha(host, {
      rady: [{ hodnoty: hodnoty }],
      popisky: v.mesice.map(function (m) { return m.popisek; }),
      // Formát je týž jako u ostatních peněz na desce, tedy i s měnou:
      // dílek osy i bublina mluví o korunách a číslo bez jednotky by
      // v grafu o penězích bylo hádanka.
      format: kc,
      popis: 'Balance month by month, ' + kc(D.db.nastaveni.zustatek) +
        ' today' + (v.doKdy ? ', zero on ' + datumDne(v.doKdy) : ''),
      prazdno: 'No balance yet'
    });
  }

  // ============================================================
  // DVANÁCT SLOUPCŮ
  //
  // Dole nasmlouvané a jisté, nad tím vážená pipeline. Vodorovná linka
  // je odtok za měsíc. Sloupec, který poprvé klesne pod linku, dostane
  // čárkovaný rám do výše linky, plnou tuš popisku a pomalý pulz,
  // protože kvůli němu se sem člověk dívá.
  // ============================================================

  /** První měsíc, kdy příjem nepokryje odtok. Není to totéž co první
      díra: pod linkou se dá chvíli žít ze zůstatku. */
  function prvniPodLinkou(v) {
    for (var i = 0; i < v.mesice.length; i++) {
      if (v.mesice[i].podOdtokem) return i;
    }
    return -1;
  }

  function novySloupec() {
    var bar = document.createElement('div');
    bar.className = 'bar';
    ['chybi', 'vazene', 'jiste'].forEach(function (dil) {
      var i = document.createElement('i');
      i.className = dil;
      bar.appendChild(i);
    });
    bar.appendChild(document.createElement('span'));
    return bar;
  }

  function kresliSloupce(el, v, pod) {
    var host = q(el, 'sloupce');
    // Sloupce se nepřestavují zápisem, ale po dílech. Výška dílu se pak
    // mění přechodem z pohyb.css, tedy hladina stoupá a neskáče, a při
    // příchodu obrazovky sloupce vyrostou ze základny, protože najezd()
    // pustí rozjezd na celou řadu.
    if (!host) return;
    var odtok = v.odtok.celkem;
    // Stupnice se počítá sdíleným nářadím z 05-graf.js. Dřív šla po
    // nejvyšší hodnotu, což znamenalo, že jedna velká zakázka srazila
    // zbytek grafu na nerozeznatelné dvoubodové dlaždice: změřeno,
    // 900 000 proti 60 000 udělalo sloupce 3, 2 a 2 body, takže šedesát
    // tisíc a třicet tisíc vypadaly stejně. Strop teď jde po 95.
    // percentil zaokrouhlený na hezké číslo a hlava, která přeteče, se
    // usekne a přizná.
    //
    // Odtok je v mezi vždycky, jinak by linka utekla z plochy ven.
    var G = window.Etalon.graf;
    var s = G.stupnice(v.mesice.map(function (m) { return m.prijem; }), odtok);
    var nej = s.strop;

    // Šířka kresby se počítá z počtu sloupců, ne z plochy. Runway na
    // tom byl ze všech grafů nejhůř: díl vyplňoval celou pozici a ta
    // brala šířku z flex: 1, takže sloupec měřil 27,17 bodu na 402
    // a 64,17 na 1440, tedy dva a půl krát tolik. Změřeno. Rozměry
    // drží grafy.css, tady se jen řekne, kolik sloupců to je.
    G.osad(host, v.mesice.length);

    // Vrací procenta pásu, ne body. Výšku pásu drží jedině CSS přes
    // --pas, takže se rovnice mezi fragmentem a modulem zrušila. Dřív
    // se rozešly a flex to tiše dorovnal: modul zapsal 50 bodů do pásu
    // vysokého 48 a slíbené minimum přestalo platit.
    function dil(castka) {
      return G.pomer(castka, nej);
    }

    var stavba = host.childElementCount !== v.mesice.length;
    if (stavba) host.textContent = '';

    v.mesice.forEach(function (m, i) {
      var bar = stavba ? null : host.children[i];
      if (!bar) { bar = novySloupec(); host.appendChild(bar); }

      var vazene = dil(m.vazene);
      var jiste = dil(m.jiste);
      bar.children[1].style.height = vazene + '%';
      bar.children[2].style.height = jiste + '%';
      // Chybějící díl se kreslí jen u prvního sloupce pod linkou. U všech
      // by z grafu byla mříž a první pád by v ní zanikl.
      bar.children[0].style.height =
        (i === pod ? dil(odtok - m.prijem) : 0) + '%';

      bar.classList.toggle('dira', i === pod);
      // Prázdný měsíc kreslí stopu, tedy rytinu na základně. Dřív
      // nekreslil nic, takže nad prázdnou appkou zmizelo 11 z 12 sloupců
      // a zbyly popisky, které nad sebou neměly nic. Právě tohle bylo to
      // divné prázdné místo napravo od grafu: pipeline je napravo prázdná
      // vždycky, není to smůla na data.
      bar.classList.toggle('pusto', vazene === 0 && jiste === 0 && i !== pod);
      // Useknutá hlava. Sloupec nad stropem se neškáluje dolů, usekne se
      // a zoubek to přizná.
      bar.classList.toggle('pretekla', G.pretekla(m.prijem, nej));
      // Zaoblená hlava patří hornímu dílu. Když vážený díl chybí, dědí ji
      // jistý, jinak by sloupec končil useknutě.
      bar.classList.toggle('plny', vazene === 0);

      // Popisek jen u čtvrtletí, plus u sloupce s dírou. Dvanáct popisků
      // vedle sebe se na šířku panelu nevejde a slilo by se to v pruh.
      var mesic = m.mesic.getMonth();
      var popisek = (mesic % 3 === 0 || i === pod) ? D.MESICE_3[mesic] : '';
      if (bar.children[3].textContent !== popisek) bar.children[3].textContent = popisek;

      var titulek = m.nazev + ', committed ' + kc(m.jiste) + ', weighted ' + kc(m.vazene);
      if (bar.title !== titulek) bar.title = titulek;
    });

    // Linka odtoku. Měří se od základny stupnice, ne od dna grafu, pod
    // kterým leží ještě popisky měsíců.
    //
    // Je to ryska mezní hodnoty na stupnici, tedy totéž, co dělá rys
    // u budíku: při příchodu vyjede od základny na svou hodnotu a pak už
    // se hýbe, jen když se odtok opravdu změní. Dojezd si drží fragment,
    // tady se ryska jen postaví na začátek dráhy.
    var linka = q(el, 'linka');
    if (linka) {
      linka.style.transform = 'translateY(-' + G.pomer(odtok, nej).toFixed(1) + '%)';
      priPrichodu(el, function () { rozjedZe(linka, 'transform', 'translateY(0%)'); });
    }

    var popis = 'Twelve months ahead, income against burn of ' + kc(odtok) +
      (pod >= 0 ? ', first month below it ' + v.mesice[pod].nazev : ', never below burn');
    if (host.getAttribute('aria-label') !== popis) host.setAttribute('aria-label', popis);
  }

  // ============================================================
  // NEJBLIŽŠÍ DÍRA
  //
  // Jeden řádek a kontrolka. Bez zůstatku se díra počítat nedá, ale
  // měsíc, ve kterém příjem nepokryje odtok, ano, tak se řekne aspoň
  // ten. Vymyšlené číslo tady nesmí padnout ani jednou.
  // ============================================================

  function kresliDiru(el, v, pod) {
    var text;
    var hori;

    if (v.maZustatek && v.prvniDira) {
      text = D.MESICE[v.prvniDira.mesic.getMonth()] + ' is short by ' +
        kc(v.prvniDira.chybi) + '.';
      hori = true;
    } else if (v.maZustatek) {
      text = 'No gap within a year, the balance stays above zero.';
      hori = false;
    } else if (pod >= 0) {
      var m = v.mesice[pod];
      text = m.nazev + ': income falls short of burn by ' + kc(m.odtok - m.prijem) + '.';
      hori = true;
    } else {
      text = 'Every month covers the burn. The gap needs an account balance.';
      hori = false;
    }

    pis(el, 'dira', text);
    // Závažnost místo doutnavky. Kontrolka uměla jen svítit a nesvítit,
    // hláška řekne totéž barvou i znakem, a hlavně to jde přečíst i bez
    // rozeznávání barev. Díra je varování, protože peníze dojdou;
    // nedostatek díry je úspěch, ne ticho.
    var stav = q(el, 'diraStav');
    if (stav) {
      stav.classList.toggle('varovani', hori);
      stav.classList.toggle('uspech', !hori);
    }
    pis(el, 'diraZnak', hori ? '!' : '+');
  }

  // ============================================================
  // PIPELINE PO POLOŽKÁCH
  //
  // Seřazené podle očekávaného dne platby, tedy podle toho, kdy peníze
  // opravdu přistanou, ne podle termínu. U nejisté položky stojí pod
  // částkou váha v procentech, u jisté ne: sto procent je šum.
  // ============================================================

  /** Kam řádek vede. Zakázka má vlastní id, faktura ho nese přes platbu
      a paušál má za id ještě pořadí měsíce, protože jich je dvanáct.
      Když zakázka není, řádek se neproklikne, jinak by odkaz vedl na
      prázdný detail. */
  function kamVede(x) {
    var id = null;
    if (x.druh === 'zakazka') id = x.id;
    else if (x.druh === 'pausal') id = String(x.id).split('-')[0];
    else {
      var p = D.db.platby.filter(function (y) { return y.id === x.id; })[0];
      id = p ? p.zakazka : null;
    }
    return (id && D.zakazka(id)) ? id : null;
  }

  function polozka(x) {
    var kam = kamVede(x);
    var pod = [x.klient, x.faze, datumDne(x.kdy)].filter(function (s) {
      return !!s;
    }).join(', ');
    // Řádek seznamu z knihovny. Pod částkou stojí štítek: u jisté položky
    // říká, že jsou ty peníze sjednané, u nejisté váhu fáze v procentech.
    // Do 20. srpna to byl potlačený podřádek u jistých položek prázdný,
    // takže se dvě různé jistoty kreslily stejně.
    var stitek = x.jiste
      ? '<span class="q-chip mala uspech prijel">committed</span>'
      : '<span class="q-chip mala prijel">' + Math.round(x.vaha * 100) + ' %</span>';
    var znacka = kam ? 'button' : 'div';
    return '<' + znacka + ' class="q-polozka' + (kam ? ' klik' : '') + '"' +
      (kam ? ' data-go="zakazka" data-id="' + esc(kam) + '"' : '') + '>' +
      '<span class="telo"><span class="nazev">' + esc(x.nazev) + '</span>' +
      '<span class="druhy">' + esc(pod) + '</span></span>' +
      '<span class="akce">' + cislo(x.vazene) + stitek + '</span></' + znacka + '>';
  }

  /** Zbytek pod stropem. Neschovává se mlčky, protože ty peníze v grafu
      výš započítané jsou. */
  function zbytek(polozky) {
    var soucet = polozky.reduce(function (a, x) { return a + x.vazene; }, 0);
    return '<div class="q-polozka muted">' +
      '<span class="telo"><span class="nazev">Further into the year</span>' +
      '<span class="druhy">' + D.kusy(polozky.length, 'item') +
      ', counted in the chart</span></span>' +
      '<span class="akce">' + cislo(soucet) + '</span></div>';
  }

  function kresliPipeline(el, v) {
    var polozky = v.pipeline;
    pis(el, 'pocet', D.kusy(polozky.length, 'item'));
    ukaz(el, 'prazdno', polozky.length === 0);

    // Klíč je druh a id, ne pořadí. Podle něj se pozná, co v seznamu
    // opravdu přibylo: zaplacená faktura zmizí a položky se posunou, ale
    // zasunout se má jen ta jedna, která je nová.
    var radky = polozky.slice(0, STROP).map(function (x) {
      return { klic: x.druh + ':' + x.id, kod: polozka(x) };
    });
    if (polozky.length > STROP) {
      radky.push({ klic: 'zbytek', kod: zbytek(polozky.slice(STROP)) });
    }
    seznam(q(el, 'pipeline'), radky);
  }

  /** Odkud je váha. Když je vlastní, řekne se z čeho, když není, řekne
      se, že je cizí. Bez toho si člověk do výhledu lže směrem nahoru,
      a to je nejhorší chyba, jakou tahle obrazovka umí udělat.
      Poctivě jde měřit jediná fáze, nabídka: u ní se zapisuje i to,
      co nevyšlo. */
  function puvodVah(v) {
    var n = D.konverze()[2];
    var veta = n.vlastni
      ? 'The proposal weight ' + Math.round(n.vaha * 100) + ' % is yours, from ' +
        D.kusy(n.vzorek, 'answered proposal') +
        '. Inquiry and call run on an outside estimate.'
      : 'Phase weights are an outside estimate, not your numbers.';

    var dz = v.dobaDoZaplaceni;
    veta += dz.vzorek
      ? ' Payment day is the due date plus ' + D.dnu(dz.dnu) + ', median of ' +
        D.kusy(dz.vzorek, 'invoice') + '.'
      : ' Payment day is the due date plus 14 days, no sample of your own yet.';
    return veta;
  }

  window.Etalon.obrazovky = window.Etalon.obrazovky || {};

  window.Etalon.obrazovky.vyhled = {

    kresli: function (el) {
      var v = D.vyhled();
      var pod = prvniPodLinkou(v);

      kresliRunway(el, v);
      kresliZustatek(el, v);
      kresliStaty(el, v);
      kresliOdtok(el, v);
      kresliSloupce(el, v, pod);
      kresliDiru(el, v, pod);
      kresliPipeline(el, v);
      pis(el, 'puvod', puvodVah(v));

      // Oddíl Audit si kreslí Audit sám, viz 80-revize.js. Runway o něm
      // nemusí vědět nic než to, že se má zeptat, a bez nálezů si oddíl
      // uklidí sám. Do sloučení obrazovek tu stála rytá řádka, která na
      // Audit odkazovala jako na obrazovku; obrazovka zanikla a je z ní
      // oddíl na téhle desce.
      if (window.Etalon.audit) window.Etalon.audit.kresli(el);
    },

    sestav: function (el) {
      if (window.Etalon.audit) window.Etalon.audit.sestav(el);
    }
  };
})();
