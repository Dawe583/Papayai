/* ============================================================
   Papayai, SEO klienta na kartě Client plus. Vlna 18, docs/41-vlna18.md
   oddíl 3.3 S9, smlouva řetězu docs/42-seo.md.

   Jediný slot: [data-p="kpSeo"] na 46-klient.html (.list.tight pod
   popiskem SEO). Modul nic nepočítá a nikam nesahá: čtení dává
   window.Etalon.zvenku.seo() a seoProWeb(otisk) z app.js (čtečka S8),
   web klienta D.webKlienta() z data.js (dráha D4) a jediný zápis, který
   odsud vede, je klient.web z pole v prázdném stavu.

   PROČ VLASTNÍ SOUBOR A PROČ OBAL. 40-obchod.js má 3581 řádků (wc -l,
   5. září 2026) a renderer Client plus (O.kontakty, alias
   O['klient-plus']) píše dráha D5 souběžně. Rám appky volá na jeden
   pohled jediný renderer (app.js, vykresli: O()[jmeno].kresli), takže
   tenhle modul ten renderer obalí: napřed pustí původní kresli, potom
   dokreslí svůj slot. Moduly se skládají v pořadí jmen (build.py,
   moduly_soubory), 40 stojí před 41, obal tedy vždycky vidí hotový
   renderer; bez něj kreslí sám. Sestavení bez tohohle souboru je dál
   legitimní: slot zůstane s prázdným stavem z fragmentu.

   PÁROVÁNÍ PŘES OTISK, NE DOMÉNU. /seo.json nese sha256(hostname
   malými písmeny, bez koncové tečky), týž vzorec jako otisk()
   v seo/spolecne.js, protože soubor visí na veřejné adrese a seznam
   webů klientů je seznam klientů. Otisk se počítá tady přes
   crypto.subtle.digest z klient.web; v nezabezpečeném kontextu (http
   mimo localhost) crypto.subtle není a karta zůstane v prázdném stavu,
   protože párovat se nedá a hádat je horší než mlčet.

   PRÁZDNÝ STAV JE HLAVNÍ STAV (docs/16-backlog.md:812 až 813). Klient
   bez webu, web bez čtení a čtení bez tohohle webu nesou větu
   v .list .prazdno, ne prázdnou desku: nad prázdnou appkou (projdi.js)
   a nad zkušebními daty bez /seo.json je to jediné, co se z tohohle
   modulu nakreslí.

   ODSAZENÍ OBSAHU (docs/material.md, oddíl 7). Řádky jsou .row v
   .list.tight, takže vodorovných 12 a svislých 12 v prvním a posledním
   řádku dává etalon.css (K5), ne tenhle modul. Číselník skóre
   (.q-cifernik, vlna 17) sedí uvnitř .v řádku, ne jako přímé dítě
   plátu, takže brána pretek.js třída F měří jen pár plát a řádek;
   změřeno scratch kopií pretek.js nad kartou se čtením (hotovo-D6b.md).

   TEXTY ROZHRANÍ ANGLICKY jako zbytek appky; věty nálezů přicházejí
   z katalogu seo/kontroly/katalog.js česky a kreslí se tak, jak
   přišly: katalog je jediná definice vět a druhá kopie v appce by se
   s ním rozešla v den, kdy někdo přidá kontrolu.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // Rám i čtečka se skládají až za moduly, takže se hledají při každém
  // použití, ne jednou při načtení.
  function A() { return window.Etalon.app || null; }
  function ZV() { return window.Etalon.zvenku || null; }
  function rekni(text) { var a = A(); if (a) a.rekni(text); }
  function projev() { var a = A(); if (a) a.prekresli(); }

  /** Id klienta z argumentu pohledu, stejně jako argument()
      v 40-obchod.js: rám ho drží v app.arg, bez rámu se čte z hashe. */
  function argument() {
    var a = A();
    if (a) return a.arg;
    return (location.hash || '').replace('#', '').split(':')[1] || null;
  }

  // ============================================================
  // NÁŘADÍ
  // Táž trojice jako v 40-obchod.js a 42-denik.js: modul si ji nese
  // sám, protože sdílené nářadí by vyžadovalo pořadí modulů, na které
  // se nesmí spoléhat.
  // ============================================================

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function radek(k, v) {
    return '<div class="row"><span class="k">' + k + '</span><span class="v">' + v + '</span></div>';
  }

  function prazdno(nadpis, veta) {
    return '<div class="prazdno"><b>' + esc(nadpis) + '</b>' + esc(veta) + '</div>';
  }

  function p(el, klic) { return el.querySelector('[data-p="' + klic + '"]'); }

  function dnuOd(datum) {
    if (!datum) return 0;
    return Math.round((D.dnes() - D.zDne(datum)) / D.DEN);
  }

  // ============================================================
  // SLOVA
  // Závažnost a kategorie přicházejí jako klíče výčtu ze schématu
  // (seo/schema.json); tady dostanou anglické slovo pro displej.
  // ============================================================

  var ZAVAZNOSTI = ['kriticka', 'vysoka', 'stredni', 'nizka', 'info'];
  var ZAVAZNOST_EN = { kriticka: 'critical', vysoka: 'high', stredni: 'medium', nizka: 'low', info: 'info' };
  var KATEGORIE_EN = {
    technika: 'technical', obsah: 'content', stranka: 'on-page', schema: 'schema',
    rychlost: 'speed', ai: 'AI', obrazky: 'images'
  };
  // Tři řádky nálezů (docs/41 S9): karta je přehled, ne audit; celý
  // seznam třiceti nálezů patří do Reportu ve vlně 19.
  var NALEZU = 3;

  /** Nejvyšší závažnost v poli řádků, nebo prázdno. */
  function nejvyssi(seznam) {
    var i = ZAVAZNOSTI.length;
    seznam.forEach(function (x) {
      var j = ZAVAZNOSTI.indexOf(x.zavaznost);
      if (j >= 0 && j < i) i = j;
    });
    return i < ZAVAZNOSTI.length ? ZAVAZNOSTI[i] : '';
  }

  // ============================================================
  // OTISK WEBU
  //
  // sha256 hostname přes crypto.subtle je asynchronní, kdežto kresli()
  // je synchronní a musí skončit vždycky stejně. Otisky se proto drží
  // v paměti modulu: první kresli() výpočet spustí a nakreslí prázdný
  // stav, dokončení překreslí obrazovku a druhé kresli() už otisk najde.
  // Hostname zůstává jen v téhle paměti a v klient.web; do souboru ani
  // do hlášky nejde.
  // ============================================================

  var otisky = {};    // hostname -> 64 hex, nebo '' když se spočítat nedá
  var pocitam = {};   // hostname -> true, dokud digest běží

  /** Hostname z klient.web, které D.webKlienta() drží jako https://host
      (data.js): malými písmeny a bez koncové tečky, přesně jako
      otisk() v seo/spolecne.js. */
  function hostname(web) {
    return String(web || '').toLowerCase().replace(/^https:\/\//, '').replace(/\.+$/, '');
  }

  function hex(buf) {
    var b = new Uint8Array(buf);
    var s = '';
    for (var i = 0; i < b.length; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16);
    return s;
  }

  /** Otisk hostname: řetězec 64 hex, '' když ho nejde spočítat
      (nezabezpečený kontext, starý prohlížeč), null dokud se počítá. */
  function otiskWebu(host) {
    if (!host) return '';
    if (Object.prototype.hasOwnProperty.call(otisky, host)) return otisky[host];
    var c = window.crypto && window.crypto.subtle;
    if (!c || !window.TextEncoder) { otisky[host] = ''; return ''; }
    if (!pocitam[host]) {
      pocitam[host] = true;
      try {
        c.digest('SHA-256', new TextEncoder().encode(host)).then(function (buf) {
          otisky[host] = hex(buf);
          delete pocitam[host];
          // Jen překreslení karty, na kterou se právě dívám; když už
          // jsem jinde, otisk počká v paměti na příští kresli().
          var a = A();
          if (a && a.aktualni === 'klient-plus') a.prekresli();
        }, function () {
          otisky[host] = '';
          delete pocitam[host];
        });
      } catch (e) {
        otisky[host] = '';
        delete pocitam[host];
      }
    }
    return null;
  }

  // ============================================================
  // KARTA
  // ============================================================

  function cifernik(popis, hodnota) {
    return '<span class="q-cifernik"><span class="popis">' + esc(popis) + '</span>' +
      '<span class="hodnota">' + esc(hodnota) + '</span></span>';
  }

  /** Řádek s dnem běhu pro web bez odpovědi a web se zákazem, kde
      číselník není. Nad hranicí důvěry (zvenku.seoMeze().strop, 14 dní
      v app.js) se řekne, že čtení je staré: tichá karta by tvrdila
      "web je v pořádku" i tehdy, když se venku měsíc neběželo. */
  function radekBehu(kdy) {
    var zv = ZV();
    var strop = zv && zv.seoMeze ? zv.seoMeze().strop : 14;
    var dnu = dnuOd(kdy);
    var v = esc(kdy);
    if (dnu > strop) v += ' <span class="muted">stale, ' + dnu + ' days</span>';
    return radek('Run', v);
  }

  /** Karta jednoho webu ze čtení. Stav chybi a zakazano jsou věta, ne
      číslo: skóre 91 u webu, který neodpověděl, by bylo číslo o ničem
      (docs/42-seo.md: u obou je stranek 0 a skóre jen z T01 nebo T03). */
  function kartaWebu(w, kdy) {
    var radky = [];
    if (w.stav === 'chybi') {
      radky.push(radek('Site did not respond', ''));
      radky.push(radekBehu(kdy));
      return radky.join('');
    }
    if (w.stav === 'zakazano') {
      radky.push(radek('robots.txt forbids reading', ''));
      radky.push(radekBehu(kdy));
      return radky.join('');
    }

    // Skóre vedle dne běhu, ke kterému patří. Klíč řádku nese jen den:
    // řádek je flex a hodnota s číselníkem (min-width 104) má flex-shrink
    // 1, takže delší klíč ji vytlačí přes hranu plátu; druhý snímek
    // (seo-cteni3.log, slot 402) měl v klíči i poznámku a číselník
    // vyjel doprava a ořízl se na "SCOR". Poznámka o stránkách, stáří
    // a odhadu má proto vlastní řádek pod číselníkem. První snímek
    // (seo-cteni1.log) měl vedle číselníku ještě srovnání s minulým
    // během a datum se na 402 lámalo uprostřed ("2026-08-" a "29"),
    // tak má srovnání taky vlastní řádek.
    radky.push(radek('Run ' + esc(kdy), cifernik('Score', w.skore)));

    // Kategorie s nahrada true (ve vlně 18 obsah, rychlost a AI, bez
    // modelu a bez Lighthouse) se přiznají jako odhad, protože číslo bez
    // toho přiznání by lhalo o tom, co se měřilo. Stáří nad hranicí
    // důvěry (zvenku.seoMeze().strop, 14 dní v app.js) se řekne tady.
    var odhad = Object.keys(w.kategorie).filter(function (k) { return w.kategorie[k].nahrada; })
      .map(function (k) { return KATEGORIE_EN[k] || k; });
    var zv = ZV();
    var strop = zv && zv.seoMeze ? zv.seoMeze().strop : 14;
    var dnu = dnuOd(kdy);
    var pozn = [w.stranek + (w.stranek === 1 ? ' page' : ' pages')];
    if (dnu > strop) pozn.push('stale, ' + dnu + ' days');
    if (odhad.length) pozn.push(odhad.join(', ') + ' estimated');
    radky.push(radek('<span class="muted">' + esc(pozn.join(', ')) + '</span>', ''));

    // Srovnání s minulým během jen tehdy, když minulý běh je: při
    // prvním běhu není s čím srovnat a šipka bez srovnání by byla dojem.
    if (w.minule) {
      var rozdil = w.skore - w.minule.skore;
      var zmena;
      if (rozdil === 0) zmena = 'same as ' + esc(w.minule.vzniklo);
      else zmena = '<i aria-hidden="true">' + (rozdil > 0 ? '&uarr;' : '&darr;') + '</i> ' +
        (rozdil > 0 ? 'up ' : 'down ') + Math.abs(rozdil) + ' since ' + esc(w.minule.vzniklo);
      radky.push(radek('Change', zmena));
    }

    // Tři nejvážnější nálezy. Čtečka je seřadila od kritických, věta
    // je z katalogu a cesta jen /… bez hostu, prázdná cesta se
    // nekreslí. Cesta stojí v klíči za větou, ne ve sloupci hodnoty:
    // třetí snímek (osivo-snimky.log, slot 402) měl cestu v .v a při
    // dlouhé větě se sloupec zúžil tak, že se "/o-nas" lámalo na "/o-"
    // a "nas"; v klíči teče cesta za větou a láme se jen tam, kde se
    // nevejde celá.
    if (w.nalezy.length) {
      w.nalezy.slice(0, NALEZU).forEach(function (n) {
        radky.push(radek(
          '<span class="muted">' + esc(ZAVAZNOST_EN[n.zavaznost] || n.zavaznost) + ' ' + esc(n.kod) + '</span> ' + esc(n.text) +
          (n.cesta ? ' <span class="muted">' + esc(n.cesta) + '</span>' : ''),
          ''
        ));
      });
      if (w.nalezy.length > NALEZU) {
        radky.push(radek('<span class="muted">and ' + (w.nalezy.length - NALEZU) + ' more</span>', ''));
      }
    } else {
      radky.push(radek('No findings', ''));
    }

    // Drift: počet a nejvyšší závažnost; první běh nemá s čím srovnat.
    var drift;
    if (!w.minule) drift = '<span class="muted">first run</span>';
    else if (!w.drift.length) drift = 'no change since ' + esc(w.minule.vzniklo);
    else drift = w.drift.length + (w.drift.length === 1 ? ' change' : ' changes') +
      ', highest ' + esc(ZAVAZNOST_EN[nejvyssi(w.drift)] || '');
    radky.push(radek('Drift', drift));

    // Posudek modelu je nepovinný a ve vlně 18 se nepíše; když přijde,
    // je po myčce čtečky a kreslí se jako věta.
    if (w.posudek) radky.push(radek(esc(w.posudek), ''));
    return radky.join('');
  }

  /** Pole pro web v prázdném stavu: karta bez webu nemá co párovat,
      tak nabídne, kam ho dopsat. Hodnota se do řetězce nepíše, žije
      jen v DOM; kresli() beze změny dat řetězec porovná a nepřepíše,
      takže rozepsaný web přežije překreslení. Třída hodnota drží
      rodinu vpisované hodnoty z Nastavení: pole 84 na 44 bodů (cíl
      prstu 44); bez ní měřilo 190 na 24 (pokus-pole.js, 402), tedy
      širší, ale bez cíle 44 a bez studny. Dlouhý web v něm roluje. */
  function poleWebu() {
    return radek('Web',
      '<input class="psaci hodnota" type="url" inputmode="url" data-pole="kpSeoWeb"' +
      ' autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://"' +
      ' aria-label="Client web">');
  }

  /** Celý obsah slotu jako řetězec podle stavu klienta a čtení. */
  function slozit(id) {
    var k = id ? D.klient(id) : null;
    if (!k) return prazdno('No client selected', 'Open a client card to see its SEO reading.');
    var host = hostname(D.webKlienta(k.web));
    if (!host) {
      return prazdno('No web on file', 'Add the client web; the weekly SEO run reads it.') + poleWebu();
    }
    var otisk = otiskWebu(host);
    if (otisk === '') return prazdno('No SEO reading yet', 'Pairing the web needs a secure connection.');
    var zv = ZV();
    var cteni = zv && zv.seo ? zv.seo() : { kdy: '', weby: [] };
    if (otisk === null || !cteni.kdy) {
      return prazdno('No SEO reading yet', 'The weekly SEO run fills this in.');
    }
    var w = zv.seoProWeb(otisk);
    if (!w) {
      var archiv = zv.seoMeze ? zv.seoMeze().archiv : 60;
      if (!cteni.weby.length && dnuOd(cteni.kdy) > archiv) {
        return prazdno('SEO reading is too old', 'The last run of ' + cteni.kdy + ' is over ' + archiv + ' days old.');
      }
      return prazdno('Web not in the last SEO run', 'The run of ' + cteni.kdy + ' did not read this web.');
    }
    return kartaWebu(w, cteni.kdy);
  }

  function kresliSeo(el) {
    var host = p(el, 'kpSeo');
    // Slot přidává fragment 46-klient.html; sestavení bez něj je
    // legitimní a modul pak nemá kam kreslit.
    if (!host) return;
    var kod = slozit(argument());
    if (host.dataset.slozeno !== kod) {
      host.innerHTML = kod;
      host.dataset.slozeno = kod;
    }
  }

  /** Zápis webu z pole v prázdném stavu. Prověřuje D.webKlienta():
      co po očištění nevypadá jako hostname s tečkou, se odmítne nahlas,
      protože tiché prázdno by vypadalo jako uložení. */
  function ulozWeb(el, pole) {
    var id = argument();
    var k = id ? D.klient(id) : null;
    if (!k) return;
    var web = D.webKlienta(pole.value);
    if (!web) {
      Z.cvak('chyba');
      rekni('Web not recognised, enter a domain');
      return;
    }
    D.zmen(function (d) {
      d.klienti.forEach(function (x) { if (x.id === id) x.web = web; });
    });
    Z.cvak('cedule');
    rekni('Web saved');
    projev();
  }

  function sestavSeo(el) {
    el.addEventListener('change', function (e) {
      var pole = e.target.closest('[data-pole="kpSeoWeb"]');
      if (pole) ulozWeb(el, pole);
    });
  }

  // ============================================================
  // OBAL RENDERERU CLIENT PLUS
  // ============================================================

  var puvodni = O['klient-plus'] || null;
  O['klient-plus'] = {
    sestav: function (el) {
      if (puvodni && puvodni.sestav) puvodni.sestav(el);
      sestavSeo(el);
    },
    kresli: function (el) {
      if (puvodni && puvodni.kresli) puvodni.kresli(el);
      kresliSeo(el);
    }
  };
  if (puvodni && puvodni.tik) O['klient-plus'].tik = function (el) { puvodni.tik(el); };

  // Pro brány a snímkovače: složení karty bez dotyku obrazovky.
  window.Etalon.seoKarta = { slozit: slozit, otiskWebu: otiskWebu };
})();
