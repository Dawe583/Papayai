/* ============================================================
   Etalon, obsluha pohybu.

   pohyb.css umí přechody a klíčové snímky. Tenhle soubor umí to, co CSS
   neumí: protočit kolo počítadla na správnou číslici, otočit ručičku
   o vypočítaný úhel, rozložit zpoždění po řádcích a přečíst náklon
   telefonu. Nic tady nekreslí obsah, jen s ním hýbe.

   Pravidlo, které platí na celý soubor: když je zapnuté snížení pohybu
   nebo plochý režim, každá funkce tady skončí ve stejném stavu, jen
   okamžitě. Ne že se nestane nic, ale že se to stane hned.

   Druhé pravidlo: každá funkce se smí spustit kolikrát chce. Moduly
   volají kresli() při každé změně dat, takže odometr i klapky nejdřív
   porovnají, co už na obrazovce stojí, a když se nic nezměnilo, nehnou
   se. Bez toho by se počítadlo protáčelo pořád dokola.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  var mensiPohyb = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)');

  function bezPohybu() {
    return !!((mensiPohyb && mensiPohyb.matches) ||
              document.body.classList.contains('plochy'));
  }

  function jeCifra(z) { return z >= '0' && z <= '9'; }

  // ============================================================
  // ODOMETR
  //
  // Hlavní číslo se protočí po číslicích, zprava doleva. Nejnižší řád
  // táhne ten vyšší, tak se rozjede první.
  //
  // Válec číslic jede v okně vysokém přesně na jednu číslici. Má na
  // obou koncích číslici navíc, devítku nahoře a nulu dole, aby se dal
  // přejet přes nulu dopředu i dozadu. Bez nich by se devítka měnila na
  // nulu couvnutím přes celý válec, což skutečné počítadlo nedělá.
  // Sesazení válce zpátky do rozsahu je pak jen účetnictví, na obraze
  // se neprojeví: krajní políčka ukazují touž číslici jako ta uvnitř.
  // ============================================================

  var ODO_KOLO = 320;   // jak dlouho jede jedno kolo
  var ODO_KROK = 24;    // rozestup mezi řády
  var ODO_STROP = 4;    // strop rozestupů, aby se celek vešel do 0.45 s

  function policko(znak) {
    var d = document.createElement('span');
    if (!jeCifra(znak)) {
      // Oddělovač tisíců a dvojtečka se netočí, jsou to ryté značky.
      d.className = 'd sep';
      d.textContent = znak;
      return d;
    }
    d.className = 'd';
    var col = document.createElement('span');
    col.className = 'col';
    for (var i = -1; i <= 10; i++) {
      var c = document.createElement('i');
      c.textContent = String((i + 10) % 10);
      col.appendChild(c);
    }
    d.appendChild(col);
    d.dataset.p = '1';
    col.style.transform = 'translateY(-1em)';
    return d;
  }

  /** Přesune válec bez přechodu a hned si vynutí přepočet, aby další
      změna zase jela s přechodem a ne skokem. */
  function skok(col, p) {
    col.style.transitionDuration = '0s';
    col.style.transitionDelay = '0s';
    col.style.transform = 'translateY(' + (-p) + 'em)';
    void col.offsetHeight;
  }

  /** Vrací true, když se kolo opravdu pohnulo. */
  function otoc(pole, cifra, smer, zpozdeni, okamzite) {
    var col = pole.firstChild;
    if (!col) return false;

    var p = Number(pole.dataset.p || 1);
    if (p > 10) { p -= 10; skok(col, p); }
    else if (p < 1) { p += 10; skok(col, p); }
    pole.dataset.p = p;

    var cil = cifra + 1;
    if (cil === p) return false;
    if (okamzite) { skok(col, cil); pole.dataset.p = cil; return true; }

    if (smer >= 0 && cil < p) cil += 10;   // dopředu přes nulu
    if (smer < 0 && cil > p) cil -= 10;    // zpátky pod nulu
    col.style.transitionDelay = zpozdeni + 'ms';
    col.style.transitionDuration = ODO_KOLO + 'ms';
    col.style.transform = 'translateY(' + (-cil) + 'em)';
    pole.dataset.p = cil;

    if (cil > 10 || cil < 1) {
      var srovnany = cil > 10 ? cil - 10 : cil + 10;
      setTimeout(function () {
        // Mezitím přišla jiná hodnota, tohle kolo už není naše.
        if (Number(pole.dataset.p) !== cil) return;
        skok(col, srovnany);
        pole.dataset.p = srovnany;
      }, zpozdeni + ODO_KOLO + 40);
    }
    return true;
  }

  /** Směr otáčení se bere z celého čísla, ne z jednotlivé číslice.
      Když hodnota roste, jdou všechna kola nahoru, i to, které při tom
      přeskočí přes nulu. Tak se chová počítadlo na jedné hřídeli. */
  function smerZmeny(stary, novy) {
    var a = String(stary || '').replace(/[^0-9]/g, '');
    var b = String(novy || '').replace(/[^0-9]/g, '');
    if (!a || a === b) return 1;
    if (a.length !== b.length) return b.length > a.length ? 1 : -1;
    return b > a ? 1 : -1;
  }

  function doskok(el, za) {
    clearTimeout(el.__doskok);
    el.__doskok = setTimeout(function () {
      el.classList.remove('doskok');
      void el.offsetWidth;
      el.classList.add('doskok');
      el.__doskok = setTimeout(function () { el.classList.remove('doskok'); }, 260);
    }, za);
  }

  /** Nastaví prvek na text a číslice do něj protočí. Text je hotový
      řetězec včetně mezer v tisících, ne číslo: kde se dělí tisíce
      a jak se píše čas, ví data.js, ne pohyb. */
  function odometr(el, text) {
    if (!el) return;
    text = String(text);
    if (el.dataset.odo === text) return;

    var okamzite = bezPohybu();
    var smer = smerZmeny(el.dataset.odo, text);
    var stavba = !el.classList.contains('odo') || el.childElementCount !== text.length;

    if (stavba) {
      el.classList.add('odo');
      el.textContent = '';
      for (var i = 0; i < text.length; i++) el.appendChild(policko(text.charAt(i)));
      // Nové počítadlo stojí na nulách a vytočí se nahoru. Je to
      // probuzení přístroje, ne přechod mezi dvěma hodnotami.
      smer = 1;
      void el.offsetWidth;
    }

    var konec = 0;
    for (var j = 0; j < text.length; j++) {
      var pole = el.children[j];
      var znak = text.charAt(j);
      if (jeCifra(znak) === pole.classList.contains('sep')) {
        // Z číslice se stal oddělovač nebo naopak, políčko se přestaví.
        el.replaceChild(policko(znak), pole);
        pole = el.children[j];
      }
      if (!jeCifra(znak)) {
        if (pole.textContent !== znak) pole.textContent = znak;
        continue;
      }
      var zpozdeni = okamzite ? 0 : Math.min(text.length - 1 - j, ODO_STROP) * ODO_KROK;
      if (otoc(pole, Number(znak), smer, zpozdeni, okamzite)) {
        konec = Math.max(konec, zpozdeni + ODO_KOLO);
      }
    }

    el.dataset.odo = text;
    // Západka dosedne, až když poslední kolo dojede.
    if (konec && !okamzite) doskok(el, konec);
  }

  // ============================================================
  // KLAPKOVÉ POČÍTADLO
  //
  // Cedule na nádraží. Horní půlka staré číslice se sklopí přes spodní
  // a pod ní už leží nová. Překlápí se postupně zprava, ne naráz.
  // Kartu i pant kreslí etalon.css, tady přibývá jen padající klapka.
  // ============================================================

  var KLAPKA_CAS = 160;
  var KLAPKA_KROK = 46;
  var KLAPKA_STROP = 4;

  function karta(znak) {
    var f = document.createElement('i');
    var cifra = jeCifra(znak);
    f.className = cifra ? 'flap' : 'flap gap';
    f.textContent = cifra ? znak : '';
    f.dataset.z = cifra ? znak : '';
    return f;
  }

  function klapni(f, novy, okamzite) {
    var stary = f.dataset.z;
    if (stary === undefined) stary = (f.textContent || '').trim();
    f.classList.toggle('gap', novy === '');
    f.textContent = novy;      // pod klapkou už leží nová číslice
    f.dataset.z = novy;
    if (okamzite || stary === novy) return;

    var klapka = document.createElement('i');
    klapka.className = 'klapka';
    var vnitrek = document.createElement('span');
    vnitrek.textContent = stary;
    klapka.appendChild(vnitrek);
    f.appendChild(klapka);
    f.classList.add('klape');
    setTimeout(function () {
      f.classList.remove('klape');
      if (klapka.parentNode) klapka.parentNode.removeChild(klapka);
    }, KLAPKA_CAS + 40);
  }

  function klapky(hostitel, text) {
    if (!hostitel) return;
    text = String(text);
    if (hostitel.dataset.klapky === text) return;

    var okamzite = bezPohybu();
    var prvni = hostitel.firstElementChild;
    var stavba = hostitel.childElementCount !== text.length ||
                 !prvni || !prvni.classList.contains('flap');

    if (stavba) {
      // Jiný počet míst je jiné počítadlo. To se nepřeklápí, to se složí.
      hostitel.textContent = '';
      for (var i = 0; i < text.length; i++) hostitel.appendChild(karta(text.charAt(i)));
      hostitel.dataset.klapky = text;
      return;
    }

    for (var j = 0; j < text.length; j++) {
      var f = hostitel.children[j];
      var znak = text.charAt(j);
      var novy = jeCifra(znak) ? znak : '';
      if ((f.dataset.z || '') === novy) continue;
      var zpozdeni = okamzite ? 0 : Math.min(text.length - 1 - j, KLAPKA_STROP) * KLAPKA_KROK;
      naplanuj(f, novy, zpozdeni, okamzite);
    }
    hostitel.dataset.klapky = text;
  }

  function naplanuj(f, novy, zpozdeni, okamzite) {
    clearTimeout(f.__klap);
    if (!zpozdeni) { klapni(f, novy, okamzite); return; }
    f.__klap = setTimeout(function () { klapni(f, novy, okamzite); }, zpozdeni);
  }

  // ============================================================
  // NÁJEZD OBSAHU
  //
  // Řádky přijedou postupně shora dolů. Pořadí nese --i, zpoždění si
  // dopočítá CSS. Bere se jen první úroveň, aby se nesypaly jednotlivé
  // znaky uvnitř seznamu. Výjimka je mřížka modulů, ta jede po řadách.
  // ============================================================

  var NAJEZD_STROP = 7;

  function rozjezd(korenec, vyber) {
    korenec.querySelectorAll(vyber).forEach(function (skupina) {
      skupina.classList.remove('rozjezd');
      void skupina.offsetWidth;
      [].forEach.call(skupina.children, function (s, i) {
        s.style.setProperty('--i', i);
      });
      skupina.classList.add('rozjezd');
    });
  }

  function najezd(korenec) {
    if (!korenec) return;
    var plocha = korenec.querySelector('.stage') || korenec;
    plocha.classList.remove('najezd');
    void plocha.offsetWidth;   // bez přepočtu by se animace nespustila znovu

    var poradi = 0;
    [].forEach.call(plocha.children, function (d) {
      d.style.setProperty('--i', Math.min(poradi, NAJEZD_STROP));
      if (d.classList.contains('mods')) {
        // Dva sloupce, viz mřížka v obrazovce Nabídka. Značky vedle sebe
        // přijedou spolu, protože leží na jednom řádku.
        var znacky = d.children;
        [].forEach.call(znacky, function (z, i) {
          z.style.setProperty('--i', Math.min(poradi + Math.floor(i / 2), NAJEZD_STROP));
        });
        poradi += Math.ceil(znacky.length / 2);
        return;
      }
      poradi += 1;
    });
    plocha.classList.add('najezd');

    rozjezd(korenec, '.bars');
    rozjezd(korenec, '.phases');
  }

  // ============================================================
  // RUČIČKA
  //
  // Dojede k hodnotě, o kousek přejede a vrátí se. Vteřinovka běžících
  // stopek setrvačnost nemá, tu táhne mechanika, takže jede plynule.
  // ============================================================

  function bezPrechodu(el, co) {
    var puvodni = el.style.transition;
    el.style.transition = 'none';
    co();
    void el.getBoundingClientRect();
    el.style.transition = puvodni;
  }

  function rucicka(el, uhel, plynula) {
    if (!el) return;
    var prvni = el.dataset.uhel === undefined;
    el.classList.toggle('plynula', !!plynula);
    el.classList.remove('hleda');

    // Úhel se nikdy nevrací na nulu, jinak by ručička couvla přes celý
    // ciferník. Sčítá se dál, stejně jako se otáčí skutečná osička.
    var minuly = Number(el.dataset.uhel || 0);
    var rozdil = ((uhel - minuly) % 360 + 540) % 360 - 180;
    var novy = minuly + rozdil;
    el.dataset.uhel = novy;

    function nastav() { el.style.transform = 'rotate(' + novy + 'deg)'; }

    // Plynulá ručička jede mezi dvěma tiky přesně vteřinu, takže první
    // nasazení musí být skok. Jinak by se po vstupu na obrazovku vlekla
    // z výchozí polohy na skutečný čas.
    if (bezPohybu() || (prvni && plynula)) bezPrechodu(el, nastav);
    else nastav();
  }

  /** Přístroj hledá signál. Jediný ukazatel načítání v celé appce. */
  function hleda(el, stav) {
    if (el) el.classList.toggle('hleda', !!stav);
  }

  // ============================================================
  // PRŮBĚH ZVUKU
  //
  // Při nahrávání se čárky hýbou. Když je povolený mikrofon, podle
  // skutečné hlasitosti, jinak podle náhodné chůze, která vypadá stejně
  // a nikoho se na nic neptá. Odmítnutý mikrofon není chyba, jen se
  // o něm mlčí: nahrávání běží dál.
  //
  // Průběh je stav, ne přechod, takže se ani při sníženém pohybu
  // nevypíná. Je to jediná zpráva o tom, že přístroj slyší. Zpomalí se
  // ale tak, aby to bylo počítadlo hlasitosti a ne blikání.
  // ============================================================

  function vlna(hostitel) {
    if (!hostitel) return null;
    var carky = [].slice.call(hostitel.children);
    var ctx = null, analyzer = null, proud = null, data = null;
    var bezi = false, faze = 0, posledni = 0;
    var VYSKA = 26;

    function krok(t) {
      if (!bezi) return;
      requestAnimationFrame(krok);
      var rozestup = bezPohybu() ? 125 : 40;
      if (t - posledni < rozestup) return;
      posledni = t;
      faze += 0.35;

      var hlasitost = 0.5;
      if (analyzer) {
        analyzer.getByteTimeDomainData(data);
        var soucet = 0;
        for (var i = 0; i < data.length; i++) soucet += Math.abs(data[i] - 128);
        hlasitost = Math.min(1, soucet / data.length / 30);
      }
      for (var j = 0; j < carky.length; j++) {
        var sum = Math.sin(faze + j * 0.7) * 0.5 + Math.sin(faze * 1.7 + j) * 0.3;
        var v = Math.abs(sum) * (analyzer ? hlasitost * 1.7 : 0.55 + Math.random() * 0.45);
        // Výška se píše přímo do prvku. Obrazovka Zápisu si čárkám
        // předepisuje klidovou kresbu sama a pravidlo v pohyb.css by
        // ji nepřebilo.
        carky[j].style.height = Math.max(2, Math.round(v * VYSKA)) + 'px';
      }
    }

    function zavri(s) { s.getTracks().forEach(function (t) { t.stop(); }); }

    function mikrofon() {
      var md = navigator.mediaDevices;
      var Zvuk = window.AudioContext || window.webkitAudioContext;
      if (!md || !md.getUserMedia || !Zvuk) return;
      md.getUserMedia({ audio: true }).then(function (s) {
        if (!bezi) { zavri(s); return; }
        proud = s;
        ctx = new Zvuk();
        analyzer = ctx.createAnalyser();
        analyzer.fftSize = 256;
        data = new Uint8Array(analyzer.fftSize);
        ctx.createMediaStreamSource(s).connect(analyzer);
      }).catch(function () {});
    }

    return {
      start: function (sMikrofonem) {
        if (bezi) return;
        bezi = true;
        posledni = 0;
        if (sMikrofonem) mikrofon();
        requestAnimationFrame(krok);
      },
      stop: function () {
        bezi = false;
        analyzer = null;
        data = null;
        if (proud) { zavri(proud); proud = null; }
        if (ctx && ctx.close) { ctx.close().catch(function () {}); }
        ctx = null;
        // Zpátky na rytou klidovou kresbu, kterou drží obrazovka.
        carky.forEach(function (c) { c.style.height = ''; });
      }
    };
  }

  // ============================================================
  // SVĚTLO, KTERÉ SE HÝBE
  //
  // Podpisová vlastnost z docs/03-design.md. Na telefonu to táhne
  // gyroskop, na stole myš. Výsledek jde do jediné proměnné --tilt,
  // kterou etalon.css používá na odlesk oceli. Vlastní překryv se
  // nikam nekreslí: materiál si odlesk vede sám.
  //
  // Rozsah je zhruba -1 až 1 a je malý schválně. Plus minus dvanáct
  // stupňů náklonu je posun odlesku o pár bodů, tedy na hranici
  // vnímatelnosti. Kdyby to bylo víc, je to atrakce.
  // ============================================================

  var svetloBezi = false;
  var cil = 0, ted = 0, snimekBezi = false;

  function posun() {
    // Dojezd, ne skok. Bez tlumení by odlesk kmital s chvěním ruky.
    ted += (cil - ted) * 0.12;
    if (Math.abs(cil - ted) < 0.002) ted = cil;
    document.body.style.setProperty('--tilt', ted.toFixed(3));
    // Když telefon leží, nemá co počítat.
    if (svetloBezi && ted !== cil) requestAnimationFrame(posun);
    else snimekBezi = false;
  }

  function probud() {
    if (snimekBezi || !svetloBezi) return;
    snimekBezi = true;
    requestAnimationFrame(posun);
  }

  function omez(v) { return v < -1 ? -1 : (v > 1 ? 1 : v); }

  function novyCil(v) {
    if (Math.abs(v - cil) < 0.004) return;
    cil = v;
    probud();
  }

  /* Kov je broušený vodorovně, takže odlesk je vodorovný pruh, který
     se posouvá nahoru a dolů. Nejvíc s ním proto pohne předozadní
     náklon. Boční náklon jím sveze podél vlákna, kde je odlesk stejně
     rozmazaný, a proto váží míň. Klid je telefon v ruce, tedy asi
     pětačtyřicet stupňů. */
  function zNaklonu(e) {
    if (e.beta === null || e.beta === undefined) return;
    var pred = (e.beta - 45) / 14;
    var bok = (e.gamma || 0) / 14;
    novyCil(omez(pred * 0.7 + bok * 0.3));
  }

  function zMysi(e) {
    var svisle = (e.clientY / window.innerHeight - 0.5) * 2;
    var vodorovne = (e.clientX / window.innerWidth - 0.5) * 2;
    novyCil(omez(svisle * 0.7 + vodorovne * 0.3));
  }

  function svetlo(zapnout) {
    if (!zapnout || bezPohybu()) {
      svetloBezi = false;
      window.removeEventListener('deviceorientation', zNaklonu);
      window.removeEventListener('pointermove', zMysi);
      cil = 0;
      ted = 0;
      // Proměnná se nevynuluje, ale vrátí stylu. Ten ji drží na nule
      // a při sníženém pohybu ji tam zamkne.
      document.body.style.removeProperty('--tilt');
      return;
    }
    if (svetloBezi) return;
    svetloBezi = true;
    window.addEventListener('deviceorientation', zNaklonu);
    window.addEventListener('pointermove', zMysi, { passive: true });
  }

  /** iOS se od verze 13 ptá na povolení a odpoví jen na dotaz vyvolaný
      doteknutím. Posluchač je nasazený tak jako tak, bez povolení se
      jen nikdy neozve a zůstane myš. */
  function povolNaklon() {
    svetlo(true);
    var D = window.DeviceOrientationEvent;
    if (D && typeof D.requestPermission === 'function') {
      D.requestPermission().catch(function () {});
    }
  }

  // Systémové nastavení se dá přepnout za běhu. Když se přepne,
  // světlo zhasne, ať se nemusí appka restartovat.
  if (mensiPohyb && mensiPohyb.addEventListener) {
    mensiPohyb.addEventListener('change', function () {
      if (bezPohybu()) svetlo(false);
    });
  }

  // ============================================================
  // DROBNOSTI
  // ============================================================

  /** Zamítnutí. Prvek zavrtí hlavou, dvakrát, krátce. */
  function zamitni(el) {
    if (!el) return;
    el.classList.remove('zamitnuto');
    void el.offsetWidth;
    el.classList.add('zamitnuto');
    setTimeout(function () { el.classList.remove('zamitnuto'); }, 400);
  }

  /** Číslice, která právě tikla. Dosedne shora, nebliká. */
  function tikni(el) {
    if (!el) return;
    el.classList.remove('tika');
    void el.offsetWidth;
    el.classList.add('tika');
  }

  /** Nová položka se do seznamu zasune. */
  function pridej(rodic, prvek, kam) {
    if (!rodic || !prvek) return;
    if (kam === 'nahoru' && rodic.firstChild) rodic.insertBefore(prvek, rodic.firstChild);
    else rodic.appendChild(prvek);
    if (bezPohybu()) return;
    prvek.classList.add('prirustek');
    setTimeout(function () { prvek.classList.remove('prirustek'); }, 380);
  }

  /** Smazaná vyjede stranou a teprve pak zmizí z dokumentu. */
  function odeber(prvek, hotovo) {
    if (!prvek) { if (hotovo) hotovo(); return; }
    function pryc() {
      if (prvek.parentNode) prvek.parentNode.removeChild(prvek);
      if (hotovo) hotovo();
    }
    if (bezPohybu()) { pryc(); return; }
    prvek.classList.add('ubytek');
    setTimeout(pryc, 320);
  }

  /** Obecné plynulé počítadlo pro věci, které nejsou číslice, třeba
      šířku pruhu nebo výšku hladiny. Dojezd, ne rovnoměrný běh. */
  function dojed(od, do_, delka, krok) {
    if (typeof krok !== 'function') return;
    if (bezPohybu() || !(delka > 0)) { krok(do_); return; }
    var zacatek = 0;
    function snimek(t) {
      if (!zacatek) zacatek = t;
      var p = Math.min(1, (t - zacatek) / delka);
      krok(od + (do_ - od) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(snimek);
    }
    requestAnimationFrame(snimek);
  }

  window.Etalon.pohyb = {
    odometr: odometr,
    klapky: klapky,
    najezd: najezd,
    rucicka: rucicka,
    hleda: hleda,
    vlna: vlna,
    svetlo: svetlo,
    povolNaklon: povolNaklon,
    zamitni: zamitni,
    tikni: tikni,
    pridej: pridej,
    odeber: odeber,
    dojed: dojed,
    bezPohybu: bezPohybu
  };
})();
