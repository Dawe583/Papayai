/* ============================================================
   Papayai, KRESBA GRAFŮ. Nářadí vedle pohyb.js a zvuk.js, skládá ho
   preview/build.py před moduly, protože moduly si o kresbu říkají.

   PROČ TENHLE SOUBOR VZNIKL

   David: "pridat interaktivni grafy" a "hodne vylepsit vsechny grafy".
   Doporučená knihovna je Recharts. Nainstalovat se nedá, je to React
   a Papayai je jeden soubor bez sestavovacího řetězce
   (docs/20-upgrade.md, rozhodnutí 2), takže se přebírá ANATOMIE a ne
   kód. Zdroj: recharts 3.10.1 stažený přes npm pack do scratchpadu.
   Do repozitáře z něj nejde ani řádek.

   CO Z RECHARTU PŘIŠLO A CO TO V APPCE NAHRADILO

     Recharts        co dělá                 co bylo v Papayai
     Tooltip         bublina s hodnotou      atribut title
     Cursor          zvýraznění pod prstem   nic
     CartesianGrid   tiché vodicí linky      nic
     XAxis, YAxis    osa s popisky           strop stupnice, jedno číslo
     Legend          legenda                 věta pod grafem
     Area            plocha pod čárou        nic, čára v appce nebyla
     Line            čára                    nic
     Pie             prstenec pro podíly     nic

   BUBLINA JE TO HLAVNÍ. Bez ní je graf obrázek, s ní je to přístroj.
   Appka měla hodnotu v atributu title, a ten se na telefonu neukáže
   nikdy: nativní bublina je věc myši. Graf, ze kterého se na telefonu
   nedá přečíst jediné číslo, je ozdoba.

   TŘI VĚCI, KTERÉ TENHLE SOUBOR DĚLAT NESMÍ

   1. MĚNIT ROZMĚR KRESBY. Sloupec grafu a buňka mřížky se měří na CELÝ
      BOD mezi telefonem (402) a stolem (1440), viz preview/shoda.js,
      oddíl 3. Roztažený graf na stole byla Davidova původní stížnost
      a ta brána je odpověď na ni. Interaktivita jde do bubliny a do
      zvýraznění, tedy do barvy a do vrstvy nad kresbou, nikdy do
      šířky ani do výšky.

      Kresba, kterou tenhle soubor kreslí sám, si rozměr bere z tokenů
      --graf-sirka, --graf-pas a --graf-zaklad, tedy z čísel v bodech,
      a zapisuje ho do atributů width a height. Jednotka viewBoxu se
      rovná bodu, přesně jako u mřížky příspěvků.

   2. PSÁT DO PÁSU, KTERÝ KRESLÍ NĚKDO JINÝ. shoda.js počítá součástky
      selektorem '.bars > *', takže každý uzel vložený dovnitř pásu je
      pro ni sloupec grafu a měří se na bod. Bublina proto leží v BODY,
      zvýraznění je třída a vrstva ::after, prázdný stav je věta ZA
      pásem, ne v něm.

   3. PTÁT SE NA ŠÍŘKU OKNA. Ani jednou, nikde. Kdo chce vědět, kolik
      je kolem místa, ať se zeptá dat, ne okna.

   DOTYK, NE JEN MYŠ. Na telefonu žádný hover není. Bublina naskočí na
   pointerdown, jede za prstem a na pointerup odejde. Ukazatel se při
   dotyku ZAJME (setPointerCapture), jinak by bublina zmizela hned,
   jak prst vyjede nad sloupec: pás je vysoký 74 bodů a prst po něm
   jede vodorovně. Recharts to řeší tím, že poslouchá touchmove na
   celém grafu (state/touchEventsMiddleware.js); zajetí ukazatele je
   totéž řečené jedním voláním.

   POHYB JE U KAŽDÉHO GRAFU a nemá výjimku, ani jednu. Sloupec naroste
   (drží pohyb.css), čára se nakreslí, plocha vystoupá, prstenec se
   dotočí, buňka hustoty naskočí. Žádné prefers-reduced-motion, platí
   zadání "na uplne vsech zarizenich bez zadnych vyjimek".

   VLNA 5A, POLOŽKA D3 (docs/24-vlna5-design.md). Přibylo čtyři věci,
   všechny jako volba nebo vrstva, žádná jako nový rozměr:

   1. HLADKÁ KUBIKA JAKO VOLBA. Řada si ji objedná flagem hladko a
      dostane monotone kubiku (Fritsch a Carlson 1980, táž anatomie
      stojí v d3 curveMonotoneX a v Rechartu monotone). Není to default:
      lomená čára nelže o tom, kde měření bylo, kdežto hladká může
      naznačit průběh i mezi dvěma dny. Rozhoduje o tom ten, kdo data
      zná, ne kresba.
   2. OSA ČASU. Popisky pod grafem už byly; přibyly tiché svislé linky
      v barvě divider přesně na popsaných datech, kladené ZA čáry.
   3. SDÍLENÝ KŘÍŽ. Svislá stopa pod aktivním dnem, jeden prvek pro
      celou appku, postavený v body vedle bubliny. Předtím nesla stopu
      každá kresba sama (line.vodic-svisly uvnitř SVG) a pásy sloupců
      ji neměly vůbec; teď je stav jeden (mirim) a z něj se kreslí
      bublina i stopa napříč všemi osovými typy.
   4. ZNAČKY JISKRY. Nejméně a nejvíc tlumeně, poslední hodnota plnou
      tuší, aby řádek seznamu řekl své tři čísla i bez najetí.

   Zdrojem chování zůstávají Recharts a TradingView Lightweight Charts
   (kříž, osa času); do repozitáře z nich nejde ani řádek.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';

  // Odstup bubliny od ukazatele. Recharts má Tooltip offset 10
  // (component/Tooltip.js, defaultTooltipProps) a je to dost na to, aby
  // bublina nestála pod šipkou kurzoru a přitom se od ní neodpojila.
  var ODSTUP = 10;

  // Okraj okna, do kterého bublina nesmí. Recharts drží bublinu uvnitř
  // plochy grafu (allowEscapeViewBox false, util/tooltip/translate.js);
  // tady je hranice okno, ne graf, protože bublina leží v body a graf
  // je klidně čtyřiadvacet bodů vysoký.
  var OKRAJ = 8;

  // Kdo kresbu obsluhuje. Pás sloupců a řada týdnů jsou cizí, kreslí je
  // moduly obrazovek; .kresba je to, co kreslí tenhle soubor; .mrizka
  // je mřížka příspěvků z 72-github.js.
  var HOSTITELE = '.bars, .spark, .kresba, .mrizka.pevna';

  function G() { return window.Etalon.graf || null; }
  function D() { return window.Etalon.data || null; }

  /** Číslo do popisku. Formát drží data.js, tady se jenom volá:
      43 773 se od vlny 0,5 píše 43,773 a kresba o tom nemá vědět. */
  function cislo(x) {
    var d = D();
    if (d && typeof d.cislo === 'function') return d.cislo(x);
    return String(x);
  }

  /** Množné číslo. Sdílenou funkci drží data.js (docs/21-slovnik.md,
      oddíl Množné číslo) a vrací i to číslo, tedy "3 commits". Záloha
      níž platí jen do chvíle, než se data.js načte, a je to táž dvě
      pravidla, ne dvacáté první pravidlo v repozitáři. */
  function kusu(n, jeden, vic) {
    var d = D();
    if (d && typeof d.kusy === 'function') return d.kusy(n, jeden, vic);
    return n + ' ' + (n === 1 ? jeden : (vic || jeden + 's'));
  }

  /** Datum na řetězec, který umí přečíst data.js. Formát se pak píše na
      jednom místě pro celou appku, ne dvakrát. */
  function iso(d) {
    var m = d.getMonth() + 1;
    var den = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m +
      '-' + (den < 10 ? '0' : '') + den;
  }

  function tvor(jmeno, trida) {
    var el = document.createElementNS(NS, jmeno);
    if (trida) el.setAttribute('class', trida);
    return el;
  }

  function atr(el, mapa) {
    for (var k in mapa) {
      if (Object.prototype.hasOwnProperty.call(mapa, k)) el.setAttribute(k, mapa[k]);
    }
    if (mapa.role === 'img') pristupny(el);
    return el;
  }

  /** Na desetinu bodu. Cesta s patnácti desetinnými místy je o dva
      kilobajty delší a nakreslí se stejně. */
  function des(x) { return Math.round(x * 10) / 10; }

  // Pořadové číslo pro id přechodů. Appka je jeden soubor, takže se id
  // v celém dokumentu nesmí opakovat: dva grafy se stejným id přechodu
  // by kreslily oba tím prvním.
  var poradi = 0;
  function noveId(predpona) { poradi++; return 'graf-' + predpona + '-' + poradi; }

  /** Rozměr kresby v bodech. Bere se z tokenů, ne z plochy: tohle je to
      místo, kde se rozhoduje, jestli bude graf na stole stejný jako na
      telefonu. Viz hlavička, bod 1. */
  function rozmer(host, o) {
    var st = getComputedStyle(host);
    function t(jmeno, zaloha) {
      var v = parseFloat(st.getPropertyValue(jmeno));
      return isFinite(v) && v >= 0 ? v : zaloha;
    }
    return {
      sirka: o.sirka > 0 ? o.sirka : t('--graf-sirka', 240),
      pas: o.pas > 0 ? o.pas : t('--graf-pas', 74),
      zaklad: (typeof o.zaklad === 'number' && o.zaklad >= 0)
        ? o.zaklad : t('--graf-zaklad', 0)
    };
  }

  // ============================================================
  // BUBLINA S HODNOTOU
  //
  // Jedna bublina pro celou appku, ne jedna na graf. Leží v body, tedy
  // mimo .stage, ze dvou důvodů: shoda.js počítá součástky uvnitř
  // plochy a bublina by jí přibyla mezi sloupce, a plovoucí vrstva nad
  // grafem by se ořízla o první předek s overflow hidden, tedy třeba
  // o schránku, ve které roluje mřížka příspěvků.
  // ============================================================

  var bublina = null, popisEl = null, hodnotyEl = null;
  var mirim = null;     // { host, cil }
  var zajato = null;    // pás, který při dotyku drží ukazatel
  var ram = 0, posledni = null;

  function uzel() {
    if (bublina) return bublina;
    bublina = document.createElement('div');
    bublina.className = 'graf-bublina';
    // Pro odečítač je bublina opis toho, co pás říká svým aria-label.
    // Číst obojí znamená slyšet tutéž větu dvakrát.
    bublina.setAttribute('aria-hidden', 'true');
    popisEl = document.createElement('b');
    hodnotyEl = document.createElement('span');
    hodnotyEl.className = 'hodnoty';
    bublina.appendChild(popisEl);
    bublina.appendChild(hodnotyEl);
    document.body.appendChild(bublina);
    return bublina;
  }

  /**
   * Text bubliny na popisek a hodnoty.
   *
   * Dohoda: data-bublina nese řádky oddělené znakem nového řádku
   * a první z nich je popisek. Titulek z modulu žádný nemá, tak se dělí
   * na první čárce, protože přesně tak jsou všechny titulky v appce
   * psané: "August, 43,773 Kč", "week from Aug 12, 3 commits".
   */
  function rozdel(text) {
    var radky = String(text).split('\n');
    if (radky.length > 1) return { popis: radky[0], hodnoty: radky.slice(1) };
    var i = text.indexOf(', ');
    if (i > 0) return { popis: text.slice(0, i), hodnoty: [text.slice(i + 2)] };
    return { popis: '', hodnoty: [text] };
  }

  function napln(text) {
    var t = rozdel(text);
    uzel();
    popisEl.textContent = t.popis;
    popisEl.hidden = !t.popis;
    hodnotyEl.textContent = '';
    t.hodnoty.forEach(function (r) {
      var s = document.createElement('span');
      s.textContent = r;
      hodnotyEl.appendChild(s);
    });
  }

  /**
   * Kam bublinu postavit.
   *
   * STŘEDEM NAD prstem, vlna 8: bublina patří svému bodu, takže nad ním
   * stojí na středové ose a nesjíždí do boku, kde by překrývala
   * sousední sloupec nebo samotný bod, ke kterému patří. Svisle platí
   * staré pravidlo: nad ukazatel, ne pod něj, protože pod prstem leží
   * ruka a ta by bublinu zakryla celou. Když se nahoru nevejde,
   * překlopí se dolů. Vodorovně se jen drží uvnitř okna o OKRAJ:
   * raději posunuté než přetéct (Recharts, getTooltipTranslateXY).
   */
  function umisti(x, y) {
    var r = bublina.getBoundingClientRect();
    var lx = x - r.width / 2;
    if (lx + r.width > window.innerWidth - OKRAJ) {
      lx = window.innerWidth - OKRAJ - r.width;
    }
    if (lx < OKRAJ) lx = OKRAJ;
    var ly = y - r.height - ODSTUP;
    if (ly < OKRAJ) ly = y + ODSTUP * 2;
    if (ly + r.height > window.innerHeight - OKRAJ) {
      ly = Math.max(OKRAJ, window.innerHeight - OKRAJ - r.height);
    }
    bublina.style.transform = 'translate(' + Math.round(lx) + 'px, ' + Math.round(ly) + 'px)';
  }

  // ------------------------------------------------------------
  // KŘÍŽ, tedy svislá stopa pod aktivním dnem
  //
  // Jeden prvek pro celou appku, v body vedle bubliny. Pás sloupců a
  // řada týdnů jsou cizí kresby, takže do nich uzel vložit nelze (bod 2
  // hlavičky) a vlastní stopa každé kresby zvlášť by znamenala tolik
  // implementací, kolik je typů. Stav je proto jeden: mirim níž. Z něj
  // se kreslí bublina i stopa; na dotyk i na myš jede totéž volání,
  // protože obě události končí ve stejném zpracuj().
  //
  // Uzel leží v body ze stejného důvodu jako bublina: shoda.js počítá
  // součástky uvnitř pásu selektorem .bars > * a vrstva nad grafem by
  // se ořízla o první předek s overflow hidden.
  // ------------------------------------------------------------

  var kriz = null;

  function krizUzel() {
    if (kriz) return kriz;
    kriz = document.createElement('div');
    kriz.className = 'kresba-kriz';
    kriz.setAttribute('aria-hidden', 'true');
    document.body.appendChild(kriz);
    return kriz;
  }

  function skryjKriz() {
    if (kriz) kriz.classList.remove('je');
  }

  /** Kam stopu postavit. Osová kresba (pás, jiskra, čára, plocha) se
      chytá po ose x, takže stopa patří na aktivní den a jede se snímkem
      po sloupcích. Mřížka se chytá ve dvou rozměrech a prstenec po úhlu;
      svislá přímka by tam lhala o tom, co ukazuje, tak se tam nekreslí
      vůbec. Zvýraznění buňky a dílu prstence zůstává jak bylo. */
  function aktualizujKriz(host, cil) {
    if (zpusob(host) !== 'osa' || host.classList.contains('merak')) { skryjKriz(); return; }
    var hr = host.getBoundingClientRect();
    if (!hr.width || !hr.height) { skryjKriz(); return; }
    var x;
    if (host.classList.contains('kresba')) {
      // Kresba si nese x aktivního dne v jednotce viewBoxu (data-x) a
      // ta se rovná bodu CSS jen dokud kresbu nikdo nezmenší; měřítko
      // se proto spočítá, ne předpokládá.
      var dx = parseFloat(cil.getAttribute('data-x'));
      var vb = host.viewBox && host.viewBox.baseVal;
      var meritko = (vb && vb.width > 0) ? hr.width / vb.width : 1;
      x = hr.left + (isFinite(dx) ? dx * meritko : hr.width / 2);
    } else {
      // Pás a jiskra: jejich sloupec JE pozice, stačí střed.
      var cr = cil.getBoundingClientRect();
      x = cr.left + cr.width / 2;
    }
    var k = krizUzel();
    var vyska = Math.round(hr.height) + 'px';
    if (k.style.height !== vyska) k.style.height = vyska;
    // Půlbod doleva: stopa je široká jeden bod a má stát NA x, ne za ním.
    k.style.transform = 'translate(' + (Math.round(x) - 0.5) + 'px, ' +
      Math.round(hr.top) + 'px)';
    k.classList.add('je');
  }

  function odznac() {
    if (mirim && mirim.cil) mirim.cil.classList.remove('mirim');
    mirim = null;
    kdeBylCil = null;
  }

  function schovej() {
    odznac();
    skryjKriz();
    if (bublina) bublina.classList.remove('je');
  }

  function ukazBublinu(host, cil, text, x, y) {
    uzel();
    if (!mirim || mirim.cil !== cil) {
      odznac();
      cil.classList.add('mirim');
      mirim = { host: host, cil: cil, text: text };
      var r0 = cil.getBoundingClientRect();
      kdeBylCil = { top: r0.top, left: r0.left };
      napln(text);
    }
    if (mirim.text !== text) { napln(text); mirim.text = text; }
    var znovu = !bublina.classList.contains('je');
    umisti(x, y);
    if (znovu) {
      // Bublina jede za prstem přechodem posunu, ale při PRVNÍM otevření
      // by přiletěla z místa, kde stála naposledy, tedy klidně přes celý
      // displej. Přečtení rozměru vynutí přepočet, takže se nová poloha
      // stane výchozí a přechod začne až od druhého pohybu.
      void bublina.offsetWidth;
    }
    bublina.classList.add('je');
    // Kříž jede ze stejného stavu jako bublina, tedy i ve stejném snímku:
    // jeden mirim, dva výstupy. Kdyby měl vlastní cestu, začaly by se
    // rozhodovat o aktivním dni dvakrát.
    aktualizujKriz(host, cil);
  }

  // ------------------------------------------------------------
  // Kdo je cíl
  // ------------------------------------------------------------

  /** Jak se v téhle kresbě hledá cíl. Pás a čára mají osu, tedy hledá
      se nejbližší sloupec po ose x, ať prst míří nad graf nebo pod něj
      (Recharts tomu říká tooltipEventType axis). Mřížka je plocha, tam
      se hledá ve dvou rozměrech. Prstenec se netrefuje počítáním, ale
      přímo: díl je tlustý oblouk a prst na něm buď leží, nebo ne. */
  function zpusob(host) {
    if (host.classList.contains('prstenec')) return 'kruh';
    if (host.classList.contains('mrizka') || host.classList.contains('hustota')) return 'plocha';
    return 'osa';
  }

  function cile(host) {
    if (!host) return [];
    if (host.classList.contains('mrizka') || host.classList.contains('hustota')) {
      return [].slice.call(host.querySelectorAll('rect'));
    }
    if (host.classList.contains('kresba')) {
      return [].slice.call(host.querySelectorAll('.cil'));
    }
    return [].slice.call(host.children);
  }

  /**
   * Který díl prstence leží pod prstem.
   *
   * Ne obdélníkem dílu: oblouk má obdélník přes půl kruhu a jeho střed
   * padne doprostřed díry. Počítá se ÚHEL od dvanácti hodin po směru
   * hodin, tedy tatáž soustava, ve které se prstenec kreslí, a díl si
   * svůj výsek nese v data-od a data-do jako zlomek obvodu.
   *
   * Uvnitř díry se počítá taky, a je to schválně: prst má šířku a mířit
   * na dvanáctibodový oblouk je zbytečná zkouška přesnosti. Zvenku se
   * dává osm bodů rezervy, dál už je to ťuknutí vedle.
   */
  function najdiVKruhu(host, x, y) {
    var r = host.getBoundingClientRect();
    var sx = r.left + r.width / 2, sy = r.top + r.height / 2;
    var dx = x - sx, dy = y - sy;
    if (Math.sqrt(dx * dx + dy * dy) > r.width / 2 + 8) return null;
    var f = ((Math.atan2(dy, dx) + Math.PI / 2) / (2 * Math.PI) + 1) % 1;
    var vse = cile(host);
    for (var i = 0; i < vse.length; i++) {
      var od = parseFloat(vse[i].getAttribute('data-od'));
      var doo = parseFloat(vse[i].getAttribute('data-do'));
      if (isFinite(od) && isFinite(doo) && f >= od && f < doo) return vse[i];
    }
    return null;
  }

  function najdi(host, x, y) {
    var z = zpusob(host);
    if (z === 'kruh') return najdiVKruhu(host, x, y);
    var vse = cile(host);
    var nej = null, nejD = Infinity;
    for (var i = 0; i < vse.length; i++) {
      var r = vse[i].getBoundingClientRect();
      if (!r.width && !r.height) continue;
      var sx = r.left + r.width / 2;
      var sy = r.top + r.height / 2;
      var d = (z === 'plocha') ? Math.abs(x - sx) + Math.abs(y - sy) : Math.abs(x - sx);
      if (d < nejD) { nejD = d; nej = vse[i]; }
    }
    return nej;
  }

  /**
   * Popis cíle.
   *
   * Titulek se STĚHUJE do data-bublina a z prvku mizí. Nativní bublina
   * prohlížeče se ukazuje jen myší, jede s vlastním zpožděním a vypadá
   * jako systém, ne jako appka; dvě bubliny vedle sebe jsou horší než
   * jedna. Modul si titulek při dalším překreslení nasadí znovu (píše
   * ho podmíněně, takže mu to nic nestojí) a tohle ho zase sebere.
   */
  function textCile(host, cil) {
    // Modul při obnově přepisuje title, stará bublina nesmí přežít nová data.
    var aktualni = cil.getAttribute('title');
    if (aktualni) {
      cil.setAttribute('data-bublina', aktualni);
      cil.removeAttribute('title');
    }
    var t = cil.getAttribute('data-bublina');
    if (!t) {
      var titulek = cil.getAttribute('title');
      if (titulek) {
        cil.setAttribute('data-bublina', titulek);
        cil.removeAttribute('title');
        t = titulek;
      }
    }
    if (!t && host.classList.contains('mrizka')) t = textBunky(host, cil);
    return t || '';
  }

  /**
   * Popis buňky mřížky příspěvků.
   *
   * Mřížku skládá 72-github.js jedním řetězcem do SVG a čísla do ní
   * nepíše, takže se musí dohledat v datech. Pořadí buňky je pořadí dne
   * v poli pocty[]: mrizkaSvg jede jedním cyklem od nuly a žádný den
   * nevynechává. Když se pořadí nesejde s délkou pole, nekreslí se nic,
   * protože bublina, která hádá, je horší než žádná.
   *
   * Až GitHub přejde na hustotu() níž, tenhle dohledávač může odejít:
   * hustota si data-bublina píše sama a nic nedohledává.
   */
  function textBunky(host, rect) {
    var d = D();
    var s = (d && d.db) ? d.db.github : null;
    if (!s || !Array.isArray(s.pocty) || !s.od) return '';
    var vse = cile(host);
    var i = vse.indexOf(rect);
    if (i < 0 || i >= s.pocty.length) return '';
    var zacatek = d.zDne(s.od);
    if (!zacatek || isNaN(zacatek.getTime())) return '';
    var den = new Date(zacatek.getTime() + i * 86400000);
    var n = s.pocty[i] || 0;
    return d.datumKratce(iso(den)) + '\n' +
      (s.zdroj === 'kalendar' ? kusu(n, 'contribution') : kusu(n, 'commit'));
  }

  // ------------------------------------------------------------
  // Události
  // ------------------------------------------------------------

  function hostUdalosti(e) {
    var el = e.target;
    if (!el || !el.closest) return null;
    var host = el.closest(HOSTITELE);
    if (!host) return null;
    // Vzorek v legendě mřížky je táž značka, ale není to graf: je to
    // obrázek hranice stupně a hodnota k němu stojí napsaná vedle.
    if (host.closest('.legenda')) return null;
    return host;
  }

  function zpracuj(e) {
    var host = (zajato && zajato.isConnected) ? zajato : hostUdalosti(e);
    if (!host || !host.isConnected) { schovej(); return; }
    var cil = najdi(host, e.clientX, e.clientY);
    if (!cil) { schovej(); return; }
    var text = textCile(host, cil);
    if (!text) { schovej(); return; }
    ukazBublinu(host, cil, text, e.clientX, e.clientY);
  }

  /** Pohyb se zpracuje nejvýš jednou za snímek. Recharts throttluje
      mousemove, touchmove i pointermove úplně stejně
      (state/eventSettingsSlice.js), a je to potřeba: bez toho se při
      tažení prstem počítá nejbližší sloupec šedesátkrát za vteřinu nad
      každým grafem na obrazovce. */
  function naPohyb(e) {
    posledni = { target: e.target, clientX: e.clientX, clientY: e.clientY };
    if (ram) return;
    ram = requestAnimationFrame(function () {
      ram = 0;
      if (posledni) zpracuj(posledni);
    });
  }

  function naStisk(e) {
    // Myš si vystačí s pohybem, bublina jí naskočí při najetí.
    if (e.pointerType === 'mouse') return;
    var host = hostUdalosti(e);
    if (!host) return;
    // Zajetí ukazatele. Viz hlavička, oddíl o dotyku.
    try { host.setPointerCapture(e.pointerId); } catch (chyba) { /* starší prohlížeč */ }
    zajato = host;
    zpracuj({ target: host, clientX: e.clientX, clientY: e.clientY });
  }

  function naKonec(e) {
    if (zajato) {
      try { zajato.releasePointerCapture(e.pointerId); } catch (chyba) { /* už pustil sám */ }
      zajato = null;
    }
    // Dotyk a pero pouští bublinu se zvednutím prstu, to je jejich řeč.
    // Myš ne: ukazovátko po ťuknutí zůstává nad grafem a bublina patří
    // jemu, ne gestu. Schová se, až myš odejde (naPohyb nad cizím
    // prvkem), opustí okno (posluchač níž) nebo ťukne mimo graf, který
    // právě čte; bez té podmínky by ťuknutí do sloupce bublinu shodilo
    // a hned znovu rozsvítilo.
    if (e.pointerType !== 'mouse') { schovej(); return; }
    var host = hostUdalosti(e);
    if (!host || !mirim || mirim.host !== host) schovej();
  }

  // Jeden tabulátor na graf, šipky uvnitř. Stovky buněk hustoty nesmí
  // proměnit cestu k následujícímu ovladači ve stovky stisků Tab.
  var cteni = null;
  function pristupny(host) {
    if (!host) return;
    var obal = host.parentElement && host.parentElement.closest('.graf-host[role="img"]');
    if (obal) obal.setAttribute('role', 'group');
    host.setAttribute('tabindex', '0');
    host.setAttribute('role', 'group');
    host.setAttribute('aria-roledescription', 'chart');
    host.setAttribute('aria-description', 'Use arrow keys to explore values, Home and End to jump, Escape to close.');
  }
  function klavesou(host, index) {
    var vse = cile(host).filter(function (cil) { return textCile(host, cil).trim(); });
    if (!vse.length) { schovej(); return; }
    var cil = vse[Math.max(0, Math.min(vse.length - 1, index))];
    var r = cil.getBoundingClientRect();
    var text = textCile(host, cil);
    ukazBublinu(host, cil, text, r.left + r.width / 2, r.top);
    if (!cteni) {
      cteni = document.createElement('span');
      cteni.className = 'graf-cteni';
      cteni.setAttribute('role', 'status');
      cteni.setAttribute('aria-live', 'polite');
      cteni.setAttribute('aria-atomic', 'true');
      document.body.appendChild(cteni);
    }
    cteni.textContent = text.replace(/\n/g, '. ');
  }
  document.addEventListener('focusin', function (e) {
    var host = hostUdalosti(e);
    if (host === e.target) klavesou(host, 0);
  });
  document.addEventListener('focusout', function (e) {
    if (hostUdalosti(e)) schovej();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { schovej(); return; }
    var host = hostUdalosti(e);
    if (!host || host !== e.target || e.altKey || e.ctrlKey || e.metaKey) return;
    var vse = cile(host).filter(function (cil) { return textCile(host, cil).trim(); });
    var i = mirim && mirim.host === host ? vse.indexOf(mirim.cil) : 0;
    var krok = zpusob(host) === 'plocha' ? 7 : 1;
    if (e.key === 'Home') i = 0;
    else if (e.key === 'End') i = vse.length - 1;
    else if (e.key === 'ArrowRight') i += krok;
    else if (e.key === 'ArrowLeft') i -= krok;
    else if (e.key === 'ArrowDown') i++;
    else if (e.key === 'ArrowUp') i--;
    else return;
    e.preventDefault();
    klavesou(host, i);
  });

  document.addEventListener('pointerdown', naStisk, true);
  document.addEventListener('pointermove', naPohyb, { passive: true });
  document.addEventListener('pointerup', naKonec, true);
  document.addEventListener('pointercancel', naKonec, true);
  /* Kurzor, který opustí okno, už nad appkou žádný pointermove nepošle,
     takže by bublina visela nad posledním sloupcem navíc dokud se
     nevrátil. relatedTarget null znamená, že ukazovátko dokument
     opustilo; to je mouseleave celého okna, jen v jednotné řeči
     pointerů, kterou tu mluví celý soubor. */
  document.addEventListener('pointerout', function (e) {
    if (!e.relatedTarget) schovej();
  }, true);
  /* Rolování bublinu schová, protože leží v okně a kresba pod ní ujede.
     Jenom to musí být SKUTEČNÉ rolování: plynulé rolování (lenis) točí
     vlastní smyčku a hlásí scroll i tehdy, když se nic nepohnulo, a to
     by bublinu zhaslo hned, jak naskočí. Měří se proto, jestli se cíl
     doopravdy posunul; míň než bod je klid. Zachytává se v capture,
     protože plocha obrazovky roluje uvnitř, ne oknem. */
  var kdeBylCil = null;
  function naRolovani() {
    if (!mirim || !mirim.cil || !mirim.cil.isConnected) return;
    var r = mirim.cil.getBoundingClientRect();
    if (kdeBylCil && Math.abs(r.top - kdeBylCil.top) < 1 &&
        Math.abs(r.left - kdeBylCil.left) < 1) return;
    if (!kdeBylCil) { kdeBylCil = { top: r.top, left: r.left }; return; }
    kdeBylCil = null;
    schovej();
  }
  /* Pasivně. naRolovani() jenom měří rámeček a případně schová bublinu,
     preventDefault v něm není a být nemá, takže nemá smysl, aby na něj
     prohlížeč čekal, než rolování pustí. Bez passive musí Chromium
     u každé události rolování počkat, jestli se ji obsluha nerozhodne
     zrušit, a je to na dotykovém displeji rovnou vidět: první tah po
     grafu se rozjede až po doběhnutí obsluhy. Zachytávání zůstává,
     plocha obrazovky roluje uvnitř, ne oknem.
     Pozn.: druhý posluchač na téhle dvojici je blur, ne scroll; ten
     passive nezná a nepotřebuje. */
  window.addEventListener('scroll', naRolovani, { capture: true, passive: true });
  window.addEventListener('blur', schovej);

  // ============================================================
  // OSAZENÍ CIZÍHO PÁSU
  //
  // Pásy sloupců kreslí moduly obrazovek a ty patří agentům vlny 2.
  // Tenhle soubor jim do kresby nesahá; dodává jim dvě věci, které jdou
  // dodat zvenku, a volá se to z osad() v 05-graf.js, tedy při každém
  // překreslení pásu.
  //
  // PRVNÍ: prázdný stav. Pás, ve kterém je každá pozice prázdná, není
  // graf o samých nulách, je to graf, který nemá co kreslit. Stopy na
  // základně zůstanou (jsou to pozice stupnice), jen se ztiší a pod pás
  // přibude věta. Věta stojí ZA pásem, ne v něm: uzel v pásu je pro
  // shoda.js sloupec grafu.
  //
  // DRUHÉ: popisek osy. Kresba zná z DOM jenom procenta, protože výšky
  // dílů jsou procenta pásu a strop stupnice je zformátovaný text. Číslo
  // zná jedině ten, kdo pás kreslí, a když ho pošle čtvrtým parametrem
  // do osad(), napíše se sem prostřední dílek osy. Bez něj zůstanou nad
  // pásem jen tiché vodicí linky, protože vodicí linka bez čísla je
  // pořád rytmus, kdežto číslo bez jistoty je lež.
  // ============================================================

  var fronta = [];
  var ramOsazeni = 0;

  function osaz(host, strop) {
    if (!host) return;
    pristupny(host);
    if (typeof strop === 'number' && isFinite(strop) && strop > 0) {
      popisOsy(host, strop);
    }
    if (fronta.indexOf(host) < 0) fronta.push(host);
    if (ramOsazeni) return;
    // Až za snímek: osad() se volá dřív, než modul rozdá sloupcům třídy,
    // takže by se prázdno četlo z minulého překreslení.
    //
    // DÁVKA JE ROZDĚLENÁ NA ZÁPIS a pak měření se zápisem. Do 30. srpna
    // dělal dopln() u každého pásu obojí naráz: přepsal třídy a text
    // cifry a hned na to si vyžádal její rámeček. Prohlížeč musí před
    // každým takovým čtením dopočítat rozvržení, takže osm pásů
    // v jedné dávce stálo osm přepočtů místo jednoho. Změřeno na
    // sestavené appce v Chromiu přes Performance.LayoutCount, osm pásů
    // po dvanácti sloupcích v jedné dávce: 10 přepočtů před, 3 po.
    // Počty měření (getBoundingClientRect) se nezměnily; změnilo se,
    // kolik práce každé z nich vyvolá.
    //
    // Od vlny 17 fáze 2 píše dopln() při osmi sloupcích a míň cifru
    // nad každým sloupcem a ty se měří s mezizápisem: sousední cifra
    // je v cizích překážkách a musí být už doražená, aby druhá uhýbala
    // tam, kde skutečně stojí. Cifry leží mimo tok (grafy.css), takže
    // zápis posunu rozvržení nehne a jediné, co se tomu vrátilo, je
    // pár přepočtů navíc u velkých pásů s plnou řadou cifer.
    ramOsazeni = requestAnimationFrame(function () {
      ramOsazeni = 0;
      var vse = fronta.slice();
      fronta.length = 0;
      // 1. ZÁPIS. Třídy, uzly a texty všech pásů naráz. konCifra dává
      // od vlny 17 fáze 2 pole: při osmi sloupcích a míň stojí cifra
      // nad každým, ať se měří a usazuje celá najednou.
      var kUsazeni = [];
      vse.forEach(function (pas) {
        var cifry = dopln(pas);
        if (cifry) {
          [].slice.call(cifry).forEach(function (span) {
            kUsazeni.push({ pas: pas, span: span });
          });
        }
      });
      // 2. ČTENÍ A ZÁPIS SMÍCHANÉ, jen u cifry nad všemi sloupci.
      // Rozdělení dávky na zápis, čtení a zápis z 30. srpna platilo
      // pro jednu cifru na pás: ta visí mimo tok, takže její posun
      // rozvržení nikdy nezmění, a měřilo se tedy klidně naráz. U pole
      // cifry nad osmi sloupci se ale sousedé počítají do překážek
      // a sousedova cifra musí být už doražená, aby druhá uhýbala
      // tam, kam skutečně stojí, ne tam, kde stála neposunutá. Cifry
      // jsou pořád mimo tok, takže pořád nerozhodí rozvržení žádného
      // pásu, jen jedna měření mají o dřívější zápis víc.
      for (var i = 0; i < kUsazeni.length; i++) {
        posunCifru(kUsazeni[i].span, zmerCifru(kUsazeni[i].pas, kUsazeni[i].span));
      }
    });
  }

  /** Popisky hodnot na ose Y nad pásem sloupců, vlna 17 fáze 2.
   *
   * Pás kreslí modul obrazovky a kresba mu nesahá dovnitř (hlavička,
   * bod 2), takže strop stojí jako pseudoprvek ::before a vnitřní dílek
   * jako span v OBALU .graf, tedy sourozenec pásu: shoda.js počítá
   * jen .bars > * a sourozence pásu nevidí. Vodicí linky kreslí
   * grafy.css podkladem; tady se jen řekne, jaká čísla k nim patří.
   *
   * Jednotku nese jen strop, ne každý dílek: čtyřikrát Kč za sebou je
   * rytmus, ne informace, a strop je to jediné číslo, u kterého se
   * jednotka skutečně čte.
   */
  function popisOsy(host, strop) {
    var g = G();
    var pas = vyskaPasu(host);
    var zaklad = vyskaZakladu(host);
    var dilky = g ? g.osa(strop, 0, pas) : [];
    if (dilky.length < 2) return;
    var druh = host.getAttribute('data-druh') || '';
    var format = g.formatOsy ? g.formatOsy(druh) : cislo;

    // Střed: první popsaný dílek mezi nulou a stropem. Když osa má
    // popisky jen na nule a stropu (pás 24 bodů), stredIdx zůstane -1
    // a vnitřní span se nezobrazí; kreslit nad pásem jedno číslo,
    // které říká jen nulu, nemá smysl, základna to řekne sama.
    var stredIdx = -1;
    for (var i = 1; i < dilky.length - 1; i++) {
      if (dilky[i].popis) { stredIdx = i; break; }
    }

    // Strop jde do vlastnosti, kterou čte ::before přes content.
    var sStrop = '"' + format(strop, true) + '"';
    // Linky i popisky používají stejnou stupnici; čtvrtiny by u 90k lhaly.
    if (host.classList.contains('bars') && !host.closest('.s-report')) {
      var linky = dilky.filter(function (d) { return d.podil > 0 && d.podil < 100; });
      host.style.backgroundImage = linky.map(function () { return 'linear-gradient(var(--graf-vodic), var(--graf-vodic))'; }).join(', ') || 'none';
      host.style.backgroundPosition = linky.map(function (d) { return '0 ' + ((1 - d.podil / 100) * (pas - zaklad)).toFixed(1) + 'px'; }).join(', ');
    }
    if (host.style.getPropertyValue('--graf-osa-stred') !== sStrop) {
      host.style.setProperty('--graf-osa-stred', sStrop);
    }

    // Vnitřní dílek jako span v obalu. Pseudoprvek ::before už nese
    // strop a druhý popis neumí; span v pásu by se počítal jako sloupec
    // (shoda.js, .bars > *), takže zbývá sourozenec pásu v obalu,
    // tedy místo, kde leží .strop i .ref.
    var obal = host.closest ? (host.closest('.graf') || host.parentElement) : null;
    if (!obal || obal === host) return;
    var span = obal.querySelector('.graf-osa-vnitrni');
    if (stredIdx < 1) {
      if (span) span.parentNode.removeChild(span);
      return;
    }
    if (!span) {
      span = document.createElement('span');
      span.className = 'graf-osa-vnitrni';
      // Na konec obalu: strop a ryska stojí v pořadí za pásem a nový
      // uzel patří za ně, aby nic nepředsadil.
      obal.appendChild(span);
    }
    var sVnitrni = format(dilky[stredIdx].hodnota, false);
    if (span.textContent !== sVnitrni) span.textContent = sVnitrni;
    // Výška v bodech od základny, měřeno na střed písma linky: osa
    // 50 000 s krokem 20 000 má prostřední popsaný dílek na 40
    // procentech plochy dat, tedy při pas 74 a zaklad 20 je to 21,6
    // bodu nad základnou. CSS si přičte vlastní zaklad a středí.
    var vyskaPx = (dilky[stredIdx].podil / 100 * (pas - zaklad)).toFixed(1) + 'px';
    if (span.style.getPropertyValue('--graf-osa-stred-vnitrni-vyska') !== vyskaPx) {
      span.style.setProperty('--graf-osa-stred-vnitrni-vyska', vyskaPx);
    }
  }

  /** Výška pásu v bodech. Pás ji nese ve vlastnosti --graf-pas, kterou
      píše grafy.css; číst ji z computed style je jediné poctivé řešení,
      protože modul žádné číslo neposílá a kresba si rozměry brát smí
      jen z tokenů (hlavička, bod 1). */
  function vyskaPasu(host) {
    var st = getComputedStyle(host);
    var v = parseFloat(st.getPropertyValue('--graf-pas'));
    if (isFinite(v) && v > 0) return v;
    // Pás, který token nemá (GitHub okno mimo .graf obal), se ptá své
    // skutečné výšky. To není dotaz na šířku okna: výška pásu je věc
    // dat, ne plochy.
    var r = host.getBoundingClientRect();
    return (r.height > 0) ? r.height : 74;
  }

  /** Poloha základny pásu v bodech, z tokenu --graf-zaklad. Spark ji
      nemá a základna stojí na nule; Report ji má 12, Cash 20. */
  function vyskaZakladu(host) {
    var st = getComputedStyle(host);
    var v = parseFloat(st.getPropertyValue('--graf-zaklad'));
    return (isFinite(v) && v >= 0) ? v : 0;
  }

  /**
   * Hodnota nad hlavou NEJVYŠŠÍHO sloupce, vlna 8 (docs/27-vlna8.md,
   * oddíl 8). Týž záměr jako kon-cifra u čáry: pás má bez ťuknutí říct
   * jedno konkrétní číslo a tím je vrchol roku. Sloupce kreslí moduly,
   * kresba do nich jen doplňuje, takže tohle běží v osaz(), kterým
   * projde každé překreslení každého pásu v appce.
   *
   * Vlna 17, fáze 2: při osmi sloupcích a míň dostane cifru KAŽDÝ
   * sloupec, ne jen vítěz (ECharts label, D3 bar annotation). Pás
   * šestadvaceti týdnů má na pozici 26,4 bodu a tam se vedle sebe
   * dvě čísla nesvedou, takže nad osmi sloupci se vrací staré pravidlo,
   * tedy maximum a poslední. Poslední v pořadí zůstává: je to dnešek,
   * tedy ta hodnota, kvůli které se na graf většinou kouká.
   *
   * Výška se čte z INLINE stylů, ne z měření: díly rostou přechodem
   * (pohyb.css) a měřené výšky by závodily s animací, takže nejvyšší
   * sloupec by se při prvním náběhu určil špatně. Hodnotu nese titulek
   * ve tvaru "jméno, hodnota"; píše se jen tam, kde za poslední čárkou
   * stojí jediný segment s číslicí. Tam, kde jich je víc (řada týdnů
   * GitHubu), by volba hádala, a graf, který hádá, raději mlčí.
   *
   * DVĚ VĚCI, KTERÉ SE SEM DODĚLALY PODLE MĚŘENÍ, obojí na plachtě Year
   * and forecast, kde má pás 234 bodů a pozice 14:
   *
   * 1. VÍTĚZ, KTERÝ UŽ SVOJE ČÍSLO MÁ, druhé nedostane. Cash píše na
   *    měsíc, ve kterém se stojí, vlastní číslo (.cif, 20-penize.js) a
   *    tenhle měsíc je v pásu vždycky poslední. Když je zrovna nejlepší
   *    z roku, ležely obě cifry na sobě: obě mimo tok, obě u téže hrany
   *    sloupce. Změřeno jako překryv rámečků, ne odhadnuto.
   *
   * 2. VODOROVNÉ DORAŽENÍ DO PÁSU. Cifra visí na středu pozice, ale
   *    "1,250,000 Kč" má 74,89 bodu proti čtrnácti, které má pozice, tak
   *    přetéká na obě strany. U krajních dvou pozic to dorovná grafy.css
   *    (pravidlo o krajním popisku), u DRUHÉ a PŘEDPOSLEDNÍ ale ne
   *    a text přetekl přes hranu plochy o 10,45 bodu, kde ho plocha
   *    ořízla. Šířku textu zná jedině prohlížeč, takže se musí změřit;
   *    CSS na to nemá čím. Posun jde do vlastnosti --posun, kterou si
   *    grafy.css přičte k vlastnímu vystředění.
   */
  function konCifra(pas, bezDat) {
    if (!pas.classList.contains('bars')) return null;

    var deti = [].slice.call(pas.children);
    var vsichni = deti.length > 0 && deti.length <= 8;

    var vitez = null, nejVyska = 0;
    if (!bezDat) {
      deti.forEach(function (sloupec) {
        // Dvojdílné sloupce se sčítají: oba díly jdou proti témuž stropu,
        // takže součet je ta hodnota, kterou stupnice měří.
        var vyska = 0;
        [].slice.call(sloupec.querySelectorAll('i')).forEach(function (dil) {
          var p = parseFloat(dil.style.height);
          if (isFinite(p)) vyska += p;
        });
        if (vyska > nejVyska) { nejVyska = vyska; vitez = sloupec; }
      });
      if (nejVyska < 1) vitez = null;
    }
    // Viz bod 1 v hlavičce: kdo už svoje číslo má, druhé nedostane.
    if (vitez) {
      var vlastni = vitez.querySelector('.cif');
      if (vlastni && vlastni.textContent) vitez = null;
    }

    // CIFRA NAD KAŽDÝM SLOUPCEM při osmi a míň. Hodnota stojí v titulku
    // za poslední čárkou; titulek s víc číslicovými segmenty (min na
    // GitHubu) se nepíše, protože volba by hádala. Kdo má vlastní .cif,
    // ji použije a druhou nedostane: dvě čísla na jednom sloupci jsou
    // horší než jedno.
    var merit = [];
    if (vsichni && !bezDat) {
      deti.forEach(function (sloupec) {
        var hodnota = hodnotaTitulku(sloupec);
        var vlastniCif = sloupec.querySelector('.cif');
        if (!hodnota || (vlastniCif && vlastniCif.textContent)) return;
        merit.push({ sloupec: sloupec, hodnota: hodnota });
      });
      // Vítěz mezi nimi nedostane druhou cifru, dostává svou z této
      // dávky; kon-cifra samostatná by stála na stejném místě.
      if (vitez && merit.length) {
        for (var m = 0; m < merit.length; m++) {
          if (merit[m].sloupec === vitez) { vitez = null; break; }
        }
      }
    }

    // Cizí cifry pryč, vítězova zůstává i s uzlem. Přestavět uzel
    // pokaždé by znovu pustilo náběh z grafy.css a pás by při každém
    // překreslení blikl.
    var stara = pas.querySelectorAll('.bar > .kon-cifra');
    for (var s = 0; s < stara.length; s++) {
      if (!vitez || stara[s].parentNode !== vitez) {
        if (stara[s].parentNode) stara[s].parentNode.removeChild(stara[s]);
      }
    }

    var span = null;
    if (vitez) {
      span = umistiKonCifru(vitez, hodnotaTitulku(vitez));
    }
    // Dávka cifry nad všemi sloupci. Měří se taky v osaz(), tedy
    // celá najednou, protože jinak by si čísla stála navzájem v cestě
    // a nepřišlo by se na to, dokud by se pás nezměřil.
    var davka = [];
    merit.forEach(function (zadost) {
      var jeden = umistiKonCifru(zadost.sloupec, zadost.hodnota);
      if (jeden) davka.push(jeden);
    });
    if (span) davka.push(span);
    return davka.length ? davka : null;
  }

  /** Hodnota z titulku sloupce. Titulek je "jméno, hodnota" a píše se
      jen tehdy, když za poslední čárkou stojí jediný segment s číslicí;
      tam, kde jich je víc (week of Jul 12, 3 commits, mine 2), by volba
      hádala a graf, který hádá, raději mlčí. */
  function hodnotaTitulku(sloupec) {
    var t = sloupec.title || '';
    var carka = t.indexOf(', ');
    if (carka < 0) return '';
    var hodnota = t.slice(carka + 2);
    if (hodnota.indexOf(', ') >= 0 || !/\d/.test(hodnota)) return '';
    return hodnota;
  }

  /** Postaví nebo vrátí cifru nad sloupcem a zapíše do ní hodnotu.
      Vrací uzel nebo null, když sloupec žádnou hodnotu nemá. */
  function umistiKonCifru(sloupec, hodnota) {
    if (!hodnota) return null;
    var span = sloupec.querySelector('.kon-cifra');
    if (!span) {
      span = document.createElement('span');
      span.className = 'kon-cifra';
      // Až na konec sloupce: moduly sahají na děti indexem (duo, pop),
      // uzel vložený dopředu by jim posunul pořadí.
      sloupec.appendChild(span);
    }
    if (span.textContent !== hodnota) span.textContent = hodnota;
    // Starý posun musí pryč, jinak by se za chvíli měřila cifra už
    // jednou doražená a posuny by se sčítaly, dokud by cifra neodešla
    // z opačné strany. Patří k zápisu, tedy sem, ne k měření.
    span.style.removeProperty('--posun');
    return span;
  }

  /**
   * Vodorovné usazení cifry v pásu, ČTECÍ půlka. Vrací posun v bodech,
   * nebo null, když se cifra nemá kam vejít. Nezapisuje ani jednou:
   * zápis dělá posunCifru() níž, až se změří celá dávka pásů.
   *
   * Tři kroky a všechny tři vzešly z měření na plachtě Year and
   * forecast (pás 234 bodů, pozice 14, cifra "1,250,000 Kč" 74,89):
   *
   * 1. UHNOUT CIZÍMU ČÍSLU. Cash píše vlastní číslo měsíci, na kterém
   *    se stojí (.cif), a ten je v pásu poslední. Obě čísla visí ve
   *    stejné výšce, takže se u pravého konce pásu potkají i tehdy, když
   *    každé patří jinému sloupci: změřeno jako sedm bodů překryvu pro
   *    vítěze na desáté pozici z dvanácti.
   * 2. DORAZIT DO PÁSU. Cifra visí na středu pozice, ale na pozici se
   *    nevejde, tak přetéká na obě strany. U krajních dvou pozic to
   *    dorovná grafy.css, u druhé a předposlední ne a text přetekl přes
   *    hranu plochy o 10,45 bodu, kde ho plocha ořízla.
   * 3. ZKONTROLOVAT ZNOVU. Doražení do pásu umí cifru vrátit zpátky na
   *    cizí číslo. Když se to stane, není kam uhnout.
   *
   * Posun se zaokrouhluje OD překážky, ne na nejbližší desetinu:
   * desetina zaokrouhlená dovnitř nechala cifru viset 0,05 bodu za
   * hranou pásu, a to je pořád přetečení, jen malé.
   */
  function zmerCifru(pas, span) {
    // Vzduch mezi dvěma čísly, aby se četla jako dvě.
    var MEZERA = 6;
    if (!span.isConnected) return null;
    var rp = pas.getBoundingClientRect();
    var rs = span.getBoundingClientRect();
    if (!rp.width || !rs.width) return 0;

    var levy = rs.left, pravy = rs.right, posun = 0;
    function uhni(o) { posun += o; levy += o; pravy += o; }
    function sedi(rc) {
      return levy < rc.right && rc.left < pravy &&
             rs.top < rc.bottom && rc.top < rs.bottom;
    }

    var cizi = [];
    // Překážkou je vlastní .cif modulu i kon-cifra sousedního sloupce:
    // od vlny 17 fáze 2 stojí cifra nad každým z osmi sloupců a míň,
    // takže se sousedé potkávají i tam, kde dřív stála jen jedna.
    [].slice.call(pas.querySelectorAll('.bar > .cif, .bar > .kon-cifra')).forEach(function (c) {
      if (!c.textContent || c === span) return;
      var rc = c.getBoundingClientRect();
      if (rc.width) cizi.push(rc);
    });

    cizi.forEach(function (rc) {
      if (!sedi(rc)) return;
      // Na tu stranu, kde je to od cizího čísla blíž ven.
      var doleva = rc.left - MEZERA - pravy;
      var doprava = rc.right + MEZERA - levy;
      uhni(Math.abs(doleva) <= Math.abs(doprava)
        ? Math.floor(doleva * 10) / 10 : Math.ceil(doprava * 10) / 10);
    });

    if (levy < rp.left) uhni(Math.ceil((rp.left - levy) * 10) / 10);
    else if (pravy > rp.right) uhni(Math.floor((rp.right - pravy) * 10) / 10);

    for (var i = 0; i < cizi.length; i++) if (sedi(cizi[i])) return null;
    return posun;
  }

  /** ZÁPISOVÁ půlka usazení cifry nad sloupcem. Bere, co změřilo
      zmerCifru(), a nic nečte.

      Jméno je posunCifru, ne usadCifru, a je to schválně: usadCifru()
      níž v tomhle souboru už existuje a usazuje koncový popisek kresby
      podle getBBox(). Obě funkce jsou v jedné uzávěře, takže by druhá
      deklarace tu první tiše přebila. Stálo to jedno kolo měření: cifra
      se změřila správně (posun -30,9 bodu), zápis odešel do popisku
      kresby, ten spadl na getBBox() do vlastního try a cifra zůstala
      přetečená o 30,84 bodu přes hranu pásu. */
  function posunCifru(span, posun) {
    // Když se cifra nemá kam vejít, mlčí se: dvě čísla přes sebe jsou
    // horší než jedno číslo míň.
    if (posun === null) {
      if (span.parentNode) span.parentNode.removeChild(span);
      return;
    }
    if (posun) span.style.setProperty('--posun', posun + 'px');
  }

  function dopln(pas) {
    if (!pas || !pas.isConnected) return null;
    var deti = [].slice.call(pas.children);
    var bezDat = deti.length > 0 && deti.every(function (d) {
      return d.classList && d.classList.contains('pusto');
    });
    pas.classList.toggle('bez-dat', bezDat);
    var cifry = konCifra(pas, bezDat);
    var rodic = pas.parentElement;
    if (!rodic) return cifry;
    var veta = null;
    for (var i = 0; i < rodic.children.length; i++) {
      if (rodic.children[i].classList.contains('graf-prazdno')) { veta = rodic.children[i]; break; }
    }
    if (!bezDat) { if (veta) veta.parentNode.removeChild(veta); return cifry; }
    var text = pas.getAttribute('data-prazdno') || 'Nothing to show yet';
    if (!veta) {
      veta = document.createElement('p');
      veta.className = 'graf-prazdno';
      // Za pás, ne do něj. Když má pás sourozence (popisek stropu,
      // rysku), postaví se věta až za všechny, tedy pod kresbu.
      rodic.appendChild(veta);
    }
    if (veta.textContent !== text) veta.textContent = text;
    return cifry;
  }

  // ============================================================
  // VLASTNÍ KRESBA
  //
  // Devět typů, které appka neměla: čára, plocha, jiskra, prstenec
  // a hustota. Všechny kreslí do SVG s rozměrem v bodech a všechny
  // rozdávají svým cílům data-bublina, takže je bublina obslouží beze
  // změny.
  //
  // Volá se to z modulu obrazovky: kresba.cara(host, { ... }). Host se
  // vyprázdní a kresba se do něj postaví celá znovu; překreslit graf
  // po řádcích má smysl u pásu, kde se mění výška dílu a CSS ji dojede,
  // ale ne u čáry, kde se mění celá cesta.
  // ============================================================

  /** Prázdný stav. Není to nula: řada samých nul se kreslí stopami na
      základně (05-graf.js, STOPA), kdežto tohle je stav "nemám co
      kreslit". Graf o dvanácti nulách by tvrdil, že se dvanáct nul
      změřilo, a to je nepravda o datech, ne o kresbě.

      Vlna 17, fáze 2: věta dostává ILUSTRATIVNÍ STOPU, tedy dvě
      tři vodorovné ryty jako nedokončenou osu. Jednotný tvar pro
      všechny kresby (ECharts empty state, jen v naší řeči rytin):
      stejná značka říká tutéž věc u čáry, prstence i pásu, takže
      prázdno není hádanka, kterou kresba zrovna kreslí. Kresba je
      z písma jako ASCII_SCHODY v 40-obchod.js, ale kratší, protože
      věta pod ní nese smysl, kresba jen tvar. */
  function prazdno(host, text) {
    // Hostitel se VYPRÁZDNÍ, teprve pak se hláška postaví. Naměřeno na
    // Runway na 402: čtyři návštěvy obrazovky bez znovunačtení daly
    // čtyři odstavce, graf vyrostl 42,8 na 85,6 na 128,3 na 171,1 bodu
    // a 66 na 264 znaků, protože jediný volající mimo tenhle soubor
    // (60-vyhled.js, kresliSloupce) volá prázdný stav rovnou, tedy
    // bez vyprázdnění, které si cara(), jiskra() a spol. dělají samy.
    // Dvojí vyprázdnění nic nestojí, chybějící posunulo všechno pod
    // grafem o 42,8 bodu na každou návštěvu.
    if (!host) return null;
    host.textContent = '';
    var box = document.createElement('div');
    box.className = 'graf-prazdno-box';
    var stopa = document.createElement('pre');
    stopa.className = 'ascii';
    stopa.setAttribute('aria-hidden', 'true');
    // Dvě patky a jedna vodorovná rýha: osa, na které nic nestojí.
    // <em> je jediná věc kresby, co smí mít plnou tuš (etalon.css).
    // Piše se innerHTML, ale z vlastní konstanty: nic od uživatele
    // ani z dat sem nepřijde.
    stopa.innerHTML = '  |<em>__</em>\n  |\n__|';
    box.appendChild(stopa);
    var p = document.createElement('p');
    p.className = 'graf-prazdno';
    p.textContent = text || 'Nothing to show yet';
    box.appendChild(p);
    host.appendChild(box);
    return p;
  }

  /** Souvislé úseky řady, tedy kusy mezi dírami. Prázdná hodnota řadu
      PŘERUŠÍ, nespojí se přes ni: Recharts to má v Line jako connectNulls
      s výchozím false a je to poctivější než vést čáru přes měsíc,
      o kterém se nic neví. */
  function usekyRady(body) {
    var useky = [], kus = [];
    body.forEach(function (b) {
      if (b.y === null) { if (kus.length) { useky.push(kus); kus = []; } return; }
      kus.push(b);
    });
    if (kus.length) useky.push(kus);
    return useky;
  }

  /** Jeden úsek lomeně, tedy tak, jak umí SVG přímo. */
  function usekLomy(usek) {
    return usek.map(function (b, i) {
      return (i ? 'L' : 'M') + des(b.x) + ' ' + des(b.y);
    }).join(' ');
  }

  /** Tečny monotone kubiky podle Fritsche a Carlsona (1980); táž
      anatomie stojí v d3 curveMonotoneX a v Rechartu monotone. Tečna
      se vezme jako průměr sousedních spádů a když by křivka přeskočila
      mezilehlou hodnotu, zmenší se, dokud nepřeskočit přestane. Výsledek
      je křivka hladká a přesto NIKDY nevystoupá nad nejvyšší ani pod
      nejnižší naměřený bod, což je u dat jediná přijatelná hladkost:
      graf, který kreslí víc, než bylo změřeno, lže.
      Originál: F. N. Fritsch a R. E. Carlson, SIAM J. Num. Anal. 1980. */
  function teckyMonotonu(usek) {
    var n = usek.length;
    var d = new Array(n - 1), m = new Array(n);
    for (var i = 0; i < n - 1; i++) {
      var dx = usek[i + 1].x - usek[i].x;
      d[i] = dx ? (usek[i + 1].y - usek[i].y) / dx : 0;
    }
    m[0] = d[0];
    m[n - 1] = d[n - 2];
    for (var j = 1; j < n - 1; j++) {
      // Změna znaménka spádu znamená vrchol; tečna nula ho drží rovnou,
      // průměr by kolem něj dělal vlnku.
      m[j] = (d[j - 1] * d[j] <= 0) ? 0 : (d[j - 1] + d[j]) / 2;
    }
    for (var k = 0; k < n - 1; k++) {
      if (!d[k]) { m[k] = 0; m[k + 1] = 0; continue; }
      var a = m[k] / d[k], b = m[k + 1] / d[k];
      var s = a * a + b * b;
      if (s > 9) {
        var t = 3 / Math.sqrt(s);
        m[k] = t * a * d[k];
        m[k + 1] = t * b * d[k];
      }
    }
    return m;
  }

  /** Jeden úsek hladce: krychlové Beziery s řídicími body v třetině
      rozteče a ve výšce dané tečnou. Dva body se krčí lomeně, křivka
      mezi dvěma měřeními není žádná. */
  function usekHladky(usek) {
    if (usek.length < 3) return usekLomy(usek);
    var m = teckyMonotonu(usek);
    var s = 'M' + des(usek[0].x) + ' ' + des(usek[0].y);
    for (var i = 1; i < usek.length; i++) {
      var dx = (usek[i].x - usek[i - 1].x) / 3;
      s += ' C' + des(usek[i - 1].x + dx) + ' ' + des(usek[i - 1].y + m[i - 1] * dx) +
        ' ' + des(usek[i].x - dx) + ' ' + des(usek[i].y - m[i] * dx) +
        ' ' + des(usek[i].x) + ' ' + des(usek[i].y);
    }
    return s;
  }

  /** Cesta čáry. hladko je volba řady (rada.hladko), ne default: lomená
      čára ukazuje přesně ta místa, kde se měřilo, a kresba o tom
      nerozhoduje sama. */
  function cestaCary(body, hladko) {
    return usekyRady(body).map(hladko ? usekHladky : usekLomy).join(' ');
  }

  /** Cesta plochy pod čárou. Každý souvislý úsek se uzavře na dně, tedy
      na základně stupnice, ne na dně komponenty: pod základnou leží
      popisky a plocha do nich nepatří. Horní hrana je tatáž křivka jako
      čára nad ní (stejný spoj, jen s M přepsaným na L), jinak by plocha
      podebírala čáru o půl bodu a na hladkém oblouku by to bylo vidět. */
  function cestaPlochy(body, dno, hladko) {
    return usekyRady(body).filter(function (u) { return u.length > 1; })
      .map(function (usek) {
        var prvni = usek[0], posl = usek[usek.length - 1];
        var horni = (hladko ? usekHladky(usek) : usekLomy(usek)).replace(/^M/, 'L');
        return 'M' + des(prvni.x) + ' ' + des(dno) + ' ' + horni +
          ' L' + des(posl.x) + ' ' + des(dno) + ' Z';
      }).join(' ');
  }

  /** Délka cesty do vlastnosti --delka. Čára se kreslí zleva doprava
      přes stroke-dashoffset a k tomu se musí vědět, jak je dlouhá;
      spočítat to umí jedině prohlížeč a jedině nad cestou, která už
      v dokumentu je. Recharts počítá totéž (useAnimatedLineLength jede
      z totalLength). Když se to nepovede, --delka zůstane nenastavená
      a CSS spadne na none, tedy čára stojí celá hned. */
  function delkyCest(svg) {
    var cesty = svg.querySelectorAll('path.cara');
    for (var i = 0; i < cesty.length; i++) {
      try {
        var d = cesty[i].getTotalLength();
        if (d > 0) cesty[i].style.setProperty('--delka', Math.ceil(d));
      } catch (chyba) { /* prohlížeč bez getTotalLength */ }
    }
  }

  /** Svislý přechod pod čáru. Recharts to dělá stejně, tedy defs
      a linearGradient s dvěma zarážkami (Area s fill url(#id)); barvu
      drží CSS přes stop-color, aby se v Noci nemíchala ručně.

      ZARÁŽKY JSOU ČTYŘI, ne dvě (doladění slíbené v docs/27-vlna8.md,
      oddíl 8). Dvě zarážky znamenají LINEÁRNÍ pokles krytí, a lineární
      pokles má na pásu vysokém 200 bodů pořád ještě 0,05 krytí uprostřed
      plochy, tedy polovinu toho, co má hned pod čárou. Plocha tím dole
      končí viditelnou hranou proti papíru místo aby se rozplynula.
      Zarážky ve 30 a 60 procentech vedou krytí po křivce, která spadne
      dřív: 0,10 az 0,042 az 0,013 az 0. Hodnoty drží CSS, tady se jen
      říká, na kterých procentech pásu stojí. */
  function prechod(trida) {
    var id = noveId('prech');
    var defs = tvor('defs');
    var lg = tvor('linearGradient', trida);
    atr(lg, { id: id, x1: '0', y1: '0', x2: '0', y2: '1' });
    [['zac', '0%'], ['s1', '30%'], ['s2', '60%'], ['kon', '100%']]
      .forEach(function (z) {
        var stop = tvor('stop', z[0]);
        atr(stop, { offset: z[1] });
        lg.appendChild(stop);
      });
    defs.appendChild(lg);
    return { defs: defs, id: id };
  }

  /**
   * USAZENÍ KONCOVÉ HODNOTY, aby neležela v tuši čáry.
   *
   * Volá se AZ po vložení kresby do dokumentu: šířku textu zná jedině
   * prohlížeč a getBBox nad odpojeným SVG vrací nuly.
   *
   * Kudy čára v pruhu pod popiskem vede, se čte z BODŮ řad, ne
   * vzorkováním cesty. Monotónní kubika ani lomená čára nevyjede
   * v úseku nad krajní hodnoty toho úseku, takže minimum z bodů
   * v pruhu, doplněné o krajní body úseku, který do pruhu vede, je
   * poctivá horní mez, a stojí to nula volání getPointAtLength.
   *
   * PROČ TO VZNIKLO, změřeno na sestavené appce nad obrazovkou Forecast:
   * mezi rámečkem popisku a osou čáry zbývalo 0,41 bodu na šířce 320,
   * 0,94 na 375 a 1,37 na 402. Čára je dva body tlustá, tedy jeden bod
   * na každou stranu od osy, takže na 320 i na 375 prokreslila tuš do
   * popisku. Předpověď zůstatku končí u nuly, tedy u dna, a popisek
   * "0 Kč" na tom dně seděl přesně tam, kudy obě čáry doklesávají.
   */
  function usadCifru(text, tela, koncovy, vyskaDat) {
    // Bod je půlka nejtlustší čáry, tři body je vzduch kolem písma.
    var MEZERA = 4;
    var bb;
    try { bb = text.getBBox(); } catch (chyba) { return; }
    if (!bb || !bb.width) return;

    var levy = bb.x, pravy = bb.x + bb.width, strop = null;
    function niz(y) { strop = (strop === null) ? y : Math.min(strop, y); }
    tela.forEach(function (body) {
      body.forEach(function (b, i) {
        if (b.y === null) return;
        if (b.x >= levy && b.x <= pravy) niz(b.y);
        // Úsek, který do pruhu teprve vede, drží čáru nad jeho levým
        // krajem: bod před pruhem leží u strmého klesání klidně o půl
        // pásu výš než první bod v pruhu.
        var dalsi = body[i + 1];
        if (dalsi && dalsi.y !== null && b.x < levy && dalsi.x > levy) {
          niz(b.y); niz(dalsi.y);
        }
      });
    });
    if (strop === null) return;

    var y = parseFloat(text.getAttribute('y'));
    if (!isFinite(y)) return;
    var dno = bb.y + bb.height;
    var posun = dno - (strop - MEZERA);
    if (posun <= 0) return;

    // Nahoru, dokud se popisek vejde do kresby. Když se nevejde, jde
    // pod koncový bod: tam leží plocha o krytí 0,10, přes kterou se
    // tuš 2 přečte, kdežto přes čáru ne.
    if (bb.y - posun >= 0) { text.setAttribute('y', des(y - posun)); return; }
    var dolu = koncovy.y + MEZERA - bb.y;
    text.setAttribute('y', des(Math.min(y + dolu, vyskaDat - (dno - y))));
  }

  /**
   * ČÁRA A PLOCHA
   *
   * @param host prvek, do kterého se kreslí. Vyprázdní se.
   * @param o    {
   *   rady:    [{ jmeno, hodnoty: [], plocha, carkovana, tuz, hladko }]
   *            hladko přepne řadu na monotone kubiku; je to volba, ne
   *            default, protože lomená čára ukazuje, kde se měřilo
   *   popisky: [] popisky pod osou (měsíc, datum), jeden na hodnotu.
   *            Volitelné: bez nich zůstane jen stupnice a žádná časová
   *            osa, protože linka bez data by byla rytmus beze smyslu
   *   strop:   horní hrana stupnice. Když chybí, spočítá se ze všech řad.
   *   mez:     hodnota, která se do stupnice musí vejít (odtok na Runwayi)
   *   format:  fn(hodnota) -> text pro osu i pro bublinu
   *   popis:   věta pro odečítač
   *   prazdno: věta pro prázdný stav
   *   legenda: false vypne legendu i u dvou řad
   * }
   */
  function cara(host, o) {
    if (!host) return null;
    o = o || {};
    var g = G();
    var rady = (o.rady || []).filter(function (r) { return r && Array.isArray(r.hodnoty); });
    var vsechny = [];
    rady.forEach(function (r) { vsechny = vsechny.concat(r.hodnoty); });

    host.textContent = '';
    host.classList.add('graf-host');
    if (!rady.length || !g || g.prazdno(vsechny)) {
      prazdno(host, o.prazdno);
      return null;
    }

    var r = rozmer(host, o);
    var vyskaDat = Math.max(8, r.pas - r.zaklad);
    var strop = (o.strop > 0) ? o.strop : g.stupnice(vsechny, o.mez).strop;
    // Formát řady (jedna hodnota, do bubliny i koncové cifry) a formát
    // osy (hodnota plus příznak posledního dílku, který nese jednotku).
    // Vlna 17 fáze 2: moduly dosud posílají formátory na jeden parametr
    // a ty jednotku do osy nedají, takže se osa ptá druhu řady sama
    // přes data-druh hostitele a jednotkový formát si složí tady.
    var format = (typeof o.format === 'function') ? o.format : cislo;
    var druh = host.getAttribute('data-druh') || o.druh || '';
    var formatOsyRadku = (druh && g.formatOsy)
      ? g.formatOsy(druh) : function (x) { return format(x); };
    var popisky = Array.isArray(o.popisky) ? o.popisky : [];
    var pocet = rady[0].hodnoty.length;
    // Ob kolika dnech stojí popisek, se počítá jednou: stejný krok řídí
    // popisky pod grafem i svislé linky času nad nimi.
    var krokCasu = popisky.length ? g.krokPopisku(pocet, 45) : 0;

    var s = tvor('svg', 'kresba cara');
    atr(s, {
      width: r.sirka, height: r.pas,
      viewBox: '0 0 ' + r.sirka + ' ' + r.pas,
      role: 'img'
    });
    if (o.popis) s.setAttribute('aria-label', o.popis);

    // 1. TICHÉ VODICÍ LINKY A OSA. ECharts kreslí splitLine pod daty
    //    a D3 ticky na hezkých krocích; tady se děje obojí z dílků,
    //    které počítá 05-graf.js (osa). Popisek nese každý popsaný
    //    dílek, jednotku jen poslední: 0, 25k, 50k, 75k, 100k je osa,
    //    0, 25k Kč, 50k Kč by byl rytmus.
    var dilky = g.osa(strop, 0, vyskaDat);
    var mrez = tvor('g', 'mrez');
    dilky.forEach(function (d, i) {
      var y = vyskaDat - d.podil / 100 * vyskaDat;
      var l = tvor('line', i === 0 ? 'zaklad' : 'vodic');
      atr(l, { x1: 0, y1: des(y), x2: r.sirka, y2: des(y) });
      mrez.appendChild(l);
      if (d.popis) {
        var t = tvor('text', 'dilek' + (i === dilky.length - 1 ? ' jednotka' : ''));
        atr(t, { x: 0, y: des(Math.max(8, y - 3)) });
        t.textContent = formatOsyRadku(d.hodnota, i === dilky.length - 1);
        mrez.appendChild(t);
      }
    });
    s.appendChild(mrez);

    // 2. TĚLA ŘAD, všechna předem: časová osa pod nimi potřebuje x první
    //    řady dřív, než se kreslí čáry.
    var tela = rady.map(function (rada) {
      return g.radaBodu(rada.hodnoty, { sirka: r.sirka, vyska: vyskaDat, strop: strop });
    });

    // 3. ČASOVÁ OSA ZA DATY. Tiché svislé linky v barvě divider přesně na
    //    popsaných dnech, kladené PŘED čáry, takže pod nimi: říkají rytmus
    //    času, nesmí řežou data. Krajní dva dny linky nedostávají, protože
    //    kopírují hranu kresby, kterou oko zná i bez nich.
    if (krokCasu && pocet > 2) {
      var casova = tvor('g', 'casova');
      tela[0].forEach(function (b, i) {
        if (i % krokCasu !== 0 || i === 0 || i === pocet - 1 || !popisky[i]) return;
        var l = tvor('line', 'cas-vodic');
        atr(l, { x1: des(b.x), y1: 0, x2: des(b.x), y2: des(vyskaDat) });
        casova.appendChild(l);
      });
      if (casova.childNodes.length) s.appendChild(casova);
    }

    // 4. PLOCHA POD ČÁROU A ČÁRA SAMOTNÁ. Plocha jde první, aby ležela
    //    pod čárou a ne přes ni.
    rady.forEach(function (rada, k) {
      var body = tela[k];
      var trida = 'rada r' + k + (rada.tuz ? ' ' + rada.tuz : '');
      var hladko = !!rada.hladko;
      if (rada.plocha) {
        var p = prechod(trida);
        s.appendChild(p.defs);
        var pl = tvor('path', trida + ' vypln');
        atr(pl, { d: cestaPlochy(body, vyskaDat, hladko), fill: 'url(#' + p.id + ')' });
        s.appendChild(pl);
      }
      var c = tvor('path', trida + ' cara' + (rada.carkovana ? ' carkovana' : ''));
      atr(c, { d: cestaCary(body, hladko) });
      s.appendChild(c);
    });

    // 4b. HODNOTA U POSLEDNÍHO BODU PRVNÍ PLOCHÉ ŘADY, vlna 8
    //     (docs/27-vlna8.md, oddíl 8). Graf má bez ťuknutí říct aspoň
    //     jedno konkrétní číslo a tím přirozeným je konec řady, která
    //     nese plochu, tedy na Runwayi zůstatek napříště. Kotva end a x
    //     nejvýš 8 bodů od pravé hrany SVG: číslo tak končí uvnitř
    //     kresby i když bod leží na samotném kraji. Y se stejně chrání
    //     proti horní hraně, kdyby řada končila vysoko.
    var plochova = -1;
    var cifraKon = null, koncovy = null;
    rady.forEach(function (rada, k) {
      if (plochova < 0 && rada.plocha) plochova = k;
    });
    if (plochova >= 0) {
      tela[plochova].forEach(function (b) {
        if (b.y !== null && b.hodnota !== null && b.hodnota !== undefined) koncovy = b;
      });
      if (koncovy) {
        cifraKon = tvor('text', 'kon-cifra');
        atr(cifraKon, {
          x: des(Math.min(koncovy.x, r.sirka - 8)),
          y: des(Math.max(9, koncovy.y - 7)),
          'text-anchor': 'end'
        });
        cifraKon.textContent = format(koncovy.hodnota);
        s.appendChild(cifraKon);
      }
    }

    // 5. POPISKY POD OSOU. Ob kolikátý, to počítá 05-graf.js z šířky
    //    kresby a šířky popisku; krajní dva se zarovnají k hraně, jinak
    //    by je plocha uřízla. Táž oprava, jakou má pás v grafy.css.
    if (popisky.length && r.zaklad > 0) {
      tela[0].forEach(function (b, i) {
        if (i % krokCasu !== 0 || !popisky[i]) return;
        var t = tvor('text', 'popisek');
        var x = b.x, kotva = 'middle';
        if (i === 0) { x = 0; kotva = 'start'; }
        if (i === pocet - 1) { x = r.sirka; kotva = 'end'; }
        atr(t, { x: des(x), y: r.pas - 3, 'text-anchor': kotva });
        t.textContent = popisky[i];
        s.appendChild(t);
      });
    }

    // 6. CÍLE BUBLINY. Sloupec přes celou výšku, ne bod na čáře: prst
    //    ani kurzor netrefí čáru o dvou bodech a nemá proč. Recharts to
    //    má stejně, aktivní index se hledá po ose x. Svislou stopu uvnitř
    //    sloupce nekreslí: tu nese sdílený kříž (viz aktualizujKriz), zde
    //    si jen řekne, kde aktivní den leží, atributem data-x.
    var cileG = tvor('g', 'cile');
    var sirkaSloupce = pocet > 1 ? r.sirka / (pocet - 1) : r.sirka;
    for (var i = 0; i < pocet; i++) {
      var b = tela[0][i];
      var g1 = tvor('g', 'cil');
      var x0 = Math.max(0, b.x - sirkaSloupce / 2);
      var w = Math.min(r.sirka - x0, sirkaSloupce);
      var hit = tvor('rect', 'cil-pole');
      atr(hit, { x: des(x0), y: 0, width: des(w), height: r.pas });
      g1.appendChild(hit);
      g1.setAttribute('data-x', des(b.x));
      var radky = [];
      tela.forEach(function (body, k) {
        var bod = body[i];
        if (!bod || bod.y === null) return;
        var t = tvor('circle', 'tecka t' + k + (rady[k].tuz ? ' ' + rady[k].tuz : ''));
        atr(t, { cx: des(bod.x), cy: des(bod.y), r: 3 });
        g1.appendChild(t);
        radky.push((rady[k].jmeno ? rady[k].jmeno + ' ' : '') + format(bod.hodnota));
      });
      g1.setAttribute('data-bublina',
        [popisky[i] || ''].concat(radky).join('\n'));
      cileG.appendChild(g1);
    }

    s.appendChild(cileG);
    host.appendChild(s);
    pristupny(s);
    delkyCest(s);
    // Az tady, ne u bodu 4b: usadCifru měří šířku textu a getBBox nad
    // odpojeným SVG vrací nuly. Ze stejného důvodu tu stojí i delkyCest,
    // takže se obojí drží pohromadě.
    if (cifraKon && koncovy) usadCifru(cifraKon, tela, koncovy, vyskaDat);

    // 6. LEGENDA. Jen když je řad víc než jedna: legenda k jedné řadě
    //    říká jméno, které stojí v nadpisu nad grafem.
    if (rady.length > 1 && o.legenda !== false) {
      host.appendChild(legenda(rady.map(function (rada, k) {
        return { jmeno: rada.jmeno, trida: 'r' + k + (rada.tuz ? ' ' + rada.tuz : '') + (rada.carkovana ? ' carkovana' : '') };
      })));
    }
    return s;
  }

  /** Plocha pod čárou. Je to čára, které se řeklo, ať se vybarví: dva
      typy grafu se stejnou anatomií jsou v Rechartu taky jedna kresba
      (Area je Line s fill). */
  function plocha(host, o) {
    o = o || {};
    var rady = (o.rady || []).map(function (r, i) {
      if (i > 0 || r.plocha === false) return r;
      var kopie = {};
      for (var k in r) if (Object.prototype.hasOwnProperty.call(r, k)) kopie[k] = r[k];
      kopie.plocha = true;
      return kopie;
    });
    var kopie = {};
    for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) kopie[k] = o[k];
    kopie.rady = rady;
    return cara(host, kopie);
  }

  /**
   * JISKRA do řádku seznamu.
   *
   * Řada bez osy, bez popisků a bez legendy: je to popisek řádku, ne
   * měřidlo. Šířku drží --jiskra-sirka a výšku --jiskra-pas, tedy dva
   * body v CSS, ne procenta řádku, takže se jiskra na stole nenatáhne.
   *
   * @param o { hodnoty, popisky, strop, format, popis, jednotka }
   */
  function jiskra(host, o) {
    if (!host) return null;
    o = o || {};
    var g = G();
    var hodnoty = Array.isArray(o.hodnoty) ? o.hodnoty : [];
    host.textContent = '';
    host.classList.add('graf-host');
    if (!g || g.prazdno(hodnoty)) { prazdno(host, o.prazdno); return null; }

    var st = getComputedStyle(host);
    function t(jmeno, zaloha) {
      var v = parseFloat(st.getPropertyValue(jmeno));
      return isFinite(v) && v > 0 ? v : zaloha;
    }
    var sirka = o.sirka > 0 ? o.sirka : t('--jiskra-sirka', 120);
    var vyska = o.pas > 0 ? o.pas : t('--jiskra-pas', 18);
    var cil = typeof o.cil === 'number' && isFinite(o.cil) && o.cil >= 0 ? o.cil : null;
    var strop = (o.strop > 0) ? o.strop : g.stupnice(hodnoty, cil).strop;
    var format = (typeof o.format === 'function') ? o.format : cislo;
    // Čára se kreslí uvnitř tahu, ne na hraně: bod na nule by měl
    // půlku tahu pod plochou a usekl by se.
    var okraj = 2;
    var body = g.radaBodu(hodnoty, {
      sirka: sirka, vyska: Math.max(2, vyska - okraj * 2), strop: strop
    }).map(function (b) {
      if (b.y !== null) b.y += okraj;
      return b;
    });

    var s = tvor('svg', 'kresba jiskra');
    atr(s, {
      width: sirka, height: vyska,
      viewBox: '0 0 ' + sirka + ' ' + vyska, role: 'img'
    });
    if (o.popis) s.setAttribute('aria-label', o.popis);
    if (cil !== null && cil <= strop) {
      var voditko = tvor('line', 'cil-vodic');
      var cy = okraj + (1 - cil / strop) * Math.max(2, vyska - okraj * 2);
      atr(voditko, { x1: 0, y1: des(cy), x2: sirka, y2: des(cy), 'aria-hidden': 'true' });
      s.appendChild(voditko);
    }
    var p = prechod('rada r0');
    s.appendChild(p.defs);
    var pl = tvor('path', 'rada r0 vypln');
    atr(pl, { d: cestaPlochy(body, vyska - okraj), fill: 'url(#' + p.id + ')' });
    s.appendChild(pl);
    var c = tvor('path', 'rada r0 cara');
    atr(c, { d: cestaCary(body) });
    s.appendChild(c);

    // Statické značky řady. Nejméně a nejvíc tlumeně, poslední hodnota
    // plnou tuší: řádek seznamu si na tři čísla vzpomene i bez najetí,
    // a tím nejmenším je kraj řady a dnešek. Značky leží POD cíli, aby
    // jim průhledný sloupec bubliny nestál v cestě.
    var idxMin = -1, idxMax = -1, idxKon = -1;
    body.forEach(function (b, i) {
      if (b.y === null || b.hodnota === null) return;
      if (idxMin < 0 || b.hodnota < body[idxMin].hodnota) idxMin = i;
      if (idxMax < 0 || b.hodnota > body[idxMax].hodnota) idxMax = i;
      idxKon = i;
    });
    var znacky = tvor('g', 'znacky');
    [[idxMin, 'min'], [idxMax, 'max']].forEach(function (z) {
      // Na místě poslední hodnoty by se tečky nakupily na jedno místo;
      // ta nese plnou tuš, takže vyhrává, a tlumená tam nemá co dělat.
      // Rovná řada má min, max i konec na jednom bodě, tedy jen konec.
      if (z[0] < 0 || z[0] === idxKon) return;
      var b = body[z[0]];
      var t = tvor('circle', 'znacka ' + z[1]);
      atr(t, { cx: des(b.x), cy: des(b.y), r: 2 });
      znacky.appendChild(t);
    });
    if (idxKon >= 0) {
      var bk = body[idxKon];
      var tk = tvor('circle', 'znacka konec');
      atr(tk, { cx: des(bk.x), cy: des(bk.y), r: 2.5 });
      znacky.appendChild(tk);
    }
    if (znacky.childNodes.length) s.appendChild(znacky);

    var cileG = tvor('g', 'cile');
    var krok = body.length > 1 ? sirka / (body.length - 1) : sirka;
    body.forEach(function (b, i) {
      var g1 = tvor('g', 'cil');
      var x0 = Math.max(0, b.x - krok / 2);
      var hit = tvor('rect', 'cil-pole');
      atr(hit, { x: des(x0), y: 0, width: des(Math.min(sirka - x0, krok)), height: vyska });
      g1.appendChild(hit);
      g1.setAttribute('data-x', des(b.x));
      // Tečka pod prstem se kreslí jen tam, kde už žádná statická značka
      // nestojí; jinak by najetí na kraj řady zdvojilo kruh.
      if (b.y !== null && i !== idxMin && i !== idxMax && i !== idxKon) {
        var tecka = tvor('circle', 'tecka t0');
        atr(tecka, { cx: des(b.x), cy: des(b.y), r: 2.5 });
        g1.appendChild(tecka);
      }
      var popis = (o.popisky && o.popisky[i]) ? o.popisky[i] : '';
      var hodnota = (b.hodnota === null) ? '' : format(b.hodnota) +
        (o.jednotka ? ' ' + o.jednotka : '');
      g1.setAttribute('data-bublina', (popis ? popis + '\n' + hodnota : hodnota) +
        (cil !== null && o.cilPopis ? '\n' + o.cilPopis : ''));
      cileG.appendChild(g1);
    });

    s.appendChild(cileG);
    host.appendChild(s);
    pristupny(s);
    delkyCest(s);
    return s;
  }

  /**
   * PRSTENEC pro podíly.
   *
   * Kreslí se jedním kruhem na díl a stroke-dasharray, ne oblouky:
   * díl je pak dvojice čísel a dotočení umí CSS samo. Mezera mezi díly
   * je paddingAngle z Rechartu (polar/Pie.js), jen v bodech obvodu.
   *
   * @param o { dily: [{ jmeno, hodnota, tuz }], format, stred, popis,
   *            prazdno, jednotka, mezera }
   *            stred nese hlavní číslo do středu (text, nebo false ho
   *            vypne), mezera je šíře díry mezi díly v bodech obvodu;
   *            bez ní dvě procenta obvodu, nejvýš šest bodů
   */
  function prstenec(host, o) {
    if (!host) return null;
    o = o || {};
    var g = G();
    var dily = (o.dily || []).filter(function (d) { return d && typeof d.hodnota === 'number' && isFinite(d.hodnota) && d.hodnota >= 0; });
    host.textContent = '';
    host.classList.add('graf-host');
    var hodnoty = dily.map(function (d) { return d.hodnota; });
    if (!g || g.prazdno(hodnoty)) {
      prazdno(host, o.prazdno);
      return null;
    }

    var st = getComputedStyle(host);
    function t(jmeno, zaloha) {
      var v = parseFloat(st.getPropertyValue(jmeno));
      return isFinite(v) && v > 0 ? v : zaloha;
    }
    var velikost = o.velikost > 0 ? o.velikost : t('--kolac-prstenec', 96);
    var tah = o.tah > 0 ? o.tah : t('--kolac-prstenec-tah', 12);
    var polomer = (velikost - tah) / 2;
    var obvod = 2 * Math.PI * polomer;
    // Mezera patří mezi díly, ne kolem nich: jeden díl je celý kruh
    // a díra by v něm byla díra v datech, kterou nikdo nezměřil.
    var mezera = dily.length > 1
      ? ((typeof o.mezera === 'number' && isFinite(o.mezera) && o.mezera >= 0)
         ? o.mezera : Math.min(obvod * 0.02, 6))
      : 0;
    var kusy = g.kruh(hodnoty, { obvod: obvod, mezera: mezera });
    var format = (typeof o.format === 'function') ? o.format : cislo;
    var soucet = hodnoty.reduce(function (a, x) { return a + (x > 0 ? x : 0); }, 0);

    var s = tvor('svg', 'kresba prstenec');
    atr(s, {
      width: velikost, height: velikost,
      viewBox: '0 0 ' + velikost + ' ' + velikost, role: 'img'
    });
    if (o.popis) s.setAttribute('aria-label', o.popis);
    var stred = velikost / 2;

    // Otočení o čtvrt kruhu: díly začínají nahoře, ne vpravo. Kdo čte
    // podíl, čte ho od dvanácti hodin.
    var kolo = tvor('g', 'kolo');
    atr(kolo, { transform: 'rotate(-90 ' + stred + ' ' + stred + ')' });
    kusy.forEach(function (k, i) {
      var d = dily[k.i];
      var c = tvor('circle', 'dil cil' + (d.tuz ? ' ' + d.tuz : ' d' + (i % 4)));
      atr(c, {
        cx: stred, cy: stred, r: des(polomer),
        'stroke-width': tah,
        'stroke-dasharray': '0 ' + des(obvod),
        'stroke-dashoffset': des(-k.posun)
      });
      // Dotočení. Cíl se zapíše až v příštím snímku, jinak by prohlížeč
      // neměl mezi čím a čím přejíždět a prstenec by naskočil hotový.
      // Zpoždění sledu je stropované: dílů může být víc než pět a bez
      // stropu by poslední dotočl ve druhé vteřině. Šedesát milisekund
      // kaskády plus 360 ms dotočení (grafy.css) = 420 ms, přesně strop
      // doktríny z pohyb.css.
      c.style.transitionDelay = Math.min(i * 30, 60) + 'ms';
      c.setAttribute('data-od', des(k.posun / obvod * 1000) / 1000);
      c.setAttribute('data-do', des((k.posun + k.delka) / obvod * 1000) / 1000);
      c.setAttribute('data-bublina', (d.jmeno || '') + '\n' +
        format(d.hodnota) + (o.jednotka ? ' ' + o.jednotka : '') +
        ' · ' + Math.round(k.podil) + '%');
      kolo.appendChild(c);
      requestAnimationFrame(function () {
        c.setAttribute('stroke-dasharray', des(k.delka) + ' ' + des(obvod));
      });
    });
    if (!soucet) {
      var nulovy = atr(tvor('circle', 'nulovy-prstenec cil'), {
        cx: stred, cy: stred, r: des(polomer), 'stroke-width': tah,
        'data-od': 0, 'data-do': 1,
        'data-bublina': (o.popis || 'Total') + '\n' + format(0)
      });
      kolo.appendChild(nulovy);
    }
    s.appendChild(kolo);

    if (o.stred !== false) {
      var cifra = tvor('text', 'stred-cifra');
      atr(cifra, { x: stred, y: stred + 1, 'text-anchor': 'middle' });
      cifra.textContent = (typeof o.stred === 'string') ? o.stred : format(soucet);
      s.appendChild(cifra);
      if (o.stredPopis) {
        var pod = tvor('text', 'stred-popis');
        atr(pod, { x: stred, y: stred + 13, 'text-anchor': 'middle' });
        pod.textContent = o.stredPopis;
        s.appendChild(pod);
      }
    }
    host.appendChild(s);
    pristupny(s);

    if (o.legenda !== false) {
      host.appendChild(legenda(dily.map(function (d, i) {
        return { jmeno: d.jmeno, hodnota: format(d.hodnota), trida: d.tuz || ('d' + (i % 4)) };
      })));
    }
    return s;
  }

  /**
   * HUSTOTA, tedy mřížka roku po dnech.
   *
   * Táž geometrie, jakou má mřížka příspěvků: buňka 11 bodů, mezera 3,
   * rozteč 14 (05-graf.js, MRIZKA). Rozdíl je, že tahle si data-bublina
   * píše sama a stupně počítá ze sdílených prahů, takže nepotřebuje
   * dohledávat nic zpátky v datech.
   *
   * @param o { hodnoty, od: 'YYYY-MM-DD', radku, jednotka, popis,
   *            prahy, dny: true kreslí popisky dnů vlevo }
   */
  function hustota(host, o) {
    if (!host) return null;
    o = o || {};
    var g = G();
    var d = D();
    var hodnoty = Array.isArray(o.hodnoty) ? o.hodnoty : [];
    host.textContent = '';
    host.classList.add('graf-host');
    // Rok o 53 týdnech měří 765 bodů a do žádné dráhy se nevejde: telefon
    // nabízí 370, dráha ČELA na stole 564. Nezmenšuje se, roluje se,
    // protože zmenšit ji znamená mít dvě různě velké mřížky podle toho,
    // kde se na ni člověk dívá. Rolování bere hostitel, ne plocha.
    host.classList.add('kresba-roluje');
    if (!g || !hodnoty.length) { prazdno(host, o.prazdno); return null; }

    var M = g.MRIZKA;
    var radku = o.radku > 0 ? o.radku : 7;
    var vlevo = o.dny ? M.vlevo : 0;
    var sloupcu = Math.ceil(hodnoty.length / radku) || 1;
    var sirka = vlevo + sloupcu * M.roztec - (M.roztec - M.bunka);
    var vyska = radku * M.roztec - (M.roztec - M.bunka);
    var prahy = Array.isArray(o.prahy) ? o.prahy : g.hustotaPrahy(hodnoty);
    var zacatek = (o.od && d) ? d.zDne(o.od) : null;

    var s = tvor('svg', 'kresba hustota');
    atr(s, {
      width: sirka, height: vyska,
      viewBox: '0 0 ' + sirka + ' ' + vyska, role: 'img'
    });
    if (o.popis) s.setAttribute('aria-label', o.popis);

    if (o.dny && d && d.DNY_2) {
      // Jen tři popisky ze sedmi. Sedm nad sebou se v rozteči 14 bodů
      // slije do šedého pruhu, přesně jako na GitHubu.
      [1, 3, 5].forEach(function (radek) {
        var t = tvor('text', 'popisek');
        atr(t, { x: 0, y: radek * M.roztec + M.bunka - 1 });
        t.textContent = d.DNY_2[(radek + 6) % 7];
        s.appendChild(t);
      });
    }

    var tahHrany = 0.5;
    hodnoty.forEach(function (h, i) {
      var sloupec = Math.floor(i / radku);
      var radek = i % radku;
      var u = g.stupenHustoty(h, prahy);
      var c = tvor('rect', 'u' + u);
      atr(c, {
        x: des(vlevo + sloupec * M.roztec + tahHrany),
        y: des(radek * M.roztec + tahHrany),
        width: M.bunka - 2 * tahHrany,
        height: M.bunka - 2 * tahHrany,
        rx: M.radius
      });
      // Náběh po sloupcích, ne po buňkách: 371 buněk po jedné je čtyři
      // vteřiny čekání, po sloupcích je to kaskáda, která se čte jako
      // plnící se rok. Strop na kaskádě drží rozpočet doktríny (420 ms
      // z pohyb.css): rok o 53 týdnech dá 52 kroků po 4 ms = 208 ms,
      // k tomu 180 ms náběh buňky z grafy.css, dohromady pod 420 ms.
      // Dřív stropovalo zpoždění na 600 ms a rok se plnil dvě vteřiny.
      c.style.animationDelay = Math.min(210, sloupec * 4) + 'ms';
      var popis = '';
      if (zacatek && !isNaN(zacatek.getTime()) && d.datumKratce) {
        popis = d.datumKratce(iso(new Date(zacatek.getTime() + i * 86400000)));
      }
      var hodnota = (typeof h === 'number' && isFinite(h))
        ? (o.jednotka ? kusu(h, o.jednotka) : cislo(h)) : '';
      c.setAttribute('data-bublina', popis ? popis + '\n' + hodnota : hodnota);
      s.appendChild(c);
    });
    host.appendChild(s);
    pristupny(s);
    return s;
  }


  /* VLNA DESIGN, NOVE KRESBY: skladane, kobliha, merak, histogram. */
  /**
   * SKLADANE SLOUPCE, tedy skladba celku v case.
   *
   * PROC NENI SKLADANY PRUH. Pruh rika, jak se deli JEDEN celek;
   * sloupce rikaji, jak se deli celek V CASE. Kazdy sloupec je jeden
   * mesic a dily v nem podily na nem. Zdroj: Recharts 3.10.1 BarChart
   * se stacked ucty (layout a zaobleni jen nahore).
   *
   * Rozmer je v bodech (sirka 26, mezera 12, pas 120, zaklad 18),
   * takze shoda.js zustava na nule: sloupec meri stejne na telefonu
   * i na stole. Bublina a kriz jedou pres .cil s data-x, tedy pres
   * tutéz cestu jako cara a jiskra (osa, ne plocha).
   *
   * @param o { sloupce: [{ popis, dily: [n0..n3] }], popisky: [],
   *            legenda: [jmena], format, popis, prazdno }
   */
  function skladane(host, o) {
    if (!host) return null;
    o = o || {};
    var g = G();
    var sloupce = Array.isArray(o.sloupce) ? o.sloupce : [];
    host.textContent = '';
    host.classList.add('graf-host');
    var celky = sloupce.map(function (s) {
      return (s.dily || []).reduce(function (a, x) { return a + (Number(x) || 0); }, 0);
    });
    if (!g || !sloupce.length || g.prazdno(celky)) { prazdno(host, o.prazdno); return null; }

    var st = getComputedStyle(host);
    function t(jmeno, zaloha) {
      var v = parseFloat(st.getPropertyValue(jmeno));
      return isFinite(v) && v > 0 ? v : zaloha;
    }
    var sirka = t('--sklad-sirka', 26);
    var mezera = t('--sklad-mezera', 12);
    var pas = t('--sklad-pas', 120);
    var zaklad = t('--sklad-zaklad', 18);
    var vyskaDat = Math.max(8, pas - zaklad);
    var strop = g.stupnice(celky).strop;
    var format = (typeof o.format === 'function') ? o.format : cislo;
    var popisky = Array.isArray(o.popisky) ? o.popisky : [];
    var sirkaVse = sloupce.length * sirka + (sloupce.length - 1) * mezera;

    var s = tvor('svg', 'kresba skladane');
    atr(s, {
      width: sirkaVse, height: pas,
      viewBox: '0 0 ' + sirkaVse + ' ' + pas, role: 'img'
    });
    if (o.popis) s.setAttribute('aria-label', o.popis);

    sloupce.forEach(function (sl, i) {
      var x = i * (sirka + mezera);
      var dily = sl.dily || [];
      var skupina = tvor('g', 'cil');
      var dno = pas - zaklad;
      var soucet = 0;
      dily.forEach(function (v, k) {
        v = Number(v) || 0;
        var h = strop > 0 ? (v / strop) * vyskaDat : 0;
        var y = dno - soucet - h;
        soucet += h;
        var r = tvor('rect', 'seg s' + (k % 4));
        atr(r, {
          x: des(x), y: des(y),
          width: sirka, height: des(Math.max(h, 0)),
          rx: (k === dily.length - 1 && h > 2) ? 2 : 0
        });
        skupina.appendChild(r);
      });
      skupina.setAttribute('data-x', des(x + sirka / 2));
      var radky = (o.legenda || []).map(function (jmeno, k) {
        return jmeno + ': ' + format(Number(dily[k]) || 0);
      });
      if (!radky.length) radky = [format(celky[i])];
      skupina.setAttribute('data-bublina', (sl.popis || '') + '\n' + radky.join('\n'));
      s.appendChild(skupina);
      if (popisky[i]) {
        var t2 = tvor('text', 'popisek');
        atr(t2, { x: des(i === 0 ? x : (i === pasma.length - 1 ? x + sirka : x + sirka / 2)), y: pas - 4, 'text-anchor': i === 0 ? 'start' : (i === pasma.length - 1 ? 'end' : 'middle') });
        t2.textContent = popisky[i];
        s.appendChild(t2);
      }
    });
    host.appendChild(s);
    pristupny(s);
    if (Array.isArray(o.legenda) && o.legenda.length) {
      host.appendChild(legenda(o.legenda.map(function (jmeno, k) {
        return { jmeno: jmeno, trida: 'd' + ((k + 1) % 4) };
      })));
    }
    return s;
  }

  /**
   * KOBLIHA, tedy prstenec s mezerou dilu.
   *
   * PROC VLASTNI JMENO, KDYZ JE TO PRSTENEC. Prstenec umi mezeru jako
   * volbu; kobliha ji ma POVINNE (4 body) a stred s cislem i popiskem.
   * Je to ten graf, ktery appka kresli pro podily: diry mezi dily musi
   * byt videt, jinak se dva sousedni dily slijou do jednoho. Zdroj:
   * Recharts 3.10.1 Pie s paddingAngle. Bublina jede po uhlu (kruh),
   * kriz se nekresli (stupnice kruhu neni osa).
   *
   * @param o totez co prstenec, mezera ma default 4 body
   */
  function kobliha(host, o) {
    o = o || {};
    if (typeof o.mezera !== 'number' || !isFinite(o.mezera)) o.mezera = 4;
    var vysl = prstenec(host, o);
    if (vysl && vysl.classList) vysl.classList.add('kobliha');
    return vysl;
  }

  /**
   * MERAK, tedy stav vuci cili na oblouku.
   *
   * PROC OBLOUK A NE RUČICKA S CISLOM. Cislo rika presne (48,200 Kc),
   * oblouk rika OKAMZITE (jsme ve trech ctvrtinach cile). Rucicka by
   * byla treti cteni teze veci a tretimu cteni uz nikdo neveri. Zdroj:
   * Recharts 3.10.1 RadialBar (oblouk z uhlu) a TradingView
   * Lightweight Charts 5.0.8 (JEN stupnice: tiche rysky na dilech,
   * zadne svicky). Bublina funguje na dotyk i mys (jeden .cil),
   * kriz se NEKRESLI: stupnice oblouku neni osa (viz aktualizujKriz).
   *
   * @param o { hodnota, max: 100, jmeno, format, popis, prazdno,
   *            stredPopis }
   */
  function merak(host, o) {
    if (!host) return null;
    o = o || {};
    var g = G();
    var hodnota = o.hodnota === null || o.hodnota === '' || o.hodnota === undefined ? NaN : Number(o.hodnota);
    host.textContent = '';
    host.classList.add('graf-host');
    if (!g || !isFinite(hodnota)) { prazdno(host, o.prazdno); return null; }
    var max = (isFinite(Number(o.max)) && Number(o.max) > 0) ? Number(o.max) : 100;
    var format = (typeof o.format === 'function') ? o.format : cislo;
    var podil = Math.min(1, Math.max(0, hodnota / max));

    var st = getComputedStyle(host);
    function t(jmeno, zaloha) {
      var v = parseFloat(st.getPropertyValue(jmeno));
      return isFinite(v) && v > 0 ? v : zaloha;
    }
    var vel = t('--merak-vel', 120);
    var tah = t('--merak-tah', 12);
    var r = vel / 2 - tah;
    var cx = vel / 2, cy = vel / 2 + tah / 2;
    function bod(a) {
      return [des(cx + r * Math.cos(a)), des(cy - r * Math.sin(a))];
    }
    var s = tvor('svg', 'kresba merak');
    atr(s, {
      width: vel, height: vel / 2 + tah,
      viewBox: '0 0 ' + vel + ' ' + (vel / 2 + tah), role: 'img'
    });
    if (o.popis) s.setAttribute('aria-label', o.popis);

    var zac = bod(Math.PI), kon = bod(0);
    var draha = tvor('path', 'draha');
    atr(draha, { d: 'M ' + zac[0] + ' ' + zac[1] + ' A ' + r + ' ' + r + ' 0 0 1 ' + kon[0] + ' ' + kon[1] });
    s.appendChild(draha);

    var skupina = tvor('g', 'cil');
    var zasah = tvor('rect', 'cil-pole');
    atr(zasah, { x: 0, y: 0, width: vel, height: vel / 2 + tah, fill: 'transparent' });
    skupina.appendChild(zasah);
    if (podil > 0) {
      var a1 = Math.PI - podil * Math.PI;
      var k1 = bod(a1);
      // Měřák pokrývá pouze půlkruh, jeho díl nikdy nepřesáhne 180 stupňů.
      var velky = 0;
      var oblouk = tvor('path', 'hodnota');
      atr(oblouk, { d: 'M ' + zac[0] + ' ' + zac[1] + ' A ' + r + ' ' + r + ' 0 ' + velky + ' 1 ' + k1[0] + ' ' + k1[1] });
      skupina.appendChild(oblouk);
    }
    var procenta = Math.round(podil * 100);
    skupina.setAttribute('data-bublina', (o.jmeno || '') + '\n' +
      format(hodnota) + ' of ' + format(max) + ' · ' + procenta + '%');
    s.appendChild(skupina);

    [0, 0.25, 0.5, 0.75, 1].forEach(function (f) {
      var vnej = bod(Math.PI - f * Math.PI);
      var vnitr = (function () {
        var rr = r - 5;
        var a = Math.PI - f * Math.PI;
        return [des(cx + rr * Math.cos(a)), des(cy - rr * Math.sin(a))];
      })();
      var ryska = tvor('line', 'ryska');
      atr(ryska, { x1: vnitr[0], y1: vnitr[1], x2: vnej[0], y2: vnej[1] });
      s.appendChild(ryska);
    });

    var cifra = tvor('text', 'stred-cifra');
    atr(cifra, { x: cx, y: cy - 2, 'text-anchor': 'middle' });
    cifra.textContent = format(hodnota);
    s.appendChild(cifra);
    if (o.stredPopis) {
      var pod = tvor('text', 'stred-popis');
      atr(pod, { x: cx, y: cy + 12, 'text-anchor': 'middle' });
      pod.textContent = o.stredPopis;
      s.appendChild(pod);
    }
    host.appendChild(s);
    pristupny(s);
    return s;
  }

  /**
   * HISTOGRAM rozlozeni plateb.
   *
   * PROC VLASTNI TVAR A NE SLOUPCE. Sloupec rika hodnotu V CASE,
   * histogram rika KOLIKRAT se hodnota stala: osa x je interval castky,
   * osa y je pocet. Zdroj: Recharts 3.10.1 BarChart s intervaly.
   * Rozmer v bodech (sirka 24, mezera 6, pas 110, zaklad 18), takze
   * shoda.js zustava na nule. Bublina a kriz pres .cil s data-x.
   *
   * @param o { pasma: [{ popis, pocet }], format, popis, prazdno }
   */
  function histogram(host, o) {
    if (!host) return null;
    o = o || {};
    var g = G();
    var pasma = Array.isArray(o.pasma) ? o.pasma : [];
    host.textContent = '';
    host.classList.add('graf-host');
    var pocty = pasma.map(function (p) {
      return p && typeof p.pocet === 'number' && isFinite(p.pocet) && p.pocet >= 0 ? p.pocet : null;
    });
    if (!g || !pasma.length || g.prazdno(pocty)) { prazdno(host, o.prazdno); return null; }

    var st = getComputedStyle(host);
    function t(jmeno, zaloha) {
      var v = parseFloat(st.getPropertyValue(jmeno));
      return isFinite(v) && v > 0 ? v : zaloha;
    }
    var sirka = t('--hist-sirka', 24);
    var mezera = t('--hist-mezera', 6);
    var pas = t('--hist-pas', 110);
    var zaklad = t('--hist-zaklad', 18);
    var vyskaDat = Math.max(8, pas - zaklad);
    var strop = g.stupnice(pocty, Math.max.apply(null, pocty)).strop;
    var format = (typeof o.format === 'function') ? o.format : cislo;
    var vlevo = 32;
    var sirkaVse = vlevo + pasma.length * sirka + (pasma.length - 1) * mezera;
    host.classList.add('kresba-roluje');

    var s = tvor('svg', 'kresba histogram');
    atr(s, {
      width: sirkaVse, height: pas,
      viewBox: '0 0 ' + sirkaVse + ' ' + pas, role: 'img'
    });
    if (o.popis) s.setAttribute('aria-label', o.popis);

    var mrez = tvor('g', 'mrez');
    g.osa(strop, 0, vyskaDat).forEach(function (d) {
      if (d.hodnota % 1) return;
      var y = des(vyskaDat * (1 - d.podil / 100));
      mrez.appendChild(atr(tvor('line', 'vodic'), { x1: vlevo, y1: y, x2: sirkaVse, y2: y }));
      if (d.popis) {
        var pop = atr(tvor('text', 'dilek'), { x: vlevo - 5, y: Math.max(10, y + 3), 'text-anchor': 'end' });
        pop.textContent = cislo(d.hodnota);
        mrez.appendChild(pop);
      }
    });
    s.appendChild(mrez);
    var krokPopisu = Math.max(1, Math.ceil(64 / (sirka + mezera)));
    pasma.forEach(function (p, i) {
      if (!p) return;
      var x = vlevo + i * (sirka + mezera);
      var h = pocty[i] !== null ? pocty[i] / strop * vyskaDat : 0;
      var skupina = tvor('g', 'cil');
      var r = tvor('rect', 'sloupec');
      atr(r, {
        x: des(x), y: des(pas - zaklad - h),
        width: sirka, height: des(Math.max(h, 0)), rx: h > 2 ? 2 : 0
      });
      skupina.appendChild(r);
      var hit = tvor('rect', 'cil-pole');
      atr(hit, { x: des(x), y: 0, width: sirka, height: pas - zaklad });
      skupina.appendChild(hit);
      skupina.setAttribute('data-x', des(x + sirka / 2));
      skupina.setAttribute('data-bublina', (p.popis || '') + '\n' +
        (pocty[i] === null ? 'No data' : format(pocty[i])));
      s.appendChild(skupina);
      if (p.popis && i % krokPopisu === 0) {
        var t2 = tvor('text', 'popisek');
        atr(t2, { x: des(i === 0 ? x : (i === pasma.length - 1 ? x + sirka : x + sirka / 2)), y: pas - 4, 'text-anchor': i === 0 ? 'start' : (i === pasma.length - 1 ? 'end' : 'middle') });
        t2.textContent = p.popis;
        s.appendChild(t2);
      }
    });
    host.appendChild(s);
    pristupny(s);
    return s;
  }

  /**
   * LEGENDA. Řada vzorků a k nim jméno, po vzoru Rechartu
   * (DefaultLegendContent): vodorovně, vlevo, zalamuje se.
   *
   * Vzorek je proužek v barvě řady, ne kolečko: řada je čára, ne bod,
   * a legenda má vypadat jako to, co popisuje.
   */
  function legenda(polozky) {
    var box = document.createElement('div');
    box.className = 'graf-legenda';
    (polozky || []).forEach(function (p) {
      var kus = document.createElement('span');
      kus.className = 'kus';
      var vzorek = document.createElement('i');
      vzorek.className = 'vzorek ' + (p.trida || '');
      vzorek.setAttribute('aria-hidden', 'true');
      kus.appendChild(vzorek);
      var jm = document.createElement('i');
      jm.className = 'jmeno';
      jm.textContent = p.jmeno || '';
      kus.appendChild(jm);
      if (p.hodnota !== undefined && p.hodnota !== null && p.hodnota !== '') {
        var h = document.createElement('i');
        h.className = 'hodnota';
        h.textContent = p.hodnota;
        kus.appendChild(h);
      }
      box.appendChild(kus);
    });
    return box;
  }

  window.Etalon.kresba = {
    // Bublina se obsluhuje sama a tohle jsou její dveře pro případ,
    // kdy ji musí zavřít někdo jiný: obrazovka, která odchází, plachta,
    // která se otevřela nad grafem.
    schovej: schovej,
    // Externí SVG mřížky používá stejnou klávesnici jako vlastní kresby.
    pristupny: pristupny,
    // Volá 05-graf.js z osad() při každém překreslení cizího pásu.
    osaz: osaz,
    // Kresba devíti typů, které appka neměla.
    cara: cara,
    plocha: plocha,
    jiskra: jiskra,
    prstenec: prstenec,
    hustota: hustota,
    skladane: skladane,
    kobliha: kobliha,
    merak: merak,
    histogram: histogram,
    legenda: legenda,
    prazdno: prazdno
  };
})();
