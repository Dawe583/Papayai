/* ============================================================
   Etalon, čas. Co z modulu zbylo po škrtu z docs/08-cim-nahradit-cas.md.

   Šest obrazovek: Panel, Týden, Jobs, Detail zakázky, Nová zakázka
   a Timesheet. Stopky, kategorie času a Live Activity jsou pryč. Měřit
   průběžně nikdo nevydrží a po prvním zapomenutém startu přestane výkaz
   sedět, takže se čas nikde neměří, jen zapisuje.

   Zápis je proto jediné místo, kde čísla vznikají, a visí na něm položka
   43 200 Kč z 06-penize.md, skutečná hodinová sazba u pevné ceny
   i podklad k faktuře. Spočítá se jen tehdy, když se zapisuje denně,
   takže je zápis na Panelu jedním polem, v Timesheetu i se dnem a na detailu
   zakázky ve vysunuté ploše. Nikde jinde.

   Tři pravidla, která tenhle soubor drží:

   1. Vložit údaj musí být levnější než ho nevložit. Proto se cíl zápisu
      nevybírá, ale nabídne se poslední použitá zakázka, a proto Panel
      nemá tlačítko: zápis končí odchodem z pole.
   2. Prázdno je stav, ne chyba. Každý seznam má napsané, co s tím, když
      v něm nic není. První spuštění vypadá stejně dobře jako sté.
   3. Nic se tu nepočítá dvakrát. Čísla se berou z data.js, tenhle soubor
      je jen kreslí. Když nesedí, chyba je v datech, ne v obrazovce.

   Kresli() se smí spustit kolikrát chce a musí skončit vždycky stejně.
   Proto se obsah skládá do řetězce a zapisuje se, jen když se změnil:
   překreslování naslepo by shodilo rozepsané pole a stisk pod prstem.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  // Pohyb a zvuk jsou volitelné vrstvy. V sestavení jsou vždycky, ale
  // obrazovka se o ně nesmí opřít: bez nich má číslo naskočit, ne zmizet.
  // Náhrady proto končí ve stejném stavu jako pohyb, jen okamžitě.
  var P = window.Etalon.pohyb || {
    odometr: function (el, t) { if (el) el.textContent = t; },
    cislo: function (el, t) { if (el) el.textContent = t; },
    zmena: function (el, t) { if (el) el.textContent = t; },
    kontrolka: function (el, sviti) { if (el) el.classList.toggle('off', !sviti); },
    rucicka: function () {},
    zamitni: function () {},
    najezd: function () {},
    lamely: function () {},
    bezPohybu: function () { return true; }
  };
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // Rám se skládá až za moduly, takže se hledá při každém použití.
  function A() { return window.Etalon.app; }

  // ============================================================
  // NÁŘADÍ
  // ============================================================

  function p(el, klic) { return el.querySelector('[data-p="' + klic + '"]'); }

  function pis(el, klic, text) {
    var x = p(el, klic);
    if (x && x.textContent !== text) x.textContent = text;
    return x;
  }

  /** Číslo se směrem. Nepřepisuje se celé, přestaví se jen ta část zápisu,
      která se opravdu změnila, a dosedne podle toho, jestli hodnota roste
      nebo klesá. Číslo, které zůstalo, se nehne, a to je tady důležitější
      než pohyb sám: kresli() běží při každé změně dat. */
  function pisCislo(el, klic, text) {
    var x = p(el, klic);
    if (x) P.zmena(x, text);
    return x;
  }

  /** Číslo bez směru, tedy zápis, u kterého nahoru a dolů nic neznamená.
      Změněný kus dosedne shora jako číslice na vodoměru. */
  function pisTise(el, klic, text) {
    var x = p(el, klic);
    if (x) P.cislo(x, text);
    return x;
  }

  // ============================================================
  // SEZNAM, KTERÝ VÍ, CO V NĚM PŘIBYLO
  //
  // Seznamy se skládají jedním zápisem, protože přepisovat DOM po řádcích
  // při každé změně dat by zahodilo rozepsané pole i stisk pod prstem.
  // Zápis ale sám o sobě nic neřekne o tom, co je nové, takže si k němu
  // seznam drží klíče řádků: zapsaná hodina se pak do výpisu zasune a
  // zbytek stojí.
  // ============================================================

  // Kolik řádků smí přibýt po jednom. Když se seznam vymění celý, není to
  // přírůstek, ale jiný obsah, a ten přijíždí jako deska, viz najezd().
  var PRIRUSTKU = 3;

  function seznam(host, radky, prazdneKod) {
    if (!host) return;
    var kod = radky.map(function (r) { return r.kod; }).join('') || prazdneKod || '';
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
      takže si ji musí i sundat: výplň animace by na řádku zůstala ležet
      a příští přírůstek by se nespustil. */
  function zasun(radek) {
    if (!radek || P.bezPohybu()) return;
    radek.classList.add('prirustek');
    setTimeout(function () { radek.classList.remove('prirustek'); }, 380);
  }

  /** Odškrtnutí. Rámeček se zaplní a cvakne, jako razítko. Nasazuje se až
      po překreslení seznamu, tedy na nově složený řádek: ten starý v tu
      chvíli už není v dokumentu. */
  function razitko(radek) {
    if (!radek) return;
    radek.classList.add('prave');
    setTimeout(function () { radek.classList.remove('prave'); }, 320);
  }

  /** Jména klientů a názvy zakázek píše uživatel, takže se do značek
      nesmí dostat syrová. */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function velke(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

  /** Počet česky. Jeden zápis, dva zápisy, pět zápisů. */
  function kusy(n, jeden, dva, pet) {
    if (n === 1) return n + ' ' + jeden;
    if (n >= 2 && n <= 4) return n + ' ' + dva;
    return n + ' ' + pet;
  }

  function cislo(n) { return D.cislo(n || 0); }

  /** Prázdný stav se značkou vlastního modulu. Třetí parametr kam je
      nepovinný: značka se bere doslova z D.MODULY, jen se zvětší,
      takže je to týž aparát jako v nabídce a liště. */
  function prazdno(nadpis, veta, kam) {
    var m = D.MODULY.filter(function (x) { return x.kam === kam; })[0] || {};
    return '<div class="prazdno">' +
      (m.ico ? '<svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true">' +
        m.ico + '</svg>' : '') +
      '<b>' + esc(nadpis) + '</b>' + esc(veta) + '</div>';
  }

  function radek(k, v, atr) {
    return '<div class="row"' + (atr || '') + '><span class="k">' + k +
      '</span><span class="v">' + v + '</span></div>';
  }

  /** Číslo z pole, do kterého se píše rukou. Mezery v tisících a tečky
      se ignorují, protože se částky opisují z faktury tak, jak jsou. */
  function zPole(v) {
    var c = String(v || '').replace(/[^0-9]/g, '');
    return c ? parseInt(c, 10) : 0;
  }

  /** Do pole, do kterého se právě píše, se nesahá. Kresli() běží při každé
      změně dat a hodnota by uprostřed psaní uskočila zpátky. */
  function vloz(el, pole, hodnota) {
    var x = el.querySelector('[data-pole="' + pole + '"]');
    if (!x || x === document.activeElement) return;
    if (x.value !== hodnota) x.value = hodnota;
  }

  /** Zamítnutí. Prvek zavrtí hlavou, ozve se chyba a řekne se proč.
      Tiché nic by znamenalo, že appka neví, co se stalo. */
  function odmitni(x, veta) {
    P.zamitni(x);
    Z.cvak('chyba');
    if (A()) A().rekni(veta);
    if (x && x.focus) x.focus();
  }

  /** Id zakázky, na kterou se dívám. Rám ho drží v arg, ale při studeném
      startu z odkazu se obrazovka může kreslit dřív, než rám vznikne,
      takže se sáhne i do adresy. */
  function argument() {
    var a = A();
    if (a) return a.arg;
    return (location.hash || '').replace('#', '').split(':')[1] || null;
  }

  /** Zakázka jednou řádkou. Když se název kryje s fází, píše se jednou:
      poptávka jménem Poptávka nemá být Poptávka, poptávka. */
  function popisPrace(z) {
    var faze = D.FAZE[z.faze];
    return z.nazev.toLowerCase() === faze ? velke(faze) : z.nazev + ', ' + faze;
  }

  // ============================================================
  // ZÁPIS HODIN
  //
  // Jediné místo, kde v appce vzniká odpracovaný čas. Vede odsud
  // hodinová faktura, skutečná sazba u pevné ceny i číslo Nefakt.
  // na Panelu, takže musí být levnější než tabulka v telefonu.
  //
  // Cíl zápisu se nikde neukládá. Odvodí se z posledního záznamu,
  // protože se skoro vždycky píše na to, na čem se dělalo naposled,
  // a ruční volba drží jen do dalšího zápisu, kterým se stejně stane
  // poslední použitou.
  // ============================================================

  var rucniCil = null;

  /** Zapisovat se dá na cokoli, co ještě není doplacené. Péče v tom je
      schválně: čtvrtletní kontrola je odvedená práce, i když se na ní
      nestaví. */
  function lzeZapsat(z) { return !!z && z.faze !== 6; }

  /** Na co se zapisuje. Živé zakázky, péče a k tomu kategorie, které
      k žádné zakázce nepatří. Jedna nabídka, protože se rozhoduje
      jednou, totiž kam ta hodina jde. */
  function naCo() {
    var out = D.zive().concat(D.vPeci()).map(function (z) {
      return {
        nadpis: esc(z.cislo + ' ' + D.jmenoKlienta(z.klient)),
        pod: esc(popisPrace(z)),
        zakazka: z.id,
        kategorie: 'zakázka'
      };
    });
    D.KATEGORIE.forEach(function (k) {
      if (k === 'zakázka') return;
      out.push({ nadpis: velke(k), pod: 'bez zakázky, nefakturuje se',
                 zakazka: null, kategorie: k });
    });
    return out;
  }

  /** Poslední zakázka, na kterou něco přibylo. Rozhoduje den, ne pořadí
      v poli: záznamy se dopisují i zpětně. */
  function posledniZakazka() {
    var nej = null, nejDen = '';
    D.db.zaznamy.forEach(function (c) {
      if (!c.zakazka || c.den < nejDen) return;
      var z = D.zakazka(c.zakazka);
      if (!lzeZapsat(z)) return;
      nej = z;
      nejDen = c.den;
    });
    return nej;
  }

  /** Kam se hodiny zapíšou, když se nic nevybírá. */
  function cilZapisu() {
    if (rucniCil && rucniCil.kategorie !== 'zakázka') return rucniCil;
    if (rucniCil && lzeZapsat(D.zakazka(rucniCil.zakazka))) return rucniCil;
    var z = posledniZakazka();
    if (z) return { zakazka: z.id, kategorie: 'zakázka' };
    var prvni = naCo()[0];
    return { zakazka: prvni.zakazka, kategorie: prvni.kategorie };
  }

  /** Cíl krátce, do řádku na Panelu a do hlášky. */
  function popisCile(c) {
    if (c.kategorie !== 'zakázka') return velke(c.kategorie);
    var z = D.zakazka(c.zakazka);
    if (!z) return 'Není kam';
    return D.jmenoKlienta(z.klient) || z.nazev;
  }

  /** Cíl v Timesheetu, kde je na něj celý řádek a číslo zakázky se hodí. */
  function cilDlouze(c) {
    if (c.kategorie !== 'zakázka') return 'Bez zakázky';
    var z = D.zakazka(c.zakazka);
    if (!z) return 'Vyber zakázku';
    return z.cislo + ' ' + (D.jmenoKlienta(z.klient) || z.nazev);
  }

  /** Hodiny z pole na minuty. Píšou se desetinnou čárkou, protože tak je
      má člověk v hlavě, tečka projde taky. Přes čtyřiadvacet je překlep,
      ne dlouhý den. */
  function minutyZPole(pole) {
    var h = parseFloat(String(pole.value).replace(',', '.'));
    if (!(h > 0)) { odmitni(pole, 'Napiš, kolik hodin'); return 0; }
    if (h > 24) { odmitni(pole, 'Den má jen 24 hodin'); return 0; }
    return Math.round(h * 60);
  }

  /** Výběr cíle. Po volbě se rovnou míří do pole s hodinami, protože
      vybírat a pak hledat, kam psát, jsou dva úkony místo jednoho. */
  function vyberCil(el) {
    var a = A();
    if (!a) return;
    a.vyber('Na co zapisuji', naCo(), function (v) {
      rucniCil = { zakazka: v.zakazka, kategorie: v.kategorie };
      Z.cvak('kov');
      a.prekresli();
      var pole = el && el.querySelector('[data-pole="hodiny"]');
      if (pole) pole.focus();
    });
  }

  /** Dva stavy, tak se přehazují jako páčka, ne vybírají ze seznamu.
      Zpátky na zakázku znamená zpátky na poslední použitou. */
  function prehodDruh() {
    if (cilZapisu().kategorie === 'zakázka') {
      rucniCil = { zakazka: null, kategorie: 'režie' };
    } else if (D.db.zakazky.some(lzeZapsat)) {
      rucniCil = null;
    } else {
      if (A()) A().rekni('Zatím žádná zakázka, zbývá režie');
      return;
    }
    Z.cvak('kov');
    if (A()) A().prekresli();
  }

  /** Formulář na hodiny ve vysunuté ploše. Používá ho detail zakázky,
      kde na pole není místo a cíl je daný tím, na co se dívám. */
  function formularHodin(cil, nadpis) {
    var telo = A().plachta('Zapsat hodiny',
      '<div class="pair"><span class="lbl">Kolik hodin</span>' +
      '<input class="psaci tab" data-h inputmode="decimal" placeholder="1,5"></div>' +
      '<div class="pair mt3"><span class="lbl">Kdy</span>' +
      '<input class="psaci" type="date" data-d value="' + D.den(D.dnes()) + '"></div>' +
      '<div class="pair mt3"><span class="lbl">Na čem, ' + esc(nadpis) + '</span>' +
      '<input class="psaci" data-t placeholder="Krátká poznámka"></div>' +
      '<div class="center mt4"><button class="pill solid" data-ok>Zapsat</button></div>');
    if (!telo) return;
    // Formulář dosedne po řádcích, jak deska jede ven. Pole, do kterého se
    // píše, přijede první, protože kvůli němu se plocha vysouvá.
    P.lamely(telo);

    var hodin = telo.querySelector('[data-h]');
    setTimeout(function () { hodin.focus(); }, 280);

    telo.querySelector('[data-ok]').addEventListener('click', function () {
      var minut = minutyZPole(hodin);
      if (!minut) return;
      var denPole = telo.querySelector('[data-d]');
      var kdy = denPole.value || D.den(D.dnes());
      if (D.zDne(kdy) > D.dnes()) { odmitni(denPole, 'Zítřek se ještě nestal'); return; }
      D.pridejZaznam(cil.zakazka, minut, cil.kategorie,
                     telo.querySelector('[data-t]').value.trim(), kdy);
      A().zavriPlochu();
      Z.cvak('cedule');
      A().rekni('Zapsáno ' + D.hodiny(minut) + ' h');
    });
  }

  // ============================================================
  // PANEL
  // Odpověď na jedinou otázku: jak na tom jsem. Hlavní číslo je měsíc,
  // statistiky nesou svůj rozsah v popisku, kontrolka drží jednu věc,
  // která hoří nejdéle.
  // ============================================================

  /** Probuzení panelu. Hlavní číslo se protočí z nuly při prvním otevření
      dne. Příznak se zapisuje mimo zmen(): překreslení uprostřed rozjetého
      počítadla by ho zastavilo a na tenhle údaj se nikdo jiný nedívá. */
  function probudit() {
    var dnes = D.den(D.dnes());
    if (D.db.nastaveni.probuzeno === dnes) return false;
    D.db.nastaveni.probuzeno = dnes;
    D.uloz();
    return true;
  }

  /** Hlavní číslo. Počítadlo se protáčí při probuzení a potom už jen když
      se číslo změní. Kdyby se protočilo při každém návratu na panel, je to
      atrakce, ne přístroj. */
  function hlavni(el, text, budi) {
    if (!el) return;
    if (budi || el.classList.contains('odo')) P.odometr(el, text);
    // Mimo probuzení se číslo nepřepisuje, jen přestaví: zaplacená faktura
    // je změna jedné části zápisu a ta dosedne, jako když se na vodoměru
    // otočí kolo. Protočit celé počítadlo by tady byla atrakce.
    else P.zmena(el, text);
  }

  /** Rychlý zápis. Jedno pole, žádné tlačítko: hotovo je, když prst opustí
      pole, tedy klávesou hotovo nebo ťuknutím vedle. Prázdné pole není
      chyba, jen se nic nestalo. */
  function zapisRychle(el) {
    var pole = el.querySelector('[data-pole="hodiny"]');
    if (!pole || !String(pole.value).trim()) return;
    var minut = minutyZPole(pole);
    if (!minut) return;
    var c = cilZapisu();
    D.pridejZaznam(c.zakazka, minut, c.kategorie, '', D.den(D.dnes()));
    pole.value = '';
    Z.cvak('cedule');
    A().rekni('Zapsáno ' + D.hodiny(minut) + ' h, ' + popisCile(c));
  }

  O.panel = {
    sestav: function (el) {
      // Ťuknutí na cíl nesmí zápis odpálit dřív, než se cíl změní: pole
      // ztratí prst dřív, než ho popisek dostane, a hodiny by spadly
      // na předchozí zakázku. Číslo zůstane v poli a zapíše se pak.
      var menimCil = false;
      el.addEventListener('pointerdown', function (e) {
        if (e.target.closest('[data-akce="naco"]')) menimCil = true;
      });

      el.addEventListener('change', function (e) {
        if (!e.target.closest('[data-pole="hodiny"]')) return;
        if (menimCil) { menimCil = false; return; }
        zapisRychle(el);
      });

      // Enter pole opustí, zápis pak obstará change. Dvě cesty ke stejnému
      // konci, ne dva zápisy.
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && e.target.closest('[data-pole="hodiny"]')) {
          e.preventDefault();
          e.target.blur();
        }
      });

      el.addEventListener('click', function (e) {
        if (!e.target.closest('[data-akce="naco"]')) return;
        menimCil = false;
        vyberCil(el);
      });
    },

    kresli: function (el) {
      var d0 = D.dnes();
      var pen = D.penize();

      pis(el, 'datum', D.DNY[d0.getDay()] + ' ' + d0.getDate() + '. ' + D.MESICE[d0.getMonth()]);
      hlavni(p(el, 'mesic'), cislo(pen.hotovo), probudit());
      // Tři statistiky, tři různé veličiny. Každá dosedne sama za sebe,
      // protože zapsaná hodina zvedne jednu a ostatních se netkne.
      pisCislo(el, 'tyden', D.hodiny(D.minutyTydne()));
      pisCislo(el, 'faktura', cislo(pen.nefakturovano));
      pisCislo(el, 'lhuta', cislo(pen.poSplatnosti));

      // Kontrolka drží jednu věc, tu nejstarší. Když nehoří nic, zhasne
      // a řádek to napíše, protože hloubka ani jas nesmí nést stav sám.
      // Vlákno má hmotu, tak naběhne a dohasne, ale jen když se stav
      // obrátil: jinak by kontrolka dohasínala při každém překreslení.
      var h = D.hori();
      var lampa = p(el, 'lampa');
      var pruh = p(el, 'horiRadek');
      if (lampa) {
        P.kontrolka(lampa, h.length > 0);
        lampa.classList.toggle('poplach', h.length > 0 && h[0].druh === 'peníze');
      }
      pis(el, 'hori', h.length ? h[0].text : 'Čisto, nic nehoří');
      if (pruh) {
        if (h.length) pruh.setAttribute('data-go', h[0].kam);
        else pruh.removeAttribute('data-go');
      }

      // Rychlý zápis. Pod polem stojí dnešní součet, protože otázka před
      // zápisem zní, jestli už jsem to dneska zapsal.
      var minutDnes = D.minutyDne(d0);
      pis(el, 'zapisKam', popisCile(cilZapisu()));
      // Součet dne stojí hned pod polem, do kterého se píše, takže se po
      // zápisu přestaví jen ta část věty, která se změnila, tedy číslo.
      pisTise(el, 'zapisStav', minutDnes
        ? 'Dnes zapsáno ' + D.hodiny(minutDnes) + ' h'
        : 'Dnes zatím nic');

      // Dnešek. Sliby na dnes a čekající Inbox. Klíč nese slib sám, u Inboxu
      // stačí jeden: je to pořád tentýž řádek, jen s jiným počtem.
      var radky = D.dnesek().map(function (u) {
        return {
          klic: 'slib:' + u.slib,
          kod: radek(esc(u.text), '<span class="muted">' + esc(u.hodnota) + '</span>')
        };
      });
      var ceka = D.nezarazene().length;
      if (ceka) {
        radky.push({
          klic: 'inbox',
          kod: radek('V Inboxu', esc(kusy(ceka, 'zápis', 'zápisy', 'zápisů')),
                     ' data-go="hromadka"')
        });
      }
      seznam(p(el, 'dnesek'), radky, prazdno('Dnes nic nečeká',
        'Žádný slib na dnešek ani nezařazený zápis. Prázdno tady znamená uklizeno.',
        'sliby'));
    }
  };

  // ============================================================
  // TÝDEN
  // Okno je kalendářní týden od pondělí. Tažením do stran se listuje
  // zpátky, dopředu ne: příští týden se ještě nestal.
  // ============================================================

  var tydenPosun = 0;

  function dnyTydne(od) {
    var out = [];
    for (var i = 0; i < 7; i++) {
      var d = D.posun(od, i);
      if (d > D.dnes()) break;
      out.push({ popisek: D.DNY_2[d.getDay()], minuty: D.minutyDne(d),
                 dnes: D.den(d) === D.den(D.dnes()) });
    }
    return out;
  }

  /** Co se za týden stalo. Zatím jen posuny fází, protože to je jediná
      událost, kterou si data pamatují s datem. */
  function udalostiTydne(od, doKdy) {
    var out = [];
    D.db.zakazky.forEach(function (z) {
      (z.historie || []).forEach(function (h) {
        var kdy = D.zDne(h.kdy);
        if (kdy < od || kdy > doKdy) return;
        out.push({ kdy: kdy, text: D.jmenoKlienta(z.klient) + ', ' + D.FAZE[h.faze] });
      });
    });
    return out.sort(function (a, b) { return b.kdy - a.kdy; });
  }

  /** Sloupečky dnů. Výška se zapisuje do stávajícího dílu, ne do nového
      uzlu: díl pak dojede přechodem z pohyb.css, takže po zápisu hodin
      sloupeček doroste a nepřeskočí. Ze základny vyrostou všechny naráz
      jen při příchodu obrazovky, o to se stará najezd().

      Přestavuje se, jen když se změnil počet dnů, tedy při listování na
      rozdělaný týden: to už je jiný graf, ne jiná hodnota. */
  function kresliSloupce(host, dny, strop) {
    if (!host) return;
    if (host.childElementCount !== dny.length) {
      host.textContent = '';
      dny.forEach(function () {
        var sloupec = document.createElement('div');
        sloupec.className = 'bar';
        sloupec.appendChild(document.createElement('i'));
        sloupec.appendChild(document.createElement('span'));
        host.appendChild(sloupec);
      });
    }
    dny.forEach(function (d, i) {
      var sloupec = host.children[i];
      sloupec.classList.toggle('hi', d.dnes);
      sloupec.firstChild.style.height =
        Math.max(3, Math.round(d.minuty / strop * 84)) + 'px';
      if (sloupec.lastChild.textContent !== d.popisek) {
        sloupec.lastChild.textContent = d.popisek;
      }
    });
  }

  function listuj(el, smer) {
    if (smer > 0 && tydenPosun >= 0) {
      odmitni(p(el, 'sloupce'), 'Příští týden se ještě nestal');
      return;
    }
    tydenPosun += smer;
    Z.cvak('mechanika');
    A().prekresli();
    // Nový týden přijede jako nová deska, ne jako přepsaná čísla.
    P.najezd(el);
  }

  O.tyden = {
    sestav: function (el) {
      // Listování je tah, ne tlačítko: týden je plocha, která se posouvá
      // pod prstem. Svislý tah patří rolování obsahu, proto ta podmínka.
      var x0 = 0, y0 = 0, tah = false;
      el.addEventListener('pointerdown', function (e) {
        // Lišta má vlastní gesta, otáčení medailonu není listování týdny.
        if (e.target.closest('.dock')) { tah = false; return; }
        x0 = e.clientX; y0 = e.clientY; tah = true;
      });
      el.addEventListener('pointercancel', function () { tah = false; });
      el.addEventListener('pointerup', function (e) {
        if (!tah) return;
        tah = false;
        var dx = e.clientX - x0;
        var dy = e.clientY - y0;
        if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
        listuj(el, dx > 0 ? -1 : 1);
      });
    },

    kresli: function (el) {
      var od = D.posun(D.pondeli(D.dnes()), tydenPosun * 7);
      var doKdy = D.posun(od, 6);
      var pristi = D.posun(od, 7);

      pis(el, 'rozsah', D.datum(D.den(od)) + ' až ' + D.datum(D.den(doKdy)));

      var minut = D.minutyTydne(od);
      var placene = D.minutyPlacene(od, pristi);
      pisCislo(el, 'hodin', D.hodiny(minut));
      pisCislo(el, 'placeno', D.hodiny(placene));
      pisCislo(el, 'rezie', D.hodiny(minut - placene));
      pisCislo(el, 'hodnota', cislo(placene / 60 * D.db.nastaveni.sazba));

      // Sloupečky se měří k nejdelšímu dni v týdnu, ne k pevné stupnici.
      // Týden se srovnává sám se sebou, ne s ideálem.
      var dny = dnyTydne(od);
      var strop = dny.reduce(function (a, d) { return Math.max(a, d.minuty); }, 0) || 1;
      kresliSloupce(p(el, 'sloupce'), dny, strop);

      var u = udalostiTydne(od, doKdy);
      seznam(p(el, 'udalosti'), u.slice(0, 4).map(function (x) {
        return { klic: D.den(x.kdy) + '|' + x.text, kod: radek('Posun fáze', esc(x.text)) };
      }), prazdno(minut ? 'Klidný týden' : 'Za tenhle týden nic',
                  'Žádný posun fáze. Zapsaný čas je výš ve sloupečcích.', 'vykaz'));
    }
  };

  // ============================================================
  // ZAKÁZKY
  // Ponk, tedy rozdělaná práce. Doplacené jdou do zásuvky, péče zůstává
  // na stole, ale potlačená.
  // ============================================================

  function polozkaZakazky(z) {
    var zd = D.zdravi(z);
    var pod = popisPrace(z);
    // Přetížení nese tvar police i text. Hloubka ani ohyb nesmí být
    // jediný kanál, viz přístupnost v docs/03-design.md.
    if (zd.pretizeno) pod += ', ' + D.hodiny(zd.hodin * 60) + ' z ' + zd.odhad + ' hodin';
    var tridy = 'item' +
      (z.faze === 7 || z.faze === 0 ? ' muted' : '') +
      (zd.pretizeno ? ' prohnuta' : '');
    return '<div class="' + tridy + '" data-go="zakazka" data-id="' + esc(z.id) + '">' +
      '<div><div class="txt">' + esc(z.cislo + ' ' + D.jmenoKlienta(z.klient)) + '</div>' +
      '<div class="sub">' + esc(pod) + '</div></div>' +
      // Cena se píše jen u toho, co na stole opravdu leží. Péče je
      // doplacená a poptávka ještě není zakázka, tam by číslo lhalo.
      (z.cena && z.faze < 6 ? '<span class="side txt tab">' + cislo(z.cena) + '</span>' : '') +
      '</div>';
  }

  O.zakazky = {
    kresli: function (el) {
      var zive = D.zive();
      var pece = D.vPeci();
      var soucet = zive.reduce(function (a, z) { return a + (z.cena || 0); }, 0);
      pisTise(el, 'soucet', cislo(soucet) + ' Kč');

      // Prázdno mluví řečí téhle obrazovky. Nahoře stojí Na stole, tak se
      // i tady leží na stole. Ponk je zavržené jméno appky z 01-koncept.md,
      // ne slovo, kterému má rozumět někdo mimo dílnu.
      seznam(p(el, 'seznam'), zive.concat(pece).map(function (z) {
        return { klic: z.id, kod: polozkaZakazky(z) };
      }), prazdno('Na stole nic neleží',
        'Založ první zakázku. Bez ní se nedá zapsat čas ani nic vyfakturovat.',
        'zakazky'));

      var archiv = D.archiv();
      var zasuvka = p(el, 'zasuvka');
      if (zasuvka) zasuvka.hidden = archiv.length === 0;
      pis(el, 'zasuvkaPopis', 'Zásuvka, ' +
        kusy(archiv.length, 'doplacená', 'doplacené', 'doplacených'));
      seznam(p(el, 'archiv'), archiv.map(function (z) {
        return {
          klic: z.id,
          kod: radek(esc(z.cislo + ' ' + z.nazev), cislo(z.cena),
                     ' data-go="zakazka" data-id="' + esc(z.id) + '"')
        };
      }));
    }
  };

  // ============================================================
  // DETAIL ZAKÁZKY
  // Karta práce. Co je spočítané, stojí u popisku, co se dá změnit,
  // stojí jako hodnota a jde přepsat rovnou tady.
  // ============================================================

  function zakazkaVDetailu() { return D.zakazka(argument()); }

  /** Fázový pásek. Dílky se přebarvují, ne přestavují: splněný dílek se
      pak rozsvítí přechodem z pohyb.css, tedy jako když se naplní komora,
      a při příchodu obrazovky se pásek zaplní zleva, o což se stará
      najezd(). Přestavěný pásek by obojí zahodil a fáze by přeskočila. */
  function kresliPasek(host, faze) {
    if (!host) return;
    if (host.childElementCount !== D.FAZE.length) {
      host.textContent = '';
      D.FAZE.forEach(function () { host.appendChild(document.createElement('i')); });
    }
    [].forEach.call(host.children, function (dilek, i) {
      var trida = i < faze ? 'done' : (i === faze ? 'now' : '');
      if (dilek.className !== trida) dilek.className = trida;
    });
  }

  function zaplacenoZa(id) {
    return D.db.platby.reduce(function (a, x) {
      return (x.zakazka === id && x.zaplaceno) ? a + x.castka : a;
    }, 0);
  }

  function seznamZakazky(z) {
    return D.db.checklisty.filter(function (c) { return c.id === z.checklist; })[0] || null;
  }

  function ulozPole(pole, hodnota) {
    var z = zakazkaVDetailu();
    if (!z) return;
    var id = z.id;
    D.zmen(function (d) {
      var x = d.zakazky.filter(function (y) { return y.id === id; })[0];
      if (!x) return;
      // Název je jediné pole, které nesmí zůstat prázdné: bez něj by
      // zakázka zmizela ze seznamu jako bezejmenný řádek.
      if (pole === 'nazev') x.nazev = hodnota.trim() || x.nazev;
      if (pole === 'cena') x.cena = zPole(hodnota);
      if (pole === 'odhad') x.odhad = zPole(hodnota);
      if (pole === 'termin') x.termin = hodnota || '';
      if (pole === 'krok') x.dalsiKrok = hodnota.trim();
    });
    Z.cvak('cedule');
    A().rekni('Uloženo');
  }

  /** Fáze a její historie. Na panel patří stav, ne log, takže se historie
      vysune do plochy spolu s posunem. Obojí je o tomtéž pásku. */
  function plochaFazi() {
    var z = zakazkaVDetailu();
    if (!z) return;
    var telo = A().plachta('Fáze zakázky ' + esc(z.cislo),
      '<div class="list tight" data-faze></div>' +
      '<div class="rule bleed mt4"></div>' +
      '<span class="lbl mt3">Jak dlouho kde ležela</span>' +
      '<div class="list tight" data-hist></div>');
    if (!telo) return;

    var volba = telo.querySelector('[data-faze]');
    volba.innerHTML = D.FAZE.map(function (f, i) {
      return radek(esc(velke(f)), i === z.faze ? 'teď' : '', ' data-i="' + i + '"');
    }).join('');

    var historie = telo.querySelector('[data-hist]');
    var hist = D.historieFazi(z);
    historie.innerHTML = hist.length
      ? hist.map(function (h) {
          return radek(esc(velke(h.faze)), esc(D.datum(h.kdy) + ', ' + D.dnu(h.dnu)));
        }).join('')
      : prazdno('Zatím nic', 'Historie se zapisuje při každém posunu fáze.',
                'zakazky');

    // Vysunutá deska nepřijede s hotovým obsahem. Řádky na ni dosednou po
    // sobě, jak jede ven, jako když se na vytaženou desku sesype štos.
    P.lamely(volba);
    P.lamely(historie);

    volba.addEventListener('click', function (e) {
      var r = e.target.closest('[data-i]');
      if (!r) return;
      var cil = Number(r.dataset.i);
      A().zavriPlochu();
      if (cil === z.faze) return;
      var nova = D.posunFazi(z.id, cil - z.faze);
      Z.cvak('kov');
      if (nova) A().rekni('Fáze ' + nova);
    });
  }

  /** Kontrolní seznam z Mozku. Odškrtává se, takže potřebuje místo,
      a to na kartě není. Na kartě zůstane počet, tedy stav. */
  function plochaSeznamu() {
    var z = zakazkaVDetailu();
    if (!z) return;
    var c = seznamZakazky(z);
    var telo = A().plachta(c ? esc(c.nazev) : 'Kontrolní seznam',
      '<div data-body></div>');
    if (!telo) return;
    var telo2 = telo.querySelector('[data-body]');

    function nakresli() {
      telo2.innerHTML = (c && c.polozky.length)
        ? c.polozky.map(function (x, i) {
            return '<div class="chk' + (x.done ? ' done' : '') + '" data-i="' + i + '">' +
              '<i class="box"></i><span>' + esc(x.text) + '</span></div>';
          }).join('')
        : prazdno('Žádný seznam', 'Pro tenhle typ práce zatím není co odškrtávat.',
                  'zakazky');
    }
    nakresli();
    // Položky dosednou po sobě, jak deska jede ven. Jen při otevření:
    // po odškrtnutí se hýbe rámeček, ne celý seznam.
    P.lamely(telo2);

    telo2.addEventListener('click', function (e) {
      var r = e.target.closest('[data-i]');
      if (!r || !c) return;
      var i = Number(r.dataset.i);
      D.odskrtni(c.id, i);
      Z.cvak('guma');
      nakresli();
      razitko(telo2.children[i]);
    });
  }

  /** Hodiny na tuhle zakázku. Dřív se odsud spouštěly stopky, ty jsou
      pryč. Cíl se tady nevybírá, je daný tím, na co se dívám. */
  function zapisNaZakazku() {
    var z = zakazkaVDetailu();
    if (!z) return;
    formularHodin({ zakazka: z.id, kategorie: 'zakázka' },
                  z.cislo + ' ' + (D.jmenoKlienta(z.klient) || z.nazev));
  }

  function smazZakazku() {
    var z = zakazkaVDetailu();
    if (!z) return;
    var id = z.id;
    var popis = z.cislo;
    var smazanoPlateb = 0;
    var odvazanoPlateb = 0;
    D.zmen(function (d) {
      d.zakazky = d.zakazky.filter(function (x) { return x.id !== id; });
      // Záznamy času se nemažou, jen se odvážou. Odpracovaná hodina se
      // stala, i když zakázka zmizela, a musí zůstat ve výkazu.
      d.zaznamy.forEach(function (c) { if (c.zakazka === id) c.zakazka = null; });

      // Platby se do téhle chvíle nechávaly ležet úplně, a byla to vada.
      // penize() prochází db.platby bez ptaní, jestli zakázka ještě
      // existuje, takže po smazané zakázce zůstaly faktury, které dál
      // plnily Panel. Poznalo se to na Davidově přístroji: hodiny 0,0
      // a K faktuře 0, protože zakázky i záznamy byly pryč, ale
      // Tento měsíc a Po lhůtě dál svítily z osiřelých plateb.
      //
      // Dělí se to podle toho, jestli se ta věc stala, stejnou zásadou
      // jako u hodin výš:
      //   ZAPLACENÁ faktura je fakt. Peníze přišly, i když zakázka
      //   zmizela, takže zůstává a jen se odváže.
      //   NEZAPLACENÁ je závazek, který se váže na práci. Když práce
      //   zmizí, zmizí i on, jinak by v Po lhůtě strašila pohledávka
      //   za něco, co v přístroji není, a nešla by odstranit: appka
      //   fakturu smazat neumí.
      d.platby = (d.platby || []).filter(function (p) {
        if (!p || p.zakazka !== id) return true;
        if (p.zaplaceno) { p.zakazka = null; odvazanoPlateb++; return true; }
        smazanoPlateb++;
        return false;
      });

      // Nabídky, sliby a zápisy se jen odvazují. Nabídka je historie
      // obchodu, slib se dal člověku a zápis je surová myšlenka.
      ['nabidky', 'sliby', 'zapisy'].forEach(function (druh) {
        if (!Array.isArray(d[druh])) return;
        d[druh].forEach(function (x) { if (x && x.zakazka === id) x.zakazka = null; });
      });
    });
    Z.cvak('mechanika');
    // Co se stalo s penězi, se říká nahlas. Tiché smazání faktury je
    // přesně ta věc, kterou člověk objeví až za měsíc na Cash.
    var veta = 'Zakázka ' + popis + ' smazána';
    if (smazanoPlateb) {
      veta += ', s ní ' + smazanoPlateb + ' ' +
        (smazanoPlateb === 1 ? 'nezaplacená faktura' :
         smazanoPlateb < 5 ? 'nezaplacené faktury' : 'nezaplacených faktur');
    }
    if (odvazanoPlateb) {
      veta += ', zaplacené zůstávají v Cash';
    }
    A().rekni(veta);
    A().zpet();
  }

  O.zakazka = {
    sestav: function (el) {
      el.addEventListener('change', function (e) {
        var x = e.target.closest('[data-pole]');
        if (x) ulozPole(x.dataset.pole, x.value);
      });
      // Datum v řádku seznamu nemá ikonu kalendáře, na to tam není místo.
      // Otvírá ho celé pole, což je stejně to, kam prst míří.
      el.addEventListener('click', function (e) {
        var d = e.target.closest('input[type="date"]');
        if (d && d.showPicker) { try { d.showPicker(); } catch (chyba) {} }
      });
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        var akce = b.dataset.akce;
        if (akce === 'faze') plochaFazi();
        if (akce === 'checklist') plochaSeznamu();
        if (akce === 'hodiny') zapisNaZakazku();
        if (akce === 'smaz') smazZakazku();
      });
    },

    kresli: function (el) {
      var z = zakazkaVDetailu();
      var telo = p(el, 'telo');
      var chybi = p(el, 'chybi');
      if (telo) telo.hidden = !z;
      if (chybi) chybi.hidden = !!z;
      if (!z) { pis(el, 'hlavicka', 'Zakázka'); return; }

      var zd = D.zdravi(z);

      pis(el, 'hlavicka', 'Zakázka ' + z.cislo + ', ' + D.jmenoKlienta(z.klient));
      vloz(el, 'nazev', z.nazev);
      // Kolikátá fáze to je, ukazuje pásek vedle. Popisek nese jméno.
      pis(el, 'faze', velke(D.FAZE[z.faze]));
      kresliPasek(p(el, 'pasek'), z.faze);

      pis(el, 'zaplacenoLbl', 'Zaplaceno ' + cislo(zaplacenoZa(z.id)));
      vloz(el, 'cena', z.cena ? cislo(z.cena) : '');
      pis(el, 'terminLbl', z.termin ? 'Termín, ' + D.zbyva(z.termin) : 'Termín, není');
      vloz(el, 'termin', z.termin || '');
      pis(el, 'hodinyLbl', 'Hodiny, ' + D.hodiny(zd.hodin * 60) + ' z');
      vloz(el, 'odhad', z.odhad ? String(z.odhad) : '');
      // U pevné ceny je zajímavá skutečná sazba, tedy cena dělená
      // odpracovanými hodinami. Klesá s každou hodinou a je to jediné
      // číslo, které řekne, jestli byla cena spočítaná dobře.
      // U hodinovky je sazba domluvená a nemění se.
      pis(el, 'sazbaLbl', z.cenaTyp === 'pevná' ? 'Skutečná sazba' : 'Sazba');
      // Skutečná sazba klesá s každou zapsanou hodinou, takže se přestaví
      // jen ta část zápisu, která se opravdu změnila.
      pisTise(el, 'sazba', z.cenaTyp === 'pevná'
        ? cislo(zd.sazba) + ' Kč/h' + (zd.podSazbou ? ', pod sazbou' : '')
        : cislo(D.db.nastaveni.sazba) + ' Kč/h, hodinově');

      var c = seznamZakazky(z);
      pis(el, 'seznam', c
        ? 'Seznam ' + c.polozky.filter(function (x) { return x.done; }).length +
          ' z ' + c.polozky.length
        : 'Seznam není');

      vloz(el, 'krok', z.dalsiKrok || '');

      // Krytka se při každém vstupu sklopí zpátky. Otevřená krytka je
      // rozdělaný úkon, ne stav zakázky.
      var krytka = el.querySelector('.krytka');
      if (krytka) krytka.classList.remove('odklopena');
    }
  };

  // ============================================================
  // NOVÁ ZAKÁZKA
  // Formulář, který zakázku opravdu založí. Klient se najde podle jména,
  // nebo se založí nový, aby se kvůli první zakázce nemuselo nikam chodit.
  // ============================================================

  var TYPY = ['Web', 'Automatizace', 'Agent', 'Audit', 'Školení'];

  function hintKlienta(el) {
    var pole = el.querySelector('[data-pole="klient"]');
    var v = (pole ? pole.value : '').trim().toLowerCase();
    var pocet = D.db.klienti.length;
    var zna = D.db.klienti.some(function (k) { return k.jmeno.toLowerCase() === v; });
    if (!v) {
      pis(el, 'klientHint', pocet
        ? 'Vybrat ze známých, ' + kusy(pocet, 'klient', 'klienti', 'klientů')
        : 'Zatím žádný klient, založí se nový');
      return;
    }
    pis(el, 'klientHint', zna ? 'Známý klient' : 'Nový klient, založí se');
  }

  function najdiKlienta(jmeno) {
    var q = jmeno.trim().toLowerCase();
    var k = D.db.klienti.filter(function (x) { return x.jmeno.toLowerCase() === q; })[0];
    if (k) return k.id;
    return D.zmen(function (d) {
      var id = 'k' + Date.now().toString(36);
      d.klienti.push({
        id: id, jmeno: jmeno.trim(), ico: '', kontakt: '', odkud: 'ručně',
        mesto: '', poznamka: '', prvni: D.den(D.dnes())
      });
      return id;
    });
  }

  function zalozZakazku(el) {
    function pole(n) { return el.querySelector('[data-pole="' + n + '"]'); }
    var klient = pole('klient');
    var nazev = pole('nazev');
    if (!klient.value.trim()) { odmitni(klient, 'Bez klienta to nejde'); return; }
    if (!nazev.value.trim()) { odmitni(nazev, 'Napiš, co to je'); return; }

    var id = D.novaZakazka({
      klient: najdiKlienta(klient.value),
      nazev: nazev.value.trim(),
      typ: p(el, 'typ').textContent.trim(),
      cenaTyp: p(el, 'cenaTyp').textContent.trim(),
      cena: zPole(pole('cena').value),
      odhad: zPole(pole('odhad').value),
      termin: pole('termin').value || ''
    });

    el.querySelectorAll('[data-pole]').forEach(function (x) { x.value = ''; });
    // Nová zakázka je to, na čem se bude dělat, takže se rovnou stane
    // cílem zápisu. Jinak by první hodiny šly na tu předchozí.
    rucniCil = { zakazka: id, kategorie: 'zakázka' };
    Z.cvak('cedule');
    A().rekni('Zakázka ' + D.zakazka(id).cislo + ' založena');
    A().jdi('zakazka', id);
  }

  O.nova = {
    sestav: function (el) {
      // Vyplněný formulář ve fragmentu je návrhová pravda pro galerii.
      // V appce se otevírá prázdný, jinak by jedno ťuknutí založilo
      // zakázku pro cizího klienta.
      el.querySelectorAll('[data-pole]').forEach(function (x) { x.value = ''; });

      el.addEventListener('input', function (e) {
        if (e.target.closest('[data-pole="klient"]')) hintKlienta(el);
      });

      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        var akce = b.dataset.akce;
        if (akce === 'zaloz') { zalozZakazku(el); return; }
        if (akce === 'typ') {
          A().vyber('Typ práce', TYPY.map(function (t) { return { nadpis: t }; }),
            function (v) { pis(el, 'typ', v.nadpis); Z.cvak('kov'); });
          return;
        }
        if (akce === 'cenaTyp') {
          // Dva stavy, tak se přehazují jako páčka, ne vybírají ze seznamu.
          var ted = p(el, 'cenaTyp').textContent.trim();
          pis(el, 'cenaTyp', ted === 'pevná' ? 'hodinová' : 'pevná');
          Z.cvak('kov');
          return;
        }
        if (akce === 'klient') {
          if (!D.db.klienti.length) { A().rekni('Zatím tu není žádný klient'); return; }
          A().vyber('Klient', D.db.klienti.map(function (k) {
            return { nadpis: esc(k.jmeno), pod: esc(k.mesto || ''), jmeno: k.jmeno };
          }), function (v) {
            el.querySelector('[data-pole="klient"]').value = v.jmeno;
            hintKlienta(el);
          });
        }
      });
    },

    kresli: function (el) {
      hintKlienta(el);
    }
  };

  // ============================================================
  // VÝKAZ
  // Zápis hodin a rozpis za měsíc. Zápis je nahoře, protože je to úkon,
  // kvůli kterému se sem chodí; rozpis pod ním je kontrola, že to sedí.
  // ============================================================

  var mesicPosun = 0;

  function mesicVykazu() {
    var d0 = D.dnes();
    return new Date(d0.getFullYear(), d0.getMonth() + mesicPosun, 1);
  }

  function mesicuOd(datum) {
    var d0 = D.dnes();
    return (datum.getFullYear() - d0.getFullYear()) * 12 + (datum.getMonth() - d0.getMonth());
  }

  function zapisZVykazu(el) {
    var pole = el.querySelector('[data-pole="hodiny"]');
    var denPole = el.querySelector('[data-pole="den"]');
    if (!pole) return;
    var minut = minutyZPole(pole);
    if (!minut) return;

    var denZapisu = (denPole && denPole.value) || D.den(D.dnes());
    if (D.zDne(denZapisu) > D.dnes()) {
      odmitni(denPole, 'Zítřek se ještě nestal');
      return;
    }

    // Zápis do jiného měsíce, než který je na obrazovce, by se ztratil
    // pod rukama. Výkaz proto přeskočí na měsíc, do kterého hodiny padly.
    mesicPosun = Math.min(0, mesicuOd(D.zDne(denZapisu)));

    var c = cilZapisu();
    D.pridejZaznam(c.zakazka, minut, c.kategorie, '', denZapisu);
    pole.value = '';
    pole.blur();
    Z.cvak('cedule');
    A().rekni('Zapsáno ' + D.hodiny(minut) + ' h, ' + popisCile(c));
  }

  O.vykaz = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        var akce = b.dataset.akce;
        if (akce === 'mesic-zpet' || akce === 'mesic-vpred') {
          if (akce === 'mesic-vpred' && mesicPosun >= 0) {
            odmitni(b, 'Tenhle měsíc ještě neskončil');
            return;
          }
          mesicPosun += akce === 'mesic-vpred' ? 1 : -1;
          Z.cvak('tik');
          A().prekresli();
          P.najezd(el);
          return;
        }
        if (akce === 'druh') { prehodDruh(); return; }
        if (akce === 'naco') { vyberCil(el); return; }
        if (akce === 'zapis') { zapisZVykazu(el); return; }
      });

      // Enter z klávesnice zapisuje. Cesta prstem k tlačítku je zbytečná,
      // když je klávesnice pod ním.
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && e.target.closest('[data-pole="hodiny"]')) {
          e.preventDefault();
          zapisZVykazu(el);
        }
      });
    },

    kresli: function (el) {
      var m = mesicVykazu();
      var pristi = new Date(m.getFullYear(), m.getMonth() + 1, 1);
      var vse = D.minutyMesice(m);
      var placene = D.minutyPlacene(m, pristi);

      pis(el, 'mesic', D.MESICE_1[m.getMonth()] +
        (m.getFullYear() === D.dnes().getFullYear() ? '' : ' ' + m.getFullYear()));
      // Součty výkazu. Zapsaná hodina zvedne dva ze čtyř, tak dosedne jen
      // to, co se opravdu změnilo, a zbytek stojí.
      pisCislo(el, 'hodin', D.hodiny(vse));
      pisCislo(el, 'fakturace', D.hodiny(placene));
      pisCislo(el, 'rezie', D.hodiny(vse - placene));
      pisCislo(el, 'koruny', cislo(placene / 60 * D.db.nastaveni.sazba));

      // Zápis. Cíl je předvyplněný, den taky, takže zbývá napsat číslo.
      var c = cilZapisu();
      pis(el, 'druh', c.kategorie === 'zakázka' ? 'Zakázka' : velke(c.kategorie));
      pis(el, 'cil', cilDlouze(c));
      var denPole = el.querySelector('[data-pole="den"]');
      if (denPole && denPole !== document.activeElement && !denPole.value) {
        denPole.value = D.den(D.dnes());
      }

      var zaznamy = D.db.zaznamy.filter(function (x) {
        return D.stejnyMesic(D.zDne(x.den), m);
      }).sort(function (a, b) {
        if (a.den === b.den) return (b.zacatek || 0) - (a.zacatek || 0);
        return a.den < b.den ? 1 : -1;
      });

      // Výpis dnů. Klíč je záznam sám, takže se zapsaná hodina do výpisu
      // zasune shora, na své místo podle dne, a zbytek měsíce stojí.
      seznam(p(el, 'rozpis'), zaznamy.map(function (x) {
        var z = x.zakazka ? D.zakazka(x.zakazka) : null;
        var text = D.datumKratce(x.den) + ' ' +
          (z ? D.jmenoKlienta(z.klient) : velke(x.kategorie));
        if (z && !x.fakturovatelne) text += ', ' + x.kategorie;
        return { klic: x.id, kod: radek(esc(text), D.hodiny(x.minuty)) };
      }), prazdno('Za tenhle měsíc nic',
                  'Hodiny se zapisují nahoře, nejlíp večer toho dne, kdy vznikly.',
                  'vykaz'));
    }
  };
})();
