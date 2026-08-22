/* ============================================================
   Etalon, zakázky. Co z modulu zbylo po škrtu evidence hodin.

   Čtyři obrazovky: Panel, Jobs, Detail zakázky a Nová zakázka. Týdenní
   pohled a Timesheet zanikly celé, protože nesly jedině zapsaný čas,
   a s nimi odešel i zápis hodin ze všech tří míst, kde stál: z pole
   na Panelu, z řádku ve výkazu a z vysunuté plochy na detailu zakázky.
   Nikdo z týmu nebude do faktury zapisovat hodiny ani je účtovat.

   Jméno souboru zůstalo. Přejmenovat modul znamená sáhnout i do docs
   a do grafu repozitáře, což je práce na jiný krok, ne přílepek k téhle.

   Dvě pravidla, která tenhle soubor drží:

   1. Prázdno je stav, ne chyba. Každý seznam má napsané, co s tím, když
      v něm nic není. První spuštění vypadá stejně dobře jako sté.
   2. Nic se tu nepočítá dvakrát. Čísla se berou z data.js, tenhle soubor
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
  // Náhrady proto končí ve stejném stavu jako pohyb, jen okamžitě.
  var P = window.Etalon.pohyb || {
    odometr: function (el, t) { if (el) el.textContent = t; },
    cislo: function (el, t) { if (el) el.textContent = t; },
    zmena: function (el, t) { if (el) el.textContent = t; },
    kontrolka: function (el, sviti) { if (el) el.classList.toggle('off', !sviti); },
    rucicka: function () {},
    zamitni: function () {},
    najezd: function () {},
    lamely: function () {},
    bezPohybu: function () { return true; }
  };
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // Rám se skládá až za moduly, takže se hledá při každém použití.
  function A() { return window.Etalon.app; }

  /** Překreslení celé appky. Změna filtru se musí projevit hned tam,
      odkud se přepnul, a zároveň všude, kde se týž seznam počítá. */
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

  /** Číslo se směrem. Nepřepisuje se celé, přestaví se jen ta část zápisu,
      která se opravdu změnila, a dosedne podle toho, jestli hodnota roste
      nebo klesá. Číslo, které zůstalo, se nehne, a to je tady důležitější
      než pohyb sám: kresli() běží při každé změně dat. */
  function pisCislo(el, klic, text) {
    var x = p(el, klic);
    if (x) P.zmena(x, text);
    return x;
  }

  /** Číslo bez směru, tedy zápis, u kterého nahoru a dolů nic neznamená.
      Změněný kus dosedne shora jako číslice na vodoměru. */
  function pisTise(el, klic, text) {
    var x = p(el, klic);
    if (x) P.cislo(x, text);
    return x;
  }

  // ============================================================
  // SEZNAM, KTERÝ VÍ, CO V NĚM PŘIBYLO
  //
  // Seznamy se skládají jedním zápisem, protože přepisovat DOM po řádcích
  // při každé změně dat by zahodilo rozepsané pole i stisk pod prstem.
  // Zápis ale sám o sobě nic neřekne o tom, co je nové, takže si k němu
  // seznam drží klíče řádků: nová položka se pak do výpisu zasune a
  // zbytek stojí.
  // ============================================================

  // Kolik řádků smí přibýt po jednom. Když se seznam vymění celý, není to
  // přírůstek, ale jiný obsah, a ten přijíždí jako deska, viz najezd().
  var PRIRUSTKU = 3;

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

  /** Nová položka se do seznamu zasune shora. Třídu si nasazuje modul,
      takže si ji musí i sundat: výplň animace by na řádku zůstala ležet
      a příští přírůstek by se nespustil. */
  function zasun(radek) {
    if (!radek || P.bezPohybu()) return;
    radek.classList.add('prirustek');
    setTimeout(function () { radek.classList.remove('prirustek'); }, 380);
  }

  /** Odškrtnutí. Rámeček se zaplní a cvakne, jako razítko. Nasazuje se až
      po překreslení seznamu, tedy na nově složený řádek: ten starý v tu
      chvíli už není v dokumentu. */
  function razitko(radek) {
    if (!radek) return;
    radek.classList.add('prave');
    setTimeout(function () { radek.classList.remove('prave'); }, 320);
  }

  /** Jména klientů a názvy zakázek píše uživatel, takže se do značek
      nesmí dostat syrová. */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function velke(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

  function cislo(n) { return D.cislo(n || 0); }

  /** Prázdný stav se značkou vlastního modulu. Třetí parametr kam je
      nepovinný: značka se bere doslova z D.MODULY, jen se zvětší,
      takže je to týž aparát jako v nabídce a liště. */
  function prazdno(nadpis, veta, kam) {
    var m = D.MODULY.filter(function (x) { return x.kam === kam; })[0] || {};
    return '<div class="prazdno">' +
      (m.ico ? '<svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true">' +
        m.ico + '</svg>' : '') +
      '<b>' + esc(nadpis) + '</b>' + esc(veta) + '</div>';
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

  // ============================================================
  // PANEL ZANIKL
  //
  // Sloučení obrazovek na jedenáct (docs/16-backlog.md, položka 12).
  // Panel a Cash nesly totéž hlavní číslo z téže funkce: tady stálo
  // hlavni(p(el, 'mesic'), cislo(pen.hotovo)) a v 20-penize.js
  // hlavniCislo(el, p.hotovo), obojí nad D.penize(). Domovskou obrazovkou
  // je Cash a datum, kontrolka i údaj K faktuře se přestěhovaly k ní.
  //
  // Odešly s ním dvě funkce, probudit() a hlavni(): protočení počítadla
  // při prvním otevření dne patřilo odometru Panelu, kdežto Cash má
  // klapky a ty si dosednutí řeší samy v P.klapky().
  //
  // Dnešek, tedy sliby na dnešek a čekající Inbox, sem NEPATŘÍ a podle
  // mapy sloučení jde do Pending. Do té chvíle ho nekreslí žádná
  // obrazovka; data pro něj drží dál D.dnesek() a D.nezarazene().

  // ============================================================
  // ZAKÁZKY
  // Ponk, tedy rozdělaná práce. Doplacené jdou do zásuvky, péče zůstává
  // na stole, ale potlačená.
  // ============================================================

  /* PONK JE OD 22. SRPNA TABULKA, NE RUČNĚ PSANÝ SEZNAM.

     Do téhle chvíle tu stála funkce polozkaZakazky(), která skládala
     <div class="item"> s číslem, klientem, podřádkem "název, fáze"
     a částkou vpravo, a k ní popisPrace(). Řadit se nedalo ničím
     a filtrovat jedině podle majitele. Plán (docs/20-upgrade.md, vlna 2,
     agent C3) slibuje "seznam zakázek dostane tabulku z B3 s řazením
     a filtrem"; nedostal ji proto, že tomu agentovi seznam souborů
     jmenoval 40-obchod.js, jenže Jobs kreslí tenhle modul.

     Kreslí to tedy MODEL z preview/tabulka.js a přináší, co tu nebylo:
     třístavové řazení nad všemi čtyřmi sloupci, textový filtr nad
     názvem, přilepenou hlavičku, šipky vlevo a vpravo mezi hlavičkami,
     návrat zaostření po překreslení a pád na dvouřádkovou položku pod
     480 body šířky HOSTITELE. Slot data-p="seznam" je přímý potomek
     plochy, takže na telefonu měří 370 bodů (režim seznam) a na stole
     ČELO, tedy dvě dráhy: změřeno 733,4 bodu na 1440 (režim tabulka).
     Třída .tabulka se hostiteli vědomě NEDÁVÁ: vzala by si všech pět
     sloupců desky (app.css, oddíl Široký obsah) a tři BOKY by spadly
     pod ni do sloupců 1 až 3, takže by dva sloupce zůstaly prázdné,
     což zakazuje rozhodnutí 1 z docs/20-upgrade.md.

     CO SE PŘESTALO KRESLIT A PROČ TO NENÍ ZTRÁTA. Řádek péče a poptávky
     nesl třídu .muted, tedy potlačenou tuš. Model třídu na řádek
     nezná a dopisovat mu ji by znamenalo sáhnout do cizího souboru.
     Nahrazuje ji sloupec Phase, který nese fázi jménem, ne odstínem:
     štítek řekne Care i Inquiry doslova, kdežto potlačená tuš říkala
     jenom "něco z těch dvou". Informace tím přibyla, ne ubyla.

     Podřádek "název, fáze" se rozpadl na dva sloupce, takže funkce
     popisPrace() odešla s ním. Zanikl s ní jediný její případ, totiž
     poptávka jménem Poptávka psaná jednou; v tabulce stojí jméno ve
     sloupci Job a fáze ve sloupci Phase, což jsou dvě různé veličiny
     a opakováním slova se z nich nestane jedna. */

  // Model tabulky. Vrstva se skládá před moduly (build.py, seznam
  // vrstev u sestavení skriptu), takže tu při načtení je; null se hlídá
  // kvůli ořezanému sestavení, kde by chybějící vrstva shodila celou
  // obrazovku místo jednoho bloku.
  var T = window.Etalon.tabulka || null;

  /* Odkdy má ponk filtrační pole. Číslo je změřené na sestavené appce
     na 402 bodech, ne odhadnuté: pole i s mezerou pod sebou měří 75
     bodů, dvouřádková položka seznamu 69,6 bodu (na 1440 řádek tabulky
     45,3). Filtr, který sjede na jednu zakázku, tedy ušetří (n-1) krát
     69,6 a začne se vyplácet od druhého řádku výš. Práh je přesto tři:
     nad dvěma zakázkami se hledat nemusí, protože obě jsou vidět naráz,
     a pole nad nimi by bylo nábytek. Je to totéž číslo a týž výpočet
     jako u tabulky po lidech v 75-report.js, jen s vyšším řádkem. */
  var FILTR_OD = 3;

  /** Barva štítku fáze. Akcent nese jenom to, na čem se doopravdy dělá,
      tedy záloha, stavba a předání (D.FAZE, indexy 3 až 5). Poptávka
      a hovor jsou cizí rozhodnutí, nabídka čeká na klienta a péče je
      doplacená: na žádné z nich nic neběží, tak nesvítí. Je to táž
      trojice, jakou nese statický výpis ve fragmentu (Build s akcentem,
      Proposal a Care bez něj). */
  function barvaFaze(i) {
    return (i >= 3 && i <= 5) ? ' akcent' : '';
  }

  // Od téhle fáze dál cena na ponku nestojí. Doplacená zakázka je
  // v zásuvce a péče je doplacená taky, takže by číslo u obojího lhalo
  // o tom, co na stole leží. Bere se z pořadí v D.FAZE, ne šestkou
  // natvrdo: pořadí fází je závazné a jméno se čte líp než index.
  var FAZE_ZAPLACENO = D.FAZE.indexOf('paid');

  /** Sloupce ponku. Skládají se při každém kreslení, protože počet
      řádků rozhoduje o filtračním poli; model si z definice bere jen
      to, co se změnilo, a řazením ani stranou tím nehne. */
  function sloupcePonku(radky) {
    return [
      // Číslo a název v jednom sloupci: číslo je jméno zakázky v řeči
      // faktur a bez něj se řádek nedá odkázat. Řadí se přirozeně, tedy
      // 006 před 010, o což se stará alfanumerická porovnávačka modelu.
      { klic: 'nazev', popisek: 'Job', vSeznamu: 'hlavni',
        filtr: radky.length >= FILTR_OD, filtrPopisek: 'Find a job',
        hodnota: function (z) { return z.cislo + ' ' + z.nazev; } },
      { klic: 'klient', popisek: 'Client',
        hodnota: function (z) { return D.jmenoKlienta(z.klient); } },
      // Fáze je stav, tak nese barvu. Řadí se podle POŘADÍ v D.FAZE, ne
      // podle jména: pořadí fází je trychtýř a abecední Build, Call,
      // Care, Deposit by z něj udělala náhodu. Začíná se vzestupně,
      // tedy od začátku trychtýře; model by u čísla sám začal sestupně.
      { klic: 'faze', popisek: 'Phase', vSeznamu: 'akce', prvni: 'asc',
        text: function (h) { return velke(D.FAZE[h]); },
        bunka: function (h) {
          return '<span class="q-chip mala' + barvaFaze(h) + '">' +
            esc(velke(D.FAZE[h])) + '</span>';
        } },
      // Cena se píše jen u toho, co na stole opravdu leží, viz
      // FAZE_ZAPLACENO. V seznamu nad ní nestojí hlavička sloupce, tak
      // si veze jednotku s sebou: holých 60,000 vedle jména klienta by
      // mohlo být cokoliv.
      { klic: 'cena', popisek: 'Value', zarovnani: 'vpravo',
        hodnota: function (z) {
          return z.cena && z.faze < FAZE_ZAPLACENO ? z.cena : 0;
        },
        text: function (h) { return h ? cislo(h) : ''; },
        bunka: function (h, z, rezim) {
          if (!h) return '';
          return esc(rezim === 'seznam' ? cislo(h) + ' Kč' : cislo(h));
        } }
    ];
  }

  /** Ponk. Kreslí ho model, tenhle soubor mu jen podává data.

      Prázdný ponk tabulku nedostane: hlavička se čtyřmi tlačítky řazení
      nad ničím je nábytek a věta se značkou modulu řekne, co s tím.
      Zápis do hostitele je zároveň jediné místo, ze kterého build.py
      pozná, že je slot psaný (funkce psane_pres_promennou), a vypíchne
      z ostré appky statický výpis; ten ve fragmentu stojí kvůli galerii,
      která moduly nespouští. */
  function kresliPonk(el, radky) {
    var host = p(el, 'seznam');
    if (!host) return;
    if (!T || !radky.length) {
      if (host.__tabulka) host.__tabulka.zrus();
      slozeni(host, prazdno('Nothing on the bench',
        'Start the first job. Nothing gets invoiced without one.', 'zakazky'));
      return;
    }
    // Otisk prázdné věty musí zmizet, protože hostitele si od téhle
    // chvíle drží model. Kdyby zůstal, slozeni() by při návratu na
    // prázdný ponk porovnalo tentýž řetězec a nenapsalo by nic.
    host.dataset.slozeno = '';
    T.sestav(host, {
      popis: 'On the bench',
      sloupce: sloupcePonku(radky),
      data: radky,
      // Identita řádku je zakázka, ne pořadí: podle ní model pozná, že
      // se týž řádek po přeřazení jen přesunul (a přejede), a že se mu
      // změnila cena nebo fáze (a buňka se prosvětlí).
      klic: function (z) { return z.id; },
      // Výchozí je fáze vzestupně, tedy pořadí trychtýře. Je to totéž
      // pořadí, jaké tu leželo do dneška (živé napřed, péče na konci),
      // jen dovnitř seřazené: zive() vrací fáze 0 až 5 a vPeci() fázi 7.
      razeni: { klic: 'faze' },
      odkaz: function (z) {
        return { kam: 'zakazka', id: z.id, popis: z.cislo + ' ' + z.nazev };
      },
      prazdnoFiltr: 'No job matches'
    });
  }

  /* FILTR JÁ A VŠICHNI NAD PONKEM.

     Do dneška tu byl prázdný slot a v komentáři fragmentu slib, že "až
     modul začne psát do data-p=filtr a číst D.filtr('zakazky') nad polem
     z.kdo, filtr se rozsvítí sám". Tohle je ta chvíle. Aparát je týž jako
     v Inboxu a ve Slibech, tedy D.filtr, D.nastavFiltr a D.podleFiltru
     nad kolekcí zakázek, a nic vlastního se tu nepočítá.

     Kreslí se jedině tehdy, když na ponku leží práce víc lidí. Ptá se na
     to celý seznam živých zakázek, ne ten vyfiltrovaný: jinak by filtr
     zmizel v tu chvíli, kdy by se jím schovala poslední cizí zakázka,
     a nebylo by se čím vrátit zpátky. V čerstvě vybaleném přístroji je
     člověk jeden, slot zůstane prázdný a .volic:empty ho složí na nulu.

     Poloha se do značek nepíše natvrdo, přehazuje se třídou a jezdcem,
     aby přepnutí nesmazalo tlačítko, které se právě stisklo, a nespadlo
     z něj zaostření klávesnice. Táž věta jako u voliče osob v Boardu. */
  var KOD_FILTRU =
    '<i class="jezdec" aria-hidden="true"></i>' +
    '<button class="seg" type="button" data-akce="kdo" data-kdo="ja">Mine</button>' +
    '<button class="seg" type="button" data-akce="kdo" data-kdo="vsichni">Everyone</button>';

  function kresliFiltr(el, kresli) {
    var host = p(el, 'filtr');
    if (!host) return;
    var kod = kresli ? KOD_FILTRU : '';
    if (host.dataset.slozeno !== kod) {
      host.innerHTML = kod;
      host.dataset.slozeno = kod;
    }
    var vse = host.querySelectorAll('[data-kdo]');
    var ted = D.filtr('zakazky');
    var kde = 0;
    [].forEach.call(vse, function (b, i) {
      var on = b.dataset.kdo === ted;
      if (on) kde = i;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    // Geometrie drážky pro jezdce: kolik segmentů a pod kterým stojí.
    host.style.setProperty('--segu', String(vse.length || 2));
    host.style.setProperty('--seg', String(kde));
  }

  // ============================================================
  // BOKY
  //
  // Rozhodnutí 1 z docs/20-upgrade.md: ČELO bere dvě dráhy a každý
  // .deska-bok jednu, takže na 1920 stojí pět sloupců a žádný z nich
  // nesmí zůstat prázdný. Do boku patří kontext k hlavnímu čtení, ne
  // výplň, a nic se v něm nepočítá podruhé: jsou to tytéž funkce
  // z data.js, jen přečtené z druhé strany.
  // ============================================================

  // Kolik řádků se do dráhy o 270 bodech vejde, aniž by z boku byl druhý
  // seznam. Tři jsou tolik, kolik unese jeden pohled.
  var BOK_STROP = 3;

  // Delší jméno se ustřihne. Zalomené na tři řádky by z dvojice udělalo
  // odstavec a bok by přerostl seznam, ke kterému patří.
  var JMENO_STROP = 24;

  function zkrat(text) {
    var t = String(text || '').trim();
    return t.length > JMENO_STROP ? t.slice(0, JMENO_STROP - 1).trim() + '\u2026' : t;
  }

  function hodnota(v, tab) {
    return '<span class="' + (tab ? 'tab' : 'muted') + '">' + esc(v) + '</span>';
  }

  /** Zapíše obsah, jen když se opravdu změnil. Kresli() běží při každé
      změně dat a přepis naslepo by rozjel příchod řádků znovu.

      Slot se předává hotový, ne jménem. Je to kvůli bez_ukazky()
      v build.py: ta pozná psaný slot podle jména v zápisu, takže obal
      s proměnným klíčem by ukázkový obsah propustil do ostré appky. */
  function slozeni(host, kod) {
    if (!host || host.dataset.slozeno === kod) return host;
    host.innerHTML = kod;
    host.dataset.slozeno = kod;
    return host;
  }

  /** Rozpad ponku podle fáze. Fáze, ve které nic neleží, se nevypisuje:
      osm řádků s nulami je tabulka konstant, ne stav ponku. */
  function bokFazi(zive, pece) {
    var pocty = [], ceny = [];
    D.FAZE.forEach(function () { pocty.push(0); ceny.push(0); });
    zive.concat(pece).forEach(function (z) {
      pocty[z.faze]++;
      ceny[z.faze] += z.cena || 0;
    });
    var kod = '';
    D.FAZE.forEach(function (f, i) {
      if (!pocty[i]) return;
      kod += radek(esc(velke(f) + ' ' + pocty[i]), hodnota(cislo(ceny[i]), !!ceny[i]));
    });
    return kod || radek(hodnota('Nothing on the bench', false), '');
  }

  /** Nejbližší termíny. Jen živá práce s termínem: doplacená zakázka
      termín pořád má, ale nikoho už nehoní. */
  function bokTerminu(zive) {
    var s = zive.filter(function (z) { return !!z.termin; }).sort(function (a, b) {
      return a.termin < b.termin ? -1 : 1;
    });
    if (!s.length) return radek(hodnota('No deadlines set', false), '');
    return s.slice(0, BOK_STROP).map(function (z) {
      return radek(esc(z.cislo + ' ' + zkrat(z.nazev)), hodnota(D.zbyva(z.termin), false),
                   ' data-go="zakazka" data-id="' + esc(z.id) + '"');
    }).join('');
  }

  O.zakazky = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce="kdo"]');
        if (!b) return;
        D.nastavFiltr('zakazky', b.dataset.kdo);
        Z.cvak('kov');
        projev();
      });
    },

    kresli: function (el) {
      // Filtr se ptá celého ponku, ne toho vyfiltrovaného, viz komentář
      // u kresliFiltr výš.
      var vseZive = D.zive();
      var vsePece = D.vPeci();
      var zive = D.podleFiltru('zakazky', vseZive);
      var pece = D.podleFiltru('zakazky', vsePece);
      var soucet = zive.reduce(function (a, z) { return a + (z.cena || 0); }, 0);
      // Jednotka Kč stojí ve značkách jako .unit vedle hlavního čísla,
      // takže se do odometru píše jen číslo. Dřív se posílalo dohromady
      // a válce odometru se točily i na písmenech.
      pisTise(el, 'soucet', cislo(soucet));
      kresliFiltr(el, D.jsouCizi(vseZive.concat(vsePece)));

      // Živé a péče jsou jedna hromada, protože ponk je jeden stůl.
      // Do dneška je držel pohromadě zápis zive().concat(pece), od
      // téhle chvíle je uvnitř seřadí sloupec Phase; péče má v D.FAZE
      // index 7, tedy poslední, takže zůstává na konci.
      kresliPonk(el, zive.concat(pece));

      var archiv = D.archiv();
      var zasuvka = p(el, 'zasuvka');
      if (zasuvka) zasuvka.hidden = archiv.length === 0;
      pis(el, 'zasuvkaPopis', 'Drawer, ' + D.kusy(archiv.length, 'paid job'));
      // Táž hromada, dvě jména podle tvaru. Na telefonu je to zásuvka
      // a popisek mluví o ní, na desce je to obyčejný seznam pod lepivým
      // nadpisem a slovo zásuvka by tam lhalo: nic se netahá.
      pis(el, 'archivPopis', 'Paid, ' + archiv.length);
      slozeni(p(el, 'jbFaze'), bokFazi(zive, pece));
      slozeni(p(el, 'jbTerminy'), bokTerminu(zive));

      seznam(p(el, 'archiv'), archiv.map(function (z) {
        return {
          klic: z.id,
          kod: radek(esc(z.cislo + ' ' + z.nazev), cislo(z.cena),
                     ' data-go="zakazka" data-id="' + esc(z.id) + '"')
        };
      }));
    }
  };

  // ============================================================
  // DETAIL ZAKÁZKY
  // Karta práce. Co je spočítané, stojí u popisku, co se dá změnit,
  // stojí jako hodnota a jde přepsat rovnou tady.
  // ============================================================

  function zakazkaVDetailu() { return D.zakazka(argument()); }

  /** Fázový pásek. Dílky se přebarvují, ne přestavují: splněný dílek se
      pak rozsvítí přechodem z pohyb.css, tedy jako když se naplní komora,
      a při příchodu obrazovky se pásek zaplní zleva, o což se stará
      najezd(). Přestavěný pásek by obojí zahodil a fáze by přeskočila. */
  function kresliPasek(host, faze) {
    if (!host) return;
    if (host.childElementCount !== D.FAZE.length) {
      host.textContent = '';
      D.FAZE.forEach(function () { host.appendChild(document.createElement('i')); });
    }
    [].forEach.call(host.children, function (dilek, i) {
      var trida = i < faze ? 'done' : (i === faze ? 'now' : '');
      if (dilek.className !== trida) dilek.className = trida;
    });
  }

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
    A().rekni('Saved');
  }

  /** Fáze a její historie. Na panel patří stav, ne log, takže se historie
      vysune do plochy spolu s posunem. Obojí je o tomtéž pásku. */
  function plochaFazi() {
    var z = zakazkaVDetailu();
    if (!z) return;
    var telo = A().plachta('Phases of job ' + esc(z.cislo),
      '<div class="list tight" data-faze></div>' +
      '<div class="rule bleed mt4"></div>' +
      '<span class="lbl mt3">How long in each phase</span>' +
      '<div class="list tight" data-hist></div>');
    if (!telo) return;

    var volba = telo.querySelector('[data-faze]');
    volba.innerHTML = D.FAZE.map(function (f, i) {
      return radek(esc(velke(f)), i === z.faze ? 'now' : '', ' data-i="' + i + '"');
    }).join('');

    var historie = telo.querySelector('[data-hist]');
    var hist = D.historieFazi(z);
    historie.innerHTML = hist.length
      ? hist.map(function (h) {
          return radek(esc(velke(h.faze)), esc(D.datum(h.kdy) + ', ' + D.dnu(h.dnu)));
        }).join('')
      : prazdno('Nothing yet', 'History is written on every phase change.',
                'zakazky');

    // Vysunutá deska nepřijede s hotovým obsahem. Řádky na ni dosednou po
    // sobě, jak jede ven, jako když se na vytaženou desku sesype štos.
    P.lamely(volba);
    P.lamely(historie);

    volba.addEventListener('click', function (e) {
      var r = e.target.closest('[data-i]');
      if (!r) return;
      var cil = Number(r.dataset.i);
      A().zavriPlochu();
      if (cil === z.faze) return;
      var nova = D.posunFazi(z.id, cil - z.faze);
      Z.cvak('kov');
      if (nova) A().rekni('Phase ' + nova);
    });
  }

  /** Kontrolní seznam z Mozku. Odškrtává se, takže potřebuje místo,
      a to na kartě není. Na kartě zůstane počet, tedy stav. */
  function plochaSeznamu() {
    var z = zakazkaVDetailu();
    if (!z) return;
    var c = seznamZakazky(z);
    var telo = A().plachta(c ? esc(c.nazev) : 'Checklist',
      '<div data-body></div>');
    if (!telo) return;
    var telo2 = telo.querySelector('[data-body]');

    function nakresli() {
      telo2.innerHTML = (c && c.polozky.length)
        ? c.polozky.map(function (x, i) {
            return '<div class="chk' + (x.done ? ' done' : '') + '" data-i="' + i + '">' +
              '<i class="box"></i><span>' + esc(x.text) + '</span></div>';
          }).join('')
        : prazdno('No checklist', 'Nothing to tick for this kind of work.',
                  'zakazky');
    }
    nakresli();
    // Položky dosednou po sobě, jak deska jede ven. Jen při otevření:
    // po odškrtnutí se hýbe rámeček, ne celý seznam.
    P.lamely(telo2);

    telo2.addEventListener('click', function (e) {
      var r = e.target.closest('[data-i]');
      if (!r || !c) return;
      var i = Number(r.dataset.i);
      D.odskrtni(c.id, i);
      Z.cvak('guma');
      nakresli();
      razitko(telo2.children[i]);
    });
  }

  function smazZakazku() {
    var z = zakazkaVDetailu();
    if (!z) return;
    var id = z.id;
    var popis = z.cislo;
    var smazanoPlateb = 0;
    var odvazanoPlateb = 0;
    D.zmen(function (d) {
      d.zakazky = d.zakazky.filter(function (x) { return x.id !== id; });
      // Platby se do téhle chvíle nechávaly ležet úplně, a byla to vada.
      // penize() prochází db.platby bez ptaní, jestli zakázka ještě
      // existuje, takže po smazané zakázce zůstaly faktury, které dál
      // plnily Panel. Poznalo se to na Davidově přístroji: hodiny 0,0
      // a K faktuře 0, protože zakázky i záznamy byly pryč, ale
      // Tento měsíc a Po lhůtě dál svítily z osiřelých plateb.
      //
      // Dělí se to podle toho, jestli se ta věc stala:
      //   ZAPLACENÁ faktura je fakt. Peníze přišly, i když zakázka
      //   zmizela, takže zůstává a jen se odváže.
      //   NEZAPLACENÁ je závazek, který se váže na práci. Když práce
      //   zmizí, zmizí i on, jinak by v Po lhůtě strašila pohledávka
      //   za něco, co v přístroji není, a nešla by odstranit: appka
      //   fakturu smazat neumí.
      d.platby = (d.platby || []).filter(function (p) {
        if (!p || p.zakazka !== id) return true;
        if (p.zaplaceno) { p.zakazka = null; odvazanoPlateb++; return true; }
        smazanoPlateb++;
        return false;
      });

      // Nabídky, sliby a zápisy se jen odvazují. Nabídka je historie
      // obchodu, slib se dal člověku a zápis je surová myšlenka.
      ['nabidky', 'sliby', 'zapisy'].forEach(function (druh) {
        if (!Array.isArray(d[druh])) return;
        d[druh].forEach(function (x) { if (x && x.zakazka === id) x.zakazka = null; });
      });
    });
    Z.cvak('mechanika');
    // Co se stalo s penězi, se říká nahlas. Tiché smazání faktury je
    // přesně ta věc, kterou člověk objeví až za měsíc na Cash.
    var veta = 'Job ' + popis + ' deleted';
    if (smazanoPlateb) {
      veta += ', with it ' + D.kusy(smazanoPlateb, 'unpaid invoice');
    }
    if (odvazanoPlateb) {
      veta += ', paid ones stay in Cash';
    }
    A().rekni(veta);
    A().zpet();
  }

  /** Jak dlouho zakázka ležela ve které fázi. Je to táž historie, kterou
      ukazuje plachta pásku, jen zkrácená na poslední tři kroky: v boku
      je to kontext, v plachtě celý log. */
  function bokHistorie(z) {
    var h = D.historieFazi(z);
    if (!h.length) return radek(hodnota('Nothing yet', false), '');
    return h.slice(-BOK_STROP).reverse().map(function (r) {
      return radek(esc(velke(r.faze)), hodnota(D.dnu(r.dnu), false));
    }).join('');
  }

  /** Kdo si to objednal. Odpověď na otázku, kvůli které se z detailu
      chodí zpátky do kartotéky: co u mě ten člověk utratil, kolik toho
      spolu máme a kam se mu píše. Utraceno je ze zaplacených faktur,
      ne z cen zakázek: cena je dohoda, zaplaceno je fakt. */
  function bokKlienta(z) {
    var k = D.klient(z.klient);
    if (!k) return radek(hodnota('No client on this job', false), '');
    var jeho = {};
    D.db.zakazky.forEach(function (x) { if (x.klient === k.id) jeho[x.id] = true; });
    var utratil = D.db.platby.reduce(function (a, x) {
      return (x.zaplaceno && jeho[x.zakazka]) ? a + x.castka : a;
    }, 0);
    return radek(esc(zkrat(k.jmeno)), hodnota('open', false),
                 ' data-go="klient" data-id="' + esc(k.id) + '"') +
      radek('Spent', hodnota(cislo(utratil), true)) +
      radek('Jobs', hodnota(String(Object.keys(jeho).length), true)) +
      radek('Contact', hodnota(k.kontakt || 'not set', false));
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
        var akce = b.dataset.akce;
        if (akce === 'faze') plochaFazi();
        if (akce === 'checklist') plochaSeznamu();
        // Podklad k faktuře pro tuhle zakázku. Obrazovka faktura si ho
        // složí sama z toho, co na zakázce je, tedy z ceny, záloh a už
        // vystavených faktur. Hodiny do toho nevstupují.
        if (akce === 'fakturovat') {
          var zf = zakazkaVDetailu();
          if (zf) A().jdi('faktura', zf.id);
        }
        if (akce === 'smaz') smazZakazku();
      });
    },

    kresli: function (el) {
      var z = zakazkaVDetailu();
      var chybi = p(el, 'chybi');
      // Obrazovka se rozpadla na dvě dráhy a čáru mezi hlavičkou a nimi,
      // takže se schovávají tři kusy místo jednoho. Kdyby se schovávalo
      // jen tělo, zůstala by nad prázdným stavem viset čára a v druhé
      // dráze prázdná pole smazané zakázky.
      ['telo', 'cara', 'bok', 'bokFaze', 'bokKdo'].forEach(function (klic) {
        var x = p(el, klic);
        if (x) x.hidden = !z;
      });
      if (chybi) chybi.hidden = !!z;
      if (!z) { pis(el, 'hlavicka', 'Job'); return; }

      pis(el, 'hlavicka', 'Job ' + z.cislo + ', ' + D.jmenoKlienta(z.klient));
      vloz(el, 'nazev', z.nazev);
      // Kolikátá fáze to je, ukazuje pásek vedle. Popisek nese jméno.
      pis(el, 'faze', velke(D.FAZE[z.faze]));
      kresliPasek(p(el, 'pasek'), z.faze);

      pis(el, 'zaplacenoLbl', 'Paid ' + cislo(zaplacenoZa(z.id)));
      vloz(el, 'cena', z.cena ? cislo(z.cena) : '');
      pis(el, 'terminLbl', z.termin ? 'Due ' + D.zbyva(z.termin) : 'No deadline');
      vloz(el, 'termin', z.termin || '');
      // Odhad je holé číslo bez jednotky. Vedle něj stával řádek
      // Hodiny, 40,0 z a pod ním kolik zakázka vydělá za hodinu; obojí
      // stálo výhradně na zapsaných hodinách a odešlo s nimi. Pole Cena zůstává živé
      // a je to jediná cesta, jak částku po migraci ručně opravit.
      vloz(el, 'odhad', z.odhad ? String(z.odhad) : '');

      var c = seznamZakazky(z);
      pis(el, 'seznam', c
        ? 'Checklist ' + c.polozky.filter(function (x) { return x.done; }).length +
          ' of ' + c.polozky.length
        : 'No checklist');

      vloz(el, 'krok', z.dalsiKrok || '');

      slozeni(p(el, 'jbHistorie'), bokHistorie(z));
      slozeni(p(el, 'jbKlient'), bokKlienta(z));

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

  /** Typ práce je KLÍČ, ne text. Ukládá se do zakázky a čte ho ceník
      (nastaveni.cenik) i odhad služby v data.js, takže se nepřekládá,
      jen se překládá jeho popisek. Slovník drží 40-obchod.js; bere se
      až za běhu, protože moduly se skládají v pořadí souborů a ten leží
      za tímhle. Když by tam nebyl, propadne klíč beze změny a obrazovka
      pořád funguje. */
  function typSlovem(klic) {
    var sl = window.Etalon.slovnik;
    return sl && sl.typ ? sl.typ(klic) : klic;
  }

  /** Vybraný klíč leží v atributu, popisek v textu. Do dneška se klíč
      četl z textu tlačítka a to šlo jen do chvíle, než se popisek
      přeložil. */
  function nastavTyp(el, klic) {
    var x = p(el, 'typ');
    if (!x) return;
    x.dataset.typ = klic;
    var slovo = typSlovem(klic);
    if (x.textContent !== slovo) x.textContent = slovo;
  }

  function typZPole(el) {
    var x = p(el, 'typ');
    if (!x) return TYPY[0];
    return (x.dataset.typ || x.textContent || '').trim() || TYPY[0];
  }

  function hintKlienta(el) {
    var pole = el.querySelector('[data-pole="klient"]');
    var v = (pole ? pole.value : '').trim().toLowerCase();
    var pocet = D.db.klienti.length;
    var zna = D.db.klienti.some(function (k) { return k.jmeno.toLowerCase() === v; });
    if (!v) {
      pis(el, 'klientHint', pocet
        ? 'Pick a known one, ' + D.kusy(pocet, 'client')
        : 'No clients yet, a new one is created');
      return;
    }
    pis(el, 'klientHint', zna ? 'Known client' : 'New client, will be created');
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
    if (!klient.value.trim()) { odmitni(klient, 'A client is required'); return; }
    if (!nazev.value.trim()) { odmitni(nazev, 'Say what it is'); return; }

    var id = D.novaZakazka({
      klient: najdiKlienta(klient.value),
      nazev: nazev.value.trim(),
      typ: typZPole(el),
      cena: zPole(pole('cena').value),
      odhad: zPole(pole('odhad').value),
      termin: pole('termin').value || ''
    });

    el.querySelectorAll('[data-pole]').forEach(function (x) { x.value = ''; });
    Z.cvak('cedule');
    A().rekni('Job ' + D.zakazka(id).cislo + ' created');
    A().jdi('zakazka', id);
  }

  /** Ceník ze Settings. Není to nabídka appky, je to moje vlastní spodní
      hranice: nula znamená nevyplněno, ne zadarmo, a tak se to i píše.
      Vymyslet za člověka cenu by šlo rovnou do nabídky klientovi, a to je
      nejdražší chyba, kterou tahle appka umí (data.js, cenikOd). */
  function bokCeniku() {
    var cenik = (D.db.nastaveni && D.db.nastaveni.cenik) || {};
    var kod = '';
    TYPY.forEach(function (t) {
      var c = cenik[t] || 0;
      // Nevyplněný řádek se nevypisuje. Pět řádek se slovem "not set" je
      // výplň, ne ceník, a prázdno je stav (03-design.md, Stavba
      // obrazovky). Jednu větu o tom, že se ceník vyplňuje v Settings,
      // dostane až ten, kdo nemá vyplněné nic.
      if (c) kod += radek(esc(typSlovem(t)), hodnota(cislo(c), true));
    });
    return kod || radek(hodnota('Set your prices in Settings', false), '');
  }

  /** Poslední zakázky s cenou. Odhad z minulosti, o kterém mluví
      docs/02-moduly.md: cena nové práce nemá vznikat z pocitu, když
      podobná už jednou proběhla. */
  function bokPoslednich() {
    var vse = D.db.zakazky.filter(function (z) { return z.cena > 0; })
      .slice().sort(function (a, b) { return b.cislo.localeCompare(a.cislo); });
    if (!vse.length) return radek(hodnota('No prices yet', false), '');
    return vse.slice(0, BOK_STROP).map(function (z) {
      return radek(esc(z.cislo + ' ' + zkrat(z.nazev)), hodnota(cislo(z.cena), true));
    }).join('');
  }

  /** Co už na ponku leží. Zakládá se další práce, tak má být vidět,
      kolik jí je a kdy hoří ta nejbližší. */
  function bokPonku() {
    var zive = D.zive();
    var soucet = zive.reduce(function (a, z) { return a + (z.cena || 0); }, 0);
    var termin = zive.filter(function (z) { return !!z.termin; })
      .sort(function (a, b) { return a.termin < b.termin ? -1 : 1; })[0];
    return radek('Live jobs', hodnota(String(zive.length), true)) +
      radek('Agreed', hodnota(cislo(soucet), true)) +
      radek('Next deadline', hodnota(termin ? D.zbyva(termin.termin) : 'none', false));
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
          // Vybírá se KLÍČ, ukazuje se slovo. Klíč jde do zakázky a odtud
          // do ceníku (nastaveni.cenik) i do odhadu služby v data.js,
          // takže uložit místo něj anglický popisek by rozbilo obojí.
          A().vyber('Kind of work', TYPY.map(function (t) {
            return { nadpis: typSlovem(t), klic: t };
          }), function (v) { nastavTyp(el, v.klic); Z.cvak('kov'); });
          return;
        }
        if (akce === 'klient') {
          if (!D.db.klienti.length) { A().rekni('No clients yet'); return; }
          A().vyber('Client', D.db.klienti.map(function (k) {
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
      // Popisek typu se skládá z klíče, ne z toho, co ve značkách zbylo
      // po galerii: v appce se pole vyprazdňují a bez tohohle by na
      // tlačítku po startu nestálo nic.
      nastavTyp(el, typZPole(el));
      slozeni(p(el, 'nzCenik'), bokCeniku());
      slozeni(p(el, 'nzPosledni'), bokPoslednich());
      slozeni(p(el, 'nzPonk'), bokPonku());
    }
  };
})();
