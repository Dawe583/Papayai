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

   Vlna 15 (2. září), přeneseno z motion.dev (Motion 13.4.0, dokumentace
   motion.dev/docs čtená 1. září), každá funkce s citací v komentáři
   u svého oddílu; knihovna se neinstaluje (docs/20-upgrade.md, oddíl 2):

     sled(kroky, volby)       sekvence úkonu s relativním časem at,
                              strop 420 ms na celý sled, vrací Promise
     pruzina(k, c, m, v0)     pružina za běhu s počáteční rychlostí,
                              vrací f(t) s .doba a .krivka (linear())
     telo(f, ms)              navzorkuje dráhu do zápisu linear()
     stagger(prvky, odkud, strop, krivka, start)  křivka rozložení easeOut
     dojedVse()               brány: čekající prvky pod ohybem dojedou hned
     najeti(el, start)        najetí na stole, dotyk se filtruje
     odejdi(el, volby)        odchod prvku, vrací Promise (mode wait)
     stehuj(zdroj, cil)       sdílený prvek mezi obrazovkami
     posledniStisk()          prvek, na který se naposled sáhlo
     slova(el)                titulek po shunterh
     prejezd(seznam, akce)    přejezd prstem po řádku doprava a doleva
     tahni(el, hosty, volby)  přeskládání tažením nad prerovnej
     hlidejSmycky(korenec)    smyčky mimo obraz stojí (třída stoji)
     jiskry(el)               šest teček akcentu z tlačítka
     volitelny()              vždycky true, viz komentář u funkce

   PREROVNEJ, PRESUN A PREPNI MĚLY K 1. ZÁŘÍ NULA VOLÁNÍ v modulech
   i v app.js (grep přes preview/moduly a app.js), takže FLIP při
   filtru, řazení a přepnutí grafu na obrazovkách neběžel. Od téhle
   vlny je volají 10-cas.js (filtr Mine a Everyone), 40-obchod.js
   (stav nabídky, filtr slibů), 20-penize.js (Month a Year),
   tabulka.js (řazení, tr s data-id) a kokonut.js (jezdec segmentů a
   záložek), všechny za stráží if (P && P.prerovnej). K tomu tři nové
   volby: jenPoloha (layout="position" z Motionu: měřítko se nepřehrává,
   sx = sy = 1, protože scale na řádku s textem deformuje písmo a je to
   vidět i na 4 %), pole rodičů místo jednoho (LayoutGroup: čelo i bok
   na stole se změří jedním měřením a přehrají naráz) a vynech (prvek,
   který se neměří ani nepřehrává, drží ho prst v tahni()).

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
  // OD 2. ZÁŘÍ I TROJICE NA HOME A ČÍSLO KARTY. Home nemá .hero, takže
  // se tři čísla (.stats .n: Paid, Runway, Jobs in progress) přepisovala
  // střihem (08-prehled.js pis), a číslo karty Scénářů (.q-karta .cislo)
  // taky. Táž pravidla jako u .hero: jedno holé číslo, od třetiny,
  // 300 ms, západka 1200 ms proti opakování z prekresli(). Text
  // s jednotkou ("Over a year", "12 d") mřížkou POCET_ZAPIS neprojde
  // a zůstane stát, jak má (motion.dev/docs/animate, oddíl Single
  // values: animate(0, 100, {onUpdate}), Motion 13.4.0).
  var HLAVNI_CISLA = '.hero, .stats .n, .q-karta .cislo';

  function spoctiHlavni(korenec) {
    if (!korenec || !korenec.querySelectorAll) return;
    [].forEach.call(korenec.querySelectorAll(HLAVNI_CISLA), spocti);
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
  // Lamely končí po 0.28 s; knihovní rozjezdy mají vlastní delší dojezd,
  // proto společný úklid drží strop 520 ms a animaci nikdy neutne.
  var NAJEZD_STROP = 4;
  var ROZJEZD_STROP = 4;   // řady vedle sebe, krok 26 a 28 ms, viz pohyb.css
  // Nejdelší z knihovních sledů zůstává 468 ms; rezerva slouží jen
  // bezpečnému úklidu třídy a neblokuje dotek ani další přechod.
  var PRICHOD_HOTOV = 520;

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
      var znovu = skupina.classList.contains('rozjezd');
      skupina.classList.remove('rozjezd');
      // Přepočet je drahý a je potřeba jen při skutečném restartu běžící
      // animace. První příchod a návrat po úklidu jedou bez synchronního
      // layoutu, takže stisk dostane odpověď v témže snímku.
      if (znovu) void skupina.offsetWidth;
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
    var znovu = plocha.classList.contains('lamely');
    plocha.classList.remove('lamely');
    // Jen restart běžící animace vyžaduje přepočet.
    if (znovu) void plocha.offsetWidth;
    stagger(plocha.children, odkud);
    plocha.classList.add('lamely');
    uklidPo(plocha, 'lamely');
    cekaniPodOhybem(plocha);
  }

  // ============================================================
  // PŘÍCHOD POD OHYBEM (inView)
  //
  // motion.dev/docs/inview, Motion 13.4.0: inView(el, cb, {root, margin,
  // amount}) je IntersectionObserver s prahem a okrajem, návrat bez
  // funkce znamená once. Tady totéž: na 402 x 874 leží pod ohybem na
  // Home seznam Waiting, na Kase karty VAT a Flat tax, na Reportu
  // záložky a seznamy. Do 2. září odjely svou lamelu naslepo v prvních
  // 408 ms a při dorolování už stály. Teď přijedou, až na ně člověk
  // dojede: rolování je řada malých příchodů, ne jeden střih nahoře
  // a klid dole. Kořen pozorování je .stage (vlastní rolování), práh
  // 0,2 a okraj -8 % zdola, aby blok přijel, až je ho vidět pětina,
  // ne první bod.
  //
  // ČEKAJÍCÍ PRVEK NEDRŽÍ PAUZNUTOU ANIMACI, DRŽÍ PRVNÍ SNÍMEK VE STYLU.
  // Inventura navrhla animation-play-state: paused. Změřeno proti
  // branám: preview/projdi.js (DOTYKOVE_MERENI, řádek 2153) čeká přes
  // Promise.allSettled na finished KAŽDÉ konečné animace v dokumentu,
  // a pauznutá animace nedoběhne nikdy, takže by brána visela. Proto
  // .ceka nese jen první snímek dojezdu ve stylu (děti bloku 9 bodů
  // dolů přes translate, krytí 1) a žádnou animaci; probuzení sundá
  // .ceka, nasadí .dojizdi a teprve ta animaci pustí (dojezd
  // v pohyb.css, jen posun, a na dětech bloku, ne na bloku: brána
  // mezery.js měří díry z rámečků bloků a posunutý blok jí hnul dírou
  // o 4 až 9 bodů, viz komentář u .ceka v pohyb.css). Krytí se
  // nedrží na nule schválně: preview/shoda.js (videt, řádek 392) a
  // preview/stul.js prvek s opacity 0 z počtu vyřadí a na telefonu by
  // pod ohybem chyběly součástky, které na stole stojí. Dojezd jen na
  // transformu je táž zásada jako u .prazdno (kontrast se měří na
  // pixelech). Měření: na Home 402 x 874 čeká 2 z 7 dětí plochy
  // (mřížka roku a seznam Waiting), na 1440 x 900 0; na Kase 402
  // 3 z 8.
  //
  // MĚŘÍ SE VŠECHNO PŘED PRVNÍM ZÁPISEM, jinak přepočet za každý prvek.
  // Rytá linka, mřížka modulů, hláška, oznámení a prázdno se nečekají:
  // mají vlastní pravidla příchodu (výjimka u .najezd > * v pohyb.css).
  // Pozorovatel žije, dokud se prvky nedorolují nebo obrazovka nepřepne
  // (prechod() ho na starém pohledu ruší), uklidPo() na něj nesahá.
  // ============================================================

  var OHYB_PODIL = 0.9;     // od kolika výšky plochy se prvek čeká
  var NECEKA = '.mods, .rule, .q-alert, .q-toast, .prazdno, .q-prubeh-cteni';

  function zrusCekani(plocha) {
    if (!plocha) return;
    if (plocha.__io) { plocha.__io.disconnect(); plocha.__io = null; }
    [].forEach.call(plocha.querySelectorAll('.ceka'), function (d) { d.classList.remove('ceka'); });
  }

  function probud(d) {
    if (!d.classList.contains('ceka')) return;
    d.style.setProperty('--i', 0);
    d.classList.remove('ceka');
    d.classList.add('dojizdi');
    uklidPo(d, 'dojizdi');
  }

  function cekaniPodOhybem(plocha) {
    zrusCekani(plocha);
    if (!window.IntersectionObserver) return;
    var stage = plocha.closest('.stage') || plocha;
    var vyska = stage.clientHeight;
    if (!(vyska > 0)) return;
    var deti = [].filter.call(plocha.children, function (d) {
      return !d.matches(NECEKA) && !d.hidden;
    });
    // Měří se proti VIDITELNÉMU vršku plochy, ne proti začátku obsahu:
    // lamely() volají moduly i na seznam, který se přestavěl, když už
    // je plocha dorolovaná, a pod ohybem je to, co je pod dolní hranou
    // výřezu teď, ne co je hluboko v obsahu.
    var vrsek = stage.getBoundingClientRect().top;
    var mereni = deti.map(function (d) { return d.getBoundingClientRect().top - vrsek; });
    var io = new IntersectionObserver(function (zaznamy) {
      zaznamy.forEach(function (z) {
        if (!z.isIntersecting) return;
        probud(z.target);
        io.unobserve(z.target);
      });
    }, { root: stage, threshold: 0.2, rootMargin: '4000px 0px -8% 0px' });
    // OKRAJ NAHOŘE 4000 BODŮ, a je to kvůli skoku. Pozorovatel počítá
    // průnik po snímcích, takže blok, přes který plocha přeskočila
    // jedním zápisem scrollTop (odkaz na kotvu, brána, která roluje na
    // dno), se nikdy neprotnul a čekal by nad výřezem napořád: naměřeno
    // na Kase 402 po skoku na dno 1663 bodů 3 z 5 bloků s dětmi o 9 bodů
    // níž. S okrajem nahoře se za protnutý počítá i blok nad výřezem,
    // takže se probudí, jakmile ho plocha mine, kterýmkoli směrem.
    // Čeká jen prvek, který se dorolováním DÁ probudit: po dojetí na
    // dno plochy musí být vidět aspoň pětina jeho výšky nad okrajem
    // -8 %, jinak pozorovatel nevystřelí nikdy a prvek by stál o 9 bodů
    // níž napořád. Naměřeno branou mezery.js proti snímku: First run
    // na 1440 a 1920 díra 24 na 33 bodů, Cash 402 24 na 28,2, Automation
    // 402 24 na 32,1, všechno bloky u dna plochy, která roluje o pár
    // bodů nebo vůbec. Po téhle podmínce zpět na 24.
    var dno = Math.max(0, stage.scrollHeight - stage.clientHeight - stage.scrollTop);
    // Blok plochy posouvá děti, položka seznamu z lamely() sebe (pohyb.css).
    var naDeti = plocha.matches('.stage, .celo-tok');
    var kolik = 0;
    deti.forEach(function (d, i) {
      if (mereni[i] <= vyska * OHYB_PODIL) return;
      var h = d.getBoundingClientRect().height;
      var videt = vyska * 0.92 - (mereni[i] - dno);
      if (!(h > 0) || videt < h * 0.2) return;
      // Dojezd jede na dětech bloku (viz pohyb.css, .ceka > *). Blok
      // bez dětí, tedy odstavec holého textu (Soukromí), by neměl co
      // posunout, tak dostane jednou obal <span class="q-ohyb"> přes
      // celý obsah; display: block v pohyb.css nechá sazbu, jak byla.
      if (naDeti && !d.children.length && (d.textContent || '').trim()) {
        var obal = document.createElement('span');
        obal.className = 'q-ohyb';
        while (d.firstChild) obal.appendChild(d.firstChild);
        d.appendChild(obal);
      }
      d.classList.add('ceka');
      io.observe(d);
      kolik += 1;
    });
    if (!kolik) { io.disconnect(); return; }
    plocha.__io = io;
  }

  /** Brána pro měření: všechno, co čeká pod ohybem, dojede hned, a
      každá konečná animace v dokumentu se dokončí. Volá app.js
      (window.Etalon.app.dojedVse) a snímkové skripty před focením,
      aby check.js a projdi.js měřily klidový stav a ne čekání. */
  function dojedVse() {
    [].forEach.call(document.querySelectorAll('.ceka'), function (d) {
      d.classList.remove('ceka');
    });
    [].forEach.call(document.querySelectorAll('.stage'), function (s) { zrusCekani(s); });
    // Setrvačnost listu (oddíl SETRVAČNOST LISTU NA PLÁTU níž) se ruší
    // hned, bez pružiny: brána fotí klidový stav a vlek je z definice
    // stav za jízdy. Bez tohohle řádku by check.js a projdi.js mohly
    // zastihnout řádky o dva body níž, kdyby fotily do 140 ms po
    // odrolování, a hlásily by rozdíl proti stolu, který tam není.
    [].forEach.call(document.querySelectorAll('.vlecen'), function (s) { vlekZrus(s); });
    if (typeof document.getAnimations !== 'function') return;
    document.getAnimations().forEach(function (a) {
      try {
        if (a.effect && a.effect.getTiming().iterations === Infinity) return;
        // ANIMACE NA ROLOVACÍ OSE SE NEDOJÍŽDÍ. Linka průběhu čtení
        // (.q-prubeh-cteni, animation-timeline: scroll(nearest)) nemá
        // čas, má polohu: dojet ji znamená přepsat naměřenou polohu
        // papíru jedničkou. Naměřeno 2. září na sestavené appce,
        // Chromium 141, obrazovka Soukromí odrolovaná do půlky:
        // před dojedVse scaleX 0,500, po dojedVse scaleX 1,000, tedy
        // linka přes celou desku u papíru přečteného z poloviny.
        // Report tuhle past obchází místním "animation: none"
        // (screens/30-report.html:382) a od téhle stráže ho může
        // pustit; Soukromí ji nemělo. Táž stráž stojí v projdi.js
        // (řádek 2182), tam kvůli tomu, že Animation.finished se
        // na ScrollTimeline nesplní nikdy.
        if (a.timeline && a.timeline !== document.timeline) return;
        a.finish();
      } catch (e) {}
    });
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
      var znovu = k.classList.contains('prijel');
      k.classList.remove('prijel');
      // Běžný první příchod synchronní layout nepotřebuje.
      if (znovu) void k.offsetWidth;
      k.classList.add('prijel');
      uklidPo(k, 'prijel');
    });
  }

  function najezd(korenec) {
    if (!korenec) return;
    var plocha = korenec.querySelector('.stage') || korenec;
    var znovu = plocha.classList.contains('najezd');
    plocha.classList.remove('najezd');
    // getBoundingClientRect/offsetWidth celé obrazovky blokovalo hlavní
    // vlákno právě mezi stiskem a prvním snímkem. Vynucuje se jen tehdy,
    // když se opravdu restartuje ještě běžící nájezd.
    if (znovu) void plocha.offsetWidth;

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
    cekaniPodOhybem(plocha);
    hlidejSmycky(korenec);
    // Ikona dosednutého slotu lišty se kreslí jednotkovou délkou cesty
    // (oddíl KRESLENÍ CEST níž); značku pathLength cesty z app.js
    // nenesou, tak se dopíše tady, jednou na každou vykreslenou lištu.
    jednotkoveCesty(document.querySelectorAll('.dock .slot svg path'));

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

  // Přechod obrazovky má 195 ms: dost na čitelný mechanický posun a pod
  // prahem, kdy po stisku vzniká pocit čekání. Časovač musí sedět na
  // --t-prichod v pohyb.css; rezerva níž uklidí vrstvu po posledním snímku.
  var ODCHOD = 195;

  function prechod(stary, novy, zpet) {
    if (stary && stary !== novy) {
      clearTimeout(stary.__odchod);
      // Odcházející pohled tady přestává být ten aktuální. Kdyby si
      // třídu on nechal, kreslil by se přes novou obrazovku dál a jeho
      // příchod, který je na on navázaný, by přebil tenhle odchod.
      stary.classList.remove('on', 'zpet');
      var znovu = stary.classList.contains('odchazi') || stary.classList.contains('odchazi-zpet');
      stary.classList.remove('odchazi', 'odchazi-zpet');
      // Prvky, které na staré obrazovce čekaly pod ohybem, čekat
      // přestanou: pozorovatel by jinak držel pohled, který už není
      // vidět, a při návratu ho najezd() stejně nasadí znovu.
      [].forEach.call(stary.querySelectorAll('.stage'), zrusCekani);
      if (!bezPohybu()) {
        if (znovu) void stary.offsetWidth;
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

  // Poslední stisknutý prvek si pamatuje soubor i po puštění: app.js
  // jdi() si z něj bere zdroj sdíleného prvku (oddíl SDÍLENÝ PRVEK níž).
  var posledniStisknuty = null;

  /** Vrací prvek, na který se naposled sáhlo, dokud je v dokumentu.
      Bez sáhnutí (klávesnice přes hash, start appky) je to null. */
  function posledniStisk() {
    if (posledniStisknuty && !posledniStisknuty.isConnected) posledniStisknuty = null;
    return posledniStisknuty;
  }

  /** Příznak úspěchu z motion.dev/docs/press (Motion 13.4.0: press(el,
      start => (end, {success})): stisk, který skončil nad prvkem, je
      úspěch; zrušení (tah přes práh, pointercancel, zvednutí mimo)
      úspěch není. Modul si to přečte z události 'stisk-hotov' na prvku
      (detail.uspech) a cvakne jen při úspěchu; třída .stisk jde pryč
      stejně v obou případech. Bublá, aby ji chytila delegace. */
  function ohlasStisk(el, uspech) {
    if (!el || typeof CustomEvent !== 'function') return;
    try {
      el.dispatchEvent(new CustomEvent('stisk-hotov', { bubbles: true, detail: { uspech: !!uspech } }));
    } catch (e) {}
  }

  function pustStisk(hned, uspech) {
    zhasni();
    var el = stisknuty;
    if (!el) return;
    stisknuty = null;
    clearTimeout(el.__pustit);
    ohlasStisk(el, uspech);
    var zbyva = hned ? 0 : MIN_STISK - (Date.now() - stiskOd);
    if (zbyva <= 0) { el.classList.remove('stisk'); return; }
    el.__pustit = setTimeout(function () { el.classList.remove('stisk'); }, zbyva);
  }

  /** Zvednutí nad prvkem, na kterém stisk začal, je úspěch. Ptá se
      cíle události i toho, co leží pod ukazovátkem: cíl pointerup
      je při zachycení ukazovátka pořád původní prvek, i když prst
      mezitím odjel vedle. */
  function stiskUspel(e) {
    if (!stisknuty || !e) return false;
    if (e.target && stisknuty.contains(e.target)) {
      var pod = null;
      try { pod = document.elementFromPoint(e.clientX, e.clientY); } catch (er) {}
      return !pod || stisknuty.contains(pod);
    }
    return false;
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
    posledniStisknuty = el;
    stiskOd = Date.now();
    stiskX = e.clientX;
    stiskY = e.clientY;
    clearTimeout(el.__pustit);   // jen svůj vlastní úklid, cizí ne
    dosedni(el);
    el.classList.add('stisk');
    nasvit(el, e.clientX, e.clientY);
  }

  // STISK Z KLÁVESNICE, od 2. září (motion.dev/docs/press, Motion 13.4.0:
  // press() obsluhuje i Enter přes zaostření). Stisk z prstu a myši
  // byl hotový; zaostřené tlačítko nebo řádek s tabindex z app.js
  // (dosah klávesnice) na Enter a mezerník neodpověděl ničím, ačkoli
  // appka klávesnici obsluhuje. Enter i mezerník drží .stisk, dokud
  // se klávesa drží; opakování klávesy (e.repeat) se nepočítá, jinak
  // by se stisk restartoval každých 30 ms. V psacím poli klávesa píše,
  // ne mačká. Zvednutí klávesy je vždycky úspěch: klávesa nemá kam
  // "odjet mimo prvek".
  function chytKlavesu(e) {
    if (e.repeat) return;
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var a = document.activeElement;
    if (!a || !a.closest || a.closest('input, textarea, select, [contenteditable]')) return;
    var el = a.closest(MACKATELNE);
    if (!el) return;
    pustStisk(true);
    stisknuty = el;
    posledniStisknuty = el;
    stiskOd = Date.now();
    stiskX = -1e6;   // pointermove se ke klávese nevztahuje
    stiskY = -1e6;
    dosedni(el);
    el.classList.add('stisk');
  }

  function pustKlavesu(e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (stiskX !== -1e6) return;   // stisk z prstu si pouští prst
    pustStisk(false, true);
  }

  function hlidejStisk(e) {
    if (!stisknuty || stiskX === -1e6 || e.pointerType === 'mouse') return;
    if (Math.abs(e.clientX - stiskX) > PRAH_ROLOVANI ||
        Math.abs(e.clientY - stiskY) > PRAH_ROLOVANI) pustStisk(true);
  }

  function nasadOdezvu() {
    var chytat = { passive: true, capture: true };
    document.addEventListener('pointerdown', chytStisk, chytat);
    document.addEventListener('pointermove', hlidejStisk, chytat);
    document.addEventListener('pointerup', function (e) {
      // Jiskry se pouštějí z téže delegace, ve které se pouští stisk:
      // tlačítko s třídou jiskry je jen značka, obsluha je tady.
      var uspech = stiskUspel(e);
      var cil = uspech && stisknuty && stisknuty.closest ? stisknuty.closest('.q-btn.jiskry') : null;
      pustStisk(false, uspech);
      if (cil) jiskry(cil);
    }, chytat);
    ['pointercancel', 'contextmenu'].forEach(function (jmeno) {
      document.addEventListener(jmeno, function () { pustStisk(true); }, chytat);
    });
    document.addEventListener('keydown', chytKlavesu, chytat);
    document.addEventListener('keyup', pustKlavesu, chytat);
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
      prvek přidával k rozpočtu 420 ms.

      KŘIVKA ROZLOŽENÍ A START, od 2. září (motion.dev/docs/stagger,
      Motion 13.4.0: stagger(krok, {startDelay, from, ease})). Lineární
      rozložení nechá každý krok stejně dlouhý; easeOut nechá první
      položky přijet hustě a poslední řídce, celkem je to týchž
      4 x 32 = 128 ms, jen se seznam začne číst dřív: pořadí 0, 1,75,
      3, 3,75, 4 místo 0, 1, 2, 3, 4. Start posune celou řadu o daný
      počet kroků; Home tak nechá trojici čísel přijet až po výstražné
      desce (start 1, tedy o 32 ms). Zápis calc(var(--i) * var(--t-radek))
      v pohyb.css unese desetinné --i, nic se tam nemění. */
  function stagger(prvky, odkud, strop, krivka, start) {
    if (!prvky) return 0;
    // Jeden prvek se pozná podle nodeType, ne podle chybějící délky:
    // form a select délku mají a rozpadly by se na svá pole a volby.
    var pole = prvky.nodeType === 1 ? [prvky] : [].slice.call(prvky);
    var od = zdroj(odkud, pole.length);
    var mez = strop > 0 ? strop : NAJEZD_STROP;
    var f = krivka === 'easeOut' ? function (p) { return 1 - (1 - p) * (1 - p); }
      : (typeof krivka === 'function' ? krivka : null);
    var nejdal = Math.min(Math.max(pole.length - 1, 1), mez);
    var posun = start > 0 ? start : 0;
    var nej = 0;
    pole.forEach(function (el, i) {
      var d = Math.min(Math.abs(od - i), mez);
      var krok = f ? Math.round(f(Math.min(1, d / nejdal)) * nejdal * 100) / 100 : Math.round(d);
      // Start ukrajuje z rozsahu, ne přidává k němu: strop je na celém
      // sledu (4 kroky a dojezd, 408 ms), takže se poslední kroky
      // slepí, ne že by pátý přesáhl 420. Naměřeno Playwrightem: šest
      // prvků, easeOut, start 1 dávalo 1, 2,75, 4, 4,75, 5, 5, tedy
      // 5 x 32 + 280 = 440 ms; po opravě 1, 2,75, 4, 4, 4, 4.
      krok = Math.min(krok + posun, mez);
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
  //
  // KDO TO VOLÁ, stojí v hlavičce souboru: k 1. září nula volání
  // v modulech i v app.js (grep, 0 nálezů na P.prerovnej, P.presun
  // a P.prepni; čtyři nálezy na "prepni(" jsou vlastní funkce
  // 72-github.js, 75-report.js, povel.js a soucastky.js), od vlny 15
  // pět volajících. Kvůli nim přibyly TŘI VOLBY (třetí údaj presun()
  // a volby prerovnej()):
  //   jenPoloha  sx = sy = 1, tedy layout="position" z Motionu: řádek
  //              s textem se posune, neškáluje. Deformace písma při
  //              scale je vidět i na 4 % a řazení tabulky mění výšku
  //              řádku vždycky.
  //   rodina     jméno pružiny z pohyb.css (plachta, karta, dialog).
  //   vynech     prvek nebo seznam prvků, které se neměří ani
  //              nepřehrávají: tažená karta drží prst, ne animace
  //              (P.tahni níž ji posílá sem).
  // Rodičem smí být pole nebo NodeList (LayoutGroup): čelo a bok na
  // stole se měří naráz, jedním měřením místo dvou.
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
  function rozdil(a, b, volby) {
    if (!a || !b || !a.width || !a.height || !b.width || !b.height) return null;
    var dx = (a.left + a.width / 2) - (b.left + b.width / 2);
    var dy = (a.top + a.height / 2) - (b.top + b.height / 2);
    var sx = a.width / b.width;
    var sy = a.height / b.height;
    // layout="position" z Motionu (motion.dev/docs/react-layout-animations,
    // Motion 13.4.0): řádek s textem, kterému filtr změnil výšku, se jen
    // posune, neškáluje; deformace písma při scale je vidět i na 4 %.
    if (volby && volby.jenPoloha) { sx = 1; sy = 1; }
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
  function prehraj(el, odkud, kam, doba, krivka, volby) {
    var t = rozdil(odkud, kam, volby);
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
    // Třetí údaj smí být jméno pružiny nebo objekt voleb {rodina,
    // jenPoloha}; jméno drží kvůli volajícím z 21. srpna.
    var volby = (rodina && typeof rodina === 'object') ? rodina : { rodina: rodina };
    var odkud = el.getBoundingClientRect();
    prestav();
    var p = zTokenu(volby.rodina || 'plachta', 340, 'ease-out');
    prehraj(el, odkud, el.getBoundingClientRect(), p.doba, p.krivka, volby);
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
  /** Rodič smí být jeden prvek nebo pole rodičů (LayoutGroup z Motionu,
      motion.dev/docs/react-layout-animations, Motion 13.4.0): na stole
      stojí čelo a bok vedle sebe a jedna přestavba hne oběma, takže se
      děti všech rodičů změří před přestavbou naráz a přehrají po ní
      naráz, jedním měřením místo dvou. */
  function rodice(rodic) {
    if (!rodic) return [];
    if (rodic.nodeType === 1) return [rodic];
    return [].filter.call(rodic, function (r) { return r && r.nodeType === 1; });
  }

  function jeVynechany(el, vynech) {
    if (!vynech) return false;
    if (vynech.nodeType === 1) return el === vynech;
    return [].indexOf.call(vynech, el) >= 0;
  }

  function prerovnej(rodic, prestav, volby) {
    var hosty = rodice(rodic);
    if (!hosty.length || typeof prestav !== 'function') { if (prestav) prestav(); return; }
    volby = volby || {};
    var pred = {};
    hosty.forEach(function (h) {
      [].forEach.call(h.children, function (el) {
        if (jeVynechany(el, volby.vynech)) return;
        var k = klicPrvku(el);
        if (k !== null) pred[k] = el.getBoundingClientRect();
      });
    });

    prestav();

    var p = zTokenu(volby.rodina || 'plachta', 340, 'ease-out');
    // Nejdřív se změří všechno, teprve pak se hýbe. Kdyby se měřilo
    // a přehrávalo prvek po prvku, vynutil by si každý další přepočet
    // rozložení po tom, co předchozí dostal will-change.
    var po = [];
    hosty.forEach(function (h) { po = po.concat(zmer(h.children)); });
    var novy = [];
    po.forEach(function (z) {
      if (jeVynechany(z.el, volby.vynech)) return;
      var k = klicPrvku(z.el);
      if (k !== null && pred[k]) prehraj(z.el, pred[k], z.r, p.doba, p.krivka, volby);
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
  // .prejizdi a .tazeny od 2. září: řádek pod prstem při přejezdu a
  // prvek v tahu mají vlastní gesto a doraz by se pod nimi odrazil
  // podruhé (oddíly PŘEJEZD a TAŽENÍ níž).
  var NETAHAT = '.sheet,.medallion,.lever,.knob,.volic,.uchop,[data-paka],.prejizdi,.tazeny,.prejezdovy';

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

  // ============================================================
  // SETRVAČNOST LISTU NA PLÁTU. Jen kůže Surface (body.plochy).
  //
  // Kůže má pět úrovní povrchu a LIST je lehká plocha ležící na PLÁTU
  // (docs, material.md, oddíl 1): řádek, položka, buňka. Ležící, tedy
  // ne přilepená. Když se plátem hne, list se rozjede o zlomek vteřiny
  // později a dosedne zpátky, jakmile se plát zastaví. To je celý ten
  // efekt: dva body, ne parallax.
  //
  // PROČ TO NENÍ PARALLAX A PROČ TO NEBĚŽÍ POŘÁD. Vlek se zapisuje jen
  // po dobu, kdy plocha doopravdy roluje, a 140 ms po posledním
  // rolování se srovná na nulu; třída .vlecen pak ze stage padá docela,
  // takže v klidu na řádcích NENÍ ani vlastnost translate. To není
  // kosmetika: nenulové translate zakládá pro potomky obsahovací blok
  // a bublina grafu s position: fixed uvnitř karty by se od něj
  // odpíchla špatně. V klidu tedy appka vypadá přesně jako předtím
  // a brány měří totéž co dřív.
  //
  // NEJVÝŠ DVA BODY. Doktrína měří stín a posun na body a jeden bod je
  // nejmenší, co je vidět; tři už na řádku vysokém 44 az 56 bodů
  // vypadají, jako by se obsah odlepil. Dva body jsou při rychlosti
  // rolování 10 bodů na událost a víc; pomalejší rolování dostane
  // úměrně méně, takže se list při opatrném posunu nehne vůbec.
  //
  // DOBA. Vlek sám se nasazuje bez čekání (list se rozjíždí s prstem)
  // a srovnává se pružinou karty, tedy 270 ms s překmitem 4,5 procenta,
  // touž, kterou dosedá karta a řádek po zvednutí prstu. Nic nového:
  // strop 0,45 s ani sedm dob MUI se nerozšiřuje.
  // ============================================================

  var VLEK_BOD = 2;        // nejvýš dva body vleku
  var VLEK_RYCHLOST = 10;  // bodů rolování na událost pro plný vlek
  var VLEK_KLID = 140;     // ms bez rolování, po kterých se list srovná
  var VLEK_DOJEZD = 320;   // pružina karty 270 ms plus rezerva

  /** Srovná list zpátky na plát. Nula se zapíše dřív, než třída padne:
      kdyby padla hned, translate by zmizelo skokem a list by cuknul. */
  function vlekSrovnej(pl) {
    if (!pl) return;
    pl.style.setProperty('--sk-vlek', '0px');
    clearTimeout(pl.__vlekDo);
    pl.__vlekDo = setTimeout(function () {
      pl.classList.remove('vlecen');
      pl.style.removeProperty('--sk-vlek');
    }, VLEK_DOJEZD);
  }

  /** Okamžitý úklid pro brány a pro přepnutí obrazovky: bez čekání
      a bez pružiny, protože měřit se má klidový stav. */
  function vlekZrus(pl) {
    if (!pl) return;
    clearTimeout(pl.__vlekDo);
    clearTimeout(pl.__vlekStop);
    pl.classList.remove('vlecen');
    pl.style.removeProperty('--sk-vlek');
  }

  function vlekZRolovani(e) {
    var pl = e.target;
    if (!pl || pl.nodeType !== 1 || !pl.classList) return;
    // Ve skle se nedělá nic a nesahá se na styl: sklo nemá plát ani
    // list a rolování je v appce nejčastější událost vůbec. Uklidí se
    // jedině plocha, na které vlek doopravdy visí, tedy po přepnutí
    // kůže za jízdy.
    if (!document.body.classList.contains('plochy')) {
      if (pl.classList.contains('vlecen')) vlekZrus(pl);
      return;
    }
    if (!pl.classList.contains('stage')) return;
    var y = pl.scrollTop;
    var d = y - (pl.__vlekY == null ? y : pl.__vlekY);
    pl.__vlekY = y;
    if (!d) return;
    // Rolování dolů posouvá obsah nahoru, takže list, který se opozdil,
    // stojí NÍŽ, než kde by měl být: znaménko je proto stejné jako
    // znaménko posunu plochy.
    var v = Math.min(VLEK_BOD, Math.abs(d) / VLEK_RYCHLOST * VLEK_BOD);
    pl.classList.add('vlecen');
    clearTimeout(pl.__vlekDo);
    pl.style.setProperty('--sk-vlek', (d > 0 ? v : -v).toFixed(2) + 'px');
    clearTimeout(pl.__vlekStop);
    pl.__vlekStop = setTimeout(function () { vlekSrovnej(pl); }, VLEK_KLID);
  }

  function nasadVlek() {
    // Rolování nebublá, ale zachytit se dá: capture doručí událost
    // i z vnitřní plochy, stejně jako to dělá zrušení stisku výš.
    document.addEventListener('scroll', vlekZRolovani, { passive: true, capture: true });
  }

  // ============================================================
  // SEKVENCE ÚKONU (motion.dev/docs/animate, oddíl Timeline sequences,
  // Motion 13.4.0: kroky s "at" jako absolutní čas, "+0.5", "-0.2" od
  // konce předchozího kroku, "<" od začátku předchozího, "<0.1")
  //
  // Jeden úkon živnostníka byl do 2. září tři nezávislé třídy se
  // setTimeout: odškrtnutí slibu je razítko .prave, zamáčknutí řádku
  // a odchod řádku, každé svým časovačem. Sekvence je sváže do jednoho
  // děje s relativním časem, takže na sebe navazují stejně na telefonu
  // i na stole, a strop se počítá na celek.
  //
  // STROP 420 MS NA CELÝ SLED, A OŘEZÁVÁ SE ZPOŽDĚNÍ, NE DOBA KROKU.
  // Doktrína měří strop na jednom přechodu a audit NEJDELŠÍ PŘECHOD
  // v pohyb.css měří sledy zvlášť; sekvence je sled, takže se sčítá
  // at plus doba a co přečnívá, přisune se dřív. Táž zásada jako
  // u lamel: sráží se zpoždění, ne dojezd, který by byl vidět na
  // každém kroku zvlášť. Snímky jen transform a opacity (vkus P2),
  // křivku na snímek nese objekt snímku (offset, easing) bez nového
  // tokenu. Bez WAAPI (el.animate chybí) krok neběží a slib se splní
  // hned: kdo volá, ať v .then nasadí konečný stav sám.
  // ============================================================

  var SLED_STROP = 420;

  function sled(kroky, volby) {
    volby = volby || {};
    if (!kroky || !kroky.length) return Promise.resolve();
    var strop = volby.strop > 0 ? Math.min(volby.strop, SLED_STROP) : SLED_STROP;
    var zaklad = zTokenu('karta', 270, 'ease-out');
    var startMinuleho = 0, konecMinuleho = 0, anim = [];
    kroky.forEach(function (k) {
      var el = k[0], snimky = k[1], o = k[2] || {};
      if (!el || !snimky) return;
      var at = o.at, start;
      if (typeof at === 'number') start = at;
      else if (at === '<') start = startMinuleho;
      else if (typeof at === 'string' && at.charAt(0) === '<') start = startMinuleho + Number(at.slice(1));
      else if (typeof at === 'string' && (at.charAt(0) === '+' || at.charAt(0) === '-')) start = konecMinuleho + Number(at);
      else start = konecMinuleho;
      if (!isFinite(start) || start < 0) start = Math.max(0, konecMinuleho);
      var doba = o.doba > 0 ? o.doba : 225;
      var krivka = o.krivka || volby.krivka || zaklad.krivka;
      if (start + doba > strop) start = Math.max(0, strop - doba);
      if (umiPrehrat(el)) {
        var a = null;
        var volbyAnim = { duration: doba, delay: start, easing: krivka, fill: o.fill || 'none' };
        try { a = el.animate(snimky, volbyAnim); }
        catch (e) {
          volbyAnim.easing = 'ease-out';
          try { a = el.animate(snimky, volbyAnim); } catch (e2) { a = null; }
        }
        if (a) anim.push(a);
      }
      startMinuleho = start;
      konecMinuleho = start + doba;
    });
    if (!anim.length) return Promise.resolve();
    return Promise.all(anim.map(function (a) {
      return a.finished.catch(function () {});
    })).then(function () {});
  }

  // ============================================================
  // PRUŽINA ZA BĚHU S POČÁTEČNÍ RYCHLOSTÍ
  //
  // Šest pružin v pohyb.css (oddíl PRUŽINY) je statických: linear() je
  // tvar dráhy bez rychlosti, takže plachta puštěná v půlce tahu rychlým
  // prstem dojela stejně líně jako puštěná v klidu. Tahle funkce spočítá
  // pružinu z rychlosti prstu v okamžiku puštění a dá jí setrvačnost.
  //
  // Port z motion.dev/docs/spring (Motion 13.4.0), rovnice tlumeného
  // oscilátoru z komentáře pohyb.css: poměr tlumení z = c / (2 sqrt(k m)),
  // w0 = sqrt(k / m) v rad/ms, pro z < 1 (překmit)
  //   x(t) = 1 - e^(-z w0 t) (cos(w t) + A sin(w t)),
  //   w = w0 sqrt(1 - z z),  A = (z w0 - v0) / w,
  // kde v0 je rychlost v podílech dráhy za ms, kladná směrem k cíli.
  // Motion zapisuje rychlost se záporným znaménkem (initialVelocity =
  // -velocity, spring/index.ts), proto tady z w0 MINUS v0: rychlý prst
  // k cíli znamená větší překmit, prst od cíle nejdřív couvne. Větev
  // z = 1 (kritické tlumení) a z > 1 (přetlumení, sinh a cosh) je
  // opsaná z téhož zdroje, aby tuhá rodina s malou hmotou nespadla.
  //
  // Z BOUNCE A VISUALDURATION podle Motionu (spring/index.ts,
  // getSpringOptions, ověřeno na motion.dev/docs/spring 2. září; přesný
  // zdroj v repozitáři není, node_modules Kokonut UI ve scratchpadu
  // motion nenesou): root = 2 PI / (visualDuration * 1,2), stiffness =
  // root * root, damping = 2 * (1 - bounce) * sqrt(stiffness), hmota 1,
  // visualDuration ve vteřinách a bounce 0 až 1 (Motion ho ořezává na
  // 0,05 až 1 zdola). Zkouška: bounce 0,25 a visualDuration 0,3 dá
  // k 304, c 26,2 a z 0,75, tedy mezi ručičkou (0,748) a plachtou.
  //
  // DOBA SE POČÍTÁ, NE VOLÍ: nejmenší t (krok 10 ms), od kterého
  // |1 - x(t)| < 0,004 a už se nevrátí, strop 420 ms, spodek 80 ms.
  // Cache podle zaokrouhlené v0 (na desetinu), aby se křivka
  // nepočítala při každém puštění znovu: 42 bodů na jednu pružinu se
  // spočte jednou a další puštění stejnou rychlostí bere hotový zápis.
  // Kdo linear() neumí (chytí výjimku v el.animate), dostane zálohu
  // --pruzina-<rodina> ze :root. Zvuk (Z.cvak) až při dosednutí, tedy
  // v a.finished, ne při puštění.
  // ============================================================

  var PRUZINA_CACHE = {};
  var PRUZINA_STROP = 420;
  var PRUZINA_V_STROP = 0.03;

  /** Navzorkuje dráhu f (0 až 1 v čase 0 až ms) do zápisu linear(),
      krok 10 ms jako generateLinearEasing v Motionu. */
  function telo(f, ms, krok) {
    krok = krok || 10;
    var n = Math.max(Math.round(ms / krok), 2);
    var v = [];
    for (var i = 0; i < n; i++) {
      v.push(i === n - 1 ? 1 : Math.round(f(i / (n - 1) * ms) * 10000) / 10000);
    }
    return 'linear(' + v.join(', ') + ')';
  }

  function pruzinaTvar(k, c, m, v0) {
    var z = c / (2 * Math.sqrt(k * m));
    var w0 = Math.sqrt(k / m) / 1000;
    if (z < 1) {
      var w = w0 * Math.sqrt(1 - z * z);
      var A = (z * w0 - v0) / w;
      return function (t) { return 1 - Math.exp(-z * w0 * t) * (Math.cos(w * t) + A * Math.sin(w * t)); };
    }
    if (z === 1) {
      return function (t) { return 1 - Math.exp(-w0 * t) * (1 + (w0 - v0) * t); };
    }
    var wd = w0 * Math.sqrt(z * z - 1);
    return function (t) {
      var u = Math.min(wd * t, 300);
      return 1 - Math.exp(-z * w0 * t) * ((z * w0 - v0) * Math.sinh(u) + wd * Math.cosh(u)) / wd;
    };
  }

  /** Pružina z tuhosti, tlumení, hmoty a počáteční rychlosti, nebo
      z objektu {bounce, visualDuration, v0}. Vrací f(t) v ms s poli
      doba (ms) a krivka (zápis linear() na tu dobu). */
  function pruzina(k, c, m, v0) {
    if (k && typeof k === 'object') {
      var o = k;
      var vd = o.visualDuration > 0 ? o.visualDuration : 0.3;
      var root = (2 * Math.PI) / (vd * 1.2);
      k = root * root;
      c = 2 * Math.min(1, Math.max(0.05, 1 - (o.bounce || 0))) * Math.sqrt(k);
      m = 1;
      v0 = o.v0 || o.velocity || 0;
    }
    k = k > 0 ? k : 730; c = c > 0 ? c : 38; m = m > 0 ? m : 1;
    // Zaokrouhlení na desetinu jednotky za VTEŘINU (Motion počítá
    // rychlost v jednotkách za s), tedy na 0,0001 podílu za ms: prst
    // 2 px/ms nad 200 body zbývající dráhy je 0,01/ms, a při
    // zaokrouhlení na desetinu podílu za ms (první zápis) by každá
    // rychlost prstu spadla na nulu; naměřeno Playwrightem: v0 0,02
    // dalo touž dráhu jako klid, překmit 1,2 % v obou. Po opravě
    // 3,0 % proti 1,2 %.
    v0 = Math.round((isFinite(v0) ? v0 : 0) * 10000) / 10000;
    // Strop rychlosti 0,03 podílu za ms (30 jednotek za s). Rychlé
    // švihnutí nad krátkou zbývající dráhou dává v0 přes 0,3 a pružina
    // karty by přejela osminásobek dráhy (naměřeno Playwrightem, tah
    // 30 bodů z umělých událostí: linear() začínal 0, -8,34). Na 0,03
    // je překmit karty 10 % dráhy, tedy 3 body na třiceti: setrvačnost
    // je vidět, řádek neuletí.
    v0 = Math.max(-PRUZINA_V_STROP, Math.min(PRUZINA_V_STROP, v0));
    var klic = k.toFixed(2) + '/' + c.toFixed(2) + '/' + m + '/' + v0;
    if (PRUZINA_CACHE[klic]) return PRUZINA_CACHE[klic];
    var f = pruzinaTvar(k, c, m, v0);
    var doba = 80;
    for (var t = PRUZINA_STROP; t >= 10; t -= 10) {
      if (Math.abs(1 - f(t)) >= 0.004) { doba = Math.min(PRUZINA_STROP, t + 10); break; }
    }
    doba = Math.max(80, doba);
    f.doba = doba;
    f.krivka = telo(f, doba);
    PRUZINA_CACHE[klic] = f;
    return f;
  }

  // ============================================================
  // ODCHOD PRVKU (motion.dev/docs/react-animate-presence, Motion 13.4.0:
  // exit, mode wait, popLayout)
  //
  // Odchod měl do 2. září jen smazaný řádek (.ubytek) a hláška. Dialog
  // Capture, panely záložek na Reportu a řádek slibu po odškrtnutí
  // mizely střihem. odejdi() vrátí slib, takže mode wait je jeden
  // řádek: P.odejdi(stary).then(function () { novy.hidden = false;
  // P.prijel(novy); }), rozpočet 150 + 225 = 375 ms, pod stropem;
  // lamely (280) by daly 430, proto prijel, ne lamely. Dialog:
  // P.odejdi(dialog, {kam: 'scale(0.96)', doba: 195, smaz: true}).
  //
  // Osm bodů posunu k opacitě, ne jen opacita (vkus P4 chce jen krytí):
  // doktrína pohyb.css říká "nic nemizí prolnutím" a má přednost.
  // Křivka easeIn z MUI (věc odjíždí), doba 150 ms (shortest). Po
  // dojezdu se animace zruší, aby prvek při dalším odkrytí nedržel
  // poslední snímek (výplň forwards je tu jen na dobu odchodu).
  // ============================================================

  function odejdi(el, volby) {
    volby = volby || {};
    if (!el) return Promise.resolve();
    function pryc() {
      if (volby.smaz) { if (el.parentNode) el.parentNode.removeChild(el); }
      else el.hidden = true;
    }
    if (!umiPrehrat(el) || bezPohybu()) { pryc(); return Promise.resolve(); }
    var a;
    try {
      a = el.animate(
        [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: volby.kam || 'translate3d(0, -8px, 0)' }],
        { duration: volby.doba > 0 ? volby.doba : 150, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' }
      );
    } catch (e) { pryc(); return Promise.resolve(); }
    return a.finished.catch(function () {}).then(function () {
      pryc();
      try { a.cancel(); } catch (e) {}
    });
  }

  // ============================================================
  // SDÍLENÝ PRVEK MEZI OBRAZOVKAMI (motion.dev/docs/react-layout-animations,
  // oddíl Shared element transitions with layoutId, Motion 13.4.0)
  //
  // Ťuknutí do zakázky na seznamu do 2. září vyměnilo celou obrazovku:
  // stará odjela nahoru, nová přijela zdola. Sdílený prvek nechá název
  // řádku (.k) přejet na místo titulku detailu (.title), takže je
  // vidět, že se otevřela tahle zakázka a ne jiná obrazovka. Totéž
  // klient z kartotéky a nález na Radaru.
  //
  // JEDE KOPIE MIMO ROZVRŽENÍ, NE PÍSMO. Duch je klon zdroje, position
  // fixed na místě zdroje, a přehraje se translate a scale na místo
  // cíle: font-size by hnul rozvržením obou obrazovek. Cíl je po dobu
  // stěhování průhledný (.stehuje-se, opacity 0, výška zůstává), aby
  // titulek nestál dvakrát. Pružina plachty 340 ms; přechod obrazovky
  // (225) jede souběžně, nejdelší je 340, pod stropem 420. app.js
  // jdi() si zdroj bere z posledniStisk() a jeho .k; bez zdroje
  // (klávesnice, hash) nic. Na stole jede duch vodorovně do čela, na
  // telefonu svisle: týž povrch, jiná dráha, doktrína to dovoluje.
  // Sklo: duch je tuš na průhledném pozadí. Surface: cedulka se stínem
  // --sk-2 (pohyb.css, .q-stehovani), při dosednutí stín odejde skokem.
  // ============================================================

  function stehuj(zdroj, cil) {
    if (!zdroj || !cil || !umiPrehrat(zdroj) || !volitelny()) return null;
    var r1 = zdroj.getBoundingClientRect();
    var r2 = cil.getBoundingClientRect();
    if (!r1.width || !r1.height || !r2.width || !r2.height) return null;
    var duch = zdroj.cloneNode(true);
    var st = getComputedStyle(zdroj);
    duch.className = 'q-stehovani';
    duch.removeAttribute('id');
    duch.setAttribute('aria-hidden', 'true');
    duch.style.cssText = 'position:fixed;left:' + r1.left.toFixed(1) + 'px;top:' + r1.top.toFixed(1) +
      'px;width:' + r1.width.toFixed(1) + 'px;height:' + r1.height.toFixed(1) +
      'px;margin:0;padding:0;pointer-events:none;z-index:40;transform-origin:left top;font:' + st.font +
      ';letter-spacing:' + st.letterSpacing + ';color:' + st.color + ';white-space:nowrap;overflow:hidden';
    document.body.appendChild(duch);
    cil.classList.add('stehuje-se');
    var p = zTokenu('plachta', 340, 'ease-out');
    var kam = 'translate(' + (r2.left - r1.left).toFixed(1) + 'px,' + (r2.top - r1.top).toFixed(1) + 'px)' +
      ' scale(' + (r2.width / r1.width).toFixed(3) + ',' + (r2.height / r1.height).toFixed(3) + ')';
    var a;
    function jed(k) {
      return duch.animate([{ transform: 'none' }, { transform: kam }], { duration: p.doba, easing: k, fill: 'forwards' });
    }
    try { a = jed(p.krivka); }
    catch (e) { try { a = jed('ease-out'); } catch (e2) { a = null; } }
    function uklid() {
      if (duch.parentNode) duch.parentNode.removeChild(duch);
      cil.classList.remove('stehuje-se');
    }
    if (!a) { uklid(); return null; }
    a.onfinish = a.oncancel = uklid;
    // Pojistka proti animaci, která nedoběhne (pohled zmizel z kresby
    // dřív, než duch dojel): titulek nesmí zůstat průhledný.
    setTimeout(function () { if (duch.parentNode) uklid(); }, p.doba + 100);
    return a;
  }

  // ============================================================
  // TEXT PO SHUNTERH (motion.dev/docs/split-text, Motion 13.4.0: splitText
  // dělí po znacích, shunterh a řádcích, obal dostane aria-label)
  //
  // Titulek detailu, nadpis Reportu, datum na Home a věta prázdného
  // stavu přijížděly jako jeden blok. Po shunterh se titulek napíše,
  // a je to jediné místo, kde má text vlastní pohyb: nadpisy a prázdné
  // stavy, nikdy řádky seznamu ani částky. Znaky se nepřenášejí: dvacet
  // znaků po 32 ms je 640 ms, nad stropem; slova jsou nejvýš 4 x 32 +
  // 225 = 353 ms (Surface 4 x 32 + 270 = 398).
  //
  // MEZERA JE TEXTOVÝ UZEL, NE SPAN, aby zalomení zůstalo tam, kde
  // bylo. Víceřádkový titulek (přes 1,4 řádku) se nedělí: inline-block
  // slova by změnila zalomení u slov s pomlčkou a text-wrap: balance
  // přes inline-block potomky nefunguje, a shoda.js měří výšku
  // titulku na bod. Překreslení bez změny textu nic nedělá (data-slova),
  // takže modul smí volat při každém kresli().
  // ============================================================

  function slova(el) {
    if (!el || !el.textContent) return false;
    var text = el.textContent.replace(/\s+/g, ' ').trim();
    if (!text || el.dataset.slova === text) return false;
    var r = el.getBoundingClientRect();
    var radek = parseFloat(getComputedStyle(el).lineHeight);
    if (r.height > 0 && radek > 0 && r.height > radek * 1.4) return false;
    el.dataset.slova = text;
    el.setAttribute('aria-label', text);
    el.textContent = '';
    text.split(' ').forEach(function (kus, i) {
      if (i) el.appendChild(document.createTextNode(' '));
      var s = document.createElement('span');
      s.className = 'q-slovo';
      s.setAttribute('aria-hidden', 'true');
      s.textContent = kus;
      el.appendChild(s);
    });
    stagger(el.querySelectorAll('.q-slovo'), 0);
    el.classList.remove('q-slova');
    void el.offsetWidth;
    el.classList.add('q-slova');
    uklidPo(el, 'q-slova');
    return true;
  }

  // ============================================================
  // PŘEJEZD PRSTEM PO ŘÁDKU (motion.dev/docs/react-drag, Motion 13.4.0:
  // drag="x", dragDirectionLock, dragElastic 0 až 1, dragSnapToOrigin,
  // onDragEnd s rychlostí, setPointerCapture)
  //
  // Zápis bez domova v Inboxu se do 2. září zařadil nebo smazal přes
  // plachtu. Přejezd doprava zařadí, doleva smaže: řádek jde s prstem,
  // za mezí klade odpor (elasticita 0,3, jako dragElastic) a po
  // puštění buď dojede a úkon se spustí, nebo se vrátí pružinou karty
  // s rychlostí prstu (pruzina() výš). Zámek směru po 10 bodech
  // (PRAH_ROLOVANI): svislý tah roluje a přejezd se vzdá.
  //
  // Práh 64 bodů (spustí úkon), mez 96 bodů (za ní odpor), vrstva pod
  // řádkem se odkrývá s data-popis-prava a data-popis-leva (pohyb.css,
  // .prejizdi::after), krytí roste s --prejezd 0 až 1. Klávesnice
  // a stůl: tytéž úkony zůstávají v plachtě (data-akce), přejezd je
  // zkratka. Úkon musí řádek odebrat (odeber) nebo překreslit; kdyby
  // to neudělal, řádek se po 320 ms vrátí sám.
  // ============================================================

  var PREJEZD_PRAH = 64;
  var PREJEZD_MEZ = 96;
  var PREJEZD_ELAST = 0.3;
  // Řádek se v appce jmenuje trojmo, a všechny tři jsou peer v etalonu
  // (etalon.css:2447 ".row, .item" a rodina .q-polozka). Plán mluvil
  // o ".row[data-id]", jenže naměřeno 2. září na sestavené appce:
  // seznam zakázek sází 10-cas.js:247 ".item[data-id]" (8 řádků na
  // Zakázkách 402), Inbox 30-zapis.js:693 ".q-polozka[data-id]",
  // a ".row[data-id]" nemá dneska ani jedna obrazovka (0 výskytů na
  // Slibech, Zápisu, Termínech, Zakázkách a Klientech). Se selektorem
  // jen na .row by se přejezd nechytil nikde. Výčet nese všechny tři.
  var PREJEZD_RADEK = '.row[data-id], .item[data-id], .q-polozka[data-id]';

  function prejezd(seznam, akce) {
    if (!seznam || !akce) return function () {};
    var el = null, x0 = 0, y0 = 0, smer = 0, x = 0, t0 = 0, xMin = 0, tMin = 0;
    seznam.classList.add('prejezdovy');

    function dolu(e) {
      if (e.button > 0 || !e.isPrimary) return;
      var r = e.target && e.target.closest ? e.target.closest(PREJEZD_RADEK) : null;
      if (!r || !seznam.contains(r)) return;
      el = r; x0 = e.clientX; y0 = e.clientY; smer = 0; x = 0;
      t0 = e.timeStamp; xMin = e.clientX; tMin = e.timeStamp;
    }

    function tah(e) {
      if (!el) return;
      var dx = e.clientX - x0, dy = e.clientY - y0;
      if (!smer) {
        if (Math.abs(dx) < PRAH_ROLOVANI && Math.abs(dy) < PRAH_ROLOVANI) return;
        if (Math.abs(dy) >= Math.abs(dx)) { el = null; return; }   // svisle roluje
        var strana = dx > 0 ? 'prava' : 'leva';
        if (typeof akce[strana] !== 'function') { el = null; return; }
        smer = 1;
        try { el.setPointerCapture(e.pointerId); } catch (ch) {}
        el.classList.add('prejizdi');
        pustStisk(true);
      }
      // Rychlost se měří z posledních 80 ms, ne od začátku tahu: prst,
      // který se rozjel a zastavil, nemá setrvačnost.
      if (e.timeStamp - tMin > 80) { xMin = e.clientX; tMin = e.timeStamp; }
      x = Math.abs(dx) <= PREJEZD_MEZ ? dx : Math.sign(dx) * (PREJEZD_MEZ + (Math.abs(dx) - PREJEZD_MEZ) * PREJEZD_ELAST);
      el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,0,0)';
      el.style.setProperty('--prejezd', Math.min(1, Math.abs(x) / PREJEZD_PRAH).toFixed(2));
      el.dataset.strana = x > 0 ? 'prava' : 'leva';
    }

    function pust(e, zrusit) {
      if (!el) return;
      var r = el;
      el = null;
      if (!smer) return;
      var strana = r.dataset.strana;
      var vx = (e && e.clientX !== undefined) ? (e.clientX - xMin) / Math.max(1, e.timeStamp - tMin) : 0;
      if (!zrusit && Math.abs(x) >= PREJEZD_PRAH && typeof akce[strana] === 'function') {
        var ven = null;
        if (umiPrehrat(r)) {
          try {
            ven = r.animate(
              [{ transform: 'translate3d(' + x + 'px,0,0)', opacity: 1 },
               { transform: 'translate3d(' + (Math.sign(x) * 100) + '%,0,0)', opacity: 0 }],
              { duration: 195, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' });
          } catch (ch) { ven = null; }
        }
        var hotovo = function () {
          r.style.transform = '';
          r.style.removeProperty('--prejezd');
          var Z = window.Etalon.zvuk;
          if (Z && typeof Z.cvak === 'function') Z.cvak();
          akce[strana](r.dataset.id, r);
          // Pojistka: úkon má řádek odebrat nebo překreslit. Když
          // zůstal v dokumentu beze změny, vrátí se, jinak by seznam
          // nesl neviditelný řádek napořád.
          setTimeout(function () {
            if (!r.isConnected || r.classList.contains('ubytek')) return;
            if (ven) { try { ven.cancel(); } catch (ch) {} }
            r.classList.remove('prejizdi');
            delete r.dataset.strana;
          }, 320);
        };
        if (ven) ven.finished.catch(function () {}).then(hotovo); else hotovo();
        return;
      }
      // Návrat pružinou karty s rychlostí prstu: v0 v podílech zbývající
      // dráhy za ms, kladná směrem k cíli, tedy proti výchylce.
      var p = zTokenu('karta', 270, 'ease-out');
      var v0 = -vx * Math.sign(x) / Math.max(1, Math.abs(x));
      var f = pruzina(730, 38, 1, v0);
      r.style.transform = '';
      r.style.removeProperty('--prejezd');
      r.classList.remove('prejizdi');
      delete r.dataset.strana;
      if (!umiPrehrat(r) || !x) return;
      var snimky = [{ transform: 'translate3d(' + x + 'px,0,0)' }, { transform: 'none' }];
      try { r.animate(snimky, { duration: f.doba, easing: f.krivka, fill: 'none' }); }
      catch (ch) { try { r.animate(snimky, { duration: p.doba, easing: p.krivka, fill: 'none' }); } catch (ch2) {} }
    }

    function nahoru(e) { pust(e, false); }
    function zrus(e) { pust(e, true); }
    var pasivni = { passive: true };
    seznam.addEventListener('pointerdown', dolu, pasivni);
    seznam.addEventListener('pointermove', tah, pasivni);
    seznam.addEventListener('pointerup', nahoru, pasivni);
    seznam.addEventListener('pointercancel', zrus, pasivni);
    return function () {
      pust(null, true);
      seznam.classList.remove('prejezdovy');
      seznam.removeEventListener('pointerdown', dolu);
      seznam.removeEventListener('pointermove', tah);
      seznam.removeEventListener('pointerup', nahoru);
      seznam.removeEventListener('pointercancel', zrus);
    };
  }

  // ============================================================
  // PŘESKLÁDÁNÍ TAŽENÍM (motion.dev/docs/react-reorder, Motion 13.4.0:
  // Reorder.Group axis xy, dragControls jako úchop, auto-scroll)
  //
  // Karta rozdělovníku se do 2. září posouvala dlouhým stiskem vždy
  // o sloupec dál. Tažením jde do libovolného sloupce a na libovolné
  // místo v něm; sousedé uhýbají FLIPem (prerovnej s volbou vynech:
  // tažený prvek se neměří ani nepřehrává, drží ho prst) a při
  // puštění dosedne pružinou karty. Kdo volá, rozhoduje, kdy tah
  // začne: na dotyku po naplnění držení 420 ms, na stole myší po
  // 10 bodech. Hosty jsou sloupce [data-sloupec]; hotovo(sloupec,
  // index) dostane cíl a pořadí v něm, model si zapíše modul.
  //
  // POD PRSTEM NESMÍ CUKNOUT. Po přesunu do jiného sloupce se změní
  // klidová poloha prvku, a protože transform se počítá od ní, posune
  // se x0 a y0 o rozdíl nové a staré polohy. Sousedé se ptají
  // elementFromPoint nejvýš jednou za 80 ms (tažený prvek se na tu
  // chvíli schová, aby se nenašel sám). Auto-scroll: prst 40 bodů od
  // hrany plochy .stage roluje o 6 bodů na snímek, dokud se nevzdálí.
  // Sklo: --e-8 a scale 1,02 (.tazeny v pohyb.css); Surface --sk-3
  // s !important, ostatní na --sk-1, stín se přepne skokem (P2).
  // ============================================================

  var TAH_OKRAJ = 40;
  var TAH_KROK = 6;

  function tahni(el, hosty, volby) {
    volby = volby || {};
    if (!el) return;
    var sloupce = rodice(hosty);
    var stage = el.closest('.stage');
    var x0 = 0, y0 = 0, dx = 0, dy = 0, posledni = 0, cil = null, index = -1;
    var ram = 0, rolovat = 0, prvni = true, ukoncen = false;
    el.classList.add('tazeny');

    function roluj() {
      ram = 0;
      if (!stage || !rolovat || ukoncen) return;
      stage.scrollTop += rolovat * TAH_KROK;
      ram = requestAnimationFrame(roluj);
    }

    function kam(e) {
      if (!stage) return;
      var r = stage.getBoundingClientRect();
      if (e.clientY < r.top + TAH_OKRAJ) rolovat = -1;
      else if (e.clientY > r.bottom - TAH_OKRAJ) rolovat = 1;
      else rolovat = 0;
      if (rolovat && !ram) ram = requestAnimationFrame(roluj);
    }

    function move(e) {
      if (ukoncen) return;
      if (prvni) {
        // První pohyb určí nulu: kdo volá po držení, má prst už na
        // prvku a nechce skok o cestu, kterou prst urazil při držení.
        prvni = false; x0 = e.clientX; y0 = e.clientY;
      }
      dx = e.clientX - x0; dy = e.clientY - y0;
      el.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0) scale(1.02)';
      kam(e);
      if (e.timeStamp - posledni < 80) return;
      posledni = e.timeStamp;
      el.style.visibility = 'hidden';
      var pod = null;
      try { pod = document.elementFromPoint(e.clientX, e.clientY); } catch (ch) {}
      el.style.visibility = '';
      var sloupec = pod && pod.closest ? pod.closest('[data-sloupec]') : null;
      if (!sloupec || sloupce.indexOf(sloupec) < 0) return;
      var sousede = [].filter.call(sloupec.children, function (c) { return c !== el; });
      var i = -1;
      for (var j = 0; j < sousede.length; j++) {
        var q = sousede[j].getBoundingClientRect();
        if (e.clientY < q.top + q.height / 2) { i = j; break; }
      }
      if (sloupec === cil && i === index) return;
      cil = sloupec; index = i;
      var odkud = el.getBoundingClientRect();
      prerovnej(sloupce, function () {
        if (i < 0) sloupec.appendChild(el);
        else sloupec.insertBefore(el, sousede[i]);
      }, { rodina: 'plachta', vynech: el, jenPoloha: true });
      var nova = el.getBoundingClientRect();
      x0 += nova.left - odkud.left;
      y0 += nova.top - odkud.top;
    }

    function konec() {
      if (ukoncen) return;
      ukoncen = true;
      rolovat = 0;
      if (ram) { cancelAnimationFrame(ram); ram = 0; }
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', konec);
      document.removeEventListener('pointercancel', konec);
      el.removeEventListener('touchmove', brzdi);
      el.classList.remove('tazeny');
      el.style.transform = '';
      if (umiPrehrat(el) && (dx || dy)) {
        var p = zTokenu('karta', 270, 'ease-out');
        var snimky = [{ transform: 'translate3d(' + dx + 'px,' + dy + 'px,0) scale(1.02)' }, { transform: 'none' }];
        try { el.animate(snimky, { duration: p.doba, easing: p.krivka, fill: 'none' }); }
        catch (ch) { try { el.animate(snimky, { duration: p.doba, easing: 'ease-out', fill: 'none' }); } catch (ch2) {} }
      }
      if (typeof volby.hotovo === 'function') {
        var kamSloupec = cil ? cil.dataset.sloupec : (el.parentElement && el.parentElement.dataset ? el.parentElement.dataset.sloupec : null);
        var kde = el.parentElement ? [].indexOf.call(el.parentElement.children, el) : -1;
        volby.hotovo(kamSloupec || null, cil ? kde : -1, el);
      }
    }

    // Prohlížeč rozhoduje o rolování při začátku dotyku, takže
    // touch-action: none musí na prvku ležet už před pointerdown
    // (CSS obrazovky). Tohle je jen druhá závora pro tah, který už
    // běží: pokud rolování nezačalo, zabrání mu.
    function brzdi(e) { if (e.cancelable) e.preventDefault(); }
    el.addEventListener('touchmove', brzdi, { passive: false });
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerup', konec);
    document.addEventListener('pointercancel', konec);
    return konec;
  }

  // ============================================================
  // SMYČKY MIMO OBRAZ STOJÍ (motion.dev/docs/inview, Motion 13.4.0:
  // návratová funkce z callbacku běží při odchodu z obrazu)
  //
  // Nekonečné smyčky (pulz kontrolky .lamp, neurčitý pruh
  // q-pruh.neurcity, kroužek q-kruh.neurcity) běžely i tam, kde nebyly
  // vidět, třeba kontrolky připojení v Nastavení pod ohybem. Pozorovatel
  // je zastaví (třída stoji, animation-play-state: paused v pohyb.css)
  // a rozběhne, když se dorolují. Davidovo "animace všude bez výjimek"
  // se týká zařízení a režimů, ne prvků mimo obraz: co není vidět,
  // se nekreslí, a to není vypnutí pohybu, to je úspora snímků. Ať to
  // za půl roku nikdo nevrací jako regresi.
  //
  // Zkouška v projdi.js, která měří pulz kontrolky, měří prvek v obraze
  // (dorolovaný), a brány, které čekají na dojezd animací, nekonečné
  // smyčky vyjímají (iterations Infinity), takže pauza je jim jedno.
  // ============================================================

  var SMYCKY = '.lamp:not(.off), .q-pruh.neurcity, .q-kruh.neurcity';
  var smycky = window.IntersectionObserver ? new IntersectionObserver(function (zaznamy) {
    zaznamy.forEach(function (z) { z.target.classList.toggle('stoji', !z.isIntersecting); });
  }, { threshold: 0 }) : null;

  function hlidejSmycky(korenec) {
    if (!smycky || !korenec || !korenec.querySelectorAll) return;
    [].forEach.call(korenec.querySelectorAll(SMYCKY), function (el) { smycky.observe(el); });
  }

  // ============================================================
  // JISKRY (Kokonut UI particle-button.tsx 1.0.0: šest částic z tlačítka
  // po kliknutí; tady z pevných úhlů, ne náhodně, aby shoda.js měřila
  // týž tvar na obou zařízeních)
  //
  // Šest teček akcentu vyletí ze středu tlačítka po šesti pevných
  // úhlech (po 60 stupních, první na 15), 16 bodů daleko, 375 ms
  // (MUI complex), krytí 1 na 0. Leží v body, ne v tlačítku: tlačítko
  // má overflow hidden a ořízlo by je. Tlačítko s třídou jiskry je jen
  // značka pro delegaci pointerup (nasadOdezvu), nic se nevěší na
  // prvek. Surface: tečka nese vlasovou linku --sk-hrana jako outline,
  // ne box-shadow (pohyb.css, .q-jiskra).
  // ============================================================

  var JISKRY_UHLY = [15, 75, 135, 195, 255, 315];

  function jiskry(el) {
    if (!el || !umiPrehrat(el) || !volitelny()) return;
    var r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    JISKRY_UHLY.forEach(function (uhel) {
      var t = document.createElement('i');
      t.className = 'q-jiskra';
      t.setAttribute('aria-hidden', 'true');
      t.style.left = cx.toFixed(1) + 'px';
      t.style.top = cy.toFixed(1) + 'px';
      document.body.appendChild(t);
      var a = uhel * Math.PI / 180;
      var kam = 'translate(' + (Math.cos(a) * 16).toFixed(1) + 'px,' + (Math.sin(a) * 16).toFixed(1) + 'px)';
      var b;
      try {
        b = t.animate(
          [{ transform: 'scale(0.4)', opacity: 1 }, { transform: kam + ' scale(1)', opacity: 0 }],
          { duration: 375, easing: 'cubic-bezier(0.0, 0, 0.2, 1)', fill: 'forwards' });
      } catch (e) { t.remove(); return; }
      b.onfinish = b.oncancel = function () { if (t.parentNode) t.parentNode.removeChild(t); };
    });
  }

  // ============================================================
  // NAJETÍ NA STOLE (motion.dev/docs/hover, Motion 13.4.0: hover(el,
  // start => end) filtruje najetí emulované z dotyku)
  //
  // Najetí je v CSS pod (hover: hover) and (pointer: fine) a tam má
  // zůstat; tahle funkce je jen pro najetí, které něco SPOUŠTÍ a při
  // odjetí ruší (jiskra na dlaždici, náhled). Dotyk se filtruje podle
  // pointerType, protože prohlížeč po ťuknutí posílá pointerenter
  // i z prstu a najetí by zůstalo viset.
  // ============================================================

  function najeti(el, start) {
    if (!el || typeof start !== 'function') return function () {};
    function vstup(e) {
      if (e.pointerType === 'touch') return;
      var konec = start(el, e);
      function odjezd() {
        el.removeEventListener('pointerleave', odjezd);
        if (typeof konec === 'function') konec(el);
      }
      el.addEventListener('pointerleave', odjezd);
    }
    el.addEventListener('pointerenter', vstup);
    return function () { el.removeEventListener('pointerenter', vstup); };
  }

  // ============================================================
  // KRESLENÍ CEST (motion.dev/docs/animate, oddíl SVG paths, Motion
  // 13.4.0: pathLength 0 až 1 na cestě, jednotková délka bez měření)
  //
  // Jednotkový pathLength="1" dělá z každé cesty tutéž rovnici bez
  // getTotalLength a bez --delka. Háček zaškrtnutí dostává značku od
  // rámu (etalon.css, inline svg .hacek s pathLength="1"), ikona slotu
  // lišty ji nemá (app.js slotZnacka), tak ji dopíše tahle funkce.
  // Kreslení samo je v pohyb.css (oddíl KRESLENÍ CEST).
  // ============================================================

  function jednotkoveCesty(cesty) {
    if (!cesty) return;
    [].forEach.call(cesty, function (c) {
      if (!c.hasAttribute('pathLength')) c.setAttribute('pathLength', '1');
    });
  }

  // ============================================================
  // VOLITELNÝ POHYB
  //
  // vkus.md P6 (prefers-reduced-motion: jen krytí do 0,2 s) a P8 (slabý
  // stroj, hardwareConcurrency do 4, vynechat volitelné animace)
  // repozitář vědomě NEZAVÁDÍ: rozhodnutí Davida ze 14. srpna
  // (docs/16-backlog.md, položka 7; docs/03-design.md, oddíl Pohyb:
  // "Systémové snížení pohybu se NErespektuje"). Recepty, které by se
  // tím vypínaly (sdílený prvek, jiskry, náklon, přejezd), stojí za
  // touhle jedinou branou, aby se rozhodnutí dalo obrátit na jednom
  // řádku; dokud se neobrátí, vrací true. Rozhodnutí je Davidovo,
  // ne agentovo, a zapisuje se do docs/38-vlna15.md jako otevřená
  // otázka.
  // ============================================================

  function volitelny() { return true; }

  // Odezva na dotek a doraz seznamu se nikde nevolají, ty se jen
  // nasadí. Musí být na dokumentu dřív, než se objeví první obrazovka,
  // jinak by první ťuknutí do appky nemělo pod prstem nic.
  nasadOdezvu();
  nasadDoraz();
  // Setrvačnost listu je na témže místě a ze stejného důvodu: kdyby se
  // vázala az na první obrazovku, první odrolování by se neopozdilo.
  nasadVlek();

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
    bezPohybu: bezPohybu,
    // Vlna 15, viz hlavičku souboru.
    sled: sled,
    pruzina: pruzina,
    telo: telo,
    dojedVse: dojedVse,
    najeti: najeti,
    odejdi: odejdi,
    stehuj: stehuj,
    posledniStisk: posledniStisk,
    slova: slova,
    prejezd: prejezd,
    tahni: tahni,
    hlidejSmycky: hlidejSmycky,
    jiskry: jiskry,
    jednotkoveCesty: jednotkoveCesty,
    volitelny: volitelny
  };
})();
