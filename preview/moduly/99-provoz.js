/* ============================================================
   Etalon, provoz. BUSINESS vlna 13.

   Dve veci, kvuli kterym tahle vlna vznikla: prehled ridice (KPI strip,
   centrum alertu a tydenni report do mailu) a dokumenty (ciselna rada,
   zalohove faktury, objednavky, checklist predani, UCTO balicek
   a archiv s fulltext hledanim). Tri obrazovky: ridic, dokumenty
   a ukoly. Jen cteni z D.db a zapisy pres D.zmen().

   Cislo dokladu se nikdy nepocita z maxima v prohlizeci. Faktury berou
   cislovanou radu z D (sekvence v databazi pro prihlasene, citac
   fakturaDalsi pro ostatni), zalohy a objednavky maji vlastni citace
   v nastaveni, ktere tahle funkce pri prvnim pouziti jednou doplni.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  var P = window.Etalon.pohyb || {
    zmena: function (el, t) { if (el) el.textContent = t; },
    cislo: function (el, t) { if (el) el.textContent = t; },
    lamely: function () {}
  };
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  function A() { return window.Etalon.app; }
  function rekni(text) { var a = A(); if (a) a.rekni(text); }
  function projev() { var a = A(); if (a) a.prekresli(); }

  function p(el, klic) { return el.querySelector('[data-p="' + klic + '"]'); }

  function pis(el, klic, text) {
    var x = p(el, klic);
    if (x && x.textContent !== text) x.textContent = text;
    return x;
  }

  function slozeni(el, kod) {
    if (!el || el.dataset.slozeno === kod) return el;
    el.innerHTML = kod;
    el.dataset.slozeno = kod;
    return el;
  }

  var esc = window.Etalon.esc;

  function cislo(n) { return D.cislo(n || 0); }
  function kc(n) { return cislo(n) + ' Kc'; }

  function noveId(predpona) {
    return predpona + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
  }

  function jeDatum(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || ''); }

  function radek(k, v) {
    return '<div class="row"><span class="k">' + k +
      '</span><span class="v">' + v + '</span></div>';
  }

  // ============================================================
  // PREHLED RIDICE
  //
  // KPI strip: runway, cash tento mesic, overdue, vazena pipeline,
  // ukoly na dnes a smlouvy ke konci. Alert centrum k tomu: runway pod
  // 60 dni, zalohy starsi 14 dni, smlouva konci do 30 dni a nabidka bez
  // odpovedi 7 a vice dni. Vsechno se pocita, nic se neuklada.
  // ============================================================

  /** Sest cisel na jeden radek. Kazde patri jinemu modulu a kazde vede
      tam, odkud je: strip je rozcestnik, ne soucet. */
  function rdKpi() {
    var vyhled = D.vyhled();
    var pen = D.penize();
    var pipe = D.pipeline().reduce(function (a, x) { return a + (x.vazene || 0); }, 0);
    var ukoly = (window.Etalon.ukoly ? window.Etalon.ukoly.dnes() : []).length;
    var smlouvy = (window.Etalon.zazemi ? window.Etalon.zazemi.smlouvyKonci() : []).length;
    return {
      runway: vyhled.runway,
      cashMesic: pen.zaplaceno,
      overdue: pen.poSplatnosti,
      pipelineVazena: pipe,
      ukolyDnes: ukoly,
      smlouvyKonci: smlouvy
    };
  }

  /** Centrum alertu. Uroven je varovani nebo pozor, nikdy ticho: prazdny
      seznam je stav, ne chyba, a obrazovka ho rekne vetou. */
  function rdAlerty() {
    var out = [];
    var vyhled = D.vyhled();
    if (vyhled.runway !== null && vyhled.runway !== undefined && vyhled.runway < 60) {
      out.push({ uroven: 'pozor', text: 'Runway below 60 days',
                 kam: 'vyhled', id: '' });
    }
    var cf = window.Etalon.cashflow;
    if (cf) {
      cf.zalohy().stare.forEach(function (r) {
        out.push({ uroven: 'varovani',
                   text: 'Deposit ' + (r.platba.cislo || '') + ' older than 14 days',
                   kam: 'kasa', id: r.platba.id });
      });
    }
    var zazemi = window.Etalon.zazemi;
    if (zazemi) {
      zazemi.smlouvyKonci().forEach(function (s) {
        out.push({ uroven: 'varovani',
                   text: 'Contract ends, ' + s.dodavatel + ', ' + D.zbyva(s.konec),
                   kam: 'terminy', id: s.id });
      });
    }
    (D.db.nabidky || []).forEach(function (n) {
      if (!n || n.stav !== 'odeslaná' || !n.odeslano || n.odpoved) return;
      var dnu = Math.round((D.dnes() - D.zDne(n.odeslano)) / D.DEN);
      if (dnu >= 7) {
        out.push({ uroven: dnu >= 30 ? 'pozor' : 'varovani',
                   text: 'Proposal to ' + D.jmenoKlienta(n.klient) +
                     ' silent ' + D.dnu(dnu),
                   kam: 'sliby', id: n.id });
      }
    });
    return out;
  }

  /** Tydenni report do mailu jako Markdown. Sest cisel, tri fronty a tri
      nejblizsi udalosti: to, co ridici staci k pondelnimu rozhodnuti.
      Anglicky, protoze report chodi i klientum. */
  function rdTydenniReport() {
    var k = rdKpi();
    var a = rdAlerty();
    var radky = [];
    radky.push('# Weekly report, ' + D.datum(D.dnes()));
    radky.push('');
    radky.push('Runway: ' + (k.runway === null || k.runway === undefined
      ? 'unknown, fill in the balance' : k.runway + ' days'));
    radky.push('Cash this month: ' + k.cashMesic + ' Kc');
    radky.push('Overdue: ' + k.overdue + ' Kc');
    radky.push('Weighted pipeline: ' + k.pipelineVazena + ' Kc');
    radky.push('Tasks today: ' + k.ukolyDnes);
    radky.push('Contracts ending: ' + k.smlouvyKonci);
    radky.push('');
    if (!a.length) {
      radky.push('No alerts. Nothing burns.');
    } else {
      radky.push('Alerts:');
      a.forEach(function (x) { radky.push('- [' + x.uroven + '] ' + x.text); });
    }
    return radky.join('\n');
  }

  window.Etalon.ridic = {
    kpi: rdKpi,
    alerty: rdAlerty,
    tydenniReport: rdTydenniReport
  };

  // ============================================================
  // DOKUMENTY
  //
  // Ciselna rada: faktury berou radu z D (sekvence pro prihlasene,
  // citac fakturaDalsi pro ostatni), zalohy a objednavky maji vlastni
  // citace v nastaveni. Zalohova faktura je platba druhu zaloha,
  // objednavka je vlastni kolekce, checklist predani se sklada ze
  // sablon v db.checklisty a UCTO balicek je JSON plus CSV ke stazeni.
  // ============================================================

  /** Dalsi cislo rady. Druh je faktura, zaloha nebo objednavka. Citac se
      pri prvnim pouziti doplni z poctu vydanych a od te doby jen roste:
      maximum v prohlizeci se nehleda nikdy. */
  function dkDalsiCislo(druh) {
    var rok = new Date().getFullYear();
    var predpona = druh === 'zaloha' ? 'ZAL' : (druh === 'objednavka' ? 'OBJ' : '');
    var klic = druh === 'zaloha' ? 'zalohaDalsi'
      : (druh === 'objednavka' ? 'objednavkaDalsi' : 'fakturaDalsi');
    var poradi = 0;
    D.zmen(function (d) {
      d.nastaveni = d.nastaveni || {};
      poradi = Math.round(Number(d.nastaveni[klic]));
      if (!isFinite(poradi) || poradi < 1) {
        if (druh === 'objednavka') {
          poradi = (d.objednavky || []).length + 1;
        } else if (druh === 'zaloha') {
          poradi = (d.platby || []).filter(function (x) {
            return x && x.druh === 'záloha';
          }).length + 1;
        } else {
          poradi = Math.round(Number(d.nastaveni.fakturaDalsi)) || 1;
        }
      }
      d.nastaveni[klic] = poradi + 1;
    });
    var telo = rok + '/' + String(poradi).padStart(3, '0');
    return predpona ? predpona + ' ' + telo : telo;
  }

  /** Zalohova faktura k zakazce. Castka je doplatek napred: nesmi pres
      sjednanou cenu minus to, co uz je vystaveno. */
  function dkZalohovaFaktura(zakazkaId, castka) {
    var z = D.zakazka(zakazkaId);
    if (!z) return null;
    var muze = Math.max(0, (Number(z.cena) || 0) - D.vystaveno(z.id));
    var c = Math.round(Number(castka));
    if (!isFinite(c) || c <= 0 || c > muze) return null;
    var doklad = dkDalsiCislo('zaloha');
    return D.zmen(function (d) {
      var id = noveId('p');
      d.platby.push({
        id: id, zakazka: z.id, cislo: doklad, castka: c, druh: 'záloha',
        vystaveno: D.den(D.dnes()), splatnost: D.den(D.posun(D.dnes(), 14)),
        zaplaceno: null
      });
      return id;
    });
  }

  function dkObjednavky() {
    return ((D.db.objednavky) || []).slice().sort(function (a, b) {
      return String(a.cislo || '') < String(b.cislo || '') ? 1 : -1;
    });
  }

  function dkPridejObjednavku(pole) {
    var dodavatel = String((pole && pole.dodavatel) || '').trim().slice(0, 80);
    var castka = Number((pole && pole.castka));
    if (!isFinite(castka)) return null;
    castka = Math.round(castka) || 0;
    if (!Number.isSafeInteger(castka)) return null;
    if (!dodavatel || !(castka > 0)) return null;
    var doklad = dkDalsiCislo('objednavka');
    var z = {
      id: noveId('b'), cislo: doklad, dodavatel: dodavatel, castka: castka,
      datum: jeDatum(pole && pole.datum) ? pole.datum : D.den(D.dnes()),
      stav: 'open',
      poznamka: String((pole && pole.poznamka) || '').trim().slice(0, 200)
    };
    D.zmen(function (d) { (d.objednavky = d.objednavky || []).unshift(z); });
    return z.id;
  }

  function dkSmazObjednavku(id) {
    if (!id) return false;
    var bylo = false;
    D.zmen(function (d) {
      var pred = (d.objednavky || []).length;
      d.objednavky = (d.objednavky || []).filter(function (x) { return x && x.id !== id; });
      bylo = d.objednavky.length < pred;
    });
    return bylo;
  }

  /** Checklist predani. Sablona podle typu prace, k tomu tri radky,
      bez kterych se nepredava: doplatek vystaven, pristupy predany
      a ukoly hotove. Stav drzi zakazka.checklist jako pole hotovych
      indexu, takze se da odskrtavat. */
  function dkChecklistPredani(zakazkaId) {
    var z = D.zakazka(zakazkaId);
    if (!z) return [];
    var sablona = (D.db.checklisty || []).filter(function (c) {
      return c && c.id === 'web';
    })[0] || { polozky: [] };
    var polozky = (sablona.polozky || []).map(function (x) { return x.text; });
    polozky.push('Deposit invoice issued');
    polozky.push('Access handed over');
    polozky.push('Tasks done');
    var hotove = (z.checklist && z.checklist.hotove) || [];
    return polozky.map(function (t, i) {
      return { index: i, text: t, done: hotove.indexOf(i) >= 0 };
    });
  }

  function dkOdskrtniPredani(zakazkaId, index) {
    D.zmen(function (d) {
      (d.zakazky || []).forEach(function (z) {
        if (!z || z.id !== zakazkaId) return;
        z.checklist = z.checklist || { hotove: [] };
        var k = z.checklist.hotove.indexOf(index);
        if (k >= 0) z.checklist.hotove.splice(k, 1);
        else z.checklist.hotove.push(index);
      });
    });
  }

  /** UCTO balicek: JSON se vsim a CSV s fakturami. Stahuje se dvema
      soubory, protoze ucetni chce oboji a kazde jinam. */
  function dkUctoBalicek() {
    var platby = (D.db.platby || []).map(function (x) {
      return { cislo: x.cislo, castka: x.castka, druh: x.druh,
               vystaveno: x.vystaveno, splatnost: x.splatnost,
               zaplaceno: x.zaplaceno, zakazka: x.zakazka };
    });
    var json = JSON.stringify({
      vyvezeno: D.den(D.dnes()),
      platby: platby,
      naklady: D.db.naklady || [],
      zakazky: (D.db.zakazky || []).map(function (z) {
        return { cislo: z.cislo, nazev: z.nazev, cena: z.cena, faze: z.faze };
      })
    }, null, 1);
    var csv = ['cislo;castka;druh;vystaveno;splatnost;zaplaceno'].concat(
      platby.map(function (x) {
        return [x.cislo, x.castka, x.druh, x.vystaveno || '',
                x.splatnost || '', x.zaplaceno || ''].join(';');
      })
    ).join('\n');
    return { json: json, csv: csv };
  }

  // Skupiny z hledej(), ktere patri do archivu dokumentu, a jejich
  // jmeno v jednotnem cisle: archiv pise druh u kazdeho radku, hledani
  // ho pise jednou nad skupinou.
  var ARCHIV_SKUPINY = { Invoices: 'Invoice', Orders: 'Order', Contracts: 'Contract' };

  /** Archiv s fulltextem. NEHLEDA SAM, a je to oprava mezery M18.

      Do vlny 16 tady stalo druhe hledani appky: vlastni pruchod nad
      platbami, objednavkami a smlouvami, tedy nad JINOU mnozinou nez
      hledej() v datove vrstve, ktery tehdy znal pet kolekci. Byla dve
      hledani a ani jedno nenaslo vsechno. Od vlny 16 zna hledej()
      patnact kolekci vcetne techhle tri, takze druha kopie uz nenajde
      nic navic a jen se muze rozejit: staci prosito nad jednim
      vysledkem.

      RAZENI OD NEJNOVEJSIHO ODESLO S TIM VLASTNIM PRUCHODEM. hledej()
      den zaznamu nevraci a dopocitat si ho tady by znamenalo znovu
      projit tytez tri kolekce, tedy presne to, co se rusi. Poradi je
      poradi hledej(), tedy faktury, objednavky, smlouvy. */
  function dkArchivHledej(dotaz) {
    var q = String(dotaz || '').trim();
    if (q.length < 2) return [];
    return D.hledej(q).filter(function (x) {
      return x && ARCHIV_SKUPINY[x.skupina];
    }).map(function (x) {
      return { druh: ARCHIV_SKUPINY[x.skupina], nazev: x.nadpis,
               pod: x.pod, strana: x.strana, kam: x.kam, id: x.id };
    }).slice(0, 30);
  }

  /** Výsledky archivu zůstávají omezené na dokumenty a skutečné záznamy.
      Kratší dotaz dostane vysvětlení místo prázdného seznamu. */
  function dkArchivKod(dotaz) {
    var q = String(dotaz || '').trim();
    if (!q) {
      return '<div class="prazdno"><b>Search the archive</b>' +
        'Find invoices, orders and contracts by number, client or supplier.</div>';
    }
    if (q.length < 2) {
      return '<div class="prazdno"><b>Keep typing</b>' +
        'Enter at least two characters to search the archive.</div>';
    }
    var nalezy = dkArchivHledej(q);
    if (!nalezy.length) {
      return '<div class="prazdno"><b>No documents found</b>' +
        'Try a different number, client, supplier or contract name.</div>';
    }
    return nalezy.map(function (x) {
      var pod = [x.druh, x.pod].filter(Boolean).join(', ');
      var cil = x.kam && x.kam !== 'dokumenty'
        ? ' data-go="' + esc(x.kam) + '" data-id="' + esc(x.id || '') + '"'
        : '';
      return '<div class="row"' + cil + '><span class="k">' +
        '<b>' + esc(x.nazev || '') + '</b><span class="muted">' +
        esc(pod) + '</span></span><span class="v tab">' +
        esc(x.strana || '') + '</span></div>';
    }).join('');
  }

  window.Etalon.dokumenty = {
    dalsiCislo: dkDalsiCislo,
    zalohovaFaktura: dkZalohovaFaktura,
    objednavky: dkObjednavky,
    pridejObjednavku: dkPridejObjednavku,
    smazObjednavku: dkSmazObjednavku,
    checklistPredani: dkChecklistPredani,
    odskrtniPredani: dkOdskrtniPredani,
    uctoBalicek: dkUctoBalicek,
    archivHledej: dkArchivHledej
  };

  // ============================================================
  // OBRAZOVKY
  // ============================================================

  O.ridic = {
    sestav: function () {},

    kresli: function (el) {
      var k = rdKpi();
      var a = rdAlerty();
      pis(el, 'rdRunway', (k.runway === null || k.runway === undefined)
        ? 'unknown' : String(k.runway));
      pis(el, 'rdCash', kc(k.cashMesic));
      pis(el, 'rdOverdue', kc(k.overdue));
      pis(el, 'rdPipeline', kc(k.pipelineVazena));
      // DVA SLOTY, JEDNO CISLO. Ukoly na dnesek stoji na 49-ridic.html
      // dvakrat: v pasu KPI (rdUkoly) a v boku Today (rdUkolyBok).
      // Do vlny 16 se obe znacky jmenovaly stejne a pis() hleda slot
      // pres querySelector, takze se plnil jen prvni a bok zustaval
      // navzdy na dvojce napsane ve fragmentu. Jmena jsou od te vlny
      // dve a hodnotu dostavaji tuz: dve cisla o temze na jedne
      // obrazovce je horsi nez zadne.
      pis(el, 'rdUkoly', String(k.ukolyDnes));
      pis(el, 'rdUkolyBok', String(k.ukolyDnes));
      pis(el, 'rdSmlouvy', String(k.smlouvyKonci));
      slozeni(p(el, 'rdAlerty'), a.length
        ? a.map(function (x) {
          return '<div class="row"><span class="k">' + esc(x.text) +
            '</span><span class="v"><span class="q-chip mala ' +
            (x.uroven === 'pozor' ? 'pozor' : 'varovani') + '">' +
            esc(x.uroven) + '</span></span></div>';
        }).join('')
        : radek('<span class="muted">No alerts. Nothing burns.</span>', ''));
      var nahled = p(el, 'rdReport');
      if (nahled && nahled.textContent !== rdTydenniReport()) {
        nahled.textContent = rdTydenniReport();
      }
      if (P.lamely) P.lamely(p(el, 'rdAlerty'));
    }
  };

  // ============================================================
  // DIALOG NOVE OBJEDNAVKY
  //
  // Stejna kostra jako rucni faktura v 20-penize.js (otevriNovouFakturu):
  // plachta, pole, Issue a Back. Objednavka ma jen dve pole, dodavatel a
  // castku, coz zdaleka staci: treti by byl vymysleny formular.
  //
  // CISLO DOKLADU DIALOG NENESE. Bere ho rada z nastaveni (dkDalsiCislo),
  // takze druhe cislo v dialogu by byla jen moznost chyby.
  // CASTKU TU NESTESTUJI JINAK, NEZ JI TESTUJE dkPridejObjednavku:
  // dva parsery by se jednou neshodly a vina by padla na dialog misto na
  // zapis. Ta sama funkce vrati prazdne id, kdyz je castka nula.
  // ============================================================
  function otevriNovouObjednavku() {
    var a = A();
    if (!a) return;
    var telo = a.plachta('New order',
      '<label class="q-pole mt3">' +
        '<input class="q-pole-vstup" type="text" maxlength="80" placeholder=" " data-pole="dodavatel">' +
        '<span class="q-pole-popisek">Supplier</span></label>' +
      '<label class="q-pole mt3">' +
        '<input class="q-pole-vstup" inputmode="decimal" placeholder=" " data-pole="castka">' +
        '<span class="q-pole-popisek">Amount, Kc</span></label>' +
      '<div class="mt4"><button class="q-btn plny akcent siroky" type="button" data-ok>Issue order</button></div>' +
      '<div class="mt2"><button class="q-btn tichy siroky" type="button" data-zrus>Back</button></div>');
    if (!telo) return;

    var poleDodavatel = telo.querySelector('[data-pole="dodavatel"]');
    var poleCastka = telo.querySelector('[data-pole="castka"]');
    var btnOk = telo.querySelector('[data-ok]');

    function odmit(text, kam) {
      if (P.zamitni) P.zamitni(btnOk);
      Z.cvak('chyba');
      rekni(text);
      if (kam) { try { kam.focus(); } catch (e) {} }
    }

    telo.querySelector('[data-zrus]').addEventListener('click', function () {
      Z.cvak('guma');
      a.zavriPlochu();
    });

    btnOk.addEventListener('click', function () {
      var dodavatel = poleDodavatel.value.trim();
      if (!dodavatel) { odmit('Name the supplier first.', poleDodavatel); return; }
      var id = dkPridejObjednavku({ dodavatel: dodavatel, castka: poleCastka.value });
      if (!id) { odmit('Fill in an amount first.', poleCastka); return; }
      var z = dkObjednavky().filter(function (o) { return o.id === id; })[0];
      Z.cvak('cedule');
      a.zavriPlochu();
      projev();
      if (z) rekni('Issued Order ' + z.cislo + ', ' + kc(z.castka));
    });

    setTimeout(function () { try { poleDodavatel.focus(); } catch (e) {} }, 280);
  }

  O.dokumenty = {
    sestav: function (el) {
      var archivForm = p(el, 'dkArchivForm');
      if (archivForm) archivForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var dotaz = p(el, 'dkArchivDotaz');
        slozeni(p(el, 'dkArchivSeznam'), dkArchivKod(dotaz ? dotaz.value : ''));
      });
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        // Tlačítko zůstává pod seznamem i v prázdném stavu, stejná větev
        // proto zakládá první i další objednávku.
        if (b.dataset.akce === 'novaObj') { otevriNovouObjednavku(); return; }
        if (b.dataset.akce === 'smazObj') {
          dkSmazObjednavku(b.dataset.id);
          Z.cvak('guma');
          projev();
        }
        if (b.dataset.akce === 'stahni') {
          var bal = dkUctoBalicek();
          var blob = new window.Blob([b.dataset.co === 'csv' ? bal.csv : bal.json],
            { type: 'text/plain;charset=utf-8' });
          var url = window.URL.createObjectURL(blob);
          var link = document.createElement('a');
          link.href = url;
          link.download = b.dataset.co === 'csv' ? 'ucto.csv' : 'ucto.json';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          window.URL.revokeObjectURL(url);
          Z.cvak('cedule');
          rekni('Exported');
        }
      });
    },

    kresli: function (el) {
      var obj = dkObjednavky();
      var platby = D.db.platby || [];
      pis(el, 'dkDokPocet', String(platby.filter(function (x) {
        return x && x.cislo;
      }).length));
      pis(el, 'dkSmlPocet', String((D.db.smlouvy || []).length));
      pis(el, 'dkObjPocet', String(obj.length));
      var dotaz = p(el, 'dkArchivDotaz');
      slozeni(p(el, 'dkArchivSeznam'), dkArchivKod(dotaz ? dotaz.value : ''));
      slozeni(p(el, 'dkObjednavky'), obj.length
        ? obj.slice(0, 10).map(function (o) {
          return '<div class="row"><span class="k">' + esc(o.cislo) + ' ' +
            esc(o.dodavatel) + '</span><span class="v tab">' +
            esc(cislo(o.castka)) + '</span></div>';
        }).join('')
        : '<div class="prazdno"><b>No orders yet</b>' +
          'Issue the first order to start the number range.' +
          '<div class="center mt3"><button class="q-btn plny akcent" type="button" data-akce="novaObj">New order</button></div></div>');
      if (P.lamely) P.lamely(p(el, 'dkObjednavky'));
    }
  };

  O.ukoly = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b || !window.Etalon.ukoly) return;
        if (b.dataset.akce === 'spln') {
          window.Etalon.ukoly.spln(b.dataset.id);
          Z.cvak('kov');
          projev();
        }
        if (b.dataset.akce === 'smaz') {
          window.Etalon.ukoly.smaz(b.dataset.id);
          Z.cvak('guma');
          projev();
        }
      });
    },

    kresli: function (el) {
      var U = window.Etalon.ukoly;
      var vse = U ? U.seznam() : [];
      var dnes = U ? U.dnes() : [];
      pis(el, 'ukPocet', String(vse.length));
      pis(el, 'ukDnes', String(dnes.length));
      slozeni(p(el, 'ukSeznam'), vse.length
        ? vse.slice(0, 20).map(function (u) {
          return '<div class="row"><span class="k">P' + u.priorita + ' ' +
            esc(String(u.text).slice(0, 60)) +
            (u.deadline ? ' <span class="muted">' + esc(u.deadline) + '</span>' : '') +
            '</span><span class="v"><button class="q-btn tichy" data-akce="spln" ' +
            'data-id="' + esc(u.id) + '">Done</button></span></div>';
        }).join('')
        : '<div class="prazdno"><b>No tasks</b>' +
          'A clear desk. Add the next job when it lands.</div>');
      if (P.lamely) P.lamely(p(el, 'ukSeznam'));
    }
  };

  // Skladana obrazovka provoz. Volaji se ctyri dilci renderery, kazdy
  // si hlida sve sloty sam, takze chybejici blok nic nerozbije.
  // Poradi souboru v sestaveni je 98 pred 99, takze O.smlouvy uz je.
  O['provoz'] = {
    sestav: function (el) {
      var B = window.Etalon.obrazovky;
      ['smlouvy', 'majetek', 'cesty', 'ukoly', 'odtok'].forEach(function (k) {
        if (B[k] && B[k].sestav) B[k].sestav(el);
      });
    },
    kresli: function (el) {
      var B = window.Etalon.obrazovky;
      // Odtok je pate mistem, ne pata obrazovka: rozpad odtoku do slunce
      // (slot pvOdtok) kresli O.odtok v moduly/98-bydleni.js, stejne
      // jako smlouvy, majetek a cesty. Vlna 16.
      ['smlouvy', 'majetek', 'cesty', 'ukoly', 'odtok'].forEach(function (k) {
        if (B[k] && B[k].kresli) B[k].kresli(el);
      });
    }
  };
})();
