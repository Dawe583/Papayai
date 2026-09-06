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
    prijel: function () {},
    stagger: function () {},
    slova: function () {}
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

  /** Částka do hlavního čísla, rozdělená na číslice a měnu.

      DVA SOUROZENCI, NE JEDEN TEXTOVÝ UZEL. P.spocti (pohyb.js) počítá
      hlavní čísla (.hero, .stats .n, .q-karta .cislo) jedině tehdy,
      když pod nimi leží PRÁVĚ JEDEN číselný list bez dětí; "12 300 Kč"
      jím není a Paid jako jediné z trojice nepočítalo. S číslicemi
      a měnou vedle sebe najde ciselneListy jediný číselný list
      a naměřeno nad sestavenou appkou: P.spocti vrátí true a číslo
      projede z 5 316 na 12 300 za 300 ms.

      STRUKTURA SE STAVÍ TADY, ne jen ve značce. build.py vyprazdňuje
      sloty, do kterých modul píše (psane_sloty), takže se ve
      vysestavené appce z <span data-p="penize"> stane prázdný obal
      a spany z fragmentu jsou pryč; kdyby se čekalo na ně, měl by
      člověk na Home číslo bez měny. Slot i s měnou přitom musí zůstat
      slotem: brána projdi.js (úkon "Home opisuje čísla od vlastníků")
      čte jeho textContent a porovnává ho s D.cislo(zaplaceno) plus
      "Kč". */
  function pisCastku(el, klic, hodnota) {
    var slot = q(el, klic);
    if (!slot) return;
    var cifry = slot.querySelector('.cifry');
    if (!cifry) {
      slot.textContent = '';
      cifry = document.createElement('span');
      cifry.className = 'cifry';
      var mena = document.createElement('span');
      mena.className = 'mena';
      mena.textContent = ' Kč';
      slot.appendChild(cifry);
      slot.appendChild(mena);
    }
    var castka = D.cislo(hodnota);
    if (cifry.textContent !== castka) cifry.textContent = castka;
  }

  /** Částka do tichého čísla. Měna zůstává Kč, anglicky je tvar čísla,
      ne peníze samotné (docs/21-slovnik.md, oddíl Formáty). */
  function kc(n) { return D.cislo(n) + ' Kč'; }

  // ============================================================
  // JISKRA A ZMĚNA (q-kpi a q-jiskra-radek, knihovna.css:4149 a :4286)
  //
  // HOME POŘÁD NIC NEPOČÍTÁ, a tenhle oddíl to neruší. Řady, ze kterých
  // se jiskry kreslí, mají svého vlastníka: měsíční tržby jsou D.rok(),
  // výhled zůstatku D.vyhled().mesice a příspěvky za rok snímek
  // z 72-github.js. Tady se z hotové řady dělá jenom CESTA, tedy převod
  // čísel na body v boxu, a procentní změna mezi dvěma sousedními
  // hodnotami té řady. Nová veličina nevzniká ani jedna.
  //
  // PROČ JE PŘEVOD TADY A NE V kresba.js. kresba.js kreslí jiskru jako
  // vlastní rodinu (svg.kresba.jiskra) se svou stupnicí, popisky
  // a prázdnem; rodina q-jiskra-radek je oproti tomu holá cesta v boxu
  // 120 na 18 a nic dalšího neumí ani mít nemá. Deset řádků převodu je
  // levnější než třetí druh jiskry v appce.
  // ============================================================

  /** Cesta jednou čarou přes celou šířku boxu. Řada kratší než dva
      body žádnou cestu nemá: jeden bod není trend, je to číslo, které
      už stojí vedle. Rovná řada dostane vodorovnou čáru v polovině
      výšky, protože nula rozpětí by jinak dělila nulou.

      Okraj 2 body nahoře i dole je půlka tahu: bod na dně by měl
      polovinu čáry pod plochou a usekl by se. */
  function cesta(hodnoty, sirka, vyska) {
    if (!hodnoty || hodnoty.length < 2) return '';
    var min = Math.min.apply(null, hodnoty);
    var max = Math.max.apply(null, hodnoty);
    var okraj = 2;
    var pas = vyska - okraj * 2;
    var krok = (sirka - okraj * 2) / (hodnoty.length - 1);
    return hodnoty.map(function (h, i) {
      var podil = max === min ? 0.5 : (h - min) / (max - min);
      var x = okraj + krok * i;
      var y = okraj + pas - podil * pas;
      return (i ? 'L' : 'M') + Math.round(x * 10) / 10 + ' ' + Math.round(y * 10) / 10;
    }).join(' ');
  }

  /** Jiskra v řádku: cesta plus koncová tečka. Rodina q-jiskra-radek
      má 120 na 18 bodů a obojí kreslí plnou tuší. Prázdná řada schová
      celý prvek; jiskra bez dat je nábytek. */
  function kresliJiskruRadku(el, klic, hodnoty) {
    var x = q(el, klic);
    if (!x) return;
    var d = cesta(hodnoty, 120, 18);
    x.hidden = !d;
    if (!d) { x.innerHTML = ''; return; }
    var konec = d.slice(d.lastIndexOf('L') + 1).trim().split(' ');
    var kod = '<path d="' + d + '"></path>' +
      '<circle cx="' + konec[0] + '" cy="' + konec[1] + '" r="2.5"></circle>';
    if (x.innerHTML !== kod) x.innerHTML = kod;
  }

  /** Jiskra uvnitř dlaždice KPI: box 120 na 28, jen cesta, bez tečky.
      Tak ji kreslí i vzorník, sekce 86. */
  function kresliJiskruKpi(el, klic, hodnoty) {
    var x = q(el, klic);
    if (!x) return;
    var d = cesta(hodnoty, 120, 28);
    x.hidden = !d;
    if (!d) { x.innerHTML = ''; return; }
    var kod = '<path d="' + d + '"></path>';
    if (x.innerHTML !== kod) x.innerHTML = kod;
  }

  /** Změna mezi dvěma posledními hodnotami řady, se šipkou a slovem.
      Barva sama nic nenese: slovo up nebo down stojí vedle vždycky.

      Z NULY SE PROCENTO NEPOČÍTÁ. Když byl minulý měsíc nulový,
      procentní změna je nekonečno a "up 12 000 %" není odpověď; v tu
      chvíli se řekne, že srovnání není. Stejně tak se změna nekreslí
      vůbec, když jsou obě hodnoty stejné: nula procent není zpráva. */
  function kresliZmenu(el, klic, ted, drive, jmenoObdobi) {
    var x = q(el, klic);
    if (!x) return;
    if (!isFinite(ted) || !isFinite(drive) || !drive || ted === drive) {
      x.hidden = true;
      x.textContent = '';
      x.className = 'zmena';
      return;
    }
    var podil = Math.round((ted - drive) / Math.abs(drive) * 100);
    if (!podil) { x.hidden = true; x.textContent = ''; return; }
    var nahoru = podil > 0;
    x.className = 'zmena ' + (nahoru ? 'nahoru' : 'dolu');
    x.hidden = false;
    x.innerHTML = '<i aria-hidden="true">' + (nahoru ? '&uarr;' : '&darr;') + '</i>' +
      Math.abs(podil) + '% ' + (nahoru ? 'up' : 'down') + ' ' + esc(jmenoObdobi);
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
    // Číslice a měna jsou dva sourozenci uvnitř slotu penize, ne jeden
    // textový uzel: P.spocti hledá číselný LIST bez dětí a "12 300 Kč"
    // jím není, kdežto "12 300" ano. Slot i s měnou zůstává tam, kde
    // byl, protože ho čte brána projdi.js; důvod s čísly u značky
    // v 36-prehled.html. Bez těch sourozenců (starý fragment, cizí
    // sestavení) se píše celý řetězec jako dřív.
    pisCastku(el, 'penize', p.zaplaceno);
    pis(el, 'penizeJm', 'Paid, ' + D.MESICE_1[D.dnes().getMonth()]);

    // Dvanáct měsíců zaplaceného, od vlastníka (D.rok()). Jiskra i změna
    // z nich čtou touž řadu, takže nemůžou tvrdit každá něco jiného.
    // Poslední prvek je tenhle měsíc, předposlední minulý.
    var mesice = [];
    try { mesice = D.rok() || []; } catch (e) { mesice = []; }
    var castky = mesice.map(function (m) { return m.castka || 0; });
    // Rok samých nul není trend, je to prázdná appka: rovná čára na dně
    // by tvrdila, že se měřilo a nic nevyšlo.
    var neco = castky.some(function (c) { return c > 0; });
    kresliJiskruKpi(el, 'penizeJiskra', neco ? castky : []);
    var history = q(el, 'hpHistorie'), charts = window.Etalon.kresba;
    if (history && charts) {
      if (!neco) {
        charts.prazdno(history, 'Paid invoices will build your income history here.');
      } else {
        charts.cara(history, {
          vyplnit: true, pas: 256, zaklad: 26,
          rady: [{ jmeno: 'Paid', hodnoty: castky, plocha: true, konec: true }],
          popisky: mesice.map(function (m) { return m.popisek || ''; }),
          osaY: true, format: kc, popis: 'Paid income over the last twelve months'
        });
      }
    }

    kresliZmenu(el, 'penizeZmena',
      castky[castky.length - 1], castky[castky.length - 2], 'on last month');

    var v = D.vyhled();
    var r = runway(v);
    pis(el, 'runway', r.n);
    pis(el, 'runwayJm', r.jm);
    // Jiskra runwaye je SIMULOVANÝ ZŮSTATEK po měsících, tedy táž
    // řada, kterou kreslí obrazovka Runway. Bez zadaného zůstatku je
    // v ní null a simulace o penězích nic netvrdí, tak se nekreslí nic.
    var zustatky = (v && v.maZustatek && v.mesice)
      ? v.mesice.map(function (m) { return m.zustatek; })
        .filter(function (x) { return typeof x === 'number'; })
      : [];
    kresliJiskruKpi(el, 'runwayJiskra', zustatky);
    // Změna runwaye je pokles zůstatku za první měsíc výhledu proti
    // dnešku, tedy jediné srovnání dvou čísel, které v té řadě je.
    // Runway sám v týdnech se s ničím nesrovnává: minulý týden si
    // appka nikam nezapisuje.
    kresliZmenu(el, 'runwayZmena',
      zustatky.length ? zustatky[0] : NaN,
      (v && v.maZustatek) ? D.db.nastaveni.zustatek : NaN,
      'this month');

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

    // JISKRA POSLEDNÍCH DVANÁCTI TÝDNŮ vedle součtu. Mřížka pod ní je
    // mapa roku po dnech a odpovídá na otázku KDY; z 53 sloupců se ale
    // očima nesečte, kam to jde. Řada se skládá z TÝCHŽ denních počtů,
    // ze kterých se kreslí mřížka, jen po sedmi: druhá pravda o roce
    // tím vzniknout nemůže. Dvanáct týdnů je čtvrtina roku, tedy
    // období, za které se práce dá porovnat s tím, co člověk pamatuje.
    var dny = Array.isArray(s.pocty) ? s.pocty : [];
    var tydny = [];
    for (var i = Math.max(0, dny.length - 84); i + 6 < dny.length; i += 7) {
      var soucet = 0;
      for (var j = 0; j < 7; j++) soucet += dny[i + j] || 0;
      tydny.push(soucet);
    }
    kresliJiskruRadku(el, 'rokJiskra',
      tydny.some(function (t) { return t > 0; }) ? tydny : []);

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
    var celkem = 0;
    pocet(el, 'inbox', D.nezarazene().length);
    celkem += D.nezarazene().length;

    // Pending drží dvě věci naráz, protože je drží i obrazovka Pending:
    // nesplněné sliby a nabídky, na které klient neodpověděl. Nabídka
    // je odpovězená tehdy, když je přijatá nebo odmítnutá; cokoli
    // jiného pořád visí, ať se ten stav jmenuje jakkoli.
    var sliby = D.db.sliby.filter(function (s) { return !s.splneno; }).length;
    var nabidky = D.db.nabidky.filter(function (n) {
      return n.stav !== 'přijatá' && n.stav !== 'odmítnutá';
    }).length;
    pocet(el, 'sliby', sliby + nabidky);
    celkem += sliby + nabidky;

    // Koho dnes obvolat (vlna 18, C6): jen opis délky D.dnesObvolat(),
    // nic se tu nepočítá podruhé. Nad zkušebními daty brány 4 (předání
    // D4: k1 dva důvody, k2 a k3 nabídka bez odpovědi, k4 úkol), v
    // prázdné appce 0. Věta se řídí počtem jako u GitHubu níž, aby
    // množné číslo nad jedničkou netvrdilo opak čísla vedle sebe.
    var volat = 0;
    try { volat = (D.dnesObvolat ? D.dnesObvolat() : []).length; } catch (e) {}
    pocet(el, 'volat', volat);
    celkem += volat;
    pis(el, 'volatDruhy', volat === 0 ? 'Nothing to call today.'
      : (volat === 1 ? 'Client to call today' : 'Clients to call today'));

    // Radar: nálezy, o kterých se ještě nerozhodlo. Přijaté už rozhodnutí
    // mají a schované se nepočítají vůbec, ty už někdo odmítl.
    var r = { pocet: 0, prijatych: 0 };
    try { r = D.radarStav() || r; } catch (e) {}
    var nalezu = Math.max(0, (r.pocet || 0) - (r.prijatych || 0));
    pocet(el, 'radar', nalezu);
    celkem += nalezu;

    // GitHub: otevřené pull requesty z týmového souboru. Není to celá
    // činnost týmu, je to ta její část, která na někoho čeká, a přesně
    // to se ptá nadpis oddílu.
    var t = tym();
    var pr = (t.pr || []).length;
    pocet(el, 'github', pr);
    celkem += pr;
    // Kresba prázdného stavu nad čtyřmi nulami. Řádky zůstávají stát
    // (viz komentář u pocet()), kresba jen říká, že je to úklid a ne
    // nenačtená data. Kreslí ji kokonut.js po navesit() z app.js.
    ukaz(el, 'nicNevisi', celkem === 0);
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
      var datum = pis(el, 'datum', D.DNY[D.dnes().getDay()] + ' ' + D.datum(D.den(D.dnes())));
      // Datum po slovech (motion.dev/docs/stagger, Motion 12.23).
      // P.slova si drží dataset.slova s posledním textem, takže při
      // vteřinovém tiku nedělá nic; přepíše se jedině po půlnoci nebo
      // po vstupu na obrazovku. Nejvýš čtyři slova krát 32 ms plus
      // 225 = 353 ms, pod stropem 420. Delší než řádka a půl se
      // přeskočí, o to se stará sama.
      if (datum) P.slova(datum);
      kresliHori(el);
      kresliCisla(el);
      kresliRok(el);
      kresliSeznam(el);
      kresliBokPenez(el);
      kresliBokRunway(el);
      kresliBokTerminu(el);
      kresliBokTyden(el);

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
        // TROJICE ČÍSEL PŘIJÍŽDÍ OD STŘEDU, druhá vlna
        // (motion.dev/docs/stagger, Motion 12.23: stagger(krok, {from:
        // "center", startDelay, ease})). Do téhle vlny to byly lamely
        // zleva doprava, tedy 0, 1, 2, a Runway uprostřed přijel jako
        // druhý; od středu je pořadí 1, 0, 1, takže první dosedne to
        // číslo, kvůli kterému se sem ráno kouká. easeOut nechá řadu
        // začít hustě: 0 a 1 místo 0 a 1 při dvou krocích je totéž,
        // rozdíl je vidět od tří kroků výš, a je tu kvůli jednotnosti
        // se zbytkem druhé vlny.
        //
        // START 1, KDYŽ HOŘÍ. Nad trojicí stojí výstražná deska
        // (q-alert.varovani) a ta si bere příchod jako součástka; bez
        // posunu by čísla přijela zároveň s ní a poplach by se ztratil
        // v pohybu pod sebou. Jeden krok je 32 ms (--t-radek), tedy
        // celkem 1 + 1 = 2 kroky, 64 ms, hluboko pod stropem 420.
        var cisla = el.querySelector('.cisla');
        if (cisla) {
          var hori = el.querySelector('[data-p="hori"]');
          P.lamely(cisla, 'stred');
          P.stagger(cisla.children, 'stred', 0, 'easeOut',
                    (hori && !hori.hidden) ? 1 : 0);
        }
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
