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

  // Šířka hlavice šoupátka. Musí sedět s .paka .hlavice v 28-scenarios.html:
  // dráha je o ni na obou koncích zkrácená, aby poloha hlavice a poloha
  // náplně měřily po téže stupnici. Když se změní jedno, musí se druhé taky.
  var HLAVICE = 14;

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
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /** Počet česky. Jedna poznámka, dvě poznámky, pět poznámek. */
  function kusy(n, jedna, dve, pet) {
    if (n === 1) return n + ' ' + jedna;
    if (n >= 2 && n <= 4) return n + ' ' + dve;
    return n + ' ' + pet;
  }

  function tydny(n) {
    if (n === 1) return 'týden';
    if (n >= 2 && n <= 4) return 'týdny';
    return 'týdnů';
  }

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
  // Pět pák ze zadání: vezmu zakázku, zdražím, ztratím klienta,
  // sjednám paušál, vezmu si volno. Každá umí čtyři věci: říct svou
  // polohu na dráze, vzít polohu zpátky, napsat hodnotu slovy
  // a vydat změnu pro scenar(). Nic víc o nich zbytek souboru neví,
  // takže šestá páka je jedna položka v tomhle poli a řádek
  // ve fragmentu, ne zásah do kreslení.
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
    return [{ id: '', jm: 'nikdo' }].concat(dotcitelni().map(function (k) {
      return { id: k.id, jm: k.jmeno };
    }));
  }

  var PAKY = [
    {
      klic: 'zakazka',
      min: 0, max: 300000, krok: 5000,
      slovy: function (v) { return v ? D.cislo(v) + ' Kč' : 'žádná'; },
      // Páka nese jen cenu. Vedle ní se posílal ještě odhad hodin
      // (cena dělená sazbou), ze kterého si scenar() dopočítával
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
      klic: 'sazba',
      // Doleva je sleva. Runway na ni umí odpovědět stejně dobře jako
      // na zdražení a je to otázka, která padne pokaždé, když se
      // nabídka někde zasekne na ceně.
      min: -20, max: 40, krok: 5,
      slovy: function (v) { return v ? (v > 0 ? '+' : '') + v + ' %' : 'beze změny'; },
      zmena: function (v) { return v ? { co: 'sazba', procent: v } : null; }
    },
    {
      klic: 'klient',
      volby: volbyKlientu,
      zmena: function (v) { return v ? { co: 'ztrataKlienta', klient: v } : null; }
    },
    {
      klic: 'pausal',
      min: 0, max: 30000, krok: 1000,
      slovy: function (v) { return v ? D.cislo(v) + ' Kč' : 'žádný'; },
      zmena: function (v) { return v ? { co: 'pausal', castka: v } : null; }
    },
    {
      klic: 'volno',
      min: 0, max: 8, krok: 1,
      slovy: function (v) { return v ? tydnu(v) : 'žádné'; },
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

  /** Poloha nuly, tedy místa, odkud se táhne náplň dráhy. U zdražení
      leží uprostřed, takže je na první pohled poznat sleva od zdražení
      bez toho, aby se četlo znaménko. */
  function nula(p, vb) {
    return vb ? 0 : mez((0 - p.min) / (p.max - p.min), 0, 1);
  }

  function slovy(p, v, vb) {
    if (!vb) return p.slovy(v);
    if (vb.length < 2) return 'není koho';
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
      pisMeridlo(el, x, slovo ? 'přes rok' : String(r.tydnu));
    }
    pis(el, kdo + 'Kdy', r.datum ? 'do ' + D.datumKratce(D.den(r.datum)) : '');
  }

  function obzorVeta(v) {
    var konec = ' Dál než dvanáct měsíců appka nevidí.';
    if (v.pred.tydnu === null && v.po.tydnu === null) {
      return 'Peníze do roka nedojdou ani teď, ani po scénáři. ' +
        'Rozdíl v týdnech se pak říct nedá.' + konec;
    }
    if (v.po.tydnu === null) {
      return 'Runway se z ' + tydnu(v.pred.tydnu) + ' protáhla za rok. ' +
        'O kolik přesně, appka neřekne.' + konec;
    }
    return 'Runway spadla pod rok, na ' + tydnu(v.po.tydnu) + '. ' +
      'O kolik se zkrátila, appka neřekne.' + konec;
  }

  function kresliMiru(el, v) {
    var znamo = v.rozdilTydnu !== null;
    ukaz(el, 'mira', znamo);
    ukaz(el, 'obzor', !znamo);

    if (!znamo) {
      // Která z těch dvou runwayí je za obzorem, rozhoduje o slově.
      // Když je za ním ta scénářová, scénář runway protáhl.
      pis(el, 'obzorSlovo', v.po.tydnu === null ? 'Přes rok' : 'Pod rok');
      pis(el, 'obzorVeta', obzorVeta(v));
      return;
    }

    P.odometr(q(el, 'rozdil'), (v.rozdilTydnu > 0 ? '+' : '') + v.rozdilTydnu);
    pis(el, 'jednotka', tydny(Math.abs(v.rozdilTydnu)));
    kresliKraj(el, 'pred', v.pred);
    kresliKraj(el, 'po', v.po);
  }

  // ============================================================
  // PRAVÍTKO
  //
  // Jedna rytá stupnice od dneška do roka a na ní dva vlásky. Úsek
  // mezi nimi je to hlavní číslo nakreslené: kolik týdnů se přidalo
  // nebo ubralo. Zisk je plná tuš, ztráta čárkovaný obrys.
  //
  // Když jedna runway leží za obzorem, vlásek dosedne na pravý kraj
  // a dostane klínek, ale úsek se nekreslí. Kreslila by se délka,
  // kterou nikdo nezná.
  // ============================================================

  function podil(t) { return t === null ? 1 : mez(t / OBZOR, 0, 1); }

  function naPolohu(x, p) { if (x) x.style.left = (p * 100) + '%'; }

  function kresliPravitko(el, v) {
    var a = podil(v.pred.tydnu);
    var b = podil(v.po.tydnu);
    naPolohu(q(el, 'vlasekPred'), a);
    var vp = q(el, 'vlasekPo');
    naPolohu(vp, b);
    if (vp) vp.classList.toggle('dal', v.po.tydnu === null);

    var u = q(el, 'usek');
    if (u) {
      u.hidden = v.rozdilTydnu === null;
      if (!u.hidden) {
        u.style.left = (Math.min(a, b) * 100) + '%';
        u.style.width = (Math.abs(b - a) * 100) + '%';
        u.classList.toggle('ztrata', v.rozdilTydnu < 0);
      }
    }

    function kolik(r) { return r.tydnu === null ? 'přes rok' : tydnu(r.tydnu); }
    var popis = 'Runway před scénářem ' + kolik(v.pred) + ', po něm ' + kolik(v.po);
    var pr = q(el, 'pravitko');
    if (pr && pr.getAttribute('aria-label') !== popis) pr.setAttribute('aria-label', popis);
  }

  // ============================================================
  // RYTÉ ŘÁDKY
  //
  // Dopad v korunách a pod ním varování ze scenar(). Varování nejsou
  // vykřičníky, jsou to věty o tom, co runway spočítat neumí: zakázka
  // nad kapacitu, zdražení u klienta, se kterým dělám roky, paušál,
  // který zatím nikdo nepodepsal. Runway o nich mlčí a mlčení je tady
  // lež, protože se člověk rozhoduje podle toho čísla.
  // ============================================================

  function dopadVeta(kc) {
    return kc > 0
      ? 'Do roka přiteče o ' + D.cislo(kc) + ' Kč víc.'
      : 'Do roka přiteče o ' + D.cislo(-kc) + ' Kč míň.';
  }

  function veta(trida, text) {
    return '<div class="veta' + (trida ? ' ' + trida : '') + '">' + esc(text) + '</div>';
  }

  function kresliReci(el, v, tazeno) {
    var radky = [];

    if (!tazeno) {
      radky.push(veta('', 'Zatím nic. Zatáhni za páku dole a číslo se přepočítá samo.'));
    } else if (v.dopadKc) {
      radky.push(veta('dopad', dopadVeta(v.dopadKc)));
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
        (rozbaleno ? 'Sbalit' : 'Celé znění' +
          (vs.length > 1 ? ', ' + kusy(vs.length, 'poznámka', 'poznámky', 'poznámek') : '')) +
        '</div>');
    }

    // Zatažená páka, která nehnula ničím, je taky odpověď. Prázdné místo
    // pod číslem by vypadalo, že se počítání nepovedlo.
    if (!radky.length) radky.push(veta('dopad', 'Na runwayi ani na penězích se tím nezmění nic.'));

    slozeni(q(el, 'reci'), radky.join(''));
  }

  // ============================================================
  // PULT
  //
  // Pět pák na jedné desce. Deska je jediný vystouplý předmět
  // obrazovky, páky z ní nevystupují: dráhy jsou do ní vyfrézované
  // a ven kouká jen hlavice šoupátka.
  //
  // Kreslí se jen polohy a hodnoty, nikdy se nepřepisuje obsah desky.
  // Přepis značek by pod prstem zabil prvek, na kterém drží tažení.
  // ============================================================

  function kresliPaky(el, s) {
    PAKY.forEach(function (p) {
      var radek = el.querySelector('[data-paka="' + p.klic + '"]');
      if (!radek) return;

      var vb = volby(p);
      var v = srovnej(p, s[p.klic], vb);
      s[p.klic] = v;

      var x = poloha(p, v, vb);
      var n = nula(p, vb);
      radek.style.setProperty('--p', x);
      radek.style.setProperty('--a', Math.min(n, x));
      radek.style.setProperty('--b', Math.max(n, x));

      var text = slovy(p, v, vb);
      var hod = radek.querySelector('.hod');
      if (hod && hod.textContent !== text) hod.textContent = text;

      // Páka na nule nekřičí. Kdyby měla plnou tuš pořád, vypadal by
      // pult, že je zatažených všech pět.
      radek.classList.toggle('nula', !p.zmena(v));
      // Páka bez stupnice. Prázdná kartotéka není chyba, ale hlavice,
      // kterou nejde nikam posunout, by lhala.
      radek.classList.toggle('mrtva', !!vb && vb.length < 2);

      radek.setAttribute('aria-valuemin', vb ? 0 : p.min);
      radek.setAttribute('aria-valuemax', vb ? Math.max(0, vb.length - 1) : p.max);
      radek.setAttribute('aria-valuenow', vb ? indexVolby(vb, v) : v);
      radek.setAttribute('aria-valuetext', text);
    });
  }

  /** Poloha prstu na dráze. Dráha je na obou koncích zkrácená o půlku
      hlavice, takže se počítá od jejího středu, ne od kraje řádku.
      Bez toho by se krajní hodnota nedala trefit vůbec. */
  function zPrstu(radek, e) {
    var r = radek.getBoundingClientRect();
    var siroko = r.width - HLAVICE;
    if (siroko <= 0) return null;
    return mez((e.clientX - r.left - HLAVICE / 2) / siroko, 0, 1);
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

    pult.addEventListener('pointerdown', function (e) {
      var radek = e.target.closest('[data-paka]');
      if (!radek || radek.classList.contains('mrtva')) return;
      vede = radek;
      radek.classList.add('tahne');
      // Páka pod prstem je zároveň ta, na kterou míří šipky. Bez tohohle
      // by se muselo napřed tabovat na to, na co už člověk sáhl.
      radek.focus();
      try { radek.setPointerCapture(e.pointerId); } catch (chyba) {}
      tahni(e);
    });

    pult.addEventListener('pointermove', tahni);

    function pust() {
      if (!vede) return;
      vede.classList.remove('tahne');
      vede = null;
    }
    pult.addEventListener('pointerup', pust);
    pult.addEventListener('pointercancel', pust);
  }

  /** Šipky po stupnici, Home a End na kraje. Appka si šipkami přepíná
      moduly, takže se z páky nesmí pustit dál: na ovladači znamenají
      krok, ne skok jinam. */
  function klavesa(el, e) {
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
  // přenášel i odhad, tedy cena dělená hodinovou sazbou; odešel
  // s evidencí hodin, protože to byl počet hodin, jen jinak pojmenovaný.
  // Opisovat cenu ručně z obrazovky, která ji má spočítanou, je přesně
  // ta otrava, na které osobní nástroje umírají.
  // ============================================================

  function doNoveZakazky(el) {
    var a = A();
    var s = stav(el);
    if (!a) return;
    if (!s.zakazka) { a.rekni('Zatáhni napřed za páku Zakázka'); return; }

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
    a.rekni('Cena ze scénáře');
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

    kresliPaky(el, s);

    // Páky dosednou na desku po sobě, ale jen při vstupu na obrazovku.
    // Deska se přitom nepřepisuje, takže tažení, které na ní zrovna
    // drží, se o nic nepřijde. Při aktualizaci by pult poskakoval pod
    // rukama, a kresli() běží při každém pohybu prstu po páce.
    priPrichodu(el, function () { P.lamely(el.querySelector('.pult')); });

    if (!maZustatek) return;

    kresliMiru(el, v);
    kresliPravitko(el, v);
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
