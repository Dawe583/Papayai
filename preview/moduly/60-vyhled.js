/* ============================================================
   Etalon, výhled, v liště Runway. Oddíl C z docs/08-cim-nahradit-cas.md.

   Jedna obrazovka: vyhled. V liště sedí na místě, kde býval Čas.

   Nic se tady nepočítá podruhé. vyhled(), pipeline(), odtok(),
   konverze() a dobaDoZaplaceni() jsou v data.js, tenhle soubor je jen
   kreslí. Když se změní pravidlo, mění se v datech, ne tady.

   Proč je runway hlavní číslo: podle 05-vyzkum.md jsou výkyvy příjmů
   hlavní bolest a runway je jediné číslo, které z nich udělá datum.
   Bez stavu účtu ho ale spočítat nejde, a to je jediný stav, kdy
   obrazovka místo čísla ukáže výzvu. Nula by byla lež.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  var D = window.Etalon.data;

  // Pohyb je volitelná vrstva sestavení, obrazovka se o ni nesmí opřít.
  // Když chybí, počítadlo jen zapíše text a obrazovka stojí dál. Náhrady
  // proto končí ve stejném stavu jako pohyb, jen okamžitě.
  var P = window.Etalon.pohyb || {
    odometr: function (el, text) { if (el) el.textContent = text; },
    cislo: function (el, text) { if (el) el.textContent = text; },
    zmena: function (el, text) { if (el) el.textContent = text; },
    kontrolka: function (el, sviti) { if (el) el.classList.toggle('off', !sviti); },
    bezPohybu: function () { return true; }
  };

  // Konstanty VYSKA 48 a ZAKLAD 20 odsud odešly. Držela je jediná věc,
  // linka odtoku, která se posazovala v bodech, takže musela sedět
  // s --pas a --zaklad ve fragmentu. Linka je od sloučení obrazovek táž
  // součástka jako ryska průměru na Cash (.graf .ref v etalon.css): měří
  // se procentem vlastní výšky, tedy plochy pásu, a modul žádnou výšku
  // v bodech nezná. Bez toho by se graf nemohl přepínat podle šířky
  // dráhy, protože pás se s ní mění.

  // Kolik položek pipeline se vypíše. Paušál z péče se rozpadá na dvanáct
  // měsíčních plateb, takže bez stropu by seznam přerostl obrazovku a
  // zbytek výhledu by spadl pod okraj.
  var STROP = 8;

  // ============================================================
  // DROBNOSTI
  // ============================================================

  function q(el, klic) { return el.querySelector('[data-p="' + klic + '"]'); }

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

  /** Číslo se nepřepisuje, ale přestaví: dosedne jen ta část zápisu,
      která se opravdu změnila, a podle toho, jestli hodnota roste nebo
      klesá. Číslo, které zůstalo, se nehne, a to je tady důležitější než
      pohyb sám: kresli běží při každé změně dat. */
  function pisCislo(el, klic, text) {
    var x = q(el, klic);
    if (x) P.zmena(x, text);
    return x;
  }

  // ============================================================
  // POHYB OBRAZOVKY
  //
  // Dvě věci, které CSS samo nespustí: rozjezd ukazatele při příchodu
  // a přírůstek v seznamu, který se skládá jedním zápisem.
  // ============================================================

  /** Co se má rozjet, až obrazovka dosedne, ne při každém překreslení.
      Rám kreslí a příchod obrazovky pouští hned za kreslením, takže se
      v kresli() o něm ještě neví. Fronta mikroúloh se vyprázdní na konci
      téhož kroku, tedy už po příchodu a ještě před vykreslením snímku:
      třída příchodu v tu chvíli na ploše leží a nic mezitím neproblikne. */
  function priPrichodu(el, co) {
    if (!window.Promise) return;
    Promise.resolve().then(function () {
      var plocha = el.querySelector('.stage') || el;
      if (plocha.classList.contains('najezd')) co();
    });
  }

  /** Postaví prvek na začátek dráhy a hned ho pustí na hodnotu, kterou už
      má zapsanou. Skok na začátek nesmí být vidět, proto se dělá bez
      přechodu a s vynuceným přepočtem mezi tím. Dojezd si drží styl
      prvku, tady se ukazatel jen vrátí na začátek dráhy. */
  function rozjedZe(x, vlastnost, zacatek) {
    if (!x || P.bezPohybu()) return;
    var cil = x.style[vlastnost];
    if (!cil) return;
    x.style.transition = 'none';
    x.style[vlastnost] = zacatek;
    void x.offsetHeight;
    x.style.transition = '';
    x.style[vlastnost] = cil;
  }

  // Kolik řádků smí přibýt po jednom. Když se seznam vymění celý, není to
  // přírůstek, ale jiný obsah, a ten přijíždí jako deska, viz najezd().
  var PRIRUSTKU = 3;

  /** Seznam, který ví, co v něm přibylo. Skládá se pořád jedním zápisem,
      protože přepis naslepo by shodil stisk pod prstem, ale k zápisu si
      drží klíče řádků. Co v seznamu od minule není, se do něj zasune;
      co v něm bylo, stojí. */
  function seznam(host, radky) {
    if (!host) return;
    var kod = radky.map(function (r) { return r.kod; }).join('');
    if (host.dataset.slozeno === kod) return;

    // Poprvé se nic nezasouvá. V ploše do té chvíle leží obsah z fragmentu,
    // tedy návrhová pravda, a ta se vyměňuje celá.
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

  /** Nová položka se do seznamu zasune shora. Třídu si nasazuje modul,
      takže si ji taky musí sundat, jinak by na řádku zůstala ležet
      výplň animace a příští přírůstek by se nespustil. */
  function zasun(radek) {
    if (!radek || P.bezPohybu()) return;
    radek.classList.add('prirustek');
    setTimeout(function () { radek.classList.remove('prirustek'); }, 380);
  }

  /** Jména zakázek a klientů píše uživatel, do značek se nesmí dostat
      syrová. */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function cislo(n) { return D.cislo(n || 0); }
  function kc(n) { return cislo(n) + ' Kč'; }

  // Vlastní kusy() a tydny() odsud odešly 21. srpna. Množné číslo drží
  // D.kusy z data.js a angličtina má dva tvary, ne tři, takže by tady
  // stálo jedno z devatenácti opsaných pravidel pro jednu věc
  // (docs/21-slovnik.md, oddíl Množné číslo).

  function datumDne(d) { return d ? D.datum(D.den(d)) : ''; }

  // ============================================================
  // RUNWAY
  //
  // Tři stavy a všechny tři jsou normální provoz:
  //   číslo     runway v týdnech a datum hned u něj
  //   přes rok  peníze do dvanácti měsíců nedojdou, číslo by lhalo
  //   výzva     není zůstatek, runway se spočítat nedá
  // ============================================================

  function kresliRunway(el, v) {
    ukaz(el, 'vyzva', !v.maZustatek);
    ukaz(el, 'runway', v.maZustatek);
    if (!v.maZustatek) return;

    var znamo = v.runwayTydnu !== null;
    ukaz(el, 'cislo', znamo);
    ukaz(el, 'prekrok', !znamo);

    // Simulace jde na dvanáct měsíců. Dál appka nevidí, tak se místo
    // vymyšleného čísla ukáže slovo. Věta pod ním je ve fragmentu, tady
    // není co dopisovat.
    if (!znamo) return;

    // Datum se čte rychleji než poměr, tak stojí hned u čísla.
    P.odometr(q(el, 'tydnu'), String(v.runwayTydnu));
    // Jednotka stojí vedle číslice, takže se píše bez čísla: D.kusy vrací
    // i počet, a "14 14 weeks" by byla hloupost. Bere se z něj jenom tvar.
    pis(el, 'jednotka', v.runwayTydnu === 1 ? 'week' : 'weeks');
    pis(el, 'doKdy', 'until ' + datumDne(v.doKdy));
    kresliPruh(el, v.runwayTydnu);
  }

  /* Obzor simulace. Dvanáct měsíců, tedy 52 týdnů, a dál appka nevidí:
     runwayTydnu je nad tím null a na desce místo čísla stojí slovo.
     Táž hodnota drží OBZOR v 85-scenarios.js, protože obě obrazovky měří
     touž stupnicí; kdo mění jednu, ať mění obojí. */
  var OBZOR = 52;

  /** Pruh pod hlavním číslem. Číslo říká čtrnáct týdnů, pruh říká, že je
      to čtvrtina obzoru: bez měřítka se čtrnáct nedá přečíst jako moc
      nebo málo.

      BARVA SE ZAPÍNÁ AŽ POD ČTVRTINOU. Runway kratší než tři měsíce je
      to, kvůli čemu se rozhoduje, delší je běžný provoz. Pruh, který
      svítí pořád, neznamená nic. */
  function kresliPruh(el, tydnu) {
    var blok = q(el, 'pruhBlok');
    if (!blok) return;
    var podil = Math.max(0, Math.min(100, Math.round((tydnu || 0) / OBZOR * 100)));
    pis(el, 'pruhPopis', tydnu + ' of ' + OBZOR + ' weeks');
    var pruh = q(el, 'pruh');
    if (!pruh) return;
    var dil = pruh.querySelector('.dil');
    if (dil) dil.style.setProperty('--hodnota', podil + '%');
    pruh.classList.toggle('pozor', podil < 25);
  }

  function kresliStaty(el, v) {
    var jiste = cislo(v.jisteCelkem);
    var vazene = cislo(v.vazeneCelkem);
    var odtok = cislo(v.odtok.celkem);
    // Tři čísla, která se hýbou samostatně. Zaplacená faktura zvedne jisté
    // a pipeline ubere, takže každé z nich dosedne svým směrem.
    pisCislo(el, 'jiste', jiste);
    pisCislo(el, 'vazene', vazene);
    pisCislo(el, 'odtok', odtok);

    // Zmenšování tisku nad milion odešlo. Tři čísla stojí od sloučení
    // obrazovek ve svislé dráze (.stats.sloupec), tedy každé přes celou
    // šířku boku: 270 bodů unese osmimístnou částku v T3 i s popiskem,
    // kdežto vodorovně měla dvojice devadesát bodů a musela se srážet.

    // Kolik z očekávaných peněz nikdo neslíbil. Jisté a vážené stály do
    // 20. srpna jako dvě čísla vedle sebe a poměr se z nich musel počítat
    // okem; pruh ho ukáže. Když nečeká nic, blok zmizí celý: nula ku nule
    // není nula procent, to je otázka bez odpovědi.
    var soucet = (v.jisteCelkem || 0) + (v.vazeneCelkem || 0);
    ukaz(el, 'vahaBlok', soucet > 0);
    if (soucet > 0) {
      var podil = Math.round((v.vazeneCelkem || 0) / soucet * 100);
      pis(el, 'vahaPodil', podil + ' %');
      var dil = q(el, 'vahaDil');
      if (dil) dil.style.setProperty('--hodnota', podil + '%');
    }
  }

  /** Z čeho se skládá odtok. Runway je zůstatek dělený odtokem, takže
      je tohle jmenovatel hlavního čísla rozepsaný na tři položky.
      Nepočítá se tu nic: odtok() v data.js vrací provoz, odběr i daň
      hotové a tenhle blok je jen kreslí.

      Proč to má smysl v boku: odtok byl do 21. srpna jedno číslo v
      legendě grafu, se kterým se nedalo nic dělat. Každá z těch tří
      položek se přitom ovládá jinde (provoz v nákladech, odběr a daň
      v Settings), takže rozpad je první krok k tomu s odtokem pohnout. */
  function kresliOdtok(el, v) {
    pisCislo(el, 'rwProvoz', cislo(v.odtok.provoz));
    pisCislo(el, 'rwOdber', cislo(v.odtok.odber));
    pisCislo(el, 'rwDan', cislo(v.odtok.dan));
  }

  // ============================================================
  // DVANÁCT SLOUPCŮ
  //
  // Dole nasmlouvané a jisté, nad tím vážená pipeline. Vodorovná linka
  // je odtok za měsíc. Sloupec, který poprvé klesne pod linku, dostane
  // čárkovaný rám do výše linky, plnou tuš popisku a pomalý pulz,
  // protože kvůli němu se sem člověk dívá.
  // ============================================================

  /** První měsíc, kdy příjem nepokryje odtok. Není to totéž co první
      díra: pod linkou se dá chvíli žít ze zůstatku. */
  function prvniPodLinkou(v) {
    for (var i = 0; i < v.mesice.length; i++) {
      if (v.mesice[i].podOdtokem) return i;
    }
    return -1;
  }

  function novySloupec() {
    var bar = document.createElement('div');
    bar.className = 'bar';
    ['chybi', 'vazene', 'jiste'].forEach(function (dil) {
      var i = document.createElement('i');
      i.className = dil;
      bar.appendChild(i);
    });
    bar.appendChild(document.createElement('span'));
    return bar;
  }

  function kresliSloupce(el, v, pod) {
    // VLNA 7: PŘEDPOVĚĎ ZŮSTATKU JAKO ČÁRA. Sloupcové dvojité díly
    // (jisté/vážená) vypadaly u grafu, který má vyprávět o budoucnosti,
    // neprofesionálně a do malé krabičky se nevešly. Nově kreslí
    // kresba.cara kumulativní bilanci dvanáct měsíců dopředu: jistá
    // čára s plochou a hladkou kubikou, vážená čárkovaná nad ní.
    // Průnik pod nulu se nekreslí (kresba neumí zápornou základnu),
    // o měsíci, kdy příjem přestane pokrývat odtok, říká žluté hlášení
    // nad grafem, které už tu dřív bylo.
    var host = q(el, 'sloupce');
    if (!host) return;
    var K = window.Etalon.kresba;
    if (!K || typeof K.cara !== 'function') return;

    var odtok = v.odtok.celkem;
    var zustatek = (D.db.nastaveni && D.db.nastaveni.zustatek) || 0;
    var jiste = [], vazene = [], popisky = [];
    var bj = zustatek, bv = zustatek;
    v.mesice.forEach(function (m) {
      bj += m.jiste - odtok; if (bj < 0) bj = 0;
      bv += m.vazene - odtok; if (bv < 0) bv = 0;
      jiste.push(Math.round(bj));
      vazene.push(Math.round(bv));
      popisky.push(D.MESICE_3[m.mesic.getMonth()]);
    });

    // Bez zůstatku a bez příjmu je celá předpověď nula a čára by kreslila
    // plochou nulu u nuly, což není graf, to je zástupka. Kresba má na to
    // prázdný stav a ten se sem hodí víc (prazdno() z 05-graf.js bral
    // nulu jako číslo, takže by sám nerozeznal prázdno).
    var neco = jiste.some(function (x) { return x > 0; }) ||
               vazene.some(function (x) { return x > 0; });
    if (!neco) {
      K.prazdno(host, 'No balance yet. Add one in Settings and the forecast draws itself.');
      return;
    }

    // Šířka se MĚŘÍ z hostitele, ne se natahuje procenty: kresba si ji
    // vezme v bodech v okamžiku kreslení (rozmer čte --graf-sirka s
    // defaultem 240, což je míra malého grafu, ne předpovědi přes celou
    // desku). Pás 200 bodů, aby dvanáct měsíců mělo kde dýchat.
    K.cara(host, {
      sirka: Math.max(320, Math.round(host.clientWidth || 960)),
      pas: 200,
      rady: [
        { jmeno: 'Balance, committed', hodnoty: jiste, plocha: true, hladko: true },
        { jmeno: 'Weighted', hodnoty: vazene, carkovana: true, hladko: true }
      ],
      popisky: popisky,
      format: function (x) { return kc(x); },
      popis: 'Twelve months ahead, balance forecast, burn ' + kc(odtok) + ' a month' +
        (pod >= 0 ? ', first month below it ' + v.mesice[pod].nazev : ', never below burn'),
      prazdno: 'No balance yet. Add one in Settings and the forecast draws itself.'
    });
  }

  // ============================================================
  // NEJBLIŽŠÍ DÍRA
  //
  // Jeden řádek a kontrolka. Bez zůstatku se díra počítat nedá, ale
  // měsíc, ve kterém příjem nepokryje odtok, ano, tak se řekne aspoň
  // ten. Vymyšlené číslo tady nesmí padnout ani jednou.
  // ============================================================

  function kresliDiru(el, v, pod) {
    var text;
    var hori;

    if (v.maZustatek && v.prvniDira) {
      text = D.MESICE[v.prvniDira.mesic.getMonth()] + ' is short by ' +
        kc(v.prvniDira.chybi) + '.';
      hori = true;
    } else if (v.maZustatek) {
      text = 'No gap within a year, the balance stays above zero.';
      hori = false;
    } else if (pod >= 0) {
      var m = v.mesice[pod];
      text = m.nazev + ': income falls short of burn by ' + kc(m.odtok - m.prijem) + '.';
      hori = true;
    } else {
      text = 'Every month covers the burn. The gap needs an account balance.';
      hori = false;
    }

    pis(el, 'dira', text);
    // Závažnost místo doutnavky. Kontrolka uměla jen svítit a nesvítit,
    // hláška řekne totéž barvou i znakem, a hlavně to jde přečíst i bez
    // rozeznávání barev. Díra je varování, protože peníze dojdou;
    // nedostatek díry je úspěch, ne ticho.
    var stav = q(el, 'diraStav');
    if (stav) {
      stav.classList.toggle('varovani', hori);
      stav.classList.toggle('uspech', !hori);
    }
    pis(el, 'diraZnak', hori ? '!' : '+');
  }

  // ============================================================
  // PIPELINE PO POLOŽKÁCH
  //
  // Seřazené podle očekávaného dne platby, tedy podle toho, kdy peníze
  // opravdu přistanou, ne podle termínu. U nejisté položky stojí pod
  // částkou váha v procentech, u jisté ne: sto procent je šum.
  // ============================================================

  /** Kam řádek vede. Zakázka má vlastní id, faktura ho nese přes platbu
      a paušál má za id ještě pořadí měsíce, protože jich je dvanáct.
      Když zakázka není, řádek se neproklikne, jinak by odkaz vedl na
      prázdný detail. */
  function kamVede(x) {
    var id = null;
    if (x.druh === 'zakazka') id = x.id;
    else if (x.druh === 'pausal') id = String(x.id).split('-')[0];
    else {
      var p = D.db.platby.filter(function (y) { return y.id === x.id; })[0];
      id = p ? p.zakazka : null;
    }
    return (id && D.zakazka(id)) ? id : null;
  }

  function polozka(x) {
    var kam = kamVede(x);
    var pod = [x.klient, x.faze, datumDne(x.kdy)].filter(function (s) {
      return !!s;
    }).join(', ');
    // Řádek seznamu z knihovny. Pod částkou stojí štítek: u jisté položky
    // říká, že jsou ty peníze sjednané, u nejisté váhu fáze v procentech.
    // Do 20. srpna to byl potlačený podřádek u jistých položek prázdný,
    // takže se dvě různé jistoty kreslily stejně.
    var stitek = x.jiste
      ? '<span class="q-chip mala uspech prijel">committed</span>'
      : '<span class="q-chip mala prijel">' + Math.round(x.vaha * 100) + ' %</span>';
    var znacka = kam ? 'button' : 'div';
    return '<' + znacka + ' class="q-polozka' + (kam ? ' klik' : '') + '"' +
      (kam ? ' data-go="zakazka" data-id="' + esc(kam) + '"' : '') + '>' +
      '<span class="telo"><span class="nazev">' + esc(x.nazev) + '</span>' +
      '<span class="druhy">' + esc(pod) + '</span></span>' +
      '<span class="akce">' + cislo(x.vazene) + stitek + '</span></' + znacka + '>';
  }

  /** Zbytek pod stropem. Neschovává se mlčky, protože ty peníze v grafu
      výš započítané jsou. */
  function zbytek(polozky) {
    var soucet = polozky.reduce(function (a, x) { return a + x.vazene; }, 0);
    return '<div class="q-polozka muted">' +
      '<span class="telo"><span class="nazev">Further into the year</span>' +
      '<span class="druhy">' + D.kusy(polozky.length, 'item') +
      ', counted in the chart</span></span>' +
      '<span class="akce">' + cislo(soucet) + '</span></div>';
  }

  function kresliPipeline(el, v) {
    var polozky = v.pipeline;
    pis(el, 'pocet', D.kusy(polozky.length, 'item'));
    ukaz(el, 'prazdno', polozky.length === 0);

    // Klíč je druh a id, ne pořadí. Podle něj se pozná, co v seznamu
    // opravdu přibylo: zaplacená faktura zmizí a položky se posunou, ale
    // zasunout se má jen ta jedna, která je nová.
    var radky = polozky.slice(0, STROP).map(function (x) {
      return { klic: x.druh + ':' + x.id, kod: polozka(x) };
    });
    if (polozky.length > STROP) {
      radky.push({ klic: 'zbytek', kod: zbytek(polozky.slice(STROP)) });
    }
    seznam(q(el, 'pipeline'), radky);
  }

  /** Odkud je váha. Když je vlastní, řekne se z čeho, když není, řekne
      se, že je cizí. Bez toho si člověk do výhledu lže směrem nahoru,
      a to je nejhorší chyba, jakou tahle obrazovka umí udělat.
      Poctivě jde měřit jediná fáze, nabídka: u ní se zapisuje i to,
      co nevyšlo. */
  function puvodVah(v) {
    var n = D.konverze()[2];
    var veta = n.vlastni
      ? 'The proposal weight ' + Math.round(n.vaha * 100) + ' % is yours, from ' +
        D.kusy(n.vzorek, 'answered proposal') +
        '. Inquiry and call run on an outside estimate.'
      : 'Phase weights are an outside estimate, not your numbers.';

    var dz = v.dobaDoZaplaceni;
    veta += dz.vzorek
      ? ' Payment day is the due date plus ' + D.dnu(dz.dnu) + ', median of ' +
        D.kusy(dz.vzorek, 'invoice') + '.'
      : ' Payment day is the due date plus 14 days, no sample of your own yet.';
    return veta;
  }

  /** Blok Deadlines, VLNA 1 planu slouceni. Tabulka terminovniku
      ctena pres O.terminy: 70-terminy.js se nemeni, vola se jeho
      kreslici funkce nad vlastnim blokem. Chybejici sloty v bloku
      kresliDoPlochy preskoci, takze staci data-p="seznam"; ostatni
      klice (pocet, popis a dalsi) sem nepatri, protoze data-p="pocet"
      uz nese seznam pipeline vyse a querySelector by nasel prvni
      z nich. Soubor 24-terminy.html zatim zustava, maze ho vlna 3. */
  function kresliTerminy(el) {
    var blok = q(el, 'rwTerminy');
    if (!blok) return;
    var t = window.Etalon.terminovnik;
    if (t && typeof t.kresli === 'function') t.kresli(blok);
    // Povinnosti dosednou po radcich, ale jen pri vstupu na obrazovku.
    // Stejny postup jako O.terminy na vlastni desce.
    priPrichodu(el, function () {
      if (P.lamely) P.lamely(q(blok, 'seznam'));
    });
  }

  window.Etalon.obrazovky = window.Etalon.obrazovky || {};

  window.Etalon.obrazovky.vyhled = {

    kresli: function (el) {
      var v = D.vyhled();
      var pod = prvniPodLinkou(v);

      kresliRunway(el, v);
      kresliStaty(el, v);
      kresliOdtok(el, v);
      kresliSloupce(el, v, pod);
      kresliDiru(el, v, pod);
      kresliPipeline(el, v);
      pis(el, 'puvod', puvodVah(v));
      kresliTerminy(el);

      // Oddíl Audit si kreslí Audit sám, viz 80-revize.js. Runway o něm
      // nemusí vědět nic než to, že se má zeptat, a bez nálezů si oddíl
      // uklidí sám. Do sloučení obrazovek tu stála rytá řádka, která na
      // Audit odkazovala jako na obrazovku; obrazovka zanikla a je z ní
      // oddíl na téhle desce.
      if (window.Etalon.audit) window.Etalon.audit.kresli(el);
    },

    sestav: function (el) {
      if (window.Etalon.audit) window.Etalon.audit.sestav(el);
      // Tuknuti na radek Deadlines vysune plachtu s povinnosti.
      // Plachtu umi O.terminy, tak se vola jeho otevreni, 70-terminy.js
      // se nemeni. Vlastni cvaknuti ne, plachta se ozve sama.
      el.addEventListener('click', function (e) {
        var blok = e.target.closest('[data-p="rwTerminy"]');
        if (!blok) return;
        var r = e.target.closest('[data-akce="otevri"]');
        if (!r) return;
        var t = window.Etalon.terminovnik;
        if (t && typeof t.otevri === 'function') t.otevri(r.dataset.kdy);
      });
    }
  };
})();
