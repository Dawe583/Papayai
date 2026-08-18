/* ============================================================
   QuantX, data.

   Deset entit z docs/04-plan.md, uložené na zařízení a nikam neodesílané.
   Zásada 3 z konceptu: moje data zůstávají moje. Žádný server, žádný účet,
   žádná analytika. Když spadne internet, appka funguje dál.

   Kronika se neukládá zvlášť, skládá se dotazem přes ostatní tabulky
   podle data. Stejně tak Panel, Kasa a Výkaz: nedrží žádná vlastní čísla,
   všechno se počítá ze záznamů, plateb a zakázek.

   Osivo je prázdné. Appka se otevírá jako čerstvě vybalený přístroj,
   protože ostrá data jsou Davidova, ne vymyšlená. Ukázková databáze
   bydlí v preview/ukazka.js a do sestavení appky se nevkládá.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  // POZOR, tenhle řetězec se nepřejmenovává. Appka se na displeji jmenuje
  // QuantX, ale klíč v úložišti zůstal 'etalon-data', protože pod ním leží
  // data, která lidem v prohlížeči už jsou. Přejmenovat ho bez migrace
  // znamená, že se appka otevře prázdná a nikdo si toho nevšimne dřív než
  // ten, komu data zmizela. Kdyby se to jednou opravdu měnit mělo, musí
  // se starý klíč nejdřív přečíst a přepsat do nového, jedním krokem
  // v MIGRACE. Viz docs/11-pojmenovani.md.
  var KLIC = 'etalon-data';
  // Verze 2 přidala odložené nálezy Revize a ceník v nastavení.
  // Verze 3 přidala db.radar, tedy moje rozhodnutí o nálezech Lovce.
  // Verze 4 přidala lidi, tedy nastaveni.lide, nastaveni.ja a pole kdo
  // u zakázek, slibů, zápisů, záznamů a nabídek, viz docs/14-tym.md.
  // Verze 5 srovnala tydenniStrop z nuly na 40, protože pole v Settings
  // zaniklo a uložená nula by už nešla opravit.
  // Číslo se zvedá zároveň s krokem v MIGRACE, jinak se při upgradu
  // IndexedDB přijde o data.
  var VERZE = 8;

  // ============================================================
  // ČAS. Jedno místo, odkud se bere dnešek, aby se dal posunout.
  // ============================================================

  var DEN = 86400000;

  function dnes() {
    var d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function posun(datum, dnu) {
    return new Date(datum.getTime() + dnu * DEN);
  }

  /** Datum jako YYYY-MM-DD. Ukládá se takhle, ne jako čas v milisekundách,
      aby se soubor s daty dal přečíst očima. */
  function den(d) {
    return d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  }

  function zDne(s) {
    var c = String(s).split('-');
    return new Date(+c[0], +c[1] - 1, +c[2]);
  }

  /** Pondělí toho týdne, do kterého datum spadá. */
  function pondeli(d) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var w = (x.getDay() + 6) % 7;
    return posun(x, -w);
  }

  function stejnyMesic(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
  }

  // ============================================================
  // FÁZE ZAKÁZKY. Přesně ty moje, viz docs/02-moduly.md.
  // ============================================================

  var FAZE = ['poptávka', 'hovor', 'nabídka', 'záloha', 'stavba',
              'předání', 'doplaceno', 'péče'];

  /** Od téhle fáze dál je práce hotová a dá se fakturovat. */
  var FAZE_PREDANO = FAZE.indexOf('předání');

  // Stopky jsou pryč (viz 08-cim-nahradit-cas.md), takže z pěti kategorií
  // zbyly dvě. Rozlišení, které něco mění, je jediné: počítá se ta hodina
  // do fakturace, nebo je to režie? Zbytek byl třídění pro třídění.
  var KATEGORIE = ['zakázka', 'režie'];

  /** Ceny "od" podle dsak.tech, tedy spodní hranice, pod kterou se nechodí.
      Vrací se nová kopie při každém volání, protože jinak by osivo
      a migrace sdílely jeden objekt a uživatelova úprava ceníku by se
      propsala i do výchozích hodnot.

      Ceník patří do nastavení, ne do kódu: hýbe se rychleji než appka.
      Audit má nulu, protože cenu "od" nemá, a nula znamená "neporovnávej",
      ne "je zadarmo". */
  /* Ceník začíná na nulách. Ty částky tu chvíli stály jako "Davidovy
     skutečné ceny", jenže skutečné nebyly, byl to můj odhad. Cena, kterou
     si appka vymyslí, se dostane do odhadu zakázky a odtud do nabídky
     klientovi, což je ta nejdražší možná chyba z těch, které tahle appka
     umí udělat. Klíče zůstávají, protože na ně ukazuje typ práce
     u zakázky, hodnoty vyplní člověk v Settings. */
  function cenikOd() {
    return {
      'Web': 0,
      'Automatizace': 0,
      'Agent': 0,
      'Audit': 0,
      'Školení': 0,
      'Reklamy': 0
    };
  }

  // ============================================================
  // PRÁZDNÁ DATABÁZE
  //
  // Appka se otevírá prázdná, jako čerstvě vybalený přístroj. Zůstává
  // jen to, co je nastavení, tedy jak přístroj počítá, ne co v něm je:
  // sazba, ceník, daňový režim, limity, strop týdne a šablony
  // checklistů. Zakázky, klienti, hodiny a peníze počkají, až je někdo
  // zapíše.
  //
  // Ukázková databáze se odstěhovala do preview/ukazka.js a do appky
  // se nevkládá vůbec. Bere si ji galerie a zkoušky, tedy ten, kdo
  // potřebuje vidět obrazovky s obsahem.
  //
  // Tvar se nesmí zmenšit ani o klíč. Prázdná tabulka je pole s nulou
  // řádků, ne chybějící pole: půl appky nad db počítá bez ptaní
  // a migrace doplňuje jen nastavení.
  // ============================================================

  function osivo() {
    var d0 = dnes();

    return {
      verze: VERZE,
      zalozeno: den(d0),
      // Odložené nálezy Revize, klíč je id nálezu. Drží se datum
      // a částka při odložení, protože nález se smí vrátit dřív než za
      // devadesát dní jedině tehdy, když mezitím vyrostl.
      odlozeneNalezy: {},
      // Radar. Nálezy Lovce se neukládají, ty jsou cizí a bydlí v paměti
      // (window.Etalon.zvenku). Tady je jen moje rozhodnutí o nich:
      // co jsem přijal a co schoval, klíč je id nálezu. Kopie cizího
      // souboru v telefonu by stárla a nikdo by ji neopravil.
      radar: { prijate: {}, schovane: {} },
      // Snímek z GitHubu, který si člověk sám naimportoval po připojení
      // (preview/gh.js, obrazovka Připojení). null znamená nepřipojeno
      // nebo neimportováno, tedy "neví se", ne "nic se nedělo". Token
      // tady NENÍ a nikdy tu být nesmí, ten leží ve vlastním klíči
      // localStorage mimo db, aby neodešel se zálohou. Proč to tak je,
      // stojí v hlavičce preview/gh.js.
      github: null,
      nastaveni: {
        sazba: 1200,
        cenik: cenikOd(),
        // Odtok peněz. Bez těchhle tří polí se runway spočítat nedá, viz
        // 08-cim-nahradit-cas.md. Zůstatek se přepisuje ručně jednou za čas,
        // protože appka nemá a nebude mít přístup k bankovnímu účtu.
        zustatek: 0,
        zustatekKdy: '',
        // Nula, ne odhad. Kolik si David měsíčně vyplácí, appka vědět
        // nemůže, a číslo vycucané z prstu jde rovnou do odtoku, ze
        // kterého se počítá runway. Vymyšlená runway hned po instalaci
        // je horší než žádná, protože vypadá jako pravda.
        osobniOdber: 0,
        // Paušální daň je pevná částka, ne procento. Zálohy na daň
        // a pojistné jsou procento z příjmu. Tvar odtoku je jiný,
        // tak se to musí rozlišit, ne odhadnout.
        danovyRezim: 'pausalni',
        pausalniDan: 9984,
        rezerva: 0,
        limitDPH: 2000000,
        limitDPHihned: 2536500,
        skin: 'auto',
        zvuk: false,
        plochy: false,
        zamek: true,
        // Strop čte jediné místo, varování kapacity ve Scenarios u zakázky
        // navíc. Výchozí je poctivých 40 hodin. Pole v šuplíku Sazby bere
        // i nulu, a ta znamená, že se přetažený týden nehlídá: varování
        // kapacity na ní schválně mlčí, viz scénáře níže.
        tydenniStrop: 40,
        probuzeno: '',
        uvidel: false,
        // Jednorázová nápověda gesta v nabídce. Jakmile člověk poprvé
        // doopravdy přepne modul (ne jen vstoupí do úpravy, to se dá
        // vyvolat i omylem), věta na rozcestníku zhasne, protože trvalý
        // tutoriál je výplň.
        naselUpravy: false,
        svetlo: true,
        mikrofon: false,
        sloty: ['zakazky', 'vyhled', 'kasa', 'hromadka'],
        vypnute: []
      },
      klienti: [],
      zakazky: [],
      zaznamy: [],
      platby: [],
      nabidky: [],
      zapisy: [],
      sliby: [],
      rozhodnuti: [],
      // Checklisty zůstávají. Je to nářadí, ne obsah: šablony úkonů,
      // které nenesou jméno zakázky ani klienta a na které se nová
      // zakázka v novaZakazka() rovnou odkazuje. Odškrtnutí je ale na
      // nule, protože odškrtnutá položka je už postup konkrétní práce.
      checklisty: [
        { id: 'web', nazev: 'Spuštění webu', polozky: [
          { text: 'Přesměrování ze staré adresy', done: false },
          { text: 'Certifikát a doména', done: false },
          { text: 'Měření návštěvnosti', done: false },
          { text: 'Formulář posílá kam má', done: false },
          { text: 'Záloha a přístupy předané', done: false }
        ] },
        { id: 'agent', nazev: 'Nasazení agenta', polozky: [
          { text: 'Rozsah písemně odsouhlasený', done: false },
          { text: 'Testovací data od klienta', done: false },
          { text: 'Limity a náklady na tokeny', done: false },
          { text: 'Zaškolení obsluhy', done: false },
          { text: 'Co dělat, když agent selže', done: false }
        ] },
        { id: 'audit', nazev: 'Technický audit', polozky: [
          { text: 'Přístupy do systémů', done: false },
          { text: 'Rozhovor s obsluhou', done: false },
          { text: 'Zpráva a doporučení', done: false }
        ] }
      ],
      // Ceník je můj skutečný, ne vymyšlený, a je to nastavení: říká,
      // za kolik se počítá, ne co se udělalo.
      cenik: [
        { id: 'c1', nazev: 'Konzultace', cena: 1800, jednotka: 'hodina' },
        { id: 'c2', nazev: 'Web', cena: 24000, jednotka: 'od' },
        { id: 'c3', nazev: 'Automatizace a agenti', cena: 48000, jednotka: 'od' },
        { id: 'c4', nazev: 'Reklamy, správa', cena: 9000, jednotka: 'měsíc' },
        { id: 'c5', nazev: 'Školení', cena: 18000, jednotka: 'den' },
        { id: 'c6', nazev: 'Technický audit', cena: 18000, jednotka: 'od' },
        // Tvorba aplikací, zadal David 16. srpna. Jednotka "od" jako
        // u webu a automatizace: appka se nedá nacenit dřív, než se ví,
        // co má umět, takže je to spodní hranice, ne cena.
        { id: 'c7', nazev: 'Tvorba aplikací', cena: 96000, jednotka: 'od' }
      ],
      // Náklady prázdné. Vypadají jako konfigurace, ale jsou to zápisy:
      // částky se mění, každý má jiné a jejich součet jde rovnou do
      // odtoku, ze kterého se počítá runway. Vymyšlených pět položek by
      // znamenalo vymyšlenou runway hned po instalaci.
      naklady: []
    };
  }

  // ============================================================
  // LIDÉ
  //
  // Tři profily v jednom přístroji, viz docs/14-tym.md. Není to
  // synchronizace: data dál leží v IndexedDB na zařízení, appka dál nic
  // neodesílá a tři lidé na třech zařízeních uvidí tři různé databáze.
  // Profil říká, čí je která práce, ne odkud se čte.
  //
  // Identifikátor je vnitřní a neměnný, zobrazované jméno se přejmenovat
  // smí. Je to stejný rozdíl jako u modulů v docs/11-pojmenovani.md, jen
  // obráceně než u nastaveni.vypnute: tam se drží zobrazované jméno
  // a po přejmenování zůstal v datech viset mrtvý řetězec. U lidí proto
  // pole kdo drží id, nikdy jméno.
  //
  // Tři lidé jsou výchozí stav, ne strop. Nic pod tímhle oddílem nesmí
  // předpokládat, že jsou právě tři, ani že se jmenují takhle.
  //
  // Seznam nestojí v literálu osivo(), a je to jediné místo v souboru,
  // kde se od tvaru databáze couvá. Sestavení porovnává klíč po klíči
  // osivo() z data.js proti ukazka() z preview/ukazka.js, a ten soubor
  // patří někomu jinému: klíč navíc jen na jedné straně by shodil
  // python3 preview/build.py. Dokud lide a ja nepřibudou i do ukázky,
  // drží je vychoziLide() a JA, migrace je zapisuje do dat a čtení jde
  // výhradně přes lide() a ja(), takže se prázdného nastavení nikdo
  // nedotkne. Až se ukázka srovná, patří obě hodnoty do osiva.
  // ============================================================

  var JA = 'david';

  /** Nová kopie při každém volání, aby přejmenování člověka v jednom
      přístroji nepřepsalo výchozí seznam pro všechny ostatní. Stejný
      důvod jako u cenikOd().

      Pole gh stojí ve výchozím seznamu prázdné, ne aby chybělo. Vyplní
      ho člověk v Settings a jméno na GitHubu se nedá uhodnout: David
      v přístroji a Dawe583 na GitHubu spolu souvisí jen tím, že to
      někdo napsal. Prázdno je platný stav a znamená, že tenhle člověk
      v části z GitHubu prostě nefiguruje. */
  function vychoziLide() {
    return [
      { id: 'max', jm: 'Max', gh: '' },
      { id: 'david', jm: 'David', gh: '' },
      { id: 'oliver', jm: 'Oliver', gh: '' }
    ];
  }

  // Druhy záznamů, které nesou majitele. Klienti, platby, rozhodnutí,
  // checklisty, ceník a náklady ho vědomě nemají: klient patří firmě,
  // ne člověku, a platba patří zakázce, ze které se majitel přečte.
  var S_MAJITELEM = ['zakazky', 'sliby', 'zapisy', 'zaznamy', 'nabidky'];

  /** Lidé v přístroji, vždycky použitelný seznam.

      Ven jde jen záznam, který má id. Do nastavení se dá dostat i ze
      zálohy z ruky nebo z rozbitého zápisu, a tam na místě člověka leží
      klidně null. Jediný takový prvek shodí všechno, co se nad seznamem
      počítá: rozdělovník si z něj skládá sloupce a čte c.id, takže z něj
      byla TypeError a Board se nenakreslil vůbec. Ostatní funkce nad
      seznamem se proti tomu brání každá zvlášť přes c &&, tady se ta
      obrana udělá jednou pro všechny.

      Prázdný výsledek padá na výchozí seznam ze stejného důvodu, proč
      ja() nesmí číst z prázdna: přístroj bez lidí není stav, do kterého
      by se dalo dojít, a nabídnout místo něj prázdnou tabulku by
      znamenalo, že práci nemá kdo dělat. */
  function lide() {
    var l = db && db.nastaveni ? db.nastaveni.lide : null;
    if (!Array.isArray(l)) return vychoziLide();
    var cisti = l.filter(function (c) { return !!c && typeof c === 'object' && !!c.id; });
    return cisti.length ? cisti : vychoziLide();
  }

  /** Týž seznam, ale připravený na zápis. Čtení smí couvnout na výchozí
      seznam, zápis ne: kdyby se zapsalo do kopie z vychoziLide(), byla
      by hodnota při prvním přečtení zase pryč. */
  function lideProZapis(d) {
    d.nastaveni = d.nastaveni || {};
    var l = d.nastaveni.lide;
    var nekdo = Array.isArray(l) && l.some(function (c) { return !!c && !!c.id; });
    // Seznam se doplní i tady, ne jenom v migraci. Přepnout profil nebo
    // napsat jméno na GitHubu jde i v přístroji, který zatím žádnou
    // migrací neprošel, tedy v čerstvě vybaleném.
    if (!nekdo) d.nastaveni.lide = vychoziLide();
    return d.nastaveni.lide;
  }

  function clovek(id) {
    var out = null;
    lide().forEach(function (c) { if (c && c.id === id) out = c; });
    return out;
  }

  /** Zobrazované jméno. Neznámé id se ukáže tak, jak stojí v datech:
      mrtvý odkaz po smazaném člověku musí být vidět, ne se tvářit jako
      nepřiřazeno. */
  function jmenoCloveka(id) {
    if (!id) return '';
    var c = clovek(id);
    // Člověk bez jména se ukáže pod svým id. Vypsat prázdno by z řádku
    // udělalo nepřiřazenou práci a undefined by se dostalo na displej.
    return (c && c.jm) ? c.jm : String(id);
  }

  /** Člověk podle přihlašovacího jména na GitHubu. Pole gh je nepovinné,
      viz docs/15-rozdelovnik-reporty-github.md: kdo ho nemá, v činnosti
      z GitHubu prostě nefiguruje a tahle funkce vrátí nic.

      Porovnává se malými písmeny, protože GitHub na velikosti jména
      nezáleží a Dawe583 i dawe583 je tentýž člověk. */
  function clovekPodleGh(gh) {
    if (!gh) return null;
    var hledane = String(gh).toLowerCase();
    var out = null;
    lide().forEach(function (c) {
      if (c && c.gh && String(c.gh).toLowerCase() === hledane) out = c;
    });
    return out;
  }

  /** Zápis toho jména. Ostrouhá se na to, co GitHub jako jméno dovolí,
      tedy písmena, číslice a spojovník, nejvýš 39 znaků. Prázdno je
      platná hodnota a znamená "tenhle člověk GitHub nemá".

      Jedno jméno patří jednomu člověku. Kdyby ho měli dva, sesadil by se
      tentýž řádek zvenku s oběma a report by tvrdil, že se tytéž commity
      staly dvakrát. Obsazené jméno se proto nevezme a vrátí se nic,
      stejně jako u člověka, který v seznamu není. Prázdno obsadit nejde,
      lidí bez GitHubu smí být kolik chce. */
  function nastavGh(id, gh) {
    if (!clovek(id)) return null;
    var cisty = String(gh || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 39);
    var jiny = cisty ? clovekPodleGh(cisty) : null;
    if (jiny && jiny.id !== id) return null;
    return zmen(function (d) {
      var nalezeno = null;
      lideProZapis(d).forEach(function (c) {
        if (c && c.id === id) { c.gh = cisty; nalezeno = c; }
      });
      return nalezeno;
    });
  }

  /** Kdo sedí u přístroje. Uložená hodnota platí, jen když někomu ze
      seznamu opravdu patří, jinak se spadne na Davida: přístroj bez
      profilu je pořád přístroj, ve kterém leží Davidova data. */
  function ja() {
    var id = db && db.nastaveni ? db.nastaveni.ja : '';
    if (clovek(id)) return id;
    if (clovek(JA)) return JA;
    // lide() prázdno nevrací, ale sáhnout naslepo do prvního prvku je
    // přesně ta řádka, která spadne až u někoho v telefonu.
    var prvni = lide()[0];
    return prvni ? prvni.id : JA;
  }

  function prepniJa(id) {
    if (!clovek(id) || id === ja()) return null;
    zmen(function (d) {
      lideProZapis(d);
      d.nastaveni.ja = id;
    });
    return id;
  }

  /** Je ten záznam můj? Nepřiřazené se počítá mezi moje. Prázdný majitel
      je platný stav, ne chyba, a schovat ho pod výchozím filtrem by
      znamenalo, že zápis bez majitele neuvidí nikdo nikdy. */
  function moje(z) {
    return !z || !z.kdo || z.kdo === ja();
  }

  /** Je v seznamu někdo jiný než já? Podle toho se filtr kreslí, nebo
      ne: přepínač, který nic nepřepíná, je šum. Prázdný seznam vrací
      nepravdu, takže se nad prázdnou appkou filtr nekreslí sám od sebe. */
  function jsouCizi(pole) {
    var kdo = ja();
    return (pole || []).some(function (z) { return z && z.kdo && z.kdo !== kdo; });
  }

  // Poloha filtru nad seznamem, tedy Já nebo Všichni. Není to nastavení
  // přístroje, je to způsob, jakým se na seznam zrovna koukám, tak se
  // neukládá: appka se otevírá na Já, protože otázka nad seznamem zní
  // "co mám dnes udělat", ne "co dělá tým".
  var filtry = {};

  function filtr(klic) { return filtry[klic] === 'vsichni' ? 'vsichni' : 'ja'; }

  function nastavFiltr(klic, hodnota) {
    filtry[klic] = hodnota === 'vsichni' ? 'vsichni' : 'ja';
    return filtry[klic];
  }

  /** Seznam podle polohy filtru. Nad Všichni se nefiltruje vůbec. */
  function podleFiltru(klic, pole) {
    if (filtr(klic) === 'vsichni') return pole || [];
    return (pole || []).filter(moje);
  }

  /** Přiřazení majitele. Druh je jméno tabulky, ať se kvůli pěti
      seznamům nepíše pět skoro stejných úkonů. Prázdný řetězec je
      povolený, znamená nepřiřazeno. */
  function prirad(druh, id, kdo) {
    if (S_MAJITELEM.indexOf(druh) < 0) return null;
    if (kdo && !clovek(kdo)) return null;
    return zmen(function (d) {
      var nalezeno = null;
      (d[druh] || []).forEach(function (z) {
        if (z && z.id === id) { z.kdo = kdo || ''; nalezeno = z; }
      });
      return nalezeno;
    });
  }

  // ============================================================
  // ÚLOŽIŠTĚ
  //
  // IndexedDB, jak žádá 07-dodelani.md. Data musí přežít zavření
  // prohlížeče, restart telefonu i přechod do letadla.
  //
  // V paměti je jedna kopie, ze které se čte okamžitě, protože obrazovky
  // se kreslí synchronně. Zápis jde do IndexedDB opožděně, aby držení
  // stopek nebo psaní do pole neznamenalo transakci na každý znak.
  //
  // Když IndexedDB není (soukromé okno, otevření z disku v některých
  // prohlížečích), spadne se na localStorage. Appka musí fungovat i tam,
  // jen s menším stropem na velikost.
  // ============================================================

  var db = null;
  var posluchaci = [];
  var idb = null;
  var zapisCeka = null;
  var pripojeno = false;

  // Stejná past jako u KLIC výš, a horší: tohle je hlavní úložiště, KLIC
  // je jen záchrana, když IndexedDB není. Jméno databáze zůstává 'etalon'.
  // indexedDB.open() na neznámé jméno nespadne, tiše založí prázdnou
  // databázi, takže by se přejmenování projevilo jako prázdná appka, ne
  // jako chyba. Backlog v docs/16-backlog.md varoval jen před KLIC, tenhle
  // řádek tam chyběl, proto stojí varování i tady.
  var DB_JMENO = 'etalon';
  var SKLAD = 'stav';

  function otevriIDB(hotovo) {
    if (!window.indexedDB) { hotovo(null); return; }
    var zadost;
    try { zadost = indexedDB.open(DB_JMENO, VERZE); } catch (e) { hotovo(null); return; }
    zadost.onupgradeneeded = function (e) {
      var d = e.target.result;
      if (!d.objectStoreNames.contains(SKLAD)) d.createObjectStore(SKLAD);
    };
    zadost.onsuccess = function () { hotovo(zadost.result); };
    zadost.onerror = function () { hotovo(null); };
    zadost.onblocked = function () { hotovo(null); };
  }

  function ctiIDB(hotovo) {
    if (!idb) { hotovo(null); return; }
    try {
      var t = idb.transaction(SKLAD, 'readonly');
      var z = t.objectStore(SKLAD).get(KLIC);
      z.onsuccess = function () { hotovo(z.result || null); };
      z.onerror = function () { hotovo(null); };
    } catch (e) { hotovo(null); }
  }

  function pisIDB(data) {
    if (!idb) return false;
    try {
      var t = idb.transaction(SKLAD, 'readwrite');
      t.objectStore(SKLAD).put(data, KLIC);
      return true;
    } catch (e) { return false; }
  }

  function zLocalStorage() {
    try {
      var syrove = localStorage.getItem(KLIC);
      return syrove ? JSON.parse(syrove) : null;
    } catch (e) { return null; }
  }

  function doLocalStorage(data) {
    try { localStorage.setItem(KLIC, JSON.stringify(data)); } catch (e) {}
  }

  /** Převod starých dat na aktuální model. Když se model změní, a změní se,
      musí se stará data převést, ne zahodit. Každý krok je samostatný,
      aby šlo přeskočit několik verzí najednou. */
  var MIGRACE = {
    // 1: první tvar. Zatím není odkud migrovat, ale rámec musí stát dřív,
    // než ho bude potřeba, jinak se první změna modelu udělá zahozením dat.

    // 2: Revize. Dvě nová pole a nic jiného. Krok se nesmí ničeho dotknout,
    // co už v datech je, proto samé "nech, co tam je, jinak dosaď".
    // Migrace je jediné místo v appce, které umí sníst uživateli data,
    // takže tady se nezkracuje.
    2: function (x) {
      x.odlozeneNalezy = x.odlozeneNalezy || {};
      x.nastaveni = x.nastaveni || {};
      x.nastaveni.cenik = x.nastaveni.cenik || cenikOd();
      return x;
    },

    // 3: Radar. Jedno nové pole a v něm dvě přihrádky, nic víc. Nálezy
    // se neukládají, ukládá se rozhodnutí o nich, takže tenhle krok
    // nemá co převádět, jen co založit.
    //
    // Klienti se nepředělávají. Kdo v datech už je, ten je z ruky a pole
    // zdroj u něj chybí. Chybějící zdroj znamená "ne z Radaru", a to je
    // přesně to, co o něm vím. Dopsat ho všem by bylo tvrzení navíc,
    // a v migraci se netvrdí nic, co v datech nebylo.
    3: function (x) {
      x.radar = objekt(x.radar);
      x.radar.prijate = objekt(x.radar.prijate);
      x.radar.schovane = objekt(x.radar.schovane);
      return x;
    },

    // 4: Lidé. Dvě hodnoty do nastavení a majitel ke každému záznamu,
    // který ho podle docs/14-tym.md nést má.
    //
    // Druhý krok je ten podstatný a nesmí se ošidit na prázdný řetězec.
    // Co v přístroji do téhle chvíle leželo, je Davidovo, takže to
    // Davidovo má i zůstat. Kdyby se doplnilo prázdno, byla by po
    // zapnutí filtru celá historie najednou ničí, a při výchozí poloze
    // Já by uživateli zmizela z očí.
    //
    // Prázdný majitel se od téhle chvíle zapisovat smí, ale až u nových
    // záznamů. Tady žádný být nemůže, verze 3 pole kdo neznala.
    4: function (x) {
      x.nastaveni = objekt(x.nastaveni);
      // Stejnou cestou jako zápis z Settings, aby se seznam doplňoval
      // na jednom místě. Záloha z ruky může mít na místě člověka null
      // a seznam ze samých nulových prvků není seznam lidí.
      lideProZapis(x);
      if (!x.nastaveni.ja) x.nastaveni.ja = JA;
      S_MAJITELEM.forEach(function (druh) {
        if (!Array.isArray(x[druh])) return;
        x[druh].forEach(function (z) {
          if (z && typeof z === 'object' && !z.kdo) z.kdo = JA;
        });
      });
      return x;
    },

    // 5: týdenní strop ze staré nuly na 40. Osivo se srovnalo na 40,
    // jenže uložená data nesou nulu dál a nepodmíněný ocas migruj()
    // doplňuje jen chybějící klíče, nulu by nikdy neopravil. Nula tu
    // jednoznačně znamená nenastaveno: staré meze pole měly min 1, takže
    // se přes UI zapsat nedala, byla to jen nedotčená výchozí hodnota
    // a Scenarios na ní psaly "proti stropu 0 h". Vědomá nula, tedy
    // "týden se nehlídá", se dá od verze 5 zapsat polem v šuplíku Sazby
    // (min 0) a migrace se jí už nedotkne, protože data i export nesou
    // verzi 5 a tenhle krok se podruhé nespustí.
    // Migrace běží i na importu, takže se srovnají i staré zálohy.
    5: function (x) {
      x.nastaveni = objekt(x.nastaveni);
      if (!x.nastaveni.tydenniStrop) x.nastaveni.tydenniStrop = 40;
      return x;
    },

    // 6: Snímek z GitHubu. Jedno nové pole na kořeni a nic jiného.
    //
    // Výchozí hodnota je null, ne prázdný objekt, a je to rozdíl, na
    // kterém stojí celá obrazovka: prázdný objekt by znamenal snímek
    // se samými nulami, tedy tvrzení "nic se nedělo", kdežto null
    // znamená "neví se, nikdo se nepřipojil". Táž zásada jako tři
    // významy nuly v tym/README.md.
    //
    // Token se sem NEDOPLŇUJE. Migrace běží i na importu zálohy, takže
    // kdyby token někdy v db byl, roznesl by se každou zálohou dál.
    // Trezor je mimo db schválně, viz hlavička preview/gh.js.
    6: function (x) {
      if (!x.github || typeof x.github !== 'object' || Array.isArray(x.github)) {
        x.github = null;
      }
      return x;
    },

    // 7: Tvorba aplikací do ceníku. Zadal David 16. srpna: chce umět
    // fakturovat a zakládat zakázky na tvorbu aplikací.
    //
    // Proč to musí být migrace a ne jen řádek v osivu: osivo se nasadí
    // JEDINĚ do prázdného úložiště (viz db = migruj(zLocalStorage()) ||
    // osivo()). Kdo appku už používá, ten nové osivo nikdy neuvidí,
    // protože se nezavolá. Přesně tímhle mechanismem si David dodneška
    // nese vymyšlená data z doby před 13. srpnem.
    //
    // Přidává se jen tehdy, když položka s tím jménem ještě není, a
    // nesahá se na ceny, které si člověk přepsal. Migrace netvrdí nic,
    // co v datech nebylo.
    7: function (x) {
      if (!Array.isArray(x.cenik)) x.cenik = cenikOd();
      var uz = x.cenik.some(function (p) {
        return p && (p.id === 'c7' || p.nazev === 'Tvorba aplikací');
      });
      if (!uz) x.cenik.push({ id: 'c7', nazev: 'Tvorba aplikací', cena: 96000, jednotka: 'od' });
      return x;
    },

    /* 8: úklid vymyšlených dat z přístrojů, které se nainstalovaly dřív,
       než osivo demo data pustilo (commit a1eb281). Repozitář je čistý
       a byl vždycky; ta data leží v prohlížeči, protože osivo se nasadí
       jedině do prázdného úložiště a migrace záznamy nikdy nemazaly.

       PROČ JDE MAZAT PODLE PŘESNÉHO ID. Nová id vznikají jako
       prefix + Date.now().toString(36) + tři číslice, viz noveId() níž,
       tedy třeba kmf3x9k2h451. Base36 z dnešního času vždycky obsahuje
       písmena, takže skutečný záznam nemůže mít id k1 ani z019 ani c2.
       Bez toho by se muselo porovnávat podle obsahu a to je hádání.

       DVĚ PASTI, obě by sáhly na živá data, a proto tu stojí každé pole
       zvlášť a ne jeden seznam id přes celou databázi:

       1. checklisty (web, agent, audit) a cenik (c1 az c7) vyrábí
          i dnešní osivo. Jsou to živá data a nemažou se. Ceník navíc
          nese Tvorbu aplikací pod c7, o kterou si David výslovně řekl.
       2. Vymyšlené záznamy hodin dostávaly v osivu id 'c' + pořadí,
          tedy c1, c2, c3. Je to TÁŽ podoba id, jakou má ceník, jen
          v jiném poli. Mazání podle id bez ohledu na pole by Davidovi
          smazalo ceník.

       ZÁLOHA. Smazané se odkládá do localStorage pod vlastní klíč, ne
       do dat appky: v datech by to zůstalo napořád a exportovalo by se
       to s nimi. Takhle je to k dohledání, kdyby se ukázalo, že se
       smazalo něco, co smazat nemělo, a nikomu to nepřekáží. */
    8: function (x) {
      var OSIVO = {
        klienti: ['k1', 'k2', 'k3', 'k4', 'k5'],
        zakazky: ['z019', 'z020', 'z023', 'z024', 'z025', 'z026'],
        platby: ['p1', 'p2', 'p3', 'p4'],
        nabidky: ['n1', 'n2', 'n3', 'n4'],
        zapisy: ['w1', 'w2', 'w3', 'w4'],
        sliby: ['s1', 's2', 's3', 's4'],
        rozhodnuti: ['r1', 'r2', 'r3'],
        naklady: ['x1', 'x2', 'x3', 'x4', 'x5']
      };
      // Vymyšlený záznam hodin. Jedině v poli zaznamy, viz past 2.
      var HODINA_Z_OSIVA = /^c\d{1,3}$/;
      var zaloha = {};
      var smazano = 0;

      Object.keys(OSIVO).forEach(function (pole) {
        if (!Array.isArray(x[pole])) return;
        var jde = OSIVO[pole];
        var pryc = x[pole].filter(function (z) { return z && jde.indexOf(z.id) >= 0; });
        if (!pryc.length) return;
        zaloha[pole] = pryc;
        smazano += pryc.length;
        x[pole] = x[pole].filter(function (z) { return !z || jde.indexOf(z.id) < 0; });
      });

      if (Array.isArray(x.zaznamy)) {
        var hodinyPryc = x.zaznamy.filter(function (c) {
          return c && typeof c.id === 'string' && HODINA_Z_OSIVA.test(c.id);
        });
        if (hodinyPryc.length) {
          zaloha.zaznamy = hodinyPryc;
          smazano += hodinyPryc.length;
          x.zaznamy = x.zaznamy.filter(function (c) {
            return !c || typeof c.id !== 'string' || !HODINA_Z_OSIVA.test(c.id);
          });
        }
      }

      if (smazano) {
        zaloha.kdy = new Date().toISOString();
        zaloha.smazano = smazano;
        try {
          localStorage.setItem('etalon-osivo-zaloha', JSON.stringify(zaloha));
        } catch (e) {
          // Plné nebo nedostupné úložiště není důvod nechat vymyšlená
          // data ležet dál. Záloha je pojistka, ne podmínka.
        }
      }
      return x;
    }
  };

  /** Objekt, nebo nový prázdný. Do migrace přiletí i data z ruky, tedy
      ze zálohy nebo z rozbitého zápisu, a tam může být na místě objektu
      pole, řetězec i null. Obvyklé "x || {}" by pole propustilo dál
      a rozbilo by se to až o půl roku později u někoho v telefonu. */
  function objekt(x) {
    return (x && typeof x === 'object' && !Array.isArray(x)) ? x : {};
  }

  function migruj(x) {
    if (!x || !x.zakazky) return null;
    var od = x.verze || 0;
    for (var v = od + 1; v <= VERZE; v++) {
      if (MIGRACE[v]) x = MIGRACE[v](x);
    }
    x.verze = VERZE;
    // Data z ruky, tedy z importu nebo z rozbitého zápisu, nemusí mít
    // nastavení vůbec. Bez téhle jedné řádky by na nich migrace spadla
    // a appka by místo dat ukázala osivo.
    x.nastaveni = x.nastaveni || {};
    // Nastavení se doplňuje, ne přepisuje: uživatel si mohl přenastavit
    // sazbu a nová verze mu ji nesmí vrátit na výchozí.
    var vychozi = osivo().nastaveni;
    Object.keys(vychozi).forEach(function (k) {
      if (x.nastaveni[k] === undefined) x.nastaveni[k] = vychozi[k];
    });
    return x;
  }

  /** Připojení k úložišti. Než doběhne, appka ukazuje, že přístroj hledá
      signál. Volá se jednou, na začátku. */
  function pripoj(hotovo) {
    if (pripojeno) { hotovo(db); return; }
    otevriIDB(function (spojeni) {
      idb = spojeni;
      ctiIDB(function (data) {
        var x = migruj(data);
        // Když IndexedDB nic nemá, platí to, co se přečetlo z localStorage
        // při startu, a rovnou se to do IndexedDB zapíše.
        if (x) db = x;
        pripojeno = true;
        if (!x) uloz();
        hotovo(db);
      });
    });
  }

  function uloz() {
    // Do IndexedDB opožděně, do localStorage taky. Druhá kopie je záloha
    // pro případ, že IndexedDB spadne nebo se prohlížeč přepne do režimu,
    // kde ji nemá. Je to pár kilobajtů, stojí to za to.
    clearTimeout(zapisCeka);
    zapisCeka = setTimeout(function () {
      if (!pisIDB(db)) doLocalStorage(db);
      else doLocalStorage(db);
    }, 120);
  }

  /** Jediná cesta, jak se data mění. Uloží a řekne to obrazovkám. */
  function zmen(fn) {
    var vysledek = fn ? fn(db) : null;
    uloz();
    posluchaci.forEach(function (f) { f(db); });
    return vysledek;
  }

  function pri(zmena) { posluchaci.push(zmena); }

  /** Návrat na začátek. Ukázková data v appce nejsou, takže se přístroj
      vrátí do stavu po vybalení. Když si někdo preview/ukazka.js načte
      sám, třeba při ladění obrazovek, nasadí se místo prázdna ukázka:
      jinak by tlačítko "Ukázková data" nemělo co vrátit. */
  function znovu() {
    db = (window.Etalon.ukazka ? window.Etalon.ukazka() : osivo());
    zmen();
  }

  /** Prázdný stav. Podle doktríny je prázdno stav, ne chyba, takže se
      musí dát vyzkoušet: nula zakázek, nula záznamů, nula plateb. */
  function vycisti() {
    db = osivo();
    db.klienti = [];
    db.zakazky = [];
    db.zaznamy = [];
    db.platby = [];
    db.nabidky = [];
    db.zapisy = [];
    db.sliby = [];
    db.rozhodnuti = [];
    zmen();
  }

  // ============================================================
  // MODULY
  //
  // Mapa z 01-koncept.md, zkrácená podle škrtů v 07-dodelani.md.
  // Monitor, Mozek, Kronika, Šuplík a Kroužek jsou vědomě venku:
  // nemají s jádrem nic společného a sólo projekt umře na rozsah,
  // ne na složitost. Zbývá jádro, tedy zakázky, čas, peníze, zápis
  // a klienti. Pět věcí místo dvanácti.
  //
  // Pořadí je pořadí v hlavní nabídce.
  //
  // Ikona je rytina, tedy jedna linka bez vlastní hloubky. Celá sada leží
  // na jedné mřížce: živá plocha 3,5 až 20,5 z 24, tah 1.5, zakulacené
  // konce i rohy. Dřív byla každá ikona nakreslená zvlášť a bylo to vidět,
  // jedna přetékala přes okraj, druhá se krčila uprostřed. Optický objem
  // je vyrovnaný, ne matematický: kruhové značky jsou o kousek větší než
  // hranaté, jinak by vedle nich vypadaly menší.
  // ============================================================

  // Zobrazovaná jména jsou anglická podle mapy v docs/11-pojmenovani.md.
  // Vnitřní jméno pohledu (kam) zůstává české, protože na něm visí adresy,
  // jména souborů a historie. Přejmenovat displej je bezpečné, přejmenovat
  // identifikátory znamená rozbít odkazy bez užitku pro člověka.
  var MODULY = [
    { jm: 'Jobs', kam: 'zakazky',
      ico: '<path d="M3.5 8.5h17v11h-17z"/><path d="M9 8.5V6h6v2.5"/><path d="M3.5 13h17"/>' },
    // Runway sedí v liště na místě, kde býval Čas. Důvod je v
    // 08-cim-nahradit-cas.md: výkyvy příjmů jsou hlavní bolest,
    // odpracované hodiny jsou podklad, ne otázka, na kterou se denně kouká.
    // Jméno je rovnou to číslo, na které se člověk na obrazovce dívá.
    { jm: 'Runway', kam: 'vyhled',
      ico: '<path d="M3.5 20.5h17"/><path d="M4 16l4.5-4.5 3.5 3 5.5-7"/><path d="M13.5 7.5h4v4"/>' },
    { jm: 'Cash', kam: 'kasa',
      ico: '<path d="M3.5 7.5h17v11h-17z"/><path d="M3.5 11.5h17"/><path d="M7 15.5h3.5"/>' },
    { jm: 'Capture', kam: 'hromadka',
      ico: '<path d="M12 3.5a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-5 0V6a2.5 2.5 0 0 1 2.5-2.5z"/><path d="M6.5 11.5a5.5 5.5 0 0 0 11 0"/><path d="M12 17v3.5"/>' },
    { jm: 'Clients', kam: 'klienti',
      ico: '<path d="M3.5 10.5h17v10h-17z"/><path d="M3.5 10.5l2.5-4h12l2.5 4"/><path d="M9.5 14h5"/>' },
    { jm: 'Proposals', kam: 'nabidky',
      ico: '<path d="M20.5 12.5l-8 8-9-9v-8h8z"/><circle cx="7.5" cy="7.5" r="1.5"/>' },
    { jm: 'Promises', kam: 'sliby',
      ico: '<path d="M5.5 3.5h13v17l-6.5-3.5-6.5 3.5z"/><path d="M9 10l2.5 2.5 4-4"/>' },
    // Deadlines jsou povinnosti s datem a dozorem, ze kterých plyne
    // nabídka školení nebo auditu. Není to feed, je to tabulka.
    { jm: 'Deadlines', kam: 'terminy',
      ico: '<path d="M3.5 6.5h17v14h-17z"/><path d="M3.5 11h17"/><path d="M8 3.5v4M16 3.5v4"/><path d="M7.5 15h3"/>' },
    // Zbytek modulu Čas. Stopky, kategorie a Live Activity jsou pryč,
    // zůstal výkaz s ručním zápisem, protože na hodinách visí skutečná
    // hodinová sazba, podklad k faktuře a odhad z minulosti v Sazebníku.
    { jm: 'Timesheet', kam: 'vykaz',
      ico: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5h4"/>' },
    // Audit, Radar, Outreach a Scenarios v nabídce dlouho chyběly, i když
    // obrazovky existovaly. Modul, na který se nedá kliknout, není modul,
    // je to mrtvý kód, takže patří sem, ne do rejstříku náhledu.
    { jm: 'Audit', kam: 'revize',
      ico: '<path d="M10.5 3.5a7 7 0 1 0 0 14 7 7 0 0 0 0-14z"/><path d="M15.5 15.5l5 5"/><path d="M7.5 10.5l2 2 4-4"/>' },
    { jm: 'Radar', kam: 'radar',
      ico: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 12l5.5-5.5"/><circle cx="16" cy="9" r="1.2"/>' },
    { jm: 'Outreach', kam: 'outreach',
      ico: '<path d="M3.5 6.5h17v11h-17z"/><path d="M3.5 7l8.5 6 8.5-6"/>' },
    // Scenarios se ptá dopředu a Runway odpovídá dnešek, proto stojí
    // hned za sebou. Šipka do dvou směrů je rozcestí, ne graf.
    { jm: 'Scenarios', kam: 'scenarios',
      ico: '<path d="M12 20.5V9"/><path d="M12 9L6.5 3.5"/><path d="M12 9l5.5-5.5"/><circle cx="12" cy="20.5" r="1.4"/>' },
    // Board a Report jsou tým, viz docs/15-rozdelovnik-reporty-github.md.
    // Board je rozdělovník, tedy tabulka kdo co dělá, Report je souhrn
    // za období. Nejsou to nové entity: obojí se počítá z toho, co už
    // v přístroji leží, viz rozdelovnik() a report() níž.
    //
    // Stojí za prací a před rámem, tedy před Search, Data a Settings,
    // protože je to práce, ne nastavení přístroje. Actions v nabídce
    // schválně nejsou: úkony se otevírají tažením medailonu nahoru,
    // rozcestník je na místa, ne na úkony.
    { jm: 'Board', kam: 'board',
      ico: '<path d="M3.5 6.5h17v13h-17z"/><path d="M3.5 10.5h17"/><path d="M9.5 10.5v9"/><path d="M15 10.5v9"/>' },
    { jm: 'Report', kam: 'report',
      ico: '<path d="M6 3.5h7l5 5v12h-12z"/><path d="M13 3.5v5h5"/><path d="M9 13.5h6"/><path d="M9 17h4"/>' },
    // GitHub je měřicí přístroj nad souborem tym.json ze sběru
    // v Actions, viz tym/README.md a 72-github.js. Stojí u Boardu
    // a Reportu, protože je to táž práce týmu, jen viděná z commitů.
    // Značka je commit z 30-report.html: tečka na svislé dráze.
    { jm: 'GitHub', kam: 'github',
      ico: '<circle cx="12" cy="12" r="3.5"/><path d="M12 3.5v5M12 15.5v5"/>' },
    // Search a Data se do téhle chvíle daly otevřít jen gestem nebo
    // z Nastavení. Gesto se dá zapomenout, položka v nabídce ne.
    { jm: 'Search', kam: 'hledani',
      ico: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5l5 5"/>' },
    { jm: 'Data', kam: 'data',
      ico: '<path d="M4 6.5c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3z"/><path d="M4 6.5v11c0 1.7 3.6 3 8 3s8-1.3 8-3v-11"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>' },
    { jm: 'Settings', kam: 'nastaveni',
      ico: '<path d="M3.5 8h6M14.5 8h6M3.5 16h4M12.5 16h8"/><circle cx="12" cy="8" r="2.5"/><circle cx="10" cy="16" r="2.5"/>' }
  ];

  // ============================================================
  // FORMÁTY. Česky, s pevnou mezerou v tisících.
  // ============================================================

  var MESICE = ['ledna', 'února', 'března', 'dubna', 'května', 'června',
                'července', 'srpna', 'září', 'října', 'listopadu', 'prosince'];
  var MESICE_1 = ['Leden', 'Únor', 'Březen', 'Duben', 'Květen', 'Červen',
                  'Červenec', 'Srpen', 'Září', 'Říjen', 'Listopad', 'Prosinec'];
  // Zkratky měsíců na osu grafu. Byly to římské číslice a byla to vada:
  // na stupnici grafu je má kdo přečíst za desetinu vteřiny a VIII proti
  // VII se od sebe pozná až po slabikování. Tři písmena z názvu měsíce
  // se čtou rovnou, protože to není číslo k luštění, ale jméno.
  var MESICE_3 = ['led', 'úno', 'bře', 'dub', 'kvě', 'čvn',
                  'čvc', 'srp', 'zář', 'říj', 'lis', 'pro'];
  var DNY = ['Neděle', 'Pondělí', 'Úterý', 'Středa', 'Čtvrtek', 'Pátek', 'Sobota'];
  var DNY_2 = ['Ne', 'Po', 'Út', 'St', 'Čt', 'Pá', 'So'];

  function cislo(n) {
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  function hodiny(minut) {
    var h = minut / 60;
    return (Math.round(h * 10) / 10).toFixed(1).replace('.', ',');
  }

  function trvani(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var v = s % 60;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') +
           ':' + String(v).padStart(2, '0');
  }

  function datum(s) {
    if (!s) return '';
    var d = zDne(s);
    return d.getDate() + '. ' + MESICE[d.getMonth()];
  }

  function datumKratce(s) {
    if (!s) return '';
    var d = zDne(s);
    return d.getDate() + '. ' + (d.getMonth() + 1) + '.';
  }

  /** Počet dní česky. Jeden den, dva dny, pět dní. */
  function dnu(n) {
    if (n === 1) return '1 den';
    if (n < 5) return n + ' dny';
    return n + ' dní';
  }

  /** Jak dávno to bylo. Sedmý pád, tedy před jedním dnem, před dvěma dny. */
  function predDny(n) {
    if (n === 0) return 'dnes';
    if (n === 1) return 'včera';
    return 'před ' + n + ' dny';
  }

  /** Kolik dní zbývá, česky a bez čísla, když je to dnes nebo zítra. */
  function zbyva(s) {
    if (!s) return '';
    var r = Math.round((zDne(s) - dnes()) / DEN);
    if (r === 0) return 'dnes';
    if (r === 1) return 'zítra';
    if (r > 0) return 'za ' + dnu(r);
    return predDny(-r);
  }

  function pred(ms) {
    var r = Date.now() - ms;
    var h = Math.floor(r / 3600000);
    if (h < 1) return 'před ' + Math.max(1, Math.floor(r / 60000)) + ' min';
    if (h < 24) return 'před ' + h + ' h';
    return predDny(Math.floor(h / 24));
  }

  // ============================================================
  // DOTAZY. Nic se nikde neukládá podruhé, všechno se počítá.
  // ============================================================

  function zakazka(id) {
    return db.zakazky.filter(function (z) { return z.id === id; })[0] || null;
  }

  function klient(id) {
    return db.klienti.filter(function (k) { return k.id === id; })[0] || null;
  }

  function jmenoKlienta(id) {
    var k = klient(id);
    return k ? k.jmeno : '';
  }

  function popisZakazky(z) {
    if (!z) return '';
    return z.nazev + ', ' + FAZE[z.faze];
  }

  /** Součet minut ze záznamů, které projdou filtrem. */
  function minuty(filtr) {
    return db.zaznamy.reduce(function (a, c) {
      return filtr(c) ? a + c.minuty : a;
    }, 0);
  }

  function minutyZakazky(id) {
    return minuty(function (c) { return c.zakazka === id; });
  }

  // Hodiny jsou jediná výjimka z pravidla, že čísla platí za celý
  // přístroj, viz docs/14-tym.md. Den, týden i měsíc ukazují hodiny
  // toho, kdo je přihlášený, protože týdenní strop je osobní: kdyby se
  // do něj počítaly i Maxovy hodiny, hlásil by přetažení někomu, kdo nic
  // nepřetáhl. Vede to jen na Panel, Týdenní pohled a Timesheet, tedy
  // na obrazovky, kde stojí odpracovaný čas.
  //
  // Všechny čtyři musí mít stejný rozsah, jinak vyjde nesmysl: režie se
  // počítá jako všechny hodiny minus placené, a kdyby jeden ze sčítanců
  // byl za tým a druhý za mě, vyšla by záporná režie.
  //
  // Peníze osobní nejsou a být nesmí. Runway počítá s tím, co teče
  // z účtu, a účet je společný. Zakázka taky ne: na jedné dělají klidně
  // dva a fakturuje se celá, proto minutyZakazky a nevyfakturovaneMinuty
  // zůstávají za celý přístroj.
  function minutyDne(d) {
    var s = den(d);
    return minuty(function (c) { return c.den === s && moje(c); });
  }

  function minutyTydne(odkdy) {
    var od = odkdy || pondeli(dnes());
    var do_ = posun(od, 7);
    return minuty(function (c) {
      var x = zDne(c.den);
      return x >= od && x < do_ && moje(c);
    });
  }

  function minutyMesice(datumVMesici) {
    var m = datumVMesici || dnes();
    return minuty(function (c) { return stejnyMesic(zDne(c.den), m) && moje(c); });
  }

  function minutyPlacene(od, do_) {
    return minuty(function (c) {
      var x = zDne(c.den);
      return c.fakturovatelne && x >= od && x < do_ && moje(c);
    });
  }

  /** Kolik už je u zakázky vystaveno, ať zaplaceno nebo ne. */
  function vystaveno(id) {
    return db.platby.reduce(function (a, p) {
      return (p.zakazka === id && p.vystaveno) ? a + p.castka : a;
    }, 0);
  }

  function nevyfakturovaneMinuty(id) {
    return db.zaznamy.reduce(function (a, c) {
      return (c.zakazka === id && c.fakturovatelne && !c.fakturovano) ? a + c.minuty : a;
    }, 0);
  }

  /** Co se dá vystavit hned. U hodinovky odpracovaný čas, u pevné ceny
      až od předání, protože dřív není co fakturovat. Záloha je výjimka,
      ta se vystavuje ručně při posunu do fáze záloha. */
  function kFakturaci(z) {
    if (z.cenaTyp === 'hodinová') {
      return Math.round(nevyfakturovaneMinuty(z.id) / 60 * db.nastaveni.sazba);
    }
    if (z.faze < FAZE_PREDANO) return 0;
    return Math.max(0, z.cena - vystaveno(z.id));
  }

  /** Hodnota odvedené práce, která ještě není na faktuře. Tohle je číslo
      Nefakt. na Panelu: u pevné ceny roste s odpracovanými hodinami, ale
      nikdy nepřeleze to, co ze zakázky zbývá vystavit. */
  function rozpracovano(z) {
    var zbyvaVystavit = Math.max(0, z.cena - vystaveno(z.id));
    if (z.cenaTyp === 'hodinová') return kFakturaci(z);
    if (z.faze >= FAZE_PREDANO) return zbyvaVystavit;
    if (z.faze < 4) return 0;
    var prace = Math.round(nevyfakturovaneMinuty(z.id) / 60 * db.nastaveni.sazba);
    return Math.min(prace, zbyvaVystavit);
  }

  /** Rozdělaná práce na ponku. Doplacené jde do zásuvky, péče zůstává
      na stole, ale potlačená, protože už se na ní nic nedělá. */
  function zive() {
    return db.zakazky.filter(function (z) { return z.faze < 6; });
  }

  function vPeci() {
    return db.zakazky.filter(function (z) { return z.faze === 7; });
  }

  function archiv() {
    return db.zakazky.filter(function (z) { return z.faze === 6; })
      .sort(function (a, b) { return b.cislo.localeCompare(a.cislo); });
  }

  function penize(kdy) {
    var m = kdy || dnes();
    var zaplaceno = 0, fakturovano = 0, poSplatnosti = 0, ceka = 0;
    db.platby.forEach(function (p) {
      if (p.zaplaceno && stejnyMesic(zDne(p.zaplaceno), m)) zaplaceno += p.castka;
      if (p.vystaveno && stejnyMesic(zDne(p.vystaveno), m)) fakturovano += p.castka;
      if (!p.zaplaceno && p.vystaveno) {
        ceka += p.castka;
        if (zDne(p.splatnost) < dnes()) poSplatnosti += p.castka;
      }
    });
    var nefakturovano = db.zakazky.reduce(function (a, z) { return a + rozpracovano(z); }, 0);
    return {
      hotovo: zaplaceno + nefakturovano,
      zaplaceno: zaplaceno,
      fakturovano: fakturovano,
      nefakturovano: nefakturovano,
      poSplatnosti: poSplatnosti,
      ceka: ceka,
      rezerva: Math.round(zaplaceno * db.nastaveni.rezerva / 100),
      naklady: db.naklady.reduce(function (a, n) { return a + n.castka; }, 0)
    };
  }

  /** Obrat proti limitu pro plátcovství DPH. Od 1. 1. 2025 se počítá
      za kalendářní rok, ne za klouzavých dvanáct měsíců. Hranice jsou dvě:
      2 000 000 Kč znamená plátcovství od dalšího roku, 2 536 500 Kč
      okamžitě. U nepláce je to jediné číslo, které se musí hlídat
      průběžně, a nikdo ho průběžně nepočítá. */
  function obratRok() {
    var rok = dnes().getFullYear();
    var obrat = db.platby.reduce(function (p, x) {
      return (x.zaplaceno && zDne(x.zaplaceno).getFullYear() === rok) ? p + x.castka : p;
    }, 0);
    var limit = db.nastaveni.limitDPH;
    var ihned = db.nastaveni.limitDPHihned;
    return {
      obrat: obrat,
      limit: limit,
      ihned: ihned,
      rok: rok,
      podil: Math.min(1, obrat / limit),
      prekrocen: obrat > limit,
      prekrocenIhned: obrat > ihned,
      zbyva: Math.max(0, limit - obrat)
    };
  }

  /** Dvanáct měsíců zpátky, pro roční přehled v Kase. */
  function rok() {
    var d0 = dnes();
    var out = [];
    for (var i = 11; i >= 0; i--) {
      var m = new Date(d0.getFullYear(), d0.getMonth() - i, 1);
      var min = minuty(function (c) { return stejnyMesic(zDne(c.den), m); });
      var pl = db.platby.reduce(function (a, p) {
        return (p.zaplaceno && stejnyMesic(zDne(p.zaplaceno), m)) ? a + p.castka : a;
      }, 0);
      out.push({
        mesic: m,
        popisek: MESICE_3[m.getMonth()],
        nazev: MESICE_1[m.getMonth()],
        minuty: min,
        castka: pl || Math.round(min / 60 * db.nastaveni.sazba)
      });
    }
    return out;
  }

  /** Co je nasmlouvané a ještě nevyfakturované, po měsících dopředu. */
  /** Předpověď příjmů. Dřív brala celý doplatek, účtovala ho k termínu
      a dívala se tři měsíce. Všechno tři bylo špatně: nabídka není
      zaplacená zakázka, termín není den platby, a tři měsíce jsou míň
      než jeden obchodní cyklus. Teď je to prvních šest měsíců výhledu. */
  function predpoved() {
    return vyhled().mesice.slice(0, 6).map(function (m) {
      return {
        mesic: m.mesic, nazev: m.nazev,
        castka: m.prijem, jiste: m.jiste, vazene: m.vazene
      };
    });
  }

  function sedmDni() {
    var po = pondeli(dnes());
    var out = [];
    for (var i = 0; i < 7; i++) {
      var d = posun(po, i);
      if (d > dnes()) break;
      out.push({
        datum: d,
        popisek: DNY_2[d.getDay()],
        minuty: minutyDne(d),
        dnes: den(d) === den(dnes())
      });
    }
    return out;
  }

  /** Co hoří. Termín do 24 hodin, faktura po splatnosti, spadlá služba.
      Nic jiného. Tři důvody, kvůli kterým smí appka zazvonit. */
  function hori() {
    var out = [];
    db.platby.forEach(function (p) {
      if (!p.zaplaceno && p.vystaveno && zDne(p.splatnost) < dnes()) {
        out.push({ druh: 'peníze', text: 'Faktura ' + p.cislo + ' po splatnosti',
                   kam: 'kasa' });
      }
    });
    db.sliby.forEach(function (s) {
      if (s.splneno) return;
      var r = Math.round((zDne(s.termin) - dnes()) / DEN);
      if (r <= 1) out.push({ druh: 'slib', text: s.text + ' ' + zbyva(s.termin),
                             kam: 'zakazky' });
    });
    // Ticho u nabídky se odtud vyndalo. Komentář nad funkcí slibuje tři
    // důvody, kvůli kterým smí appka zazvonit, a tohle byl čtvrtý.
    // Ležící nabídka není nic, co by hořelo do 24 hodin: je to vzorec,
    // který se pozná až po týdnech, a takové věci patří do Revize jako
    // pravidlo R6. Revize nikdy nezvoní, nález se člověk dozví tím,
    // že obrazovku otevře. Rozporná zásada je horší než obě varianty,
    // viz docs/09-agent.md, oddíl Tři věci k rozhodnutí.
    return out;
  }

  /** Dnešek na Panelu. Sliby na dnešek a co čeká v Inboxu. */
  function dnesek() {
    var out = [];
    db.sliby.forEach(function (s) {
      if (!s.splneno && s.termin === den(dnes())) {
        out.push({ text: s.text, hodnota: 'dnes', slib: s.id });
      }
    });
    return out;
  }

  function nezarazene() {
    return db.zapisy.filter(function (z) { return !z.zarazeno; });
  }

  /** Hledání přes všechno. Skupina nálezů se jmenuje po sekci, do které
      řádek vede, aby bylo z nadpisu vidět, kam ťuknutí povede. Rozhodnutí
      vlastní sekci nemají, tak zůstávají česky. */
  function hledej(dotaz) {
    var q = (dotaz || '').trim().toLowerCase();
    if (!q) return [];
    function sedi(s) { return String(s || '').toLowerCase().indexOf(q) >= 0; }
    var out = [];
    db.zakazky.forEach(function (z) {
      if (sedi(z.nazev) || sedi(jmenoKlienta(z.klient)) || sedi(z.cislo) || sedi(z.typ)) {
        out.push({ skupina: 'Jobs', nadpis: z.cislo + ' ' + jmenoKlienta(z.klient),
                   pod: popisZakazky(z), strana: z.cenaTyp === 'pevná' ? cislo(z.cena) : '',
                   kam: 'zakazka', id: z.id });
      }
    });
    db.klienti.forEach(function (k) {
      if (sedi(k.jmeno) || sedi(k.ico) || sedi(k.mesto) || sedi(k.poznamka)) {
        var pocet = db.zakazky.filter(function (z) { return z.klient === k.id; }).length;
        var m = db.zaznamy.reduce(function (a, c) {
          var z = c.zakazka ? zakazka(c.zakazka) : null;
          return (z && z.klient === k.id) ? a + c.minuty : a;
        }, 0);
        out.push({ skupina: 'Clients', nadpis: k.jmeno,
                   pod: pocet + (pocet === 1 ? ' zakázka, ' : ' zakázky, ') + hodiny(m) + ' hodiny',
                   kam: 'klient', id: k.id });
      }
    });
    db.zapisy.forEach(function (w) {
      if (sedi(w.text) || sedi(w.prepis)) {
        out.push({ skupina: 'Capture', nadpis: w.text,
                   pod: 'z ' + w.zdroj + ', ' + pred(w.cas),
                   kam: 'hromadka', id: w.id });
      }
    });
    db.rozhodnuti.forEach(function (r) {
      if (sedi(r.co) || sedi(r.proc) || sedi(r.zavrzeno)) {
        out.push({ skupina: 'Rozhodnutí', nadpis: r.co,
                   pod: datum(r.datum), kam: 'rozhodnuti', id: r.id });
      }
    });
    db.nabidky.forEach(function (n) {
      if (sedi(jmenoKlienta(n.klient)) || sedi(n.stav)) {
        out.push({ skupina: 'Proposals', nadpis: jmenoKlienta(n.klient),
                   pod: n.stav + ', ' + cislo(n.cena) + ' Kč',
                   kam: 'nabidky', id: n.id });
      }
    });
    return out;
  }

  /** Zdraví zakázky. Odhad hodin proti skutečnosti a reálná hodinovka. */
  function zdravi(z) {
    var m = minutyZakazky(z.id);
    var h = m / 60;
    var odhad = z.odhad || 0;
    var realna = h > 0 && z.cenaTyp === 'pevná' ? Math.round(z.cena / h) : db.nastaveni.sazba;
    return {
      hodin: h,
      odhad: odhad,
      pretizeno: odhad > 0 && h > odhad,
      podil: odhad > 0 ? Math.min(1.4, h / odhad) : 0,
      sazba: realna,
      podSazbou: realna < db.nastaveni.sazba * 0.8
    };
  }

  /** Jak dlouho zakázka ležela ve které fázi. Po roce z toho vznikne číslo. */
  function historieFazi(z) {
    var h = (z.historie || []).slice().sort(function (a, b) {
      return zDne(a.kdy) - zDne(b.kdy);
    });
    return h.map(function (r, i) {
      var konec = h[i + 1] ? zDne(h[i + 1].kdy) : dnes();
      return {
        faze: FAZE[r.faze],
        kdy: r.kdy,
        dnu: Math.max(0, Math.round((konec - zDne(r.kdy)) / DEN))
      };
    });
  }

  // ============================================================
  // VÝHLED
  //
  // Předvídatelnost příjmů. Podle 05-vyzkum.md je to hlavní bolest
  // freelancerů (63,20 procenta), podle 08-cim-nahradit-cas.md
  // nejpodceněnější kus návrhu. Celé se to počítá z dat, která už
  // v appce leží, plus ze tří ručních polí v nastavení.
  //
  // Nic z toho nechodí na síť. Je to jediný modul bez výjimky ze zásad.
  // ============================================================

  /** Pravděpodobnost, že zakázka v dané fázi skončí doplacená.
      Výchozí čísla jsou slabá, jsou z blogů dodavatelů CRM. Jediné
      tvrdší je 34 procent u nabídek (Proposify, 742 137 nabídek),
      a i to platí pro jejich uživatele, ne pro české konzultanty.
      Proto se nahradí vlastní historií, jakmile jí bude dost. */
  var VAHY_VYCHOZI = [0.10, 0.25, 0.40, 1.00, 1.00, 1.00, 1.00, 1.00];

  /** Váhy fází, a poctivě.
      Naivní výpočet "kolik zakázek z fáze došlo do doplaceno" dává
      u poptávky přes sedmdesát procent, což je nesmysl. Je to výběrové
      zkreslení: poptávka, ze které nic nebylo, se jako zakázka nikdy
      nezaložila, takže v datech chybí. Počítat konverzi z toho, co
      přežilo, znamená lhát si do výhledu směrem nahoru, a to je ta
      nejhorší chyba, jakou tenhle modul může udělat.

      Poctivě se dá změřit jediná fáze: nabídka. U ní se odmítnutí
      zapisuje (nabidky[].stav a duvod), takže je vidět i to, co nevyšlo.
      Zbytek zůstává na výchozích vahách, dokud nebude co měřit. */
  function konverze() {
    var v = VAHY_VYCHOZI.map(function (vaha) {
      return { vaha: vaha, vlastni: false, vzorek: 0, duvod: 'prohrané poptávky se nezapisují' };
    });
    var odpovezene = db.nabidky.filter(function (n) {
      return n.stav === 'přijatá' || n.stav === 'odmítnutá';
    });
    if (odpovezene.length >= 5) {
      var prijate = odpovezene.filter(function (n) { return n.stav === 'přijatá'; }).length;
      v[2] = { vaha: prijate / odpovezene.length, vlastni: true,
               vzorek: odpovezene.length, duvod: '' };
    } else {
      v[2].duvod = 'zatím ' + odpovezene.length + ' z 5 odpovězených nabídek';
    }
    return v;
  }

  /** Skutečná doba do zaplacení, medián. Splatnost je slib, tohle je
      skutečnost, a rozdíl mezi nimi posouvá celý výhled. */
  function dobaDoZaplaceni() {
    var dny = db.platby.filter(function (p) { return p.zaplaceno && p.vystaveno; })
      .map(function (p) {
        return Math.round((zDne(p.zaplaceno) - zDne(p.vystaveno)) / DEN);
      }).sort(function (a, b) { return a - b; });
    if (!dny.length) return { dnu: 14, vzorek: 0 };
    return { dnu: dny[Math.floor(dny.length / 2)], vzorek: dny.length };
  }

  /** Kdy peníze opravdu přistanou. U vystavené faktury splatnost plus
      naměřené zpoždění, u nasmlouvané práce termín plus splatnost. */
  function ocekavanaPlatba(polozka) {
    var zpozdeni = Math.max(0, dobaDoZaplaceni().dnu - 14);
    if (polozka.splatnost) return posun(zDne(polozka.splatnost), zpozdeni);
    if (polozka.termin) return posun(zDne(polozka.termin), 14 + zpozdeni);
    return posun(dnes(), 60);
  }

  /** Co se očekává, po položkách, s vahou podle fáze. Jisté je to,
      co je vystavené nebo zálohované, zbytek je vážený. */
  function pipeline() {
    var v = konverze();
    var out = [];
    db.platby.forEach(function (p) {
      if (p.zaplaceno || !p.vystaveno) return;
      out.push({
        druh: 'faktura', id: p.id, nazev: 'Faktura ' + p.cislo,
        klient: jmenoKlienta((zakazka(p.zakazka) || {}).klient),
        castka: p.castka, vaha: 1, vazene: p.castka,
        kdy: ocekavanaPlatba(p), jiste: true
      });
    });
    db.zakazky.forEach(function (z) {
      if (z.faze >= 6) return;
      var zbyva = Math.max(0, z.cena - vystaveno(z.id));
      if (zbyva <= 0) return;
      var vaha = v[z.faze].vaha;
      out.push({
        druh: 'zakazka', id: z.id, nazev: z.cislo + ' ' + z.nazev,
        klient: jmenoKlienta(z.klient), faze: FAZE[z.faze],
        castka: zbyva, vaha: vaha, vazene: Math.round(zbyva * vaha),
        kdy: ocekavanaPlatba(z), jiste: z.faze >= 3
      });
    });
    // Paušály z péče. Jistý příjem, který se opakuje, tedy přesně to,
    // co výkyvy příjmů srovnává.
    db.zakazky.forEach(function (z) {
      if (z.faze !== 7 || !z.pausal) return;
      for (var m = 1; m <= 12; m++) {
        out.push({
          druh: 'pausal', id: z.id + '-' + m, nazev: 'Paušál ' + z.nazev,
          klient: jmenoKlienta(z.klient), castka: z.pausal, vaha: 1,
          vazene: z.pausal, kdy: posun(dnes(), m * 30), jiste: true
        });
      }
    });
    return out.sort(function (a, b) { return a.kdy - b.kdy; });
  }

  /** Kolik peněz za měsíc odteče. Provoz, osobní odběr a daň.
      Daň je pevná částka u paušálního režimu a procento u záloh,
      protože tvar odtoku je v obou případech jiný. */
  function odtok() {
    var n = db.nastaveni;
    var provoz = db.naklady.reduce(function (a, x) { return a + x.castka; }, 0);
    var dan = n.danovyRezim === 'pausalni'
      ? n.pausalniDan
      : Math.round(penize().zaplaceno * n.rezerva / 100);
    return {
      provoz: provoz,
      odber: n.osobniOdber,
      dan: dan,
      celkem: provoz + n.osobniOdber + dan
    };
  }

  /** Dvanáct měsíců dopředu. Runway se nepočítá jako hotovost dělená
      odtokem, protože příjem není nula. Počítá se simulací po měsících
      a runway je první měsíc, kdy zůstatek klesne pod nulu.

      Bez vyplněného zůstatku se runway nepočítá vůbec. Nula na účtu je
      výchozí hodnota, ne stav účtu, a simulace z ní vyrobí runway nula
      týdnů a díru hned v prvním měsíci, což je vymyšlený údaj. Proto
      runway, datum i díra zůstanou null a maZustatek řekne proč.
      Měsíce se vracejí i tak: příjem, odtok a to, kdy příjem odtok
      nepokryje, jsou známé i bez stavu účtu.

      Tělo simulace stojí zvlášť, protože ho volá i scenar() nad
      upravenou pipeline. Kdyby si scénáře počítaly runway vlastním
      vzorcem, měly by dvě obrazovky nad týmiž daty každá jiné číslo,
      a to je horší, než kdyby scénáře nebyly. Kdo mění pravidlo, mění
      ho tady, a mění ho tím oběma naráz. */
  function simulace(p, o, zustatek0) {
    var d0 = dnes();
    var mesice = [];
    var maZustatek = !!zustatek0;
    var zustatek = zustatek0 || 0;
    var runway = null;
    var prvniDira = null;
    var prusecik = null;

    for (var i = 0; i < 12; i++) {
      var m = new Date(d0.getFullYear(), d0.getMonth() + i, 1);
      var konec = new Date(d0.getFullYear(), d0.getMonth() + i + 1, 1);
      var jiste = 0, vazene = 0;
      p.forEach(function (x) {
        if (x.kdy < m || x.kdy >= konec) return;
        if (x.jiste) jiste += x.castka;
        else vazene += x.vazene;
      });
      var zacatek = zustatek;
      zustatek = zustatek + jiste + vazene - o.celkem;
      if (maZustatek && runway === null && zustatek < 0) {
        runway = i;
        prvniDira = { mesic: m, nazev: MESICE_1[m.getMonth()], chybi: Math.abs(zustatek) };
        // Den, kdy účet protne nulu. Uvnitř měsíce se změna rozloží
        // rovnoměrně, takže se den dá dopočítat trojčlenkou. Bez toho by
        // runway skákal po celých měsících a změna odtoku, třeba jiný
        // daňový režim, by se v něm neprojevila vůbec: pár tisíc měsíčně
        // hranici měsíce neposune, ale datum posune o dny.
        var pokles = zacatek - zustatek;
        var podil = pokles > 0 ? Math.max(0, zacatek) / pokles : 0;
        var vMesici = Math.round((konec - m) / DEN);
        prusecik = posun(m, Math.round(podil * vMesici));
        // Peníze nemůžou dojít včera. Když vyjde den za dneškem, je
        // runway nula a je to poctivá odpověď, ne chyba výpočtu.
        if (prusecik < d0) prusecik = d0;
      }
      mesice.push({
        mesic: m, nazev: MESICE_1[m.getMonth()], popisek: MESICE_3[m.getMonth()],
        jiste: jiste, vazene: vazene, prijem: jiste + vazene,
        odtok: o.celkem,
        // Simulovaný zůstatek je bez počátečního stavu účtu jen součet
        // rozdílů, ne peníze. Radši nic než číslo, které se dá vypsat.
        zustatek: maZustatek ? zustatek : null,
        podOdtokem: jiste + vazene < o.celkem
      });
    }

    // Runway v týdnech, počítaná ode dneška po den, kdy účet protne nulu.
    // Když do roka nedojdou, je odpověď "přes rok", ne vymyšlené číslo.
    var dnu = prusecik === null ? null : Math.max(0, Math.round((prusecik - d0) / DEN));
    var tydnu = dnu === null ? null : Math.round(dnu / 7);
    return {
      mesice: mesice,
      runwayMesicu: runway,
      runwayDnu: dnu,
      runwayTydnu: tydnu,
      doKdy: prusecik,
      prvniDira: prvniDira,
      maZustatek: maZustatek
    };
  }

  function vyhled() {
    var o = odtok();
    var p = pipeline();
    var s = simulace(p, o, db.nastaveni.zustatek);
    return {
      mesice: s.mesice,
      odtok: o,
      runwayMesicu: s.runwayMesicu,
      runwayDnu: s.runwayDnu,
      runwayTydnu: s.runwayTydnu,
      doKdy: s.doKdy,
      prvniDira: s.prvniDira,
      jisteCelkem: p.reduce(function (a, x) { return x.jiste ? a + x.castka : a; }, 0),
      vazeneCelkem: p.reduce(function (a, x) { return x.jiste ? a : a + x.vazene; }, 0),
      pipeline: p,
      dobaDoZaplaceni: dobaDoZaplaceni(),
      maZustatek: s.maZustatek
    };
  }

  /** První týden dopředu, na který není nasmlouvaná ani jedna hodina.
      Varuje dřív než sezónnost a nepotřebuje k tomu roky historie. */
  function prvniVolnyTyden() {
    var po = pondeli(dnes());
    for (var t = 0; t < 26; t++) {
      var od = posun(po, t * 7);
      var doKdy = posun(od, 7);
      var neco = db.zakazky.some(function (z) {
        if (z.faze >= 6 || !z.termin) return false;
        var kdy = zDne(z.termin);
        return kdy >= od && kdy < doKdy;
      });
      if (!neco && t > 0) return { tyden: t, od: od };
    }
    return null;
  }

  /** Kolik jistého příjmu chodí každý měsíc bez ohledu na nové zakázky. */
  function pausalniPrijem() {
    return db.zakazky.reduce(function (a, z) {
      return (z.faze === 7 && z.pausal) ? a + z.pausal : a;
    }, 0);
  }

  /** Zakázky v péči bez paušálu. Nejlevnější příležitost, kterou appka zná. */
  function peceBezPausalu() {
    return db.zakazky.filter(function (z) { return z.faze === 7 && !z.pausal; });
  }

  // ============================================================
  // SCÉNÁŘE
  //
  // Otázka "co to udělá s runwayí, když ...". Odpověď je runway před
  // a po. Nic se přitom neukládá: scénář je myšlenka, ne rozhodnutí,
  // a myšlenka nemá co dělat v datech.
  //
  // Počítá se simulace() nad upravenou kopií pipeline, tedy stejným
  // strojem jako Runway. Proto se odpovědi nemůžou rozejít ani po pěti
  // změnách pravidel, které si nikdo nepamatuje.
  //
  // Co se do čísla nevejde, drží varovani. Zakázka, která se do týdne
  // nevejde, zdražení u klienta, se kterým dělám roky, a paušál, který
  // zatím nikdo nepodepsal: runway o nich mlčí, a mlčení je tady lež,
  // protože se člověk rozhoduje podle toho čísla.
  // ============================================================

  /** Nová zakázka ze scénáře se rozloží na čtyři týdny. Je to plánovací
      jednotka, ne měření: appka neví, do kdy to klient chce. Ze stejného
      čísla plyne i termín, od kterého se počítá platba, takže obě půlky
      odpovědi, tedy kapacita i datum, stojí na jednom předpokladu.
      Dva různé předpoklady by se dřív nebo později rozešly. */
  var SCENAR_TYDNU = 4;

  /** Kolik hodin týdně teď opravdu padne na práci. Průměr ze čtyř
      uzavřených týdnů. Tenhle týden se do něj nepočítá, protože ještě
      neskončil a v pondělí ráno by z něj vyšla skoro nula. */
  function tydenniZatez() {
    var po = pondeli(dnes());
    var m = 0;
    for (var i = 1; i <= 4; i++) m += minutyTydne(posun(po, -7 * i));
    return m / 4 / 60;
  }

  function kopiePolozky(x) {
    var out = {};
    Object.keys(x).forEach(function (k) { out[k] = x[k]; });
    return out;
  }

  /** Datum ze scénáře. Dovnitř smí den jako řetězec i jako Date, protože
      obrazovka drží jedno a výpočty druhé. Do minulosti se nechodí:
      zakázka, kterou teprve vezmu, začíná dneska nebo později. */
  function odKdyScenare(x) {
    if (!x) return dnes();
    var d = typeof x === 'string' ? zDne(x) : x;
    if (!d || isNaN(d.getTime())) return dnes();
    return d < dnes() ? dnes() : d;
  }

  /** Klient ze scénáře. Obrazovka pošle id, člověk jméno a modul rovnou
      kartu, a všechny tři cesty musí najít totéž. Vrací se jen karta,
      která v datech opravdu je, jinak null: scénář nesmí počítat ztrátu
      klienta, o kterém appka nic neví, protože by mlčky vyšla nula. */
  function klientPodle(co) {
    if (!co) return null;
    var kdo = typeof co === 'object' ? (co.id || co.jmeno || '') : co;
    var k = klient(kdo);
    if (k) return k;
    var q = String(kdo).trim().toLowerCase();
    if (!q) return null;
    return db.klienti.filter(function (x) {
      return String(x.jmeno).toLowerCase() === q;
    })[0] || null;
  }

  /** Id zakázek jednoho klienta. Paušál se v pipeline rozpadá na dvanáct
      měsíčních plateb s id ve tvaru "z019-3", proto se porovnává i to,
      co je před spojovníkem. */
  function zakazkyKlienta(k) {
    var m = {};
    db.zakazky.forEach(function (z) { if (z.klient === k.id) m[z.id] = true; });
    return m;
  }

  /** Klienti, kterých se zdražení opravdu dotkne a nejsou to noví lidé.
      Hledá se mezi zakázkami před zálohou, protože přesně těm zdražení
      hýbe cenou. Vyjmenovat všechny klienty by bylo pohodlnější a bylo
      by to k ničemu: varování, které svítí u každého, se přestane číst.

      Dlouhá historie je dvě doplacené zakázky, nebo rok od první stopy.
      Obojí znamená vztah, který se zdražením dá rozbít, a to je právě to,
      co v runwayi vidět není. */
  function dotceniZdrazenim() {
    var kdo = {};
    db.zakazky.forEach(function (z) {
      if (z.faze >= 3 || Math.max(0, z.cena - vystaveno(z.id)) <= 0) return;
      kdo[z.klient] = true;
    });
    return db.klienti.filter(function (k) {
      if (!kdo[k.id]) return false;
      var doplacene = db.zakazky.filter(function (z) {
        return z.klient === k.id && z.faze >= 6;
      }).length;
      return doplacene >= 2 || (k.prvni && stariDnu(k.prvni) >= 365);
    });
  }

  function varuj(seznam, druh, text) { seznam.push({ druh: druh, text: text }); }

  /** Scénář. Vezme seznam změn a vrátí runway před a po, aniž by cokoli
      uložil. Změna je { co: ... } a umí pět druhů:

        { co: 'zakazka', cena, hodin, odKdy }   vezmu zakázku
        { co: 'sazba', procent }                zdražím
        { co: 'ztrataKlienta', klient }         ztratím klienta
        { co: 'pausal', castka }                sjednám paušál
        { co: 'volno', tydnu }                  vezmu si volno

      Prázdný seznam musí vrátit přesně to, co vrací vyhled(). Je to
      zkouška celého modulu: když se to rozejde, počítá se dvakrát
      totéž dvěma cestami a jedna z nich lže. */
  function scenar(zmeny) {
    var seznam = Array.isArray(zmeny) ? zmeny : (zmeny ? [zmeny] : []);
    var o = odtok();
    var zaklad = pipeline();
    var upravena = zaklad.map(kopiePolozky);
    var varovani = [];
    var hodinTyden = tydenniZatez();
    var zakazekNavic = 0;
    var tydnuVolna = 0;

    seznam.forEach(function (z) {
      if (!z || !z.co) return;

      // Vezmu zakázku. Je sjednaná, tedy jistá, ne vážená fází: kdo si
      // scénář kreslí, ptá se "co když ji vezmu", ne "co když se ozvou".
      if (z.co === 'zakazka') {
        // Záporná cena je překlep, ne scénář. Oříznout ji potichu na nulu
        // by ukázalo nulový dopad bez vysvětlení, což je horší než chyba:
        // člověk uvidí, že se nic nestalo, a bude hledat vinu v datech.
        if ((z.cena || 0) < 0) {
          varuj(varovani, 'zapornaCena', 'Zakázka za zápornou cenu není scénář, ' +
            'do čísla se nepromítla. Ztrátu peněz kreslí ztráta klienta, ne zakázka.');
          return;
        }
        var cena = Math.max(0, Math.round(z.cena || 0));
        var konec = posun(odKdyScenare(z.odKdy), SCENAR_TYDNU * 7);
        zakazekNavic++;
        upravena.push({
          druh: 'zakazka', id: 'scenar-z' + zakazekNavic,
          nazev: 'Zakázka ze scénáře', klient: '',
          castka: cena, vaha: 1, vazene: cena,
          kdy: ocekavanaPlatba({ termin: den(konec) }), jiste: true
        });
        hodinTyden += Math.max(0, z.hodin || 0) / SCENAR_TYDNU;
        return;
      }

      // Zdražím. Do podepsané ceny se zdražení nepropíše, ta platí dál,
      // takže se hýbe jen tím, co ještě není prodané, tedy poptávkami,
      // hovory a nabídkami. Násobit i rozdělanou stavbou by vyrobilo
      // peníze, na které nemám papír.
      if (z.co === 'sazba') {
        var k = 1 + (z.procent || 0) / 100;
        upravena.forEach(function (x) {
          if (x.druh !== 'zakazka' || x.jiste) return;
          x.castka = Math.round(x.castka * k);
          x.vazene = Math.round(x.vazene * k);
        });
        var dlouzi = dotceniZdrazenim();
        if (dlouzi.length) {
          varuj(varovani, 'historie', 'Zdražení se dotkne i klientů, se kterými dělám dlouho: ' +
            dlouzi.map(function (x) { return x.jmeno; }).join(', ') +
            '. Runway spočítá peníze, ne to, že jeden z nich odejde.');
        }
        return;
      }

      // Ztratím klienta. Vystavené faktury zůstávají: za odvedenou práci
      // se platí, i když klient odejde. Mizí budoucí práce a paušál,
      // tedy to, co by teprve přišlo.
      if (z.co === 'ztrataKlienta') {
        var kl = klientPodle(z.klient);
        if (!kl) {
          varuj(varovani, 'neznamy', 'Klienta ze scénáře neznám, do čísla se nepromítl.');
          return;
        }
        var moje = zakazkyKlienta(kl);
        upravena = upravena.filter(function (x) {
          if (x.druh === 'faktura') return true;
          var koren = String(x.id).split('-')[0];
          return !moje[x.id] && !moje[koren];
        });
        return;
      }

      // Sjednám paušál. Dvanáct měsíčních plateb po třiceti dnech, tedy
      // přesně tak, jak paušál z péče skládá pipeline(). Kdyby se to tady
      // počítalo po kalendářních měsících, vyšel by nad týmiž penězi jiný
      // graf než na Runway.
      if (z.co === 'pausal') {
        var castka = Math.max(0, Math.round(z.castka || 0));
        if (!castka) return;
        for (var m = 1; m <= 12; m++) {
          upravena.push({
            druh: 'pausal', id: 'scenar-pausal-' + m, nazev: 'Paušál ze scénáře',
            klient: '', castka: castka, vaha: 1, vazene: castka,
            kdy: posun(dnes(), m * 30), jiste: true
          });
        }
        varuj(varovani, 'smlouva', 'Paušál se do runway počítá jako jistý příjem. ' +
          'Dokud není podepsaný, je to slib, a slib se dá vypovědět mailem.');
        return;
      }

      // Vezmu si volno. Posunou se jen zakázky: vystavená faktura se
      // zaplatí, ať jsem kdekoli, a paušál běží ze smlouvy, ne z hodin.
      // Odtok se nezastaví, a to je celý smysl toho scénáře.
      if (z.co === 'volno') {
        var dnuVolna = Math.max(0, Math.round((z.tydnu || 0) * 7));
        tydnuVolna += Math.max(0, z.tydnu || 0);
        upravena.forEach(function (x) {
          if (x.druh !== 'zakazka') return;
          x.kdy = posun(x.kdy, dnuVolna);
        });
        return;
      }

      varuj(varovani, 'neznama', 'Změnu "' + z.co + '" neumím, do čísla se nepromítla.');
    });

    // Strop nula znamená, že se přetažený týden nehlídá (návod, bod 5).
    // Bez té podmínky by varování pálilo na každou zakázku navíc a psalo
    // "proti stropu 0 h", což není informace, ale porucha.
    if (zakazekNavic && db.nastaveni.tydenniStrop > 0 &&
        hodinTyden > db.nastaveni.tydenniStrop) {
      varuj(varovani, 'kapacita', 'Vychází ' + hodiny(hodinTyden * 60) +
        ' hodiny týdně proti stropu ' + db.nastaveni.tydenniStrop +
        ' h. Do týdne se to nevejde, takže se posune buď termín, nebo víkend.');
    }

    upravena.sort(function (a, b) { return a.kdy - b.kdy; });
    var pred = simulace(zaklad, o, db.nastaveni.zustatek);
    var po = simulace(upravena, o, db.nastaveni.zustatek);

    // Dopad se počítá na obzoru simulace, tedy za dvanáct měsíců, protože
    // přesně tam kouká runway. Posunutá platba se v něm projeví jedině
    // tehdy, když za obzor opravdu vyklouzne. Co se do roka vejde, to se
    // vejde, a tvrdit u toho ztrátu by byl vymyšlený údaj.
    function prijem(s) {
      return s.mesice.reduce(function (a, x) { return a + x.prijem; }, 0);
    }

    // Null znamená, že aspoň jedna z těch dvou runwayí je za obzorem.
    // Odečíst od "přes rok" cokoli by vyrobilo číslo, které nic neváží.
    var rozdil = (pred.runwayTydnu === null || po.runwayTydnu === null)
      ? null : po.runwayTydnu - pred.runwayTydnu;
    var dopad = Math.round(prijem(po) - prijem(pred));

    // Volno, které se v číslech neprojevilo, je nejnebezpečnější odpověď
    // celého modulu: vypadá jako povolení. Posunuté platby se totiž
    // můžou celé vejít před den, kdy účet protíná nulu, a pak se nestane
    // nic. Co za tu dobu nepřijde, tedy práce, kterou neseženu, protože
    // nejsem u telefonu, v datech není a odečíst se nedá.
    // Simulace kouká dvanáct měsíců dopředu. Volno delší než obzor se do
    // čísla celé nevejde a rozdíl se opře o strop, takže by výsledek tvrdil
    // mírnější dopad, než jaký by ve skutečnosti byl. Řekni to nahlas,
    // jinak je delší volno na displeji optimističtější než kratší.
    if (tydnuVolna > 52) {
      varuj(varovani, 'obzor', 'Volno přes rok je za obzorem simulace, ' +
        'ta počítá dvanáct měsíců. Rozdíl se opřel o strop a skutečný dopad ' +
        'je horší než tohle číslo.');
    }

    if (tydnuVolna && !rozdil && !dopad) {
      varuj(varovani, 'volno', 'Volno se v runwayi neprojevilo, posunuté platby zůstaly ' +
        'před dnem, kdy účet protíná nulu. Práce, která by za tu dobu přišla, ' +
        'v datech není, takže ji číslo neumí odečíst.');
    }

    return {
      pred: { tydnu: pred.runwayTydnu, datum: pred.doKdy },
      po: { tydnu: po.runwayTydnu, datum: po.doKdy },
      rozdilTydnu: rozdil,
      dopadKc: dopad,
      hodinTyden: Math.round(hodinTyden * 10) / 10,
      varovani: varovani,
      // Bez zůstatku na účtu runway neexistuje, ale dopad v korunách
      // a kapacita ano. Vrací se proto, co se spočítat dá, a duvod řekne,
      // co chybí. Vymyslet zbytek by bylo horší než nevrátit nic.
      duvod: pred.maZustatek ? ''
        : 'Bez zůstatku na účtu se runway nepočítá. Dopad v korunách platí i tak.'
    };
  }

  // ============================================================
  // TERMÍNOVNÍK POVINNOSTÍ
  //
  // Patnáct řádků ručně, nula infrastruktury. Podle
  // 08-cim-nahradit-cas.md jediná položka celé rešerše, která má datum,
  // dozorový orgán i fakturovatelný výstup. Není to feed, je to tabulka,
  // a proto se needituje ze sítě, ale tady v kódu.
  // ============================================================

  var POVINNOSTI = [
    { kdy: '2025-02-02', co: 'AI Act, článek 4: gramotnost v oblasti AI',
      koho: 'každý provozovatel systému AI, bez ohledu na velikost',
      dozor: 'ČTÚ', prodam: 'Školení AI gramotnosti pro celý tým, půldenní.' },
    { kdy: '2026-08-02', co: 'AI Act, článek 50: povinnost transparentnosti',
      koho: 'kdo nasazuje chatboty a generovaný obsah',
      dozor: 'ČTÚ', prodam: 'Audit označení výstupů a úprava chatbotů.' },
    { kdy: '2025-06-28', co: 'Přístupnost, zákon 424/2023 Sb. a EAA',
      koho: 'e-shopy a poskytovatelé služeb',
      dozor: 'ČOI', prodam: 'Audit přístupnosti webu a náprava.' },
    { kdy: '2025-11-01', co: 'NIS2, nový zákon o kybernetické bezpečnosti',
      koho: 'tisíce firem, které o tom neví',
      dozor: 'NÚKIB', prodam: 'Vstupní posouzení, jestli se jich to týká.' },
    { kdy: '2026-01-01', co: 'Novela zákona o účetnictví, 316/2025 Sb.',
      koho: 'účetní jednotky',
      dozor: '', prodam: 'Úprava napojení na účetní systém.' },
    { kdy: '2027-12-02', co: 'AI Act: vysoce rizikové systémy, první vlna',
      koho: 'provozovatele vysoce rizikových systémů',
      dozor: 'ČTÚ', prodam: 'Zatím nic, je to daleko. Neprodávej naléhavost, která není.' },
    { kdy: '2028-08-02', co: 'AI Act: vysoce rizikové systémy, druhá vlna',
      koho: 'tamtéž',
      dozor: 'ČTÚ', prodam: 'Zatím nic.' }
  ];

  /** Povinnosti seřazené podle toho, jak jsou naléhavé. Co už platí,
      je nahoře, protože z toho plyne práce teď. */
  function terminovnik() {
    var d0 = dnes();
    return POVINNOSTI.map(function (p) {
      var kdy = zDne(p.kdy);
      var dnu = Math.round((kdy - d0) / DEN);
      return {
        kdy: p.kdy, co: p.co, koho: p.koho, dozor: p.dozor, prodam: p.prodam,
        dnu: dnu,
        plati: dnu <= 0,
        blizi: dnu > 0 && dnu <= 180,
        stav: dnu <= 0 ? 'platí' : (dnu <= 180 ? 'blíží se' : 'daleko')
      };
    }).sort(function (a, b) {
      if (a.plati !== b.plati) return a.plati ? -1 : 1;
      return a.plati ? zDne(b.kdy) - zDne(a.kdy) : zDne(a.kdy) - zDne(b.kdy);
    });
  }

  // ============================================================
  // REVIZE
  //
  // Odpověď na otázku "proč je runway tak krátká". Dívá se dvanáct
  // měsíců zpátky a hledá vzorce, kterými utíkají peníze. Není to agent,
  // je to aritmetika nad daty, která appka už má, viz docs/09-agent.md.
  // Žádný model, žádná síť, běží offline jako všechno ostatní.
  //
  // Tři věci, na kterých celý modul stojí:
  //
  // 1. Čtyři druhy peněz se nesmí sčítat dohromady. Ztráta jsou peníze,
  //    které nedorazí, posun peníze, které dorazí později, riziko je
  //    expozice a příležitost je to, co není sjednané. Hlavní číslo
  //    obrazovky sčítá jen ztrátu. Kdyby sčítalo všechno, lže si člověk
  //    sám směrem nahoru, a to je přesně ta chyba, kterou má modul najít.
  //
  // 2. Nález, který svítí vždycky, není nález. Prahy jsou proto vysoko
  //    a na ukázkových datech se ze čtrnácti pravidel chytnou dvě.
  //    Mlčení je tady výsledek, ne chyba.
  //
  // 3. Revize nikdy nezvoní. Notifikace jsou tři (peníze po splatnosti,
  //    spadlá služba, slib do 24 h) a nález mezi ně nepatří. Dozví se
  //    o něm ten, kdo obrazovku otevře.
  // ============================================================

  /** Prahy mlčení z docs/10-smlouva-revize.md, na jednom místě.
      Když se hýbou, hýbou se tady, ne rozeseté po čtrnácti pravidlech.

      r5Dnu je 14, ne 21 jako ve smlouvě. Tabulka v 09-agent.md říká
      u R5 práh 21 dní a zároveň o stejném řádku tvrdí, že se na osivu
      chytá s nejstarší hodinou starou 18 dní. Obojí naráz platit nemůže.
      Vyhrálo 14 dní, což je obecná hranice kusového nálezu: dvacet jedna
      dní by umlčelo jediný nález, kvůli kterému se modul staví. */
  var PRAH = {
    kusovyDnu: 14,
    kusovaCastka: 10000,
    r5Dnu: 14,
    r5Castka: 5000,
    rocne: 3000,
    vzorek: 2,
    odlozNa: 90,
    odlozRust: 1.3,
    strop: 5
  };

  /** Medián, ne průměr. Jedna zakázka, která se vymkla trojnásobně,
      posune průměr tak, že se z výjimky stane vzorec. */
  function median(pole) {
    if (!pole || !pole.length) return null;
    var s = pole.slice().sort(function (a, b) { return a - b; });
    var i = Math.floor(s.length / 2);
    return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2;
  }

  /** Kolik dní je to zpátky. Záporné číslo znamená budoucnost. */
  function stariDnu(denS) {
    if (!denS) return 0;
    return Math.round((dnes() - zDne(denS)) / DEN);
  }

  function pracovniDen(d) {
    var w = d.getDay();
    return w !== 0 && w !== 6;
  }

  /** Kdy zakázka poprvé dosáhla téhle fáze nebo vyšší. Historie fáze
      přeskakuje, zakázka může jít rovnou z poptávky do zálohy, takže
      hledat přesné číslo fáze by u půlky zakázek nenašlo nic. */
  function kdyOdFaze(z, faze) {
    var h = (z.historie || []).slice().sort(function (a, b) {
      return zDne(a.kdy) - zDne(b.kdy);
    });
    for (var i = 0; i < h.length; i++) if (h[i].faze >= faze) return h[i].kdy;
    return '';
  }

  /** Minuty po zakázkách, jedním průchodem. minutyZakazky() volané na
      každou zakázku zvlášť znamená projít všechny záznamy tolikrát,
      kolik je zakázek. Revize se přepočítává při každém překreslení
      a po pár letech dat by to bylo znát na plynulosti. */
  function minutyPodleZakazek() {
    var mapa = {};
    db.zaznamy.forEach(function (c) {
      if (!c.zakazka) return;
      mapa[c.zakazka] = (mapa[c.zakazka] || 0) + c.minuty;
    });
    return mapa;
  }

  /** Doplacené zakázky za posledních dvanáct měsíců. Revize se dívá rok
      zpátky, takže zakázka z předloňska do vzorku nepatří: sazba i rozsah
      se za tu dobu pohnuly a starý průměr by pomlouval dnešní práci. */
  function hotoveZakazky() {
    return db.zakazky.filter(function (z) {
      if (z.faze < 6) return false;
      var kdy = kdyOdFaze(z, 6);
      return !!kdy && stariDnu(kdy) <= 365;
    });
  }

  /** Tvar nálezu je závazný, viz docs/10-smlouva-revize.md. Skládá se
      na jednom místě, aby se nedalo zapomenout na pole, které obrazovka
      čeká, a aby částka byla vždycky kladné celé číslo. */
  function slozNalez(o) {
    return {
      id: o.id,
      pravidlo: o.pravidlo,
      druh: o.druh,
      nadpis: o.nadpis,
      veta: o.veta,
      castka: Math.max(0, Math.round(o.castka || 0)),
      zaRok: Math.max(0, Math.round(o.zaRok || 0)),
      vzorek: o.vzorek || 0,
      kam: o.kam,
      co: o.co || null,
      akce: o.akce || null,
      odlozeno: null,
      rozpad: o.rozpad || []
    };
  }

  /** Seznam nese jen to, co je ve smlouvě. Rozpad se vydává až v nalez(id),
      protože seznam ho nekreslí a pět nálezů by ho vezlo zbytečně. */
  function bezRozpadu(n) {
    var k = {};
    Object.keys(n).forEach(function (x) { if (x !== 'rozpad') k[x] = n[x]; });
    return k;
  }

  function radek(text, hodnota) { return { text: text, hodnota: hodnota }; }

  function kc(n) { return cislo(n) + ' Kč'; }

  // ------------------------------------------------------------
  // PRAVIDLA R1 až R14. Podmínky a prahy jsou z tabulky v 09-agent.md.
  // Kde se podmínka rozešla se skutečnými daty, je to napsané u pravidla.
  // ------------------------------------------------------------

  /** R1, zakázka přeplavala cenu. Pevná cena, práce ve stavbě nebo po
      předání, a odpracované hodiny už cenu snědly.

      Práh 960 Kč/h z tabulky je 0,8 sazby, takže se počítá ze sazby,
      ne z konstanty. Kdo si zvedne hodinovku, má se dozvědět o zakázkách,
      které za ní zůstaly, a ne se dívat na číslo z loňska. Stejnou
      hranici používá zdravi(), aby detail zakázky a Revize neříkaly
      každý něco jiného. */
  function r1() {
    var sazba = db.nastaveni.sazba;
    var out = [];
    db.zakazky.forEach(function (z) {
      if (z.cenaTyp !== 'pevná' || !z.cena) return;
      if (z.faze < 4 || z.faze > 5) return;
      var h = minutyZakazky(z.id) / 60;
      if (h < 8) return;
      var realna = z.cena / h;
      if (realna >= sazba * 0.8) return;
      var castka = h * sazba - z.cena;
      var lezi = stariDnu(kdyOdFaze(z, 4));
      if (lezi < PRAH.kusovyDnu || castka < PRAH.kusovaCastka) return;
      out.push(slozNalez({
        id: 'R1-' + z.id, pravidlo: 'R1', druh: 'ztráta',
        nadpis: 'Zakázka přeplavala cenu',
        veta: jmenoKlienta(z.klient) + ', ' + hodiny(h * 60) + ' hodiny za ' +
              kc(z.cena) + ', tedy ' + kc(realna) + ' na hodinu',
        castka: castka, kam: 'zakazka', co: z.id,
        rozpad: [
          radek('Odpracováno', hodiny(h * 60) + ' h'),
          radek('Sjednaná cena', kc(z.cena)),
          radek('Skutečná hodinovka', kc(realna)),
          radek('Sazba', kc(sazba)),
          radek('Práce nad cenou', kc(castka))
        ]
      }));
    });
    return out;
  }

  /** R2, typ práce vydělává míň než hodinovka. Medián skutečné hodinovky
      podle typu, nejmíň tři doplacené zakázky.

      Hodinovka se měří jen na pevné ceně. U hodinové zakázky je skutečná
      hodinovka rovna sazbě z definice, takže by se do vzorku přidávaly
      samé jedničky a medián by se rozředil.

      Vypíše se jen nejhorší typ, i když jich pod sazbou leží víc. Kdo si
      zvedne sazbu, spadne pod ni naráz se všemi typy, a tři řádky
      s toutéž větou by snědly celý seznam pěti nálezů. Když jsou pod
      sazbou všechny typy, není to o typu práce, je to o sazbě, a to je
      jiná věta. Kolik typů je pod ní, se řekne ve větě. */
  function r2() {
    var sazba = db.nastaveni.sazba;
    var min = minutyPodleZakazek();
    var podleTypu = {};
    hotoveZakazky().forEach(function (z) {
      if (z.cenaTyp !== 'pevná' || !z.cena) return;
      var h = (min[z.id] || 0) / 60;
      if (h <= 0) return;
      var t = z.typ || 'Bez typu';
      if (!podleTypu[t]) podleTypu[t] = [];
      podleTypu[t].push({ z: z, h: h, sazba: z.cena / h });
    });
    var pod = [];
    Object.keys(podleTypu).forEach(function (t) {
      var v = podleTypu[t];
      if (v.length < 3 || v.length < PRAH.vzorek) return;
      var m = median(v.map(function (x) { return x.sazba; }));
      if (m >= sazba * 0.85) return;
      pod.push({ typ: t, v: v, m: m });
    });
    if (!pod.length) return [];
    pod.sort(function (a, b) { return a.m - b.m; });
    var nej = pod[0];
    var hodinCelkem = nej.v.reduce(function (a, x) { return a + x.h; }, 0);
    var castka = (sazba - nej.m) * hodinCelkem;
    var dalsi = pod.length - 1;
    return [slozNalez({
      id: 'R2-' + nej.typ, pravidlo: 'R2', druh: 'ztráta',
      nadpis: 'Typ práce vydělává míň',
      veta: nej.typ + ', medián ' + kc(nej.m) + ' na hodinu z ' + nej.v.length + ' zakázek' +
            (dalsi ? ', pod sazbou ' + (dalsi === 1 ? 'je i další typ' : 'jsou i další ' + dalsi + ' typy') : ''),
      castka: castka, zaRok: castka, vzorek: nej.v.length,
      kam: 'zakazky',
      rozpad: nej.v.map(function (x) {
        return radek(x.z.cislo + ' ' + x.z.nazev, kc(x.sazba) + ' / h');
      }).concat([
        radek('Medián', kc(nej.m) + ' / h'),
        radek('Sazba', kc(sazba) + ' / h'),
        radek('Hodin za rok', hodiny(hodinCelkem * 60) + ' h')
      ])
    })];
  }

  /** R3, odhad se soustavně podstřeluje. Medián poměru hodin k odhadu
      přes doplacené zakázky, nejmíň pět.

      Peníze se počítají jen z pevných cen. U hodinovky se přesčas
      vyfakturuje, takže špatný odhad tam bolí v kalendáři, ne v penězích,
      a připočítat ho by znamenalo tvrdit ztrátu, která nenastala. */
  function r3() {
    var sazba = db.nastaveni.sazba;
    var min = minutyPodleZakazek();
    var v = [];
    hotoveZakazky().forEach(function (z) {
      var h = (min[z.id] || 0) / 60;
      if (!z.odhad || h <= 0) return;
      v.push({ z: z, h: h, koef: h / z.odhad });
    });
    if (v.length < 5 || v.length < PRAH.vzorek) return [];
    var m = median(v.map(function (x) { return x.koef; }));
    if (m < 1.15) return [];
    var castka = v.reduce(function (a, x) {
      if (x.z.cenaTyp !== 'pevná') return a;
      return a + Math.max(0, x.h - x.z.odhad) * sazba;
    }, 0);
    return [slozNalez({
      id: 'R3', pravidlo: 'R3', druh: 'ztráta',
      nadpis: 'Odhad se podstřeluje',
      veta: 'Medián ' + (Math.round(m * 100) / 100).toFixed(2).replace('.', ',') +
            ' odhadu z ' + v.length + ' zakázek',
      castka: castka, zaRok: castka, vzorek: v.length,
      kam: 'zakazky',
      rozpad: v.map(function (x) {
        return radek(x.z.cislo + ' ' + x.z.nazev,
                     hodiny(x.h * 60) + ' h proti ' + x.z.odhad + ' h');
      })
    })];
  }

  /** R4, klient platí pozdě. Medián zpoždění proti splatnosti, nejmíň
      tři zaplacené faktury za rok.

      Částka je to, co u toho klienta právě teď visí vystavené
      a nezaplacené. Když nevisí nic, není co posouvat a nález mlčí:
      medián zpoždění sám o sobě není peníze, je to vlastnost. */
  function r4() {
    var out = [];
    db.klienti.forEach(function (k) {
      var zpozdeni = [];
      var visi = 0;
      db.platby.forEach(function (p) {
        var z = zakazka(p.zakazka);
        if (!z || z.klient !== k.id || !p.vystaveno) return;
        if (!p.zaplaceno) { visi += p.castka; return; }
        if (!p.splatnost || stariDnu(p.zaplaceno) > 365) return;
        zpozdeni.push(Math.round((zDne(p.zaplaceno) - zDne(p.splatnost)) / DEN));
      });
      if (zpozdeni.length < 3 || zpozdeni.length < PRAH.vzorek) return;
      var m = median(zpozdeni);
      if (m < 7 || visi <= 0) return;
      out.push(slozNalez({
        id: 'R4-' + k.id, pravidlo: 'R4', druh: 'posun',
        nadpis: 'Klient platí pozdě',
        veta: k.jmeno + ', medián ' + dnu(Math.round(m)) + ' po splatnosti, visí ' + kc(visi),
        castka: visi, vzorek: zpozdeni.length,
        kam: 'klient', co: k.id,
        rozpad: [
          radek('Zaplacených faktur', String(zpozdeni.length)),
          radek('Medián zpoždění', dnu(Math.round(m))),
          radek('Nejhorší', dnu(Math.max.apply(null, zpozdeni))),
          radek('Visí teď', kc(visi))
        ]
      }));
    });
    return out;
  }

  /** R5, hotová práce leží nevyfakturovaná. Jediné pravidlo s vlastním,
      nižším prahem: 5 000 Kč místo deseti, protože vystavit podklad je
      práce na dvě minuty a čekat s ní na desetitisíc je zbytečné.

      Stáří se u hodinovky měří od nejstarší nevyfakturované hodiny,
      u pevné ceny ode dne předání. U pevné ceny se hodiny nefakturují,
      fakturuje se předání, takže stáří hodiny by tam neříkalo nic. */
  function r5() {
    var out = [];
    db.zakazky.forEach(function (z) {
      var castka = kFakturaci(z);
      if (castka < PRAH.r5Castka) return;
      var hodinova = z.cenaTyp === 'hodinová';
      var lezi = stariKFakturaci(z);
      if (lezi < PRAH.r5Dnu) return;
      var m = nevyfakturovaneMinuty(z.id);
      out.push(slozNalez({
        id: 'R5-' + z.id, pravidlo: 'R5', druh: 'posun',
        nadpis: 'Nevyfakturovaná práce',
        veta: jmenoKlienta(z.klient) + ', ' + (hodinova
              ? 'nejstarší hodina leží ' + dnu(lezi)
              : 'předáno před ' + dnu(lezi)),
        castka: castka, kam: 'zakazka', co: z.id,
        akce: { text: 'Vystavit podklad', kam: 'faktura', co: z.id },
        rozpad: [
          radek('Zakázka', z.cislo + ' ' + z.nazev),
          radek(hodinova ? 'Nevyfakturováno' : 'Zbývá vystavit',
                hodinova ? hodiny(m) + ' h' : kc(castka)),
          radek('Sazba', kc(db.nastaveni.sazba)),
          radek('Leží', dnu(lezi))
        ]
      }));
    });
    return out;
  }

  /** Jak dlouho hotová práce leží. */
  function stariKFakturaci(z) {
    if (z.cenaTyp === 'pevná') {
      var predano = kdyOdFaze(z, FAZE_PREDANO);
      return predano ? stariDnu(predano) : 0;
    }
    var nej = null;
    db.zaznamy.forEach(function (c) {
      if (c.zakazka !== z.id || !c.fakturovatelne || c.fakturovano) return;
      var kdy = zDne(c.den);
      if (nej === null || kdy < nej) nej = kdy;
    });
    return nej === null ? 0 : Math.round((dnes() - nej) / DEN);
  }

  /** R6, nabídka leží a nafukuje výhled. Tohle pravidlo se sem
      přestěhovalo z hori(): appka smí zazvonit ze tří důvodů a ležící
      nabídka mezi ně nepatří, protože se nepozná za den, ale za týdny.

      Práh je tady 21 dní, tedy přísnější než obecných 14 u kusového
      nálezu. Tři týdny ticha jsou teprve ticho, sedm dní je normální
      lhůta na odpověď a nabídky by svítily pořád. */
  function r6() {
    var out = [];
    db.nabidky.forEach(function (n) {
      if (n.stav !== 'odeslaná' || !n.odeslano || n.odpoved) return;
      var lezi = stariDnu(n.odeslano);
      if (lezi < 21 || n.cena < PRAH.kusovaCastka) return;
      out.push(slozNalez({
        id: 'R6-' + n.id, pravidlo: 'R6', druh: 'posun',
        nadpis: 'Nabídka leží bez odpovědi',
        veta: jmenoKlienta(n.klient) + ', odesláno před ' + dnu(lezi),
        castka: n.cena, kam: 'nabidky', co: n.id,
        rozpad: [
          radek('Klient', jmenoKlienta(n.klient)),
          radek('Nabídka', kc(n.cena)),
          radek('Odesláno', datum(n.odeslano)),
          radek('Bez odpovědi', dnu(lezi))
        ]
      }));
    });
    return out;
  }

  /** R7, fáze, ve které zakázky umírají. Medián pobytu ve fázi, počítají
      se jen ukončené pobyty: ten současný pořád roste a zkreslil by
      každou fázi, ve které něco zrovna leží.

      Tabulka má jako práh jen n >= 5. To práh není, na osivu vychází
      šestnáct a třináct pobytů a pravidlo by svítilo vždycky. Přidané
      podmínky jsou dvě: nejpomalejší fáze musí být aspoň dvojnásobek
      mediánu ostatních fází (jinak je to rovnoměrné a není co vytknout)
      a musí v ní právě teď ležet peníze, jinak není co dělat. */
  function r7() {
    var pobyty = {};
    db.zakazky.forEach(function (z) {
      var h = (z.historie || []).slice().sort(function (a, b) {
        return zDne(a.kdy) - zDne(b.kdy);
      });
      for (var i = 0; i < h.length - 1; i++) {
        var konec = zDne(h[i + 1].kdy);
        if (Math.round((dnes() - konec) / DEN) > 365) continue;
        var d = Math.round((konec - zDne(h[i].kdy)) / DEN);
        if (d < 0) continue;
        if (!pobyty[h[i].faze]) pobyty[h[i].faze] = [];
        pobyty[h[i].faze].push(d);
      }
    });
    var mediany = [];
    Object.keys(pobyty).forEach(function (f) {
      if (pobyty[f].length < 5) return;
      mediany.push({ faze: +f, m: median(pobyty[f]), n: pobyty[f].length });
    });
    if (mediany.length < 2) return [];
    mediany.sort(function (a, b) { return b.m - a.m; });
    var nej = mediany[0];
    var ostatni = median(mediany.slice(1).map(function (x) { return x.m; }));
    if (nej.m < 21 || nej.m < ostatni * 2) return [];
    var visi = 0, kusu = 0;
    db.zakazky.forEach(function (z) {
      if (z.faze !== nej.faze || z.faze >= 6) return;
      visi += Math.max(0, z.cena - vystaveno(z.id));
      kusu++;
    });
    if (visi <= 0) return [];
    return [slozNalez({
      id: 'R7-f' + nej.faze, pravidlo: 'R7', druh: 'riziko',
      nadpis: 'Fáze, ve které se stojí',
      veta: FAZE[nej.faze] + ', medián ' + dnu(Math.round(nej.m)) + ', teď v ní leží ' + kc(visi),
      castka: visi, vzorek: nej.n, kam: 'zakazky',
      rozpad: [
        radek('Fáze', FAZE[nej.faze]),
        radek('Medián pobytu', dnu(Math.round(nej.m))),
        radek('Ostatní fáze', dnu(Math.round(ostatni))),
        radek('Ukončených pobytů', String(nej.n)),
        radek('Leží tam', kusu + (kusu === 1 ? ' zakázka' : ' zakázky'))
      ]
    })];
  }

  /** R8, péče bez paušálu. Hodiny odvedené po doplacení jsou práce
      zadarmo: cena je vyčerpaná, paušál sjednaný není, a přesto se dělá.

      Tabulka má u prahu 120 000 Kč/rok. To je odhad příležitosti ze dvou
      paušálů po pěti tisících, ne podmínka nálezu, a jako podmínka by
      nedávala smysl: dokud se hodiny nezapíšou, není z čeho ji spočítat.
      Nález se proto opírá o skutečné hodiny po doplacení. Bez toho by
      svítil u každé zakázky v péči, i u té, která nic nestojí. */
  function r8() {
    var sazba = db.nastaveni.sazba;
    var rok = posun(dnes(), -365);
    var out = [];
    peceBezPausalu().forEach(function (z) {
      var odKdy = kdyOdFaze(z, 6);
      if (!odKdy) return;
      var od = zDne(odKdy);
      if (od < rok) od = rok;
      var m = 0;
      db.zaznamy.forEach(function (c) {
        if (c.zakazka !== z.id || c.fakturovano) return;
        if (zDne(c.den) < od) return;
        m += c.minuty;
      });
      if (m <= 0) return;
      var castka = m / 60 * sazba;
      out.push(slozNalez({
        id: 'R8-' + z.id, pravidlo: 'R8', druh: 'příležitost',
        nadpis: 'Péče bez paušálu',
        veta: jmenoKlienta(z.klient) + ', ' + hodiny(m) + ' hodiny po doplacení zadarmo',
        castka: castka, zaRok: castka,
        kam: 'zakazka', co: z.id,
        rozpad: [
          radek('Zakázka', z.cislo + ' ' + z.nazev),
          radek('V péči od', datum(odKdy)),
          radek('Hodin po doplacení', hodiny(m) + ' h'),
          radek('V sazbě', kc(castka)),
          radek('Paušál', 'není sjednaný')
        ]
      }));
    });
    return out;
  }

  /** R9, díry v zápisu času. Okno je posledních 28 dní bez dneška:
      dnešek se ještě dá dopsat, tak z něj díra být nemá.

      Odhad hodin za chybějící den je polovina mediánu zapsaného dne.
      Celý medián by tvrdil, že každý den bez zápisu byl plný pracovní
      den, a to je přesně to lhaní směrem nahoru, které má tenhle modul
      odhalovat. Polovina je odhad, ale odhad na správnou stranu.

      zaRok zůstává nula, i když je R9 vzorcové pravidlo. Vynásobit
      dvacet osm dní třinácti znamená tvrdit, že se stejně mizerně bude
      zapisovat celý rok. To není měření, to je předpověď. */
  function r9() {
    var sazba = db.nastaveni.sazba;
    // Jeden průchod záznamy místo jednoho na každý z dvaceti osmi dnů.
    var podleDne = {};
    db.zaznamy.forEach(function (c) {
      if (!podleDne[c.den]) podleDne[c.den] = 0;
      if (c.fakturovatelne) podleDne[c.den] += c.minuty;
    });
    var pracovnich = 0, chybi = 0;
    var minutyDnu = [];
    for (var i = 28; i >= 1; i--) {
      var d = posun(dnes(), -i);
      if (!pracovniDen(d)) continue;
      pracovnich++;
      var m = podleDne[den(d)];
      // Den, ve kterém je jen režie, je zapsaný den s nulou fakturovatelných
      // minut. Do mediánu patří, protože tak vypadá skutečnost.
      if (m === undefined) chybi++;
      else minutyDnu.push(m);
    }
    if (chybi < 3 || chybi < PRAH.vzorek || !minutyDnu.length) return [];
    var typicky = median(minutyDnu) / 2;
    var castka = chybi * typicky / 60 * sazba;
    return [slozNalez({
      id: 'R9', pravidlo: 'R9', druh: 'ztráta',
      nadpis: 'Díry v zápisu času',
      veta: chybi + ' pracovních dnů z ' + pracovnich + ' bez zápisu',
      castka: castka, vzorek: pracovnich, kam: 'vykaz',
      rozpad: [
        radek('Pracovních dnů', String(pracovnich)),
        radek('Bez zápisu', String(chybi)),
        radek('Medián zapsaného dne', hodiny(median(minutyDnu)) + ' h'),
        radek('Počítáno za den', hodiny(typicky) + ' h'),
        radek('V sazbě', kc(castka))
      ]
    })];
  }

  /** R10, hodiny označené jako neplacené.

      Tabulka počítá všechny hodiny s fakturovatelne === false. Tak by
      pravidlo svítilo každému, kdo si píše režii: na osivu jsou to jen
      maily a papíry, tedy provoz, ne ztráta. Počítají se proto jen
      hodiny přiřazené k zakázce a označené jako neplacené, tedy práce
      pro konkrétního klienta, kterou někdo vědomě nedal na fakturu. */
  function r10() {
    var sazba = db.nastaveni.sazba;
    var m = 0, kusu = 0;
    db.zaznamy.forEach(function (c) {
      if (!c.zakazka || c.fakturovatelne !== false) return;
      var star = stariDnu(c.den);
      if (star < 0 || star > 365) return;
      m += c.minuty;
      kusu++;
    });
    var h = m / 60;
    if (h < 4) return [];
    var castka = h * sazba;
    return [slozNalez({
      id: 'R10', pravidlo: 'R10', druh: 'ztráta',
      nadpis: 'Hodiny na zakázce zdarma',
      veta: hodiny(m) + ' hodiny na zakázkách označených jako neplacené',
      castka: castka, zaRok: castka, kam: 'vykaz',
      rozpad: [
        radek('Záznamů', String(kusu)),
        radek('Hodin za rok', hodiny(m) + ' h'),
        radek('Sazba', kc(sazba)),
        radek('V sazbě', kc(castka))
      ]
    })];
  }

  /** R11, přeskočená záloha. Pevná cena od 30 000 Kč, práce běží
      a nedorazila ani koruna.

      Expozice není celá cena, ale to, co je z ní už odpracované. Kdo
      nezaplatil zálohu, může odejít, a odchází s hotovou prací, ne s tou
      budoucí. Riziko proto roste s hodinami, ne se sjednanou cenou. */
  function r11() {
    var out = [];
    db.zakazky.forEach(function (z) {
      if (z.cenaTyp !== 'pevná' || z.cena < 30000) return;
      if (z.faze < 4 || z.faze > 5) return;
      if (z.zaloha > 0 || vystaveno(z.id) > 0) return;
      var expozice = rozpracovano(z);
      var lezi = stariDnu(kdyOdFaze(z, 4));
      if (lezi < PRAH.kusovyDnu || expozice < PRAH.kusovaCastka) return;
      out.push(slozNalez({
        id: 'R11-' + z.id, pravidlo: 'R11', druh: 'riziko',
        nadpis: 'Práce bez zálohy',
        veta: jmenoKlienta(z.klient) + ', ' + kc(z.cena) + ' bez jediné vystavené faktury',
        castka: expozice, kam: 'zakazka', co: z.id,
        rozpad: [
          radek('Zakázka', z.cislo + ' ' + z.nazev),
          radek('Sjednaná cena', kc(z.cena)),
          radek('Zaplaceno', kc(0)),
          radek('Odpracováno', hodiny(minutyZakazky(z.id)) + ' h'),
          radek('V sázce', kc(expozice))
        ]
      }));
    });
    return out;
  }

  /** R12, klient se odmlčel. Poslední stopa u klienta, který už někdy
      zaplatil, tedy u toho, o kterém je jisté, že koupit umí.

      Klient s rozdělanou zakázkou se neodmlčel, ten se dělá, takže
      z výběru vypadává. Částka je průměrná doplacená zakázka, protože
      to je velikost objednávky, která nepřišla. */
  function r12() {
    var out = [];
    db.klienti.forEach(function (k) {
      var doplacene = db.zakazky.filter(function (z) {
        return z.klient === k.id && z.faze >= 6 && z.cena > 0;
      });
      if (!doplacene.length) return;
      var maZive = db.zakazky.some(function (z) {
        return z.klient === k.id && z.faze < 6;
      });
      if (maZive) return;
      var stopa = posledniStopa(k);
      if (stopa === null || stopa < 120) return;
      var castka = doplacene.reduce(function (a, z) { return a + z.cena; }, 0) / doplacene.length;
      out.push(slozNalez({
        id: 'R12-' + k.id, pravidlo: 'R12', druh: 'příležitost',
        nadpis: 'Klient se odmlčel',
        veta: k.jmeno + ', poslední stopa před ' + dnu(stopa),
        castka: castka, kam: 'klient', co: k.id,
        rozpad: [
          radek('Klient', k.jmeno),
          radek('Doplacených zakázek', String(doplacene.length)),
          radek('Průměrná zakázka', kc(castka)),
          radek('Ticho', dnu(stopa))
        ]
      }));
    });
    return out;
  }

  /** Kolik dní je od poslední stopy klienta. Stopa je cokoli, co se dá
      datovat: hodina, faktura, posun fáze, nabídka, slib. Kdyby se
      koukalo jen na zakázky, vypadal by jako mrtvý i klient, se kterým
      se včera telefonovalo a je z toho zápis. */
  function posledniStopa(k) {
    var nej = null;
    function stopa(s) {
      if (!s) return;
      var d = zDne(s);
      if (isNaN(d)) return;
      if (nej === null || d > nej) nej = d;
    }
    stopa(k.prvni);
    var mojeZakazky = {};
    db.zakazky.forEach(function (z) {
      if (z.klient !== k.id) return;
      mojeZakazky[z.id] = true;
      (z.historie || []).forEach(function (r) { stopa(r.kdy); });
    });
    db.zaznamy.forEach(function (c) { if (mojeZakazky[c.zakazka]) stopa(c.den); });
    db.platby.forEach(function (p) {
      if (!mojeZakazky[p.zakazka]) return;
      stopa(p.vystaveno);
      stopa(p.zaplaceno);
    });
    db.nabidky.forEach(function (n) {
      if (n.klient !== k.id) return;
      stopa(n.odeslano);
      stopa(n.odpoved);
    });
    db.sliby.forEach(function (s) { if (s.komu === k.id) stopa(s.termin); });
    return nej === null ? null : Math.max(0, Math.round((dnes() - nej) / DEN));
  }

  /** R13, sleva proti vlastnímu ceníku. Porovnává se s nastaveni.cenik,
      tedy s cenami "od" z dsak.tech, ne s ceníkem na obrazovce Nabídka.
      Ty dvě sady se liší a ten rozdíl je sám o sobě nález, ale spodní
      hranice je ta z webu: pod ni se slíbilo nechodit. */
  function r13() {
    var cenik = (db.nastaveni && db.nastaveni.cenik) || {};
    var polozky = [], suma = 0;
    db.zakazky.forEach(function (z) {
      if (z.cenaTyp !== 'pevná' || !z.cena) return;
      var od = cenik[z.typ];
      if (!od) return;
      var zacatek = (z.historie && z.historie.length) ? z.historie[0].kdy : '';
      if (!zacatek || stariDnu(zacatek) > 365) return;
      if (z.cena >= od) return;
      polozky.push(radek(z.cislo + ' ' + z.nazev,
                         kc(z.cena) + ' proti ' + kc(od)));
      suma += od - z.cena;
    });
    if (!polozky.length) return [];
    return [slozNalez({
      id: 'R13', pravidlo: 'R13', druh: 'ztráta',
      nadpis: 'Sleva proti vlastnímu ceníku',
      veta: polozky.length + (polozky.length === 1 ? ' zakázka' : ' zakázky') +
            ' pod cenou "od" za posledních dvanáct měsíců',
      castka: suma, zaRok: suma, kam: 'zakazky',
      rozpad: polozky.concat([radek('Rozdíl celkem', kc(suma))])
    })];
  }

  /** R14, trajektorie limitu DPH. Obrat za kalendářní rok vydělený
      uplynulou částí roku. Hlídá se od 80 procent limitu, aby zbyl čas
      s tím něco udělat, ne aby se to oznámilo po překročení.

      V lednu a v únoru se nepočítá nic. Dělit obrat pěti procenty roku
      znamená, že jedna zaplacená faktura vyrobí trajektorii přes limit
      a nález by se ozval každý leden.

      Částka je 21 procent projektovaného obratu, tedy co plátcovství
      stojí za rok, když se ceny nezvednou. Kolik zbývá do limitu, je
      ve větě, protože to je číslo, podle kterého se rozhoduje. */
  function r14() {
    var o = obratRok();
    var d0 = dnes();
    var zacatek = new Date(d0.getFullYear(), 0, 1);
    var konec = new Date(d0.getFullYear() + 1, 0, 1);
    var uplynulo = (d0 - zacatek) / (konec - zacatek);
    if (uplynulo < 0.15 || !o.obrat) return [];
    var projekce = o.obrat / uplynulo;
    if (projekce < o.limit * 0.8) return [];
    var castka = projekce * 0.21;
    return [slozNalez({
      id: 'R14', pravidlo: 'R14', druh: 'riziko',
      nadpis: 'Trajektorie limitu DPH',
      veta: 'Tempem letoška ' + kc(projekce) + ', do limitu zbývá ' + kc(o.zbyva),
      castka: castka, kam: 'kasa-rok',
      rozpad: [
        radek('Obrat ' + o.rok, kc(o.obrat)),
        radek('Uplynulo roku', Math.round(uplynulo * 100) + ' %'),
        radek('Trajektorie', kc(projekce)),
        radek('Limit', kc(o.limit)),
        radek('DPH z trajektorie', kc(castka))
      ]
    })];
  }

  // ------------------------------------------------------------
  // ROZHRANÍ REVIZE
  // ------------------------------------------------------------

  var PRAVIDLA = [r1, r2, r3, r4, r5, r6, r7, r8, r9, r10, r11, r12, r13, r14];

  var DRUH_KLIC = {
    'ztráta': 'ztrata', 'posun': 'posun',
    'riziko': 'riziko', 'příležitost': 'prilezitost'
  };

  /** Všechny nálezy, které prošly vlastními prahy pravidel, ještě před
      odložením a před stropem pěti řádků. Vnitřní věc, obrazovka sahá
      na nalezy() a nalez(). */
  function vsechnyNalezy() {
    var odlozene = (db && db.odlozeneNalezy) || {};
    var out = [];
    PRAVIDLA.forEach(function (p) {
      var n;
      // Jedno pravidlo, které spadne na neúplných datech, nesmí shodit
      // celou obrazovku. Revize je pohled, ne účetnictví: radši o nález
      // míň než prázdná Revize a s ní i Výhled, který si o souhrn říká.
      try { n = p() || []; } catch (e) { n = []; }
      n.forEach(function (x) { if (x) out.push(x); });
    });
    return out.filter(function (n) {
      // Nic pod 3 000 Kč ročně se nezobrazí vůbec. U vzorcových nálezů
      // rozhoduje roční číslo, u kusových částka sama.
      return (n.zaRok || n.castka) >= PRAH.rocne;
    }).map(function (n) {
      var o = odlozene[n.id];
      if (o) n.odlozeno = o.kdy;
      return n;
    }).sort(function (a, b) { return b.castka - a.castka; });
  }

  /** Nálezy po filtrech a prazích, sestupně podle částky, nejvýš pět.
      Šestý řádek by neznamenal, že je potřeba delší seznam, ale že jsou
      špatně prahy. */
  function nalezy() {
    var odlozene = (db && db.odlozeneNalezy) || {};
    return vsechnyNalezy().filter(function (n) {
      if (!n.odlozeno) return true;
      var o = odlozene[n.id] || {};
      // Odložený nález mlčí 90 dní. Vrátí se dřív jedině tehdy, když
      // částka vyroste o 30 procent: to už není ten nález, který se
      // odkládal, to je nový.
      if (stariDnu(n.odlozeno) >= PRAH.odlozNa) return true;
      var prah = (o.castka || 0) * PRAH.odlozRust;
      return prah > 0 && n.castka >= prah;
    }).slice(0, PRAH.strop).map(bezRozpadu);
  }

  /** Jeden nález i s rozpadem, nebo null. Hledá se přes všechny nálezy,
      ne jen přes těch pět v seznamu, aby odložený nález šel otevřít
      a odložení vzít zpátky. */
  function nalez(id) {
    var n = vsechnyNalezy().filter(function (x) { return x.id === id; })[0];
    return n || null;
  }

  /** Odloží nález na 90 dní. Ukládá se i částka při odložení, protože
      podle ní se pozná, jestli mezitím vyrostl. */
  function odlozNalez(id) {
    var n = nalez(id);
    zmen(function (d) {
      d.odlozeneNalezy = d.odlozeneNalezy || {};
      d.odlozeneNalezy[id] = { kdy: den(dnes()), castka: n ? n.castka : 0 };
    });
    return true;
  }

  /** Souhrn pro hlavičku Revize a pro rytý řádek na Výhledu. Sčítá se
      to, co je vidět v seznamu, aby velké číslo nahoře odpovídalo
      řádkům pod ním. Čtyři druhy peněz zvlášť, nikdy dohromady. */
  function souhrnNalezu() {
    var s = { ztrata: 0, posun: 0, riziko: 0, prilezitost: 0, pocet: 0 };
    nalezy().forEach(function (n) {
      var k = DRUH_KLIC[n.druh];
      if (k) s[k] += n.castka;
      s.pocet++;
    });
    return s;
  }

  // ============================================================
  // RADAR
  //
  // Nálezy Lovce, tedy příležitosti zvenku. Jediné místo, kam do appky
  // tečou cizí data, a tok je jednosměrný dovnitř (docs/09-agent.md).
  //
  // Nálezy samotné se neukládají. Bydlí v paměti ve window.Etalon.zvenku,
  // kam je z /nalezy.json donese app.js, a odtud se ztratí zavřením
  // appky. Ukládá se jedině moje rozhodnutí o nich, tedy co jsem přijal
  // a co schoval. Uložený nález by byl kopie cizího souboru, která
  // stárne a nikdo ji neopraví, a appka by pak ukazovala poptávku, která
  // je půl roku po lhůtě.
  //
  // Radar nikdy nezvoní. Notifikace jsou tři a nález mezi ně nepatří.
  // Slib, který přijetím vznikne, zvonit smí, ale to už je můj slib,
  // ne cizí nález.
  // ============================================================

  /** Přihrádky Radaru. Migrace je zakládá, tohle je pojistka pro data,
      která přišla jinudy než přes ni, třeba z ruky nebo z rozbitého
      zápisu. Čtení nesmí spadnout na tom, že pole chybí. */
  function radar() {
    db.radar = objekt(db.radar);
    db.radar.prijate = objekt(db.radar.prijate);
    db.radar.schovane = objekt(db.radar.schovane);
    return db.radar;
  }

  /** Nálezy zvenku, vždycky pole. app.js se načítá až za data.js a na
      obrazovkách zkoušených nasucho nemusí být vůbec, takže se na jeho
      přítomnost nesmí spoléhat. Prázdno je stav, ne chyba. */
  function nalezyZvenku() {
    var z = window.Etalon && window.Etalon.zvenku;
    if (!z || typeof z.nalezy !== 'function') return [];
    try { return z.nalezy() || []; } catch (e) { return []; }
  }

  function kdyZvenku() {
    var z = window.Etalon && window.Etalon.zvenku;
    if (!z || typeof z.kdy !== 'function') return '';
    try { return z.kdy() || ''; } catch (e) { return ''; }
  }

  function slibPodle(id) {
    return db.sliby.filter(function (s) { return s.id === id; })[0] || null;
  }

  /** Jméno firmy z nálezu. Samostatné pole pro firmu v souboru není,
      schema.json nese nadpis a větu, takže se bere nadpis. Přejmenovat
      kartu je práce na dvě vteřiny, kdežto jméno vyrobené hádáním
      z věty by se opravovalo hůř, než se čte.

      Strop je šedesát znaků, stejný jako u jména psaného rukou v Clients.
      Dvě různá čísla na tutéž věc by znamenala, že se karta z Radaru
      chová jinak než karta z ruky. */
  function firmaZNalezu(n) {
    var jm = String((n && (n.firma || n.nadpis)) || '').trim();
    return jm.slice(0, 60) || 'Nález bez názvu';
  }

  /** Přijetí nálezu. Z příležitosti se udělá práce: karta klienta, aby
      bylo kam psát, a slib, aby to nezapadlo. Obojí v jedné změně, tedy
      jeden zápis a jedno překreslení.

      Idempotentní přes n.id. Druhé ťuknutí na tentýž nález vrátí to,
      co vzniklo poprvé. Nález se přitom neukládá, ukládá se jen to,
      že jsem ho přijal a co z něj vzniklo. */
  function prijmiNalez(n) {
    if (!n || !n.id) return null;
    var r = radar();
    var uz = r.prijate[n.id];
    if (uz) {
      // Když si mezitím někdo kartu nebo slib smazal, nic se nezakládá
      // podruhé. Smazání je taky rozhodnutí a vzkřísit ho ťuknutím
      // do Radaru by bylo horší než vrátit prázdno.
      return { klient: klient(uz.klient), slib: slibPodle(uz.slib), nove: false };
    }

    // Nadpis se stříhá stejně jako jméno karty: slib je řádek v seznamu,
    // ne odstavec, a nález smí přinést dvě stě dvacet znaků.
    var nadpis = String(n.nadpis || '').trim().slice(0, 60) || firmaZNalezu(n);
    // Lhůta ze souboru, jinak týden. Do minulosti se termín neposílá:
    // slib splatný včera je nesplnitelný v okamžiku, kdy vznikne.
    var termin = (n['do'] && zDne(n['do']) >= dnes()) ? n['do'] : den(posun(dnes(), 7));

    return zmen(function (d) {
      var idK = novaId('k');
      var idS = novaId('s');
      d.klienti.push({
        id: idK,
        jmeno: firmaZNalezu(n),
        ico: '',
        // Kontakt zůstává prázdný schválně. Nález nese jen firmu, problém
        // a URL, nikdy jméno ani adresu konkrétního člověka, viz právní
        // rámec v docs/09-agent.md. Co se do appky nedostane, to z ní
        // taky nemůže vypadnout.
        kontakt: '',
        odkud: 'radar',
        mesto: '',
        poznamka: String(n.veta || ''),
        prvni: den(dnes()),
        // odkud je popisek na kartě, který kreslí Clients, a uživatel si
        // ho smí přepsat na cokoli. zdroj je pole pro výpočet a nepřepisuje
        // se. Vypadá to jako totéž dvakrát, ale na tom, jestli se smí
        // nabídnout e-mail, nesmí viset text z ručně psaného pole.
        zdroj: 'radar',
        stav: 'lead',
        // URL zdroje se ukládá ke každému nálezu, který přijmu. Žádá to
        // právní rámec a je to jediná stopa, podle které se za měsíc pozná,
        // odkud se ta firma vzala.
        zdrojUrl: String(n.url || '')
      });
      d.sliby.push({
        id: idS,
        text: 'Odpovědět: ' + nadpis,
        komu: idK,
        termin: termin,
        splneno: false
      });
      d.radar = objekt(d.radar);
      d.radar.prijate = objekt(d.radar.prijate);
      d.radar.schovane = objekt(d.radar.schovane);
      d.radar.prijate[n.id] = { kdy: den(dnes()), klient: idK, slib: idS };
      return {
        klient: d.klienti[d.klienti.length - 1],
        slib: d.sliby[d.sliby.length - 1],
        nove: true
      };
    });
  }

  /** Schová nález. Trvale: schované id přežije přepočet i nový soubor
      venku, protože se drží rozhodnutí, ne nález. Klíčů pomalu přibývá
      a nikdy neubývá, ale je to pár desítek bajtů na nález a nálezů
      chodí pět týdně, takže je to levnější než hlídat, které id ještě
      v souboru je. */
  function odmitniNalez(id) {
    if (!id) return false;
    zmen(function (d) {
      d.radar = objekt(d.radar);
      d.radar.prijate = objekt(d.radar.prijate);
      d.radar.schovane = objekt(d.radar.schovane);
      d.radar.schovane[id] = den(dnes());
    });
    return true;
  }

  /** Stav Radaru pro obrazovku. Nálezy zvenku bez schovaných, u každého
      to, jestli je přijatý, a kdy naposledy Lovec venku běžel.

      Prázdný seznam není chyba a nemá vlastní hlášku: bez sítě, bez
      souboru a bez nálezů vypadá obrazovka stejně, protože ve všech
      třech případech platí totéž, tedy že teď není na co koukat. */
  function radarStav() {
    var r = radar();
    var kdy = kdyZvenku();
    var seznam = [];
    var schovanych = 0;
    var prijatych = 0;
    nalezyZvenku().forEach(function (n) {
      if (r.schovane[n.id]) { schovanych++; return; }
      var p = r.prijate[n.id];
      var x = kopiePolozky(n);
      x.prijato = !!p;
      x.klient = p ? p.klient : null;
      x.slib = p ? p.slib : null;
      if (x.prijato) prijatych++;
      seznam.push(x);
    });
    return {
      nalezy: seznam,
      kdy: kdy,
      stariDnu: kdy ? stariDnu(kdy) : null,
      pocet: seznam.length,
      prijatych: prijatych,
      schovanych: schovanych
    };
  }

  // ============================================================
  // OUTREACH
  //
  // Kontext prvního oslovení. Text z něj skládají šablony v sablony.js,
  // tady se jen sebere, co appka o protějšku ví, a rozhodne se jediná
  // věc, na které záleží: jestli je kontakt studený, nebo teplý.
  // ============================================================

  /** Typ práce z textu nálezu. Klíčová slova, ne model: appka nesmí na
      síť a hádání podle slov je aspoň přečitatelné, když se splete.
      Pořadí rozhoduje, první shoda vyhrává. */
  var TYP_SLOVA = [
    ['Agent', /(agent|chatbot|umělá inteligence|\bai\b)/],
    ['Automatizace', /(automatizac|propojen|napojen|integrac|import|export|spisov)/],
    ['Web', /(web|e-?shop|stránk|rezervac|prezentac)/],
    ['Reklamy', /(reklam|kampaň|ppc|inzerc)/],
    ['Školení', /(školen|kurz|gramotnost|workshop)/],
    ['Audit', /(audit|posouzen|analýz)/]
  ];

  /** Jak se to jmenuje v mé řeči. Bez ceny schválně: první oslovení
      končí nabídkou hovoru, ne cenou, a cena patří do nabídky, kde je
      pod ní rozsah. Zapéct ji sem znamená, že ji šablona nedostane pryč. */
  var SLUZBA = {
    'Web': 'web na míru',
    'Automatizace': 'automatizace procesů',
    'Agent': 'AI agent na míru',
    'Audit': 'technický audit',
    'Školení': 'školení pro tým',
    'Reklamy': 'správa reklam'
  };

  function typZTextu(text) {
    var t = String(text || '').toLowerCase();
    for (var i = 0; i < TYP_SLOVA.length; i++) {
      if (TYP_SLOVA[i][1].test(t)) return TYP_SLOVA[i][0];
    }
    return '';
  }

  function sluzbaKTypu(typ) { return SLUZBA[typ] || 'konzultace'; }

  /** Odkud přišel klient, který se ozval sám. Hodnoty píše Clients
      a smí se do nich psát rukou, proto se hledají slova, ne shoda. */
  var PRICHOZI = /(formulář|poptáv|doporučen|osobně|ozval)/;

  /** PRÁVNĚ NOSNÉ POLE, ne kosmetika.

      Podle paragrafu 7 odst. 2 zákona 480/2004 Sb. je nevyžádané obchodní
      sdělení e-mailem protiprávní i vůči firmě, pokuta až 10 000 000 Kč
      a důkazní břemeno nese odesílatel (docs/09-agent.md). Studenému
      kontaktu proto Outreach nabídne jen kontaktní formulář, LinkedIn
      a telefonní osnovu, teplému navíc e-mail. Kdyby se to rozhodovalo
      až v šabloně nebo očima na obrazovce, rozhodovalo by se to pokaždé
      znovu a jednou by to dopadlo špatně. Takhle je to jedno pole
      a jedno místo, kde se to dá přečíst.

      Teplý je ten, s kým už mám obchodní vztah, tedy zakázku nebo
      nabídku, a ten, kdo se ozval sám. Nález z Radaru je studený vždycky:
      je to cizí firma, která o mně neví. Neznámý původ se počítá taky
      jako studený, protože u téhle otázky se smí chybovat jen jedním
      směrem. */
  function teplyKontakt(k) {
    if (!k) return false;
    var obchod = db.zakazky.some(function (z) { return z.klient === k.id; }) ||
                 db.nabidky.some(function (n) { return n.klient === k.id; });
    if (obchod) return true;
    if (k.zdroj === 'radar') return false;
    return PRICHOZI.test(String(k.odkud || '').toLowerCase());
  }

  /** Poslední zakázka klienta. Podle ní se pozná, co pro něj dělám,
      když si o tom nikdo nenapsal poznámku. */
  function posledniZakazka(k) {
    return db.zakazky.filter(function (z) { return z.klient === k.id; })
      .sort(function (a, b) { return String(b.cislo).localeCompare(String(a.cislo)); })[0] || null;
  }

  /** Kontext prvního oslovení. Dovnitř { nalez } nebo { klient },
      ven šest polí, ze kterých sablony.js složí text. Nic se neukládá
      a nic neodchází ven, je to čtení. */
  function kontextOsloveni(co) {
    if (!co) return null;

    if (co.nalez) {
      var n = co.nalez;
      var typN = typZTextu(String(n.nadpis || '') + ' ' + String(n.veta || ''));
      return {
        jmenoFirmy: firmaZNalezu(n),
        typ: typN,
        problem: String(n.veta || n.nadpis || ''),
        // Do odchozího textu smí jen tohle, a je to schválně nadpis, ne
        // veta. Veta je posudek pro mě ("rozpočet sedí do pásma webů",
        // "termín podání za tři týdny"), takže poslat ji zadavateli
        // znamená sdělit mu, jak si jeho zakázku cením a že mu hlídám
        // lhůtu. Nadpis je jeho vlastní veřejný text a citovat se dá.
        verejnyPopis: String(n.nadpis || ''),
        zdrojUrl: String(n.url || ''),
        mojeSluzba: sluzbaKTypu(typN),
        teply: false
      };
    }

    if (co.klient) {
      var k = klientPodle(co.klient);
      if (!k) return null;
      var z = posledniZakazka(k);
      // Typ z poslední zakázky, protože to je práce, kterou pro něj
      // opravdu dělám. Hádání ze slov je až náhrada, když žádná není.
      var typK = (z && z.typ) || typZTextu(k.poznamka);
      return {
        jmenoFirmy: k.jmeno,
        typ: typK,
        // Problém klienta appka jako pole nezná. Nejblíž je poznámka na
        // kartě, tedy to, co jsem si o něm sám napsal, a po ní název
        // poslední zakázky. Vymyslet problém za uživatele nejde.
        problem: k.poznamka || (z ? z.nazev : ''),
        // U klienta není veřejné nic. Poznámka je to, co jsem si o něm
        // napsal sám, a název zakázky je naše věc, ne jeho veřejný text.
        // Prázdno tady znamená, že se citovat nebude, a to je správně.
        verejnyPopis: '',
        zdrojUrl: String(k.zdrojUrl || ''),
        mojeSluzba: sluzbaKTypu(typK),
        teply: teplyKontakt(k)
      };
    }

    return null;
  }

  // ============================================================
  // ROZDĚLOVNÍK A REPORT
  //
  // Návrh je v docs/15-rozdelovnik-reporty-github.md. Obojí je čtení
  // nad tím, co v přístroji už leží. Rozdělovník nezakládá novou entitu:
  // skládá se ze zakázek a nesplněných slibů, které majitele mají podle
  // docs/14-tym.md. Report jen sečte, co se za období stalo.
  //
  // Jsou to čisté funkce nad db. Nic se neukládá, nikam se neklepe a nic
  // se nekreslí, takže se dají zkoušet bez displeje a obrazovka si bere
  // hotový výsledek.
  //
  // Činnost z GitHubu tady schválně není. Ta přichází zvenku ze souboru
  // /tym.json a bydlí v app.js pod window.Etalon.zvenku.tym(). Ať je
  // poznat, které číslo je z přístroje a které od někoho jiného, a ať
  // se report spočítá i v letadle.
  //
  // Prázdná databáze je hlavní stav, ne výjimka: nad prázdnem vrací
  // každá funkce prázdný výsledek se všemi klíči, nikdy null, nikdy NaN
  // a nikdy nespadne.
  // ============================================================

  // Stav v průsečíku rozdělovníku. Tři, ne osm fází: sloupec je úzký
  // a otázka nad tabulkou zní, jestli se na tom dělá, ne v jaké je to
  // fázi. Pořadí je pořadí naléhavosti, tak se podle něj řadí i řádky.
  var STAVY = ['hori', 'dela', 'ceka'];

  function nazvyStavu() {
    return { hori: 'hoří', dela: 'dělá se', ceka: 'čeká' };
  }

  // Od zálohy dál se na zakázce pracuje. Před ní se čeká na klienta,
  // tedy na odpověď na poptávku, na hovor nebo na nabídku.
  var FAZE_PRACE = FAZE.indexOf('záloha');

  /** Stav zakázky v rozdělovníku. Termín přebíjí fázi: co má termín
      dnes nebo v minulosti, hoří, ať je to rozdělané, nebo ne. */
  function stavZakazky(z, dnesek) {
    if (!z) return 'ceka';
    var d = dnesek || den(dnes());
    if (z.termin && z.termin <= d) return 'hori';
    return z.faze >= FAZE_PRACE ? 'dela' : 'ceka';
  }

  /** Stav slibu. Slib se nedělá, slib se drží, takže má jen dva stavy:
      buď je po termínu nebo na dnešek, nebo čeká. */
  function stavSlibu(s, dnesek) {
    if (!s) return 'ceka';
    var d = dnesek || den(dnes());
    return (s.termin && s.termin <= d) ? 'hori' : 'ceka';
  }

  /** Rozdělovník, tedy to, z čeho se skládá tabulka kdo co dělá.

      Vrací tři pohledy na tutéž práci, ať si obrazovka vybere:
        lide         sloupce tabulky, každý s prací po stavech
        nepriradeno  sloupec pro práci bez majitele, vždycky, klidně prázdný
        radky        řádky tabulky, jeden kus práce, seřazené podle naléhavosti

      Práce je rozdělaná zakázka a nesplněný slib. Doplacené a péče
      v rozdělovníku nejsou: na nich se nic nedělí, viz zive(). */
  function rozdelovnik() {
    var dnesek = den(dnes());

    // Jméno na GitHubu jde do sloupce s sebou, aby si obrazovka mohla
    // vedle rozdělené práce postavit činnost z window.Etalon.zvenku.tym()
    // a nemusela kvůli tomu chodit do nastavení. Prázdné je běžný stav:
    // pole gh je nepovinné.
    function prihradka(id, jm, gh) {
      return { id: id, jm: jm, gh: gh || '', hori: [], dela: [], ceka: [], kolik: 0 };
    }

    // Sloupec dostane jen člověk, který má id. Seznam čistí už lide(),
    // ale sloupce se skládají mimo ni a čtou se z nich tři pole naráz,
    // takže se to tady ověří ještě jednou, stejně jako v clovek():
    // rozbité nastavení nesmí shodit celou obrazovku.
    var sloupce = [];
    lide().forEach(function (c) {
      if (c && c.id) sloupce.push(prihradka(c.id, c.jm || String(c.id), c.gh));
    });
    // Nepřiřazená práce je vlastní sloupec, ne chyba. Čerstvá zakázka
    // ani zápis z Inboxu majitele mít nemusí a schovat je znamená, že je
    // neuvidí nikdo. Sem spadne i práce člověka, který už v seznamu není:
    // jeho jméno zůstane na řádku, aby byl mrtvý odkaz vidět.
    var nikoho = prihradka('', 'Nepřiřazeno');

    function kam(kdo) {
      var out = null;
      sloupce.forEach(function (s) { if (s.id === kdo) out = s; });
      return out || nikoho;
    }

    function popis(kusy) {
      return kusy.filter(function (x) { return !!x; }).join(', ');
    }

    var radky = [];

    zive().forEach(function (z) {
      radky.push({
        id: z.id,
        druh: 'zakazka',
        cislo: z.cislo || '',
        nazev: z.nazev || '',
        popis: popis([jmenoKlienta(z.klient), FAZE[z.faze]]),
        kdo: z.kdo || '',
        jmeno: jmenoCloveka(z.kdo),
        stav: stavZakazky(z, dnesek),
        termin: z.termin || '',
        kdy: zbyva(z.termin),
        // Kam řádek vede. Obrazovka si to dá do data-go a data-id
        // a nemusí vědět, ze které tabulky ten řádek pochází.
        kam: 'zakazka',
        arg: z.id
      });
    });

    db.sliby.forEach(function (s) {
      if (!s || s.splneno) return;
      radky.push({
        id: s.id,
        druh: 'slib',
        cislo: '',
        nazev: s.text || '',
        popis: popis([s.komu ? jmenoKlienta(s.komu) : '', zbyva(s.termin)]),
        kdo: s.kdo || '',
        jmeno: jmenoCloveka(s.kdo),
        stav: stavSlibu(s, dnesek),
        termin: s.termin || '',
        kdy: zbyva(s.termin),
        // Slib se otevírá v seznamu, detail nemá, tak se nepředává nic.
        kam: 'sliby',
        arg: ''
      });
    });

    radky.sort(function (a, b) {
      var s = STAVY.indexOf(a.stav) - STAVY.indexOf(b.stav);
      if (s) return s;
      // Práce bez termínu stojí za tou s termínem. Nedatované není
      // naléhavější než datované, i když je ve stejném stavu.
      if (!a.termin !== !b.termin) return a.termin ? -1 : 1;
      if (a.termin !== b.termin) return a.termin < b.termin ? -1 : 1;
      return a.nazev.localeCompare(b.nazev, 'cs');
    });

    // Přihrádky se plní až po seřazení, aby byl každý sloupec seřazený
    // stejně jako celá tabulka a nemusel se řadit podruhé.
    radky.forEach(function (r) {
      var p = kam(r.kdo);
      p[r.stav].push(r);
      p.kolik++;
    });

    return {
      lide: sloupce,
      nepriradeno: nikoho,
      radky: radky,
      kolik: radky.length,
      stavy: STAVY.slice(),
      nazvyStavu: nazvyStavu(),
      // Kdo sedí u přístroje. Na telefonu se ukazuje jeden sloupec
      // a tohle je ten výchozí, viz docs/15.
      ja: ja()
    };
  }

  /** Od a do pro report. Tři možnosti, ne kalendář: kalendář znamená
      dvě obrazovky a rozhodování, tohle je jedno ťuknutí.

        tyden       minulý celý týden, pondělí až neděle
        mesic       minulý celý kalendářní měsíc
        odFaktury   ode dne poslední vystavené faktury po dnešek

      Vrací dny jako YYYY-MM-DD, tedy tak, jak jsou zapsané v datech:
      řetězce se dají porovnávat přímo a nehrozí u toho posun o pásmo.
      Neznámé jméno období spadne na týden, protože obrazovka musí mít
      co ukázat. */
  function obdobi(jake) {
    var d0 = dnes();

    if (jake === 'mesic') {
      var prvni = new Date(d0.getFullYear(), d0.getMonth() - 1, 1);
      var posledni = new Date(d0.getFullYear(), d0.getMonth(), 0);
      return { jake: 'mesic', nazev: 'Minulý měsíc',
               od: den(prvni), do: den(posledni), faktura: '' };
    }

    if (jake === 'odFaktury') {
      var faktura = '';
      db.platby.forEach(function (p) {
        if (p && p.vystaveno && p.vystaveno > faktura) faktura = p.vystaveno;
      });
      // Bez jediné faktury se počítá od založení přístroje. Tvrdit
      // "od poslední faktury" tam, kde žádná není, by byla lež, tak se
      // to i jinak jmenuje a den poslední faktury zůstane prázdný.
      var dnesek = den(d0);
      var od = faktura || db.zalozeno || dnesek;
      if (od > dnesek) od = dnesek;
      return { jake: 'odFaktury',
               nazev: faktura ? 'Od poslední faktury' : 'Od začátku',
               od: od, do: dnesek, faktura: faktura };
    }

    var po = posun(pondeli(d0), -7);
    return { jake: 'tyden', nazev: 'Minulý týden',
             od: den(po), do: den(posun(po, 6)), faktura: '' };
  }

  var DEN_OD = '0000-00-00';   // dřív než jakýkoli zapsaný den
  var DEN_DO = '9999-99-99';   // později než jakýkoli zapsaný den

  /** Patří ten záznam tomu člověku? Prázdné kdo znamená za všechny.

      Záznam bez majitele se počítá tomu, kdo sedí u přístroje, stejně
      jako v moje(). Jinak by v přístroji, který neprošel migrací, vyšel
      report za mě prázdný, i když je v něm samá moje práce. */
  function patri(z, kdo) {
    if (!kdo) return true;
    if (z && z.kdo) return z.kdo === kdo;
    return kdo === ja();
  }

  /** Report za období a člověka: co se udělalo.

      Prázdné kdo počítá za všechny. Dny jsou YYYY-MM-DD, prázdný od
      znamená od začátku a prázdné do znamená doteď, takže se dá zeptat
      i na všechno.

      Sliby nenesou den splnění odjakživa, viz splnSlib(). Kde chybí,
      řadí se slib podle termínu a řádek to přizná polem odhad, protože
      termín a den splnění nejsou totéž.

      Faktury a fáze majitele nemají, ten se čte ze zakázky: platba patří
      zakázce, viz docs/14-tym.md. */
  function report(od, do_, kdo) {
    var zadaneOd = String(od || '');
    var zadaneDo = String(do_ || '');
    // Obrácené období se otočí. Z překlepu v pořadí polí nemá být
    // prázdný report, ze kterého se nepozná, že je něco špatně.
    if (zadaneOd && zadaneDo && zadaneOd > zadaneDo) {
      var x = zadaneOd; zadaneOd = zadaneDo; zadaneDo = x;
    }
    // Chybějící hranice znamená bez hranice. Zarážky jsou dřív a později
    // než jakýkoli zapsaný den, takže se porovnání nemusí větvit.
    var o = zadaneOd || DEN_OD;
    var d = zadaneDo || DEN_DO;
    var kdoId = kdo ? String(kdo) : '';
    var vDobe = function (den_) { return !!den_ && den_ >= o && den_ <= d; };

    // Odpracované minuty podle zakázky.
    var podle = {};
    var zakazkyVen = [];
    var minut = 0, minutPlacenych = 0, minutRezie = 0, zaznamu = 0;

    db.zaznamy.forEach(function (c) {
      if (!c || !vDobe(c.den) || !patri(c, kdoId)) return;
      // Číslo z dat, ne z důvěry. Poškozený záznam by jinak protekl do
      // součtu jako NaN a shodil by celý report.
      var m = Number(c.minuty);
      if (!isFinite(m) || m < 0) m = 0;
      var id = c.zakazka || '';
      if (!podle[id]) {
        var z = id ? zakazka(id) : null;
        podle[id] = {
          id: id,
          cislo: z ? (z.cislo || '') : '',
          // Režie a hodiny bez zakázky mají vlastní řádek, ať se
          // v součtu neztratí a ať je vidět, kolik jich je.
          nazev: z ? (z.nazev || '') : 'Bez zakázky',
          klient: z ? jmenoKlienta(z.klient) : '',
          // Repozitář je u zakázky nepovinný, viz docs/15. Bez něj report
          // ukáže hodiny, s ním se k nim dá přiložit i práce z GitHubu.
          repo: (z && z.repo) ? String(z.repo) : '',
          minut: 0, minutPlacenych: 0, zaznamu: 0
        };
        zakazkyVen.push(podle[id]);
      }
      var r = podle[id];
      r.minut += m;
      r.zaznamu++;
      minut += m;
      zaznamu++;
      if (c.fakturovatelne !== false) { r.minutPlacenych += m; minutPlacenych += m; }
      if (c.kategorie === 'režie') minutRezie += m;
    });

    zakazkyVen.sort(function (a, b) {
      if (b.minut !== a.minut) return b.minut - a.minut;
      return a.nazev.localeCompare(b.nazev, 'cs');
    });

    // Posuny fází, tedy co se pohnulo.
    var faze = [];
    db.zakazky.forEach(function (z) {
      if (!z || !patri(z, kdoId)) return;
      (z.historie || []).forEach(function (h, i) {
        if (!h || !vDobe(h.kdy)) return;
        faze.push({
          id: z.id,
          cislo: z.cislo || '',
          nazev: z.nazev || '',
          klient: jmenoKlienta(z.klient),
          faze: FAZE[h.faze] || '',
          kdy: h.kdy,
          // První řádek historie není posun, je to založení zakázky.
          zalozeno: i === 0
        });
      });
    });
    faze.sort(function (a, b) { return a.kdy < b.kdy ? -1 : (a.kdy > b.kdy ? 1 : 0); });

    // Splněné sliby.
    var sliby = [];
    db.sliby.forEach(function (s) {
      if (!s || !s.splneno || !patri(s, kdoId)) return;
      var kdy = s.splnenoKdy || s.termin || '';
      if (!vDobe(kdy)) return;
      sliby.push({
        id: s.id,
        text: s.text || '',
        komu: s.komu ? jmenoKlienta(s.komu) : '',
        kdy: kdy,
        // Den je jen termín, ne den splnění. Starý slib den splnění
        // nemá a vymyslet si ho by byla lež o cizí práci.
        odhad: !s.splnenoKdy
      });
    });
    sliby.sort(function (a, b) { return a.kdy < b.kdy ? -1 : (a.kdy > b.kdy ? 1 : 0); });

    // Vystavené faktury.
    var faktury = [];
    var fakturovano = 0;
    db.platby.forEach(function (p) {
      if (!p || !vDobe(p.vystaveno)) return;
      var z = p.zakazka ? zakazka(p.zakazka) : null;
      if (!patri(z, kdoId)) return;
      var castka = Number(p.castka);
      if (!isFinite(castka)) castka = 0;
      fakturovano += castka;
      faktury.push({
        id: p.id,
        cislo: p.cislo || '',
        castka: castka,
        druh: p.druh || '',
        vystaveno: p.vystaveno,
        splatnost: p.splatnost || '',
        zaplaceno: p.zaplaceno || null,
        zakazka: z ? z.id : '',
        nazev: z ? (z.nazev || '') : '',
        klient: z ? jmenoKlienta(z.klient) : ''
      });
    });
    faktury.sort(function (a, b) {
      return a.vystaveno < b.vystaveno ? -1 : (a.vystaveno > b.vystaveno ? 1 : 0);
    });

    // Délka období se počítá jen z opravdových dnů. Bez hranice se
    // vrací nula, protože "od začátku do konce" žádný počet dní nemá
    // a smyšlené číslo by se sečetlo do průměru na den.
    var celyDen = /^\d{4}-\d{2}-\d{2}$/;
    var dnu_ = (celyDen.test(zadaneOd) && celyDen.test(zadaneDo))
      ? Math.round((zDne(zadaneDo) - zDne(zadaneOd)) / DEN) + 1 : 0;

    return {
      // Období se vrací tak, jak se počítalo, tedy i s otočením.
      // Prázdno znamená bez hranice a obrazovka to má napsat.
      od: zadaneOd,
      do: zadaneDo,
      dnu: dnu_,
      kdo: kdoId,
      jmeno: kdoId ? jmenoCloveka(kdoId) : '',
      // Jméno na GitHubu, když ho ten člověk má. Podle něj se k reportu
      // dají přiložit commity z window.Etalon.zvenku.tym().
      gh: (kdoId && clovek(kdoId) && clovek(kdoId).gh) ? clovek(kdoId).gh : '',
      minut: minut,
      minutPlacenych: minutPlacenych,
      minutRezie: minutRezie,
      zaznamu: zaznamu,
      zakazky: zakazkyVen,
      faze: faze,
      sliby: sliby,
      faktury: faktury,
      fakturovano: fakturovano,
      // Za období se nestalo nic. Prázdný report je platný výsledek,
      // ne chyba, a obrazovka na něj má mít vlastní větu.
      prazdny: !minut && !faze.length && !sliby.length && !faktury.length
    };
  }

  // ============================================================
  // ÚKONY. Všechno, co appka umí udělat s daty.
  // ============================================================

  function novaId(prefix) {
    return prefix + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
  }




  function pridejZaznam(zakazkaId, minut, kategorie, popis, datumDne) {
    zmen(function (d) {
      d.zaznamy.push({
        id: novaId('c'),
        zakazka: zakazkaId || null,
        den: datumDne || den(dnes()),
        zacatek: 9 * 60,
        minuty: minut,
        kategorie: kategorie || 'zakázka',
        popis: popis || '',
        fakturovatelne: kategorie !== 'režie',
        fakturovano: false,
        // Hodiny se zapisují tomu, kdo u přístroje sedí. Ptát se na to
        // při každém zápisu by z nejčastějšího úkonu udělalo formulář.
        kdo: ja()
      });
    });
  }

  function novaZakazka(pole) {
    return zmen(function (d) {
      var cisla = d.zakazky.map(function (z) { return parseInt(z.cislo, 10) || 0; });
      var next = String(Math.max.apply(null, cisla.concat([0])) + 1).padStart(3, '0');
      var id = novaId('z');
      d.zakazky.unshift({
        id: id,
        cislo: next,
        klient: pole.klient,
        nazev: pole.nazev || 'Bez názvu',
        typ: pole.typ || 'Web',
        faze: 0,
        cenaTyp: pole.cenaTyp || 'pevná',
        cena: pole.cena || 0,
        zaloha: 0,
        termin: pole.termin || '',
        odhad: pole.odhad || 0,
        dalsiKrok: pole.dalsiKrok || 'Ozvat se a domluvit hovor.',
        odkazy: [],
        checklist: (pole.typ || 'web').toLowerCase().indexOf('agent') >= 0 ? 'agent' : 'web',
        historie: [{ faze: 0, kdy: den(dnes()) }],
        // Zakázku vede ten, kdo ji zakládá, dokud ji někdo nepřepíše.
        kdo: ja()
      });
      return id;
    });
  }

  function posunFazi(id, smer) {
    return zmen(function (d) {
      var z = d.zakazky.filter(function (x) { return x.id === id; })[0];
      if (!z) return null;
      var nova = Math.min(FAZE.length - 1, Math.max(0, z.faze + smer));
      if (nova === z.faze) return null;
      z.faze = nova;
      z.historie = z.historie || [];
      z.historie.push({ faze: nova, kdy: den(dnes()) });
      return FAZE[nova];
    });
  }

  function novyZapis(text, zdroj) {
    return zmen(function (d) {
      var id = novaId('w');
      // Návrh zařazení: appka hádá podle jména klienta nebo zakázky v textu.
      var t = (text || '').toLowerCase();
      var navrh = null;
      d.zakazky.forEach(function (z) {
        var k = klient(z.klient);
        if (k && t.indexOf(k.jmeno.toLowerCase()) >= 0) navrh = z.id;
        if (t.indexOf(z.nazev.toLowerCase()) >= 0) navrh = z.id;
      });
      if (!navrh) {
        var posledni = d.zaznamy[d.zaznamy.length - 1];
        navrh = (posledni && posledni.zakazka) || null;
      }
      d.zapisy.unshift({
        id: id,
        text: (text || 'Zápis').split('\n')[0].slice(0, 46),
        prepis: text || '',
        zdroj: zdroj || 'hlas',
        vazba: null,
        navrh: navrh,
        zarazeno: false,
        cas: Date.now(),
        // Zápis pořídil ten, kdo drží medailon. Přepsat se dá v Inboxu.
        kdo: ja()
      });
      return id;
    });
  }

  function zarad(idZapisu, zakazkaId) {
    zmen(function (d) {
      d.zapisy.forEach(function (w) {
        if (w.id !== idZapisu) return;
        w.vazba = zakazkaId || w.navrh;
        w.zarazeno = true;
      });
    });
  }

  /** Zařadí naslepo. Bez seznamu id zařadí všechno nezařazené, se
      seznamem jen to, co je v něm. Filtr nad Inboxem je důvod, proč
      seznam existuje: co není vidět, se nesmí zařadit jedním ťuknutím. */
  function zaradVse(ids) {
    return zmen(function (d) {
      var n = 0;
      d.zapisy.forEach(function (w) {
        if (w.zarazeno) return;
        if (ids && ids.indexOf(w.id) < 0) return;
        w.vazba = w.navrh;
        w.zarazeno = true;
        n++;
      });
      return n;
    });
  }

  function odskrtni(checklistId, index) {
    zmen(function (d) {
      var c = d.checklisty.filter(function (x) { return x.id === checklistId; })[0];
      if (c && c.polozky[index]) c.polozky[index].done = !c.polozky[index].done;
    });
  }

  /** Splnění se zapisuje i s dnem. Report se ptá, co se stalo za období,
      a bez dne splnění by se splněný slib musel řadit podle termínu,
      tedy podle dne, kdy se to slíbilo na, ne kdy se to udělalo.
      Odškrtnutí zpátky den zase smaže, aby v datech nezůstalo tvrzení
      o splnění, které už neplatí. */
  function splnSlib(id) {
    zmen(function (d) {
      d.sliby.forEach(function (s) {
        if (s.id !== id) return;
        s.splneno = !s.splneno;
        s.splnenoKdy = s.splneno ? den(dnes()) : '';
      });
    });
  }

  /** Podklad k faktuře. Z hodin nebo z fáze zakázky složí položkový rozpis. */
  function fakturuj(zakazkaId) {
    return zmen(function (d) {
      var z = d.zakazky.filter(function (x) { return x.id === zakazkaId; })[0];
      if (!z) return null;
      var castka = kFakturaci(z);
      if (castka <= 0) return null;
      var cisla = d.platby.map(function (p) {
        return parseInt(String(p.cislo).split('/')[1], 10) || 0;
      });
      var poradi = Math.max.apply(null, cisla.concat([0])) + 1;
      d.platby.push({
        id: novaId('p'),
        zakazka: z.id,
        cislo: new Date().getFullYear() + '/' + String(poradi).padStart(3, '0'),
        castka: castka,
        druh: z.zaloha > 0 ? 'doplatek' : 'záloha',
        vystaveno: den(dnes()),
        splatnost: den(posun(dnes(), 14)),
        zaplaceno: null
      });
      d.zaznamy.forEach(function (c) {
        if (c.zakazka === z.id) c.fakturovano = true;
      });
      return castka;
    });
  }

  function zaplat(id) {
    zmen(function (d) {
      d.platby.forEach(function (p) {
        if (p.id === id) p.zaplaceno = p.zaplaceno ? null : den(dnes());
      });
    });
  }

  function nastav(klic, hodnota) {
    zmen(function (d) { d.nastaveni[klic] = hodnota; });
  }

  /** Uložení snímku z GitHubu. Zapisuje se celý naráz, protože je to
      jeden import a půlka snímku by lhala o období. Token se sem
      nedostane, ten do db nepatří, viz hlavička preview/gh.js. */
  function githubUloz(snimek) {
    zmen(function (d) { d.github = snimek || null; });
  }

  /** Zpátky na "neví se". Volá odhlášení: nechat po odhlášení ležet
      čísla z cizího účtu by znamenalo, že odhlášení nic neudělalo. */
  function githubSmaz() {
    zmen(function (d) { d.github = null; });
  }

  function prepniModul(jmeno) {
    zmen(function (d) {
      var i = d.nastaveni.vypnute.indexOf(jmeno);
      if (i >= 0) d.nastaveni.vypnute.splice(i, 1);
      else d.nastaveni.vypnute.push(jmeno);
    });
  }

  /** Export všech dat do jednoho souboru, aby nebyly rukojmím appky. */
  function export_() {
    return JSON.stringify(db, null, 1);
  }

  function import_(text) {
    var x = JSON.parse(text);
    if (!x || !x.zakazky) throw new Error('tohle nejsou data QuantX');
    // Přes migraci, ne kolem ní. Dřív se tady jen přepsalo číslo verze,
    // takže záloha ze starší verze se tvářila jako nová a chybějící pole
    // se doplnila až tím, že na ně někdo spadl.
    db = migruj(x) || x;
    zmen();
  }

  // ============================================================
  // Rychlý start. IndexedDB je asynchronní a čekat na ni znamená skoro
  // vteřinu prázdné obrazovky. localStorage je synchronní, takže se
  // z něj poslední známý stav přečte hned a appka má co kreslit dřív,
  // než se úložiště vůbec otevře. IndexedDB je pak autorita a případný
  // rozdíl se dorovná překreslením, které uživatel nepozná.
  db = migruj(zLocalStorage()) || osivo();

  window.Etalon.data = {
    get db() { return db; },
    FAZE: FAZE, KATEGORIE: KATEGORIE, MODULY: MODULY, MESICE: MESICE, MESICE_1: MESICE_1,
    MESICE_3: MESICE_3, DNY: DNY, DNY_2: DNY_2,

    dnes: dnes, den: den, zDne: zDne, posun: posun, pondeli: pondeli,
    stejnyMesic: stejnyMesic, DEN: DEN,

    cislo: cislo, hodiny: hodiny, trvani: trvani, datum: datum,
    datumKratce: datumKratce, zbyva: zbyva, pred: pred,
    dnu: dnu, predDny: predDny,

    zakazka: zakazka, klient: klient, jmenoKlienta: jmenoKlienta,
    popisZakazky: popisZakazky, zive: zive, vPeci: vPeci, archiv: archiv,
    minuty: minuty, minutyZakazky: minutyZakazky, minutyDne: minutyDne,
    minutyTydne: minutyTydne, minutyMesice: minutyMesice, minutyPlacene: minutyPlacene,
    kFakturaci: kFakturaci, rozpracovano: rozpracovano, penize: penize, obratRok: obratRok, rok: rok,
    predpoved: predpoved, vyhled: vyhled, pipeline: pipeline, odtok: odtok,
    // Scénáře. Stejná simulace jako Runway, jen nad upravenou pipeline,
    // a nic se neukládá.
    scenar: scenar, tydenniZatez: tydenniZatez,
    konverze: konverze, dobaDoZaplaceni: dobaDoZaplaceni, ocekavanaPlatba: ocekavanaPlatba,
    prvniVolnyTyden: prvniVolnyTyden, pausalniPrijem: pausalniPrijem,
    peceBezPausalu: peceBezPausalu, terminovnik: terminovnik, sedmDni: sedmDni, hori: hori, dnesek: dnesek,
    nezarazene: nezarazene, hledej: hledej, zdravi: zdravi,
    historieFazi: historieFazi,

    // Lidé. Profil se čte přes ja(), nikdy z db.nastaveni.ja přímo:
    // v přístroji, který ještě neprošel migrací, tam nic nestojí.
    S_MAJITELEM: S_MAJITELEM,
    lide: lide, clovek: clovek, jmenoCloveka: jmenoCloveka, ja: ja,
    prepniJa: prepniJa, moje: moje, jsouCizi: jsouCizi, prirad: prirad,
    filtr: filtr, nastavFiltr: nastavFiltr, podleFiltru: podleFiltru,
    clovekPodleGh: clovekPodleGh, nastavGh: nastavGh,

    // Rozdělovník a report. Čisté funkce nad db, viz docs/15.
    // Činnost z GitHubu k nim patří, ale nechodí odsud: ta je
    // v window.Etalon.zvenku.tym() v app.js.
    STAVY: STAVY, nazvyStavu: nazvyStavu,
    rozdelovnik: rozdelovnik, stavZakazky: stavZakazky, stavSlibu: stavSlibu,
    obdobi: obdobi, report: report,

    // Revize. Počítá se tady, obrazovka 80-revize.js jen kreslí.
    nalezy: nalezy, nalez: nalez, odlozNalez: odlozNalez,
    souhrnNalezu: souhrnNalezu,

    // Radar. Nálezy jsou zvenku a neukládají se, ukládá se rozhodnutí
    // o nich. Outreach z nich a z klientů skládá kontext oslovení.
    prijmiNalez: prijmiNalez, odmitniNalez: odmitniNalez, radarStav: radarStav,
    kontextOsloveni: kontextOsloveni,

    pridejZaznam: pridejZaznam, novaZakazka: novaZakazka, posunFazi: posunFazi,
    novyZapis: novyZapis, zarad: zarad, zaradVse: zaradVse, odskrtni: odskrtni,
    splnSlib: splnSlib, fakturuj: fakturuj, zaplat: zaplat,
    nastav: nastav, prepniModul: prepniModul,
    githubUloz: githubUloz, githubSmaz: githubSmaz,

    zmen: zmen, pri: pri, znovu: znovu, vycisti: vycisti,
    uloz: uloz, pripoj: pripoj,
    export: export_, import: import_
  };
})();
