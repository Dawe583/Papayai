/* ============================================================
   Etalon, LAutomation. Čtyři moduly nad cizí pipeline:

     automation-leads     fronta firem k oslovení (jejich tabulka leads)
     automation-sends     co dnes odešlo proti dennímu stropu
     automation-accounts  která schránka odesílá a kdy chybovala
     automation-replies   co přišlo zpátky a čeká na oko

   Zdroj je Supabase projekt LAutomation
   (github.com/MaxHruby/LAuotomation, docs/27-vlna8.md, oddil 5).
   Spojeni se nikde nevyplnuje. spojeni() na radku 255 si ho bere z
   prihlasene relace, tedy z window.Etalon.ucet, kde po prihlaseni do
   Papayai zustavaji adresa projektu a token; stejne miste ma test
   spojeni v 50-system.js. Ani URL cizi databaze, ani anon klic se
   nikde nepise a D.nastaveni.lautomation je po slouceni mrtvy zapis,
   ktery nic neuklada a nic z nej necte. Bez relace vraci spojeni()
   null a ctyri obrazovky jsou po siti uplne tiche.
   Modely, o kterych tyhle obrazovky mluvi, nejsou cizi tabulky, ale
   nas vlastni li_* v databaze Papayai: ctou se z nich, zapisuje se do
   nich a schvaleni zpravy je rpc/li_approve_message. Poradi odesilani
   zustava u pomocnika LAutomation, tady se nespousti.

   Tabulky a sloupce, které modul očekává (z migrací LAutomation,
   supabase/VSE_NAJEDNOU.sql a KROK*.sql):

     leads    id, full_name, title, linkedin_url, xray_url,
              stage (NEW az CLOSED), company_id, created_at,
              opener_status (od KROK7), reply_needs_review
     companies id, name, segment, job_url        (signál: inzerát)
     actions  id, kind (invite, message, ...), day, dry_run, account, detail
     settings key/value, z toho daily_invite_limit a daily_message_limit
     jobs     id, status (pending = čekající fronta pomocníka)
     accounts schránky; jejich migrace v našem repozitáři NEJSOU, takže
              se sloupce jen zkoušejí (name, email, status, daily_limit,
              last_error, last_error_at) a co tam není, vypadne z dotazu

   Tabulka accounts je proto jediná, kterou modul čte na zkoušku, a
   nikdy přes select=*: cizí odesílací pipeline v ní skoro jistě drží
   přihlášení do LinkedInu a stahovat si cizí sušenky do paměti naší
   stránky kvůli jménu schránky není výměna, která by za to stála.
   Jméno stejně nese sloupec actions.account. Jak se to dělá, popisuje
   oddíl CIZÍ SCHÉMA níž.

   Každou z těch věcí umí modul i bez toho, že tam je: chybějící sloupec
   se projeví jako nula nebo jako prázdno, ne jako pád. Jediná chyba,
   která se říká nahlas, je 404: tabulka vůbec není, tedy připojil se
   někdo jinam, než kam chtěl.

   KLÍČE data-p. Leads, Sends a Replies sdílejí sadu bez předpony
   (lauChip, nacti, chybaBox, prazdno a spol.), Accounts má tutéž sadu
   s předponou acc. Není to rozmar: sloty se skládají do jedné globální
   sady přes všechny moduly (preview/build.py, funkce psane_sloty) a
   fragment 40-automation-accounts.html je psaný s předponou, protože
   jeho prázdný stav má vlastní, delší větu. Klíč se do zápisu píše
   VŽDYCKY literálem, ne složený z předpony a jména za běhu: sestavení
   psané sloty hledá vzorem nad zdrojem, klíč složený za běhu by v něm
   nebyl a ukázková čísla z fragmentu by zůstala v sestavené appce.

   Stavy načítání se DRŽÍ V MODULU, ne v datech. Cizí databáze patří
   do zálohy stejně málo jako token, takže tady žádné db.nastaveni
   nepřibývá. Odpovědi se pamatují minutu (CTENI_STOJI), aby každé
   překreslení obrazovky netahalo síť znovu.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  var deniedAccess = 'This signed-in account has no workspace access. Ask the owner to allow it or sign in with an allowed account.';
  var accessCache = null;
  function accessIdentity() {
    var u = window.Etalon.ucet;
    return u && u.adresa && u.token ? String(u.adresa() || '') + '|' + String(u.token() || '') : '';
  }
  var access = window.Etalon.liAccess = {
    message: deniedAccess,
    allowed: function () { return !!(accessCache && accessCache.key === accessIdentity() && accessCache.allowed); },
    check: function (force) {
      var u = window.Etalon.ucet, key = accessIdentity();
      if (!u || !u.token || !u.token()) return Promise.reject(new Error('Sign in to Papayai first.'));
      if (!force && accessCache && accessCache.key === key) return accessCache.promise;
      var cache = accessCache = {key:key,allowed:false,promise:null};
      cache.promise = window.fetch(u.adresa() + '/rest/v1/rpc/je_nas', {
        method:'POST',headers:{apikey:u.klic(),Authorization:'Bearer ' + u.token(),'Content-Type':'application/json'},body:'{}'
      }).then(function (r) {
        if (!r.ok) throw new Error('Could not verify workspace access (HTTP ' + r.status + ').');
        return r.json();
      }).then(function (member) {
        if (member !== true) throw new Error(deniedAccess);
        if (accessIdentity() !== key) throw new Error('Your session changed. Open the screen again.');
        cache.allowed = true;
        return true;
      });
      return cache.promise;
    },
    guard: function () { if (access.allowed()) return true; rekni(deniedAccess); return false; },
    draw: function (el, original, view) {
      if (access.allowed()) return original(el);
      var prefix = view === 'automation' ? 'aut' : view === 'automation-accounts' ? 'acc' : '';
      var chipKey = prefix ? prefix + 'ChipText' : 'lauChipText';
      var errorKey = prefix ? prefix + 'Chyba' : 'chyba';
      var boxKey = prefix ? prefix + 'ChybaBox' : 'chybaBox';
      var requestKey = accessIdentity();
      // HLAĎKA VLASTNICTVÍ MÁ PŘEDNOST, ALE NE SMÍ PŘEPSAT STAVOVÝ STROJ.
      // Dřív to psalo do štítku přímo (pis na chipKey) a stav čtení
      // zůstal, co byl, takže štítek a stav říkaly dvě různé věci. Teď
      // jde každý zápis přes stavCteni(), takže je všechny píše jedno
      // místo a nesoužijí si. "Access required" je pravdivější než
      // obecné "unavailable" (člověk ví, že účet není jeho), proto jde
      // se stavem unavailable a vlastním textem.
      stavCteni(el, 'loading', 'Checking access');
      ukaz(el,boxKey,true); pis(el,errorKey,'Checking workspace access...');
      ukaz(el,prefix ? prefix + 'Prazdno' : 'prazdno',false);
      if (view === 'automation') { ukaz(el,'autCisla',false); ukaz(el,'autVetaBox',false); ukaz(el,'autPilot',false); }
      access.check().then(function () {
        if (requestKey !== accessIdentity()) return;
        if (view === 'automation') ukaz(el,'autPilot',true);
        original(el);
      },function (error) {
        if (requestKey !== accessIdentity()) return;
        // Tady se nic nepřeskakuje: stav unavailable, text, hláška
        // ukázaná a tlačítko Retry, přesně jako u každé jiné chyby
        // čtení. Bez Retry by se uživatel nedostal zpět, když mu pak
        // administrátor doplní členství.
        stavCteni(el, 'unavailable', 'Access required');
        pis(el,errorKey,error.message);
        ukaz(el,boxKey,true);
        ukaz(el,prefix ? prefix + 'Prazdno' : 'prazdno',false);
        ukaz(el,prefix ? prefix + 'Nacti' : 'nacti',false);
        nabidniRetry(q(el,boxKey));
      });
    }
  };

  // ============================================================
  // BEZ REQUIRE. Sestaveni moduly jen slepi do jednoho skriptu
  // v prohlizeci, zadny zavadec tu neni. Mistni cteni li_* tabulek
  // proto zije primo v tomhle souboru (nacti*Lokalne niz), skladani
  // textu zprav patri pomocnikovi (zpravy/render.js v Node), ne sem.
  // Soubor 96-lautomation-local.js se nepouziva a do sestaveni
  // nepatri: jeho module.exports by cely skript v prohlizeci polozil.
  // ============================================================

  // ============================================================
  // PŘIPOJENÍ: Tři stavy - lokální, externí, žádné
  //
  // 27. srpna se sem vestavěla adresa cizího projektu a jeho publishable
  // klíč, aby se nemuselo nic vyplňovat. 30. srpna to jde ven a připojení
  // se vrací tam, kam patří, tedy do Settings (nastaveni.lautomation,
  // obsluha v moduly/50-system.js). Výchozí stav je PRÁZDNO, a prázdno
  // znamená Nepřipojeno.
  //
  // PROČ. Nešlo o bezpečnost klíče, publishable klíč do prohlížeče
  // patří a RLS na straně databáze platí dál. Šlo o to, co appka dělá
  // sama od sebe: čtyři obrazovky se od té chvíle ptaly cizího projektu
  // při KAŽDÉM překreslení, i u člověka, který o LAutomation nikdy
  // neslyšel. Změřeno na prázdném nastavení, čtyři obrazovky krát deset
  // překreslení: před opravou 9 dotazů ven (víc jich nebylo jen proto,
  // že je zdržela minutová paměť odpovědí), po opravě 0. Co to udělá
  // s branou, spočítal preview/sit.js: 340 otevření stránky za běh krát
  // až pět dotazů je až 1700 dotazů na cizí projekt, plus 50 hlášek
  // "net::ERR_CONNECTION_RESET" v konzoli tam, kde síť není. Ten soubor
  // zůstává, protože brána má měřit rozvržení a ne cizí data, ale
  // odchytávat teď nemá co: bez vyplněného Settings se modul nezeptá.
  //
  // Vestavěná adresa navíc říkala každému, kdo si otevře sestavený
  // index.html, kde leží cizí pipeline. Adresa v nastavení je Davidova
  // věc, adresa ve zdroji je věc kohokoli.
  //
  // CO SEM NEPATŘÍ A NIKDY NEPŘIBUDE. Service role klíč obchází RLS
  // úplně a s ním by kdokoli s tímhle souborem měl cizí databázi
  // celou, ke čtení i k zápisu. Stejně tak connection string
  // s heslem k Postgresu. Ani jedno appka nepotřebuje: čte se
  // výhradně RESTem přes PostgREST a výhradně GETem, viz dotaz() níž.
  // ============================================================

  // Rám se skládá až za moduly, takže se hledá při každém použití.
  function A() { return window.Etalon.app || null; }
  function rekni(text) { var a = A(); if (a) a.rekni(text); }
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // Sdílená hlídka adres z dat. Hledá se při použití jako rám, ne
  // jednou: pořadí modulů drží build.py podle jména souboru. Bez ní se
  // adresa do okna vůbec nepustí, což je správný stav, ne chyba.
  function ODK() { return window.Etalon.odkazy || null; }

  // ============================================================
  // NÁŘADÍ
  // ============================================================

  function q(el, klic) { return el ? el.querySelector('[data-p="' + klic + '"]') : null; }

  /** Zápis textu jen tehdy, když se opravdu liší. Kresli běží při každé
      změně dat a přepis DOM naslepo shazuje výběr pod prstem. */
  function pis(el, klic, text) {
    var x = q(el, klic);
    if (x && x.textContent !== text) x.textContent = text;
    return x;
  }

  function ukaz(el, klic, stav) {
    var x = q(el, klic);
    if (x) x.hidden = !stav;
    return x;
  }

  /** Obsah jen když se změnil, jinak by řádky znovu najížděly při každém
      překreslení, které spustí jakýkoliv zápis kdekoliv v appce. */
  function slozeni(x, kod) {
    if (!x || x.dataset.slozeno === kod) return x;
    x.innerHTML = kod;
    x.dataset.slozeno = kod;
    return x;
  }

  /** Text z cizí databáze jde do značek vždycky přes esc(): názvy firem
      a poznámky píše kdokoli na LinkedInu, ne my. */
  var esc = window.Etalon.esc;

  function radekHodnoty(k, v, tridaV) {
    return '<div class="row"><span class="k">' + esc(k) + '</span>' +
      '<span class="v' + (tridaV ? ' ' + tridaV : '') + '">' + esc(v) + '</span></div>';
  }

  function kratce(s, n) {
    s = String(s || '').trim();
    return s.length > n ? s.slice(0, n - 1).trimEnd() + '...' : s;
  }

  /** První velké písmeno pro segment. Segment je klíč jejich databáze
      (admin, obchod a podobně), ne naše slovo, tak se jen převede na
      tvar pro displej a nechá být. */
  function velke(s) {
    s = String(s || '');
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  }

  // ============================================================
  // SPOJENÍ A DOTAZY
  // ============================================================

  /** Připojení. Tři stavy:
  
        lokální data jsou dostupná   lokální režim, čte se z li_* tabulek
        v Settings obojí        externí LAutomation, čte se odtamtud
        cokoli jiného           null, tedy stav Nepřipojeno
  
      Prázdno i půlka připojení znamenají totéž a je to schválně: půlka
      se nemá odkud doplnit a doplňovat ji z vestavěného by byla past,
      člověk přepíše URL na jiný projekt, klíč nechá nevyplněný a appka
      by mu bez hlesnutí četla z projektu, o kterém si myslí, že ho
      opustil.
  
      null tady je závora na síť, ne jen jiný obrázek: každá ze čtyř
      kresli funkcí se ptá nejdřív spojeni() a při null nakreslí prázdný
      stav a VRÁTÍ SE, tedy neodešle ani jeden dotaz. Výchozí instalace
      je proto po síti úplně tichá. */
  function spojeni() {
    var u = window.Etalon.ucet;
    try {
      if (u && u.adresa && u.token && u.adresa() && u.token()) {
        return { lokalni: true, url: u.adresa(), key: u.token() };
      }
    } catch (e) { return null; }
    return null;
  }

  /** Jeden GET přes PostgREST. Neřeší, jestli je odpověď dobrá: vrací
      {status, json} a rozhodnout nechá volajícího, protože leads se ptá
      dvakrát (s vazbou na firmy a bez ní) a jen on ví, kdy je 400
      důvodem zkusit to znovu a kdy chybou. Síťová vada je výjimka
      hned, ta se opravovat nedá. */
  function dotaz(s, path) {
    // POJISTKY VRATENE Z MAINU. Větev automatizace-final tady měla jen
    // controller.abort() a Promise, který se při vypršeném čase nikdy
    // nesedlal: odpověď, která nepřijde, nechala obrazovku ve stavu
    // "načítám" navěky a tahová pojistka se nikdy nespuštěla. Tady
    // deadline opravdu odmítá, takže se kresli dojede a ukáže hlášku.
    // scope je generace z kontext(); odpověď, která dorazí po změně
    // identity nebo připojení, se zahazuje místo aby se nakreslila do
    // cizí fronty. Chyba se navíc normalizuje: text providera ani
    // zpráva výjimky se do UI nikdy nepropustí, do UI jde jen náš
    // rozlišený stav.
    var scope = s.scope || kontext(), controller = new AbortController(), timeout;
    var deadline = new Promise(function (resolve, reject) {
      timeout = setTimeout(function () { controller.abort(); reject({ sit: true }); }, 20000);
    });
    var request = Promise.resolve().then(function () {
      if (scope !== kontext()) throw { stale: true };
      return window.fetch(s.url + path, {
        method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer',
        headers: { apikey: s.apikey || s.key, Authorization: 'Bearer ' + s.key },
        signal: controller.signal, cache: 'no-store', redirect: 'error'
      });
    }).then(function (r) {
      return r.json().catch(function () { throw { status: r.status, invalid: true }; })
        .then(function (json) { return { status: r.status, json: json }; });
    });
    return Promise.race([request, deadline]).then(function (res) {
      clearTimeout(timeout);
      if (scope !== kontext()) throw { stale: true };
      return res;
    }, function (error) {
      clearTimeout(timeout);
      if (scope !== kontext()) throw { stale: true };
      throw { status: error && error.status, invalid: !!(error && error.invalid), sit: !(error && error.status) };
    });
  }

  /** Potvrzení dobré odpovědi. Pole nebo nic; nic je prázdno v jejich
      databázi, což je platný stav.

      VRÁCENO Z MAINU, a je to bezpečnostní věc, ne kosmetika. Větev
      automatizace-final měla hranici jen na >= 400, takže 304 (Not
      Modified, tělo žádné) i jakýkoli jiný stav mezi 200 a 400 prošly
      jako dobrá odpověď, a hned na to navázalo "nejsou data", čili
      člověk uviděl prázdnou frontu místo poruchy. Hranice je stejná
      jako v HTTP: úspěch je 2xx, všechno ostatní je chyba nebo nula,
      a ty dvě věci se nesmějí zaměnit. Proto i nečitelné tělo nese
      invalid, podle kterého vetaChyby() řekne "nečitelné", a ne
      "server vrací data". */
  function pole(res) {
    if (!res || res.status < 200 || res.status >= 300) throw { status: res && res.status };
    if (!Array.isArray(res.json)) throw { status: res.status, invalid: true };
    return res.json;
  }

  /** Totez, ale pro dotazy, ktere filtruji, a to je vsechno, co sem
      chodi: day, dry_run, status, key, opener_status. Chybejici sloupec
      tu neni nula, je to chyba, a je to presne ta chyba, kterou haze
      ctiTabulku().

      VRACENO Z MAINU. Vetev automatizace-final tady vratila [] na
      400/42703, cili "jejich schema je starsi" se prelozilo na "dnes
      nic neodeslo" a "ve fronte nic neni". Jenze 42703 v techto
      dotazech znamena skoro vzdy sloupec ve filtru, a to je pojistka 1
      v ctiTabulku(): takovy sloupec se zahodit nesmi, protoze by se
      dotaz tise zmenil a clovek by dostal jina data, nez si myslel,
      ze si vybira. zkus() neumi dotaz prepsat a poslat ho znovu,
      takze tady nula neni dostupna vubec: 42703 leti pres pole() jako
      chyba az do oznamChybu(). 400 jinou pricinou pada v pole() stejne
      jako predtim, takze se na te hranici nic nemeni. */
  function zkus(s, path) {
    return dotaz(s, path).then(pole);
  }

  /** Generace současného kontextu čtení. Všechno, co může odpověď ze
      sítě zrušit, tady zvedá číslo: přihlášený účet, epochu relace,
      adresu projektu a to, jestli v místním modelu jsou data. Kresli si
      číslo před dotazem a před zápisem výsledku se zeptá, jestli se
      mezitím nezměnilo. Bez toho se odpověď cizího projektu mohla
      nakreslit do relace, která už skončila, nebo do fronty, která
      mezitím patřila jinému účtu. Tohle je pojistka z mainu, větev
      automatizace-final ji neměla.

      Identita žije jen v paměti, nikdy v DOM, logu ani úložišti. */
  var identitaCteni = null, generaceCteni = 0;
  function kontext() {
    var u = window.Etalon.ucet, who = u && u.kdo ? u.kdo() : null;
    var s = spojeni();
    var fields = [who && who.uid || '', u && u.epoch ? u.epoch() : 0,
      s ? s.url : '', s ? s.key : '', !!(D.db && D.db.li_leads && D.db.li_leads.length)];
    if (!identitaCteni || fields.some(function (value, index) { return value !== identitaCteni[index]; })) {
      identitaCteni = fields;
      generaceCteni++;
    }
    return generaceCteni;
  }

  /** Změnila se relace nebo připojení: ven se z paměti a z obrazovek.
      Na obrazovce zůstat nesmí, protože to jsou cizí jména, firmy a
      koncepty, a po odhlášení patří minulému účtu, ne tomu, kdo se
      právě přihlásil. Tahové číslo se posune, aby doběhnuvší odpověď
      nemohla nic znovu nakreslit. Tohle je pojistka z mainu. */
  var cteneObrazovky = [], posledniKontext = kontext();
  function zrusSoukromeCteni() {
    var ted = kontext();
    if (ted === posledniKontext) return;
    posledniKontext = ted;
    zapomen('');
    tepPamet = null;
    posledniTep = null;
    posledniLeady = []; posledniPosilani = null; posledniUcty = null;
    posledniOdpovedi = null; otevrenyEditor = null;
    cteneObrazovky.forEach(function (el) {
      el.dataset.tah = String((Number(el.dataset.tah) || 0) + 1);
      ['seznam', 'filtry', 'filtryStav', 'otStavy', 'otPosledni', 'otDnes', 'otFronta',
        'nStrop', 'nPoslane', 'nCeka', 'accSeznam', 'accOtStrop', 'accOtPosledni',
        'accNUctu', 'accNDnes', 'accNChyb', 'repSeznam', 'repOtOpener', 'repOtCesta',
        'repNCeka', 'repNOdpoved', 'repNKoncept', 'mujSeznam', 'mujFronta', 'mujUcty',
        'mujOdpovedi', 'mujKontrolaPocet', 'sendBudik', 'sendBudikPod', 'sendTyden',
        'accLegenda'].forEach(function (key) {
          var node = q(el, key);
          if (node) { node.textContent = ''; node.innerHTML = ''; delete node.dataset.slozeno; delete node.dataset.sig; }
        });
      ukaz(el, 'prazdno', false); ukaz(el, 'accPrazdno', false);
      ukaz(el, 'nacti', false); ukaz(el, 'accNacti', false);
      uklidChybu(el);
      // VRÁCENO Z MAINU. Kdo se právě přihlásil, nesmí vidět štítek
      // "Connected" po dědovi, a nesmí si myslet, že čte něco, co už
      // neplatí. Proto stav čtení, ne jen vymazání řádků.
      stavCteni(el, 'unavailable');
    });
  }
  function zacniCteni(el) {
    zrusSoukromeCteni();
    if (cteneObrazovky.indexOf(el) < 0) cteneObrazovky.push(el);
    return kontext();
  }

  /** Paměť pro odpovědi. Klíč nese adresu projektu I anon klíč, protože
      dva lidé můžou mít v jednom přístroji za sebou různá připojení a
      nesmějí si číst jedno druhá; a protože opravený klíč nad touž
      adresou musí paměť minout, viz odstavec o nezdarech níž.

      NEZDAR SE PAMATUJE STEJNĚ DLOUHO JAKO ODPOVĚĎ, a je to oprava
      z 30. srpna. Do té chvíle se při chybě záznam mazal, takže se
      každé překreslení obrazovky ptalo znovu. Překreslení přitom
      spouští JAKÝKOLIV zápis do dat kdekoli v appce (D.pri v app.js),
      takže odpojený projekt nebo špatný klíč znamenal jeden dotaz ven
      za každé ťuknutí. Změřeno na Leads nad projektem, který odpovídá
      401: deset překreslení znamenalo 10 dotazů a 10 hlášek v konzoli,
      po opravě 1 dotaz, tedy tolik, kolik dovolí CTENI_STOJI.

      Zkusit to znovu dřív jde dvěma cestami a obě jsou rozhodnutí
      člověka, ne vedlejší účinek kreslení: opravit připojení v Settings
      (jiný klíč paměti, a při vyprázdnění navíc zapomen() dole) nebo
      počkat minutu. */
  var CTENI_STOJI = 60000;
  var cteno = {};

  function cti(zdroj, klic, nacitej) {
    // POJISTKA VRATENA Z MAINU. Generace kontextu jde do klíče paměti
    // i dovnitř načítání, takže odpověď, která doběhne po změně
    // identity, se neuloží do cizího slotu a nevrátí se kresli, který
    // na ni už nečeká. Místo toho vyjde {stale:true} a ten se v kresli
    // pozná podle stejné kontroly kontextu a vůbec se nekreslí.
    var scope = kontext();
    if (zdroj.lokalni) return Promise.resolve().then(function () { return nacitej(Object.assign({}, zdroj, { scope: scope })); });
    var plnyKlic = scope + '|' + zdroj.url + '|' + zdroj.key + '|' + klic;
    var c = cteno[plnyKlic];
    var ted = Date.now();
    if (c && ted - c.kdy < CTENI_STOJI) return c.slib;
    c = cteno[plnyKlic] = { kdy: ted, slib: null, url: zdroj.url };
    c.slib = nacitej(Object.assign({}, zdroj, { scope: scope })).then(function (v) {
      if (scope !== kontext()) throw { stale: true };
      c.kdy = Date.now();
      return v;
    }, function (e) {
      c.kdy = Date.now();
      throw e;
    });
    return c.slib;
  }

  /** VRÁCENO Z MAINU. Stav čtení, ne stav obrazovky: 'ready' znamená,
      že se podařilo přečíst, 'loading' že se čte, 'unavailable' nebo
      'error' že ne. Bez toho nešlo poznat, jestli prázdná fronta znamená
      "je opravdu prázdná" nebo "nešlo se zeptat", a to je právě ten
      rozdíl, o kterém jde. Slot lauChipText se přitom píše jedním
      místem, protože štítek connection hlásí obě obrazovky.

      TRETI PARAMETR JE PRO HLÍDKU VLASTNICTVÍ. access.draw() nesmí
      psát do štítku přímo, protože by pak štítek a stav říkaly dvě
      různé věci. "Access required" je pravdivější než obecné
      "unavailable" (člověk ví, že účet není jeho), takže jde stejnou
      cestou, jen s vlastním textem a s vlastním stavem unavailable. */
  function stavCteni(el, stav, text) {
    el.dataset.readStatus = stav;
    var popis = text || (stav === 'ready' ? 'Connected' : stav === 'loading' ? 'Loading' : 'Read unavailable');
    pis(el, 'lauChipText', popis); pis(el, 'accChipText', popis);
    ['lauChip', 'accChip'].forEach(function (key) {
      var node = q(el, key);
      if (node) { node.classList.toggle('uspech', stav === 'ready'); node.classList.toggle('varovani', stav !== 'ready'); }
    });
  }

  /** VRÁCENO Z MAINU. Tlačítko "Retry read" v hlášce. Chyba se sama
      neopakuje, protože paměť drží nezdár celou minutu a člověk by
      čekal marně; opravit připojení a říct "zkus to znovu" musí on.
      Tlačítko nejde odesílat nic, jen překreslit, a to pokaždé jen
      jednou, aby dvě rychlé kliknutí nevrhla dva dotazy ven. */
  function nabidniRetry(box) {
    if (!box || box.querySelector('[data-akce="lauRetry"]')) return;
    var button = document.createElement('button');
    button.type = 'button'; button.className = 'q-btn tichy';
    button.dataset.akce = 'lauRetry'; button.textContent = 'Retry read';
    box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite');
    box.appendChild(button);
  }

  function zapomen(url) {
    Object.keys(cteno).forEach(function (k) {
      if (!url || k.indexOf(url + '|') === 0) delete cteno[k];
    });
  }

  /** Věta o chybě. Jedna funkce pro oba moduly, aby se stejná porucha
      nehlásila dvěma způsoby. */
  function vetaChyby(e) {
    // unavailable a invalid jsou větě z mainu: unavailable znamená, že se
    // vůbec neptalo (nikdo není přihlášený), invalid že se ptalo a
    // odpověď se nedala přečíst. Bez nich by obě spadly do jedné
    // hlášky "nečitelné", a člověk by hledal chybu ve síti místo
    // přihlášení.
    if (e && e.unavailable) return 'Sign in before reading this queue.';
    if (e && e.invalid) return 'The project returned an unreadable response.';
    if (e && e.odpojeno) return 'Local rules on. The queue lives in Leads.';
    if (e && e.sit) return 'Cannot reach the project. Check the URL and the network.';
    var s = e && e.status;
    if (s === 404) return 'Table not found in the project';
    if (s === 401 || s === 403) return 'Your session was rejected. Sign in again.';
    if (s) return 'The project answered ' + s + '.';
    return 'The answer from the project was unreadable.';
  }

  function oznamChybu(el, e) {
    var veta = vetaChyby(e);
    var box = q(el, 'chybaBox');
    if (box) {
      box.classList.remove('uspech', 'varovani');
      box.classList.add('pozor');
      box.hidden = false;
    }
    pis(el, 'chyba', veta);
    stavCteni(el, 'error'); ukaz(el, 'prazdno', false);
    nabidniRetry(box);
    rekni(veta);
  }

  function uklidChybu(el) {
    var box = q(el, 'chybaBox');
    if (box) box.hidden = true;
    pis(el, 'chyba', '');
  }

  /** Štítek spojení v hlavě obrazovky. Barva tu něco znamená: zelená
      je připojeno, žlutá není. Slovo uvnitř říká totéž bez barvy. */
  function kresliChip(el, pripojeno) {
    var c = q(el, 'lauChip');
    if (c) {
      c.classList.toggle('uspech', pripojeno);
      c.classList.toggle('varovani', !pripojeno);
    }
    pis(el, 'lauChipText', pripojeno ? 'Connected' : 'Local rules on');
  }

  /** Prázdný stav. Bez spojení vede ven tlačítko do Settings; se
      spojením je prázdno zprávou o jejich frontě, ne pokynem. Druh
      říká, o kterou frontu jde, protože prázdno u Sends znamená něco
      jiného než prázdno u Leads a u Replies zas něco třetího: tam
      neznamená "nic nepřišlo", ale "v jejich leads není ani řádek".
      Fronta bez čekající odpovědi prázdno není, viz kresliOdpovedi. */
  var PRAZDNO = {
    sends: ['Nothing sent today',
      'The actions table has nothing for today against the caps.'],
    replies: ['No leads yet',
      'The leads table is empty, so nothing can come back yet.'],
    leads: ['No leads yet',
      'The queue is empty. The weekly hunt fills it.']
  };

  function kresliPrazdno(el, pripojeno, druh) {
    if (pripojeno) {
      var v = PRAZDNO[druh] || PRAZDNO.leads;
      pis(el, 'prazdnoNadpis', v[0]);
      pis(el, 'prazdnoVeta', v[1]);
    } else {
      pis(el, 'prazdnoNadpis', 'Sign in to Papayai');
      pis(el, 'prazdnoVeta',
          'Your Papayai account connects the automation database.');
    }
    ukaz(el, 'prazdnoTlacitko', !pripojeno);
    // DVĚ KRESBY, JEDEN STAV VIDĚT. Zásuvka s odpojeným kabelem mluví
    // o NEPŘIPOJENO a jakmile spojení stojí, lže: fronta je prostě
    // prázdná. Druhá kresba je q-prazdno-kresba (Kokonut UI, dvanáct
    // sinusových cest v --ink 0,08), která neříká nic než "tady nic
    // není". Dvě kresby naráz by byly dva výklady jednoho stavu
    // (vkus H4), proto se přepínají a nikdy nestojí obě.
    ukaz(el, 'prazdnoIllustration', !pripojeno);
    ukaz(el, 'prazdnoKresba', pripojeno);
    ukaz(el, 'prazdno', true);
  }

  function schovejStavy(el) {
    ukaz(el, 'prazdno', false);
    ukaz(el, 'nacti', false);
    uklidChybu(el);
  }

  /** Otevření LAutomation appky. Adresa se vezme z nastavení a doplní
      /app, takže člověk dostane tu stranu pipeline, kde se odklepávají
      dávky, ne jen API. */
  function otevriApp(spojeniObjekt) {
    if (!spojeniObjekt || spojeniObjekt.lokalni) {
      rekni('Answering happens in Replies, sending runs on the home computer.');
      return;
    }
    // Adresa se smí otevřít jen jako http nebo https. Bez téhle kontroly
    // tady prošlo javascript: i data:, protože new URL() takovou adresu
    // nerozpozná jako chybu a hostname je u ní prázdný, takže hlídka
    // .supabase.co pod ní projde a okno otevře skript místo aplikace.
    // Schéma má jedno místo, sdílenou hlídku adres (01-guard-odkazu.js),
    // která se ptá přes new URL, protože se z ní bere i hostname a ve
    // dvou místech by se ty kontroly mohly rozejít. Adresa se do okna
    // pustí v původním znění, jen s doplněnou cestou /app.
    var host = ODK() ? ODK().host(spojeniObjekt.url) : '';
    if (!host) {
      rekni('This is not a web address, so nothing opens.');
      return;
    }
    // URL databáze není adresa aplikace. /app na Supabase končí 404.
    if (/\.supabase\.co$/i.test(host)) {
      rekni('This is the database connection. Replies are triaged in Replies.');
      return;
    }
    window.open(spojeniObjekt.url + '/app', '_blank', 'noopener');
  }

  // ============================================================
  // LEADS
  //
  // Fronta firem. Řádek nese název firmy, pod ní kdo ji má být
  // osloven a signál, kvůli kterému ve frontě je; stav cesty nese
  // štítek vpravo. Řádek vede na adresu firmy (jejich inzerát), když
  // nějaká je, jinak stojí jako text.
  // ============================================================

  var STAVY = [
    { id: 'NEW', jm: 'New' },
    { id: 'INVITED', jm: 'Invited' },
    { id: 'ACCEPTED', jm: 'Accepted' },
    { id: 'MSG1', jm: 'Message 1' },
    { id: 'MSG2', jm: 'Message 2' },
    { id: 'MSG3', jm: 'Message 3' },
    { id: 'REPLIED', jm: 'Replied' },
    { id: 'CLOSED', jm: 'Closed' }
  ];

  function stavJmeno(id) {
    for (var i = 0; i < STAVY.length; i++) {
      if (STAVY[i].id === id) return STAVY[i].jm;
    }
    return String(id || '');
  }

  /** Leady s vazbou na firmu. PostgREST umí vložit firmu podle cizího
      klíče, jenže ta vazba nemusí být vidět (RLS jejich projektu, nebo
      starší schéma), takže na 400 zkusí modul totéž bez firmy a řádky
      pak stojí jen na tom, co lead sám nese. */
  function nactiLeadyLokalne(s) {
    s = D;
    const mapaFirem = {};
    (s.db.li_companies || []).forEach(function (f) {
      if (f && f.id) mapaFirem[f.id] = f;
    });
    return Promise.resolve(
      (s.db.li_leads || [])
        .filter(function (l) { return l && l.id; })
        .map(function (l) {
          const firma = l.company_id ? mapaFirem[l.company_id] : null;
          return {
            id: l.id,
            full_name: l.full_name || '',
            title: l.title || '',
            stage: l.stage || 'NEW',
            linkedin_url: l.linkedin_url || '',
            xray_url: l.xray_url || '',
            created_at: l.created_at || '',
            company_id: l.company_id || '',
            company: firma ? {
              name: firma.name || '',
              segment: firma.segment || '',
              job_url: firma.job_url || '',
              job_title: firma.job_title || '',
              excluded: typeof firma.excluded === 'boolean' ? firma.excluded : null,
              excluded_why: typeof firma.excluded_why === 'string' ? firma.excluded_why : ''
            } : null
          };
        })
        .sort(function (a, b) { return (b.id || 0) - (a.id || 0); })
        .slice(0, 50)
    );
  }

  function nactiLeady(s) {
    if (s && s.lokalni) return nactiLeadyLokalne(s);
    var vyber = encodeURIComponent('id,full_name,title,stage,linkedin_url,xray_url,created_at');
    var sFirmou = '/rest/v1/leads?select=' + vyber +
      encodeURIComponent(',company:companies(name,segment,job_url,job_title)') +
      '&order=id.desc&limit=50';
    var bezFirmy = '/rest/v1/leads?select=' + vyber +
      '&order=id.desc&limit=50';
    return dotaz(s, sFirmou).then(function (res) {
      if (res.status === 400) return dotaz(s, bezFirmy).then(pole);
      return pole(res);
    });
  }

  function radekLeada(x) {
    var firma = (x.company && typeof x.company === 'object') ? x.company : null;
    var nazev = (firma && firma.name) || x.full_name || 'Unnamed';
    var pod = [];
    if (x.full_name && firma && firma.name) pod.push(x.full_name);
    if (firma && firma.segment) pod.push(velke(firma.segment));
    // Signál, kvůli kterému lead ve frontě je: jejich inzerát. Když
    // není titulek, poslouží aspoň adresa inzerátu bez protokolu.
    if (firma && firma.job_title) pod.push(kratce(firma.job_title, 42));
    else if (firma && firma.job_url) {
      pod.push(kratce(String(firma.job_url).replace(/^https?:\/\//i, ''), 42));
    } else if (x.title) pod.push(kratce(x.title, 42));

    // Řádek vede na adresu firmy, jinak na LinkedIn, jinak stojí jako
    // text. Odkaz se píše jen pro http(s), cizí databáze nemá právo
    // do obrazovky vkládat jiné schéma.
    var odk = ODK();
    var adresa = odk ? odk.odkaz((firma && firma.job_url) || x.linkedin_url || x.xray_url || '') : '';
    var atributy = adresa
      ? '<a class="q-polozka klik" href="' + esc(adresa) + '"' +
        ' target="_blank" rel="noopener noreferrer">'
      : '<div class="q-polozka">';
    var zavrit = adresa ? '</a>' : '</div>';

    return atributy +
      '<span class="telo">' +
      '<span class="jmeno">' + esc(nazev) + '</span>' +
      (pod.length ? '<span class="druhy">' + esc(pod.join(', ')) + '</span>' : '') +
      '</span>' +
      '<span class="akce"><span class="q-chip mala">' + esc(stavJmeno(x.stage)) + '</span></span>' +
      zavrit;
  }

  function vykresliLeady(el, leady) {
    leady = Array.isArray(leady) ? leady : [];

    // Filtr podle stavu. Poloha přepínače je poloha ruky, ne rozhodnutí,
    // takže žije na prvku obrazovky a neukládá se.
    var filtr = el.dataset.filtr || '';
    var pritomne = {};
    leady.forEach(function (x) { if (x && x.stage) pritomne[x.stage] = true; });
    var volby = [{ id: '', jm: 'All' }].concat(STAVY.filter(function (s) {
      return pritomne[s.id];
    }));
    var ma = volby.some(function (v) { return v.id === filtr; });
    if (!ma) filtr = '';
    el.dataset.filtr = filtr;

    // ŠTÍTKY MÍSTO POPISKŮ S TEČKOU (q-filtry, knihovna.css:4105).
    // Štítek nese slovo I počet: kratší seznam pod zapnutým filtrem se
    // jinak nedá odlišit od kratší fronty. Počet u volby All je celá
    // fronta, u ostatních počet leadů v tom stavu, a obojí se počítá
    // z týchž dat, ze kterých se skládá seznam pod tím.
    var pocty = {};
    leady.forEach(function (x) {
      if (x && x.stage) pocty[x.stage] = (pocty[x.stage] || 0) + 1;
    });
    slozeni(q(el, 'filtry'), volby.map(function (v) {
      var n = v.id ? (pocty[v.id] || 0) : leady.length;
      var zap = v.id === filtr;
      return '<button class="q-chip klik' + (zap ? ' akcent' : '') + '" type="button"' +
        ' data-akce="filtr" data-id="' + esc(v.id) + '"' +
        ' aria-pressed="' + (zap ? 'true' : 'false') + '">' +
        (zap ? '<i class="tecka"></i>' : '') +
        esc(v.jm) + ' ' + esc(D.cislo(n)) + '</button>';
    }).join(''));

    var viditelne = filtr
      ? leady.filter(function (x) { return x && x.stage === filtr; })
      : leady;
    slozeni(q(el, 'seznam'), viditelne.map(radekLeada).join(''));
    // Kolik z kolika je vidět. Živá oblast, tedy jediné místo, odkud se
    // odečítač o zúžení seznamu dozví; při vypnutém filtru se neříká
    // "19 z 19", to je počítání nad nezúženým seznamem.
    var jmenoFiltru = '';
    volby.forEach(function (v) { if (v.id === filtr) jmenoFiltru = v.jm; });
    pis(el, 'filtryStav', filtr
      ? ('Showing ' + D.cislo(viditelne.length) + ' of ' +
         D.cislo(leady.length) + ', stage ' + jmenoFiltru + '.')
      : ('Showing all ' + D.kusy(leady.length, 'lead') + '.'));
    ukaz(el, 'filtryBlok', true);

    // BOK: počty podle stavu, vždycky v pevném pořadí jejich cesty,
    // ať se sloupec nerozhazuje podle toho, co zrovna vyrostlo.
    var pocty = {};
    leady.forEach(function (x) {
      if (x && x.stage) pocty[x.stage] = (pocty[x.stage] || 0) + 1;
    });
    var radky = STAVY.filter(function (s) { return pocty[s.id]; })
      .map(function (s) {
        return radekHodnoty(s.jm, String(pocty[s.id]), 'tab');
      }).join('');
    slozeni(q(el, 'otStavy'), radky ||
      '<div class="pod">Nothing to count yet.</div>');

    // BOK: poslední přidané. Seznam už jde nejnovější první, tak stačí
    // vzít hlavu a napsat ke každému den, kdy vešel.
    var posledni = leady.slice(0, 4).map(function (x) {
      var firma = (x.company && typeof x.company === 'object') ? x.company : null;
      var nazev = (firma && firma.name) || x.full_name || 'Unnamed';
      var kdy = x.created_at ? D.datumKratce(String(x.created_at).slice(0, 10)) : '';
      return radekHodnoty(nazev, kdy || 'just now', 'tab');
    }).join('');
    slozeni(q(el, 'otPosledni'), posledni ||
      '<div class="pod">Nothing added yet.</div>');
  }

  function kresliLeady(el) {
    // VRÁCENO Z MAINU. Bez _lauRedraw nemá tlačítko "Zkus znovu" co
    // překreslit: retry volá jen el._lauRedraw(el) a cache paměti,
    // takže bez téhle vazby by tlačítko udělalo jedině zapomen('')
    // a obrazovka by zůstala ve stejném stavu. Překreslení tady není
    // opakování téhož: obrazovka čte místní model, který se mezitím
    // synchronizuje obchodní vrstvou, takže vezme čerstvá data.
    el._lauRedraw = kresliLeady;
    // Pořadník: kresli() běží při každé změně dat, odpověď ze sítě jde
    // asynchronně. Stará odpověď starého kola se nesmí dostat na
    // obrazovku přes novější kolo, takže si každé kolo vytiskne své číslo
    // a výsledek se použije jen tehdy, když číslo stále sedí.
    var tah = String((parseInt(el.dataset.tah, 10) || 0) + 1);
    // scope je druhá pojistka vedle tahu, vrácena z mainu: tah hlídá
    // překreslení téhle obrazovky, scope změnu identity nebo
    // připojení. Když se někdo přihlásí nebo odhlásí uprostřed čtení,
    // staré kolo nesmí malovat do nové relace.
    var scope = zacniCteni(el);
    el.dataset.tah = tah;

    var s = spojeni();
    // VRÁCENO Z MAINU. Štínek musí říct, že se teď čte, ne jen že jsme
    // připojení. Bez toho je "Connected" pravda o minulém kole, která
    // po odpojení visí dál a člověk si myslí, že fronta čte.
    stavCteni(el, s ? 'loading' : 'unavailable');
    kresliChip(el, !!s);
    // Místní sekce se kreslí vždycky a hned: místní model je
    // synchronní, takže na síť nečeká v žádné větvi níž.
    kresliMujSeznam(el);

    if (!s) {
      slozeni(q(el, 'filtry'), '');
      pis(el, 'filtryStav', '');
      slozeni(q(el, 'seznam'), '');
      slozeni(q(el, 'otStavy'), '');
      slozeni(q(el, 'otPosledni'), '');
      ukaz(el, 'filtryBlok', false);
      ukaz(el, 'nacti', false);
      uklidChybu(el);
      kresliPrazdno(el, false, 'leads');
      return;
    }

    if (!posledniLeady.length) ukaz(el, 'nacti', true);
    ukaz(el, 'prazdno', false);
    uklidChybu(el);

    cti(s, 'leady', nactiLeady).then(function (leady) {
      if (el.dataset.tah !== tah || scope !== kontext()) return;
      // VRÁCENO Z MAINU. Odpověď přišla, čtení je hotové. Bez toho
      // štítek zůstane viset na "Loading" navěky a nikdo nepozná, že
      // už se data číst dají.
      stavCteni(el, 'ready');
      ukaz(el, 'nacti', false);
      if (!posledniLeady.length) {
        slozeni(q(el, 'filtry'), '');
        pis(el, 'filtryStav', '');
        slozeni(q(el, 'seznam'), '');
        ukaz(el, 'filtryBlok', false);
        kresliPrazdno(el, true, 'leads');
        return;
      }
      ukaz(el, 'prazdno', false);

      vykresliLeady(el, posledniLeady);
    }, function (e) {
      if (el.dataset.tah !== tah || scope !== kontext()) return;
      ukaz(el, 'nacti', false);
      oznamChybu(el, e);
    });
  }

  // Poslední známá odpověď, v paměti modulu. Díky ní se při každém
  // překreslení obrazovky nekreslí kostra znovu, jen když se čte poprvé.
  var posledniLeady = [];

  O['automation-leads'] = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var t = e.target.closest('[data-akce]');
        if (!t) return;
        var akce = t.dataset.akce;

        if (akce === 'filtr') {
          if (t.dataset.id === (el.dataset.filtr || '')) return;
          el.dataset.filtr = t.dataset.id;
          Z.cvak('tik');
          if (posledniLeady.length) vykresliLeady(el, posledniLeady);
          return;
        }

        if (akce === 'app') {
          otevriApp(spojeni());
        }

        if (obsluzMistni(el, t)) return;
      });
    },

    kresli: kresliLeady
  };

  // ============================================================
  // SENDS
  //
  // Co dnes odešlo. Jejich databáze to ví nejlépe: akce se zapisují
  // do actions (den, druh, účet, zkouškovost) a stropy leží v settings,
  // takže se počítají tamtéž a tady se jen čtou. Čekající schválení
  // jsou leady s openerem ve stavu draft; ten sloupec přibyl jejich
  // krokem 7, takže když chybí, otázka jde přes reply_needs_review
  // a nejhorší odpověď je nula, ne pád.
  // ============================================================

  var DRUHY = {
    invite: 'Invite', message: 'Message', reply: 'Reply logged',
    check: 'Check', skip: 'Skipped', resolve: 'Resolved'
  };

  var LIMITY_VYCHOZI = { invite: 15, message: 30 };

  // Čtrnáct dnů, tedy dva celé týdny: kratší okno by nešlo přečíst jako
  // rytmus a delší se na 402 nevejde (rozteč kostičky je 14 bodů, tedy
  // 14 dnů dá 193 bodů z 290 obsahových).
  var DNU_KOSTKY = 14;

  /** Akce po dnech, čtrnáct sloupců od nejstaršího po dnešek.

      DEN, KTERÝ V ODPOVĚDI NENÍ, JE NULA, ne díra: prázdný sloupec
      s drážkou říká "tenhle den se neposílalo", kdežto vynechaný sloupec
      by dva týdny zkrátil a rytmus by lhal. Pořadí se skládá tady, ne
      z odpovědi, přesně proto.

      Den se ořezává na prvních deset znaků: sloupec actions.day je
      v jejich schématu date, ale PostgREST ho podle nastavení projektu
      vrací i jako celé razítko. Táž závora jako u radekAkce(). */
  function poDnech(radky) {
    var pocty = {};
    (radky || []).forEach(function (r) {
      var d = r && r.day ? String(r.day).slice(0, 10) : '';
      if (d) pocty[d] = (pocty[d] || 0) + 1;
    });
    var out = [];
    for (var i = DNU_KOSTKY - 1; i >= 0; i--) {
      var datum = new Date(D.dnes().getTime() - i * 24 * 3600 * 1000);
      var klic = D.den(datum);
      out.push({ jmeno: D.DNY_2[datum.getDay()], hodnota: pocty[klic] || 0 });
    }
    return out;
  }

  /** Mistni Sends: fronta a koncepty ze synchronizovanych li_jobs
      a li_leads, dnesek a krome toho primo z vlastniho projektu
      (li_actions a li_settings se skladem nevozi). Bez relace jsou
      akce a limity prazdne a plati vychozi stropy: obrazovka pak
      rika pravdu o fronte, ne o dnecku. */
  function nactiPosilaniLokalne() {
    var db = liDb();
    var den = D.den(D.dnes());
    var odKdy = D.den(new Date(D.dnes().getTime() - (DNU_KOSTKY - 1) * 24 * 3600 * 1000));
    var ulohy = liArr('li_jobs');
    var lide = liArr('li_leads');
    var fronta = 0, cekaNa = 0;
    ulohy.forEach(function (j) {
      if (j && j.status === 'pending') fronta++;
    });
    lide.forEach(function (l) {
      if (l && l.opener_status === 'draft') cekaNa++;
    });
    return Promise.all([
      dotazVlastni('/rest/v1/li_actions?select=id,kind,day,dry_run,account,detail' +
        '&day=eq.' + den + '&dry_run=eq.false&order=id.desc&limit=50'),
      dotazVlastni('/rest/v1/li_settings?select=key,value' +
        '&key=in.(daily_invite_limit,daily_message_limit)'),
      dotazVlastni('/rest/v1/li_actions?select=day&day=gte.' + odKdy +
        '&dry_run=eq.false&order=day.asc&limit=2000')
    ]).then(function (v) {
      var limityDnes = {};
      v[1].forEach(function (r) {
        if (r && r.key) {
          var n = Number(r.value);
          if (isFinite(n) && n > 0) limityDnes[r.key] = Math.round(n);
        }
      });
      var pozvanky = 0, zpravy = 0;
      v[0].forEach(function (a) {
        if (!a) return;
        if (a.kind === 'invite') pozvanky++;
        if (a.kind === 'message') zpravy++;
      });
      return {
        akce: v[0],
        pozvanky: pozvanky,
        zpravy: zpravy,
        // VRACENO Z MAINU. Vymysleny strop je stejna chyba jako prazdna
        // fronta. Kdyz nastaveni v li_settings neni, strop se neuhne
        // vymyslenymi 15 a 30, ale je nula, coz obrazovka umi kreslit.
        stropPozvanky: limityDnes.daily_invite_limit || 0,
        stropZpravy: limityDnes.daily_message_limit || 0,
        cekaNa: cekaNa,
        fronta: fronta,
        dny: poDnech(v[2])
      };
    });
  }

  function nactiPosilani(s) {
    if (s && s.lokalni) return nactiPosilaniLokalne();
    var den = D.den(D.dnes());
    var akce = '/rest/v1/actions?select=' +
      encodeURIComponent('id,kind,day,dry_run,account,detail') +
      '&day=eq.' + den + '&dry_run=eq.false&order=id.desc&limit=50';
    var limity = '/rest/v1/settings?select=key,value' +
      "&key=in.(daily_invite_limit,daily_message_limit)";
    var fronta = '/rest/v1/jobs?select=id&status=eq.pending';
    // Čtrnáct dnů zpátky pro kostičky. Vlastní dotaz, ne rozšíření
    // dotazu na dnešek: dnešek se čte s druhem, účtem a detailem
    // a padesáti řádky, kdežto tady stačí sloupec day a bez stropu na
    // padesát, jinak by dva týdny ořízl limit dneška. Selhat smí:
    // kresba je čtení navíc, tři čísla a budík nad ní platí i bez ní.
    var odKdy = D.den(new Date(D.dnes().getTime() - (DNU_KOSTKY - 1) * 24 * 3600 * 1000));
    var ctrnact = '/rest/v1/actions?select=day&day=gte.' + odKdy +
      '&dry_run=eq.false&order=day.asc&limit=2000';

    return Promise.all([
      // Akce jsou jádro: bez nich modum není co ukázat, takže 404
      // (a síť) prochází jako chyba, ostatní dotazy se smí vzdát.
      zkus(s, akce),

      // VRACENO Z MAINU. Po slouceni dotaz na nastaveni v tomhle
      // Promise.all vubec nebylo, ale spotrebuvitel cetl ctyri
      // vysledky jako pet: limityDnes se plnilo radek fronty (sloupec
      // id, ne key), fronta ukazovala pocet ctrnactidennich akci,
      // kosticky se kreslily z radek cekajicich na schvaleni a cekaNa
      // bylo undefined. Vlozena rada vrati vsechna ctyri cisla na
      // spravna mista. Nastaveni je brana stejne jako fronta: 401,
      // 403 i 500 musi dobehnout do oznamChybu(), jinak si modul
      // vymysli strop.
      zkus(s, limity),

      // VRÁCENO Z MAINU. Větev tady měla .catch(function () { return []; }) i
      // na frontě, takže 403 na jobs skončilo jako "fronta prázdná" a člověk
      // si myslel, že pomocník nemá co posílat. Odmítnutí není nula: je to
      // vědět, že se nešlo zeptat, a to se musí říct.
      zkus(s, fronta),

      // Čtrnáct dnů zpátky pro kostičky, jen sloupec day.
      zkus(s, ctrnact).catch(function () { return []; }),

      // Kolik openerů čeká na schválění. Nula může být pravda, ale i
      // známkou chybějícího sloupce, proto se při nule zeptá ještě
      // přes review vlaječku a vezme se větší z obou odpovědí.
      zkus(s, '/rest/v1/leads?select=id&opener_status=eq.draft')
        .catch(function (e) {
          if (e && e.status === 400) {
            return zkus(s, '/rest/v1/leads?select=id&reply_needs_review=eq.true');
          }
          return [];
        })
        .then(function (radky) {
          if (radky.length) return radky.length;
          return zkus(s, '/rest/v1/leads?select=id&reply_needs_review=eq.true')
            .then(function (zaloha) { return zaloha.length; })
            .catch(function () { return 0; });
        })
    ]).then(function (vysledky) {
      var limityDnes = {};
      vysledky[1].forEach(function (r) {
        if (r && r.key) {
          var n = Number(r.value);
          if (isFinite(n) && n > 0) limityDnes[r.key] = Math.round(n);
        }
      });
      var pozvanky = 0, zpravy = 0;
      vysledky[0].forEach(function (a) {
        if (!a) return;
        if (a.kind === 'invite') pozvanky++;
        if (a.kind === 'message') zpravy++;
      });
      return {
        akce: vysledky[0],
        pozvanky: pozvanky,
        zpravy: zpravy,
        // VRACENO Z MAINU. Server, ktery nastaveni neposlal, neni
        // duvod vymyslet si 15 a 30. Nula je stav, ktery umi nakreslit
        // kresliBudikDneska() i radekUctu(), takze se misto vymyslene
        // ctyricetipetky kresli proste zadny strop.
        stropPozvanky: limityDnes.daily_invite_limit || 0,
        stropZpravy: limityDnes.daily_message_limit || 0,
        cekaNa: vysledky[4],
        fronta: vysledky[2].length,
        dny: poDnech(vysledky[3])
      };
    });
  }

  function radekAkce(a) {
    var druh = DRUHY[a.kind] || velke(a.kind || 'Action');
    var pod = [];
    if (a.account) pod.push(a.account);
    if (a.detail) pod.push(kratce(String(a.detail).replace(/^https?:\/\//, ''), 46));
    return '<div class="q-polozka">' +
      '<span class="telo">' +
      '<span class="jmeno">' + esc(druh) + '</span>' +
      (pod.length ? '<span class="druhy">' + esc(pod.join(', ')) + '</span>' : '') +
      '</span>' +
      // Den se ořezává na prvních deset znaků stejně jako u created_at
      // o pár řádků výš. Sloupec actions.day je v jejich schématu date,
      // jenže PostgREST ho podle nastavení projektu vrací i jako celé
      // razítko ("2026-08-30T09:12:03.114Z") a D.datumKratce() z něj
      // před 30. srpnem skládala doslova "undefined NaN". Závoru proti
      // tomu má od téhož dne i data.js (denNeboNic), tady se posílá
      // rovnou to, co funkce čeká: samotný den.
      '<span class="akce"><span class="q-chip mala">' +
      esc(a.day ? D.datumKratce(String(a.day).slice(0, 10)) : '') + '</span></span>' +
      '</div>';
  }

  /** Lineární budík dneška proti dennímu stropu (bklit packages/ui/src
      /charts/gauge-chart.tsx, @bklitui/ui 0.0.0, motion 12.27; kreslí
      K2.budik z preview/kresby.js, tvar linearni, 240 na 24 bodů,
      72 zoubků).

      PROČ VŮBEC. Tři čísla nad tím říkají kolik, ne jak blízko ke konci
      dne. Osm ze 45 a osm z deseti mají v číslech tentýž tvar a v pruhu
      18 procent proti 80. Zoubek je kvantovaný pruh: dá se spočítat
      očima a nesvádí k přesnosti, kterou to číslo nemá.

      STROP NULA SE NEKRESLÍ. Bez settings v jejich projektu je strop
      nula a podíl by byl dělení nulou; hostitel pak zůstane prázdný
      a tři čísla nad ním platí dál. Popisek pod budíkem nese frontu,
      protože čeká ve frontě je druhá polovina téže věty. */
  function kresliBudikDneska(el, poslane, strop, ceka) {
    var host = q(el, 'sendBudik');
    if (!host) return;
    var K2 = window.Etalon.kresby;
    if (!K2 || !K2.budik || !(strop > 0)) {
      host.textContent = '';
      delete host.dataset.sig;
      // HOST SE MUSÍ SCHOVAT CELÝ, ne jen vyprázdnit. Na stole je každé
      // přímé dítě plochy jeden řádek mřížky ČELA, takže prázdný div
      // založí řádek o výšce mezery a vedle vysokého BOKU z toho vznikne
      // díra. Naměřeno bránou preview/mezery.js nad sestavenou appkou,
      // stav Nepřipojeno: svislá díra na Sends 24,0 bodu před zásahem,
      // 188,2 na 1440 a 205,6 na 1920 s viditelným prázdným hostem,
      // a zpátky 24,0 po schování.
      host.hidden = true;
      ukaz(el, 'sendBudikPod', false);
      return;
    }
    host.hidden = false;
    var podil = Math.max(0, Math.min(100, poslane / strop * 100));
    var sig = poslane + '/' + strop + '/' + ceka;
    if (host.dataset.sig !== sig) {
      host.dataset.sig = sig;
      K2.budik(host, {
        hodnota: podil,
        tvar: 'linearni',
        zoubky: 72,
        stred: {
          cislo: D.cislo(poslane) + ' of ' + D.cislo(strop),
          popisek: 'Sent today against the daily cap'
        }
      });
    }
    ukaz(el, 'sendBudikPod', true);
    pis(el, 'sendBudikPod', D.cislo(poslane) + ' of ' + D.cislo(strop) +
      ' sent today, ' + Math.round(podil) + ' percent of the cap; ' +
      D.cislo(ceka) + ' wait for approval.');
  }

  /** Čtrnáct dnů odesílání v kostičkách (bklit bar-squares.tsx;
      K2.kostky z preview/kresby.js).

      PROČ VEDLE BUDÍKU. Budík je DNEŠEK proti dennímu stropu; kostičky
      jsou dva týdny a odpovídají na jinou otázku: posílá se pořád, nebo
      v nárazech? Z jednoho čísla se to poznat nedá a z padesáti řádků
      dnešních akcí taky ne.

      PRÁZDNO SCHOVÁ HOSTITELE CELÉHO. Čtrnáct nulových sloupců je
      kresba, která předstírá, že se měřilo; když se za dva týdny
      neodeslalo nic, není co kreslit a věta o dnešku pod budíkem to
      říká sama. Prázdný div se navíc na stole počítá jako řádek mřížky
      ČELA a vedle vysokého BOKU z něj vznikne díra, viz tentýž důvod
      u budíku výš.

      ZNAČKA data-kresba-hotovo BRÁNÍ PŘEKRESLENÍ DO PRÁZDNA. kresby.js
      si v pripravHosta() píše na hostitele data-kresba="kostky" a jeho
      navesit() pak každý takový prvek bez téhle značky překreslí
      z prázdných dat. Táž závora a týž důvod jako u prstenců lidí
      v 72-github.js. */
  function kresliTydenKostkami(el, dny) {
    var host = q(el, 'sendTyden');
    if (!host) return;
    var K2 = window.Etalon.kresby;
    var neco = (dny || []).some(function (d) { return d.hodnota > 0; });
    if (!K2 || !K2.kostky || !neco) {
      host.textContent = '';
      delete host.dataset.sig;
      host.hidden = true;
      return;
    }
    host.hidden = false;
    var sig = dny.map(function (d) { return d.hodnota; }).join(',');
    if (host.dataset.sig === sig) return;
    host.dataset.sig = sig;
    K2.kostky(host, { tydny: dny }, {
      jednotka: 'send',
      popis: 'Sends per day over the last fourteen days'
    });
    host.setAttribute('data-kresba-hotovo', '1');
  }

  function vykresliPosilani(el, p) {
    var poslane = p.pozvanky + p.zpravy;
    var strop = p.stropPozvanky + p.stropZpravy;

    // Tři čísla hrdiny. Strop je jejich součet, protože LinkedIn poulí
    // pozvánky a zprávy dohromady stejným okem jako my.
    pis(el, 'nStrop', D.cislo(strop));
    pis(el, 'nPoslane', D.cislo(poslane));
    pis(el, 'nCeka', D.cislo(p.cekaNa));
    kresliBudikDneska(el, poslane, strop, p.cekaNa);
    kresliTydenKostkami(el, p.dny);

    slozeni(q(el, 'seznam'), p.akce.length ? p.akce.map(radekAkce).join('')
      : '<div class="pod mt1">Nothing went out today.</div>');

    // BOK: rozpad dneška proti stropům, každý druh svou řádkou.
    slozeni(q(el, 'otDnes'),
      radekHodnoty('Invites', p.pozvanky + ' of ' + p.stropPozvanky, 'tab') +
      radekHodnoty('Messages', p.zpravy + ' of ' + p.stropZpravy, 'tab') +
      radekHodnoty('Total cap', D.cislo(strop), 'tab'));

    // BOK: fronta pomocníka. Pending úlohy se odešlou, až jejich robot
    // doběhne; číslo nula znamená, že všechno už má zpracované.
    slozeni(q(el, 'otFronta'),
      radekHodnoty('Openers to approve', D.cislo(p.cekaNa), 'tab') +
      radekHodnoty('Jobs in queue', D.cislo(p.fronta), 'tab'));
  }

  var posledniPosilani = null;

  function kresliPosilani(el) {
    // VRÁCENO Z MAINU. Bez _lauRedraw nemá tlačítko "Zkus znovu" co
    // překreslit: retry volá jen el._lauRedraw(el) a cache paměti,
    // takže bez téhle vazby by tlačítko udělalo jedině zapomen('')
    // a obrazovka by zůstala ve stejném stavu. Překreslení tady není
    // opakování téhož: obrazovka čte místní model, který se mezitím
    // synchronizuje obchodní vrstvou, takže vezme čerstvá data.
    el._lauRedraw = kresliPosilani;
    var tah = String((parseInt(el.dataset.tah, 10) || 0) + 1);
    var scope = zacniCteni(el); // pojistka proti odpovědi po změně identity, z mainu
    el.dataset.tah = tah;

    var s = spojeni();
    // VRÁCENO Z MAINU. Štínek musí říct, že se teď čte, ne jen že jsme
    // připojení. Bez toho je "Connected" pravda o minulém kole, která
    // po odpojení visí dál a člověk si myslí, že fronta čte.
    stavCteni(el, s ? 'loading' : 'unavailable');
    kresliChip(el, !!s);
    // Místní fronta se kreslí vždycky a hned, síť na ni nečeká.
    kresliMujFronta(el);

    if (!s) {
      slozeni(q(el, 'seznam'), '');
      slozeni(q(el, 'otDnes'), '');
      slozeni(q(el, 'otFronta'), '');
      // TŘI ČÍSLA HRDINY DOSTANOU NULY, JAKO JE DOSTÁVÁ Accounts o čtyři
      // sta řádků níž. Bez nich zůstaly sloty prázdné (build.py psané
      // sloty vyprazdňuje) a na obrazovce stály tři popisky nad ničím:
      // naměřeno ve vlně 13 blokem .stats vysokým 70,8 bodu, ve kterém
      // měly všechny tři .n výšku nula. Nula je údaj, prázdno není.
      pis(el, 'nStrop', '0');
      pis(el, 'nPoslane', '0');
      pis(el, 'nCeka', '0');
      // Budík se stropem nula nemá co kreslit a stará kresba z minulého
      // spojení by tvrdila poměr, který už nikdo neměřil.
      kresliBudikDneska(el, 0, 0, 0);
      // Kostičky dvou týdnů ze stejného důvodu: stará kresba z minulého
      // spojení by kreslila dny, ke kterým už appka nemá přístup.
      kresliTydenKostkami(el, []);
      ukaz(el, 'nacti', false);
      uklidChybu(el);
      kresliPrazdno(el, false, 'sends');
      return;
    }

    if (!posledniPosilani) ukaz(el, 'nacti', true);
    ukaz(el, 'prazdno', false);
    uklidChybu(el);

    cti(s, 'posilani', nactiPosilani).then(function (p) {
      if (el.dataset.tah !== tah || scope !== kontext()) return;
      // VRÁCENO Z MAINU. Odpověď přišla, čtení je hotové. Bez toho
      // štítek zůstane viset na "Loading" navěky a nikdo nepozná, že
      // už se data číst dají.
      stavCteni(el, 'ready');
      ukaz(el, 'nacti', false);
      ukaz(el, 'prazdno', false);

      vykresliPosilani(el, p);
    }, function (e) {
      if (el.dataset.tah !== tah || scope !== kontext()) return;
      ukaz(el, 'nacti', false);
      oznamChybu(el, e);
    });
  }

  O['automation-sends'] = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var t = e.target.closest('[data-akce]');
        if (!t) return;
        if (t.dataset.akce === 'app') otevriApp(spojeni());
        if (obsluzMistni(el, t)) return;
      });
    },

    kresli: kresliPosilani
  };

  // ============================================================
  // CIZÍ SCHÉMA: DOTAZ, KTERÝ SE SMÍŘÍ S CHYBĚJÍCÍM SLOUPCEM
  //
  // Leads a Sends se ptají na sloupce, o kterých se z jejich migrací ví.
  // Accounts a Replies to štěstí nemají: tabulku accounts jejich migrace
  // v našem repozitáři nepopisují vůbec (docs/27-vlna8.md, oddíl 5, ji
  // jmenuje a nic víc) a reply_needs_review s opener_status přibyly až
  // jejich krokem 7. Ptát se na sloupec, který tam není, znamená v
  // PostgRESTu 400 na CELÝ dotaz: kvůli jednomu chybějícímu sloupci by
  // nepřišel ani jeden řádek, tedy pád obrazovky na věci, která se má
  // podle hlavičky tohohle souboru projevit jako prázdno.
  //
  // Odpověď na to není select=*. Tabulka accounts cizí odesílací
  // pipeline v sobě skoro jistě nese přihlášení do LinkedInu, tedy
  // sušenky nebo token, a stáhnout si je do paměti naší stránky kvůli
  // jménu schránky je cena, kterou nemá smysl platit; jméno stejně nese
  // sloupec actions.account, který čte Sends už dnes.
  //
  // Cesta je tedy třetí: zeptat se na jmenované sloupce a NECHAT SI OD
  // NICH ŘÍCT, které z nich nejsou. PostgREST na chybějící sloupec
  // odpovídá 400 s kódem 42703 a zprávou "column accounts.status does
  // not exist"; jméno se z ní vytáhne, sloupec vypadne z výběru a dotaz
  // jde znovu. Kol je nejvýš tolik, kolik je sloupců a filtrů, takže se
  // to nemůže zacyklit ani na odpovědi, které nerozumíme.
  //
  // Co to stojí, změřeno v Chromiu nad sestavenou appkou proti podstrčené
  // odpovědi: na úplném schématu sáhne Accounts na síť třikrát a Replies
  // dvakrát; na schématu, kde accounts nemá pět sloupců, actions dva a
  // leads oba nové, je to deset a pět. Platí se to jednou za minutu
  // (CTENI_STOJI), ne při každém překreslení: druhé otevření téže
  // obrazovky nesáhlo na síť ani jednou.
  // ============================================================

  /** Jméno sloupce z hlášky PostgRESTu, nebo prázdno. Hláška chodí ve
      dvou tvarech podle verze (s uvozovkami i bez) a jméno tabulky v ní
      být může a nemusí. */
  function chybejiciSloupec(res) {
    var j = res && res.json;
    var zprava = j && (j.message || j.details || j.hint) || '';
    var m = /column\s+"?(?:[\w]+\.)?([\w]+)"?\s+does not exist/i.exec(String(zprava));
    return m ? m[1] : '';
  }

  /** SELECT nad tabulkou, jejíž schéma neznáme.

      sloupce  co se chce; co tam není, vypadne
      filtry   ['day=gte.2026-08-20'], chybějící sloupec vyhodí filtr,
               ne dotaz
      ocas     order a limit, tedy to, co se nezkracuje

      404 letí ven, protože to není chybějící sloupec, ale chybějící
      tabulka: připojili jsme se jinam, než jsme chtěli. Jiná chyba než
      404 a 42703 vrací prázdno, tedy nulu, ne pád. */
  function ctiTabulku(s, tabulka, sloupce, filtry, ocas) {
    var zbyva = sloupce.slice();
    var f = (filtry || []).slice();
    var kol = 0;
    var strop = sloupce.length + f.length + 1;
    // POJISTKA 2 VRÁCENA Z MAINU: pokus o úpravu dotazu nejvýš jednou.
    // Větev nechala opakovat, dokud neselhala strop, takže na odpovědi,
    // které nerozumíme, se dotaz opakoval v kruhu a spálil dávku. Po
    // jednom přepisu už druhý chybějící sloupec znamená "jejich schéma je
    // jiné, než čekáme", a to je chyba, ne důvod zkoušet potřetí.
    var prepisano = 0;

    function kolo() {
      if (!zbyva.length || ++kol > strop) return Promise.resolve([]);
      var path = '/rest/v1/' + tabulka + '?select=' +
        encodeURIComponent(zbyva.join(',')) +
        (f.length ? '&' + f.join('&') : '') + (ocas || '');
      return dotaz(s, path).then(function (res) {
        if (res.status === 404) throw res;
        // VRÁCENO Z MAINU. Větev tady měla "if (!chybi) return []", čili
        // 401, 403, 500 i 304 skončily jako prázdná fronta. To je právě
        // ta chyba, kterou má být chyba: člověk by si myslel, že nic
        // nepřichází, a odmítnutí nebo výpadek by si nevšiml vůbec.
        // Fail-closed znamená "nejde číst", ne "nula".
        //
        // Jediná výjimka, která smí být nula, je chybějící sloupec
        // 400/42703: to říká "jejich schéma je starší", ne "server
        // odmítl". Větevní logika zbyva/f zůstává beze změny, jen do ní
        // přibyly dvě pojistky z mainu (viz níže).
        if (res.status >= 400) {
          var chybi = chybejiciSloupec(res);
          // Jen 400 smí být nula. Kód 42703 v těle 403 je chyba
          // "nemáš přístup" s vymyšlenou příčinou, ne "jejich schéma je
          // starší": 403 se nesmí přepisovat dotazem, protože tím by
          // chybě odmítnutí dal jiná odpověď, než jakou server poslal.
          if (res.status === 400 && res.json && res.json.code === '42703' && chybi) {
            // POJISTKA 1 VRÁCENA Z MAINU: chybějící sloupec, který je
            // součástí filtru, se NESMÍ zahodit. Kdyby ho větevní logika
            // vyhodila i z filtru, dotaz by se tiše změnil a člověk by
            // dostal jiná data, než si myslel, že si vybírá. Ticho se to
            // nesmí udělat, takže tady je to chyba a ne pokus.
            var veFiltru = f.some(function (x) { return x.split(/[=.]/)[0] === chybi; });
            if (veFiltru) return pole(res);
            // POJISTKA 2 (viz výše): už jednou se dotaz přepisoval, takže
            // druhý pokus se nesmí opakovat. Zkusí se to jen jednou, jinak
            // by se dotaz opakoval v kruhu a spálil dávku.
            if (prepisano) return pole(res);
            prepisano++;
            var i = zbyva.indexOf(chybi);
            if (i >= 0) { zbyva.splice(i, 1); return kolo(); }
            var byl = f.length;
            f = f.filter(function (x) { return x.split(/[=.]/)[0] !== chybi; });
            if (f.length < byl) return kolo();
          }
        }
        return pole(res);
      });
    }
    return kolo();
  }


  /** Které sloupce odpověď doopravdy přinesla. Vypadlý sloupec v řádcích
      není, takže se dá poznat na prvním řádku a nemusí se hádat podle
      hodnot: null je platná hodnota, kdežto chybějící klíč je odpověď na
      otázku "má to jejich schéma vůbec". */
  function maSloupec(radky, jmeno) {
    for (var i = 0; i < radky.length; i++) {
      if (radky[i] && Object.prototype.hasOwnProperty.call(radky[i], jmeno)) return true;
    }
    return false;
  }

  /** Novější ze dvou dnů ve tvaru YYYY-MM-DD. Text stačí porovnat jako
      text, tvar je na to udělaný. */
  function pozdejsi(a, b) {
    a = String(a || '').slice(0, 10);
    b = String(b || '').slice(0, 10);
    return a > b ? a : b;
  }

  // ============================================================
  // ACCOUNTS
  //
  // Která schránka odesílá, kolik dnes odeslala proti svému stropu a kdy
  // naposledy chybovala (docs/28-main-dodelani.md, oddíl 4.2).
  //
  // Schránka je pro modul JMÉNO, ne řádek jejich tabulky: sloupec
  // actions.account nese, kdo akci provedl, a to je jediné pojítko mezi
  // odesíláním a schránkou, které je jisté. Tabulka accounts se čte taky,
  // ale jen kvůli schránkám, které tenhle týden nic neposlaly; kdyby
  // nešla přečíst, seznam stojí na akcích a nechybí v něm nic než právě
  // ony. Klíč se srovnává na malá písmena a bez části za zavináčem, aby
  // se celá adresa z accounts a holé jméno schránky z actions nesešly
  // jako dvě schránky.
  //
  // Okno chyb je sedm dní schválně: schránka, která spadla včera, je
  // pořád rozbitá a nula na dnešku by to zakryla. Je to zároveň strop
  // toho, co modul o poslední chybě ví; starší chyba se dozví jen ze
  // sloupce last_error_at, když ho jejich accounts má. Změřeno na
  // podstrčené odpovědi se čtrnáct dní starou chybou: v čísle Failed, 7d
  // není, ve větě pod schránkou ano (Last failure Aug 12, auth).
  // ============================================================

  var OKNO_CHYB = 7;

  /** Akce, která doopravdy něco odeslala. Jejich actions nese i řádky,
      po kterých nic neodešlo (check, skip, resolve), a zkušební běhy
      (dry_run), takže se dnešní číslo počítá jen z pozvánek a zpráv.
      Když sloupec dry_run v jejich schématu není, vypadne z výběru a
      podmínka na něm je nepravdivá, tedy akce se počítá: raději o jednu
      víc než tvrdit, že se dnes neodeslalo nic. */
  function jeOdeslani(a) {
    return !!a && (a.kind === 'invite' || a.kind === 'message') && a.dry_run !== true;
  }

  /** Akce, která znamená chybu. Jejich kind není číselník, který bychom
      měli v ruce: migrace popisují invite, message, reply, check, skip a
      resolve, chybová jména si jejich robot pojmenovává sám. Neptáme se
      proto na výčet, ale na tvar slova. */
  function jeChyba(a) {
    return !!a && /fail|error/i.test(String(a.kind || ''));
  }

  /** Klíč schránky. Jméno malými písmeny, jméno velkými i celá adresa
      i s částí za zavináčem je jedna a tatáž schránka. */
  function klicUctu(jm) {
    return String(jm || '').trim().toLowerCase().split('@')[0];
  }

  /** Mistni Accounts: schranky ze synchronizovanych li_accounts,
      vykon primo z vlastnich li_actions. Bez relace stoji seznam
      na schrankach s nulami: co se neodeslalo, to se nevi, a nula
      u dnesku plati jen s prihlasenim. */
  function nactiUctyLokalne() {
    var dnesDen = D.den(D.dnes());
    var od = D.den(new Date(D.dnes().getTime() - (OKNO_CHYB - 1) * 86400000));
    var strop = LIMITY_VYCHOZI.invite + LIMITY_VYCHOZI.message;
    return dotazVlastni('/rest/v1/li_actions?select=id,kind,day,dry_run,account,detail' +
      '&day=gte.' + od + '&order=id.desc&limit=1000').then(function (akce) {
      var mapa = {}, poradi = [];
      function radek(jm, hezky) {
        var k = klicUctu(jm);
        if (!k) return null;
        if (!mapa[k]) {
          mapa[k] = { jmeno: hezky || jm, dnes: 0, chyby: 0,
            odeslano: '', chyba: '', duvod: '', stav: '', strop: strop };
          poradi.push(mapa[k]);
        }
        return mapa[k];
      }
      // NEAKTIVNI UCT SE NEVYRAZUJE. Drev tady stalo "u.active ===
      // false" a schranka s vypnutym priznakem zmizela ze seznamu bez
      // jedine vety: clovek mel tri automatizacni ucty, videl dva a
      // netusil, ze treti existuje, natoz proc mlci.
      //
      // Vypnuty uct je fakt o jeho konfiguraci, ne chyba, takze stoji
      // v seznamu stejne jako ostatni a nese v podradce INACTIVE. Ten
      // text tam dava radekUctu: podradka se ukaze prave tehdy, kdyz
      // stav neni v seznamu dobrych slov (active, enabled, ok,
      // running).
      //
      // Soucty se nemeni tichym pridanim radku: strop, dnesek i chyby
      // se pocitaji ze vsech radku stejne jako dosud, at uz uct
      // posila, nebo ne. Uct, ktery dnes neposila, ma dnesek nula,
      // takze soucty se o nej nezvetsi; jedine, co pribude, je jeho
      // vlastni strop, a ten je pravda o nem.
      liArr('li_accounts').forEach(function (u) {
        if (!u || !u.id) return;
        var jm = u.label || u.id;
        var r = radek(jm, jm);
        if (!r) return;
        r.stav = u.active === false ? 'inactive' : 'active';
      });
      (akce || []).forEach(function (a) {
        if (!a) return;
        var r = radek(a.account || 'Unknown', null);
        if (!r) return;
        if (jeOdeslani(a)) {
          if (String(a.day || '').slice(0, 10) === dnesDen) r.dnes++;
          r.odeslano = pozdejsi(r.odeslano, a.day);
        }
        if (jeChyba(a)) {
          r.chyby++;
          var kdy = pozdejsi(r.chyba, a.day);
          if (kdy !== r.chyba) { r.chyba = kdy; r.duvod = kratce(String(a.detail || ''), 40); }
        }
      });
      poradi.sort(function (a, b) {
        return b.dnes - a.dnes || (a.jmeno < b.jmeno ? -1 : a.jmeno > b.jmeno ? 1 : 0);
      });
      var dnesCelkem = 0, chybCelkem = 0, stropCelkem = 0;
      poradi.forEach(function (r) {
        dnesCelkem += r.dnes;
        chybCelkem += r.chyby;
        stropCelkem += r.strop;
      });
      return { ucty: poradi, dnes: dnesCelkem, chyby: chybCelkem,
        strop: stropCelkem };
    });
  }

  function nactiUcty(s) {
    if (s && s.lokalni) return nactiUctyLokalne();
    var dnesDen = D.den(D.dnes());
    var od = D.den(new Date(D.dnes().getTime() - (OKNO_CHYB - 1) * 86400000));
    var limity = '/rest/v1/settings?select=key,value' +
      "&key=in.(daily_invite_limit,daily_message_limit)";

    return Promise.all([
      // Akce jsou jádro obrazovky, takže jejich 404 letí nahlas: bez
      // tabulky actions nejsme připojení k jejich pipeline.
      // VRÁCENO Z MAINU. Větev sem nedala .catch(), ale chybu tady polykal
      // zkus() výše: 403 na akcích skončilo jako prázdný seznam a člověk
      // si myslel, že dnes nikdo nic neposlal. Akce jsou jádro obrazovky,
      // ne doplněk, takže odmítnutí musí být chyba.
      ctiTabulku(s, 'actions', ['id', 'kind', 'day', 'dry_run', 'account', 'detail'],
        ['day=gte.' + od], '&order=id.desc&limit=1000'),

      // Tabulka schránek je doplněk. Když není (404), seznam stojí na
      // akcích: jméno schránky nese actions.account, takže se ztratí jen
      // schránky, které týden mlčely, a to je menší škoda než hlásit
      // chybu tam, kde jsme připojení správně a jen jejich schéma
      // je starší. 401 a 403 ale nejsou doplněk, to je odmítnutí, a to se
      // hlásit musí.
      //
      // VRÁCENO Z MAINU. Větev tady měla .catch(function () { return []; }),
      // takže 401 i 403 na accounts skončily jako "žádné schránky" a
      // člověk si myslel, že nemá žádnou. Odmítnutí není nula, nula je
      // nula. Chyba musí dojít do oznamChybu(), jinak není pravda.
      ctiTabulku(s, 'accounts',
        ['id', 'name', 'email', 'status', 'daily_limit', 'last_error', 'last_error_at'],
        [], '&order=id.asc&limit=50'),

      // VRACENO Z MAINU. Vetev sem dala .catch(function () { return
      // []; }) a to je presne to, co tady byt nesmi: 401, 403 i 500 na
      // nastaveni skoncily jako "zadne limity", cili jako vymyslenych
      // 45 a 15, aniz by clovek vedel, ze server odmitl. Chyba musi
      // dobehnout do oznamChybu(), stejne jako dotaz na schranky nad.
      zkus(s, limity)
    ]).then(function (v) {
      var akce = v[0], ucty = v[1];
      var limityDnes = {};
      v[2].forEach(function (r) {
        if (r && r.key) {
          var n = Number(r.value);
          if (isFinite(n) && n > 0) limityDnes[r.key] = Math.round(n);
        }
      });
      // Strop na schránku. Jejich settings drží jedno číslo pro celou
      // pipeline (pozvánky plus zprávy), takže je stejné pro všechny
      // schránky; sloupec daily_limit v accounts by ho přebil, ale
      // jejich schéma ho dnes nemá, tak se počítá se součtem.
      //
      // VRACENO Z MAINU. Vymysleny strop je stejna chyba jako prazdna
      // fronta: server nastaveni neposlal a modul si vymyslel 45. Nula
      // je pravda, kterou obrazovka umi kreslit (kresliBudikDneska()
      // schova hostitel, radekUctu() da podil nula a zadnou vystrahu),
      // a to je jedine, co smi zustat, kdyz cislo nezname.
      var strop = (limityDnes.daily_invite_limit || 0) +
        (limityDnes.daily_message_limit || 0);

      var mapa = {}, poradi = [];
      function radek(jm, hezky) {
        var k = klicUctu(jm);
        if (!k) return null;
        if (!mapa[k]) {
          mapa[k] = { jmeno: hezky || jm, dnes: 0, chyby: 0,
            odeslano: '', chyba: '', duvod: '', stav: '', strop: strop };
          poradi.push(mapa[k]);
        }
        return mapa[k];
      }

      ucty.forEach(function (u) {
        if (!u) return;
        // Schránka bez jména a bez adresy se do seznamu nedostane, a je
        // to schválně. Jediné, co by o ní šlo napsat, je její id, jenže
        // podle id se k akcím přiřadit nedá (actions.account nese jméno),
        // takže by v seznamu stála jako druhá, prázdná kopie schránky,
        // která už tam z akcí je. Změřeno na schématu bez sloupců name
        // i email: bez tohohle vyšlo ze tří schránek šest a číslo
        // Mailboxes tvrdilo dvojnásobek pravdy.
        var jm = u.name || u.email || '';
        var r = radek(jm, jm);
        if (!r) return;
        if (u.status) r.stav = String(u.status);
        var vlastni = Number(u.daily_limit);
        if (isFinite(vlastni) && vlastni > 0) r.strop = Math.round(vlastni);
        // Poslední chyba z jejich tabulky. Sahá dál než okno akcí, tak
        // se bere ta pozdější z obou.
        if (u.last_error_at) r.chyba = pozdejsi(r.chyba, u.last_error_at);
        if (u.last_error) r.duvod = kratce(String(u.last_error), 40);
      });

      akce.forEach(function (a) {
        if (!a) return;
        var r = radek(a.account || 'Unknown', null);
        if (!r) return;
        if (jeOdeslani(a)) {
          if (String(a.day || '').slice(0, 10) === dnesDen) r.dnes++;
          r.odeslano = pozdejsi(r.odeslano, a.day);
        }
        if (jeChyba(a)) {
          r.chyby++;
          var kdy = pozdejsi(r.chyba, a.day);
          if (kdy !== r.chyba) { r.chyba = kdy; r.duvod = kratce(String(a.detail || ''), 40); }
        }
      });

      // Pořadí: nejdřív ta, která dnes odeslala nejvíc. Schránka bez
      // odeslání spadne dolů, ale nezmizí, protože právě ta bývá ta
      // rozbitá.
      poradi.sort(function (a, b) {
        return b.dnes - a.dnes || (a.jmeno < b.jmeno ? -1 : a.jmeno > b.jmeno ? 1 : 0);
      });

      var dnesCelkem = 0, chybCelkem = 0, stropCelkem = 0;
      poradi.forEach(function (r) {
        dnesCelkem += r.dnes;
        chybCelkem += r.chyby;
        stropCelkem += r.strop;
      });

      return { ucty: poradi, dnes: dnesCelkem, chyby: chybCelkem,
        strop: stropCelkem };
    });
  }

  /** Řádek schránky: jméno, dnešek proti stropu číslem i pruhem, a pod
      tím věta o poslední chybě. Tvar drží fragment 40-automation-accounts.

      Barva pruhu něco znamená, takže se nasazuje jen tehdy, když je co
      říct: do čtyř pětin stropu zůstává akcentní (nevyčerpaný strop není
      stav), od čtyř pětin varuje a na stropu nebo nad ním je pozor,
      protože další pozvánka už bude odmítnutá jejich stranou. */
  function radekUctu(r) {
    var podil = r.strop > 0 ? Math.min(100, Math.round(r.dnes / r.strop * 100)) : 0;
    var trida = r.strop > 0 && r.dnes >= r.strop ? ' pozor'
      : (r.strop > 0 && r.dnes >= r.strop * 0.8 ? ' varovani' : '');

    var pod = [];
    if (r.stav && !/^(active|enabled|ok|running)$/i.test(r.stav)) pod.push(velke(r.stav));
    if (r.chyba) {
      pod.push('Last failure ' + D.datumKratce(String(r.chyba).slice(0, 10)) +
        (r.duvod ? ', ' + r.duvod : ''));
    } else if (r.chyby) {
      pod.push(D.kusy(r.chyby, 'failure') + ' in ' + OKNO_CHYB + ' days');
    } else {
      pod.push('No failures.');
    }

    var hodnota = r.dnes + ' of ' + r.strop;
    var slovy = r.dnes
      ? hodnota + ' sent today, ' + podil + ' percent of the cap'
      : 'nothing sent today, cap ' + r.strop;

    return '<div class="item ucet">' +
      '<div class="q-pruh-hlava">' +
      '<span class="jmeno">' + esc(r.jmeno) + '</span>' +
      '<span class="hodnota">' + esc(hodnota) + '</span>' +
      '</div>' +
      '<div class="q-pruh' + trida + '" role="progressbar"' +
      ' aria-valuemin="0" aria-valuemax="' + esc(r.strop) + '"' +
      ' aria-valuenow="' + esc(r.dnes) + '"' +
      ' aria-valuetext="' + esc(slovy) + '"' +
      ' aria-label="Sent today against the daily cap">' +
      '<i class="dil" style="--hodnota: ' + podil + '%"></i>' +
      '</div>' +
      '<div class="sub">' + esc(pod.join(', ')) + '</div>' +
      '</div>';
  }

  function vykresliUcty(el, u) {
    pis(el, 'accNUctu', D.cislo(u.ucty.length));
    pis(el, 'accNDnes', D.cislo(u.dnes));
    pis(el, 'accNChyb', D.cislo(u.chyby));

    slozeni(q(el, 'accSeznam'), u.ucty.map(radekUctu).join(''));

    // BOK 1: dnešek proti součtu stropů. Zbytek se nesmí utrhnout pod
    // nulu, i když je jejich strop nižší než to, co už dnes odešlo:
    // záporný zbytek by tvrdil něco, co se stát nedá.
    slozeni(q(el, 'accOtStrop'),
      radekHodnoty('Sent', D.cislo(u.dnes), 'tab') +
      radekHodnoty('Remaining', D.cislo(Math.max(0, u.strop - u.dnes)), 'tab') +
      radekHodnoty('Total cap', D.cislo(u.strop), 'tab'));

    // BOK 2: kdy která schránka naposledy odeslala. Bez tohohle vypadá
    // schránka, která tiše přestala, stejně jako ta, která dnes jen
    // zatím nezačala: obě mají nulu.
    slozeni(q(el, 'accOtPosledni'), u.ucty.map(function (r) {
      return radekHodnoty(r.jmeno,
        r.odeslano ? D.datumKratce(String(r.odeslano).slice(0, 10)) : 'never', 'tab');
    }).join('') || '<div class="pod">Nothing sent yet.</div>');

    kresliLegenduUctu(el, u);
  }

  /** Podíl schránek na dnešku jako K.legenda (preview/kresba.js, tvar
      svisle, pruhy a procenta; recept z bklit packages/ui/src/charts
      /legend.tsx, @bklitui/ui 0.0.0).

      PROČ VEDLE ŘÁDKŮ V BOKU. Tři řádky nad tím (Sent, Remaining, Total
      cap) sečtou celý den do jednoho čísla, a tím zahladí právě to,
      kvůli čemu se Accounts otevírá: která schránka nese kolik. Seznam
      schránek v ČELE zas nese ke každé jednu podřádku o chybách, takže
      se z něj poměr očima nesečte. Legenda je mezi tím: jména, pruhy
      a procenta pod sebou, jedno vedle druhého na jedné stupnici.

      LEGENDA, NE GRAF. Bok má dráhu 270 bodů a kresba 240 na 96 by v něm
      s odsazením 2 krát 16 přetekla; legenda je seznam se stupnicí a
      teče s dráhou. Pruh je q-pruh.mala se scaleX (transform, ne width,
      vkus P2), procento je podíl na stropu té schránky. Bez kresba.js
      zůstane host prázdný a řádky nad ním platí dál. */
  function kresliLegenduUctu(el, u) {
    var host = q(el, 'accLegenda');
    if (!host) return;
    var K = window.Etalon.kresba;
    var ucty = (u && Array.isArray(u.ucty)) ? u.ucty : [];
    if (!K || !K.legenda || ucty.length < 2) {
      host.textContent = '';
      delete host.dataset.sig;
      return;
    }
    var sig = ucty.map(function (r) {
      return r.jmeno + ':' + r.dnes + '/' + r.strop;
    }).join('|');
    if (host.dataset.sig === sig) return;
    host.dataset.sig = sig;
    host.textContent = '';
    host.appendChild(K.legenda(ucty.map(function (r, i) {
      // Podíl je proti STROPU TÉ SCHRÁNKY, ne proti součtu: otázka zní
      // kolik té schránce zbývá, ne jak velký kus dne odvezla. Bez
      // stropu (jejich accounts ho nemusí mít) je podíl nula a procento
      // by lhalo, tak se u té schránky nekreslí.
      return {
        jmeno: r.jmeno,
        index: i,
        hodnota: r.dnes + ' of ' + r.strop,
        podil: r.strop > 0 ? Math.min(1, r.dnes / r.strop) : 0
      };
    }), { tvar: 'svisle', pruhy: true, procenta: true }));
  }

  /** Stavy obrazovky Accounts. Píšou se sem literálem, ne přes proměnnou
      s předponou: sestavení hledá psané sloty vzorem nad zdrojem
      (build.py, psane_sloty) a klíč složený za běhu by v tom vzoru
      nebyl. Ukázková čísla z fragmentu by pak zůstala v sestavené appce
      a obrazovka by tvrdila, že schránky jsou tři, i když jich je pět. */
  function accChip(el, pripojeno) {
    var c = q(el, 'accChip');
    if (c) {
      c.classList.toggle('uspech', pripojeno);
      c.classList.toggle('varovani', !pripojeno);
    }
    pis(el, 'accChipText', pripojeno ? 'Connected' : 'Local rules on');
  }

  function accChybu(el, e) {
    var veta = vetaChyby(e);
    var box = q(el, 'accChybaBox');
    if (box) {
      box.classList.remove('uspech', 'varovani');
      box.classList.add('pozor');
      box.hidden = false;
    }
    pis(el, 'accChyba', veta);
    rekni(veta);
  }

  function accUklid(el) {
    var box = q(el, 'accChybaBox');
    if (box) box.hidden = true;
    pis(el, 'accChyba', '');
  }

  function accKresliPrazdno(el, pripojeno) {
    if (pripojeno) {
      pis(el, 'accPrazdnoNadpis', 'No mailboxes yet');
      pis(el, 'accPrazdnoVeta',
        'No sender accounts yet. Add one below and connect its helper.');
    } else {
      pis(el, 'accPrazdnoNadpis', 'Sign in to Papayai');
      pis(el, 'accPrazdnoVeta',
        'Your Papayai account connects the automation database. ' +
        'The key only reads: this screen runs SELECT and nothing else.');
    }
    ukaz(el, 'accPrazdnoTlacitko', !pripojeno);
    // Táž dvojice kreseb a týž důvod jako u kresliPrazdno() výš:
    // zásuvka jen bez spojení, q-prazdno-kresba jen se spojením.
    ukaz(el, 'accPrazdnoIllustration', !pripojeno);
    ukaz(el, 'accPrazdnoKresba', pripojeno);
    ukaz(el, 'accPrazdno', true);
  }

  var posledniUcty = null;

  function kresliUcty(el) {
    // VRÁCENO Z MAINU. Bez _lauRedraw nemá tlačítko "Zkus znovu" co
    // překreslit: retry volá jen el._lauRedraw(el) a cache paměti,
    // takže bez téhle vazby by tlačítko udělalo jedině zapomen('')
    // a obrazovka by zůstala ve stejném stavu. Překreslení tady není
    // opakování téhož: obrazovka čte místní model, který se mezitím
    // synchronizuje obchodní vrstvou, takže vezme čerstvá data.
    el._lauRedraw = kresliUcty;
    // Pořadník, stejně jako u Leads: kresli() běží při každé změně dat a
    // odpověď ze sítě chodí asynchronně, takže se stará odpověď nesmí
    // dostat na obrazovku přes novější kolo.
    var tah = String((parseInt(el.dataset.tah, 10) || 0) + 1);
    el.dataset.tah = tah;
    var scope = zacniCteni(el); // pojistka proti odpovědi po změně identity, z mainu

    var s = spojeni();
    // VRÁCENO Z MAINU. Štínek musí říct, že se teď čte, ne jen že jsme
    // připojení. Bez toho je "Connected" pravda o minulém kole, která
    // po odpojení visí dál a člověk si myslí, že fronta čte.
    stavCteni(el, s ? 'loading' : 'unavailable');
    accChip(el, !!s);
    // Místní schránky hned, tep doběhne asynchronně a překreslí je.
    kresliMujUcty(el);
    ctiTep().then(function (tep) {
      if (el.dataset.tah !== tah || scope !== kontext()) return;
      posledniTep = tep;
      kresliMujUcty(el);
    });

    if (!s) {
      slozeni(q(el, 'accSeznam'), '');
      slozeni(q(el, 'accOtStrop'), '');
      slozeni(q(el, 'accOtPosledni'), '');
      pis(el, 'accNUctu', '0');
      pis(el, 'accNDnes', '0');
      pis(el, 'accNChyb', '0');
      kresliLegenduUctu(el, null);
      ukaz(el, 'accNacti', false);
      accUklid(el);
      accKresliPrazdno(el, false);
      return;
    }

    if (!posledniUcty) ukaz(el, 'accNacti', true);
    ukaz(el, 'accPrazdno', false);
    accUklid(el);

    cti(s, 'ucty', nactiUcty).then(function (u) {
      if (el.dataset.tah !== tah || scope !== kontext()) return;
      // VRÁCENO Z MAINU. Odpověď přišla, čtení je hotové. Bez toho
      // štítek zůstane viset na "Loading" navěky a nikdo nepozná, že
      // už se data číst dají.
      stavCteni(el, 'ready');
      ukaz(el, 'accNacti', false);
      if (!u.ucty.length) {
        slozeni(q(el, 'accSeznam'), '');
        slozeni(q(el, 'accOtStrop'), '');
        slozeni(q(el, 'accOtPosledni'), '');
        pis(el, 'accNUctu', '0');
        pis(el, 'accNDnes', '0');
        pis(el, 'accNChyb', '0');
        kresliLegenduUctu(el, null);
        accKresliPrazdno(el, true);
        return;
      }
      ukaz(el, 'accPrazdno', false);

      vykresliUcty(el, u);
    }, function (e) {
      // Čísla hrdiny se při chybě nenulují. Nula by tvrdila, že dnes
      // neodeslala žádná schránka, kdežto prázdné místo říká, že se to
      // nezjistilo; důvod stojí kus nad ním v hlášení. Sends to má
      // stejně a je to tentýž rozdíl mezi nulou a neznámem.
      if (el.dataset.tah !== tah || scope !== kontext()) return;
      ukaz(el, 'accNacti', false);
      accChybu(el, e);
    });
  }

  O['automation-accounts'] = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var t = e.target.closest('[data-akce]');
        if (!t) return;
        if (t.dataset.akce === 'app') otevriApp(spojeni());
        if (obsluzMistni(el, t)) return;
      });
    },

    kresli: kresliUcty
  };

  // ============================================================
  // REPLIES
  //
  // Co přišlo zpátky a čeká na oko. Čte se jediná tabulka leads a z ní
  // dva sloupce, které přibyly jejich krokem 7 (reply_needs_review,
  // opener_status); oba tedy smějí chybět a chybějící se pozná na tom,
  // že v odpovědi nejsou, ne na tom, že by se dopočítal z nul.
  //
  // Dotazy jsou dva a jdou za sebou, ne vedle sebe, a je to schválně:
  // první přinese přehled (stav, vlaječka, opener) a teprve z něj se
  // pozná, čím filtrovat ten druhý. Kdyby se filtr na reply_needs_review
  // poslal naslepo a sloupec by nebyl, PostgREST by filtr odmítl a
  // seznam by ukázal VŠECHNY leady jako čekající na oko. Radši o jedno
  // kolo sítě víc než obrazovka, která lže.
  //
  // Přehled bere nejvýš 1000 řádků, tedy poslední tisíc leadů podle id.
  // Kolik jich v jejich tabulce doopravdy je, odsud nevíme a hádat se to
  // nebude; tisíc je strop, který drží jedno kolo sítě v rozumné velikosti
  // a přetéká tím koncem fronty, který se stejně už neřeší, tedy tím
  // nejstarším. Kdyby se ukázalo, že fronta je větší, je to jedno číslo
  // na jednom místě.
  // ============================================================

  var OPENERY = [
    { id: 'draft', jm: 'Draft' },
    { id: 'approved', jm: 'Approved' },
    { id: 'sent', jm: 'Sent' }
  ];

  /** Mistni Replies: vse ze synchronizovanych li_leads, zadna sit.
      Sloupec opener_status nase schema ma vzdy, takze maOpener plati. */
  function nactiOdpovediLokalne() {
    var lide = liArr('li_leads');
    var pocty = { ceka: 0, odpoved: 0, koncept: 0, zavreno: 0 };
    var openery = { draft: 0, approved: 0, sent: 0 };
    lide.forEach(function (r) {
      if (!r) return;
      if (r.reply_needs_review === true && r.stage !== 'CLOSED') pocty.ceka++;
      if (r.stage === 'REPLIED') pocty.odpoved++;
      if (r.stage === 'CLOSED') pocty.zavreno++;
      var o = String(r.opener_status || '').toLowerCase();
      if (o === 'draft') { openery.draft++; pocty.koncept++; }
      else if (o === 'approved') openery.approved++;
      else if (o === 'sent') openery.sent++;
    });
    var seznam = lide
      .filter(function (r) {
        return r && r.reply_needs_review === true && r.stage !== 'CLOSED';
      })
      .sort(function (a, b) {
        return String(b.created_at || '') < String(a.created_at || '') ? -1 : 1;
      })
      .slice(0, 50)
      .map(function (x) {
        return {
          id: x.id,
          full_name: x.full_name || '',
          title: x.title || '',
          stage: x.stage || 'NEW',
          opener: x.opener || '',
          opener_status: x.opener_status || 'draft',
          linkedin_url: x.linkedin_url || '',
          xray_url: x.xray_url || '',
          reply_needs_review: true,
          created_at: x.created_at || ''
        };
      });
    return Promise.resolve({ seznam: seznam, pocty: pocty, openery: openery,
      maOpener: true });
  }

  function nactiOdpovedi(s) {
    if (s && s.lokalni) return nactiOdpovediLokalne();
    var prehled = ['id', 'stage', 'reply_needs_review', 'opener_status'];
    return ctiTabulku(s, 'leads', prehled, [], '&order=id.desc&limit=1000')
      .then(function (radky) {
        var maVlajku = maSloupec(radky, 'reply_needs_review');
        var maOpener = maSloupec(radky, 'opener_status');

        var pocty = { ceka: 0, odpoved: 0, koncept: 0, zavreno: 0 };
        var openery = { draft: 0, approved: 0, sent: 0 };
        radky.forEach(function (r) {
          if (!r) return;
          if (r.reply_needs_review === true) pocty.ceka++;
          if (r.stage === 'REPLIED') pocty.odpoved++;
          if (r.stage === 'CLOSED') pocty.zavreno++;
          var o = String(r.opener_status || '').toLowerCase();
          if (o === 'draft') { openery.draft++; pocty.koncept++; }
          else if (o === 'approved') openery.approved++;
          else if (o === 'sent') openery.sent++;
        });

        // Čím se plní seznam. S vlaječkou jsou to leady, které někdo
        // označil k přečtení; bez ní zbývá jediná věc, kterou o odpovědi
        // jejich schéma pořád ví, tedy stav cesty REPLIED.
        //
        // Bez vlaječky se tomutéž přizpůsobí i první číslo hrdiny. Nula
        // by tam byla podle litery pravidla o chybějícím sloupci, jenže
        // pod ní by stálo pět řádků odpovědí a obrazovka by si odporovala
        // sama se sebou; číslo proto říká totéž co seznam pod ním, tedy
        // kolik odpovědí leží, když se o nich neví, jestli je někdo četl.
        // Změřeno na schématu bez reply_needs_review: Needs review 5,
        // seznam 5 řádků, místo Needs review 0 nad pěti řádky.
        var filtr = maVlajku ? ['reply_needs_review=is.true'] : ['stage=eq.REPLIED'];
        if (!maVlajku) pocty.ceka = pocty.odpoved;

        return ctiTabulku(s, 'leads',
          ['id', 'full_name', 'title', 'stage', 'opener_status', 'linkedin_url', 'created_at'],
          filtr, '&order=id.desc&limit=50')
          .then(function (seznam) {
            return { seznam: seznam, pocty: pocty, openery: openery,
              maOpener: maOpener };
          });
      });
  }

  /** Řádek odpovědi. Štítek vpravo nese stav openeru, protože to je
      jediná věc, která se s odpovědí dá udělat, a dělá se v jejich
      appce; když ten sloupec nemají, nese stav cesty, ať štítek není
      prázdný. Řádek vede na LinkedIn, když adresa je a je http(s):
      cizí databáze nemá právo vkládat do obrazovky jiné schéma. */
  /** Odpovědi jako OPENERY VE STAVU. Text openeru jejich schéma nedrží
      (sloupec s tělem zprávy v migracích LAutomation není, viz hlavička
      souboru), takže se nevymýšlí: v patě karty stojí stav openeru
      slovem, ne domnělá věta. Co karta říká, je pravda z jejich dat. */
  var OPENER_VETA = {
    draft: 'Draft, waiting for approval.',
    approved: 'Approved, waiting to go out.',
    sent: 'Sent, waiting for the next move.'
  };

  /** Handle z adresy LinkedInu. Bere se poslední kus cesty, tedy
      linkedin.com/in/jana-novak dá @jana-novak. Když adresa není nebo
      není http(s), handle se nekreslí: vymyslet ho z jména by byl údaj,
      který nikdo nezměřil. */
  function handleZAdresy(adresa) {
    var m = String(adresa || '').match(/^https?:\/\/[^/]+\/(?:in|company)\/([^/?#]+)/i);
    return m ? '@' + m[1] : '';
  }

  function iniciala(s) {
    var t = String(s || '').trim();
    return t ? t.charAt(0).toUpperCase() : '?';
  }

  /** Karta odpovědi (Kokonut UI message-card, rodina q-zprava
      z preview/kokonut.css).

      PROČ KARTA A NE ŘÁDEK. Odpověď má čtyři věci a každá jinou váhu:
      KDO (jméno a handle), CO O NĚM VÍME (jeho řádek z jejich leads),
      KDY (den) a CO S TÍM (stav našeho openeru). V řádku seznamu se to
      slévalo do jedné čárkované podřádky ("asked about capacity, Aug
      25") a nešlo rozeznat jeho stranu od naší; štítek vpravo pak nesl
      stav openeru bez toho, aby řekl, čí je. Karta to rozděluje rýhou:
      nahoře on, dole my.

      JEDNA VRSTVA KARTY (vkus V3, žádná karta v kartě): pata není druhá
      karta, je to odsazení pod vlasovou rýhou. Otevřít je ikona 32 bodů
      s dotykem 44 přes ::after (vkus H2), a je z ní odkaz jen tehdy,
      když adresa je a je http(s): cizí databáze nemá právo do obrazovky
      vkládat jiné schéma. Všechen text jde přes esc(), nikdy jako HTML. */
  /** Stav doručení našeho openeru do bubliny (.cas s fajfkami).

      Fajfky jsou SLOUPEC opener_status, ne ozdoba, a čtou se přesně
      tak, jak je čtou messengery: draft ještě neodešel a fajfku nemá
      vůbec, approved čeká ve frontě a má jednu, sent má dvě. Plné dvě
      (.precteno) dostane jen ten opener, na který od nich něco přišlo:
      teprve odpověď je důkaz, že si to někdo přečetl, a tvrdit
      "přečteno" z toho, že jsme odeslali, by byl výmysl o cizí straně.

      Bez sloupce opener_status se nekreslí žádná fajfka ani věta:
      chybějící sloupec není stav doručení, je to nevědomost. */
  function dorucenoHtml(opener, maOdpoved) {
    if (opener === 'draft') return '<span class="cas">not sent yet</span>';
    if (opener === 'approved') {
      return '<span class="cas">queued <i class="fajfky" aria-label="Waiting to go out">&check;</i></span>';
    }
    if (opener === 'sent') {
      return maOdpoved
        ? '<span class="cas">sent <i class="fajfky precteno" aria-label="They answered, so it was read">&check;&check;</i></span>'
        : '<span class="cas">sent <i class="fajfky" aria-label="Sent">&check;&check;</i></span>';
    }
    return '';
  }

  function radekOdpovedi(x) {
    var jmeno = x.full_name || ('Lead ' + (x.id === undefined ? '' : '#' + x.id));
    var odk = ODK();
    var adresa = odk ? odk.odkaz(x.linkedin_url || '') : '';
    var handle = handleZAdresy(adresa);

    var opener = String(x.opener_status || '').toLowerCase();
    var stav = OPENER_VETA[opener] ||
      (opener ? velke(opener) + '.' : stavJmeno(x.stage) + ' in the pipeline.');

    var telo = x.title ? kratce(x.title, 90) : 'No line on this lead yet.';
    var den = x.created_at ? D.datumKratce(String(x.created_at).slice(0, 10)) : '';
    // Přišlo od nich něco? Vlaječka fronty odpovědí, nebo stav cesty
    // REPLIED. Rozhoduje to o plných fajfkách u našeho openeru, viz
    // dorucenoHtml(); obojí je jejich sloupec, nic se nedopočítává.
    var maOdpoved = x.reply_needs_review === true ||
      String(x.stage || '').toUpperCase() === 'REPLIED';

    return '<article class="q-zprava q-karta"><div class="q-karta-telo">' +
      '<header class="q-zprava-hlava">' +
      '<span class="q-avatar">' + esc(iniciala(jmeno)) + '</span>' +
      '<b class="q-zprava-jmeno">' + esc(jmeno) + '</b>' +
      (handle ? '<span class="q-zprava-handle">' + esc(handle) + '</span>' : '') +
      (adresa
        // BUBLINA U IKONY (q-bublina, knihovna.css:2093, značka
        // data-napoveda ze soucastky.js). Odkaz nese jen šipku ven
        // a je to jediná cesta z appky k té konverzaci; aria-label
        // mluví k odečítači, bublina k oku.
        ? '<a class="q-btn holy ikona q-zprava-otevrit" href="' + esc(adresa) + '"' +
          ' target="_blank" rel="noopener noreferrer"' +
          ' data-napoveda="Open the thread in LAutomation"' +
          ' aria-label="Open ' + esc(jmeno) + '">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">' +
          '<path d="M7 17 17 7M9 7h8v8"/></svg></a>'
        : '') +
      '</header>' +
      '<div class="q-chat" role="list" aria-label="Thread with ' + esc(jmeno) + '">' +
      '<div class="q-chat-radek moje" role="listitem">' +
      '<span class="q-chat-bublina">' + esc(stav) + dorucenoHtml(opener, maOdpoved) +
      '</span></div>' +
      '<div class="q-chat-radek cizi" role="listitem">' +
      '<span class="q-chat-bublina">' + esc(telo) +
      (den ? '<span class="cas">' + esc(den) + '</span>' : '') +
      '</span></div>' +
      '</div>' +
      '</div></article>';
  }

  function vykresliOdpovedi(el, o) {
    pis(el, 'repNCeka', D.cislo(o.pocty.ceka));
    pis(el, 'repNOdpoved', D.cislo(o.pocty.odpoved));
    pis(el, 'repNKoncept', D.cislo(o.pocty.koncept));

    slozeni(q(el, 'repSeznam'), o.seznam.length
      ? o.seznam.map(radekOdpovedi).join('')
      : '<div class="pod mt1">Nothing is waiting for an answer.</div>');

    // BOK 1: rozpad openerů. Pevné pořadí jejich cesty a všechny tři
    // řádky pokaždé, i s nulami: mizející řádek by vypadal jako vada
    // obrazovky, kdežto nula je odpověď. Když sloupec v jejich schématu
    // není, řekne se to jednou větou místo tří nul, protože tři nuly by
    // tvrdily, že žádný opener neleží, a to modul neví.
    slozeni(q(el, 'repOtOpener'), o.maOpener
      ? OPENERY.map(function (s) {
          return radekHodnoty(s.jm, D.cislo(o.openery[s.id]), 'tab');
        }).join('')
      : '<div class="pod">Their leads table has no opener_status column.</div>');

    // BOK 2: co z odpovědí bylo. Dvě čísla stačí, dál už zakázka žije
    // u nás.
    slozeni(q(el, 'repOtCesta'),
      radekHodnoty('Replied', D.cislo(o.pocty.odpoved), 'tab') +
      radekHodnoty('Closed', D.cislo(o.pocty.zavreno), 'tab'));
  }

  var posledniOdpovedi = null;

  function kresliOdpovedi(el) {
    // VRÁCENO Z MAINU. Bez _lauRedraw nemá tlačítko "Zkus znovu" co
    // překreslit: retry volá jen el._lauRedraw(el) a cache paměti,
    // takže bez téhle vazby by tlačítko udělalo jedině zapomen('')
    // a obrazovka by zůstala ve stejném stavu. Překreslení tady není
    // opakování téhož: obrazovka čte místní model, který se mezitím
    // synchronizuje obchodní vrstvou, takže vezme čerstvá data.
    el._lauRedraw = kresliOdpovedi;
    var s = spojeni();
    // VRÁCENO Z MAINU, ALE S OPRAVOU, KTEROU MAIN NEMOHL POTŘEBOVAT.
    // kresliOdpovedi() v téhle verzi nečte ze sítě vůbec, jen místní model
    // li_leads, takže je hotová hned a synchronně. "loading" by tu bylo
    // lež, protože se nikdy nic nenačte, a "unavailable" lež opačná.
    // Jediný pravdivý stav je ready, a proto se píše rovnou, ne až v
    // odpovědi na dotaz, který v téhle verzi větve neexistuje.
    stavCteni(el, 'ready');
    kresliChip(el, !!s);
    kresliMujOdpovedi(el);
    ukaz(el, 'nacti', false);
    ukaz(el, 'prazdno', false);
    uklidChybu(el);
  }

  O['automation-replies'] = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var t = e.target.closest('[data-akce]');
        if (!t) return;
        if (t.dataset.akce === 'app') otevriApp(spojeni());
        if (obsluzMistni(el, t)) return;
      });
    },

    kresli: kresliOdpovedi
  };

  // ============================================================
  // MÍSTNÍ LI MODEL (F3, větev automatizace-linkedin)
  //
  // db.li_* existují od VERZE 18 jako prázdná pole. Všechny zápisy
  // jdou přes D.zmen(), takže platí hned v přístroji; do fronty se
  // dostanou samy, až se kolekce zapojí do KOLEKCE_NAHORU
  // (srovnejStin porovnává jen je). Do té doby je to lokální práce,
  // která nikam nevolá a nic nerozbíjí: sklad o li_* neví a síť se
  // kvůli nim neptá. Id staví liId() ve tvaru data.js:5943.
  //
  // PRAVIDLO DVOU PISATELŮ (0015 hlavička). Časové značky akcí,
  // heartbeat a pokusy píše jen pomocník: čtou se přímým dotazem do
  // paměti modulu (ctiTep níž), nikdy do dat, takže je upload nemůže
  // přepsat starou kopií. Sdílené stage a status mapují oba; po
  // každém odeslání běží stažení, takže okno závodu je vteřinové.
  //
  // NOVÉ KLÍČE data-p (mujSeznam, mujFronta, mujUcty, mujOdpovedi) se
  // píšou VŽDYCKY, i jako prázdný řetězec: prázdný bok schová pravidlo
  // :has() ve stylech obrazovek, takže prázdný model nemění rozvržení
  // a brány měří totéž co dosud.
  // ============================================================

  function liDb() { return (D && D.db) || null; }

  function liArr(kolekce) {
    var db = liDb();
    var p = db ? db[kolekce] : null;
    return Array.isArray(p) ? p : [];
  }

  function liNajdi(kolekce, id) {
    return liArr(kolekce).find(function (x) { return x && x.id === id; }) || null;
  }

  function liId(prefix) {
    return String(prefix) + Date.now().toString(36) +
      Math.floor(Math.random() * 900 + 100);
  }

  function liNorm(s) {
    return String(s || '').trim().toLowerCase();
  }

  function liJa() {
    var u = window.Etalon.ucet;
    var who = u && u.kdo ? u.kdo() : null;
    return who && (who.uid || who.mail) || '';
  }

  /* Převzetí viditelné cizí fronty do místního modelu. Duplicity se
     poznají podle profilu (normalizovaná adresa), ne podle jména:
     dvě firmy se mohou jmenovat stejně, jeden profil patří jednomu
     člověku. První účet vznikne sám jako 'moje': bez schránky by
     nešlo nic zařadit a zakládat schránku formulářem je práce pro
     vlnu správy účtů, ne pro převzetí. */
  function prevezmiFrontu() {
    var externi = Array.isArray(posledniLeady) ? posledniLeady : [];
    if (!externi.length) {
      rekni('Nothing to take over, the queue is empty.');
      return;
    }
    var vysledek = D.zmen(function (db) {
      if (!Array.isArray(db.li_companies)) db.li_companies = [];
      if (!Array.isArray(db.li_leads)) db.li_leads = [];
      if (!Array.isArray(db.li_accounts)) db.li_accounts = [];
      var firmy = db.li_companies, lide = db.li_leads, ucty = db.li_accounts;
      var hotovo = { firem: 0, lidi: 0, preskoceno: 0 };
      var profily = {};
      lide.forEach(function (l) {
        var u = liNorm(l && l.linkedin_url);
        if (u) profily[u] = true;
      });
      /* Rozdeleni mezi schranky: kazdy lead jde aktivnimu uctu se shodnym
         segmentem, ktery ma nejmene leadu. Tri lide, tri fronty, zadna
         duplicita: unikat v databazi to jisti i po zapojeni sync. */
      var aktivni = ucty.filter(function (u) { return u && u.id && u.active !== false; });
      if (!aktivni.length) {
        var prvni = { id: 'moje', label: 'My mailbox', active: true, autopilot: false };
        ucty.push(prvni);
        aktivni.push(prvni);
      }
      function vyberUcet(segment) {
        var kandidati = aktivni.filter(function (u) {
          var segmenty = Array.isArray(u.segments) ? u.segments : [];
          return !segmenty.length || segmenty.indexOf(segment) >= 0;
        });
        if (!kandidati.length) kandidati = aktivni;
        var vitez = kandidati[0], nejmene = Infinity;
        kandidati.forEach(function (u) {
          var pocet = 0;
          lide.forEach(function (l) { if (l && l.account === u.id) pocet++; });
          if (pocet < nejmene) { nejmene = pocet; vitez = u; }
        });
        return vitez;
      }
      externi.forEach(function (x) {
        if (!x || typeof x !== 'object') return;
        var profil = liNorm(x.linkedin_url);
        if (profil && profily[profil]) { hotovo.preskoceno++; return; }
        var firma = (x.company && typeof x.company === 'object') ? x.company : null;
        var nazev = (firma && firma.name) || x.full_name || '';
        if (!liNorm(nazev)) { hotovo.preskoceno++; return; }
        var radek = null;
        var norma = liNorm(nazev);
        for (var i = 0; i < firmy.length; i++) {
          if (firmy[i] && liNorm(firmy[i].name) === norma) { radek = firmy[i]; break; }
        }
        if (radek && radek.excluded === true) { hotovo.preskoceno++; return; }
        if (!radek) {
          radek = {
            id: liId('lc'), name: nazev, name_norm: norma, country: 'CZ',
            segment: (firma && firma.segment) || 'admin', target: null,
            ico: '', nace: '', region: '', city: '',
            job_title: (firma && firma.job_title) || '',
            job_url: (firma && firma.job_url) || '',
            job_salary_min: 0, job_posted: null, score: 0,
            excluded: false, excluded_why: ''
          };
          firmy.push(radek);
          hotovo.firem++;
        }
        if (profil) profily[profil] = true;
        lide.push({
          id: liId('ll'), company_id: radek.id,
          full_name: x.full_name || '', title: x.title || '',
          linkedin_url: x.linkedin_url || '', xray_url: x.xray_url || '',
          stage: x.stage || 'NEW', variant: 'A',
          account: vyberUcet(radek.segment).id,
          opener: '', opener_status: 'draft',
          reply_needs_review: false, profile_needs_review: !x.linkedin_url,
          meeting_at: null, won_at: null, note: ''
        });
        hotovo.lidi++;
      });
      return hotovo;
    });
    Z.cvak('tik');
    rekni('Took over ' + D.cislo(vysledek.lidi) + ' leads from ' +
      D.cislo(vysledek.firem) + ' firms, ' +
      D.cislo(vysledek.preskoceno) + ' skipped as duplicates.');
  }

  /* Jeden místní lead najít a přepsat. Vrací větu pro rekni(). */
  function mistniUprav(id, fn, hlaska) {
    var ok = D.zmen(function (db) {
      var lide = Array.isArray(db.li_leads) ? db.li_leads : [];
      for (var i = 0; i < lide.length; i++) {
        if (lide[i] && lide[i].id === id) { fn(lide[i], db); return true; }
      }
      return false;
    });
    if (ok) {
      Z.cvak('tik');
      if (hlaska) rekni(hlaska);
    } else {
      rekni('That lead is not here anymore.');
    }
  }

  function mistniFirma(db, lead) {
    var firmy = (db && Array.isArray(db.li_companies)) ? db.li_companies : [];
    for (var i = 0; i < firmy.length; i++) {
      if (firmy[i] && firmy[i].id === (lead && lead.company_id)) return firmy[i];
    }
    return null;
  }
  function firmaVyloucena(db, lead) {
    var firma = mistniFirma(db, lead);
    return !!firma && firma.excluded === true;
  }

  /* Vyřazení s důvodem: lead se zavře a firma se označí, aby ji příští
     hledání nehledalo a nevyřazovalo znovu. */
  function vyradMistniho(id, duvod) {
    mistniUprav(id, function (x, db) {
      x.stage = 'CLOSED';
      var f = mistniFirma(db, x);
      if (f) {
        f.excluded = true;
        if (duvod) f.excluded_why = String(duvod).slice(0, 140);
      }
    }, 'Excluded. The firm will be skipped by the next hunt.');
  }

  /* Zařazení do fronty s místní pojistkou proti dvojkliku. Stejnou
     pojistku drží databáze unikátním indexem, takže dvojité odeslání
     nehrozí ani po zapojení sync: fronta smí přetékat, strop hlídá
     databáze a pomocník.
     Ruční odpověď vzniká po zkontrolování textu rovnou jako pending.
     Automaticky připravené zprávy zůstávají navrh do kliknutí Approve. */
  function zaradDoFronty(account, kind, leadIds, text, manualReply) {
    if (!access.guard()) return;
    var mailbox = liNajdi('li_accounts', account);
    if (!mailbox || mailbox.active === false) { rekni('Choose an active mailbox first.'); return; }
    if (kind === 'message' && (!String(text || '').trim() || String(text).length > 2000)) { rekni('The message must contain 1 to 2000 characters.'); return; }
    var ja = liJa();
    var den = D.den(D.dnes());
    var vysledek = D.zmen(function (db) {
      if (!Array.isArray(db.li_jobs)) db.li_jobs = [];
      var hotovo = { pridano: 0, preskoceno: 0 };
      leadIds.forEach(function (lid) {
        var lead = liNajdi('li_leads', lid);
        var firma = lead ? mistniFirma(db, lead) : null;
        if (kind === 'message' && !manualReply && duvodBlokaceKonceptu(lead)) { hotovo.preskoceno++; return; }
        if (!lead || lead.stage === 'CLOSED' || (firma && firma.excluded === true) || lead.profile_needs_review || !/^https:\/\/(www\.)?linkedin\.com\/in\/[^/?#]+/i.test(lead.linkedin_url || '') || (kind === 'invite' && lead.stage !== 'NEW')) { hotovo.preskoceno++; return; }
        var dupl = db.li_jobs.some(function (j) {
          return j && j.account === account && j.kind === kind && j.lead_id === lid &&
            (j.status === 'navrh' || j.status === 'pending' || j.status === 'running');
        });
        if (dupl) { hotovo.preskoceno++; return; }
        var uloha = {
          id: liId('lj'), account: account, kind: kind, lead_id: lid,
          payload: {}, status: manualReply ? 'pending' : 'navrh', attempts: 0, last_error: '',
          requested_by: ja, kdy: den
        };
        if (text) uloha.payload = { text: String(text) };
        if (manualReply) uloha.payload.manual_reply = true;
        db.li_jobs.push(uloha);
        hotovo.pridano++;
      });
      return hotovo;
    });
    if (!vysledek) { rekni('Could not queue the job.'); return; }
    Z.cvak('tik');
    rekni('Queued ' + D.cislo(vysledek.pridano) + (manualReply ? ' approved message(s), ' : ' draft(s), ') +
      D.cislo(vysledek.preskoceno) + ' skipped.');
  }

  /* Dávka z nových: místní leady ve stavu NEW s profilem, po účtech
     podle segmentu firmy, každý do odhadu stropu 15 minus čekající.
     Skutečný strop drží databáze a pomocník; fronta smí přetékat. */
  function pripravDavku() {
    var den = D.den(D.dnes());
    var vysledek = D.zmen(function (db) {
      if (!Array.isArray(db.li_jobs)) db.li_jobs = [];
      var ucty = (Array.isArray(db.li_accounts) ? db.li_accounts : [])
        .filter(function (u) { return u && u.id && u.active !== false; });
      if (!ucty.length) return { pridano: 0, preskoceno: 0, bezUctu: true };
      var hotovo = { pridano: 0, preskoceno: 0, bezUctu: false };
      var lide = Array.isArray(db.li_leads) ? db.li_leads : [];
      lide.forEach(function (x) {
        if (!x || x.stage !== 'NEW' || !x.linkedin_url || x.profile_needs_review) return;
        var firma = mistniFirma(db, x);
        if (firma && firma.excluded === true) { hotovo.preskoceno++; return; }
        var ucet = x.account ? ucty.find(function (u) { return u.id === x.account; }) : null;
        if (x.account && !ucet) { hotovo.preskoceno++; return; }
        if (!ucet && firma) {
          ucty.forEach(function (u) {
            if (ucet) return;
            var segmenty = Array.isArray(u.segments) ? u.segments : [];
            if (!segmenty.length || segmenty.indexOf(firma.segment) >= 0) ucet = u;
          });
        }
        if (!ucet) { hotovo.preskoceno++; return; }
        x.account = ucet.id;
        var ceka = 0;
        db.li_jobs.forEach(function (j) {
          if (j && j.account === ucet.id && j.kind === 'invite' &&
            (j.status === 'navrh' || j.status === 'pending' || j.status === 'running')) ceka++;
        });
        if (ceka >= LIMITY_VYCHOZI.invite) { hotovo.preskoceno++; return; }
        var dupl = db.li_jobs.some(function (j) {
          return j && j.account === ucet.id && j.kind === 'invite' && j.lead_id === x.id &&
            (j.status === 'navrh' || j.status === 'pending' || j.status === 'running');
        });
        if (dupl) { hotovo.preskoceno++; return; }
        db.li_jobs.push({
          id: liId('lj'), account: ucet.id, kind: 'invite', lead_id: x.id,
          payload: {}, status: 'navrh', attempts: 0, last_error: '',
          requested_by: liJa(), kdy: den
        });
        hotovo.pridano++;
      });
      return hotovo;
    });
    Z.cvak('tik');
    if (vysledek.bezUctu) {
      rekni('Add an active sender in Accounts first.');
      return;
    }
    rekni('Batch ready: ' + D.cislo(vysledek.pridano) + ' invites queued, ' +
      D.cislo(vysledek.preskoceno) + ' skipped.');
  }

  function prepniUcet(id, pole) {
    var ok = D.zmen(function (db) {
      var ucty = Array.isArray(db.li_accounts) ? db.li_accounts : [];
      for (var i = 0; i < ucty.length; i++) {
        if (ucty[i] && ucty[i].id === id && (pole === 'autopilot' || pole === 'active')) {
          ucty[i][pole] = !ucty[i][pole];
          return ucty[i][pole];
        }
      }
      return null;
    });
    if (ok === null || ok === false) {
      if (ok === null) rekni('That mailbox is not here anymore.');
      return;
    }
    Z.cvak('tik');
    rekni(pole === 'autopilot'
      ? (ok ? 'Autopilot on. The helper takes the queue itself.' : 'Autopilot off. Only manual batches go out.')
      : (ok ? 'Mailbox active.' : 'Mailbox paused.'));
  }

  /* ---------- TEP POMOCNÍKA (paměť modulu, ne data) ----------
     worker_seen_at píše jen pomocník a není ve SLOUPCE_NAHORU, takže
     se čte přímým dotazem na vlastní projekt přes Etalon.ucet.
     Bez relace a bez tabulky (404) je odpověď null, ne chyba: brány
     měří bez přihlášení a konzole musí zůstat čistá. Paměť na minutu. */
  var TEP_STOJI = 60000;
  var tepPamet = null;
  var posledniTep = null;

  function ctiTep() {
    var u = window.Etalon.ucet || null;
    if (!u || !u.adresa || !u.token) return Promise.resolve(null);
    var url, token;
    try {
      url = u.adresa();
      token = u.token();
    } catch (e) {
      return Promise.resolve(null);
    }
    if (!url || !token) return Promise.resolve(null);
    if (tepPamet && Date.now() - tepPamet.kdy < TEP_STOJI) return tepPamet.slib;
    var p = { kdy: Date.now(), slib: null };
    p.slib = window.fetch(url + '/rest/v1/li_accounts?select=id,worker_seen_at,worker_status&active=eq.true', {
      headers: { apikey: u.klic(), Authorization: 'Bearer ' + token }
    }).then(function (r) {
      if (!r.ok) return null;
      return r.json().then(function (j) {
        return Array.isArray(j) ? j : null;
      }, function () { return null; });
    }, function () { return null; }).then(function (radky) {
      if (radky) p.kdy = Date.now();
      else if (tepPamet === p) tepPamet = null;
      return radky;
    });
    tepPamet = p;
    return p.slib;
  }

  /** Primy dotaz na VLASTNI projekt pres prihlaseni v appce
      (Etalon.ucet), stejny vzor jako ctiTep vys. Audit li_actions
      a nastaveni li_settings se nesynchronizuji skladem, takze se
      ctou tudy. Bez relace nebo pri chybe vrati prazdno, ne chybu:
      brany meri bez prihlaseni a konzole musi zustat cista. */
  function dotazVlastni(path) {
    // POJISTKA VRATENA Z MAINU. Větev tady vracela resolve([]), čili
    // "server nemá nic". Nepřihlášený se ale neptal serveru, a prázdná
    // fronta tak vypadala stejně jako prázdná fronta opravdu, jenže
    // pravda je opačná: číst nebylo. Main to odmítal, a proto se
    // vetaChyby() ptá na unavailable první větou.
    var u = window.Etalon.ucet || null, scope = kontext();
    if (!u || !u.mam || !u.mam() || !u.adresa || !u.token || !u.klic) return Promise.reject({ unavailable: true });
    var url, token;
    try {
      url = u.adresa();
      token = u.token();
    } catch (e) {
      return Promise.reject({ unavailable: true });
    }
    if (!url || !token) return Promise.reject({ unavailable: true });
    return dotaz({ url: url, key: token, apikey: u.klic(), scope: scope }, path).then(function (res) {
      return pole(res);
    });
  }

  function vetaTepe(radky) {
    if (!radky) return '';
    if (!radky.length) return 'Helper has no mailbox to watch.';
    return radky.map(function (r) {
      r = r || {};
      var seen = new Date(r.worker_seen_at || '').getTime();
      var age = Date.now() - seen;
      var recent = isFinite(age) && age < 10 * 60000;
      var last = isFinite(seen) ? new Date(seen).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : 'never';
      var label = radky.length > 1 ? 'Helper ' + String(r.id || '') : 'Helper';
      if (!recent) return label + ' is quiet; status is stale. Last seen ' + last + '.';
      var status = String(r.worker_status || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      var state;
      if (/vyhledavani bezi/.test(status)) state = 'is discovering leads; no LinkedIn messages are sent';
      else if (/vyhledavani/.test(status)) state = 'is in discovery-only mode; no LinkedIn messages are sent';
      else if (/nahled|nanecisto|dry.?run/.test(status)) state = 'is online in dry run; nothing is sent';
      else if (/checkpoint|overeni|overit|challenge/.test(status)) state = 'is paused for LinkedIn verification; check the helper';
      else if (/chyba|error|failed/.test(status)) state = 'reports an error; check the helper';
      else if (/pracovni dob|working hours/.test(status)) state = 'is waiting for working hours';
      else if (/fronta prazdna|queue empty/.test(status)) state = 'is online; the queue is empty';
      else if (/odeslano|sent/.test(status)) state = 'is online; check Sends for confirmed deliveries';
      else if (/brzda|stop|paused/.test(status)) state = 'is paused';
      else state = 'is online; delivery is confirmed separately in Sends';
      return label + ' ' + state + '. Last seen ' + last + '.';
    }).join(' ');
  }

  /* ---------- ŘÁDKY MÍSTNÍCH SEKCÍ ----------
     Všechno přes esc(): jména firem a poznámky píše člověk, ne my.
     Akční štítky jsou rodina q-chip klik jako filtry výš: stejný
     vzhled, stejná výška, stejné chování. */
  function cipAkce(akce, id, text, zapnuto) {
    return '<button class="q-chip klik' + (zapnuto ? ' akcent' : '') + '" type="button"' +
      ' data-akce="' + akce + '" data-id="' + esc(id) + '"' +
      ' aria-pressed="' + (zapnuto ? 'true' : 'false') + '">' + esc(text) + '</button>';
  }

  // Research is presented as attributed evidence, never as a confirmed profile
  // or an already approved message. Unknown shapes remain absent, not invented.
  function zdrojLeadu(source, fallbackTitle) {
    if (typeof source === 'string') source = {url:source};
    if (!source || typeof source !== 'object') return '';
    var odk = ODK();
    var adresa = odk ? odk.odkaz(source.url || source.source_url || '') : '';
    if (!adresa) return '';
    var url;
    try {
      url = new URL(adresa);
      if (url.username || url.password) return '';
    } catch (e) { return ''; }
    var title = source.title || fallbackTitle || url.hostname;
    return '<a href="' + esc(adresa) + '" target="_blank" rel="noopener noreferrer">' + esc(title) + '</a>' +
      (source.quote ? '<p class="pod">' + esc(source.quote) + '</p>' : '');
  }

  function detailLeadu(lead, company) {
    if (!company) company = liNajdi('li_companies', lead.company_id);
    var data = lead.data || {}, companyData = company && company.data || {};
    var analysis = data.analysis || {}, html = '';
    var research = data.profileResearch || {}, personalization = data.personalization || {};
    var blocked = duvodBlokaceKonceptu(lead);
    if (blocked) html += '<h4>Research incomplete</h4><p class="pod">' + esc(blocked) + '</p>';
    if (research.status === 'verified') {
      html += '<h4>Fetched LinkedIn profile</h4><p class="pod">' + esc([research.full_name, research.current_company].filter(Boolean).join(', ')) + '</p>';
      if (research.fetched_at) html += '<p class="pod">Fetched: ' + esc(research.fetched_at) + '</p>';
      html += zdrojLeadu(research.url, 'Profile source');
      var facts = Array.isArray(research.facts) ? research.facts : [];
      html += facts.map(function (fact) {
        if (!fact || !fact.quote) return '';
        return '<div class="mt1"><p class="pod">' + esc(fact.text || '') + '</p>' +
          '<blockquote>' + esc(fact.quote) + '</blockquote>' + zdrojLeadu(fact.source_url, 'Quoted source') + '</div>';
      }).join('');
      if (research.text) html += '<details><summary>Fetched profile text</summary><p class="pod" style="white-space:pre-wrap">' + esc(research.text) + '</p></details>';
    } else if (research.error) html += '<p class="pod">Profile research: ' + esc(research.error) + '</p>';
    if (personalization.reason) html += '<h4>Why this service</h4><p class="pod">' + esc(personalization.service_id || '') + ': ' + esc(personalization.reason) + '</p>';
    var person = [lead.full_name, lead.title, company && company.name].filter(Boolean).join(', ');
    html += '<p class="pod">' + esc(person || 'Person details are incomplete.') + '</p>';
    var profile = zdrojLeadu(lead.linkedin_url, lead.profile_needs_review ? 'Candidate LinkedIn profile (review required)' : 'LinkedIn profile');
    if (profile) html += '<p class="pod">' + profile + '</p>';
    else html += '<p class="pod">Profile still needs to be found and confirmed in Leads.</p>';
    if (analysis.summary) html += '<h4>Why this lead</h4><p class="pod">' + esc(analysis.summary) + '</p>';
    if (analysis.pain) html += '<p class="pod">Potential need: ' + esc(analysis.pain) + '</p>';
    if (analysis.offer_angle) html += '<p class="pod">Proposed approach: ' + esc(analysis.offer_angle) + '</p>';
    var observations = Array.isArray(analysis.observations) ? analysis.observations : [];
    if (observations.length) html += '<h4>Research notes</h4>' + observations.map(function (o) {
      if (typeof o === 'string') return '<p class="pod">' + esc(o) + '</p>';
      if (!o || !o.text) return '';
      return '<p class="pod">' + esc(o.text) + '</p>' + zdrojLeadu(o, 'Source');
    }).join('');
    var audit = Array.isArray(companyData.audit) ? companyData.audit : [];
    if (audit.length) html += '<h4>Website checks</h4>' + audit.map(function (a) {
      var text = typeof a === 'string' ? a : a && (a.veta || a.text || a.finding);
      return text ? '<p class="pod">' + esc(text) + '</p>' : '';
    }).join('');
    var sources = Array.isArray(data.sources) ? data.sources : [];
    var sourceHtml = sources.map(function (source) { var link = zdrojLeadu(source); return link ? '<div class="pod">' + link + '</div>' : ''; }).join('');
    var website = zdrojLeadu(companyData.website, 'Company website');
    var job = zdrojLeadu(company && company.job_url, 'Job listing');
    if (sourceHtml || website || job) html += '<h4>Sources</h4>' + sourceHtml + (website ? '<p class="pod">' + website + '</p>' : '') + (job ? '<p class="pod">' + job + '</p>' : '');
    if (!analysis.summary && !observations.length && !audit.length && !sourceHtml) html += '<p class="pod">No research evidence has been saved for this lead yet.</p>';
    var missing = Array.isArray(analysis.missing) ? analysis.missing : [];
    if (missing.length || data.draft_error) html += '<h4>Needs review</h4><p class="pod">' + esc(missing.join('; ')) + (missing.length && data.draft_error ? '. ' : '') + esc(data.draft_error || '') + '</p>';
    if (lead.opener) html += '<h4>' + (lead.opener_status === 'approved' ? 'Approved message' : lead.opener_status === 'sent' ? 'Sent opener' : 'Draft message, not approved') + '</h4><p class="pod" style="white-space:pre-wrap">' + esc(lead.opener) + '</p>';
    else html += '<p class="pod">No message draft yet. The research must contain enough evidence before preparing one.</p>';
    return '<details class="li-lead-detail mt1"><summary>Research and message draft</summary><div class="mt1">' + html + '</div></details>';
  }

  function duvodBlokaceKonceptu(lead) {
    var data = lead && lead.data || {};
    if (!data.researched_at) return '';
    if (data.research_version !== 'profile-personalization-v1') return 'Outdated automatic draft: this message was not personalized from a fetched LinkedIn profile. New research is required before approval or sending.';
    if (!data.profileResearch || data.profileResearch.status !== 'verified') return 'A verified LinkedIn profile analysis is required before approval or sending.';
    if (!data.personalization || data.personalization.status !== 'ready') return 'Personalization is incomplete. A supported service recommendation and message are required.';
    if (data.draft_error) return String(data.draft_error);
    return '';
  }

  function radekMistniho(x, dnu) {
    var jmeno = (dnu && dnu.name) || x.full_name || 'Unnamed';
    var pod = [];
    if (x.full_name && dnu && dnu.name) pod.push(x.full_name);
    if (x.note) pod.push(x.note);
    return '<div class="q-polozka" data-radek="li_leads:' + esc(x.id) + '">' +
      '<span class="telo"><span class="jmeno">' + esc(jmeno) + '</span>' +
      (pod.length ? '<span class="druhy">' + esc(pod.join(', ')) + '</span>' : '') +
      '</span><span class="akce"><span class="q-chip mala">' +
      esc(stavJmeno(x.stage)) + '</span>' +
      // LEAD NA ZAKAZKU. Radek, ktery jeste neni zakazkou. Pridava se
      // jen mistnimu leadu, protoze RPC bezi v nasem projektu a pracuje
      // s nasimi li_leads, ne s cizi frontou nad obrazovkou.
      cipAkce('mujZakazka', x.id, 'Make it a job', false) +
      '</span></div>' + detailLeadu(x, dnu);
  }

  function jmenoMistniho(id) {
    var nalezeno = '';
    liArr('li_leads').forEach(function (x) {
      if (x && x.id === id) {
        var f = null, firmy = liArr('li_companies');
        for (var i = 0; i < firmy.length; i++) {
          if (firmy[i] && firmy[i].id === x.company_id) { f = firmy[i]; break; }
        }
        nalezeno = (f && f.name) || x.full_name || 'Unnamed';
      }
    });
    return nalezeno;
  }

  function druhUlohy(kind) {
    if (kind === 'invite') return 'Invite';
    if (kind === 'message') return 'Message';
    if (kind === 'resolve') return 'Resolve';
    return 'Sync';
  }

  function radekUlohy(j) {
    var akce = (j.status === 'navrh')
      ? cipAkce('mujPoslat', j.id, j.kind === 'message' ? 'Approve & queue message' : 'Queue', false) +
        cipAkce('mujZrusit', j.id, 'Cancel', false)
      : ((j.status === 'pending')
        ? cipAkce('mujZrusit', j.id, 'Cancel', false)
        : ((j.status === 'failed')
          ? (j.dispatch_outcome === 'uncertain' ? '<span class="pod">Check LinkedIn delivery</span>' : cipAkce('mujVratit', j.id, 'Retry draft', false)) : ''));
    return '<div class="q-polozka" data-radek="li_jobs:' + esc(j.id) + '">' +
      '<span class="telo"><span class="jmeno">' + esc(druhUlohy(j.kind)) + '</span>' +
      '<span class="druhy">' + esc(jmenoMistniho(j.lead_id)) +
      (j.requested_by ? ', ' + esc(j.requested_by) : '') +
      (j.last_error ? ', ' + esc(String(j.last_error).slice(0, 60)) : '') +
      '</span>' + (j.payload && j.payload.text ? '<span class="druhy">' + esc(j.payload.text) + '</span>' : '') + '</span><span class="akce"><span class="q-chip mala">' +
      esc(j.status) + '</span>' + akce + '</span></div>';
  }

  function radekUctuMistniho(u, ceka) {
    var podpis = (u.data && u.data.podpis) || '';
    return '<div class="q-polozka" data-radek="li_accounts:' + esc(u.id) + '">' +
      '<span class="telo"><span class="jmeno">' + esc(u.label || u.id) + '</span>' +
      '<span class="druhy">' + D.cislo(ceka) + ' waiting in queue</span>' +
      '</span><span class="akce">' +
      cipAkce('mujAutopilot', u.id, 'Autopilot', !!u.autopilot) +
      cipAkce('mujAktivni', u.id, 'Active', u.active !== false) +
      cipAkce('mujPodpis', u.id, 'Signature', !!podpis) +
      cipAkce('mujBind', u.id, 'Use my account', false) +
      '</span></div>';
  }

  /* ---------- KRESLENÍ MÍSTNÍCH SEKCÍ ----------
     Každá píše svůj klíč VŽDYCKY, i prázdný: prázdný bok schová
     pravidlo :has() ve stylech a rozvržení se nehne. */
  function kresliMujSeznam(el) {
    var lide = liArr('li_leads').filter(function (x) {
      return x && x.id && x.stage !== 'CLOSED';
    });
    var firmy = {};
    liArr('li_companies').forEach(function (f) {
      if (f && f.id) firmy[f.id] = f;
    });
    slozeni(q(el, 'mujSeznam'), lide.length
      ? lide.slice(0, 50).map(function (x) {
          return radekMistniho(x, firmy[x.company_id] || null);
        }).join('') +
        (lide.length > 50
          ? '<div class="pod mt1">Showing 50 of ' + D.cislo(lide.length) + '.</div>'
          : '')
      : '');
    obnovEditor(el);
  }

  function kresliMujFronta(el) {
    var ulohy = liArr('li_jobs').filter(function (j) {
      return j && (j.status === 'navrh' || j.status === 'pending' ||
        j.status === 'running' || j.status === 'failed');
    });
    slozeni(q(el, 'mujFronta'), ulohy.length
      ? ulohy.slice(0, 30).map(radekUlohy).join('')
      : '');
    obnovEditor(el);
  }

  function kresliMujUcty(el) {
    var ucty = liArr('li_accounts');
    var ulohy = liArr('li_jobs');
    var veta = posledniTep ? vetaTepe(posledniTep) : '';
    slozeni(q(el, 'mujUcty'), ucty.length
      ? (veta ? '<div class="pod">' + esc(veta) + '</div>' : '') +
        ucty.map(function (u) {
          var ceka = 0;
          ulohy.forEach(function (j) {
            if (j && j.account === u.id &&
              (j.status === 'pending' || j.status === 'running')) ceka++;
          });
          return radekUctuMistniho(u, ceka);
        }).join('')
      : '');
    obnovEditor(el);
  }

  function kresliMujOdpovedi(el) {
    var lide = liArr('li_leads');
    var koncepty = lide.filter(function (x) {
      return x && x.opener_status === 'draft' && x.opener &&
        x.stage === 'ACCEPTED' && !x.reply_needs_review && !duvodBlokaceKonceptu(x);
    });
    var kod = koncepty.slice(0, 20).map(function (x) {
        var f = null, firmy = liArr('li_companies');
        for (var i = 0; i < firmy.length; i++) {
          if (firmy[i] && firmy[i].id === x.company_id) { f = firmy[i]; break; }
        }
        var data = x.data || {}, analysis = data.analysis || {};
        var kdo = [x.full_name, x.title, f && f.name].filter(Boolean).join(' · ') || 'Unnamed lead';
        var duvod = analysis.summary || (data.personalization && data.personalization.reason) || '';
        return '<article class="q-karta li-review-card" data-radek="li_leads:' + esc(x.id) + '"><div class="q-karta-telo">' +
          '<div class="li-review-head"><span><b>' + esc(kdo) + '</b>' +
          (duvod ? '<span class="pod">' + esc(duvod) + '</span>' : '') + '</span>' +
          '<span class="q-chip mala uspech"><i class="tecka"></i>Connection verified</span></div>' +
          '<div class="li-review-message">' + esc(x.opener) + '</div>' +
          '<div class="li-review-actions">' +
          cipAkce('mujSchvalit', x.id, 'Approve & send', false) +
          cipAkce('mujUpravit', x.id, 'Edit', false) +
          cipAkce('mujZamitnout', x.id, 'Reject', false) +
          '</div></div></article>';
      }).join('');
    pis(el, 'mujKontrolaPocet', D.cislo(koncepty.length));
    slozeni(q(el, 'mujOdpovedi'), kod ||
      '<div class="prazdno li-review-empty"><b>Nothing needs your decision.</b>' +
      '<span>The automation keeps finding people, researching them, sending invitations and checking accepted connections. A message appears here only when it is ready.</span></div>');
    obnovEditor(el);
  }

  /* ---------- ŘÁDKOVÝ EDITOR ----------
     Poznámka, text openeru, důvod vyřazení a text odpovědi se píšou
     do řádku, ne do dialogu: dialog by zakryl seznam, ze kterého se
     vychází. Rozepsaný text drží koncept v paměti modulu, takže ho
     překreslení z cizí změny nesmaže: po překreslení se otevřený
     editor postaví znovu i s konceptem. Uložení i zrušení končí
     překreslením (uložení datovou změnou, zrušení prázdnou).

     POLE MÁ VLASTNI JMENO, NE JMENO ŘÁDKU. Titulek sedí v sousedním
     <span class="jmeno"> a ten v AX není součástí jména sousedního
     pole: jméno se počítá jen z labelu, aria-labelu a vlastního
     obsahu textarea. Změřeno v Chromiu přes Accessibility.getPartialAXTree
     nad markupem z této funkce: bez aria-label vrátí pole prázdné
     jméno, s ním "Opener text". Vnoření do řádku sdružení nedělá, a
     label tu být nemůže, protože textarea není uvnitř labelu a řádek
     je tlačítko, do něhož label nepatří. */
  var otevrenyEditor = null;

  function otevriEditor(el, kolekce, id, pole, titulek, hodnota) {
    otevrenyEditor = { kolekce: kolekce, id: id, pole: pole, koncept: hodnota || '' };
    var radek = el ? el.querySelector('[data-radek="' + kolekce + ':' + id + '"]') : null;
    if (!radek) { otevrenyEditor = null; return; }
    radek.innerHTML =
      '<span class="telo"><span class="jmeno">' + esc(titulek) + '</span>' +
      '<textarea class="psaci mt1" rows="3" aria-label="' + esc(titulek) + '">' +
      esc(hodnota || '') + '</textarea></span>' +
      /* ULOZIT JE VEDLEJSI AKCE RANKU, NE PREFERRED CHOICE OBRAZOVKY.
         Dřív tady bylo `q-btn plny akcent`, tedy ta výrazná varianta,
         kterou brána prominence čte jako výrazné tlačítko
         (preview/apple-gate-prominence.cjs:71) a kterou HIG popisuje
         slovy "Keep the number of prominent buttons to one or two per
         view". Řádkový Uložit ale není volba člověka mezi akcemi
         obrazovky, je to potvrzení právě otevřeného políčka, vedle
         Zrušit. Proto je tichý, stejně jako Zrušit na řádku 2930:
         `.q-btn.tichy` (preview/knihovna.css:472-476) má neutrální
         plochu `--plocha-2`, zatímco výrazný `.q-btn.plny.akcent`
         (:410, :436) si bere vlastní výplň `--akcent`. */
      '<span class="akce"><button class="q-btn tichy" type="button"' +
      ' data-akce="editorUloz">Save</button> ' +
      '<button class="q-btn tichy" type="button" data-akce="editorZrus">Cancel</button></span>';
    var vstup = radek.querySelector('textarea');
    if (vstup) {
      vstup.focus();
      vstup.addEventListener('input', function () {
        if (otevrenyEditor) otevrenyEditor.koncept = vstup.value;
      });
    }
  }

  function obnovEditor(el) {
    if (!otevrenyEditor) return;
    var kolekce = otevrenyEditor.kolekce || 'li_leads';
    var radek = el ? el.querySelector('[data-radek="' + kolekce + ':' + otevrenyEditor.id + '"]') : null;
    if (!radek || radek.querySelector('textarea')) return;
    var titulek = otevrenyEditor.pole === 'note' ? 'Note'
      : (otevrenyEditor.pole === 'opener' ? 'Opener text'
      : (otevrenyEditor.pole === 'duvod' ? 'Why exclude'
      : (otevrenyEditor.pole === 'podpis' ? 'Signature' : 'Answer text')));
    var puvodni = liNajdi(kolekce, otevrenyEditor.id) || {};
    var hodnota = otevrenyEditor.koncept;
    if (!hodnota) {
      if (otevrenyEditor.pole === 'note') hodnota = puvodni.note;
      else if (otevrenyEditor.pole === 'opener') hodnota = puvodni.opener;
      else if (otevrenyEditor.pole === 'podpis' && puvodni.data) hodnota = puvodni.data.podpis;
      hodnota = hodnota || '';
    }
    otevriEditor(el, kolekce, otevrenyEditor.id, otevrenyEditor.pole, titulek, hodnota);
  }

  function ulozEditor(el) {
    if (!otevrenyEditor) return false;
    var kolekce = otevrenyEditor.kolekce || 'li_leads';
    var radek = el ? el.querySelector('[data-radek="' + kolekce + ':' + otevrenyEditor.id + '"]') : null;
    var vstup = radek ? radek.querySelector('textarea') : null;
    var text = vstup ? String(vstup.value).slice(0, 2000) : otevrenyEditor.koncept;
    var ed = otevrenyEditor;
    otevrenyEditor = null;
    if (ed.pole === 'note') {
      mistniUprav(ed.id, function (x) { x.note = text; }, 'Note saved.');
    } else if (ed.pole === 'opener') {
      mistniUprav(ed.id, function (x) {
        x.opener = text;
        x.opener_status = 'draft';
        var signature = String(podpisMistniho(x.account) || '').trim();
        var body = String(text || '').trim();
        x.data = Object.assign({}, x.data, {
          opener_has_signature: !!signature && (body === signature || body.endsWith('\n' + signature))
        });
      }, 'Opener saved as draft.');
    } else if (ed.pole === 'duvod') {
      vyradMistniho(ed.id, text);
    } else if (ed.pole === 'podpis') {
      var okPodpis = D.zmen(function (db) {
        var ucty = Array.isArray(db.li_accounts) ? db.li_accounts : [];
        for (var i = 0; i < ucty.length; i++) {
          if (ucty[i] && ucty[i].id === ed.id) {
            ucty[i].data = Object.assign({}, ucty[i].data);
            ucty[i].data.podpis = String(text).slice(0, 280);
            return true;
          }
        }
        return false;
      });
      if (okPodpis) { Z.cvak('tik'); rekni('Signature saved.'); }
      else rekni('That mailbox is not here anymore.');
    } else if (ed.pole === 'odpoved') {
      if (!String(text || '').trim()) { rekni('Write an answer first.'); return true; }
      var lead = liNajdi('li_leads', ed.id);
      if (lead && lead.account) {
        var podpisA = podpisMistniho(lead.account);
        if (!podpisA) {
          rekni('Set the mailbox signature first.');
          return true;
        }
        zaradDoFronty(lead.account, 'message', [ed.id], text + '\n\n' + podpisA, true);
      }
      else rekni('That lead has no mailbox.');
    }
    return true;
  }

  /* Podpis schranky pro paticku zprav. Kazdy si nastavi svuj
     (chip Signature u schranky), bez nej se nefrontuje: zprava bez
     podpisu je nedodelana prace. */
  function podpisMistniho(accountId) {
    var u = liNajdi('li_accounts', accountId);
    return (u && u.data && u.data.podpis) || '';
  }

  var approvingMessages = {};
  function approveAndQueue(lead) {
    if (!lead) return Promise.reject(new Error('That lead is not here anymore.'));
    if (firmaVyloucena(D.db, lead)) return Promise.reject(new Error('This firm is excluded from outreach.'));
    if (approvingMessages[lead.id]) return approvingMessages[lead.id];
    var auth = window.Etalon.ucet, sklad = window.Etalon.sklad;
    var expectedText = String(lead.opener || ''), identity = accessIdentity();
    if (!auth || !auth.token()) return Promise.reject(new Error('Sign in first.'));
    if (!sklad || !sklad.srovnej || !sklad.stahni) return Promise.reject(new Error('Synchronization is unavailable. Reload Papayai before approving.'));
    if (sklad.stav && sklad.stav().bezi) return Promise.reject(new Error('Synchronization is running. Wait for it to finish, then approve the message.'));
    // Flush profile confirmation and edits first. Approval itself is a server
    // transaction, never a local full-row write that could overwrite queue state.
    var request = Promise.resolve(sklad.srovnej()).then(function (sync) {
      if (sync && sync.veta || D.fronta && D.fronta().length) throw new Error('Save synchronization has not completed. Resolve it before approving the message.');
      if (identity !== accessIdentity()) throw new Error('Your session changed. Open the message again.');
      if (firmaVyloucena(D.db, lead)) throw new Error('This firm is excluded from outreach.');
      return window.fetch(auth.adresa() + '/rest/v1/rpc/li_approve_message', {
        method:'POST',headers:{apikey:auth.klic(),Authorization:'Bearer '+auth.token(),'Content-Type':'application/json'},
        body:JSON.stringify({lead_key:lead.id,expected_text:expectedText})
      });
    }).then(function (response) {
      return response.json().catch(function () { return {}; }).then(function (body) {
        if (!response.ok) throw new Error(typeof body.message === 'string' ? body.message.slice(0,300) : 'Message could not be approved and queued.');
        if (!body.job_id || ['pending','running'].indexOf(body.status) < 0) throw new Error('The server did not confirm a queued message. Refresh before trying again.');
        if (identity !== accessIdentity()) { body.refresh_failed=true; return body; }
        return Promise.resolve(sklad.stahni(false)).then(function (refresh) { if (refresh && refresh.veta) body.refresh_failed=true; return body; }, function () { body.refresh_failed=true; return body; });
      });
    });
    approvingMessages[lead.id] = request;
    request.then(function () { delete approvingMessages[lead.id]; }, function () { delete approvingMessages[lead.id]; });
    return request;
  }
  function queueReviewedMessage(lead) {
    approveAndQueue(lead).then(function (result) {
      rekni(result.refresh_failed ? 'Message approved and queued. Refresh Papayai to show the updated queue.' : 'Message approved and queued. Your helper will send this exact text when sending is available.');
    }).catch(function (error) { rekni(error.message || 'Could not approve and queue the message.'); });
  }

  /* ============================================================
     LEAD NA ZAKAZKU (DAT-04)

     Dnes to neumi nikdo: fronta leadu nevede nikam, kde by z
     nej byla prace. Prepisovat to v prohlizeci nejde, protoze
     dvojklick nebo retry po ztracenem siti by udelaly dve
     zakazky, jednu bez vazby, nebo vazbu na lead, ktery
     clovek nevidel. Zapis je proto jedna serverova transakce,
     public.li_lead_to_job, a klid obchodni vrstvy se o ni
     nepta, dokud server neodpovedi.

     Stejny tvar ma approveAndQueue() vyse: nejdrive odeslat
     mistni zmeny, pak serverova transakce, pak stahnout stav
     serveru. Druha cesta ke stejne veci se nevytvari.

     KLIC PRI KLIKU. request_key vznikne pri prvnim kliknuti a
     zustane v tabulce, dokud server nepotvrdi zakazku. Kdyby
     odpoved nedala, klikne se znovu a jde se se STEJNYM klicem,
     takze databaze vrati stejnou zakazku. Novy klic pri kazdem
     kliknuti by deduplikaci zrusil prave v okamziku, kdy je
     potrebna. Klic se rusi az po potvrzeni, protoze do te doby
     nikdo nevi, zda zakazka vznikla.
     ============================================================ */
  var jobKeys = {}, creatingJobs = {};
  function klicZakazky(lead) {
    if (!jobKeys[lead.id]) jobKeys[lead.id] = liId('lk');
    return jobKeys[lead.id];
  }
  function leadToJob(lead) {
    if (creatingJobs[lead.id]) return creatingJobs[lead.id];
    var auth = window.Etalon.ucet, sklad = window.Etalon.sklad;
    var identity = accessIdentity(), key = klicZakazky(lead);
    if (!auth || !auth.token()) return Promise.reject(new Error('Sign in first.'));
    if (!sklad || !sklad.srovnej || !sklad.stahni) return Promise.reject(new Error('Synchronization is unavailable. Reload Papayai before creating the job.'));
    if (sklad.stav && sklad.stav().bezi) return Promise.reject(new Error('Synchronization is running. Wait for it to finish, then create the job.'));
    // BEZ ZAPISU DO DAT PRED ODPOVEDI. D.zmen by tady pridal radek,
    // ktereho server treba nikdy nevytvori, a to je presne ta
    // optimisticka polozka, kvuli niz DAT-04 tuto cestu zada
    // prepsat. Sklad se jen doprosi, aby odeslal, co uz v datech je.
    var request = Promise.resolve(sklad.srovnej()).then(function (sync) {
      if (sync && sync.veta || D.fronta && D.fronta().length) throw new Error('Save synchronization has not completed. Resolve it before creating the job.');
      if (identity !== accessIdentity()) throw new Error('Your session changed. Open the lead again.');
      return window.fetch(auth.adresa() + '/rest/v1/rpc/li_lead_to_job', {
        method:'POST',headers:{apikey:auth.klic(),Authorization:'Bearer '+auth.token(),'Content-Type':'application/json'},
        body:JSON.stringify({lead_key:lead.id,request_key:key})
      });
    }).then(function (response) {
      return response.json().catch(function () { return {}; }).then(function (body) {
        // VRACENO Z MAINU. Server ma posledni slovo: jeho hlaska jde
        // na obrazovku, a to i kdyz je nepravdiva, protoze
        // vymyslena by byla pravdivejsi jen do okamziku prvniho
        // kliknuti na zakazku, ktera neexistuje.
        if (!response.ok) throw new Error(typeof body.message === 'string' ? body.message.slice(0,300) : 'The job could not be created from this lead.');
        if (!body.zakazka_id) throw new Error('The server did not confirm the job. Refresh before trying again.');
        delete jobKeys[lead.id];
        if (identity !== accessIdentity()) { body.refresh_failed=true; return body; }
        return Promise.resolve(sklad.stahni(false)).then(function (refresh) { if (refresh && refresh.veta) body.refresh_failed=true; return body; }, function () { body.refresh_failed=true; return body; });
      });
    });
    creatingJobs[lead.id] = request;
    request.then(function () { delete creatingJobs[lead.id]; }, function () { delete creatingJobs[lead.id]; });
    return request;
  }
  function udelejZakazku(lead) {
    leadToJob(lead).then(function (r) {
      var cislo = r.cislo || r.zakazka_id;
      rekni(r.refresh_failed ? 'Job ' + cislo + ' created. Refresh Papayai to show it.'
        : (r.already ? 'This lead already had job ' + cislo + '. Nothing was duplicated.'
                     : 'Job ' + cislo + ' created from this lead.'));
    }).catch(function (error) { rekni(error.message || 'Could not create a job from this lead.'); });
  }

  /* Jedna obsluha místních akcí pro všechny čtyři obrazovky. Vrací
     true, když akci vzala, jinak false a volající jede dál. */
  function obsluzMistni(el, t) {
    var akce = t.dataset.akce || '';
    // POJADI JE SCHVALNE TAKTO, VRACENO Z MAINU ALE S OPRAVOU, KTEROU MAIN
    // NEMOHL POTREBOVAT. Retry musi byt PRED access.guard(), ne za nim:
    // kdyz je pristup odepreny, guard prave odmita, a retry nabizeny
    // v hlaske "Access required" by se nikdy nespustil. Tlacitko jen
    // prekresli, nic neposila a nic nepise, takze pruchod kolem hlidky
    // nic neobchazi: hlidka zustava na vsech akcich, ktere neco delaji.
    // Bez toho by uzivatel, kteremu spravce doplni clenstvi, nemel jak se
    // dostat zpet, dokud by neprekreslil celou appku rucne.
    // VRÁCENO Z MAINU. Retry překreslí, nic nepíše do dat a neposílá
    // žádný dotaz na tabulky. Data si obrazovka vezme z místního modelu,
    // který se mezitím synchronizuje obchodní vrstvou.
    //
    // INVALIDACE PŘÍSTUPU. access.check(true) je existující způsob, jak
    // parametr force vynutit nové ověření místo cache. Bez toho by retry
    // překreslil obrazovku znovu, ale ta by si znovu načetla STEJNÉ
    // odmítnutí z accessCache a skončila ve stejném stavu. Tlačítko
    // "Zkus znovu", které nikdy nezkusí znovu, je podvod: správce mezitím
    // doplní členství a uživatel nemá cestu zpět. Tohle ověřuje OPRÁVNĚNÍ,
    // ne data, a to je věc, kterou je tlačítko jmenované opravdu.
    if (akce === 'lauRetry') {
      zapomen('');
      // POŘADÍ JE DŮLEŽITÉ. Nejdřív nová kontrola oprávnění, AŽ POTOM
      // překreslení. Kdyby se překreslilo rovnou, kresli by znovu
      // nakreslil data, zatímco kontrola ještě běží, a ta by pak svým
      // výsledkem přepsala stav zase na unavailable, takže by uživatel
      // viděl blikající stav a ne špatnou hlášku. Kontrola oprávnění je
      // jediné, co tlačítko smí poslat ven; žádný dotaz na data.
      access.check(true).then(function (allowed) {
        // REDRAW JDE SKRZ access.draw, NE PŘIMO NA RENDERER. Původní
        // kresli je obalený hlídkou přístupu a právě v něm se nastavuje
        // el._lauRedraw, takže při odepřeném přístupu ho tam jinak vůbec
        // není a retry by neměl co překreslit. Překreslením celé obrazovky
        // se zároveň znovu spustí celý řetězec včetně hlídky, takže
        // stav a hláška nesmějí rozejít.
        var screen = window.Etalon.obrazovky[el.dataset.lauView];
        if (screen && screen.kresli) screen.kresli(el);
      }, function () {
        var denied = window.Etalon.obrazovky[el.dataset.lauView];
        if (denied && denied.kresli) denied.kresli(el);
      });
      return true;
    }
    if (!access.guard()) return true;
    var id = t.dataset.id || '';
    if (akce === 'prevezmi') { prevezmiFrontu(); return true; }
    if (akce === 'mujPripravitAgenta') {
      /* Staticke tlacitko bez leadu: otevre prvni koncept cekajici
         na text, aby mel clovek kam psat. Nic ven neposila. */
      var fronta = liArr('li_leads');
      var prvni = null;
      for (var fi = 0; fi < fronta.length; fi++) {
        var cand = fronta[fi];
        if (cand && cand.opener_status === 'draft' && cand.stage !== 'CLOSED') {
          if (!prvni || !prvni.opener) prvni = cand;
          if (prvni && !prvni.opener) break;
        }
      }
      if (!prvni) { rekni('No draft opener waits for text.'); return true; }
      otevriEditor(el, 'li_leads', prvni.id, 'opener', 'Opener text', prvni.opener || '');
      return true;
    }
    if (akce === 'davka') { pripravDavku(); return true; }
    if (akce === 'editorUloz') { ulozEditor(el); return true; }
    if (akce === 'editorZrus') {
      otevrenyEditor = null;
      D.zmen(function () {});
      return true;
    }
    if (!id) return false;
    if (akce === 'mujBind') {
      var auth = window.Etalon.ucet;
      if (!auth || !auth.token()) { rekni('Sign in first.'); return true; }
      window.fetch(auth.adresa() + '/rest/v1/rpc/li_bind_account', {
        method: 'POST', headers: { apikey: auth.klic(), Authorization: 'Bearer ' + auth.token(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ account_key: id })
      }).then(function (r) {
        if (!r.ok) throw new Error('That mailbox belongs to another member or setup is incomplete.');
        rekni('Mailbox linked to your account. Configure your helper with this mailbox ID: ' + id);
      }).catch(function (e) { rekni(e.message || 'Could not link the mailbox.'); });
      return true;
    }
    if (akce === 'mujOdpoved') {
      mistniUprav(id, function (x) { x.reply_needs_review = true; x.stage = 'REPLIED'; }, 'Marked. It waits in Replies.');
      return true;
    }
    if (akce === 'mujPoznamka') {
      var l1 = liNajdi('li_leads', id);
      otevriEditor(el, 'li_leads', id, 'note', 'Note', (l1 && l1.note) || '');
      return true;
    }
    if (akce === 'mujVyloucit') {
      otevriEditor(el, 'li_leads', id, 'duvod', 'Why exclude', '');
      return true;
    }
    if (akce === 'mujZakazka') {
      var lZakazka = liNajdi('li_leads', id);
      if (!lZakazka) { rekni('That lead is not here anymore.'); return true; }
      udelejZakazku(lZakazka);
      return true;
    }
    if (akce === 'mujSchvalit') {
      /* Kdo schvalil, kdy a co: audit zustava v zaznamu (data sloupec),
         takze se da dohledat, ci oko text videlo. Bez roli je to
         cestne prohlaseni pristroje, ne dukaz. */
      var draft = liNajdi('li_leads', id);
      if (!draft || !String(draft.opener || '').trim()) { rekni('Write the opener first.'); return true; }
      if (firmaVyloucena(D.db, draft)) { rekni('This firm is excluded from outreach.'); return true; }
      if (duvodBlokaceKonceptu(draft)) { rekni(duvodBlokaceKonceptu(draft)); return true; }
      if (draft.stage === 'ACCEPTED') { queueReviewedMessage(draft); return true; }
      mistniUprav(id, function (x) {
        x.opener_status = 'approved';
        x.data = (x.data && typeof x.data === 'object') ? x.data : {};
        x.data.schvalil = { kdo: liJa(), kdy: D.den(D.dnes()) };
      }, 'Draft approved. Wait for an accepted connection, then queue the message.');
      return true;
    }
    if (akce === 'mujUpravit') {
      var l2 = liNajdi('li_leads', id);
      otevriEditor(el, 'li_leads', id, 'opener', 'Opener text', (l2 && l2.opener) || '');
      return true;
    }
    if (akce === 'mujZamitnout') {
      mistniUprav(id, function (x) {
        x.stage = 'CLOSED';
        x.data = (x.data && typeof x.data === 'object') ? x.data : {};
        x.data.review_decision = { decision: 'rejected', by: liJa(), at: new Date().toISOString() };
      }, 'Message rejected. This lead is closed.');
      return true;
    }
    if (akce === 'mujOdeslat') {
      var kOdeslani = liNajdi('li_leads', id);
      if (firmaVyloucena(D.db, kOdeslani)) { rekni('This firm is excluded from outreach.'); return true; }
      if (!kOdeslani || kOdeslani.opener_status !== 'approved' || !kOdeslani.opener) {
        rekni('Only an approved opener goes out.');
        return true;
      }
      if (kOdeslani.stage !== 'ACCEPTED') { rekni('Wait until this connection is accepted before sending the first message.'); return true; }
      if (duvodBlokaceKonceptu(kOdeslani)) { rekni(duvodBlokaceKonceptu(kOdeslani)); return true; }
      if (!kOdeslani.account) {
        rekni('That lead has no mailbox.');
        return true;
      }
      var podpisO = podpisMistniho(kOdeslani.account);
      if (!podpisO) {
        rekni('Set the mailbox signature first.');
        return true;
      }
      queueReviewedMessage(kOdeslani);
      return true;
    }
    if (akce === 'mujPotvrdOdpoved') {
      mistniUprav(id, function (x) {
        x.reply_needs_review = false;
        x.stage = 'REPLIED';
      }, 'Reply confirmed.');
      return true;
    }
    if (akce === 'mujZamitniOdpoved') {
      mistniUprav(id, function (x) { x.reply_needs_review = false; }, 'Not an answer.');
      return true;
    }
    if (akce === 'mujSchuzka') {
      mistniUprav(id, function (x) {
        x.reply_needs_review = false;
        x.meeting_at = new Date().toISOString();
      }, 'Meeting saved.');
      return true;
    }
    if (akce === 'mujOdpovedet') {
      otevriEditor(el, 'li_leads', id, 'odpoved', 'Answer text', '');
      return true;
    }
    if (akce === 'mujZrusit') {
      var ok = D.zmen(function (db) {
        var ulohy = Array.isArray(db.li_jobs) ? db.li_jobs : [];
        for (var i = 0; i < ulohy.length; i++) {
          if (ulohy[i] && ulohy[i].id === id &&
            (ulohy[i].status === 'navrh' || ulohy[i].status === 'pending')) {
            ulohy[i].status = 'cancelled';
            return true;
          }
        }
        return false;
      });
      if (ok) { Z.cvak('tik'); rekni('Job cancelled.'); }
      else rekni('That job is already running.');
      return true;
    }
    /* Rucni brana Odeslat: navrh jde do pending, teprve pak ho smi
       vzit pomocnik. Klik je vedome rozhodnuti cloveka ke konkretni
       zprave, ne prepinac. */
    if (akce === 'mujPoslat') {
      var sendingJob = liNajdi('li_jobs', id);
      var sendingLead = sendingJob ? liNajdi('li_leads', sendingJob.lead_id) : null;
      if (firmaVyloucena(D.db, sendingLead)) { rekni('This firm is excluded from outreach.'); return true; }
      if (sendingJob && sendingJob.kind === 'message' && !(sendingJob.payload || {}).manual_reply) {
        var sendingBlock = duvodBlokaceKonceptu(sendingLead);
        if (sendingBlock) { rekni(sendingBlock); return true; }
      }
      var okPoslat = D.zmen(function (db) {
        var ulohy = Array.isArray(db.li_jobs) ? db.li_jobs : [];
        for (var i = 0; i < ulohy.length; i++) {
          if (ulohy[i] && ulohy[i].id === id && ulohy[i].status === 'navrh') {
            ulohy[i].status = 'pending';
            return true;
          }
        }
        return false;
      });
      if (okPoslat) { Z.cvak('tik'); rekni('Sent to the queue. The helper takes it.'); }
      else rekni('That draft is gone.');
      return true;
    }
    if (akce === 'mujVratit') {
      var failed = liNajdi('li_jobs', id);
      if (!failed || failed.status !== 'failed' || failed.dispatch_outcome === 'uncertain') {
        rekni('Check the delivery on LinkedIn. Uncertain sends cannot be retried.'); return true;
      }
      var duplicate = liArr('li_jobs').some(function (j) { return j.lead_id === failed.lead_id && j.kind === failed.kind && ['navrh','pending','running'].indexOf(j.status) >= 0; });
      if (duplicate) { rekni('A request for this lead already waits in Sends.'); return true; }
      D.zmen(function (db) {
        db.li_jobs.push({id:liId('lj'),account:failed.account,kind:failed.kind,lead_id:failed.lead_id,
          payload:Object.assign({},failed.payload || {}),status:'navrh',requested_by:liJa(),attempts:0,last_error:'',kdy:D.den(D.dnes())});
      });
      rekni('A new draft waits in Sends. Review it before sending.');
      return true;
    }
    if (akce === 'mujAutopilot') { prepniUcet(id, 'autopilot'); return true; }
    if (akce === 'mujAktivni') { prepniUcet(id, 'active'); return true; }
    if (akce === 'mujPodpis') {
      var ucet = liNajdi('li_accounts', id);
      var stavPodpis = (ucet && ucet.data && ucet.data.podpis) || '';
      otevriEditor(el, 'li_accounts', id, 'podpis', 'Signature', stavPodpis);
      return true;
    }
    return false;
  }

  ['automation-leads','automation-sends','automation-accounts','automation-replies'].forEach(function (view) {
    var original = O[view].kresli;
    // VRÁCENO Z MAINU, ALE SEM PATŘÍ JINAM NEŽ V MAINU. access.draw()
    // pustí původní kresli až PO ověření přístupu, takže zacniCteni(el),
    // který je na jejím startu, se vůbec nespustí, dokud je přístup
    // odepřený. Obrazovka by se tak nikdy neuložila do cteneObrazovky a
    // zrusSoukromeCteni() by po odhlášení neměl co vymazat: cizí jména
    // a koncepty by na obrazovce zůstaly. Proto se obrazovka přihlašuje
    // už tady, před bránou, aby vymazání fungovalo i tehdy, když se
    // nepovolí vstoupit. lauView se ukládá, aby retry vědělo, kterou
    // obrazovku má překreslit, a šlo přes ni, ne přímo do rendereru.
    O[view].kresli = function (el) { el.dataset.lauView = view; zacniCteni(el); return access.draw(el, original, view); };
  });

  // Změna připojení ve Settings platí okamžitě: staré odpovědi se
  // zapomenou, ať další kreslení neukazuje cizí projekt.
  // VRÁCENO Z MAINU, A BEZ TOHLEHO JE VĚTEV NEDOPLNĚNÁ. Změna identity
  // se musí hlásit hned, ne při příštím překreslení: když se uživatel
  // odhlásí, cizí jména, firmy a koncepty zůstanou na obrazovce dál,
  // dokud něco náhodou nepřekreslí. Proto posluchač na relaci, ne jen
  // D.pri. Bez ní se po odhlášení vracela data cizího účtu.
  var ucet = window.Etalon.ucet;
  if (ucet && ucet.priRelaci) ucet.priRelaci(zrusSoukromeCteni);
  D.pri(function () {
    zrusSoukromeCteni();
    var s = spojeni();
    if (!s) {
      zapomen('');
      tepPamet = null;
      posledniTep = null;
      posledniLeady = [];
      posledniPosilani = null;
      posledniUcty = null;
      posledniOdpovedi = null;
    }
  });
  function readGrowth(route, force) {
    if (route !== 'automation-leads' && route !== 'automation-replies') {
      return Promise.reject(new Error('This growth workspace has no connected data reader.'));
    }
    var source = spojeni();
    if (!source) return Promise.reject(new Error('Sign in to Papayai first.'));
    var scope = kontext();
    if (force === true) zapomen(source.url);
    return access.check(force === true).then(function () {
      if (scope !== kontext()) throw { stale: true };
      return route === 'automation-leads'
        ? cti(source, 'leady', nactiLeady)
        : nactiOdpovedi(source);
    }).then(function (result) {
      if (scope !== kontext()) throw { stale: true };
      var replies = route === 'automation-replies';
      return Object.freeze({
        route: route,
        source: Object.freeze({
          label: source.lokalni ? 'Papayai workspace' : 'Connected LAutomation project',
          connected: true,
          readOnly: true
        }),
        rows: Object.freeze((replies ? result.seznam : result).slice()),
        counts: replies ? Object.freeze({
          needsReview: result.pocty.ceka,
          replied: result.pocty.odpoved,
          drafts: result.pocty.koncept,
          closed: result.pocty.zavreno
        }) : null,
        openerCounts: replies ? Object.freeze(Object.assign({}, result.openery)) : null,
        replyBodyAvailable: replies ? false : null
      });
    }).catch(function (error) {
      if (error && error.stale) throw new Error('Your session changed. Reload this workspace.');
      if (error instanceof Error) throw error;
      throw new Error(vetaChyby(error));
    });
  }

  window.Etalon.liGrowth = Object.freeze({ read: readGrowth });
})();
