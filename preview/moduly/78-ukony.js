/* ============================================================
   Etalon, úkony. Obrazovka Actions, oddíl 4 v docs/15.

   Medailon má dvě tváře: ťuknutí otevře nabídku MÍST, tažení nahoru
   tuhle desku, tedy to, co se dá UDĚLAT. Šest úkonů, ne šestnáct.
   Seznam, který se musí louskat, není zkratka.

   ŠESTICE A PROČ PRÁVĚ TAHLE. Návrh v docs/15 jmenuje zapsat hodiny,
   nový zápis, novou zakázku, podklad k faktuře, report za týden a
   přiřadit práci. Prvních pět zůstalo, šesté je místo přiřazení
   zařazení Inboxu, a to ze tří důvodů:

     1. Přiřazení potřebuje dvě rozhodnutí, co a komu. Z toho jedno
        ťuknutí neudělá nikdo, byl by to výběr a po něm druhý výběr.
     2. Data jsou podle docs/14-tym.md u každého svoje, takže přiřazením
        se u druhého člověka nepohne nic. Rozdělovník to říká na sobě
        a má na to celou obrazovku, do zkratky se to nevejde.
     3. Inbox se vysypává každý den, je to jeden ťuk bez jediné otázky
        a hromádka je podle 01-konceptu nejpoužívanější věc v appce.

   JEDNO ŤUKNUTÍ SE MYSLÍ VÁŽNĚ. Úkon nesmí být cesta na obrazovku, kde
   se teprve něco vyplňuje. Tři úkony se udělají celé (Inbox se zařadí
   na místě, podklad i report se otevřou hotové) a tři se bez psaní
   neobejdou, takže otevřou rovnou pole s kurzorem v něm: hodiny a zápis
   na vysouvací desce, nová zakázka v prvním poli svého formuláře.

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

   PRÁZDNÝ PŘÍSTROJ. Tři úkony ze šesti jdou udělat i v appce, ve které
   ještě nic není: hodiny spadnou na režii, zápis nepotřebuje nic a
   zakázka se právě zakládá. Nic tady nesmí předpokládat, že v přístroji
   jsou zakázky, lidé nebo záznamy.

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

  /** Zápis textu jen tehdy, když se opravdu liší. Kresli() běží při každé
      změně dat a zbytečný zápis by shodil výběr textu pod prstem. */
  function pis(el, klic, text) {
    var x = q(el, klic);
    if (x && x.textContent !== text) x.textContent = text;
    return x;
  }

  /** Do značek nesmí nic syrového. Jméno klienta se píše rukou a může se
      jmenovat po značce, kterou by prohlížeč vzal vážně. */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function kusy(n, jeden, dva, pet) {
    if (n === 1) return n + ' ' + jeden;
    if (n >= 2 && n <= 4) return n + ' ' + dva;
    return n + ' ' + pet;
  }

  /** Zamítnutí. Prvek zavrtí hlavou, ozve se chyba a řekne se proč.
      Stejné gesto jako v Timesheetu: tiché nic by znamenalo, že appka
      neví, co se stalo. */
  function odmitni(x, veta) {
    P.zamitni(x);
    Z.cvak('chyba');
    rekni(veta);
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

  /** Zapisovat se dá na cokoli, co ještě není doplacené. Stejné pravidlo
      jako v Timesheetu: péče je odvedená práce, i když se na ní nestaví. */
  function lzeZapsat(z) { return !!z && z.faze !== 6; }

  /** Kam hodiny spadnou. Poslední zakázka, na kterou něco přibylo, jinak
      první rozdělaná, a v prázdném přístroji režie. Rozhoduje den, ne
      pořadí v poli, protože záznamy se dopisují i zpětně.

      Ruční cíl, který se dá přehodit na Panelu a v Timesheetu, sem
      nevidí: drží si ho ten modul u sebe. Proto řádek nese jméno cíle
      napsané, ať je vidět, kam to půjde, ještě než se ťukne.

      Jméno se vrací i s předložkou, tedy na číslo zakázky a klienta,
      nebo na režii. Vsadí se do řádku, do popisku desky i do hlášky,
      a ve všech třech to musí být čeština, ne slepenec z prvního pádu. */
  function kamHodiny() {
    var nej = null;
    var nejDen = '';
    D.db.zaznamy.forEach(function (c) {
      if (!c || !c.zakazka || c.den < nejDen) return;
      var z = D.zakazka(c.zakazka);
      if (!lzeZapsat(z)) return;
      nej = z;
      nejDen = c.den;
    });
    if (!nej) nej = D.zive()[0] || D.vPeci()[0] || null;
    if (nej) {
      return {
        zakazka: nej.id,
        kategorie: 'zakázka',
        kam: 'na ' + (nej.cislo ? nej.cislo + ' ' : '') + (D.jmenoKlienta(nej.klient) || nej.nazev)
      };
    }
    // Prázdný přístroj. Hodiny se zapsat dají pořád, jen nemají na co,
    // takže jdou do režie a nefakturují se. Je to tentýž ústup, jaký
    // dělá rychlý zápis na Panelu.
    return { zakazka: null, kategorie: 'režie', kam: 'na režii' };
  }

  function stavHodin() {
    return { lze: true, pod: 'Dnes ' + kamHodiny().kam };
  }

  /** Co je v Inboxu vidět. Bere se to přes filtr Inboxu, ne přes celou
      hromádku: zařadit jedním ťuknutím i cizí zápisy, které nejsou na
      obrazovce, by znamenalo rozhodnout za někoho jiného o něčem, co
      nevidím. Je to stejné pravidlo jako u Potvrdit vše. */
  function cekaVInboxu() {
    return D.podleFiltru('hromadka', D.nezarazene());
  }

  function stavInboxu() {
    var ceka = cekaVInboxu();
    if (!ceka.length) return { lze: false, pod: 'Inbox je prázdný' };
    return { lze: true, pod: kusy(ceka.length, 'zápis', 'zápisy', 'zápisů') + ' podle návrhu' };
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
    // Rozpracovaná práce podklad neudělá. Fakturuje se hotová práce
    // u hodinovky a předaná u pevné ceny, takže tady nesmí stát nabídka,
    // ze které by vypadla nula.
    if (!k) return { lze: false, pod: 'Není hotová práce k vystavení' };
    var jmeno = D.jmenoKlienta(k.z.klient) || k.z.nazev || 'Bez názvu';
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
      a měsíc jen jednou, když je stejný: "3. až 9. srpna" se čte líp než
      dvakrát celé datum. */
  function rozsah(ob) {
    if (!ob.od || !ob.do) return '';
    var a = D.zDne(ob.od);
    var b = D.zDne(ob.do);
    if (a.getMonth() === b.getMonth()) return a.getDate() + '. až ' + D.datum(ob.do);
    return D.datum(ob.od) + ' až ' + D.datum(ob.do);
  }

  function stavReportu() {
    var ob = tydenReportu();
    var r = D.report(ob.od, ob.do, kdoDoReportu());
    // Commity ruší prázdno stejně jako na obrazovce Report: když
    // v přístroji není ani hodina a na GitHubu přitom něco je, tak se
    // něco stalo a report to má co říct. Bez souboru zvenku je to
    // prázdno prostě prázdno.
    var venku = tym().lide.some(function (x) { return x && x.commitu; });
    if (r.prazdny && !venku) {
      return { lze: false, pod: 'Minulý týden se nic nestalo' };
    }
    return { lze: true, pod: rozsah(ob) };
  }

  // ============================================================
  // SAMOTNÉ ÚKONY
  // ============================================================

  var MAX_HODIN = 24;

  /** Hodiny z pole na minuty. Píšou se desetinnou čárkou, protože tak je
      má člověk v hlavě, tečka projde taky. Nula znamená prázdno, záporná
      hodnota překlep: přes čtyřiadvacet není dlouhý den. Stejné meze
      jako v Timesheetu, ať se stejné pole nechová dvakrát jinak. */
  function minutyZPole(pole) {
    var h = parseFloat(String(pole.value).replace(',', '.'));
    if (!(h > 0)) return 0;
    if (h > MAX_HODIN) return -1;
    return Math.round(h * 60);
  }

  /** Jedno pole a jedno tlačítko. Den se nenabízí schválně: zkratka
      zapisuje dnešek, protože přesně kvůli tomu se dělá denně. Zpětný
      zápis a jiná zakázka patří do Timesheetu, kde je na ně místo.

      Kurzor do pole sázet nemusím, vysouvací deska ho posadí do prvního
      místa, na které se dá stoupnout, a to je tohle pole. */
  function formularHodin() {
    var a = A();
    if (!a) return;
    var cil = kamHodiny();
    var telo = a.plachta('Zapsat hodiny',
      '<div class="pair"><span class="lbl">Kolik hodin ' + esc(cil.kam) + '</span>' +
      '<input class="psaci tab" data-h inputmode="decimal" placeholder="1,5"' +
      ' aria-label="Kolik hodin"></div>' +
      '<div class="center mt4"><button class="pill solid" data-ok>Zapsat</button></div>');
    if (!telo) return;

    var pole = telo.querySelector('[data-h]');

    function uloz() {
      var minut = minutyZPole(pole);
      if (minut === 0) { odmitni(pole, 'Napiš, kolik hodin'); pole.focus(); return; }
      if (minut < 0) { odmitni(pole, 'Den má jen 24 hodin'); pole.focus(); return; }
      D.pridejZaznam(cil.zakazka, minut, cil.kategorie, '', D.den(D.dnes()));
      a.zavriPlochu();
      Z.cvak('cedule');
      rekni('Zapsáno ' + D.hodiny(minut) + ' h ' + cil.kam);
    }

    telo.querySelector('[data-ok]').addEventListener('click', uloz);
    // Enter v poli. Rám ho na desce neobsluhuje, protože v psacím poli
    // patří klávesy poli, a bez tohohle by se od klávesnice muselo na
    // tlačítko tabulátorem. Na telefonu je to klávesa hotovo.
    pole.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      uloz();
    });
  }

  /** Zápis rukou. Tatáž deska a tatáž věta jako v Inboxu a jako po
      puštění medailonu bez nahrávky: je to jeden úkon appky, ne tři. */
  function novyZapis() {
    var a = A();
    if (!a) return;
    a.dialog('Capture', 'Co si mám zapamatovat', function (text) {
      if (!text) return;
      D.novyZapis(text, 'psaní');
      Z.cvak('cedule');
      rekni('V Inboxu');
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
    rekni(slepych
      ? 'Zařazeno ' + n + ', z toho ' + slepych + ' bez zakázky'
      : 'Zařazeno ' + kusy(n, 'zápis', 'zápisy', 'zápisů'));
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
    hodiny: { stav: stavHodin, udelej: formularHodin },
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
      // Enter a mezerník dělá z rytého řádku ťuknutí rám, viz dosah()
      // v app.js, takže tady stačí jeden posluchač na ťuknutí.
      el.addEventListener('click', function (e) {
        var radek = e.target.closest ? e.target.closest('[data-ukon]') : null;
        if (radek) spust(radek);
      });
    },

    kresli: function (el) {
      // Klíče slotů stojí napsané celé schválně. build.py z nich pozná,
      // do kterých míst modul píše, a v ostré appce je vyprázdní, aby
      // ukázkový obsah z fragmentu ani neproblikl.
      var s;

      s = stavHodin();
      pis(el, 'kam', s.pod);
      oznac(el, 'hodiny', s);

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
    }
  };
})();
