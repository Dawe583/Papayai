/* ============================================================
   Papayai, Home.

   Domovská obrazovka. Značky drží preview/screens/36-prehled.html,
   tenhle soubor do nich píše čísla.

   CO TENHLE MODUL NEPOČÍTÁ. Nic. Ani jedno číslo na téhle desce
   nevzniká tady: peníze počítá D.penize(), runway D.vyhled(), práci
   D.zive(), Inbox D.nezarazene(), nálezy D.radarStav() a mřížku roku
   kreslí window.Etalon.mrizka z 72-github.js. Home je čtečka, ne
   počítadlo, a je to jediné pravidlo, které tuhle obrazovku drží
   při životě: v okamžiku, kdy si tady někdo spočítá vlastní číslo,
   začne přístroj o téže věci tvrdit dvě věci naráz. Přesně na tohle
   umřel Panel.

   PROČ SE TŘI ČÍSLA BEROU ZE TŘÍ MODULŮ A NE Z JEDNOHO SOUHRNU.
   Souhrn by byl čtvrté místo, kde ta čísla bydlí. Volání funkcí, které
   už mají svého vlastníka, stojí jeden průchod polem a dá se od
   vlastníka odečíst pohledem, kdežto souhrn by se musel držet v souladu
   ručně.

   PRÁZDNÝ STAV JE HLAVNÍ STAV. Nula není chyba a nikde se nehlásí
   červeně. Jediná barva na desce je poplach v hlášení nahoře, a to je
   schované, dokud D.hori() nic nevrátí, plus zelená v mřížce, kde barva
   znamená hustotu dne.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  // Pohyb je volitelný stejně jako všude jinde: sestavení bez pohyb.js
  // je legitimní a náhrady končí ve stejném stavu, jen okamžitě.
  var P = window.Etalon.pohyb || {
    lamely: function () {},
    prijel: function () {}
  };

  /** Mřížka příspěvků. Bydlí v 72-github.js a moduly se skládají
      v pořadí jmen, takže se na ni nesmí sáhnout dřív než při kreslení.
      Sestavení bez toho modulu je legitimní: deska pak umí všechno
      kromě mřížky a řekne to větou místo pádu. */
  function M() { return window.Etalon.mrizka || null; }

  /** Činnost z GitHubu. Čtenář bydlí v app.js, který se skládá až za
      moduly. Chybějící soubor není chyba, je to prázdno. */
  function tym() {
    var z = window.Etalon.zvenku;
    if (z && typeof z.tym === 'function') return z.tym();
    return { kdy: '', pr: [] };
  }

  // ============================================================
  // NÁŘADÍ
  // ============================================================

  function q(el, klic) { return el ? el.querySelector('[data-p="' + klic + '"]') : null; }

  /** Zápis textu jen tehdy, když se opravdu liší. Kresli() běží při
      každé změně dat a zbytečný zápis by shodil výběr textu pod prstem. */
  function pis(el, klic, text) {
    var x = q(el, klic);
    if (x && x.textContent !== text) x.textContent = text;
    return x;
  }

  function ukaz(el, klic, ano) {
    var x = q(el, klic);
    if (x) x.hidden = !ano;
    return x;
  }

  /** Vnitřek prvku jedním řetězcem, a jen když se liší. Řetězec skládá
      modul mřížky ze svých vlastních čísel, nic cizího do něj
      nevstupuje. */
  function seznam(x, kod) {
    if (x && x.innerHTML !== kod) x.innerHTML = kod;
  }

  /** Počet do řádku rozcestníku. Nula se píše nulou, ne pomlčkou ani
      prázdnem: prázdné místo vypadá jako nenačtený řádek, kdežto nula
      je odpověď. Řádek se zároveň ztlumí, ať je na první pohled vidět,
      kde se nic nestalo. */
  function pocet(el, klic, n) {
    var x = pis(el, klic, D.cislo(n));
    var radek = x && x.closest ? x.closest('.q-polozka') : null;
    if (radek) radek.classList.toggle('prazdny', !n);
  }

  /** Runway v TÝDNECH, tedy v téže jednotce, jakou má obrazovka Runway.
      Dny by byly druhá jednotka pro touž věc a člověk by pak na dvou
      obrazovkách viděl dvě různá čísla o jednom runwayi.

      Dvě polohy jsou schválně slovem, ne číslem. Bez zadaného zůstatku
      se runway spočítat nedá a nula by lhala, že jsou peníze došlé;
      nad dvanáct měsíců simulace nevidí a vymyšlené číslo by bylo
      horší než přiznání. Obojí dělá i obrazovka Runway sama. */
  function runway(v) {
    if (!v || !v.maZustatek) return { n: 'Neví se', jm: 'Runway bez zůstatku' };
    if (v.runwayTydnu === null || v.runwayTydnu === undefined) {
      return { n: 'Přes rok', jm: 'Runway' };
    }
    var t = v.runwayTydnu;
    return { n: D.cislo(t), jm: t === 1 ? 'Týden runwaye'
      : (t >= 2 && t <= 4 ? 'Týdny runwaye' : 'Týdnů runwaye') };
  }

  // ============================================================
  // BLOKY DESKY
  // ============================================================

  /** Co hoří. D.hori() vrací tři důvody, kvůli kterým smí appka
      zazvonit; víc jich být nemá a Home si žádný nepřidává.

      Vypisuje se první a počet zbylých, ne celý seznam. Deska má být
      stručná a hořící věci mají vlastní obrazovky, na které se z nich
      ťukne; seznam pěti poplachů na domovské obrazovce je hromádka,
      ne přehled. */
  function kresliHori(el) {
    var h = [];
    try { h = D.hori() || []; } catch (e) { h = []; }
    ukaz(el, 'hori', h.length > 0);
    if (!h.length) return;
    pis(el, 'horiTitulek', h.length === 1 ? 'Hoří jedna věc'
      : 'Hoří ' + D.cislo(h.length) + (h.length < 5 ? ' věci' : ' věcí'));
    pis(el, 'horiText', h[0].text);
  }

  /** Tři čísla ze tří modulů. */
  function kresliCisla(el) {
    var p = D.penize();
    pis(el, 'penize', D.cislo(p.zaplaceno) + ' Kč');
    pis(el, 'penizeJm', 'Hotovo, ' + D.MESICE_1[D.dnes().getMonth()].toLowerCase());

    var r = runway(D.vyhled());
    pis(el, 'runway', r.n);
    pis(el, 'runwayJm', r.jm);

    var z = D.zive().length;
    pis(el, 'prace', D.cislo(z));
    pis(el, 'praceJm', z === 1 ? 'Rozdělaná zakázka'
      : (z >= 2 && z <= 4 ? 'Rozdělané zakázky' : 'Rozdělaných zakázek'));
  }

  /** Mřížka roku. Buď je snímek, nebo není; třetí možnost neexistuje
      a prázdná mřížka se nekreslí, protože by tvrdila, že se celý rok
      nic nedělo, kdežto se jenom neví. */
  function kresliRok(el) {
    var m = M();
    var s = m ? m.snimek() : null;
    ukaz(el, 'rok', !!s);
    ukaz(el, 'rokPrazdno', !s);
    if (!s) return;

    var p = m.prahy(s.pocty);
    seznam(q(el, 'mrizka'), m.svg(s, p));
    seznam(q(el, 'legenda'), m.legenda(p));
    pis(el, 'rokCelkem', D.cislo(s.celkem || 0));

    // Mřížka se po vykreslení posune na konec. Poslední týdny jsou ta
    // část roku, kvůli které se člověk dívá, a rok o 53 týdnech měří
    // 765 bodů, takže se do žádné dráhy nevejde celý. Stejný postup
    // jako na obrazovce GitHub.
    var host = q(el, 'mrizka');
    if (host && host.scrollWidth > host.clientWidth) {
      host.scrollLeft = host.scrollWidth;
    }
  }

  /** Rozcestník na to, co visí. */
  function kresliSeznam(el) {
    pocet(el, 'inbox', D.nezarazene().length);

    // Pending drží dvě věci naráz, protože je drží i obrazovka Pending:
    // nesplněné sliby a nabídky, na které klient neodpověděl. Nabídka
    // je odpovězená tehdy, když je přijatá nebo odmítnutá; cokoli
    // jiného pořád visí, ať se ten stav jmenuje jakkoli.
    var sliby = D.db.sliby.filter(function (s) { return !s.splneno; }).length;
    var nabidky = D.db.nabidky.filter(function (n) {
      return n.stav !== 'přijatá' && n.stav !== 'odmítnutá';
    }).length;
    pocet(el, 'sliby', sliby + nabidky);

    // Radar: nálezy, o kterých se ještě nerozhodlo. Přijaté už rozhodnutí
    // mají a schované se nepočítají vůbec, ty už někdo odmítl.
    var r = { pocet: 0, prijatych: 0 };
    try { r = D.radarStav() || r; } catch (e) {}
    pocet(el, 'radar', Math.max(0, (r.pocet || 0) - (r.prijatych || 0)));

    // GitHub: otevřené pull requesty z týmového souboru. Není to celá
    // činnost týmu, je to ta její část, která na někoho čeká, a přesně
    // to se ptá nadpis oddílu.
    var t = tym();
    var pr = (t.pr || []).length;
    pocet(el, 'github', pr);
    // Věta se řídí počtem, ne jen tím, jestli soubor je. Množné číslo
    // nad nulou ("pull requesty čekají na review", 0) tvrdí opak toho,
    // co říká číslo vedle něj.
    pis(el, 'githubDruhy', !t.kdy ? 'Činnost týmu, soubor zatím není'
      : (pr === 0 ? 'Fronta je prázdná, mřížka roku je výš'
        : (pr === 1 ? 'Pull request čeká na review'
          : 'Pull requesty čekají na review')));
  }

  // ============================================================
  // OBRAZOVKA
  // ============================================================

  O.prehled = {

    sestav: function () {
      // Žádný posluchač. Všechno ťukací na téhle desce je [data-go],
      // tedy cesta na jinou obrazovku, a ty obsluhuje rám sám (app.js,
      // oddíl Dosah klávesnice a rozcestník). Vlastní obsluha kliknutí
      // by tu byla druhá pravda o tom, co ťuknutí dělá.
    },

    kresli: function (el) {
      pis(el, 'datum', D.DNY[D.dnes().getDay()] + ' ' + D.datum(D.den(D.dnes())));
      kresliHori(el);
      kresliCisla(el);
      kresliRok(el);
      kresliSeznam(el);

      // Dosednutí po jednom, ale jen při vstupu na obrazovku. Řádky
      // stojí v jednom q-seznam, takže by pro nájezd plochy byly jeden
      // prvek a přijely by naráz; lamely dělají totéž o patro níž.
      // Čísla nahoře přijedou po sobě zleva doprava, tedy v pořadí,
      // ve kterém se čtou.
      if (!window.Promise) return;
      Promise.resolve().then(function () {
        var plocha = el.querySelector('.stage') || el;
        if (!plocha.classList.contains('najezd')) return;
        // Lamely, ne příchod součástek: trojice čísel ani řádky
        // rozcestníku nejsou součástky z knihovny, jsou to přímé děti
        // své plochy, a přesně na to lamely jsou. Hlášení o tom, co
        // hoří, je naopak q-alert, tedy součástka, a to si vezme
        // příchod nad celou deskou.
        P.lamely(el.querySelector('.cisla'));
        P.lamely(el.querySelector('.q-seznam'));
        P.prijel(el);
      });
    }

  };

}());
