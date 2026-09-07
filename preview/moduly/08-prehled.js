/* ============================================================
   Papayai, Home jako klidny pristroj.

   Proc nova skladba: D10 chce neumorphism a ZCELA JINOU kompozici nez dnesek,
   takze tu nejsou zadne sekce Needs attention ani Money and work ani Active work.
   Poradi je klidne: hlavicka s datem a jednim CTA, velka neu hero karta,
   mrizka ctyr dlazdic, jedna agenda a jedna veta tymu.

   Proc zadne sklo: povrch a stiny patri vrstve preview/neu.css, zadne
   lg tridy se tu nepouzivaji. Stin nikdy nenese vyznam sam, kazdy stav
   nese i text nebo atribut.

   CO TENHLE MODUL NEPOCITA. Nic. Kazde cislo ma vlastnika: penize pocita
   D.penize(), vyhled D.vyhled(), praci D.zive(), Inbox D.nezarazene(),
   frontu volani D.dnesObvolat(), nalezy D.radarStav(), kalendar
   D.udalostiVse() a vetu tymu cita tymovy soubor z app.js. Home je
   ctecka, ne pocitadlo. Kdyby si spocital vlastni cislo, zacne pristroj
   o teze veci tvrdit dve veci naraz.

   SERAZENI NENI POCITANI. Agenda radi hotove udalosti v case a reze je
   na pet. Otazka co je driv ma na domovske obrazovce co delat, protoze
   kvuli ni se sem clovek diva rano. Nova velicina tim nevznika zadna.

   PRAZDNO JE VETA. Nula se pise nulou a prazdny seznam rekne vetu misto
   diry. V cerstve nainstalovanem pristroji je tak videt, co tu bude,
   az data prijdou.
   ============================================================ */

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

  /* Jmeno udalosti psal clovek a jde do innerHTML, takze projde myckou. */
  function esc(x) {
    return String(x === null || x === undefined ? '' : x)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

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
    var tyden = vse.filter(function (u) {
      return u && u.den >= dnes && u.den <= mez;
    }).slice(0, 5);
    seznam(q(el, 'prAgendaSeznam'), tyden.map(function (u) {
      return '<button class="pr-agenda-radek" type="button" data-go="' +
        kamKam(u.kam, 'kalendar') + '">' +
        '<span class="k">' + esc(u.nadpis) + '</span>' +
        '<span class="v">' + esc(D.datumKratce(u.den)) + '</span></button>';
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
      /* Proc bez pohybu: pristroj ma byt klidny a zustat citelny
         i pri snizenem pohybu. Zadny prvek sem neprijizdi. */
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
