/* ============================================================
   Etalon, radar, v nabídce Radar.

   Hunter běží na Raspberry Pi a publikuje do Supabase. Obrazovka čte
   synchronizované li_leads přes window.Etalon.zvenku, ne statický deploy.

   Nic se v tomhle souboru nepočítá. radarStav(), prijmiNalez()
   a odmitniNalez() jsou v data.js, nálezy nosí window.Etalon.zvenku
   z app.js, tohle je jen kreslí. Stejný vzor jako 60-vyhled.js:
   když se změní pravidlo, mění se v datech, ne tady.

   Čtyři věci, na kterých obrazovka stojí:

   1. Prázdno je stav databáze, ne důkaz, že venku nejsou příležitosti.
   2. Nález nikdy nezvoní. Appka hlídá tři věci, viz hori() v data.js,
      a cizí příležitost mezi ně nepatří. Dozvím se ji tím, že
      obrazovku otevřu.
   3. Paprsek se otáčí jen při skutečné synchronizaci databáze.
   4. Nálezy i rozhodnutí žijí v Supabase. Text od agenta patří
      na obrazovku přes textContent nebo esc(), nikdy jako syrové HTML.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  // Pohyb a zvuk jsou volitelné vrstvy, zvuk je defaultně vypnutý. Bez
  // nich má obrazovka fungovat celá, jen tiše a bez dojezdu. Náhrady
  // proto končí ve stejném stavu jako pohyb, jen okamžitě. Počítadlo
  // hlavního čísla má náhradu taky: bez pohybu se číslo prostě napíše,
  // protože počítadlo je ozdoba, číslo je obsah.
  var P = window.Etalon.pohyb || {
    hleda: function (el, stav) { if (el) el.classList.toggle('hleda', !!stav); },
    lamely: function () {},
    odometr: null,
    zmena: null,
    bezPohybu: function () { return true; }
  };
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // Rám se skládá až za moduly, takže se hledá při každém použití.
  function A() { return window.Etalon.app || null; }
  function ODK() { return window.Etalon.odkazy || null; }
  function rekni(text) { var a = A(); if (a) a.rekni(text); }

  var NS = 'http://www.w3.org/2000/svg';

  // ============================================================
  // GEOMETRIE PŘÍSTROJE
  //
  // Souřadnice jsou v jednotkách viewBox fragmentu, tedy 132 na 132.
  // Kolik bodů z toho na displeji bude, řeší CSS ve fragmentu, a proto
  // se tahle čísla při změně velikosti přístroje nemění.
  //
  // Vzdálenost od středu měří lhůtu, ne stáří. Zvenku chodí
  // { id, nadpis, veta, castka, zdroj, url, do } a datum vzniku
  // jednotlivého nálezu tam není: stáří má celý soubor, jedno pro
  // všechny, a kroužek všech teček na jednom poloměru by neřekl nic.
  // Lhůta navíc je to, co z radaru dělá přístroj, protože co je
  // u středu, to za chvíli odletí. Kdy naposledy běžel Hunter, říká
  // řádek pod přístrojem, tam to stáří patří.
  // ============================================================

  var STRED = 66;
  var R_MIN = 12;
  var R_MAX = 54;

  // Dál radar nevidí. Zakázka se lhůtou za půl roku není blíž ani dál
  // než ta za rok, obojí je "někdy potom", a roztahovat kvůli tomu
  // stupnici by slepilo všechno urgentní do středu.
  var LHUTA_MAX = 60;

  // Nejmenší tečka patří nálezu bez ceny, ne nálezu bez významu.
  // Zakázky malého rozsahu se s cenou nezveřejňují, takže nula je
  // běžný stav, a neviditelná tečka by z chybějícího údaje udělala
  // chybějící nález.
  var TECKA_MIN = 2.6;
  var TECKA_MAX = 6;
  var CENA_MAX = 500000;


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

  // ============================================================
  // POHYB OBRAZOVKY
  //
  // Tři věci, které si CSS samo nespustí: příchod seznamu po řádcích,
  // nález, který v seznamu opravdu přibyl, a tečka, která na ciferníku
  // právě naskočila.
  //
  // Přes všechny tři platí totéž: kresli() běží při každé změně dat,
  // takže se hýbe jen to, co se opravdu změnilo. Bez toho by se radar
  // přeskládal pokaždé, když se v appce něco zapíše.
  // ============================================================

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

  /** Nový nález se do seznamu zasune shora. Třídu si nasazuje modul,
      takže si ji musí i sundat: výplň animace by na řádku zůstala ležet
      a příští přírůstek by se nespustil. */
  function zasun(radek) {
    if (!radek || P.bezPohybu()) return;
    radek.classList.add('prirustek');
    setTimeout(function () { radek.classList.remove('prirustek'); }, 380);
  }

  // Kolik řádků smí přibýt po jednom. Když se vymění celý seznam, není
  // to přírůstek, ale jiný soubor zvenku, a ten přijede jako deska.
  var PRIRUSTKU = 3;

  /** Seznam, který ví, co v něm přibylo. Skládá se pořád jedním zápisem,
      protože přepis naslepo by shodil stisk pod prstem, ale k zápisu si
      drží klíče řádků. Bez nich je přepsaný seznam jen jiný obrázek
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

  /** Nadpis, věta i jméno zdroje přišly ze souboru, který psal agent
      nad cizími stránkami. app.js je sice umyl, ale do značek se
      nesmí dostat syrové ani tak. */
  var esc = window.Etalon.esc;

  function cislo(n) { return D.cislo(n || 0); }
  function kc(n) { return cislo(n) + ' Kč'; }

  function zaokrouhli(x) { return Math.round(x * 10) / 10; }

  // ============================================================
  // DATA
  //
  // Když datová vrstva Radar neumí, chová se obrazovka, jako by nálezy
  // nebyly. Ten stav stejně musí umět a je poctivější než chyba.
  // ============================================================

  var PRAZDNY = {
    nalezy: [], kdy: '', stariDnu: null, pocet: 0, prijatych: 0, schovanych: 0
  };

  function stav() {
    if (!D.radarStav) return PRAZDNY;
    try { return D.radarStav() || PRAZDNY; } catch (e) { return PRAZDNY; }
  }

  function nalezPodle(id) {
    return stav().nalezy.filter(function (n) { return n.id === id; })[0] || null;
  }

  function slibPodle(id) {
    if (!id) return null;
    return D.db.sliby.filter(function (s) { return s.id === id; })[0] || null;
  }

  /** Kolik dní zbývá do lhůty. Null znamená, že lhůta není, což je
      dovolený stav: zdroj ji nemá vždycky. */
  function dnuDoLhuty(n) {
    if (!n || !n['do']) return null;
    return Math.round((D.zDne(n['do']) - D.dnes()) / D.DEN);
  }

  /** Seřazené podle lhůty, nejbližší nahoře, bez lhůty na konci.
      Seznam pak čte totéž co přístroj nad ním, tedy zvenku dovnitř. */
  function serazene(vsechny) {
    return vsechny.slice().sort(function (a, b) {
      var x = dnuDoLhuty(a);
      var y = dnuDoLhuty(b);
      if (x === null && y === null) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      return x - y;
    });
  }

  // ============================================================
  // PŘÍSTROJ
  // ============================================================

  function polomer(n) {
    var d = dnuDoLhuty(n);
    // Bez lhůty leží nález na kraji stupnice. Není to trest, je to
    // pravda: nespěchá, protože není kam.
    if (d === null) return R_MAX;
    var t = Math.max(0, Math.min(1, d / LHUTA_MAX));
    return R_MIN + (R_MAX - R_MIN) * t;
  }

  /** Velikost podle částky. Odmocnina, ne přímá úměra: tečka je plocha
      a oko čte plochu, takže lineární poloměr by z dvojnásobné zakázky
      udělal čtyřnásobnou skvrnu. */
  function velikost(castka) {
    if (!castka) return TECKA_MIN;
    var t = Math.sqrt(Math.min(castka, CENA_MAX) / CENA_MAX);
    return TECKA_MIN + (TECKA_MAX - TECKA_MIN) * t;
  }

  /** Úhel podle pořadí v seznamu, po zlatém úhlu 137,5 stupně.
      Tohle je jediná souřadnice tečky, která nenese informaci: nese ji
      vzdálenost (lhůta) a velikost (částka). Když úhel nic neříká, má
      aspoň držet pořádek, a zlatý úhel je přesně to, co rozhodí body
      po kruhu tak, aby se dva nikdy nesešly. Pět teček, což je strop
      nálezů na obrazovku, se takhle rozejde nejmíň o 52 stupňů.

      Úhel odvozený z id by byl na první pohled lepší, protože by tečka
      neuhnula ani po schování souseda. Nefunguje to: nálezy z jednoho
      zdroje mají skoro stejné id (hs-2026-08-03-x proti hs-2026-08-04-y)
      a i po zamíchání se dvě tečky občas sejdou na jednom místě. Dva
      nálezy vypadající jako jeden jsou horší ztráta než pootočení
      zbytku, a seznam pod přístrojem se stejně přeskládá taky. */
  var ZLATY_UHEL = Math.PI * (3 - Math.sqrt(5));

  // Nula je nahoře, kde v klidu stojí paprsek. Odsazení drží první tečku
  // stranou od něj, aby nevypadala napíchnutá na ručičce.
  var UHEL_0 = 0.6;

  function uhel(i) { return UHEL_0 + i * ZLATY_UHEL; }

  function tecka(n, i) {
    var u = uhel(i);
    var r = polomer(n);
    var c = document.createElementNS(NS, 'circle');
    // Nula je nahoře a úhel roste po směru hodin, stejně jako se točí
    // paprsek. Kdyby to bylo obráceně, míjel by paprsek tečky pozpátku.
    c.setAttribute('cx', zaokrouhli(STRED + Math.sin(u) * r));
    c.setAttribute('cy', zaokrouhli(STRED - Math.cos(u) * r));
    c.setAttribute('r', zaokrouhli(velikost(n.castka)));
    // Plná tečka je cíl, prázdný kroužek je nález, ze kterého se stala
    // práce. Přijatý nález přestane svítit, protože už ho nehledám.
    c.setAttribute('class', 'tecka' + (n.prijato ? ' prijata' : ''));
    // TEČKA UŽ NENÍ CÍL DOTYKU, a nejde to spravit zvětšením. Naměřeno
    // v sestavené appce: ciferník je 124 bodů široký na 402 a 208 na
    // 1440, tečka 4,9 a 8,2 bodu. Laťka je 44 bodů (Apple HIG,
    // docs/29-appstore.md, pravidlo 6), takže na 124 bodů se vedle sebe
    // nevejdou ani tři cíle, natož pět nálezů. Tečka měla data-akce
    // a přes app.css:140 i cursor: pointer, tedy pět cílů 4,9 na 4,9
    // bodu, do kterých se palec netrefí. Cesta k detailu se neztrácí:
    // naměřeno 5 nálezů a k nim 5 karet [data-akce="nalez"] s týmiž
    // data-id, 338 na 115,8 bodu na 402 a 322,7 na 115,8 na 1440.
    // Bublina se jménem nálezu (title) na tečce zůstává.
    var t = document.createElementNS(NS, 'title');
    t.textContent = n.nadpis;
    c.appendChild(t);
    return c;
  }

  /** Nález na kruhu naskočí. Tečka vyroste z ničeho na svou velikost,
      o kousek přejede a dokmitá, jako ručička na pružině. Kreslí se to
      transformem, takže souřadnice tečky zůstanou, kde jsou, a přístroj
      se v klidu nezmění ani o desetinu jednotky.

      Skok na začátek dráhy nesmí být vidět, proto se dělá bez přechodu
      a s vynuceným přepočtem mezi tím. Bez toho by se začátek s dojezdem
      slil a nebylo by vidět nic. */
  function naskoc(c) {
    if (!c || P.bezPohybu()) return;
    c.style.transition = 'none';
    c.style.transform = 'scale(0)';
    void c.getBoundingClientRect();
    c.style.transition = '';
    c.style.transform = '';
  }

  function kresliTecky(el, nalezene) {
    var host = q(el, 'tecky');
    if (!host) return;
    // Vlastní podpis místo seznamu řádků: tečky se skládají přes DOM, ne
    // spojováním řetězců, protože innerHTML nad SVG je jediné místo
    // v appce, kde by se to opíralo o novější prohlížeč než všechno
    // ostatní. Přepisovat naslepo se ale nemá stejně jako jinde.
    var kod = nalezene.map(function (n) {
      return [n.id, n.prijato ? 1 : 0, n.castka, n['do'] || ''].join('|');
    }).join(';');
    if (host.getAttribute('data-slozeno') === kod) return;

    // Poprvé nenaskakuje nic. V appce je terč do prvního vykreslení
    // prázdný, tečky z fragmentu drží jen galerie, takže první kresba
    // není přírůstek, ale výchozí stav. Naskočit má nález, který venku
    // opravdu přibyl.
    var prvni = host.getAttribute('data-klice') === null;
    var stare = (host.getAttribute('data-klice') || '').split(';');
    var nove = nalezene.map(function (n) { return n.id; });

    host.setAttribute('data-slozeno', kod);
    host.setAttribute('data-klice', nove.join(';'));
    while (host.firstChild) host.removeChild(host.firstChild);
    nalezene.forEach(function (n, i) { host.appendChild(tecka(n, i)); });
    if (prvni) return;

    nove.forEach(function (id, i) {
      if (stare.indexOf(id) < 0) naskoc(host.children[i]);
    });
  }

  /** Synchronizace dat není totéž jako vzdálený běh Hunteru. */
  function hleda() {
    var sklad = window.Etalon.sklad;
    return !!(sklad && sklad.stav && sklad.stav().bezi);
  }

  /** Paprsek je hledající ručička ze slovníku pohybu, jen na kruhu:
      hleda() nasazuje a sundává tutéž třídu, jakou má přístroj, který
      shání signál. Otáčení místo kmitání si kreslí fragment, protože
      radar hledá dokola a ne mezi dvěma krajními polohami.

      Od vlny 6 (docs/26-vlna6.md, G3) se nad tímto paprskem otáčí
      světelná výseč na kotouči, 4 s lineárně a BEZ KONCE. Ta je
      ambientní vrstva značky, stejná rodina pohybu jako dýchání
      pozadí nebo sekundová ručička: nekonečná rotace není přechod
      mezi dvěma stavy, takže na ni strop 420 ms nesahá. Ručička níž
      zůstává přístrojem: roztočí se jen tehdy, když se venku opravdu
      sahá pro soubor, protože pohyb bez informace je atrakce.

      Volá se každou vteřinu z tik(). Nasazení třídy, která už na prvku
      leží, ji nesundá a nenasadí znovu, takže se otáčení nerestartuje
      a paprsek nezačíná pořád dokola od nuly. */
  function kresliPaprsek(el, s) {
    var bezi = hleda();
    P.hleda(q(el, 'paprsek'), bezi);
    ukaz(el, 'behTrpyt', bezi);
    ukaz(el, 'beh', !bezi);
  }


  /** Rozptyl nálezů: částka proti dnům do lhůty (bklit packages/ui/src
      /charts/scatter-chart.tsx, @bklitui/ui 0.0.0; K2.rozptyl
      z preview/kresby.js, 240 na 96 bodů).

      PROČ VEDLE CIFERNÍKU. Ciferník je mapa a částku nese velikostí
      tečky: mezi 40 000 a 120 000 Kč je v něm rozdíl 2,4 bodu poloměru
      (velikost() drží tečku mezi 3 a 8), takže se z něj peníze přečíst
      nedají. Rozptyl dá částku na osu y a lhůtu na osu x a obě veličiny
      se srovnají číslem. Poloměr bodu bere TUTÉŽ velikost(), aby si obě
      kresby neodporovaly o velikosti téhož nálezu.

      NÁLEZ BEZ LHŮTY SE NEKRESLÍ. Musel by dostat vymyšlené místo na
      ose x a to je údaj, který nikdo nezměřil; kolik jich vypadlo, říká
      věta pod kresbou. Pod dvěma body se nekreslí vůbec: jeden bod
      v soustavě os je souřadnice, ne rozdělení.

      ŤUKNUTÍ OTEVŘE NÁLEZ. Kresba vystřelí 'q-bod' s detail {id}, což
      je týž id jako na kartě, takže se jde do téže plachty. */
  function kresliRozptyl(el, nalezene) {
    var host = q(el, 'rdRozptyl');
    if (!host) return;
    var K2 = window.Etalon.kresby;
    var body = (nalezene || []).map(function (n) {
      var d = dnuDoLhuty(n);
      if (d === null) return null;
      return {
        x: Math.max(0, Math.min(LHUTA_MAX, d)),
        y: n.castka || 0,
        r: velikost(n.castka),
        id: n.id,
        stav: n.prijato ? 'akcent' : '',
        nadpis: n.nadpis
      };
    }).filter(function (b) { return !!b; });

    if (!K2 || !K2.rozptyl || body.length < 2) {
      ukaz(el, 'bokRozptyl', false);
      host.textContent = '';
      delete host.dataset.sig;
      return;
    }
    ukaz(el, 'bokRozptyl', true);
    var sig = body.map(function (b) { return b.id + ':' + b.x + ':' + b.y; }).join('|');
    if (host.dataset.sig === sig) return;
    host.dataset.sig = sig;
    K2.rozptyl(host, { body: body }, {
      osaX: 'Days to the deadline',
      osaY: 'Money',
      popis: 'Findings by value and days to the deadline',
      jednotka: 'Kc',
      obdobi: 'to the deadline',
      tabulka: body.map(function (b) {
        return { popis: b.nadpis || 'Finding', hodnota: D.cislo(b.y) + ' Kc, ' + b.x + ' days' };
      }),
      nadpisTabulky: 'Findings'
    });
    // Pojistka proti druhému průchodu kresby.navesit(), viz kresliSkore()
    // níž: bez ní by se hotová kresba přepsala prázdným stavem. Naměřeno
    // na GitHubu, kde se prstence 168 na 168 měnily ve větu "Nothing to
    // show yet"; tady by se ze čtyř bodů rozptylu stalo totéž.
    host.setAttribute('data-kresba-hotovo', '1');
  }

  /** Hlavní číslo polohy Zvenku. Protočí se počítadlem z pohyb.js, tedy
      count-up: přibude-li nález, kola dojedou na novou hodnotu. Bez
      pohybové vrstvy se číslo napíše rovnou, viz náhrady výš. Změna se
      píše jen tehdy, když se hodnota liší, aby se kola neroztáčela při
      každém překreslení naprázdno; odometr si to hlídá sám přes
      data-odo, takže stačí volat ho pokaždé. */
  function kresliHlavniCislo(el, pocet) {
    var pole = q(el, 'rdHero');
    if (!pole) return;
    var text = String(pocet);
    if (typeof P.odometr === 'function' && !P.bezPohybu()) P.odometr(pole, text);
    else if (pole.textContent !== text) pole.textContent = text;
  }

  // ============================================================
  // ŘÁDEK POD PŘÍSTROJEM
  //
  // Datum posledního uloženého nálezu. Neprokazuje stav vzdálené služby.
  // ============================================================

  /** Meze stáří souboru. Bere se z app.js, ne z vlastní konstanty:
      rozhoduje o nich čtečka v app.js (ZVENKU_STARI a ZVENKU_ARCHIV)
      a dvě různá čísla by znamenala, že obrazovka označí za starý něco
      jiného, než co čtečka pouští dovnitř. Náhrada je tu proto, že na
      obrazovkách zkoušených nasucho app.js vůbec být nemusí. */
  function meze() {
    var z = window.Etalon && window.Etalon.zvenku;
    if (!z || typeof z.meze !== 'function') return { strop: 30, archiv: 90 };
    try {
      var m = z.meze() || {};
      return { strop: m.strop || 30, archiv: m.archiv || 90 };
    } catch (e) { return { strop: 30, archiv: 90 }; }
  }

  /** Je soubor za hranicí důvěry. Nálezy se pořád kreslí, jen se u nich
      řekne, že jsou staré: tiché zahození bylo horší, protože obrazovka
      pak tvrdila "nic se neblíží" i tehdy, když se venku měsíc neběželo
      (viz ZVENKU_STARI v preview/app.js, změřeno 31. 8. 2026). */
  function stary(s) {
    return !!s.kdy && s.stariDnu !== null && s.stariDnu > meze().strop;
  }

  /** Za archivem se nálezy nekreslí vůbec, ale datum souboru appka pořád
      zná, takže se prázdno dá vysvětlit místo předstírání. */
  function zaArchivem(s) {
    return !!s.kdy && s.stariDnu !== null && s.stariDnu > meze().archiv;
  }

  /** Řádek pod přístrojem. ZŮSTÁVÁ KRÁTKÝ, a je to měřená podmínka, ne
      úspornost: leží v .dial-wrap, který má flex: none, takže delší věta
      roztáhne celý sloupec a vytlačí hlavní číslo z obrazovky. Změřeno
      na 402 bodech, věta o stáří připsaná sem přetekla o 153 bodů.
      Stáří proto říká hlášení nad seznamem (vetaStari níž). */
  function vetaBehu(s) {
    if (hleda()) return 'Syncing data.';
    if (s.kdy) {
      return 'Latest finding ' + D.predDny(Math.max(0, s.stariDnu || 0)) +
        ', ' + D.datum(s.kdy) + '.';
    }
    if (navigator.onLine === false) return 'No signal, nothing gets in.';
    return 'No findings received.';
  }

  /** Varování měří stáří nálezu, nikoli poslední pokus služby. */
  function vetaStari(s) {
    if (!stary(s)) return '';
    return 'Latest finding from ' + D.datum(s.kdy) + ', ' +
      D.dnu(Math.max(0, s.stariDnu || 0)) + ' ago. These may be closed by now.';
  }

  // Prázdný seznam neříká, zda služba běžela. Známe jen uložené nálezy.
  function nadpisPrazdna(s) {
    if (!s.kdy) return navigator.onLine === false ? 'No signal' : 'No findings received';
    // Archiv je podmnožina stáří, takže stačí jedna větev: nad stropem
    // je radar zastaralý, ať se nálezy ještě kreslí, nebo už ne.
    if (stary(s)) return 'Radar is out of date';
    return 'No active findings';
  }

  /** Důvod prázdného seznamu bez domýšlení stavu Hunteru. */
  function vetaPrazdna(s) {
    if (navigator.onLine === false && !s.kdy) return 'Offline, so nothing can get in. Findings come from outside.';
    if (!s.kdy) return 'No Hunter findings are available in the synchronized database yet.';
    if (zaArchivem(s)) {
      return 'The latest finding is from ' + D.datum(s.kdy) + ', ' +
        D.dnu(Math.max(0, s.stariDnu || 0)) +
        ' old. Too old to still be open, so nothing is drawn.';
    }
    if (stary(s)) {
      return 'The latest finding is from ' + D.datum(s.kdy) + '.';
    }
    return 'No active findings from ' + D.datum(s.kdy) + '. Saved records remain in Leads.';
  }

  /** Co s tím může David udělat. Píše se jen tehdy, když je co dělat:
      u čerstvého prázdna je správná odpověď počkat, a řádek s návodem
      by z běžného týdne udělal poruchu. */
  function vetaCoSTim(s) {
    if (!s.kdy || stary(s)) {
      return 'Check the Hunter service on Raspberry Pi and the Supabase connection.';
    }
    return '';
  }

  // ============================================================
  // SEZNAM
  //
  // Nález je karta (.q-karta) z knihovny, tedy plocha na elevaci 1.
  // Karet smí být kolik potřeba, když všechny stojí na téže úrovni:
  // pravidlo "nejvýš jeden vystouplý předmět na obrazovku" zrušila
  // doktrína 20. srpna (03-design.md, tabulka zrušených pravidel).
  // ============================================================

  // Kolik hvězd má hodnocení naléhavosti. Pět je počet z MUI Rating
  // (Rating.js: max = 5) a je to zároveň nejvíc hvězd, které se na 290
  // bodů obsahové šířky vejdou v kresbě .mala.
  var HVEZD = 5;

  /** Naléhavost nálezu v hvězdách. NENÍ TO NOVÝ ÚDAJ. Je to druhé čtení
      přesně těch dvou věcí, které už kreslí ciferník: vzdálenosti od
      středu, tedy lhůty, a velikosti tečky, tedy částky. Váhy jsou 3 ku 2
      ve prospěch lhůty, protože co je za týden, to za chvíli odletí,
      kdežto velká částka se mezitím nikam neztratí.

      Částka se bere odmocninou, tedy stejným pravidlem jako u velikosti
      tečky ve velikost(): oko čte plochu, ne poloměr, a lineární částka
      by z dvojnásobné zakázky udělala čtyřnásobnou naléhavost.

      Nejmíň jedna hvězda vždycky. Nula hvězd je prázdná řádka, kterou by
      člověk četl jako chybějící údaj, ne jako nejnižší stupeň, a totéž
      říká u nulové částky nejmenší tečka na ciferníku. */
  function hvezdy(n) {
    var d = dnuDoLhuty(n);
    var lhuta = d === null ? 0 : Math.max(0, Math.min(1, 1 - d / LHUTA_MAX));
    var cena = n.castka ? Math.sqrt(Math.min(n.castka, CENA_MAX) / CENA_MAX) : 0;
    var skore = 0.6 * lhuta + 0.4 * cena;
    return Math.max(1, Math.min(HVEZD, Math.round(skore * HVEZD)));
  }

  /** Hvězdy se JEN ČTOU. Nejsou to tlačítka, protože naléhavost počítá
      appka z lhůty a částky, nenastavuje ji člověk; proto <i> a role
      obrázku s popisem, ne pět cílů dotyku. */
  function kodHvezd(n) {
    var kolik = hvezdy(n);
    var kod = '';
    for (var i = 1; i <= HVEZD; i++) {
      kod += '<i class="q-hvezda' + (i <= kolik ? ' plna' : '') + '">&starf;</i>';
    }
    return '<span class="q-hvezdy mala cteni" role="img" aria-label="Urgency ' +
      kolik + ' of ' + HVEZD + '">' + kod + '</span>';
  }

  /** Karta nálezu. Tři součástky z knihovny: karta (.q-karta), hvězdy
      (.q-hvezdy) a štítek stavu sledování (.q-chip). K tomu tečka stavu
      u nadpisu, kresba téhle obrazovky: pulzující plná tečka patří
      nálezu, který čeká na rozhodnutí, prázdný kroužek tomu přijatému.
      Je to táž řeč, kterou mluví ciferník, takže seznam i přístroj se
      čtou jedním pohledem.

      Částka stojí v tabulkové sazbě (.tab), aby se číslice srovnaly
      do sloupce, a klik na kartu vede do plachty detailu jako dřív. */
  function radekNalezu(n, jeStary) {
    // Lhůta stojí ve větě první, zdroj druhý. Věta drží jednu řádku a
    // ořezává se zprava, takže vzadu smí být jen to, co se nejmíň
    // postrádá, a to je jméno zdroje: kvůli lhůtě se na radar chodí.
    var pod = [n['do'] ? 'Due ' + D.datum(n['do']) : 'No deadline', n.zdroj]
      .filter(function (s) { return !!s; }).join(', ');
    // Nula by tvrdila, že ta zakázka nestojí nic. Chybějící cena je
    // chybějící údaj, tak se to tak i napíše.
    var hlavni = n.castka ? cislo(n.castka) : 'no price';
    var trida = n.castka ? 'txt tab' : 'txt muted';
    return '<div class="q-karta nalez" data-akce="nalez" data-id="' + esc(n.id) + '">' +
      '<div class="q-karta-telo">' +
      '<div class="hlava">' +
      '<i class="stav' + (n.prijato ? ' hotova' : '') + '" aria-hidden="true"></i>' +
      '<div class="txt">' + esc(n.nadpis) + '</div>' +
      '<span class="side">' +
      '<span class="' + trida + '">' + hlavni + '</span>' +
      // Štítek se kreslí jen tam, kde je co říct. Nález, se kterým jsem
      // nic neudělal, žádný stav sledování nemá a prázdný štítek by byl
      // plocha bez významu.
      (n.prijato ? '<span class="q-chip mala uspech"><i class="tecka"></i>accepted</span>' : '') +
      // Štítek stáří patří ke KAŽDÉ kartě, ne jen na řádek pod přístroj.
      // Nález se odsud stěhuje do Clients a do slibů (prijmiNalez v
      // data.js), takže rozhodnutí padne u karty a varování musí být
      // vidět tam, kde se rozhoduje. Přijatý nález ho už nepotřebuje:
      // rozhodnutí je hotové a dva štítky vedle sebe se perou o řádek.
      (jeStary && !n.prijato ? '<span class="q-chip mala varovani"><i class="tecka"></i>stale</span>' : '') +
      '</span></div>' +
      '<div class="radek2"><span class="sub">' + esc(pod) + '</span>' +
      kodHvezd(n) + '</div>' +
      '</div></div>';
  }

  // ============================================================
  // DETAIL NÁLEZU
  //
  // Čtyři otázky v pořadí, ve kterém je člověk má: co to je, odkud to
  // je, za kolik a do kdy. Pak jedno tlačítko a pod ním řádky s tím,
  // co se dělá jednou za čas nebo napodruhé.
  // ============================================================

  function radek(popisek, hodnota) {
    return '<div class="row"><span class="k">' + esc(popisek) + '</span>' +
      '<span class="v">' + esc(hodnota) + '</span></div>';
  }

  /** Doména ze zdrojové URL. app.js pouští dovnitř jen https bez mezer
      a lomených závorek, tohle je jen zkrácení na to, co se dá přečíst
      na jeden pohled. */
  function domena(url) {
    var m = /^https:\/\/([^/?#]+)/.exec(String(url || ''));
    return m ? m[1] : '';
  }

  function cisla(n) {
    return '<div class="list tight mt3">' +
      radek('Source', n.zdroj || 'Not stated') +
      radek('Amount', n.castka ? kc(n.castka) : 'No price') +
      radek('Deadline', n['do'] ? D.datum(n['do']) + ', ' + D.zbyva(n['do']) : 'No deadline') +
      '</div>';
  }

  /** Odbočka na Outreach. Modul vzniká souběžně, takže když ještě není,
      řádek tu není vůbec: nabídnout úkon, který se nestane, je horší
      než ho nenabídnout.

      Argument nese druh i id, tedy "nalez:" a id nálezu. NE proto, že by
      Outreach vedl i z karty klienta, jak tady stálo dřív: taková cesta
      v kódu není a obrazovka klienta na Outreach neodkazuje ani jedním
      tlačítkem. Druh nese proto, že Outreach umí i rozcestí kandidátů
      z Clients (kandidati() v moduly/95-outreach.js), a bez druhu by se
      id nálezu a id klienta nedaly rozeznat. */
  function osloveni(n) {
    if (!O.outreach) return '';
    return '<div class="item" data-akce="outreach">' +
      '<div><div class="txt">Write an outreach</div>' +
      '<div class="sub">Cold contact. You send it, the app never does.</div></div></div>';
  }

  /** Odkaz na zdroj. Otevře se mimo appku a bez hlavičky s adresou,
      odkud jsem přišel: ven z appky nesmí odejít ani to, že se na
      ten nález dívám. Bez URL řádek není, prázdný odkaz nikam nevede. */
  function zdroj(n) {
    if (!n.url) return '';
    var odk = ODK();
    var adresa = odk ? odk.odkaz(n.url) : '';
    // data-akce dostane řádek i tady, i když ho neobsluhuje skript:
    // app.css na něj věší cíl pro palec a bez toho by byl odkaz o dvacet
    // bodů užší než sousední řádky a dělicí linky by se rozešly.
    return (adresa
      ? '<a class="item" data-akce="zdroj" href="' + esc(adresa) + '" ' +
        'target="_blank" rel="noreferrer noopener">'
      : '<div class="item">') +
      '<div><div class="txt">' + (adresa ? 'Open the source' : 'Source') + '</div>' +
      '<div class="sub">' + esc(domena(n.url)) + '</div></div>' +
      (adresa ? '</a>' : '</div>');
  }

  /** Schování. U nepřijatého nálezu je to odmítnutí, u přijatého jen
      úklid z radaru, protože karta klienta i slib zůstanou. Musí to
      říct dvěma různými větami, jinak by si někdo myslel, že ťuknutím
      maže i tu práci. */
  function schovani(n) {
    var co = n.prijato
      ? '<div class="txt">Hide from Radar</div>' +
        '<div class="sub">Client and promise stay.</div>'
      : '<div class="txt">Dismiss</div>' +
        '<div class="sub">Gone for good.</div>';
    return '<div class="item" data-akce="schovej"><div>' + co + '</div></div>';
  }

  /** Pavučina skóre nálezu (bklit packages/ui/src/charts/radar-chart.tsx,
      @bklitui/ui 0.0.0; K2.pavucina z preview/kresby.js).

      PROČ AŽ V PLACHTĚ A NE V BOKU. Plán ji chtěl vedle hlavního čísla
      Radaru, jenže pavučina je kresba JEDNOHO předmětu na několika
      osách a bok [data-p=rdHero] nese číslo za celý radar (naměřeno:
      .hero.tab.odo 37 na 60 bodů, hodnota "2 findings out there").
      Radar navíc žádný vybraný nález nemá, do detailu se jde plachtou.
      V plachtě je předmět právě jeden a čtyři osy o něm mluví celou
      pravdu, takže se nemusí vymýšlet ani jedno číslo.

      ČTYŘI OSY, VŠECHNY ČÍSELNÉ. Pátá osa Source z plánu vypadla:
      zdroj je jméno rejstříku, tedy nečíselný údaj, a paprsek by
      dostal vymyšlenou hodnotu. Zbylé čtyři jsou počítané z týchž
      funkcí, ze kterých se kreslí ciferník a hvězdy, takže si kresby
      nemohou odporovat:
        Deadline  100 znamená dnes, 0 znamená LHUTA_MAX (60) dní a dál,
                  nález bez lhůty má 0, stejně jako ho ciferník posílá
                  na okraj;
        Price     odmocnina částky proti CENA_MAX, tedy TÁŽ křivka jako
                  ve velikost() u tečky ciferníku (oko čte plochu);
        Age       čerstvost souboru zvenku, 100 v den běhu a 0 na stropu
                  důvěry (meze().strop, dnes 30 dní); bez data souboru
                  se osa nekreslí vůbec, protože stáří nikdo nezměřil;
        Urgency   hvezdy(n) krát 20, tedy přesně to, co nese pět hvězd
                  na kartě, jen ve stupnici 0 az 100.

      DATA-KRESBA-HOTOVO JE POJISTKA, NE OZDOBA. kresby.js si v
      pripravHosta() píše na hostitele data-kresba="pavucina" a jeho
      navesit() pak každý takový prvek BEZ data-kresba-hotovo překreslí
      z prázdných dat. Naměřeno na GitHubu: prstence lidí se vykreslily
      (svg 168 na 168) a druhý průchod navesit() je přepsal větou
      "Nothing to show yet". Značka ten druhý průchod zastaví. Kořenová
      oprava patří do preview/kresby.js a je v závěrečné zprávě. */
  function kresliSkore(telo, n) {
    var host = telo.querySelector('[data-p="pavucinaSkore"]');
    if (!host) return;
    var K2 = window.Etalon.kresby;
    if (!K2 || !K2.pavucina) return;
    var s = stav();
    var strop = meze().strop;
    var d = dnuDoLhuty(n);
    var lhuta = d === null ? 0 : Math.max(0, Math.min(1, 1 - d / LHUTA_MAX));
    var cena = n.castka ? Math.sqrt(Math.min(n.castka, CENA_MAX) / CENA_MAX) : 0;
    var maStari = !!s.kdy && s.stariDnu !== null && strop > 0;
    var stari = maStari
      ? Math.max(0, Math.min(1, 1 - (s.stariDnu || 0) / strop))
      : 0;
    var osy = ['Deadline', 'Price'];
    var hodnoty = [Math.round(lhuta * 100), Math.round(cena * 100)];
    if (maStari) { osy.push('Age'); hodnoty.push(Math.round(stari * 100)); }
    osy.push('Urgency');
    hodnoty.push(hvezdy(n) * 20);
    K2.pavucina(host, {
      osy: osy,
      rady: [{ jmeno: 'Score', hodnoty: hodnoty }]
    }, {
      // ROZMĚR SE PÍŠE, NEDĚDÍ SE. Výchozí pavučina je 120 na 120 a to
      // je málo: paprsek má poloměr min(sx, sy) minus 22, tedy 38, a
      // popisek stojí 10 bodů za ním, takže slovo Urgency vylezlo na
      // 402 z rámečku o 14 bodů a četlo se z něj "ENCY" (naměřeno
      // snímkem plachty). S 260 na 170 je poloměr 63, vodorovný
      // popisek začíná 67 bodů od středu a zbývá mu 63 bodů, tedy víc,
      // než měří nejdelší z těch čtyř slov. Čísla jsou pevná, takže
      // telefon a stůl kreslí týž rámeček a brána shody nemá co hlásit.
      sirka: 260,
      vyska: 170,
      popis: 'Score of the finding on ' + osy.length + ' axes, 0 to 100',
      jednotka: 'points',
      tabulka: osy.map(function (osa, i) {
        return { popis: osa, hodnota: String(hodnoty[i]) + ' points' };
      }),
      nadpisTabulky: 'Score by axis',
      legenda: false
    });
    host.setAttribute('data-kresba-hotovo', '1');
    // ZAOSTŘENÍ PATŘÍ TLAČÍTKU ACCEPT, NE KRESBĚ. Plachta si po otevření
    // zaostří první ostrý prvek (app.js:1283) a svg z kresby.js nese
    // tabindex="0" kvůli bublinám. Pavučina stojí nad tlačítkem, takže
    // by ho brala první a plachta by se otevírala s modrým prstencem
    // kolem grafu místo kolem úkonu (naměřeno snímkem plachty na 402).
    // Kresba tím nepřijde o nic, co by jinde nebylo: role="img"
    // s popisem zůstává, a všechna čtyři čísla stojí slovem výš
    // (Amount, Deadline) nebo na kartě nálezu (hvězdy naléhavosti).
    var svg = host.querySelector('svg');
    if (svg) svg.removeAttribute('tabindex');
  }

  function detail(id) {
    var a = A();
    if (!a) return;
    var n = nalezPodle(id);
    if (!n) return;

    // Přijatý nález může mít smazanou kartu: smazání je taky rozhodnutí
    // a přijetí se podruhé nespustí, protože je idempotentní. Radši se
    // to řekne, než aby tlačítko vedlo na prázdný detail.
    var k = n.prijato && n.klient ? D.klient(n.klient) : null;
    var s = n.prijato ? slibPodle(n.slib) : null;

    var tlacitko;
    if (!n.prijato) {
      tlacitko = '<div class="center mt4"><button class="pill solid" data-akce="prijmi">' +
        'Accept</button></div>';
    } else if (k) {
      tlacitko = '<div class="center mt4"><button class="pill solid" data-akce="klient">' +
        'Open the client</button></div>';
    } else {
      tlacitko = '';
    }

    var prijato = '';
    if (n.prijato) {
      prijato = '<div class="txt muted mt3">' + (k
        ? 'Accepted. ' + (s
            ? 'Promise due ' + esc(D.datum(s.termin)) + '.'
            : 'The promise is gone.')
        : 'Accepted, but the client card is gone.') +
        '</div>';
    }

    // Nadpis plachty je štítek verzálkami a název nálezu se do něj
    // nevejde. Nese ho proto titulek uvnitř, kde má šířku.
    var telo = a.plachta('Finding',
      '<div class="title sm">' + esc(n.nadpis) + '</div>' +
      (n.veta ? '<div class="txt dim mt2">' + esc(n.veta) + '</div>' : '') +
      cisla(n) +
      '<div class="mt3 center" data-p="pavucinaSkore"></div>' +
      prijato +
      tlacitko +
      '<div class="rule bleed mt4"></div>' +
      osloveni(n) +
      zdroj(n) +
      schovani(n));
    if (!telo) return;
    kresliSkore(telo, n);

    function na(akce, co) {
      var x = telo.querySelector('[data-akce="' + akce + '"]');
      if (x) x.addEventListener('click', co);
    }

    na('prijmi', function () {
      var v = D.prijmiNalez(n);
      // Cedule je destička, která spadne na doraz. Stejný zvuk jako
      // u zápisu do Inboxu, protože se stalo totéž: něco přibylo.
      Z.cvak('cedule');
      a.zavriPlochu();
      rekni(v && v.slib
        ? 'Accepted, promise due ' + D.datum(v.slib.termin)
        : 'Accepted');
    });

    na('klient', function () {
      Z.cvak('guma');
      a.zavriPlochu();
      a.jdi('klient', k.id);
    });

    na('outreach', function () {
      Z.cvak('guma');
      a.zavriPlochu();
      poloha = 'osloveni';
      a.jdi('radar', 'nalez:' + n.id);
    });

    na('schovej', function () {
      D.odmitniNalez(n.id);
      Z.cvak('guma');
      a.zavriPlochu();
      rekni(n.prijato ? 'Hidden from Radar' : 'Dismissed for good');
    });
  }

  // ============================================================
  // OBRAZOVKA
  // ============================================================

  // Poloha voliče. Podle mapy sloučení (docs/16-backlog.md, položka 12)
  // Radar pohlcuje Deadlines: obě polohy odpovídají na jednu otázku, "co
  // se na mě valí zvenku a co z toho prodám", a obě jsou seznamy s lhůtou,
  // ze kterých vede ven jediná cesta, plachta a z ní slib.
  //
  // Drží se to v paměti modulu, ne v datech: je to poloha ruky nad deskou,
  // ne vlastnost dat, a po zavření appky se má radar otevřít na tom, co je
  // venku, protože to je jediná věc v appce, která se mění bez mého
  // přičinění.
  var poloha = 'zvenku';

  /** Kořen panelu Osloveni. Když ve značce není, kreslí se nad celým
      kořenem, ať se nic neztratí. */
  function korenOsloveni(el) {
    return el.querySelector('[data-panel="osloveni"]') || el;
  }

  function ukazOsloveni(el, stav) {
    var x = el.querySelector('[data-panel="osloveni"]');
    if (x) x.hidden = !stav;
  }

  /** Jezdec voliče. Poloha se do značek nepíše slovem, přehazuje se třídou
      a dvěma atributy stavu. Kdyby ji nesl zápis, přepnutí by slova
      přepsalo a prstu by to bylo jedno, ale klávesnici ne: zaostření by
      spadlo z tlačítka, které se právě stisklo, na začátek obrazovky.

      STAV SE PÍŠE DO OBOU ATRIBUTŮ. Skupina je od 2. září .q-segmenty
      s data-prepinac="jeden", takže soucastky.js z tlačítek udělá
      role="radio" a odečítač u rádia čte aria-checked; jezdec a knihovní
      pravidlo .q-segment[aria-pressed="true"] čtou aria-pressed. Jediný
      zapsaný atribut by rozešel viděný stav od řečeného, proto oba.

      POLOHU JEZDCE POČÍTÁ TENHLE MODUL, NE JEN soucastky.js. Jezdec
      z knihovny si první polohu bere v requestAnimationFrame po
      navěšení, jenže to je dřív, než je obrazovka .view.on: v display:
      none má tlačítko nulový rámeček a polohu() se vrátí bez zápisu.
      Naměřeno na 1440: --seg-x i --seg-w zůstaly prázdné, dokud se
      neťuklo, takže jezdec při příchodu na Radar nebyl vidět vůbec.
      Tady se poloha čte ve chvíli, kdy obrazovka rozměr má; po ťuknutí
      ji stejně přepočítá knihovna a obě čísla vyjdou stejně (83 a 97
      bodů). Přesouvá se FLIPem přes P.presun, tedy transformem, ne
      left ani width (vkus P2, P3). */
  function kresliVolic(el) {
    var host = el.querySelector('[data-rada="poloha"]');
    if (!host) return;
    var segy = host.querySelectorAll('[data-akce="poloha"]');
    var vybrany = null;
    segy.forEach(function (b) {
      var on = b.dataset.id === poloha;
      if (on) vybrany = b;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (b.getAttribute('role') === 'radio') {
        b.setAttribute('aria-checked', on ? 'true' : 'false');
      }
    });
    var pruh = host.querySelector('.q-segmenty-jezdec');
    if (!pruh || !vybrany) return;
    function poloz() {
      var r = vybrany.getBoundingClientRect();
      var o = host.getBoundingClientRect();
      if (!r.width) return;
      pruh.style.setProperty('--seg-x', Math.round(r.left - o.left) + 'px');
      pruh.style.setProperty('--seg-w', Math.round(r.width) + 'px');
    }
    if (typeof P.presun === 'function') P.presun(pruh, poloz, { rodina: 'prepinac' });
    else poloz();
  }

  // ============================================================
  // BOKY
  //
  // Přestavba G3 (docs/26-vlna6.md) přesunula volič i hlavní číslo do
  // ČELA, k kotouči. Boků zůstaly dva v poloze Zvenku: čísla s legendou
  // a rozpis důvodů, tedy odpověď na otázku, kterou ciferník neumí:
  // PROČ ta položka na radaru je.
  //
  // Ciferník i hvězdy říkají, jak moc to hoří. Důvod je něco jiného
  // a jsou to pořád tytéž dvě veličiny, jen vyslovené slovem: buď
  // běží lhůta, nebo je v tom největší peníz. Nic nového se nepočítá.
  // ============================================================

  // Od kolika dní se lhůta přestává číst jako důvod. Čtrnáct je dvojnásobek
  // týdne, tedy tolik, co se ještě dá stihnout naplánovat; dál rozhoduje
  // částka, protože ta se mezitím nikam neztratí.
  var LHUTA_BLIZKO = 14;

  /** Jednou řádkou, proč ten nález na radaru je. Pořadí otázek je stejné
      jako u naléhavosti: nejdřív lhůta, pak peníze. */
  function duvodNalezu(n, nej) {
    var d = dnuDoLhuty(n);
    if (d !== null && d <= LHUTA_BLIZKO) return { text: D.zbyva(n['do']), tab: false };
    if (n.castka && n.castka >= nej && nej > 0) return { text: kc(n.castka), tab: true };
    if (d !== null) return { text: D.zbyva(n['do']), tab: false };
    if (n.castka) return { text: kc(n.castka), tab: true };
    return { text: 'no deadline, no price', tab: false };
  }

  /** Kolik znaků z nadpisu se do dráhy o 270 bodech vejde vedle hodnoty.
      Delší nadpis se ustřihne, protože zalomený na tři řádky by z boku
      udělal druhý seznam nálezů. */
  var NADPIS_STROP = 28;

  function zkrat(text) {
    var t = String(text || '').trim();
    return t.length > NADPIS_STROP ? t.slice(0, NADPIS_STROP - 1).trim() + '\u2026' : t;
  }

  function radekDuvodu(n, nej) {
    var d = duvodNalezu(n, nej);
    return '<div class="row"><span class="k">' + esc(zkrat(n.nadpis)) + '</span>' +
      '<span class="v' + (d.tab ? ' tab' : '') + '">' + esc(d.text) + '</span></div>';
  }

  // ============================================================
  // FILTR NÁLEZŮ (q-filtry, knihovna.css:4105)
  //
  // Zužuje jen SEZNAM, nikdy ciferník: přístroj je mapa toho, co venku
  // leží, a mapa s vypnutými kusy je lež o obzoru. Poloha filtru je
  // poloha ruky, ne rozhodnutí, takže žije na prvku obrazovky a
  // neukládá se; po vstupu na obrazovku je vždycky All.
  // ============================================================

  var FILTRY = [
    { id: '', jm: 'All' },
    { id: 'nove', jm: 'Undecided' },
    { id: 'prijate', jm: 'Accepted' }
  ];

  function projdeFiltrem(n, filtr) {
    if (filtr === 'prijate') return !!n.prijato;
    if (filtr === 'nove') return !n.prijato;
    return true;
  }

  /** Řada štítků nad seznamem. Štítek nese slovo I počet: kratší seznam
      pod zapnutým filtrem se jinak nedá odlišit od kratšího radaru.
      Volba, ve které by nebylo nic, se nekreslí vůbec, protože štítek
      s nulou je cesta do prázdna. */
  function kresliFiltry(el, nalezene, filtr) {
    ukaz(el, 'filtryBlok', nalezene.length > 0);
    if (!nalezene.length) return;
    var host = q(el, 'rdFiltry');
    if (!host) return;
    var kod = FILTRY.filter(function (f) {
      return !f.id || nalezene.some(function (n) { return projdeFiltrem(n, f.id); });
    }).map(function (f) {
      var n = nalezene.filter(function (x) { return projdeFiltrem(x, f.id); }).length;
      var zap = f.id === filtr;
      return '<button class="q-chip klik' + (zap ? ' akcent' : '') + '" type="button"' +
        ' data-akce="rdFiltr" data-id="' + esc(f.id) + '"' +
        ' aria-pressed="' + (zap ? 'true' : 'false') + '">' +
        (zap ? '<i class="tecka"></i>' : '') +
        esc(f.jm) + ' ' + esc(cislo(n)) + '</button>';
    }).join('');
    if (host.dataset.slozeno !== kod) {
      host.innerHTML = kod;
      host.dataset.slozeno = kod;
    }
  }

  function kresliBoky(el, s, nalezene) {
    var host = q(el, 'rdDuvody');
    if (!host) return;
    var nej = nalezene.reduce(function (a, n) { return Math.max(a, n.castka || 0); }, 0);
    var kod = nalezene.length
      ? nalezene.map(function (n) { return radekDuvodu(n, nej); }).join('')
      : '<div class="row"><span class="k muted">Nothing found yet</span>' +
        '<span class="v"></span></div>';
    if (host.dataset.slozeno !== kod) {
      host.innerHTML = kod;
      host.dataset.slozeno = kod;
    }
  }

  // ============================================================
  // POPTÁVKA, KTERÁ PŘIŠLA SAMA (mezera M20)
  //
  // Pipeline appky začíná zakázkou ve fázi inquiry, tedy věcí, která
  // už má číslo. Poptávka z telefonu, z doporučení nebo z formuláře na
  // webu proto neměla kam spadnout a žila v hlavě, dokud z ní nebyla
  // nabídka. Zápis stojí na Radaru, protože Radar je jediné místo
  // v appce, které mluví o příležitostech ZVENKU; důvod s čísly je
  // u značky v screens/26-radar.html.
  //
  // NIC SE TU NEPOČÍTÁ ANI NEUKLÁDÁ VLASTNÍ CESTOU. Zápis jde přesně
  // těmi dveřmi, kterými jde přijatý nález, tedy D.prijmiNalez(): karta
  // klienta se stavem lead a slib s termínem, obojí v jedné změně.
  // Druhá cesta k témuž by znamenala dvě různá místa, kde v appce
  // vzniká klient.
  //
  // ZDROJ SE POSÍLÁ, NEHÁDÁ SE. prijmiNalez() bere zdroj druhým
  // argumentem (datová vrstva, vlna 16) a ručně zapsaná poptávka je
  // "inbound", tedy teplý kontakt: člověk se ozval sám. Do vlny 16
  // se sem psal "radar" natvrdo a Outreach vedl takovou poptávku jako
  // studený kontakt, tedy bez nabídnutého e-mailu. Byla to nepravda
  // o původu, která měnila chování.
  // ============================================================

  /** Hodnota pole, ořezaná. Prázdný řetězec je platná odpověď. */
  function hodnota(el, klic) {
    var x = q(el, klic);
    return x ? String(x.value || '').trim() : '';
  }

  function vymaz(el, klic) {
    var x = q(el, klic);
    if (x) x.value = '';
  }

  /** Chyba VEDLE polí, větou a v činném rodě. Nikdy alert(): ten se
      odklikne a zmizí i s tím, co bylo špatně. */
  function chybaPoptavky(el, veta) {
    var x = q(el, 'poptChyba');
    if (!x) return;
    x.textContent = veta || '';
    x.hidden = !veta;
  }

  /** Zápis poptávky. Kdo a co jsou povinné, protože bez nich by karta
      neměla jméno a slib by neměl větu; odkud a termín povinné nejsou,
      poptávka se občas zapisuje za jízdy a doplní se z karty.

      Termín se posílá jen tehdy, když je dnešní nebo pozdější:
      prijmiNalez() sám dosadí týden a slib splatný včera je
      nesplnitelný v okamžiku, kdy vznikne. */
  function ulozPoptavku(el) {
    var kdo = hodnota(el, 'poptKdo');
    var co = hodnota(el, 'poptCo');
    var odkud = hodnota(el, 'poptOdkud');
    var kdy = hodnota(el, 'poptKdy');

    if (!kdo) { chybaPoptavky(el, 'Write down who asked.'); return; }
    if (!co) { chybaPoptavky(el, 'Write down what they want.'); return; }
    chybaPoptavky(el, '');

    // Poznámka na kartě nese obojí, co appka o poptávce ví: odkud
    // přišla a co chtěli. Bez zdroje se věta o zdroji nepíše vůbec,
    // "unknown source" je slovo navíc bez údaje.
    var veta = odkud ? (co + ' Came in through ' + odkud + '.') : co;

    var vysledek = D.prijmiNalez({
      // Id musí být stálé a vlastní: prijmiNalez() je podle něj
      // idempotentní a klíč nálezu Lovce má jiný tvar (hs-...), takže
      // se dvě cesty nemůžou potkat na jednom klíči.
      id: 'ruka-' + Date.now().toString(36),
      firma: kdo,
      nadpis: co,
      veta: veta,
      'do': (kdy && kdy >= D.den(D.dnes())) ? kdy : ''
    }, 'inbound');

    if (!vysledek) { chybaPoptavky(el, 'The inquiry did not save. Try it again.'); return; }
    Z.cvak('cedule');
    vymaz(el, 'poptKdo');
    vymaz(el, 'poptCo');
    vymaz(el, 'poptOdkud');
    vymaz(el, 'poptKdy');
    rekni('Logged ' + kdo + ', reply promised');
    var a = A();
    if (a) a.prekresli();
  }

  /** Fronta leadů, tedy karet klientů ve stavu lead. Čte se, nepočítá:
      stav i termín zapsal někdo jiný. Ke každému leadovi se hledá jeho
      nesplněný slib s nejbližším termínem, protože to je odpověď na
      otázku "kdy se ozvat"; lead bez slibu ji nemá a řekne to slovem. */
  function leady() {
    var out = (D.db.klienti || []).filter(function (k) { return k.stav === 'lead'; });
    return out.map(function (k) {
      var slib = (D.db.sliby || []).filter(function (s) {
        return s.komu === k.id && !s.splneno && s.termin;
      }).sort(function (a, b) { return a.termin < b.termin ? -1 : 1; })[0];
      // Id jde s sebou kvůli tlačítku Convert (vlna 18, C6): bez něj by
      // řádek fronty neměl na co ukázat a převod by se hledal jménem,
      // které nad zkušebními daty projdi.js nesou všechny karty stejné.
      return { id: k.id, jmeno: k.jmeno, termin: slib ? slib.termin : '' };
    }).sort(function (a, b) {
      if (!a.termin) return 1;
      if (!b.termin) return -1;
      return a.termin < b.termin ? -1 : 1;
    });
  }

  /** Fronta leadů do boku. Řádek s tlačítkem Convert kreslí deník
      (42-denik.js, vlna 18, C6); sestavení bez něj kreslí řádek jen se
      jménem a termínem, tedy tvar do vlny 18. Prázdno stojí v seznamu
      jako hlavní stav (.list .prazdno), ne jako holý .pod pod prázdnou
      deskou: nad prázdnou appkou je to jediné, co bok kreslí. */
  function kresliPoptavku(el) {
    var fronta = leady();
    var host = q(el, 'poptSeznam');
    if (!host) return;
    var dn = window.Etalon.denik;
    var kod = fronta.map(function (l) {
      if (dn && typeof dn.radekLeada === 'function') return dn.radekLeada(l);
      return '<div class="row"><span class="k">' + esc(zkrat(l.jmeno)) + '</span>' +
        '<span class="v muted">' +
        esc(l.termin ? 'reply ' + D.zbyva(l.termin) : 'no date yet') +
        '</span></div>';
    }).join('');
    if (!kod) {
      kod = '<div class="prazdno"><b>No leads waiting</b>Write the next inquiry down here ' +
        'and it will not get lost.' +
        // Fronta bez leadu je "ještě nezačalo", ne čistota: poptávka je
        // úkon, který udělá člověk, a tlačítko mluví stejně jako to nad
        // formulářem, aby se obě místa držela jednoho hesla.
        '<div class="center mt3"><button class="q-btn tichy" type="button" ' +
        'data-akce="poptUloz">Log the inquiry</button></div></div>';
    }
    if (host.dataset.slozeno !== kod) {
      host.innerHTML = kod;
      host.dataset.slozeno = kod;
    }
  }

  // WEB, vlna 16 (docs/39-vlna16.md)
  //
  // SEO tracker jako ctvrtá poloha Radaru (zdroj chovani open-seo:
  // keywords, rank tracking, audit, backlinks, brand lookup,
  // prompt explorer a search performance). Pet bloku: rank tracker
  // (slovo, pozice, cil a historie s jiskrou), audit checklist
  // (7 polozek, zdravi 0 az 100), denik zpetnych odkazu, AI
  // viditelnost a GSC import z CSV. Zadny scraping v appce, zadny
  // klic v prohlizeci: vsechno je rucni evidence a import souboru.
  // Kolekce seoData je jeden objekt v D.db, serverovou tabulku
  // stavi migrace 0010. Starsi data ji nemaji, tak se cte obrannne.
  // ============================================================

  var SEO_SLOVA_STROP = 20;
  var SEO_LINKY_STROP = 50;
  var SEO_AI_STROP = 30;
  var SEO_GSC_STROP = 200;
  var SEO_HISTORIE_STROP = 30;
  var SEO_STRANKY_STROP = 50;
  // Zamer dotazu voli clovek, ne modul. Prazdny retezec znamena
  // ze zamer jeste neni. Zadny vychozi zamer, zadna dobra hodnota.
  var SEO_ZAMERY = ['informational', 'transactional', 'navigational', 'commercial'];
  // On page checklist: rucni evidence ke strance, ne mereni.
  // Kazda polozka ma id a anglicke jmeno pro displej.
  var SEO_ONPAGE = [
    { id: 'op-title', nazev: 'Title fits the page' },
    { id: 'op-meta', nazev: 'Meta description fits the page' },
    { id: 'op-h1', nazev: 'One H1 per page' },
    { id: 'op-alt', nazev: 'Images carry alt text' },
    { id: 'op-kanon', nazev: 'Canonical points to itself' },
    { id: 'op-mobil', nazev: 'Readable on a phone' }
  ];

  // Sedm kontrol auditu. Klice ceske nejsou, audit je nova vec a od
  // zacatku mluvi anglicky. Poradi je poradi na obrazovce.
  var SEO_AUDIT = [
    { id: 'titulky', nazev: 'Titles' },
    { id: 'meta', nazev: 'Meta descriptions' },
    { id: 'og', nazev: 'Open Graph' },
    { id: 'schema', nazev: 'Schema markup' },
    { id: 'rychlost', nazev: 'Speed' },
    { id: 'odkazy', nazev: 'Internal links' },
    { id: 'mobil', nazev: 'Mobile' }
  ];

  var SEO_TYPY_LINKU = ['editorial', 'guest', 'directory', 'other'];
  var SEO_STAVY_LINKU = ['live', 'pending', 'lost'];

  function seoData() {
    var s = D.db.seoData;
    if (!s || typeof s !== 'object' || Array.isArray(s)) {
      return { slova: [], audit: {}, linky: [], ai: [], gsc: [],
               gscDen: '', gscCas: [], gscCasDen: '', gscImporty: [],
               stranky: [], onpage: {} };
    }
    return {
      slova: Array.isArray(s.slova) ? s.slova : [],
      audit: (s.audit && typeof s.audit === 'object') ? s.audit : {},
      linky: Array.isArray(s.linky) ? s.linky : [],
      ai: Array.isArray(s.ai) ? s.ai : [],
      gsc: Array.isArray(s.gsc) ? s.gsc : [],
      gscDen: String(s.gscDen || ''),
      gscCas: Array.isArray(s.gscCas) ? s.gscCas : [],
      gscCasDen: String(s.gscCasDen || ''),
      gscImporty: Array.isArray(s.gscImporty) ? s.gscImporty : [],
      stranky: Array.isArray(s.stranky) ? s.stranky : [],
      onpage: (s.onpage && typeof s.onpage === 'object') ? s.onpage : {}
    };
  }

  function ulozSeo(co) {
    D.zmen(function (d) {
      var s = d.seoData;
      if (!s || typeof s !== 'object' || Array.isArray(s)) s = {};
      if (!Array.isArray(s.slova)) s.slova = [];
      if (!s.audit || typeof s.audit !== 'object') s.audit = {};
      if (!Array.isArray(s.linky)) s.linky = [];
      if (!Array.isArray(s.ai)) s.ai = [];
      if (!Array.isArray(s.gsc)) s.gsc = [];
      if (!Array.isArray(s.stranky)) s.stranky = [];
      if (!s.onpage || typeof s.onpage !== 'object') s.onpage = {};
      co(s);
      d.seoData = s;
    });
  }

  function seoNoveId(pismeno) {
    return pismeno + Date.now().toString(36) +
      Math.floor(Math.random() * 900 + 100);
  }

  /** Slovo do trackeru. Stejne slovo se nezdvoji, pripise se novy
      bod historie a cil se prepise. Pozice je cislo 1 a dal. Cil je
      povinny u noveho slova: zadna dobra hodnota se nedosazuje.
      Zamer je nepovinny stitek z SEO_ZAMERY, prazdny kdyz neni. */
  function seoPridejSlovo(slovo, pozice, cil, zamer) {
    var w = String(slovo || '').trim().slice(0, 80).toLowerCase();
    var pos = Math.round(Number(pozice));
    var gol = Math.round(Number(cil));
    var zam = SEO_ZAMERY.indexOf(String(zamer || '').trim().toLowerCase()) >= 0
      ? String(zamer).trim().toLowerCase() : '';
    if (!w || !isFinite(pos) || pos < 1) return null;
    var dnes = D.den(D.dnes());
    var staryCil = 0;
    try {
      var vse = seoData().slova || [];
      vse.forEach(function (x) { if (x && x.slovo === w) staryCil = Number(x.cil) || 0; });
    } catch (e) {}
    if (!isFinite(gol) || gol < 1) {
      if (staryCil >= 1) gol = staryCil;
      else return null;
    }
    ulozSeo(function (s) {
      var radek = null;
      s.slova.forEach(function (x) { if (x && x.slovo === w) radek = x; });
      if (!radek) {
        radek = { id: seoNoveId('w'), slovo: w, pozice: pos,
                  cil: gol, zamer: zam, historie: [] };
        s.slova.push(radek);
      }
      radek.pozice = pos;
      radek.cil = gol;
      if (zam) radek.zamer = zam;
      radek.den = dnes;
      radek.historie = Array.isArray(radek.historie) ? radek.historie : [];
      var posledni = radek.historie[radek.historie.length - 1];
      if (!posledni || posledni.den !== dnes || posledni.pozice !== pos) {
        radek.historie.push({ den: dnes, pozice: pos });
      }
      if (radek.historie.length > SEO_HISTORIE_STROP) {
        radek.historie = radek.historie.slice(-SEO_HISTORIE_STROP);
      }
    });
    return w;
  }

  function seoSmazSlovo(id) {
    if (!id) return;
    ulozSeo(function (s) {
      s.slova = s.slova.filter(function (x) { return x && x.id !== id; });
    });
  }

  /** Pocet splnenych kontrol ze sedmi. Neni to skore webu,
      je to stav rucniho checklistu. Cislo 0 az 100 se nikde
      nepredstira jako zdravi webu. */
  function seoZdravi(audit) {
    var hotovo = 0;
    SEO_AUDIT.forEach(function (k) { if (audit && audit[k.id]) hotovo++; });
    return Math.round(hotovo / SEO_AUDIT.length * 100);
  }

  function seoKontrolHotovo(audit) {
    var hotovo = 0;
    SEO_AUDIT.forEach(function (k) { if (audit && audit[k.id]) hotovo++; });
    return hotovo;
  }

  function seoNastavZamer(id, zamer) {
    if (!id) return;
    var zam = SEO_ZAMERY.indexOf(String(zamer || '').trim().toLowerCase()) >= 0
      ? String(zamer).trim().toLowerCase() : '';
    ulozSeo(function (s) {
      s.slova.forEach(function (x) { if (x && x.id === id) x.zamer = zam; });
    });
  }

  // Inventar stranek: rucni evidence, ne mereni. Cesta nebo adresa
  // a kratka poznamka. Prazdny seznam je hlavni stav prvniho dne.
  function seoPridejStranku(adresa, poznamka) {
    var u = String(adresa || '').trim().slice(0, 200);
    if (!u) return null;
    if (!/^(\/|https?:\/\/)/.test(u)) return null;
    var z = { id: seoNoveId('p'), url: u,
      poznamka: String(poznamka || '').trim().slice(0, 120),
      den: D.den(D.dnes()) };
    ulozSeo(function (s) {
      s.stranky.unshift(z);
      if (s.stranky.length > SEO_STRANKY_STROP) s.stranky.length = SEO_STRANKY_STROP;
    });
    return z.id;
  }

  function seoSmazStranku(id) {
    if (!id) return;
    ulozSeo(function (s) {
      s.stranky = s.stranky.filter(function (x) { return x && x.id !== id; });
    });
  }

  function seoPreklopOnpage(id) {
    if (!id) return;
    ulozSeo(function (s) { s.onpage[id] = !s.onpage[id]; });
  }

  function seoOnpageHotovo(onpage) {
    var hotovo = 0;
    SEO_ONPAGE.forEach(function (k) { if (onpage && onpage[k.id]) hotovo++; });
    return hotovo;
  }

  function seoPreklopAudit(id) {
    if (!id) return;
    ulozSeo(function (s) { s.audit[id] = !s.audit[id]; });
  }

  function seoPridejLink(url, anchor, typ, stav) {
    var u = String(url || '').trim().slice(0, 200);
    if (!/^https?:\/\//i.test(u)) return null;
    if (SEO_TYPY_LINKU.indexOf(typ) < 0) typ = 'other';
    if (SEO_STAVY_LINKU.indexOf(stav) < 0) stav = 'pending';
    var z = { id: seoNoveId('l'), url: u,
      anchor: String(anchor || '').trim().slice(0, 80),
      typ: typ, stav: stav, den: D.den(D.dnes()) };
    ulozSeo(function (s) { s.linky.unshift(z); });
    return z.id;
  }

  function seoSmazLink(id) {
    if (!id) return;
    ulozSeo(function (s) {
      s.linky = s.linky.filter(function (x) { return x && x.id !== id; });
    });
  }

  /** AI viditelnost: dotaz, jestli model cituje nas, a jestli cituje
      rivala. Oboji rucni evidence z prompt exploreru, appka se nikam
      nepta. */
  function seoPridejAi(dotaz, my, rival, rivalCitovan) {
    var o = String(dotaz || '').trim().slice(0, 120);
    if (!o) return null;
    var z = { id: seoNoveId('a'), dotaz: o, my: !!my,
      rival: String(rival || '').trim().slice(0, 80),
      rivalCitovan: !!rivalCitovan, den: D.den(D.dnes()) };
    ulozSeo(function (s) { s.ai.unshift(z); });
    return z.id;
  }

  function seoSmazAi(id) {
    if (!id) return;
    ulozSeo(function (s) {
      s.ai = s.ai.filter(function (x) { return x && x.id !== id; });
    });
  }

  /** GSC uchovava dve oddelene tabulky: dotazy a dny. Soucet dotazu
      neni soucet celeho webu (GSC cast dotazu anonymizuje), proto se
      nikdy nespojuji do jedne rady. Datum importu neni datum mereni. */
  // Provenance is bounded and private. Reject imports, never evict history.
  var SEO_GSC_BATCHES = 32;
  var SEO_GSC_BYTES = 2 * 1024 * 1024;
  function seoLimityGsc() {
    return { batches: SEO_GSC_BATCHES, bytes: SEO_GSC_BYTES, queries: SEO_GSC_STROP, days: 550 };
  }
  function seoGscDatum(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
    var d = new Date(value + 'T12:00:00Z');
    return isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
  }
  function seoGscChyba(code, message) {
    var e = new Error(message); e.code = code; return e;
  }
  function seoScopeGsc(meta) {
    var out = {};
    ['property', 'from', 'to', 'type'].forEach(function (key) {
      var value = meta && meta[key];
      if (value != null && typeof value !== 'string') throw seoGscChyba('gsc_metadata', 'Import metadata must be text.');
      out[key] = value && value.trim() ? value.trim() : null;
    });
    if ((out.from && !seoGscDatum(out.from)) || (out.to && !seoGscDatum(out.to)) ||
        (out.from && out.to && out.from > out.to)) throw seoGscChyba('gsc_metadata', 'Invalid import period.');
    return out;
  }

  function seoParseGsc(text, metadata) {
    var scope;
    try { scope = seoScopeGsc(metadata); }
    catch (e) { return { radky: [], chyba: e.message, code: e.code || 'gsc_invalid' }; }
    var original = String(text || '');
    if (new TextEncoder().encode(original).length > SEO_GSC_BYTES) {
      return { radky: [], chyba: 'Import provenance byte limit exceeded.', code: 'gsc_limit' };
    }
    var raw = String(text || '').replace(/^\uFEFF/, '');
    var prvni = raw.split(/\r?\n/)[0] || '';
    var del = prvni.indexOf('\t') >= 0 ? '\t' : (prvni.indexOf(';') >= 0 ? ';' : ',');
    var tabulka = [], radek = [], bunka = '', citace = false, poCitaci = false;
    function chybaCsv(veta) { return { radky: [], preskoceno: 1, chyba: veta, code: 'gsc_csv' }; }
    // Quoted whitespace/newlines are data. Quotes after text or text after a
    // closing quote are malformed input, not permission to repair a query.
    for (var n = 0; n <= raw.length; n++) {
      var znak = raw[n];
      if (citace) {
        if (znak === undefined) return chybaCsv('Unclosed CSV quote');
        if (znak === '"' && raw[n + 1] === '"') { bunka += '"'; n++; }
        else if (znak === '"') { citace = false; poCitaci = true; }
        else bunka += znak;
      } else if (znak === del || znak === '\n' || znak === '\r' || znak === undefined) {
        radek.push(bunka); bunka = ''; poCitaci = false;
        if (znak !== del) {
          if (radek.some(Boolean)) tabulka.push(radek);
          radek = [];
          if (znak === '\r' && raw[n + 1] === '\n') n++;
        }
      } else if (znak === '"' && !bunka && !poCitaci) citace = true;
      else {
        if (poCitaci || znak === '"') return chybaCsv('Invalid CSV quote placement');
        bunka += znak;
      }
    }
    if (!tabulka.length) return { radky: [], preskoceno: 0 };
    function normal(t) { return String(t).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
    var hlava = tabulka[0].map(normal);
    function sloupec(jmena) { return hlava.findIndex(function (h) { return jmena.indexOf(h) >= 0; }); }
    var den = sloupec(['date', 'datum', 'day', 'den']);
    var dotaz = sloupec(['query', 'queries', 'dotaz', 'dotazy', 'top queries', 'nejcastejsi dotazy', 'nejpopularnejsi dotazy']);
    var klik = sloupec(['clicks', 'click', 'prokliky', 'kliky', 'kliknuti']);
    var imprese = sloupec(['impressions', 'imprese', 'zobrazeni']);
    var pozice = sloupec(['position', 'pozice', 'avg. position', 'average position', 'prumerna pozice']);
    var extra = {
      page: sloupec(['page', 'pages', 'top pages', 'url', 'stranka', 'stranky']),
      country: sloupec(['country', 'zeme']), device: sloupec(['device', 'zarizeni'])
    };
    var scopeCols = {
      property: sloupec(['property', 'site', 'site url']),
      from: sloupec(['start date', 'from', 'period start']),
      to: sloupec(['end date', 'to', 'period end']),
      type: sloupec(['search type', 'type'])
    };
    var maHlavu = den >= 0 || dotaz >= 0 || klik >= 0 || imprese >= 0;
    // Stare soubory bez hlavicky si zachovavaji puvodni poradi.
    if (!maHlavu) { dotaz = 0; imprese = 1; klik = 2; pozice = 3; }
    if ((den < 0 && dotaz < 0) || klik < 0 || imprese < 0) {
      return { radky: [], preskoceno: tabulka.length - 1, chyba: 'Use the Dates or Queries export with clicks and impressions.' };
    }
    function cislo(b) {
      var t = String(b == null ? '' : b).trim().replace(/[\s\u00a0]/g, '');
      if (!t) return null;
      if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
      else t = t.replace(',', '.');
      var v = Number(t);
      return isFinite(v) && v >= 0 ? v : null;
    }
    var ven = [], preskoceno = 0, orezano = 0, druh = dotaz >= 0 ? 'dotazy' : 'dny';
    var limit = druh === 'dny' ? 550 : SEO_GSC_STROP;
    for (var i = maHlavu ? 1 : 0; i < tabulka.length; i++) {
      var b = tabulka[i];
      if (maHlavu && b.length !== hlava.length) return chybaCsv('CSV row has a different number of columns.');
      var c = cislo(b[klik]), imp = cislo(b[imprese]);
      var query = dotaz >= 0 ? String(b[dotaz] || '') : null;
      var date = den >= 0 ? String(b[den] || '') : null;
      if ((dotaz >= 0 && !query.trim()) || c === null || imp === null || c > imp ||
          (den >= 0 && !seoGscDatum(date))) { preskoceno++; continue; }
      var rowScope = {}, dimensions = {};
      try {
        Object.keys(scopeCols).forEach(function (key) {
          var col = scopeCols[key], value = col >= 0 ? String(b[col] || '').trim() : null;
          if (value && scope[key] && value !== scope[key]) throw seoGscChyba('gsc_metadata', 'CSV metadata conflicts with the supplied import scope.');
          rowScope[key] = value || scope[key];
        });
        rowScope = seoScopeGsc(rowScope);
        if (date && ((rowScope.from && date < rowScope.from) || (rowScope.to && date > rowScope.to))) {
          throw seoGscChyba('gsc_metadata', 'CSV date is outside the supplied import period.');
        }
      } catch (e) { return { radky: [], chyba: e.message, code: e.code || 'gsc_invalid' }; }
      if (dotaz >= 0) dimensions.query = query;
      if (den >= 0) dimensions.date = date;
      Object.keys(extra).forEach(function (key) {
        if (extra[key] >= 0) dimensions[key] = b[extra[key]] || null;
      });
      if (ven.length >= limit) { orezano++; continue; }
      var r = { prokliky: Math.round(c), zobrazeni: Math.round(imp), pozice: cislo(b[pozice]),
        gscScope: rowScope, gscDimensions: dimensions };
      if (date !== null) r.den = date;
      if (query !== null) r.dotaz = query;
      ven.push(r);
    }
    return { radky: ven, druh: druh, preskoceno: preskoceno, orezano: orezano,
      provenance: { csv: original, metadata: scope, headers: maHlavu ? tabulka[0].slice() : null } };
  }

  function seoGscKlic(row, kind, batch) {
    var s = row.gscScope, known = s.property && s.from && s.to && s.type;
    var dimensions = Object.keys(row.gscDimensions).sort().map(function (key) {
      return [key, row.gscDimensions[key]];
    });
    return JSON.stringify([kind, s.property, s.from, s.to, s.type, dimensions, known ? null : batch]);
  }

  // Every conflict and capacity check happens before D.zmen. Old unscoped rows
  // are preserved verbatim; author/import date never supply missing scope.
  function seoUlozGsc(vysledek) {
    if (!vysledek || vysledek.chyba || !vysledek.provenance || !vysledek.radky.length) {
      throw seoGscChyba((vysledek && vysledek.code) || 'gsc_invalid', (vysledek && vysledek.chyba) || 'No valid import provenance.');
    }
    var s = seoData(), batches = s.gscImporty.slice(), evidence = vysledek.provenance;
    var same = batches.find(function (b) {
      return b.csv === evidence.csv && JSON.stringify(b.metadata) === JSON.stringify(evidence.metadata);
    });
    if (same) return { batchId: same.id, reimport: true, rows: same.keys.length };
    if (batches.length >= SEO_GSC_BATCHES) throw seoGscChyba('gsc_limit', 'Import batch limit reached. No history was removed.');
    var counter = 1;
    while (batches.some(function (b) { return b.id === 'gsc-' + counter; })) counter++;
    var id = 'gsc-' + counter, field = vysledek.druh === 'dny' ? 'gscCas' : 'gsc';
    var rows = s[field].slice(), known = Object.create(null), keys = [];
    rows.forEach(function (r) { if (r && r.gscKey) known[r.gscKey] = r; });
    vysledek.radky.forEach(function (r) {
      var key = seoGscKlic(r, vysledek.druh, id), old = known[key];
      if (old && (old.prokliky !== r.prokliky || old.zobrazeni !== r.zobrazeni || old.pozice !== r.pozice)) {
        throw seoGscChyba('gsc_conflict', 'Import conflict: the same scoped row has different metrics. Original data was kept.');
      }
      if (!old) {
        var copy = Object.assign({}, r, { gscKey: key });
        rows.push(copy); known[key] = copy;
      }
      if (keys.indexOf(key) < 0) keys.push(key);
    });
    if (rows.length > (field === 'gscCas' ? 550 : SEO_GSC_STROP)) {
      throw seoGscChyba('gsc_limit', 'Imported row limit reached. No history was removed.');
    }
    var batch = { id: id, csv: evidence.csv, metadata: evidence.metadata, headers: evidence.headers,
      kind: vysledek.druh, keys: keys, importedAt: D.den(D.dnes()) };
    batches.push(batch);
    if (new TextEncoder().encode(JSON.stringify(batches)).length > SEO_GSC_BYTES) {
      throw seoGscChyba('gsc_limit', 'Import provenance byte limit exceeded. No history was removed.');
    }
    ulozSeo(function (target) {
      target[field] = rows;
      target[field === 'gscCas' ? 'gscCasDen' : 'gscDen'] = batch.importedAt;
      target.gscImporty = batches;
    });
    return { batchId: id, reimport: false, rows: keys.length };
  }

  // A missing batch never means all sites. Optional property is an exact filter.
  function seoVyberGsc(batchId, property) {
    var s = seoData(), batch = s.gscImporty.find(function (b) { return b.id === batchId; });
    var keys = batch ? batch.keys : [], filterProperty = arguments.length > 1;
    function match(row) {
      if (!row || (batchId === 'legacy' ? !!row.gscKey : keys.indexOf(row.gscKey) < 0)) return false;
      return !filterProperty || ((row.gscScope && row.gscScope.property) || null) === property;
    }
    return JSON.parse(JSON.stringify({ gsc: s.gsc.filter(match), gscCas: s.gscCas.filter(match),
      batch: batch ? { id: batch.id, metadata: batch.metadata, headers: batch.headers,
        kind: batch.kind, importedAt: batch.importedAt, rows: batch.keys.length } : null,
      gscDen: batch ? batch.importedAt : '', gscCasDen: batch ? batch.importedAt : '' }));
  }

  /** Jiskra historie pres kresba.jiskra, vlna 17 faze 2. Drive byla
      rucni SVG polyline tady; ted jede sdilenou kresbou, ktera umi
      min, max, posledni hodnotu a bublinu s datem, tedy radek rika
      sve tri cisla i bez najeti. Pozice se invertuje, protoze u ranku
      je nize lepsi: jiskra roste nahoru, takze lepsi pozice musi byt
      vyssi, tedy z pozice se odvodi MAX + 1 minus pozice. */
  function seoJiskryDo(host, slova) {
    var K = window.Etalon.kresba;
    if (!host || !K || typeof K.jiskra !== 'function') return;
    [].slice.call(host.querySelectorAll('.seo-jiskra')).forEach(function (j) {
      var w = slova.find(function (x) { return String(x.id) === j.getAttribute('data-seo-id'); });
      var o = w ? seoJiskraVolby(w) : null;
      if (!o) return;
      K.jiskra(j, o);
    });
  }

  /** Možnosti té jiskry z jednoho měřeného slova. Vytaženo z
      seoJiskryDo, protože je to čistá funkce nad w.historie: kresba chce
      předmět, ne výpočet, a to má být jedno místo, ne kresba plus
      bublina plus tabulka. Vrací null, když se kreslit nemá. */
  function seoJiskraVolby(w) {
    if (!w || !Array.isArray(w.historie) || w.historie.length < 2) return null;
    // Chybi-li mereni, nesmi se promknout v nulu. isFinite(null) je true,
    // takze stary zapis vracel pro prazdnou pozici nejvyshi bod jiskry,
    // tedy nejlepsi poradi, jaké jde mít, a radek se dival, jako kdyby
    // se to misto opravdu dostalo. Stejna veta jako u K.cara na bod bez
    // hodnoty (kresba.js:3473).
    var meritelny = function (h) {
      return !!(h && h.pozice !== null && h.pozice !== '' && isFinite(h.pozice));
    };
    // Strop z namerenych pozic, ne z natvrdo dobreho cile.
    var max = 1;
    w.historie.forEach(function (h) {
      if (meritelny(h) && h.pozice > max) max = h.pozice;
    });
    if (isFinite(Number(w.cil)) && Number(w.cil) > max) max = Number(w.cil);
    w.historie.forEach(function (h) {
      if (meritelny(h) && h.pozice > max) max = h.pozice;
    });
    // Invertovana rada: pozice 1 je nejvyshi bod jiskry. Strop je
    // max + 1, aby pozice 1 nesla po same hrane tahu.
    var hodnoty = w.historie.map(function (h) {
      return meritelny(h) ? (max + 1 - h.pozice) : null;
    });
    var popisky = w.historie.map(function (h) {
      return (h && h.den) ? D.datumKratce(h.den) : '';
    });
    var maCilJ = isFinite(Number(w.cil)) && Number(w.cil) >= 1;
    // Zpet na puvodni pozici: jiskra drzi invertovanou osu, ale
    // bublina mlci o aritmetice a rika pozici.
    var naPozici = function (x) { return 'position ' + Math.round(max + 1 - x); };
    // Radky datove tabulky. Format vraci celou vetu ("position 12") a to
    // je HODNOTA, ne popis radku; popis musi radek cist jako vetu, takze
    // ho nese den mereni. Chybi-li mereni, radek rika No data, stejne
    // jako K.cara na bod bez hodnoty (kresba.js:3476).
    var radky = w.historie.map(function (h, i) {
      return {
        popis: (h && h.den) ? D.datumKratce(h.den) : 'Measurement ' + (i + 1),
        hodnota: meritelny(h) ? naPozici(max + 1 - h.pozice) : 'No data'
      };
    });
    return {
      hodnoty: hodnoty,
      popisky: popisky,
      sirka: 120,
      pas: 32,
      cil: maCilJ ? max + 1 - Number(w.cil) : null,
      cilPopis: maCilJ ? 'Goal rank ' + Number(w.cil) : 'No goal set',
      strop: max,
      format: naPozici,
      popis: 'Rank history, lower is better',
      jednotka: '',
      // Souhrn nese rozpeti mereni, ne dnesni cislo: to uz nese velke
      // cislo v karte vedle jiskry a v popisu by se jen opakovalo.
      souhrn: D.kusy(w.historie.length, 'measurement') + ' from ' + radky[0].popis +
        ' to ' + radky[radky.length - 1].popis,
      tabulka: radky,
      nadpisTabulky: 'Rank history'
    };
  }

  /** Poradi slov podle zhorseni. Propad prvni, pak bez trendu a stejne,
      zlepseni posledni. Nizsi pozice je lepsi, takze zaporna zmena je propad. */
  function seoZmenaSlova(w) {
    var h = Array.isArray(w.historie) ? w.historie.filter(function (x) { return x && Number(x.pozice) > 0; }) : [];
    return h.length > 1 ? Number(h[h.length - 2].pozice) - Number(w.pozice) : null;
  }
  function seoPoradiZhorseni(a, b) {
    var za = seoZmenaSlova(a), zb = seoZmenaSlova(b);
    var ra = za === null ? 0 : (za < 0 ? za - 1000000 : za);
    var rb = zb === null ? 0 : (zb < 0 ? zb - 1000000 : zb);
    return ra - rb;
  }
  function seoRadekSlova(w) {
    var cil = Number(w.cil) || 0;
    var maCil = cil >= 1;
    var historie = Array.isArray(w.historie) ? w.historie.filter(function (h) { return h && Number(h.pozice) > 0; }) : [];
    var zmena = historie.length > 1 ? Number(historie[historie.length - 2].pozice) - Number(w.pozice) : null;
    // Zmena pozice je spocitana z rucnich mereni, ne import.
    var trend = zmena === null ? 'First manual measurement' : (zmena > 0 ? 'Up ' + zmena + ', computed' : zmena < 0 ? 'Down ' + Math.abs(zmena) + ', computed' : 'Unchanged, computed');
    var zamer = SEO_ZAMERY.indexOf(String(w.zamer || '').toLowerCase()) >= 0 ? String(w.zamer).toLowerCase() : '';
    return '<div class="seo-rank"><div class="seo-rank-hlava"><span class="txt">' + esc(w.slovo) + '</span>' +
      (maCil ? '<span class="q-chip mala' + (w.pozice <= cil ? ' uspech' : '') + '">' +
      (w.pozice <= cil ? 'Goal reached' : 'Goal ' + cil) + '</span>'
        : '<span class="q-chip mala">No goal yet</span>') + '</div>' +
      '<div class="seo-rank-cisla"><strong class="title tab">' + esc(String(w.pozice)) + '</strong>' +
      '<span class="pod">' + esc(trend) + '</span>' +
      /* Jiskra na vlastni radku. Datova tabulka, kterou kresba postavi
         vedle hostitele (05-graf.js:744), by jinak padla do flexovoho
         radku .seo-rank-cisla jako dalsi polozka a zvedla jeho vysku.
         Tento obal ji nese, takze obe jsou v bloku na plnou sirku radku.
         Bez triedy zamerne: pravidlo pro tenhle obal by patrilo
         26-radar.html, kde .seo-rank-cisla stoji, a tady by byla
         druha kopie. */
      (historie.length > 1 ? '<div style="flex:0 0 100%"><span class="seo-jiskra" data-seo-id="' + esc(w.id) + '"></span></div>' : '<span class="pod">Add another measurement for a trend.</span>') + '</div>' +
      '<div class="seo-rank-pata"><span class="pod">' + esc(w.den ? 'Manual entry ' + D.datumKratce(w.den) : 'No measurement date') +
      (zamer ? ' · intent ' + esc(zamer) : ' · intent not set') + '</span>' +
      '<button class="q-btn tichy" type="button" data-akce="seoZmerSlovo" data-id="' + esc(w.id) + '">Update rank</button>' +
      '<button class="q-btn tichy" type="button" data-akce="seoZamer" data-id="' + esc(w.id) + '">Intent</button>' +
      '<button class="q-btn tichy" type="button" data-akce="seoSmazSlovo" data-id="' + esc(w.id) + '" aria-label="Delete ' + esc(w.slovo) + '">Delete</button></div></div>';
  }

  function seoKlik(akce, tlacitko, el) {
    var a = A();
    function hotovo(veta) {
      Z.cvak('cedule');
      rekni(veta);
      if (a) a.prekresli();
    }
    if (akce === 'seoSlovo') {
      if (!a) return;
      a.dialog('Track a word', 'Keyword in lower case', function (text) {
        var w = String(text || '').trim().slice(0, 80);
        if (!w) { rekni('A keyword needs a word'); return; }
        a.dialog('Position and goal', 'Two numbers with a space, goal is required', function (cisla) {
          var m = String(cisla || '').split(/\s+/).map(Number);
          var id = seoPridejSlovo(w, m[0], m[1]);
          if (!id) { rekni('Position and goal must be numbers, goal is required'); return; }
          hotovo('Word tracked, manual entry');
        });
      });
      return;
    }
    if (akce === 'seoZamer') {
      var wz = seoData().slova.find(function (w) { return w.id === tlacitko.dataset.id; });
      if (!a || !wz) return;
      a.vyber('Search intent for ' + wz.slovo, SEO_ZAMERY.map(function (z) {
        return { nadpis: z, zamer: z };
      }).concat([{ nadpis: 'Not set', zamer: '' }]), function (v) {
        if (!v) return;
        seoNastavZamer(wz.id, v.zamer);
        hotovo(v.zamer ? 'Intent ' + v.zamer : 'Intent cleared');
      });
      return;
    }
    if (akce === 'seoZmerSlovo') {
      var word = seoData().slova.find(function (w) { return w.id === tlacitko.dataset.id; });
      if (!a || !word) return;
      a.dialog('Update ' + word.slovo, 'Position and goal, separated by a space', function (text) {
        var m = String(text || '').trim().split(/\s+/).map(Number);
        if (!seoPridejSlovo(word.slovo, m[0], m[1] || word.cil)) { rekni('Position must be a positive number'); return; }
        hotovo('Rank updated');
      });
      return;
    }
    if (akce === 'seoSmazSlovo') {
      seoSmazSlovo(tlacitko.dataset.id);
      Z.cvak('guma');
      if (a) a.prekresli();
      return;
    }
    if (akce === 'seoAudit') {
      seoPreklopAudit(tlacitko.dataset.id);
      Z.cvak('kov');
      if (a) a.prekresli();
      return;
    }
    if (akce === 'seoLink') {
      if (!a) return;
      a.dialog('Backlink URL', 'Full address with https', function (text) {
        var u = String(text || '').trim();
        if (!/^https?:\/\//i.test(u)) { rekni('An address starts with https'); return; }
        a.dialog('Anchor text', 'Words that carry the link', function (anchor) {
          var id = seoPridejLink(u, anchor, 'editorial', 'pending');
          if (!id) { rekni('The link would not save'); return; }
          hotovo('Backlink logged');
        });
      });
      return;
    }
    if (akce === 'seoSmazLink') {
      seoSmazLink(tlacitko.dataset.id);
      Z.cvak('guma');
      if (a) a.prekresli();
      return;
    }
    if (akce === 'seoAi') {
      if (!a) return;
      a.dialog('AI prompt', 'Question you asked the model', function (text) {
        var o = String(text || '').trim().slice(0, 120);
        if (!o) { rekni('A prompt needs words'); return; }
        a.vyber('Did it cite us', [
          { nadpis: 'Yes, cited', my: true },
          { nadpis: 'No, missed', my: false }
        ], function (v) {
          if (!v) return;
          seoPridejAi(o, v.my, '', false);
          hotovo(v.my ? 'Cited, logged' : 'Missed, logged');
        });
      });
      return;
    }
    if (akce === 'seoSmazAi') {
      seoSmazAi(tlacitko.dataset.id);
      Z.cvak('guma');
      if (a) a.prekresli();
      return;
    }
    // GSC import jde stejnou cestou jako Fakturoid v 50-system.js:
    // vyber souboru, FileReader, parser, ulozit. Soubor se nejmenuje,
    // cte se obsah.
    if (akce === 'seoGsc') {
      var auth = window.Etalon.ucet;
      if (!auth || !auth.epoch || !auth.mam() || !auth.kdo().uid) {
        rekni('Sign in before importing private Search Console data.'); return;
      }
      var epoch = auth.epoch();
      function aktualniImport() {
        return window.Etalon.ucet === auth && auth.epoch() === epoch && auth.mam();
      }
      if (!window.FileReader) { rekni('The file would not open'); return; }
      var pole = document.createElement('input');
      pole.type = 'file';
      pole.accept = '.csv,text/csv';
      pole.onchange = function () {
        if (!aktualniImport()) return;
        var soubor = pole.files && pole.files[0];
        if (!soubor) return;
        if (soubor.size > 5 * 1024 * 1024) { rekni('Use a CSV smaller than 5 MB'); return; }
        var ctecka = new FileReader();
        ctecka.onerror = function () {
          if (!aktualniImport()) return;
          Z.cvak('chyba');
          rekni('The file would not read');
        };
        ctecka.onload = function () {
          if (!aktualniImport()) return;
          try {
            var vysledek = seoParseGsc(String(ctecka.result));
            if (!vysledek.radky.length) {
              rekni(vysledek.chyba || 'No valid rows in the file');
              return;
            }
            seoUlozGsc(vysledek);
            Z.cvak('cedule');
            rekni(vysledek.radky.length + (vysledek.druh === 'dny' ? ' days imported' : ' queries imported') +
              (vysledek.preskoceno ? ', ' + vysledek.preskoceno + ' invalid rows skipped' : '') +
              (vysledek.orezano ? ', ' + vysledek.orezano + ' rows beyond the import limit' : ''));
            if (a) a.prekresli();
          } catch (e) {
            Z.cvak('chyba');
            rekni((e && e.message) || 'The file would not parse');
          }
        };
        ctecka.readAsText(soubor);
      };
      pole.click();
      return;
    }
    if (akce === 'seoStranka') {
      if (!a) return;
      a.dialog('Page address', 'Path with / or full https address', function (text) {
        var u = String(text || '').trim().slice(0, 200);
        if (!/^(\/|https?:\/\/)/.test(u)) { rekni('A page starts with / or https'); return; }
        a.dialog('Note', 'What this page should do', function (poznamka) {
          var id = seoPridejStranku(u, poznamka);
          if (!id) { rekni('The page would not save'); return; }
          hotovo('Page logged, manual inventory');
        });
      });
      return;
    }
    if (akce === 'seoSmazStranka') {
      seoSmazStranku(tlacitko.dataset.id);
      Z.cvak('guma');
      if (a) a.prekresli();
      return;
    }
    if (akce === 'seoOnpage') {
      seoPreklopOnpage(tlacitko.dataset.id);
      Z.cvak('kov');
      if (a) a.prekresli();
      return;
    }
  }

  function seoCislo(n) { return Number(n || 0).toLocaleString('en-GB'); }
  function seoProcenta(n) { return Number(n).toFixed(1) + '%'; }

  function seoDashboard(el, s) {
    var dny = s.gscCas.filter(function (r) { return r && /^\d{4}-\d{2}-\d{2}$/.test(r.den); }).slice().sort(function (a, b) { return a.den.localeCompare(b.den); });
    var zdroj = dny.length ? dny : s.gsc;
    // Soucet je spocitany z importu, ne mereni celeho webu.
    var kliky = zdroj.reduce(function (n, r) { return n + (Number(r.prokliky) || 0); }, 0);
    var imprese = zdroj.reduce(function (n, r) { return n + (Number(r.zobrazeni) || 0); }, 0);
    var pokryti = dny.length ? 'Measured ' + D.datumKratce(dny[0].den) + ' to ' + D.datumKratce(dny[dny.length - 1].den) + ', computed total' : 'Imported queries only, computed total';
    pis(el, 'webKliky', zdroj.length ? seoCislo(kliky) : 'No data');
    pis(el, 'webImprese', zdroj.length ? seoCislo(imprese) : 'No data');
    pis(el, 'webCtr', imprese > 0 ? seoProcenta(kliky / imprese * 100) + ', computed' : 'n/a');
    pis(el, 'webObdobi', s.gscImporty.length ? 'Open SEO to select an import batch and property.' :
      zdroj.length ? pokryti : 'Import a Search Console CSV to start. Nothing is measured here.');
    pis(el, 'webGscZdroj', s.gscImporty.length ? 'Open SEO to select an import batch and property.' : dny.length ? dny.length + ' imported days with measured values. Latest import ' + D.datumKratce(s.gscCasDen || dny[dny.length - 1].den) + '. Import adds rows, it never replaces the other table.' :
      s.gsc.length ? 'Imported queries can exclude anonymised searches. Import Dates for site totals and trends. Import adds rows.' : 'Dates draws trends. Queries fills the table. Each import adds rows, importing one keeps the other.');
    var K = window.Etalon.kresba;
    if (!K || !K.cara) return;
    // Poslednich 30 kalendarnich dni ma na obou displejich stejny krok.
    // Chybejici den je dira, nikdy nula ani spojnice pres chybejici data.
    var rada = [], mapa = {};
    dny.forEach(function (r) { mapa[r.den] = r; });
    if (dny.length) {
      var posledni = new Date(dny[dny.length - 1].den + 'T12:00:00Z');
      for (var i = 29; i >= 0; i--) {
        var datum = new Date(posledni); datum.setUTCDate(datum.getUTCDate() - i);
        var den = datum.toISOString().slice(0, 10);
        if (den >= dny[0].den) rada.push(mapa[den] || { den: den, prokliky: null, zobrazeni: null });
      }
    }
    var popisky = rada.map(function (r) { return D.datumKratce(r.den); });
    var sig = JSON.stringify(rada);
    [
      { slot: 'webKlikyGraf', pole: 'prokliky', jmeno: 'Clicks', format: seoCislo, jednotka: 'clicks' },
      { slot: 'webImpreseGraf', pole: 'zobrazeni', jmeno: 'Impressions', format: seoCislo, jednotka: 'impressions' },
      { slot: 'webCtrGraf', pole: 'ctr', jmeno: 'CTR', format: seoProcenta, jednotka: '%' }
    ].forEach(function (m) {
      var host = q(el, m.slot);
      if (!host || host.dataset.sig === sig) return;
      host.dataset.sig = sig;
      K.cara(host, {
        rady: [{ jmeno: m.jmeno, hodnoty: rada.map(function (r) { return m.pole === 'ctr' ? (r.zobrazeni > 0 ? r.prokliky / r.zobrazeni * 100 : null) : r[m.pole]; }), plocha: true }],
        popisky: popisky, format: m.format, legenda: false,
        popis: m.jmeno + ', up to 30 days ending with the last imported date',
        jednotka: m.jednotka,
        obdobi: dny.length ? (D.datumKratce(dny[0].den) + ' to ' + D.datumKratce(dny[dny.length - 1].den)) : '',
        prazdno: dny.length ? 'No measured values in this period.' : 'Import the Dates CSV to draw this trend.'
      });
    });
  }

  /** Cela poloha Web. Kazdy blok ma tri stavy: prazdno (zacatek),
      rozdelano (audit castecne, rank bez cile se nepise, cil je
      povinny) a preplneni (nad strop se zbytek secte do archivu). */
  function kresliWeb(el) {
    var s = seoData();
    // The legacy panel has no batch/property selector. Clear only its read
    // projection, never the stored rows or source CSV, rather than mix sites.
    if (s.gscImporty.length) { s.gsc = []; s.gscCas = []; }
    var zdravi = seoZdravi(s.audit);
    var hotovoAudit = seoKontrolHotovo(s.audit);

    // Checklist rucni evidence, ne skore webu. Zadny merak 0 az 100,
    // zadne dobre cislo natvrdo: pocet splnenych ze sedmi.
    pis(el, 'webZdravi', hotovoAudit + ' of ' + SEO_AUDIT.length);
    pis(el, 'webZdraviChip', 'Checklist ' + hotovoAudit + ' of ' + SEO_AUDIT.length + ', manual');
    var chip = q(el, 'webZdraviChip');
    if (chip) {
      chip.classList.remove('uspech', 'varovani', 'pozor');
      if (hotovoAudit === SEO_AUDIT.length) chip.classList.add('uspech');
    }

    // Merak zustava jako ukazatel postupu checklistu, ne zdravi webu.
    var merakHost = q(el, 'webZdraviMerak');
    var K = window.Etalon.kresba;
    if (merakHost && K && typeof K.merak === 'function') {
      var sig = String(zdravi);
      if (merakHost.dataset.sig !== sig) {
        merakHost.dataset.sig = sig;
        K.merak(merakHost, {
          hodnota: zdravi,
          max: 100,
          jmeno: 'Manual checklist progress',
          format: function (x) { return String(Math.round(x)); },
          popis: 'Manual checklist progress, computed from ticked items',
          stredPopis: 'percent'
        });
      }
    }

    var slova = q(el, 'webSlova');
    if (slova) {
      var razena = s.slova.slice().sort(seoPoradiZhorseni);
      var kodSlov = razena.length
        ? razena.slice(0, SEO_SLOVA_STROP).map(seoRadekSlova).join('')
        : '<div class="row"><span class="k muted">No words tracked yet</span>' +
          '<span class="v"></span></div>';
      if (s.slova.length > SEO_SLOVA_STROP) {
        kodSlov += '<div class="row"><span class="k muted">' +
          (s.slova.length - SEO_SLOVA_STROP) + ' more in archive</span>' +
          '<span class="v"></span></div>';
      }
      if (slova.dataset.slozeno !== kodSlov) {
        slova.innerHTML = kodSlov;
        slova.dataset.slozeno = kodSlov;
        // Jiskry se kresli az po slozeni: kresba.jiskra potrebuje
        // hostitele v DOM, aby z nej precetla tokeny, a seznam muze
        // pri kazdem prekresleni vymenit cely radek.
        seoJiskryDo(slova, razena.slice(0, SEO_SLOVA_STROP));
      }
    }

    var audit = q(el, 'webAudit');
    if (audit) {
      var hotovych = 0;
      var kodAuditu = SEO_AUDIT.map(function (k) {
        var on = !!(s.audit && s.audit[k.id]);
        if (on) hotovych++;
        return '<button class="q-chip mala' + (on ? ' uspech' : '') +
          '" aria-pressed="' + on + '" type="button" data-akce="seoAudit" data-id="' + k.id + '">' +
          esc(k.nazev) + '</button>';
      }).join(' ');
      kodAuditu += '<div class="pod mt1">' +
        (hotovych === SEO_AUDIT.length ? 'All checks pass.'
          : hotovych + ' of ' + SEO_AUDIT.length + ' checks pass.') + '</div>';
      if (audit.dataset.slozeno !== kodAuditu) {
        audit.innerHTML = kodAuditu;
        audit.dataset.slozeno = kodAuditu;
      }
    }

    var linky = q(el, 'webLinky');
    if (linky) {
      var kodLinku = s.linky.length
        ? s.linky.slice(0, SEO_LINKY_STROP).map(function (l) {
          var kam = String(l.url || '').replace(/^https?:\/\//i, '').slice(0, 40);
          return '<div class="row"><span class="k">' + esc(kam) +
            ' <span class="muted">' + esc(l.anchor || l.typ) + '</span></span>' +
            '<span class="v"><span class="q-chip mala' +
            (l.stav === 'live' ? ' uspech' : (l.stav === 'lost' ? ' pozor' : '')) +
            '">' + esc(l.stav) + '</span>' +
            ' <button class="q-btn tichy" type="button" data-akce="seoSmazLink"' +
            ' data-id="' + esc(l.id) + '">Delete</button></span></div>';
        }).join('')
        : '<div class="row"><span class="k muted">No backlinks logged yet</span>' +
          '<span class="v"></span></div>';
      if (s.linky.length > SEO_LINKY_STROP) {
        kodLinku += '<div class="row"><span class="k muted">' +
          (s.linky.length - SEO_LINKY_STROP) + ' more in archive</span>' +
          '<span class="v"></span></div>';
      }
      if (linky.dataset.slozeno !== kodLinku) {
        linky.innerHTML = kodLinku;
        linky.dataset.slozeno = kodLinku;
      }
    }

    var ai = q(el, 'webAi');
    if (ai) {
      var kodAi = s.ai.length
        ? s.ai.slice(0, SEO_AI_STROP).map(function (r) {
          return '<div class="row"><span class="k">' +
            esc(String(r.dotaz).slice(0, 40)) + '</span>' +
            '<span class="v"><span class="q-chip mala' + (r.my ? ' uspech' : ' pozor') +
            '">' + (r.my ? 'Cited' : 'Missed') + '</span>' +
            ' <button class="q-btn tichy" type="button" data-akce="seoSmazAi"' +
            ' data-id="' + esc(r.id) + '">Delete</button></span></div>';
        }).join('')
        : '<div class="row"><span class="k muted">No prompts tested yet</span>' +
          '<span class="v"></span></div>';
      if (s.ai.length > SEO_AI_STROP) {
        kodAi += '<div class="row"><span class="k muted">' +
          (s.ai.length - SEO_AI_STROP) + ' more in archive</span>' +
          '<span class="v"></span></div>';
      }
      if (ai.dataset.slozeno !== kodAi) {
        ai.innerHTML = kodAi;
        ai.dataset.slozeno = kodAi;
      }
    }

    var gsc = q(el, 'webGsc');
    if (gsc) {
      var top = s.gsc.slice().sort(function (a, b) { return b.prokliky - a.prokliky || b.zobrazeni - a.zobrazeni; });
      var kodGsc = top.length
        ? '<div class="seo-dotazy" role="table" aria-label="Top queries by clicks"><div class="seo-dotaz seo-dotaz-hlava" role="row"><span role="columnheader">Query</span><span role="columnheader">Clicks</span><span role="columnheader">Impressions</span><span role="columnheader">CTR</span></div>' +
          top.slice(0, 10).map(function (r) {
            return '<div class="seo-dotaz" role="row"><span role="cell">' + esc(r.dotaz) + '</span>' +
              '<span class="tab" role="cell">' + seoCislo(r.prokliky) + '</span><span class="tab" role="cell">' + seoCislo(r.zobrazeni) + '</span>' +
              '<span class="tab" role="cell">' + (r.zobrazeni > 0 ? seoProcenta(r.prokliky / r.zobrazeni * 100) : 'n/a') + '</span></div>';
          }).join('') + '</div><div class="pod mt1">Top ' + Math.min(10, top.length) + ' of ' + top.length + ' imported queries' +
          (s.gscDen ? '. Imported ' + esc(D.datumKratce(s.gscDen)) : '') + '.</div>'
        : '<div class="pod mt1">' + (s.gscImporty.length
          ? 'Open SEO to select an import batch and property.'
          : 'Import the Queries CSV to see the searches bringing people to your site.') + '</div>';
      if (gsc.dataset.slozeno !== kodGsc) { gsc.innerHTML = kodGsc; gsc.dataset.slozeno = kodGsc; }
    }
    seoDashboard(el, s);

    var bok = q(el, 'webBok');
    if (bok) {
      var kodBoku =
        '<div class="row"><span class="k">Manual checklist</span>' +
        '<span class="v tab">' + hotovoAudit + ' of ' + SEO_AUDIT.length + ', computed</span></div>' +
        '<div class="row"><span class="k">Words tracked</span>' +
        '<span class="v tab">' + s.slova.length + ' of ' + SEO_SLOVA_STROP + ', manual</span></div>' +
        '<div class="row"><span class="k">Pages in inventory</span>' +
        '<span class="v tab">' + s.stranky.length + ' of ' + SEO_STRANKY_STROP + ', manual</span></div>' +
        '<div class="row"><span class="k">Backlinks</span>' +
        '<span class="v tab">' + s.linky.length + ', manual</span></div>' +
        '<div class="row"><span class="k">Prompts tested</span>' +
        '<span class="v tab">' + s.ai.length + ', manual</span></div>';
      if (bok.dataset.slozeno !== kodBoku) {
        bok.innerHTML = kodBoku;
        bok.dataset.slozeno = kodBoku;
      }
    }
    kresliWebLg(el, s);
  }

  // ============================================================
  // LG PRACOVNI PROSTOR
  //
  // Pet novych bloku pod puvodnimi oddily. Stare sloty zustavaji
  // a stare akce porad plati. Nove sloty nesou to, co puvodni
  // workspace nemel: vyber webu, mereny audit vybraneho webu
  // s historii, inventar stranek, on page checklist a stav
  // pripojeni s kvotami. Merena, importovana, spocitana data
  // a doporuceni se nikde nemichaji do jednoho cisla.
  // Prazdno nese .neu-card-well. Zadny externi dotaz, zadny klic.
  // ============================================================

  function lgKlientiSWebem() {
    return (D.db.klienti || []).filter(function (k) { return D.webKlienta(k.web); });
  }

  function lgVybranyWeb(el) {
    var id = el.dataset.lgProjekt || '';
    var seznam = lgKlientiSWebem();
    var najity = null;
    seznam.forEach(function (k) { if (k.id === id) najity = k; });
    if (najity) return najity;
    return seznam.length ? seznam[0] : null;
  }

  function lgStariSlovo(kdy) {
    if (!kdy) return 'no saved run';
    try {
      var dnu = Math.round((D.dnes() - D.zDne(kdy)) / D.DEN);
      return 'run ' + kdy + ', ' + D.dnu(Math.max(0, dnu));
    } catch (e) { return 'run ' + kdy; }
  }

  function lgCteni() {
    var zv = window.Etalon.zvenku;
    if (!zv || typeof zv.seo !== 'function') return { kdy: '', weby: [] };
    try { return zv.seo() || { kdy: '', weby: [] }; }
    catch (e) { return { kdy: '', weby: [] }; }
  }

  function lgWebProKlienta(k) {
    var zv = window.Etalon.zvenku;
    if (!k || !zv || typeof zv.seoProWeb !== 'function') return null;
    try {
      var host = String(D.webKlienta(k.web) || '').toLowerCase()
        .replace(/^https:\/\//, '').replace(/\.+$/, '');
      if (!host || !window.Etalon.seoKarta) return null;
      var otisk = window.Etalon.seoKarta.otiskWebu(host);
      if (!otisk) return null;
      return zv.seoProWeb(otisk);
    } catch (e) { return null; }
  }

  // Anglicke slovo zavaznosti pro LG audit. Zdroj je 41-seo.js
  // pres seoKarta.zavaznostEn, mistni mapa je jen nahrada pro
  // sestaveni bez nej. Cesky klic na displej nepatri.
  var LG_ZAVAZNOST_EN = { kriticka: 'critical', vysoka: 'high',
    stredni: 'medium', nizka: 'low', info: 'info' };

  function lgZavaznostEn(klic) {
    var mapa = (window.Etalon.seoKarta && window.Etalon.seoKarta.zavaznostEn) || LG_ZAVAZNOST_EN;
    return mapa[klic] || String(klic || '');
  }

  function lgDriftText(pravidlo) {
    var mapa = window.Etalon.seoKarta && window.Etalon.seoKarta.driftText;
    if (mapa && mapa[String(pravidlo)]) return mapa[String(pravidlo)];
    if (mapa && mapa[Number(pravidlo)]) return mapa[Number(pravidlo)];
    return 'Recorded change, rule ' + String(pravidlo);
  }

  function lgProjektHtml(el) {
    var seznam = lgKlientiSWebem();
    if (!seznam.length) {
      return '<div class="neu-card-well"><b>No sites to select</b>' +
        '<span>Add a web address on a client card. The selector lists client sites only.</span></div>';
    }
    var vybrany = lgVybranyWeb(el);
    var volby = seznam.map(function (k) {
      var jmeno = k.jmeno || 'Client';
      return '<option value="' + esc(k.id) + '"' +
        (vybrany && vybrany.id === k.id ? ' selected' : '') + '>' +
        esc(jmeno) + '</option>';
    }).join('');
    return '<label class="lg-popis" for="lg-projekt">Site</label>' +
      '<select class="neu-input" id="lg-projekt" data-p="lgProjektVyber">' + volby + '</select>' +
      '<span class="lg-sub">Measured audit below reads the saved run for this site. ' +
      'Manual lists stay shared for the whole workspace.</span>';
  }

  function lgAuditHtml(el) {
    var seoKarta = window.Etalon.seoKarta;
    var k = lgVybranyWeb(el);
    if (!k) {
      return '<div class="neu-card-well"><b>No site selected</b>' +
        '<span>Select a client site to read its saved audit.</span></div>';
    }
    var cteni = lgCteni();
    if (!cteni.kdy) {
      if (window.navigator && window.navigator.onLine === false) {
        return '<div class="neu-card-well"><b>Offline</b>' +
          '<span>Reconnect to load the saved SEO reading.</span></div>';
      }
      return '<div class="neu-card-well"><b>No saved audit</b>' +
        '<span>The scheduled run has not delivered seo.json yet. Manual lists below still work.</span></div>';
    }
    var w = lgWebProKlienta(k);
    if (!w) {
      return '<div class="neu-card-well"><b>Site not in the saved run</b>' +
        '<span>No reading for ' + esc(k.jmeno || 'this site') + ' in the run of ' +
        esc(cteni.kdy) + '. The scheduled audit keeps its own site list.</span></div>';
    }
    if (w.stav === 'chybi') {
      return '<div class="neu-card-well"><b>Measured: site did not respond</b>' +
        '<span>Run ' + esc(cteni.kdy) + '. No score is shown for a missed read.</span></div>';
    }
    if (w.stav === 'zakazano') {
      return '<div class="neu-card-well"><b>Measured: robots.txt forbids reading</b>' +
        '<span>Run ' + esc(cteni.kdy) + '. No score is shown for a blocked read.</span></div>';
    }
    if (!w.stranek) {
      return '<div class="neu-card-well"><b>Measured: no HTML pages assessed</b>' +
        '<span>Run ' + esc(cteni.kdy) + '. Zero pages is not a passed audit.</span></div>';
    }
    if (!seoKarta || !seoKarta.skupiny || !seoKarta.prelozNalez) {
      return '<div class="neu-card-well"><b>Audit reader is not ready</b>' +
        '<span>Reload and open this site again.</span></div>';
    }
    var skupiny = seoKarta.skupiny(w.nalezy || []);
    var kod = '<div class="lg-radek"><span class="lg-jmeno">Measured pages</span>' +
      '<span class="lg-vedle">' + esc(String(w.stranek)) + ' of up to 50</span></div>' +
      '<div class="lg-radek"><span class="lg-jmeno">Measured run</span>' +
      '<span class="lg-vedle">' + esc(lgStariSlovo(cteni.kdy)) + '</span></div>';
    if (!skupiny.length) {
      kod += '<div class="lg-radek"><span class="lg-jmeno">Measured findings</span>' +
        '<span class="lg-vedle">none in the assessed sample</span></div>';
    } else {
      kod += skupiny.slice(0, 5).map(function (g, i) {
        return '<div class="lg-radek"><span class="lg-jmeno">' + esc((i + 1) + '. ' + g.kod + ', ' + g.text) +
          '<span class="lg-sub">Measured severity ' + esc(lgZavaznostEn(g.zavaznost)) + ' · ' +
          esc(String(g.cesty.length)) + ' recorded paths · Recommendation: ' +
          esc(g.oprava || 'Review this finding on the page.') + '</span></span></div>';
      }).join('');
      if (skupiny.length > 5) {
        kod += '<div class="lg-radek"><span class="lg-jmeno">More measured groups</span>' +
          '<span class="lg-vedle">' + esc(String(skupiny.length - 5)) + '</span></div>';
      }
    }
    var hist = '';
    if (w.minule && w.minule.vzniklo < cteni.kdy) {
      var delta = Number(w.skore) - Number(w.minule.skore);
      hist = '<div class="lg-radek"><span class="lg-jmeno">History, computed from measured scores</span>' +
        '<span class="lg-vedle">' + esc(String(w.minule.skore)) + ' to ' +
        esc(String(w.skore)) + (delta > 0 ? ', up ' : delta < 0 ? ', down ' : ', same ') +
        esc(String(Math.abs(delta))) + '</span></div>' +
        '<div class="lg-radek"><span class="lg-jmeno">Compared runs, measured</span>' +
        '<span class="lg-vedle">' + esc(String(w.minule.vzniklo)) + ' and ' +
        esc(String(cteni.kdy)) + '</span></div>';
      var drift = Array.isArray(w.drift) ? w.drift : [];
      if (drift.length) {
        hist += '<div class="lg-radek"><span class="lg-jmeno">Recorded changes, measured</span>' +
          '<span class="lg-vedle">' + esc(String(drift.length)) +
          (drift.length === 20 ? ' of up to 20' : '') + '</span></div>';
        hist += drift.slice(0, 5).map(function (d, i) {
          return '<div class="lg-radek"><span class="lg-jmeno">' + esc((i + 1) + '. ' + lgDriftText(d.pravidlo)) +
            '<span class="lg-sub">Measured severity ' + esc(lgZavaznostEn(d.zavaznost)) +
            ' · ' + esc(String(d.cesta || 'Path not recorded')) + '</span></span></div>';
        }).join('');
        if (drift.length > 5) {
          hist += '<div class="lg-radek"><span class="lg-jmeno">More recorded changes</span>' +
            '<span class="lg-vedle">' + esc(String(drift.length - 5)) + '</span></div>';
        }
      } else {
        hist += '<div class="lg-radek"><span class="lg-jmeno">Recorded changes</span>' +
          '<span class="lg-vedle">none on matching paths</span></div>';
      }
    } else {
      hist = '<div class="lg-radek"><span class="lg-jmeno">History</span>' +
        '<span class="lg-vedle">first comparable reading</span></div>';
    }
    var odhad = [];
    try {
      Object.keys(w.kategorie || {}).forEach(function (klic) {
        if (w.kategorie[klic] && w.kategorie[klic].nahrada) odhad.push(klic);
      });
    } catch (e) {}
    return '<div class="neu-card">' + kod +
      '<span class="lg-sub">Measured data from the saved run. Up to 30 findings and 50 pages per snapshot.</span></div>' +
      '<div class="neu-card">' + hist +
      '<span class="lg-sub">History compares matching paths only. Changed content is not a regression by itself.' +
      (odhad.length ? ' Estimated categories: ' + esc(odhad.join(', ')) + '.' : '') + '</span></div>' +
      '<div class="lg-akce"><button class="neu-btn" type="button" data-akce="lgOtevriKlienta" data-id="' +
      esc(k.id) + '">Open client audit</button></div>';
  }

  function lgStrankyHtml(s) {
    if (!s.stranky.length) {
      return '<div class="neu-card-well"><b>No pages in inventory</b>' +
        '<span>Log the pages you watch. Manual inventory, not a crawl.</span></div>';
    }
    return '<div class="neu-card">' + s.stranky.slice(0, SEO_STRANKY_STROP).map(function (p) {
      var adresa = String(p.url || '').replace(/^https?:\/\//i, '').slice(0, 60);
      return '<div class="lg-radek"><span class="lg-jmeno">' + esc(adresa || 'Page') +
        (p.poznamka ? '<span class="lg-sub">Manual note: ' + esc(p.poznamka) + '</span>' : '') +
        '</span><span class="lg-vedle"><button class="neu-btn" type="button" data-akce="seoSmazStranka"' +
        ' data-id="' + esc(p.id) + '" aria-label="Delete ' + esc(adresa) + '">Delete</button></span></div>';
    }).join('') +
      '<span class="lg-sub">Manual inventory ' + s.stranky.length + ' of ' +
      SEO_STRANKY_STROP + ', computed count.</span></div>';
  }

  function lgOnpageHtml(s) {
    var hotovo = seoOnpageHotovo(s.onpage);
    var kod = SEO_ONPAGE.map(function (k) {
      var on = !!(s.onpage && s.onpage[k.id]);
      return '<div class="lg-radek"><span class="lg-jmeno">' + esc(k.nazev) + '</span>' +
        '<span class="lg-vedle"><button class="neu-btn" type="button" data-akce="seoOnpage"' +
        ' data-id="' + esc(k.id) + '" aria-pressed="' + on + '">' +
        (on ? 'Done' : 'Open') + '</button></span></div>';
    }).join('');
    return '<div class="neu-card">' + kod +
      '<span class="lg-sub">Manual on page checklist ' + hotovo + ' of ' +
      SEO_ONPAGE.length + ', computed. Not a scan, tick what you verified.</span></div>';
  }

  function lgPoskytovateleHtml(el, s) {
    var cteni = lgCteni();
    var zv = window.Etalon.zvenku;
    var meze = { strop: 14, archiv: 60 };
    try {
      if (zv && zv.seoMeze) meze = zv.seoMeze() || meze;
    } catch (e) {}
    var stariDnu = -1;
    try {
      if (cteni.kdy) stariDnu = Math.round((D.dnes() - D.zDne(cteni.kdy)) / D.DEN);
    } catch (e) {}
    var offline = !!(window.navigator && window.navigator.onLine === false);
    var kod = '<div class="lg-chipy">';
    if (!cteni.kdy) {
      kod += '<span class="neu-chip">SEO snapshot: no saved run, error</span>';
    } else if (stariDnu > meze.archiv) {
      kod += '<span class="neu-chip">SEO snapshot: stale, ' + esc(String(stariDnu)) +
        ' days, needs a new run</span>';
    } else if (stariDnu > meze.strop) {
      kod += '<span class="neu-chip">SEO snapshot: ' + esc(lgStariSlovo(cteni.kdy)) + ', measured, stale</span>';
    } else {
      kod += '<span class="neu-chip">SEO snapshot: ' + esc(lgStariSlovo(cteni.kdy)) + ', measured</span>';
    }
    kod += offline
      ? '<span class="neu-chip">Connection: offline, error</span>'
      : '<span class="neu-chip">Connection: online</span>';
    if (s.gscCas.length || s.gsc.length) {
      var kdyImport = s.gscCasDen || s.gscDen;
      kod += '<span class="neu-chip">Search Console CSV: ' +
        esc(String(s.gscCas.length)) + ' days, ' + esc(String(s.gsc.length)) +
        ' queries, imported' + (kdyImport ? ', ' + esc(kdyImport) : '') + '</span>';
    } else {
      kod += '<span class="neu-chip">Search Console CSV: not imported</span>';
    }
    kod += '<span class="neu-chip">DataForSEO: not connected, quota unknown</span>';
    kod += '<span class="neu-chip">Lighthouse: not connected, quota unknown</span>';
    kod += '<span class="neu-chip">AI visibility: ' + esc(String(s.ai.length)) +
      ' manual prompts</span>';
    kod += '</div>';
    kod += '<span class="lg-sub">Provider state with errors and quotas. ' +
      'Errors: ' + (offline ? 'offline, saved reading only. ' : 'none recorded locally. ') +
      (cteni.kdy
        ? 'Saved run ' + esc(cteni.kdy) + ', measured, ' +
          (stariDnu > meze.archiv ? 'too old, error. ' : stariDnu > meze.strop ? 'stale. ' : 'fresh. ')
        : 'No saved run, error. ') +
      'Quotas, computed usage: ' +
      'words ' + s.slova.length + ' of ' + SEO_SLOVA_STROP +
      ', backlinks ' + s.linky.length + ' of ' + SEO_LINKY_STROP +
      ', prompts ' + s.ai.length + ' of ' + SEO_AI_STROP +
      ', queries ' + s.gsc.length + ' of ' + SEO_GSC_STROP +
      ', pages ' + s.stranky.length + ' of ' + SEO_STRANKY_STROP + '. ' +
      'Rank and speed providers need a server adapter and credentials. ' +
      'Adding a key alone enables nothing.</span>';
    return kod;
  }

  function kresliWebLg(el, s) {
    var host = q(el, 'lgProjekt');
    if (host) {
      var kod = lgProjektHtml(el);
      if (host.dataset.slozeno !== kod) { host.innerHTML = kod; host.dataset.slozeno = kod; }
    }
    var audit = q(el, 'lgAudit');
    if (audit) {
      var kodAuditu = lgAuditHtml(el);
      if (audit.dataset.slozeno !== kodAuditu) { audit.innerHTML = kodAuditu; audit.dataset.slozeno = kodAuditu; }
    }
    var stranky = q(el, 'lgStranky');
    if (stranky) {
      var kodStranek = lgStrankyHtml(s);
      if (stranky.dataset.slozeno !== kodStranek) { stranky.innerHTML = kodStranek; stranky.dataset.slozeno = kodStranek; }
    }
    var onpage = q(el, 'lgOnpage');
    if (onpage) {
      var kodOnpage = lgOnpageHtml(s);
      if (onpage.dataset.slozeno !== kodOnpage) { onpage.innerHTML = kodOnpage; onpage.dataset.slozeno = kodOnpage; }
    }
    var posk = q(el, 'lgPoskytovatele');
    if (posk) {
      var kodPosk = lgPoskytovateleHtml(el, s);
      if (posk.dataset.slozeno !== kodPosk) { posk.innerHTML = kodPosk; posk.dataset.slozeno = kodPosk; }
    }
  }

  function ukazWeb(el, stav) {
    var x = el.querySelector('[data-panel="web"]');
    if (x) x.hidden = !stav;
  }

  window.Etalon.seo = {
    data: seoData,
    pridejSlovo: seoPridejSlovo,
    smazSlovo: seoSmazSlovo,
    zdravi: function () { return seoZdravi(seoData().audit); },
    kontrolHotovo: function () { return seoKontrolHotovo(seoData().audit); },
    preklopAudit: seoPreklopAudit,
    pridejLink: seoPridejLink,
    pridejAi: seoPridejAi,
    parseGsc: seoParseGsc,
    ulozGsc: seoUlozGsc, vyberGsc: seoVyberGsc, limityGsc: seoLimityGsc,
    smazLink: seoSmazLink,
    smazAi: seoSmazAi,
    nastavZamer: seoNastavZamer,
    pridejStranku: seoPridejStranku,
    smazStranku: seoSmazStranku,
    preklopOnpage: seoPreklopOnpage,
    onpageHotovo: function () { return seoOnpageHotovo(seoData().onpage); },
    zamery: SEO_ZAMERY.slice(),
    onpageSeznam: SEO_ONPAGE.slice()
  };

  // Termínovník kreslí vlastní modul, tenhle mu jen půjčí plochu. Bere se
  // až za běhu: moduly se skládají v pořadí souborů a 70-terminy.js sice
  // leží dřív, ale spoléhat na pořadí sestavení kvůli jednomu volání by
  // znamenalo, že se vypnutím jednoho modulu rozbije druhý.
  function T() { return window.Etalon.terminovnik || null; }

  function kresliSeoPrehled(el) {
    var host = q(el, 'rdSeo');
    var seo = window.Etalon.seoKarta;
    if (!host || !seo || !seo.prehled) return;
    var kod = seo.prehled();
    if (host.dataset.slozeno !== kod) {
      var detail = host.querySelector('details[open]');
      host.innerHTML = kod;
      if (detail && host.querySelector('details')) host.querySelector('details').open = true;
      host.dataset.slozeno = kod;
    }
  }

  O.radar = {

    sestav: function (el) {
      // Bez vlastního cvaknutí. Plachta se ozve mechanikou sama a dvě
      // ozvěny po jednom doteku znějí jako porucha.
      el.addEventListener('click', function (e) {
        if (!e.target.closest) return;
        var seoKlient = e.target.closest('[data-akce="rdSeoKlient"]');
        if (seoKlient) {
          var seoApp = A();
          if (seoApp && D.klient(seoKlient.dataset.id)) seoApp.jdi('klient-plus', seoKlient.dataset.id);
          return;
        }
        // Štítek filtru. Zapnutý štítek se ťuknutím zruší, takže se
        // ke stavu All nemusí chodit oklikou; je to celé chování řady
        // a nový skript si nežádá.
        var f = e.target.closest('[data-akce="rdFiltr"]');
        if (f) {
          var novy = f.dataset.id || '';
          if ((el.dataset.rdFiltr || '') === novy) novy = '';
          el.dataset.rdFiltr = novy;
          Z.cvak('kov');
          var af = A();
          if (af) af.prekresli();
          return;
        }
        if (e.target.closest('[data-akce="poptUloz"]')) { ulozPoptavku(el); return; }
        // Convert ve frontě leadů: stav mění deník přes D.prevedLeada(),
        // který zapíše i aktivitu druhu stav; překreslení přijde od zmen().
        var cv = e.target.closest('[data-akce="dnConvert"]');
        if (cv) {
          var dn = window.Etalon.denik;
          if (dn && typeof dn.preved === 'function') dn.preved(cv.dataset.id);
          return;
        }
        var v = e.target.closest('[data-akce="poloha"]');
        if (v) {
          if (poloha === v.dataset.id) return;
          poloha = v.dataset.id;
          Z.cvak('kov');
          var a = A();
          if (a) a.prekresli();
          return;
        }
        // Povinnost otevírá plachtu svého modulu, ne radarovou: je to
        // jeho text a jeho cesta do slibů.
        var r = e.target.closest('[data-akce="otevri"]');
        if (r && T()) { T().otevri(r.dataset.kdy); return; }
        var t = e.target.closest('[data-akce="nalez"]');
        // Do detailu se jde KARTOU, tečka na přístroji cíl dotyku není:
        // měří 4,9 bodu na 402 a 8,2 na 1440, laťka je 44 (viz tecka()).
        // Karta má naměřeno 338 na 115,8 bodu a je jich tolik co nálezů,
        // takže se ťuknutím nedá minout ani jeden.
        if (t) detail(t.getAttribute('data-id'));
        var lgKlient = e.target.closest('[data-akce="lgOtevriKlienta"]');
        if (lgKlient) {
          var lgApp = A();
          if (lgApp && D.klient(lgKlient.dataset.id)) lgApp.jdi('klient-plus', lgKlient.dataset.id);
          return;
        }
        var sw = e.target.closest('[data-akce^="seo"]');
        if (sw) seoKlik(sw.dataset.akce, sw, el);
      });

      // Vyber webu je poloha ruky, ne data. Zmena jen prekresli,
      // zadny zapis, zadna site.
      el.addEventListener('change', function (e) {
        var vyber = e.target.closest ? e.target.closest('[data-p="lgProjektVyber"]') : null;
        if (!vyber) return;
        el.dataset.lgProjekt = vyber.value || '';
        Z.cvak('kov');
        var a = A();
        if (a) a.prekresli();
      });

      /* Kořen Oslovení hledá jen živý prvek. Suchý test seo/nasucho volá
         sestav s náhražkou, která umí jen addEventListener, a bez stráže
         by tu spadl na querySelector. */
      if (el && typeof el.querySelector === 'function') {
      var kor = korenOsloveni(el);
      if (kor && O.outreach && O.outreach.sestav && !kor.dataset.osloveniSestaveno) {
        kor.dataset.osloveniSestaveno = '1';
        O.outreach.sestav(kor);
      }
      }

      // Ťuknutí do bodu rozptylu vede do téhož detailu jako karta:
      // kresba vystřelí 'q-bod' s detail {id} (kresby.js rozptyl) a id
      // je týž jako na kartě. Bez toho by byl bod jen ozdoba a člověk
      // by ho zkoušel mačkat naprázdno.
      el.addEventListener('q-bod', function (e) {
        var id = e.detail && e.detail.id;
        if (id) detail(String(id));
      });
    },

    kresli: function (el) {
      kresliVolic(el);
      var zvenku = poloha === 'zvenku';
      var oslov = poloha === 'osloveni';
      var web = poloha === 'web';
      // Neznama poloha ze stare pameti padne na zvenku, protoze to je
      // jedina vec v appce, ktera se meni bez meho pricinni.
      if (!zvenku && !oslov && !web && poloha !== 'terminy') {
        poloha = 'zvenku';
        zvenku = true;
      }
      ukazOsloveni(el, oslov);
      ukazWeb(el, web);
      ['bokPoptavka', 'bokSeo', 'filtryBlok', 'bokRozptyl'].forEach(function (k) { ukaz(el, k, zvenku); });
      if (web) {
        // Ctvrta poloha volice: radarove bloky se schovaji a panel
        // kresli funkce kresliWeb vys. Jmeno polohy drzi hlava.
        ukaz(el, 'hlavaZvenku', false);
        ukaz(el, 'zvenkuInfo', false);
        ukaz(el, 'hlavaTerminy', false);
        ukaz(el, 'nalezy', false);
        ukaz(el, 'prazdno', false);
        ukaz(el, 'schovane', false);
        ukaz(el, 'stare', false);
        ukaz(el, 'seznam', false);
        ukaz(el, 'bokZvenku', false);
        ukaz(el, 'bokZvenku2', false);
        ukaz(el, 'bokTerminy', false);
        ukaz(el, 'bokTerminy2', false);
        pis(el, 'nazev', 'Web');
        pis(el, 'pocetNalezu', '');
        kresliWeb(el);
        return;
      }
      if (oslov) {
        // Treti poloha volice: radarove bloky se schovaji a panel
        // kresli modul osloveni. Jmeno polohy drzi hlava obrazovky.
        ukaz(el, 'hlavaZvenku', false);
        ukaz(el, 'zvenkuInfo', false);
        ukaz(el, 'hlavaTerminy', false);
        ukaz(el, 'nalezy', false);
        ukaz(el, 'prazdno', false);
        ukaz(el, 'schovane', false);
        ukaz(el, 'stare', false);
        ukaz(el, 'seznam', false);
        ukaz(el, 'bokZvenku', false);
        ukaz(el, 'bokZvenku2', false);
        ukaz(el, 'bokTerminy', false);
        ukaz(el, 'bokTerminy2', false);
        pis(el, 'nazev', 'Outreach');
        pis(el, 'pocetNalezu', '');
        if (O.outreach && O.outreach.kresli) O.outreach.kresli(korenOsloveni(el));
        return;
      }

      ukaz(el, 'hlavaZvenku', zvenku);
      ukaz(el, 'hlavaTerminy', !zvenku);
      // Hlavní číslo nálezů vedle kotouče patří jen Zvenku; v Termínech
      // na jeho místě stojí počet povinností, který píše termínovník.
      ukaz(el, 'zvenkuInfo', zvenku);
      ukaz(el, 'bokZvenku', zvenku);
      ukaz(el, 'bokZvenku2', zvenku);
      ukaz(el, 'bokSeo', zvenku);
      // Zápis poptávky patří k příležitostem zvenku, ne k povinnostem:
      // v poloze Termíny by formulář mluvil o něčem jiném, než co je
      // na obrazovce vidět.
      ukaz(el, 'bokPoptavka', zvenku);
      // Rozptyl patří nálezům; v Termínech by mluvil o něčem jiném.
      // Vlastní viditelnost si pak řídí kresliRozptyl() podle počtu bodů.
      if (!zvenku) ukaz(el, 'bokRozptyl', false);
      ukaz(el, 'bokTerminy', !zvenku);
      ukaz(el, 'bokTerminy2', !zvenku);
      ukaz(el, 'seznam', !zvenku);
      pis(el, 'nazev', zvenku ? 'Radar' : 'Deadlines');

      if (!zvenku) {
        ukaz(el, 'nalezy', false);
        ukaz(el, 'filtryBlok', false);
        ukaz(el, 'prazdno', false);
        ukaz(el, 'schovane', false);
        // Hlášení o stáří patří k nálezům, ne k povinnostem, a musí se
        // schovat i ono: bok nálezů mizí pravidlem na obsah (.nalezy-bok
        // bez jediného neschovaného dítěte), takže by jedno viditelné
        // hlášení nechalo v Termínech stát celou prázdnou dráhu.
        ukaz(el, 'stare', false);
        // Počet nálezů je čtení k ciferníku, ne k termínovníku. V poloze
        // Termíny by "žádný nález" nad seznamem povinností tvrdil něco
        // o něčem jiném, tak se popisek smaže celý.
        pis(el, 'pocetNalezu', '');
        // Řádek o tom, co zatím leží venku. V poloze Termíny je to jediná
        // zpráva o radaru, a bez něj by se poloha tvářila, že žádný není.
        var sv = stav();
        pis(el, 'rdVenku', D.kusy((sv.nalezy || []).length, 'finding') + ', ' +
          (sv.kdy ? 'Latest finding ' + D.predDny(Math.max(0, sv.stariDnu || 0)) + '.'
                  : 'No findings received.'));
        // Sloty povinností se jmenují stejně jako na obrazovce Deadlines,
        // takže cizí modul o téhle obrazovce nemusí vědět nic.
        if (T()) T().kresli(el);
        return;
      }
      ukaz(el, 'nalezy', true);

      var s = stav();
      var nalezene = serazene(s.nalezy);

      kresliPoptavku(el);
      kresliSeoPrehled(el);

      // Filtr zužuje jen seznam karet. Čísla, ciferník, rozptyl i boky
      // dál mluví o celém radaru, protože přístroj s vypnutými kusy by
      // byl lež o obzoru; věta pod řadou štítků to říká nahlas.
      var filtr = el.dataset.rdFiltr || '';
      if (filtr && !nalezene.some(function (n) { return projdeFiltrem(n, filtr); })) {
        filtr = '';
        el.dataset.rdFiltr = '';
      }
      kresliFiltry(el, nalezene, filtr);
      var videt = filtr
        ? nalezene.filter(function (n) { return projdeFiltrem(n, filtr); })
        : nalezene;
      pis(el, 'rdFiltrStav', filtr
        ? ('Showing ' + cislo(videt.length) + ' of ' + cislo(nalezene.length) +
           ' findings. The dial keeps every one of them.')
        : ('Showing all ' + D.kusy(nalezene.length, 'finding') +
           '. The dial keeps every one of them.'));

      pis(el, 'pocetNalezu', nalezene.length
        ? D.kusy(nalezene.length, 'finding')
        : 'no findings');
      pis(el, 'beh', vetaBehu(s));

      kresliHlavniCislo(el, nalezene.length);
      pis(el, 'rdPocet', String(nalezene.length));
      pis(el, 'rdPrijato', String(nalezene.filter(function (n) { return n.prijato; }).length));
      kresliBoky(el, s, nalezene);

      kresliTecky(el, nalezene);
      kresliRozptyl(el, nalezene);
      kresliPaprsek(el, s);

      var pristroj = q(el, 'pristroj');
      if (pristroj) {
        var popis = nalezene.length
          ? 'Radar, ' + D.kusy(nalezene.length, 'finding') +
            ', closer to the centre is sooner'
          : 'Radar, no findings';
        if (pristroj.getAttribute('aria-label') !== popis) {
          pristroj.setAttribute('aria-label', popis);
        }
      }

      // Hlášení o stáří. Kreslí se jen tehdy, když je co hlásit, tedy
      // nad stropem důvěry a jen k nálezům, které jsou vidět: u prázdné
      // obrazovky by mluvilo o nálezech, které nikde nejsou, a to říká
      // prázdný stav níž svojí vlastní větou.
      var textStari = nalezene.length ? vetaStari(s) : '';
      ukaz(el, 'stare', !!textStari);
      if (textStari) pis(el, 'stareText', textStari);

      ukaz(el, 'prazdno', nalezene.length === 0);
      // Prázdno mluví. Do 31. 8. 2026 tu stála jedna nehybná věta
      // ("Hunter reads public tenders weekly"), takže obrazovka vypadala
      // stejně, ať Hunter doběhl a nic nenašel, nebo neběžel dvacet sedm
      // pokusů po sobě. Věta se skládá až tady, protože jediná pravda,
      // kterou o tom appka má, je datum souboru a jeho stáří.
      if (nalezene.length === 0) {
        // NADPIS PRÁZDNA PO SHUNTERH (motion.dev/docs/stagger, Motion
        // 12.23; P.slova rozdělí titulek na .q-slovo a pustí je po
        // 32 ms, nejvýš čtyři, tedy 4 krát 32 plus 225 = 353 ms pod
        // stropem 420). Nadpis se mění podle toho, PROČ je prázdno
        // (doběhl a nic, neběžel, starý soubor), takže příchod po
        // shunterh čtenáře k té změně přivede. Jen když se text opravdu
        // liší: při každém překreslení by to byl pohyb bez sdělení
        // (vkus P1).
        var npNovy = nadpisPrazdna(s);
        var npEl = q(el, 'prazdnoNadpis');
        var npJiny = npEl && npEl.textContent !== npNovy;
        pis(el, 'prazdnoNadpis', npNovy);
        if (npJiny && P.slova) P.slova(npEl);
        pis(el, 'prazdnoProc', vetaPrazdna(s));
        var coSTim = vetaCoSTim(s);
        pis(el, 'prazdnoCoSTim', coSTim);
        ukaz(el, 'prazdnoCoSTim', !!coSTim);
      }
      // Legenda vysvětluje tečky. Bez teček není co vysvětlovat a byl
      // by to jen text na prázdné desce.
      ukaz(el, 'legenda', nalezene.length > 0);

      // Klíč je id nálezu, ne pořadí. Nález z jednoho zdroje se posune
      // dolů, jakmile přibude něco s bližší lhůtou, a zasunout se má
      // jen ten nový, ne celý přeskládaný seznam. Štítek stáří na tom
      // nic nemění: seznam() porovnává celý složený kód a překresluje
      // podle něj, klíč slouží jen zasunutí.
      var jeStary = stary(s);
      seznam(q(el, 'nalezy'), videt.map(function (n) {
        return { klic: n.id, kod: radekNalezu(n, jeStary) };
      }));

      // Nálezy dosednou po sobě, ale jen při vstupu na obrazovku. Při
      // aktualizaci by seznam poskakoval pod rukama, a kresli() běží
      // při každé změně dat.
      priPrichodu(el, function () { P.lamely(q(el, 'nalezy')); });

      // Kolik jsem jich schoval, se hlásí jen v prázdnu. Tam je to
      // odpověď na otázku, proč je radar prázdný. U obsazené obrazovky
      // by to byl jen další řádek o věcech, které jsem už vyřídil.
      // Počítají se schované z toho souboru, který venku právě leží,
      // ne za celou historii: jinak by číslo rostlo navždycky a
      // neodpovídalo by na nic.
      var schovanych = nalezene.length === 0 && s.schovanych > 0;
      ukaz(el, 'schovane', schovanych);
      if (schovanych) {
        pis(el, 'schovane', D.kusy(s.schovanych, 'finding') + ' hidden for good.');
      }
    },

    /** Jednou za vteřinu, dokud je obrazovka vidět. Hlídá se jedna
        jediná věc: jestli se venku pořád ještě sahá pro soubor.
        Paprsek se tím zastaví sám, i když nic nedorazilo. */
    tik: function (el) {
      kresliPaprsek(el, stav());
    }
  };
})();
