/* ============================================================
   Etalon, přihlášení k Supabase: trezor na relaci a tenký klient
   nad Auth API. Sourozenec preview/gh.js, psaný stejně schválně:
   kdo zná jeden, zná druhý.

   Obrazovka nad tímhle souborem je preview/moduly/74-ucet.js,
   znamení preview/screens/34-prihlaseni.html. Tady není ani řádka,
   která by kreslila: síť a trezor, nic víc.

   E-MAIL A HESLO, NE MAGIC LINK A NE OAUTH. Je to rozhodnutí
   z docs/16-backlog.md, položka 7, ne návrh téhle vrstvy. Proti obojímu
   mluví totéž: appka je nainstalovaná PWA a přesměrování z ní skončí
   v systémovém prohlížeči, tedy mimo appku, ve které člověk před chvílí
   stál, a zpátky už ho nic nedonese.

   ODKAZ Z MAILU PŘESTO ČTEME, A JE TO NĚCO JINÉHO. Magic link je
   PŘIHLÁŠENÍ odkazem, a to tady není. Obnova hesla a potvrzení účtu jsou
   jednorázové odkazy, které Supabase pošle na vyžádání, a jinou cestu
   k nim server nemá: kdo zapomněl heslo, nemá čím se přihlásit. Zjištěno
   19. srpna ve 21:10 UTC měřením na živé appce: David klikl na odkaz
   z mailu, appka se otevřela a NIC se nestalo, protože tenhle soubor
   neměl jediné místo, které by četlo location.hash. Supabase posílá
   tokeny ve fragmentu adresy (#access_token=...&type=recovery) a fragment
   se na server neposílá, takže to celé musí zvládnout klient.

   V OBALU PRO iOS (ios/Papayai) TAHLE CESTA NEEXISTUJE. Appka tam běží na
   vlastním schématu papayai:// (viz ios/Papayai/README.md, oddíl o file://),
   kam odkaz z mailu nedosáhne vůbec: mail otevře Safari a to o schématu
   papayai:// neví. Heslo se v tom obalu musí nastavit DŘÍV, v prohlížeči
   nad nasazenou adresou, nebo z dashboardu Supabase. Není to nedodělek
   téhle vrstvy, je to vlastnost vlastního schématu, a platí to i pro
   potvrzení účtu.

   VEŘEJNÝ KLÍČ V SOUBORU JE V POŘÁDKU a není to nedopatření. Publishable
   klíč je k tomu určený, chrání ho RLS na straně serveru a v sestaveném
   index.html je z principu vidět. Ověřeno měřením: veřejným klíčem bez
   přihlášení vrátí každá z dvanácti tabulek prázdno a zápis vrátí 401
   "new row violates row-level security policy". Servisní klíč tady
   nikdy nebude, ten by RLS obešel a repozitář je veřejný.

   HESLO SE NIKAM NEUKLÁDÁ. Drží se v argumentu po dobu jednoho volání,
   odejde do těla dotazu a víc se ho nikdo nedotkne. Do trezoru se
   nedostane, do konzole se nevypíše, do zálohy nepřejde.

   ŠEST VĚCÍ, KTERÉ SE TADY NESMÍ POKAZIT

   1. Rozdíl mezi "nedosáhl jsem na server" a "server mě odmítl". Na tom
      stojí celé chování bez signálu: nedosažitelná síť není důkaz
      o ničem, důkazem je jedině odpověď serveru. Kdo jednou přihlášený
      byl, musí se do appky dostat i v tunelu.
   2. mam() se nesmí dívat na platnost. Přístupový token vyprší za hodinu,
      relace ne. Je to jediná otázka, kterou si klade brána v app.js,
      a musí umět odpovědět bez signálu a bez čekání.
   3. Odhlášení maže trezor DŘÍV, než se ptá serveru. Obrazovka slibuje
      smazání z tohohle přístroje a ten slib nesmí padnout s mrtvou sítí.
   4. Serverová hláška se nikdy neopisuje člověku. Mapuje se error_code
      pevnou tabulkou na českou větu. Cizí text na displeji přístroje je
      cizí text, ať přišel odkudkoliv.
   5. Token z odkazu na obnovu hesla se DRŽÍ V PAMĚTI a do trezoru se
      uloží teprve tehdy, když se heslo doopravdy změní. Kdyby se uložil
      hned, mam() by řekla ano a brána z app.js by pustila dovnitř
      člověka, který si nové heslo teprve vymýšlí, tedy kohokoliv, kdo
      má přístup ke schránce. Fragment adresy se hned po přečtení maže
      přes history.replaceState, aby token nezůstal viset v historii
      prohlížeče a v odkazu, který si člověk pošle dál.
   6. Neznámá přezdívka se NEROZLIŠUJE od špatného hesla. Kdyby se
      lišily, dala by se přes přihlašovací pole zkoušet jména lidí,
      a to je přesně to, čemu se překlad přezdívky na adresu v databázi
      (migrace 0002) vyhýbá tím, že vrací jednu adresu nebo null.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  // Projekt a veřejný klíč. Viz hlavička, proč tu klíč smí stát.
  var URL_SUPABASE = 'https://bsjsrzrdryrltjoobqdv.supabase.co';
  var KLIC_VEREJNY = 'sb_publishable_ADKkdYzj_LNOvRItw1TTPA_H9XneGsN';

  // ============================================================
  // TREZOR
  //
  // Vlastní klíč v localStorage, schválně jiný než etalon-data:
  // relace nemá co dělat v zálohovaných datech a export by ji jinak
  // odnesl s sebou.
  //
  // Tvar: { verze: 1, relace: { token, obnova, platnost, mail, uid, kdy } }
  //
  // Jedna relace na přístroj, ne jedna na člověka jako u GitHubu.
  // Rozdíl je věcný: token GitHubu se vkládá z ruky a přístroj se dá
  // podat dál, kdežto přihlášení k databázi rozhoduje o tom, čí data
  // appka vůbec ukáže. Dva lidé na jednom přístroji se střídají
  // odhlášením, ne dvěma relacemi vedle sebe.
  // ============================================================

  var KLIC = 'etalon-ucet';
  var VERZE = 1;

  // Strop na platnost přístupového tokenu. Server dnes posílá hodinu,
  // ale expires_in je číslo z odpovědi a číslu z odpovědi se nevěří
  // naslepo: bez stropu by stačilo jedno velké číslo a appka by se
  // o obnovení nepokusila nikdy.
  var STROP_PLATNOSTI = 24 * 60 * 60 * 1000;

  // Kolik před vypršením se relace obnovuje. Pod pěti minutami už se
  // obnovuje, nad nimi se nedělá nic: obnovovat token, který ještě
  // hodinu platí, je dotaz navíc při každém spuštění.
  var PRED_KONCEM = 5 * 60 * 1000;

  var LHUTA = 20000;

  function precti() {
    try {
      var s = localStorage.getItem(KLIC);
      if (!s) return { verze: VERZE, relace: null };
      var x = JSON.parse(s);
      if (!x || typeof x !== 'object' || Array.isArray(x)) {
        return { verze: VERZE, relace: null };
      }
      if (!x.relace || typeof x.relace !== 'object' || Array.isArray(x.relace)) {
        x.relace = null;
      }
      return x;
    } catch (e) {
      // Rozbitý nebo nedostupný trezor je totéž jako prázdný. Spadnout
      // tady by znamenalo, že se kvůli přihlášení nespustí celá appka,
      // a v soukromém okně je localStorage nedostupná úplně běžně.
      return { verze: VERZE, relace: null };
    }
  }

  function zapis(x) {
    try {
      localStorage.setItem(KLIC, JSON.stringify(x));
      return true;
    } catch (e) {
      return false;
    }
  }

  function relace() { return precti().relace; }

  // A token refresh keeps the identity. Logout/account replacement does not.
  // The generation is local, contains no credential and fences late replies.
  var generace = 0, pokusPrihlaseni = 0, posluchaciRelace = [];
  function identita() {
    var r = relace();
    return r && r.obnova ? String(r.uid || r.mail || '') : '';
  }
  var posledniIdentita = identita();
  function zmenaRelace(vynutit) {
    var nova = identita();
    if (!vynutit && nova === posledniIdentita) return;
    posledniIdentita = nova;
    generace++;
    odkazHeslo = null;
    odkazVeta = '';
    var e = window.Etalon;
    if (e.sklad && e.sklad.resetRelace) e.sklad.resetRelace();
    if (e.data && e.data.resetRelace) e.data.resetRelace();
    posluchaciRelace.slice().forEach(function (fn) { fn(); });
  }
  function epoch() { zmenaRelace(false); return generace; }
  function priRelaci(fn) { posluchaciRelace.push(fn); }
  function hlidejRelaci(zacatek) {
    if (epoch() !== zacatek) throw chyba('Session changed. Sign in again.', true, 'session_changed');
  }
  window.addEventListener('storage', function (e) {
    if (e.key !== KLIC && e.key !== null) return;
    // Even A -> logout -> A must invalidate requests from the old session.
    var pred = generace;
    zmenaRelace(false);
    if (generace === pred && e.newValue === null) {
      var stara = null;
      try { stara = JSON.parse(e.oldValue || 'null'); } catch (ignore) {}
      var r = stara && stara.relace;
      if (!posledniIdentita || (r && String(r.uid || r.mail || '') === posledniIdentita)) zmenaRelace(true);
    }
  });

  function dvaMista(n) { return (n < 10 ? '0' : '') + n; }

  function dnesText() {
    var d = new Date();
    return d.getFullYear() + '-' + dvaMista(d.getMonth() + 1) + '-' + dvaMista(d.getDate());
  }

  /** Uložení relace z odpovědi serveru. Vrací umytý tvar, který se dá
      podat obrazovce, tedy nikdy ne token. */
  function ulozRelaci(odpoved) {
    var pristup = typeof odpoved.access_token === 'string' ? odpoved.access_token : '';
    var obnova = typeof odpoved.refresh_token === 'string' ? odpoved.refresh_token : '';
    if (!pristup || !obnova) return null;
    var vteriny = Number(odpoved.expires_in);
    if (!isFinite(vteriny) || vteriny <= 0) vteriny = 3600;
    var doby = Math.min(vteriny * 1000, STROP_PLATNOSTI);
    var u = (odpoved.user && typeof odpoved.user === 'object') ? odpoved.user : {};
    var r = {
      token: pristup,
      obnova: obnova,
      platnost: Date.now() + doby,
      mail: typeof u.email === 'string' ? u.email : (relace() || {}).mail || '',
      uid: typeof u.id === 'string' ? u.id : (relace() || {}).uid || '',
      kdy: dnesText()
    };
    if (!zapis({ verze: VERZE, relace: r })) return null;
    zmenaRelace(false);
    return { mail: r.mail, uid: r.uid };
  }

  /** Přihlášení leží v trezoru. Schválně se NEDÍVÁ na platnost:
      přístupový token vyprší za hodinu, relace ne. Viz hlavička, bod 2. */
  function mam() {
    var r = relace();
    return !!(r && typeof r.obnova === 'string' && r.obnova);
  }

  /** Kdo je přihlášený. Vrací vždycky objekt se všemi klíči, aby se na
      něj dalo sáhnout bez ptaní, a NIKDY nevrací token. Co je v trezoru,
      se z obrazovky číst nedá. */
  function kdo() {
    var r = relace() || {};
    return {
      mail: typeof r.mail === 'string' ? r.mail : '',
      uid: typeof r.uid === 'string' ? r.uid : '',
      kdy: typeof r.kdy === 'string' ? r.kdy : ''
    };
  }

  /** Přístupový token. Je tady kvůli synchronizaci dat z položky 8, která
      bez něj nemá čím podepsat dotaz. Obrazovka ho nikdy nevolá.

      VOLÁ HO SKLAD, A NENÍ TO TEORIE. Do 28. srpna tady stálo jen
      "obrazovka ho nikdy nevolá" a zadání vlny 10 z toho vyvodilo, že ho
      nevolá nikdo, tedy že synchronizace neexistuje. Volá ho
      preview/sklad.js na dvou místech, sklad.js:670 (vazany, tedy jestli
      má přístroj čím podepsat) a sklad.js:691 (hlavička Authorization).
      Jinam se token nekopíruje a jiná cesta k němu nevede: preview/
      sync.js, který stav synchronizace kreslí do Settings, si o něj
      nežádá ani jednou. */
  function token() {
    var r = relace();
    return (r && typeof r.token === 'string') ? r.token : '';
  }

  /** Odhlášení musí přihlášení doopravdy smazat, ne jen přepsat prázdnou
      relací: obrazovka to člověku slibuje. Klíč mizí celý. */
  function smaz() {
    pokusPrihlaseni++;
    try {
      localStorage.removeItem(KLIC);
      zmenaRelace(true);
      return true;
    } catch (e) {
      zmenaRelace(true);
      return false;
    }
  }

  // Proč je obrazovka prázdná. Modulová proměnná, NEUKLÁDÁ se: vysvětluje
  // něco, co se stalo v tomhle běhu appky před očima člověka, a po
  // restartu je obrazovka zase jen prázdný hlavní stav. Uložený důvod by
  // strašil ještě za týden.
  var duvodStavu = '';

  function duvod() { return duvodStavu; }

  // ============================================================
  // ČESKÉ VĚTY MÍSTO KÓDŮ
  //
  // Serverová hláška se člověku nikdy neopisuje. Mapuje se error_code
  // pevnou tabulkou, a když kód nesedí na nic, mluví číslo stavu.
  // ============================================================

  // Minimální délka nového hesla. Osm znaků si klade APPKA, ne server:
  // serverovou hranici odsud změřit nejde, měřit ji by znamenalo posílat
  // pokusná hesla na živý účet. Když je serverová hranice vyšší, odpoví
  // 422 s error_code weak_password a věta z tabulky to řekne.
  var DELKA_HESLA = 8;

  var VETY = {
    // Jedna věta na tři různé konce (neznámá adresa, neznámá přezdívka,
    // špatné heslo) je záměr, ne lenost. Viz hlavička, bod 6.
    invalid_credentials: 'E-mail nesedí, nebo nesedí heslo.',
    email_not_confirmed: 'Účet ještě není potvrzený. Klikni na odkaz ' +
      'v potvrzovacím mailu a pak se přihlas.',
    validation_failed: 'Vyplň celý e-mail a heslo.',
    user_banned: 'Tenhle účet je zablokovaný.',
    signup_disabled: 'Nové účty se tady nezakládají.',
    over_request_rate_limit: 'Moc pokusů po sobě. Počkej minutu a zkus to znovu.',
    over_email_send_rate_limit: 'Moc pokusů po sobě. Počkej minutu a zkus to znovu.',
    // Odkaz z mailu má omezenou platnost. Server ho odmítne dvěma
    // cestami a obě sem vedou: buď 401 s tímhle kódem na PUT /auth/v1/user,
    // nebo rovnou přesměrováním s error_code ve fragmentu adresy.
    otp_expired: 'Odkaz už neplatí. Nech si poslat nový.',
    access_denied: 'Odkaz už neplatí. Nech si poslat nový.',
    weak_password: 'Heslo je pro server moc slabé. Dej mu víc znaků.',
    same_password: 'Tohle heslo na účtu už je. Vymysli jiné.'
  };

  // Věty, které platí JEN v jednom kontextu a přebíjejí tabulku výš.
  // Kód validation_failed nese server pro každé prázdné pole, takže
  // věta "Vyplň e-mail nebo přezdívku a k tomu heslo" je při posílání
  // potvrzovacího mailu nesmysl: heslo se u něj nezadává.
  var VETY_MAIL = {
    validation_failed: 'Vyplň e-mail, kam má potvrzení přijít.'
  };

  /** Chyba s hotovou českou větou. Příznak jePojmenovana říká obrazovce,
      že věta pojmenovává skutečný stav, ne že se jen nepovedlo.
      Kód nese obrazovce strojovou příčinu: podle email_not_confirmed
      odkrývá tlačítko na znovuposlání potvrzení a jinak by ho musela
      poznávat porovnáním české věty, tedy textu, který se smí kdykoli
      přepsat. */
  function chyba(veta, pojmenovana, kod) {
    var e = new Error(veta);
    e.jePojmenovana = !!pojmenovana;
    e.kod = kod || '';
    return e;
  }

  function vetaZeStavu(stav, kod, prepisy) {
    if (kod && prepisy && prepisy[kod]) return chyba(prepisy[kod], true, kod);
    if (kod && VETY[kod]) return chyba(VETY[kod], true, kod);
    if (stav === 429) return chyba(VETY.over_request_rate_limit, true, 'over_request_rate_limit');
    if (stav === 401 || stav === 403) {
      return chyba('Appka se u serveru neohlásila správně. ' +
        'Přihlášení tímhle sestavením nepůjde.', true);
    }
    // Stav 422 vrací server na všechno, co se dá přečíst, ale nesmí se
    // udělat. Změřeno 19. srpna na živém serveru: POST /auth/v1/signup
    // vrací 422 s error_code signup_disabled, protože veřejná registrace
    // je vypnutá. Pojmenované případy chytá tabulka výš, tahle větev je
    // pro ty ostatní; do dneška padaly až na "Server odpověděl 422".
    if (stav === 422) {
      return chyba('Server ten požadavek nepřijal. Nové účty se tady ' +
        'nezakládají a heslo musí serveru stačit.', true);
    }
    if (stav === 500 || stav === 502 || stav === 503 || stav === 504) {
      return chyba('Server má potíže. Zkus to za chvíli.', true);
    }
    // Stav 400 posílá Supabase Auth při špatném e-mailu nebo heslu, a
    // nic jiného. Měřeno 27. září na živém dsakapp.vercel.app: POST
    // /auth/v1/token?grant_type=password s neexistujícím účtem vrátil
    // 400 a věta "Přihlášení se nepovedlo. Zkus to znovu." nenapověděla
    // nic užitečného, protože uživatel netuší, jestli má špatný e-mail
    // nebo heslo, a zkouší to znovu se stejnými údaji. Supabase v té
    // odpovědi záměrně nerozlišuje obojí, aby neprozrazoval, které
    // e-maily v databázi jsou, a tak to musí zůstat i tady: nesmíme
    // ani přidat "e-mail neexistuje", protože to by dalo komukoli
    // sondu na seznam účtů. Tato věta proto říká obojí naráz, jinak než
    // předtím, a to je jediné, co se bez vyzrazení dá říct.
    if (stav === 400) {
      return chyba('E-mail nesedí, nebo nesedí heslo.', false);
    }
    return chyba('Server odpověděl ' + stav + '.', false);
  }

  // ============================================================
  // SÍŤ
  // ============================================================

  function hlavicky(navic) {
    var h = { apikey: KLIC_VEREJNY, 'Content-Type': 'application/json' };
    if (navic) Object.keys(navic).forEach(function (k) { h[k] = navic[k]; });
    return h;
  }

  /** Běží appka po síti?

      Jen file: je opravdu mimo síť: z rozbaleného balíčku se na Supabase
      nedovolíme a zkoušet to tam nemá smysl.

      VLASTNÍ SCHÉMA OBALU NAOPAK. ios/Papayai/PapayaiApp.swift podává
      stránku přes papayai://local, aby v ní fungovalo úložiště, a tenhle
      dotaz do 25. září padal: stránka má jiný původ, než http, takže
      kontrola vrátila false a v obalu na iPadu nešlo ani přihlásit, ani
      obnovit relaci, ani poslat mail s novým heslem. Přitom síť tam je,
      jen se na ni ptáme jinak: změřeno 25. září 2026 na simulátoru
      iPad Pro 11, stránka papayai://local bez potíží načetla veřejný
      report z Supabase přes fetch, tedy cross-origin dotaz umí.

      Server, který odmítne, dá chybu, kterou chybaSite() přeloží na
      "Zkontroluj připojení". Ticho před dotazem tu bylo jen ztrátou. */
  function poSiti() {
    return location.protocol !== 'file:';
  }

  /** Dotaz s lhůtou. AbortController je jediná cesta, jak se ubránit
      spojení, které se ani neodmítne, ani neodpoví: bez něj by tlačítko
      Přihlásit zůstalo viset napořád.

      Metoda je od téhle chvíle argument, protože kromě POST potřebuje
      soubor i GET (/auth/v1/settings, diagnostika serveru) a PUT
      (/auth/v1/user, změna hesla). Lhůta i AbortController jsou pro
      všechny tři TYTÉŽ: dvacet vteřin je vlastnost sítě, ne vlastnost
      slovesa. Tělo se posílá jen tehdy, když nějaké je; GET s tělem
      některé servery odmítají. */
  function dotaz(metoda, cesta, obsah, navicHlavicky) {
    var rizeni = new AbortController();
    var casovac = setTimeout(function () { rizeni.abort(); }, LHUTA);
    var nastaveni = {
      method: metoda,
      headers: hlavicky(navicHlavicky),
      signal: rizeni.signal,
      cache: 'no-store',
      redirect: 'error'
    };
    if (obsah !== undefined && obsah !== null) nastaveni.body = JSON.stringify(obsah);
    return fetch(URL_SUPABASE + cesta, nastaveni).then(function (o) {
      clearTimeout(casovac);
      return o;
    }, function (e) {
      clearTimeout(casovac);
      throw e;
    });
  }

  function posli(cesta, obsah, navicHlavicky) {
    return dotaz('POST', cesta, obsah, navicHlavicky);
  }

  /** Cizí výjimka z fetch() na českou větu. Vlastní chyba projde beze
      změny; cizí výjimka je vždycky síť nebo lhůta, protože fetch se
      odmítne jedině tehdy, když dotaz vůbec neodešel nebo se přerušil.
      Do 19. srpna stál tenhle odstavec jen v prihlas(); od té doby ho
      potřebují čtyři volající a kopie by se rozešly. */
  function chybaSite(e) {
    if (e && e.message && e.jePojmenovana !== undefined) throw e;
    if (e && e.name === 'AbortError') {
      throw chyba('Server se neozval do dvaceti vteřin.', true);
    }
    throw chyba('Na server se nedá dosáhnout. Zkontroluj připojení.', true);
  }

  /** Tělo odpovědi jako objekt, i když to není JSON. Prázdný objekt je
      lepší než výjimka: chybu pak pojmenuje číslo stavu. */
  function telo(o) {
    return o.json().catch(function () { return {}; });
  }

  // ============================================================
  // DIAGNOSTIKA SERVERU
  //
  // Odpovídá na otázku, kterou si člověk klade dřív, než začne
  // podezírat sebe: stojí ta chyba na mně, nebo na serveru? Změřeno
  // 19. srpna: GET /auth/v1/settings vrací 200 s disable_signup true,
  // mailer_autoconfirm false a external.email true, tedy veřejná
  // registrace je vypnutá a potvrzování mailem se vyžaduje. Na displeji
  // z toho stojí "Registrace vypnutá" a "Potvrzování mailem vyžadované".
  //
  // POZOR NA OBRÁCENÍ. Server nese ZÁPORY (disable_signup,
  // mailer_autoconfirm), obrazovka mluví v KLADECH (registrace,
  // potvrzování). Obrací se to jednou, tady, funkcí opak(), a nikde jinde
  // se ta dvě jména nesmí potkat: dvě obrácení za sebou jsou jedna
  // z mála chyb, kterou nikdo nenajde čtením.
  //
  // NIC SE NEUKLÁDÁ DO TREZORU. Je to popis serveru, ne relace, a mezi
  // dvěma spuštěními se může změnit, aniž by o tom appka věděla.
  // ============================================================

  /** Trojhodnotová negace. Klíč, který v odpovědi není, NEZNAMENÁ false:
      znamená, že jsme ho nezměřili. Kdyby se vracelo false, obrazovka by
      napsala "registrace otevřená" o serveru, který se neptal nikdo. */
  function opak(x) {
    return typeof x === 'boolean' ? !x : null;
  }

  /** Stav serveru. NIKDY se neodmítne a nikdy nevyhodí: nedosažitelná
      síť je odpověď, ne výjimka, a obrazovka z ní udělá slovo
      "neodpovídá". Vrací { dosazitelny, registrace, potvrzovani }, kde
      poslední dvě jsou true, false, nebo null pro nezměřeno. */
  function stavServeru() {
    var nevim = { dosazitelny: false, registrace: null, potvrzovani: null };
    if (!poSiti()) return Promise.resolve(nevim);
    return dotaz('GET', '/auth/v1/settings', null).then(function (o) {
      return telo(o).then(function (d) {
        // Odpověď, která není 200, o nastavení serveru neříká nic.
        // Dosažitelný v tu chvíli technicky je, ale odpověď je k ničemu
        // a člověku je platné jen to, jestli se tudy dá přihlásit.
        if (!o.ok || !d || typeof d !== 'object') return nevim;
        return {
          dosazitelny: true,
          registrace: opak(d.disable_signup),
          potvrzovani: opak(d.mailer_autoconfirm)
        };
      });
    }, function () { return nevim; });
  }

  // ============================================================
  // MAILY, KTERÉ SI ČLOVĚK VYŽÁDÁ
  //
  // Obě cesty vracejí 200 I PRO NEZNÁMOU ADRESU, a je to schválně:
  // kdyby se lišily, dal by se přes ně vypsat seznam adres, které u nás
  // účet mají. Obrazovka proto nesmí říct "poslali jsme to", ale
  // "jestli ta adresa u nás je, přišel na ni mail".
  //
  // ZMĚŘENO 19. srpna zvenku, veřejným klíčem:
  //   POST /auth/v1/recover, neznámá adresa   200, tělo {}
  //   POST /auth/v1/resend bez adresy         400, validation_failed,
  //                                           "Type provided requires an
  //                                           email address"
  //   POST /auth/v1/signup                    422, signup_disabled
  // Ta anglická věta u 400 je přesně to, co se člověku neopisuje: kód
  // validation_failed jde do tabulky VETY_MAIL a na displeji stojí
  // "Vyplň e-mail, kam má potvrzení přijít."
  // ============================================================

  function vyzadejMail(cesta, obsah) {
    var adresa = String(obsah.email || '').trim();
    if (!adresa) return Promise.reject(chyba(VETY_MAIL.validation_failed, true, 'validation_failed'));
    if (!poSiti()) {
      return Promise.reject(chyba('Na server se nedá dosáhnout. ' +
        'Zkontroluj připojení.', true));
    }
    obsah.email = adresa;
    return posli(cesta, obsah).then(function (o) {
      return telo(o).then(function (d) {
        if (!o.ok) throw vetaZeStavu(o.status, d && d.error_code, VETY_MAIL);
        return true;
      });
    }, chybaSite);
  }

  /** Znovuposlání potvrzovacího mailu. Splní se hodnotou true, odmítne
      se chybou s hotovou českou větou. */
  function posliPotvrzeni(mail) {
    return vyzadejMail('/auth/v1/resend', { type: 'signup', email: mail });
  }

  /** Vyžádání odkazu na nové heslo. Odkaz přijde do mailu a appka ho
      zpracuje ve fragmentu adresy, viz oddíl ODKAZ Z MAILU níž. */
  function posliObnovu(mail) {
    return vyzadejMail('/auth/v1/recover', { email: mail });
  }

  /** Heslový grant. Supabase umí jedině adresu, přezdívku ne, takže
      tudy chodí až přeložený vstup. */
  function heslem(adresa, tajne) {
    var zacatek = epoch(), pokus = ++pokusPrihlaseni;
    return posli('/auth/v1/token?grant_type=password',
      { email: adresa, password: tajne }
    ).then(function (o) {
      return telo(o).then(function (d) {
        if (epoch() !== zacatek || pokus !== pokusPrihlaseni) {
          throw chyba('Session changed. Sign in again.', true, 'session_changed');
        }
        if (!o.ok) throw vetaZeStavu(o.status, d && d.error_code);
        var umyty = ulozRelaci(d);
        if (!umyty) throw chyba('Server poslal odpověď, které appka nerozumí.', false);
        duvodStavu = '';
        return umyty;
      });
    }, chybaSite);
  }

  /** Přihlášení pouze e-mailem a heslem. Přezdívkový překlad byl odstraněn,
      protože anonymní RPC vracel e-mail a umožňoval enumeraci účtů. */
  function prihlas(kdoSe, heslo) {
    var vstup = String(kdoSe == null ? '' : kdoSe).trim();
    var tajne = String(heslo == null ? '' : heslo);
    if (!vstup || !tajne) {
      return Promise.reject(chyba(VETY.validation_failed, true, 'validation_failed'));
    }
    if (vstup.indexOf('@') < 1 || vstup.indexOf('@') === vstup.length - 1) {
      return Promise.reject(chyba('Použij celou e-mailovou adresu.', true, 'validation_failed'));
    }
    if (!poSiti()) {
      return Promise.reject(chyba('Na server se nedá dosáhnout. ' +
        'Zkontroluj připojení.', true));
    }
    return heslem(vstup, tajne);
  }
/** Registrace nového účtu. Volá se pouze tehdy, když server
      registraci povoluje (disable_signup false). Po úspěšném
      vytvoření účtu se pokusí o založení prvního solo workspace
      přes workspace_clen (spouštěč dopln_workspace() v databázi
      doplní workspace_id). Idempotentní: opakované volání se
      stejným e-mailem vrací stejný účet, ne duplikát. */
  function registruj(kdoSe, heslo) {
    var vstup = String(kdoSe == null ? '' : kdoSe).trim();
    var tajne = String(heslo == null ? '' : heslo);
    if (!vstup || !tajne) {
      return Promise.reject(chyba(VETY.validation_failed, true, 'validation_failed'));
    }
    if (vstup.indexOf('@') < 1 || vstup.indexOf('@') === vstup.length - 1) {
      return Promise.reject(chyba('Použij celou e-mailovou adresu.', true, 'validation_failed'));
    }
    if (!poSiti()) {
      return Promise.reject(chyba('Na server se nedá dosáhnout. ' +
        'Zkontroluj připojení.', true));
    }
    return posli('/auth/v1/signup', { email: vstup, password: tajne })
      .then(function (o) {
        return telo(o).then(function (d) {
          if (!o.ok) throw vetaZeStavu(o.status, d && d.error_code);
          var umyty = ulozRelaci(d);
          if (!umyty) throw chyba('Server poslal odpověď, které appka nerozumí.', false);
          duvodStavu = '';
          return umyty;
        });
      }, chybaSite);
  }
  var obnovaBezi = false;

  /** Tiché obnovení relace. NIKDY se neodmítne, splní se jedním ze tří
      slov: ticho, ok, konec.

      Rozdíl mezi ticho a konec je celé rozhodnutí o chování bez signálu.
      Nedosažitelná síť není důkaz o ničem, takže se trezoru ani
      nedotkneme a člověk zůstane uvnitř appky. Důkazem je jedině odpověď
      serveru: teprve když server obnovovací token výslovně odmítne,
      relace končí.

      Neplatný obnovovací token vrací HTTP 400 s error_code
      validation_failed, tedy s týmž kódem, jaký nese prázdné pole.
      Proto se tady nespoléhá na výčet kódů, ale na číslo stavu. */
  function obnov() {
    var zacatek = epoch();
    var r = relace();
    if (!r || !r.obnova) return Promise.resolve('ticho');
    if (obnovaBezi) return Promise.resolve('ticho');
    if (!poSiti()) return Promise.resolve('ticho');
    if (navigator.onLine === false) return Promise.resolve('ticho');
    var platnost = Number(r.platnost);
    if (isFinite(platnost) && platnost - Date.now() > PRED_KONCEM) {
      return Promise.resolve('ticho');
    }
    obnovaBezi = true;
    return posli('/auth/v1/token?grant_type=refresh_token',
      { refresh_token: r.obnova }
    ).then(function (o) {
      return telo(o).then(function (d) {
        // The refresh may have finished after logout, another login, or a
        // same-user refresh in a different tab. None may overwrite this tab.
        if (epoch() !== zacatek || !relace() || relace().obnova !== r.obnova) return 'ticho';
        if (o.ok && ulozRelaci(d)) return 'ok';
        if (o.status === 400 || o.status === 401 || o.status === 403) {
          smaz();
          duvodStavu = 'vyprsela';
          return 'konec';
        }
        // Pětistovka je porucha serveru, ne odmítnutí relace. Vyhodit
        // člověka z appky kvůli cizí odstávce by bylo to nejhorší,
        // co se dá s přihlášením udělat.
        return 'ticho';
      });
    }, function () {
      return 'ticho';
    }).then(function (v) {
      obnovaBezi = false;
      return v;
    });
  }

  /** Odhlášení. NIKDY se neodmítne, vždycky se splní hodnotou true.

      Pořadí je závazné a nesmí se prohodit: nejdřív se přečte token,
      pak se smaže trezor, a teprve pak se ohlásí server. Obrazovka
      slibuje smazání z tohohle přístroje a ten slib nesmí padnout
      s mrtvou sítí. Výsledek dotazu se ignoruje úplně, včetně toho, že
      neplatný token vrátí 403: na téhle odpovědi nic nestojí. */
  function odhlas() {
    var stary = token();
    smaz();
    duvodStavu = '';
    if (!stary || !poSiti() || navigator.onLine === false) {
      return Promise.resolve(true);
    }
    return posli('/auth/v1/logout', {},
      { Authorization: 'Bearer ' + stary }
    ).then(function () { return true; }, function () { return true; });
  }

  // ============================================================
  // MAZÁNÍ ÚČTU
  //
  // Guideline 5.1.1(v): appka, která umí účet založit, musí umět účet
  // i smazat, a nabídnout místo toho odhlášení je zamítací důvod. Je to
  // položka B6 z docs/29-appstore.md. smaz() o kus výš maže TREZOR, tedy
  // přihlášení z tohohle přístroje, a účet na serveru po něm stojí dál.
  // Změřeno 27. srpna nad sestavenou appkou: smaz() vrátí true, klíč
  // etalon-ucet zmizí a na *.supabase.co při tom odejde NULA dotazů.
  //
  // SERVISNÍ KLÍČ TADY NEBUDE, A PROTO NEJDE TA PŘÍMÁ CESTA. Účet umí
  // v Supabase smazat DELETE /auth/v1/admin/users/{id} a ta chce
  // service_role. Změřeno 27. srpna zvenku veřejným klíčem: 401
  // no_authorization. Servisní klíč by obešel RLS na všech dvanácti
  // tabulkách a repozitář je veřejný, takže je ta cesta zavřená natrvalo,
  // ne dočasně; viz hlavička souboru.
  //
  // ZBÝVAJÍ TŘI CESTY A APPKA JE ZKOUŠÍ V TOMHLE POŘADÍ:
  //
  //   1. public.smaz_ucet(), funkce v databázi se security definer. Ta
  //      jediná smaže řádek z auth.users bez servisního klíče: běží
  //      s právy vlastníka a koho mazat, pozná z auth.uid(), tedy
  //      z tokenu, ne z argumentu. DNES V DATABÁZI NENÍ. Změřeno
  //      27. srpna na třech jménech (smaz_ucet, smaz_muj_ucet,
  //      zadost_o_smazani): všechna tři vrací 404 s kódem PGRST202
  //      "Could not find the function". Až migrace proběhne, začne být
  //      mazání skutečné bez jediné změny v appce.
  //
  //   2. DELETE /auth/v1/user s přihlášeným tokenem. Cesta /auth/v1/user
  //      registrovaná JE: DELETE na vymyšlenou cestu vrátí "404 page not
  //      found", kdežto tahle vrátí 401 no_authorization bez tokenu a 403
  //      bad_jwt s rozbitým. Co odpoví PLATNÉMU tokenu, se odsud změřit
  //      nedá, na to je potřeba heslo k živému účtu. Proto je to POKUS,
  //      ne slib: 2xx znamená smazáno, cokoliv jiného appka mlčky pustí
  //      dál a netvrdí nic.
  //
  //   3. Žádost. Když neuspěje ani jedna cesta, appka NESMÍ říct
  //      "smazáno". Vrátí slovo 'zadost' a mazaniUctu() k němu dá hotovou
  //      adresu, předmět i text; obrazovka z toho udělá řádek.
  //
  // HESLO SE ŽÁDÁ ZNOVU a není to obtěžování. Mazání účtu je jediná
  // nevratná věc, kterou appka umí, a odemčený přístroj se dá podat dál.
  // Heslo jde toutéž cestou jako při přihlášení, tedy se nikam neukládá.
  // ============================================================

  // Jméno funkce v databázi je SMLOUVA s migrací, ne návrh téhle vrstvy.
  // Volá se BEZ argumentů schválně: historický nickname RPC stálo jedno měření
  // právě na tom, že se klíč v těle páruje na pojmenovaný argument
  // funkce, a argument, který není, se nemá jak rozejít.
  var RPC_SMAZANI = '/rest/v1/rpc/smaz_ucet';

  // Komu chodí žádost, když ji server neumí vyřídit sám, a do kdy se
  // vyřídí. Adresa v repozitáři už je, stojí v měření u historický nickname RPC,
  // takže se jí nic nového neodkrývá. Třicet dnů je lhůta, kterou appka
  // slibuje ČLOVĚKU; drží ji David, ne kód, a proto je to jedno číslo na
  // jednom místě a ne věta opsaná do tří obrazovek.
  var SPRAVCE = 'david@dsak.tech';
  var LHUTA_ZADOSTI = 30;

  /** Co appka o mazání účtu tvrdí. Hotová slova pro obrazovku, která si
      je nesmí vymýšlet podruhé: dvě pravdy o tom, co se maže, se rozejdou
      při první opravě. Nic neposílá a na nic nesahá.

      Seznam zustane je stejně důležitý jako smaze. Data v přístroji do
      Supabase nikdy neodešla (localStorage a IndexedDB, viz oddíl 6
      zadání), takže je smazání účtu NEODNESE, a slíbit opak by byla ta
      horší polovina lži: člověk by si myslel, že po sobě uklidil. */
  function mazaniUctu() {
    var r = relace() || {};
    var mail = typeof r.mail === 'string' ? r.mail : '';
    return {
      spravce: SPRAVCE,
      lhuta: LHUTA_ZADOSTI,
      mail: mail,
      predmet: 'Smazání účtu Papayai',
      zprava: 'Žádám o smazání svého účtu v Papayai.\n' +
        'E-mail účtu: ' + (mail || '(doplň adresu, kterou se přihlašuješ)') + '\n',
      smaze: [
        'záznam účtu na serveru, tedy e-mail a heslo',
        'profil s přezdívkou',
        'přihlášení na všech přístrojích, ne jen na tomhle'
      ],
      zustane: [
        'data uložená v tomhle přístroji; ta na server nikdy neodešla ' +
          'a mizí smazáním appky',
        'nic dalšího: appka o tobě jinde nic nemá'
      ]
    };
  }

  /** Pokus o smazání funkcí v databázi. Splní se true, když server
      smazání potvrdil, a false, když funkci nemá. Odmítne se českou
      větou u všeho ostatního: 403 z RLS ani 500 z databáze se nesmí
      vydávat za "server tuhle cestu nemá", to by byla lež o serveru,
      který právě odpověděl něco jiného. */
  function zkusRpc() {
    return posli(RPC_SMAZANI, {}, { Authorization: 'Bearer ' + token() })
      .then(function (o) {
        // 200 i 204: funkce nemusí vracet nic a PostgREST na void
        // odpovídá prázdným tělem.
        if (o.ok) return true;
        return telo(o).then(function (d) {
          if (o.status === 404) return false;
          throw vetaZeStavu(o.status, d && d.error_code);
        });
      });
  }

  /** Pokus o smazání přes Auth API. Nikdy se neodmítne a nikdy nemluví:
      vrací jen true nebo false. Kdyby se z 404 nebo 405 dělala česká
      věta, člověk by dostal hlášku o cestě, o které v životě neslyšel,
      místo odpovědi na svou otázku. Tou odpovědí je žádost. */
  function zkusAuthApi() {
    return dotaz('DELETE', '/auth/v1/user', null,
      { Authorization: 'Bearer ' + token() }
    ).then(function (o) { return !!o.ok; }, function () { return false; });
  }

  /** Smazání účtu. Splní se JEDNÍM ZE DVOU SLOV, nikdy ne mlčky:

        'smazano'  server smazání potvrdil a trezor je prázdný
        'zadost'   server tuhle cestu nemá, NIC SE NESMAZALO a člověk
                   o smazání musí požádat; text k tomu drží mazaniUctu()

      Odmítne se chybou, jejíž .message JE hotová česká věta, stejně jako
      u prihlas(). Dvě slova místo jednoho jsou tvar z obnov(): rozdíl
      mezi "hotovo" a "tudy to nejde" není chyba, jsou to dvě různé
      pravdy a obě se musí říct nahlas.

      POŘADÍ JE OBRÁCENÉ NEŽ U ODHLÁŠENÍ, a je to schválně. odhlas() maže
      trezor DŘÍV, než se ptá serveru, protože slibuje jen smazání
      z tohohle přístroje. Tady se trezor maže AŽ POTOM, co server
      odpoví: dokud účet stojí, musí se do něj člověk umět vrátit. */
  function smazUcet(heslo) {
    var zacatek = epoch();
    var r = relace();
    if (!r || !r.obnova) {
      return Promise.reject(chyba('Nejsi přihlášený. Smazat jde jedině účet, ' +
        'do kterého jsi přihlášený.', true));
    }
    var adresa = String(r.mail || '');
    if (!adresa) {
      return Promise.reject(chyba('Appka nezná adresu tvého účtu. Odhlas se, ' +
        'přihlas se e-mailem a zkus to znovu.', true));
    }
    var tajne = String(heslo == null ? '' : heslo);
    if (!tajne) {
      return Promise.reject(chyba('Napiš heslo. Mazání účtu je nevratné, tak ' +
        'se appka ptá, jestli u přístroje stojíš ty.', true, 'validation_failed'));
    }
    if (!poSiti()) {
      return Promise.reject(chyba('Na server se nedá dosáhnout. ' +
        'Zkontroluj připojení.', true));
    }
    // Heslo znovu, a je to zároveň čerstvý token: ten v trezoru může být
    // hodinu starý, kdežto mazání je jediná nevratná věc v appce. Špatné
    // heslo tady končí toutéž větou jako na přihlašovací obrazovce,
    // protože jde toutéž tabulkou VETY.
    return heslem(adresa, tajne).then(function () {
      hlidejRelaci(zacatek);
      return zkusRpc();
    }).then(function (hotovo) {
      hlidejRelaci(zacatek);
      if (hotovo) return true;
      return zkusAuthApi();
    }).then(function (hotovo) {
      hlidejRelaci(zacatek);
      if (!hotovo) return 'zadost';
      smaz();
      duvodStavu = 'smazano';
      return 'smazano';
    }, chybaSite);
  }

  // ============================================================
  // ODKAZ Z MAILU
  //
  // Supabase po kliknutí na odkaz neposílá tokeny v těle odpovědi ani
  // v adrese, po které by se dalo ptát serveru, ale ve FRAGMENTU:
  //   #access_token=...&refresh_token=...&expires_in=3600&type=recovery
  // Fragment se na server neposílá vůbec, takže tohle celé musí zvládnout
  // klient a nikdo jiný. Do 19. srpna to tady nedělal nikdo a odkaz
  // z mailu se choval jako obyčejné otevření appky.
  //
  // Vypršelý odkaz přichází dvěma cestami a obě sem vedou:
  //   1. server přesměruje s chybou rovnou ve fragmentu,
  //      #error=access_denied&error_code=otp_expired&error_description=...
  //   2. token ve fragmentu je, ale PUT /auth/v1/user ho odmítne 401
  //      s error_code otp_expired.
  // Anglický error_description se NEČTE ani nezobrazuje, mapuje se
  // error_code tabulkou VETY, stejně jako u všeho ostatního.
  //
  // POŘADÍ JE ZÁVAZNÉ: nejdřív se fragment přečte, pak se z adresy
  // vymaže, a teprve pak se s tokenem něco dělá. Kdyby se mazal až
  // nakonec, zůstal by v adrese po celou dobu, kdy se člověk rozmýšlí
  // nad novým heslem, tedy přesně v tu chvíli, kdy si adresu z prohlížeče
  // nejspíš zkopíruje a někomu ji pošle.
  // ============================================================

  // Token z odkazu na obnovu hesla. Modulová proměnná, do trezoru NEJDE,
  // dokud se heslo doopravdy nezmění. Viz hlavička, bod 5.
  var odkazHeslo = null;
  // Česká věta o tom, proč odkaz nevyšel. Taky se neukládá: mluví o tom,
  // co se stalo v tomhle běhu appky.
  var odkazVeta = '';

  /** Fragment na dvojice klíč a hodnota. Tvar je týž jako u dotazu
      v adrese, tedy a=1&b=2, jen za mřížkou. */
  function rozeberFragment(text) {
    var out = {};
    text.split('&').forEach(function (kus) {
      if (!kus) return;
      var i = kus.indexOf('=');
      if (i < 0) return;
      try {
        out[decodeURIComponent(kus.slice(0, i))] = decodeURIComponent(kus.slice(i + 1));
      } catch (e) {
        // Rozbitá dvojice se přeskočí. Spadnout na cizí adrese by
        // znamenalo, že se kvůli podivnému odkazu nespustí celá appka.
      }
    });
    return out;
  }

  /** E-mail a id z přístupového tokenu.

      Odkaz z mailu nese ve fragmentu jen tokeny, ne objekt uživatele,
      takže by relace zůstala bez adresy a obrazovka by po potvrzení účtu
      napsala "účet bez adresy". Prostřední díl JWT je base64url s JSON
      a NENÍ šifrovaný, jen podepsaný: čte se, nevěří se mu. Podpis
      ověřuje server u každého dotazu, tady jde o popisek na displeji,
      ne o oprávnění, takže z přečtení nic nestojí a nic se jím
      neodemyká. Když se čtení nepovede, vrátí se prázdno a relace
      zůstane bez adresy, což je dnešní stav, ne zhoršení. */
  function zTokenu(t) {
    try {
      var kusy = String(t || '').split('.');
      if (kusy.length < 2) return {};
      var d = kusy[1].replace(/-/g, '+').replace(/_/g, '/');
      while (d.length % 4) d += '=';
      var syrove = atob(d);
      var bajty = new Uint8Array(syrove.length);
      for (var i = 0; i < syrove.length; i++) bajty[i] = syrove.charCodeAt(i);
      var x = JSON.parse(new TextDecoder().decode(bajty));
      return {
        email: typeof x.email === 'string' ? x.email : '',
        id: typeof x.sub === 'string' ? x.sub : ''
      };
    } catch (e) {
      return {};
    }
  }

  /** Vymazání fragmentu z adresy.

      Nemaže se na prázdno, ale na #prihlaseni, a je to rozhodnutí:
      appka si fragmentem sama drží, na které obrazovce stojí (app.js,
      funkce jdi), takže tímhle jedním zápisem token z adresy zmizí
      A ZÁROVEŇ appka po startu skočí na Přihlášení, kde se má ptát na
      nové heslo. Bez toho by odkaz z mailu otevřel Panel a člověk by
      obrazovku musel najít sám.

      replaceState, ne location.hash: přiřazení do location.hash zakládá
      nový záznam v historii a ten starý, tedy ten s tokenem, by v ní
      zůstal ležet i se šipkou zpátky. Adresa se předává jako holý
      fragment, aby zápis prošel i na file:// a v obalu na papayai://,
      kde absolutní cesta hází SecurityError.

      PŘIZNANÁ MEZERA: na přístroji, který appku vidí poprvé
      (nastaveni.uvidel je false), má První spuštění přednost a appka
      skočí na Úvod, ne na Přihlášení. Otázka na nové heslo se pak objeví
      až tehdy, když člověk na Přihlášení dojde sám; token si ji do té
      doby drží v paměti. Spravit se to dá jedině v app.js, funkci
      prvniPohled, a ta patří kroku 16, ne sem.

      ZMĚŘENO A NENÍ TO VADA: když má přístroj zapnutý zámek
      (nastaveni.zamek), objeví se po odkazu z mailu nejdřív medailon
      a teprve po odemčení otázka na nové heslo. Je to správně: zámek
      chrání přístroj, ne relaci, a kdo se k mailu dostal, ještě nemá co
      dělat v cizích datech. */
  function vymazFragment() {
    try {
      history.replaceState(null, document.title, '#prihlaseni');
    } catch (e) {
      // Prohlížeč bez replaceState nebo s omezenou historií. Adresa
      // zůstane, jak byla; horší než token v historii je jedině appka,
      // která se kvůli němu nespustí.
    }
  }

  /** Přečtení odkazu při startu. Volá se jednou, hned pod definicí, tedy
      dřív, než app.js poprvé sáhne na location.hash. */
  function prectiOdkaz() {
    var h = '';
    try { h = String(location.hash || ''); } catch (e) { return; }
    if (h.charAt(0) === '#') h = h.slice(1);
    // Vlastní směrování appky má tvar "panel" nebo "zakazka:id", tedy
    // bez rovnítka. Cizí fragment bez rovnítka nás nezajímá taky.
    if (!h || h.indexOf('=') < 0) return;
    var f = rozeberFragment(h);
    var druh = typeof f.type === 'string' ? f.type : '';
    var kod = typeof f.error_code === 'string' ? f.error_code : '';
    if (!druh && !kod) return;

    vymazFragment();

    if (kod) {
      odkazVeta = VETY[kod] || 'Odkaz z mailu nevyšel. Nech si poslat nový.';
      return;
    }
    if (druh === 'recovery' && f.access_token) {
      odkazHeslo = {
        token: f.access_token,
        obnova: typeof f.refresh_token === 'string' ? f.refresh_token : '',
        vteriny: Number(f.expires_in)
      };
      odkazVeta = '';
      return;
    }
    // Potvrzení účtu a pozvánka. Token je plnohodnotná relace, tedy se
    // rovnou uloží a člověk je uvnitř; na nic se neptáme, protože heslo
    // si při zakládání účtu zvolil.
    if ((druh === 'signup' || druh === 'invite' || druh === 'magiclink') && f.access_token) {
      var kdoJe = zTokenu(f.access_token);
      var umyty = ulozRelaci({
        access_token: f.access_token,
        refresh_token: f.refresh_token,
        expires_in: f.expires_in,
        user: { email: kdoJe.email, id: kdoJe.id }
      });
      if (umyty) duvodStavu = '';
      else odkazVeta = 'Odkaz z mailu appka nepřečetla celý. Přihlas se heslem.';
    }
  }

  /** Co si odkaz přinesl. Vrací { heslo, veta }: heslo je true, když se
      obrazovka má zeptat na nové, veta je hotová česká věta o tom, proč
      odkaz nevyšel, nebo prázdno. */
  function zOdkazu() {
    return { heslo: !!odkazHeslo, veta: odkazVeta };
  }

  /** Zahození odkazu. Když si člověk nové heslo rozmyslí, token zmizí
      z paměti a obrazovka se vrátí k obyčejnému přihlášení. Staré heslo
      dál platí: PUT se neposlal. */
  function zahodOdkaz() {
    odkazHeslo = null;
    odkazVeta = '';
    return true;
  }

  /** Změna hesla tokenem z odkazu.

      Splní se { mail, uid } a v tu chvíli je člověk PŘIHLÁŠENÝ: token
      z odkazu je plnohodnotná relace, takže se po úspěšném PUT uloží
      do trezoru i s obnovovacím tokenem a druhé přihlašování je zbytečné.
      Odmítne se chybou s hotovou českou větou.

      Délku hlídá i tenhle soubor, ne jenom obrazovka. Obrazovka je
      pohodlí, tohle je pravidlo: kdo zavolá zmenHeslo() odjinud, musí
      narazit na totéž. */
  function zmenHeslo(nove) {
    var zacatek = epoch();
    var tajne = String(nove == null ? '' : nove);
    var drzeny = odkazHeslo;
    if (!drzeny) {
      return Promise.reject(chyba('Odkaz z mailu už appka nedrží. ' +
        'Nech si poslat nový.', true, 'otp_expired'));
    }
    if (tajne.length < DELKA_HESLA) {
      return Promise.reject(chyba('Nové heslo musí mít aspoň ' +
        DELKA_HESLA + ' znaků.', true));
    }
    if (!poSiti()) {
      return Promise.reject(chyba('Na server se nedá dosáhnout. ' +
        'Zkontroluj připojení.', true));
    }
    return dotaz('PUT', '/auth/v1/user', { password: tajne },
      { Authorization: 'Bearer ' + drzeny.token }
    ).then(function (o) {
      return telo(o).then(function (d) {
        hlidejRelaci(zacatek);
        if (!o.ok) {
          var e = vetaZeStavu(o.status, d && d.error_code);
          // Vypršelý odkaz se zahazuje: druhý pokus s týmž tokenem
          // dopadne stejně a pole na nové heslo by na obrazovce viselo
          // jako past. Obrazovka místo něj nabídne poslat nový odkaz.
          if (o.status === 401 || e.kod === 'otp_expired') {
            odkazHeslo = null;
            odkazVeta = VETY.otp_expired;
          }
          throw e;
        }
        // Odpověď PUT /auth/v1/user je objekt uživatele, ne relace:
        // tokeny v ní nejsou a musí se vzít z odkazu, který jsme drželi.
        var umyty = ulozRelaci({
          access_token: drzeny.token,
          refresh_token: drzeny.obnova,
          expires_in: drzeny.vteriny,
          user: d
        });
        odkazHeslo = null;
        odkazVeta = '';
        if (!umyty) {
          throw chyba('Heslo je změněné, ale přihlášení se neuložilo. ' +
            'Přihlas se novým heslem.', true);
        }
        duvodStavu = '';
        return umyty;
      });
    }, chybaSite);
  }

  // Adresa projektu a veřejný klíč jdou ven kvůli preview/sklad.js: ten
  // se ptá téhož projektu na /rest/v1 a téhož klíče na hlavičku apikey.
  // Opsat si obojí k sobě by znamenalo dvě pravdy o jednom serveru a den,
  // kdy se projekt přestěhuje, by se poznal až podle toho, že přihlášení
  // jde a data ne. Klíč je publishable a v sestaveném index.html je z
  // principu vidět, takže se tím nic neodkrývá, viz hlavička.
  function adresa() { return URL_SUPABASE; }
  function klic() { return KLIC_VEREJNY; }

  prectiOdkaz();

  window.Etalon.ucet = {
    mam: mam,
    epoch: epoch,
    priRelaci: priRelaci,
    kdo: kdo,
    token: token,
    adresa: adresa,
    klic: klic,
    smaz: smaz,
    duvod: duvod,
    prihlas: prihlas,
    obnov: obnov,
    odhlas: odhlas,
    smazUcet: smazUcet,
    mazaniUctu: mazaniUctu,
    stavServeru: stavServeru,
    posliPotvrzeni: posliPotvrzeni,
    posliObnovu: posliObnovu,
    zOdkazu: zOdkazu,
    zahodOdkaz: zahodOdkaz,
    zmenHeslo: zmenHeslo,
    delkaHesla: function () { return DELKA_HESLA; },
    registruj: registruj
  };
}());
