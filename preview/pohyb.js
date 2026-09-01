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
     stagger(prvky, odkud)    postupné zpoždění sledu, vrací nejvyšší krok
     presun(el, prestav)      prvek dojede tam, kam ho přestavba posunula
     prerovnej(rodic, prestav)  totéž pro celý seznam, tabulku nebo mřížku
      prepni(graf, smer, prestav)  přepnutí polohy grafu
      spocti(el)               hlavní číslo, spočte se před očima
      vlna(el)                 průběh zvuku, vrací start a stop
     svetlo()                 prázdné dveře, odlesk podle náklonu zrušila
                              doktrína 20. srpna, viz oddíl SVĚTLO níž
     bezPohybu()              vždycky false, vypínače pohybu už nejsou

   Dvě věci se nevolají, ty se nasadí samy na dokument a chytají
   i to, co v DOM vznikne až za hodinu:

     odezva na dotek   třída stisk na cokoliv, co se dá zmáčknout
     doraz seznamu     odraz na konci plochy, viz odraz() níž

   Doraz se nasazuje sám od 17. srpna. Do té doby měla appka klíčové
   snímky odrazu v pohyb.css a funkci odraz() tady, ale ani jedno volání
   v celé appce, takže se seznam na konci nikdy neodrazil. Změřeno
   v prohlížeči, ne odhadnuto.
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
  // COUNT-UP HLAVNÍHO ČÍSLA
  //
  // Třetí pravidlo interactivity vlny 4 (docs/23-vlna4-promakanost.md,
  // rozhodnutí 4): hlavní číslo obrazovky se spočte před očima. Jednou
  // při příchodu, ne při každém překreslení: číslo, které se přepisuje
  // každou vteřinu, by se přepočítávalo pořád dokola a z přístroje by
  // byl kolotoč.
  //
  // Spouštěč je najezd(), tedy přesně ten okamžik, kdy modul už obsah
  // dopsal a karta teprve přijíždí: jdi() v app.js kreslí dřív (řádek
  // 843) a příchod nasazuje potom (řádek 848). Nájezd se ale pustí i
  // znovu z prekresli() v app.js (řádek 910) do okna po vstupu, proto si
  // každý prvek pamatuje, kdy naposledy počítal: druhé spuštění těsně po
  // prvním je no-op.
  //
  // Start od třetiny, ne od nuly. Zadání dovoluje obojí a třetina je tu
  // schválně: drží počet číslic cíle, takže šířka zápisu během děje
  // nestoupá a sousedé na řádce se nehýbou. Jistota navíc: na dobu děje
  // se šířka prvku zafixuje min-width a vrátí se, až číslo stojí na
  // původní hodnotě. Tabular-nums (.hero v etalon.css) dělá z každé
  // číslice stejně širokou značku, takže ani samotný zápis neposkakuje.
  //
  // Co se NEPOČÍTÁ. Počítadlo odometru se protáče samo (viz výš). Hodnota,
  // která číslem není, zůstane stát ("Over a year", čas "00:12", kde
  // dvojtečka dělá z číslic čas, ne počet). Desetinná místa taky: formát
  // drží data.js a ten zaokrouhluje na celky, takže mezihodnota by lhala.
  // A prvek s víc než jedním číslem uvnitř se nechá být, protože nejde
  // poznat, které z nich je to hlavní.
  // ============================================================

  var POCET_DOBA = 300;   // standard count-up, docs/23-vlna4-promakanost.md

  /** Zápis holého čísla: volitelné znaménko a pak číslice, mezi nimi
      tisícové oddělovače. Všechno ostatní (čas, slovo, desetinná čárka)
      tím neprojde. */
  var POCET_ZAPIS = /^[+-]?[0-9][0-9 ,\u00a0]*$/;

  /** Formát čísla. Čte se ZA BĚHU: data.js není tenhle soubor, mohlo
      mezitím dojít k překladu nebo jiné úpravě. Když formátovač chybí,
      tisícové skupiny oddělí mezera. */
  function formatPocet(n) {
    var d = window.Etalon.data;
    if (d && typeof d.cislo === 'function') return d.cislo(n);
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  /** Nejhlouběji položené prvky, jejichž celý text je holé číslo.
      Hlavní číslo může stát přímo v .hero nebo ve značce uvnitř, vedle
      jednotky, takže se hledá list, ne celý obal. */
  function ciselneListy(el, nalez) {
    var deti = el.children;
    if (!deti.length && POCET_ZAPIS.test((el.textContent || '').trim())) {
      nalez.push(el);
      return nalez;
    }
    for (var i = 0; i < deti.length; i++) {
      if (deti[i].nodeType === 1) ciselneListy(deti[i], nalez);
    }
    return nalez;
  }

  /** Spočte jedno číslo před očima: od třetiny hodnoty na celou za
      300 ms, křivka standard easeInOut. Poslední snímek vrátí PŘESNĚ
      původní řetězec, aby konečný zápis nezávisel na formátovači: co
      tam modul napsal, to tam zůstane. */
  function spocti(el) {
    if (!el || bezPohybu()) return false;
    // Odometr má svá kola a počítá si sám; sahat mu do textu znamenalo
    // by rozbít válce, které projíždějí.
    if (el.classList.contains('odo') || el.dataset.odo !== undefined) return false;
    // Skryté hlavní číslo (přepnutá větev obrazovky) se nepočítá: nebylo
    // by vidět a změřená nula by rozházela fixaci šířky níž.
    if (!(el.offsetWidth || el.offsetHeight || el.getClientRects().length)) return false;
    var ted = Date.now();
    if (ted - Number(el.__spocteno || 0) < 1200) return false;
    var listy = ciselneListy(el, []);
    if (listy.length !== 1) return false;
    var cilEl = listy[0];
    var cisty = (cilEl.textContent || '').trim().replace(/[ ,\u00a0]/g, '');
    var m = /^([+-]?)([0-9]+)$/.exec(cisty);
    if (!m) return false;
    var cil = parseInt(m[2], 10);
    if (!isFinite(cil)) return false;
    el.__spocteno = ted;
    var start = Math.max(0, Math.round(cil / 3));
    if (start >= cil) return false;   // jednociferná hodnota nemá co spočítat

    var znamenko = m[1];
    var puvodni = cilEl.textContent;
    // Fixace šířky proti posunu rozvržení. Mezihodnota je nikdy neširší
    // než cíl (větší číslo se skupinami nikdy nevypíše kratším zápisem),
    // takže stačí min-width a řádka kolem stojí při starém rozměru.
    var sirka = 0;
    try { sirka = cilEl.getBoundingClientRect().width; } catch (e) {}
    var displayZmenen = false;
    try {
      // Inline značce by width nic neudělala; inline-block sedí do téže
      // řádky a baseline zůstává, takže sousedy nehne ničím jiným.
      if (sirka > 0 && getComputedStyle(cilEl).display === 'inline') {
        cilEl.style.display = 'inline-block';
        displayZmenen = true;
      }
    } catch (e) {}
    if (sirka > 0) cilEl.style.minWidth = sirka + 'px';

    function dosadni() {
      cilEl.textContent = puvodni;
      if (sirka > 0) cilEl.style.removeProperty('min-width');
      if (displayZmenen) cilEl.style.removeProperty('display');
    }

    cancelAnimationFrame(el.__pocetRam);
    var zacatek = 0;
    function snimek(t) {
      if (!zacatek) zacatek = t;
      var p = Math.min(1, (t - zacatek) / POCET_DOBA);
      // Standardní easeInOut, kubika odpovídající --ease z etalon.css
      // (cubic-bezier(0.4, 0, 0.2, 1)): zpomalí na startu, dorazí
      // plynule, žádný překmit, protože číslo ukazuje fakt.
      var e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      if (p < 1) {
        cilEl.textContent = znamenko + formatPocet(start + (cil - start) * e);
        el.__pocetRam = requestAnimationFrame(snimek);
        return;
      }
      el.__pocetRam = 0;
      dosadni();
    }
    el.__pocetRam = requestAnimationFrame(snimek);
    return true;
  }

  /** Count-up všem hlavním číslům pohledu. Volá ho najezd(), tedy jen
      příchod obrazovky; překreslení obsahu se ho nedotkne. */
  function spoctiHlavni(korenec) {
    if (!korenec || !korenec.querySelectorAll) return;
    [].forEach.call(korenec.querySelectorAll('.hero'), spocti);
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

  // ČTYŘI KROKY, NE PĚT, A JE TO OD 21. SRPNA. Strop pohybu klesl
  // z 0.45 s na 420 ms a sled lamel na pěti krocích vycházel na 0.44 s,
  // sloupce na 0.43 s a fázový pásek na 0.46 s. Sráží se to na počtu
  // kroků, ne na době jednoho prvku: pátý krok je stejně poslední, který
  // se čeká, kdežto zkrácený dojezd by byl vidět na každém řádku zvlášť.
  // Nově 0.408 s, 0.404 s a 0.392 s, viz audit na konci pohyb.css.
  var NAJEZD_STROP = 4;
  var ROZJEZD_STROP = 4;   // řady vedle sebe, krok 26 a 28 ms, viz pohyb.css
  // Nejdelší sled příchodu: součástka knihovny, tedy 4 kroky po 32 ms
  // a 0.34 s dojezdu, dohromady 468 ms. Lamely jsou kratší (408 ms).
  var PRICHOD_HOTOV = 520;   // 468 ms sledu a 52 ms rezervy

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
      stagger(skupina.children, 0, ROZJEZD_STROP);
      skupina.classList.add('rozjezd');
      uklidPo(skupina, 'rozjezd');
    });
  }

  /** Nasadí příchod po lamelách na děti libovolné plochy. Používá se
      na seznam, který se přestavěl, a na obsah vysouvací plochy, tedy
      všude, kde přijde obsah, ale obrazovka zůstává.

      Na jednu plochu patří jen jedna spouštěcí třída. Kdyby na téže
      ploše seděl najezd i lamely, měly by prvky dvě animace téhož a
      poslední pravidlo v souboru by tu první umlčelo.

      Druhý údaj je zdroj sledu, viz stagger() níž. Bez něj jede sled od
      prvního řádku dolů, tedy tak, jak se seznam čte; kdo přestavuje
      seznam kolem jednoho řádku, ať pošle jeho pořadové číslo a sousedé
      pojedou od něj ven. */
  function lamely(plocha, odkud) {
    if (!plocha) return;
    plocha.classList.remove('lamely');
    void plocha.offsetWidth;   // bez přepočtu by se animace nespustila znovu
    stagger(plocha.children, odkud);
    plocha.classList.add('lamely');
    uklidPo(plocha, 'lamely');
  }

  /** Nasadí příchod součástkám knihovny uvnitř plochy.

      PROČ TO NEUMÍ LAMELY. Lamely posílají do pohybu PŘÍMÉ DĚTI plochy,
      každé s vlastním pořadím, a to je správně pro seznam, který se
      přestavěl. Součástka knihovny ale leží kdekoli v hloubce: štítek
      je v řádku seznamu, medailonek v hlavě karty, odznak vedle nadpisu.
      Lamely by je nenašly a obal by přijel jako jeden kus.

      PROČ TO NENÍ PRAVIDLO V CSS. Animace zapsaná rovnou na .q-chip by
      se přehrála při každém překreslení seznamu, tedy při každém zápisu,
      a appka by blikala pokaždé, když se něco uloží. Příchod je proto
      třída, kterou někdo nasadí, a tohle je ten někdo. Do 20. srpna
      třídu .prijel nenasazoval nikdo a pohyb.css to o sobě sám
      přiznával; našli to tři agenti nezávisle na sobě.

      Strop je stejný jako u lamel: dvacátá součástka už se do rozpočtu
      0.45 s nevejde a přijede bez zpoždění spolu s devatenáctou. */
  // Výčet se 21. srpna rozšířil o rodiny, které do té doby naskakovaly
  // naráz: položka nabídky, řádek tabulky, krok schodů a řádek osy. Je
  // to totéž zadání jako u štítků, jen se na ně dřív nikdo nepodíval.
  var PRICHOZI = '.q-chip, .q-odznak, .q-avatar, .q-hvezda, .q-karta,'
    + ' .q-papir, .q-alert, .q-polozka, .q-nabidka-polozka,'
    + ' .q-osa-radek, .q-krok, .q-tabulka tbody tr';

  function prijel(plocha, vyber, odkud) {
    if (!plocha) return;
    var kusy = plocha.querySelectorAll(vyber || PRICHOZI);
    stagger(kusy, odkud);
    [].forEach.call(kusy, function (k) {
      k.classList.remove('prijel');
      void k.offsetWidth;   // bez přepočtu by se animace nespustila znovu
      k.classList.add('prijel');
      uklidPo(k, 'prijel');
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
    uklidPo(plocha, 'najezd');

    rozjezd(korenec, '.bars');
    rozjezd(korenec, '.phases');
    // Hlavní číslo se počte při PŘÍCHODU obrazovky, ne při každém
    // překreslení (docs/23-vlna4-promakanost.md, rozhodnutí 4). Tady je
    // to možné: modul už obsah dopsal, takže .hero drží cílovou hodnotu.
    // Znovu puštěný nájezd z prekresli() v app.js zachytí západka
    // __spocteno v spocti().
    spoctiHlavni(korenec);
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

  // BÝVALO 340, ZE DNE PŘED 21. SRPNEM. --t-prichod v pohyb.css tehdy
  // neslo 340 ms (dobu pružiny plachty); od 21. srpna nese 225 ms
  // (MUI enteringScreen, docs/03-design.md řádek 680) a --t-prichod
  // řídí i .view.odchazi > .screen (pohyb.css, "animation: odchod
  // var(--t-prichod)..."). Konstanta se při té změně nepřepsala, takže
  // časovač čekal o 115 ms déle, než animace doopravdy běžela: odjíždějící
  // pohled dojel a stál neviditelný (opacity 0, pointer-events none) ještě
  // 115 ms navíc, než ho tenhle časovač smazal z kresby. Neviditelně, ale
  // zbytečně, a komentář tvrdil hodnotu, kterou soubor už dávno nenesl.
  var ODCHOD = 225;   // musí sedět na --t-prichod v pohyb.css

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
  //
  // Čárka se natahuje transformem, ne výškou. Vypadá to stejně, protože
  // klidová výška každé čárky se změří a měřítko se dopočítá tak, aby
  // vykreslená výška vyšla na bod stejně jako dřív. Rozdíl je v ceně:
  // zápis výšky nutí prohlížeč přepočítat rozložení, a to čtyřicetkrát
  // za vteřinu po celou dobu nahrávání. Změřeno na sestavené appce,
  // dvě vteřiny průběhu: 124 přepočtů rozložení výškou, 4 transformem.
  // Na stole je to jedno, na telefonu je to rozdíl mezi hladkým
  // a trhaným.
  //
  // Když se výška změřit nedá, tedy plocha zrovna není v kresbě, píše
  // se výška jako dřív. Průběh, který se nehýbe, je horší než průběh,
  // který stojí na starší cestě.
  // ============================================================

  function vlna(hostitel) {
    if (!hostitel) return null;
    var carky = [].slice.call(hostitel.children);
    var ctx = null, analyzer = null, proud = null, data = null;
    var bezi = false, faze = 0, posledni = 0;
    var VYSKA = 26;
    var zaklad = null;

    /** Klidová výška každé čárky. Kreslí ji obrazovka Zápisu a je pro
        každou jiná, takže se měřítko musí počítat z ní, ne z průměru. */
    function zmerZaklad() {
      var z = [];
      for (var i = 0; i < carky.length; i++) {
        var h = carky[i].getBoundingClientRect().height;
        if (!(h > 0)) return null;
        z.push(h);
      }
      return z;
    }

    function nastav(i, vyska) {
      if (zaklad) carky[i].style.transform = 'scaleY(' + (vyska / zaklad[i]).toFixed(4) + ')';
      else carky[i].style.height = vyska + 'px';
    }

    /* SNÍMEK SE PLÁNUJE AŽ NA CHVÍLI, KDY SE MÁ KRESLIT.
       Do 30. srpna tu stálo requestAnimationFrame(krok) hned za závorou
       bezi a hned pod ním podmínka, která ten právě naplánovaný snímek
       zahodila. Průběh se překresluje po 40 ms, ale prohlížeč obsluhu
       budil každý snímek, tedy 60krát za vteřinu na stole a 120krát na
       telefonu se 120Hz displejem; dvě třetiny probuzení jen přečetly
       čas a vrátily se.

       Teď se po každé kresbě usne setTimeoutem na celý rozestup a snímek
       se vyžádá teprve na jeho konci. Kreslí se pořád v snímku, tedy
       synchronně s obrazovkou, a skutečná perioda se nemění: i dřív se
       kreslilo na prvním snímku po 40 ms, tedy po 48 ms na 60Hz.
       Změřeno na sestavené appce v Chromiu, dvě vteřiny průběhu bez
       mikrofonu, čtyřiadvacet čárek: 121 zpětných volání před, 81 po
       (41 snímků a 40 timeoutů). Počet skutečných kreseb je v obou
       případech 33, počítáno MutationObserverem přes zápisy do stylu
       čárek, takže se nezměnilo nic než počet marných probuzení.

       Čeká se setTimeoutem, ne dalším snímkem, schválně: na skryté kartě
       prohlížeč snímky nedává vůbec, kdežto timeout doběhne, vyžádá
       snímek a ten přijde, až bude na co kreslit. Zbývající čas se
       přesto pořád počítá (zbyva níž), protože timeout smí doběhnout
       dřív a snímek smí přijít později; závora tak drží rozestup i tehdy,
       když se na čas nedá spolehnout. */
    var cekani = 0;

    function planuj(za) {
      cekani = setTimeout(function () {
        cekani = 0;
        if (bezi) requestAnimationFrame(krok);
      }, za);
    }

    function krok(t) {
      if (!bezi) return;
      // bezPohybu() vrací dneska vždycky false, takže rozestup je 40 ms.
      // Větev na 125 ms tu zůstává, aby se nemuselo hledat druhé místo,
      // kdyby se ztišení pohybu někdy vrátilo.
      var rozestup = bezPohybu() ? 125 : 40;
      var zbyva = rozestup - (t - posledni);
      if (zbyva > 0) { planuj(zbyva); return; }
      planuj(rozestup);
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
        // Měřítko se píše přímo do prvku. Obrazovka Zápisu si čárkám
        // předepisuje klidovou kresbu sama a pravidlo v pohyb.css by
        // ji nepřebilo.
        nastav(j, Math.max(2, Math.round(v * VYSKA)));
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
        // Měří se až tady. Při stavbě obsluhy obrazovka ještě nemusí
        // být v kresbě a změřená nula by poslala měřítko do nekonečna.
        zaklad = zmerZaklad();
        if (sMikrofonem) mikrofon();
        requestAnimationFrame(krok);
      },
      stop: function () {
        bezi = false;
        // Čekání na další kresbu musí pryč hned. Závora bezi ho sice
        // zastaví, ale timeout by do té doby držel obsluhu naživu
        // a při rozestupu 125 ms je to čtvrt vteřiny po konci nahrávání.
        if (cekani) { clearTimeout(cekani); cekani = 0; }
        analyzer = null;
        data = null;
        if (proud) { zavri(proud); proud = null; }
        if (ctx && ctx.close) { ctx.close().catch(function () {}); }
        ctx = null;
        // Zpátky na rytou klidovou kresbu, kterou drží obrazovka.
        carky.forEach(function (c) {
          c.style.transform = '';
          c.style.height = '';
        });
      }
    };
  }

  // ============================================================
  // SVĚTLO, KTERÉ SE HÝBE, TADY UŽ NENÍ
  //
  // Do 30. srpna tu stála celá obsluha náklonu: posluchač
  // deviceorientation, posluchač pointermove, tlumený dojezd
  // v requestAnimationFrame a dotaz na povolení čidla na iOS. Všechno
  // to počítalo jedno číslo a to číslo zapisovalo do --tilt na
  // document.body, snímek co snímek.
  //
  // PROČ TO ŠLO PRYČ. Doktrína ten odlesk zrušila 20. srpna
  // (docs/03-design.md, řádek "Odlesk podle náklonu telefonu":
  // "Zrušeno. Gyroskop se nečte, --tilt se nikam nekreslí."). Ověřeno
  // grepem přes celý repozitář: --tilt je ve stylech třikrát a ani
  // jednou jako čtení. etalon.css:116 ho registruje @property,
  // etalon.css:130 mu dává nulu v :root a etalon.css:2822 je komentář.
  // Žádné pravidlo nemá var(--tilt), takže ten zápis nepřekresloval nic.
  // (Ten komentář v etalon.css o odlesku pořád píše, jako by --tilt
  // pozadí posouvalo. Neposouvá, pravidlo pod ním ho nemá; opravit ho
  // patří tomu, kdo drží etalon.css, ne sem.)
  //
  // CO TO STÁLO. Jeden pohyb ukazovátkem rozjel dojezd, který drží
  // requestAnimationFrame, dokud se ted nedotáhne na cil (krok 0.12,
  // práh 0.002). Změřeno na sestavené appce v Chromiu, čtyřicet událostí
  // pointermove po pětadvaceti milivteřinách, tedy asi vteřina tažení:
  // 97 snímků a 97 zápisů do stylu document.body, které nikdo nečetl.
  // Po odstranění 0 a 0.
  //
  // Registraci @property a nulu v :root nechávám být, ty nejsou moje
  // a nestojí nic: token, který se nečte, se nepřekresluje.
  //
  // DVEŘE ZŮSTÁVAJÍ PRÁZDNÉ, NE ZAVŘENÉ. Volá se to ze tří míst:
  // app.js:1937 (P.svetlo(true) při nasazení nastavení), app.js:2679
  // (P.povolNaklon() po odemčení zámku) a moduly/50-system.js:747
  // (páčka Moving light v Nastavení, P.svetlo(false) nebo
  // P.povolNaklon()). Páčku samotnou drží data.js jako klíč svetlo
  // a obrazovka screens/13-nastaveni.html:549. Kdyby jména zmizela,
  // spadla by appka na TypeError dřív, než vykreslí první obrazovku.
  // Nedělají nic a nemají co dělat: až doktrína odlesk zase povolí,
  // vrátí se sem výpočet, ne rozhraní.
  //
  // PÁČKA MOVING LIGHT TÍM ZŮSTÁVÁ BEZ ÚČINKU, a byla bez účinku už
  // před tímhle úklidem: přehození sice zapisovalo --tilt na body,
  // ale žádné pravidlo tu proměnnou nečetlo, takže se od 20. srpna
  // na obrazovce nezměnilo nic. Odstranit páčku sem nepatří, je to
  // obrazovka a modul, tedy cizí soubory a cizí rozhodnutí; zapsáno
  // sem proto, aby se to našlo z místa, kde ta funkce nic nedělá.
  // ============================================================

  function svetlo() {}
  function povolNaklon() {}

  // Posluchač na přepnutí systémového snížení pohybu tady býval a už
  // není: appka na to nastavení vědomě nereaguje.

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

  // Animace příchodu. Dokud některá z nich na prvku jede, drží si jeho
  // posun a jas, protože zápis do animace přebíjí obyčejný styl, a
  // stisk pod ní nemá kam sednout.
  var PRICHODY = {
    najezd: 1, rytina: 1, vyrust: 1, zaplneni: 1, prirustek: 1,
    // Součástky knihovny a nová místa pohybu ze 21. srpna. Bez nich by
    // ťuknutí do právě přijeté položky nabídky nebo do přepnutého grafu
    // mlčelo celou dobu příchodu, tedy přesně tam, kam se ťuká nejčastěji.
    'q-vyrostl': 1, 'q-prijel-zdola': 1, 'q-prijel-shora': 1,
    prepnuti: 1, 'prazdno-dosedlo': 1, 'prazdno-znacka': 1
  };

  /** Prst dosedl, lamela dosedla s ním. Když se ťukne do prvku, který
      zrovna přijíždí, příchod se dojede naráz a stisk se hned pozná.
      Bez toho by mělo ťuknutí do čerstvé obrazovky mlčet celou dobu
      příchodu, a to je nejpravděpodobnější ťuknutí v celé appce: kdo
      přepnul obrazovku, ví, kam sáhne, a sahá hned.

      Skok je nejvýš devět bodů a dvě desetiny vteřiny, tedy zlomek
      dráhy, kterou by prvek stejně dojel. Kdo se prstem netrefí do
      přijíždějícího prvku, nepozná to vůbec. */
  function dosedni(el) {
    if (!el || typeof el.getAnimations !== 'function') return;
    // Prvek, který se právě stěhuje (presun a prerovnej), nemá jméno
    // animace: nekreslí ho klíčové snímky, ale skript, a takové animaci
    // prohlížeč animationName nedává. Pozná se podle třídy, kterou si
    // stěhování na prvek nasazuje samo.
    var stehuje = el.classList.contains('presouva');
    var b = el.getAnimations();
    for (var i = 0; i < b.length; i++) {
      var jede = b[i].playState === 'running';
      if (jede && (stehuje || PRICHODY[b[i].animationName])) b[i].finish();
    }
  }

  /** Dočkání zbytku minimální doby si drží každý prvek sám, na sobě.
      Jeden sdílený časovač by nestačil: kdo ťukne dvakrát rychle po
      sobě, zruší druhým stiskem úklid toho prvního a první prvek
      zůstane rozsvícený napořád. Stalo se to na uchopu šuplíku
      v Nastavení, kde ťuknutí a hned tah jdou po sobě do 90 ms. */
  // ============================================================
  // SVĚTLO POD PRSTEM
  //
  // Apple popisuje dotek na Liquid Glass takhle (WWDC 2025, 219):
  // "the material illuminates from within, the glow starts directly
  // beneath the finger". Nese to prázdná značka <i class="zar">, kterou
  // si nosník vkládá do sebe (etalon.css, oddíl SKLO, DRUHÁ ÚROVEŇ),
  // a tenhle kód jí říká, kde prst je.
  //
  // NOSNÍK NENÍ VŽDY MAČKANÝ PRVEK. Lišta je jeden nosník a mačkají se
  // v ní sloty, takže se záře hledá od mačkaného prvku nahoru. Kdo
  // svítící vrstvu nemá, nedostane nic a stojí ho to jedno hledání
  // v předcích, které stejně proběhlo kvůli MACKATELNE.
  //
  // SOUŘADNICE JSOU V PROCENTECH, ne v bodech: nosník mění šířku mezi
  // telefonem a stolem a procenta přežijí i překreslení lišty, které
  // by body posunulo mimo.
  var sviticiEl = null;

  function zhasni() {
    if (!sviticiEl) return;
    sviticiEl.classList.remove('sviti');
    sviticiEl = null;
  }

  /** Nosník záře je nejbližší předek (nebo prvek sám), který má záři
      jako vlastní přímé dítě. Hledá se takhle, ne přes třídu: lišta
      i medailon nesou svou vlastní záři a medailon leží v liště, takže
      by třída na obou znamenala, že stisk medailonu rozsvítí i desku
      pod ním. První nález odspodu je vždycky ten správný. */
  function nosnikZare(el) {
    for (var u = el; u && u.nodeType === 1; u = u.parentElement) {
      var d = u.firstElementChild;
      for (; d; d = d.nextElementSibling) {
        if (d.classList && d.classList.contains('zar')) return u;
      }
    }
    return null;
  }

  function nasvit(el, x, y) {
    zhasni();
    if (!el) return;
    var nosnik = nosnikZare(el);
    if (!nosnik) return;
    var r = nosnik.getBoundingClientRect();
    if (!r.width || !r.height) return;
    nosnik.style.setProperty('--dotek-x', ((x - r.left) / r.width * 100).toFixed(1) + '%');
    nosnik.style.setProperty('--dotek-y', ((y - r.top) / r.height * 100).toFixed(1) + '%');
    nosnik.classList.add('sviti');
    sviticiEl = nosnik;
  }

  function pustStisk(hned) {
    zhasni();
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
    dosedni(el);
    el.classList.add('stisk');
    nasvit(el, e.clientX, e.clientY);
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

  // ============================================================
  // POSTUPNÉ ZPOŽDĚNÍ, TEDY STAGGER
  //
  // Lamely a příchod součástek si pořadí počítaly samy a pokaždé stejně:
  // od prvního prvku dolů. Motion má na totéž jednu funkci, která umí
  // počítat i od konce a od středu (package/dist/motion.dev.js, stagger()
  // na řádku 5362: zpoždění je vzdálenost od zdroje krát krok). Je to
  // tatáž rovnice, jen s volitelným zdrojem, takže se sem přepsala celá
  // a lamely i příchod součástek ji teď volají místo vlastního počítání.
  //
  // Zdroj má smysl tam, kde má sled směr. Seznam přichází od prvního
  // řádku, protože se čte shora. Řádek, který se právě smazal, ale
  // přeskládá seznam OD SEBE, takže sousedé mají jet od něj ven, ne od
  // hlavy dolů. Bez zdroje by se to muselo psát pokaždé znovu.
  //
  // Vrací nejvyšší nasazené pořadí, aby si volající uměl spočítat, jak
  // dlouho sled poběží, a nemusel to hádat.
  // ============================================================

  /** Zdroj sledu na pořadové číslo. Číslo se bere, jak je. */
  function zdroj(odkud, kolik) {
    if (typeof odkud === 'number') return odkud;
    if (odkud === 'posledni') return kolik - 1;
    if (odkud === 'stred') return (kolik - 1) / 2;
    return 0;
  }

  /** Rozdá prvkům pořadí --i podle vzdálenosti od zdroje. Strop je týž
      jako u lamel: dál než čtvrtý krok se nečeká, jinak by dvacátý
      prvek přidával k rozpočtu 420 ms. */
  function stagger(prvky, odkud, strop) {
    if (!prvky) return 0;
    // Jeden prvek se pozná podle nodeType, ne podle chybějící délky:
    // form a select délku mají a rozpadly by se na svá pole a volby.
    var pole = prvky.nodeType === 1 ? [prvky] : [].slice.call(prvky);
    var od = zdroj(odkud, pole.length);
    var mez = strop > 0 ? strop : NAJEZD_STROP;
    var nej = 0;
    pole.forEach(function (el, i) {
      var krok = Math.min(Math.round(Math.abs(od - i)), mez);
      el.style.setProperty('--i', krok);
      if (krok > nej) nej = krok;
    });
    return nej;
  }

  // ============================================================
  // PLYNULÝ PŘESUN PRVKU MEZI DVĚMA STAVY
  //
  // Prvek, který se přestěhoval, se nemá objevit na novém místě, má se
  // tam přesunout. Kam pojede, se ale dopředu neví: závisí to na tom,
  // co se přeskládalo kolem něj, a klíčové snímky se píšou dopředu.
  //
  // Dělá se to proto měřením, ne zápisem. Změří se, kde prvek leží,
  // obsah se přestaví, změří se to znovu a rozdíl se prvku nasadí jako
  // transform, který ho vrátí opticky tam, kde byl. Ten transform se
  // pak přehraje do nuly, takže prvek dojede na nové místo, ačkoliv
  // v dokumentu už na něm dávno stojí. Motion tomu říká layout
  // animation a počítá to stejně: měřítko je podíl délek, posun je
  // rozdíl středů (package/dist/motion.dev.js, calcBoxDelta na 8621
  // a calcAxisDelta na 8605).
  //
  // TŘI VĚCI, NA KTERÝCH TO VŽDYCKY ZTROSKOTÁ:
  //
  // 1. Rozvržení. Měří se PO přestavbě, takže se rozložení počítá
  //    jednou, ne v každém snímku. Samotný pohyb pak jede na transformu
  //    a shoda.js na tom nemá co naměřit: výška součástky se nemění ani
  //    o bod, mění se jen to, kudy k ní prvek jede.
  // 2. Prvek, který zmizel z kresby. Nulová míra by poslala měřítko do
  //    nekonečna, tak se takový prvek přeskočí a jen se přestaví.
  // 3. Prvek, který se nehnul. Rozdíl pod půl bodu je pod rozlišením
  //    obrazovky a přehrát ho znamená zaplatit snímek za nic.
  // ============================================================

  var PRESUN_MEZ = 0.5;      // bodů, pod tím se nic nepřehrává
  var PRESUN_MERITKO = 0.01; // podíl délek, pod tím je to táž délka

  function umiPrehrat(el) {
    return !!(el && typeof el.animate === 'function');
  }

  function zmer(prvky) {
    return [].map.call(prvky, function (el) {
      return { el: el, r: el.getBoundingClientRect() };
    });
  }

  /** Rozdíl dvou obdélníků na transform, který prvek vrátí do prvního.
      Vrací null, když se nehnul nebo když jeden z nich není v kresbě. */
  function rozdil(a, b) {
    if (!a || !b || !a.width || !a.height || !b.width || !b.height) return null;
    var dx = (a.left + a.width / 2) - (b.left + b.width / 2);
    var dy = (a.top + a.height / 2) - (b.top + b.height / 2);
    var sx = a.width / b.width;
    var sy = a.height / b.height;
    if (Math.abs(dx) < PRESUN_MEZ && Math.abs(dy) < PRESUN_MEZ &&
        Math.abs(sx - 1) < PRESUN_MERITKO && Math.abs(sy - 1) < PRESUN_MERITKO) return null;
    return 'translate3d(' + dx.toFixed(2) + 'px, ' + dy.toFixed(2) + 'px, 0)' +
           ' scale(' + sx.toFixed(4) + ', ' + sy.toFixed(4) + ')';
  }

  /** Přehraje jeden prvek z odkud do kam. Obě míry se předávají změřené:
      měřit uvnitř by znamenalo, že si každý prvek vynutí přepočet
      rozložení potom, co mu předchozí prvek nasadil will-change, tedy
      sto přepočtů na stořádkovou tabulku. Měří volající, a to všechny
      prvky za sebou, dokud do nich nikdo nesáhl.

      Křivka jde do prohlížeče jako řetězec z tokenu, tedy může to být
      linear() s padesáti body. Kdo linear() neumí, ten na tom zápisu
      spadne, a spadlá animace by znamenala, že se prvek nepřesune
      vůbec: proto záloha, ne výjimka. */
  function prehraj(el, odkud, kam, doba, krivka) {
    var t = rozdil(odkud, kam);
    if (!t || !umiPrehrat(el)) return;
    function jed(k) {
      return el.animate(
        [{ transform: t }, { transform: 'none' }],
        { duration: doba, easing: k, fill: 'none' }
      );
    }
    var b;
    try { b = jed(krivka); }
    catch (e) { try { b = jed('ease-out'); } catch (e2) { return; } }
    el.classList.add('presouva');
    b.onfinish = b.oncancel = function () { el.classList.remove('presouva'); };
  }

  /** Doba a křivka pružiny se čtou z tokenů, aby o nich rozhodovalo
      jedno místo, tedy pohyb.css, a ne dvě. Když token chybí, platí
      záloha: pohyb, který jede na náhradní křivce, je pořád pohyb. */
  function zTokenu(jmeno, zalohaDoba, zalohaKrivka) {
    var st = getComputedStyle(document.documentElement);
    var d = (st.getPropertyValue('--t-pruzina-' + jmeno) || '').trim();
    var k = (st.getPropertyValue('--pruzina-' + jmeno) || '').trim();
    var ms = /^([\d.]+)(ms|s)$/.exec(d);
    return {
      doba: ms ? Number(ms[1]) * (ms[2] === 's' ? 1000 : 1) : zalohaDoba,
      krivka: k || zalohaKrivka
    };
  }

  /** Jeden prvek přes změnu. prestav() smí s dokumentem dělat cokoliv,
      důležité je jen to, že se prvek dá po ní pořád najít. */
  function presun(el, prestav, rodina) {
    if (!el || typeof prestav !== 'function') { if (prestav) prestav(); return; }
    var odkud = el.getBoundingClientRect();
    prestav();
    var p = zTokenu(rodina || 'plachta', 340, 'ease-out');
    prehraj(el, odkud, el.getBoundingClientRect(), p.doba, p.krivka);
  }

  /** Klíč, podle kterého se prvek pozná i po přestavbě. Řazení tabulky
      a přepnutí seznamu obvykle uzly vyrobí znovu, takže se na totožnost
      uzlu spolehnout nedá; značka data-id nebo data-go je to jediné, co
      obrazovky nesou samy od sebe. */
  function klicPrvku(el) {
    var d = el.dataset || {};
    return d.id || d.go || d.klic || d.i || null;
  }

  /** Přerovnání seznamu, tabulky nebo mřížky. Používá se na řazení,
      na filtr a na přepnutí rozsahu grafu.

      Co se stane se třemi druhy prvků:
        zůstal a hnul se   dojede z původního místa na nové
        zůstal a nehnul se nic, protože přehrát nulu stojí snímek za nic
        přibyl             přijede sledem, jako přijíždějí lamely

      Prvky, které zmizely, se neřeší: mizí spolu s obsahem, který
      prestav() zahodila, a doprovázet odchod něčeho, co už v dokumentu
      není, by znamenalo držet si jeho kopii. Kdo chce odchod vidět, ať
      použije odeber() a smaže řádek sám. */
  function prerovnej(rodic, prestav, volby) {
    if (!rodic || typeof prestav !== 'function') { if (prestav) prestav(); return; }
    volby = volby || {};
    var pred = {};
    [].forEach.call(rodic.children, function (el) {
      var k = klicPrvku(el);
      if (k !== null) pred[k] = el.getBoundingClientRect();
    });

    prestav();

    var p = zTokenu(volby.rodina || 'plachta', 340, 'ease-out');
    // Nejdřív se změří všechno, teprve pak se hýbe. Kdyby se měřilo
    // a přehrávalo prvek po prvku, vynutil by si každý další přepočet
    // rozložení po tom, co předchozí dostal will-change.
    var po = zmer(rodic.children);
    var novy = [];
    po.forEach(function (z) {
      var k = klicPrvku(z.el);
      if (k !== null && pred[k]) prehraj(z.el, pred[k], z.r, p.doba, p.krivka);
      else novy.push(z.el);
    });
    // Nové řádky nemají odkud jet, tak přijedou. Sled se počítá od
    // prvního nového, ne od hlavy seznamu: nové řádky jsou jedna
    // událost a jejich pořadí je pořadí uvnitř té události.
    if (novy.length) {
      stagger(novy, 0);
      novy.forEach(function (el) {
        el.classList.remove('prijel');
        void el.offsetWidth;
        el.classList.add('prijel');
        uklidPo(el, 'prijel');
      });
    }
  }

  // ============================================================
  // PŘEPNUTÍ POLOHY GRAFU
  //
  // Graf, který přepne rozsah, do 21. srpna překreslil sloupce na místě
  // a nebylo poznat, jestli se změnil rozsah, nebo data. Nově obsah
  // přijede z té strany, ze které se v čase jde: dopředu zprava, dozadu
  // zleva. Je to táž řeč jako u přechodu obrazovky, jen naležato,
  // protože po ose času se chodí vodorovně.
  //
  // Sloupce si k tomu ještě jednou pustí svůj rozjezd, takže dojedou ze
  // základny na novou výšku a nepřeskočí ji. Bez toho by se dva pohyby
  // popíraly: plocha by přijížděla s hotovým grafem uvnitř.
  // ============================================================

  function prepni(plocha, smer, prestav) {
    if (!plocha) { if (typeof prestav === 'function') prestav(); return; }
    if (typeof prestav === 'function') prestav();
    plocha.style.setProperty('--smer', smer < 0 ? -1 : 1);
    plocha.classList.remove('prepnul');
    void plocha.offsetWidth;   // bez přepočtu by se animace nespustila znovu
    plocha.classList.add('prepnul');
    uklidPo(plocha, 'prepnul');
    rozjezd(plocha, '.bars');
    rozjezd(plocha, '.phases');
  }

  // ============================================================
  // DORAZ SEZNAMU
  //
  // "Seznamy mají setrvačnost a odraz na konci," říká doktrína
  // v docs/03-design.md. Klíčové snímky na to v pohyb.css jsou od
  // začátku a odraz() tady taky, jenže ho v celé appce nikdo nevolal:
  // změřeno v prohlížeči, na dorazu seznamu se třída odrazil
  // nenasadila ani jednou. Spouští se to proto tady, jednou pro celou
  // appku, stejně jako odezva na dotek.
  //
  // Plocha s obsahem je vždycky ta nejbližší, která má vlastní
  // rolování, tedy .stage nebo deska vysouvací plochy. Hledá se od
  // místa doteku nahoru, aby to nezáviselo na jménech obrazovek.
  //
  // Dvě spouště, a to schválně:
  //
  //   kolečko a rolování na stole   pružný doraz tam nemá kdo udělat,
  //                                 Lenis ho nedělá a prohlížeč u
  //                                 vnitřní plochy taky ne
  //   prst na ploše bez rolování    prázdný stav je hlavní stav, takže
  //                                 je to nejčastější obrazovka v celé
  //                                 appce a dneska se pod prstem nehne
  //                                 vůbec nic
  //
  // Když plocha rolovat jde, na dotek se odraz nepouští. Telefon má
  // vlastní pružný doraz a dva přes sebe by byly atrakce, ne mechanika.
  //
  // Gesta, která něco vlastního tahají, jsou z toho venku: vysouvací
  // plocha se stahuje dolů, medailon se otáčí, páčka se přehazuje.
  // Odraz pod nimi by byl druhý pohyb na jeden prst.
  // ============================================================

  var DORAZ_TAH = 26;      // bodů tahu, než je z gesta doraz
  var DORAZ_KLID = 500;    // než se odraz smí zopakovat
  var NETAHAT = '.sheet,.medallion,.lever,.knob,.volic,.uchop,[data-paka]';

  var deskaOd = null;
  var deskaJe = null;

  /** Nejbližší plocha s vlastním rolováním nad místem doteku. Kolečko
      posílá desítky událostí za vteřinu nad tímtéž prvkem, tak se
      poslední odpověď drží: bez toho by se spočtený styl každého
      rodiče četl pořád dokola. Tělo a kořen stránky se nepočítají,
      appka je má zaražené a odraz patří obsahu, ne celé stránce. */
  function deska(el) {
    if (el === deskaOd) return deskaJe;
    var od = el;
    var pl = null;
    while (el && el.nodeType === 1 && el !== document.body && el !== document.documentElement) {
      var ov = getComputedStyle(el).overflowY;
      if (ov === 'auto' || ov === 'scroll') { pl = el; break; }
      el = el.parentElement;
    }
    deskaOd = od;
    deskaJe = pl;
    return pl;
  }

  /** Směr -1 je snaha obsahu nahoru, tedy spodní konec. */
  function naDorazu(pl, smer) {
    if (smer < 0) return pl.scrollTop + pl.clientHeight >= pl.scrollHeight - 1;
    return pl.scrollTop <= 0;
  }

  function cukni(pl, smer) {
    if (!pl) return;
    var ted = Date.now();
    if (ted - (pl.__doraz || 0) < DORAZ_KLID) return;
    pl.__doraz = ted;
    odraz(pl, smer);
  }

  function zKolecka(e) {
    if (!e.deltaY) return;
    var pl = deska(e.target);
    if (!pl) return;
    var smer = e.deltaY > 0 ? -1 : 1;
    if (naDorazu(pl, smer)) cukni(pl, smer);
  }

  var tahPl = null;
  var tahOd = 0;
  var tahHotov = false;

  function dorazDolu(e) {
    tahPl = null;
    if (e.pointerType !== 'touch') return;
    var kam = e.target;
    if (!kam || !kam.closest || kam.closest(NETAHAT)) return;
    var pl = deska(kam);
    // Plocha, která má co rolovat, si pružný doraz udělá sama.
    if (!pl || pl.scrollHeight - pl.clientHeight > 1) return;
    tahPl = pl;
    tahOd = e.clientY;
    tahHotov = false;
  }

  function dorazTah(e) {
    if (!tahPl || tahHotov) return;
    var dy = e.clientY - tahOd;
    if (Math.abs(dy) < DORAZ_TAH) return;
    tahHotov = true;
    cukni(tahPl, dy < 0 ? -1 : 1);
  }

  function nasadDoraz() {
    var chytat = { passive: true, capture: true };
    document.addEventListener('wheel', zKolecka, chytat);
    document.addEventListener('pointerdown', dorazDolu, chytat);
    document.addEventListener('pointermove', dorazTah, chytat);
  }

  // Odezva na dotek a doraz seznamu se nikde nevolají, ty se jen
  // nasadí. Musí být na dokumentu dřív, než se objeví první obrazovka,
  // jinak by první ťuknutí do appky nemělo pod prstem nic.
  nasadOdezvu();
  nasadDoraz();

  window.Etalon.pohyb = {
    odometr: odometr,
    cislo: cislo,
    zmena: zmena,
    klapky: klapky,
    najezd: najezd,
    lamely: lamely,
    prijel: prijel,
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
    stagger: stagger,
    presun: presun,
    prerovnej: prerovnej,
    prepni: prepni,
    spocti: spocti,
    bezPohybu: bezPohybu
  };
})();
