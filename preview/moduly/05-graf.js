/* ============================================================
   Papayai, sdílené nářadí grafů.

   Krok 2 z plánu přestavby grafů. Do téhle chvíle si měřítko počítala
   každá z pěti obrazovek sama a pokaždé jinak, a každá si k tomu držela
   vlastní konstantu výšky, která musela ručně sedět s <style> ve svém
   fragmentu. Byly to čtyři rovnice mezi CSS a JS (60-vyhled.js VYSKA 48,
   20-penize.js 380, 75-report.js VYSKA_OKNA 28, 72-github.js 85) a jedna
   z nich už byla rozejitá.

   TŘI VADY, KTERÉ TOHLE OPRAVUJE. Všechny tři jsou změřené, ne tušené.

   1. NULA SE NEKRESLILA VŮBEC. Sloupec s nulovou částkou dostal výšku 0,
      takže po něm nezbylo nic. Nad prázdnou appkou zmizelo 11 z 12
      sloupců, nad běžnými daty freelancera 6 z 12, protože pipeline je
      napravo vždycky prázdná. Výsledek byl graf o třech dlaždicích vlevo
      a dvou stech bodech prázdna vpravo, pod kterým visely popisky, co
      nad sebou neměly nic. Tohle je to divné prázdné místo, na které si
      David stěžoval, a nebyla to smůla na data.

      Oprava není kreslit nulu jako čáru nahoře. Nula není malá hodnota,
      nula je nic a lhát by se nemělo. Kreslí se STOPA: krátká rytina na
      základně, která říká tady ten měsíc je a je prázdný. Dvanáct pozic
      se pak čte jako stupnice, ne jako tři osamocené sloupce.

   2. JEDNA VELKÁ HODNOTA SRAZILA CELÝ GRAF. Měřítko šlo po maximum, takže
      zakázka za 900 000 proti měsícům za 60, 40 a 30 tisíc udělala sloupce
      vysoké 3, 2 a 2 body: šedesát tisíc a třicet tisíc vypadaly stejně.
      Strop se proto bere z 95. percentilu a hlava, která přes něj přeteče,
      se usekne a označí. Useknutá hlava je poctivější než graf, ve kterém
      se nedají rozeznat čísla, která se rozeznat mají.

   3. VÝŠKA SE PSALA V BODECH. Modul zapisoval px do plochy, jejíž výšku
      znal jen z komentáře. Když se rozešly, CSS to tiše dorovnalo flexem
      a slíbené minimum přestalo platit: změřeno, modul zapsal 50 bodů do
      pásu vysokého 48. Píšou se proto procenta a výšku pásu drží jedině
      CSS, přes --pas.

   VLNA 15 (2. září, bklit @bklitui/ui 0.0.0): stupnice umí zápornou
   mez (volba bilance, dno pod nulou pro příjem minus odtok), osa()
   vede dílky i pod nulu a označí nulový, radaBodu bere dno, a přibylo
   cisloKratce (12k, 1.2M) pro svislou osu, která má uvnitř kresby jen
   28 bodů. MRIZKA (11/3/14) sdílí od téhle vlny i kresby.js pro
   kostičky, aby stoh kostiček vedle mřížky roku byl táž buňka.

   Co tenhle soubor NEDĚLÁ: nekreslí. Kreslení zůstává v modulech
   obrazovek, protože každá má jiný tvar dat. Tady je jen počítání, které
   bylo pětkrát opsané.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  // Nejmenší viditelná výška dílu v procentech pásu. Pod tímhle se
  // sloupec čte jako smítko, ne jako hodnota. Při pásu 96 bodů jsou to
  // necelé dva body, což je nejtenčí věc, kterou rytina unese.
  var MIN_DIL = 1.8;

  // Kolik procent pásu si bere stopa prázdného měsíce. Není to hodnota,
  // je to značka pozice, tak musí být zřetelně menší než nejmenší
  // skutečný díl, jinak by se prázdno četlo jako malá částka.
  var STOPA = 0.9;

  // Hezké kroky stupnice. Graf, jehož strop je 137 480, se nedá přečíst.
  // Strop se proto zvedne na nejbližší hezké číslo, aby se dal odhadnout
  // i bez popisku osy.
  var KROKY = [1, 2, 2.5, 5, 10];

  /** Percentil z pole čísel. Bere jen kladné hodnoty: nuly by percentil
      stáhly dolů a strop by pak usekával i běžné měsíce. */
  function percentil(hodnoty, p) {
    var kladne = hodnoty.filter(function (x) {
      return typeof x === 'number' && isFinite(x) && x > 0;
    }).sort(function (a, b) { return a - b; });
    if (!kladne.length) return 0;
    var i = (kladne.length - 1) * p;
    var dolni = Math.floor(i);
    var horni = Math.ceil(i);
    if (dolni === horni) return kladne[dolni];
    return kladne[dolni] + (kladne[horni] - kladne[dolni]) * (i - dolni);
  }

  /** Zaokrouhlení nahoru na hezký krok. 137 480 dá 150 000, 4 200 dá
      5 000. Bez tohohle by strop byl pokaždé jiné ošklivé číslo a osa by
      se nedala odhadnout. */
  function hezky(x) {
    if (!(x > 0)) return 0;
    var rad = Math.pow(10, Math.floor(Math.log(x) / Math.LN10));
    var podil = x / rad;
    for (var i = 0; i < KROKY.length; i++) {
      if (podil <= KROKY[i] + 1e-9) return KROKY[i] * rad;
    }
    return 10 * rad;
  }

  /** Formátování čísla pro osu podle druhu řady (Kč, dny, procenta,
      kusy). Vlna 17, fáze 2: osa bez jednotky je bezrozměrná a osa
      s jednotkou u každého dílku je šum, takže jednotku nese jen
      poslední dílek a ostatní jdou samotnými čísly. Kdo chce jinou
      sazbu, ať pošle vlastní funkci přes parametr format kresby.
      Zkrácení velkých čísel je z anatomie D3 (tickFormat), jen bez
      cizího kódu: 1 200 000 se zkrátí na 1.2 M, aby se do pásu vešlo
      víc dílků než jedna číslice s nulami. */
  function formatOsy(druh) {
    var jednotka = (druh === 'kc') ? ' Kč' : (druh === 'dny' ? ' d' : (druh === 'procenta' || druh === '%' ? '%' : ''));
    return function (x, posledni) {
      if (typeof x !== 'number' || !isFinite(x)) return '0';
      var zkraceno = (x < 0 ? '-' : '') + zkrat(Math.abs(x));
      return zkraceno + (posledni ? jednotka : '');
    };
  }

  /** Zkrácení čísla na osu: 1 200 000 dá 1.2 M, 25 000 dá 25k, 4 200
      zůstane 4 200. Tečka, ne čárka, protože appka mluví anglicky
      (docs/21-slovnik.md) a osa je číslice, ne věta. */
  function zkrat(x) {
    if (x > 0 && x < 10000 && x % 1) return String(Number(x.toPrecision(6)));
    if (x >= 1000000) {
      var m = Math.round(x / 100000) / 10;
      return (m % 1 ? m.toFixed(1) : String(m)) + ' M';
    }
    if (x >= 10000) return Number((x / 1000).toFixed(1)) + 'k';
    var d = D();
    if (d && typeof d.cislo === 'function') return d.cislo(x);
    return String(Math.round(x));
  }
  function D() { return window.Etalon.data || null; }

  /**
   * Strop stupnice pro řadu hodnot.
   *
   * @param hodnoty pole čísel, klidně s nulami a s undefined
   * @param mez     hodnota, která se do grafu MUSÍ vejít, i kdyby byla
   *                nad percentilem. Runway sem dává odtok: kdyby linka
   *                odtoku utekla nad plochu, obrazovka by lhala o tom,
   *                co je hlavní sdělení.
   *
   * Vrací { strop, useknuto }, kde useknuto je počet hodnot, které přes
   * strop přetekly a budou mít useknutou hlavu.
   */
  function stupnice(hodnoty, mez, volby) {
    var pole = Array.isArray(hodnoty) ? hodnoty : [];
    var v = volby || {};
    var horni = percentil(pole, 0.95);
    var m = (typeof mez === 'number' && isFinite(mez) && mez > 0) ? mez : 0;
    // Mez se do stropu počítá vždycky, percentil ji nesmí useknout.
    var strop = hezky(Math.max(horni, m));
    if (!strop) strop = 1;
    var useknuto = 0;
    pole.forEach(function (x) {
      if (typeof x === 'number' && isFinite(x) && x > strop) useknuto++;
    });
    // ZÁPORNÁ MEZ, vlna 15 (bklit profit-loss-segments.ts, @bklitui/ui
    // 0.0.0). Bilance příjem minus odtok jde pod nulu a kresba do
    // 1. září zápornou základnu neuměla: 60-vyhled.js usekával u nuly
    // a graf tvrdil, že peníze nikdy nedojdou. Dno se počítá z nejhlubší
    // záporné hodnoty (ne z percentilu: dole je hodnot pár a usekávat
    // dluh je lež o tom, kolik chybí) a zaokrouhlí se na hezký krok
    // stejně jako strop, aby nula seděla na dílku osy. Bez volby
    // bilance zůstává dno nula a všechna stará měření platí.
    var dno = 0;
    if (v.bilance) {
      var nejniz = 0;
      pole.forEach(function (x) {
        if (typeof x === 'number' && isFinite(x) && x < nejniz) nejniz = x;
      });
      if (nejniz < 0) dno = -hezky(-nejniz);
      if (typeof v.mezDole === 'number' && isFinite(v.mezDole) && v.mezDole < dno) {
        dno = -hezky(-v.mezDole);
      }
      /* STROP MUSÍ UNÉST DNO, 2. září, opravář dráhy kresby.
         Když je celá bilance pod nulou, percentil 0,95 vyjde nula,
         hezky(0) vrátí nulu a strop spadne na náhradní jedničku,
         zatímco dno se počítá z nejhlubší záporné hodnoty. osa()
         pak jede krokem 0,25 od ceil(dno / krok), takže dvojice
         (strop 1, dno minus 50 000) dala NAMĚŘENO 200 005 dílků
         a 200 005 uzlů v svg: jdi('vyhled') se nevrátil ani za
         40 vteřin (nález stavitele obr-penize, O8). Se srovnáním
         stropu na hezky(-dno) je táž dvojice (50 000, minus 50 000)
         a dílků je 9. Stará větev bez bilance se nemění, protože
         dno je tam vždycky nula a Math.max nic neposune. */
      if (dno < 0) strop = Math.max(strop, hezky(-dno));
    }
    return { strop: strop, dno: dno, useknuto: useknuto };
  }

  /**
   * Díl sloupce v procentech pásu.
   *
   * Nula vrací nula, a je to schválně: prázdný měsíc kreslí stopu, ne
   * dílek. Kdyby se nula kreslila jako nejmenší dílek, nedal by se
   * prázdný měsíc odlišit od měsíce za pár stovek.
   *
   * Hodnota nad stropem se ořízne na sto procent. Že přetekla, se pozná
   * z příznaku useknuto ze stupnice(), ne z výšky.
   */
  function pomer(castka, strop) {
    if (!(castka > 0) || !(strop > 0)) return 0;
    var p = castka / strop * 100;
    if (p > 100) return 100;
    return Math.max(MIN_DIL, p);
  }

  /** Přeteklo tohle číslo přes strop? Podle toho se sloupci nasadí
      useknutá hlava, tedy zoubkovaný horní okraj. */
  function pretekla(castka, strop) {
    return castka > 0 && strop > 0 && castka > strop;
  }

  // ============================================================
  // ROZMĚRY KRESBY
  //
  // Čtvrtá vada, a je to ta, kterou nahlásil uživatel: kresba dat
  // vypadala na telefonu jinak než na počítači. Změřeno playwrightem
  // na sestavené appce, šířky 402 a 1440, oba skiny:
  //
  //   buňka mřížky      4,36 bodu proti 6,65    (1,53x)
  //   mezera v mřížce   2,39 proti 3,64         (1,52x)
  //   sloupec Runwaye   27,17 proti 64,17       (2,36x)
  //   pozice sloupce    26,25 proti 39,67       (1,51x)
  //
  // Příčina nebyla v modulech, ale ve stylu: SVG mřížky se roztahovalo
  // na sto procent plochy, sloupce braly šířku z flex: 1 a pás
  // přepínal dotaz na kontejner. Opravu drží preview/grafy.css, tady
  // zůstávají dvě věci, které CSS udělat nemůže.
  //
  // PRVNÍ: rozměry mřížky. Kreslí ji modul do SVG a SVG chce čísla,
  // ne tokeny, takže je musí znát JS. Jsou to čísla z GitHubu: buňka
  // 11 bodů, mezera 3, tedy rozteč 14, rádius 2. Táž trojice stojí
  // v grafy.css jako --mrizka-bunka a --mrizka-mezera, protože ji
  // potřebuje i legenda, kterou kreslí CSS. Kdo mění jedno, ať mění
  // obojí; víc než dvě místa to nemá a míň mít nemůže.
  //
  // DRUHÁ: kolik prvků se kreslí. Šířka kresby se v grafy.css počítá
  // z počtu, ne z plochy, aby se pět týdnů i šestadvacet vešlo do
  // téhož pruhu 240 bodů. Počet zná jedině modul, tak ho zapíše.
  var MRIZKA = {
    bunka: 11,
    mezera: 3,
    roztec: 14,
    radius: 2,
    // Pruh na popisky dnů vlevo a měsíců nahoře. Popisek jde devíti
    // body, tedy "Po" měří kolem 11 bodů a 26 mu nechá vzduch.
    vlevo: 26,
    nahore: 20,
    popisek: 12
  };

  /**
   * Označí kresbu jako plochou a zapíše do ní počet prvků.
   *
   * Třída plochy není ozdoba, je to VÁHA SELEKTORU. Fragmenty
   * obrazovek se v sestavení skládají až za grafy.css (build.py,
   * sestav_appku), takže .s-kasa-rok .bars z 09-kasa.html přebije
   * .bars z grafy.css při stejné váze. Se značkou má pravidlo o třídu
   * navíc a vyhraje. Až fragmenty svoje grafové bloky ztratí, značka
   * může odejít a nic jiného se měnit nebude.
   *
   * @param host  pás sloupců (.bars) nebo řada týdnů (.spark)
   * @param poctu kolik sloupců se kreslí
   * @param obal  má se označit i obal .graf? Report ho označit nesmí:
   *              v jeho obalu leží i rytá čára přes desku a ta se
   *              zúžit nemá.
   * @param strop horní hrana stupnice, tedy strop ze stupnice(). Nepovinný
   *              a přibyl ve vlně 1. Bez něj kreslí kresba.js nad pásem
   *              jen tiché vodicí linky, protože z DOM se čísla vyčíst
   *              nedají: pás nese výšky v procentech a popisek stropu je
   *              už zformátovaný text. S ním umí kresba.js napsat k linkám
   *              i hodnoty, tedy osu s popisky. Kdo pás kreslí, ten strop
   *              zná; nikdo jiný ne.
   * @param druh  druh řady pro formát osy ('kc', 'dny', 'kusy'). Vlna 17,
   *              fáze 2: bez něj by osa nevěděla, jestli píše peníze,
   *              dny nebo počty, a jednotka by byla hádanka. Nepovinný;
   *              bez něj se jednotka nepíše vůbec.
   */
  function osad(host, poctu, obal, strop, druh) {
    if (!host) return;
    host.classList.add('plochy');
    var kde = (obal === false) ? host
      : (host.closest ? (host.closest('.graf') || host) : host);
    kde.classList.add('plochy');
    var n = String(poctu > 0 ? poctu : 1);
    if (kde.style.getPropertyValue('--graf-poctu') !== n) {
      kde.style.setProperty('--graf-poctu', n);
    }
    // Strop se věší na PÁS, ne na obal: obal má Report cizí a čte z něj
    // i rytá čára přes desku, kdežto pás je vždycky ta kresba, o jejíž
    // stupnici je řeč.
    var mera = (typeof strop === 'number' && isFinite(strop) && strop > 0) ? strop : 0;
    if (mera) {
      var s = String(mera);
      if (host.getAttribute('data-strop') !== s) host.setAttribute('data-strop', s);
    }
    if (druh && host.getAttribute('data-druh') !== druh) {
      host.setAttribute('data-druh', druh);
    }
    // Osazení pásu z preview/kresba.js: prázdný stav a popisek osy. Volá
    // se odsud, protože osad() je jediné místo, kterým projde každé
    // překreslení každého pásu v appce; kresba.js by jinak musela hlídat
    // celý dokument. Když kresba v sestavení není, nic se nestane: pás
    // bez ní vypadá jako do 21. srpna.
    var K = window.Etalon.kresba;
    if (K && typeof K.osaz === 'function') K.osaz(host, mera);
  }

  /**
   * Po kolikátém sloupci se smí napsat popisek.
   *
   * Kresba je od téhle chvíle široká nejvýš 240 bodů (grafy.css), ne
   * celá plocha, takže se pravidlo "ob sloupec při víc než osmi"
   * rozešlo se skutečností: při šestadvaceti týdnech by na popisek
   * zbylo 18 bodů a datum jich potřebuje kolem 45. Kolik se jich
   * vejde, je proto podíl šířky kresby a šířky popisku, ne pevné
   * číslo, a vyjde z toho pět dat na řadu.
   */
  function krokPopisku(poctu, sirkaPopisku) {
    var sirka = 240;
    var vejde = Math.max(1, Math.floor(sirka / (sirkaPopisku || 45)));
    return Math.max(1, Math.ceil(poctu / vejde));
  }

  // ============================================================
  // ANATOMIE Z ECHARTU A D3
  //
  // Zdroj: Apache ECharts 6 (splitNumber a hezké kroky osy) a D3
  // (d3-scale ticks, formát popisků tickFormat). Do repozitáře z nich
  // nejde ani řádek a nejde ani jejich kód: přebírá se ANATOMIE,
  // tedy z čeho se graf skládá a co která část slibuje. Kreslí
  // preview/kresba.js.
  // ============================================================

  // Kolik dílků má mít osa. Recharts si v getNiceTickValues bere takový
  // počet, aby dílek vyšel na kulaté číslo; tohle je totéž pravidlo,
  // jen na třech možnostech a nad stropem, který už kulatý je (hezky()
  // výš). Čtyři dílky jsou první volba, protože strop je skoro vždycky
  // 1, 2, 5 nebo 10 krát mocnina desítky a čtvrtina z nich je zase
  // kulatá; pětka je pro strop s mantisou 2,5.
  var DILKU = [4, 5, 3];

  /** Je tohle číslo kulaté, tedy 1, 2, 2,5, 5 nebo 10 krát mocnina
      desítky? Podle toho se vybírá počet dílků osy. */
  function hezkyDilek(x) {
    if (!(x > 0) || !isFinite(x)) return false;
    var rad = Math.pow(10, Math.floor(Math.log(x) / Math.LN10));
    var podil = x / rad;
    for (var i = 0; i < KROKY.length; i++) {
      if (Math.abs(podil - KROKY[i]) < 1e-9) return true;
    }
    return Math.abs(podil - 10) < 1e-9;
  }

  /** Dílky osy s hezkým krokem, včetně záporného dna bilance.
   * Vrací { hodnota, podil, nula }; hustotu popisků měří kresba.
   * @param strop konečná kladná hodnota horní hrany
   * @param kroku požadovaný počet dílků, nula vybírá hezký krok
   * @param dno konečná záporná hodnota dolní hrany, jinak nula
   */
  function osa(strop, kroku, dno) {
    if (!(strop > 0) || !isFinite(strop)) return [];
    var n = (kroku > 0 && isFinite(kroku)) ? Math.max(1, Math.min(100, Math.round(kroku))) : 0;
    if (!n) {
      for (var i = 0; i < DILKU.length; i++) {
        if (hezkyDilek(strop / DILKU[i])) { n = DILKU[i]; break; }
      }
      if (!n) n = 4;
    }
    var d = (typeof dno === 'number' && isFinite(dno) && dno < 0) ? dno : 0;
    var krok = strop / n;
    // Veřejná osa může dostat malé maximum a hluboké minimum i bez
    // stupnice(). Rozsah -50000..1 dříve vytvářel 200005 značek.
    if ((strop - d) / krok > 100) krok = hezky((strop - d) / n);
    // Pod nulou jdou dílky týmž krokem dolů až ke dnu (bklit grid.tsx
    // highlightRowValues: nula je zvýrazněná řada, ne kraj). Podíl se
    // měří od dna, takže y = vyska - podil je pořád táž rovnice.
    var rozsah = strop - d;
    var vse = [];
    for (var j = Math.ceil(d / krok - 1e-9); j <= Math.floor(strop / krok + 1e-9); j++) {
      var h = krok * j;
      vse.push({ hodnota: h, podil: (h - d) / rozsah * 100, nula: j === 0 });
    }
    return vse;
  }

  /**
   * Krátké číslo do popisku osy (bklit y-axis.tsx formatLargeNumbers,
   * @bklitui/ui 0.0.0): 12k, 1.2M, 850. Svislá osa má 28 bodů uvnitř
   * kresby a "1,250,000" měří v devíti bodech 52 bodů, tedy dvojnásobek;
   * "1.3M" měří 21. Píše se sem, ne do data.js: data.js patří stavitelům
   * obrazovek a graf je jediný, kdo zkratku potřebuje. Desetina se
   * nechává jen tam, kde je nenulová (1.2M, ale 2M), aby sloupec
   * popisků nenesl šest nul za sebou.
   */
  function cisloKratce(x) {
    var n = Number(x);
    if (!isFinite(n)) return '0';
    var z = n < 0 ? '-' : '';
    var a = Math.abs(n);
    function kus(v, pripona) {
      var t = (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, '');
      return z + t + pripona;
    }
    if (a >= 1e6) return kus(a / 1e6, 'M');
    if (a >= 1e3) return kus(a / 1e3, 'k');
    // Zlomkové osy nesmějí číst 0, 0, 1, 1. Zachovej až tři
    // významné číslice pod jednotkou a dvě desetiny nad ní.
    if (a > 0 && a < 1) return z + String(Number(a.toPrecision(3)));
    return z + String(Math.round(a * 100) / 100);
  }

  /**
   * Body čáry v BODECH kresby, ne v procentech.
   *
   * Čára potřebuje souřadnice, ne výšky: kreslí se do SVG, jehož soustava
   * se rovná bodům (táž dohoda jako u mřížky příspěvků, viz MRIZKA níž).
   * Rozměr kresby přitom nesmí záviset na šířce okna, tak si ho volající
   * bere z tokenů --graf-sirka a --graf-pas a posílá ho sem číslem.
   *
   * Prázdná hodnota vrací y null, tedy DÍRU V ČÁŘE. Recharts to má
   * v Line jako connectNulls s výchozím false a je to poctivější než
   * spojit dva body přes měsíc, o kterém se nic neví.
   *
   * Krajní body leží na hranách kresby (i krát sirka/(n-1)), ne uprostřed
   * dílků jako sloupce. Čára se pak dotýká obou konců osy a plocha pod ní
   * nekončí kus před krajem.
   */
  function radaBodu(hodnoty, opt) {
    var o = opt || {};
    var sirka = o.sirka > 0 ? o.sirka : 240;
    var vyska = o.vyska > 0 ? o.vyska : 74;
    var strop = o.strop > 0 ? o.strop : 0;
    // Dno pod nulou (bilance): podíl se měří od dna, ne od nuly, takže
    // záporná hodnota dostane y pod nulovou linkou místo useknutí.
    var dno = (typeof o.dno === 'number' && isFinite(o.dno) && o.dno < 0) ? o.dno : 0;
    var rozsah = strop - dno;
    var pole = Array.isArray(hodnoty) ? hodnoty : [];
    var n = pole.length;
    var krok = n > 1 ? sirka / (n - 1) : 0;
    return pole.map(function (h, i) {
      var cislo = (typeof h === 'number' && isFinite(h)) ? h : null;
      var podil = (cislo === null || !strop)
        ? null : Math.max(0, Math.min(100, (cislo - dno) / rozsah * 100));
      return {
        i: i,
        hodnota: cislo,
        podil: podil,
        x: n > 1 ? i * krok : sirka / 2,
        y: podil === null ? null : vyska - podil / 100 * vyska
      };
    });
  }

  /**
   * Rozdělení kruhu na díly, měřeno po OBVODU, ne po stupních.
   *
   * Prstenec se kreslí jedním kruhem a stroke-dasharray, ne dvanácti
   * oblouky: díl je pak dvojice čísel místo cesty s obloukem a dojezd
   * umí CSS samo. Mezera mezi díly je paddingAngle z Rechartu (Pie.js),
   * jen v bodech obvodu místo ve stupních, a bere se z obvodu dřív, než
   * se dělí, jinak by součet dílů přetekl kruh.
   *
   * Nulový díl se nekreslí vůbec a mezeru si nebere. Prstenec o třech
   * dílech, ze kterých jsou dva nulové, je kolečko, ne tři čárky.
   */
  function kruh(hodnoty, opt) {
    var o = opt || {};
    var obvod = o.obvod > 0 ? o.obvod : 100;
    var mezera = o.mezera > 0 ? o.mezera : 0;
    var pole = Array.isArray(hodnoty) ? hodnoty : [];
    var kladnych = 0;
    var soucet = 0;
    pole.forEach(function (x) {
      if (typeof x === 'number' && isFinite(x) && x > 0) { kladnych++; soucet += x; }
    });
    if (!soucet) return [];
    var mezer = kladnych > 1 ? kladnych : 0;
    var volno = Math.max(0, obvod - mezera * mezer);
    var posun = 0;
    var vse = [];
    pole.forEach(function (x, i) {
      if (!(typeof x === 'number' && isFinite(x) && x > 0)) return;
      var delka = x / soucet * volno;
      vse.push({ i: i, hodnota: x, podil: x / soucet * 100, delka: delka, posun: posun });
      posun += delka + mezera;
    });
    return vse;
  }

  /**
   * Nemá graf co kreslit?
   *
   * Prázdný stav není nula. Řada samých nul je stav "nic se nedělo" a ten
   * se kreslí stopami na základně (viz STOPA výš). Prázdný stav je "nemám
   * data", tedy řada bez jediného čísla, a ten se nesmí kreslit jako nula:
   * graf o dvanácti nulách tvrdí, že se změřilo dvanáct nul.
   */
  function prazdno(hodnoty) {
    var pole = Array.isArray(hodnoty) ? hodnoty : [];
    for (var i = 0; i < pole.length; i++) {
      var x = pole[i];
      if (typeof x === 'number' && isFinite(x)) return false;
    }
    return true;
  }

  // Kolik nenulových hodnot musí být, aby měly kvantily co dělit, a pevné
  // hranice pro kratší řadu. Obojí je totéž pravidlo, jaké dneska drží
  // mřížka příspěvků v 72-github.js (MRIZKA_DOST, MRIZKA_PEVNE): pod
  // dvaceti hodnotami posune jediná změna práh o celý stupeň a mřížka se
  // přebarví, aniž by se v datech cokoliv stalo.
  var HUSTOTA_DOST = 20;
  var HUSTOTA_PEVNE = [1, 2, 4, 8];

  function kvantil(serazene, p) {
    if (!serazene.length) return 0;
    var i = (serazene.length - 1) * p;
    var dolni = Math.floor(i);
    var horni = Math.ceil(i);
    if (dolni === horni) return serazene[dolni];
    return serazene[dolni] + (serazene[horni] - serazene[dolni]) * (i - dolni);
  }

  /** Čtyři hranice stupňů hustoty, tedy od jaké hodnoty začíná který
      stupeň. Jdou po kvantilech nenulových hodnot, ne po čtvrtinách
      maxima: jeden vysoký den jinak posadí celý zbytek roku do prvního
      stupně a z mřížky je jednolitá plocha.

      Tatáž funkce leží dneska i v 72-github.js. Kopie tam zůstává,
      protože ten soubor patří agentovi obrazovek, ne mně; až ji přepíše
      na volání odsud, zmizí. Do té doby platí, že se mění na dvou
      místech, a je to napsané na obou. */
  function hustotaPrahy(hodnoty) {
    var kladne = (Array.isArray(hodnoty) ? hodnoty : []).filter(function (x) {
      return typeof x === 'number' && isFinite(x) && x > 0;
    }).sort(function (a, b) { return a - b; });
    if (kladne.length < HUSTOTA_DOST) return HUSTOTA_PEVNE.slice();
    var p = [1,
      Math.ceil(kvantil(kladne, 0.25)),
      Math.ceil(kvantil(kladne, 0.5)),
      Math.ceil(kvantil(kladne, 0.75))];
    for (var i = 1; i < p.length; i++) {
      if (p[i] <= p[i - 1]) p[i] = p[i - 1] + 1;
    }
    return p;
  }

  /** Stupeň hustoty 0 az 4. Nula je vlastní stupeň, ne nejsvětlejší
      z ostatních: prázdno má být poznat od jedničky na první pohled. */
  function stupenHustoty(hodnota, prahy) {
    if (!(hodnota > 0)) return 0;
    var p = Array.isArray(prahy) ? prahy : HUSTOTA_PEVNE;
    for (var i = p.length - 1; i >= 0; i--) if (hodnota >= p[i]) return i + 1;
    return 1;
  }

  // ============================================================
  // SJEDNOCENA VRSTVA GRAFU
  //
  // Jedno API pro vsechny kresby v appce. Pocitani zustava vys,
  // kresleni zustava v preview/kresba.js a preview/kresby.js, moduly
  // obrazovek jen volaji priprav() a kreslicim funkcim predavaji hotova
  // cisla z D.penize, D.odtok, D.simulace, D.vyhled, D.pipeline a
  // D.obrat. Kresba si data nedopocte, modul si osu nespocita, oboji
  // jde pres Etalon.graf.
  //
  // Pravidla, ktera vrstva drzi na jednom miste:
  //   responzivita bez zkresleni vyznamu, mobil citelne znacky v pevnych
  //   bodech, vnitrni posuv nebo mene bodu, nikdy mikroskopicke popisky,
  //   pristupny titulek a souhrn a datova tabulka a focus a popis pro
  //   odectac, tooltip pro mys a klavesnici a dotyk, ale nikdy jedina
  //   cesta k hodnote, viditelne jednotky a mena a obdobi a cerstvost,
  //   null zustava null, stavy nacitani a prazdno a chyba a zastarale,
  //   snizeny pohyb vypina animace grafu.
  // Mrizka prispevku drzi pevnych 11 bodu (MRIZKA.bunka), sirka sloupcu
  // .bars se tu neresi a flex v .bars zustava, protoze volba mezi mene
  // mesici a vnitrnim pasem ceka na Davida (docs/42-design-upgrade.md).
  // Stiny jdou jen pres lg- tokeny z design-system.css, zadny vlastni
  // box-shadow, jinak padne rohatka STROP_MIMO.
  // ============================================================

  /** Pohyb grafů se nevypíná, vrací vždy false. Kaskáda, tween,
      překlopení bubliny i válec pilulky běží na sto procentech zařízení
      (vlna 1 upgradu B4, doktrína Přístupnost bod 4). Větev, která četla
      systémový dotaz na snížený pohyb, tu byla do vlny 1 a neměla řádek
      v doktríně, takže skončila. Rozhraní zůstává: kresba.js i kresby.js
      se ptají bezPohybu() a dostanou false. */
  function bezPohybu() {
    return false;
  }

  /** Je to kreslitelne cislo. Jen konecne cislo, nic jineho. null, nedefinovano,
      NaN a nekonecno nejsou cisla a zustavaji dirou, ne nulou. */
  function jeCislo(x) {
    return typeof x === 'number' && isFinite(x);
  }

  /** Normalizace rady bez ztraty vyznamu. Konecna cisla prochazeji, vse
      ostatni se meni na null. null tak zustava null a nekresli se jako
      nula bez pravidla: radaBodu z null dela diru v care, pomer z null
      dava nula dil a modul pak kresli stopu, ne hodnotu. */
  function normalizuj(hodnoty) {
    var pole = Array.isArray(hodnoty) ? hodnoty : [];
    return pole.map(function (x) { return jeCislo(x) ? x : null; });
  }

  /** Jeden stav pro kazdy graf. Chyba ma prednost pred nacitanim, nacitani
      pred prazdnem, prazdno pred zastaralym. Prazdno znamena zadne konecne
      cislo v rade. Zastarale nese data a jen k nim prida stitek. */
  function rozhodniStav(o) {
    var v = o || {};
    if (v.chyba) return 'error';
    if (v.nacita) return 'loading';
    if (prazdno(v.hodnoty)) return 'empty';
    if (v.zastarale) return 'stale';
    return 'data';
  }

  /** Pristupny popis nosice. Titulek je povinny, souhrn volitelny, jednotka
      a mena a obdobi a cerstvost se pisou viditelne do atributu a do popisu,
      aby jednotka nestala jen v bublime. Svg dostane role img a tabindex,
      protoze kresba je jeden cil Tabu a sipky uvnitr obsluhuje kresba.js.
      Pasy .bars si roli drzi z pristupny() v kresba.js, tady se jim jen
      doplni popis. Vraci slozeny popis. */
  function popis(nosic, o) {
    if (!nosic || !nosic.setAttribute) return '';
    var v = o || {};
    var casti = [];
    if (v.titulek) casti.push(String(v.titulek));
    if (v.souhrn) casti.push(String(v.souhrn));
    var viditelne = [];
    if (v.jednotka) viditelne.push('Units ' + String(v.jednotka));
    if (v.mena) viditelne.push(String(v.mena));
    if (v.obdobi) viditelne.push('Period ' + String(v.obdobi));
    if (v.cerstvost) viditelne.push(String(v.cerstvost));
    if (viditelne.length) casti.push(viditelne.join(', '));
    var text = casti.join('. ');
    if (v.jednotka && nosic.getAttribute('data-jednotka') !== String(v.jednotka)) {
      nosic.setAttribute('data-jednotka', String(v.jednotka));
    }
    if (v.obdobi && nosic.getAttribute('data-obdobi') !== String(v.obdobi)) {
      nosic.setAttribute('data-obdobi', String(v.obdobi));
    }
    if (v.cerstvost && nosic.getAttribute('data-cerstvost') !== String(v.cerstvost)) {
      nosic.setAttribute('data-cerstvost', String(v.cerstvost));
    }
    if (text && nosic.getAttribute('aria-label') !== text) {
      nosic.setAttribute('aria-label', text);
    }
    var jeSvg = nosic.tagName && String(nosic.tagName).toLowerCase() === 'svg';
    if (jeSvg) {
      if (nosic.getAttribute('role') !== 'img') nosic.setAttribute('role', 'img');
      if (!nosic.hasAttribute('tabindex')) nosic.setAttribute('tabindex', '0');
    }
    return text;
  }

  /** Datova tabulka vedle grafu. Tooltip umi mys a klavesnici a dotyk, ale
      nikdy neni jedina cesta k hodnote: tabulka nese tytze hodnoty jako
      kresba, pro odectac i pro tisk. Radky jsou pole objektu { popis, hodnota }
      nebo dvojic [popis, hodnota] nebo retezcu. Pise se jen z predanych radku,
      nic se nevymysli. Lezi ZA hostitelem, nikdy v pasu .bars, aby shoda.js
      nepocitala radek tabulky jako sloupec grafu. Pri stejnem podpisu se
      neprekresluje. */
  function tabulka(host, radky, o) {
    if (!host || !host.parentNode) return null;
    var v = o || {};
    var pole = Array.isArray(radky) ? radky : [];
    var rodic = host.parentNode;
    var stary = null;
    var sour = host.nextSibling;
    while (sour) {
      if (sour.nodeType === 1 && sour.classList &&
          sour.classList.contains('graf-tabulka')) { stary = sour; break; }
      sour = sour.nextSibling;
    }
    if (!pole.length) {
      if (stary && stary.parentNode) stary.parentNode.removeChild(stary);
      return null;
    }
    var podpis = pole.map(function (r) {
      if (r && typeof r === 'object' && !Array.isArray(r)) {
        return String(r.popis || '') + '=' + String(r.hodnota === undefined ? '' : r.hodnota);
      }
      if (Array.isArray(r)) return String(r[0]) + '=' + String(r[1]);
      return String(r);
    }).join('|');
    if (stary && stary.getAttribute('data-sig') === podpis) return stary;
    var det = document.createElement('details');
    det.className = 'graf-tabulka';
    det.setAttribute('data-sig', podpis);
    var sou = document.createElement('summary');
    sou.textContent = v.nadpis || 'Data';
    det.appendChild(sou);
    // TRIDA q-tabulka, NE HOLY TABLE. Tato tabulka nesla tridu zcela
    // prazdnou, takze ji nepoznal zadny vlastnik v repu: mereno nad
    // sestavenym index.html, Chromium, 402, 1440 i 1920, oba skiny, mela
    // border-spacing 2px (prohlizecova vychozi hodnota, ktera delala dvanast
    // par sousednich radku po dva body od sebe), td padding 0px, border-radius
    // 0px, overflow-x visible a pruhledne pozadi, tedy nesdelena hrana ani
    // plocha, zadny vniterni dech a zadna viditelna kresba. Po pridani
    // q-tabulka vychazi owner box BYT STEJNY jako u vsech ostatnich
    // datovych tabulek v appce (Data, Settings, Knihovna), coz je v kozi
    // plochy prave zamer: vyska radku 21,0 na 44,3 bodu, padding 12px 16px,
    // border-top var(--w-s) solid var(--rule-d) na kazdem viditelnem radku
    // po prvnim a overflow hidden. Zmereno ve vsech sesti kombinacich
    // sirky a kuz e a PRETEKOVANI JE NULA, tedy tabulka nepretece ani na
    // nejuizem poli, kde ma host 318 bodu.
    //
    // PROC SI NEZAKRESLUJU VLASTNI PRAVIDLA. Vlastnikem datove tabulky je
    // preview/neu.css, ktery ji ma popsanou jednou, a druha kopie by se od
    // ni drevila. Tahle vrstva stavi tabulku a necha ji vykreslit tomu,
    // kdo ji vlastni.
    var tab = document.createElement('table');
    tab.className = 'q-tabulka';
    if (v.nadpis) {
      var cap = document.createElement('caption');
      cap.textContent = String(v.nadpis);
      tab.appendChild(cap);
    }
    var telo = document.createElement('tbody');
    pole.forEach(function (r) {
      var tr = document.createElement('tr');
      var th = document.createElement('th');
      th.setAttribute('scope', 'row');
      var td = document.createElement('td');
      if (r && typeof r === 'object' && !Array.isArray(r)) {
        th.textContent = String(r.popis || '');
        td.textContent = String(r.hodnota === undefined || r.hodnota === null ? '' : r.hodnota);
      } else if (Array.isArray(r)) {
        th.textContent = String(r[0]);
        td.textContent = String(r[1] === undefined || r[1] === null ? '' : r[1]);
      } else {
        th.textContent = String(r);
        td.textContent = '';
      }
      tr.appendChild(th);
      tr.appendChild(td);
      telo.appendChild(tr);
    });
    tab.appendChild(telo);
    det.appendChild(tab);
    if (stary && stary.parentNode) rodic.replaceChild(det, stary);
    else rodic.insertBefore(det, host.nextSibling);
    return det;
  }

  /** Stav grafu. loading a empty a error a stale. Kresli se tridami lg- ze
      design-system.css (.neu-card-well, .neu-card-well, .neu-card-well), ktere nesou jen
      lg- tokeny, a vlastnim graf-stav bez stinu. Uzel lezi ZA hostitelem, ne
      v nem, aby .bars drzel jen sloupce. Pri data se stavove uzly pro loading
      a empty a error odeberou, stale zustava jako stitek u dat. */
  function stav(host, stavJmeno, text, o) {
    if (!host || !host.parentNode) return null;
    var v = o || {};
    var rodic = host.parentNode;
    function najdi(trida) {
      var n = host.nextSibling;
      while (n) {
        if (n.nodeType === 1 && n.classList && n.classList.contains('graf-stav') &&
            (!trida || n.classList.contains(trida))) return n;
        n = n.nextSibling;
      }
      return null;
    }
    function uklid(krome) {
      var n = host.nextSibling;
      var dalsi = null;
      while (n) {
        dalsi = n.nextSibling;
        if (n.nodeType === 1 && n.classList && n.classList.contains('graf-stav')) {
          if (!krome || !n.classList.contains(krome)) n.parentNode.removeChild(n);
        }
        n = dalsi;
      }
    }
    if (!stavJmeno || stavJmeno === 'data') {
      uklid('graf-zastarale');
      host.removeAttribute('aria-busy');
      return null;
    }
    if (stavJmeno === 'stale') {
      var s = najdi('graf-zastarale');
      var veta = text || 'Older data, still shown.';
      if (!s) {
        s = document.createElement('p');
        s.className = 'graf-stav graf-zastarale';
        s.setAttribute('role', 'note');
        rodic.insertBefore(s, host.nextSibling);
      }
      if (s.textContent !== veta) s.textContent = veta;
      host.removeAttribute('aria-busy');
      return s;
    }
    var trida = stavJmeno === 'loading' ? 'neu-card-well' :
      (stavJmeno === 'error' ? 'neu-card-well' : 'neu-card-well');
    var role = stavJmeno === 'loading' ? 'status' :
      (stavJmeno === 'error' ? 'alert' : 'status');
    var uzel = najdi('graf-' + stavJmeno);
    if (!uzel) {
      uklid();
      uzel = document.createElement(stavJmeno === 'empty' ? 'p' : 'div');
      uzel.className = 'graf-stav graf-' + stavJmeno + ' ' + trida;
      uzel.setAttribute('role', role);
      rodic.insertBefore(uzel, host.nextSibling);
    }
    var veta2 = text || (stavJmeno === 'loading' ? 'Loading chart.' :
      (stavJmeno === 'error' ? 'Chart did not load.' : 'Nothing to show yet.'));
    var prvekTextu = uzel.querySelector ? uzel.querySelector('.graf-stav-text') : null;
    if (!prvekTextu && (uzel.childElementCount === 0)) {
      if (uzel.textContent !== veta2) uzel.textContent = veta2;
    } else if (!prvekTextu) {
      var t = document.createElement('span');
      t.className = 'graf-stav-text';
      t.textContent = veta2;
      uzel.insertBefore(t, uzel.firstChild);
    } else if (prvekTextu.textContent !== veta2) {
      prvekTextu.textContent = veta2;
    }
    if (stavJmeno === 'error' && typeof v.opakuj === 'function' && !uzel.querySelector('.neu-btn')) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'neu-btn';
      b.textContent = 'Retry';
      b.addEventListener('click', function () { v.opakuj(); });
      uzel.appendChild(b);
    }
    if (stavJmeno === 'loading') host.setAttribute('aria-busy', 'true');
    else host.removeAttribute('aria-busy');
    return uzel;
  }

  /** Mobilni plan. Kolik popisku se vejde, se pocita ze sirky kresby a sirky
      popisku, ne z poctu. Vraci { krok, roluj }. Krok jde pres krokPopisku,
      takze znacky zustavaji citelne a nikdy mikroskopicke: mensi pismo nez
      12 bodu hlida dnoPisma v kresba.js. Kdyz se rada do sirky nevejde,
      roluj je true a modul prida vnitrni posuv, mrizka drzi 11 bodu a .bars
      si sirku nepocita z plochy. Mene bodu je rozhodnuti modulu, ne vrstvy. */
  function mobilniPlan(pocet, sirkaPopisku, sirkaKresby) {
    var sirka = sirkaKresby > 0 ? sirkaKresby : 240;
    var krok = krokPopisku(pocet, sirkaPopisku);
    var vejde = Math.max(1, Math.floor(sirka / (sirkaPopisku || 45)));
    return { krok: krok, roluj: pocet > vejde, vejde: vejde };
  }

  /** Stitek s viditelnou jednotkou. Hodnota jde pres D.cislo, kdyz je, jinak
      holym retezcem. null a prazdno vraci prazdny retezec, nikdy nulu. */
  function stitek(hodnota, jednotka) {
    if (!jeCislo(hodnota)) return '';
    var d = null;
    try { d = window.Etalon.data || null; } catch (chyba2) { d = null; }
    var cis = (d && typeof d.cislo === 'function') ? d.cislo(hodnota) : String(hodnota);
    return jednotka ? cis + ' ' + String(jednotka) : cis;
  }

  /** Jedno API vrstvy. Pripravi hostitele: rozhodne stav, postavi stavovy
      uzel, zapise pristupny popis a kdyz prisla tabulka, postavi ji. Vraci
      stavove slovo loading, empty, error, stale nebo data. Modul pak kresli
      jen pri data a stale, pri ostatnich necha hostitele stat. Cte hotova
      cisla z datove vrstvy, nic nepocita. */
  function priprav(host, o) {
    var v = o || {};
    var stavJmeno = rozhodniStav(v);
    stav(host, stavJmeno,
      v.stavText || (stavJmeno === 'empty' ? (v.prazdno || 'Nothing to show yet.') : undefined),
      { opakuj: v.opakuj });
    if (stavJmeno === 'loading' || stavJmeno === 'error') {
      tabulka(host, []);
      return stavJmeno;
    }
    if (stavJmeno === 'empty') {
      if (v.titulek || v.souhrn || v.jednotka || v.obdobi || v.cerstvost) {
        popis(host, v);
      }
      tabulka(host, []);
      return stavJmeno;
    }
    popis(host, v);
    if (Array.isArray(v.tabulka) && v.tabulka.length) {
      tabulka(host, v.tabulka, { nadpis: v.nadpisTabulky || 'Data' });
    }
    return stavJmeno;
  }

  window.Etalon.graf = {
    stupnice: stupnice,
    pomer: pomer,
    pretekla: pretekla,
    osad: osad,
    krokPopisku: krokPopisku,
    // Anatomie z ECharts a D3. Počítá se tady, kreslí se v preview/kresba.js.
    osa: osa,
    cisloKratce: cisloKratce,
    formatOsy: formatOsy,
    radaBodu: radaBodu,
    kruh: kruh,
    prazdno: prazdno,
    hustotaPrahy: hustotaPrahy,
    stupenHustoty: stupenHustoty,
    MIN_DIL: MIN_DIL,
    STOPA: STOPA,
    MRIZKA: MRIZKA,
    // Sjednocena vrstva, jedno API pro vsechny grafy.
    bezPohybu: bezPohybu,
    jeCislo: jeCislo,
    normalizuj: normalizuj,
    rozhodniStav: rozhodniStav,
    popis: popis,
    tabulka: tabulka,
    stav: stav,
    mobilniPlan: mobilniPlan,
    stitek: stitek,
    priprav: priprav
  };
})();
