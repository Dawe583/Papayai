/* ============================================================
   Papayai, deník kontaktů. CRM vlna 18, docs/41-vlna18.md, oddíl 3.4 C6.

   Tři renderery a jedna obsluha nad hotovými řádky z data.js:
   Diary a People v rozbalené kartě na Clients (17-klienti.html),
   poloha Today na Pending (20-sliby.html) a tlačítko Convert ve frontě
   leadů na Radaru (26-radar.html). Modul nic nepočítá podruhé: aktivity
   dává D.aktivityKlienta(), frontu D.dnesObvolat(), převod leadu
   D.prevedLeada() a jediný zápis, který odsud vede, je D.novaAktivita().

   PROČ VLASTNÍ SOUBOR. 40-obchod.js má 3581 řádků a 90-radar.js 1497
   (wc -l, 5. září 2026); oba sem sahají až za běhu přes
   window.Etalon.denik, takže do nich píše jediná dráha a sestavení bez
   tohohle souboru je dál legitimní: karta se nakreslí bez deníku,
   fronta leadů bez tlačítka, Today jako prázdný stav.

   PRÁZDNÝ STAV JE HLAVNÍ STAV (docs/16-backlog.md:812 až 813). Deník
   bez řádku, dnešek bez hovoru a fronta bez leadu nesou větu
   v .list .prazdno, ne prázdnou desku: nad prázdnou appkou (projdi.js,
   prázdný průchod) je to jediné, co se z tohohle modulu nakreslí.

   TEXTY ROZHRANÍ ANGLICKY jako zbytek appky. Datová vrstva píše do osy
   české klíče (druh 'hovor', stav 'přijatá', 'Status lead to klient',
   data.js osaKlienta a prevedLeada); anglicky() je překládá na jednom
   místě, aby se v osě na Clients a v Historii na Client plus
   neobjevilo české slovo vedle anglické věty.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // Rám se skládá až za moduly, takže se hledá při každém použití.
  function A() { return window.Etalon.app || null; }
  function rekni(text) { var a = A(); if (a) a.rekni(text); }

  // ============================================================
  // NÁŘADÍ
  // Táž trojice jako v 40-obchod.js a 90-radar.js: modul si ji nese
  // sám, protože moduly se skládají v pořadí jmen a sdílené nářadí
  // by vyžadovalo pořadí, na které se nesmí spoléhat.
  // ============================================================

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function radek(k, v) {
    return '<div class="row"><span class="k">' + k + '</span><span class="v">' + v + '</span></div>';
  }

  function prazdno(nadpis, veta) {
    return '<div class="prazdno"><b>' + esc(nadpis) + '</b>' + esc(veta) + '</div>';
  }

  function dnuOd(datum) {
    if (!datum) return 0;
    return Math.round((D.dnes() - D.zDne(datum)) / D.DEN);
  }

  // ============================================================
  // SLOVA
  // ============================================================

  // Druhy, které píše člověk, v pořadí, v jakém se deník píše: hovor
  // první, protože se zapisuje hned po něm. Pátý druh z výčtu
  // D.DRUHY_AKTIVITY, stav, píše jedině D.prevedLeada(); ve voliči
  // proto není, ručně zapsaný "stav" by byl záznam o rozhodnutí,
  // které se nestalo.
  var DRUHY = [
    { klic: 'hovor', jm: 'Call' },
    { klic: 'schuzka', jm: 'Meeting' },
    { klic: 'mail', jm: 'Mail' },
    { klic: 'poznamka', jm: 'Note' }
  ];
  var DRUH_EN = { hovor: 'Call', schuzka: 'Meeting', mail: 'Mail', poznamka: 'Note', stav: 'Status' };
  var STAV_KARTY_EN = { lead: 'lead', klient: 'client', ztraceny: 'lost' };
  var STAV_NABIDKY_EN = {
    'rozepsaná': 'draft', 'odeslaná': 'sent', 'přijatá': 'accepted', 'odmítnutá': 'rejected'
  };

  /** Text aktivity druhu stav anglicky. D.prevedLeada() píše
      "Status lead to klient: důvod" (data.js, prevedLeada), tedy klíče
      stavu karty; tady se překládají slova mezi Status a dvojtečkou,
      důvod zůstává tak, jak ho člověk napsal. */
  function stavAnglicky(text) {
    // Druhé slovo bez dvojtečky: "to klient: důvod" by jinak neslo
    // "klient:" a překlad by ho minul (sonda-2.log, osa k5).
    var m = String(text || '').match(/^Status (\S+) to ([^\s:]+)(.*)$/);
    if (!m) return String(text || '');
    return 'Status ' + (STAV_KARTY_EN[m[1]] || m[1]) + ' to ' +
      (STAV_KARTY_EN[m[2]] || m[2]) + m[3];
  }

  /** Řádek osy anglicky. D.osaKlienta() skládá "Hovor: text" z klíče
      druhu a "Proposal přijatá" z klíče stavu nabídky; do vlny 18 psaly
      stopy() a kpHistorie() v 40-obchod.js anglicky přes STAV_EN, a s
      přepojením na jednu osu by se do karty vrátila čeština. Neznámý
      tvar propadne beze změny. */
  function anglicky(co) {
    var t = String(co || '');
    var m = t.match(/^(Hovor|Schuzka|Mail|Poznamka|Stav)(: (.*))?$/);
    if (m) {
      var druh = DRUH_EN[m[1].toLowerCase()] || m[1];
      // Řádek stavu nese celou větu za dvojtečkou; "Status: Status lead
      // to client" by bylo slovo dvakrát (sonda-1.log, osa k5).
      if (m[1] === 'Stav' && m[3]) return stavAnglicky(m[3]);
      return m[3] === undefined ? druh : druh + ': ' + m[3];
    }
    var n = t.match(/^Proposal (\S+)$/);
    if (n && STAV_NABIDKY_EN[n[1]]) return 'Proposal ' + STAV_NABIDKY_EN[n[1]];
    return t;
  }

  // ============================================================
  // DIARY A PEOPLE V ROZBALENÉ KARTĚ (Clients)
  //
  // Karta na Clients je jeden řetězec, který skládá teloKarty()
  // v 40-obchod.js a seznam() vyměňuje celý, když se změní. Formulář
  // proto nesmí do řetězce psát hodnoty polí: ty žijí jen v DOM a
  // překreslení beze změny dat je nechá být, protože seznam()
  // porovnává řetězec a shodný nepřepisuje. Po Log se změní data,
  // řetězec dostane nový řádek a formulář se vymění za prázdný, což je
  // přesně stav po zápisu.
  // ============================================================

  // Tolik řádků deníku jako stop na ose (STOP_STROP 5 v 40-obchod.js):
  // rozbalená karta nesmí přerůst krabici, starší řádky zůstávají
  // v datech a Historie na Client plus jich ukáže dvacet.
  var DENIK_STROP = 5;

  function radekAktivity(a) {
    // Stav nese celou větu v textu ("Status lead to client: důvod"),
    // slovo druhu před ní by ji zdvojilo (sonda-1.log: "Stav: Status
    // lead to klient"); ostatní druhy mají slovo druhu a za ním text.
    var co = a.druh === 'stav' ? '' : (DRUH_EN[a.druh] || 'Note');
    var text = a.druh === 'stav' ? stavAnglicky(a.text) : String(a.text || '').trim();
    var dnes = D.den(D.dnes());
    var stav = a.dalsiKdy ? (a.dalsiKdy < dnes ? 'Overdue' : a.dalsiKdy === dnes ? 'Today' : 'Upcoming') : 'Unscheduled';
    var krok = a.dalsiKrok || a.dalsiKdy
      ? 'Next: ' + (a.dalsiKrok || 'step') + (a.dalsiKdy ? ', ' + D.datumKratce(a.dalsiKdy) : '')
      : '';
    return radek(esc(co + (text ? (co ? ', ' : '') + text.slice(0, 80) : '')) +
      (krok ? '<span class="krok muted">' + esc(stav + ' · ' + krok) + '</span>' : ''),
      '<span class="muted">' + esc(D.predDny(Math.max(0, dnuOd(a.kdy)))) + '</span>');
  }

  function pole(id, klic, popisek, navic) {
    return '<div class="q-pole plove mt2">' +
      '<input class="q-pole-vstup" id="' + id + '" data-pole="' + klic + '"' +
      ' placeholder=" " autocomplete="off"' + (navic || '') + '>' +
      '<label class="q-pole-popisek" for="' + id + '">' + popisek + '</label></div>';
  }

  /** Formulář Log: volič druhu, co bylo řečeno, další krok a jeho datum
      z číselné klávesnice (inputmode decimal jako v Nastavení, aby na
      iPhonu byl v klávesnici oddělovač; 13-nastaveni.html:407). Značka
      data-denik říká obsluze karty v 40-obchod.js, že ťuknutí dovnitř
      kartu nezavírá. */
  function formularKod(k) {
    var id = esc(k.id);
    return '<div class="denik-zapis mt2" data-denik="' + id + '">' +
      (!D.KOLEKCE_NAHORU || D.KOLEKCE_NAHORU.indexOf('aktivity') < 0
        ? '<p class="q-alert varovani" role="note">Activity sync is not enabled. Entries in this diary are kept only in this open tab and will be lost on reload. Complete database migration 0012 and enable activity sync before using it for real notes.</p>' : '') +
      '<div class="q-volic" role="group" aria-label="Kind of contact" data-putovni="vodorovne">' +
      DRUHY.map(function (d, i) {
        return '<button class="q-volic-dil" type="button" data-akce="dnDruh" data-druh="' +
          d.klic + '" aria-pressed="' + (i === 0 ? 'true' : 'false') + '">' + d.jm + '</button>';
      }).join('') + '</div>' +
      pole('dn-text-' + id, 'dnText', 'What was said', ' maxlength="500"') +
      pole('dn-krok-' + id, 'dnKrok', 'Next step', ' maxlength="120"') +
      pole('dn-kdy-' + id, 'dnKdy', 'Next step by, M/D/YYYY', ' inputmode="decimal"') +
      '<div class="q-pole-napoveda" data-p="dnChyba" role="alert" hidden></div>' +
      '<div class="hstack mt2"><button class="q-btn plny akcent" type="button"' +
      ' data-akce="dnLog" data-id="' + id + '">Log</button></div>' +
      '</div>';
  }

  function denikKod(k) {
    var vse = D.aktivityKlienta(k.id);
    var kod = vse.slice(0, DENIK_STROP).map(radekAktivity).join('');
    if (vse.length > DENIK_STROP) {
      kod += radek('<span class="muted">' + esc('and ' + (vse.length - DENIK_STROP) + ' more') + '</span>', '');
    }
    return '<span class="lbl mt3">Diary</span>' +
      '<div class="list tight" data-p="dnDenik">' +
      (kod || prazdno('No activity yet', 'Log the first call.')) + '</div>' +
      formularKod(k);
  }

  /** Lidé na kartě s mailto: a tel:, tedy to, kvůli čemu se karta
      otevírá po hovoru. Kontakty vede kolekce kontakty (Client plus,
      40-obchod.js kpKontakty). Telefon do odkazu bez mezer, aby ho
      telefon vytočil; na displeji zůstává tak, jak byl zapsaný. */
  function osobyKod(k) {
    var osoby = (D.db.kontakty || []).filter(function (o) { return o && o.klient === k.id; });
    var kod = osoby.map(function (o) {
      var akce = [];
      if (o.mail) akce.push('<a class="q-btn holy mala" href="mailto:' + esc(o.mail) + '">Mail</a>');
      if (o.tel) {
        akce.push('<a class="q-btn holy mala" href="tel:' + esc(String(o.tel).replace(/\s+/g, '')) + '">Call</a>');
      }
      return radek(esc(o.jmeno || 'Person') +
        (o.role ? '<span class="krok muted">' + esc(o.role) + '</span>' : ''),
        akce.length ? akce.join('') : '<span class="muted">no contact</span>');
    }).join('');
    return '<span class="lbl mt3">People</span>' +
      '<div class="list tight" data-p="dnOsoby" data-denik="' + esc(k.id) + '">' +
      (kod || prazdno('Nobody listed yet', 'A person with a mail or a phone shows up here.')) +
      '</div>';
  }

  /** Tělo pro rozbalenou kartu: Diary a People, v tomhle pořadí. Deník
      první, protože po hovoru se píše, a lidé pod ním, protože na ně
      se ťuká před hovorem a ťuknutí vede ven z appky. */
  function telo(k) {
    if (!k) return '';
    return denikKod(k) + osobyKod(k);
  }

  function hodnota(blok, klic) {
    var x = blok.querySelector('[data-pole="' + klic + '"]');
    return x ? String(x.value || '').trim() : '';
  }

  /** Chyba stojí vedle polí větou, nikdy alert(); táž rodina jako
      poptávka na Radaru (q-pole-napoveda, 26-radar.html). */
  function chyba(blok, text) {
    var x = blok.querySelector('[data-p="dnChyba"]');
    if (!x) return;
    x.textContent = text;
    x.hidden = !text;
  }

  /** Den z číselné klávesnice: M/D/YYYY jako v Nastavení (50-system.js,
      ctiPsanyDen), tečky, čárky i mezery volné, ISO tvar taky. Bez roku
      platí nejbližší takový den dopředu, protože další krok leží
      v budoucnu. Vrací YYYY-MM-DD, prázdno pro prázdné pole a null pro
      text, který datum není. Porovnává se po dnech, ne po milisekundách:
      D.dnes() nese čas, a dnešek by tím propadl do příštího roku. */
  function ctiDen(s) {
    var t = String(s || '').trim();
    if (!t) return '';
    var iso = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    var m = iso ? [null, iso[2], iso[3], iso[1]]
      : t.match(/^(\d{1,2})\s*[.,\/]?\s*(\d{1,2})(?:\s*[.,\/]?\s*(\d{4}))?\s*\.?$/);
    if (!m) return null;
    var dnesek = D.den(D.dnes());
    var rok = m[3] ? Number(m[3]) : Number(dnesek.slice(0, 4));
    var mes = Number(m[1]);
    var den = Number(m[2]);
    var d = new Date(rok, mes - 1, den);
    if (d.getFullYear() !== rok || d.getMonth() !== mes - 1 || d.getDate() !== den) return null;
    if (!m[3] && D.den(d) < dnesek) {
      d = new Date(rok + 1, mes - 1, den);
      if (d.getMonth() !== mes - 1 || d.getDate() !== den) return null;
    }
    return D.den(d);
  }

  /** Zápis z formuláře. Text nebo další krok stačí, obojí prázdné je
      prázdný řádek a ten se nezapisuje. Zapsáno se hlásí větou
      s termínem dalšího kroku, protože právě ten plní frontu Today. */
  function zapis(blok, klientId) {
    var dil = blok.querySelector('[data-akce="dnDruh"][aria-pressed="true"]');
    var druh = dil ? dil.dataset.druh : DRUHY[0].klic;
    var text = hodnota(blok, 'dnText');
    var krok = hodnota(blok, 'dnKrok');
    var kdyText = hodnota(blok, 'dnKdy');
    if (!text && !krok) {
      chyba(blok, 'Write what was said or the next step.');
      Z.cvak('chyba');
      return null;
    }
    var kdy = ctiDen(kdyText);
    if (kdy === null) {
      chyba(blok, 'The date reads as M/D/YYYY, for example 9/30/2026.');
      Z.cvak('chyba');
      return null;
    }
    var id;
    try {
      id = D.novaAktivita({ klient: klientId, druh: druh, text: text, dalsiKrok: krok, dalsiKdy: kdy });
    } catch (err) {
      chyba(blok, 'The note could not be applied. Keep this tab open and check the connection in Settings.');
      return null;
    }
    if (!id) {
      chyba(blok, 'The note did not save. Try it again.');
      Z.cvak('chyba');
      return null;
    }
    chyba(blok, '');
    // V detailu klienta se při psaní formulář nepřestavuje. Po úspěchu
    // ho vyčistíme výslovně, jinak další Log zopakuje tentýž kontakt.
    blok.querySelectorAll('[data-pole]').forEach(function (x) { x.value = ''; });
    if (blok.contains(document.activeElement)) document.activeElement.blur();
    if (A() && A().prekresli) A().prekresli();
    Z.cvak('cedule');
    var synchronizuje = D.KOLEKCE_NAHORU && D.KOLEKCE_NAHORU.indexOf('aktivity') >= 0;
    rekni(synchronizuje ? 'Logged ' + (DRUH_EN[druh] || 'note').toLowerCase() +
      (kdy ? ', next step ' + D.zbyva(kdy) : '') : 'Added in this tab only. Activity sync is not enabled; reload will lose this entry.');
    return id;
  }

  /** Obsluha ťuknutí uvnitř bloku data-denik. Vrací true, když ťuknutí
      patřilo deníku a karta na něj nemá reagovat: volič druhu se
      přehazuje tady po aria-pressed (ne přes data-prepinac, který by
      se s překreslením rozešel, viz kresliStavoveFiltry v 40-obchod.js),
      Log zapisuje, a všechno ostatní uvnitř (vstup, popisek, odkaz
      mailto a tel) je práce s deníkem, po které se karta pod prstem
      nesmí zavřít. */
  function obsluz(e) {
    var blok = e.target && e.target.closest ? e.target.closest('[data-denik]') : null;
    if (!blok) return false;
    var b = e.target.closest('[data-akce]');
    var akce = b ? b.dataset.akce : '';
    if (akce === 'dnDruh') {
      blok.querySelectorAll('[data-akce="dnDruh"]').forEach(function (x) {
        x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
      });
      Z.cvak('kov');
      return true;
    }
    if (akce === 'dnLog') {
      zapis(blok, b.dataset.id || blok.dataset.denik);
      return true;
    }
    return true;
  }

  // ============================================================
  // TODAY NA PENDING
  //
  // Čtyři koše fronty podle followUps() z MaxHruby/Systems (docs/41,
  // oddíl 11.3): po termínu, dnes, tento týden, později. D.dnesObvolat()
  // vrací jen důvody s datem do dneška a studené karty (data.js,
  // dnesObvolat), tedy první dva koše; nad zkušebními daty projdi.js
  // jsou to 4 řádky (3 po termínu, 1 dnes). Zbylé dva koše se berou
  // z dalsiKdy deníku, což je jediné budoucí datum, které tahle poloha
  // sama zapisuje; sliby s termínem mají vedle vlastní polohu a úkoly
  // Operations, počítat je sem podruhé by dalo dvě čísla o téže věci.
  // ============================================================

  var TYDEN = 7;
  var PRISTICH_STROP = 5;

  /** Koš řádku fronty: po termínu, když má důvod s datem před dneškem
      a není to jen ticho (ticho nemá termín, který by prošel), jinak
      dnes. Mlčící nabídka nese datum odeslání, tedy vždycky po termínu:
      ve frontě je proto, že lhůta 7, 14 nebo 30 dnů uběhla. */
  function kosRadku(r, d0) {
    var proslo = (r.duvody || []).some(function (x) {
      return x.duvod !== 'cold' && x.kdy && x.kdy < d0;
    });
    return proslo ? 'proslo' : 'dnes';
  }

  /** Položka fronty jako řádek q-seznam, týž tvar jako slib vedle
      (polozkaSlibu v 40-obchod.js): jméno, důvod slovem, štítek koše.
      Ťuknutí vede na kartu klienta, tedy tam, kde je deník a telefon. */
  function polozkaDnes(r, kos) {
    var prvni = r.duvody[0];
    var dalsi = r.duvody.length - 1;
    var proc = prvni.proc + (dalsi ? ', and ' + dalsi + ' more' : '');
    var proslo = kos === 'proslo';
    return '<div class="q-polozka klik" data-go="klient" data-id="' + esc(r.klient) + '">' +
      '<span class="telo"><span class="co">' + esc(r.jmeno) +
      (r.stav === 'lead' ? ' <span class="muted">lead</span>' : '') + '</span>' +
      '<span class="komu">' + esc(proc) + '</span></span>' +
      '<span class="akce"><span class="q-chip mala ' + (proslo ? 'pozor' : 'varovani') + '">' +
      (proslo ? 'Overdue' : 'Today') + '</span></span></div>';
  }

  /** Další kroky z deníku s datem po dnešku, nejbližší první. Ztracená
      karta se neobvolává, stejně jako v D.dnesObvolat(). */
  function pristiKroky(d0) {
    return (D.db.aktivity || []).filter(function (a) {
      return a && a.dalsiKdy && a.dalsiKdy > d0;
    }).map(function (a) {
      var k = D.klient(a.klient);
      if (!k || k.stav === 'ztraceny') return null;
      return {
        klient: a.klient, jmeno: k.jmeno, krok: a.dalsiKrok || 'Next step', kdy: a.dalsiKdy,
        dnu: Math.round((D.zDne(a.dalsiKdy) - D.zDne(d0)) / D.DEN)
      };
    }).filter(function (x) { return !!x; })
      .sort(function (a, b) { return a.kdy < b.kdy ? -1 : (a.kdy > b.kdy ? 1 : 0); });
  }

  function kontextKosu(kose) {
    return '<span class="lbl">Queue</span><div class="list tight mt1">' +
      radek('Overdue', '<span class="tab">' + kose.proslo + '</span>') +
      radek('Today', '<span class="tab">' + kose.dnes + '</span>') +
      radek('This week', '<span class="tab">' + kose.tyden + '</span>') +
      radek('Later', '<span class="tab">' + kose.pozdeji + '</span>') +
      '</div>';
  }

  function kontextPristich(pristi) {
    var kod = pristi.slice(0, PRISTICH_STROP).map(function (x) {
      return radek(esc(x.jmeno) + '<span class="krok muted">' + esc(x.krok) + '</span>',
        '<span class="muted">' + esc(D.zbyva(x.kdy)) + '</span>');
    }).join('');
    if (pristi.length > PRISTICH_STROP) {
      kod += radek('<span class="muted">' + esc('and ' + (pristi.length - PRISTICH_STROP) + ' more') + '</span>', '');
    }
    return '<span class="lbl">Next steps</span><div class="list tight mt1">' +
      (kod || prazdno('No next step scheduled', 'A date in the diary form lines a client up here.')) +
      '</div>';
  }

  /** Všechno pro polohu Today na jednom místě: řádky seznamu s klíčem
      (seznam() v 40-obchod.js podle něj pozná přírůstek), koše, další
      kroky a hotové kódy obou boků. Po termínu stojí nahoře; uvnitř
      koše zůstává pořadí z D.dnesObvolat(), tedy víc důvodů dřív. */
  function dnes() {
    var d0 = D.den(D.dnes());
    var kose = { proslo: 0, dnes: 0, tyden: 0, pozdeji: 0 };
    var radky = D.dnesObvolat().map(function (r) {
      var kos = kosRadku(r, d0);
      kose[kos]++;
      return { klic: r.klient, kod: polozkaDnes(r, kos), kos: kos };
    });
    radky.sort(function (a, b) {
      return (a.kos === 'proslo' ? 0 : 1) - (b.kos === 'proslo' ? 0 : 1);
    });
    var pristi = pristiKroky(d0);
    pristi.forEach(function (x) { kose[x.dnu <= TYDEN ? 'tyden' : 'pozdeji']++; });
    return {
      radky: radky, kose: kose, pristi: pristi,
      kontext: kontextKosu(kose), kontext2: kontextPristich(pristi)
    };
  }

  // ============================================================
  // CONVERT NA RADARU
  // ============================================================

  /** Řádek fronty leadů s tlačítkem Convert. Termín odpovědi pod jménem
      jako druhý řádek (26-radar.html .kdy), protože v boku o 270 bodech
      by se jméno, termín a tlačítko na jeden řádek nevešly. Tlačítko
      v plné výšce, ne .mala: cíl dotyku 44 bodů (doktrína, 03-design.md,
      Přístupnost bod 9). */
  function radekLeada(l) {
    return '<div class="row"><span class="k">' + esc(l.jmeno) +
      '<span class="kdy muted">' + esc(l.termin ? 'reply ' + D.zbyva(l.termin) : 'no date yet') +
      '</span></span>' +
      '<span class="v"><button class="q-btn obrys" type="button" data-akce="dnConvert"' +
      ' data-id="' + esc(l.id) + '">Convert</button></span></div>';
  }

  /** Převod leadu na klienta. Stav mění D.prevedLeada(), které zároveň
      zapíše aktivitu druhu stav, takže se na ose po měsíci dá přečíst,
      kdy se z leadu stal klient. Vrací id té aktivity, nebo null. */
  function preved(id) {
    var k = D.klient(id);
    if (!k) return null;
    var a = D.prevedLeada(id, 'klient', 'Converted on Radar');
    if (!a) { rekni('This card is already a client'); return null; }
    Z.cvak('cedule');
    rekni('Converted ' + k.jmeno + ' to a client');
    return a;
  }

  // ============================================================
  // ČTENÍ PRO JINÉ OBRAZOVKY
  // Dvě čísla boku Today na Driver overview (49-ridic.html, háčky
  // rdSlibyBok a rdSchuzkyBok). Renderer O.ridic leží v 99-provoz.js,
  // který tenhle modul nevlastní; čísla jsou tady, aby je měl odkud
  // opsat jedním řádkem a nepočítal je potřetí.
  // ============================================================

  /** Sliby s termínem do dneška, nesplněné: totéž, co v dnesObvolat()
      dává důvod promise. */
  function slibyDnes() {
    var d0 = D.den(D.dnes());
    return (D.db.sliby || []).filter(function (s) {
      return s && !s.splneno && s.termin && s.termin <= d0;
    }).length;
  }

  /** Schůzky zapsané v deníku s dnešním datem. Jiná schůzka v appce
      není: kalendář zná zakázku, fakturu a slib (data.js udalosti). */
  function schuzkyDnes() {
    var d0 = D.den(D.dnes());
    return (D.db.aktivity || []).filter(function (a) {
      return a && a.druh === 'schuzka' && a.kdy === d0;
    }).length;
  }

  window.Etalon.denik = {
    telo: telo,
    obsluz: obsluz,
    anglicky: anglicky,
    ctiDen: ctiDen,
    dnes: dnes,
    radekLeada: radekLeada,
    preved: preved,
    slibyDnes: slibyDnes,
    schuzkyDnes: schuzkyDnes
  };
})();
