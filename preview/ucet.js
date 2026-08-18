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

   VEŘEJNÝ KLÍČ V SOUBORU JE V POŘÁDKU a není to nedopatření. Publishable
   klíč je k tomu určený, chrání ho RLS na straně serveru a v sestaveném
   index.html je z principu vidět. Ověřeno měřením: veřejným klíčem bez
   přihlášení vrátí každá z dvanácti tabulek prázdno a zápis vrátí 401
   "new row violates row-level security policy". Servisní klíč tady
   nikdy nebude, ten by RLS obešel a repozitář je veřejný.

   HESLO SE NIKAM NEUKLÁDÁ. Drží se v argumentu po dobu jednoho volání,
   odejde do těla dotazu a víc se ho nikdo nedotkne. Do trezoru se
   nedostane, do konzole se nevypíše, do zálohy nepřejde.

   ČTYŘI VĚCI, KTERÉ SE TADY NESMÍ POKAZIT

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
    zapis({ verze: VERZE, relace: r });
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

  /** Přístupový token. Je tady kvůli synchronizaci dat z položky 8,
      která bez něj nemá čím podepsat dotaz. Obrazovka ho nikdy nevolá. */
  function token() {
    var r = relace();
    return (r && typeof r.token === 'string') ? r.token : '';
  }

  /** Odhlášení musí přihlášení doopravdy smazat, ne jen přepsat prázdnou
      relací: obrazovka to člověku slibuje. Klíč mizí celý. */
  function smaz() {
    try {
      localStorage.removeItem(KLIC);
      return true;
    } catch (e) {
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

  var VETY = {
    invalid_credentials: 'E-mail nebo heslo nesedí. Zkus to znovu.',
    email_not_confirmed: 'Účet ještě není potvrzený. Klikni na odkaz ' +
      'v potvrzovacím mailu a pak se přihlas.',
    validation_failed: 'Vyplň e-mail i heslo.',
    user_banned: 'Tenhle účet je zablokovaný.',
    signup_disabled: 'Nové účty se tady nezakládají.',
    over_request_rate_limit: 'Moc pokusů po sobě. Počkej minutu a zkus to znovu.',
    over_email_send_rate_limit: 'Moc pokusů po sobě. Počkej minutu a zkus to znovu.'
  };

  /** Chyba s hotovou českou větou. Příznak jePojmenovana říká obrazovce,
      že věta pojmenovává skutečný stav, ne že se jen nepovedlo. */
  function chyba(veta, pojmenovana) {
    var e = new Error(veta);
    e.jePojmenovana = !!pojmenovana;
    return e;
  }

  function vetaZeStavu(stav, kod) {
    if (kod && VETY[kod]) return chyba(VETY[kod], true);
    if (stav === 429) return chyba(VETY.over_request_rate_limit, true);
    if (stav === 401 || stav === 403) {
      return chyba('Appka se u serveru neohlásila správně. ' +
        'Přihlášení tímhle sestavením nepůjde.', true);
    }
    if (stav === 500 || stav === 502 || stav === 503 || stav === 504) {
      return chyba('Server má potíže. Zkus to za chvíli.', true);
    }
    if (stav === 400) return chyba('Přihlášení se nepovedlo. Zkus to znovu.', false);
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

  /** Běží appka po síti? Ze souboru (file:) a z rozbaleného balíčku se
      na Supabase nedovoláme a nemá smysl to zkoušet. */
  function poSiti() {
    return location.protocol === 'http:' || location.protocol === 'https:';
  }

  /** Dotaz s lhůtou. AbortController je jediná cesta, jak se ubránit
      spojení, které se ani neodmítne, ani neodpoví: bez něj by tlačítko
      Přihlásit zůstalo viset napořád. */
  function posli(cesta, telo, navicHlavicky) {
    var rizeni = new AbortController();
    var casovac = setTimeout(function () { rizeni.abort(); }, LHUTA);
    return fetch(URL_SUPABASE + cesta, {
      method: 'POST',
      headers: hlavicky(navicHlavicky),
      body: JSON.stringify(telo),
      signal: rizeni.signal,
      cache: 'no-store',
      redirect: 'error'
    }).then(function (o) {
      clearTimeout(casovac);
      return o;
    }, function (e) {
      clearTimeout(casovac);
      throw e;
    });
  }

  /** Tělo odpovědi jako objekt, i když to není JSON. Prázdný objekt je
      lepší než výjimka: chybu pak pojmenuje číslo stavu. */
  function telo(o) {
    return o.json().catch(function () { return {}; });
  }

  /** Přihlášení e-mailem a heslem.

      Splní se { mail, uid }, odmítne se chybou, jejíž .message JE hotová
      česká věta. Záměrně tu není závora na navigator.onLine: o dotaz si
      člověk řekl tlačítkem, takže má dostat větu, ne ticho.

      E-mail se ořízne o bílé místo, heslo NE. Mezera může být jeho
      součástí a tiché ořezání hesla je vada, kterou nikdo nenajde. */
  function prihlas(mail, heslo) {
    var adresa = String(mail == null ? '' : mail).trim();
    var tajne = String(heslo == null ? '' : heslo);
    if (!adresa || !tajne) {
      return Promise.reject(chyba('Vyplň e-mail i heslo.', true));
    }
    if (!poSiti()) {
      return Promise.reject(chyba('Na server se nedá dosáhnout. ' +
        'Zkontroluj připojení.', true));
    }
    return posli('/auth/v1/token?grant_type=password',
      { email: adresa, password: tajne }
    ).then(function (o) {
      return telo(o).then(function (d) {
        if (!o.ok) throw vetaZeStavu(o.status, d && d.error_code);
        var umyty = ulozRelaci(d);
        if (!umyty) throw chyba('Server poslal odpověď, které appka nerozumí.', false);
        duvodStavu = '';
        return umyty;
      });
    }, function (e) {
      // Chyba, kterou jsme vyrobili sami, projde beze změny. Cizí výjimka
      // je vždycky síť nebo lhůta: fetch se odmítne jedině tehdy, když
      // dotaz vůbec neodešel nebo se přerušil.
      if (e && e.message && e.jePojmenovana !== undefined) throw e;
      if (e && e.name === 'AbortError') {
        throw chyba('Server se neozval do dvaceti vteřin.', true);
      }
      throw chyba('Na server se nedá dosáhnout. Zkontroluj připojení.', true);
    });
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

  window.Etalon.ucet = {
    mam: mam,
    kdo: kdo,
    token: token,
    smaz: smaz,
    duvod: duvod,
    prihlas: prihlas,
    obnov: obnov,
    odhlas: odhlas
  };
}());
