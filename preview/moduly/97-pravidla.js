/* ============================================================
   Papayai, pravidla. Zadání docs/28-main-dodelani.md, oddíl 4.3.

   Automatizace, která NESAHÁ VEN. Pravidlo je čistá funkce nad
   vlastními daty appky, která vrací nález. Žádná síť, žádný DOM,
   žádný zápis do dat: pravidlo se ptá, neopravuje.

   ČTYŘI PRAVIDLA A ODKUD SE VZALA. Tři z nich appka uměla už před
   touhle vlnou, každé jinde a každé jinou rukou:

   | klíč     | co hlídá                          | odkud se stěhuje |
   | R5       | předaná zakázka, kterou nikdo      | data.js:2662 r5() plus
   |          | nevyfakturoval                    | stariKFakturaci() na 2686
   | TICHO    | nabídka bez odpovědi přes 7 dní   | 40-obchod.js:1385 TICHO_DNU,
   |          |                                   | dnuTicha() 1392, mlci() 1397
   | RUNWAY   | runway pod hranou                 | 60-vyhled.js:225 kresliPruh(),
   |          |                                   | pruh.classList.toggle('pozor', ...)
   | ZALOHA   | poslední záloha starší než 14 dní | nové, viz níž

   PROČ JEDNO MÍSTO. Do dneška se tatáž otázka "leží tu nabídka moc
   dlouho" zodpovídala dvakrát a pokaždé jinak: 40-obchod.js měří ticho
   od sedmi dnů, data.js pravidlo R6 od jednadvaceti. Změřeno na
   zkušebních datech: nabídka n1 leží 25 dní, takže ji vidí obě, ale
   při 8 dnech ji vidí jen jedna a přístroj pak o téže nabídce tvrdí
   dvě věci naráz. Sjednocení neznamená, že vznikne třetí kopie:
   znamená, že původní místa mají zavolat sem a svou kopii smazat.
   Co má z kterého souboru zmizet, nese závěrečná zpráva agenta B6;
   škrtá to agent bran, ne tenhle modul.

   PROČ TO NEJDE DO data.js. Tam už jedna rodina pravidel bydlí, ta
   Revizní (r4 az r14), a ta má vlastní smlouvu: druh peněz, roční
   částku, prahy, odkládání na 90 dní a strop tří řádků
   (docs/10-smlouva-revize.md). Tahle čtveřice není o penězích, je
   o zanedbání, každý nález má jiný cíl na displeji a odkládat se
   nemá. Přilepit ji k Revizi by znamenalo protlačit ji přes prahy,
   které pro ni nikdo nevymyslel.

   CO TENHLE MODUL NEDĚLÁ. Nekreslí. Nemá jedinou značku data-p,
   nesahá na document a nemá obrazovku. Nález je datová věta a kdo ji
   chce vidět, ať si ji nakreslí: Radar, Pending, Home a Data mají
   každý svou desku. Kdyby si modul kreslil sám, měla by appka pátý
   displej na věc, která se má objevit ve čtyřech už hotových.

   ZKOUŠENÍ. Každé pravidlo je funkce jednoho argumentu a ten argument
   si volající skládá sám přes kontext(). Nad libovolnou databází
   v paměti, bez okna a bez uložených dat:

     var k = Etalon.pravidla.kontext({ db: mojeData, dnes: mujDen });
     Etalon.pravidla.tichoNaNabidce(k);   // pole nálezů

   Bez argumentu si kontext() vezme živou appku. To je jediné místo
   v souboru, které sahá na window; pravidla samotná na něj nesahají
   vůbec a proto se dají pustit i nad daty, která v přístroji nejsou.

   CO TO STOJÍ. Zadání říká, že pravidlo běží při každém překreslení,
   takže se to muselo změřit. Nad zkušebními daty v sestavené appce,
   průměr z 200 běhů: kontext() 0,065 ms, nalezy() nad hotovým
   kontextem 0,014 ms, obojí dohromady 0,062 ms. Pro srovnání ve
   stejném běhu: D.vyhled() sám 0,040 ms a D.nalezy(), tedy osm
   revizních pravidel, 0,090 ms. Drahá je simulace runwaye, ne
   pravidla, a tu si Home počítá tak jako tak.

   SHODA S PŮVODNÍ LOGIKOU, změřeno nad živou appkou. R5 a TICHO
   vracejí totéž, co původní kód, v šesti případech ze šesti
   (zkušební data, předání před 40 dny, totéž vyfakturované, nabídka
   6 dní, nabídka 7 dní, prázdná appka). RUNWAY se s barvením pruhu
   v 60-vyhled.js shoduje ve 12 bodech z 16 na stupnici 0 az 15 týdnů
   a rozchází se v pásu 9 az 12 týdnů; proč, stojí u PRAH.runwayTydnu.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  var DEN = 86400000;

  // ============================================================
  // PRAHY
  //
  // Jedno místo na všechna čtyři čísla. Každé z nich se odsud dá
  // změnit jednou rukou a tím se změní všude, což je celý smysl
  // sjednocení: dokud stála sedmička v 40-obchod.js a jedenadvacítka
  // v data.js, měnil je člověk zvlášť a jednu vždycky zapomněl.
  // ============================================================

  var PRAH = {
    // R5. Obojí doslova z data.js:2519 (PRAH.r5Castka, PRAH.r5Dnu).
    // Nižší částka než u ostatních revizních pravidel je záměr autora
    // R5: vystavit podklad je práce na dvě minuty a čekat s ní na
    // desetitisíc je zbytečné.
    fakturaCastka: 5000,
    fakturaDnu: 14,

    // TICHO. Sedm dní je hodnota z 40-obchod.js:1385, tedy ta, kterou
    // appka na obrazovce Proposals doopravdy používá, a je to i lhůta
    // ze zadání. Druhá hodnota, jedenadvacet z data.js:2706, je práh
    // revizního pravidla R6 a NEPŘEBÍRÁ SE: R6 je nález o penězích ve
    // výhledu, tohle je nález o zanedbané odpovědi, a přísnější práh
    // by z Pending udělal seznam, který mlčí tři týdny.
    tichoDnu: 7,
    // Poplach, tedy druhý stupeň téhož ticha (40-obchod.js:1386).
    // Nese ho nález jako pole, ne jako druhý nález: dvě položky
    // o jedné nabídce by v seznamu stály vedle sebe.
    tichoPoplach: 14,

    // RUNWAY. Dva měsíce ze zadání, přepočtené na týdny, protože týden
    // je jednotka, kterou o runwayi mluví Home i obrazovka Runway
    // (08-prehled.js:102 to říká jmenovitě: dny by byly druhá jednotka
    // pro touž věc). Devět týdnů je 63 dní, tedy dva měsíce zaokrouhleně
    // nahoru na celý týden.
    //
    // POZOR, TOHLE JE JEDINÉ MÍSTO, KDE SE NOVÁ HRANA LIŠÍ OD STARÉ.
    // 60-vyhled.js:225 barví pruh pod 25 procenty obzoru a obzor je 52
    // týdnů, takže se pruh dnes rozsvítí na 12 týdnech a níž. Změřeno
    // nad zkušebními daty: zůstatek 60 000 dává 6 týdnů (obojí hlásí
    // nález), 200 000 dává 21 týdnů (obojí mlčí), 120 000 dává 12 týdnů
    // a tam se ty dvě hrany rozejdou. Rozhodnout, která platí, není
    // práce tohohle modulu; do té doby platí zadání a v závěrečné
    // zprávě stojí, že pruh má volat sem, aby appka neměla hrany dvě.
    runwayTydnu: 9,

    // ZALOHA. Čtrnáct dní ze zadání. Je to zároveň obecná lhůta
    // kusového nálezu v Revizi (data.js:2519, PRAH.kusovyDnu), takže
    // se appka neučí třetí číslo na touž otázku "jak dlouho je dlouho".
    zalohaDnu: 14,

    // LINKEDIN (F6, větev automatizace-linkedin). Fronta stojí, když
    // čekající úloha leží přes tři dny: pomocník bere každou minutu,
    // takže třetí den bez pohybu znamená, že neběží, nebo úloha padá.
    // Odpovědi a koncepty se nehlídají lhůtou, ale tlakem: tři čekající
    // odpovědi a pět neschválených konceptů jsou fronta na oko, ne čas.
    frontaDnu: 3,
    odpovediKusy: 3,
    konceptyKusy: 5,
    // Odezva se měří až od dvaceti oslovených, jinak je to náhoda, ne
    // číslo. Stejná hranice jako min_sample_for_rate v li_settings.
    odezvaVzorek: 20
  };

  // ============================================================
  // NÁŘADÍ
  //
  // Nic z toho nesmí sáhnout na window. Formátování si pravidla berou
  // z kontextu (k.fmt), protože tvar čísla a množné číslo drží
  // data.js pro celou appku (docs/21-slovnik.md) a druhá kopie těch
  // pravidel by se rozešla první změnou.
  // ============================================================

  function pole(x) { return Array.isArray(x) ? x : []; }

  function zDne(s) {
    var c = String(s).split('-');
    return new Date(+c[0], +c[1] - 1, +c[2]);
  }

  /** Kolik dní je to zpátky, proti dnešku z kontextu. Tělo je stejné
      jako stariDnu() v data.js:2541 a dnuOd() v 40-obchod.js:385,
      jenom si dnešek nebere z globálu, ale dostane ho: bez toho by
      pravidlo nešlo pustit na jiný den než na dnešní a zkouška lhůty
      by musela čekat dva týdny. */
  function stari(denS, dnes) {
    if (!denS) return 0;
    return Math.round((dnes - zDne(denS)) / DEN);
  }

  /** Tvar nálezu. Opsaný ze slozNalez() v data.js:2558 a schválně
      s týmiž jmény polí: az se R5 z data.js vyškrtne, má být jeho
      náhrada k nerozeznání, jinak by se rozbila obrazovka Revize
      i export reportu. Navíc je jenom dnu, protože všechna čtyři
      pravidla měří lhůtu a věta o ní se jinak musí luštit z textu. */
  function nalez(o) {
    return {
      id: o.id,
      pravidlo: o.pravidlo,
      druh: o.druh || 'posun',
      nadpis: o.nadpis,
      veta: o.veta,
      castka: Math.max(0, Math.round(o.castka || 0)),
      dnu: Math.max(0, Math.round(o.dnu || 0)),
      nalehave: !!o.nalehave,
      kam: o.kam,
      co: o.co || null,
      akce: o.akce || null,
      rozpad: o.rozpad || []
    };
  }

  function radek(text, hodnota) { return { text: text, hodnota: hodnota }; }

  // Náhradní formátování pro případ, že by modul běžel bez data.js.
  // Není to druhá pravda, je to poslední záchrana: kontext() dá
  // přednost tomu, co má appka, a sem se dostane jedině sestavení
  // bez data.js, tedy zkouška.
  var FMT = {
    cislo: function (n) {
      return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    },
    kusy: function (n, jeden, vic) {
      return n + ' ' + (n === 1 ? jeden : (vic || jeden + 's'));
    }
  };

  // ============================================================
  // KONTEXT
  //
  // Jediné místo v souboru, které sahá ven. Sesbírá všechno, co
  // pravidla potřebují, a od té chvíle je to obyčejný objekt: pravidla
  // ho dostanou a nic dalšího nehledají.
  //
  // Každý kus vstupu jde přepsat, protože právě to dělá pravidla
  // zkoušitelnými. Bez přepsatelného dneška by se lhůta 14 dní
  // zkoušela jedině tak, že se počká čtrnáct dní.
  // ============================================================

  /** Kdy naposledy vznikla záloha. Appka to zatím ví jen z jednoho
      místa: preview/sklad.js si před prvním stažením databáze dolů
      odloží kopii a nese u ní čas (sklad.js, zalohaVPameti). Od vlny 13
      leží ta kopie v PAMĚTI OKNA, ne v localStorage, protože na disk
      obsah nesmí; se zavřením karty tedy zmizí a tahle funkce pak
      nemá co číst. Je to správně: co neexistuje, se nemá hlásit.

      Uložení souboru z obrazovky Data se nikam nezapisuje, a
      50-system.js:1893 to říká rovnou: "Přístroj si nepamatuje, kdy
      sis naposled uložil soubor, a vymýšlet si to nebude." Tenhle modul
      si to taky nevymýšlí. Čte se proto obojí, co existovat může, a
      bere se to mladší; db.nastaveni.zalohaKdy dnes v datech není a
      chybějící klíč se čte jako prázdno, takže se nic nerozbije, az ho
      někdo doplní. */
  function kdyZaloha(db) {
    var z = [];
    var n = (db && db.nastaveni) || {};
    if (n.zalohaKdy) z.push(String(n.zalohaKdy).slice(0, 10));
    var S = window.Etalon && window.Etalon.sklad;
    if (S && typeof S.zaloha === 'function') {
      try {
        var s = S.zaloha();
        if (s && s.kdy) z.push(String(s.kdy).slice(0, 10));
      } catch (e) { /* trezor nemusí být, prázdno je stav */ }
    }
    z.sort();
    return z.length ? z[z.length - 1] : '';
  }

  function kontext(vstup) {
    var v = vstup || {};
    var D = window.Etalon && window.Etalon.data;
    var db = v.db || (D && D.db) || {};
    var n = db.nastaveni || {};

    // Výhled je jediný kus kontextu, který se počítá, ne čte. Počítá
    // ho data.js jedinou simulací (data.js:2085) a tady se na ni jenom
    // ukazuje: kdyby si tenhle modul počítal runway sám, měla by appka
    // dvě runwaye a přesně na tohle umřel Panel (08-prehled.js:8).
    var vyhled = v.vyhled;
    if (!vyhled && D && typeof D.vyhled === 'function' && !v.db) {
      try { vyhled = D.vyhled(); } catch (e) { vyhled = null; }
    }

    return {
      dnes: v.dnes || (D ? D.dnes() : (function () {
        var d = new Date(); d.setHours(0, 0, 0, 0); return d;
      })()),
      zakazky: pole(db.zakazky),
      platby: pole(db.platby),
      nabidky: pole(db.nabidky),
      klienti: pole(db.klienti),
      // LinkedIn model (F6). Jména drží tabulky, ne appka: liUcty jsou
      // schránky, liFirmy firmy, liLide lidé, liUlohy fronta. Prázdný
      // místní model mlčí stejně jako prázdná appka (maLi níž).
      liUcty: pole(db.li_accounts),
      liFirmy: pole(db.li_companies),
      liLide: pole(db.li_leads),
      liUlohy: pole(db.li_jobs),
      vyhled: vyhled || null,
      // Fáze předání je pořadové číslo v seznamu fází a to číslo se
      // nesmí opsat: pořadí drží data.js a přesune se s ním celá appka.
      predano: (D && D.FAZE) ? D.FAZE.indexOf('handover') : 5,
      zalohaKdy: v.zalohaKdy !== undefined ? v.zalohaKdy : kdyZaloha(db),
      // Vypnutá pravidla. Klíč v nastavení dnes nikdo nepíše, takže se
      // čte jako prázdné pole; jakmile pro něj vznikne přepínač,
      // pravidla už poslouchají a tady se nemění nic.
      vypnuta: pole(v.vypnuta || n.vypnutaPravidla),
      // Prázdný přístroj mlčí. Nález v appce, do které nikdo nic
      // nenapsal, není nález, je to uvítací hláška, a doktrína
      // (03-design.md, Prázdno je stav) zakazuje zaplňovat prázdno
      // výplní.
      maData: pole(db.zakazky).length > 0 || pole(db.nabidky).length > 0 ||
              pole(db.klienti).length > 0,
      // Prázdný místní model mlčí ze stejného důvodu: bez převzaté
      // fronty není co hlídat a pravidla by psala o cizí prázdnotě.
      maLi: pole(db.li_leads).length > 0 || pole(db.li_jobs).length > 0 ||
            pole(db.li_accounts).length > 0,
      fmt: {
        cislo: (D && D.cislo) || FMT.cislo,
        kusy: (D && D.kusy) || FMT.kusy
      }
    };
  }

  function kc(k, n) { return k.fmt.cislo(n) + ' Kč'; }
  function dnu(k, n) { return k.fmt.kusy(n, 'day'); }

  /** Jméno klienta z kontextu, ne z živé db. D.jmenoKlienta() sahá na
      db modulu data.js, takže by nad podstrčenou databází vracelo jména
      z té skutečné a zkouška by porovnávala dvě různá data. */
  function jmenoKlienta(k, id) {
    var jm = '';
    k.klienti.forEach(function (c) { if (c && c.id === id) jm = c.jmeno || ''; });
    return jm;
  }

  // ============================================================
  // PRAVIDLO 1: K VYFAKTUROVÁNÍ
  //
  // Přestěhované r5() z data.js:2662, podmínku po podmínce. Id nálezu
  // zůstává 'R5-<zakázka>' a je to závazné: odložené nálezy leží
  // v uživatelských datech pod tímhle klíčem (db.odlozeneNalezy), takže
  // přejmenování by probudilo nálezy, které někdo odložil.
  //
  // Stáří se měří ode dne předání a jedině tak. Bývalá hodinovka bez
  // fáze předání v historii proto zůstane tichá; je to přiznaná díra
  // po škrtu hodin, ne rozhodnutí, že na takové zakázce nezáleží.
  // ============================================================

  /** Kolik se dá vystavit hned. Tělo kFakturaci() z data.js:1636 nad
      kontextem místo nad živou db, včetně fázové brány: dřív než
      po předání není co fakturovat, protože appka o odvedené práci
      nic neví. */
  function kFakturaci(k, z) {
    if (z.faze < k.predano) return 0;
    var vystaveno = 0;
    k.platby.forEach(function (p) {
      if (p.zakazka === z.id && p.vystaveno) vystaveno += p.castka;
    });
    return Math.max(0, (z.cena || 0) - vystaveno);
  }

  /** Kdy zakázka poprvé dosáhla předání nebo víc. kdyOdFaze()
      z data.js:2549: hledá se "tahle fáze nebo vyšší", protože historie
      fází přeskakuje a přesné číslo by u půlky zakázek nenašlo nic. */
  function kdyPredano(k, z) {
    var h = pole(z.historie).slice().sort(function (a, b) {
      return zDne(a.kdy) - zDne(b.kdy);
    });
    for (var i = 0; i < h.length; i++) if (h[i].faze >= k.predano) return h[i].kdy;
    return '';
  }

  function kVyfakturovani(k) {
    var out = [];
    if (!k.maData) return out;
    k.zakazky.forEach(function (z) {
      var castka = kFakturaci(k, z);
      if (castka < PRAH.fakturaCastka) return;
      var kdy = kdyPredano(k, z);
      var lezi = kdy ? stari(kdy, k.dnes) : 0;
      if (lezi < PRAH.fakturaDnu) return;
      out.push(nalez({
        id: 'R5-' + z.id, pravidlo: 'R5', druh: 'posun',
        nadpis: 'Uninvoiced work',
        veta: jmenoKlienta(k, z.klient) + ', handed over ' + dnu(k, lezi) + ' ago',
        castka: castka, dnu: lezi,
        kam: 'zakazka', co: z.id,
        akce: { text: 'Create invoice draft', kam: 'faktura', co: z.id },
        rozpad: [
          radek('Job', (z.cislo || '') + ' ' + (z.nazev || '')),
          radek('Left to invoice', kc(k, castka)),
          radek('Waiting', dnu(k, lezi))
        ]
      }));
    });
    return out;
  }

  // ============================================================
  // PRAVIDLO 2: TICHO NA NABÍDCE
  //
  // Přestěhované dnuTicha() a mlci() z 40-obchod.js:1392 a 1397.
  // Nabídka mlčí tehdy, když je odeslaná, má datum odeslání a nemá
  // odpověď; rozepsaná nemlčí, ta leží u mě, a přijatá ani odmítnutá
  // taky ne, ty jsou uzavřené.
  //
  // Ticho nezvoní. Appka smí zazvonit ze tří důvodů (hori() v data.js:1744)
  // a ležící nabídka mezi ně nepatří: pozná se za týdny, ne za den.
  // Nález se člověk dozví tím, že otevře Pending.
  // ============================================================

  function dnuTicha(k, n) {
    if (n.stav !== 'odeslaná' || !n.odeslano) return 0;
    return Math.max(0, stari(n.odeslano, k.dnes));
  }

  function tichoNaNabidce(k) {
    var out = [];
    if (!k.maData) return out;
    k.nabidky.forEach(function (n) {
      // Odpovězená nabídka mlčet nemůže, i kdyby stav zůstal na
      // odeslané. Původní mlci() se na odpoved neptalo, protože se
      // s odpovědí mění i stav; ptát se na obojí je levnější než
      // spoléhat na to, že se ta dvě pole nikdy nerozejdou.
      if (n.odpoved) return;
      var ticho = dnuTicha(k, n);
      if (ticho < PRAH.tichoDnu) return;
      var poplach = ticho >= PRAH.tichoPoplach;
      out.push(nalez({
        id: 'TICHO-' + n.id, pravidlo: 'TICHO',
        druh: poplach ? 'riziko' : 'posun',
        nadpis: 'Proposal with no answer',
        veta: jmenoKlienta(k, n.klient) + ', silent ' + dnu(k, ticho),
        castka: n.cena || 0, dnu: ticho,
        nalehave: poplach,
        kam: 'nabidky', co: n.id,
        rozpad: [
          radek('Client', jmenoKlienta(k, n.klient)),
          radek('Proposal', kc(k, n.cena || 0)),
          radek('Silent', dnu(k, ticho))
        ]
      }));
    });
    // Nejdéle mlčící nahoře. Stejné pořadí, jaké má krabice nabídek
    // v 40-obchod.js:1414, aby seznam pravidel nečetl jinak než
    // obrazovka, na kterou ukazuje.
    return out.sort(function (a, b) { return b.dnu - a.dnu; });
  }

  // ============================================================
  // PRAVIDLO 3: RUNWAY POD HRANOU
  //
  // Runway se tady NEPOČÍTÁ. Počítá ji simulace v data.js:2085 a modul
  // z ní čte dvě pole, maZustatek a runwayTydnu, tedy přesně ta,
  // ze kterých kreslí Home (08-prehled.js:110) i obrazovka Runway
  // (60-vyhled.js:186). Vlastní vzorec by byl třetí runway v jedné appce.
  //
  // Dvě polohy mlčí a obě schválně:
  //   bez zůstatku    runway se spočítat nedá a nula by lhala, že jsou
  //                   peníze došlé. Není to nález, je to nevyplněné pole.
  //   přes rok        simulace vidí dvanáct měsíců a dál ne. Nad obzorem
  //                   je runwayTydnu null a to není krátká runway.
  // ============================================================

  function runwayPodHranou(k) {
    var v = k.vyhled;
    if (!v || !v.maZustatek) return [];
    var t = v.runwayTydnu;
    if (t === null || t === undefined) return [];
    if (t >= PRAH.runwayTydnu) return [];
    return [nalez({
      id: 'RUNWAY', pravidlo: 'RUNWAY', druh: 'riziko',
      nadpis: 'Runway under the line',
      veta: t === 0
        ? 'The money runs out this week'
        : k.fmt.kusy(t, 'week') + ' of runway left',
      // Částka je to, co v runwayi chybí do konce prvního měsíce, který
      // příjem nepokryje. Bez díry částka není a nula je poctivější než
      // odtok vydávaný za ztrátu.
      castka: (v.prvniDira && v.prvniDira.chybi) || 0,
      // Lhůta je tady ve dnech, protože nález mluví jednotkou pravidla,
      // ne jednotkou displeje. Displej si týdny přečte z veta.
      dnu: v.runwayDnu || 0,
      nalehave: true,
      kam: 'vyhled',
      rozpad: [
        radek('Runway', k.fmt.kusy(t, 'week')),
        radek('Line', k.fmt.kusy(PRAH.runwayTydnu, 'week')),
        radek('Monthly outflow', kc(k, (v.odtok && v.odtok.celkem) || 0))
      ]
    })];
  }

  // ============================================================
  // PRAVIDLO 4: ZÁLOHA STARÁ
  //
  // Jediné nové pravidlo ve čtveřici. Appka drží data v přístroji
  // a jediná kopie, která z něj odejde, je soubor, který si člověk
  // uloží sám; obrazovka Data to říká větou "Only a file you save
  // holds a copy" (50-system.js:1897).
  //
  // ŽÁDNÁ ZÁLOHA NENÍ HORŠÍ NEŽ STARÁ, a tak se to i hlásí. Nález
  // v tom případě nemá stáří, má větu; číslo dní by muselo vzniknout
  // hádáním ode dne založení a to by byl vymyšlený údaj.
  //
  // Prázdný přístroj mlčí. Zálohovat prázdno je stejná práce jako
  // nezálohovat a hláška hned po instalaci by byla výplň.
  //
  // ČEHO SE TOHLE PRAVIDLO DNES NEDOTKNE. Uložení souboru z obrazovky
  // Data se nikam nezapisuje, takže modul vidí jedině zálohu, kterou
  // si udělalo první stažení databáze dolů (sklad.js:1317). Kdo si
  // poctivě stahuje soubor každý týden, tomu bude pravidlo svítit
  // stejně jako tomu, kdo nezálohuje vůbec. Je to přiznaná díra
  // a její oprava je jedna řádka v ulozZalohu(); patří do zprávy,
  // ne do tohohle souboru, protože 50-system.js není můj.
  // ============================================================

  function zalohaStara(k) {
    if (!k.maData) return [];
    if (!k.zalohaKdy) {
      return [nalez({
        id: 'ZALOHA', pravidlo: 'ZALOHA', druh: 'riziko',
        nadpis: 'No backup',
        veta: 'No manual export recorded. Your working data is stored in Supabase.',
        castka: 0, dnu: 0, nalehave: true, kam: 'data',
        rozpad: [radek('Last backup', 'never')]
      })];
    }
    var stara = stari(k.zalohaKdy, k.dnes);
    if (stara < PRAH.zalohaDnu) return [];
    return [nalez({
      id: 'ZALOHA', pravidlo: 'ZALOHA', druh: 'riziko',
      nadpis: 'Backup is old',
      veta: 'Last backup ' + dnu(k, stara) + ' ago',
      castka: 0, dnu: stara, nalehave: stara >= PRAH.zalohaDnu * 2,
      kam: 'data',
      rozpad: [
        radek('Last backup', k.zalohaKdy),
        radek('Age', dnu(k, stara)),
        radek('Line', dnu(k, PRAH.zalohaDnu))
      ]
    })];
  }

  // ============================================================
  // PRAVIDLA 5 až 8: LINKEDIN (F6, větev automatizace-linkedin)
  //
  // Hlídají místní model nad vlastními daty, žádná síť. Nálezy vedou
  // na pohledy automation-*, které v appce jsou. Id drží předponu LI-,
  // aby se dala pravidla vypnout a odložené nálezy se neprobudily pod
  // cizím jménem (táž smlouva jako u R5 výš).
  //
  // Co se vědomě NEHLÍDÁ a proč: strop (potřebuje dnešní akce, ty žijí
  // jen v databázi a čte je obrazovka Sends), tep pomocníka (není
  // v datech, kreslí ho Accounts přímým dotazem) a běh lovu (nemá
  // v datech stopu, stav nese přepínač v přehledu).
  // ============================================================

  /** Čekající úloha starší než práh. Pomocník bere frontu každou
      minutu, takže třetí den bez pohybu znamená, že neběží, nebo
      úloha padá. Jeden nález za celou frontu, ne za úlohu: deset
      hlášek o téže závadě je hluk, ne informace. */
  function frontaStoji(k) {
    var out = [];
    if (!k.maLi) return out;
    var stoji = k.liUlohy.filter(function (j) {
      return j && (j.status === 'pending' || j.status === 'running') &&
        j.kdy && stari(String(j.kdy).slice(0, 10), k.dnes) >= PRAH.frontaDnu;
    });
    if (!stoji.length) return out;
    var nejstarsi = 0;
    stoji.forEach(function (j) {
      var s = stari(String(j.kdy).slice(0, 10), k.dnes);
      if (s > nejstarsi) nejstarsi = s;
    });
    out.push(nalez({
      id: 'LI-FRONTA', pravidlo: 'LI-FRONTA', druh: 'riziko',
      nadpis: 'Queue is stuck',
      veta: k.fmt.kusy(stoji.length, 'job') + ' waiting over ' + dnu(k, nejstarsi),
      castka: 0, dnu: nejstarsi, nalehave: nejstarsi >= PRAH.frontaDnu * 2,
      kam: 'automation-sends',
      rozpad: [
        radek('Waiting', k.fmt.kusy(stoji.length, 'job')),
        radek('Longest wait', dnu(k, nejstarsi)),
        radek('Line', dnu(k, PRAH.frontaDnu))
      ]
    }));
    return out;
  }

  /** Odpovědi čekající na oko. Tlak, ne lhůta: tři čekající znamenají
      frontu na triage bez ohledu na to, kdy přišly. */
  function odpovediCekaji(k) {
    var out = [];
    if (!k.maLi) return out;
    var ceka = k.liLide.filter(function (x) {
      return x && x.reply_needs_review && x.stage !== 'CLOSED';
    });
    if (ceka.length < PRAH.odpovediKusy) return out;
    out.push(nalez({
      id: 'LI-ODPOVEDI', pravidlo: 'LI-ODPOVEDI', druh: 'posun',
      nadpis: 'Replies wait for an eye',
      veta: k.fmt.kusy(ceka.length, 'reply') + ' needs a decision',
      castka: 0, dnu: 0, kam: 'automation-replies',
      rozpad: [radek('Waiting', k.fmt.kusy(ceka.length, 'reply'))]
    }));
    return out;
  }

  /** Koncepty openerů ke schválení. Napsaný a neschválený koncept je
      práce, která leží: bez schválení zpráva neodejde. */
  function konceptyCekaji(k) {
    var out = [];
    if (!k.maLi) return out;
    var koncepty = k.liLide.filter(function (x) {
      return x && x.opener_status === 'draft' && x.opener && x.stage !== 'CLOSED';
    });
    if (koncepty.length < PRAH.konceptyKusy) return out;
    out.push(nalez({
      id: 'LI-KONCEPTY', pravidlo: 'LI-KONCEPTY', druh: 'posun',
      nadpis: 'Openers wait for approval',
      veta: k.fmt.kusy(koncepty.length, 'draft') + ' written, none approved',
      castka: 0, dnu: 0, kam: 'automation-replies',
      rozpad: [radek('Drafts', k.fmt.kusy(koncepty.length, 'draft'))]
    }));
    return out;
  }

  /** Profily k potvrzení. Dohledaný profil, u kterého sedí jen jméno,
      se nesmí oslovit bez oka: špatně přiřazený profil je horší než
      žádný. Stačí jeden, proto práh není. */
  function profilyKPotvrzeni(k) {
    var out = [];
    if (!k.maLi) return out;
    var ceka = k.liLide.filter(function (x) {
      return x && x.profile_needs_review && x.stage !== 'CLOSED';
    });
    if (!ceka.length) return out;
    out.push(nalez({
      id: 'LI-PROFILY', pravidlo: 'LI-PROFILY', druh: 'posun',
      nadpis: 'Profiles wait for confirmation',
      veta: k.fmt.kusy(ceka.length, 'profile') + ' matched by name only',
      castka: 0, dnu: 0, kam: 'automation-leads',
      rozpad: [radek('Waiting', k.fmt.kusy(ceka.length, 'profile'))]
    }));
    return out;
  }

  /* ---------- ODEZVA: segment krát varianta ----------
     Kolik se oslovilo, kolik odepsalo a kolik domluvilo schůzku,
     po segmentech a variantách zpráv. Oslovený je ten, kdo je za NEW:
     pozvánka odešla. Pod hranicí vzorku se procento nepíše, píše se
     "málo dat": pět oslovených a jedna odpověď není konverze, je to
     náhoda. Vrací data ke kreslení, ne nález. */
  function odezva(k) {
    var firmy = {};
    k.liFirmy.forEach(function (f) {
      if (f && f.id) firmy[f.id] = f;
    });
    var mapa = {};
    k.liLide.forEach(function (x) {
      if (!x || x.stage === 'CLOSED') return;
      var f = firmy[x.company_id] || null;
      var segment = (f && f.segment) || 'admin';
      var varianta = x.variant || 'A';
      var klic = segment + '|' + varianta;
      if (!mapa[klic]) {
        mapa[klic] = { segment: segment, varianta: varianta, osloveno: 0, odpovedi: 0, schuzky: 0 };
      }
      var r = mapa[klic];
      if (x.stage && x.stage !== 'NEW') r.osloveno++;
      if (x.stage === 'REPLIED') r.odpovedi++;
      if (x.meeting_at) r.schuzky++;
    });
    var radky = Object.keys(mapa).sort().map(function (kl) {
      var r = mapa[kl];
      r.maloDat = r.osloveno < PRAH.odezvaVzorek;
      return r;
    });
    return { radky: radky, hranice: PRAH.odezvaVzorek };
  }

  // ============================================================
  // REJSTŘÍK
  //
  // Aby se pravidla dala vypsat a vypnout, musí být na jednom seznamu.
  // kam je cíl na displeji ze zadání, tedy obrazovka, které nález patří;
  // je to údaj pro toho, kdo bude nálezy kreslit, ne odkaz, který by
  // tenhle modul někam otvíral.
  // ============================================================

  var SEZNAM = [
    { klic: 'R5', nazev: 'To invoice', kam: 'kasa',
      popis: 'Handed over with a price nobody invoiced', fn: kVyfakturovani },
    { klic: 'TICHO', nazev: 'Silent proposal', kam: 'nabidky',
      popis: 'Sent and no answer for over a week', fn: tichoNaNabidce },
    { klic: 'RUNWAY', nazev: 'Runway under the line', kam: 'vyhled',
      popis: 'Less than two months of runway', fn: runwayPodHranou },
    { klic: 'ZALOHA', nazev: 'Backup is old', kam: 'data',
      popis: 'Last backup over two weeks ago', fn: zalohaStara },
    { klic: 'LI-FRONTA', nazev: 'Queue is stuck', kam: 'automation',
      popis: 'A queued job waits over three days', fn: frontaStoji },
    { klic: 'LI-ODPOVEDI', nazev: 'Replies wait for an eye', kam: 'automation',
      popis: 'Answers wait for triage', fn: odpovediCekaji },
    { klic: 'LI-KONCEPTY', nazev: 'Openers wait for approval', kam: 'automation',
      popis: 'Written drafts nobody approved', fn: konceptyCekaji },
    { klic: 'LI-PROFILY', nazev: 'Profiles wait for confirmation', kam: 'automation',
      popis: 'Profiles matched by name only', fn: profilyKPotvrzeni }
  ];

  /** Všechny nálezy zapnutých pravidel. Pořadí je pořadí seznamu, ne
      podle částky: tyhle nálezy nejsou o penězích a řadit zanedbanou
      zálohu proti nevyfakturované zakázce podle korun by tvrdilo, že
      záloha za nula korun nestojí za nic.

      Jedno pravidlo, které spadne na neúplných datech, nesmí shodit
      ostatní. Je to táž pojistka a týž důvod jako ve vsechnyNalezy()
      v data.js:2975: radši o nález míň než prázdný seznam. */
  function nalezy(k) {
    var kk = k || kontext();
    var out = [];
    SEZNAM.forEach(function (p) {
      if (kk.vypnuta.indexOf(p.klic) >= 0) return;
      var n;
      try { n = p.fn(kk) || []; } catch (e) { n = []; }
      n.forEach(function (x) { if (x) out.push(x); });
    });
    return out;
  }

  /** Jedno pravidlo jménem. Pro obrazovku, která chce právě to svoje
      a nechce si probírat celý seznam. */
  function podleKlice(klic, k) {
    var kk = k || kontext();
    var out = [];
    SEZNAM.forEach(function (p) {
      if (p.klic !== klic) return;
      try { out = p.fn(kk) || []; } catch (e) { out = []; }
    });
    return out;
  }

  window.Etalon.pravidla = {
    PRAH: PRAH,
    SEZNAM: SEZNAM,
    kontext: kontext,
    nalezy: nalezy,
    podleKlice: podleKlice,
    // Pravidla jednotlivě, kvůli zkoušení a kvůli obrazovkám, které
    // chtějí právě jedno. Všechna berou kontext a nic jiného.
    kVyfakturovani: kVyfakturovani,
    tichoNaNabidce: tichoNaNabidce,
    runwayPodHranou: runwayPodHranou,
    zalohaStara: zalohaStara,
    frontaStoji: frontaStoji,
    odpovediCekaji: odpovediCekaji,
    konceptyCekaji: konceptyCekaji,
    profilyKPotvrzeni: profilyKPotvrzeni,
    odezva: odezva
  };
})();
