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
   2. Appka nikdy nic neodesílá. Jediný vystouplý předmět je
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
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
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
    var holy = s.replace(/^[kn]:/, '');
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

  /** Řádek pod jménem: odkud protějšek je a jakou službu z toho šablona
      odhadla. Odhad se píše rovnou, protože stojí na klíčových slovech
      a splést se může. Kdo ho vidí, pozná chybu dřív, než ji odešle. */
  function odkud(p, k) {
    var zdroj = p.nalez ? 'Radar' : (p.klient.odkud || 'Clients');
    return zdroj.charAt(0).toUpperCase() + zdroj.slice(1) + ', ' + k.mojeSluzba;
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

  function prepinac(polozky, akce, vybrane) {
    return polozky.map(function (x) {
      return '<span data-akce="' + akce + '" data-id="' + esc(x.id) + '"' +
        (x.id === vybrane ? ' class="on"' : '') + '>' + esc(x.jm) + '</span>';
    }).join('');
  }

  // ============================================================
  // RYTÁ VĚTA O PRÁVU
  //
  // Jedna věta, ne dialog. Dialog se odklikne a příště si ho nikdo
  // nepřečte, kdežto věta pod řadou kanálů je vidět pokaždé, a je
  // vidět přesně tam, kde je znát, že jeden kanál chybí.
  //
  // U teplého kontaktu se neschovává, jen se otočí. Že je e-mail
  // najednou v řadě, je taky informace, a bez vysvětlení by to
  // vypadalo jako nedůslednost.
  // ============================================================

  var PRAVO_STUDENY = 'E-mail tady není: bez souhlasu je protiprávní ' +
    'i vůči firmě (480/2004 Sb.).';
  var PRAVO_TEPLY = 'E-mail je v řadě proto, že tenhle kontakt už máš. ' +
    'U studeného by byl protiprávní.';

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
      return { id: n.id, nadpis: n.nadpis, pod: 'Radar, studený kontakt' };
    });
    var klienti = (D.db.klienti || []).slice().sort(function (a, b) {
      return String(b.prvni || '').localeCompare(String(a.prvni || ''));
    });
    klienti.forEach(function (k) {
      var c = D.kontextOsloveni ? D.kontextOsloveni({ klient: k.id }) : null;
      var teplota = (c && c.teply) ? 'teplý kontakt' : 'studený kontakt';
      ven.push({
        id: k.id,
        nadpis: k.jmeno,
        pod: (k.odkud || 'Clients') + ', ' + teplota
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
        rekni('Do schránky to nešlo, vyber text prstem');
        return;
      }
      cvakni(x);
      // Připomínka, ne oslava. Zkopírováno neznamená odesláno a appka
      // to za nikoho neudělá. Říká se to dvakrát a schválně: hláška je
      // pro odečítač a pro člověka, který se dívá jinam, oznámení je
      // u tlačítka, na které se právě ťuklo.
      rekni(co + ' ve schránce, odesíláš ty');
      toast(el, co + ' ve schránce, odesíláš ty');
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

  /** Schody oslovení. Tři stupně a každý čte jeden skutečný fakt, ne
      ozdobu:
        Návrh    hotovo vždycky, když má obrazovka co ukázat
        Kopie    hotovo, když se text tohohle protějšku opravdu zkopíroval
        Po týdnu stupeň, na kterém stojím, když je vybraná varianta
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
    [].forEach.call(host.querySelectorAll('.q-krok'), function (krok, i) {
      krok.classList.toggle('hotovo', stavy[i] === 'hotovo');
      krok.classList.toggle('ted', stavy[i] === 'ted');
      var znak = krok.querySelector('.q-krok-znak');
      if (znak) znak.textContent = stavy[i] === 'hotovo' ? '\u2713' : String(i + 1);
    });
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
          zkopiruj(el, t, t.dataset.text || '', 'Předmět', '');
          return;
        }

        if (akce === 'kopiruj') {
          // Text se bere z obrazovky, ne ze šablony znovu. Do schránky
          // pak jde přesně to, co je vidět, včetně případné budoucí
          // ruční úpravy. Druhé zavolání šablony by mohlo vydat něco
          // jiného a nikdo by si toho nevšiml.
          var telo = q(el, 'text');
          zkopiruj(el, t, telo ? telo.textContent : '', 'Text', el.dataset.cil || '');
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
      var stitek = pis(el, 'teplota', k.teply ? 'Teplý kontakt' : 'Studený kontakt');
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

      slozeni(q(el, 'kanaly'), prepinac(kanaly, 'kanal', kanal));
      slozeni(q(el, 'varianty'), prepinac(varianty, 'varianta', varianta));
      kresliKroky(el, el.dataset.cil, varianta);

      var n = S.navrh(kanal, k, varianta) || { predmet: '', text: '' };
      var predmet = ukaz(el, 'predmet', !!n.predmet);
      if (predmet && n.predmet) {
        pis(el, 'predmet', 'Předmět: ' + n.predmet);
        // Předmět se kopíruje sám, aby se nemusel vybírat prstem
        // z odstavce. Nese si text v atributu, protože popisek na
        // obrazovce má před ním ještě slovo Předmět a to do formuláře
        // nepatří.
        predmet.dataset.text = n.predmet;
      }
      pis(el, 'text', n.text);
    }
  };
})();
