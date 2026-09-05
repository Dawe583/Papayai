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
    var bezi = hleda(s);
    P.hleda(q(el, 'paprsek'), bezi);
    kresliBezi(el, bezi);
  }

  /** CO SE ŘÍKÁ, KDYŽ LOVEC PRÁVĚ BĚŽÍ. Dvě rodiny naráz, obě jen po tu
      dobu, po kterou se venku doopravdy sahá pro soubor (hleda()):

        q-trpyt   (Kokonut UI text-shimmer.tsx 1.0.0) nad ciferníkem
                  místo věty o stáří souboru, protože stáří v té chvíli
                  není odpověď na otázku, na kterou se člověk dívá
        q-mysli   (Kokonut UI text-rotate) vedle hlavního čísla, tři
                  věty po 1,5 s o tom, co ta práce venku obnáší

      PROČ TO NENÍ MĚŘIDLO. Lovec běží v GitHub Actions a appka o jeho
      krocích neví nic; věty proto POPISUJÍ práci, nepočítají ji, a
      žádné procento ani "3 ze 4" tu nestojí. Bez nich se otáčel paprsek
      a z obrazovky nešlo přečíst proč, tedy pravidlo 3 z hlavičky
      souboru platilo jen napůl: pohyb tam byl, informace k němu ne.

      Střídání vět si rodina navěsí sama (kokonut.js mysli), tady se jen
      přehazuje hidden; zastavit ho je taky na ní, protože skrytý prvek
      má nulový obdélník a IntersectionObserver ho vyřadí. */
  var mysliBezi = null;

  function kresliBezi(el, bezi) {
    ukaz(el, 'behTrpyt', bezi);
    ukaz(el, 'beh', !bezi);
    var m = q(el, 'zvenkuMysli');
    if (!m) return;
    m.hidden = !bezi;

    // SMYČKA SE PUSTÍ, AŽ KDYŽ SE ČEKÁ, A HNED SE ZASE ZASTAVÍ.
    // Rodina q-mysli si v kokonut.js po navěšení rovnou pustí časovač
    // a sama ho nezastaví; kdyby značka data-mysli stála ve fragmentu,
    // běžel by na Radaru pořád a přepisoval text i na schovaném prvku.
    // Doktrína dovoluje smyčku jen u čekání a jen dokud se čeká, a brána
    // preview/projdi.js čeká na klidný DOM: naměřeno na sestavené appce,
    // běh brány se nad Radarem zastavil a po čtrnácti minutách nevydal
    // ani řádku. Časovač se proto drží tady a vypíná se ve chvíli, kdy
    // hleda() přestane platit.
    var KO = window.Etalon.kokonut;
    if (!bezi) {
      if (mysliBezi) { mysliBezi.stop(); mysliBezi = null; }
      if (m.textContent) m.textContent = '';
      return;
    }
    if (mysliBezi || !KO || !KO.mysli) return;
    // Věty leží v data-vety, ne v data-mysli: podle data-mysli by si je
    // navesit() vzalo samo a pustilo je hned po vykreslení obrazovky.
    m.setAttribute('data-mysli', m.getAttribute('data-vety') || '[]');
    m.setAttribute('data-interval', '1500');
    mysliBezi = KO.mysli(m);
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
      popis: 'Findings by value and days to the deadline'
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
      a.jdi('outreach', 'nalez:' + n.id);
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
        'and it will not get lost.</div>';
    }
    if (host.dataset.slozeno !== kod) {
      host.innerHTML = kod;
      host.dataset.slozeno = kod;
    }
  }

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
      });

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
      // stejně, ať Lovec doběhl a nic nenašel, nebo neběžel dvacet sedm
      // pokusů po sobě. Věta se skládá až tady, protože jediná pravda,
      // kterou o tom appka má, je datum souboru a jeho stáří.
      if (nalezene.length === 0) {
        // NADPIS PRÁZDNA PO SLOVECH (motion.dev/docs/stagger, Motion
        // 12.23; P.slova rozdělí titulek na .q-slovo a pustí je po
        // 32 ms, nejvýš čtyři, tedy 4 krát 32 plus 225 = 353 ms pod
        // stropem 420). Nadpis se mění podle toho, PROČ je prázdno
        // (doběhl a nic, neběžel, starý soubor), takže příchod po
        // slovech čtenáře k té změně přivede. Jen když se text opravdu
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
