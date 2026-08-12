/* ============================================================
   Etalon, Report, tedy co kdo udělal za období.

   Návrh je v docs/15-rozdelovnik-reporty-github.md, oddíl 2, datový
   model týmu v docs/14-tym.md.

   Nic se tady nepočítá. Období dá Etalon.data.obdobi(), souhrn nad
   přístrojem dá Etalon.data.report(od, do, kdo), činnost z GitHubu dá
   window.Etalon.zvenku.tym(). Tenhle soubor z toho jen skládá text
   a kreslí. Stejný vzor jako 70-terminy.js: když se změní pravidlo,
   mění se v datech, ne tady.

   Čtyři věci, na kterých obrazovka stojí:

   1. Období jsou tři možnosti, ne kalendář. Kalendář znamená dvě
      obrazovky a rozhodování, tohle je jedno ťuknutí. Člověk jsou dvě
      možnosti, já a všichni, výchozí je já, protože otázka zní, co jsem
      udělal, ne co dělá tým.
   2. Hodiny a commity stojí vedle sebe, protože to je ta zajímavá
      dvojice. Hodina bez výstupu i commit bez hodiny jsou obojí
      podezřelé a poznat se to dá jedině tak, že jsou obě čísla naráz
      vidět. Když se rozejdou, jedna rytá věta to pojmenuje jménem.
   3. Commity jsou za JINÉ období než hodiny. Práce v Actions sbírá
      posledních zhruba třicet dní, kdežto report je za týden nebo za
      měsíc, a nedá se to sesadit: soubor nese součet za člověka, ne
      commity po dnech. Proto to u čísla i v textu stojí napsané. Tvrdit,
      že je to za totéž období, by byla lež o cizí práci.
   4. Výstup je text, ne obrázek. Text se dá opravit, než se odešle, a do
      schránky jde přesně to, co je vidět na displeji. Appka ho nikdy
      neodesílá sama, ten zámek platí dál.

   Prázdný stav je hlavní stav. Appka se otevírá prázdná a většina
   období v ní nic nemá, takže report nad prázdnem musí říct, že se nic
   nestalo, ne ukázat tabulku nul. Přepínač období přitom zůstane, aby
   se dalo jedním ťuknutím podívat jinam.

   Chybějící /tym.json není chyba. Bez něj se sloupec s commity nekreslí
   a report je jen z přístroje, tedy přesně to, co appka umí i v letadle.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  // Pohyb a zvuk jsou volitelné vrstvy, plochý režim je smí celé vypnout.
  // Bez nich má obrazovka fungovat celá, jen tiše a bez dojezdu. Náhrady
  // proto končí ve stejném stavu jako pohyb, jen okamžitě.
  var P = window.Etalon.pohyb || {
    cislo: function (el, text) { if (el) el.textContent = text; },
    lamely: function () {},
    zamitni: function () {},
    bezPohybu: function () { return true; }
  };
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // Rám se skládá až za moduly, takže se hledá při každém použití.
  function A() { return window.Etalon.app || null; }
  function rekni(text) { var a = A(); if (a) a.rekni(text); }

  /** Činnost z GitHubu. Čtenář bydlí v app.js, který se skládá až za
      moduly, takže se na něj nesmí sáhnout dřív než při kreslení. Když
      tam ještě není, je to totéž jako chybějící soubor: prázdno. */
  function tym() {
    var z = window.Etalon.zvenku;
    if (z && typeof z.tym === 'function') return z.tym();
    return { kdy: '', dnu: 0, lide: [], pr: [], issues: [] };
  }

  // ============================================================
  // NÁŘADÍ
  // ============================================================

  function q(el, klic) { return el ? el.querySelector('[data-p="' + klic + '"]') : null; }

  /** Zápis textu jen tehdy, když se opravdu liší. Kresli() běží při každé
      změně dat a zbytečný zápis by shodil výběr textu pod prstem. */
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

  /** Číslo bez směru, tedy stav, u kterého nahoru a dolů nic neznamená.
      Změněný kus dosedne shora jako číslice na vodoměru. Hodiny ani
      commity nerostou a neklesají, ty se přepnutím období vymění za
      jiné, takže by šipka nahoru nebo dolů tvrdila něco, co se nestalo. */
  function pisTise(el, klic, text) {
    var x = q(el, klic);
    if (x) P.cislo(x, text);
    return x;
  }

  function kusy(n, jedna, dve, pet) {
    if (n === 1) return jedna;
    if (n >= 2 && n <= 4) return dve;
    return pet;
  }

  /** Den i s rokem. Report se dělá i za loňský měsíc a "7. srpna" bez
      roku by u něj tvrdilo něco jiného, než co se počítalo. */
  function denRok(s) {
    if (!s) return '';
    return D.datum(s) + ' ' + D.zDne(s).getFullYear();
  }

  /** Od a do jednou větou. Rok se píše jednou a měsíc taky, když je
      stejný: "1. až 7. srpna 2026" se čte líp než dvakrát celé datum.
      Prázdná hranice znamená bez hranice, tak se to i napíše. */
  function rozsahDnu(od, do_) {
    if (!od && !do_) return 'celá historie přístroje';
    if (!od) return 'do ' + denRok(do_);
    if (!do_) return 'od ' + denRok(od);
    if (od === do_) return denRok(od);
    var a = D.zDne(od), b = D.zDne(do_);
    if (a.getFullYear() !== b.getFullYear()) return denRok(od) + ' až ' + denRok(do_);
    if (a.getMonth() === b.getMonth()) return a.getDate() + '. až ' + denRok(do_);
    return D.datum(od) + ' až ' + denRok(do_);
  }

  /** Kus práce jedním řádkem: číslo, název a v závorce klient. Sedne na
      zakázku i na posun fáze, protože obojí nese stejná tři pole. Řádek
      bez zakázky nemá číslo ani klienta a zůstane z něj jen název. */
  function popisKusu(x) {
    var s = ((x.cislo ? x.cislo + ' ' : '') + (x.nazev || '')).trim();
    if (x.klient) s += ' (' + x.klient + ')';
    return s;
  }

  // ============================================================
  // STAV OBRAZOVKY
  //
  // Volba období a člověka leží na obrazovce, ne v datech. Je to otázka,
  // na kterou se člověk ptá teď, ne nastavení přístroje, a uložená volba
  // by příště odpovídala na něco, na co se nikdo neptal.
  // ============================================================

  var OBDOBI = ['tyden', 'mesic', 'odFaktury'];
  var KDO = ['ja', 'vsichni'];

  function volba(el, rada, moznosti) {
    var x = el.dataset[rada];
    if (moznosti.indexOf(x) < 0) {
      x = moznosti[0];
      el.dataset[rada] = x;
    }
    return x;
  }

  /** Vybraná volba dostane plnou tuš a tečku pod sebou. Přepínač se
      nepřestavuje z kódu, jen se na něm přehazuje značka: přepsat ho
      naslepo by shodilo zaostření z klávesnice zrovna na té volbě,
      kterou právě někdo zmáčkl. */
  function znacka(el, rada, vybrane) {
    var vse = el.querySelectorAll('[data-akce="' + rada + '"]');
    [].forEach.call(vse, function (x) {
      var on = x.dataset.id === vybrane;
      if (x.classList.contains('on') !== on) x.classList.toggle('on', on);
      var stav = on ? 'true' : 'false';
      if (x.getAttribute('aria-pressed') !== stav) x.setAttribute('aria-pressed', stav);
    });
  }

  // ============================================================
  // HODINY PROTI COMMITŮM
  //
  // Jedna řádka na člověka: kolik zapsal hodin za období a kolik má
  // commitů na GitHubu. Sesadit se to dá jen přes nepovinné pole gh
  // v nastaveni.lide, viz docs/15. Kdo gh nemá, v téhle části prostě
  // nefiguruje a není to chyba.
  //
  // Počítá se JEN když soubor zvenku doopravdy je. Bez něj by to byl
  // sloupec nul vedle hodin, a k tomu report() jednou za člověka navíc,
  // tedy práce za nic.
  // ============================================================

  function dvojice(ob, kdoId, t) {
    if (!t.lide.length) return [];

    var podleGh = {};
    t.lide.forEach(function (x) {
      if (x.gh) podleGh[x.gh.toLowerCase()] = x;
    });

    // Soubor zvenku sice je, ale nikdo z lidí v přístroji nemá gh, takže
    // se ta dvě čísla nemají jak potkat. Bez téhle zkratky by se kvůli
    // tomu pustil report() jednou za člověka navíc, a to za nic.
    var sedi = D.lide().some(function (c) {
      return !!(c && c.gh && podleGh[String(c.gh).toLowerCase()]);
    });
    if (!sedi) return [];

    var out = [];
    D.lide().forEach(function (c) {
      if (!c) return;
      // Filtr Já je jeden člověk, filtr Všichni jsou všichni ze seznamu.
      if (kdoId && c.id !== kdoId) return;
      var g = (c.gh && podleGh[String(c.gh).toLowerCase()]) || null;
      var minut = D.report(ob.od, ob.do, c.id).minut;
      // Kdo za období nemá ani hodinu a na GitHubu vůbec nefiguruje,
      // do srovnání nepatří: prázdná řádka nic neříká.
      if (!minut && !g) return;
      out.push({
        jm: c.jm,
        minut: minut,
        // gh říká, jestli se ten člověk vůbec dá s GitHubem sesadit.
        // Bez něj nula commitů neznamená, že nic neudělal, jen že se to
        // nedá zjistit, a nesmí se z toho nic vyvozovat.
        gh: !!g,
        commitu: g ? g.commitu : 0,
        pr: g ? g.pr : 0
      });
    });
    return out;
  }

  /** Věta o tom, že se hodiny a commity rozešly. Kreslí se jen tehdy,
      když se opravdu rozešly: věta, která pokaždé říká, že je všechno
      v pořádku, se přestane číst. Mluví se jen o lidech, kteří gh mají,
      protože u ostatních není nula commitů zpráva, ale neznalost. */
  function podezrele(dv) {
    var bezHodin = [], bezCommitu = [];
    dv.forEach(function (x) {
      if (!x.gh) return;
      if (x.commitu && !x.minut) bezHodin.push(x.jm);
      if (x.minut && !x.commitu) bezCommitu.push(x.jm);
    });
    var veta = [];
    if (bezHodin.length) veta.push('Commity bez hodin: ' + bezHodin.join(', ') + '.');
    if (bezCommitu.length) veta.push('Hodiny bez commitu: ' + bezCommitu.join(', ') + '.');
    return veta.join(' ');
  }

  // ============================================================
  // TEXT
  //
  // To hlavní, co obrazovka vyrábí. Skládá se z pevných vět a z čísel,
  // která spočítal data.js, takže stejný přístroj a stejné období dají
  // vždycky stejný text. Oddíl, ve kterém nic není, se nepíše: nadpis
  // s prázdnem pod sebou je šum, ne informace.
  // ============================================================

  function oddilHodiny(r) {
    var radky = ['', 'HODINY'];
    if (!r.minut) {
      radky.push('Za období není zapsaná ani hodina.');
      return radky;
    }
    var veta = 'Celkem ' + D.hodiny(r.minut) + ' h';
    if (r.minutPlacenych !== r.minut) {
      veta += ', z toho ' + D.hodiny(r.minutPlacenych) + ' h k fakturaci';
    }
    if (r.minutRezie) veta += ', režie ' + D.hodiny(r.minutRezie) + ' h';
    radky.push(veta + '.');
    r.zakazky.forEach(function (z) {
      radky.push('  ' + popisKusu(z) + ', ' + D.hodiny(z.minut) + ' h');
    });
    return radky;
  }

  function oddilGithub(dv, t) {
    var sGh = dv.filter(function (x) { return x.gh; });
    if (!sGh.length) return [];

    // Období commitů se do nadpisu píše proto, že NENÍ stejné jako období
    // reportu. Bez toho by řádka tvrdila, že se devět commitů stalo za
    // minulý týden, a to nikdo neví.
    var radky = ['', t.dnu
      ? 'HODINY ZA OBDOBÍ PROTI COMMITŮM ZA ' + D.dnu(t.dnu).toUpperCase()
      : 'HODINY ZA OBDOBÍ PROTI COMMITŮM NA GITHUBU'];

    sGh.forEach(function (x) {
      var h = x.minut ? D.hodiny(x.minut) + ' h' : 'bez hodin';
      var c = x.commitu
        ? x.commitu + ' ' + kusy(x.commitu, 'commit', 'commity', 'commitů')
        : 'bez commitu';
      radky.push('  ' + x.jm + ', ' + h + ' a ' + c);
    });

    // Pull requesty jsou stav, ne období: kolik jich právě teď leží
    // otevřených. Proto jen počet a na jednom řádku, ne seznam nadpisů.
    // Cizí text z GitHubu se do reportu, který jde klientovi, nepřepisuje.
    var otevrene = sGh.filter(function (x) { return x.pr; });
    if (otevrene.length) {
      radky.push('  Otevřené pull requesty: ' + otevrene.map(function (x) {
        return x.jm + ' ' + x.pr;
      }).join(', ') + '.');
    }
    if (t.kdy) radky.push('  Snímek z GitHubu z ' + denRok(t.kdy) + '.');
    return radky;
  }

  function oddilFaze(r) {
    if (!r.faze.length) return [];
    var radky = ['', 'POSUNY FÁZÍ'];
    r.faze.forEach(function (f) {
      // První řádek historie není posun, je to založení zakázky, a v
      // reportu je to jiná zpráva než že se něco pohnulo.
      radky.push('  ' + D.datumKratce(f.kdy) + ' ' + popisKusu(f) + ', ' +
        (f.zalozeno ? 'založeno' : f.faze));
    });
    return radky;
  }

  function oddilSliby(r) {
    if (!r.sliby.length) return [];
    var radky = ['', 'SPLNĚNÉ SLIBY'];
    r.sliby.forEach(function (s) {
      var radek = '  ' + D.datumKratce(s.kdy) + ' ' + (s.text || 'Slib');
      if (s.komu) radek += ', ' + s.komu;
      // Starý slib den splnění nenese, tak je ten den jen termín.
      // Vydávat termín za den splnění by byla lež o vlastní práci.
      if (s.odhad) radek += ', den podle termínu';
      radky.push(radek);
    });
    return radky;
  }

  function oddilFaktury(r) {
    if (!r.faktury.length) return [];
    var radky = ['', 'VYSTAVENÉ FAKTURY'];
    r.faktury.forEach(function (f) {
      var radek = '  ' + D.datumKratce(f.vystaveno) + ' ' +
        (f.cislo || 'bez čísla') + ', ' + D.cislo(f.castka) + ' Kč';
      if (f.druh) radek += ', ' + f.druh;
      if (f.nazev) radek += ', ' + f.nazev + (f.klient ? ' (' + f.klient + ')' : '');
      radky.push(radek);
    });
    radky.push('  Celkem ' + D.cislo(r.fakturovano) + ' Kč.');
    return radky;
  }

  function textReportu(ob, r, dv, t) {
    var radky = [
      'Report, ' + ob.nazev.toLowerCase(),
      rozsahDnu(r.od, r.do) + ', ' + (r.jmeno || 'všichni')
    ];
    radky = radky
      .concat(oddilHodiny(r))
      .concat(oddilGithub(dv, t))
      .concat(oddilFaze(r))
      .concat(oddilSliby(r))
      .concat(oddilFaktury(r));
    return radky.join('\n');
  }

  /** Věta pro období, ve kterém se nic nestalo. Období se v ní jmenuje
      dny, ne názvem: "od poslední faktury" se do věty nedá vsadit tak,
      aby to byla čeština, a den je stejně to, na co se člověk ptá. */
  function vetaPrazdna(r, kdoId) {
    return 'V období ' + rozsahDnu(r.od, r.do) + ' není zapsaná ani hodina, ' +
      'žádný posun fáze, splněný slib ani vystavená faktura.' +
      (kdoId
        ? ' Zkus delší období, nebo přepni na všechny.'
        : ' Zkus delší období, nebo zapiš hodiny v Timesheetu.');
  }

  // ============================================================
  // SCHRÁNKA
  //
  // Jediný úkon celé obrazovky a jediné místo, kde text opouští appku.
  // Odchází do schránky téhle jedné hlavy, ne na síť. Odeslat ho musí
  // člověk sám, a to je celý ten zámek: ven odsud nevede cesta.
  // ============================================================

  /** Náhrada pro prostředí, kde schránka přes rozhraní nejde. Průchod
      i galerie běží přes file://, kde ji Chromium zamyká, a stará pole
      výběrem projdou pořád. Když neprojde ani to, řekne se to nahlas:
      tvářit se, že text ve schránce je, je horší než přiznat, že není. */
  function nouzovka(text) {
    try {
      var pole = document.createElement('textarea');
      pole.value = text;
      pole.setAttribute('readonly', '');
      pole.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0';
      document.body.appendChild(pole);
      pole.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(pole);
      return ok;
    } catch (e) {
      return false;
    }
  }

  function doSchranky(text, hotovo) {
    if (!text) { hotovo(false); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () { hotovo(true); },
        function () { hotovo(nouzovka(text)); }
      );
      return;
    }
    hotovo(nouzovka(text));
  }

  /** Cuknutí, kterým se potvrdí zkopírování. Je to západka: dosedne přes
      klidovou polohu a vrátí se. Třídu si nasazuje modul, takže si ji
      musí i sundat, jinak by na tlačítku zůstala ležet a druhé cvaknutí
      by se nespustilo. */
  function cvakni(x) {
    if (!x || P.bezPohybu()) return;
    x.classList.remove('cvaklo');
    void x.offsetWidth;
    x.classList.add('cvaklo');
    setTimeout(function () { x.classList.remove('cvaklo'); }, 240);
  }

  /** Prvek, ze kterého se kopírovalo, potvrdí úkon sám: schránka je
      neviditelná a bez odpovědi na místě doteku by ruka nevěděla, jestli
      se něco stalo. Když to nešlo, zavrtí místo cuknutí hlavou, protože
      to je v celé appce znamení nemožného úkonu. */
  function zkopiruj(x, text) {
    Z.cvak('guma');
    doSchranky(text, function (ok) {
      if (!ok) {
        P.zamitni(x);
        rekni('Do schránky to nešlo, vyber text prstem');
        return;
      }
      cvakni(x);
      // Připomínka, ne oslava. Zkopírováno neznamená odesláno a appka
      // to za nikoho neudělá.
      rekni('Report ve schránce, odesíláš ty');
    });
  }

  // ============================================================
  // POHYB
  //
  // Jediná věc, kterou si CSS samo nespustí: přehození listu, když se
  // přepne období nebo člověk. Pouští se z doteku, ne z kreslení.
  // Kresli() běží při každé změně dat a text se přitom nemění, takže by
  // pás jinak přeskakoval pokaždé, když se v appce zapíše hodina.
  // ============================================================

  /** Nájezd po lamelách se nasazuje na PÁS, ne na text v něm: lamely()
      rozhýbe děti té plochy, na kterou se nasadí, a text sám žádné děti
      nemá. Kdyby se dal na něj, nestalo by se nic a nikdo by si toho
      nevšiml, protože je to jen pohyb. */
  function prehodList(pas, text, predtim) {
    if (!pas || !text || text.textContent === predtim) return;
    P.lamely(pas);
  }

  function prepni(el, rada, id) {
    // Co se nemění, se nehýbe. Druhé ťuknutí do zapnuté volby nesmí
    // přehodit list ani cvaknout: nic se nestalo.
    if (!id || el.dataset[rada] === id) return;
    el.dataset[rada] = id;

    var pas = el.querySelector('.pas');
    var text = q(el, 'text');
    var predtim = text ? text.textContent : '';
    // Nový report se čte odshora. Bez tohohle zůstane pás odrolovaný
    // tam, kde končil ten předchozí, a začátek je schovaný nad hranou.
    if (pas) pas.scrollTop = 0;

    Z.cvak('tik');
    var a = A();
    if (a) a.prekresli();
    prehodList(pas, q(el, 'text'), predtim);
  }

  // ============================================================
  // OBRAZOVKA
  // ============================================================

  O.report = {

    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var t = e.target.closest('[data-akce]');
        if (!t) return;
        var akce = t.dataset.akce;
        if (akce === 'obdobi' || akce === 'kdo') { prepni(el, akce, t.dataset.id); return; }
        if (akce === 'kopiruj') {
          // Text se bere z displeje, ne ze skládání znovu. Do schránky
          // pak jde přesně to, co je vidět. Druhé skládání by mohlo
          // vydat něco jiného a nikdo by si toho nevšiml.
          var text = q(el, 'text');
          zkopiruj(t, text ? text.textContent : '');
        }
      });

      // Přepínač je rytina, ne tlačítko, takže si obsluhu klávesnice musí
      // nasadit sám. Na PC se chodí tabulátorem a volba, na kterou se dá
      // dojít, ale nedá se zmáčknout, je horší než žádná.
      el.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
        var t = e.target && e.target.closest
          ? e.target.closest('[data-akce="obdobi"], [data-akce="kdo"]') : null;
        if (!t) return;
        // Mezerník by jinak odrolil plochu pod prstem.
        e.preventDefault();
        prepni(el, t.dataset.akce, t.dataset.id);
      });
    },

    kresli: function (el) {
      var jakeObdobi = volba(el, 'obdobi', OBDOBI);
      var jakyKdo = volba(el, 'kdo', KDO);
      znacka(el, 'obdobi', jakeObdobi);
      znacka(el, 'kdo', jakyKdo);

      // Přepínač, který nic nepřepíná, je šum, viz docs/14-tym.md.
      // U jednoho člověka v přístroji nemá filtr co dělit.
      var lidi = D.lide().length;
      var rada = el.querySelector('[data-rada="kdo"]');
      if (rada) rada.hidden = lidi < 2;

      var ob = D.obdobi(jakeObdobi);
      var kdoId = (jakyKdo === 'ja' && lidi > 1) ? D.ja() : '';
      var r = D.report(ob.od, ob.do, kdoId);
      var t = tym();
      var dv = dvojice(ob, kdoId, t);

      var commitu = dv.reduce(function (a, x) { return a + x.commitu; }, 0);

      pis(el, 'nazev', ob.nazev);

      // Prázdno je stav, ne chyba. Commity ho ale ruší: když v přístroji
      // není ani hodina a na GitHubu přitom něco je, tak se něco stalo
      // a je to zrovna ten případ, kvůli kterému ta dvě čísla stojí vedle
      // sebe. Zamlčet ho větou "nic se nestalo" by bylo to nejhorší.
      var nic = r.prazdny && !commitu;
      ukaz(el, 'telo', !nic);
      ukaz(el, 'prazdno', nic);

      if (nic) {
        pis(el, 'prazdnoVeta', vetaPrazdna(r, kdoId));
        return;
      }

      pisTise(el, 'hodiny', D.hodiny(r.minut));
      // Řádek bez zakázky se do počtu zakázek nepočítá: režie a hodiny
      // mimo zakázku mají v rozpadu vlastní řádek, ale zakázka to není.
      var kolikZakazek = r.zakazky.filter(function (z) { return !!z.id; }).length;
      pis(el, 'hodinyPod', kolikZakazek
        ? 'hodin, ' + kolikZakazek + ' ' + kusy(kolikZakazek, 'zakázka', 'zakázky', 'zakázek')
        : 'hodin');

      // Bez souboru zvenku se sloupec s commity nekreslí. Nula by tvrdila,
      // že se nic nenacommitovalo, kdežto pravda je, že se to neví.
      ukaz(el, 'git', dv.some(function (x) { return x.gh; }));
      pisTise(el, 'commity', D.cislo(commitu));
      var slovo = kusy(commitu, 'commit', 'commity', 'commitů');
      pis(el, 'commityPod', t.dnu ? slovo + ', ' + D.dnu(t.dnu) : slovo);

      // Který den a který člověk se na displej zvlášť nepíše: stojí to na
      // prvních dvou řádcích textu hned pod linkou. Do textu to patří,
      // protože ten se posílá sám, na displej podruhé ne.
      var veta = podezrele(dv);
      ukaz(el, 'podezrele', !!veta);
      pis(el, 'podezrele', veta);

      pis(el, 'text', textReportu(ob, r, dv, t));
    }
  };
})();
