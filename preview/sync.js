/* ============================================================
   Papayai, sync: stav synchronizace a ruční spuštění ze Settings.

   TENHLE SOUBOR NENÍ DRUHÁ SYNCHRONIZACE. Data do Supabase a zpátky vozí
   preview/sklad.js a je to jediná cesta ven; kdyby tady stál druhý klient
   téhož serveru, měla by appka dvě pravdy o jedné databázi a den, kdy se
   rozejdou, by se poznal až podle ztracených dat. Odsud nevede na síť ani
   jedna řádka: sync.js se ptá skladu a dat, počítá, kreslí do Settings
   a spouští ruční kolo.

   PROČ VZNIKL. 28. srpna nahlásil David, že na stole vidí jiná data než
   na telefonu, přestože je přihlášený týmž účtem. Změřeno nad sestavenou
   appkou v Chromiu s napodobeninou serveru ve stránce:

     přihlášený přístroj, zápis klienta a zakázky
     fronta                                    2 položky
     sklad.srovnej()                           poslalo 0, stáhlo 0
     dotazů na /rest/v1/                       0
     _sklad.kdy                                prázdné

   Příčina NENÍ, že by synchronizace nebyla napsaná: window.Etalon.sklad
   v sestavené appce je, má čtrnáct funkcí, vazany() vrací true a token()
   z ucet.js je neprázdný. Příčina je závora prvního srovnání. Dokud je
   _sklad.kdy prázdné, vrací sklad.odesli() i sklad.stahni() nulu bez
   jediného dotazu (sklad.js:880 a 1068) a tik() se ani nerozběhne
   (sklad.js:1380). Značku zapíše jedině volba člověka v nabídce prvního
   srovnání, a ta se kreslí NA JEDINÉM MÍSTĚ, na obrazovce Sign in
   (74-ucet.js:319). Kdo se přihlásil dřív, než nabídka vznikla, nebo kdo
   ji odklikl volbou "nechat být", nemá dneska odkud ji vyvolat znovu:
   74-ucet.js:299 to říká rovnou, "do té doby se nesynchronizuje".
   Dva přístroje, dvě databáze, přesně to, co David vidí.

   CO S TÍM DĚLÁ TENHLE SOUBOR. Dává té závoře druhé okno, do Settings,
   kam se člověk dívá, když něco nehraje: stav, čtyři čísla a tlačítko.
   Rozhodnutí, které umí přepsat cizí práci, si nebere: viz PRVNÍ
   SROVNÁNÍ níž.

   PĚT PRAVIDEL ZADÁNÍ, A KDE JSOU SPLNĚNÁ
   1. Poslední zápis vyhrává po jednotlivých záznamech podle zmeneno.
      Drží sklad.js, oddíl KONFLIKTY; sloupec zmeneno plní spouštěč
      dotkni_se() na serveru. Odsud se do toho nesahá.
   2. Mazání se přenáší náhrobkem smazano. Taky sklad.js: dolů se maže
      jedině řádek, který přišel s smazano true (sklad.js:1018).
   3. Bez přihlášení se nesynchronizuje a appka funguje dál. Tady je to
      první závora v ted() a v stav(): nepřihlášený přístroj dostane
      větu, ne pokus o dotaz.
   4. Nic se lokálně nemaže jen proto, že to server nezná. Tenhle soubor
      nemaže vůbec nic a ruční kolo je srovnej(), tedy odeslat a stáhnout,
      ne nahradit.
   5. Token se bere z ucet.js přes token(). Odsud se nevolá ani jednou:
      podepisuje sklad.js (sklad.js:691) a jinou cestu appka nemá.

   PRVNÍ SROVNÁNÍ, A PROČ SE ROZHODUJE JEN ZPOLOVIC
   Když je databáze prázdná (nahore === 0), je odeslání přístroje nahoru
   jediná možnost, která nemůže nic přepsat: nahoře není co, dole se
   nemaže nic. Tu tlačítko udělá a zeptat se na ni by bylo ptaní bez
   druhé odpovědi.
   Když v databázi řádky JSOU a v přístroji taky, je to skutečné
   rozhodnutí mezi dvěma sadami dat a tlačítko ho neudělá. Napíše čísla
   obou stran a pošle člověka na Sign in, kde nabídka tří cest stojí.
   Rozhodnout to potichu za něj je přesně ten způsob, jak si
   synchronizace sežere data.

   ČÍSLA NEPOČÍTÁ TENHLE SOUBOR, počítá je data.js. Musí to tak být:
   samočinné kolo si sklad pouští sám (sklad.js:1389) a volá při něm
   VNITŘNÍ srovnej(), takže obalit window.Etalon.sklad zvenku by chytlo
   jen ruční kola a číslo na obrazovce by bylo menší než skutečnost.
   Jediné hrdlo, kterým projde každé kolo, je fronta a značka v datech,
   a to je data.js (frontaUber a skladZapis). Odsud se čte hotový součet
   přes data.skladStav().

   BEZ SESTAVENÉHO skladu MLČÍ. Sestavení bez sklad.js nebo bez ucet.js
   je legitimní stav (galerie, zkoušky) a blok v Settings se v něm vůbec
   neodkryje. Značka data-p="syncBlok" leží v obrazovce se hidden a snímá
   ho jedině tenhle soubor, takže se nemůže stát, že by v appce visel
   rámeček se čtyřmi nulami, který nemá kdo naplnit.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  function D() { return window.Etalon.data || null; }
  function S() { return window.Etalon.sklad || null; }

  // Jak často se blok překreslí, když je vidět. Samočinné kolo skladu
  // zapisuje značku přes skladZapis(), tedy mimo posluchače změn dat
  // (data.js, uloz() vedle zmen()), takže se na ně čekat nedá a stav by
  // po samočinném kole zůstal na obrazovce starý. Pět vteřin je pod
  // prahem, ve kterém člověk stihne říct "to se nehýbe", a nad prahem,
  // ve kterém by to bylo znát na baterii; když blok vidět není, neudělá
  // to nic.
  var TIK = 5000;

  var bezi = false;
  var posledniVeta = '';
  /* Stojí u posledniVeta, protože platí jen s ní: je to příznak, že ta
     věta posílá člověka na jinou obrazovku, a ne že jen hlásí výsledek.
     Odkrývá řádek s cestou na Sign in, viz PRVNÍ SROVNÁNÍ v hlavičce. */
  var posledniCesta = false;

  // ============================================================
  // STAV
  // ============================================================

  /** Stav synchronizace pro obrazovku. Nikdy nevyhodí a nikdy nesahá na
      síť: je to čtení trezoru a dat, tedy odpověď, která musí přijít
      i v tunelu.

      vazany     přístroj je přihlášený a má čím podepsat dotaz
      srovnany   první srovnání je rozhodnuté, tedy kolo se rozjelo
      kdy        kdy naposledy kolo doběhlo, prázdné je NIKDY
      nahoru     kolik záznamů z tohohle přístroje přijal server
      dolu       kolik záznamů přišlo ze serveru sem
      ceka       kolik jich stojí ve frontě a čeká na signál
      potiz      poslední věta, kterou sklad dostal od serveru */
  function stav() {
    var d = D();
    var s = S();
    var x = d ? d.skladStav() : { kdy: '', nahoru: 0, dolu: 0, ceka: 0 };
    return {
      sklad: !!s,
      vazany: !!(s && s.vazany()),
      srovnany: !!x.kdy,
      kdy: x.kdy || '',
      nahoru: x.nahoru || 0,
      dolu: x.dolu || 0,
      ceka: x.ceka || 0,
      potiz: (s && s.potiz && s.potiz()) || '',
      veta: posledniVeta,
      cesta: posledniCesta && !!posledniVeta,
      bezi: bezi
    };
  }

  /** Jedna anglická věta o stavu, tedy to, co stojí pod jménem bloku.
      Anglicky, protože displej appky je anglický; komentáře v repozitáři
      jsou české a je to totéž rozdělení jako všude jinde. */
  function popis() {
    var x = stav();
    if (!x.sklad) return 'not built in';
    if (!x.vazany) return 'not signed in';
    if (!x.srovnany) return 'never synced';
    if (x.ceka) return D().kusy(x.ceka, 'record') + ' waiting';
    return 'up to date';
  }

  // ============================================================
  // RUČNÍ KOLO
  // ============================================================

  /** Spuštění z ruky. Splní se { poslano, stazeno, veta } a NIKDY se
      neodmítne: tlačítko, které umí spadnout, je tlačítko, po kterém
      zůstane obrazovka viset v průběhu.

      Čísla za jedno kolo se počítají jako rozdíl součtů před a po, ne
      z návratové hodnoty skladu: součty jsou jediné místo, které vidí
      i samočinné kolo, a dvě různá čísla o téže věci se rozejdou. */
  // ============================================================
  // PRŮBĚH RUČNÍHO KOLA
  //
  // Deník čekání (Kokonut UI ai-loading-state.tsx 1.0.0, rodina
  // q-denik-cekani) a po dokončení převod (Kokonut UI
  // currency-transfer.tsx 1.0.0, rodina q-prevod). Značky leží
  // v 13-nastaveni.html, chování dává preview/kokonut.js.
  //
  // KROKY SE NEVYMÝŠLEJÍ. Píšou se jedině z míst, kde kolo doopravdy
  // přechází z jedné části do druhé, a čísla v nich jsou rozdíly součtů
  // před a po, tedy táž čísla, která stojí v seznamu bloku. Rozjeté kolo
  // má dva takové přechody (fronta ven, řádky zpátky), nerozjeté tři
  // (dotaz na databázi, pak buď odeslání přístroje, nebo srovnání).
  // Krok, který appka nezná, se nepíše: předstíraný pokrok je přesně ta
  // atrakce, kterou hlavička tohohle souboru zakazuje.
  //
  // INTERVAL JE HODINA, TEDY NIKDY. Deník si sám odklepává kroky ze
  // seznamu, který dostane; tenhle jich zná nula a všechny mu je posílá
  // volání dalsi(), takže časovač nesmí stihnout ani jeden tik. Bez
  // toho by běžel na Nastavení časovač po dvou vteřinách i po dokončení
  // kola a brána preview/projdi.js, která čeká na klidný DOM, by se ho
  // nedočkala.
  // ============================================================

  var deniky = [];

  function prubehZacni(ceka) {
    deniky = [];
    var K = window.Etalon.kokonut;
    var b = bloky();
    for (var i = 0; i < b.length; i++) {
      var host = b[i].querySelector('[data-p="syncDenik"]');
      var obal = b[i].querySelector('[data-p="syncPrubeh"]');
      var prevod = b[i].querySelector('[data-p="syncPrevod"]');
      if (!host || !obal) continue;
      var radky = host.querySelector('.q-denik-cekani-radky');
      if (radky) radky.textContent = '';
      host.removeAttribute('data-stav');
      if (prevod) { prevod.hidden = true; prevod.setAttribute('data-stav', 'bezi'); }
      obal.hidden = false;
      if (!K || typeof K.denik !== 'function') continue;
      try {
        deniky.push({ blok: b[i], d: K.denik(host, [], { interval: 3600000 }) });
      } catch (chyba) { /* deník není povinný, kolo jede dál */ }
    }
    prubehKrok(ceka > 0
      ? 'Sending ' + ceka + (ceka === 1 ? ' change' : ' changes')
      : 'Nothing waiting to send');
  }

  function prubehKrok(text) {
    for (var i = 0; i < deniky.length; i++) {
      try { deniky[i].d.dalsi(text); } catch (chyba) { /* nic */ }
    }
  }

  /** Konec kola. Deník se zastaví a vedle něj se dokreslí převod se
      dvěma čísly a dvěma místy; fajfku dokreslí hotovo(). Když kolo
      nepřineslo ani řádek (nepřihlášeno, bez sítě, nebo prostě nic
      nového), převod se nekreslí: dva nulové bloky jsou nábytek. */
  function prubehKonec(poslano, stazeno) {
    var K = window.Etalon.kokonut;
    for (var i = 0; i < deniky.length; i++) {
      var z = deniky[i];
      try { z.d.dalsi('Done'); z.d.hotovo(); } catch (chyba) { /* nic */ }
      var prevod = z.blok.querySelector('[data-p="syncPrevod"]');
      if (!prevod || !K || typeof K.prevod !== 'function') continue;
      if (!poslano && !stazeno) continue;
      prevod.hidden = false;
      try {
        K.prevod(prevod, {
          popisek: 'Sync',
          od: { nazev: 'This device', castka: poslano, ucet: 'rows sent' },
          kam: { nazev: 'Database', castka: stazeno, ucet: 'rows back' }
        }).hotovo();
      } catch (chyba) { prevod.hidden = true; }
    }
    deniky = [];
  }

  function ted() {
    var d = D();
    var s = S();
    if (bezi) return Promise.resolve({ poslano: 0, stazeno: 0, veta: '' });
    if (!d || !s) {
      return hotovo(0, 0, 'This build has no database layer.');
    }
    // Pravidlo 3 zadání: bez přihlášení se nesynchronizuje. Do vlny 12
    // k tomu věta dodávala, že appka jede dál nad vlastní kopií; od
    // vlny 13 žádná vlastní kopie není, takže se neslibuje. Není to
    // chyba, je to stav, tak to věta říká a nic navíc.
    if (!s.vazany()) {
      return hotovo(0, 0, 'Not signed in. Sign in to reach the shared database.');
    }
    if (!s.poSiti() || navigator.onLine === false) {
      return hotovo(0, 0, 'No connection to the server. It will run again on its own.');
    }

    bezi = true;
    posledniVeta = '';
    posledniCesta = false;
    kresliVse();

    var pred = d.skladStav();
    prubehZacni(pred.ceka || 0);

    function konec(veta) {
      var po = d.skladStav();
      bezi = false;
      var poslano = (po.nahoru || 0) - (pred.nahoru || 0);
      var stazeno = (po.dolu || 0) - (pred.dolu || 0);
      prubehKrok(stazeno > 0
        ? 'Fetched ' + stazeno + (stazeno === 1 ? ' row' : ' rows')
        : 'Nothing came back');
      prubehKonec(poslano, stazeno);
      return hotovo(poslano, stazeno, veta);
    }

    // Rozjeté kolo je prosté srovnání: odeslat frontu a stáhnout, co
    // přibylo. Nic se nenahrazuje a nic se lokálně nemaže, pravidlo 4.
    if (d.skladStav().kdy) {
      return s.srovnej().then(function (v) {
        return konec(v.veta);
      }, function () { return konec(''); });
    }

    // Nerozjeté kolo, tedy Davidův případ. Viz PRVNÍ SROVNÁNÍ v hlavičce.
    prubehKrok('Asking the database what it holds');
    return s.prvniNabidka().then(function (n) {
      if (!n) {
        // Buď se obojí ukázalo prázdné a nabídka si značku zapsala sama,
        // nebo se na server nedosáhlo. Srovnání to pozná samo a v druhém
        // případě vrátí nulu bez dotazu.
        return s.srovnej().then(function (v) { return konec(v.veta); },
                                function () { return konec(''); });
      }
      if (!n.nahore) {
        prubehKrok('Uploading this device');
        return s.odesliVse().then(function (v) { return konec(v.veta); },
                                  function () { return konec(''); });
      }
      bezi = false;
      // Kolo se tu nedokončí, rozhodnutí patří obrazovce Sign in;
      // deník to musí říct, jinak by zůstal viset na prvním kroku.
      prubehKrok('Both sides hold rows, waiting for your call');
      prubehKonec(0, 0);
      /* Čtvrtý argument je ta jediná větev, po které se odsud odchází:
         obě strany mají řádky a rozhodnutí mezi nimi tenhle soubor
         neudělá. Věta o tom, kde nabídka stojí, sama nikam nedovede,
         a kdo tam nedojde, ten se nesrovná. */
      return hotovo(0, 0,
        'The database holds ' + d.kusy(n.nahore, 'record') + ' and this device ' +
        d.kusy(n.vPristroji, 'record') + '. Pick which side wins on Sign in.', true);
    }, function () {
      bezi = false;
      prubehKrok('The database could not be reached');
      prubehKonec(0, 0);
      return hotovo(0, 0, '');
    });
  }

  function hotovo(poslano, stazeno, veta, cesta) {
    posledniVeta = veta || '';
    posledniCesta = !!cesta;
    kresliVse();
    return Promise.resolve({ poslano: poslano, stazeno: stazeno, veta: posledniVeta });
  }

  // ============================================================
  // KRESBA DO SETTINGS
  //
  // Blok v obrazovce je do příchodu tohohle souboru schovaný, takže se
  // odkrývá tady a jenom tady. Značky data-p se plní stejnou cestou jako
  // v modulech: najdi uvnitř bloku a napiš text.
  // ============================================================

  /* ZAPISUJE SE JEN TO, CO SE ZMĚNILO, a je to kvůli tiku níž.
     Překreslení běží každých pět vteřin, ale čísla se mezi dvěma tiky
     skoro nikdy nezmění: samočinné kolo skladu jede po minutách a mezi
     ním se nehne ani jedna ze šesti hodnot. Do 30. srpna se přesto
     přepsalo všech devět značek při každém tiku, a každý takový zápis
     zašpiní rozvržení, takže si ho prohlížeč musel před dalším čtením
     dopočítat. Změřeno na sestavené appce v Chromiu, sto překreslení
     bloku beze změny dat, počítáno MutationObserverem: 900 zápisů do
     DOM před, 0 po. Se změněnou hodnotou se zapíše přesně ta jedna. */
  function pis(el, jm, text) {
    var x = el.querySelector('[data-p="' + jm + '"]');
    if (x && x.textContent !== text) x.textContent = text;
  }

  function ukaz(el, jm, ano) {
    var x = el.querySelector('[data-p="' + jm + '"]');
    if (x && x.hidden !== !ano) x.hidden = !ano;
  }

  /** Čas posledního kola. Den, ne vteřina: vteřina se na řádku nedá
      přečíst a otázka zní "kdy naposledy", ne "v kolik". */
  function kdyText(iso) {
    var d = D();
    if (!iso || !d) return 'never';
    var s = String(iso).slice(0, 10);
    return d.datum(s) || s;
  }

  function kresli(el) {
    if (!el) return;
    var x = stav();
    // Blok se odkrývá jedině tehdy, když je za ním sklad. Sestavení bez
    // něj (galerie, zkoušky) ho nechá schovaný: rámeček se čtyřmi nulami,
    // který nemá kdo naplnit, je horší než žádný. Nepřihlášený přístroj
    // ho naopak VIDÍ, a to schválně: je to jediné místo, kde se dozví,
    // proč se jeho data nikam nehýbou.
    if (el.hidden !== !x.sklad) el.hidden = !x.sklad;
    if (!x.sklad) return;

    pis(el, 'syncPopis', 'Sync, ' + popis());
    pis(el, 'syncStav', popis());
    pis(el, 'syncKdy', kdyText(x.kdy));
    pis(el, 'syncNahoru', String(x.nahoru));
    pis(el, 'syncDolu', String(x.dolu));
    pis(el, 'syncCeka', String(x.ceka));

    // Barva jedině tam, kde něco znamená, stejné pravidlo jako u chipu
    // GitHubu (50-system.js:1379). Zelená znamená "kolo jede", žlutá
    // "přihlášený, a přesto se nesynchronizuje", což je přesně ta
    // Davidova vada a nesmí vypadat jako pořádek. Nepřihlášený přístroj
    // zůstává bez barvy: to není chyba, to je volba.
    var chip = el.querySelector('[data-p="syncChip"]');
    if (chip) {
      chip.classList.toggle('uspech', !!(x.vazany && x.srovnany));
      chip.classList.toggle('varovani', !!(x.vazany && !x.srovnany));
    }

    var tl = el.querySelector('[data-akce="syncTed"]');
    if (tl) {
      var popisek = x.bezi ? 'Syncing...' : 'Sync now';
      if (tl.disabled !== !!x.bezi) tl.disabled = !!x.bezi;
      if (tl.textContent !== popisek) tl.textContent = popisek;
    }

    var veta = x.veta || x.potiz || '';
    ukaz(el, 'syncBox', !!veta);
    pis(el, 'syncVeta', veta);
    // Cesta se odkrývá jedině s tou jednou větou, jindy nemá kam poslat.
    ukaz(el, 'syncCesta', !!x.cesta);
  }

  function bloky() {
    return document.querySelectorAll('[data-p="syncBlok"]');
  }

  function kresliVse() {
    var b = bloky();
    for (var i = 0; i < b.length; i++) kresli(b[i]);
  }

  // ============================================================
  // NAPOJENÍ
  //
  // Delegovaný posluchač na dokumentu, ne posluchač na tlačítku: blok
  // v Settings kreslí 50-system.js a překreslení by posluchač na prvku
  // sundalo. Značka data-akce="syncTed" nikde jinde v appce není.
  // ============================================================

  function klik(e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-akce="syncTed"]') : null;
    if (!t) return;
    e.preventDefault();
    ted();
  }

  function vidno() {
    var b = bloky();
    for (var i = 0; i < b.length; i++) {
      if (b[i].offsetParent !== null) return true;
    }
    return false;
  }

  /* PĚTIVTEŘINOVÝ TIK, DVĚ OPRAVY Z 30. SRPNA.
     Do té doby běžel interval pořád a při každém probuzení sáhl přes
     vidno() na offsetParent každé značky syncBlok, což je v sestavené
     appce jedna. offsetParent je čtení rozvržení, takže
     prohlížeč musel dopočítat všechno, co od minulého snímku někdo
     zapsal; a protože kresli() zapisovalo devět značek při každém tiku
     bez ohledu na to, jestli se něco změnilo, mělo to co dopočítávat
     pokaždé. Dvojice zápis, čtení, zápis, čtení dokola.

     1. ZÁPIS JEN PŘI ZMĚNĚ. Drží pis() a ukaz() výš. Když se čísla
        nehnula, tik do DOM nezapíše nic, rozvržení zůstane čisté
        a offsetParent se vrátí z uložené hodnoty. Změřeno: 900 zápisů
        na sto tiků před, 0 po.
     2. NA SKRYTÉ KARTĚ SE NETIKÁ. Interval se při visibilitychange
        zastaví a při návratu se pustí znovu, a to hned s jedním
        překreslením, ne až za pět vteřin. Bez toho by se člověk vrátil
        do appky na starý stav a čekal na něj do dalšího tiku. Změřeno
        na sestavené appce v Chromiu, počítáno přes dotazy na
        offsetParent, jedenáct vteřin na skryté kartě: 2 tiky před,
        0 po. Hned po odkrytí 0 překreslení před, 1 po. Po odkrytí běží
        tik dál jako dřív, 2 za jedenáct vteřin.

     Zastavuje se, a ne jen přeskakuje: prohlížeč sice intervaly na
     skryté kartě zpomalí na jeden za vteřinu, ale nezastaví je, a stav()
     sahá do skladu a do dat, což není nic, co má běžet na pozadí. */
  var kolo = 0;

  function tik() {
    if (document.hidden) return;
    if (vidno()) kresliVse();
  }

  function rozjed() {
    if (kolo) return;
    kolo = setInterval(tik, TIK);
  }

  function zastav() {
    if (!kolo) return;
    clearInterval(kolo);
    kolo = 0;
  }

  function spust() {
    document.addEventListener('click', klik);
    // Změna dat překreslí frontu, protože každý zápis do ní může přidat.
    var d = D();
    if (d && typeof d.pri === 'function') d.pri(function () { kresliVse(); });
    window.addEventListener('hashchange', kresliVse);
    // Samočinné kolo skladu se neohlásí, tak se na ně kouká. Když blok
    // není vidět, neudělá se nic, tedy ani jeden dotaz do DOM navíc.
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { zastav(); return; }
      rozjed();
      tik();
    });
    if (!document.hidden) rozjed();
    kresliVse();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', spust);
  } else {
    spust();
  }

  window.Etalon.sync = {
    stav: stav,
    popis: popis,
    ted: ted,
    kresli: kresli,
    kresliVse: kresliVse
  };
}());
