// ============================================================
// KALENDAR (vlna 5B, docs/25-vlna5-funkce.md, oddíl F1).
// Jeden pohled na to, co přichází, z dat, která už appka má:
// fáze a termíny zakázek (db.zakazky), lhůty faktur (db.platby),
// sliby (db.sliby) a nálezy Radaru (window.Etalon.zvenku). Všechno
// počítá D.udalosti() a D.udalostiVse() v data.js, tady se jen kreslí.
//
// Mřížka měsíce, seznam dne pod mřížkou, export .ics přes Blob
// (táž cesta jako záloha v 50-system.js) a tři boky na desce.
// Žádná nová perzistence: co tu leží, je pohled, ne záznam.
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
  'schuzka': 'Meeting'
};
var PORADI = ['zakazka', 'faktura', 'slib', 'nalez', 'schuzka'];

// Krátký význam tečky pro legendu. Jediné místo s větou o značení,
// aby se mřížka a legenda nerozešly.
var VYZNAM = {
  'zakazka': 'deadline of a job',
  'faktura': 'payment due on an invoice',
  'slib': 'day a promise is due',
  'nalez': 'closes of a Radar finding',
  'schuzka': 'agreed meeting'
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

  var zacatek = D.pondeli(mesic);
  var dnesek = D.den(D.dnes());
  var kod = '';
  for (var j = 0; j < 42; j++) {
    var d = D.posun(zacatek, j);
    var s = D.den(d);
    if (d.getMonth() !== mesic.getMonth()) {
      // Den sousedního měsíce: vidět, ale tlumený a bez akce, protože
      // jeho události patří jinému listu, který si člověk otočí.
      kod += '<span class="q-den mimo"><span class="kal-cislo">' +
        d.getDate() + '</span></span>';
      continue;
    }
    var u = podle[s] || [];
    kod += '<button type="button" class="q-den kal-den' +
      (s === dnesek ? ' dnes' : '') + '" data-den="' + s + '"' +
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

function radekDne(u) {
  var pod = DRUH[u.druh] || u.druh;
  if (u.pod) pod += ' \u00b7 ' + u.pod;
  return '<button type="button" class="q-polozka klik" data-go="' +
    esc(u.kam) + '" data-id="' + esc(u.id) + '">' +
    '<span class="telo">' +
    '<span class="nazev">' + esc(u.nadpis) + '</span>' +
    '<span class="druhy">' + esc(pod) + '</span>' +
    '</span></button>';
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
    tedy odpověď na otázku "co mě čeká dřív než cokoliv jiného".
    Schůzky jede D.udalostiVse() od vlny 17, nic se nepřimíchává. */
function bokPripravy() {
  var hranice = D.den(D.dnes());
  var dalsi = D.udalostiVse().filter(function (u) {
    return u.den >= hranice;
  }).sort(function (a, b) {
    return a.den < b.den ? -1 : (a.den > b.den ? 1 : 0);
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
  D.udalostiVse().forEach(function (u) {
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
  var u = D.udalosti(mesic || prvniMesic(D.dnes()));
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

    var u = D.udalosti(mesic).sort(function (a, b) {
      return a.den < b.den ? -1 : (a.den > b.den ? 1 : 0);
    });

    // Prázdný měsíc není prázdná mřížka: kresba a věta řeknou víc než
    // padesát tlumených čísel.
    // MŘÍŽKA VŽDY, i nad prázdným měsícem (vlna 8): kalendář bez čísel
    // dnů není kalendář, je to obrázek. Prázdno řekne věta POD mřížkou,
    // kde dřív stála ASCII náhrada.
    slozeni(p(el, 'mrizka'), mrizka(u));

    kresliDen(el, u);

    slozeni(p(el, 'kalPripravy'), bokPripravy());
    slozeni(p(el, 'kalTyden'), bokTydne());
    slozeni(p(el, 'kalLegenda'), legenda());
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
