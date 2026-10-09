// ============================================================
// KALENDAR as planning surface (Liquid Glass rebuild).
// One surface for everything with a day. Agenda is the default view
// on mobile, month and week grids and the month list stay where they
// make sense, tapping a day opens its detail under the grid.
//
// Everything is read live from shared sources, never stored twice:
// job milestones, invoice dues, promises, radar closings and meetings
// come through D.udalostiVse(), task deadlines and contract endings
// through kalendarPlus below, my own tax and insurance dates through
// D.mojeTerminy(), statutory obligations through D.terminovnik() and
// proposal follow ups through D.followup(). One source never grows
// a second record next to itself here.
//
// Writing goes through existing doors only: meetings through
// Etalon.schuzky, tasks through Etalon.ukoly, a dragged promise moves
// through D.zmen on its own slib record. Editing otherwise lives on
// the owning screen behind data-go links.
// ============================================================
(function () {
'use strict';

window.Etalon.obrazovky = window.Etalon.obrazovky || {};
var O = window.Etalon.obrazovky;
var D = window.Etalon.data;

// Motion and sound are optional build layers, the screen must not lean
// on them. Fallbacks end in the same state, only at once.
var P = window.Etalon.pohyb || {
  zmena: function (el, t) { if (el) el.textContent = t; },
  lamely: function () {}
};
var Z = window.Etalon.zvuk || { cvak: function () {} };

// The frame assembles after the modules, so it is looked up on use.
function A() { return window.Etalon.app; }

function rekni(text) { var a = A(); if (a) a.rekni(text); }

// ============================================================
// TOOLS
// ============================================================

function p(el, klic) { return el.querySelector('[data-p="' + klic + '"]'); }

/** Text write on change only. Kresli runs on every data change and a
    needless write would restart transitions and the press state. */
function pis(el, klic, text) {
  var x = p(el, klic);
  if (x && x.textContent !== text) x.textContent = text;
  return x;
}

/** Content write on change only. Same reason as pis(), for composed
    blocks the module owns as a whole. */
function slozeni(host, kod) {
  if (!host || host.dataset.slozeno === kod) return host;
  host.innerHTML = kod;
  host.dataset.slozeno = kod;
  return host;
}

/** Names and titles are typed by people, nothing raw goes to markup. */
var esc = window.Etalon.esc;

function velke(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

// A long name is cut in the rail. Wrapped to two lines it would turn
// the row into a paragraph and the rail would outgrow its list.
var JMENO_STROP = 24;

function zkrat(text) {
  var t = String(text || '').trim();
  return t.length > JMENO_STROP ? t.slice(0, JMENO_STROP - 1).trim() + '\u2026' : t;
}

// Kind keys are Czech (data), the display map is English. The order is
// also the order of marks in a day cell and of legend rows. Meeting is
// an ERPNext appointment and arrives through D.udalostiVse() from
// data.js (sesberUdalosti): whoever mixed the meeting collection in a
// second time would see every meeting twice, in the grid and in rails.
var DRUH = {
  'zakazka': 'Job milestone',
  'faktura': 'Deadline',
  'slib': 'Follow-up',
  'nalez': 'Milestone',
  'schuzka': 'Meeting',
  'ukol': 'Task',
  'smlouva': 'Deadline',
  'moje': 'My own deadline',
  'povinnost': 'Obligation',
  'followup': 'Follow-up'
};
var PORADI = ['zakazka', 'faktura', 'slib', 'nalez', 'schuzka', 'ukol',
  'smlouva', 'moje', 'povinnost', 'followup'];

// Short meaning of a mark for the legend. The single place with a
// sentence about marking, so grid and legend cannot drift apart.
var VYZNAM = {
  'zakazka': 'deadline of a job',
  'faktura': 'payment due on an invoice',
  'slib': 'day a promise is due',
  'nalez': 'closes of a Radar finding',
  'schuzka': 'agreed meeting',
  'ukol': 'day a task is due',
  'smlouva': 'day a contract runs out',
  'moje': 'my own tax or insurance date',
  'povinnost': 'statutory duty from Deadlines',
  'followup': 'sent offer with no reply'
};

// ============================================================
// PLANNING KINDS AND FILTERS
//
// Five planning kinds over the ten event kinds above. A milestone is a
// date the work moves towards (job phase, radar closing), a deadline
// is a date money or law moves towards (invoice, contract, my own
// tax, statutory duty), a meeting is agreed time, a follow-up is an
// open word (promise, unanswered proposal), a task is my own work item.
var TYP = {
  'deadline': ['faktura', 'smlouva', 'moje', 'povinnost'],
  'meeting': ['schuzka'],
  'followup': ['slib', 'followup'],
  'task': ['ukol'],
  'milestone': ['zakazka', 'nalez']
};
var TYPJMENO = {
  'deadline': 'Deadline',
  'meeting': 'Meeting',
  'followup': 'Follow-up',
  'task': 'Task',
  'milestone': 'Milestone'
};

function typDruhu(druh) {
  var k;
  for (k in TYP) {
    if (TYP[k].indexOf(druh) >= 0) return k;
  }
  return '';
}

// Filter state lives on the screen only, nothing is stored: it is the
// position of a hand above the surface, not a property of the data.
var filtry = { typ: 'vse', klient: '', zakazka: '', clovek: '' };
var rozsah = 'vse';

// Module state: shown month (first day as Date) and expanded day
// (YYYY-MM-DD string). Both live on the screen only.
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
   ALL DATED ITEMS, INCLUDING DUTIES AND NUDGES

   D.udalosti() and D.udalostiVse() know job, invoice, promise, radar
   and meeting sources. Statutory obligations (D.terminovnik) and
   proposal follow ups (D.followup) are missing between them, yet both
   have a day the planner opens for. They join here, read only, in the
   same binding event shape as data.js (den, druh, nadpis, pod, kam,
   id), so grid, agenda, rails and the .ics export draw them with no
   further change.

   Follow up day is derived, not stored: a proposal sent 7, 14 or 30
   days ago asks for a nudge today, so its agenda day is odeslano plus
   the bucket. Recomputed on every draw, never written anywhere.
   ============================================================ */
function povinnostUdalosti() {
  if (typeof D.terminovnik !== 'function') return [];
  // Datum zákona je začátek účinnosti. Po něm povinnost trvá, ale
  // nepředstavuje opožděnou událost; v kalendáři proto necháme jen budoucí začátky.
  return D.terminovnik().filter(function (x) {
    return x.dnu >= 0;
  }).map(function (x) {
    return {
      den: x.kdy, druh: 'povinnost',
      nadpis: String(x.co || '').slice(0, 80),
      pod: 'Statutory, ' + String(x.koho || ''),
      kam: 'terminy', id: x.kdy
    };
  });
}

function akceNabidky(n, dnu) {
  var od = D.zDne(n.odeslano);
  return D.den(new Date(od.getFullYear(), od.getMonth(), od.getDate() + dnu));
}

function followupUdalosti() {
  if (typeof D.followup !== 'function') return [];
  var ven = [];
  var kos;
  try { kos = D.followup(); } catch (e) { return []; }
  [['sedm', 7], ['ctrnact', 14], ['tricet', 30]].forEach(function (par) {
    (kos[par[0]] || []).forEach(function (r) {
      var n = r && r.nabidka;
      if (!n || !n.odeslano) return;
      ven.push({
        den: akceNabidky(n, par[1]), druh: 'followup',
        nadpis: 'Follow up, ' + String(D.jmenoKlienta(n.klient) || 'proposal').slice(0, 60),
        pod: 'Sent ' + r.dnu + ' days ago, no reply',
        kam: 'nabidky', id: n.id
      });
    });
  });
  return ven;
}

function agendaVse() {
  var ven = vseUdalosti().concat(povinnostUdalosti(), followupUdalosti());
  return ven.sort(function (a, b) {
    return a.den < b.den ? -1 : (a.den > b.den ? 1 : 0);
  });
}

/* Tasks without a date never reach the grid: there is no day to draw
   them on. They still belong to the agenda, in their own group at the
   end. Read through Etalon.ukoly, the same door as everywhere else. */
function ukolyBezData() {
  var U = window.Etalon.ukoly;
  if (!U || typeof U.seznam !== 'function') return [];
  return U.seznam().filter(function (u) { return u && !u.deadline; })
    .map(function (u) {
      return {
        den: '', druh: 'ukol',
        nadpis: String(u.text || '').slice(0, 80),
        pod: 'Priority ' + u.priorita,
        kam: 'provoz', id: u.id
      };
    });
}

function vseUdalosti() {
  var plus = window.Etalon.kalendarPlus;
  var ven = (D.udalostiVse() || []).slice();
  if (plus && typeof plus.vse === 'function') ven = ven.concat(plus.vse());
  // Own tax and insurance dates, wave 16. The data layer returns them
  // ready in mojeTerminy(days) in event shape already. They are not
  // computed here: advances and returns belong to one place, data.js.
  // A year ahead is the same horizon as the outlook and the duty table.
  if (typeof D.mojeTerminy === 'function') ven = ven.concat(D.mojeTerminy(365));
  return ven.sort(function (a, b) {
    return a.den < b.den ? -1 : (a.den > b.den ? 1 : 0);
  });
}

function udalostiMesice(m) {
  var m0 = m || prvniMesic(D.dnes());
  return agendaVse().filter(function (u) {
    return D.stejnyMesic(D.zDne(u.den), m0);
  });
}

/* ============================================================
   RELATION RESOLVE FOR FILTERS

   Events carry kam and id, not relations. Filtering by client,
   project or person resolves the source record live on every draw,
   through the same doors as the owning screens. No cache, no second
   table: a cache would age and rewrite what a hand just wrote.

   Person is the work owner (ukol.kdo, slib.kdo). Everything without
   an owner passes the person filter: in a solo tool all of it is
   mine unless assigned, and hiding ownerless rows under a name would
   hide meetings and invoices that simply have no owner field.
   ============================================================ */
function najdiV(kolekce, id) {
  var l = D.db[kolekce] || [];
  for (var i = 0; i < l.length; i++) {
    if (l[i] && l[i].id === id) return l[i];
  }
  return null;
}

function zdrojUdalosti(u) {
  var ven = { klient: '', zakazka: '', clovek: '' };
  if (!u) return ven;
  var z;
  if (u.druh === 'ukol') {
    z = najdiV('ukoly', u.id);
    if (z) { ven.klient = z.klient || ''; ven.zakazka = z.zakazka || ''; ven.clovek = z.kdo || ''; }
  } else if (u.druh === 'slib') {
    z = najdiV('sliby', u.id);
    if (z) { ven.klient = z.komu || ''; ven.clovek = z.kdo || ''; }
  } else if (u.druh === 'schuzka') {
    z = najdiV('schuzky', u.id);
    if (z) ven.klient = z.klient || '';
  } else if (u.druh === 'followup') {
    z = najdiV('nabidky', u.id);
    if (z) ven.klient = z.klient || '';
  } else if (u.kam === 'zakazka') {
    z = D.zakazka(u.id);
    if (z) { ven.zakazka = z.id || ''; ven.klient = z.klient || ''; }
  } else if (u.druh === 'faktura') {
    z = najdiV('platby', u.id);
    if (z) {
      if (z.zakazka) {
        var zk = D.zakazka(z.zakazka);
        if (zk) { ven.zakazka = zk.id || ''; ven.klient = zk.klient || ''; }
      } else ven.klient = z.klient || '';
    }
  }
  return ven;
}

function projdeFiltrem(u) {
  if (filtry.typ !== 'vse' && TYP[filtry.typ].indexOf(u.druh) < 0) return false;
  // Type follow-up shows open words only: a kept promise is a filed
  // paper, not a plan.
  if (u.druh === 'slib') {
    var s = najdiV('sliby', u.id);
    if (s && s.splneno) return false;
  }
  var z = zdrojUdalosti(u);
  if (filtry.klient && z.klient !== filtry.klient) return false;
  if (filtry.zakazka && z.zakazka !== filtry.zakazka) return false;
  if (filtry.clovek && z.clovek && z.clovek !== filtry.clovek) return false;
  return true;
}

// ============================================================
// VIEW: AGENDA, MONTH, WEEK, LIST
//
// Four views of the same days, not four screens. The position is
// module state, not data: it is where a hand stands above the
// planner, and after closing the app the planner opens in agenda.
//
// The toolbar is served by kokonut.js (q-nastroje family) firing a
// q-nastroj event; the module listens and redraws. Switching
// segments, aria-pressed and neighbour FLIP belong to the family.
// ============================================================

var pohled = 'agenda';

// ============================================================
// GRID
// ============================================================

/** Kind marks under a day number. At most three marks by kind, and a
    count next to them when the day carries more. */
function tecky(u) {
  var druhy = [];
  u.forEach(function (x) {
    if (druhy.indexOf(x.druh) < 0) druhy.push(x.druh);
  });
  var kod = '<span class="kal-tecky">';
  druhy.slice(0, 3).forEach(function (k) {
    kod += '<i class="kal-tecka t-' + esc(k) + '" role="img" aria-label="' +
      esc(VYZNAM[k] || 'event') + '"></i>';
  });
  if (u.length > 3) kod += '<b class="kal-kolik">' + u.length + '</b>';
  return kod + '</span>';
}

/** Accessible name of one day cell. The bare number says nothing about
    what the day holds, and the marks under it are five pixel dots whose
    kind the eye only guesses from colour. The name carries the full date
    and then what the day actually holds, read off the same event array
    the marks and the detail under the grid read off. Visible text does
    not change: an aria-label is not rendered, so preview/check.js
    measures no new text and no new background. */
function jmenoDne(s, u) {
  var den = D.datum(s);
  if (!u.length) return den + ', no events';
  return den + ', ' + u.length + ' ' + (u.length === 1 ? 'event' : 'events') +
    ': ' + u.map(function (x) {
      return (DRUH[x.druh] || 'Event') + ' ' + String(x.nadpis || '');
    }).join(', ');
}

/** Six weeks, always. A steady grid height never jumps between months
    and days outside the month go dimmed, so the surplus never harms. */
function mrizka(udalosti) {
  var podle = {};
  udalosti.forEach(function (u) {
    if (!podle[u.den]) podle[u.den] = [];
    podle[u.den].push(u);
  });

  var hlavicka = '<div class="q-kalendar-tyden kal-hlavicka">';
  // Header runs Monday to Sunday, the same cut as D.pondeli();
  // indexes 1 to 0 of the DNY_2 table.
  for (var i = 1; i <= 7; i++) {
    // The full weekday name goes in the accessible name, the short form
    // stays on screen. Chromium names a plain span from aria-label
    // (role generic, name "Monday", measured), so no grid role is needed
    // and none is added: preview/apple-gate-role.cjs:29 does not know
    // gridcell, and a role on a native button would land in bezRole.
    hlavicka += '<span aria-label="' + esc(D.DNY[i % 7]) + '">' +
      D.DNY_2[i % 7] + '</span>';
  }
  hlavicka += '</div>';

  // WEEK draws the same shape, only shorter. Start moves to Monday of
  // the week holding the picked day (or today), seven cells instead of
  // forty two. Header, cell and marks stay identical, only rows leave.
  var dnesek = D.den(D.dnes());
  var zacatek = D.pondeli(pohled === 'tyden' ? D.zDne(vybranyDen || dnesek) : mesic);
  var poli = (pohled === 'tyden') ? 7 : 42;
  var kod = '';
  for (var j = 0; j < poli; j++) {
    var d = D.posun(zacatek, j);
    var s = D.den(d);
    // In the Week view a neighbouring month day draws as a full day:
    // a week across a month break has seven days, not three dimmed
    // ones, and its events belong to the same week.
    if (d.getMonth() !== mesic.getMonth() && pohled !== 'tyden') {
      // Neighbouring month day: visible but dimmed and without action,
      // because its events belong to another sheet to turn to.
      kod += '<span class="q-den mimo"><span class="kal-cislo">' +
        d.getDate() + '</span></span>';
      continue;
    }
    var u = podle[s] || [];
    /* Density as cell saturation. Level comes from G.stupenHustoty in
       moduly/05-graf.js, colours live in grafy.css. Saturation carries
       COUNT, marks carry KIND; two different things on one cell, so
       both stay. Thresholds are fixed, not computed from data: in a
       month with a single event computed thresholds would paint a one
       as the deepest level. Behind a guard: without 05-graf.js the
       cell stays classless, the shape of today. */
    var G = window.Etalon.graf;
    var stupen = (G && G.stupenHustoty) ? G.stupenHustoty(u.length) : 0;
    kod += '<button type="button" class="q-den kal-den' +
      (stupen ? ' hustota-' + stupen : '') +
      (s === dnesek ? ' dnes' : '') + '" data-den="' + s + '"' +
      ' data-sloupec="' + s + '"' +
      ' aria-label="' + esc(jmenoDne(s, u)) + '"' +
      (s === vybranyDen ? ' aria-selected="true"' : '') + '>' +
      '<span class="kal-cislo">' + d.getDate() + '</span>' +
      (u.length ? tecky(u) : '') +
      '</button>';
  }
  return hlavicka + '<div class="kal-dny">' + kod + '</div>';
}

// ============================================================
// DAY UNDER THE GRID
// ============================================================

/** Unkept promise. Only for it is the day a property a hand may
    rewrite; a job date, an invoice due and a finding deadline compute
    from elsewhere and dragging would change nothing but the truth. */
function tazitelnySlib(u) {
  if (u.druh !== 'slib' || !D.db || !D.db.sliby) return false;
  var s = D.db.sliby.filter(function (x) { return x.id === u.id; })[0];
  return !!(s && !s.splneno && s.termin);
}

function radekDne(u) {
  var pod = DRUH[u.druh] || u.druh;
  if (u.pod) pod += ' \u00b7 ' + u.pod;
  /* The drag handle rides on the promise row, not on every event (see
     PROMISE MOVE BY DRAG below). touch-action stands inline, not in
     screen CSS: 37-kalendar.html belongs to another lane and the
     browser reads touch-action at touch START, so writing it at run
     time (in zacniTahSlibu) is late and the first drag after touch
     would fall through to page scroll. */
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
// PROMISE MOVE BY DRAG
//
// A grid cell carries data-sloupec since the second wave, but nobody
// read it: P.tahni had a single caller in the whole repo. It came
// alive for the one event kind where the day has an owner: the
// unkept promise. Dragging it to the next cell rewrites the termin
// field of an existing record through the single allowed door, D.zmen.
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

  // Holding on a touch display would call the system menu instead.
  el.addEventListener('contextmenu', function (e) {
    if (e.target.closest && e.target.closest('[data-tahat]')) e.preventDefault();
  });
}

function kresliDen(el, udalostiMesice) {
  var host = p(el, 'denSeznam');
  if (!host) return;

  // Section title: the day in words, or the sentence that nothing
  // was picked yet.
  if (vybranyDen) {
    var d = D.zDne(vybranyDen);
    pis(el, 'denPod', D.DNY[d.getDay()] + ' \u00b7 ' + D.datumKratce(vybranyDen));
  } else {
    pis(el, 'denPod', 'Tap a day in the grid.');
  }

  if (!vybranyDen) { slozeni(host, ''); return; }
  var u = udalostiMesice.filter(function (x) { return x.den === vybranyDen; });
  // Meetings carry a delete chip, other rows lead where the thing
  // lives. Tasks carry a done switch: the day is where their date
  // shows, so the day is where they get checked off.
  var bezne = u.filter(function (x) { return x.druh !== 'schuzka' && x.druh !== 'ukol'; });
  var schuzky = u.filter(function (x) { return x.druh === 'schuzka'; });
  var ukoly = u.filter(function (x) { return x.druh === 'ukol'; });
  var kod = bezne.map(radekDne).join('') +
    schuzky.map(radekSchuzky).join('') + ukoly.map(radekUkoluDne).join('');
  if (!kod) kod = '<div class="kal-veta">Nothing planned.</div>';
  // A new meeting or task goes straight to the picked day, no form.
  // The day is picked, so nobody asks when any more, only with whom
  // and about what.
  kod += '<div class="center mt2"><button class="q-btn holy" type="button"' +
    ' data-akce="pridejSchuzku">Plan a meeting</button> ' +
    '<button class="q-btn holy" type="button"' +
    ' data-akce="pridejUkol">Add a task</button></div>';
  slozeni(host, kod);
}

/** Meeting row. Leads nowhere, because the meeting lives here:
    instead of a link it carries a delete chip. */
function radekSchuzky(u) {
  return '<div class="q-polozka"><span class="telo">' +
    '<span class="nazev">' + esc(u.nadpis) + '</span>' +
    '<span class="druhy">Meeting' + (u.pod ? ' \u00b7 ' + esc(u.pod) : '') + '</span>' +
    '</span><span class="akce"><button class="q-btn tichy" type="button"' +
    ' data-akce="smazSchuzku" data-id="' + esc(u.id) + '">Delete</button></span></div>';
}

/** Task row for the day detail. Leads to Operations behind data-go,
    the check lives on the row: the day shows the date, so the day is
    where it gets checked off. */
function radekUkoluDne(u) {
  return '<div class="q-polozka"><button class="q-zatrzitko" type="button"' +
    ' role="checkbox" aria-checked="false" aria-label="' + esc(u.nadpis) + '"' +
    ' data-akce="splnUkol" data-id="' + esc(u.id) + '"><i class="znak"></i></button>' +
    '<span class="telo">' +
    '<span class="nazev">' + esc(u.nadpis) + '</span>' +
    '<span class="druhy">Task' + (u.pod ? ' \u00b7 ' + esc(u.pod) : '') + '</span>' +
    '</span><span class="akce"><button class="q-btn tichy" type="button"' +
    ' data-go="provoz" data-id="' + esc(u.id) + '">Open</button></span></div>';
}

// ============================================================
// AGENDA
//
// The default view: everything dated in one chronological list,
// grouped by Overdue, Today, Next 7 days and Later, plus dateless
// tasks at the end. Range chips narrow to one group without opening
// the grid, type chips narrow to a planning kind, selects narrow to
// a client, a project or a person. Every row leads to its owner or
// carries its own switch; nothing is edited into a copy.
// ============================================================

var SKUPINY = [
  ['poSplatnosti', 'Overdue'],
  ['dnes', 'Today'],
  ['dalsi', 'Next 7 days'],
  ['pozdeji', 'Later'],
  ['bezData', 'Without date']
];

function skupinaDne(den, dnes) {
  if (den < dnes) return 'poSplatnosti';
  if (den === dnes) return 'dnes';
  var tyden = D.den(D.posun(D.zDne(dnes), 7));
  if (den <= tyden) return 'dalsi';
  return 'pozdeji';
}

function jmenoSkupiny(klic) {
  for (var i = 0; i < SKUPINY.length; i++) {
    if (SKUPINY[i][0] === klic) return SKUPINY[i][1];
  }
  return klic;
}

/** One agenda row. Plain kinds are a single button to their owner.
    Meetings and tasks carry their own switch, so they are a div: a
    button inside a button is invalid markup and the press would fire
    both doors at once. */
function radekAgendy(u) {
  var typ = typDruhu(u.druh);
  var pod = (TYPJMENO[typ] || DRUH[u.druh] || u.druh) + (u.pod ? ' \u00b7 ' + u.pod : '');
  var znacka = '<span class="plan-znacka"><i class="kal-tecka t-' +
    esc(u.druh) + '" role="img" aria-label="' +
    esc(VYZNAM[u.druh] || 'event') + '"></i></span>';
  var bok = u.den
    ? '<span class="plan-bok"><span class="neu-chip">' + esc(D.datumKratce(u.den)) +
      '</span><span class="neu-chip">' + esc(D.zbyva(u.den)) + '</span></span>'
    : '<span class="plan-bok"><span class="neu-chip">no date</span></span>';
  var telo = '<span class="plan-telo"><span class="plan-nazev">' + esc(u.nadpis) +
    '</span><span class="plan-pod">' + esc(pod) + '</span></span>';
  if (u.druh === 'schuzka') {
    return '<div class="plan-radek">' + znacka + telo + bok +
      '<button class="plan-ukon" type="button" data-akce="smazSchuzku"' +
      ' data-id="' + esc(u.id) + '">Delete</button></div>';
  }
  if (u.druh === 'ukol') {
    return '<div class="plan-radek">' + znacka + telo + bok +
      '<button class="plan-ukon" type="button" data-go="provoz"' +
      ' data-id="' + esc(u.id) + '">Open</button>' +
      '<button class="plan-ukon" type="button" data-akce="splnUkol"' +
      ' data-id="' + esc(u.id) + '">Done</button></div>';
  }
  return '<button type="button" class="plan-radek" data-go="' +
    esc(u.kam) + '" data-id="' + esc(u.id) + '">' + znacka + telo + bok + '</button>';
}

function kresliAgendu(el, vse) {
  var host = p(el, 'agendaSeznam');
  if (!host) return;
  var dnes = D.den(D.dnes());
  var kos = {};
  vse.filter(projdeFiltrem).forEach(function (u) {
    var g = skupinaDne(u.den, dnes);
    (kos[g] = kos[g] || []).push(u);
  });
  if (rozsah === 'vse') {
    ukolyBezData().filter(projdeFiltrem).forEach(function (u) {
      (kos.bezData = kos.bezData || []).push(u);
    });
  }
  var kod = '';
  SKUPINY.forEach(function (par) {
    if (rozsah !== 'vse' && par[0] !== rozsah) return;
    var l = kos[par[0]] || [];
    if (!l.length) return;
    kod += '<div class="plan-skupina">' + esc(par[1]) + '</div>' +
      l.map(radekAgendy).join('');
  });
  if (!kod) {
    kod = '<div class="neu-card-well"><b>Nothing here</b>' +
      '<span>Widen the range or clear the filters to see more.</span></div>';
  }
  slozeni(host, kod);
}

/** Filter chips follow the state, selects refill from live data. The
    refill keeps its fingerprint: rebuilding options on every draw
    would drop focus from the select a hand just touched. */
function naplnSelect(el, klic, volby, hodnota, vseText) {
  var s = p(el, klic);
  if (!s) return;
  var otisk = volby.map(function (v) { return v.id; }).join('|') + '##' + hodnota;
  if (s.dataset.otisk === otisk) return;
  s.dataset.otisk = otisk;
  var kod = '<option value="">' + esc(vseText) + '</option>' + volby.map(function (v) {
    return '<option value="' + esc(v.id) + '"' +
      (v.id === hodnota ? ' selected' : '') + '>' + esc(v.jm) + '</option>';
  }).join('');
  s.innerHTML = kod;
}

function kresliFiltry(el) {
  var host;
  var aktivnich = (rozsah !== 'vse' ? 1 : 0) +
    (filtry.typ !== 'vse' ? 1 : 0) +
    (filtry.klient ? 1 : 0) +
    (filtry.zakazka ? 1 : 0) +
    (filtry.clovek ? 1 : 0);
  var pocitadlo = p(el, 'agendaFilterCount');
  if (pocitadlo) {
    pocitadlo.textContent = aktivnich ? String(aktivnich) : '';
    pocitadlo.hidden = aktivnich === 0;
  }
  host = p(el, 'agendaRozsah');
  if (host) {
    [].forEach.call(host.querySelectorAll('[data-akce="rozsah"]'), function (b) {
      b.setAttribute('aria-pressed', b.dataset.rozsah === rozsah ? 'true' : 'false');
    });
  }
  host = p(el, 'filtrTyp');
  if (host) {
    [].forEach.call(host.querySelectorAll('[data-akce="typ"]'), function (b) {
      b.setAttribute('aria-pressed', b.dataset.typ === filtry.typ ? 'true' : 'false');
    });
  }
  var klienti = (D.db.klienti || []).slice().sort(function (a, b) {
    return String(a.jmeno || '') < String(b.jmeno || '') ? -1 : 1;
  }).map(function (k) { return { id: k.id, jm: String(k.jmeno || '').slice(0, 40) }; });
  naplnSelect(el, 'filtrKlient', klienti, filtry.klient, 'All clients');
  var projekty = (D.db.zakazky || []).filter(function (z) { return z && z.faze < 6; })
    .map(function (z) {
      var jm = (z.cislo ? z.cislo + ' ' : '') + String(z.nazev || '').slice(0, 32);
      return { id: z.id, jm: jm };
    });
  naplnSelect(el, 'filtrZakazka', projekty, filtry.zakazka, 'All projects');
  var lide = [];
  try {
    lide = (D.lide() || []).map(function (c) { return { id: c.id, jm: String(c.jm || '').slice(0, 40) }; });
  } catch (e) { lide = []; }
  naplnSelect(el, 'filtrClovek', lide, filtry.clovek, 'Everyone');
}

// ============================================================
// RAILS ON THE DESK
// ============================================================

// The rail uses a local calendar symbol for its empty state.
function ikonaPrazdna(jmeno) {
  var ikony = window.Etalon.ikony;
  return ikony && ikony.prazdno ? ikony.prazdno(jmeno) : '';
}

function bokPrazdno(veta) {
  return ikonaPrazdna('calendar') +
    '<div class="kal-veta mt2">' + esc(veta) + '</div>';
}

/** Upcoming, next five. Nearest five dated items across all months,
    the answer to what comes before anything else. */
function bokPripravy() {
  var hranice = D.den(D.dnes());
  var dalsi = agendaVse().filter(function (u) {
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

/** This week, counts. Counts by kind for the running week, Monday to
    Sunday, the same cut as D.obdobi('tyden'). */
function bokTydne() {
  var od = D.pondeli(D.dnes());
  var doDne = D.den(D.posun(od, 6));
  var hranice = D.den(od);
  var pocty = {};
  var celkem = 0;
  agendaVse().forEach(function (u) {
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

/** Legend, marks. What each mark means, read from the same map the
    grid draws from, so the two never drift apart. */
function legenda() {
  var kod = PORADI.map(function (k) {
    return '<div class="row"><span class="k">' + esc(DRUH[k]) +
      '<i class="kal-tecka t-' + k + '" aria-hidden="true"></i>' +
      '</span><span class="v muted">' + esc(VYZNAM[k]) + '</span></div>';
  }).join('');
  return kod + '<div class="row"><span class="k">Busy day' +
    '<i class="kal-tecka t-hustota" aria-hidden="true"></i>' +
    '</span><span class="v muted">three or more events</span></div>';
}

/** Whole month row by row, the List view. Events run in day order; the
    date stands as a divider, otherwise the list cannot be read without
    the grid above it. An empty month says a sentence, not an empty
    frame. */
function seznamMesice(u) {
  if (!u.length) {
    return '<div class="neu-card-well"><b>Nothing this month</b>' +
      '<span>Deadlines, meetings and promises show up here as they are made.</span></div>';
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

// RFC 5545: backslash, semicolon, comma and line end must be escaped
// in text, otherwise the value falls apart into pieces.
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

/** All-day event. UID is deterministic (kind-id), so re-exporting the
    same month hands the phone calendar the same key and events never
    pile up. DTEND takes the next day, the way iCal counts all-day. */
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

/** File download. Same path as the backup in 50-system.js: Blob, link
    with download, address revoked after four seconds. */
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
// SCREEN
// ============================================================

O.kalendar = {

  sestav: function (el) {
    /* View toolbar (Kokonut UI toolbar, q-nastroje family). The module
       only listens; switching segments, aria-pressed and neighbour
       FLIP are served by kokonut.js. The listener sits on the screen,
       not on the toolbar: the event bubbles and the screen assembles
       once, while the toolbar would have to be found on every build. */
    el.addEventListener('q-nastroj', function (e) {
      var jm = e.detail && e.detail.nastroj;
      if (!jm || jm === pohled) return;
      pohled = jm;
      Z.cvak('tik');
      O.kalendar.kresli(el);
    });

    /* Dimming other days on hover. Mouse only: on touch the finger
       lies on the cell and dimming the rest would black out the
       picture on every tap. */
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

    // Promise drag hangs on the screen, not on the day list: the list
    // recomposes on every redraw (slozeni rewrites innerHTML) and a
    // listener on it would leave with it.
    navazTahSlibu(el);

    // Filter selects write state and redraw. Change, not click: the
    // value is final on close, not on every key.
    el.addEventListener('change', function (e) {
      var s = e.target.closest ? e.target.closest('select[data-p]') : null;
      if (!s) return;
      if (s.dataset.p === 'filtrKlient') filtry.klient = s.value || '';
      else if (s.dataset.p === 'filtrZakazka') filtry.zakazka = s.value || '';
      else if (s.dataset.p === 'filtrClovek') filtry.clovek = s.value || '';
      else return;
      O.kalendar.kresli(el);
    });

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
        if (akce === 'rozsah') {
          rozsah = b.dataset.rozsah || 'vse';
          Z.cvak('tik');
          O.kalendar.kresli(el);
          return;
        }
        if (akce === 'typ') {
          filtry.typ = b.dataset.typ || 'vse';
          Z.cvak('tik');
          O.kalendar.kresli(el);
          return;
        }
        if (akce === 'filtrZrusit') {
          filtry = { typ: 'vse', klient: '', zakazka: '', clovek: '' };
          rozsah = 'vse';
          Z.cvak('guma');
          O.kalendar.kresli(el);
          return;
        }
        // Meeting at the picked day. Without a picked day today holds:
        // the create buttons stand in the agenda, where no day is
        // picked by tapping.
        if (akce === 'pridejSchuzku') { zeptejSeNaSchuzku(); return; }
        if (akce === 'pridejUkol') { zeptejSeNaUkol(); return; }
        if (akce === 'splnUkol') {
          var U = window.Etalon.ukoly;
          if (U && typeof U.spln === 'function') U.spln(b.dataset.id);
          Z.cvak('kov');
          O.kalendar.kresli(el);
          return;
        }
        if (akce === 'smazSchuzku') {
          smazSchuzku(b.dataset.id);
          Z.cvak('guma');
          O.kalendar.kresli(el);
          return;
        }
      }
      // Tap on a day. Expands the day list under the grid, no dialog:
      // the day is part of the page. Tapping the same day folds back.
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

    var vse = agendaVse();
    var u = vse.filter(function (x) {
      return D.stejnyMesic(D.zDne(x.den), mesic);
    });

    // One view at a time, the rest hides with the hidden attribute,
    // not by rewriting markup: switching back would otherwise replay
    // the arrival of every cell.
    var jeAgenda = pohled === 'agenda';
    var jeSeznam = pohled === 'seznam';
    var jeMrizka = pohled === 'mesic' || pohled === 'tyden';
    var mrizkaHost = p(el, 'mrizka');
    if (mrizkaHost) mrizkaHost.hidden = !jeMrizka;
    var seznamBlok = p(el, 'kalSeznamBlok');
    if (seznamBlok) seznamBlok.hidden = !jeSeznam;
    // The day under the grid belongs to the grid: in Agenda and List
    // the days already stand in their own lists, and one picked day
    // under them would be the same list twice.
    var denBlok = p(el, 'denSeznam');
    if (denBlok && denBlok.parentElement) denBlok.parentElement.hidden = !jeMrizka;
    var agendaBlok = p(el, 'agendaBlok');
    if (agendaBlok) agendaBlok.hidden = !jeAgenda;

    if (jeMrizka) {
      slozeni(mrizkaHost, mrizka(u));
      /* Jednotna vrstva: obdobi a jednotky viditelne, den pod mrizkou je
         druha cesta k hodnote vedle bunek. Mrizka drzi pevne body, zadny
         prepocet. */
      try {
        var gg = window.Etalon.graf;
        if (gg && typeof gg.popis === 'function' && mrizkaHost) {
          gg.popis(mrizkaHost, {
            titulek: 'Calendar, ' + D.MESICE[mesic.getMonth()] + ' ' + mesic.getFullYear(),
            jednotka: 'events',
            obdobi: D.MESICE[mesic.getMonth()] + ' ' + mesic.getFullYear()
          });
        }
      } catch (chyba) {}
    }
    if (jeSeznam) slozeni(p(el, 'kalSeznam'), seznamMesice(u));
    if (jeMrizka) kresliDen(el, u);
    if (jeAgenda) {
      kresliFiltry(el);
      kresliAgendu(el, vse);
    }

    slozeni(p(el, 'kalPripravy'), bokPripravy());
    slozeni(p(el, 'kalTyden'), bokTydne());
    slozeni(p(el, 'kalLegenda'), legenda());
  }
};

// ============================================================
// MEETINGS
//
// ERPNext appointment: with whom, when and where. Event shape is the
// same binding shape as data.js, so the grid draws it with no change.
// The collection goes up to the table from migration 0010, so writes
// go through D.zmen() and data.js itself holds the queue. TRAP:
// sesberUdalosti() in data.js already knows meeting events, so no
// mixing stands here. Whoever returned it would see every meeting
// twice, in the grid, the agenda and both rails.
// ============================================================

function schuzkySeznam() {
  return ((D.db.schuzky) || []).slice().sort(function (a, b) {
    return String(a.den || '') < String(b.den || '') ? -1 : 1;
  });
}

/** All meeting events. Read from D.udalostiVse(), not from the
    collection: since wave 17 that is the single source of truth about
    event shape and any other reading would drift from it. */
function vsechnySchuzky() {
  return D.udalostiVse().filter(function (u) {
    return u.druh === 'schuzka';
  });
}

/** Meeting with a client and an optional time. Time is an { od }
    object with a plain string ("9:00"), no time zone: a meeting is
    born from talk and people say time in words, a day and a start is
    enough. Empty time is null, not an empty string, so no hollow data
    travels on sync. */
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

/** Hand time cleanup. "9:05", "09:00" and "9.00" go to H:MM shape,
    anything else is null: a meeting without time is valid and making
    time up would be worse than asking once more. */
function cistyCas(text) {
  var m = /^\s*(\d{1,2})[.:](\d{2})\s*$/.exec(String(text || ''));
  if (!m) return null;
  var h = parseInt(m[1], 10), mm = parseInt(m[2], 10);
  if (h < 0 || h > 23 || mm < 0 || mm > 59) return null;
  return h + ':' + String(mm).padStart(2, '0');
}

/** New meeting at the picked day in three steps: who and what, where,
    when. Client is optional (first choice is none), place and time
    are a note, not a condition. Empty answers never store as empty
    strings, the fields drop out entirely. Without a picked day today
    holds: the create buttons stand in the agenda. */
function zeptejSeNaSchuzku() {
  var a = A();
  if (!a) return;
  var den = vybranyDen || D.den(D.dnes());
  var nazevSchuzky = '';
  var klientId = filtry.klient || null;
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
      return { nadpis: k.jmeno, pod: k.mesto || '', id: k.id };
    })), function (v) {
    klientId = (v && v.id) || filtry.klient || null;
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

/** New task at the picked day in two steps: what, then priority. The
    day defaults to the picked day, falling back to today; client and
    project defaults come from the active filters, so narrowing first
    files the task where it belongs. Writing goes through Etalon.ukoly,
    the same door as everywhere else. */
function zeptejSeNaUkol() {
  var a = A();
  if (!a) return;
  var U = window.Etalon.ukoly;
  if (!U || typeof U.pridej !== 'function') { rekni('Tasks are not ready'); return; }
  var den = vybranyDen || D.den(D.dnes());
  a.dialog('Task, ' + D.datumKratce(den), 'What needs doing', function (text) {
    var t = String(text || '').trim().slice(0, 200);
    if (!t) { rekni('A task needs a name'); return; }
    a.vyber('Priority', [
      { nadpis: 'Today', pod: 'do it first', pr: 1 },
      { nadpis: 'This week', pod: 'do it soon', pr: 2 },
      { nadpis: 'Someday', pod: 'no rush', pr: 3 }
    ], function (v) {
      U.pridej(t, (v && v.pr) || 2, den,
        { zakazka: filtry.zakazka || null, klient: filtry.klient || null });
      Z.cvak('cedule');
      rekni('Task added, ' + D.datumKratce(den));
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
// KALENDAR PLUS
//
// Events D.udalostiVse() never knew: task deadlines and contract
// reminders 30 days before the end. Event shape is the same binding
// shape as data.js, so the grid draws them with no change. Read only
// from D.db, no writes.
// ============================================================

/** Deadlines of live tasks as events. Done ones never return. */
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

/** Contract reminders: every contract with an end date reports 30
    days ahead. The warning belongs to the planner, not to the
    contract itself. */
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

/** Everything new at once, sorted by day. Whoever wants the whole
    planner joins it with D.udalostiVse() and sorts by den. */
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
