/* ============================================================
   Etalon, revize, v nabídce Audit.

   Agent B z docs/09-agent.md, rozhraní v docs/10-smlouva-revize.md.
   Není to agent. Otázka "kde mi utíkají peníze" je aritmetika, ne jazyk,
   takže tady není model ani síť. Běží to offline v telefonu.

   Nic se v tomhle souboru nepočítá. nalezy(), nalez(), souhrnNalezu()
   a odlozNalez() jsou v data.js, tohle je jen kreslí. Stejný vzor jako
   60-vyhled.js: když se změní pravidlo, mění se v datech, ne tady.

   Tři věci, na kterých obrazovka stojí:

   1. Hlavní číslo sčítá jenom ztrátu. Posun, riziko a příležitost jsou
      pod čarou. Kdyby se sečetly, lže si člověk sám směrem nahoru,
      a přesně tuhle chybu má modul odhalovat.
   2. Prázdno je stav. Bez nálezů zmizí i hlavní číslo, protože nula by
      tvrdila, že se nic neztrácí, a to appka neví.
   3. Nález nikdy nezvoní. Appka hlídá tři věci, viz hori() v data.js,
      a nález mezi ně nepatří. Dozvím se ho tím, že obrazovku otevřu.

   Datová vrstva vzniká souběžně, takže se na každou funkci sahá jen
   přes zámek. Když ještě není, obrazovka se chová, jako by nálezy
   nebyly. Ten stav stejně musí umět a je to poctivější než chyba.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;

  // Pohyb a zvuk jsou volitelné vrstvy. Bez nich má obrazovka fungovat
  // celá, jen tiše a bez dojezdu. Náhrady proto končí ve stejném stavu
  // jako pohyb, jen okamžitě: odložený nález zmizí, číslo se přepíše.
  var P = window.Etalon.pohyb || {
    odometr: function (el, text) { if (el) el.textContent = text; },
    zmena: function (el, text) { if (el) el.textContent = text; },
    lamely: function () {},
    odeber: function (prvek, hotovo) {
      if (prvek && prvek.parentNode) prvek.parentNode.removeChild(prvek);
      if (hotovo) hotovo();
    },
    bezPohybu: function () { return true; }
  };
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // Rám se skládá až za moduly, takže se hledá při každém použití.
  function A() { return window.Etalon.app || null; }
  function rekni(text) { var a = A(); if (a) a.rekni(text); }

  // Nejvýš tři nálezy. Čtvrtý neznamená, že je potřeba delší seznam,
  // ale že jsou špatně prahy. Data drží stejný strop, tady je proto,
  // že je to pravidlo obrazovky, ne výpočtu.
  //
  // Bývalo jich pět. Pět bylo počítáno na čtrnáct pravidel, tedy zhruba
  // třetinu z nich; po škrtu hodin jich zbylo osm a stejná třetina
  // vychází na tři.
  var STROP = 3;

  // ============================================================
  // NÁŘADÍ
  // ============================================================

  function q(el, klic) { return el ? el.querySelector('[data-p="' + klic + '"]') : null; }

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

  /** Číslo pod čarou. Nepřepisuje se celé, přestaví se jen ta část
      zápisu, která se opravdu změnila, a dosedne podle toho, jestli
      hodnota roste nebo klesá. Číslo, které zůstalo, se nehne, a to je
      tady důležitější než pohyb sám: kresli běží při každé změně dat. */
  function pisCislo(el, klic, text) {
    var x = q(el, klic);
    if (x) P.zmena(x, text);
    return x;
  }

  // ============================================================
  // POHYB SEZNAMU
  //
  // Tři věci, které si CSS samo nespustí: příchod nálezů po řádcích,
  // nález, který v seznamu opravdu přibyl, a odložený nález, který
  // ze seznamu odjíždí.
  //
  // Odložení je proti překreslení: zápis do dat se vrátí zpátky jako
  // kresli() dřív, než řádek stihne odjet. Seznam se proto na dobu
  // odchodu zamkne, viz odsun().
  // ============================================================

  /** Co se má rozjet, až obrazovka dosedne, ne při každém překreslení.
      Rám kreslí a příchod obrazovky pouští hned za kreslením, takže se
      v kresli() o něm ještě neví. Fronta mikroúloh doběhne na konci
      téhož kroku, tedy už po příchodu a ještě před vykreslením snímku:
      třída příchodu v tu chvíli na ploše leží a nic mezitím neproblikne. */
  function priPrichodu(el, co) {
    if (!window.Promise) return;
    Promise.resolve().then(function () {
      var plocha = el.querySelector('.stage') || el;
      if (plocha.classList.contains('najezd')) co();
    });
  }

  /** Nový nález se do seznamu zasune shora. Třídu si nasazuje modul,
      takže si ji musí i sundat: výplň animace by na řádku zůstala ležet
      a příští přírůstek by se nespustil. */
  function zasun(radek) {
    if (!radek || P.bezPohybu()) return;
    radek.classList.add('prirustek');
    setTimeout(function () { radek.classList.remove('prirustek'); }, 380);
  }

  // Kolik řádků smí přibýt po jednom. Když se vymění celý seznam, není
  // to přírůstek, ale jiný obsah, a ten přijede jako deska, viz najezd().
  var PRIRUSTKU = 3;

  /** Seznam, který ví, co v něm přibylo. Skládá se pořád jedním zápisem,
      protože přepis naslepo by shodil stisk pod prstem, ale k zápisu si
      drží klíče řádků. Co v seznamu od minule není, se do něj zasune,
      co v něm bylo, stojí. Bez klíčů je přepsaný seznam jen jiný obrázek
      a nedá se poznat, jestli nález přibyl, nebo se jen posunul. */
  function seznam(host, radky) {
    if (!host) return;
    var kod = radky.map(function (r) { return r.kod; }).join('');
    if (host.dataset.slozeno === kod) return;

    // Poprvé se nic nezasouvá. V ploše do té chvíle leží obsah
    // z fragmentu, tedy návrhová pravda, a ta se vyměňuje celá.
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

  // Jak dlouho řádek odjíždí. Musí sedět na úbytku v pohyb.css, protože
  // se s tím časem čeká na přepis seznamu.
  var ODCHOD = 320;

  /** Odjíždí zrovna odložený nález? */
  function odchod(el) { return el.__odchod > Date.now(); }

  /** Odložený nález ze seznamu vyjede stranou. Rozhodnutí se zapisuje
      hned, protože odložení je věc dat a ne pohybu, ale seznam se na
      dobu odchodu zamkne: kdyby se přepsal, řádek by z obrazovky skokem
      zmizel a ruka by nevěděla, kterého nálezu se úkon týkal.

      Odjíždějící řádek přestává být nálezem v okamžiku ťuknutí, ne až
      když zmizí z dokumentu. Značka úkonu se proto přepíše na odchod:
      nedá se do něj ťuknout, klávesnice a odečítač ho přeskočí a kdo
      počítá nálezy na obrazovce, napočítá je správně, i když se jeden
      ještě hýbe. Značka zůstává, jen s jiným jménem, protože na ní
      visí vodorovné odsazení řádku z app.css: bez ní by text v půlce
      odchodu uskočil o deset bodů doleva.

      Když se řádek nenajde nebo je pohyb vypnutý, nezamyká se nic.
      Konec je stejný, jen okamžitý. */
  function odsun(el, id) {
    var radek = el
      ? el.querySelector('[data-akce="nalez"][data-id="' + id + '"]')
      : null;
    if (!radek || P.bezPohybu()) return;

    radek.setAttribute('data-akce', 'odchod');
    radek.removeAttribute('data-id');
    radek.setAttribute('tabindex', '-1');
    radek.setAttribute('aria-hidden', 'true');

    el.__odchod = Date.now() + ODCHOD;
    P.odeber(radek, function () {
      el.__odchod = 0;
      // Seznam se dokreslí, až když je po řádku uklizeno. Do té chvíle
      // v něm stojí o jeden nález víc, než kolik jich je v datech.
      var a = A();
      if (a) a.prekresli();
    });
  }

  /** Jména zakázek a klientů píše uživatel a nález je nese ve větě,
      do značek se nesmí dostat syrová. */
  var esc = window.Etalon.esc;

  function cislo(n) { return D.cislo(n || 0); }
  function kc(n) { return cislo(n) + ' Kč'; }

  // Množné číslo neumíme sami, voláme sdílený D.kusy() z data.js. Vlastní
  // český kusy(n, jedna, dve, pet) odešel s překladem: angličtina má dva
  // tvary a dvacet první pravidlo pro jednu věc tu nemá co dělat.

  // ============================================================
  // DATA POD ZÁMKEM
  //
  // Smlouva je docs/10-smlouva-revize.md. Dokud výpočty nedojdou, vrací
  // se prázdno, ne výjimka: rozbitá Revize by přes rytý řádek položila
  // i Výhled, a ten je v liště.
  // ============================================================

  var PRAZDNY = { ztrata: 0, posun: 0, riziko: 0, prilezitost: 0, pocet: 0 };

  function nalezy() {
    var v = D.nalezy ? D.nalezy() : [];
    return (v || []).slice(0, STROP);
  }

  function souhrn() {
    var s = (D.souhrnNalezu ? D.souhrnNalezu() : null) || PRAZDNY;
    return {
      ztrata: s.ztrata || 0,
      posun: s.posun || 0,
      riziko: s.riziko || 0,
      prilezitost: s.prilezitost || 0
    };
  }

  function nalez(id) {
    return (D.nalez ? D.nalez(id) : null) || null;
  }

  // ============================================================
  // ČTYŘI DRUHY PENĚZ
  //
  // Nejdůležitější věc celého modulu. Věta u každého druhu říká rovnou,
  // jestli je ta částka v hlavním čísle, nebo pod čarou. Bez toho je
  // detail jen další číslo, kterému se nedá věřit.
  // ============================================================

  var DRUHY = {
    'ztráta': 'Money that never arrives. Added into the main number.',
    'posun': 'Money that arrives later. Does not go into the main number.',
    'riziko': 'Exposure, may or may not happen. Does not go into the main number.',
    'příležitost': 'Not agreed yet. Does not go into the main number.'
  };

  // Slovo druhu do podřádku řádku. Klíč (ztráta, posun, ...) zůstává
  // v datech český, na displej jde přes tenhle překlad.
  var DRUH_SLOVO = {
    'ztráta': 'loss', 'posun': 'delay',
    'riziko': 'risk', 'příležitost': 'opportunity'
  };

  // ============================================================
  // PRAVIDLA SLOVY
  //
  // Podmínky a prahy jsou v datech, tohle je věta k nim. Detail musí
  // říct, proč se nález rozsvítil, jinak se s ním nedá nesouhlasit
  // a člověk mu buď věří naslepo, nebo ho ignoruje. Obojí je špatně.
  //
  // Prahy se píšou v korunách, tak jak leží v PRAH v data.js. Dokud
  // appka znala hodinovku, byly psané poměrem k ní, aby se hranice
  // posunula každému, kdo si zdraží. Hodinovka odešla 20. srpna a poměr
  // s ní: appka nemá k čemu poměřovat, a hranice ze zákona (limit DPH)
  // ani sjednaná cena zakázky se po hodinách nikdy nepočítaly.
  //
  // Vět je osm, stejně jako pravidel. R1, R2, R3, R8, R9 a R10 odešly
  // se škrtem hodin celé a jejich věty s nimi, ve stejném kroku jako
  // pravidlo, ne dřív: věta, ke které není pravidlo, je mrtvý text,
  // ale pravidlo bez věty je nález, u kterého se nedá zjistit, proč
  // se rozsvítil. R5 má nově práh od předání, ne od nejstarší hodiny,
  // a R11 tvrdí, že je v sázce celá cena, což teď doopravdy platí.
  // ============================================================

  var PRAVIDLA = {
    R4: { co: 'A client who pays late every time, not once by accident.',
          prah: 'At least three paid invoices and a median delay of seven days or more.' },
    R5: { co: 'Finished work that no invoice draft has covered yet. ' +
              'The money waits for one action.',
          prah: 'Fixed price from 5,000 Kč, handed over at least 14 days ago.' },
    R6: { co: 'A sent proposal nobody answered. It still counts in the ' +
              'forecast.',
          prah: 'No answer for at least 21 days.' },
    R7: { co: 'The phase where jobs sit longest before they move on.',
          prah: 'At least five completed stays in that phase.' },
    R11: { co: 'A job running without a paid deposit. ' +
                'The whole agreed price is at risk.',
           prah: 'Price from 30,000 Kč, build or handover phase, zero deposit ' +
                 'and at least 14 days running.' },
    R12: { co: 'A client whose last job is fully paid and who has been silent ever since.',
           prah: 'Last trace older than 120 days.' },
    R13: { co: 'A job sold below your own starting price, that is below the price list from Settings.',
           prah: 'Difference against the price list over the last twelve months.' },
    R14: { co: 'Turnover on pace to reach the threshold for VAT registration.',
           prah: 'From 80 percent of the threshold, and not earlier than March.' }
  };

  // ============================================================
  // SEZNAM
  //
  // Bez jediného vystouplého předmětu, řádky dělí vlasové linky.
  // Druh peněz nese každý řádek, protože jinak se nedá poznat, co je
  // v hlavním čísle započítané a co ne.
  // ============================================================

  /* Závažnost podle druhu peněz. Není to volba tónu, je to totéž rozdělení,
     jaké nese hlavní číslo: ztráta se do něj sčítá a ty peníze nedorazí
     vůbec, tedy pozor; posun a riziko do něj nejdou a jsou to peníze, se
     kterými se dá ještě něco udělat, tedy varování; příležitost je
     sdělení, protože není co zachraňovat, jen co nabídnout.

     Znak je druhý kanál vedle barvy. Kdo barvy nerozlišuje, čte znak
     a slovo druhu v podřádku; barva sama by pro něj neřekla nic. */
  var ZAVAZNOST = {
    'ztráta': { trida: 'pozor', znak: '&times;' },
    'posun': { trida: 'varovani', znak: '!' },
    'riziko': { trida: 'varovani', znak: '!' },
    'příležitost': { trida: '', znak: 'i' }
  };

  function radekNalezu(x) {
    // Hláška se závažností, ne řádek seznamu. Do 20. srpna byl druh peněz
    // potlačený podřádek pod částkou, takže ztráta a příležitost vypadaly
    // na desce stejně, ačkoliv jedna do hlavního čísla jde a druhá ne.
    var z = ZAVAZNOST[x.druh] || { trida: '', znak: 'i' };
    return '<button class="q-alert prijel' + (z.trida ? ' ' + z.trida : '') +
      '" data-akce="nalez" data-id="' + esc(x.id) + '">' +
      '<span class="znak">' + z.znak + '</span>' +
      '<span class="telo"><span class="nazev">' + esc(x.nadpis) + '</span>' +
      '<span class="druhy">' + esc(x.veta) + ', ' +
      esc(DRUH_SLOVO[x.druh] || x.druh) + '</span></span>' +
      '<span class="castka">' + cislo(x.castka) + '</span></button>';
  }

  // ============================================================
  // DETAIL NÁLEZU
  //
  // Tři otázky v pořadí, ve kterém je člověk má: co to je, jak se to
  // spočítalo, a co s tím. Tlačítko akce je jediný vystouplý předmět
  // v celém Auditu a je až tady, o vrstvu výš než seznam.
  // ============================================================

  /** Kam nález vede. Modul si jméno nese sám a anglické jméno se neskloňuje,
      takže se dá vsadit rovnou za "Open". České cíle jsou detailní
      obrazovky, ty jméno modulu nemají, a stojí tu ve čtvrtém pádě. */
  var KAM = {
    zakazka: 'job', klient: 'client',
    faktura: 'invoice draft', 'kasa-rok': 'Cash for the year'
  };

  function jmenoCile(kam) {
    if (KAM[kam]) return KAM[kam];
    var m = D.MODULY.filter(function (x) { return x.kam === kam; })[0];
    return m ? m.jm : '';
  }

  function radek(popisek, hodnota) {
    return '<div class="row"><span class="k">' + esc(popisek) + '</span>' +
      '<span class="v tab">' + esc(hodnota) + '</span></div>';
  }

  /** Rozpad se nekrátí. Je to celý důkaz, kvůli kterému se detail otevírá,
      a useknout důkaz u osmého řádku znamená vrátit se k číslu, kterému
      se má věřit. Plachta se roluje, tak je kde. */
  function rozpad(x) {
    var v = (x && x.rozpad) || [];
    if (!v.length) return '';
    return '<div class="list tight mt2">' + v.map(function (r) {
      return radek(r.text, r.hodnota);
    }).join('') + '</div>';
  }

  function cislaNalezu(x) {
    var radky = radek('Amount', kc(x.castka));
    // Roční číslo jen tehdy, když říká něco jiného než částka. Dvakrát
    // stejné číslo pod sebou vypadá jako dva údaje a je to jeden.
    if (x.zaRok && x.zaRok !== x.castka) radky += radek('Per year', kc(x.zaRok));
    if (x.vzorek) {
      radky += radek('Sample', D.kusy(x.vzorek, 'case'));
    }
    return '<div class="list tight mt3">' + radky + '</div>';
  }

  function tlacitko(x) {
    if (x.akce && x.akce.kam) {
      return '<div class="center mt4"><button class="pill solid" data-jdi>' +
        esc(x.akce.text) + '</button></div>';
    }
    if (!x.kam) return '';
    var jm = jmenoCile(x.kam);
    return '<div class="center mt4"><button class="pill ghost" data-jdi>' +
      esc(jm ? 'Open ' + jm : 'Open') + '</button></div>';
  }

  /** Odložení. Není to vystouplý předmět, je to rytý řádek: na obrazovce
      smí vystupovat jedna věc a tou je tlačítko akce. Když datová vrstva
      odkládat ještě neumí, řádek tu není vůbec, protože nabídnout úkon,
      který se nestane, je horší než ho nenabídnout. */
  function odlozeni(x) {
    if (!D.odlozNalez) return '';
    // U vráceného nálezu se píše jen datum odložení, ne důvod návratu.
    // Vrátit ho umí obojí, uplynulých devadesát dní i růst částky,
    // a nález sám v sobě nenese, které z toho to bylo. Tvrdit jedno
    // z toho by byl dohad vydávaný za údaj.
    var byl = x.odlozeno
      ? '<div class="txt muted mt4">Snoozed ' + esc(D.datum(x.odlozeno)) +
        ', now back.</div>'
      : '';
    // Řádek s odložením zůstává i u vráceného nálezu. Kdyby zmizel,
    // šlo by nález umlčet jen jednou za život a po devadesáti dnech
    // by se vrátil natrvalo.
    return byl + '<div class="rule bleed mt4"></div>' +
      '<div class="item" data-akce="odloz">' +
      '<div><div class="txt">Snooze for 90 days</div>' +
      '<div class="sub">It comes back early only if the amount grows ' +
      'by 30 percent. That is not this finding anymore, that is a new one.</div></div></div>';
  }

  function detail(el, id) {
    var a = A();
    if (!a) return;
    var x = nalez(id);
    if (!x) return;
    var pr = PRAVIDLA[x.pravidlo];

    // Nadpis plachty je štítek verzálkami a název nálezu se do něj
    // nevejde. Nese ho proto rytý titulek uvnitř, kde má šířku.
    var telo = a.plachta('Finding',
      '<div class="title sm">' + esc(x.nadpis) + '</div>' +
      '<div class="txt dim mt2">' + esc(x.veta) + '</div>' +
      cislaNalezu(x) +
      '<div class="txt mt2">' + esc(DRUHY[x.druh] || '') + '</div>' +
      '<div class="rule bleed mt4"></div>' +
      '<div class="pair mt3"><span class="lbl">How it was calculated</span>' +
      '<div class="txt">' + esc(pr ? pr.co : 'Rule ' + x.pravidlo) + '</div></div>' +
      rozpad(x) +
      (pr ? '<div class="txt dim mt2">' + esc(pr.prah) + '</div>' : '') +
      tlacitko(x) +
      odlozeni(x));
    if (!telo) return;

    var cil = (x.akce && x.akce.kam) ? x.akce : { kam: x.kam, co: x.co };
    var jdi = telo.querySelector('[data-jdi]');
    if (jdi) jdi.addEventListener('click', function () {
      Z.cvak('guma');
      a.zavriPlochu();
      a.jdi(cil.kam, cil.co || null);
    });

    var odloz = telo.querySelector('[data-akce="odloz"]');
    if (odloz) odloz.addEventListener('click', function () {
      Z.cvak('mechanika');
      a.zavriPlochu();
      // Napřed se řádek rozjede, teprve pak se zapíše. Obojí je v témže
      // kroku běhu, takže se nic nemihne, ale pořadí je důležité: zápis
      // se vrátí zpátky jako kresli() a ta už musí vědět, že seznam je
      // na dobu odchodu zamčený.
      odsun(el, x.id);
      D.odlozNalez(x.id);
      rekni('Snoozed for 90 days');
    });
  }

  // ============================================================
  // ODDÍL NA RUNWAYI
  //
  // Do sloučení obrazovek na jedenáct (docs/16-backlog.md, položka 12) to
  // byla obrazovka 'revize' a Runway na ni odkazoval rytou řádkou. Audit
  // odpovídá na druhou půlku téže otázky, tedy proč je runway tak krátká,
  // takže je z něj oddíl na desce Runwaye a jeho značky bydlí v
  // 23-vyhled.html.
  //
  // Nevisí ve window.Etalon.obrazovky, protože obrazovka to není a rám by
  // pro ni marně hledal pohled. Runway si ho zavolá jménem, sestav()
  // i kresli(), a dostane týž element jako pro sebe.
  //
  // Klíče značek nesou předponu audit, protože Runway má vlastní 'pocet',
  // 'staty' i 'prazdno' a q() by na jedné desce našlo to první z nich.
  // Bez předpony hlásil počet nálezů počet položek pipeline.
  // ============================================================

  window.Etalon.audit = {

    sestav: function (el) {
      // Bez vlastního cvaknutí. Plachta se ozve mechanikou sama a dvě
      // ozvěny po jednom doteku znějí jako porucha.
      el.addEventListener('click', function (e) {
        var r = e.target.closest('[data-akce="nalez"]');
        if (r) detail(el, r.dataset.id);
      });
    },

    kresli: function (el) {
      var N = nalezy();
      var s = souhrn();
      var odjizdi = odchod(el);

      // Odjíždí poslední nález. Obrazovka zůstane stát tak, jak je:
      // prázdno by přiklaplo přes řádek, který se zrovna hýbe, a nula
      // nad ním by tvrdila, že se nic neztrácí. Za okamžik tu prázdno
      // bude a řekne to pořádně.
      if (!N.length && odjizdi) return;

      // Prázdno je stav, ne chyba. Mizí celý obsazený stav i s hlavním
      // číslem: nula by tvrdila, že se nic neztrácí, a appka ví jen to,
      // že nenašla vzorec.
      ukaz(el, 'auditNalezeno', N.length > 0);
      ukaz(el, 'auditPrazdno', N.length === 0);
      // Tři čísla pod čarou stojí v boku, tedy v jiné dráze než nálezy,
      // takže je schování obsazeného stavu samo nezakryje. Bez nálezů
      // by pak v boku ležely tři popisky nad prázdnem, protože kresli()
      // se k číslům dostane až za návratem o pár řádků níž.
      ukaz(el, 'auditPodCarou', N.length > 0);
      pis(el, 'auditPocet', N.length
        ? D.kusy(N.length, 'finding')
        : 'no findings');
      if (!N.length) {
        // Prázdný seznam se musí zapsat i do DOM. Po odjezdu řádku za 320ms
        // jinak dataset.slozeno drží staré HTML a stejný vrácený nález se nevloží.
        seznam(q(el, 'auditSeznam'), []);
        return;
      }

      P.odometr(q(el, 'ztrata'), cislo(s.ztrata));
      // Když ztráta vyjde nula, věta to musí říct rovnou. Velká nula
      // nad seznamem tří nálezů vypadá jako porucha, a přitom je to
      // dobrá zpráva: peníze jsou jinde než v odpadu.
      // Obě věty se vejdou na jeden řádek. Dvouřádková by seznam posunula
      // dolů a poslední nález by si sedl na lištu.
      pis(el, 'auditVeta', s.ztrata
        ? 'Loss, money that never arrives.'
        : 'No loss, findings are below the line.');

      var posun = cislo(s.posun);
      var riziko = cislo(s.riziko);
      var prilezitost = cislo(s.prilezitost);
      // Tři čísla pod čarou se hýbou každé zvlášť. Předaná zakázka zvedne
      // posun a riziku neudělá nic, takže se hnout smí jen to jedno.
      pisCislo(el, 'posun', posun);
      pisCislo(el, 'riziko', riziko);
      pisCislo(el, 'prilezitost', prilezitost);

      // Zmenšování tisku nad statisíce odešlo. Tři čísla stojí od
      // sloučení obrazovek ve svislé dráze boku (.stats.sloupec), tedy
      // každé přes celých 270 bodů, kdežto vodorovně měla dvojice sotva
      // devadesát a musela se srážet.

      // Klíč je id nálezu, ne pořadí. Podle něj se pozná, co v seznamu
      // opravdu přibylo: odložený nález zmizí a zbytek se posune, ale
      // zasunout se má jen ten, který je nový.
      //
      // Dokud odložený nález odjíždí, seznam se nepřepisuje. Stojí v něm
      // proto o řádek víc, než kolik je nálezů v datech, ale ten řádek
      // už nálezem není, viz odsun(). Dokreslí se, až bude uklizeno.
      if (!odjizdi) {
        seznam(q(el, 'auditSeznam'), N.map(function (x) {
          return { klic: x.id, kod: radekNalezu(x) };
        }));
      }

      // Nálezy dosednou po sobě, ale jen při vstupu na obrazovku. Při
      // aktualizaci by seznam poskakoval pod rukama, a kresli() běží
      // při každé změně dat.
      priPrichodu(el, function () { P.lamely(q(el, 'auditSeznam')); });
    }
  };

})();
