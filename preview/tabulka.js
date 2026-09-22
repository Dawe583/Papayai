/* ============================================================
   Etalon, model tabulky.

   Přepis MODELU z TanStack Table (@tanstack/table-core 9.2.4), ne opis
   kódu. Balíček je headless, tedy sám nic nekreslí, ale je psaný pro
   React a pro sestavovací řetězec; Papayai je jeden soubor bez Reactu
   (docs/20-upgrade.md, rozhodnutí 2). Přebírá se tedy to, co se z
   obrázku opsat nedá: pořadí kroků a hraniční případy. Balíček se
   stáhl do scratchpadu (npm pack) a v repozitáři z něj neleží ani jeden
   soubor, což je zákaz z téhož rozhodnutí.

   VANILLA API VERZE 9. Ověřeno na rozbaleném balíčku 9.2.4 (září 2026):
   tabulka se skládá voláním constructTable({ features, columns, data }),
   kde features = tableFeatures({ coreReactivityFeature:
   storeReactivityBindings(), ... }). Každá schopnost se registruje
   zvlášť (rowSortingFeature plus sortedRowModel z createSortedRowModel,
   rowPaginationFeature plus paginatedRowModel, columnFilteringFeature
   plus filteredRowModel); jádrový model řádků je automaticky a staré
   getCoreRowModel z verze 8 už v API není. Stav drží atomy TanStack
   Store a vanilla kód se překresluje odběrem table.store. Tenhle soubor
   tuhle kostru nepotřebuje celou: stav drží datová vrstva appky a odběr
   řeší moduly, takže se přebírá jen sémantika řazení, filtru
   a stránkování, ne reaktivní obal kolem nich.

   ODKUD KTERÉ CHOVÁNÍ JE. Čísla řádků jsou z rozbaleného balíčku 9.2.4:

     tři stavy řazení        rowSortingFeature.utils.js:230
                             (column_getNextSortingOrder)
     kterým směrem se začne  tamtéž :216 a :121 (column_getFirstSortDir,
                             column_getAutoSortDir)
     která porovnávačka      tamtéž :77 (column_getAutoSortFn)
     přirozené řazení textu  sortFns.js:111 (compareAlphanumeric),
                             tedy 006 před 010 a ne obráceně
     prázdný filtr se sundá  filterFns.js, autoRemove u includesString
     stránkování             createPaginatedRowModel.js:37, řez pole
     návrat na první stranu  rowPaginationFeature.utils.js:35
                             (table_autoResetPageIndex)

   CO SE VĚDOMĚ NEPŘEBÍRÁ. Řazení podle víc sloupců naráz (multi sort),
   seskupení, rozbalovací podřádky, výběr řádků, přeskupování a tažení
   sloupců. Tabulka v telefonu široká 370 bodů má tři sloupce a druhý
   klíč řazení v ní nikdo nepřečte; přebrat model kvůli tomu, že ho
   balíček má, by znamenalo udržovat kód, který appka nezavolá.

   ============================================================
   PROČ JE TO TADY A NE V MODULU

   Rozdělovník si tabulku kreslil ručně a nebyl v tom sám: každá
   obrazovka, která má seznam s víc než jedním údajem na řádek, si
   znovu psala hlavičku, řazení i pád na úzkou desku. Tenhle soubor to
   dělá jednou pro všechny. Kresbu k němu drží preview/tabulka.css.

   ============================================================
   PÁD NA SEZNAM, A PROČ HLÍDÁ POČET ŘÁDKŮ

   Pod prahem šířky (výchozí PRAH bodů) se z řádku stane dvouřádková
   položka seznamu. Není to volba vzhledu, je to jediný způsob, jak se
   čtyři sloupce vejdou na telefon.

   Brána preview/shoda.js počítá součástky každého druhu na telefonu
   a na stole a hlásí každý rozdíl. Značka tr i třída .q-polozka jsou
   v ní v témže druhu "řádky seznamu", takže tabulka a seznam se smějí
   lišit tvarem, ale ne POČTEM. Proto:

     1. hlavička je řádek i v seznamu. Na stole je to tr v thead,
        v seznamu .q-polozka s tlačítky řazení. Kdyby se v seznamu
        zahodila, měl by telefon o řádek míň.
     2. každá buňka se kreslí v obou režimech. Mění se jen kam padne:
        hlavní sloupec na první řádek položky, ostatní na druhý,
        označené doprava. Kdyby se sloupec na telefonu zahodil, zmizel
        by s ním i štítek nebo tlačítko, které v něm kreslí modul.
     3. nářadí nad tabulkou a patička pod ní mají v obou režimech TÁŽ
        značky. Filtr i stránkování jsou proto mimo okno tabulky.

   Tvar se přitom neposuzuje: podpis prvku je značka plus první třída,
   takže TR.tb-radek a DIV.q-polozka se nespárují a shoda.js je
   porovnávat nebude. To je záměr, ne díra: dvouřádková položka je vyšší
   než řádek tabulky a nikdy nebude jinak.

   ============================================================
   POHYB

   Řazení není překreslení, je to přesun řádku. Řádky se před zápisem
   změří, po zápisu znovu, a ten, který se posunul, se nejdřív vrátí
   posunem na staré místo a pak se pustí. Je to technika FLIP a je to
   jediný způsob, jak se dá přesun ukázat, když se obsah skládá do
   řetězce a zapisuje naráz.

   Buňka, které se změnila hodnota, se prosvětlí. Kresba obojího leží
   v tabulka.css, tady se jen nasazují třídy.

   Systémové snížení pohybu se vědomě ignoruje, viz docs/03-design.md,
   Přístupnost bod 4. V tomhle souboru proto není ani jeden dotaz na
   prefers-reduced-motion.

   ============================================================
   JAK SE TO VOLÁ

     var t = window.Etalon.tabulka.sestav(host, volby);

   host je prvek, do kterého se tabulka kreslí. Volání je idempotentní:
   druhé sestavení nad týmž hostem najde ovladač z prvního, převezme
   nové volby i data a překreslí, takže se řazení ani strana neztratí.
   Modul ho proto smí volat rovnou v kresli(), kde běží při každé změně
   dat.

   volby:
     sloupce   pole definic sloupce, viz níž. Povinné.
     data      pole řádků, cokoliv. Povinné.
     klic      fn(radek, i) vrátí identitu řádku. Podle ní se pozná, že
               je to týž řádek na jiném místě (přesun) a že se mu
               změnila buňka (prosvětlení). Výchozí je pořadí, což
               přesun ani prosvětlení nepozná, tak se vyplatí ji dát.
     odkaz     fn(radek) vrátí { kam, id, popis } a celý řádek se stane
               cílem. kam a id jsou data-go a data-id, tedy táž cesta,
               jakou chodí zbytek appky.
     klik      fn(radek, udalost) místo odkazu, když cíl není obrazovka.
     strana    kolik řádků unese strana. 0 vypne stránkování. Výchozí 0.
     prah      pod kolika body šířky hostitele spadne tabulka na seznam.
               Výchozí PRAH.
     popis     aria-label tabulky, tedy čeho je to seznam.
     prazdno   věta, když nejsou žádná data.
     prazdnoFiltr  věta, když filtr nic nenašel.
     pocet     kreslit v patičce, kolik je řádků. Výchozí true.

   definice sloupce:
     klic        klíč do řádku a zároveň id sloupce. Povinné.
     popisek     co stojí v hlavičce.
     hodnota     fn(radek) vrátí hodnotu. Výchozí radek[klic].
     text        fn(hodnota, radek) vrátí holý text. Výchozí String().
     bunka       fn(hodnota, radek) vrátí ZNAČKY buňky. Kdo ji píše,
                 escapuje si sám, protože jinak by se do ní nedala
                 vložit ani jedna značka.
     zarovnani   'vlevo' (výchozí) nebo 'vpravo'. Vpravo znamená taky
                 tabular-nums, tedy číslice pod sebou.
     radit       true (výchozí, vybere se sama), false, 'text',
                 'alfanumericky', 'cislo', 'datum', nebo fn(a, b).
     prvni       'asc' nebo 'desc', kterým směrem se začne. Výchozí se
                 pozná z hodnot: text vzestupně, číslo sestupně.
     filtr       false (výchozí), true, 'obsahuje', 'zacina', 'rovna',
                 nebo fn(hodnota, dotaz, radek).
     filtrPopisek  popisek filtračního pole.
     vSeznamu    'hlavni', 'druhy' (výchozí) nebo 'akce'. Kam buňka
                 padne pod prahem. Hlavní je první sloupec, když to
                 neurčí nikdo.
     sirka       šířka sloupce na stole, třeba '38%'.

   ovladač:
     t.data(radky)   vymění data a překreslí
     t.kresli()      překreslí
     t.stav()        { razeni, filtry, strana, stran, radku, rezim }
     t.nastav(stav)  obnoví řazení, filtr a stranu
     t.zrus()        odpojí posluchače, vyprázdní hostitele

   ============================================================
   HOSTITEL

   Ve fragmentu obrazovky stačí prázdný blok se dvěma značkami:

     <div class="tabulka" data-p="tabulka"></div>

   Třída tabulka není kresba, je to hák do app.css: bez ní dostane blok
   v ploše strop --celo (564 bodů) a v obyčejné dráze 444, s ní se
   roztáhne přes všechny sloupce desky (app.css, oddíl "Široký obsah").
   Změřeno na 1440: bez třídy 444 bodů, tedy pod prahem, takže by
   tabulka spadla na seznam i na stole; s třídou 1112.

   GALERIE JE JINÝ PŘÍPAD. nahled/index.html kreslí fragmenty BEZ
   modulů, takže v ní model nikdo nespustí a prázdný blok by zůstal
   prázdný. Do fragmentu proto patří statický výpis, tedy návrhová
   pravda pro rámeček 302 na 648, a ten je v režimu seznam. Model ho
   v appce přepíše prvním sestavením. Tvar výpisu je doslova tenhle:

     <div class="tabulka" data-p="tabulka">
       <div class="tb" data-rezim="seznam">
         <div class="tb-okno">
           <div class="q-polozka tb-hlavicka">
             <span class="tb-radice">
               <button type="button" class="tb-radit" aria-label="Work, not sorted"
                       >Work<span class="sip" aria-hidden="true">&uarr;</span></button>
               <button type="button" class="tb-radit" aria-label="Owner, not sorted"
                       >Owner<span class="sip" aria-hidden="true">&uarr;</span></button>
             </span>
           </div>
           <div class="q-seznam tb-seznam" role="list" aria-label="Roster">
             <div class="q-polozka tb-polozka" role="listitem">
               <span class="telo">
                 <span class="tb-hlavni"><a class="tb-cil" href="#" data-go="zakazka"
                       data-id="z006" aria-label="006 Job 006">006 Job 006</a></span>
                 <span class="druhy"><span class="tb-kus">David</span></span>
               </span>
               <span class="akce"><span class="tb-akce-kus"
                     ><span class="q-chip mala pozor">urgent</span></span></span>
             </div>
           </div>
         </div>
         <div class="tb-paticka"><span class="lbl tb-pocet">1 row</span></div>
       </div>
     </div>

   ============================================================
   UKÁZKA, tedy co má napsat modul

   Vzorník v knihovna.html tuhle rodinu nemá a mít nemá: model se
   nekreslí bez dat a vzorník data nemá. Ukázka proto stojí tady.

     var T = window.Etalon.tabulka;

     O.board = {
       sestav: function (el) { },

       kresli: function (el) {
         var r = D.rozdelovnik();
         T.sestav(p(el, 'tabulka'), {
           popis: 'Roster',
           sloupce: [
             { klic: 'nazev', popisek: 'Work', filtr: true,
               vSeznamu: 'hlavni',
               bunka: function (h, radek) {
                 return esc((radek.cislo ? radek.cislo + ' ' : '') + h);
               } },
             { klic: 'kdo', popisek: 'Owner',
               hodnota: function (radek) { return D.jmenoCloveka(radek.kdo); } },
             { klic: 'stav', popisek: 'State', vSeznamu: 'akce', radit: false,
               bunka: function (h) {
                 return '<span class="q-chip mala' + barva(h) + '">' + esc(h) + '</span>';
               } }
           ],
           data: r.radky,
           klic: function (radek) { return radek.druh + radek.id; },
           odkaz: function (radek) {
             return { kam: radek.druh === 'slib' ? 'sliby' : 'zakazka',
                      id: radek.id, popis: radek.nazev };
           },
           strana: 12,
           prazdno: 'Nothing to hand out yet'
         });
       }
     };

   Co si z toho vzít:

     kresli() volá sestav() POKAŽDÉ. Druhé volání najde ovladač z
     prvního, takže se řazení, filtr ani strana neztratí a nová data se
     jen prolnou; buňka, které se změnila hodnota, se prosvětlí.

     bunka() vrací ZNAČKY, takže si escapuje sama. Kdo vrací holý text,
     ji nepíše vůbec a nechá výchozí, ta escapuje za něj.

     vSeznamu určuje jen to, kam buňka padne pod prahem. Nekreslí se
     jinak a nezmizí: hlavní jde na první řádek položky, akce doprava,
     zbytek na druhý řádek za tečku.

   ============================================================
   KLÁVESNICE

   Hlavička i stránkování jsou tlačítka, takže Enter a mezerník
   obslouží prohlížeč sám. Šipky vlevo a vpravo přejíždějí mezi
   hlavičkami, Home a End na kraje. Ty se musí zastavit, protože rám
   appky má na týchž šipkách přepínání obrazovek (app.js) a tabulka,
   ve které šipka odskočí na jinou obrazovku, se klávesnicí ovládat
   nedá.

   Po překreslení se zaostření vrací tam, odkud odešlo: kdo seřadil
   klávesnicí, stojí zase na téže hlavičce a odečítač mu z jejího
   aria-label přečte nový stav.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  // ============================================================
  // DOBY A MEZE
  //
  // Přesun i prosvětlení jsou pod stropem doktríny (420 ms). Čísla
  // stojí i v tabulka.css a musí si odpovídat: skript podle nich uklízí
  // třídy, styl podle nich kreslí. Kdo je změní, změní je na obou
  // místech.
  // ============================================================

  var T_PRESUN = 240;
  var T_PROSVIT = 380;
  /* Příchod je lamela 280 ms plus pět kroků po 32 ms, tedy 440 ms,
     a to je doba, po které se třída příchodu sundává. Čísla jsou
     tokeny pohyb.css (--t-lamela, --t-radek) a tabulka.css je čte
     odtamtud; tady stojí jen součet, protože časovač token nepřečte. */
  var T_PRICHOD = 480;

  /* Práh pádu na seznam. Není to šířka telefonu, je to šířka, pod
     kterou se tři sloupce a hlavička přestanou dát přečíst. Nejužší
     stolní čelo měří 564 bodů, plocha telefonu 370, takže práh mezi
     nimi rozděluje zařízení a zároveň pošle do seznamu i tabulku
     posazenou do postranní dráhy, která má 270 bodů. */
  var PRAH = 480;

  /* Kolik řádků se ochutná, než se rozhodne, jak se sloupec řadí.
     table-core bere deset (rowSortingFeature.utils.js:79) a je to
     kompromis, ne magie: první řádek může mít prázdnou hodnotu, celé
     pole je zbytečně drahé. */
  var VZOREK = 10;

  // ============================================================
  // NÁŘADÍ
  // ============================================================

  /** Do značek nesmí nic syrového. Jména zakázek a klientů se píšou
      rukou a klient se může jmenovat po značce, kterou vezme prohlížeč
      vážně. Buňka s vlastní kresbou si escapuje sama, viz hlavičku. */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function jeFn(x) { return typeof x === 'function'; }

  function jeDatum(v) {
    return Object.prototype.toString.call(v) === '[object Date]';
  }

  // ============================================================
  // POROVNÁVAČKY
  //
  // Přepis sortFns.js. Všechny vracejí VZESTUPNÉ pořadí; sestupné si
  // vyrobí řazení otočením znaménka, přesně jako to dělá
  // createSortedRowModel.js:73. Kdyby si každá porovnávačka nesla směr
  // sama, měla by appka dvě místa, kde se dá otočit, a otočila by se
  // dvakrát.
  // ============================================================

  function naText(v) {
    if (typeof v === 'number') {
      if (isNaN(v) || v === Infinity || v === -Infinity) return '';
      return String(v);
    }
    return typeof v === 'string' ? v : '';
  }

  function zakladni(a, b) {
    return a === b ? 0 : (a > b ? 1 : -1);
  }

  function jeCifra(kod) { return kod >= 48 && kod <= 57; }

  /** Konec kusu, tedy pokud kus je číslo, tak dokud jsou číslice,
      a pokud text, tak dokud číslice nezačnou. */
  function konecKusu(s, od, cislo) {
    var i = od + 1;
    while (i < s.length && jeCifra(s.charCodeAt(i)) === cislo) i++;
    return i;
  }

  function zbyleKusy(s, od) {
    var n = 0;
    var i = od;
    while (i < s.length) { i = konecKusu(s, i, jeCifra(s.charCodeAt(i))); n++; }
    return n;
  }

  /** Přirozené řazení, compareAlphanumeric ze sortFns.js:110. Text se
      krájí na kusy písmen a kusy číslic a číslice se porovnávají jako
      čísla, takže 006 stojí před 010. Bez toho by se zakázka 010 řadila
      před 006, protože znak 1 je menší než 6, a v seznamu zakázek by to
      byla vada, kterou nikdo nedokáže vysvětlit. */
  function alfanumericky(a, b) {
    var ai = 0;
    var bi = 0;
    while (ai < a.length && bi < b.length) {
      var aCislo = jeCifra(a.charCodeAt(ai));
      var bCislo = jeCifra(b.charCodeAt(bi));
      var ak = konecKusu(a, ai, aCislo);
      var bk = konecKusu(b, bi, bCislo);
      if (!aCislo && !bCislo) {
        var r = zakladni(a.slice(ai, ak), b.slice(bi, bk));
        if (r) return r;
      } else if (aCislo !== bCislo) {
        // Text stojí před číslem, tak to má table-core (:126).
        return aCislo ? 1 : -1;
      } else {
        var na = Number(a.slice(ai, ak));
        var nb = Number(b.slice(bi, bk));
        if (na !== nb) return na < nb ? -1 : 1;
      }
      ai = ak;
      bi = bk;
    }
    return zbyleKusy(a, ai) - zbyleKusy(b, bi);
  }

  var RADIT = {
    text: function (a, b) { return zakladni(naText(a).toLowerCase(), naText(b).toLowerCase()); },
    alfanumericky: function (a, b) { return alfanumericky(naText(a).toLowerCase(), naText(b).toLowerCase()); },
    cislo: function (a, b) { return zakladni(Number(a) || 0, Number(b) || 0); },
    datum: function (a, b) {
      var x = jeDatum(a) ? a.getTime() : Date.parse(a);
      var y = jeDatum(b) ? b.getTime() : Date.parse(b);
      if (isNaN(x) && isNaN(y)) return 0;
      if (isNaN(x)) return 1;
      if (isNaN(y)) return -1;
      return zakladni(x, y);
    },
    zakladni: zakladni
  };

  // ============================================================
  // FILTRY
  //
  // Přepis filterFns.js. Prázdný dotaz filtr SUNDÁ, ne vyprázdní
  // tabulku: balíček tomu říká autoRemove a je to jediné chování, které
  // dává smysl u pole, ze kterého se dá vymazat.
  // ============================================================

  function naDotaz(v) { return String(v === null || v === undefined ? '' : v).toLowerCase(); }

  var FILTRY = {
    obsahuje: function (h, q) { return naDotaz(h).indexOf(naDotaz(q)) >= 0; },
    zacina: function (h, q) { return naDotaz(h).indexOf(naDotaz(q)) === 0; },
    rovna: function (h, q) { return naDotaz(h) === naDotaz(q); }
  };

  // ============================================================
  // SLOUPEC
  // ============================================================

  function hodnota(sl, radek) {
    if (jeFn(sl.hodnota)) return sl.hodnota(radek);
    return radek ? radek[sl.klic] : undefined;
  }

  function text(sl, h, radek) {
    if (jeFn(sl.text)) return String(sl.text(h, radek));
    return h === null || h === undefined ? '' : String(h);
  }

  function bunka(sl, h, radek) {
    if (jeFn(sl.bunka)) return String(sl.bunka(h, radek));
    return esc(text(sl, h, radek));
  }

  function lzeRadit(sl) { return sl.radit !== false; }

  function lzeFiltrovat(sl) { return !!sl.filtr; }

  function filtrFn(sl) {
    if (jeFn(sl.filtr)) return sl.filtr;
    return FILTRY[sl.filtr] || FILTRY.obsahuje;
  }

  /** Která porovnávačka, když ji sloupec neurčil. Přepis
      column_getAutoSortFn (:77): datum vyhrává hned, text s číslicí
      uvnitř se řadí přirozeně, holý text obyčejně, zbytek základně. */
  function autoPorovnani(sl, radky) {
    var jeText = false;
    for (var i = 0; i < radky.length && i < VZOREK; i++) {
      var v = hodnota(sl, radky[i]);
      if (jeDatum(v)) return RADIT.datum;
      if (typeof v === 'string') {
        jeText = true;
        if (/[0-9]+/.test(v) && v.split(/([0-9]+)/).length > 1) return RADIT.alfanumericky;
      }
    }
    return jeText ? RADIT.text : RADIT.zakladni;
  }

  function porovnani(sl, radky) {
    if (jeFn(sl.radit)) return sl.radit;
    if (typeof sl.radit === 'string' && RADIT[sl.radit]) return RADIT[sl.radit];
    return autoPorovnani(sl, radky);
  }

  /** Kterým směrem se u sloupce začíná. Přepis column_getAutoSortDir
      (:121): text vzestupně, protože se hledá od A, číslo sestupně,
      protože se u čísla hledá to největší. */
  function autoSmer(sl, radky) {
    for (var i = 0; i < radky.length && i < VZOREK; i++) {
      var v = hodnota(sl, radky[i]);
      if (v === null || v === undefined) continue;
      return typeof v === 'string' ? 'asc' : 'desc';
    }
    return 'desc';
  }

  function prvniSmer(sl, radky) {
    if (sl.prvni === 'asc' || sl.prvni === 'desc') return sl.prvni;
    return autoSmer(sl, radky);
  }

  /** Tři stavy. Přepis column_getNextSortingOrder (:230): bez řazení
      jde na první směr, první směr se otočí, otočený se sundá. Vrací
      'asc', 'desc' nebo false, tedy bez řazení. */
  function dalsiRazeni(ovl, sl) {
    var prvni = prvniSmer(sl, ovl.radky);
    var ted = ovl.razeni && ovl.razeni.klic === sl.klic
      ? (ovl.razeni.desc ? 'desc' : 'asc') : false;
    if (!ted) return prvni;
    if (ted !== prvni) return false;
    return ted === 'desc' ? 'asc' : 'desc';
  }

  // ============================================================
  // MODEL ŘÁDKŮ
  //
  // Tři kroky za sebou, v tomhle pořadí a ne jiném: filtr, řazení,
  // strana. Je to pořadí z table-core a plyne z něj, že se řadí jen to,
  // co filtrem prošlo, a stránkuje se to, co je seřazené. Kdyby se
  // stránkovalo dřív, seřadila by se jedna strana místo celé tabulky.
  // ============================================================

  function filtrovane(ovl) {
    var radky = ovl.radky;
    ovl.sloupce.forEach(function (sl) {
      if (!lzeFiltrovat(sl)) return;
      var q = ovl.filtry[sl.klic];
      if (q === null || q === undefined || q === '') return;
      var fn = filtrFn(sl);
      radky = radky.filter(function (r) { return !!fn(hodnota(sl, r), q, r); });
    });
    return radky;
  }

  function serazene(ovl, radky) {
    if (!ovl.razeni) return radky;
    var sl = ovl.sloupce.filter(function (x) { return x.klic === ovl.razeni.klic; })[0];
    if (!sl || !lzeRadit(sl)) return radky;
    var fn = porovnani(sl, ovl.radky);
    var znak = ovl.razeni.desc ? -1 : 1;
    // Pořadí se drží ve dvojicích s indexem, protože Array.sort není
    // v každém prohlížeči stabilní a shodné hodnoty by si mezi
    // překresleními přeskakovaly. Řádek, který se nemá hnout, se hýbat
    // nesmí: přesun v tabulce něco znamená.
    return radky.map(function (r, i) { return [r, i]; }).sort(function (a, b) {
      var v = fn(hodnota(sl, a[0]), hodnota(sl, b[0]), a[0], b[0]);
      if (v) return v * znak;
      return a[1] - b[1];
    }).map(function (p) { return p[0]; });
  }

  function stranovane(ovl, radky) {
    if (!ovl.naStranu) return radky;
    var od = ovl.strana * ovl.naStranu;
    return radky.slice(od, od + ovl.naStranu);
  }

  function model(ovl) {
    var po = filtrovane(ovl);
    var stran = ovl.naStranu ? Math.max(1, Math.ceil(po.length / ovl.naStranu)) : 1;
    // Návrat na první stranu, když strana přestala existovat. Přepis
    // table_autoResetPageIndex (:35): filtr, který ubere řádky, nesmí
    // nechat člověka stát nad prázdnou pátou stranou.
    if (ovl.strana > stran - 1) ovl.strana = stran - 1;
    var vse = serazene(ovl, po);
    return { vse: vse, videt: stranovane(ovl, vse), stran: stran, celkem: po.length };
  }

  // ============================================================
  // ZNAČKY
  // ============================================================

  function klicRadku(ovl, radek, i) {
    if (jeFn(ovl.klic)) return String(ovl.klic(radek, i));
    return 'i' + i;
  }

  /** Šipka řazení. Jedna značka pro oba směry, otočí ji tabulka.css:
      dvě různé šipky by při přepnutí zmizely a objevily se, tahle se
      překlopí, a překlopení je pohyb, který říká, co se stalo. */
  var SIPKA = '<span class="sip" aria-hidden="true">&uarr;</span>';

  function popisRazeni(sl, smer) {
    if (!smer) return sl.popisek + ', not sorted';
    return sl.popisek + ', sorted ' + (smer === 'desc' ? 'descending' : 'ascending');
  }

  function smerSloupce(ovl, sl) {
    if (!ovl.razeni || ovl.razeni.klic !== sl.klic) return '';
    return ovl.razeni.desc ? 'desc' : 'asc';
  }

  function ariaSort(smer) {
    if (smer === 'asc') return ' aria-sort="ascending"';
    if (smer === 'desc') return ' aria-sort="descending"';
    // Bez řazení se atribut NEPÍŠE, ani jako "none". Kresba knihovny
    // ztlumuje šipku selektorem th.razeni:not([aria-sort]) a s hodnotou
    // none by svítily všechny šipky naráz.
    return '';
  }

  function hlavaTh(ovl, sl) {
    var sirka = sl.sirka ? ' style="width:' + esc(sl.sirka) + '"' : '';
    var trida = 'tb-hlava-b' + (sl.zarovnani === 'vpravo' ? ' cislo' : '');
    if (!lzeRadit(sl)) {
      return '<th scope="col" class="' + trida + '"' + sirka + '>' + esc(sl.popisek) + '</th>';
    }
    var smer = smerSloupce(ovl, sl);
    return '<th scope="col" class="razeni ' + trida + '"' + ariaSort(smer) + sirka + '>' +
      '<button type="button" class="tb-hlava" data-tb-radit="' + esc(sl.klic) + '"' +
      ' aria-label="' + esc(popisRazeni(sl, smer)) + '">' +
      esc(sl.popisek) + SIPKA + '</button></th>';
  }

  /** Tlačítko řazení v režimu seznam. Jiná první třída než na stole,
      a je to schválně: shoda.js páruje prvky podle podpisu, tedy podle
      značky a první třídy, a hlavička tabulky s tlačítkem v liště
      seznamu jsou dva různé tvary jedné role. Kdyby měly týž podpis,
      brána by porovnávala jejich výšku a hlásila by rozdíl, který tam
      patří. */
  function hlavaTlacitko(ovl, sl) {
    var smer = smerSloupce(ovl, sl);
    return '<button type="button" class="tb-radit' + (smer ? ' je-razeno' : '') + '"' +
      ' data-tb-radit="' + esc(sl.klic) + '"' +
      (smer ? ' data-smer="' + smer + '"' : '') +
      ' aria-label="' + esc(popisRazeni(sl, smer)) + '">' +
      esc(sl.popisek) + SIPKA + '</button>';
  }

  /** Obal buňky, když je řádek cíl. Odkaz nese přístupné jméno řádku
      a jeho ::after v tabulka.css přetáhne přes celý řádek, takže je
      cílem řádek, ne text v něm. Je to jediný způsob, jak mít cíl
      velký jako řádek a přitom nechat tabulku tabulkou: tr s rolí
      tlačítka by z tabulky vypadl a odečítač by přestal číst sloupce. */
  function cil(ovl, radek, obsah) {
    if (!ovl.odkaz && !ovl.klik) return obsah;
    var o = ovl.odkaz ? ovl.odkaz(radek) : null;
    if (!o && !ovl.klik) return obsah;
    o = o || {};
    return '<a class="tb-cil" href="#"' +
      (o.kam ? ' data-go="' + esc(o.kam) + '"' : '') +
      (o.id ? ' data-id="' + esc(o.id) + '"' : '') +
      (ovl.klik ? ' data-tb-klik="1"' : '') +
      (o.popis ? ' aria-label="' + esc(o.popis) + '"' : '') +
      '>' + obsah + '</a>';
  }

  function trida(sl, zmena) {
    var t = [];
    if (sl.zarovnani === 'vpravo') t.push('cislo');
    if (zmena) t.push('tb-prosvit');
    return t.length ? ' class="' + t.join(' ') + '"' : '';
  }

  function kresliTabulku(ovl, m, zmeny) {
    var h = '<table class="q-tabulka tb-mrizka"' +
      (ovl.popis ? ' aria-label="' + esc(ovl.popis) + '"' : '') + '><thead><tr class="tb-hlavicka">';
    ovl.sloupce.forEach(function (sl) { h += hlavaTh(ovl, sl); });
    h += '</tr></thead><tbody>';
    if (!m.videt.length) {
      h += '<tr class="tb-prazdno"><td colspan="' + ovl.sloupce.length + '">' +
        esc(prazdnaVeta(ovl, m)) + '</td></tr>';
    }
    h += teloTabulky(ovl, m, zmeny);
    return h + '</tbody></table>';
  }

  /* Řádky tabulky bez hlavičky a bez obalu. Vydělené z kresliTabulku
     kvůli řazení: při změně aria-sort se přepisuje JEN tělo, aby uzel
     tbody zůstal na místě a P.prerovnej (pohyb.js) měl z čeho počítat
     rozdíl poloh. Kdyby se překreslila celá tabulka, byl by tbody nový
     uzel, staré obdélníky by neměly komu patřit a řádky by na nové
     místo skočily.

     KAŽDÝ ŘÁDEK NESE data-id. Je to klíč, podle kterého P.prerovnej
     páruje řádek před přerovnáním s týmž řádkem po něm (klicPrvku
     v pohyb.js čte data-id, data-go, data-klic, data-i); do vlny 15
     nesl řádek jen data-radek, které klicPrvku nezná, takže by se
     spárovalo nula řádků a všechny by přijely jako nové. */
  function teloTabulky(ovl, m, zmeny) {
    var h = '';
    m.videt.forEach(function (r, i) {
      var k = klicRadku(ovl, r, i);
      h += '<tr class="tb-radek" data-radek="' + esc(k) + '" data-id="' + esc(k) + '">';
      ovl.sloupce.forEach(function (sl) {
        var obsah = bunka(sl, hodnota(sl, r), r);
        if (sl.vSeznamu === 'hlavni') obsah = cil(ovl, r, obsah);
        h += '<td' + trida(sl, zmeny[k] && zmeny[k][sl.klic]) + '>' + obsah + '</td>';
      });
      h += '</tr>';
    });
    return h;
  }

  function kresliSeznam(ovl, m, zmeny) {
    var raditelne = ovl.sloupce.filter(lzeRadit);
    // Hlavička je řádek i tady, viz hlavičku souboru: bez ní by měl
    // telefon o jeden řádek seznamu míň než stůl a shoda.js by to
    // hlásila jako rozdíl počtu. Stojí PŘED seznamem, ne v něm: role
    // list smí obsahovat jenom listitem a lišta tlačítek řazení
    // položka seznamu není. Do počtu se přesto počítá, protože ho drží
    // třída .q-polozka, ne rodič.
    var h = '<div class="q-polozka tb-hlavicka">';
    if (raditelne.length) {
      h += '<span class="tb-radice">';
      raditelne.forEach(function (sl) { h += hlavaTlacitko(ovl, sl); });
      h += '</span>';
    } else {
      h += '<span class="telo"><span class="druhy">' + esc(ovl.popis || '') + '</span></span>';
    }
    h += '</div>';
    h += '<div class="q-seznam tb-seznam" role="list"' +
      (ovl.popis ? ' aria-label="' + esc(ovl.popis) + '"' : '') + '>';
    if (!m.videt.length) {
      h += '<div class="q-polozka tb-prazdno" role="listitem"><span class="telo">' +
        esc(prazdnaVeta(ovl, m)) + '</span></div>';
    }
    m.videt.forEach(function (r, i) {
      var k = klicRadku(ovl, r, i);
      var hlavni = '';
      var druhe = [];
      var akce = '';
      ovl.sloupce.forEach(function (sl) {
        var zm = zmeny[k] && zmeny[k][sl.klic] ? ' tb-prosvit' : '';
        var obsah = bunka(sl, hodnota(sl, r), r);
        if (sl.vSeznamu === 'hlavni') {
          hlavni += '<span class="tb-hlavni' + zm + '">' + cil(ovl, r, obsah) + '</span>';
        } else if (sl.vSeznamu === 'akce') {
          akce += '<span class="tb-akce-kus' + zm + '">' + obsah + '</span>';
        } else if (obsah !== '') {
          druhe.push('<span class="tb-kus' + zm + '">' + obsah + '</span>');
        }
      });
      h += '<div class="q-polozka tb-polozka" role="listitem" data-radek="' + esc(k) + '">' +
        '<span class="telo">' + hlavni +
        (druhe.length ? '<span class="druhy">' +
          druhe.join('<span class="tb-oddel" aria-hidden="true">&middot;</span>') +
          '</span>' : '') +
        '</span>' +
        (akce ? '<span class="akce">' + akce + '</span>' : '') +
        '</div>';
    });
    return h + '</div>';
  }

  function prazdnaVeta(ovl, m) {
    var filtruje = ovl.sloupce.some(function (sl) {
      var q = ovl.filtry[sl.klic];
      return lzeFiltrovat(sl) && q !== null && q !== undefined && q !== '';
    });
    if (filtruje && !m.celkem) return ovl.prazdnoFiltr;
    return ovl.prazdno;
  }

  // ============================================================
  // NÁŘADÍ NAD TABULKOU A PATIČKA POD NÍ
  //
  // Obojí má v obou režimech TÁŽ značky, viz hlavičku souboru. Nářadí
  // se navíc kreslí jen jednou za sestavení: kdyby se překreslovalo
  // s tabulkou, přišlo by psací pole o zaostření i o kurzor při každém
  // úhozu a filtrovat by se nedalo.
  // ============================================================

  function kresliNastroje(ovl) {
    var pole = ovl.sloupce.filter(lzeFiltrovat);
    if (!pole.length) return '';
    var h = '<div class="tb-nastroje">';
    pole.forEach(function (sl) {
      var id = ovl.id + '-f-' + sl.klic;
      var popisek = sl.filtrPopisek || (pole.length === 1 ? 'Filter ' + sl.popisek : sl.popisek);
      h += '<div class="q-pole tb-filtr">' +
        '<input class="q-pole-vstup" type="search" id="' + esc(id) + '"' +
        ' data-tb-filtr="' + esc(sl.klic) + '" placeholder=" "' +
        ' value="' + esc(ovl.filtry[sl.klic] || '') + '">' +
        '<label class="q-pole-popisek" for="' + esc(id) + '">' + esc(popisek) + '</label>' +
        '</div>';
    });
    return h + '</div>';
  }

  /** Kolik řádků. Množné číslo drží data.js (docs/21-slovnik.md) a
      vlastní pravidlo se sem nepíše ani jako záloha: dvě pravidla pro
      jednu věc se rozejdou. Bez data.js zbude holé číslo, což je pravda
      bez slova, ne špatné slovo. */
  function pocetRadku(n) {
    var D = window.Etalon.data;
    return D && D.kusy ? D.kusy(n, 'row') : String(n);
  }

  /** Které strany se ukážou. MUI Pagination: kraje vždycky, okolí
      aktuální, mezi tím výpustka. Devět kulatých tlačítek se na 402
      bodů nevejde a výpustka je levnější než vodorovné rolování. */
  function stranyKolem(ted, stran) {
    var ven = [];
    for (var i = 0; i < stran; i++) {
      if (i === 0 || i === stran - 1 || Math.abs(i - ted) <= 1) ven.push(i);
      else if (ven[ven.length - 1] !== null) ven.push(null);
    }
    return ven;
  }

  function kresliPaticku(ovl, m) {
    var h = '';
    if (ovl.pocet) h += '<span class="lbl tb-pocet">' + esc(pocetRadku(m.celkem)) + '</span>';
    if (ovl.naStranu && m.stran > 1) {
      h += '<nav class="q-strankovani tb-strany" aria-label="Pages">';
      h += '<button type="button" class="q-strana" data-tb-strana="zpet" aria-label="Previous page"' +
        (ovl.strana === 0 ? ' disabled' : '') + '>&lsaquo;</button>';
      stranyKolem(ovl.strana, m.stran).forEach(function (i) {
        if (i === null) { h += '<span class="q-strana" aria-hidden="true">&hellip;</span>'; return; }
        h += '<button type="button" class="q-strana" data-tb-strana="' + i + '"' +
          (i === ovl.strana ? ' aria-current="page"' : '') +
          ' aria-label="Page ' + (i + 1) + '">' + (i + 1) + '</button>';
      });
      h += '<button type="button" class="q-strana" data-tb-strana="dal" aria-label="Next page"' +
        (ovl.strana >= m.stran - 1 ? ' disabled' : '') + '>&rsaquo;</button>';
      h += '</nav>';
    }
    return h;
  }

  // ============================================================
  // POHYB
  // ============================================================

  /** Kde která řádka leží. Měří se před zápisem i po něm, klíčem je
      identita řádku: bez ní se nedá poznat, že třetí řádek shora je
      týž, jaký byl předtím pátý. */
  function kdeLezi(ovl) {
    var mapa = {};
    var vse = ovl.host.querySelectorAll('[data-radek]');
    for (var i = 0; i < vse.length; i++) {
      mapa[vse[i].dataset.radek] = vse[i].getBoundingClientRect().top;
    }
    return mapa;
  }

  /** FLIP. Řádek, který skončil jinde, se posune zpátky na staré místo
      a hned se pustí; prohlížeč mezi tím nic nevykreslí, protože posun
      i puštění leží v jednom kroku a mezi nimi stojí vynucený přepočet.
      Je to jediný způsob, jak z překreslení naráz udělat přesun. */
  function presun(ovl, pred) {
    var po = kdeLezi(ovl);
    var jede = [];
    var vse = ovl.host.querySelectorAll('[data-radek]');
    for (var i = 0; i < vse.length; i++) {
      var el = vse[i];
      var k = el.dataset.radek;
      if (pred[k] === undefined) continue;
      var dy = pred[k] - po[k];
      if (Math.abs(dy) < 1) continue;
      el.style.transition = 'none';
      el.style.transform = 'translate3d(0,' + dy + 'px,0)';
      jede.push(el);
    }
    if (!jede.length) return;
    void ovl.host.offsetWidth;   // bez přepočtu by prohlížeč posun ani nezkusil
    jede.forEach(function (el) {
      el.classList.add('tb-jede');
      el.style.transition = '';
      el.style.transform = '';
    });
    clearTimeout(ovl.casovacPresunu);
    ovl.casovacPresunu = setTimeout(function () {
      jede.forEach(function (el) { el.classList.remove('tb-jede'); });
    }, T_PRESUN + 60);
  }

  /** Prosvětlení uklidí třídu po sobě. Kdyby zůstala viset, prosvětlila
      by se buňka znovu při každém dalším překreslení, protože animace
      se pouští nasazením třídy. */
  function uklidProsvit(ovl) {
    var vse = ovl.host.querySelectorAll('.tb-prosvit');
    if (!vse.length) return;
    clearTimeout(ovl.casovacProsvitu);
    ovl.casovacProsvitu = setTimeout(function () {
      for (var i = 0; i < vse.length; i++) vse[i].classList.remove('tb-prosvit');
    }, T_PROSVIT + 60);
  }

  // ============================================================
  // ZAOSTŘENÍ
  //
  // Překreslení zahodí prvek, na kterém někdo stál. Kdo řadí
  // klávesnicí, by po prvním stisku Enteru stál na ničem a musel by se
  // do tabulky vracet tabulátorem. Klíč zaostření se proto zapamatuje
  // před zápisem a po zápisu se hledá prvek s týmž klíčem.
  // ============================================================

  function klicZaostreni(ovl) {
    var a = document.activeElement;
    if (!a || !ovl.host.contains(a)) return null;
    if (a.dataset.tbRadit) return '[data-tb-radit="' + a.dataset.tbRadit + '"]';
    if (a.dataset.tbStrana) return '[data-tb-strana="' + a.dataset.tbStrana + '"]';
    return null;
  }

  function vratZaostreni(ovl, klic) {
    if (!klic) return;
    var el = ovl.host.querySelector(klic);
    // Tlačítko strany, na které se právě stojí, prohlížeč vypnul, takže
    // se zaostření posadí na to, co po něm zbylo, tedy na stránkování.
    if (el && el.disabled) el = ovl.host.querySelector('[data-tb-strana]:not([disabled])');
    if (el) { try { el.focus({ preventScroll: true }); } catch (e) { /* prvek zmizel */ } }
  }

  // ============================================================
  // OVLADAČ
  // ============================================================

  var poradiId = 0;

  function rezim(ovl) {
    var sirka = ovl.host.clientWidth ||
      (ovl.host.parentElement ? ovl.host.parentElement.clientWidth : 0) ||
      window.innerWidth;
    return sirka < ovl.prah ? 'seznam' : 'tabulka';
  }

  /** Co se ve kterých buňkách změnilo proti minulému kreslení. Vrací
      mapu klíč řádku na klíče sloupců. Poprvé je prázdná: prosvětlit
      celou tabulku při prvním vykreslení by neřeklo, že se něco
      změnilo, jen že se něco nakreslilo. */
  function zmeny(ovl, videt) {
    var nova = {};
    var ven = {};
    videt.forEach(function (r, i) {
      var k = klicRadku(ovl, r, i);
      nova[k] = {};
      ovl.sloupce.forEach(function (sl) {
        var t = text(sl, hodnota(sl, r), r);
        nova[k][sl.klic] = t;
        if (ovl.minule && ovl.minule[k] && ovl.minule[k][sl.klic] !== undefined &&
            ovl.minule[k][sl.klic] !== t) {
          ven[k] = ven[k] || {};
          ven[k][sl.klic] = true;
        }
      });
    });
    ovl.minule = nova;
    return ven;
  }

  function kresli(ovl) {
    if (!ovl.host || !ovl.host.isConnected) return;
    // Kostra se staví znovu, když ji někdo zvenku vymazal. Moduly píšou
    // do hostitele přes slozeni(), tedy přes innerHTML, a kdyby se to
    // stalo po sestavení, psalo by se odtud do odpojených uzlů a na
    // obrazovce by nebylo nic.
    if (!ovl.korenec || ovl.korenec.parentNode !== ovl.host) postav(ovl);
    var poprve = ovl.minule === null;
    var m = model(ovl);
    var zm = zmeny(ovl, m.videt);
    var r = rezim(ovl);
    var pred = kdeLezi(ovl);
    var zaostreno = klicZaostreni(ovl);

    ovl.rezim = r;
    ovl.korenec.dataset.rezim = r;
    ovl.okno.innerHTML = r === 'seznam'
      ? kresliSeznam(ovl, m, zm) : kresliTabulku(ovl, m, zm);
    ovl.paticka.innerHTML = kresliPaticku(ovl, m);
    ovl.paticka.hidden = !ovl.paticka.innerHTML;

    // Příchod jen poprvé. Kdyby třída zůstala ležet, dosedaly by řádky
    // znovu při každém překreslení, tedy i po každém úhozu ve filtru,
    // a tabulka by blikala pokaždé, když se něco uloží.
    if (poprve) prichod(ovl);
    vratZaostreni(ovl, zaostreno);
    presun(ovl, pred);
    uklidProsvit(ovl);
  }

  function prichod(ovl) {
    ovl.okno.classList.add('tb-prichod');
    clearTimeout(ovl.casovacPrichodu);
    ovl.casovacPrichodu = setTimeout(function () {
      ovl.okno.classList.remove('tb-prichod');
    }, T_PRICHOD);
  }

  function postav(ovl) {
    ovl.host.innerHTML = '<div class="tb" data-rezim="tabulka">' +
      kresliNastroje(ovl) +
      // Strážce leží přesně tam, kde hlavička stojí v klidu, a slouží
      // jedinému: poznat, kdy se přilepila. Viz hlidejPrilepeni().
      '<i class="tb-strazce" aria-hidden="true"></i>' +
      '<div class="tb-okno"></div>' +
      '<div class="tb-paticka"></div></div>';
    ovl.korenec = ovl.host.querySelector('.tb');
    ovl.okno = ovl.korenec.querySelector('.tb-okno');
    ovl.paticka = ovl.korenec.querySelector('.tb-paticka');
    hlidejPrilepeni(ovl);
  }

  /** Kde se to roluje. Hledá se první předek, který má svislé rolování;
      v appce je to .stage (app.css:117). Null znamená okno prohlížeče
      a IntersectionObserver ho bere jako výchozí kořen. */
  function rolovadlo(el) {
    var n = el.parentElement;
    while (n && n !== document.body) {
      var s = getComputedStyle(n);
      if (s.overflowY === 'auto' || s.overflowY === 'scroll') return n;
      n = n.parentElement;
    }
    return null;
  }

  /* PROČ SE MATERIÁL POD HLAVIČKOU ZAPÍNÁ AŽ PŘI ROLOVÁNÍ

     Přilepená hlavička musí být neprůhledná, jinak by pod ní prosvítaly
     řádky. Neprůhledná v klidu ale znamená pruh přes celou desku, který
     nic nedělí, a to je přesně ten rám, který doktrína ruší
     (docs/20-upgrade.md, rozhodnutí 3). V Noci je to vidět nejvíc:
     panel je čistá čerň a materiál rgb(24, 24, 27).

     Apple to dělá takhle: lišta je průhledná, dokud pod ní nic není,
     a materiál se objeví ve chvíli, kdy se pod ni podsune obsah. Tady
     to hlídá strážce, tedy prázdný uzel vysoký jeden bod na místě, kde
     hlavička stojí v klidu. Když strážce vyjede nad horní hranu
     rolovadla, hlavička se právě přilepila.

     Sleduje se pozorovatelem, ne posluchačem rolování: posluchač se
     ptá při každém snímku rolování, pozorovatel jednou při překročení
     hrany. Prohlížeč bez IntersectionObserver dostane materiál napořád,
     tedy dnešní stav, ne rozbitou hlavičku. */
  function hlidejPrilepeni(ovl) {
    if (ovl.lepidlo) { ovl.lepidlo.disconnect(); ovl.lepidlo = null; }
    var strazce = ovl.korenec.querySelector('.tb-strazce');
    if (!strazce) return;
    if (!window.IntersectionObserver) { ovl.korenec.classList.add('je-prilepena'); return; }
    ovl.lepidlo = new IntersectionObserver(function (zaznamy) {
      var z = zaznamy[zaznamy.length - 1];
      // Nevidět nestačí: strážce je mimo i tehdy, když je celá tabulka
      // teprve pod ohybem a nahoře se nelepí nic. Rozhoduje, na které
      // straně kořene zmizel.
      var lepi = !z.isIntersecting &&
        z.boundingClientRect.top <= (z.rootBounds ? z.rootBounds.top : 0);
      ovl.korenec.classList.toggle('je-prilepena', lepi);
    }, { root: rolovadlo(ovl.host), threshold: 0 });
    ovl.lepidlo.observe(strazce);
  }

  // ============================================================
  // ÚKONY
  // ============================================================

  function razeniKlikem(ovl, klic) {
    var sl = ovl.sloupce.filter(function (x) { return x.klic === klic; })[0];
    if (!sl || !lzeRadit(sl)) return;
    var smer = dalsiRazeni(ovl, sl);
    ovl.razeni = smer ? { klic: klic, desc: smer === 'desc' } : null;
    // Řazení mění pořadí celého seznamu, takže se stojí zase na
    // začátku. Přepis table_autoResetPageIndex.
    ovl.strana = 0;

    /* PŘERONÁNÍ MÍSTO PŘEKRESLENÍ (motion.dev, Motion 13.4.0: layout
       animace přes FLIP). Do vlny 15 se po klepnutí na hlavičku
       tabulka překreslila naráz a řádky se objevily v novém pořadí
       bez pohybu, tedy nebylo poznat, jestli se přeuspořádaly, nebo
       vyměnily. P.prerovnej změří polohy před, nechá přepsat tělo
       a rozdíl dohraje transformem; jenPoloha znamená, že se nemění
       rozměr řádku, jen jeho místo, tedy stačí translate.

       Za stráží: pohyb.js staví jiné kolo a bez něj se prostě
       překreslí jako dřív. Světlá cesta jede jen v režimu tabulka
       a jen když tbody na obrazovce doopravdy stojí; v režimu seznam
       a při prvním kreslení se jde původní cestou. */
    var P = window.Etalon && window.Etalon.pohyb;
    var tb = ovl.okno && ovl.okno.querySelector ? ovl.okno.querySelector('tbody') : null;
    if (tb && ovl.rezim === 'tabulka' && P && typeof P.prerovnej === 'function') {
      P.prerovnej(tb, function () {
        var m = model(ovl);
        var zm = zmeny(ovl, m.videt);
        tb.innerHTML = teloTabulky(ovl, m, zm);
        // Hlavička nese aria-sort, tedy stav řazení pro odečítač;
        // překreslí se zvlášť, protože leží mimo tbody.
        var thead = ovl.okno.querySelector('thead tr');
        if (thead) {
          var hh = '';
          ovl.sloupce.forEach(function (sl) { hh += hlavaTh(ovl, sl); });
          thead.innerHTML = hh;
        }
        ovl.paticka.innerHTML = kresliPaticku(ovl, m);
        ovl.paticka.hidden = !ovl.paticka.innerHTML;
        uklidProsvit(ovl);
      }, { jenPoloha: true });
      return;
    }
    kresli(ovl);
  }

  function filtrKlikem(ovl, klic, dotaz) {
    ovl.filtry[klic] = dotaz;
    ovl.strana = 0;
    kresli(ovl);
  }

  function stranaKlikem(ovl, kam) {
    var m = model(ovl);
    if (kam === 'zpet') ovl.strana = Math.max(0, ovl.strana - 1);
    else if (kam === 'dal') ovl.strana = Math.min(m.stran - 1, ovl.strana + 1);
    else ovl.strana = Math.max(0, Math.min(m.stran - 1, Number(kam) || 0));
    kresli(ovl);
  }

  /** Šipky mezi hlavičkami. Musí se zastavit, protože rám appky má na
      týchž šipkách přepínání obrazovek; tabulka, ze které šipka
      odskočí jinam, se klávesnicí ovládat nedá. */
  function klavesa(ovl, e) {
    var b = e.target.closest ? e.target.closest('[data-tb-radit]') : null;
    if (!b) return;
    var vse = [].slice.call(ovl.host.querySelectorAll('[data-tb-radit]'));
    var i = vse.indexOf(b);
    var cil = null;
    if (e.key === 'ArrowRight') cil = vse[i + 1];
    else if (e.key === 'ArrowLeft') cil = vse[i - 1];
    else if (e.key === 'Home') cil = vse[0];
    else if (e.key === 'End') cil = vse[vse.length - 1];
    else return;
    e.preventDefault();
    e.stopPropagation();
    if (cil) cil.focus();
  }

  function navaz(ovl) {
    ovl.naKlik = function (e) {
      var b = e.target.closest ? e.target.closest('[data-tb-radit], [data-tb-strana], [data-tb-klik]') : null;
      if (!b) return;
      if (b.dataset.tbRadit) { razeniKlikem(ovl, b.dataset.tbRadit); return; }
      if (b.dataset.tbStrana) { stranaKlikem(ovl, b.dataset.tbStrana); return; }
      // Odkaz s vlastní obsluhou. Cesta přes data-go si bere rám appky
      // sám a sem se nedostane, protože ta větev tenhle atribut nemá.
      if (ovl.klik) {
        e.preventDefault();
        var tr = b.closest('[data-radek]');
        var r = tr ? ovl.podleKlice[tr.dataset.radek] : null;
        if (r) ovl.klik(r, e);
      }
    };
    ovl.naPsani = function (e) {
      var el = e.target;
      if (!el.dataset || !el.dataset.tbFiltr) return;
      filtrKlikem(ovl, el.dataset.tbFiltr, el.value);
    };
    ovl.naKlavesu = function (e) { klavesa(ovl, e); };
    ovl.host.addEventListener('click', ovl.naKlik);
    ovl.host.addEventListener('input', ovl.naPsani);
    ovl.host.addEventListener('keydown', ovl.naKlavesu);

    // Práh se měří na hostiteli, ne na okně: tabulka posazená do
    // postranní dráhy o 270 bodech musí spadnout na seznam i na stole.
    if (window.ResizeObserver) {
      ovl.hlidac = new ResizeObserver(function () {
        if (rezim(ovl) !== ovl.rezim) kresli(ovl);
      });
      ovl.hlidac.observe(ovl.host);
    }
  }

  // ============================================================
  // VOLBY
  // ============================================================

  function pripravSloupce(sloupce) {
    return (sloupce || []).map(function (sl, i) {
      var s = {};
      for (var k in sl) if (Object.prototype.hasOwnProperty.call(sl, k)) s[k] = sl[k];
      if (s.popisek === undefined) s.popisek = s.klic;
      if (s.vSeznamu === undefined) s.vSeznamu = i === 0 ? 'hlavni' : 'druhy';
      return s;
    });
  }

  function prevezmi(ovl, volby) {
    var v = volby || {};
    ovl.sloupce = pripravSloupce(v.sloupce || ovl.zdrojSloupcu);
    ovl.zdrojSloupcu = v.sloupce || ovl.zdrojSloupcu;
    ovl.radky = v.data || ovl.radky || [];
    ovl.klic = v.klic !== undefined ? v.klic : ovl.klic;
    ovl.odkaz = v.odkaz !== undefined ? v.odkaz : ovl.odkaz;
    ovl.klik = v.klik !== undefined ? v.klik : ovl.klik;
    ovl.naStranu = v.strana !== undefined ? v.strana : (ovl.naStranu || 0);
    ovl.prah = v.prah !== undefined ? v.prah : (ovl.prah || PRAH);
    ovl.popis = v.popis !== undefined ? v.popis : ovl.popis;
    ovl.prazdno = v.prazdno !== undefined ? v.prazdno : (ovl.prazdno || 'Nothing here yet');
    ovl.prazdnoFiltr = v.prazdnoFiltr !== undefined ? v.prazdnoFiltr
      : (ovl.prazdnoFiltr || 'Nothing matches the filter');
    ovl.pocet = v.pocet !== undefined ? v.pocet : (ovl.pocet !== undefined ? ovl.pocet : true);
    // Řádek podle klíče, aby se z ťuknutí dal najít, aniž by se v datech
    // hledalo lineárně při každém stisku.
    ovl.podleKlice = {};
    ovl.radky.forEach(function (r, i) { ovl.podleKlice[klicRadku(ovl, r, i)] = r; });
  }

  function sestav(host, volby) {
    if (!host) return null;
    if (host.__tabulka) {
      var s = host.__tabulka;
      var pole = s.sloupce.filter(lzeFiltrovat).length;
      prevezmi(s, volby);
      // Nářadí se staví znovu jedině tehdy, když se změnila sada
      // filtračních polí. Jinak by psací pole při každém překreslení
      // přišlo o kurzor a filtrovat by se nedalo.
      if (s.sloupce.filter(lzeFiltrovat).length !== pole) postav(s);
      kresli(s);
      return s;
    }

    var ovl = {
      host: host,
      id: 'tb' + (++poradiId),
      razeni: null,
      filtry: {},
      strana: 0,
      minule: null,
      rezim: 'tabulka'
    };
    prevezmi(ovl, volby);

    ovl.data = function (radky) { prevezmi(ovl, { data: radky }); kresli(ovl); return ovl; };
    ovl.kresli = function () { kresli(ovl); return ovl; };
    ovl.stav = function () {
      var m = model(ovl);
      return {
        razeni: ovl.razeni ? { klic: ovl.razeni.klic, desc: ovl.razeni.desc } : null,
        filtry: ovl.filtry,
        strana: ovl.strana,
        stran: m.stran,
        radku: m.celkem,
        rezim: ovl.rezim
      };
    };
    ovl.nastav = function (stav) {
      if (!stav) return ovl;
      if (stav.razeni !== undefined) ovl.razeni = stav.razeni;
      if (stav.filtry !== undefined) ovl.filtry = stav.filtry;
      if (stav.strana !== undefined) ovl.strana = stav.strana;
      kresli(ovl);
      return ovl;
    };
    ovl.zrus = function () {
      host.removeEventListener('click', ovl.naKlik);
      host.removeEventListener('input', ovl.naPsani);
      host.removeEventListener('keydown', ovl.naKlavesu);
      if (ovl.hlidac) ovl.hlidac.disconnect();
      if (ovl.lepidlo) ovl.lepidlo.disconnect();
      clearTimeout(ovl.casovacPresunu);
      clearTimeout(ovl.casovacProsvitu);
      clearTimeout(ovl.casovacPrichodu);
      host.innerHTML = '';
      delete host.__tabulka;
    };

    host.__tabulka = ovl;
    postav(ovl);
    navaz(ovl);
    kresli(ovl);
    return ovl;
  }


  /* ============================================================
     VLNA DESIGN, SOUHRN POD TABULKOU. souhrnText

     PROC JE VETA TADY A NE V MODULU. Kazda obrazovka s tabulkou by si
     jinak psala vlastni anglictinu ("z 12" vs "of 12") a vzniklo by
     dvacet pravidel (docs/20-upgrade.md, vlna A3). Jedna funkce, jeden
     tvar: "Showing 1 to 3 of 12". Zdroj: TanStack Table 9.2.4,
     createPaginatedRowModel (rez stranky) a rowPaginationFeature
     (navrat na prvni stranu pri zmene filtru).
     ============================================================ */
  function souhrnText(celkem, od, doo) {
    celkem = Math.max(0, Math.round(Number(celkem) || 0));
    if (!celkem) return 'Nothing here yet';
    od = Math.max(1, Math.round(Number(od) || 0));
    doo = Math.min(celkem, Math.max(od, Math.round(Number(doo) || 0)));
    if (celkem === 1) return 'Showing 1 of 1';
    return 'Showing ' + od + ' to ' + doo + ' of ' + celkem;
  }

  window.Etalon.tabulka = {
    souhrn: souhrnText,
    sestav: sestav,
    radit: RADIT,
    filtry: FILTRY,
    PRAH: PRAH,
    T_PRESUN: T_PRESUN,
    T_PROSVIT: T_PROSVIT
  };
})();
