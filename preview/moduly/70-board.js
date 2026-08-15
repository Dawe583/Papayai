/* ============================================================
   Etalon, rozdělovník. Obrazovka Board, oddíl 1 v docs/15.

   Tabulka, kdo co dělá. Řádek je kus práce, sloupec je člověk,
   v průsečíku stojí stav. Nová data pro to nevznikají: skládá se to
   z rozdělané zakázky a nesplněného slibu, tedy z toho, co majitele
   má už podle docs/14-tym.md. Počítá to Etalon.data.rozdelovnik(),
   tenhle soubor kreslí a obsluhuje dvě gesta.

   TO NEJDŮLEŽITĚJŠÍ, CO O TÉHLE OBRAZOVCE MUSÍ BÝT VIDĚT: tabulka se
   plní z dat, která leží v tomhle přístroji, ne v týmu. Max u sebe
   uvidí svoje zakázky, ne Davidovy, protože appka nemá server a mít ho
   nemá. Ta věta stojí v prázdném stavu obrazovky, kde ji čte ten, kdo
   tabulku vidí poprvé; trvalý odstavec nad plnou tabulkou bral desce
   vzduch (backlog 7, polish). Jediná část, která opravdu společná je,
   je činnost z GitHubu, a ta se kreslí zvlášť a pod vlastním popiskem.

   Stav nese doutnavka před názvem práce a slovo v průsečíku, obojí
   naráz: hoří pulzuje, dělá se svítí plně, čeká žhne matně, řádek bez
   majitele má kontrolku zhasnutou. Jas sám informaci nést nesmí,
   proto slovo zůstává. Volič osob je zapuštěný segmentový volič,
   stejný vzor .volic jako v Reportu.

   DVĚ GESTA, ŽÁDNÝ FORMULÁŘ:

     ťuknutí do prázdného průsečíku   práce spadne tomu sloupci
     ťuknutí do obsazeného průsečíku  výběr, kdo to dělá, i s nikým
     podržení obsazeného průsečíku    práce se posune dál

   Prázdný průsečík se držet nedá schválně. Držení posouvá práci a práce
   je vlastnost řádku, ne sloupce, takže tu má být jediná úchytka: ta
   buňka, ve které stav opravdu stojí. Zamáčknutí, které skončí nic,
   je horší než gesto, které se nespustí.

   POSUN DÁL je u každého druhu něco jiného, protože stav je odvozený,
   ne uložený. Zakázka se posune o fázi (posunFazi), slib se odškrtne
   (splnSlib) a tím z rozdělovníku odejde. U zakázky s termínem na dnešek
   zůstane stav hoří i po posunu, protože termín přebíjí fázi, viz
   stavZakazky() v data.js. Není to vada, jen se posunulo to, co se
   posunout dá, a řekne se to nahlas.

   Klávesnicí se posouvá v detailu zakázky, ne odsud: dlouhý stisk
   klávesnice nemá. Proto je jméno práce tlačítko a vede do detailu.

   Kresli() se smí spustit kolikrát chce a musí skončit vždycky stejně.
   Obsah se proto skládá do řetězce a zapisuje se, jen když se změnil.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  // Pohyb a zvuk jsou volitelné vrstvy. V sestavení jsou vždycky, ale
  // obrazovka se o ně nesmí opřít: bez nich musí stav naskočit, ne
  // zmizet. Náhrady proto končí ve stejném stavu, jen okamžitě.
  var P = window.Etalon.pohyb || {
    zamitni: function () {},
    lamely: function () {},
    zmena: function (el, t) { if (el) el.textContent = t; },
    bezPohybu: function () { return true; }
  };
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // Rám se skládá až za moduly, takže se hledá při každém použití.
  function A() { return window.Etalon.app; }

  function rekni(text) { var a = A(); if (a) a.rekni(text); }

  /** Překreslení bez zápisu do dat. Přepnutí sloupce nic neukládá, je to
      poloha oka, ne stav přístroje, takže se o něm posluchači zmen()
      nedozvědí a obrazovku musí požádat sama. */
  function projev() { var a = A(); if (a) a.prekresli(); }

  // ============================================================
  // NÁŘADÍ
  // ============================================================

  function p(el, klic) { return el.querySelector('[data-p="' + klic + '"]'); }

  function pis(el, klic, text) {
    var x = p(el, klic);
    if (x && x.textContent !== text) x.textContent = text;
    return x;
  }

  /** Zapíše obsah, jen když se opravdu změnil. Kresli() běží při každé
      změně dat a přepisování DOM naslepo by shodilo stisk pod prstem. */
  function slozeni(el, kod) {
    if (!el || el.dataset.slozeno === kod) return el;
    el.innerHTML = kod;
    el.dataset.slozeno = kod;
    return el;
  }

  /** Co se má rozjet, až obrazovka dosedne, ne při každém překreslení.
      Rám kreslí a příchod obrazovky pouští hned za kreslením, takže se
      v kresli() o něm ještě neví. Fronta mikroúloh doběhne na konci téhož
      kroku, tedy už po příchodu a ještě před vykreslením snímku: třída
      příchodu v tu chvíli na ploše leží a nic mezitím neproblikne. */
  function priPrichodu(el, co) {
    if (!window.Promise) return;
    Promise.resolve().then(function () {
      var plocha = el.querySelector('.stage') || el;
      if (plocha.classList.contains('najezd')) co();
    });
  }

  /** Do značek nesmí nic syrového. Jména lidí i názvy zakázek se píšou
      rukou a majitel se navíc může jmenovat po značce, kterou by
      prohlížeč vzal vážně. */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function kusy(n, jedna, dve, pet) {
    if (n === 1) return jedna;
    if (n >= 2 && n <= 4) return dve;
    return pet;
  }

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

  // ============================================================
  // SLOUPCE
  //
  // Sloupec je člověk a k lidem patří ještě jeden na práci bez majitele.
  // Kreslí se vždycky, i prázdný: prázdno je platný stav, ne chyba, a bez
  // toho sloupce by se práce nedala odebrat zpátky nikomu.
  //
  // STROP SLOUPCŮ. Naměřeno v sestavené appce, ne odhadnuto:
  //   plocha nad 900 body       620 bodů, tabulce z toho zbyde 604
  //   nejširší popisek v appce   77 bodů  (Proposals v nabídce, 77,4)
  //   jméno práce, nejmíň       120 bodů
  //   mezera mezi sloupci        14 bodů
  // 120 + 5 * (77 + 14) = 575, tedy pět sloupců se vejde a šestý ne.
  // Kdo má lidí víc, dostane i na desce jeden sloupec naráz a přepínač
  // zůstane: tabulka, ve které se popisky dotýkají, je horší než tabulka
  // po částech. Nic v kódu nesmí předpokládat, že jsou lidi tři.
  // ============================================================

  var STROP_SLOUPCU = 5;

  // Který sloupec je vidět na úzké ploše. Není to nastavení přístroje,
  // je to způsob, jakým se na tabulku zrovna koukám, tak se neukládá:
  // obrazovka se otevírá na tom, kdo u přístroje sedí.
  var vidim = null;

  function jmenoSloupce(s) {
    // Sloupec bez majitele se v hlavičce a v přepínači jmenuje krátce.
    // Nepřiřazeno je jedenáct znaků verzálkami, tedy přes devadesát bodů,
    // a to je nad naměřenou mezí sloupce.
    return s.id ? s.jm : 'Nikdo';
  }

  function dlouheJmeno(s) { return s.id ? s.jm : 'Nepřiřazeno'; }

  function sloupce(r) {
    return r.lide.concat([r.nepriradeno]);
  }

  /** Do kterého sloupce ten řádek patří. Musí to počítat stejně jako
      rozdelovnik() v data.js: práce člověka, který už v seznamu není,
      spadne mezi nepřiřazenou, aby ji bylo vidět. Kdyby se to tady
      počítalo jen porovnáním kdo a id sloupce, zmizela by z tabulky
      docela. */
  function kamPatri(radek, sl) {
    var kam = '';
    sl.forEach(function (s) { if (s.id && s.id === radek.kdo) kam = s.id; });
    return kam;
  }

  // ============================================================
  // TABULKA
  // ============================================================

  /** Podřádek k jménu práce. Mrtvý odkaz po smazaném člověku se dopisuje
      sem, protože ve sloupci nepřiřazeno by se tvářil jako práce, kterou
      nikdo nikdy neměl. */
  function podRadek(radek, patri) {
    var casti = [radek.popis];
    if (radek.kdo && !patri) casti.push('zbylo po ' + radek.jmeno);
    return casti.filter(function (x) { return !!x; }).join(', ');
  }

  /** Jas doutnavky před názvem práce. Stejné čtyři stavy jako slovo
      v průsečíku: hoří pulzuje (základní .lamp), dělá se svítí plně,
      čeká žhne matně a práce bez majitele má kontrolku zhasnutou.
      Slovo vedle zůstává vždycky, jas sám informaci nenese. */
  function doutnavka(radek, patri) {
    var jas = patri
      ? ({ hori: '', dela: ' plna', ceka: ' matna' })[radek.stav] || ' matna'
      : ' off';
    return '<i class="lamp' + jas + '" aria-hidden="true"></i>';
  }

  function bunka(radek, s, patri, nazvy) {
    var ma = s.id === patri;
    var stav = ma ? (nazvy[radek.stav] || '') : '';
    var popis = radek.nazev + ', ' + dlouheJmeno(s) + ', ' +
      (ma ? stav : 'volné');
    return '<button class="bunka' + (s.id === vidim ? ' on' : '') +
      (ma ? ' ' + radek.stav : ' nic') + '" type="button"' +
      ' data-akce="cil" data-druh="' + esc(radek.druh === 'slib' ? 'sliby' : 'zakazky') + '"' +
      ' data-id="' + esc(radek.id) + '" data-kdo="' + esc(s.id) + '"' +
      (ma ? ' data-ma="ano"' : '') +
      ' aria-label="' + esc(popis) + '">' +
      // Prázdný průsečík drží tečku. Je to znamení, že tu místo je,
      // ne že se v něm něco děje, takže je v nejsvětlejší tuši a lehkost
      // jí dělá velikost znaku, ne vyblednutí.
      (ma ? esc(stav) : '&middot;') + '</button>';
  }

  function radek(x, sl, nazvy) {
    var patri = kamPatri(x, sl);
    var pod = podRadek(x, patri);
    // Kam řádek vede, ví data.js. Slib detail nemá, tak se jde do seznamu
    // slibů a nepředává se nic.
    var cil = ' data-go="' + esc(x.kam) + '"' +
      (x.arg ? ' data-id="' + esc(x.arg) + '"' : '');
    var jm = (x.cislo ? x.cislo + ' ' : '') + x.nazev;
    return '<div class="radek">' +
      '<button class="co" type="button"' + cil + '>' +
      doutnavka(x, patri) +
      '<span class="texty">' +
      '<span class="txt">' + esc(jm) + '</span>' +
      (pod ? '<span class="sub">' + esc(pod) + '</span>' : '') +
      '</span>' +
      '</button>' +
      sl.map(function (s) { return bunka(x, s, patri, nazvy); }).join('') +
      '</div>';
  }

  function hlava(sl) {
    return '<div class="hlava"><span class="lbl prace">Práce</span>' +
      sl.map(function (s) {
        return '<span class="lbl kdo' + (s.id === vidim ? ' on' : '') +
          '" aria-label="' + esc(dlouheJmeno(s)) + '">' +
          esc(jmenoSloupce(s)) + '</span>';
      }).join('') + '</div>';
  }

  function tabulka(r, sl) {
    if (!r.kolik) {
      // Prázdno je hlavní stav, protože appka se otevírá prázdná.
      // Musí říct, odkud se práce bere, a nabídnout první krok: ručně
      // se do rozdělovníku nepíše, tak by rada "přidej řádek" lhala.
      // Sem patří i věta o tom, čí data to jsou: čte ji ten, kdo
      // tabulku vidí poprvé, a plné desce nebere vzduch.
      return prazdno('Není co dělit',
        'Rozdělovník se plní sám z rozdělaných zakázek a z nesplněných ' +
        'slibů, ručně se do něj nezapisuje. Plní se z toho, co leží ' +
        'v tomhle přístroji: Max u sebe uvidí svoje zakázky, ne tvoje. ' +
        'Až nějaká práce bude, objeví se tu řádky.', 'board') +
        '<div class="center mt3">' +
        '<button class="pill solid" data-go="nova">Nová zakázka</button></div>';
    }
    return '<div class="mrizka" style="--sloupcu:' + sl.length + '">' +
      hlava(sl) +
      r.radky.map(function (x) { return radek(x, sl, r.nazvyStavu); }).join('') +
      '</div>';
  }

  /** Volič sloupce. Zapuštěný segmentový volič nad tabulkou (vzor
      .volic v etalon.css), kreslí se jen tehdy, když je co přepínat.
      Nad prázdnou appkou se proto nekreslí vůbec. Na desce ho schová
      CSS, tam je vidět celá tabulka.

      Poloha se do značek nepíše, přehazuje se až třídou a jezdcem, aby
      přepnutí nesmazalo tlačítko, které se právě stisklo, a nespadlo
      z něj zaostření klávesnice. */
  function prepinac(r, sl) {
    if (!r.kolik) return '';
    return '<i class="jezdec" aria-hidden="true"></i>' +
      sl.map(function (s) {
        return '<button class="seg" type="button" data-akce="kdo"' +
          ' data-kdo="' + esc(s.id) + '"' +
          ' aria-label="' + esc(dlouheJmeno(s)) + '">' +
          esc(jmenoSloupce(s)) + '</button>';
      }).join('');
  }

  function poloha(el) {
    var host = p(el, 'kdo');
    if (!host) return;
    var vse = host.querySelectorAll('[data-kdo]');
    var kde = 0;
    [].forEach.call(vse, function (b, i) {
      var on = b.dataset.kdo === vidim;
      if (on) kde = i;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    // Geometrie drážky pro jezdce: kolik segmentů a pod kterým stojí.
    host.style.setProperty('--segu', String(vse.length));
    host.style.setProperty('--seg', String(kde));
  }

  // ============================================================
  // SPOLEČNÁ ČÁST, TEDY ČINNOST Z GITHUBU
  //
  // Tohle je jediné místo na obrazovce, které je pro celý tým stejné,
  // a proto stojí pod vlastním popiskem a pod vlastní linkou. Data jdou
  // z window.Etalon.zvenku.tym(), tedy ze statického souboru, který
  // venku skládá práce v Actions. Chybějící soubor není chyba, jen se
  // ta část nekreslí, a to je dnes běžný stav.
  //
  // Nic se odsud nikam neposílá a nic se neukládá. Text zvenku je cizí
  // text: app.js ho už umyl a ostrouhal, tady projde ještě přes esc(),
  // protože se skládá do značek.
  //
  // JEDNO PRAVIDLO NA CELÝ tym.json, TOTÉŽ, KTERÉ MÁ REPORT:
  //
  //   Řádek je účet z GitHubu, ne člověk. Účet se pojmenuje jménem
  //   člověka, když se najde přes nepovinné pole gh v nastaveni.lide,
  //   a jinak se ukáže pod svým holým přihlašovacím jménem. Nikdo
  //   z toho souboru nevypadne jen proto, že se ho nepodařilo spárovat.
  //
  // Platí to proto, že je to táž zásada jako u jmenoCloveka() v data.js:
  // neznámé id se ukáže tak, jak stojí v datech, protože mrtvý odkaz
  // musí být vidět. Zamlčený účet by znamenal ztracenou práci, která se
  // opravdu stala, a hlavně by z jednoho souboru vycházely dva různé
  // týmy, tady jeden a v Reportu druhý. Spárovat účet se dnes navíc nedá
  // odnikud z appky, viz poslední oddíl docs/15, takže by přísnější
  // pravidlo umlčelo celou tuhle část obrazovky.
  //
  // Hodiny se tady nekreslí vůbec, takže se z účtu bez člověka nedá nic
  // vyvodit ani omylem. V Reportu, kde hodiny vedle commitů stojí, je to
  // ošetřené zvlášť: nula hodin u cizího účtu není zpráva o jeho práci,
  // ale o tomhle přístroji.
  // ============================================================

  function tymZvenku() {
    var z = window.Etalon && window.Etalon.zvenku;
    if (!z || typeof z.tym !== 'function') return null;
    var t = z.tym();
    return (t && t.lide && t.lide.length) ? t : null;
  }

  function spolecne() {
    var t = tymZvenku();
    if (!t) return '';
    var radky = t.lide.map(function (c) {
      var clo = D.clovekPodleGh(c.gh);
      var jm = clo ? clo.jm : c.gh;
      var pocet = c.commitu || 0;
      return '<div class="row"><span class="k">' + esc(jm) +
        (c.vetev ? ', ' + esc(c.vetev) : '') + '</span>' +
        '<span class="v tab">' + pocet + ' ' +
        kusy(pocet, 'commit', 'commity', 'commitů') + '</span></div>';
    }).join('');
    var kdy = t.kdy ? ', sebráno ' + D.datum(t.kdy) : '';
    // Linka tady není přetažená přes celou plochu jako nad tabulkou:
    // na desce leží tenhle oddíl v úzkém sloupci a přetažení by ho
    // useklo o kus dřív, než končí poslední sloupec tabulky.
    //
    // Pruh je zároveň vstup na celou obrazovku GitHub: tady je jen
    // jméno, větev a počet, celý přístroj (týdny, repozitáře, fronty)
    // je jedno ťuknutí odsud, viz 72-github.js.
    return '<div class="rule mt4"></div>' +
      '<span class="lbl mt3">Společné, z GitHubu' + esc(kdy) + '</span>' +
      '<div class="list tight mt2" data-go="github">' + radky + '</div>' +
      '<span class="lbl mt2">Tahle část je pro celý tým stejná, ' +
      'na rozdíl od tabulky nad ní</span>';
  }

  // ============================================================
  // ÚKONY
  // ============================================================

  /** Přiřazení do sloupce. Prázdný průsečík je cíl, ťuknutí do něj práci
      přesune. Prázdné kdo je poctivá volba, ne chyba: znamená nikomu. */
  function prirad(b) {
    var kdo = b.dataset.kdo || '';
    var zmenene = D.prirad(b.dataset.druh, b.dataset.id, kdo);
    if (!zmenene) { P.zamitni(b); Z.cvak('chyba'); rekni('Tohle se přiřadit nedá'); return; }
    Z.cvak('kov');
    rekni(kdo ? 'Má to ' + D.jmenoCloveka(kdo) : 'Bez majitele');
  }

  /** Obsazený průsečík je úchytka práce, ne cíl. Ťuknutím se otevře
      výběr, protože jedině z něj vede cesta ke komukoli, i k nikomu,
      a to i tehdy, když se sloupec nikoho zrovna nevejde na displej. */
  function zeptejSeKdo(b) {
    var a = A();
    if (!a) return;
    var druh = b.dataset.druh;
    var id = b.dataset.id;
    var ted = b.dataset.kdo || '';
    var volby = D.lide().map(function (c) {
      return {
        nadpis: c.jm,
        pod: c.id === ted ? 'dělá to teď' : (c.id === D.ja() ? 'to jsem já' : ''),
        kdo: c.id
      };
    });
    volby.push({ nadpis: 'Nikomu', pod: 'práce zůstane nepřiřazená', kdo: '' });
    a.vyber('Kdo to dělá', volby, function (v) {
      if (v.kdo === ted) return;
      D.prirad(druh, id, v.kdo);
      Z.cvak('kov');
      rekni(v.kdo ? 'Má to ' + D.jmenoCloveka(v.kdo) : 'Bez majitele');
    });
  }

  /** Posun dál. Zakázka o fázi, slib do splněných. Obojí se dá vzít
      zpátky, zakázka v detailu a slib odškrtnutím v Slibech, takže je
      to posun, ne nevratný úkon. */
  function posunDal(b) {
    if (b.dataset.druh === 'sliby') {
      D.splnSlib(b.dataset.id);
      Z.cvak('cedule');
      rekni('Splněno');
      return;
    }
    var faze = D.posunFazi(b.dataset.id, 1);
    if (!faze) { P.zamitni(b); Z.cvak('chyba'); rekni('Dál už to nejde'); return; }
    Z.cvak('mechanika');
    rekni('Posunuto na ' + faze);
  }

  // ============================================================
  // DLOUHÝ STISK
  //
  // Obsluhuje se delegací, protože tabulka se překresluje při každé
  // změně dat a vázat gesto na každou buňku zvlášť by znamenalo vázat
  // ho pokaždé znovu. Třídy jsou ze slovníku v pohyb.css, tedy drzi
  // a cvaklo, ne vlastní animace.
  //
  // Práh je stejných 420 ms jako u medailonu a u nabídky, aby mělo
  // držení v celé appce jednu délku. Tah držení ruší: prst, který se
  // rozjel, chce rolovat, a to není dlouhý stisk.
  // ============================================================

  var DRZENI = 420;
  var POSUN_ZRUSI = 10;

  function navazDrzeni(host) {
    var casovac = null;
    var drzena = null;
    var drzeno = false;
    var x0 = 0;
    var y0 = 0;

    function pust(cvaklo) {
      clearTimeout(casovac);
      var co = drzena;
      drzena = null;
      if (!co) return;
      co.classList.remove('drzi');
      if (!cvaklo || P.bezPohybu()) return;
      co.classList.remove('cvaklo');
      void co.offsetWidth;
      co.classList.add('cvaklo');
      setTimeout(function () { co.classList.remove('cvaklo'); }, 240);
    }

    host.addEventListener('pointerdown', function (e) {
      // Nový stisk vždycky zruší minulý. Když se tabulka překreslila
      // ještě pod prstem, kliknutí za podržením nemusí vůbec přijít
      // a příznak by jinak zůstal viset a snědl první opravdové ťuknutí.
      drzeno = false;
      pust(false);
      if (e.button > 0) return;
      // Držet se dá jen průsečík, ve kterém stav opravdu stojí. Prázdný
      // se drží nadarmo, tak se nezamáčkne ani nespustí.
      var b = e.target.closest('.bunka[data-ma]');
      if (!b) return;
      drzena = b;
      x0 = e.clientX;
      y0 = e.clientY;
      b.style.setProperty('--t-drzeni', DRZENI + 'ms');
      b.classList.add('drzi');
      casovac = setTimeout(function () {
        var cil = drzena;
        drzeno = true;
        pust(true);
        if (cil) posunDal(cil);
      }, DRZENI);
    });

    host.addEventListener('pointermove', function (e) {
      if (!drzena) return;
      if (Math.abs(e.clientX - x0) > POSUN_ZRUSI ||
          Math.abs(e.clientY - y0) > POSUN_ZRUSI) pust(false);
    }, { passive: true });

    host.addEventListener('pointerup', function () { pust(false); });
    host.addEventListener('pointercancel', function () { pust(false); });

    // Podržení končí puštěním a to prohlížeč pošle ještě jako kliknutí.
    // Kdyby prošlo dál, otevřelo by výběr nad prací, která se právě
    // posunula.
    host.addEventListener('click', function (e) {
      if (!drzeno) return;
      drzeno = false;
      e.preventDefault();
      e.stopPropagation();
    }, true);

    // Podržení na dotykovém displeji jinak vyvolá systémovou nabídku.
    host.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  // ============================================================
  // OBRAZOVKA
  // ============================================================

  O.board = {

    sestav: function (el) {
      var host = p(el, 'tabulka');
      if (host) navazDrzeni(host);

      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        if (b.dataset.akce === 'kdo') {
          vidim = b.dataset.kdo || '';
          Z.cvak('kov');
          projev();
          return;
        }
        if (b.dataset.akce !== 'cil') return;
        if (b.dataset.ma) zeptejSeKdo(b);
        else prirad(b);
      });
    },

    kresli: function (el) {
      var r = D.rozdelovnik();
      var sl = sloupce(r);

      // Kdo je vidět na úzké ploše. Uložená volba platí, jen když
      // takový sloupec pořád existuje: člověk se dá v Nastavení
      // přejmenovat i odebrat a tabulka po něm nesmí zůstat prázdná.
      var znamy = false;
      sl.forEach(function (s) { if (s.id === vidim) znamy = true; });
      if (!znamy) vidim = r.ja;

      // Jeden sloupec naráz i na desce, když se lidí vejde míň, než jich
      // je. Rozhoduje se tady, protože počet lidí zná modul, ne CSS.
      var obrazovka = el.querySelector('.s-board');
      if (obrazovka) obrazovka.classList.toggle('jeden', sl.length > STROP_SLOUPCU);

      // Změněný kus čísla dosedne jako číslice na vodoměru, nezměněné
      // číslo se nehne. Mikropopisek pod ním říká, čeho je to počet
      // a čí sloupec je vidět; na desce s celou tabulkou schová CSS
      // druhou půlku, tam by lhala.
      var poc = p(el, 'pocet');
      if (poc) P.zmena(poc, String(r.kolik));
      pis(el, 'pocetPod', kusy(r.kolik, 'práce', 'práce', 'prací'));
      // Jméno se neskloňuje: "u Davida" by u jména psaného rukou
      // vyžadovalo pád, který appka neumí poctivě utvořit.
      var uKoho = '';
      if (r.kolik) {
        sl.forEach(function (s) {
          if (s.id === vidim) uKoho = s.id ? ', sloupec ' + s.jm : ', bez majitele';
        });
      }
      pis(el, 'pocetKdo', uKoho);
      slozeni(p(el, 'kdo'), prepinac(r, sl));
      poloha(el);
      slozeni(p(el, 'tabulka'), tabulka(r, sl));
      // Návod je jeden řádek mikropopisku, ne odstavec: gesta se čtou
      // jednou a pak už jen leží.
      slozeni(p(el, 'napoveda'), r.kolik
        ? 'Ťuknutím přiřadíš, podržením posuneš dál'
        : '');
      slozeni(p(el, 'spolecne'), spolecne());

      // Mřížka dosedne po řádcích, ale jen při vstupu na obrazovku.
      // Při aktualizaci se hýbe průsečík, kterého se úkon týkal, ne
      // celá tabulka. Prázdná deska nemá mřížku a nehýbe se nic.
      priPrichodu(el, function () {
        P.lamely(el.querySelector('[data-p="tabulka"] .mrizka'));
      });
    }
  };
})();
