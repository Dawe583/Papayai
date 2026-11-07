/* ============================================================
   Etalon, Outreach, tedy návrhy prvního oslovení.

   Rozhraní je v docs/12-smlouva-radar-outreach.md, právní rámec
   v docs/09-agent.md, oddíl Cold e-mail: nikdy.

   Nic se tady nepočítá a nic se tady nepíše. kontextOsloveni() je
   v data.js, texty skládá sablony.js, tenhle soubor je jen kreslí.
   Stejný vzor jako 60-vyhled.js: když se změní pravidlo, mění se
   v datech nebo v šabloně, ne tady.

   Tři věci, na kterých obrazovka stojí:

   1. Studený kontakt nedostane e-mail. Nevyžádané obchodní sdělení
      e-mailem je podle zákona 480/2004 Sb. protiprávní i vůči firmě,
      pokuta jde do 10 000 000 Kč a důkazní břemeno nese odesílatel.
      Nerozhoduje o tom tenhle soubor: řadu kanálů dodá sablony.js
      a ta e-mail studenému kontaktu nevydá. Obrazovka jen vykreslí,
      co dostala, a pod řadu připíše, proč tam jeden kanál chybí.
   2. Appka nikdy nic neodesílá. Jediné tlačítko je
      Zkopírovat, a co se s textem stane dál, je věc člověka.
      Ven z appky tím pádem nevede žádná cesta, ne jen že se po ní
      nechodí.
   3. Bez protějšku je to rozcestí, ne chyba. Obrazovka se dá otevřít
      i z rejstříku, kde nikdo nic nevybral, a tehdy nabídne, komu by
      se dalo psát.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  // Šablony jsou nářadí téhle obrazovky, ne volitelná vrstva jako pohyb
  // a zvuk. Build je skládá před moduly, takže tady už jsou. Kdyby
  // nebyly, obrazovka se má rozbít nahlas: prázdný Outreach by tvrdil,
  // že není komu psát, a to by byla nepravda.
  var S = window.Etalon.sablony;
  var O = window.Etalon.obrazovky;

  // Pohyb a zvuk jsou volitelné vrstvy sestavení, obrazovka se o ně nesmí opřít.
  // Bez nich má obrazovka fungovat celá, jen tiše a bez dojezdu. Náhrady
  // proto končí ve stejném stavu jako pohyb, jen okamžitě.
  var P = window.Etalon.pohyb || {
    lamely: function () {},
    zamitni: function () {},
    bezPohybu: function () { return true; }
  };
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // Rám se skládá až za moduly, takže se hledá při každém použití.
  function A() { return window.Etalon.app || null; }
  function rekni(text) { var a = A(); if (a) a.rekni(text); }

  // Kolik protějšků se nabídne, když se obrazovka otevře naprázdno.
  // Je to rozcestí, ne kartotéka: kdo hledá konkrétní firmu, jde do
  // Clients nebo na Radar, kde je na to celá obrazovka.
  var STROP = 6;

  // ============================================================
  // NÁŘADÍ
  // ============================================================

  function q(el, klic) { return el ? el.querySelector('[data-p="' + klic + '"]') : null; }

  /** Zápis textu jen tehdy, když se opravdu liší. Kresli běží při každé
      změně dat a zbytečný zápis by shodil výběr textu pod prstem. */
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

  /** Zapíše obsah, jen když se opravdu změnil. Přepis naslepo by shodil
      stisk pod prstem a rozjel nájezd řádků znovu. */
  function slozeni(x, kod) {
    if (!x || x.dataset.slozeno === kod) return x;
    x.innerHTML = kod;
    x.dataset.slozeno = kod;
    return x;
  }

  /** Jména firem píše uživatel a nálezy nesou text z cizích stránek,
      do značek se nesmí dostat syrové. */
  var esc = window.Etalon.esc;

  function radek(k, v, tridaV) {
    return '<div class="row"><span class="k">' + esc(k) + '</span>' +
      '<span class="v' + (tridaV ? ' ' + tridaV : '') + '">' + esc(v) + '</span></div>';
  }

  function cislo(n) { return D.cislo(n || 0); }

  // ============================================================
  // ČESKÉ KLÍČE, ANGLICKÁ SLOVA
  //
  // Rozhraní je anglicky (docs/20-upgrade.md, rozhodnutí 5), jenže tři
  // hromádky slov, které se na téhle obrazovce zobrazují, nejsou text:
  // jsou to KLÍČE, na kterých visí chování jinde v appce.
  //
  //   typ práce      klíč do ceníku (cenikOd() v data.js)
  //   odkud klient   data.js z něj regulárem PRICHOZI pozná teplý
  //                  kontakt, a na tom stojí to, jestli se smí nabídnout
  //                  e-mail (480/2004 Sb.)
  //   kanál a varianta  id z sablony.js, kterým se vybírá šablona
  //
  // Přepsat hodnotu by tedy rozbilo právní rozhodnutí, ne jen popisek.
  // Překládá se proto až to, co jde na displej, a klíč zůstává, jak je.
  // Neznámý klíč propadne beze změny: uživatel si smí do pole odkud
  // napsat cokoliv a appka to nesmí spolknout.
  // ============================================================

  var TYP_EN = {
    'Web': 'Web', 'Automatizace': 'Automation', 'Agent': 'Agent',
    'Audit': 'Audit', 'Školení': 'Training', 'Reklamy': 'Ads'
  };

  var ODKUD_EN = {
    'doporučení': 'Referral', 'formulář na webu': 'Web form',
    'osobně': 'In person', 'LinkedIn': 'LinkedIn', 'jinak': 'Other',
    'ručně': 'Manual', 'poptávka': 'Inquiry'
  };

  var KANAL_EN = {
    'formular': 'Form', 'linkedin': 'LinkedIn',
    'telefon': 'Phone', 'email': 'E-mail'
  };

  var VARIANTA_EN = {
    'kratka': 'Short', 'konkretni': 'Specific', 'navazani': 'Follow-up'
  };

  function slovem(mapa, klic) {
    var s = String(klic === null || klic === undefined ? '' : klic);
    return mapa[s] || s;
  }

  // ============================================================
  // POHYB OBRAZOVKY
  //
  // Dvě věci, které si CSS samo nespustí: přehození listu při přepnutí
  // kanálu nebo varianty a cuknutí, kterým se potvrdí zkopírování.
  //
  // Obojí se pouští z doteku, ne z kreslení. kresli() běží při každé
  // změně dat a text návrhu se přitom nemění, takže by pás jinak
  // přeskakoval pokaždé, když se v appce něco zapíše.
  // ============================================================

  /** Co se má rozjet, až obrazovka dosedne, ne při každém překreslení.
      Rám kreslí a příchod obrazovky pouští hned za kreslením, takže se
      v kresli() o něm ještě neví. Fronta mikroúloh doběhne na konci
      téhož kroku, tedy už po příchodu a ještě před vykreslením snímku. */
  function priPrichodu(el, co) {
    if (!window.Promise) return;
    Promise.resolve().then(function () {
      var plocha = el.querySelector('.stage') || el;
      if (plocha.classList.contains('najezd')) co();
    });
  }

  /** Přehození listu. Starý návrh je pryč naráz a nový dosedne na desku,
      napřed předmět a za ním text: dvě lamely, ne prolnutí. Prolnutí by
      z toho udělalo dva texty přes sebe a chvíli by nebyl čitelný ani
      jeden, přitom se tady vyměňuje celý list.

      Zbytek přístroje se nehýbe. Řada kanálů nahoře a Zkopírovat dole
      musí zůstat na svém místě, jinak palec pokaždé hledá znovu. */
  function prehodList(pas, predtim) {
    // Přehodí se, jen když je na listu opravdu něco jiného. Kanály se
    // dnes v textu shodují, obrazovka na to nesmí spoléhat ani obráceně,
    // a co se nezměnilo, se nesmí hnout.
    if (!pas || pas.textContent === predtim) return;
    P.lamely(pas);
  }

  /** Cuknutí, kterým se potvrdí zkopírování. Je to západka: dosedne přes
      klidovou polohu a vrátí se, tedy stejné cvaknutí, jaké dělá dlouhý
      stisk, když se naplní práh. Třídu si nasazuje modul, takže si ji
      musí i sundat, jinak by na tlačítku zůstala ležet a druhé cvaknutí
      by se nespustilo. */
  function cvakni(x) {
    if (!x || P.bezPohybu()) return;
    x.classList.remove('cvaklo');
    void x.offsetWidth;
    x.classList.add('cvaklo');
    setTimeout(function () { x.classList.remove('cvaklo'); }, 240);
  }

  // ============================================================
  // PROTĚJŠEK
  //
  // Do obrazovky přijde jedno id v data-id, ať se otvírá z Radaru, nebo
  // z rozcestí kandidátů níž. Z karty klienta cesta NEVEDE, ačkoliv to
  // tady dřív stálo: obrazovka klienta na Outreach neodkazuje a v appce
  // žádné takové tlačítko není. Druh se z tvaru id nehádá, hledá se:
  // klienty zná data.js, nálezy Radar. Předponu "k:" nebo "n:" to snese
  // taky, protože se na ni nedá spolehnout ani ji zakázat, a rozebrat ji
  // je levnější než se na ní domlouvat.
  // ============================================================

  function nalezy() {
    if (!D.radarStav) return [];
    return D.radarStav().nalezy || [];
  }

  function nalezPodle(id) {
    return nalezy().filter(function (n) { return n.id === id; })[0] || null;
  }

  function protejsek(id) {
    var s = String(id === null || id === undefined ? '' : id).trim();
    if (!s) return null;
    var prefix = s.slice(0, 2), holy = s.replace(/^[kn]:/, '');
    if (prefix === 'k:') {
      var typedClient = D.klient ? D.klient(holy) : null;
      return typedClient ? { klic: 'k:' + typedClient.id, klient: typedClient } : null;
    }
    if (prefix === 'n:') {
      var typedFinding = nalezPodle(holy);
      return typedFinding ? { klic: 'n:' + typedFinding.id, nalez: typedFinding } : null;
    }
    var k = D.klient ? D.klient(holy) : null;
    if (k) return { klic: 'k:' + k.id, klient: k };
    var n = nalezPodle(holy);
    if (n) return { klic: 'n:' + n.id, nalez: n };
    return null;
  }

  function kontext(p) {
    if (!p || !D.kontextOsloveni) return null;
    return D.kontextOsloveni(p.klient ? { klient: p.klient.id } : { nalez: p.nalez });
  }

  /** Odkud protějšek je. Vlastní slovo, ne cesta: zdroj je Radar, nebo
      to, co si člověk zapsal na kartu klienta. */
  function zdrojCile(p) {
    if (p.nalez) return 'Radar';
    var o = p.klient.odkud;
    if (!o) return 'Clients';
    o = slovem(ODKUD_EN, o);
    return o.charAt(0).toUpperCase() + o.slice(1);
  }

  /** Řádek pod jménem: odkud protějšek je a jakou práci z toho šablona
      odhadla. Odhad se píše rovnou, protože stojí na klíčových shunterh
      a splést se může. Kdo ho vidí, pozná chybu dřív, než ji odešle. */
  function odkud(p, k) {
    var praci = slovem(TYP_EN, k.typ);
    return zdrojCile(p) + (praci ? ', ' + praci : '');
  }

  // ============================================================
  // VOLBA KANÁLU A VARIANTY
  //
  // Drží se na prvku obrazovky, ne v datech. Je to poloha přepínače
  // v ruce, ne rozhodnutí: co má přežít odchod z obrazovky, patří do
  // data.js, a tohle přežít nemá. Při změně protějšku se přepínač vrací
  // na začátek, jinak by nový nález začínal u varianty pro navázání
  // po týdnu ticha, kterou s ním nikdo neměl.
  // ============================================================

  /** Kanál se vybírá dřív než varianta, protože seznam variant se ptá
      na kanál. Že jsou dnes ve všech kanálech stejné, je věc šablon
      a obrazovka na to nesmí spoléhat.

      Volba, která v nabídce není, se tiše spraví na první. Stane se to
      po přepnutí z teplého kontaktu na studený, kde e-mail zmizí,
      a mlčky vybraný e-mail by pak vydával prázdný text. */
  function volbaKanalu(el, p, kanaly) {
    if (el.dataset.komu !== p.klic) {
      el.dataset.komu = p.klic;
      el.dataset.kanal = '';
      el.dataset.varianta = '';
    }
    var ma = kanaly.some(function (x) { return x.id === el.dataset.kanal; });
    if (!ma) el.dataset.kanal = kanaly.length ? kanaly[0].id : '';
    return el.dataset.kanal;
  }

  function volbaVarianty(el, varianty) {
    var ma = varianty.some(function (x) { return x.id === el.dataset.varianta; });
    if (!ma) el.dataset.varianta = varianty.length ? varianty[0].id : '';
    return el.dataset.varianta;
  }

  /** Řada přepínačů. Jméno se bere z překladu podle id, ne z pole jm:
      jm píše sablony.js česky a ta obrazovce nepatří. Neznámé id
      propadne se svým vlastním jménem, aby nová šablona nezmizela. */
  function prepinac(polozky, akce, vybrane, mapa) {
    return polozky.map(function (x) {
      return '<span data-akce="' + akce + '" data-id="' + esc(x.id) + '"' +
        (x.id === vybrane ? ' class="on"' : '') + '>' +
        esc(mapa[x.id] || x.jm) + '</span>';
    }).join('');
  }

  // ============================================================
  // VĚTA O PRÁVU
  //
  // Jedna věta, ne dialog. Dialog se odklikne a příště si ho nikdo
  // nepřečte, kdežto věta pod řadou kanálů je vidět pokaždé, a je
  // vidět přesně tam, kde je znát, že jeden kanál chybí.
  //
  // U teplého kontaktu se neschovává, jen se otočí. Že je e-mail
  // najednou v řadě, je taky informace, a bez vysvětlení by to
  // vypadalo jako nedůslednost.
  // ============================================================

  var PRAVO_STUDENY = 'No e-mail without consent. Act 480/2004 Sb.';
  var PRAVO_TEPLY = 'E-mail is in the row: you already have this contact.';

  // ============================================================
  // ROZCESTÍ
  //
  // Bez zadaného protějšku. Nálezy z Radaru napřed, pak karty klientů
  // od nejnovější, protože nový lead je ta věc, kvůli které se sem
  // chodí. Prázdný seznam je stav, ne chyba.
  // ============================================================

  function kandidati() {
    // Nález z Radaru je studený vždycky, u karty se to musí zjistit.
    // Teplota stojí na řádku schválně: je to jediná věc, která rozhoduje
    // o tom, co se dá nabídnout, tak ať je vidět dřív, než se ťukne.
    var ven = nalezy().filter(function (n) { return !n.prijato; }).map(function (n) {
      return { id: n.id, key: 'n:' + n.id, nadpis: n.nadpis, pod: 'Radar, cold contact' };
    });
    var klienti = (D.db.klienti || []).slice().sort(function (a, b) {
      return String(b.prvni || '').localeCompare(String(a.prvni || ''));
    });
    klienti.forEach(function (k) {
      var c = D.kontextOsloveni ? D.kontextOsloveni({ klient: k.id }) : null;
      var teplota = (c && c.teply) ? 'warm contact' : 'cold contact';
      ven.push({
        id: k.id,
        key: 'k:' + k.id,
        nadpis: k.jmeno,
        pod: slovem(ODKUD_EN, k.odkud || 'Clients') + ', ' + teplota
      });
    });
    return ven.slice(0, STROP);
  }

  /** Kandidát na rozcestí, .q-polozka z knihovny: je to seznam, na který
      se ťuká, ne tabulka údajů. */
  function radekCile(x) {
    return '<button class="q-polozka klik" data-akce="cil" data-id="' + esc(x.id) + '">' +
      '<span class="telo"><span class="jmeno">' + esc(x.nadpis) + '</span>' +
      '<span class="druhy">' + esc(x.pod) + '</span></span></button>';
  }

  // ============================================================
  // SCHRÁNKA
  //
  // Jediný úkon celé obrazovky a taky jediné místo, kde text opouští
  // appku. Odchází do schránky téhle jedné hlavy, ne na síť.
  // ============================================================

  /** Náhrada pro prostředí, kde schránka přes rozhraní nejde. Průchod
      i galerie běží přes file://, kde ji Chromium zamyká, a stará pole
      výběrem projdou pořád. Když neprojde ani to, řekne se to nahlas:
      tvářit se, že text ve schránce je, je horší než přiznat, že není. */
  function nouzovka(text) {
    try {
      var pole = document.createElement('textarea');
      pole.value = text;
      pole.setAttribute('readonly', '');
      pole.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0';
      document.body.appendChild(pole);
      pole.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(pole);
      return ok;
    } catch (e) {
      return false;
    }
  }

  function doSchranky(text, hotovo) {
    if (!text) { hotovo(false); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () { hotovo(true); },
        function () { hotovo(nouzovka(text)); }
      );
      return;
    }
    hotovo(nouzovka(text));
  }

  /** Prvek, ze kterého se kopírovalo, potvrdí úkon sám: schránka je
      neviditelná a bez odpovědi na místě doteku by ruka nevěděla, jestli
      se něco stalo. Když to nešlo, zavrtí místo cuknutí hlavou, protože
      to je v celé appce znamení nemožného úkonu. */
  function zkopiruj(el, x, text, co, klicCile) {
    Z.cvak('guma');
    doSchranky(text, function (ok) {
      if (!ok) {
        P.zamitni(x);
        rekni('Copy failed, select the text by hand');
        return;
      }
      cvakni(x);
      // Připomínka, ne oslava. Zkopírováno neznamená odesláno a appka
      // to za nikoho neudělá. Říká se to dvakrát a schválně: hláška je
      // pro odečítač a pro člověka, který se dívá jinam, oznámení je
      // u tlačítka, na které se právě ťuklo.
      rekni(co + ' copied. You send it.');
      toast(el, co + ' copied. You send it.');
      // Stupeň Kopie je za mnou, ale jen u tohohle protějšku: u jiného
      // se schody vrátí na začátek, protože je to jiné oslovení.
      if (klicCile) { zkopirovano = klicCile; if (A()) A().prekresli(); }
    });
  }

  // ============================================================
  // SCHODY OSLOVENÍ A OZNÁMENÍ
  // ============================================================

  /* Zkopírováno se drží v paměti modulu, ne v datech. Je to poloha ruky
     nad jedním návrhem, ne vlastnost protějšku: po zavření appky má
     obrazovka začít znovu od Kopie, protože po restartu už nikdo neví,
     jestli se ten text opravdu poslal. Do db by to navíc přibylo jako
     pole, které nemá co dělat v záloze ani ve frontě na server. */
  var zkopirovano = '';

  // Jak dlouho oznámení stojí. MUI Snackbar má autoHideDuration 6000,
  // což je na potvrzení jednoho úkonu dlouho; appka má na hlášku vlastní
  // dobu a tahle je stejná, aby v jednom přístroji nebyly dvě.
  var TOAST_STOJI = 2600;
  var toastCasovac = 0;
  var toastStoji = false;

  /** Oznámení o zkopírování, .q-toast z knihovny. Vysune se zpod spodní
      skupiny, chvíli stojí a zajede zpátky; příchod i odchod drží
      pohyb.css, tenhle modul jen přehazuje značku hidden. */
  function toast(el, text) {
    var t = q(el, 'toast');
    if (!t) return;
    t.textContent = text;
    t.hidden = false;
    toastStoji = true;
    clearTimeout(toastCasovac);
    toastCasovac = setTimeout(function () {
      toastStoji = false;
      t.hidden = true;
    }, TOAST_STOJI);
  }

  /** Ve fragmentu stojí oznámení vidět, protože galerie ukazuje tvar
      součástky, ne její tři vteřiny. V appce se má objevit až po
      zkopírování, tak se při kresbě schová, dokud zrovna nestojí. */
  function uklidToast(el) {
    var t = q(el, 'toast');
    if (t && !toastStoji) t.hidden = true;
  }

  /** Text návrhu z displeje. Psací pole ho drží ve value, starý
      odstavec v textContent; do schránky i do náhledu jde vždycky to,
      co je vidět, ne druhé zavolání šablony (95-outreach.js, bod 2). */
  function textNavrhu(x) {
    if (!x) return '';
    return (typeof x.value === 'string') ? x.value : x.textContent;
  }

  /** Zápis návrhu do psacího pole. Do textarey se píše value, ne
      textContent: textContent přepíše jen výchozí hodnotu a jakmile do
      pole někdo sáhne, přestane se projevovat, takže by po přepnutí
      varianty zůstal na displeji text té předchozí. Zápis jen tehdy,
      když se text liší: kresli() běží při každé změně dat kdekoli
      v appce a přepis naslepo by shodil kurzor uprostřed věty. */
  function pisNavrh(el, text) {
    var x = q(el, 'text');
    if (!x) return null;
    if (typeof x.value === 'string') {
      if (x.value !== text) {
        x.value = text;
        // Rodina roste podle scrollHeight a hlídá si to na input;
        // po zápisu z kódu žádný input nepřijde, tak se pošle sám.
        try { x.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
      }
    } else if (x.textContent !== text) {
      x.textContent = text;
    }
    return x;
  }

  /** Náhled vlákna: obal q-zprava, uvnitř rozhovor q-chat
      (knihovna.css:3996, vzorník 75).

      PROČ BUBLINA A NE ODSTAVEC. Návrh nad tím je pracovní plocha se
      šablonovým odsazením a podpisem; do vlny 16 pod ním stál týž text
      podruhé jako odstavec v kartě, takže na obrazovce ležely dva bloky
      souvislého textu a ani jeden neříkal tvarem, kdo mluví. Bublina
      vpravo v akcentu to říká bez popisku a je to tentýž jazyk, jaký
      má fronta odpovědí na 41-automation-replies.

      JEDNA BUBLINA, NE DVĚ. Odpověď protějšku appka nemá odkud vzít,
      takže se cizí strana nekreslí vůbec; čas u bubliny říká "not sent
      yet", protože appka nic neodesílá (bod 2 hlavičky souboru).

      Náhled čte TÝŽ text, který jde do schránky (textNavrhu), takže se
      ta dvě znění nemohou rozejít.

      JEN TAM, KDE HANDLE DÁVÁ SMYSL. U formuláře a u telefonu žádná
      bublina není a náhled by sliboval kanál, který se nepoužije; kreslí
      se proto jen u LinkedInu. Handle se nevymýšlí: když ho protějšek
      nemá, řádek se nekreslí. Čas je "now", protože zpráva ještě
      neodešla a jakýkoli jiný údaj by byl výmysl. */
  function kresliNahled(el, kanal, k, text) {
    var host = q(el, 'nahled');
    if (!host) return;
    var zobraz = kanal === 'linkedin' && !!text;
    ukaz(el, 'nahledBlok', zobraz);
    if (!zobraz) { host.textContent = ''; delete host.dataset.sig; return; }

    var jmeno = (k && k.jmenoFirmy) ? k.jmenoFirmy : 'They';
    var handle = handleZAdresy(k);
    var sig = jmeno + '|' + handle + '|' + text;
    if (host.dataset.sig === sig) return;
    host.dataset.sig = sig;
    host.innerHTML =
      '<article class="q-zprava q-karta"><div class="q-karta-telo">' +
      '<header class="q-zprava-hlava">' +
      '<span class="q-avatar">' + esc(jmeno.charAt(0).toUpperCase() || '?') + '</span>' +
      '<b class="q-zprava-jmeno">' + esc(jmeno) + '</b>' +
      (handle ? '<span class="q-zprava-handle">' + esc(handle) + '</span>' : '') +
      '</header>' +
      '<div class="q-chat" role="list" aria-label="Thread with ' + esc(jmeno) + '">' +
      '<div class="q-chat-radek moje" role="listitem">' +
      '<span class="q-chat-bublina">' + esc(text) +
      '<span class="cas">not sent yet</span></span>' +
      '</div></div>' +
      '</div></article>';
  }

  /** Handle z adresy protějšku. Bere se poslední kus cesty LinkedInu,
      tedy linkedin.com/company/acme dá @acme. Když adresa není nebo
      není LinkedIn, handle se nekreslí: vymyslet ho ze jména firmy by
      byl údaj, který nikdo nezměřil. */
  function handleZAdresy(k) {
    var zdroje = [k && k.linkedin, k && k.web, k && k.odkaz, k && k.url];
    for (var i = 0; i < zdroje.length; i++) {
      var m = String(zdroje[i] || '')
        .match(/^https?:\/\/[^/]*linkedin\.com\/(?:in|company)\/([^/?#]+)/i);
      if (m) return '@' + m[1];
    }
    return '';
  }

  /** Schody oslovení. Tři stupně a každý čte jeden skutečný fakt, ne
      ozdobu:
        Draft     hotovo vždycky, když má obrazovka co ukázat
        Copy      hotovo, když se text tohohle protějšku opravdu zkopíroval
        Follow-up stupeň, na kterém stojím, když je vybraná varianta
                  navazani, tedy když nepíšu poprvé, ale připomínám se
     Stupeň "ted" je vždycky jeden, tedy ten první nehotový. */
  function kresliKroky(el, klicCile, varianta) {
    var host = q(el, 'kroky');
    if (!host) return;
    var kopie = zkopirovano === klicCile;
    var navazani = varianta === 'navazani';
    var stavy = ['hotovo', kopie ? 'hotovo' : '', navazani ? 'ted' : ''];
    // Ted je první nehotový stupeň. Když se píše navázání, je to rovnou
    // třetí, protože první dva jsou za mnou z minulého týdne.
    if (!navazani) stavy[kopie ? 2 : 1] = 'ted';
    var zmeny = [];
    [].forEach.call(host.querySelectorAll('.q-krok'), function (krok, i) {
      var byloHotovo = krok.classList.contains('hotovo');
      var byloTed = krok.classList.contains('ted');
      krok.classList.toggle('hotovo', stavy[i] === 'hotovo');
      krok.classList.toggle('ted', stavy[i] === 'ted');
      var znak = krok.querySelector('.q-krok-znak');
      if (znak) znak.textContent = stavy[i] === 'hotovo' ? '\u2713' : String(i + 1);
      if (stavy[i] === 'hotovo' && !byloHotovo && znak) zmeny.push(['hotovo', znak]);
      if (stavy[i] === 'ted' && !byloTed) zmeny.push(['ted', krok]);
    });

    /* POSUN STUPNĚ JAKO SLED, NE JAKO DVĚ ANIMACE VEDLE SEBE
       (motion.dev/docs/animate, Motion 12.23: sekvence s relativním
       "at"; přenášeno ručně, knihovna se neinstaluje).

       Do dneška se stupeň jen přebarvil: znak se z čísla stal háčkem
       skokem a další stupeň se rozsvítil ve stejném snímku, takže z toho
       nebylo poznat, co se stalo dřív. Sled to sesadí do jedné věty:
       nejdřív doskočí háček (znak scale 1,26 na 1 za 280 ms, ta doba
       drží token --t-lamela), a teprve když dojede, přijede zespodu
       další stupeň (opacity 0 na 1 a translateY 6 bodů, 195 ms). Celek
       475 ms je nad stropem 420, takže P.sled zpoždění sám ořízne;
       změřeno na příkazu at '-60', kde druhý krok začíná na 220 ms a
       celek stojí na 415. Jen transform a opacity (vkus P2).

       Za stráží: bez pohyb.js se stupeň jen přebarví, jako dnes. */
    if (zmeny.length && P.sled) {
      P.sled(zmeny.map(function (z, i) {
        if (z[0] === 'hotovo') {
          return [z[1], [{ transform: 'scale(1.26)' }, { transform: 'scale(1)' }],
            { doba: 280, at: i ? '<' : 0 }];
        }
        return [z[1], [{ opacity: 0, transform: 'translateY(6px)' },
          { opacity: 1, transform: 'none' }], { doba: 195, at: '-60' }];
      }));
    }
  }

  // ============================================================
  // BOKY
  //
  // Tři sloupce kontextu ke hlavnímu čtení. Rozhodnutí 1 z
  // docs/20-upgrade.md: ČELO bere dvě dráhy, každý bok jednu, takže na
  // 1920 stojí pět sloupců a žádný není prázdný.
  //
  // Do boku patří to, co se k návrhu ptá, ne to, co ho opakuje:
  //   Contact   s kým mluvím a co o něm appka ví
  //   Channels  čím se smí psát a proč jeden kanál chybí
  //   Next      co přijde po zkopírování, protože appka neodesílá
  //
  // Řádky jsou krátké schválně. V dráze o 270 bodech se dvouřádková
  // věta ještě přečte, třířádková už je slepenec, a proto tady stojí
  // dvojice popisek a hodnota, ne próza.
  // ============================================================

  /** Kolik zakázek u mě klient měl. Počítá se, neukládá, stejně jako
      všechno ostatní o klientovi. */
  function zakazekKlienta(id) {
    return (D.db.zakazky || []).filter(function (z) { return z.klient === id; }).length;
  }

  /** Bok Contact s protějškem. U nálezu je to částka a lhůta, tedy to,
      kvůli čemu na radaru vůbec je; u klienta počet zakázek, tedy to,
      co spolu máme za sebou. */
  function fakta(p, k) {
    var kod = radek('Source', zdrojCile(p));
    var praci = slovem(TYP_EN, k.typ);
    if (praci) kod += radek('Service', praci);
    if (p.nalez) {
      var n = p.nalez;
      // Nula by tvrdila, že ta zakázka nestojí nic. Chybějící cena je
      // chybějící údaj, tak se to tak i napíše.
      kod += radek('Amount', n.castka ? cislo(n.castka) + ' Kč' : 'not stated',
                   n.castka ? 'tab' : 'muted');
      kod += radek('Deadline', n['do'] ? D.datum(n['do']) : 'none',
                   n['do'] ? '' : 'muted');
    } else {
      kod += radek('Jobs', String(zakazekKlienta(p.klient.id)), 'tab');
      kod += radek('Contact', k.teply ? 'warm' : 'cold');
    }
    return kod;
  }

  /** Bok Contact bez protějšku. Odpovídá na tutéž otázku jako rozcestí
      vedle něj, jen číslem: odkud se dá vybírat. */
  function faktaRozcesti() {
    var venku = nalezy().filter(function (n) { return !n.prijato; }).length;
    var karet = (D.db.klienti || []).length;
    return radek('Radar', String(venku), 'tab') +
      radek('Client cards', String(karet), 'tab');
  }

  /** Bok Channels. Řada nahoře ukazuje, čím se psát dá; tenhle bok
      dopovídá, čím se psát nedá a proč. E-mail je jediný řádek, který
      mění stav, a mění ho právní pole teply z data.js, ne obrazovka. */
  function kanalyBok(kanaly, teply) {
    var ma = {};
    (kanaly || []).forEach(function (x) { ma[x.id] = true; });
    return radek('Form', ma.formular ? 'open' : 'closed', ma.formular ? '' : 'muted') +
      radek('LinkedIn', ma.linkedin ? 'open' : 'closed', ma.linkedin ? '' : 'muted') +
      radek('Phone', ma.telefon ? 'script' : 'closed', ma.telefon ? '' : 'muted') +
      radek('E-mail', teply ? 'open' : 'needs consent', teply ? '' : 'muted');
  }

  /** Bok Next. Tři kroky a u každého to, kdo ho udělá. Druhý řádek je
      celý smysl obrazovky: odesílá člověk, ne appka. */
  function dalsiBok(varianta) {
    return radek('1 Copy', 'done here', 'muted') +
      radek('2 Send', 'your account', 'muted') +
      radek('3 Follow up', varianta === 'navazani' ? 'now' : 'in 7 days', 'muted');
  }

  // ============================================================
  // OBRAZOVKA
  // ============================================================

  O.outreach = {

    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var t = e.target.closest('[data-akce]');
        if (!t) return;
        var a = A();
        var akce = t.dataset.akce;

        if (akce === 'cil') {
          if (a) a.jdi('outreach', t.dataset.id);
          return;
        }

        if (akce === 'kanal' || akce === 'varianta') {
          if (t.classList.contains('on')) return;
          el.dataset[akce] = t.dataset.id;
          // Nový text se čte odshora. Bez tohohle zůstane pás
          // odrolovaný na místě, kde končila předchozí varianta,
          // a začátek zprávy je schovaný nad hranou.
          var pas = q(el, 'navrh');
          var predtim = pas ? pas.textContent : '';
          if (pas) pas.scrollTop = 0;
          Z.cvak('tik');
          if (a) a.prekresli();
          prehodList(pas, predtim);
          return;
        }

        if (akce === 'predmet') {
          // Předmět není celá zpráva, tak stupeň Kopie neposouvá.
          zkopiruj(el, t, t.dataset.text || '', 'Subject', '');
          return;
        }

        if (akce === 'kopiruj') {
          // Text se bere z obrazovky, ne ze šablony znovu. Do schránky
          // pak jde přesně to, co je vidět, včetně případné budoucí
          // ruční úpravy. Druhé zavolání šablony by mohlo vydat něco
          // jiného a nikdo by si toho nevšiml.
          // Od 2. září je návrh psací pole (q-psaci-pole), takže se
          // text bere z value; u starého <div> se bral z textContent.
          // Zůstávají obě větve: fragment se smí vrátit k odstavci a
          // kopírování by nemělo spadnout na tom, že value neexistuje.
          var telo = q(el, 'text');
          zkopiruj(el, t, textNavrhu(telo), 'Text', el.dataset.cil || '');
        }
      });
    },

    kresli: function (el) {
      var p = protejsek(A() ? A().arg : null);
      var k = kontext(p);

      // Tři stavy a všechny tři jsou normální provoz: mám komu psát,
      // nemám a je z čeho vybrat, nemám a není.
      var seznam = k ? [] : kandidati();
      uklidToast(el);
      ukaz(el, 'cil', !!k);
      ukaz(el, 'vyber', !k && seznam.length > 0);
      ukaz(el, 'prazdno', !k && seznam.length === 0);

      if (!k) {
        // Teplota patří protějšku, ne obrazovce. Bez protějšku se musí
        // uklidit, jinak by v rohu zůstal viset štítek po tom předchozím
        // a tvrdil by něco o seznamu, ve kterém jsou obojí. Prázdný
        // štítek se schová celý, protože štítek bez slova je plocha
        // bez významu.
        var stitekPryc = pis(el, 'teplota', '');
        if (stitekPryc) stitekPryc.hidden = true;
        slozeni(q(el, 'seznam'), seznam.map(radekCile).join(''));
        // Boky stojí i bez protějšku. Prázdný sloupec by na 1920 byl
        // díra po ničem a odpověď na otázku "odkud vybírat" tam patří
        // stejně jako fakta o vybraném protějšku.
        slozeni(q(el, 'otFakta'), faktaRozcesti());
        slozeni(q(el, 'otKanaly'), kanalyBok(null, false));
        slozeni(q(el, 'otDalsi'), dalsiBok(''));
        // Náhled patří protějšku, ne obrazovce: bez něj by v rozcestí
        // zůstala viset bublina po tom předchozím.
        kresliNahled(el, '', null, '');
        // Rozcestí dosedne po řádcích, ale jen při vstupu na obrazovku.
        // Při aktualizaci by seznam poskakoval pod rukama, a kresli()
        // běží při každé změně dat.
        priPrichodu(el, function () { P.lamely(q(el, 'seznam')); });
        return;
      }

      var kanaly = S.kanaly(k);
      var kanal = volbaKanalu(el, p, kanaly);
      var varianty = S.varianty(kanal);
      var varianta = volbaVarianty(el, varianty);

      // Štítek teploty. Barva v něm znamená právní stav, ne odstín
      // vztahu: studenému kontaktu se nesmí psát e-mailem (480/2004 Sb.),
      // a to je jediné místo na obrazovce, kde barva něco znamená.
      // Slovo je ve štítku vždycky, barva nenese údaj sama.
      var stitek = pis(el, 'teplota', k.teply ? 'Warm contact' : 'Cold contact');
      if (stitek) {
        stitek.hidden = false;
        stitek.classList.toggle('varovani', !k.teply);
        stitek.classList.toggle('uspech', !!k.teply);
      }
      // Klíč protějšku pro schody: zkopírováno platí pro tenhle jeden
      // návrh, ne pro obrazovku.
      el.dataset.cil = String(p && p.klic ? p.klic : 'bez');
      var jmeno = pis(el, 'jmeno', k.jmenoFirmy);
      // Delší název se na dva řádky ustřihne, celý zůstává v titulku.
      if (jmeno && jmeno.title !== k.jmenoFirmy) jmeno.title = k.jmenoFirmy;
      pis(el, 'odkud', odkud(p, k));
      pis(el, 'pravo', k.teply ? PRAVO_TEPLY : PRAVO_STUDENY);

      slozeni(q(el, 'kanaly'), prepinac(kanaly, 'kanal', kanal, KANAL_EN));
      slozeni(q(el, 'varianty'), prepinac(varianty, 'varianta', varianta, VARIANTA_EN));
      kresliKroky(el, el.dataset.cil, varianta);

      var n = S.navrh(kanal, k, varianta) || { predmet: '', text: '' };
      var predmet = ukaz(el, 'predmet', !!n.predmet);
      if (predmet && n.predmet) {
        pis(el, 'predmet', 'Subject: ' + n.predmet);
        // Předmět se kopíruje sám, aby se nemusel vybírat prstem
        // z odstavce. Nese si text v atributu, protože popisek na
        // obrazovce má před ním ještě slovo Předmět a to do formuláře
        // nepatří.
        predmet.dataset.text = n.predmet;
      }
      pisNavrh(el, n.text);
      kresliNahled(el, kanal, k, n.text);

      slozeni(q(el, 'otFakta'), fakta(p, k));
      slozeni(q(el, 'otKanaly'), kanalyBok(kanaly, !!k.teply));
      slozeni(q(el, 'otDalsi'), dalsiBok(varianta));
    }
  };
  function outreachCandidate(candidate) {
    var prospect = protejsek(candidate.key || candidate.id);
    var context = kontext(prospect);
    if (!prospect || !context) return null;
    var channels = S.kanaly(context);
    var variantsByChannel = {};
    channels.forEach(function (item) {
      variantsByChannel[item.id] = S.varianty(item.id).map(function (variant) {
        return { id: variant.id, label: VARIANTA_EN[variant.id] || variant.id };
      });
    });
    var channel = channels.length ? channels[0].id : '';
    var variants = channel ? S.varianty(channel) : [];
    var variant = variants.length ? variants[0].id : '';
    var draft = channel && variant ? S.navrh(channel, context, variant) : null;
    return {
      id: candidate.key || candidate.id,
      name: context.jmenoFirmy || candidate.nadpis || 'Unnamed contact',
      source: prospect.nalez ? 'Radar' : zdrojCile(prospect),
      sourceDetail: candidate.pod,
      temperature: context.teply ? 'Warm contact' : 'Cold contact',
      problem: context.problem || '',
      service: context.mojeSluzba || '',
      sourceUrl: context.zdrojUrl || '',
      channels: channels,
      variantsByChannel: variantsByChannel,
      initialChannel: channel,
      initialVariant: variant,
      draft: draft ? { subject: draft.predmet || '', text: draft.text || '' } : null
    };
  }

  window.Etalon.outreachWorkspace = Object.freeze({
    read: function () {
      return {
        source: { label: 'Papayai records', readOnly: true },
        candidates: kandidati().map(outreachCandidate).filter(Boolean)
      };
    },
    prepare: function (id, channel, variant) {
      var prospect = protejsek(id);
      var context = kontext(prospect);
      if (!prospect || !context || !S.kanaly(context).some(function (item) { return item.id === channel; })) return null;
      if (!S.varianty(channel).some(function (item) { return item.id === variant; })) return null;
      var draft = S.navrh(channel, context, variant);
      return draft ? { subject: draft.predmet || '', text: draft.text || '' } : null;
    }
  });
})();
