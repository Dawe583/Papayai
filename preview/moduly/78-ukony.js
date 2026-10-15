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
    stagger: function () {},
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
  var esc = window.Etalon.esc;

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

  /** Fronta Inboxu do BOKU. Řádek úkonu říká, KOLIK zápisů se zařadí;
      který je který, se z něj přečíst nedá, a bez toho je Zařadit Inbox
      ťuknutí naslepo. Čtyři řádky a dost: je to fronta k nahlédnutí,
      ne druhý Inbox. */
  function kodInboxu() {
    var ceka = cekaVInboxu();
    if (!ceka.length) {
      return '<span class="lbl">In Inbox</span>' +
        '<div class="pod mt1">Nothing is waiting.</div>';
    }
    var radky = ceka.slice(0, 4).map(function (w) {
      return radekBoku(w.text, D.pred(w.cas));
    }).join('');
    var zbyva = ceka.length - 4;
    return '<span class="lbl">In Inbox</span>' +
      '<div class="list tight mt1">' + radky + '</div>' +
      (zbyva > 0 ? '<div class="pod mt1">' + D.kusy(zbyva, 'more note') + '.</div>' : '');
  }

  /** Co se dá vystavit, do BOKU. Řádek úkonu nese jedinou zakázku, tu
      s nejvyšší částkou, protože podklad se otevírá s ní v ruce. Kolik
      jich čeká celkem a za kolik, se z něj nepozná. */
  function kodFaktur() {
    var radky = [];
    var celkem = 0;
    D.db.zakazky.forEach(function (z) {
      if (!z) return;
      var castka = D.kFakturaci(z);
      if (castka <= 0) return;
      celkem += castka;
      radky.push(radekBoku((z.cislo ? z.cislo + ' ' : '') +
        (D.jmenoKlienta(z.klient) || z.nazev || 'No name'),
        D.cislo(castka) + ' Kč'));
    });
    if (!radky.length) {
      return '<span class="lbl">To invoice</span>' +
        '<div class="pod mt1">No finished work.</div>';
    }
    return '<span class="lbl">To invoice</span>' +
      '<div class="list tight mt1">' + radky.join('') +
      radekBoku('Total', D.cislo(celkem) + ' Kč') + '</div>';
  }

  /** Minulý týden v číslech, do BOKU. Úkon Report slibuje týden a řádek
      nese jen jeho rozsah; co se za ten týden stalo, je druhé čtení,
      které bez boku vede jedině na jinou obrazovku. Čísla počítá táž
      funkce report jako na Reportu a s tímtéž filtrem člověka, takže
      zkratka nikdy neslíbí týden, který tam pak nebude. Prázdno ruší
      commity ze stejného důvodu jako stavReportu() výš. */
  function kodTydne() {
    var ob = tydenReportu();
    var r = D.report(ob.od, ob.do, kdoDoReportu());
    var venku = tym().lide.some(function (x) { return x && x.commitu; });
    var lbl = '<span class="lbl">LAST WEEK · IN NUMBERS</span>';
    if (r.prazdny && !venku) {
      return lbl + '<div class="pod mt1">Nothing happened last week.</div>';
    }
    var radky = radekBoku('Phase moves', String(r.faze.length)) +
      radekBoku('Promises kept', String(r.sliby.length)) +
      radekBoku('Invoices issued', String(r.faktury.length));
    if (r.fakturovano) {
      radky += radekBoku('Invoiced', D.cislo(r.fakturovano) + ' Kč');
    }
    return lbl + '<div class="list tight mt1">' + radky + '</div>';
  }

  /** Zápis textu jen tehdy, když se opravdu liší. Kresli() běží při každé
      změně dat a zbytečný zápis by shodil výběr textu pod prstem. */
  function pis(el, klic, text) {
    var x = q(el, klic);
    if (x && x.textContent !== text) x.textContent = text;
    return x;
  }

  // ============================================================
  // ÚKOLY A JEJICH ZAKÁZKA (mezera M15)
  //
  // CO CHYBĚLO. Úkoly umí window.Etalon.ukoly (moduly/70-terminy.js):
  // text, priorita 1 az 3, termín, hotovo, kdo. Zakázku ani klienta
  // záznam NENESE, takže úkol visel ve vzduchu, a přitom devět z deseti
  // úkolů k nějaké zakázce patří. Vlastní obrazovku úkoly nemají,
  // fragment ukoly v build.py neexistuje.
  //
  // CO S TÍM DĚLÁ TENHLE SOUBOR. Vazbu čte, nezakládá: úkol pole
  // zakazka (a klient) od vlny 16 v datové vrstvě MÁ, takže se bere
  // doslova. Hádání vazby z textu podle jména klienta tady do vlny 16
  // stálo a je pryč: údaj nahradil odhad, a odhad, který vede na cizí
  // zakázku, je horší než řádek bez vazby.
  //
  // Nic se tu neukládá. Vazba se čte nad živými daty při každém
  // kreslení, takže nemůže zastarat a nemůže přepsat, co si člověk
  // zapsal sám.
  // ============================================================

  function ukolyModul() {
    var u = window.Etalon.ukoly;
    return (u && typeof u.seznam === 'function') ? u : null;
  }

  function ziveUkoly() {
    var u = ukolyModul();
    return u ? u.seznam() : [];
  }

  /** Zakázka úkolu. Čte zapsaná pole, nic nedopočítává. Zakázka
      smazaná mezitím z databáze se chová jako žádná. Klient s jedinou
      zakázkou na ni ukazuje, protože je to jednoznačné, ne odhad. */
  function zakazkaUkolu(uk) {
    if (!uk) return null;
    if (uk.zakazka) {
      var z = D.zakazka(uk.zakazka);
      if (z) return { z: z };
    }
    if (uk.klient) {
      var jeho = D.db.zakazky.filter(function (x) { return x && x.klient === uk.klient; });
      if (jeho.length === 1) return { z: jeho[0] };
    }
    return null;
  }

  /** Štítek zakázky v řádku úkolu. Číslo a klient, tedy táž dvojice,
      jakou nese řádek na ponku, aby se dvě jména téže práce nerozešla. */
  function stitekZakazky(z) {
    var jmeno = D.jmenoKlienta(z.klient) || z.nazev || 'No name';
    return (z.cislo ? z.cislo + ' ' : '') + jmeno;
  }

  // Priority tak, jak je zakládá ukPridej v 70-terminy.js: 1 dnes,
  // 2 tenhle týden, 3 někdy. Slova jsou anglicky, appka mluví anglicky.
  var PRIORITY = [
    { p: 1, jmeno: 'Today' },
    { p: 2, jmeno: 'This week' },
    { p: 3, jmeno: 'Someday' }
  ];

  function slovemPriorita(p) {
    var x = PRIORITY.filter(function (v) { return v.p === p; })[0];
    return x ? x.jmeno.toLowerCase() : 'someday';
  }

  var prioFiltr = {};

  function prioZapnute() {
    return Object.keys(prioFiltr).filter(function (k) { return prioFiltr[k]; });
  }

  function modelUkolu(normalizovat) {
    var vsechny = ziveUkoly();
    var pocty = {};
    vsechny.forEach(function (u) {
      var priorita = String(u.priorita || 2);
      pocty[priorita] = (pocty[priorita] || 0) + 1;
    });
    if (normalizovat) {
      Object.keys(prioFiltr).forEach(function (k) {
        if (!pocty[k]) delete prioFiltr[k];
      });
    }
    var dostupne = PRIORITY.filter(function (v) { return pocty[String(v.p)] > 0; });
    if (normalizovat && dostupne.length < 2) prioFiltr = {};
    var zapnute = dostupne.length < 2 ? [] : prioZapnute().filter(function (k) {
      return !!pocty[k];
    });
    var vybrane = zapnute.length
      ? vsechny.filter(function (u) { return zapnute.indexOf(String(u.priorita || 2)) >= 0; })
      : vsechny;
    return {
      count: vsechny.length,
      filterCount: zapnute.length,
      filters: dostupne.length < 2 ? [] : dostupne.map(function (v) {
        return { priority: v.p, label: v.jmeno, count: pocty[String(v.p)], selected: !!prioFiltr[String(v.p)] };
      }),
      items: vybrane.map(function (u) {
        var vazba = zakazkaUkolu(u);
        var priorita = Number(u.priorita || 2);
        var datum = u.deadline ? D.zbyva(u.deadline) : slovemPriorita(priorita);
        return {
          id: u.id,
          text: u.text || 'Task',
          priority: priorita,
          priorityLabel: slovemPriorita(priorita),
          deadline: u.deadline || '',
          dueLabel: datum,
          jobId: vazba ? vazba.z.id : '',
          jobLabel: vazba ? stitekZakazky(vazba.z) : '',
          subtitle: vazba ? datum : 'no job, ' + datum
        };
      }),
      emptyFiltered: vybrane.length === 0 && vsechny.length > 0
    };
  }


  /** Řádek úkolu. Dvouúrovňový .item z etalonu, tedy týž tvar jako řádek
      zakázky na ponku: nahoře co se má udělat, dole čeho se to týká.
      Úkol se zakázkou vede na tu zakázku přes data-go, tedy obsluhou
      rámu; úkol bez ní nikam nevede a neslibuje to ani kurzorem. */
  function radekUkolu(uk) {
    var atr = uk.jobId ? ' data-go="zakazka" data-id="' + esc(uk.jobId) + '"' : '';
    return '<div class="item"' + atr + '>' +
      '<div><div class="txt">' + esc(uk.text) + '</div>' +
      '<div class="stav">' +
      (uk.jobLabel ? '<span class="q-chip mala">' + esc(uk.jobLabel) + '</span>' : '') +
      '<span class="sub">' + esc(uk.subtitle) + '</span>' +
      '</div></div></div>';
  }
  /** Prázdno je stav, ne prázdná obrazovka. Úkol se na téhle desce
      nezakládá (zakládá se v Operations), tak věta ukáže tam. */
  function prazdnoUkolu(zuzeno) {
    return '<div class="q-prazdno">' +
      '<span class="nadpis">' + (zuzeno ? 'Nothing in that box' : 'No tasks') + '</span>' +
      '<span class="telo">' + (zuzeno
        ? 'Turn a chip off above and the rest comes back.'
        : 'Tasks are written down in Operations. Each one that names a client lands on its job by itself.') +
      '</span></div>';
  }

  function kresliUkoly(el) {
    var blok = q(el, 'ukolyBlok');
    if (!blok) return;
    var model = modelUkolu(true);
    pis(el, 'ukolyPocet', String(model.count));
    var filtry = q(el, 'ukolyFiltry');
    if (filtry) filtry.hidden = model.filters.length < 2;
    slozeni(q(el, 'ukolyRada'), model.filters.map(function (v) {
      return '<button class="q-chip klik' + (v.selected ? ' akcent' : '') + '" type="button"' +
        ' data-akce="prio" data-prio="' + v.priority + '" aria-pressed="' +
        (v.selected ? 'true' : 'false') + '">' + (v.selected ? '<i class="tecka"></i>' : '') +
        esc(v.label + ' ' + v.count) + '</button>';
    }).join(''));
    var pata = q(el, 'ukolyPata');
    if (pata) pata.hidden = model.filterCount === 0;
    pis(el, 'ukolyStav', model.filterCount ? D.kusy(model.filterCount, 'filter') + ' on.' : '');
    slozeni(q(el, 'ukoly'), model.items.length
      ? model.items.map(radekUkolu).join('')
      : prazdnoUkolu(model.emptyFiltered));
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
    return veta;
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

      Pole se nejdřív hledá v ploše Vision, pak v dosavadním pohledu.
      Pokud člověk mezitím odešel jinam, nezaostřuje se nic. */
  function novaZakazka() {
    odejdi('nova', null);
    setTimeout(function () {
      var pole = document.querySelector('[data-ui="vision-app-shell"] [data-new-job-field="client"]');
      if (!pole) {
        var pohled = document.querySelector('.view[data-view="nova"]');
        if (pohled && pohled.classList.contains('on')) pole = pohled.querySelector('[data-pole="klient"]');
      }
      if (pole && pole.getClientRects().length) { try { pole.focus(); } catch (e) {} }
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

  function spustUkon(klic, radek) {
    var u = UKONY[klic];
    if (!u) return { ok: false, message: '' };
    var s = u.stav();
    if (!s.lze) {
      if (radek) odmitni(radek, s.pod);
      return { ok: false, message: s.pod || '' };
    }
    var message = u.udelej(radek);
    return { ok: true, message: typeof message === 'string' ? message : '' };
  }

  function spust(radek) {
    return radek ? spustUkon(radek.dataset.ukon, radek) : { ok: false, message: '' };
  }

  function prepnoutPrioritu(priorita) {
    var k = String(priorita);
    if (!PRIORITY.some(function (v) { return String(v.p) === k; })) return false;
    if (prioFiltr[k]) delete prioFiltr[k]; else prioFiltr[k] = true;
    Z.cvak('kov');
    if (deska) kresliUkoly(deska);
    return true;
  }

  function vymazatPriority() {
    if (!prioZapnute().length) return false;
    prioFiltr = {};
    Z.cvak('guma');
    if (deska) kresliUkoly(deska);
    return true;
  }

  // ============================================================
  // LG PROVOZNI POHLED
  //
  // Ctvery oddil pod zkratkami: kdo jedna, co hori, co prijde a co se
  // stalo. Cte se z toho, co uz v datech lezi, nic se neuklada a nic se
  // nehadá. Kdo je filtr na displeji, pritomnost se nemeri. Sdilena cisla
  // nesou stari souboru. Prazdno nese .neu-card-well, stav .neu-chip, akce
  // .neu-btn. Slot drzi bud karty, nebo jedno prazdno.
  // ============================================================

  function lgVlastnik(kdo) {
    if (!kdo) return 'Unassigned';
    try { return D.jmenoCloveka(kdo) || 'Unassigned'; } catch (e) { return 'Unassigned'; }
  }

  function lgNazevPrace(x) {
    if (!x) return 'Untitled';
    return (x.cislo ? x.cislo + ' ' : '') + (x.nazev || 'Untitled');
  }

  function lgStari(kdy) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(kdy || ''))) return -1;
    try {
      var den = 24 * 60 * 60 * 1000;
      var rozdil = Math.round((D.zDne(D.den(D.dnes())) - D.zDne(kdy)) / den);
      return rozdil < 0 ? 0 : rozdil;
    } catch (e) { return -1; }
  }

  function lgSdilenyChip() {
    var t = tym();
    var ma = t && ((t.lide && t.lide.length) || t.kdy);
    if (!ma) return '<div class="lg-chipy"><span class="neu-chip">Shared data missing</span></div>';
    var st = lgStari(t.kdy);
    var slovo = st < 0 ? 'Shared data missing'
      : (st <= 1 ? 'Shared data fresh' : (st <= 4 ? 'Shared data ageing' : 'Shared data stale'));
    var kdy = '';
    try { kdy = t.kdy ? ', collected ' + D.datum(t.kdy) : ''; } catch (e) {}
    return '<div class="lg-chipy"><span class="neu-chip">' + esc(slovo + kdy) + '</span></div>';
  }

  function lgKdoHtml() {
    var id = '';
    try { id = D.ja(); } catch (e) {}
    var jm = lgVlastnik(id);
    var vlastnich = 0;
    var ukolu = 0;
    try {
      var r = D.rozdelovnik();
      (r.lide || []).forEach(function (s) { if (s && s.id === id) vlastnich = s.kolik; });
    } catch (e) {}
    try {
      ukolu = ziveUkoly().filter(function (u) { return u && u.kdo === id; }).length;
    } catch (e) {}
    return '<div class="neu-card">' +
      '<div class="lg-radek"><span class="lg-jmeno">' + esc(jm) + '</span>' +
      '<span class="lg-vedle">' + esc(D.kusy(vlastnich, 'work item')) + '</span></div>' +
      '<span class="lg-sub">' + esc(D.kusy(ukolu, 'own task')) + '</span>' +
      '<span class="lg-sub">Who is a display filter, not access control.</span>' +
      '</div>';
  }

  function lgBlokeryHtml() {
    var radky = [];
    try {
      radky = (D.rozdelovnik().radky || []).filter(function (x) { return x && x.stav === 'hori'; });
    } catch (e) { radky = []; }
    if (!radky.length) return '<div class="neu-card-well">No blockers</div>';
    var ukaz = radky.slice(0, 6);
    return '<div class="neu-card">' + ukaz.map(function (x) {
      return '<div class="lg-radek"><span class="lg-jmeno">' + esc(lgNazevPrace(x)) + '</span>' +
        '<span class="lg-vedle">' + esc(lgVlastnik(x.kdo) + (x.kdy ? ', ' + x.kdy : '')) + '</span></div>';
    }).join('') +
      (radky.length > ukaz.length
        ? '<span class="lg-sub">' + esc('Showing ' + ukaz.length + ' of ' + radky.length) + '</span>' : '') +
      '<div class="lg-akce"><button class="neu-btn" type="button" data-go="zakazky">Open Jobs</button></div></div>';
  }

  function lgTerminyHtml() {
    var ven = [];
    try {
      var dnes = D.den(D.dnes());
      ven = D.udalostiVse().filter(function (u) { return u && u.den >= dnes; }).slice(0, 5);
    } catch (e) { ven = []; }
    if (!ven.length) return '<div class="neu-card-well">No upcoming deadlines</div>';
    var radky = ven.map(function (u) {
      var kdo = '';
      try {
        if (u.kam === 'zakazka' && u.id) { var z = D.zakazka(u.id); kdo = z ? lgVlastnik(z.kdo) : ''; }
        else if (u.kam === 'sliby' && u.id) {
          var vse = (D.db && D.db.sliby) || [];
          for (var i = 0; i < vse.length; i++) {
            if (vse[i] && vse[i].id === u.id) { kdo = lgVlastnik(vse[i].kdo); break; }
          }
        }
      } catch (e) {}
      var cas = '';
      try { cas = u.den ? D.datumKratce(u.den) : ''; } catch (e) {}
      return '<div class="lg-radek"><span class="lg-jmeno">' + esc(String(u.nadpis || 'Untitled') + (kdo ? ', ' + kdo : '')) + '</span>' +
        (cas ? '<span class="lg-vedle">' + esc(cas) + '</span>' : '') + '</div>';
    }).join('');
    return '<div class="neu-card">' + radky +
      '<div class="lg-akce"><button class="neu-btn" type="button" data-go="kalendar">Open Calendar</button></div></div>';
  }

  function lgAktivitaHtml() {
    var polozky = [];
    try {
      var dnes = D.den(D.dnes());
      var od = D.den(new Date(D.zDne(dnes).getTime() - 29 * 86400000));
      var rep = D.report(od, dnes, '');
      (rep.faze || []).forEach(function (f) {
        var vlastnik = 'Unassigned';
        try { var z = D.zakazka(f.id); if (z) vlastnik = lgVlastnik(z.kdo); } catch (e) {}
        polozky.push({ kdy: f.kdy || '', herec: vlastnik,
          text: 'moved ' + ((f.cislo ? f.cislo + ' ' : '') + (f.nazev || 'Untitled')) + ' to ' + (f.faze || ''), odhad: false });
      });
      var vse = [];
      try { vse = (D.db && D.db.sliby) || []; } catch (e) {}
      (rep.sliby || []).forEach(function (s) {
        var vlastnik2 = 'Unassigned';
        for (var i = 0; i < vse.length; i++) {
          if (vse[i] && vse[i].id === s.id) { vlastnik2 = lgVlastnik(vse[i].kdo); break; }
        }
        polozky.push({ kdy: s.kdy || '', herec: vlastnik2,
          text: 'kept promise ' + (s.text || 'promise'), odhad: !!s.odhad });
      });
    } catch (e) {}
    var chip = lgSdilenyChip();
    try {
      var t = tym();
      (t.sloucene || []).forEach(function (x) {
        if (!x) return;
        var jm = '';
        try { var clo = D.clovekPodleGh(x.kdo); jm = clo ? clo.jm : (x.kdo || ''); } catch (e) { jm = x.kdo || ''; }
        polozky.push({ kdy: x.kdy || '', herec: jm || 'Unknown account',
          text: 'merged ' + (x.repo ? x.repo + ' ' : '') + (x.nadpis || 'pull request'), odhad: false });
      });
      (t.pr || []).forEach(function (x) {
        if (!x) return;
        var jm2 = '';
        try { var c2 = D.clovekPodleGh(x.kdo); jm2 = c2 ? c2.jm : (x.kdo || ''); } catch (e) { jm2 = x.kdo || ''; }
        polozky.push({ kdy: '', herec: jm2 || 'Unknown account',
          text: 'open ' + (x.repo ? x.repo + ' ' : '') + (x.nadpis || 'pull request') +
            (x.dnu ? ', open ' + D.dnu(x.dnu) : ''), odhad: false });
      });
      (t.issues || []).forEach(function (x) {
        if (!x) return;
        var jm3 = '';
        try { var c3 = D.clovekPodleGh(x.kdo); jm3 = c3 ? c3.jm : (x.kdo || ''); } catch (e) { jm3 = x.kdo || ''; }
        polozky.push({ kdy: '', herec: jm3 || 'Unknown account',
          text: 'issue ' + (x.repo ? x.repo + ' ' : '') + (x.nadpis || 'issue') +
            (x.dnu ? ', open ' + D.dnu(x.dnu) : ''), odhad: false });
      });
    } catch (e) {}
    polozky.sort(function (a, b) {
      if (!!a.kdy !== !!b.kdy) return a.kdy ? -1 : 1;
      if (a.kdy !== b.kdy) return a.kdy < b.kdy ? 1 : -1;
      return 0;
    });
    var vybrane = polozky.slice(0, 8);
    if (!vybrane.length) return chip + '<div class="neu-card-well">No activity yet</div>';
    var radky = vybrane.map(function (x) {
      var cas = '';
      try { cas = x.kdy ? D.datumKratce(x.kdy) : ''; } catch (e) {}
      if (x.odhad && cas) cas += ' estimated';
      return '<div class="lg-radek"><span class="lg-jmeno">' + esc(x.herec + ': ' + x.text) + '</span>' +
        (cas ? '<span class="lg-vedle">' + esc(cas) + '</span>' : '') + '</div>';
    }).join('');
    return '<div class="neu-card">' + chip + radky +
      '<div class="lg-akce"><button class="neu-btn" type="button" data-go="github">Open GitHub</button></div></div>';
  }

  // ============================================================
  // OBRAZOVKA
  // ============================================================

  O.ukony = {
    ctiModel: function () {
      var invoiceItems = [];
      var invoiceTotal = 0;
      D.db.zakazky.forEach(function (z) {
        if (!z) return;
        var amount = D.kFakturaci(z);
        if (amount <= 0) return;
        invoiceTotal += amount;
        invoiceItems.push({
          id: z.id,
          code: z.cislo || '',
          label: (z.cislo ? z.cislo + ' ' : '') +
            (D.jmenoKlienta(z.klient) || z.nazev || 'No name'),
          amount: amount
        });
      });
      var blockers = [];
      try {
        blockers = (D.rozdelovnik().radky || []).filter(function (row) {
          return row && row.stav === 'hori';
        });
      } catch (e) {}
      return {
        actions: Object.keys(UKONY).map(function (key) {
          var status = UKONY[key].stav();
          return {
            key: key,
            available: !!status.lze,
            reason: status.lze ? '' : status.pod || '',
            detail: status.pod || ''
          };
        }),
        tasks: modelUkolu(false),
        inbox: { count: cekaVInboxu().length },
        invoices: { total: invoiceTotal, items: invoiceItems },
        blockers: { count: blockers.length }
      };
    },
    spustUkon: spustUkon,
    prepnoutPrioritu: prepnoutPrioritu,
    vymazatPriority: vymazatPriority,

    sestav: function (el) {
      // Deska se drží kvůli oznámení: toast leží mimo řádek, na který
      // se ťuklo, takže se k němu musí dostat i úkon, který dostal jen
      // svůj řádek.
      deska = el;
      // Řádky jsou skutečná tlačítka, takže Enter i mezerník pouštějí
      // click samy a tabulátor na ně dojde; stačí jeden posluchač.
      el.addEventListener('click', function (e) {
        var radek = e.target.closest ? e.target.closest('[data-ukon]') : null;
        if (radek) { spust(radek); return; }
        var st = e.target.closest ? e.target.closest('[data-akce="prio"]') : null;
        if (st) {
          prepnoutPrioritu(st.dataset.prio);
          return;
        }
        if (e.target.closest && e.target.closest('[data-akce="prioVse"]')) {
          vymazatPriority();
        }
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

      // BOK. Tři fronty, ze kterých se skládají údaje pod názvy úkonů:
      // co leží v Inboxu, co se dá vystavit a co přinesl minulý týden,
      // který úkon Report slibuje.
      kresliUkoly(el);

      slozeni(q(el, 'ukonyInbox'), kodInboxu());
      slozeni(q(el, 'ukonyFaktury'), kodFaktur());
      slozeni(q(el, 'ukonyTyden'), kodTydne());

      slozeni(q(el, 'lgKdo'), lgKdoHtml());
      slozeni(q(el, 'lgBlokery'), lgBlokeryHtml());
      slozeni(q(el, 'lgTerminy'), lgTerminyHtml());
      slozeni(q(el, 'lgAktivita'), lgAktivitaHtml());

      // Úkony dosednou po jednom, ale jen při vstupu na obrazovku.
      // Do 20. srpna ležely řádky rovnou na ploše a pořadí jim rozdával
      // nájezd plochy sám; od chvíle, kdy stojí v jednom q-seznam, je
      // pro nájezd plochy jeden prvek a přijely by naráz. Lamely dělají
      // totéž o patro níž, tedy dětem seznamu.
      priPrichodu(el, function () {
        var seznam = el.querySelector('.q-seznam');
        P.lamely(seznam);
        // ROZLOŽENÍ easeOut, druhá vlna (motion.dev/docs/stagger,
        // Motion 12.23: stagger(krok, {ease})). Lamely rozdají pořadí
        // lineárně, tedy 0, 1, 2, 3, 4; s easeOut je to 0, 1,75, 3,
        // 3,75, 4, takže seznam začne dosedat hustě a doznívá řídce.
        // Celková doba se nemění: pět kroků krát 32 ms je 128 ms
        // a k tomu 280 ms lamely, dohromady 408 pod stropem 420.
        if (seznam && typeof P.stagger === 'function') {
          P.stagger(seznam.children, 0, 0, 'easeOut');
        }
      });
    }
  };
})();
