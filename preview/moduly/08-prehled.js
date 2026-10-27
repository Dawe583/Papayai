
window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;




  /* Cil tuknuti na existujici pohled. Nektere udalosti nesou cil, ktery
     bez id neotevre nic (klient, zakazka, faktura): ty se prelozi na
     seznam, kde clovek radek najde. Neznamy cil se nepousti nikam,
     protoze mrtvy radek je horsi nez veta. Brana projdi.js kontroluje,
     ze kazde data-go vede na existujici pohled. */
  var KAM_OK = {
    zakazky: 1, kasa: 1, vyhled: 1, klienti: 1, hromadka: 1,
    kalendar: 1, sliby: 1, nabidky: 1, pipeline: 1, radar: 1,
    github: 1, zapis: 1, provoz: 1, terminy: 1, nastaveni: 1
  };
  var KAM_PREKLAD = {
    klient: 'klienti', 'klient-plus': 'klienti',
    zakazka: 'zakazky', faktura: 'kasa'
  };
  function kamKam(kam, zaloha) {
    var k = KAM_PREKLAD[kam] || kam;
    return KAM_OK[k] ? k : zaloha;
  }


  function todayUdalosti(today, limit) {
    var udalosti = (D.udalostiVse ? D.udalostiVse() : []).slice();
    var plus = window.Etalon.kalendarPlus;
    if (plus && typeof plus.vse === 'function') udalosti = udalosti.concat(plus.vse());
    if (typeof D.mojeTerminy === 'function') udalosti = udalosti.concat(D.mojeTerminy(6));

    udalosti = udalosti.filter(function (u) {
      return u && /^\d{4}-\d{2}-\d{2}$/.test(u.den || '') &&
        u.den <= limit && u.druh !== 'smlouva' &&
        !(u.druh === 'slib' && u.pod !== 'open');
    }).map(function (u) {
      var route = u.kam === 'zakazka' ? 'zakazka' : kamKam(u.kam, 'kalendar');
      return {
        id: String(u.id || ''),
        kind: String(u.druh || 'termin'),
        title: String(u.nadpis || 'Deadline'),
        detail: String(u.pod || ''),
        date: u.den,
        dateLabel: u.den < today ? D.zbyva(u.den) :
          u.den === today ? 'Due today' : D.zbyva(u.den),
        state: u.den < today ? 'overdue' : u.den === today ? 'today' : 'upcoming',
        route: route
      };
    });

    var taskApi = window.Etalon.ukoly;
    if (taskApi && typeof taskApi.dnes === 'function') {
      taskApi.dnes().forEach(function (u) {
        if (!u || u.deadline) return;
        udalosti.push({
          id: String(u.id || ''),
          kind: 'ukol',
          title: String(u.text || 'Task'),
          detail: 'Priority ' + String(u.priorita || ''),
          date: today,
          dateLabel: 'Priority today',
          state: 'today',
          route: 'provoz'
        });
      });
    }

    udalosti.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      if (a.kind !== b.kind) return a.kind.localeCompare(b.kind);
      return a.title.localeCompare(b.title);
    });
    return {
      overdue: udalosti.filter(function (u) { return u.state === 'overdue'; }),
      today: udalosti.filter(function (u) { return u.state === 'today'; }),
      upcoming: udalosti.filter(function (u) { return u.state === 'upcoming'; })
    };
  }

  O.prehled = {
    ctiModel: function () {
      var now = D.dnes();
      var today = D.den(now);
      var limit = D.den(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 6));
      var deadlines = todayUdalosti(today, limit);
      var captures = D.nezarazene().slice(0, 4).map(function (w) {
        return {
          id: String(w.id || ''),
          title: String(w.text || ''),
          text: String(w.prepis || w.text || '')
        };
      });
      var jobs = D.zive().slice().sort(function (a, b) {
        var x = a.termin || '9999-12-31';
        var y = b.termin || '9999-12-31';
        return x < y ? -1 : (x > y ? 1 : String(a.nazev || '').localeCompare(String(b.nazev || '')));
      }).slice(0, 4).map(function (z) {
        return {
          id: String(z.id || ''),
          title: String(z.nazev || 'Job'),
          client: D.jmenoKlienta(z.klient) || '',
          nextStep: String(z.dalsiKrok || '').trim(),
          deadline: z.termin ? D.datumKratce(z.termin) : ''
        };
      });
      var alerts = window.Etalon.ridic && typeof window.Etalon.ridic.alerty === 'function'
        ? window.Etalon.ridic.alerty().map(function (a, index) {
          return {
            id: String(a.id || 'alert-' + index),
            level: a.uroven === 'pozor' ? 'alert' : 'warning',
            text: String(a.text || ''),
            route: kamKam(a.kam, 'provoz'),
            target: String(a.id || '')
          };
        }) : [];
      var findings = D.nalezy ? D.nalezy().map(function (n) {
        var source = n.akce && n.akce.kam ? n.akce : { kam: n.kam, co: n.co };
        return {
          id: String(n.id || ''),
          title: String(n.nadpis || 'Finding'),
          text: String(n.veta || ''),
          category: String(n.druh || ''),
          amount: Number(n.castka) || 0,
          annualAmount: Number(n.zaRok) || 0,
          sample: Number(n.vzorek) || 0,
          rule: String(n.pravidlo || ''),
          snoozed: n.odlozeno ? D.datum(n.odlozeno) : '',
          route: source.kam ? kamKam(source.kam, '') : '',
          target: String(source.co || ''),
          actionLabel: String(source.text || 'Open source')
        };
      }) : [];

      return {
        date: D.DNY[now.getDay()] + ' ' + D.datum(today),
        deadlines: deadlines,
        captures: captures,
        jobs: jobs,
        exceptions: alerts,
        findings: findings,
        sestav: function (el) {
          var html = '' +
            '<section class="q-karta">' +
            '  <h2 class="lbl">Today</h2>' +
            '  <div class="stats mt1">' +
            '    <div class="stat"><div class="n" data-p="deadlinesOverdue">0</div><span class="lbl">Overdue</span></div>' +
            '    <div class="stat"><div class="n" data-p="deadlinesToday">0</div><span class="lbl">Due today</span></div>' +
            '    <div class="stat"><div class="n" data-p="deadlinesUpcoming">0</div><span class="lbl">Upcoming</span></div>' +
            '  </div>' +
            '</section>' +
            '<section class="q-karta mt2">' +
            '  <h2 class="lbl">Captures</h2>' +
            '  <div class="q-seznam" data-p="captures"></div>' +
            '</section>' +
            '<section class="q-karta mt2">' +
            '  <h2 class="lbl">Jobs</h2>' +
            '  <div class="q-seznam" data-p="jobs"></div>' +
            '</section>' +
            '<section class="q-karta mt2">' +
            '  <h2 class="lbl">Exceptions</h2>' +
            '  <div class="q-seznam" data-p="exceptions"></div>' +
            '</section>' +
            '<section class="q-karta mt2">' +
            '  <h2 class="lbl">Findings</h2>' +
            '  <div class="q-seznam" data-p="findings"></div>' +
            '</section>';
          el.innerHTML = html;
          return el;
        },
        kresli: function (el) {
          var m = D.vyhled ? D.vyhled() : {};
          var deadlines = m.deadlines || { overdue: [], today: [], upcoming: [] };
          var captures = m.captures || [];
          var jobs = m.jobs || [];
          var exceptions = m.exceptions || [];
          var findings = m.findings || [];

          pis(el, 'deadlinesOverdue', deadlines.overdue.length);
          pis(el, 'deadlinesToday', deadlines.today.length);
          pis(el, 'deadlinesUpcoming', deadlines.upcoming.length);

          kresliSeznam(el, 'captures', captures.map(function (c) {
            return { klic: 'capture:' + c.id, kod: '<div class="q-radek"><div class="telo"><span class="lbl">' + esc(c.title) + '</span><span class="pod">' + esc(c.text || '') + '</span></div></div>' };
          }));
          kresliSeznam(el, 'jobs', jobs.map(function (j) {
            return { klic: 'job:' + j.id, kod: '<div class="q-radek"><div class="telo"><span class="lbl">' + esc(j.title) + '</span><span class="pod">' + (j.client ? esc(j.client) + ' · ' : '') + esc(j.nextStep || '') + '</span></div></div>' };
          }));
          kresliSeznam(el, 'exceptions', exceptions.map(function (e) {
            return { klic: 'exception:' + e.id, kod: '<div class="q-radek"><div class="telo"><span class="lbl">' + esc(e.text) + '</span><span class="pod ' + (e.level === 'alert' ? 'varovani' : 'pozor') + '">' + esc(e.level) + '</span></div></div>' };
          }));
          kresliSeznam(el, 'findings', findings.map(function (f) {
            return { klic: 'finding:' + f.id, kod: '<div class="q-radek"><div class="telo"><span class="lbl">' + esc(f.title) + '</span><span class="pod">' + esc(f.text || '') + '</span></div></div>' };
          }));
        },
        kresliSeznam: function (el, dataP, polozky) {
          var host = el.querySelector('[data-p="' + dataP + '"]');
          if (!host) return;
          host.innerHTML = polozky.map(function (r) { return r.kod; }).join('');
        },
        esc: function (s) {
          return String(s || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
        },
        kc: function (n) {
          return D.cislo ? D.cislo(n || 0) : String(n || 0);
        }
      };
    }
};
})();
