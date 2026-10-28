/* ============================================================
   Etalon, obchod. Etapa čtyři z docs/07-dodelani.md.

   Čtyři obrazovky: Clients, karta klienta, Proposals a Promises. Zkouška
   etapy zní "žádná nabídka neleží bez odpovědi déle než týden, aniž bych
   o tom věděl". Z toho plyne, co tenhle soubor dělá a co vědomě nedělá.

   Dělá pět věcí:

   1. Hlídá ticho. Nabídka bez odpovědi sedm dní se hlásí sama, stejnou
      lhůtou, jakou má hori() v data.js. Kdyby se lhůty rozešly, panel by
      hlásil ticho, které tenhle seznam nezná, a jedna z nich by lhala.
   2. Měří teplo vztahu. Dny od posledního kontaktu proti tomu, co si
      u mě klient nechal. Měsíc ticha u klienta za tři sta tisíc je
      zanedbání, u poptávky, která zatím nic nepřinesla, normální provoz.
      Jedna lhůta pro všechny by tenhle rozdíl zahodila.
   3. Ukazuje péči bez paušálu. Podle 08-cim-nahradit-cas.md je to
      nejlevnější příležitost, kterou appka zná, a stojí nula hodin kódu.
      Je to řádek na kartě, ne výzva: paušál je obchodní rozhodnutí,
      a vyrábět kolem něj naléhavost by znamenalo lhát o tom, že hoří.
   4. Říká, na čem stojí váha nabídky na Runway. Nabídka je jediná fáze,
      u které se zapisuje i to, co nevyšlo, takže jediná měřitelná.
      Kdy vlastní číslo nastoupí, musí být vidět, jinak se člověk dívá
      na výhled a neví, čí čísla čte.
   5. Drží sliby s termínem. Slib bez termínu neexistuje, proto se termín
      nevypisuje, ale vybírá ze čtyř lhůt: bez vybrané lhůty slib nevznikne.

   Nedělá stavbu nabídky z ceníku ani export dokumentu. 07-dodelani.md to
   v oddílu "Co škrtnout" vyškrtlo a sólo projekt umře na rozsah, ne na
   složitost. Nabídka je tady záznam o stavu, ne papír.

   Data se mění jedinou povolenou cestou, tedy přes zmen(). Clients,
   nabídky a sliby nemají v data.js vlastní úkony, tak si je tenhle soubor
   píše sám, ale tvar záznamu drží přesně podle osiva. Kdyby se pole
   rozešla, rozbije se export i migrace, ne jen obrazovka.

   Kresli() se smí spustit kolikrát chce a musí skončit vždycky stejně.
   Obsah se proto skládá do řetězce a zapisuje se, jen když se změnil.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  // Pohyb a zvuk jsou volitelné vrstvy. V sestavení jsou vždycky, ale
  // obrazovka se o ně nesmí opřít: bez nich má stav naskočit, ne zmizet.
  // Náhrady proto končí ve stejném stavu jako pohyb, jen okamžitě.
  var P = window.Etalon.pohyb || {
    odometr: function (el, t) { if (el) el.textContent = t; },
    cislo: function (el, t) { if (el) el.textContent = t; },
    zmena: function (el, t) { if (el) el.textContent = t; },
    kontrolka: function (el, sviti) { if (el) el.classList.toggle('off', !sviti); },
    zamackni: function () {},
    zamitni: function () {},
    najezd: function () {},
    lamely: function () {},
    bezPohybu: function () { return true; }
  };
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // Rám se skládá až za moduly, takže se hledá při každém použití.
  function A() { return window.Etalon.app; }
  // Deník kontaktů (42-denik.js) leží v pořadí modulů za tímhle souborem,
  // tak se hledá při použití taky; sestavení bez něj je legitimní.
  function DN() { return window.Etalon.denik || null; }

  // ============================================================
  // NÁŘADÍ
  // ============================================================

  function p(el, klic) { return el.querySelector('[data-p="' + klic + '"]'); }

  function pis(el, klic, text) {
    var x = p(el, klic);
    if (x && x.textContent !== text) x.textContent = text;
    return x;
  }

  /** Zapíše obsah, jen když se opravdu změnil. Kresli() běží při každé
      změně dat. Přepisovat DOM naslepo by shodilo stisk pod prstem
      a rozjelo animace, které se hýbat nemají. */
  function slozeni(el, kod) {
    if (!el || el.dataset.slozeno === kod) return el;
    el.innerHTML = kod;
    el.dataset.slozeno = kod;
    return el;
  }

  /* KRESBA Z bklit ZA STRÁŽÍ (preview/kresby.js, Etalon.kresby = K2).
     Tři věci naráz:
     1. K2 staví jiné kolo, takže bez něj musí obrazovka vzniknout
        a brány projít; v hostiteli pak zůstane obsah z fragmentu.
     2. Hostitel dostane po nakreslení data-kresba-hotovo. K2 nasazuje
        v pripravHosta() atribut data-kresba a app.js volá K2.navesit(el)
        AŽ ZA kresli(), takže by navěšení našlo živý hostitel bez
        příznaku, nenašlo v něm data-data a překreslilo ho na prázdno.
     3. Otisk dat brání překreslení naslepo: kresli() běží při každé
        změně dat a nová kresba by pokaždé přehrála příchod znovu. */
  function kresba(host, jmeno, data, volby) {
    var K2 = window.Etalon.kresby;
    if (!host) return false;
    if (!K2 || typeof K2[jmeno] !== 'function') return false;
    var otisk = jmeno + '|' + JSON.stringify(data);
    if (host.dataset.otisk === otisk) return true;
    host.dataset.otisk = otisk;
    /* Modulové kresby nemají data v HTML, ale změna šířky plátu musí
       umět zopakovat stejnou kresbu. Atribut je pracovní kopie, ne veřejný
       zdroj dat; při dalším kreslení se přepíše spolu s otiskem. */
    host.setAttribute('data-data', JSON.stringify(data));
    host.setAttribute('data-volby', JSON.stringify(volby || {}));
    if (jmeno === 'rozptyl') host.setAttribute('data-kresba-pruzna', '1');
    K2[jmeno](host, data, volby || {});
    host.setAttribute('data-kresba-hotovo', '1');
    host.setAttribute('data-kresba-okno', String(window.innerWidth));
    return true;
  }

  /** Číslo se směrem. Nepřepisuje se celé, přestaví se jen ta část zápisu,
      která se opravdu změnila, a dosedne podle toho, jestli hodnota roste
      nebo klesá. Číslo, které zůstalo, se nehne. */
  function pisCislo(el, klic, text) {
    var x = p(el, klic);
    if (x) P.zmena(x, text);
    return x;
  }

  /** Číslo bez směru, tedy stav, u kterého nahoru a dolů nic neznamená:
      počet zakázek, úspěšnost, vzorek. Změněná číslice dosedne shora jako
      na vodoměru. */
  function pisTise(el, klic, text) {
    var x = p(el, klic);
    if (x) P.cislo(x, text);
    return x;
  }

  // ============================================================
  // POHYB SEZNAMU
  //
  // Tři věci, které si CSS samo nespustí: příchod plochy po řádcích,
  // řádek, který opravdu přibyl, a řádek, který se v pořadí přesunul.
  //
  // Přesun je tady důležitější než jinde v appce. Posun nabídky i
  // odškrtnutí slibu mění pořadí seznamu, takže by řádek bez pohybu
  // z jednoho místa zmizel a na druhém se objevil, což ruka nepřečte.
  // Řádek proto po přepsání seznamu odjede na svoje staré místo bez
  // přechodu a odtud dojede tam, kam patří: geometrie v klidu zůstává
  // beze změny, pohyb je jen v transformu.
  // ============================================================

  var PRESUN = 300;   // dojezd řádku na nové místo, pod stropem 0.45 s

  /** Co se má rozjet, až obrazovka dosedne, ne při každém překreslení.
      Rám kreslí a příchod obrazovky pouští hned za kreslením, takže se
      v kresli() o něm ještě neví. Fronta mikroúloh doběhne na konci téhož
      kroku, tedy už po příchodu a ještě před vykreslením snímku. */
  function priPrichodu(el, co) {
    if (!window.Promise) return;
    Promise.resolve().then(function () {
      var plocha = el.querySelector('.stage') || el;
      if (plocha.classList.contains('najezd')) co();
    });
  }

  /** Nová položka se do seznamu zasune shora. Třídu si nasazuje modul,
      takže si ji musí i sundat: výplň animace by na řádku zůstala ležet
      a příští přírůstek by se nespustil. */
  function zasun(radek) {
    if (!radek || P.bezPohybu()) return;
    radek.classList.add('prirustek');
    setTimeout(function () { radek.classList.remove('prirustek'); }, 380);
  }

  // Odškrtnutí slibu tady mívalo vlastní razítko, tedy třídu .prave na
  // řádku. Viselo na .chk .box z etalonu a ten řádek slibu od 20. srpna
  // nemá: je to .q-polozka se .q-zatrzitko z knihovny. Funkce se nikde
  // nevolala už předtím, takže po ní nezůstalo nic k opravě, jen tenhle
  // odstavec, aby ji nikdo nehledal.

  /** Kde který řádek stál, než se seznam přepsal. Měří se jen svislá
      poloha, seznam se hýbe po jedné ose. */
  function polohy(host) {
    var klice = host.dataset.klice ? host.dataset.klice.split('\n') : [];
    var mapa = {};
    if (klice.length !== host.childElementCount) return mapa;
    [].forEach.call(host.children, function (r, i) {
      mapa[klice[i]] = r.getBoundingClientRect().top;
    });
    return mapa;
  }

  /** Řádek dojede z místa, kde stál, na to, kde stojí teď. Skok zpátky
      se dělá bez přechodu a s vynuceným přepočtem, jinak by se s dojezdem
      slil a nebylo by vidět nic. */
  function dojedNaMisto(radek, odkud) {
    var d = odkud - radek.getBoundingClientRect().top;
    if (Math.abs(d) < 1) return;
    radek.style.transition = 'none';
    radek.style.transform = 'translate3d(0,' + d + 'px,0)';
    void radek.offsetHeight;
    radek.style.transition = 'transform ' + PRESUN + 'ms var(--ease)';
    radek.style.transform = '';
    setTimeout(function () { radek.style.transition = ''; }, PRESUN + 40);
  }

  // Kolik řádků smí přibýt po jednom. Když se vymění celý seznam, není to
  // přírůstek, ale jiný obsah, a ten přijede jako deska, viz najezd().
  var PRIRUSTKU = 3;

  /** Seznam, který ví, co v něm přibylo a co se v něm přesunulo. Skládá se
      jedním zápisem, protože přepisovat DOM po řádcích při každé změně dat
      by zahodilo stisk pod prstem, ale k zápisu si drží klíče řádků. Bez
      nich je přepsaný seznam jen jiný obrázek a nedá se poznat, jestli
      řádek přibyl, zmizel, nebo se jen posunul. */
  function seznam(host, radky, prazdneKod) {
    if (!host) return;
    var kod = radky.map(function (r) { return r.kod; }).join('') || prazdneKod || '';
    if (host.dataset.slozeno === kod) return;

    // Poprvé se nic nezasouvá ani nepřesouvá. V ploše do té chvíle leží
    // obsah z fragmentu, tedy návrhová pravda, a ta se vyměňuje celá.
    var prvni = host.dataset.klice === undefined;
    var stare = host.dataset.klice ? host.dataset.klice.split('\n') : [];
    var kde = (prvni || P.bezPohybu()) ? {} : polohy(host);
    var nove = radky.map(function (r) { return r.klic; });

    host.innerHTML = kod;
    host.dataset.slozeno = kod;
    host.dataset.klice = nove.join('\n');
    if (prvni || P.bezPohybu()) return;

    var pribylo = [];
    var zustalo = 0;
    nove.forEach(function (klic, i) {
      if (stare.indexOf(klic) < 0) { pribylo.push(i); return; }
      zustalo++;
      if (kde[klic] !== undefined) dojedNaMisto(host.children[i], kde[klic]);
    });
    if (!pribylo.length || pribylo.length > PRIRUSTKU) return;
    // Vyměnily se všechny řádky, tedy je to jiný obsah, ne přírůstek.
    if (!zustalo && stare.length) return;
    pribylo.forEach(function (i) { zasun(host.children[i]); });
  }

  /** Řádek, který appka potvrdila sama. Projede jím totéž ztmavnutí, jaké
      by pod ním nechal prst, aby bylo vidět, kterého se úkon týkal. */
  function potvrdRadek(el, klic, id) {
    var host = p(el, klic);
    if (!host) return;
    P.zamackni(host.querySelector('[data-id="' + id + '"]'));
  }

  /** Jména klientů a texty slibů píše uživatel, takže se do značek
      nesmí dostat syrová. */
  var esc = window.Etalon.esc;

  /** Odchozí spojení, jehož schéma se musí potvrdit, než se pustí do
      href nebo do location.href. Stejné schéma jako sdílená hlídka
      adres v 01-guard-odkazu.js a zvenkuOdkaz() v app.js: přes esc() by
      totiž prošlo javascript: i data:, protože esc() utaví jen značku,
      ne schéma. Tady je seznam schémat záměrně krátký a je to celý jeho
      účel. Adresa se sestaví tady z osvědčených kusů a vrátí se jen
      tehdy, když celý řetězec začíná povoleným schématem a neobsahuje
      řádek, který by rozbil hlavičku. Adresář vrací prázdno, ne původní
      text, aby se chybná hodnota nikdy nedostala do atributu. */
  function spojeniSchematem(casti, povolena) {
    var s = String(casti || '');
    var schema = s.slice(0, s.indexOf(':') + 1).toLowerCase();
    if (povolena.indexOf(schema) < 0) return '';
    if (/[\r\n]/.test(s)) return '';
    return s;
  }

  /* Adresa z cizího zdroje, tedy z radaru, z kontaktu nebo ze zálohy.
     Tady už žádnou vlastní hlídku nemá: schéma má jedno místo, a to
     je sdílené nářadí 01-guard-odkazu.js. Dřív tu byla lokální kopie
     a vedle ní ještě dvě jinde; pravidlo se tak rozešlo na čtyři
     místa a šlo opravit jen jedno. Chybí-li nářadí, adresa se do href
     vůbec nedostane, což je správný stav, ne chyba. */
  function ODK() { return window.Etalon.odkazy || null; }

  /* E-mail, ne adresa. Do mailto: nesmí nic jiného a hlavně ne hodnota
     s '?subject=' nebo '&bcc=' v sobě, protože by si do mailto dopisala
     vlastní parametry.

     Vzor je tu JEDEN na celý soubor a je na whitelistu, ne na
     blacklistu. Dřív tu byly dva černé seznamy znaků a oba nechaly
     projít '?', '&' a '=', protože to nejsou mezera ani závorka. Tedy
     právě ty znaky, kvůli kterým se ta kontrola psala. Seznam, co
     nepustit, se rozšiřuje, když přibude nějaký prohlížečový
     trik; seznam, co pustit, se rozšiřuje jen, když se objeví
     skutečný e-mail, a to je řídké.

     Bez encodeURIComponent nejdou, protože zpercentuje i '@' a mailto
     by pak nedorazil. */
  var MAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;

  function mailtoPro(x) {
    var s = String(x === null || x === undefined ? '' : x).trim();
    return MAIL.test(s) ? 'mailto:' + s : '';
  }

  function velke(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

  /** Iniciála do medailonku (.q-avatar). Nejvýš dvě písmena ze dvou
      prvních slov jména: víc se do kolečka o 40 bodech nevejde a tři
      písmena z něj dělají zkratku, ne značku. Barva se z jména neodvozuje,
      knihovna to zakazuje jmenovitě (knihovna.css, oddíl Podobizna):
      barevný hash by byl jediné místo v appce, kde se barva nevybírá
      podle významu, ale podle písmene. */
  function iniciala(jmeno) {
    var slova = String(jmeno || '').trim().split(/\s+/).filter(Boolean);
    if (!slova.length) return '?';
    var out = slova[0].charAt(0);
    if (slova.length > 1) out += slova[1].charAt(0);
    return out.toUpperCase();
  }

  function cislo(n) { return D.cislo(n || 0); }

  // ============================================================
  // ČESKÉ KLÍČE, ANGLICKÁ SLOVA
  //
  // Rozhraní je anglicky (docs/20-upgrade.md, rozhodnutí 5), jenže dvě
  // hromádky slov, které tahle obrazovka zobrazuje, nejsou text: jsou to
  // KLÍČE uložené v datech, na kterých visí chování jinde v appce.
  //
  //   stav nabídky   data.js z něj počítá konverzi a hlídá ticho
  //                  (uspesnost() na řádku 1852, hori() na 2576)
  //   odkud klient   data.js z něj regulárem PRICHOZI pozná teplý
  //                  kontakt, a na tom stojí to, jestli Outreach smí
  //                  nabídnout e-mail (480/2004 Sb.)
  //
  // Přepsat hodnotu by tedy rozbilo právní rozhodnutí a statistiku, ne
  // jen popisek. Překládá se proto až to, co jde na displej. Fáze do
  // téhle skupiny NEPATŘÍ: FAZE v data.js je od 21. srpna anglicky a
  // zakázka nese pořadové číslo, ne slovo (docs/21-slovnik.md).
  //
  // Slovník bydlí tady, protože tenhle modul je z těch, které ho
  // potřebují, v sestavení první. Outreach si ho bere přes
  // window.Etalon.slovnik, aby nevznikly dvě pravdy o jednom slově.
  // ============================================================

  var STAV_EN = {
    'rozepsaná': 'draft', 'odeslaná': 'sent',
    'přijatá': 'accepted', 'odmítnutá': 'rejected'
  };

  var ODKUD_EN = {
    'doporučení': 'referral', 'formulář na webu': 'web form',
    'osobně': 'in person', 'LinkedIn': 'LinkedIn', 'jinak': 'other',
    'ručně': 'manual'
  };

  var TYP_EN = {
    'Web': 'Web', 'Automatizace': 'Automation', 'Agent': 'Agent',
    'Audit': 'Audit', 'Školení': 'Training', 'Reklamy': 'Ads',
    'App': 'App development',
    // Klíč i popisek stejné: LeadGen je vlastní jméno služby, nepřekládá se.
    'LeadGen': 'LeadGen'
  };

  /** Neznámý klíč propadne beze změny: do pole odkud smí člověk napsat
      cokoliv a appka to nesmí spolknout. */
  function slovem(mapa, klic) {
    var x = String(klic === null || klic === undefined ? '' : klic);
    return mapa[x] || x;
  }

  window.Etalon.slovnik = {
    stav: function (k) { return slovem(STAV_EN, k); },
    odkud: function (k) { return slovem(ODKUD_EN, k); },
    typ: function (k) { return slovem(TYP_EN, k); }
  };
  function kc(n) { return cislo(n) + ' Kč'; }

  // Empty states use the matching outline symbol from the shared icon set.
  function prazdnaIkona(jmeno) {
    var ikony = window.Etalon.ikony;
    return ikony && ikony.prazdno ? ikony.prazdno(jmeno) : '';
  }

  /** Prázdný stav používá značku modulu a případně vlastní ikonu. Třetí
      parametr kam je nepovinný. */
  // Paty parametr je akce: musi lezet uvnitr stavu, protoze vyzva,
  // ktera ma tlacitko jen vedle sebe, nikam nevede (preview/prazdno.cjs).
  function prazdno(nadpis, veta, kam, ikona, akce) {
    var m = D.MODULY.filter(function (x) { return x.kam === kam; })[0] || {};
    var znacka = ikona ? prazdnaIkona(ikona) : '';
    if (!znacka && m.ico) znacka = '<svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + m.ico + '</svg>';
    return '<div class="prazdno neu-card-well">' +
      znacka +
      '<b>' + esc(nadpis) + '</b>' + esc(veta) + (akce || '') + '</div>';
  }

  /** Obal pro tlacitko uvnitr prazdneho stavu. Tlacitko v plose vedle
      stavu ho nevyresi, at je na hlavicce panelu, nebo v jeho boku;
      cestu ma mit prazdno samo (viz prazdno). */
  function vPrazdne(tlacitko) {
    return '<div class="center mt3">' + tlacitko + '</div>';
  }

  function radek(k, v, atr) {
    return '<div class="row"' + (atr || '') + '><span class="k">' + k +
      '</span><span class="v">' + v + '</span></div>';
  }

  /** Číslo z pole, do kterého se píše rukou. Mezery v tisících i tečky se
      ignorují, protože se částky opisují z nabídky tak, jak jsou napsané. */
  function zPole(v) {
    var c = String(v || '').replace(/[^0-9]/g, '');
    return c ? parseInt(c, 10) : 0;
  }

  /** První řádek zapsaného textu. Do jednořádkového pole se dá vložit
      odstavec a seznam by se tím rozjel do výšky. */
  function veta(text, strop) {
    var t = String(text || '').split('\n')[0].trim();
    return strop ? t.slice(0, strop) : t;
  }

  /** Id věci, na kterou se dívám. Rám ho drží v arg, ale při studeném
      startu z odkazu se obrazovka může kreslit dřív, než rám vznikne,
      takže se sáhne i do adresy. */
  function argument() {
    var a = A();
    if (a) return a.arg;
    return (location.hash || '').replace('#', '').split(':')[1] || null;
  }

  function noveId(predpona) {
    return predpona + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
  }

  function rekni(text) { var a = A(); if (a) a.rekni(text); }

  /** Překreslení bez zápisu do dat. Přehození filtru nic neukládá, je to
      poloha oka, ne stav přístroje, takže se o něm posluchači zmen()
      nedozvědí a obrazovku musí požádat sama. */
  function projev() { var a = A(); if (a) a.prekresli(); }

  /** Zamítnutí. Prvek zavrtí hlavou, ozve se chyba a řekne se proč.
      Tiché nic by znamenalo, že appka neví, co se stalo. */
  function odmitni(x, text) {
    P.zamitni(x);
    Z.cvak('chyba');
    rekni(text);
  }

  function dnuOd(datum) {
    if (!datum) return 0;
    return Math.round((D.dnes() - D.zDne(datum)) / D.DEN);
  }

  // ============================================================
  // ZÁPISY DO DAT
  // data.js má úkony na zakázky, čas, peníze a od vlny 18 i na karty
  // klientů (D.novyKlient); na nabídky a sliby ne. Ty se píšou odsud,
  // ale pořád jedinou povolenou cestou, tedy přes zmen(): ta uloží
  // a řekne to obrazovkám.
  // ============================================================

  /** Nová karta jde jedinou cestou, D.novyKlient() (vlna 18, C3). Do té
      doby tu vznikal druhý tvar karty bez stavu, webu a štítků a
      klienti.push stálo v sestavení na 4 místech; po přepojení na 2,
      obě v data.js (novyKlient a prijmiNalez). Bez jména vrátí null. */
  function novyKlient(jmeno, odkud) {
    return D.novyKlient({ jmeno: jmeno, odkud: odkud });
  }

  function upravKlienta(id, pole, hodnota) {
    D.zmen(function (d) {
      d.klienti.forEach(function (k) { if (k.id === id) k[pole] = hodnota; });
    });
  }

  /** Nová nabídka. Položky zůstávají prázdné: nabídka se tady nestaví
      z ceníku, jen se hlídá její stav. Pole ale musí existovat, aby tvar
      záznamu seděl na osivo. */
  function novaNabidka(klientId, cena) {
    return D.zmen(function (d) {
      var id = noveId('n');
      d.nabidky.push({
        id: id, klient: klientId, zakazka: null, cena: cena,
        stav: 'rozepsaná', odeslano: '', odpoved: null, duvod: '', polozky: [],
        // Nabídku posílá ten, kdo ji zakládá. Klient majitele nemá,
        // ten patří firmě, ne člověku, viz docs/14-tym.md.
        kdo: D.ja()
      });
      return id;
    });
  }

  /** Posun stavu nabídky. Datum se dopisuje sem, ne do obrazovky: hlídání
      ticha stojí na tom, kdy nabídka odešla, a to se nesmí dát obejít. */
  function posunNabidku(id, stav, duvod) {
    D.zmen(function (d) {
      d.nabidky.forEach(function (n) {
        if (n.id !== id) return;
        n.stav = stav;
        if (stav === 'odeslaná') {
          n.odeslano = D.den(D.dnes());
          n.odpoved = null;
          n.duvod = '';
        }
        if (stav === 'přijatá' || stav === 'odmítnutá') n.odpoved = D.den(D.dnes());
        if (stav === 'odmítnutá') n.duvod = duvod || '';
      });
    });
  }

  function novySlib(text, termin, komu) {
    return D.zmen(function (d) {
      var id = noveId('s');
      // Slíbil to ten, kdo u přístroje sedí. Ptát se na to při zápisu by
      // přidalo třetí krok tam, kde jsou schválně jen dva, a spadlo by
      // to na majitele stejně: přiřadit jinému se dá z řádku.
      d.sliby.push({ id: id, text: text, komu: komu || null, termin: termin,
                     splneno: false, kdo: D.ja() });
      return id;
    });
  }

  // ============================================================
  // KLIENT V ČÍSLECH
  // Nic se neukládá podruhé. Všechno, co karta ukazuje, se počítá ze
  // zakázek, plateb a záznamů času, takže to nemůže zastarat.
  // ============================================================

  function zakazkyKlienta(id) {
    return D.db.zakazky.filter(function (z) { return z.klient === id; });
  }

  /** Rejstřík zakázek klienta. Platby i záznamy času visí na zakázce,
      ne na klientovi, takže se přes něj musí projít při každém součtu. */
  function jehoZakazky(id) {
    var mapa = {};
    zakazkyKlienta(id).forEach(function (z) { mapa[z.id] = true; });
    return mapa;
  }

  /** Co u mě klient utratil: D.utratil() (vlna 18, C4), tedy zaplacené
      faktury zakázek plus ruční faktury na klienta. Místní kopie do
      vlny 18 ruční faktury neviděla, a dnesObvolat() v data.js počítá
      teplo z téhož čísla, takže karta a fronta musí číst jedno místo. */
  function utratil(id) { return D.utratil(id); }

  /** Jak platí. Otevřená faktura po splatnosti přebije všechno ostatní,
      protože to je stav, ne historie. Jinak rozhoduje průměrné zpoždění
      zaplacených faktur proti jejich splatnosti. */
  function plati(id) {
    var jeho = jehoZakazky(id);
    var poSplatnosti = 0, ceka = 0, zpozdeni = 0, pocet = 0;
    D.db.platby.forEach(function (x) {
      if (!jeho[x.zakazka] || !x.vystaveno) return;
      if (!x.zaplaceno) {
        ceka++;
        if (D.zDne(x.splatnost) < D.dnes()) poSplatnosti++;
        return;
      }
      zpozdeni += Math.round((D.zDne(x.zaplaceno) - D.zDne(x.splatnost)) / D.DEN);
      pocet++;
    });
    if (poSplatnosti) {
      return { text: D.kusy(poSplatnosti, 'invoice') + ' overdue',
               pozde: true, stav: 'pozor' };
    }
    // Bez zaplacené faktury se o platební morálce nedá tvrdit nic, tak
    // štítek nedostane barvu. Zelený štítek nad nulou faktur by chválil
    // klienta za to, že mu ještě nic nepřišlo.
    if (!pocet) {
      return { text: ceka ? 'invoice pending' : 'not invoiced yet',
               pozde: false, stav: '' };
    }
    var prumer = Math.round(zpozdeni / pocet);
    if (prumer < -1) return { text: 'pays early', pozde: false, stav: 'uspech' };
    if (prumer <= 3) return { text: 'pays on time', pozde: false, stav: 'uspech' };
    return { text: 'pays ' + D.dnu(prumer) + ' late', pozde: false, stav: 'varovani' };
  }

  /** Poslední kontakt: maximum jedné osy z data.js (D.posledniKontakt,
      vlna 18, C4) přes řádky, které jsou styk s klientem, nikdy
      z budoucnosti. Do vlny 18 se tu skládal z vlastní hromádky, která
      neviděla aktivity deníku ani ruční faktury, takže zapsaný hovor
      kartu neohřál; úkon "aktivita se zapíše a objeví se v ose
      i v posledním kontaktu" v projdi.js to hlídá. */
  function posledniKontakt(k) { return D.posledniKontakt(k.id); }

  /** Nejvyšší obrat mezi klienty, strop pro teplo v detailu jedné karty.
      Kartotéka používá D.souhrnyKlientu(), protože nad stovkami karet
      musí obrat i poslední kontakt vzniknout jedním průchodem. */
  function nejvyssiObrat() {
    return D.db.klienti.reduce(function (a, k) {
      return Math.max(a, utratil(k.id));
    }, 0);
  }

  /** Teplo vztahu: D.teplo() (vlna 18, C4 a C5), tedy čas od posledního
      kontaktu proti tomu, co si u mě klient nechal, s lhůtou 90 dnů
      bez obratu a 30 u nejlepšího. Lhůty i výpočet se přestěhovaly do
      data.js, protože D.dnesObvolat() řadí studené karty podle téhož
      čísla a dvě kopie by se rozešly; teplo karty před přepojením
      a po něm je nad zkušebními daty stejné (hlášení D5). */
  function teplota(k, strop, souhrny) { return D.teplo(k.id, strop, souhrny); }

  function popisTepla(t) {
    return 'Relationship warmth, last contact ' + D.predDny(t.dnu) +
      ', limit ' + D.dnu(t.lhuta);
  }

  /** Štítek tepla vztahu (.q-chip). Barva v něm znamená jedinou věc,
      totiž kolik z lhůty ticha je pryč: bez barvy do poloviny, varování
      za polovinou, pozor po lhůtě. Počet dní stojí ve štítku vždycky,
      barva nenese údaj sama, a je to týž požadavek, kvůli kterému
      u pruhu stojí i číslo. */
  function stitekTepla(t) {
    var tridy = 'q-chip mala';
    if (t.teplo <= 0) tridy += ' pozor';
    else if (t.teplo < 0.5) tridy += ' varovani';
    return '<span class="' + tridy + '">' + esc(velke(D.predDny(t.dnu))) + '</span>';
  }

  /** Štítek platební morálky. Barva je stav, ne nálada: pozor po
      splatnosti, úspěch při placení včas nebo dřív, varování při
      opakovaném zpoždění, bez barvy tam, kde se ještě nic neměřilo. */
  function stitekPlateb(j) {
    return '<span class="q-chip mala' + (j.stav ? ' ' + j.stav : '') + '">' +
      esc(velke(j.text)) + '</span>';
  }

  /** Barva stálého štítku ve značkách. Přehazuje se po třídách, ne
      přepsáním celé značky: štítek nad hlavním číslem je stálý prvek
      a přepsaná značka by pokaždé znovu spustila jeho příchod. Text
      píše volající, protože v Nabídkách a ve Slíbeno znamená každý
      štítek něco jiného. */
  function barvaStitku(el, barva) {
    if (!el) return;
    el.classList.remove('varovani', 'pozor', 'uspech');
    if (barva) el.classList.add(barva);
  }

  // Kolik stop se na osu vypíše. Pět je tolik, kolik se vejde do rozbalené
  // karty, aniž by osa přerostla seznam zakázek nad sebou; starší stopy
  // nezmizí z dat, jen se na kartu nekreslí.
  var STOP_STROP = 5;

  /** Stopy klienta na časovou osu (.q-osa): prvních STOP_STROP řádků
      jedné osy z data.js (D.osaKlienta, vlna 18, C4), tedy téže
      hromádky, ze které se počítá poslední kontakt výš. Osa nese i
      kontaktní osoby s datem karty (druh osoba, protože osoba datum
      nemá); na časovou osu nepatří, člověk není událost, a na kartě
      stojí o kus níž v People. */
  function stopy(k) {
    // Jen to, co se už stalo: osa nese i slib s termínem v budoucnu a
    // řádek "What happened" mu psal "-1 days ago" (snímek
    // wf/D5/snimky/klienti-data-tel-den-cely.png); co je před člověkem,
    // říká Next step výš a poloha Today na Pending.
    var dnesek = D.den(D.dnes());
    return osaKlienta(k.id).filter(function (r) { return r.kdy <= dnesek; })
      .slice(0, STOP_STROP);
  }

  /** Osa klienta anglicky a bez osob, jedno místo pro kartu na Clients
      i Historii na Client plus. data.js píše do osy české klíče (druh
      aktivity "Hovor: text", stav nabídky "Proposal přijatá"); do vlny
      18 je tu překládala STAV_EN a s jednou osou by se do anglické karty
      vrátila čeština. Překlad drží deník (42-denik.js, anglicky()),
      bez něj řádky projdou tak, jak leží v datech. */
  function osaKlienta(id) {
    var dn = DN();
    return D.osaKlienta(id).filter(function (r) { return r.druh !== 'osoba'; })
      .map(function (r) {
        if (!dn || typeof dn.anglicky !== 'function') return r;
        var kopie = {};
        Object.keys(r).forEach(function (kl) { kopie[kl] = r[kl]; });
        kopie.co = dn.anglicky(r.co);
        return kopie;
      });
  }

  /** Řádky osy. Nejnovější stopa je nahoře a jen ona nese tečku v akcentu,
      protože to je stav, ne historie. Poslední řádek nemá čáru pod sebou:
      osa končí u nejstarší stopy, ne ve vzduchu. */
  function osaRadky(radky) {
    if (!radky.length) {
      return '<div class="q-osa-radek">' +
        '<div class="q-osa-sloupec"><i class="q-osa-bod"></i></div>' +
        '<div class="q-osa-obsah"><div class="co muted">Nothing yet</div></div></div>';
    }
    return radky.map(function (r, i) {
      return '<div class="q-osa-radek' + (i === 0 ? ' ted' : '') + '">' +
        '<div class="q-osa-sloupec"><i class="q-osa-bod"></i>' +
        (i < radky.length - 1 ? '<i class="q-osa-cara"></i>' : '') + '</div>' +
        '<div class="q-osa-obsah">' +
        '<div class="cas">' + esc(velke(D.predDny(dnuOd(r.kdy)))) + '</div>' +
        '<div class="co">' + esc(r.co) + '</div></div></div>';
    }).join('');
  }

  function osaKod(radky) {
    return '<div class="q-osa mt1">' + osaRadky(radky) + '</div>';
  }

  // ============================================================
  // PÉČE A PAUŠÁL
  //
  // Zakázka ve fázi péče drží pole pausal, nula znamená nesjednaný.
  // Podle 08-cim-nahradit-cas.md jsou dva klienti po pěti tisících
  // měsíčně 120 000 Kč jistého ročně, tedy víc než celá úspora appky.
  // Appka na tom umí pomoct jedním řádkem a víc dělat nemá: sjednat
  // paušál je obchodní rozhodnutí, ne funkce.
  // ============================================================

  /** Zakázky v péči po klientech, a k tomu, kolik jich je bez paušálu.
      Kdo je bez paušálu, rozhoduje data.js. Kdyby si to karta počítala
      sama, rozešlo by se to s tím, co do výhledu pouští pipeline(). */
  function pecePodleKlienta() {
    var bez = {};
    D.peceBezPausalu().forEach(function (z) { bez[z.id] = true; });
    var mapa = {};
    D.vPeci().forEach(function (z) {
      var r = mapa[z.klient] || (mapa[z.klient] = { pocet: 0, bez: 0, pausal: 0 });
      r.pocet++;
      if (bez[z.id]) r.bez++;
      else r.pausal += z.pausal;
    });
    return mapa;
  }

  /** Položka péče na kartě, .q-polozka z knihovny. Když paušál chybí, je
      to příležitost a vedle ní sloveso ve štítku. Když je sjednaný, řekne
      se kolik: mizející položka by po sjednání vypadala, jako by se nic
      nestalo. Sloveso má akcent, protože akcent v appce znamená akci, a je
      to jediná akce, která na zavřené kartě je. */
  function radekPece(k, r) {
    if (!r) return '';
    var co = r.bez
      ? (r.pocet > 1
          ? D.kusy(r.bez, 'job') + ' in care, no retainer'
          : 'Care without a retainer')
      : 'Retainer ' + kc(r.pausal) + ' a month';
    return '<button class="q-polozka klik pausal" data-akce="pausal" data-id="' +
      esc(k.id) + '">' +
      '<span class="telo">' + esc(co) + '</span>' +
      '<span class="akce"><span class="q-chip mala akcent">' +
      (r.bez ? 'Set' : 'Change') + '</span></span></button>';
  }

  /** Zápis paušálu. Jde přes zmen(), takže to Runway uvidí hned:
      pipeline() z paušálu skládá dvanáct měsíčních plateb dopředu. */
  function nastavPausal(id, castka) {
    D.zmen(function (d) {
      d.zakazky.forEach(function (z) { if (z.id === id) z.pausal = castka; });
    });
  }

  /** Jedno pole, protože paušál je jedno číslo. Roční částka se řekne
      v hlášce, ne na kartě: na kartě by z ní byla reklama na vlastní
      appku, v hlášce je to odpověď na to, co jsem právě udělal. */
  function zeptejSeNaPausal(z) {
    var a = A();
    if (!a || !z) return;
    var kdo = D.jmenoKlienta(z.klient) || z.nazev;
    a.dialog('Retainer, ' + kdo,
      z.pausal ? 'Now ' + kc(z.pausal) + ' a month' : 'How much a month, in Kč',
      function (text) {
        var castka = zPole(text);
        if (!castka) { rekni('A retainer needs an amount'); return; }
        nastavPausal(z.id, castka);
        Z.cvak('cedule');
        rekni(kc(castka) + ' a month, ' + kc(castka * 12) + ' a year');
      });
  }

  /** Klient může mít v péči víc zakázek. Když má jednu, neptám se která. */
  function sjednejPausal(klientId) {
    var a = A();
    var jeho = D.vPeci().filter(function (z) { return z.klient === klientId; });
    if (!a || !jeho.length) return;
    if (jeho.length === 1) { zeptejSeNaPausal(jeho[0]); return; }
    a.vyber('Which job', jeho.map(function (z) {
      return {
        nadpis: z.cislo + ' ' + z.nazev,
        pod: z.pausal ? kc(z.pausal) + ' a month' : 'no retainer',
        id: z.id
      };
    }), function (v) { zeptejSeNaPausal(D.zakazka(v.id)); });
  }

  // ============================================================
  // KARTOTÉKA
  // Krabice s kartami. Karta je .q-karta z knihovny, tedy MUI Card na
  // elevaci 1, a karet smí být kolik potřeba: pravidlo "nejvýš jeden
  // vystouplý předmět na obrazovku" zrušila doktrína 20. srpna
  // (03-design.md, tabulka zrušených pravidel), protože všechny karty
  // stojí na téže úrovni elevace.
  // ============================================================

  /* JISKRA VEDLE ČÍSLA (q-jiskra-radek, knihovna.css:4286, vzorník 97;
     tvar z Recharts 3.10.1 sparkline, kreslený rovnou do SVG, protože
     dvanáct bodů bez osy a bez popisků nepotřebuje kreslič).

     CO ŘÍKÁ. Utraceno je součet za celou dobu vztahu a sám o sobě
     neřekne, jestli klient přibývá, nebo utichl. Čára je dvanáct
     měsíců téhož součtu, jak narůstal, tedy tvar toho čísla v čase.
     Poslední bod nese tečku, protože konec čáry je dnešek a ten se
     musí dát najít okem.

     PRÁZDNÝ STAV JE ŽÁDNÁ ČÁRA. Bez aspoň jedné zaplacené faktury
     uvnitř okna je křivka vodorovná a tvrdila by, že se nestalo nic;
     jenže "nestalo se nic" a "nevím" jsou dvě různé věty. Číslo pak
     zůstane samo, což je pravda.

     Souřadnice sedí na rodinu: viewBox 120 na 18, čára mezi y 16 (dole)
     a y 3 (nahoře), tedy 2 body rezervy na tloušťku tahu 2 a na
     poloměr koncové tečky 2,5. */
  var JISKRA_MESICU = 12;

  function mesicniObrat(id) {
    var jeho = jehoZakazky(id);
    var dnes = D.zDne(D.den(D.dnes()));
    // Klíč měsíce jako "2026-09". Okno je dvanáct měsíců zpátky včetně
    // toho letošního, takže nultý sloupec je dnešek minus jedenáct.
    var klice = [];
    for (var i = JISKRA_MESICU - 1; i >= 0; i--) {
      var m = new Date(dnes.getFullYear(), dnes.getMonth() - i, 1);
      klice.push(m.getFullYear() + '-' + ('0' + (m.getMonth() + 1)).slice(-2));
    }
    var prvni = klice[0];
    var zaklad = 0;
    var vMesici = {};
    D.db.platby.forEach(function (x) {
      if (!x || !x.zaplaceno || !jeho[x.zakazka]) return;
      var k = String(x.zaplaceno).slice(0, 7);
      if (k < prvni) { zaklad += x.castka || 0; return; }
      if (klice.indexOf(k) < 0) return;
      vMesici[k] = (vMesici[k] || 0) + (x.castka || 0);
    });
    var soucet = zaklad;
    var uvnitr = 0;
    var rada = klice.map(function (k) {
      soucet += vMesici[k] || 0;
      uvnitr += vMesici[k] || 0;
      return soucet;
    });
    return { rada: rada, uvnitr: uvnitr, klice: klice };
  }

  function popiskyMesicu(klice) {
    return klice.map(function (k) {
      return D.MESICE_3[Number(k.slice(5, 7)) - 1] + ' ' + k.slice(0, 4);
    });
  }

  function jiskraKlienta(k) {
    var m = mesicniObrat(k.id);
    if (!m.uvnitr) return '';
    var min = Math.min.apply(null, m.rada);
    var max = Math.max.apply(null, m.rada);
    if (max <= min) return '';
    var kroku = m.rada.length - 1;
    var body = m.rada.map(function (v, i) {
      var x = 2 + (116 * i) / kroku;
      var y = 16 - ((v - min) / (max - min)) * 13;
      return { x: x.toFixed(0), y: y.toFixed(0) };
    });
    var d = body.map(function (b, i) {
      return (i ? 'L' : 'M') + b.x + ' ' + b.y;
    }).join(' ');
    var posledni = body[body.length - 1];
    var popisky = popiskyMesicu(m.klice);
    var popis = 'Cumulative paid income. ' + cislo(m.uvnitr) +
      ' Kč received in the last ' + JISKRA_MESICU + ' months. Units Kč, Period ' +
      popisky[0] + ' to ' + popisky[popisky.length - 1];
    return '<div class="crm-jiskra-host" data-crm-jiskra="' + esc(k.id) + '">' +
      '<svg class="q-jiskra-radek" viewBox="0 0 120 18" role="img" aria-label="' +
      esc(popis) + '">' +
      '<path d="' + d + '" />' +
      '<circle cx="' + posledni.x + '" cy="' + posledni.y + '" r="2.5" /></svg></div>';
  }

  /* Tabulka nese všech 12 kumulativních měsíčních hodnot, které malá jiskra
     neukazuje osou. Zavřený detail zpřístupní konkrétní hodnoty po otevření. */
  function kresliJiskryKlientu(el) {
    var G = window.Etalon.graf;
    if (!G || typeof G.tabulka !== 'function') return;
    [].slice.call(el.querySelectorAll('[data-crm-jiskra]')).forEach(function (host) {
      var m = mesicniObrat(host.getAttribute('data-crm-jiskra'));
      var popisky = popiskyMesicu(m.klice);
      var radky = m.rada.map(function (hodnota, i) {
        return { popis: popisky[i], hodnota: cislo(hodnota) };
      });
      G.tabulka(host, radky, { nadpis: 'Paid total by month (Kč)' });
    });
  }

  /* FILTR KARTOTÉKY JAKO ŠTÍTKY (q-filtry, knihovna.css:4105, vzorník 83).

     TŘI OTÁZKY, NA KTERÉ SE V KARTOTÉCE ODPOVÍDÁ NEJČASTĚJI: kdo
     chladne, kdo dluží a u koho běží péče. Všechny tři už krabice zná,
     jen se na ně do dneška muselo koukat po kartách; boky pod krabicí
     je vypisují po třech jménech, tohle je táž otázka položená nad
     seznamem, kde se dá i zrušit.

     ZAPNUTÉ SE SČÍTAJÍ, ne protínají. Průnik dvou stavů je v kartotéce
     o pěti kartách skoro vždycky prázdný, takže by se přepínač choval
     jako vypínač obrazovky.

     ŠTÍTEK BEZ OBSAHU SE NESÁZÍ a zapnutí, které přišlo o štítek, se
     zahazuje: mlčky zapnutý filtr bez viditelného štítku je past.
     Pod dvěma štítky se blok schová celý, není co přepínat. */
  var STAVY = [
    { klic: 'chladne', jmeno: 'Cooling',
      sedi: function (x) { return x.t.teplo < 0.5; } },
    { klic: 'dluzi', jmeno: 'Overdue',
      sedi: function (x) { return plati(x.k.id).pozde; } },
    { klic: 'pece', jmeno: 'In care',
      sedi: function (x, pece) { return !!pece[x.k.id]; } },
    // Leady, vlna 18 (C6): karty se stavem lead, tedy poptávky přijaté
    // na Radaru (D.prijmiNalez). Štítek se sází jen, když nějaký lead
    // je; nad zkušebními daty projdi.js právě jeden (pátá karta).
    { klic: 'lead', jmeno: 'Leads',
      sedi: function (x) { return x.k.stav === 'lead'; } }
  ];

  var stavFiltr = {};

  function stavyZapnute() {
    return Object.keys(stavFiltr).filter(function (k) { return stavFiltr[k]; });
  }

  function podleStavu(karty, pece) {
    var on = stavyZapnute();
    if (!on.length) return karty;
    return karty.filter(function (x) {
      return STAVY.some(function (st) {
        return stavFiltr[st.klic] && st.sedi(x, pece);
      });
    });
  }

  function kresliStavoveFiltry(el, karty, pece) {
    var blok = p(el, 'clFiltry');
    var rada = p(el, 'clFiltryRada');
    if (!blok || !rada) return;
    var pocty = {};
    STAVY.forEach(function (st) {
      pocty[st.klic] = karty.filter(function (x) { return st.sedi(x, pece); }).length;
    });
    Object.keys(stavFiltr).forEach(function (k) {
      if (!pocty[k]) delete stavFiltr[k];
    });
    var zive = STAVY.filter(function (st) { return pocty[st.klic] > 0; });
    blok.hidden = zive.length < 2;
    if (blok.hidden) {
      stavFiltr = {};
      slozeni(rada, '');
      return;
    }
    slozeni(rada, zive.map(function (st) {
      var on = !!stavFiltr[st.klic];
      return '<button class="q-chip klik' + (on ? ' akcent' : '') + '" type="button"' +
        ' data-akce="stav" data-stav="' + st.klic + '" aria-pressed="' +
        (on ? 'true' : 'false') + '">' + (on ? '<i class="tecka"></i>' : '') +
        esc(st.jmeno + ' ' + pocty[st.klic]) + '</button>';
    }).join(''));
    var kolik = stavyZapnute().length;
    var pata = p(el, 'clFiltryPata');
    if (pata) pata.hidden = kolik === 0;
    var stav = p(el, 'clFiltryStav');
    if (stav) stav.textContent = kolik ? D.kusy(kolik, 'filter') + ' on.' : '';
  }

  /** Pořadí v krabici není abeceda. Nahoře je ten, u koho ticho stojí
      nejvíc, tedy nejchladnější karta. Při stejném chladu rozhoduje obrat:
      u toho, kdo mi vydělal víc, je ticho dražší. */
  function poradiKaret() {
    var souhrny = D.souhrnyKlientu();
    var strop = souhrny.strop;
    return D.db.klienti.map(function (k) {
      var hotovy = souhrny.podleId[k.id] || { obrat: 0 };
      return { k: k, t: teplota(k, strop, souhrny), obrat: hotovy.obrat };
    }).sort(function (a, b) {
      if (a.t.teplo !== b.t.teplo) return a.t.teplo - b.t.teplo;
      return b.obrat - a.obrat;
    });
  }

  // Která karta je rozbalená. Vždycky nejvýš jedna, a drží se to v paměti
  // modulu, ne v datech: rozbalení je poloha ruky nad krabicí, ne vlastnost
  // klienta, a po zavření appky se má krabice zavřít taky. Do db by to
  // navíc přibylo jako desáté pole, které nemá co dělat v záloze ani ve
  // frontě na server.
  var rozbalena = null;

  // Kartotéka může mít stovky vztahů. Výpočty a filtry dál pracují nad celou
  // sadou, ale DOM dostává po třiceti kartách; právě počet těžkých karet,
  // vizitek a místních nabídek způsoboval největší prodlevu obrazovky.
  var KLIENTU_DAVKA = 30;
  var klientuViditelnych = KLIENTU_DAVKA;

  function resetujDavkuKlientu() { klientuViditelnych = KLIENTU_DAVKA; }

  /** Tělo rozbalené karty, .q-karta-telo z knihovny. Pořadí je přenesené
      z bývalého Detailu klienta: dvě čísla, jak platí, další krok, zakázky,
      časová osa a kontakt s tlačítkem. Tři třídy růstu, které tělo na
      obrazovce mělo, se zahodily, protože v kartě není co roztahovat:
      výšku drží obsah, ne displej.

      Platební morálka se počítá jen tady, tedy jen pro rozbalenou kartu.
      Je to průchod přes všechny faktury klienta a na zavřené kartě by se
      počítal pro každou kartu v krabici při každém překreslení, aniž by
      to bylo vidět.

      Prázdný seznam zakázek je tady jeden potlačený řádek, ne prázdný stav
      se značkou modulu: prázdno uvnitř karty odpovídá na otázku o jednom
      klientovi, ne o celé obrazovce, a kresba značky by z řádku udělala
      třetinu karty. */
  function teloKarty(k) {
    var utraceno = cislo(utratil(k.id));
    var uzke = utraceno.replace(/[^0-9]/g, '').length >= 7 ? ' uzke' : '';
    var jeho = radkyZakazek(k);
    return '<div class="q-karta-telo">' +
      '<div class="stats divided">' +
      '<div class="stat"><div class="n tab' + uzke + '">' + esc(utraceno) + '</div>' +
      jiskraKlienta(k) +
      '<span class="lbl">Spent</span></div>' +
      '<div class="stat"><div class="n tab">' + zakazkyKlienta(k.id).length + '</div>' +
      '<span class="lbl">Jobs</span></div>' +
      '</div>' +
      '<div class="hstack mt3">' + stitekPlateb(plati(k.id)) + '</div>' +
      '<div class="pair mt3"><span class="lbl">Next step</span>' +
      '<div class="txt">' + esc(dalsiKrok(k)) + '</div></div>' +
      '<span class="lbl mt3">Jobs</span>' +
      // Řádky jsou 44 bodů, ne hustých 36: každý vede na zakázku, takže je
      // to cíl dotyku a ten má podle doktríny (03-design.md, Přístupnost
      // bod 9) 44 bodů.
      '<div class="list">' +
      (jeho.length
        ? jeho.map(function (r) { return r.kod; }).join('')
        : radek('<span class="muted">No jobs yet</span>', '')) +
      '</div>' +
      '<span class="lbl mt3">What happened</span>' +
      osaKod(stopy(k)) +
      // Diary a People kreslí deník (42-denik.js, vlna 18, C6); bez něj
      // je karta taková, jaká byla do vlny 18.
      (DN() ? DN().telo(k) : '') +
      '<div class="hstack between mt3">' +
      '<a class="kontaktni" data-akce="kontakt" data-id="' + esc(k.id) + '"' +
      (function () { var m = mailtoPro(k.kontakt);
        return m ? ' href="' + esc(m) + '"' : ''; })() +
      '<span class="lbl">Write</span>' +
      '<span class="adresa">' + esc(k.kontakt || 'Add a contact') + '</span></a>' +
      '<button class="q-btn tichy" data-akce="slib" data-id="' + esc(k.id) + '">Promise</button>' +
      '</div>' +
      // Sklopná krytka nad spínačem odešla s metaforou přístroje
      // (03-design.md, tabulka Co se stalo se starými předměty). Nevratná
      // akce se teď ptá ve vysunuté ploše, viz smazKlienta().
      '<div class="hstack mt3">' +
      '<button class="q-btn obrys pozor" data-akce="smazKlienta" data-id="' +
      esc(k.id) + '">Delete card</button></div>' +
      '</div>';
  }

  /* PRUH VZTAHU JE TICHÝ, AKCENT NESE JEN ODCHYLKA, 2. září, opravář
     dráhy obchod (vkus S3: jediný akcent, sytost pod 80 procent;
     stavové barvy jsou stavy, ne druhý akcent).

     PROČ. Teplo je 100 minus dny od kontaktu krát 100 lomeno 90, takže
     u kartotéky, se kterou se pracuje, vyjde všem skoro stovka a tři
     pruhy pod třemi kartami jsou tři stejně dlouhé čáry. Naměřeno na
     sestavené appce, 402 na 874, Den, kůže plochy: pruhy 346, 344
     a 346 bodů z 346 možných, tedy rozdíl 0,6 procenta, a všechny tři
     v plném akcentu přes celou šířku karty. Byla to nejsytější věc na
     obrazovce a nesla nejmíň informace ze všech.

     PO ZÁSAHU. Naplněný díl jede v tiché tuši --ink-3 (tedy v barvě
     popisku, ne akcentu) a barvu dostane jen ten pruh, který se od
     ostatních liší: --varovani, když je klient aspoň o 15 bodů tepla
     pod průměrem kartotéky, a --pozor, když už je studený (teplo 0,
     tedy přes 90 dnů bez kontaktu). Ze tří sytých pruhů zůstává nula
     v běžném dni a jeden v tom dni, kdy je co říct.

     Barva jde třídou z knihovny (.q-pruh.varovani, .q-pruh.pozor,
     knihovna.css:1433), ticho vlastností background-color, ne zkratkou
     background: kůže plochy dopisuje dílu lesk background-image
     var(--sk-lesk-barva) (knihovna.css:3429) a zkratka by ho smazala,
     takže by tichý pruh v Surface ztratil materiál. */
  var ODCHYLKA_TEPLA = 0.15;

  function pruhVztahu(t, prumer) {
    var teplo = Math.max(0, Math.min(1, t.teplo));
    var trida = '';
    if (teplo <= 0) trida = ' pozor';
    else if (typeof prumer === 'number' && teplo < prumer - ODCHYLKA_TEPLA) trida = ' varovani';
    var ton = trida ? '' : ';background-color:var(--ink-3)';
    return '<div class="q-pruh vztah' + trida + '" role="img" aria-label="' +
      esc(popisTepla(t)) + '">' +
      '<i class="dil" style="--hodnota:' + (teplo * 100).toFixed(1) + '%' + ton + '"></i>' +
      '</div>';
  }

  /** Karta klienta. Čtyři součástky z knihovny a nic vlastního: karta
      (.q-karta), osoba s medailonkem (.q-osoba), štítek tepla (.q-chip)
      a pruh (.q-pruh). Do 20. srpna si tenhle modul kreslil vlastní
      kartu vytlačenou do papíru a vlastní teploměr s baňkou; zapuštění
      i metafora přístroje 20. srpna skončily (03-design.md). */
  function karta(x, pece, prumer) {
    var k = x.k;
    var kde = k.mesto ? ', ' + k.mesto : '';
    var pausal = radekPece(k, pece);
    var otevrena = k.id === rozbalena;
    var puvod = esc(velke(slovem(ODKUD_EN, k.odkud) || 'unknown source') + kde);
    return '<div class="q-karta karta' + (pausal ? ' pece' : '') +
      (otevrena ? ' otevrena' : '') +
      '" data-akce="rozbal" data-id="' + esc(k.id) + '"' +
      ' aria-expanded="' + (otevrena ? 'true' : 'false') + '" data-kontext>' +
      '<div class="q-karta-hlava">' +
      '<span class="q-osoba">' +
      '<span class="q-avatar">' + esc(iniciala(k.jmeno)) + '</span>' +
      '<span class="telo"><span class="jmeno">' +
      '<button class="q-vizitka-spoust" type="button" data-karta="#vizitka-' +
      esc(k.id) + '">' + esc(k.jmeno) + '</button></span>' +
      '<span class="popis">' + puvod + '</span></span></span>' +
      stitekTepla(x.t) +
      '</div>' +
      vizitkaKlienta(k, x, puvod) + mistniNabidkaKarty(k) +
      pruhVztahu(x.t, prumer) + (otevrena ? teloKarty(k) : '') + pausal +
      '<div class="crm-card-actions"><button class="neu-btn" type="button" data-go="klient-plus" data-id="' + esc(k.id) + '">Open workspace</button></div></div>';
  }

  /* VIZITKA POD JMÉNEM (q-vizitka, knihovna.css:2735, vzorník 32 a 33;
     přepis @radix-ui/react-hover-card 1.1.23, chování v soucastky.js
     pod značkou data-karta).

     PROČ. Tři údaje o klientovi, tedy odkud přišel, kolik u mě nechal
     a kdy naposled něco bylo, se do dneška daly zjistit jedině
     rozbalením celé karty. Rozbalená je vždycky nejvýš jedna, takže
     porovnat dva klienty znamenalo dvě ťuknutí a dvě zavření. Vizitka
     to vrátí najetím a nezabere v krabici ani bod.

     OBSAH JE ŽIVÝ, ne ukázka: táž čísla, jaká stojí v těle karty
     (utratil, zakazkyKlienta, teplota, dalsiKrok), takže se vizitka
     s kartou nemůže rozejít. Šablona leží skrytá uvnitř karty a živou
     kopii nad stránku dělá soucastky.js klonem.

     PRÁZDNÝ STAV. Klient bez zaplacené faktury a bez zakázky nemá co
     do prostřední věty dát, tak se místo čísel píše, co se s tím dá
     udělat; prázdná karta bez věty by byla vizitka o ničem. */
  function vizitkaKlienta(k, x, puvod) {
    var obrat = utratil(k.id);
    var kolik = zakazkyKlienta(k.id).length;
    var telo = (obrat || kolik)
      ? cislo(obrat) + ' Kč paid over ' + D.kusy(kolik, 'job') +
        '. Last contact ' + D.predDny(x.t.dnu) + '.'
      : 'Nothing invoiced yet. The first job starts the history.';
    return '<div class="q-vizitka" id="vizitka-' + esc(k.id) + '" hidden>' +
      '<span class="q-osoba"><span class="q-avatar mala">' +
      esc(iniciala(k.jmeno)) + '</span>' +
      '<span class="telo"><span class="jmeno">' + esc(k.jmeno) + '</span>' +
      '<span class="popis">' + puvod + '</span></span></span>' +
      '<div class="telo">' + esc(telo) + '</div>' +
      '<div class="pata">' + esc('Next step \u00b7 ' + dalsiKrok(k)) + '</div>' +
      '</div>';
  }

  /* MÍSTNÍ NABÍDKA NA KARTĚ (q-kontext, knihovna.css:4038, vzorník 77;
     @radix-ui/react-context-menu 2.2.17, značka data-kontext, dlouhý
     stisk jede přes P.drzeni v soucastky.js).

     Pravé tlačítko na stole a dlouhý stisk na telefonu byly nad
     kartotékou hluché. Tři úkony v nabídce jsou tytéž, které má
     rozbalená karta v patě, jen bez rozbalování: slib volá touž
     funkci jako tlačítko Promise, nová zakázka jde přes veřejný vstup
     Etalon.formular.novaZakazka (tedy tutéž cestou jako přijatá
     nabídka) a smazání se pořád ptá ve vysunuté ploše, gesto nic
     nemaže samo. */
  function mistniNabidkaKarty(k) {
    return '<div class="q-nabidka q-kontext" role="menu" aria-label="' +
      esc(k.jmeno + ' actions') + '" data-putovni="svisle"' +
      ' data-putovni-prvek=".q-nabidka-polozka" hidden>' +
      '<button class="q-nabidka-polozka" type="button" role="menuitem"' +
      ' data-akce="mistniSlib" data-id="' + esc(k.id) + '">Promise something</button>' +
      '<button class="q-nabidka-polozka" type="button" role="menuitem"' +
      ' data-akce="mistniNova" data-id="' + esc(k.id) + '">New job for this client</button>' +
      '<hr class="q-delitko">' +
      '<button class="q-nabidka-polozka pozor" type="button" role="menuitem"' +
      ' data-akce="mistniSmaz" data-id="' + esc(k.id) + '">Delete card</button>' +
      '</div>';
  }

  /** Rozbalení a zabalení. Rozbalená je vždycky nejvýš jedna karta: dvě
      pod sebou dají v rámečku galerie přes osm set bodů obsahu na plochu
      vysokou pět set a člověk ztratí přehled, ve které kartě zrovna čte. */
  function rozbal(id) {
    rozbalena = rozbalena === id ? null : id;
    Z.cvak(rozbalena ? 'kov' : 'guma');
    projev();
  }

  // Odkud klienti chodí. Krátký seznam schválně: po roce je z něj jediné
  // číslo, které řekne, kam má smysl dávat energii, a to jde přečíst jen
  // tehdy, když se stejná věc pokaždé jmenuje stejně.
  var ODKUD = ['doporučení', 'formulář na webu', 'osobně', 'LinkedIn', 'jinak'];

  /** Nová karta ve dvou krocích. Jméno a odkud přišel, nic víc: IČO a sídlo
      doplní ARES, až bude, a bez nich karta funguje. Karta vzniká hned po
      jménu, takže se zavřením druhého kroku nic neztratí.

      Po založení se rovnou otevře, protože nová karta je v krabici ta
      nejteplejší, tedy úplně dole, a hledat ji po založení očima by byla
      přesně ta otrava, na které osobní nástroje umírají. */
  function novaKarta() {
    var a = A();
    if (!a) return;
    a.dialog('New client', 'Company name', function (text) {
      var jmeno = veta(text, 60);
      if (!jmeno) { rekni('A card needs a name'); return; }
      var id = novyKlient(jmeno, 'ručně');
      Z.cvak('cedule');
      // Karta se otevře na místě, ne na jiné obrazovce: detail se do
      // kartotéky sloučil. Nová karta je v krabici ta nejteplejší, tedy
      // úplně dole, a hledat ji po založení očima by byla přesně ta
      // otrava, na které osobní nástroje umírají.
      rozbalena = id;
      projev();
      a.vyber('Where from', ODKUD.map(function (o) {
        return { nadpis: velke(slovem(ODKUD_EN, o)), odkud: o };
      }), function (v) {
        upravKlienta(id, 'odkud', v.odkud);
        Z.cvak('kov');
      });
    });
  }

  // ============================================================
  // BOKY KARTOTÉKY
  //
  // Krabice s kartami bere celou desku, tedy všechny sloupce. Vedle ní
  // by nic nestálo, takže boky stojí pod ní a odpovídají na tři otázky,
  // na které se v mřížce karet nedá koukat naráz (docs/20-upgrade.md,
  // rozhodnutí 1: na 1920 nesmí zůstat prázdný sloupec).
  //
  //   Attention  u koho ticho stojí nejvíc
  //   Revenue    kdo mi vydělal
  //   Care       kde leží jistý měsíční příjem
  //
  // Nic se tu nepočítá podruhé. Jsou to tytéž funkce, ze kterých se
  // skládá pořadí karet nad tím, jen přečtené z druhé strany.
  // ============================================================

  // Kolik jmen se do dráhy o 270 bodech vejde, aniž by z boku byl druhý
  // seznam. Tři jsou tolik, kolik unese jeden pohled.
  var BOK_STROP = 3;

  function radkyBoku(polozky, prazdneSlovo) {
    if (!polozky.length) {
      return radek('<span class="muted">' + esc(prazdneSlovo) + '</span>', '');
    }
    return polozky.slice(0, BOK_STROP).map(function (x) {
      return radek(esc(x.k), x.tab
        ? '<span class="tab">' + esc(x.v) + '</span>'
        : '<span class="muted">' + esc(x.v) + '</span>');
    }).join('');
  }

  /** U koho ticho stojí nejvíc. Pořadí je stejné jako v krabici, takže
      bok neříká nic jiného než karty, jen to zkrátí na tři jména. */
  function bokPozor(karty) {
    return radkyBoku(karty.filter(function (x) { return x.t.teplo < 0.5; })
      .map(function (x) {
        return { k: x.k.jmeno, v: D.predDny(x.t.dnu), tab: false };
      }), 'Nobody is cooling');
  }

  /** Kdo vydělal. Zaplacené faktury, ne ceny zakázek: cena je dohoda,
      zaplaceno je fakt, a je to totéž číslo, které stojí na kartě. */
  function bokObrat(karty) {
    return radkyBoku(karty.slice().sort(function (a, b) { return b.obrat - a.obrat; })
      .filter(function (x) { return x.obrat > 0; })
      .map(function (x) {
        return { k: x.k.jmeno, v: cislo(x.obrat), tab: true };
      }), 'Nothing paid yet');
  }

  /** Péče a paušály. Kolik zakázek se hlídá, kolik z nich nemá sjednaný
      paušál a co je z toho jistého měsíčně. Poslední číslo je ta
      příležitost, kvůli které řádek péče na kartě vůbec je. */
  function bokPece() {
    var vsechny = D.vPeci();
    var bez = D.peceBezPausalu().length;
    var mesicne = vsechny.reduce(function (a, z) { return a + (z.pausal || 0); }, 0);
    return radek('In care', '<span class="tab">' + vsechny.length + '</span>') +
      radek('No retainer', '<span class="tab">' + bez + '</span>') +
      radek('Monthly', '<span class="tab">' + cislo(mesicne) + '</span>');
  }

  /** Komu se má volat kvůli penězům.

      PROČ TO STOJÍ V KARTOTÉCE A NE V CASH. Cash zná jedno číslo, tedy
      kolik je po lhůtě celkem (D.penize().poSplatnosti), a to je pravda
      o účtu. Vymáhá se ale u lidí, ne u čísla, a jméno k té částce se do
      dneška dalo zjistit jedině tak, že se otevřela karta klienta po
      kartě a v každé se přečetl řádek Of that overdue. U pěti karet je
      to pět otevření kvůli jednomu telefonátu.

      CO JE PO LHŮTĚ. Faktura vystavená, nezaplacená a se splatností před
      dneškem. Je to táž podmínka, jakou počítá D.penize(), a součtový
      řádek si odtamtud to číslo rovnou bere, aby v appce zůstala jediná
      definice zpoždění: kdyby se sem opsala, rozejde se s Cash v den,
      kdy někdo jednu ze dvou opraví.

      ŘADÍ SE PODLE DNÍ, NE PODLE ČÁSTKY. Nejstarší dluh je ten, který se
      nejhůř vymáhá, a to je informace, kterou částka nenese: deset tisíc
      po týdnu je jiná práce než deset tisíc po půl roce.

      ŘÁDEK VEDE NA KARTU KLIENTA, tedy tam, kde je e-mail a historie.
      Bez toho by to byl seznam ke koukání, ne k práci. */
  function bokPoLhute() {
    var komu = {};
    D.db.zakazky.forEach(function (z) { komu[z.id] = z.klient || ''; });

    var dluhy = {};
    D.db.platby.forEach(function (x) {
      if (!x || x.zaplaceno || !x.vystaveno || !x.splatnost) return;
      var opozdeni = Math.round((D.dnes() - D.zDne(x.splatnost)) / D.DEN);
      if (opozdeni <= 0) return;
      var id = komu[x.zakazka] || '';
      if (!dluhy[id]) dluhy[id] = { id: id, castka: 0, dnu: 0 };
      dluhy[id].castka += x.castka || 0;
      if (opozdeni > dluhy[id].dnu) dluhy[id].dnu = opozdeni;
    });

    var seznam = Object.keys(dluhy).map(function (id) { return dluhy[id]; })
      .sort(function (a, b) { return b.dnu - a.dnu; });
    if (!seznam.length) return radek('<span class="muted">Nobody is late</span>', '');

    var kod = seznam.slice(0, BOK_STROP).map(function (x) {
      // Faktura po smazané kartě klienta zůstává v datech s prázdným
      // klientem (viz provedSmazani výš). Beze jména by to byl řádek,
      // který nikam nevede, tak se pojmenuje tím, co o něm platí.
      var k = x.id ? D.klient(x.id) : null;
      var jmeno = k ? kratce(k.jmeno) : 'No client';
      return radek(esc(jmeno + ', ' + D.dnu(x.dnu)),
        '<span class="tab">' + cislo(x.castka) + '</span>',
        k ? ' data-go="klient" data-id="' + esc(k.id) + '"' : '');
    }).join('');

    // Součet je z Cash, ne odsud, viz hlavička. Když se jména nevešla
    // všechna, řekne to popisek: jinak by součet vypadal jako chyba
    // sčítání tří řádků nad ním.
    var celkem = D.penize().poSplatnosti;
    var popis = seznam.length > BOK_STROP
      ? 'Overdue total, ' + D.kusy(seznam.length, 'client')
      : 'Overdue total';
    return kod + radek(esc(popis), '<span class="tab">' + cislo(celkem) + '</span>');
  }

  /** Kolik znaků jména se vejde do hodnoty vpravo. Delší se ustřihne
      výpustkou, stejně jako nadpis nálezu v boku Radaru: zalomený řádek
      by z hodnoty udělal druhý sloupec. */
  var JMENO_STROP = 16;

  function kratce(text) {
    var t = String(text || '');
    return t.length > JMENO_STROP ? t.slice(0, JMENO_STROP - 1).trim() + '\u2026' : t;
  }

  /** Součty celé kartotéky, čtvrtý bok pod krabicí. Krabice odpovídá na
      otázku "u koho ticho stojí nejvíc", tady na tu základní: jak je
      knihovna velká, kolik za celou dobu zaplatila a kdo přišel naposled.
      Obrat je tentýž součet, který řadí bok Revenue; poslední karta se
      čte z data prvního setkání, které si appka píše sama (novyKlient). */
  function bokSoucty(karty) {
    var celkem = karty.reduce(function (a, x) { return a + x.obrat; }, 0);
    var novy = null;
    D.db.klienti.forEach(function (k) {
      if (!novy || String(k.prvni || '') > String(novy.prvni || '')) novy = k;
    });
    var kdy = novy && novy.prvni
      ? ', ' + velke(D.predDny(dnuOd(novy.prvni))) : '';
    return radkyBoku([
      { k: 'Clients', v: String(karty.length), tab: true },
      { k: 'Total paid', v: cislo(celkem), tab: true },
      { k: 'Newest card', v: novy ? kratce(novy.jmeno) + kdy : '', tab: false }
    ], 'No cards yet');
  }

  /** Karta klienta v péči do kolotoče (Kokonut UI carousel-cards.tsx
      1.0.0). Kus má pevných 240 bodů z kokonut.css, takže se sem píše
      jen obsah: jméno, kolik zakázek se hlídá a co z toho měsíčně
      chodí. Karta vede na kartu klienta přes data-go, tedy obsluhou
      rámu, ne odsud. */
  function kusPece(k, r) {
    var pausal = r.pausal
      ? '<span class="tab">' + cislo(r.pausal) + '</span>'
      : '<span class="muted">no retainer</span>';
    return '<div class="q-kolotoc-kus">' +
      '<div class="q-karta" data-go="klient" data-id="' + esc(k.id) + '">' +
      '<div class="q-karta-hlava"><span class="q-osoba">' +
      '<span class="q-avatar mala">' + esc(iniciala(k.jmeno)) + '</span>' +
      '<span class="telo"><span class="jmeno">' + esc(kratce(k.jmeno)) + '</span>' +
      '<span class="popis">' + D.kusy(r.pocet, 'job') + ' in care</span>' +
      '</span></span></div>' +
      '<div class="q-karta-telo"><div class="list tight">' +
      radek('Monthly', pausal) +
      (r.bez ? radek('No retainer', '<span class="tab">' + r.bez + '</span>') : '') +
      '</div></div></div></div>';
  }

  /** Pás kolotoče péče. Bok se schová celý, když v péči nikdo není:
      prázdný pás se dvěma šipkami je ovladač bez obsahu (vkus H4,
      prázdno je stav, ne prázdná součástka). */
  function kolotocPece(el) {
    var mapa = pecePodleKlienta();
    var ids = Object.keys(mapa);
    var blok = p(el, 'clPeceBlok');
    if (blok) blok.hidden = !ids.length;
    if (!ids.length) return;
    var kod = ids.map(function (id) {
      var k = D.klient(id);
      return k ? kusPece(k, mapa[id]) : '';
    }).join('');
    slozeni(p(el, 'clPece'), kod);
  }

  /** Rozptyl kartotéky (bklit scatter-chart.tsx, @bklitui/ui 0.0.0).
      Osa x je stáří vztahu ve dnech od prvního setkání, osa y peníze,
      které klient opravdu zaplatil, poloměr roste s počtem zakázek
      (3 az 8 bodů, aby prst měl na co mířit) a barvu nese teplota
      vztahu, tedy táž stupnice jako štítek na kartě.

      Klient bez data prvního setkání se nekreslí: bod bez osy x by
      musel stát v nule, tedy tvrdit, že vztah začal dnes. */
  function bodyKartoteky(karty) {
    return karty.map(function (x) {
      var dnu = x.k.prvni ? Math.max(0, dnuOd(x.k.prvni)) : -1;
      if (dnu < 0) return null;
      var kolik = zakazkyKlienta(x.k.id).length;
      return {
        x: dnu,
        y: x.obrat,
        r: Math.max(3, Math.min(8, 3 + kolik)),
        id: x.k.id,
        stav: x.t.teplo <= 0 ? 'pozor' : (x.t.teplo < 0.5 ? 'varovani' : ''),
        nadpis: kratce(x.k.jmeno)
      };
    }).filter(function (b) { return !!b; });
  }

  function rozptylSouctu(el, karty) {
    var host = p(el, 'clSoucty');
    if (!host) return;
    var body = bodyKartoteky(karty);
    if (body.length >= 2 && kresba(host, 'rozptyl', { body: body }, {
      osaX: 'Days since the first job', jmenoX: 'Days', jmenoY: 'Paid'
    })) return;
    // Záloha: jeden bod není mrak a bez kresby je to seznam. Příznaky
    // po kresbě se musí smazat, jinak by navěšení příště sáhlo do
    // prázdna a hostitel by zůstal bílý.
    host.removeAttribute('data-kresba');
    host.removeAttribute('data-kresba-hotovo');
    delete host.dataset.otisk;
    delete host.dataset.slozeno;
    host.classList.remove('graf-host');
    host.className = 'list tight';
    slozeni(host, bokSoucty(karty));
  }

  /* PŘESKLÁDÁNÍ PO ŠTÍTKU (motion.dev/docs/react-layout-animations,
     Motion 12.23; P.prerovnej v pohyb.js). Zapnutý štítek mění délku
     krabice; karta, která zůstala, dojede na nové místo a jen ta, co
     přibyla, přijede. Bez pohyb.js se prostě překreslí, jako dřív. */
  function prerovnejKartoteku(el) {
    var host = p(el, 'seznam');
    if (!host || typeof P.prerovnej !== 'function') { projev(); return; }
    P.prerovnej([host], projev, { rodina: 'plachta', jenPoloha: true });
  }

  /** Úkony místní nabídky nad kartou. Všechny tři už v appce jsou, tady
      se jen pouštějí z druhého místa a bez rozbalování karty. Karta,
      která mezitím zmizela, neudělá nic. */
  function mistniUkonKarty(akce, id) {
    var k = D.klient(id);
    if (!k) return;
    if (akce === 'mistniSlib') { zeptejSeNaSlib(k.id, k.jmeno); return; }
    if (akce === 'mistniSmaz') { smazKlienta(k.id); return; }
    if (akce === 'mistniNova') {
      // Veřejný vstup do formuláře, tedy tatáž cesta, jakou jde přijatá
      // nabídka. Nic se nezakládá, zakládá pořád jenom Create.
      var F = window.Etalon.formular;
      if (!F || typeof F.novaZakazka !== 'function') return;
      Z.cvak('kov');
      F.novaZakazka({ popis: k.jmeno, klient: k.jmeno });
    }
  }

  O.klienti = {
    sestav: function (el) {
      el.addEventListener('input', function (e) {
        if (!e.target.matches('[data-crm-search]')) return;
        el.dataset.crmSearch = e.target.value.trim().toLowerCase();
        resetujDavkuKlientu();
        O.klienti.kresli(el);
      });
      el.addEventListener('click', function (e) {
        // DENÍK V KARTĚ (42-denik.js, vlna 18, C6). Formulář, volič druhu
        // a odkazy na lidi leží uvnitř karty, která se ťuknutím zavírá;
        // ťuknutí do nich vyřizuje deník a karta se pod prstem nezavře.
        var dn = DN();
        if (dn && e.target.closest && dn.obsluz(e)) return;
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        var akce = b.dataset.akce;
        // MÍSTNÍ NABÍDKA. Položka leží uvnitř karty, která se rozbaluje,
        // takže se ťuknutí musí zastavit tady: bez toho by se karta pod
        // otevřenou nabídkou zavřela nebo otevřela.
        if (akce.indexOf('mistni') === 0) {
          e.stopPropagation();
          mistniUkonKarty(akce, b.dataset.id);
          return;
        }
        // Štítek stavu. Přepíná se v modulu, ne značkou data-prepinac:
        // aria-pressed sází kresliStavoveFiltry podle stavu a dvojí
        // přepínání téhož atributu by se rozešlo při prvním překreslení.
        if (akce === 'stav') {
          var klic = b.dataset.stav;
          if (stavFiltr[klic]) delete stavFiltr[klic]; else stavFiltr[klic] = true;
          resetujDavkuKlientu();
          Z.cvak('kov');
          prerovnejKartoteku(el);
          return;
        }
        if (akce === 'stavVse') {
          stavFiltr = {};
          resetujDavkuKlientu();
          Z.cvak('guma');
          prerovnejKartoteku(el);
          return;
        }
        if (akce === 'filtrVypni') {
          // Karta tu neni, jen je schovana, takze se krabice plni zpet.
          // Vypne se hledani i stitky stavu, at to zustalo stejne bez
          // ohledu na to, ktery filtr zrovna schovava. Kresli se rovnou:
          // preskladani v prazdnem seznamu neni po com klouzat.
          var hledani = el.querySelector('[data-crm-search]');
          if (hledani) hledani.value = '';
          delete el.dataset.crmSearch;
          stavFiltr = {};
          resetujDavkuKlientu();
          Z.cvak('guma');
          O.klienti.kresli(el);
          return;
        }
        if (akce === 'viceKlientu') {
          klientuViditelnych += KLIENTU_DAVKA;
          Z.cvak('guma');
          O.klienti.kresli(el);
          return;
        }
        if (akce === 'novy') { novaKarta(); return; }
        if (akce === 'crmPipeline') { A().jdi('pipeline'); return; }
        if (akce === 'pausal') {
          // Řádek péče leží uvnitř karty, která se rozbaluje. Bez zastavení
          // by jedno ťuknutí otevřelo dialog a pod ním rozbalilo kartu.
          e.stopPropagation();
          sjednejPausal(b.dataset.id);
          return;
        }
        // Úkony uvnitř rozbalené karty. Vyhrává vnitřní cíl: closest vrátí
        // ten bližší, takže se ťuknutím na Slíbit ani na kontakt karta
        // nezavře.
        if (akce === 'slib') {
          var k = D.klient(b.dataset.id);
          if (k) zeptejSeNaSlib(k.id, k.jmeno);
          return;
        }
        if (akce === 'kontakt') {
          // Bez adresy nemá odkaz kam vést, tak se z něj stane pozvánka
          // ji doplnit. Prázdné pole je práce, ne stav, kterým se dá projít.
          if (!b.getAttribute('href')) { e.preventDefault(); dopisKontakt(b.dataset.id); }
          return;
        }
        if (akce === 'smazKlienta') { smazKlienta(b.dataset.id); return; }
        if (akce !== 'rozbal') return;
        // Uvnitř rozbalené karty stojí řádky zakázek. Ty obsluhuje rám
        // appky, ne tenhle modul, takže na nich closest žádné bližší
        // data-akce nenajde a dosáhl by až na kartu samotnou. Ťuknutí do
        // zakázky kartu zavřít nesmí. Sklopná krytka tady stála do
        // 20. srpna a odešla s metaforou přístroje; mazání se teď ptá
        // vysunutou plochou a nese vlastní data-akce, takže na ně closest
        // sedne dřív.
        if (e.target.closest('[data-go]')) return;
        rozbal(b.dataset.id);
      });
    },

    kresli: function (el) {
      var karty = poradiKaret();
      var pece = pecePodleKlienta();
      pisCislo(el, 'pocet', String(karty.length));
      // První kartu vytváří prázdný stav; v hlavičce se akce vrátí, až
      // existuje seznam a člověk může přidat dalšího klienta.
      var tlacitkoNovy = p(el, 'klientNovy');
      if (tlacitkoNovy) tlacitkoNovy.hidden = karty.length === 0;
      // Průměrné teplo kartotéky. Podle něj se pozná ODCHYLKA, tedy ten
      // jediný pruh, který má mít barvu; bez průměru by se barvilo podle
      // pevného prahu a v zanedbané kartotéce by svítily všechny.
      var prumerTepla = karty.length
        ? karty.reduce(function (a, x) { return a + Math.max(0, Math.min(1, x.t.teplo)); }, 0) / karty.length
        : 0;
      // Kartotéka se řadí podle chladu, takže se pořadí mění samo od sebe,
      // jak dny běží. Karta proto na nové místo dojede, nepřeskočí: je to
      // krabice s kartami, a v té se karta přendá rukou.
      kresliStavoveFiltry(el, karty, pece);
      var vybrane = podleStavu(karty, pece);
      var dotaz = el.dataset.crmSearch || '';
      if (dotaz) vybrane = vybrane.filter(function (x) {
        return [x.k.jmeno, x.k.mail, x.k.tel, x.k.web, x.k.stitky, x.k.mesto].join(' ').toLowerCase().indexOf(dotaz) >= 0;
      });
      var zuzeno = vybrane.length !== karty.length;
      var zobrazene = vybrane.slice(0, klientuViditelnych);
      // Nově založená nebo právě otevřená karta musí zůstat na očích, i když
      // ji pořadí podle tepla posadí za první dávku. Pořád kreslíme nejvýš 30,
      // pouze poslední kus dávky dočasně nahradí karta, se kterou se pracuje.
      if (rozbalena && !zobrazene.some(function (x) { return x.k.id === rozbalena; })) {
        var otevrena = vybrane.find(function (x) { return x.k.id === rozbalena; });
        if (otevrena) {
          if (zobrazene.length >= klientuViditelnych) zobrazene.pop();
          zobrazene.unshift(otevrena);
        }
      }
      seznam(p(el, 'seznam'), zobrazene.map(function (x) {
        return { klic: x.k.id, kod: karta(x, pece[x.k.id], prumerTepla) };
      }), zuzeno
        // Filtr neni zaznam, ktery chybi, a karta se nedoplni, jen
        // vraci do krabice. Ve sestavene appce krabici vyprrazdnuje
        // hledani (data-crm-search); stitky stavu nesou jen stavFiltr
        // a radek pro ne v zadnem fragmentu neni, takze veta mluvi o
        // hledani a tlacitko vypne oboji, at se to nemeni.
        ? prazdno('Nobody matches',
                  'The search above hides every card. Clear it and they come back.',
                  'klienti', 'briefcase',
                  vPrazdne('<button class="q-btn tichy" type="button" ' +
                    'data-akce="filtrVypni">Clear search</button>'))
        : prazdno(
            'No clients yet',
            'A card comes with the first job, or one is written here.',
            'klienti', 'briefcase',
            vPrazdne('<button class="q-btn tichy" type="button" ' +
              'data-akce="novy">New client</button>')));

      kresliJiskryKlientu(el);

      var vice = p(el, 'clVice');
      var zbyva = Math.max(0, vybrane.length - zobrazene.length);
      if (vice) vice.hidden = zbyva === 0;
      pis(el, 'clViceStav', zbyva
        ? 'Showing ' + zobrazene.length + ' of ' + vybrane.length + ' clients'
        : '');

      var vizualizace = function () {
        slozeni(p(el, 'clPoLhute'), bokPoLhute());
        slozeni(p(el, 'clPozor'), bokPozor(karty));
        slozeni(p(el, 'clObrat'), bokObrat(karty));
        slozeni(p(el, 'crmFronta'), frontaSouhrnKod());
        kolotocPece(el);
        rozptylSouctu(el, karty);
        kresliSegmentDonut(el, karty);
      };
      // Velká dávka nejprve vykreslí karty; drahé grafy nesmí blokovat
      // první použitelný seznam. U běžné velikosti zůstává vykreslení sync.
      if (karty.length > 300 && typeof requestAnimationFrame === 'function') requestAnimationFrame(vizualizace);
      else vizualizace();

      // Karty dosednou po sobě jen při vstupu na obrazovku. Při aktualizaci
      // se hýbe ta, které se úkon týkal, ne celá krabice.
      priPrichodu(el, function () { P.lamely(p(el, 'seznam')); });
    }
  };

  // ============================================================
  // KARTA KLIENTA
  // Odpověď na jednu otázku: mám se ozvat, a s čím.
  // ============================================================

  function klientVDetailu() { return D.klient(argument()); }

  /** Další krok. Slib s nejbližším termínem má přednost před krokem
      zakázky: slib je závazek vůči člověku, krok je poznámka pro mě. */
  function dalsiKrok(k) {
    var jeho = D.db.sliby.filter(function (s) {
      return !s.splneno && s.komu === k.id && s.termin;
    }).sort(function (a, b) { return a.termin < b.termin ? -1 : 1; });
    if (jeho.length) return veta(jeho[0].text) + ', ' + D.zbyva(jeho[0].termin);

    var prace = zakazkyKlienta(k.id).filter(function (z) {
      return z.faze < 6 && z.dalsiKrok;
    });
    if (prace.length) return prace[0].dalsiKrok;
    return 'Nothing pending. Call before it cools.';
  }

  // Delší seznam se nekrátí písmem, ale počtem řádků. Zbytek se sečte do
  // jednoho řádku, aby karta zůstala kartou a ne výpisem.
  var ZAKAZEK_STROP = 5;

  /** Zakázky klienta jako řádky s klíčem. Klíč nese i souhrnný řádek na
      konci, aby se při zapsané zakázce nepohnul jako přírůstek: přibyla
      zakázka nad ním, ne on. */
  function radkyZakazek(k) {
    var jeho = zakazkyKlienta(k.id).slice().sort(function (a, b) {
      return b.cislo.localeCompare(a.cislo);
    });
    var out = jeho.slice(0, ZAKAZEK_STROP).map(function (z) {
      // U čerstvé poptávky cena ještě není, a po škrtu hodin ji nemá ani
      // bývalá hodinovka, které se nedalo z čeho dopočítat. Místo nuly,
      // která by vypadala jako práce zadarmo, stojí fáze.
      var hodnota = z.cena
        ? '<span class="tab">' + cislo(z.cena) + '</span>'
        : '<span class="muted">' + esc(D.FAZE[z.faze]) + '</span>';
      return {
        klic: z.id,
        kod: radek(esc(z.cislo + ' ' + z.nazev), hodnota,
                   ' data-go="zakazka" data-id="' + esc(z.id) + '"')
      };
    });
    if (jeho.length > ZAKAZEK_STROP) {
      out.push({
        klic: 'dalsi',
        kod: radek('<span class="muted">and more</span>',
                   '<span class="muted">' + (jeho.length - ZAKAZEK_STROP) + '</span>')
      });
    }
    return out;
  }

  /** Kontakt. Bez adresy nemá odkaz kam vést, tak se z něj stane pozvánka
      ji doplnit. Prázdné pole je práce, ne stav, kterým se dá projít. */
  function kresliKontakt(el, k) {
    var odkaz = p(el, 'mail');
    pis(el, 'adresa', k.kontakt || 'Add a contact');
    if (!odkaz) return;
    // Schema i tvar e-mailu ma jedno misto, mailtoPro() vyse: esc()
    // utavi jen znamku, ne schema, takze by jim proselo i javascript:,
    // a hodnota s '?subject=' nebo '&bcc=' v sobe by si do mailto
    // dopisala vlastni parametry. Bez encodeURIComponent nejdou, protoze
    // zpercentuje i '@' a mailto by pak nedorazil. Prazdno nebo
    // nepodobne e-mailu znamenaji, ze se href vubec nenastavi a odkaz
    // zustane neadresovatelny, stejne jako u chybejiciho kontaktu.
    var mailHref = mailtoPro(k.kontakt);
    if (mailHref) odkaz.setAttribute('href', mailHref);
    else odkaz.removeAttribute('href');
    odkaz.title = k.kontakt ? 'Write to ' + k.kontakt : 'No contact yet';
  }

  /** Doplnění kontaktu. Id je nepovinné: z rozbalené karty v kartotéce
      přijde, protože karet je na desce víc, z obrazovky detailu ne, tam
      se klient bere z argumentu pohledu. */
  function dopisKontakt(id) {
    var k = id ? D.klient(id) : klientVDetailu();
    var a = A();
    if (!k || !a) return;
    a.dialog('Contact', 'Client e-mail', function (text) {
      var adresa = veta(text, 80);
      if (!adresa) return;
      upravKlienta(k.id, 'kontakt', adresa);
      Z.cvak('cedule');
      rekni('Contact saved');
    });
  }

  /** Smazat kartu klienta.

      Do dneška to appka neuměla vůbec. Jediná mazací akce v celé appce
      byla smaz na detailu zakázky, takže se karta dala založit a nedala
      odstranit, a kdo si při zkoušení vyrobil pět kartiček, měl je tam
      napořád.

      CO SE MAŽE A CO NE, stejnou zásadou jako u mazání zakázky
      v 10-cas.js: maže se karta, nic víc. Zakázky a nabídky se jen
      odvazují, protože ta práce se stala a to jednání proběhlo, i když
      protějšek z přístroje zmizel. Smazat s klientem i jeho zakázky by
      znamenalo, že jedno ťuknutí bere vystavené faktury a historii
      obchodu, a to je moc na součástku, která se ovládá jedním
      spínačem.

      Kolik věcí se odvázalo, se říká nahlas. Odvázaná zakázka je totiž
      pořád v Jobs, jen bez jména klienta, a kdo to neví, hledá ji
      zbytečně u karty. Tichý následek je ten, který člověk objeví
      za měsíc a nepozná, co ho způsobilo.

      Odkud se maže, poznává funkce podle argumentu. Z rozbalené karty
      v kartotéce se nemá kam vracet, tak se karta jen zavře a krabice
      překreslí; z obrazovky detailu se vrací šipkou zpátky, protože ta
      obrazovka po smazání nemá co ukázat.

      JAK SE PTÁ. Do 20. srpna nad spínačem seděla sklopná krytka, tedy
      předmět z metafory přístroje. Metafora skončila (03-design.md,
      tabulka Co se stalo se starými předměty říká u krytky "Dialog
      s potvrzením"), takže se ptá vysunutá plocha s výběrem, tedy táž
      součástka, kterou se v appce potvrzuje všechno ostatní. Bezpečná
      odpověď zůstala stejná: zavřením plochy se nesmaže nic, přesně jako
      se nesmazalo nic pod sklopeným víkem.

      Zpet z toho smazani je u karty stejny jako u vydaje: hlaska ze
      stohu s tlacitkem Undo, viz blok ZPET NA KARTU KLIENTA niz.
      Ptani zustava, protoze pta i potom, co Undo existuje. */
  function smazKlienta(zKartoteky) {
    var k = zKartoteky ? D.klient(zKartoteky) : klientVDetailu();
    var a = A();
    if (!k || !a) return;
    a.vyber('Delete card ' + k.jmeno, [
      { nadpis: 'Yes, delete', pod: 'jobs and proposals stay', ano: true },
      { nadpis: 'Keep', pod: 'nothing happens', ano: false }
    ], function (v) {
      if (v.ano) provedSmazani(k, zKartoteky);
    });
  }

  /** Samotné smazání. Odděleně od ptaní, aby se dalo přečíst, co se
      doopravdy stane s daty, bez plochy a tlačítek okolo.

      STAV SE SCHOVA PRED ZAPISEM, ne po nem. Zmen() zahazuje ten
      objekt, ktery byl v datech, takze kopie karty a vycet dotcenych
      vazeb se musi vzit z radku, ktery jeste v db.klienti lezi.
      Vazby jsou jen prazdna pole u cizich zaznamu, takze se vycet
      dopocitat neda a musi se opsat tady, stejne jako stav.vazby
      u zakazky v 10-cas.js:1259-1273. */
  function provedSmazani(k, zKartoteky) {
    var id = k.id;
    var jmeno = k.jmeno || 'this one';
    var zakazek = 0;
    var nabidek = 0;
    var rada = D.db.klienti || [];
    var poradi = -1;
    for (var i = 0; i < rada.length; i++) {
      if (rada[i] && rada[i].id === id) { poradi = i; break; }
    }
    if (poradi < 0) return;
    // Vazby, ktere smazani odvaze. Klice pole je v obou kolekcich
    // stejny, takze jedno pole drzi obe, stejne jako stav.vazby
    // u zakazky drzi 'nabidky', 'sliby' i 'zapisy' dohromady.
    var vazby = [];
    (D.db.zakazky || []).forEach(function (z) {
      if (z && z.klient === id) vazby.push({ druh: 'zakazky', id: z.id });
    });
    (D.db.nabidky || []).forEach(function (n) {
      if (n && n.klient === id) vazby.push({ druh: 'nabidky', id: n.id });
    });
    var stav = { id: id, jmeno: jmeno, poradi: poradi, klient: kopie(k), vazby: vazby };
    D.zmen(function (d) {
      d.klienti = d.klienti.filter(function (x) { return x.id !== id; });
      (d.zakazky || []).forEach(function (z) {
        if (z && z.klient === id) { z.klient = ''; zakazek++; }
      });
      (d.nabidky || []).forEach(function (n) {
        if (n && n.klient === id) { n.klient = ''; nabidek++; }
      });
    });
    Z.cvak('mechanika');
    var veta = 'Card ' + jmeno + ' deleted';
    if (zakazek) veta += ', ' + D.kusy(zakazek, 'job') + ' left without a client';
    if (nabidek) veta += (zakazek ? ' and ' : ', ') + D.kusy(nabidek, 'proposal') + ' too';
    // Oznameni mluvi misto hlasky ramu: oboji je ziva oblast a veta
    // by stala dvakrat. Nejdrive odchod z obrazovky, ktera po smazani
    // nema co ukazat, pak stav na hromadku, pak hlaska, aby Undo
    // nabizelo uz ve chvili, kdy je na obrazovce kam se vratit.
    if (zKartoteky) { rozbalena = null; projev(); }
    else A().zpet();
    vratitKlienty.push(stav);
    casujVratit();
    ukazVratit(vetaVratit(stav), vratKlienta);
  }

  // ============================================================
  // ZPET NA KARTU KLIENTA, krok 5 planu (docs/apple-plans/09-patterns.md
  // :804-806), tentyz vzor jako u vydaje v 20-penize.js:3302-3369 a
  // u zakazky v 10-cas.js:115-205. Troti zasobnik, treti ukon, treti
  // plocha, jedna a tataz hromadka s push a pop.
  //
  // PROC PTANI ZUSTAVA, KDYZTO UNDO PRIBYLO. Apple, Alerts
  // (/primaryContentSections/0/content/5, alerts.json): "Avoid
  // displaying alerts for common, undoable actions, even when
  // they're destructive." Karta klienta je opacny pripad nez vydaj:
  // drzi cizi jmeno, na nem visi cizi zakazky a cizi nabidky, a
  // nikdo necekal, ze ji nekdo uklidi. Smazani se proto pta dal,
  // presne jako se ptalo predtim, a Undo pribyva jako druha zachrana
  // vedle plochy, ne misto ni.
  //
  // PROC UNDO PRECO VYRADILO, ZE KDYZ VAZBY NEJDOU POCITAT. Tvrzeni
  // "vazby, ktere se nedaji dopocitat", ktere stalo v tehle funkci
  // pred timto blokem, neplatilo: provedSmazani maze JEDNU kartu
  // a u ostatnich zaznamu jen vyprrazdni pole klient, takze uplny
  // vycet dotcenych id je znamy PRED zapisem. Bez vazeb, ktere by
  // nesly dopocitat, je smazani vratne a Undo u karty patri vedle
  // Undo u vydaje, ne vedle alertu.
  //
  // HLASKA ZE STOHU, PROC SE DO HTML NESAHA. data-p="toastSmaz" lezi
  // jen na seznamu zakazek (04-zakazky.html:483) a tenhle soubor
  // na nej nema pravo. Stoh v povel.js umi hlasku s akci uz ted
  // (povel.js:1174 rekni(text, volby), :1214 napis(), :1218 listener)
  // a visi na document.body, takze je k dispozici odkudkoliv. Stejny
  // duvod a stejna veta jako v 20-penize.js:3269-3300; to je taz
  // vec na dvou mistech, ne druhy mechanismus.
  //
  // HLASKA RAMU SE PO SMAZANI NEVOLA, ZATO PO UNDO ANO. Oznameni a
  // hlaska ramu jsou obe zive oblasti a daly by tutez vetu dvakrat.
  // Taz zasada jako u vydaje: po smazani mluvi stoh, po vraceni
  // mluvi ramen, protoze po Undu uz zadne oznameni nesmi viset.
  // ============================================================

  var OZNAM_VIDET = 8000;
  var vratitKlienty = [];
  var casovacVratit = null;
  var idVratit = null;

  /** Hluboka kopie karty. Zmen() zahazuje ten objekt, ktery byl
      v datech, a karta ma pole, ktera pribyvala ve vlnach; kopie
      pres JSON je jedina, ktera nezapomene na nejake. */
  function kopie(x) { return x ? JSON.parse(JSON.stringify(x)) : x; }

  function vetaVratit(stav) {
    var n = vratitKlienty.length;
    if (n > 1) return n + ' cards deleted, Undo brings back the last of them';
    return 'Card ' + stav.jmeno + ' deleted, Undo brings it back';
  }

  /** Stoh vyprazdni, az oznameni dojde do konce, jinak by na par let
      zustala v pameti karta, kterou uz Undo nenajde. */
  function casujVratit() {
    clearTimeout(casovacVratit);
    casovacVratit = setTimeout(function () { vratitKlienty.length = 0; }, OZNAM_VIDET);
  }

  /** Odhlaseni vyprrazdni stoh, casovac i hlasku se stohu. Bez toho by
      Undo z odhlaseneho uctu zapsal kartu se jmenem a poznamkou cizi
      do dat, ktera po novem prihlaseni patri jinemu uctu, a klienti
      lezi v KOLEKCE_NAHORU, takze by odtekla nahoru. */
  function vyprazdniVratit() {
    vratitKlienty.length = 0;
    clearTimeout(casovacVratit);
    var p = window.Etalon.povel;
    if (p && typeof p.odsun === 'function' && idVratit) p.odsun(idVratit);
    idVratit = null;
  }

  if (window.Etalon.ucet && window.Etalon.ucet.priRelaci) {
    window.Etalon.ucet.priRelaci(vyprazdniVratit);
  }

  function ukazVratit(veta, zpet) {
    var p = window.Etalon.povel;
    if (p && typeof p.rekni === 'function') {
      idVratit = p.rekni(veta, { doba: OZNAM_VIDET, akce: { text: 'Undo', kdyz: zpet } });
      return;
    }
    rekni(veta);
  }

  /** Vrati kartu na jeji misto v db.klienti a znovu pripoji vsechno,
      co smazani odvazalo, stejne jako vratZakazku v 10-cas.js:175-205:
      karta i vazby se berou z jedne hromadky, ne dopocitavaji. */
  function vratKlienta() {
    var stav = vratitKlienty.pop();
    if (!stav) return;
    clearTimeout(casovacVratit);
    D.zmen(function (d) {
      if (!Array.isArray(d.klienti)) d.klienti = [];
      if (d.klienti.some(function (x) { return x && x.id === stav.id; })) return;
      d.klienti.splice(Math.min(stav.poradi, d.klienti.length), 0, stav.klient);
      stav.vazby.forEach(function (v) {
        (d[v.druh] || []).forEach(function (x) {
          if (x && x.id === v.id && !x.klient) x.klient = stav.id;
        });
      });
    });
    Z.cvak('kov');
    rekni('Card ' + stav.jmeno + ' back');
  }

  /** Co u klienta visí. Tři fronty, každá z jiné kolekce, a všechny
      odpovídají na jednu otázku: co mezi námi ještě není dořešené.
      Nevystavená práce se nepočítá, ta je v Jobs. */
  function otevreneKlienta(k) {
    var jeho = jehoZakazky(k.id);
    var faktur = 0, castka = 0, poSplatnosti = 0;
    D.db.platby.forEach(function (x) {
      if (!jeho[x.zakazka] || !x.vystaveno || x.zaplaceno) return;
      faktur++;
      castka += x.castka;
      if (D.zDne(x.splatnost) < D.dnes()) poSplatnosti++;
    });
    var slibu = D.db.sliby.filter(function (s) {
      return !s.splneno && s.komu === k.id;
    }).length;
    var nabidek = 0, nabidkyCena = 0;
    D.db.nabidky.forEach(function (n) {
      if (n.klient !== k.id || n.stav !== 'odeslaná') return;
      nabidek++;
      nabidkyCena += n.cena || 0;
    });
    return radek('Unpaid invoices',
        '<span class="tab">' + faktur + '</span>') +
      radek('Of that overdue',
        '<span class="' + (poSplatnosti ? 'tab' : 'muted') + '">' + poSplatnosti + '</span>') +
      radek('Owed', '<span class="tab">' + cislo(castka) + '</span>') +
      radek('Open promises', '<span class="tab">' + slibu + '</span>') +
      radek('Proposals out',
        '<span class="tab">' + (nabidek ? cislo(nabidkyCena) : '0') + '</span>');
  }

  /** Profil klienta, čtvrtý bok detailu. Otevřené účty, osa i kontakt
      odpovídají na otázku "co se s ním děje"; tady stojí to, co se
      měnit nedá: poznámka, kterou si člověk napsal na kartu, den prvního
      setkání a město. Poznámka se jinde v appce nekreslí, takže bez
      tohoto boku by pole poznamka bylo mrtvé: zapsalo by se a nikdo by
      ho nikdy neviděl.

      Hodnoty v boku stojí vpravo a nezalamují se, proto se dlouhá
      poznámka ustřihne výpustkou; celý text zůstává na kartě v datech,
      tady je to ukazatel, ne čtení. */
  function profilKlienta(k) {
    var cela = veta(k.poznamka);
    var pokracuje = cela.length > 26 ||
      String(k.poznamka || '').indexOf('\n') >= 0;
    var poznamka = cela.slice(0, 26);
    return radek('Note', poznamka
        ? '<span class="muted">' + esc(poznamka) +
          (pokracuje ? '\u2026' : '') + '</span>'
        : '<span class="muted">No note yet</span>') +
      radek('Client since', k.prvni
        ? '<span class="tab">' + esc(D.datumKratce(k.prvni)) + '</span>'
        : '<span class="muted">unknown</span>') +
      radek('City', k.mesto
        ? '<span class="tab">' + esc(kratce(k.mesto)) + '</span>'
        : '<span class="muted">not set</span>');
  }

  /* SMAZÁNÍ KARTY SE DRŽÍ (Kokonut UI hold-button.tsx 1.0.0;
     P.drzeni v pohyb.js). Navěšuje se jednou při sestavení, protože
     tlačítko v boku se nepřepisuje, jen schovává. Vrací true, když se
     držení opravdu navěsilo: podle toho se pozná, jestli má kliknutí
     propadnout, nebo je to jediná cesta. */
  var drzeniZive = false;

  function nasadDrzeniKarty(el) {
    var b = el.querySelector('.q-btn.drzeni[data-akce="smazKlienta"]');
    if (!b || typeof P.drzeni !== 'function') return false;
    var prah = parseInt(b.getAttribute('data-drzeni'), 10) || 420;
    P.drzeni(b, prah, function () { smazKlienta(); });
    return true;
  }

  /** Pavučina profilu (bklit radar-chart.tsx, @bklitui/ui 0.0.0;
      K2.pavucina). Pět čísel počítá D.profilKlienta v data.js, tedy
      jediné místo, kde je napsané, co znamená "silný klient". Tady se
      jenom předají.

      Bez kresby nebo bez profilu se hostitel schová, ne vyplní nulami:
      pětiúhelník scvrknutý do bodu vypadá jako měření, které vyšlo na
      nulu, a to je něco jiného než "nezměřeno". */
  function pavucinaProfilu(el, k) {
    var host = p(el, 'clProfil');
    if (!host) return;
    var pr = D.profilKlienta ? D.profilKlienta(k.id) : null;
    var ok = pr && kresba(host, 'pavucina', {
      osy: pr.osy,
      rady: [{ jmeno: 'This client', hodnoty: pr.hodnoty }]
    }, {
      // Šířka 240 místo výchozích 120: popisky os stojí 10 bodů ZA
      // vnějším obvodem a kotví se doleva nebo doprava, takže při 120
      // bodech vyjelo WARMTH i ON TIME mimo viewBox a svg je uřízlo
      // (naměřeno na 1440, Den: WARMTH začínalo 14 bodů před levou
      // hranou kresby). Při 240 na 120 vychází poloměr 38 a nejdelší
      // popisek končí 30 bodů uvnitř. Výška zůstává 120, takže se
      // pětiúhelník nedeformuje; číslo je stejné na telefonu i na
      // stole, protože jde z volby, ne z obalu.
      sirka: 240, vyska: 120, legenda: false,
      popis: 'Client profile',
      souhrn: 'Scores range from 0 to 100. Higher scores indicate more of each measure.',
      tabulka: pr.osy.map(function (osa, i) {
        return { popis: osa, hodnota: pr.hodnoty[i] };
      }),
      nadpisTabulky: 'Client profile scores (0 to 100)'
    });
    host.hidden = !ok;
  }

  var CRM_EMAILY = [
    { id: 'followup', nazev: 'Připomenutí nabídky', predmet: '{{zakazka}}: další krok',
      text: 'Dobrý den, {{klient}},\n\nnavazuji na naši nabídku k zakázce {{zakazka}}. Je prostor pro krátký hovor a domluvu dalšího kroku?\n\nDěkuji.' },
    { id: 'predani', nazev: 'Předání zakázky', predmet: '{{zakazka}}: předání',
      text: 'Dobrý den, {{klient}},\n\nrád bych s vámi domluvil předání zakázky {{zakazka}}. Dejte mi prosím vědět, který termín vám vyhovuje.\n\nDěkuji.' },
    { id: 'ozvani', nazev: 'Navázání kontaktu', predmet: 'Další spolupráce',
      text: 'Dobrý den, {{klient}},\n\nozývám se ohledně další spolupráce. Je něco, s čím vám mohu pomoci?\n\nPřeji hezký den.' }
  ];

  /** Rychly zapis i formular deniku pouzivaji stejnou kolekci aktivit.
      Prevod druhu zachovava verejne CRM API z upgradu. */
  function crmZapisAktivitu(klientId, typ, text) {
    var druhy = { volani: 'hovor', schuzka: 'schuzka', poznamka: 'poznamka', email: 'mail' };
    var co = String(text || '').trim();
    if (!D.klient(klientId) || !druhy[typ] || !co) return null;
    return D.novaAktivita({ klient: klientId, druh: druhy[typ], text: co });
  }

  function crmAktivity(klientId) {
    return D.aktivityKlienta(klientId);
  }

  function crmNovaAktivita(klientId, el) {
    if (!D.klient(klientId) || !el) return;
    var vstup = el.querySelector('[data-p="crmDenik"] [data-pole="dnText"]');
    if (vstup) { vstup.scrollIntoView({ block: 'center' }); vstup.focus(); }
  }

  function crmEmail(klientId, sablonaId, zakazkaId) {
    var k = D.klient(klientId);
    var s = CRM_EMAILY.filter(function (x) { return x.id === sablonaId; })[0];
    var z = zakazkaId ? D.zakazka(zakazkaId) : null;
    if (!k || !s || (z && z.klient !== klientId)) return null;
    var hodnoty = { klient: k.jmeno || '', zakazka: z ? z.nazev : 'naše spolupráce' };
    function vypln(text) {
      return text.replace(/\{\{(klient|zakazka)\}\}/g, function (_, jm) { return hodnoty[jm]; });
    }
    return { komu: String(k.kontakt || '').trim(), predmet: vypln(s.predmet), text: vypln(s.text) };
  }

  function crmMailto(komu, predmet, text) {
    return 'mailto:' + encodeURIComponent(komu) + '?subject=' + encodeURIComponent(predmet) + '&body=' + encodeURIComponent(text);
  }

  function crmEmailNahled(klientId, sablonaId, zakazkaId) {
    var a = A(), email = crmEmail(klientId, sablonaId, zakazkaId);
    if (!a || !email) return;
    if (!mailtoPro(email.komu)) {
      rekni('Add a valid client e-mail first'); dopisKontakt(klientId); return;
    }
    var telo = a.plachta('E-mail preview', '<div class="crm-email">' +
      '<p class="pod">To: ' + esc(email.komu) + '</p>' +
      '<label class="crm-pole"><span class="lbl">Subject</span><input data-crm-subject maxlength="200" value="' + esc(email.predmet) + '"></label>' +
      '<label class="crm-pole"><span class="lbl">Message</span><textarea data-crm-body rows="8" maxlength="4000">' + esc(email.text) + '</textarea></label>' +
      '<a class="q-btn plny akcent" data-crm-mail href="' + esc(crmMailto(email.komu, email.predmet, email.text)) + '">Open in mail app</a>' +
      '<p class="pod">Creates a draft in your mail app. Log an e-mail activity after you send it.</p></div>');
    if (!telo) return;
    telo.addEventListener('input', function () {
      telo.querySelector('[data-crm-mail]').href = crmMailto(email.komu,
        telo.querySelector('[data-crm-subject]').value, telo.querySelector('[data-crm-body]').value);
    });
  }

  function crmVyberEmail(klientId) {
    var a = A(), k = D.klient(klientId);
    if (!a || !k) return;
    a.vyber('E-mail template', CRM_EMAILY.map(function (s) {
      return { nadpis: s.nazev, id: s.id };
    }), function (v) {
      if (!v) return;
      var zakazky = zakazkyKlienta(klientId);
      if (v.id === 'ozvani' || !zakazky.length) { crmEmailNahled(klientId, v.id, null); return; }
      a.vyber('Choose job', zakazky.map(function (z) {
        return { nadpis: z.nazev, pod: z.cislo || '', id: z.id };
      }), function (z) { if (z) crmEmailNahled(klientId, v.id, z.id); });
    });
  }

  O.klient = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        if (DN() && DN().obsluz(e)) return;
        var odkaz = e.target.closest('[data-p="mail"]');
        if (odkaz && !odkaz.getAttribute('href')) { e.preventDefault(); dopisKontakt(); return; }
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        if (b.dataset.akce === 'crmPipeline') { A().jdi('pipeline'); return; }
        if (b.dataset.akce === 'crmPreved') {
          var kp = klientVDetailu();
          if (kp) prevedLeadUi(kp.id, 'klient');
          return;
        }
        if (b.dataset.akce === 'crmZtratit') {
          var kz = klientVDetailu();
          if (kz) prevedLeadUi(kz.id, 'ztraceny');
          return;
        }
        if (b.dataset.akce === 'crmStitky') {
          var ks = klientVDetailu();
          if (ks) upravStitky(ks.id);
          return;
        }
        if (b.dataset.akce === 'crmAktivita' || b.dataset.akce === 'crmEmail') {
          var klient = klientVDetailu();
          if (klient) {
            if (b.dataset.akce === 'crmAktivita') crmNovaAktivita(klient.id, el);
            else crmVyberEmail(klient.id);
          }
          return;
        }
        if (b.dataset.akce === 'slib') {
          var k = klientVDetailu();
          if (k) zeptejSeNaSlib(k.id, k.jmeno);
        }
        // Tlačítko s držením si úkon spouští samo přes P.drzeni po
        // 420 ms (nasadDrzeniKarty). Kliknutí, které po puštění prstu
        // přijde tak jako tak, tady musí propadnout, jinak by se karta
        // smazala i po pouhém ťuknutí, tedy přesně po tom gestu, které
        // mělo držení nahradit. Bez pohyb.js se drzeni nenaváže a
        // klikací cesta zůstává jediná, tedy dnešní chování.
        if (b.dataset.akce === 'smazKlienta') {
          if (b.classList.contains('drzeni') && drzeniZive) return;
          smazKlienta();
        }
      });
      drzeniZive = nasadDrzeniKarty(el);
    },

    kresli: function (el) {
      var k = klientVDetailu();
      var chybi = p(el, 'chybi');
      // Boky leží mimo tělo, protože mřížku desky rozdává app.css podle
      // přímého potomka plochy. Schovat se proto musí každý zvlášť:
      // kontakt a smazání karty, která v přístroji není, by byla
      // tlačítka bez protějšku.
      ['telo', 'bokOtevrene', 'bokHistorie', 'bokKontakt', 'bokProfil'].forEach(function (klic) {
        var x = p(el, klic);
        if (x) x.hidden = !k;
      });
      if (chybi) chybi.hidden = !!k;
      if (!k) return;

      var t = teplota(k, nejvyssiObrat());
      var jakPlati = plati(k.id);
      var utraceno = utratil(k.id);

      /* NADPIS PO SHUNTERH (motion.dev/docs/split-text, Motion 12.23;
         P.slova v pohyb.js). Jméno klienta je nadpis obrazovky a je
         to jediný text detailu, který má vlastní pohyb; řádky ani
         částky se po shunterh nepíšou. P.slova sama pozná, že se text
         nezměnil (data-slova), takže se smí volat při každém kresli(),
         a víceřádkové jméno přeskočí, aby nezměnila zalomení. */
      pis(el, 'jmeno', k.jmeno);
      if (typeof P.slova === 'function') P.slova(p(el, 'jmeno'));
      pis(el, 'znak', iniciala(k.jmeno));
      pis(el, 'odkud', velke(slovem(ODKUD_EN, k.odkud) || 'unknown source') +
        (k.mesto ? ', ' + k.mesto : ''));

      // Štítek platební morálky. Barva se přehazuje po třídách, ne
      // přepsáním celé značky: štítek je stálý prvek a přepsaná značka by
      // pokaždé znovu spustila jeho příchod.
      var stav = pis(el, 'plati', velke(jakPlati.text));
      if (stav) {
        stav.classList.remove('pozor', 'uspech', 'varovani');
        if (jakPlati.stav) stav.classList.add(jakPlati.stav);
      }

      // Pruh tepla je stálý prvek, ne přepisovaná značka, takže díl
      // dojede plynule; přechod na šířce drží .q-pruh > .dil v pohyb.css.
      /* TEPLOMĚR JE BUDÍK SE ZOUBKY (bklit gauge.tsx, @bklitui/ui
         0.0.0; K2.budik, tvar linearni). Dvacet čtyři zoubků na 240
         bodech dává 10 bodů na zoubek, tedy kresbu 8 a mezeru 2;
         při 72 zoubcích by kresba měla 2,7 bodu a dva sousední by
         se slily. Hodnota je táž teplota, kterou dřív nesl pruh,
         jen se čte po dílcích místo po délce.
         Bez kresby zůstane v hostiteli pruh z fragmentu a nastaví se
         mu --hodnota, tedy dnešní chování na bod. */
      var teplomer = p(el, 'teplomer');
      if (teplomer) {
        var hodnota = Math.round(t.teplo * 100);
        // HLAVA BUDÍKU, 2. září, opravář dráhy obchod. Zoubky samy
        // neřeknou, co měří: naměřeno na 402, Den, kůže plochy, kresba
        // 240 na 24 bodů a nula popisků nad ní. Hlava .q-pruh-hlava
        // (fragment 18-klient.html) nese vlevo slovo a vpravo procento
        // s tabular-nums, tedy 1 popisek a 1 číslo tam, kde stálo 0 a 0.
        pis(el, 'teploProcento', hodnota + '%');
        var hotovo = kresba(teplomer, 'budik', {
          hodnota: hodnota, tvar: 'linearni', zoubky: 24,
          stred: { popisek: popisTepla(t), cislo: hodnota + '%' }
        }, {});
        if (!hotovo) {
          teplomer.setAttribute('aria-label', popisTepla(t));
          var dil = teplomer.querySelector('.dil');
          if (dil) dil.style.setProperty('--hodnota', (t.teplo * 100).toFixed(1) + '%');
        }
      }

      // Štítek posledního kontaktu nese tutéž barvu jako v kartotéce,
      // protože je to týž údaj a dvě stupnice na jednu věc by lhaly.
      var kdy = pis(el, 'kontakt', velke(D.predDny(t.dnu)));
      if (kdy) {
        kdy.classList.remove('pozor', 'varovani');
        if (t.teplo <= 0) kdy.classList.add('pozor');
        else if (t.teplo < 0.5) kdy.classList.add('varovani');
      }

      // Utraceno roste, tak se přestaví jen ta část zápisu, která se
      // změnila, a dosedne zespodu: kolo se otočilo nahoru. Počet zakázek
      // je stav, u něj nahoru a dolů nic neznamená. Třetí statistika
      // Hodin odešla s evidencí hodin, statistiky jsou dvě.
      var utracenoText = cislo(utraceno);
      var cifer = utracenoText.replace(/[^0-9]/g, '').length;
      var pole = pisCislo(el, 'utratil', utracenoText);
      if (pole) pole.classList.toggle('uzke', cifer >= 7);
      pisTise(el, 'zakazek', String(zakazkyKlienta(k.id).length));

      pis(el, 'krok', dalsiKrok(k));
      seznam(p(el, 'zakazky'), radkyZakazek(k),
        prazdno('No jobs yet', 'Start one in Jobs.', 'zakazky', 'briefcase'));
      // Osa se skládá jedním zápisem: řádky nemají klíč, protože stopa
      // se nepřesouvá ani nemizí, jen jich přibývá odshora.
      slozeni(p(el, 'osa'), osaRadky(stopy(k)));
      slozeni(p(el, 'clOtevrene'), otevreneKlienta(k));
      slozeni(p(el, 'crmProfil'), profilCrmKod(k));
      kresliPrevod(el, 'crmPrevod', k);
      pavucinaProfilu(el, k);
      slozeni(p(el, 'clNote'), profilKlienta(k));
      kresliKontakt(el, k);
      var denikHost = p(el, 'crmDenik');
      if (DN() && denikHost && !denikHost.contains(document.activeElement)) slozeni(denikHost, DN().telo(k));

      priPrichodu(el, function () { P.lamely(p(el, 'zakazky')); });
    }
  };

  // ============================================================
  // NABÍDKY
  //
  // Hlídání ticha je jediná věc, kvůli které se tenhle modul otvírá.
  // Sedm dní je stejná lhůta, jakou má hori() v data.js: kdyby se
  // rozešly, panel by hlásil ticho, které tenhle seznam nezná.
  // ============================================================

  var TICHO_DNU = 7;
  var TICHO_POPLACH = 14;

  function nabidka(id) {
    return D.db.nabidky.filter(function (n) { return n.id === id; })[0] || null;
  }

  function dnuTicha(n) {
    if (n.stav !== 'odeslaná' || !n.odeslano) return 0;
    return Math.max(0, dnuOd(n.odeslano));
  }

  function mlci(n) { return dnuTicha(n) >= TICHO_DNU; }

  function uzavrena(n) { return n.stav === 'přijatá' || n.stav === 'odmítnutá'; }

  /** Pořadí. Nahoře to, co mlčí nejdéle, pak rozepsané, které mám na stole
      já, pak odeslané, u kterých lhůta ještě běží, a nakonec uzavřené.
      Uzavřené nemizí: úspěšnost a důvody odmítnutí se počítají z nich. */
  function poradiNabidek() {
    return D.db.nabidky.map(function (n) {
      var ticho = dnuTicha(n);
      var vaha = 3;
      if (mlci(n)) vaha = 0;
      else if (n.stav === 'rozepsaná') vaha = 1;
      else if (n.stav === 'odeslaná') vaha = 2;
      return { n: n, ticho: ticho, vaha: vaha };
    }).sort(function (a, b) {
      if (a.vaha !== b.vaha) return a.vaha - b.vaha;
      if (a.vaha === 0) return b.ticho - a.ticho;
      return b.n.cena - a.n.cena;
    });
  }

  /** Štítek stavu nabídky. Jeden štítek na dvě věci, protože jsou to dvě
      čtení téhož: co se s nabídkou děje a jak dlouho už to trvá. Barva
      znamená právě tohle a nic jiného, tedy bez barvy rozepsaná i čekající,
      varování od sedmi dnů ticha, pozor od čtrnácti, úspěch přijatá a obrys
      odmítnutá. Počet dní stojí ve štítku vždycky, barva nenese údaj sama.

      Do 20. srpna to byla doutnavka (.lamp) a věta pod jménem klienta.
      Kontrolka jako doutnavka odešla s metaforou přístroje a doktrína za
      ni jmenovitě dosazuje štítek se slovem (03-design.md, tabulka Co se
      stalo se starými předměty). */
  function stitekNabidky(x) {
    var n = x.n;
    if (n.stav === 'rozepsaná') return { barva: '', text: 'Draft' };
    if (n.stav === 'přijatá') return { barva: ' uspech', text: 'Accepted' };
    if (n.stav === 'odmítnutá') {
      return { barva: ' obrys', text: 'Rejected' + (n.duvod ? ', ' + n.duvod : '') };
    }
    if (x.ticho >= TICHO_POPLACH) return { barva: ' pozor', text: 'Silent ' + D.dnu(x.ticho) };
    if (mlci(n)) return { barva: ' varovani', text: 'Silent ' + D.dnu(x.ticho) };
    return { barva: '', text: x.ticho ? 'Waiting ' + D.dnu(x.ticho) : 'Sent today' };
  }

  /** Řádek nabídky, .q-polozka z knihovny. Jméno, štítek a částka jsou na
      jedné řádce, takže je řádek vysoký přesně 44 bodů, tedy cíl dotyku
      z knihovny a nic navíc. Uzavřená nabídka je doklad, ne práce, tak se
      ztlumí; štítek si svou barvu nechává, protože nese stav, a ten platí
      i u dokladu. */
  function polozkaNabidky(x) {
    var n = x.n;
    var st = stitekNabidky(x);
    return '<button class="q-polozka klik' + (uzavrena(n) ? ' hotova' : '') +
      '" data-akce="posun" data-id="' + esc(n.id) + '">' +
      '<span class="telo">' +
      '<span class="jmeno">' + esc(D.jmenoKlienta(n.klient) || 'No client') + '</span>' +
      '</span>' +
      '<span class="q-chip mala' + st.barva + '">' + esc(st.text) + '</span>' +
      '<span class="akce tab">' + cislo(n.cena) + '</span></button>';
  }

  /** Úspěšnost. Počítá se jen z nabídek, které dopadly. Kdyby se počítala
      ze všech, klesala by pokaždé, když odejde nová, a to není zpráva
      o obchodu, to je zpráva o tempu. */
  function uspesnost() {
    var prijate = 0, odmitnute = 0;
    D.db.nabidky.forEach(function (n) {
      if (n.stav === 'přijatá') prijate++;
      if (n.stav === 'odmítnutá') odmitnute++;
    });
    var rozhodnuto = prijate + odmitnute;
    return {
      prijate: prijate,
      odmitnute: odmitnute,
      rozhodnuto: rozhodnuto,
      podil: rozhodnuto ? Math.round(prijate / rozhodnuto * 100) : 0
    };
  }

  /** Poměr přijatých a odeslaných jako číslo, a k tomu rekord ticha.
      Úspěšnost nad tím počítá jen s nabídkami, které dopadly; tahle
      bilance říká totéž z druhé strany: kolik z toho, co opravdu
      odešlo, se vrátilo ano, a jak dlouho leží ta, na kterou se ještě
      neozvalo nikdo. Rozepsané se nepočítají: ještě neodešly, takže
      o jejich poměru nelze tvrdit nic. Struktura stojí ve fragmentu,
      modul píše jen dvě čísla, aby galerie a appka nesly stejný tvar. */
  function kresliBilanci(el) {
    var prijate = 0, odeslane = 0, nejdyle = 0;
    D.db.nabidky.forEach(function (n) {
      if (n.stav === 'rozepsaná') return;
      if (n.stav === 'odeslaná' || uzavrena(n)) {
        odeslane++;
        if (n.stav === 'přijatá') prijate++;
        nejdyle = Math.max(nejdyle, dnuTicha(n));
      }
    });
    pisTise(el, 'nbBilance', odeslane ? prijate + ' / ' + odeslane : 'none');
    pisTise(el, 'nbTicho', nejdyle ? D.dnu(nejdyle) : 'none');
  }

  /** Důvod se ukládá krátký a malými písmeny, aby se dvě podoby téhož
      důvodu počítaly jako jeden. Bez toho by z nejčastějšího důvodu byl
      po dvaceti nabídkách seznam dvaceti různých vět. */
  function ocisti(text) {
    return veta(text, 24).toLowerCase();
  }

  function nejcastejsiDuvod() {
    var mapa = {}, nej = '', kolik = 0;
    D.db.nabidky.forEach(function (n) {
      if (n.stav !== 'odmítnutá') return;
      var d = ocisti(n.duvod);
      if (!d) return;
      mapa[d] = (mapa[d] || 0) + 1;
      if (mapa[d] > kolik) { kolik = mapa[d]; nej = d; }
    });
    return { duvod: nej, kolik: kolik };
  }

  // ============================================================
  // VZOREK PRO VÝHLED
  //
  // Nabídky jsou jediná poctivě měřitelná konverze v celé appce.
  // U prohrané poptávky se nikam nic nezapíše, protože zakázka nikdy
  // nevznikla, takže konverze dřívějších fází se počítat nedá a Výhled
  // tam bere cizí odhad. U nabídky se zapisuje i odmítnutí, tedy i to,
  // co nevyšlo, a z toho se dá počítat.
  //
  // Váhu drží konverze() v data.js, tahle obrazovka ji jen ukazuje.
  // Od pěti odpovězených nabídek se cizí odhad nahradí vlastním číslem
  // a to je věc, o které musí uživatel vědět: jinak se dívá na výhled
  // a neví, čí čísla čte.
  // ============================================================

  var VZOREK_DOST = 5;

  function vzorek() {
    var k = D.konverze()[2];
    return {
      vlastni: k.vlastni,
      vaha: Math.round(k.vaha * 100),
      // Rozhodnuté nabídky se počítají stejně jako v konverze(), tedy
      // přijaté plus odmítnuté. Kdyby se tahle dvě čísla rozešla, pásek
      // by ukazoval jiný vzorek, než na kterém výhled stojí.
      pocet: uspesnost().rozhodnuto
    };
  }

  function odpovedi(n) { return D.kusy(n, 'reply'); }

  /** Pásek vzorku. Pět políček, jedno na každou odpověď, kterou váha
      potřebuje. Plná políčka jsou to, co už mám. Čísla stojí vedle něj,
      protože délka sloupce nesmí nést údaj sama.

      Políčka se kreslí jednou a mění se jim jen výplň. Přestavěný pásek
      by se nemohl plnit: nové políčko by vzniklo rovnou plné a odpověď,
      kvůli které se sem člověk dívá, by proběhla beze slova. Takhle se
      komora zaplní přechodem z pohyb.css, jako když se nádrž plní po
      komorách, a při vstupu na obrazovku je rozjede najezd(). */
  function kresliPasek(host, v) {
    if (!host) return;
    if (host.childElementCount !== VZOREK_DOST) {
      var kod = '';
      for (var i = 0; i < VZOREK_DOST; i++) kod += '<i></i>';
      host.innerHTML = kod;
    }
    [].forEach.call(host.children, function (c, i) {
      c.classList.toggle('done', i < v.pocet);
    });
  }

  /** Věta pod páskem. Říká, čí číslo Runway právě používá, a proč se
      poctivě měří jenom nabídka. Bez toho si člověk do výhledu lže
      směrem nahoru, a to je nejdražší chyba, jakou tahle appka umí.
      Proč jsou dřívější fáze odhad, stojí na Runway u seznamu, kde se ta
      váha používá. Tady by to byl druhý opis téhož a čtyři řádky
      drobného textu nad tlačítkem. */
  function popisVzorku(v) {
    if (v.vlastni) {
      return 'Runway uses your own ' + v.vaha + ' %, from ' + odpovedi(v.pocet) + '.';
    }
    return 'Borrowed ' + v.vaha + ' % until five replies, ' +
      odpovedi(VZOREK_DOST - v.pocet) + ' to go.';
  }

  function kresliVzorek(el) {
    var v = vzorek();
    pisTise(el, 'vzorek', v.vlastni ? String(v.pocet) : v.pocet + ' of ' + VZOREK_DOST);
    pis(el, 'proc', popisVzorku(v));

    var pasek = p(el, 'pasek');
    kresliPasek(pasek, v);
    if (!pasek) return;
    var popis = 'Runway sample, ' + v.pocet + ' of ' + VZOREK_DOST +
      ' answered proposals' + (v.vlastni ? ', own weight' : ', borrowed weight');
    if (pasek.getAttribute('aria-label') !== popis) pasek.setAttribute('aria-label', popis);
  }

  /** Ťuknutí posune stav dál. Rozepsaná odejde, u odeslané se cesta dělí,
      tak se ptám. Uzavřená se neposouvá, ta už dopadla, jen řekne jak. */
  function tukniNaNabidku(id) {
    var n = nabidka(id);
    var a = A();
    if (!n || !a) return;

    if (n.stav === 'rozepsaná') {
      posunNabidku(id, 'odeslaná');
      Z.cvak('cedule');
      rekni('Sent. Silence counted from today.');
      return;
    }

    if (n.stav === 'odeslaná') {
      var jmeno = D.jmenoKlienta(n.klient) || 'proposal';
      a.vyber('Proposal ' + jmeno, [
        { nadpis: 'Accepted', pod: kc(n.cena), stav: 'přijatá' },
        { nadpis: 'Rejected', pod: 'I will ask why', stav: 'odmítnutá' },
        { nadpis: 'Sent again', pod: 'silence starts today', stav: 'odeslaná' }
      ], function (v) {
        if (v.stav === 'odmítnutá') { zeptejSeNaDuvod(id); return; }
        posunNabidku(id, v.stav);
        Z.cvak(v.stav === 'přijatá' ? 'cedule' : 'kov');
        // Po přijetí se rovnou říká, kudy z ní vede práce. Plocha na to
        // hned nevyskočí: člověk zapisuje odpověď klienta, ne zakládá
        // zakázku, a druhá plocha za první je přepadení. Věta v hlášce
        // stačí, protože ťuknutí na tentýž řádek je o vteřinu dál.
        rekni(v.stav === 'přijatá'
          ? 'Accepted, ' + kc(n.cena) + '. Tap it again to start the job.'
          : 'Clock starts today');
      });
      return;
    }

    if (n.stav === 'přijatá') { tukniNaPrijatou(n); return; }
    rekni('Rejected' + (n.duvod ? ', ' + n.duvod : ', no reason'));
  }

  // ============================================================
  // Z PŘIJATÉ NABÍDKY SE DĚLÁ ZAKÁZKA
  //
  // Přijatá nabídka byla do dneška slepá ulička: ťuknutí na ni řeklo
  // "Accepted, 48 000 Kč" a nic víc, protože uzavřený stav se nemá kam
  // posunout. Práce z ní přitom vzniká pokaždé, a vznikala rukou: Jobs,
  // New job, vypsat jméno klienta, vypsat cenu z nabídky. Dva údaje,
  // které appka zná, se opisovaly z jedné obrazovky na druhou, a cena
  // je zrovna to, co se opsat splete.
  //
  // FORMULÁŘ, NE ZALOŽENÍ. Vyplní se klient a cena a otevře se Nová
  // zakázka. Zbytek ví jen člověk: co se vlastně dodává, do kdy a jaký
  // druh práce to je. Nabídka nese cenu, ne zadání.
  //
  // PTÁ SE, NEDĚLÁ TO SAMO. Ťuknutí na přijatou nabídku dělalo do
  // dneška jedinou věc, tedy hlášku, a kdyby místo ní rovnou skočilo
  // na formulář, byl by z neškodného ťuknutí přesun na jinou obrazovku.
  // Vysunutá plocha s dvěma volbami je táž součástka, kterou se v tomhle
  // modulu ptá i mazání karty.
  //
  // CIZÍ MODUL SE VOLÁ PŘES JEDINÉ VEŘEJNÉ JMÉNO. Formulář patří
  // 10-cas.js a smlouva je window.Etalon.formular.novaZakazka, viz
  // hlavička u ní. Když by tam ta funkce nebyla (soubor se nenačetl),
  // řekne se to a nic se nestane: tichý neúspěch vypadá jako rozbité
  // tlačítko.
  // ============================================================

  function zakazkaZNabidky(n) {
    var f = window.Etalon.formular;
    var jmeno = D.jmenoKlienta(n.klient);
    if (!f || !f.novaZakazka) { rekni('Add it from Jobs, New job'); return; }
    f.novaZakazka({
      popis: 'the proposal for ' + jmeno,
      klient: jmeno,
      cena: n.cena || 0,
      // Nabídku posílal někdo konkrétní a tu práci obvykle dělá on;
      // undefined by na formuláři znamenalo nevybráno, ne Anyone.
      kdo: n.kdo === undefined ? null : n.kdo
    });
    Z.cvak('kov');
  }

  function tukniNaPrijatou(n) {
    var a = A();
    if (!a) return;
    var jmeno = D.jmenoKlienta(n.klient) || 'proposal';
    a.vyber('Accepted, ' + kc(n.cena), [
      { nadpis: 'Start the job',
        pod: 'for ' + jmeno + ', price filled in', zaloz: true },
      { nadpis: 'Just looking', pod: 'nothing happens', zaloz: false }
    ], function (v) {
      if (v.zaloz) zakazkaZNabidky(n);
    });
  }

  /** Jeden důvod odmítnutí. Po dvaceti nabídkách je to to nejcennější
      v celém modulu, protože je to jediné místo, kde je vidět, na čem
      obchod padá. Zavřením plochy se stav neposune: odmítnutí bez ptaní
      by ten záznam tiše zahodilo. */
  function zeptejSeNaDuvod(id) {
    var a = A();
    if (!a) return;
    a.dialog('Why they said no', 'One word is enough, say price', function (text) {
      var duvod = ocisti(text);
      posunNabidku(id, 'odmítnutá', duvod);
      Z.cvak('mechanika');
      rekni(duvod ? 'Rejected, ' + duvod : 'Rejected, no reason');
    });
  }

  /** Zápis nové nabídky. Komu a kolik, nic víc. Stavba nabídky z ceníku
      a export dokumentu jsou vědomě venku, viz 07-dodelani.md. */
  function zapisNabidku(tlacitko) {
    var a = A();
    if (!a) return;
    if (!D.db.klienti.length) {
      odmitni(tlacitko, 'A client card first');
      return;
    }
    a.vyber('To whom', D.db.klienti.map(function (k) {
      return { nadpis: k.jmeno, pod: k.mesto || '', id: k.id };
    }), function (v) {
      a.dialog('Proposal', 'How much, in Kč', function (text) {
        var cena = zPole(text);
        if (!cena) { rekni('A proposal needs a price'); return; }
        novaNabidka(v.id, cena);
        Z.cvak('cedule');
        rekni('Saved as a draft');
      });
    });
  }

  /** Rozpad nabídek podle stavu. Je to druhé čtení téhož seznamu, jen
      shora: kolik jich leží v které fázi jednání a za kolik. Rozepsaná
      je práce pro mě, odeslaná čekání, zbytek doklad. */
  function kresliStavy(el, poradi) {
    var host = p(el, 'ppStavy');
    if (!host) return;
    var poradiStavu = ['rozepsaná', 'odeslaná', 'přijatá', 'odmítnutá'];
    var pocty = {}, ceny = {};
    poradiStavu.forEach(function (st) { pocty[st] = 0; ceny[st] = 0; });
    poradi.forEach(function (x) {
      var st = x.n.stav;
      if (pocty[st] === undefined) return;
      pocty[st]++;
      ceny[st] += x.n.cena || 0;
    });
    var kod = poradiStavu.map(function (st) {
      var jm = velke(slovem(STAV_EN, st));
      return radek(esc(jm + ' ' + pocty[st]),
        '<span class="' + (pocty[st] ? 'tab' : 'muted') + '">' +
        cislo(ceny[st]) + '</span>');
    }).join('');
    if (host.dataset.slozeno === kod) return;
    host.innerHTML = kod;
    host.dataset.slozeno = kod;
  }

  /* ZMĚNA STAVU PŘEROVNÁ SEZNAM (motion.dev/docs/react-layout-
     animations, Motion 12.23; P.prerovnej v pohyb.js).

     Pořadí nabídek se řídí tichem, takže odpovězená nabídka spadne
     ze druhého řádku na poslední a do 2. září se to dělo skokem:
     modul překreslil seznam a řádek se objevil jinde. Řádky, které
     zůstaly, teď na nová místa dojedou; jen ten, který opravdu
     přibyl, přijede. Měří se seznam i bok se stavy naráz, protože
     táž změna hne oběma.

     Volba jenPoloha: řádky mají na obou šířkách touž výšku, takže se
     přehrává jen posun. Za stráží: bez pohyb.js se překreslí. */
  function prerovnejNabidky(el, id) {
    var hosty = [p(el, 'seznam'), p(el, 'ppStavy')].filter(function (x) { return !!x; });
    if (!hosty.length || typeof P.prerovnej !== 'function') { tukniNaNabidku(id); return; }
    P.prerovnej(hosty, function () { tukniNaNabidku(id); },
      { rodina: 'plachta', jenPoloha: true });
  }

  /* STOH POSLEDNÍCH NABÍDEK (Kokonut UI card-stack.tsx 1.1.0,
     rodina q-stoh v kokonut.css; rozklad obsluhuje kokonut.js).

     Kreslí se nejvýš čtyři karty a v tomtéž pořadí, v jakém stojí
     seznam pod ním, tedy nejdřív to, co mlčí nejdéle: dvě různá
     pořadí nad jedním seznamem by z toho udělala dva seznamy.

     Karty se přepisují jen při změně obsahu (dataset.slozeno). Přepis
     naslepo by shodil rozložený stoh zpátky do složeného, protože
     kokonut.js drží polohu na kartách ve stylu --kx, --ky a --kr,
     a ty by s novými uzly zmizely. Rozložení se přesto po přepisu
     musí položit znovu, proto se čte aria-expanded a poloha se
     dopočítá tady: kokonut.js svoje poloz() ven nevystrkuje. */
  var STOH_STROP = 4;

  function kartaStohu(x, i) {
    var n = x.n;
    var st = stitekNabidky(x);
    return '<div class="q-stoh-karta" data-index="' + i + '"' +
      ' data-id="' + esc(n.id) + '">' +
      '<dl class="q-stoh-udaje">' +
      // Stav se bere ze slovníku, ne ze štítku: štítek u mlčící
      // nabídky nese celou větu "Silent 25 days" a v dvojici
      // State a Silent by ji zopakoval dvakrát (naměřeno na 402:
      // State "Silent 25 days", Silent "25 days").
      '<dt>State</dt><dd>' + esc(velke(slovem(STAV_EN, n.stav))) + '</dd>' +
      '<dt>Silent</dt><dd>' + esc(n.stav === 'odeslaná' ? D.dnu(x.ticho) : 'closed') + '</dd>' +
      '</dl>' +
      '<b class="q-stoh-titulek">' + cislo(n.cena) + '</b>' +
      '<span class="q-stoh-pod">' + esc(D.jmenoKlienta(n.klient) || 'No client') + '</span>' +
      '</div>';
  }

  function kresliStoh(el, poradi) {
    var host = p(el, 'nbStoh');
    if (!host) return;
    var ctyri = poradi.slice(0, STOH_STROP);
    // Pod dvěma nabídkami není co stohovat: jedna karta na stohu je
    // karta a rozkládat se nemá čeho.
    host.hidden = ctyri.length < 2;
    if (host.hidden) return;
    var kod = ctyri.map(kartaStohu).join('');
    if (host.dataset.slozeno === kod) return;
    host.innerHTML = kod;
    host.dataset.slozeno = kod;
    polozStoh(host);
  }

  /** Poloha karet po přepisu. Čísla jsou z kokonut.js (složeno
      x = i krát 10 minus (n minus 1) krát 5, y = i krát 2, otočení
      i krát 1,5 stupně), aby se stoh po překreslení nakreslil tak,
      jak ho rodina kreslí sama. Rozložený stav si po přepisu položí
      kokonut.js při dalším ťuknutí; do té chvíle se stoh vrací do
      složeného, protože obsah se změnil a rozklad patřil starému. */
  function polozStoh(host) {
    var karty = [].slice.call(host.querySelectorAll('.q-stoh-karta'));
    var n = karty.length;
    host.setAttribute('aria-expanded', 'false');
    karty.forEach(function (k, i) {
      k.style.setProperty('--kx', (i * 10 - (n - 1) * 5) + 'px');
      k.style.setProperty('--ky', (i * 2) + 'px');
      k.style.setProperty('--kr', (i * 1.5) + 'deg');
      k.style.setProperty('--i', String(i));
      k.style.zIndex = String(n - i);
    });
    // Výška obalu podle karty, jinak by po přepisu zůstala ležet ta
    // z minulého obsahu: karty jsou absolutní, takže obal sám nic
    // nezměří. Navrch jde přesně vějíř, tedy 2 body na kartu (poslední
    // sedí o (n minus 1) krát 2 níž), a 2 body na stín.
    // Naměřeno na 402: karta 128 bodů, obal držel 210 z rodiny, tedy
    // 82 bodů díry pod stohem. S paušálními 12 body navrch vyrostla
    // díra Proposals ze 40 na 48 bodů (brána mezery.js, snímek proti
    // stavu), s vějířem na míru je to 128 + 4 + 2 = 134.
    if (karty[0]) {
      host.style.minHeight = (karty[0].offsetHeight + (n - 1) * 2 + 2) + 'px';
    }
  }

  O.nabidky = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var filtr = e.target.closest('[data-proposal-filter]');
        if (filtr) {
          el.dataset.proposalFilter = filtr.dataset.proposalFilter;
          O.nabidky.kresli(el);
          return;
        }
        // Karta rozloženého stohu otevře tutéž nabídku jako řádek
        // v seznamu. Na složeném stohu se neděje nic: první ťuknutí
        // patří rozkladu, který si obsluhuje kokonut.js, a otevřít
        // nabídku ze štosu, ve kterém je vidět jen vrchní karta, by
        // znamenalo otevírat naslepo.
        var karta = e.target.closest('.q-stoh-karta[data-id]');
        if (karta) {
          var stoh = karta.closest('.q-stoh');
          if (stoh && stoh.getAttribute('aria-expanded') === 'true') {
            tukniNaNabidku(karta.dataset.id);
          }
          return;
        }
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        if (b.dataset.akce === 'posun') prerovnejNabidky(el, b.dataset.id);
        if (b.dataset.akce === 'nova') zapisNabidku(b);
      });
    },

    kresli: function (el) {
      var poradi = poradiNabidek();
      var ceka = 0, mlcici = 0, nejdele = 0;
      poradi.forEach(function (x) {
        if (x.n.stav !== 'odeslaná') return;
        ceka += x.n.cena;
        if (!mlci(x.n)) return;
        mlcici++;
        nejdele = Math.max(nejdele, x.ticho);
      });

      var soucet = cislo(ceka);
      var host = p(el, 'ceka');
      if (host) {
        // Nad deset milionů se číslo do šířky panelu nevejde. Zmenší se
        // počítadlo, ne panel.
        host.classList.toggle('uzke', soucet.replace(/[^0-9]/g, '').length >= 8);
        // Hlavní číslo obrazovky, tak jede odometrem: kola se protočí
        // zprava doleva a západka dosedne, až doběhne to poslední.
        P.odometr(host, soucet);
      }

      // Štítek drží ticho, ne počet nabídek. Když nemlčí nikdo, přijde
      // o barvu a text to napíše, protože barva nesmí nést údaj sama.
      // Do 20. srpna to byla doutnavka; kontrolka jako doutnavka odešla
      // s metaforou přístroje a doktrína za ni dosazuje štítek se slovem
      // (03-design.md, tabulka Co se stalo se starými předměty).
      barvaStitku(p(el, 'tichoStav'),
        mlcici ? (nejdele >= TICHO_POPLACH ? 'pozor' : 'varovani') : '');
      pis(el, 'ticho', mlcici
        ? mlcici + ' silent ' + D.dnu(nejdele)
        : (ceka ? 'clock running' : 'nobody silent'));

      // Posun stavu mění pořadí seznamu, protože nahoře leží to, co mlčí
      // nejdéle. Řádek proto na nové místo dojede, nepřeskočí: jinak by
      // odpovězená nabídka z jednoho místa zmizela a na druhém se objevila.
      el.querySelectorAll('[data-proposal-filter]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.proposalFilter === (el.dataset.proposalFilter || '')));
      });
      var viditelne = poradi.filter(function (x) { return !el.dataset.proposalFilter || x.n.stav === el.dataset.proposalFilter; });
      var tlacitkoNova = p(el, 'nabidkaNova');
      if (tlacitkoNova) tlacitkoNova.hidden = viditelne.length === 0;
      var bezKlientu = !D.db.klienti || D.db.klienti.length === 0;
      var akcePrazdne = bezKlientu
        ? '<button class="q-btn tichy" type="button" data-go="klienti">Add a client</button>'
        : '<button class="q-btn tichy" type="button" data-akce="nova">Log a proposal</button>';
      seznam(p(el, 'seznam'), viditelne.map(function (x) {
        return { klic: x.n.id, kod: polozkaNabidky(x) };
      }), prazdno(
        bezKlientu ? 'Add a client first' : 'No proposals',
        bezKlientu
          ? 'Every proposal needs a client. Add a client card to continue.'
          : 'Log what you sent, watch how long it lies.',
        bezKlientu ? 'klienti' : 'nabidky',
        bezKlientu ? 'briefcase' : 'file-text',
        vPrazdne(akcePrazdne)));

      kresliStoh(el, poradi);

      var u = uspesnost();
      var duvod = nejcastejsiDuvod();
      /* ÚSPĚŠNOST SE SPOČÍTÁ PŘED OČIMA (motion.dev/docs/animate,
         Motion 12.23; P.spocti v pohyb.js): od třetiny hodnoty na
         celou za 300 ms. Je to jediné číslo obrazovky, které je
         podíl, tedy hodnota, u které se vyplatí vidět, kde skončila;
         částky v seznamu se počítat nesmějí, ty jedou odometrem.
         P.spocti si sama pohlídá, že se nespustí dvakrát do 1 200 ms
         a že je číslo vidět. */
      pisTise(el, 'uspesnost', u.rozhodnuto ? u.podil + ' %' : 'none');
      if (typeof P.spocti === 'function' && u.rozhodnuto) {
        priPrichodu(el, function () { P.spocti(p(el, 'uspesnost')); });
      }
      pis(el, 'duvod', duvod.duvod ? velke(duvod.duvod) : 'none');
      kresliVzorek(el);
      kresliStavy(el, poradi);
      kresliBilanci(el);
      slozeni(p(el, 'crmFronta'), frontaSouhrnKod());

      priPrichodu(el, function () { P.lamely(p(el, 'seznam')); });
    }
  };

  // ============================================================
  // SLIBY
  //
  // Co jsem komu slíbil a do kdy. Prošlé jsou nahoře, ne schované:
  // schovat prošlý slib by znamenalo udělat z nástroje kamaráda,
  // který mlčí.
  // ============================================================

  // Čtyři lhůty místo psaní data. Termín je povinný, tak se nevypisuje,
  // ale vybírá: bez vybrané lhůty slib nevznikne.
  var LHUTY = [
    { nadpis: 'Today', dnu: 0 },
    { nadpis: 'Tomorrow', dnu: 1 },
    { nadpis: 'In three days', dnu: 3 },
    { nadpis: 'In a week', dnu: 7 }
  ];

  /** Stav slibu. Hoří všechno, co má termín do 24 hodin, tedy dnes,
      zítra a co je prošlé. Je to stejná lhůta jako v hori() v data.js,
      aby panel a tenhle seznam říkaly totéž. */
  function stavSlibu(s) {
    if (!s.termin) return { zbyva: 0, proslo: false, hori: !s.splneno, text: 'no deadline' };
    var r = Math.round((D.zDne(s.termin) - D.dnes()) / D.DEN);
    return {
      zbyva: r,
      proslo: r < 0,
      hori: r <= 1 && !s.splneno,
      text: s.splneno ? 'done' : (r < 0 ? D.dnu(-r) + ' late' : D.zbyva(s.termin))
    };
  }

  /** Řazení. Nesplněné podle termínu vzestupně, takže prošlé leží první.
      Splněné propadnou dolů a mezi sebou jdou od nejčerstvějšího. */
  function poradiSlibu() {
    return D.db.sliby.slice().sort(function (a, b) {
      if (!a.splneno !== !b.splneno) return a.splneno ? 1 : -1;
      if (a.termin === b.termin) return 0;
      if (a.splneno) return a.termin < b.termin ? 1 : -1;
      return a.termin < b.termin ? -1 : 1;
    });
  }

  // Splněných se vypíše jen pár. Zbytek se nezamlčí, jen se sečte:
  // odškrtnutý slib je doklad, ne obsah, na který se dívám každý den.
  var SPLNENYCH_STROP = 4;

  /** Majitel na řádku. Kreslí se, jen když přístroj o víc lidech opravdu
      ví: dokud je všechno moje, je jméno u každého řádku stejný šum jako
      filtr, který nemá co přepínat. Ťuknutím se slib přiřadí, což je
      totéž gesto jako změna cíle zápisu na Panelu, tedy ťuknutí na
      popisek, ne formulář. */
  function znackaMajitele(s) {
    return '<b class="majitel" data-akce="prirad" data-id="' + esc(s.id) + '">' +
      esc(D.jmenoCloveka(s.kdo) || 'nobody') + '</b>';
  }

  /** Řádek slibu: .q-polozka se zaškrtávátkem (.q-zatrzitko) a štítkem
      termínu (.q-chip), tedy tři součástky z knihovny a nic vlastního.

      BARVA ŠTÍTKU ZNAMENÁ BLÍZKOST TERMÍNU. Prošlé pozor, dnešek a zítřek
      varování, dál bez barvy, splněné úspěch. Text je ve štítku celý
      ("prošlo před 2 dny", "dnes", "splněno"), takže barva nenese údaj
      sama. Do 20. srpna to říkala doutnavka (.lamp) a plná tuš na termínu;
      kontrolka jako doutnavka odešla s metaforou přístroje a doktrína za
      ni dosazuje štítek se slovem (03-design.md).

      Zaškrtávátko je vlastní tlačítko uvnitř řádku, ne kresba: bez něj se
      slib nedá odškrtnout z klávesnice. Nese tutéž akci i tentýž klíč jako
      řádek, takže je jedno, co closest v obsluze najde dřív. */
  function polozkaSlibu(s, tym) {
    var st = stavSlibu(s);
    var komu = s.komu ? D.jmenoKlienta(s.komu) : '';
    var zivych = s.komu ? D.db.zakazky.filter(function (z) {
      return z && z.klient === s.komu && z.faze < 6;
    }).length : 0;
    var vazba = zivych ? ' · ' + zivych + (zivych === 1 ? ' live job' : ' live jobs') : '';
    // Kazdy slib ukazuje vlastnika, termin a vazbu na zakazku. Co chybi,
    // to se dopise slovem, ne prepise v datech: chybejici vlastnik je
    // 'nobody' s prirazenim, chybejici vazba je 'No linked job', chybejici
    // termin uz nese stitek 'no deadline' ze stavSlibu(). Slib z radaru
    // (data.js, prijme) vlastnika v datech nema, proto tu musi byt videt.
    var majitel = (tym || !s.kdo) ? znackaMajitele(s) : '';
    var prace = komu ? esc(komu + vazba) : 'No linked job';
    var pod = prace + (majitel ? ', ' + majitel : '');
    var barva = s.splneno ? ' uspech'
      : (st.proslo ? ' pozor' : (st.hori ? ' varovani' : ''));
    // data-popis-prava je nápis vrstvy pod řádkem při přejezdu prstem
    // (P.prejezd v pohyb.js, motion.dev/docs/react-drag). Splněný slib
    // se přejezdem vrací mezi otevřené, takže se nápis mění: gesto je
    // přepínač, ne úkon, přesně jako ťuknutí do krabičky.
    /* ÚKONY POD ŘÁDKEM (q-svih, knihovna.css:4326, vzorník 101; chování
       v soucastky.js pod značkou data-svih). Tah doleva odkryje dva
       úkony, které se do řádku nevejdou. Do dneška po řádku jel
       P.prejezd z pohyb.js: jeden směr, jeden úkon a po tahu nic, na co
       by se dalo ťuknout, takže kdo gesto neznal, nedozvěděl se o něm.
       Přejezd na tomhle seznamu skončil, viz komentář v sestav().

       BUBLINA U KRABIČKY (q-bublina, knihovna.css:2093, značka
       data-napoveda). Zaškrtávátko je na téhle obrazovce jediné
       tlačítko bez textu a do dneška u něj nestála ani jedna bublina:
       jméno znal jenom odečítač. */
    return '<div class="q-svih" data-svih>' +
      '<span class="q-svih-akce">' +
      '<button class="uspech" type="button" data-akce="splnit" data-id="' +
      esc(s.id) + '">' + (s.splneno ? 'Undo' : 'Done') + '</button>' +
      '<button class="klidna" type="button" data-akce="prirad" data-id="' +
      esc(s.id) + '">Assign</button>' +
      '</span>' +
      '<div class="q-polozka klik slib q-svih-obsah' + (s.splneno ? ' hotovo' : '') +
      '" data-akce="splnit" data-id="' + esc(s.id) + '">' +
      '<button class="q-zatrzitko" type="button" role="checkbox" aria-checked="' +
      (s.splneno ? 'true' : 'false') + '" aria-label="' +
      esc(veta(s.text) || 'Promise') + '" data-napoveda="' +
      (s.splneno ? 'Back to pending' : 'Mark it done') + '"' +
      ' data-akce="splnit" data-id="' + esc(s.id) + '"><i class="znak"></i></button>' +
      '<span class="telo">' +
      '<span class="co">' + esc(veta(s.text) || 'Promise') + '</span>' +
      (pod ? '<span class="komu">' + pod + '</span>' : '') + '</span>' +
      '<span class="akce"><span class="q-chip mala' + barva + '">' +
      esc(st.text) + '</span></span></div></div>';
  }

  // Filtr Já a Všichni je dvojice skutečných tlačítek nad seznamem
  // a kreslí se jen tehdy, když je v seznamu víc lidí než jeden. Nad
  // prázdnou appkou se proto nekreslí vůbec: přepínač nad nulou řádků
  // je šum. Slot se v takovém případě nechá prázdný.
  //
  // Třída neu-btn je stejná smlouva jako ve fragmentu a drží cíl 44
  // bodů. Samotná stará třída kdo nechávala prohlížeč vykreslit tlačítka
  // vysoká jen 20 bodů. Kdo zůstává jako háček pro stav a pohyb.
  //
  // Poloha se do značek nepíše, přehazuje se až třídou. Kdyby ji nesl
  // zápis, přepnutí by slova přepsalo a prstu by to bylo jedno, ale
  // klávesnici ne: zaostření by spadlo z tlačítka, které se právě
  // stisklo, na začátek obrazovky.
  var KOD_FILTRU =
    '<button class="neu-btn kdo" type="button" data-akce="kdo" data-kdo="ja">Mine</button>' +
    '<button class="neu-btn kdo" type="button" data-akce="kdo" data-kdo="vsichni">Everyone</button>';

  function kresliFiltr(el, klic, kresli) {
    var host = slozeni(p(el, 'filtr'), kresli ? KOD_FILTRU : '');
    if (!host) return;
    var ted = D.filtr(klic);
    host.querySelectorAll('[data-kdo]').forEach(function (b) {
      var on = b.dataset.kdo === ted;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function seznamSlibu(vse) {
    var tym = D.jsouCizi(D.db.sliby);
    var otevrene = vse.filter(function (s) { return !s.splneno; });
    var splnene = vse.filter(function (s) { return s.splneno; });
    if (!vse.length) {
      // Prázdno má dvě příčiny a každá si zaslouží jinou větu. Nad
      // filtrem Já je prázdno jenom moje, tým může mít práce dost.
      return D.filtr('sliby') === 'ja' && D.db.sliby.length
        ? prazdno('You owe nobody',
            'Switch to Everyone to see what the others promised.', 'sliby',
            'check-circle')
        : prazdno('You owe nobody',
            'An empty list is good news. Log a promise the moment you make it.',
            'sliby', 'check-circle');
    }
    var kod = otevrene.map(function (s) { return polozkaSlibu(s, tym); }).join('') +
      splnene.slice(0, SPLNENYCH_STROP).map(function (s) {
        return polozkaSlibu(s, tym);
      }).join('');
    if (splnene.length > SPLNENYCH_STROP) {
      kod += '<div class="vic">and ' + (splnene.length - SPLNENYCH_STROP) +
        ' more done</div>';
    }
    if (!otevrene.length) {
      kod = prazdno('All done', 'Nothing pending. The done ones lie below.',
        'sliby', 'check-circle') + kod;
    }
    return kod;
  }

  /** Přiřazení slibu. Výběr z lidí, ne formulář, a nepřiřazeno je
      poctivá volba: slib, který nikomu nespadl, je vidět všem. */
  function zeptejSeNaMajitele(id) {
    var a = A();
    var s = D.db.sliby.filter(function (x) { return x.id === id; })[0];
    if (!a || !s) return;
    var volby = D.lide().map(function (c) {
      return {
        nadpis: c.jm,
        pod: c.id === s.kdo ? 'holds it now' : (c.id === D.ja() ? 'that is me' : ''),
        kdo: c.id
      };
    });
    volby.push({ nadpis: 'Nobody', pod: 'promise stays unassigned', kdo: '' });
    a.vyber('Who promised it', volby, function (v) {
      D.prirad('sliby', id, v.kdo);
      Z.cvak('kov');
      rekni(v.kdo ? 'Promise is ' + D.jmenoCloveka(v.kdo) : 'Promise has no owner');
    });
  }

  /** Nový slib ve dvou krocích, věta a lhůta. Zavřením druhého kroku slib
      nevznikne, a to je záměr: slib bez termínu je přání, ne závazek. */
  function zeptejSeNaSlib(komu, jmeno) {
    var a = A();
    if (!a) return;
    a.dialog(jmeno ? 'Promise, ' + jmeno : 'New promise', 'What did you promise',
      function (text) {
      var co = veta(text, 90);
      if (!co) { rekni('An empty promise is not one'); return; }
      a.vyber('By when', LHUTY.map(function (l) {
        var kdy = D.den(D.posun(D.dnes(), l.dnu));
        return { nadpis: l.nadpis, pod: D.datum(kdy), termin: kdy };
      }), function (v) {
        novySlib(co, v.termin, komu || null);
        Z.cvak('cedule');
        rekni('Promised, ' + D.zbyva(v.termin));
      });
    });
  }

  // ============================================================
  // PENDING
  //
  // Jedna obrazovka na všechno, co visí. Podle mapy sloučení
  // (docs/16-backlog.md, položka 12) pohlcuje Promises, Proposals
  // a Dnešek z Panelu.
  //
  // PROČ TO JDE SLOUČIT. Slib a nabídka jsou tentýž tvar: věta,
  // protějšek, lhůta a jediná otázka "ozve se to samo, nebo to musím
  // zvednout já". Volič měl proto dvě polohy a od vlny 18 (C6) tři:
  // Today je fronta hovorů z D.dnesObvolat(). Pod ním stojí jeden
  // seznam, jedno hlavní číslo a jedno tlačítko, které mění jen sloveso.
  //
  // Poloha se drží v paměti modulu, ne v datech. Je to poloha ruky nad
  // deskou, ne vlastnost dat: po zavření appky se má obrazovka otevřít
  // na tom, co dlužím já, protože to je otázka, se kterou se sem chodí.
  // Do db by to navíc přibylo jako pole, které nemá co dělat v záloze
  // ani ve frontě na server.
  // ============================================================

  var poloha = 'sliby';

  /** Jezdec voliče. Poloha se do značek nepíše slovem, přehazuje se třídou
      a dvěma vlastnostmi drážky: kolik segmentů se o ni dělí a pod kterým
      jezdec stojí. Kdyby ji nesl zápis, přepnutí by slova přepsalo a prstu
      by to bylo jedno, ale klávesnici ne: zaostření by spadlo z tlačítka,
      které se právě stisklo, na začátek obrazovky. */
  function kresliVolic(el) {
    var host = el.querySelector('[data-rada="poloha"]');
    if (!host) return;
    var segy = host.querySelectorAll('[data-akce="poloha"]');
    var kde = 0;
    segy.forEach(function (b, i) {
      var on = b.dataset.id === poloha;
      if (on) kde = i;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    host.style.setProperty('--segu', String(segy.length));
    host.style.setProperty('--seg', String(kde));
  }

  /** Dnešek. Sliby na dnes a čekající Inbox, tedy jediná věc, kterou uměl
      Panel a nikdo jiný ne. Klíč nese slib sám, u Inboxu stačí jeden: je to
      pořád tentýž řádek, jen s jiným počtem. */
  function kresliDnesek(el) {
    var radky = D.dnesek().map(function (u) {
      return {
        klic: 'slib:' + u.slib,
        kod: radek(esc(u.text), '<span class="muted">' + esc(u.hodnota) + '</span>')
      };
    });
    var ceka = D.nezarazene().length;
    if (ceka) {
      radky.push({
        klic: 'inbox',
        kod: radek('In Inbox', esc(D.kusy(ceka, 'note')), ' data-go="hromadka"')
      });
    }
    seznam(p(el, 'dnesek'), radky,
      prazdno('Nothing due today', 'No promise, no loose note.', 'sliby',
        'check-circle'));
  }

  /** Hlavní číslo obrazovky. Jedno na obě polohy, protože hlavní čtení je
      jedno: mění se veličina, ne role. Jednotka se píše taky, jinak by
      trojka ve Slíbeno a čtyřicet tisíc v Nabídkách vypadaly jako totéž. */
  function hlava(el, popisek, cislice, jednotka, odometrem) {
    pis(el, 'hlavaPopis', popisek);
    var host = p(el, 'hlava');
    var pole = p(el, 'hlavaCislo');
    // Nad deset milionů se číslo do šířky dráhy nevejde. Zmenší se
    // počítadlo o celý stupeň stupnice, ne panel.
    if (host) host.classList.toggle('uzke', cislice.replace(/[^0-9]/g, '').length >= 8);
    if (pole) {
      // Přepnutí polohy mění veličinu, ne hodnotu, takže se počítadlo
      // vynuluje. Bez toho se do sebe zapletou dvě mechaniky: odometr si
      // drží válce v data-odo, tichá změna hodnotu v data-cislo, a když
      // se hodnota náhodou shoduje, tichá změna se vůbec nespustí a na
      // desce zůstanou viset válce s cizím číslem. ZMĚŘENO v prohlížeči:
      // přepnutí z Nabídek (48 000 v odometru) zpátky na Slíbeno (2)
      // nechalo na hlavním čísle stát 48 000, protože v data-cislo byla
      // pořád dvojka z minula.
      var rezim = odometrem ? 'odo' : 'ticho';
      if (pole.dataset.rezim !== rezim) {
        pole.dataset.rezim = rezim;
        pole.className = '';
        pole.textContent = '';
        delete pole.dataset.odo;
        delete pole.dataset.cislo;
      }
      if (odometrem) P.odometr(pole, cislice);
      else P.zmena(pole, cislice);
    }
    pis(el, 'hlavaJednotka', jednotka);
  }

  /** Kontext k seznamu nabídek: úspěšnost, na čem obchod padá, a vzorek
      pro Runway. Skládá se jedním zápisem, protože v poloze Slíbeno se
      nekreslí vůbec, a prázdný blok v boku by byl díra po ničem. */
  function kontextNabidek() {
    var u = uspesnost();
    var duvod = nejcastejsiDuvod();
    return '<div class="stats divided">' +
      '<div class="stat"><div class="n tab">' +
      esc(u.rozhodnuto ? u.podil + ' %' : 'none') + '</div>' +
      '<span class="lbl" title="Share accepted of decided proposals">Win rate</span></div>' +
      '<div class="stat"><div class="n">' +
      esc(duvod.duvod ? velke(duvod.duvod) : 'none') + '</div>' +
      '<span class="lbl" title="Most common reason for a no">Lost on</span></div>' +
      '</div>';
  }

  /** Druhý bok Nabídek: vzorek pro Runway a věta o tom, čí číslo výhled
      právě používá. Do 21. srpna stál pod prvním blokem v témže sloupci;
      vlastní bok z něj dělá vlastní sloupec, protože je to odpověď na
      jinou otázku (čemu ve výhledu věřit) než úspěšnost nad ním. */
  function kontextVzorku() {
    var v = vzorek();
    var polic = '';
    for (var i = 0; i < VZOREK_DOST; i++) {
      polic += i < v.pocet ? '<i class="done"></i>' : '<i></i>';
    }
    return '<span class="lbl">Runway sample</span>' +
      '<div class="hstack mt1"><div class="phases vzorek grow" role="img" ' +
      'aria-label="Runway sample, ' + v.pocet + ' of ' + VZOREK_DOST +
      ' answered proposals' + (v.vlastni ? ', own weight' : ', borrowed weight') + '">' +
      polic + '</div>' +
      '<span class="lbl nowrap">' +
      esc(v.vlastni ? String(v.pocet) : v.pocet + ' of ' + VZOREK_DOST) +
      '</span></div>' +
      '<div class="pod mt1">' + esc(popisVzorku(v)) + '</div>';
  }

  /** Bok Due v poloze Slíbeno. Rozpad otevřených slibů podle toho, jak
      blízko je termín. Je to táž stupnice, jakou nesou štítky v seznamu,
      jen sečtená: pozor prošlé, varování dnešek a zítřek. */
  function kontextLhut(vidim) {
    var otevrene = vidim.filter(function (s) { return !s.splneno; });
    var proslo = 0, dnes = 0, tyden = 0;
    otevrene.forEach(function (s) {
      var st = stavSlibu(s);
      if (!s.termin) return;
      if (st.proslo) { proslo++; return; }
      // DNES JE DNES, NE DNES A ZÍTRA. Do 28. srpna tu stálo zbyva <= 1
      // a box "Due today" tím počítal i zítřejší sliby. Na jedné
      // obrazovce si pak dvě součástky protiřečily: týž slib se
      // započítal do čísla "Due today" a zároveň se vypsal v seznamu
      // "Tomorrow, queue". Zítřek má vlastní box, tenhle je o dnešku.
      if (st.zbyva === 0) { dnes++; return; }
      if (st.zbyva <= 7) tyden++;
    });
    return '<div class="stats divided">' +
      '<div class="stat"><div class="n tab">' + proslo + '</div>' +
      '<span class="lbl">Overdue</span></div>' +
      '<div class="stat"><div class="n tab">' + dnes + '</div>' +
      '<span class="lbl">Due today</span></div>' +
      '<div class="stat"><div class="n tab">' + tyden + '</div>' +
      '<span class="lbl">This week</span></div>' +
      '</div>';
  }

  /** Bok Recently done v poloze Slíbeno. Odškrtnutý slib propadne pod
      seznam a je z něj doklad; tady je vidět, že se něco stalo, aniž by
      se muselo rolovat. Bere se z celého seznamu, ne z vyfiltrovaného:
      hotová práce je hotová, ať ji odškrtl kdokoliv. */
  function kontextHotovych(vsechny) {
    var hotove = vsechny.filter(function (s) { return s.splneno; });
    var kod = hotove.length
      ? hotove.slice(0, BOK_STROP).map(function (s) {
          return radek(esc(veta(s.text, 28) || 'Promise'),
            '<span class="muted">' + esc(s.termin ? D.datumKratce(s.termin) : '') +
            '</span>');
        }).join('')
      : radek('<span class="muted">Nothing done yet</span>', '');
    return '<span class="lbl">Recently done</span>' +
      '<div class="list tight mt1">' + kod + '</div>';
  }

  /** Čtvrtý bok Pending: co splnit zítra a jak jsou na tom sliby celkem.
      Dnešek v prvním boku říká jen dnešek; zítra stojí vedle něj, protože
      to je práce, na kterou se má člověk připravit večer. Přehled stavů
      pod tím počítá z celé databáze, ne z vyfiltrovaného seznamu: kolik
      závazků stojí otevřených, kolik je za mnou a kolik z nich nikdo
      nevlastní. Stojí v obou polohách voliče, protože sliby existují
      i tehdy, když zrovna čtu nabídky. */
  function kontextZitra() {
    var otevrene = [], zitra = [];
    D.db.sliby.forEach(function (s) {
      if (s.splneno) return;
      otevrene.push(s);
      if (s.termin && stavSlibu(s).zbyva === 1) zitra.push(s);
    });
    var radky = zitra.length
      ? zitra.slice(0, BOK_STROP).map(function (s) {
          var komu = s.komu ? D.jmenoKlienta(s.komu) : '';
          return radek(esc(veta(s.text, 24) || 'Promise'),
            '<span class="muted">' + esc(komu || D.jmenoCloveka(s.kdo) || '') +
            '</span>');
        }).join('')
      : radek('<span class="muted">Nothing due tomorrow</span>', '');
    return '<span class="lbl">Tomorrow · queue</span>' +
      '<div class="list tight mt1">' + radky + '</div>' +
      '<span class="lbl mt3">Promises · states</span>' +
      '<div class="list tight mt1">' +
      radek('Open', '<span class="tab">' + otevrene.length + '</span>') +
      radek('Done', '<span class="tab">' + (D.db.sliby.length - otevrene.length) + '</span>') +
      radek('Unassigned', '<span class="tab">' +
        otevrene.filter(function (s) { return !s.komu; }).length + '</span>') +
      '</div>';
  }

  /* ODŠKRTNUTÍ JAKO JEDEN DĚJ (motion.dev/docs/animate, oddíl
     Timeline sequences, Motion 12.23; P.sled v pohyb.js).

     Do 2. září se odškrtnutí rozpadlo na tři nezávislé věci: krabička
     přebarvila, seznam se překreslil a řádek se objevil o kus níž mezi
     splněnými. Sled to sváže: razítko na krabičce (scale 1,26 za
     280 ms), zamáčknutí řádku at '<', tedy současně, a odjezd o 64
     bodů at '+40'. Součet 280 + 40 + 100 = 420 ms, tedy přesně na
     stropu; P.sled si zpoždění sám ořeže, kdyby se doby změnily.

     ODJEZD JEN TEHDY, KDYŽ ŘÁDEK OPRAVDU ODEJDE. Filtr Mine a
     Everyone zůstává, takže odškrtnutý slib obvykle jen spadne mezi
     splněné pod seznamem a je pořád vidět; odjet o 64 bodů a vrátit
     se by byl pohyb, který nic nesděluje (vkus P1). Odjezd se proto
     hraje jen při vracení mezi otevřené, kdy řádek z místa opravdu
     zmizí.

     Data se mění AŽ po prvních dvou krocích: D.splnSlib() překreslí
     obrazovku a starý řádek zmizí z dokumentu, takže by animace na
     něm doběhla do prázdna. */
  function splnZeSeznamu(b) {
    if (!b) return;
    // Odškrtnutí se dá vzít zpátky, proto je to přepínač a ne úkon.
    // Splněný slib je doklad, ne smazaný řádek. Stav se čte ze
    // zaškrtávátka uvnitř řádku, protože closest může vrátit obojí:
    // ťuknutí do krabičky vrátí tlačítko, ťuknutí do věty řádek.
    // Ťuknutí přijde ze tří míst: z krabičky, ze samotného řádku
    // a nově i z úkonu POD řádkem, který je krabičce sourozencem, ne
    // potomkem. Bez druhé větve by closest vrátil tlačítko a věta
    // o výsledku by mluvila obráceně.
    var obal = b.closest('.q-svih');
    var radek = b.closest('.q-polozka') ||
      (obal ? obal.querySelector('.q-polozka') : null) || b;
    var krabicka = radek.querySelector('.q-zatrzitko');
    var splneno = !!krabicka && krabicka.getAttribute('aria-checked') === 'true';
    var id = b.dataset.id;

    function zapis() {
      D.splnSlib(id);
      Z.cvak(splneno ? 'guma' : 'kov');
      rekni(splneno ? 'Back to pending' : 'Done');
    }

    if (typeof P.sled !== 'function' || P.bezPohybu()) { zapis(); return; }
    var kroky = [];
    if (krabicka) {
      kroky.push([krabicka,
        [{ transform: 'scale(1)' }, { transform: 'scale(1.26)', offset: 0.45 },
         { transform: 'scale(1)' }],
        { doba: 280 }]);
    }
    kroky.push([radek,
      [{ transform: 'scale(1)' }, { transform: 'scale(0.97)', offset: 0.5 },
       { transform: 'scale(1)' }],
      { at: '<', doba: 280 }]);
    if (splneno) {
      kroky.push([radek,
        [{ transform: 'none', opacity: 1 },
         { transform: 'translate3d(0,64px,0)', opacity: 0 }],
        { at: '+40', doba: 100 }]);
    }
    P.sled(kroky).then(zapis);
  }

  /* FILTR PŘEROVNÁ, NEPŘEPÍŠE (motion.dev/docs/react-layout-animations,
     Motion 12.23; P.prerovnej). Přepnutí Mine a Everyone mění délku
     seznamu i čísla v boku; řádek, který zůstal, dojede na nové místo
     a jen ten, který přibyl, přijede. Měří se seznam i oba boky naráz,
     protože táž změna hne všemi třemi. */
  function prerovnejSliby(el) {
    var hosty = [p(el, 'seznam'), p(el, 'kontext'), p(el, 'kontext2')]
      .filter(function (x) { return !!x; });
    if (!hosty.length || typeof P.prerovnej !== 'function') { projev(); return; }
    P.prerovnej(hosty, projev, { rodina: 'plachta', jenPoloha: true });
  }

  /** Prstenec splněných z daných v hlavě (K.prstenec, kresba.js).
      Jeden akcent: splněné jsou akcent, otevřené dráha. Střed nese
      poměr slovem, protože prstenec sám poměr neřekne přesně.

      Klíč proti překreslení naprázdno: dojezd prstence trvá 0,4 s
      a kresli() běží při každé změně dat, takže by se oblouk točil
      pořád dokola. Táž věta jako u prstence na Cash.

      DRUHÁ CESTA K HODNOTĚ je datová tabulka, ne legenda. Legenda by
      v téhle hlavě stála pořád viditelná, tedy tytéž dvě čísla dvakrát
      na výšku, zatímco tabulka je zavřený <details> a čte se jen tehdy,
      když o ni člověk požádá (05-graf.js:665). Proto legenda:false zůstává
      a tabulka bere řádky ze stejného seznamu dílů, který kresba kreslí.
      Stav, který se nekreslí, musí tabulku uklidit: prstenec vrací dřív,
      než doběhne pouzijVrstvu() (kresba.js:3775 proti :3972), takže by
      tabulka minulého vykreslení visela dál vedle prázdna. Tytéž veřejná
      dvířka, která používá kresba. */
  function kresliPrstenecSlibu(el, vsechny, ukaz) {
    var host = p(el, 'hlavaPrstenec');
    var K = window.Etalon.kresba;
    if (!host) return;
    if (!ukaz || !K || !K.prstenec) { host.textContent = ''; delete host.dataset.prstenec; prstenecBezDat(host); return; }
    var hotovo = vsechny.filter(function (s) { return s.splneno; }).length;
    var dily = prstenecDilySlibu(hotovo, vsechny.length - hotovo);
    if (!vsechny.length) { host.textContent = ''; delete host.dataset.prstenec; prstenecBezDat(host); return; }
    var klic = hotovo + '/' + vsechny.length;
    if (host.dataset.prstenec === klic) return;
    host.dataset.prstenec = klic;
    K.prstenec(host, {
      sirka: 96, vyska: 96, dily: dily,
      stred: klic, stredPopis: 'kept', legenda: false, linecap: 'round',
      popis: 'Promises kept, ' + hotovo + ' of ' + vsechny.length,
      prazdno: 'Nothing promised yet',
      souhrn: hotovo + ' of ' + vsechny.length + ' promises kept, ' + Math.round(hotovo / vsechny.length * 100) + ' %',
      tabulka: dily.map(function (d) { return { popis: d.jmeno, hodnota: String(d.hodnota) }; }),
      nadpisTabulky: 'Promises kept'
    });
  }

  /** Poloha Today (vlna 18, C6): koho dnes obvolat. Řádky, koše a oba
      boky skládá deník (42-denik.js) z D.dnesObvolat(); tady se jen
      sází hlava, štítek a seznam týmž nářadím jako u slibů. Nad
      zkušebními daty projdi.js jsou to 4 řádky (3 po termínu, 1 dnes);
      prázdný stav je hlavní stav a říká "Nothing to call today". Filtr
      Já a Všichni i prstenec patří slibům a v téhle poloze mizí,
      stejně jako u nabídek. */
  function kresliDnes(el, kontext, kontext2) {
    var dn = DN();
    var d = dn ? dn.dnes() : {
      radky: [], kose: { proslo: 0, dnes: 0, tyden: 0, pozdeji: 0 }, kontext: '', kontext2: ''
    };
    var kolik = d.radky.length;
    hlava(el, 'To call', String(kolik), kolik === 1 ? 'client' : 'clients', false);
    barvaStitku(p(el, 'znameniStav'), d.kose.proslo ? 'pozor' : (kolik ? 'varovani' : ''));
    pis(el, 'znameni', d.kose.proslo
      ? d.kose.proslo + ' overdue'
      : (kolik ? kolik + ' due today' : 'nobody to call'));
    kresliFiltr(el, 'sliby', false);
    kresliPrstenecSlibu(el, [], false);
    slozeni(kontext, d.kontext);
    slozeni(kontext2, d.kontext2);
    seznam(p(el, 'seznam'), d.radky, prazdno(
      'Nothing to call today',
      'Promises due, silent proposals and next steps line up here.',
      'sliby', 'check-circle'));
  }

  O.sliby = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        // Vnitřní cíl vyhrává. Jméno majitele leží uvnitř řádku, který
        // odškrtává, a closest vrátí ten bližší, takže se ťuknutím na
        // jméno slib nesplní.
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        var akce = b.dataset.akce;
        if (akce === 'poloha') {
          if (poloha === b.dataset.id) return;
          poloha = b.dataset.id;
          Z.cvak('kov');
          projev();
          return;
        }
        // Jedno tlačítko dole, dvě slovesa. Které, to říká poloha voliče.
        if (akce === 'novy') {
          if (poloha === 'nabidky') zapisNabidku(b);
          else zeptejSeNaSlib(null, '');
          return;
        }
        if (akce === 'posun') { tukniNaNabidku(b.dataset.id); return; }
        if (akce === 'prirad') { zeptejSeNaMajitele(b.dataset.id); return; }
        if (akce === 'kdo') {
          D.nastavFiltr('sliby', b.dataset.kdo);
          Z.cvak('kov');
          prerovnejSliby(el);
          return;
        }
        if (akce !== 'splnit') return;
        // Řádek s odkrytými úkony se ťuknutím ZAVŘE, neodškrtne.
        // Prst, který si právě odkryl dva úkony, míří na ně, ne na
        // řádek pod nimi; odškrtnout slib mimochodem při zavírání by
        // byl úkon, o který nikdo nežádal.
        var obsah = b.closest('.q-svih-obsah.posunuto');
        if (obsah && !b.closest('.q-svih-akce')) {
          obsah.classList.add('navrat');
          obsah.classList.remove('posunuto');
          obsah.style.transform = '';
          Z.cvak('guma');
          return;
        }
        splnZeSeznamu(b);
      });

      /* PŘEJEZD PRSTEM SKONČIL, ÚKONY POD ŘÁDKEM HO NAHRADILY CELÝ.

         Do dneška tu visel P.prejezd z pohyb.js (motion.dev/docs/
         react-drag): doprava odškrtnout, doleva nic, a po tahu žádný
         prvek, na který by se dalo ťuknout. Řádek teď nese rodinu
         q-svih (knihovna.css:4326) a její obsluhu ze soucastky.js,
         která umí dva úkony, obojí směr a šipky na klávesnici.

         DVA STROJE NA JEDEN TAH BÝT NEMŮŽOU. P.prejezd poslouchá na
         SEZNAMU a píše inline transform na .q-polozka; svih() ze
         soucastky.js poslouchá na .q-svih-obsah, což je od téhle vlny
         tentýž prvek, a píše do téhož transformu. Oba by dostaly týž
         pointermove a přepisovaly si hodnotu snímek po snímku, takže
         by řádek jel podle toho, který posluchač doběhl poslední.
         Přejezd proto na tomhle seznamu končí; jinde v appce (Inbox
         v 30-zapis.js) jede dál beze změny.

         CO SE TÍM ZTRATILO A CO PŘIBYLO. Ztratilo se odškrtnutí tahem
         doprava, přibyly dva úkony místo jednoho, oba viditelné jako
         tlačítko, obsluha klávesnicí a přiřazení, které dosud šlo jen
         přes jméno v podřádku. Ťuknutí do krabičky i do jména zůstává
         beze změny, gesto je zkratka, ne jediná cesta. */
    },

    kresli: function (el) {
      kresliVolic(el);
      kresliDnesek(el);

      var jeNabidka = poloha === 'nabidky';
      var kontext = p(el, 'kontext');
      var kontext2 = p(el, 'kontext2');
      pis(el, 'akce', jeNabidka ? 'Log a proposal' : 'Promise');
      // Zítřek a přehled stavů stojí v obou polohách: sliby běží dál,
      // i když se zrovna dívám na nabídky.
      slozeni(p(el, 'kontext3'), kontextZitra());
      slozeni(p(el, 'workVazby'), kodWorkVazeb());

      if (jeNabidka) {
        var poradi = poradiNabidek();
        var ceka = 0, mlcici = 0, nejdele = 0;
        poradi.forEach(function (x) {
          if (x.n.stav !== 'odeslaná') return;
          ceka += x.n.cena;
          if (!mlci(x.n)) return;
          mlcici++;
          nejdele = Math.max(nejdele, x.ticho);
        });
        hlava(el, 'Awaiting reply', cislo(ceka), 'Kč', true);

        // Štítek drží ticho, ne počet nabídek. Když nemlčí nikdo, přijde
        // o barvu a text to napíše, protože barva nesmí nést údaj sama.
        barvaStitku(p(el, 'znameniStav'),
          mlcici ? (nejdele >= TICHO_POPLACH ? 'pozor' : 'varovani') : '');
        pis(el, 'znameni', mlcici
          ? mlcici + ' silent ' + D.dnu(nejdele)
          : (ceka ? 'clock running' : 'nobody silent'));

        // Filtr Já a Všichni je otázka o slibech, ne o nabídkách: nabídku
        // nikdo nikomu nepřiřazuje. V téhle poloze proto mizí docela.
        kresliFiltr(el, 'sliby', false);
        kresliPrstenecSlibu(el, [], false);
        slozeni(kontext, kontextNabidek());
        slozeni(kontext2, kontextVzorku());

        // Posun stavu mění pořadí seznamu, protože nahoře leží to, co mlčí
        // nejdéle. Řádek proto na nové místo dojede, nepřeskočí.
        seznam(p(el, 'seznam'), poradi.map(function (x) {
          return { klic: x.n.id, kod: polozkaNabidky(x) };
        }), prazdno(
          'No proposals',
          'Log what you sent, watch how long it lies.',
          // Tady bezi stejny stav v poloze Sliby, takze akce nese jmeno,
          // ktere tenhle view zna (O.sliby.sestav, akce novy) a text
          // hlavicky na teto obrazovce.
          'nabidky', 'file-text',
          vPrazdne('<button class="q-btn tichy" type="button" ' +
            'data-akce="novy">Log a proposal</button>')));
      } else if (poloha === 'dnes') {
        kresliDnes(el, kontext, kontext2);
      } else {
        // Filtr se ptá celého seznamu, ne toho vyfiltrovaného: jinak by
        // zmizel v tu chvíli, kdy by se jím schovala poslední cizí položka,
        // a nebylo by se čím vrátit.
        var vsechny = poradiSlibu();
        var vidim = D.podleFiltru('sliby', vsechny);
        // Počet je počet otevřených slibů v tom, na co se dívám. Číslo nad
        // seznamem musí sedět s tím, co je pod ním.
        var otevrene = vidim.filter(function (s) { return !s.splneno; });
        // Jednotka je samotné slovo, ne kusy(): počet už stojí v hlavním
        // čísle vedle ní a kusy() vrací i číslo, takže by na desce stálo
        // "2" a hned za tím "2 sliby".
        var kolik = otevrene.length;
        hlava(el, 'On me', String(kolik), kolik === 1 ? 'promise' : 'promises', false);

        // Štítek drží to, co hoří, tedy termín do 24 hodin. Stejná lhůta
        // jako v hori() v data.js, jinak by panel hlásil oheň, který tenhle
        // seznam nezná. Barva je táž stupnice jako na štítcích termínů
        // v seznamu pod ním: pozor prošlé, varování dnešek a zítřek.
        var hori = otevrene.filter(function (s) { return stavSlibu(s).hori; }).length;
        var proslo = otevrene.filter(function (s) { return stavSlibu(s).proslo; }).length;
        barvaStitku(p(el, 'znameniStav'),
          proslo ? 'pozor' : (hori ? 'varovani' : ''));
        // kusy() vrací i číslo, tak se před ně nic nepíše.
        pis(el, 'znameni', proslo
          ? proslo + ' overdue'
          // "due today" tu být nesmí: hori je oheň do 24 hodin, tedy
          // dnešek i zítřek (viz hori() v data.js). Popisek říkal dnešek
          // a číslo počítalo dva dny.
          : (hori ? hori + ' due within a day' : 'nothing urgent'));

        kresliFiltr(el, 'sliby', D.jsouCizi(D.db.sliby));
        kresliPrstenecSlibu(el, vsechny, true);
        slozeni(kontext, kontextLhut(vidim));
        slozeni(kontext2, kontextHotovych(vsechny));
        slozeni(p(el, 'seznam'), seznamSlibu(vidim));
      }

      priPrichodu(el, function () { P.lamely(p(el, 'seznam')); });
    }
  };

  /* WORK VAZBY. Sliby patri k praci pres klienta: kolik otevrenych slibu,
     kolik zive prace a kolik slibu ma u klienta aspon jednu zivou zakazku.
     Jen cteni z dat, zadna nova vazba. Chipy nese lg. */
  function kodWorkVazeb() {
    var otevrene = D.db.sliby.filter(function (s) { return s && !s.splneno; });
    var zive = D.db.zakazky.filter(function (z) { return z && z.faze < 6; });
    var klientiSeZivou = {};
    zive.forEach(function (z) { if (z.klient) klientiSeZivou[z.klient] = true; });
    var vazanych = otevrene.filter(function (s) {
      return s.komu && klientiSeZivou[s.komu];
    }).length;
    return '<span class="neu-chip">' + otevrene.length +
      (otevrene.length === 1 ? ' open promise' : ' open promises') + '</span>' +
      '<span class="neu-chip">' + zive.length +
      (zive.length === 1 ? ' live job' : ' live jobs') + '</span>' +
      '<span class="neu-chip">' + vazanych + ' tied to jobs</span>';
  }

  // ============================================================
  // CRM, BUSINESS vlna 13
  //
  // Kanban pipeline s vahou, sablony nabidek, fronta follow upu,
  // duvod vyhry a prohry, zdroj zakazky a provize s doporucitelem.
  // Vahy fazi se berou z D.konverze(), tedy z téhož místa jako
  // pipeline() v data.js, aby obe cesty ukazovaly totéž číslo.
  // Jen cteni z D.db a zapisy pres D.zmen().
  // ============================================================

  /** Stejné hranice jako D.pipeline(): fáze 0 až 5 včetně předání,
      od zaplacení dál už zbývající práce do pipeline nepatří. */
  function crmKanban() {
    var v = D.konverze();
    return D.FAZE.map(function (jm, faze) {
      var radky = D.db.zakazky.filter(function (z) { return z && z.faze === faze && faze < 6; })
        .map(function (z) {
          var zbyva = Math.max(0, (Number(z.cena) || 0) - D.vystaveno(z.id));
          var vaha = (v[faze] && v[faze].vaha) || 0;
          var historie = (z.historie || []).filter(function (h) { return h && h.faze === faze && h.kdy; });
          var od = historie.length ? historie[historie.length - 1].kdy : '';
          var dnu = od ? Math.max(0, Math.round((D.dnes() - D.zDne(od)) / D.DEN)) : null;
          return { zakazka: z, zbyva: zbyva, vaha: vaha,
                   dnu: dnu !== null && isFinite(dnu) ? dnu : null,
                   vazene: Math.round(zbyva * vaha) };
        });
      var soucet = radky.reduce(function (a, r) { return a + r.vazene; }, 0);
      return { faze: faze, jmeno: jm, vaha: (v[faze] && v[faze].vaha) || 0,
               vlastni: !!(v[faze] && v[faze].vlastni), vzorek: (v[faze] && v[faze].vzorek) || 0,
               radky: radky, vazene: soucet,
               objem: radky.reduce(function (a, r) { return a + (Number(r.zakazka.cena) || 0); }, 0) };
    });
  }

  // Sablony nabidek. Tri obvykla rezimu prace, cena se dopise pri
  // zalozeni. Sablona je vychozi text, ne zavazek: do zaznamu se
  // ulozi kopie, takze pozdejsi zmena sablony nic neprepise.
  var CRM_SABLONY = [
    { id: 'web', nazev: 'Website', text: 'Website including launch and handover' },
    { id: 'agent', nazev: 'Agent', text: 'Agent deployment including training' },
    { id: 'audit', nazev: 'Audit', text: 'Technical audit with written report' }
  ];

  /** Nabidka ze sablony. Klient a cena jsou povinne, zbytek se dopise. */
  function crmNabidkaZeSablony(klientId, sablonaId, cena) {
    var s = CRM_SABLONY.filter(function (x) { return x.id === sablonaId; })[0];
    if (!s || !D.klient(klientId)) return null;
    var castka = Math.round(Number(cena));
    if (!isFinite(castka) || castka <= 0) return null;
    return D.zmen(function (d) {
      var id = noveId('n');
      d.nabidky.push({
        id: id, klient: klientId, zakazka: null, cena: castka,
        stav: 'rozepsaná', odeslano: '', odpoved: null, duvod: '',
        polozky: [{ text: s.text, castka: castka }],
        sablona: s.id, followup: '', kdo: D.ja()
      });
      return id;
    });
  }

  /** Fronta follow upu: D.followup() (vlna 18, C5). Nabidka odeslana
      a bez odpovedi: po 7 dnech pripomenout, po 14 zavolat, po 30
      uzavrit. Presunuto do data.js, aby Home a dnesObvolat() cetly
      totez cislo; nad zkusebnimi daty projdi.js 3 nabidky, po jedne
      na kos. */
  function crmFollowup() { return D.followup(); }

  // Odoo 19 CRM: vážený výnos a fronta aktivit podle termínu.
  // Přepis chování, žádný převzatý kód; zdroje a hranice v docs/44-crm-odoo.md.
  // Ruční datum má přednost před věkem nabídky. Koše stáří D.followup()
  // zůstávají samostatným měřením ticha, aby se nerozešly s Home.
  function crmDen(datum) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(datum || '')) return false;
    var d = D.zDne(datum);
    return isFinite(d.getTime()) && D.den(d) === datum;
  }

  function crmDalsiKontakty() {
    var dnes = D.den(D.dnes());
    return D.db.nabidky.filter(function (n) {
      return n && n.stav === 'odeslaná' && !n.odpoved;
    }).map(function (n) {
      var rucni = crmDen(n.followup);
      var automaticky = crmDen(n.odeslano) ? D.zDne(n.odeslano) : null;
      if (automaticky) automaticky.setDate(automaticky.getDate() + 7);
      var kdy = rucni ? n.followup : (crmDen(n.odeslano)
        ? D.den(automaticky) : '');
      var stav = !kdy ? 'Unscheduled' : kdy < dnes ? 'Overdue' : kdy === dnes ? 'Today' : 'Upcoming';
      return { nabidka: n, kdy: kdy, rucni: rucni, stav: stav };
    }).sort(function (a, b) {
      var poradi = { Overdue: 0, Today: 1, Unscheduled: 2, Upcoming: 3 };
      return poradi[a.stav] - poradi[b.stav] || a.kdy.localeCompare(b.kdy) ||
        String(a.nabidka.id).localeCompare(String(b.nabidka.id));
    });
  }

  /** Prázdné datum vrací automatickou připomínku po sedmi dnech. */
  function crmNastavFollowup(id, datum) {
    var n = nabidka(id);
    if (!n || n.stav !== 'odeslaná' || n.odpoved || (datum !== '' && !crmDen(datum))) return null;
    return D.zmen(function (d) {
      d.nabidky.forEach(function (n) {
        if (n && n.id === id) {
          n.followup = datum;
        }
      });
      return id;
    });
  }

  /** Duvod vyhry a prohry. Zapisuje se pri posunu stavu, ne zpetne:
      duvod po tydnu je vymysl, ne pamet. */
  function crmUkonciNabidku(id, vyhrana, duvod) {
    var n = nabidka(id);
    var text = String(duvod || '').trim().slice(0, 200);
    if (!n || n.stav !== 'odeslaná' || n.odpoved || typeof vyhrana !== 'boolean' || (!vyhrana && !text)) return null;
    return D.zmen(function (d) {
      d.nabidky.forEach(function (n) {
        if (n.id !== id) return;
        n.stav = vyhrana ? 'přijatá' : 'odmítnutá';
        n.odpoved = D.den(D.dnes());
        n.duvod = text;
        n.followup = '';
      });
      return id;
    });
  }

  /** Prehled vyher a proher: pocet, objem a nejcastejsi duvody. */
  function crmWinLoss() {
    var vyhry = [], prohry = [], duvody = Object.create(null);
    D.db.nabidky.forEach(function (n) {
      if (!n) return;
      if (n.stav === 'přijatá') vyhry.push(n);
      else if (n.stav === 'odmítnutá') {
        prohry.push(n);
        var d = String(n.duvod || 'no reason').trim() || 'no reason';
        duvody[d] = (duvody[d] || 0) + 1;
      }
    });
    function objem(radky) {
      return radky.reduce(function (a, n) { return a + (Number(n.cena) || 0); }, 0);
    }
    var serazene = Object.keys(duvody).map(function (k) {
      return { duvod: k, pocet: duvody[k] };
    }).sort(function (a, b) { return b.pocet - a.pocet; });
    return { vyhry: vyhry.length, prohry: prohry.length,
             objemVyher: objem(vyhry), objemProher: objem(prohry),
             duvody: serazene.slice(0, 5) };
  }

  // Zdroj zakazky. Referral, web a portal, zbytek je rucni zapis.
  // Provize patri doporuciteli a pocita se z ceny pri vyhre.
  var CRM_ZDROJE = ['referral', 'web', 'portal'];

  /** Pocet zakazek po zdrojich, jeden pruchod zakazkami; zdroj mimo
      vycet se nepocita nikam, protoze bok Source ma tri radky a
      ctvrty "jinak" by byl cislo bez otazky. */
  function crmZdroje() {
    var out = {};
    CRM_ZDROJE.forEach(function (z) { out[z] = 0; });
    D.db.zakazky.forEach(function (z) {
      if (z && out[z.zdroj] !== undefined) out[z.zdroj]++;
    });
    return out;
  }

  function crmNastavZdroj(id, zdroj, doporucitel, provize) {
    if (zdroj && CRM_ZDROJE.indexOf(zdroj) < 0) return null;
    var pc = Math.round(Number(provize));
    if (!isFinite(pc) || pc < 0) pc = 0;
    D.zmen(function (d) {
      d.zakazky.forEach(function (z) {
        if (!z || z.id !== id) return;
        z.zdroj = zdroj || '';
        z.doporucitel = String(doporucitel || '').slice(0, 80);
        z.provize = pc;
      });
    });
    return id;
  }

  /** Provize k vyplaceni: soucet procent z cen vyhernych zakazek
      s doporucitelem, po doporucitelich. */
  function crmProvize() {
    var mapa = {};
    D.db.zakazky.forEach(function (z) {
      if (!z || !z.doporucitel || !(Number(z.provize) > 0)) return;
      if (z.faze < 5) return;
      var castka = Math.round((Number(z.cena) || 0) * Number(z.provize) / 100);
      mapa[z.doporucitel] = (mapa[z.doporucitel] || 0) + castka;
    });
    return Object.keys(mapa).map(function (k) {
      return { doporucitel: k, castka: mapa[k] };
    }).sort(function (a, b) { return b.castka - a.castka; });
  }

  window.Etalon.crm = {
    kanban: crmKanban,
    presun: crmPresun,
    aktivity: crmAktivity,
    zapisAktivitu: crmZapisAktivitu,
    email: crmEmail,
    sablony: function () { return CRM_SABLONY.slice(); },
    nabidkaZeSablony: crmNabidkaZeSablony,
    followup: crmFollowup,
    dalsiKontakty: crmDalsiKontakty,
    nastavFollowup: crmNastavFollowup,
    ukonciNabidku: crmUkonciNabidku,
    winLoss: crmWinLoss,
    zdroje: function () { return CRM_ZDROJE.slice(); },
    nastavZdroj: crmNastavZdroj,
    provize: crmProvize
  };

  // ============================================================
  // KLIENTI PLUS, BUSINESS vlna 13
  //
  // Kontaktni osoby, SLA, hodnoceni, priznak GDPR a historie vseho
  // na jednom miste. Osoby ziji ve vlastni kolekci kontakty, zbytek
  // jsou pole na karte klienta z migrace 13 v data.js.
  // ============================================================

  function kpPridejKontakt(klientId, pole) {
    var jmeno = String((pole && pole.jmeno) || '').trim().slice(0, 80);
    if (!D.klient(klientId) || !jmeno) return null;
    var z = {
      id: noveId('o'),
      klient: klientId,
      jmeno: jmeno,
      role: String((pole && pole.role) || '').trim().slice(0, 80),
      mail: String((pole && pole.mail) || '').trim().slice(0, 120),
      tel: String((pole && pole.tel) || '').trim().slice(0, 40)
    };
    D.zmen(function (d) { (d.kontakty = d.kontakty || []).push(z); });
    return z.id;
  }

  function kpSmazKontakt(id) {
    if (!id) return false;
    var bylo = false;
    D.zmen(function (d) {
      var pred = ((d.kontakty) || []).length;
      d.kontakty = (d.kontakty || []).filter(function (x) { return x && x.id !== id; });
      bylo = d.kontakty.length < pred;
    });
    return bylo;
  }

  function kpKontakty(klientId) {
    return (D.db.kontakty || []).filter(function (o) { return o && o.klient === klientId; });
  }

  function kpNastavSla(klientId, sla) {
    D.zmen(function (d) {
      d.klienti.forEach(function (k) {
        if (k && k.id === klientId) k.sla = String(sla || '').slice(0, 120);
      });
    });
  }

  /** Hodnoceni 1 az 5. Nula znamena nehodnoceno, ne nejhorsi: hvezdicky
      bez hodnoceni by lhaly o klientovi, ktery je zatim novy. */
  function kpNastavHodnoceni(klientId, znamka) {
    var z = Math.round(Number(znamka));
    if (!isFinite(z) || z < 0 || z > 5) return null;
    D.zmen(function (d) {
      d.klienti.forEach(function (k) { if (k && k.id === klientId) k.hodnoceni = z; });
    });
    return z;
  }

  function kpPrepnoutGdpr(klientId) {
    D.zmen(function (d) {
      d.klienti.forEach(function (k) { if (k && k.id === klientId) k.gdpr = !k.gdpr; });
    });
    var k = D.klient(klientId);
    return !!(k && k.gdpr);
  }

  /** Historie klienta na jednom miste: prvnich dvacet radku jedne osy
      z data.js (D.osaKlienta, vlna 18, C4), tedy zakazky, faktury,
      nabidky, sliby, zapisy, aktivity denika a ukoly; osoby stoji
      o kus vys ve vlastnim seznamu, tak se na osu neberou. Do vlny 18
      tu byla treti kopie skladani osy, ktera nevidela aktivity. */
  function kpHistorie(klientId) {
    return osaKlienta(klientId).slice(0, 20);
  }

  /* SDÍLENÁ DVÍŘKA ÚKONŮ NAD KLIENTEM.

     React plášť klientů (preview/ui/PeopleWorkspace.jsx) nahradil
     klasický detail, a proto potřebuje ty samé úkony, ne vlastní
     zkrácenou sadu: slib, smazání karty s Undo a odkaz na Pipeline. Výčty
     akcí už jsou v tomhle modulu napsané a odzkoušené (zeptejSeNaSlib se
     ptá vysunutou plochou, smazKlienta odvazuje zakázky a nabídky a
     nechává Undo), takže se tady jen zveřejňují. Druhá cesta ke témuž
     by se rozběhla jinak a jeden úkon by na dvou místech dělal dvě
     různá věci.

     ČÍSLA A POLE se nepřidávají: dlaň potřebuje data, ne druh úkonu, a
     všechna čísla už jsou v readModel() nad D.souhrnyKlientu(). */
  window.Etalon.klientiUkony = {
    slib: zeptejSeNaSlib,
    smazKlienta: smazKlienta,
    pipeline: function () { var a = A(); if (a) a.jdi('pipeline'); },
    // Poštovní šablony bere stejná volba, kterou nosí klasický detail.
    email: crmVyberEmail,
    upravStitky: upravStitky
  };

  window.Etalon.klientiPlus = {
    kontakty: kpKontakty,
    pridejKontakt: kpPridejKontakt,
    smazKontakt: kpSmazKontakt,
    nastavSla: kpNastavSla,
    nastavHodnoceni: kpNastavHodnoceni,
    prepnoutGdpr: kpPrepnoutGdpr,
    historie: kpHistorie
  };

  // Renderery pro obrazovky 45-pipeline a 46-klient. Sloty nesou
  // predpony crm a kp, takze se s nicim v sestaveni nepotkaji.
  function crmStav(el) {
    var s = window.Etalon.sklad;
    var stav = s && s.stav ? s.stav() : null;
    var text = !stav || !stav.vazany ? 'Connect your account in Settings to load and save CRM data.'
      : s.potiz() ? 'CRM could not sync. Check the connection in Settings; keep this tab open.'
      : stav.fronta ? 'Changes waiting to sync. Keep this tab open.'
      : stav.bezi ? 'Syncing CRM data.' : '';
    var host = pis(el, 'crmStav', text);
    if (host) host.hidden = !text;
  }

  function crmChyba(el, text) {
    var host = pis(el, 'crmChyba', text);
    if (host) host.hidden = !text;
  }

  function crmPole(nazev, popis, vstup) {
    return '<label class="crm-pole"><span>' + popis + '</span>' + vstup.replace('<input ', '<input name="' + nazev + '" ')
      .replace('<select ', '<select name="' + nazev + '" ') + '</label>';
  }

  function crmRadekKontaktu(r) {
    var n = r.nabidka;
    return '<details class="crm-pripad"><summary>' + esc(D.jmenoKlienta(n.klient) || 'Unassigned proposal') +
      ' <span class="tab">' + cislo(n.cena) + ' Kč</span><span class="muted">' +
      esc(r.stav + (r.kdy ? ', ' + r.kdy : '') + (r.rucni ? ', planned' : ', automatic reminder')) +
      '</span></summary><div class="crm-obsah"><form data-crm-form="followup" data-id="' + esc(n.id) + '">' +
      crmPole('datum', 'Next contact date', '<input class="q-pole-vstup" type="date" value="' + esc(n.followup || '') + '">') +
      '<p class="muted">Clear the date to use the reminder seven days after sending.</p>' +
      '<button class="q-btn obrys neu-btn" type="submit">Plan follow up</button></form>' +
      '<form class="mt2" data-crm-form="outcome" data-id="' + esc(n.id) + '">' +
      crmPole('vysledek', 'Reply', '<select class="q-pole-vstup"><option value="won">Accepted</option><option value="lost">Rejected</option></select>') +
      crmPole('duvod', 'Reason (required for rejection)', '<input class="q-pole-vstup" maxlength="200">') +
      '<button class="q-btn obrys neu-btn" type="submit">Record reply</button></form>' +
      '<button class="q-btn obrys neu-btn mt2" type="button" data-crm-open="klient" data-id="' + esc(n.klient || '') + '">Client diary</button>' +
      '</div></details>';
  }

  function sloupecFaze(s) {
    var zname = s.radky.filter(function (r) { return r.dnu !== null; });
    var prumer = zname.length ? Math.round(zname.reduce(function (a, r) {
      return a + r.dnu;
    }, 0) / zname.length) : null;
    var radky = s.radky.map(function (r) {
      var z = r.zakazka;
      return '<article class="crm-karta" draggable="true" data-crm-id="' + esc(z.id) + '">' +
        '<button class="crm-otevrit" type="button" data-crm-open="zakazka" data-id="' + esc(z.id) + '">' +
        '<strong>' + esc(z.nazev || 'Untitled') + '</strong>' +
        '<span class="pod">' + esc((z.cislo ? z.cislo + ' · ' : '') + (D.jmenoKlienta(z.klient) || 'No client')) + '</span></button>' +
        '<div class="pipeline-value"><strong class="tab">' + cislo(r.zbyva) + ' Kč</strong><span>Unbilled</span></div>' +
        (z.dalsiKrok ? '<p class="pipeline-next">' + esc(z.dalsiKrok) + '</p>' :
          '<button class="pipeline-next pipeline-next-action" type="button" data-crm-open="zakazka" data-id="' + esc(z.id) + '">Set next step</button>') +
        '<div class="pipeline-move">' +
        crmPole('faze', 'Move', '<select class="q-pole-vstup" data-crm-stage="' + esc(z.id) + '">' +
          D.FAZE.slice(0, 6).map(function (f, i) { return '<option value="' + i + '"' + (i === z.faze ? ' selected' : '') + '>' + esc(velke(f)) + '</option>'; }).join('') + '</select>') +
        '<details class="pipeline-card-details"><summary>Details</summary><dl>' +
        '<div><dt>Total price</dt><dd>' + cislo(Number(z.cena) || 0) + ' Kč</dd></div>' +
        '<div><dt>Weighted estimate</dt><dd>' + cislo(r.vazene) + ' Kč</dd></div>' +
        '<div><dt>In stage</dt><dd>' + esc(r.dnu === null ? 'Unknown' : D.dnu(r.dnu)) + '</dd></div>' +
        '</dl></details></div></article>';
    }).join('');
    if (!s.radky.length) radky = '<div class="pod crm-prazdno neu-card-well">No jobs in this phase</div>';
    return '<section class="sloupec" data-crm-faze="' + s.faze + '" aria-label="' + esc(s.jmeno) + '">' +
      '<div class="crm-hlava"><span class="lbl">' + esc(velke(s.jmeno)) + '</span>' +
      '<span class="q-chip mala">' + s.radky.length + '</span></div>' +
      '<div class="crm-karty">' + radky + '</div>' +
      '<details class="pipeline-stage-details"><summary>Stage figures</summary>' +
      '<p class="pod">' + Math.round(s.vaha * 100) + '% · ' + esc(s.faze >= 3 ? 'committed work' : s.vlastni ? 'from ' + s.vzorek + ' replies' : 'default estimate') + '</p>' +
      '<dl class="crm-metriky"><div><dt>Total volume</dt><dd class="tab">' + cislo(s.objem) + ' Kč</dd></div>' +
      '<div><dt>Weighted</dt><dd class="tab">' + cislo(s.vazene) + ' Kč</dd></div>' +
      '<div><dt>Average stay</dt><dd>' + esc(prumer === null ? 'No history' : D.dnu(prumer)) + '</dd></div></dl>' +
      '</details></section>';
  }

  // These are view filters over numeric job phases, never new business states.
  function crmRozsah(el) {
    return el.dataset.crmScope === 'sales' ? [0, 1, 2, 3] :
      el.dataset.crmScope === 'delivery' ? [4, 5] : [0, 1, 2, 3, 4, 5];
  }

  function crmPohled(el) {
    var faze = crmRozsah(el);
    var vybrana = Number(el.dataset.crmPhase || 0);
    if (faze.indexOf(vybrana) < 0) vybrana = faze[0];
    el.dataset.crmPhase = String(vybrana);
    var scope = el.dataset.crmScope || 'all';
    var layout = el.dataset.crmLayout === 'list' ? 'list' : 'board';
    var host = p(el, 'crmKanban');
    if (host) host.dataset.layout = layout;
    el.querySelectorAll('[data-crm-scope]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.crmScope === scope));
    });
    el.querySelectorAll('[data-crm-layout]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.crmLayout === layout));
    });
    el.querySelectorAll('[data-crm-stage-filter]').forEach(function (b) {
      var phase = Number(b.dataset.crmStageFilter);
      b.hidden = faze.indexOf(phase) < 0;
      b.setAttribute('aria-pressed', String(phase === vybrana));
    });
    if (host) host.querySelectorAll('[data-crm-faze]').forEach(function (s) {
      var phase = Number(s.dataset.crmFaze);
      s.hidden = faze.indexOf(phase) < 0;
      s.classList.toggle('pipeline-active-stage', phase === vybrana);
    });
    var stages = p(el, 'crmStageNav');
    if (stages) stages.hidden = layout === 'list';
    pis(el, 'crmScopeLabel', (scope === 'sales' ? 'Sales' : scope === 'delivery' ? 'Delivery' : 'All') + ' open work');
  }

  function crmPresun(id, cil) {
    var z = D.zakazka(id);
    if (!z || !Number.isInteger(cil) || cil < 0 || cil >= 6 || z.faze === cil) return false;
    var nova = D.posunFazi(id, cil - z.faze);
    if (!nova) { rekni('The phase could not be changed'); return false; }
    Z.cvak('mechanika');
    rekni('Moved to ' + nova);
    return true;
  }

  function crmKresliPrilezitosti(el, sloupce) {
    var vse = sloupce.filter(function (s) { return s.faze < 6; });
    var faze = crmRozsah(el);
    var aktivni = vse.filter(function (s) { return faze.indexOf(s.faze) >= 0; });
    var kanban = p(el, 'crmKanban');
    var aktivniPole = document.activeElement;
    var fazeFocus = kanban && kanban.contains(aktivniPole) && aktivniPole.dataset.crmStage;
    slozeni(p(el, 'crmStageNav'), vse.map(function (s) {
      return '<button type="button" data-crm-stage-filter="' + s.faze + '" aria-pressed="false">' +
        esc(velke(s.jmeno)) + ' <span class="tab">' + s.radky.length + '</span></button>';
    }).join(''));
    // Render one copy of every card. Scope and mobile stage only change visibility;
    // view toggles must not destroy native Details state or the focused control.
    slozeni(kanban, vse.map(sloupecFaze).join(''));
    crmPohled(el);
    if (fazeFocus && !kanban.contains(document.activeElement)) {
      var restored = Array.prototype.some.call(kanban.querySelectorAll('[data-crm-stage]'), function (pole) {
        if (pole.dataset.crmStage !== fazeFocus || !pole.getClientRects().length) return false;
        pole.focus({ preventScroll: true });
        pole.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        return true;
      });
      if (!restored) {
        var nav = el.querySelector('[data-crm-stage-filter="' + el.dataset.crmPhase + '"]');
        if (!nav || !nav.getClientRects().length) nav = el.querySelector('[data-crm-scope][aria-pressed="true"]');
        if (nav) nav.focus({ preventScroll: true });
      }
    }
    pis(el, 'crmVazene', cislo(aktivni.reduce(function (a, s) { return a + s.vazene; }, 0)) + ' Kč');
    pis(el, 'crmCelkem', cislo(aktivni.reduce(function (a, s) {
      return a + s.radky.reduce(function (b, r) { return b + r.zbyva; }, 0);
    }, 0)) + ' Kč');
    var kontakty = crmDalsiKontakty();
    // Rozpracovaný formulář přežije i překreslení vyvolané synchronizací.
    var host = p(el, 'crmKontakty');
    if (!host || !host.contains(document.activeElement)) {
      slozeni(host, kontakty.map(crmRadekKontaktu).join('') ||
        '<div class="prazdno neu-card-well"><b>No replies pending</b>Sent proposals appear here with their next contact date.</div>');
    }
    var klienti = p(el, 'crmKlienti');
    if (klienti && !klienti.contains(document.activeElement)) {
      var vybranyKlient = klienti.value;
      slozeni(klienti, '<option value="">Choose a client</option>' + D.db.klienti.filter(function (k) {
        return k && k.stav !== 'ztraceny';
      }).map(function (k) {
        return '<option value="' + esc(k.id) + '">' + esc(k.jmeno) + '</option>';
      }).join(''));
      // A remote label update must not erase a draft while another field is focused.
      klienti.value = vybranyKlient;
    }
  }

  O.kanban = {
    sestav: function (el) {
      var tazena = null;
      function uklidTahu() {
        tazena = null;
        el.querySelectorAll('.crm-tazena, .crm-cil').forEach(function (x) {
          x.classList.remove('crm-tazena', 'crm-cil');
        });
      }
      el.addEventListener('dragstart', function (e) {
        var karta = e.target.closest('[data-crm-id]');
        if (!karta || !e.dataTransfer) return;
        if (window.matchMedia('(pointer: coarse)').matches) { e.preventDefault(); return; }
        tazena = karta.dataset.crmId;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', tazena);
        karta.classList.add('crm-tazena');
      });
      el.addEventListener('dragover', function (e) {
        var cil = e.target.closest('[data-crm-faze]');
        if (!tazena || !cil) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        el.querySelectorAll('.crm-cil').forEach(function (x) { x.classList.remove('crm-cil'); });
        cil.classList.add('crm-cil');
      }, true);
      el.addEventListener('dragleave', function (e) {
        var cil = e.target.closest('[data-crm-faze]');
        if (cil && (!e.relatedTarget || !cil.contains(e.relatedTarget))) cil.classList.remove('crm-cil');
      });
      el.addEventListener('drop', function (e) {
        var cil = e.target.closest('[data-crm-faze]');
        if (!tazena || !cil) return;
        e.preventDefault();
        var id = tazena, faze = Number(cil.dataset.crmFaze);
        uklidTahu();
        try {
          if (!crmPresun(id, faze)) return;
          crmChyba(el, '');
          crmStav(el);
        } catch (err) {
          crmChyba(el, 'The stage could not be changed. Check the job and try again.');
        }
      }, true);
      el.addEventListener('dragend', uklidTahu);
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') uklidTahu();
      });
      el.addEventListener('click', function (e) {
        var control = e.target.closest('[data-crm-scope], [data-crm-layout], [data-crm-stage-filter]');
        if (control) {
          if (control.hasAttribute('data-crm-scope')) el.dataset.crmScope = control.dataset.crmScope;
          else if (control.hasAttribute('data-crm-layout')) el.dataset.crmLayout = control.dataset.crmLayout;
          else el.dataset.crmPhase = control.dataset.crmStageFilter;
          crmKresliPrilezitosti(el, crmKanban());
          return;
        }
        var b = e.target.closest('[data-crm-open]');
        if (b && A()) A().jdi(b.dataset.crmOpen, b.dataset.id || undefined);
      });
      window.addEventListener('resize', function () {
        var active = document.activeElement;
        var column = el.contains(active) && active.closest('[data-crm-faze]');
        if (column && !column.hidden && !active.getClientRects().length) {
          el.dataset.crmPhase = column.dataset.crmFaze;
          crmPohled(el);
        } else if (el.contains(active) && active.hasAttribute('data-crm-stage-filter') && !active.getClientRects().length) {
          var scope = el.querySelector('[data-crm-scope][aria-pressed="true"]');
          if (scope) scope.focus({ preventScroll: true });
        }
      });
      el.addEventListener('change', function (e) {
        var select = e.target.closest('[data-crm-stage]');
        if (!select) return;
        var z = D.zakazka(select.dataset.crmStage), cil = Number(select.value);
        try {
          if (!z || !Number.isInteger(cil) || cil < 0 || cil > 5) throw new Error('stage');
          if (cil !== z.faze && !crmPresun(z.id, cil)) throw new Error('stage');
          crmChyba(el, '');
          crmStav(el);
        } catch (err) {
          if (z) select.value = String(z.faze);
          crmChyba(el, 'The stage could not be changed. Check the job and try again.');
        }
      });
      el.addEventListener('submit', function (e) {
        var form = e.target.closest('[data-crm-form]');
        if (!form) return;
        e.preventDefault();
        var result, pole = form.elements;
        try {
          if (form.dataset.crmForm === 'followup') {
            result = crmNastavFollowup(form.dataset.id, pole.datum.value);
          } else if (form.dataset.crmForm === 'outcome') {
            if (pole.vysledek.value === 'lost' && !pole.duvod.value.trim()) {
              crmChyba(el, 'Write the reason before recording a rejection.');
              pole.duvod.focus();
              return;
            }
            result = crmUkonciNabidku(form.dataset.id, pole.vysledek.value === 'won', pole.duvod.value);
          } else if (form.dataset.crmForm === 'draft') {
            result = crmNabidkaZeSablony(pole.klient.value, pole.sablona.value, pole.cena.value);
          }
          if (!result) {
            crmChyba(el, 'Check the fields. The record may have changed; reopen it and try again.');
            return;
          }
          if (document.activeElement && form.contains(document.activeElement)) document.activeElement.blur();
          if (form.dataset.crmForm === 'draft') form.reset();
          crmChyba(el, '');
          projev();
          crmStav(el);
          rekni(form.dataset.crmForm === 'draft' ? 'Draft created. Open Proposals to review and record sending.' : 'CRM updated.');
        } catch (err) {
          crmChyba(el, 'CRM could not apply the change. Check the connection in Settings and retry; keep this tab open.');
        }
      });
    },

    kresli: function (el) {
      var sloupce = crmKanban();
      crmKresliPrilezitosti(el, sloupce);
      slozeni(p(el, 'crmFazeChips'), fazeChipsKod());
      crmStav(el);
      var f = crmFollowup();
      pis(el, 'crmSedm', String(f.sedm.length));
      pis(el, 'crmCtrnact', String(f.ctrnact.length));
      pis(el, 'crmTricet', String(f.tricet.length));
      // Zdroje zakazek (vlna 18, C6): pocet zakazek se zdrojem referral,
      // web a portal ze z.zdroj (crmNastavZdroj vys). Hacky vznikly ve
      // fazi 0 misto cisel, ktera nikdo nespocital; nad zkusebnimi daty
      // projdi.js je to 0, 16, 0, protoze vsech 16 zakazek nese web.
      var zdroje = crmZdroje();
      pis(el, 'crmZdrojReferral', String(zdroje.referral));
      pis(el, 'crmZdrojWeb', String(zdroje.web));
      pis(el, 'crmZdrojPortal', String(zdroje.portal));
      var w = crmWinLoss();
      pis(el, 'crmVyhry', String(w.vyhry));
      pis(el, 'crmProhry', String(w.prohry));
      var dh = p(el, 'crmDuvody');
      if (dh) {
        var dk = w.duvody.map(function (x) {
          return radek(esc(x.duvod), '<span class="tab">' + x.pocet + '</span>');
        }).join('');
        if (dh.dataset.slozeno !== dk) {
          dh.innerHTML = dk || radek('<span class="muted">No lost deal yet</span>', '');
          dh.dataset.slozeno = dk;
        }
      }
      var pv = p(el, 'crmProvize');
      if (pv) {
        var pk = crmProvize().map(function (x) {
          return radek(esc(x.doporucitel), '<span class="tab">' + cislo(x.castka) + '</span>');
        }).join('');
        if (pv.dataset.slozeno !== pk) {
          pv.innerHTML = pk || radek('<span class="muted">No commission pending</span>', '');
          pv.dataset.slozeno = pk;
        }
      }
    }
  };

  O.kontakty = {
    sestav: function (el) {
      el.addEventListener('input', function(e) {
        var form = e.target.closest('[data-contact-form], [data-agreement-form]');
        if (form) form.dataset.crmDirty = argument() || '';
      });
      el.addEventListener('change', function(e) {
        var form = e.target.closest('[data-contact-form], [data-agreement-form]');
        if (form) form.dataset.crmDirty = argument() || '';
      });
      el.addEventListener('submit', function (e) {
        var form = e.target.closest('[data-contact-form], [data-agreement-form]');
        if (!form) return;
        e.preventDefault();
        var id = argument(), f = form.elements;
        if (!D.klient(id)) { crmChyba(el, 'Open a client before saving.'); return; }
        try {
          if (form.hasAttribute('data-contact-form')) {
            var fields = { jmeno: f.jmeno.value.trim().slice(0,80), role: f.role.value.trim().slice(0,80), mail: f.mail.value.trim().slice(0,120), tel: f.tel.value.trim().slice(0,40) };
            if (!fields.jmeno) throw new Error('contact name');
            if (form.dataset.contactId) {
              var contactId = form.dataset.contactId;
              if (!kpKontakty(id).some(function(c) { return c.id === contactId; })) throw new Error('contact removed');
              D.zmen(function(d) { d.kontakty.forEach(function(c) {
                if (c.id === contactId && c.klient === id) Object.assign(c, fields);
              }); });
            } else if (!kpPridejKontakt(id, fields)) throw new Error('contact');
            delete form.dataset.crmDirty;
            form.reset();
          } else {
            var sla = String(f.sla.value || '').slice(0,120);
            var hodnoceni = Number(f.hodnoceni.value);
            if (!Number.isInteger(hodnoceni) || hodnoceni < 0 || hodnoceni > 5) throw new Error('rating');
            // Both values are captured before the synchronous data notification
            // redraws the form. One save must not restore the old second field.
            D.zmen(function(d) { d.klienti.forEach(function(k) {
              if (k.id === id) { k.sla = sla; k.hodnoceni = hodnoceni; }
            }); });
            delete form.dataset.crmDirty;
          }
          crmChyba(el, '');
          projev();
          crmStav(el);
          rekni('Client updated');
        } catch (err) { crmChyba(el, 'Could not save. Check the fields and connection, then retry.'); }
      });
      el.addEventListener('click', function (e) {
        // Denik (42-denik.js) si svuj formular a volic obsluhuje sam;
        // bez toho by tuknuti do nej padlo na akce profilu.
        if (DN() && DN().obsluz(e)) return;
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        if (b.dataset.akce === 'crmPreved') {
          var kp = argument() ? D.klient(argument()) : null;
          if (kp) prevedLeadUi(kp.id, 'klient');
          return;
        }
        if (b.dataset.akce === 'crmZtratit') {
          var kz = argument() ? D.klient(argument()) : null;
          if (kz) prevedLeadUi(kz.id, 'ztraceny');
          return;
        }
        if (b.dataset.akce === 'crmStitky') {
          var ks = argument() ? D.klient(argument()) : null;
          if (ks) upravStitky(ks.id);
          return;
        }
        if (b.dataset.akce === 'kpSmaz') {
          var contactId = b.dataset.id;
          var contact = kpKontakty(argument()).find(function(c) { return c.id === contactId; });
          if (!contact || !A()) { crmChyba(el, 'This contact no longer exists. Reopen the client workspace.'); return; }
          A().vyber('Remove contact ' + contact.jmeno, [
            { nadpis: 'Remove contact', pod: 'The client and its work stay.', ano: true },
            { nadpis: 'Keep contact', pod: 'Return without changing anything.', ano: false }
          ], function(v) {
            if (!v.ano) return;
            try {
              if (!kpSmazKontakt(contactId)) { crmChyba(el, 'This contact was already removed.'); return; }
              crmChyba(el, ''); Z.cvak('guma'); projev();
            } catch(err) { crmChyba(el, 'Could not remove the contact. Check the connection and retry.'); }
          });
          return;
        }
        if (b.dataset.akce === 'kpGdpr') {
          var id = b.dataset.id || argument();
          if (id) kpPrepnoutGdpr(id);
          Z.cvak('kov');
          projev();
        }
      });
    },

    kresli: function (el) {
      var id = argument();
      if (el.dataset.crmClient !== String(id || '')) {
        el.querySelectorAll('[data-contact-form], [data-agreement-form]').forEach(function(form) {
          delete form.dataset.crmDirty;
          form.reset();
        });
        el.dataset.crmClient = String(id || '');
      }
      var osoby = id ? kpKontakty(id) : [];
      var host = p(el, 'kpOsoby');
      if (host) {
        var kod = osoby.map(function (o) {
          return '<div class="row"><span class="k">' + esc(o.jmeno) +
            (o.role ? ' <span class="muted">' + esc(o.role) + '</span>' : '') +
            '</span><span class="v">' +
            (o.mail ? '<a href="mailto:' + esc(encodeURIComponent(o.mail)) + '">' + esc(o.mail) + '</a>' : '') +
            (o.tel ? '<a href="tel:' + esc(String(o.tel).replace(/[^+0-9]/g,'')) + '">' + esc(o.tel) + '</a>' : '') +
            '</span></div><details class="crm-contact-edit"><summary>Edit contact</summary>' +
            '<form class="crm-form" data-contact-form data-contact-id="' + esc(o.id) + '">' +
            '<label>Name<input name="jmeno" maxlength="80" required value="' + esc(o.jmeno) + '"></label>' +
            '<label>Role<input name="role" maxlength="80" value="' + esc(o.role || '') + '"></label>' +
            '<label>Email<input name="mail" type="email" maxlength="120" value="' + esc(o.mail || '') + '"></label>' +
            '<label>Phone<input name="tel" type="tel" maxlength="40" value="' + esc(o.tel || '') + '"></label>' +
            '<button class="neu-btn" type="submit">Save contact</button></form>' +
            '<button class="neu-btn" type="button" data-akce="kpSmaz" data-id="' + esc(o.id) + '">Remove contact</button></details>';
        }).join('');
        var rozepsano = Array.prototype.some.call(host.querySelectorAll('[data-contact-form]'), function(form) {
          return form.dataset.crmDirty === id;
        });
        if (host.dataset.slozeno !== kod && !rozepsano) {
          host.innerHTML = kod ||
            '<div class="prazdno neu-card-well"><b>No contact persons</b>Add who picks up the phone.</div>';
          host.dataset.slozeno = kod;
        }
      }
      var k = id ? D.klient(id) : null;
      var slaInput = p(el, 'kpSlaInput'), ratingInput = p(el, 'kpRatingInput');
      var agreement = el.querySelector('[data-agreement-form]');
      var agreementDirty = agreement && agreement.dataset.crmDirty === id;
      if (slaInput && !agreementDirty && document.activeElement !== slaInput) slaInput.value = k ? k.sla || '' : '';
      if (ratingInput && !agreementDirty && document.activeElement !== ratingInput) ratingInput.value = String(k ? k.hodnoceni || 0 : 0);
      crmStav(el);
      if (k) {
        pis(el, 'kpJmeno', k.jmeno);
        pis(el, 'kpOdkud', velke(slovem(ODKUD_EN, k.odkud) || 'unknown source') +
          (k.mesto ? ', ' + k.mesto : ''));
        pis(el, 'kpZnak', iniciala(k.jmeno));
      } else {
        pis(el, 'kpJmeno', 'No client selected');
        pis(el, 'kpOdkud', 'Return to Relationships and choose an existing client.');
      }
      pis(el, 'kpSla', k ? String(k.sla || 'No SLA') : 'No client selected');
      pis(el, 'kpHodnoceni', k ? String(k.hodnoceni || 'Not rated') : '');
      pis(el, 'kpGdpr', k ? (k.gdpr ? 'Consent on file' : 'No consent') : '');
      // Soucty (vlna 18, C6): utraceno z D.utratil(), tedy zaplacene
      // faktury a ne ceny zakazek, pocet zakazek a osob. Bez klienta
      // nula, coz je i prazdny stav fragmentu.
      pis(el, 'kpUtratil', k ? cislo(utratil(k.id)) : '0');
      pis(el, 'kpZakazek', String(k ? zakazkyKlienta(k.id).length : 0));
      pis(el, 'kpOsob', String(osoby.length));
      var h = p(el, 'kpHistorie');
      if (h) {
        var hk = (id ? kpHistorie(id) : []).slice(0, 10).map(function (r) {
          return radek(esc(r.co) + ' <span class="muted">' + esc(r.kdy) + '</span>', '');
        }).join('');
        if (h.dataset.slozeno !== hk) {
          h.innerHTML = hk ||
            '<div class="neu-card-well"><b>Nothing yet</b>Calls, proposals and jobs line up here.</div>';
          h.dataset.slozeno = hk;
        }
      }
      // CRM prostor: profil, vazane zakazky, denik, fronta a audit.
      // Slot chybi jen ve starsim fragmentu; slozeni prazdno snese.
      // profilCrmKod dostava plati() jako druhy arg: klient-plus nema
      // stitek data-p="plati" jako stary detail, takze platebni moralka
      // prisla do jeho profilu jako radek Payments. Bez toho by 46 po
      // zavreni 18 o udaj, ktery tam dnes nese, prisel.
      slozeni(p(el, 'kpProfil'), k ? profilCrmKod(k, plati(k.id)) : '');
      kresliPrevod(el, 'kpPrevod', k);
      slozeni(p(el, 'kpZakazky'), k ? zakazkyProfilKod(k) : '');
      slozeni(p(el, 'kpFronta'), id ? frontaKlientaKod(id) : '');
      slozeni(p(el, 'kpAudit'), id ? auditKod(id) : '');
      var kpDenik = p(el, 'kpDenik');
      if (DN() && kpDenik && k && !kpDenik.contains(document.activeElement)) {
        slozeni(kpDenik, DN().telo(k));
      }
    }
  };

  function kresliSegmentDonut(el, karty) {
    var host = p(el, 'clSegmentDonut');
    var K = window.Etalon.kresba;
    if (!host || !K || !K.prstenec) return;
    var o = prstenecSegmentu(karty);
    // Bez jednoho segmentu se prstenec nekresli, takže pouzijVrstvu()
    // nedobehne a tabulka minulého vykreslení by visela dál vedle
    // prázdna. Prázdný seznam ji odstraní, jinak ji 05-graf.js:688
    // po podpisu radku nahradí novou.
    if (!o.dily.length) prstenecBezDat(host);
    host.textContent = '';
    K.prstenec(host, o);
  }

  /** Volby prstence klientů po segmentech. Čistá funkce nad kartami,
      protože kresba i datová tabulka berou tentýž počet: dva průchody
      přes karty by se při přidání segmentu mohly rozejít. */
  function prstenecSegmentu(karty) {
    var mapa = {};
    (karty || []).forEach(function (x) {
      var s = String((x.k && x.k.segment) || '').trim();
      if (!s) return;
      mapa[s] = (mapa[s] || 0) + 1;
    });
    var dily = Object.keys(mapa).sort().map(function (s) {
      return { jmeno: s, hodnota: mapa[s] };
    });
    var celkem = dily.reduce(function (a, d) { return a + d.hodnota; }, 0);
    return {
      dily: dily,
      popis: 'Clients by segment',
      stredPopis: 'segmented',
      prazdno: 'No segment set yet',
      souhrn: celkem + ' clients in ' + dily.length +
        (dily.length === 1 ? ' segment' : ' segments'),
      tabulka: dily.map(function (d) {
        return { popis: d.jmeno, hodnota: String(d.hodnota) };
      }),
      nadpisTabulky: 'Clients by segment'
    };
  }

  // ============================================================
  // PRSTENCE: SPOLECNE POMOCKY
  //
  // Oba prstence tohoto modulu delaji stejnou vec: sestavit seznam
  // dily, nechat kresbu z nej udelat datovou tabulku a umet ji zase
  // uklidit, kdyz se prestane kreslit. Spolecne nastroje stoji zde,
  // aby je nesahalo na vlastni misto kazdeho prstence.
  // ============================================================

  /** Dily prstence slibu z jednoho paru pocet. Stejny seznam kreslí
      oblouk i tabulka, jinak by se obe rozchazily, az by nektery slib
      vypadl jen z jedne z nich. Nulovy dil se nekreje, a proto se ani
      neuvadi v tabulce: radek by pak rikal, ze cosi kresba nekresli. */
  function prstenecDilySlibu(hotovo, otevreno) {
    return [
      // Barvu dílu nese pole tuz, ne trida: kresba.js skládá třídu
      // jako "dil cil " plus d.tuz a bez něj dosadí d0 az d3 ze
      // žebříku tuše (kresba.js:2544). Naměřeno na 402 před opravou:
      // splněná třetina byla #23262b (--ink), tedy k nerozeznání od
      // otevřených dvou třetin; po opravě #1565c0 s kontrastem
      // 5,08:1 proti --sk-zem.
      { jmeno: 'Done', hodnota: hotovo, tuz: 'akcent', trida: 'akcent' },
      { jmeno: 'Open', hodnota: otevreno, tuz: 'd2', trida: 'd2' }
    ].filter(function (d) { return d.hodnota > 0; });
  }

  /** Prstenec, ktery se nekresli, necha za sebou datovou tabulku
      minuleho vykresleni: pouzijVrstvu() bezi az u nakreslene kresby a
      prazdny stav se vraci driv (kresba.js:3775 proti :3972), takze by
      tabulka s hodnotami, ktere uz v datech nejsou, visela vedle
      prazdna. Toto jsou tytez verejne dvirka, ktera pouziva kresba. */
  function prstenecBezDat(host) {
    var G = window.Etalon.graf;
    if (G && typeof G.tabulka === 'function') G.tabulka(host, []);
  }

  // Aliasy pro jmena obrazovek z build.py. Renderer se pise pod
  // domenskym jmenem (kanban, kontakty), appka ho hleda pod jmenem
  // pohledu (pipeline, klient-plus). Alias je odkaz, ne kopie.
  O['pipeline'] = O.kanban;

  // ============================================================
  // CRM PROSTOR, LG REBUILD
  //
  // Pet ploch tvori jeden souvisly prostor: klienti (17), klient
  // (18, stary detail), nabidky (19), pipeline (45) a klient-plus
  // (46, novy detail). Kazda si drzi svuj renderer, svou trasu
  // i sve sloty; spolecne je jen tohle naradi: profil karty,
  // fronta pro klienta, chipy fazi a fronty pro prostor a prevod
  // leadu s duvodem. Nic se nepocita podruhe: vsechno cte D.funkce,
  // ktere uz v data.js jsou (teplo, dnesObvolat, followup,
  // aktivityKlienta, prevedLeada, kontextOsloveni). Stin nenese
  // zadne nove pravidlo: karty, tlacitka a chipy berou .neu-card,
  // .neu-btn a .neu-chip z design-system.css.
  // ============================================================

  /** Stav karty anglicky. Klice drzi data.js (STAVY_KLIENTA),
      preklada se az to, co jde na displej, stejne jako STAV_EN vys. */
  function stavKartyEn(stav) {
    var s = String(stav || 'klient');
    if (s === 'lead') return 'Lead';
    if (s === 'klient') return 'Client';
    if (s === 'ztraceny') return 'Lost';
    return s;
  }

  /** Teplota jednou vetou. Bez kontaktu se netvrdi sto procent:
      teplo() vrati dnu 0 i tam, kde se nestalo nic, a "100 %" by
      u nove karty lhalo o vztahu, ktery jeste neni. */
  function teplotaText(id) {
    var t = D.teplo(id);
    if (!t.kdy) return 'No contact recorded yet';
    return Math.round(t.teplo * 100) + ' %, ' + D.predDny(t.dnu) +
      ', limit ' + D.dnu(t.lhuta);
  }

  /** Nejblizsi follow-up klienta. Kandidati jsou otevrene sliby,
      odeslane nabidky bez odpovedi (rucni datum, jinak pripominka
      sedm dni po odeslani, viz crmDalsiKontakty) a dalsiKdy
      z deniku. Bere se nejmensi datum; co je po terminu, zustane
      prvni, protoze prave to hori. */
  function nextFollowup(id) {
    var out = [];
    D.db.sliby.forEach(function (s) {
      if (s && !s.splneno && s.komu === id &&
          /^\d{4}-\d{2}-\d{2}$/.test(s.termin || '')) {
        out.push({ kdy: s.termin, proc: 'Promise: ' + veta(s.text, 40) });
      }
    });
    crmDalsiKontakty().forEach(function (r) {
      if (r.nabidka && r.nabidka.klient === id && r.kdy) {
        out.push({ kdy: r.kdy, proc: 'Proposal reply' });
      }
    });
    D.aktivityKlienta(id).forEach(function (a) {
      if (a && /^\d{4}-\d{2}-\d{2}$/.test(a.dalsiKdy || '')) {
        out.push({ kdy: a.dalsiKdy,
          proc: a.dalsiKrok ? 'Next step: ' + veta(a.dalsiKrok, 40) : 'Next step due' });
      }
    });
    out.sort(function (a, b) { return a.kdy < b.kdy ? -1 : 1; });
    return out.length ? out[0] : null;
  }

  /** Profil karty pro oba detaily (18 i 46). Zdroj, stitky, stav,
      teplota, dalsi krok a follow-up na jednom miste; provenance
      importu je zdroj plus adresa puvodu plus den zalozeni.
      Rucne psana karta zdroj nema a prazdno znamena "ne z Radaru",
      ne chybu (migrace 3 v data.js). Karta patri firme, ne cloveku
      (S_MAJITELEM v data.js), takze radek Owner rika Shared card
      a Last touch jmenuje autora posledniho zapisu.

      PLATBNI MORALKA JEN TAM, KDE JE SLOT. Stary detail (18) nese
      plati() jako samostatny stitek nad Next step, klient-plus (46)
      takove stitky nema a ma jediny list v ramci profilu. Radek
      Payments se proto pise jen kdyz ho tenhle detail opravdu ma:
      zmena rozmeru profilu se nesmi sirit tam, kde slot neni, a
      plati() bez zakazek nese "not invoiced yet", co by u karty bez
      faktury chvalilo prazdnou pokladnu. */
  function profilCrmKod(k, sPlati) {
    var tagy = (Array.isArray(k.stitky) ? k.stitky : []).filter(function (t) { return !!t; });
    var acts = D.aktivityKlienta(k.id);
    var last = acts.length ? acts[0] : null;
    var nf = nextFollowup(k.id);
    var zdroj = String(k.zdroj || '');
    var cx = null;
    if (typeof D.kontextOsloveni === 'function') {
      try { cx = D.kontextOsloveni({ klient: k.id }); } catch (e) { cx = null; }
    }
    // Adresa, odkud firma do karty přišla. Je to volný řetězec
    // z databáze a může přijít i ze zálohy, takže do href se pustí
    // jen přes sdílenou hlídku adres (ODK().odkaz()). Když schéma
    // neprojde, zůstane adresa čitelná jako text bez kotvy: prázdný
    // href by sebral kliknutí a stejně by lhal, že tam něco je.
    var puvodText = veta(k.zdrojUrl, 300);
    var odk = ODK();
    var puvodUrl = odk ? odk.odkaz(puvodText) : '';
    var puvod = puvodUrl
      ? '<a href="' + esc(puvodUrl) + '" target="_blank" rel="noopener">' +
        esc(puvodUrl) + '</a>'
      : (puvodText
        ? '<span>' + esc(puvodText) + '</span>'
        : '<span class="muted">not recorded</span>');
    return radek('Status', '<span class="tab">' + esc(stavKartyEn(k.stav)) + '</span>') +
      radek('Source', esc(zdroj || 'manual entry') +
        (cx ? ' <span class="muted">' + (cx.teply ? 'warm' : 'cold') + '</span>' : '')) +
      radek('Origin', puvod) +
      radek('Since', k.prvni
        ? '<span class="tab">' + esc(D.datumKratce(k.prvni)) + '</span>'
        : '<span class="muted">unknown</span>') +
      radek('Tags', tagy.length
        ? esc(tagy.join(', '))
        : '<span class="muted">No tags yet</span>') +
      radek('Owner', '<span class="muted">Shared card</span>') +
      radek('Last touch', last
        ? esc(D.jmenoCloveka(last.kdo) + ', ' + (last.kdy || ''))
        : '<span class="muted">No entries yet</span>') +
      radek('Warmth', '<span class="tab">' + esc(teplotaText(k.id)) + '</span>') +
      (sPlati
        ? radek('Payments', '<span class="tab">' + esc(sPlati.text) + '</span>')
        : '') +
      radek('Next step', esc(dalsiKrok(k))) +
      radek('Follow-up', nf
        ? '<span class="tab">' + esc(nf.kdy) + '</span> ' + esc(nf.proc)
        : '<span class="muted">No follow-up planned</span>');
  }

  /** Fronta klienta: duvody z D.dnesObvolat() pro tuhle kartu.
      Globalni fronta je na pipeline a v kartoteci; tady jen to,
      co se tyka jednoho cloveka. */
  function frontaKlientaKod(id) {
    var zaznam = null;
    D.dnesObvolat().forEach(function (r) { if (r && r.klient === id) zaznam = r; });
    if (!zaznam || !zaznam.duvody.length) {
      return '<div class="neu-card-well"><b>Nothing to chase</b>' +
        'No promise, proposal or next step waits for this client.</div>';
    }
    return '<div class="list tight">' + zaznam.duvody.slice(0, 5).map(function (d) {
      return radek(esc(veta(d.proc, 48)),
        '<span class="muted">' + esc(d.kdy || '') + '</span>');
    }).join('') + '</div>';
  }

  /** Auditni stopa prevodu. Aktivity druhu stav pise jedine
      D.prevedLeada(), rucne ve volici deniku nejsou; kazdy radek
      je jeden explicitni akt s duvodem, zadna ticha konverze. */
  function auditKod(id) {
    var dn = DN();
    var stavy = D.aktivityKlienta(id).filter(function (a) { return a && a.druh === 'stav'; });
    if (!stavy.length) {
      return '<div class="neu-card-well"><b>No conversions yet</b>' +
        'Every lead to client move is written here with its reason.</div>';
    }
    return '<div class="list tight">' + stavy.map(function (a) {
      var co = (dn && typeof dn.anglicky === 'function')
        ? dn.anglicky('Stav: ' + a.text) : String(a.text || '');
      var kdo = a.kdo ? ', ' + D.jmenoCloveka(a.kdo) : '';
      return radek(esc(co), '<span class="muted">' + esc((a.kdy || '') + kdo) + '</span>');
    }).join('') + '</div>';
  }

  /** Vazane zakazky na profilu (46). Totez cteni jako seznam
      na starem detailu (radkyZakazek), jen bez klicu pro pohyb:
      profil se nepresouva, jen vypisuje. */
  function zakazkyProfilKod(k) {
    var jeho = radkyZakazek(k);
    if (!jeho.length) {
      return '<div class="neu-card-well"><b>No jobs yet</b>' +
        'Start one in Jobs and link it to this client.</div>';
    }
    return '<div class="list">' + jeho.map(function (r) { return r.kod; }).join('') + '</div>';
  }

  /** Souhrn kontaktů pro klienty a nabídky. Počty čte z existující
      fronty, aby se přehled nerozešel s daty, která používají akce. */
  function frontaSouhrnKod() {
    var f = D.followup();
    var kolik = D.dnesObvolat().length;
    function radek(text, n) {
      return '<div class="crm-followup-metric" role="listitem"><span>' +
        esc(text) + '</span><strong>' + esc(n) + '</strong></div>';
    }
    return radek('Remind within 7 days', f.sedm.length) +
      radek('Call within 14 days', f.ctrnact.length) +
      radek('Close within 30 days', f.tricet.length) +
      radek('To call today', kolik);
  }

  /** Chipy fazi pro pipeline. Sest fazi z crmKanban(), tedy totez
      cteni jako kanban pod nimi; cislo je pocet zakazek ve fazi. */
  function fazeChipsKod() {
    return crmKanban().filter(function (s) { return s.faze < 6; }).map(function (s) {
      return '<span class="neu-chip">' + esc(velke(s.jmeno) + ' ' + s.radky.length) + '</span>';
    }).join('');
  }

  /** Prevod leadu jako explicitni akt. Duvod je povinny: prevod
      bez duvodu by byla ticha konverze a na ose by stal radek
      bez vety. Prazdny navrat z D.prevedLeada() znamena, ze stav
      uz plati a neni co zapisovat. */
  function prevedLeadUi(id, stav) {
    var k = D.klient(id);
    var a = A();
    if (!k || !a) return;
    var cil = stav === 'ztraceny' ? 'Lost' : 'Client';
    a.dialog('Convert to ' + cil, 'Why, one sentence stays on the audit trail', function (text) {
      var duvod = veta(text, 200).trim();
      if (!duvod) { rekni('Write why, a conversion without a reason stays silent'); return; }
      var zapsano = D.prevedLeada(id, stav, duvod);
      if (!zapsano) { rekni('This card is already ' + cil.toLowerCase()); return; }
      Z.cvak('cedule');
      rekni(k.jmeno + ' is now ' + cil.toLowerCase());
    });
  }

  /** Stitky karty. Carka je oddelovac jako ve tvaru karty
      (stitkyKlienta v data.js); prazdny zapis stitky maze. */
  function upravStitky(id) {
    var k = D.klient(id);
    var a = A();
    if (!k || !a) return;
    var ted = (Array.isArray(k.stitky) ? k.stitky : []).join(', ');
    a.dialog('Tags', ted || 'Comma separated, empty clears them', function (text) {
      var out = [];
      String(text || '').split(',').forEach(function (t) {
        var w = t.trim().slice(0, 30);
        if (w && out.indexOf(w) < 0) out.push(w);
      });
      upravKlienta(id, 'stitky', out);
      Z.cvak('kov');
      rekni(out.length ? 'Tags saved' : 'Tags cleared');
      /** Escapuje HTML speciální znaky. */
  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /** Skutečná doba do zaplacení, medián. Splatnost je slib, tohle je
      skutečnost, a rozdíl mezi nimi posouvá celý výhled. */
  function dobaDoZaplaceni() {
    var dny = D.db.platby.filter(function (p) { return p.zaplaceno && p.vystaveno; })
      .map(function (p) {
        return Math.round((D.zDne(p.zaplaceno) - D.zDne(p.vystaveno)) / D.DEN);
      }).sort(function (a, b) { return a - b; });
    if (!dny.length) return { dnu: 14, vzorek: 0 };
    return { dnu: dny[Math.floor(dny.length / 2)], vzorek: dny.length };
  }

  /** Kdy peníze opravdu přistanou. U vystavené faktury splatnost plus
      naměřené zpoždění, u nasmlouvané práce termín plus splatnost. */
  function ocekavanaPlatba(polozka) {
    var zpozdeni = Math.max(0, dobaDoZaplaceni().dnu - 14);
    if (polozka.splatnost) return posun(D.zDne(polozka.splatnost), zpozdeni);
    if (polozka.termin) return posun(D.zDne(polozka.termin), 14 + zpozdeni);
    return posun(D.dnes(), 60);
  }

  /** Paušály k vystavení: co je sjednané, ale ještě v tomto měsíci
      nevystavené. Vypisuje jméno klienta, částku a měsíc, za který
      fakturuje, aby šlo snadno vyfakturovat vše najednou. */
  function kresliPausalFaktury(el) {
    var zakazky = D.db.zakazky.filter(function (z) {
      return z && z.faze === 7 && z.pausal > 0;
    });
    var vystaveno = {};
    D.db.platby.forEach(function (p) {
      if (p && p.vystaveno) {
        var m = D.zDne(p.vystaveno).getFullYear() + '-' + String(D.zDne(p.vystaveno).getMonth() + 1).padStart(2, '0');
        vystaveno[m] = (vystaveno[m] || 0) + 1;
      }
    });

    var seznam = [];
    zakazky.forEach(function (z) {
      var mesic = D.dnes();
      var mesicStr = D.den(mesic);
      if (vystaveno[mesicStr]) return;
      var zbyva = z.pausal;
      seznam.push({
        id: z.id,
        jmeno: z.nazev || 'Job ' + z.cislo,
        klient: D.jmenoKlienta(z.klient) || 'Klient',
        castka: z.pausal,
        mesic: D.MESICE[mesic.getMonth()] + ' ' + mesic.getFullYear(),
        kdy: D.den(mesic)
      });
    });

    var host = p(el, 'pausalFakturySeznam');
    if (!host) return;
    var kod = seznam.map(function (x) {
      return '<div class="row"><span class="k"><span class="q-chip mala akcent">' +
        esc(D.jmenoKlienta(x.z.klient) || x.z.nazev) + '</span></span>' +
        '<span class="v tab">' + D.cislo(x.castka) + '</span>' +
        '<span class="muted">' + esc(x.mesic) + '</span></div>';
    }).join('');

    if (seznam.length === 0) {
      host.innerHTML = '<div class="prazdno"><b>Žádné paušály k vystavení</b> Všichni klienti v péči mají tento měsíc vystaveno.</div>';
    } else {
      host.innerHTML = kod;
    }
    pis(el, 'pausalPocet', String(seznam.length));
    pis(el, 'pausalSoucet', D.cislo(seznam.reduce(function (a, x) { return a + x.castka; }, 0)));
  }

});
  }

  /** Prevodovy box: jen lead ma co prevadet. Ostatni stavy
      ukazuji jen radek Status v profilu; box by byla nabidka
      k necemu, co neni. */
  function kresliPrevod(el, klic, k) {
    var box = p(el, klic);
    if (box) box.hidden = !k || (k.stav || 'klient') !== 'lead';
  }

  O['klient-plus'] = O.kontakty;
})();
