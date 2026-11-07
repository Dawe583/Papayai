/* ============================================================
   Etalon, termínovník povinností, v liště Deadlines.

   Oddíl A z docs/08-cim-nahradit-cas.md. Ze všech prověřených nápadů
   je to jediná položka, která má naráz datum, dozorový orgán
   i fakturovatelný výstup. Proto je z ní obrazovka.

   Není to feed. Je to tabulka o sedmi řádcích, která se mění jednou
   za rok, takže tady není stahování ze sítě, filtrování ani hledání.
   Řádky drží data.js v terminovnik(), tenhle soubor je jen kreslí.

   Obrazovka odpovídá na jednu otázku: co z toho prodám. Proto je nahoře
   počet povinností, které už platí, a proto je v každém řádku poslední
   a nejtmavší věta ta o prodeji.

   Povinnost sama nikam nezazvoní. Appka hlídá jen tři věci, viz hori()
   v data.js, a povinnost mezi ně nepatří. Do notifikací se dostane
   jedinou cestou: plachta z ní udělá slib s termínem.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  // Pohyb a zvuk jsou volitelné vrstvy sestavení, obrazovka se o ně
  // nesmí opřít. Náhrady končí ve stejném stavu, jen okamžitě.
  var P = window.Etalon.pohyb || {
    lamely: function () {},
    zmena: function (el, t) { if (el) el.textContent = t; }
  };
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // Rám se skládá až za moduly, takže se hledá při každém použití.
  function A() { return window.Etalon.app; }

  function rekni(text) { var a = A(); if (a) a.rekni(text); }

  // ============================================================
  // NÁŘADÍ
  // ============================================================

  function p(el, klic) { return el.querySelector('[data-p="' + klic + '"]'); }

  function pis(el, klic, text) {
    var x = p(el, klic);
    if (x && x.textContent !== text) x.textContent = text;
    return x;
  }

  /** Zapíše obsah, jen když se opravdu změnil. Kresli() běží při každé
      změně dat a přepisování DOM naslepo by shodilo stisk pod prstem. */
  function slozeni(el, kod) {
    if (!el || el.dataset.slozeno === kod) return el;
    el.innerHTML = kod;
    el.dataset.slozeno = kod;
    return el;
  }

  /** Texty povinností jsou psané v kódu, ale slib z nich vzniká a čte se
      zpátky ze slibů, kam se dá psát rukou. Do značek nesmí nic syrového. */
  var esc = window.Etalon.esc;

  /** Texty povinností jsou psané jako pokračování věty ("kdo nasazuje
      chatboty"). Na panelu stojí samostatně, tak začínají velkým. */
  function velke(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

  // Vlastní kusy() odsud odešlo 21. srpna. Množné číslo drží D.kusy
  // v data.js a angličtina má dva tvary, ne tři (docs/21-slovnik.md).

  /* Prázdný stav tenhle modul nemá a nikdy mít nebude. Proč, stojí
     u funkce seznam() níž: terminovnik() vrací sedm řádků psaných v kódu,
     takže se seznam vyprázdnit nedá. Funkce prazdno(), která tu do dneška
     stála, se volala jedinkrát a z větve, na kterou se nedá dostat. */

  /** Co se má rozjet, až obrazovka dosedne, ne při každém překreslení.
      Rám kreslí a příchod obrazovky pouští hned za kreslením, takže se
      v kresli() o něm ještě neví. Fronta mikroúloh doběhne na konci téhož
      kroku, tedy už po příchodu a ještě před vykreslením snímku: třída
      příchodu v tu chvíli na ploše leží a nic mezitím neproblikne. */
  function priPrichodu(el, co) {
    if (!window.Promise) return;
    Promise.resolve().then(function () {
      var plocha = el.querySelector('.stage') || el;
      if (plocha.classList.contains('najezd')) co();
    });
  }

  /** Datum i s rokem, tedy Aug 2, 2026. Deadlines sahají přes čtyři roky,
      takže samotný den a měsíc by lhaly, a D.datumKratce() rok nepíše.
      Skládá se ze zkratky měsíce, ne z čísla: 8/2 a 2/8 znamená každé něco
      jiného podle toho, kdo se dívá (docs/21-slovnik.md, oddíl Formáty). */
  function datumRok(s) {
    var d = D.zDne(s);
    return D.MESICE_3[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
  }

  /** Za jak dlouho. Do dvou měsíců ve dnech, dál v měsících: "in 484 days"
      se nedá přečíst, "in 16 months" ano. */
  function lhuta(x) {
    if (x.plati) return 'in force';
    if (x.dnu < 60) return D.zbyva(x.kdy);
    return 'in ' + D.kusy(Math.round(x.dnu / 30.4), 'month');
  }

  // ============================================================
  // SLIB Z POVINNOSTI
  //
  // Slib je tvar, kterému appka rozumí: má termín, hlídá ho hori()
  // a odškrtává se v Slibech. Povinnost se do něj překlopí jednou větou.
  //
  // Věta se skládá jen z povinnosti, takže se dá napodruhé poznat.
  // Díky tomu appka ví, co už je slíbené, aniž by si k tomu vedla
  // vlastní tabulku a aniž by se sahalo na tvar dat.
  // ============================================================

  var STROP_SLIBU = 90;

  function bezTecky(s) { return String(s || '').trim().replace(/\.$/, ''); }

  function textSlibu(x) {
    var t = x.stav === 'daleko'
      ? 'Look at ' + x.co
      : 'Offer: ' + bezTecky(x.prodam);
    return t.slice(0, STROP_SLIBU).trim();
  }

  function slibKPovinnosti(x) {
    var t = textSlibu(x);
    return D.db.sliby.filter(function (s) {
      return !s.splneno && s.text === t;
    })[0] || null;
  }

  /** Zápis do dat jedinou povolenou cestou. Tvar záznamu sedí na osivo,
      jinak se rozbije export i migrace, ne jen tahle obrazovka. */
  function novySlib(text, termin) {
    return D.zmen(function (d) {
      var id = 's' + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
      d.sliby.push({ id: id, text: text, komu: null, termin: termin, splneno: false });
      return id;
    });
  }

  // ============================================================
  // SEZNAM
  // ============================================================

  /** Řádek povinnosti. Tři pruhy: název s kontrolkou, jeden potlačený
      řádek s termínem, adresátem a dozorem, a věta o prodeji. Termín
      a dozor jsou schválně v jednom odstavci: každý na vlastním řádku
      vypadá jako tabulka o sedmi sloupcích a řádek naroste o půl výšky.
      Věta o prodeji stojí poslední a má plnou tuš, protože kvůli ní
      se sem chodí. */
  /** Blízkost termínu jako štítek. Do 20. srpna to byla doutnavka před
      názvem, tedy kontrolka, a doktrína ji nahradila štítkem se slovem
      (docs/03-design.md, "Co se stalo se starými předměty"): tuš sama
      neřekne, jestli je to za týden nebo za čtyři roky, a barvu navíc
      nerozezná každý.

      Čtyři stupně a nic mezi tím. Co platí, je pozor; do sedmi dnů
      varování; do jedenatřiceti akcent; dál bez barvy. Meze jsou tytéž,
      podle kterých se dělí seznam (PREDELY níž), takže štítek nikdy
      neřekne něco jiného než nadpis nad ním. */
  function stitekBlizkosti(x) {
    if (x.plati) return { trida: 'pozor', text: 'In force' };
    if (x.dnu <= 7) return { trida: 'varovani', text: velke(lhuta(x)) };
    if (x.dnu <= 31) return { trida: 'akcent', text: velke(lhuta(x)) };
    return { trida: '', text: velke(lhuta(x)) };
  }

  /* ============================================================
     PŘEJEZD S VIDITELNÝMI ÚKONY (.q-svih, vzorník 101)

     Přejezd prstem po řádku tu byl od 2. září, ale byl NEVIDITELNÝ:
     P.prejezd v pohyb.js posune řádek doprava a pod ním se odkryje
     nápis z data-popis-prava. Kdo to gesto neznal, nedozvěděl se o něm,
     a na stole a z klávesnice nebylo dostupné vůbec.

     Rodina .q-svih ležela na to hotová v knihovna.css:4326 a nebyla ani
     na jedné obrazovce. Obal řádku odkryje dva OPRAVDOVÉ ovladače vpravo
     (64 bodů každý, dohromady 128, tedy přesně o co rodina řádek
     posouvá), takže se úkon dá provést i myší a i tabulátorem.

     DVĚ CHOVÁNÍ VEDLE SEBE A NEPEROU SE. Rodina obsluhuje tah DOLEVA
     (soucastky.js svih(): dx = Math.min(0, ...), takže tah doprava
     nechá nulu), P.prejezd obsluhuje tah DOPRAVA (funkce leva tady
     zadaná není, takže se levý tah odmítne dřív, než se čehokoli
     dotkne). Jedno gesto tedy odkrývá úkony, druhé rovnou slibuje,
     a ani jedno o tom druhém nemusí vědět.

     OBAL DOSTANOU JEN ŘÁDKY, KTERÉ ÚKON MAJÍ, tedy ty bez slibu. Na
     slíbené povinnosti není co dělat: slib se nemaže (mazání slibu
     v appce není a zavádět ho gestem, které se dá udělat omylem, by
     bylo to nejhorší místo, kde začít), takže by se odkryly dva
     ovladače, z nichž jeden nic nedělá. Je to táž podmínka, podle které
     se už dneska sází data-popis-prava.

     DRUHÝ ÚKON NENÍ Open, A JE TO ZÁMĚR. Na řádek se ťuká a plachta se
     otevře, takže tlačítko Open by bylo totéž podruhé. Pending vede
     jinam: na sliby, tedy tam, kam plachta ukazuje druhým tlačítkem.
     ============================================================ */
  function svihObal(vnitrek) {
    return '<div class="q-svih" data-svih>' +
      '<span class="q-svih-akce">' +
      '<button class="uspech" type="button" data-akce="slib">Promise</button>' +
      '<button class="tichy" type="button" data-akce="naSliby">Pending</button>' +
      '</span>' + vnitrek + '</div>';
  }

  /** Daleká povinnost je JEDEN ŘÁDEK, ne čtyři, a je to škrt textu, ne
      úspora místa. Data k ní znějí "Zatím nic, je to daleko. Neprodávej
      naléhavost, která není", takže tři potlačené pruhy pod jménem říkají
      totéž, co říká štítek vpravo: je to daleko. Zbývá jméno a lhůta.
      Změřeno na 402 bodech: řádek spadl ze 117 bodů na 44. */
  function radekDaleke(x) {
    var st = stitekBlizkosti(x);
    var slib = slibKPovinnosti(x);
    // data-id nese datum povinnosti, tedy touž hodnotu jako data-kdy:
    // je to klíč pro přejezd prstem (P.prejezd hledá .q-polozka[data-id])
    // a do 16. vlny ho daleký řádek neměl, takže se na něm gesto
    // nechytilo vůbec. Termínovník jiné id nemá, datum je mezi řádky
    // jedinečné.
    var kod = '<button class="q-polozka klik dalek dim' +
      (slib ? '' : ' q-svih-obsah') + '"' +
      ' data-akce="otevri" data-kdy="' + esc(x.kdy) + '"' +
      ' data-id="' + esc(x.kdy) + '"' +
      (slib ? '' : ' data-popis-prava="Remind"') + '>' +
      '<span class="telo"><span class="nazev">' + esc(x.co) + '</span></span>' +
      '<span class="akce"><span class="q-chip mala prijel' +
      (st.trida ? ' ' + st.trida : '') + '">' + esc(st.text) + '</span></span>' +
      '</button>';
    return slib ? kod : svihObal(kod);
  }

  /** Stav povinnosti je datový klíč z terminovnik() v data.js a zní
      'platí', 'blíží se' a 'daleko'. Klíč se nepřekládá (docs/21-slovnik.md,
      oddíl Klíče v datech), na displej proto smí jen přes tuhle mapu:
      ta je jediným místem celého modulu, které klíč čte, a říká mu tvar
      řádku, ne text. Záporný větví fallback počítá ze dnů pro případ,
      že by data přišla ze starší verze bez stavu. */
  var TVAR_STAVU = {
    'platí': { daleky: false },
    'blíží se': { daleky: false },
    'daleko': { daleky: true }
  };

  function jeDaleky(x) {
    var tvar = TVAR_STAVU[x.stav];
    return tvar ? tvar.daleky : x.dnu > 180;
  }

  function radekPovinnosti(x) {
    var daleko = jeDaleky(x);
    if (daleko) return radekDaleke(x);
    var slib = slibKPovinnosti(x);
    var st = stitekBlizkosti(x);
    // Podřádek nese datum a adresáta, nic víc. Do 21. srpna začínal
    // slovy "Platí od" a končil dozorem, tedy dvakrát tím, co je vidět
    // vedle: štítek vpravo říká "In force" a dozor stojí v boku. Zbylo
    // datum, které jinde není, a adresát, ze kterého se pozná, jestli se
    // to týká mě nebo klienta.
    var pod = datumRok(x.kdy) + ', ' + x.koho;
    // Řádek seznamu z knihovny (.q-polozka), ne vlastní .item: tělo je
    // sloupec tří pruhů, akce vpravo nese štítek blízkosti. Tlačítko,
    // protože se na řádek ťuká a plachta se otevírá i Enterem.
    // data-id je klíč pro přejezd prstem (P.prejezd v pohyb.js hledá
    // .q-polozka[data-id]) a zároveň pro FLIP. Nese touž hodnotu jako
    // data-kdy, tedy datum povinnosti: termínovník nemá jiné id, řádky
    // se počítají z POVINNOSTI a datum je mezi nimi jedinečné.
    // data-popis-prava je nápis vrstvy pod řádkem při přejezdu: zvednutí
    // povinnosti znamená slíbit ji, tedy jediná cesta, jak se dostane
    // do notifikací (viz souhrn(), pole slibeno). Už slíbená povinnost
    // nápis nemá, takže se na ní přejezd vůbec nechytí.
    var kod = '<button class="q-polozka klik' + (daleko ? ' dalek dim' : '') +
      (slib ? '' : ' q-svih-obsah') + '"' +
      ' data-akce="otevri" data-kdy="' + esc(x.kdy) + '"' +
      ' data-id="' + esc(x.kdy) + '"' +
      (slib ? '' : ' data-popis-prava="Promise"') + '>' +
      '<span class="telo">' +
      '<span class="nazev">' + esc(x.co) + '</span>' +
      '<span class="druhy">' + esc(pod) + '</span>' +
      // Rytá visačka před větou o prodeji, doslova značka modulu
      // Proposals: věta o prodeji JE nabídka a jedno znamení má
      // v appce znamenat jednu věc. U dalekého řádku ji ztlumí
      // zděděná tuš 2 z .dim.
      '<span class="prodam"><svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M12 3.5c-3.1 0-5.5 2.4-5.5 5.5 0 4 5.5 11.5 5.5 11.5s5.5-7.5 5.5-11.5c0-3.1-2.4-5.5-5.5-5.5z"/><circle cx="12" cy="9" r="1.8"/>' +
      '</svg> ' + esc(x.prodam) + '</span>' +
      (slib ? '<span class="druhy slibeno">Promised, ' + esc(D.zbyva(slib.termin)) + '</span>' : '') +
      '</span>' +
      // HÁČEK JAKO KRESLENÁ CESTA (motion.dev/docs/svg, Motion 12.23;
      // pathLength="1", kreslení v pohyb.css, značka podle etalon.css:
      // 3922). Zvednutá povinnost, tedy ta, na kterou už leží slib, měla
      // do 2. září jediné znamení: šedou větu "Promised, in 6 days"
      // třetím řádkem podřádku. Háček je stav vidět na první pohled
      // a kreslí se, ne prolne: 0,2 s na --snap. Třída done na .chk
      // je stav "zvednuto", ne "hotovo", což říká i viditelný text.
      //
      // STOJÍ UVNITŘ .akce, NE JAKO PŘÍMÝ POTOMEK ŘÁDKU, a je to
      // měřené rozhodnutí: knihovna.css:1333 má pravidlo
      // ".q-polozka:has(> .q-zatrzitko, > .q-radio, > .chk)
      // { padding-left: 16px }", které odsazuje řádek začínající
      // krabičkou. Jako přímý potomek by háček to odsazení zapnul
      // jen na zvednutých povinnostech, tedy dvě různé levé svislice
      // v jednom seznamu (16 proti 0). Uvnitř .akce se pravidlo
      // nechytí a řádek stojí na téže hraně jako jeho sousedé.
      '<span class="akce">' +
      (slib
        ? '<span class="chk done zvednuto" aria-hidden="true">' +
          '<i class="box"><svg class="hacek" viewBox="0 0 12 12" aria-hidden="true">' +
          '<path d="M2 6.5l2.8 2.8L10 3.5" pathLength="1"/></svg></i></span>'
        : '') +
      '<span class="q-chip mala prijel' +
      (st.trida ? ' ' + st.trida : '') + '">' + esc(st.text) + '</span></span>' +
      '</button>';
    // Obal jen tam, kde je co odkrýt: viz oddíl PŘEJEZD S VIDITELNÝMI
    // ÚKONY výš.
    return slib ? kod : svihObal(kod);
  }

  /** Předěly v seznamu. Do dneška šel seznam jedním chodem bez jediného
      předělu, takže tento týden a za rok vypadaly stejně.

      NEJSOU TO DOSLOVNÉ TÝDNY, A JE TO ZÁMĚR. Termínovník sahá přes čtyři
      roky, tedy přes dvě stě týdnů, a z nich by jich šest neslo řádek
      a zbytek by byl prázdný nadpis. Předěly jdou po tom, jak se člověk
      ptá: co platí, co je tenhle týden, co příští, co do měsíce, co letos
      a co potom. Blízko dneška je krok týden, dál se rozšiřuje, protože
      dál se stejně nerozhoduje.

      Meze jsou ve dnech od dneška a čtou se jako "do". Sedm je týden,
      čtrnáct druhý týden, jedenatřicet měsíc a 365 rok, tedy čísla
      kalendáře, ne stupnice mezer. */
  var PREDELY = [
    { doDnu: 0, nadpis: 'In force' },
    { doDnu: 7, nadpis: 'This week' },
    { doDnu: 14, nadpis: 'Next week' },
    { doDnu: 31, nadpis: 'Within a month' },
    { doDnu: 365, nadpis: 'This year' }
  ];
  var PREDEL_DAL = 'Later';

  function predel(x) {
    for (var i = 0; i < PREDELY.length; i++) {
      if (x.dnu <= PREDELY[i].doDnu) return PREDELY[i].nadpis;
    }
    return PREDEL_DAL;
  }

  /** Prázdný stav tady NENÍ, a je to vědomé smazání mrtvého kódu.
      terminovnik() v data.js mapuje POVINNOSTI, což je sedm řádků psaných
      v kódu, takže seznam nemůže být prázdný nikdy: nestahuje se ze sítě,
      nefiltruje se a nemaže se. Prázdný stav, na který se nedá dostat, je
      slib, který obrazovka nikdy nesplní, a zároveň text, který nikdo
      nikdy nepřečte a nikdo neopraví. Až povinnosti někdy přijdou zvenku,
      přijde s nimi i prázdno; do té doby by tu stálo jen proto, že to tak
      vypadá zodpovědně. */
  function seznam(vse) {
    var kod = '';
    var posledni = '';
    vse.forEach(function (x) {
      var nadpis = predel(x);
      if (nadpis !== posledni) {
        kod += '<div class="skupina">' + esc(nadpis) + '</div>';
        posledni = nadpis;
      }
      kod += radekPovinnosti(x);
    });
    return kod;
  }

  /** Dvě čtení k hlavnímu číslu, obě do boku. Po termínu je počet platných
      povinností BEZ slibu, tedy skutečný dluh: hlavní číslo říká, kolik
      jich platí, tohle říká, kolik z nich jsem ještě nezvedl. Tento týden
      je počet povinností s termínem do sedmi dnů, tedy to, co se má stihnout
      teď. */
  function souhrn(vse) {
    return {
      plati: vse.filter(function (x) { return x.plati; }).length,
      bezSlibu: vse.filter(function (x) {
        return x.plati && !slibKPovinnosti(x);
      }).length,
      tydenPocet: vse.filter(function (x) {
        return x.dnu > 0 && x.dnu <= 7;
      }).length,
      dalsi: vse.filter(function (x) { return !x.plati; })[0] || null,
      // Do boku, viz kresliDoPlochy. Slíbeno je počet povinností, ze
      // kterých už vznikl slib, tedy jediná cesta, jak se povinnost
      // dostane do notifikací. Daleko je zbytek termínovníku za obzorem
      // půl roku: jsou to řádky, které na desce stojí jednořádkově.
      slibeno: vse.filter(function (x) { return !!slibKPovinnosti(x); }).length,
      daleko: vse.filter(function (x) { return x.stav === 'daleko'; }).length
    };
  }

  /** Kdo dozoruje. Není to statistika pro statistiku: dozor je adresát
      kontroly a zároveň slovo, kterým se povinnost prodává ("tohle
      kontroluje ČTÚ"). Bez součtu se z termínovníku nedá poznat, jestli
      je za vším jeden úřad, nebo tři. */
  function dozory(vse) {
    var mapa = {};
    var poradi = [];
    vse.forEach(function (x) {
      if (!x.dozor) return;
      if (mapa[x.dozor] === undefined) { mapa[x.dozor] = 0; poradi.push(x.dozor); }
      mapa[x.dozor]++;
    });
    return poradi.sort(function (a, b) { return mapa[b] - mapa[a]; })
      .map(function (k) { return { jm: k, pocet: mapa[k] }; });
  }

  // ============================================================
  // PLACHTA
  // Celý text povinnosti se na řádek nevejde a na panel nepatří,
  // tak se vysune. Je to zároveň jediné místo, odkud vede cesta
  // z povinnosti do slibů.
  // ============================================================

  function pole(popisek, text, tridy) {
    return '<div class="pair mt3"><span class="lbl">' + esc(popisek) + '</span>' +
      '<div class="txt' + (tridy ? ' ' + tridy : '') + '">' + esc(text) + '</div></div>';
  }

  function otevri(kdy) {
    var a = A();
    if (!a) return;
    var x = D.terminovnik().filter(function (y) { return y.kdy === kdy; })[0];
    if (!x) return;

    var daleko = jeDaleky(x);
    var slib = slibKPovinnosti(x);
    // Nadpis plachty je štítek verzálkami, a do toho se název zákona
    // nevejde. Nese ho proto rytý titulek uvnitř, kde má šířku i velikost.
    var telo = a.plachta('Obligation',
      '<div class="title sm">' + esc(x.co) + '</div>' +
      pole('Deadline', datumRok(x.kdy) + ', ' + lhuta(x)) +
      pole('Who it applies to', velke(x.koho)) +
      (x.dozor ? pole('Supervisor', x.dozor) : '') +
      '<div class="rule bleed mt4"></div>' +
      pole('What I can sell', x.prodam, daleko ? 'muted' : '') +
      // Rozdělaný stav. Slib na totéž už leží v Slibech, tak se nenabízí
      // podruhé: druhý stejný řádek by byl jen šum.
      (slib
        ? '<div class="txt muted mt4">Promised, ' + esc(D.zbyva(slib.termin)) + '.</div>' +
          '<div class="center mt2"><button class="pill ghost" data-sliby>Open promises</button></div>'
        : '<div class="center mt4"><button class="pill ' + (daleko ? 'ghost' : 'solid') +
          '" data-slib>' + (daleko ? 'Remind me' : 'Promise') + '</button></div>'));
    if (!telo) return;

    var doSlibu = telo.querySelector('[data-slib]');
    if (doSlibu) doSlibu.addEventListener('click', function () { zeptejSeNaLhutu(x); });

    var naSliby = telo.querySelector('[data-sliby]');
    if (naSliby) naSliby.addEventListener('click', function () {
      Z.cvak('guma');
      a.zavriPlochu();
      a.jdi('sliby');
    });
  }

  /** Druhý krok, lhůta. Slib bez termínu neexistuje, tak se termín
      nevypisuje, ale vybírá. Zavřením výběru slib nevznikne. */
  function zeptejSeNaLhutu(x) {
    var a = A();
    if (!a) return;
    var lhuty = [
      { nadpis: 'Within a week', dnu: 7 },
      { nadpis: 'Within a month', dnu: 30 }
    ];
    // Týden před termínem dává smysl jen u povinnosti, která ještě
    // nezačala platit a je dost daleko na to, aby to nebylo dneska.
    if (x.dnu > 14) lhuty.push({ nadpis: 'A week before the deadline', dnu: x.dnu - 7 });

    // ČTVRTÁ MOŽNOST JE VLASTNÍ DEN, vlna 16. Tři pevné lhůty pokryjí
    // většinu případů, ale na povinnost, kterou chci zvednout
    // osmnáctého, odpověď neexistovala a datum se sem nedalo napsat
    // vůbec. Volba nemá termín, jen otevře plachtu s voličem
    // (.q-datum, vzorník 79), takže tenhle výběr o formátu data nic
    // vědět nemusí.
    var volby = lhuty.map(function (l) {
      var kdy = D.den(D.posun(D.dnes(), l.dnu));
      return { nadpis: l.nadpis, pod: D.datum(kdy), termin: kdy };
    });
    volby.push({ nadpis: 'Pick a day', pod: 'Type it or choose it in the calendar', termin: '' });

    a.vyber('By when', volby, function (volba) {
      if (!volba.termin) { otevriVolicDatumu(x); return; }
      novySlib(textSlibu(x), volba.termin);
      Z.cvak('cedule');
      rekni('Promised, ' + D.zbyva(volba.termin));
    });
  }

  /* ============================================================
     VOLIČ DNE (.q-datum + data-datum, vzorník 79)

     Slib z povinnosti měl do vlny 16 jedinou cestu k termínu: tři pevné
     lhůty ve výběru (za týden, za měsíc, týden před termínem). Na
     povinnost, kterou chci zvednout osmnáctého, odpověď neexistovala,
     a vypsat datum rukou tady nešlo vůbec.

     Rodina .q-datum ležela hotová v knihovna.css:4047 a nebyla ani na
     jedné obrazovce. Je to POLE PLUS KALENDÁŘ, ne jen kalendář: datum
     se dá napsat rychleji, než naklikat, a kalendář je tu pro kontrolu,
     ne pro povinnost. Panel, Escape, návrat zaostření a zápis vybraného
     dne do pole obsluhuje soucastky.js přes značku data-datum, šipky
     v mřížce data-putovni.

     MŘÍŽKU SI PLNÍ OBRAZOVKA, A OD VLNY 16 JE TO ROZHODNUTÍ, NE NÁLEZ.
     Nález to byl do vlny 16: soucastky.js mřížku .q-kalendar-mrizka
     neplnil vůbec a značka data-datum otevřela prázdný panel. Od téhle
     vlny ji rodina plní sama (mesicniMrizka v soucastky.js), ale kreslí
     HOLÝ MĚSÍC: umí dnešek, vybraný den a dny mimo měsíc, neumí vypnout
     ROZSAH. Tady se vypíná celá minulost, protože slib s termínem ve
     včerejšku není slib, je to překlep, a to je vlastní data mřížky,
     ne kresba.

     Rodina s tím počítá: kreslí jen do PRÁZDNÉ mřížky, takže naplněnou
     nechá být a nesahá ani na krok měsíce a na výběr dne. Drží to
     pořadí: plachta se složí a prekresli() níž doplní dny ještě
     v témž synchronním kroku, kdežto nářadí navěšuje MutationObserver,
     tedy až v mikroúkolu za ním. NAMĚŘENO na sestavené appce
     (Playwright, 402 na 874, povinnost -> Promise -> Pick a day):
     v mřížce 31 buněk, ne 42 od nářadí; vypnuté 2, tedy 1. a 2. září
     proti dnešku 3. září; krok měsíce udělal ze září říjen jednou, ne
     dvakrát; ťuknutí do dne zapsalo do pole "Oct 1, 2026".

     Kdyby rodina uměla značku typu data-datum-od, tahle mřížka by
     odešla. Do soucastky.js tahle dráha nepíše, tak je to nahlášené
     brankaři jako návrh, ne jako vada.

     Formát pole je "Sep 4, 2026", tedy tentýž, jaký do něj po výběru
     dne zapisuje soucastky.js, a tentýž, jaký píše datumRok() o kus
     výš. Zkratka měsíce, ne číslo: 8/2 a 2/8 znamená každé něco jiného
     podle toho, kdo se dívá (docs/21-slovnik.md, oddíl Formáty).
     ============================================================ */

  /** Mřížka jednoho měsíce. Týden začíná pondělkem, tak jako všude
      jinde v appce (D.pondeli). Dny před dneškem jsou vypnuté: slib
      s termínem ve včerejšku není slib, je to překlep. */
  function mrizkaMesice(m, vybrano) {
    var prvni = new Date(m.getFullYear(), m.getMonth(), 1);
    // getDay vrací neděli jako nulu, appka počítá týden od pondělí.
    var posun = (prvni.getDay() + 6) % 7;
    var dnu = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    var dnesek = D.den(D.dnes());
    var kod = '';
    var i;
    for (i = 0; i < posun; i++) kod += '<span class="q-den mimo" aria-hidden="true"></span>';
    for (i = 1; i <= dnu; i++) {
      var d = new Date(m.getFullYear(), m.getMonth(), i);
      var iso = D.den(d);
      kod += '<button type="button" class="q-den' +
        (iso === dnesek ? ' dnes' : '') + '"' +
        (iso < dnesek ? ' disabled' : '') +
        (iso === vybrano ? ' aria-selected="true"' : '') +
        '>' + i + '</button>';
    }
    return kod;
  }

  /** Text pole zpátky na ISO. Vrací prázdno, když se to přečíst nedá:
      slib s vymyšleným termínem je horší než odmítnutí. */
  function zTextuDatum(text) {
    var kus = String(text || '').replace(',', ' ').split(/\s+/).filter(function (x) { return x; });
    if (kus.length < 3) return '';
    var mesic = D.MESICE_3.indexOf(kus[0]);
    if (mesic < 0) return '';
    var den = Number(kus[1]);
    var rok = Number(kus[2]);
    if (!isFinite(den) || !isFinite(rok) || den < 1 || den > 31) return '';
    var d = new Date(rok, mesic, den);
    if (d.getMonth() !== mesic || d.getDate() !== den) return '';
    return D.den(d);
  }

  function textDatum(iso) {
    var d = D.zDne(iso);
    return D.MESICE_3[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
  }

  /** Plachta s voličem dne. Termín se předvyplní tím, co dává smysl:
      dnem povinnosti, když je v budoucnu, jinak dneškem. */
  function otevriVolicDatumu(x) {
    var a = A();
    if (!a) return;
    var dnesek = D.den(D.dnes());
    var start = x.kdy > dnesek ? x.kdy : dnesek;
    var mesic = new Date(D.zDne(start).getFullYear(), D.zDne(start).getMonth(), 1);
    var vybrano = start;

    var telo = a.plachta('By when',
      '<div class="txt mt3">' + esc(x.co) + '</div>' +
      '<div class="q-datum mt3" data-datum>' +
        '<div class="q-pole" style="flex: 1">' +
          '<input class="q-pole-vstup" data-pole="datum" value="' + esc(textDatum(start)) +
          '" aria-label="Promise due date"></div>' +
        '<button class="q-btn obrys" type="button" aria-haspopup="dialog" aria-expanded="false"' +
        ' aria-label="Pick a date" data-napoveda="Pick a date from the calendar">' +
          '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">' +
          '<rect x="4" y="5.5" width="16" height="14.5" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/></svg></button>' +
        '<div class="q-datum-plocha" role="dialog" aria-label="Pick a date" hidden>' +
          '<div class="q-kalendar" data-kalendar>' +
            '<div class="q-kalendar-hlava">' +
              '<button class="q-btn holy mala" type="button" aria-label="Previous month" data-kalendar-krok="-1">\u2039</button>' +
              '<span class="mesic"></span>' +
              '<button class="q-btn holy mala" type="button" aria-label="Next month" data-kalendar-krok="1">\u203a</button>' +
            '</div>' +
            '<div class="q-kalendar-tyden"><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span><span>Su</span></div>' +
            '<div class="q-kalendar-mrizka" data-putovni="obe" data-putovni-prvek=".q-den"></div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="q-pole-napoveda mt1" data-pole-chyba hidden>Use a date like Sep 4, 2026.</div>' +
      '<div class="center mt4"><button class="pill solid" data-potvrd>Promise</button></div>');
    if (!telo) return;

    var vstup = telo.querySelector('[data-pole="datum"]');
    var mrizka = telo.querySelector('.q-kalendar-mrizka');
    var nadpis = telo.querySelector('.q-kalendar-hlava .mesic');
    var chyba = telo.querySelector('[data-pole-chyba]');

    /* Nadpis nese CELÉ jméno měsíce a rok, protože z něj soucastky.js
       čte měsíc při výběru dne (bere první slovo a překládá si ho přes
       vlastní tabulku celých jmen). Kratší zápis by mu tam rozbil
       zápis do pole. */
    function prekresli() {
      if (nadpis) nadpis.textContent = D.MESICE[mesic.getMonth()] + ' ' + mesic.getFullYear();
      if (!mrizka) return;
      mrizka.innerHTML = mrizkaMesice(mesic, vybrano);
      // Nové buňky nemají krok Tabu rozdělený, nářadí to srovná.
      var S = window.Etalon.soucastky;
      if (S && S.srovnejSkupiny) S.srovnejSkupiny(mrizka);
    }

    telo.addEventListener('click', function (e) {
      var krok = e.target.closest ? e.target.closest('[data-kalendar-krok]') : null;
      if (krok) {
        mesic = new Date(mesic.getFullYear(), mesic.getMonth() + Number(krok.dataset.kalendarKrok), 1);
        prekresli();
        return;
      }
      var den = e.target.closest ? e.target.closest('.q-den') : null;
      if (den && !den.disabled && mrizka && mrizka.contains(den)) {
        // Pole zapisuje soucastky.js, tady se drží jen vybraný den, aby
        // ho přepnutí měsíce a zpětné otevření panelu neztratilo.
        vybrano = D.den(new Date(mesic.getFullYear(), mesic.getMonth(), Number(den.textContent)));
        prekresli();
      }
    });

    var potvrd = telo.querySelector('[data-potvrd]');
    if (potvrd) potvrd.addEventListener('click', function () {
      var iso = zTextuDatum(vstup ? vstup.value : '');
      // Chyba stojí vedle pole, větou a v činném rodě, ne v alertu.
      if (!iso || iso < D.den(D.dnes())) {
        if (chyba) {
          chyba.hidden = false;
          chyba.textContent = !iso
            ? 'Use a date like ' + textDatum(D.den(D.dnes())) + '.'
            : 'Pick a day that has not passed yet.';
        }
        if (vstup) { vstup.setAttribute('aria-invalid', 'true'); vstup.focus(); }
        // Pohyb je volitelná vrstva sestavení, náhrada v hlavičce ho
        // nezná; bez něj se prostě jen ukáže věta u pole.
        if (typeof P.zamitni === 'function') P.zamitni(potvrd);
        return;
      }
      a.zavriPlochu();
      novySlib(textSlibu(x), iso);
      Z.cvak('cedule');
      rekni('Promised, ' + D.zbyva(iso));
    });

    prekresli();
  }

  // ============================================================
  // DATED DEADLINES, Liquid Glass rebuild
  //
  // The obligations table above is duties; this section is every dated
  // deadline in one list: invoice dues through D.udalostiVse(), task
  // deadlines and contract endings through Etalon.kalendarPlus, my own
  // tax and insurance dates through D.mojeTerminy(). Same sources as
  // the calendar agenda in 65-kalendar.js, read live, never stored
  // twice. Range chips narrow to overdue, today or upcoming without
  // opening the grid. A task is created here and checked off here;
  // anything deeper lives behind data-go on its owning screen.
  // ============================================================

  var dlRozsah = 'vse';

  var DL_SKUPINY = [
    ['poSplatnosti', 'Overdue'],
    ['dnes', 'Today'],
    ['dalsi', 'Next 7 days'],
    ['pozdeji', 'Later'],
    ['bezData', 'Without date']
  ];

  // Druh terminu slovem, ne tvarem. Značka rozlišuje čtyři druhy
  // tvarem (prstenec, široká cára, úzká cára, trojuhelník) a oko
  // z toho tvaru čte, čtecí obrazovka ne: značka je kresba, ne
  // text. HIG, accessibility#Vision, říká přesně to, nabídnout vedle
  // barvy i jiný znak. Věty jsou stejné, jaké drží legenda druhů v
  // 65-kalendar.js, jen jich tu je čtyř, protože jiné druhy do
  // tohoto seznamu nepadají. Text je anglický, protože anglické je
  // celé UI.
  var DL_DRUK = {
    'faktura': 'payment due on an invoice',
    'ukol': 'day a task is due',
    'smlouva': 'day a contract runs out',
    'moje': 'my own tax or insurance date'
  };

  function dlSkupinaDne(den, dnes) {
    if (den < dnes) return 'poSplatnosti';
    if (den === dnes) return 'dnes';
    var tyden = D.den(D.posun(D.zDne(dnes), 7));
    if (den <= tyden) return 'dalsi';
    return 'pozdeji';
  }

  /** Dated deadlines from shared readers only. Invoices ride the
      udalostiVse() shape (den, druh, nadpis, pod, kam, id), tasks and
      contracts ride kalendarPlus, my own dates ride mojeTerminy. */
  function dlDated() {
    var ven = [];
    try {
      ven = ven.concat((D.udalostiVse() || []).filter(function (u) {
        return u && u.druh === 'faktura';
      }));
    } catch (e) {}
    var plus = window.Etalon.kalendarPlus;
    if (plus) {
      if (typeof plus.ukolyUdalosti === 'function') {
        try { ven = ven.concat(plus.ukolyUdalosti()); } catch (e) {}
      }
      if (typeof plus.smlouvyUdalosti === 'function') {
        try { ven = ven.concat(plus.smlouvyUdalosti()); } catch (e) {}
      }
    }
    if (typeof D.mojeTerminy === 'function') {
      try { ven = ven.concat(D.mojeTerminy(365)); } catch (e) {}
    }
    return ven.sort(function (a, b) {
      return a.den < b.den ? -1 : (a.den > b.den ? 1 : 0);
    });
  }

  /** Dateless tasks close the list, same as in the calendar agenda.
      Read through Etalon.ukoly, the same door as everywhere else. */
  function dlBezData() {
    return ukSeznam().filter(function (u) { return u && !u.deadline; })
      .map(function (u) {
        return {
          den: '', druh: 'ukol',
          nadpis: String(u.text || '').slice(0, 80),
          pod: 'Priority ' + u.priorita,
          kam: 'provoz', id: u.id
        };
      });
  }

  /** One dated row. Plain kinds are a single button to their owner.
      Tasks carry their own switches, so they are a div: a button
      inside a button is invalid markup. Contracts open in Operations,
      where they live: the terminy link they arrive with would only
      redraw this same screen. */
  function radekDated(u) {
    // Popisek neopisuje tvar, ale říká, co ten tvar v datech
    // znamená. Cizí druh, kdyby přišel, zůstane holé slovo
    // deadline, nikoli český klíč.
    var znacka = '<span class="tm-znacka"><i class="tm-tecka t-' +
      esc(u.druh) + '" role="img" aria-label="' +
      esc(DL_DRUK[u.druh] || 'deadline') + '"></i></span>';
    var bok = u.den
      ? '<span class="tm-bok"><span class="neu-chip">' + esc(D.datumKratce(u.den)) +
        '</span><span class="neu-chip">' + esc(D.zbyva(u.den)) + '</span></span>'
      : '<span class="tm-bok"><span class="neu-chip">no date</span></span>';
    var telo = '<span class="tm-telo"><span class="tm-nazev">' + esc(u.nadpis) +
      '</span><span class="tm-pod">' + esc(u.pod || '') + '</span></span>';
    if (u.druh === 'ukol') {
      return '<div class="tm-radek">' + znacka + telo + bok +
        '<button class="tm-ukon" type="button" data-go="provoz"' +
        ' data-id="' + esc(u.id) + '">Open</button>' +
        '<button class="tm-ukon" type="button" data-akce="splnUkol"' +
        ' data-id="' + esc(u.id) + '">Done</button></div>';
    }
    var kam = u.druh === 'smlouva' ? 'provoz' : u.kam;
    return '<button type="button" class="tm-radek" data-go="' +
      esc(kam) + '" data-id="' + esc(u.id) + '">' + znacka + telo + bok + '</button>';
  }

  function kresliDated(el) {
    var host = p(el, 'dlSeznam');
    if (!host) return;
    var dnes = D.den(D.dnes());
    var kos = {};
    dlDated().forEach(function (u) {
      var g = dlSkupinaDne(u.den, dnes);
      (kos[g] = kos[g] || []).push(u);
    });
    if (dlRozsah === 'vse') {
      dlBezData().forEach(function (u) {
        (kos.bezData = kos.bezData || []).push(u);
      });
    }
    var kod = '';
    DL_SKUPINY.forEach(function (par) {
      if (dlRozsah !== 'vse' && par[0] !== dlRozsah) return;
      var l = kos[par[0]] || [];
      if (!l.length) return;
      kod += '<div class="tm-skupina">' + esc(par[1]) + '</div>' +
        l.map(radekDated).join('');
    });
    if (!kod) {
      kod = '<div class="neu-card-well"><b>Nothing here</b>' +
        '<span>Widen the range to see more.</span></div>';
    }
    slozeni(host, kod);
    var prepinac = p(el, 'dlRozsah');
    if (prepinac) {
      [].forEach.call(prepinac.querySelectorAll('[data-akce="dlRozsah"]'), function (b) {
        b.setAttribute('aria-pressed', b.dataset.rozsah === dlRozsah ? 'true' : 'false');
      });
    }
  }

  /** New task from Deadlines in two steps: what, then priority. No
      date is asked: a duty table files work first and dates it later,
      and dateless tasks stand in their own group at the end, not in
      a made up day. Writing goes through ukPridej below. */
  function zeptejSeNaUkolDl() {
    var a = A();
    if (!a) return;
    a.dialog('Task', 'What needs doing', function (text) {
      var t = String(text || '').trim().slice(0, 200);
      if (!t) { rekni('A task needs a name'); return; }
      a.vyber('Priority', [
        { nadpis: 'Today', pod: 'do it first', pr: 1 },
        { nadpis: 'This week', pod: 'do it soon', pr: 2 },
        { nadpis: 'Someday', pod: 'no rush', pr: 3 }
      ], function (v) {
        ukPridej(t, (v && v.pr) || 2, '', {});
        Z.cvak('cedule');
        rekni('Task added');
      });
    });
  }

  // ============================================================
  // OBRAZOVKA
  // ============================================================

  O.terminy = {

    sestav: function (el) {
      // Bez vlastního cvaknutí. Plachta se ozve mechanikou sama a dvě
      // ozvěny po jednom doteku znějí jako porucha.
      el.addEventListener('click', function (e) {
        // Dated range chips and task switches belong to the dated
        // section below; they stand outside rows, so closest finds
        // them first and the row never opens behind them.
        var t = e.target.closest('[data-akce="dlRozsah"], [data-akce="novyUkol"], [data-akce="splnUkol"]');
        if (t) {
          if (t.dataset.akce === 'dlRozsah') {
            dlRozsah = t.dataset.rozsah || 'vse';
            Z.cvak('tik');
            kresliDated(el);
          } else if (t.dataset.akce === 'novyUkol') {
            zeptejSeNaUkolDl();
          } else {
            ukSpln(t.dataset.id);
            Z.cvak('kov');
            kresliDated(el);
          }
          return;
        }
        // ÚKONY ODKRYTÉ SVIHEM MAJÍ PŘEDNOST PŘED ŘÁDKEM, vlna 16.
        // Leží pod ním, takže ťuknutí do nich nesmí zároveň otevřít
        // plachtu; closest je najde první a otevri se pak nevolá.
        var u = e.target.closest('[data-akce="slib"], [data-akce="naSliby"]');
        if (u) {
          var obal = u.closest('.q-svih');
          var radek = obal ? obal.querySelector('.q-polozka[data-kdy]') : null;
          var y = radek
            ? D.terminovnik().filter(function (z) { return z.kdy === radek.dataset.kdy; })[0]
            : null;
          if (u.dataset.akce === 'slib') {
            if (y) zeptejSeNaLhutu(y);
          } else {
            var a = A();
            Z.cvak('guma');
            if (a) a.jdi('sliby');
          }
          return;
        }
        var r = e.target.closest('[data-akce="otevri"]');
        if (r) otevri(r.dataset.kdy);
      });

      /* PŘEJEZD PRSTEM PO ŘÁDKU (motion.dev/docs/react-drag, Motion
         12.23; P.prejezd v pohyb.js). Doprava zvedne povinnost, tedy
         otevře výběr lhůty a založí slib; je to táž cesta, jaká vede
         z plachty tlačítkem Promise, jen bez dvou ťuknutí. Doleva se
         nedělá nic: povinnost se smazat nedá, je to zákon, ne řádek.
         Nápis vrstvy nese data-popis-prava na řádku (radekPovinnosti),
         takže se na už slíbené povinnosti gesto nechytí vůbec.
         Navěšuje se jednou při sestavení: P.prejezd sedí na seznamu
         a deleguje na řádky, takže mu překreslení nevadí. */
      var hostSeznam = p(el, 'seznam');
      if (hostSeznam && typeof P.prejezd === 'function') {
        P.prejezd(hostSeznam, {
          prava: function (id) {
            var x = D.terminovnik().filter(function (y) { return y.kdy === id; })[0];
            if (x && !slibKPovinnosti(x)) zeptejSeNaLhutu(x);
          }
        });
      }
    },

    kresli: function (el) {
      kresliDoPlochy(el);
      // Dated deadlines stand on the Deadlines screen only: Radar
      // borrows kresliDoPlochy above for its own surface and must not
      // inherit a planning section with it.
      kresliDated(el);
      // Povinnosti dosednou po řádcích, ale jen při vstupu na obrazovku.
      // Při aktualizaci se přepíše jen to, co se změnilo, a seznam se
      // pod rukama nerozsype.
      priPrichodu(el, function () { P.lamely(p(el, 'seznam')); });
    }
  };

  /** Vykreslení termínovníku do libovolné plochy, která nese jeho sloty.

      PROČ TO NENÍ ROVNOU V kresli(). Podle mapy sloučení (docs/16-backlog.md,
      položka 12) Radar pohlcuje Deadlines: je to druhá poloha jeho voliče,
      tedy táž tabulka na jiné desce. Kreslení proto stojí zvlášť a Radar si
      ho zavolá na svoji plochu; kdyby si Radar kreslil povinnosti sám,
      existovaly by dvě kopie téhož a rozešly by se při první opravě.

      Sloty se jménem shodují na obou obrazovkách, takže tahle funkce
      o tom, kde stojí, vědět nemusí. Radar si kvůli tomu přejmenoval svoje
      dva sloty na pocetNalezu a nalezy: jméno seznam a pocet patří tomu,
      kdo je sdílí, ne tomu, kdo je má první. */
  function kresliDoPlochy(el) {
    var vse = D.terminovnik();
    var s = souhrn(vse);

    // Hlavní číslo je počet povinností, které už platí, protože z nich
    // plyne práce teď. Ostatní jsou kalendář, ne úkol. Změněný kus
    // dosedne jako číslice na vodoměru, nezměněné číslo se nehne.
    var poc = p(el, 'pocet');
    if (poc) P.zmena(poc, String(s.plati));
    pis(el, 'popis', s.plati
      ? (s.plati === 1 ? 'obligation in force' : 'obligations in force')
      : 'nothing in force yet');

    // Dvě čtení k tomu číslu a předpověď, všechno do boku. Hlavička drží
    // jednu otázku, ne dvě.
    var bez = p(el, 'bezSlibu');
    if (bez) P.zmena(bez, String(s.bezSlibu));
    var tyden = p(el, 'tydenPocet');
    if (tyden) P.zmena(tyden, String(s.tydenPocet));
    pis(el, 'dalsi', s.dalsi ? 'Next one ' + lhuta(s.dalsi) + '.' : 'Nothing further.');

    // Druhý bok: co je z povinností zvednuté. Slib je jediná cesta, jak
    // se povinnost dostane do notifikací, takže tohle je jediné číslo
    // na obrazovce, které měří vlastní práci, ne kalendář.
    var slibeno = p(el, 'dlSlibeno');
    if (slibeno) P.zmena(slibeno, String(s.slibeno));
    var vzdal = p(el, 'dlDaleko');
    if (vzdal) P.zmena(vzdal, String(s.daleko));

    // Třetí bok: dozorové orgány. Slot nemusí existovat, protože tuhle
    // funkci volá i Radar na svoji desku, a ta bok nemá.
    /* DOZOR JAKO LEGENDA S PRUHY (bklit legend.tsx, legend-progress.tsx,
       @bklitui/ui 0.0.0; K.legenda v preview/kresba.js, volby tvar
       'svisle', pruhy a procenta).

       Dva řádky "ČTÚ 3" a "ČOI 1" jsou dvě čísla a poměr mezi nimi si
       musí čtenář spočítat sám. Legenda ho nakreslí: pod jménem leží
       pruh se scaleX podílu proti nejsilnějšímu úřadu a vedle procento.
       Pruh se kreslí transformem, ne šířkou (vkus P2).

       Bez kresba.js zůstanou dva řádky, tedy dnešní podoba. */
    var dz = dozory(vse);
    var host = p(el, 'dlDozor');
    var K = window.Etalon.kresba;
    if (host) {
      var klic = dz.map(function (x) { return x.jm + ':' + x.pocet; }).join('|');
      if (host.dataset.dozor !== klic) {
        host.dataset.dozor = klic;
        delete host.dataset.slozeno;
        host.textContent = '';
        var nejvic = dz.reduce(function (a, x) { return Math.max(a, x.pocet); }, 0);
        if (K && K.legenda && dz.length) {
          host.appendChild(K.legenda(dz.map(function (x, i) {
            return {
              jmeno: x.jm, hodnota: String(x.pocet), index: i,
              trida: 'd' + (i % 4),
              podil: nejvic ? x.pocet / nejvic : 0
            };
          }), { tvar: 'svisle', pruhy: true, procenta: true }));
        } else {
          host.innerHTML = dz.map(function (x) {
            return '<div class="row"><span class="k">' + esc(x.jm) + '</span>' +
              '<span class="v tab">' + x.pocet + '</span></div>';
          }).join('');
        }
      }
    }

    slozeni(p(el, 'seznam'), seznam(vse));
  }

  // Termínovník pro Radar, tedy pro druhou polohu jeho voliče. Vystavuje
  // se jen to, co se odjinud opravdu volá: kreslení a otevření plachty.
  window.Etalon.terminovnik = { kresli: kresliDoPlochy, otevri: otevri };

  // ============================================================
  // UKOLY, BUSINESS vlna 13
  //
  // Todo s prioritou a deadlinem. Slib je zavazek vuci cloveku a ma
  // vlastni tabulku, ukol je prace pro me a ma tuhle. Priorita je
  // 1 az 3 (dnes, tyden, nekdy), deadline datum. Jen cteni z D.db
  // a zapisy pres D.zmen(), kolekce ukoly je lokalni.
  // ============================================================

  function ukNoveId() {
    return 'u' + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
  }

  /** Zalozeni ukolu. Ctvrty argument je vazba, tedy { zakazka, klient }.
      Platnost id neresi tenhle soubor, ale D.vazbaUkolu() (data.js,
      mezera M15): db lezi tam a druhy usudek nad tymiz daty by se
      s tim prvnim drive nebo pozdeji rozesel. Neexistujici id se timhle
      zpusobem ulozi jako null, protoze odkaz nikam je horsi nez zadny
      odkaz. Vazba dosla do dat vlnou 16 a nahradila hadani zakazky
      z textu ukolu v 78-ukony.js. */
  function ukPridej(text, priorita, deadline, vazba) {
    var t = String(text || '').trim().slice(0, 200);
    if (!t) return null;
    var pr = Math.round(Number(priorita));
    if (!isFinite(pr) || pr < 1 || pr > 3) pr = 2;
    var v = D.vazbaUkolu(vazba);
    var z = {
      id: ukNoveId(), text: t, priorita: pr,
      deadline: (/^\d{4}-\d{2}-\d{2}$/.test(deadline || '')) ? deadline : '',
      zakazka: v.zakazka, klient: v.klient,
      hotovo: false, kdo: (D.ja ? D.ja() : '')
    };
    D.zmen(function (d) { (d.ukoly = d.ukoly || []).unshift(z); });
    return z.id;
  }
  function ukUprav(id, text, priorita, deadline, vazba) {
    var t = String(text || '').trim().slice(0, 200);
    if (!id || !t) return null;
    var existujici = (D.db.ukoly || []).filter(function (u) {
      return u && u.id === id;
    })[0];
    if (!existujici) return null;

    var pr = Math.round(Number(priorita));
    if (!isFinite(pr) || pr < 1 || pr > 3) pr = 2;
    var termin = (/^\d{4}-\d{2}-\d{2}$/.test(deadline || '')) ? deadline : '';
    var upravVazbu = arguments.length >= 5;
    var v = upravVazbu ? D.vazbaUkolu(vazba) : null;
    var zmeneno = false;
    D.zmen(function (d) {
      var u = (d.ukoly || []).filter(function (z) { return z && z.id === id; })[0];
      if (!u) return;
      u.text = t;
      u.priorita = pr;
      u.deadline = termin;
      if (upravVazbu) {
        u.zakazka = v.zakazka;
        u.klient = v.klient;
      }
      zmeneno = true;
    });
    return zmeneno ? id : null;
  }


  function ukSpln(id) {
    D.zmen(function (d) {
      (d.ukoly || []).forEach(function (u) {
        if (u && u.id === id) u.hotovo = !u.hotovo;
      });
    });
  }

  function ukSmaz(id) {
    if (!id) return false;
    var bylo = false;
    D.zmen(function (d) {
      var pred = (d.ukoly || []).length;
      d.ukoly = (d.ukoly || []).filter(function (u) { return u && u.id !== id; });
      bylo = d.ukoly.length < pred;
    });
    return bylo;
  }

  /** Zive ukoly serazene: nejdriv priorita, pak deadline. Hotove se
      nevraceji, ty patri do archivu, ne na stul. */
  function ukSeznam() {
    return (D.db.ukoly || []).filter(function (u) { return u && !u.hotovo; })
      .sort(function (a, b) {
        if (a.priorita !== b.priorita) return a.priorita - b.priorita;
        var x = a.deadline || '9999';
        var y = b.deadline || '9999';
        return x < y ? -1 : (x > y ? 1 : 0);
      });
  }

  /** Ukoly na dnes: deadline dnes nebo proslé, plus priorita 1.
      Tohle cislo patri do KPI stripu na Home. */
  function ukDnes() {
    var dnes = D.den(D.dnes());
    return ukSeznam().filter(function (u) {
      return u.priorita === 1 || (u.deadline && u.deadline <= dnes);
    });
  }

  window.Etalon.ukoly = {
    seznam: ukSeznam,
    dnes: ukDnes,
    pridej: ukPridej,
    uprav: ukUprav,
    spln: ukSpln,
    smaz: ukSmaz
  };
})();
