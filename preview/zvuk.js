/* ============================================================
   Etalon, zvuk a haptika.

   Tabulka je v docs/03-design.md, oddíl Zvuk a haptika. Obojí je
   volitelné a obojí má v Nastavení v harmonice Přístroj svou vlastní
   páčku. Krok 2 z docs/apple-plans/10-technologies.md, Apple
   v playing-haptics: "Make haptics optional". Volitelný není totéž co
   vypnutý, a proto je haptika i po kroku 2 ve výchozí podobě zapnutá:
   kdo si ji nezapne, nesmí poznat žádný rozdíl, protože vibrace měla
   dosud každý. Přepínač ji umí zhasnout, ne ji zaniknout.

   DVĚ PÁČKY, JEDNA PRO KAŽDÝ. Zvuk je defaultně vypnutý, haptika
   defaultně zapnutá, a je to záměr, ne nedůsledek. Zvuk v dílně
   překřikuje a telefon je v kapse ztlumený; hmat funguje pořád a je
   jediná odezva, kterou člověk v kapse vůbec dostane. Proto zvuk
   nikdy nenese rozhodnutí samo, jen se k němu přidává.

   Nic se nestahuje ze souborů. Každý zvuk se skládá až při stisku
   z oscilátoru a šumu. Důvod je doktrinální i praktický: appka nemá
   sahat na síť a cvaknutí gumy je stejně jen krátký šumový impulz
   s obálkou. Vzorky by k tomu přidaly jen několik set kilobajtů.

   Zvuk se vybírá podle materiálu, ne podle akce. Co to vydává, tak to
   zní: guma tlumeně, kov ostře, medailon dutě s dozvukem. Kdyby se
   vybíral podle akce, znělo by ucho rozhraní, ne přístroj.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  var ctx = null;        // AudioContext, vzniká až po prvním doteku
  var mix = null;        // společné zesílení, jediné místo na hlasitost
  var buf = null;        // jeden kus bílého šumu na celý běh
  var zapnuto = false;   // zvuk, vlastní páčka, defaultně vypnutý
  // Výchozí stav je ZAPNUTÝ, stejně jako před krokem 2. Kdo si haptiku
  // nezapne, nesmí poznat žádný rozdíl, a to je podmínka, ne volba.
  var hapnuto = true;    // haptika, vlastní páčka, defaultně zapnutá
  var dotek = false;     // prohlížeč pustí zvuk až po gestu uživatele
  var naposled = {};     // kdy naposled zněl který materiál

  // Celková hlasitost. Přístroj v dílně nemá překřikovat dílnu, cvaknutí
  // má být slyšet z délky paže, ne z vedlejší místnosti.
  var HLASITOST = 0.7;

  // Dvě cvaknutí blíž než 25 ms nejsou dvě cvaknutí, ale praskot.
  // Žádná mechanika to fyzicky nestihne, tak to nestíhá ani tahle.
  var ROZESTUP = 25;

  /** Kontext se vyrábí líně a jen v gestu. Prohlížeč jiný nepustí
      a kontext založený při startu appky zůstane viset uspaný. */
  function kontext() {
    if (ctx) return ctx;
    if (!dotek) return null;
    var A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    try {
      ctx = new A();
      mix = ctx.createGain();
      mix.gain.value = HLASITOST;
      mix.connect(ctx.destination);
    } catch (e) {
      ctx = null;
      mix = null;
    }
    return ctx;
  }

  /** iOS kontext po hovoru nebo po uspání telefonu sám přeruší.
      Probouzí se proto při každém gestu, ne jednou při startu. */
  function probud() {
    if (!ctx || ctx.state === 'running') return;
    try {
      var p = ctx.resume();
      if (p && p['catch']) p['catch'](function () {});
    } catch (e) {}
  }

  // Posluchač v zachytávací fázi, aby doběhl dřív než obsluha tlačítka,
  // která zvuk vyžádá. Zůstává navěšený, protože kontext se může uspat
  // kdykoliv a další dotek ho má zase probrat.
  ['pointerdown', 'touchstart', 'keydown'].forEach(function (udalost) {
    document.addEventListener(udalost, function () {
      dotek = true;
      if (zapnuto) { kontext(); probud(); }
    }, { capture: true, passive: true });
  });

  /** Jeden kus bílého šumu na celý běh. Šum je pořád stejný, takže nemá
      smysl počítat nový buffer při každém ťuknutí. Obálku dělá zesilovač,
      ne přepočítané vzorky, jinak by rychlé ťukání zaplňovalo paměť. */
  function sum() {
    if (buf) return buf;
    var vzorku = Math.floor(ctx.sampleRate * 0.4);
    buf = ctx.createBuffer(1, vzorku, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < vzorku; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  /** Náraz dvou povrchů. Pásmová propust říká, jak je materiál tvrdý:
      guma nízko a široce, kov vysoko a úzce. Náběh 2 ms je tam proto,
      aby v reproduktoru lupl materiál, ne skok napětí. */
  function naraz(kdy, delka, hlasitost, stred, q) {
    var z = ctx.createBufferSource();
    z.buffer = sum();
    var f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = stred;
    f.Q.value = q;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, kdy);
    g.gain.exponentialRampToValueAtTime(hlasitost, kdy + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, kdy + delka);
    z.connect(f);
    f.connect(g);
    g.connect(mix);
    // Náhodný začátek v šumu. Dvě cvaknutí za sebou pak nejsou tentýž
    // vzorek a nezní to jako smyčka, ale jako dva stisky.
    z.start(kdy, Math.random() * 0.25);
    z.stop(kdy + delka + 0.02);
  }

  /** Doznívající tón, tedy kov, pružina, západka. Výška lehce klesá,
      protože to z tónu dělá úder. Ustálená výška zní jako pípnutí,
      a pípání do přístroje nepatří. */
  function ton(kdy, od, na, delka, hlasitost, tvar) {
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = tvar || 'triangle';
    o.frequency.setValueAtTime(od, kdy);
    o.frequency.exponentialRampToValueAtTime(na, kdy + delka);
    g.gain.setValueAtTime(0.0001, kdy);
    g.gain.exponentialRampToValueAtTime(hlasitost, kdy + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, kdy + delka);
    o.connect(g);
    g.connect(mix);
    o.start(kdy);
    o.stop(kdy + delka + 0.02);
  }

  /* Materiály. Sloupec Zvuk z tabulky v 03-design.md, přeložený do
     toho, co ten materiál dělá při nárazu. */
  var HLASY = {
    // Guma je měkká a tlumená. Krátký nízký náraz, žádný doznělý tón,
    // protože guma nezvoní.
    guma: function (t) {
      naraz(t, 0.045, 0.32, 850, 1.6);
    },

    // Páčka je tvrdá. Ostrý šum vysoko plus krátká špička kovu, tedy
    // dva zdroje z jednoho úderu: doraz a rozkmitaný plíšek.
    kov: function (t) {
      naraz(t, 0.03, 0.40, 3800, 4.5);
      ton(t, 2400, 1400, 0.035, 0.05, 'square');
    },

    // Medailon je dutý kus kovu. Dvě složky dozvuku schválně nejsou
    // v harmonickém poměru, jinak by z toho byl zvonek, ne součástka.
    medailon: function (t) {
      naraz(t, 0.035, 0.3, 1200, 2);
      ton(t, 620, 480, 0.17, 0.08, 'triangle');
      ton(t, 1015, 900, 0.11, 0.03, 'sine');
    },

    // Cedule je destička, která spadne na doraz. Dva nárazy za sebou,
    // dopad a dosednutí. Jediný náraz by zněl jako klepnutí do stolu.
    cedule: function (t) {
      naraz(t, 0.05, 0.42, 560, 1.2);
      naraz(t + 0.035, 0.04, 0.2, 900, 1.6);
    },

    // Knoflík po zubech. Nejtišší zvuk v appce, protože při otáčení
    // jich zazní deset za vteřinu a hlasitý by z toho byl řinkot.
    tik: function (t) {
      naraz(t, 0.015, 0.22, 5200, 6);
    },

    // Mechanika: páčka dole, pak západka. Rozestup 30 ms je to,
    // co dělá rozdíl mezi jedním cvaknutím a soukolím.
    mechanika: function (t) {
      naraz(t, 0.025, 0.38, 2600, 3.5);
      ton(t, 1600, 1100, 0.03, 0.05, 'square');
      naraz(t + 0.03, 0.05, 0.26, 700, 1.4);
    },

    // Chyba nemá zvuk, tabulka to říká výslovně. Hlásí se hmatem.
    // Zvuk chyby by byl jediné místo v appce, kde přístroj kárá.
    chyba: null
  };

  /* Haptika podle stejné tabulky. Vibrace umí jen délku, ne sílu, takže
     tvrdá znamená delší puls a dvojitá dva pulsy s mezerou. Pole je
     střídavě vibrace a pauza v milisekundách. */
  var HMAT = {
    guma: 8,                   // lehká, jen potvrzení stisku
    kov: 18,                   // tvrdá, páčka dosedne
    tik: 4,                    // jemná, jeden zub knoflíku
    medailon: [14, 26, 6],     // střední a slabší ozvěna, to je ten dozvuk
    cedule: null,              // žádná, počítadlo se překlopí samo a nikdo se ho nedotkl
    mechanika: [10, 40, 10],   // dvojitá, páčka a západka
    chyba: [22, 60, 22]        // dvojitá tvrdá, jediné místo, kde přístroj odmítá
  };

  /** Jediné, co se volá z appky. Druh je materiál, ne název akce:
      stejný materiál zní stejně, ať ho vydá kterékoliv tlačítko.
      Nesmí spadnout ani na zařízení, které zvuk neumí vůbec. */
  function cvak(druh) {
    try {
      var ted = Date.now();
      if (naposled[druh] > 0 && ted - naposled[druh] < ROZESTUP) return;
      naposled[druh] = ted;

      // Haptika má svou páčku a ve výchozí podobě je ZAPNUTÁ, stejně
      // jako před krokem 2. Kdo si ji nezapne, nesmí poznat žádný
      // rozdíl, protože vibraci měla dosud každý. Vypnutá haptika je
      // přesně tohle: h = null, podmínka neplatí a navigator.vibrate
      // se vůbec nevolá. Tabulka HMAT zůstává nedotčená, jen se nečte,
      // takže zapnutí nemůže přinést nic nového a rozšíření HMAT
      // musí projít toutéž páčkou.
      // Kdo by chtěl HMAT rozšířit nebo přejmenovat, musí si pamatovat,
      // že nový materiál je slyšet jen se zapnutou haptikou. Bez ní je
      // stejně tichý jako cedule, která v tabulce stojí schválně s null.
      var h = hapnuto ? HMAT[druh] : null;
      if (h && navigator.vibrate) {
        try { navigator.vibrate(h); } catch (e) {}
      }

      if (!zapnuto) return;
      var hlas = HLASY[druh];
      if (typeof hlas !== 'function') return;
      var c = kontext();
      if (!c) return;
      probud();
      // Náskok jedné milisekundy. Plánovat na currentTime přesně znamená
      // občas plánovat do minulosti a přijít o náběh obálky.
      hlas(c.currentTime + 0.001);
    } catch (e) {}
  }

  /** Přepínač zvuku z nastavení. Kontext se probouzí jen tehdy, když už
      nějaký dotek byl. Při startu appky prohlížeč probuzení zamítne
      a kontext by zůstal viset uspaný až do restartu. */
  function nastavZvuk(stav) {
    zapnuto = !!stav;
    if (zapnuto && dotek) { kontext(); probud(); }
  }

  /** Přepínač haptiky z nastavení. Nic jiného neřídí a nic jiného
      nepotřebuje: haptika nemá kontext, jen vzorec, který se čte při
      samotném cvaknutí. Na zařízení bez navigator.vibrate je to
      neškodné, protože podmínka v cvak() stejně neplatí. */
  function nastavHaptiku(stav) {
    hapnuto = !!stav;
  }

  window.Etalon.zvuk = {
    cvak: cvak, nastavZvuk: nastavZvuk, nastavHaptiku: nastavHaptiku
  };
})();
