// ============================================================
// KALENDAR (vlna 5B, docs/25-vlna5-funkce.md, oddíl F1).
// Jeden pohled na to, co přichází, z dat, která už appka má:
// fáze a termíny zakázek (db.zakazky), lhůty faktur (db.platby),
// sliby (db.sliby) a nálezy Radaru (window.Etalon.zvenku). Všechno
// počítá D.udalosti() a D.udalostiVse() v data.js, tady se jen kreslí.
// Od vlny 16 k tomu přibývají deadliny úkolů a konce smluv: skládá je
// kalendarPlus na konci souboru a spojuje vseUdalosti() níž (mezera M13).
//
// Mřížka měsíce, seznam dne pod mřížkou, export .ics přes Blob
// (táž cesta jako záloha v 50-system.js) a tři boky na desce.
// Žádná nová perzistence: co tu leží, je pohled, ne záznam. Jediný
// zápis, který odsud vede, vznikl 2. září s tažením: nesplněný slib se
// přetáhne z řádku dne na jinou buňku mřížky a přepíše se mu pole
// termin (oddíl PŘESUN SLIBU TAŽENÍM). Je to změna existujícího
// záznamu jedinou povolenou cestou, tedy D.zmen, ne nová hromada dat.
// ============================================================
(function () {
'use strict';

// Registrace musí stát na window.Etalon.obrazovky, tam ji hledá rám.
// Skeleton ji zakládal přímo na window.Etalon a obrazovka proto
// nekreslila nic; týž vzor jako v ostatních modulech.
window.Etalon.obrazovky = window.Etalon.obrazovky || {};
var O = window.Etalon.obrazovky;
var D = window.Etalon.data;

// Pohyb a zvuk jsou volitelné vrstvy sestavení, obrazovka se o ně
// nesmí opřít. Náhrady končí ve stejném stavu, jen okamžitě.
var P = window.Etalon.pohyb || {
  zmena: function (el, t) { if (el) el.textContent = t; },
  lamely: function () {}
};
var Z = window.Etalon.zvuk || { cvak: function () {} };

// Rám se skládá až za moduly, takže se hledá při každém použití.
function A() { return window.Etalon.app; }

function rekni(text) { var a = A(); if (a) a.rekni(text); }

// ============================================================
// NÁŘADÍ
// ============================================================

function p(el, klic) { return el.querySelector('[data-p="' + klic + '"]'); }

/** Zápis textu jen při změně. Kresli běží při každé změně dat a
    zbytečný zápis rozhýbe přechody i stisk pod prstem. */
function pis(el, klic, text) {
  var x = p(el, klic);
  if (x && x.textContent !== text) x.textContent = text;
  return x;
}

/** Zapíše obsah, jen když se opravdu změnil. Týž důvod jako u pis(),
    jen pro skládané bloky, které modul drží jako celek. */
function slozeni(host, kod) {
  if (!host || host.dataset.slozeno === kod) return host;
  host.innerHTML = kod;
  host.dataset.slozeno = kod;
  return host;
}

/** Jména a názvy píše uživatel, do značek nesmí nic syrového. */
function esc(s) {
  return String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function velke(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

// Delší jméno se v boku ustřihne. Zalomené na dva řádky by z řádku
// udělalo odstavec a bok přerostl seznam, ke kterému patří.
var JMENO_STROP = 24;

function zkrat(text) {
  var t = String(text || '').trim();
  return t.length > JMENO_STROP ? t.slice(0, JMENO_STROP - 1).trim() + '\u2026' : t;
}

// Klíče druhů jsou české (datové), na displeji je mapa anglická.
// Pořadí je zároveň pořadím teček v poli dne a řádků legendy.
// Schuzka je ERPNext appointment. Od vlny 17 ji nese D.udalostiVse()
// z data.js (sesberUdalosti), takze tady uz se nic neprimichava:
// kdo by kolekci schuzek pridal jeste jednou, uvidi kazdou schuzku
// dvakrat, v mrizce i v boku.
var DRUH = {
  'zakazka': 'Job phase',
  'faktura': 'Invoice due',
  'slib': 'Promise',
  'nalez': 'Radar finding',
  'schuzka': 'Meeting',
  'ukol': 'Task deadline',
  'smlouva': 'Contract ends',
  'moje': 'My own deadline'
};
var PORADI = ['zakazka', 'faktura', 'slib', 'nalez', 'schuzka', 'ukol', 'smlouva', 'moje'];

// Krátký význam tečky pro legendu. Jediné místo s větou o značení,
// aby se mřížka a legenda nerozešly.
var VYZNAM = {
  'zakazka': 'deadline of a job',
  'faktura': 'payment due on an invoice',
  'slib': 'day a promise is due',
  'nalez': 'closes of a Radar finding',
  'schuzka': 'agreed meeting',
  'ukol': 'day a task is due',
  'smlouva': 'day a contract runs out',
  'moje': 'my own tax or insurance date'
};

// Stav modulu: zobrazovaný měsíc (první den jako Datum) a rozbalený
// den (řetězec YYYY-MM-DD). Obojí žije jen na obrazovce, nic se
// neukládá: kalendář si pamatuje polohu do odchodu ze view.
var mesic = null;
var vybranyDen = '';

function prvniMesic(d) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function posunMesic(kolik) {
  if (!mesic) mesic = prvniMesic(D.dnes());
  mesic = new Date(mesic.getFullYear(), mesic.getMonth() + kolik, 1);
}

/* ============================================================
   VŠECHNY UDÁLOSTI, VČETNĚ ÚKOLŮ A SMLUV (mezera M13)

   D.udalosti() a D.udalostiVse() znají čtyři zdroje: zakázky, faktury,
   sliby a nálezy Radaru. Deadline úkolu a konec smlouvy mezi nimi
   nejsou, přitom obojí v datech leží (db.ukoly, db.smlouvy) a obojí má
   den, kvůli kterému se kalendář otevírá. Skládá je kalendarPlus na
   konci tohohle souboru, jenže do vlny 16 ho nevolal nikdo: bylo to
   napsané a odpojené, tedy mrtvý kód.

   Tyhle dvě funkce jsou to napojení a jediné, co dělají, je spojení
   dvou seznamů. Tvar události je týž závazný tvar jako v data.js
   (den, druh, nadpis, pod, kam, id), takže mřížka, seznam dne, boky
   i vývoz .ics kreslí nové druhy bez jediné další změny; přibyly jen
   dva klíče v DRUH, VYZNAM a PORADI výš a dva tvary tečky ve stylu
   obrazovky.

   ŘADÍ SE PODLE DNE, PROTOŽE SE SLÉVAJÍ DVA UŽ SEŘAZENÉ SEZNAMY.
   Řetězec YYYY-MM-DD se dá porovnávat přímo, stejně jako to dělá
   sesberUdalosti() v data.js.

   Nový zápis odsud nevede žádný: obojí je jen čtení z D.db.
   ============================================================ */
function vseUdalosti() {
  var plus = window.Etalon.kalendarPlus;
  var ven = (D.udalostiVse() || []).slice();
  if (plus && typeof plus.vse === 'function') ven = ven.concat(plus.vse());
  // VLASTNÍ DAŇOVÉ A POJISTNÉ TERMÍNY, vlna 16. Datová vrstva je vrací
  // hotové v mojeTerminy(dnu) a už ve tvaru události, tedy den, druh,
  // nadpis, pod, kam a id. Nepočítají se tady: zálohy, přiznání a lhůty
  // patří do jednoho místa a to místo je data.js, ne kalendář.
  // Rok dopředu je táž mez, jakou má výhled a termínovník.
  if (typeof D.mojeTerminy === 'function') ven = ven.concat(D.mojeTerminy(365));
  return ven.sort(function (a, b) {
    return a.den < b.den ? -1 : (a.den > b.den ? 1 : 0);
  });
}

function udalostiMesice(m) {
  var m0 = m || prvniMesic(D.dnes());
  return vseUdalosti().filter(function (u) {
    return D.stejnyMesic(D.zDne(u.den), m0);
  });
}

// ============================================================
// POHLED: MĚSÍC, TÝDEN, SEZNAM
//
// Tři pohledy na tatáž data, ne tři obrazovky. Poloha je stav modulu,
// ne dat: je to poloha ruky nad kalendářem, ne vlastnost měsíce,
// a po zavření appky se má kalendář otevřít v měsíci.
//
// Lištu obsluhuje kokonut.js (rodina q-nastroje, Kokonut UI
// toolbar.tsx 1.0.0) a vystřeluje událost q-nastroj; modul ji
// poslouchá a překresluje. Nic si nekreslí sám: přepnutí kusu,
// aria-pressed i FLIP sousedů patří rodině.
// ============================================================

var pohled = 'mesic';

// ============================================================
// MŘÍŽKA
// ============================================================

/** Tečky druhů pod číslem dne. Maximálně tři tečky podle druhů, které
    ten den jsou, a když je událostí víc, číslo počtu vedle nich. */
function tecky(u) {
  var druhy = [];
  u.forEach(function (x) {
    if (druhy.indexOf(x.druh) < 0) druhy.push(x.druh);
  });
  var kod = '<span class="kal-tecky">';
  druhy.slice(0, 3).forEach(function (k) {
    kod += '<i class="kal-tecka t-' + esc(k) + '" aria-hidden="true"></i>';
  });
  if (u.length > 3) kod += '<b class="kal-kolik">' + u.length + '</b>';
  return kod + '</span>';
}

/** Šest týdnů, vždycky. Stálá výška mřížky neposkakuje mezi měsíci
    a dny mimo měsíc jdou tlumené, takže přebytek neškodí. */
function mrizka(udalosti) {
  var podle = {};
  udalosti.forEach(function (u) {
    if (!podle[u.den]) podle[u.den] = [];
    podle[u.den].push(u);
  });

  var hlavicka = '<div class="q-kalendar-tyden kal-hlavicka">';
  // Hlavička jde pondělím až nedlí, tedy stejným řezem, jaký má
  // D.pondeli(); indexy 1 az 0 tabulky DNY_2.
  for (var i = 1; i <= 7; i++) {
    hlavicka += '<span>' + D.DNY_2[i % 7] + '</span>';
  }
  hlavicka += '</div>';

  // POHLED TÝDEN KRESLÍ TÝŽ TVAR, JEN KRATŠÍ. Začátek se posune na
  // pondělí týdne, ve kterém stojí vybraný den (nebo dnešek), a kreslí
  // se sedm polí místo dvaačtyřiceti. Hlavička dnů, buňka i tečky
  // zůstávají na bod stejné, takže se povrch součástky nemění, jen se
  // jí ubere řad (03-design.md: telefon a stůl mají shodný povrch,
  // a totéž platí pro dva pohledy na jednu mřížku).
  var dnesek = D.den(D.dnes());
  var zacatek = D.pondeli(pohled === 'tyden' ? D.zDne(vybranyDen || dnesek) : mesic);
  var poli = (pohled === 'tyden') ? 7 : 42;
  var kod = '';
  for (var j = 0; j < poli; j++) {
    var d = D.posun(zacatek, j);
    var s = D.den(d);
    // V pohledu Týden se den sousedního měsíce kreslí jako plný den:
    // týden přes přelom měsíce má sedm dnů, ne tři a čtyři tlumené,
    // a jeho události patří k témuž týdnu.
    if (d.getMonth() !== mesic.getMonth() && pohled !== 'tyden') {
      // Den sousedního měsíce: vidět, ale tlumený a bez akce, protože
      // jeho události patří jinému listu, který si člověk otočí.
      kod += '<span class="q-den mimo"><span class="kal-cislo">' +
        d.getDate() + '</span></span>';
      continue;
    }
    var u = podle[s] || [];
    /* HUSTOTA JAKO SYTOST BUŇKY (bklit heatmap-cells.tsx,
       heatmap-colors.ts, @bklitui/ui 0.0.0; stupeň počítá
       G.stupenHustoty v moduly/05-graf.js, barvy drží grafy.css).

       Do 2. září nesl den JEN tečky druhů, tedy nejvýš tři, a čtvrtou
       událost hlásilo číslo vedle nich. Z mřížky proto nešlo přečíst,
       kde se v měsíci práce hromadí: den se třemi a den s deseti
       událostmi vypadaly skoro stejně. Sytost nese POČET, tečky dál
       DRUH; jsou to dvě různé věci na téže buňce, tak zůstávají obě.

       Prahy jsou pevné (HUSTOTA_PEVNE v 05-graf.js), ne z dat: v měsíci
       s jedinou událostí by dopočítané prahy udělaly z jedničky
       nejsytější stupeň, tedy z klidného měsíce zelenou stěnu.

       Za stráží: bez 05-graf.js zůstane buňka bez třídy, tedy dnešní
       podoba. */
    var G = window.Etalon.graf;
    var stupen = (G && G.stupenHustoty) ? G.stupenHustoty(u.length) : 0;
    kod += '<button type="button" class="q-den kal-den' +
      (stupen ? ' hustota-' + stupen : '') +
      (s === dnesek ? ' dnes' : '') + '" data-den="' + s + '"' +
      ' data-sloupec="' + s + '"' +
      (s === vybranyDen ? ' aria-selected="true"' : '') + '>' +
      '<span class="kal-cislo">' + d.getDate() + '</span>' +
      (u.length ? tecky(u) : '') +
      '</button>';
  }
  return hlavicka + '<div class="kal-dny">' + kod + '</div>';
}

// ============================================================
// DEN POD MŘÍŽKOU
// ============================================================

/** Nesplněný slib. Jen u něj je den vlastnost záznamu, kterou smí
    přepsat ruka; termín zakázky, splatnost faktury i lhůta nálezu jsou
    počítané odjinud a tažením by se nezměnily, jen zalhaly. */
function tazitelnySlib(u) {
  if (u.druh !== 'slib' || !D.db || !D.db.sliby) return false;
  var s = D.db.sliby.filter(function (x) { return x.id === u.id; })[0];
  return !!(s && !s.splneno && s.termin);
}

function radekDne(u) {
  var pod = DRUH[u.druh] || u.druh;
  if (u.pod) pod += ' \u00b7 ' + u.pod;
  /* ÚCHOP TAHU NESE ŘÁDEK SLIBU, ne každá událost (viz oddíl PŘESUN
     SLIBU TAŽENÍM níž). touch-action stojí ve stylu prvku, ne v CSS
     obrazovky: 37-kalendar.html patří jiné dráze a prohlížeč čte
     touch-action při ZAČÁTKU dotyku, takže dopsat ho až za běhu
     (v zacniTahSlibu) je pozdě a první tah po dotyku by se propadl
     do rolování plochy. */
  var tah = tazitelnySlib(u)
    ? ' data-tahat="' + esc(u.den) + '" style="touch-action:none"' : '';
  return '<button type="button" class="q-polozka klik" data-go="' +
    esc(u.kam) + '" data-id="' + esc(u.id) + '"' + tah + '>' +
    '<span class="telo">' +
    '<span class="nazev">' + esc(u.nadpis) + '</span>' +
    '<span class="druhy">' + esc(pod) + '</span>' +
    '</span></button>';
}

// ============================================================
// PŘESUN SLIBU TAŽENÍM (motion.dev/docs/react-reorder, Motion 12.23:
// Reorder.Group s dragControls jako úchopem; P.tahni v pohyb.js)
//
// Buňky mřížky nesly data-sloupec od druhé vlny, ale nikdo je nečetl:
// P.tahni měla v celém repozitáři jediného volajícího (rozdělovník,
// moduly/70-board.js), takže značka slibovala gesto, které neexistuje.
// Buď měla odejít, nebo ožít. Ožila u toho jediného druhu události,
// u kterého má den vlastníka: u nesplněného slibu.
//
// PROČ ZROVNA TADY. Slib se dneska přesouvá jedinou cestou, a to tak,
// že se založí znovu s jinou lhůtou (moduly/40-obchod.js, novySlib);
// v kalendáři, kde je vidět, který den je plný a který prázdný, je
// přetažení o den vedle kratší cesta k témuž zápisu. Nic nového se
// neukládá, mění se pole termin existujícího záznamu, a jde to jedinou
// povolenou cestou, tedy D.zmen (data.js). Hlavička souboru tím
// zůstává v platnosti: kalendář dál nezakládá vlastní perzistenci.
//
// DRŽENÍ 420 ms A ZRUŠENÍ PO 10 BODECH, tedy stejné prahy jako na
// rozdělovníku: ťuknutí musí dál otevírat slib a rolování prstem přes
// seznam nesmí tah spustit. Kliknutí za držením se polyká v zachytávací
// fázi, jinak by se za přesunem hned otevřela obrazovka Promises.
//
// PO ZÁPISU SE ZAHAZUJÍ OTISKY OBOU HOSTITELŮ. slozeni() píše jen
// tehdy, když se kód liší od data-slozeno, a tažení řádek fyzicky
// přendá do buňky mřížky, aniž by se kód změnil. Bez zahození otisku
// by kalendář po překreslení nechal řádek viset v buňce dne.
// ============================================================

var DRZENI = 420;
var POSUN_ZRUSI = 10;

function zacniTahSlibu(el, radek) {
  if (typeof P.tahni !== 'function') return;
  var dny = [].slice.call(el.querySelectorAll('.kal-dny [data-sloupec]'));
  if (!dny.length) return;
  var puvodni = radek.dataset.tahat || '';
  var id = radek.dataset.id;
  P.tahni(radek, dny, {
    hotovo: function (den) {
      if (!den || den === puvodni || !id) return;
      if (radek.parentNode) radek.parentNode.removeChild(radek);
      var mrizkaHost = p(el, 'mrizka');
      if (mrizkaHost) delete mrizkaHost.dataset.slozeno;
      var denHost = p(el, 'denSeznam');
      if (denHost) delete denHost.dataset.slozeno;
      D.zmen(function (d) {
        d.sliby.forEach(function (s) { if (s.id === id) s.termin = den; });
      });
      Z.cvak('kov');
      rekni('Promise moved to ' + D.datumKratce(den));
    }
  });
}

function navazTahSlibu(el) {
  if (typeof P.tahni !== 'function') return;
  var casovac = null;
  var drzeny = null;
  var drzeno = false;
  var x0 = 0;
  var y0 = 0;

  function pust() {
    clearTimeout(casovac);
    if (drzeny) drzeny.classList.remove('drzi');
    drzeny = null;
  }

  el.addEventListener('pointerdown', function (e) {
    drzeno = false;
    pust();
    if (e.button > 0) return;
    var r = e.target.closest ? e.target.closest('[data-tahat]') : null;
    if (!r) return;
    drzeny = r;
    x0 = e.clientX;
    y0 = e.clientY;
    r.style.setProperty('--t-drzeni', DRZENI + 'ms');
    r.classList.add('drzi');
    casovac = setTimeout(function () {
      var cil = drzeny;
      drzeno = true;
      pust();
      if (cil) zacniTahSlibu(el, cil);
    }, DRZENI);
  });

  el.addEventListener('pointermove', function (e) {
    if (!drzeny) return;
    if (Math.abs(e.clientX - x0) > POSUN_ZRUSI ||
        Math.abs(e.clientY - y0) > POSUN_ZRUSI) pust();
  }, { passive: true });

  el.addEventListener('pointerup', function () { pust(); });
  el.addEventListener('pointercancel', function () { pust(); });

  el.addEventListener('click', function (e) {
    if (!drzeno) return;
    drzeno = false;
    e.preventDefault();
    e.stopPropagation();
  }, true);

  // Podržení na dotykovém displeji jinak vyvolá systémovou nabídku.
  el.addEventListener('contextmenu', function (e) {
    if (e.target.closest && e.target.closest('[data-tahat]')) e.preventDefault();
  });
}

function kresliDen(el, udalostiMesice) {
  var host = p(el, 'denSeznam');
  if (!host) return;

  // Nadpis sekce: den slovy, nebo věta o tom, že se ještě nevybralo.
  if (vybranyDen) {
    var d = D.zDne(vybranyDen);
    pis(el, 'denPod', D.DNY[d.getDay()] + ' \u00b7 ' + D.datumKratce(vybranyDen));
  } else {
    pis(el, 'denPod', 'Tap a day in the grid.');
  }

  if (!vybranyDen) { slozeni(host, ''); return; }
  var u = udalostiMesice.filter(function (x) { return x.den === vybranyDen; });
  // Schuzky nesou mazaci chip, ostatni radky vedou tam, kde vec bydli.
  var bezne = u.filter(function (x) { return x.druh !== 'schuzka'; });
  var schuzky = u.filter(function (x) { return x.druh === 'schuzka'; });
  var kod = bezne.map(radekDne).join('') + schuzky.map(radekSchuzky).join('');
  if (!kod) kod = '<div class="kal-veta">Nothing planned.</div>';
  // Novou schuzku jde zapsat primo u dne, zadny formular. Den je vybrany,
  // takze se nepta kdy, jen s kym a o cem.
  kod += '<div class="center mt2"><button class="q-btn holy" type="button"' +
    ' data-akce="pridejSchuzku">Plan a meeting</button></div>';
  slozeni(host, kod);
}

/** Radek schuzky. Vede nikam, protoze schuzka bydli tady: misto
    odkazu nese mazaci chip. */
function radekSchuzky(u) {
  return '<div class="q-polozka"><span class="telo">' +
    '<span class="nazev">' + esc(u.nadpis) + '</span>' +
    '<span class="druhy">Meeting' + (u.pod ? ' \u00b7 ' + esc(u.pod) : '') + '</span>' +
    '</span><span class="akce"><button class="q-btn tichy" type="button"' +
    ' data-akce="smazSchuzku" data-id="' + esc(u.id) + '">Delete</button></span></div>';
}

// ============================================================
// BOKY NA DESCE
// ============================================================

// Malá kresba do prázdného boku. Stejná řeč jako mřížka, jen menší.
var ASCII_BOK =
  ' __ __ __\n' +
  '|__|__|__|\n' +
  '|__|_o|__|';

function bokPrazdno(veta) {
  return '<pre class="ascii" aria-hidden="true">' + ASCII_BOK + '</pre>' +
    '<div class="kal-veta mt2">' + esc(veta) + '</div>';
}

/** Upcoming · Next five. Nejbližších pět událostí ze všech měsíců,
    tedy odpověď na otázku "co mě čeká dřív než cokoliv jiného". */
function bokPripravy() {
  var hranice = D.den(D.dnes());
  var dalsi = vseUdalosti().filter(function (u) {
    return u.den >= hranice;
  }).slice(0, 5);
  if (!dalsi.length) return bokPrazdno('Nothing planned ahead.');
  return dalsi.map(function (u) {
    return '<div class="row" data-go="' + esc(u.kam) + '" data-id="' +
      esc(u.id) + '"><span class="k">' + esc(zkrat(u.nadpis)) +
      '<span class="muted"> \u00b7 ' + D.datumKratce(u.den) +
      '</span></span><span class="v muted">' + esc(D.zbyva(u.den)) +
      '</span></div>';
  }).join('');
}

/** This week · Counts. Počty podle druhů za běžný týden, pondělí až
    neděle, stejný řez, jaký má D.obdobi('tyden'). */
function bokTydne() {
  var od = D.pondeli(D.dnes());
  var doDne = D.den(D.posun(od, 6));
  var hranice = D.den(od);
  var pocty = {};
  var celkem = 0;
  vseUdalosti().forEach(function (u) {
    if (u.den < hranice || u.den > doDne) return;
    pocty[u.druh] = (pocty[u.druh] || 0) + 1;
    celkem++;
  });
  if (!celkem) return bokPrazdno('Nothing planned this week.');
  return PORADI.filter(function (k) { return pocty[k]; })
    .map(function (k) {
      return '<div class="row"><span class="k">' + esc(DRUH[k]) +
        '</span><span class="v tab">' + pocty[k] + '</span></div>';
    }).join('');
}

/** Legend · Marks. Co která tečka znamená. Čte se z téže mapy, ze
    které kreslí mřížka, takže se nemají kdy rozejít. */
function legenda() {
  return PORADI.map(function (k) {
    return '<div class="row"><span class="k"><i class="kal-tecka t-' + k +
      '" aria-hidden="true"></i>' + esc(DRUH[k]) +
      '</span><span class="v muted">' + esc(VYZNAM[k]) + '</span></div>';
  }).join('');
}

/* LEGENDA PĚTI VZORKŮ (bklit legend.tsx, legend-context.tsx,
   @bklitui/ui 0.0.0; K.legenda v preview/kresba.js, tvar svisle).

   Do 2. září to byly čtyři řádky "tečka, jméno druhu, věta". Chyběl
   pátý vzorek, a byl to ten nejdůležitější: sytost buňky, kterou od
   téhle vlny nese hustota. Legenda kresby ho umí ukázat jako vzorek
   se stupněm (data-stupen), tedy tímtéž kusem barvy, jaký leží
   v mřížce; věta o významu jde do hodnoty vedle jména.

   Tvar svisle, ne vodorovně: v dráze BOKU o 270 bodech by se pět jmen
   s větami vedle sebe zalomilo do šesti řádků a přestalo být řadou.

   Bez kresba.js zůstanou čtyři řádky, tedy dnešní podoba. */
function legendaKresbou(host) {
  var K = window.Etalon.kresba;
  if (!host) return;
  if (!K || !K.legenda) { slozeni(host, legenda()); return; }
  if (host.dataset.legenda === '5') return;
  host.dataset.legenda = '5';
  delete host.dataset.slozeno;
  host.textContent = '';
  var kusy = PORADI.map(function (k, i) {
    return { jmeno: DRUH[k], hodnota: VYZNAM[k], trida: 'kal-' + k, index: i };
  });
  // Pátý vzorek je sytost buňky, ne druh: stupeň 3 je ten, na kterém
  // se hustota ve mřížce pozná nejdřív (grafy.css, oddíl HUSTOTA
  // V KALENDÁŘI: stupeň 3 #12a150 proti tuši 5,60:1).
  kusy.push({ jmeno: 'Busy day', hodnota: 'three or more events',
    trida: 'kal-hustota', stupen: 3, index: 4 });
  host.appendChild(K.legenda(kusy, { tvar: 'svisle' }));
}

/** Celý měsíc po řádcích, tedy pohled List. Události jdou v pořadí
    dne a uvnitř dne v pořadí, v jakém je vrací D.udalosti(); datum
    stojí jako předěl, protože jinak by se seznam nedal číst bez
    mřížky nad ním. Prázdný měsíc řekne větu, ne prázdný rám. */
function seznamMesice(u) {
  if (!u.length) {
    return '<div class="prazdno"><b>Nothing this month</b>' +
      'Deadlines, invoices and promises show up here as they are made.</div>';
  }
  var kod = '';
  var posledni = '';
  u.slice().sort(function (a, b) {
    return a.den < b.den ? -1 : (a.den > b.den ? 1 : 0);
  }).forEach(function (x) {
    if (x.den !== posledni) {
      posledni = x.den;
      kod += '<div class="skupina">' + esc(D.datumKratce(x.den)) + '</div>';
    }
    kod += radekDne(x);
  });
  return kod;
}

// ============================================================
// EXPORT .ICS
// ============================================================

// RFC 5545: v textu se musí osamostatnit zpětné lomítko, středník,
// čárka a konec řádku, jinak se hodnota rozpadne na kusy.
function icsText(s) {
  return String(s === null || s === undefined ? '' : s)
    .replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function icsDen(d) {
  return d.getFullYear() +
    String(d.getMonth() + 1).padStart(2, '0') +
    String(d.getDate()).padStart(2, '0');
}

function razitko() {
  var t = new Date();
  return t.getUTCFullYear() +
    String(t.getUTCMonth() + 1).padStart(2, '0') +
    String(t.getUTCDate()).padStart(2, '0') + 'T' +
    String(t.getUTCHours()).padStart(2, '0') +
    String(t.getUTCMinutes()).padStart(2, '0') +
    String(t.getUTCSeconds()).padStart(2, '0') + 'Z';
}

/** Celodenní událost. UID je deterministické (druh-id), takže opakovaný
    export téhož měsíce dá telefonnímu kalendáři tentýž klíč a události
    se nepouplakují. DTEND bere následující den, jak celodenní události
    iCal počítá. */
function vevent(u) {
  var od = D.zDne(u.den);
  return [
    'BEGIN:VEVENT',
    'UID:' + u.druh + '-' + u.id + '@papayai',
    'DTSTAMP:' + razitko(),
    'DTSTART;VALUE=DATE:' + icsDen(od),
    'DTEND;VALUE=DATE:' + icsDen(D.posun(od, 1)),
    'SUMMARY:' + icsText(u.nadpis + (u.pod ? ', ' + u.pod : '')),
    'END:VEVENT'
  ];
}

/** Stažení souboru. Tatáž cesta jako záloha v 50-system.js: Blob,
    odkaz s download a odvolání adresy po čtyřech vteřinách. */
function stahni(text, jmeno, mime) {
  try {
    var odkaz = document.createElement('a');
    var url = URL.createObjectURL(new Blob([text], { type: mime }));
    odkaz.href = url;
    odkaz.download = jmeno;
    document.body.appendChild(odkaz);
    odkaz.click();
    document.body.removeChild(odkaz);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  } catch (e) {
    rekni('This browser cannot save a file');
    return false;
  }
  return true;
}

function stahniIcs() {
  var u = udalostiMesice(mesic);
  if (!u.length) { rekni('Nothing to export this month'); return; }
  var radky = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Papayai//EN'];
  u.forEach(function (x) { radky = radky.concat(vevent(x)); });
  radky.push('END:VCALENDAR');
  if (stahni(radky.join('\r\n') + '\r\n', 'kalendar.ics', 'text/calendar')) {
    Z.cvak('mechanika');
    rekni('Saved kalendar.ics, ' + D.kusy(u.length, 'event'));
  }
}

// ============================================================
// OBRAZOVKA
// ============================================================

O.kalendar = {

  sestav: function (el) {
    /* LIŠTA POHLEDŮ (Kokonut UI toolbar.tsx 1.0.0, rodina q-nastroje
       v preview/kokonut.css). Modul jen poslouchá; přepnutí kusu,
       aria-pressed i FLIP sousedů obsluhuje kokonut.js. Posluchač sedí
       na obrazovce, ne na liště: událost bublá a obrazovka se skládá
       jednou, kdežto lištu by bylo nutné hledat při každém sestavení. */
    el.addEventListener('q-nastroj', function (e) {
      var jm = e.detail && e.detail.nastroj;
      if (!jm || jm === pohled) return;
      pohled = jm;
      Z.cvak('tik');
      O.kalendar.kresli(el);
    });

    /* ZTLUMENÍ OSTATNÍCH DNŮ PŘI NAJETÍ (bklit heatmap-cells.tsx,
       @bklitui/ui 0.0.0, souhra mirim; CSS .kal-dny.mirim-nekdo
       v grafy.css s krytím 0,45). Jen s myší: na dotyku prst na buňce
       leží a ztlumit pod ním zbytek mřížky by znamenalo zhasnout obraz
       při každém ťuknutí. Číslo 0,45 je z grafy.css naměřené: při 0,3
       klesne rozdíl stupňů 1 a 4 ze 6,83:1 na 1,58:1, při 0,45 zůstává
       2,06:1, tedy stupně se od sebe pořád poznají. */
    if (window.matchMedia && window.matchMedia('(hover: hover)').matches) {
      el.addEventListener('pointerover', function (e) {
        if (e.pointerType === 'touch') return;
        var mrez = el.querySelector('.kal-dny');
        if (!mrez) return;
        var den = e.target.closest ? e.target.closest('.q-den') : null;
        [].forEach.call(mrez.querySelectorAll('.mirim'), function (x) {
          x.classList.remove('mirim');
        });
        if (den && mrez.contains(den)) {
          den.classList.add('mirim');
          mrez.classList.add('mirim-nekdo');
        } else {
          mrez.classList.remove('mirim-nekdo');
        }
      });
      el.addEventListener('pointerleave', function () {
        var mrez = el.querySelector('.kal-dny');
        if (!mrez) return;
        mrez.classList.remove('mirim-nekdo');
        [].forEach.call(mrez.querySelectorAll('.mirim'), function (x) {
          x.classList.remove('mirim');
        });
      });
    }

    // Tah slibu se věší na obrazovku, ne na seznam dne: seznam se při
    // každém překreslení skládá znovu (slozeni přepisuje innerHTML)
    // a posluchač na něm by odešel s ním. Kliknutí za držením polyká
    // navazTahSlibu v zachytávací fázi, takže doběhne dřív než posluchač
    // ťuknutí níž i než obsluha data-go v rámu.
    navazTahSlibu(el);

    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-akce]');
      if (b) {
        var akce = b.dataset.akce;
        if (akce === 'predchozi') {
          posunMesic(-1);
          Z.cvak('tik');
          O.kalendar.kresli(el);
          return;
        }
        if (akce === 'dalsi') {
          posunMesic(1);
          Z.cvak('tik');
          O.kalendar.kresli(el);
          return;
        }
        if (akce === 'dnes') {
          mesic = prvniMesic(D.dnes());
          vybranyDen = D.den(D.dnes());
          Z.cvak('tik');
          O.kalendar.kresli(el);
          return;
        }
        if (akce === 'ics') { stahniIcs(); return; }
        // Schuzka k vybranemu dni. Bez vybraneho dne se nepta, protoze
        // tlacitko stoji v panelu dne a den je tim dan.
        if (akce === 'pridejSchuzku') { zeptejSeNaSchuzku(); return; }
        if (akce === 'smazSchuzku') {
          smazSchuzku(b.dataset.id);
          Z.cvak('guma');
          O.kalendar.kresli(el);
          return;
        }
      }
      // Ťuknutí na den. Rozbalí seznam dne pod mřížkou, žádný dialog:
      // den je část stránky. Druhé ťuknutí na týž den ho složí zpět.
      var den = e.target.closest('[data-den]');
      if (den && !den.disabled) {
        vybranyDen = vybranyDen === den.dataset.den ? '' : den.dataset.den;
        Z.cvak('guma');
        O.kalendar.kresli(el);
      }
    });
  },

  kresli: function (el) {
    if (!el.querySelector('[data-p="mrizka"]')) return;
    if (!mesic) mesic = prvniMesic(D.dnes());

    pis(el, 'mesic', D.MESICE[mesic.getMonth()]);
    pis(el, 'rok', String(mesic.getFullYear()));

    var u = udalostiMesice(mesic);

    // Prázdný měsíc není prázdná mřížka: kresba a věta řeknou víc než
    // padesát tlumených čísel.
    // MŘÍŽKA VŽDY, i nad prázdným měsícem (vlna 8): kalendář bez čísel
    // dnů není kalendář, je to obrázek. Prázdno řekne věta POD mřížkou,
    // kde dřív stála ASCII náhrada.
    // Tři pohledy, jedna data. Mřížka a seznam měsíce se přepínají
    // atributem hidden, ne přepsáním značek: přepnutí zpátky by jinak
    // pokaždé znovu přehrálo příchod dvaačtyřiceti buněk.
    var jeSeznam = pohled === 'seznam';
    var mrizkaHost = p(el, 'mrizka');
    if (mrizkaHost) mrizkaHost.hidden = jeSeznam;
    var seznamBlok = p(el, 'kalSeznamBlok');
    if (seznamBlok) seznamBlok.hidden = !jeSeznam;
    // Den pod mřížkou patří mřížce: v pohledu List je celý měsíc
    // vypsaný po řádcích a jeden vybraný den pod ním by byl týž
    // seznam podruhé.
    var denBlok = p(el, 'denSeznam');
    if (denBlok && denBlok.parentElement) denBlok.parentElement.hidden = jeSeznam;

    if (jeSeznam) slozeni(p(el, 'kalSeznam'), seznamMesice(u));
    else slozeni(mrizkaHost, mrizka(u));

    kresliDen(el, u);

    slozeni(p(el, 'kalPripravy'), bokPripravy());
    slozeni(p(el, 'kalTyden'), bokTydne());
    legendaKresbou(p(el, 'kalLegenda'));
  }
};

// ============================================================
// SCHUZKY, vlna 16 (docs/39-vlna16.md), datová páteř vlny 17
//
// ERPNext appointment: s kym, kdy a kde. Tvar udalosti je tytez
// zavazny tvar jako v data.js (den, druh, nadpis, pod, kam, id),
// takze je mrizka kresli bez jedine zmeny. Od vlny 17 jde kolekce
// schuzky nahoru do tabulky z migrace 0010, takze zapis pres D.zmen()
// a frontu drzi data.js sama. PAST: udalosti schuzky uz sesberUdalosti()
// v data.js znaji, takze tady zadne primichavani nestoji. Kdo by ho
// vratil, uvidi kazdou schuzku dvakrat, v mrizce, v seznamu dne
// i v obou bocich.
// ============================================================

function schuzkySeznam() {
  return ((D.db.schuzky) || []).slice().sort(function (a, b) {
    return String(a.den || '') < String(b.den || '') ? -1 : 1;
  });
}

/** Udalosti vsech schuzek. Cte se z D.udalostiVse(), ne z kolekce:
    to je od vlny 17 jediny zdroj pravdy o tvaru udalosti a jine
    cteni by se s nim rozeslo. */function vsechnySchuzky() {
  return D.udalostiVse().filter(function (u) {
    return u.druh === 'schuzka';
  });
}

/** Schuzka s klientem a volitelnym casem. Cas je objekt { od } s prostym
    retezcem ("9:00"), zadna casova zona: schuzka vznika z rozhovoru
    a clovek rika cas slovy, stacit ma den a zacatek. Prazdny cas je
    null, ne prazdny retezec, at se pri synchronizaci neposila hluchata. */
function pridejSchuzku(den, nazev, kde, klient, cas) {
  var co = String(nazev || '').trim().slice(0, 80);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(den || '') || !co) return null;
  var od = cas && cas.od ? String(cas.od) : '';
  var z = {
    id: 'h' + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100),
    den: den, nazev: co, kde: String(kde || '').trim().slice(0, 80),
    klient: klient || null,
    cas: od ? { od: od, do: cas.do || null } : null
  };
  D.zmen(function (d) { (d.schuzky = d.schuzky || []).unshift(z); });
  return z.id;
}

function smazSchuzku(id) {
  if (!id) return false;
  var bylo = false;
  D.zmen(function (d) {
    var pred = (d.schuzky || []).length;
    d.schuzky = (d.schuzky || []).filter(function (s) { return s && s.id !== id; });
    bylo = d.schuzky.length < pred;
  });
  return bylo;
}

/** Normalizace casu z ruky. "9:05", "09:00" i "9.00" jdou na tvar H:MM,
    cokoli jineho je null: schuzka bez casu je platna a vymyslet cas
    by bylo horsi, nez se zeptat jeste jednou. */
function cistyCas(text) {
  var m = /^\s*(\d{1,2})[.:](\d{2})\s*$/.exec(String(text || ''));
  if (!m) return null;
  var h = parseInt(m[1], 10), mm = parseInt(m[2], 10);
  if (h < 0 || h > 23 || mm < 0 || mm > 59) return null;
  return h + ':' + String(mm).padStart(2, '0');
}

/** Nova schuzka k vybranemu dni ve trech krocich: kdo a co, kde, kdy.
    Klient je volitelny (prvni volba je bez nej), misto i cas jsou
    poznamka, ne podminka. Prazdne odpovedi se neukladaji jako prazdne
    retezce, pole vypadnou zcela. */
function zeptejSeNaSchuzku() {
  var a = A();
  if (!a || !vybranyDen) { rekni('Tap a day first'); return; }
  var den = vybranyDen;
  var nazevSchuzky = '';
  var klientId = null;
  var misto = '';
  var casSchuzky = null;
  var cil = function () {
    pridejSchuzku(den, nazevSchuzky, misto, klientId,
      casSchuzky ? { od: casSchuzky } : null);
    Z.cvak('cedule');
    rekni('Meeting planned, ' + D.datumKratce(den));
  };
  a.vyber('Who and what', [{ nadpis: 'No client', pod: 'just a name', id: '' }]
    .concat((D.db.klienti || []).map(function (k) {
      return { nadpis: esc(k.jmeno), pod: esc(k.mesto || ''), id: k.id };
    })), function (v) {
    klientId = (v && v.id) || null;
    a.dialog('Meeting, ' + D.datumKratce(den), 'Name the meeting', function (text) {
      nazevSchuzky = String(text || '').trim().slice(0, 80);
      if (!nazevSchuzky) { rekni('A meeting needs a name'); return; }
      a.dialog('Where', 'Place or call link', function (kde) {
        misto = String(kde || '').trim().slice(0, 80);
        a.dialog('Time', 'From, like 9:00', function (text) {
          var cas = cistyCas(text);
          if (text && !cas) { rekni('Time needs a clock format, like 9:00'); return; }
          casSchuzky = cas;
          cil();
        });
      });
    });
  });
}

window.Etalon.schuzky = {
  seznam: schuzkySeznam,
  pridej: pridejSchuzku,
  smaz: smazSchuzku,
  udalosti: vsechnySchuzky
};

// ============================================================
// KALENDAR PLUS, BUSINESS vlna 13
//
// Udalosti, ktere D.udalostiVse() nezna: deadliny ukolu a pripominky
// smluv 30 dni pred koncem. Tvar udalosti je tyz zavazny tvar jako
// v data.js (den, druh, nadpis, pod, kam, id), takze je mrizka kresli
// bez jedine zmeny. Jen cteni z D.db, zadny zapis.
// ============================================================

/** Deadliny zivych ukolu jako udalosti. Hotove se nevraceji. */
function kpUkolyUdalosti() {
  return (D.db.ukoly || []).filter(function (u) {
    return u && !u.hotovo && u.deadline;
  }).map(function (u) {
    return {
      den: u.deadline, druh: 'ukol',
      nadpis: String(u.text || '').slice(0, 80),
      pod: 'Priority ' + u.priorita,
      kam: 'terminy', id: u.id
    };
  });
}

/** Pripominky smluv: kazda smlouva s datem konce hlasi 30 dni predem.
    Upozorneni patri do kalendare, ne do smlouvy samotne. */
function kpSmlouvyUdalosti() {
  var dnes = D.den(D.dnes());
  var hranice = D.den(D.posun(D.dnes(), 30));
  return (D.db.smlouvy || []).filter(function (s) {
    return s && s.konec && s.konec >= dnes && s.konec <= hranice;
  }).map(function (s) {
    return {
      den: s.konec, druh: 'smlouva',
      nadpis: 'Contract ends, ' + String(s.dodavatel || '').slice(0, 60),
      pod: D.zbyva(s.konec),
      kam: 'terminy', id: s.id
    };
  });
}

/** Vse nove najednou, serazene po dnech. Kdo chce cely kalendar,
    spoji to s D.udalostiVse() a seradi podle den. */
function kpVse() {
  return kpUkolyUdalosti().concat(kpSmlouvyUdalosti()).sort(function (a, b) {
    return a.den < b.den ? -1 : (a.den > b.den ? 1 : 0);
  });
}

window.Etalon.kalendarPlus = {
  ukolyUdalosti: kpUkolyUdalosti,
  smlouvyUdalosti: kpSmlouvyUdalosti,
  vse: kpVse
};

})();
