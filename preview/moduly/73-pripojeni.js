/* ============================================================
   Etalon, Připojení k GitHubu.

   Položka 5 z docs/16-backlog.md. Síť a trezor dělá preview/gh.js,
   tenhle soubor je obrazovka nad ním: sebere token, ověří ho, pustí
   import a ukáže, co z něj vyšlo.

   PROČ SE PŘIHLAŠUJE ČLOVĚK, NE PŘÍSTROJ

   Trezor drží token pod id člověka z nastaveni.lide. David zadal
   přihlášení "pro každého z nás" a datový model appky lidi zná, takže
   se přístroj dá podat dál a dva lidé si token nepřepíšou. Ten, kdo se
   zrovna přihlašuje, je D.ja(), tedy člověk nastavený v Settings.

   TŘI VĚCI, KTERÉ SE TADY NESMÍ POKAZIT

   1. Token se nikdy nevypisuje zpátky. Ani zkrácený, ani do popisku,
      ani do hlášky. Kdo ho jednou uloží, ten ho z obrazovky nepřečte.
      Pole se po uložení maže a zůstává prázdné.
   2. Kresli() běží při každé změně dat, ale během importu se do
      průběhu nesmí sáhnout. Proto bezi: běžící import si obrazovku
      drží sám a překreslení mu nesmí přepsat větu pod tlačítkem.
   3. Odhlášení maže obojí, token i snímek. Nechat po odhlášení ležet
      čísla z cizího účtu by znamenalo, že odhlášení nic neudělalo.

   Prázdný stav je hlavní stav: nepřipojeno není chyba a nikde se to
   nehlásí červeně. Je to výchozí poloha přístroje.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  var Z = window.Etalon.zvuk || { cvak: function () {} };

  function A() { return window.Etalon.app || null; }
  function rekni(t) { var a = A(); if (a) a.rekni(t); }

  /** Klient a trezor. Sestavení bez gh.js je legitimní: appka pak umí
      všechno kromě připojení a obrazovka to řekne větou místo pádu. */
  function G() { return window.Etalon.gh || null; }

  function p(el, klic) { return el.querySelector('[data-p="' + klic + '"]'); }

  function pis(el, klic, text) {
    var x = p(el, klic);
    if (x && x.textContent !== text) x.textContent = text;
    return x;
  }

  function ukaz(el, klic, ano) {
    var x = p(el, klic);
    if (x) x.hidden = !ano;
    return x;
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function slozeni(el, kod) {
    if (!el || el.dataset.slozeno === kod) return el;
    el.innerHTML = kod;
    el.dataset.slozeno = kod;
    return el;
  }

  function kusy(n, jedna, dve, pet) {
    if (n === 1) return jedna;
    if (n >= 2 && n <= 4) return dve;
    return pet;
  }

  // Běžící import. Modulová proměnná, ne stav v datech: je to vlastnost
  // téhle chvíle, ne přístroje, a do zálohy nepatří.
  var bezi = false;

  // ============================================================
  // PŘIPOJENÍ
  // ============================================================

  function pripoj(el) {
    var g = G();
    if (!g) { chyba(el, 'chyba', 'Tohle sestavení appky neumí připojení.'); return; }
    if (bezi) return;

    var pole = el.querySelector('[data-pole="token"]');
    var tok = pole ? String(pole.value || '').trim() : '';
    if (!tok) {
      chyba(el, 'chyba', 'Vlož token. Vyrobíš ho na GitHubu podle návodu níž.');
      if (pole) pole.focus();
      return;
    }

    bezi = true;
    chyba(el, 'chyba', '');
    pis(el, 'stav', 'Ověřuji token u GitHubu');
    // Čekání není ani úspěch, ani poplach, tak hlášení barvu stavu
    // odloží a vrátí se k výchozí, tedy akcentní ploše.
    zavaznost(el, 'stavBox', '');
    Z.cvak();

    g.kdoJsem(tok).then(function (kdo) {
      var id = D.ja();
      g.uloz(id, tok, kdo.gh);

      // Účet se rovnou dopíše člověku do nastaveni.lide, protože přes
      // pole gh se řádek člověka spojuje s daty z tym.json. Kdo se
      // přihlásil, ten svůj účet právě dokázal, takže se nehádá
      // s ničím, co by tam bylo zapsané ručně.
      D.zmen(function (d) {
        var l = d.nastaveni && d.nastaveni.lide;
        if (!Array.isArray(l)) return;
        l.forEach(function (c) { if (c && c.id === id) c.gh = kdo.gh; });
      });

      // Token z pole ven, hned. V DOM nemá co dělat ani vteřinu déle,
      // než je potřeba.
      if (pole) {
        pole.value = '';
        var obal = pole.closest('.q-pole');
        if (obal) obal.classList.remove('plove');
      }
      bezi = false;
      rekni('Připojeno jako ' + kdo.gh);
      kresli(el);
      // Import se nespouští sám. Je to desítky dotazů na cizí server
      // a člověk má vědět, že si o ně řekl.
    }).catch(function (e) {
      bezi = false;
      chyba(el, 'chyba', (e && e.message) || 'Připojení se nepovedlo.');
      kresli(el);
    });
  }

  // ============================================================
  // IMPORT
  // ============================================================

  function importuj(el) {
    var g = G();
    if (!g || bezi) return;
    var id = D.ja();
    var tok = g.token(id);
    if (!tok) { kresli(el); return; }

    bezi = true;
    chyba(el, 'chyba2', '');
    ukaz(el, 'prubeh', true);
    pis(el, 'prubehText', 'Ptám se, komu token patří');
    Z.cvak();

    g.importuj(tok, function (veta) {
      pis(el, 'prubehText', veta);
    }).then(function (snimek) {
      D.githubUloz(snimek);
      bezi = false;
      ukaz(el, 'prubeh', false);
      rekni('Staženo, ' + snimek.celkem + ' ' +
        (snimek.zdroj === 'kalendar'
          ? kusy(snimek.celkem, 'příspěvek', 'příspěvky', 'příspěvků')
          : kusy(snimek.celkem, 'commit', 'commity', 'commitů')));
      kresli(el);
    }).catch(function (e) {
      bezi = false;
      ukaz(el, 'prubeh', false);
      chyba(el, 'chyba2', (e && e.message) || 'Import se nepovedl.');
      kresli(el);
    });
  }

  function odhlas(el) {
    var g = G();
    if (!g || bezi) return;
    g.smaz(D.ja());
    D.githubSmaz();
    Z.cvak();
    rekni('Odhlášeno, token smazaný');
    kresli(el);
  }

  /** Rozbalení podrobností. Stejná mechanika jako fronty na obrazovce
      GitHub: stav drží aria-expanded na položce, aby ho odečítač znal
      dřív, než do rozbalení vleze. */
  function podrobnost(el, polozka) {
    var vypis = p(el, 'podrobnostVypis');
    if (!vypis) return;
    var otevrene = vypis.hidden;
    vypis.hidden = !otevrene;
    polozka.setAttribute('aria-expanded', otevrene ? 'true' : 'false');
    // Slovo, ne znaménko. Znaménko plus a minus by se v rytém písmu
    // pletlo s číslem a odečítač by přečetl "minus".
    pis(el, 'podrobnostZnak', otevrene ? 'Skrýt' : 'Ukázat');
    Z.cvak();
  }

  /** Hlášení o posledním pokusu. Text jde do těla hlášení, skrývá se
      ale celá plocha q-alert, ne jen text v ní: prázdný barevný obdélník
      je hlášení o ničem. Slot uvnitř zůstává, protože do něj píše pis()
      a klíč se nesmí měnit. */
  function chyba(el, klic, veta) {
    var x = pis(el, klic, veta || '');
    if (!x) return;
    var box = x.closest ? x.closest('.q-alert') : null;
    (box || x).hidden = !veta;
  }

  // ============================================================
  // STAV SPOJENÍ A KROKY
  //
  // Stav nese hlášení se závažností, ne rytý popisek v hlavičce: barva
  // plochy říká, jestli je to dobře, dřív než se stačí přečíst slovo.
  // Slovo v hlášení stojí vždycky, barva sama informaci nést nesmí.
  //
  // Kroky jsou tři a jsou to skutečné kroky procesu: vyrobit token,
  // vložit ho, stáhnout data. Fáze je číslo od nuly do tří, tedy kolik
  // kroků je hotových.
  // ============================================================

  var ZAVAZNOSTI = ['uspech', 'varovani', 'pozor'];

  function zavaznost(el, klic, trida) {
    var x = p(el, klic);
    if (!x) return;
    ZAVAZNOSTI.forEach(function (t) { x.classList.toggle(t, t === trida); });
  }

  function kroky(el, hotovych) {
    var host = p(el, 'kroky');
    if (!host) return;
    var vse = host.querySelectorAll('.q-krok');
    [].forEach.call(vse, function (k, i) {
      k.classList.toggle('hotovo', i < hotovych);
      k.classList.toggle('ted', i === hotovych);
      var znak = k.querySelector('.q-krok-znak');
      // Hotový krok nese fajfku, nehotový svoje číslo. Znak se přepisuje
      // jen tehdy, když se opravdu mění, jinak by při každém kreslení
      // naskočila animace dosednutí.
      var text = i < hotovych ? '\u2713' : String(i + 1);
      if (znak && znak.textContent !== text) znak.textContent = text;
    });
  }

  // ============================================================
  // KRESLENÍ
  // ============================================================

  /** Seznam lidí a jejich stav připojení. Cizí řádky jsou jen ke čtení:
      přihlásit se dá jedině za sebe, protože token se vkládá z ruky
      a člověk u přístroje je vždycky jeden. */
  function seznamLidi(g) {
    var ja = D.ja();
    return D.lide().map(function (c) {
      var pripojen = g ? g.pripojen(c.id) : false;
      var ucet = g ? g.ucet(c.id) : '';
      return '<div class="row">' +
        '<span class="k">' +
        (c.id === ja ? '<i class="tecka" aria-hidden="true"></i>' : '') +
        esc(D.jmenoCloveka(c.id)) + '</span>' +
        '<span class="v muted">' +
        (pripojen ? esc(ucet || 'připojen') : 'nepřipojeno') +
        '</span></div>';
    }).join('');
  }

  /** Kolik dnů v roce se aspoň jednou něco stalo. Počítá se z pole
      pocty, ne z uloženého čísla: odvozené číslo se nikdy neukládá,
      aby si dvě místa v appce nemohla protiřečit. */
  function aktivnichDnu(s) {
    if (!s || !Array.isArray(s.pocty)) return 0;
    var n = 0;
    s.pocty.forEach(function (x) { if (x > 0) n++; });
    return n;
  }

  function kresli(el) {
    var g = G();
    var id = D.ja();
    var pripojen = g ? g.pripojen(id) : false;
    var s = D.db.github;

    ukaz(el, 'odpojeno', !pripojen);
    ukaz(el, 'pripojeno', pripojen);

    // Seznam lidí je vidět vždycky: je to odpověď na otázku, kdo z nás
    // už se připojil, a ta platí v obou stavech.
    ukaz(el, 'kdoBlok', !!g);
    if (g) slozeni(p(el, 'kdoSeznam'), seznamLidi(g));

    if (!g) {
      pis(el, 'stav', 'Připojení není v sestavení');
      zavaznost(el, 'stavBox', 'pozor');
      kroky(el, 0);
      return;
    }

    if (!pripojen) {
      // Slovo na štítku rozbalení. Píše se při každém kreslení, ne jen
      // při ťuknutí: sloty se v ostré appce vyprazdňují (build.py), a
      // prázdný štítek je viditelná prázdná plocha, ne nic.
      var vypis = p(el, 'podrobnostVypis');
      pis(el, 'podrobnostZnak', vypis && !vypis.hidden ? 'Skrýt' : 'Ukázat');
      pis(el, 'stav', 'Nepřipojeno, čísla z GitHubu se nenačtou');
      zavaznost(el, 'stavBox', 'varovani');
      // Nula hotových kroků: token se teprve vyrábí.
      kroky(el, 0);
      pis(el, 'pozdrav', 'Přihlas se, ' + osloveni(D.jmenoCloveka(id)));
      return;
    }

    pis(el, 'stav', 'Připojeno');
    zavaznost(el, 'stavBox', 'uspech');
    // Token je vložený, tedy dva kroky hotové; třetí zavře až první
    // stažený snímek, viz níž.
    kroky(el, 2);
    pis(el, 'ucet', g.ucet(id) || 'neznámý účet');

    if (!s) {
      pis(el, 'odkdy', 'Token uložený. Data se ještě nestahovala.');
      ukaz(el, 'snimek', false);
      return;
    }

    kroky(el, 3);
    pis(el, 'odkdy', 'Snímek z ' + D.datum(s.kdy) + '.');
    ukaz(el, 'snimek', true);
    pis(el, 'snPrispevku', String(s.celkem || 0));
    pis(el, 'snPrispevkuLbl', s.zdroj === 'kalendar' ? 'Příspěvků' : 'Commitů');
    pis(el, 'snRepa', String((s.repa || []).length));
    pis(el, 'snDnu', String(aktivnichDnu(s)));
    pis(el, 'snZdroj', s.zdroj === 'kalendar'
      ? 'Mřížka je kalendář příspěvků z GitHubu, tedy commity, issues, pull requesty i revize, včetně soukromých repozitářů.'
      : 'Na kalendář příspěvků token nedosáhl, tak jsou v mřížce spočítané commity z repozitářů, na které dosáhl. Není to totéž číslo, jaké má profil na GitHubu.');
  }

  /** Páté pádem, když to jde. Jméno je z nastavení a může být cokoli,
      takže se skloňuje jen to, co má poznatelný tvar, a zbytek zůstane
      v prvním pádě. Komolit člověku jméno je horší než ho neoslovit. */
  function osloveni(jm) {
    if (!jm) return 'ty';
    if (/[dtnmvsbpzlrk]$/i.test(jm)) return jm + 'e';
    return jm;
  }

  O.pripojeni = {

    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var t = e.target.closest('[data-akce]');
        if (!t) return;
        var akce = t.dataset.akce;
        if (akce === 'podrobnost') { podrobnost(el, t); return; }
        if (akce === 'pripoj') { pripoj(el); return; }
        if (akce === 'import') { importuj(el); return; }
        if (akce === 'odhlas') { odhlas(el); return; }
      });

      // Popisek pole se zvedne, jakmile v poli něco je. Komponenta ho
      // zvedá při zaostření sama; bez tohohle by po odchodu z pole
      // dosedl zpátky na napsaný token a překryl ho.
      el.addEventListener('input', function (e) {
        var pole = e.target.closest ? e.target.closest('[data-pole="token"]') : null;
        if (!pole) return;
        var obal = pole.closest('.q-pole');
        if (obal) obal.classList.toggle('plove', !!pole.value);
      });

      // Enter v poli tokenu dělá totéž co tlačítko. Token se vkládá
      // vložením ze schránky a hned potom je ruka na klávesnici.
      el.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        if (!e.target.closest('[data-pole="token"]')) return;
        e.preventDefault();
        pripoj(el);
      });
    },

    kresli: function (el) {
      // Během importu se překresluje všechno kromě průběhu: běžící
      // import si větu pod tlačítkem drží sám.
      if (bezi) return;
      kresli(el);
    }
  };
})();
