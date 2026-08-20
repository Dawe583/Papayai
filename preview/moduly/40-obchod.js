/* ============================================================
   Etalon, obchod. Etapa čtyři z docs/07-dodelani.md.

   Čtyři obrazovky: Clients, karta klienta, Proposals a Promises. Zkouška
   etapy zní "žádná nabídka neleží bez odpovědi déle než týden, aniž bych
   o tom věděl". Z toho plyne, co tenhle soubor dělá a co vědomě nedělá.

   Dělá pět věcí:

   1. Hlídá ticho. Nabídka bez odpovědi sedm dní se hlásí sama, stejnou
      lhůtou, jakou má hori() v data.js. Kdyby se lhůty rozešly, panel by
      hlásil ticho, které tenhle seznam nezná, a jedna z nich by lhala.
   2. Měří teplo vztahu. Dny od posledního kontaktu proti tomu, co si
      u mě klient nechal. Měsíc ticha u klienta za tři sta tisíc je
      zanedbání, u poptávky, která zatím nic nepřinesla, normální provoz.
      Jedna lhůta pro všechny by tenhle rozdíl zahodila.
   3. Ukazuje péči bez paušálu. Podle 08-cim-nahradit-cas.md je to
      nejlevnější příležitost, kterou appka zná, a stojí nula hodin kódu.
      Je to řádek na kartě, ne výzva: paušál je obchodní rozhodnutí,
      a vyrábět kolem něj naléhavost by znamenalo lhát o tom, že hoří.
   4. Říká, na čem stojí váha nabídky na Runway. Nabídka je jediná fáze,
      u které se zapisuje i to, co nevyšlo, takže jediná měřitelná.
      Kdy vlastní číslo nastoupí, musí být vidět, jinak se člověk dívá
      na výhled a neví, čí čísla čte.
   5. Drží sliby s termínem. Slib bez termínu neexistuje, proto se termín
      nevypisuje, ale vybírá ze čtyř lhůt: bez vybrané lhůty slib nevznikne.

   Nedělá stavbu nabídky z ceníku ani export dokumentu. 07-dodelani.md to
   v oddílu "Co škrtnout" vyškrtlo a sólo projekt umře na rozsah, ne na
   složitost. Nabídka je tady záznam o stavu, ne papír.

   Data se mění jedinou povolenou cestou, tedy přes zmen(). Clients,
   nabídky a sliby nemají v data.js vlastní úkony, tak si je tenhle soubor
   píše sám, ale tvar záznamu drží přesně podle osiva. Kdyby se pole
   rozešla, rozbije se export i migrace, ne jen obrazovka.

   Kresli() se smí spustit kolikrát chce a musí skončit vždycky stejně.
   Obsah se proto skládá do řetězce a zapisuje se, jen když se změnil.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  // Pohyb a zvuk jsou volitelné vrstvy. V sestavení jsou vždycky, ale
  // obrazovka se o ně nesmí opřít: bez nich má stav naskočit, ne zmizet.
  // Náhrady proto končí ve stejném stavu jako pohyb, jen okamžitě.
  var P = window.Etalon.pohyb || {
    odometr: function (el, t) { if (el) el.textContent = t; },
    cislo: function (el, t) { if (el) el.textContent = t; },
    zmena: function (el, t) { if (el) el.textContent = t; },
    kontrolka: function (el, sviti) { if (el) el.classList.toggle('off', !sviti); },
    zamackni: function () {},
    zamitni: function () {},
    najezd: function () {},
    lamely: function () {},
    bezPohybu: function () { return true; }
  };
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // Rám se skládá až za moduly, takže se hledá při každém použití.
  function A() { return window.Etalon.app; }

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
      změně dat. Přepisovat DOM naslepo by shodilo stisk pod prstem
      a rozjelo animace, které se hýbat nemají. */
  function slozeni(el, kod) {
    if (!el || el.dataset.slozeno === kod) return el;
    el.innerHTML = kod;
    el.dataset.slozeno = kod;
    return el;
  }

  /** Číslo se směrem. Nepřepisuje se celé, přestaví se jen ta část zápisu,
      která se opravdu změnila, a dosedne podle toho, jestli hodnota roste
      nebo klesá. Číslo, které zůstalo, se nehne. */
  function pisCislo(el, klic, text) {
    var x = p(el, klic);
    if (x) P.zmena(x, text);
    return x;
  }

  /** Číslo bez směru, tedy stav, u kterého nahoru a dolů nic neznamená:
      počet zakázek, úspěšnost, vzorek. Změněná číslice dosedne shora jako
      na vodoměru. */
  function pisTise(el, klic, text) {
    var x = p(el, klic);
    if (x) P.cislo(x, text);
    return x;
  }

  // ============================================================
  // POHYB SEZNAMU
  //
  // Tři věci, které si CSS samo nespustí: příchod plochy po řádcích,
  // řádek, který opravdu přibyl, a řádek, který se v pořadí přesunul.
  //
  // Přesun je tady důležitější než jinde v appce. Posun nabídky i
  // odškrtnutí slibu mění pořadí seznamu, takže by řádek bez pohybu
  // z jednoho místa zmizel a na druhém se objevil, což ruka nepřečte.
  // Řádek proto po přepsání seznamu odjede na svoje staré místo bez
  // přechodu a odtud dojede tam, kam patří: geometrie v klidu zůstává
  // beze změny, pohyb je jen v transformu.
  // ============================================================

  var PRESUN = 300;   // dojezd řádku na nové místo, pod stropem 0.45 s

  /** Co se má rozjet, až obrazovka dosedne, ne při každém překreslení.
      Rám kreslí a příchod obrazovky pouští hned za kreslením, takže se
      v kresli() o něm ještě neví. Fronta mikroúloh doběhne na konci téhož
      kroku, tedy už po příchodu a ještě před vykreslením snímku. */
  function priPrichodu(el, co) {
    if (!window.Promise) return;
    Promise.resolve().then(function () {
      var plocha = el.querySelector('.stage') || el;
      if (plocha.classList.contains('najezd')) co();
    });
  }

  /** Nová položka se do seznamu zasune shora. Třídu si nasazuje modul,
      takže si ji musí i sundat: výplň animace by na řádku zůstala ležet
      a příští přírůstek by se nespustil. */
  function zasun(radek) {
    if (!radek || P.bezPohybu()) return;
    radek.classList.add('prirustek');
    setTimeout(function () { radek.classList.remove('prirustek'); }, 380);
  }

  // Odškrtnutí slibu tady mívalo vlastní razítko, tedy třídu .prave na
  // řádku. Viselo na .chk .box z etalonu a ten řádek slibu od 20. srpna
  // nemá: je to .q-polozka se .q-zatrzitko z knihovny. Funkce se nikde
  // nevolala už předtím, takže po ní nezůstalo nic k opravě, jen tenhle
  // odstavec, aby ji nikdo nehledal.

  /** Kde který řádek stál, než se seznam přepsal. Měří se jen svislá
      poloha, seznam se hýbe po jedné ose. */
  function polohy(host) {
    var klice = host.dataset.klice ? host.dataset.klice.split('\n') : [];
    var mapa = {};
    if (klice.length !== host.childElementCount) return mapa;
    [].forEach.call(host.children, function (r, i) {
      mapa[klice[i]] = r.getBoundingClientRect().top;
    });
    return mapa;
  }

  /** Řádek dojede z místa, kde stál, na to, kde stojí teď. Skok zpátky
      se dělá bez přechodu a s vynuceným přepočtem, jinak by se s dojezdem
      slil a nebylo by vidět nic. */
  function dojedNaMisto(radek, odkud) {
    var d = odkud - radek.getBoundingClientRect().top;
    if (Math.abs(d) < 1) return;
    radek.style.transition = 'none';
    radek.style.transform = 'translate3d(0,' + d + 'px,0)';
    void radek.offsetHeight;
    radek.style.transition = 'transform ' + PRESUN + 'ms var(--ease)';
    radek.style.transform = '';
    setTimeout(function () { radek.style.transition = ''; }, PRESUN + 40);
  }

  // Kolik řádků smí přibýt po jednom. Když se vymění celý seznam, není to
  // přírůstek, ale jiný obsah, a ten přijede jako deska, viz najezd().
  var PRIRUSTKU = 3;

  /** Seznam, který ví, co v něm přibylo a co se v něm přesunulo. Skládá se
      jedním zápisem, protože přepisovat DOM po řádcích při každé změně dat
      by zahodilo stisk pod prstem, ale k zápisu si drží klíče řádků. Bez
      nich je přepsaný seznam jen jiný obrázek a nedá se poznat, jestli
      řádek přibyl, zmizel, nebo se jen posunul. */
  function seznam(host, radky, prazdneKod) {
    if (!host) return;
    var kod = radky.map(function (r) { return r.kod; }).join('') || prazdneKod || '';
    if (host.dataset.slozeno === kod) return;

    // Poprvé se nic nezasouvá ani nepřesouvá. V ploše do té chvíle leží
    // obsah z fragmentu, tedy návrhová pravda, a ta se vyměňuje celá.
    var prvni = host.dataset.klice === undefined;
    var stare = host.dataset.klice ? host.dataset.klice.split('\n') : [];
    var kde = (prvni || P.bezPohybu()) ? {} : polohy(host);
    var nove = radky.map(function (r) { return r.klic; });

    host.innerHTML = kod;
    host.dataset.slozeno = kod;
    host.dataset.klice = nove.join('\n');
    if (prvni || P.bezPohybu()) return;

    var pribylo = [];
    var zustalo = 0;
    nove.forEach(function (klic, i) {
      if (stare.indexOf(klic) < 0) { pribylo.push(i); return; }
      zustalo++;
      if (kde[klic] !== undefined) dojedNaMisto(host.children[i], kde[klic]);
    });
    if (!pribylo.length || pribylo.length > PRIRUSTKU) return;
    // Vyměnily se všechny řádky, tedy je to jiný obsah, ne přírůstek.
    if (!zustalo && stare.length) return;
    pribylo.forEach(function (i) { zasun(host.children[i]); });
  }

  /** Řádek, který appka potvrdila sama. Projede jím totéž ztmavnutí, jaké
      by pod ním nechal prst, aby bylo vidět, kterého se úkon týkal. */
  function potvrdRadek(el, klic, id) {
    var host = p(el, klic);
    if (!host) return;
    P.zamackni(host.querySelector('[data-id="' + id + '"]'));
  }

  /** Jména klientů a texty slibů píše uživatel, takže se do značek
      nesmí dostat syrová. */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function velke(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

  /** Iniciála do medailonku (.q-avatar). Nejvýš dvě písmena ze dvou
      prvních slov jména: víc se do kolečka o 40 bodech nevejde a tři
      písmena z něj dělají zkratku, ne značku. Barva se z jména neodvozuje,
      knihovna to zakazuje jmenovitě (knihovna.css, oddíl Podobizna):
      barevný hash by byl jediné místo v appce, kde se barva nevybírá
      podle významu, ale podle písmene. */
  function iniciala(jmeno) {
    var slova = String(jmeno || '').trim().split(/\s+/).filter(Boolean);
    if (!slova.length) return '?';
    var out = slova[0].charAt(0);
    if (slova.length > 1) out += slova[1].charAt(0);
    return out.toUpperCase();
  }

  /** Počet česky. Jedna nabídka, dvě nabídky, pět nabídek. */
  function kusy(n, jedna, dve, pet) {
    if (n === 1) return n + ' ' + jedna;
    if (n >= 2 && n <= 4) return n + ' ' + dve;
    return n + ' ' + pet;
  }

  function cislo(n) { return D.cislo(n || 0); }
  function kc(n) { return cislo(n) + ' Kč'; }

  /** Prázdný stav se značkou vlastního modulu. Třetí parametr kam je
      nepovinný: značka se bere doslova z D.MODULY, jen se zvětší,
      takže je to týž aparát jako v nabídce a liště. */
  function prazdno(nadpis, veta, kam) {
    var m = D.MODULY.filter(function (x) { return x.kam === kam; })[0] || {};
    return '<div class="prazdno">' +
      (m.ico ? '<svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true">' +
        m.ico + '</svg>' : '') +
      '<b>' + esc(nadpis) + '</b>' + esc(veta) + '</div>';
  }

  function radek(k, v, atr) {
    return '<div class="row"' + (atr || '') + '><span class="k">' + k +
      '</span><span class="v">' + v + '</span></div>';
  }

  /** Číslo z pole, do kterého se píše rukou. Mezery v tisících i tečky se
      ignorují, protože se částky opisují z nabídky tak, jak jsou napsané. */
  function zPole(v) {
    var c = String(v || '').replace(/[^0-9]/g, '');
    return c ? parseInt(c, 10) : 0;
  }

  /** První řádek zapsaného textu. Do jednořádkového pole se dá vložit
      odstavec a seznam by se tím rozjel do výšky. */
  function veta(text, strop) {
    var t = String(text || '').split('\n')[0].trim();
    return strop ? t.slice(0, strop) : t;
  }

  /** Id věci, na kterou se dívám. Rám ho drží v arg, ale při studeném
      startu z odkazu se obrazovka může kreslit dřív, než rám vznikne,
      takže se sáhne i do adresy. */
  function argument() {
    var a = A();
    if (a) return a.arg;
    return (location.hash || '').replace('#', '').split(':')[1] || null;
  }

  function noveId(predpona) {
    return predpona + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
  }

  function rekni(text) { var a = A(); if (a) a.rekni(text); }

  /** Překreslení bez zápisu do dat. Přehození filtru nic neukládá, je to
      poloha oka, ne stav přístroje, takže se o něm posluchači zmen()
      nedozvědí a obrazovku musí požádat sama. */
  function projev() { var a = A(); if (a) a.prekresli(); }

  /** Zamítnutí. Prvek zavrtí hlavou, ozve se chyba a řekne se proč.
      Tiché nic by znamenalo, že appka neví, co se stalo. */
  function odmitni(x, text) {
    P.zamitni(x);
    Z.cvak('chyba');
    rekni(text);
  }

  function dnuOd(datum) {
    if (!datum) return 0;
    return Math.round((D.dnes() - D.zDne(datum)) / D.DEN);
  }

  // ============================================================
  // ZÁPISY DO DAT
  // data.js má úkony na zakázky, čas a peníze, na klienty, nabídky
  // a sliby ne. Píšou se proto odsud, ale pořád jedinou povolenou cestou,
  // tedy přes zmen(): ta uloží a řekne to obrazovkám.
  // ============================================================

  function novyKlient(jmeno, odkud) {
    return D.zmen(function (d) {
      var id = noveId('k');
      d.klienti.push({
        id: id, jmeno: jmeno, ico: '', kontakt: '', odkud: odkud || 'ručně',
        mesto: '', poznamka: '', prvni: D.den(D.dnes())
      });
      return id;
    });
  }

  function upravKlienta(id, pole, hodnota) {
    D.zmen(function (d) {
      d.klienti.forEach(function (k) { if (k.id === id) k[pole] = hodnota; });
    });
  }

  /** Nová nabídka. Položky zůstávají prázdné: nabídka se tady nestaví
      z ceníku, jen se hlídá její stav. Pole ale musí existovat, aby tvar
      záznamu seděl na osivo. */
  function novaNabidka(klientId, cena) {
    return D.zmen(function (d) {
      var id = noveId('n');
      d.nabidky.push({
        id: id, klient: klientId, zakazka: null, cena: cena,
        stav: 'rozepsaná', odeslano: '', odpoved: null, duvod: '', polozky: [],
        // Nabídku posílá ten, kdo ji zakládá. Klient majitele nemá,
        // ten patří firmě, ne člověku, viz docs/14-tym.md.
        kdo: D.ja()
      });
      return id;
    });
  }

  /** Posun stavu nabídky. Datum se dopisuje sem, ne do obrazovky: hlídání
      ticha stojí na tom, kdy nabídka odešla, a to se nesmí dát obejít. */
  function posunNabidku(id, stav, duvod) {
    D.zmen(function (d) {
      d.nabidky.forEach(function (n) {
        if (n.id !== id) return;
        n.stav = stav;
        if (stav === 'odeslaná') {
          n.odeslano = D.den(D.dnes());
          n.odpoved = null;
          n.duvod = '';
        }
        if (stav === 'přijatá' || stav === 'odmítnutá') n.odpoved = D.den(D.dnes());
        if (stav === 'odmítnutá') n.duvod = duvod || '';
      });
    });
  }

  function novySlib(text, termin, komu) {
    return D.zmen(function (d) {
      var id = noveId('s');
      // Slíbil to ten, kdo u přístroje sedí. Ptát se na to při zápisu by
      // přidalo třetí krok tam, kde jsou schválně jen dva, a spadlo by
      // to na majitele stejně: přiřadit jinému se dá z řádku.
      d.sliby.push({ id: id, text: text, komu: komu || null, termin: termin,
                     splneno: false, kdo: D.ja() });
      return id;
    });
  }

  // ============================================================
  // KLIENT V ČÍSLECH
  // Nic se neukládá podruhé. Všechno, co karta ukazuje, se počítá ze
  // zakázek, plateb a záznamů času, takže to nemůže zastarat.
  // ============================================================

  function zakazkyKlienta(id) {
    return D.db.zakazky.filter(function (z) { return z.klient === id; });
  }

  /** Rejstřík zakázek klienta. Platby i záznamy času visí na zakázce,
      ne na klientovi, takže se přes něj musí projít při každém součtu. */
  function jehoZakazky(id) {
    var mapa = {};
    zakazkyKlienta(id).forEach(function (z) { mapa[z.id] = true; });
    return mapa;
  }

  /** Co u mě klient utratil. Ze zaplacených faktur, ne z cen zakázek:
      cena je dohoda, zaplaceno je fakt. */
  function utratil(id) {
    var jeho = jehoZakazky(id);
    return D.db.platby.reduce(function (a, x) {
      return (x.zaplaceno && jeho[x.zakazka]) ? a + x.castka : a;
    }, 0);
  }

  /** Jak platí. Otevřená faktura po splatnosti přebije všechno ostatní,
      protože to je stav, ne historie. Jinak rozhoduje průměrné zpoždění
      zaplacených faktur proti jejich splatnosti. */
  function plati(id) {
    var jeho = jehoZakazky(id);
    var poSplatnosti = 0, ceka = 0, zpozdeni = 0, pocet = 0;
    D.db.platby.forEach(function (x) {
      if (!jeho[x.zakazka] || !x.vystaveno) return;
      if (!x.zaplaceno) {
        ceka++;
        if (D.zDne(x.splatnost) < D.dnes()) poSplatnosti++;
        return;
      }
      zpozdeni += Math.round((D.zDne(x.zaplaceno) - D.zDne(x.splatnost)) / D.DEN);
      pocet++;
    });
    if (poSplatnosti) {
      return { text: kusy(poSplatnosti, 'faktura', 'faktury', 'faktur') + ' po splatnosti',
               pozde: true, stav: 'pozor' };
    }
    // Bez zaplacené faktury se o platební morálce nedá tvrdit nic, tak
    // štítek nedostane barvu. Zelený štítek nad nulou faktur by chválil
    // klienta za to, že mu ještě nic nepřišlo.
    if (!pocet) {
      return { text: ceka ? 'faktura čeká' : 'zatím nefakturováno',
               pozde: false, stav: '' };
    }
    var prumer = Math.round(zpozdeni / pocet);
    if (prumer < -1) return { text: 'platí dřív', pozde: false, stav: 'uspech' };
    if (prumer <= 3) return { text: 'platí včas', pozde: false, stav: 'uspech' };
    return { text: 'platí o ' + D.dnu(prumer) + ' později', pozde: false, stav: 'varovani' };
  }

  /** Poslední kontakt. Nikde se neukládá, skládá se ze stop, které po sobě
      klient v datech nechal: posun fáze, faktura, nabídka, zápis z hovoru.
      Zapsaná hodina bývala pátou stopou a odešla s evidencí hodin.
      Vlastní pole by znamenalo další věc, kterou musím ručně udržovat,
      a přesně na tom osobní nástroje umírají. */
  function posledniKontakt(k) {
    var jeho = jehoZakazky(k.id);
    var kdy = k.prvni || '';
    function novejsi(d) { if (d && d > kdy) kdy = d; }

    zakazkyKlienta(k.id).forEach(function (z) {
      (z.historie || []).forEach(function (h) { novejsi(h.kdy); });
    });
    D.db.platby.forEach(function (x) {
      if (!jeho[x.zakazka]) return;
      novejsi(x.vystaveno);
      novejsi(x.zaplaceno);
    });
    D.db.nabidky.forEach(function (n) {
      if (n.klient !== k.id) return;
      novejsi(n.odeslano);
      novejsi(n.odpoved);
    });
    D.db.zapisy.forEach(function (w) {
      if (jeho[w.vazba]) novejsi(D.den(new Date(w.cas)));
    });
    return kdy;
  }

  // Lhůta chladnutí ve dnech. Klient bez obratu má devadesát dní, ten,
  // kdo mi vydělal nejvíc, třicet. Mezi tím se přechází plynule podle
  // podílu na obratu, aby si stupnici nemusel nikdo nastavovat.
  var LHUTA_KLID = 90;
  var LHUTA_NEJ = 30;

  function nejvyssiObrat() {
    return D.db.klienti.reduce(function (a, k) {
      return Math.max(a, utratil(k.id));
    }, 0);
  }

  /** Teplo vztahu. Není to čas od kontaktu, je to čas od kontaktu proti
      tomu, co si u mě klient nechal. Plný sloupec je čerstvý kontakt,
      prázdný znamená ticho delší, než u tohohle klienta smí být. */
  function teplota(k, strop) {
    var kdy = posledniKontakt(k);
    var dnu = kdy ? Math.max(0, dnuOd(kdy)) : 0;
    var podil = strop > 0 ? Math.min(1, utratil(k.id) / strop) : 0;
    var lhuta = Math.round(LHUTA_KLID - (LHUTA_KLID - LHUTA_NEJ) * podil);
    return {
      kdy: kdy,
      dnu: dnu,
      lhuta: lhuta,
      teplo: Math.max(0, Math.min(1, 1 - dnu / lhuta))
    };
  }

  function popisTepla(t) {
    return 'Teplo vztahu, poslední kontakt ' + D.predDny(t.dnu) +
      ', lhůta ' + D.dnu(t.lhuta);
  }

  /** Štítek tepla vztahu (.q-chip). Barva v něm znamená jedinou věc,
      totiž kolik z lhůty ticha je pryč: bez barvy do poloviny, varování
      za polovinou, pozor po lhůtě. Počet dní stojí ve štítku vždycky,
      barva nenese údaj sama, a je to týž požadavek, kvůli kterému
      u pruhu stojí i číslo. */
  function stitekTepla(t) {
    var tridy = 'q-chip mala';
    if (t.teplo <= 0) tridy += ' pozor';
    else if (t.teplo < 0.5) tridy += ' varovani';
    return '<span class="' + tridy + '">' + esc(velke(D.predDny(t.dnu))) + '</span>';
  }

  /** Štítek platební morálky. Barva je stav, ne nálada: pozor po
      splatnosti, úspěch při placení včas nebo dřív, varování při
      opakovaném zpoždění, bez barvy tam, kde se ještě nic neměřilo. */
  function stitekPlateb(j) {
    return '<span class="q-chip mala' + (j.stav ? ' ' + j.stav : '') + '">' +
      esc(velke(j.text)) + '</span>';
  }

  /** Barva stálého štítku ve značkách. Přehazuje se po třídách, ne
      přepsáním celé značky: štítek nad hlavním číslem je stálý prvek
      a přepsaná značka by pokaždé znovu spustila jeho příchod. Text
      píše volající, protože v Nabídkách a ve Slíbeno znamená každý
      štítek něco jiného. */
  function barvaStitku(el, barva) {
    if (!el) return;
    el.classList.remove('varovani', 'pozor', 'uspech');
    if (barva) el.classList.add(barva);
  }

  // Kolik stop se na osu vypíše. Pět je tolik, kolik se vejde do rozbalené
  // karty, aniž by osa přerostla seznam zakázek nad sebou; starší stopy
  // nezmizí z dat, jen se na kartu nekreslí.
  var STOP_STROP = 5;

  /** Stopy klienta na časovou osu (.q-osa). Nikde se neukládají, skládají
      se z toho, co appka beztak vede: posun fáze, faktura, nabídka, zápis
      z hovoru. Je to táž hromádka dat, ze které počítá posledniKontakt()
      výš, jen se čte celá, ne jen její maximum. Vlastní tabulka historie
      by znamenala další věc, kterou musím ručně udržovat. */
  function stopy(k) {
    var jeho = jehoZakazky(k.id);
    var out = [];
    function pridej(kdy, co) { if (kdy && co) out.push({ kdy: kdy, co: co }); }

    zakazkyKlienta(k.id).forEach(function (z) {
      (z.historie || []).forEach(function (h, i) {
        // První řádek historie není posun, je to založení zakázky.
        pridej(h.kdy, (i === 0 ? 'Zakázka ' + (z.cislo || '') + ' založena'
                               : 'Fáze ' + (D.FAZE[h.faze] || '') + ', ' + (z.cislo || '')));
      });
    });
    D.db.platby.forEach(function (x) {
      if (!jeho[x.zakazka]) return;
      pridej(x.vystaveno, 'Faktura vystavena');
      pridej(x.zaplaceno, 'Faktura zaplacena');
    });
    D.db.nabidky.forEach(function (n) {
      if (n.klient !== k.id) return;
      pridej(n.odeslano, 'Nabídka odeslána');
      pridej(n.odpoved, 'Nabídka ' + (n.stav || ''));
    });
    D.db.zapisy.forEach(function (w) {
      if (jeho[w.vazba]) pridej(D.den(new Date(w.cas)), 'Zápis z hovoru');
    });

    out.sort(function (a, b) { return a.kdy < b.kdy ? 1 : (a.kdy > b.kdy ? -1 : 0); });
    return out.slice(0, STOP_STROP);
  }

  /** Řádky osy. Nejnovější stopa je nahoře a jen ona nese tečku v akcentu,
      protože to je stav, ne historie. Poslední řádek nemá čáru pod sebou:
      osa končí u nejstarší stopy, ne ve vzduchu. */
  function osaRadky(radky) {
    if (!radky.length) {
      return '<div class="q-osa-radek">' +
        '<div class="q-osa-sloupec"><i class="q-osa-bod"></i></div>' +
        '<div class="q-osa-obsah"><div class="co muted">Zatím se nic nedělo</div></div></div>';
    }
    return radky.map(function (r, i) {
      return '<div class="q-osa-radek' + (i === 0 ? ' ted' : '') + '">' +
        '<div class="q-osa-sloupec"><i class="q-osa-bod"></i>' +
        (i < radky.length - 1 ? '<i class="q-osa-cara"></i>' : '') + '</div>' +
        '<div class="q-osa-obsah">' +
        '<div class="cas">' + esc(velke(D.predDny(dnuOd(r.kdy)))) + '</div>' +
        '<div class="co">' + esc(r.co) + '</div></div></div>';
    }).join('');
  }

  function osaKod(radky) {
    return '<div class="q-osa mt1">' + osaRadky(radky) + '</div>';
  }

  // ============================================================
  // PÉČE A PAUŠÁL
  //
  // Zakázka ve fázi péče drží pole pausal, nula znamená nesjednaný.
  // Podle 08-cim-nahradit-cas.md jsou dva klienti po pěti tisících
  // měsíčně 120 000 Kč jistého ročně, tedy víc než celá úspora appky.
  // Appka na tom umí pomoct jedním řádkem a víc dělat nemá: sjednat
  // paušál je obchodní rozhodnutí, ne funkce.
  // ============================================================

  /** Zakázky v péči po klientech, a k tomu, kolik jich je bez paušálu.
      Kdo je bez paušálu, rozhoduje data.js. Kdyby si to karta počítala
      sama, rozešlo by se to s tím, co do výhledu pouští pipeline(). */
  function pecePodleKlienta() {
    var bez = {};
    D.peceBezPausalu().forEach(function (z) { bez[z.id] = true; });
    var mapa = {};
    D.vPeci().forEach(function (z) {
      var r = mapa[z.klient] || (mapa[z.klient] = { pocet: 0, bez: 0, pausal: 0 });
      r.pocet++;
      if (bez[z.id]) r.bez++;
      else r.pausal += z.pausal;
    });
    return mapa;
  }

  /** Položka péče na kartě, .q-polozka z knihovny. Když paušál chybí, je
      to příležitost a vedle ní sloveso ve štítku. Když je sjednaný, řekne
      se kolik: mizející položka by po sjednání vypadala, jako by se nic
      nestalo. Sloveso má akcent, protože akcent v appce znamená akci, a je
      to jediná akce, která na zavřené kartě je. */
  function radekPece(k, r) {
    if (!r) return '';
    var co = r.bez
      ? (r.pocet > 1
          ? kusy(r.bez, 'zakázka', 'zakázky', 'zakázek') + ' v péči bez paušálu'
          : 'Péče bez paušálu')
      : 'Paušál ' + kc(r.pausal) + ' měsíčně';
    return '<button class="q-polozka klik pausal" data-akce="pausal" data-id="' +
      esc(k.id) + '">' +
      '<span class="telo">' + esc(co) + '</span>' +
      '<span class="akce"><span class="q-chip mala akcent">' +
      (r.bez ? 'Sjednat' : 'Změnit') + '</span></span></button>';
  }

  /** Zápis paušálu. Jde přes zmen(), takže to Runway uvidí hned:
      pipeline() z paušálu skládá dvanáct měsíčních plateb dopředu. */
  function nastavPausal(id, castka) {
    D.zmen(function (d) {
      d.zakazky.forEach(function (z) { if (z.id === id) z.pausal = castka; });
    });
  }

  /** Jedno pole, protože paušál je jedno číslo. Roční částka se řekne
      v hlášce, ne na kartě: na kartě by z ní byla reklama na vlastní
      appku, v hlášce je to odpověď na to, co jsem právě udělal. */
  function zeptejSeNaPausal(z) {
    var a = A();
    if (!a || !z) return;
    var kdo = D.jmenoKlienta(z.klient) || z.nazev;
    a.dialog('Paušál, ' + esc(kdo),
      z.pausal ? 'Teď ' + kc(z.pausal) + ' měsíčně' : 'Kolik měsíčně, v korunách',
      function (text) {
        var castka = zPole(text);
        if (!castka) { rekni('Paušál bez částky není paušál'); return; }
        nastavPausal(z.id, castka);
        Z.cvak('cedule');
        rekni(kc(castka) + ' měsíčně, ' + kc(castka * 12) + ' ročně');
      });
  }

  /** Klient může mít v péči víc zakázek. Když má jednu, neptám se která. */
  function sjednejPausal(klientId) {
    var a = A();
    var jeho = D.vPeci().filter(function (z) { return z.klient === klientId; });
    if (!a || !jeho.length) return;
    if (jeho.length === 1) { zeptejSeNaPausal(jeho[0]); return; }
    a.vyber('U které zakázky', jeho.map(function (z) {
      return {
        nadpis: esc(z.cislo + ' ' + z.nazev),
        pod: z.pausal ? kc(z.pausal) + ' měsíčně' : 'bez paušálu',
        id: z.id
      };
    }), function (v) { zeptejSeNaPausal(D.zakazka(v.id)); });
  }

  // ============================================================
  // KARTOTÉKA
  // Krabice s kartami. Karta je .q-karta z knihovny, tedy MUI Card na
  // elevaci 1, a karet smí být kolik potřeba: pravidlo "nejvýš jeden
  // vystouplý předmět na obrazovku" zrušila doktrína 20. srpna
  // (03-design.md, tabulka zrušených pravidel), protože všechny karty
  // stojí na téže úrovni elevace.
  // ============================================================

  /** Pořadí v krabici není abeceda. Nahoře je ten, u koho ticho stojí
      nejvíc, tedy nejchladnější karta. Při stejném chladu rozhoduje obrat:
      u toho, kdo mi vydělal víc, je ticho dražší. */
  function poradiKaret() {
    var strop = nejvyssiObrat();
    return D.db.klienti.map(function (k) {
      return { k: k, t: teplota(k, strop), obrat: utratil(k.id) };
    }).sort(function (a, b) {
      if (a.t.teplo !== b.t.teplo) return a.t.teplo - b.t.teplo;
      return b.obrat - a.obrat;
    });
  }

  // Která karta je rozbalená. Vždycky nejvýš jedna, a drží se to v paměti
  // modulu, ne v datech: rozbalení je poloha ruky nad krabicí, ne vlastnost
  // klienta, a po zavření appky se má krabice zavřít taky. Do db by to
  // navíc přibylo jako desáté pole, které nemá co dělat v záloze ani ve
  // frontě na server.
  var rozbalena = null;

  /** Tělo rozbalené karty, .q-karta-telo z knihovny. Pořadí je přenesené
      z bývalého Detailu klienta: dvě čísla, jak platí, další krok, zakázky,
      časová osa a kontakt s tlačítkem. Tři třídy růstu, které tělo na
      obrazovce mělo, se zahodily, protože v kartě není co roztahovat:
      výšku drží obsah, ne displej.

      Platební morálka se počítá jen tady, tedy jen pro rozbalenou kartu.
      Je to průchod přes všechny faktury klienta a na zavřené kartě by se
      počítal pro každou kartu v krabici při každém překreslení, aniž by
      to bylo vidět.

      Prázdný seznam zakázek je tady jeden potlačený řádek, ne prázdný stav
      se značkou modulu: prázdno uvnitř karty odpovídá na otázku o jednom
      klientovi, ne o celé obrazovce, a kresba značky by z řádku udělala
      třetinu karty. */
  function teloKarty(k) {
    var utraceno = cislo(utratil(k.id));
    var uzke = utraceno.replace(/[^0-9]/g, '').length >= 7 ? ' uzke' : '';
    var jeho = radkyZakazek(k);
    return '<div class="q-karta-telo">' +
      '<div class="stats divided">' +
      '<div class="stat"><div class="n tab' + uzke + '">' + esc(utraceno) + '</div>' +
      '<span class="lbl">Utratil</span></div>' +
      '<div class="stat"><div class="n tab">' + zakazkyKlienta(k.id).length + '</div>' +
      '<span class="lbl">Zakázky</span></div>' +
      '</div>' +
      '<div class="hstack mt3">' + stitekPlateb(plati(k.id)) + '</div>' +
      '<div class="pair mt3"><span class="lbl">Další krok</span>' +
      '<div class="txt">' + esc(dalsiKrok(k)) + '</div></div>' +
      '<span class="lbl mt3">Zakázky</span>' +
      // Řádky jsou 44 bodů, ne hustých 36: každý vede na zakázku, takže je
      // to cíl dotyku a ten má podle doktríny (03-design.md, Přístupnost
      // bod 9) 44 bodů.
      '<div class="list">' +
      (jeho.length
        ? jeho.map(function (r) { return r.kod; }).join('')
        : radek('<span class="muted">Zatím žádná zakázka</span>', '')) +
      '</div>' +
      '<span class="lbl mt3">Co se dělo</span>' +
      osaKod(stopy(k)) +
      '<div class="hstack between mt3">' +
      '<a class="kontaktni" data-akce="kontakt" data-id="' + esc(k.id) + '"' +
      (k.kontakt ? ' href="mailto:' + esc(k.kontakt) + '"' : '') + '>' +
      '<span class="lbl">Napsat</span>' +
      '<span class="adresa">' + esc(k.kontakt || 'Doplnit kontakt') + '</span></a>' +
      '<button class="q-btn tichy" data-akce="slib" data-id="' + esc(k.id) + '">Slíbit</button>' +
      '</div>' +
      // Sklopná krytka nad spínačem odešla s metaforou přístroje
      // (03-design.md, tabulka Co se stalo se starými předměty). Nevratná
      // akce se teď ptá ve vysunuté ploše, viz smazKlienta().
      '<div class="hstack mt3">' +
      '<button class="q-btn obrys pozor" data-akce="smazKlienta" data-id="' +
      esc(k.id) + '">Smazat kartu</button></div>' +
      '</div>';
  }

  /** Karta klienta. Čtyři součástky z knihovny a nic vlastního: karta
      (.q-karta), osoba s medailonkem (.q-osoba), štítek tepla (.q-chip)
      a pruh (.q-pruh). Do 20. srpna si tenhle modul kreslil vlastní
      kartu vytlačenou do papíru a vlastní teploměr s baňkou; zapuštění
      i metafora přístroje 20. srpna skončily (03-design.md). */
  function karta(x, pece) {
    var k = x.k;
    var kde = k.mesto ? ', ' + k.mesto : '';
    var pausal = radekPece(k, pece);
    var otevrena = k.id === rozbalena;
    var puvod = esc(velke(k.odkud || 'neznámo odkud') + kde);
    return '<div class="q-karta karta' + (pausal ? ' pece' : '') +
      (otevrena ? ' otevrena' : '') +
      '" data-akce="rozbal" data-id="' + esc(k.id) + '"' +
      ' aria-expanded="' + (otevrena ? 'true' : 'false') + '">' +
      '<div class="q-karta-hlava">' +
      '<span class="q-osoba">' +
      '<span class="q-avatar">' + esc(iniciala(k.jmeno)) + '</span>' +
      '<span class="telo"><span class="jmeno">' + esc(k.jmeno) + '</span>' +
      '<span class="popis">' + puvod + '</span></span></span>' +
      stitekTepla(x.t) +
      '</div>' +
      '<div class="q-pruh vztah" role="img" aria-label="' + esc(popisTepla(x.t)) + '">' +
      '<i class="dil" style="--hodnota:' + (x.t.teplo * 100).toFixed(1) + '%"></i>' +
      '</div>' + (otevrena ? teloKarty(k) : '') + pausal + '</div>';
  }

  /** Rozbalení a zabalení. Rozbalená je vždycky nejvýš jedna karta: dvě
      pod sebou dají v rámečku galerie přes osm set bodů obsahu na plochu
      vysokou pět set a člověk ztratí přehled, ve které kartě zrovna čte. */
  function rozbal(id) {
    rozbalena = rozbalena === id ? null : id;
    Z.cvak(rozbalena ? 'kov' : 'guma');
    projev();
  }

  // Odkud klienti chodí. Krátký seznam schválně: po roce je z něj jediné
  // číslo, které řekne, kam má smysl dávat energii, a to jde přečíst jen
  // tehdy, když se stejná věc pokaždé jmenuje stejně.
  var ODKUD = ['doporučení', 'formulář na webu', 'osobně', 'LinkedIn', 'jinak'];

  /** Nová karta ve dvou krocích. Jméno a odkud přišel, nic víc: IČO a sídlo
      doplní ARES, až bude, a bez nich karta funguje. Karta vzniká hned po
      jménu, takže se zavřením druhého kroku nic neztratí.

      Po založení se rovnou otevře, protože nová karta je v krabici ta
      nejteplejší, tedy úplně dole, a hledat ji po založení očima by byla
      přesně ta otrava, na které osobní nástroje umírají. */
  function novaKarta() {
    var a = A();
    if (!a) return;
    a.dialog('Nový klient', 'Jméno firmy', function (text) {
      var jmeno = veta(text, 60);
      if (!jmeno) { rekni('Bez jména to není karta'); return; }
      var id = novyKlient(jmeno, 'ručně');
      Z.cvak('cedule');
      // Karta se otevře na místě, ne na jiné obrazovce: detail se do
      // kartotéky sloučil. Nová karta je v krabici ta nejteplejší, tedy
      // úplně dole, a hledat ji po založení očima by byla přesně ta
      // otrava, na které osobní nástroje umírají.
      rozbalena = id;
      projev();
      a.vyber('Odkud přišel', ODKUD.map(function (o) {
        return { nadpis: velke(o), odkud: o };
      }), function (v) {
        upravKlienta(id, 'odkud', v.odkud);
        Z.cvak('kov');
      });
    });
  }

  O.klienti = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        var akce = b.dataset.akce;
        if (akce === 'novy') { novaKarta(); return; }
        if (akce === 'pausal') {
          // Řádek péče leží uvnitř karty, která se rozbaluje. Bez zastavení
          // by jedno ťuknutí otevřelo dialog a pod ním rozbalilo kartu.
          e.stopPropagation();
          sjednejPausal(b.dataset.id);
          return;
        }
        // Úkony uvnitř rozbalené karty. Vyhrává vnitřní cíl: closest vrátí
        // ten bližší, takže se ťuknutím na Slíbit ani na kontakt karta
        // nezavře.
        if (akce === 'slib') {
          var k = D.klient(b.dataset.id);
          if (k) zeptejSeNaSlib(k.id, k.jmeno);
          return;
        }
        if (akce === 'kontakt') {
          // Bez adresy nemá odkaz kam vést, tak se z něj stane pozvánka
          // ji doplnit. Prázdné pole je práce, ne stav, kterým se dá projít.
          if (!b.getAttribute('href')) { e.preventDefault(); dopisKontakt(b.dataset.id); }
          return;
        }
        if (akce === 'smazKlienta') { smazKlienta(b.dataset.id); return; }
        if (akce !== 'rozbal') return;
        // Uvnitř rozbalené karty stojí řádky zakázek. Ty obsluhuje rám
        // appky, ne tenhle modul, takže na nich closest žádné bližší
        // data-akce nenajde a dosáhl by až na kartu samotnou. Ťuknutí do
        // zakázky kartu zavřít nesmí. Sklopná krytka tady stála do
        // 20. srpna a odešla s metaforou přístroje; mazání se teď ptá
        // vysunutou plochou a nese vlastní data-akce, takže na ně closest
        // sedne dřív.
        if (e.target.closest('[data-go]')) return;
        rozbal(b.dataset.id);
      });
    },

    kresli: function (el) {
      var karty = poradiKaret();
      var pece = pecePodleKlienta();
      pisCislo(el, 'pocet', String(karty.length));
      // Kartotéka se řadí podle chladu, takže se pořadí mění samo od sebe,
      // jak dny běží. Karta proto na nové místo dojede, nepřeskočí: je to
      // krabice s kartami, a v té se karta přendá rukou.
      seznam(p(el, 'seznam'), karty.map(function (x) {
        return { klic: x.k.id, kod: karta(x, pece[x.k.id]) };
      }), prazdno(
        'Zatím tu není žádný klient',
        'Karta vznikne sama, když založíš zakázku. Přidat se dá i tady, ' +
        'třeba když je zatím jen o čem mluvit.', 'klienti'));

      // Karty dosednou po sobě jen při vstupu na obrazovku. Při aktualizaci
      // se hýbe ta, které se úkon týkal, ne celá krabice.
      priPrichodu(el, function () { P.lamely(p(el, 'seznam')); });
    }
  };

  // ============================================================
  // KARTA KLIENTA
  // Odpověď na jednu otázku: mám se ozvat, a s čím.
  // ============================================================

  function klientVDetailu() { return D.klient(argument()); }

  /** Další krok. Slib s nejbližším termínem má přednost před krokem
      zakázky: slib je závazek vůči člověku, krok je poznámka pro mě. */
  function dalsiKrok(k) {
    var jeho = D.db.sliby.filter(function (s) {
      return !s.splneno && s.komu === k.id && s.termin;
    }).sort(function (a, b) { return a.termin < b.termin ? -1 : 1; });
    if (jeho.length) return veta(jeho[0].text) + ', ' + D.zbyva(jeho[0].termin);

    var prace = zakazkyKlienta(k.id).filter(function (z) {
      return z.faze < 6 && z.dalsiKrok;
    });
    if (prace.length) return prace[0].dalsiKrok;
    return 'Nic nečeká. Ozvat se dřív, než vychladne.';
  }

  // Delší seznam se nekrátí písmem, ale počtem řádků. Zbytek se sečte do
  // jednoho řádku, aby karta zůstala kartou a ne výpisem.
  var ZAKAZEK_STROP = 5;

  /** Zakázky klienta jako řádky s klíčem. Klíč nese i souhrnný řádek na
      konci, aby se při zapsané zakázce nepohnul jako přírůstek: přibyla
      zakázka nad ním, ne on. */
  function radkyZakazek(k) {
    var jeho = zakazkyKlienta(k.id).slice().sort(function (a, b) {
      return b.cislo.localeCompare(a.cislo);
    });
    var out = jeho.slice(0, ZAKAZEK_STROP).map(function (z) {
      // U čerstvé poptávky cena ještě není, a po škrtu hodin ji nemá ani
      // bývalá hodinovka, které se nedalo z čeho dopočítat. Místo nuly,
      // která by vypadala jako práce zadarmo, stojí fáze.
      var hodnota = z.cena
        ? '<span class="tab">' + cislo(z.cena) + '</span>'
        : '<span class="muted">' + esc(D.FAZE[z.faze]) + '</span>';
      return {
        klic: z.id,
        kod: radek(esc(z.cislo + ' ' + z.nazev), hodnota,
                   ' data-go="zakazka" data-id="' + esc(z.id) + '"')
      };
    });
    if (jeho.length > ZAKAZEK_STROP) {
      out.push({
        klic: 'dalsi',
        kod: radek('<span class="muted">a další</span>',
                   '<span class="muted">' + (jeho.length - ZAKAZEK_STROP) + '</span>')
      });
    }
    return out;
  }

  /** Kontakt. Bez adresy nemá odkaz kam vést, tak se z něj stane pozvánka
      ji doplnit. Prázdné pole je práce, ne stav, kterým se dá projít. */
  function kresliKontakt(el, k) {
    var odkaz = p(el, 'mail');
    pis(el, 'adresa', k.kontakt || 'Doplnit kontakt');
    if (!odkaz) return;
    if (k.kontakt) odkaz.setAttribute('href', 'mailto:' + k.kontakt);
    else odkaz.removeAttribute('href');
    odkaz.title = k.kontakt ? 'Napsat na ' + k.kontakt : 'Kontakt zatím není';
  }

  /** Doplnění kontaktu. Id je nepovinné: z rozbalené karty v kartotéce
      přijde, protože karet je na desce víc, z obrazovky detailu ne, tam
      se klient bere z argumentu pohledu. */
  function dopisKontakt(id) {
    var k = id ? D.klient(id) : klientVDetailu();
    var a = A();
    if (!k || !a) return;
    a.dialog('Kontakt', 'Mail na klienta', function (text) {
      var adresa = veta(text, 80);
      if (!adresa) return;
      upravKlienta(k.id, 'kontakt', adresa);
      Z.cvak('cedule');
      rekni('Kontakt doplněn');
    });
  }

  /** Smazat kartu klienta.

      Do dneška to appka neuměla vůbec. Jediná mazací akce v celé appce
      byla smaz na detailu zakázky, takže se karta dala založit a nedala
      odstranit, a kdo si při zkoušení vyrobil pět kartiček, měl je tam
      napořád.

      CO SE MAŽE A CO NE, stejnou zásadou jako u mazání zakázky
      v 10-cas.js: maže se karta, nic víc. Zakázky a nabídky se jen
      odvazují, protože ta práce se stala a to jednání proběhlo, i když
      protějšek z přístroje zmizel. Smazat s klientem i jeho zakázky by
      znamenalo, že jedno ťuknutí bere vystavené faktury a historii
      obchodu, a to je moc na součástku, která se ovládá jedním
      spínačem.

      Kolik věcí se odvázalo, se říká nahlas. Odvázaná zakázka je totiž
      pořád v Jobs, jen bez jména klienta, a kdo to neví, hledá ji
      zbytečně u karty. Tichý následek je ten, který člověk objeví
      za měsíc a nepozná, co ho způsobilo.

      Odkud se maže, poznává funkce podle argumentu. Z rozbalené karty
      v kartotéce se nemá kam vracet, tak se karta jen zavře a krabice
      překreslí; z obrazovky detailu se vrací šipkou zpátky, protože ta
      obrazovka po smazání nemá co ukázat.

      JAK SE PTÁ. Do 20. srpna nad spínačem seděla sklopná krytka, tedy
      předmět z metafory přístroje. Metafora skončila (03-design.md,
      tabulka Co se stalo se starými předměty říká u krytky "Dialog
      s potvrzením"), takže se ptá vysunutá plocha s výběrem, tedy táž
      součástka, kterou se v appce potvrzuje všechno ostatní. Bezpečná
      odpověď zůstala stejná: zavřením plochy se nesmaže nic, přesně jako
      se nesmazalo nic pod sklopeným víkem. */
  function smazKlienta(zKartoteky) {
    var k = zKartoteky ? D.klient(zKartoteky) : klientVDetailu();
    var a = A();
    if (!k || !a) return;
    a.vyber('Smazat kartu ' + esc(k.jmeno), [
      { nadpis: 'Ano, smazat', pod: 'zakázky a nabídky zůstanou', ano: true },
      { nadpis: 'Nechat', pod: 'nic se nestane', ano: false }
    ], function (v) {
      if (v.ano) provedSmazani(k, zKartoteky);
    });
  }

  /** Samotné smazání. Odděleně od ptaní, aby se dalo přečíst, co se
      doopravdy stane s daty, bez plochy a tlačítek okolo. */
  function provedSmazani(k, zKartoteky) {
    var id = k.id;
    var jmeno = k.jmeno;
    var zakazek = 0;
    var nabidek = 0;
    D.zmen(function (d) {
      d.klienti = d.klienti.filter(function (x) { return x.id !== id; });
      (d.zakazky || []).forEach(function (z) {
        if (z && z.klient === id) { z.klient = ''; zakazek++; }
      });
      (d.nabidky || []).forEach(function (n) {
        if (n && n.klient === id) { n.klient = ''; nabidek++; }
      });
    });
    Z.cvak('mechanika');
    var veta = 'Karta ' + jmeno + ' smazána';
    if (zakazek) {
      veta += ', ' + zakazek + ' ' +
        (zakazek === 1 ? 'zakázka zůstala' :
         zakazek < 5 ? 'zakázky zůstaly' : 'zakázek zůstalo') + ' bez klienta';
    }
    if (nabidek) {
      veta += (zakazek ? ' a ' : ', ') + nabidek + ' ' +
        (nabidek === 1 ? 'nabídka' : nabidek < 5 ? 'nabídky' : 'nabídek') + ' taky';
    }
    rekni(veta);
    if (zKartoteky) { rozbalena = null; projev(); return; }
    A().zpet();
  }

  O.klient = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var odkaz = e.target.closest('[data-p="mail"]');
        if (odkaz && !odkaz.getAttribute('href')) { e.preventDefault(); dopisKontakt(); return; }
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        if (b.dataset.akce === 'slib') {
          var k = klientVDetailu();
          if (k) zeptejSeNaSlib(k.id, k.jmeno);
        }
        if (b.dataset.akce === 'smazKlienta') smazKlienta();
      });
    },

    kresli: function (el) {
      var k = klientVDetailu();
      var telo = p(el, 'telo');
      var chybi = p(el, 'chybi');
      if (telo) telo.hidden = !k;
      if (chybi) chybi.hidden = !!k;
      if (!k) return;

      var t = teplota(k, nejvyssiObrat());
      var jakPlati = plati(k.id);
      var utraceno = utratil(k.id);

      pis(el, 'jmeno', k.jmeno);
      pis(el, 'znak', iniciala(k.jmeno));
      pis(el, 'odkud', velke(k.odkud || 'neznámo odkud') + (k.mesto ? ', ' + k.mesto : ''));

      // Štítek platební morálky. Barva se přehazuje po třídách, ne
      // přepsáním celé značky: štítek je stálý prvek a přepsaná značka by
      // pokaždé znovu spustila jeho příchod.
      var stav = pis(el, 'plati', velke(jakPlati.text));
      if (stav) {
        stav.classList.remove('pozor', 'uspech', 'varovani');
        if (jakPlati.stav) stav.classList.add(jakPlati.stav);
      }

      // Pruh tepla je stálý prvek, ne přepisovaná značka, takže díl
      // dojede plynule; přechod na šířce drží .q-pruh > .dil v pohyb.css.
      var teplomer = p(el, 'teplomer');
      if (teplomer) {
        teplomer.setAttribute('aria-label', popisTepla(t));
        var dil = teplomer.querySelector('.dil');
        if (dil) dil.style.setProperty('--hodnota', (t.teplo * 100).toFixed(1) + '%');
      }

      // Štítek posledního kontaktu nese tutéž barvu jako v kartotéce,
      // protože je to týž údaj a dvě stupnice na jednu věc by lhaly.
      var kdy = pis(el, 'kontakt', velke(D.predDny(t.dnu)));
      if (kdy) {
        kdy.classList.remove('pozor', 'varovani');
        if (t.teplo <= 0) kdy.classList.add('pozor');
        else if (t.teplo < 0.5) kdy.classList.add('varovani');
      }

      // Utraceno roste, tak se přestaví jen ta část zápisu, která se
      // změnila, a dosedne zespodu: kolo se otočilo nahoru. Počet zakázek
      // je stav, u něj nahoru a dolů nic neznamená. Třetí statistika
      // Hodin odešla s evidencí hodin, statistiky jsou dvě.
      var utracenoText = cislo(utraceno);
      var cifer = utracenoText.replace(/[^0-9]/g, '').length;
      var pole = pisCislo(el, 'utratil', utracenoText);
      if (pole) pole.classList.toggle('uzke', cifer >= 7);
      pisTise(el, 'zakazek', String(zakazkyKlienta(k.id).length));

      pis(el, 'krok', dalsiKrok(k));
      seznam(p(el, 'zakazky'), radkyZakazek(k),
        prazdno('Zatím žádná zakázka',
          'Klienta už znám, práce ještě ne. Nová zakázka se zakládá v sekci Jobs.',
          'zakazky'));
      // Osa se skládá jedním zápisem: řádky nemají klíč, protože stopa
      // se nepřesouvá ani nemizí, jen jich přibývá odshora.
      slozeni(p(el, 'osa'), osaRadky(stopy(k)));
      kresliKontakt(el, k);

      priPrichodu(el, function () { P.lamely(p(el, 'zakazky')); });
    }
  };

  // ============================================================
  // NABÍDKY
  //
  // Hlídání ticha je jediná věc, kvůli které se tenhle modul otvírá.
  // Sedm dní je stejná lhůta, jakou má hori() v data.js: kdyby se
  // rozešly, panel by hlásil ticho, které tenhle seznam nezná.
  // ============================================================

  var TICHO_DNU = 7;
  var TICHO_POPLACH = 14;

  function nabidka(id) {
    return D.db.nabidky.filter(function (n) { return n.id === id; })[0] || null;
  }

  function dnuTicha(n) {
    if (n.stav !== 'odeslaná' || !n.odeslano) return 0;
    return Math.max(0, dnuOd(n.odeslano));
  }

  function mlci(n) { return dnuTicha(n) >= TICHO_DNU; }

  function uzavrena(n) { return n.stav === 'přijatá' || n.stav === 'odmítnutá'; }

  /** Pořadí. Nahoře to, co mlčí nejdéle, pak rozepsané, které mám na stole
      já, pak odeslané, u kterých lhůta ještě běží, a nakonec uzavřené.
      Uzavřené nemizí: úspěšnost a důvody odmítnutí se počítají z nich. */
  function poradiNabidek() {
    return D.db.nabidky.map(function (n) {
      var ticho = dnuTicha(n);
      var vaha = 3;
      if (mlci(n)) vaha = 0;
      else if (n.stav === 'rozepsaná') vaha = 1;
      else if (n.stav === 'odeslaná') vaha = 2;
      return { n: n, ticho: ticho, vaha: vaha };
    }).sort(function (a, b) {
      if (a.vaha !== b.vaha) return a.vaha - b.vaha;
      if (a.vaha === 0) return b.ticho - a.ticho;
      return b.n.cena - a.n.cena;
    });
  }

  /** Štítek stavu nabídky. Jeden štítek na dvě věci, protože jsou to dvě
      čtení téhož: co se s nabídkou děje a jak dlouho už to trvá. Barva
      znamená právě tohle a nic jiného, tedy bez barvy rozepsaná i čekající,
      varování od sedmi dnů ticha, pozor od čtrnácti, úspěch přijatá a obrys
      odmítnutá. Počet dní stojí ve štítku vždycky, barva nenese údaj sama.

      Do 20. srpna to byla doutnavka (.lamp) a věta pod jménem klienta.
      Kontrolka jako doutnavka odešla s metaforou přístroje a doktrína za
      ni jmenovitě dosazuje štítek se slovem (03-design.md, tabulka Co se
      stalo se starými předměty). */
  function stitekNabidky(x) {
    var n = x.n;
    if (n.stav === 'rozepsaná') return { barva: '', text: 'Rozepsaná' };
    if (n.stav === 'přijatá') return { barva: ' uspech', text: 'Přijatá' };
    if (n.stav === 'odmítnutá') {
      return { barva: ' obrys', text: 'Odmítnutá' + (n.duvod ? ', ' + n.duvod : '') };
    }
    if (x.ticho >= TICHO_POPLACH) return { barva: ' pozor', text: 'Ticho ' + D.dnu(x.ticho) };
    if (mlci(n)) return { barva: ' varovani', text: 'Ticho ' + D.dnu(x.ticho) };
    return { barva: '', text: x.ticho ? 'Čeká ' + D.dnu(x.ticho) : 'Odeslaná dnes' };
  }

  /** Řádek nabídky, .q-polozka z knihovny. Jméno, štítek a částka jsou na
      jedné řádce, takže je řádek vysoký přesně 44 bodů, tedy cíl dotyku
      z knihovny a nic navíc. Uzavřená nabídka je doklad, ne práce, tak se
      ztlumí; štítek si svou barvu nechává, protože nese stav, a ten platí
      i u dokladu. */
  function polozkaNabidky(x) {
    var n = x.n;
    var st = stitekNabidky(x);
    return '<button class="q-polozka klik' + (uzavrena(n) ? ' hotova' : '') +
      '" data-akce="posun" data-id="' + esc(n.id) + '">' +
      '<span class="telo">' +
      '<span class="jmeno">' + esc(D.jmenoKlienta(n.klient) || 'Bez klienta') + '</span>' +
      '</span>' +
      '<span class="q-chip mala' + st.barva + '">' + esc(st.text) + '</span>' +
      '<span class="akce tab">' + cislo(n.cena) + '</span></button>';
  }

  /** Úspěšnost. Počítá se jen z nabídek, které dopadly. Kdyby se počítala
      ze všech, klesala by pokaždé, když odejde nová, a to není zpráva
      o obchodu, to je zpráva o tempu. */
  function uspesnost() {
    var prijate = 0, odmitnute = 0;
    D.db.nabidky.forEach(function (n) {
      if (n.stav === 'přijatá') prijate++;
      if (n.stav === 'odmítnutá') odmitnute++;
    });
    var rozhodnuto = prijate + odmitnute;
    return {
      prijate: prijate,
      odmitnute: odmitnute,
      rozhodnuto: rozhodnuto,
      podil: rozhodnuto ? Math.round(prijate / rozhodnuto * 100) : 0
    };
  }

  /** Důvod se ukládá krátký a malými písmeny, aby se dvě podoby téhož
      důvodu počítaly jako jeden. Bez toho by z nejčastějšího důvodu byl
      po dvaceti nabídkách seznam dvaceti různých vět. */
  function ocisti(text) {
    return veta(text, 24).toLowerCase();
  }

  function nejcastejsiDuvod() {
    var mapa = {}, nej = '', kolik = 0;
    D.db.nabidky.forEach(function (n) {
      if (n.stav !== 'odmítnutá') return;
      var d = ocisti(n.duvod);
      if (!d) return;
      mapa[d] = (mapa[d] || 0) + 1;
      if (mapa[d] > kolik) { kolik = mapa[d]; nej = d; }
    });
    return { duvod: nej, kolik: kolik };
  }

  // ============================================================
  // VZOREK PRO VÝHLED
  //
  // Nabídky jsou jediná poctivě měřitelná konverze v celé appce.
  // U prohrané poptávky se nikam nic nezapíše, protože zakázka nikdy
  // nevznikla, takže konverze dřívějších fází se počítat nedá a Výhled
  // tam bere cizí odhad. U nabídky se zapisuje i odmítnutí, tedy i to,
  // co nevyšlo, a z toho se dá počítat.
  //
  // Váhu drží konverze() v data.js, tahle obrazovka ji jen ukazuje.
  // Od pěti odpovězených nabídek se cizí odhad nahradí vlastním číslem
  // a to je věc, o které musí uživatel vědět: jinak se dívá na výhled
  // a neví, čí čísla čte.
  // ============================================================

  var VZOREK_DOST = 5;

  function vzorek() {
    var k = D.konverze()[2];
    return {
      vlastni: k.vlastni,
      vaha: Math.round(k.vaha * 100),
      // Rozhodnuté nabídky se počítají stejně jako v konverze(), tedy
      // přijaté plus odmítnuté. Kdyby se tahle dvě čísla rozešla, pásek
      // by ukazoval jiný vzorek, než na kterém výhled stojí.
      pocet: uspesnost().rozhodnuto
    };
  }

  function odpovedi(n) { return kusy(n, 'odpověď', 'odpovědi', 'odpovědí'); }

  /** Pásek vzorku. Pět políček, jedno na každou odpověď, kterou váha
      potřebuje. Plná políčka jsou to, co už mám. Čísla stojí vedle něj,
      protože délka sloupce nesmí nést údaj sama.

      Políčka se kreslí jednou a mění se jim jen výplň. Přestavěný pásek
      by se nemohl plnit: nové políčko by vzniklo rovnou plné a odpověď,
      kvůli které se sem člověk dívá, by proběhla beze slova. Takhle se
      komora zaplní přechodem z pohyb.css, jako když se nádrž plní po
      komorách, a při vstupu na obrazovku je rozjede najezd(). */
  function kresliPasek(host, v) {
    if (!host) return;
    if (host.childElementCount !== VZOREK_DOST) {
      var kod = '';
      for (var i = 0; i < VZOREK_DOST; i++) kod += '<i></i>';
      host.innerHTML = kod;
    }
    [].forEach.call(host.children, function (c, i) {
      c.classList.toggle('done', i < v.pocet);
    });
  }

  /** Věta pod páskem. Říká, čí číslo Runway právě používá, a proč se
      poctivě měří jenom nabídka. Bez toho si člověk do výhledu lže
      směrem nahoru, a to je nejdražší chyba, jakou tahle appka umí.
      Proč jsou dřívější fáze odhad, stojí na Runway u seznamu, kde se ta
      váha používá. Tady by to byl druhý opis téhož a čtyři řádky
      drobného textu nad tlačítkem. */
  function popisVzorku(v) {
    if (v.vlastni) {
      return 'Runway váží nabídky tvým číslem, ' + v.vaha + ' % z ' +
        odpovedi(v.pocet) + '. Dřívější fáze zůstanou odhad.';
    }
    return 'Runway zatím váží nabídky cizím odhadem, ' + v.vaha + ' %. Tvoje ' +
      'číslo nastoupí od pěti odpovědí, chybí ' + odpovedi(VZOREK_DOST - v.pocet) + '.';
  }

  function kresliVzorek(el) {
    var v = vzorek();
    pisTise(el, 'vzorek', v.vlastni ? String(v.pocet) : v.pocet + ' z ' + VZOREK_DOST);
    pis(el, 'proc', popisVzorku(v));

    var pasek = p(el, 'pasek');
    kresliPasek(pasek, v);
    if (!pasek) return;
    var popis = 'Vzorek pro Runway, ' + v.pocet + ' z ' + VZOREK_DOST +
      ' odpovězených nabídek' + (v.vlastni ? ', váha je vlastní' : ', váha je cizí odhad');
    if (pasek.getAttribute('aria-label') !== popis) pasek.setAttribute('aria-label', popis);
  }

  /** Ťuknutí posune stav dál. Rozepsaná odejde, u odeslané se cesta dělí,
      tak se ptám. Uzavřená se neposouvá, ta už dopadla, jen řekne jak. */
  function tukniNaNabidku(id) {
    var n = nabidka(id);
    var a = A();
    if (!n || !a) return;

    if (n.stav === 'rozepsaná') {
      posunNabidku(id, 'odeslaná');
      Z.cvak('cedule');
      rekni('Odeslaná, hlídám ticho od dneška');
      return;
    }

    if (n.stav === 'odeslaná') {
      var jmeno = D.jmenoKlienta(n.klient) || 'nabídka';
      a.vyber('Nabídka ' + esc(jmeno), [
        { nadpis: 'Přijali', pod: kc(n.cena), stav: 'přijatá' },
        { nadpis: 'Odmítli', pod: 'zeptám se proč', stav: 'odmítnutá' },
        { nadpis: 'Poslal jsem znovu', pod: 'ticho začne od dneška', stav: 'odeslaná' }
      ], function (v) {
        if (v.stav === 'odmítnutá') { zeptejSeNaDuvod(id); return; }
        posunNabidku(id, v.stav);
        Z.cvak(v.stav === 'přijatá' ? 'cedule' : 'kov');
        rekni(v.stav === 'přijatá' ? 'Přijatá, ' + kc(n.cena) : 'Lhůta běží od dneška');
      });
      return;
    }

    rekni(n.stav === 'přijatá'
      ? 'Přijatá, ' + kc(n.cena)
      : 'Odmítnutá' + (n.duvod ? ', ' + n.duvod : ', důvod není'));
  }

  /** Jeden důvod odmítnutí. Po dvaceti nabídkách je to to nejcennější
      v celém modulu, protože je to jediné místo, kde je vidět, na čem
      obchod padá. Zavřením plochy se stav neposune: odmítnutí bez ptaní
      by ten záznam tiše zahodilo. */
  function zeptejSeNaDuvod(id) {
    var a = A();
    if (!a) return;
    a.dialog('Proč odmítli', 'Jedno slovo stačí, třeba cena', function (text) {
      var duvod = ocisti(text);
      posunNabidku(id, 'odmítnutá', duvod);
      Z.cvak('mechanika');
      rekni(duvod ? 'Odmítnuto, ' + duvod : 'Odmítnuto bez důvodu');
    });
  }

  /** Zápis nové nabídky. Komu a kolik, nic víc. Stavba nabídky z ceníku
      a export dokumentu jsou vědomě venku, viz 07-dodelani.md. */
  function zapisNabidku(tlacitko) {
    var a = A();
    if (!a) return;
    if (!D.db.klienti.length) {
      odmitni(tlacitko, 'Nejdřív karta klienta');
      return;
    }
    a.vyber('Komu', D.db.klienti.map(function (k) {
      return { nadpis: esc(k.jmeno), pod: esc(k.mesto || ''), id: k.id };
    }), function (v) {
      a.dialog('Nabídka', 'Kolik, v korunách', function (text) {
        var cena = zPole(text);
        if (!cena) { rekni('Nabídka bez ceny není nabídka'); return; }
        novaNabidka(v.id, cena);
        Z.cvak('cedule');
        rekni('Zapsaná, zatím rozepsaná');
      });
    });
  }

  O.nabidky = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        if (b.dataset.akce === 'posun') tukniNaNabidku(b.dataset.id);
        if (b.dataset.akce === 'nova') zapisNabidku(b);
      });
    },

    kresli: function (el) {
      var poradi = poradiNabidek();
      var ceka = 0, mlcici = 0, nejdele = 0;
      poradi.forEach(function (x) {
        if (x.n.stav !== 'odeslaná') return;
        ceka += x.n.cena;
        if (!mlci(x.n)) return;
        mlcici++;
        nejdele = Math.max(nejdele, x.ticho);
      });

      var soucet = cislo(ceka);
      var host = p(el, 'ceka');
      if (host) {
        // Nad deset milionů se číslo do šířky panelu nevejde. Zmenší se
        // počítadlo, ne panel.
        host.classList.toggle('uzke', soucet.replace(/[^0-9]/g, '').length >= 8);
        // Hlavní číslo obrazovky, tak jede odometrem: kola se protočí
        // zprava doleva a západka dosedne, až doběhne to poslední.
        P.odometr(host, soucet);
      }

      // Štítek drží ticho, ne počet nabídek. Když nemlčí nikdo, přijde
      // o barvu a text to napíše, protože barva nesmí nést údaj sama.
      // Do 20. srpna to byla doutnavka; kontrolka jako doutnavka odešla
      // s metaforou přístroje a doktrína za ni dosazuje štítek se slovem
      // (03-design.md, tabulka Co se stalo se starými předměty).
      barvaStitku(p(el, 'tichoStav'),
        mlcici ? (nejdele >= TICHO_POPLACH ? 'pozor' : 'varovani') : '');
      pis(el, 'ticho', mlcici
        ? mlcici + ' mlčí ' + D.dnu(nejdele)
        : (ceka ? 'lhůta běží' : 'nikdo nemlčí'));

      // Posun stavu mění pořadí seznamu, protože nahoře leží to, co mlčí
      // nejdéle. Řádek proto na nové místo dojede, nepřeskočí: jinak by
      // odpovězená nabídka z jednoho místa zmizela a na druhém se objevila.
      seznam(p(el, 'seznam'), poradi.map(function (x) {
        return { klic: x.n.id, kod: polozkaNabidky(x) };
      }), prazdno(
        'Žádná nabídka',
        'Zapiš tu, kterou jsi poslal, ať víš, jak dlouho leží bez odpovědi.',
        'nabidky'));

      var u = uspesnost();
      var duvod = nejcastejsiDuvod();
      pisTise(el, 'uspesnost', u.rozhodnuto ? u.podil + ' %' : 'nic');
      pis(el, 'duvod', duvod.duvod ? velke(duvod.duvod) : 'nic');
      kresliVzorek(el);

      priPrichodu(el, function () { P.lamely(p(el, 'seznam')); });
    }
  };

  // ============================================================
  // SLIBY
  //
  // Co jsem komu slíbil a do kdy. Prošlé jsou nahoře, ne schované:
  // schovat prošlý slib by znamenalo udělat z nástroje kamaráda,
  // který mlčí.
  // ============================================================

  // Čtyři lhůty místo psaní data. Termín je povinný, tak se nevypisuje,
  // ale vybírá: bez vybrané lhůty slib nevznikne.
  var LHUTY = [
    { nadpis: 'Dnes', dnu: 0 },
    { nadpis: 'Zítra', dnu: 1 },
    { nadpis: 'Do tří dnů', dnu: 3 },
    { nadpis: 'Do týdne', dnu: 7 }
  ];

  /** Stav slibu. Hoří všechno, co má termín do 24 hodin, tedy dnes,
      zítra a co je prošlé. Je to stejná lhůta jako v hori() v data.js,
      aby panel a tenhle seznam říkaly totéž. */
  function stavSlibu(s) {
    if (!s.termin) return { zbyva: 0, proslo: false, hori: !s.splneno, text: 'bez termínu' };
    var r = Math.round((D.zDne(s.termin) - D.dnes()) / D.DEN);
    return {
      zbyva: r,
      proslo: r < 0,
      hori: r <= 1 && !s.splneno,
      text: s.splneno ? 'splněno' : (r < 0 ? 'prošlo ' + D.predDny(-r) : D.zbyva(s.termin))
    };
  }

  /** Řazení. Nesplněné podle termínu vzestupně, takže prošlé leží první.
      Splněné propadnou dolů a mezi sebou jdou od nejčerstvějšího. */
  function poradiSlibu() {
    return D.db.sliby.slice().sort(function (a, b) {
      if (!a.splneno !== !b.splneno) return a.splneno ? 1 : -1;
      if (a.termin === b.termin) return 0;
      if (a.splneno) return a.termin < b.termin ? 1 : -1;
      return a.termin < b.termin ? -1 : 1;
    });
  }

  // Splněných se vypíše jen pár. Zbytek se nezamlčí, jen se sečte:
  // odškrtnutý slib je doklad, ne obsah, na který se dívám každý den.
  var SPLNENYCH_STROP = 4;

  /** Majitel na řádku. Kreslí se, jen když přístroj o víc lidech opravdu
      ví: dokud je všechno moje, je jméno u každého řádku stejný šum jako
      filtr, který nemá co přepínat. Ťuknutím se slib přiřadí, což je
      totéž gesto jako změna cíle zápisu na Panelu, tedy ťuknutí na
      popisek, ne formulář. */
  function znackaMajitele(s) {
    return '<b class="majitel" data-akce="prirad" data-id="' + esc(s.id) + '">' +
      esc(D.jmenoCloveka(s.kdo) || 'nikdo') + '</b>';
  }

  /** Řádek slibu: .q-polozka se zaškrtávátkem (.q-zatrzitko) a štítkem
      termínu (.q-chip), tedy tři součástky z knihovny a nic vlastního.

      BARVA ŠTÍTKU ZNAMENÁ BLÍZKOST TERMÍNU. Prošlé pozor, dnešek a zítřek
      varování, dál bez barvy, splněné úspěch. Text je ve štítku celý
      ("prošlo před 2 dny", "dnes", "splněno"), takže barva nenese údaj
      sama. Do 20. srpna to říkala doutnavka (.lamp) a plná tuš na termínu;
      kontrolka jako doutnavka odešla s metaforou přístroje a doktrína za
      ni dosazuje štítek se slovem (03-design.md).

      Zaškrtávátko je vlastní tlačítko uvnitř řádku, ne kresba: bez něj se
      slib nedá odškrtnout z klávesnice. Nese tutéž akci i tentýž klíč jako
      řádek, takže je jedno, co closest v obsluze najde dřív. */
  function polozkaSlibu(s, tym) {
    var st = stavSlibu(s);
    var komu = s.komu ? D.jmenoKlienta(s.komu) : '';
    var pod = tym
      ? (komu ? esc(komu) + ', ' : '') + znackaMajitele(s)
      : (komu ? esc(komu) : '');
    var barva = s.splneno ? ' uspech'
      : (st.proslo ? ' pozor' : (st.hori ? ' varovani' : ''));
    return '<div class="q-polozka klik slib' + (s.splneno ? ' hotovo' : '') +
      '" data-akce="splnit" data-id="' + esc(s.id) + '">' +
      '<button class="q-zatrzitko" type="button" role="checkbox" aria-checked="' +
      (s.splneno ? 'true' : 'false') + '" aria-label="Splněno"' +
      ' data-akce="splnit" data-id="' + esc(s.id) + '"><i class="znak"></i></button>' +
      '<span class="telo">' +
      '<span class="co">' + esc(veta(s.text) || 'Slib') + '</span>' +
      (pod ? '<span class="komu">' + pod + '</span>' : '') + '</span>' +
      '<span class="akce"><span class="q-chip mala' + barva + '">' +
      esc(st.text) + '</span></span></div>';
  }

  // Filtr Já a Všichni. Je to dvojice popisků nad seznamem, ne dvě
  // tlačítka, a kreslí se jen tehdy, když je v seznamu víc lidí než jeden. Nad prázdnou
  // appkou se proto nekreslí vůbec, a to je záměr: přepínač nad nulou
  // řádků je šum. Slot se v takovém případě nechá prázdný, protože
  // geometrie prázdného filtru je nula, viz .filtr:empty ve fragmentu.
  //
  // Poloha se do značek nepíše, přehazuje se až třídou. Kdyby ji nesl
  // zápis, přepnutí by slova přepsalo a prstu by to bylo jedno, ale
  // klávesnici ne: zaostření by spadlo z tlačítka, které se právě
  // stisklo, na začátek obrazovky.
  var KOD_FILTRU =
    '<button class="kdo" type="button" data-akce="kdo" data-kdo="ja">Já</button>' +
    '<button class="kdo" type="button" data-akce="kdo" data-kdo="vsichni">Všichni</button>';

  function kresliFiltr(el, klic, kresli) {
    var host = slozeni(p(el, 'filtr'), kresli ? KOD_FILTRU : '');
    if (!host) return;
    var ted = D.filtr(klic);
    host.querySelectorAll('[data-kdo]').forEach(function (b) {
      var on = b.dataset.kdo === ted;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function seznamSlibu(vse) {
    var tym = D.jsouCizi(D.db.sliby);
    var otevrene = vse.filter(function (s) { return !s.splneno; });
    var splnene = vse.filter(function (s) { return s.splneno; });
    if (!vse.length) {
      // Prázdno má dvě příčiny a každá si zaslouží jinou větu. Nad
      // filtrem Já je prázdno jenom moje, tým může mít práce dost.
      return D.filtr('sliby') === 'ja' && D.db.sliby.length
        ? prazdno('Ty nikomu nic nedlužíš',
            'Pod filtrem Já je prázdno. Přepnutím na Všichni je vidět, ' +
            'co slíbili ostatní.', 'sliby')
        : prazdno('Nikomu nic nedlužíš',
            'Prázdný seznam slibů je dobrá zpráva, ne nedodělek. Až něco slíbíš, ' +
            'zapiš to hned, ať to nemusí držet hlava.', 'sliby');
    }
    var kod = otevrene.map(function (s) { return polozkaSlibu(s, tym); }).join('') +
      splnene.slice(0, SPLNENYCH_STROP).map(function (s) {
        return polozkaSlibu(s, tym);
      }).join('');
    if (splnene.length > SPLNENYCH_STROP) {
      kod += '<div class="vic">a dalších ' + (splnene.length - SPLNENYCH_STROP) +
        ' splněných</div>';
    }
    if (!otevrene.length) {
      kod = prazdno('Všechno splněno',
        'Nic nevisí. Splněné leží pod tím, kdyby ses chtěl podívat, co bylo.',
        'sliby') + kod;
    }
    return kod;
  }

  /** Přiřazení slibu. Výběr z lidí, ne formulář, a nepřiřazeno je
      poctivá volba: slib, který nikomu nespadl, je vidět všem. */
  function zeptejSeNaMajitele(id) {
    var a = A();
    var s = D.db.sliby.filter(function (x) { return x.id === id; })[0];
    if (!a || !s) return;
    var volby = D.lide().map(function (c) {
      return {
        nadpis: esc(c.jm),
        pod: c.id === s.kdo ? 'drží to teď' : (c.id === D.ja() ? 'to jsem já' : ''),
        kdo: c.id
      };
    });
    volby.push({ nadpis: 'Nikomu', pod: 'slib zůstane nepřiřazený', kdo: '' });
    a.vyber('Kdo to slíbil', volby, function (v) {
      D.prirad('sliby', id, v.kdo);
      Z.cvak('kov');
      rekni(v.kdo ? 'Slib je ' + D.jmenoCloveka(v.kdo) : 'Slib je bez majitele');
    });
  }

  /** Nový slib ve dvou krocích, věta a lhůta. Zavřením druhého kroku slib
      nevznikne, a to je záměr: slib bez termínu je přání, ne závazek. */
  function zeptejSeNaSlib(komu, jmeno) {
    var a = A();
    if (!a) return;
    a.dialog(jmeno ? 'Slib, ' + esc(jmeno) : 'Nový slib', 'Co jsem slíbil', function (text) {
      var co = veta(text, 90);
      if (!co) { rekni('Prázdný slib není slib'); return; }
      a.vyber('Do kdy', LHUTY.map(function (l) {
        var kdy = D.den(D.posun(D.dnes(), l.dnu));
        return { nadpis: l.nadpis, pod: D.datum(kdy), termin: kdy };
      }), function (v) {
        novySlib(co, v.termin, komu || null);
        Z.cvak('cedule');
        rekni('Slíbeno, ' + D.zbyva(v.termin));
      });
    });
  }

  // ============================================================
  // PENDING
  //
  // Jedna obrazovka na všechno, co visí. Podle mapy sloučení
  // (docs/16-backlog.md, položka 12) pohlcuje Promises, Proposals
  // a Dnešek z Panelu.
  //
  // PROČ TO JDE SLOUČIT. Slib a nabídka jsou tentýž tvar: věta,
  // protějšek, lhůta a jediná otázka "ozve se to samo, nebo to musím
  // zvednout já". Volič má proto dvě polohy a pod ním stojí jeden seznam,
  // jedno hlavní číslo a jedno tlačítko, které mění jen sloveso.
  //
  // Poloha se drží v paměti modulu, ne v datech. Je to poloha ruky nad
  // deskou, ne vlastnost dat: po zavření appky se má obrazovka otevřít
  // na tom, co dlužím já, protože to je otázka, se kterou se sem chodí.
  // Do db by to navíc přibylo jako pole, které nemá co dělat v záloze
  // ani ve frontě na server.
  // ============================================================

  var poloha = 'sliby';

  /** Jezdec voliče. Poloha se do značek nepíše slovem, přehazuje se třídou
      a dvěma vlastnostmi drážky: kolik segmentů se o ni dělí a pod kterým
      jezdec stojí. Kdyby ji nesl zápis, přepnutí by slova přepsalo a prstu
      by to bylo jedno, ale klávesnici ne: zaostření by spadlo z tlačítka,
      které se právě stisklo, na začátek obrazovky. */
  function kresliVolic(el) {
    var host = el.querySelector('[data-rada="poloha"]');
    if (!host) return;
    var segy = host.querySelectorAll('[data-akce="poloha"]');
    var kde = 0;
    segy.forEach(function (b, i) {
      var on = b.dataset.id === poloha;
      if (on) kde = i;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    host.style.setProperty('--segu', String(segy.length));
    host.style.setProperty('--seg', String(kde));
  }

  /** Dnešek. Sliby na dnes a čekající Inbox, tedy jediná věc, kterou uměl
      Panel a nikdo jiný ne. Klíč nese slib sám, u Inboxu stačí jeden: je to
      pořád tentýž řádek, jen s jiným počtem. */
  function kresliDnesek(el) {
    var radky = D.dnesek().map(function (u) {
      return {
        klic: 'slib:' + u.slib,
        kod: radek(esc(u.text), '<span class="muted">' + esc(u.hodnota) + '</span>')
      };
    });
    var ceka = D.nezarazene().length;
    if (ceka) {
      radky.push({
        klic: 'inbox',
        kod: radek('V Inboxu', esc(kusy(ceka, 'zápis', 'zápisy', 'zápisů')),
                   ' data-go="hromadka"')
      });
    }
    seznam(p(el, 'dnesek'), radky, prazdno('Dnes nic nečeká',
      'Žádný slib na dnešek ani nezařazený zápis. Prázdno tady znamená uklizeno.',
      'sliby'));
  }

  /** Hlavní číslo obrazovky. Jedno na obě polohy, protože hlavní čtení je
      jedno: mění se veličina, ne role. Jednotka se píše taky, jinak by
      trojka ve Slíbeno a čtyřicet tisíc v Nabídkách vypadaly jako totéž. */
  function hlava(el, popisek, cislice, jednotka, odometrem) {
    pis(el, 'hlavaPopis', popisek);
    var host = p(el, 'hlava');
    var pole = p(el, 'hlavaCislo');
    // Nad deset milionů se číslo do šířky dráhy nevejde. Zmenší se
    // počítadlo o celý stupeň stupnice, ne panel.
    if (host) host.classList.toggle('uzke', cislice.replace(/[^0-9]/g, '').length >= 8);
    if (pole) {
      // Přepnutí polohy mění veličinu, ne hodnotu, takže se počítadlo
      // vynuluje. Bez toho se do sebe zapletou dvě mechaniky: odometr si
      // drží válce v data-odo, tichá změna hodnotu v data-cislo, a když
      // se hodnota náhodou shoduje, tichá změna se vůbec nespustí a na
      // desce zůstanou viset válce s cizím číslem. ZMĚŘENO v prohlížeči:
      // přepnutí z Nabídek (48 000 v odometru) zpátky na Slíbeno (2)
      // nechalo na hlavním čísle stát 48 000, protože v data-cislo byla
      // pořád dvojka z minula.
      var rezim = odometrem ? 'odo' : 'ticho';
      if (pole.dataset.rezim !== rezim) {
        pole.dataset.rezim = rezim;
        pole.className = '';
        pole.textContent = '';
        delete pole.dataset.odo;
        delete pole.dataset.cislo;
      }
      if (odometrem) P.odometr(pole, cislice);
      else P.zmena(pole, cislice);
    }
    pis(el, 'hlavaJednotka', jednotka);
  }

  /** Kontext k seznamu nabídek: úspěšnost, na čem obchod padá, a vzorek
      pro Runway. Skládá se jedním zápisem, protože v poloze Slíbeno se
      nekreslí vůbec, a prázdný blok v boku by byl díra po ničem. */
  function kontextNabidek() {
    var u = uspesnost();
    var duvod = nejcastejsiDuvod();
    var v = vzorek();
    var polic = '';
    for (var i = 0; i < VZOREK_DOST; i++) {
      polic += i < v.pocet ? '<i class="done"></i>' : '<i></i>';
    }
    return '<div class="stats divided">' +
      '<div class="stat"><div class="n tab">' +
      esc(u.rozhodnuto ? u.podil + ' %' : 'nic') + '</div>' +
      '<span class="lbl" title="Podíl přijatých z rozhodnutých nabídek">Úspěšnost</span></div>' +
      '<div class="stat"><div class="n">' +
      esc(duvod.duvod ? velke(duvod.duvod) : 'nic') + '</div>' +
      '<span class="lbl" title="Nejčastější důvod odmítnutí">Padá na</span></div>' +
      '</div>' +
      '<div class="hstack mt2"><span class="lbl nowrap">Vzorek</span>' +
      '<div class="phases vzorek grow" role="img" aria-label="Vzorek pro Runway, ' +
      v.pocet + ' z ' + VZOREK_DOST + ' odpovězených nabídek' +
      (v.vlastni ? ', váha je vlastní' : ', váha je cizí odhad') + '">' +
      polic + '</div>' +
      '<span class="lbl nowrap">' +
      esc(v.vlastni ? String(v.pocet) : v.pocet + ' z ' + VZOREK_DOST) +
      '</span></div>' +
      '<div class="pod mt1">' + esc(popisVzorku(v)) + '</div>';
  }

  O.sliby = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        // Vnitřní cíl vyhrává. Jméno majitele leží uvnitř řádku, který
        // odškrtává, a closest vrátí ten bližší, takže se ťuknutím na
        // jméno slib nesplní.
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        var akce = b.dataset.akce;
        if (akce === 'poloha') {
          if (poloha === b.dataset.id) return;
          poloha = b.dataset.id;
          Z.cvak('kov');
          projev();
          return;
        }
        // Jedno tlačítko dole, dvě slovesa. Které, to říká poloha voliče.
        if (akce === 'novy') {
          if (poloha === 'nabidky') zapisNabidku(b);
          else zeptejSeNaSlib(null, '');
          return;
        }
        if (akce === 'posun') { tukniNaNabidku(b.dataset.id); return; }
        if (akce === 'prirad') { zeptejSeNaMajitele(b.dataset.id); return; }
        if (akce === 'kdo') {
          D.nastavFiltr('sliby', b.dataset.kdo);
          Z.cvak('kov');
          projev();
          return;
        }
        if (akce !== 'splnit') return;
        // Odškrtnutí se dá vzít zpátky, proto je to přepínač a ne úkon.
        // Splněný slib je doklad, ne smazaný řádek. Stav se čte ze
        // zaškrtávátka uvnitř řádku, protože closest může vrátit obojí:
        // ťuknutí do krabičky vrátí tlačítko, ťuknutí do věty řádek.
        var radek = b.closest('.q-polozka') || b;
        var krabicka = radek.querySelector('.q-zatrzitko');
        var splneno = !!krabicka && krabicka.getAttribute('aria-checked') === 'true';
        D.splnSlib(b.dataset.id);
        Z.cvak(splneno ? 'guma' : 'kov');
        rekni(splneno ? 'Zpátky mezi nesplněné' : 'Splněno');
      });
    },

    kresli: function (el) {
      kresliVolic(el);
      kresliDnesek(el);

      var jeNabidka = poloha === 'nabidky';
      var kontext = p(el, 'kontext');
      if (kontext) kontext.hidden = !jeNabidka;
      pis(el, 'akce', jeNabidka ? 'Zapsat nabídku' : 'Slíbit');

      if (jeNabidka) {
        var poradi = poradiNabidek();
        var ceka = 0, mlcici = 0, nejdele = 0;
        poradi.forEach(function (x) {
          if (x.n.stav !== 'odeslaná') return;
          ceka += x.n.cena;
          if (!mlci(x.n)) return;
          mlcici++;
          nejdele = Math.max(nejdele, x.ticho);
        });
        hlava(el, 'Čeká na odpověď', cislo(ceka), 'Kč', true);

        // Štítek drží ticho, ne počet nabídek. Když nemlčí nikdo, přijde
        // o barvu a text to napíše, protože barva nesmí nést údaj sama.
        barvaStitku(p(el, 'znameniStav'),
          mlcici ? (nejdele >= TICHO_POPLACH ? 'pozor' : 'varovani') : '');
        pis(el, 'znameni', mlcici
          ? mlcici + ' mlčí ' + D.dnu(nejdele)
          : (ceka ? 'lhůta běží' : 'nikdo nemlčí'));

        // Filtr Já a Všichni je otázka o slibech, ne o nabídkách: nabídku
        // nikdo nikomu nepřiřazuje. V téhle poloze proto mizí docela.
        kresliFiltr(el, 'sliby', false);
        slozeni(kontext, kontextNabidek());

        // Posun stavu mění pořadí seznamu, protože nahoře leží to, co mlčí
        // nejdéle. Řádek proto na nové místo dojede, nepřeskočí.
        seznam(p(el, 'seznam'), poradi.map(function (x) {
          return { klic: x.n.id, kod: polozkaNabidky(x) };
        }), prazdno(
          'Žádná nabídka',
          'Zapiš tu, kterou jsi poslal, ať víš, jak dlouho leží bez odpovědi.',
          'nabidky'));
      } else {
        // Filtr se ptá celého seznamu, ne toho vyfiltrovaného: jinak by
        // zmizel v tu chvíli, kdy by se jím schovala poslední cizí položka,
        // a nebylo by se čím vrátit.
        var vsechny = poradiSlibu();
        var vidim = D.podleFiltru('sliby', vsechny);
        // Počet je počet otevřených slibů v tom, na co se dívám. Číslo nad
        // seznamem musí sedět s tím, co je pod ním.
        var otevrene = vidim.filter(function (s) { return !s.splneno; });
        // Jednotka je samotné slovo, ne kusy(): počet už stojí v hlavním
        // čísle vedle ní a kusy() vrací i číslo, takže by na desce stálo
        // "2" a hned za tím "2 sliby".
        var kolik = otevrene.length;
        hlava(el, 'Visí na mně', String(kolik),
              kolik === 1 ? 'slib' : (kolik >= 2 && kolik <= 4 ? 'sliby' : 'slibů'),
              false);

        // Štítek drží to, co hoří, tedy termín do 24 hodin. Stejná lhůta
        // jako v hori() v data.js, jinak by panel hlásil oheň, který tenhle
        // seznam nezná. Barva je táž stupnice jako na štítcích termínů
        // v seznamu pod ním: pozor prošlé, varování dnešek a zítřek.
        var hori = otevrene.filter(function (s) { return stavSlibu(s).hori; }).length;
        var proslo = otevrene.filter(function (s) { return stavSlibu(s).proslo; }).length;
        barvaStitku(p(el, 'znameniStav'),
          proslo ? 'pozor' : (hori ? 'varovani' : ''));
        // kusy() vrací i číslo, tak se před ně nic nepíše.
        pis(el, 'znameni', proslo
          ? kusy(proslo, 'prošlý', 'prošlé', 'prošlých')
          : (hori ? hori + ' hoří dnes' : 'nic nehoří'));

        kresliFiltr(el, 'sliby', D.jsouCizi(D.db.sliby));
        slozeni(p(el, 'seznam'), seznamSlibu(vidim));
      }

      priPrichodu(el, function () { P.lamely(p(el, 'seznam')); });
    }
  };
})();
