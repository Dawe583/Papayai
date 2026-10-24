/* ============================================================
   Etalon, Přihlášení. Položka 7 z docs/16-backlog.md.

   Síť a trezor dělá preview/ucet.js, tenhle soubor je obrazovka nad ním:
   sebere e-mail a heslo, pošle je, a řekne větou, co se
   stalo. Znamení je preview/screens/34-prihlaseni.html.

   ČTYŘI VĚCI, KTERÉ SE TADY NESMÍ POKAZIT

   1. Heslo se nikdy nevypisuje zpátky. Ani zkrácené, ani do popisku,
      ani do hlášky, ani do konzole. Pole se po každém pokusu maže,
      nejen po tom úspěšném: kdo se překlepl, má psát znovu, ne
      opravovat neviditelný řetězec. Platí to i pro pole na NOVÉ heslo.
   2. Kresli() běží při každé změně dat, ale během přihlašování se do
      průběhu nesmí sáhnout. Proto bezi: běžící pokus si obrazovku drží
      sám a překreslení mu nesmí přepsat větu pod tlačítkem.
   3. Sestavení bez preview/ucet.js je legitimní, stejně jako je dnes
      legitimní sestavení bez gh.js. Appka pak umí všechno kromě
      přihlášení a obrazovka to řekne větou místo pádu.
   4. Znovuposlání mailu se nabízí JEN tehdy, když k něčemu je. Řádek na
      potvrzení účtu se odkrývá výhradně po chybě email_not_confirmed,
      řádek na nové heslo po vypršelém odkazu. Poznává se to podle
      strojového kódu chyby (e.kod z ucet.js), ne podle české věty:
      věta se smí kdykoli přepsat, kód ne.

   PRÁZDNÝ STAV JE HLAVNÍ STAV. Nepřihlášeno není chyba a nikde se to
   nehlásí červeně. Je to výchozí poloha přístroje. Červená je až
   odmítnutý pokus, tedy něco, co se právě stalo.

   PROČ JSOU DRUHOTNÉ AKCE ŘÁDKY A NE TLAČÍTKA. Doktrína dovoluje na
   desce jeden vystouplý předmět (03-design.md, oddíl Vzduch) a je jím
   Přihlásit, tedy věc, kvůli které se sem chodí. Znovuposlání mailu,
   vyžádání odkazu i zahození odkazu jsou proto řádky seznamu s rolí
   tlačítka: hustota 44, tedy dotykový cíl z definice, a nula bodů
   v rozpočtu vystouplé plochy, který je na téhle obrazovce nejtěsnější
   v celé appce (změřeno v preview/check.js: 17,9 % na iPhonu SE proti
   stropu 18).

   V OBALU PRO iOS (ios/Papayai) SE ODKAZ Z MAILU NEOTEVŘE. Appka tam
   běží na vlastním schématu papayai://, kam odkaz z mailu nedosáhne
   vůbec, takže se heslo musí nastavit dřív, v prohlížeči nad nasazenou
   adresou, nebo z dashboardu Supabase. Řádek "Poslat odkaz na nové
   heslo" tam tedy pošle mail, který se v telefonu otevře v Safari
   a do appky nevede. Je to vlastnost schématu, ne vada obrazovky;
   napsané je to i v ios/Papayai/README.md.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var O = window.Etalon.obrazovky;
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  var D = window.Etalon.data;

  function A() { return window.Etalon.app || null; }
  function rekni(t) { var a = A(); if (a) a.rekni(t); }

  /** Účet a trezor. Sestavení bez ucet.js je legitimní, viz hlavička. */
  function U() { return window.Etalon.ucet || null; }

  /** Sklad, tedy data do databáze a zpátky (preview/sklad.js). Sestavení
      bez něj je legitimní stejně jako sestavení bez ucet.js: appka pak umí
      všechno kromě srovnávání a obrazovka nabídku prvního srovnání prostě
      neukáže. */
  function S() { return window.Etalon.sklad || null; }

  function p(el, klic) { return el.querySelector('[data-p="' + klic + '"]'); }

  function pis(el, klic, text) {
    var x = p(el, klic);
    if (x && x.textContent !== text) x.textContent = text;
    return x;
  }

  function ukaz(el, klic, ano) {
    var x = p(el, klic);
    if (x) x.hidden = !ano;
    return x;
  }

  function pole(el, jmeno) { return el.querySelector('[data-pole="' + jmeno + '"]'); }

  // Běžící pokus. Drží obrazovku, aby jí překreslení nepřepsalo průběh.
  var bezi = false;

  /** Hlášení o posledním pokusu. Píše se tudy, ne přes pis(): slot je
      ve znamení prázdný schválně a musí prázdný zůstat i v sestavené
      appce. Nese odmítnutí i potvrzení, protože obojí je věta o tom, co
      se právě stalo, a dvě místa na jednu roli by se rozešla. */
  function hlas(el, klic, veta) {
    var x = p(el, klic);
    if (!x) return;
    x.textContent = veta || '';
    // Hláška je od 20. srpna q-alert, tedy plocha se znakem a tělem.
    // Skrývá se celá plocha, ne jen text v ní: prázdný barevný obdélník
    // je hlášení o ničem. Slot uvnitř zůstává, protože klíč se nesmí
    // měnit a píše se do něj textem.
    var box = x.closest ? x.closest('.q-alert') : null;
    (box || x).hidden = !veta;
  }

  /** Den z trezoru na větu, kterou přečte člověk. Trezor drží
      YYYY-MM-DD, protože se to dá porovnat; obrazovka chce August 18.
      Tvar skládá formátová vrstva v data.js, tady se jen hlídá, že to
      den doopravdy je: vlastní tabulka měsíců by byla druhá pravda
      o téže věci a rozešla by se s appkou při první změně jazyka. */
  function denSlovy(kdy) {
    if (typeof kdy !== 'string') return '';
    var k = kdy.split('-');
    if (k.length !== 3) return '';
    var m = parseInt(k[1], 10);
    var d = parseInt(k[2], 10);
    if (!(m >= 1 && m <= 12) || !(d >= 1 && d <= 31)) return '';
    return D.datum(kdy);
  }

  function vycistiHeslo(el) {
    [pole(el, 'prihHeslo'), pole(el, 'prihNove')].forEach(function (x) {
      if (!x) return;
      x.value = '';
      // Popisek dosedne zpátky do prázdného pole. Bez toho by zůstal
      // viset nahoře nad polem, ve kterém už nic není.
      var obal = x.closest ? x.closest('.q-pole') : null;
      if (obal) obal.classList.remove('plove');
    });
  }

  // ============================================================
  // STAV SERVERU
  //
  // Odpovídá na otázku, kterou si člověk klade dřív, než začne
  // podezírat sebe: stojí to na mně, nebo na serveru? Tři řádky
  // v hustotě husté (36 bodů), tedy řádky popisek plus hodnota, do
  // kterých se neťuká; ťukat by se do nich nemělo a hustý řádek podle
  // etalonu dotykový cíl není.
  //
  // Ptá se JEDNOU za běh appky, a pak znovu po každém neúspěšném
  // pokusu o přihlášení. Je to přesně ta chvíle, kdy se otázka klade,
  // a pokusů o přihlášení je za den jednotky, ne stovky.
  // ============================================================

  var stav = null;        // poslední změřená odpověď, nebo null
  var stavBezi = false;   // dotaz je na cestě
  var stavZjisten = false;

  /** Barva štítku. Přehazuje se třídou, nepřepisuje innerHTML: uvnitř
      štítku leží tečka a slot se slovem a přepis by je oba smazal. */
  var ZAVAZNOSTI = ['uspech', 'varovani', 'pozor'];

  function barvaStitku(el, klic, trida) {
    var x = p(el, klic);
    if (!x) return;
    ZAVAZNOSTI.forEach(function (t) { x.classList.toggle(t, t === trida); });
  }

  /** Trojhodnotové slovo. null je "neví se", ne "ne": ucet.js schválně
      nevrací false za klíč, který v odpovědi serveru nebyl. */
  function slovo(x, ano, ne) {
    if (x === true) return ano;
    if (x === false) return ne;
    return 'unknown';
  }

  function kresliStav(el) {
    if (!stav) {
      var ceka = stavBezi ? 'checking' : 'not checked';
      pis(el, 'srvServer', ceka);
      barvaStitku(el, 'srvServerChip', '');
      pis(el, 'srvReg', ceka);
      pis(el, 'srvPotvrz', ceka);
      return;
    }
    pis(el, 'srvServer', stav.dosazitelny ? 'reachable' : 'no answer');
    // Barvu dostane jediný ze tří řádků, a to ten, u kterého odpověď
    // něco znamená: server buď je, nebo není, a bez něj se přihlásit
    // nedá. Registrace a potvrzování jsou nastavení serveru, tedy fakt,
    // ne dobrá nebo špatná zpráva, a barvu proto nemají.
    barvaStitku(el, 'srvServerChip', stav.dosazitelny ? 'uspech' : 'pozor');
    pis(el, 'srvReg', slovo(stav.registrace, 'open', 'off'));
    pis(el, 'srvPotvrz', slovo(stav.potvrzovani, 'required', 'off'));
  }

  function zjistiStav(el) {
    var u = U();
    if (!u || !u.stavServeru || stavBezi) return;
    stavBezi = true;
    kresliStav(el);
    u.stavServeru().then(function (s) {
      stavBezi = false;
      stavZjisten = true;
      stav = s;
      kresliStav(el);
    });
  }

  // ============================================================
  // MAILY NA VYŽÁDÁNÍ
  //
  // Zámek je JEDEN na obě cesty, ne dva. Server nepočítá stisky
  // tlačítek, počítá odeslané maily (error_code over_email_send_rate_limit),
  // takže dva nezávislé zámky by slibovaly něco, co server nedodrží.
  // Minuta je doba z věty, kterou na ten kód mapuje ucet.js.
  //
  // Odpočet jede na vteřinové smyčce z app.js (funkce tik níž), ne na
  // vlastním časovači: jedna smyčka na celou appku je pravidlo rámu
  // a časovač v modulu by běžel i na obrazovce, na které nikdo nestojí.
  // ============================================================

  var ZAMEK = 60000;
  var mailDo = 0;   // do kdy je posílání zamčené, v ms

  function zamceno() { return mailDo > Date.now(); }

  function zbyva() {
    return Math.max(0, Math.ceil((mailDo - Date.now()) / 1000));
  }

  /** Které druhotné řádky obrazovka nabízí. Neukládá se: mluví o tom,
      co se stalo v tomhle běhu appky před očima člověka. */
  var nabidni = { potvrzeni: false, obnova: false };

  function kresliPomoc(el) {
    ukaz(el, 'prihZnovuBox', nabidni.potvrzeni);
    ukaz(el, 'prihObnovaBox', nabidni.obnova);
    var text = zamceno() ? 'in ' + zbyva() + ' s' : 'by e-mail';
    pis(el, 'prihZnovuStav', text);
    pis(el, 'prihObnovaStav', text);
  }

  /** Adresa, na kterou se má mail poslat. Bere se z pole, protože jinde
      není: nepřihlášená appka o člověku neví nic. Celá e-mailová adresa je povinná
      a obrazovka to řekne rovnou, místo aby ji poslala serveru, který
      by na ni odpověděl mlčenlivým 200 jako na každou neznámou adresu. */
  function adresaZPole(el) {
    var m = pole(el, 'prihMail');
    return String(m ? m.value : '').trim();
  }

  function posliMail(el, cim) {
    if (bezi) return;
    var u = U();
    if (!u) return;
    if (zamceno()) {
      hlas(el, 'prihChyba', 'Wait ' + zbyva() + ' s, the server counts mails.');
      return;
    }
    var adresa = adresaZPole(el);
    if (!adresa) {
      hlas(el, 'prihChyba', 'Fill in the e-mail the message should go to.');
      return;
    }
    if (adresa.indexOf('@') < 0) {
      hlas(el, 'prihChyba', 'Write the whole e-mail, a complete e-mail address is required.');
      return;
    }

    bezi = true;
    hlas(el, 'prihChyba', '');
    Z.cvak('mechanika');

    var slib = cim === 'obnova' ? u.posliObnovu(adresa) : u.posliPotvrzeni(adresa);
    slib.then(function () {
      bezi = false;
      // Zámek se nasazuje až po odeslání, ne před ním: kdyby se nasadil
      // dřív, spolkla by minutu i odpověď, která mail vůbec neposlala.
      mailDo = Date.now() + ZAMEK;
      // Server odpovídá 200 i na adresu, kterou nezná, a je to schválně
      // (změřeno 19. srpna). Věta to proto nesmí tvrdit jako fakt,
      // jinak by se přes ni dalo zjistit, kdo u nás účet má.
      hlas(el, 'prihChyba', 'If we have that address, the mail went out. ' +
        'Look in your inbox.');
      rekni('Mail sent');
      kresliPomoc(el);
    }, function (e) {
      bezi = false;
      hlas(el, 'prihChyba', (e && e.message) || 'The mail could not be sent.');
      kresliPomoc(el);
    });
  }

  // ============================================================
  // PRVNÍ SROVNÁNÍ S DATABÁZÍ
  //
  // Krok 16, backlog položka 8, podmínka 5. Po prvním přihlášení na
  // přístroji, který se ještě nesrovnal, se člověk musí rozhodnout sám:
  // odeslat přístroj nahoru, stáhnout databázi dolů, nebo nechat být.
  // Do rozhodnutí neodejde ani nepřijde jediný řádek.
  //
  // PROČ SE PO PŘIHLÁŠENÍ NEODCHÁZÍ ROVNOU DO APPKY. S bránou (BRANA
  // v app.js) posílá poPrihlaseni() člověka na Panel. Kdyby se zavolala
  // hned, nabídka by se mihla a zmizela, a přístroj by zůstal nesrovnaný
  // napořád. Proto se poPrihlaseni() volá až tehdy, když se nabídka
  // vyřídí, ať už volbou, nebo tím, že není o čem rozhodovat.
  //
  // ČEHO SE TO NEDOTKNE. Přístroj, který byl přihlášený UŽ PŘED tímhle
  // vydáním, nabídku uvidí, až sem přijde z Nastavení: nabídka je věc
  // téhle obrazovky a jinou obrazovku si k tomu nevyrábí. Do té doby se
  // nesynchronizuje, což je ta bezpečnější strana.
  //
  // ODKUD SEM VEDE CESTA, doplněno ve vlně 10. Věta "nabídka je věc téhle
  // obrazovky" platí dál, ale sem se odteď dá dojít i tlačítkem: blok
  // Sync v Settings odkrývá řádek "Open Sign in" (screens/13-nastaveni.html,
  // data-p="syncCesta") právě tehdy, když obě strany mají řádky a je
  // z čeho vybírat. Rozhodnutí se tím nikam nepřesouvá, jenom přestává
  // být schované: kdo sem nedojde, ten se nesrovná.
  // ============================================================

  // Podklad nabídky, nebo null. Modulová proměnná, NEUKLÁDÁ se: je to
  // stav jednoho běhu appky, ne vlastnost přístroje. Ta leží v datech
  // pod _sklad a ptá se jí sklad sám.
  var nabidka = null;

  // ZDA SE DATA NAČETLA. Je to stav VEDLE nabídky, ne v ní: nabídka
  // říká "je o čem rozhodovat", tato věta říká "data tu jsou". Prázdno
  // znamená, že stažení doběhlo nebo že načíst nebylo co; neprázdno
  // znamená, že stažení doběhlo špatně a do appky se nešlo. Dokud to
  // nebylo, prvniNabidka() chybu spolykla, vrátila null, null znamenal
  // "není o čem rozhodovat" a člověk v appce viděl prázdné seznamy,
  // které vypadají jako "žádné účty", aniž by věděl, že se nic
  // nestáhlo. Modulový stav, NEUKLÁDÁ se, stejně jako nabidka.
  var chybaDat = '';

  function zaznamu(n) {
    return D.kusy(Number(n) || 0, 'record');
  }

  /** Dotaz na počty. Bez signálu se nabídka neukáže a zkusí se to
      při dalším spuštění; to je pořád splnění, protože není co
      rozhodovat.

      ODMÍTNUTÍ JE JINÝ STAV NEŽ NULL, A NESMÍ SE SMÍCHAT S NÍM.
      Splní-li se prvniNabidka() prázdnou hodnotou, data se načetla
      (nebo nebylo co načítat) a potom() smí pustit dál. Odmítnutí
      znamená, že se data NENAČETLA: potom() se nevolá, do appky se
      nejde a chybaDat nese větu na obrazovku, aby prázdný stav
      nevypadal jako pravda o datech. */
  function zeptejSe(el, potom) {
    var s = S();
    if (!s) { nabidka = null; chybaDat = ''; if (potom) potom(); return; }
    s.prvniNabidka().then(function (n) {
      chybaDat = '';
      nabidka = n;
      kresli(el);
      if (potom && !n) potom();
    }, function (e) {
      nabidka = null;
      chybaDat = (e && e.message) || 'The data could not be loaded from the database.';
      kresli(el);
      Z.cvak('chyba');
    });
  }

  /** Hlášení nepovedeného srovnání. Vlastní slot, ne ten od přihlašování:
      prihChyba leží uvnitř nepřihlášené polohy, která je v tuhle chvíli
      skrytá, takže by věta nebyla vidět. */
  function chybaSrovnani(el, veta) {
    hlas(el, 'srovChyba', veta);
  }

  /** Vyřízení jedné ze tří cest. Průběh drží obrazovku stejně jako
      přihlašování, protože je to tentýž druh čekání na server. */
  function vyrid(el, co) {
    var s = S();
    if (!s || bezi) return;
    bezi = true;
    chybaSrovnani(el, '');
    ukaz(el, 'srovPrubeh', true);
    Z.cvak('mechanika');

    function hotovo(veta, uspech) {
      bezi = false;
      ukaz(el, 'srovPrubeh', false);
      if (veta) {
        // Nabídka zůstává na obrazovce: co se nepovedlo, se musí dát
        // zkusit znovu, a zmizelá nabídka by vypadala jako hotovo.
        // Proměnná chybaDat tu je jedno: co nepovedlo, chybí i po
        // překreslení, jinak by poslední věta z kresli() přepsala
        // hlášku právě o tom, co se nepovedlo.
        chybaDat = veta;
        chybaSrovnani(el, veta);
        Z.cvak('chyba');
        kresli(el);
        return;
      }
      nabidka = null;
      chybaDat = '';
      chybaSrovnani(el, '');
      rekni(uspech);
      kresli(el);
      var a = A();
      if (a && a.poPrihlaseni) a.poPrihlaseni();
    }

    if (co === 'nahoru') {
      s.odesliVse().then(function (v) {
        hotovo(v.veta, 'Sent, ' + zaznamu(v.poslano));
      });
      return;
    }
    if (co === 'dolu') {
      s.stahniVse().then(function (v) {
        hotovo(v.veta, 'Downloaded, ' + zaznamu(v.stazeno));
      });
      return;
    }
    // Nechat být. Nedělá nic a nic se nezapisuje, takže se nabídka při
    // příštím spuštění objeví znovu. Je to volba, ne odklad naslepo.
    s.nechejByt();
    hotovo('', 'Not synced, the app will ask again');
  }

  function kresliSrovnani(el) {
    // Panel se ukazuje ve dvou případech: nabídka je, nebo se data
    // nenačetla. Ve druhém případě je řádek "v databázi" nepočitatelný,
    // protože se na ni nešlo zeptat, a nula by byla lež. Panel zároveň
    // dává cestu ven: všechny tři řádky vedou k tomu, aby se pokus
    // zopakoval nebo aby se o jeho nepodání vědělo.
    ukaz(el, 'prvniSrovnani', !!nabidka || !!chybaDat);
    if (!nabidka && !chybaDat) { ukaz(el, 'srovPrubeh', false); chybaSrovnani(el, ''); return; }
    pis(el, 'srovNahore', nabidka ? zaznamu(nabidka.nahore) : 'unknown');
    pis(el, 'srovDoma', zaznamu(nabidka ? nabidka.vPristroji : 0));
    // Nabídka se ukazuje jedině přístroji, který se ještě nesrovnal,
    // takže je odpověď na "naposledy synchronizováno" vždycky tatáž
    // a nemá se počítat: nikdy.
    pis(el, 'srovKdy', 'never');
    chybaSrovnani(el, chybaDat);
  }

  // ============================================================
  // PŘIHLÁŠENÍ
  // ============================================================

  function prihlasSe(el) {
    if (bezi) return;
    var u = U();
    if (!u) {
      hlas(el, 'prihChyba', 'This build of the app cannot sign in.');
      return;
    }
    var m = pole(el, 'prihMail');
    var h = pole(el, 'prihHeslo');
    var vstup = m ? m.value : '';
    var tajne = h ? h.value : '';
    if (!String(vstup).trim() || !String(tajne)) {
      hlas(el, 'prihChyba', 'Fill in an e-mail and a password.');
      return;
    }

    bezi = true;
    hlas(el, 'prihChyba', '');
    ukaz(el, 'prihPrubeh', true);
    Z.cvak('mechanika');

    u.prihlas(vstup, tajne).then(function (kdo) {
      bezi = false;
      // Heslo z pole mizí vždycky, ať to dopadlo jakkoliv.
      vycistiHeslo(el);
      ukaz(el, 'prihPrubeh', false);
      nabidni.potvrzeni = false;
      nabidni.obnova = false;
      rekni('Signed in as ' + kdo.mail);
      kresli(el);
      // Do appky se jde AŽ potom, co se vyřídí nabídka prvního srovnání.
      // Kdyby se šlo hned, nabídka by se mihla a zmizela, viz oddíl
      // PRVNÍ SROVNÁNÍ výš.
      zeptejSe(el, function () {
        var a = A();
        if (a && a.poPrihlaseni) a.poPrihlaseni();
      });
    }, function (e) {
      bezi = false;
      vycistiHeslo(el);
      ukaz(el, 'prihPrubeh', false);
      // Znovuposlání potvrzení se odkrývá JEDINĚ tady a jedině podle
      // strojového kódu, viz hlavička, bod 4. Zapomenuté heslo se
      // nabízí po odmítnutých údajích, protože právě to je chvíle, kdy
      // si na ně člověk nemůže vzpomenout.
      var kod = (e && e.kod) || '';
      if (kod === 'email_not_confirmed') nabidni.potvrzeni = true;
      if (kod === 'invalid_credentials') nabidni.obnova = true;
      hlas(el, 'prihChyba', (e && e.message) || 'The sign in failed.');
      // Server se přeměří, protože tohle je přesně ta chvíle, kdy se
      // člověk ptá, jestli za to nemůže on.
      stavZjisten = false;
      zjistiStav(el);
      kresliPomoc(el);
    });
  }

  // ============================================================
  // REGISTRACE NOVÉHO ÚČTU
  // ============================================================

  function registrujSe(el) {
    if (bezi) return;
    var u = U();
    if (!u) {
      hlas(el, 'prihChyba', 'This build of the app cannot create an account.');
      return;
    }
    var m = pole(el, 'prihMail');
    var h = pole(el, 'prihHeslo');
    var vstup = m ? m.value : '';
    var tajne = h ? h.value : '';
    if (!String(vstup).trim() || !String(tajne)) {
      hlas(el, 'prihChyba', 'Fill in an e-mail and a password.');
      return;
    }

    bezi = true;
    hlas(el, 'prihChyba', '');
    ukaz(el, 'prihPrubeh', true);
    Z.cvak('mechanika');

    u.registruj(vstup, tajne).then(function (kdo) {
      bezi = false;
      vycistiHeslo(el);
      ukaz(el, 'prihPrubeh', false);
      nabidni.potvrzeni = false;
      nabidni.obnova = false;
      rekni('Account created, signed in as ' + kdo.mail);
      kresli(el);
      zeptejSe(el, function () {
        var a = A();
        if (a && a.poPrihlaseni) a.poPrihlaseni();
      });
    }, function (e) {
      bezi = false;
      vycistiHeslo(el);
      ukaz(el, 'prihPrubeh', false);
      var kod = (e && e.kod) || '';
      if (kod === 'signup_disabled') {
        hlas(el, 'prihChyba', 'Registration is disabled. Ask the owner to enable it.');
      } else {
        hlas(el, 'prihChyba', (e && e.message) || 'Account creation failed.');
      }
      stavZjisten = false;
      zjistiStav(el);
      kresliPomoc(el);
    });
  }
  // ============================================================
  // NOVÉ HESLO Z ODKAZU
  //
  // Do tohohle stavu se obrazovka dostane jedině tak, že preview/ucet.js
  // našel při startu ve fragmentu adresy odkaz z mailu s type=recovery.
  // Token drží ucet.js v paměti a do trezoru ho uloží teprve tehdy, když
  // se heslo doopravdy změní, takže mezitím je člověk pořád nepřihlášený.
  // ============================================================

  function nastavHeslo(el) {
    if (bezi) return;
    var u = U();
    if (!u) return;
    var n = pole(el, 'prihNove');
    var nove = n ? n.value : '';
    var delka = u.delkaHesla ? u.delkaHesla() : 8;
    if (String(nove).length < delka) {
      hlas(el, 'prihChybaHeslo', 'The new password needs at least ' + delka + ' characters.');
      return;
    }

    bezi = true;
    hlas(el, 'prihChybaHeslo', '');
    ukaz(el, 'prihPrubehHeslo', true);
    Z.cvak('mechanika');

    u.zmenHeslo(nove).then(function (kdo) {
      bezi = false;
      vycistiHeslo(el);
      ukaz(el, 'prihPrubehHeslo', false);
      nabidni.potvrzeni = false;
      nabidni.obnova = false;
      rekni('Password changed, signed in as ' + kdo.mail);
      kresli(el);
      // Po změně hesla je člověk přihlášený, tedy je to táž událost jako
      // úspěšné přihlášení a rám appky se o ní musí dozvědět stejně.
      var a = A();
      if (a && a.poPrihlaseni) a.poPrihlaseni();
    }, function (e) {
      bezi = false;
      vycistiHeslo(el);
      ukaz(el, 'prihPrubehHeslo', false);
      // Vypršelý odkaz zahodil ucet.js sám, takže obrazovka spadne zpátky
      // na přihlášení a nabídne poslat nový. Věta z ucet.js zůstává
      // vidět, protože ji nese zOdkazu().veta.
      if ((e && e.kod) === 'otp_expired') nabidni.obnova = true;
      hlas(el, 'prihChybaHeslo', (e && e.message) || 'The password could not be changed.');
      kresli(el);
      if ((e && e.kod) === 'otp_expired') {
        hlas(el, 'prihChyba', (e && e.message) || '');
      }
    });
  }

  function zahodOdkaz(el) {
    if (bezi) return;
    var u = U();
    if (!u) return;
    u.zahodOdkaz();
    vycistiHeslo(el);
    hlas(el, 'prihChybaHeslo', '');
    Z.cvak('mechanika');
    rekni('The old password stays');
    kresli(el);
  }

  function odhlasSe(el) {
    if (bezi) return;
    var u = U();
    if (!u) return;
    bezi = true;
    Z.cvak('mechanika');
    u.odhlas().then(function () {
      bezi = false;
      nabidni.potvrzeni = false;
      nabidni.obnova = false;
      // Nabídka i věta o nenačtených datech patří k přihlášení, takže
      // s ním odchází. Nechat je viset by znamenalo tlačítko Odeslat
      // přístroj nahoru bez přihlášení, tedy úkon, který nemá kam vést.
      nabidka = null;
      chybaDat = '';
      rekni('Signed out, the sign in is deleted');
      kresli(el);
      var a = A();
      if (a && a.poOdhlaseni) a.poOdhlaseni();
    });
  }

  /* TEČKY SE MUSÍ ZMĚŘIT ZNOVU. kokonut.js kreslí pole teček
     (.q-tecky) z rozměru hostitele a navěšuje se v okamžiku, kdy je
     obrazovka ještě .view bez .on, tedy display: none; v ní vrací
     getBoundingClientRect nulu a kresli() se vrátí bez jediné tečky.
     Naměřeno na 402 nad sestavenou appkou: 0 teček na Přihlášení,
     kdežto na Úvodu jich týž kód udělal 148, protože ta obrazovka
     zrovna viditelná byla. Rodina si o druhé měření sama neřekne
     (nemá pokus v rAF jako střídač), tak se příznak k1tecky sundá
     a navěšení se pustí znovu. Podruhé se to neopakuje, protože pak
     už nějaké tečky jsou. Oprava patří do kokonut.js, viz závěrečná
     zpráva. */
  function dorovnejTecky(el) {
    var pole = el.querySelector('.q-tecky');
    var K = window.Etalon.kokonut;
    if (!pole || pole.children.length) return;
    if (!K || typeof K.navesit !== 'function') return;
    delete pole.dataset.k1tecky;
    K.navesit(pole);
  }

  function kresli(el) {
    var u = U();
    dorovnejTecky(el);

    // Sestavení bez ucet.js. Obrazovka to řekne větou a pole nenabízí:
    // vyplněný formulář, který nemá kam odejít, je horší než jeho
    // nepřítomnost.
    if (!u) {
      ukaz(el, 'prihUcet', false);
      ukaz(el, 'prihNoveHeslo', false);
      ukaz(el, 'prihNikdo', true);
      ukaz(el, 'prihZpet', false);
      ukaz(el, 'prihPrubeh', false);
      ukaz(el, 'prihZnovuBox', false);
      ukaz(el, 'prihObnovaBox', false);
      ukaz(el, 'prihStavServeru', false);
      ukaz(el, 'prvniSrovnani', false);
      pis(el, 'prihStav', 'Unavailable');
      // OD VLNY 13 UŽ NENÍ PRAVDA ANI JEDNA PŮLKA TÉ VĚTY. Data v
      // přístroji nezůstávají (uloz() v data.js zapisuje jen vzhled
      // a příznak úvodu) a bez přihlášení není ani databáze, takže žijí
      // jen v paměti okna a se zavřením karty jsou pryč. Sestavení bez
      // vrstvy databáze je vývojářský stav, ne provozní, a věta to má
      // říct rovnou.
      pis(el, 'prihVeta', 'This build of the app has no database layer. ' +
        'Nothing you type here is kept once the tab closes.');
      hlas(el, 'prihChyba', '');
      return;
    }

    // Běžící pokus si obrazovku drží sám, viz hlavička, bod 2.
    if (bezi) return;

    var odkaz = u.zOdkazu();
    var prihlasen = u.mam();
    // Odkaz na obnovu má přednost před vším: člověk na něj právě klikl
    // a čeká, že se ho appka zeptá na nové heslo, ne že mu ukáže formulář
    // na to staré, které si nepamatuje.
    var ptaSeNaHeslo = !!odkaz.heslo;

    ukaz(el, 'prihNoveHeslo', ptaSeNaHeslo);
    ukaz(el, 'prihNikdo', !ptaSeNaHeslo && !prihlasen);
    ukaz(el, 'prihUcet', !ptaSeNaHeslo && prihlasen);
    ukaz(el, 'prihPrubeh', false);
    ukaz(el, 'prihPrubehHeslo', false);
    // Šipka zpátky. Bez brány je vidět vždycky, i nepřihlášenému: chodí
    // se sem z Nastavení a obrazovka bez lišty a bez šipky je past,
    // dovnitř se dá, ven ne. S bránou (BRANA v app.js) je při startu
    // historie prázdná a nepřihlášenému nemá šipka kam vést, takže se
    // skryje; přihlášený ji má i s bránou, ten sem přišel z appky.
    var a = A();
    var brana = !!(a && a.brana && a.brana());
    ukaz(el, 'prihZpet', prihlasen || !brana);

    if (ptaSeNaHeslo) {
      pis(el, 'prihStav', 'New password');
      return;
    }

    if (prihlasen) {
      var k = u.kdo();
      pis(el, 'prihStav', 'Signed in');
      pis(el, 'prihKdo', k.mail || 'account without an address');
      var den = denSlovy(k.kdy);
      pis(el, 'prihOd', den ? 'Signed in ' + den + '.' : 'Signed in.');
      // ÚČET MÍSTO ŘÁDKU ODHLÁŠENÍ, druhá vlna (Kokonut UI
      // user-account-menu.tsx, q-ucet). Spoušť nese jméno člověka
      // u přístroje a adresu účtu, tedy dvě různé věci: jméno je z dat
      // (D.jmenoCloveka), adresa od Supabase. Iniciála je pro oči,
      // odečítač ji přeskočí, jméno stojí vedle ní celé.
      var jmeno = D.jmenoCloveka(D.ja()) || 'Signed in';
      pis(el, 'prihUcetJmeno', jmeno);
      pis(el, 'prihUcetMail', k.mail || 'account without an address');
      pis(el, 'prihUcetIni', jmeno.charAt(0).toUpperCase());
      kresliSrovnani(el);
      hlas(el, 'prihChyba', '');
      return;
    }

    ukaz(el, 'prvniSrovnani', false);
    pis(el, 'prihStav', 'Not signed in');
    ukaz(el, 'prihRegistruj', u.registruj ? true : false);
    ukaz(el, 'prihStavServeru', true);
    kresliPomoc(el);
    kresliStav(el);
    if (!stavZjisten) zjistiStav(el);

    // Vypršelá relace i nevyšlý odkaz z mailu se pojmenují, ale jen
    // v tomhle běhu appky. Po restartu je obrazovka zase jen prázdný
    // hlavní stav, protože důvod se neukládá: vysvětluje něco, co člověk
    // před chvílí viděl.
    if (odkaz.veta) {
      pis(el, 'prihVeta', odkaz.veta);
      nabidni.obnova = true;
      kresliPomoc(el);
    } else if (u.duvod() === 'vyprsela') {
      // Táž oprava jako o kus výš: v přístroji nezůstalo nic, protože
      // od vlny 13 v něm data nejsou. Co drží dál, je databáze.
      pis(el, 'prihVeta', 'The sign in expired and the server did not renew it. ' +
        'Sign in again, the data in the database stayed.');
    } else {
      pis(el, 'prihVeta', 'Sign in with an e-mail.');
    }
  }


  // Oko v poli hesla. Tlačítko jen přehodí typ vstupu, text v poli zůstane
  // ležet, aby se nepřepsalo a nepřekrylo s plovoucím popiskem. Popisek
  // tlačítka se přehazuje spolu se stavem, protože "Show" na odkrytém
  // hesle by mluvil opak toho, co udělá. Zmuchlík kreslí CSS z
  // aria-pressed, netřeba dvě ikony.
  function prehodHeslo(tlacitko) {
    var vstup = document.getElementById('prih-heslo');
    if (!vstup) return;
    var vidět = vstup.type === 'text';
    vstup.type = vidět ? 'password' : 'text';
    tlacitko.setAttribute('aria-pressed', vidět ? 'false' : 'true');
    tlacitko.setAttribute('aria-label', vidět ? 'Show the password' : 'Hide the password');
  }

  O.prihlaseni = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        var akce = b.dataset.akce;
        if (akce === 'prihlas') prihlasSe(el);
        if (akce === 'registruj') registrujSe(el);
        if (akce === 'potvrzeni') posliMail(el, 'potvrzeni');
        if (akce === 'obnova') posliMail(el, 'obnova');
        if (akce === 'noveHeslo') nastavHeslo(el);
        if (akce === 'ukazHeslo') prehodHeslo(b);
        if (akce === 'zahodOdkaz') zahodOdkaz(el);
        if (akce === 'srovNahoru') vyrid(el, 'nahoru');
        if (akce === 'srovDolu') vyrid(el, 'dolu');
        if (akce === 'srovNechat') vyrid(el, 'nechat');
      });

      // Popisek pole se zvedne, jakmile v poli něco je. Komponenta ho
      // zvedá při zaostření sama; bez tohohle by po odchodu z pole
      // dosedl zpátky na napsanou adresu a překryl ji. Heslo je tečkami,
      // ale platí pro ně totéž.
      el.addEventListener('input', function (e) {
        var vstup = e.target.closest ? e.target.closest('.q-pole-vstup') : null;
        if (!vstup) return;
        var obal = vstup.closest('.q-pole');
        if (obal) obal.classList.toggle('plove', !!vstup.value);
      });

      // Enter v poli dělá totéž co tlačítko. Z e-mailu se skáče na
      // heslo, z hesla se odesílá: je to jediná cesta, jak se přihlásit
      // bez sáhnutí na displej, a klávesnice iOS to slibuje popiskem
      // enterkeyhint už ve znamení.
      el.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        var m = e.target.closest('[data-pole="prihMail"]');
        if (m) {
          e.preventDefault();
          var h = pole(el, 'prihHeslo');
          if (h) h.focus();
          return;
        }
        if (e.target.closest('[data-pole="prihHeslo"]')) {
          e.preventDefault();
          prihlasSe(el);
          return;
        }
        if (e.target.closest('[data-pole="prihNove"]')) {
          e.preventDefault();
          nastavHeslo(el);
        }
      });

      // Odhlášení, druhotné řádky i tři cesty prvního srovnání jsou
      // řádky, ne tlačítka, takže si klávesnici musí obsloužit samy.
      // Bez toho by se na ně tabulátorem dalo dojet a nedalo zmáčknout.
      // Tlačítka se přeskakují: ta si Enter i mezerník obslouží sama
      // a druhá obsluha by je zmáčkla dvakrát.
      //
      // ZASTAVUJE SE I BUBLÁNÍ, ne jenom výchozí chování, a stálo to
      // jedno měření. Rám appky má na dokumentu vlastní obsluhu (app.js,
      // výběr TAHATKA), která na Enteru a mezerníku rytému řádku dopíše
      // r.click(). Sama o sobě je to správná věc a drží celou appku,
      // jenže tady by přišla na řadu po téhle obsluze a úkon by se
      // provedl dvakrát. Změřeno na Přihlášení: Enter na řádku Odeslat
      // přístroj nahoru poslal data dvakrát. Závora bezi to nechytí,
      // protože se mezi dvěma posluchači stihne vyprázdnit fronta
      // mikroúkolů a slib se splní. Kdo obsluhuje, ten událost zavírá.
      el.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var r = e.target.closest('[data-akce]');
        if (!r || r.tagName === 'BUTTON') return;
        var akce = r.dataset.akce;
        var co = {
          odhlas: function () { odhlasSe(el); },
          potvrzeni: function () { posliMail(el, 'potvrzeni'); },
          obnova: function () { posliMail(el, 'obnova'); },
          zahodOdkaz: function () { zahodOdkaz(el); },
          srovNahoru: function () { vyrid(el, 'nahoru'); },
          srovDolu: function () { vyrid(el, 'dolu'); },
          srovNechat: function () { vyrid(el, 'nechat'); }
        }[akce];
        if (!co) return;
        e.preventDefault();
        e.stopPropagation();
        co();
      });

      // Přístroj, který byl přihlášený už před tímhle vydáním, se na
      // počty zeptá při prvním otevření obrazovky. Jednou za běh appky:
      // opakovat to při každém překreslení by znamenalo devět dotazů na
      // server pokaždé, když se v datech cokoli hne.
      var u = U();
      if (u && u.mam() && S()) zeptejSe(el, null);
    },

    /** Vteřinová smyčka rámu appky. Jediné, co tady tiká, je odpočet
        zámku na posílání mailů, a jenom tehdy, když nějaký běží. */
    tik: function (el) {
      if (bezi || !mailDo) return;
      kresliPomoc(el);
      if (!zamceno()) mailDo = 0;
    },

    kresli: kresli
  };
}());
