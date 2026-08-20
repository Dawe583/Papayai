/* ============================================================
   Etalon, GitHub, tedy co sběr v Actions posbírá.

   Položka 4 z docs/16-backlog.md, datový tvar závazně v tym/README.md
   a tym/schema.json. Nic se tady nepočítá podruhé: soubor čte čtečka
   v app.js (oddíl ČINNOST Z GITHUBU) a tenhle soubor z výsledku jen
   kreslí. Data jdou vždycky přes window.Etalon.zvenku.tym(), které
   vrací objekt se všemi klíči, klidně prázdný.

   Čtyři věci, které se nesmí splést (tym/README.md, oddíl "Co musí
   obrazovka vědět, aby nelhala"):

   1. Řádky (pridano/ubrano) u člověka a u repozitáře jsou JEN z výchozí
      větve; u pr[] a sloucene[] jsou naopak z celého pull requestu,
      tedy i z větve. Dvě různá čísla pod stejným jménem, každé na svém
      objektu, nikdy se nesčítají ani nestaví vedle sebe bez dovětku.
   2. Nula může být stav, ne výsledek. repa[].stav má tři významy:
      ok je poctivé prázdno, bezStatistiky znamená, že GitHub řádky
      teprve počítá (commity a PR přitom platí a nuly řádků se NIKDY
      nevypíšou jako čísla), chybi znamená, že se na repozitář
      nedosáhlo a nedá se říct nic.
   3. Týden začíná NEDĚLÍ, tak ho dává GitHub. Kořenové tydny[] a
      lide[].tydny mají zaručeně stejný počet a pořadí týdnů, takže se
      řady kreslí ve svislém zákrytu bez párování.
   4. Součty sedí, ledaže něco useklo o strop: useknuté číslo se rovná
      přesně stropu a rovnost součtů se pak nikde netvrdí.

   A pravidla 5 až 7 z téhož oddílu: (5) období souboru není období
   reportu a stojí napsané u čísel (okno v hlavě z od + dnu + vzniklo);
   (6) stropy jdou po polích, drží je čtečka; (7) souboru není počet
   různých souborů, týž soubor ve dvou PR se počítá dvakrát.

   Hero je vždy a jedině součet kořenových tydny[].commitu, nikdy
   repa[]: přístroj si nesmí protiřečit se sloupci pod heroem. Řada
   tichých čísel je z repa[] a rytá věta ve fragmentu hned pod ní
   říká, že jsou to čísla za celé repozitáře.

   Pohybová disciplína: na jedné ploše jen jedna spouštěcí třída
   (najezd NEBO lamely). Přepnutí Commity/Řádky volá P.lamely a mění
   jen style.height po dílech, nikdy nepřestavuje innerHTML celé
   plochy; přestavba je jen při jiném počtu sloupců, vzor
   kresliSloupce() z 60-vyhled.js. Společná stupnice sekce Po lidech se
   přepočítává při každém přepnutí režimu i při každé změně dat,
   s ochranou proti dělení nulou.

   Stupnice, díly i prázdno počítá sdílené nářadí z 05-graf.js: strop
   jde po 95. percentil zaokrouhlený na hezké číslo, díl se píše
   v PROCENTECH pásu, prázdný týden kreslí stopu a hodnota nad stropem
   useknutou hlavu. Výšku pásu drží jedině CSS přes --pas, takže tady
   žádná konstanta v bodech není. Dvě jich tu stály, VYSKA 48 a
   VYSKA_LIDE 32, a obě jen proto, aby ručně seděly s <style> ve
   fragmentu; taková rovnice mezi dvěma soubory se dřív nebo později
   rozejde a flex ji tiše dorovná.

   Prázdný stav je hlavní stav: bez souboru značka modulu a věta,
   žádné nuly a žádná tabulka.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  // Pohyb a zvuk jsou volitelné vrstvy sestavení, obrazovka se o ně
  // nesmí opřít. Náhrady končí ve stejném stavu jako pohyb, jen hned.
  var P = window.Etalon.pohyb || {
    odometr: function (el, text) { if (el) el.textContent = text; },
    cislo: function (el, text) { if (el) el.textContent = text; },
    lamely: function () {},
    bezPohybu: function () { return true; }
  };
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // Rám se skládá až za moduly, takže se hledá při každém použití.
  function A() { return window.Etalon.app || null; }

  // Sdílené nářadí grafů. Hledá se při použití, ne teď: pořadí modulů
  // drží build.py podle jména souboru a obrazovka se o něj nemá opírat.
  function G() { return window.Etalon.graf; }

  /** Činnost z GitHubu. Čtečka bydlí v app.js, který se skládá až za
      moduly, takže se na ni nesmí sáhnout dřív než při kreslení. Když
      tam ještě není, je to totéž jako chybějící soubor: prázdno. */
  function tym() {
    var z = window.Etalon.zvenku;
    if (z && typeof z.tym === 'function') return z.tym();
    return { kdy: '', od: '', dnu: 0, repa: [], lide: [], tydny: [],
      pr: [], sloucene: [], issues: [] };
  }

  // ============================================================
  // NÁŘADÍ
  // ============================================================

  function q(el, klic) { return el ? el.querySelector('[data-p="' + klic + '"]') : null; }

  /** Zápis textu jen tehdy, když se opravdu liší. Kresli() běží při
      každé změně dat a zbytečný zápis by rozhýbal, co se hýbat nemá. */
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

  /** Tiché číslo: dosedne shora jako číslice na vodoměru, bez směru.
      Počty z GitHubu nerostou a neklesají, vyměňují se za jiné. */
  function pisTise(el, klic, text) {
    var x = q(el, klic);
    if (x) P.cislo(x, text);
    return x;
  }

  /** Hlavní číslo odometrem. Jmenuje se pis*, aby psane_sloty()
      v build.py poznalo, že do slotu píše modul, a ukázka z galerie
      nepronikla do appky. */
  function pisOdometrem(el, klic, text) {
    var x = q(el, klic);
    if (x) P.odometr(x, text);
    return x;
  }

  /** Složení seznamu jedním zápisem, jen když se opravdu změnil.
      Jmenuje se seznam, aby psane_sloty() v build.py poznalo psaný
      slot, stejný vzor jako v 60-vyhled.js. */
  function seznam(host, kod) {
    if (!host) return;
    if (host.dataset.slozeno === kod) return;
    host.innerHTML = kod;
    host.dataset.slozeno = kod;
  }

  /** Cizí text se do značek nesmí dostat syrový. Čtečka ho už umyla
      a ostrouhala, tady projde ještě přes esc(), protože se skládá
      do innerHTML. */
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

  /** Účet se pojmenuje jménem člověka, když se najde přes gh
      v nastaveni.lide, jinak se ukáže pod holým přihlašovacím
      jménem. Totéž pravidlo jako Board a Report: nikdo ze souboru
      nevypadne jen proto, že se ho nepodařilo spárovat. */
  function jmeno(gh) {
    var c = gh ? D.clovekPodleGh(gh) : null;
    return c ? c.jm : (gh || '');
  }

  /** Výčet repozitářů do věty: "a/b", "a/b a c/d", "a/b, c/d a e/f". */
  function vycet(pole) {
    if (pole.length < 2) return pole.join('');
    return pole.slice(0, -1).join(', ') + ' a ' + pole[pole.length - 1];
  }

  // ============================================================
  // MŮJ ROK: SNÍMEK Z GITHUBU
  //
  // Druhý zdroj obrazovky, docela jiný než tym.json. Ten je za tým
  // a za okno souboru z Actions, tenhle je za jednoho člověka a za
  // rok, a stáhl si ho ten člověk sám přes obrazovku Připojení.
  //
  // Data leží v db.github, plní je preview/gh.js. Uložená data se
  // čtou stejně nedůvěřivě jako soubor zvenku: mezi zápisem a
  // čtením je localStorage, záloha z ruky a migrace, takže se tvar
  // ověřuje znovu. Odvozená čísla (série, aktivní dny, nejsilnější
  // den) se schválně NEUKLÁDAJÍ a počítají se tady z pole pocty:
  // dvě uložená čísla o téže věci si dřív nebo později začnou
  // protiřečit.
  // ============================================================

  // Rozměry mřížky. Nejsou tady, jsou v 05-graf.js (MRIZKA), protože
  // je čte i preview/grafy.css a čísla o jedné věci nemají bydlet na
  // třech místech. Jednotka viewBoxu se od téhle chvíle ROVNÁ BODU:
  // SVG dostane width a height v atributech a grafy.css mu zakáže
  // roztahovat se na sto procent plochy.
  //
  // PROČ. Změřeno na sestavené appce playwrightem: při width: 100 %
  // vyšla buňka na telefonu (402) na 4,36 bodu a v dráze ČELA (1440)
  // na 6,65, tedy o polovinu větší, protože se viewBox 712 široký
  // vynásobil podílem plochy. Uživatel chtěl mřížku jako na GitHubu
  // a tam má buňka pořád stejných jedenáct bodů.
  var MR = (window.Etalon.graf && window.Etalon.graf.MRIZKA) || {};
  var MRIZKA_ROZTEC = MR.roztec || 14;   // rozteč sloupců i řádků, v bodech
  var MRIZKA_BUNKA = MR.bunka || 11;     // hrana buňky, zbytek je mezera
  var MRIZKA_RADIUS = MR.radius || 2;    // zaoblení buňky
  var MRIZKA_VLEVO = MR.vlevo || 26;     // pruh na popisky dnů
  var MRIZKA_NAHORE = MR.nahore || 20;   // pruh na popisky měsíců
  // Šířka číslice a tečky v popisku měsíce, při písmu z MRIZKA.popisek.
  // Odhad ze sazby, ne z měření jednotlivého znaku: popisek se podle
  // něj jen posouvá doleva, aby nevypadl za pravý okraj.
  var MRIZKA_CIFRA = 5;
  var MRIZKA_TECKA = 2.6;
  // Nejvíc týdnů, které se do mřížky vejdou. Kolik se jich doopravdy
  // nakreslí, řekne délka pocty[]: napevno 53 nechalo při kratší řadě
  // roztaženou mřížku na celý rok, tedy 73 % šířky bílých.
  var MRIZKA_MAX = 53;

  // Měsíce arabsky. Římská zkratka je na čtyři znaky (VIII) a čte se
  // pomaleji než číslo, přitom celý zbytek appky píše datum číslicemi.
  var MESICE_CIS = ['1.', '2.', '3.', '4.', '5.', '6.',
    '7.', '8.', '9.', '10.', '11.', '12.'];

  // Kolik nenulových dnů musí být, aby měly kvantily co dělit. Pod
  // tímhle počtem skáčou prahy mezi dvěma návštěvami: u devíti dnů
  // posune jediný commit medián o celý stupeň a mřížka se přebarví,
  // aniž by se v roce cokoli změnilo.
  var MRIZKA_DOST = 20;

  // Pevné hranice pro krátkou řadu. Jsou to zdvojnásobující se kroky,
  // tedy táž stupnice, jakou má člověk v hlavě: jeden commit, pár,
  // hodně, celý den.
  var MRIZKA_PEVNE = [1, 2, 4, 8];

  /** Snímek z dat, nebo null. Null znamená "neví se", ne "nic se
      nedělo": prázdný objekt se samými nulami by tvrdil druhé. */
  function snimek() {
    var s = D.db ? D.db.github : null;
    if (!s || typeof s !== 'object' || Array.isArray(s)) return null;
    if (!Array.isArray(s.pocty) || !s.pocty.length) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s.od || ''))) return null;
    return s;
  }

  /** Nejdelší série dnů po sobě, ve kterých se něco stalo. Počítá se
      z pole, ne z uloženého čísla. */
  function serie(pocty) {
    var nej = 0, ted = 0;
    for (var i = 0; i < pocty.length; i++) {
      if (pocty[i] > 0) { ted++; if (ted > nej) nej = ted; } else ted = 0;
    }
    return nej;
  }

  function aktivnich(pocty) {
    var n = 0;
    for (var i = 0; i < pocty.length; i++) if (pocty[i] > 0) n++;
    return n;
  }

  function nejvic(pocty) {
    var n = 0;
    for (var i = 0; i < pocty.length; i++) if (pocty[i] > n) n = pocty[i];
    return n;
  }

  /** Kvantil ze setříděné řady, lineárně mezi sousedy. */
  function kvantil(serazene, p) {
    if (!serazene.length) return 0;
    var i = (serazene.length - 1) * p;
    var dolni = Math.floor(i);
    var horni = Math.ceil(i);
    if (dolni === horni) return serazene[dolni];
    return serazene[dolni] + (serazene[horni] - serazene[dolni]) * (i - dolni);
  }

  /** Čtyři hranice stupňů, tedy od kolika commitů začíná který stupeň.
      Jdou po KVANTILECH nenulových dnů, ne po čtvrtinách maxima: jeden
      den se čtyřiceti commity jinak posadil všechny ostatní dny do
      prvního stupně a z celého roku byla jednolitá světlá plocha.
      Čtvrtiny rozdělení naopak drží ve všech čtyřech stupních zhruba
      stejně dnů, takže je v mřížce vidět tvar roku.

      Krátká řada kvantily neunese, tak dostane pevné hranice: pod
      dvaceti nenulovými dny by prahy skákaly mezi dvěma návštěvami. */
  function prahy(pocty) {
    var kladne = pocty.filter(function (x) {
      return typeof x === 'number' && isFinite(x) && x > 0;
    }).sort(function (a, b) { return a - b; });
    if (kladne.length < MRIZKA_DOST) return MRIZKA_PEVNE.slice();
    // První stupeň začíná vždycky na jedničce: den s jedním commitem
    // není prázdný den a nesmí spadnout pod stupnici.
    var p = [1,
      Math.ceil(kvantil(kladne, 0.25)),
      Math.ceil(kvantil(kladne, 0.5)),
      Math.ceil(kvantil(kladne, 0.75))];
    // Řada musí růst. Když se kvantily potkají (spousta dnů po jednom
    // commitu), rozestoupí se po jedničce, jinak by dva stupně
    // znamenaly totéž a jeden z nich by v legendě lhal.
    for (var i = 1; i < p.length; i++) {
      if (p[i] <= p[i - 1]) p[i] = p[i - 1] + 1;
    }
    return p;
  }

  /** Stupeň sytosti buňky. Nula je vlastní stupeň, ne nejsvětlejší
      z těch ostatních: prázdný den má být poznat od dne s jedním
      commitem na první pohled, ne po zaostření. */
  function stupen(n, p) {
    if (!(n > 0)) return 0;
    for (var i = p.length - 1; i >= 0; i--) if (n >= p[i]) return i + 1;
    return 1;
  }

  /** Hranice stupňů slovy, pro legendu. Stupeň drží celá čísla, takže
      se rozsah píše po jednotkách: 2 až 3, ne 2 až 4. */
  function meze(p) {
    var vse = ['0'];
    for (var i = 0; i < p.length; i++) {
      if (i + 1 === p.length) vse.push(p[i] + ' a víc');
      else if (p[i + 1] - 1 <= p[i]) vse.push(String(p[i]));
      else vse.push(p[i] + ' až ' + (p[i + 1] - 1));
    }
    return vse;
  }

  /** Jedna buňka mřížky. Prázdný den i plný mají týž tvar a týž tah,
      liší se jedině výplní: stupnice je od plochého návrhu barevná
      (HeroUI green, viz grafy.css), ne houstnoucí černá tuš.

      Vlasový obrys zůstává všem. Není to rytina, je to hranice:
      nejsvětlejší stupeň má proti prázdnému dni kontrast 1,11:1
      a bez obrysu by dva stupně splynuly. Kresba se odsadí o půl
      tahu, takže vnější hrana tahu leží přesně na rastru a mřížka
      drží rozteč, ať je buňka plná nebo prázdná. */
  function bunka(u, x, y) {
    var tah = 0.5;
    var hrana = MRIZKA_BUNKA - 2 * tah;
    return '<rect class="u' + u + '" x="' + (x + tah) + '" y="' + (y + tah) +
      '" width="' + hrana + '" height="' + hrana +
      '" rx="' + MRIZKA_RADIUS + '"/>';
  }

  /** Legenda mřížky. Vzorek je stejně velká buňka jako v mřížce nad ním
      a popisky jsou SKUTEČNÉ hranice stupňů, ne slova Míň a Víc: slovo
      Víc neřekne, jestli je nejtmavší den za pět commitů, nebo za
      padesát, a přitom to číslo modul zná. */
  function legendaHtml(p) {
    return meze(p).map(function (text, u) {
      return '<span class="kus">' +
        '<svg class="mrizka pevna" width="' + MRIZKA_BUNKA + '" height="' +
        MRIZKA_BUNKA + '" viewBox="0 0 ' + MRIZKA_BUNKA + ' ' + MRIZKA_BUNKA +
        '" aria-hidden="true">' + bunka(u, 0, 0) + '</svg>' +
        '<i>' + esc(text) + '</i></span>';
    }).join('');
  }

  /** Celá mřížka jedním řetězcem. Skládá se jen z čísel a z pevného
      seznamu měsíců, nic cizího do ní nevstupuje.

      Sloupec je týden, řádek den v týdnu, neděle nahoře. Okno začíná
      nedělí (zařizuje gh.js), takže první buňka sedí na řádek 0 a
      mřížka se nikde neposouvá. Dny za dneškem se nekreslí vůbec:
      prázdná buňka by tvrdila, že se ten den nic nedělo, kdežto ten
      den ještě nebyl. */
  function mrizkaSvg(s, p) {
    var pocty = s.pocty;
    // Kolik týdnů se doopravdy kreslí. Napevno 53 nechalo při kratší
    // řadě mřížku roztaženou na celý rok: u tříměsíčního snímku zbylo
    // 73 % šířky bílých a mřížka tvrdila, že se tři čtvrtiny roku
    // nedělo nic, přitom ty dny v souboru vůbec nejsou.
    var tydnu = Math.min(MRIZKA_MAX, Math.ceil(pocty.length / 7)) || 1;
    var sirka = MRIZKA_VLEVO + tydnu * MRIZKA_ROZTEC - (MRIZKA_ROZTEC - MRIZKA_BUNKA);
    var vyska = MRIZKA_NAHORE + 7 * MRIZKA_ROZTEC - (MRIZKA_ROZTEC - MRIZKA_BUNKA);
    var kod = '';

    // Popisky dnů. Jen pondělí, středa a pátek, jinak by se řádky
    // slily do šedého pruhu. Řádek 0 je neděle.
    ['', 'Po', '', 'St', '', 'Pá', ''].forEach(function (jm, r) {
      if (!jm) return;
      kod += '<text x="0" y="' + (MRIZKA_NAHORE + r * MRIZKA_ROZTEC + MRIZKA_BUNKA - 1) +
        '">' + jm + '</text>';
    });

    var zacatek = D.zDne(s.od);
    var poslednyPopisek = -99;

    for (var i = 0; i < pocty.length; i++) {
      var sloupec = Math.floor(i / 7);
      var radek = i % 7;
      if (sloupec >= tydnu) break;
      var x = MRIZKA_VLEVO + sloupec * MRIZKA_ROZTEC;
      var y = MRIZKA_NAHORE + radek * MRIZKA_ROZTEC;
      kod += bunka(stupen(pocty[i], p), x, y);

      // Popisek měsíce patří sloupci, ve kterém měsíc ZAČÍNÁ, ne
      // neděli, která ten sloupec otevírá. Neděle leží před prvním
      // dnem měsíce klidně o šest dní, takže popisek dřív ukazoval na
      // týden, ve kterém ten měsíc ještě nebyl. Dva popisky blíž než
      // tři sloupce od sebe by se dotkly, tak se druhý vynechá:
      // mřížka má být čitelná, ne úplná.
      var d = new Date(zacatek.getTime() + i * 86400000);
      if (d.getDate() === 1 && sloupec - poslednyPopisek >= 3) {
        var znacka = MESICE_CIS[d.getMonth()];
        // Šířka značky v bodech: číslice zabere při devítibodovém
        // písmu kolem pěti bodů, tečka 2,6. Dřív se rezervovalo
        // napevno 34 jednotek na římskou VIII, a ta rezerva brala
        // popisek posledním dvěma týdnům roku, i když by se arabské
        // číslo vešlo. Popisek se
        // smí posunout doleva nejvýš o půl sloupce, tedy do mezery
        // mezi buňkami; větší posun by ukazoval na cizí týden a to je
        // horší než žádný popisek.
        var sirkaZnacky = MRIZKA_CIFRA * (znacka.length - 1) + MRIZKA_TECKA;
        var xz = Math.min(x, sirka - sirkaZnacky);
        if (xz >= x - MRIZKA_ROZTEC / 2) {
          kod += '<text x="' + (Math.round(xz * 10) / 10) + '" y="' +
            (MRIZKA_NAHORE - 7) + '">' + znacka + '</text>';
          poslednyPopisek = sloupec;
        }
      }
    }

    // Rozměr jde do atributů width a height, tedy v bodech, a jednotka
    // viewBoxu se rovná bodu. Buňka má proto jedenáct bodů na telefonu
    // i na stole, přesně jako na GitHubu.
    //
    // Rok o 53 týdnech je takhle 765 bodů široký a do žádné dráhy se
    // nevejde: telefon 402 nabízí 370 bodů, dráha ČELA na stole 564.
    // Mřížka se ale nezmenšuje, mřížka se ROLUJE, o to se stará
    // hostitel v grafy.css. Zmenšit ji znamenalo mít dvě různě velké
    // mřížky podle toho, kde se na ni člověk dívá, a právě to byla ta
    // vada, kvůli které tenhle zásah vznikl.
    //
    // Kratší snímek má míň sloupců a je proto UŽŠÍ, ne roztažený:
    // šířku počítá tydnu výš z délky řady dnů.
    return '<svg class="mrizka pevna" width="' + sirka + '" height="' + vyska +
      '" viewBox="0 0 ' + sirka + ' ' + vyska + '" preserveAspectRatio="xMinYMid meet" ' +
      'role="img" aria-label="' + esc(popisMrizky(s)) + '">' + kod + '</svg>';
  }

  function popisMrizky(s) {
    var jednotka = s.zdroj === 'kalendar' ? 'příspěvků' : 'commitů';
    return 'Rok po dnech, ' + (s.celkem || 0) + ' ' + jednotka +
      ', nejdelší série ' + serie(s.pocty) + ' ' +
      kusy(serie(s.pocty), 'den', 'dny', 'dnů') + '.';
  }

  function radekJazyka(j) {
    return '<div class="row"><span class="k">' + esc(j.jm) + '</span>' +
      '<span class="v muted">' + j.repu + ' ' +
      kusy(j.repu, 'repozitář', 'repozitáře', 'repozitářů') + '</span></div>';
  }

  /** Řádek repozitáře v Mém roce. Tři významy nuly platí i tady,
      protože stav přišel ze stejné mechaniky jako v tym.json:
      bezStatistiky nesmí vypsat nuly řádků jako čísla a chybi nesmí
      vypadat jako repozitář, kde se nic nedělo. */
  function radekMehoRepa(r) {
    var vpravo;
    if (r.stav === 'chybi') vpravo = 'nedosaženo';
    else if (r.stav === 'bezStatistiky') vpravo = r.commitu + ' ' +
      kusy(r.commitu, 'commit', 'commity', 'commitů') + ', řádky se počítají';
    else vpravo = r.commitu + ' ' + kusy(r.commitu, 'commit', 'commity', 'commitů') +
      (r.pridano || r.ubrano
        ? ', ' + D.cislo(r.pridano) + ' řádků přidáno, ' + D.cislo(r.ubrano) + ' ubráno'
        : '');
    return '<div class="row"><span class="k">' + esc(r.repo) + '</span>' +
      '<span class="v muted">' + esc(vpravo) + '</span></div>';
  }

  function kresliMujRok(el, s) {
    var kalendar = s.zdroj === 'kalendar';
    var celkem = s.celkem || 0;

    pisOdometrem(el, 'rokCelkem', String(celkem));
    var h = q(el, 'rokCelkem');
    if (h) h.setAttribute('aria-label', celkem + ' ' +
      (kalendar ? kusy(celkem, 'příspěvek', 'příspěvky', 'příspěvků')
        : kusy(celkem, 'commit', 'commity', 'commitů')) + ' za rok');
    pis(el, 'rokJednotka', kalendar ? 'příspěvků za rok' : 'commitů za rok');

    // Hranice stupňů se počítají jednou a kreslí dvakrát, do mřížky
    // i do legendy. Dvě sady prahů o téže mřížce by si dřív nebo
    // později začaly protiřečit.
    var p = prahy(s.pocty);
    var host = q(el, 'mrizka');
    seznam(host, mrizkaSvg(s, p));
    // Mřížka je širší než dráha a roluje se (grafy.css). Postaví se na
    // KONEC, tedy na poslední týdny: rok se čte odzadu, protože otázka
    // zní jak se mi daří teď, ne jak se mi dařilo loni v září. Levý
    // okraj zůstane useknutý a to je ta jediná nápověda, že se dá
    // rolovat; posuvník appka schovává všude.
    if (host && host.scrollWidth > host.clientWidth) {
      host.scrollLeft = host.scrollWidth;
    }
    var legenda = q(el, 'rokLegenda');
    seznam(legenda, legendaHtml(p));
    // Značka plochy i tady: řádek legendy se dřív roztahoval po ploše
    // (space-between), takže mezera mezi vzorky měřila 67 bodů na
    // telefonu a 115,5 na stole. Pravidlo drží grafy.css.
    if (legenda) legenda.classList.add('plochy');

    pis(el, 'rokZdroj', kalendar
      ? 'Kalendář příspěvků z GitHubu, tedy commity, issues, pull requesty i revize. Snímek z ' + D.datum(s.kdy) + '.'
      : 'Na kalendář příspěvků token nedosáhl, tak jsou v mřížce spočítané commity z repozitářů, na které dosáhl. Není to totéž číslo, jaké ukazuje profil. Snímek z ' + D.datum(s.kdy) + '.');

    pisTise(el, 'rokSerie', String(serie(s.pocty)));
    pisTise(el, 'rokDnu', String(aktivnich(s.pocty)));
    pisTise(el, 'rokNej', String(nejvic(s.pocty)));

    var jazyky = Array.isArray(s.jazyky) ? s.jazyky : [];
    ukaz(el, 'rokJazykyBlok', jazyky.length > 0);
    if (jazyky.length) seznam(q(el, 'rokJazyky'), jazyky.map(radekJazyka).join(''));

    var repa = Array.isArray(s.repa) ? s.repa : [];
    ukaz(el, 'rokRepaBlok', repa.length > 0);
    if (repa.length) {
      seznam(q(el, 'rokRepa'), repa.map(radekMehoRepa).join(''));
      var kolik = s.repaVidenych || repa.length;
      pis(el, 'rokRepaPod', 'Řádky jen z výchozí větve, commity jen tvoje. '
        + 'Token vidí ' + kolik + ' ' + kusy(kolik, 'repozitář', 'repozitáře', 'repozitářů')
        + ', tady jsou ty, na kterých jsi v roce pracoval.');
    }
  }

  // ============================================================
  // STAV OBRAZOVKY
  //
  // Jediná volba je náboj sloupců, commity nebo řádky. Leží na
  // obrazovce, ne v datech: je to otázka, na kterou se člověk ptá
  // teď, ne nastavení přístroje.
  // ============================================================

  var REZIMY = ['commity', 'radky'];

  function rezimObrazovky(el) {
    var x = el.dataset.rezim;
    if (REZIMY.indexOf(x) < 0) {
      x = REZIMY[0];
      el.dataset.rezim = x;
    }
    return x;
  }

  /** Vybraná volba dostane plnou tuš a tečku pod sebou, stejný aparát
      jako přepínače Reportu. Přepínač se nepřestavuje, jen se na něm
      přehazuje značka. */
  function znacka(el, vybrane) {
    var vse = el.querySelectorAll('[data-akce="rezim"]');
    [].forEach.call(vse, function (x) {
      var on = x.dataset.id === vybrane;
      if (x.classList.contains('on') !== on) x.classList.toggle('on', on);
      var stav = on ? 'true' : 'false';
      if (x.getAttribute('aria-pressed') !== stav) x.setAttribute('aria-pressed', stav);
    });
  }

  /** Zámek polohy Řádky. Když řádky teprve počítá každý repozitář
      v souboru, poloha Řádky by kreslila samé nulové sloupce: nuly,
      které nic neříkají, by se tvářily jako poctivé prázdno. Volba se
      proto ztlumí a nedá se do ní přepnout, dokud čísla nejsou. */
  function zamkniRadky(el, stav) {
    var x = el.querySelector('[data-akce="rezim"][data-id="radky"]');
    if (!x) return;
    var a = stav ? 'true' : 'false';
    if (x.getAttribute('aria-disabled') !== a) x.setAttribute('aria-disabled', a);
  }

  function prepni(el, id) {
    // Co se nemění, se nehýbe. Druhé ťuknutí do zapnuté volby nesmí
    // nic přehodit ani cvaknout: nic se nestalo.
    if (!id || el.dataset.rezim === id) return;
    // Zamčená poloha se nepřehodí ani necvakne: graf by v ní ukázal
    // jen nulové sloupce, viz zamkniRadky().
    if (id === 'radky' && el.dataset.radkyZamceno === '1') return;
    el.dataset.rezim = id;
    Z.cvak('tik');
    var a = A();
    if (a) a.prekresli();
    // Pruhy po lidech vyměnily náboj, deska to řekne pohybem. Výšky
    // sloupců hlavního grafu jedou přechodem z pohyb.css samy.
    P.lamely(q(el, 'lide'));
  }

  /** Rozbalení fronty. Souhrn je na řádku vždycky, výpis až za
      ťuknutím: málo čísel na desce, ostatní za ťuknutím. */
  function rozbal(el, radek) {
    var vypis = q(el, radek.dataset.id === 'pr' ? 'prVypis' : 'issuesVypis');
    if (!vypis) return;
    var otevrit = !!vypis.hidden;
    vypis.hidden = !otevrit;
    radek.setAttribute('aria-expanded', otevrit ? 'true' : 'false');
    Z.cvak('tik');
    if (otevrit) P.lamely(vypis);
  }

  // ============================================================
  // SLOUPCE
  //
  // Dvě kresby, jedno počítání. Hlavní graf je komponenta .bars
  // z etalon.css, vzor kresliSloupce() z 60-vyhled.js; řady po lidech
  // jsou .spark, tedy táž nízká řada, jakou nese počítadlo na Kase.
  // Ani jedna se nepřestavuje zápisem, mění se výšky dílů po kusech,
  // takže změna dat i přepnutí režimu jede přechodem. Přestavba je jen
  // při jiném počtu sloupců.
  //
  // V poloze Commity nese sloupec commity týdne, v poloze Řádky je
  // dvoudílný: dole plný díl přidáno, nad ním šrafovaný díl ubráno.
  // Commity a řádky se nikdy nekreslí do jednoho grafu, mají různou
  // stupnici. Nula nekreslí díl, kreslí stopu na základně: prázdný
  // týden je stav, ne díra v grafu.
  // ============================================================

  /** Hodnoty jedné řady týdnů podle polohy přepínače. Řádky se sčítají
      obě, protože sloupec je v té poloze dvoudílný a stupnice měří celý
      pohyb řádků, ne jen přidané. */
  function hodnotyTydnu(tydny, rezim) {
    return tydny.map(function (t) {
      return rezim === 'radky' ? t.pridano + t.ubrano : t.commitu;
    });
  }

  function novySloupec(sPopisky) {
    var bar = document.createElement('div');
    bar.className = 'bar';
    ['ub', 'pl'].forEach(function (dil) {
      var i = document.createElement('i');
      i.className = dil;
      bar.appendChild(i);
    });
    if (sPopisky) bar.appendChild(document.createElement('span'));
    return bar;
  }

  /** Titulek sloupce nese plná čísla. Když nějaký repozitář stojí ve
      stavu bezStatistiky, řádky se zamlčí celé: byly by to nuly,
      které nic neříkají, a vypsat je jako čísla je lež. */
  function titulek(t, zamlcRadky) {
    var s = 'týden od ' + D.datumKratce(t.od) + ', ' + t.commitu + ' ' +
      kusy(t.commitu, 'commit', 'commity', 'commitů');
    if (!zamlcRadky) {
      s += ', ' + D.cislo(t.pridano) + ' řádků přidáno, ' + D.cislo(t.ubrano) + ' ubráno';
    }
    if (typeof t.lidi === 'number') {
      s += ', ' + t.lidi + ' ' + kusy(t.lidi, 'člověk', 'lidé', 'lidí');
    }
    return s;
  }

  /** Hlavní graf. Výšku pásu drží CSS přes --pas, tady se píšou jen
      procenta: rovnice mezi fragmentem a modulem se tím ruší.

      Sloupec je v poloze Řádky dvoudílný a oba díly se počítají proti
      témuž stropu. Když týden přeteče, ukrojí se z HORNÍHO dílu, tedy
      z ubráno: useknutá hlava má být useknutá shora, ne dorovnaná
      dolů, jinak by spodní díl ukazoval míň, než kolik ho je. */
  function kresliSloupce(host, tydny, rezim, strop, zamlcRadky) {
    if (!host) return;
    var g = G();

    var stavba = host.childElementCount !== tydny.length;
    if (stavba) host.textContent = '';

    // Šířka kresby se počítá z počtu sloupců, ne z plochy (grafy.css),
    // tak jí ten počet musí někdo říct. Bez tohohle by graf na stole
    // roztáhl sloupec na 110 bodů proti 71 na telefonu, změřeno.
    g.osad(host, tydny.length);

    // Po kolikátém sloupci se píše datum. Dřív to bylo "ob sloupec při
    // víc než osmi", jenže kresba je od téhle chvíle široká 240 bodů
    // a ne celá plocha, takže se to pravidlo rozešlo se skutečností:
    // datum "12. 7." potřebuje kolem 45 bodů a při šestadvaceti
    // týdnech by na něj zbylo osmnáct. Počítá to 05-graf.js.
    var krok = g.krokPopisku(tydny.length, 45);

    tydny.forEach(function (t, i) {
      var bar = stavba ? null : host.children[i];
      if (!bar) { bar = novySloupec(true); host.appendChild(bar); }

      var plny = rezim === 'radky' ? t.pridano : t.commitu;
      var ubrano = rezim === 'radky' ? t.ubrano : 0;
      var dPl = g.pomer(plny, strop);
      var dUb = Math.min(g.pomer(ubrano, strop), Math.max(0, 100 - dPl));
      bar.children[0].style.height = dUb.toFixed(1) + '%';
      bar.children[1].style.height = dPl.toFixed(1) + '%';

      // Zaoblená hlava patří hornímu dílu. Bez šrafovaného dílu ji
      // dědí plný, jinak by sloupec končil useknutě.
      bar.classList.toggle('plny', dUb === 0);
      // Prázdný týden kreslí stopu, tedy rytinu na základně. Nula není
      // malá hodnota, ale řada týdnů se má číst jako stupnice, ne jako
      // dva osamocené sloupce.
      bar.classList.toggle('pusto', dUb === 0 && dPl === 0);
      // Useknutá hlava: týden nad stropem se neškáluje dolů, usekne se
      // a zoubek to přizná.
      bar.classList.toggle('pretekla',
        g.pretekla(rezim === 'radky' ? t.pridano + t.ubrano : t.commitu, strop));
      // Poslední týden plnou tuší jako dnešek v Týdnu, ale jen u
      // commitů: v poloze Řádky by plná tuš slila oba díly do sebe.
      bar.classList.toggle('hi', rezim === 'commity' && i === tydny.length - 1);

      var popisek = (i % krok === 0) ? D.datumKratce(t.od) : '';
      if (bar.children[2].textContent !== popisek) bar.children[2].textContent = popisek;

      var tt = titulek(t, zamlcRadky);
      if (bar.title !== tt) bar.title = tt;
    });
  }

  /** Řada týdnů u jednoho člověka. Je to .spark, tedy táž nízká řada,
      jakou nese počítadlo na Kase: osmnáct bodů, jeden dílek na týden,
      bez popisků a bez vlastní osy.

      Dvoudílný sloupec sem nepatří. Na osmnácti bodech by ze šrafování
      byl šedý flek, tak dílek v poloze Řádky nese celý pohyb řádků
      a přesná čísla drží titulek. Řada je popisek řádku, ne měřidlo. */
  function kresliSpark(host, tydny, rezim, strop, zamlcRadky) {
    if (!host) return;
    var g = G();

    // Řada nemá obal .graf, tak se označí sama (třetí parametr false).
    // Bez počtu by dílek na stole vyšel na 110 bodů proti 71 na
    // telefonu, tedy stejná vada jako u hlavního grafu.
    g.osad(host, tydny.length, false);

    var stavba = host.childElementCount !== tydny.length;
    if (stavba) host.textContent = '';

    var hodnoty = hodnotyTydnu(tydny, rezim);
    tydny.forEach(function (t, i) {
      var dil = stavba ? null : host.children[i];
      if (!dil) { dil = document.createElement('i'); host.appendChild(dil); }

      var vyska = g.pomer(hodnoty[i], strop);
      // Prázdný týden si výšku nepíše: stopu kreslí třída a inline
      // zápis by ji přebil, protože styl prvku je silnější než pravidlo.
      dil.style.height = vyska > 0 ? vyska.toFixed(1) + '%' : '';
      dil.classList.toggle('pusto', vyska === 0);
      dil.classList.toggle('hi', rezim === 'commity' && i === tydny.length - 1);

      var tt = titulek(t, zamlcRadky);
      if (dil.title !== tt) dil.title = tt;
    });
  }

  // ============================================================
  // HLAVA, HERO A TICHÁ ČÍSLA
  // ============================================================

  /** Okno souboru jednou větou: od + dnu + den snímku. Období stojí
      napsané u čísel, ne v tooltipu, a co se neví, se nenapíše.
      Uvnitř každého kusu jsou tvrdé mezery, aby se popisek lámal mezi
      údaji a ne uprostřed data: "14." na jednom a "8." na druhém
      řádku by se četlo jako dvě čísla. */
  function oknoVeta(t) {
    var casti = [];
    if (t.od) casti.push('od ' + D.datumKratce(t.od));
    if (t.dnu) casti.push(D.dnu(t.dnu));
    if (t.kdy) casti.push('snímek ' + D.datumKratce(t.kdy));
    return casti.map(function (s) {
      return s.replace(/ /g, '\u00a0');
    }).join(', ');
  }

  function kresliHero(el, t) {
    // Jedině součet kořenových tydny[].commitu, tedy lidé v souboru.
    // Nikdy repa[]: sloupce pod heroem jsou z týchž týdnů a přístroj
    // si nesmí protiřečit.
    var soucet = t.tydny.reduce(function (a, x) { return a + x.commitu; }, 0);
    var jednotka = kusy(soucet, 'commit', 'commity', 'commitů');
    pisOdometrem(el, 'hero', D.cislo(soucet));
    pis(el, 'heroJednotka', jednotka);
    // Odometr rozkládá číslo na kotouče číslic a odečítač obrazovky by
    // četl textContent všech kotoučů za sebou. Popisek proto říká
    // hodnotu funkčně (doktrína, Přístupnost bod 8); role img s aria
    // popiskem nese fragment, tady se popisek jen drží u čísla.
    var x = q(el, 'hero');
    var popis = D.cislo(soucet) + ' ' + jednotka;
    if (x && x.getAttribute('aria-label') !== popis) x.setAttribute('aria-label', popis);
  }

  function kresliStaty(el, t) {
    var s = { prSloucenych: 0, pr: 0, revizi: 0, issuesZavrenych: 0 };
    t.repa.forEach(function (r) {
      s.prSloucenych += r.prSloucenych || 0;
      s.pr += r.pr || 0;
      s.revizi += r.revizi || 0;
      s.issuesZavrenych += r.issuesZavrenych || 0;
    });
    pisTise(el, 'stSloucene', D.cislo(s.prSloucenych));
    pisTise(el, 'stOtevrene', D.cislo(s.pr));
    pisTise(el, 'stRevize', D.cislo(s.revizi));
    pisTise(el, 'stIssues', D.cislo(s.issuesZavrenych));
  }

  // ============================================================
  // HLAVNÍ PŘÍSTROJ
  // ============================================================

  function kresliGraf(el, t, rezim, pocita) {
    var host = q(el, 'sloupce');
    ukaz(el, 'pristroj', t.tydny.length > 0);
    if (!host || !t.tydny.length) return;

    // Strop po 95. percentil zaokrouhlený na hezké číslo, sdíleným
    // nářadím z 05-graf.js. Dřív šla stupnice po nejvyšší hodnotu,
    // takže jeden týden se zavedením repozitáře srazil zbytek okna na
    // dvoubodové dlaždice a týdny za deset a za tři commity vypadaly
    // stejně. Co přeteče, dostane useknutou hlavu a přizná to.
    var s = G().stupnice(hodnotyTydnu(t.tydny, rezim));
    kresliSloupce(host, t.tydny, rezim, s.strop, pocita.length > 0);

    var popis = rezim === 'radky'
      ? 'Řádky týmu po týdnech, jen z výchozí větve, dole přidané a nad nimi ubrané'
      : 'Commity týmu po týdnech, poslední týden plnou tuší';
    if (host.getAttribute('aria-label') !== popis) host.setAttribute('aria-label', popis);

    // Obě věty jen v poloze Řádky: pravidlo o výchozí větvi vždycky,
    // věta o počítaných řádcích jen když nějaký repozitář ve stavu
    // bezStatistiky opravdu je. Nuly, které nic neříkají, se nesmí
    // tvářit jako poctivé prázdno.
    ukaz(el, 'vetaRadky', rezim === 'radky');
    var maPocita = rezim === 'radky' && pocita.length > 0;
    ukaz(el, 'vetaPocita', maPocita);
    if (maPocita) {
      pis(el, 'vetaPocita', 'Řádky z ' + vycet(pocita) +
        ' GitHub teprve počítá, commity platí; příští běh to obvykle spraví.');
    }
  }

  // ============================================================
  // PO LIDECH
  //
  // Matice: řádek na účet v řazení ze souboru, pod ním nízká řada
  // z lide[].tydny. Týdny všech lidí jsou tytéž a ve stejném pořadí
  // jako kořenové, takže řady stojí ve svislém zákrytu bez párování.
  // Stupnice je SPOLEČNÁ pro celou sekci: jeden strop, jinak řady lžou
  // o poměru práce.
  //
  // Vlastní osu sekce nemá. Popisky týdnů stály pod poslední řadou
  // ještě jednou, přitom je nese hlavní graf o kus výš nad týmiž týdny
  // ve stejném pořadí: druhá osa nic nepřidala a brala sedmnáct bodů
  // desky. Kdo hledá týden, najde ho v titulku dílku.
  // ============================================================

  /** Sub řádku člověka: poslední práce a počty. Nulové položky se
      nepíšou a prázdný sub odpadne. Revize se píšou i u člověka
      s nulou commitů: kdo čte cizí kód, je vidět tady. */
  function subCloveka(c) {
    // Dvě věty, ne řetěz čárek. Dřív to bylo všechno slepené do jedné
    // řady oddělené čárkami a četlo se to jako telegram, ne jako česká
    // věta: "naposledy 14. 8., větev main v acme/web, 2 PR sloučené,
    // 2 revize, 1 issue zavřené, 9 dní práce". Kde se pracovalo a co
    // se udělalo jsou dvě různé věci, tak jsou to dvě věty.
    //
    // Přívlastek stojí PŘED jménem, tedy "2 sloučené PR", ne "2 PR
    // sloučené". To druhé je pořádek slov z angličtiny a je to ten
    // hlavní důvod, proč obrazovka působila jako z překladače.
    var kde = '';
    if (c.kdy) {
      kde = 'Naposledy ' + D.datumKratce(c.kdy);
      if (c.vetev) kde += ' ve větvi ' + c.vetev;
      if (c.repo) kde += ' v ' + c.repo;
      kde += '.';
    }
    var pocty = [];
    if (c.prSloucenych) {
      pocty.push(c.prSloucenych + ' ' +
        kusy(c.prSloucenych, 'sloučený PR', 'sloučené PR', 'sloučených PR'));
    }
    if (c.revizi) {
      pocty.push(c.revizi + ' ' + kusy(c.revizi, 'revize', 'revize', 'revizí'));
    }
    if (c.issuesZavrenych) {
      pocty.push(c.issuesZavrenych + ' ' +
        kusy(c.issuesZavrenych, 'zavřené issue', 'zavřená issues', 'zavřených issues'));
    }
    if (c.dnuPrace) pocty.push(D.dnu(c.dnuPrace) + ' práce');
    var veta = pocty.join(', ');
    if (veta) veta = veta.charAt(0).toUpperCase() + veta.slice(1) + '.';
    return [kde, veta].filter(Boolean).join(' ');
  }

  /** Má člověk v okně vůbec co ukázat? Ptá se na SOUČET, ne na délku
      pole: týdny má stejné jako všichni ostatní, takže pole je plné
      i tomu, kdo za celé okno neudělal nic, a jeho řada pak byla řada
      samých stop, tedy osmnáct bodů prázdna na řádek.

      Ptá se přes obě veličiny naráz, ne podle polohy přepínače. Kostra
      řádků se skládá jedním zápisem a přepnutí Commity/Řádky ji musí
      nechat stát, jinak by se při každém ťuknutí přestavěla celá sekce
      a řádky by poskočily. */
  function maCoUkazat(c) {
    return c.tydny.some(function (t) {
      return t.commitu > 0 || t.pridano > 0 || t.ubrano > 0;
    });
  }

  function radekCloveka(c, i) {
    var sub = subCloveka(c);
    return '<div class="clovek">' +
      '<div class="radek"><span class="txt">' + esc(jmeno(c.gh)) + '</span>' +
      '<span class="side txt tab">' + esc(D.cislo(c.commitu)) + '</span></div>' +
      (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') +
      (maCoUkazat(c)
        ? '<div class="spark" data-pruh="' + i + '" aria-hidden="true"></div>'
        : '') +
      '</div>';
  }

  function kresliLidi(el, t, rezim, pocita) {
    ukaz(el, 'sekceLide', t.lide.length > 0);
    var host = q(el, 'lide');
    if (!host || !t.lide.length) return;

    // Kostra řádků se skládá jedním zápisem a jen při změně dat.
    // Přepnutí režimu ji nechává stát a mění jen výšky dílků níž.
    seznam(host, t.lide.map(radekCloveka).join(''));

    // Společná stupnice za celou sekci, přepočítaná při každém kreslení,
    // tedy i při každém přepnutí režimu a každé změně dat. Strop se bere
    // ze VŠECH lidí naráz: dvě stupnice vedle sebe by z matice udělaly
    // dva grafy a poměr práce by zmizel.
    var vsechny = [];
    t.lide.forEach(function (c) {
      vsechny = vsechny.concat(hodnotyTydnu(c.tydny, rezim));
    });
    var s = G().stupnice(vsechny);

    var pruhy = host.querySelectorAll('[data-pruh]');
    [].forEach.call(pruhy, function (pruh) {
      var c = t.lide[Number(pruh.dataset.pruh)];
      if (c) kresliSpark(pruh, c.tydny, rezim, s.strop, pocita.length > 0);
    });
  }

  // ============================================================
  // PO REPOZITÁŘÍCH
  //
  // Čísla za celý repozitář, i za účty, které se do souboru nevešly.
  // Tři významy nuly po materiálech: ok vypíše čísla (poctivé
  // prázdno je taky číslo), bezStatistiky nechá commity a místo
  // řádků řekne větu, chybi dostane čárkovaný rám a místo všech
  // čísel větu.
  // ============================================================

  function pocitane(t) {
    return t.repa.filter(function (r) { return r.stav === 'bezStatistiky'; })
      .map(function (r) { return r.repo; });
  }

  function nedosazene(t) {
    return t.repa.filter(function (r) { return r.stav === 'chybi'; })
      .map(function (r) { return r.repo; });
  }

  function radekRepa(r) {
    if (r.stav === 'chybi') {
      return '<div class="item dira"><div>' +
        '<span class="txt">' + esc(r.repo) + '</span>' +
        '<div class="sub">nepodařilo se načíst</div>' +
        '</div></div>';
    }
    var casti = [];
    if (r.stav === 'ok') {
      casti.push(D.cislo(r.pridano) + ' ' + kusy(r.pridano, 'přidaný', 'přidané', 'přidaných'));
      casti.push(D.cislo(r.ubrano) + ' ' + kusy(r.ubrano, 'ubraný', 'ubrané', 'ubraných'));
    }
    if (r.lidi) casti.push(r.lidi + ' ' + kusy(r.lidi, 'člověk', 'lidé', 'lidí'));
    if (r.kdy) casti.push('naposledy ' + D.datumKratce(r.kdy));
    return '<div class="item"><div>' +
      '<span class="txt">' + esc(r.repo) + '</span>' +
      (casti.length ? '<div class="sub">' + esc(casti.join(', ')) + '</div>' : '') +
      (r.stav === 'bezStatistiky'
        ? '<div class="sub">řádky GitHub teprve počítá, commity platí; příští běh to obvykle spraví</div>'
        : '') +
      '</div>' +
      '<span class="side txt tab">' + esc(D.cislo(r.commitu) + ' ' +
        kusy(r.commitu, 'commit', 'commity', 'commitů')) + '</span>' +
      '</div>';
  }

  function kresliRepa(el, t) {
    ukaz(el, 'sekceRepa', t.repa.length > 0);
    var host = q(el, 'repa');
    if (!host || !t.repa.length) return;
    seznam(host, t.repa.map(radekRepa).join(''));
  }

  // ============================================================
  // FRONTY ZA ŤUKNUTÍM
  //
  // Dva rozbalovací řádky, na desce jen souhrn. Hotová práce první:
  // sloučené PR od nejčerstvějšího, pak otevřené od nejstaršího.
  // Nadpisy jsou skládané z čísla, PR #412, nikdy opsaný cizí text,
  // a objem u obou druhů PR nese dovětek "z PR včetně větve",
  // protože je to jiné číslo než řádky u člověka.
  // ============================================================

  function hlavaPolozky(x) {
    var text = esc(x.nadpis) + (x.repo ? ', ' + esc(x.repo) : '');
    // Odkaz prošel myčkou zvenkuOdkaz, tedy jen https na GitHub.
    // Odkaz nese obě třídy schválně. q-odkaz je součástka z knihovny,
    // .txt je sazba etalonu a k ní se váže pravidlo obrazovky, které
    // drží podtržení VIDITELNÉ I BEZ NAJETÍ: na dotykovém displeji
    // žádný hover není a q-odkaz sám podtrhává až při najetí, takže by
    // z odkazu na dotyku nezbylo žádné znamení. Zkouší to projdi.js.
    return x.url
      ? '<a class="q-odkaz txt" href="' + esc(x.url) + '" target="_blank" rel="noreferrer noopener">' + text + '</a>'
      : '<span class="txt">' + text + '</span>';
  }

  function objemPolozky(x) {
    if (!x.pridano && !x.ubrano) return '';
    return '<div class="sub">' + esc(D.cislo(x.pridano) + ' řádků přidáno, ' +
      D.cislo(x.ubrano) + ' ubráno, i z větví pull requestů') + '</div>';
  }

  /** Jeden řádek osy. Vlevo tečka a dráha, vpravo den a co se ten den
      stalo. Dráha se poslednímu řádku nekreslí, jinak by osa pokračovala
      do prázdna pod posledním bodem; první řádek je ten nejčerstvější,
      tak nese třídu ted a bod v akcentu. */
  function radekOsy(o, prvni, posledni) {
    // Třída prijel pouští růst bodu (pohyb.css, oddíl SCHODY A OSA).
    // Fronta se kreslí do skryté plochy, takže se animace spustí až ve
    // chvíli, kdy se rozbalení odkryje, tedy přesně kdy má.
    return '<div class="q-osa-radek prijel' + (prvni ? ' ted' : '') + '">' +
      '<div class="q-osa-sloupec"><i class="q-osa-bod"></i>' +
      (posledni ? '' : '<i class="q-osa-cara"></i>') + '</div>' +
      '<div class="q-osa-obsah">' +
      (o.cas ? '<div class="cas">' + esc(o.cas) + '</div>' : '') +
      '<div class="co">' + o.hlava + '</div>' +
      o.sub.join('') +
      '</div></div>';
  }

  function osa(body) {
    if (!body.length) return '';
    return '<div class="q-osa">' + body.map(function (o, i) {
      return radekOsy(o, i === 0, i === body.length - 1);
    }).join('') + '</div>';
  }

  /** Prázdná osa. Jeden bod bez dráhy a věta místo dne: fronta, ve které
      nic není, je stav, ne chyba. */
  function prazdnaOsa(veta) {
    return '<div class="q-osa"><div class="q-osa-radek prijel">' +
      '<div class="q-osa-sloupec"><i class="q-osa-bod"></i></div>' +
      '<div class="q-osa-obsah"><div class="sub">' + esc(veta) + '</div></div>' +
      '</div></div>';
  }

  function bodSlouceneho(x) {
    var casti = [];
    if (x.kdo) casti.push(jmeno(x.kdo));
    casti.push(x.revizi ? 'revizí: ' + x.revizi : 'sloučil si sám');
    return {
      cas: 'sloučený ' + D.datumKratce(x.kdy),
      hlava: hlavaPolozky(x),
      sub: ['<div class="sub">' + esc(casti.join(', ')) + '</div>', objemPolozky(x)]
    };
  }

  function bodOtevreneho(x) {
    var casti = [];
    if (x.kdo) casti.push(jmeno(x.kdo));
    if (x.revize) casti.push('čeká na revizi: ' + jmeno(x.revize));
    return {
      cas: x.dnu ? 'otevřený ' + D.dnu(x.dnu) : 'otevřený',
      hlava: hlavaPolozky(x),
      sub: [
        casti.length ? '<div class="sub">' + esc(casti.join(', ')) + '</div>' : '',
        objemPolozky(x)
      ]
    };
  }

  function bodIssue(x) {
    var casti = [];
    if (x.kdo) casti.push(jmeno(x.kdo));
    return {
      cas: x.dnu ? 'otevřené ' + D.dnu(x.dnu) : 'otevřené',
      hlava: hlavaPolozky(x),
      sub: [casti.length ? '<div class="sub">' + esc(casti.join(', ')) + '</div>' : '']
    };
  }

  function kresliFronty(el, t) {
    var casti = [];
    if (t.sloucene.length) {
      casti.push(t.sloucene.length + ' ' +
        kusy(t.sloucene.length, 'sloučený', 'sloučené', 'sloučených'));
    }
    if (t.pr.length) {
      casti.push(t.pr.length + ' ' +
        kusy(t.pr.length, 'otevřený', 'otevřené', 'otevřených'));
    }
    pis(el, 'prSouhrn', casti.length ? casti.join(', ') : 'žádné');
    // Hotová práce první: sloučené od nejčerstvějšího, pak otevřené od
    // nejstaršího. Osa to pořadí jen kreslí, seřadila ho čtečka.
    var pr = t.sloucene.map(bodSlouceneho).concat(t.pr.map(bodOtevreneho));
    seznam(q(el, 'prVypis'), osa(pr) || prazdnaOsa('žádný pull request v okně'));

    pis(el, 'issuesSouhrn', t.issues.length
      ? t.issues.length + ' ' + kusy(t.issues.length, 'otevřené', 'otevřené', 'otevřených')
      : 'žádné otevřené');
    seznam(q(el, 'issuesVypis'),
      osa(t.issues.map(bodIssue)) || prazdnaOsa('žádné přiřazené issue'));
  }

  // ============================================================
  // STAV BĚHU
  //
  // Štítek s tečkou a pod ním pruh stáří snímku. Sedm dní není odhad:
  // čtečka v app.js soubor starší sedmi dní odmítne a obrazovka spadne
  // do prázdna, takže je to skutečná lhůta a pruh měří, kolik z ní
  // uteklo. Barva je tady na místě, protože něco znamená; slovo ve
  // štítku stojí vždycky, barva sama informaci nést nesmí.
  // ============================================================

  var LHUTA = 7;

  function stariDnu(kdy) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(kdy || ''))) return -1;
    var den = 24 * 60 * 60 * 1000;
    var rozdil = Math.round((D.zDne(D.den(D.dnes())) - D.zDne(kdy)) / den);
    return rozdil < 0 ? 0 : rozdil;
  }

  /** Značka a barva se přehazují, nepřepisují: sáhnout na štítek
      innerHTML by při každém kreslení smazalo tečku a odečítač by
      přečetl slovo dvakrát. */
  function barvu(x, trida) {
    if (!x) return;
    ['uspech', 'varovani', 'pozor'].forEach(function (t) {
      x.classList.toggle(t, t === trida);
    });
  }

  function kresliBeh(el, t) {
    var stari = stariDnu(t.kdy);
    ukaz(el, 'beh', stari >= 0);
    if (stari < 0) return;
    var slovo, trida;
    if (stari <= 1) { slovo = 'čerstvý snímek'; trida = 'uspech'; }
    else if (stari <= 4) { slovo = 'snímek stárne'; trida = ''; }
    else { slovo = 'snímku brzy vyprší lhůta'; trida = 'pozor'; }
    pis(el, 'behStav', slovo);
    pis(el, 'behStari', D.dnu(Math.min(stari, LHUTA)) + ' ze sedmi');
    barvu(q(el, 'behChip'), trida);
    var pruh = q(el, 'behPruh');
    barvu(pruh, trida);
    var dil = pruh ? pruh.querySelector('.dil') : null;
    if (dil) {
      dil.style.setProperty('--hodnota',
        Math.min(100, Math.round(stari / LHUTA * 100)) + '%');
    }
  }

  // ============================================================
  // PATA
  // ============================================================

  function pataVeta(t) {
    var vety = ['Čísla sbírá práce v Actions jednou denně, appka na GitHub nesahá.'];
    var pocita = pocitane(t);
    var chybi = nedosazene(t);
    if (pocita.length) {
      vety.push('Řádky z ' + vycet(pocita) + ' GitHub teprve počítá, commity platí.');
    }
    if (chybi.length) {
      vety.push('Na ' + vycet(chybi) + ' se nedosáhlo, ' +
        (chybi.length === 1 ? 'jeho' : 'jejich') + ' čísla v souhrnu nejsou.');
    }
    return vety.join(' ');
  }

  // ============================================================
  // MŘÍŽKA PŮJČENÁ VEN
  //
  // Home kreslí tutéž mřížku příspěvků, jakou má tahle obrazovka, a je
  // to schválně TÁŽ mřížka, ne druhá: prahy stupňů, rozteč buňky i
  // popisky měsíců jsou rozhodnutí, která už jednou padla, a druhá
  // kopie by se s touhle dřív nebo později rozešla. Kdo mřížku kreslí,
  // ať sáhne sem.
  //
  // Ven jde jen kreslení a čtení snímku. Import, fronta ani tým ne:
  // to je práce obrazovky GitHub a Home o ní nemá vědět.
  // ============================================================

  window.Etalon.mrizka = {
    /** Snímek z db.github, nebo null, když se neví. */
    snimek: snimek,
    /** Hranice stupňů z řady denních počtů. */
    prahy: prahy,
    /** Celá mřížka jedním řetězcem SVG. Bere snímek a prahy. */
    svg: mrizkaSvg,
    /** Legenda pod mřížku, pět vzorků s hranicemi číslem. */
    legenda: legendaHtml,
    /** Nejdelší série dnů po sobě, ve kterých se něco stalo. */
    serie: serie
  };

  // ============================================================
  // OBRAZOVKA
  // ============================================================

  O.github = {

    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var cil = e.target.closest('[data-akce]');
        if (!cil) return;
        if (cil.dataset.akce === 'rezim') { prepni(el, cil.dataset.id); return; }
        if (cil.dataset.akce === 'fronta') rozbal(el, cil);
      });

      // Klávesnici obsluhuje rám: na Enter a mezerník nad [data-akce]
      // syntetizuje click() (app.js, oddíl Dosah klávesnice), takže
      // stačí obsluha kliknutí výš. Vlastní keydown tady byl a je to
      // vada: klávesa se obsloužila dvakrát a rozbal() není
      // idempotentní, takže jeden Enter frontu otevřel a hned zavřel.
    },

    kresli: function (el) {
      var t = tym();

      // Když řádky teprve počítá každý repozitář v souboru, poloha
      // Řádky se zamkne a případný dřívější výběr se vrátí na Commity:
      // graf samých nulových sloupců by se tvářil jako poctivé
      // prázdno, kdežto pravda je, že se ještě neví.
      var zamceno = t.repa.length > 0 && pocitane(t).length === t.repa.length;
      el.dataset.radkyZamceno = zamceno ? '1' : '';
      if (zamceno && el.dataset.rezim === 'radky') el.dataset.rezim = 'commity';
      zamkniRadky(el, zamceno);

      var rezim = rezimObrazovky(el);
      znacka(el, rezim);

      // Můj rok stojí nahoře a je to vlastní zdroj: kdo si stáhl
      // svoje čísla, ten je vidí i tehdy, když soubor z Actions
      // není, a naopak. Dvě části, dva zdroje, dvě období.
      var s = snimek();
      // Můj rok stojí ve dvou drahách: mřížka a hlavní číslo v ČELE,
      // tichá čísla, jazyky a moje repozitáře v BOKU. Obě půlky se musí
      // schovat naráz, jinak by nad prázdným snímkem zůstal v BOKU viset
      // zástupný opis z galerie.
      ukaz(el, 'mujRok', !!s);
      ukaz(el, 'mujRokBok', !!s);
      ukaz(el, 'vyzvaPripoj', !s);
      if (s) kresliMujRok(el, s);

      // Prázdný stav je hlavní stav: bez souboru se kreslí značka a
      // věta, žádné nuly a žádná tabulka. Stáří a verzi hlídá čtečka.
      //
      // Když je Můj rok na desce, tělo týmu chybět smí a prázdno se
      // nekreslí: obrazovka prázdná není a druhá značka s druhou
      // větou o prázdnu by z ní udělala seznam výmluv.
      var maSnimek = !!t.kdy;
      // Tělo týmu je rozdělené stejně jako Můj rok: ČELO nese hero, graf
      // a matici lidí, BOK tichá čísla, repozitáře, fronty a patu.
      ukaz(el, 'telo', maSnimek);
      ukaz(el, 'teloBok', maSnimek);
      ukaz(el, 'prazdno', !maSnimek && !s);
      ukaz(el, 'predelTym', maSnimek && !!s);

      // Hero patří tomu, kvůli čemu se obrazovka otevírá. Když je
      // Můj rok vidět, hlavní číslo je jeho a číslo týmu se zmenší
      // na .hero.sm: dvě stejně velká čísla vedle sebe se hádají
      // o to, které z nich je hlavní, a obě prohrají.
      var heroTymu = q(el, 'hero');
      if (heroTymu) heroTymu.classList.toggle('sm', !!s);

      if (!maSnimek) return;

      var pocita = pocitane(t);
      pis(el, 'okno', oknoVeta(t));
      kresliBeh(el, t);
      kresliHero(el, t);
      kresliStaty(el, t);
      kresliGraf(el, t, rezim, pocita);
      kresliLidi(el, t, rezim, pocita);
      kresliRepa(el, t);
      kresliFronty(el, t);
      pis(el, 'pata', pataVeta(t));
    },

    tik: function () {}
  };
})();
