/* Home cte hotova cisla vlastniku: D.penize(), D.rok(), D.vyhled(),
   D.dnesObvolat() a D.udalostiVse(). Grafy, agenda a rychle cesty
   sdileji jejich data. Bez zustatku se predpoved nekresli. */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  /* Cinnost z tymoveho souboru. Ctenar bydli v app.js, ktery se sklada az
     za moduly. Chybejici soubor neni chyba, je to prazdno a rekne to veta. */
  function tym() {
    var z = window.Etalon.zvenku;
    if (z && typeof z.tym === 'function') return z.tym();
    return { kdy: '', pr: [] };
  }

  /* Mrizka prispevku. Bydli v 72-github.js a moduly se sklada za nim,
     takze Home ji muze cist, ale nezavisle na ni byt: sestaveni bez
     toho modulu je legitimni a sekci pak drzi prazdna cesta k pripojeni. */
  function M() { return window.Etalon.mrizka || null; }

  /* Slot podle klice. */
  function q(el, klic) { return el ? el.querySelector('[data-p="' + klic + '"]') : null; }

  /* Zapis textu jen kdyz se lisi. Kresli bezi pri kazde zmene dat
     a zbytecny zapis by shodil vyber textu pod prstem. */
  function pis(el, klic, text) {
    var x = q(el, klic);
    if (x && x.textContent !== text) x.textContent = text;
    return x;
  }

  /* Ukaz nebo schovej prazdnou vetu. */
  function ukaz(el, klic, ano) {
    var x = q(el, klic);
    if (x) x.hidden = !ano;
    return x;
  }

  /* Vnitrek seznamu jednim retezcem, a jen kdyz se lisi. */
  function seznam(x, kod) {
    if (x && x.innerHTML !== kod) x.innerHTML = kod;
  }

  /* Jmeno udalosti psal clovek a jde do innerHTML, takze projde myckou.
     Mycka je jedna na celou appku, viz preview/esc.js. */
  var esc = window.Etalon.esc;

  /* Pocet do dlazdice. Nula se pise nulou, ne prazdnem: prazdne misto
     vypada jako nenacteny radek, kdeZto nula je odpoved. Dlazdice se
     zaroven ztlumi, at je na prvni pohled videt, kde se nic nestalo. */
  function pocet(el, klic, n) {
    var x = pis(el, klic, D.cislo(n));
    var radek = x && x.closest ? x.closest('.q-polozka') : null;
    if (radek) radek.classList.toggle('prazdny', !n);
  }

  /* Runway v TYDNECH, tedy v teze jednotce, jakou ma obrazovka Runway.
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

  /* Castka do hlavniho cisla, rozdelena na cislice a menu.
     Proc dva sourozenci: brana projdi.js cte textContent slotu penize
     a porovnava ho s D.cislo(zaplaceno) plus Kc, takze slot i s menou
     musi zustat slotem. Bez sourozencu by mel clovek cislo bez meny,
     protoze build.py psane sloty vyprazdnuje a modul je pak stavi znovu. */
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

  /* Cil tuknuti na existujici pohled. Nektere udalosti nesou cil, ktery
     bez id neotevre nic (klient, zakazka, faktura): ty se prelozi na
     seznam, kde clovek radek najde. Neznamy cil se nepousti nikam,
     protoze mrtvy radek je horsi nez veta. Brana projdi.js kontroluje,
     ze kazde data-go vede na existujici pohled. */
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

  /* Tri cisla ze tri modulu. Mesic se anglicky pise velkym pismenem
     vzdycky, takze tu zadne toLowerCase neni. */
  function kresliCisla(el) {
    var p = D.penize();
    pisCastku(el, 'penize', p.zaplaceno);
    pis(el, 'penizeJm', 'Paid, ' + D.MESICE_1[D.dnes().getMonth()]);
    var v = D.vyhled();
    var r = runway(v);
    pis(el, 'runway', r.n);
    pis(el, 'runwayJm', r.jm);
    var z = D.zive().length;
    pis(el, 'prace', D.cislo(z));
    pis(el, 'praceJm', (z === 1 ? 'Job' : 'Jobs') + ' in progress');
    kresliGrafy(el, v);
  }

  /* Grafy prebiraji hotove mesice z Cash a Runway. Nulovy sloupec nema
     minimalni vysku, chybejici zustatek nema vymyslenou krivku.
     Presne hodnoty jsou dostupne pres nativni details i bez hoveru. */
  function hodnoty(radky, klic) {
    return '<details class="pr-values"><summary>Exact values</summary><dl>' + radky.map(function (r) {
      return '<div><dt>' + esc(r.nazev) + ' ' + r.mesic.getFullYear() + '</dt><dd>' +
        esc(D.cislo(r[klic])) + ' Kč</dd></div>';
    }).join('') + '</dl></details>';
  }

  function kresliGrafy(el, v) {
    var prijmy = D.rok().slice(-6);
    var soucetPrijmu = prijmy.reduce(function (soucet, r) { return soucet + r.castka; }, 0);
    var max = Math.max.apply(null, [1].concat(prijmy.map(function (r) { return Math.abs(r.castka); })));
    var maPrijmy = prijmy.some(function (r) { return r.castka !== 0; });
    seznam(q(el, 'prRevenueChart'), '<div class="pr-bars" role="img" aria-label="Paid income by month in CZK. Six-month total: ' +
      esc(D.cislo(soucetPrijmu)) + ' CZK. Exact values below.">' +
      prijmy.map(function (r) {
        return '<div class="pr-bar-column"><div class="pr-bar-track"><i style="height:' +
          (Math.abs(r.castka) / max * 100).toFixed(2) + '%"' + (r.castka < 0 ? ' class="negative"' : '') +
          '></i></div><span>' + esc(r.popisek) + '</span></div>';
      }).join('') + '</div>' + (!maPrijmy ? '<p class="pr-chart-note">No paid invoices in these months.</p>' : '') + (prijmy.some(function (r) { return r.castka < 0; }) ? '<p class="pr-chart-note">Hatched bars show negative income.</p>' : '') + hodnoty(prijmy, 'castka'));
    var radky = v.mesice.slice(0, 6);
    if (!v.maZustatek) {
      seznam(q(el, 'prForecastChart'), '<div class="pr-chart-empty"><svg class="pr-icon" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 4v16h16M7 15l4-5 4 3 5-7M14 8h6v6"/></svg><p>Add your balance to see the forecast.</p><a class="pr-text-link" href="#nastaveni" data-go="nastaveni">Set balance</a></div>');
      return;
    }
    var posledni = radky[radky.length - 1];
    var cisla = radky.map(function (r) { return r.zustatek; });
    var lo = Math.min.apply(null, [0].concat(cisla));
    var hi = Math.max.apply(null, [1].concat(cisla));
    function y(n) { return (100 - (n - lo) / (hi - lo) * 88).toFixed(2); }
    var body = cisla.map(function (n, i) { return (8 + i * 64) + ',' + y(n); });
    var zero = y(0);
    seznam(q(el, 'prForecastChart'), '<svg class="pr-line-chart" viewBox="0 0 336 112" preserveAspectRatio="none" role="img" aria-label="Projected account balance for six months in CZK. Projected balance after six months: ' +
      esc(D.cislo(posledni.zustatek)) + ' CZK. Exact values below.">' +
      '<path class="pr-chart-grid" d="M8 ' + zero + 'H328"/>' +
      '<path class="pr-chart-area" d="M8 ' + zero + ' L' + body.join(' L') + ' L328 ' + zero + 'Z"/>' +
      '<polyline class="pr-chart-line" pathLength="1" points="' + body.join(' ') + '"/>' +
      '</svg><div class="pr-chart-axis">' + radky.map(function (r) { return '<span>' + esc(r.popisek) + '</span>'; }).join('') +
      '</div>' + hodnoty(radky, 'zustatek'));
  }

  /* Mrizka dlazdic. Kazdy pocet ma vlastnika a jen se opisuje.
     Pending drzi dve veci naraz, protoze je drzi i obrazovka Pending:
     nesplnene sliby a nabidky, na ktere klient neodpovedel. Nabidka
     je odpovezena tehdy, kdyz je prijata nebo odmitnuta, cokoli
     jineho porad visi.
     Volani opisuje delku D.dnesObvolat(), nic se tu nepocita podruhe.
     Radar pocita jen nerozhodnute nalezy: prijate uz rozhodnuti maji
     a schovane se nepocitaji vubec. Prazdna mrizka rekne jednu vetu,
     dlazdice zustanou stat a jen se ztlumi. */
  function kresliSeznam(el) {
    var celkem = 0;
    var inbox = D.nezarazene().length;
    pocet(el, 'inbox', inbox);
    celkem += inbox;

    var sliby = D.db.sliby.filter(function (s) { return !s.splneno; }).length;
    var nabidky = D.db.nabidky.filter(function (n) {
      return n.stav !== 'přijatá' && n.stav !== 'odmítnutá';
    }).length;
    pocet(el, 'sliby', sliby + nabidky);
    celkem += sliby + nabidky;

    var volat = 0;
    try { volat = (D.dnesObvolat ? D.dnesObvolat() : []).length; } catch (e) {}
    pocet(el, 'volat', volat);
    celkem += volat;
    pis(el, 'volatDruhy', volat === 0 ? 'Nothing to call today.'
      : (volat === 1 ? 'Client to call today' : 'Clients to call today'));

    var r = { pocet: 0, prijatych: 0 };
    try { r = D.radarStav() || r; } catch (e) {}
    var nalezu = Math.max(0, (r.pocet || 0) - (r.prijatych || 0));
    pocet(el, 'radar', nalezu);
    celkem += nalezu;

    ukaz(el, 'nicNevisi', celkem === 0);
  }

  /* Nejblizsi program z kalendare. TaZ vrstva udalosti, kterou kresli
     obrazovka Calendar (D.udalostiVse), vyfiltrovana na sedm dni
     od dneska. Jen se radi v case a reze na pet, stejny strop jako
     mivalo Next up. Prazdny tyden rekne vetu misto diry.
     Data jsou retezce YYYY-MM-DD, takze se porovnavaji primo,
     bez posunu o casove pasmo. Bez data se radek nekresli: vymyslet
     datum by bylo horsi nez mlcet. */
  function kresliAgenda(el) {
    var dnes = D.den(D.dnes());
    var mez = D.den(new Date(D.dnes().getTime() + 7 * 24 * 3600 * 1000));
    var vse = (D.udalostiVse && D.udalostiVse()) || [];
    var d0 = D.dnes();
    seznam(q(el, 'prWeek'), Array.from({ length: 7 }, function (_, i) {
      var d = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + i);
      var den = D.den(d);
      var n = vse.filter(function (u) { return u.den === den; }).length;
      return '<a href="#kalendar" data-go="kalendar" class="pr-day' + (i === 0 ? ' today' : '') +
        '" aria-label="' + esc(D.datum(den)) + ', ' + n + ' events"' + (i === 0 ? ' aria-current="date"' : '') +
        '><span>' + esc(D.DNY[d.getDay()].slice(0, 2)) + '</span><b>' + d.getDate() + '</b><i' +
        (n ? ' class="has-events"' : '') + '></i></a>';
    }).join(''));
    var tyden = vse.filter(function (u) {
      return u && u.den >= dnes && u.den <= mez;
    }).slice(0, 5);
    seznam(q(el, 'prAgendaSeznam'), tyden.map(function (u) {
      return '<button class="pr-agenda-radek" type="button" data-go="' +
        kamKam(u.kam, 'kalendar') + '">' +
        '<span class="pr-ikona mala" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true">' +
        '<rect x="4" y="5.5" width="16" height="14.5" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/></svg></span>' +
        '<span class="k">' + esc(u.nadpis) + '</span>' +
        '<span class="v">' + esc(D.datumKratce(u.den)) + '</span>' +
        '<span class="pr-smer" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true">' +
        '<path d="m9 6 6 6-6 6"/></svg></span></button>';
    }).join(''));
    ukaz(el, 'prAgendaPrazdno', tyden.length === 0);
  }

  /* Stav tymu jednou vetou. Pocet otevrenych veci patri dlazdicim
     a tady se neopakuje. Tady stoji jen to, odkud veta je: kolik lidi
     soubor nese a ke kteremu dni. Bez souboru je veta prazdnem, ne nulou. */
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

  /* Mrizka roku, totéž kreslení jako GitHub. Home je čtecí plocha
     cizích čísel, takže mřížku kreslí window.Etalon.mrizka
     z 72-github.js; tady se jen přemístí do nové kompozice.
     Bez snímku se sekce schová a místo ní stojí cesta k připojení,
     protože prázdná mřížka by tvrdila, že se celý rok nic nedělo. */
  function kresliRok(el) {
    var m = M ? M() : null;
    var s = m ? m.snimek() : null;
    ukaz(el, 'rok', !!s);
    ukaz(el, 'rokPrazdno', !s);
    if (!s) return;
    seznam(q(el, 'mrizka'), m.svg(s, m.prahy(s.pocty)));
    if (window.Etalon.kresba && q(el, 'mrizka').querySelector('svg.mrizka')) {
      window.Etalon.kresba.pristupny(q(el, 'mrizka').querySelector('svg.mrizka'));
    }
    seznam(q(el, 'legenda'), m.legenda(m.prahy(s.pocty)));
    pis(el, 'rokCelkem', D.cislo(s.celkem || 0));
    var host = q(el, 'mrizka');
    if (host && host.scrollWidth > host.clientWidth) {
      host.scrollLeft = host.scrollWidth;
    }
  }

  O.prehled = {
    ctiModel: function () {
      var penize = D.penize();
      var vyhled = D.vyhled();
      var runwayHodnota = runway(vyhled);
      var runwayWeeks = vyhled.maZustatek && typeof vyhled.runwayTydnu === 'number'
        ? vyhled.runwayTydnu : null;
      var runwayProgress = runwayWeeks === null
        ? (vyhled.maZustatek ? 100 : 0)
        : Math.round(Math.max(0, Math.min(52, runwayWeeks)) / 52 * 100);
      var revenue = D.rok().slice(-6).map(function (x) {
        return { mesic: x.popisek, rok: x.mesic.getFullYear(), castka: x.castka };
      });
      var sliby = D.db.sliby.filter(function (s) { return !s.splneno; }).length;
      var nabidky = D.db.nabidky.filter(function (n) {
        return n.stav !== 'přijatá' && n.stav !== 'odmítnutá';
      }).length;
      var calls = [];
      try { calls = (D.dnesObvolat ? D.dnesObvolat() : []); } catch (e) {}
      var radar = { pocet: 0, prijatych: 0 };
      try { radar = D.radarStav() || radar; } catch (e) {}
      var events = (D.udalostiVse && D.udalostiVse()) || [];
      var todayDate = D.dnes();
      var today = D.den(todayDate);
      var limit = D.den(new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate() + 6));
      var days = Array.from({ length: 7 }, function (_, index) {
        var date = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate() + index);
        var den = D.den(date);
        return {
          date: D.datum(den),
          iso: den,
          day: D.DNY[date.getDay()].slice(0, 2),
          number: date.getDate(),
          count: events.filter(function (event) { return event.den === den; }).length
        };
      });
      var upcoming = events.filter(function (event) {
        return event && event.den >= today && event.den <= limit;
      }).slice(0, 6).map(function (event) {
        return {
          id: event.id || '',
          day: event.den,
          title: event.nadpis,
          date: D.datumKratce(event.den),
          route: kamKam(event.kam, 'kalendar')
        };
      });
      var jobs = D.zive();
      var jobRows = jobs.slice(0, 5).map(function (job) {
        return {
          id: job.id,
          name: job.nazev,
          client: D.jmenoKlienta(job.klient),
          toInvoice: D.kFakturaci(job),
          status: D.stavZakazky(job),
          deadline: job.termin ? D.datumKratce(job.termin) : ''
        };
      });
      var inbox = D.nezarazene().length;
      var pending = sliby + nabidky;
      var radarOpen = Math.max(0, (radar.pocet || 0) - (radar.prijatych || 0));
      var quickLinks = [
        { key: 'inbox', label: 'Inbox', detail: 'Notes with no home', count: inbox, route: 'hromadka' },
        { key: 'calls', label: 'Calls', detail: calls.length === 0 ? 'Nothing to call today.' : (calls.length === 1 ? 'Client to call today' : 'Clients to call today'), count: calls.length, route: 'sliby' },
        { key: 'pending', label: 'Pending', detail: 'Waiting for an answer', count: pending, route: 'sliby' },
        { key: 'radar', label: 'Radar', detail: 'Findings and deadlines', count: radarOpen, route: 'radar' }
      ];
      var openCount = quickLinks.reduce(function (sum, item) { return sum + item.count; }, 0);
      quickLinks.forEach(function (item) {
        item.share = openCount ? Math.round(item.count / openCount * 100) : 0;
      });
      return {
        date: D.DNY[D.dnes().getDay()] + ' ' + D.datum(today),
        metrics: [
          { key: 'paid', label: 'Paid, ' + D.MESICE_1[D.dnes().getMonth()], value: penize.zaplaceno, route: 'kasa' },
          { key: 'runway', label: runwayHodnota.jm, value: runwayHodnota.n, route: 'vyhled' },
          { key: 'jobs', label: (jobs.length === 1 ? 'Job' : 'Jobs') + ' in progress', value: jobs.length, route: 'zakazky' },
          { key: 'pending', label: 'Waiting for an answer', value: pending, route: 'sliby' }
        ],
        revenue: revenue,
        runway: {
          hasBalance: !!vyhled.maZustatek,
          progress: runwayProgress,
          value: runwayHodnota.n,
          label: runwayHodnota.jm,
          horizon: 52
        },
        jobs: jobRows,
        jobCount: jobs.length,
        quickLinks: quickLinks,
        agenda: { days: days, items: upcoming }
      };
    },


    sestav: function () {
      /* Zadny posluchac. Vsechno tukaci na teto plose je data-go,
         tedy cesta na jinou obrazovku, a ty obsluhuje ram sam.
         Vlastni obsluha kliknuti by tu byla druha pravda o tom,
         co tuknuti dela. */
    },

    kresli: function (el) {
      pis(el, 'datum', D.DNY[D.dnes().getDay()] + ' ' + D.datum(D.den(D.dnes())));
      kresliCisla(el);
      kresliSeznam(el);
      kresliAgenda(el);
      kresliTymVeta(el);
      kresliRok(el);
      /* Neu CSS animuje grafy jen pri prechodu nebo zmene dat.
         Sekundovy tik je neprekresluje; reduced motion vse vypina. */
    },

    /* Vterinovy tik ramu. Prepise se jen datum: prekreslit celou
       plochu kazdou vterinu by znamenalo prepocitat penize, vyhled
       i kalendar, tedy nejdrazsi vypocet v appce sedesatkrat
       za minutu. Zbytek prinese dalsi kresli. */
    tik: function (el) {
      if (!el) return;
      pis(el, 'datum', D.DNY[D.dnes().getDay()] + ' ' + D.datum(D.den(D.dnes())));
    }

  };

}());
