/* ============================================================
   Papayai, data.

   Deset entit z docs/04-plan.md, uložené na zařízení. Když spadne
   internet, appka funguje dál.

   POZOR, TENHLE ODSTAVEC SE ČETL ŠPATNĚ, A STÁLO TO CELOU VLNU 10. Stálo
   tu "nikam neodesílaná" a "žádný server, žádný účet", což od kroku 14
   pravda není: přihlášený přístroj svoje data do Supabase posílá.
   Zadání vlny 10 z toho vyvodilo, že v appce synchronizace není, protože
   v tomhle souboru není jediná funkce, která by sáhla na síť. Ta věta
   platí, ten závěr ne. Data odesílá preview/sklad.js a dělba je záměrná:
   data.js je smlouva o datech a nesmí umět síť, aby jelo i sestavení,
   ve kterém sklad vůbec není. Viz oddíl FRONTA ZMĚN níž.

   Zásada 3 z konceptu tím neumřela, jen zpřesnila: moje data zůstávají
   moje. Odcházejí jedině do MOJÍ databáze, jedině po přihlášení, a
   analytika v appce není žádná. Nepřihlášený přístroj neodešle ani řádek
   a nikdy o to nepožádá.

   Kronika se neukládá zvlášť, skládá se dotazem přes ostatní tabulky
   podle data. Stejně tak Panel a Kasa: nedrží žádná vlastní čísla,
   všechno se počítá z plateb, zakázek a nákladů. Výkaz tady stával
   třetí a zanikl se škrtem evidence hodin.

   Osivo je prázdné. Appka se otevírá jako čerstvě vybalený přístroj,
   protože ostrá data jsou Davidova, ne vymyšlená. Ukázková databáze
   bydlí v preview/ukazka.js a do sestavení appky se nevkládá.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  // POZOR, tenhle řetězec se nepřejmenovává. Appka se na displeji jmenuje
  // Papayai, ale klíč v úložišti zůstal 'etalon-data', protože pod ním leží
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
  // Verze 9 zrušila typ ceny: pole cenaTyp zaniklo a hodinové zakázce
  // se dopočetla cena z peněz, které v datech ležely. Viz krok 9.
  // Verze 10 smazala evidenci hodin: pole zaznamy a nastaveni
  // .tydenniStrop. Musí odejít až po devítce a v jednom vydání s ní,
  // protože devítka je poslední, kdo zapsané minuty ještě potřebuje.
  // Verze 11 smazala nastaveni.sazba, tedy hodinovku. Je to
  // poslední hodina v uložených datech: po škrtu hodin z 19. srpna z ní
  // nepočítalo nic a 20. srpna ji David škrtl celou.
  // Verze 12 dobírá to, co migraci 8 uteklo: jedenáct archivních plateb
  // pa1 az pa11 a jedenáct archivních zakázek z008 az z018. Viz krok 12.
  // Verze 13 je BUSINESS vlna: sedm nových lokálních kolekcí (kontakty,
  // majetek, smlouvy, ukoly, cesty, predplatne, objednavky), výchozí
  // hodnoty nových polí a čítač fakturaDalsi místo max+1 v prohlížeči.
  // Kolekce zůstávají lokální, do KOLEKCE_NAHORU se nepřidávají: sklad
  // by je neuměl spárovat se sloupci a synchronizace je jiná práce.
  // Verze 14 je BUSINESS vlna podruhé: sedm kolekcí z třináctky jde
  // konečně nahoru (KOLEKCE_NAHORU níž), náklad dostal nepovinnou vazbu
  // na zakázku, platba sazbu a základ DPH a nastavení sazbu a období
  // přiznání. Nic se nemaže, doplňují se jen výchozí hodnoty.
  // Verze 15 dává úkolu vazbu na zakázku a na klienta (mezera M15).
  // Do ní úkol nesl jenom text, prioritu, termín, hotovo a kdo, takže
  // se vazba na zakázku HÁDALA z textu podle jména klienta a názvu
  // zakázky (78-ukony.js, zakazkaUkolu) a odhad se v řádku přiznával
  // slovem guess. Obě pole jsou nepovinná a doplňuje se null.
  // Verze 16 je CRM vlna (docs/41-vlna18.md, C1): jedna nová kolekce
  // aktivity (deník kontaktů: hovor, schůzka, mail, poznámka, změna
  // stavu), na klientovi web a štítky a stav u karty, která ho neměla,
  // a na úkolu odkaz tvaru kolekce:id, aby připomínka byla úkol
  // a ne čtvrtá kolekce. Nic se nemaže, doplňují se jen výchozí hodnoty.
  // Číslo se zvedá zároveň s krokem v MIGRACE, jinak se při upgradu
  // IndexedDB přijde o data.
  // 17 slučuje kompatibilní pole schůzek a kampaní z druhé větve.
  // 18 je LinkedIn automatizace, větev automatizace-linkedin: pět
  // prázdných kolekcí li_* (účty, cíle, firmy, lidé, fronta). Nic se
  // nemaže, doplňují se jen výchozí hodnoty. Do KOLEKCE_NAHORU jdou až
  // samostatným commitem po spuštění migrací 0015 až 0017 Davidem.
  var VERZE = 19;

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

  // Jména fází jsou popisek na displeji, ne klíč v datech: zakázka nese
  // pořadové číslo (z.faze), takže je překlad výměna slova a nic jiného.
  // Slova drží glosář docs/21-slovnik.md, pořadí je závazné.
  var FAZE = ['inquiry', 'call', 'proposal', 'deposit', 'build',
              'handover', 'paid', 'care'];

  /** Od téhle fáze dál je práce hotová a dá se fakturovat. */
  var FAZE_PREDANO = FAZE.indexOf('handover');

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
      'App': 0,
      'Automatizace': 0,
      'Agent': 0,
      'LeadGen': 0,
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
  // ceník, daňový režim, limity a šablony checklistů. Zakázky,
  // klienti a peníze počkají, až je někdo zapíše.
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
        // Hodinovka tady stávala a 20. srpna ji David škrtl celou: po škrtu
        // hodin z 19. srpna z ní nepočítalo nic, byl to poslední zbytek
        // modelu, ve kterém se práce prodává po hodinách. Z uložených dat
        // ji maže migrace 11.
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
        // BUSINESS vlna 13. dphPlatce je přepínač s dopadem na runway:
        // plátce počítá odtok s DPH navíc, viz odtok() a modul cashflow.
        // fakturaDalsi je čítač číselné řady pro nepřihlášený přístroj:
        // přihlášený bere číslo ze sekvence v databázi (RPC
        // dalsi_cislo_faktury), nepřihlášený z tohohle čítače, nikdy
        // z maxima v prohlížeči, aby dvě vystavení nevrátila totéž.
        dphPlatce: false,
        // Sazba a období přiznání, vlna 16. Do vlny 16 byl dphPlatce
        // přepínač, který nic nepočítal: sazba nebyla nikde a platba
        // neměla ani základ, ani daň. Sazba je v procentech, protože
        // se tak píše na faktuře; 21 je základní sazba (snížená 12 je
        // v DPH_SAZBY, mění se u jednotlivé faktury, ne v nastavení).
        // Období je 'ctvrtleti' nebo 'mesic': určuje jen to, kolikrát
        // za rok se hlásí, na výši odvodu nemá vliv.
        dphSazba: 21,
        dphObdobi: 'ctvrtleti',
        fakturaDalsi: 0,
        skin: 'auto',
        zvuk: false,
        plochy: true,
        zamek: true,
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
        { id: 'web', nazev: 'Website launch', polozky: [
          { text: 'Redirect from the old address', done: false },
          { text: 'Certificate and domain', done: false },
          { text: 'Visitor analytics', done: false },
          { text: 'Form sends where it should', done: false },
          { text: 'Deposit and access handed over', done: false }
        ] },
        { id: 'agent', nazev: 'Agent deployment', polozky: [
          { text: 'Scope agreed in writing', done: false },
          { text: 'Test data from the client', done: false },
          { text: 'Token limits and costs', done: false },
          { text: 'Operator training', done: false },
          { text: 'What to do when the agent fails', done: false }
        ] },
        { id: 'audit', nazev: 'Technical audit', polozky: [
          { text: 'Access to systems', done: false },
          { text: 'Interview with the operator', done: false },
          { text: 'Report and recommendations', done: false }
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
      naklady: [],
      // BUSINESS vlna 13. Sedm nových kolekcí, všechny prázdné. Vlna 16
      // je posadila do KOLEKCE_NAHORU (viz tam), takže od téhle chvíle
      // jdou na server do tabulek z migrací 0007 a 0008 jako každá jiná
      // kolekce. Do vlny 16 byly lokální a to znamenalo, že se ztratily
      // při načtení stránky: na disk od vlny 13 nejde nic.
      // kontakty: osoby u klienta (klient, jmeno, role, mail, tel).
      // majetek: evidence s odpisem (nazev, cena, porizeno, odpisuLet).
      // smlouvy: registr (dodavatel, cena, vypoved, pripominka).
      // ukoly: todo s prioritou a deadlinem.
      // cesty: kilometrovník (datum, odkud, kam, km, ucel).
      // predplatne: náklady s datem další platby.
      // objednavky: vydané objednávky s číslem řady.
      // schuzky: schůzka s klientem (ERPNext appointment), kreslí ji
      //   Kalendar jako druh události vedle fázi a termínu. Pole klient
      //   a cas (od a do jako řetězce) jsou volitelná, vlna 17;
      //   tvar doplňuje migrace 14.
      // sekvence: šablony follow up sekvencí s kroky 1/7/14/30 (vlna 5).
      // seoData: záložka Web na Radaru, rank tracker a audit a odkazy
      //   a AI viditelnost (vlna 5, OpenSEO chování). Jmenuje se tak
      //   i v databázi: tabulka seodata, migrace 0010.
      kontakty: [],
      majetek: [],
      smlouvy: [],
      ukoly: [],
      cesty: [],
      predplatne: [],
      objednavky: [],
      // CRM vlna 18. Deník kontaktů, prázdný: řádek vzniká jedině tím,
      // že si ho člověk zapíše. Do KOLEKCE_NAHORU jde až samostatným
      // commitem po spuštění migrace 0012, viz tam.
      aktivity: [],
      // LinkedIn automatizace, větev automatizace-linkedin. Pět prázdných
      // kolekcí nad tabulkami li_* z migrací 0015 až 0017: účty, cíle
      // hledání, firmy, lidé a fronta úloh pro pomocníka. Řádek vzniká
      // jedině sběrem, založením nebo frontou, nikdy osivem.
      // Do KOLEKCE_NAHORU jdou až samostatným commitem po spuštění SQL
      // Davidem, viz aktivity výš: sklad by se jinak ptal na tabulky,
      // které nejsou, a položil by celé stahování.
      li_accounts: [],
      li_targets: [],
      li_companies: [],
      li_leads: [],
      li_jobs: []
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
  // Záznamy hodin v seznamu stávaly taky a odešly s evidencí hodin,
  // viz krok 10 v MIGRACE.
  var S_MAJITELEM = ['zakazky', 'sliby', 'zapisy', 'nabidky'];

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

  /* ZÁPADKA NA JEDNO ZAVOLÁNÍ. onblocked a onsuccess se NEVYLUČUJÍ:
     onblocked přijde, když v jiné kartě běží appka nad starší verzí
     databáze, a jakmile ta karta skončí, upgrade doběhne a nad TOUŽ
     žádostí se ozve i onsuccess. Bez západky se hotovo() zavolalo
     dvakrát a s ním celé pripoj(): podruhé se přečetl obsah IndexedDB
     a přepsal db, takže všechno, co člověk mezitím v appce napsal,
     zmizelo bez hlášky. Změřeno na dvou kartách nad verzí 10 a 11:
     hotovo() 2x, druhý běh zahodil zápis z první minuty.

     Zvítězí první odpověď, tedy null z onblocked, a appka jede dál
     nad localStorage. Je to poctivější než čekat na cizí kartu: kdyby
     ta zůstala otevřená, appka by se nenastartovala vůbec. */
  function otevriIDB(hotovo) {
    if (!window.indexedDB) { hotovo(null); return; }
    var zadost;
    var odpovezeno = false;
    function odpovez(v) {
      if (odpovezeno) return;
      odpovezeno = true;
      hotovo(v);
    }
    try { zadost = indexedDB.open(DB_JMENO, VERZE); } catch (e) { odpovez(null); return; }
    zadost.onupgradeneeded = function (e) {
      var d = e.target.result;
      if (!d.objectStoreNames.contains(SKLAD)) d.createObjectStore(SKLAD);
    };
    zadost.onsuccess = function () {
      // Spojení, které přijde pozdě, se musí ZAVŘÍT. Otevřená a nikým
      // nedržená databáze blokuje upgrade další kartě a je to táž past,
      // ze které jsme se právě dostali, jen o kolo dál.
      if (odpovezeno) { try { zadost.result.close(); } catch (e) {} return; }
      odpovez(zadost.result);
    };
    zadost.onerror = function () { odpovez(null); };
    zadost.onblocked = function () { odpovez(null); };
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

  /* ZÁPIS DO IndexedDB TU STÁVAL A ODEŠEL 31. SRPNA. Funkce pisIDB()
     zapisovala celou databázi do objektového úložiště; vlna 13 ji
     přestala volat, protože na disk nesmí obsah, a nechala ji tu ležet.
     Nikdo ji nevolal: změřeno hledáním jména pisIDB přes celé preview/,
     jediný výskyt byl její vlastní hlavička. Mrtvý kód, který umí uložit
     data na disk, je na tomhle místě horší než jinde: příště ho někdo
     najde a zavolá v dobré víře, že tudy cesta vede. Otevření
     (otevriIDB), čtení (ctiIDB) i vyprázdnění (zahodIDB) zůstávají,
     ta trojice se pořád používá na jedno poslední vyzvednutí. */

  function zLocalStorage() {
    try {
      var syrove = localStorage.getItem(KLIC);
      return syrove ? JSON.parse(syrove) : null;
    } catch (e) { return null; }
  }

  /* ============================================================
     DATA NA DISK UŽ NEJDOU, VLNA 13

     DAVIDOVO ZADÁNÍ z 31. srpna, doslova: "vsechna data ktera zadat do
     aplikace ja, nebo nekde jiny byly ulozene stale v databazi a kazdy
     uzivatel je videl, nic z dat se nesmi ukladat na pc."

     RUŠÍ TO ROZHODNUTÍ Z BACKLOGU. docs/16-backlog.md, bod 1 mezi
     potvrzenými rozhodnutími, říká "Supabase je zdroj pravdy, IndexedDB
     zůstává jako plnohodnotná místní kopie, takže appka jede dál i bez
     signálu". David to teď obrátil a je to jeho appka; zapisuje se to
     sem, ne aby se doktrína přepsala potichu.

     CO SE TÍM ZTRÁCÍ, POCTIVĚ. Appka přestává jet bez signálu. Kdo
     zapíše zakázku v metru, uvidí ji na displeji, ale do databáze
     odejde až se signálem, a když prohlížeč mezitím zavře, je pryč.
     Do téhle vlny by ji zachránila místní kopie; ta odchází.

     CO SE NEZTRÁCÍ. Data v paměti běžící appky zůstávají, jen se
     nezapisují na disk. Přístroj tedy funguje normálně po celou dobu,
     co je okno otevřené.

     CO NA DISKU ZŮSTÁVÁ. Trojí, a ani jedno není zadaná data:
       1. Relace přihlášení, tedy token Supabase. Bez něj by se člověk
          přihlašoval po každém načtení stránky.
       2. Volba vzhledu (Den, Noc, podle systému) a příznak, že člověk
          už viděl úvod. Je to nastavení PŘÍSTROJE, ne obsah, a musí
          platit dřív, než se stihne cokoliv stáhnout, jinak by appka
          při každém startu blikla Dnem.
       3. Nic dalšího.

     ČTE SE JEŠTĚ JEDNOU, PAK SE MAŽE. Kdo appku používal do téhle vlny,
     má data v IndexedDB a v localStorage. Zahodit je bez varování by
     znamenalo smazat lidem faktury, takže se při prvním startu po téhle
     změně naposledy přečtou, vyzvednou nahoru a teprve pak se místní
     kopie smaže. Dělá to vyzvedniAZahod() níž.
     ============================================================ */

  /* Klíč pro nastavení PŘÍSTROJE. Vlastní, aby se nedal splést s daty:
     co leží pod ním, není obsah, ale volba vzhledu a příznak úvodu. */
  var KLIC_ZARIZENI = KLIC + '-zarizeni';

  /* Klíče nastavení, které smí přežít na disku. Cokoli mimo tenhle
     seznam je obsah a na disk nesmí. Kdo sem přidá další jméno, ať
     nejdřív odpoví, jestli je to volba přístroje, nebo zadaná data. */
  var ZARIZENI_KLICE = ['skin', 'plochy', 'uvidel'];

  function doZarizeni(data) {
    try {
      var x = {};
      var n = (data && data.nastaveni) || {};
      ZARIZENI_KLICE.forEach(function (k) { if (n[k] !== undefined) x[k] = n[k]; });
      localStorage.setItem(KLIC_ZARIZENI, JSON.stringify(x));
    } catch (e) {}
  }

  function zeZarizeni() {
    try {
      var syrove = localStorage.getItem(KLIC_ZARIZENI);
      return syrove ? JSON.parse(syrove) : null;
    } catch (e) { return null; }
  }

  /* POLICE. Odkladiště záloh, které dřív ležely v localStorage pod
     vlastními klíči. Od vlny 13 nesmí obsah na disk vůbec, a záloha
     migrace je obsah: jsou to celé záznamy, jen odložené stranou.
     Drží se tedy v paměti okna a s oknem zmizí.

     Je to slabší pojistka, než byla, a schválně se to říká nahlas:
     dřív šla záloha dohledat i po zavření karty, teď jen do konce
     sezení. Výměnou za to nezůstane na disku ani jeden zákazník.
     Autoritativní kopie dat je databáze, takže pojistka proti špatné
     migraci má dneska jméno "stáhni to znovu". */
  var POLICE = {};

  function odloz(klic, x) { POLICE[klic] = x; }

  /** Co police drží. Vrací kopii, aby si ji nikdo nepřepsal pod rukama.
      Zatím to nikdo nečte a je to v pořádku: police je pojistka pro
      ruční prohlídku v konzoli, ne součástka obrazovky. */
  function zPolice(klic) { return klic ? POLICE[klic] : POLICE; }

  /* Místní kopie z doby před vlnou 13. Přečte se jednou a zahodí se,
     viz oddíl výš. Vrací data, nebo nic, když už žádná nejsou. */
  function vyzvedniAZahod() {
    var stara = zLocalStorage();
    try { localStorage.removeItem(KLIC); } catch (e) {}
    return stara;
  }

  /* ============================================================
     ZBYTEK PO VYMYŠLENÉM OSIVU, KTERÝ MIGRACI 8 UTEKL

     CO SE NAMĚŘILO. Osivo, které data.js vracelo do commitu a1eb281
     (11. srpna), nevyrábělo platby jen v literálu p1 az p4. Vedle nich
     stála smyčka "for (var m = 1; m <= 11; m++)", která ke každému
     z jedenácti archivních měsíců přidala JEDNU zaplacenou platbu
     s id 'pa' + m a JEDNU archivní zakázku s id 'z' + (19 - m). Ověřeno
     čtením zdroje: git show a1eb281^:preview/data.js, řádky 282 az 342,
     a totéž pak v preview/ukazka.js, dokud i ten soubor nezmizel.

     Migrace 8 mazala vymyšlené osivo podle přesných id a v poli platby
     má napsáno jenom ['p1','p2','p3','p4']. Jedenáct plateb pa1 az pa11
     a jedenáct zakázek z008 az z018 v ní tedy NENÍ a v přístrojích,
     které appku měly nainstalovanou před a1eb281, zůstaly ležet. Odtud
     odešly prvním srovnáním do Supabase a od té chvíle je vidí celý
     tým. David 31. srpna: "těch 11 payments, které ani jsem neudělal".
     Jedenáct sedí přesně, protože ta smyčka měla jedenáct otáček.

     JAK SE TA JEDENÁCTKA POZNÁ NA DISPLEJI, aniž by se kdokoli musel
     dívat do databáze. Částka nezávisí na dni instalace, počítá se
     jenom z pořadí v té smyčce, a číslo dokladu je 120 minus třikrát
     pořadí. Vyjde z toho tahle tabulka, přepočítaná ze smazaného
     osiva:

       pa1  z018  .../117   85 000      pa7   z012  .../099   97 000
       pa2  z017  .../114  101 000      pa8   z011  .../096   72 000
       pa3  z016  .../111   76 000      pa9   z010  .../093   88 000
       pa4  z015  .../108   91 000      pa10  z009  .../090  103 000
       pa5  z014  .../105  107 000      pa11  z008  .../087   78 000
       pa6  z013  .../102   82 000

     Všech jedenáct je ZAPLACENÝCH, každá spadá do jiného měsíce
     posledního roku a každá se rovná celé ceně své archivní zakázky.
     Kdo si tenhle rozklad chce ověřit, porovná čísla dokladů: jdou po
     třech dolů od 117 a takovou řadu člověk nevystaví.

     PROČ JDE MAZAT PODLE PŘESNÉHO ID, táž úvaha jako u kroku 8: skutečná
     id vyrábí novaId() jako prefix + Date.now().toString(36) + tři
     číslice, tedy dvanáct znaků s písmeny. 'pa1' ani 'z008' takhle
     vzniknout nemůže, a jediný kód, který je kdy vyrobil, je smazané
     osivo. Kolize proto není možná, není to odhad.

     SEZNAM STOJÍ MIMO MIGRACI, protože ho potřebují dvě různá místa
     a musí být obě z jednoho zdroje: krok 12 níž (data z ruky a stará
     místní kopie) a preview/sklad.js po každém stažení (řádky, které
     dneska leží v databázi). Kdyby si každý držel svůj vlastní opis,
     rozejdou se.
     ============================================================ */
  var OSIVO_ZBYTEK = {
    platby: ['pa1', 'pa2', 'pa3', 'pa4', 'pa5', 'pa6', 'pa7', 'pa8',
             'pa9', 'pa10', 'pa11'],
    zakazky: ['z008', 'z009', 'z010', 'z011', 'z012', 'z013', 'z014',
              'z015', 'z016', 'z017', 'z018']
  };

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
    //
    // Krok se nechává stát, i když pole tydenniStrop v kroku 10 zaniklo:
    // migrace je záznam o tom, čím data prošla, ne popis dneška. Přepsat
    // ho na prázdno by znamenalo, že se data z verze 4 přes pětku
    // proženou jinak, než se kdy proháněla.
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
    //
    // NÁHRADA ZA CHYBĚJÍCÍ CENÍK MUSÍ BÝT POLE. Do 30. srpna tu stálo
    // x.cenik = cenikOd(), jenže cenikOd() vrací OBJEKT (mapa typ práce
    // na cenu, data.js:129) a patří do nastaveni.cenik, ne na kořen.
    // Kořenový ceník je odjakživa POLE položek {id, nazev, cena,
    // jednotka}, viz osivo výš. Na dalším řádku se pak volalo .some()
    // nad objektem, což je TypeError, a protože migrace běží při načtení
    // souboru (db = migruj(zLocalStorage()) || osivo()), spadl celý
    // data.js a window.Etalon.data vůbec nevznikl. Ne prázdná obrazovka,
    // ale mrtvá appka.
    //
    // KOHO TO POTKALO, přepsáno 31. srpna: tady chvíli stálo, že vada
    // čeká na přístroje s daty ve verzi 6 a nižší, "kde kořenový ceník
    // osivo ještě nezakládalo". To není pravda a odporuje to odstavci
    // nad tímhle. Kořenový ceník stojí v osivu od PRVNÍHO commitu
    // data.js (da493ab, "Páteř: datové jádro", pole cenik se sedmi
    // položkami), takže v databázi, která vyrostla v téhle appce, pole
    // je vždycky a podmínka se nikdy nevyhodnotí jako pravda.
    //
    // Vada tedy čeká na data Z RUKY, a ta se sem dostanou dvěma cestami:
    // import zálohy, ve které někdo kořenový ceník smazal nebo přepsal
    // na objekt, a rozbitý zápis v localStorage. migruj() běží na obojím
    // (import_() a db = migruj(zLocalStorage()) || osivo()).
    // Změřeno na databázi {verze: 6, nastaveni.cenik: {Web: 24000}}:
    // před opravou "TypeError: x.cenik.some is not a function" a nula
    // exportovaných funkcí, po opravě ceník o 1 položce (c7) a druhý
    // průchod migrace beze změny.
    //
    // PROČ SI TOHO NIKDO NEVŠIML: z téhož důvodu. Zkušební osivo
    // i projdi.js jedou nad daty, kde kořenový ceník je, takže se
    // chybný řádek nespustil ani jednou.
    7: function (x) {
      if (!Array.isArray(x.cenik)) x.cenik = [];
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

       ZÁLOHA. Smazané se odkládá na polici v paměti, ne do dat appky:
       v datech by to zůstalo napořád a odešlo by to nahoru s nimi. Do
       localStorage taky ne, tam od vlny 13 obsah nesmí. Je to tedy
       pojistka na jedno sezení, ne navěky, viz POLICE výš. */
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
        odloz('osivo', zaloha);
      }
      return x;
    },

    /* 9: hodinový typ ceny zaniká. Pole cenaTyp mizí celé, ne jen jeho
       hodnota "hodinová": jednohodnotový přepínač je pozvánka, aby někdo
       hodinovou větev za půl roku napsal znovu. Ke sjednané částce vede
       od téhle chvíle jediná cesta, z.cena.

       PROČ TENHLE KROK MUSÍ MÍT NIŽŠÍ ČÍSLO NEŽ MIGRACE, KTERÁ
       Z ULOŽENÝCH DAT SMAŽE POLE zaznamy. Je to poslední místo v appce,
       které x.zaznamy ještě potřebuje: nevyfakturované minuty jsou to
       jediné, z čeho se dá cena bývalé hodinovky dopočítat. Pole maže
       krok 10 hned pod tímhle a obě změny odešly v jednom vydání. Kdyby
       se pořadí prohodilo, přišel by člověk na verzi 8 nejdřív o hodiny
       a teprve pak by se z nich měla počítat cena, tedy o peníze.

       PRAVIDLO. Zakázka, která hodinová nebyla, se nesmí dotknout ani
       o korunu, smaže se jí jen klíč cenaTyp. Hodinová dostane cenu
       jedině tehdy, když žádnou nemá, a jedině z peněz, které už
       v datech leží:

         cena = součet castka u vystavených plateb té zakázky
              + Math.round(nevyfakturované fakturovatelné minuty / 60 * sazba)

       Zaokrouhluje se jednou, nad celým součinem, přesně jako to dělala
       hodinová větev kFakturaci(). Fakturovatelná minuta je
       c.fakturovatelne && !c.fakturovano, tak jako to měla
       nevyfakturovaneMinuty(), dokud existovala.

       ČTYŘI PŘÍPADY, každý je v kódu vidět:
       A) pevná cena: smaže se cenaTyp a nic víc.
       B) hodinová, cena je nula, jsou platby nebo nevyfakturované
          hodiny: zapíše se cena podle vzorce.
       C) hodinová, cena je nula a není z čeho počítat: zůstane nula.
          Appka cenu neuhodne. z.odhad krát sazba je odhad, ne sjednaná
          cena, a takové číslo by šlo rovnou do Runway.
       D) hodinová a cena už není nula: NEPŘEPISUJE SE. Pole Cena na
          obrazovce Zakázka bylo živé pro každý typ, takže tam číslo
          napsané být mohlo a appka ho pro fakturaci ignorovala. Napsané
          číslo je tvrzení člověka a vyhrává nad dopočteným.

       PROČ SE TU NESMÍ ZAVOLAT kFakturaci() ani vystaveno() a proč se
       nesahá na db: migruj() se volá na startu appky v okamžiku, kdy je
       db ještě null, takže by to shodilo start. A na import_() je db sice vyplněné, jenže je to
       STARÁ databáze, takže by se cena importované zálohy počítala
       z cizích dat. To je horší než pád, protože si toho nikdo
       nevšimne. Migrace proto počítá výhradně nad x, vlastními cykly.

       IDEMPOTENCE. Hodinová zakázka se pozná jedině podle
       cenaTyp === 'hodinová' a klíč se maže hned, takže druhý průchod
       je bez účinku i při ručním zavolání MIGRACE[9] podruhé.
       Rozlišovat podle "cena je nula" by při druhém běhu sáhlo
       i na případ C.

       ZÁLOHA jde na polici pod VLASTNÍ jméno, ne pod to po migraci 8:
       při jednom průchodu z verze 7 na 9 by druhá záloha přemazala
       první. Ukládá se rozklad, ne jen výsledek, aby šlo dohledat, jak
       částka vznikla. Do dat appky záloha nepatří, tam by ležela
       napořád a odešla by nahoru s nimi. */
    9: function (x) {
      if (!Array.isArray(x.zakazky)) return x;

      // Hodinovka se čte z MIGROVANÝCH DAT, ne z nastavení appky: appka
      // ji od 20. srpna nezná vůbec (maže ji migrace 11) a tenhle krok
      // je poslední, kdo ji ještě potřebuje. Čte se tady a ne až
      // z hotového nastavení schválně: doplňování výchozích hodnot
      // nastavení běží v migruj() až PO smyčce migrací.
      //
      // Náhradní hodnota je NAPEVNO 1 200 Kč, ne odkaz do osiva. Osivo
      // ten klíč nemá a mít nebude, a hlavně: náhrada za chybějící
      // hodinovku se v historickém kroku nesmí hýbat, jinak by tatáž
      // záloha z ruky vyšla za rok s jinou cenou. 1 200 je číslo, se kterým
      // appka do 19. srpna počítala a se kterým se migrace 9 změřila
      // (docs/16-backlog.md, bod 3). Bez téhle pojistky by z dat z ruky
      // vypadla nula, tedy tiché snědení hodnoty neodfakturované práce,
      // nebo NaN v ceně.
      var sazba = Number(x.nastaveni && x.nastaveni.sazba);
      if (!isFinite(sazba) || sazba <= 0) sazba = 1200;

      // Přes Array.isArray, protože do migrace chodí i zálohy z ruky.
      var platby = Array.isArray(x.platby) ? x.platby : [];
      var zaznamy = Array.isArray(x.zaznamy) ? x.zaznamy : [];
      var zaloha = { kdy: new Date().toISOString(), sazba: sazba, zakazky: [] };

      x.zakazky.forEach(function (z) {
        if (!z || typeof z !== 'object') return;
        var hodinova = z.cenaTyp === 'hodinová';
        delete z.cenaTyp;
        // A) pevná cena. Ani koruna se nemění.
        if (!hodinova) return;

        var vyst = 0;
        platby.forEach(function (p) {
          if (p && p.zakazka === z.id && p.vystaveno) vyst += Number(p.castka) || 0;
        });
        var minut = 0;
        zaznamy.forEach(function (c) {
          if (c && c.zakazka === z.id && c.fakturovatelne && !c.fakturovano) {
            minut += Number(c.minuty) || 0;
          }
        });

        var cenaPred = Number(z.cena) || 0;
        var cenaPo = cenaPred;
        if (cenaPred > 0) {
          // D) člověk cenu napsal, dopočet ji nepřebije.
          cenaPo = cenaPred;
        } else if (vyst > 0 || minut > 0) {
          // B) cena vznikne z peněz, které v datech leží.
          cenaPo = vyst + Math.round(minut / 60 * sazba);
          z.cena = cenaPo;
        } else {
          // C) není z čeho počítat, zůstane nula. Doplní ji člověk.
          cenaPo = 0;
        }

        zaloha.zakazky.push({
          id: z.id, cislo: z.cislo, faze: z.faze,
          cenaPred: cenaPred, cenaPo: cenaPo, vystaveno: vyst, minuty: minut
        });
      });

      if (zaloha.zakazky.length) {
        odloz('cenatyp', zaloha);
      }
      return x;
    },

    /* 10: evidence hodin zaniká i v datech. Mizí pole zaznamy a
       nastaveni.tydenniStrop, tedy jediné dvě místa v uložené databázi,
       která o hodinách byla. David to zadal jednou větou: nikdo z nás
       nebude do faktury zapisovat hodiny ani je účtovat.

       POŘADÍ. Krok musí běžet AŽ PO devítce a v jednom vydání s ní.
       Devítka dopočítává bývalé hodinovce cenu z nevyfakturovaných
       minut, takže je to poslední čtenář pole zaznamy; kdyby se pole
       smazalo dřív, přišla by ta cena vniveč a lidem by zmizely peníze
       z výhledu. Smyčka v migruj() jde od nejnižšího čísla nahoru, takže
       na datech z verze 8 doběhne nejdřív 9 a teprve pak tenhle krok.

       PROČ TO MUSÍ BÝT MIGRACE A NE JEN ŠKRT V OSIVU. Osivo se nasadí
       jedině do prázdného úložiště. Kdo appku používá, ten nové osivo
       nikdy neuvidí a záznamy hodin by mu v datech ležely napořád: nikdo
       by je nečetl, ale exportovaly by se, synchronizovaly a při každém
       čtení by zabíraly místo. Mrtvé pole v datech je horší než mrtvý
       kód, protože mrtvý kód aspoň nikdo neposílá dál.

       ZÁLOHA jde na polici pod vlastní jméno, ne pod to po kroku 8 nebo
       9: při jednom průchodu z verze 7 na 10 by se ty tři zálohy
       přemazaly. Nezapisuje se do dat appky, tam by ležela napořád
       a odešla by nahoru s nimi. Ukládají se celé záznamy, ne jejich
       počet: kdyby se ukázalo, že se z nich mělo něco dopočítat, je
       z čeho.

       Prázdné pole se nezálohuje a pole se maže i tak. Záloha prázdna je
       jen položka na polici navíc. Idempotence stojí na delete: druhý
       průchod nemá co smazat, seznam je prázdný a záloha se nezapíše. */
    10: function (x) {
      var zaznamy = Array.isArray(x.zaznamy) ? x.zaznamy : [];
      if (zaznamy.length) {
        odloz('hodiny', {
          kdy: new Date().toISOString(),
          smazano: zaznamy.length,
          tydenniStrop: (x.nastaveni && x.nastaveni.tydenniStrop),
          zaznamy: zaznamy
        });
      }
      delete x.zaznamy;
      if (x.nastaveni && typeof x.nastaveni === 'object') {
        delete x.nastaveni.tydenniStrop;
      }
      return x;
    },

    /* 11: hodinovka zaniká i v datech. Mizí jediný klíč,
       nastaveni.sazba, a je to poslední hodina v uložené databázi.
       David to zadal 20. srpna jednou větou: je k ničemu, ať
       zmizí odevšad. Navazuje to na škrt hodin z 19. srpna, po kterém
       z ní nepočítalo nic: pole v Nastavení a v Prvním spuštění číslo
       jen uložilo a vypsalo zpátky.

       POŘADÍ. Krok musí běžet AŽ PO devítce. Devítka je poslední čtenář
       hodinovky v celé appce: dopočítává z ní bývalé hodinovce cenu
       z nevyfakturovaných minut, a čte ji z migrovaných dat, ne z db.
       Smyčka v migruj() jde od nejnižšího čísla nahoru, takže na datech
       z verze 8 doběhne nejdřív 9 a teprve pak tenhle krok. Kdyby se
       pořadí prohodilo, přišel by člověk o cenu bývalé hodinovky.

       ZÁLOHA SE NEDĚLÁ, a je to rozdíl proti krokům 8, 9 a 10. Ty mazaly
       záznamy, tedy data, ze kterých se něco počítalo. Tady odchází
       JEDNO ČÍSLO Z NASTAVENÍ, které nikdo nečte a které si člověk
       pamatuje. Zálohovat ho do localStorage by znamenalo nechat po
       hodinách stopu právě tam, odkud měly zmizet.

       PROČ TO MUSÍ BÝT MIGRACE A NE JEN ŠKRT V OSIVU. Osivo se nasadí
       jedině do prázdného úložiště. Kdo appku používá, tomu by klíč
       v datech ležel napořád: nikdo by ho nečetl, ale exportoval by se
       a synchronizoval nahoru. Mrtvé pole v datech je horší než mrtvý
       kód, protože mrtvý kód aspoň nikdo neposílá dál.

       Idempotence stojí na delete: druhý průchod nemá co smazat. Data
       z ruky nemusí mít nastavení vůbec, proto ta podmínka. */
    11: function (x) {
      if (x.nastaveni && typeof x.nastaveni === 'object') {
        delete x.nastaveni.sazba;
      }
      return x;
    },

    /* 12: dobrání zbytku po vymyšleném osivu. Co přesně zbylo a čím je
       to změřené, stojí v oddílu OSIVO_ZBYTEK nad MIGRACE; tenhle krok
       ten seznam jenom uklidí z dat.

       PROČ TO NESTAČÍ. Od vlny 13 není místní kopie autorita: příští
       stažení ze Supabase těch jedenáct plateb vrátí zpátky, protože
       v databázi pořád leží. Tenhle krok proto řeší jenom dvě cesty,
       kterými se zbytek do dat dostane MIMO databázi:
         a) stará místní kopie v IndexedDB, kterou pripoj() naposledy
            vyzvedne a zahodí,
         b) záloha z ruky, kterou někdo podá import_(); ta jde přes
            migruj() a bez tohohle kroku by jedenáct plateb obnovila
            a hlasitým zmen() rovnou poslala do databáze zpátky.
       Řádky, které v databázi UŽ leží, dobírá preview/sklad.js hned po
       stažení, protože jedině tam je fronta, kterou odejde náhrobek.

       ZÁLOHA jde na polici pod vlastní jméno, ne pod to po kroku 8: při
       jednom průchodu z verze 7 na 12 by druhá záloha přemazala první.
       Do dat appky nepatří, tam by ležela napořád a odešla by nahoru
       s nimi; do localStorage od vlny 13 nesmí vůbec.

       IDEMPOTENCE stojí na tom, že se maže podle uzavřeného seznamu id:
       druhý průchod nenajde nic a záloha se nezapíše.

       ZAKÁZKY SE MAŽOU TAKY, i když David mluvil jenom o platbách.
       Je to tentýž jeden vymyšlený archiv z téže smyčky a jejich cena
       jde přes kFakturaci() do Runway, tedy do čísla, podle kterého se
       rozhoduje o penězích. Nechat je stát by znamenalo smazat doklad
       a nechat svítit tržbu, ke které patřil. Kdo si je mezitím smazal
       ručně (zakázka mazání na obrazovce má, platba do dneška ne),
       tomu tenhle krok neudělá nic. */
    12: function (x) {
      var zaloha = { kdy: new Date().toISOString() };
      var smazano = 0;

      Object.keys(OSIVO_ZBYTEK).forEach(function (pole) {
        if (!Array.isArray(x[pole])) return;
        var jde = OSIVO_ZBYTEK[pole];
        var pryc = x[pole].filter(function (z) { return z && jde.indexOf(z.id) >= 0; });
        if (!pryc.length) return;
        zaloha[pole] = pryc;
        smazano += pryc.length;
        x[pole] = x[pole].filter(function (z) { return !z || jde.indexOf(z.id) < 0; });
      });

      if (smazano) {
        zaloha.smazano = smazano;
        odloz('osivoZbytek', zaloha);
      }
      return x;
    },

    /* 13: BUSINESS vlna. Jenom výchozí hodnoty, nic se nemění ani nemaže:
       kdo pole má, tomu zůstane, kdo ne, dostane prázdno nebo nulu.
       Idempotence stojí na tom, že se sahá jen na undefined: druhý
       průchod nenajde nic k doplnění. Nové kolekce na kořeni, dva nové
       klíče v nastavení a výchozí hodnoty u záznamů, které už leží
       v datech (klienti, zakázky, nabídky, platby, náklady).

       fakturaDalsi se dopočte z maxima, které v platbách leží, a to
       JEDNOU, tady: od téhle chvíle roste čítačem v mistniCislo() a
       maximum v prohlížeči už nikdo nehledá. */
    13: function (x) {
      ['kontakty', 'majetek', 'smlouvy', 'ukoly', 'cesty',
       'predplatne', 'objednavky'].forEach(function (k) {
        if (!Array.isArray(x[k])) x[k] = [];
      });
      x.nastaveni = objekt(x.nastaveni);
      if (x.nastaveni.dphPlatce === undefined) x.nastaveni.dphPlatce = false;
      if (!isFinite(Number(x.nastaveni.fakturaDalsi)) ||
          Number(x.nastaveni.fakturaDalsi) < 0) {
        var nej = 0;
        (Array.isArray(x.platby) ? x.platby : []).forEach(function (p) {
          var c = p ? parseInt(String(p.cislo).split('/')[1], 10) : 0;
          if (isFinite(c) && c > nej) nej = c;
        });
        x.nastaveni.fakturaDalsi = nej + 1;
      }
      (Array.isArray(x.klienti) ? x.klienti : []).forEach(function (k) {
        if (!k || typeof k !== 'object') return;
        if (k.sla === undefined) k.sla = '';
        if (k.hodnoceni === undefined) k.hodnoceni = 0;
        if (k.gdpr === undefined) k.gdpr = false;
      });
      (Array.isArray(x.zakazky) ? x.zakazky : []).forEach(function (z) {
        if (!z || typeof z !== 'object') return;
        if (z.zdroj === undefined) z.zdroj = '';
        if (z.provize === undefined) z.provize = 0;
        if (z.doporucitel === undefined) z.doporucitel = '';
        if (z.vyhra === undefined) z.vyhra = '';
      });
      (Array.isArray(x.nabidky) ? x.nabidky : []).forEach(function (n) {
        if (!n || typeof n !== 'object') return;
        if (n.sablona === undefined) n.sablona = '';
        if (n.followup === undefined) n.followup = '';
      });
      (Array.isArray(x.platby) ? x.platby : []).forEach(function (p) {
        if (!p || typeof p !== 'object') return;
        if (p.upominka === undefined) p.upominka = 0;
        if (p.dph === undefined) p.dph = 0;
      });
      (Array.isArray(x.naklady) ? x.naklady : []).forEach(function (n) {
        if (!n || typeof n !== 'object') return;
        if (n.dalsi === undefined) n.dalsi = '';
        if (n.predplatne === undefined) n.predplatne = false;
      });
      return x;
    },

    /* 14: BUSINESS vlna podruhé. Zase jen výchozí hodnoty, nic se nemění
       ani nemaže, a zase se sahá jedině na undefined, takže je druhý
       průchod prázdný.

       Náklad dostane zakazka (null, ne prázdný řetězec: je to cizí klíč
       a null znamená "k žádné zakázce", kdežto '' by byl odkaz na řádek
       s prázdným id). Platba dostane sazbu a základ: dph už tam od
       třináctky je, ale sama o sobě je to částka bez věty, ze které
       vznikla. Základ se u starých plateb dopočítá jako castka minus
       dph, což u nulové daně vyjde na celou částku, tedy přesně to, co
       o faktuře neplátce platí. Sazba zůstává nula, protože faktura,
       kterou vystavil neplátce, žádnou sazbu nenesla.

       Nastavení dostane sazbu 21 a čtvrtletní období. Není to
       předpoklad o tom, že David je plátce: dphPlatce zůstává, jak je,
       a sazba se použije až tehdy, když se přepne. */
    14: function (x) {
      (Array.isArray(x.naklady) ? x.naklady : []).forEach(function (n) {
        if (!n || typeof n !== 'object') return;
        if (n.zakazka === undefined) n.zakazka = null;
      });
      (Array.isArray(x.platby) ? x.platby : []).forEach(function (p) {
        if (!p || typeof p !== 'object') return;
        if (p.dph === undefined) p.dph = 0;
        if (p.sazba === undefined) p.sazba = 0;
        if (p.zaklad === undefined) {
          var c = Number(p.castka);
          var d = Number(p.dph);
          p.zaklad = (isFinite(c) ? c : 0) - (isFinite(d) ? d : 0);
        }
      });
      x.nastaveni = objekt(x.nastaveni);
      if (x.nastaveni.dphSazba === undefined) x.nastaveni.dphSazba = 21;
      if (x.nastaveni.dphObdobi === undefined) x.nastaveni.dphObdobi = 'ctvrtleti';
      return x;
    },

    /* 15: úkol dostane zakázku a klienta (mezera M15). Zase jen výchozí
       hodnoty, zase se sahá jedině na undefined, takže druhý průchod
       nemá co dělat.

       NULL, NE PRÁZDNÝ ŘETĚZEC, a ze stejného důvodu jako u naklad
       .zakazka ze čtrnáctky: jsou to cizí klíče, null znamená "k žádné
       zakázce", kdežto '' by byl odkaz na řádek s prázdným id.

       PROČ SE VAZBA NEDOPOČÍTÁVÁ Z TEXTU. Uhodnout ji podle jména
       klienta v textu úkolu by šlo, dělá to dneska renderer
       (78-ukony.js, zakazkaUkolu), a právě proto se to sem nesmí
       přepsat: odhad kreslený na obrazovce se dá poznat a opravit,
       kdežto odhad zapsaný do dat je od té chvíle k nerozeznání od
       údaje, který tam někdo napsal sám. Migrace zapíše null a hádat
       může dál ten, kdo hádání přizná. */
    15: function (x) {
      (Array.isArray(x.ukoly) ? x.ukoly : []).forEach(function (u) {
        if (!u || typeof u !== 'object') return;
        if (u.zakazka === undefined) u.zakazka = null;
        if (u.klient === undefined) u.klient = null;
      });
      return x;
    },

    /* 16: CRM vlna (docs/41-vlna18.md, oddíl 3.4, C1). Zase jen výchozí
       hodnoty a zase jedině na undefined, takže druhý průchod nic nemění;
       hlídá to úkon projdi.js "migrace 16 doplní výchozí hodnoty a druhý
       průchod nic nemění" porovnáním JSON.stringify před a po.

       aktivity je nová kolekce, prázdná. Klient dostane web ('' je
       dovolené prázdno, jinak https hostname bez cesty, viz webKlienta())
       a stitky (pole slov). Úkol dostane odkaz ('' nebo kolekce:id):
       připomínka ke slibu nebo k nabídce je úkol, který na ně ukazuje,
       ne čtvrtá kolekce vedle úkolů.

       STAV KARTY BEZ STAVU JE klient, NE lead. Lead zakládá jedině
       prijmiNalez() a ten stav píše od vlny 16; karta bez stavu je tedy
       karta, kterou David zapsal sám rukou, a to je klient. Kdyby se tu
       dosadil lead, vyrostla by fronta leadů z lidí, kteří už platí. */
    16: function (x) {
      if (x.aktivity === undefined) x.aktivity = [];
      (Array.isArray(x.klienti) ? x.klienti : []).forEach(function (k) {
        if (!k || typeof k !== 'object') return;
        if (k.web === undefined) k.web = '';
        if (k.stitky === undefined) k.stitky = [];
        if (k.stav === undefined) k.stav = 'klient';
      });
      (Array.isArray(x.ukoly) ? x.ukoly : []).forEach(function (u) {
        if (!u || typeof u !== 'object') return;
        if (u.odkaz === undefined) u.odkaz = '';
      });
      return x;
    },
    17: function (x) {
      (Array.isArray(x.schuzky) ? x.schuzky : []).forEach(function (s) {
        if (!s || typeof s !== 'object') return;
        if (s.klient === undefined) s.klient = null;
        if (s.cas === undefined) s.cas = null;
      });
      (Array.isArray(x.nabidky) ? x.nabidky : []).forEach(function (n) {
        if (n && n.kampan === undefined) n.kampan = '';
      });
      return x;
    },

    // 18: LinkedIn automatizace. Pět nových kolekcí, všechny prázdné:
    // řádek vzniká jedině sběrem, založením nebo frontou. Krok jen
    // doplňuje, co chybí, a ničeho hotového se nedotýká.
    18: function (x) {
      ['li_accounts', 'li_targets', 'li_companies', 'li_leads', 'li_jobs'].forEach(function (k) {
        if (!Array.isArray(x[k])) x[k] = [];
      });
      return x;
    },

    /* 19: LinkedIn automatizace, větev automatizace-linkedin. Pět nových
        kolekcí, všechny prázdné: řádek vzniká jedině sběrem, založením
        nebo frontou. Krok jen doplňuje, co chybí, a ničeho hotového se
        nedotýká. */
    19: function (x) {
      ['li_accounts', 'li_targets', 'li_companies', 'li_leads', 'li_jobs'].forEach(function (k) {
        if (!Array.isArray(x[k])) x[k] = [];
      });
      return x;
    }
  };

  /** Vymetení zbytku po osivu z DAT, KTERÁ UŽ V APPCE BĚŽÍ. Krok 12
      migrace na běžící data nedosáhne: migruje se jednou, při startu,
      a stažení z databáze přijde až po něm.

      Volá to preview/sklad.js po každém stažení, hlasitým zápisem: díky
      tomu spadne zmizelý záznam do fronty jako náhrobek, sklad ho pošle
      jako PATCH smazano = true a řádek přestane existovat CELÉMU TÝMU,
      ne jenom tady. To je jediná cesta, jak se těch jedenáct plateb
      dostane ze Supabase pryč bez ručního zásahu do databáze.

      Vrací počet smazaných záznamů, aby volající věděl, jestli se něco
      stalo, a nemusel to počítat podruhé. Nula je běžný stav: na
      přístroji, který osivo nikdy neviděl, se tahle funkce jen podívá
      a mlčky se vrátí. */
  function vymetOsivo() {
    if (!db) return 0;
    var zaloha = { kdy: new Date().toISOString() };
    var smazano = 0;

    Object.keys(OSIVO_ZBYTEK).forEach(function (pole) {
      if (!Array.isArray(db[pole])) return;
      var jde = OSIVO_ZBYTEK[pole];
      db[pole].forEach(function (z) {
        if (z && jde.indexOf(z.id) >= 0) {
          if (!zaloha[pole]) zaloha[pole] = [];
          zaloha[pole].push(z);
          smazano++;
        }
      });
    });
    if (!smazano) return 0;

    // Záloha se odkládá PŘED zápisem: police drží záznamy tak, jak
    // vypadaly, a zmen() je hned nato z db vyhodí.
    zaloha.smazano = smazano;
    odloz('osivoZbytek', zaloha);
    zmen(function (d) {
      Object.keys(OSIVO_ZBYTEK).forEach(function (pole) {
        if (!Array.isArray(d[pole])) return;
        var jde = OSIVO_ZBYTEK[pole];
        d[pole] = d[pole].filter(function (z) {
          return !(z && jde.indexOf(z.id) >= 0);
        });
      });
    });
    return smazano;
  }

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
    // limit DPH nebo ceník a nová verze mu je nesmí vrátit na výchozí.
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
        // POSLEDNÍ ČTENÍ ZE STARÉ MÍSTNÍ KOPIE. Od vlny 13 není
        // IndexedDB úložištěm dat (viz oddíl DATA NA DISK UŽ NEJDOU);
        // otevírá se jedině proto, aby se z ní vyzvedlo, co v ní po
        // předchozích verzích zůstalo, a hned se zahodila. Kdo appku
        // otevírá poprvé, nenajde tam nic a tahle větev neudělá nic.
        //
        // BERE SE JEN TO, CO JE VĚTŠÍ. Rychlý start už mohl vyzvednout
        // kopii z localStorage; kdyby se přes ni nasadila starší kopie
        // z IndexedDB, byl by to krok zpátky. Rozhoduje počet záznamů,
        // ne datum: datum zápisu se nikde nedrží.
        if (x && kusu(x) > kusu(db)) db = x;
        if (x) zahodIDB();
        // Stín se zahazuje, protože se právě mohla vyměnit celá
        // databáze. Kdyby zůstal ten z rychlého startu, porovnával by se
        // nový obsah proti staré kopii a rozdíl by šel do fronty jako
        // změna, která se nestala; v nejhorším i jako náhrobek.
        stin = null;
        pripojeno = true;
        hotovo(db);
      });
    });
  }

  /** Kolik záznamů dohromady, přes všechny kolekce. Slouží jedině
      k rozhodnutí, která ze dvou starých kopií je ta plnější. */
  function kusu(x) {
    if (!x) return -1;
    var n = 0;
    Object.keys(x).forEach(function (k) {
      if (k.charAt(0) === '_') return;
      if (Object.prototype.toString.call(x[k]) === '[object Array]') n += x[k].length;
    });
    return n;
  }

  /** Vyprázdní starou místní kopii v IndexedDB. Volá se jednou, hned po
      tom, co se z ní vyzvedlo, co v ní bylo. */
  function zahodIDB() {
    if (!idb) return;
    try {
      var t = idb.transaction(SKLAD, 'readwrite');
      t.objectStore(SKLAD).clear();
    } catch (e) {}
  }

  /* HLÁŠKA O NEZDAŘENÉM ZÁPISU TU STÁVALA A ODEŠLA 31. SRPNA spolu
     s pisIDB() výš. Funkce hlasNezdar() říkala do konzole "data zůstala
     jen v localStorage" a do rámu "Saving to device storage failed",
     tedy dvě věty o úložišti přístroje jako o místě, kde data leží.
     Od vlny 13 tam neleží žádná a volal ji jedině zápis, který zmizel:
     změřeno hledáním jména hlasNezdar přes celé preview/, jediné dva
     výskyty byly její vlastní hlavička a tělo. Věta, která lže
     o úložišti, je špatná i v mrtvém kódu, protože jednou ji někdo
     najde a zapojí zpátky.

     Poctivě o hranici: nezdar zápisu se od téhle chvíle nehlásí,
     a nemá co hlásit. Na disk jde jedině doZarizeni(), tedy vzhled
     a příznak úvodu, a to je volba přístroje. Když se nezapíše,
     appka příště blikne Dnem; ztratit se nemá co, protože jediná
     trvalá kopie dat je databáze. */

  function uloz() {
    // NA DISK JDE JEN NASTAVENÍ PŘÍSTROJE, viz oddíl DATA NA DISK UŽ
    // NEJDOU výš. Zápis dat do IndexedDB i celého objektu do
    // localStorage odsud zmizel vlnou 13; zůstala jedna řádka, která
    // uloží vzhled a příznak úvodu, tedy dvě volby, bez kterých by
    // appka při každém startu blikla Dnem a znovu nabídla průvodce.
    //
    // ODLOŽENÍ O 120 ms ZŮSTÁVÁ, i když se ukládají dva klíče a ne celá
    // databáze. Zmen() se volá po každém úhozu do pole a setItem je
    // synchronní zápis do localStorage: bez téhle prodlevy by psaní
    // jména klienta znamenalo jeden zápis na písmeno.
    clearTimeout(zapisCeka);
    zapisCeka = setTimeout(function () {
      doZarizeni(db);
    }, 120);
  }

  /** Jediná cesta, jak se data mění. Uloží, zapíše rozdíl do fronty pro
      databázi a řekne to obrazovkám.

      Druhý parametr je JEDINĚ pro preview/sklad.js: tise === true znamená
      "tenhle zápis přišel ze serveru, nevracej ho nahoru". Volání z appky
      ho nikdy nedávají a nemají. Viz oddíl FRONTA ZMĚN níž. */
  function zmen(fn, tise) {
    // Stín se staví PŘED zápisem, ne až po něm. Kdyby se stavěl až
    // potom, byl by v něm už i ten zápis, rozdíl by vyšel nulový a
    // PRVNÍ ZMĚNA PO KAŽDÉM SPUŠTĚNÍ APPKY by se nahoru nikdy
    // nedostala. Změřeno: bez tohohle řádku zůstala nová karta klienta
    // navždycky jen v přístroji a druhá změna už se propsala, takže by
    // se to hledalo hrozně dlouho.
    pripravStin();
    var vysledek = fn ? fn(db) : null;
    srovnejStin(tise);
    uloz();
    posluchaci.forEach(function (f) { f(db); });
    return vysledek;
  }

  function pri(zmena) { posluchaci.push(zmena); }

  // ============================================================
  // FRONTA ZMĚN PRO DATABÁZI
  //
  // Krok 14 z okruhu Databáze. Odesílá preview/sklad.js, tenhle oddíl
  // jen VÍ, co se změnilo. Dělba je záměrná: data.js nesmí umět síť,
  // protože je to smlouva o datech a musí jet i v sestavení, ve kterém
  // sklad vůbec není.
  //
  // PROČ JEDNO MÍSTO A NE ČTYŘICET ŠEST. Do dat se v celé appce zapisuje
  // jedinou cestou, funkcí zmen(). Zakládat frontu u každého úkonu zvlášť
  // by znamenalo desítky míst, kde se na to dá zapomenout, a zapomenutý
  // zápis je záznam, který se nahoru nikdy nedostane a nikdo si toho
  // nevšimne. Proto se po každém zápisu porovná devět kolekcí proti
  // stínové kopii v paměti a rozdíl padne do db._fronta.
  //
  // ČÍSLO JE ZMĚŘENÉ, NE OPSANÉ. Zadání kroku 14 mluví o 391 voláních
  // zmen(). Přepočítáno regulárním výrazem přes celý preview/ (mimo brány
  // projdi, check, stul a dev, které zapisují jen do zkušebních dat) jich
  // je 46: 23 v data.js a 23 v modulech. Číslo 391 nejspíš počítalo něco
  // jiného, například všechny cesty ČTENÍ devíti kolekcí, kterých je 167.
  // Na rozhodnutí to nic nemění, jen se tu nemá stát, že se ve stálém
  // komentáři usadí cizí číslo, které nikdo nepřepočítal.
  //
  // CENA TOHO ROZHODNUTÍ, POCTIVĚ. Porovnání je JSON.stringify nad každým
  // záznamem devíti kolekcí při každém zápisu. Na Davidových datech (řádově
  // stovky záznamů) je to zlomek milisekundy, na deseti tisících záznamů by
  // to začalo být znát. Kdyby se to jednou stalo, řeší se to otiskem jen nad
  // kolekcí, jejíž délka se hnula, ne rozsypáním fronty do všech zápisů.
  //
  // FRONTA SE PLNÍ JEDINĚ PŘIHLÁŠENÉMU. Přístroj, který k databázi nikdy
  // přihlášený nebyl, nemá kam odesílat, a fronta rostoucí nikam jsou jen
  // data, která nikdo nikdy nepřečte. První přihlášení řeší nabídka
  // prvního srovnání (krok 16), ne fronta.
  //
  // FRONTA BYDLÍ V DATECH, ne ve vlastním klíči localStorage. Musí přežít
  // restart appky i pád prohlížeče a data se do IndexedDB ukládají tak jako
  // tak; druhé úložiště by znamenalo dvě věci, které se umí rozejít. Klíč
  // začíná podtržítkem, protože to není evidence, je to provozní stav.
  //
  // KLÍČE _fronta A _sklad SE NEZAKLÁDAJÍ V OSIVU a je to podmínka, ne
  // úklid: prázdná appka JE osivo a preview/projdi.js porovnává klíč po
  // klíči tvar zkušebních dat proti tvaru prázdné appky. Klíč, který má
  // jedna strana a druhá ne, je tam hlášený jako chyba. Zakládají se proto
  // až tehdy, když je co zapsat, tedy nikdy v průchodu, který se
  // nepřihlašuje.
  // ============================================================

  // Kolekce, které jdou nahoru, V POŘADÍ ODESLÁNÍ. Pořadí není libovolné:
  // zakazky.klient je cizí klíč do klienti a platby.zakazka do zakazky
  // (migrace 0001), takže klient musí být na serveru dřív než jeho zakázka.
  // Jména kolekcí se rovnají jménům tabulek, převod tvaru dělá sklad.js.
  // schuzky a sekvence přibyly ve vlně 17: tabulky stojí v migraci 0010
  // a k nim patří i indexy na klienta a den, takže cizí klíče nemusí
  // držet pořadí. seoData tady NENI a nikdy nebude: je to jeden objekt,
  // ne pole záznamů, a sklad ji odesílá zvlášť jako jediný řádek
  // seodata, viz sklad.js.
  var KOLEKCE_NAHORU = ['klienti', 'zakazky', 'platby', 'sliby', 'zapisy',
                        'nabidky', 'naklady', 'rozhodnuti', 'checklisty',
                        // Sedm kolekcí BUSINESS vlny. Do vlny 16 tenhle
                        // řádek chyběl a stálo to celou vlnu 15: kolekce
                        // se nesynchronizovaly, na disk od vlny 13 nejde
                        // nic, takže smlouva zapsaná v pondělí byla
                        // v úterý pryč. Tabulky pro ně stojí od migrací
                        // 0007 a 0008, sloupce drží SLOUPCE_NAHORU níž.
                        // kontakty jdou až za klienty kvůli cizímu klíči
                        // kontakty.klient, zbytek na ničem nevisí.
                        'kontakty', 'smlouvy', 'majetek', 'ukoly',
                        'cesty', 'predplatne', 'objednavky', 'schuzky', 'sekvence',
                        // LinkedIn automatizace, větev automatizace-linkedin, tabulky li_*
                        // z migrací 0015 až 0017. Jdou nahoru i dolu, překlad
                        // strojí sklad, nic se nehazí.
                        'li_accounts', 'li_targets', 'li_companies', 'li_leads', 'li_jobs'];
  // 'aktivity' TU SCHVÁLNĚ NEJSOU. Tabulka vzniká migrací 0012 a tu
  // spouští David rukou; dokud neběží, šel by každý zápis do fronty
  // a fronta by rostla bez odeslání, přesně jako ve vlně 15. Pořadí je
  // tvrdé (docs/41-vlna18.md, oddíl 6, bod 8): nasadit appku s VERZE 16,
  // spustit SQL, pak samostatný commit, který sem 'aktivity' připíše
  // (za 'kontakty', kvůli cizímu klíči aktivity.klient). Do té doby
  // leží aktivity jen v úložišti prohlížeče a v záloze export().

  // SLOUPCE SEDMI NOVÝCH KOLEKCÍ. Smlouva o tvaru řádku, ne převod:
  // převádí preview/sklad.js, tenhle soubor nesmí umět síť a nesmí
  // znát PostgREST. Devět starých kolekcí má ve skladu převod rozepsaný
  // ručně, protože se každá v něčem liší; sedm nových se neliší v ničem,
  // takže by ručně rozepsaných sedm kusů byla jen sedmerá příležitost
  // splést se. Odsud si sklad postaví nahoru() i dolu() jedním strojem.
  //
  // Tvar položky: s je sloupec v databázi (VŽDYCKY MALÝMI PÍSMENY,
  // Postgres nekóduje velká bez uvozovek), p je pole v záznamu appky
  // (když chybí, jmenuje se stejně jako sloupec) a t je typ převodu:
  //   text  řetězec, prázdno je ''
  //   cislo číslo, prázdno je null
  //   den   datum YYYY-MM-DD, prázdno je NULL (sloupec date '' neunese)
  //   odkaz cizí klíč, prázdno je NULL
  //   ano   boolean
  // Co v seznamu není, jde do data jsonb, jako u starých kolekcí.
  //
  // JEDINÝ ROZCHOD PROTI MIGRACÍM 0007 A 0008: úkol má v appce hotovo
  // jako ANO/NE (70-terminy.js:588, ukSpln() ho překlápí), kdežto
  // migrace 0007 má sloupec hotovo typu date, tedy den splnění. Sloupec
  // se nemění, ANO/NE dostalo vlastní sloupec splneno z migrace 0010
  // a hotovo zůstává volné pro den splnění, až ho appka začne zapisovat.
  var SLOUPCE_NAHORU = {
    kontakty: [
      { s: 'klient', t: 'odkaz' }, { s: 'jmeno', t: 'text' },
      { s: 'role', t: 'text' }, { s: 'mail', t: 'text' },
      { s: 'tel', t: 'text' }
    ],
    smlouvy: [
      { s: 'druh', t: 'text' }, { s: 'dodavatel', t: 'text' },
      { s: 'nazev', t: 'text' }, { s: 'cena', t: 'cislo' },
      { s: 'zacatek', t: 'den' }, { s: 'konec', t: 'den' },
      { s: 'vypoved', t: 'cislo' }, { s: 'poznamka', t: 'text' }
    ],
    majetek: [
      { s: 'nazev', t: 'text' }, { s: 'cena', t: 'cislo' },
      { s: 'porizeno', t: 'den' }, { s: 'let', t: 'cislo' }
    ],
    // zakazka a klient přibyly vlnou 16 (mezera M15) a jsou to cizí
    // klíče, tedy typ odkaz: prázdno musí nahoru jako NULL, ne jako '',
    // jinak by cizí klíč řádek odmítl. Sloupce k nim zakládá migrace
    // 0011, obojí "on delete set null": smazaná zakázka nemá brát úkol
    // s sebou, úkol přežije zakázku, ke které patřil.
    ukoly: [
      { s: 'text', t: 'text' }, { s: 'priorita', t: 'cislo' },
      { s: 'deadline', t: 'den' }, { s: 'splneno', p: 'hotovo', t: 'ano' },
      { s: 'kdo', t: 'text' },
      { s: 'zakazka', t: 'odkaz' }, { s: 'klient', t: 'odkaz' }
    ],
    cesty: [
      { s: 'datum', t: 'den' }, { s: 'odkud', t: 'text' },
      { s: 'kam', t: 'text' }, { s: 'km', t: 'cislo' },
      { s: 'ucel', t: 'text' }, { s: 'sazba', t: 'cislo' },
      { s: 'kdo', t: 'text' }
    ],
    predplatne: [
      { s: 'nazev', t: 'text' }, { s: 'castka', t: 'cislo' },
      { s: 'dalsi', t: 'den' }, { s: 'poznamka', t: 'text' }
    ],
    objednavky: [
      { s: 'cislo', t: 'text' }, { s: 'dodavatel', t: 'text' },
      { s: 'castka', t: 'cislo' }, { s: 'datum', t: 'den' },
      { s: 'stav', t: 'text' }, { s: 'poznamka', t: 'text' }
    ],
    // Deník kontaktů, CRM vlna 18, tabulka z migrace 0012. Sloupce
    // malými písmeny (dalsikrok, dalsikdy), pole v appce velbloudem,
    // proto p. Tři cizí vazby jsou typ odkaz, tedy prázdno jde nahoru
    // jako NULL: klient je cizí klíč v databázi, zakazka, kontakt a zapis
    // jsou jen id bez omezení, ale '' by byl odkaz na řádek s prázdným
    // id, viz úvaha u ukoly. Seznam se porovnává proti 0012 položku po
    // položce skriptem ve scratchpadu (0 rozdílů, 4. 9. 2026); převodník
    // si z něj sklad.js postaví strojem, takže až 'aktivity' přibudou do
    // KOLEKCE_NAHORU, není ve skladu co psát.
    aktivity: [
      { s: 'klient', t: 'odkaz' }, { s: 'zakazka', t: 'odkaz' },
      { s: 'kontakt', t: 'odkaz' }, { s: 'druh', t: 'text' },
      { s: 'smer', t: 'text' }, { s: 'kdy', t: 'den' },
      { s: 'cas', t: 'text' }, { s: 'text', t: 'text' },
      { s: 'dalsikrok', p: 'dalsiKrok', t: 'text' },
      { s: 'dalsikdy', p: 'dalsiKdy', t: 'den' },
      { s: 'zapis', t: 'odkaz' }, { s: 'kdo', t: 'text' }
    ],
    // LinkedIn automatizace, větev automatizace-linkedin, tabulky li_*
    // z migrací 0015 až 0017. Mapují se jen skaláry, které píše appka:
    // pole (segments, keywords, regions, nace_prefixes, countries)
    // a payload fronty cestují v data jsonb samy, stroj je tam dá
    // i vezme bez jediného řádku navíc. Sloupečky, které píše jen
    // pomocník (časové značky akcí, worker_seen_at, worker_status,
    // attempts, last_error, started_at, finished_at), tu SCHVÁLNĚ
    // NEJSOU: stroj posílá celé řádky a appka by mu je přepsala starou
    // kopií. Čtou se přímým dotazem v modulu, nikdy skladem, viz
    // hlavička migrace 0015. Sdílené sloupce (stage, status) mapují
    // oba: po každém odeslání běží stažení, takže okno závodu je
    // vteřinové a F5 ho pomocník ještě zúží opravou při čtení.
    li_accounts: [
      { s: 'label', t: 'text' }, { s: 'active', t: 'ano' },
      { s: 'autopilot', t: 'ano' }
    ],
    li_targets: [
      { s: 'label', t: 'text' }, { s: 'segment', t: 'text' },
      { s: 'pain', t: 'text' }, { s: 'active', t: 'ano' }
    ],
    li_companies: [
      { s: 'name', t: 'text' }, { s: 'name_norm', t: 'text' },
      { s: 'country', t: 'text' }, { s: 'segment', t: 'text' },
      { s: 'target', t: 'odkaz' }, { s: 'ico', t: 'text' },
      { s: 'nace', t: 'text' }, { s: 'region', t: 'text' },
      { s: 'city', t: 'text' }, { s: 'job_title', t: 'text' },
      { s: 'job_url', t: 'text' }, { s: 'job_salary_min', t: 'cislo' },
      { s: 'job_posted', t: 'den' }, { s: 'score', t: 'cislo' },
      { s: 'excluded', t: 'ano' }, { s: 'excluded_why', t: 'text' }
    ],
    li_leads: [
      { s: 'company_id', t: 'odkaz' }, { s: 'full_name', t: 'text' },
      { s: 'title', t: 'text' }, { s: 'linkedin_url', t: 'text' },
      { s: 'xray_url', t: 'text' }, { s: 'stage', t: 'text' },
      { s: 'variant', t: 'text' }, { s: 'account', t: 'odkaz' },
      { s: 'opener', t: 'text' }, { s: 'opener_status', t: 'text' },
      { s: 'reply_needs_review', t: 'ano' },
      { s: 'profile_needs_review', t: 'ano' },
      { s: 'meeting_at', t: 'den' }, { s: 'won_at', t: 'den' },
      { s: 'note', t: 'text' }
    ],
    li_jobs: [
      { s: 'account', t: 'odkaz' }, { s: 'kind', t: 'text' },
      { s: 'lead_id', t: 'odkaz' }, { s: 'status', t: 'text' },
      { s: 'requested_by', t: 'text' }
    ]
  };

  // Klíče nastavení, které patří FIRMĚ, ne přístroji. Jdou do jediného
  // řádku tabulky firma. Zbytek nastavení (skin, zvuk, plochy, zamek,
  // svetlo, mikrofon, sloty, vypnute, probuzeno, uvidel, naselUpravy, ja)
  // je nastavení PŘÍSTROJE a nahoru nesmí: kdyby šlo, přepnul by si Max
  // vzhled a Davidovi by se přeskládala lišta. Rozhodnutí 5 z hlavičky
  // migrace 0001.
  //
  // tydenniStrop v zadání kroku 14 stál a NENÍ TU, protože v datech už
  // není: smazala ho migrace 10 spolu s evidencí hodin. Totéž platí
  // o klíči hodinovky, který zadání jmenuje jako první firemní: škrtl ji
  // David 20. srpna a z uložených dat ji maže migrace 11.
  // Zadání je starší než oba ty škrty.
  //
  // DPH přibylo vlnou 16 a je to firemní věc, ne věc přístroje: jestli
  // je David plátce, platí pro celou firmu a pro každou fakturu, ne pro
  // telefon, ze kterého se zrovna kouká. Sloupec dphplatce ve firmě
  // stojí od migrace 0009 a nikdo ho nevyplňoval, sazbu a období přidává
  // migrace 0010.
  var FIREMNI = ['zustatek', 'zustatekKdy', 'osobniOdber',
                 'danovyRezim', 'pausalniDan', 'rezerva', 'limitDPH',
                 'limitDPHihned', 'dphPlatce', 'dphSazba', 'dphObdobi'];

  // Stínová kopie. Klíč je jméno kolekce, hodnota mapa id na otisk
  // záznamu. Nikdy se neukládá: je to jen "jak to vypadalo po posledním
  // zápisu" a po restartu se postaví znovu z dat.
  var stin = null;

  /** Otisk záznamu. JSON, ne hash: záznamy jsou malé, pořadí klíčů se
      v jednom běhu appky nemění a hash by přinesl jedinou výhodu, tedy
      paměť, za cenu shody dvou různých záznamů. */
  function otisk(z) {
    try { return JSON.stringify(z); } catch (e) { return ''; }
  }

  /** Je přístroj svázaný s databází? Ptá se trezoru, ne sítě: přihlášení
      platí i v tunelu. Sestavení bez preview/ucet.js je legitimní a pak je
      odpověď ne. */
  function prihlasen() {
    var u = window.Etalon.ucet;
    return !!(u && typeof u.mam === 'function' && u.mam());
  }

  /** Otisk firemní části nastavení, ceníku a firemních rozhodnutí. Jeden
      řetězec, protože je to jeden jediný řádek tabulky firma. */
  function otiskFirmy(d) {
    var n = (d && d.nastaveni) || {};
    var vyber = {};
    FIREMNI.forEach(function (k) { vyber[k] = n[k]; });
    return otisk([vyber, d && d.cenik, n.cenik, d && d.odlozeneNalezy, d && d.radar]);
  }

  /** Otisk MÉHO profilu. Nahoru jde jedině řádek přihlášeného člověka:
      profily.uid je cizí klíč do auth.users a uid cizích lidí appka nezná
      ani znát nemá. */
  function otiskProfilu(d) {
    var n = (d && d.nastaveni) || {};
    var kdo = n.ja;
    var muj = null;
    (Array.isArray(n.lide) ? n.lide : []).forEach(function (c) {
      if (c && c.id === kdo) muj = c;
    });
    return otisk(muj);
  }

  /** Otisk SEO pracoviště. Jeden řádek tabulky seodata s id 'hlavni',
      celý obsah v JSONB sloupci data, takže otisk je prostě otisk celé
      kolekce: prázdné osivo drží [], radar uložením udělá objekt,
      a oba tvary se musí porovnávat jedním řetězcem. */
  function otiskSeo(d) {
    return otisk(d && d.seoData);
  }

  /** Postaví stínovou kopii z toho, co v datech leží teď. Volá se při
      prvním zápisu po přihlášení a po každém srovnání se serverem: obojí
      je okamžik, kdy "co je v přístroji" a "co je nahoře" splývá a nemá se
      z toho zakládat fronta. */
  function stinZnovu() {
    stin = { _firma: otiskFirmy(db), _profil: otiskProfilu(db),
             _seo: otiskSeo(db) };
    KOLEKCE_NAHORU.forEach(function (k) {
      var mapa = {};
      (Array.isArray(db[k]) ? db[k] : []).forEach(function (z) {
        if (z && z.id) mapa[z.id] = otisk(z);
      });
      stin[k] = mapa;
    });
  }

  /** Stín, když ještě nestojí. Volá se před každým zápisem, aby bylo
      proti čemu porovnávat, a je to levné: postaví se jednou za běh
      appky, případně znovu po přihlášení. */
  function pripravStin() {
    if (stin || !prihlasen() || !db) return;
    stinZnovu();
  }

  function fronta() {
    return Array.isArray(db && db._fronta) ? db._fronta : [];
  }

  /** Zápis do fronty s odstraněním duplicit. Na jedno id smí ve frontě
      stát nejvýš jedna položka: kdo změní zakázku bez signálu pětkrát,
      pošle ji jednou, protože nahoru jde stav, ne historie.

      NÁHROBEK ZÁZNAMU, KTERÝ NIKDY NEŠEL NAHORU, SE ZAHODÍ BEZ DOTAZU.
      Pozná se podle příznaku nove u položky, která ve frontě pořád stojí:
      takový záznam vznikl bez signálu a bez signálu i zanikl, takže server
      o něm nikdy neslyšel a měkké mazání by mu založilo řádek jen proto,
      aby ho označilo za smazaný. Příznak se ukládá s frontou, takže to
      platí i přes restart appky.

      Poctivě o hranici: příznak nove nese jen položka, která do fronty
      přišla jako první zpráva o tom id, a s odesláním ze fronty odchází.
      Záznam odeslaný v minulém sezení a smazaný teď proto náhrobek dostane
      správně. Kdyby se nove po odeslání nechávalo ležet, mazalo by se
      špatně, a právě proto se nenechává. */
  function doFronty(kolekce, id, smazano, nove) {
    if (!db) return;
    if (!Array.isArray(db._fronta)) db._fronta = [];
    var f = db._fronta;
    var stara = null;
    var kde = -1;
    for (var i = 0; i < f.length; i++) {
      if (f[i] && f[i].kolekce === kolekce && f[i].id === id) { stara = f[i]; kde = i; break; }
    }
    if (smazano && stara && stara.nove) { f.splice(kde, 1); return; }
    if (stara) {
      // Příznak nove se nechává, jak byl: říká, jestli o záznamu server
      // někdy slyšel, a to se změnou obsahu nemění.
      if (smazano) stara.smazano = true;
      else delete stara.smazano;
      return;
    }
    var novy = { kolekce: kolekce, id: id };
    if (smazano) novy.smazano = true;
    if (nove) novy.nove = true;
    f.push(novy);
  }

  /** Ubrání odeslaných položek. Volá sklad po úspěšném odeslání a předává
      přesně ty položky, které mu prošly, ne jejich počet: mezitím mohl
      někdo zapsat další změnu a smazat frontu celou by znamenalo ji
      ztratit. */
  function frontaUber(polozky) {
    if (!db || !Array.isArray(db._fronta) || !polozky || !polozky.length) return;
    var pryc = {};
    polozky.forEach(function (x) { if (x) pryc[x.kolekce + '/' + x.id] = true; });
    var pred = db._fronta.length;
    db._fronta = db._fronta.filter(function (x) {
      return !(x && pryc[x.kolekce + '/' + x.id]);
    });
    // Kolik záznamů odsud odešlo nahoru. Počítá se tady, protože fronta
    // je jediné hrdlo, kterým projde každé kolo, ruční i samočinné, a
    // sklad si to samočinné pouští sám (sklad.js:1389) přes vnitřní
    // srovnej(), takže obalit ho zvenku nejde.
    //
    // POCTIVĚ O HRANICI: jednou za život přístroje se to o frontu
    // přepočítá. Volba "Stáhnout databázi dolů" z prvního srovnání
    // frontu zahazuje, ne odesílá (sklad.js:1292), a tenhle součet ji
    // připíše k odeslaným. Je to jedna volba, jednou, a druhá strana
    // rozdělení, tedy počítat jen ruční kola, by lhala pokaždé.
    pricti('nahoru', pred - db._fronta.length);
    uloz();
  }

  /** Srovnání dat proti stínové kopii, tedy plnění fronty.

      Tiché srovnání (tise === true) stín jen srovná a frontu nechá být.
      Používá ho sklad, když do dat zapisuje to, co právě stáhl ze serveru:
      stažený záznam se nesmí vrátit zpátky nahoru, jinak by si dvě
      zařízení tytéž řádky přeposílala donekonečna. */
  /** Kolik záznamů se v datech liší od stínové kopie. Táž úvaha jako
      v srovnejStin(), jen se nic nezapisuje: přibylé, změněné i zmizelé
      záznamy kolekcí z KOLEKCE_NAHORU plus firma, můj profil a SEO.

      K čemu to je: TICHÝ ZÁPIS je v celé appce jediná cesta, kterou se do
      dat dostane něco ze serveru (sklad.js, zapisStazene volá zmen(fn,
      true)), takže rozdíl proti stínu před ním JE počet záznamů, které
      právě přišly dolů. Jinak by se to spočítat nedalo: samočinné kolo si
      sklad pouští sám a vnitřní srovnej() se zvenku obalit nedá. */
  function kolikJinak() {
    if (!db || !stin) return 0;
    var n = 0;
    KOLEKCE_NAHORU.forEach(function (k) {
      var stary = stin[k] || {};
      var videl = {};
      (Array.isArray(db[k]) ? db[k] : []).forEach(function (z) {
        if (!z || !z.id) return;
        videl[z.id] = true;
        if (stary[z.id] !== otisk(z)) n++;
      });
      Object.keys(stary).forEach(function (id) { if (!videl[id]) n++; });
    });
    if (otiskFirmy(db) !== stin._firma) n++;
    if (otiskProfilu(db) !== stin._profil) n++;
    if (otiskSeo(db) !== stin._seo) n++;
    return n;
  }

  // Kolik záznamů přinesl poslední tichý zápis. Modulová proměnná,
  // NEUKLÁDÁ se: je to zpráva o jednom okamžiku a spotřebuje ji
  // skladZapis(), který přijde hned za ním v témž kole. Tichý zápis, po
  // kterém žádná značka nepřijde (vycisti, znovu), tím nikoho neplete:
  // číslo prostě přepíše ten další.
  var tichoPocet = 0;

  function srovnejStin(tise) {
    if (!db) return 0;
    if (!prihlasen()) { stin = null; return 0; }
    if (!stin || tise) {
      if (stin && tise) tichoPocet = kolikJinak();
      stinZnovu();
      return 0;
    }

    var pribylo = 0;

    KOLEKCE_NAHORU.forEach(function (k) {
      var stary = stin[k] || {};
      var novy = {};
      (Array.isArray(db[k]) ? db[k] : []).forEach(function (z) {
        if (!z || !z.id) return;
        var o = otisk(z);
        novy[z.id] = o;
        if (stary[z.id] === o) return;
        doFronty(k, z.id, false, stary[z.id] === undefined);
        pribylo++;
      });
      Object.keys(stary).forEach(function (id) {
        if (novy[id] !== undefined) return;
        doFronty(k, id, true, false);
        pribylo++;
      });
      stin[k] = novy;
    });

    var f = otiskFirmy(db);
    if (f !== stin._firma) {
      stin._firma = f;
      doFronty('firma', '1', false, false);
      pribylo++;
    }

    var pr = otiskProfilu(db);
    if (pr !== stin._profil) {
      stin._profil = pr;
      var kdo = db.nastaveni && db.nastaveni.ja;
      if (kdo) { doFronty('profily', kdo, false, false); pribylo++; }
    }

    var se = otiskSeo(db);
    if (se !== stin._seo) {
      stin._seo = se;
      doFronty('seoData', 'hlavni', false, false);
      pribylo++;
    }

    return pribylo;
  }

  /** Stav srovnání se serverem. Dvě různé věci, každá s vlastním klíčem:

      kdy    je čas z hodin přístroje a odpovídá na otázku "naposledy
             synchronizováno". Prázdno znamená NIKDY, a nikdy je stav, ne
             chyba: čerstvě vybalený přístroj. Stojí na tom nabídka
             prvního srovnání z kroku 16 i to, že se do rozhodnutí
             neodešle ani řádek.
      znacka je nejvyšší zmeneno, jaké přišlo ZE SERVERU, a ptá se s ním
             příští stažení. Musí být serverová: kdyby se bral čas
             z telefonu, přeskočila by appka s napřed jdoucími hodinami
             cizí změnu a nikdo by se to nedozvěděl.
      nahoru a dolu jsou SOUČTY ZA ŽIVOT PŘÍSTROJE, ne čísla posledního
             kola. Vyčištění dat je NEVYNULUJE: od 30. srpna přenáší
             znovu() i vycisti() celý _sklad kromě značky, viz
             skladPrenes() níž. Součet nepotřebuje vědět, kde kolo
             začíná a kde končí, takže se nemá jak rozejít; kolik šlo za
             jedno kolo, si volající spočítá jako rozdíl dvou součtů
             (preview/sync.js, ted()).
             Odpovídají na Davidovu otázku "teče to vůbec": nula nahoru
             a nula dolů u přihlášeného přístroje je vada, ne pořádek.
      ceka   je délka fronty teď. Není v _sklad a nemá tam co dělat, je to
             odvozené číslo z db._fronta. */
  function skladStav() {
    var s = (db && db._sklad) || {};
    return {
      kdy: typeof s.kdy === 'string' ? s.kdy : '',
      znacka: typeof s.znacka === 'string' ? s.znacka : '',
      nahoru: typeof s.nahoru === 'number' ? s.nahoru : 0,
      dolu: typeof s.dolu === 'number' ? s.dolu : 0,
      ceka: fronta().length
    };
  }

  /** Přičtení k jednomu ze součtů. Zakládá _sklad, když ještě nestojí:
      klíč se nesmí objevit v osivu (viz hlavička oddílu), ale tady se
      počítá odeslaný záznam, a ten na nesynchronizovaném přístroji
      nevznikne. */
  function pricti(klic, kolik) {
    if (!db || !kolik) return;
    var s = skladStav();
    db._sklad = {
      kdy: s.kdy, znacka: s.znacka,
      nahoru: s.nahoru + (klic === 'nahoru' ? kolik : 0),
      dolu: s.dolu + (klic === 'dolu' ? kolik : 0)
    };
  }

  /** Zápis obou značek. Ukládá se s daty, protože říká "moje data jsou
      aktuální k tomuhle času", a to k datům patří.

      Zároveň je to konec kola: hned před ním doběhl tichý zápis staženého
      (sklad.js, zapisStazene), takže se tady spotřebuje jeho počet a
      připíše se k součtu dolů. Součty se přitom PŘEPISOVAT NESMÍ, a proto
      se _sklad skládá znovu z toho, co v něm je, ne z prázdna. */
  function skladZapis(kdy, znacka) {
    if (!db) return;
    var s = skladStav();
    db._sklad = {
      kdy: kdy || s.kdy || '',
      znacka: (znacka === undefined ? s.znacka : (znacka || '')),
      nahoru: s.nahoru,
      dolu: s.dolu + tichoPocet
    };
    tichoPocet = 0;
    uloz();
  }

  /** Návrat na začátek. Ukázková data v appce nejsou, takže se přístroj
      vrátí do stavu po vybalení. Když si někdo preview/ukazka.js načte
      sám, třeba při ladění obrazovek, nasadí se místo prázdna ukázka:
      jinak by tlačítko "Ukázková data" nemělo co vrátit. */
  /* OBĚ FUNKCE NÍŽ ZAPISUJÍ TIŠE, tedy bez fronty. Vyprázdnit přístroj
     je úkon nad PŘÍSTROJEM, ne nad daty firmy: kdyby se propsal nahoru,
     ťuknutí pod krytkou v Datech by měkce smazalo celou databázi všem
     třem lidem, a to obrazovka neslibuje ani slovem, slibuje prázdný
     přístroj. Databáze je zdroj pravdy, takže se vyčištěný přístroj při
     dalším srovnání naplní zpátky z ní, a to je správný konec: nic se
     neztratilo a nic se nesmazalo nikomu jinému.

     Import zálohy tiše NENÍ a být nemá. Tam člověk data vrací, ne maže
     přístroj, a chce je mít i nahoře. */

  /* _sklad PŘEŽIJE OBĚ FUNKCE, a je to oprava z 30. srpna.

     CO SE DĚLO. Obě nahradily db novým osivem, a osivo _sklad nemá.
     Klíč _sklad.kdy přitom není evidence, je to VÁZANOST PŘÍSTROJE:
     preview/sklad.js se na něj ptá ve čtyřech místech (odesli, stahni,
     tik, prvniNabidka) a prázdné kdy znamená "první srovnání ještě
     nebylo rozhodnuto", takže se ani neodesílá, ani nestahuje. Ťuknutí
     na Vyčistit data tím přístroj ze synchronizace ODPOJILO: fronta se
     dál plnila, hodinový tik se otočil naprázdno a zpátky to nešlo,
     protože prvniNabidka() se ptá jen při startu appky. Změřeno:
     před opravou skladStav().kdy prázdné hned po vycisti() a
     0 odeslaných záznamů do restartu, po opravě kdy zůstává a první
     tik po vyčištění zase odesílá.

     ZNAČKA SE VYNULUJE, a to schválně. Značka je nejvyšší zmeneno,
     jaké přišlo ze serveru, a s ní by příští stažení řeklo "od té doby
     nic nového" a vyčištěný přístroj by zůstal prázdný. Prázdná značka
     znamená stáhni všechno, což je přesně ten slib z odstavce výš, že
     se přístroj naplní zpátky z databáze.

     SOUČTY nahoru a dolu ZŮSTÁVAJÍ. Jsou to součty za život přístroje,
     a vyčištění dat život přístroje nekončí; navíc jsou to jediná
     čísla, ze kterých se pozná, že to nahoru vůbec někdy teklo. */
  function skladPrenes(stary) {
    if (!stary || typeof stary !== 'object') return;
    db._sklad = {
      kdy: typeof stary.kdy === 'string' ? stary.kdy : '',
      znacka: '',
      nahoru: typeof stary.nahoru === 'number' ? stary.nahoru : 0,
      dolu: typeof stary.dolu === 'number' ? stary.dolu : 0
    };
  }

  function znovu() {
    var byloSklad = db && db._sklad;
    db = (window.Etalon.ukazka ? window.Etalon.ukazka() : osivo());
    skladPrenes(byloSklad);
    zmen(null, true);
  }

  /** Prázdný stav. Podle doktríny je prázdno stav, ne chyba, takže se
      musí dát vyzkoušet: nula zakázek, nula klientů, nula plateb. */
  function vycisti() {
    var byloSklad = db && db._sklad;
    db = osivo();
    db.klienti = [];
    db.zakazky = [];
    db.platby = [];
    db.nabidky = [];
    db.zapisy = [];
    db.sliby = [];
    db.rozhodnuti = [];
    skladPrenes(byloSklad);
    zmen(null, true);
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
  // na jedné mřížce: živá plocha 4 až 20 z 24, tah 1.5, zakulacené
  // konce i rohy. Dřív byla každá ikona nakreslená zvlášť a bylo to vidět,
  // jedna přetékala přes okraj, druhá se krčila uprostřed. Optický objem
  // je vyrovnaný, ne matematický: kruhové značky jsou o kousek větší než
  // hranaté, jinak by vedle nich vypadaly menší.
  //
  // D10 NEUMORPHISM 7. zari 2026: nova minimalisticka sada pro neumorphism.
  // Vlastni kresba, zadne cizi knihovny. Tah 1.5, zakulacene konce, mrizka
  // 24, svetlo shora zleva. Kazda znacka jen path a circle, zadny text
  // a zadny rect, aby sada drzela jednu rodinu. Tvary jsou schvalne hole:
  // dum bez dveri, schranka bez vnitrni cary, zalozka bez znacky, kalendar
  // bez tecek, automatizace jen kriz misto hvezdy. Kdo prida modul, kresli
  // stejnou linkou, neprinasi cizi tvar.
  // ============================================================

  // Zobrazovaná jména jsou anglická podle mapy v docs/11-pojmenovani.md.
  // Vnitřní jméno pohledu (kam) zůstává české, protože na něm visí adresy,
  // jména souborů a historie. Přejmenovat displej je bezpečné, přejmenovat
  // identifikátory znamená rozbít odkazy bez užitku pro člověka.
  var MODULY = [
    // POŘADÍ A POČET STÁLO NA MAPĚ SLOUČENÍ, docs/16-backlog.md, položka
    // 12: jedenáct rodin, jedenáctá je sama nabídka, tedy deset značek.
    // Od 20. srpna je jich DVANÁCT. Přibyla Home, protože domovská
    // obrazovka je místo jako každé jiné, a GitHub, který se od Reportu
    // odpojil; obojí zdůvodněné u své položky níž. Rozcestník vede na
    // rodinu, ne na obrazovku: pohlcené
    // obrazovky vlastní značku nemají a otvírají se z rodiny, která je
    // pohltila (Panel a faktura z Cash, Scenarios a Audit z Runway, Board
    // a nová zakázka z Jobs, Proposals a Dnešek z Pending, Deadlines
    // a Outreach z Radaru, GitHub z Reportu, Data a Připojení ze Settings).
    //
    // Home stojí první, protože je to domovská obrazovka. Zanikla s ním
    // věta o Cash, která tu stávala: Cash byla domovem od sloučení
    // obrazovek, kdy zanikl Panel, a domovem být přestala 20. srpna,
    // kdy David požádal o obrazovku "kde bude přehled úplně všeho
    // a stručně sepsané".
    //
    // NENÍ TO PANEL ZNOVU, a je to důležité. Panel zanikl proto, že
    // jeho hlavní číslo bylo TOTÉŽ číslo jako hlavní číslo Cash, ze
    // stejné funkce. Home hlavní číslo nemá vůbec: nese trojici cizích
    // čísel, mřížku roku z GitHubu a rozcestník na to, co visí. Kdyby
    // si někdy vlastní hlavní číslo pořídila, ať se nejdřív ověří, že
    // ho žádná jiná obrazovka nemá jako to svoje.
    { jm: 'Home', kam: 'prehled',
      ico: '<path d="M4 11L12 4l8 7"/><path d="M6 9.5V20h12V9.5"/>' },
    { jm: 'Cash', kam: 'kasa',
      ico: '<path d="M4 7.5h16v11H4z"/><circle cx="12" cy="13" r="2.5"/>' },
    // Runway sedí v liště na místě, kde býval Čas. Důvod je v
    // 08-cim-nahradit-cas.md: výkyvy příjmů jsou hlavní bolest,
    // odpracované hodiny jsou podklad, ne otázka, na kterou se denně kouká.
    // Jméno je rovnou to číslo, na které se člověk na obrazovce dívá.
    { jm: 'Runway', kam: 'vyhled',
      ico: '<path d="M4 20h16"/><path d="M5 16L10 11l3.5 3.5L19 8"/>' },
    { jm: 'Jobs', kam: 'zakazky',
      ico: '<path d="M4 8.5h16V20H4z"/><path d="M9.5 8.5V6h5v2.5"/>' },
    // Inbox, dřív Capture. Obrazovka je pořád hromádka nezařazených věcí,
    // jen se jmenuje podle toho, co na ní stojí, ne podle úkonu, kterým
    // se plní: zápis hlasem se otvírá podržením medailonu a rozcestník
    // vede na místa, ne na úkony. Značka je proto vanička, ne mikrofon.
    { jm: 'Inbox', kam: 'hromadka',
      ico: '<path d="M4 13v7h16v-7"/><path d="M4 13l2.5-8h11L20 13"/>' },
    // Search Inbox pohltil sazbou (jedna rodina, jedno rozvržení), značku
    // ale má dál: nalezené věci jsou místo, a drážka hledání se podle
    // kroku 18 nikam nestěhuje.
    { jm: 'Search', kam: 'hledani',
      ico: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="M14.5 14.5L20 20"/>' },
    { jm: 'Clients', kam: 'klienti',
      ico: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.9 3.1-6.5 7-6.5s7 2.6 7 6.5"/>' },
    // Pending, dřív Promises. Jedna obrazovka o dvou polohách voliče:
    // co jsem slíbil já a co leží u klienta bez odpovědi, plus Dnešek,
    // který zůstal po zaniklém Panelu. Tři otázky téhož druhu, tedy
    // co visí ve vzduchu.
    { jm: 'Pending', kam: 'sliby',
      ico: '<path d="M6 4h12v16l-6-3.5L6 20z"/>' },
    // Radar pohltil Deadlines i Outreach: volič má dvě polohy, Zvenku
    // jsou nálezy Lovce a Termíny je termínovník povinností, který sem
    // kreslí 70-terminy.js na půjčené ploše. Návrh oslovení se otevírá
    // z nálezu (90-radar.js:587), takže vlastní značku nepotřebuje.
    // Dvě značky na tutéž obrazovku by lhaly o tom, kolik je v appce míst.
    { jm: 'Radar', kam: 'radar',
      ico: '<circle cx="12" cy="12" r="8"/><path d="M12 12l5-5"/><circle cx="12" cy="12" r="1.2"/>' },
    // Kalendar (docs/25-vlna5-funkce.md). Ne nová data, ale jeden pohled
    // na data, která už appka má: fáze a termíny zakázek, lhůty faktur,
    // sliby a nálezy Radaru. Značka je list papíru se dvěma tečkami
    // dnů, geometrie Lucide (tah 2 body, mřížka 24).
    { jm: 'Calendar', kam: 'kalendar',
      ico: '<path d="M4 5.5h16V20H4z"/><path d="M4 10h16"/><path d="M8.5 3.5v4M15.5 3.5v4"/>' },
    // ŠEST MÍST BUSINESS VLNY. Do vlny 16 visela mimo tenhle seznam
    // a do appky se dalo dostat jedině řádkem holých tlačítek pod
    // mřížkou nabídky, tedy stejnou cestou jako Zásady soukromí. Nešla
    // proto ani vypnout, ani posadit do slotu lišty, a Driver overview,
    // obrazovka, na kterou se má člověk koukat první, byla schovaná
    // nejhlouběji ze všech. Modulů je tím dvacet čtyři, ne osmnáct;
    // brána sestavení to číslo hlásí a osmnáctku od téhle chvíle hlásit
    // nemá.
    //
    // Jména jsou tatáž, jaká nese obrazovka v preview/build.py. Druhé
    // jméno pro totéž místo je přesně ta chyba, před kterou stojí
    // docs/11-pojmenovani.md, takže se tady nezkracují.
    //
    // Značky drží geometrii Lucide (tah 1.5 bodu, mřížka 24) jako
    // všechny nad nimi a žádná se neopakuje: budík řidiče je ručička
    // v půlkruhu, Cashflow dvě šipky proti sobě, Pipeline tři sloupce
    // kanbanu, Client plus člověk s plusem, Operations podložka se
    // seznamem, Documents pořadač.
    { jm: 'Driver overview', kam: 'ridic',
      ico: '<path d="M4 18a8 8 0 0 1 16 0"/><path d="M12 18l4-5"/>' },
    { jm: 'Cashflow', kam: 'cashflow',
      ico: '<path d="M4 9h11"/><path d="M12.5 6.5L15 9l-2.5 2.5"/><path d="M20 15H9"/><path d="M11.5 12.5L9 15l2.5 2.5"/>' },
    { jm: 'Pipeline', kam: 'pipeline',
      ico: '<path d="M4 20h16"/><path d="M7 20v-9"/><path d="M12 20V6"/><path d="M17 20v-5"/>' },
    { jm: 'Client plus', kam: 'klient-plus',
      ico: '<circle cx="10" cy="8" r="3.5"/><path d="M4 20c0-3.5 2.7-5.5 6-5.5s6 2 6 5.5"/><path d="M18 5v6M15 8h6"/>' },
    { jm: 'Operations', kam: 'provoz',
      ico: '<path d="M6 5h12v15H6z"/><path d="M9 3.5h6v3H9z"/><path d="M9 12h6"/>' },
    { jm: 'Documents', kam: 'dokumenty',
      ico: '<path d="M4 7h5.5L12 9.5H20V20H4z"/>' },
    // CO ZE SEZNAMU ODEŠLO SLOUČENÍM na jedenáct rodin (docs/16-backlog.md,
    // položka 12), a proč to nejsou zaniklé funkce:
    //   Audit je oddíl na desce Runwaye a Scenarios jeho vysunutá plocha,
    //   Board je v Jobs filtr Já a Všichni,
    //   Deadlines a Outreach jsou dvě cesty do Radaru,
    //   Proposals a Dnešek z Panelu jsou v Pending,
    //   Data a záloha a Připojení jsou zásuvky Settings.
    // Modul Čas je pryč celý: stopky a kategorie odešly dřív, ruční zápis
    // odešel s evidencí hodin, protože se fakturuje za práci, ne za hodiny.
    // Actions v nabídce schválně nejsou: úkony se otevírají tažením
    // medailonu nahoru, rozcestník vede na místa, ne na úkony.
    //
    // GITHUB MÁ OD 20. SRPNA VLASTNÍ ZNAČKU a je to obrat proti mapě
    // sloučení, ne opomenutí. Mapa říkala, že "Report pohltil GitHub:
    // papír s textem i čísla z Actions jsou odpověď na jednu otázku".
    // Platilo to, dokud na obrazovce GitHub ležela jen činnost týmu.
    // Dneska na ní leží i mřížka roku, tedy rok vlastní práce den po
    // dni, a to není odpověď na otázku "co se za období udělalo", to je
    // vlastní otázka. David to řekl přímo: "do těch modulů přidej
    // GitHub". Report zůstává tam, kde byl, jen mu GitHub nepatří.
    { jm: 'GitHub', kam: 'github',
      ico: '<circle cx="7" cy="6" r="2"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="8" r="2"/><path d="M7 8v8"/><path d="M17 10v1.5c0 2.5-2 4-4.5 4H9.5"/>' },
    { jm: 'Report', kam: 'report',
      ico: '<path d="M6 4h7l4 4v12H6z"/><path d="M13 4v4h4"/>' },
    // LAutomation, docs/27-vlna8.md, oddíl 5. Dvě značky pro cizí
    // pipeline na LinkedIn: Leads je fronta firem k oslovení, Sends
    // nese to, co z ní dnes odešlo. Čte se RESTem jen pro čtení a
    // připojení stojí v Settings, takže do dat appky nic z toho nepatří.
    // Geometrie Lucide (tah 1.5 body, mřížka 24) jako u značek výš.
    { jm: 'Leads', kam: 'automation-leads',
      ico: '<circle cx="9" cy="8" r="3"/><path d="M4 20c0-3.2 2.2-5 5-5s5 1.8 5 5"/><path d="M17.5 17v4M15.5 19h4"/>' },
    { jm: 'Sends', kam: 'automation-sends',
      ico: '<path d="M20 4L10 14"/><path d="M20 4l-5.5 16-3.5-6-6-3.5z"/>' },
    // Tri znacky vlny dodelani mainu (docs/28-main-dodelani.md).
    // Accounts a Replies ctou tytez cizi tabulky jako Leads a Sends,
    // porad jen pro cteni. Automation je prehled nad vsemi ctyrmi
    // a nad pravidly, ktera bezi nad vlastnimi daty appky.
    // Geometrie Lucide (tah 1.5 body, mrizka 24) jako u znacek vys.
    { jm: 'Accounts', kam: 'automation-accounts',
      ico: '<path d="M4 6h16v12H4z"/><path d="M4 7l8 5 8-5"/>' },
    { jm: 'Replies', kam: 'automation-replies',
      ico: '<path d="M9 11L4.5 15.5 9 20"/><path d="M4.5 15.5H14a5.5 5.5 0 0 0 5.5-5.5V5.5"/>' },
    { jm: 'Automation', kam: 'automation',
      ico: '<circle cx="12" cy="12" r="3"/><path d="M12 4v2.5M12 17.5V20M4 12h2.5M17.5 12H20"/>' },
    // Settings pohltil Data a zálohu i Připojení: obojí je zásuvka, ne
    // vlastní obrazovka, protože se na to sáhne jednou za čas.
    { jm: 'Settings', kam: 'nastaveni',
      ico: '<path d="M4 8h16M4 16h16"/><circle cx="9" cy="8" r="2.2"/><circle cx="15" cy="16" r="2.2"/>' }
  ];

  // ============================================================
  // FORMÁTY. Anglicky, s čárkou v tisících. Tabulku drží
  // docs/21-slovnik.md, oddíl Formáty.
  //
  // MĚNA ZŮSTÁVÁ Kč, a je to rozhodnutí, ne opomenutí: fakturuje se
  // v korunách a CZK na faktuře pro českého klienta vypadá jako cizí
  // měna. Anglicky je tvar čísla, ne peníze samotné, takže kc() níž
  // mění jen číslo (potvrzeno 21. srpna).
  //
  // JMÉNA FUNKCÍ ZŮSTÁVAJÍ ČESKÁ. Mění se to, co vracejí. Přejmenovat
  // je znamená sáhnout do devatenácti modulů, a to je jiná práce než
  // překlad jednoho formátu.
  // ============================================================

  // Čeština má na měsíc dva tvary, druhý pád do data ("15. srpna")
  // a první do nadpisu ("Srpen"), angličtina jeden. Obě pole proto
  // nesou totéž a MESICE_1 je jen druhé jméno pro MESICE: zrušit ho
  // by znamenalo přepsat volající moduly, a dvě pole s opsaným obsahem
  // by se dřív nebo později rozešla.
  var MESICE = ['January', 'February', 'March', 'April', 'May', 'June',
                'July', 'August', 'September', 'October', 'November', 'December'];
  var MESICE_1 = MESICE;
  // Zkratky měsíců na osu grafu. Byly to římské číslice a byla to vada:
  // na stupnici grafu je má kdo přečíst za desetinu vteřiny a VIII proti
  // VII se od sebe pozná až po slabikování. Tři písmena z názvu měsíce
  // se čtou rovnou, protože to není číslo k luštění, ale jméno.
  var MESICE_3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DNY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday',
             'Friday', 'Saturday'];
  // Zkratka dne má anglicky tři písmena, ne dvě: Tu a Th se od sebe na
  // dvou písmenech nepoznají tak rychle jako Tue a Thu.
  var DNY_2 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Tisíce dělí čárka, ne pevná mezera. \B na začátku drží znaménko
  // mimo hru, takže záporné číslo nezačne čárkou.
  //
  // ZÁVORA PROTI NaN. Math.round(undefined) je NaN a String(NaN) je
  // "NaN", takže se na displej dostalo "NaN Kč". Nekonečno vypadá stejně
  // špatně. Vstup, který se nedá spočítat, je vada VOLAJÍCÍHO, tady se
  // jen nesmí dostat na obrazovku: číslo se skládá do vět s jednotkou
  // ("from X Kč"), takže se vrací nula, ne prázdno. Prázdno by z věty
  // udělalo "from  Kč" a to vypadá jako rozbité kreslení, kdežto nula
  // je hodnota, kterou appka jinde píše jako "nevyplněno" (viz cenikOd).
  function cislo(n) {
    n = Number(n);
    if (!isFinite(n)) return '0';
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /** Den z libovolného řetězce s datem, nebo null.

      zDne() umí jedině tvar YYYY-MM-DD: rozřízne řetězec na pomlčkách
      a třetí kus dá do new Date. Když přijde celé razítko z databáze
      ("2026-08-29T09:12:03.114Z"), je třetím kusem "29T09:12:03.114Z",
      z toho je NaN, z data Invalid Date a z formátování "undefined NaN",
      protože MESICE[NaN] je undefined a getDate() vrátí NaN. Změřeno na
      řádku actions.day z LAutomation: chip nesl doslova "undefined NaN".

      Ořízne se proto prvních deset znaků, což je přesně datová část
      razítka ISO, a výsledek se ověří. Neověřit ho nestačí: "hned" nebo
      prázdno po ořezu vyrobí Invalid Date zase. */
  function denNeboNic(s) {
    if (!s) return null;
    var d = zDne(String(s).slice(0, 10));
    return isFinite(d.getTime()) ? d : null;
  }

  /** Datum dlouhé, tedy August 15. Rok se nepíše: appka mluví o tom, co
      leží kolem dneška, a rok by na každém řádku jen přibyl. */
  function datum(s) {
    var d = denNeboNic(s);
    if (!d) return '';
    return MESICE[d.getMonth()] + ' ' + d.getDate();
  }

  /** Datum krátké, tedy Aug 15. Česky to bylo 15. 8., anglicky se číslo
      měsíce nepíše: 8/15 a 15/8 znamená každé něco jiného podle toho,
      kdo se dívá, kdežto zkratka měsíce je jednoznačná všude. */
  function datumKratce(s) {
    var d = denNeboNic(s);
    if (!d) return '';
    return MESICE_3[d.getMonth()] + ' ' + d.getDate();
  }

  /** Množné číslo anglicky, jedno místo pro celou appku.

      Čeština má tři tvary (1, 2 az 4, 5 a víc), angličtina dva: jednička
      a všechno ostatní. Nula bere množný tvar, tedy 0 jobs, ne 0 job.

      Moduly si tohle pravidlo psaly každý sám (kusy(n, jedna, dve, pet)),
      což bylo za tří tvarů obhajitelné a za dvou už není: devatenáct
      opisů jednoho if je devatenáct míst, kde se dá splést. Druhý tvar
      se dá vynechat tam, kde stačí přidat s. Kde nestačí, tedy u person
      a people nebo u vlastního tvaru, se napíše. */
  function kusy(n, jeden, vic) {
    return n + ' ' + (n === 1 ? jeden : (vic || jeden + 's'));
  }

  /** Počet dní, tedy 1 day, 2 days. */
  function dnu(n) {
    return kusy(n, 'day');
  }

  /** Jak dávno to bylo. Dnešek a včerejšek mají vlastní slovo, protože
      se čtou rychleji než číslo. */
  function predDny(n) {
    if (n === 0) return 'today';
    if (n === 1) return 'yesterday';
    return dnu(n) + ' ago';
  }

  /** Kolik dní zbývá, a bez čísla, když je to dnes nebo zítra. */
  function zbyva(s) {
    if (!s) return '';
    var r = Math.round((zDne(s) - dnes()) / DEN);
    if (r === 0) return 'today';
    if (r === 1) return 'tomorrow';
    if (r > 0) return 'in ' + dnu(r);
    return predDny(-r);
  }

  function pred(ms) {
    var r = Date.now() - ms;
    var h = Math.floor(r / 3600000);
    if (h < 1) return Math.max(1, Math.floor(r / 60000)) + ' min ago';
    if (h < 24) return h + ' h ago';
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

  /* PROFIL KLIENTA JAKO PĚT OS 0 az 100 (jediný zásah do data.js
     ve vlně 15; kreslí ho K2.pavucina v preview/kresby.js, bklit
     radar-chart.tsx, @bklitui/ui 0.0.0).

     PROČ TO STOJÍ TADY A NE V MODULU. Pavučina potřebuje pět čísel na
     JEDNÉ stupnici, jenže vstupy jsou v pěti různých jednotkách:
     koruny, dny, kusy, dny a podíl. Normalizace je tedy výpočet nad
     daty, ne kresba, a v appce platí, že se čísla počítají v data.js
     a obrazovka je jenom kreslí (hlavičky modulů, pravidlo 2). Kdyby
     si normalizaci psal modul, existovala by definice "silného
     klienta" na dvou místech.

     KAŽDÁ OSA JE PODÍL PROTI NĚČEMU MĚŘITELNÉMU, ne proti odhadu:

       Revenue    zaplaceno proti nejvyššímu zaplacenému v kartotéce,
                  tedy 100 znamená "největší klient", ne "hodně"
       On time    100 minus průměrné zpoždění zaplacených faktur proti
                  splatnosti, den za bod, dno na nule; bez zaplacené
                  faktury se neví nic, tedy 50 (střed), ne 0
       Jobs       počet zakázek proti nejvyššímu počtu v kartotéce
       Age        dny od prvního setkání proti dvěma rokům (730 dnů),
                  strop 100: vztah delší než dva roky je prostě starý
       Warmth     dny od poslední stopy proti 90 dnům klidu, tedy
                  táž lhůta, jakou má LHUTA_KLID v 40-obchod.js

     Prázdná kartotéka nebo neznámý klient vrací null: pavučina bez dat
     má kreslit prázdný stav, ne pět nul, které vypadají jako měření. */
  var PROFIL_STARI_DNU = 730;
  var PROFIL_TEPLO_DNU = 90;

  function profilKlienta(id) {
    var k = klient(id);
    if (!k) return null;

    function zaplaceno(kdo) {
      var moje = {};
      db.zakazky.forEach(function (z) { if (z.klient === kdo) moje[z.id] = true; });
      var soucet = 0, zpozdeni = 0, kusu = 0;
      db.platby.forEach(function (x) {
        if (!x || !moje[x.zakazka] || !x.zaplaceno) return;
        soucet += x.castka || 0;
        if (x.splatnost) {
          zpozdeni += Math.round((zDne(x.zaplaceno) - zDne(x.splatnost)) / DEN);
          kusu++;
        }
      });
      return { soucet: soucet, zpozdeni: kusu ? zpozdeni / kusu : null };
    }

    function pocetZakazek(kdo) {
      return db.zakazky.filter(function (z) { return z.klient === kdo; }).length;
    }

    var stropObrat = 0, stropZakazek = 0;
    db.klienti.forEach(function (x) {
      stropObrat = Math.max(stropObrat, zaplaceno(x.id).soucet);
      stropZakazek = Math.max(stropZakazek, pocetZakazek(x.id));
    });

    var moje = zaplaceno(id);
    function podil(cast, celek) {
      if (!(celek > 0)) return 0;
      return Math.max(0, Math.min(100, Math.round(cast / celek * 100)));
    }

    // Poslední stopa: nejnovější datum, které po klientovi v datech
    // zbylo. Je to táž hromádka, ze které počítá teplo karta klienta,
    // jen se tady čte přímo, aby data.js nezáviselo na modulu.
    var posledni = k.prvni || '';
    db.zakazky.forEach(function (z) {
      if (z.klient !== id) return;
      (z.historie || []).forEach(function (h) {
        if (h && h.kdy > posledni) posledni = h.kdy;
      });
      if (z.termin && z.termin <= den(dnes()) && z.termin > posledni) posledni = z.termin;
    });
    var dnuTicho = posledni ? Math.max(0, Math.round((dnes() - zDne(posledni)) / DEN)) : PROFIL_TEPLO_DNU;
    var dnuStari = k.prvni ? Math.max(0, Math.round((dnes() - zDne(k.prvni)) / DEN)) : 0;

    return {
      osy: ['Revenue', 'On time', 'Jobs', 'Age', 'Warmth'],
      hodnoty: [
        podil(moje.soucet, stropObrat),
        moje.zpozdeni === null ? 50 : Math.max(0, Math.min(100, Math.round(100 - moje.zpozdeni))),
        podil(pocetZakazek(id), stropZakazek),
        podil(dnuStari, PROFIL_STARI_DNU),
        Math.max(0, Math.min(100, Math.round(100 - dnuTicho / PROFIL_TEPLO_DNU * 100)))
      ]
    };
  }

  /** Kolik už je u zakázky vystaveno, ať zaplaceno nebo ne.

      SČÍTÁ SE ZÁKLAD, NE CELKOVÁ ČÁSTKA, a od vlny 16 je v tom rozdíl:
      plátce vystaví fakturu na základ plus daň, kdežto z.cena je cena
      sjednaná, tedy bez daně. Kdyby se sčítala castka, ukázala by
      kFakturaci() u plátce zbytek menší o daň a druhá faktura by na
      zakázce chyběla. U neplátce je základ roven částce, takže se
      nemění nic; migrace 14 základ dopočetla i starým platbám. */
  function vystaveno(id) {
    return db.platby.reduce(function (a, p) {
      if (p.zakazka !== id || !p.vystaveno) return a;
      var z = Number(p.zaklad);
      return a + (isFinite(z) && z > 0 ? z : (Number(p.castka) || 0));
    }, 0);
  }

  /** Co se dá vystavit hned: sjednaná cena minus to, co už je na
      zakázce vystaveno, a jedině od fáze předání. Dřív není co
      fakturovat, protože appka o odvedené práci nic neví; typ ceny
      zanikl s evidencí hodin a jediným zdrojem částky je z.cena.

      Fázová brána platí pro každou zakázku bez výjimky. Kdo vystavoval
      průběžně za odpracované hodiny, posune fázi na předání, což je
      jedno ťuknutí do pásku na obrazovce Zakázka. Zálohu appka sama
      nevystavuje: z.zaloha se nikde nezapisuje jinak než nulou, jen se
      čte v R11 a ve fakturuj(). */
  function kFakturaci(z) {
    if (z.faze < FAZE_PREDANO) return 0;
    return Math.max(0, z.cena - vystaveno(z.id));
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
    // Hodnota odvedené, ale nevystavené práce. Dřív ji dopočítávalo
    // rozpracovano() z odpracovaných hodin, to odešlo se škrtem hodin.
    // Zbývá to, co je opravdu k vystavení, tedy sjednaná cena zakázky
    // po předání minus vystavené faktury. Appka nemá čím měřit odvedenou
    // práci ve stavbě, umí měřit jen sjednanou a vystavenou.
    var nefakturovano = db.zakazky.reduce(function (a, z) { return a + kFakturaci(z); }, 0);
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
  /** Obrat za období, tedy co je v něm ZAPLACENÉ (mezera M22).

      Obrat je zaplaceno, ne fakturováno: peníze, které ještě nepřišly,
      obrat nedělají, a limit DPH i report se ptají na došlé peníze.
      Den se porovnává jako řetězec, stejně jako v report(): zapsaný
      tvar je YYYY-MM-DD a ten se řadí abecedně stejně jako časem.

      Vedle obratu jde ven i základ a daň, protože u plátce je obrat
      s daní a přiznání se podává ze základu. U neplátce je základ roven
      obratu (migrace 14 ho starým platbám dopočetla), takže se čte
      stejně jako dřív. */
  function obratObdobi(od, doKdy) {
    var a = String(od || DEN_OD);
    var b = String(doKdy || DEN_DO);
    var obrat = 0, zaklad = 0, dan = 0, faktur = 0;
    db.platby.forEach(function (p) {
      if (!p || !p.zaplaceno || p.zaplaceno < a || p.zaplaceno > b) return;
      obrat += Number(p.castka) || 0;
      zaklad += Number(p.zaklad) || 0;
      dan += Number(p.dph) || 0;
      faktur++;
    });
    return { od: a, do: b, obrat: obrat, zaklad: zaklad, dph: dan, faktur: faktur };
  }

  function obratRok() {
    var rok = dnes().getFullYear();
    // Kalendářní rok je období jako každé jiné, tak se počítá touž
    // funkcí. Dva vzorce nad týmiž platbami by se rozešly první změnou
    // pravidla, a tenhle limit hlídá plátcovství DPH.
    var obrat = obratObdobi(rok + '-01-01', rok + '-12-31').obrat;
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
      var pl = db.platby.reduce(function (a, p) {
        return (p.zaplaceno && stejnyMesic(zDne(p.zaplaceno), m)) ? a + p.castka : a;
      }, 0);
      out.push({
        mesic: m,
        popisek: MESICE_3[m.getMonth()],
        nazev: MESICE_1[m.getMonth()],
        castka: pl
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

  /** Co hoří. Termín do 24 hodin, faktura po splatnosti, spadlá služba.
      Nic jiného. Tři důvody, kvůli kterým smí appka zazvonit. */
  function hori() {
    var out = [];
    db.platby.forEach(function (p) {
      if (!p.zaplaceno && p.vystaveno && zDne(p.splatnost) < dnes()) {
        out.push({ druh: 'peníze', text: 'Invoice ' + p.cislo + ' past due',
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
        out.push({ text: s.text, hodnota: 'today', slib: s.id });
      }
    });
    return out;
  }

  function nezarazene() {
    return db.zapisy.filter(function (z) { return !z.zarazeno; });
  }

  // ============================================================
  // KALENDÁŘ (docs/25-vlna5-funkce.md, F1). Jeden pohled na to, co
  // přichází, nad daty, která už appka má. Nic se tady neukládá a nic
  // nového nevzniká: událost se počítá při každém volání ze čtyř zdrojů,
  // které už mají svou obrazovku, a kalendář je jen jejich společný
  // rejstřík podle dne.
  // ============================================================

  /** Všechny události najednou, bez ohledu na měsíc. Pět zdrojů:
      termín zakázky je fáze, ke které práce směřuje, splatnost faktury
      je lhůta, termín slibu je den, na který jsem dal slovo, a pole do
      nálezu Radaru je lhůta příležitosti zvenku. Den schůzky je
      domluvená schůzka s klientem (vlna 17: do té doby si schůzky
      přimíchával 65-kalendar.js sám, teď tady stojí jednou).

      Tvar jedné události je závazný:
        { den, druh, nadpis, pod, kam, id }
      den je řetězec YYYY-MM-DD, druh je datový klíč a zůstává český
      (docs/21-slovnik.md, oddíl Klíče v datech); na displej ho překládá
      mapa v 65-kalendar.js. kam je cíl odkazu, id je id zdrojového
      řádku, takže export .ics má deterministické UID bez další tabulky. */
  function sesberUdalosti() {
    var ven = [];
    db.zakazky.forEach(function (z) {
      if (!z.termin) return;
      ven.push({
        den: z.termin, druh: 'zakazka', nadpis: z.nazev,
        pod: jmenoKlienta(z.klient) + ', ' + FAZE[z.faze],
        kam: 'zakazka', id: z.id
      });
    });
    db.platby.forEach(function (pf) {
      // Nesplacená vystavená faktura hlídá svoji splatnost, stejnou
      // hromadu jako hori(), jen bez meze "po lhůtě": kalendář ptá i po
      // lhútách, které teprve přijdou. Zaplacená je fakt a honit
      // přestala, tu si kalendář připomínat nemá.
      if (pf.zaplaceno || !pf.vystaveno || !pf.splatnost) return;
      var z = pf.zakazka ? zakazka(pf.zakazka) : null;
      ven.push({
        den: pf.splatnost, druh: 'faktura',
        nadpis: 'Invoice ' + (pf.cislo || ''),
        pod: kc(pf.castka || 0) +
          (z ? ', ' + jmenoKlienta(z.klient)
             : (pf.klient ? ', ' + jmenoKlienta(pf.klient) : '')),
        kam: 'faktura', id: pf.id
      });
    });
    db.sliby.forEach(function (s) {
      if (!s.termin) return;
      ven.push({
        den: s.termin, druh: 'slib', nadpis: s.text,
        pod: s.splneno ? 'fulfilled' : 'open',
        kam: 'sliby', id: s.id
      });
    });
    radarStav().nalezy.forEach(function (n) {
      // Lhůta nálezu smí chybět (lovec/schema.json nese do: null).
      // Bez dne není co do kalendáře psát a vymyslet ho by bylo horší
      // než mlčet.
      if (!n.do) return;
      ven.push({
        den: n.do, druh: 'nalez', nadpis: n.nadpis,
        pod: n.zdroj || '', kam: 'radar', id: n.id
      });
    });
    (Array.isArray(db.schuzky) ? db.schuzky : []).forEach(function (s) {
      // Den schůzky je povinný, protože bez něj není co rejstříkovat.
      // Ostatní pole čtou obranně: schůzka zapsaná ve vlně 16 nemá
      // klienta ani čas a přesto je to platná schůzka.
      if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s.den || '')) return;
      var pod = [];
      if (s.klient) pod.push(jmenoKlienta(s.klient));
      if (s.cas && s.cas.od) pod.push(s.cas.od + (s.cas.do ? ' to ' + s.cas.do : ''));
      if (s.kde) pod.push(s.kde);
      ven.push({
        den: s.den, druh: 'schuzka',
        nadpis: String(s.nazev || '').slice(0, 80),
        pod: pod.join(', '), kam: 'kalendar', id: s.id
      });
    });
    // Řetězce YYYY-MM-DD se dají řadit přímo, nedává se v tom spletít
    // časové pásmo.
    return ven.sort(function (a, b) {
      return a.den < b.den ? -1 : (a.den > b.den ? 1 : 0);
    });
  }

  /** Události jednoho měsíce. Argument je první den měsíce jako Datum;
      bez něj se počítá s tím aktuálním. Obrazovka kalendáře volá s
      měsícem z přepínačů, boky si berou udalostiVse() níž. */
  function udalosti(m) {
    var m0 = m || new Date(dnes().getFullYear(), dnes().getMonth(), 1);
    return sesberUdalosti().filter(function (u) {
      return stejnyMesic(zDne(u.den), m0);
    });
  }

  /** Totéž přes všechny měsíce, pro boky Upcoming a This week. */
  function udalostiVse() {
    return sesberUdalosti();
  }

  /** Hledání přes všechno. Skupina nálezů se jmenuje po sekci, do které
      řádek vede, aby bylo z nadpisu vidět, kam ťuknutí povede. Rozhodnutí
      vlastní sekci nemají; jméno skupiny ale jde na displej přímo, takže
      je i tady anglicky.

      Zdroj zápisu a stav nabídky jsou klíče (viz glosář), na displej je
      tady překládají dvě malé tabulky, stejný vzor jako nazvyStavu(). */
  var SKUPINA_ROZHODNUTI = 'Decisions';

  var ZDROJ_V_HLEDANI = { 'hlas': 'voice', 'psaní': 'typed' };

  var STAV_NABIDKY_V_HLEDANI = {
    'rozepsaná': 'draft', 'odeslaná': 'sent',
    'přijatá': 'accepted', 'odmítnutá': 'rejected'
  };

  /** Priorita úkolu slovem. Táž trojice, jakou zakládá ukPridej()
      v 70-terminy.js (1 dnes, 2 tenhle týden, 3 někdy), a týmiž slovy,
      jakými ji píše deska úkolů. Dvě jména pro touž prioritu jsou
      přesně to, před čím stojí docs/11-pojmenovani.md. */
  var PRIORITA_V_HLEDANI = { 1: 'today', 2: 'this week', 3: 'someday' };

  /** Hledání přes celou appku (mezera M18).

      DO VLNY 16 ZNALO PĚT KOLEKCÍ ZE ŠESTNÁCTI: zakázky, klienty,
      zápisy, rozhodnutí a nabídky. Sedm business kolekcí z vlny 15 se
      dalo zapsat a nedalo se v nich najít, a nešly najít ani platby,
      sliby a náklady, tedy tři nejstarší tabulky v datech. Search je
      v appce se šestnácti místy ta cesta, kterou se věci nacházejí;
      když nenajde fakturu, přestane se používat.

      TEĎ JICH ZNÁ PATNÁCT. Šestnáctá jsou checklisty a zůstávají venku
      schválně: šablona předání je nářadí, tedy JAK přístroj počítá, ne
      záznam o tom, CO se stalo, stejně jako ceník v nastavení. Hledat
      v nářadí by vrátilo řádek, který nikam nevede.

      Co se u které kolekce prohledává, co je popisek a kam nález vede,
      stojí u každé smyčky níž. Pravidlo je společné trojí:
        * kam MUSÍ být jméno obrazovky z preview/build.py. Renderer
          (30-zapis.js, polozkaNalezu) neznámou obrazovku pozná a nechá
          řádek bez odkazu, takže se z překlepu stane mrtvý řádek;
        * id je to, co ta obrazovka umí otevřít. U kontaktní osoby je to
          proto id klienta, ne osoby;
        * strana je částka nebo míra, tedy to, podle čeho se mezi nálezy
          vybírá očima. Kde není co srovnávat, nestojí tam nic. */
  function hledej(dotaz) {
    var q = (dotaz || '').trim().toLowerCase();
    if (!q) return [];
    function sedi(s) { return String(s || '').toLowerCase().indexOf(q) >= 0; }
    var out = [];
    db.zakazky.forEach(function (z) {
      if (sedi(z.nazev) || sedi(jmenoKlienta(z.klient)) || sedi(z.cislo) || sedi(z.typ)) {
        out.push({ skupina: 'Jobs', nadpis: z.cislo + ' ' + jmenoKlienta(z.klient),
                   pod: popisZakazky(z), strana: z.cena ? cislo(z.cena) : '',
                   kam: 'zakazka', id: z.id });
      }
    });
    db.klienti.forEach(function (k) {
      if (sedi(k.jmeno) || sedi(k.ico) || sedi(k.mesto) || sedi(k.poznamka)) {
        var pocet = db.zakazky.filter(function (z) { return z.klient === k.id; }).length;
        out.push({ skupina: 'Clients', nadpis: k.jmeno,
                   pod: kusy(pocet, 'job'),
                   kam: 'klient', id: k.id });
      }
    });
    db.zapisy.forEach(function (w) {
      if (sedi(w.text) || sedi(w.prepis)) {
        out.push({ skupina: 'Capture', nadpis: w.text,
                   pod: (ZDROJ_V_HLEDANI[w.zdroj] || w.zdroj) + ', ' + pred(w.cas),
                   kam: 'hromadka', id: w.id });
      }
    });
    db.rozhodnuti.forEach(function (r) {
      if (sedi(r.co) || sedi(r.proc) || sedi(r.zavrzeno)) {
        out.push({ skupina: SKUPINA_ROZHODNUTI, nadpis: r.co,
                   pod: datum(r.datum), kam: 'rozhodnuti', id: r.id });
      }
    });
    db.nabidky.forEach(function (n) {
      if (sedi(jmenoKlienta(n.klient)) || sedi(n.stav)) {
        out.push({ skupina: 'Proposals', nadpis: jmenoKlienta(n.klient),
                   pod: (STAV_NABIDKY_V_HLEDANI[n.stav] || n.stav) + ', ' +
                        cislo(n.cena) + ' Kč',
                   kam: 'nabidky', id: n.id });
      }
    });

    // ------------------------------------------------------------
    // DALŠÍCH DESET KOLEKCÍ (mezera M18)
    //
    // Pořadí skupin je pořadí, ve kterém se prohledává, a renderer ho
    // drží (30-zapis.js, poSkupinach). Původních pět zůstává přesně
    // tak, jak stálo, aby se nepřeházela obrazovka, kterou se člověk
    // už naučil; deset nových jde za ně a mezi sebou od nejčastěji
    // hledaného k tomu, co se hledá zřídka.
    // ------------------------------------------------------------

    // Platby. Hledá se číslo faktury, druh a jméno klienta. U ruční
    // faktury stojí klient rovnou na platbě, u faktury k zakázce se
    // bere přes ni; táž větev jako v pipeline(), a ze stejného důvodu.
    // Popisek je stav a den, na straně částka.
    db.platby.forEach(function (p) {
      var zk = zakazka(p.zakazka);
      var kdo = zk ? jmenoKlienta(zk.klient) : jmenoKlienta(p.klient);
      if (!sedi(p.cislo) && !sedi(p.druh) && !sedi(kdo)) return;
      var stav = p.zaplaceno
        ? 'paid ' + datum(p.zaplaceno)
        : (p.vystaveno
            ? ((p.splatnost && zDne(p.splatnost) < dnes())
                ? 'past due ' + datum(p.splatnost)
                : 'due ' + datum(p.splatnost))
            : 'not issued');
      out.push({ skupina: 'Invoices', nadpis: 'Invoice ' + p.cislo,
                 pod: kdo ? kdo + ', ' + stav : stav,
                 strana: cislo(p.castka), kam: 'kasa', id: p.id });
    });

    // Úkoly. Hledá se text a kdo. Popisek je termín, a když termín
    // není, priorita slovem: úkol bez termínu má pořadí jenom podle ní.
    (db.ukoly || []).forEach(function (u) {
      if (!sedi(u.text) && !sedi(u.kdo)) return;
      out.push({ skupina: 'Tasks', nadpis: u.text,
                 pod: u.hotovo ? 'done'
                    : (u.deadline ? zbyva(u.deadline) : PRIORITA_V_HLEDANI[u.priorita] || ''),
                 kam: 'provoz', id: u.id });
    });

    // Sliby. Hledá se text a komu. Slib je závazek vůči člověku, takže
    // jméno toho člověka do popisku patří.
    db.sliby.forEach(function (s) {
      var komu = jmenoKlienta(s.komu);
      if (!sedi(s.text) && !sedi(komu)) return;
      out.push({ skupina: 'Promises', nadpis: s.text,
                 pod: (komu ? komu + ', ' : '') +
                      (s.splneno ? 'kept' : zbyva(s.termin)),
                 kam: 'sliby', id: s.id });
    });

    // Kontaktní osoby. Vedou na Client plus, protože osoby kreslí jedině
    // ta obrazovka, a to vždycky pro JEDNOHO klienta (O.kontakty
    // v 40-obchod.js). Id nálezu je proto id KLIENTA, ne osoby: kdyby
    // tu stálo id osoby, obrazovka by se otevřela prázdná.
    (db.kontakty || []).forEach(function (o) {
      if (!sedi(o.jmeno) && !sedi(o.role) && !sedi(o.mail) && !sedi(o.tel)) return;
      var kdo = jmenoKlienta(o.klient);
      out.push({ skupina: 'Contacts', nadpis: o.jmeno,
                 pod: [o.role, kdo, o.mail || o.tel].filter(Boolean).join(', '),
                 kam: 'klient-plus', id: o.klient });
    });

    // Náklady. Popis nese záznam z novyNaklad(), nazev starší zápis;
    // hledá se obojí, aby se nález nelišil podle toho, kdy výdaj vznikl.
    db.naklady.forEach(function (n) {
      if (!sedi(n.popis) && !sedi(n.nazev) && !sedi(n.druh)) return;
      var zk = zakazka(n.zakazka);
      out.push({ skupina: 'Costs', nadpis: n.popis || n.nazev || 'Cost',
                 pod: [n.druh, zk ? zk.cislo + ' ' + zk.nazev : '',
                       n.mesicne ? 'monthly' : datum(n.datum)]
                      .filter(Boolean).join(', '),
                 strana: cislo(n.castka), kam: 'kasa', id: n.id });
    });

    // Předplatné. Vede na Cashflow, protože opakované výdaje kreslí ono.
    (db.predplatne || []).forEach(function (x) {
      if (!sedi(x.nazev) && !sedi(x.poznamka)) return;
      out.push({ skupina: 'Subscriptions', nadpis: x.nazev,
                 pod: x.dalsi ? 'next ' + datum(x.dalsi) : 'monthly',
                 strana: cislo(x.castka), kam: 'cashflow', id: x.id });
    });

    // Smlouvy. Cena ve smlouvě je ROČNÍ, tak se tak i píše. Číslo bez
    // období by se četlo jako měsíční platba, a to je dvanáctkrát vedle;
    // měsíční díl počítá smlouvyMesicne() a nepočítá se tady podruhé.
    (db.smlouvy || []).forEach(function (m) {
      if (!sedi(m.nazev) && !sedi(m.dodavatel) && !sedi(m.druh) &&
          !sedi(m.poznamka)) return;
      out.push({ skupina: 'Contracts', nadpis: m.nazev,
                 pod: [m.dodavatel, m.konec ? 'ends ' + datum(m.konec) : 'open ended']
                      .filter(Boolean).join(', '),
                 strana: cislo(m.cena) + '/y', kam: 'provoz', id: m.id });
    });

    // Objednávky. Vedou na Documents, tam mají vlastní řadu čísel.
    (db.objednavky || []).forEach(function (o) {
      if (!sedi(o.cislo) && !sedi(o.dodavatel) && !sedi(o.stav) &&
          !sedi(o.poznamka)) return;
      out.push({ skupina: 'Orders',
                 nadpis: [o.cislo, o.dodavatel].filter(Boolean).join(' '),
                 pod: [o.stav, datum(o.datum)].filter(Boolean).join(', '),
                 strana: cislo(o.castka), kam: 'dokumenty', id: o.id });
    });

    // Majetek. Popisek je den pořízení, ne zůstatková cena: odpis počítá
    // 98-bydleni.js a druhý vzorec tady by se s ním rozešel.
    (db.majetek || []).forEach(function (j) {
      if (!sedi(j.nazev)) return;
      out.push({ skupina: 'Assets', nadpis: j.nazev,
                 pod: j.porizeno ? 'bought ' + datum(j.porizeno) : '',
                 strana: cislo(j.cena), kam: 'provoz', id: j.id });
    });

    // Cesty. Pole kam v záznamu cesty je CÍL JÍZDY, ne obrazovka. Je to
    // jediné místo v datové vrstvě, kde se to jméno potká samo se sebou,
    // a proto to tady stojí napsané.
    (db.cesty || []).forEach(function (c) {
      if (!sedi(c.odkud) && !sedi(c.kam) && !sedi(c.ucel) && !sedi(c.kdo)) return;
      out.push({ skupina: 'Trips',
                 nadpis: [c.odkud, c.kam].filter(Boolean).join(' to '),
                 pod: [datum(c.datum), c.ucel].filter(Boolean).join(', '),
                 strana: cislo(c.km) + ' km', kam: 'provoz', id: c.id });
    });

    return out;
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
      return { vaha: vaha, vlastni: false, vzorek: 0, duvod: 'lost inquiries are not recorded' };
    });
    var odpovezene = db.nabidky.filter(function (n) {
      return n.stav === 'přijatá' || n.stav === 'odmítnutá';
    });
    if (odpovezene.length >= 5) {
      var prijate = odpovezene.filter(function (n) { return n.stav === 'přijatá'; }).length;
      v[2] = { vaha: prijate / odpovezene.length, vlastni: true,
               vzorek: odpovezene.length, duvod: '' };
    } else {
      v[2].duvod = 'so far ' + odpovezene.length + ' of 5 answered proposals';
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

  /** Stojí na té zakázce faktura vystavená v měsíci toho dne? Ptá se
      na VYSTAVENÍ, ne na zaplacení: zaplacená faktura z pipeline zmizela,
      protože peníze došly, a nezaplacená v ní stojí jako jistý příjem.
      V obou případech je ten měsíc už zastoupený a druhý řádek by byl
      tentýž příjem podruhé. */
  function fakturaVMesici(idZakazky, kdy) {
    return db.platby.some(function (p) {
      return p && p.zakazka === idZakazky && p.vystaveno &&
        stejnyMesic(zDne(p.vystaveno), kdy);
    });
  }

  /** Co se očekává, po položkách, s vahou podle fáze. Jisté je to,
      co je vystavené nebo zálohované, zbytek je vážený. */
  function pipeline() {
    var v = konverze();
    var out = [];
    db.platby.forEach(function (p) {
      if (p.zaplaceno || !p.vystaveno) return;
      // Ruční faktura (vlna 6) má zakazka null a klienta rovnou na sobě.
      // Bez této větve by její řádek ve výhledu postrádal jméno klienta.
      var zk = zakazka(p.zakazka);
      out.push({
        druh: 'faktura', id: p.id, nazev: 'Invoice ' + p.cislo,
        klient: zk ? jmenoKlienta(zk.klient) : jmenoKlienta(p.klient),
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
    //
    // MĚSÍC, NA KTERÝ UŽ FAKTURA STOJÍ, SE PŘESKAKUJE. Do vlny 16 se
    // dvanáct paušálů počítalo natvrdo, bez ohledu na to, jestli za ně
    // faktura vznikla. Dnes se nic nedublovalo jen shodou okolností:
    // smyčka začíná na m = 1, tedy až příštím měsícem, a paušál se
    // vystavuje na měsíc probíhající. Jakmile ho David vystaví dopředu,
    // což je u paušálu běžné, započítá se ten měsíc DVAKRÁT: jednou
    // jako vystavená faktura ze smyčky nad tímhle blokem a podruhé jako
    // očekávaný paušál. Změřeno na zkušebních datech třikrát:
    //   * jak data leží (z004 má pausal 0): 90 000 Kč před i po, tedy
    //     rozdíl 0 Kč, protože dnes žádná zakázka v péči paušál nemá,
    //   * s paušálem 9 000 Kč u z004 a bez faktury dopředu: 198 000 Kč
    //     před i po, tedy oprava nestojí nic tam, kde se nic nedublovalo,
    //   * s týmž paušálem a s fakturou vystavenou na příští měsíc:
    //     207 000 az 198 000 Kč a vážené 178 200 az 169 200 Kč, tedy
    //     o celý jeden paušál míň. Dvanáct řádků paušálu je jedenáct.
    //
    // Rozestup měsíců zůstává na posun(dnes(), m * 30), i když to není
    // kalendářní měsíc: dvanáctý krok tak padne ještě do okna, které
    // simulace() počítá, kdežto kalendářní dvanáctý měsíc by z něj vypadl
    // a runway by se změnila i tam, kde se nic nedublovalo. Opravuje se
    // dvojí započtení, ne rozvržení.
    db.zakazky.forEach(function (z) {
      if (z.faze !== 7 || !z.pausal) return;
      for (var m = 1; m <= 12; m++) {
        var kdy = posun(dnes(), m * 30);
        if (fakturaVMesici(z.id, kdy)) continue;
        out.push({
          druh: 'pausal', id: z.id + '-' + m, nazev: 'Retainer ' + z.nazev,
          klient: jmenoKlienta(z.klient), castka: z.pausal, vaha: 1,
          vazene: z.pausal, kdy: kdy, jiste: true
        });
      }
    });
    return out.sort(function (a, b) { return a.kdy - b.kdy; });
  }

  // ============================================================
  // DPH
  //
  // Do vlny 16 byl dphPlatce přepínač, který nepočítal nic: sazba
  // nebyla nikde, platba neměla ani základ, ani daň, a odtok o DPH
  // nevěděl. Cashflow z toho kreslilo odhad 21 procent ze zaplaceného
  // za měsíc, runway ale počítala pořád stejně, takže dvě obrazovky nad
  // týmiž penězi měly každá jiné číslo.
  //
  // Sazby jsou dvě, základní a snížená. Platí od 1. 1. 2024, kdy se dvě
  // snížené sazby (15 a 10) slily do jedné dvanáctiprocentní. Sazba
  // patří k jednotlivé faktuře, ne do nastavení: v nastavení leží jen
  // ta, kterou appka nabídne (nastaveni.dphSazba).
  // ============================================================

  var DPH_SAZBY = [21, 12];

  /** Sazba z nastavení, nebo základní. Nula ani nesmysl se nepropustí:
      sazbu čte rozpis faktury a nulová sazba u plátce je tichá chyba. */
  function dphSazba() {
    var s = Number(db.nastaveni.dphSazba);
    return (isFinite(s) && s > 0 && s <= 100) ? s : 21;
  }

  /** Rozpis jedné faktury. Sjednaná cena je BEZ DPH, protože ceník je
      bez DPH a fakturuje se firmám; plátce k ní daň přičte, neplátce
      nemá co přičíst. Vrací základ, daň a celkem k úhradě, tedy tři
      čísla, která patří na doklad.

      Zaokrouhluje se daň, ne celek: základ je sjednaná částka a ta se
      měnit nemá. */
  function dphRozpis(zaklad, sazba) {
    var z = Math.round(Number(zaklad) || 0);
    var s = Number(sazba);
    if (!isFinite(s) || s <= 0) return { zaklad: z, sazba: 0, dph: 0, celkem: z };
    var d = Math.round(z * s / 100);
    return { zaklad: z, sazba: s, dph: d, celkem: z + d };
  }

  /** Kolik DPH měsíčně odteče. Nula u neplátce, když se nevynutí.

      POČÍTÁ SE ZE DVANÁCTI MĚSÍCŮ ZPĚT, ne z tohohle měsíce. Odtok je
      stálá měsíční veličina a simulace ho odečítá dvanáctkrát po sobě;
      měsíc, ve kterém zrovna nikdo nezaplatil, by runway nafoukl
      a příští měsíc srazil. Cashflow počítá jeden měsíc, protože
      odpovídá na jinou otázku, tedy kolik odvedu teď.

      Daň se sečte z platba.dph, tedy z toho, co na fakturách doopravdy
      stálo. Kde daň zapsaná není (faktury z doby před plátcovstvím,
      migrace 14 jim dala nulu), spočítá se daň OBSAŽENÁ v částce, tedy
      castka * sazba / (100 + sazba): kdyby se počítalo castka * sazba
      / 100, vyšel by odvod o pětinu vyšší, než jaký ve skutečnosti je.

      ODPOČET DPH NA VSTUPU SE NEODEČÍTÁ, a je to vědomé: appka u nákladu
      neví, jestli doklad daň nesl a v jaké sazbě. Odvod je proto horní
      odhad, tedy chyba na stranu KRATŠÍ runway. Vymyslet si odpočet by
      byla chyba na tu druhou stranu, a ta se pozná až u finančáku. */
  function dphOdvod(vynut) {
    if (!vynut && !db.nastaveni.dphPlatce) return 0;
    var sazba = dphSazba();
    var od = posun(dnes(), -365);
    var dan = 0, bezDane = 0;
    db.platby.forEach(function (p) {
      if (!p || !p.zaplaceno) return;
      if (zDne(p.zaplaceno) < od) return;
      var d = Number(p.dph);
      if (isFinite(d) && d > 0) { dan += d; return; }
      var c = Number(p.castka);
      if (isFinite(c) && c > 0) bezDane += c;
    });
    return Math.round((dan + Math.round(bezDane * sazba / (100 + sazba))) / 12);
  }

  /** Co udělá plátcovství s runwayí. Odpověď je runway před a po, stejným
      strojem jako scénáře: simulace() nad toutéž pipeline, jen s jiným
      odtokem. Kdyby si to obrazovka počítala vlastním vzorcem, měla by
      Cashflow jiné číslo než Runway, a přesně to se dělo do vlny 16.

      Vrací se to i neplátci: otázka "co se stane, až se jím stanu" je
      ta, kvůli které se obratRok() vůbec hlídá. */
  function dphDopad() {
    var platce = !!db.nastaveni.dphPlatce;
    var odvod = dphOdvod(true);
    var o = odtok();
    var bez = { celkem: o.celkem - o.dph };
    var s = { celkem: bez.celkem + odvod };
    var p = pipeline();
    var z = db.nastaveni.zustatek;
    var simBez = simulace(p, bez, z);
    var simS = simulace(p, s, z);
    return {
      platce: platce,
      sazba: dphSazba(),
      obdobi: db.nastaveni.dphObdobi === 'mesic' ? 'mesic' : 'ctvrtleti',
      odvod: odvod,
      odtokBez: bez.celkem,
      odtokSDph: s.celkem,
      tydnuBez: simBez.runwayTydnu,
      tydnuSDph: simS.runwayTydnu,
      rozdilTydnu: (simBez.runwayTydnu === null || simS.runwayTydnu === null)
        ? null : simS.runwayTydnu - simBez.runwayTydnu
    };
  }

  /** Měsíční díl smluv ze zázemí. Cena ve smlouvě je ROČNÍ, tak ji čte
      i smMesicne() v 98-bydleni.js, a dvě čísla nad týmž registrem by se
      rozešla první změnou pravidla. */
  function smlouvyMesicne() {
    return (db.smlouvy || []).reduce(function (a, s) {
      return a + Math.round((Number(s && s.cena) || 0) / 12);
    }, 0);
  }

  /** Předplatné za měsíc. Každá položka je měsíční platba, datum dalsi
      říká kdy, ne jestli. */
  function predplatneMesicne() {
    return (db.predplatne || []).reduce(function (a, p) {
      return a + (Number(p && p.castka) || 0);
    }, 0);
  }

  // ============================================================
  // NÁKLADY ZA OBDOBÍ (mezera M22)
  //
  // Report za období uměl fakturováno, zaplaceno a nezaplaceno, a u dvou
  // dalších čísel musel napsat, že jsou za jiné období než zbytek
  // tabulky (75-report.js, vetaPenez): obrat uměl jedině kalendářní rok
  // z obratRok() a náklady jedině odtok().provoz, tedy měsíční veličinu,
  // která sčítá db.naklady bez ohledu na datum i na příznak mesicne.
  //
  // MĚSÍČNÍ NÁKLAD SE ZA OBDOBÍ POČÍTÁ TOLIKRÁT, KOLIKRÁT V NĚM NASTAL.
  // Je to celý rozdíl mezi "kolik mě to stojí měsíčně" a "kolik mě to
  // stálo od ledna do června": pět tisíc měsíčně je za pololetí třicet
  // tisíc, ne pět. Termín je den v měsíci, který drží datum (a když ho
  // záznam nemá, den z dalsi); v měsíci, který ten den nemá, padne na
  // poslední den měsíce, protože platba se neztratí, jen se posune.
  //
  // SLOŽENÍ JE TOTÉŽ JAKO U odtok().provoz, tedy náklady, předplatné
  // a měsíční díl smluv. Jedině tak se dá číslo za období postavit vedle
  // měsíčního odtoku a porovnat; kdyby tady stálo jen db.naklady, byla
  // by to třetí definice provozních nákladů v jedné appce.
  //
  // JEDEN ROZDÍL PROTI smlouvyMesicne() TU JE, a je vědomý: měsíční díl
  // se počítá jen za měsíce, ve kterých smlouva doopravdy běžela (mezi
  // zacatek a konec). Měsíční pohled tuhle otázku položit nemůže,
  // protože nemá měsíc, kterého by se ptal; období ho má, a smlouva,
  // která loni skončila, letos nestojí nic.
  // ============================================================

  /** Den v měsíci, na který připadá opakovaná platba. Bere se z data
      záznamu, a když ho nemá, z data další platby; bez obojího první,
      protože měsíc, ve kterém se platí, je jistý, a den v něm ne. */
  function denPlatby(zaznam) {
    var d = denNeboNic(zaznam && zaznam.datum) || denNeboNic(zaznam && zaznam.dalsi);
    return d ? d.getDate() : 1;
  }

  /** Kolikrát mezi od a do nastal měsíční termín na den vMesici.
      odKdy je den, od kterého platba vůbec běží (prázdno znamená
      "běží odjakživa", tedy záznam bez data, který v datech leží
      a platí se dál).

      Strop na tisíc měsíců není opatrnost, je to pojistka: období
      přiletí z obrazovky a překlep v roce (9999 místo 2026) by jinak
      nechal smyčku běžet skoro sto tisíc kol. */
  function mesicniVyskyty(od, doKdy, vMesici, odKdy) {
    var a = denNeboNic(od);
    var b = denNeboNic(doKdy);
    if (!a || !b || b < a) return 0;
    var pocet = 0;
    var m = new Date(a.getFullYear(), a.getMonth(), 1);
    for (var i = 0; i < 1000 && m <= b; i++) {
      var poslednivMesici = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
      var kdy = den(new Date(m.getFullYear(), m.getMonth(),
                             Math.min(vMesici, poslednivMesici)));
      if (kdy >= od && kdy <= doKdy && (!odKdy || kdy >= odKdy)) pocet++;
      m = new Date(m.getFullYear(), m.getMonth() + 1, 1);
    }
    return pocet;
  }

  /** Kolik měsíců období protíná. Počítá se po kalendářních měsících,
      protože po nich se platí opakované výdaje. */
  function mesicuVObdobi(od, doKdy) {
    var a = denNeboNic(od);
    var b = denNeboNic(doKdy);
    if (!a || !b || b < a) return 0;
    return (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()) + 1;
  }

  /** Náklady za období. Vrací součet, rozpad po zdrojích, položky
      i součty po druzích, aby Report nemusel nad týmiž daty počítat
      podruhé a rozejít se s tímhle číslem.

      krat u položky je, kolikrát se v období zaplatila; celkem je
      castka krát krat. Jednorázový náklad bez data se do žádného období
      nepočítá: den, kdy se stal, není známý a hádat ho by znamenalo
      posunout výdaj do měsíce, ve kterém nebyl. */
  function nakladyObdobi(od, doKdy) {
    var a = String(od || DEN_OD);
    var b = String(doKdy || DEN_DO);
    var polozky = [];
    var soucet = { naklady: 0, predplatne: 0, smlouvy: 0 };

    db.naklady.forEach(function (n) {
      if (!n) return;
      // Náklad s příznakem predplatne se přeskakuje ze stejného důvodu
      // jako v odtok(): nese ho db.predplatne a jinak by se počítal
      // dvakrát. Je to druhé a poslední místo, kde se ten příznak ptá.
      if (n.predplatne === true) return;
      var castka = Number(n.castka) || 0;
      var krat = n.mesicne
        ? mesicniVyskyty(a, b, denPlatby(n), n.datum || '')
        : ((n.datum && n.datum >= a && n.datum <= b) ? 1 : 0);
      if (!krat) return;
      soucet.naklady += castka * krat;
      polozky.push({ zdroj: 'naklad', id: n.id, nazev: n.popis || n.nazev || 'Cost',
                     druh: n.druh || '', castka: castka, krat: krat,
                     celkem: castka * krat });
    });

    (db.predplatne || []).forEach(function (x) {
      if (!x) return;
      var castka = Number(x.castka) || 0;
      var krat = mesicniVyskyty(a, b, denPlatby(x), '');
      if (!krat) return;
      soucet.predplatne += castka * krat;
      polozky.push({ zdroj: 'predplatne', id: x.id, nazev: x.nazev || 'Subscription',
                     druh: 'subscription', castka: castka, krat: krat,
                     celkem: castka * krat });
    });

    (db.smlouvy || []).forEach(function (m) {
      if (!m) return;
      var dil = Math.round((Number(m.cena) || 0) / 12);
      if (!dil) return;
      // Období se ořízne dobou, po kterou smlouva běžela, a uvnitř něj
      // se měsíční díl počítá TÝMŽ pravidlem jako u nákladů: den v měsíci
      // drží začátek smlouvy. Bez toho by týdenní report nesl celý
      // měsíční díl každé smlouvy, tedy třikrát víc, než v tom týdnu
      // odteklo. Smlouva bez začátku běží odjakživa, bez konce běží dál.
      var odKdy = (m.zacatek && m.zacatek > a) ? m.zacatek : a;
      var doKdyS = (m.konec && m.konec < b) ? m.konec : b;
      var krat = mesicniVyskyty(odKdy, doKdyS, denPlatby({ datum: m.zacatek }), '');
      if (!krat) return;
      soucet.smlouvy += dil * krat;
      polozky.push({ zdroj: 'smlouva', id: m.id, nazev: m.nazev || 'Contract',
                     druh: m.druh || 'contract', castka: dil, krat: krat,
                     celkem: dil * krat });
    });

    // Po druzích, v pořadí od největšího. Je to ta tabulka, kterou
    // M22 jmenuje jako "výdaje po kategoriích"; druh je klíč tak, jak
    // ho zapsal novyNaklad(), a prázdný druh je vlastní řádek, ne nula.
    var mapa = {};
    var poradi = [];
    polozky.forEach(function (x) {
      var k = x.druh || 'other';
      if (mapa[k] === undefined) { mapa[k] = 0; poradi.push(k); }
      mapa[k] += x.celkem;
    });

    return {
      od: a, do: b,
      mesicu: mesicuVObdobi(a, b),
      naklady: soucet.naklady,
      predplatne: soucet.predplatne,
      smlouvy: soucet.smlouvy,
      celkem: soucet.naklady + soucet.predplatne + soucet.smlouvy,
      podleDruhu: poradi.map(function (k) { return { druh: k, castka: mapa[k] }; })
        .sort(function (x, y) { return y.castka - x.castka; }),
      polozky: polozky.sort(function (x, y) { return y.celkem - x.celkem; })
    };
  }

  /** Kolik peněz za měsíc odteče. Provoz, osobní odběr, daň a DPH.
      Daň je pevná částka u paušálního režimu a procento u záloh,
      protože tvar odtoku je v obou případech jiný.

      DO VLNY 16 ZNAL PROVOZ JEN db.naklady, a runway byla optimistická
      přesně o předplatné a o smlouvy. Cashflow je přitom sčítalo obojí
      (cfOpakujici v 20-penize.js) a smMesicne() v 98-bydleni.js taky,
      takže dvě obrazovky nad týmiž penězi měly každá jiné číslo. Změřeno
      na zkušebních datech (200 000 na účtu, odběr 35 000, paušální daň,
      15 000 nákladů, 2 300 předplatného, 6 000 měsíčního dílu smluv):
      odtok 59 984 az 68 284 Kč, runway 158 az 135 dnů, tedy 23 az 19
      týdnů. Čtyři týdny runwaye chyběly, protože se ta částka nikde
      neodečítala. DPH k tomu na týchž datech přidá 434 Kč měsíčně
      a jeden den, protože zaplacených faktur je za rok málo; u plné
      dvanáctiměsíční historie je odvod 21/121 obratu, tedy zhruba
      jeho šestina.

      NÁKLAD S PŘÍZNAKEM predplatne SE PŘESKAKUJE. Je to jediné místo,
      kde se ten příznak z migrace 13 na něco ptá, a ptá se přesně na to,
      k čemu vznikl: náklad, který je ve skutečnosti předplatné a nese
      ho db.predplatne, by se jinak počítal dvakrát.

      Rozpad se vrací celý, aby obrazovka uměla říct, z čeho odtok je,
      a nemusela ho počítat podruhé. provoz je součet všeho provozního,
      tedy nákladů, předplatného a smluv dohromady, protože Runway ho
      kreslí jako jeden řádek; kdo chce jednotlivě, čte naklady,
      predplatne a smlouvy vedle něj. */
  function odtok() {
    var n = db.nastaveni;
    var naklady = db.naklady.reduce(function (a, x) {
      return (x && x.predplatne === true) ? a : a + (Number(x.castka) || 0);
    }, 0);
    var predpl = predplatneMesicne();
    var smlouvy = smlouvyMesicne();
    var provoz = naklady + predpl + smlouvy;
    var dan = n.danovyRezim === 'pausalni'
      ? n.pausalniDan
      : Math.round(penize().zaplaceno * n.rezerva / 100);
    var dph = dphOdvod();
    return {
      provoz: provoz,
      naklady: naklady,
      predplatne: predpl,
      smlouvy: smlouvy,
      odber: n.osobniOdber,
      dan: dan,
      dph: dph,
      celkem: provoz + n.osobniOdber + dan + dph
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

  /** První týden dopředu, na který nepadá termín ani jedné živé zakázky.
      Varuje dřív než sezónnost a nepotřebuje k tomu roky historie.
      Měří se termíny, ne odpracovaný čas: appka hodiny nesbírá. */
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
  // Co se do čísla nevejde, drží varovani. Paušál, který zatím nikdo
  // nepodepsal, nebo zakázka za zápornou cenu: runway o nich mlčí,
  // a mlčení je tady lež, protože se člověk rozhoduje podle toho čísla.
  // Dvě varování odešla i s tím, na čem stála. Kapacita, tedy že se
  // zakázka do týdne nevejde, stála na zapsaných minutách proti
  // týdennímu stropu a odešla se škrtem hodin. Dlouhý vztah u zdražení,
  // tedy že runway spočítá peníze, ale ne to, že klient odejde, odešel
  // 20. srpna se škrtem hodinovky a s pákou Zdražení.
  // ============================================================

  /** Nová zakázka ze scénáře se rozloží na čtyři týdny. Je to plánovací
      jednotka, ne měření: appka neví, do kdy to klient chce. Plyne z toho
      termín, od kterého se počítá platba. Kapacita, tedy druhá půlka
      odpovědi, stávala na témž předpokladu a odešla se škrtem hodin. */
  var SCENAR_TYDNU = 4;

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

  function varuj(seznam, druh, text) { seznam.push({ druh: druh, text: text }); }

  /** Scénář. Vezme seznam změn a vrátí runway před a po, aniž by cokoli
      uložil. Změna je { co: ... } a umí čtyři druhy:

        { co: 'zakazka', cena, odKdy }          vezmu zakázku
        { co: 'ztrataKlienta', klient }         ztratím klienta
        { co: 'pausal', castka }                sjednám paušál
        { co: 'volno', tydnu }                  vezmu si volno

      Pátý druh, tedy zdražím o procento, odešel 20. srpna se škrtem
      hodinovky. Násobil neprodanou pipeline procentem
      a vydával varování o dlouhých klientech; obojí je pryč, viz oddíl
      o škrtu v docs/16-backlog.md.

      Prázdný seznam musí vrátit přesně to, co vrací vyhled(). Je to
      zkouška celého modulu: když se to rozejde, počítá se dvakrát
      totéž dvěma cestami a jedna z nich lže. */
  function scenar(zmeny) {
    var seznam = Array.isArray(zmeny) ? zmeny : (zmeny ? [zmeny] : []);
    var o = odtok();
    var zaklad = pipeline();
    var upravena = zaklad.map(kopiePolozky);
    var varovani = [];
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
          varuj(varovani, 'zapornaCena', 'A job at a negative price is not a scenario, ' +
            'it did not get into the number. Losing money is drawn by losing a client, not by a job.');
          return;
        }
        var cena = Math.max(0, Math.round(z.cena || 0));
        var konec = posun(odKdyScenare(z.odKdy), SCENAR_TYDNU * 7);
        zakazekNavic++;
        upravena.push({
          druh: 'zakazka', id: 'scenar-z' + zakazekNavic,
          nazev: 'Job from scenario', klient: '',
          castka: cena, vaha: 1, vazene: cena,
          kdy: ocekavanaPlatba({ termin: den(konec) }), jiste: true
        });
        return;
      }

      // Ztratím klienta. Vystavené faktury zůstávají: za odvedenou práci
      // se platí, i když klient odejde. Mizí budoucí práce a paušál,
      // tedy to, co by teprve přišlo.
      if (z.co === 'ztrataKlienta') {
        var kl = klientPodle(z.klient);
        if (!kl) {
          varuj(varovani, 'neznamy', 'I do not know the client from the scenario, it did not get into the number.');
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
            druh: 'pausal', id: 'scenar-pausal-' + m, nazev: 'Retainer from scenario',
            klient: '', castka: castka, vaha: 1, vazene: castka,
            kdy: posun(dnes(), m * 30), jiste: true
          });
        }
        varuj(varovani, 'smlouva', 'A retainer counts into runway as certain income. ' +
          'Until it is signed it is a promise, and a promise can be cancelled by mail.');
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

      varuj(varovani, 'neznama', 'I do not know the change "' + z.co + '", it did not get into the number.');
    });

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
      varuj(varovani, 'obzor', 'Time off beyond a year sits behind the horizon of the ' +
        'simulation, it counts twelve months. The difference leaned on the ceiling and the real impact ' +
        'is worse than this number.');
    }

    if (tydnuVolna && !rozdil && !dopad) {
      varuj(varovani, 'volno', 'The time off did not show up in runway, the moved payments stayed ' +
        'before the day the account crosses zero. Work that would arrive in that time ' +
        'is not in the data, so the number cannot subtract it.');
    }

    return {
      pred: { tydnu: pred.runwayTydnu, datum: pred.doKdy },
      po: { tydnu: po.runwayTydnu, datum: po.doKdy },
      rozdilTydnu: rozdil,
      dopadKc: dopad,
      varovani: varovani,
      // Bez zůstatku na účtu runway neexistuje, ale dopad v korunách
      // ano. Vrací se proto, co se spočítat dá, a duvod řekne, co chybí.
      // Vymyslet zbytek by bylo horší než nevrátit nic.
      duvod: pred.maZustatek ? ''
        : 'Without a balance on the account runway is not counted. The impact in korunas holds anyway.'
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
    { kdy: '2025-02-02', co: 'AI Act, article 4: AI literacy',
      koho: 'every operator of an AI system, regardless of size',
      dozor: 'ČTÚ', prodam: 'AI literacy training for the whole team, half a day.' },
    { kdy: '2026-08-02', co: 'AI Act, article 50: transparency duty',
      koho: 'whoever runs chatbots and generated content',
      dozor: 'ČTÚ', prodam: 'Audit of output labelling and chatbot adjustments.' },
    { kdy: '2025-06-28', co: 'Accessibility, act 424/2023 and the EAA',
      koho: 'e-shops and service providers',
      dozor: 'ČOI', prodam: 'Website accessibility audit and remediation.' },
    { kdy: '2025-11-01', co: 'NIS2, the new cybersecurity act',
      koho: 'thousands of firms that do not know about it',
      dozor: 'NÚKIB', prodam: 'Initial assessment of whether it applies to them.' },
    { kdy: '2026-01-01', co: 'Accounting act amendment, 316/2025',
      koho: 'accounting entities',
      dozor: '', prodam: 'Adjusting the link to the accounting system.' },
    { kdy: '2027-12-02', co: 'AI Act: high-risk systems, first wave',
      koho: 'operators of high-risk systems',
      dozor: 'ČTÚ', prodam: 'Nothing yet, it is far away. Do not sell urgency that is not there.' },
    { kdy: '2028-08-02', co: 'AI Act: high-risk systems, second wave',
      koho: 'the same as above',
      dozor: 'ČTÚ', prodam: 'Nothing yet.' }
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
  // MOJE TERMÍNY
  //
  // POVINNOSTI výš je tabulka toho, co se dá klientům PRODAT: AI Act,
  // EAA, NIS2. Tenhle oddíl je opak, tedy termíny, u kterých přijde
  // pokuta MNĚ. Do vlny 16 nebyly v appce nikde, ačkoliv je to jediná
  // skupina termínů, kterou nesmí zmeškat David sám.
  //
  // Je to zdroj událostí, ne kolekce: datumy plynou ze zákona a z
  // daňového režimu, takže je nemá kdo zapisovat a uložený termín by
  // byl jen kopie, která se rozejde s pravidlem. Tvar události je týž
  // jako u sesberUdalosti() (den, druh, nadpis, pod, kam, id), aby to
  // kalendář uměl přečíst bez druhého překladu, ale do sesberUdalosti()
  // se to NEVLÉVÁ: klientské události a moje povinnosti jsou dvě různé
  // otázky a mřížka kalendáře k nim potřebuje vlastní tečku.
  //
  // ODKUD JSOU DATUMY. Všechno jsou zákonné lhůty, ne zvyklosti:
  //   paušální daň: § 38lk odst. 1 zákona 586/1992 Sb., záloha je
  //     splatná do 20. dne měsíce, NA KTERÝ se platí (od roku 2023;
  //     dřív se platilo do 20. dne měsíce následujícího),
  //   záloha na sociální: § 14a odst. 1 zákona 589/1992 Sb., splatná
  //     od prvního do POSLEDNÍHO dne měsíce, za který se platí
  //     (od 1. 1. 2019; do té doby to bylo do 20. dne měsíce dalšího),
  //   záloha na zdravotní: § 7 odst. 2 zákona 592/1992 Sb., splatná
  //     do 8. dne měsíce NÁSLEDUJÍCÍHO,
  //   přiznání k dani z příjmů: § 136 odst. 1 a 2 daňového řádu, tedy
  //     3 měsíce po konci roku, a o měsíc víc při elektronickém podání.
  //     Počítá se ta delší lhůta, tedy 1. 5.: OSVČ má od 1. 1. 2023
  //     datovou schránku ze zákona, takže podává elektronicky vždycky,
  //   přehled OSSZ: § 15 odst. 1 zákona 589/1992 Sb., do jednoho měsíce
  //     ode dne, ve kterém mělo být podáno přiznání, tedy 1. 6.,
  //   přehled zdravotní pojišťovně: § 24 odst. 2 zákona 592/1992 Sb.,
  //     táž lhůta jednoho měsíce, tedy taky 1. 6.,
  //   přiznání k DPH a kontrolní hlášení: § 101 odst. 1 a § 101c
  //     zákona 235/2004 Sb., do 25 dnů po skončení zdaňovacího období.
  //     U fyzické osoby má kontrolní hlášení tutéž lhůtu jako přiznání,
  //     takže je to jeden řádek, ne dva na týž den.
  //
  // POSUN NA PRACOVNÍ DEN SE NEPOČÍTÁ. Padne-li lhůta na víkend nebo
  // svátek, posouvá ji § 33 odst. 4 daňového řádu na nejbližší pracovní
  // den. Appka to nedělá, protože by k tomu potřebovala tabulku svátků
  // včetně pohyblivých Velikonoc; ukazuje proto lhůtu zákonnou, tedy
  // nikdy pozdější, než jaká doopravdy je. Chyba jde na stranu "radši
  // o den dřív", což je u pokuty ta správná strana.
  //
  // CO TU SCHVÁLNĚ NENÍ: doplatek pojistného po podání přehledu (lhůta
  // běží od DNE PODÁNÍ, který appka nezná, ne od data v kalendáři),
  // souhrnné hlášení (jen při obchodu do EU) a silniční daň (jen u
  // vozidel nad 12 tun). Vymyslet u nich datum by bylo horší než mlčet.
  // ============================================================

  /** Moje povinnosti na dopředu daný počet dnů, ve výchozím stavu rok.
      Vrací se seřazené podle dne; co je za horizontem, se nevrací
      vůbec, protože termínovník na dva roky dopředu nikdo nečte. */
  function mojeTerminy(dnu) {
    var d0 = dnes();
    var kolik = Number(dnu);
    var doKdy = posun(d0, (isFinite(kolik) && kolik > 0) ? kolik : 365);
    var n = db.nastaveni;
    var pausalni = n.danovyRezim === 'pausalni';
    var platce = !!n.dphPlatce;
    var ven = [];

    function pridej(kdy, klic, nadpis, pod, castka) {
      if (kdy < d0 || kdy > doKdy) return;
      ven.push({
        den: den(kdy), druh: 'moje', klic: klic,
        nadpis: nadpis, pod: pod, castka: castka || 0,
        kam: 'radar', id: klic + '-' + den(kdy)
      });
    }

    // Měsíční platby. Třináct měsíců pokryje rok dopředu i tehdy, když
    // termín tohohle měsíce ještě nebyl.
    for (var i = 0; i <= 13; i++) {
      var rok = d0.getFullYear();
      var mes = d0.getMonth() + i;
      if (pausalni) {
        pridej(new Date(rok, mes, 20), 'pausalni-dan',
               'Flat tax advance',
               'Due on the 20th of the month it covers.',
               Number(n.pausalniDan) || 0);
      } else {
        // Nula jako den měsíce dalšího je poslední den měsíce tohohle.
        pridej(new Date(rok, mes + 1, 0), 'soc-zaloha',
               'Social insurance advance',
               'Due by the last day of the month it covers.', 0);
        pridej(new Date(rok, mes + 1, 8), 'zdrav-zaloha',
               'Health insurance advance',
               'Due by the 8th of the following month.', 0);
      }
      if (platce && n.dphObdobi === 'mesic') {
        pridej(new Date(rok, mes + 1, 25), 'dph-priznani',
               'VAT return and control statement',
               'For ' + MESICE_1[((mes % 12) + 12) % 12] + ', due 25 days after the month ends.', 0);
      }
    }

    // Čtvrtletní DPH. Období končí v březnu, červnu, září a prosinci,
    // lhůta je 25. den měsíce po konci období.
    if (platce && n.dphObdobi !== 'mesic') {
      for (var q = 0; q <= 5; q++) {
        var ctvrt = Math.floor(d0.getMonth() / 3) + q;
        var konec = new Date(d0.getFullYear(), ctvrt * 3 + 3, 25);
        pridej(konec, 'dph-priznani', 'VAT return and control statement',
               'For Q' + ((ctvrt % 4) + 1) + ', due 25 days after the quarter ends.', 0);
      }
    }

    // Roční termíny. V paušálním režimu se přiznání ani přehledy
    // nepodávají, dokud jeho podmínky trvají, takže se ani neukazují.
    if (!pausalni) {
      for (var r = 0; r <= 1; r++) {
        var y = d0.getFullYear() + r;
        pridej(new Date(y, 4, 1), 'priznani-dan',
               'Income tax return',
               'For ' + (y - 1) + ', electronic filing, four months after the year ends.', 0);
        pridej(new Date(y, 5, 1), 'prehled-ossz',
               'Social insurance statement',
               'For ' + (y - 1) + ', one month after the tax return deadline.', 0);
        pridej(new Date(y, 5, 1), 'prehled-zp',
               'Health insurance statement',
               'For ' + (y - 1) + ', one month after the tax return deadline.', 0);
      }
    }

    return ven.sort(function (a, b) {
      return a.den < b.den ? -1 : (a.den > b.den ? 1 : 0);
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
  //    a mlčení je tady výsledek, ne chyba. Po škrtu hodin zbylo osm
  //    pravidel ze čtrnácti a mlčí o to častěji.
  //
  // 3. Revize nikdy nezvoní. Notifikace jsou tři (peníze po splatnosti,
  //    spadlá služba, slib do 24 h) a nález mezi ně nepatří. Dozví se
  //    o něm ten, kdo obrazovku otevře.
  // ============================================================

  /** Prahy mlčení z docs/10-smlouva-revize.md, na jednom místě.
      Když se hýbou, hýbou se tady, ne rozeseté po osmi pravidlech.

      r5Dnu je 14, ne 21 jako ve smlouvě. Spor, který tu stál dřív, byl
      celý o hodinách: tabulka v 09-agent.md tvrdí u R5 práh 21 dní
      a zároveň o témž řádku, že se pravidlo chytá s nejstarší hodinou
      starou 18 dní. Nejstarší hodina odešla se škrtem hodin a s ní ten
      spor. Zůstává 14 dní, tedy obecná hranice kusového nálezu.
      Posunout práh na 21 je dnes samostatná úvaha, ne úklid po hodinách.

      strop je 3, ne 5. Pět řádků bylo počítáno na čtrnáct pravidel, tedy
      zhruba třetinu z nich, a táž třetina z osmi vychází na tři. Na pět
      se seznam dostat umí i po škrtu, protože R4, R5, R6, R11 a R12
      vyrábějí nález na každý předmět zvlášť. Jenže to už není široký
      záběr, to je jedna vada opsaná pětkrát. Tři řádky drží slib, že
      seznam je výběr, ne výpis. */
  var PRAH = {
    kusovyDnu: 14,
    kusovaCastka: 10000,
    r5Dnu: 14,
    r5Castka: 5000,
    rocne: 3000,
    vzorek: 2,
    odlozNa: 90,
    odlozRust: 1.3,
    strop: 3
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
  // PRAVIDLA. Podmínky a prahy jsou z tabulky v 09-agent.md. Kde se
  // podmínka rozešla se skutečnými daty, je to napsané u pravidla.
  //
  // ZE ČTRNÁCTI PRAVIDEL ZBYLO OSM: R4, R5, R6, R7, R11, R12, R13, R14.
  // Šest stálo výhradně na zapsaných hodinách a odešlo celé se škrtem
  // hodin: R1 (zakázka přeplavala cenu), R2 (typ práce vydělává míň),
  // R3 (odhad se podstřeluje), R8 (péče bez paušálu), R9 (díry v zápisu
  // času) a R10 (hodiny na zakázce zdarma). R5 přišlo o hodinovou větev,
  // R11 o expozici počítanou z odpracovaného.
  //
  // Nepřečíslovalo se. R7 je pořád R7, i když je čtvrté v pořadí: název
  // pravidla nese id nálezu a odložené nálezy leží v datech uživatele,
  // takže by se po přečíslování probudily pod cizím jménem.
  //
  // ZTRÁTU POČÍTÁ JEDINÉ PRAVIDLO, R13. Zbylých sedm je posun, riziko
  // a příležitost, tedy pod čarou. Hlavní číslo Auditu proto bude
  // častěji nula než dřív a rytý řádek na Runway se častěji obejde bez
  // částky. Obojí obrazovka umí a říká to větou, ale je to nový normální
  // stav, ne porucha.
  // ------------------------------------------------------------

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
        nadpis: 'Client pays late',
        veta: k.jmeno + ', median ' + dnu(Math.round(m)) + ' past due, ' + kc(visi) + ' outstanding',
        castka: visi, vzorek: zpozdeni.length,
        kam: 'klient', co: k.id,
        rozpad: [
          radek('Paid invoices', String(zpozdeni.length)),
          radek('Median delay', dnu(Math.round(m))),
          radek('Worst', dnu(Math.max.apply(null, zpozdeni))),
          radek('Outstanding now', kc(visi))
        ]
      }));
    });
    return out;
  }

  /** R5, hotová práce leží nevyfakturovaná. Jediné pravidlo s vlastním,
      nižším prahem: 5 000 Kč místo deseti, protože vystavit podklad je
      práce na dvě minuty a čekat s ní na desetitisíc je zbytečné.

      Stáří se měří ode dne předání, a jedině tak. Druhá větev počítala
      u hodinovky od nejstarší nevyfakturované hodiny a odešla se škrtem
      hodin. Bývalá hodinovka, která v z.historie nemá záznam s fází 5
      a vyšší, proto zůstane tichá: appka nemá čím ji datovat a nález bez
      data by neuměl říct, jak dlouho ty peníze leží. Doplnit datum
      předání, které v datech není, by bylo vymýšlení. Je to přiznaná
      díra, ne rozhodnutí, že na takové zakázce nezáleží. */
  function r5() {
    var out = [];
    db.zakazky.forEach(function (z) {
      var castka = kFakturaci(z);
      if (castka < PRAH.r5Castka) return;
      var lezi = stariKFakturaci(z);
      if (lezi < PRAH.r5Dnu) return;
      out.push(slozNalez({
        id: 'R5-' + z.id, pravidlo: 'R5', druh: 'posun',
        nadpis: 'Uninvoiced work',
        veta: jmenoKlienta(z.klient) + ', handed over ' + dnu(lezi) + ' ago',
        castka: castka, kam: 'zakazka', co: z.id,
        akce: { text: 'Create invoice draft', kam: 'faktura', co: z.id },
        rozpad: [
          radek('Job', z.cislo + ' ' + z.nazev),
          radek('Left to invoice', kc(castka)),
          radek('Waiting', dnu(lezi))
        ]
      }));
    });
    return out;
  }

  /** Jak dlouho hotová práce leží. Měří se ode dne předání, protože to
      je jediná událost s datem, kterou appka o dokončené práci má.
      U hodinovky se datum bralo z nejstarší nevyfakturované hodiny a to
      odešlo s hodinami; bývalá hodinovka bez fáze předání v historii
      proto vyjde na nulu a nález nevyrobí. */
  function stariKFakturaci(z) {
    var predano = kdyOdFaze(z, FAZE_PREDANO);
    return predano ? stariDnu(predano) : 0;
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
        nadpis: 'Proposal waiting with no answer',
        veta: jmenoKlienta(n.klient) + ', sent ' + dnu(lezi) + ' ago',
        castka: n.cena, kam: 'nabidky', co: n.id,
        rozpad: [
          radek('Client', jmenoKlienta(n.klient)),
          radek('Proposal', kc(n.cena)),
          radek('Sent', datum(n.odeslano)),
          radek('No answer for', dnu(lezi))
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
      nadpis: 'The phase where work stalls',
      veta: FAZE[nej.faze] + ', median ' + dnu(Math.round(nej.m)) + ', ' + kc(visi) + ' sitting in it now',
      castka: visi, vzorek: nej.n, kam: 'zakazky',
      rozpad: [
        radek('Phase', FAZE[nej.faze]),
        radek('Median stay', dnu(Math.round(nej.m))),
        radek('Other phases', dnu(Math.round(ostatni))),
        radek('Completed stays', String(nej.n)),
        radek('Sitting there', kusy(kusu, 'job'))
      ]
    })];
  }

  /** R11, přeskočená záloha. Sjednaná cena od 30 000 Kč, práce běží
      a nedorazila ani koruna.

      V sázce je celá sjednaná cena. Dřív to bylo jen to, co je z ní
      odpracované, tedy odpracovaná doba oceněná po hodinách, a ta
      polovina pravidla odešla se škrtem hodin. Číslo tím povyrostlo a je to hrubší odhad, zato
      poctivější: appka o rozdělané práci bez hodin neví nic, takže
      expozicí je to, co se slíbilo. Kolik z toho je udělané, ví jenom
      člověk, a ten se dívá na zakázku, ne na Audit.

      Kusová částka se nehlídá zvlášť. Cena od 30 000 Kč je nad prahem
      deseti tisíc sama a druhá podmínka by byla jen na ozdobu. */
  function r11() {
    var out = [];
    db.zakazky.forEach(function (z) {
      if (z.cena < 30000) return;
      if (z.faze < 4 || z.faze > 5) return;
      if (z.zaloha > 0 || vystaveno(z.id) > 0) return;
      var lezi = stariDnu(kdyOdFaze(z, 4));
      if (lezi < PRAH.kusovyDnu) return;
      out.push(slozNalez({
        id: 'R11-' + z.id, pravidlo: 'R11', druh: 'riziko',
        nadpis: 'Work without a deposit',
        veta: jmenoKlienta(z.klient) + ', ' + kc(z.cena) + ' without a single invoice issued',
        castka: z.cena, kam: 'zakazka', co: z.id,
        rozpad: [
          radek('Job', z.cislo + ' ' + z.nazev),
          radek('Agreed price', kc(z.cena)),
          radek('Paid', kc(0)),
          radek('Without deposit', dnu(lezi))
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
        nadpis: 'Client went quiet',
        veta: k.jmeno + ', last trace ' + dnu(stopa) + ' ago',
        castka: castka, kam: 'klient', co: k.id,
        rozpad: [
          radek('Client', k.jmeno),
          radek('Fully paid jobs', String(doplacene.length)),
          radek('Average job', kc(castka)),
          radek('Silent for', dnu(stopa))
        ]
      }));
    });
    return out;
  }

  /** Kolik dní je od poslední stopy klienta. Stopa je cokoli, co se dá
      datovat: faktura, posun fáze, nabídka, slib. Kdyby se koukalo jen
      na zakázky, vypadal by jako mrtvý i klient, se kterým se včera
      telefonovalo a je z toho zápis.

      Zapsaná hodina byla stopa taky a odešla se škrtem hodin. Ticho se
      tím u klienta, na kterém se dělalo bez faktury, počítá od starší
      události, takže R12 zazvoní o něco dřív. Je to posun směrem
      k šumu, ne k mlčení, a nahradit tu stopu nemá čím. */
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
      if (!z.cena) return;
      var od = cenik[z.typ];
      if (!od) return;
      var zacatek = (z.historie && z.historie.length) ? z.historie[0].kdy : '';
      if (!zacatek || stariDnu(zacatek) > 365) return;
      if (z.cena >= od) return;
      polozky.push(radek(z.cislo + ' ' + z.nazev,
                         kc(z.cena) + ' against ' + kc(od)));
      suma += od - z.cena;
    });
    if (!polozky.length) return [];
    return [slozNalez({
      id: 'R13', pravidlo: 'R13', druh: 'ztráta',
      nadpis: 'Discount below your own price list',
      veta: kusy(polozky.length, 'job') +
            ' below the "from" price over the last twelve months',
      castka: suma, zaRok: suma, kam: 'zakazky',
      rozpad: polozky.concat([radek('Total difference', kc(suma))])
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
      nadpis: 'VAT threshold trajectory',
      veta: 'At the pace of this year ' + kc(projekce) + ', ' +
            kc(o.zbyva) + ' left to the threshold',
      castka: castka, kam: 'kasa-rok',
      rozpad: [
        radek('Turnover ' + o.rok, kc(o.obrat)),
        radek('Year elapsed', Math.round(uplynulo * 100) + ' %'),
        radek('Trajectory', kc(projekce)),
        radek('Threshold', kc(o.limit)),
        radek('VAT on the trajectory', kc(castka))
      ]
    })];
  }

  // ------------------------------------------------------------
  // ROZHRANÍ REVIZE
  // ------------------------------------------------------------

  var PRAVIDLA = [r4, r5, r6, r7, r11, r12, r13, r14];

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

  /** Nálezy po filtrech a prazích, sestupně podle částky, nejvýš tři.
      Čtvrtý řádek by neznamenal, že je potřeba delší seznam, ale že jsou
      špatně prahy. Strop byl pět, dokud bylo pravidel čtrnáct; po škrtu
      hodin je jich osm a stejná třetina vychází na tři. */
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
      řádkům pod ním. Čtyři druhy peněz zvlášť, nikdy dohromady.

      pocet je proto nejvýš tři, ne pět: sčítá se přes nalezy(), tedy
      přes seznam po stropu. Po škrtu hodin je ztráta nejčastěji nula,
      protože ji počítá jediné pravidlo, R13. Obrazovka i rytý řádek to
      umí říct větou a nula se v tom případě nikam nepíše. */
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
    return jm.slice(0, 60) || 'Unnamed finding';
  }

  /** Odkud se karta klienta vzala. Jsou to KLÍČE, ne text na displeji,
      a jmenují se stejně jako hodnoty zakazka.zdroj z vlny 15 (referral,
      web, portal), aby appka neměla dvě slovní zásoby na touž otázku.

      Dvě jsou navíc: radar je nález Lovce, tedy cizí firma, která o mně
      neví, a inbound je ten, kdo se ozval sám, tedy ručně zapsaná
      poptávka z telefonu, z mailu nebo od dveří. "Ozval se sám" není
      ani referral, ani web, ani portal: doporučení mě přineslo jméno,
      formulář na webu je moje vlastní cesta a portál je veřejná
      zakázka, kterou jsem si našel já.

      teply je PRÁVNĚ NOSNÝ příznak, viz teplyKontakt() níž a paragraf 7
      odst. 2 zákona 480/2004 Sb.: studenému se e-mail nabídnout nesmí.
      Radar a portál jsou studené, protože protějšek o mně neví; kdo se
      ozval sám, kdo přišel na doporučení a kdo vyplnil můj formulář,
      oslovil mě první, a to je ten rozdíl, kvůli kterému tahle tabulka
      vznikla. */
  var ZDROJE_KLIENTA = {
    radar: { teply: false },
    portal: { teply: false },
    inbound: { teply: true },
    referral: { teply: true },
    web: { teply: true }
  };

  /** Zdroj karty, prověřený. Neznámé slovo spadne na radar, tedy na
      studený kontakt: u téhle otázky se smí chybovat jen jedním směrem
      a překlep nesmí odemknout e-mail. */
  function zdrojKlienta(z) {
    var k = String(z || '').trim().toLowerCase();
    return ZDROJE_KLIENTA[k] ? k : 'radar';
  }

  /** Přijetí nálezu. Z příležitosti se udělá práce: karta klienta, aby
      bylo kam psát, a slib, aby to nezapadlo. Obojí v jedné změně, tedy
      jeden zápis a jedno překreslení.

      Idempotentní přes n.id. Druhé ťuknutí na tentýž nález vrátí to,
      co vzniklo poprvé. Nález se přitom neukládá, ukládá se jen to,
      že jsem ho přijal a co z něj vzniklo.

      ZDROJ JE DRUHÝ ARGUMENT a výchozí je radar, takže volání z Radaru
      (90-radar.js) se nemění. Do vlny 16 se sem psalo radar natvrdo,
      jenže týmiž dveřmi jde od téhle vlny i RUČNĚ ZAPSANÁ POPTÁVKA
      (mezera M20): karta se stavem lead a slib s termínem jsou u obojího
      totéž a druhá cesta k témuž by znamenala dvě různá místa, kde
      v appce vzniká klient. Bez tohohle parametru se ale poptávka
      tvářila jako nález Lovce a Outreach ji vedl jako studený kontakt,
      tedy bez nabídnutého e-mailu. Byla to nepravda o původu, a byla to
      nepravda, která mění chování. */
  function prijmiNalez(n, zdroj) {
    if (!n || !n.id) return null;
    var zd = zdrojKlienta(zdroj);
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

    // Tvar karty skládá tvarKlienta() (oddíl CRM), aby lead z Radaru
    // a karta z formuláře nebyly dva tvary téhož. Kontakt zůstává
    // prázdný schválně: nález nese jen firmu, problém a URL, nikdy
    // jméno ani adresu konkrétního člověka, viz právní rámec
    // v docs/09-agent.md. Co se do appky nedostane, to z ní taky
    // nemůže vypadnout. odkud je popisek na kartě, který si uživatel
    // smí přepsat; zdroj je pole pro výpočet a nepřepisuje se, protože
    // na tom, jestli se smí nabídnout e-mail, nesmí viset ručně psaný
    // text. zdrojUrl žádá právní rámec: je to jediná stopa, podle které
    // se za měsíc pozná, odkud se ta firma vzala.
    var karta = tvarKlienta({
      jmeno: firmaZNalezu(n), odkud: zd, poznamka: String(n.veta || ''),
      zdroj: zd, stav: 'lead', zdrojUrl: String(n.url || '')
    });
    return zmen(function (d) {
      var idK = karta.id;
      var idS = novaId('s');
      d.klienti.push(karta);
      d.sliby.push({
        id: idS,
        text: 'Reply: ' + nadpis,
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
    ['App', /(aplikac|app\b|mobilní|ios|android|obrazovk)/],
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
    'App': 'vývoj aplikace',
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
      směrem.

      ZAPSANÝ ZDROJ MÁ PŘEDNOST PŘED HLEDÁNÍM SLOV. Do vlny 16 tu stálo
      jediné "zdroj === 'radar'" a všechno ostatní se poznávalo z textu
      v odkud, protože jiný zdroj než radar do dat nikdo nezapisoval.
      Od téhle vlny je zapisuje prijmiNalez(): ručně zapsaná poptávka
      nese inbound a je teplá, protože se ten člověk ozval sám. Slova
      v odkud zůstávají pro karty psané rukou, kde žádný klíč není. */
  function teplyKontakt(k) {
    if (!k) return false;
    var obchod = db.zakazky.some(function (z) { return z.klient === k.id; }) ||
                 db.nabidky.some(function (n) { return n.klient === k.id; });
    if (obchod) return true;
    if (ZDROJE_KLIENTA[k.zdroj]) return ZDROJE_KLIENTA[k.zdroj].teply;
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
  // CRM: KARTA KLIENTA, DENÍK, OSA, DNES OBVOLAT
  //
  // Vlna 18, docs/41-vlna18.md, oddíl 3.4 (C1, C3, C4, C5). Do téhle
  // vlny vznikal klient na třech místech ve dvou tvarech (data.js,
  // 10-cas.js, 40-obchod.js), poslední kontakt a osa se skládaly ve
  // dvou funkcích 40-obchod.js z téže hromádky a fronta follow upu
  // ležela v modulu, takže Home k ní nedosáhl. Odsud je to jedno místo:
  // obrazovky si berou hotové řádky a nic nepřepočítávají.
  //
  // Nic z toho se neukládá podruhé. Osa i "dnes obvolat" jsou čtení
  // nad tím, co v db beztak leží; ukládá se jedině aktivita, a to je
  // záznam, který člověk sám napsal.
  // ============================================================

  // Stavy karty. lead zakládá jedině prijmiNalez(), klient je výchozí
  // pro kartu psanou rukou a ztraceny je lead nebo klient, u kterého
  // se rozhodlo, že se dál neoslovuje. Karta se nemaže: historie
  // zůstává, mění se jen stav.
  var STAVY_KLIENTA = { lead: true, klient: true, ztraceny: true };

  // Druhy aktivity. stav píše prevedLeada(), ostatní čtyři člověk.
  var DRUHY_AKTIVITY = { hovor: true, schuzka: true, mail: true,
                         poznamka: true, stav: true };
  var SMERY_AKTIVITY = { dovnitr: true, ven: true, '': true };

  // Které druhy aktivity JSOU kontakt. Poznámka je to, co jsem si
  // napsal sám, a změna stavu je moje rozhodnutí; ani jedno není
  // chvíle, kdy jsem s klientem mluvil, takže ani jedno nesmí ohřát
  // teplo vztahu.
  var KONTAKTNI_DRUHY = { hovor: true, schuzka: true, mail: true };

  /** Web klienta, prověřený: https, hostname, bez cesty. Prázdno je
      dovolené a znamená "web neznám", ne chybu. Bere i "www.priklad.test",
      "http://priklad.test/kontakt" nebo "PRIKLAD.TEST" a ze všeho udělá
      totéž, aby se dvě karty téhož webu daly poznat porovnáním
      řetězců. Co po očištění nevypadá jako hostname s tečkou, se
      zahodí: raději prázdno než údaj, který SEO modul nedokáže otevřít. */
  function webKlienta(s) {
    var h = String(s || '').trim().toLowerCase();
    if (!h) return '';
    h = h.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
    h = h.split(/[\/?#]/)[0].split(':')[0].replace(/\.+$/, '');
    if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(h)) return '';
    return 'https://' + h;
  }

  /** Doména z webu nebo z mailu, bez www. Podle ní se hledají
      duplicity: dvě karty se stejnou doménou jsou skoro jistě táž
      firma, i když se jmenují každá jinak. Prázdno, když není z čeho. */
  function domena(s) {
    var t = String(s || '').trim().toLowerCase();
    if (!t) return '';
    var m = t.match(/@([a-z0-9.-]+\.[a-z]{2,})/);
    var h = m ? m[1] : webKlienta(t).replace(/^https:\/\//, '');
    return h.replace(/^www\./, '');
  }

  /** Jméno firmy srovnatelné strojem: bez diakritiky, malé, bez právní
      formy (s.r.o., a.s., spol. s r.o., k.s., v.o.s., z.s.) a bez
      interpunkce. "Příklad s.r.o." a "PRIKLAD, spol. s r. o." dají
      totéž. Není to jméno na displej, jen klíč k porovnání. */
  function normJmeno(s) {
    var t = String(s || '').toLowerCase();
    try { t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) {}
    t = t.replace(/\bspol\.?\s*s\s*r\.?\s*o\.?/g, ' ')
         .replace(/\bs\.?\s*r\.?\s*o\.?/g, ' ')
         .replace(/\ba\.?\s*s\.?(?=\s|$)/g, ' ')
         .replace(/\b(k\.?\s*s\.?|v\.?\s*o\.?\s*s\.?|z\.?\s*s\.?)(?=\s|$)/g, ' ')
         .replace(/[^a-z0-9]+/g, ' ')
         .trim();
    return t;
  }

  /** Štítky jako pole neprázdných slov bez duplicit. Bere pole i text
      oddělený čárkami, protože formulář dá text a záloha dá pole. */
  function stitkyKlienta(x) {
    var pole = Array.isArray(x) ? x : String(x || '').split(',');
    var out = [];
    pole.forEach(function (t) {
      var w = String(t || '').trim().slice(0, 30);
      if (w && out.indexOf(w) < 0) out.push(w);
    });
    return out;
  }

  /** Plný tvar karty klienta z toho, co přišlo. JEDINÉ místo, kde se
      tvar karty skládá: bere ho novyKlient() i prijmiNalez(), aby lead
      z Radaru a karta z formuláře nebyly dva tvary téhož. Klíče sedí
      na K_KLIENTI v sklad.js plus web a stitky, které do migrace 0012
      jdou nahoru v data jsonb přes zbytek(). */
  function tvarKlienta(pole) {
    var p = objekt(pole);
    return {
      id: novaId('k'),
      jmeno: String(p.jmeno || '').trim().slice(0, 60),
      ico: String(p.ico || '').trim(),
      kontakt: String(p.kontakt || ''),
      odkud: String(p.odkud || 'ručně'),
      mesto: String(p.mesto || ''),
      poznamka: String(p.poznamka || ''),
      prvni: den(dnes()),
      // Zdroj se prověřuje jen když přišel: karta psaná rukou ho nemá
      // a teplyKontakt() u ní čte slova v odkud. Neznámé slovo by
      // zdrojKlienta() srazil na radar, tedy na studený kontakt, a to
      // by u ručně psané karty bylo nepravdivé.
      zdroj: p.zdroj ? zdrojKlienta(p.zdroj) : '',
      stav: STAVY_KLIENTA[p.stav] ? p.stav : 'klient',
      zdrojUrl: String(p.zdrojUrl || ''),
      web: webKlienta(p.web),
      stitky: stitkyKlienta(p.stitky)
    };
  }

  /** Nová karta klienta. Vrací id, nebo null bez jména: karta bez jména
      není karta, je to prázdný řádek v seznamu. Duplicity se tady
      NEHLÍDAJÍ, jen se dají zjistit dopředu přes duplicity(): rozhodnout,
      že druhá karta téhož jména je omyl, smí jedině člověk. */
  function novyKlient(pole) {
    var k = tvarKlienta(pole);
    if (!k.jmeno) return null;
    return zmen(function (d) {
      d.klienti.push(k);
      return k.id;
    });
  }

  /** Kandidáti na duplicitu k rozepsané kartě. Vrací pole
      { klient, proc }, proc je slovo: jmeno, ico, domena. Karta s týmž
      id (úprava) se vynechá. Nad zkušebními daty projdi.js, kde se všech
      šest karet jmenuje Klient, to musí dát přesně 6, nad neznámým
      jménem 0. */
  function duplicity(pole) {
    var p = objekt(pole);
    var jm = normJmeno(p.jmeno);
    var ico = String(p.ico || '').replace(/\s+/g, '');
    var dom = domena(p.web) || domena(p.mail) || domena(p.kontakt);
    var out = [];
    (db.klienti || []).forEach(function (k) {
      if (!k || k.id === p.id) return;
      var proc = '';
      if (jm && normJmeno(k.jmeno) === jm) proc = 'jmeno';
      else if (ico && String(k.ico || '').replace(/\s+/g, '') === ico) proc = 'ico';
      else if (dom && domenyKlienta(k).indexOf(dom) >= 0) proc = 'domena';
      if (proc) out.push({ klient: k, proc: proc });
    });
    return out;
  }

  /** Domény, pod kterými je karta známá: web, mail v poli kontakt
      a maily kontaktních osob. */
  function domenyKlienta(k) {
    var out = [];
    function pridej(s) { var d = domena(s); if (d && out.indexOf(d) < 0) out.push(d); }
    pridej(k.web);
    pridej(k.kontakt);
    (db.kontakty || []).forEach(function (o) {
      if (o && o.klient === k.id) pridej(o.mail);
    });
    return out;
  }

  /** Zápis do deníku. Vrací id, nebo null bez klienta: aktivita bez
      karty nemá kam patřit. Druh mimo výčet spadne na poznámku, směr
      mimo výčet na prázdno; kdy je dnešek a cas teď, když je člověk
      nezapsal, protože deník se píše hned po hovoru, ne zpětně.
      dalsiKdy s termínem plní frontu dnesObvolat(). */
  function novaAktivita(pole) {
    var p = objekt(pole);
    if (!p.klient || !klient(p.klient)) return null;
    var ted = new Date();
    var a = {
      id: novaId('a'),
      klient: p.klient,
      zakazka: p.zakazka || null,
      kontakt: p.kontakt || null,
      druh: DRUHY_AKTIVITY[p.druh] ? p.druh : 'poznamka',
      smer: SMERY_AKTIVITY[p.smer] ? p.smer : '',
      kdy: /^\d{4}-\d{2}-\d{2}$/.test(p.kdy || '') ? p.kdy : den(dnes()),
      cas: /^\d{2}:\d{2}$/.test(p.cas || '') ? p.cas
        : String(ted.getHours()).padStart(2, '0') + ':' + String(ted.getMinutes()).padStart(2, '0'),
      text: String(p.text || '').trim().slice(0, 500),
      dalsiKrok: String(p.dalsiKrok || '').trim().slice(0, 120),
      dalsiKdy: /^\d{4}-\d{2}-\d{2}$/.test(p.dalsiKdy || '') ? p.dalsiKdy : '',
      zapis: p.zapis || '',
      kdo: p.kdo !== undefined ? String(p.kdo || '') : (ja() || '')
    };
    return zmen(function (d) {
      if (!Array.isArray(d.aktivity)) d.aktivity = [];
      d.aktivity.push(a);
      return a.id;
    });
  }

  /** Aktivity jednoho klienta, nejnovější první. */
  function aktivityKlienta(id) {
    return (db.aktivity || []).filter(function (a) { return a && a.klient === id; })
      .sort(function (a, b) { return klicCasu(b) < klicCasu(a) ? -1 : (klicCasu(b) > klicCasu(a) ? 1 : 0); });
  }

  function klicCasu(a) { return String(a.kdy || '') + ' ' + String(a.cas || ''); }

  /** Převod leadu. Mění stav karty a zapíše aktivitu druhu stav
      s důvodem, takže se na ose dá po měsíci přečíst, kdy a proč se
      z leadu stal klient nebo proč se ztratil. Vrací id aktivity, nebo
      null, když karta není, stav není ve výčtu, nebo se nemění: převod
      leadu na lead není událost a nemá na ose co dělat. */
  function prevedLeada(id, stav, duvod) {
    var k = klient(id);
    if (!k || !STAVY_KLIENTA[stav] || k.stav === stav) return null;
    var byl = k.stav || 'klient';
    zmen(function (d) {
      d.klienti.forEach(function (x) { if (x && x.id === id) x.stav = stav; });
    });
    return novaAktivita({
      klient: id, druh: 'stav',
      text: 'Status ' + byl + ' to ' + stav + (duvod ? ': ' + String(duvod).trim().slice(0, 200) : '')
    });
  }

  /** Osa klienta: všechno, co po sobě v datech nechal, nejnovější
      první. Řádek je { kdy, co, druh, kam, id, kontakt }; kontakt říká,
      jestli to byl styk s klientem (a smí ohřát teplo), nebo jen moje
      vlastní zápis. strop omezí počet řádků, 0 nebo nic znamená všechny.

      Zdroje: karta (prvni), zakazky.historie, platby, nabidky, sliby,
      zapisy JEN BEZ AKTIVITY (zápis, na který ukazuje aktivita.zapis, je
      týž hovor a na ose by stál dvakrát), aktivity, ukoly s klientem nebo
      s jeho zakázkou a kontaktní osoby. Osoba nemá datum, tak dostane
      den karty: bez data by na ose nešla nakreslit a vynechat ji by
      znamenalo, že karta se třemi lidmi vypadá jako karta bez lidí.

      Do vlny 18 tuhle hromádku skládaly posledniKontakt(), stopy()
      a kpHistorie() v 40-obchod.js každá zvlášť a každá s jiným
      výběrem zdrojů; od téhle vlny je jedna a ostatní jsou jen její
      maximum nebo prvních pár řádků. */
  function osaKlienta(id, strop) {
    var k = klient(id);
    if (!k) return [];
    var out = [];
    function pridej(kdy, co, druh, kam, cislo, kontakt, cas) {
      if (kdy && co) out.push({ kdy: kdy, co: co, druh: druh, kam: kam, id: cislo || '', kontakt: !!kontakt, cas: cas || '' });
    }
    var jeho = {};
    pridej(k.prvni, 'Client added', 'klient', 'klient', k.id, true);
    db.zakazky.forEach(function (z) {
      if (!z || z.klient !== id) return;
      jeho[z.id] = true;
      (z.historie || []).forEach(function (h, i) {
        pridej(h.kdy, i === 0 ? 'Job ' + (z.cislo || '') + ' created'
                              : 'Phase ' + (FAZE[h.faze] || '') + ', ' + (z.cislo || ''),
               'zakazka', 'zakazka', z.id, true);
      });
    });
    db.platby.forEach(function (x) {
      if (!x) return;
      if (!jeho[x.zakazka] && x.klient !== id) return;
      pridej(x.vystaveno, 'Invoice ' + (x.cislo || '') + ' issued', 'platba', 'kasa', x.id, true);
      pridej(x.zaplaceno, 'Invoice ' + (x.cislo || '') + ' paid', 'platba', 'kasa', x.id, true);
    });
    db.nabidky.forEach(function (n) {
      if (!n || n.klient !== id) return;
      pridej(n.odeslano, 'Proposal sent', 'nabidka', 'nabidky', n.id, true);
      pridej(n.odpoved, 'Proposal ' + String(n.stav || ''), 'nabidka', 'nabidky', n.id, true);
    });
    db.sliby.forEach(function (s) {
      if (!s || s.komu !== id) return;
      pridej(s.termin, 'Promise: ' + String(s.text || '').slice(0, 60), 'slib', 'sliby', s.id, false);
    });
    var zapsane = {};
    (db.aktivity || []).forEach(function (a) { if (a && a.zapis) zapsane[a.zapis] = true; });
    db.zapisy.forEach(function (w) {
      if (!w || !jeho[w.vazba] || zapsane[w.id]) return;
      pridej(den(new Date(w.cas)), 'Call note', 'zapis', 'hromadka', w.id, true);
    });
    (db.aktivity || []).forEach(function (a) {
      if (!a || a.klient !== id) return;
      pridej(a.kdy, velkeSlovo(a.druh) + (a.text ? ': ' + String(a.text).slice(0, 60) : ''),
             'aktivita', 'klient', a.id, !!KONTAKTNI_DRUHY[a.druh], a.cas);
    });
    (db.ukoly || []).forEach(function (u) {
      if (!u || (u.klient !== id && !jeho[u.zakazka])) return;
      pridej(u.deadline, 'Task: ' + String(u.text || '').slice(0, 60), 'ukol', 'provoz', u.id, false);
    });
    (db.kontakty || []).forEach(function (o) {
      if (!o || o.klient !== id) return;
      pridej(k.prvni, 'Person: ' + String(o.jmeno || ''), 'osoba', 'klient', o.id, false);
    });
    // Řazení podle dne a v témže dni podle času. Čas nese jen aktivita
    // (HH:MM), ostatní stopy ho nemají a řadí se za ni: faktura
    // vystavená dnes je "dnes", hovor v 9:05 je "dnes v 9:05", a to
    // je přesnější údaj. Bez tohohle rozhodovalo o pořadí v témže dni
    // pořadí zdrojů v téhle funkci, a ukázalo se to hned v projdi.js:
    // úkon fakturace vystaví fakturu s dnešním datem a hovor zapsaný
    // po ní stál na ose pod ní.
    out.sort(function (a, b) {
      var ka = a.kdy + ' ' + a.cas;
      var kb = b.kdy + ' ' + b.cas;
      return ka < kb ? 1 : (ka > kb ? -1 : 0);
    });
    return strop > 0 ? out.slice(0, strop) : out;
  }

  function velkeSlovo(s) {
    var t = String(s || '');
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  /** Poslední kontakt: maximum osy přes řádky, které kontakt jsou,
      a nikdy z budoucnosti (slib s termínem za týden není kontakt, ale
      ani hovor zapsaný s datem příštího pondělí). Vrací YYYY-MM-DD,
      nebo '' u karty, která není. */
  function posledniKontakt(id) {
    var d0 = den(dnes());
    var kdy = '';
    osaKlienta(id).forEach(function (r) {
      if (r.kontakt && r.kdy <= d0 && r.kdy > kdy) kdy = r.kdy;
    });
    return kdy;
  }

  /** Co u mě klient utratil: zaplacené faktury jeho zakázek a ruční
      faktury na něj. Cena zakázky je dohoda, zaplaceno je fakt. */
  function utratil(id) {
    var jeho = {};
    db.zakazky.forEach(function (z) { if (z && z.klient === id) jeho[z.id] = true; });
    return db.platby.reduce(function (a, x) {
      if (!x || !x.zaplaceno) return a;
      if (!jeho[x.zakazka] && x.klient !== id) return a;
      return a + (Number(x.castka) || 0);
    }, 0);
  }

  // Lhůta chladnutí ve dnech. Klient bez obratu má devadesát dní, ten,
  // kdo mi vydělal nejvíc, třicet; mezi tím plynule podle podílu na
  // obratu. Do vlny 18 stálo v 40-obchod.js, stěhuje se sem, protože
  // dnesObvolat() potřebuje totéž číslo jako karta klienta.
  var LHUTA_KLID = 90;
  var LHUTA_NEJ = 30;
  // Pod tímhle teplem je klient v seznamu dnesObvolat(). Čtvrtina lhůty
  // znamená u klienta bez obratu 68 dní ticha, u nejlepšího 23.
  var TEPLO_STUDENY = 0.25;

  function nejvyssiObrat() {
    return db.klienti.reduce(function (a, k) { return k ? Math.max(a, utratil(k.id)) : a; }, 0);
  }

  /** Teplo vztahu: čas od posledního kontaktu proti tomu, co si u mě
      klient nechal. { kdy, dnu, lhuta, teplo }, teplo 1 je čerstvý
      kontakt, 0 ticho delší, než u tohohle klienta smí být. strop je
      nejvyšší obrat mezi klienty; kdo ho nemá po ruce, nechá ho
      spočítat, ale kdo kreslí seznam, ať si ho spočítá jednou. */
  function teplo(id, strop) {
    var kdy = posledniKontakt(id);
    var dnu = kdy ? Math.max(0, Math.round((dnes() - zDne(kdy)) / DEN)) : 0;
    var s = strop === undefined ? nejvyssiObrat() : strop;
    var podil = s > 0 ? Math.min(1, utratil(id) / s) : 0;
    var lhuta = Math.round(LHUTA_KLID - (LHUTA_KLID - LHUTA_NEJ) * podil);
    return { kdy: kdy, dnu: dnu, lhuta: lhuta, teplo: Math.max(0, Math.min(1, 1 - dnu / lhuta)) };
  }

  /** Fronta follow upu. Nabídka odeslaná a bez odpovědi: po 7 dnech
      připomenout, po 14 zavolat, po 30 uzavřít. Vrací tři koše
      { sedm, ctrnact, tricet } řádků { nabidka, dnu }. Do vlny 18 to byl
      crmFollowup() v 40-obchod.js; je tady, aby Home i obchod četly
      totéž číslo, a do přesměrování volání musí obě kopie dávat totéž. */
  function followup() {
    var kos = { sedm: [], ctrnact: [], tricet: [] };
    var d0 = dnes();
    (db.nabidky || []).forEach(function (n) {
      if (!n || n.stav !== 'odeslaná' || !n.odeslano || n.odpoved) return;
      var dnu = Math.round((d0 - zDne(n.odeslano)) / DEN);
      var r = { nabidka: n, dnu: dnu };
      if (dnu >= 30) kos.tricet.push(r);
      else if (dnu >= 14) kos.ctrnact.push(r);
      else if (dnu >= 7) kos.sedm.push(r);
    });
    return kos;
  }

  /** Dnes obvolat. Jeden řádek na klienta, seřazeno podle počtu důvodů
      a pak podle jména; řádek je { klient, jmeno, stav, duvody, duvod,
      kam, id }, kde duvody jsou { duvod, proc, kam, id, kdy } a duvod
      je slovo: promise (slib s termínem dnes nebo prošlým), proposal
      (nabídka ve frontě follow upu), activity (aktivita s dalsiKdy do
      dneška), task (nesplněný úkol s klientem s termínem do dneška;
      prošlý úkol dnes nepřestal být dnešní), cold (teplo pod
      TEPLO_STUDENY). Ztracená karta se neobvolává. Nad zkušebními daty
      projdi.js to dává přesně 4 klienty, číslo stojí v úkonu. */
  function dnesObvolat() {
    var d0 = den(dnes());
    var mapa = {};
    function pridej(idK, duvod, proc, kam, cislo, kdy) {
      var k = klient(idK);
      if (!k || k.stav === 'ztraceny') return;
      if (!mapa[idK]) mapa[idK] = { klient: idK, jmeno: k.jmeno, stav: k.stav || 'klient', duvody: [] };
      mapa[idK].duvody.push({ duvod: duvod, proc: proc, kam: kam, id: cislo || '', kdy: kdy || '' });
    }
    (db.sliby || []).forEach(function (s) {
      if (!s || s.splneno || !s.termin || s.termin > d0) return;
      pridej(s.komu, 'promise', 'Promise due ' + s.termin + ': ' + String(s.text || '').slice(0, 60),
             'sliby', s.id, s.termin);
    });
    // Rucne naplanovany kontakt ma prednost i na Home a Pending.
    // Kose followup() dale meri stari ticha; nejsou dnesni plan hovoru.
    (db.nabidky || []).forEach(function (n) {
      if (!n || n.stav !== 'odeslaná' || n.odpoved) return;
      var rucni = /^\d{4}-\d{2}-\d{2}$/.test(n.followup || '') &&
        isFinite(zDne(n.followup).getTime()) && den(zDne(n.followup)) === n.followup;
      if (rucni) {
        if (n.followup <= d0) pridej(n.klient, 'proposal', 'Next contact due ' + n.followup,
          'pipeline', n.id, n.followup);
        return;
      }
      var dnu = n.odeslano ? Math.round((dnes() - zDne(n.odeslano)) / DEN) : NaN;
      if (dnu >= 7) pridej(n.klient, 'proposal', 'Proposal sent ' + dnu + ' days ago, no reply',
        'nabidky', n.id, n.odeslano);
    });
    (db.aktivity || []).forEach(function (a) {
      if (!a || !a.dalsiKdy || a.dalsiKdy > d0) return;
      pridej(a.klient, 'activity', 'Next step due ' + a.dalsiKdy + (a.dalsiKrok ? ': ' + a.dalsiKrok : ''),
             'klient', a.id, a.dalsiKdy);
    });
    (db.ukoly || []).forEach(function (u) {
      if (!u || u.hotovo || !u.klient || !u.deadline || u.deadline > d0) return;
      pridej(u.klient, 'task', 'Task due ' + u.deadline + ': ' + String(u.text || '').slice(0, 60),
             'provoz', u.id, u.deadline);
    });
    var strop = nejvyssiObrat();
    (db.klienti || []).forEach(function (k) {
      if (!k) return;
      var t = teplo(k.id, strop);
      if (t.teplo < TEPLO_STUDENY) {
        pridej(k.id, 'cold', 'Silent ' + t.dnu + ' days, limit ' + t.lhuta, 'klient', k.id, t.kdy);
      }
    });
    var out = Object.keys(mapa).map(function (idK) {
      var r = mapa[idK];
      r.duvod = r.duvody[0].duvod;
      r.kam = r.duvody[0].kam;
      r.id = r.duvody[0].id;
      return r;
    });
    out.sort(function (a, b) {
      return b.duvody.length - a.duvody.length || String(a.jmeno).localeCompare(String(b.jmeno));
    });
    return out;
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
    return { hori: 'urgent', dela: 'in progress', ceka: 'waiting' };
  }

  // Od zálohy dál se na zakázce pracuje. Před ní se čeká na klienta,
  // tedy na odpověď na poptávku, na hovor nebo na nabídku.
  var FAZE_PRACE = FAZE.indexOf('deposit');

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
    var nikoho = prihradka('', 'Unassigned');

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
      return { jake: 'mesic', nazev: 'Last month',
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
               nazev: faktura ? 'Since the last invoice' : 'Since the start',
               od: od, do: dnesek, faktura: faktura };
    }

    var po = posun(pondeli(d0), -7);
    return { jake: 'tyden', nazev: 'Last week',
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

    // Rozpad odpracovaných minut po zakázkách tady stával jako první
    // a odešel s evidencí hodin. Zbylo, co se dá o období tvrdit
    // z toho, co appka opravdu vede: co se pohnulo, co se slíbilo
    // a co se vystavilo.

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
        klient: z ? jmenoKlienta(z.klient) : jmenoKlienta(p.klient)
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
      faze: faze,
      sliby: sliby,
      faktury: faktury,
      fakturovano: fakturovano,
      // Za období se nestalo nic. Prázdný report je platný výsledek,
      // ne chyba, a obrazovka na něj má mít vlastní větu.
      prazdny: !faze.length && !sliby.length && !faktury.length
    };
  }

  // ============================================================
  // ÚKONY. Všechno, co appka umí udělat s daty.
  // ============================================================

  function novaId(prefix) {
    return prefix + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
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
        nazev: pole.nazev || 'Untitled',
        typ: pole.typ || 'Web',
        faze: 0,
        cena: pole.cena || 0,
        zaloha: 0,
        termin: pole.termin || '',
        odhad: pole.odhad || 0,
        dalsiKrok: pole.dalsiKrok || 'Reach out and arrange a call.',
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
    // Tah karty i výběr v detailu mají tutéž cestu. Neplatný směr
    // nesmí zapsat NaN ani zlomkovou fázi do sdílených dat.
    var puvodni = zakazka(id);
    if (!puvodni || !Number.isInteger(smer) || !Number.isInteger(puvodni.faze) ||
        puvodni.faze < 0 || puvodni.faze >= FAZE.length) return null;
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
      d.zapisy.unshift({
        id: id,
        text: (text || 'Note').split('\n')[0].slice(0, 46),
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

  /** Smazání zápisu z Inboxu. Do vlny 16 uměl Inbox zápis jedině
      ODZNAČIT (zarazeno zpátky na false a vazba na null), takže se
      překlep, dvojí nahrávka nebo zápis, který se ukázal jako nic,
      nedal z hromádky dostat vůbec: zůstal ležet a Inbox tvrdil, že
      je pořád co zpracovat.

      Bere jedno id, nebo pole id, protože Inbox maže i po výběru.
      Vrací počet smazaných; nula je běžná odpověď, ne chyba, a znamená,
      že to id v datech není. Nevratné, tak za ním na obrazovce musí
      stát potvrzení, stejně jako u smazNaklad(). */
  function smazZapisy(ids) {
    var jde = Array.isArray(ids) ? ids : [ids];
    if (!jde.length) return 0;
    return zmen(function (d) {
      var pred = d.zapisy.length;
      d.zapisy = d.zapisy.filter(function (w) {
        return !(w && jde.indexOf(w.id) >= 0);
      });
      return pred - d.zapisy.length;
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

  /** Číslo dokladu spočítané v prohlížeči, tvar ROK/NNN s pořadím přes
      všechny roky dohromady. Zůstává JEDINĚ pro přístroj, který
      k databázi nikdy přihlášený nebyl.

      PROČ SE PŘIHLÁŠENÉMU NEPOČÍTÁ. Maximum plus jedna nad lokálním polem
      vyrobí dvěma lidem nebo dvěma zařízením totéž číslo dokladu, a to je
      účetní problém, ne technický detail (rozhodnutí 4 z hlavičky migrace
      0001). Přihlášený proto bere číslo z RPC dalsi_cislo_faktury, tedy ze
      sekvence v databázi, a bez signálu fakturovat nemůže. Nepřihlášený
      přístroj nemá s kým se srazit: nesdílí databázi s nikým, takže by mu
      zámek vzal fakturaci výměnou za nic. */
  function mistniCislo(d) {
    if (prihlasen()) return '';
    // BUSINESS vlna 13. Číslo roste čítačem fakturaDalsi, který migrace
    // 13 jednou dopočetla z maxima v platbách. Maximum v prohlížeči se
    // už nehledá: dvě vystavení bez uložení mezi nimi by vrátila totéž.
    d.nastaveni = d.nastaveni || {};
    var dalsi = Math.round(Number(d.nastaveni.fakturaDalsi));
    if (!isFinite(dalsi) || dalsi < 1) {
      var nej = 0;
      (Array.isArray(d.platby) ? d.platby : []).forEach(function (p) {
        var c = p ? parseInt(String(p.cislo).split('/')[1], 10) : 0;
        if (isFinite(c) && c > nej) nej = c;
      });
      dalsi = nej + 1;
    }
    d.nastaveni.fakturaDalsi = dalsi + 1;
    return new Date().getFullYear() + '/' + String(dalsi).padStart(3, '0');
  }

  /** Podklad k faktuře. Částka je vždycky to, co vrátí kFakturaci(), tedy
      sjednaná cena po předání minus už vystavené. Z hodin se neskládá nic,
      typ ceny zanikl.

      ČÍSLO DOKLADU SE SEM PŘEDÁVÁ, NEPOČÍTÁ SE TADY. Přihlášenému ho vydá
      RPC dalsi_cislo_faktury přes preview/sklad.js, viz mistniCislo() nad
      tímhle. Když se číslo nepředá a přístroj přihlášený je, faktura
      NEVZNIKNE a vrátí se null: vymyslet si číslo, které v databázi neleží,
      by bylo horší než fakturu nevystavit. Větu o tom říká obrazovka. */
  function fakturuj(zakazkaId, cislo) {
    return zmen(function (d) {
      var z = d.zakazky.filter(function (x) { return x.id === zakazkaId; })[0];
      if (!z) return null;
      var castka = kFakturaci(z);
      if (castka <= 0) return null;
      var doklad = (typeof cislo === 'string' && cislo) ? cislo : mistniCislo(d);
      if (!doklad) return null;
      // Rozpis DPH, vlna 16. Sjednaná cena je bez daně, plátce ji
      // přičte, neplátce dostane nulovou sazbu a základ rovný částce.
      // Podklad k faktuře tím poprvé nese základ i sazbu, ne jen sumu.
      var r = dphRozpis(castka, d.nastaveni.dphPlatce ? dphSazba() : 0);
      d.platby.push({
        id: novaId('p'),
        zakazka: z.id,
        cislo: doklad,
        castka: r.celkem,
        zaklad: r.zaklad,
        sazba: r.sazba,
        dph: r.dph,
        druh: z.zaloha > 0 ? 'doplatek' : 'záloha',
        vystaveno: den(dnes()),
        splatnost: den(posun(dnes(), 14)),
        zaplaceno: null
      });
      return r.celkem;
    });
  }

  function zaplat(id) {
    zmen(function (d) {
      d.platby.forEach(function (p) {
        if (p.id === id) p.zaplaceno = p.zaplaceno ? null : den(dnes());
      });
    });
  }

  /** Ruční faktura bez zakázky (vlna 6, docs/26-vlna6.md, G2). Klient
      je povinný, částka kladná; číslo dokladu se stejně jako u
      fakturuj() PŘEDÁVÁ, nepočítá se tady: přihlášenému ho vydá RPC
      dalsi_cislo_faktury přes preview/sklad.js a nepřihlášený si ho
      spočítá mistniCislo() výš. Prázdné číslo u přihlášeného fakturu
      NEVYTVÁŘÍ, vrátí se null.

      Tvar záznamu: zakazka je null, klient je id z db.klienti a nazev
      nese popis z formuláře. Obojí jde cestou nahoru do data jsonb,
      protože mezi sloupce platby nepatří (K_PLATBY v sklad.js). Druh
      je doplatek, aby se řádek četl stejně jako poslední faktura
      zakázky. */
  function rucnaFaktura(pole, cislo) {
    var castka = Math.round(Number(pole && pole.castka));
    if (!isFinite(castka) || castka <= 0) return null;
    return zmen(function (d) {
      var doklad = (typeof cislo === 'string' && cislo) ? cislo : mistniCislo(d);
      if (!doklad) return null;
      // Rozpis DPH jako u fakturuj(): zadaná částka je základ, daň se
      // přičte jedině plátci.
      var r = dphRozpis(castka, d.nastaveni.dphPlatce ? dphSazba() : 0);
      var z = {
        id: novaId('p'),
        zakazka: null,
        klient: (pole.klient || null),
        cislo: doklad,
        castka: r.celkem,
        zaklad: r.zaklad,
        sazba: r.sazba,
        dph: r.dph,
        druh: 'doplatek',
        nazev: String(pole.nazev || '').trim(),
        vystaveno: den(dnes()),
        splatnost: pole.splatnost || den(posun(dnes(), 14)),
        // null, ne false: nezaplaceno je v datech appky psané jako null
        // a zaplat() to tak čte; táž věta stojí v sklad.js u plateb.
        zaplaceno: null
      };
      d.platby.push(z);
      return z;
    });
  }

  /** Výdaj z ruky (vlna 6, docs/26-vlna6.md, G2). Náklad má kategorii,
      volitelně měsíční opakování a od vlny 16 volitelnou zakázku. Součet
      drží odtok(), tenhle zápis se jen přidá do db.naklady: provoz je
      měsíční veličina, takže mesicne se počítá jednou, stejně jako
      každý jiný řádek. Id začíná na n, tedy mimo x1 až x5, která maže
      migrace 8, a mimo prefixy ostatních tabulek.

      ZAKÁZKA JE NEPOVINNÁ a null znamená "režie", ne "neví se". Bez
      tohohle pole se marže zakázky spočítat nedala vůbec: dvě zakázky
      za stejnou cenu mají docela jinou marži, jakmile se v jedné platí
      subdodávka nebo tokeny. Id neexistující zakázky se odmítne a uloží
      se null, aby v datech nevznikl odkaz nikam. */
  function novyNaklad(pole) {
    var castka = Math.round(Number(pole && pole.castka));
    if (!isFinite(castka) || castka <= 0) return null;
    var kZakazce = (pole.zakazka && zakazka(pole.zakazka)) ? pole.zakazka : null;
    var z = {
      // Id přes novaId(), ne přes holý Date.now(). Holý čas v milisekundách
      // vyrobí dvěma výdajům zapsaným v téže milisekundě TOTÉŽ id, a to je
      // primární klíč: sklad by druhý řádek poslal jako opravu prvního
      // a jeden z těch dvou dokladů by tiše zmizel. Naměřeno: dvě volání
      // novyNaklad() za sebou vrátila v jednom běhu tentýž řetězec.
      // novaId() přidává tři náhodné číslice a používá ji celý zbytek
      // souboru; tady zůstal starší tvar z vlny 6.
      id: novaId('n'),
      datum: (pole.datum && /^\d{4}-\d{2}-\d{2}$/.test(pole.datum))
        ? pole.datum : den(dnes()),
      castka: castka,
      popis: String(pole.popis || '').trim(),
      druh: String(pole.druh || '').trim(),
      zakazka: kZakazce,
      mesicne: !!pole.mesicne
    };
    zmen(function (d) { d.naklady.unshift(z); });
    return z.id;
  }

  /** Náklady jedné zakázky. Prázdné pole u zakázky, ke které se nic
      nepsalo, je odpověď, ne chyba. */
  function nakladyZakazky(id) {
    if (!id) return [];
    return db.naklady.filter(function (n) { return n && n.zakazka === id; });
  }

  /** Zisk zakázky, tedy sjednaná cena minus přímé náklady na ni.

      CENA JE SJEDNANÁ, NE VYSTAVENÁ, a je to vědomé: marže se rozhoduje
      při nacenění, ne při fakturaci, a rozdělaná zakázka má marži taky.
      Cena je bez DPH (dph je průběžná položka, ne příjem), takže se
      s náklady sčítá ve stejné veličině.

      marze je podíl, ne procenta, a u zakázky za nulu je null: dělení
      nulou by vyrobilo Infinity a to by se někde vypsalo jako číslo. */
  function ziskZakazky(id) {
    var z = zakazka(id);
    if (!z) return null;
    var polozky = nakladyZakazky(id);
    var naklady = polozky.reduce(function (a, n) { return a + (Number(n.castka) || 0); }, 0);
    var cena = Number(z.cena) || 0;
    return {
      id: z.id,
      cena: cena,
      naklady: naklady,
      zisk: cena - naklady,
      marze: cena > 0 ? (cena - naklady) / cena : null,
      polozky: polozky
    };
  }

  /** Vazba úkolu na zakázku a na klienta, prověřená (mezera M15).

      Úkoly zakládá ukPridej() v moduly/70-terminy.js, ne tenhle soubor,
      ale ROZHODNOUT, jestli je id platné, patří sem: db je tady a jinde
      by vznikl druhý úsudek nad týmiž daty. Volá se to jednou řádkou,
      viz komentář u ukPridej().

      NEEXISTUJÍCÍ ID SE ODMÍTNE a uloží se null, přesně jako v
      novyNaklad(): odkaz nikam je horší než žádný odkaz, protože se
      tváří jako údaj a obrazovka na něj otevře prázdno.

      KLIENT SE Z HOTOVÉ ZAKÁZKY NEDOPOČÍTÁVÁ. Zakázka svého klienta zná
      a přepsat ho do úkolu by znamenalo mít touž věc zapsanou dvakrát;
      až se u zakázky klient změní, jedna z těch dvou kopií zestárne.
      Pole klient je pro úkol, který k žádné zakázce nepatří, ale
      k člověku ano, tedy pro to, co zakázka říct neumí. */
  function vazbaUkolu(pole) {
    var p = pole || {};
    return {
      zakazka: (p.zakazka && zakazka(p.zakazka)) ? p.zakazka : null,
      klient: (p.klient && klient(p.klient)) ? p.klient : null
    };
  }

  /** Smazání výdaje. Nevratné, proto za ním stojí potvrzení dialogem;
      samotný úkon je jeden filtr a nic víc. */
  function smazNaklad(id) {
    if (!id) return false;
    var bylo = false;
    zmen(function (d) {
      var pred = d.naklady.length;
      d.naklady = d.naklady.filter(function (x) { return x && x.id !== id; });
      bylo = d.naklady.length < pred;
    });
    return bylo;
  }

  /** Smazání plateb, jedné nebo několika najednou. Do 31. srpna appka
      neuměla smazat platbu vůbec: zakázka mazání měla (10-cas.js),
      klient měl (40-obchod.js), výdaj měl (smazNaklad výš), platba
      jediná ne. Změřeno hledáním "smaz" přes celý preview/ a je to
      přesně ten důvod, proč Davidovi jedenáct vymyšlených faktur
      z osiva zůstalo v datech, i když vymyšlené zakázky ze stejné
      smyčky si smazat mohl.

      BERE SEZNAM, NE JEDNO ID, a je to důvod, ne pohodlí. Jedenáct
      plateb smazaných po jedné je jedenáct zápisů, tedy jedenáct kol
      fronty a jedenáct překreslení desky; tady je to jeden zápis a
      jedenáct náhrobků v jedné dávce. Jedno id se pošle jako pole
      o jednom prvku, aby tu nestály dvě cesty k témuž.

      MAŽE PRO CELÝ TÝM. Platba je záznam v tabulce platby (sklad.js,
      K_PLATBY), takže zmizelý řádek spadne do fronty jako náhrobek
      a odejde do Supabase jako PATCH smazano = true. Není to skrytí
      u mě na displeji a obrazovka to musí říct větou dřív, než se na
      to někdo zeptá.

      NEVRATNÉ. Do dat se nezapisuje nic, co by šlo vrátit zpátky:
      měkký příznak lokálně by znamenal dopsat podmínku "a není smazaná"
      do všech míst, kde se platby čtou, což je táž úvaha, jakou má
      sklad.js u stahování náhrobků. Pojistka je proto záloha na polici
      (POLICE, tedy paměť okna) a potvrzovací dialog před úkonem, ne
      koš. Vrací počet skutečně smazaných záznamů. */
  function smazPlatby(ids) {
    var jde = Array.isArray(ids) ? ids : [ids];
    jde = jde.filter(function (x) { return typeof x === 'string' && x; });
    if (!jde.length) return 0;
    // Přes Array.isArray, protože do dat se dá dostat i zálohou z ruky,
    // a tam na místě pole leží klidně null. Táž obrana jako v migracích.
    if (!Array.isArray(db && db.platby)) return 0;
    var pryc = db.platby.filter(function (p) { return p && jde.indexOf(p.id) >= 0; });
    if (!pryc.length) return 0;
    odloz('platby', { kdy: new Date().toISOString(), smazano: pryc.length, platby: pryc });
    zmen(function (d) {
      d.platby = d.platby.filter(function (p) { return !(p && jde.indexOf(p.id) >= 0); });
    });
    return pryc.length;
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

  /* PROVOZNÍ KLÍČE DO ZÁLOHY NEPATŘÍ, ani ven, ani dovnitř.

     _fronta je seznam změn, které TENHLE přístroj ještě neodeslal, a
     _sklad je jeho vázanost k databázi (kdy, značka, součty). Obojí je
     stav přístroje, ne data firmy, a v záloze to do 30. srpna bylo.

     CO SE TÍM DĚLO. Kdo si přenesl zálohu z telefonu do notebooku,
     přepsal si v notebooku identitu: naimportovaná značka řekla
     "stažené mám až sem" a příští stažení přeskočilo všechno, co mezi
     tím na server přišlo od ostatních, a cizí fronta se odeslala
     podruhé, cizím jménem. Změřeno na dvou přístrojích: před opravou
     nesla záloha _fronta o 3 položkách a _sklad se značkou z jiného
     přístroje a import je oboje přepsal, po opravě má vyvezený soubor
     obojí pryč a import si _sklad i frontu bere z PŘÍSTROJE, ne ze
     souboru: notebook si po importu drží značku ZNACKA-NOTEBOOK a svou
     jednu čekající položku.

     POCTIVĚ O FRONTĚ, doplněno 31. srpna. "Beze změny" platí jedině na
     nepřihlášeném přístroji. Přihlášenému fronta po importu naroste,
     protože zmen() na konci import_() srovná stín a naimportované
     záznamy se od něj liší. Je to správně a je to rozdíl proti vycisti()
     o kus výš: import je vrácení dat, ne vyprázdnění přístroje, takže
     data mají jít i nahoru. Vrací se sem proto jen ty položky, které
     tenhle přístroj měl rozepsané, ne ty ze zálohy.

     Jméno klíče se pozná podle podtržítka na začátku, což je táž
     dohoda, jakou popisuje hlavička oddílu FRONTA ZMĚN. Filtruje se
     proto předponou, ne výčtem: další provozní klíč tím bude venku
     rovnou a nikdo na něj nemusí myslet. */
  function bezProvozu(d) {
    var cisty = {};
    Object.keys(d || {}).forEach(function (k) {
      if (k.charAt(0) !== '_') cisty[k] = d[k];
    });
    return cisty;
  }

  /** Export všech dat do jednoho souboru, aby nebyly rukojmím appky. */
  function export_() {
    return JSON.stringify(bezProvozu(db), null, 1);
  }

  function import_(text) {
    var x = JSON.parse(text);
    if (!x || !x.zakazky) throw new Error('these are not Papayai data');
    // Fronta a sklad zůstávají TOHOHLE přístroje. Ze zálohy se
    // zahazují (starší soubory je ještě nesou) a to, co v přístroji
    // stálo, se vrátí zpátky: fronta proto, že ty změny odsud opravdu
    // ještě neodešly, sklad proto, že vázanost importem nezaniká.
    var mojeFronta = db && db._fronta;
    var mujSklad = db && db._sklad;
    x = bezProvozu(x);
    // Přes migraci, ne kolem ní. Dřív se tady jen přepsalo číslo verze,
    // takže záloha ze starší verze se tvářila jako nová a chybějící pole
    // se doplnila až tím, že na ně někdo spadl.
    db = migruj(x) || x;
    if (Array.isArray(mojeFronta)) db._fronta = mojeFronta;
    if (mujSklad && typeof mujSklad === 'object') db._sklad = mujSklad;
    zmen();
  }

  // ============================================================
  // Rychlý start. IndexedDB je asynchronní a čekat na ni znamená skoro
  // vteřinu prázdné obrazovky. localStorage je synchronní, takže se
  // z něj poslední známý stav přečte hned a appka má co kreslit dřív,
  // než se úložiště vůbec otevře. IndexedDB je pak autorita a případný
  // rozdíl se dorovná překreslením, které uživatel nepozná.
  /* RYCHLÝ START. Do vlny 13 se tady četla místní kopie dat a byla to
     autorita do doby, než doběhne IndexedDB. Od vlny 13 se místo toho
     naposledy VYZVEDNE stará kopie (a rovnou zahodí, viz oddíl DATA NA
     DISK UŽ NEJDOU), takže kdo appku používal dřív, o data nepřijde
     a nová data už na disk nepadnou.

     Nastavení přístroje se přes to přelije zvlášť: vzhled a příznak
     úvodu musí platit od prvního snímku, jinak appka blikne Dnem. */
  db = migruj(vyzvedniAZahod()) || osivo();
  (function () {
    var z = zeZarizeni();
    if (!z) return;
    ZARIZENI_KLICE.forEach(function (k) {
      if (z[k] !== undefined) db.nastaveni[k] = z[k];
    });
  }());

  window.Etalon.data = {
    get db() { return db; },
    FAZE: FAZE, MODULY: MODULY, MESICE: MESICE, MESICE_1: MESICE_1,
    MESICE_3: MESICE_3, DNY: DNY, DNY_2: DNY_2,

    dnes: dnes, den: den, zDne: zDne, posun: posun, pondeli: pondeli,
    stejnyMesic: stejnyMesic, DEN: DEN,

    cislo: cislo, datum: datum,
    datumKratce: datumKratce, zbyva: zbyva, pred: pred,
    dnu: dnu, predDny: predDny,
    // Množné číslo pro celou appku. Moduly si ho braly každý po svém,
    // odsud ho volají jako D.kusy(n, 'job') a druhý tvar dopíšou jen
    // tam, kde nestačí přidat s. Viz docs/21-slovnik.md.
    kusy: kusy,

    zakazka: zakazka, klient: klient, jmenoKlienta: jmenoKlienta,
    popisZakazky: popisZakazky, profilKlienta: profilKlienta,
    zive: zive, vPeci: vPeci, archiv: archiv,
    // vystaveno() se vystavuje kvuli crmKanban() v 40-obchod.js: kanban
    // potrebuje zbytek k vystaveni ve VSECH fazich, kdezto kFakturaci()
    // vraci nulu pred fazi predani, takze by pipeline mela vsude nulu.
    // Druha kopie vypoctu v modulu by se s touhle rozesla, jakmile by
    // jedna dostala dalsi podminku.
    kFakturaci: kFakturaci, vystaveno: vystaveno,
    penize: penize, obratRok: obratRok, rok: rok,
    // Peníze za LIBOVOLNÉ období, vlna 16, mezera M22. Do téhle chvíle
    // uměla datová vrstva obrat jedině za kalendářní rok a náklady
    // jedině za měsíc, takže Report musel u dvou čísel napsat, že jsou
    // za jiné období než zbytek tabulky. Obojí bere od a do ve tvaru
    // YYYY-MM-DD, tedy přesně to, co vrací obdobi().
    obratObdobi: obratObdobi, nakladyObdobi: nakladyObdobi,
    predpoved: predpoved, vyhled: vyhled, pipeline: pipeline, odtok: odtok,
    // DPH, vlna 16. Sazba a rozpis patří k faktuře, odvod a dopad
    // k runway. Cashflow si dopad počítalo samo a rozcházelo se
    // s Runwayí; odtud jde jedno číslo pro obě obrazovky.
    DPH_SAZBY: DPH_SAZBY, dphSazba: dphSazba, dphRozpis: dphRozpis,
    dphOdvod: dphOdvod, dphDopad: dphDopad,
    // Měsíční díly, ze kterých je odtok složený. Ven jdou proto, aby
    // Cashflow a Operations nesčítaly totéž podruhé vlastním vzorcem.
    smlouvyMesicne: smlouvyMesicne, predplatneMesicne: predplatneMesicne,
    // Scénáře. Stejná simulace jako Runway, jen nad upravenou pipeline,
    // a nic se neukládá.
    scenar: scenar,
    konverze: konverze, dobaDoZaplaceni: dobaDoZaplaceni, ocekavanaPlatba: ocekavanaPlatba,
    prvniVolnyTyden: prvniVolnyTyden, pausalniPrijem: pausalniPrijem,
    peceBezPausalu: peceBezPausalu, terminovnik: terminovnik,
    // Moje termíny stojí vedle terminovnik(), ne v něm: jedno jsou
    // povinnosti, které se prodávají klientům, druhé ty, u kterých
    // přijde pokuta mně.
    mojeTerminy: mojeTerminy,
    hori: hori, dnesek: dnesek,
    nezarazene: nezarazene, hledej: hledej,
    // Kalendář. Jeden pohled na čtyři zdroje, viz oddíl výš.
    udalosti: udalosti, udalostiVse: udalostiVse,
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

    // Revize. Počítá se tady, oddíl Audit na Runwayi (80-revize.js) jen kreslí.
    nalezy: nalezy, nalez: nalez, odlozNalez: odlozNalez,
    souhrnNalezu: souhrnNalezu,

    // Radar. Nálezy jsou zvenku a neukládají se, ukládá se rozhodnutí
    // o nich. Outreach z nich a z klientů skládá kontext oslovení.
    prijmiNalez: prijmiNalez, odmitniNalez: odmitniNalez, radarStav: radarStav,
    // Zdroje karty klienta, vlna 16. Ven jde tabulka, ne jen jména:
    // kdo zakládá kartu, potřebuje vědět i to, jestli je ten zdroj
    // teplý, a druhý seznam v modulu by se s tímhle rozešel.
    ZDROJE_KLIENTA: ZDROJE_KLIENTA,
    kontextOsloveni: kontextOsloveni,

    // CRM, vlna 18 (docs/41-vlna18.md, 3.4). Jediné místo vzniku karty,
    // deník, osa, poslední kontakt, teplo, fronta follow upu a "dnes
    // obvolat". Obrazovky si berou hotové řádky; volající v 40-obchod.js
    // a 10-cas.js se na tohle přepojují dráhou D5.
    STAVY_KLIENTA: STAVY_KLIENTA, DRUHY_AKTIVITY: DRUHY_AKTIVITY,
    SMERY_AKTIVITY: SMERY_AKTIVITY, TEPLO_STUDENY: TEPLO_STUDENY,
    novyKlient: novyKlient, duplicity: duplicity, prevedLeada: prevedLeada,
    webKlienta: webKlienta, normJmeno: normJmeno,
    novaAktivita: novaAktivita, aktivityKlienta: aktivityKlienta,
    osaKlienta: osaKlienta, posledniKontakt: posledniKontakt,
    utratil: utratil, teplo: teplo, followup: followup, dnesObvolat: dnesObvolat,

    novaZakazka: novaZakazka, posunFazi: posunFazi,
    novyZapis: novyZapis, zarad: zarad, zaradVse: zaradVse,
    // Smazání zápisu, vlna 16. Inbox uměl do téhle chvíle jedině
    // odznačit, takže se z hromádky nedalo nic doopravdy odstranit.
    smazZapisy: smazZapisy,
    odskrtni: odskrtni,
    splnSlib: splnSlib, fakturuj: fakturuj, rucnaFaktura: rucnaFaktura,
    zaplat: zaplat, novyNaklad: novyNaklad, smazNaklad: smazNaklad,
    // Marže zakázky. Cena minus přímé náklady, tedy to, co se z appky
    // do vlny 16 spočítat nedalo, protože náklad neměl zakázku.
    nakladyZakazky: nakladyZakazky, ziskZakazky: ziskZakazky,
    // Vazba úkolu, vlna 16, mezera M15. Pole zakazka a klient na úkolu
    // jsou nová; tohle je jediné místo, kde se rozhoduje, jestli je id
    // platné, aby se úsudek nedělal dvakrát ve dvou souborech.
    vazbaUkolu: vazbaUkolu,
    smazPlatby: smazPlatby,
    nastav: nastav, prepniModul: prepniModul,
    githubUloz: githubUloz, githubSmaz: githubSmaz,

    zmen: zmen, pri: pri, znovu: znovu, vycisti: vycisti,
    uloz: uloz, pripoj: pripoj,

    // Doběhl pripoj()? Ptá se na to preview/sklad.js, aby první stažení
    // neproběhlo dřív, než se vyzvedne stará místní kopie: kdyby se
    // stihlo obojí naráz, přepsala by ta stará kopie právě stažená data.
    // Do vlny 12 to sklad odhadoval čekáním dvou a půl vteřiny; ptát se
    // je lepší než hádat, a hlavně to nezdržuje o vteřiny navíc.
    usazeno: function () { return pripojeno; },
    export: export_, import: import_,

    // Police se zálohami migrací. Ven jde proto, aby šlo v konzoli
    // sáhnout na to, co migrace odložila; obrazovky ji nekreslí.
    zPolice: zPolice,

    // Zbytek po vymyšleném osivu. Volá to preview/sklad.js po stažení,
    // viz vymetOsivo(). Seznam jde ven s ním, aby si ho sklad nemusel
    // opisovat a rozejít se s ním.
    OSIVO_ZBYTEK: OSIVO_ZBYTEK, vymetOsivo: vymetOsivo,

    // Fronta změn pro databázi. Čte a uklízí ji jedině preview/sklad.js,
    // obrazovky se jí nedotýkají. Kdyby sklad v sestavení nebyl, fronta
    // se nezaloží vůbec, protože ji plní jen přihlášenému.
    KOLEKCE_NAHORU: KOLEKCE_NAHORU, SLOUPCE_NAHORU: SLOUPCE_NAHORU,
    FIREMNI: FIREMNI,
    prihlasen: prihlasen, fronta: fronta, frontaUber: frontaUber,
    stinZnovu: stinZnovu, skladStav: skladStav, skladZapis: skladZapis
  };
})();
