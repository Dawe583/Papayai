/* ============================================================
   Etalon, peníze, v liště Cash. Etapa dvě z docs/07-dodelani.md.

   Tři obrazovky a jedna čtečka:
     kasa       měsíc, rozpad, limit DPH, daň podle režimu, paušály
     kasa-rok   dvanáct měsíců zpátky a předpověď na šest dopředu
     faktura    podklad k faktuře a QR platba
     importFakturoid   doplnění plateb z exportu, bez serveru a bez klíčů

   Nic se tady nepočítá podruhé. Čísla chodí z data.js, tenhle soubor je
   jen kreslí. Když se změní pravidlo (limit DPH, sazba, daňový režim),
   mění se v datech, ne tady. Odtok, předpověď i paušály proto chodí
   hotové z odtok(), predpoved() a pausalniPrijem().

   Proč zrovna tenhle výběr obsahu: 06-penize.md říká, že freelanceři
   jako hlavní bolest neuvádějí papírování, ale výkyvy příjmů. Proto má
   předpověď na kasa-rok víc místa než roční součet a proto je na kase
   vidět, co je zaplacené, co leží nevyfakturované a co je po splatnosti,
   tedy tři různé peníze, ne jedna suma.

   Celý výhled sem nepatří, ten má od 08-cim-nahradit-cas.md vlastní
   obrazovku. Cash odpovídá na "jak jsem na tom teď", Runway na "do kdy
   mám z čeho žít". Odsud tam vede odkaz, ne kopie čísel.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var P = window.Etalon.pohyb;
  var Z = window.Etalon.zvuk;
  var QR = window.Etalon.qr;

  // Rám se skládá až za moduly, takže se na něj smí sáhnout až za běhu.
  function A() { return window.Etalon.app || null; }

  function rekni(text) { var a = A(); if (a) a.rekni(text); }

  // ============================================================
  // DROBNOSTI
  // ============================================================

  function q(el, klic) { return el.querySelector('[data-p="' + klic + '"]'); }

  /** Zápis textu jen tehdy, když se opravdu liší. Kresli běží při každé
      změně dat, a zbytečný zápis by rozhýbal přechody, které se hýbat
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

  /** Číslo se směrem. Nepřepisuje se celé, přestaví se jen ta část zápisu,
      která se opravdu změnila, a dosedne podle toho, jestli hodnota roste
      nebo klesá. Číslo, které zůstalo, se nehne. */
  function pisCislo(el, klic, text) {
    var x = q(el, klic);
    if (x) P.zmena(x, text);
    return x;
  }

  /** Číslo bez směru, tedy stav, u kterého nahoru a dolů nic neznamená:
      obrat proti limitu, součet předpovědi, paušál. Změněný kus dosedne
      shora jako číslice na vodoměru. */
  function pisTise(el, klic, text) {
    var x = q(el, klic);
    if (x) P.cislo(x, text);
    return x;
  }

  // ============================================================
  // POHYB OBRAZOVKY
  //
  // Dvě věci, které si CSS samo nespustí: rozjezd hladiny při příchodu
  // a řádek, který v seznamu opravdu přibyl.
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
      přechodu a s vynuceným přepočtem mezi tím. Dojezd si drží hladina
      v pohyb.css, tady se nádrž jen vypustí, aby bylo co plnit. */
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

  /** Řádek seznamu na daném místě. Když už tam stojí, vrátí se ten
      stávající i s obsahem. Seznam se překresluje při každé změně dat
      a nový uzel by zahodil rozjetý přechod i stisk pod prstem. */
  function radek(host, i) {
    var r = host.children[i];
    if (r) return r;
    r = document.createElement('div');
    r.className = 'row';
    var jmeno = document.createElement('span');
    jmeno.className = 'k';
    var hodnota = document.createElement('span');
    hodnota.className = 'v';
    r.appendChild(jmeno);
    r.appendChild(hodnota);
    host.appendChild(r);
    return r;
  }

  /** Zbylé řádky pryč. Mažou se odzadu, aby se pod rukou neposouvaly
      indexy těch, které zůstávají. */
  function usekni(host, kolik) {
    while (host.childElementCount > kolik) {
      host.removeChild(host.lastElementChild);
    }
  }

  /** Nová položka se do seznamu zasune shora. Třídu si nasazuje modul,
      takže si ji musí i sundat: výplň animace by na řádku zůstala ležet
      a příští přírůstek by se nespustil. */
  function zasun(prvek) {
    if (!prvek || P.bezPohybu()) return;
    prvek.classList.add('prirustek');
    setTimeout(function () { prvek.classList.remove('prirustek'); }, 380);
  }

  function kc(n) { return D.cislo(n) + ' Kč'; }

  /** Počet česky. Používá se ve zprávě po importu a u splatností. */
  function kusu(n, jedna, dva, pet) {
    if (n === 1) return n + ' ' + jedna;
    if (n >= 2 && n <= 4) return n + ' ' + dva;
    return n + ' ' + pet;
  }

  function dnesPlus(dnu) { return D.den(D.posun(D.dnes(), dnu)); }

  // ============================================================
  // KASA, MĚSÍC
  //
  // Hlavní číslo je na klapkovém počítadle. Cash je pokladna a pokladna
  // překlápí, ne roluje. Je to jediné místo v appce, kde se překlápí,
  // a jediný vystouplý předmět na téhle obrazovce.
  // ============================================================

  /** Počítadlo má tolik míst, kolik je potřeba, ale panel je široký
      pořád stejně. Nad milion se proto klapky zúží. Radši menší číslice
      než počítadlo, které přeteče z desky. */
  function stupenKlapek(text) {
    var cifer = text.replace(/[^0-9]/g, '').length;
    if (cifer <= 6) return 'flaps';
    if (cifer === 7) return 'flaps uzke';
    return 'flaps drobne';
  }

  function hlavniCislo(el, castka) {
    var host = q(el, 'hotovo');
    if (!host) return;
    var text = D.cislo(castka);
    var trida = stupenKlapek(text);
    if (host.className !== trida) host.className = trida;
    P.klapky(host, text);
  }

  /** Hladina k limitu DPH. Stupnice jde od nuly po druhou hranici, tedy
      po 2 536 500 Kč. Kratší ryska sedí na prvním limitu (2 000 000),
      kde plátcovství začíná od dalšího roku, delší na konci stupnice,
      kde platí okamžitě. Obě jsou rysky na jedné stupnici, protože obě
      hlídají tutéž veličinu, jen jinak přísně. */
  function kresliDPH(el, o) {
    var konec = Math.max(o.ihned, o.limit * 1.05);
    // Hladina je nádrž, tedy stoupá a nikdy neskáče. Dojezd si drží
    // pohyb.css, tady se jen zapíše hodnota, a to jen když se změnila.
    // Při příchodu obrazovky se nádrž nalije od nuly, protože ukazatel se
    // po zapnutí přístroje rozjede, ne že se objeví plný.
    var hladina = q(el, 'dphHladina');
    if (hladina) {
      hladina.style.width = (Math.min(1, o.obrat / konec) * 100).toFixed(2) + '%';
      priPrichodu(el, function () { rozjedZe(hladina, 'width', '0%'); });
    }
    // Ryska mezní hodnoty dojede jako ručička, s pružinou z pohyb.css.
    var mez = q(el, 'dphMez');
    if (mez) mez.style.transform = 'translateX(' + (o.limit / konec * 100 - 100).toFixed(2) + '%)';

    var stav = D.cislo(o.obrat) + ' / ' + D.cislo(o.limit);
    if (o.prekrocenIhned) stav = 'plátcem hned';
    else if (o.prekrocen) stav = 'limit překročen';
    pisTise(el, 'dphCislo', stav);

    var lampa = q(el, 'dphLampa');
    if (lampa) {
      // Kontrolka naběhne a dohasne, ale jen když se stav obrátil. Poplach
      // je jiný pulz téže kontrolky, ne druhá kontrolka, tak se přepíná
      // zvlášť a nesmí se rozsvěcet znovu při každém překreslení.
      P.kontrolka(lampa, o.prekrocen);
      lampa.classList.toggle('poplach', o.prekrocenIhned);
    }
  }

  /** Daň jako sklenice. Plná sklenice je to, co za měsíc přišlo, hladina
      je díl, který není můj. Procento by se přečetlo hůř: hladina se
      pozná bez čtení.

      Tvar daně je v každém režimu jiný a je to věcný rozdíl, ne detail.
      Paušální daň je pevná částka, která přijde i v měsíci bez příjmu.
      Zálohy jsou podíl z toho, co přišlo. Proto u popisku stojí, který
      režim se zrovna počítá: sklenice sama to nepozná. */
  function kresliDan(el, p) {
    var o = D.odtok();
    var n = D.db.nastaveni;
    var pausalni = n.danovyRezim === 'pausalni';

    // Když příjem nepokryje ani pevnou daň, je sklenice plná. Prázdná by
    // tvrdila, že státu z měsíce nepatří nic, a to u paušální daně neplatí.
    var podil = p.zaplaceno > 0
      ? Math.min(1, o.dan / p.zaplaceno)
      : (o.dan > 0 ? 1 : 0);
    // Sklenice se nalévá zdola, stejně jako pásek limitu. Při příchodu od
    // dna, pak už jen tehdy, když se díl státu opravdu změnil.
    var h = q(el, 'danHladina');
    if (h) {
      h.style.height = (podil * 100).toFixed(1) + '%';
      priPrichodu(el, function () { rozjedZe(h, 'height', '0%'); });
    }

    pis(el, 'danNazev', pausalni ? 'Paušální daň' : 'Rezerva na daně');
    pisCislo(el, 'dan', kc(o.dan));
    pis(el, 'danRezim', (pausalni ? 'Pevná částka' : n.rezerva + ' % z příjmu') +
      ', provoz ' + kc(o.provoz));
  }

  /** Paušály z péče. Jeden řádek: kolik jistého chodí každý měsíc a kolik
      klientů v péči paušál sjednaný nemá.

      Podle 08-cim-nahradit-cas.md je to největší nevyužitá položka
      v celé appce, ale je to obchodní rozhodnutí, ne funkce. Appka ho
      proto jen ukáže. Žádné tlačítko, žádná výzva, žádná kontrolka. */
  function kresliPausaly(el) {
    var mesicne = D.pausalniPrijem();
    var bez = klientuBezPausalu();

    // Bez péče a bez paušálu není co říct. Nula z nuly je výplň, ne údaj.
    var jeCoRict = mesicne > 0 || bez > 0;
    ukaz(el, 'pausalBlok', jeCoRict);
    if (!jeCoRict) return;

    pisTise(el, 'pausal', mesicne > 0 ? kc(mesicne) + ' měsíčně' : 'žádný');
    ukaz(el, 'pausalPece', bez > 0);
    if (bez > 0) {
      pis(el, 'pausalPece', kusu(bez, 'klient', 'klienti', 'klientů') +
        ' v péči ' + (bez >= 2 && bez <= 4 ? 'nemají' : 'nemá') + ' paušál.');
    }
  }

  /** Klienti, ne zakázky: dvě zakázky v péči u jednoho klienta jsou pořád
      jeden rozhovor. Zakázka bez klienta se počítá sama za sebe, jinak by
      se všechny takové slily v jednu. */
  function klientuBezPausalu() {
    var videni = {};
    var pocet = 0;
    D.peceBezPausalu().forEach(function (z) {
      var k = z.klient || z.id;
      if (videni[k]) return;
      videni[k] = true;
      pocet++;
    });
    return pocet;
  }

  /** Řádek po splatnosti se propadne na konec seznamu a nabere plnou
      tuš. Je to jediné číslo v rozpadu, které si žádá reakci, tak se
      chová jinak než ostatní: vypadne z řady a ztmavne. Když je nula,
      vrátí se zpátky mezi ostatní a ztichne. */
  function propadniPoSplatnosti(el, castka) {
    var radek = q(el, 'radekPoSplatnosti');
    var kotva = q(el, 'radekCeka');
    if (!radek || !radek.parentNode || !kotva) return;
    var seznam = radek.parentNode;
    radek.classList.toggle('propadla', castka > 0);
    // Propadnutí je pohyb, ne přeskládání. Řádek se na nové místo zasune
    // stejně jako každý přírůstek, takže je vidět, kam spadl. Hýbe se jen
    // tehdy, když se opravdu stěhuje: kresli běží při každé změně dat.
    if (castka > 0) {
      if (seznam.lastElementChild === radek) return;
      seznam.appendChild(radek);
    } else if (radek.nextElementSibling !== kotva) {
      seznam.insertBefore(radek, kotva);
    } else {
      return;
    }
    zasun(radek);
  }

  window.Etalon.obrazovky = window.Etalon.obrazovky || {};

  window.Etalon.obrazovky.kasa = {

    kresli: function (el) {
      var p = D.penize();
      var o = D.obratRok();
      var m = D.dnes();

      pis(el, 'mesic', 'Hotovo, ' + D.MESICE_1[m.getMonth()]);
      hlavniCislo(el, p.hotovo);

      // Prázdno je stav, ne chyba: žádná platba a žádná rozdělaná práce
      // znamená uklizeno, ne rozbito. Limit DPH a rezerva zůstávají,
      // protože nula z dvou milionů je pořád platná odpověď.
      var prazdno = D.db.platby.length === 0 && p.nefakturovano === 0;
      ukaz(el, 'rozpad', !prazdno);
      ukaz(el, 'prazdno', prazdno);

      // Čtvery peníze, každé se hýbe samo za sebe. Zaplacená faktura
      // jedny zvedne a druhé ubere, tak dosedne každé svým směrem.
      pisCislo(el, 'zaplaceno', D.cislo(p.zaplaceno));
      // Hodiny se zapisují ručně, takže nefakturované je hotové číslo
      // a mezi dvěma zápisy se nemění. Cash proto netiká.
      pisCislo(el, 'nefakturovano', D.cislo(p.nefakturovano));
      pisCislo(el, 'poSplatnosti', D.cislo(p.poSplatnosti));
      // Po splatnosti je součástí čekajících peněz. Kdyby se ukázalo
      // obojí v plné výši, stálo by na panelu dvakrát totéž.
      pisCislo(el, 'ceka', D.cislo(Math.max(0, p.ceka - p.poSplatnosti)));
      propadniPoSplatnosti(el, p.poSplatnosti);

      kresliDPH(el, o);
      kresliDan(el, p);
      kresliPausaly(el);
    }
  };

  // ============================================================
  // KASA, ROK A PŘEDPOVĚĎ
  //
  // Roční součet jede odometrem, ne klapkami: klapky patří pokladně
  // a ta je jen jedna. Odometr je počítadlo na hřídeli, tedy stav
  // za delší dobu.
  //
  // Předpověď má na téhle obrazovce dolní polovinu. 06-penize.md říká,
  // že výkyvy příjmů jsou pro freelancera větší bolest než papírování,
  // takže šest měsíců dopředu nejsou poznámka pod čarou.
  // ============================================================

  function prumernaZakazka() {
    var hotove = D.db.zakazky.filter(function (z) {
      return z.faze >= 6 && z.cena > 0;
    });
    if (!hotove.length) return 0;
    var soucet = hotove.reduce(function (a, z) { return a + z.cena; }, 0);
    return Math.round(soucet / hotove.length);
  }

  function kresliSloupce(el, mesice) {
    var host = q(el, 'sloupce');
    if (!host) return;
    var nej = mesice.reduce(function (a, m) { return Math.max(a, m.castka); }, 0);
    // Nejvyšší sloupec plus mezera a popisek se musí vejít do výšky grafu.
    var vyska = 52;
    var ted = D.dnes();
    var stavba = host.childElementCount !== mesice.length;
    if (stavba) host.textContent = '';

    mesice.forEach(function (m, i) {
      var sloupec = stavba ? null : host.children[i];
      if (!sloupec) {
        sloupec = document.createElement('div');
        sloupec.className = 'bar';
        sloupec.appendChild(document.createElement('i'));
        sloupec.appendChild(document.createElement('span'));
        host.appendChild(sloupec);
      }
      // Popisek jen u čtvrtletí. Dvanáct popisků vedle sebe se na šířku
      // panelu nevejde a slilo by se to v šedý pruh, tak jsou popsané
      // jen hlavní dílky stupnice, stejně jako na skutečné stupnici.
      var mesic = m.mesic.getMonth();
      var popisek = mesic % 3 === 0 ? D.MESICE_3[mesic] : '';
      // Výška se zapisuje do stávajícího dílu, ne do nového uzlu. Díl pak
      // dojede přechodem z pohyb.css, a při příchodu obrazovky vyrostou
      // sloupce ze základny po sobě zleva doprava, protože najezd() pustí
      // na celou řadu rozjezd. Přestavěná řada by obojí zahodila.
      var vyskaSloupce = nej > 0 ? Math.max(3, Math.round(m.castka / nej * vyska)) : 3;
      var titulek = m.nazev + ', ' + kc(m.castka);
      sloupec.classList.toggle('hi', D.stejnyMesic(m.mesic, ted));
      sloupec.firstChild.style.height = vyskaSloupce + 'px';
      if (sloupec.firstChild.title !== titulek) sloupec.firstChild.title = titulek;
      if (sloupec.lastChild.textContent !== popisek) sloupec.lastChild.textContent = popisek;
    });
  }

  /** Předpověď po měsících. Jisté a vážené stojí každé zvlášť, protože
      sečíst je do jednoho čísla je přesně ta chyba, kvůli které se
      predpoved() přepisovala: vystavená faktura a poptávka s vahou deset
      procent nejsou stejné peníze. Řádek proto nese dvě čísla a součet
      v hlavičce je jen ten jistý. */
  function kresliPredpoved(el, pred) {
    var host = q(el, 'predpoved');
    if (!host) return;
    var jiste = pred.reduce(function (a, m) { return a + m.jiste; }, 0);
    var vazene = pred.reduce(function (a, m) { return a + m.vazene; }, 0);

    pisTise(el, 'predpovedSoucet', jiste > 0 ? 'Jisté ' + kc(jiste) : 'nic jistého');

    var prazdno = jiste === 0 && vazene === 0;
    ukaz(el, 'predpovedPrazdno', prazdno);
    ukaz(el, 'predpoved', !prazdno);
    ukaz(el, 'predpovedPod', !prazdno);
    // Věta drží jeden řádek. Delší by odsunula odkaz pod okraj panelu.
    pis(el, 'predpovedPod', vazene > 0
      ? 'Vážené je odhad podle fáze, nesčítá se.'
      : 'Vážená pipeline je zatím prázdná.');

    // Šest měsíců, šest řádků. Seznam se přestavuje po řádcích, protože
    // nová faktura mění jeden měsíc a zbytek předpovědi má zůstat stát.
    pred.forEach(function (m, i) { radekPredpovedi(host, i, m); });
    usekni(host, pred.length);
  }

  function radekPredpovedi(host, i, m) {
    var r = radek(host, i);
    var jmeno = r.firstElementChild;
    var castka = r.lastElementChild;
    if (jmeno.textContent !== m.nazev) jmeno.textContent = m.nazev;

    var trida = m.jiste > 0 ? 'v' : 'v muted';
    if (castka.className !== trida) castka.className = trida;

    // Jisté číslo má vlastní obal. Bez něj by se s ním přestavěl i vážený
    // díl, který visí ve stejné buňce, a zmizel by pokaždé, když se
    // jistého přidá nebo ubere.
    //
    // Když obal chybí, leží v buňce holý text z fragmentu, tedy návrhová
    // pravda. Ta se musí uklidit celá, jinak by nové číslo stálo vedle
    // starého a řádek by ukazoval obě.
    var cislo = castka.firstElementChild;
    if (!cislo || cislo.tagName !== 'SPAN') {
      castka.textContent = '';
      cislo = document.createElement('span');
      castka.appendChild(cislo);
    }
    P.cislo(cislo, m.jiste > 0 ? D.cislo(m.jiste) : 'nic');

    // Vážený díl visí pod jistým a je potlačený. Když není, řádek ho
    // nedrží prázdný: nula vážených není údaj.
    var vazene = castka.querySelector('i.vaz');
    if (m.vazene > 0) {
      if (!vazene) {
        vazene = document.createElement('i');
        vazene.className = 'vaz';
        castka.appendChild(vazene);
      }
      var text = (m.jiste > 0 ? '+ ' : '') + D.cislo(m.vazene) + ' vážené';
      if (vazene.textContent !== text) vazene.textContent = text;
    } else if (vazene) {
      castka.removeChild(vazene);
    }
  }

  window.Etalon.obrazovky['kasa-rok'] = {

    kresli: function (el) {
      var mesice = D.rok();
      var soucet = mesice.reduce(function (a, m) { return a + m.castka; }, 0);
      var nejlepsi = mesice.reduce(function (a, m) {
        return m.castka > a.castka ? m : a;
      }, mesice[0] || { castka: 0, nazev: '' });

      // Odometr dostane hotový řetězec i s mezerami v tisících. Kde se
      // dělí tisíce, ví data.js, ne pohyb.
      var text = D.cislo(soucet);
      var host = q(el, 'soucet');
      if (host) {
        // Nad deset milionů už se číslo do šířky panelu nevejde. Zmenší
        // se počítadlo, ne panel.
        host.classList.toggle('uzke', text.replace(/[^0-9]/g, '').length >= 8);
        P.odometr(host, text);
      }

      // Prázdno je stav, ne chyba. Graf a čísla se počítají tak jako tak,
      // jen se schovají: kresli musí skončit vždycky stejně, ať se pustí
      // v jakémkoliv pořadí.
      var prazdno = soucet === 0;
      ukaz(el, 'sloupce', !prazdno);
      ukaz(el, 'staty', !prazdno);
      ukaz(el, 'prazdno', prazdno);

      kresliSloupce(el, mesice);
      pisCislo(el, 'prumer', D.cislo(Math.round(soucet / mesice.length)));
      pisCislo(el, 'nejlepsi', D.cislo(nejlepsi.castka));
      pisCislo(el, 'zakazka', D.cislo(prumernaZakazka()));
      // Který měsíc to byl, se do třetiny šířky panelu nevejde. Popisek
      // proto zůstává krátký a jméno měsíce nese název prvku.
      var popis = q(el, 'nejlepsiPopis');
      if (popis) popis.title = 'Nejlepší měsíc, ' + nejlepsi.nazev;

      kresliPredpoved(el, D.predpoved());
    }
  };

  // ============================================================
  // PODKLAD K FAKTUŘE
  //
  // Obrazovka má tři stavy a všechny tři jsou normální provoz:
  //   podklad     je co vystavit, tlačítko vystaví
  //   vystaveno   faktura leží u klienta a čeká na zaplacení
  //   prázdno     není co fakturovat, a to se řekne, ne zamlčí
  //
  // Prázdná faktura se nevystaví nikdy. Je to jediné místo v appce,
  // kde tlačítko odmítne úkon a zavrtí hlavou.
  // ============================================================

  // Účet, na který se platí. Zatím není v nastavení, takže tady je
  // jediné místo, kde se přepíše. Do QR jde tak, jak stojí.
  var UCET = 'CZ6508000000192000145399';

  // Kterou zakázku má obrazovka rozdělanou. Není to data, je to poloha
  // ovladače, tak zůstává v modulu a nikam se neukládá.
  var drzena = null;

  function vystavenoZakazky(id) {
    return D.db.platby.reduce(function (a, p) {
      return (p.zakazka === id && p.vystaveno) ? a + p.castka : a;
    }, 0);
  }

  /** Vystavená a nezaplacená faktura zakázky. Nejdřív ta nejnaléhavější,
      tedy s nejstarší splatností. */
  function otevrenaPlatba(id) {
    var otevrene = D.db.platby.filter(function (p) {
      return p.zakazka === id && p.vystaveno && !p.zaplaceno && p.cislo;
    }).sort(function (a, b) { return a.splatnost < b.splatnost ? -1 : 1; });
    return otevrene[0] || null;
  }

  /** Pořadí, ve kterém se nabízí zakázka k fakturaci. Nahoře to, co jde
      vystavit hned, pak to, co u klienta leží nezaplacené, a nakonec
      rozdělaná práce, ze které faktura teprve bude. */
  function kandidati() {
    return D.db.zakazky.map(function (z) {
      var castka = D.kFakturaci(z);
      var otevrena = otevrenaPlatba(z.id);
      var rozpracovano = D.rozpracovano(z);
      return {
        z: z,
        castka: castka,
        otevrena: otevrena,
        rozpracovano: rozpracovano,
        vaha: castka > 0 ? 0 : (otevrena ? 1 : (rozpracovano > 0 ? 2 : 3))
      };
    }).filter(function (k) {
      return k.vaha < 3;
    }).sort(function (a, b) {
      if (a.vaha !== b.vaha) return a.vaha - b.vaha;
      return b.castka + b.rozpracovano - (a.castka + a.rozpracovano);
    });
  }

  function vyberZakazku() {
    var a = A();
    var id = (a && a.arg) || drzena;
    var moznosti = kandidati();
    if (id) {
      var nalez = moznosti.filter(function (k) { return k.z.id === id; })[0];
      if (nalez) return nalez;
      var z = D.zakazka(id);
      if (z) {
        return { z: z, castka: D.kFakturaci(z), otevrena: otevrenaPlatba(z.id),
                 rozpracovano: D.rozpracovano(z), vaha: 2 };
      }
    }
    return moznosti[0] || null;
  }

  /** Rozpis z hodin. Řádek na každý popis práce, protože přesně tohle
      klient na podkladu čte: co se dělalo a jak dlouho. */
  function rozpisZHodin(z) {
    var mapa = {};
    var poradi = [];
    D.db.zaznamy.forEach(function (c) {
      if (c.zakazka !== z.id || !c.fakturovatelne || c.fakturovano) return;
      var klic = c.popis || c.kategorie || 'Práce';
      if (mapa[klic] === undefined) { mapa[klic] = 0; poradi.push(klic); }
      mapa[klic] += c.minuty;
    });
    return poradi.map(function (k) {
      return {
        nazev: k,
        pod: D.hodiny(mapa[k]) + ' h',
        castka: Math.round(mapa[k] / 60 * D.db.nastaveni.sazba)
      };
    });
  }

  /** Rozpis z fáze. U pevné ceny není co počítat po hodinách, faktura
      stojí na tom, že je předáno. Hodiny a skutečná sazba se stejně
      ukážou, protože bez nich není vidět, jestli zakázka vydělala.
      Vejdou se na jeden řádek, tak na jednom řádku stojí. */
  function rozpisZFaze(z, castka) {
    var zdravi = D.zdravi(z);
    var uz = vystavenoZakazky(z.id);
    return [
      { nazev: z.nazev, pod: uz > 0 ? 'doplatek' : D.FAZE[z.faze], castka: castka },
      { nazev: 'Odpracováno', pod: '',
        text: D.hodiny(zdravi.hodin * 60) + ' h, ' + D.cislo(zdravi.sazba) + ' Kč/h' }
    ];
  }

  /** Rozpis vystavené faktury. Splatnost tady není, ta stojí pod QR
      kódem, kde na ní záleží nejvíc. */
  function rozpisZPlatby(p) {
    return [
      { nazev: 'Faktura', pod: '', text: p.cislo },
      { nazev: 'Vystaveno', pod: '', text: D.datum(p.vystaveno) }
    ];
  }

  // Delší rozpis se nekrátí písmem, ale počtem řádků. Zbytek se sečte
  // do jednoho řádku, aby podklad zůstal na jedné obrazovce.
  var ROZPIS_STROP = 3;

  function kresliRozpis(el, polozky) {
    var host = q(el, 'rozpis');
    if (!host) return;
    var ukazat = polozky;
    if (polozky.length > ROZPIS_STROP) {
      var zbytek = polozky.slice(ROZPIS_STROP - 1);
      var soucet = zbytek.reduce(function (a, x) { return a + (x.castka || 0); }, 0);
      ukazat = polozky.slice(0, ROZPIS_STROP - 1).concat([{
        nazev: 'Další položky',
        pod: kusu(zbytek.length, 'položka', 'položky', 'položek'),
        castka: soucet
      }]);
    }
    // Rozpis se přestavuje po řádcích. Přestavěný seznam by při každé
    // změně dat zahodil stisk pod prstem i rozjeté číslo, a rozpis se
    // překresluje i tehdy, když se změnila jenom jedna položka.
    ukazat.forEach(function (x, i) {
      var r = radek(host, i);
      var jmeno = r.firstElementChild;
      var hodnota = r.lastElementChild;

      // Popis je uvnitř jména, ne vedle: je to jeho upřesnění, ne druhá
      // hodnota řádku. Buňka se skládá jen tehdy, když se opravdu změnila.
      var pod = x.pod || '';
      var obsah = x.nazev + '\n' + pod;
      if (jmeno.dataset.slozeno !== obsah) {
        jmeno.dataset.slozeno = obsah;
        jmeno.textContent = x.nazev;
        if (pod) {
          var doplnek = document.createElement('span');
          doplnek.className = 'muted';
          doplnek.textContent = pod;
          jmeno.appendChild(doplnek);
        }
      }

      // Hodnota je buď částka, nebo hotový zápis, třeba číslo faktury.
      // Obojí dosedne stejně: přestaví se jen ta část, která se změnila.
      P.cislo(hodnota, x.text !== undefined ? x.text : D.cislo(x.castka));
    });
    usekni(host, ukazat.length);
  }

  /** Řetězec české QR platby, standard SPD 1.0. Zpráva jde bez
      diakritiky a bez hvězdičky: hvězdička odděluje pole a diakritika
      není v povolené sadě, takže by kód sice vznikl, ale banka by ho
      přečetla jinak, než jak byl napsaný. Zpráva je krátká schválně.
      Delší řetězec znamená vyšší verzi kódu, tedy víc modulů na stejné
      ploše štítku, a nakonec kód, který čtečka nechytne. */
  function spd(castka, zprava) {
    return 'SPD*1.0*ACC:' + UCET +
      '*AM:' + Math.round(castka) +
      '*CC:CZK' +
      '*MSG:' + bezDiakritiky(zprava).slice(0, 60);
  }

  function bezDiakritiky(s) {
    var t = String(s || '');
    if (t.normalize) t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return t.replace(/[^\x20-\x7E]/g, '').replace(/\*/g, ' ').trim();
  }

  function kresliQR(el, castka, zprava) {
    var host = q(el, 'qr');
    if (!host) return;
    if (!(castka > 0) || !QR) {
      if (host.dataset.qr !== undefined) delete host.dataset.qr;
      host.innerHTML = '';
      return;
    }
    QR.kresli(host, spd(castka, zprava));
  }

  /** Částka je hlavní číslo podkladu, tak jede odometrem: po vystavení
      i po zaplacení se počítadlo protočí na novou hodnotu a západka
      dosedne. Klapky se sem nehodí, ty patří pokladně a ta je jedna.
      Když není co fakturovat, počítadlo se vyprázdní, ne schová: schová
      se celý podklad a na jeho místě stojí věta. */
  function hlavniCastka(el, text) {
    P.odometr(q(el, 'castka'), text);
  }

  window.Etalon.obrazovky.faktura = {

    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var t = e.target.closest('[data-akce]');
        if (!t) return;
        if (t.dataset.akce === 'vyber') nabidniZakazky();
        if (t.dataset.akce === 'hlavni') hlavniUkon(t);
      });
    },

    kresli: function (el) {
      var k = vyberZakazku();

      ukaz(el, 'prazdno', !k);
      ukaz(el, 'telo', !!k);
      if (!k) {
        pis(el, 'klient', 'Nic k fakturaci');
        hlavniCastka(el, '');
        pis(el, 'pod', 'Žádná zakázka');
        pis(el, 'splatnost', '');
        kresliRozpis(el, []);
        kresliQR(el, 0, '');
        pis(el, 'akce', 'Vystavit');
        return;
      }

      var z = k.z;
      var jmeno = D.jmenoKlienta(z.klient) || z.nazev;
      pis(el, 'klient', jmeno);

      if (k.castka > 0) {
        // Podklad. Je co vystavit, tlačítko to udělá.
        hlavniCastka(el, D.cislo(k.castka));
        pis(el, 'pod', 'Zakázka ' + z.cislo + ', ' +
          (z.cenaTyp === 'hodinová' ? 'hodinová sazba' : 'pevná cena'));
        kresliRozpis(el, z.cenaTyp === 'hodinová'
          ? rozpisZHodin(z) : rozpisZFaze(z, k.castka));
        pis(el, 'splatnost', 'Splatnost ' + D.datum(dnesPlus(14)) + ', za 14 dní');
        kresliQR(el, k.castka, 'Zakazka ' + z.cislo);
        pis(el, 'akce', 'Vystavit');
      } else if (k.otevrena) {
        // Vystaveno. Faktura leží u klienta, QR je to, co se mu pošle.
        var p = k.otevrena;
        var poSplatnosti = D.zDne(p.splatnost) < D.dnes();
        hlavniCastka(el, D.cislo(p.castka));
        pis(el, 'pod', 'Faktura ' + p.cislo + (poSplatnosti ? ', po splatnosti' : ', čeká'));
        kresliRozpis(el, rozpisZPlatby(p));
        pis(el, 'splatnost', 'Splatnost ' + D.datum(p.splatnost) + ', ' + D.zbyva(p.splatnost));
        kresliQR(el, p.castka, 'Faktura ' + p.cislo);
        pis(el, 'akce', 'Zaplaceno');
      } else {
        // Rozdělaná práce. Hodnota už je, faktura ještě ne.
        hlavniCastka(el, D.cislo(k.rozpracovano));
        pis(el, 'pod', 'Zakázka ' + z.cislo + ', ' + D.FAZE[z.faze]);
        kresliRozpis(el, z.cenaTyp === 'hodinová'
          ? rozpisZHodin(z) : rozpisZFaze(z, k.rozpracovano));
        pis(el, 'splatnost', 'K vystavení až po předání');
        kresliQR(el, 0, '');
        pis(el, 'akce', 'Vystavit');
      }
    }
  };

  function nabidniZakazky() {
    var a = A();
    if (!a) return;
    var moznosti = kandidati();
    if (!moznosti.length) { rekni('Není co fakturovat'); return; }
    a.vyber('Ke které zakázce', moznosti.map(function (k) {
      var stav = k.castka > 0 ? D.cislo(k.castka) + ' Kč'
        : (k.otevrena ? 'vystaveno ' + D.cislo(k.otevrena.castka)
                      : 'rozpracováno ' + D.cislo(k.rozpracovano));
      return {
        nadpis: k.z.cislo + ' ' + (D.jmenoKlienta(k.z.klient) || k.z.nazev),
        pod: stav,
        id: k.z.id
      };
    }), function (volba) {
      drzena = volba.id;
      a.jdi('faktura', volba.id);
    });
  }

  function hlavniUkon(tlacitko) {
    var k = vyberZakazku();
    if (!k) { odmitni(tlacitko, 'Není co fakturovat'); return; }

    // Vystavená faktura se nevystavuje podruhé, ta se jen odškrtne jako
    // zaplacená. Je to druhý konec téže cesty, proto tlačítko jedno.
    if (k.castka <= 0 && k.otevrena) {
      D.zaplat(k.otevrena.id);
      Z.cvak('kov');
      rekni('Zaplaceno, ' + kc(k.otevrena.castka));
      return;
    }

    drzena = k.z.id;
    var castka = D.fakturuj(k.z.id);
    if (!castka) { odmitni(tlacitko, 'Není co fakturovat'); return; }
    Z.cvak('cedule');
    rekni('Vystaveno, ' + kc(castka));
  }

  function odmitni(tlacitko, text) {
    P.zamitni(tlacitko);
    Z.cvak('chyba');
    rekni(text);
  }

  // ============================================================
  // IMPORT Z FAKTUROIDU
  //
  // 07-dodelani.md označuje vkládání dat za největší riziko celého
  // projektu: osobní nástroje neumírají na chybějící funkce, ale na to,
  // že do nich něco dostat je otrava. Přepisovat faktury ručně je přesně
  // ta otrava, takže se čtou z exportu.
  //
  // Proč ze souboru a ne z API: appka nemá server, kam by se schoval
  // klíč, a nemá ani účet. Vzít JSON z exportu je jednosměrné, funguje
  // offline a nic z Etalonu neodchází ven. Zásada 3 z konceptu zůstává
  // celá: moje data zůstávají moje.
  //
  // Pravidlo, na kterém to stojí: existující platba se nepřepisuje.
  // Import umí jen přidat, co ještě není. Kdyby uměl přepsat, jeden
  // omylem stažený starý export by přemazal ruční opravy.
  // ============================================================

  function klic(s) {
    return bezDiakritiky(s).toLowerCase().replace(/\s+/g, ' ').trim();
  }

  function najdiKlienta(faktura) {
    var jmena = [faktura.subject_custom_id, faktura.client_name,
                 faktura.subject_name, faktura.custom_id];
    for (var i = 0; i < jmena.length; i++) {
      var hledane = klic(jmena[i]);
      if (!hledane) continue;
      var nalez = D.db.klienti.filter(function (k) {
        return k.id === jmena[i] || klic(k.jmeno) === hledane;
      })[0];
      if (nalez) return nalez;
    }
    return null;
  }

  /** Zakázka, na kterou faktura sedí. Bere se poslední zakázka klienta,
      která začala dřív, než byla faktura vystavená. Když žádná není,
      platba zůstane bez zakázky: do obratu a do limitu DPH se počítá
      stejně, jen se nespáruje s prací. */
  function najdiZakazku(klientId, vystaveno) {
    var jeho = D.db.zakazky.filter(function (z) { return z.klient === klientId; });
    if (!jeho.length) return null;
    var zacatek = function (z) {
      return (z.historie && z.historie[0] && z.historie[0].kdy) || '';
    };
    var drive = jeho.filter(function (z) { return zacatek(z) <= vystaveno; });
    var vybrane = (drive.length ? drive : jeho).sort(function (a, b) {
      return zacatek(a) < zacatek(b) ? 1 : -1;
    });
    return vybrane[0].id;
  }

  function noveId() {
    return 'fi' + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
  }

  /** Datum z Fakturoidu je ISO, tedy YYYY-MM-DD, případně s časem.
      Bere se jen den: Etalon ukládá dny, ne okamžiky. */
  function den(x) {
    var s = String(x || '').slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
  }

  function castkaZ(x) {
    var n = Number(String(x === undefined || x === null ? '' : x).replace(',', '.'));
    return isFinite(n) ? Math.round(n) : NaN;
  }

  /** Čtečka exportu z Fakturoidu. Bere text souboru, vrací počty a větu,
      která se dá rovnou říct. Nic nestahuje a nikam nesahá. */
  function importFakturoid(text) {
    var syrove;
    try { syrove = JSON.parse(text); } catch (e) {
      throw new Error('Tohle není JSON.');
    }
    var faktury = Array.isArray(syrove) ? syrove
      : (syrove && Array.isArray(syrove.invoices) ? syrove.invoices : null);
    if (!faktury) throw new Error('Čekám pole faktur z Fakturoidu.');

    var pridano = 0, preskoceno = 0, chybne = 0, bezKlienta = 0;

    D.zmen(function (d) {
      var maCislo = {};
      d.platby.forEach(function (p) { if (p.cislo) maCislo[p.cislo] = true; });

      faktury.forEach(function (f) {
        if (!f || typeof f !== 'object') { chybne++; return; }
        var cislo = String(f.number || '').trim();
        var castka = castkaZ(f.total);
        var vystaveno = den(f.issued_on);
        if (!cislo || !isFinite(castka) || castka <= 0 || !vystaveno) { chybne++; return; }

        // Existující platba se nepřepisuje. Import umí jen doplnit.
        if (maCislo[cislo]) { preskoceno++; return; }

        var klientObj = najdiKlienta(f);
        if (!klientObj) bezKlienta++;
        var druh = /proforma|zaloha|záloha/i.test(String(f.document_type || f.number))
          ? 'záloha' : 'doplatek';

        d.platby.push({
          id: noveId(),
          zakazka: klientObj ? najdiZakazku(klientObj.id, vystaveno) : null,
          cislo: cislo,
          castka: castka,
          druh: druh,
          vystaveno: vystaveno,
          splatnost: den(f.due_on) || vystaveno,
          zaplaceno: den(f.paid_on) || null
        });
        maCislo[cislo] = true;
        pridano++;
      });
    });

    // Věta, kterou jde říct rovnou. Import musí umět odpovědět, co udělal,
    // jinak se mu nedá věřit a člověk si to stejně přepočítá ručně.
    var zprava = pridano
      ? 'Přibylo ' + kusu(pridano, 'platba', 'platby', 'plateb')
      : 'Nic nového';
    if (preskoceno) zprava += ', ' + kusu(preskoceno, 'už byla', 'už byly', 'už bylo');
    if (chybne) zprava += ', ' + chybne + ' se nedalo přečíst';

    return {
      pridano: pridano,
      preskoceno: preskoceno,
      chybne: chybne,
      bezKlienta: bezKlienta,
      zprava: zprava
    };
  }

  /** Načtení ze souboru přes <input type="file">. Obrazovka data si tak
      nemusí psát vlastní čtení, stačí předat soubor. Běží celé
      v prohlížeči, takže i v letadle. */
  function nactiSoubor(soubor, hotovo) {
    if (!soubor || !window.FileReader) {
      hotovo(null, new Error('Soubor se nepodařilo otevřít.'));
      return;
    }
    var ctecka = new FileReader();
    ctecka.onload = function () {
      try { hotovo(importFakturoid(String(ctecka.result)), null); }
      catch (e) { hotovo(null, e); }
    };
    ctecka.onerror = function () { hotovo(null, new Error('Soubor se nepodařilo přečíst.')); };
    ctecka.readAsText(soubor);
  }

  window.Etalon.penize = {
    importFakturoid: importFakturoid,
    nactiSoubor: nactiSoubor,
    spd: spd,
    ucet: UCET
  };
})();
