/* ============================================================
   Etalon, šablony prvního oslovení.

   Text se skládá tady, na zařízení, z pevných vět a z pár polí, která
   dodá kontextOsloveni() v data.js. Žádný model, žádná síť, žádné
   náhodné číslo: stejný kontext dá vždycky stejný text. Appka nikdy
   nic neodesílá, odesílá vždycky člověk.

   PRÁVNÍ ZÁMEK, nejdůležitější věc v celém souboru.

   Paragraf 7 odst. 2 zákona 480/2004 Sb. vyžaduje předchozí souhlas
   a paragraf 2 téhož zákona počítá mezi uživatele i právnické osoby.
   Ani info@firma.cz není volná adresa. Pokuta jde do 10 000 000 Kč,
   precedent je 6 000 000 Kč, a důkazní břemeno nese celé odesílatel
   (docs/09-agent.md, oddíl Cold e-mail: nikdy). Studený kontakt proto
   e-mail nedostane. Není to nastavení a není to věc obrazovky:
   kanaly() ho nevrátí a navrh() ho odmítne, tedy dva zámky na jedné
   cestě. Kdyby to rozhodovala obrazovka, rozhodovalo by se to pokaždé
   znovu a jednou by to dopadlo špatně.

   Tón podle dsak.tech: krátce, věcně, bez superlativů. Nejdřív
   pochopit zadání, žádné vícepráce bez schválení, a na konci nabídka
   třicetiminutového hovoru zdarma, ne prodej. Nabídka hovoru je proto
   v každé jedné variantě, včetně té, kterou se odchází.

   Jméno konkrétního člověka se do textu nedostane nikdy. Nález ho
   nenese (docs/09-agent.md, žluté pásmo) a karta klienta ho sem
   nepouští, viz umyj() níž.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  // Kanály v pořadí, ve kterém stojí na obrazovce, a to pořadí jde od
  // nejměkčího po nejtvrdší. Formulář si firma zveřejnila sama a je
  // určený přesně k tomu, aby se přes něj psalo. Telefon je podle
  // metodiky ČTÚ měkčí než e-mail, ale ČTÚ za něj i tak pokutoval.
  // E-mail je bez souhlasu protiprávní vždycky.
  var KANALY = [
    { id: 'formular', jm: 'Formulář' },
    { id: 'linkedin', jm: 'LinkedIn' },
    { id: 'telefon', jm: 'Telefon' },
    { id: 'email', jm: 'E-mail' }
  ];

  // Kanály, které smí dostat studený kontakt. E-mail tady chybí a je
  // to celý ten zámek: seznam se čte na jednom místě a nedá se přepsat
  // z obrazovky ani z nastavení.
  var STUDENE = { formular: true, linkedin: true, telefon: true };

  // Varianty jsou stejné ve všech kanálech schválně. Kdyby se jmenovaly
  // pokaždé jinak, přeskočení z Formuláře na Telefon by pod prstem
  // změnilo i variantu, a člověk by četl něco jiného, než si vybral.
  var VARIANTY = [
    { id: 'kratka', jm: 'Krátká' },
    { id: 'konkretni', jm: 'Konkrétní' },
    { id: 'navazani', jm: 'Po týdnu' }
  ];

  // Pozvánka na LinkedIn má u poznámky tvrdý strop na počet znaků a je
  // nízko. Krátká varianta se do něj musí vejít i s nejdelším názvem
  // služby z ceníku, proto je z jednoho odstavce a bez podpisu: jméno
  // je na profilu, opsat ho do zprávy je plýtvání místem.
  var LINKEDIN_STROP = 300;

  // ============================================================
  // VĚTY, KTERÉ SE OPAKUJÍ
  //
  // Stojí nahoře a na jednom místě, protože tón je jedna věc, kterou
  // je potřeba měnit najednou. Kdo přepíše nabídku hovoru, přepíše ji
  // tím ve všech dvanácti textech, a to je správně.
  // ============================================================

  var KDO = 'jsem David Sak, vývojář na volné noze z Plzně.';
  var ZADANI = 'Nejdřív potřebuju pochopit zadání. Bez něj je každá cena ' +
    'vymyšlená. Vícepráce bez schválení nedělám.';
  var MYLKA = 'Jestli to čtu špatně, tím spíš má smysl si zavolat.';
  var HOVOR = 'Prvních třicet minut hovoru je zdarma a k ničemu nezavazuje.';
  var TICHO = 'Když to teď aktuální není, nic dalšího neposílám.';
  var PODPIS = 'David Sak\ndsak.tech';
  var PODPIS_RADEK = 'David Sak, dsak.tech';
  var CENA_PO_TELEFONU = 'Cenu po telefonu neříkat. Bez zadání je každé ' +
    'číslo vymyšlené.';

  // ============================================================
  // ÚKLID VSTUPU
  // ============================================================

  function text(x) {
    return String(x === null || x === undefined ? '' : x)
      .replace(/\s+/g, ' ').trim();
  }

  /** Věta z cizího zdroje. Nález ji nese bez tečky nebo s ní, podle
      toho, kdo ji psal, a v textu ke zkopírování stojí na vlastním
      řádku. Bez koncového znaménka by se slila s další větou. */
  function veta(x) {
    var s = text(x);
    if (!s) return '';
    return /[.!?:]$/.test(s) ? s : s + '.';
  }

  /** Odkaz se do textu pustí jen jako https. Nález prošel sítem
      v app.js, karta klienta ale ne, a odkaz se tady lepí do zprávy,
      kterou člověk pošle dál pod svým jménem. */
  function odkaz(x) {
    var s = text(x);
    return /^https:\/\/[^\s"'<>]+$/.test(s) ? s : '';
  }

  /** První písmeno velké. Názvy služeb jsou v ceníku malým písmem,
      protože se sázejí doprostřed věty, ale v předmětu stojí samy. */
  function velke(s) {
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  }

  /** Odstavce se skládají z bloků a prázdný blok vypadne. Pole kontextu
      smí chybět skoro všechna, takže šablona nesmí stát na tom, že tam
      něco je. Prázdný řádek uprostřed zprávy je vidět na první pohled
      a je to přesně ta věc, kvůli které lidi šablonám nevěří. */
  function slozit(bloky) {
    return bloky.filter(function (b) { return !!b; }).join('\n\n');
  }

  /** Kontext, jak s ním smí šablona pracovat.

      PROBLÉM A ZDROJ SE PUSTÍ DO TEXTU JEN U STUDENÉHO KONTAKTU a je
      to bezpečnostní zámek, ne stylistika. U nálezu je problem věta
      z veřejného zdroje, tedy něco, co si o té firmě může přečíst
      kdokoli. U klienta je to poznámka z jeho karty, tedy to, co jsem
      si o něm napsal sám pro sebe. Poslat člověku vlastní poznámku
      o něm je chyba, kterou nejde vzít zpátky, a stačila by k ní jedna
      šablona, která si na to nevzpomene. Takže si na to nevzpomíná
      žádná a rozhoduje se to tady, jednou. */
  function umyj(c) {
    if (!c) return null;
    // Rovnost natvrdo. Chybějící pole, prázdný řetězec i řetězec "ano"
    // znamenají studený kontakt, protože u téhle otázky se smí chybovat
    // jen jedním směrem.
    var teply = c.teply === true;
    return {
      jmenoFirmy: text(c.jmenoFirmy),
      typ: text(c.typ),
      problem: teply ? '' : veta(c.problem),
      zdrojUrl: teply ? '' : odkaz(c.zdrojUrl),
      // Prázdná služba by udělala z řádku "Moje práce:" nedokončenou
      // větu. Konzultace je poctivá náhrada: je v ceníku a znamená
      // přesně to, že se ještě neví, o co jde.
      mojeSluzba: text(c.mojeSluzba) || 'konzultace',
      teply: teply
    };
  }

  // ============================================================
  // SPOLEČNÉ BLOKY
  // ============================================================

  function predstaveni(k) {
    return KDO + '\nMoje práce: ' + k.mojeSluzba + '.';
  }

  /** Proč píšu. Jediné místo, kde se studený a teplý kontakt rozcházejí
      ve všech kanálech najednou.

      U teplého se netvrdí, co jsme spolu dělali. Appka to neví: teplý
      je i ten, kdo se ozval sám a zatím nemá jedinou zakázku. Věta
      proto mluví o kontaktu, ne o odvedené práci, a konkrétní věci
      dopíše člověk, protože je zná. */
  function duvod(k) {
    if (k.teply) return 'Ozývám se, protože jsme spolu už byli v kontaktu.';
    if (k.zdrojUrl) return 'Píšu kvůli tomu, co je veřejně tady:\n' + k.zdrojUrl;
    if (k.problem) return 'Píšu kvůli veřejné zmínce o vaší firmě.';
    return '';
  }

  /** Co si o tom myslím, že vím. Vlastní blok proto, že za paragrafem
      z veřejného zdroje musí hned stát přiznání, že se to dá číst
      špatně. Bez něj je to tvrzení o cizí firmě a to je přesně ta věc,
      kvůli které se první oslovení nečte do konce. */
  function pochopeni(k) {
    if (!k.problem) return '';
    return 'Podle toho, co je veřejně dostupné, jde o tohle:\n' +
      k.problem + '\n' + MYLKA;
  }

  function zdrojRadek(k) {
    return k.zdrojUrl ? 'Zdroj: ' + k.zdrojUrl : '';
  }

  var POSTUP =
    'Jak to dělám:\n' +
    '1. Půl hodiny hovoru na zadání. Zdarma.\n' +
    '2. Krátké shrnutí toho, co jsem pochopil, ať se to dá opravit ' +
    'dřív, než začnu.\n' +
    '3. Teprve pak rozsah a cena. Žádné vícepráce bez schválení.';

  // ============================================================
  // FORMULÁŘ
  //
  // Kontaktní formulář na webu firmy. U studeného kontaktu je to první
  // volba: je to jejich vlastní kanál, který si zveřejnili právě proto,
  // aby se přes něj psalo.
  //
  // Předmět je vlastní pole, ne první řádek textu. Formuláře ho mívají
  // zvlášť a slepené dohromady by se to muselo ručně rozdělovat.
  // ============================================================

  function formular(k, v) {
    if (v === 'navazani') {
      return {
        predmet: velke(k.mojeSluzba) + ', doplnění',
        text: slozit([
          'Dobrý den,',
          'nedávno jsem vám psal ohledně tohohle: ' + k.mojeSluzba +
            '. Nechci otravovat, tak jen krátce a naposled.',
          'Když je to aktuální, ozvěte se a domluvíme si třicet minut ' +
            'hovoru zdarma. Když ne, nic se neděje a nemusíte odpovídat.',
          PODPIS
        ])
      };
    }

    if (v === 'konkretni') {
      return {
        predmet: velke(k.mojeSluzba),
        text: slozit([
          'Dobrý den,',
          predstaveni(k),
          k.teply ? duvod(k) : pochopeni(k),
          k.teply ? '' : zdrojRadek(k),
          POSTUP,
          HOVOR,
          PODPIS
        ])
      };
    }

    return {
      predmet: velke(k.mojeSluzba),
      text: slozit([
        'Dobrý den,',
        predstaveni(k),
        duvod(k),
        'Nic teď neprodávám. ' + ZADANI,
        'Kdyby to dávalo smysl, ozvěte se. ' + HOVOR + ' ' + TICHO,
        PODPIS
      ])
    };
  }

  // ============================================================
  // LINKEDIN
  //
  // Krátká varianta je poznámka k pozvánce, konkrétní je zpráva až po
  // spojení. Jsou to dva různé okamžiky a nedají se prohodit: do
  // pozvánky se delší text prostě nevejde.
  //
  // Agent na LinkedIn nesmí (červené pásmo v docs/09-agent.md, User
  // Agreement 8.2). Tohle není agent: je to text, který si člověk
  // zkopíruje a odešle rukou ze svého účtu.
  // ============================================================

  function linkedin(k, v) {
    if (v === 'navazani') {
      return {
        predmet: '',
        text: slozit([
          'Dobrý den,',
          'posílal jsem zprávu ohledně tohohle: ' + k.mojeSluzba +
            '. Nechci otravovat, tak jen jednou.',
          'Když je to aktuální, ozvěte se a domluvíme třicet minut ' +
            'hovoru zdarma. Když ne, nic se neděje.',
          PODPIS_RADEK
        ])
      };
    }

    if (v === 'konkretni') {
      return {
        predmet: '',
        text: slozit([
          'Dobrý den,',
          'děkuju za spojení. Jsem David Sak, vývojář na volné noze ' +
            'z Plzně.\nMoje práce: ' + k.mojeSluzba + '.',
          k.teply ? duvod(k) : pochopeni(k),
          'Nic teď neprodávám. ' + ZADANI,
          HOVOR,
          PODPIS_RADEK
        ])
      };
    }

    // Jeden odstavec, žádné odřádkování. Poznámka k pozvánce se v boxu
    // zalomí sama a prázdný řádek v ní ukrojí z místa, kterého je pod
    // stropem málo.
    var duvodKratce = k.teply
      ? 'Už jsme spolu byli v kontaktu, tak se rád spojím i tady.'
      : 'Narazil jsem na veřejnou zmínku o vaší firmě a rád bych se spojil.';
    return {
      predmet: '',
      text: 'Dobrý den, ' + KDO + ' Moje práce: ' + k.mojeSluzba + '. ' +
        duvodKratce + ' Nic neprodávám, zajímá mě zadání. Když z toho ' +
        'něco bude, prvních třicet minut hovoru je zdarma.'
    };
  }

  // ============================================================
  // TELEFON
  //
  // Osnova, ne text ke čtení. Předčítaný telefonát je poznat po třech
  // slovech a je horší než žádný.
  //
  // První bod osnovy je pokaždé, že se volá na veřejně zveřejněné
  // číslo. Je to připomínka pravidla, ne zdvořilost: ČTÚ pokutoval
  // i telefonáty, takže tenhle kanál je druhá volba, ne první.
  // ============================================================

  var TELEFON_HLAVA = 'Osnova hovoru, ne text ke čtení. Volá se jen na ' +
    'číslo, které má firma veřejně na webu.';

  function telefon(k, v) {
    if (v === 'navazani') {
      return {
        predmet: '',
        text: slozit([
          'Osnova druhého hovoru. Druhý je poslední, potřetí se nevolá.',
          '1. Připomenout: psal jsem ohledně tohohle: ' + k.mojeSluzba + '.\n' +
          '2. Otázka: je to ještě aktuální, nebo to mám pustit z hlavy?\n' +
          '3. Když ano: domluvit třicet minut na zadání, zdarma.\n' +
          '4. Když ne: poděkovat, rozloučit se a víc se neozývat.',
          'Když se nikdo neozve ani teď, je to odpověď. Třetí pokus nedělám.'
        ])
      };
    }

    var proc = k.teply
      ? 'navazuju na to, co jsme spolu už řešili'
      : 'našel jsem veřejnou zmínku a chci vědět, jestli to řešíte';

    if (v === 'konkretni') {
      return {
        predmet: '',
        text: slozit([
          TELEFON_HLAVA,
          k.problem ? 'Co o tom vím:\n' + k.problem : '',
          zdrojRadek(k),
          '1. Kdo volá: David Sak, vývojář na volné noze z Plzně.\n' +
          '2. Co dělám: ' + k.mojeSluzba + '.\n' +
          '3. Proč volám: ' + proc + '.\n' +
          '4. Ověřit, jestli to čtu správně. Když ne, poslechnout si, jak to je.\n' +
          '5. Otázka: kdo to má u vás na starosti a do kdy to má být?\n' +
          '6. Nabídka: třicet minut nezávazně projít zadání, zdarma.\n' +
          '7. Když zájem není: poděkovat a skončit. Podruhé nevolám.',
          CENA_PO_TELEFONU
        ])
      };
    }

    return {
      predmet: '',
      text: slozit([
        TELEFON_HLAVA,
        '1. Kdo volá: David Sak, vývojář na volné noze z Plzně.\n' +
        '2. Co dělám: ' + k.mojeSluzba + '.\n' +
        '3. Proč volám: ' + proc + '.\n' +
        '4. Otázka: kdo to má u vás na starosti a co je hotové?\n' +
        '5. Nabídka: třicet minut nezávazně projít zadání, zdarma.\n' +
        '6. Když zájem není: poděkovat a skončit. Podruhé nevolám.',
        CENA_PO_TELEFONU
      ])
    };
  }

  // ============================================================
  // E-MAIL, JEN TEPLÝ KONTAKT
  //
  // Sem se dostane jen ten, komu už můžu psát: klient s odvedenou
  // prací, ležící nabídkou, nebo člověk, který se ozval sám. Studený
  // kontakt se sem nedostane ani omylem, viz zámek v navrh().
  //
  // Proto tyhle texty nikoho nepředstavují. Adresát ví, kdo píše, a
  // představování by z toho udělalo hromadnou rozesílku.
  // ============================================================

  function email(k, v) {
    if (v === 'navazani') {
      return {
        predmet: velke(k.mojeSluzba) + ', doplnění',
        text: slozit([
          'Dobrý den,',
          'posílám krátké připomenutí k tomu, co jsem psal. Vím, že to ' +
            'zapadne snadno, tak jen jednou.',
          'Když je to aktuální, stačí odpovědět jedním řádkem a domluvíme ' +
            'třicet minut hovoru zdarma. Když ne, nic se neděje a víc už nepíšu.',
          PODPIS
        ])
      };
    }

    if (v === 'konkretni') {
      return {
        predmet: velke(k.mojeSluzba) + ', návrh dalšího kroku',
        text: slozit([
          'Dobrý den,',
          'navazuju na to, co jsme spolu řešili. Moje práce: ' +
            k.mojeSluzba + '.',
          POSTUP,
          'Když vám ten postup sedne, napište, kdy se vám hodí hovor. ' + HOVOR,
          PODPIS
        ])
      };
    }

    return {
      predmet: velke(k.mojeSluzba),
      text: slozit([
        'Dobrý den,',
        'ozývám se kvůli tomuhle: ' + k.mojeSluzba +
          '. Už jsme spolu byli v kontaktu, tak rovnou k věci.',
        ZADANI,
        'Kdyby to dávalo smysl, ozvěte se. ' + HOVOR,
        PODPIS
      ])
    };
  }

  var TVURCI = {
    formular: formular,
    linkedin: linkedin,
    telefon: telefon,
    email: email
  };

  // ============================================================
  // ROZHRANÍ
  // ============================================================

  function kopie(x) { return { id: x.id, jm: x.jm }; }

  /** Kanály, které smí tenhle kontakt dostat. Obrazovka se neptá, jestli
      je kontakt teplý, ptá se, co smí nabídnout, a odpověď dostane
      hotovou. */
  function kanaly(kontext) {
    var teply = !!(kontext && kontext.teply === true);
    return KANALY.filter(function (x) {
      return teply || STUDENE[x.id] === true;
    }).map(kopie);
  }

  /** Varianty jsou stejné pro všechny kanály, ale funkce bere kanál,
      protože obrazovka se nemá starat o to, jestli se to jednou
      rozejde. */
  function varianty(kanal) {
    return TVURCI[kanal] ? VARIANTY.map(kopie) : [];
  }

  /** Jeden návrh. Vrací { predmet, text }, čistý text bez značek.
      Předmět je prázdný řetězec tam, kde kanál žádný nemá.

      Vrací null, když kanál neexistuje nebo když kontext chybí, a taky
      tehdy, když by studený kontakt dostal e-mail. To poslední je
      druhý zámek k seznamu STUDENE: kdyby si někdo kanál vyžádal
      jménem a obešel tím kanaly(), narazí tady. */
  function navrh(kanal, kontext, varianta) {
    var tvurce = TVURCI[kanal];
    if (!tvurce) return null;
    var k = umyj(kontext);
    if (!k) return null;
    if (kanal === 'email' && !k.teply) return null;

    var v = VARIANTY.filter(function (x) { return x.id === varianta; })[0];
    var n = tvurce(k, v ? v.id : VARIANTY[0].id);
    return { predmet: n.predmet || '', text: n.text };
  }

  /** Všechny varianty jednoho kanálu najednou. Obrazovka je potřebuje
      naráz, aby uměla říct, jak jsou dlouhé, ještě než se na ně
      člověk přepne. */
  function navrhy(kanal, kontext) {
    var ven = [];
    VARIANTY.forEach(function (v) {
      var n = navrh(kanal, kontext, v.id);
      if (n) ven.push({ id: v.id, jm: v.jm, predmet: n.predmet, text: n.text });
    });
    return ven;
  }

  window.Etalon.sablony = {
    VARIANTY: VARIANTY.map(kopie),
    LINKEDIN_STROP: LINKEDIN_STROP,
    kanaly: kanaly,
    varianty: varianty,
    navrh: navrh,
    navrhy: navrhy
  };
})();
