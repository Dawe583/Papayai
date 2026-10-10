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

  // Adresy z dat maji jedno pravidlo; bez sdilene hlidky zustanou textem.
  function ODK() { return window.Etalon.odkazy || null; }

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
  var esc = window.Etalon.esc;

  /* MNOŽNÉ ČÍSLO SI TENHLE MODUL NEPÍŠE. Vlastní kusy(n, jedna, dve,
     pet) tu stála do 21. srpna a byla to česká trojice tvarů; anglicky
     jsou tvary dva a pravidlo drží D.kusy(n, jeden, vic) v data.js,
     viz docs/21-slovnik.md, oddíl Množné číslo. D.kusy vrací i číslo,
     takže se nepíše n + ' ' + kusy(...), ale rovnou D.kusy(n, 'commit').
     Nula bere množný tvar: 0 commits, ne 0 commit. */

  /** Účet se pojmenuje jménem člověka, když se najde přes gh
      v nastaveni.lide, jinak se ukáže pod holým přihlašovacím
      jménem. Totéž pravidlo jako Board a Report: nikdo ze souboru
      nevypadne jen proto, že se ho nepodařilo spárovat. */
  function jmeno(gh) {
    var c = gh ? D.clovekPodleGh(gh) : null;
    return c ? c.jm : (gh || '');
  }

  /** Výčet repozitářů do věty: "a/b", "a/b and c/d", "a/b, c/d and e/f".
      Delší výčet se nevypisuje, viz vycetKratce(). */
  function vycet(pole) {
    if (pole.length < 2) return pole.join('');
    return pole.slice(0, -1).join(', ') + ' and ' + pole[pole.length - 1];
  }

  /** Výčet se stropem. Tři jména jsou ještě údaj, osm už je odstavec
      a ten se v boku o 270 bodech láme do pěti řádek. Nad strop se
      místo jmen napíše počet: číslo se přečte, výčet se louská. */
  function vycetKratce(pole) {
    if (pole.length > 3) {
      return D.kusy(pole.length, 'repository', 'repositories');
    }
    return vycet(pole);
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
  // Šířka jednoho znaku v popisku měsíce, při písmu z MRIZKA.popisek
  // (devět bodů). Odhad ze sazby, ne z měření jednotlivého znaku:
  // popisek se podle něj jen posouvá doleva, aby nevypadl za pravý
  // okraj. Zkratka měsíce má tři písmena, tedy kolem sedmnácti bodů.
  /* Odhad šířky jednoho znaku zkratky měsíce při devítibodovém písmu.
     Naměřeno 1. září 2026 na sestavené appce: zkratka Sep měří 17,8
     bodu, tedy 5,93 na znak, ne 5,6. Rozhoduje se podle něj JEN to,
     jestli se popisek na kraji vejde; kam se nakreslí, řeší kotvení
     na konec (viz mrizkaSvg), takže na přesnosti tohohle čísla už
     nevisí přetečení. */
  var MRIZKA_ZNAK = 6;
  // Nejvíc týdnů, které se do mřížky vejdou. Kolik se jich doopravdy
  // nakreslí, řekne délka pocty[]: napevno 53 nechalo při kratší řadě
  // roztaženou mřížku na celý rok, tedy 73 % šířky bílých.
  var MRIZKA_MAX = 53;

  // Zkratky měsíců nad mřížkou a dnů vlevo si tenhle modul NEPÍŠE,
  // bere je z D.MESICE_3 a D.DNY_2 (data.js, oddíl FORMÁTY). Do
  // 21. srpna tu stálo vlastní pole arabských čísel s tečkou, tedy
  // česká sazba data; anglicky se měsíc píše zkratkou (Aug) a druhá
  // tabulka o téže věci by se s formátovou vrstvou dřív nebo později
  // rozešla, viz docs/21-slovnik.md.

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
    // Legacy snapshots can include leading days outside the new 365-day
    // window. Crop the reading copy only; never mutate the stored record.
    if (s.pocty.length > 365) {
      var vynechano = s.pocty.length - 365;
      var zacatek = new Date(s.od + 'T00:00:00Z');
      if (isNaN(zacatek.getTime())) return null;
      var okno = Object.assign({}, s);
      okno.pocty = s.pocty.slice(vynechano);
      okno.od = new Date(zacatek.getTime() + vynechano * 86400000).toISOString().slice(0, 10);
      okno.dnu = 365;
      okno.celkem = okno.pocty.reduce(function (a, n) { return a + (typeof n === 'number' && isFinite(n) ? n : 0); }, 0);
      return okno;
    }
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

  /** Hranice a stupen pres sjednocenou vrstvu 05-graf.js. Mistni kvantil
      zustava jako zaloha bez vrstvy, pocita se pres ni. Mrizka drzi
      pevnych 11 bodu z MRIZKA, na tom se nic nemeni. */
  function prahy(pocty) {
    var g = G();
    if (g && typeof g.hustotaPrahy === 'function') {
      try { return g.hustotaPrahy(pocty); } catch (chyba) {}
    }
    var kladne = pocty.filter(function (x) {
      return typeof x === 'number' && isFinite(x) && x > 0;
    }).sort(function (a, b) { return a - b; });
    if (kladne.length < MRIZKA_DOST) return MRIZKA_PEVNE.slice();
    var p = [1,
      Math.ceil(kvantil(kladne, 0.25)),
      Math.ceil(kvantil(kladne, 0.5)),
      Math.ceil(kvantil(kladne, 0.75))];
    for (var i = 1; i < p.length; i++) {
      if (p[i] <= p[i - 1]) p[i] = p[i - 1] + 1;
    }
    return p;
  }

  /** Stupeň sytosti buňky pres vrstvu. Nula je vlastni stupen. */
  function stupen(n, p) {
    var g = G();
    if (g && typeof g.stupenHustoty === 'function') {
      try { return g.stupenHustoty(n, p); } catch (chyba2) {}
    }
    if (!(n > 0)) return 0;
    for (var i = p.length - 1; i >= 0; i--) if (n >= p[i]) return i + 1;
    return 1;
  }

  /** Hranice stupňů slovy, pro legendu. Stupeň drží celá čísla, takže
      se rozsah píše po jednotkách: 2 až 3, ne 2 až 4. */
  function meze(p) {
    var vse = ['0'];
    for (var i = 0; i < p.length; i++) {
      // Poslední stupeň je otevřený nahoru a píše se plusem, ne slovem:
      // legenda stojí pod mřížkou v jedné řadě a "8 or more" by z pěti
      // vzorků udělalo dva řádky.
      if (i + 1 === p.length) vse.push(p[i] + '+');
      else if (p[i + 1] - 1 <= p[i]) vse.push(String(p[i]));
      // Rozsah spojuje obyčejný spojovník U+002D, ne pomlčka: pomlčky
      // U+2010 az U+2015 a U+2212 build.py v obsahu repozitáře zakazuje.
      else vse.push(p[i] + '-' + (p[i + 1] - 1));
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
  function bunka(u, x, y, popis, index) {
    var tah = 0.5;
    var hrana = MRIZKA_BUNKA - 2 * tah;
    return '<rect class="u' + u + '" x="' + (x + tah) + '" y="' + (y + tah) +
      '" width="' + hrana + '" height="' + hrana +
      '" rx="' + MRIZKA_RADIUS + '"' + (popis ? ' data-bublina="' + esc(popis) +
      '" aria-label="' + esc(popis.replace(/\n/g, ', ')) + '" data-index="' + index + '"' : '') + '/>';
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
    var zacatek = new Date(s.od + 'T00:00:00Z');
    if (isNaN(zacatek.getTime())) return '';
    var posunDne = zacatek.getUTCDay();
    // Kolik týdnů se doopravdy kreslí. Napevno 53 nechalo při kratší
    // řadě mřížku roztaženou na celý rok: u tříměsíčního snímku zbylo
    // 73 % šířky bílých a mřížka tvrdila, že se tři čtvrtiny roku
    // nedělo nic, přitom ty dny v souboru vůbec nejsou.
    var tydnu = Math.min(MRIZKA_MAX, Math.ceil((pocty.length + posunDne) / 7)) || 1;
    var sirka = MRIZKA_VLEVO + tydnu * MRIZKA_ROZTEC - (MRIZKA_ROZTEC - MRIZKA_BUNKA);
    var vyska = MRIZKA_NAHORE + 7 * MRIZKA_ROZTEC - (MRIZKA_ROZTEC - MRIZKA_BUNKA);
    var kod = '';

    // Popisky dnů. Jen pondělí, středa a pátek, jinak by se řádky
    // slily do šedého pruhu. Řádek 0 je neděle, tedy D.DNY_2[0].
    [1, 3, 5].forEach(function (r) {
      var jm = D.DNY_2[r];
      kod += '<text x="0" y="' + (MRIZKA_NAHORE + r * MRIZKA_ROZTEC + MRIZKA_BUNKA - 1) +
        '">' + jm + '</text>';
    });

    var poslednyPopisek = -99;

    for (var i = 0; i < pocty.length; i++) {
      var sloupec = Math.floor((i + posunDne) / 7);
      var radek = (i + posunDne) % 7;
      if (sloupec >= tydnu) break;
      var x = MRIZKA_VLEVO + sloupec * MRIZKA_ROZTEC;
      var y = MRIZKA_NAHORE + radek * MRIZKA_ROZTEC;
      var d = new Date(zacatek.getTime() + i * 86400000);
      var datum = d.toISOString().slice(0, 10);
      var maHodnotu = typeof pocty[i] === 'number' && isFinite(pocty[i]) && pocty[i] >= 0;
      var popisDne = datum + '\n' + (maHodnotu
        ? D.kusy(pocty[i], s.zdroj === 'kalendar' ? 'contribution' : 'commit')
        : 'No data for this day');
      kod += bunka(maHodnotu ? stupen(pocty[i], p) : -1, x, y, popisDne, i);

      // Popisek měsíce patří sloupci, ve kterém měsíc ZAČÍNÁ, ne
      // neděli, která ten sloupec otevírá. Neděle leží před prvním
      // dnem měsíce klidně o šest dní, takže popisek dřív ukazoval na
      // týden, ve kterém ten měsíc ještě nebyl. Dva popisky blíž než
      // tři sloupce od sebe by se dotkly, tak se druhý vynechá:
      // mřížka má být čitelná, ne úplná.
      if ((i === 0 || d.getUTCDate() === 1) && sloupec - poslednyPopisek >= 3) {
        var znacka = D.MESICE_3[d.getUTCMonth()];
        // Šířka značky v bodech: znak zabere při devítibodovém písmu
        // kolem 5,6 bodu, zkratka měsíce má tři znaky. Popisek se smí
        // posunout doleva nejvýš o půl sloupce, tedy do mezery mezi
        // buňkami; větší posun by ukazoval na cizí týden a to je horší
        // než žádný popisek.
        var sirkaZnacky = MRIZKA_ZNAK * znacka.length;
        var xz = Math.min(x, sirka - sirkaZnacky);
        if (xz >= x - MRIZKA_ROZTEC / 2) {
          /* POSUNUTÝ POPISEK SE KOTVÍ NA KONEC, NE NA ODHAD ŠÍŘKY.

             Do vlny 14 se i posunutý popisek kreslil zleva na dopočtené
             xz, tedy na místo spočtené z MRIZKA_ZNAK. Ten odhad je
             odhad: 1. září 2026 spadla brána projdi.js na tom, že
             popisek Sep začal na 748,2 a skončil na 766,0, zatímco
             mřížka měří 765. Skutečná šířka tří znaků je 17,8 bodu,
             odhad říkal 16,8, a o ten jeden bod to přeteklo.

             Zvednout odhad by vadu odsunulo k prvnímu širšímu písmu.
             Kotvení na konec ji ruší: text-anchor end postaví PRAVOU
             hranu textu přesně na sirka, ať jsou glyfy jakkoli široké,
             takže přetéct nemůže z definice. Odhad zůstává jen tam,
             kde na jeho přesnosti nezáleží, tedy v rozhodnutí, jestli
             se popisek vejde vůbec. */
          var naKonec = xz < x;
          kod += '<text x="' + (naKonec ? sirka : (Math.round(xz * 10) / 10)) + '"' +
            (naKonec ? ' text-anchor="end"' : '') + ' y="' +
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
    var celkem = s.celkem || 0;
    var jednotka = s.zdroj === 'kalendar'
      ? D.kusy(celkem, 'contribution')
      : D.kusy(celkem, 'commit');
    return 'Contribution calendar, ' + s.pocty.length + ' recorded days, ' + jednotka +
      ', longest streak ' + D.dnu(serie(s.pocty)) + '.';
  }

  /** Řádek jazyka: jméno vlevo, JEDNO číslo vpravo. Slovo repos je
      jednotka toho čísla, ne druhá informace. */
  function radekJazyka(j) {
    return '<div class="row"><span class="k">' + esc(j.jm) + '</span>' +
      '<span class="v muted">' + D.kusy(j.repu, 'repo') + '</span></div>';
  }

  /** Prstenec jazyků s legendou (kresba.js K.prstenec, legenda ve
      svislém tvaru s procenty; recept legendy z bklit packages/ui/src
      /charts/legend.tsx, @bklitui/ui 0.0.0).

      PROČ. Seznam pod tím říká, kolik repozitářů který jazyk má, ale ne
      jak velký kus roku to je: pět jazyků po jednom repu a jeden jazyk
      s pěti se v seznamu čtou stejně dlouho, protože je to pětkrát
      jeden řádek. Prstenec kreslí poměr a legenda k němu nese procenta,
      ne počty, takže se se seznamem nehádá o tutéž větu. Souhra jde
      oběma směry (kresba.js: najetí na díl zvýrazní kus legendy a
      naopak).

      U JEDINÉHO JAZYKA SE NEKRESLÍ: plný kruh je sto procent a to už
      stojí v jediné řádce seznamu. */
  function kresliJazyky(el, jazyky) {
    var host = q(el, 'rokJazykyPrstenec');
    if (!host) return;
    var K = window.Etalon.kresba;
    if (!K || !K.prstenec || !jazyky || jazyky.length < 2) {
      host.textContent = '';
      delete host.dataset.sig;
      return;
    }
    var sig = jazyky.map(function (j) { return j.jm + ':' + j.repu; }).join('|');
    if (host.dataset.sig === sig) return;
    host.dataset.sig = sig;
    var celkem = jazyky.reduce(function (a, j) { return a + (j.repu || 0); }, 0);
    K.prstenec(host, {
      dily: jazyky.map(function (j) { return { jmeno: j.jm, hodnota: j.repu || 0 }; }),
      stred: String(jazyky.length),
      stredPopis: 'languages',
      jednotka: 'repos',
      legenda: true,
      tvarLegendy: 'svisle',
      procenta: true,
      popis: 'Share of repositories by language, ' + celkem + ' in total'
    });
  }

  /** Řádek repozitáře v Mém roce: jméno vlevo, JEDNO číslo vpravo.

      CO TU STÁLO DO 21. SRPNA: "62 commitů, 3 100 řádků přidáno, 940
      ubráno". Tři čísla na jednom řádku v dráze o 270 bodech se lámou
      do čtyř řádek a člověk je stejně nesrovnává, protože pod sebou
      nestojí ve sloupci. Zbylo číslo, kterým se repozitáře doopravdy
      porovnávají, tedy commity; objem řádků se ptá jinak a odpovídá na
      něj graf v ČELE v poloze Lines.

      Tři významy nuly platí dál. Nedosažitelný repozitář nesmí vypadat
      jako repozitář, kde se nic nedělo, tak místo čísla řekne slovo;
      bezStatistiky se od ok neliší, protože řádky na řádku už nejsou
      a commity v tom stavu platí. */
  function radekMehoRepa(r) {
    var vpravo = r.stav === 'chybi'
      ? 'unreachable'
      : D.cislo(r.commitu);
    return '<div class="row"><span class="k">' + esc(r.repo) + '</span>' +
      '<span class="v muted">' + esc(vpravo) + '</span></div>';
  }

  // ============================================================
  // JISKRA V ŘÁDKU (q-jiskra-radek, knihovna.css:4286)
  //
  // Holá cesta v boxu 120 na 18 a koncová tečka, nic víc. Kresba
  // z kresba.js je jiná rodina (svg.kresba.jiskra) se svou stupnicí,
  // popisky a prázdnem; deset řádků převodu je levnější než třetí
  // druh jiskry v appce. Týž převod má 08-prehled.js, protože Home
  // kreslí touž jiskru nad týmž snímkem; opsat deset řádků je menší
  // zlo než závislost jednoho modulu na druhém přes pořadí sestavení.
  // ============================================================

  function cestaJiskry(hodnoty, sirka, vyska) {
    if (!hodnoty || hodnoty.length < 2) return '';
    var min = Math.min.apply(null, hodnoty);
    var max = Math.max.apply(null, hodnoty);
    var okraj = 2;
    var pas = vyska - okraj * 2;
    var krok = (sirka - okraj * 2) / (hodnoty.length - 1);
    return hodnoty.map(function (h, i) {
      var podil = max === min ? 0.5 : (h - min) / (max - min);
      return (i ? 'L' : 'M') +
        Math.round((okraj + krok * i) * 10) / 10 + ' ' +
        Math.round((okraj + pas - podil * pas) * 10) / 10;
    }).join(' ');
  }

  /** Posledních dvanáct týdnů z denních počtů snímku. Sčítá se po sedmi
      od konce pole, tedy z týchž čísel, ze kterých se kreslí mřížka:
      druhá pravda o roce tím vzniknout nemůže. Rok samých nul jiskru
      nedostane, rovná čára by tvrdila, že se měřilo. */
  function kresliJiskruRoku(el, pocty) {
    var x = q(el, 'rokJiskra');
    if (!x) return;
    var dny = Array.isArray(pocty) ? pocty : [];
    var tydny = [];
    for (var i = Math.max(0, dny.length - 84); i + 6 < dny.length; i += 7) {
      var soucet = 0;
      for (var j = 0; j < 7; j++) soucet += dny[i + j] || 0;
      tydny.push(soucet);
    }
    var d = tydny.some(function (t) { return t > 0; })
      ? cestaJiskry(tydny, 120, 18) : '';
    x.hidden = !d;
    if (!d) { x.innerHTML = ''; return; }
    var konec = d.slice(d.lastIndexOf('L') + 1).trim().split(' ');
    var kod = '<path d="' + d + '"></path>' +
      '<circle cx="' + konec[0] + '" cy="' + konec[1] + '" r="2.5"></circle>';
    if (x.innerHTML !== kod) x.innerHTML = kod;
  }

  function kresliMujRok(el, s) {
    var kalendar = s.zdroj === 'kalendar';
    var celkem = s.celkem || 0;

    pisOdometrem(el, 'rokCelkem', String(celkem));
    kresliJiskruRoku(el, s.pocty);
    var h = q(el, 'rokCelkem');
    if (h) h.setAttribute('aria-label',
      (kalendar ? D.kusy(celkem, 'contribution') : D.kusy(celkem, 'commit'))
      + ' over ' + s.pocty.length + ' recorded days');
    pis(el, 'rokJednotka', (s.neuplne ? 'known ' : '') + (kalendar ? 'contributions' : 'commits') + ' / ' + s.pocty.length + ' days');
    var posledniDen = new Date(new Date(s.od + 'T00:00:00Z').getTime() + (s.pocty.length - 1) * 86400000).toISOString().slice(0, 10);
    pis(el, 'rokObdobi', s.od + ' to ' + posledniDen);
    var nejIndex = s.pocty.indexOf(nejvic(s.pocty));
    var nejDatum = new Date(new Date(s.od + 'T00:00:00Z').getTime() + Math.max(0, nejIndex) * 86400000).toISOString().slice(0, 10);
    pis(el, 'rokDetail', aktivnich(s.pocty) + ' active days · longest streak ' + serie(s.pocty) + ' days');
    pis(el, 'rokNejDen', nejvic(s.pocty) > 0 ? 'Most active: ' + nejDatum : 'No activity recorded in this window');
    var tabulkaDnu = s.pocty.map(function (n, i) {
      var datumDne = new Date(new Date(s.od + 'T00:00:00Z').getTime() + i * 86400000).toISOString().slice(0, 10);
      return '<tr><th scope="row">' + datumDne + '</th><td>' +
        (typeof n === 'number' && isFinite(n) && n >= 0 ? D.cislo(n) : 'Not available') + '</td></tr>';
    }).reverse().join('');
    seznam(q(el, 'rokDnyTabulka'), tabulkaDnu);

    // Hranice stupňů se počítají jednou a kreslí dvakrát, do mřížky
    // i do legendy. Dvě sady prahů o téže mřížce by si dřív nebo
    // později začaly protiřečit.
    var p = prahy(s.pocty);
    var host = q(el, 'mrizka');
    seznam(host, mrizkaSvg(s, p));
    if (window.Etalon.kresba) window.Etalon.kresba.pristupny(host.querySelector('svg.mrizka'));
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

    // Odkud denní čísla jsou. Zkráceno na jednu řádku, ale nesmazáno:
    // kalendář příspěvků a spočítané commity NEJSOU totéž číslo a věta,
    // která to rozlišuje, není opis čísla vedle sebe, je to jediné
    // místo, kde se ten rozdíl dá přečíst. Viz hlavičku preview/gh.js.
    pis(el, 'rokZdroj', s.neuplne
      ? 'Partial commit import. Counts are a lower bound; outlined days have no reliable count. Retry in Connections. Snapshot ' + D.datum(s.kdy) + '.'
      : kalendar
      ? 'Contribution calendar, snapshot ' + D.datum(s.kdy) + '.'
      : 'Counted from reachable repositories, not the profile total. Snapshot '
        + D.datum(s.kdy) + '.');

    pisTise(el, 'rokSerie', String(serie(s.pocty)));
    pisTise(el, 'rokDnu', String(aktivnich(s.pocty)));
    pisTise(el, 'rokNej', String(nejvic(s.pocty)));

    var jazyky = Array.isArray(s.jazyky) ? s.jazyky : [];
    ukaz(el, 'rokJazykyBlok', jazyky.length > 0);
    if (jazyky.length) seznam(q(el, 'rokJazyky'), jazyky.map(radekJazyka).join(''));
    kresliJazyky(el, jazyky);

    var repa = Array.isArray(s.repa) ? s.repa : [];
    ukaz(el, 'rokRepaBlok', repa.length > 0);
    if (repa.length) {
      seznam(q(el, 'rokRepa'), repa.map(radekMehoRepa).join(''));
      // CO TU STÁLO DO 21. SRPNA A PROČ TO ODEŠLO BEZ NÁHRADY: věta
      // "Řádky jen z výchozí větve, commity jen tvoje. Token vidí 12
      // repozitářů, tady jsou ty, na kterých jsi v roce pracoval."
      // První půlka je věta o větvi, tedy doslova ten text, který
      // zadání ze 21. srpna škrtá. Druhá odpovídala na otázku, proč
      // v seznamu nejsou všechny repozitáře, a to je otázka na
      // Připojení, ne na přehled: kolik repozitářů token vidí, se dá
      // změnit jedině tam.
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
    var s = D.datumKratce(t.od) + ': ' + D.kusy(t.commitu, 'commit');
    if (!zamlcRadky) {
      s += ', ' + D.cislo(t.pridano) + ' added, ' + D.cislo(t.ubrano) + ' removed';
    }
    if (typeof t.lidi === 'number') {
      s += ', ' + D.kusy(t.lidi, 'person', 'people');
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

      TVRDÉ MEZERY UVNITŘ KUSŮ ZŮSTÁVAJÍ, i když je datum od 21. srpna
      anglicky. Nejsou od tisíců (ty dělí čárka, viz D.cislo), jsou od
      toho, aby se popisek lámal MEZI údaji a ne uprostřed data: "Aug"
      na konci řádku a "14" na začátku dalšího se čte jako dvě věci,
      ne jako jeden den. Zlom pak nastane jedině na čárkách. */
  function oknoVeta(t) {
    var casti = [];
    if (t.od) casti.push('from ' + D.datumKratce(t.od));
    if (t.dnu) casti.push(D.dnu(t.dnu));
    if (t.kdy) casti.push('snapshot ' + D.datumKratce(t.kdy));
    return casti.map(function (s) {
      return s.replace(/ /g, '\u00a0');
    }).join(', ');
  }

  function kresliHero(el, t) {
    // Jedině součet kořenových tydny[].commitu, tedy lidé v souboru.
    // Nikdy repa[]: sloupce pod heroem jsou z týchž týdnů a přístroj
    // si nesmí protiřečit.
    var soucet = t.tydny.reduce(function (a, x) { return a + x.commitu; }, 0);
    var jednotka = soucet === 1 ? 'commit' : 'commits';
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
      ? 'Team lines per week, added below, removed above'
      : 'Team commits per week, last week in full ink';
    /* Jednotna vrstva: viditelne jednotky a obdobi a cerstvost, tabulka jako
       druha cesta k hodnote vedle tooltipu. Flex v .bars se nemeni. */
    try {
      var gg = G();
      if (gg && typeof gg.popis === 'function') {
        gg.popis(host, {
          titulek: popis,
          jednotka: rezim === 'radky' ? 'lines' : 'commits',
          obdobi: oknoVeta(t),
          cerstvost: t.kdy ? 'Snapshot ' + D.datumKratce(t.kdy) : ''
        });
      }
      if (gg && typeof gg.tabulka === 'function') {
        gg.tabulka(host, t.tydny.map(function (x) {
          return { popis: D.datumKratce(x.od),
            hodnota: rezim === 'radky'
              ? (D.cislo(x.pridano) + ' added, ' + D.cislo(x.ubrano) + ' removed')
              : D.kusy(x.commitu, 'commit') };
        }), { nadpis: 'Team by week' });
      }
    } catch (chyba) {
      if (host.getAttribute('aria-label') !== popis) host.setAttribute('aria-label', popis);
    }

    // CO TU STÁLO DO 21. SRPNA a proč to odešlo: věta "Počítají se jen
    // řádky z výchozí větve, takže práce na dosud nesloučené větvi má
    // commity, ale nula řádků." Je to věta o větvi, tedy doslova ten
    // text, který David označil za úplně zbytečný, a stála pod grafem
    // pokaždé, když se přepnulo na Lines. Slot vetaRadky ve fragmentu
    // zanikl s ní.
    //
    // Věta o počítaných řádcích zůstává, protože NEOPISUJE číslo vedle
    // sebe: říká, že sloupec je nižší, než jaká je pravda, a to se
    // z grafu poznat nedá. Kreslí se jen v poloze Lines a jen tehdy,
    // když nějaký repozitář ve stavu bezStatistiky doopravdy je.
    var maPocita = rezim === 'radky' && pocita.length > 0;
    ukaz(el, 'vetaPocita', maPocita);
    if (maPocita) {
      pis(el, 'vetaPocita', 'Lines for ' + vycetKratce(pocita) +
        ' are still being counted.');
    }
    kresliPocitaKostru(el, maPocita);
  }

  /** Kostra pásu sloupců, dokud GitHub počítá řádky (kresby.js
      kostraGrafu, tvar sloupce, dvanáct sloupců s pulzem 2,2 s).

      PROČ. Věta pod grafem říkala slovem, že řádky ještě nejsou, ale na
      místě, kde se ta čísla kreslí, nestálo nic: sloupce byly nulové,
      tedy k nerozeznání od poctivé nuly. Nula je stav, ne výsledek
      (pravidlo 2 z hlavičky souboru), a kostra je přesně ten tvar,
      který stav neurčité doby umí ukázat. Smyčka je povolená jen
      u čekání a P.hlidejSmycky ji zastaví mimo obraz.

      HOSTITEL SE VYPRÁZDNÍ, JAKMILE ČÍSLA PŘIJDOU: kostra, která
      zůstane pod hotovým grafem, tvrdí, že se pořád čeká. */
  function kresliPocitaKostru(el, zapnout) {
    var host = q(el, 'pocitaKostra');
    if (!host) return;
    var K2 = window.Etalon.kresby;
    if (!zapnout || !K2 || !K2.kostraGrafu) {
      if (host.dataset.stoji) {
        host.textContent = '';
        host.className = 'mt2';
        host.removeAttribute('data-kostra-graf');
        delete host.dataset.stoji;
      }
      host.hidden = true;
      return;
    }
    host.hidden = false;
    if (host.dataset.stoji) return;
    host.dataset.stoji = '1';
    K2.kostraGrafu(host, { tvar: 'sloupce', popisek: false });
    var P2 = window.Etalon.pohyb;
    if (P2 && P2.hlidejSmycky) P2.hlidejSmycky(host);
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

  /* CO TU STÁLO DO 21. SRPNA A PROČ TO ODEŠLO CELÉ.
     Funkce subCloveka() skládala pod každé jméno větu "Naposledy 15. 8.
     ve větvi claude/graphify-install-setup-vjir16 v Dawe583/dsakapp.
     1 sloučený PR, 3 dny práce." Zadání ze 21. srpna ji jmenuje
     doslova: "ten text o kazdem branchi, commitu a pushi je uplne
     zbytecne, chci to mit co nejvice smysluplne vsude a hlavne
     jednoduche."

     Po lidech je matice, ne kartotéka. Řádek nese jméno a číslo, pod
     ním řadu týdnů, a to je celá odpověď na otázku "kdo kolik dělal".
     Kde se pracovalo, je otázka na jiný přístroj (fronta pull requestů
     níž jmenuje repozitář u každé položky) a jméno větve je adresa,
     ne údaj: v boku o 270 bodech se lámalo do tří řádek a nikdo podle
     něj nikam neťukal.

     Součty PR, revizí a zavřených issues se neztratily, stojí za celý
     tým v tichých číslech v BOKU (stSloucene az stIssues). Jediné,
     co odešlo bez náhrady, je jméno větve a den poslední práce. */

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

  /** Řádek člověka: jméno vlevo, číslo vpravo, pod tím řada týdnů.
      Žádný podřádek, viz poznámku o subCloveka() výš. */
  function radekCloveka(c, i) {
    return '<div class="clovek">' +
      // JMÉNO JE SPOUŠŤ VIZITKY, viz vizitkaCloveka() níž. Cesta ani
      // ťuknutí na řádek tím nevzniká: matice zůstává čtením, tlačítko
      // otevírá jenom kartičku nad stránkou.
      '<div class="radek"><span class="txt">' +
      '<button class="q-vizitka-spoust" type="button" data-karta="#gh-vizitka-' + i + '">' +
      esc(jmeno(c.gh)) + '</button></span>' +
      '<span class="side txt tab">' + esc(D.cislo(c.commitu)) + '</span></div>' +
      (maCoUkazat(c)
        ? '<div class="spark" data-pruh="' + i + '" aria-hidden="true"></div>'
        : '') +
      '</div>';
  }

  /** VIZITKA POD JMÉNEM (q-vizitka, etalon.css:7158, značka data-karta,
      chování soucastky.js nad Radix HoverCard 1.1.23).

      PROČ. Matice odpovídá na otázku KDY se pracovalo a číslo vedle
      jména na KOLIK; objem v řádcích je pod přepínačem, tedy vidět
      jenom v jedné ze dvou poloh, a nejsilnější týden se z pěti nízkých
      sloupků čte hádáním. Vizitka obojí vrátí a nebere v seznamu ani
      bod, protože leží nad stránkou.

      NIC NOVÉHO SE NEPOČÍTÁ: přidáno a ubráno jsou součty týchž
      lide[].tydny, ze kterých se kreslí matice i hlavní graf, a
      nejsilnější týden je maximum téže řady. Účet, který za okno
      neudělal nic, to řekne větou; nula sečtená z prázdné řady a nula
      z chybějícího souboru nejsou totéž, ale tady je řada vždycky,
      takže je to poctivá nula.

      ID JE POŘADÍ, ne přihlašovací jméno: jméno účtu je cizí text
      a v selektoru by se muselo escapovat. */
  function vizitkaCloveka(c, i) {
    var pridano = 0, ubrano = 0, nej = 0, nejTyden = '';
    c.tydny.forEach(function (t) {
      pridano += t.pridano || 0;
      ubrano += t.ubrano || 0;
      if ((t.commitu || 0) > nej) { nej = t.commitu || 0; nejTyden = t.od || ''; }
    });
    var radky = [
      ['Commits', D.cislo(c.commitu || 0)],
      ['Lines added', D.cislo(pridano)],
      ['Lines removed', D.cislo(ubrano)]
    ];
    var pata = nej
      ? ('Busiest week ' + (nejTyden ? D.datumKratce(nejTyden) + ', ' : '') +
         D.kusy(nej, 'commit'))
      : 'Nothing in this window';
    return '<div class="q-vizitka" id="gh-vizitka-' + i + '" hidden>' +
      '<span class="q-osoba"><span class="telo">' +
      '<span class="jmeno">' + esc(jmeno(c.gh)) + '</span>' +
      '<span class="popis">GitHub account, file window</span>' +
      '</span></span>' +
      '<div class="telo"><div class="list tight">' +
      radky.map(function (x) {
        return '<div class="row"><span class="k">' + x[0] + '</span>' +
          '<span class="v tab">' + esc(x[1]) + '</span></div>';
      }).join('') +
      '</div></div>' +
      '<div class="pata">' + esc(pata) + '</div></div>';
  }

  function kresliLidi(el, t, rezim, pocita) {
    ukaz(el, 'sekceLide', t.lide.length > 0);
    var host = q(el, 'lide');
    if (!host || !t.lide.length) return;

    // Kostra řádků se skládá jedním zápisem a jen při změně dat.
    // Přepnutí režimu ji nechává stát a mění jen výšky dílků níž.
    // Vzory vizitek stojí ZA maticí, ne v ní: klon si soucastky.js
    // vytáhne nad stránku a uvnitř řádku by se s ním tahal i pruh
    // týdnů. Skryté, takže na desce nestojí ani bod.
    seznam(host, t.lide.map(radekCloveka).join('') +
      t.lide.map(vizitkaCloveka).join(''));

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

    kresliPrstenceLidi(el, t);
  }

  /** Prstence po lidech nad maticí (bklit radial-chart.tsx,
      @bklitui/ui 0.0.0; K2.prstence z preview/kresby.js).

      PROČ VEDLE MATICE, KTERÁ TAM UŽ JE. Matice odpovídá na otázku KDY:
      každý řádek je pět nízkých sloupků po týdnech a z něj se pozná,
      kdo kdy pracoval. Otázku KDO Z TOHO KOLIK se z ní čte špatně,
      protože se poměr musí sečíst očima přes všechny týdny; prstenec
      ji kreslí přímo, každý člověk proti nejvyššímu součtu, střed nese
      součet za tým.

      JEN NAD DVĚMA A VÍC LIDMI. U jednoho účtu je prstenec plný kruh
      bez informace a stejné číslo stojí o řádek níž. Nejvýš čtyři drží
      sama kresba (pátý by měl poloměr pod 16 bodů), zbytek slévá do
      Others. Podpis dat brání překreslení při každém zápisu do appky:
      bez něj by příchod naskočil znovu na stojícím obrazu. */
  function kresliPrstenceLidi(el, t) {
    var host = q(el, 'lidePrstence');
    if (!host) return;
    var K2 = window.Etalon.kresby;
    var lide = (t && Array.isArray(t.lide)) ? t.lide : [];
    if (!K2 || !K2.prstence || lide.length < 2) {
      host.textContent = '';
      delete host.dataset.sig;
      return;
    }
    var nej = lide.reduce(function (a, c) { return Math.max(a, c.commitu || 0); }, 0);
    if (!nej) { host.textContent = ''; delete host.dataset.sig; return; }
    var sig = lide.map(function (c) { return c.gh + ':' + (c.commitu || 0); }).join('|');
    if (host.dataset.sig === sig) return;
    host.dataset.sig = sig;
    K2.prstence(host, {
      rady: lide.slice().sort(function (a, b) {
        return (b.commitu || 0) - (a.commitu || 0);
      }).map(function (c) {
        return { jmeno: jmeno(c.gh), hodnota: c.commitu || 0, max: nej };
      }),
      popis: 'Commits by person over the file window, against the busiest one'
    });
    // PRSTENCE SE PŘEKRESLOVALY DO PRÁZDNA a tohle je ta oprava.
    // kresby.js si v pripravHosta() píše na hostitele data-kresba=
    // "prstence" a jeho navesit() pak každý takový prvek BEZ značky
    // hotovo překreslí z prázdných dat. Naměřeno Playwrightem na 402
    // se zkušebním tym.json (tři účty, 57, 41 a 7 commitů): první
    // volání vykreslilo svg.kresba.prstence 168 na 168, druhé volání
    // z navesit() s rady = null nechalo v hostiteli
    // <p class="graf-prazdno">Nothing to show yet</p>, takže na
    // obrazovce nestál ani jeden prstenec. Se značkou tam stojí tři.
    // Kořenová oprava (tutéž značku psát rovnou v pripravHosta) patří
    // do preview/kresby.js a je v závěrečné zprávě.
    host.setAttribute('data-kresba-hotovo', '1');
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

  /** Řádek repozitáře: JMÉNO VLEVO, JEDNO ČÍSLO VPRAVO.

      CO TU STÁLO DO 21. SRPNA. Řádek nesl podřádek "3 100 řádků
      přidáno, 940 ubráno, 2 lidé, naposledy 14. 8." a vpravo "62
      commitů", tedy čtyři čísla a datum na jednom řádku v dráze
      o 270 bodech. Změřeno: lámalo se to do čtyř řádek a David to
      jmenoval jako zbytečnou informaci.

      Zbylo jméno a commity. Jednotku nese hlava oddílu, ne každý
      řádek: slovo "commits" dvanáctkrát pod sebou není informace,
      je to tapeta, a bez něj se čísla srovnají do sloupce.

      Tři významy nuly (tym/README.md) drží dál, jen tišeji. Repozitář,
      na který se nedosáhlo, dostává čárkovaný rám a místo čísla slovo:
      nedosažitelný repozitář nesmí vypadat jako repozitář, kde se nic
      neděje. Stav bezStatistiky se od ok neliší, protože řádky na
      řádku už nejsou a commity v tom stavu platí. */
  var SIPKA_STROMU =
    '<i class="sipka" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18"' +
    ' fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></i>';

  /** Byl tento uzel ve stromu rozbaleny naposledy? Odpovídá stav, který
      si drží preview/soucastky.js, ne data v repu. Bez soucastky.js
      (v testech) je odpověď ne, tedy všechno zavřené jako předtím. */
  function jeRozbalenaVStromu(klic) {
    var K = window.Etalon && window.Etalon.soucastky;
    if (!K || typeof K.stromJeRozbaleny !== 'function') return false;
    return K.stromJeRozbaleny(klic);
  }

  /** Čísla, která se do řádku nevešla, jako děti uzlu. Vypisují se jen
      ta nenulová: nula u sloučených PR znamená "žádný se nesloučil"
      a to už řekne to, že řádek chybí, kdežto šest nul pod sebou je
      prázdno napsané šestkrát. Řádky bez čísel dostane uzel bez šipky,
      protože rozbalovat prázdno je slib pro nikoho. */
  function detailRepa(r) {
    var pary = [
      ['Lines added', r.pridano],
      ['Lines removed', r.ubrano],
      ['Merged', r.prSloucenych],
      ['Open', r.pr],
      ['Reviews', r.revizi],
      ['Closed issues', r.issuesZavrenych]
    ].filter(function (x) { return (x[1] || 0) > 0; });
    // Stav bezStatistiky znamená, že GitHub řádky teprve počítá; nula
    // v nich není výsledek a věta to musí říct, jinak by strom tvrdil,
    // že se nic nepsalo.
    if (r.stav === 'bezStatistiky') {
      pary = pary.filter(function (x) { return x[0].indexOf('Lines') !== 0; });
      pary.unshift(['Lines', 'still counting']);
    }
    return pary;
  }

  function radekRepa(r, i) {
    var prvni = i === 0 ? '0' : '-1';
    if (r.stav === 'chybi') {
      // Nedosažitelný repozitář nemá co rozbalovat: bez šipky, bez
      // podstromu, čárkovaný rám a místo čísla slovo. Tři významy nuly
      // (tym/README.md) tím drží dál.
      return '<li class="item dira" role="treeitem" aria-selected="false" tabindex="' + prvni + '">' +
        '<span class="q-strom-radek"><span class="txt">' + esc(r.repo) + '</span>' +
        '<span class="side txt">unreachable</span></span></li>';
    }
    var deti = detailRepa(r);
    var hlava = '<span class="q-strom-radek">' + (deti.length ? SIPKA_STROMU : '') +
      '<span class="txt">' + esc(r.repo) + '</span>' +
      '<span class="side txt tab">' + esc(D.cislo(r.commitu)) + '</span></span>';
    if (!deti.length) {
      return '<li class="item" role="treeitem" aria-selected="false" tabindex="' + prvni + '">' +
        hlava + '</li>';
    }
    // KLÍČ REPOZITÁŘE. Seznam se kreslí znovu při každém načtení
    // a řazení se mění, jméno však ne, takže jméno je klíč, který
    // přežije překres (759). Stav si drží preview/soucastky.js v paměti.
    var klic = 'repa:' + r.repo;
    var otevrena = jeRozbalenaVStromu(klic);
    return '<li class="item" role="treeitem" data-strom-klic="' + esc(klic) + '"' +
      ' aria-expanded="' + (otevrena ? 'true' : 'false') + '" aria-selected="false"' +
      ' tabindex="' + prvni + '">' + hlava +
      '<ul role="group"' + (otevrena ? '' : ' hidden') + '>' +
      deti.map(function (x) {
        var cislo = (typeof x[1] === 'number') ? D.cislo(x[1]) : x[1];
        var tab = (typeof x[1] === 'number') ? ' tab' : '';
        return '<li role="treeitem" aria-selected="false" tabindex="-1">' +
          '<span class="q-strom-radek"><i class="tec"></i>' +
          '<span class="txt">' + esc(x[0]) + '</span>' +
          '<span class="side txt' + tab + '">' + esc(cislo) + '</span></span></li>';
      }).join('') +
      '</ul></li>';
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
    // Vstupni mycka nenahrazuje hlidku u DOM: data muze dodat i import.
    var odk = ODK();
    var adresa = odk ? odk.odkaz(x.url) : '';
    // Odkaz nese obě třídy schválně. q-odkaz je součástka z knihovny,
    // .txt je sazba etalonu a k ní se váže pravidlo obrazovky, které
    // drží podtržení VIDITELNÉ I BEZ NAJETÍ: na dotykovém displeji
    // žádný hover není a q-odkaz sám podtrhává až při najetí, takže by
    // z odkazu na dotyku nezbylo žádné znamení. Zkouší to projdi.js.
    return adresa
      ? '<a class="q-odkaz txt" href="' + esc(adresa) + '" target="_blank" rel="noreferrer noopener">' + text + '</a>'
      : '<span class="txt">' + text + '</span>';
  }

  /* CO TU STÁLO DO 21. SRPNA: objemPolozky(), která pod každou položku
     fronty psala "19 000 řádků přidáno, 300 ubráno, i z větví pull
     requestů". Odešla celá i s dovětkem o větvích.

     Fronta odpovídá na otázku "co na koho čeká", ne "jak velké to je".
     Objem se ptá jinak a je vidět v grafu v ČELE; dovětek o tom, že
     řádky z PR jsou jiné číslo než řádky u člověka, byl potřeba jedině
     proto, že tady ta čísla stála. Když čísla odejdou, odejde i on. */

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
    casti.push(x.revizi ? D.kusy(x.revizi, 'review') : 'self merged');
    return {
      cas: 'merged ' + D.datumKratce(x.kdy),
      hlava: hlavaPolozky(x),
      sub: ['<div class="sub">' + esc(casti.join(', ')) + '</div>']
    };
  }

  function bodOtevreneho(x) {
    var casti = [];
    if (x.kdo) casti.push(jmeno(x.kdo));
    if (x.revize) casti.push('review: ' + jmeno(x.revize));
    return {
      cas: x.dnu ? 'open ' + D.dnu(x.dnu) : 'open',
      hlava: hlavaPolozky(x),
      sub: [casti.length ? '<div class="sub">' + esc(casti.join(', ')) + '</div>' : '']
    };
  }

  function bodIssue(x) {
    var casti = [];
    if (x.kdo) casti.push(jmeno(x.kdo));
    return {
      cas: x.dnu ? 'open ' + D.dnu(x.dnu) : 'open',
      hlava: hlavaPolozky(x),
      sub: [casti.length ? '<div class="sub">' + esc(casti.join(', ')) + '</div>' : '']
    };
  }

  function kresliFronty(el, t) {
    // JEDNO ČÍSLO NA ŘÁDEK. Do 21. srpna tu stálo "3 sloučené,
    // 2 otevřené", tedy dvě čísla na jednom řádku v dráze o 270 bodech,
    // a to sloučené je přitom o kus výš mezi tichými čísly (stSloucene).
    // Řádek fronty odpovídá na otázku "co čeká", a to je počet
    // otevřených. Zbytek je za ťuknutím.
    pis(el, 'prSouhrn', t.pr.length + ' open');
    // Hotová práce první: sloučené od nejčerstvějšího, pak otevřené od
    // nejstaršího. Osa to pořadí jen kreslí, seřadila ho čtečka.
    var pr = t.sloucene.map(bodSlouceneho).concat(t.pr.map(bodOtevreneho));
    seznam(q(el, 'prVypis'), osa(pr) || prazdnaOsa('No pull request in this window'));

    pis(el, 'issuesSouhrn', t.issues.length + ' open');
    seznam(q(el, 'issuesVypis'),
      osa(t.issues.map(bodIssue)) || prazdnaOsa('No assigned issue'));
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
    if (stari <= 1) { slovo = 'fresh'; trida = 'uspech'; }
    else if (stari <= 4) { slovo = 'ageing'; trida = ''; }
    else { slovo = 'expires soon'; trida = 'pozor'; }
    pis(el, 'behStav', slovo);
    pis(el, 'behStari', Math.min(stari, LHUTA) + ' of ' + LHUTA + ' days');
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

  /** Pata: odkud čísla jsou, jednou řádkou.

      CO TU STÁLO DO 21. SRPNA: tři věty za sebou, tedy "Čísla sbírá
      práce v Actions jednou denně, appka na GitHub nesahá. Řádky
      z acme/api GitHub teprve počítá, commity platí. Na acme/mobil se
      nedosáhlo, jeho čísla v souhrnu nejsou." V dráze o 270 bodech to
      byl odstavec na sedm řádek a dvě ze tří vět opakovaly, co je
      vidět: repozitář, na který se nedosáhlo, má v seznamu čárkovaný
      rám a slovo unreachable, a věta o počítaných řádcích stojí pod
      grafem, kterého se týká.

      Zbylo, odkud čísla jsou, protože to z ničeho na obrazovce
      poznat nejde. */
  function pataVeta() {
    return 'Collected by Actions, once a day.';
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
    popisky: meze,
    /** Celá mřížka jedním řetězcem SVG. Bere snímek a prahy. */
    svg: mrizkaSvg,
    /** Legenda pod mřížku, pět vzorků s hranicemi číslem. */
    legenda: legendaHtml,
    /** Nejdelší série dnů po sobě, ve kterých se něco stalo. */
    serie: serie
  };

  // ============================================================
  // LG PROVOZNI POHLED
  //
  // Tri oddily pod pristupem: prehled, aktivita a stav dat. Cte se ze
  // souboru z Actions a ze snimku, nic se neuklada a nic se nehadá.
  // Kdo je filtr na displeji, pritomnost se nemeri. Cisla se ukazuji
  // jen se stanim, prazdno nese .neu-card-well a stav .neu-chip. Oddily jsou
  // ke cteni, zadne nove cile dotyku tim nevznikaji.
  // ============================================================

  function lgPrehledHtml(t) {
    if (!t || !t.kdy) return '<div class="neu-card-well">No GitHub snapshot</div>';
    var kod = '';
    var lide = Array.isArray(t.lide) ? t.lide : [];
    if (lide.length) {
      kod += '<div class="neu-card">' + lide.slice(0, 8).map(function (c) {
        return '<div class="lg-radek"><span class="lg-jmeno">' + esc(jmeno(c.gh)) + '</span>' +
          '<span class="lg-vedle">' + esc(D.cislo(c.commitu || 0)) + '</span></div>';
      }).join('') +
        '<span class="lg-sub">Commits in the file window. Roles are not in the file.</span></div>';
    }
    var aktivni = (Array.isArray(t.repa) ? t.repa : []).filter(function (r) {
      return r && r.stav !== 'chybi' && (r.commitu || 0) > 0;
    });
    if (aktivni.length) {
      kod += '<div class="neu-card">' + aktivni.slice(0, 6).map(function (r) {
        return '<div class="lg-radek"><span class="lg-jmeno">' + esc(r.repo) + '</span>' +
          '<span class="lg-vedle">' + esc(D.cislo(r.commitu || 0)) + '</span></div>';
      }).join('') +
        '<span class="lg-sub">Active repositories in the file window.</span></div>';
    }
    return kod || '<div class="neu-card-well">No GitHub snapshot</div>';
  }

  function lgAktivitaHtml(t) {
    if (!t || !t.kdy) return '<div class="neu-card-well">No activity yet</div>';
    var polozky = [];
    (t.sloucene || []).forEach(function (x) {
      if (!x) return;
      polozky.push({ kdy: x.kdy || '', herec: jmeno(x.kdo) || 'Unknown account',
        text: 'merged ' + (x.repo ? x.repo + ' ' : '') + (x.nadpis || 'pull request') });
    });
    (t.pr || []).forEach(function (x) {
      if (!x) return;
      polozky.push({ kdy: '', herec: jmeno(x.kdo) || 'Unknown account',
        text: 'open ' + (x.repo ? x.repo + ' ' : '') + (x.nadpis || 'pull request') +
          (x.dnu ? ', open ' + D.dnu(x.dnu) : '') });
    });
    (t.issues || []).forEach(function (x) {
      if (!x) return;
      polozky.push({ kdy: '', herec: jmeno(x.kdo) || 'Unknown account',
        text: 'issue ' + (x.repo ? x.repo + ' ' : '') + (x.nadpis || 'issue') +
          (x.dnu ? ', open ' + D.dnu(x.dnu) : '') });
    });
    polozky.sort(function (a, b) {
      if (!!a.kdy !== !!b.kdy) return a.kdy ? -1 : 1;
      if (a.kdy !== b.kdy) return a.kdy < b.kdy ? 1 : -1;
      return 0;
    });
    var vybrane = polozky.slice(0, 8);
    if (!vybrane.length) return '<div class="neu-card-well">No activity yet</div>';
    return '<div class="neu-card">' + vybrane.map(function (x) {
      var cas = '';
      try { cas = x.kdy ? D.datumKratce(x.kdy) : ''; } catch (e) {}
      return '<div class="lg-radek"><span class="lg-jmeno">' + esc(x.herec + ': ' + x.text) + '</span>' +
        (cas ? '<span class="lg-vedle">' + esc(cas) + '</span>' : '') + '</div>';
    }).join('') +
      '<span class="lg-sub">Queues with links stay above.</span></div>';
  }

  function lgStaleSlovo(st) {
    if (st < 0) return 'missing';
    if (st <= 1) return 'fresh';
    return st <= 4 ? 'ageing' : 'stale';
  }

  function lgStaleHtml(t, s) {
    var maTym = !!(t && t.kdy);
    var maSnimek = !!s;
    if (!maTym && !maSnimek) {
      return '<div class="lg-chipy"><span class="neu-chip">No connection state</span></div>';
    }
    var kod = '<div class="lg-chipy">';
    if (maTym) {
      var st = stariDnu(t.kdy);
      var kdy = '';
      try { kdy = t.kdy ? ', collected ' + D.datum(t.kdy) : ''; } catch (e) {}
      kod += '<span class="neu-chip">' + esc('Team file ' + lgStaleSlovo(st) + kdy) + '</span>';
    }
    if (maSnimek) {
      var st2 = -1;
      try { st2 = stariDnu(s.kdy); } catch (e) {}
      var kdy2 = '';
      try { kdy2 = s.kdy ? ', snapshot ' + D.datum(s.kdy) : ''; } catch (e) {}
      kod += '<span class="neu-chip">' + esc('My year ' + lgStaleSlovo(st2) + kdy2) + '</span>';
    }
    kod += '</div>';
    return kod + '<span class="lg-sub">Rows above carry the same age. No presence is tracked.</span>';
  }

  // ============================================================
  // OBRAZOVKA
  // ============================================================

  O.github = {

    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var cil = e.target.closest('[data-akce]');
        if (!cil) return;
        if (cil.dataset.akce === 'rezim') { prepni(el, cil.dataset.id); return; }
        if (cil.dataset.akce === 'fronta') {
          // PŘÍKAZ Z LIŠTY MÍŘÍ NA ŘÁDEK V BOKU, ne na sebe. Stav
          // rozbalení nese ten řádek (aria-expanded) a je to jediné
          // místo, kde je vidět; kdyby si ho položka nabídky nastavila
          // sama, měla by obrazovka dva prvky, které o jedné frontě
          // tvrdí každý něco jiného. Nabídka proto najde svůj řádek
          // a přeťukne ho, a rovnou k němu doroluje, protože fronta
          // leží v BOKU na konci desky a na 402 je pod ohybem.
          var vBoku = el.querySelector('.item[data-akce="fronta"][data-id="' +
            cil.dataset.id + '"]');
          var radek = vBoku || cil;
          rozbal(el, radek);
          if (vBoku && vBoku !== cil && vBoku.scrollIntoView) {
            vBoku.scrollIntoView({ block: 'nearest' });
          }
        }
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
      // Tělo týmu stojí ve třech kusech: ČELO nese hero, graf a matici
      // lidí, dva BOKY nesou tichá čísla s repozitáři a fronty s patou.
      // Všechny tři se schovávají naráz, jinak by nad prázdným souborem
      // zůstal v postranní dráze viset zástupný opis z galerie.
      //
      // PROČ DVA BOKY A NE JEDEN. Stolní plocha je od 21. srpna
      // modulární sloupec 270 (docs/20-upgrade.md, rozhodnutí 1): ČELO
      // bere dva sloupce a KAŽDÝ .deska-bok jeden, takže se na 1920
      // zaplní pět sloupců jedině tehdy, když jsou boky tři. Tři jsou:
      // Můj rok, tým a fronty. Na telefonu a na úzkém stole stojí pod
      // sebou v jedné dráze, tedy dnešní stav, a shoda telefonu se
      // stolem tím zůstává na nule: obsah je na obou zařízeních týž,
      // liší se jen počet drah, a to shoda.js dovoluje.
      ukaz(el, 'telo', maSnimek);
      ukaz(el, 'teloBok', maSnimek);
      ukaz(el, 'teloFronty', maSnimek);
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
      pis(el, 'pata', pataVeta());
      seznam(q(el, 'lgPrehled'), lgPrehledHtml(t));
      seznam(q(el, 'lgAktivita'), lgAktivitaHtml(t));
      seznam(q(el, 'lgStale'), lgStaleHtml(t, s));
    },

    tik: function () {}
  };
})();
