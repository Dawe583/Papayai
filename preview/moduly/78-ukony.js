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
  // CO S TÍM DĚLÁ TENHLE SOUBOR. Vazbu čte, nezakládá:
  //   1. Když úkol pole zakazka (nebo klient) MÁ, bere se doslova.
  //      Pole dnes v datové vrstvě není a patří jejímu vlastníkovi;
  //      až přibude, tenhle kód ho začne číst bez jediné změny.
  //   2. Když ho nemá, hádá se z textu podle jména klienta nebo názvu
  //      zakázky. Je to TÁŽ ÚVAHA, jakou dělá návrh zařazení v Inboxu
  //      (data.js, novyZapis), takže se appka nehádá dvěma způsoby.
  //   3. Uhodnutá vazba se přizná slovem "guess" v podřádku. Odhad
  //      vydávaný za údaj je lež, a řádek, který vede na cizí zakázku
  //      bez varování, je horší než řádek bez vazby.
  //
  // Nic se tu neukládá. Hádání běží nad živými daty při každém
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

  /** Zakázka úkolu. Vrací zakázku a příznak, jestli je to údaj, nebo
      odhad. Zakázka smazaná mezitím z databáze se chová jako žádná. */
  function zakazkaUkolu(uk) {
    if (!uk) return null;
    if (uk.zakazka) {
      var z = D.zakazka(uk.zakazka);
      if (z) return { z: z, hadano: false };
    }
    if (uk.klient) {
      var jeho = D.db.zakazky.filter(function (x) { return x && x.klient === uk.klient; });
      if (jeho.length === 1) return { z: jeho[0], hadano: false };
    }
    var t = String(uk.text || '').toLowerCase();
    if (!t) return null;
    var nalez = null;
    D.db.zakazky.forEach(function (x) {
      if (!x) return;
      var k = x.klient ? D.klient(x.klient) : null;
      if (k && k.jmeno && t.indexOf(String(k.jmeno).toLowerCase()) >= 0) nalez = x;
      if (x.nazev && t.indexOf(String(x.nazev).toLowerCase()) >= 0) nalez = x;
    });
    return nalez ? { z: nalez, hadano: true } : null;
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

  function podlePriority(ukoly) {
    var on = prioZapnute();
    if (!on.length) return ukoly;
    return ukoly.filter(function (u) { return !!prioFiltr[String(u.priorita)]; });
  }

  /** Řádek úkolu. Dvouúrovňový .item z etalonu, tedy týž tvar jako řádek
      zakázky na ponku: nahoře co se má udělat, dole čeho se to týká.
      Úkol se zakázkou vede na tu zakázku přes data-go, tedy obsluhou
      rámu; úkol bez ní nikam nevede a neslibuje to ani kurzorem. */
  function radekUkolu(uk) {
    var v = zakazkaUkolu(uk);
    var kdy = uk.deadline ? D.zbyva(uk.deadline) : slovemPriorita(uk.priorita);
    var pod = v && v.hadano ? 'guess, ' + kdy : (v ? kdy : 'no job, ' + kdy);
    var atr = v ? ' data-go="zakazka" data-id="' + esc(v.z.id) + '"' : '';
    return '<div class="item"' + atr + '>' +
      '<div><div class="txt">' + esc(uk.text || 'Task') + '</div>' +
      '<div class="stav">' +
      (v ? '<span class="q-chip mala">' + esc(stitekZakazky(v.z)) + '</span>' : '') +
      '<span class="sub">' + esc(pod) + '</span>' +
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
    var vsechny = ziveUkoly();
    pis(el, 'ukolyPocet', String(vsechny.length));

    // Štítek priority, za kterou nestojí ani jeden úkol, se nesází,
    // a zapnutí, které přišlo o štítek, se zahazuje: mlčky zapnutý
    // filtr bez viditelného štítku je past.
    var pocty = {};
    vsechny.forEach(function (u) {
      var p = String(u.priorita || 2);
      pocty[p] = (pocty[p] || 0) + 1;
    });
    Object.keys(prioFiltr).forEach(function (k) {
      if (!pocty[k]) delete prioFiltr[k];
    });
    var zive = PRIORITY.filter(function (v) { return pocty[String(v.p)] > 0; });
    var filtry = q(el, 'ukolyFiltry');
    if (filtry) filtry.hidden = zive.length < 2;
    if (zive.length < 2) prioFiltr = {};
    slozeni(q(el, 'ukolyRada'), zive.length < 2 ? '' : zive.map(function (v) {
      var on = !!prioFiltr[String(v.p)];
      return '<button class="q-chip klik' + (on ? ' akcent' : '') + '" type="button"' +
        ' data-akce="prio" data-prio="' + v.p + '" aria-pressed="' +
        (on ? 'true' : 'false') + '">' + (on ? '<i class="tecka"></i>' : '') +
        esc(v.jmeno + ' ' + pocty[String(v.p)]) + '</button>';
    }).join(''));
    var kolik = prioZapnute().length;
    var pata = q(el, 'ukolyPata');
    if (pata) pata.hidden = kolik === 0;
    pis(el, 'ukolyStav', kolik ? D.kusy(kolik, 'filter') + ' on.' : '');

    var vybrane = podlePriority(vsechny);
    slozeni(q(el, 'ukoly'), vybrane.length
      ? vybrane.map(radekUkolu).join('')
      : prazdnoUkolu(vsechny.length > 0));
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
        if (radek) { spust(radek); return; }
        var st = e.target.closest ? e.target.closest('[data-akce="prio"]') : null;
        if (st) {
          // Přepíná se v modulu, ne značkou data-prepinac: aria-pressed
          // sází kresliUkoly podle stavu a dvojí přepínání téhož
          // atributu by se rozešlo při prvním překreslení.
          var k = st.dataset.prio;
          if (prioFiltr[k]) delete prioFiltr[k]; else prioFiltr[k] = true;
          Z.cvak('kov');
          kresliUkoly(el);
          return;
        }
        if (e.target.closest && e.target.closest('[data-akce="prioVse"]')) {
          prioFiltr = {};
          Z.cvak('guma');
          kresliUkoly(el);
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
