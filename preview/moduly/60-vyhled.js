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

  /* ============================================================
     JISKRA V ŘÁDKU (.q-jiskra-radek, vzorník 97)

     Rodina ležela od vlny Design hotová v knihovna.css:4286 a nebyla
     ani na jedné skutečné obrazovce. Runway přitom ukazuje tři čísla,
     Committed, Weighted a Burn, a z každého z nich je vidět jen dnešní
     součet: jestli jistý příjem v příštích měsících roste nebo klesá,
     se z něj nepozná, a přesně kvůli tomu se sem chodí.

     PROČ SE KRESLÍ TADY A NE PŘES kresba.jiskra(). K.jiskra staví
     měřidlo s přechodem, cíli a bublinou. Tahle rodina je POPISEK,
     120 na 18 bodů, bez osy a bez interakce, a celý vzhled jí drží CSS.
     Zbývá spočítat cestu, což je pět řádků. Týž kód drží 20-penize.js
     u jiskry na Cash; sdílet by se dal jedině přes nové globální jméno
     na window.Etalon a to je horší než pět řádků dvakrát.

     Rovná řada se nekreslí vůbec: čára bez sklonu netvrdí nic.
     ============================================================ */
  var JISKRA_SIRKA = 120;
  var JISKRA_VYSKA = 18;
  // Tah je 2 body, takže střed čáry nesmí na hranu viewBoxu: půlka
  // tahu by se usekla.
  var JISKRA_OKRAJ = 2;

  function jiskraRadek(hodnoty, popis, ticha) {
    var body = (hodnoty || []).filter(function (h) { return isFinite(h); });
    if (body.length < 2) return '';
    var max = Math.max.apply(null, body);
    var min = Math.min.apply(null, body);
    if (max === min) return '';
    var pas = JISKRA_VYSKA - JISKRA_OKRAJ * 2;
    var krok = (JISKRA_SIRKA - JISKRA_OKRAJ * 2) / (body.length - 1);
    var cesta = '';
    var kx = 0, ky = 0;
    body.forEach(function (h, i) {
      kx = Math.round((JISKRA_OKRAJ + i * krok) * 10) / 10;
      ky = Math.round((JISKRA_OKRAJ + (1 - (h - min) / (max - min)) * pas) * 10) / 10;
      cesta += (i ? ' L' : 'M') + kx + ' ' + ky;
    });
    return '<svg class="q-jiskra-radek' + (ticha ? ' ticha' : '') +
      '" viewBox="0 0 ' + JISKRA_SIRKA + ' ' + JISKRA_VYSKA +
      '" role="img" aria-label="' + esc(popis) + '">' +
      '<path d="' + cesta + '" />' +
      '<circle cx="' + kx + '" cy="' + ky + '" r="2.5" /></svg>';
  }

  /** Jiskra k jednomu ze tří čísel. Host se schová i s ní, když se
      nedá nakreslit: prázdné místo po grafu je horší než žádné. */
  function kresliJiskru(el, klic, hodnoty, popis, ticha) {
    var host = q(el, klic);
    if (!host) return;
    var kod = jiskraRadek(hodnoty, popis, ticha);
    if (host.innerHTML !== kod) host.innerHTML = kod;
    host.hidden = !kod;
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
  var esc = window.Etalon.esc;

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

    /* TREND POD DVĚMA ZE TŘÍ ČÍSEL, vlna 16 (.q-jiskra-radek).
       Committed a Weighted se měsíc od měsíce mění a jejich řada leží
       hotová ve v.mesice, tedy v týchž datech, ze kterých se kreslí graf
       nad nimi; nic se nepočítá znovu.

       BURN JISKRU NEMÁ, A JE TO ZÁMĚR. odtok() vrací jednu měsíční
       hodnotu a vyhled() ji nese do všech dvanácti měsíců stejnou
       (m.odtok = o.celkem), takže by to byla vodorovná čára tvářící se
       jako trend. Rovná řada se nekreslí (jiskraRadek vrací prázdno),
       takže by řádek stejně zmizel; tenhle odstavec říká, že to není
       opomenutí.

       Weighted jede na tiché variantě, protože je to odhad, ne jistota:
       táž věta jako u čárkované čáry ve velkém grafu. */
    var mesice = v.mesice || [];
    kresliJiskru(el, 'jiskraJiste',
      mesice.map(function (m) { return m.jiste; }),
      'Committed income over the next twelve months', false);
    kresliJiskru(el, 'jiskraVazene',
      mesice.map(function (m) { return m.vazene; }),
      'Weighted pipeline over the next twelve months', true);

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
    var o = v.odtok;

    /* PĚT AŽ ŠEST POLOŽEK, NE TŘI, vlna 16, a je to oprava součtu.
       Datová vrstva ve verzi 14 rozšířila odtok() o měsíční díl
       předplatného a smluv a u plátce o odvod DPH, a vrací od té chvíle
       celý rozpad (naklady, predplatne, smlouvy, odber, dan, dph). Tři
       čísla nad tím součtem přestala dávat celek: Operating držel jen
       náklady a zbytek nebyl vidět nikde.

       Naměřeno nad zkušebními daty: odtok 59 984 na 68 284, runway 158
       na 135 dnů. Tenhle blok se nemění na výpočtu, mění se na tom,
       kolik z už spočítaného rozpadu ukáže: sčítá se dál v odtok(),
       tady se jen kreslí.

       Operating je nově jen naklady, ne provoz: provoz je součet
       nákladů, předplatného a smluv, a kdyby ho nesl řádek Operating,
       sečetly by se ty dvě položky v rozpadu dvakrát.

       Nulový řádek se schová. Kdo nemá jediné předplatné, nemá se dívat
       na nulu; DPH má řádek jedině u plátce, protože u neplátce je odvod
       nula z definice a nulový řádek by tvrdil, že se odvádí nic. */
    pisCislo(el, 'rwProvoz', cislo(o.naklady === undefined ? o.provoz : o.naklady));
    pisCislo(el, 'rwPredplatne', cislo(o.predplatne || 0));
    pisCislo(el, 'rwSmlouvy', cislo(o.smlouvy || 0));
    pisCislo(el, 'rwOdber', cislo(o.odber));
    pisCislo(el, 'rwDan', cislo(o.dan));
    pisCislo(el, 'rwDph', cislo(o.dph || 0));
    ukaz(el, 'rwPredplatneBlok', (o.predplatne || 0) > 0);
    ukaz(el, 'rwSmlouvyBlok', (o.smlouvy || 0) > 0);
    ukaz(el, 'rwDphBlok', !!(D.db.nastaveni && D.db.nastaveni.dphPlatce) && (o.dph || 0) > 0);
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
    // PŘEDPOVĚĎ SMÍ POD NULU, VLNA 15 (bklit profit-loss-line.tsx,
    // @bklitui/ui 0.0.0, volba rady[].bilance v kresba.js).
    //
    // Do téhle vlny se obě bilance u nuly USEKÁVALY (if (bj < 0) bj = 0),
    // protože kresba zápornou základnu neuměla. Byla to lež v tom
    // jediném místě, kvůli kterému se na Runway chodí: měsíc, ve kterém
    // dojdou peníze, se kreslil jako rovná čára na nule, takže se z grafu
    // nedalo přečíst, jestli chybí deset tisíc, nebo dvě stě. Od vlny 15
    // se počítá dál do minusu a záporné úseky kreslí kresba čárkovaně
    // v --pozor.
    v.mesice.forEach(function (m) {
      bj += m.jiste - odtok;
      // Weighted outlook includes committed income plus probabilistic
      // pipeline, matching data.simulace(). Excluding committed income
      // previously made the optimistic line lower even with no pipeline.
      bv += m.jiste + m.vazene - odtok;
      jiste.push(Math.round(bj));
      vazene.push(Math.round(bv));
      popisky.push(D.MESICE_3[m.mesic.getMonth()]);
    });

    // Bez zůstatku a bez příjmu je celá předpověď nula a čára by kreslila
    // plochou nulu u nuly, což není graf, to je zástupka. Kresba má na to
    // prázdný stav a ten se sem hodí víc (prazdno() z 05-graf.js bral
    // nulu jako číslo, takže by sám nerozeznal prázdno).
    var neco = jiste.some(function (x) { return x !== 0; }) ||
               vazene.some(function (x) { return x !== 0; });
    if (!neco) {
      /* PRÁZDNÝ STAV DRŽÍ VÝŠKU PÁSU, 2. září, opravář dráhy obchod
         (nález stavitele grafy v bráně preview/shoda.js).

         Věta prázdného stavu se na telefonu zalomí na dva řádky a na
         stole zůstane na jednom, takže shoda telefonu se stolem hlásila
         DVA ROZDÍLY NA BOD: p.graf-prazdno uvnitř [data-p=sloupce] měřil
         34,8 bodu na 402 a 17,4 na 1440. Není to rozměr kresby, je to
         zalomení věty, a kresba se v tom hostiteli nekreslí vůbec.

         Pevná výška --graf-pas (grafy.css:128, tedy 74 bodů) je táž
         výška, jakou by v hostiteli měl pás grafu, takže se obrazovka
         přechodem do prázdna nepřeskládá; text stojí na středu, aby
         se jedno- i dvouřádková věta chovaly stejně. Zapisuje se
         vlastností, ne třídou: pravidlo by patřilo do grafy.css, a ta
         patří jiné dráze. */
      var p2 = K.prazdno(host, 'No balance yet. Add one in Settings and the forecast draws itself.');
      if (p2) {
        p2.style.minHeight = 'var(--graf-pas)';
        p2.style.display = 'flex';
        p2.style.alignItems = 'center';
        p2.style.justifyContent = 'center';
        p2.style.textAlign = 'center';
      }
      return;
    }

    // ZNAČKY UDÁLOSTÍ NA OSE (bklit event-markers.tsx). Do vlny 15
    // říkal graf jen tvar bilance a mlčel o tom, PROČ se v tom kterém
    // měsíci ohnula. Termíny slibů a splatnosti vystavených faktur jsou
    // právě ty důvody, tak visí na měsíci, ke kterému patří.
    var znacky = [];
    (D.db.sliby || []).forEach(function (sl) {
      if (!sl || !sl.termin || sl.splneno) return;
      var i = indexMesice(v.mesice, D.zDne(sl.termin));
      if (i < 0) return;
      znacky.push({ index: i, ikona: 'P', nadpis: 'Promise',
        popis: sl.text || '', kam: 'sliby' });
    });
    (D.db.platby || []).forEach(function (pl) {
      if (!pl || !pl.vystaveno || pl.zaplaceno || !pl.splatnost) return;
      var i = indexMesice(v.mesice, D.zDne(pl.splatnost));
      if (i < 0) return;
      znacky.push({ index: i, ikona: 'F',
        nadpis: 'Invoice ' + (pl.cislo || ''),
        popis: 'due ' + D.datumKratce(pl.splatnost), kam: 'kasa' });
    });

    // Šířka se MĚŘÍ z hostitele, ne se natahuje procenty: kresba si ji
    // vezme v bodech v okamžiku kreslení (rozmer čte --graf-sirka s
    // defaultem 240, což je míra malého grafu, ne předpovědi přes celou
    // desku). Výšku řídí responzivní --graf-pas z chart-design.css.
    K.cara(host, {
      // ŠÍŘKA MÍNUS OKRAJ OSY. Svislá osa si bere 28 bodů a kresba.js
      // je PŘIČÍTÁ k šířce (sirkaCela = okrajY + sirka), ne odečítá,
      // takže kresba na 402 vycházela 398 bodů do dráhy široké 370
      // a čára s popiskem minus 271 808 Kč utíkala za pravou hranu
      // (snímek vyhled-tel402-den). Odečtení okraje ji vrací na 370.
      vyplnit: true,
      kompaktni: true,
      // STROP SE POSÍLÁ RUČNĚ, A JE TO OBCHÁZENÍ ZMĚŘENÉ VADY V OSE.
      //
      // stupnice() bere strop z 95. percentilu hodnot: když je celá
      // bilance pod nulou, vyjde percentil nula, hezky(0) vrátí nulu
      // a stupnice() spadne na náhradní strop 1. Dno se přitom počítá
      // z nejhlubší záporné hodnoty, tedy třeba minus 30 000, a osa()
      // pak dělí krokem strop/4 = 0,25 a jede od
      // ceil(-30000 / 0,25) = -120 000 po 4, tedy 120 005 dílků a
      // 120 005 uzlů v svg. Strop se proto bere jako větší z nejvyšší
      // kladné hodnoty a hloubky dna, tedy vždycky číslo téhož řádu
      // jako dno, a osa má nejvýš čtyřicet dílků. Patří to do
      // preview/kresba.js (stupnice má strop dorovnat sama, když je
      // dno hlubší); žádost je ve zprávě.
      strop: stropBilance(jiste.concat(vazene), odtok),
      rady: [
        // JISTÁ ŘADA: plocha, bilance pod nulu a dutý prstenec na
        // posledním bodě (bklit line-series-terminal-marker.tsx), tedy
        // značka "odsud dál se neměřilo".
        { jmeno: 'Committed balance', hodnoty: jiste, plocha: true, hladko: false,
          bilance: true, konec: true },
        // VÁŽENÁ ŘADA JE ODHAD, NE MĚŘENÍ, tak nese ŠRAFY místo přechodu
        // (bklit PatternArea): materiál to říká dřív, než se přečte
        // legenda. Čárkování zůstává, obojí mluví o téže nejistotě.
        { jmeno: 'Weighted outlook', hodnoty: vazene, carkovana: true, hladko: false,
          bilance: true, plocha: true, vzor: 'srafy' }
      ],
      popisky: popisky,
      // SVISLÁ OSA V KORUNÁCH (bklit y-axis.tsx). Bez ní se z grafu
      // četl jen tvar: dvě čáry bez jediného čísla vedle sebe. Osa jde
      // 28 bodů DOVNITŘ šířky, takže se kresba nezvětší a shoda.js měří
      // stejnou šířku na 402 i na 1440.
      osaY: true,
      // PÁS ODTOKU (bklit reference-area.tsx): od nuly po měsíční odtok
      // je pásmo, ve kterém peníze na měsíc nestačí. Šrafy, svorky
      // a popisek uvnitř.
      pasma: [{ od: 0, do: odtok, vzor: 'srafy', svorky: true,
        popisek: 'Burn ' + kc(odtok) + ' a month' }],
      // VYBLEDNUTÍ KRAJŮ (bklit fade-edges): čára končí u okraje kresby
      // a bez masky vypadalo useknutí jako hodnota.
      maska: true,
      znacky: znacky,
      format: function (x) { return kc(x); },
      popis: 'Twelve months ahead, balance forecast, burn ' + kc(odtok) + ' a month' +
        (pod >= 0 ? ', first month below it ' + v.mesice[pod].nazev : ', never below burn'),
      jednotka: 'Kc',
      obdobi: 'twelve months',
      tabulka: popisky.map(function (jmeno, i) {
        return { popis: jmeno, hodnota: kc(jiste[i]) + ' / ' + kc(vazene[i]) };
      }),
      nadpisTabulky: 'Balance by month',
      prazdno: 'No balance yet. Add one in Settings and the forecast draws itself.'
    });
    // Zámek proti deklarativnímu překreslení z K2.navesit: hostitel
    // dostane data-kresba a app.js hned za kreslením navěšuje všechny
    // [data-kresba] bez data-kresba-hotovo. Bez zámku by se předpověď
    // překreslila z prázdna.
    host.setAttribute('data-kresba-hotovo', '1');
  }

  /** Strop stupnice pro radu, ktera smi pod nulu. Pocita ho sjednocena
      vrstva 05-graf.js stupnice s volbou bilance, zadny vlastni vypocet.
      Bez ni spadne strop na 1 a osa nakresli sto tisic dilku. */
  function stropBilance(hodnoty, mez) {
    var g = window.Etalon.graf;
    if (g && typeof g.stupnice === 'function') {
      try {
        var st = g.stupnice(hodnoty, mez, { bilance: true });
        if (st && st.strop > 0) return st.strop;
      } catch (chyba) {}
    }
    var max = 0, min = 0;
    (hodnoty || []).forEach(function (x) {
      if (!isFinite(x)) return;
      if (x > max) max = x;
      if (x < min) min = x;
    });
    return Math.max(max, Math.abs(min), mez || 0, 1);
  }

  /** Do kterého měsíce předpovědi datum spadne. Vrací index, nebo -1,
      když je datum mimo obzor simulace. */
  function indexMesice(mesice, den) {
    if (!den) return -1;
    for (var i = 0; i < mesice.length; i++) {
      if (D.stejnyMesic(mesice[i].mesic, den)) return i;
    }
    return -1;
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
      // Prvni mesic pod carou vcetne vah pipeline. Cisla patri tomu
      // mesici, ne celku: vaha se cte tam, kde penize dojdou.
      var di = indexMesice(v.mesice, v.prvniDira.mesic);
      if (di >= 0) {
        text += ' Committed ' + kc(v.mesice[di].jiste) +
          ', weighted ' + kc(v.mesice[di].vazene) + '.';
      }
      hori = true;
    } else if (v.maZustatek) {
      text = 'No gap within a year, the balance stays above zero.';
      hori = false;
    } else if (pod >= 0) {
      var m = v.mesice[pod];
      text = m.nazev + ': income falls short of burn by ' + kc(m.odtok - m.prijem) +
        '. Committed ' + kc(m.jiste) + ', weighted ' + kc(m.vazene) + '.';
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

  /* TRYCHTÝŘ FÁZÍ, vlna 15 (bklit packages/ui/src/charts/funnel-chart.tsx,
     @bklitui/ui 0.0.0, Visx 4.0.1, motion 12.27, MIT; K2.trychtyr).

     PROČ. Seznam pod grafem vypisuje osm položek a devátý řádek říká
     "zbytek roku". Z osmi řádků se nedá přečíst, kde pipeline VÁZNE,
     a přitom je to jediná otázka, na kterou pipeline odpovídá: kolik
     peněz stojí ve fázi, ze které jich projde deset procent, a kolik
     už je jistých.

     ČTYŘI FÁZE PODLE VAHY, ne podle jména zakázky: váhy 0,10, 0,25,
     0,40 a 1,00 jsou VAHY_VYCHOZI z data.js a rozdělují pipeline na
     poptávku, hovor, nabídku a jisté peníze. Hodnota je HRUBÁ částka
     ve fázi, ne vážená: trychtýř má ukázat, kolik tam leží, a váhu
     nese popisek procentem. Vážená čísla stojí v seznamu pod ním.

     Trychtýř kreslí jen to, co v pipeline opravdu je: fáze bez koruny
     se vynechá, aby nula nekreslila nulový segment. */
  var TRYCHTYR_FAZE = [
    { vaha: 0.10, jmeno: 'Inquiry' },
    { vaha: 0.25, jmeno: 'Call' },
    { vaha: 0.40, jmeno: 'Proposal' },
    { vaha: 1.00, jmeno: 'Committed' }
  ];

  function kresliTrychtyr(el, v) {
    var host = q(el, 'faze');
    if (!host) return;
    var K2 = window.Etalon.kresby;
    if (!K2 || !K2.trychtyr) return;
    var soucty = TRYCHTYR_FAZE.map(function (f) {
      return { jmeno: f.jmeno, vaha: f.vaha, hodnota: 0, kusu: 0 };
    });
    var celkem = 0;
    v.pipeline.forEach(function (x) {
      var vaha = (typeof x.vaha === 'number') ? x.vaha : 1;
      // Nejbližší tarif váhy. Vlastní váha nabídky (konverze() ji měří
      // z odpovězených nabídek) se od 0,40 liší, takže se hledá
      // nejbližší fáze, ne shoda na desetinu.
      var nej = 0, rozdil = 9;
      soucty.forEach(function (f, i) {
        var r = Math.abs(f.vaha - vaha);
        if (r < rozdil) { rozdil = r; nej = i; }
      });
      var castka = x.castka || 0;
      celkem += castka;
      soucty[nej].hodnota += castka;
      soucty[nej].kusu++;
    });
    var faze = soucty.filter(function (f) { return f.hodnota > 0; }).map(function (f) {
      return {
        jmeno: f.jmeno,
        hodnota: f.hodnota,
        popis: Math.round(f.vaha * 100) + ' % weight, ' + D.kusy(f.kusu, 'item')
      };
    });
    /* V KLÍČI JE I ŠÍŘKA DRÁHY, 2. září, opravář dráhy obchod.
       Trychtýř je roztažitelná kresba (kresby.js, rozmer s volbou
       roztazitelna, základ 240): v dráze 370 na telefonu nakreslí
       svg široké 370, v dráze 733,3 na stole 733. Klíč nese jména,
       částky i popisy fází: při 12 položkách a 4 aktivních fázích se
       může počet položek fáze změnit bez změny částky a tabulka se
       přesto musí obnovit. Se šířkou v klíči se trychtýř po změně
       dráhy překreslí; jinak se nepřekresluje a dojezd 12 pásů
       zůstává stejně vzácný jako dřív. */
    var klic = v.pipeline.length + '|' + celkem + '|' + faze.length + '|' +
      faze.map(function (f) { return f.jmeno + f.hodnota + f.popis; }).join('|') +
      '|' + Math.round(host.clientWidth);
    // PRÁZDNÝ STAV JE HLAVNÍ STAV (vlna 18, D3). Bez fází se plát schová
    // celý, ne jen vyprázdní: hostitel je .sk-plat a v kůži Surface
    // kreslil kolem ničeho desku s rámem a vrhem. Naměřeno sondou dluhů
    // nad prázdnou appkou (scratchpad/wf/D3/dluhy-zaklad-prazdno.log,
    // Výhled 402 i 1440): prvek "center mt2 sk-plat" s textem "" vidět,
    // pod ním prázdný seznam pipeline a věta prázdného stavu. Obdélník
    // kolem ničeho tvrdí, že se něco nenačetlo (etalon.css, PLOCHA
    // SKUPINY). Schování se píše před návratem z klíče, aby platilo
    // i při překreslení se stejným klíčem.
    host.hidden = !faze.length;
    if (!faze.length) {
      var tabulka = host.nextElementSibling;
      if (tabulka && tabulka.classList.contains('graf-tabulka')) tabulka.remove();
    }
    if (host.dataset.trychtyr === klic) return;
    host.dataset.trychtyr = klic;
    if (!faze.length) { host.textContent = ''; return; }
    K2.trychtyr(host, { faze: faze }, {
      sirka: 240, vyska: 96,
      format: function (x) { return kc(x); },
      popis: 'Pipeline value by phase and estimated weight',
      souhrn: 'Pipeline has ' + v.pipeline.length + ' items totaling ' + cislo(celkem) +
        ' CZK across ' + faze.length + ' phases',
      jednotka: 'CZK',
      obdobi: 'current pipeline',
      tabulka: faze.map(function (f) {
        return { popis: f.jmeno + ', ' + f.popis, hodnota: cislo(f.hodnota) + ' CZK' };
      }),
      nadpisTabulky: 'Exact phase values',
      prazdno: 'Nothing in the pipeline yet'
    });
    host.setAttribute('data-kresba-hotovo', '1');
  }

  function kresliPipeline(el, v) {
    var polozky = v.pipeline;
    pis(el, 'pocet', D.kusy(polozky.length, 'item'));
    ukaz(el, 'prazdno', polozky.length === 0);
    kresliTrychtyr(el, v);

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

      // Oddíl Audit si kreslí Audit sám, viz 80-revize.js. Runway o něm
      // nemusí vědět nic než to, že se má zeptat, a bez nálezů si oddíl
      // uklidí sám. Do sloučení obrazovek tu stála rytá řádka, která na
      // Audit odkazovala jako na obrazovku; obrazovka zanikla a je z ní
      // oddíl na téhle desce.
      if (window.Etalon.audit) window.Etalon.audit.kresli(el);
    },

    sestav: function (el) {
      if (window.Etalon.audit) window.Etalon.audit.sestav(el);
    }
  };
})();
