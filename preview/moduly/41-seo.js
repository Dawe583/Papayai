/* ============================================================
   Papayai, SEO klienta na kartě Client plus. Vlna 18, docs/41-vlna18.md
   oddíl 3.3 S9, smlouva řetězu docs/42-seo.md.

   Slot [data-p="kpSeo"] na 46-klient.html a přehled rdSeo na Radaru.
   Modul seskupuje uložené nálezy, neprovádí crawl: čtení dává
   window.Etalon.zvenku.seo() a seoProWeb(otisk) z app.js (čtečka S8),
   web klienta D.webKlienta() z data.js (dráha D4). Karta může uložit
   klient.web. Soukromé SEO Studio níže používá Etalon.seo pro ruční
   záznamy a scoped CSV importy; veřejný aggregate tyto záznamy neobsahuje.

   PROČ VLASTNÍ SOUBOR A PROČ OBAL. 40-obchod.js má 3581 řádků (wc -l,
   5. září 2026) a renderer Client plus (O.kontakty, alias
   O['klient-plus']) píše dráha D5 souběžně. Rám appky volá na jeden
   pohled jediný renderer (app.js, vykresli: O()[jmeno].kresli), takže
   tenhle modul ten renderer obalí: napřed pustí původní kresli, potom
   dokreslí svůj slot. Moduly se skládají v pořadí jmen (build.py,
   moduly_soubory), 40 stojí před 41, obal tedy vždycky vidí hotový
   renderer; bez něj kreslí sám. Sestavení bez tohohle souboru je dál
   legitimní: slot zůstane s prázdným stavem z fragmentu.

   PUBLIC AGGREGATE, NOT HASH PRIVACY. /seo.json is an explicitly
   allowlisted public aggregate for dsak.tech. Host hashes are identifiers,
   not anonymization or authorization. Private Search Console imports stay
   in workspace data and never enter this public artifact. Local digest
   matching below does not grant access to a client audit or private data.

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

   TEXTY ROZHRANÍ ANGLICKY: kódy katalogu mají slovník níž, úplnost
   proti katalogu a pravidlům driftu hlídá seo/ui-nasucho.js. Původní
   soubor se nemění. Číselné dodatky se překládají odděleně po cestách.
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
  // Stejné nářadí jako v 40-obchod.js a 42-denik.js. Modul si nese jen
  // odkaz: esc je jedna funkce na celou appku a stojí v preview/esc.js,
  // který sestavení skládá úplně první. Pořadí modulů tedy nehraje
  // roli, na rozdíl od 01-guard-odkazu.js, který se hledá až při použití.
  // ============================================================

  var esc = window.Etalon.esc;

  function radek(k, v) {
    return '<div class="row"><div class="k">' + k + '</div><div class="v">' + v + '</div></div>';
  }

  // Prazdno nese .neu-card-well pro sklo a .prazdno pro stare selektory.
  // Oboji, aby brany cteni nasly stav a sklo melo tvar. Treti parametr je
  // akce: tlacitko musi lezet uvnitr stavu, protoze vyzva, ktera ma
  // tlacitko jen vedle sebe, neni cesta nikam (preview/prazdno.cjs,
  // SOUMLUVA AKCE).
  function prazdno(nadpis, veta, akce) {
    return '<div class="prazdno neu-card-well"><b>' + esc(nadpis) + '</b><span>' +
      esc(veta) + '</span>' + (akce || '') + '</div>';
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
  // Tři skupiny v přehledu, celý dostupný vzorek v rozbaleném auditu.
  var NALEZU = 3;

  var KONTROLY_EN = {
    T01: ['Home page does not return HTTP 200', 'Fix the server so the home page returns HTTP 200.'],
    T02: ['HTTP does not redirect to HTTPS', 'Set a 301 redirect from HTTP to HTTPS.'],
    T03: ['robots.txt blocks the entire site', 'Review Disallow: / for * and Googlebot.'],
    T04: ['Home page has noindex', 'Remove noindex if the home page should be indexed.'],
    T05: ['Canonical points to another host or a loop', 'Set the canonical to the intended page URL.'],
    T06: ['Redirect loop or more than two hops', 'Redirect directly to the final URL.'],
    T07: ['Redirect takes two hops', 'Shorten the redirect chain to one hop.'],
    S01: ['Title is missing', 'Add a descriptive title, typically 50 to 60 characters.'],
    S02: ['Duplicate title', 'Give each page a distinct title.'],
    S03: ['Meta description is missing', 'Add a description, typically 120 to 160 characters.'],
    S04: ['Duplicate meta description', 'Give each page a distinct description.'],
    S05: ['H1 is missing', 'Add a main H1 heading.'],
    S06: ['Multiple H1 headings', 'Keep the main H1 and use H2 for subordinate headings.'],
    S07: ['Title exceeds 60 characters', 'Review the title length; aim for 50 to 60 characters.'],
    S08: ['Meta description exceeds 160 characters', 'Review the description; aim for 120 to 160 characters.'],
    S09: ['Heading level is skipped', 'Use heading levels in sequence.'],
    S10: ['Open Graph tags are missing', 'Add og:title, og:description and og:image.'],
    S11: ['HTML language is missing', 'Add the lang attribute to the html element.'],
    S12: ['Title is shorter than 30 characters', 'Review the title; aim for 50 to 60 characters.'],
    S13: ['Meta description is shorter than 120 characters', 'Review the description; aim for 120 to 160 characters.'],
    M01: ['Viewport metadata is missing', 'Add a viewport meta tag with width=device-width.'],
    M02: ['Viewport restricts zoom', 'Remove user-scalable=no and restrictive maximum-scale.'],
    X01: ['JSON-LD is not valid JSON', 'Fix the JSON-LD syntax.'],
    X02: ['JSON-LD context is missing', 'Add the Schema.org @context.'],
    X03: ['JSON-LD includes a type flagged as outdated', 'Review the flagged structured data types and their current support.'],
    X04: ['No JSON-LD was found', 'Consider appropriate Organization or WebPage structured data.'],
    X05: ['JSON-LD includes FAQPage', 'Check rich-result eligibility before relying on FAQPage.'],
    I01: ['Internal link leads to an error', 'Fix or remove the broken link.'],
    L01: ['hreflang does not reference this page', 'Add a self-referencing hreflang entry.'],
    C01: ['HTML exceeds 2 MB', 'Reduce the HTML size and move embedded data out of the page.'],
    P02: ['HTTP resources on an HTTPS page', 'Load scripts and images over HTTPS.'],
    G01: ['Sitemap was not found', 'Publish a sitemap and reference it in robots.txt.'],
    G02: ['Sitemap includes URLs returning errors', 'Remove or fix URLs returning 4xx or 5xx responses.'],
    G03: ['Sitemap includes redirected URLs', 'Use the final URLs in the sitemap.'],
    G04: ['Sitemap is not listed in robots.txt', 'Add a Sitemap entry to robots.txt.'],
    G05: ['Sitemap includes priority or changefreq', 'Review whether these optional tags are needed.'],
    O01: ['Image is missing alt text', 'Add appropriate alternative text for meaningful images.'],
    O02: ['Image dimensions are missing', 'Set width and height to reduce layout shifts.'],
    O03: ['Image is missing lazy loading', 'Use loading=lazy for suitable images below the first screen.'],
    O04: ['Alt text is outside the 10 to 125 character check', 'Review the alternative text for clarity and relevance.'],
    O05: ['Image is missing srcset', 'Provide responsive image sizes with srcset.'],
    R02: ['Three or more blocking scripts in head', 'Use defer or async where appropriate.'],
    H01: ['Strict-Transport-Security is missing', 'Configure HSTS on the server.'],
    H02: ['X-Content-Type-Options is missing', 'Set X-Content-Type-Options to nosniff.'],
    H03: ['X-Frame-Options is missing', 'Configure X-Frame-Options or CSP frame-ancestors.'],
    H04: ['Referrer-Policy is missing', 'Configure Referrer-Policy.'],
    U01: ['URL exceeds 100 characters or contains uppercase letters', 'Review URL length and casing.'],
    A01: ['robots.txt blocks AI crawlers', 'Informational: review whether blocking these crawlers is intentional.'],
    A02: ['llms.txt was not found', 'Consider an optional llms.txt file.']
  };
  var DRIFT_EN = {
    1: 'JSON-LD was removed', 2: 'Canonical changed', 3: 'Canonical was removed',
    4: 'noindex was added', 5: 'H1 was removed',
    6: 'First H1 changed; the extent of the change is not measured',
    7: 'Title was removed', 8: 'Page now returns an error', 9: 'Title changed',
    10: 'Meta description changed', 13: 'Open Graph tags were removed',
    14: 'JSON-LD changed', 15: 'JSON-LD was added', 16: 'H2 structure changed', 17: 'Page content changed'
  };

  function prelozNalez(n) {
    var slovnik = KONTROLY_EN[n.kod] || ['Unrecognized audit check', 'Review the source audit for this check.'];
    var text = slovnik[0], oprava = slovnik[1], detail = '';
    if (n.kod === 'X04' && n.zavaznost === 'info') {
      text = 'JSON-LD was not visible in the initial HTML';
      oprava = 'Inspect the rendered page; JavaScript content was not assessed.';
    }
    var m = String(n.text || '').match(/\(([^()]*)\)$/);
    if (m) {
      var s = m[1];
      if (/^\d+(?:x| znaků| adres| skoky| kB)?$/.test(s)) {
        detail = s.replace(/x$/, ' occurrences').replace(/ znaků$/, ' characters')
          .replace(/ adres$/, ' URLs').replace(/ skoky$/, ' hops');
        if (/^\d+$/.test(s)) detail = 'Recorded value: ' + s;
      } else if (/^stav \d+$/.test(s)) detail = s.replace('stav ', 'HTTP status ');
      else if (s === 'bez odpovědi') detail = 'No response';
      else if (s === 'cizí host') detail = 'Different host';
      else if (s === 'smyčka') detail = n.kod === 'T05' ? 'Canonical loop' : 'Redirect loop';
      else if (n.kod === 'X04') detail = 'Initial HTML only; JavaScript was not rendered';
      else if ((n.kod === 'A01' || n.kod === 'X03') && /^[A-Za-z0-9 ,_-]+$/.test(s)) detail = s;
      else detail = 'Additional evidence is available in the source audit.';
    }
    return { text: text, oprava: oprava, detail: detail };
  }

  /** OpenSEO IssuesView: závažnost, pak počet zasažených cest.
      Dosah je jen z uložených nálezů, soubor má strop 30 řádků. */
  function skupiny(nalezy) {
    var mapa = Object.create(null);
    (nalezy || []).forEach(function (n) {
      var klic = n.zavaznost + ':' + n.kod;
      var en = prelozNalez(n);
      if (!mapa[klic]) mapa[klic] = { kod: n.kod, zavaznost: n.zavaznost,
        text: en.text, oprava: en.oprava, cesty: [], pozorovani: [] };
      if (n.cesta && mapa[klic].cesty.indexOf(n.cesta) < 0) mapa[klic].cesty.push(n.cesta);
      var poz = (n.cesta || 'Path not recorded') + (en.detail ? ': ' + en.detail : '');
      if (mapa[klic].pozorovani.indexOf(poz) < 0) mapa[klic].pozorovani.push(poz);
    });
    return Object.keys(mapa).map(function (k) { return mapa[k]; }).sort(function (a, b) {
      return ZAVAZNOSTI.indexOf(a.zavaznost) - ZAVAZNOSTI.indexOf(b.zavaznost) ||
        b.cesty.length - a.cesty.length || a.kod.localeCompare(b.kod);
    });
  }

  function rozbal(nadpis, telo, klic) {
    return '<details data-seo-detail="' + esc(klic) + '"><summary class="row">' +
      esc(nadpis) + '</summary>' + telo + '</details>';
  }

  function priorita(g, i) {
    return radek('<span class="muted">' + (i + 1) + '. ' +
      esc(ZAVAZNOST_EN[g.zavaznost]) + ' ' + esc(g.kod) + '</span> ' + esc(g.text) +
      '<div class="pod">' + esc(g.oprava || 'Review this finding on the page.') + '</div>' +
      '<div class="pod">' + g.cesty.length + ' recorded paths</div>', '') +
      (g.pozorovani.length ? rozbal('Paths and observations', g.pozorovani.map(function (c) {
        return radek(esc(c), '');
      }).join(''), 'paths-' + g.zavaznost + '-' + g.kod) : '');
  }

  function nedostupne() {
    if (window.navigator && window.navigator.onLine === false) {
      return prazdno('Offline', 'Reconnect to load the saved SEO reading.');
    }
    // Čtečka nevystavuje HTTP chybu ani průběh. Prázdné kdy není důkaz,
    // že běh nikdy neproběhl; nesmí se z něj odvodit zelený ani loading stav.
    // Sem se dostane jen karta s webem na klientovi; bez webu zastavi
    // jine prazdno driv. Bez ulozeneho cteni nelze rict, ktery web v
    // poslednim behu chybi, takze stav neni o webech, ale o cteni:
    // jeste nezacalo, ne cista databaze. Ctecka vraci objekt vzdycky
    // (app.js, zvenku.seo), takze modul nerozlisi soubor od behu.
    // Spustit beh z obrazovky neumi, tlacitko by tu bylo jen ozdobou,
    // a proto prazdno zadny ovladac nema.
    return prazdno('SEO reading unavailable',
      'The site is on file, but no SEO reading has been saved yet. ' +
      'The next run fills this in.');
  }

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
          if (a && (a.aktualni === 'klient-plus' || a.aktualni === 'radar' || a.aktualni === 'seo')) a.prekresli();
        }, function () {
          otisky[host] = '';
          delete pocitam[host];
          var a = A();
          if (a && (a.aktualni === 'klient-plus' || a.aktualni === 'radar' || a.aktualni === 'seo')) a.prekresli();
        });
      } catch (e) {
        otisky[host] = '';
        delete pocitam[host];
        return '';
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
    if (!w.stranek) {
      return radek('No HTML pages assessed', '') + radekBehu(kdy);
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
    var maHistorii = w.minule && w.minule.vzniklo < kdy;
    if (maHistorii) {
      var rozdil = w.skore - w.minule.skore;
      var zmena;
      if (rozdil === 0) zmena = 'same as ' + esc(w.minule.vzniklo);
      else zmena = '<i aria-hidden="true">' + (rozdil > 0 ? '&uarr;' : '&darr;') + '</i> ' +
        (rozdil > 0 ? 'up ' : 'down ') + Math.abs(rozdil) + ' since ' + esc(w.minule.vzniklo);
      radky.push(radek('Change', zmena));
    }

    var priority = skupiny(w.nalezy);
    if (priority.length) {
      radky.push(radek('Fix first', '<span class="muted">severity, then recorded reach</span>'));
      priority.slice(0, NALEZU).forEach(function (g, i) { radky.push(priorita(g, i)); });
      if (priority.length > NALEZU) radky.push(rozbal('All remaining issue groups (' +
        (priority.length - NALEZU) + ')', priority.slice(NALEZU).map(function (g, i) {
          return priorita(g, i + NALEZU);
        }).join(''), 'remaining'));
    } else {
      radky.push(radek('No findings in the assessed sample', ''));
    }
    radky.push(radek('<span class="muted">' + w.nalezy.length +
      ' recorded findings. Up to 30 findings and 50 pages per snapshot; this is not a full-site guarantee.' +
      (w.nalezy.length === 30 ? ' Finding limit reached; further issues may be omitted.' : '') + '</span>', ''));
    radky.push(rozbal('Category scores and coverage', Object.keys(w.kategorie).map(function (k) {
      var c = w.kategorie[k];
      return radek(esc(KATEGORIE_EN[k] || k) + '<div class="pod">' +
        (c.nahrada ? 'Heuristic estimate' : 'Rule checks on sampled pages') + '</div>', esc(c.skore) + '/100');
    }).join(''), 'categories'));

    // Drift: počet a nejvyšší závažnost; první běh nemá s čím srovnat.
    var drift;
    if (!maHistorii) drift = '<span class="muted">no earlier comparable reading</span>';
    else if (!w.drift.length) drift = 'no recorded changes since ' + esc(w.minule.vzniklo);
    else drift = w.drift.length + (w.drift.length === 1 ? ' change' : ' changes') +
      ', highest ' + esc(ZAVAZNOST_EN[nejvyssi(w.drift)] || '');
    radky.push(radek('Drift', drift));
    if (maHistorii) {
      var historie = radek(esc(w.minule.vzniklo), esc(w.minule.skore) + '/100') +
        radek(esc(kdy), esc(w.skore) + '/100') + radek(
          '<span class="muted">Two saved readings. Changes compare matching paths only; changed content is not automatically a regression.</span>', '');
      historie += w.drift.map(function (d) {
        return radek('<span class="muted">' + esc(ZAVAZNOST_EN[d.zavaznost]) + '</span> ' +
          esc(DRIFT_EN[d.pravidlo] || 'Unrecognized recorded change') + '<div class="pod">' + esc(d.cesta) + '</div>', '');
      }).join('');
      if (w.drift.length === 20) historie += radek('Change limit reached: up to 20 changes are stored.', '');
      radky.push(rozbal('History and changes', historie, 'history'));
    }
    radky.push(rozbal('OpenSEO capabilities', radek(
      'Audit priorities use the saved Papayai reading. Keyword research, rank tracking, competitor data and backlinks are not connected.', '') +
      radek('Those OpenSEO workflows need a configured provider and credentials. Speed, content and AI estimates here are not Lighthouse or AI visibility measurements.', '') +
      radek('<a href="https://github.com/every-app/open-seo" target="_blank" rel="noopener noreferrer">OpenSEO source</a>', ''), 'capabilities'));

    // Posudek modelu je nepovinný a ve vlně 18 se nepíše; když přijde,
    // je po myčce čtečky a kreslí se jako věta.
    if (w.posudek) radky.push(radek('Additional free-text assessment is available in the source audit.', ''));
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
      return prazdno('No web on file', 'Add the client web to match saved audits. Saving it does not schedule a crawl.') + poleWebu();
    }
    var otisk = otiskWebu(host);
    if (otisk === '') return prazdno('Site matching unavailable', 'Matching needs browser cryptography on HTTPS or localhost.');
    var zv = ZV();
    var cteni = zv && zv.seo ? zv.seo() : { kdy: '', weby: [] };
    if (otisk === null) return prazdno('Matching saved audit', 'Calculating the site fingerprint.');
    if (!cteni.kdy) return nedostupne();
    var w = zv.seoProWeb(otisk);
    if (!w) {
      var archiv = zv.seoMeze ? zv.seoMeze().archiv : 60;
      if (!cteni.weby.length && dnuOd(cteni.kdy) > archiv) {
        return prazdno('SEO reading is too old', 'The last run of ' + cteni.kdy + ' is over ' + archiv + ' days old.');
      }
      return prazdno('Web not in the last SEO run', 'No reading for this site in the run of ' +
        cteni.kdy + '. The scheduled audit has a separate site list.');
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
      var otevrene = Array.from(host.querySelectorAll('details[open][data-seo-detail]')).map(function (d) {
        return d.dataset.seoDetail;
      });
      host.innerHTML = kod;
      host.querySelectorAll('details[data-seo-detail]').forEach(function (d) {
        d.open = otevrene.indexOf(d.dataset.seoDetail) >= 0;
      });
      host.dataset.slozeno = kod;
    }
  }

  /** Radar čte jen weby již zapsaných klientů. Otisk neznámého webu
      nemá jméno, proto se z veřejného snímku nevyrábí nová karta. */
  function prehled() {
    var klienti = (D.db.klienti || []).filter(function (k) { return D.webKlienta(k.web); });
    if (!klienti.length) return prazdno('No client sites on file',
      'Add a web address on a client card to match its saved audit.',
      // Web se nepridava tady, ale na karte klienta. Ram nese data-go
      // na kazde polozce (app.js, klik na odkaz), takze tlacitko v
      // prazdnem stavu je tatyz cesta, jakou ma bok obrazovky.
      '<div class="center mt3"><button class="q-btn tichy" type="button" ' +
      'data-go="klienti">Manage clients and websites</button></div>');
    var zv = ZV();
    var cteni = zv && zv.seo ? zv.seo() : { kdy: '', weby: [] };
    if (!cteni.kdy) return nedostupne();
    var meze = zv.seoMeze ? zv.seoMeze() : { strop: 14, archiv: 60 };
    if (dnuOd(cteni.kdy) > meze.archiv) return prazdno('SEO reading is too old',
      'The last saved run is ' + cteni.kdy + '. A new audit is needed.');
    var radky = klienti.map(function (k) {
      var otisk = otiskWebu(hostname(D.webKlienta(k.web)));
      var w = otisk ? zv.seoProWeb(otisk) : null;
      var popis = otisk === null ? 'Matching saved audit' : otisk === '' ? 'Site matching unavailable' : 'Not in the saved run';
      var poradi = 6;
      if (w) {
        if (w.stav !== 'ok' || !w.stranek) {
          popis = w.stav === 'zakazano' ? 'Reading blocked by robots.txt' :
            w.stav === 'chybi' ? 'Site did not respond' : 'No HTML pages assessed';
          poradi = -1;
        } else {
          var g = skupiny(w.nalezy);
          poradi = g.length ? ZAVAZNOSTI.indexOf(g[0].zavaznost) : 5;
          popis = g.length ? ZAVAZNOST_EN[g[0].zavaznost] + ': ' + g[0].text : 'No findings in the assessed sample';
          popis += ' · score ' + w.skore + '/100';
          if (w.minule && w.minule.vzniklo < cteni.kdy) {
            var delta = w.skore - w.minule.skore;
            popis += ' · ' + (delta > 0 ? '+' : '') + delta + ' since ' + w.minule.vzniklo;
          }
        }
      }
      return { id: k.id, jmeno: k.jmeno || 'Client', popis: popis, poradi: poradi };
    }).sort(function (a, b) { return a.poradi - b.poradi || a.jmeno.localeCompare(b.jmeno); });
    function karta(r) {
      return radek('<button class="q-btn" type="button" data-akce="rdSeoKlient" data-id="' +
        esc(r.id) + '">' + esc(r.jmeno) + '</button><div class="pod">' + esc(r.popis) + '</div>', '');
    }
    var kod = radekBehu(cteni.kdy) + radek('<span class="muted">' + klienti.length +
      ' client sites. Unread audits first, then severity. Open a client for fixes and coverage.</span>', '');
    kod += radky.slice(0, 5).map(karta).join('');
    if (radky.length > 5) kod += rozbal('More client sites (' + (radky.length - 5) + ')',
      radky.slice(5).map(karta).join(''), 'sites');
    return kod;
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

  // SEO studio shares the existing persistence API with Radar. Audit projects
  // remain client-specific; manual records and CSV imports are workspace-wide.
  function studioApi() { return window.Etalon.seo || null; }
  function studioPut(el, key, html) {
    var host = p(el, key);
    if (host && host.dataset.studioHtml !== html) {
      var opened = Array.from(host.querySelectorAll('details[open][data-seo-detail]')).map(function(d) { return d.dataset.seoDetail; });
      host.innerHTML = html;
      host.querySelectorAll('details[data-seo-detail]').forEach(function(d) { d.open = opened.indexOf(d.dataset.seoDetail) >= 0; });
      host.dataset.studioHtml = html;
    }
  }
  function studioText(el, key, text) { var host = p(el, key); if (host) host.textContent = text; }
  function studioError(el, text) {
    studioText(el, 'seoError', text);
    var host = p(el, 'seoError'); if (host) host.hidden = !text;
  }
  function studioNumber(n) { return Number(n || 0).toLocaleString('en-GB'); }
  function studioTable(headers, rows, empty) {
    if (!rows.length) return prazdno('No records yet', empty);
    return '<div class="crm-table-wrap"><table class="crm-table"><thead><tr>' +
      headers.map(function (h) { return '<th scope="col">' + esc(h) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + rows.map(function (row) { return '<tr>' + row.map(function (c) {
        return '<td>' + c + '</td>';
      }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  function studioRemove(kind, id) {
    return '<button class="neu-btn" type="button" data-seo-remove="' + kind + '" data-id="' + esc(id) + '">Remove</button>';
  }
  function studioScopeControls(el) {
    if (el.querySelector('[data-seo-scope-controls]')) return;
    var pane = el.querySelector('[data-seo-pane="performance"]');
    if (!pane) return;
    var host = document.createElement('section');
    host.className = 'crm-panel'; host.setAttribute('data-seo-scope-controls', '');
    host.innerHTML = '<h2>Import scope</h2><div class="crm-toolbar">' +
      '<label class="crm-search">Import batch<select data-seo-batch></select></label>' +
      '<label class="crm-search">Property<select data-seo-property></select></label>' +
      '<label class="crm-search">Report period and type<select data-seo-report></select></label></div>' +
      '<details><summary>Optional metadata for the next CSV import</summary><div class="crm-form">' +
      '<label>Exact property<input data-seo-import-property placeholder="Unknown unless supplied or in CSV"></label>' +
      '<label>Reported period start<input type="date" data-seo-import-from></label>' +
      '<label>Reported period end<input type="date" data-seo-import-to></label>' +
      '<label>Search type<input data-seo-import-type placeholder="Unknown unless supplied or in CSV"></label></div>' +
      '<p>Use only verified export metadata. Client sites, filenames and import dates do not supply missing facts.</p></details>';
    pane.prepend(host);
  }
  function studioOptions(el, selector, placeholder, options, selected) {
    var control = el.querySelector(selector);
    if (!control) return;
    var html = '<option value="">' + esc(placeholder) + '</option>' + options.map(function (o) {
      return '<option value="' + esc(o.value) + '">' + esc(o.label) + '</option>';
    }).join('');
    if (control.dataset.scopeOptions !== html) { control.innerHTML = html; control.dataset.scopeOptions = html; }
    control.value = selected; control.disabled = !options.length;
  }
  function studioReport(row) {
    var scope = row.gscScope || {};
    return JSON.stringify([scope.from || null, scope.to || null, scope.type || null]);
  }
  // All row identity/filtering comes from the source API. UI adds only an
  // explicit report-group selection when one file contains multiple periods.
  function studioSelected(el, api, data) {
    studioScopeControls(el);
    var legacy = api.vyberGsc('legacy'), batches = data.gscImporty || [];
    var choices = batches.map(function (b) { return { value: b.id,
      label: b.id + ' / ' + b.kind + ' / imported ' + b.importedAt }; });
    if (legacy.gsc.length || legacy.gscCas.length) choices.push({ value: 'legacy', label: 'Legacy records / unscoped / period unknown' });
    var batchId = el.dataset.seoSelectedBatch || '';
    if (!choices.some(function (o) { return o.value === batchId; })) {
      batchId = ''; delete el.dataset.seoSelectedBatch; delete el.dataset.seoSelectedProperty; delete el.dataset.seoSelectedReport;
    }
    studioOptions(el, '[data-seo-batch]', 'Select an import batch', choices, batchId);
    var result = { gsc: [], gscCas: [], ready: false, legacy: batchId === 'legacy',
      message: 'Select an import batch and property. No combined totals are shown.' };
    var all = batchId ? api.vyberGsc(batchId) : { gsc: [], gscCas: [] };
    var properties = [];
    all.gsc.concat(all.gscCas).forEach(function (r) {
      var key = JSON.stringify((r.gscScope && r.gscScope.property) || null);
      if (properties.indexOf(key) < 0) properties.push(key);
    });
    var property = el.dataset.seoSelectedProperty || '';
    if (properties.indexOf(property) < 0) { property = ''; delete el.dataset.seoSelectedProperty; delete el.dataset.seoSelectedReport; }
    studioOptions(el, '[data-seo-property]', 'Select a property', result.legacy ? [] : properties.map(function (key) {
      return { value: key, label: JSON.parse(key) === null ? 'Unknown property' : JSON.parse(key) };
    }), property);
    var selected = property ? api.vyberGsc(batchId, JSON.parse(property)) : { gsc: [], gscCas: [] };
    if (result.legacy) {
      selected = all; result.message = 'Legacy records are unscoped. Property, period and type are unknown; no totals or trend are claimed.';
      result.gsc = all.gsc; result.gscCas = all.gscCas;
    }
    var reports = [];
    selected.gsc.concat(selected.gscCas).forEach(function (r) {
      var key = studioReport(r); if (reports.indexOf(key) < 0) reports.push(key);
    });
    var report = el.dataset.seoSelectedReport || '';
    if (reports.indexOf(report) < 0) {
      if (report) el.dataset.seoReportStale = '1';
      report = ''; delete el.dataset.seoSelectedReport;
    }
    // A sole recorded scope is not inferred metadata. Multiple actual scopes
    // require a user choice; unknown remains an explicit null-valued group.
    if (reports.length === 1 && !result.legacy && !el.dataset.seoReportStale) {
      report = reports[0]; el.dataset.seoSelectedReport = report;
    }
    studioOptions(el, '[data-seo-report]', 'Select a report period and type', result.legacy ? [] : reports.map(function (key) {
      var r = JSON.parse(key); return { value: key, label: (r[0] || 'Unknown start') + ' to ' +
        (r[1] || 'unknown end') + ' / ' + (r[2] || 'unknown search type') };
    }), report);
    if (property && report && !result.legacy) {
      result.gsc = selected.gsc.filter(function (r) { return studioReport(r) === report; });
      result.gscCas = selected.gscCas.filter(function (r) { return studioReport(r) === report; });
      result.ready = true;
      var actual = JSON.parse(report);
      result.message = (JSON.parse(property) || 'Unknown property') + '. Reported period: ' +
        (actual[0] || 'unknown start') + ' to ' + (actual[1] || 'unknown end') + '. Type: ' +
        (actual[2] || 'unknown') + '. Totals cover only these imported rows, not verified site-wide coverage.';
    } else if (property && reports.length) result.message = 'Select a report period and type. Different reporting periods are never summed.';
    return result;
  }
  function studioSession() {
    var u = window.Etalon.ucet;
    if (!u || !u.epoch || !u.mam || !u.mam() || !u.kdo || !u.kdo().uid) return null;
    return { auth: u, epoch: u.epoch(), uid: u.kdo().uid };
  }
  function studioSameSession(session) {
    var u = window.Etalon.ucet;
    return !!(session && u === session.auth && u.epoch() === session.epoch && u.mam() && u.kdo().uid === session.uid);
  }
  function studioSync(el) {
    var s = window.Etalon.sklad;
    var status = s && typeof s.stav === 'function' ? s.stav() : {};
    var msg = !s || !s.vazany || !s.vazany() ? 'Connect your account in Settings to load and save SEO records.' :
      s.potiz && s.potiz() ? 'SEO changes could not sync. Check the connection in Settings and keep this tab open.' :
      status.fronta ? 'Changes waiting to sync. Keep this tab open.' : status.bezi ? 'Syncing SEO records.' : '';
    studioText(el, 'seoNotice', [msg, el.dataset.seoImportNotice || ''].filter(Boolean).join(' '));
  }
  function studioDraw(el) {
    var api = studioApi();
    if (!api) { studioError(el, 'SEO tools are unavailable. Reload the application.'); return; }
    var s = api.data(), selectedScope = studioSelected(el, api, s), tab = el.dataset.seoTab || 'performance';
    s.gsc = selectedScope.gsc; s.gscCas = selectedScope.gscCas;
    el.querySelectorAll('[data-seo-pane]').forEach(function (x) { x.hidden = x.dataset.seoPane !== tab; });
    el.querySelectorAll('[data-seo-tab]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.seoTab === tab)); });
    studioSync(el);
    var reportRows = s.gsc.length ? s.gsc : s.gscCas;
    var dated = selectedScope.ready && reportRows.length && reportRows.every(function (r) {
      return typeof r.den === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.den);
    });
    var period = Number(el.dataset.seoPeriod || 30);
    if ([30,90,550].indexOf(period) < 0) period = 30;
    var last = dated ? reportRows.map(function (r) { return r.den; }).sort().slice(-1)[0] : '';
    var from = last ? new Date(last + 'T12:00:00Z') : null;
    if (from) from.setUTCDate(from.getUTCDate() - period + 1);
    var start = from ? from.toISOString().slice(0,10) : '';
    if (dated) {
      s.gsc = s.gsc.filter(function (r) { return r.den >= start; });
      s.gscCas = s.gscCas.filter(function (r) { return r.den >= start; });
    }
    var periodControl = el.querySelector('[data-seo-period]');
    if (periodControl) periodControl.disabled = !dated;
    var days = s.gscCas.filter(function (r) { return r && /^\d{4}-\d{2}-\d{2}$/.test(r.den); }).slice().sort(function (a,b) { return a.den.localeCompare(b.den); });
    var source = selectedScope.ready ? (days.length ? days : s.gsc) : [];
    var clicks = source.reduce(function (n,r) { return n + Number(r.prokliky || 0); },0);
    var impressions = source.reduce(function (n,r) { return n + Number(r.zobrazeni || 0); },0);
    studioText(el, 'seoClicks', source.length ? studioNumber(clicks) : 'No data');
    studioText(el, 'seoImpressions', source.length ? studioNumber(impressions) : 'No data');
    studioText(el, 'seoCtr', impressions > 0 ? (clicks / impressions * 100).toFixed(2) + '%' : 'No data');
    studioText(el, 'seoCoverage', selectedScope.message);
    var chartDays = selectedScope.ready && days.every(function (r, i) {
      return (!i || r.den !== days[i - 1].den) && Object.keys(r.gscDimensions || {}).every(function (k) { return k === 'date'; });
    }) ? days : [];
    var chart = p(el, 'seoTrend'), K = window.Etalon.kresba;
    if (tab === 'performance' && chart && K && K.cara) {
      var metric = el.dataset.seoMetric || 'prokliky';
      var name = metric === 'ctr' ? 'Click-through rate' : metric === 'zobrazeni' ? 'Impressions' : 'Clicks';
      var byDay = {};
      chartDays.forEach(function (r) { byDay[r.den] = r; });
      var series = [], labels = [];
      if (chartDays.length) {
        var date = new Date(chartDays[0].den + 'T12:00:00Z');
        for (var i = 0; i < period && date.toISOString().slice(0,10) <= last; i++) {
          var key = date.toISOString().slice(0,10), row = byDay[key];
          labels.push(key);
          series.push(!row ? null : metric === 'ctr' ? (row.zobrazeni > 0 ? row.prokliky / row.zobrazeni * 100 : null) : Number(row[metric]));
          date.setUTCDate(date.getUTCDate()+1);
        }
      }
      var sig = metric + JSON.stringify([labels,series]);
      if (chart.dataset.studioChart !== sig) {
        K.cara(chart,{ rady:[{jmeno:name,hodnoty:series,plocha:true}],popisky:labels,legenda:false,
          format:metric === 'ctr' ? function(n) { return Number(n).toFixed(2)+'%'; } : studioNumber,
          popis:name+' from selected Search Console rows',prazdno:'Select a Date-only batch and property for a measured trend.',jednotka:metric==='ctr'?'%':name.toLowerCase() });
        chart.dataset.studioChart = sig;
      }
    }
    var query = el.dataset.seoQuery || '';
    var queryRows = s.gsc.length > 0, records = queryRows ? s.gsc : s.gscCas;
    var queries = records.filter(function (r) { return String(r.dotaz || r.den || '').toLowerCase().indexOf(query)>=0; }).slice().sort(function(a,b){return b.prokliky-a.prokliky;});
    var dimensions = ['page','date','country','device'].filter(function (key) {
      return !(key === 'date' && !queryRows) && records.some(function (r) {
        return Object.prototype.hasOwnProperty.call(r.gscDimensions || {}, key);
      });
    });
    var headers = [queryRows ? 'Query' : 'Date'].concat(dimensions.map(function (key) {
      return key.charAt(0).toUpperCase() + key.slice(1);
    }), ['Clicks','Impressions','CTR','Position']);
    studioPut(el,'seoQueries',studioTable(headers, queries.map(function(r) {
      return [esc(queryRows ? r.dotaz : r.den)].concat(dimensions.map(function (key) {
        return esc((r.gscDimensions || {})[key] || 'Unknown');
      }), [studioNumber(r.prokliky),studioNumber(r.zobrazeni),r.zobrazeni>0?(r.prokliky/r.zobrazeni*100).toFixed(2)+'%':'n/a',r.pozice==null?'n/a':esc(r.pozice)]);
    }),'Select an import batch and property to inspect its recorded rows.'));
    if (records.length && !queries.length) studioPut(el,'seoQueries',prazdno('No matching records','Change or clear the row filter.'));
    var fronta = s.gsc.filter(function (r) { return r && Number(r.prokliky || 0) === 0 && Number(r.zobrazeni || 0) > 0; })
      .sort(function (a, b) { return Number(b.zobrazeni || 0) - Number(a.zobrazeni || 0); }).slice(0, 5);
    studioPut(el, 'seoFronta', fronta.length ? studioTable(['Query', 'Impressions', 'Position'],
      fronta.map(function (r) { return [esc(r.dotaz), studioNumber(r.zobrazeni), r.pozice == null ? 'n/a' : esc(r.pozice)]; }),
      'No clickless queries in the import.') : prazdno('No content queue', 'Import the Queries export. Queries with views but no clicks land here.'));
    var clients = (D.db.klienti || []).filter(function(k){return D.webKlienta(k.web);});
    var select = el.querySelector('[data-seo-project]');
    var options = '<option value="">Choose a client site</option>'+clients.map(function(k){return '<option value="'+esc(k.id)+'">'+esc(k.jmeno)+' / '+esc(D.webKlienta(k.web))+'</option>';}).join('');
    if(select && select.dataset.options!==options){select.innerHTML=options;select.dataset.options=options;}
    var selected=el.dataset.seoProject || (clients[0] && clients[0].id) || '';
    if(!clients.some(function(k){return k.id===selected;})) selected='';
    if(select) select.value=selected;
    studioPut(el,'seoAudit',selected?slozit(selected):prazdno('No client websites yet','Add a website to a client record to match its saved audit.'));
    studioPut(el,'seoProjects',clients.map(function(k){return '<div class="row"><button class="neu-btn" type="button" data-seo-select="'+esc(k.id)+'">'+esc(k.jmeno)+'</button><button class="neu-btn" type="button" data-go="klient-plus" data-id="'+esc(k.id)+'">Client</button></div>';}).join('') || prazdno('No sites on file','Manage client websites in Relationships.'));
    studioPut(el,'seoKeywords',studioTable(['Keyword','Position','Target','Intent','Recorded','Actions'],s.slova.map(function(w){
      return [esc(w.slovo),esc(w.pozice),esc(w.cil),esc(w.zamer||'Not set'),esc(w.den||''),'<button class="neu-btn" type="button" data-seo-edit-keyword="'+esc(w.id)+'">Update</button> '+studioRemove('keyword',w.id)];
    }),'Record your first measured keyword position.'));
    studioPut(el,'seoPages',studioTable(['Page','Content note','Recorded','Actions'],s.stranky.map(function(r){return [esc(r.url),esc(r.poznamka),esc(r.den),studioRemove('page',r.id)];}),'Add a page path and the next content task.'));
    studioPut(el,'seoChecklist',api.onpageSeznam.map(function(r){return '<div class="row"><span>'+esc(r.nazev)+'</span><button class="neu-btn" type="button" data-seo-check="'+esc(r.id)+'" aria-pressed="'+!!s.onpage[r.id]+'">'+(s.onpage[r.id]?'Reviewed':'Mark reviewed')+'</button></div>';}).join(''));
    studioPut(el,'seoLinks',studioTable(['Source','Anchor','Type','Status','Actions'],s.linky.map(function(r){return [esc(r.url),esc(r.anchor),esc(r.typ),esc(r.stav),studioRemove('link',r.id)];}),'Record a verified backlink or an outreach prospect.'));
    studioPut(el,'seoAi',studioTable(['Prompt','Your site','Competitor','Recorded','Actions'],s.ai.map(function(r){return [esc(r.dotaz),r.my?'Cited':'Not cited',esc(r.rival || 'Not recorded')+(r.rival?' / '+(r.rivalCitovan?'cited':'not cited'):''),esc(r.den),studioRemove('ai',r.id)];}),'Run a prompt test and record what was cited.'));
  }
  O.seo = {
    sestav: function(el) {
      studioScopeControls(el);
      el.addEventListener('click',function(e){
        var button=e.target.closest('button'); if(!button)return;
        var api=studioApi();
        if(!api){studioError(el,'SEO tools are unavailable. Reload the application.');return;}
        try {
        if(button.hasAttribute('data-seo-import')){el.querySelector('[data-seo-file]').click();return;}
        if(button.dataset.seoTab){el.dataset.seoTab=button.dataset.seoTab;studioDraw(el);return;}
        if(button.dataset.seoSelect){el.dataset.seoProject=button.dataset.seoSelect;studioDraw(el);return;}
        if(button.dataset.seoCheck){api.preklopOnpage(button.dataset.seoCheck);studioError(el,'');studioDraw(el);return;}
        if(button.dataset.seoEditKeyword){
          var word=api.data().slova.find(function(w){return w.id===button.dataset.seoEditKeyword;});
          var form=el.querySelector('[data-seo-form="keyword"]');
          if(word&&form){['slovo','pozice','cil','zamer'].forEach(function(k){form.elements[k].value=word[k]||'';});form.elements.pozice.focus();}
          else studioError(el,'This keyword no longer exists. Refresh the register and choose another record.');
          return;
        }
        if(button.dataset.seoRemove){
          var methods={keyword:'smazSlovo',page:'smazStranku',link:'smazLink',ai:'smazAi'};
          var method=methods[button.dataset.seoRemove];
          if(typeof api[method]!=='function'){studioError(el,'This action is unavailable. Reload the application.');return;}
          api[method](button.dataset.id); studioError(el,'');studioDraw(el);
        }
        } catch(err) { studioError(el,'Could not apply the change. Check the connection and retry.'); }
      });
      el.addEventListener('input',function(e){
        if(e.target.matches('[data-seo-query]')){el.dataset.seoQuery=e.target.value.toLowerCase();studioDraw(el);}
      });
      el.addEventListener('change',function(e){
        if(e.target.matches('[data-seo-batch]')){el.dataset.seoSelectedBatch=e.target.value;delete el.dataset.seoSelectedProperty;delete el.dataset.seoSelectedReport;delete el.dataset.seoReportStale;}
        if(e.target.matches('[data-seo-property]')){el.dataset.seoSelectedProperty=e.target.value;delete el.dataset.seoSelectedReport;delete el.dataset.seoReportStale;}
        if(e.target.matches('[data-seo-report]')){el.dataset.seoSelectedReport=e.target.value;delete el.dataset.seoReportStale;}
        if(e.target.matches('[data-seo-project]'))el.dataset.seoProject=e.target.value;
        if(e.target.matches('[data-seo-metric]'))el.dataset.seoMetric=e.target.value;
        if(e.target.matches('[data-seo-period]'))el.dataset.seoPeriod=e.target.value;
        if(!e.target.matches('[data-seo-file]')){studioDraw(el);return;}
        var file=e.target.files && e.target.files[0]; if(!file)return;
        var api=studioApi(), session=studioSession();
        if(!api){studioError(el,'SEO tools are unavailable. Reload the application.');return;}
        if(!session){studioError(el,'Sign in before importing private Search Console data.');return;}
        if(file.size>api.limityGsc().bytes){studioError(el,'CSV exceeds the retained provenance byte limit.');return;}
        var metadata={};
        ['property','from','to','type'].forEach(function(key){
          var field=el.querySelector('[data-seo-import-'+key+']');metadata[key]=field?field.value:null;
        });
        var input=e.target;
        var request=Number(el.dataset.seoRead || 0)+1;el.dataset.seoRead=String(request);
        function current(){return studioSameSession(session)&&el.dataset.seoRead===String(request);}
        delete el.dataset.seoImportNotice;studioError(el,'');studioSync(el);
        Promise.resolve(file.text()).then(function(text){
          if(!current()||text===null)return;
          var parsed=api.parseGsc(text,metadata);
          if(parsed.chyba || !parsed.radky.length) throw new Error(parsed.chyba || 'No valid rows found in this export.');
          var result=api.ulozGsc(parsed);
          el.dataset.seoImportNotice=(result.reimport?'Already present; no data changed. ':result.rows+' rows staged for sync. ')+
            'Select an import batch and property to inspect it. '+(parsed.preskoceno||0)+' invalid rows skipped. '+(parsed.orezano||0)+' rows exceeded the import limit.';
          studioError(el,'');studioDraw(el);input.value='';
        }).catch(function(err){
          if(!current())return;
          studioError(el,String(err.message||'Import failed. Check the CSV and retry.'));input.value='';
        });
      });
      el.addEventListener('submit',function(e){
        var form=e.target.closest('[data-seo-form]');if(!form)return;e.preventDefault();
        var f=form.elements,api=studioApi(),result;
        try {
          if(form.dataset.seoForm==='keyword')result=api.pridejSlovo(f.slovo.value,f.pozice.value,f.cil.value,f.zamer.value);
          if(form.dataset.seoForm==='page')result=api.pridejStranku(f.url.value,f.poznamka.value);
          if(form.dataset.seoForm==='link')result=api.pridejLink(f.url.value,f.anchor.value,f.typ.value,f.stav.value);
          if(form.dataset.seoForm==='ai')result=api.pridejAi(f.dotaz.value,f.my.value==='yes',f.rival.value,f.rivalCitovan.value==='yes');
          if(!result)throw new Error('Check the required fields and use a valid URL or position.');
          form.reset();delete el.dataset.seoImportNotice;studioError(el,'');studioDraw(el);rekni('SEO record updated');
        }catch(err){studioError(el,String(err.message||'Could not save. Check the connection and retry.'));}
      });
    },
    kresli: studioDraw
  };

  // Pro brány a snímkovače: složení karty bez dotyku obrazovky.
  // zavaznostEn a driftText slouzi LG workspace v 90-radar.js, aby
  // anglicke slovo zavaznosti a text zmeny mel jeden zdroj a dva
  // moduly si neodporovaly. Pridana pole kontrakt nebouraji.
  window.Etalon.seoKarta = { slozit: slozit, otiskWebu: otiskWebu, prehled: prehled, skupiny: skupiny,
    prelozNalez: prelozNalez, kodyEn: Object.keys(KONTROLY_EN), driftEn: Object.keys(DRIFT_EN),
    zavaznostEn: ZAVAZNOST_EN, driftText: DRIFT_EN };
})();
