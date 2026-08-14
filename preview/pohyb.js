/* ============================================================
   Etalon, obsluha pohybu.

   pohyb.css umí přechody a klíčové snímky. Tenhle soubor umí to, co CSS
   neumí: protočit kolo počítadla na správnou číslici, otočit ručičku
   o vypočítaný úhel, rozložit zpoždění po řádcích a přečíst náklon
   telefonu. Nic tady nekreslí obsah, jen s ním hýbe.

   Pravidlo, které platí na celý soubor: pohyb se nikdy nevypíná.
   Systémové snížení pohybu appka vědomě ignoruje a plochý režim je jen
   vzhled, rozhodnutí Davida ze 14. srpna (docs/16-backlog.md, položka
   7): animace a efekty běží všude, bez omezení a výjimek.

   Druhé pravidlo: každá funkce se smí spustit kolikrát chce. Moduly
   volají kresli() při každé změně dat, takže odometr i klapky nejdřív
   porovnají, co už na obrazovce stojí, a když se nic nezměnilo, nehnou
   se. Bez toho by se počítadlo protáčelo pořád dokola.

   Co se odsud dá zavolat:

     odometr(el, text)        hlavní číslo, protočí se po kolech
     cislo(el, text)          tiché číslo, přestaví se jen změněný kus
     zmena(el, text)          tiché číslo, které ukáže směr změny
     klapky(el, text)         cedule na nádraží
     najezd(pohled)           příchod celé obrazovky po lamelách
     lamely(plocha)           totéž na libovolnou plochu uvnitř
     prechod(stary, novy, zpet)  odchod jedné obrazovky a příchod druhé
     rucicka(el, uhel, plynula)  budík
     hleda(el, stav)          rozkmitaná ručička místo načítání
     kontrolka(el, sviti)     doutnavka, naběhne a dohasne
     drzeni(el, prah, hotovo) dlouhý stisk, vrací funkci na odvázání
     chyba(el, jeChyba)       špatně vyplněné pole
     zamackni(el)             zamáčknutí řádku bez prstu
     odraz(el, smer)          doraz seznamu
     zamitni(el)              nemožný úkon
     tikni(el)                číslice, která právě tikla
     pridej / odeber          řádek do seznamu a ze seznamu
     dojed(od, kam, ms, krok) plynulé počítadlo čehokoli
     vlna(el)                 průběh zvuku, vrací start a stop
     svetlo(zapnout)          odlesk podle náklonu
     bezPohybu()              vždycky false, vypínače pohybu už nejsou

   Odezva na dotek se nevolá. Sedí na dokumentu jako delegace a chytá
   všechno, co se dá zmáčknout, i to, co v DOM vznikne až za hodinu.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  // Brána zkratek zůstala kvůli 21 místům, která se jí ptají, ale je
  // trvale otevřená: dřív hlídala systémové snížení pohybu a plochý
  // režim, dnes pohyb nevypíná nic. Rozhodnutí Davida ze 14. srpna
  // (docs/16-backlog.md, položka 7). Záhlazovací stuby v modulech
  // (bezPohybu: return true) se schválně nemění: použijí se, jen když
  // pohyb.js v sestavení chybí, a pak je zkratka jediné, co dává smysl.
  function bezPohybu() { return false; }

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
  // TICHÉ ČÍSLO
  //
  // Odometr je na hlavní číslo obrazovky. Číslo, které se mění každou
  // vteřinu, by se protáčelo pořád dokola, takže má tišší variantu:
  // přestaví se jen ta část zápisu, která se opravdu změnila, a ta
  // dosedne shora jako číslice na vodoměru.
  //
  // Změněný kus se pozná porovnáním od začátku, ne od konce. Číslo
  // roste zprava, takže společný začátek je ta část, která se
  // nepohnula, a je jedno, jestli přibyl řád nebo ubyl.
  //
  // Číslo, které se nezměnilo, se nesmí hnout. Proto se porovnává
  // proti zapsané hodnotě, ne proti tomu, co je zrovna v textu:
  // v textu už leží obal <i>, který si tahle funkce sama vyrobila.
  // ============================================================

  function shodnyZacatek(a, b) {
    var i = 0;
    while (i < a.length && i < b.length && a.charAt(i) === b.charAt(i)) i++;
    return i;
  }

  /** Přepíše číslo a rozhýbe jen tu část, která se změnila. Třída je
      jméno pohybu, kterým změněný kus dosedne. */
  function tichaZmena(el, text, trida) {
    if (!el) return;
    text = String(text);
    var stary = el.dataset.cislo;
    if (stary === text) return;
    el.dataset.cislo = text;

    // Po odometru zůstávají v prvku válce číslic. Tiché číslo je prostý
    // text, takže se odometr nejdřív rozebere, jinak by se počítadlo
    // pokoušelo točit kolem, které už neexistuje.
    if (el.classList.contains('odo')) {
      el.classList.remove('odo');
      delete el.dataset.odo;
    }

    var shoda = (stary === undefined || bezPohybu()) ? text.length :
      shodnyZacatek(stary, text);

    el.textContent = '';
    if (shoda) el.appendChild(document.createTextNode(text.slice(0, shoda)));
    if (shoda < text.length) {
      var zmeneny = document.createElement('i');
      zmeneny.className = trida;
      zmeneny.textContent = text.slice(shoda);
      el.appendChild(zmeneny);
    }
  }

  /** Tiché číslo bez směru. Číslice dosedne shora, jako na vodoměru. */
  function cislo(el, text) { tichaZmena(el, text, 'tika'); }

  /** Tiché číslo se směrem. Když hodnota roste, změněná číslice přijede
      zespodu, protože kolo se otočilo nahoru. Když klesá, shora.
      Je to totéž sdělení jako přírůstek a úbytek v seznamu, jen na
      jedné číslici. */
  function zmena(el, text) {
    if (!el) return;
    var smer = smerZmeny(el.dataset.cislo, String(text));
    tichaZmena(el, text, smer < 0 ? 'klesa' : 'roste');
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
  // PŘÍCHOD PO LAMELÁCH
  //
  // Prvky přijedou postupně shora dolů. Pořadí nese --i, zpoždění si
  // dopočítá CSS. Bere se jen první úroveň, aby se nesypaly jednotlivé
  // znaky uvnitř seznamu. Výjimka je mřížka modulů, ta jede po řadách.
  //
  // Strop na počet kroků je tady, ne v CSS, protože CSS neumí říct
  // "od pátého dál už všichni spolu". Spočítáno: pět kroků po 32 ms
  // a k tomu dojezd 0.28 s je 0.44 s. Šestý krok by rozpočet 0.45 s
  // přetáhl, a to i kdyby prvků bylo dvacet.
  // ============================================================

  var NAJEZD_STROP = 5;
  var ROZJEZD_STROP = 5;   // řady vedle sebe, krok 26 a 36 ms, viz pohyb.css
  var PRICHOD_HOTOV = 520;   // nejdelší lamela je 440 ms, zbytek je rezerva

  /** Sundá spouštěcí třídu, jakmile příchod dojede.

      Není to úklid pro pořádek, je to oprava. Lamely mají výplň both,
      takže po dojezdu drží svůj poslední snímek napořád, a ten snímek
      je zápis do animace, který přebije animaci komponenty. Kontrolka
      pod plochou s lamelami by tak po příchodu přestala pulzovat
      a zůstala by svítit, protože poslední snímek lamely je plný jas.
      Klidový stav je přitom stejný jako poslední snímek, takže sundání
      třídy nic nezmění, jen uvolní prvek jeho vlastnímu pohybu. */
  function uklidPo(el, trida) {
    clearTimeout(el.__uklid);
    el.__uklid = setTimeout(function () { el.classList.remove(trida); }, PRICHOD_HOTOV);
  }

  function rozjezd(korenec, vyber) {
    korenec.querySelectorAll(vyber).forEach(function (skupina) {
      skupina.classList.remove('rozjezd');
      void skupina.offsetWidth;
      [].forEach.call(skupina.children, function (s, i) {
        s.style.setProperty('--i', Math.min(i, ROZJEZD_STROP));
      });
      skupina.classList.add('rozjezd');
      uklidPo(skupina, 'rozjezd');
    });
  }

  /** Nasadí příchod po lamelách na děti libovolné plochy. Používá se
      na seznam, který se přestavěl, a na obsah vysouvací plochy, tedy
      všude, kde přijde obsah, ale obrazovka zůstává.

      Na jednu plochu patří jen jedna spouštěcí třída. Kdyby na téže
      ploše seděl najezd i lamely, měly by prvky dvě animace téhož a
      poslední pravidlo v souboru by tu první umlčelo. */
  function lamely(plocha) {
    if (!plocha) return;
    plocha.classList.remove('lamely');
    void plocha.offsetWidth;   // bez přepočtu by se animace nespustila znovu
    [].forEach.call(plocha.children, function (d, i) {
      d.style.setProperty('--i', Math.min(i, NAJEZD_STROP));
    });
    plocha.classList.add('lamely');
    uklidPo(plocha, 'lamely');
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
    uklidPo(plocha, 'najezd');

    rozjezd(korenec, '.bars');
    rozjezd(korenec, '.phases');
  }

  // ============================================================
  // PŘECHOD MEZI OBRAZOVKAMI
  //
  // Dvě lamely, ne prolnutí. Stará karta odjede stejným směrem, kterým
  // přijíždí nová, takže se celý štos posune naráz: hlouběji nahoru,
  // zpátky dolů. Příchod nové karty si drží rám v app.css, tady je
  // druhá polovina, tedy odchod té staré, a rozjezd obsahu.
  //
  // Odcházející pohled už nemá třídu on, takže je schovaný. Třída
  // odchazi ho na dobu odchodu vrátí do kresby a pak se musí sundat,
  // jinak by zůstal ležet přes appku napořád. Úklid dělá časovač,
  // ne animationend: ten se neozve, když se mezitím obrazovka přepne
  // znovu a animace se restartuje nebo utne.
  // ============================================================

  var ODCHOD = 340;   // musí sedět na --t-prichod v pohyb.css

  function prechod(stary, novy, zpet) {
    if (stary && stary !== novy) {
      clearTimeout(stary.__odchod);
      // Odcházející pohled tady přestává být ten aktuální. Kdyby si
      // třídu on nechal, kreslil by se přes novou obrazovku dál a jeho
      // příchod, který je na on navázaný, by přebil tenhle odchod.
      stary.classList.remove('on', 'zpet');
      stary.classList.remove('odchazi', 'odchazi-zpet');
      if (!bezPohybu()) {
        void stary.offsetWidth;
        stary.classList.add(zpet ? 'odchazi-zpet' : 'odchazi');
        stary.__odchod = setTimeout(function () {
          stary.classList.remove('odchazi', 'odchazi-zpet');
        }, ODCHOD + 40);
      }
    }
    najezd(novy);
  }

  // ============================================================
  // RUČIČKA
  //
  // Dojede k hodnotě, o kousek přejede a vrátí se. Vteřinovka běžících
  // vteřin setrvačnost nemá, tu táhne mechanika, takže jede plynule.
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
  // Průběh je stav, ne přechod: je to jediná zpráva o tom, že přístroj
  // slyší, a nikdy se nevypíná.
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
      // Proměnná se nevynuluje, ale vrátí stylu, který ji drží na nule.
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

  // Posluchač na přepnutí systémového snížení pohybu tady býval a už
  // není: appka na to nastavení vědomě nereaguje. Světlo vypíná jen
  // páčka Pohyblivé světlo v Nastavení, to je volba člověka v appce.

  // ============================================================
  // ODEZVA NA DOTEK
  //
  // Jedno místo pro celou appku. Prst dopadne kamkoli, tady se najde
  // nejbližší prvek, který se dá zmáčknout, a dostane třídu stisk.
  // Delegace na dokumentu, ne posluchač na každém prvku: sedmdesát
  // prvků s data-akce a čtyřicet s data-go vzniká a zaniká při každém
  // překreslení a navazovat je po jednom by znamenalo je taky po
  // jednom odvazovat.
  //
  // Vizuál není tady. Řádek se zamáčkne do desky podle pohyb.css,
  // materiál podle etalon.css. Tahle část jen dává a bere třídu.
  //
  // Dvě věci, na kterých odezva na dotek vždycky ztroskotá:
  //
  // 1. Rolování. Prst, který jede po seznamu, nemačká, jen projíždí.
  //    Jakmile se posune přes práh, nebo si prohlížeč gesto vezme pro
  //    rolování a pošle pointercancel, stav padá okamžitě. Bez toho by
  //    za prstem zůstávaly rozsvícené řádky.
  //
  // 2. Krátké ťuknutí. Když stisk a zvednutí přijdou v jednom snímku,
  //    nebylo by vidět nic. Proto stav drží nejmíň MIN_STISK, tedy asi
  //    pět snímků: dost na to, aby se odezva stihla vykreslit, málo na
  //    to, aby zdržovala ruku.
  // ============================================================

  // Co se v téhle appce mačká. Tři značky úkonu, které si zavedl rám,
  // a k tomu materiál, který se mačká sám od sebe, protože je to
  // tlačítko, páčka nebo knoflík.
  var MACKATELNE = '[data-go],[data-akce],[data-back],[data-i],[data-paka],' +
    'button,.pill,.lever,.knob,.medallion,.uchop';

  var PRAH_ROLOVANI = 10;   // bodů, po kterých je z dotyku rolování
  var MIN_STISK = 90;       // aby bylo i to nejkratší ťuknutí vidět

  var stisknuty = null;
  var stiskOd = 0;
  var stiskX = 0;
  var stiskY = 0;

  /** Dočkání zbytku minimální doby si drží každý prvek sám, na sobě.
      Jeden sdílený časovač by nestačil: kdo ťukne dvakrát rychle po
      sobě, zruší druhým stiskem úklid toho prvního a první prvek
      zůstane rozsvícený napořád. Stalo se to na uchopu šuplíku
      v Nastavení, kde ťuknutí a hned tah jdou po sobě do 90 ms. */
  function pustStisk(hned) {
    var el = stisknuty;
    if (!el) return;
    stisknuty = null;
    clearTimeout(el.__pustit);
    var zbyva = hned ? 0 : MIN_STISK - (Date.now() - stiskOd);
    if (zbyva <= 0) { el.classList.remove('stisk'); return; }
    el.__pustit = setTimeout(function () { el.classList.remove('stisk'); }, zbyva);
  }

  function chytStisk(e) {
    pustStisk(true);
    if (e.button > 0) return;   // pravé tlačítko myši nemačká
    var kam = e.target;
    if (!kam || !kam.closest) return;
    // V psacím poli prst nemačká, ten staví kurzor.
    if (kam.closest('input, textarea, select')) return;
    var el = kam.closest(MACKATELNE);
    if (!el) return;
    stisknuty = el;
    stiskOd = Date.now();
    stiskX = e.clientX;
    stiskY = e.clientY;
    clearTimeout(el.__pustit);   // jen svůj vlastní úklid, cizí ne
    el.classList.add('stisk');
  }

  function hlidejStisk(e) {
    if (!stisknuty) return;
    if (Math.abs(e.clientX - stiskX) > PRAH_ROLOVANI ||
        Math.abs(e.clientY - stiskY) > PRAH_ROLOVANI) pustStisk(true);
  }

  function nasadOdezvu() {
    var chytat = { passive: true, capture: true };
    document.addEventListener('pointerdown', chytStisk, chytat);
    document.addEventListener('pointermove', hlidejStisk, chytat);
    document.addEventListener('pointerup', function () { pustStisk(false); }, chytat);
    ['pointercancel', 'contextmenu'].forEach(function (jmeno) {
      document.addEventListener(jmeno, function () { pustStisk(true); }, chytat);
    });
    // Rolování ruší stisk i tehdy, když se prst skoro nepohnul: obsah
    // ujel pod ním a prvek už není tam, kam se ťuklo.
    document.addEventListener('scroll', function () { pustStisk(true); }, chytat);
    // Přepnutí do jiné appky nechá prst viset. Zvednutí už nikdy
    // nepřijde, takže se stav pouští při ztrátě okna.
    window.addEventListener('blur', function () { pustStisk(true); });
  }

  // ============================================================
  // DRŽENÍ
  //
  // Podržení neskáče, roste. Prvek se pod prstem po celou dobu prahu
  // zamačkává, takže je vidět, jak se úkon plní, a kdo pustí dřív, ví,
  // že ho nespustil. Když se práh naplní, západka přeskočí a prvek
  // cvakne přes klidovou polohu zpátky.
  //
  // Doba zamáčknutí se zapisuje přímo na prvek, aby seděla na skutečný
  // práh toho gesta. Medailon spouští zápis po 420 ms, nabídka může
  // chtít jiný čas, a zamáčknutí musí dosednout přesně s ním, ne dřív
  // a ne později: jinak by ruka viděla něco jiného, než co se stane.
  //
  // Tah držení ruší. Prst, který se rozjel, chce rolovat nebo otáčet
  // medailonem, a nic z toho není dlouhý stisk.
  // ============================================================

  var DRZENI_PRAH = 420;
  var POSUN_ZRUSI = 12;

  function drzeni(el, prah, hotovo) {
    if (!el || typeof hotovo !== 'function') return function () {};
    prah = prah > 0 ? prah : DRZENI_PRAH;

    var casovac = null;
    var drzi = false;
    var odX = 0;
    var odY = 0;

    function pust(naplnilo) {
      clearTimeout(casovac);
      if (!drzi) return;
      drzi = false;
      el.classList.remove('drzi');
      if (!naplnilo || bezPohybu()) return;
      el.classList.remove('cvaklo');
      void el.offsetWidth;
      el.classList.add('cvaklo');
      setTimeout(function () { el.classList.remove('cvaklo'); }, 240);
    }

    function dolu(e) {
      if (e.button > 0) return;
      drzi = true;
      odX = e.clientX;
      odY = e.clientY;
      el.style.setProperty('--t-drzeni', prah + 'ms');
      el.classList.add('drzi');
      clearTimeout(casovac);
      casovac = setTimeout(function () { pust(true); hotovo(); }, prah);
    }

    function tah(e) {
      if (!drzi) return;
      if (Math.abs(e.clientX - odX) > POSUN_ZRUSI ||
          Math.abs(e.clientY - odY) > POSUN_ZRUSI) pust(false);
    }

    function nahoru() { pust(false); }

    el.addEventListener('pointerdown', dolu);
    el.addEventListener('pointermove', tah, { passive: true });
    el.addEventListener('pointerup', nahoru);
    el.addEventListener('pointercancel', nahoru);
    el.addEventListener('pointerleave', nahoru);

    return function () {
      pust(false);
      el.removeEventListener('pointerdown', dolu);
      el.removeEventListener('pointermove', tah);
      el.removeEventListener('pointerup', nahoru);
      el.removeEventListener('pointercancel', nahoru);
      el.removeEventListener('pointerleave', nahoru);
    };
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

  /** Kontrolka. Vlákno má hmotu, takže se nerozsvítí ani nezhasne
      skokem: naběhne a dohasne. Stav, který se nezměnil, se nehýbe.
      Bez té podmínky by kontrolka dohasínala pokaždé, když modul
      překreslí obrazovku, a to je jednou za vteřinu. */
  function kontrolka(el, sviti) {
    if (!el) return;
    sviti = !!sviti;
    var svitila = !el.classList.contains('off');
    el.classList.toggle('off', !sviti);
    if (svitila === sviti || bezPohybu()) return;
    el.classList.remove('nabiha', 'hasne');
    void el.offsetWidth;
    el.classList.add(sviti ? 'nabiha' : 'hasne');
    setTimeout(function () { el.classList.remove('nabiha', 'hasne'); }, 340);
  }

  /** Zamáčknutí naslepo. Když appka potvrzuje řádek sama, projede jím
      totéž ztmavnutí, jaké by pod ním nechal prst. */
  function zamackni(el) {
    if (!el || bezPohybu()) return;
    el.classList.remove('zamacknuto');
    void el.offsetWidth;
    el.classList.add('zamacknuto');
    setTimeout(function () { el.classList.remove('zamacknuto'); }, 340);
  }

  /** Špatně vyplněné pole. Zavrtí hlavou a linka pod ním zůstane plná,
      dokud se do pole nesáhne. Značka je trvalá schválně: zavrtění
      trvá třetinu vteřiny a kdo se na obrazovku vrátí za minutu, musí
      pořád vidět, které pole to bylo. */
  function chyba(el, jeChyba) {
    if (!el) return;
    if (jeChyba === false) { el.classList.remove('chyba'); return; }
    el.classList.add('chyba');
    zamitni(el);
    if (el.dataset.hlidano) return;
    el.dataset.hlidano = '1';
    el.addEventListener('input', function () { el.classList.remove('chyba'); });
  }

  /** Doraz seznamu. Obsah cukne proti směru jízdy a vrátí se, jako
      když zásuvka narazí na zadní stěnu. Směr je 1 dolů, -1 nahoru. */
  function odraz(el, smer) {
    if (!el || bezPohybu()) return;
    el.style.setProperty('--odraz', smer < 0 ? -1 : 1);
    el.classList.remove('odrazil');
    void el.offsetWidth;
    el.classList.add('odrazil');
    setTimeout(function () { el.classList.remove('odrazil'); }, 300);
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

  // Odezva na dotek se nikde nevolá, ta se jen nasadí. Musí být na
  // dokumentu dřív, než se objeví první obrazovka, jinak by první
  // ťuknutí do appky nemělo pod prstem nic.
  nasadOdezvu();

  window.Etalon.pohyb = {
    odometr: odometr,
    cislo: cislo,
    zmena: zmena,
    klapky: klapky,
    najezd: najezd,
    lamely: lamely,
    prechod: prechod,
    rucicka: rucicka,
    hleda: hleda,
    kontrolka: kontrolka,
    drzeni: drzeni,
    chyba: chyba,
    zamackni: zamackni,
    odraz: odraz,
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
