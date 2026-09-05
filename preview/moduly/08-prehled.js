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

  /** Vnitřek prvku jedním řetězcem, a jen když se liší. */
  function seznam(x, kod) {
    if (x && x.innerHTML !== kod) x.innerHTML = kod;
  }

  /** Jméno zakázky psal člověk a jde do innerHTML, takže projde
      myčkou. Mřížka roku ji nepotřebuje (skládá se ze samých čísel
      a z pevného seznamu měsíců), seznam termínů ano. */
  function esc(x) {
    return String(x === null || x === undefined ? '' : x)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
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
    if (!v || !v.maZustatek) return { n: 'Unknown', jm: 'Runway needs a balance' };
    if (v.runwayTydnu === null || v.runwayTydnu === undefined) {
      return { n: 'Over a year', jm: 'Runway' };
    }
    var t = v.runwayTydnu;
    return { n: D.cislo(t), jm: (t === 1 ? 'week' : 'weeks') + ' of runway' };
  }

  /** Částka do tichého čísla. Měna zůstává Kč, anglicky je tvar čísla,
      ne peníze samotné (docs/21-slovnik.md, oddíl Formáty). */
  function kc(n) { return D.cislo(n) + ' Kč'; }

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
    pis(el, 'horiTitulek', D.kusy(h.length, 'urgent thing'));
    pis(el, 'horiText', h[0].text);

    // NA VÝSTRAHU SE DÁ ŤUKNOUT, VLNA 11. Každý důvod, který D.hori()
    // vrací, s sebou nese cíl cesty (kam: 'kasa' u faktury po
    // splatnosti, kam: 'zakazky' u slibu do 24 hodin), a do téhle vlny
    // ho nikdo nepoužil: deska napsala větu "Invoice 007 past due" a
    // jediná cesta k té faktuře vedla přes lištu a dva další kroky.
    // Byla to jediná věc na Home, která mluvila o něčem naléhavém a
    // nikam nevedla, kdežto tři čísla nad ní vedou všechna.
    //
    // Klíč data-go čte obsluha rámu (app.js), takže se tím nezavádí
    // nová cesta, jen se dopisuje ta, kterou má zbytek obrazovky.
    // Když cíl chybí, atribut se sundá a deska zůstane jen zprávou;
    // tlačítko, které nikam nevede, je horší než věta.
    var v = el.querySelector('[data-p="hori"]');
    if (!v) return;
    if (h[0].kam) {
      v.setAttribute('data-go', h[0].kam);
      v.setAttribute('role', 'button');
      v.setAttribute('tabindex', '0');
    } else {
      v.removeAttribute('data-go');
      v.setAttribute('role', 'status');
      v.removeAttribute('tabindex');
    }
  }

  /** Tři čísla ze tří modulů. Měsíc se anglicky píše velkým písmenem
      vždycky, takže tu žádné toLowerCase() není: bylo to české pravidlo
      (docs/21-slovnik.md, oddíl Formáty). */
  function kresliCisla(el) {
    var p = D.penize();
    pis(el, 'penize', kc(p.zaplaceno));
    pis(el, 'penizeJm', 'Paid, ' + D.MESICE_1[D.dnes().getMonth()]);

    var r = runway(D.vyhled());
    pis(el, 'runway', r.n);
    pis(el, 'runwayJm', r.jm);

    var z = D.zive().length;
    pis(el, 'prace', D.cislo(z));
    pis(el, 'praceJm', (z === 1 ? 'Job' : 'Jobs') + ' in progress');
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
    if (window.Etalon.kresba) window.Etalon.kresba.pristupny(q(el, 'mrizka').querySelector('svg.mrizka'));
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
    // nad nulou ("Pull requests waiting for review" u nuly) tvrdí opak
    // toho, co říká číslo vedle něj.
    pis(el, 'githubDruhy', !t.kdy ? 'Team activity, no file yet'
      : (pr === 0 ? 'Queue is empty'
        : (pr === 1 ? 'Pull request waiting for review'
          : 'Pull requests waiting for review')));
  }

  // ============================================================
  // BOKY
  //
  // Kontext ke třem číslům v ČELE, jeden bok na jedno číslo. Stolní
  // plocha je od 21. srpna modulární sloupec 270 (docs/20-upgrade.md,
  // rozhodnutí 1): ČELO bere dva sloupce a každý .deska-bok jeden,
  // takže na 1920 zaplní pět sloupců jedině tři boky.
  //
  // NA TELEFONU JE DRÁHA POŘÁD JEDNA. Boky tam stojí pod sebou, tedy
  // týž obsah v jiném pořadí drah. Schovat je na telefonu se NESMÍ:
  // lišit se smí počet drah rozvržení, ne počet součástek, a to druhé
  // brána shody hlásí.
  //
  // ČÍM TO DNESKA PLATÍ A ČÍM NE. Obsah je na obou zařízeních týž,
  // ale preview/shoda.js ho na telefonu celý nevidí: ořezává proti
  // každému předkovi s overflow hidden a tím je .screen, tedy rámeček
  // displeje. Co je na telefonu pod ohybem, brána nezapočítá, kdežto
  // na stole to leží vedle ČELA nad ohybem a započítá to. Změřeno na
  // téhle obrazovce se zkušebními daty: na 402 napočítá 8 štítků,
  // 2 karty a 4 řádky, na 1440 jich je 10, 4 a 11, a ten rozdíl je
  // přesně bok Runway a bok Next up. Hlavička shoda.js přitom říká
  // opak ("obsah pod ohybem plochy se ZÁMĚRNĚ neořezává"), takže je to
  // vada brány, ne obrazovky; oprava patří agentovi D1 a je v závěrečné
  // zprávě. Do té doby má Home v bráně šest rozdílů počtu.
  //
  // HOME POŘÁD NIC NEPOČÍTÁ. Každé číslo v bocích má svého vlastníka:
  // peníze D.penize(), výhled D.vyhled(), termíny jsou živé zakázky
  // s termínem seřazené v čase. Kdyby si Home spočítala vlastní číslo,
  // začne přístroj o téže věci tvrdit dvě věci naráz; přesně na tohle
  // umřel Panel.
  //
  // PRÁZDNÝ BLOK SE NEKRESLÍ. Čtyři nuly pod sebou nejsou čtení, jsou
  // to čtyři nuly, a doktrína zakazuje zaplňovat desku výplní
  // (docs/03-design.md, oddíl Prázdno je stav). V čerstvě
  // nainstalovaném přístroji tedy Home vypadá přesně jako do 21. srpna,
  // tedy jedna dráha a nic navíc.
  // ============================================================

  /** Rozpad peněz. Táž funkce, ze které bere hlavní číslo Cash, jen
      jiná pole: co je vystavené, co čeká na zaplacení, co je po
      splatnosti a co se dá vystavit hned. */
  function kresliBokPenez(el) {
    var p = D.penize();
    var neco = !!(p.fakturovano || p.ceka || p.poSplatnosti || p.nefakturovano);
    ukaz(el, 'hpBokPenize', neco);
    if (!neco) return;
    pis(el, 'bpFakturovano', kc(p.fakturovano));
    pis(el, 'bpCeka', kc(p.ceka));
    pis(el, 'bpPoSplatnosti', kc(p.poSplatnosti));
    pis(el, 'bpKVystaveni', kc(p.nefakturovano));
  }

  /** Z čeho se runway skládá: zůstatek, měsíční odtok, jistý příjem
      a vážená pipeline. Všechno z jednoho volání D.vyhled(), tedy
      z téže simulace, jakou kreslí obrazovka Runway. */
  function kresliBokRunway(el) {
    var v = D.vyhled() || {};
    // Odtok je objekt (provoz, odběr, daň, celkem), ne číslo: bere se
    // z něj celkem, tedy to, co obrazovka Runway kreslí jako měsíční
    // odtok. Sečíst díly znovu tady by byla druhá pravda o téže věci.
    var odtok = (v.odtok && typeof v.odtok === 'object') ? v.odtok.celkem : 0;
    var neco = !!(v.maZustatek || odtok || v.jisteCelkem || v.vazeneCelkem);
    ukaz(el, 'hpBokRunway', neco);
    if (!neco) return;
    pis(el, 'brZustatek', v.maZustatek ? kc(D.db.nastaveni.zustatek) : 'Not set');
    pis(el, 'brOdtok', kc(odtok));
    pis(el, 'brJiste', kc(v.jisteCelkem));
    pis(el, 'brVazene', kc(v.vazeneCelkem));
  }

  /** Nejbližší termíny živých zakázek. Není to počítání, je to řazení
      v čase nad tím, co vrací D.zive(): otázka "co je dřív" má na
      domovské obrazovce co dělat, protože kvůli ní se sem člověk
      dívá ráno.

      Pět řádků je strop. Delší seznam je obrazovka Deadlines a ta
      existuje; domovská obrazovka má říct, co je na řadě, ne všechno. */
  function terminy() {
    return D.zive()
      .filter(function (z) { return !!z.termin; })
      .sort(function (a, b) { return a.termin < b.termin ? -1 : 1; })
      .slice(0, 5);
  }

  function kresliBokTerminu(el) {
    var t = terminy();
    ukaz(el, 'hpBokNaRade', t.length > 0);
    if (!t.length) return;
    seznam(q(el, 'hpNaRadeSeznam'), t.map(function (z) {
      return '<div class="row"><span class="k">' + esc(z.nazev) + '</span>' +
        '<span class="v muted">' + esc(D.zbyva(z.termin)) + '</span></div>';
    }).join(''));
  }

  /** Tento týden z kalendáře. Táž vrstva událostí, kterou kreslí
      obrazovka Calendar (D.udalostiVse), vyfiltrovaná na sedm dní
      od dneška. Home je čtečka, ne počítadlo: tady se nic nepřičítá,
      jen se řadí v čase a omezuje na pět řádků, stejný strop jako
      u Next up. Prázdný týden schovává celý blok.
      Data jsou řetězce YYYY-MM-DD (D.den vrací řetězec, ne Datum),
      takže se porovnávají přímo, bez posunu o časové pásmo. */
  function kresliBokTyden(el) {
    var dnes = D.den(D.dnes());
    var mez = D.den(new Date(D.dnes().getTime() + 7 * 24 * 3600 * 1000));
    var vse = (D.udalostiVse && D.udalostiVse()) || [];
    var tyden = vse.filter(function (u) {
      return u && u.den >= dnes && u.den <= mez;
    }).slice(0, 5);
    ukaz(el, 'hpBokTyden', tyden.length > 0);
    if (!tyden.length) return;
    seznam(q(el, 'hpTydenSeznam'), tyden.map(function (u) {
      return '<div class="row"><span class="k">' + esc(u.nadpis) + '</span>' +
        '<span class="v muted">' + esc(D.datumKratce(u.den)) + '</span></div>';
    }).join(''));
  }

  // ============================================================
  // DRIVER, VLNA 1 planu slouceni
  //
  // KPI strip, alert centrum, ctyri grafy a tydenni report. Prevzato
  // z O.ridic (99-provoz.js): pravidla alertu i tvar reportu, ctenim.
  // Obe strany ctou runway ve dnech z D.vyhled().runwayDnu, vlna 6
  // planu slouci to v 99-provoz.js opravila, driv tam stalo .runway,
  // coz v datech neni, a strip proto ukazoval unknown porad.
  //
  // HOME PORAD NIC NEPOCITA. Sest cisel stripu jsou hotova pole
  // z D.penize() a D.vyhled() plus delky seznamu, ktere patri
  // window.Etalon.ukoly a window.Etalon.zazemi. Grafy tvaruji cteni
  // do vstupu kresby, zadne nove pravidlo v nich neni: cara zustatku
  // je tatáž kumulace jako v 60-vyhled.js, kobliha sčítá vazene podle
  // faze z D.pipeline(), sloupce berou window.Etalon.cashflow.overdue().
  // ============================================================

  /** Sest cisel stripu. Kazde patri jinemu modulu a kazde vede tam,
      odkud je: strip je rozcestnik, ne soucet. */
  function hpKpi() {
    var v = D.vyhled();
    var p = D.penize();
    var ukoly = (window.Etalon.ukoly && typeof window.Etalon.ukoly.dnes === 'function')
      ? window.Etalon.ukoly.dnes() : [];
    var zazemi = window.Etalon.zazemi;
    var smlouvy = (zazemi && typeof zazemi.smlouvyKonci === 'function')
      ? zazemi.smlouvyKonci() : [];
    return {
      runwayDnu: v.runwayDnu,
      cashMesic: p.zaplaceno,
      poSplatnosti: p.poSplatnosti,
      vazena: v.vazeneCelkem,
      ukolyDnes: ukoly.length,
      smlouvyKonci: smlouvy.length
    };
  }

  /** Centrum alertu. Uroven je varovani nebo pozor, nikdy ticho:
      prazdny seznam je stav a deska ho rekne vetou. Pravidla jsou
      ta, ktera pocita rdAlerty() v 99-provoz.js: runway pod 60 dni,
      zaloha starsi 14 dni, smlouva do 30 dni a nabidka ticho 7
      a vice dni. Cteni z hotovych poli, zadny novy vypocet. */
  function hpAlerty() {
    var out = [];
    var v = D.vyhled();
    if (v.runwayDnu !== null && v.runwayDnu !== undefined && v.runwayDnu < 60) {
      out.push({ uroven: 'pozor', text: 'Runway below 60 days' });
    }
    var cf = window.Etalon.cashflow;
    if (cf && typeof cf.zalohy === 'function') {
      cf.zalohy().stare.forEach(function (r) {
        out.push({ uroven: 'varovani',
          text: 'Deposit ' + (r.platba.cislo || '') + ' older than 14 days' });
      });
    }
    var zazemi = window.Etalon.zazemi;
    if (zazemi && typeof zazemi.smlouvyKonci === 'function') {
      zazemi.smlouvyKonci().forEach(function (s) {
        out.push({ uroven: 'varovani',
          text: 'Contract ends, ' + s.dodavatel + ', ' + D.zbyva(s.konec) });
      });
    }
    (D.db.nabidky || []).forEach(function (n) {
      if (!n || n.stav !== 'odeslaná' || !n.odeslano || n.odpoved) return;
      var dnu = Math.round((D.dnes() - D.zDne(n.odeslano)) / D.DEN);
      if (dnu >= 7) {
        out.push({ uroven: dnu >= 30 ? 'pozor' : 'varovani',
          text: 'Proposal to ' + D.jmenoKlienta(n.klient) + ' silent ' + D.dnu(dnu) });
      }
    });
    // Razezeni od nejhorsiho: pozor prvni, pak varovani. Deska ma byt
    // strucna a nejhorsi vec patri nahoru.
    out.sort(function (a, b) {
      if (a.uroven === b.uroven) return 0;
      return a.uroven === 'pozor' ? -1 : 1;
    });
    return out;
  }

  /** Tydenni report do mailu jako Markdown. Sest cisel ze stripu
      a alerty: to, co staci k pondelnimu rozhodnuti. Anglicky,
      protoze report chodi i klientum. Tvar po rdTydenniReport(). */
  function hpReport() {
    var k = hpKpi();
    var a = hpAlerty();
    var radky = [];
    radky.push('# Weekly report, ' + D.datum(D.den(D.dnes())));
    radky.push('');
    radky.push('Runway: ' + (k.runwayDnu === null || k.runwayDnu === undefined
      ? 'unknown, fill in the balance' : k.runwayDnu + ' days'));
    radky.push('Cash this month: ' + k.cashMesic + ' Kc');
    radky.push('Overdue: ' + k.poSplatnosti + ' Kc');
    radky.push('Weighted pipeline: ' + k.vazena + ' Kc');
    radky.push('Tasks today: ' + k.ukolyDnes);
    radky.push('Contracts ending: ' + k.smlouvyKonci);
    radky.push('');
    if (!a.length) {
      radky.push('No alerts. Nothing burns.');
    } else {
      radky.push('Alerts:');
      a.forEach(function (x) { radky.push('- [' + x.uroven + '] ' + x.text); });
    }
    return radky.join('\n');
  }

  /** Kresba je volitelna vrstva sestaveni, deska se o ni nesmi oprit.
      Kdyz chybi, zustanou cisla, alerty i report a grafy mlci. */
  function hpKresba() { return window.Etalon.kresba || null; }

  /** Sirka grafu v bodech v okamziku kresleni. Kresba si ji bere
      cislem, ne procenty, stejny postup jako 60-vyhled.js. */
  function hpSirka(host, nejmensi) {
    return Math.max(nejmensi || 280, Math.round((host && host.clientWidth) || 320));
  }

  function kresliKpi(el) {
    var k = hpKpi();
    pis(el, 'hpKpiRunway', (k.runwayDnu === null || k.runwayDnu === undefined)
      ? 'unknown' : D.cislo(k.runwayDnu));
    pis(el, 'hpKpiCash', kc(k.cashMesic));
    pis(el, 'hpKpiOverdue', kc(k.poSplatnosti));
    pis(el, 'hpKpiPipe', kc(k.vazena));
    pis(el, 'hpKpiUkoly', D.cislo(k.ukolyDnes));
    pis(el, 'hpKpiSmlouvy', D.cislo(k.smlouvyKonci));
  }

  function kresliAlerty(el) {
    var a = hpAlerty();
    ukaz(el, 'hpAlerty', a.length > 0);
    ukaz(el, 'hpAlertyPrazdno', a.length === 0);
    if (!a.length) return;
    seznam(q(el, 'hpAlerty'), a.map(function (x) {
      return '<div class="q-alert ' + (x.uroven === 'pozor' ? 'pozor' : 'varovani') + '">' +
        '<span class="znak" aria-hidden="true">' + (x.uroven === 'pozor' ? '×' : '!') + '</span>' +
        '<span class="telo"><span class="nazev">' + esc(x.text) + '</span></span></div>';
    }).join(''));
  }

  /** Plosny cashflow na 12 mesicu. Prijem po mesicich z D.vyhled():
      jiste plnou radou, vazene carkovanou. Zadny novy vypocet,
      mesice nosi jiste i vazene hotove ze simulace. */
  function kresliGrafCash(el) {
    var host = q(el, 'hpGrafCash');
    if (!host) return;
    var K = hpKresba();
    if (!K || typeof K.plocha !== 'function') return;
    var v = D.vyhled();
    var jiste = v.mesice.map(function (m) { return m.jiste; });
    var vazene = v.mesice.map(function (m) { return m.vazene; });
    // Dvanact nul neni graf, je to dvanactkrat zmerena nula. Prazdno
    // je stav a kresba ho umi rict vetou (stejny postup jako u cary
    // prognozy nize a v 60-vyhled.js).
    var neco = jiste.some(function (x) { return x > 0; }) ||
      vazene.some(function (x) { return x > 0; });
    if (!neco) {
      K.prazdno(host, 'No income on the way. The forecast draws itself once invoices go out.');
      return;
    }
    K.plocha(host, {
      sirka: hpSirka(host, 280),
      pas: 140,
      rady: [
        { jmeno: 'Committed', hodnoty: jiste, plocha: true },
        { jmeno: 'Weighted', hodnoty: vazene, carkovana: true }
      ],
      popisky: v.mesice.map(function (m) { return D.MESICE_3[m.mesic.getMonth()]; }),
      format: function (x) { return kc(x); },
      popis: 'Twelve months ahead, expected income',
      prazdno: 'No income on the way. The forecast draws itself once invoices go out.'
    });
  }

  /** Cara prognozy zustatku. Kumulace zustatku pres dvanact mesicu,
      stejny postup jako kresliSloupce() v 60-vyhled.js: zustatek
      se u nuly zastavi, kresba zapor neumi. Bez zustatku neni
      zustatek co kreslit a zustane veta. */
  function kresliGrafRunway(el) {
    var host = q(el, 'hpGrafRunway');
    if (!host) return;
    var K = hpKresba();
    if (!K || typeof K.cara !== 'function') return;
    var v = D.vyhled();
    var odtok = v.odtok.celkem;
    var zustatek = (D.db.nastaveni && D.db.nastaveni.zustatek) || 0;
    var jiste = [];
    var vazene = [];
    var bj = zustatek;
    var bv = zustatek;
    v.mesice.forEach(function (m) {
      bj += m.jiste - odtok; if (bj < 0) bj = 0;
      bv += m.vazene - odtok; if (bv < 0) bv = 0;
      jiste.push(Math.round(bj));
      vazene.push(Math.round(bv));
    });
    var neco = jiste.some(function (x) { return x > 0; }) ||
      vazene.some(function (x) { return x > 0; });
    if (!neco) {
      K.prazdno(host, 'No balance yet. Add one in Settings and the forecast draws itself.');
      return;
    }
    K.cara(host, {
      sirka: hpSirka(host, 280),
      pas: 140,
      rady: [
        { jmeno: 'Balance, committed', hodnoty: jiste, plocha: true, hladko: true },
        { jmeno: 'Weighted', hodnoty: vazene, carkovana: true, hladko: true }
      ],
      popisky: v.mesice.map(function (m) { return D.MESICE_3[m.mesic.getMonth()]; }),
      format: function (x) { return kc(x); },
      popis: 'Twelve months ahead, balance forecast',
      prazdno: 'No balance yet. Add one in Settings and the forecast draws itself.'
    });
  }

  /** Kobliha pipeline podle fazi. Jiste penize jednim dilem, nejiste
      scitane vazene podle faze z D.pipeline(). Prazdno bez jedineho
      kladneho dilu kresli kresba sama. */
  function kresliGrafPipe(el) {
    var host = q(el, 'hpGrafPipe');
    if (!host) return;
    var K = hpKresba();
    if (!K || typeof K.kobliha !== 'function') return;
    var jiste = 0;
    var podleFaze = {};
    var poradi = [];
    D.pipeline().forEach(function (x) {
      if (x.jiste) { jiste += x.castka; return; }
      if (!(x.vazene > 0)) return;
      var f = x.faze || 'other';
      if (podleFaze[f] === undefined) { podleFaze[f] = 0; poradi.push(f); }
      podleFaze[f] += x.vazene;
    });
    var dily = [];
    var celkem = jiste;
    if (jiste > 0) dily.push({ jmeno: 'Committed', hodnota: jiste });
    poradi.forEach(function (f) {
      celkem += podleFaze[f];
      dily.push({ jmeno: f, hodnota: podleFaze[f] });
    });
    K.kobliha(host, {
      dily: dily,
      format: function (x) { return kc(x); },
      stred: celkem > 0 ? kc(celkem) : false,
      popis: 'Weighted pipeline by phase',
      prazdno: 'No pipeline. The chart fills itself once jobs come in.'
    });
  }

  /** Sloupce po splatnosti. Nejstarsi prvni, strop osm: preplneni
      secte veta pod grafem, protoze ty penize v Cash zapocitane jsou.
      Cteni z window.Etalon.cashflow.overdue(), zadny vlastni vypocet. */
  function kresliGrafOverdue(el) {
    var host = q(el, 'hpGrafOverdue');
    if (!host) return;
    var K = hpKresba();
    if (!K || typeof K.skladane !== 'function') return;
    var cf = window.Etalon.cashflow;
    var vse = (cf && typeof cf.overdue === 'function') ? cf.overdue() : [];
    var STROP = 8;
    K.skladane(host, {
      sloupce: vse.slice(0, STROP).map(function (r) {
        return { dily: [r.platba.castka], popis: 'Invoice ' + (r.platba.cislo || '') };
      }),
      legenda: ['Overdue'],
      format: function (x) { return kc(x); },
      popis: 'Invoices past due, oldest first',
      prazdno: 'Nothing overdue. Every invoice on time.'
    });
    var vice = vse.length - Math.min(vse.length, STROP);
    ukaz(el, 'hpGrafOverdueVice', vice > 0);
    if (vice > 0) {
      pis(el, 'hpGrafOverdueVice', 'Plus ' + D.kusy(vice, 'invoice') + ', counted in Cash.');
    }
  }

  function kresliReport(el) {
    pis(el, 'hpReport', hpReport());
  }

  /** Kopie reportu do schranky. Rozdelany stav: koncept, ktery se da
      vzit s sebou do mailu. Tlacitko to rekne slovem, zadny zvuk
      ani hlaska, deska zustava strucna. */
  function hpKopiruj(b) {
    var text = hpReport();
    function hotovo() {
      if (!b) return;
      b.textContent = 'Copied';
      setTimeout(function () { b.textContent = 'Copy text'; }, 1500);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(hotovo, function () {
        zalozniKopie(text);
        hotovo();
      });
    } else {
      zalozniKopie(text);
      hotovo();
    }
  }

  function zalozniKopie(text) {
    var t = document.createElement('textarea');
    t.value = text;
    document.body.appendChild(t);
    t.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(t);
  }

  // ============================================================
  // OBRAZOVKA
  // ============================================================

  O.prehled = {

    sestav: function (el) {
      // Vse tukaci na teto desce je [data-go] a obsluhuje je ram sam,
      // krome dvou veci, ktere nikam nevedou a deska si je obslouzi
      // sama: kopie reportu a prechod na Capture. Capture neni obrazovka,
      // je zalozka Inboxu, takze cesta tam neni data-go, nybriz klik
      // na zalozku po prichodu, stejne jako to dela povel pri do:nova.
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce="hpKopiruj"]');
        if (b) { hpKopiruj(b); return; }
        var n = e.target.closest('[data-akce="nahrat"]');
        if (n) {
          var app = window.Etalon.app;
          if (app && app.jdi) {
            app.jdi('hromadka');
            var zal = document.querySelector('.view[data-view="hromadka"] ' +
              '[data-akce="zalozka"][data-id="zapis"]');
            if (zal) zal.click();
          }
        }
      });
    },

    kresli: function (el) {
      pis(el, 'datum', D.DNY[D.dnes().getDay()] + ' ' + D.datum(D.den(D.dnes())));
      kresliHori(el);
      kresliCisla(el);
      kresliKpi(el);
      kresliAlerty(el);
      kresliGrafCash(el);
      kresliGrafRunway(el);
      kresliGrafPipe(el);
      kresliGrafOverdue(el);
      kresliRok(el);
      kresliSeznam(el);
      kresliBokPenez(el);
      kresliBokRunway(el);
      kresliBokTerminu(el);
      kresliBokTyden(el);
      kresliReport(el);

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
    },

    /** Vteřinový tik rámu. Home ho do vlny 11 neměla, a byla to jediná
        obrazovka s datem, které se nikdy nepřepsalo: kdo nechal appku
        otevřenou přes půlnoc, viděl ráno včerejšek, a stejně tak
        zamrzly relativní časy ve výstraze ("due in 3 hours") i počty
        čekajících věcí, když je mezitím přepsala synchronizace z jiného
        přístroje.

        Přepisují se JEN texty, které na čase stojí, ne celá deska.
        Překreslit všechno každou vteřinu by znamenalo přepočítat
        peníze, runway, rok i čtyři boky, tedy nejdražší výpočet
        v appce šedesátkrát za minutu. Datum a výstraha jsou dva zápisy
        do textu a nestojí nic. */
    tik: function (el) {
      if (!el) return;
      pis(el, 'datum', D.DNY[D.dnes().getDay()] + ' ' + D.datum(D.den(D.dnes())));
      kresliHori(el);
    }

  };

}());
