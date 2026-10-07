/* Povelová paleta a stoh hlášek. Paleta je přepis z cmdk: hledá přes
   obrazovky, moduly, zakázky, klienty a úkony, řadí podle skóre, ovládá
   se šipkami a Enterem. Hlášky jsou přepis ze Sonneru: nejvýš tři vidět,
   starší se skládají pod ně, samy odcházejí, dají se odsunout tažením.

   Nahrazuje dnešní .hlaska v app.js, která umí jednu hlášku.

   ODKUD SE CHOVÁNÍ BERE. Z balíčků cmdk 1.1.1 a sonner 2.0.8 z npm.
   Ani jeden soubor z nich v repozitáři není a nesmí být: obojí je React
   a Papayai je jeden soubor bez Reactu (docs/20-upgrade.md, rozhodnutí
   2). Přebírá se CHOVÁNÍ, tedy čísla a pravidla, a přepisuje se do
   vanilla. Kde je číslo převzaté, stojí u něj odkud.

   CO TENHLE SOUBOR NEDĚLÁ. Nepřebírá kreslení ani obsluhu obrazovek.
   U označené nápovědy klávesy sjednotí text zkratky podle platformy;
   vlastní rozhraní je dole v window.Etalon.povel a je jediné, co se
   z tohohle souboru dá volat.

   POŘADÍ NAČTENÍ. Soubor stojí v sestavení PŘED moduly i před app.js
   (viz preview/build.py), takže window.Etalon.app v okamžiku načtení
   ještě neexistuje. Na rám se proto sahá jenom přes A() a až ve chvíli,
   kdy někdo něco zmáčkne. */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  function D() { return window.Etalon.data || null; }
  function A() { return window.Etalon.app || null; }
  function Z() { return window.Etalon.zvuk || null; }

  function cvak(jak) {
    var z = Z();
    if (z && z.cvak) { try { z.cvak(jak); } catch (e) {} }
  }

  var esc = window.Etalon.esc;

  /** Popisek sdílí lišta i klávesová nápověda obrazovky hledání. */
  function popisekKlavesyPovelu() {
    var platforma = '';
    try {
      platforma = (navigator.userAgentData && navigator.userAgentData.platform) ||
        navigator.platform || '';
    } catch (e) {}
    return /mac|iphone|ipad|ipod/i.test(platforma) ? '⌘ K' : 'Ctrl K';
  }

  function nastavPopiskyKlaves() {
    var text = popisekKlavesyPovelu();
    Array.prototype.forEach.call(document.querySelectorAll('[data-klavesa-povelu]'), function (el) {
      if (el.textContent !== text) el.textContent = text;
    });
  }

  // ============================================================
  // SKÓRE
  //
  // Přepis command-score z cmdk 1.1.1 (dist/chunk-NZJY6EH4.mjs, tedy
  // sestavená podoba src/command-score.ts). Je to jádro celé palety
  // a jediný důvod, proč se paleta používá místo seznamu: řadí podle
  // toho, jak dobře napsané písmeno sedí, ne podle abecedy.
  //
  // Pravidla, ze kterých to skóre vzniká, a proč jsou zrovna taková:
  //
  //   souvislá shoda        1      písmeno navazuje na předchozí. Celá
  //                                souvislá shoda dá dohromady jedničku,
  //                                proto je to násobení a ne sčítání.
  //   skok na začátek slova 0.9    za mezerou nebo pomlčkou. Člověk píše
  //                                začátky slov, tak se to má vyplatit.
  //   skok přes oddělovač   0.8    za lomítkem, tečkou, závorkou a spol.
  //                                Míň než mezera: mezera je hranice
  //                                slova, tečka je hranice čeho.
  //   skok doprostřed slova 0.17   poslední možnost. Sedí, ale nic to
  //                                neznamená.
  //   přehozená písmena     0.1    překlep se pozná, ale zaplatí za to.
  //   přeskočené písmeno    0.999  za každé přeskočené písmeno kousek
  //                                dolů, aby kratší cesta vyhrála.
  //   jiná velikost písmene 0.9999 rozlišovací, ne trestající.
  //   nedopsaný zbytek      0.99   dotaz došel, text ne. Přesná shoda
  //                                celého textu je jediná plná jednička.
  //
  // ČÍSLA SE NESMÍ MĚNIT OD OKA. Jsou vyladěná na tom, jak lidi píšou,
  // a stačí posunout skok doprostřed slova, aby paleta začala nabízet
  // náhodné položky dřív než ty, které začínají napsaným písmenem.
  // ============================================================

  var S_SOUVISLE = 1;
  var S_SLOVO = 0.9;
  var S_ODDELOVAC = 0.8;
  var S_SKOK = 0.17;
  var S_PREHOZENI = 0.1;
  var P_PRESKOCENO = 0.999;
  var P_VELIKOST = 0.9999;
  var P_NEDOPSANE = 0.99;

  var JE_ODDELOVAC = /[\\\/_+.#"@\[\(\{&]/;
  var POCET_ODDELOVACU = /[\\\/_+.#"@\[\(\{&]/g;
  var JE_MEZERA = /[\s-]/;
  var POCET_MEZER = /[\s-]/g;

  /** Vnitřek skóre. Rekurze s pamětí přes dvojici (kde v textu, kde
      v dotazu); bez té paměti je to exponenciální a na dlouhém textu
      by to paletu zastavilo při každém napsaném písmenu. */
  function skoreUvnitr(text, dotaz, textMale, dotazMale, i, j, pamet) {
    if (j === dotaz.length) return i === text.length ? S_SOUVISLE : P_NEDOPSANE;

    var klic = i + ',' + j;
    if (pamet[klic] !== undefined) return pamet[klic];

    var znak = dotazMale.charAt(j);
    var kde = textMale.indexOf(znak, i);
    var nej = 0;
    var s, sPrehozene, oddelovacu, mezer;

    while (kde >= 0) {
      s = skoreUvnitr(text, dotaz, textMale, dotazMale, kde + 1, j + 1, pamet);
      if (s > nej) {
        if (kde === i) {
          s *= S_SOUVISLE;
        } else if (JE_ODDELOVAC.test(text.charAt(kde - 1))) {
          s *= S_ODDELOVAC;
          oddelovacu = text.slice(i, kde - 1).match(POCET_ODDELOVACU);
          if (oddelovacu && i > 0) s *= Math.pow(P_PRESKOCENO, oddelovacu.length);
        } else if (JE_MEZERA.test(text.charAt(kde - 1))) {
          s *= S_SLOVO;
          mezer = text.slice(i, kde - 1).match(POCET_MEZER);
          if (mezer && i > 0) s *= Math.pow(P_PRESKOCENO, mezer.length);
        } else {
          s *= S_SKOK;
          if (i > 0) s *= Math.pow(P_PRESKOCENO, kde - i);
        }
        if (text.charAt(kde) !== dotaz.charAt(j)) s *= P_VELIKOST;
      }

      // Přehozená písmena. Když napsané písmeno sedí až o krok zpátky,
      // zkusí se dotaz o dvě dopředu: "Jbos" má tak pořád najít "Jobs",
      // jen za desetinu skóre.
      if ((s < S_PREHOZENI && textMale.charAt(kde - 1) === dotazMale.charAt(j + 1)) ||
          (dotazMale.charAt(j + 1) === dotazMale.charAt(j) &&
           textMale.charAt(kde - 1) !== dotazMale.charAt(j))) {
        sPrehozene = skoreUvnitr(text, dotaz, textMale, dotazMale, kde + 1, j + 2, pamet);
        if (sPrehozene * S_PREHOZENI > s) s = sPrehozene * S_PREHOZENI;
      }

      if (s > nej) nej = s;
      kde = textMale.indexOf(znak, kde + 1);
    }

    pamet[klic] = nej;
    return nej;
  }

  /** Text na porovnávání. Malá písmena a pomlčka jako mezera, aby
      "job-001" a "job 001" braly totéž skóre.

      Háčky se tu SCHVÁLNĚ neodstraňují. cmdk je taky neodstraňuje
      a jména klientů jsou cizí text: ohýbat cizí text v hledání znamená
      hledat něco jiného, než co je napsané. Kdo píše bez háčků, dostane
      skóre přes skok doprostřed slova, tedy pořád nález, jen níž. */
  function narovnej(s) {
    return String(s).toLowerCase().replace(POCET_MEZER, ' ');
  }

  /** Skóre jednoho textu proti dotazu. Nula znamená, že se položka
      nemá ukázat vůbec; cmdk to má stejně (filtruje na skóre > 0).

      Alias jsou slova navíc, která se hledají, ale nikde nesvítí: číslo
      zakázky, jméno klienta, fáze, vnitřní jméno obrazovky. Připojují
      se za text mezerou, přesně jako keywords v cmdk, takže se na nich
      počítá totéž skóre a začátek slova v nich váží stejně. */
  function skore(text, dotaz, alias) {
    var cely = (alias && alias.length) ? (text + ' ' + alias.join(' ')) : text;
    return skoreUvnitr(cely, dotaz, narovnej(cely), narovnej(dotaz), 0, 0, {});
  }

  // ============================================================
  // ČETNOST
  //
  // Prázdné hledání ukazuje nejčastější cíle, ne prázdno. Nejčastější
  // se musí odněkud vzít, takže se počítá, co se odkud spustilo.
  //
  // Vlastní klíč v localStorage, ne databáze appky: je to zvyk ovládání,
  // ne data. Kdo si vyveze zálohu, nemá v ní mít, kolikrát otevřel Cash.
  // Čtení i zápis jsou v try, protože v soukromém okně localStorage
  // vyhazuje a paleta kvůli tomu spadnout nesmí.
  // ============================================================

  var KLIC_CETNOST = 'etalon-povel';

  /* NA DISK JDE OTISK KLÍČE, NE KLÍČ. Nalezeno měřením ve vlně 14:
     povel u zakázky se jmenuje 'zakazka:' + id a u klienta
     'klient:' + id, takže v localStorage trvale leželo IDENTIFIKÁTOR
     skutečného záznamu. A protože novaId() skládá id z
     Date.now().toString(36), nesl s sebou i čas, kdy ta zakázka
     vznikla. Doslovný výpis po třech ťuknutích:

       etalon-povel  {"zakazka:zmthv4pe4826":1}

     Obsah to není, ale slib vlny 13 zní "nic z dat se neukládá na
     přístroj" a datum založení zakázky je údaj o datech. Obrazovka
     Privacy navíc ten klíč popisuje jako "how often each command is
     used", což platí o hodnotě, ne o klíči.

     Otisk je prostý součet přes znaky (varianta djb2), ne kryptografie:
     nemá tajit, má zrušit čitelnost a možnost přiřadit řádek k záznamu.
     Řazení palety na tom nic neztratí, protože se porovnávají čísla,
     ne jména. Kolize dvou povelů na týž otisk by znamenala, že se dva
     řádky palety řadí společně; při délce klíče kolem dvaceti znaků
     a řádově stovkách povelů je to zanedbatelné vedle toho, co se tím
     přestalo ukládat. */
  function otiskKlice(klic) {
    var h = 5381;
    for (var i = 0; i < klic.length; i++) h = ((h * 33) ^ klic.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  var cetnost = (function () {
    try {
      var s = localStorage.getItem(KLIC_CETNOST);
      var x = s ? JSON.parse(s) : null;
      return (x && typeof x === 'object') ? x : {};
    } catch (e) { return {}; }
  })();

  /** Kolikrát se povel použil. Čte se přes otisk, aby se čtení a zápis
      nemohly rozejít na tvaru klíče. */
  function kolikrat(klic) {
    return klic ? (cetnost[otiskKlice(klic)] || 0) : 0;
  }

  function zapisCetnost(klic) {
    if (!klic) return;
    var o = otiskKlice(klic);
    cetnost[o] = (cetnost[o] || 0) + 1;
    try { localStorage.setItem(KLIC_CETNOST, JSON.stringify(cetnost)); } catch (e) {}
  }

  // ============================================================
  // ZDROJE POLOŽEK
  //
  // Každý zdroj je funkce, která vrátí pole položek. Sbírají se při
  // každém otevření palety, ne jednou při startu: zakázka může vzniknout
  // mezi dvěma otevřeními a paleta, která ji nenajde, je horší než
  // žádná.
  //
  // Položka:
  //   klic     stálá identita, na ní visí četnost
  //   skupina  nadpis, pod kterým se ukáže
  //   nazev    co je vidět
  //   pod      tichý druhý řádek, smí chybět
  //   alias    slova navíc do skóre, nikde se nekreslí
  //   spust    co se stane po Enteru
  //
  // Vlastní zdroj si přidá kdokoli přes window.Etalon.povel.pridejZdroj.
  // ============================================================

  var zdroje = [];

  function pridejZdroj(fn) {
    if (typeof fn === 'function' && zdroje.indexOf(fn) < 0) zdroje.push(fn);
  }

  function jdi(kam, id) {
    var a = A();
    if (a && a.jdi) a.jdi(kam, id === undefined ? null : id);
  }

  /** Moduly, tedy dvanáct rodin z lišty a z nabídky. Jména jsou anglická
      už v datech (D.MODULY), takže se sem nic nepřekládá.

      Alias nese vnitřní jméno pohledu (kasa, vyhled, hromadka). Je to
      české slovo, které se nikde nekreslí, ale stojí v adrese za mřížkou
      a v odkazech data-go, takže kdo appku zná zevnitř, najde modul i
      podle něj. */
  function zdrojModulu() {
    var d = D();
    if (!d) return [];
    return d.MODULY.map(function (m) {
      return {
        klic: 'modul:' + m.kam,
        skupina: 'Modules',
        nazev: m.jm,
        alias: [m.kam],
        spust: function () { jdi(m.kam); }
      };
    });
  }

  /** Obrazovky, které nejsou modul. Jméno se čte ze značky pohledu
      (data-nazev z preview/build.py), ne z vlastní tabulky: druhá
      tabulka jmen by se s tou první rozešla v den, kdy někdo obrazovku
      přejmenuje, a nikdo by si toho nevšiml. */
  function zdrojObrazovek() {
    var d = D();
    var moduly = {};
    if (d) d.MODULY.forEach(function (m) { moduly[m.kam] = true; });
    var out = [];
    document.querySelectorAll('.view[data-view]').forEach(function (v) {
      var kam = v.dataset.view;
      if (!kam || moduly[kam]) return;
      var nazev = (v.dataset.nazev || kam).trim();
      out.push({
        klic: 'obrazovka:' + kam,
        skupina: 'Screens',
        nazev: nazev,
        alias: [kam],
        spust: function () { jdi(kam); }
      });
    });
    return out;
  }

  /** Vysunuté plochy. Nejsou to obrazovky, nemají .view ani jméno ve
      značce, ale jdi() je otevře pod jejich jménem stejně jako
      obrazovku (window.Etalon.plochy v app.js). Jména se opisují,
      protože je v sestavení nemá kde vzít; kdo plochu přidá a sem ji
      nedopíše, dostane aspoň její vnitřní jméno. */
  var PLACHTY = {
    'kasa-rok': 'Cash, year and forecast',
    'faktura': 'Invoice draft',
    'scenarios': 'Scenarios'
  };

  function zdrojPlachet() {
    var plochy = window.Etalon.plochy || {};
    return Object.keys(plochy).map(function (jm) {
      return {
        klic: 'plocha:' + jm,
        skupina: 'Screens',
        nazev: PLACHTY[jm] || jm,
        alias: [jm],
        spust: function () { jdi(jm); }
      };
    });
  }

  function zdrojZakazek() {
    var d = D();
    if (!d || !d.db || !d.db.zakazky) return [];
    return d.db.zakazky.map(function (z) {
      var klient = d.jmenoKlienta(z.klient);
      return {
        klic: 'zakazka:' + z.id,
        skupina: 'Jobs',
        nazev: z.cislo + ' ' + klient,
        pod: d.popisZakazky(z),
        alias: [z.nazev, klient, z.typ || '', d.FAZE[z.faze] || ''],
        spust: function () { jdi('zakazka', z.id); }
      };
    });
  }

  function zdrojKlientu() {
    var d = D();
    if (!d || !d.db || !d.db.klienti) return [];
    return d.db.klienti.map(function (k) {
      var pocet = d.db.zakazky.filter(function (z) { return z.klient === k.id; }).length;
      return {
        klic: 'klient:' + k.id,
        skupina: 'Clients',
        nazev: k.jmeno,
        pod: d.kusy(pocet, 'job'),
        alias: [k.mesto || '', k.ico || ''],
        spust: function () { jdi('klient', k.id); }
      };
    });
  }

  /** Úkony z desky Actions.

      SEZNAM SE TU NEOPISUJE, čte se z obrazovky, přesně jako to dělá
      Search (30-zapis.js, oddíl PŘÍKAZY). Druhý seznam by se s tím
      prvním rozešel v den, kdy někdo úkon přidá, a obě obrazovky by dál
      vypadaly správně.

      SPOUŠTÍ HO MODUL ÚKONŮ, ne tenhle soubor. Ťuknutí se pošle na ten
      skutečný řádek na desce, takže se úkon udělá, ztlumí i odmítne
      přesně tak jako tam. Když deska ještě nikdy nebyla vykreslená,
      nemá na sobě posluchače: rám je nasazuje při prvním vstupu na
      obrazovku. V tom jednom případě se na ni nejdřív skočí. Poznat to
      jde podle aria-disabled, které řádkům dopisuje kresli() a ve
      fragmentu není. */
  function zdrojUkonu() {
    var deska = document.querySelector('.view[data-view="ukony"]');
    if (!deska) return [];
    var out = [];
    deska.querySelectorAll('[data-ukon]').forEach(function (radek) {
      var jm = radek.querySelector('.telo > span') || radek.querySelector('.txt');
      var nazev = jm ? jm.textContent.trim() : '';
      if (!radek.dataset.ukon || !nazev) return;
      out.push({
        klic: 'ukon:' + radek.dataset.ukon,
        skupina: 'Actions',
        nazev: nazev,
        alias: ['action'],
        spust: function () {
          var zivy = deska.querySelector('[data-ukon="' + radek.dataset.ukon + '"]');
          if (!zivy) return;
          if (!deska.querySelector('[data-ukon][aria-disabled]')) jdi('ukony');
          zivy.click();
        }
      });
    });
    return out;
  }

  // ============================================================
  // SKUPINA DO, TEDY POVELY, KTERÉ NĚCO UDĚLAJÍ
  //
  // Do téhle chvíle uměla paleta jedinou věc: přenést se jinam. To je
  // hodně na appku o osmnácti modulech, ale je to pořád jen rejstřík,
  // a věci, které se dělají KAŽDÝ DEN, se pak stejně doťukávaly prstem
  // přes dvě obrazovky: otevřít Jobs, najít zakázku, otevřít ji,
  // zmáčknout Invoice.
  //
  // Skupina Do proto nese slovesa. Čtyři jsou stálé (založit zakázku,
  // kartu, nabídku, slib), zbytek vyrábějí data: fakturovat se nabízí
  // u zakázky, ze které JE co fakturovat, posunout fáze u té, která má
  // kam, odškrtnout u slibu, který ještě visí. Povel, který by neudělal
  // nic, se v seznamu neobjeví.
  //
  // CO SE DO SKUPINY NEDOSTALO A PROČ. Nic nevratného. Smazat zakázku
  // ani kartu klienta paleta neumí a umět nemá: obojí se v appce ptá
  // dialogem nebo vysunutou plochou (10-cas.js, 40-obchod.js), a povel,
  // který se potvrzuje Enterem v seznamu, kde se o řádek výš zrovna
  // něco vybíralo, je jediný způsob, jak o data přijít omylem. Posun
  // fáze a odškrtnutí slibu se do skupiny dostaly právě proto, že se
  // obojí dá týmž povelem vrátit.
  //
  // POSUN FÁZE KONČÍ U PŘEDÁNÍ. Dál rozhodují peníze, ne klávesnice:
  // do fáze paid se zakázka dostane vystavením a zaplacením faktury
  // (D.fakturuj a Cash), takže by povel Move to paid tvrdil, že přišly
  // peníze, které nepřišly.
  // ============================================================

  /** Otevřít obrazovku a zmáčknout na ní tlačítko. Týž postup, jakým
      spouští úkony zdrojUkonu() výš: povel nezná vnitřek cizího modulu,
      jen ťukne na to, na co by ťukl prst. Skočí se vždycky, i když už
      na obrazovce stojíme: obsluhu tlačítka nasazuje rám při prvním
      vstupu, takže na nikdy nenavštívené obrazovce by ťuk spadl do
      prázdna. */
  function jdiATukni(kam, selektor) {
    jdi(kam);
    var v = document.querySelector('.view[data-view="' + kam + '"]');
    var b = v ? v.querySelector(selektor) : null;
    if (b) b.click();
  }

  /** Založit záznam přes stejná tlačítka jako na jeho pracovní obrazovce.
      Paleta vlastní jen zkratku a nehýbe daty mimo moduly. */
  function zdrojZakladani() {
    return [
      { klic: 'do:nova-zakazka', skupina: 'Do', nazev: 'New job',
        pod: 'blank form', alias: ['create', 'add', 'zakazka'],
        spust: function () { jdi('nova'); } },
      { klic: 'do:novy-klient', skupina: 'Do', nazev: 'New client',
        pod: 'card in the book', alias: ['create', 'add', 'klient'],
        spust: function () { jdiATukni('klienti', '[data-akce="novy"]'); } },
      { klic: 'do:nova-nabidka', skupina: 'Do', nazev: 'Log a proposal',
        pod: 'what went out and for how much', alias: ['create', 'nabidka', 'offer'],
        spust: function () { jdiATukni('nabidky', '[data-akce="nova"]'); } },
      { klic: 'do:novy-slib', skupina: 'Do', nazev: 'New promise',
        pod: 'what I owe and by when', alias: ['create', 'slib', 'promise'],
        spust: function () { jdiATukni('sliby', '[data-akce="novy"]'); } },
      { klic: 'do:nova-faktura', skupina: 'Do', nazev: 'New invoice',
        pod: 'start a blank invoice', alias: ['create', 'add', 'cash', 'bill'],
        spust: function () { jdiATukni('kasa', '[data-akce="novafaktura"]'); } },
      { klic: 'do:novy-vydaj', skupina: 'Do', nazev: 'Add expense',
        pod: 'record a cost', alias: ['create', 'cash', 'spend'],
        spust: function () { jdiATukni('kasa', '[data-akce="vydaj"]'); } },
      { klic: 'do:novy-zapis', skupina: 'Do', nazev: 'Write a note',
        pod: 'capture a thought in Inbox', alias: ['create', 'capture', 'inbox', 'note'],
        spust: function () { jdiATukni('hromadka', '[data-akce="rucne"]'); } }
    ];
  }

  /** Vystavit fakturu. Jen u zakázek, ze kterých JE co vystavit, tedy
      tam, kde D.kFakturaci() vrací víc než nulu; ta funkce už v sobě
      má i fázovou bránu (dřív než po předání se nefakturuje) a odečet
      toho, co je vystavené. Kolik to je, stojí v podřádku: bez částky
      by se povely od sebe lišily jen číslem zakázky. */
  function zdrojFakturaci() {
    var d = D();
    if (!d || !d.db || !d.db.zakazky) return [];
    var out = [];
    d.db.zakazky.forEach(function (z) {
      var zbyva = d.kFakturaci(z);
      if (zbyva <= 0) return;
      var klient = d.jmenoKlienta(z.klient);
      out.push({
        klic: 'do:faktura:' + z.id,
        skupina: 'Do',
        nazev: 'Invoice ' + z.cislo + ' ' + klient,
        pod: d.cislo(zbyva) + ' Kč to bill',
        alias: [z.nazev, 'bill', 'faktura', klient],
        spust: function () { jdi('faktura', z.id); }
      });
    });
    return out;
  }

  /** Posunout zakázku o fázi dál. Končí u předání, viz hlavička oddílu.
      Hláška říká, co se stalo, protože se to stalo mimo obrazovku, na
      kterou se člověk dívá. */
  function zdrojPosunuFaze() {
    var d = D();
    if (!d || !d.db || !d.db.zakazky) return [];
    var strop = d.FAZE.indexOf('handover');
    var out = [];
    d.db.zakazky.forEach(function (z) {
      if (z.faze >= strop) return;
      var dalsi = d.FAZE[z.faze + 1];
      var klient = d.jmenoKlienta(z.klient);
      out.push({
        klic: 'do:faze:' + z.id,
        skupina: 'Do',
        nazev: 'Move ' + z.cislo + ' to ' + dalsi,
        pod: klient + ', now ' + d.FAZE[z.faze],
        alias: [z.nazev, 'phase', 'next', klient],
        spust: function () {
          var nova = d.posunFazi(z.id, 1);
          var a = A();
          if (!a) return;
          a.prekresli();
          a.rekni(nova ? 'Job ' + z.cislo + ' moved to ' + nova
                       : 'Job ' + z.cislo + ' did not move');
        }
      });
    });
    return out;
  }

  /** Odškrtnout slib. Jen ty nesplněné: povel Done na hotové věci by
      ji odškrtnutou vrátil zpátky, a to je úklid, ne denní práce.
      Vracet se dá pořád na Pending, kde je zaškrtávátko u každého. */
  function zdrojSplneni() {
    var d = D();
    if (!d || !d.db || !d.db.sliby) return [];
    var out = [];
    d.db.sliby.forEach(function (s) {
      if (!s || s.splneno) return;
      var komu = s.komu ? d.jmenoKlienta(s.komu) : '';
      out.push({
        klic: 'do:slib:' + s.id,
        skupina: 'Do',
        nazev: 'Done: ' + s.text,
        pod: (komu ? komu + ', ' : '') + (s.termin ? d.zbyva(s.termin) : 'no date'),
        alias: ['promise', 'tick', 'slib', komu],
        spust: function () {
          d.splnSlib(s.id);
          var a = A();
          if (!a) return;
          a.prekresli();
          a.rekni('Promise ticked off');
        }
      });
    });
    return out;
  }

  pridejZdroj(zdrojModulu);
  pridejZdroj(zdrojObrazovek);
  pridejZdroj(zdrojPlachet);
  pridejZdroj(zdrojZakazek);
  pridejZdroj(zdrojKlientu);
  pridejZdroj(zdrojUkonu);
  pridejZdroj(zdrojZakladani);
  pridejZdroj(zdrojFakturaci);
  pridejZdroj(zdrojPosunuFaze);
  pridejZdroj(zdrojSplneni);

  function sberPolozek() {
    var out = [];
    zdroje.forEach(function (fn) {
      try {
        var kus = fn();
        if (kus && kus.length) out = out.concat(kus);
      } catch (e) { if (window.console) console.error('povel, zdroj:', e); }
    });
    return out;
  }

  // ============================================================
  // HLEDÁNÍ A ŘAZENÍ
  //
  // cmdk to dělá ve dvou krocích a tady taky: položky se srovnají podle
  // skóre sestupně, a skupiny se srovnají podle NEJVYŠŠÍHO skóre svojí
  // položky. Skupina s jedním výborným nálezem je tedy nad skupinou
  // s deseti průměrnými, což je správně: hledám jednu věc.
  //
  // Shodné skóre rozhoduje četnost a po ní pořadí zdrojů. Bez toho by
  // dvě stejně dobré položky přeskakovaly podle toho, jak je zrovna
  // vrátil prohlížeč.
  // ============================================================

  var STROP_NALEZU = 60;   // víc se do seznamu stejně nikdo nedočte
  var PRAZDNYCH = 7;       // kolik cílů ukázat, když se nic nenapsalo

  /** Nejčastější cíle. Pořadí je četnost, a při shodě pořadí zdrojů,
      takže v čerstvé appce vyjde nahoru dvanáct modulů tak, jak stojí
      v liště a v nabídce. Prázdná drážka tím ukazuje rozcestník, ne
      prázdno. */
  function nejcastejsi(vse) {
    return vse.map(function (p, i) { return { p: p, i: i }; })
      .sort(function (a, b) {
        var ca = kolikrat(a.p.klic);
        var cb = kolikrat(b.p.klic);
        if (ca !== cb) return cb - ca;
        return a.i - b.i;
      })
      .slice(0, PRAZDNYCH)
      .map(function (x) { return { polozka: x.p, skore: 0 }; });
  }

  /** Nalezené položky, seřazené jako v cmdk. Vrací pole skupin, ne
      plochý seznam: nadpis skupiny je jediná věc, která v paletě říká,
      čeho se nález týká, takže se řazení musí vejít i na ně. */
  function najdi(dotaz) {
    var vse = sberPolozek();
    var q = String(dotaz || '').trim();
    var nalezy;

    if (!q) {
      nalezy = nejcastejsi(vse);
    } else {
      nalezy = [];
      vse.forEach(function (p, i) {
        var s = skore(p.nazev, q, p.alias);
        if (s > 0) nalezy.push({ polozka: p, skore: s, poradi: i });
      });
      nalezy.sort(function (a, b) {
        if (b.skore !== a.skore) return b.skore - a.skore;
        var ca = kolikrat(a.polozka.klic);
        var cb = kolikrat(b.polozka.klic);
        if (ca !== cb) return cb - ca;
        return a.poradi - b.poradi;
      });
      nalezy = nalezy.slice(0, STROP_NALEZU);
    }

    var poradi = [];
    var mapa = {};
    nalezy.forEach(function (n) {
      var jm = q ? n.polozka.skupina : 'Frequent';
      if (!mapa[jm]) { mapa[jm] = { nazev: jm, nej: 0, polozky: [] }; poradi.push(jm); }
      mapa[jm].polozky.push(n);
      if (n.skore > mapa[jm].nej) mapa[jm].nej = n.skore;
    });

    var skupiny = poradi.map(function (jm) { return mapa[jm]; });
    if (q) skupiny.sort(function (a, b) { return b.nej - a.nej; });
    return skupiny;
  }

  // ============================================================
  // PALETA
  //
  // Jedno pole a jeden seznam, nic víc. Žádné záložky, žádné ikony
  // u položek, žádná pata s nápovědou kláves: doktrína Apple nádechu
  // říká, že obsah nese sám sebe, a nápověda kláves přes celou šířku
  // je rám kolem něčeho, co rám nepotřebuje (docs/20-upgrade.md,
  // rozhodnutí 3).
  //
  // ZAOSTŘENÍ ZŮSTÁVÁ V POLI, i když se chodí po seznamu. Je to vzor
  // combobox z ARIA a cmdk ho má taky: položka se nezaostřuje, jen se
  // označí a pole na ni ukáže přes aria-activedescendant. Kdo píše, ten
  // píše pořád, a nemusí se vracet z seznamu do pole.
  // ============================================================

  var paleta = null;
  var vstup = null;
  var seznam = null;
  var venku = false;
  var vybrany = 0;      // pořadí označené položky v plochém seznamu
  var plocho = [];      // nalezené položky za sebou, bez skupin
  var odkud = null;     // kam se vrátí zaostření po zavření

  function postav() {
    if (paleta) return;
    paleta = document.createElement('div');
    paleta.className = 'povel';
    paleta.hidden = true;
    paleta.innerHTML =
      '<div class="povel-kryt" data-povel-zavri></div>' +
      '<div class="povel-deska" role="dialog" aria-modal="true" aria-label="Command">' +
      '<div class="povel-hlava">' +
      '<svg class="povel-lupa" viewBox="0 0 24 24" width="20" height="20" fill="none" ' +
      'stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">' +
      '<circle cx="11" cy="11" r="6.2"/><path d="M15.7 15.7 20 20"/></svg>' +
      /* VÝMĚNA IKONY HLEDAT ZA ODESLAT (Kokonut UI action-search-bar.tsx
         1.0.0). Předloha vyměňuje ikonu popLayoutem za 200 ms, jakmile
         je v poli co odeslat. Tady stojí obě ikony v DOM nad sebou
         a mění se jim krytí a měřítko, protože výměna uzlu by při
         každém znaku smazala a znovu vyrobila prvek, který drží
         zaostření vedle sebe. */
      '<svg class="povel-sipka" viewBox="0 0 24 24" width="20" height="20" fill="none" ' +
      'stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">' +
      '<path d="M4 12h15M13 6l6 6-6 6"/></svg>' +
      '<input class="povel-vstup" type="text" role="combobox" aria-expanded="true" ' +
      'aria-controls="povel-seznam" aria-autocomplete="list" aria-label="Command" ' +
      'placeholder="Search or jump to" autocomplete="off" autocapitalize="off" ' +
      'autocorrect="off" spellcheck="false" enterkeyhint="go">' +
      /* ZKRATKA VPRAVO JAKO q-klavesa. Kokonut action-search-bar má pod
         polem patu s nápovědou kláves; v paletě se pata NEKRESLÍ (viz
         hlavička souboru: paleta je jednoúčelová plocha a druhý řádek
         textu pod polem nikdo nečte), zůstává z ní jediný údaj, který
         se hodí i tady: čím se zavírá. Nápověda kláves patří na
         obrazovku Hledání (12-hledani) do q-naseptavac. */
      '<kbd class="q-klavesa povel-esc" aria-hidden="true">Esc</kbd>' +
      '</div>' +
      '<div class="povel-seznam" id="povel-seznam" role="listbox" aria-label="Results"></div>' +
      '<div class="sr-only" role="status" aria-live="polite" aria-atomic="true"></div>' +
      '</div>';
    document.body.appendChild(paleta);
    vstup = paleta.querySelector('.povel-vstup');
    seznam = paleta.querySelector('.povel-seznam');

    vstup.addEventListener('input', function () {
      vybrany = 0;
      // Třída na hlavě, ne na poli: ikony jsou sourozenci pole, ne
      // jeho děti, a sourozenecký selektor by četl jen dopředu.
      var hlava = paleta.querySelector('.povel-hlava');
      if (hlava) hlava.classList.toggle('ma-text', !!vstup.value.trim());
      kresli();
    });
    vstup.addEventListener('keydown', klavesa);

    // Ťuknutí vedle desky zavírá. Kryt je vlastní prvek a ne pravidlo na
    // ploše, aby se ťuknutí do desky nemuselo hlídat porovnáním cíle.
    paleta.addEventListener('click', function (e) {
      if (e.target.closest('[data-povel-zavri]')) { zavri(); return; }
      var r = e.target.closest ? e.target.closest('.povel-polozka') : null;
      if (!r) return;
      spust(Number(r.dataset.i));
    });

    // Ukazovátko označuje, ale nespouští. cmdk to má stejně
    // (onPointerMove nastavuje value): oko a šipka pak ukazují na totéž
    // a Enter udělá to, co je vidět.
    seznam.addEventListener('pointermove', function (e) {
      var r = e.target.closest ? e.target.closest('.povel-polozka') : null;
      if (!r) return;
      var i = Number(r.dataset.i);
      if (i === vybrany) return;
      vybrany = i;
      oznac(false);
    });
  }

  function kodPolozky(n, i) {
    var p = n.polozka;
    return '<div class="povel-polozka" role="option" id="povel-p' + i + '"' +
      ' aria-selected="' + (i === vybrany ? 'true' : 'false') + '" data-i="' + i + '"' +
      /* Lamely výsledků po 32 ms (--t-radek). Strop jsou čtyři kroky,
         tedy 4 krát 32 plus 225 = 353 ms; pátý a další nález přijede
         s posledním zpožděním, jinak by dvacet nálezů dalo 865 ms,
         tedy dvojnásobek stropu sledu 0,45 s. */
      ' style="--i:' + Math.min(i, 4) + '">' +
      '<span class="povel-nazev">' + esc(p.nazev) + '</span>' +
      (p.pod ? '<span class="povel-pod">' + esc(p.pod) + '</span>' : '') +
      '</div>';
  }

  function kresli() {
    var skupiny = najdi(vstup.value);
    plocho = [];
    var kod = '';
    skupiny.forEach(function (s) {
      // Skupina je role group uvnitř listboxu, ne jenom kresba: bez ní
      // odečítač přečte třicet nálezů za sebou a nedozví se, že prvních
      // pět jsou zakázky. Nadpis se skryje, protože totéž jméno nese
      // aria-label skupiny a dvakrát se to číst nemá.
      kod += '<div class="povel-skupina" role="group" aria-label="' + esc(s.nazev) + '">' +
        '<div class="povel-nadpis" aria-hidden="true">' + esc(s.nazev) + '</div>';
      s.polozky.forEach(function (n) {
        kod += kodPolozky(n, plocho.length);
        plocho.push(n);
      });
      kod += '</div>';
    });
    if (!plocho.length) {
      // Prázdný stav je jedna věta a nic víc. Vysvětlovat, kde se hledá,
      // by znamenalo psát pod pole nápovědu, kterou nikdo nečte.
      kod = '<div class="povel-prazdno">No matches</div>';
    }
    seznam.innerHTML = kod;
    // Staly uzel mimo listbox oznami i ztratu posledniho vysledku.
    paleta.querySelector('[role="status"]').textContent = plocho.length ? '' : 'No matches';
    if (vybrany < 0 || vybrany >= plocho.length) vybrany = 0;
    oznac(true);
  }

  /** Přepíše označení a doveze označenou položku do výhledu.

      Do výhledu se veze i nadpis skupiny, když je označená položka
      v pořadí první. Bez toho zmizí nadpis nad hranou, jakmile se do
      skupiny vjede shora, a seznam vypadá, jako by nálezy neměly jméno.
      Je to chování cmdk (scrollSelectedIntoView). */
  function oznac(prvni) {
    var vse = seznam.querySelectorAll('.povel-polozka');
    for (var i = 0; i < vse.length; i++) {
      vse[i].setAttribute('aria-selected', i === vybrany ? 'true' : 'false');
    }
    var cil = vse[vybrany];
    if (!cil) { vstup.removeAttribute('aria-activedescendant'); return; }
    vstup.setAttribute('aria-activedescendant', cil.id);
    if (prvni) { seznam.scrollTop = 0; return; }
    var skupina = cil.parentNode;
    if (skupina && skupina.firstElementChild &&
        skupina.firstElementChild.nextElementSibling === cil) {
      try { skupina.firstElementChild.scrollIntoView({ block: 'nearest' }); } catch (e) {}
    }
    try { cil.scrollIntoView({ block: 'nearest' }); } catch (e) {}
  }

  function posun(o) {
    if (!plocho.length) return;
    var novy = vybrany + o;
    if (novy < 0) novy = 0;
    if (novy > plocho.length - 1) novy = plocho.length - 1;
    if (novy === vybrany) return;
    vybrany = novy;
    oznac(false);
  }

  function spust(i) {
    var n = plocho[i];
    if (!n) return;
    zapisCetnost(n.polozka.klic);
    cvak('kov');
    zavri();
    try { n.polozka.spust(); }
    catch (e) { if (window.console) console.error('povel, spuštění:', e); }
  }

  function klavesa(e) {
    // Potvrzeni znaku a vyber kandidata patri IME, ne povelu.
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); posun(1); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); posun(-1); return; }
    if (e.key === 'Home') { e.preventDefault(); vybrany = 0; oznac(false); return; }
    if (e.key === 'End') {
      e.preventDefault();
      if (plocho.length) { vybrany = plocho.length - 1; oznac(false); }
      return;
    }
    if (e.key === 'Enter') { e.preventDefault(); spust(vybrany); return; }
    // Tabulátor z palety ven nevede. Past na zaostření je tady jediná
    // věc, kterou musí umět: uvnitř je jedno pole a seznam, po kterém
    // se chodí šipkami, takže není kam tabulátorem jít.
    if (e.key === 'Tab') { e.preventDefault(); }
  }

  /** Přes zámek a přes načítací obrazovku se paleta neotevírá. Zámek
      leží na patře 60 a paleta na 50, takže by se otevřela pod ním,
      neviditelná, a sebrala by psaní zámku. Appka se zamyká proto, že
      drží celý finanční přehled; paleta, která pod zámkem hledá
      v zakázkách, je díra v tom zámku. */
  function jePres() {
    // Načítací obrazovka je v příznacích obráceně: stojí od začátku
    // a odchází tím, že dostane třídu pryc (app.js).
    return !!document.querySelector('.zamek.on, .start:not(.pryc)');
  }

  function otevri(dotaz) {
    if (jePres()) return;
    postav();
    if (venku) { vstup.select(); return; }
    venku = true;
    odkud = document.activeElement;
    paleta.hidden = false;
    // Přepočet mezi sundáním hidden a nasazením třídy: bez něj se příchod
    // nespustí, protože prohlížeč obojí sloučí do jednoho kroku.
    void paleta.offsetWidth;
    paleta.classList.add('on');
    vstup.value = dotaz ? String(dotaz) : '';
    vybrany = 0;
    kresli();
    try { vstup.focus(); vstup.select(); } catch (e) {}
  }

  function zavri() {
    if (!venku || !paleta) return;
    venku = false;
    paleta.classList.remove('on');
    paleta.classList.add('pryc');
    setTimeout(function () {
      if (venku) return;
      paleta.classList.remove('pryc');
      paleta.hidden = true;
    }, ODCHOD);
    var kam = odkud;
    odkud = null;
    if (kam && kam.isConnected && kam.offsetParent !== null) {
      try { kam.focus(); } catch (e) {}
    }
  }

  var ODCHOD = 200;   // musí sedět s .povel.pryc v povel.css

  function prepni() { if (venku) zavri(); else otevri(); }

  // Cmd K a Ctrl K přes celou appku. Chytá se v zachycovací fázi, aby
  // se povel nesnědl v poli, kde se zrovna píše: paleta je zkratka pro
  // celou appku a nesmí záležet na tom, kde stojí kurzor.
  //
  // Escape zavírá a zastavuje se, aby pod paletou nezavřel ještě
  // vysunutou plochu. Rám ho poslouchá taky (app.js) a dvě zavření na
  // jedno zmáčknutí je vada, ne pohodlí.
  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && String(e.key).toLowerCase() === 'k') {
      e.preventDefault();
      prepni();
      return;
    }
    if (venku && e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      zavri();
    }
  }, true);

  // Hák pro obrazovky a pro lištu. Kdo chce paletu otevřít ťuknutím,
  // dá si na prvek data-povel a nemusí o tomhle souboru nic vědět.
  // Volitelná hodnota se předepíše do pole jako počáteční dotaz.
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-povel]') : null;
    if (!t) return;
    e.preventDefault();
    otevri(t.dataset.povel || '');
  });

  // ============================================================
  // SPOUŠŤ V LIŠTĚ
  //
  // Bez klávesnice se paleta musí dát otevřít taky, a doktrína pro ni
  // určila lištu (docs/20-upgrade.md, oddíl B5). Lištu kreslí app.js
  // a ten patří jinému agentovi, takže se spoušť do hotové lišty jenom
  // dosazuje a po každém překreslení znovu; app.js si lištu přepisuje
  // celou (innerHTML), takže by jinak zmizela.
  //
  // DVĚ PODOBY, JEDNA VĚC. Na stole je lišta svislý seznam modulů
  // a v jeho patě stojí řádky Menu, Actions, Record a Skin: povel je
  // pátý řádek téhož druhu. Na telefonu je lišta pás se čtyřmi sloty
  // a medailonem uprostřed, kam se pátý slot nevejde ani o bod, takže
  // spoušť sedí jako kolečko v pásu nad linkou, tedy v téže vrstvě,
  // ve které stojí medailon. Změřeno na 402 bodech: čtyři sloty
  // a šestašedesátibodová díra pod medailonem zaberou celou šířku
  // a mezi sloty zbývá 26 bodů, což není cíl dotyku.
  // ============================================================

  var ZNACKA =
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<circle cx="11" cy="11" r="6.2"/><path d="M15.7 15.7 20 20"/></svg>';

  function nasadSpoust(dock) {
    if (!dock || dock.querySelector('[data-povel]')) return;
    var pata = dock.querySelector('.bok-pata');
    var b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('data-povel', '');
    b.setAttribute('aria-keyshortcuts', 'Meta+K Control+K');
    // NA TELEFONU SE SPOUŠŤ NEKRESLÍ. Search má vlastní položku v Menu
    // a klávesovou zkratku na zařízeních s klávesnicí; na stole je navíc
    // toto viditelné tlačítko Command. Způsob hledání je pojmenovaný,
    // takže člověk nemusí znát skryté gesto.
    if (!pata) return;
    b.className = 'slot bok-p povel-radek';
    b.tabIndex = -1;
    b.innerHTML = ZNACKA + '<span class="nm">Command</span>';
    // Před řádek Skin, ne za něj: první tři řádky paty jsou cesty
    // někam a Skin je přepínač, který se přehazuje na místě. Povel je
    // cesta, tak patří k cestám.
    var skin = pata.querySelector('[data-skin]');
    if (skin) pata.insertBefore(b, skin);
    else pata.appendChild(b);
  }

  function hlidejListy() {
    document.querySelectorAll('.dock').forEach(function (dock) {
      nasadSpoust(dock);
      // Přepsanou lištu pozná jedině pozorovatel: app.js ji přepisuje
      // při přepnutí obrazovky, při přehození skinu a při změně seznamu
      // modulů, a nic z toho nemá vlastní událost.
      if (dock.dataset.povelHlida === '1') return;
      dock.dataset.povelHlida = '1';
      new MutationObserver(function () { nasadSpoust(dock); })
        .observe(dock, { childList: true });
    });
  }

  // ============================================================
  // STOH HLÁŠEK
  //
  // Přepis Sonneru 2.0.8. Čísla jsou jeho, jméno u každého je jméno
  // konstanty z dist/index.mjs:
  //
  //   VISIBLE_TOASTS_AMOUNT 3      kolik je vidět
  //   TOAST_LIFETIME     4000 ms   jak dlouho stojí
  //   GAP                  14 px   odstup rozloženého stohu
  //   SWIPE_THRESHOLD      45 px   odkud se tažení počítá za odsunutí
  //   TIME_BEFORE_UNMOUNT 200 ms   odchod, po něm se prvek zahodí
  //   zmenšení            0.05     o kolik se zmenší každá pod tou první
  //
  // JAK STOH STOJÍ. Hlášky jsou absolutně umístěné u spodní hrany
  // společné plochy, takže se rovnají na svoji patu a nová se dostane
  // na místo té staré bez skoku rozvržení. Složený stoh posadí každou
  // starší o 14 bodů výš a zmenší ji o pět procent na každou, co je před
  // ní; výška se jim přitom sráží na výšku té přední, jinak by delší
  // hláška vzadu vykukovala. Rozložený stoh (najetí, zaostření) je
  // posadí za sebe podle skutečných výšek.
  //
  // ODPOČET SE PŘI NAJETÍ ZASTAVÍ a po odjetí pokračuje ze zbytku, ne od
  // začátku. Sonner to počítá stejně: uloží se, kolik času uběhlo, a od
  // toho se odečítá.
  // ============================================================

  var VIDET = 3;
  var DOBA = 4000;
  var MEZERA = 14;
  var PRAH_TAHU = 45;
  var RYCHLOST_TAHU = 0.11;   // bodů za milisekundu, Sonner onPointerUp
  var ODCHOD_HLASKY = 200;
  var ZMENSENI = 0.05;

  var stoh = null;
  var hlasky = [];       // nejnovější první, jako v Sonneru
  var rozlozeno = false;
  var poradiHlasky = 0;

  function postavStoh() {
    if (stoh) return;
    stoh = document.createElement('ol');
    stoh.className = 'povel-stoh';
    stoh.setAttribute('aria-label', 'Notifications');
    document.body.appendChild(stoh);

    stoh.addEventListener('pointerenter', function () { rozloz(true); });
    stoh.addEventListener('pointerleave', function () { rozloz(false); });
    stoh.addEventListener('focusin', function () { rozloz(true); });
    stoh.addEventListener('focusout', function (e) {
      if (e.relatedTarget && stoh.contains(e.relatedTarget)) return;
      rozloz(false);
    });
  }

  /** Zastavení a rozjezd odpočtu. Zbytek se počítá, ne restartuje: kdo
      si hlášku přečte myší, nemá ji dostat na další celé čtyři vteřiny.

      Zastavit už zastavený odpočet nesmí zbytek ubrat podruhé, proto se
      nic neděje, když žádný časovač neběží. */
  function stuj(h) {
    if (!h.casovac) return;
    clearTimeout(h.casovac);
    h.casovac = null;
    if (h.zbyva === Infinity) return;
    h.zbyva = Math.max(0, h.zbyva - (Date.now() - h.zacatek));
  }

  /** Skutečná výška hlášky. Ve složeném stohu je výška těch vzadu
      sražená na výšku té přední, takže by se změřila sražená hodnota
      a rozložený stoh by je pak posadil přes sebe. */
  function zmerVysku(h) {
    var puvodni = h.el.style.height;
    h.el.style.height = 'auto';
    var v = h.el.getBoundingClientRect().height;
    h.el.style.height = puvodni;
    return v;
  }

  function bez(h) {
    if (h.zbyva === Infinity || h.odchazi) return;
    h.zacatek = Date.now();
    clearTimeout(h.casovac);
    h.casovac = setTimeout(function () { odsunHlasku(h, 0); }, h.zbyva);
  }

  function rozloz(jak) {
    if (rozlozeno === jak) return;
    rozlozeno = jak;
    hlasky.forEach(function (h) { if (jak) stuj(h); else bez(h); });
    usad();
  }

  /** Přepočet stohu. Jediné místo, kde se hláškám nasazuje poloha,
      takže se nemůže stát, že se dvě počítají podle jiného pravidla. */
  function usad() {
    var predniVyska = hlasky.length ? hlasky[0].vyska : 0;
    stoh.style.setProperty('--vyska-celo', predniVyska + 'px');
    var soucet = 0;
    hlasky.forEach(function (h, i) {
      h.el.style.setProperty('--pred', String(i));
      h.el.style.setProperty('--odstup', soucet + i * MEZERA + 'px');
      h.el.dataset.celo = i === 0 ? 'true' : 'false';
      h.el.dataset.vidno = i < VIDET ? 'true' : 'false';
      h.el.style.zIndex = String(hlasky.length - i);
      soucet += h.vyska;
    });
    stoh.dataset.rozlozeno = rozlozeno ? 'true' : 'false';
  }

  /** Odchod hlášky. Smer je minus jedna, jedna nebo nula: nula je
      odchod dolů toutéž dráhou, jakou hláška přišla, ostatní jsou
      odsunutí do strany a hláška si v nich nechává svoji výšku,
      protože ji tam poslal prst. */
  function odsunHlasku(h, smer) {
    if (h.odchazi) return;
    h.odchazi = true;
    clearTimeout(h.casovac);
    h.casovac = null;
    if (smer) {
      h.el.dataset.tahem = 'true';
      h.el.style.setProperty('--tah', (smer > 0 ? '120%' : '-120%'));
    }
    h.el.dataset.pryc = 'true';
    // Z výpočtu odchází hned, z dokumentu až po dojezdu: kdyby se
    // počítala dál, ty pod ní by na její místo nastoupily až po
    // dvou stech milisekundách a stoh by cuknul.
    var i = hlasky.indexOf(h);
    if (i >= 0) hlasky.splice(i, 1);
    usad();
    setTimeout(function () {
      if (h.el.parentNode) h.el.parentNode.removeChild(h.el);
    }, ODCHOD_HLASKY);
  }

  /** Tažení do strany. Pointer, ne touch: prohlížeč z dotyku vyrobí
      pointer sám, takže jedna obsluha sedí prstu i myši a zkouška přes
      Input.dispatchTouchEvent měří totéž, co dělá prst.

      Směr se zamkne na prvním pohybu přes bod, jako v Sonneru: bez
      zámku by hláška uhýbala do strany při každém svislém škubnutí. */
  function navazTah(h) {
    var el = h.el;
    var zacX = 0, zacY = 0, kdy = 0, tahne = false, smerX = false, rozhodnuto = false;

    el.addEventListener('pointerdown', function (e) {
      if (e.button === 2) return;
      if (e.target.closest('button')) return;
      tahne = true; rozhodnuto = false; smerX = false;
      zacX = e.clientX; zacY = e.clientY; kdy = Date.now();
      try { el.setPointerCapture(e.pointerId); } catch (x) {}
      el.dataset.tahne = 'true';
      stuj(h);
    });

    el.addEventListener('pointermove', function (e) {
      if (!tahne) return;
      var dx = e.clientX - zacX;
      var dy = e.clientY - zacY;
      if (!rozhodnuto && (Math.abs(dx) > 1 || Math.abs(dy) > 1)) {
        rozhodnuto = true;
        smerX = Math.abs(dx) > Math.abs(dy);
      }
      if (!smerX) return;
      el.style.setProperty('--tah', dx + 'px');
    });

    function konec() {
      if (!tahne) return;
      tahne = false;
      el.dataset.tahne = 'false';
      var dx = parseFloat(el.style.getPropertyValue('--tah')) || 0;
      var rychlost = Math.abs(dx) / Math.max(1, Date.now() - kdy);
      // Odsune se to, co ujede přes práh, NEBO co ujede rychle. Druhá
      // podmínka je kvůli švihnutí: krátký rychlý pohyb je jasný úmysl,
      // i když neujede pětačtyřicet bodů.
      if (smerX && (Math.abs(dx) >= PRAH_TAHU || rychlost > RYCHLOST_TAHU)) {
        odsunHlasku(h, dx > 0 ? 1 : -1);
        return;
      }
      el.style.setProperty('--tah', '0px');
      if (!rozlozeno) bez(h);
    }

    el.addEventListener('pointerup', konec);
    el.addEventListener('pointercancel', konec);
  }

  /** Nová hláška. Vrací identifikátor, kterým se dá upravit nebo
      odsunout, protože čekající hláška se skoro vždycky mění na
      hotovo nebo na chybu. */
  /** Jak dlouho hláška stojí. Čekající neodchází sama a je to pravidlo
      Sonneru u typu loading: čekání skončí tím, že se dozvím výsledek,
      ne tím, že se odvrátím. */
  function jakDlouho(volby) {
    if (volby.doba !== undefined) return volby.doba;
    return volby.druh === 'ceka' ? Infinity : DOBA;
  }

  function rekni(text, volby) {
    postavStoh();
    volby = volby || {};
    var h = {
      id: 'h' + (++poradiHlasky),
      el: document.createElement('li'),
      vyska: 0,
      zbyva: jakDlouho(volby),
      zacatek: Date.now(),
      casovac: null,
      odchazi: false,
      akce: volby.akce || null
    };
    h.el.className = 'povel-hlaska';
    h.el.setAttribute('role', 'status');
    h.el.setAttribute('aria-live', 'polite');
    h.el.setAttribute('aria-atomic', 'true');
    napis(h, text, volby);
    stoh.insertBefore(h.el, stoh.firstChild);
    hlasky.unshift(h);
    h.vyska = zmerVysku(h);
    usad();
    // Příchod se nasazuje až po přepočtu, aby první snímek stál na
    // místě, kam hláška patří, a ne tam, kde se právě vyrobila.
    void h.el.offsetWidth;
    h.el.dataset.venku = 'true';
    navazTah(h);
    if (!rozlozeno) bez(h);
    return h.id;
  }

  function napis(h, text, volby) {
    var druh = volby.druh || '';
    h.el.dataset.druh = druh;
    h.el.innerHTML =
      (druh ? '<i class="povel-znamka" aria-hidden="true"></i>' : '') +
      '<span class="povel-telo">' +
      '<span class="povel-veta">' + esc(text) + '</span>' +
      (volby.pod ? '<span class="povel-podveta">' + esc(volby.pod) + '</span>' : '') +
      '</span>' +
      (volby.akce ? '<button class="povel-akce" type="button">' +
        esc(volby.akce.text || 'Undo') + '</button>' : '');
    var b = h.el.querySelector('.povel-akce');
    if (b) {
      b.addEventListener('click', function () {
        var fn = h.akce && h.akce.kdyz;
        odsunHlasku(h, 0);
        if (typeof fn === 'function') {
          try { fn(); } catch (e) { if (window.console) console.error('povel, akce:', e); }
        }
      });
    }
  }

  function najdiHlasku(id) {
    for (var i = 0; i < hlasky.length; i++) if (hlasky[i].id === id) return hlasky[i];
    return null;
  }

  /** Přepis běžící hlášky. Čekání se tím mění na hotovo nebo na chybu,
      a je to jediná cesta, jak to udělat bez bliknutí: odsunout jednu
      a poslat druhou znamená, že stoh na okamžik poskočí. */
  function uprav(id, text, volby) {
    var h = najdiHlasku(id);
    if (!h) return null;
    volby = volby || {};
    h.akce = volby.akce || null;
    napis(h, text, volby);
    h.vyska = zmerVysku(h);
    clearTimeout(h.casovac);
    h.casovac = null;
    h.zbyva = jakDlouho(volby);
    h.zacatek = Date.now();
    usad();
    if (!rozlozeno) bez(h);
    return id;
  }

  function odsun(id) {
    var h = najdiHlasku(id);
    if (h) odsunHlasku(h, 0);
  }

  function ticho() { hlasky.slice().forEach(function (h) { odsunHlasku(h, 0); }); }

  // Odpočet neběží pod zamčeným displejem ani na kartě, na kterou se
  // nikdo nedívá. Sonner to hlídá taky (isDocumentHidden).
  document.addEventListener('visibilitychange', function () {
    hlasky.forEach(function (h) {
      if (document.hidden) stuj(h);
      else if (!rozlozeno) bez(h);
    });
  });

  /** Volby s dopsaným druhem. Kopie, ne zápis do cizího objektu: kdo si
      volby drží v proměnné a pošle je dvakrát, nemá je dostat zpátky
      přepsané. */
  function sDruhem(volby, druh) {
    var v = {};
    if (volby) Object.keys(volby).forEach(function (k) { v[k] = volby[k]; });
    v.druh = druh;
    return v;
  }

  // ============================================================
  // ROZHRANÍ
  // ============================================================

  window.Etalon.povel = {
    // paleta
    otevri: otevri,
    zavri: zavri,
    prepni: prepni,
    jeVenku: function () { return venku; },
    najdi: najdi,
    skore: skore,
    pridejZdroj: pridejZdroj,
    popisekKlavesy: popisekKlavesyPovelu,

    // stoh hlášek
    rekni: rekni,
    hotovo: function (text, volby) { return rekni(text, sDruhem(volby, 'hotovo')); },
    chyba: function (text, volby) { return rekni(text, sDruhem(volby, 'chyba')); },
    ceka: function (text, volby) { return rekni(text, sDruhem(volby, 'ceka')); },
    uprav: uprav,
    odsun: odsun,
    ticho: ticho
  };

  nastavPopiskyKlaves();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', hlidejListy);
  } else {
    hlidejListy();
  }
})();
