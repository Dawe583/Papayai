/* ============================================================
   Papayai, Home as Command Center.

   Domovska obrazovka. Znacky drzi preview/screens/36-prehled.html,
   tenhle soubor do nich pise cisla.

   CO TENHLE MODUL NEPOCITA. Nic. Ani jedno cislo na teto desce
   nevznika tady: penize pocita D.penize(), runway D.vyhled() (uvnitr
   D.odtok() a D.simulace()), praci D.zive(), Inbox D.nezarazene(),
   nalezy D.radarStav(), frontu follow upu D.followup(), vahu nabidek
   D.konverze(), frontu volani D.dnesObvolat(), kalendar D.udalostiVse()
   a mrizku roku kresli window.Etalon.mrizka z 72-github.js. Home je
   ctecka, ne pocitadlo, a je to jedine pravidlo, ktere tuhle obrazovku
   drzi pri zivote: v okamziku, kdy si tady nekdo spocita vlastni cislo,
   zacne pristroj o teze veci tvrdit dve veci naraz. Presne na tohle
   umrel Panel.

   PROC SE CISLA BEROU Z MODULU A NE ZE SOUHRNU. Souhrn by byl ctvrte
   misto, kde ta cisla bydli. Volani funkci, ktere uz maji sveho
   vlastnika, stoji jeden pruchod polem a da se od vlastnika odecist
   pohledem, kdeZto souhrn by se musel drzet v souladu rucne.

   SERAZENI NENI POCITANI. Seznamy bloku Next up, This week, Calls a
   Last activity radi hotove radky v case a rezi je na pet. Otazka
   "co je driv" a "co je nejnovejsi" ma na domovske obrazovce co delat,
   protoze kvuli ni se sem clovek diva rano. Nova velicina tim
   nevznika zadna, stejne jako u puvodniho Next up.

   PRAZDNO JE STAV. Nula neni chyba a nikde se nehlasi cervene. Kazdy
   blok ma vetu v .lg-empty misto prazdneho mista; jedina barva na
   desce je poplach v hlaseni nahore, a to je schovane, dokud D.hori()
   nic nevrati, plus zelena v mrizce, kde barva znamena hustotu dne.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  // Pohyb je volitelny stejne jako vsude jinde: sestaveni bez pohyb.js
  // je legitimni a nahrady konci ve stejnem stavu, jen okamzite.
  var P = window.Etalon.pohyb || {
    lamely: function () {},
    prijel: function () {},
    stagger: function () {},
    slova: function () {}
  };

  /** Mrizka prispevku. Bydli v 72-github.js a moduly se skladaji
      v poradi jmen, takze se na ni nesmi sahnout driv nez pri kresleni.
      Sestaveni bez toho modulu je legitimni: deska pak umi vsechno
      krome mrizky a rekne to vetou misto padu. */
  function M() { return window.Etalon.mrizka || null; }

  /** Cinnost z GitHubu. Ctenar bydli v app.js, ktery se sklada az za
      moduly. Chybejici soubor neni chyba, je to prazdno. */
  function tym() {
    var z = window.Etalon.zvenku;
    if (z && typeof z.tym === 'function') return z.tym();
    return { kdy: '', pr: [] };
  }

  // ============================================================
  // NARADI
  // ============================================================

  function q(el, klic) { return el ? el.querySelector('[data-p="' + klic + '"]') : null; }

  /** Zapis textu jen tehdy, kdyz se opravdu lisi. Kresli() bezi pri
      kazde zmene dat a zbytecny zapis by shodil vyber textu pod prstem. */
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

  /** Vnitrek prvku jednim retezcem, a jen kdyz se lisi. */
  function seznam(x, kod) {
    if (x && x.innerHTML !== kod) x.innerHTML = kod;
  }

  /** Jmeno zakazky psal clovek a jde do innerHTML, takze projde
      myckou. Mrizka roku ji nepotrebuje (sklada se ze samych cisel
      a z pevneho seznamu mesicu), seznam terminu ano. */
  function esc(x) {
    return String(x === null || x === undefined ? '' : x)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /** Pocet do radku rozcestniku. Nula se pise nulou, ne pomlckou ani
      prazdnem: prazdne misto vypada jako nenacteny radek, kdeZto nula
      je odpoved. Radek se zaroven ztlumi, at je na prvni pohled videt,
      kde se nic nestalo. */
  function pocet(el, klic, n) {
    var x = pis(el, klic, D.cislo(n));
    var radek = x && x.closest ? x.closest('.q-polozka') : null;
    if (radek) radek.classList.toggle('prazdny', !n);
  }

  /** Runway v TYDNECH, tedy v teze jednotce, jakou ma obrazovka Runway.
      Dny by byly druha jednotka pro touz vec a clovek by pak na dvou
      obrazovkach videl dve ruzna cisla o jednom runwayi.

      Dve polohy jsou schvalne slovem, ne cislem. Bez zadaneho zustatku
      se runway spocitat neda a nula by lhala, ze jsou penize dosle;
      nad dvanact mesicu simulace nevidi a vymyslene cislo by bylo
      horsi nez priznani. Oboji dela i obrazovka Runway sama. */
  function runway(v) {
    if (!v || !v.maZustatek) return { n: 'Unknown', jm: 'Runway needs a balance' };
    if (v.runwayTydnu === null || v.runwayTydnu === undefined) {
      return { n: 'Over a year', jm: 'Runway' };
    }
    var t = v.runwayTydnu;
    return { n: D.cislo(t), jm: (t === 1 ? 'week' : 'weeks') + ' of runway' };
  }

  /** Castka do hlavniho cisla, rozdelena na cislice a menu.

      DVA SOUROZENCI, NE JEDEN TEXTOVY UZEL. P.spocti (pohyb.js) pocita
      hlavni cisla (.hero, .stats .n, .q-karta .cislo) jedine tehdy,
      kdyz pod nimi lezi PRAVE JEDEN ciselny list bez deti; "12 300 Kc"
      jim neni a Paid jako jedine z trojice nepocitalo. S cislicemi
      a menou vedle sebe najde ciselneListy jediny ciselny list
      a namereno nad sestavenou appkou: P.spocti vrati true a cislo
      projede z 5 316 na 12 300 za 300 ms.

      STRUKTURA SE STAVI TADY, ne jen ve znacce. build.py vyprazdnuje
      sloty, do kterych modul pise (psane_sloty), takze se ve
      vysestavene appce z <span data-p="penize"> stane prazdny obal
      a spany z fragmentu jsou pryc; kdyby se cekalo na ne, mel by
      clovek na Home cislo bez meny. Slot i s menou pritom musi zustat
      slotem: brana projdi.js (ukon "Home opisuje cisla od vlastniku")
      cte jeho textContent a porovnava ho s D.cislo(zaplaceno) plus
      "Kc". */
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

  /** Castka do ticheho cisla. Mena zustava podle docs/21-slovnik.md
      neprelozena, anglicky je jen tvar cisla, ne penize samotne. */
  function kc(n) { return D.cislo(n) + ' Kč'; }

  /** Cil tuknuti na existujici pohled. Nektere radky nesou cil, ktery
      bez id neotevre nic (klient, zakazka, faktura): ty se prelozi na
      seznam, kde clovek radek najde. Neznamy cil se nepousti nikam,
      protoze mrtvy radek je horsi nez veta; brana projdi.js ("Home
      opisuje cisla") totiz kontroluje, ze kazde data-go vede na
      existujici pohled. */
  var KAM_OK = {
    zakazky: 1, kasa: 1, vyhled: 1, klienti: 1, hromadka: 1,
    kalendar: 1, sliby: 1, nabidky: 1, pipeline: 1, radar: 1,
    github: 1, zapis: 1, provoz: 1, terminy: 1, nastaveni: 1
  };
  var KAM_PREKLAD = {
    klient: 'klienti', 'klient-plus': 'klienti',
    zakazka: 'zakazky', faktura: 'kasa'
  };
  function kamKam(kam, zaloha) {
    var k = KAM_PREKLAD[kam] || kam;
    return KAM_OK[k] ? k : zaloha;
  }

  /** Dvoucifra pro cas pod datem. */
  function dva(n) { return (n < 10 ? '0' : '') + n; }

  // ============================================================
  // JISKRA A ZMENA (q-kpi a q-jiskra-radek, knihovna.css:4149 a :4286)
  //
  // HOME PORAD NIC NEPOCITA, a tenhle oddil to nerusi. Rady, ze kterych
  // se jiskry kresli, maji sveho vlastnika: mesicni trzby jsou D.rok(),
  // vyhled zustatku D.vyhled().mesice a prispevky za rok snimek
  // z 72-github.js. Tady se z hotove rady dela jenom CESTA, tedy prevod
  // cisel na body v boxu, a procentni zmena mezi dvema sousednimi
  // hodnotami te rady. Nova velicina nevznika ani jedna.
  //
  // PROC JE PREVOD TADY A NE V kresba.js. kresba.js kresli jiskru jako
  // vlastni rodinu (svg.kresba.jiskra) se svou stupnici, popisky
  // a prazdnem; rodina q-jiskra-radek je oproti tomu hola cesta v boxu
  // 120 na 18 a nic dalsiho neumi ani mit nema. Deset radku prevodu je
  // levnejsi nez treti druh jiskry v appce.
  // ============================================================

  /** Cesta jednou carou pres celou sirku boxu. Rada kratsi nez dva
      body zadnou cestu nema: jeden bod neni trend, je to cislo, ktere
      uz stoji vedle. Rovna rada dostane vodorovnou caru v polovine
      vysky, protoze nula rozpeti by jinak delila nulou.

      Okraj 2 body nahore i dole je pulka tahu: bod na dne by mel
      polovinu cary pod plochou a usekl by se. */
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

  /** Jiskra v radku: cesta plus koncova tecka. Rodina q-jiskra-radek
      ma 120 na 18 bodu a oboji kresli plnou tusi. Prazdna rada schova
      cely prvek; jiskra bez dat je nabytek. */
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

  /** Jiskra uvnitr dlazdice KPI: box 120 na 28, jen cesta, bez tecky.
      Tak ji kresli i vzornik, sekce 86. */
  function kresliJiskruKpi(el, klic, hodnoty) {
    var x = q(el, klic);
    if (!x) return;
    var d = cesta(hodnoty, 120, 28);
    x.hidden = !d;
    if (!d) { x.innerHTML = ''; return; }
    var kod = '<path d="' + d + '"></path>';
    if (x.innerHTML !== kod) x.innerHTML = kod;
  }

  /** Zmena mezi dvema poslednimi hodnotami rady, se sipkou a slovem.
      Barva sama nic nenese: slovo up nebo down stoji vedle vzdycky.

      Z NULY SE PROCENTO NEPOCITA. Kdyz byl minuly mesic nulovy,
      procentni zmena je nekonecno a "up 12 000 %" neni odpoved; v tu
      chvili se rekne, ze srovnani neni. Stejne tak se zmena nekresli
      vubec, kdyz jsou obe hodnoty stejne: nula procent neni zprava. */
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

  /** Co hori. D.hori() vraci tri duvody, kvuli kterym smi appka
      zazvonit; vic jich byt nema a Home si zadny nepridava.

      Vypisuje se prvni a pocet zbylych, ne cely seznam. Deska ma byt
      strucna a horici veci maji vlastni obrazovky, na ktere se z nich
      tukne; seznam peti poplachu na domovske obrazovce je hromadka,
      ne prehled. */
  function kresliHori(el) {
    var h = [];
    try { h = D.hori() || []; } catch (e) { h = []; }
    ukaz(el, 'hori', h.length > 0);
    if (!h.length) return;
    pis(el, 'horiTitulek', D.kusy(h.length, 'urgent thing'));
    pis(el, 'horiText', h[0].text);

    // NA VYSTRAHU SE DA TUKNOUT, VLNA 11. Kazdy duvod, ktery D.hori()
    // vraci, s sebou nese cil cesty (kam: 'kasa' u faktury po
    // splatnosti, kam: 'zakazky' u slibu do 24 hodin), a do tehle vlny
    // ho nikdo nepouzil: deska napsala vetu "Invoice 007 past due" a
    // jedina cesta k te fakture vedla pres listu a dva dalsi kroky.
    // Byla to jedina vec na Home, ktera mluvila o necem nalehavem a
    // nikam nevedla, kdeZto tri cisla nad ni vedou vsechna.
    //
    // Klic data-go cte obsluha ramu (app.js), takze se tim nezavadi
    // nova cesta, jen se dopisuje ta, kterou ma zbytek obrazovky.
    // Kdyz cil chybi, atribut se sunda a deska zustane jen zpravou;
    // tlacitko, ktere nikam nevede, je horsi nez veta.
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

  /** Koho dnes obvolat, jmenem. Pocet drzi radek Calls v rozcestniku
      (slot volat, vlastnik D.dnesObvolat()); tady stoji KDO, tedy prvnich
      pet radku teze fronty serazenych stejne. Cislo se tu neopakuje:
      pocet je v rozcestniku, jmena jsou tady. Prazdna veta patri az
      celemu bloku Pozornost: kdyz nehori nic a nikdo neceka na zavolani,
      rekne to jedna veta za oboji, ne dve vety o tomteZ. */
  function kresliPozornost(el) {
    var h = [];
    try { h = D.hori() || []; } catch (e) { h = []; }
    var volani = [];
    try { volani = (D.dnesObvolat ? D.dnesObvolat() : []) || []; } catch (e) { volani = []; }
    var kod = volani.slice(0, 5).map(function (r) {
      var prvni = (r.duvody && r.duvody[0] && r.duvody[0].proc) || '';
      var vice = (r.duvody && r.duvody.length > 1)
        ? ' (+' + (r.duvody.length - 1) + ' more)' : '';
      return '<button class="cc-radek" type="button" data-go="' + kamKam(r.kam, 'sliby') + '">' +
        '<span class="k">' + esc(r.jmeno) + '</span>' +
        '<span class="v">' + esc(prvni + vice) + '</span></button>';
    }).join('');
    seznam(q(el, 'ccVolatSeznam'), kod);
    ukaz(el, 'ccPozornostPrazdno', h.length === 0 && volani.length === 0);
  }

  /** Tri cisla ze tri modulu. Mesic se anglicky pise velkym pismenem
      vzdycky, takze tu zadne toLowerCase() neni: bylo to ceske pravidlo
      (docs/21-slovnik.md, oddil Formaty). */
  function kresliCisla(el) {
    var p = D.penize();
    // Cislice a mena jsou dva sourozenci uvnitr slotu penize, ne jeden
    // textovy uzel: P.spocti hleda ciselny LIST bez deti a "12 300 Kc"
    // jim neni, kdeZto "12 300" ano. Slot i s menou zustava tam, kde
    // byl, protoze ho cte brana projdi.js; duvod s cisly u znacky
    // v 36-prehled.html. Bez tech sourozencu (stary fragment, cizi
    // sestaveni) se pise cely retezec jako driv.
    pisCastku(el, 'penize', p.zaplaceno);
    pis(el, 'penizeJm', 'Paid, ' + D.MESICE_1[D.dnes().getMonth()]);

    // Dvanact mesicu zaplaceneho, od vlastnika (D.rok()). Jiskra i zmena
    // z nich ctou touz radu, takze nemuzou tvrdit kazda neco jineho.
    // Posledni prvek je tenhle mesic, predposledni minuly.
    var mesice = [];
    try { mesice = D.rok() || []; } catch (e) { mesice = []; }
    var castky = mesice.map(function (m) { return m.castka || 0; });
    // Rok samych nul neni trend, je to prazdna appka: rovna cara na dne
    // by tvrdila, ze se merilo a nic nevyslo.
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
    // Jiskra runwaye je SIMULOVANY ZUSTATEK po mesicich, tedy taZ
    // rada, kterou kresli obrazovka Runway. Bez zadaneho zustatku je
    // v ni null a simulace o penezich nic netvrdi, tak se nekresli nic.
    var zustatky = (v && v.maZustatek && v.mesice)
      ? v.mesice.map(function (m) { return m.zustatek; })
        .filter(function (x) { return typeof x === 'number'; })
      : [];
    kresliJiskruKpi(el, 'runwayJiskra', zustatky);
    // Zmena runwaye je pokles zustatku za prvni mesic vyhledu proti
    // dnesku, tedy jedine srovnani dvou cisel, ktere v te rade je.
    // Runway sam v tydnech se s nicim nesrovnava: minuly tyden si
    // appka nikam nezapisuje.
    kresliZmenu(el, 'runwayZmena',
      zustatky.length ? zustatky[0] : NaN,
      (v && v.maZustatek) ? D.db.nastaveni.zustatek : NaN,
      'this month');

    var z = D.zive().length;
    pis(el, 'prace', D.cislo(z));
    pis(el, 'praceJm', (z === 1 ? 'Job' : 'Jobs') + ' in progress');
  }

  /** Mrizka roku. Bud je snimek, nebo neni; treti moznost neexistuje
      a prazdna mrizka se nekresli, protoze by tvrdila, ze se cely rok
      nic nedelo, kdeZto se jenom nevi. */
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

    // JISKRA POSLEDNICH DVANACTI TYDNU vedle souctu.
    // Mrizka pod ni je mapa roku po dnech a odpovida na otazku KDY;
    // z 53 sloupcu se ale ocima nesecte, kam to jde. Rada se sklada
    // z TYCHZ dennich poctu, ze kterych se kresli mrizka, jen po sedmi:
    // druha pravda o roce tim vzniknout nemuze. Dvanact tydnu je
    // ctvrtina roku, tedy obdobi, za ktere se prace da porovnat s tim,
    // co clovek pamatuje.
    var dny = Array.isArray(s.pocty) ? s.pocty : [];
    var tydny = [];
    for (var i = Math.max(0, dny.length - 84); i + 6 < dny.length; i += 7) {
      var soucet = 0;
      for (var j = 0; j < 7; j++) soucet += dny[i + j] || 0;
      tydny.push(soucet);
    }
    kresliJiskruRadku(el, 'rokJiskra',
      tydny.some(function (t) { return t > 0; }) ? tydny : []);

    // Mrizka se po vykresleni posune na konec. Posledni tydny jsou ta
    // cast roku, kvuli ktere se clovek diva, a rok o 53 tydnech meri
    // 765 bodu, takze se do zadne drahy nevejde cely. Stejny postup
    // jako na obrazovce GitHub.
    var host = q(el, 'mrizka');
    if (host && host.scrollWidth > host.clientWidth) {
      host.scrollLeft = host.scrollWidth;
    }
  }

  /** Rozcestnik na to, co visi. */
  function kresliSeznam(el) {
    var celkem = 0;
    pocet(el, 'inbox', D.nezarazene().length);
    celkem += D.nezarazene().length;

    // Pending drzi dve veci naraz, protoze je drzi i obrazovka Pending:
    // nesplnene sliby a nabidky, na ktere klient neodpovedel. Nabidka
    // je odpovezena tehdy, kdyz je prijata nebo odmitnuta; cokoli
    // jineho porad visi, at se ten stav jmenuje jakkoli.
    var sliby = D.db.sliby.filter(function (s) { return !s.splneno; }).length;
    var nabidky = D.db.nabidky.filter(function (n) {
      return n.stav !== 'přijatá' && n.stav !== 'odmítnutá';
    }).length;
    pocet(el, 'sliby', sliby + nabidky);
    celkem += sliby + nabidky;

    // Koho dnes obvolat (vlna 18, C6): jen opis delky D.dnesObvolat(),
    // nic se tu nepocita podruhe. Nad zkusebnimi daty brany 4 (predani
    // D4: k1 dva duvody, k2 a k3 nabidka bez odpovedi, k4 ukol), v
    // prazdne appce 0. Veta se ridi poctem jako u GitHubu niz, aby
    // mnozne cislo nad jednickou netvrdilo opak cisla vedle sebe.
    var volat = 0;
    try { volat = (D.dnesObvolat ? D.dnesObvolat() : []).length; } catch (e) {}
    pocet(el, 'volat', volat);
    celkem += volat;
    pis(el, 'volatDruhy', volat === 0 ? 'Nothing to call today.'
      : (volat === 1 ? 'Client to call today' : 'Clients to call today'));

    // Radar: nalezy, o kterych se jeste nerozhodlo. Prijate uz rozhodnuti
    // maji a schovane se nepocitaji vubec, ty uz nekdo odmitl.
    var r = { pocet: 0, prijatych: 0 };
    try { r = D.radarStav() || r; } catch (e) {}
    var nalezu = Math.max(0, (r.pocet || 0) - (r.prijatych || 0));
    pocet(el, 'radar', nalezu);
    celkem += nalezu;

    // GitHub: otevrene pull requesty z tymoveho souboru. Neni to cela
    // cinnost tymu, je to ta jeji cast, ktera na nekoho ceka, a presne
    // to se pta nadpis oddilu.
    var t = tym();
    var pr = (t.pr || []).length;
    pocet(el, 'github', pr);
    celkem += pr;
    // Kresba prazdneho stavu nad ctyrmi nulami. Radky zustavaji stat
    // (viz komentar u pocet()), kresba jen rika, ze je to uklid a ne
    // nenactena data. Kresli ji kokonut.js po navesit() z app.js.
    ukaz(el, 'nicNevisi', celkem === 0);
    // Veta se ridi poctem, ne jen tim, jestli soubor je. Mnozne cislo
    // nad nulou ("Pull requests waiting for review" u nuly) tvrdi opak
    // toho, co rika cislo vedle nej.
    pis(el, 'githubDruhy', !t.kdy ? 'Team activity, no file yet'
      : (pr === 0 ? 'Queue is empty'
        : (pr === 1 ? 'Pull request waiting for review'
          : 'Pull requests waiting for review')));
  }

  /** Pohyb leadu: fronta follow upu a mira uspesnosti. Fronta cte tri
      kose z D.followup() (odeslana nabidka bez odpovedi, 7, 14 a 30 dni
      ticha); vahu uspechu vraci D.konverze() a plati, az kdyz je za ni
      aspon pet zodpovezenych nabidek, do te doby mluvi duvod, ne cislo.
      Oboji ma jineho vlastnika nez radek Pending v rozcestniku (ten
      pocita vsechno, co visi), takze se tu zadne KPI neopakuje: tady
      stoji stari cekani a mira, tam stoji soucet. */
  function kresliLeady(el) {
    var f = { sedm: [], ctrnact: [], tricet: [] };
    try { f = D.followup() || f; } catch (e) {}
    var s7 = (f.sedm || []).length;
    var s14 = (f.ctrnact || []).length;
    var s30 = (f.tricet || []).length;
    pis(el, 'ccF7', D.cislo(s7));
    pis(el, 'ccF14', D.cislo(s14));
    pis(el, 'ccF30', D.cislo(s30));
    [['f7', s7], ['f14', s14], ['f30', s30]].forEach(function (par) {
      var radek = el.querySelector('[data-radek="' + par[0] + '"]');
      if (radek) radek.classList.toggle('cc-nula', !par[1]);
    });
    ukaz(el, 'ccLeadPrazdno', (s7 + s14 + s30) === 0);
    var k = null;
    try { k = (D.konverze() || [])[2] || null; } catch (e) { k = null; }
    if (k && k.vlastni) {
      pis(el, 'ccWin', 'Win rate ' + Math.round(k.vaha * 100) + '%, ' +
        D.cislo(k.vzorek) + ' answered');
    } else if (k && k.duvod) {
      pis(el, 'ccWin', k.duvod);
    } else {
      pis(el, 'ccWin', 'No answered proposals yet.');
    }
  }

  /** Stav tymu jednou vetou. Pocet otevrenych pull requestu patri radku
      GitHub v rozcestniku a tady se neopakuje; tady stoji jen to, odkud
      veta je: kolik lidi soubor nese a ke kteremu dni. Bez souboru je
      veta prazdnem, ne nulou. */
  function kresliTymVeta(el) {
    var t = tym();
    if (!t.kdy) {
      pis(el, 'ccTymVeta', 'No team file yet.');
      return;
    }
    var lidi = (t.lide || []).length;
    pis(el, 'ccTymVeta', D.kusy(lidi, 'member') + ' in team file dated ' +
      D.datumKratce(t.kdy));
  }

  /** Posledni aktivita pres vsechno, nejnovejsi prvni. Radek je
      { den, text, kam }: zapisy podle casu, platby podle vystaveni a
      zaplaceni, nabidky podle odeslani a odpovedi, aktivity podle dne.
      Bez data se radek nekresli: vymyslet datum by bylo horsi nez
      mlcet, stejny duvod jako u nalezu bez lhuity v kalendari. Strop
      pet radku je tyZ jako u Next up a This week: domovska obrazovka
      ma rict, co se stalo naposled, ne vsechno. */
  function kresliAktivita(el) {
    var db = D.db, out = [];
    function pridej(denTxt, casTxt, text, kam) {
      if (!denTxt || !text) return;
      out.push({
        klic: String(denTxt) + ' ' + String(casTxt || ''),
        denTxt: denTxt, text: text, kam: kam
      });
    }
    (db.zapisy || []).forEach(function (w) {
      if (!w || !w.cas) return;
      var d = new Date(w.cas);
      if (isNaN(d.getTime())) return;
      var text = String(w.text || w.prepis || '').trim().slice(0, 60) || 'Note';
      pridej(D.den(d), dva(d.getHours()) + ':' + dva(d.getMinutes()),
        'Note: ' + text, 'hromadka');
    });
    (db.platby || []).forEach(function (p) {
      if (!p) return;
      var jmeno = ('Invoice ' + (p.cislo || '')).trim();
      if (p.vystaveno) pridej(p.vystaveno, '', jmeno + ' issued', 'kasa');
      if (p.zaplaceno) pridej(p.zaplaceno, '', jmeno + ' paid', 'kasa');
    });
    (db.nabidky || []).forEach(function (n) {
      if (!n) return;
      if (n.odeslano) pridej(n.odeslano, '', 'Proposal sent', 'nabidky');
      if (n.odpoved) pridej(n.odpoved, '', 'Proposal ' + String(n.stav || ''), 'nabidky');
    });
    (db.aktivity || []).forEach(function (a) {
      if (!a || !a.kdy) return;
      var druh = String(a.druh || '');
      druh = druh.charAt(0).toUpperCase() + druh.slice(1);
      var text = String(a.text || '').trim().slice(0, 60);
      pridej(a.kdy, a.cas || '',
        (druh + (text ? ': ' + text : '')).slice(0, 80) || 'Activity', 'klienti');
    });
    out.sort(function (a, b) { return a.klic < b.klic ? 1 : (a.klic > b.klic ? -1 : 0); });
    var top = out.slice(0, 5);
    seznam(q(el, 'ccAktivitaSeznam'), top.map(function (r) {
      return '<button class="cc-radek" type="button" data-go="' + r.kam + '">' +
        '<span class="k">' + esc(r.text) + '</span>' +
        '<span class="v">' + esc(D.datumKratce(r.denTxt)) + '</span></button>';
    }).join(''));
    ukaz(el, 'ccAktivitaPrazdno', top.length === 0);
  }

  // ============================================================
  // BOKY
  //
  // Kontext ke trem cislum v CELE, jeden blok na jedno cislo. Na sirsi
  // plose stoji boky vedle sebe v druhem sloupci, na telefonu pod sebou,
  // tedy tyZ obsah v jinem poradi drah.
  //
  // HOME PORAD NIC NEPOCITA. Kazde cislo v blocich ma sveho vlastnika:
  // penize D.penize(), vyhled D.vyhled(), terminy jsou zive zakazky
  // s terminem serazene v case. Kdyby si Home spocitala vlastni cislo,
  // zacne pristroj o teze veci tvrdit dve veci naraz; presne na tohle
  // umrel Panel.
  //
  // PRAZDNO JE VETA, NE MEZERA. Blok se nekresli prazdny a neschovava
  // se: kdyz v nem nic neni, rekne to .lg-empty. V cerstve
  // nainstalovanem pristroji je tak na prvni pohled videt, co tu bude,
  // az data prijdou, a ne dira v desce.
  // ============================================================

  /** Rozpad penez. TaZ funkce, ze ktere bere hlavni cislo Cash, jen
      jina pole: co je vystavene, co ceka na zaplaceni, co je po
      splatnosti a co se da vystavit hned. */
  function kresliBokPenez(el) {
    var p = D.penize();
    var neco = !!(p.fakturovano || p.ceka || p.poSplatnosti || p.nefakturovano);
    pis(el, 'bpFakturovano', kc(p.fakturovano || 0));
    pis(el, 'bpCeka', kc(p.ceka || 0));
    pis(el, 'bpPoSplatnosti', kc(p.poSplatnosti || 0));
    pis(el, 'bpKVystaveni', kc(p.nefakturovano || 0));
    var obal = q(el, 'hpBokPenize');
    var list = obal ? obal.querySelector('.list') : null;
    if (list) list.hidden = !neco;
    ukaz(el, 'ccPenezPrazdno', !neco);
  }

  /** Z ceho se runway sklada: zustatek, mesicni odtok, jisty prijem
      a vazena pipeline. Vsechno z jednoho volani D.vyhled(), tedy
      z teze simulace, jakou kresli obrazovka Runway. */
  function kresliBokRunway(el) {
    var v = D.vyhled() || {};
    // Odtok je objekt (provoz, odber, dan, celkem), ne cislo: bere se
    // z nej celkem, tedy to, co obrazovka Runway kresli jako mesicni
    // odtok. Secist dily znovu tady by byla druha pravda o teze veci.
    var odtok = (v.odtok && typeof v.odtok === 'object') ? v.odtok.celkem : 0;
    var neco = !!(v.maZustatek || odtok || v.jisteCelkem || v.vazeneCelkem);
    pis(el, 'brZustatek', v.maZustatek ? kc(D.db.nastaveni.zustatek) : 'Not set');
    pis(el, 'brOdtok', kc(odtok || 0));
    pis(el, 'brJiste', kc(v.jisteCelkem || 0));
    pis(el, 'brVazene', kc(v.vazeneCelkem || 0));
    var obal = q(el, 'hpBokRunway');
    var list = obal ? obal.querySelector('.list') : null;
    if (list) list.hidden = !neco;
    ukaz(el, 'ccRunwayPrazdno', !neco);
  }

  /** Nejblizsi terminy zivych zakazek. Neni to pocitani, je to razeni
      v case nad tim, co vraci D.zive(): otazka "co je driv" ma na
      domovske obrazovce co delat, protoze kvuli ni se sem clovek
      diva rano.

      Pet radku je strop. Delsi seznam je obrazovka Deadlines a ta
      existuje; domovska obrazovka ma rict, co je na rade, ne vsechno. */
  function terminy() {
    return D.zive()
      .filter(function (z) { return !!z.termin; })
      .sort(function (a, b) { return a.termin < b.termin ? -1 : 1; })
      .slice(0, 5);
  }

  function kresliBokTerminu(el) {
    var t = terminy();
    seznam(q(el, 'hpNaRadeSeznam'), t.map(function (z) {
      return '<div class="row"><span class="k">' + esc(z.nazev) + '</span>' +
        '<span class="v muted">' + esc(D.zbyva(z.termin)) + '</span></div>';
    }).join(''));
    ukaz(el, 'ccRadePrazdno', t.length === 0);
  }

  /** Tento tyden z kalendare. TaZ vrstva udalosti, kterou kresli
      obrazovka Calendar (D.udalostiVse), vyfiltrovana na sedm dni
      od dneska. Home je ctecka, ne pocitadlo: tady se nic nepricita,
      jen se radi v case a omezuje na pet radku, stejny strop jako
      u Next up. Prazdny tyden rika vetu misto diry.
      Data jsou retezce YYYY-MM-DD (D.den vraci retezec, ne Datum),
      takze se porovnavaji primo, bez posunu o casove pasmo. */
  function kresliBokTyden(el) {
    var dnes = D.den(D.dnes());
    var mez = D.den(new Date(D.dnes().getTime() + 7 * 24 * 3600 * 1000));
    var vse = (D.udalostiVse && D.udalostiVse()) || [];
    var tyden = vse.filter(function (u) {
      return u && u.den >= dnes && u.den <= mez;
    }).slice(0, 5);
    seznam(q(el, 'hpTydenSeznam'), tyden.map(function (u) {
      return '<div class="row"><span class="k">' + esc(u.nadpis) + '</span>' +
        '<span class="v muted">' + esc(D.datumKratce(u.den)) + '</span></div>';
    }).join(''));
    ukaz(el, 'ccTydenPrazdno', tyden.length === 0);
  }

  // ============================================================
  // OBRAZOVKA
  // ============================================================

  O.prehled = {

    sestav: function () {
      // Zadny posluchac. Vsechno tukaci na teto desce je [data-go],
      // tedy cesta na jinou obrazovku, a ty obsluhuje ram sam (app.js,
      // oddil Dosah klavesnice a rozcestnik). Vlastni obsluha kliknuti
      // by tu byla druha pravda o tom, co tuknuti dela.
    },

    kresli: function (el) {
      var datum = pis(el, 'datum', D.DNY[D.dnes().getDay()] + ' ' + D.datum(D.den(D.dnes())));
      // Datum po slovech (motion.dev/docs/stagger, Motion 12.23).
      // P.slova si drzi dataset.slova s poslednim textem, takze pri
      // vterinovem tiku nedela nic; prepise se jedine po pulnoci nebo
      // po vstupu na obrazovku. Nejvyz ctyri slova krat 32 ms plus
      // 225 = 353 ms, pod stropem 420. Delsi nez radka a pul se
      // preskoci, o to se stara sama.
      if (datum) P.slova(datum);
      kresliHori(el);
      kresliPozornost(el);
      kresliCisla(el);
      kresliRok(el);
      kresliSeznam(el);
      kresliBokPenez(el);
      kresliBokRunway(el);
      kresliBokTerminu(el);
      kresliBokTyden(el);
      kresliLeady(el);
      kresliTymVeta(el);
      kresliAktivita(el);

      // Dosednuti po jednom, ale jen pri vstupu na obrazovku. Radky
      // stoji v jednom q-seznam, takze by pro najezd plochy byly jeden
      // prvek a prijely by naraz; lamely delaji toteZ o patro niz.
      // Cisla nahore prijedou po sobe zleva doprava, tedy v poradi,
      // ve kterem se ctou.
      if (!window.Promise) return;
      Promise.resolve().then(function () {
        var plocha = el.querySelector('.stage') || el;
        if (!plocha.classList.contains('najezd')) return;
        // Lamely, ne prichod soucastek: trojice cisel ani radky
        // rozcestniku nejsou soucastky z knihovny, jsou to prime deti
        // sve plochy, a presne na to lamely jsou. Hlaseni o tom, co
        // hori, je naopak q-alert, tedy soucastka, a to si vezme
        // prichod nad celou deskou.
        // TROJICE CISEL PRIJIZDI OD STREDU, druha vlna
        // (motion.dev/docs/stagger, Motion 12.23: stagger(krok, {from:
        // "center", startDelay, ease})). Do tehle vlny to byly lamely
        // zleva doprava, tedy 0, 1, 2, a Runway uprostred prijel jako
        // druhy; od stredu je poradi 1, 0, 1, takze prvni dosedne to
        // cislo, kvuli kteremu se sem rano kouka. easeOut necha radu
        // zacit huste: 0 a 1 misto 0 a 1 pri dvou krocich je toteZ,
        // rozdil je videt od tri kroku vyz, a je tu kvuli jednotnosti
        // se zbytkem druhe vlny.
        //
        // START 1, KDYZ HORI. Nad trojici stoji vystrazna deska
        // (q-alert.varovani) a ta si bere prichod jako soucastka; bez
        // posunu by cisla prijela zaroven s ni a poplach by se ztratil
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

    /** Vterinovy tik ramu. Datum a vystraha se prepisuji, nic vic:
        prekreslit celou desku kazdou vterinu by znamenalo prepocitat
        penize, runway, rok i boky, tedy nejdrazsi vypocet v appce
        sedesatkrat za minutu. Seznam volani v bloku Pozornost se
        prekresluje s deskou, ne s tikem, takze o pulnoci ho prinese
        dalsi kresli; vterina na nem nic nemeni. */
    tik: function (el) {
      if (!el) return;
      pis(el, 'datum', D.DNY[D.dnes().getDay()] + ' ' + D.datum(D.den(D.dnes())));
      kresliHori(el);
    }

  };

}());
