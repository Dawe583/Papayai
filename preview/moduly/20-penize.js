/* ============================================================
   Etalon, peníze, v liště Cash. Etapa dvě z docs/07-dodelani.md.

   Jedna obrazovka, dvě vysunuté plochy a jedna čtečka:
     kasa       DOMOVSKÁ obrazovka appky: datum, klapkové počítadlo,
                rozpad plateb, kontrolka, limit DPH, daň, paušály
     kasa-rok   plocha: dvanáct měsíců zpátky a předpověď na šest dopředu
     faktura    plocha: podklad k faktuře a QR platba
     importFakturoid   doplnění plateb z exportu, bez serveru a bez klíčů

   SLOUČENÍ OBRAZOVEK NA JEDENÁCT (docs/16-backlog.md, položka 12). Cash
   pohltil Panel, protože obě obrazovky nesly totéž hlavní číslo z téže
   funkce, a stal se domovem appky. Rok a Podklad přestaly být obrazovkami
   a jsou z nich vysunuté plochy: značky pro ně skládá sestavení do
   <template data-plocha="...">, otvírák visí ve window.Etalon.plochy,
   takže staré cesty jdi('faktura', id) fungují dál a nikdo je nemusel
   přepisovat.

   Nic se tady nepočítá podruhé. Čísla chodí z data.js, tenhle soubor je
   jen kreslí. Když se změní pravidlo (limit DPH, daňový režim, paušální
   daň), mění se v datech, ne tady. Odtok, předpověď i paušály proto chodí
   hotové z odtok(), predpoved() a pausalniPrijem().

   Proč zrovna tenhle výběr obsahu: 06-penize.md říká, že freelanceři
   jako hlavní bolest neuvádějí papírování, ale výkyvy příjmů. Proto má
   předpověď na kasa-rok víc místa než roční součet a proto je na kase
   vidět, co je zaplacené, co leží nevyfakturované a co je po splatnosti,
   tedy tři různé peníze, ne jedna suma.

   Celý výhled sem nepatří, ten má od 08-cim-nahradit-cas.md vlastní
   obrazovku. Cash odpovídá na "jak jsem na tom teď", Runway na "do kdy
   mám z čeho žít". Odsud tam vede odkaz, ne kopie čísel.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var P = window.Etalon.pohyb;
  var Z = window.Etalon.zvuk;
  var QR = window.Etalon.qr;

  // Rám se skládá až za moduly, takže se na něj smí sáhnout až za běhu.
  function A() { return window.Etalon.app || null; }

  function rekni(text) { var a = A(); if (a) a.rekni(text); }

  // ============================================================
  // DROBNOSTI
  // ============================================================

  function q(el, klic) { return el.querySelector('[data-p="' + klic + '"]'); }

  /** Zápis textu jen tehdy, když se opravdu liší. Kresli běží při každé
      změně dat, a zbytečný zápis by rozhýbal přechody, které se hýbat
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

  /** Číslo se směrem. Nepřepisuje se celé, přestaví se jen ta část zápisu,
      která se opravdu změnila, a dosedne podle toho, jestli hodnota roste
      nebo klesá. Číslo, které zůstalo, se nehne. */
  function pisCislo(el, klic, text) {
    var x = q(el, klic);
    if (x) P.zmena(x, text);
    return x;
  }

  /** Číslo bez směru, tedy stav, u kterého nahoru a dolů nic neznamená:
      obrat proti limitu, součet předpovědi, paušál. Změněný kus dosedne
      shora jako číslice na vodoměru. */
  function pisTise(el, klic, text) {
    var x = q(el, klic);
    if (x) P.cislo(x, text);
    return x;
  }

  // ============================================================
  // POHYB OBRAZOVKY
  //
  // Dvě věci, které si CSS samo nespustí: rozjezd hladiny při příchodu
  // a řádek, který v seznamu opravdu přibyl.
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
      přechodu a s vynuceným přepočtem mezi tím. Dojezd si drží hladina
      v pohyb.css, tady se nádrž jen vypustí, aby bylo co plnit. */
  function rozjedZe(x, vlastnost, zacatek) {
    if (!x || P.bezPohybu()) return;
    // Vlastní vlastnost (--hodnota) se čte a píše přes setProperty:
    // hranatá závorka na custom property nesahá a vrátila by undefined.
    // Pruhový ukazatel z knihovny drží hodnotu právě v --hodnota, kdežto
    // hladina sklenice v obyčejné výšce, takže to musí umět obojí.
    var vlastni = vlastnost.slice(0, 2) === '--';
    var cil = vlastni ? x.style.getPropertyValue(vlastnost) : x.style[vlastnost];
    if (!cil) return;
    x.style.transition = 'none';
    if (vlastni) x.style.setProperty(vlastnost, zacatek);
    else x.style[vlastnost] = zacatek;
    void x.offsetHeight;
    x.style.transition = '';
    if (vlastni) x.style.setProperty(vlastnost, cil);
    else x.style[vlastnost] = cil;
  }

  /** Text do značek, kde se text opravdu skládá z kusů. Používá se
      jedině tam, kde se řetězec lepí z dat, tedy ve výběru zakázky. */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /** Řádek seznamu na daném místě. Když už tam stojí, vrátí se ten
      stávající i s obsahem. Seznam se překresluje při každé změně dat
      a nový uzel by zahodil rozjetý přechod i stisk pod prstem. */
  function radek(host, i) {
    var r = host.children[i];
    if (r) return r;
    r = document.createElement('div');
    r.className = 'row';
    var jmeno = document.createElement('span');
    jmeno.className = 'k';
    var hodnota = document.createElement('span');
    hodnota.className = 'v';
    r.appendChild(jmeno);
    r.appendChild(hodnota);
    host.appendChild(r);
    return r;
  }

  /** Řádek tabulky na daném místě. Táž věta jako u radek() výš, jenom pro
      .q-tabulka: když už řádek stojí, vrátí se ten stávající i s obsahem,
      protože přestavěná tabulka by zahodila rozjeté číslo pod prstem. */
  function radekTabulky(host, i) {
    var r = host.children[i];
    if (r) return r;
    r = document.createElement('tr');
    r.appendChild(document.createElement('td'));
    var cislo = document.createElement('td');
    cislo.className = 'cislo';
    r.appendChild(cislo);
    host.appendChild(r);
    return r;
  }

  /** Zbylé řádky pryč. Mažou se odzadu, aby se pod rukou neposouvaly
      indexy těch, které zůstávají. */
  function usekni(host, kolik) {
    while (host.childElementCount > kolik) {
      host.removeChild(host.lastElementChild);
    }
  }

  /** Nová položka se do seznamu zasune shora. Třídu si nasazuje modul,
      takže si ji musí i sundat: výplň animace by na řádku zůstala ležet
      a příští přírůstek by se nespustil. */
  function zasun(prvek) {
    if (!prvek || P.bezPohybu()) return;
    prvek.classList.add('prirustek');
    setTimeout(function () { prvek.classList.remove('prirustek'); }, 380);
  }

  function kc(n) { return D.cislo(n) + ' Kč'; }

  /** Počet česky. Používá se ve zprávě po importu a u splatností. */
  // Vlastní kusu() odsud odešlo 21. srpna. Množné číslo drží D.kusy
  // v data.js a angličtina má dva tvary, ne tři (docs/21-slovnik.md).

  function dnesPlus(dnu) { return D.den(D.posun(D.dnes(), dnu)); }

  /** Provozní náklady po řádcích a jejich součet. Nic se tu nepočítá
      podruhé: součet je týž, jaký odtok() v data.js sčítá do provozu.

      Od vlny 6 (docs/26-vlna6.md, G2) se náklady zapisují z ruky,
      takže blok nezmizí ani nad prázdnotou: místo něj stojí věta
      "No expenses yet." a tlačítko Add expense. Prázdno je tady
      výzva, ne nevyplněné nastavení. Řádek nese popis, kategorii
      a u měsíčních opakování štítek monthly; mazání vede přes
      data-akce="smazVydaj" na kořeni obrazovky, protože seznam se
      skládá řetězcem a posluchač na řádku by s ním zmizel.
      Staré záznamy bez popis čtou nazev, tenhle tvar měl osivový
      import dřív než pole popis. */
  function kresliNaklady(el) {
    var host = q(el, 'naklady');
    if (!host) return;
    var polozky = (D.db.naklady || []).slice().sort(function (a, b) {
      // Nejdřív nejnovější, pak větší částka. Datum chybějící je
      // nejstarší možný: řetězcové porovnání ISO zápisu ho strčí na
      // konec, což je správně.
      if (a.datum !== b.datum) return (a.datum || '') < (b.datum || '') ? 1 : -1;
      return b.castka - a.castka;
    });
    var soucet = polozky.reduce(function (a, x) { return a + x.castka; }, 0);
    pisTise(el, 'nakladySoucet', kc(soucet));
    var prazdno = polozky.length === 0;
    ukaz(el, 'nakladyPrazdno', prazdno);
    if (host.hidden !== prazdno) host.hidden = prazdno;
    if (prazdno) { host.dataset.slozeno = ''; return; }
    var kod = polozky.map(function (x) {
      return '<div class="row"><span class="k">' + esc(x.popis || x.nazev || '') +
        '<span class="muted"> · ' + esc(x.druh || 'Other') + '</span>' +
        (x.mesicne ? ' <span class="q-chip mala akcent">monthly</span>' : '') +
        '</span><span class="v tab">' + D.cislo(x.castka) +
        '<button class="q-btn holy mala" type="button" ' +
        'aria-label="Delete expense" data-akce="smazVydaj" data-id="' +
        esc(x.id) + '">\u00d7</button></span></div>';
    }).join('');
    // Zápis přes host.innerHTML, ne přes sloz(): sestavení poznává psané
    // sloty právě přiřazením do proměnné a demo obsah z fragmentu pak
    // v appce vyprázdní. Nepřepsaný řetězec se nezapisuje, aby přechody
    // pod rukou nezahodil.
    if (host.dataset.slozeno !== kod) {
      host.innerHTML = kod;
      host.dataset.slozeno = kod;
    }
  }

  /** Složení seznamu jedním zápisem. Táž věta jako u kresliNaklady:
      seznam se překresluje při každé změně dat a zápis jen tehdy, když
      se obsah opravdu změnil, aby přechody pod rukou nezahodil. */
  function sloz(host, kod) {
    if (!host || host.dataset.slozeno === kod) return;
    host.innerHTML = kod;
    host.dataset.slozeno = kod;
  }

  /** Řádek seznamu jako text. Jména klientů píše uživatel, takže volající
      dostane na starost jen to, aby je předal už přes esc(). */
  function radekSeznamu(k, v, podK) {
    return '<div class="row"><span class="k">' + k +
      (podK ? '<span class="muted"> · ' + podK + '</span>' : '') +
      '</span><span class="v tab">' + v + '</span></div>';
  }

  /** Rozpad hotového za měsíc po klientech. Klapky říkají KOLIK přišlo,
      tenhle bok říká OD KOHO: měsíc nesený jedním klientem je jiné riziko
      než měsíc roztříštěný mezi pět, a to z čísla na klapkách nepoznáš.
      Placené faktury se sdružují po klientovi, ne po zakázce, protože dvě
      zakázky jednoho klienta jsou jeden zdroj peněz. */
  function kresliKlientiRozpad(el, m) {
    var host = q(el, 'klientiRozpad');
    if (!host) return;
    var podle = {};
    D.db.platby.forEach(function (p) {
      if (!p.zaplaceno || !D.stejnyMesic(D.zDne(p.zaplaceno), m)) return;
      var z = p.zakazka ? D.zakazka(p.zakazka) : null;
      // Ruční faktura nese klienta rovnou na sobě, nemá zakázku.
      var jmeno = z ? (D.jmenoKlienta(z.klient) || z.nazev)
        : (D.jmenoKlienta(p.klient) || 'Without a job');
      podle[jmeno] = (podle[jmeno] || 0) + p.castka;
    });
    var radky = Object.keys(podle).map(function (jmeno) {
      return { jmeno: jmeno, castka: podle[jmeno] };
    }).sort(function (a, b) { return b.castka - a.castka; });
    ukaz(el, 'bokKlienti', radky.length > 0);
    if (!radky.length) { host.dataset.slozeno = ''; return; }
    sloz(host, radky.slice(0, 6).map(function (r) {
      return radekSeznamu(esc(r.jmeno), D.cislo(r.castka));
    }).join(''));
  }

  /** Nevystavená práce po klientech. Doplňek k rozpadu placeného výš:
      tam stojí peníze, které dorazily, tady práce sjednaná a ještě
      bez dokladu. Je to jediné místo na desce, kde se dá přečíst, KOMU
      se má fakturovat dál. Fázová brána platí i tady: kFakturaci()
      vrátí nulu pro každou zakázku před předáním, takže se nic
      nepředstírá. */
  function kresliKfakturaciRozpad(el) {
    var host = q(el, 'kfakturaciRozpad');
    if (!host) return;
    var podle = {};
    var soucet = 0;
    D.db.zakazky.forEach(function (z) {
      var castka = D.kFakturaci(z);
      if (castka <= 0) return;
      soucet += castka;
      var jmeno = D.jmenoKlienta(z.klient) || z.nazev;
      podle[jmeno] = (podle[jmeno] || 0) + castka;
    });
    // Není-li co vystavit, bok zmizí celý. Součet v hlavičce je týž
    // člen rozpadu "To invoice", jen rozepsaný po lidech.
    ukaz(el, 'bokKfakturaci', soucet > 0);
    if (!soucet) { host.dataset.slozeno = ''; return; }
    pisTise(el, 'kfakturaciSoucet', kc(soucet));
    var radky = Object.keys(podle).map(function (jmeno) {
      return { jmeno: jmeno, castka: podle[jmeno] };
    }).sort(function (a, b) { return b.castka - a.castka; });
    sloz(host, radky.slice(0, 6).map(function (r) {
      return radekSeznamu(esc(r.jmeno), D.cislo(r.castka));
    }).join(''));
  }

  /** Poslední platby bez ohledu na měsíc. Rozpad výš říká, jak stojí
      tenhle měsíc; tahle řada říká, co dorazilo naposledy, což je na
      domovské obrazovce odpověď na otázku "funguje to?" hned po otevření.
      Návrh dat: nejnovější nahoře, datum vedle jména, částka vpravo. */
  function kresliPosledniPlatby(el) {
    var host = q(el, 'posledniPlatby');
    if (!host) return;
    var posledni = D.db.platby.filter(function (p) { return p.zaplaceno; })
      .sort(function (a, b) {
        return a.zaplaceno < b.zaplaceno ? 1 : -1;
      }).slice(0, 5);
    ukaz(el, 'bokPosledni', posledni.length > 0);
    if (!posledni.length) { host.dataset.slozeno = ''; return; }
    sloz(host, posledni.map(function (p) {
      var z = p.zakazka ? D.zakazka(p.zakazka) : null;
      var jmeno = z ? (D.jmenoKlienta(z.klient) || z.nazev) : '';
      var kdo = p.cislo ? 'Invoice ' + p.cislo : (jmeno || 'Payment');
      return radekSeznamu(esc(kdo), D.cislo(p.castka),
        D.datumKratce(p.zaplaceno));
    }).join(''));
  }

  /** Lhůty faktur, tedy co se blíží. Vystavené a nezaplacené faktury
      podle splatnosti; ta nejdřívější je ta, která za chvíli začne hořet
      v kontrolce nad tím. Řádek neřídí nic, jen dává pár dní navrch:
      upomínku posílá člověk, ne appka.

      Od vlny 6 nese každý řádek tlačítko Paid, tedy odškrtnutí
      zaplacení stejnou cestou jako na Podkladu (D.zaplat). Bez něj by
      ruční faktura bez zakázky neměla žádnou cestu k odškrtnutí:
      podklad ji nenajde, protože hledá po zakázce. Tlačítko patří
      všem nezaplaceným, ne jen ručním, aby jedna věc dělala jednu
      věc na celém seznamu. */
  function kresliLhuty(el) {
    var host = q(el, 'lhuty');
    if (!host) return;
    // Splatnost je uložený den, takže řetězcové porovnání ISO zápisu je
    // zároveň chronologické a netřeba nic převádět.
    var cekajici = D.db.platby.filter(function (p) {
      return p.vystaveno && !p.zaplaceno;
    }).sort(function (a, b) {
      return a.splatnost < b.splatnost ? -1 : 1;
    }).slice(0, 5);
    ukaz(el, 'bokLhuty', cekajici.length > 0);
    if (!cekajici.length) { host.dataset.slozeno = ''; return; }
    sloz(host, cekajici.map(function (p) {
      var zbyva = D.dnu(Math.abs(Math.round(
        (D.zDne(p.splatnost) - D.dnes()) / D.DEN))) + ' late';
      var text = D.zDne(p.splatnost) < D.dnes() ? zbyva : D.zbyva(p.splatnost);
      return '<div class="row"><span class="k">Invoice ' + esc(p.cislo || '') +
        '<span class="muted"> · ' + D.datumKratce(p.splatnost) + '</span></span>' +
        '<span class="v"><span class="muted tab">' + text + '</span>' +
        '<button class="q-btn holy mala akcent" type="button" ' +
        'aria-label="Mark invoice paid" data-akce="zaplatit" data-id="' +
        esc(p.id) + '">Paid</button></span></div>';
    }).join(''));
  }

  // ============================================================
  // VŠECHNY FAKTURY A HROMADNÉ MAZÁNÍ
  //
  // PROČ TENHLE BOK VZNIKL. David 31. srpna: "dej pryč z aplikace těch
  // 11 payments, které ani jsem neudělal". Appka do té chvíle neuměla
  // smazat platbu vůbec, ani po jedné: zakázka mazání měla (10-cas.js),
  // klient měla (40-obchod.js), výdaj měl (smazVydaj o pár set řádků
  // výš), platba jediná ne. Změřeno hledáním "smaz" přes celé preview/.
  //
  // A NEBYLO JICH ANI VIDĚT. Bok Last payments ukazuje pět zaplacených,
  // bok Coming due dates pět vystavených a nezaplacených, Podklad jednu
  // po zakázce. Jedenáct řádků, ze kterých část nemá zakázku ani datum
  // zaplacení, se v žádném z nich celé neukáže. Seznam je proto ÚPLNÝ
  // a nezkracuje se: kdo hledá záznam, který v datech být nemá, ho musí
  // najít, a strop s tlačítkem "ukázat zbytek" by schoval právě to, kvůli
  // čemu se sem chodí. Cena je délka desky na přístroji s mnoha
  // fakturami; deska roluje, tak je to zaplacené.
  //
  // VÝBĚR DRŽÍ MODUL, NE DATA. Je to pohled, ne obsah: po zavření appky
  // se zaškrtnutí zapomene a do databáze nikdy neodejde. Táž věta jako
  // u přepínače období výš a u filtru osob v Jobs.
  // ============================================================

  var vybraneP = {};

  function seznamVybranych() {
    return Object.keys(vybraneP).filter(function (id) { return vybraneP[id]; });
  }

  /** Datum, podle kterého se faktura řadí a které se u ní píše. Bere se
      to, co na záznamu doopravdy je: rozepsaná faktura vystavení nemá
      a bez téhle záchrany by spadla na konec seznamu s prázdným datem,
      tedy přesně ta, kterou člověk hledá nejčastěji. */
  function denPlatby(p) {
    return p.vystaveno || p.zaplaceno || p.splatnost || '';
  }

  /** Jméno u faktury. Zakázková čte klienta ze zakázky, ruční ho nese
      na sobě, a faktura po smazané zakázce nemá ani jedno: takový řádek
      je zbytek a nesmí se tvářit jako pojmenovaný. */
  function jmenoUPlatby(p) {
    var z = p.zakazka ? D.zakazka(p.zakazka) : null;
    if (z) return D.jmenoKlienta(z.klient) || z.nazev || '';
    return D.jmenoKlienta(p.klient) || '';
  }

  /** Stav faktury jedním slovem. Tři stavy, ne dva: rozepsaná (bez
      vystavení) není totéž co vystavená a nezaplacená, a právě podle
      toho se pozná řádek, který nikdo nevystavil. */
  function stavPlatby(p) {
    if (p.zaplaceno) return 'paid';
    if (!p.vystaveno) return 'draft';
    return 'unpaid';
  }

  function kresliVsePlatby(el) {
    var host = q(el, 'vsePlatby');
    if (!host) return;
    // Přes filtr na objekt, ne slice(): záloha z ruky umí mít na místě
    // záznamu null a řadicí funkce si na něm sáhne na vlastnost, tedy
    // TypeError a nevykreslená deska. Ostatní boky nad platbami null
    // nepotkají, protože z nich čtou až za podmínkou; tady se řadí.
    var vse = D.db.platby.filter(function (p) {
      return p && typeof p === 'object' && p.id;
    }).sort(function (a, b) {
      var da = denPlatby(a);
      var db_ = denPlatby(b);
      // Uložený den je ISO, takže řetězcové porovnání je chronologické.
      if (da !== db_) return da < db_ ? 1 : -1;
      return String(b.cislo || '') < String(a.cislo || '') ? -1 : 1;
    });

    // Zaškrtnutí záznamu, který mezitím zmizel (smazal ho kolega, přišlo
    // to stažením), se zahazuje. Bez tohohle by v seznamu vybraných
    // ležela mrtvá id a počet nad tlačítkem by lhal.
    var zije = {};
    vse.forEach(function (p) { zije[p.id] = true; });
    Object.keys(vybraneP).forEach(function (id) {
      if (!zije[id]) delete vybraneP[id];
    });

    ukaz(el, 'bokVsePlatby', vse.length > 0);
    if (!vse.length) { host.dataset.slozeno = ''; return; }
    pisTise(el, 'vsePlatbyPocet', String(vse.length));

    sloz(host, vse.map(function (p) {
      var jmeno = jmenoUPlatby(p);
      var nazev = p.cislo ? 'Invoice ' + p.cislo : 'Invoice without a number';
      var den = denPlatby(p);
      var pod = [stavPlatby(p), den ? D.datumKratce(den) : '', jmeno]
        .filter(function (x) { return x; }).join(' \u00b7 ');
      return '<div class="row vyber">' +
        '<button class="q-zatrzitko" type="button" role="checkbox" aria-checked="' +
        (vybraneP[p.id] ? 'true' : 'false') + '" aria-label="Select ' + esc(nazev) +
        '" data-akce="vyberPlatbu" data-id="' + esc(p.id) + '"><i class="znak"></i></button>' +
        '<span class="k">' + esc(nazev) +
        '<span class="muted"> \u00b7 ' + esc(pod) + '</span></span>' +
        '<span class="v tab">' + D.cislo(p.castka) + '</span></div>';
    }).join(''));

    var vybrano = seznamVybranych().length;
    var vsechny = vybrano === vse.length;
    var prepnout = q(el, 'vybratVse');
    if (prepnout) prepnout.textContent = vsechny ? 'Clear selection' : 'Select all';
    var smazat = ukaz(el, 'smazVybrane', vybrano > 0);
    if (smazat && vybrano > 0) {
      smazat.textContent = 'Delete ' + D.kusy(vybrano, 'invoice');
    }
  }

  /** Zaškrtnutí jednoho řádku. Překresluje se celá obrazovka, protože
      s výběrem se mění i tlačítko pod seznamem; překreslit jen řádek by
      znamenalo dvě cesty k témuž stavu. */
  function prepniVyberPlatby(id) {
    if (!id) return;
    if (vybraneP[id]) delete vybraneP[id];
    else vybraneP[id] = true;
    Z.cvak('kov');
    var a = A();
    if (a) a.prekresli();
  }

  /** Všechno, nebo nic. Jedno tlačítko se dvěma popisky, ne dvě: nad
      seznamem, kde je zaškrtnuté všechno, je "Select all" ovladač bez
      účinku a "Clear selection" je přesně to, co člověk chce dál. */
  function vybratVsePlatby() {
    // Týž filtr jako v kresli: počítat se musí nad týmž seznamem, jaký
    // je na displeji, jinak by se "vybráno všechno" a "vidím všechno"
    // rozešlo o záznam, který se nekreslí.
    var vse = D.db.platby.filter(function (p) {
      return p && typeof p === 'object' && p.id;
    });
    var vsechny = seznamVybranych().length === vse.length && vse.length > 0;
    vybraneP = {};
    if (!vsechny) vse.forEach(function (p) { if (p && p.id) vybraneP[p.id] = true; });
    Z.cvak('kov');
    var a = A();
    if (a) a.prekresli();
  }

  /** Potvrzení hromadného smazání. Nevratný úkon, proto dialog, táž
      kázeň jako u výdaje a u zakázky.

      VĚTA O TÝMU TU MUSÍ STÁT. Platba je řádek v tabulce platby, takže
      smazání odejde do databáze jako náhrobek a faktura zmizí každému,
      kdo je přihlášený k témuž projektu. Kdyby dialog mlčel, četl by se
      úkon jako skrytí u sebe na displeji a někdo by jím smazal kolegovi
      doklad v domnění, že si uklízí svoji obrazovku.

      SOUČET STOJÍ V DIALOGU SCHVÁLNĚ. Jedenáct řádků se nepřečte, ale
      "43,000 Kč" se pozná na první pohled, a je to poslední místo, kde
      se dá poznat, že je vybraná faktura, která tam neměla být. */
  function zeptejSeSmazaniPlateb() {
    var a = A();
    if (!a) return;
    var jde = seznamVybranych();
    if (!jde.length) return;
    var vybrane = D.db.platby.filter(function (p) { return p && jde.indexOf(p.id) >= 0; });
    if (!vybrane.length) return;
    var soucet = vybrane.reduce(function (n, p) { return n + (Number(p.castka) || 0); }, 0);
    var vypis = vybrane.slice().sort(function (x, y) {
      return denPlatby(x) < denPlatby(y) ? 1 : -1;
    }).map(function (p) {
      return '<div class="row"><span class="k">' +
        esc(p.cislo ? 'Invoice ' + p.cislo : 'Invoice without a number') +
        '</span><span class="v tab">' + D.cislo(p.castka) + '</span></div>';
    }).join('');

    var telo = a.plachta('Delete ' + D.kusy(vybrane.length, 'invoice') + '?',
      '<div class="list tight mt3">' + vypis + '</div>' +
      '<div class="txt mt3">' + kc(soucet) + ' in total.</div>' +
      '<div class="pod mt2">This deletes the invoices in the database, so ' +
        'they disappear for the whole team, not just on this device. ' +
        'Deleting cannot be undone.</div>' +
      '<div class="mt4"><button class="q-btn plny pozor siroky" type="button" data-smaz>Delete</button></div>' +
      '<div class="mt2"><button class="q-btn tichy siroky" type="button" data-zpet>Back</button></div>');
    if (!telo) return;
    oznamTridu(telo, 's-potvrzeni');
    telo.querySelector('[data-smaz]').addEventListener('click', function () {
      Z.cvak('guma');
      a.zavriPlochu();
      var kolik = D.smazPlatby(jde);
      vybraneP = {};
      if (kolik) rekni(D.kusy(kolik, 'invoice') + ' deleted for the whole team');
    });
    telo.querySelector('[data-zpet]').addEventListener('click', function () {
      Z.cvak('guma');
      a.zavriPlochu();
    });
  }

  // ============================================================
  // KASA, MĚSÍC
  //
  // Hlavní číslo je na klapkovém počítadle. Cash je pokladna a pokladna
  // překlápí, ne roluje. Je to jediné místo v appce, kde se překlápí,
  // a jediný vystouplý předmět na téhle obrazovce.
  // ============================================================

  /** Počítadlo má tolik míst, kolik je potřeba, ale panel je široký
      pořád stejně. Nad milion se proto klapky zúží. Radši menší číslice
      než počítadlo, které přeteče z desky. */
  function stupenKlapek(text) {
    var cifer = text.replace(/[^0-9]/g, '').length;
    if (cifer <= 6) return 'flaps';
    if (cifer === 7) return 'flaps uzke';
    return 'flaps drobne';
  }

  /* OBDOBÍ HLAVNÍHO ČÍSLA. Segmenty nad počítadlem přepínají mezi měsícem
     a kalendářním rokem. Jsou to dvě různé veličiny a je to tak i napsané
     na popisku: měsíc ukazuje HOTOVO, tedy zaplacené faktury plus práce
     bez dokladu, rok ukazuje OBRAT, tedy jenom zaplacené faktury. Obrat
     je zároveň jmenovatel limitu DPH kousek níž na desce, takže si obě
     čísla na jedné obrazovce odpovídají.

     Stav drží modul, ne data: je to pohled na tatáž čísla, ne jejich
     změna, takže se nemá co ukládat a po zavření appky se vrátí měsíc.
     Táž věta jako u filtru osob v Jobs (10-cas.js). */
  var obdobi = 'mesic';

  /* ZALOZKA DETAILU, VLNA 1 planu slouceni. Spodni boky desky jsou
     dve polohy: platby (klienti, k fakturaci, posledni, lhuty, vsechny
     faktury) a cashflow (cf bloky z 44-cashflow.html). Horni bloky stoji
     porad. Stav drzi modul, ne data: je to pohled na tataz cisla, ne
     jejich zmena, takze se nema co ukladat a po zavreni appky se vrati
     platby. Tataz veta jako u prepinace obdobi vyse. */
  var zalozka = 'platby';

  /** Viditelnost spodnich boku podle zalozky. Volá se az po vsech
      kreslicich funkcich: ty si prazdne boky schovaji samy a zalozka
      uz jen pridava skryti, nikdy nic neodkryva, co obsah nema. */
  function kresliZalozku(el) {
    var vse = el.querySelectorAll('[data-akce="zalozka"]');
    [].forEach.call(vse, function (b) {
      var on = b.dataset.zalozka === zalozka;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var platby = zalozka === 'platby';
    ['bokKlienti', 'bokKfakturaci', 'bokPosledni', 'bokLhuty', 'bokVsePlatby'].forEach(function (k) {
      var x = q(el, k);
      if (x && !platby) x.hidden = true;
    });
    ['cfBokOpakujici', 'cfBokPredplatne', 'cfBokOverdue', 'cfBokZalohy', 'cfBokDph'].forEach(function (k) {
      var x = q(el, k);
      if (x) x.hidden = platby;
    });
  }

  function kresliObdobi(el) {
    var vse = el.querySelectorAll('[data-akce="obdobi"]');
    [].forEach.call(vse, function (b) {
      var on = b.dataset.obdobi === obdobi;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function hlavniCislo(el, castka) {
    var host = q(el, 'hotovo');
    if (!host) return;
    var text = D.cislo(castka);
    var trida = stupenKlapek(text);
    if (host.className !== trida) host.className = trida;
    P.klapky(host, text);
  }

  // Kdy se ozve hláška o limitu DPH, jako podíl limitu. Osmdesát procent
  // je poslední chvíle, kdy se s tím dá něco dělat: přesunout fakturaci
  // přes Nový rok jde jenom dopředu. Dřív se na tomhle prahu rozsvěcela
  // kontrolka a ještě dřív se rozsvěcela až po překročení, tedy ve chvíli,
  // kdy je rozhodnuto. Kontrolka odešla s doktrínou z 20. srpna a práh po
  // ní zůstal: je to jedno číslo pro hlášku i pro barvu ukazatele, takže
  // se nemají jak rozejít.
  var VAROVANI = 0.8;

  /** Hladina k limitu DPH. Stupnice jde od nuly po limit, tedy po
      2 000 000 Kč, a je to TÝŽ jmenovatel, jaký hlásí věta pod pruhem.

      Dřív měla stupnice konec na druhé hranici (2 536 500) a číslo dělilo
      limitem, takže si přístroj odporoval se svým vlastním štítkem:
      změřeno, při obratu 1 950 000 hlásil text 97,5 procenta a hladina
      měla 76,88 procenta šířky. Jmenovatel je proto jeden a bere se
      z dat, kde už hotový je: obratRok() vrací podil jako
      min(1, obrat / limit). Tady se nedělí podruhé.

      Druhá hranice na stupnici není. Není to dílek, ale stav za jejím
      koncem: dokud se limit nepřekročí, nemá význam, a jakmile se
      překročí, hladina dojede na doraz a hláška pojmenuje, který z obou
      případů nastal.

      Kresbu drží .q-pruh z preview/knihovna.css, tedy MUI LinearProgress.
      Vlastní dráha s kumulovanou čárou roku a dvěma ryskami, která tu
      stála do 20. srpna, odešla i s fragmentem, který ji kreslil: viz
      komentář ve stylu 09-kasa.html. */
  function kresliDPH(el, o) {
    // Bez vyplněného limitu je podíl neznámo, ne nula. Prázdná dráha se
    // pak čte jako začátek roku, což je poslední pravdivá věta, kterou
    // ukazatel v takovém stavu má.
    var podil = isFinite(o.podil) ? Math.max(0, Math.min(1, o.podil)) : 0;
    var procent = Math.round(podil * 100);

    // Hladina je nádrž, tedy stoupá a nikdy neskáče. Dojezd si drží
    // knihovna (.q-pruh > .dil má přechod na šířce), tady se jen zapíše
    // hodnota. Při příchodu obrazovky se nádrž nalije od nuly, protože
    // ukazatel se po zapnutí přístroje rozjede, ne že se objeví plný.
    // Píše se do --hodnota, ne do width: tak to má komponenta z knihovny
    // a přepisovat jí šířku napřímo by znamenalo, že hodnota leží ve
    // značkách na dvou místech.
    var hladina = q(el, 'dphHladina');
    if (hladina) {
      hladina.style.setProperty('--hodnota', (podil * 100).toFixed(2) + '%');
      priPrichodu(el, function () { rozjedZe(hladina, '--hodnota', '0%'); });
    }

    // Nad limitem se díl obarví, do té doby zůstává akcentní. Barva se
    // objeví jen tam, kde něco znamená: nevyčerpaný limit není stav,
    // o kterém by se mělo mluvit barvou.
    var pasek = q(el, 'dphPasek');
    if (pasek) {
      pasek.classList.toggle('pozor', o.prekrocen);
      // Ukazatel s hodnotou hlásí čtečce trojici čísel, ne jen popis.
      // Limit se dá v nastavení změnit, takže se strop přepisuje taky.
      pasek.setAttribute('aria-valuemax', String(o.limit));
      pasek.setAttribute('aria-valuenow', String(Math.min(o.obrat, o.limit)));
      pasek.setAttribute('aria-valuetext', vetaDPH(o, procent));
    }

    // V hlavičce ukazatele stojí ZBYTEK, ne obrat. Otázka, kvůli které se
    // na limit člověk dívá, zní kolik ještě smím; kolik už bylo, odpoví
    // věta pod pruhem, a ta nese obojí i s procenty.
    pisTise(el, 'dphZbyva', o.prekrocen ? 'over the threshold' : kc(o.zbyva) + ' left');
    pis(el, 'dphCislo', vetaDPH(o, procent) + '.');

    kresliDphHlasku(el, o, podil);
  }

  /** Věta pod pruhem a totéž pro čtečku. Nad limitem se procenta neříkají:
      podíl je v datech oříznutý na jedničku (obratRok(), min(1, obrat /
      limit)), takže by věta při obratu 170 000 z limitu 150 000 hlásila
      sto procent, a to není pravda, je to strop stupnice. Počítat podíl
      podruhé se nesmí, jinak by si přístroj s ukazatelem odporoval, tak
      se místo procent řekne, o kolik je limit přes. */
  function vetaDPH(o, procent) {
    var zaklad = D.cislo(o.obrat) + ' of ' + D.cislo(o.limit) + ' Kč';
    if (o.prekrocen) return zaklad + ', over by ' + D.cislo(o.obrat - o.limit) + ' Kč';
    // Limit DPH se jmenuje threshold, ne limit: glosář (docs/21-slovnik.md)
    // překládá "limit DPH" jako VAT threshold a táž věta stojí i v
    // aria-valuetext pruhu, takže čtečka přečte dvakrát totéž slovo.
    return zaklad + ', ' + procent + ' percent of the threshold';
  }

  /** Hláška o limitu DPH. Nahradila kontrolku, kterou doktrína ruší
      jmenovitě (docs/03-design.md, tabulka Co se stalo se starými
      předměty: kontrolka jako doutnavka se překresluje na štítek se
      slovem). Proti kontrolce umí dvě věci navíc: říct, KOLIK zbývá,
      a říct, CO S TÍM, a obojí je to, kvůli čemu se člověk na limit
      dívá.

      Kreslí se od osmdesáti procent limitu výš, tedy od téhož prahu,
      podle kterého se dřív rozsvěcela kontrolka; práh je pořád jedna
      konstanta VAROVANI, takže se hláška a ukazatel nemůžou rozejít.
      Hláška, která svítí pořád, přestane být hláškou.

      Tři stupně, tři věty. Blíží se limit: varování a zbytek v korunách.
      Limit překročen: pozor a datum, odkdy je z toho plátcovství. Druhá
      hranice: pozor a to, že registrace nepočká na Nový rok. */
  function kresliDphHlasku(el, o, podil) {
    var host = q(el, 'dphHlaska');
    if (!host) return;
    var vidi = podil >= VAROVANI || o.prekrocen || o.prekrocenIhned;
    ukaz(el, 'dphHlaska', vidi);
    if (!vidi) return;

    var tezke = o.prekrocen || o.prekrocenIhned;
    host.classList.toggle('pozor', tezke);
    host.classList.toggle('varovani', !tezke);
    pis(el, 'dphHlaskaZnak', tezke ? '\u00d7' : '!');

    if (o.prekrocenIhned) {
      pis(el, 'dphHlaskaNadpis', 'VAT registration now');
      pis(el, 'dphHlaskaText', 'Turnover passed the second line, ' +
        kc(o.ihned) + '. Registration will not wait for the new year.');
    } else if (o.prekrocen) {
      pis(el, 'dphHlaskaNadpis', 'VAT threshold passed');
      pis(el, 'dphHlaskaText', 'VAT registered from January 1. ' +
        kc(Math.max(0, o.ihned - o.obrat)) + ' left to the second line of ' +
        kc(o.ihned) + '.');
    } else {
      pis(el, 'dphHlaskaNadpis', 'VAT threshold is close');
      pis(el, 'dphHlaskaText', kc(o.zbyva) + ' left to the threshold. ' +
        'Invoicing above it can only move forward, past the new year.');
    }
  }

  /** Daň jako sklenice. Plná sklenice je to, co za měsíc přišlo, hladiny
      jsou díl, který nezůstane. Procento by se přečetlo hůř: hladina se
      pozná bez čtení.

      DVĚ HLADINY, ne jedna. Dole daň plnou tuší, nad ní provoz šrafou.
      Jsou to dvoje peníze, které přišly a nezůstanou, a rozdíl mezi nimi
      nese materiál, ne barva, stejně jako jisté a vážené na Runway.
      Provoz stál dosud jen slovem v řádku pod sklenicí, takže hlavní
      údaj obrazovky říkal míň, než kolik appka věděla.

      PRÁZDNÁ SKLENICE V MĚSÍCI BEZ PŘÍJMU. Nula dělená nulou je neznámo,
      ne celek. Dřív se v takovém měsíci sklenice nalila celá: změřeno,
      třicet na šestačtyřiceti bodech plné tuše, tedy nejtmavší předmět
      obrazovky, nad appkou, do které ještě nikdo nic nezapsal, a tvrdil,
      že celý měsíc patří státu. Paušální daň se v takovém měsíci opravdu
      platí, jenže to je částka vedle sklenice, ne díl v ní: podíl
      z ničeho neexistuje. Sklenice proto zůstane prázdná a čárkované
      hrdlo řekne, že se díl nedá spočítat, ne že je nulový.

      Tvar daně je v každém režimu jiný a je to věcný rozdíl, ne detail.
      Paušální daň je pevná částka, která přijde i v měsíci bez příjmu.
      Zálohy jsou podíl z toho, co přišlo. Proto u popisku stojí, který
      režim se zrovna počítá: sklenice sama to nepozná. */
  function kresliDan(el, p) {
    var o = D.odtok();
    var n = D.db.nastaveni;
    // Popisek se ptá vypoctu, ne prepinace. Danovy rezim se po zavedeni
    // TAX uz neprepina a Flat tax patri jen tomu, komu se pausal fakt
    // pocita. Zadna zmena cisel, jen slova.
    var pausalni = D.danPausal();

    var jePrijem = p.zaplaceno > 0;
    var dilDan = jePrijem ? Math.min(1, o.dan / p.zaplaceno) : 0;
    // Provoz se usekne o to, co ve sklenici zabrala daň. Dvě hladiny přes
    // sto procent by lhaly o tom, kolik z měsíce zbývá, a přetečení má
    // v appce jinou mluvu než tichý překryv.
    var dilProvoz = jePrijem
      ? Math.max(0, Math.min(1 - dilDan, o.provoz / p.zaplaceno))
      : 0;

    var sklo = q(el, 'danSklo');
    if (sklo) {
      sklo.classList.toggle('prazdne', !jePrijem);
      var popis = jePrijem
        ? 'Of income ' + kc(p.zaplaceno) + ', tax ' + kc(o.dan) + ' does not stay' +
          ' and operating cost ' + kc(o.provoz)
        : 'Without income there is no share to work out';
      if (sklo.getAttribute('aria-label') !== popis) sklo.setAttribute('aria-label', popis);
    }

    // Sklenice se nalévá zdola, stejně jako pásek limitu. Při příchodu od
    // dna, pak už jen tehdy, když se díl opravdu změnil.
    var h = q(el, 'danHladina');
    if (h) {
      h.style.height = (dilDan * 100).toFixed(1) + '%';
      priPrichodu(el, function () { rozjedZe(h, 'height', '0%'); });
    }
    // Druhá hladina plave na první, tedy se hýbe i tím, kam ji posadí daň.
    var hp = q(el, 'danProvoz');
    if (hp) {
      hp.style.height = (dilProvoz * 100).toFixed(1) + '%';
      hp.style.bottom = (dilDan * 100).toFixed(1) + '%';
      priPrichodu(el, function () { rozjedZe(hp, 'height', '0%'); });
    }

    pis(el, 'danNazev', pausalni ? 'Flat tax' : 'Tax reserve');
    pisCislo(el, 'dan', kc(o.dan));
    pis(el, 'danRezim', (pausalni ? 'Fixed amount' : n.rezerva + ' % of income') +
      ', operating cost ' + kc(o.provoz));
  }

  /** Dvanáct měsíců pod počítadlem. Počítadlo umí říct jedno číslo a to
      samo o sobě neřekne, jestli je měsíc dobrý, nebo špatný. Řada dvanácti
      dílků to řekne bez jediného slova a bez druhého čísla na desce.

      Měřítko a nula jdou přes sdílené nářadí z 05-graf.js, tedy stejně
      jako na všech ostatních grafech: strop po 95. percentil, prázdný
      měsíc kreslí stopu. Vlastní rovnice tady žádná není, výšku pásu drží
      jedině CSS a modul píše procenta. */

  /** Paušály z péče. Jeden řádek: kolik jistého chodí každý měsíc a kolik
      klientů v péči paušál sjednaný nemá.

      Podle 08-cim-nahradit-cas.md je to největší nevyužitá položka
      v celé appce, ale je to obchodní rozhodnutí, ne funkce. Appka ho
      proto jen ukáže. Žádné tlačítko, žádná výzva, žádná kontrolka. */
  function kresliPausaly(el) {
    var mesicne = D.pausalniPrijem();
    var bez = klientuBezPausalu();

    // Bez péče a bez paušálu není co říct. Nula z nuly je výplň, ne údaj.
    var jeCoRict = mesicne > 0 || bez > 0;
    ukaz(el, 'pausalBlok', jeCoRict);
    if (!jeCoRict) return;

    pisTise(el, 'pausal', mesicne > 0 ? kc(mesicne) + ' a month' : 'none');

    // Provozní náklady rozepsané. Do 21. srpna stál provoz jen jako součet
    // v jedné větě pod sklenicí daně a rozpad nebyl nikde, přitom je to
    // jediná ze tří položek odtoku, se kterou jde hnout hned: daň je daná
    // režimem a osobní odběr je rozhodnutí o životě, kdežto předplatné se
    // dá zrušit.
    //
    // Od vlny 6 kreslí náklady kresli() SAMOSTATNĚ, ne odsud: blok má být
    // vidět vždycky, i nad prázdnou péčí, kdežto paušály mizí, když nemají
    // co říct (jeCoRict níž). Volání uvnitř téhle funkce by se nad prázdnou
    // appkou vůbec nedostalo na řadu a seznam by zůstal stát na demo
    // obsahu fragmentu.
    ukaz(el, 'pausalPece', bez > 0);
    if (bez > 0) {
      pis(el, 'pausalPece', D.kusy(bez, 'client') +
        ' in care ' + (bez === 1 ? 'has' : 'have') + ' no retainer.');
    }
  }

  /** Klienti, ne zakázky: dvě zakázky v péči u jednoho klienta jsou pořád
      jeden rozhovor. Zakázka bez klienta se počítá sama za sebe, jinak by
      se všechny takové slily v jednu. */
  function klientuBezPausalu() {
    var videni = {};
    var pocet = 0;
    D.peceBezPausalu().forEach(function (z) {
      var k = z.klient || z.id;
      if (videni[k]) return;
      videni[k] = true;
      pocet++;
    });
    return pocet;
  }

  /** Řádek po splatnosti se propadne na konec seznamu a nabere plnou
      tuš. Je to jediné číslo v rozpadu, které si žádá reakci, tak se
      chová jinak než ostatní: vypadne z řady a ztmavne. Když je nula,
      vrátí se zpátky mezi ostatní a ztichne. */
  function propadniPoSplatnosti(el, castka) {
    var radek = q(el, 'radekPoSplatnosti');
    var kotva = q(el, 'radekCeka');
    if (!radek || !radek.parentNode || !kotva) return;
    var seznam = radek.parentNode;
    radek.classList.toggle('propadla', castka > 0);
    // Propadnutí je pohyb, ne přeskládání. Řádek se na nové místo zasune
    // stejně jako každý přírůstek, takže je vidět, kam spadl. Hýbe se jen
    // tehdy, když se opravdu stěhuje: kresli běží při každé změně dat.
    if (castka > 0) {
      if (seznam.lastElementChild === radek) return;
      seznam.appendChild(radek);
    } else if (radek.nextElementSibling !== kotva) {
      seznam.insertBefore(radek, kotva);
    } else {
      return;
    }
    zasun(radek);
  }

  window.Etalon.obrazovky = window.Etalon.obrazovky || {};
  window.Etalon.plochy = window.Etalon.plochy || {};

  /** Vysunutá plocha ze značek, které složilo sestavení.

      Značky bydlí dál v preview/screens (14-kasa-rok.html a
      15-faktura.html), protože obrazovka psaná v řetězci uvnitř modulu se
      nedá ukázat v galerii ani přečíst jako celek. Sestavení je uloží do
      <template data-plocha="jméno"> a tady se odtamtud jen vezmou.

      Třídu plochy nasazuje tenhle kód na .stage plachty: v galerii ji
      nese .screen fragmentu, na plachtě žádný .screen není a bez ní by
      neplatil ani jeden selektor z místního stylu. */
  function plocha(jmeno, nadpis, trida) {
    var a = A();
    if (!a) return null;
    var sablona = document.querySelector('template[data-plocha="' + jmeno + '"]');
    if (!sablona) return null;
    var telo = a.plachta(nadpis, sablona.innerHTML);
    if (!telo) return null;
    if (telo.parentNode) telo.parentNode.classList.add(trida);
    return telo;
  }

  /** Kontrolka toho, co hoří. Přišla z Panelu. Drží jednu věc, tu
      nejstarší; když nehoří nic, zhasne a řádek to napíše, protože
      hloubka ani jas nesmí nést stav sám. Vlákno má hmotu, tak naběhne
      a dohasne, ale jen když se stav obrátil.

      Odkaz se nasazuje jen tehdy, když vede jinam. Faktura po splatnosti
      hlásí kam 'kasa', tedy tuhle obrazovku: řádek, který vede sám na
      sebe, je slepý a zaostření by na něm skončilo bez užitku. */
  function kresliHori(el) {
    var h = D.hori();
    var lampa = q(el, 'lampa');
    var pruh = q(el, 'horiRadek');
    if (lampa) {
      P.kontrolka(lampa, h.length > 0);
      lampa.classList.toggle('poplach', h.length > 0 && h[0].druh === 'peníze');
    }
    pis(el, 'hori', h.length ? h[0].text : 'All clear, nothing urgent');
    if (!pruh) return;
    if (h.length && h[0].kam && h[0].kam !== 'kasa') pruh.setAttribute('data-go', h[0].kam);
    else pruh.removeAttribute('data-go');
  }

  window.Etalon.obrazovky.kasa = {

    /** Ovládání se navazuje jednou, na kořen obrazovky, ne na tlačítka:
        obrazovka se překresluje při každé změně dat a posluchač na
        tlačítku by se ztratil s ním. Je to táž věta jako u filtru osob
        v Jobs (10-cas.js). */
    sestav: function (el) {
      // Cashflow je cast Cash (vlna 1): jeho akce se navazuji tady,
      // protoze sloty cf bydli na teto desce.
      window.Etalon.obrazovky.cashflow.sestav(el);
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        var akce = b.dataset.akce;
        // Přepínač období. Ťuknutí na už vybraný segment nic nedělá.
        if (akce === 'obdobi') {
          if (b.dataset.obdobi === obdobi) return;
          obdobi = b.dataset.obdobi;
          Z.cvak('kov');
          var a = A();
          if (a) a.prekresli();
          return;
        }
        // Zalozka detailu, vlna 1. Tuknuti na uz vybranou polohu nic
        // nedela, stejna veta jako u obdobi.
        if (akce === 'zalozka') {
          if (b.dataset.zalozka === zalozka) return;
          zalozka = b.dataset.zalozka;
          Z.cvak('kov');
          var c = A();
          if (c) c.prekresli();
          return;
        }
        // Výdaje a ruční faktura, vlna 6. Všechny čtyři akce se navazují
        // tady na kořen obrazovky, protože seznamy pod nimi se skládají
        // řetězcem při každém překreslení a posluchač na řádku by s ním
        // zmizel.
        if (akce === 'vydaj') otevriVydaj();
        if (akce === 'novafaktura') otevriNovouFakturu(b);
        if (akce === 'smazVydaj') zeptejSeSmazani(b.dataset.id);
        if (akce === 'zaplatit') zaplatPlatbu(b.dataset.id);
        // Výběr faktur a hromadné smazání, 31. srpna. Navazuje se sem
        // ze stejného důvodu jako všechno ostatní: seznam se skládá
        // řetězcem při každém překreslení a posluchač na zaškrtávátku
        // by s ním zmizel.
        if (akce === 'vyberPlatbu') prepniVyberPlatby(b.dataset.id);
        if (akce === 'vybratVse') vybratVsePlatby();
        if (akce === 'smazVybrane') zeptejSeSmazaniPlateb();
      });
    },

    kresli: function (el) {
      var p = D.penize();
      var o = D.obratRok();
      var m = D.dnes();

      // Datum z Panelu. Je to jen datum: obrazovka, na kterou vedlo,
      // byla celá o zapsaných hodinách a zanikla s nimi.
      pis(el, 'datum', D.DNY[m.getDay()] + ' ' + m.getDate() + '. ' + D.MESICE[m.getMonth()]);

      // Hlavní číslo podle vybraného období. Popisek se mění spolu s ním,
      // protože to nejsou dvě podoby jednoho čísla, ale dvě různá čísla:
      // hotovo je zaplaceno plus práce bez dokladu, obrat jenom zaplacené
      // faktury za kalendářní rok.
      if (obdobi === 'rok') {
        pis(el, 'mesic', 'Turnover, ' + o.rok);
        hlavniCislo(el, o.obrat);
      } else {
        pis(el, 'mesic', 'Done, ' + D.MESICE_1[m.getMonth()]);
        hlavniCislo(el, p.hotovo);
      }
      kresliObdobi(el);

      // Prázdno je stav, ne chyba: žádná faktura znamená uklizeno, ne
      // rozbito. Podmínku dřív zjemňovala ještě rozdělaná práce
      // (p.nefakturovano), ta ale stála na zapsaných hodinách a díl
      // Nefakturováno odešel z rozpadu s nimi. Limit DPH a rezerva
      // zůstávají, protože nula z dvou milionů je pořád platná odpověď.
      var prazdno = D.db.platby.length === 0;
      ukaz(el, 'rozpad', !prazdno);
      ukaz(el, 'prazdno', prazdno);

      // Troje peníze, každé se hýbe samo za sebe. Zaplacená faktura
      // jedny zvedne a druhé ubere, tak dosedne každé svým směrem.
      pisCislo(el, 'zaplaceno', D.cislo(p.zaplaceno));
      // K faktuře přišlo z Panelu a v rozpadu Cash chybělo. Se zaplaceným
      // dává dohromady přesně to, co stojí na klapkách: penize() počítá
      // hotovo jako zaplaceno plus nefakturovano.
      pisCislo(el, 'faktura', D.cislo(p.nefakturovano));
      pisCislo(el, 'poSplatnosti', D.cislo(p.poSplatnosti));
      // Po splatnosti je součástí čekajících peněz. Kdyby se ukázalo
      // obojí v plné výši, stálo by na panelu dvakrát totéž.
      pisCislo(el, 'ceka', D.cislo(Math.max(0, p.ceka - p.poSplatnosti)));
      propadniPoSplatnosti(el, p.poSplatnosti);

      kresliHori(el);
      kresliDPH(el, o);
      kresliDan(el, p);
      kresliPausaly(el);
      // Náklady se kreslí vždycky, i když paušály nad prázdnotou zmizely:
      // blok je teď živý zápis, ne doplněk paušálů.
      kresliNaklady(el);
      // Čtení spodní půlky desky: od koho peníze přišly, co dorazilo
      // naposledy a co se blíží. Každý bok se sám schová, když nemá
      // řádek jediný, protože prázdná skupina je výplň, ne údaj.
      kresliKlientiRozpad(el, m);
      kresliKfakturaciRozpad(el);
      kresliPosledniPlatby(el);
      kresliLhuty(el);
      // Úplný seznam faktur až za výtahy nahoře: ty odpovídají na "jak
      // na tom jsem", tenhle bok na "co v datech doopravdy leží".
      kresliVsePlatby(el);
      // Cashflow je cast Cash (vlna 1): cf sloty bydli na teto desce
      // a kresli je O.cashflow, ktery zustava. Danovy blok kresliDan
      // se nekresli jinak, dane resi vlna 4.
      window.Etalon.obrazovky.cashflow.kresli(el);
      // Zalozka az po vsech kreslicich: jen pridava skryti.
      kresliZalozku(el);
      // Řada dvanácti měsíců zůstává i nad prázdnou appkou: dvanáct stop
      // říká, že se měří rok a je zatím prázdný, kdežto schovaná řada by
      // tvrdila, že se rok neměří vůbec.
    }
  };

  // ============================================================
  // KASA, ROK A PŘEDPOVĚĎ
  //
  // Roční součet jede odometrem, ne klapkami: klapky patří pokladně
  // a ta je jen jedna. Odometr je počítadlo na hřídeli, tedy stav
  // za delší dobu.
  //
  // Předpověď má na téhle obrazovce dolní polovinu. 06-penize.md říká,
  // že výkyvy příjmů jsou pro freelancera větší bolest než papírování,
  // takže šest měsíců dopředu nejsou poznámka pod čarou.
  // ============================================================

  function prumernaZakazka() {
    var hotove = D.db.zakazky.filter(function (z) {
      return z.faze >= 6 && z.cena > 0;
    });
    if (!hotove.length) return 0;
    var soucet = hotove.reduce(function (a, z) { return a + z.cena; }, 0);
    return Math.round(soucet / hotove.length);
  }

  /** Sloupec jsou peníze plnou tuší. Obal .duo zůstal po druhé řadě,
      kterou byly odpracované hodiny obrysem; ta odešla s evidencí hodin.
      Struktura sedí s návrhovou pravdou ve fragmentu, protože sloupce se
      při dvanácti měsících nepřestavují, jen se do nich zapisuje. */
  function novySloupec() {
    var bar = document.createElement('div');
    bar.className = 'bar';
    var duo = document.createElement('span');
    duo.className = 'duo';
    var kc = document.createElement('i');
    kc.className = 'kc';
    duo.appendChild(kc);
    var pop = document.createElement('span');
    pop.className = 'pop';
    // Číslo nad sloupcem. Píše se jen tomu měsíci, na kterém zrovna
    // stojíme, viz kresliSloupce: dvanáct čísel vedle sebe je tabulka,
    // ne graf, a slilo by se to stejně jako dvanáct popisků.
    var cif = document.createElement('span');
    cif.className = 'cif';
    bar.appendChild(duo);
    bar.appendChild(pop);
    // Až za dvojici a popisek. Kód níž sahá na děti indexem, takže uzel
    // vložený dopředu posune duo i pop a obrazovka spadne. Stalo se to.
    bar.appendChild(cif);
    return bar;
  }

  /** Dvanáct měsíců zpátky.

      TŘI VĚCI, KTERÉ TOHLE OPRAVUJE, a všechny tři jsou změřené.

      1. VÝŠKA SE PSALA V BODECH, a to do konstanty, která neodpovídala
         ploše. Modul držel vyska 52, kdežto pás měl 74 bodů, z toho
         dvanáct na popisek a osm na jeho odsazení, tedy 54 dostupných.
         Rovnice mezi CSS a JS se rozešla o dva body a nikdo se to
         nedozvěděl, protože flex to tiše dorovnal. Teď se píšou procenta
         a výšku pásu drží jedině CSS přes --pas.

      2. NULA MĚLA TŘI BODY, tedy přesně tolik, kolik měl měsíc za 20 000
         Kč při stropu kolem 350 000. Prázdný měsíc se pak nedal odlišit
         od slabého, což je z těch dvou ta horší lež: slabý měsíc je věc
         k řešení, prázdný měsíc je věc k vysvětlení. Nula proto kreslí
         stopu, tedy rytinu na základně, přes třídu pusto.

      3. MĚŘÍTKO ŠLO PO MAXIMUM. Jedna doplacená zakázka za 900 000 proti
         běžným měsícům srazila zbytek roku na nerozeznatelné dlaždice.
         Strop teď jde po 95. percentil zaokrouhlený na hezké číslo a
         hlava, která přeteče, se usekne a přizná.

      Druhá řada, tedy odpracované hodiny obrysem, tu chvíli stála a odešla
      s evidencí hodin. Zbyla jedna veličina, jedna stupnice a plná tuš. */
  function kresliSloupce(el, mesice, prumer) {
    var host = q(el, 'sloupce');
    if (!host) return;
    var G = window.Etalon.graf;
    var sKc = G.stupnice(mesice.map(function (m) { return m.castka; }));

    // Šířka kresby se počítá z počtu sloupců, ne z plochy: dvanáct
    // měsíců je vždycky 234 bodů, na telefonu i na stole. Bez tohohle
    // brala pozice sloupce šířku z flex: 1 a vyšla na 26,25 bodu na
    // 402 proti 39,67 na 1440, změřeno. Pravidla drží grafy.css,
    // tady se jen řekne, kolik sloupců to je.
    G.osad(host, mesice.length);
    var ted = D.dnes();
    var stavba = host.childElementCount !== mesice.length;
    if (stavba) host.textContent = '';

    mesice.forEach(function (m, i) {
      var sloupec = stavba ? null : host.children[i];
      if (!sloupec) { sloupec = novySloupec(); host.appendChild(sloupec); }
      var duo = sloupec.children[0];
      // Výška se zapisuje do stávajícího dílu, ne do nového uzlu. Díl pak
      // dojede přechodem z pohyb.css, a při příchodu obrazovky vyrostou
      // sloupce ze základny po sobě zleva doprava, protože najezd() pustí
      // na celou řadu rozjezd. Přestavěná řada by obojí zahodila.
      var dilKc = G.pomer(m.castka, sKc.strop);
      duo.children[0].style.height = dilKc.toFixed(1) + '%';
      // Hodnota nad stropem se neškáluje dolů, usekne se a zoubek to přizná.
      duo.children[0].classList.toggle('usek', G.pretekla(m.castka, sKc.strop));
      sloupec.classList.toggle('pusto', dilKc === 0);
      sloupec.classList.toggle('hi', D.stejnyMesic(m.mesic, ted));

      // Popisek jen u čtvrtletí. Dvanáct popisků vedle sebe se na šířku
      // panelu nevejde a slilo by se to v šedý pruh, tak jsou popsané
      // jen hlavní dílky stupnice, stejně jako na skutečné stupnici.
      var mesic = m.mesic.getMonth();
      var popisek = mesic % 3 === 0 ? D.MESICE_3[mesic] : '';
      if (sloupec.children[1].textContent !== popisek) {
        sloupec.children[1].textContent = popisek;
      }
      // Číslo nese jedině tenhle měsíc. Bez něj se z výšky sloupce nedá
      // vyčíst vůbec nic: graf ukazoval tvar roku, ale ani jednu hodnotu,
      // a hodnota toho měsíce, ve kterém člověk stojí, je ta jediná,
      // kvůli které se na graf většinou dívá.
      var cifra = sloupec.querySelector('.cif');
      var mam = D.stejnyMesic(m.mesic, ted) && m.castka > 0;
      var text = mam ? D.cislo(m.castka) : '';
      if (cifra && cifra.textContent !== text) cifra.textContent = text;

      var titulek = m.nazev + ', ' + kc(m.castka);
      if (sloupec.title !== titulek) sloupec.title = titulek;
    });

    // Strop stupnice. Bez něj je pás bezrozměrný: sloupce se dají porovnat
    // mezi sebou, ale ne s ničím jiným, takže z grafu nejde přečíst, jestli
    // je nejvyšší měsíc padesát tisíc nebo půl milionu. Stojí to nula bodů,
    // leží to v pásu.
    var strop = q(el, 'strop');
    if (strop) {
      var t = sKc.strop > 0 ? D.cislo(sKc.strop) : '';
      if (strop.textContent !== t) strop.textContent = t;
      strop.hidden = !t;
    }

    // Ryska měsíčního průměru. Průměr stál dosud jen číslem pod grafem,
    // takže se nedalo poznat, které měsíce byly nad ním a které pod ním,
    // a přitom je to jediná otázka, kvůli které se na dvanáct sloupečků
    // dívá. Posouvá se procentem vlastní výšky, tedy plochy pásu, takže
    // ani ona nezná jedinou hodnotu v bodech.
    var ref = q(el, 'ref');
    if (ref) {
      var dil = G.pomer(prumer, sKc.strop);
      ref.hidden = !(dil > 0);
      if (dil > 0) ref.style.transform = 'translateY(-' + dil.toFixed(1) + '%)';
    }

    var popis = 'Twelve months back, income in full ink, ' +
      'the dashed line is the monthly average of ' + kc(prumer);
    if (host.getAttribute('aria-label') !== popis) host.setAttribute('aria-label', popis);
  }

  /** Předpověď po měsících. Jisté a vážené stojí každé zvlášť, protože
      sečíst je do jednoho čísla je přesně ta chyba, kvůli které se
      predpoved() přepisovala: vystavená faktura a poptávka s vahou deset
      procent nejsou stejné peníze. Řádek proto nese dvě čísla a součet
      v hlavičce je jen ten jistý. */
  function kresliPredpoved(el, pred) {
    var host = q(el, 'predpoved');
    if (!host) return;
    var jiste = pred.reduce(function (a, m) { return a + m.jiste; }, 0);
    var vazene = pred.reduce(function (a, m) { return a + m.vazene; }, 0);

    pisTise(el, 'predpovedSoucet', jiste > 0 ? 'Committed ' + kc(jiste) : 'nothing committed');

    var prazdno = jiste === 0 && vazene === 0;
    ukaz(el, 'predpovedPrazdno', prazdno);
    ukaz(el, 'predpoved', !prazdno);
    ukaz(el, 'predpovedPod', !prazdno);
    // Věta drží jeden řádek. Delší by odsunula odkaz pod okraj panelu.
    pis(el, 'predpovedPod', vazene > 0
      ? 'Weighted is an estimate by phase, it is not added up.'
      : 'The weighted pipeline is empty so far.');

    // Šest měsíců, šest řádků. Seznam se přestavuje po řádcích, protože
    // nová faktura mění jeden měsíc a zbytek předpovědi má zůstat stát.
    pred.forEach(function (m, i) { radekPredpovedi(host, i, m); });
    usekni(host, pred.length);
  }

  function radekPredpovedi(host, i, m) {
    var r = radek(host, i);
    var jmeno = r.firstElementChild;
    var castka = r.lastElementChild;
    if (jmeno.textContent !== m.nazev) jmeno.textContent = m.nazev;

    var trida = m.jiste > 0 ? 'v' : 'v muted';
    if (castka.className !== trida) castka.className = trida;

    // Jisté číslo má vlastní obal. Bez něj by se s ním přestavěl i vážený
    // díl, který visí ve stejné buňce, a zmizel by pokaždé, když se
    // jistého přidá nebo ubere.
    //
    // Když obal chybí, leží v buňce holý text z fragmentu, tedy návrhová
    // pravda. Ta se musí uklidit celá, jinak by nové číslo stálo vedle
    // starého a řádek by ukazoval obě.
    var cislo = castka.firstElementChild;
    if (!cislo || cislo.tagName !== 'SPAN') {
      castka.textContent = '';
      cislo = document.createElement('span');
      castka.appendChild(cislo);
    }
    // PRÁZDNÝ MĚSÍC ŘÍKÁ none, NE nic. Do vlny 13 tu stálo české slovo
    // a na plachtě Cash roku se kreslilo šestkrát pod sebou v jinak
    // anglické appce. Slovo je none, protože tak se prázdná hodnota
    // jmenuje o čtyři sta řádků výš (řádky 644 a 1089 téhož souboru)
    // i v 10-cas.js; nothing by byl třetí tvar téhož údaje.
    P.cislo(cislo, m.jiste > 0 ? D.cislo(m.jiste) : 'none');

    // Vážený díl visí pod jistým a je potlačený. Když není, řádek ho
    // nedrží prázdný: nula vážených není údaj.
    var vazene = castka.querySelector('i.vaz');
    if (m.vazene > 0) {
      if (!vazene) {
        vazene = document.createElement('i');
        vazene.className = 'vaz';
        castka.appendChild(vazene);
      }
      var text = (m.jiste > 0 ? '+ ' : '') + D.cislo(m.vazene) + ' weighted';
      if (vazene.textContent !== text) vazene.textContent = text;
    } else if (vazene) {
      castka.removeChild(vazene);
    }
  }

  /** Boky plochy Rok. Plocha měřila rok jen shora: graf a tři součty
      říkají, co BYLO, ale neříkají nic o tom, co z toho bude stát
      (limit DPH, daň) ani který měsíc rozhodl (nejlepší a nejhorší).
      Kreslí se jednou při otevření spolu se zbytkem plochy. */
  function kresliRokBoky(el, mesice, soucet) {
    // Rozpad VAT: obrat je jmenovatel pruhu na Cash, tady stojí vedle
    // limitu a zbytku, aby se rok četl i jako vzdálenost ke plátcovství.
    var o = D.obratRok();
    sloz(q(el, 'dphRozpad'),
      radekSeznamu('Turnover', D.cislo(o.obrat)) +
      radekSeznamu('Threshold', D.cislo(o.limit)) +
      radekSeznamu('Left', D.cislo(o.zbyva)));

    // Daň a paušál. Všechno už appka ví z nastavení, takže se nic
    // nepočítá podruhé: daň jde z odtoku(), režim a sazba z nastavení,
    // paušál z péče. Je to kontext roku, ne druhé hlavní číslo.
    var n = D.db.nastaveni;
    var od = D.odtok();
    // Popisek se ptá vypoctu, ne prepinace, viz kresliDan vyse.
    // Flat tax jen kdyz se pausal fakt pocita, jinak zaloha.
    var pausalni = D.danPausal();
    var mesicne = D.pausalniPrijem();
    sloz(q(el, 'danPausal'),
      radekSeznamu(pausalni ? 'Flat tax' : 'Tax reserve', kc(od.dan)) +
      radekSeznamu('Mode', pausalni ? 'fixed amount'
        : n.rezerva + ' % of income') +
      radekSeznamu('Retainers',
        mesicne > 0 ? kc(mesicne) + ' a month' : 'none') +
      radekSeznamu('No retainer', D.kusy(klientuBezPausalu(), 'client')));

    // Nejlepší a nejhorší měsíc. Graf ukazuje tvar roku, ale ne jména:
    // extrémní měsíc je ten, kvůli kterému se člověk ptá "co se tehdy
    // stalo", a to chce datum, ne výšku sloupce. Nad prázdným rokem je
    // otázka bez odpovědi, tak bok zmizí celý.
    ukaz(el, 'bokExtemy', soucet > 0);
    if (soucet > 0) {
      var nej = mesice.reduce(function (a, m) {
        return m.castka > a.castka ? m : a;
      }, mesice[0]);
      var nejhur = mesice.reduce(function (a, m) {
        return m.castka < a.castka ? m : a;
      }, mesice[0]);
      sloz(q(el, 'extemy'),
        radekSeznamu('Best', D.cislo(nej.castka), nej.nazev) +
        radekSeznamu('Worst', D.cislo(nejhur.castka), nejhur.nazev));
    }
  }

  /** Rok a předpověď. Plocha se překresluje jednou, při otevření: data se
      pod ní za tu chvíli nemají jak změnit, protože se na ní nedá nic
      zmáčknout. Kdyby jednou mohla, stačí zavolat kresliRok(el) znovu. */
  function kresliRok(el) {
    var mesice = D.rok();
    var soucet = mesice.reduce(function (a, m) { return a + m.castka; }, 0);
    var nejlepsi = mesice.reduce(function (a, m) {
      return m.castka > a.castka ? m : a;
    }, mesice[0] || { castka: 0, nazev: '' });

    // Odometr dostane hotový řetězec i s mezerami v tisících. Kde se
    // dělí tisíce, ví data.js, ne pohyb.
    var text = D.cislo(soucet);
    var host = q(el, 'soucet');
    if (host) {
      // Nad deset milionů už se číslo do šířky panelu nevejde. Zmenší
      // se počítadlo, ne panel.
      host.classList.toggle('uzke', text.replace(/[^0-9]/g, '').length >= 8);
      P.odometr(host, text);
    }

    // Prázdno je stav, ne chyba. Graf a čísla se počítají tak jako tak,
    // jen se schovají: kresli musí skončit vždycky stejně, ať se pustí
    // v jakémkoliv pořadí. Schovává se celý graf i s ryskou průměru,
    // ne jen řada sloupců: samotná ryska nad prázdnem by byla čára,
    // která nemá co protínat.
    var prazdno = soucet === 0;
    ukaz(el, 'graf', !prazdno);
    ukaz(el, 'staty', !prazdno);
    ukaz(el, 'prazdno', prazdno);

    var prumer = mesice.length ? Math.round(soucet / mesice.length) : 0;
    kresliSloupce(el, mesice, prumer);
    kresliRokBoky(el, mesice, soucet);
    pisCislo(el, 'prumer', D.cislo(prumer));
    pisCislo(el, 'nejlepsi', D.cislo(nejlepsi.castka));
    pisCislo(el, 'zakazka', D.cislo(prumernaZakazka()));
    // Který měsíc to byl, se do třetiny šířky panelu nevejde. Popisek
    // proto zůstává krátký a jméno měsíce nese název prvku.
    var popis = q(el, 'nejlepsiPopis');
    if (popis) popis.title = 'Best month, ' + nejlepsi.nazev;

    kresliPredpoved(el, D.predpoved());
  }

  window.Etalon.plochy['kasa-rok'] = function () {
    var el = plocha('kasa-rok', 'Year and forecast', 's-kasa-rok');
    if (el) kresliRok(el);
  };

  // ============================================================
  // PODKLAD K FAKTUŘE
  //
  // Obrazovka má tři stavy a všechny tři jsou normální provoz:
  //   podklad     je co vystavit, tlačítko vystaví
  //   vystaveno   faktura leží u klienta a čeká na zaplacení
  //   prázdno     není co fakturovat, a to se řekne, ne zamlčí
  //
  // Prázdná faktura se nevystaví nikdy. Je to jediné místo v appce,
  // kde tlačítko odmítne úkon a zavrtí hlavou.
  // ============================================================

  // Účet, na který se platí. Zatím není v nastavení, takže tady je
  // jediné místo, kde se přepíše. Do QR jde tak, jak stojí.
  var UCET = 'CZ6508000000192000145399';

  // Kterou zakázku má obrazovka rozdělanou. Není to data, je to poloha
  // ovladače, tak zůstává v modulu a nikam se neukládá.
  var drzena = null;

  function vystavenoZakazky(id) {
    return D.db.platby.reduce(function (a, p) {
      return (p.zakazka === id && p.vystaveno) ? a + p.castka : a;
    }, 0);
  }

  /** Co z zakázky už klient zaplatil, tedy peníze, které dorazily.
      Vedle vystavenoZakazky výš: to je papír, tohle jsou peníze na
      účtu, a rozdíl mezi nimi je přesně to, na co se čeká. */
  function placenoZakazky(id) {
    return D.db.platby.reduce(function (a, p) {
      return (p.zakazka === id && p.zaplaceno) ? a + p.castka : a;
    }, 0);
  }

  /** Boky podkladu: souhrn zakázky, stav plateb k faktuře a lhůta.
      Podklad sám ukazuje jednu částku a jeden rozpis; boky doplňují
      kontext, kvůli kterému se člověk rozhodne, jestli vystavit teď,
      počkat, nebo nejdřív zabrnkat klientovi. Kreslí se při každém
      překreslení plochy, tedy i po úkonu. */
  function kresliFakturaBoky(el, z, k) {
    var jmeno = D.jmenoKlienta(z.klient) || z.nazev;
    var placeno = placenoZakazky(z.id);
    var vystaveno = vystavenoZakazky(z.id);

    // Souhrn zakázky. Cena je dohoda, zaplaceno je fakt, rozdíl mezi
    // nimi je práce, kterou je pořád potřeba dostat na účet.
    ukaz(el, 'bokSouhrn', true);
    sloz(q(el, 'souhrnZakazky'),
      radekSeznamu('Client', esc(jmeno)) +
      radekSeznamu('Price', z.cena > 0 ? kc(z.cena) : 'not set') +
      radekSeznamu('Paid', kc(placeno)) +
      radekSeznamu('Invoiced', kc(vystaveno)));

    // Stav plateb k faktuře. Čeká je to, co je vystavené a ještě
    // nedorazilo; po splatnosti se z něj vyčlení vlastní řádek,
    // protože to je jediná položka, která si žádá reakci dnes.
    ukaz(el, 'bokStavPlateb', true);
    var ceka = D.db.platby.reduce(function (a, p) {
      return (p.zakazka === z.id && p.vystaveno && !p.zaplaceno &&
              D.zDne(p.splatnost) >= D.dnes()) ? a + p.castka : a;
    }, 0);
    var poSplatnostiCelkem = D.db.platby.reduce(function (a, p) {
      return (p.zakazka === z.id && p.vystaveno && !p.zaplaceno &&
              D.zDne(p.splatnost) < D.dnes()) ? a + p.castka : a;
    }, 0);
    sloz(q(el, 'stavPlateb'),
      radekSeznamu('To invoice', kc(Math.max(0, k.castka))) +
      radekSeznamu('Waiting', kc(ceka)) +
      radekSeznamu('Overdue', kc(poSplatnostiCelkem)));

    // Lhůta a co přijde po ní. Podklad má splatnost až před sebou
    // (čtrnáct dní od dneška), vystavená faktura svůj den už nese.
    // Věta říká následek, ne jen datum: po splatnosti faktura začne
    // hořet v kontrolce na Cash, dokud se nezaplatí.
    ukaz(el, 'bokLhuta', true);
    if (k.castka > 0) {
      pis(el, 'lhutaText', 'Due ' + D.datum(dnesPlus(14)) +
        ', in 14 days. After it passes, the invoice rings on Cash ' +
        'until it is paid.');
    } else {
      pis(el, 'lhutaText', poSplatnostiCelkem > 0
        ? 'Past due already. It rings on Cash until it is paid; the QR ' +
          'code above works as a reminder.'
        : 'After the due date the invoice rings on Cash until it is paid.');
    }
  }

  /** Vystavená a nezaplacená faktura zakázky. Nejdřív ta nejnaléhavější,
      tedy s nejstarší splatností. */
  function otevrenaPlatba(id) {
    var otevrene = D.db.platby.filter(function (p) {
      return p.zakazka === id && p.vystaveno && !p.zaplaceno && p.cislo;
    }).sort(function (a, b) { return a.splatnost < b.splatnost ? -1 : 1; });
    return otevrene[0] || null;
  }

  /** Pořadí, ve kterém se nabízí zakázka k fakturaci. Nahoře to, co jde
      vystavit hned, pak to, co u klienta leží nezaplacené.

      Třetí patro, tedy rozdělaná práce, ze které faktura teprve bude,
      odešlo se škrtem hodin. Stálo na D.rozpracovano(), a to počítalo
      hodnotu odvedené práce z odpracovaných hodin. Appka po škrtu nemá
      čím odvedenou práci měřit, umí měřit jen sjednanou a vystavenou,
      a předstírat rozpracovanost podílem z ceny by bylo vymýšlení čísla. */
  function kandidati() {
    return D.db.zakazky.map(function (z) {
      var castka = D.kFakturaci(z);
      var otevrena = otevrenaPlatba(z.id);
      return {
        z: z,
        castka: castka,
        otevrena: otevrena,
        vaha: castka > 0 ? 0 : (otevrena ? 1 : 3)
      };
    }).filter(function (k) {
      return k.vaha < 3;
    }).sort(function (a, b) {
      if (a.vaha !== b.vaha) return a.vaha - b.vaha;
      return b.castka - a.castka;
    });
  }

  /** Která zakázka je na podkladu. Přednost má ta, na kterou se někdo
      ptá jménem, jinak první v pořadí.

      Zakázka, ze které vystavit nejde a nic po ní u klienta neleží, se
      sem nedostane ani na jméno. Dřív se pro takovou skládala náhradní
      položka s vahou 2 a obrazovka na ni měla třetí stav, rozdělanou
      práci z hodin; s hodinami odešlo obojí a náhradní položka by dnes
      znamenala obrazovku bez částky, bez rozpisu a bez splatnosti. Tudy
      se navíc nikdo nechodí: na podklad vede zkratka Vystavit podklad
      a nález R5, a obě nabízejí jedině zakázku, ze které je co
      vystavit. */
  function vyberZakazku() {
    // Do sloučení obrazovek se ptaná zakázka brala z argumentu obrazovky
    // (a.arg). Podklad obrazovka není, takže by a.arg nesl argument Cash,
    // tedy nic. Jméno drží jedině drzena a zapisuje ho otvírák plochy.
    var id = drzena;
    var moznosti = kandidati();
    if (id) {
      var nalez = moznosti.filter(function (k) { return k.z.id === id; })[0];
      if (nalez) return nalez;
    }
    return moznosti[0] || null;
  }

  /** Rozpis z fáze. Jediný rozpis, který podklad zná, a je to řádek
      s tím, za co se platí: fáze, nebo doplatek, když už je na zakázce
      něco vystaveno. Vedle stával rozpis z hodin, řádek na každý popis
      práce s odpracovanou dobou a její cenou; odešel s evidencí hodin,
      protože kdo hodiny neúčtuje, nemá je co klientovi na podkladu
      vypisovat. Částka je od téhle chvíle jediná: sjednaná cena
      zakázky po předání minus to, co už je vystaveno. */
  function rozpisZFaze(z, castka) {
    var uz = vystavenoZakazky(z.id);
    return [
      { nazev: z.nazev, pod: uz > 0 ? 'final payment' : D.FAZE[z.faze], castka: castka }
    ];
  }

  /** Rozpis vystavené faktury. Splatnost tady není, ta stojí pod QR
      kódem, kde na ní záleží nejvíc. */
  function rozpisZPlatby(p) {
    return [
      { nazev: 'Invoice', pod: '', text: p.cislo },
      { nazev: 'Issued', pod: '', text: D.datum(p.vystaveno) }
    ];
  }

  // Delší rozpis se nekrátí písmem, ale počtem řádků. Zbytek se sečte
  // do jednoho řádku, aby podklad zůstal na jedné obrazovce.
  var ROZPIS_STROP = 3;

  function kresliRozpis(el, polozky) {
    var host = q(el, 'rozpis');
    if (!host) return;
    var ukazat = polozky;
    if (polozky.length > ROZPIS_STROP) {
      var zbytek = polozky.slice(ROZPIS_STROP - 1);
      var soucet = zbytek.reduce(function (a, x) { return a + (x.castka || 0); }, 0);
      ukazat = polozky.slice(0, ROZPIS_STROP - 1).concat([{
        nazev: 'More items',
        pod: D.kusy(zbytek.length, 'item'),
        castka: soucet
      }]);
    }
    // Rozpis se přestavuje po řádcích. Přestavěná tabulka by při každé
    // změně dat zahodila stisk pod prstem i rozjeté číslo, a rozpis se
    // překresluje i tehdy, když se změnila jenom jedna položka.
    ukazat.forEach(function (x, i) {
      var r = radekTabulky(host, i);
      var jmeno = r.firstElementChild;
      var hodnota = r.lastElementChild;

      // Popis je uvnitř jména, ne vedle: je to jeho upřesnění, ne druhá
      // hodnota řádku. Buňka se skládá jen tehdy, když se opravdu změnila.
      var pod = x.pod || '';
      var obsah = x.nazev + '\n' + pod;
      if (jmeno.dataset.slozeno !== obsah) {
        jmeno.dataset.slozeno = obsah;
        jmeno.textContent = x.nazev;
        if (pod) {
          var doplnek = document.createElement('span');
          doplnek.className = 'muted';
          doplnek.textContent = pod;
          jmeno.appendChild(doplnek);
        }
      }

      // Hodnota je buď částka, nebo hotový zápis, třeba číslo faktury.
      // Obojí dosedne stejně: přestaví se jen ta část, která se změnila.
      P.cislo(hodnota, x.text !== undefined ? x.text : D.cislo(x.castka));
    });
    usekni(host, ukazat.length);
  }

  /** Řetězec české QR platby, standard SPD 1.0. Zpráva jde bez
      diakritiky a bez hvězdičky: hvězdička odděluje pole a diakritika
      není v povolené sadě, takže by kód sice vznikl, ale banka by ho
      přečetla jinak, než jak byl napsaný. Zpráva je krátká schválně.
      Delší řetězec znamená vyšší verzi kódu, tedy víc modulů na stejné
      ploše štítku, a nakonec kód, který čtečka nechytne. */
  function spd(castka, zprava) {
    return 'SPD*1.0*ACC:' + UCET +
      '*AM:' + Math.round(castka) +
      '*CC:CZK' +
      '*MSG:' + bezDiakritiky(zprava).slice(0, 60);
  }

  function bezDiakritiky(s) {
    var t = String(s || '');
    if (t.normalize) t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return t.replace(/[^\x20-\x7E]/g, '').replace(/\*/g, ' ').trim();
  }

  function kresliQR(el, castka, zprava) {
    var host = q(el, 'qr');
    if (!host) return;
    if (!(castka > 0) || !QR) {
      if (host.dataset.qr !== undefined) delete host.dataset.qr;
      host.innerHTML = '';
      return;
    }
    QR.kresli(host, spd(castka, zprava));
  }

  /** Částka je hlavní číslo podkladu, tak jede odometrem: po vystavení
      i po zaplacení se počítadlo protočí na novou hodnotu a západka
      dosedne. Klapky se sem nehodí, ty patří pokladně a ta je jedna.
      Když není co fakturovat, počítadlo se vyprázdní, ne schová: schová
      se celý podklad a na jeho místě stojí věta. */
  function hlavniCastka(el, text) {
    P.odometr(q(el, 'castka'), text);
  }

  /** Ke které zakázce. Seznam stojí na TÉŽE ploše, ne v druhé plachtě:
      v appce je právě jeden uzel id="plocha" a plachta() přepisuje jeho
      innerHTML, takže plachta otevřená z plachty tu první zahodí. Do
      sloučení obrazovek to byla obrazovka a druhá plachta z ní vyjet
      mohla; jako plocha už ne.

      Kreslí se od dvou kandidátů výš. Jeden řádek, který vede na to, co
      už je na ploše vidět, je ovladač bez účinku. */
  /* Podle čeho je výběr zakázky seřazený. Výchozí je částka sestupně, tedy
     totéž pořadí, jaké vrací kandidati(): největší nevyfakturovaná práce
     první. Řazení drží modul, ne data: je to pohled na tentýž seznam.

     Řazení má jenom výběr, ne rozpis. Rozpis má nejvýš tři řádky
     (ROZPIS_STROP výš) a řadítko nad třemi řádky je ovladač, po kterém se
     nic nepozná. */
  var razeniVyberu = { sloupec: 'castka', smer: -1 };

  function castkaKandidata(k) {
    return k.castka > 0 ? k.castka : (k.otevrena ? k.otevrena.castka : 0);
  }

  function seradKandidaty(moznosti) {
    var sl = razeniVyberu.sloupec;
    var sm = razeniVyberu.smer;
    // Kopie, ne řazení na místě: kandidati() vrací čerstvé pole, ale
    // pořadí z něj čte i vyberZakazku(), a to má zůstat věcné.
    return moznosti.slice().sort(function (a, b) {
      if (sl === 'zakazka') {
        var ja = String(a.z.cislo || '');
        var jb = String(b.z.cislo || '');
        if (ja === jb) return 0;
        return sm * (ja < jb ? -1 : 1);
      }
      return sm * (castkaKandidata(a) - castkaKandidata(b));
    });
  }

  /** Přehození řazení. Druhé ťuknutí na týž sloupec otočí směr, ťuknutí
      na jiný sloupec začne tím směrem, který u něj dává smysl: u čísla
      zakázky vzestupně, u částky sestupně, protože se hledá ta největší. */
  function prehodRazeni(sloupec) {
    if (!sloupec) return;
    if (razeniVyberu.sloupec === sloupec) razeniVyberu.smer = -razeniVyberu.smer;
    else {
      razeniVyberu.sloupec = sloupec;
      razeniVyberu.smer = (sloupec === 'castka') ? -1 : 1;
    }
    Z.cvak('kov');
  }

  /** Šipka v hlavičce a stav pro odečítač. aria-sort nese jen ten sloupec,
      podle kterého se opravdu řadí; ostatní hlásí none, ne prázdno, aby
      bylo poznat, že se řadit dají taky. */
  function kresliRazeni(el) {
    var vse = el.querySelectorAll('[data-akce="razeni"]');
    [].forEach.call(vse, function (h) {
      var moje = h.dataset.sloupec === razeniVyberu.sloupec;
      h.setAttribute('aria-sort', moje
        ? (razeniVyberu.smer > 0 ? 'ascending' : 'descending')
        : 'none');
    });
  }

  function kresliVyber(el, ted) {
    var moznosti = kandidati();
    ukaz(el, 'vyberBlok', moznosti.length > 1);
    var host = q(el, 'vyber');
    if (!host || moznosti.length < 2) return;
    host.innerHTML = seradKandidaty(moznosti).map(function (k) {
      var stav = k.castka > 0 ? D.cislo(k.castka) + ' Kč'
        : 'issued ' + D.cislo(k.otevrena.castka);
      var jmeno = k.z.cislo + ' ' + (D.jmenoKlienta(k.z.klient) || k.z.nazev);
      var tady = ted && k.z.id === ted.z.id;
      // Řádek, na kterém se právě stojí, se nedá zmáčknout: ovladač, který
      // vede na to, co je vidět, je slepý. Hlásí se to i čtečce.
      return '<tr' + (tady ? ' aria-selected="true"'
          : ' data-akce="volba" data-id="' + esc(k.z.id) + '"') +
        '><td>' + esc(jmeno) + '</td>' +
        '<td class="cislo' + (tady ? '' : ' muted') + '">' + esc(stav) + '</td></tr>';
    }).join('');
    kresliRazeni(el);
  }

  function kresliFakturu(el) {
    var k = vyberZakazku();
    kresliVyber(el, k);

    ukaz(el, 'prazdno', !k);
    ukaz(el, 'telo', !!k);
    if (!k) {
      pis(el, 'klient', 'Nothing to invoice');
      hlavniCastka(el, '');
      pis(el, 'pod', 'No job');
      pis(el, 'splatnost', '');
      kresliStav(el, '', '');
      kresliRozpis(el, []);
      kresliQR(el, 0, '');
      pis(el, 'akce', 'Issue');
      return;
    }

    var z = k.z;
    var jmeno = D.jmenoKlienta(z.klient) || z.nazev;
    pis(el, 'klient', jmeno);
    // Boky patří zakázce, tak se kreslí v obou živých stavech plochy,
    // podklad i vystaveno; v prázdnu zmizí spolu s tělem.
    kresliFakturaBoky(el, z, k);

    if (k.castka > 0) {
      // Podklad. Je co vystavit, tlačítko to udělá.
      hlavniCastka(el, D.cislo(k.castka));
      // Typ ceny zanikl, tak se nepíše. Zůstává fáze, tedy to, za co
      // se platí, stejným tvarem jako u vystavené faktury.
      pis(el, 'pod', 'Job ' + z.cislo + ', ' + D.FAZE[z.faze]);
      // Podklad, ze kterého se teprve vystavuje, žádný stav dokladu nemá:
      // doklad ještě není. Štítek se proto nekreslí, místo aby hlásil
      // prázdno.
      kresliStav(el, '', '');
      kresliRozpis(el, rozpisZFaze(z, k.castka));
      pis(el, 'splatnost', 'Due ' + D.datum(dnesPlus(14)) + ', in 14 days');
      kresliQR(el, k.castka, 'Zakazka ' + z.cislo);
      pis(el, 'akce', 'Issue');
    } else if (k.otevrena) {
      // Vystaveno. Faktura leží u klienta, QR je to, co se mu pošle.
      var p = k.otevrena;
      var poSplatnosti = D.zDne(p.splatnost) < D.dnes();
      hlavniCastka(el, D.cislo(p.castka));
      // Stav odešel z věty do štítku: ve větě se dal přečíst až za číslem
      // faktury, na štítku se pozná barvou dřív, než se začne číst.
      pis(el, 'pod', 'Invoice ' + p.cislo);
      kresliStav(el, poSplatnosti ? 'Overdue' : 'Waiting',
        poSplatnosti ? 'pozor' : 'varovani');
      kresliRozpis(el, rozpisZPlatby(p));
      pis(el, 'splatnost', 'Due ' + D.datum(p.splatnost) + ', ' + D.zbyva(p.splatnost));
      kresliQR(el, p.castka, 'Faktura ' + p.cislo);
      pis(el, 'akce', 'Mark paid');
    }
    // Třetí stav, rozdělaná práce, tady stával a je smazaný, ne
    // schovaný. Po zrušení rozpracovano() by byl nedosažitelný:
    // nenulové rozpracováno by znamenalo nenulové kFakturaci a to
    // chytne první větev. Plocha je dvoustavová, podklad a vystaveno,
    // plus prázdno.
  }

  /** Štítek stavu dokladu. Prázdný text štítek schová, ne vyprázdní:
      štítek bez slova je barevná skvrna bez významu. */
  function kresliStav(el, text, druh) {
    var chip = q(el, 'stav');
    if (!chip) return;
    ukaz(el, 'stav', !!text);
    if (!text) return;
    var trida = 'q-chip mala' + (druh ? ' ' + druh : '');
    if (chip.className !== trida) chip.className = trida;
    if (chip.textContent !== text) chip.textContent = text;
  }

  /** Kostra na dobu, kdy se čeká na číslo dokladu z databáze. Je to
      jediné skutečné čekání na data v celém modulu: ostatní čísla se
      počítají v telefonu a čekat se na ně nedá, takže by kostra jinde
      byla lež o tom, že se něco načítá.

      Podklad se na tu dobu schová celý a kostra drží jeho tvar, aby po
      návratu obsahu nic neposkočilo. Sáhne se na .stage, ne na tělo:
      posluchač úkonu visí na těle plachty, ale kostra i oznámení leží
      vedle něj. */
  function ukazCekani(tlacitko, ceka) {
    var el = tlacitko && tlacitko.closest ? tlacitko.closest('.stage') : null;
    if (!el) return;
    ukaz(el, 'ceka', ceka);
    ukaz(el, 'telo', !ceka);
  }

  // Jak dlouho stojí oznámení na ploše. MUI Snackbar má autoHideDuration
  // pro krátkou zprávu 4000 ms; odchod je 195 ms, tedy leavingScreen
  // z pohyb.css, a je kratší než příchod, protože přečtené oznámení
  // nemá co dojíždět.
  var OZNAM_DOBA = 4000;
  var OZNAM_ODCHOD = 195;
  var oznamCas = null;

  /** Oznámení o hotovém úkonu (MUI Snackbar). Leží na ploše v toku, ne
      nad ní: knihovna dává oznámení tvar, ne umístění, a vlastní
      polohování by byla nová kresba. Pod tlačítkem je zároveň tam, kam
      se člověk po ťuknutí dívá. */
  function oznam(tlacitko, text) {
    var el = tlacitko && tlacitko.closest ? tlacitko.closest('.stage') : null;
    if (!el) return;
    var host = q(el, 'toast');
    if (!host) return;
    if (oznamCas) { clearTimeout(oznamCas); oznamCas = null; }
    host.classList.remove('odchazi');
    host.textContent = text;
    ukaz(el, 'toast', true);
    oznamCas = setTimeout(function () {
      host.classList.add('odchazi');
      oznamCas = setTimeout(function () {
        host.classList.remove('odchazi');
        host.hidden = true;
        oznamCas = null;
      }, OZNAM_ODCHOD);
    }, OZNAM_DOBA);
  }

  /** Otevření plochy. Ovládání se navazuje na tělo plachty, ne na
      obrazovku: plachta se při každém otevření skládá znovu, takže si
      s sebou nese i své posluchače a nic nezůstane viset na starém uzlu.

      Úkon plochu překreslí sám. Obrazovka pod ní se překreslí rámem přes
      zmen(), ale plachta žádnou kresli() nemá a bez tohohle by po
      vystavení pořád hlásila Vystavit. */
  function otevriFakturu() {
    var el = plocha('faktura', 'Invoice draft', 's-faktura');
    if (!el) return;
    el.addEventListener('click', function (e) {
      var t = e.target.closest('[data-akce]');
      if (!t) return;
      // Úkon si překreslení říká sám, a to callbackem: vydání čísla
      // faktury je čekání na databázi, takže mezi ťuknutím a hotovou
      // fakturou leží kostra. Kdyby se překreslovalo hned za voláním,
      // přepsalo by kostru zpátky na podklad ještě dřív, než databáze
      // odpoví.
      if (t.dataset.akce === 'hlavni') { hlavniUkon(t, function () { kresliFakturu(el); }); }
      if (t.dataset.akce === 'volba') { drzena = t.dataset.id; kresliFakturu(el); }
      if (t.dataset.akce === 'razeni') { prehodRazeni(t.dataset.sloupec); kresliFakturu(el); }
      // Ruční faktura, vlna 6. Formulář nahradí podklad na téže plachtě,
      // protože appka má jedinou vysunutou plochu; po zavření se člověk
      // vrátí na Cash pod ní.
      if (t.dataset.akce === 'nova') { otevriNovouFakturu(t); }
    });
    // Hlavička tabulky je th, ne tlačítko, takže si klávesnici obsluhuje
    // sama: tabulátor ji potká přes tabindex a Enter nebo mezerník ji
    // přehodí, tedy stejně jako tlačítko. Bez tohohle by se dalo řazení
    // přehodit jenom prstem.
    el.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var t = e.target.closest ? e.target.closest('[data-akce="razeni"]') : null;
      if (!t) return;
      e.preventDefault();
      prehodRazeni(t.dataset.sloupec);
      kresliFakturu(el);
    });
    kresliFakturu(el);
  }

  /* Cesty sem vedou tři a všechny tři volají jdi('faktura', id) jako
     dřív: rytá řádka v boku Cash, tlačítko Vystavit podklad v detailu
     zakázky (10-cas.js) a zkratka v Actions (78-ukony.js). Podklad patří
     k penězům, takže se pod plochou nejdřív postaví Cash: po zavření
     plachty tažením dolů zůstane člověk tam, kam podklad patří, a ne na
     obrazovce, ze které odešel. */
  window.Etalon.plochy.faktura = function (id) {
    var a = A();
    if (!a) return;
    if (id) drzena = id;
    if (a.aktualni !== 'kasa') a.jdi('kasa');
    otevriFakturu();
  };

  /** Hlavní úkon podkladu. Hotovo se volá na každém konci, i na tom
      neúspěšném: plocha se musí překreslit vždycky, jinak by po odmítnutí
      zůstala viset kostra. */
  function hlavniUkon(tlacitko, hotovo) {
    hotovo = hotovo || function () {};
    var k = vyberZakazku();
    if (!k) { odmitni(tlacitko, 'Nothing to invoice'); hotovo(); return; }

    // Vystavená faktura se nevystavuje podruhé, ta se jen odškrtne jako
    // zaplacená. Je to druhý konec téže cesty, proto tlačítko jedno.
    if (k.castka <= 0 && k.otevrena) {
      var zaplaceno = k.otevrena.castka;
      D.zaplat(k.otevrena.id);
      Z.cvak('kov');
      hotovo();
      // Oznámení místo hlášky pod lištou. Dvě potvrzení téhož úkonu na
      // dvou místech naráz jsou o jedno moc, a oznámení stojí na téže
      // ploše, kde se ťuklo. Odmítnutí zůstává v hlášce: to je chyba,
      // a ta patří tam, kde ji appka hlásí odjakživa.
      oznam(tlacitko, 'Paid, ' + kc(zaplaceno));
      return;
    }

    drzena = k.z.id;

    // ČÍSLO DOKLADU VYDÁVÁ DATABÁZE, ne maximum plus jedna v prohlížeči.
    // Dva lidé nebo dvě zařízení jinak vyrobí totéž číslo faktury, a to
    // je účetní problém, ne technický detail (rozhodnutí 4 v hlavičce
    // migrace 0001). DŮSLEDEK: fakturovat bez signálu přestalo jít, je
    // to záměr z backlogu a věta to říká rovnou.
    //
    // Přístroj, který k databázi přihlášený není, si číslo počítá dál
    // sám: nesdílí data s nikým, takže nemá s kým se srazit. Pozná se to
    // podle prázdného čísla a prázdné věty, viz cisloFaktury() v
    // preview/sklad.js. Sestavení bez skladu se chová stejně.
    var S = window.Etalon.sklad;
    if (!S) {
      // Sestavení bez skladu na přihlášeném přístroji. Číslo nemá kdo
      // vydat a data.js si ho přihlášenému nevymýšlí, takže by faktura
      // tiše nevznikla a obrazovka by lhala větou "Není co fakturovat".
      if (D.prihlasen && D.prihlasen()) {
        odmitni(tlacitko, 'This build cannot issue an invoice number.');
        hotovo();
        return;
      }
      vystav(tlacitko, k, '', hotovo);
      return;
    }
    // Tady a nikde jinde v modulu se čeká na data. Číslo vydává databáze,
    // takže mezi ťuknutím a hotovou fakturou je prodleva sítě a na tu
    // dobu drží tvar podkladu kostra.
    ukazCekani(tlacitko, true);
    S.cisloFaktury(function (cislo, veta) {
      ukazCekani(tlacitko, false);
      if (veta) { odmitni(tlacitko, veta); hotovo(); return; }
      vystav(tlacitko, k, cislo, hotovo);
    });
  }

  function vystav(tlacitko, k, cislo, hotovo) {
    hotovo = hotovo || function () {};
    var castka = D.fakturuj(k.z.id, cislo);
    if (!castka) { odmitni(tlacitko, 'Nothing to invoice'); hotovo(); return; }
    Z.cvak('cedule');
    hotovo();
    oznam(tlacitko, 'Issued, ' + kc(castka));
  }

  function odmitni(tlacitko, text) {
    P.zamitni(tlacitko);
    Z.cvak('chyba');
    rekni(text);
  }

  // ============================================================
  // VÝDAJE A RUČNÍ FAKTURA
  //
  // Vlna 6 (docs/26-vlna6.md, G2). Dva formuláře, oba na plachtě,
  // protože appka má jedinou vysunou plochu a plachta z plachty tu
  // první zahodí, což je známá vlastnost, ne vada: po zavření se
  // člověk vrátí pod ni, tedy na Cash.
  //
  // Pole stojí na .q-pole z knihovny (MUI TextField) s plovoucím
  // popiskem, výběr na .q-chip.klik a opakování na .q-vypinac. Nic
  // se tu nekreslí ručně: kategorie je volba jedné z pevné sady,
  // takže chipy jsou přesný tvar.
  // ============================================================

  /** Kategorie výdajů. Klíče rovnou anglicky: ukládají se do dat tak,
      jak stojí tady, a zobrazují se bez překladu, protože jde o nová
      data, ne o překlad starých polí. */
  var KATEGORIE = ['Software', 'Hardware', 'Marketing', 'Office',
                   'Taxes', 'Other'];

  /** Třída pro styl formuláře na .stage plachty. Selektory v
      09-kasa.html míří na ni, protože plachta třídou obrazovky
      neoplývá. */
  function oznamTridu(telo, trida) {
    var stage = telo && telo.closest ? telo.closest('.stage') : null;
    if (stage) stage.classList.add(trida);
  }

  /** Jeden chip výběru. Vybranost nese aria-pressed, barvu k ní přidává
      CSS; čtečka tak přečte stav i bez vidění. */
  function chip(k, vybrany) {
    return '<button class="q-chip klik mala" type="button" aria-pressed="' +
      (k === vybrany ? 'true' : 'false') + '">' + esc(k) + '</button>';
  }

  function vybranaVolba(obal) {
    return obal ? obal.querySelector('[aria-pressed="true"]') : null;
  }

  function vyberVolbu(obal, chipEl) {
    if (!obal || !chipEl) return;
    [].forEach.call(obal.querySelectorAll('[aria-pressed]'), function (b) {
      b.setAttribute('aria-pressed', b === chipEl ? 'true' : 'false');
    });
  }

  /** Posluchač pro skupinu chipů i pro přepínač. Vrací nic, jen navěsí;
      formulář žije do zavření plachty a s ní zmizí, takže si posluchače
      může dovolit přímo na prvcích. */
  function napojVybery(telo) {
    telo.addEventListener('click', function (e) {
      var c = e.target.closest('[aria-pressed]');
      if (c && c.parentNode.classList.contains('chipy')) {
        vyberVolbu(c.parentNode, c);
        return;
      }
      // Přepínač Every month. role="switch" hlásí stav hodnotou, takže
      // ťuknutím se jen překlopí.
      var s = e.target.closest('[role="switch"]');
      if (s) {
        s.setAttribute('aria-checked',
          s.getAttribute('aria-checked') === 'true' ? 'false' : 'true');
        Z.cvak('kov');
      }
    });
  }

  /** Dialog výdaje. Datum předvyplněné dneškem, splatnost nemá, protože
      náklad se neplatí komu, jen odejde. Částka bere i čárku, táž cesta
      jako u importu (castkaZ níž). */
  function otevriVydaj() {
    var a = A();
    if (!a) return;
    var dnesek = D.den(D.dnes());
    var telo = a.plachta('Add expense',
      '<label class="q-pole">' +
        '<input class="q-pole-vstup" inputmode="numeric" placeholder=" " data-pole="castka">' +
        '<span class="q-pole-popisek">Amount, Kč</span></label>' +
      '<label class="q-pole mt3">' +
        '<input class="q-pole-vstup" type="text" maxlength="60" placeholder=" " data-pole="popis">' +
        '<span class="q-pole-popisek">What</span></label>' +
      '<div class="mt4"><span class="lbl">Category</span>' +
        '<div class="chipy mt1" role="group" aria-label="Category">' +
          KATEGORIE.map(function (k) { return chip(k, 'Other'); }).join('') +
        '</div></div>' +
      '<label class="q-pole mt3">' +
        '<input class="q-pole-vstup" type="date" placeholder=" " value="' + dnesek + '" data-pole="datum">' +
        '<span class="q-pole-popisek">Date</span></label>' +
      '<div class="mt4"><span class="lbl">Repeats</span>' +
        '<label class="q-volba mt1">' +
          '<button class="q-vypinac" type="button" role="switch" ' +
            'aria-checked="false" aria-label="Every month" data-pole="mesicne"></button>' +
          '<span>Every month</span></label></div>' +
      '<div class="mt4"><button class="q-btn plny akcent siroky" type="button" data-ok>Add expense</button></div>' +
      '<div class="mt2"><button class="q-btn tichy siroky" type="button" data-zrus>Back</button></div>');
    if (!telo) return;
    oznamTridu(telo, 's-vydaj');
    napojVybery(telo);

    var poleCastka = telo.querySelector('[data-pole="castka"]');
    var polePopis = telo.querySelector('[data-pole="popis"]');
    var poleDatum = telo.querySelector('[data-pole="datum"]');
    var obalKategorii = telo.querySelector('[role="group"]');
    var prepinac = telo.querySelector('[role="switch"]');
    var btnOk = telo.querySelector('[data-ok]');
    var btnZrus = telo.querySelector('[data-zrus]');

    btnZrus.addEventListener('click', function () {
      Z.cvak('guma');
      a.zavriPlochu();
    });
    btnOk.addEventListener('click', function () {
      var castka = castkaZ(poleCastka.value);
      if (!(castka > 0)) { odmitni(btnOk, 'Fill in an amount first.'); return; }
      var kat = vybranaVolba(obalKategorii);
      D.novyNaklad({
        castka: castka,
        popis: polePopis.value.trim(),
        druh: kat ? kat.textContent.trim() : 'Other',
        datum: poleDatum.value || dnesek,
        mesicne: prepinac.getAttribute('aria-checked') === 'true'
      });
      Z.cvak('cedule');
      a.zavriPlochu();
      rekni('Expense added, ' + kc(castka));
    });
    // Zaostření patří do formuláře hned, ne až po příchodu plachty:
    // psaní částky je první úmysl, kvůli kterému se dialog otevřel.
    setTimeout(function () { try { poleCastka.focus(); } catch (e) {} }, 280);
  }

  /** Potvrzení smazání výdaje. Nevratný úkon, proto dialog, stejná
      kázeň jako u mazání zakázky (10-cas.js): tlačítko × otevře,
      Delete teprve smaže, Back vrátí bez zápisu. */
  function zeptejSeSmazani(id) {
    var a = A();
    if (!a) return;
    var x = (D.db.naklady || []).filter(function (n) {
      return n && n.id === id;
    })[0];
    if (!x) return;
    var telo = a.plachta('Delete expense?',
      '<div class="txt mt3">' + esc(x.popis || x.nazev || '') +
        '<span class="muted"> · ' + esc(x.druh || 'Other') + '</span>, ' +
        kc(x.castka) + '</div>' +
      '<div class="pod mt2">The expense leaves the list and the sum of ' +
        'operating cost with it. Deleting cannot be undone.</div>' +
      '<div class="mt4"><button class="q-btn plny pozor siroky" type="button" data-smaz>Delete</button></div>' +
      '<div class="mt2"><button class="q-btn tichy siroky" type="button" data-zpet>Back</button></div>');
    if (!telo) return;
    oznamTridu(telo, 's-potvrzeni');
    telo.querySelector('[data-smaz]').addEventListener('click', function () {
      Z.cvak('guma');
      a.zavriPlochu();
      if (D.smazNaklad(id)) rekni('Expense deleted');
    });
    telo.querySelector('[data-zpet]').addEventListener('click', function () {
      Z.cvak('guma');
      a.zavriPlochu();
    });
  }

  /** Odškrtnutí zaplacení ze seznamu lhůt. Táž funkce D.zaplat jako
      Podklad, takže se ani u ruční faktury nezavede druhá pravda
      o tom, co je zaplaceno. */
  function zaplatPlatbu(id) {
    var p = D.db.platby.filter(function (x) { return x && x.id === id; })[0];
    if (!p || p.zaplaceno) return;
    D.zaplat(id);
    Z.cvak('kov');
    rekni('Paid, ' + kc(p.castka));
  }

  /** Dialog ruční faktury. Klient se vybírá ze všech db.klienti, bez
      ohledu na zakázky: přesně to je na ní pointa. Číslo dokladu vede
      tatáž cesta jako Podklad: přihlášenému ho vydá databáze přes
      sklad.cisloFaktury(), nepřihlášený si ho spočítá sám. Mezi ťuknutím
      a hotovou fakturou proto může ležet čekání na síť, za které se
      tlačítko zamkne, aby se neposlaly dvě žádosti. */
  function otevriNovouFakturu(tlacitko) {
    var a = A();
    if (!a) return;
    var klienti = D.db.klienti.slice().sort(function (x, y) {
      return String(x.jmeno || '').localeCompare(String(y.jmeno || ''));
    });
    if (!klienti.length) {
      odmitni(tlacitko, 'No clients yet. Add one in Clients first.');
      return;
    }
    var splatnost = D.den(D.posun(D.dnes(), 14));
    var telo = a.plachta('New invoice',
      '<div><span class="lbl">Client</span>' +
        '<div class="chipy mt1" role="group" aria-label="Client">' +
          klienti.map(function (k) {
            return '<button class="q-chip klik mala" type="button" ' +
              'aria-pressed="false" data-id="' + esc(k.id) + '">' +
              esc(k.jmeno || k.id) + '</button>';
          }).join('') +
        '</div></div>' +
      '<label class="q-pole mt3">' +
        '<input class="q-pole-vstup" inputmode="numeric" placeholder=" " data-pole="castka">' +
        '<span class="q-pole-popisek">Amount, Kč</span></label>' +
      '<label class="q-pole mt3">' +
        '<input class="q-pole-vstup" type="text" maxlength="60" placeholder=" " data-pole="nazev">' +
        '<span class="q-pole-popisek">What for</span></label>' +
      '<label class="q-pole mt3">' +
        '<input class="q-pole-vstup" type="date" placeholder=" " value="' + splatnost + '" data-pole="splatnost">' +
        '<span class="q-pole-popisek">Due date</span></label>' +
      '<div class="mt4"><button class="q-btn plny akcent siroky" type="button" data-ok>Issue invoice</button></div>' +
      '<div class="mt2"><button class="q-btn tichy siroky" type="button" data-zrus>Back</button></div>');
    if (!telo) return;
    oznamTridu(telo, 's-novafaktura');
    napojVybery(telo);

    var obalKlientu = telo.querySelector('[role="group"]');
    var poleCastka = telo.querySelector('[data-pole="castka"]');
    var poleNazev = telo.querySelector('[data-pole="nazev"]');
    var poleSplatnost = telo.querySelector('[data-pole="splatnost"]');
    var btnOk = telo.querySelector('[data-ok]');
    var btnZrus = telo.querySelector('[data-zrus]');

    btnZrus.addEventListener('click', function () {
      Z.cvak('guma');
      a.zavriPlochu();
    });

    function hotovo(z) {
      Z.cvak('cedule');
      a.zavriPlochu();
      rekni('Issued Invoice ' + z.cislo + ', ' + kc(z.castka));
    }

    function vystavRucne(pole) {
      // Bez skladu se chová jako Podklad: nepřihlášený přístroj sdílí
      // databázi s nikým, takže si číslo spočítá sám uvnitř rucnaFaktura.
      // Skladem přihlášený čeká na databázi, protože číslo vydává ona.
      var S = window.Etalon.sklad;
      if (!S) {
        if (D.prihlasen && D.prihlasen()) {
          odmitni(btnOk, 'This build cannot issue an invoice number.');
          return;
        }
        var z = D.rucnaFaktura(pole, '');
        if (!z) { odmitni(btnOk, 'The invoice was not issued.'); return; }
        hotovo(z);
        return;
      }
      btnOk.disabled = true;
      S.cisloFaktury(function (cislo, veta) {
        btnOk.disabled = false;
        if (veta) { odmitni(btnOk, veta); return; }
        var zf = D.rucnaFaktura(pole, cislo);
        if (!zf) { odmitni(btnOk, 'The invoice was not issued.'); return; }
        hotovo(zf);
      });
    }

    btnOk.addEventListener('click', function () {
      var k = vybranaVolba(obalKlientu);
      if (!k) { odmitni(btnOk, 'Pick a client first.'); return; }
      var castka = castkaZ(poleCastka.value);
      if (!(castka > 0)) { odmitni(btnOk, 'Fill in an amount first.'); return; }
      vystavRucne({
        klient: k.dataset.id,
        castka: castka,
        nazev: poleNazev.value.trim(),
        splatnost: /^\d{4}-\d{2}-\d{2}$/.test(poleSplatnost.value)
          ? poleSplatnost.value : splatnost
      });
    });
    setTimeout(function () { try { poleCastka.focus(); } catch (e) {} }, 280);
  }

  // ============================================================
  // IMPORT Z FAKTUROIDU
  //
  // 07-dodelani.md označuje vkládání dat za největší riziko celého
  // projektu: osobní nástroje neumírají na chybějící funkce, ale na to,
  // že do nich něco dostat je otrava. Přepisovat faktury ručně je přesně
  // ta otrava, takže se čtou z exportu.
  //
  // Proč ze souboru a ne z API: appka nemá server, kam by se schoval
  // klíč, a nemá ani účet. Vzít JSON z exportu je jednosměrné, funguje
  // offline a nic z Etalonu neodchází ven. Zásada 3 z konceptu zůstává
  // celá: moje data zůstávají moje.
  //
  // Pravidlo, na kterém to stojí: existující platba se nepřepisuje.
  // Import umí jen přidat, co ještě není. Kdyby uměl přepsat, jeden
  // omylem stažený starý export by přemazal ruční opravy.
  // ============================================================

  function klic(s) {
    return bezDiakritiky(s).toLowerCase().replace(/\s+/g, ' ').trim();
  }

  function najdiKlienta(faktura) {
    var jmena = [faktura.subject_custom_id, faktura.client_name,
                 faktura.subject_name, faktura.custom_id];
    for (var i = 0; i < jmena.length; i++) {
      var hledane = klic(jmena[i]);
      if (!hledane) continue;
      var nalez = D.db.klienti.filter(function (k) {
        return k.id === jmena[i] || klic(k.jmeno) === hledane;
      })[0];
      if (nalez) return nalez;
    }
    return null;
  }

  /** Zakázka, na kterou faktura sedí. Bere se poslední zakázka klienta,
      která začala dřív, než byla faktura vystavená. Když žádná není,
      platba zůstane bez zakázky: do obratu a do limitu DPH se počítá
      stejně, jen se nespáruje s prací. */
  function najdiZakazku(klientId, vystaveno) {
    var jeho = D.db.zakazky.filter(function (z) { return z.klient === klientId; });
    if (!jeho.length) return null;
    var zacatek = function (z) {
      return (z.historie && z.historie[0] && z.historie[0].kdy) || '';
    };
    var drive = jeho.filter(function (z) { return zacatek(z) <= vystaveno; });
    var vybrane = (drive.length ? drive : jeho).sort(function (a, b) {
      return zacatek(a) < zacatek(b) ? 1 : -1;
    });
    return vybrane[0].id;
  }

  function noveId() {
    return 'fi' + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
  }

  /** Datum z Fakturoidu je ISO, tedy YYYY-MM-DD, případně s časem.
      Bere se jen den: Etalon ukládá dny, ne okamžiky. */
  function den(x) {
    var s = String(x || '').slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
  }

  function castkaZ(x) {
    var n = Number(String(x === undefined || x === null ? '' : x).replace(',', '.'));
    return isFinite(n) ? Math.round(n) : NaN;
  }

  /** Čtečka exportu z Fakturoidu. Bere text souboru, vrací počty a větu,
      která se dá rovnou říct. Nic nestahuje a nikam nesahá. */
  function importFakturoid(text) {
    var syrove;
    try { syrove = JSON.parse(text); } catch (e) {
      throw new Error('This is not JSON.');
    }
    var faktury = Array.isArray(syrove) ? syrove
      : (syrove && Array.isArray(syrove.invoices) ? syrove.invoices : null);
    if (!faktury) throw new Error('Expecting an array of Fakturoid invoices.');

    var pridano = 0, preskoceno = 0, chybne = 0, bezKlienta = 0;

    D.zmen(function (d) {
      var maCislo = {};
      d.platby.forEach(function (p) { if (p.cislo) maCislo[p.cislo] = true; });

      faktury.forEach(function (f) {
        if (!f || typeof f !== 'object') { chybne++; return; }
        var cislo = String(f.number || '').trim();
        var castka = castkaZ(f.total);
        var vystaveno = den(f.issued_on);
        if (!cislo || !isFinite(castka) || castka <= 0 || !vystaveno) { chybne++; return; }

        // Existující platba se nepřepisuje. Import umí jen doplnit.
        if (maCislo[cislo]) { preskoceno++; return; }

        var klientObj = najdiKlienta(f);
        if (!klientObj) bezKlienta++;
        var druh = /proforma|zaloha|záloha/i.test(String(f.document_type || f.number))
          ? 'záloha' : 'doplatek';

        d.platby.push({
          id: noveId(),
          zakazka: klientObj ? najdiZakazku(klientObj.id, vystaveno) : null,
          cislo: cislo,
          castka: castka,
          druh: druh,
          vystaveno: vystaveno,
          splatnost: den(f.due_on) || vystaveno,
          zaplaceno: den(f.paid_on) || null
        });
        maCislo[cislo] = true;
        pridano++;
      });
    });

    // Věta, kterou jde říct rovnou. Import musí umět odpovědět, co udělal,
    // jinak se mu nedá věřit a člověk si to stejně přepočítá ručně.
    var zprava = pridano
      ? 'Added ' + D.kusy(pridano, 'payment')
      : 'Nothing new';
    if (preskoceno) zprava += ', ' + preskoceno + ' already there';
    if (chybne) zprava += ', ' + chybne + ' unreadable';

    return {
      pridano: pridano,
      preskoceno: preskoceno,
      chybne: chybne,
      bezKlienta: bezKlienta,
      zprava: zprava
    };
  }

  /** Načtení ze souboru přes <input type="file">. Obrazovka data si tak
      nemusí psát vlastní čtení, stačí předat soubor. Běží celé
      v prohlížeči, takže i v letadle. */
  function nactiSoubor(soubor, hotovo) {
    if (!soubor || !window.FileReader) {
      hotovo(null, new Error('The file could not be opened.'));
      return;
    }
    var ctecka = new FileReader();
    ctecka.onload = function () {
      try { hotovo(importFakturoid(String(ctecka.result)), null); }
      catch (e) { hotovo(null, e); }
    };
    ctecka.onerror = function () { hotovo(null, new Error('The file could not be read.')); };
    ctecka.readAsText(soubor);
  }

  window.Etalon.penize = {
    importFakturoid: importFakturoid,
    nactiSoubor: nactiSoubor,
    spd: spd,
    ucet: UCET
  };

  // ============================================================
  // CASHFLOW, BUSINESS vlna 13
  //
  // Prijmy a vydaje, ktere se opakuji, predplatne s datem dalsi platby,
  // upominky po splatnosti, zalohy proti doplatkum a prepinac rezimu DPH.
  // Jen cteni z D.db a zapisy pres D.zmen(), zadne vlastni uloziste.
  // Kolekce predplatne je lokalni (neni v KOLEKCE_NAHORU), na server ji
  // jednou ponese tabulka z migrace 0008.
  // ============================================================

  function cfNoveId(predpona) {
    return predpona + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
  }

  /** Opakujici se prijmy a vydaje za mesic. Prijem je pausal z pece
      (jisty, protoze smlouva bezi), vydaj je naklad s mesicne a kazde
      predplatne. Jedno cislo na kazdou stranu, zadne druhe uctovani. */
  function cfOpakujici() {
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

  /** Predplatne s datem dalsi platby, serazene od nejblizsiho. Polozka bez
      data je na konci: datum chybi, ne dluh. */
  function cfPredplatne() {
    return (D.db.predplatne || []).slice().sort(function (a, b) {
      var x = (a && a.dalsi) || '9999';
      var y = (b && b.dalsi) || '9999';
      return x < y ? -1 : (x > y ? 1 : 0);
    });
  }

  function cfPridejPredplatne(pole) {
    var castka = Math.round(Number(pole && pole.castka));
    if (!isFinite(castka) || castka <= 0) return null;
    var z = {
      id: cfNoveId('f'),
      nazev: String((pole && pole.nazev) || '').trim(),
      castka: castka,
      dalsi: (/^\d{4}-\d{2}-\d{2}$/.test(pole && pole.dalsi))
        ? pole.dalsi : D.den(D.dnes()),
      poznamka: String((pole && pole.poznamka) || '').trim()
    };
    D.zmen(function (d) { (d.predplatne = d.predplatne || []).unshift(z); });
    return z.id;
  }

  function cfSmazPredplatne(id) {
    if (!id) return false;
    var bylo = false;
    D.zmen(function (d) {
      var pred = (d.predplatne || []).length;
      d.predplatne = (d.predplatne || []).filter(function (x) { return x && x.id !== id; });
      bylo = d.predplatne.length < pred;
    });
    return bylo;
  }

  /** Zaplaceno, dalsi platba o mesic dal. Datum se posouva od stavajiciho,
      ne od dneska: kdo plati pozde, nema mit dalsi termin driv. */
  function cfZaplatPredplatne(id) {
    D.zmen(function (d) {
      (d.predplatne || []).forEach(function (p) {
        if (!p || p.id !== id) return;
        var zaklad = (/^\d{4}-\d{2}-\d{2}$/.test(p.dalsi)) ? D.zDne(p.dalsi) : D.dnes();
        p.dalsi = D.den(new Date(zaklad.getFullYear(), zaklad.getMonth() + 1, zaklad.getDate()));
      });
    });
  }

  /** Faktury po splatnosti se stupnem upominky. Stupen drzi zaznam
      (p.upominka, 0 az 2), text k nemu sklada textUpominky(). */
  function cfOverdue() {
    var dnes = D.dnes();
    return (D.db.platby || []).filter(function (p) {
      return p && !p.zaplaceno && p.vystaveno && p.splatnost &&
        D.zDne(p.splatnost) < dnes;
    }).map(function (p) {
      var dnu = Math.round((dnes - D.zDne(p.splatnost)) / D.DEN);
      return { platba: p, dnu: dnu, stupen: Math.min(2, Number(p.upominka) || 0) };
    }).sort(function (a, b) { return b.dnu - a.dnu; });
  }

  /** Text upominky. Prvni stupen je slusne pripomenuti, druhy duraznejsi
      s lhutou sedmi dni. Anglicky, jde rovnou do mailu. */
  function cfTextUpominky(radek) {
    var p = radek.platba;
    var castka = D.cislo(p.castka) + ' Kc';
    if (radek.stupen >= 2) {
      return 'Second reminder, invoice ' + p.cislo + ' for ' + castka +
        ' is ' + radek.dnu + ' days past due. Please pay within 7 days.';
    }
    return 'Friendly reminder, invoice ' + p.cislo + ' for ' + castka +
      ' was due ' + radek.dnu + ' days ago. Thank you for settling it soon.';
  }

  function cfZvedniUpominku(id) {
    D.zmen(function (d) {
      (d.platby || []).forEach(function (p) {
        if (p && p.id === id) p.upominka = Math.min(2, (Number(p.upominka) || 0) + 1);
      });
    });
  }

  /** Zalohy proti doplatkum. Zaloha je prvni faktura zakazky, doplatek
      kazda dalsi. Stara zaloha je zaloha starsi 14 dni, ke ktere jeste
      nevznikl doplatek: prace se rozjela a zbytek penez nikde. */
  function cfZalohy() {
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

  /** Prepinac rezimu DPH a jeho dopad na runway. Platce odvadi 21 procent
      ze zaplaceneho, neplatce nic. Vraci oboji, aby obrazovka ukazala,
      o kolik se runway pohne, driv nez se prepinac prehodi. */
  function cfDphDopad() {
    var platce = !!(D.db.nastaveni && D.db.nastaveni.dphPlatce);
    var zaplaceno = D.penize().zaplaceno;
    var odvod = platce ? Math.round(zaplaceno * 0.21) : 0;
    var o = D.odtok();
    return { platce: platce, odvod: odvod, odtokBez: o.celkem, odtokSDph: o.celkem + odvod };
  }

  function cfPrepnoutDph() {
    D.zmen(function (d) {
      d.nastaveni = d.nastaveni || {};
      d.nastaveni.dphPlatce = !d.nastaveni.dphPlatce;
    });
    return !!(D.db.nastaveni && D.db.nastaveni.dphPlatce);
  }

  window.Etalon.cashflow = {
    opakujici: cfOpakujici,
    predplatne: cfPredplatne,
    pridejPredplatne: cfPridejPredplatne,
    smazPredplatne: cfSmazPredplatne,
    zaplatPredplatne: cfZaplatPredplatne,
    overdue: cfOverdue,
    textUpominky: cfTextUpominky,
    zvedniUpominku: cfZvedniUpominku,
    zalohy: cfZalohy,
    dphDopad: cfDphDopad,
    prepnoutDph: cfPrepnoutDph
  };

  // Renderer pro obrazovku 44-cashflow. Sloty nesou predponu cf, takže
  // se s nicim v sestaveni nepotkaji (psane_sloty v build.py je mnozina
  // pres vsechny moduly a novy klic, ktery v zadnem fragmentu nestoji,
  // nic nevyprazdni).
  window.Etalon.obrazovky.cashflow = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        if (b.dataset.akce === 'cfUpominka') cfZvedniUpominku(b.dataset.id);
        if (b.dataset.akce === 'cfPredplZaplat') cfZaplatPredplatne(b.dataset.id);
        if (b.dataset.akce === 'cfPredplSmaz') cfSmazPredplatne(b.dataset.id);
        if (b.dataset.akce === 'cfDph') cfPrepnoutDph();
        var a = window.Etalon.app;
        if (a) a.prekresli();
      });
    },

    kresli: function (el) {
      var o = cfOpakujici();
      pis(el, 'cfPrijmy', D.cislo(o.prijmy) + ' Kc');
      pis(el, 'cfVydaje', D.cislo(o.vydaje) + ' Kc');
      pis(el, 'cfSaldo', D.cislo(o.saldo) + ' Kc');
      var host = q(el, 'cfPredplatne');
      if (host) {
        var radky = cfPredplatne().slice(0, 10).map(function (x) {
          return '<div class="row"><span class="k">' + String(x.nazev || '') +
            ' <span class="muted">' + String(x.dalsi || '') + '</span></span>' +
            '<span class="v tab">' + D.cislo(x.castka) + '</span></div>';
        }).join('');
        if (host.dataset.slozeno !== radky) {
          host.innerHTML = radky ||
            '<div class="prazdno"><b>No subscriptions</b>Nothing repeats.</div>';
          host.dataset.slozeno = radky;
        }
      }
      var od = q(el, 'cfOverdue');
      if (od) {
        var kod = cfOverdue().slice(0, 10).map(function (r) {
          return '<div class="row"><span class="k">Invoice ' + String(r.platba.cislo || '') +
            ' <span class="muted">' + r.dnu + ' days late, level ' + r.stupen + '</span></span>' +
            '<span class="v tab">' + D.cislo(r.platba.castka) + '</span></div>';
        }).join('');
        if (od.dataset.slozeno !== kod) {
          od.innerHTML = kod ||
            '<div class="prazdno"><b>Nothing overdue</b>Every invoice on time.</div>';
          od.dataset.slozeno = kod;
        }
      }
      var z = cfZalohy();
      pis(el, 'cfZalohy', D.cislo(z.zalohy) + ' Kc');
      pis(el, 'cfDoplatky', D.cislo(z.doplatky) + ' Kc');
      pis(el, 'cfStare', String(z.stare.length));
      var dp = cfDphDopad();
      pis(el, 'cfDphStav', dp.platce ? 'VAT payer' : 'Non payer');
      pis(el, 'cfDphOdtok', D.cislo(dp.platce ? dp.odtokSDph : dp.odtokBez) + ' Kc');
    }
  };
})();
