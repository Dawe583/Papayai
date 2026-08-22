/* ============================================================
   Etalon, úkony. Obrazovka Actions, oddíl 4 v docs/15.

   Medailon má dvě tváře: ťuknutí otevře nabídku MÍST, tažení nahoru
   tuhle desku, tedy to, co se dá UDĚLAT. Pět úkonů, ne šestnáct.
   Seznam, který se musí louskat, není zkratka.

   PĚTICE A PROČ PRÁVĚ TAHLE. Návrh v docs/15 jmenuje zapsat hodiny,
   nový zápis, novou zakázku, podklad k faktuře, report za týden a
   přiřadit práci. Zapsat hodiny odešlo s evidencí hodin, protože nikdo
   z týmu hodiny zapisovat nebude. Přiřazení nahradilo zařazení Inboxu,
   a to ze tří důvodů:

     1. Přiřazení potřebuje dvě rozhodnutí, co a komu. Z toho jedno
        ťuknutí neudělá nikdo, byl by to výběr a po něm druhý výběr.
     2. Data jsou podle docs/14-tym.md u každého svoje, takže přiřazením
        se u druhého člověka nepohne nic. Rozdělovník to říká na sobě
        a má na to celou obrazovku, do zkratky se to nevejde.
     3. Inbox se vysypává každý den, je to jeden ťuk bez jediné otázky
        a hromádka je podle 01-konceptu nejpoužívanější věc v appce.

   JEDNO ŤUKNUTÍ SE MYSLÍ VÁŽNĚ. Úkon nesmí být cesta na obrazovku, kde
   se teprve něco vyplňuje. Tři úkony se udělají celé (Inbox se zařadí
   na místě, podklad i report se otevřou hotové) a dva se bez psaní
   neobejdou, takže otevřou rovnou pole s kurzorem v něm: zápis na
   vysouvací desce, nová zakázka v prvním poli svého formuláře.

   ÚKON, KTERÝ NEJDE UDĚLAT, SE NENABÍZÍ JAKO AKTIVNÍ. Stav se počítá při
   každém kreslení, a znovu při ťuknutí: mezi vykreslením a prstem se
   data mohla změnit a šuplík nesmí slíbit něco, co už neplatí. Ztlumený
   řádek nezmizí, jen řekne důvod. Řádek, který jednou zmizí, se příště
   hledá, a zkratka se hledat nemá.

   ŠUPLÍK. Úkon, který vede na jinou obrazovku, se hlásí jako návrat
   (jdi s příznakem zpět). Deska pak odjede dolů, tedy tou cestou,
   kterou přišla, a nezůstane ležet v historii. Bez toho by šuplík
   odjel nahoru jako karta a z nové zakázky by se chodilo zpátky do
   něj, tedy jinam, než odkud se tažení začalo.

   PRÁZDNÝ PŘÍSTROJ. Dva úkony z pěti jdou udělat i v appce, ve které
   ještě nic není: zápis nepotřebuje nic a zakázka se právě zakládá.
   Nic tady nesmí předpokládat, že v přístroji jsou zakázky nebo lidé.

   Počítá se v data.js, tenhle soubor jen kreslí a pouští úkony. Kde už
   úkon v appce jinde je, používá se tatáž funkce a tatáž věta, aby to
   nebyla druhá appka vedle první.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  // Pohyb a zvuk jsou volitelné vrstvy sestavení, obrazovka se o ně nesmí opřít.
  // Bez nich musí obrazovka fungovat celá, jen tiše a bez dojezdu, takže
  // náhrady končí ve stejném stavu, jen okamžitě.
  var P = window.Etalon.pohyb || {
    zamitni: function () {},
    zamackni: function () {},
    lamely: function () {},
    bezPohybu: function () { return true; }
  };
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // Rám se skládá až za moduly, takže se hledá při každém použití.
  function A() { return window.Etalon.app || null; }
  function rekni(text) { var a = A(); if (a) a.rekni(text); }

  /** Činnost z GitHubu. Čtenář bydlí v app.js, který se skládá až za
      moduly, takže se na něj nesmí sáhnout dřív než při kreslení.
      Chybějící soubor není chyba, je to prázdno. */
  function tym() {
    var z = window.Etalon.zvenku;
    if (z && typeof z.tym === 'function') return z.tym();
    return { kdy: '', od: '', dnu: 0, repa: [], lide: [], tydny: [],
      pr: [], sloucene: [], issues: [] };
  }

  // ============================================================
  // NÁŘADÍ
  // ============================================================

  function q(el, klic) { return el ? el.querySelector('[data-p="' + klic + '"]') : null; }

  /** Do značek nesmí nic syrového. Text zápisu i název zakázky se píšou
      rukou a můžou v sobě mít cokoli. */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /** Zápis značek jen tehdy, když se opravdu liší. Kresli() běží při
      každé změně dat a zbytečné přepsání by shodilo zaostření. */
  function slozeni(el, kod) {
    if (!el || el.dataset.slozeno === kod) return el;
    el.innerHTML = kod;
    el.dataset.slozeno = kod;
    return el;
  }

  function radekBoku(k, v) {
    return '<div class="row"><span class="k">' + esc(k) + '</span>' +
      (v ? '<span class="v tab">' + esc(v) + '</span>' : '') + '</div>';
  }

  /** Štítek zakázky, tedy číslo a klient. Stojí na téhle desce dvakrát,
      ve frontě Inboxu a ve frontě k fakturaci, a musí to být tatáž věta:
      dvě jména jedné zakázky vedle sebe se čtou jako dvě zakázky. */
  function stitekZakazky(z) {
    if (!z) return '';
    return (z.cislo ? z.cislo + ' ' : '') +
      (D.jmenoKlienta(z.klient) || z.nazev || 'No name');
  }

  // ============================================================
  // FRONTA INBOXU, TEDY TABULKA V BOKU
  //
  // Řádek úkonu říká, KOLIK zápisů se zařadí; který je který, se z něj
  // přečíst nedá, a bez toho je Zařadit Inbox ťuknutí naslepo. Tenhle
  // blok je ta odpověď.
  //
  // KRESLÍ TO MODEL, NE TENHLE SOUBOR (preview/tabulka.js, plán B3
  // v docs/20-upgrade.md). Do 22. srpna tu stálo osm řádek vlastního
  // skládání: čtyři řádky .row seříznuté slice(0, 4) a pod nimi věta
  // "ještě tři zápisy". Model přinesl tři věci, které tu nebyly:
  //
  //   1. TŘETÍ SLOUPEC. Vedle textu a stáří stojí zakázka, kterou appka
  //      hádá, a u zápisu bez návrhu slova "without a job". Právě tohle
  //      Zařadit Inbox udělá (zaradVse() bere w.navrh) a do 22. srpna se
  //      to na téhle desce dalo přečíst až z oznámení PO ťuknutí.
  //   2. ŘAZENÍ. Nejnovější napřed je výchozí stav, tedy pořadí, ve
  //      kterém fronta stála i dřív (data.js, novyZapis() dělá unshift).
  //      Po zakázce se dá seřadit ťuknutím nebo Enterem a je z toho
  //      vidět, kolik zápisů spadne na jednu hromádku.
  //   3. ZBYTEK FRONTY JE DOSAŽITELNÝ. Seříznutí na čtyři řádky
  //      nahradilo stránkování po čtyřech, takže se pátý zápis dá
  //      přečíst, ne jenom spočítat. Čtyři řádky zůstávají, je to pořád
  //      fronta k nahlédnutí, ne druhý Inbox.
  //
  // Řazení a strana jsou stav pohledu, ne přístroje, tak se neukládají;
  // drží je ovladač tabulky, který překreslení přežije.
  // ============================================================

  // Model tabulky. Vrstva se skládá před moduly (build.py, seznam vrstev
  // u sestavení skriptu), takže tu při načtení je; null se hlídá kvůli
  // ořezanému sestavení, kde by chybějící vrstva shodila celou desku
  // místo jednoho bloku v boku.
  var T = window.Etalon.tabulka || null;

  /* Kolik zápisů unese strana. Čtyři, tedy přesně tolik, kolik jich
     tady stálo do 22. srpna: bok měří 355 bodů na 1440 a 370 na 402
     (změřeno), takže je tabulka na obou zařízeních v režimu seznam
     a čtyři dvouřádkové položky jsou 212 bodů. Pátý řádek by z fronty
     k nahlédnutí udělal seznam ke čtení. */
  var NA_STRANU = 4;

  /* Odkdy má fronta filtrační pole. Není to odhad z Reportu, je to
     vlastní pravidlo a plyne ze stránkování: dokud se celá fronta vejde
     na jednu stranu, nemá filtr co schovat, protože je všechno vidět
     naráz. Teprve pátý zápis je ten, kvůli kterému se listuje, a od něj
     je levnější napsat slovo než listovat. Změřeno v boku na 402:
     pole i s mezerou pod sebou 75 bodů, položka fronty 53. */
  var FILTR_OD = NA_STRANU + 1;

  /** Sloupce fronty. Skládají se při každém kreslení, protože o filtru
      rozhoduje délka fronty; model si z definice bere jen to, co se
      změnilo, a řazení ani stranu tím neztratí. */
  function sloupceFronty(ceka) {
    return [
      { klic: 'text', popisek: 'Note', vSeznamu: 'hlavni',
        filtr: ceka.length >= FILTR_OD, filtrPopisek: 'Find a note' },
      // Kam zápis spadne. Hodnota je rovnou to, co je vidět, ne id
      // zakázky: kdyby se řadilo podle id a četlo podle jména, seřadila
      // by se fronta podle něčeho, co na desce nikde nestojí.
      { klic: 'navrh', popisek: 'Job',
        hodnota: function (w) {
          return stitekZakazky(w.navrh ? D.zakazka(w.navrh) : null) || 'without a job';
        } },
      // Stáří vpravo a v tabulkových číslicích. Řadí se podle času
      // v milisekundách, ne podle věty "2 h ago": ta se řadí abecedně
      // a 2 h by stálo za 10 min.
      { klic: 'cas', popisek: 'When', zarovnani: 'vpravo',
        radit: 'cislo', prvni: 'desc',
        text: function (h) { return D.pred(h); } }
    ];
  }

  function kresliFrontu(el) {
    // Modul úkonů kreslí i panel příkazů na obrazovce Hledání
    // (30-zapis.js), a ten bok nemá. Chybějící hostitel je tedy běžný
    // stav, ne chyba.
    var host = q(el, 'ukonyFronta');
    if (!host || !T) return;
    var ceka = cekaVInboxu();
    ukaz(el, 'ukonyPusto', !ceka.length);
    if (!ceka.length) {
      // Prázdná fronta je věta, ne tabulka o nula řádcích: lišta se
      // třemi tlačítky řazení nad ničím je nábytek. Prázdný zápis je
      // zároveň jediné místo, ze kterého build.py pozná, že do slotu
      // modul píše, a vypíchne z ostré appky statický výpis; ten ve
      // fragmentu stojí kvůli galerii, která moduly nespouští.
      host.innerHTML = '';
      return;
    }
    T.sestav(host, {
      popis: 'In Inbox',
      sloupce: sloupceFronty(ceka),
      data: ceka,
      // Identita řádku je id zápisu, ne pořadí: podle ní model pozná,
      // že se týž zápis po přeřazení jen přesunul (a řádek přejede).
      klic: function (w) { return w.id; },
      razeni: { klic: 'cas', desc: true },
      strana: NA_STRANU,
      // Kolik jich čeká, stojí pod názvem úkonu ("3 notes by the
      // guess"). Druhý počet pod frontou by říkal totéž jinými slovy.
      pocet: false,
      prazdnoFiltr: 'No note matches'
    });
  }

  /** Co se dá vystavit, do BOKU. Řádek úkonu nese jedinou zakázku, tu
      s nejvyšší částkou, protože podklad se otevírá s ní v ruce. Kolik
      jich čeká celkem a za kolik, se z něj nepozná.

      TENHLE BLOK MODELEM TABULKY NEJDE, a je to rozhodnutí, ne opomenutí.
      Dva důvody, obojí měřené na téže desce:

        1. Poslední řádek je součet, a součet model nemá. Patička
           preview/tabulka.js umí počet řádků a stránkování, ne sumu
           sloupce. Celkem by tedy muselo vypadnout z tabulky ven a stát
           pod ní jako samostatná řádka, tedy dvě kresby jednoho seznamu.
        2. Fronta je krátká a řadit ji nemá co dát. V zkušebních datech
           je jedna zakázka k fakturaci, ve skutečném přístroji jich je
           tolik, kolik je předaných zakázek se sjednanou cenou. Lišta
           řazení stojí 44 bodů; nad jedním řádkem je to nábytek, který
           by v boku o 355 bodech ubral místo právě té jediné částce,
           kvůli které se sem člověk dívá.

      Fronta Inboxu je opačný případ a proto tabulkou je: roste s každým
      zápisem, do 22. srpna se seřezávala na čtyři řádky větou "ještě tři
      zápisy" a chyběl v ní třetí údaj, tedy kam zápis spadne. */
  function kodFaktur() {
    var radky = [];
    var celkem = 0;
    D.db.zakazky.forEach(function (z) {
      if (!z) return;
      var castka = D.kFakturaci(z);
      if (castka <= 0) return;
      celkem += castka;
      radky.push(radekBoku(stitekZakazky(z), D.cislo(castka) + ' Kč'));
    });
    if (!radky.length) {
      return '<span class="lbl">To invoice</span>' +
        '<div class="pod mt1">No finished work.</div>';
    }
    return '<span class="lbl">To invoice</span>' +
      '<div class="list tight mt1">' + radky.join('') +
      radekBoku('Total', D.cislo(celkem) + ' Kč') + '</div>';
  }

  /** Odkrytí a schování. Text se přitom nepřepisuje, a je to podmínka,
      ne úspora: slot, do kterého modul nepíše, si nechá text i v ostré
      appce (build.py, psane_sloty), takže se prázdný stav nemusí psát
      na dvou místech. */
  function ukaz(el, klic, jak) {
    var x = q(el, klic);
    if (x && x.hidden !== !jak) x.hidden = !jak;
  }

  /** Zápis textu jen tehdy, když se opravdu liší. Kresli() běží při každé
      změně dat a zbytečný zápis by shodil výběr textu pod prstem. */
  function pis(el, klic, text) {
    var x = q(el, klic);
    if (x && x.textContent !== text) x.textContent = text;
    return x;
  }

  // ============================================================
  // OZNÁMENÍ
  //
  // q-toast pod seznamem. Je tu proto, že zařazení Inboxu je jediný
  // úkon, po kterém se na téhle desce zůstává: ostatní čtyři odejdou
  // jinam a odpovědí je ta nová obrazovka. Bez oznámení by se po
  // zařazení nedalo poznat, že se něco stalo, protože se změní jen
  // jedna řádka pod názvem.
  //
  // Doba je MUI Snackbar autoHideDuration, tedy 2600 ms u krátké
  // zprávy, a odchod je leavingScreen 195 z pohyb.css (.q-toast.odchazi).
  // Odchod je rychlejší než příchod: co odjíždí, je už přečtené.
  // ============================================================

  var deska = null;
  var casovacOznamu = null;
  var casovacUklidu = null;
  var OZNAM_VIDET = 2600;
  var OZNAM_ODCHOD = 195;

  function oznam(veta) {
    var x = deska ? deska.querySelector('[data-p="oznam"]') : null;
    if (!x) return;
    clearTimeout(casovacOznamu);
    clearTimeout(casovacUklidu);
    x.classList.remove('odchazi');
    x.textContent = veta || '';
    // Skrytí a odkrytí spustí příchod znovu, protože se mění display.
    // Druhé oznámení tak přijede, nepřepíše se pod rukou.
    x.hidden = true;
    if (!veta) return;
    x.hidden = false;
    casovacOznamu = setTimeout(function () {
      x.classList.add('odchazi');
      casovacUklidu = setTimeout(function () {
        x.hidden = true;
        x.classList.remove('odchazi');
      }, OZNAM_ODCHOD);
    }, OZNAM_VIDET);
  }

  /** Zamítnutí. Prvek zavrtí hlavou, ozve se chyba a řekne se proč.
      Tiché nic by znamenalo, že appka neví, co se stalo. Důvod jde
      i do oznámení: rekni() mluví do odečítače obrazovky, oznámení
      je totéž pro oči. */
  /** Co se má rozjet, až obrazovka dosedne, ne při každém překreslení.
      Rám kreslí a příchod obrazovky pouští hned za kreslením, takže se
      v kresli() o něm ještě neví. Fronta mikroúloh doběhne na konci
      téhož kroku, tedy už po příchodu a ještě před vykreslením snímku. */
  function priPrichodu(el, co) {
    if (!window.Promise) return;
    Promise.resolve().then(function () {
      var plocha = el.querySelector('.stage') || el;
      if (plocha.classList.contains('najezd')) co();
    });
  }

  function odmitni(x, veta) {
    P.zamitni(x);
    Z.cvak('chyba');
    rekni(veta);
    oznam(veta);
  }

  // ============================================================
  // STAV JEDNOTLIVÝCH ÚKONŮ
  //
  // Každý vrací lze a pod, tedy jestli se to teď dá udělat a co má stát
  // pod názvem. U možného úkonu je to údaj, který slibuje, co ten jeden
  // ťuk provede, u nemožného důvod, proč nejde. Jsou to čisté funkce nad
  // db, takže se dají zavolat při kreslení i znovu při ťuknutí.
  // ============================================================

  function vzdy() { return { lze: true }; }

  /** Co je v Inboxu vidět. Bere se to přes filtr Inboxu, ne přes celou
      hromádku: zařadit jedním ťuknutím i cizí zápisy, které nejsou na
      obrazovce, by znamenalo rozhodnout za někoho jiného o něčem, co
      nevidím. Je to stejné pravidlo jako u Potvrdit vše. */
  function cekaVInboxu() {
    return D.podleFiltru('hromadka', D.nezarazene());
  }

  function stavInboxu() {
    var ceka = cekaVInboxu();
    if (!ceka.length) return { lze: false, pod: 'Inbox is empty' };
    return { lze: true, pod: D.kusy(ceka.length, 'note') + ' by the guess' };
  }

  /** Zakázka, ze které jde vystavit nejvíc. Podklad se otevírá s ní
      v ruce, ne s tou, kterou by si obrazovka vybrala sama: řádek slíbil
      konkrétní číslo a musí ho dodržet. */
  function naFakturu() {
    var nej = null;
    D.db.zakazky.forEach(function (z) {
      if (!z) return;
      var castka = D.kFakturaci(z);
      if (castka <= 0) return;
      if (nej && castka <= nej.castka) return;
      nej = { z: z, castka: castka };
    });
    return nej;
  }

  function stavFaktury() {
    var k = naFakturu();
    // Rozpracovaná práce podklad neudělá. Typ ceny zanikl, takže se
    // fakturuje jedině předaná zakázka se sjednanou cenou a tady nesmí
    // stát nabídka, ze které by vypadla nula.
    if (!k) return { lze: false, pod: 'No finished work to invoice' };
    var jmeno = D.jmenoKlienta(k.z.klient) || k.z.nazev || 'No name';
    return {
      lze: true,
      pod: (k.z.cislo ? k.z.cislo + ' ' : '') + jmeno + ', ' + D.cislo(k.castka) + ' Kč'
    };
  }

  /** Období reportu. Tři možnosti má obrazovka Report, zkratka nabízí
      tu jedinou, která se dělá pravidelně, tedy minulý týden. */
  function tydenReportu() { return D.obdobi('tyden'); }

  /** Kdo se do reportu počítá. Musí to vyjít stejně jako na obrazovce
      Report, jinak by zkratka ztlumila úkon, který by tam obsah měl.
      U jednoho člověka v přístroji filtr nic nedělí. */
  function kdoDoReportu() {
    return D.lide().length > 1 ? D.ja() : '';
  }

  /** Od a do jednou větou. Rok se nepíše, minulý týden je vždycky letos,
      a měsíc jen jednou, když je stejný: "Aug 3 to 9" se čte líp než
      dvakrát celé datum. Tvar data skládá data.js, tady se jen spojuje. */
  function rozsah(ob) {
    if (!ob.od || !ob.do) return '';
    var a = D.zDne(ob.od);
    var b = D.zDne(ob.do);
    if (a.getMonth() === b.getMonth()) return D.datumKratce(ob.od) + ' to ' + b.getDate();
    return D.datumKratce(ob.od) + ' to ' + D.datumKratce(ob.do);
  }

  function stavReportu() {
    var ob = tydenReportu();
    var r = D.report(ob.od, ob.do, kdoDoReportu());
    // Commity ruší prázdno stejně jako na obrazovce Report: když
    // v přístroji za období nic není a na GitHubu přitom něco je, tak
    // se něco stalo a report to má co říct. Bez souboru zvenku je to
    // prázdno prostě prázdno.
    var venku = tym().lide.some(function (x) { return x && x.commitu; });
    if (r.prazdny && !venku) {
      return { lze: false, pod: 'Nothing happened last week' };
    }
    return { lze: true, pod: rozsah(ob) };
  }

  // ============================================================
  // SAMOTNÉ ÚKONY
  // ============================================================

  /** Zápis rukou. Tatáž deska a tatáž věta jako v Inboxu a jako po
      puštění medailonu bez nahrávky: je to jeden úkon appky, ne tři. */
  function novyZapis() {
    var a = A();
    if (!a) return;
    a.dialog('Capture', 'What should I remember', function (text) {
      if (!text) return;
      D.novyZapis(text, 'psaní');
      Z.cvak('cedule');
      rekni('In Inbox');
    });
  }

  /** Hromádka se zařadí podle návrhu, tedy přesně to, co dělá Potvrdit
      vše v Inboxu. Zápis bez návrhu se zařadí bez zakázky, a musí se to
      říct: jinak by appka tvrdila, že roztřídila i to, co netušila. */
  function zaradInbox(radek) {
    var ceka = cekaVInboxu();
    var slepych = ceka.filter(function (w) { return !w.navrh; }).length;
    var n = D.zaradVse(ceka.map(function (w) { return w.id; }));
    Z.cvak('cedule');
    // Řádek se zamáčkne sám. Úkon se stal na místě, obrazovka se nikam
    // nepřepnula, takže bez toho není na desce vidět, že se něco událo.
    P.zamackni(radek);
    var veta = slepych
      ? 'Filed ' + n + ', ' + slepych + ' of them without a job'
      : 'Filed ' + D.kusy(n, 'note');
    rekni(veta);
    oznam(veta);
  }

  /** Odchod ze šuplíku. Hlásí se jako návrat, ne jako cesta dál: deska
      pak odjede dolů, tedy tou cestou, kterou přišla, a nezůstane ležet
      v historii. Kdo se z nové zakázky vrací, má skončit tam, odkud
      tažení začalo, ne v šuplíku. */
  function odejdi(kam, id) {
    var a = A();
    if (!a) return;
    Z.cvak('kov');
    a.jdi(kam, id, true);
  }

  function naPodklad() {
    var k = naFakturu();
    if (!k) return;
    odejdi('faktura', k.z.id);
  }

  function naReport() {
    // Obrazovka Report si pamatuje, na jaké období se na ní někdo
    // naposled díval. Zkratka slibuje týden a datum toho týdne má
    // napsané pod sebou, takže ho musí i přestavit: otevřít minulý
    // měsíc pod nadpisem Report za týden by byla lež o vlastní práci.
    // Přepínač na obrazovce zůstává, kdyby se chtěl někdo podívat jinam,
    // a volba člověka se nechává, jak si ji kdo nastavil: toho řádek
    // neslibuje.
    var pohled = document.querySelector('.view[data-view="report"]');
    if (pohled) pohled.dataset.obdobi = 'tyden';
    odejdi('report', null);
  }

  // Dojezd karty, po kterém se dá zaostřit. 0,34 s má příchod v
  // pohyb.css a k tomu rezerva: zaostřit dřív znamená odrolovat plochu
  // uprostřed pohybu.
  var DOJEZD = 380;

  /** Nová zakázka je jediný úkon, který se bez psaní neobejde a nemá pro
      něj desku: formulář má vlastní obrazovku. Kurzor se proto posadí do
      prvního pole, tedy do klienta. Bez toho by to nebyl úkon, ale odkaz.

      Pole se hledá v tom jednom pohledu, ne v celém dokumentu: v appce
      leží všechny obrazovky vedle sebe a stejně pojmenované pole může
      jednou přibýt i jinde. Když se mezitím odešlo jinam, nezaostřuje se
      nic, jinak by kurzor skočil do obrazovky, na kterou se nikdo nedívá. */
  function novaZakazka() {
    odejdi('nova', null);
    setTimeout(function () {
      var pohled = document.querySelector('.view[data-view="nova"]');
      if (!pohled || !pohled.classList.contains('on')) return;
      var pole = pohled.querySelector('[data-pole="klient"]');
      if (pole) { try { pole.focus(); } catch (e) {} }
    }, DOJEZD);
  }

  // ============================================================
  // TABULKA ÚKONŮ
  //
  // Klíč sedí na data-ukon ve fragmentu. Pořadí řádků drží obrazovka,
  // ne tenhle soubor: je to sazba, ne chování.
  // ============================================================

  var UKONY = {
    zapis: { stav: vzdy, udelej: novyZapis },
    zaradit: { stav: stavInboxu, udelej: zaradInbox },
    faktura: { stav: stavFaktury, udelej: naPodklad },
    report: { stav: stavReportu, udelej: naReport },
    zakazka: { stav: vzdy, udelej: novaZakazka }
  };

  /** Ztlumení řádku. Značka se přehazuje, ne přepisuje: sáhnout na řádek
      naslepo při každém kreslení by shodilo zaostření zrovna z toho
      úkonu, na kterém někdo stojí klávesnicí. */
  function oznac(el, klic, s) {
    var radek = el.querySelector('[data-ukon="' + klic + '"]');
    if (!radek) return;
    var nelze = !s.lze;
    if (radek.classList.contains('nelze') !== nelze) radek.classList.toggle('nelze', nelze);
    var stav = nelze ? 'true' : 'false';
    if (radek.getAttribute('aria-disabled') !== stav) radek.setAttribute('aria-disabled', stav);
  }

  function spust(radek) {
    var u = UKONY[radek.dataset.ukon];
    if (!u) return;
    // Stav se čte znovu, ne z posledního kreslení: mezi vykreslením
    // a prstem se data mohla změnit a šuplík nesmí udělat něco, co už
    // neplatí. Nemožný úkon zavrtí hlavou a řekne důvod, nespadne.
    var s = u.stav();
    if (!s.lze) { odmitni(radek, s.pod); return; }
    u.udelej(radek);
  }

  // ============================================================
  // OBRAZOVKA
  // ============================================================

  O.ukony = {

    sestav: function (el) {
      // Deska se drží kvůli oznámení: toast leží mimo řádek, na který
      // se ťuklo, takže se k němu musí dostat i úkon, který dostal jen
      // svůj řádek.
      deska = el;
      // Řádky jsou skutečná tlačítka, takže Enter i mezerník pouštějí
      // click samy a tabulátor na ně dojde; stačí jeden posluchač.
      el.addEventListener('click', function (e) {
        var radek = e.target.closest ? e.target.closest('[data-ukon]') : null;
        if (radek) spust(radek);
      });
    },

    kresli: function (el) {
      deska = el;
      // Klíče slotů stojí napsané celé schválně. build.py z nich pozná,
      // do kterých míst modul píše, a v ostré appce je vyprázdní, aby
      // ukázkový obsah z fragmentu ani neproblikl.
      var s;

      oznac(el, 'zapis', vzdy());

      s = stavInboxu();
      pis(el, 'hromadka', s.pod);
      oznac(el, 'zaradit', s);

      s = stavFaktury();
      pis(el, 'podklad', s.pod);
      oznac(el, 'faktura', s);

      s = stavReportu();
      pis(el, 'obdobi', s.pod);
      oznac(el, 'report', s);

      oznac(el, 'zakazka', vzdy());

      // BOK. Dvě fronty, ze kterých se skládají údaje pod názvy úkonů:
      // co leží v Inboxu a co se dá vystavit. První je tabulka z modelu
      // (preview/tabulka.js), druhá zůstává seznamem řádků, viz poznámku
      // nad kodFaktur().
      kresliFrontu(el);
      slozeni(q(el, 'ukonyFaktury'), kodFaktur());

      // Úkony dosednou po jednom, ale jen při vstupu na obrazovku.
      // Do 20. srpna ležely řádky rovnou na ploše a pořadí jim rozdával
      // nájezd plochy sám; od chvíle, kdy stojí v jednom q-seznam, je
      // pro nájezd plochy jeden prvek a přijely by naráz. Lamely dělají
      // totéž o patro níž, tedy dětem seznamu.
      priPrichodu(el, function () {
        P.lamely(el.querySelector('.q-seznam'));
      });
    }
  };
})();
