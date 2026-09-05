/* ============================================================
   Etalon, radar, v nabídce Radar.

   Agent A z docs/09-agent.md, rozhraní v docs/12-smlouva-radar-outreach.md.
   Lovec běží venku, v GitHub Actions, a do appky vstupuje jediným
   statickým souborem. Tok je jednosměrný dovnitř: appka si soubor
   stáhne, ale ven z ní neodejde ani bajt.

   Nic se v tomhle souboru nepočítá. radarStav(), prijmiNalez()
   a odmitniNalez() jsou v data.js, nálezy nosí window.Etalon.zvenku
   z app.js, tohle je jen kreslí. Stejný vzor jako 60-vyhled.js:
   když se změní pravidlo, mění se v datech, ne tady.

   Čtyři věci, na kterých obrazovka stojí:

   1. Prázdno je stav. Bez souboru, bez sítě a bez nálezů vypadá
      obrazovka stejně, protože ve všech třech případech platí totéž,
      tedy že teď není na co koukat. Žádná chybová hláška.
   2. Nález nikdy nezvoní. Appka hlídá tři věci, viz hori() v data.js,
      a cizí příležitost mezi ně nepatří. Dozvím se ji tím, že
      obrazovku otevřu.
   3. Paprsek se otáčí jen tehdy, když se venku opravdu sahá pro soubor.
      Jinak stojí, protože pohyb bez informace je atrakce, ne přístroj.
   4. Nálezy se neukládají. Ukládá se jen rozhodnutí o nich, tedy co
      jsem přijal a co schoval. Text psal agent, který četl cizí
      stránky, takže na obrazovku patří jako textContent nebo přes
      esc(), nikdy jako syrové HTML.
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
  // u středu, to za chvíli odletí. Kdy naposledy běžel Lovec, říká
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

  // Okno, ve kterém se venku ještě může sahat pro soubor. app.js si
  // pro nálezy jde na volnoběhu po startu (strop čekání 4 s) a pak dá
  // fetchi 6 s, než to vzdá. Vlajku "právě stahuji" ven nedává, takže
  // tohle je jediné pravdivé okno, které se dá odsud přečíst. Po něm
  // paprsek stojí, i kdyby nic nedorazilo.
  var OKNO = 10000;

  function ted() {
    return (window.performance && window.performance.now)
      ? window.performance.now() : Date.now();
  }

  var odkdy = ted();

  // Po návratu sítě app.js zkusí soubor stáhnout znovu, takže se okno
  // otevírá znovu taky. Překreslit se nemusí nic, paprsek se rozjede
  // do vteřiny sám v tik().
  window.addEventListener('online', function () { odkdy = ted(); });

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
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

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

  /** Sahá se právě teď pro soubor? Když je doma, nesahá. Když není síť
      nebo se appka otevřela z disku, taky ne, protože app.js v obou
      případech ven vůbec nejde. Zbývá okno po startu a po návratu sítě. */
  function hleda(s) {
    if (s.kdy) return false;
    if (navigator.onLine === false) return false;
    var p = location.protocol;
    if (p !== 'http:' && p !== 'https:') return false;
    return ted() - odkdy < OKNO;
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
    P.hleda(q(el, 'paprsek'), hleda(s));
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
  // Kdy naposledy Lovec běžel. Datum souboru se drží jen v paměti
  // běhu, takže po zavření appky se ztratí a znovu ho přinese až nový
  // soubor. Vymyslet ho z ničeho nejde a tvrdit datum, které appka
  // nezná, by bylo horší než říct, že se Lovec neozval.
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
    if (hleda(s)) return 'Looking outside.';
    if (s.kdy) {
      return 'Hunter ran ' + D.predDny(Math.max(0, s.stariDnu || 0)) +
        ', ' + D.datum(s.kdy) + '.';
    }
    if (navigator.onLine === false) return 'No signal, nothing gets in.';
    return 'Hunter has not run yet.';
  }

  /** Hlášení nad seznamem, když je soubor za stropem důvěry. Říká dvě
      věci, obě podložené: kdy Lovec naposledy doběhl a co z toho plyne
      pro nálezy pod ním. Prázdný řetězec znamená, že se hlášení nekreslí. */
  function vetaStari(s) {
    if (!stary(s)) return '';
    return 'Hunter has not run since ' + D.datum(s.kdy) + ', ' +
      D.dnu(Math.max(0, s.stariDnu || 0)) + ' ago. These may be closed by now.';
  }

  /* ------------------------------------------------------------
     PROČ JE RADAR PRÁZDNÝ. Čtyři různé důvody, které do 31. 8. 2026
     vypadaly na displeji úplně stejně, tedy jako "nic se neblíží":

       1. Lovec nikdy neběžel, nebo se soubor nedá stáhnout.
       2. Telefon je offline, takže se pro soubor nedá jít.
       3. Soubor je starší než archiv, tedy nálezy z něj už nemůžou
          platit, ale den jeho vzniku appka zná.
       4. Lovec doběhl a nic nenašel. Jediný z těch čtyř, u kterého je
          "nic se neblíží" pravda.

     Prázdno je pořád stav, ne chyba, a nic z toho nezvoní. Ale mlčet
     o tom, že se venku měsíc nic nestalo, znamená lhát o tom, že venku
     nic není.
     ------------------------------------------------------------ */

  /** Nadpis prázdna. "Nothing on the horizon" smí stát jen tam, kde je
      to pravda, tedy u důvodu 4. Ve zbylých třech appka neví, co je
      venku, a tvrdit prázdno by bylo tvrzení o cizím trhu postavené na
      tom, že se venku něco pokazilo. */
  function nadpisPrazdna(s) {
    if (!s.kdy) return navigator.onLine === false ? 'No signal' : 'Hunter has not run';
    // Archiv je podmnožina stáří, takže stačí jedna větev: nad stropem
    // je radar zastaralý, ať se nálezy ještě kreslí, nebo už ne.
    if (stary(s)) return 'Radar is out of date';
    return 'Nothing on the horizon';
  }

  /** Věta pod nadpisem, tedy který ze čtyř důvodů to je. */
  function vetaPrazdna(s) {
    if (navigator.onLine === false && !s.kdy) return 'Offline, so nothing can get in. Findings come from outside.';
    if (!s.kdy) return 'Hunter has not delivered a file yet. It runs in GitHub Actions and writes nalezy.json.';
    if (zaArchivem(s)) {
      return 'The last file is from ' + D.datum(s.kdy) + ', ' +
        D.dnu(Math.max(0, s.stariDnu || 0)) +
        ' old. Too old to still be open, so nothing is drawn.';
    }
    if (stary(s)) {
      return 'Hunter last ran ' + D.datum(s.kdy) + ' and found nothing since.';
    }
    return 'Hunter ran ' + D.datum(s.kdy) + ' and found nothing worth a reply.';
  }

  /** Co s tím může David udělat. Píše se jen tehdy, když je co dělat:
      u čerstvého prázdna je správná odpověď počkat, a řádek s návodem
      by z běžného týdne udělal poruchu. */
  function vetaCoSTim(s) {
    if (!s.kdy || stary(s)) {
      return 'Set OPENROUTER_API_KEY and HLIDAC_TOKEN in the repository secrets, then check the Lovec run in GitHub Actions.';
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
    // data-akce dostane řádek i tady, i když ho neobsluhuje skript:
    // app.css na něj věší cíl pro palec a bez toho by byl odkaz o dvacet
    // bodů užší než sousední řádky a dělicí linky by se rozešly.
    return '<a class="item" data-akce="zdroj" href="' + esc(n.url) + '" ' +
      'target="_blank" rel="noreferrer noopener">' +
      '<div><div class="txt">Open the source</div>' +
      '<div class="sub">' + esc(domena(n.url)) + '</div></div></a>';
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
      prijato +
      tlacitko +
      '<div class="rule bleed mt4"></div>' +
      osloveni(n) +
      zdroj(n) +
      schovani(n));
    if (!telo) return;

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
      // Osloveni je treti poloha radaru, ne vlastni pohled. Pohled
      // outreach v appce neni, takze se misto nej prepne volic a cesta
      // s druhem a id nalezu zustane modulu osloveni pres arg.
      poloha = 'osloveni';
      Z.cvak('guma');
      a.zavriPlochu();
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
  // Radar pohlcuje Deadlines i Outreach: Zvenku jsou nálezy Lovce,
  // Termíny je termínovník povinností a Osloveni je návrh prvního
  // oslovení, který kreslí 95-outreach.js nad panelem téhle obrazovky.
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
               gscDen: '', gscCas: [], gscCasDen: '' };
    }
    return {
      slova: Array.isArray(s.slova) ? s.slova : [],
      audit: (s.audit && typeof s.audit === 'object') ? s.audit : {},
      linky: Array.isArray(s.linky) ? s.linky : [],
      ai: Array.isArray(s.ai) ? s.ai : [],
      gsc: Array.isArray(s.gsc) ? s.gsc : [],
      gscDen: String(s.gscDen || ''),
      gscCas: Array.isArray(s.gscCas) ? s.gscCas : [],
      gscCasDen: String(s.gscCasDen || '')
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
      co(s);
      d.seoData = s;
    });
  }

  function seoNoveId(pismeno) {
    return pismeno + Date.now().toString(36) +
      Math.floor(Math.random() * 900 + 100);
  }

  /** Slovo do trackeru. Stejne slovo se nezdvoji, pripise se novy
      bod historie a cil se prepise. Pozice je cislo 1 a dal. */
  function seoPridejSlovo(slovo, pozice, cil) {
    var w = String(slovo || '').trim().slice(0, 80).toLowerCase();
    var pos = Math.round(Number(pozice));
    var gol = Math.round(Number(cil));
    if (!w || !isFinite(pos) || pos < 1) return null;
    if (!isFinite(gol) || gol < 1) gol = 3;
    var dnes = D.den(D.dnes());
    ulozSeo(function (s) {
      var radek = null;
      s.slova.forEach(function (x) { if (x && x.slovo === w) radek = x; });
      if (!radek) {
        radek = { id: seoNoveId('w'), slovo: w, pozice: pos,
                  cil: gol, historie: [] };
        s.slova.push(radek);
      }
      radek.pozice = pos;
      radek.cil = gol;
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

  /** Zdravi 0 az 100: podil splnenych kontrol ze sedmi. */
  function seoZdravi(audit) {
    var hotovo = 0;
    SEO_AUDIT.forEach(function (k) { if (audit && audit[k.id]) hotovo++; });
    return Math.round(hotovo / SEO_AUDIT.length * 100);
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
  function seoParseGsc(text) {
    var raw = String(text || '').replace(/^\uFEFF/, '');
    var prvni = raw.split(/\r?\n/)[0] || '';
    var del = prvni.indexOf('\t') >= 0 ? '\t' : (prvni.indexOf(';') >= 0 ? ';' : ',');
    var tabulka = [], radek = [], bunka = '', citace = false;
    // Delic i konec radku uvnitr uvozovek je obsah, ne novy sloupec.
    for (var n = 0; n <= raw.length; n++) {
      var znak = raw[n];
      if (znak === '"') {
        if (citace && raw[n + 1] === '"') { bunka += '"'; n++; }
        else citace = !citace;
      } else if ((znak === del || znak === '\n' || znak === undefined) && !citace) {
        radek.push(bunka.trim()); bunka = '';
        if (znak !== del) {
          if (radek.some(Boolean)) tabulka.push(radek);
          radek = [];
        }
      } else if (znak !== '\r') bunka += znak || '';
    }
    if (citace) return { radky: [], preskoceno: 1, chyba: 'Unclosed CSV quote' };
    if (!tabulka.length) return { radky: [], preskoceno: 0 };
    function normal(t) { return String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
    var hlava = tabulka[0].map(normal);
    function sloupec(jmena) { return hlava.findIndex(function (h) { return jmena.indexOf(h) >= 0; }); }
    var den = sloupec(['date', 'datum', 'day', 'den']);
    var dotaz = sloupec(['query', 'queries', 'dotaz', 'dotazy', 'top queries', 'nejcastejsi dotazy', 'nejpopularnejsi dotazy']);
    var klik = sloupec(['clicks', 'click', 'prokliky', 'kliky', 'kliknuti']);
    var imprese = sloupec(['impressions', 'imprese', 'zobrazeni']);
    var pozice = sloupec(['position', 'pozice', 'avg. position', 'average position', 'prumerna pozice']);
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
    var ven = [], preskoceno = 0, orezano = 0, druh = den >= 0 ? 'dny' : 'dotazy';
    var limit = druh === 'dny' ? 550 : SEO_GSC_STROP;
    for (var i = maHlavu ? 1 : 0; i < tabulka.length; i++) {
      var b = tabulka[i], c = cislo(b[klik]), imp = cislo(b[imprese]);
      var key = String(b[den >= 0 ? den : dotaz] || '').trim();
      var datum = den >= 0 && /^\d{4}-\d{2}-\d{2}$/.test(key) ? new Date(key + 'T12:00:00Z') : null;
      if (!key || c === null || imp === null || c > imp || (den >= 0 && (!datum || !isFinite(datum.getTime()) || datum.toISOString().slice(0, 10) !== key))) { preskoceno++; continue; }
      if (ven.length >= limit) { orezano++; continue; }
      var r = { prokliky: Math.round(c), zobrazeni: Math.round(imp), pozice: cislo(b[pozice]) };
      if (den >= 0) r.den = key;
      else r.dotaz = key.slice(0, 120);
      ven.push(r);
    }
    if (den >= 0) {
      // Opakovany den neni druhe mereni; posledni radek ho nahradi.
      var dny = {};
      ven.forEach(function (r) { dny[r.den] = r; });
      ven = Object.keys(dny).sort().map(function (d) { return dny[d]; });
    }
    return { radky: ven, druh: druh, preskoceno: preskoceno, orezano: orezano };
  }

  function seoUlozGsc(vysledek) {
    var dnes = D.den(D.dnes());
    ulozSeo(function (s) {
      if (vysledek.druh === 'dny') { s.gscCas = vysledek.radky; s.gscCasDen = dnes; }
      else { s.gsc = vysledek.radky; s.gscDen = dnes; }
    });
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
    [].slice.call(host.querySelectorAll('.seo-jiskra')).forEach(function (j, i) {
      var w = slova.find(function (x) { return String(x.id) === j.getAttribute('data-seo-id'); });
      if (!w || !Array.isArray(w.historie) || w.historie.length < 2) return;
      var max = Math.max(1, Number(w.cil) || 3);
      w.historie.forEach(function (h) {
        if (h && isFinite(h.pozice) && h.pozice > max) max = h.pozice;
      });
      // Invertovana rada: pozice 1 je nejvyssi bod jiskry. Strop je
      // max + 1, aby pozice 1 nesla po same hrane tahu.
      var hodnoty = w.historie.map(function (h) {
        return (h && isFinite(h.pozice)) ? (max + 1 - h.pozice) : null;
      });
      var popisky = w.historie.map(function (h) {
        return (h && h.den) ? D.datumKratce(h.den) : '';
      });
      K.jiskra(j, {
        hodnoty: hodnoty,
        popisky: popisky,
        sirka: 120,
        pas: 32,
        cil: max + 1 - (Number(w.cil) || 3),
        cilPopis: 'Goal rank ' + (Number(w.cil) || 3),
        strop: max,
        format: function (x) {
          // Zpet na puvodni pozici: jiskra drzi invertovanou osu, ale
          // bublina mlci o aritmetice a rika pozici.
          return 'position ' + Math.round(max + 1 - x);
        },
        popis: 'Rank history, lower is better',
        jednotka: ''
      });
    });
  }

  function seoRadekSlova(w) {
    var cil = Number(w.cil) || 3;
    var historie = Array.isArray(w.historie) ? w.historie.filter(function (h) { return h && Number(h.pozice) > 0; }) : [];
    var zmena = historie.length > 1 ? Number(historie[historie.length - 2].pozice) - Number(w.pozice) : null;
    var trend = zmena === null ? 'First measurement' : (zmena > 0 ? 'Up ' + zmena : zmena < 0 ? 'Down ' + Math.abs(zmena) : 'Unchanged');
    return '<div class="seo-rank"><div class="seo-rank-hlava"><span class="txt">' + esc(w.slovo) + '</span>' +
      '<span class="q-chip mala' + (w.pozice <= cil ? ' uspech' : '') + '">' +
      (w.pozice <= cil ? 'Goal reached' : 'Goal ' + cil) + '</span></div>' +
      '<div class="seo-rank-cisla"><strong class="title tab">' + esc(String(w.pozice)) + '</strong>' +
      '<span class="pod">' + esc(trend) + '</span>' +
      (historie.length > 1 ? '<span class="seo-jiskra" data-seo-id="' + esc(w.id) + '"></span>' : '<span class="pod">Add another measurement for a trend.</span>') + '</div>' +
      '<div class="seo-rank-pata"><span class="pod">' + esc(w.den ? D.datumKratce(w.den) : 'No measurement date') + '</span>' +
      '<button class="q-btn tichy" type="button" data-akce="seoZmerSlovo" data-id="' + esc(w.id) + '">Update rank</button>' +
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
        a.dialog('Position and goal', 'Two numbers with a space', function (cisla) {
          var m = String(cisla || '').split(/\s+/).map(Number);
          var id = seoPridejSlovo(w, m[0], m[1]);
          if (!id) { rekni('Position must be a number'); return; }
          hotovo('Word tracked');
        });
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
      if (!window.FileReader) { rekni('The file would not open'); return; }
      var pole = document.createElement('input');
      pole.type = 'file';
      pole.accept = '.csv,text/csv';
      pole.onchange = function () {
        var soubor = pole.files && pole.files[0];
        if (!soubor) return;
        if (soubor.size > 5 * 1024 * 1024) { rekni('Use a CSV smaller than 5 MB'); return; }
        var ctecka = new FileReader();
        ctecka.onerror = function () {
          Z.cvak('chyba');
          rekni('The file would not read');
        };
        ctecka.onload = function () {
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
            rekni('The file would not parse');
          }
        };
        ctecka.readAsText(soubor);
      };
      pole.click();
      return;
    }
  }

  function seoCislo(n) { return Number(n || 0).toLocaleString('en-GB'); }
  function seoProcenta(n) { return Number(n).toFixed(1) + '%'; }

  function seoDashboard(el, s) {
    var dny = s.gscCas.filter(function (r) { return r && /^\d{4}-\d{2}-\d{2}$/.test(r.den); }).slice().sort(function (a, b) { return a.den.localeCompare(b.den); });
    var zdroj = dny.length ? dny : s.gsc;
    var kliky = zdroj.reduce(function (n, r) { return n + (Number(r.prokliky) || 0); }, 0);
    var imprese = zdroj.reduce(function (n, r) { return n + (Number(r.zobrazeni) || 0); }, 0);
    var pokryti = dny.length ? D.datumKratce(dny[0].den) + ' to ' + D.datumKratce(dny[dny.length - 1].den) : 'Imported queries only';
    pis(el, 'webKliky', zdroj.length ? seoCislo(kliky) : 'No data');
    pis(el, 'webImprese', zdroj.length ? seoCislo(imprese) : 'No data');
    pis(el, 'webCtr', imprese > 0 ? seoProcenta(kliky / imprese * 100) : 'n/a');
    pis(el, 'webObdobi', zdroj.length ? pokryti : 'Import a Search Console CSV to start.');
    pis(el, 'webGscZdroj', dny.length ? dny.length + ' measured days. Latest import ' + D.datumKratce(s.gscCasDen || dny[dny.length - 1].den) + '.' :
      s.gsc.length ? 'Query totals can exclude anonymised searches. Import Dates for site totals and trends.' : 'Dates draws trends. Queries fills the table. Importing one keeps the other.');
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
      { slot: 'webKlikyGraf', pole: 'prokliky', jmeno: 'Clicks', format: seoCislo },
      { slot: 'webImpreseGraf', pole: 'zobrazeni', jmeno: 'Impressions', format: seoCislo },
      { slot: 'webCtrGraf', pole: 'ctr', jmeno: 'CTR', format: seoProcenta }
    ].forEach(function (m) {
      var host = q(el, m.slot);
      if (!host || host.dataset.sig === sig) return;
      host.dataset.sig = sig;
      K.cara(host, {
        rady: [{ jmeno: m.jmeno, hodnoty: rada.map(function (r) { return m.pole === 'ctr' ? (r.zobrazeni > 0 ? r.prokliky / r.zobrazeni * 100 : null) : r[m.pole]; }), plocha: true }],
        popisky: popisky, format: m.format, legenda: false,
        popis: m.jmeno + ', up to 30 days ending with the last imported date',
        prazdno: dny.length ? 'No measured values in this period.' : 'Import the Dates CSV to draw this trend.'
      });
    });
  }

  /** Cela poloha Web. Kazdy blok ma tri stavy: prazdno (zacatek),
      rozdelano (audit castecne, rank bez cile se nepise, cil je
      povinny) a preplneni (nad strop se zbytek secte do archivu). */
  function kresliWeb(el) {
    var s = seoData();
    var zdravi = seoZdravi(s.audit);

    pis(el, 'webZdravi', String(zdravi));
    pis(el, 'webZdraviChip', 'Health ' + zdravi);
    var chip = q(el, 'webZdraviChip');
    if (chip) {
      chip.classList.remove('uspech', 'varovani', 'pozor');
      chip.classList.add(zdravi >= 80 ? 'uspech' : (zdravi >= 40 ? 'varovani' : 'pozor'));
    }

    // Merak zdravi, vlna 17 faze 2. Cislo vedle rika presne, oblouk
    // rika okamzite; merak z kresba.js. Kresli se jen kdyz kresba
    // existuje, cislo zustava vzdy: deska se o kresbu nesmi oprit.
    var merakHost = q(el, 'webZdraviMerak');
    var K = window.Etalon.kresba;
    if (merakHost && K && typeof K.merak === 'function') {
      var sig = String(zdravi);
      if (merakHost.dataset.sig !== sig) {
        merakHost.dataset.sig = sig;
        K.merak(merakHost, {
          hodnota: zdravi,
          max: 100,
          jmeno: 'Site health',
          format: function (x) { return String(Math.round(x)); },
          popis: 'Site health out of 100',
          stredPopis: 'of 100'
        });
      }
    }

    var slova = q(el, 'webSlova');
    if (slova) {
      var kodSlov = s.slova.length
        ? s.slova.slice(0, SEO_SLOVA_STROP).map(seoRadekSlova).join('')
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
        seoJiskryDo(slova, s.slova.slice(0, SEO_SLOVA_STROP));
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
        : '<div class="pod mt1">Import the Queries CSV to see the searches bringing people to your site.</div>';
      if (gsc.dataset.slozeno !== kodGsc) { gsc.innerHTML = kodGsc; gsc.dataset.slozeno = kodGsc; }
    }
    seoDashboard(el, s);

    var bok = q(el, 'webBok');
    if (bok) {
      var kodBoku =
        '<div class="row"><span class="k">Site health</span>' +
        '<span class="v tab">' + zdravi + '</span></div>' +
        '<div class="row"><span class="k">Words tracked</span>' +
        '<span class="v tab">' + s.slova.length + '</span></div>' +
        '<div class="row"><span class="k">Backlinks</span>' +
        '<span class="v tab">' + s.linky.length + '</span></div>' +
        '<div class="row"><span class="k">Prompts tested</span>' +
        '<span class="v tab">' + s.ai.length + '</span></div>';
      if (bok.dataset.slozeno !== kodBoku) {
        bok.innerHTML = kodBoku;
        bok.dataset.slozeno = kodBoku;
      }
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
    preklopAudit: seoPreklopAudit,
    pridejLink: seoPridejLink,
    pridejAi: seoPridejAi,
    parseGsc: seoParseGsc
  };

  // Termínovník kreslí vlastní modul, tenhle mu jen půjčí plochu. Bere se
  // až za běhu: moduly se skládají v pořadí souborů a 70-terminy.js sice
  // leží dřív, ale spoléhat na pořadí sestavení kvůli jednomu volání by
  // znamenalo, že se vypnutím jednoho modulu rozbije druhý.
  function T() { return window.Etalon.terminovnik || null; }

  O.radar = {

    sestav: function (el) {
      // Bez vlastního cvaknutí. Plachta se ozve mechanikou sama a dvě
      // ozvěny po jednom doteku znějí jako porucha.
      el.addEventListener('click', function (e) {
        if (!e.target.closest) return;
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
        // Akce polohy Web zacinaji na seo. Poloha sama chodi pres
        // data-akce poloha a vetvi se vys, sem patri jen obsah.
        var sw = e.target.closest('[data-akce^="seo"]');
        if (sw) seoKlik(sw.dataset.akce, sw, el);
      });
      // Osloveni kresli cizi modul nad panelem, tenhle mu jen navaze
      // ovladani. Modul muze prijit pozdeji, takze se hlida za behu.
      var kor = korenOsloveni(el);
      if (kor && O.outreach && O.outreach.sestav && !kor.dataset.osloveniSestaveno) {
        kor.dataset.osloveniSestaveno = '1';
        try { O.outreach.sestav(kor); } catch (e) {}
      }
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
      ukaz(el, 'bokTerminy', !zvenku);
      ukaz(el, 'bokTerminy2', !zvenku);
      ukaz(el, 'seznam', !zvenku);
      pis(el, 'nazev', zvenku ? 'Radar' : 'Deadlines');

      if (!zvenku) {
        ukaz(el, 'nalezy', false);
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
          (sv.kdy ? 'Hunter ran ' + D.predDny(Math.max(0, sv.stariDnu || 0)) + '.'
                  : 'Hunter has not run yet.'));
        // Sloty povinností se jmenují stejně jako na obrazovce Deadlines,
        // takže cizí modul o téhle obrazovce nemusí vědět nic.
        if (T()) T().kresli(el);
        return;
      }
      ukaz(el, 'nalezy', true);

      var s = stav();
      var nalezene = serazene(s.nalezy);

      pis(el, 'pocetNalezu', nalezene.length
        ? D.kusy(nalezene.length, 'finding')
        : 'no findings');
      pis(el, 'beh', vetaBehu(s));

      kresliHlavniCislo(el, nalezene.length);
      pis(el, 'rdPocet', String(nalezene.length));
      pis(el, 'rdPrijato', String(nalezene.filter(function (n) { return n.prijato; }).length));
      kresliBoky(el, s, nalezene);

      kresliTecky(el, nalezene);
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
      // stejně, ať Lovec doběhl a nic nenašel, nebo neběžel dvacet sedm
      // pokusů po sobě. Věta se skládá až tady, protože jediná pravda,
      // kterou o tom appka má, je datum souboru a jeho stáří.
      if (nalezene.length === 0) {
        pis(el, 'prazdnoNadpis', nadpisPrazdna(s));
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
      seznam(q(el, 'nalezy'), nalezene.map(function (n) {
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
