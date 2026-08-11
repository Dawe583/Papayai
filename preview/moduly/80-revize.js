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
  var O = window.Etalon.obrazovky;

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

  // Nejvýš pět nálezů. Šestý neznamená, že je potřeba delší seznam,
  // ale že jsou špatně prahy. Data drží stejný strop, tady je proto,
  // že je to pravidlo obrazovky, ne výpočtu.
  var STROP = 5;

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
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function cislo(n) { return D.cislo(n || 0); }
  function kc(n) { return cislo(n) + ' Kč'; }

  function kusy(n, jedna, dve, pet) {
    if (n === 1) return n + ' ' + jedna;
    if (n >= 2 && n <= 4) return n + ' ' + dve;
    return n + ' ' + pet;
  }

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
    'ztráta': 'Peníze, které nedorazí. Sečtené do hlavního čísla.',
    'posun': 'Peníze, které dorazí později. Do hlavního čísla nejdou.',
    'riziko': 'Expozice, může a nemusí. Do hlavního čísla nejde.',
    'příležitost': 'Co není sjednané. Do hlavního čísla nejde.'
  };

  // ============================================================
  // PRAVIDLA SLOVY
  //
  // Podmínky a prahy jsou v datech, tohle je věta k nim. Detail musí
  // říct, proč se nález rozsvítil, jinak se s ním nedá nesouhlasit
  // a člověk mu buď věří naslepo, nebo ho ignoruje. Obojí je špatně.
  //
  // Prahy jsou psané poměrem k sazbě, ne v korunách. Kdo si zvedne
  // hodinovku, posune si tím i hranici, a věta má zůstat pravdivá.
  // ============================================================

  var PRAVIDLA = {
    R1: { co: 'Zakázka za pevnou cenu, na které je odpracováno tolik hodin, ' +
              'že cena za hodinu spadla pod sazbu.',
          prah: 'Nejmíň osm hodin a cena za hodinu pod 0,8 sazby.' },
    R2: { co: 'Typ práce, u kterého vychází cena za hodinu soustavně níž ' +
              'než hodinová sazba.',
          prah: 'Nejmíň tři doplacené zakázky a medián pod 0,85 sazby.' },
    R3: { co: 'Odhad hodin, který se soustavně podstřeluje. U pevné ceny ' +
              'se rozdíl neprodá.',
          prah: 'Nejmíň pět zakázek a medián skutečnosti proti odhadu od 1,15.' },
    R4: { co: 'Klient, který platí po splatnosti pokaždé, ne jednou omylem.',
          prah: 'Nejmíň tři zaplacené faktury a medián zpoždění od sedmi dní.' },
    R5: { co: 'Hotová práce, na kterou ještě nešel podklad k faktuře. ' +
              'Peníze čekají na jeden úkon.',
          prah: 'Od 5 000 Kč a nejstarší hodina stará aspoň 14 dní.' },
    R6: { co: 'Odeslaná nabídka, na kterou nikdo neodpověděl. Ve výhledu ' +
              'se přitom pořád počítá.',
          prah: 'Bez odpovědi aspoň 21 dní.' },
    R7: { co: 'Fáze, ve které zakázky nejdéle leží, než se pohnou dál.',
          prah: 'Nejmíň pět ukončených pobytů v té fázi.' },
    R8: { co: 'Zakázka v péči, ke které není paušál. Hodiny po předání ' +
              'se odpracují a nikdo je nezaplatí.',
          prah: 'Doplacená zakázka ve fázi péče a hodiny zapsané po předání.' },
    R9: { co: 'Pracovní dny bez jediného zápisu času. Co není zapsané, ' +
              'se nevyfakturuje.',
          prah: 'Nejmíň tři takové dny za poslední čtyři týdny.' },
    R10: { co: 'Hodiny, které jsou ručně označené jako neplacené.',
           prah: 'Nejmíň čtyři hodiny za posledních dvanáct měsíců.' },
    R11: { co: 'Zakázka za pevnou cenu, která běží bez zaplacené zálohy. ' +
               'Riziko je celá cena.',
           prah: 'Cena od 30 000 Kč, fáze stavby nebo předání a záloha nula.' },
    R12: { co: 'Klient, který má za sebou doplacenou práci a od té doby je ticho.',
           prah: 'Poslední stopa starší než 120 dní.' },
    R13: { co: 'Zakázka prodaná pod vlastní cenou od, tedy pod ceníkem z nastavení.',
           prah: 'Rozdíl proti ceníku za posledních dvanáct měsíců.' },
    R14: { co: 'Obrat, který podle dosavadního tempa dojede na limit ' +
               'pro plátcovství DPH.',
           prah: 'Od 80 procent limitu, a ne dřív než v březnu.' }
  };

  // ============================================================
  // SEZNAM
  //
  // Bez jediného vystouplého předmětu, řádky dělí vlasové linky.
  // Druh peněz nese každý řádek, protože jinak se nedá poznat, co je
  // v hlavním čísle započítané a co ne.
  // ============================================================

  function radekNalezu(x) {
    return '<div class="item" data-akce="nalez" data-id="' + esc(x.id) + '">' +
      '<div><div class="txt">' + esc(x.nadpis) + '</div>' +
      '<div class="sub">' + esc(x.veta) + '</div></div>' +
      '<span class="side txt tab">' + cislo(x.castka) +
      '<span class="sub">' + esc(x.druh) + '</span></span></div>';
  }

  // ============================================================
  // DETAIL NÁLEZU
  //
  // Tři otázky v pořadí, ve kterém je člověk má: co to je, jak se to
  // spočítalo, a co s tím. Tlačítko akce je jediný vystouplý předmět
  // v celém Auditu a je až tady, o vrstvu výš než seznam.
  // ============================================================

  /** Kam nález vede. Modul si jméno nese sám a anglické jméno se neskloňuje,
      takže se dá vsadit rovnou za "Otevřít". České cíle jsou detailní
      obrazovky, ty jméno modulu nemají, a stojí tu ve čtvrtém pádě. */
  var KAM = {
    zakazka: 'zakázku', klient: 'klienta',
    faktura: 'podklad', 'kasa-rok': 'Cash za rok'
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
    var radky = radek('Částka', kc(x.castka));
    // Roční číslo jen tehdy, když říká něco jiného než částka. Dvakrát
    // stejné číslo pod sebou vypadá jako dva údaje a je to jeden.
    if (x.zaRok && x.zaRok !== x.castka) radky += radek('Ročně', kc(x.zaRok));
    if (x.vzorek) {
      radky += radek('Vzorek', kusy(x.vzorek, 'případ', 'případy', 'případů'));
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
      esc(jm ? 'Otevřít ' + jm : 'Otevřít') + '</button></div>';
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
      ? '<div class="txt muted mt4">Odloženo ' + esc(D.datum(x.odlozeno)) +
        ', teď je zpátky.</div>'
      : '';
    // Řádek s odložením zůstává i u vráceného nálezu. Kdyby zmizel,
    // šlo by nález umlčet jen jednou za život a po devadesáti dnech
    // by se vrátil natrvalo.
    return byl + '<div class="rule bleed mt4"></div>' +
      '<div class="item" data-akce="odloz">' +
      '<div><div class="txt">Odložit na 90 dní</div>' +
      '<div class="sub">Vrátí se dřív jen tehdy, když částka povyroste ' +
      'o 30 procent. To už není tenhle nález, to je nový.</div></div></div>';
  }

  function detail(el, id) {
    var a = A();
    if (!a) return;
    var x = nalez(id);
    if (!x) return;
    var pr = PRAVIDLA[x.pravidlo];

    // Nadpis plachty je štítek verzálkami a název nálezu se do něj
    // nevejde. Nese ho proto rytý titulek uvnitř, kde má šířku.
    var telo = a.plachta('Nález',
      '<div class="title sm">' + esc(x.nadpis) + '</div>' +
      '<div class="txt dim mt2">' + esc(x.veta) + '</div>' +
      cislaNalezu(x) +
      '<div class="txt mt2">' + esc(DRUHY[x.druh] || '') + '</div>' +
      '<div class="rule bleed mt4"></div>' +
      '<div class="pair mt3"><span class="lbl">Jak se to spočítalo</span>' +
      '<div class="txt">' + esc(pr ? pr.co : 'Pravidlo ' + x.pravidlo) + '</div></div>' +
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
      rekni('Odloženo na 90 dní');
    });
  }

  // ============================================================
  // OBRAZOVKA
  // ============================================================

  O.revize = {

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
      ukaz(el, 'nalezeno', N.length > 0);
      ukaz(el, 'prazdno', N.length === 0);
      pis(el, 'pocet', N.length
        ? kusy(N.length, 'nález', 'nálezy', 'nálezů')
        : 'žádný nález');
      if (!N.length) return;

      P.odometr(q(el, 'ztrata'), cislo(s.ztrata));
      // Když ztráta vyjde nula, věta to musí říct rovnou. Velká nula
      // nad seznamem tří nálezů vypadá jako porucha, a přitom je to
      // dobrá zpráva: peníze jsou jinde než v odpadu.
      // Obě věty se vejdou na jeden řádek. Dvouřádková by seznam posunula
      // dolů a poslední nález by si sedl na lištu.
      pis(el, 'veta', s.ztrata
        ? 'Ztráta, peníze, které nedorazí.'
        : 'Bez ztráty, nálezy jsou pod čarou.');

      var posun = cislo(s.posun);
      var riziko = cislo(s.riziko);
      var prilezitost = cislo(s.prilezitost);
      // Tři čísla pod čarou se hýbou každé zvlášť. Zapsaná hodina zvedne
      // posun a riziku neudělá nic, takže se hnout smí jen to jedno.
      pisCislo(el, 'posun', posun);
      pisCislo(el, 'riziko', riziko);
      pisCislo(el, 'prilezitost', prilezitost);

      // Tři čísla v šířce panelu. Nad statisíce se zmenší tisk, ne panel.
      var staty = q(el, 'staty');
      if (staty) {
        var dlouhe = Math.max(posun.length, riziko.length, prilezitost.length) > 7;
        staty.classList.toggle('uzke', dlouhe);
      }

      // Klíč je id nálezu, ne pořadí. Podle něj se pozná, co v seznamu
      // opravdu přibylo: odložený nález zmizí a zbytek se posune, ale
      // zasunout se má jen ten, který je nový.
      //
      // Dokud odložený nález odjíždí, seznam se nepřepisuje. Stojí v něm
      // proto o řádek víc, než kolik je nálezů v datech, ale ten řádek
      // už nálezem není, viz odsun(). Dokreslí se, až bude uklizeno.
      if (!odjizdi) {
        seznam(q(el, 'seznam'), N.map(function (x) {
          return { klic: x.id, kod: radekNalezu(x) };
        }));
      }

      // Nálezy dosednou po sobě, ale jen při vstupu na obrazovku. Při
      // aktualizaci by seznam poskakoval pod rukama, a kresli() běží
      // při každé změně dat.
      priPrichodu(el, function () { P.lamely(q(el, 'seznam')); });
    }
  };

  // ============================================================
  // RYTÝ ŘÁDEK NA VÝHLEDU
  //
  // Kreslí ho Revize, ne Výhled. Výhled o ní nemusí vědět nic než to,
  // že se má zeptat, a jméno modulu tak zůstane na jednom místě.
  //
  // Je to typografie, ne karta, takže rozpočet vystouplé plochy Výhledu
  // zůstává netknutý. Bez nálezů řádek není vůbec: prázdno se nehlásí,
  // protože Výhled odpovídá na jinou otázku a tohle je odbočka.
  // ============================================================

  var ZNACKA = 'revize-radek';

  O.revize.naVyhled = function (el) {
    var N = nalezy();
    var radek = el.querySelector('[data-p="' + ZNACKA + '"]');

    if (!N.length) {
      if (radek) radek.parentNode.removeChild(radek);
      return;
    }

    if (!radek) {
      var stage = el.querySelector('.stage');
      if (!stage) return;
      radek = document.createElement('div');
      radek.className = 'list tight mt3';
      radek.setAttribute('data-p', ZNACKA);
      radek.innerHTML = '<div class="row" data-go="revize">' +
        '<span class="k">Audit</span><span class="v"></span></div>';
      // Pod pipeline, ne až na konec plochy. Za pipeline stojí ještě
      // vysvětlivka k vahám fází, a to je poznámka pod čarou: odbočka
      // na jiný modul patří nad ni, ne za ni.
      var pod = stage.querySelector('[data-p="puvod"]');
      if (pod) stage.insertBefore(radek, pod);
      else stage.appendChild(radek);
    }

    var hodnota = radek.querySelector('.v');
    // Bez ztráty se částka nepíše vůbec. "0 Kč ročně" vedle dvou nálezů
    // vypadá jako porucha, a přitom je to dobrá zpráva: peníze, na které
    // nálezy sáhly, leží pod čarou. Který druh to je, se pozná na Revizi,
    // sečíst je do jednoho čísla by byla ta lež směrem nahoru.
    var z = souhrn().ztrata;
    var text = kusy(N.length, 'nález', 'nálezy', 'nálezů') +
      (z ? ', ' + kc(z) + ' ročně' : '');
    if (hodnota.textContent !== text) hodnota.textContent = text;
  };
})();
