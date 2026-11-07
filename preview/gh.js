/* ============================================================
   Připojení k GitHubu: trezor na token a tenký klient nad API.

   Položka 5 z docs/16-backlog.md. Tohle je vědomá architektonická
   změna a musí se číst celá, protože ruší jednu z původních zásad.

   CO SE TÍMHLE SOUBOREM MĚNÍ

   Do téhle chvíle platilo, že appka nikdy nic neodesílá a nedrží žádný
   token: jediné, co uměla zvenku, bylo přečíst dva statické soubory
   ze svého vlastního původu (nalezy.json, tym.json), jedním směrem
   dovnitř. Od téhle chvíle to platí jen do chvíle, než se člověk
   vědomě připojí. Kdo se připojí, ten na svém zařízení drží token
   a appka se z jeho prohlížeče ptá GitHub API.

   David si to vyžádal dvakrát, naposledy s větou o přihlášení a
   importu pro každého z nás. Není to tedy nedopatření, je to
   rozhodnutí, a jako rozhodnutí je zapsané tady, v README a
   v docs/16-backlog.md.

   TŘI VĚCI, KTERÉ Z TOHO PLYNOU A NESMÍ SE OŠIDIT

   1. TOKEN NEPATŘÍ DO ZÁLOHY. Záloha v Data je celý objekt db
      serializovaný do JSONu, který si člověk stáhne, pošle mailem
      nebo hodí na disk. Token v ní by odtud odešel s ní a platil by
      dál. Proto má trezor VLASTNÍ klíč v localStorage (KLIC_GH),
      nikdy se nesahá do db a export ho nemá jak vidět. Kdo sem
      někdy sáhne a token do db přesune, ať ví, co dělá.
   2. TOKEN MÁ BÝT JEN KE ČTENÍ. Klasický token se scope repo umí
      i zapisovat a odvolat se nedá jinak než smazáním. Jemný token
      (fine-grained) umí Read-only doopravdy, a proto ho obrazovka
      doporučuje jako první volbu. Appka to nemá jak vynutit, umí to
      jen napsat a nikdy sama nepošle jiný dotaz než GET a POST na
      /graphql; žádné PATCH, PUT ani DELETE v tomhle souboru nejsou
      a být nesmí.
   3. CO PŘIJDE ZVENKU, JE CIZÍ TEXT. Jména repozitářů, účtů, větví
      a jazyků píše člověk zvenku. Umyjí se stejně jako v čtečce
      tym.json v app.js: ostrouhají na délku, propustí se jen
      neškodné znaky a na obrazovku jdou vždycky jako textContent.
      Čísla se ořežou o stropy. Nikdy se odsud nevrací nic, co by
      šlo do innerHTML.

   ODKUD SE BEROU DENNÍ ČÍSLA, A PROČ DVĚ CESTY

   Mřížka příspěvků potřebuje počet na každý den za rok. To umí jedině
   GraphQL (contributionsCollection.contributionCalendar) a je to
   přesně to číslo, které GitHub ukazuje na profilu, tedy commity,
   založené issues a pull requesty a revize dohromady, i ze
   soukromých repozitářů.

   Jenže na GraphQL nemusí token dosáhnout: jemný token bez práva na
   profil ho odmítne a firemní politika ho může zavřít úplně. Pak se
   mřížka nedopočítá z ničeho, co by REST vrátil jedním dotazem, ale
   dá se složit z výpisu commitů po repozitářích. To ale NENÍ totéž
   číslo: jsou to jen commity, bez issues a revizí, a jen z
   repozitářů, na které token dosáhne.

   Proto se zdroj ukládá do dat (klíč zdroj) a obrazovka ho VŽDYCKY
   napíše k mřížce. Tvářit se, že spočítané commity jsou totéž co
   příspěvky na profilu, by byla lež o cizí práci, přesně ta, kterou
   tym/README.md zakazuje u tří významů nuly.

   POČET DOTAZŮ

   Přihlášený token má 5000 dotazů za hodinu. Jeden import udělá
   1 (kdo jsem) + 1 (kalendář) + nejvýš 3 (seznam repozitářů) +
   nejvýš REPA_STATY (statistika po repozitářích), tedy do čtyřiceti.
   Když kalendář selže, přibude nejvýš REPA_STATY * COMMITY_STRAN.
   I nejhorší případ je hluboko pod stropem a člověk import pouští
   ručně, ne na časovač.

   TOKEN A DATABÁZE, OD 27. ZÁŘÍ (oddíl "SYNCHRONIZACE" dole)

   Token se pořád NEZAPISUJE DO DAT, tedy do etalon-data a do zálohy:
   to je věta výše a platí dál, export ho nemá jak vidět. Nové je jen
   to, že vedle přístroje dostal i kopii na serveru, aby se token
   objevil i po přihlášení na jiném zařízení. Kopie se čte při
   každém startu stránky a zapisuje se při kačdém ručním vložení,
   v obou případech přes tři pojmenované funkce databáze, ne přes
   datovou tabulku.

   Serverová část se nasazuje až s migrací. NEŽ JE NASAZENÁ, musí se
   celá appka chovat úplně jako dřív, tedy jen na localStorage:
   PostgREST na dotaz po neexistující funkci vrací 404 s kódem
   PGRST202 a to není chyba přihlášení ani chyba sítě, nýbrž věta
   "tuhle cestu tu zatím nemáme". Rozlišovat ji musí klient, protože
   jinak by se člověk na chybě přihlášení nepodíval a appka by
   navíc tvrdila, že se nedá připojit.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  // ============================================================
  // TREZOR
  //
  // Vlastní klíč v localStorage, schválně jiný než etalon-data.
  // v2 binds every UI slot to the authenticated Supabase UID. A UI person
  // name is not an identity. Legacy/unowned vaults are never adopted.
  // The vault remains local and is never copied into data/export/sync.
  // ============================================================

  var KLIC_GH = 'etalon-gh';
  var VERZE_GH = 2;
  var navazanaRelace = null;
  var serverovyTrezor = true;

  function vlastnik() {
    var u = window.Etalon.ucet;
    if (!u || !u.mam || !u.mam() || !u.kdo) return '';
    var kdo = u.kdo();
    return kdo && typeof kdo.uid === 'string' ? kdo.uid : '';
  }

  // ============================================================
  // SYNCHRONIZACE S DATABÁZÍ (od 27. září)
  //
  // Tři pojmenované funkce, ne datová tabulka: gh_token_uloz(token),
  // gh_token_precti(), gh_token_smaz(). Názvy jsou SMLOUVA s migrací
  // a nesmí se měnit z přejmenování funkce v jedné větě na jiný tvar.
  //
  // PO ČEM SE TO POZNÁ, ŽE FUNKCE JEŠTĚ NENÍ. PostgREST hledá funkci
  // ve své cache schématu a nenajde-li ji, vrátí 404 s tělem
  // { code: "PGRST202" }. Změřeno 27. září na živém projektu
  // bsjsrzrdryrltjoobqdv, veřejným klíčem, bez přihlášení:
  //   POST /rest/v1/rpc/gh_token_precti  -> 404 PGRST202
  //   POST /rest/v1/rpc/gh_token_uloz   -> 404 PGRST202
  // Pro srovnání funkce, která existuje, POST /rest/v1/rpc/smaz_ucet
  // vrátí 401 "Expected 3 parts in JWT", tedy server vůbec nešel
  // hledat funkci, protože odmítl přihlášení. Rozdíl 404/401 je tu
  // jediná věc, která odliší "migrace ještě není" od "nepřihlášeno",
  // a nesmí se splést: 401 je prohlášeno 401, 404 s PGRST202 znamená
  // jen, že se ptáme na cestu, která tam zatím není.
  //
  // PROČ TO NENÍ CHYBA PŘIHLÁŠENÍ A NESMÍ TO VYPADAT. Serverová část
  // se nasazuje s migrací, tedy až po commitu, a do té doby musí
  // fungovat všechno na localStorage. Kdyby se 404 s PGRST202 vydávalo
  // za nepřihlášení, člověk by byl odháněn na obrazovku loginu kvůli
  // věci, která s přihlášením nemá nic společného, a kdyby se to
  // ukázalo na displeji, vypadalo by to jako rozbitá appka. Proto:
  // stav se zapíše do lastSyncStav, do konzole jde jako varování a
  // nic jiného se nestane.
  //
  // ODHLÁŠENÍ SERVEROVOU KOPII NEMAŽE, a to je záměr. Odhlášení na
  // jednom přístroji není pokyn "vypnout GitHub všude": na druhém
  // přístroji se člověk doopravdy chce přihlásit a GitHub mu má
  // fungovat dál. Kdyby to mazalo, musel by na každém přístroji
  // token vkládat znovu, a to je přesně ten stav, který se tu
  // opravuje. Navíc by se tím smazal token i tam, kde nikdo nic
  // neodhlasoval. Serverová kopie se maže jen gh_token_smaz(), tedy
  // výslovným odhlasením od GitHubu na obrazovce Připojení, kde je
  // psané, že token mizí. Bez přihlášení se k funkci ani nedojde:
  // gh_token_precti() i gh_token_uloz(token) se vůbec nevolají.
  //
  // KOLIZE, KDYŽ SERVER MÁ JINÝ TOKEN. Vyhraje ručně vložený,
  // tedy lokální, a server se do něj pak přepíše. Důvod: token
  // neprochází odnikud nevidět, člověk ho vložil do pole, GitHub
  // ho na /user potvrdil a teprve potom se uloží. Serverová kopie
  // může být zastaralá (odepsaný token), může patřit jinému
  // prohlížeči na tomhle přístroji, a v obou případech by přepsala
  // právě ověřený token něčím, co nikdo neověřil. Při startu stránky
  // je to opačně a záměrně: serverová kopie je autorita, protože
  // přichází z jiného zařízení, kam se ručně nevkládalo, a chybí-li
  // na serveru lokální položka, doplní se (viz doplnZServeru).
  // ============================================================

  // Stav poslední synchronizace. Modulová proměnná, NEUKLÁDÁ se: říká,
  // co se stalo v tomhle běhu appky, a zbytečně by strašil do dalšího.
  // Hodnoty: 'nevim' (ještě se nezkoušelo), 'neni' (funkce v databázi
  // ještě není), 'ulozeno', 'precteno', 'nepovedlo'.
  var lastSyncStav = 'nevim';

  // Pro kterého vlastníka se už server ptát zkoušel. Bez toho by se
  // dotaz opakoval na každé vykreslení, protože platiRelace() si
  // volá zachytRelaci() a ta znovu navazuje posluchače relace.
  var zkousenoPro = '';

  function syncStav() { return lastSyncStav; }

  function varovani(veta) {
    // Do konzole jde jen řízený text, nikdy token ani tělo odpovědi.
    // Stejné pravidlo jako v ucet.js a sklad.js: serverová hláška se
    // člověku neopisuje. Kontrola je na typeof console, ne na
    // window.console, protože v kontextu, kde se gh.js zkouší bez
    // prohlížeče, konzole na window není.
    try {
      if (typeof console !== 'undefined' && console && typeof console.warn === 'function') console.warn(veta);
    } catch (e) { /* konzole není místo, na kterém by to stálo */ }
  }

  // file: je opravdu mimo síť, stejně jako v sklad.js:925 a ucet.js.
  // Jen tam je to jiné, že dotaz na Supabase z file: nedá 404 s
  // PGRST202, ale výjimku, a ta by v galerii a v průchodu vypadala
  // jako rozbitá appka. Nepřihlášený vlastník se stejně neptá.
  function poSiti() { return location.protocol !== 'file:'; }

  // Přihlášený přístupový token leží v trezoru ucet.js a je to právě
  // ten, který smí jít do hlavičky Authorization: tak ho podepisuje
  // sklad.js:990 na /rest/v1. Tady se použije stejný, ne nový
  // vymyšlený zdroj. adresa() a klic() jsou publishable klíč, který
  // je v sestaveném index.html vidět a je k tomu určený (hlavička
  // ucet.js); hlavička apikey bez Bearer tokenu by nebyla přihlášení.
  function podpis() {
    if (!poSiti()) return null;
    var u = window.Etalon.ucet;
    if (!u || !u.mam || !u.mam() || typeof u.token !== 'function') return null;
    if (typeof u.adresa !== 'function' || typeof u.klic !== 'function') return null;
    var adresa = u.adresa(), klic = u.klic(), token = u.token();
    if (!adresa || !klic || !token) return null;
    return { adresa: adresa, klic: klic, token: token };
  }

  // Jen loginový token se nesmí přilepit na přesměrování, tak je to
  // i tady: lhůta, aby mrtvá síť nechala viset spojení navěcky, a
  // žádný redirect.
  function rpc(jmeno, telo) {
    if (!serverovyTrezor) return Promise.resolve({ stav: 0, nepodepsano: true, telo: null });
    var p = podpis();
    if (!p) return Promise.resolve({ stav: 0, nepodepsano: true, telo: null });
    var rizeni = (typeof AbortController === 'function') ? new AbortController() : null;
    var casovac = setTimeout(function () { if (rizeni) rizeni.abort(); }, LHUTA);
    var hlavicky = {
      apikey: p.klic,
      Authorization: 'Bearer ' + p.token,
      'Content-Type': 'application/json'
    };
    var nastaveni = {
      method: 'POST',
      headers: hlavicky,
      cache: 'no-store',
      redirect: 'error'
    };
    if (telo !== undefined && telo !== null) nastaveni.body = JSON.stringify(telo);
    if (rizeni) nastaveni.signal = rizeni.signal;
    return fetch(p.adresa + '/rest/v1/rpc/' + jmeno, nastaveni).then(function (o) {
      clearTimeout(casovac);
      return o.text().then(function (syrove) {
        var d = null;
        try { d = syrove ? JSON.parse(syrove) : null; } catch (e) { d = null; }
        return { stav: o.status, ok: o.ok, telo: d };
      });
    }, function (e) {
      clearTimeout(casovac);
      return { stav: 0, ok: false, telo: null, site: e };
    });
  }

  /** Server tu cestu nemá. Vrátí true, ať volající může ustoupit na
      localStorage a nemusí nic vypisovat ani nic měnit. */
  function chybaSchematu(o) {
    if (!o) return false;
    if (o.stav === 404) return true;
    // PGRST202 se vrací i na 400, když se argumenty funkce neshodují
    // s její hlavičkou; směřuje k témuž, totiž k neexistující cestě.
    return !!(o.telo && o.telo.code === 'PGRST202');
  }

  function oznamChybu(o) {
    if (chybaSchematu(o)) {
      lastSyncStav = 'neni';
      varovani('gh.js: ' + lastSyncStav + ' - server zatim nema funkci ' +
        'pro GitHub token, trezor jede dal na localStorage.');
      return;
    }
    lastSyncStav = 'nepovedlo';
    varovani('gh.js: ' + lastSyncStav + ' - server GitHub token neulozil, ' +
      'trezor na pristroji je spraveny a jede dal.');
  }

  /** Co server vrátil o uloženém tokenu.

      Tvar odpovědi je z migrace 20260927030000_gh_token_sync.sql:250 a
      je to HOLÝ ŘETĚZEC, ne objekt. Funkce vrací decrypted_secret, tedy
      token, a když ho vlastník nemá, vrátí null a tělo odpovědi je
      právě to null. Objekt { token, gh, kdy } se zpracuje taky, aby
      se rozpad nestal, kdyby se to volání jednoho dne vrátilo v řádku
      z tabulky, ale je to jen pojistka, ne očekávaný tvar.

      Čistý cizí text, proto je tu umytý přes text() a den() jako vše
      ostatní, co do appky přichází zvenčí, a z konzole ani na displek
      se nepropouští nic jiného než to, co se do trezoru vejde. */
  function umytyServerTvr(o) {
    if (!o) return null;
    var d = o.telo;
    if (typeof d === 'string') d = d ? { token: d } : null;
    if (Array.isArray(d)) d = d[0];
    if (!d || typeof d !== 'object') return null;
    if (typeof d.token !== 'string' || !d.token) return null;
    return {
      token: d.token,
      gh: text(d.gh, 40),
      kdy: den(d.kdy) || dnesText()
    };
  }

  function serverPrecti() {
    if (!serverovyTrezor) return Promise.resolve(null);
    return rpc('gh_token_precti', {}).then(function (o) {
      if (!o || !o.ok) { oznamChybu(o); return null; }
      lastSyncStav = 'precteno';
      return umytyServerTvr(o);
    });
  }

  function serverUloz(tok) {
    if (!serverovyTrezor) return Promise.resolve(false);
    return rpc('gh_token_uloz', { token: String(tok) }).then(function (o) {
      if (!o || !o.ok) { oznamChybu(o); return false; }
      lastSyncStav = 'ulozeno';
      return true;
    });
  }

  function serverSmaz() {
    if (!serverovyTrezor) return Promise.resolve(false);
    return rpc('gh_token_smaz', {}).then(function (o) {
      if (!o || !o.ok) { oznamChybu(o); return false; }
      return true;
    });
  }

  function ulozNaPristroj(id, tok, gh, relace) {
    if (!id || !tok || !platiRelace(relace)) return false;
    // Jméno účtu, které už v trezoru je, se nepřepisuje prázdnem.
    // Server token vrací holý (migrace, gh_token_precti), jméno
    // neposílá, a bez tohohle by se po doplnění na novém zařízení
    // ukázalo "unknown account", i když účet v trezoru už znal.
    var star = polozka(id);
    var jmeno = String(gh || '') || (star && typeof star.gh === 'string' ? star.gh : '');
    var x = precti();
    Object.defineProperty(x.kdo, id, { value: {
      token: String(tok), gh: jmeno, kdy: dnesText()
    }, enumerable: true, configurable: true, writable: true });
    return zapis(x);
  }

  /** Jméno účtu k tokenu, který přišel z databáze. Server ho neposílá,
      a bez něj by obrazovka psala "unknown account" na zařízení, kde
      se token nikdy nevkládal rukou. Zjistí se tým samým dotazem na
      /user jako ruční připojení, tedy jedním z pěti set dotazů za
      hodinu, a JENOM když v trezoru jméno ještě není.

      Neplatný token tím nespadne: když GitHub odmítne, jméno zůstane
      prázdné a trezor má pořád fungovat, jen bez jména. */
  function jmenoZGitHubu(tok, relace) {
    return overUzivatele({ token: tok, relace: relace }).then(function (kdo) {
      return platiRelace(relace) ? kdo.gh : '';
    }, function () { return ''; });
  }

  /** Doplnění trezoru z databáze při startu stránky. Vrátí true, jen
      když se trezor opravdu změnil, aby volající věděl, že má
      překreslit; a slíbí, že NIKDY neodmítne, protože chyba serveru
      nesmí ležet v cestě startu appky.

      Když server nic nemá, NESMAŽE se nic: prázdno na serveru je
      normální stav člověka, který GitHub ještě nepřipojil. Když
      server má token a lokální má stejný, nechá se všeho být. Když
      se liší nebo lokální položka chybí, vyhraje server, protože
      přichází z jiného zařízení, kam se token nikdy nevkládal ručně
      (viz KOLIZE v hlavičce oddílu). Zápis jde stejnou cestou jako
      ruční uložení, tedy přes vlastníka z relace, a při změně
      účtu v mezeře se na ničem nepodílá (platiRelace). */
  function doplnZServeru() {
    if (!serverovyTrezor) return Promise.resolve(false);
    var relace = zachytRelaci();
    if (!relace) return Promise.resolve(false);
    return serverPrecti().then(function (z) {
      if (!z || !platiRelace(relace)) return false;
      if (token(relace.uid) === z.token) return false;
      var bez = polozka(relace.uid);
      if (z.gh || (bez && bez.gh)) return ulozNaPristroj(relace.uid, z.token, z.gh, relace);
      // Nové zařízení: jméno účtu se musí zeptat GitHub, protože
      // server ho neposílá a v trezoru ho zatím není.
      return jmenoZGitHubu(z.token, relace).then(function (jmeno) {
        return ulozNaPristroj(relace.uid, z.token, jmeno, relace);
      });
    }).then(function (ok) {
      // Je to jediné místo, které sahá na trezor zvenčí, a nesmí na to
      // mít veřejné jméno, kterým by si kdo token podstrčil.
      return !!ok;
    }, function () { return false; });
  }

  function ctiTrezor() {
    try { return JSON.parse(localStorage.getItem(KLIC_GH) || 'null'); }
    catch (e) { return null; }
  }

  // gh.js loads before ucet.js. App calls this after auth initialization,
  // before its identity-change reload listener. Public methods also bind lazily.
  function navazRelaci() {
    var u = window.Etalon.ucet;
    if (!u || !u.priRelaci || !u.epoch || navazanaRelace === u) return;
    navazanaRelace = u;
    var predchozi = vlastnik();
    u.priRelaci(function () {
      var stary = predchozi;
      predchozi = vlastnik();
      var x = ctiTrezor();
      if (stary && stary !== predchozi && x && x.owner === stary) {
        try { localStorage.removeItem(KLIC_GH); } catch (e) { /* owner check remains */ }
      }
      if (serverovyTrezor) napovedaZeServeru();
    });
  }

  function pripojRelaci() {
    serverovyTrezor = true;
    navazRelaci();
    napovedaZeServeru();
  }

  function pripojPouzeMisto() {
    serverovyTrezor = false;
    navazRelaci();
  }

  /** Nápověda z databáze. Přítomnost serverové funkce se zjišťuje
      jednou na jednu relaci, aby se na každém vykreslení a každém
      platiRelace() nestřílelo po síti; po 404 se to znovu nezkouší,
      protože do nasazení migrace stejně nikam nepovedou a při startu
      stránky je to jeden dotaz, ne smyčka.

      NESMÍ ODmítnout A NESMÍ UDĚLAT NIC V TREZORU. Chrána vlastníka
      v u.priRelaci výš musí platit i na mrtvé síti, a trezor se mění
      jen uvnitř doplnZServeru(), která na ni nesahá. */
  function napovedaZeServeru() {
    if (!serverovyTrezor) return;
    var relace = zachytRelaci();
    if (!relace || relace.uid === zkousenoPro) return;
    zkousenoPro = relace.uid;
    doplnZServeru().then(function (zmeneno) {
      if (!zmeneno) return;
      // Trezor se právě doplnil, obrazovka o připojení musí vědět.
      // Prohazuje se jen přes veřejné prekresli, a jen když je
      // nakreslená; appka jinak sama překreslí při startu.
      try {
        var a = window.Etalon.app;
        if (a && typeof a.prekresli === 'function' && a.jdi !== undefined) a.prekresli();
      } catch (e) { /* obrazovka je věc modulu, ne podmínka fungování */ }
    }, function () { /* serverová nápověda nikdy není podmínkou fungování */ });
  }

  function zachytRelaci() {
    var u = window.Etalon.ucet;
    if (!u || !u.epoch) return null;
    if (navazanaRelace !== u) {
      if (serverovyTrezor) pripojRelaci();
      else navazRelaci();
    }
    var epocha = u.epoch(), uid = vlastnik();
    return uid ? { uid: uid, epoch: epocha } : null;
  }

  function platiRelace(relace) {
    var nyni = zachytRelaci();
    return !!(relace && nyni && relace.uid === nyni.uid && relace.epoch === nyni.epoch);
  }

  function hlidejRelaci(relace) {
    if (platiRelace(relace)) return;
    var e = chyba('Session changed. Reconnect GitHub in the current account.');
    e.code = 'session_changed';
    throw e;
  }

  function precti() {
    var relace = zachytRelaci();
    var prazdny = { verze: VERZE_GH, owner: relace ? relace.uid : '', kdo: {} };
    var x = ctiTrezor();
    if (!relace || !x || x.verze !== VERZE_GH || x.owner !== relace.uid ||
        !x.kdo || typeof x.kdo !== 'object' || Array.isArray(x.kdo)) return prazdny;
    return x;
  }

  function zapis(x) {
    var relace = zachytRelaci();
    if (!relace || x.owner !== relace.uid) return false;
    try { localStorage.setItem(KLIC_GH, JSON.stringify(x)); return true; }
    catch (e) { return false; }
  }

  function polozka(id) {
    var x = precti();
    return id && Object.prototype.hasOwnProperty.call(x.kdo, id) ? x.kdo[id] : null;
  }

  function token(id) {
    var z = polozka(id);
    return (z && typeof z.token === 'string') ? z.token : '';
  }

  function ucet(id) {
    var z = polozka(id);
    return (z && typeof z.gh === 'string') ? z.gh : '';
  }

  function pripojen(id) { return !!token(id); }

  // Async UI callers pass the scope captured before token verification.
  //
  // VRÁCÍ true, KDYŽ JE TOKEN V TREZORU NA PŘÍSTROJI, a nic jiného.
  // Synchronizace je vedlejší a nesmí tu větu zkazit: serverová kopie
  // je doplňující, ne podmínka, a člověk, který vložil token a má
  // mrtvou síť, nesmí dostat chybu. Proto se nečeká ani neodmítná
  // a serverUloz se spustí až po tom, co je token opravdu v trezoru.
  function uloz(id, tok, gh, relace) {
    if (!serverovyTrezor || !id || !tok ||
        !platiRelace(arguments.length > 3 ? relace : zachytRelaci())) return false;
    var platna = arguments.length > 3 ? relace : zachytRelaci();
    var x = precti();
    Object.defineProperty(x.kdo, id, { value: {
      token: String(tok), gh: String(gh || ''), kdy: dnesText()
    }, enumerable: true, configurable: true, writable: true });
    if (!zapis(x)) return false;
    // Stejnou vlastní platnost má i zápis na server: když se účet
    // v mezeře změní, token se nikam nepošle. Jde o loginový token
    // z prihlasovaci relace, ne o token GitHubu, takže odchází jen
    // to, co uz v databazi je.
    serverUloz(String(tok)).then(function (ok) {
      if (!ok || !platiRelace(platna)) return;
      var z = polozka(id);
      if (!z || z.token !== String(tok)) {
        varovani('gh.js: token se na server neulozil, na pristroji plati.');
      }
    });
    return true;
  }

  function smaz(id) {
    if (!serverovyTrezor) return false;
    var relace = zachytRelaci(), x = ctiTrezor();
    // Výslovné odhlasení od GitHubu na obrazovce Připojení maže i
    // serverovou kopii, protože slibuje, že token mizí. Směna účtu
    // tady NEMAŽE NIC: to je jiný člověk v tomhle prohlížeči a jeho
    // GitHub s ním neodešel, viz hlavička oddílu synchronizace.
    if (id === relace.uid) serverSmaz();
    if (!x || x.verze !== VERZE_GH || x.owner !== relace.uid) return true;
    if (!x.kdo || typeof x.kdo !== 'object' || Array.isArray(x.kdo)) return false;
    delete x.kdo[id];
    if (!Object.keys(x.kdo).length) {
      try { localStorage.removeItem(KLIC_GH); return true; } catch (e) { return false; }
    }
    return zapis(x);
  }

  function zahaj(tok) {
    var relace = zachytRelaci();
    hlidejRelaci(relace);
    return { token: String(tok || ''), relace: relace };
  }

  function dnesText() {
    var d = new Date();
    return d.getFullYear() + '-' + dvaMista(d.getMonth() + 1) + '-' + dvaMista(d.getDate());
  }

  function dvaMista(n) { return (n < 10 ? '0' : '') + n; }

  // ============================================================
  // MYTÍ CIZÍCH HODNOT
  //
  // Táž doktrína jako čtečka tym.json v app.js: souboru se nevěří.
  // Tady se nevěří síti, což je totéž o stupeň hlasitěji.
  // ============================================================

  var TEXT_MAX = 64;
  var POCET_MAX = 999999;

  /** Cizí řetězec. Propustí jen znaky, ze kterých se dá složit jméno
      účtu, repozitáře, větve nebo jazyka. Řídicí znaky, lomítka do
      jiných směrů, špičaté závorky a všechno ostatní jde pryč, ne
      proto, že by textContent uměl uškodit, ale aby se do rozhraní
      nedostal řádek, který vypadá jako něco jiného, než je. */
  function text(x, max) {
    if (typeof x !== 'string') return '';
    var out = x.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
      .replace(/[^0-9A-Za-zÀ-ſ _.,:/@#+-]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    return out.slice(0, max || TEXT_MAX);
  }

  /** Jméno repozitáře. Musí mít tvar vlastnik/jmeno, jinak je to
      prázdno: napůl přečtené jméno by se dole v seznamu tvářilo jako
      repozitář, který neexistuje. */
  function repoText(x) {
    var t = text(x, 80);
    return /^[0-9A-Za-z._-]+\/[0-9A-Za-z._-]+$/.test(t) ? t : '';
  }

  function cislo(x, strop) {
    var n = Number(x);
    if (!isFinite(n) || n < 0) return 0;
    n = Math.floor(n);
    var s = strop || POCET_MAX;
    return n > s ? s : n;
  }

  /** Den ve tvaru YYYY-MM-DD, nebo prázdno. Nic jiného se dál nepustí,
      protože na dnech stojí celá mřížka a špatný den by ji posunul. */
  function den(x) {
    if (typeof x !== 'string') return '';
    var t = x.slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : '';
  }

  // ============================================================
  // SÍŤ
  //
  // Jediné místo v celé appce, které posílá dotaz s tokenem. Každý
  // dotaz má lhůtu, protože bez ní by se import na mrtvé síti
  // zasekl navěky a člověk by koukal na běžící kolečko.
  // ============================================================

  var LHUTA = 20000;
  var API = 'https://api.github.com';

  function dotaz(cesta, tok, volby) {
    try { hlidejRelaci(tok.relace); } catch (e) { return Promise.reject(e); }
    var v = volby || {};
    var hlavicky = {
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    };
    if (tok.token) hlavicky.Authorization = 'Bearer ' + tok.token;
    if (v.telo) hlavicky['Content-Type'] = 'application/json';

    var ovladac = (typeof AbortController === 'function') ? new AbortController() : null;
    var casovac = setTimeout(function () { if (ovladac) ovladac.abort(); }, LHUTA);

    var nastaveni = {
      method: v.telo ? 'POST' : 'GET',
      headers: hlavicky,
      // Token se nesmí přilepit na cizí přesměrování. GitHub API
      // nepřesměrovává, takže follow tady nic nestojí, a kdyby někdy
      // začalo, je lepší chyba než odeslaný token jinam.
      redirect: 'error',
      cache: 'no-store'
    };
    if (v.telo) nastaveni.body = JSON.stringify(v.telo);
    if (ovladac) nastaveni.signal = ovladac.signal;

    return fetch((cesta.indexOf('http') === 0 ? '' : API) + cesta, nastaveni)
      .then(function (r) {
        clearTimeout(casovac);
        hlidejRelaci(tok.relace);
        // 202 u statistik znamená, že GitHub počítá. Není to chyba a
        // nesmí vypadat jako nula, viz tři významy nuly v tym/README.md.
        if (r.status === 202) return { stav: 202, data: null };
        if (r.status === 401) throw chyba('Token neplatí. Vypršel, byl smazaný, nebo je opsaný jen zčásti.');
        if (r.status === 403 || r.status === 429) {
          var zbyva = r.headers.get('X-RateLimit-Remaining');
          if (zbyva === '0') throw chyba('GitHub na tuhle hodinu došel. Zkus to za hodinu.');
          throw chyba('GitHub dotaz odmítl. Token nejspíš nemá právo na tuhle věc.');
        }
        if (r.status === 404) return { stav: 404, data: null };
        if (!r.ok) throw chyba('GitHub odpověděl ' + r.status + '.');
        return r.json().then(function (d) {
          hlidejRelaci(tok.relace);
          return { stav: r.status, data: d, hlava: r.headers };
        });
      })
      .catch(function (e) {
        clearTimeout(casovac);
        hlidejRelaci(tok.relace);
        if (e && e.jePojmenovana) throw e;
        if (e && e.name === 'AbortError') throw chyba('GitHub se neozval do dvaceti vteřin.');
        throw chyba('Na GitHub se nedá dosáhnout. Zkontroluj připojení.');
      });
  }

  /** Chyba s větou pro člověka. Pojmenovaná proto, aby ji ocas
      catch nepřepsal obecnou hláškou o připojení. */
  function chyba(veta) {
    var e = new Error(veta);
    e.jePojmenovana = true;
    return e;
  }

  /** Kdo jsem. První dotaz každého připojení: ověří token a zároveň
      řekne účet, se kterým se pak spojuje řádek člověka. */
  function kdoJsem(tok) {
    try { tok = zahaj(tok); } catch (e) { return Promise.reject(e); }
    return overUzivatele(tok);
  }

  function overUzivatele(tok) {
    return dotaz('/user', tok).then(function (o) {
      hlidejRelaci(tok.relace);
      var d = o.data || {};
      var login = text(d.login, 40);
      if (!login) throw chyba('GitHub neřekl, komu token patří.');
      return { gh: login, jm: text(d.name, 60) };
    });
  }

  // ============================================================
  // KALENDÁŘ PŘÍSPĚVKŮ
  // ============================================================

  var DOTAZ_KALENDAR =
    'query($od:DateTime!,$do:DateTime!){viewer{login ' +
    'contributionsCollection(from:$od,to:$do){contributionCalendar{' +
    'totalContributions weeks{contributionDays{date contributionCount}}}}}}';

  /** Denní příspěvky za rok z GraphQL. Vrací null, ne chybu, když na
      GraphQL token nedosáhne: import má pokračovat a jen změnit zdroj
      denních čísel, ne spadnout. Skutečné selhání sítě se propustí. */
  function kalendar(tok, odDne, doDne) {
    return dotaz('/graphql', tok, {
      telo: {
        query: DOTAZ_KALENDAR,
        variables: { od: odDne + 'T00:00:00Z', do: doDne + 'T23:59:59Z' }
      }
    }).then(function (o) {
      var d = o.data;
      if (!d || d.errors || !d.data || !d.data.viewer) return null;
      var k = d.data.viewer.contributionsCollection;
      k = k && k.contributionCalendar;
      if (!k || !Array.isArray(k.weeks)) return null;
      var mapa = {};
      k.weeks.forEach(function (t) {
        if (!t || !Array.isArray(t.contributionDays)) return;
        t.contributionDays.forEach(function (c) {
          if (!c) return;
          var dd = den(c.date);
          if (dd && typeof c.contributionCount === 'number' && isFinite(c.contributionCount) && c.contributionCount >= 0) {
            mapa[dd] = cislo(c.contributionCount, 9999);
          }
        });
      });
      // Missing days are not zero activity. Use the explicitly labelled
      // REST fallback if GraphQL did not return the complete requested window.
      for (var t = zDne(odDne); t <= zDne(doDne); t += DEN_MS) {
        if (!Object.prototype.hasOwnProperty.call(mapa, naDen(new Date(t)))) return null;
      }
      return { mapa: mapa, celkem: cislo(k.totalContributions, POCET_MAX) };
    }).catch(function (e) {
      // Token bez práva na profil je 401 nebo 403. To není konec
      // importu, jen konec téhle cesty.
      if (e && e.jePojmenovana && /neplatí/.test(e.message)) throw e;
      return null;
    });
  }

  // ============================================================
  // REPOZITÁŘE
  // ============================================================

  var REPA_STRAN = 3;      // 100 na stránku, tedy nejvýš 300 repozitářů
  var REPA_STATY = 30;     // u kolika z nich se ptáme na statistiku
  var COMMITY_STRAN = 3;   // záložní cesta, nejvýš 300 commitů na repozitář

  /** Všechny repozitáře, na které token dosáhne. Řadí se podle
      poslední práce, takže useknutí na REPA_STRAN odřízne to
      nejstarší, ne náhodu. */
  function repozitare(tok) {
    var ven = [];
    function stranka(i) {
      if (i > REPA_STRAN) return Promise.resolve(ven);
      return dotaz('/user/repos?per_page=100&sort=pushed&affiliation=owner,collaborator,organization_member&page=' + i, tok)
        .then(function (o) {
          var d = Array.isArray(o.data) ? o.data : [];
          d.forEach(function (r) {
            if (!r) return;
            var jm = repoText(r.full_name);
            if (!jm) return;
            ven.push({
              repo: jm,
              jazyk: text(r.language, 30),
              soukromy: !!r.private,
              kdy: den(r.pushed_at),
              vetev: text(r.default_branch, 40)
            });
          });
          return d.length === 100 ? stranka(i + 1) : ven;
        });
    }
    return stranka(1);
  }

  /** Můj podíl na jednom repozitáři. /stats/contributors dává týdenní
      řádky za každého přispěvatele; bereme jen svoje a jen týdny uvnitř
      okna. Stav se drží stejný jako v tym.json, protože obrazovka na
      něj už umí reagovat a tři významy nuly platí i tady:
        ok             poctivá čísla
        bezStatistiky  GitHub počítá (202), čísla se nevypisují
        chybi          nedosáhli jsme, nedá se říct nic */
  function repoStatistika(tok, repo, gh, odMs) {
    return dotaz('/repos/' + repo + '/stats/contributors', tok)
      .then(function (o) {
        if (o.stav === 202) return { stav: 'bezStatistiky', commitu: 0, pridano: 0, ubrano: 0 };
        if (o.stav === 404) return { stav: 'chybi', commitu: 0, pridano: 0, ubrano: 0 };
        var d = Array.isArray(o.data) ? o.data : [];
        var muj = null;
        d.forEach(function (r) {
          if (r && r.author && text(r.author.login, 40).toLowerCase() === gh.toLowerCase()) muj = r;
        });
        if (!muj || !Array.isArray(muj.weeks)) {
          return { stav: 'ok', commitu: 0, pridano: 0, ubrano: 0 };
        }
        var c = 0, p = 0, u = 0;
        muj.weeks.forEach(function (t) {
          if (!t || Number(t.w) * 1000 < odMs) return;
          c += cislo(t.c, 99999);
          p += cislo(t.a, 9999999);
          u += cislo(t.d, 9999999);
        });
        return { stav: 'ok', commitu: c, pridano: p, ubrano: u };
      })
      .catch(function () {
        // Jeden nedosažitelný repozitář nesmí shodit celý import.
        return { stav: 'chybi', commitu: 0, pridano: 0, ubrano: 0 };
      });
  }

  /** Záložní cesta k denním číslům: vypsat vlastní commity a spočítat
      je po dnech. Není to totéž co kalendář a volající to musí označit
      jinak, viz hlavička souboru. */
  function commityPoDnech(tok, repo, gh, odDne) {
    var mapa = {};
    var uspesnaStranka = false;
    function stranka(i) {
      if (i > COMMITY_STRAN) return Promise.resolve({ mapa: mapa, uplne: false, dostupne: uspesnaStranka });
      return dotaz('/repos/' + repo + '/commits?author=' + encodeURIComponent(gh) +
        '&since=' + odDne + 'T00:00:00Z&per_page=100&page=' + i, tok)
        .then(function (o) {
          if (!Array.isArray(o.data)) return { mapa: mapa, uplne: false, dostupne: uspesnaStranka };
          var d = o.data;
          uspesnaStranka = true;
          d.forEach(function (c) {
            var dd = '';
            if (c && c.commit && c.commit.author) dd = den(c.commit.author.date);
            if (dd) mapa[dd] = (mapa[dd] || 0) + 1;
          });
          return d.length === 100 ? stranka(i + 1) : { mapa: mapa, uplne: true, dostupne: true };
        })
        .catch(function () { return { mapa: mapa, uplne: false, dostupne: uspesnaStranka }; });
    }
    return stranka(1);
  }

  // ============================================================
  // DNY A MŘÍŽKA
  // ============================================================

  var DEN_MS = 86400000;

  function naDen(d) {
    return d.getUTCFullYear() + '-' + dvaMista(d.getUTCMonth() + 1) + '-' + dvaMista(d.getUTCDate());
  }

  function zDne(s) {
    var c = s.split('-');
    return Date.UTC(Number(c[0]), Number(c[1]) - 1, Number(c[2]));
  }

  // Console rebuild: exactly 365 days ending today. Both the request
  // and headline use this rolling window; the renderer offsets the
  // first weekday without inventing zero-valued leading days.
  function okno() {
    var dnes = new Date();
    var doDne = Date.UTC(dnes.getFullYear(), dnes.getMonth(), dnes.getDate());
    var zacatek = doDne - 364 * DEN_MS;
    return {
      od: naDen(new Date(zacatek)),
      odRoku: naDen(new Date(zacatek)),
      doDne: naDen(new Date(doDne)),
      dnu: 365
    };
  }

  /** Z mapy den => počet udělá souvislé pole od prvního dne okna po
      dnešek. Souvislé pole proto, že mřížka je mřížka: díra v datech
      je nula, ne posunutý sloupec. */
  function rada(mapa, o) {
    var ven = [];
    var t = zDne(o.od);
    for (var i = 0; i < o.dnu; i++) {
      ven.push(cislo(mapa[naDen(new Date(t + i * DEN_MS))], 9999));
    }
    return ven;
  }

  // ============================================================
  // IMPORT
  // ============================================================

  /** Celý import na jedno zavolání. hlas(veta) dostává průběh, aby
      obrazovka mohla říkat, co se zrovna děje; import trvá i deset
      vteřin a mlčící přístroj vypadá rozbitě.

      Vrací objekt pro db.github. Nic neukládá: uložení je věc modulu,
      který o data požádal, aby se dalo importovat i nanečisto. */
  function importuj(tok, hlas) {
    try { tok = zahaj(tok); } catch (e) { return Promise.reject(e); }
    var rec = function (veta) {
      hlidejRelaci(tok.relace);
      if (hlas) hlas(veta);
    };
    var o = okno();
    var vysledek = {
      verze: 1,
      kdy: dnesText(),
      gh: '',
      zdroj: '',
      od: o.od,
      dnu: o.dnu,
      pocty: [],
      celkem: 0,
      repaVidenych: 0,
      repa: [],
      jazyky: []
    };

    rec('Ptám se, komu token patří');
    return overUzivatele(tok).then(function (kdo) {
      vysledek.gh = kdo.gh;

      rec('Beru mřížku příspěvků');
      return kalendar(tok, o.odRoku, o.doDne).then(function (kal) {

        rec('Beru seznam repozitářů');
        return repozitare(tok).then(function (repa) {
          vysledek.repaVidenych = repa.length;

          // Jazyky za všechny viděné repozitáře, ne jen za ty se
          // statistikou: je to zadarmo, přišlo to v témž seznamu.
          var poJazyku = {};
          repa.forEach(function (r) {
            if (r.jazyk) poJazyku[r.jazyk] = (poJazyku[r.jazyk] || 0) + 1;
          });
          vysledek.jazyky = Object.keys(poJazyku).map(function (j) {
            return { jm: j, repu: poJazyku[j] };
          }).sort(function (a, b) { return b.repu - a.repu || (a.jm < b.jm ? -1 : 1); }).slice(0, 8);

          // Statistika jen u repozitářů, na kterých se v okně vůbec
          // pracovalo, a nejvýš u REPA_STATY nejčerstvějších. Ptát se
          // na repozitář, kam se rok nesáhlo, je dotaz za nic.
          var vybrane = repa.filter(function (r) { return !r.kdy || r.kdy >= o.od; })
            .slice(0, REPA_STATY);
          var odMs = zDne(o.od);

          return poRade(vybrane, function (r, i) {
            rec('Statistika ' + (i + 1) + ' z ' + vybrane.length);
            return repoStatistika(tok, r.repo, vysledek.gh, odMs)
              .then(function (s) {
                return {
                  repo: r.repo, jazyk: r.jazyk, soukromy: r.soukromy,
                  kdy: r.kdy, stav: s.stav,
                  commitu: s.commitu, pridano: s.pridano, ubrano: s.ubrano
                };
              });
          }).then(function (sStaty) {
            vysledek.repa = sStaty.filter(function (r) {
              return r.stav !== 'ok' || r.commitu > 0;
            }).sort(function (a, b) { return b.commitu - a.commitu; }).slice(0, 12);

            if (kal) {
              vysledek.zdroj = 'kalendar';
              vysledek.pocty = rada(kal.mapa, o);
              vysledek.celkem = kal.celkem;
              return vysledek;
            }

            // Kalendář nedosažitelný: mřížka se složí z commitů a
            // obrazovka to musí říct. Zdroj nese tuhle pravdu dál.
            rec('Na kalendář se nedosáhlo, počítám commity');
            var sVybranymi = vybrane.filter(function (r) {
              var s = null;
              sStaty.forEach(function (x) { if (x.repo === r.repo) s = x; });
              return s && s.stav !== 'chybi';
            });
            return poRade(sVybranymi, function (r) {
              return commityPoDnech(tok, r.repo, vysledek.gh, o.odRoku);
            }).then(function (mapy) {
              var spolu = {};
              if (vybrane.length && !mapy.some(function (m) { return m.dostupne; })) {
                throw chyba('Contribution data could not be loaded. Check GitHub access and retry.');
              }
              var neuplne = mapy.some(function (m) { return !m.uplne; }) || sVybranymi.length < vybrane.length;
              mapy.forEach(function (vysledekMapy) {
                var m = vysledekMapy.mapa;
                Object.keys(m).forEach(function (d) { spolu[d] = (spolu[d] || 0) + m[d]; });
              });
              vysledek.zdroj = 'commity';
              vysledek.neuplne = neuplne;
              vysledek.pocty = rada(spolu, o);
              if (neuplne) {
                vysledek.pocty = vysledek.pocty.map(function (n) { return n > 0 ? n : null; });
              }
              vysledek.celkem = vysledek.pocty.reduce(function (a, b) { return a + b; }, 0);
              return vysledek;
            });
          });
        });
      });
    }).then(function (vysledek) {
      hlidejRelaci(tok.relace);
      return vysledek;
    });
  }

  /** Sliby po jednom za sebou. Naráz by to bylo rychlejší, jenže
      třicet souběžných dotazů je přesně to, co GitHub počítá jako
      nápor, a rozdíl pár vteřin za to nestojí. */
  function poRade(pole, prace) {
    var ven = [];
    return pole.reduce(function (retez, kus, i) {
      return retez.then(function () {
        return prace(kus, i).then(function (v) { ven.push(v); });
      });
    }, Promise.resolve()).then(function () { return ven; });
  }

  window.Etalon.gh = {
    // session scope contains identity/epoch only, never a credential
    pripojRelaci: pripojRelaci, pripojPouzeMisto: pripojPouzeMisto,
    zachytRelaci: zachytRelaci, platiRelace: platiRelace,
    // trezor
    token: token, ucet: ucet, pripojen: pripojen, uloz: uloz, smaz: smaz,
    // síť
    kdoJsem: kdoJsem, importuj: importuj,
    // serverová kopie tokenu. doplnZServeru() je veřejná, protože
    // jinak by se nedala zavolat po přihlášení (start stránky ji sám
    // zavolá přes pripojRelaci) a nikdy neodmítne. syncStav() je stav
    // posledního pokusu, tedy 'neni', dokud migrace není nasazená.
    doplnZServeru: doplnZServeru, syncStav: syncStav,
    // pro čtečku importovaných dat v app.js
    text: text, repoText: repoText, cislo: cislo, den: den, okno: okno
  };
})();
