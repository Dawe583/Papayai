/* ============================================================
   Etalon, Scenarios, tedy simulátor rozhodnutí.

   Jedna obrazovka: scenarios. Otázka je pořád ta samá, co se stane
   s runway, když udělám tohle.

   Nic se tady nepočítá. scenar() je v data.js a počítá ho stejná
   simulace jako Runway, takže se ta dvě čísla nemůžou rozejít ani po
   pěti změnách pravidel, které si nikdo nepamatuje. Tenhle soubor
   páky kreslí, sbírá jejich polohu a výsledek vypisuje. Když se mění
   pravidlo, mění se v datech, ne tady. Stejný vzor jako 60-vyhled.js.

   Tři věci, na kterých obrazovka stojí:

   1. Nic se neukládá. Poloha pák leží na prvku obrazovky, ne v db.
      Scénář je myšlenkový pokus, ne rozhodnutí, a myšlenka nemá co
      dělat v datech. Zavřením appky je pult zase na nule a je to tak
      správně: den starý scénář je horší než žádný, protože se tváří
      jako stav.
   2. Změna páky přepočítá číslo okamžitě. Žádné tlačítko Spočítat.
      Pult je přístroj, ne formulář, a přístroj se ptát nemusí.
   3. Bez zůstatku na účtu se runway nepočítá, tak obrazovka žádné
      číslo nevymýšlí a pošle do nastavení, stejně jako Runway.
      V tom stavu se schová i pult: ovladač, jehož ukazatel nic
      neukazuje, je klam.

   Odpověď má dvě půlky a obě jsou tady. Runway v týdnech je hlavní
   číslo, dopad v korunách je rytý řádek pod ním. Kdo se rozhoduje jen
   podle týdnů, přehlédne, že paušál za 12 000 přinese do roka 132 000.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;

  // Pohyb a zvuk jsou volitelné vrstvy sestavení, obrazovka se o ně
  // nesmí opřít. Když chybí, počítadlo jen zapíše text a pult je tichý.
  // Náhrady proto končí ve stejném stavu jako pohyb, jen okamžitě.
  var P = window.Etalon.pohyb || {
    odometr: function (el, text) { if (el) el.textContent = text; },
    zmena: function (el, text) { if (el) el.textContent = text; },
    lamely: function () {},
    bezPohybu: function () { return true; }
  };
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // Rám se skládá až za moduly, takže se hledá při každém použití.
  function A() { return window.Etalon.app || null; }

  // Kam sahá pravítko. Je to zároveň obzor simulace v data.js: dál než
  // dvanáct měsíců se runway nepočítá, tak by tam stupnice ukazovala
  // do prázdna.
  var OBZOR = 52;

  // Kolik varování se vypíše celých. Zbytek je jeden tichý řádek, který
  // je rozbalí na místě. Věty ze scenar() jsou dlouhé schválně, každá
  // říká i důvod, a čtyři takové by z plochy udělaly leták.
  //
  // DO SLOUČENÍ OBRAZOVEK JE OTEVÍRALA DRUHÁ PLACHTA a to už nejde:
  // Scenarios je od téhle chvíle samo vysunutá plocha a v appce je právě
  // jeden uzel id="plocha", takže by plachta z plachty tu první zahodila
  // i s rozdrženou pákou. Rozbalení na místě je navíc kratší cesta:
  // varování se čte k číslu nad ním a nemá smysl je od něj oddělovat.
  var VAROVANI_STROP = 1;

  // Jsou varování rozbalená? Je to stav ovládání, ne dat, takže se nikam
  // neukládá a se zavřením plochy zaniká.
  var rozbaleno = false;

  // Konstanta HLAVICE tady byla do 20. srpna. Držela šířku hlavice
  // šoupátka (14 bodů) a musela sedět s číslem v 28-scenarios.html,
  // protože dráha byla o půl hlavice na obou koncích zkrácená. Šoupátko
  // je od téhle chvíle .q-jezdec z knihovny a jeho hlava sedí středem na
  // poloze (transform: translate(-50%, -50%)), takže se poloha měří po
  // celé dráze od nuly do sta procent a žádné číslo se mezi CSS a JS
  // opisovat nemusí.

  // ============================================================
  // DROBNOSTI
  // ============================================================

  function q(el, klic) { return el ? el.querySelector('[data-p="' + klic + '"]') : null; }

  /** Zápis textu jen tehdy, když se opravdu liší. Kresli běží při každém
      pohybu prstu po páce a zbytečný zápis by rozhýbal přechody, které
      se hýbat nemají. */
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

  /** Jména klientů píše uživatel a chodí i uvnitř vět ze scenar(),
      do značek se nesmí dostat syrová. */
  var esc = window.Etalon.esc;

  // Vlastní kusy() odsud odešlo 21. srpna, množné číslo drží D.kusy
  // v data.js (docs/21-slovnik.md). Tvar jednotky bez čísla zůstává,
  // protože v měřidle stojí jednotka vedle cifry a "23 23 weeks" by
  // byla hloupost.
  function tydny(n) { return n === 1 ? 'week' : 'weeks'; }

  function tydnu(n) { return n + ' ' + tydny(n); }

  function mez(x, od, doKam) { return Math.max(od, Math.min(doKam, x)); }

  // ============================================================
  // POHYB OBRAZOVKY
  //
  // Dvě věci, které si CSS samo nespustí: příchod pák po řádcích
  // a dosednutí čísla na měřidle.
  //
  // Přes obojí platí totéž: kresli() běží při každém pohybu prstu po
  // páce, takže se hýbe jen to, co se opravdu změnilo, a nejvýš tak
  // často, aby se to dalo přečíst.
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

  // Nejkratší rozestup mezi dvěma dosednutími čísla na měřidle. Páka se
  // dá táhnout i držet šipkou rychleji, než se stačí číst, a dosedání
  // při každém kroku by z čísla udělalo blikání. Doktrína pohybu říká,
  // že nic neproblikává, viz docs/03-design.md, a hranice, za kterou se
  // opakovaný pohyb čte jako záblesk, jsou tři změny za vteřinu.
  var KLID = 340;

  /** Číslo na kraji měřidla. Nepřepisuje se celé, přestaví se jen ta část
      zápisu, která se opravdu změnila, a dosedne podle znaménka: když
      runway roste, přijede číslice zespodu, protože kolo se otočilo
      nahoru, když klesá, shora. Runway PŘED se přitom nehne vůbec, ta
      na scénáři nezávisí, a to je tady důležitější než pohyb sám.

      Dokud jede ruka, číslo hodnotu jen tiše převezme, takže pod prstem
      pořád ukazuje pravdu. Dosedne, jakmile se ruka na okamžik zastaví. */
  function pisMeridlo(el, x, text) {
    if (!x || x.dataset.cislo === text) return;
    var ted = Date.now();
    if (ted - (el.__dosedlo || 0) >= KLID) {
      el.__dosedlo = ted;
      P.zmena(x, text);
      return;
    }
    x.textContent = text;
    // Zápis naslepo by tiché číslo rozešel s tím, co na obrazovce stojí,
    // a příští dosednutí by se pak spustilo na celé číslo místo na tu
    // číslici, která se opravdu změnila.
    x.dataset.cislo = text;
  }

  // ============================================================
  // PÁKY
  //
  // Čtyři páky: vezmu zakázku, ztratím klienta, sjednám paušál, vezmu
  // si volno. Každá umí čtyři věci: říct svou polohu na dráze, vzít
  // polohu zpátky, napsat hodnotu slovy a vydat změnu pro scenar().
  // Nic víc o nich zbytek souboru neví, takže pátá páka je jedna
  // položka v tomhle poli a řádek ve fragmentu, ne zásah do kreslení.
  //
  // PÁK BYLO PĚT. Druhá se jmenovala Zdražení a posílala do scenar()
  // procento, kterým se násobila neprodaná pipeline. Odešla 20. srpna
  // se škrtem hodinovky: appka po ní nemá žádnou cenu za jednotku
  // práce, kterou by šlo zdražit, a procento nad pipeline bylo
  // poslední místo, kde se tak tvářila.
  //
  // Meze a kroky jsou hrubé schválně. Scénář je myšlenkový pokus,
  // ne rozpočet: rozdíl mezi 78 000 a 80 000 runway nepozná a jemnější
  // krok by jen znamenal, že se páka hůř trefuje.
  // ============================================================

  /** Klienti, u kterých má ztráta co ubrat. Na stupnici jsou jen ti,
      kdo mají v pipeline rozdělanou práci nebo paušál. Vystavené
      faktury se do toho nepočítají schválně: za odvedenou práci se
      platí, i když klient odejde, a přesně tak to počítá scenar().
      Klient bez čehokoli dopředu by byl páka, která nic nedělá,
      a ovladač, kterým jde hýbat naprázdno, je klam. */
  function dotcitelni() {
    var jmena = {};
    D.pipeline().forEach(function (x) {
      if (x.druh !== 'faktura' && x.klient) jmena[x.klient] = true;
    });
    return (D.db.klienti || []).filter(function (k) { return jmena[k.jmeno]; });
  }

  /** Polohy páky Ztráta klienta. Nula je nikdo, dál jsou karty.
      Je to stupnice s polohami, ne plynulá dráha, protože klient
      je věc, ne množství. */
  function volbyKlientu() {
    return [{ id: '', jm: 'nobody' }].concat(dotcitelni().map(function (k) {
      return { id: k.id, jm: k.jmeno };
    }));
  }

  var PAKY = [
    {
      klic: 'zakazka',
      min: 0, max: 300000, krok: 5000,
      slovy: function (v) { return v ? D.cislo(v) + ' Kč' : 'none'; },
      // Páka nese jen cenu. Vedle ní se posílal ještě odhad hodin
      // (cena dělená hodinovkou), ze kterého si scenar() dopočítával
      // týdenní zátěž a varování o kapacitě. Hodiny se nezapisují,
      // takže by to byl předpoklad postavený na veličině, kterou
      // přístroj nesbírá, a modul si ho nemá z čeho vzít.
      //
      // Následek se nezamlčuje: varování kapacity ve scenar() zaniklo
      // celé. Stálo na db.nastaveni.tydenniStrop a na zapsaných
      // hodinách a obě ta čísla odešla s datovou vrstvou. Scénář tedy
      // odpovídá jen penězi, ne tím, jestli se práce do týdne vejde.
      zmena: function (v) {
        return v ? { co: 'zakazka', cena: v } : null;
      }
    },
    {
      klic: 'klient',
      volby: volbyKlientu,
      zmena: function (v) { return v ? { co: 'ztrataKlienta', klient: v } : null; }
    },
    {
      klic: 'pausal',
      min: 0, max: 30000, krok: 1000,
      slovy: function (v) { return v ? D.cislo(v) + ' Kč' : 'none'; },
      zmena: function (v) { return v ? { co: 'pausal', castka: v } : null; }
    },
    {
      klic: 'volno',
      min: 0, max: 8, krok: 1,
      slovy: function (v) { return v ? tydnu(v) : 'none'; },
      zmena: function (v) { return v ? { co: 'volno', tydnu: v } : null; }
    }
  ];

  function pakaPodle(klic) {
    return PAKY.filter(function (p) { return p.klic === klic; })[0] || null;
  }

  function volby(p) { return p.volby ? p.volby() : null; }

  function indexVolby(vb, v) {
    for (var i = 0; i < vb.length; i++) if (vb[i].id === v) return i;
    return 0;
  }

  /** Hodnota srovnaná na stupnici, která na páce opravdu je. Klient
      mohl mezitím zmizet z kartotéky a meze se můžou změnit, a hlavice
      nesmí zůstat stát nad polohou, která už neexistuje. */
  function srovnej(p, v, vb) {
    if (vb) return vb.some(function (x) { return x.id === v; }) ? v : '';
    return mez(Math.round((v || 0) / p.krok) * p.krok, p.min, p.max);
  }

  function poloha(p, v, vb) {
    if (vb) return vb.length < 2 ? 0 : indexVolby(vb, v) / (vb.length - 1);
    return (v - p.min) / (p.max - p.min);
  }

  function zPolohy(p, x, vb) {
    if (vb) return vb[mez(Math.round(x * (vb.length - 1)), 0, vb.length - 1)].id;
    return mez(p.min + Math.round(x * (p.max - p.min) / p.krok) * p.krok, p.min, p.max);
  }

  function slovy(p, v, vb) {
    if (!vb) return p.slovy(v);
    if (vb.length < 2) return 'nobody to lose';
    return vb[indexVolby(vb, v)].jm;
  }

  // ============================================================
  // STAV PULTU
  //
  // Drží se na prvku obrazovky, ne v datech. Je to poloha pák v ruce,
  // ne rozhodnutí. Stejný důvod, proč Outreach drží volbu kanálu na
  // prvku: co má přežít odchod z obrazovky, patří do data.js,
  // a tohle přežít nemá.
  // ============================================================

  function stav(el) {
    if (!el.__paky) {
      el.__paky = {};
      PAKY.forEach(function (p) { el.__paky[p.klic] = p.volby ? '' : 0; });
    }
    return el.__paky;
  }

  function zmeny(s) {
    var out = [];
    PAKY.forEach(function (p) {
      var z = p.zmena(s[p.klic]);
      if (z) out.push(z);
    });
    return out;
  }

  // ============================================================
  // MĚŘIDLO
  //
  // Runway před a po vedle sebe, mezi nimi rozdíl v týdnech jako hlavní
  // číslo. Rozdíl jede odometrem, protože je to stav za delší dobu,
  // ne přeskočená hodnota. Klapky patří obrazovce Cash a ta je jedna.
  //
  // Dva stavy a oba jsou normální provoz: rozdíl se dá napsat cifrou,
  // nebo aspoň jedna z těch dvou runwayí leží za obzorem a pak se
  // z čísla stane věta. Odečíst od "přes rok" cokoli by vyrobilo údaj,
  // který nic neváží, a scenar() proto vrací rozdilTydnu null.
  // ============================================================

  function kresliKraj(el, kdo, r) {
    var x = q(el, kdo + 'Tydnu');
    if (x) {
      var slovo = r.tydnu === null;
      x.classList.toggle('slovo', slovo);
      pisMeridlo(el, x, slovo ? 'over a year' : String(r.tydnu));
    }
    // Datum stojí v hlavičce svého pruhu, ne pod cifrou v měřidle: patří
    // k délce pruhu, ne k číslu týdnů.
    pis(el, kdo + 'Kdy', r.datum ? 'until ' + D.datumKratce(D.den(r.datum)) : '');
  }

  function obzorVeta(v) {
    var konec = ' The app does not see past twelve months.';
    if (v.pred.tydnu === null && v.po.tydnu === null) {
      return 'The money lasts beyond a year either way. ' +
        'A difference in weeks cannot be stated.' + konec;
    }
    if (v.po.tydnu === null) {
      return 'The runway went from ' + tydnu(v.pred.tydnu) + ' to over a year. ' +
        'By exactly how much, the app will not say.' + konec;
    }
    return 'The runway dropped under a year, to ' + tydnu(v.po.tydnu) + '. ' +
      'By how much it shortened, the app will not say.' + konec;
  }

  function kresliMiru(el, v) {
    var znamo = v.rozdilTydnu !== null;
    ukaz(el, 'mira', znamo);
    ukaz(el, 'obzor', !znamo);

    if (!znamo) {
      // Která z těch dvou runwayí je za obzorem, rozhoduje o slově.
      // Když je za ním ta scénářová, scénář runway protáhl.
      pis(el, 'obzorSlovo', v.po.tydnu === null ? 'Over a year' : 'Under a year');
      pis(el, 'obzorVeta', obzorVeta(v));
      return;
    }

    P.odometr(q(el, 'rozdil'), (v.rozdilTydnu > 0 ? '+' : '') + v.rozdilTydnu);
    pis(el, 'jednotka', tydny(Math.abs(v.rozdilTydnu)));
    kresliKraj(el, 'pred', v.pred);
    kresliKraj(el, 'po', v.po);
  }

  // ============================================================
  // DVA PRUHY
  //
  // Runway před scénářem a po něm, oba proti témuž obzoru dvanácti
  // měsíců. Rozdíl délek JE hlavní číslo nakreslené: kolik týdnů se
  // přidalo nebo ubralo.
  //
  // PRAVÍTKO TU BYLO DO 20. SRPNA. Rytá stupnice od dneška do roka, na
  // ní dva vlásky a mezi nimi vyplněný úsek, tedy vlastní kresba přesně
  // tam, kde knihovna součástku má, a metafora měřicího přístroje, kterou
  // doktrína zrušila celou. Odešlo s ním pět funkcí kreslení polohy
  // v procentech a sto padesát řádků stylu v 28-scenarios.html.
  //
  // Runway za obzorem se kreslí jako plný pruh, ne jako prázdný: dál než
  // dvanáct měsíců appka nevidí, ale ví, že tam ta hodnota leží. Prázdný
  // pruh by tvrdil, že runway došla.
  // ============================================================

  function podil(t) { return t === null ? 1 : mez(t / OBZOR, 0, 1); }

  function naPruh(x, p) {
    if (!x) return;
    var dil = x.querySelector('.dil');
    if (dil) dil.style.setProperty('--hodnota', Math.round(p * 100) + '%');
  }

  /** Dva pruhy jako LEGENDA S PRUHY, vlna 15 (bklit legend-progress.tsx
      a legend.tsx, @bklitui/ui 0.0.0). Do téhle vlny to byly dva
      samostatné ukazatele se čtyřmi bloky značek pro dvě čísla téže
      veličiny; legenda je jedna součástka o dvou kusech a procenta
      obzoru v ní stojí pod sebou, takže se rozdíl přečte bez počítání.

      Kreslí se JEN při změně čísel: kresli() běží při každém pohybu
      páky a nová legenda by pokaždé zahodila dojezd pruhu. */
  function kresliPruhy(el, v) {
    var host = q(el, 'pruhyLegenda');
    function kolik(r) { return r.tydnu === null ? 'over a year' : tydnu(r.tydnu); }
    function kdy(r) { return r.datum ? 'until ' + D.datumKratce(D.den(r.datum)) : ''; }

    var K = window.Etalon.kresba;
    if (host && K && typeof K.legenda === 'function') {
      var klic = kolik(v.pred) + '|' + kolik(v.po) + '|' + kdy(v.pred) + '|' + kdy(v.po);
      if (host.dataset.legenda !== klic) {
        host.dataset.legenda = klic;
        host.textContent = '';
        host.appendChild(K.legenda([
          { jmeno: 'Before', hodnota: kdy(v.pred) || kolik(v.pred),
            podil: podil(v.pred.tydnu), trida: 'pred', index: 0 },
          { jmeno: 'After', hodnota: kdy(v.po) || kolik(v.po),
            podil: podil(v.po.tydnu), index: 1 }
        ], { tvar: 'svisle', pruhy: true, procenta: true }));
        host.setAttribute('role', 'img');
        host.setAttribute('aria-label',
          'Runway before the scenario ' + kolik(v.pred) +
          ', after the scenario ' + kolik(v.po) + ', out of twelve months');
      }
    } else {
      // Záloha bez kresba.js: dvojice pruhů ze značek. V appce se sem
      // nikdy nedojde, protože kresba.js se skládá před moduly; je to
      // pojistka pro sestavení bez grafů.
      naPruh(q(el, 'pruhPred'), podil(v.pred.tydnu));
      naPruh(q(el, 'pruhPo'), podil(v.po.tydnu));
    }

    // Dopad v korunách jako štítek. Barva znamená znaménko, nic jiného:
    // úspěch, když peníze do roka přitečou, pozor, když odtečou.
    // Bez zatažené páky se štítek neukazuje, protože nula tam není
    // odpověď, ale ticho.
    var chip = q(el, 'dopadStitek');
    ukaz(el, 'dopad', !!v.dopadKc);
    if (chip && v.dopadKc) {
      var kladny = v.dopadKc > 0;
      chip.classList.toggle('uspech', kladny);
      chip.classList.toggle('pozor', !kladny);
      // Tři sloty místo jedné věty: P.spocti() spočte číslo před očima
      // jen tehdy, když je v prvku právě jeden číselný list.
      var cislo = q(el, 'dopadCislo');
      if (cislo) {
        pis(el, 'dopadPred', kladny ? 'Plus ' : 'Minus ');
        pis(el, 'dopadPo', ' Kč within a year');
        var text = D.cislo(Math.abs(v.dopadKc));
        if (cislo.textContent !== text) {
          cislo.textContent = text;
          // Count-up jen po PUŠTĚNÍ páky, ne pod prstem: pod prstem se
          // číslo mění každých pár bodů tahu a počítadlo by se pořád
          // rozjíždělo od třetiny. P.spocti má vlastní západku 1200 ms,
          // tady se navíc čeká na klid ruky (KLID 340 ms).
          if (typeof P.spocti === 'function' &&
              Date.now() - (el.__tazeno || 0) > KLID) {
            P.spocti(chip);
          }
        }
      } else {
        var cely = (kladny ? 'Plus ' : 'Minus ') + D.cislo(Math.abs(v.dopadKc)) +
          ' Kč within a year';
        if (chip.textContent !== cely) chip.textContent = cely;
      }
    }
  }

  /** Obloukový budík runwaye proti obzoru, vlna 15 (bklit
      notch-gauge-shared.ts, K2.budik tvar oblouk, 40 zoubků).

      Měřidlo nad ním nese tři čísla a ani jedno neřekne, KDE na
      dvanáctiměsíčním obzoru runway leží. Budík obzor nese v kresbě:
      plný oblouk je rok, takže se poloha přečte bez počítání. Kreslí
      runway PO scénáři, protože to je ta, kterou páka mění; hodnota
      před ní stojí číslem v měřidle vlevo. */
  function kresliBudik(el, v) {
    var host = q(el, 'miraBudik');
    if (!host) return;
    var K2 = window.Etalon.kresby;
    if (!K2 || !K2.budik) return;
    var t = v.po.tydnu;
    var procent = podil(t) * 100;
    var klic = String(t) + '/' + Math.round(procent);
    if (host.dataset.budik === klic) return;
    host.dataset.budik = klic;
    K2.budik(host, {
      hodnota: procent,
      tvar: 'oblouk',
      zoubky: 40,
      stred: { cislo: t === null ? '52+' : String(t), popisek: t === 1 ? 'week' : 'weeks' }
    }, {
      sirka: 120, vyska: 96,
      popis: 'Runway after the scenario, ' +
        (t === null ? 'over a year' : tydnu(t)) + ' out of twelve months',
      jednotka: 'weeks',
      obdobi: 'twelve months',
      tabulka: [
        { popis: 'Before', hodnota: v.pred.tydnu === null ? 'over a year' : tydnu(v.pred.tydnu) },
        { popis: 'After', hodnota: v.po.tydnu === null ? 'over a year' : tydnu(v.po.tydnu) }
      ],
      nadpisTabulky: 'Runway before and after'
    });
    // Zámek proti deklarativnímu překreslení z K2.navesit (app.js volá
    // navesit po každém vykreslení a hostitel má data-kresba, ale žádná
    // data-data; bez zámku by se budík překreslil na nulu).
    host.setAttribute('data-kresba-hotovo', '1');
  }

  // ============================================================
  // RYTÉ ŘÁDKY
  //
  // Dopad v korunách a pod ním varování ze scenar(). Varování nejsou
  // vykřičníky, jsou to věty o tom, co runway spočítat neumí: paušál,
  // který zatím nikdo nepodepsal, volno za obzorem simulace, zakázka
  // za zápornou cenu. Runway o nich mlčí a mlčení je tady lež, protože
  // se člověk rozhoduje podle toho čísla. Dvě věty odešly i s tím, na
  // čem stály: zakázka nad kapacitu se škrtem hodin, dlouhý vztah
  // u zdražení se škrtem hodinovky 20. srpna.
  // ============================================================

  function veta(trida, text) {
    return '<div class="veta' + (trida ? ' ' + trida : '') + '">' + esc(text) + '</div>';
  }

  function kresliReci(el, v, tazeno) {
    var radky = [];

    // Dopad v korunách odsud odešel do štítku nad varováními, viz
    // kresliPruhy: je to údaj, ne poznámka, a v odstavci rytých vět se
    // četl jako věta mezi větami.
    if (!tazeno) {
      radky.push(veta('', 'Nothing yet. Pull a slider below and the number recounts itself.'));
    }

    var vs = v.varovani || [];
    var kolik = rozbaleno ? vs.length : VAROVANI_STROP;
    vs.slice(0, kolik).forEach(function (x) {
      radky.push(veta(rozbaleno ? '' : 'dlouha', x.text));
    });

    // Věta má na ploše strop tři řádky a víc než jedna se jich sem
    // nevejde vůbec. Cesta k celému znění proto stojí u každého
    // varování, ne až u druhého: useknutá věta bez pokračování by
    // z varování udělala nápis.
    if (vs.length) {
      radky.push('<div class="veta vic" data-akce="vice">' +
        (rozbaleno ? 'Collapse' : 'Full wording' +
          (vs.length > 1 ? ', ' + D.kusy(vs.length, 'note') : '')) +
        '</div>');
    }

    // Zatažený jezdec, který nehnul ničím, je taky odpověď. Prázdné místo
    // pod číslem by vypadalo, že se počítání nepovedlo.
    if (!radky.length) radky.push(veta('', 'It changes neither the runway nor the money.'));

    slozeni(q(el, 'reci'), radky.join(''));
  }

  // ============================================================
  // PULT
  //
  // Čtyři páky na jedné desce. Deska je jediný vystouplý předmět
  // obrazovky, páky z ní nevystupují: dráhy jsou do ní vyfrézované
  // a ven kouká jen hlavice šoupátka.
  //
  // Kreslí se jen polohy a hodnoty, nikdy se nepřepisuje obsah desky.
  // Přepis značek by pod prstem zabil prvek, na kterém drží tažení.
  // ============================================================

  /** Rysky na dráze, tedy meze stupnice. U spojité páky čtvrtiny, u výběru
      jedna ryska na možnost: ryska, která na žádnou hodnotu nesedí, by
      lhala o tom, kde jezdec zastaví.

      Přepisují se jen tehdy, když se jejich počet opravdu změnil. Kartotéka
      klientů se mění zřídka, kdežto kresli() běží při každém pohybu prstu,
      a přepis značek pod prstem by zabil prvek, na kterém drží tažení. */
  function rysky(draha, kolik) {
    if (!draha || draha.dataset.rysek === String(kolik)) return;
    draha.dataset.rysek = String(kolik);
    draha.querySelectorAll('.q-jezdec-ryska').forEach(function (r) { r.remove(); });
    if (kolik < 2) return;
    var kod = '';
    for (var i = 0; i < kolik; i++) {
      kod += '<i class="q-jezdec-ryska" style="left: ' +
        Math.round(i / (kolik - 1) * 100) + '%"></i>';
    }
    draha.insertAdjacentHTML('beforeend', kod);
  }

  /** Dráha jedné páky. role="slider", tabindex a --hodnota stojí na
      .q-jezdec, ne na .paka: role slideru má v ARIA děti představované,
      takže vstup a tlačítka doplňujícího pole by uvnitř .paky zmizela
      čtečce. .paka zůstává řádkem, pozná se podle data-paka a hledají
      ji i pointerová obsluha a preview/pohyb.js. */
  function jezdec(radek) {
    return radek ? radek.querySelector('.q-jezdec') : null;
  }

  /** Hodnota do doplňujícího pole a do jeho stepperu. Apple, sliders,
      "Consider supplementing a slider with a corresponding text field and
      stepper." .q-cislo z knihovny nesla vstup a dvě krajní tlačítka;
      cisloKrok() v preview/soucastky.js je obsluhuje samo, ale své meze
      si přečte jednou při navázání a na kreslení pultu se jich nedotkne.
      Proto se sem propisují z PAKY a stejnými čísly se zhasínají krajní
      tlačítka na krajích stupnice: jinak by plus na maximu zůstalo
      zapnuté a mrtvé. Do vstupu se píše číslo bez oddělovače a bez
      jednotky, protože do pole se píše hodnota, kterou jde přečíst znovu
      a opsat. Hodnota mimo stupnici se v poli ukáže ta, která se opravdu
      uložila, protože kreslí() ji srovná na krok z PAKY a pak ji zapíše
      zpět. */
  function kresliPole(radek, p, v, text) {
    var pole = radek.querySelector('.q-cislo');
    if (!pole) return;
    var vstup = pole.querySelector('input');
    if (!vstup) return;
    pole.setAttribute('data-min', String(p.min));
    pole.setAttribute('data-max', String(p.max));
    pole.setAttribute('data-krok', String(p.krok));
    var psany = String(v);
    if (vstup.value !== psany) vstup.value = psany;
    vstup.setAttribute('aria-valuenow', psany);
    vstup.setAttribute('aria-valuetext', text);
    var menis = pole.querySelector('[data-cislo-menis]');
    var vic = pole.querySelector('[data-cislo-vic]');
    if (menis) menis.disabled = v <= p.min;
    if (vic) vic.disabled = v >= p.max;
  }

  function kresliPaky(el, s) {
    PAKY.forEach(function (p) {
      var radek = el.querySelector('[data-paka="' + p.klic + '"]');
      var draha = jezdec(radek);
      if (!draha) return;

      var vb = volby(p);
      var v = srovnej(p, s[p.klic], vb);
      s[p.klic] = v;

      // Poloha se zapisuje na dráhu jezdce, ne na díl a hlavu zvlášť:
      // vlastní vlastnost se dědí, takže si ji dráha, díl i hlava vezmou
      // samy. Do 20. srpna to byly dvě vlastnosti (--p pro hlavici, --b pro
      // náplň) a musely se zapisovat obě, protože náplň uměla růst i doleva
      // kvůli páce Zdražení; ta odešla a s ní i druhá proměnná.
      var x = poloha(p, v, vb);
      draha.style.setProperty('--hodnota', Math.round(x * 1000) / 10 + '%');
      rysky(draha.querySelector('.q-jezdec-draha'), vb ? vb.length : 5);

      var text = slovy(p, v, vb);
      var hod = radek.querySelector('.hod');
      if (hod && hod.textContent !== text) hod.textContent = text;
      // Doplňující pole má jen číselnou stupnici. U výběru klienta je
      // stupnicí seznam jmen a psaním čísla by se do něj muselo psát
      // pořadí, což je jiné číslo než to, co stojí na páce.
      if (!vb) kresliPole(radek, p, v, text);

      // Páka na nule nekřičí. Kdyby měla plnou tuš pořád, vypadal by
      // pult, že jsou zatažené všechny čtyři.
      radek.classList.toggle('nula', !p.zmena(v));
      // Páka bez stupnice. Prázdná kartotéka není chyba, ale hlavice,
      // kterou nejde nikam posunout, by lhala.
      radek.classList.toggle('mrtva', !!vb && vb.length < 2);

      draha.setAttribute('aria-valuemin', vb ? 0 : p.min);
      draha.setAttribute('aria-valuemax', vb ? Math.max(0, vb.length - 1) : p.max);
      draha.setAttribute('aria-valuenow', vb ? indexVolby(vb, v) : v);
      draha.setAttribute('aria-valuetext', text);
    });
  }

  /** Poloha prstu na dráze. Měří se dráha, ne celý řádek: hlava jezdce
      sedí středem na poloze, takže nula je levý kraj dráhy a sto procent
      pravý, bez zkracování o půl hlavice. Do 20. srpna se počítalo
      z rámečku řádku zmenšeného o konstantu HLAVICE, která musela sedět
      s šířkou v CSS. */
  function zPrstu(radek, e) {
    var draha = radek.querySelector('.q-jezdec-draha');
    var r = (draha || radek).getBoundingClientRect();
    if (r.width <= 0) return null;
    return mez((e.clientX - r.left) / r.width, 0, 1);
  }

  function nastav(el, radek, hodnota) {
    var p = pakaPodle(radek.dataset.paka);
    if (!p) return;
    var s = stav(el);
    if (hodnota === s[p.klic]) return;
    s[p.klic] = hodnota;
    // Cvakne, jen když se hodnota opravdu změnila. Zvuk při každém
    // pohybu prstu by z pultu udělal chrastítko.
    Z.cvak('tik');
    kresli(el);
  }

  function navazPult(el, pult) {
    var vede = null;

    function tahni(e) {
      if (!vede) return;
      var p = pakaPodle(vede.dataset.paka);
      var x = zPrstu(vede, e);
      if (!p || x === null) return;
      nastav(el, vede, zPolohy(p, x, volby(p)));
    }

    // RYCHLOST PRSTU, vlna 15 (motion.dev/docs/spring, Motion 12.23;
    // P.pruzina v pohyb.js). Měří se posledních pár set milisekund
    // tahu, ne celý tah: pružina má dojet podle toho, jak rychle ruka
    // JELA, když pustila, ne jak rychle jela na začátku.
    var poslX = 0, poslCas = 0, rychlost = 0;

    pult.addEventListener('pointerdown', function (e) {
      // Doplňující pole a stepper leží v .paky, ale ne na dráze. Klik na
      // tlačítko nesmí jet jako tah, jinak by jedno stisknutí minusu
      // posunulo hlavici pod prstem a krok z toho nevznikl.
      if (e.target.closest('.q-cislo')) return;
      var radek = e.target.closest('[data-paka]');
      if (!radek || radek.classList.contains('mrtva')) return;
      vede = radek;
      poslX = e.clientX; poslCas = Date.now(); rychlost = 0;
      // Značka pro count-up dopadu: pod prstem se počítadlo nerozjíždí,
      // číslo se jen tiše přebírá (viz kresliPruhy).
      el.__tazeno = Date.now();
      radek.classList.add('tahne');
      // Páka pod prstem je zároveň ta, na kterou míří šipky. Bez tohohle
      // by se muselo napřed tabovat na to, na co už člověk sáhl. Zaostřuje
      // se dráha, protože role="slider" a tabindex stojí na .q-jezdec.
      var cil = jezdec(radek);
      if (cil) cil.focus();
      try { radek.setPointerCapture(e.pointerId); } catch (chyba) {}
      tahni(e);
    });

    /* DOPLŇUJÍCÍ POLE A STEPPER. Apple, sliders: "Consider supplementing a
       slider with a corresponding text field and stepper." Posluchač sedí
       na pultu, ne na poli, a tím pořadím: událost nejdřív doběhne na
       samotný vstup, kde cisloKrok() z preview/soucastky.js srazí psanou
       hodnotu na svůj krok a teprve pak se doběhne sem. Tady už je ve
       vstupu číslo, jaké se opravdu uloží. */
    pult.addEventListener('change', function (e) {
      if (!e.target.closest || !e.target.closest('.q-cislo')) return;
      var vstup = e.target.closest('.q-cislo').querySelector('input');
      var radek = e.target.closest('[data-paka]');
      if (!vstup || !radek) return;
      var p = pakaPodle(radek.dataset.paka);
      if (!p || volby(p)) return;
      var hodnota = Number(vstup.value);
      if (!isFinite(hodnota)) return;
      nastav(el, radek, hodnota);
    });

    pult.addEventListener('pointermove', function (e) {
      if (vede) {
        var ted = Date.now();
        var dt = ted - poslCas;
        // Bodů na milisekundu, tedy táž jednotka, jakou čeká P.pruzina
        // (v0). Strop 0,03 drží překmit pod 13,3 procenta, viz hlavičku
        // pohyb.js; rychlejší švih by hlavici vystřelil za dráhu.
        if (dt > 8) {
          rychlost = mez((e.clientX - poslX) / dt, -0.03, 0.03);
          poslX = e.clientX; poslCas = ted;
        }
        el.__tazeno = ted;
      }
      tahni(e);
    });

    /** Puštěná páka DOJEDE, nesekne. Do vlny 15 se s .tahne vracel
        přechod z knihovny (--t-navrat, tedy tween), takže hlavice
        dosedla na nejbližší krok stupnice rovnoměrně, ať se pustila
        v klidu, nebo v půli švihu. Pružina z motion.dev
        (motion.dev/docs/spring, Motion 12.23) tenhle rozdíl zachová:
        P.pruzina(730, 38, 1, v0) vrátí křivku linear(), do které se
        rychlost prstu propíše překmitem.

        Za stráží: bez pohyb.js se prostě vrátí přechod z knihovny
        a páka dosedne jako do vlny 15. */
    function dojed(radek) {
      if (!radek) return;
      if (typeof P.pruzina !== 'function' || P.bezPohybu()) return;
      var k;
      try { k = P.pruzina(730, 38, 1, rychlost); } catch (chyba) { return; }
      if (!k || !k.krivka) return;
      var hlava = radek.querySelector('.q-jezdec-hlava');
      var dil = radek.querySelector('.q-jezdec-dil');
      [hlava, dil].forEach(function (x) {
        if (!x) return;
        x.style.transitionTimingFunction = k.krivka;
        x.style.transitionDuration = k.doba + 'ms';
      });
      // Po dojezdu se hodnoty sundají, jinak by pružina zůstala na
      // prvku i pro přechody, které s tahem nemají co dělat.
      window.setTimeout(function () {
        [hlava, dil].forEach(function (x) {
          if (!x) return;
          x.style.removeProperty('transition-timing-function');
          x.style.removeProperty('transition-duration');
        });
      }, k.doba + 60);
    }

    function pust() {
      if (!vede) return;
      var radek = vede;
      vede.classList.remove('tahne');
      vede = null;
      dojed(radek);
      rychlost = 0;
    }
    pult.addEventListener('pointerup', pust);
    pult.addEventListener('pointercancel', pust);
  }

  /** Šipky po stupnici, Home a End na kraje. Appka si šipkami přepíná
      moduly, takže se z páky nesmí pustit dál: na ovladači znamenají
      krok, ne skok jinam. Z doplňujícího pole se nesmí pustit vůbec:
      šipka má v poli posunout kurzor a vlastní krok má na sobě ten
      spinbutton, který tam cisloKrok() z preview/soucastky.js drží. */
  function klavesa(el, e) {
    if (e.target && e.target.closest && e.target.closest('.q-cislo')) return;
    var radek = e.target && e.target.closest ? e.target.closest('[data-paka]') : null;
    if (!radek || radek.classList.contains('mrtva')) return;
    var p = pakaPodle(radek.dataset.paka);
    if (!p) return;

    var smer = 0;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') smer = 1;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') smer = -1;
    var kraj = e.key === 'Home' ? -1 : (e.key === 'End' ? 1 : 0);
    if (!smer && !kraj) return;

    e.preventDefault();
    e.stopPropagation();

    var vb = volby(p);
    var v = stav(el)[p.klic];
    var nova;
    if (vb) {
      var i = kraj ? (kraj > 0 ? vb.length - 1 : 0) : indexVolby(vb, v) + smer;
      nova = vb[mez(i, 0, vb.length - 1)].id;
    } else {
      nova = kraj ? (kraj > 0 ? p.max : p.min) : mez(v + smer * p.krok, p.min, p.max);
    }
    nastav(el, radek, nova);
  }

  // ============================================================
  // CESTA VEN
  //
  // Scénář sám nic nezaloží, ale nesmí být slepá ulička. Když z něj má
  // něco vzniknout, přenese se cena do Nové zakázky. Vedle ní se
  // přenášel i odhad, tedy cena dělená hodinovkou; odešel s evidencí
  // hodin, protože to byl počet hodin, jen jinak pojmenovaný.
  // Opisovat cenu ručně z obrazovky, která ji má spočítanou, je přesně
  // ta otrava, na které osobní nástroje umírají.
  // ============================================================

  function doNoveZakazky(el) {
    var a = A();
    var s = stav(el);
    if (!a) return;
    if (!s.zakazka) { a.rekni('Pull the Job lever first'); return; }

    // Plocha se zavírá dřív, než se přepne obrazovka. Do sloučení
    // obrazovek tady žádná plachta nebyla; kdyby zůstala otevřená,
    // ležela by přes formulář nové zakázky a psalo by se pod ni.
    a.zavriPlochu();
    a.jdi('nova');

    // Vyplňuje se až po přepnutí. Formulář si při prvním otevření pole
    // vyprázdní sám, takže zapsat je předem by nemělo smysl. Sahá se
    // do cizí obrazovky schválně: předvyplnění je věc téhle cesty
    // a formulář o scénářích vědět nemusí.
    var form = document.querySelector('.view[data-view="nova"]');
    if (!form) return;
    var cena = form.querySelector('[data-pole="cena"]');
    if (cena) cena.value = D.cislo(s.zakazka);
    a.rekni('Price taken from the scenario');
  }

  // ============================================================
  // BOKY
  //
  // Vlna 4 dala Scenarios boky (docs/23-vlna4-promakanost.md, tabulka
  // plné desky): vysvětlení pák, aktuální hodnoty proti scénáři a vzorek
  // výsledku. První a třetí jsou statické a leží ve fragmentu; tenhle
  // oddíl kreslí jen střední bok, protože jediný ten mluví čísly.
  //
  // Plnění jde přes pis a slozeni, týž vzor jako jbHistorie na Detailu
  // zakázky: složení se zapíše jen tehdy, když se opravdu změnilo, takže
  // tažení pákou nerozhodí DOM pod prstem.
  // ============================================================

  /** Runway slovy. Cifra, nebo věta za obzorem; táž odpověď, kterou
      dávají pruhy i měřidlo, tady jako řádek v seznamu. */
  function runwaySlovem(r) {
    return r.tydnu === null ? 'over a year' : tydnu(r.tydnu);
  }

  function radekBoku(k, v) {
    return '<div class="row"><span class="k">' + k +
      '</span><span class="v tab">' + esc(v) + '</span></div>';
  }

  /* Prázdno středního boku. Bez zůstatku nejsou žádná čísla k porovnání,
     a prázdno je stav, ne díra: kresba z písma to řekne dřív než věta.
     Znaky jen / | - _ . o a mezera, tuš 3 bez akcentu (etalon.css,
     .ascii), nejvýš pět řádek. */
  var KRESBA_BOKU =
    ' ______\n' +
    '| .  . |\n' +
    '|______|\n' +
    '  /__/';

  function kresliBoky(el, v, maZustatek) {
    var telo;

    if (!maZustatek) {
      // Tento bok neni vyzvou, ta uz na obrazovce stoji: blok vyzva
      // (28-scenarios.html:415-426) ma jedine tlacitko cele obrazovky,
      // Add account balance, ktery opravdu vede do Nastaveni. Veta tady
      // proto jen rika, co v tomhle boku chybi, at se neopakuje a nema
      // dve vyzvy k jedne veci.
      telo = '<div class="prazdno">' +
        '<pre class="ascii" aria-hidden="true">' + KRESBA_BOKU + '</pre>' +
        '<b>Nothing to compare against</b>No account balance, so there is ' +
        'no runway to measure. Setting the balance above fills this panel.';
    } else {
      // Reality, proti které se scénář čte: runway bez zásahu, peníze
      // do roka, paušály už sjednané v péči a klienti, o které může
      // páka Ztráta přijít. Všechno z téže datové vrstvy, ze které
      // počítá scenar(), takže se bok nemůže rozejít s měřidlem.
      var pausal = D.pausalniPrijem();
      var rizikovi = dotcitelni().length;
      telo =
        radekBoku('Runway today', runwaySlovem(v.pred)) +
        radekBoku('In this scenario', runwaySlovem(v.po)) +
        radekBoku('Within a year', v.dopadKc
          ? D.cislo(Math.abs(v.dopadKc)) + ' Kč ' + (v.dopadKc > 0 ? 'more' : 'less')
          : 'no lever pulled') +
        radekBoku('Retainers in care', pausal ? D.cislo(pausal) + ' Kč a month' : 'none') +
        radekBoku('Clients at stake', rizikovi ? D.kusy(rizikovi, 'name') : 'nobody');
    }

    slozeni(q(el, 'bokProtiTelo'), telo);
  }

  // ============================================================
  // OBRAZOVKA
  // ============================================================

  function kresli(el) {
    var s = stav(el);
    var zm = zmeny(s);
    var v = D.scenar(zm);

    // Bez zůstatku vrací scenar() důvod místo runwaye. Ptát se na to
    // rovnou nastavení by znamenalo mít pravidlo na dvou místech.
    var maZustatek = !v.duvod;
    ukaz(el, 'pristroj', maZustatek);
    ukaz(el, 'spodni', maZustatek);
    ukaz(el, 'vyzva', !maZustatek);

    // Bok se kreslí i bez zůstatku: v tom stavu přechází do prázdna
    // a prázdno má svou kresbu, ne ticho.
    kresliBoky(el, v, maZustatek);

    kresliPaky(el, s);

    // Páky dosednou na desku po sobě, ale jen při vstupu na obrazovku.
    // Deska se přitom nepřepisuje, takže tažení, které na ní zrovna
    // drží, se o nic nepřijde. Při aktualizaci by pult poskakoval pod
    // rukama, a kresli() běží při každém pohybu prstu po páce.
    priPrichodu(el, function () {
      // Lamely se sázejí na tělo karty, ne na kartu: karta má jediné
      // dítě, tedy tělo, a čtyři jezdce jsou až v něm. Na kartě by se
      // rozjelo jedno dítě a příchod by byl skok.
      P.lamely(el.querySelector('.pult .q-karta-telo'));
    });

    if (!maZustatek) return;

    kresliMiru(el, v);
    kresliBudik(el, v);
    kresliPruhy(el, v);
    kresliReci(el, v, zm.length > 0);
    ukaz(el, 'cesta', s.zakazka > 0);
  }

  /* ===== VYSUNUTÁ PLOCHA =====
     Do sloučení obrazovek na jedenáct (docs/16-backlog.md, položka 12) to
     byla obrazovka. Runway ji pohltil a Scenarios se vysouvá z ryté řádky
     pod grafem: je to pořád tatáž runway, jen se na ni ptám "co když".

     Proč plocha a ne oddíl na desce Runwaye: pult je vystouplý předmět
     a Runway smí mít na desce jeden, tedy tlačítko výzvy bez zůstatku.
     Dva by porušily pravidlo o jednom předmětu na desku.

     Značky bydlí dál v 28-scenarios.html a sestavení je uloží do
     <template data-plocha="scenarios">. Ovládání se navazuje na tělo
     plachty, protože se plachta při každém otevření skládá znovu.

     Data se pod plochou mění jedině tažením páky, a to překreslí kresli()
     samo. Rám o ní neví a nepřekresluje ji: scénář se neukládá, je to
     myšlenkový pokus. */
  window.Etalon.plochy = window.Etalon.plochy || {};

  window.Etalon.plochy.scenarios = function () {
    var a = A();
    if (!a) return;
    var sablona = document.querySelector('template[data-plocha="scenarios"]');
    if (!sablona) return;
    var el = a.plachta('Scenarios', sablona.innerHTML);
    if (!el) return;
    if (el.parentNode) el.parentNode.classList.add('s-scenarios');
    rozbaleno = false;

    var pult = el.querySelector('.pult');
    if (pult) navazPult(el, pult);

    el.addEventListener('keydown', function (e) { klavesa(el, e); });

    el.addEventListener('click', function (e) {
      var t = e.target.closest('[data-akce]');
      if (!t) return;
      if (t.dataset.akce === 'vice') { rozbaleno = !rozbaleno; kresli(el); return; }
      if (t.dataset.akce === 'doNove') doNoveZakazky(el);
    });

    kresli(el);
  };
})();
