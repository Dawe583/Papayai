/* ============================================================
   Etalon, Připojení k GitHubu.

   Položka 5 z docs/16-backlog.md. Síť a trezor dělá preview/gh.js,
   tenhle soubor je obrazovka nad ním: sebere token, ověří ho, pustí
   import a ukáže, co z něj vyšlo.

   PROČ SE PŘIHLAŠUJE ČLOVĚK, NE PŘÍSTROJ

   Trezor patří ověřenému auth UID. D.ja() zůstává jen slotem uvnitř
   jeho trezoru, nikoli oprávněním k tokenu. Každá asynchronní operace
   drží původní auth epoch; pozdní průběh ani výsledek nesmí změnit
   trezor, data nebo rozhraní následujícího účtu.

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

  // Běžící import. Modulová proměnná, ne stav v datech: je to vlastnost
  // téhle chvíle, ne přístroje, a do zálohy nepatří.
  var bezi = false;

  // ============================================================
  // PŘIPOJENÍ
  // ============================================================

  function pripoj(el) {
    var g = G();
    if (!g) { chyba(el, 'chyba', 'This build of the app cannot connect.'); return; }
    if (bezi) return;

    var pole = el.querySelector('[data-pole="token"]');
    var tok = pole ? String(pole.value || '').trim() : '';
    if (!tok) {
      chyba(el, 'chyba', 'Paste the token. The steps below say how to make one on GitHub.');
      if (pole) pole.focus();
      return;
    }

    var relace = g.zachytRelaci(), id = D.ja();
    if (!g.platiRelace(relace)) {
      chyba(el, 'chyba', 'Sign in before connecting GitHub.'); return;
    }
    bezi = true;
    chyba(el, 'chyba', '');
    // Točítko se čtyřmi prstenci vedle tlačítka, na které se ťuklo.
    // Věta v hlášení nahoře zůstává, ale ta leží 300 bodů odsud.
    ukaz(el, 'prihPrubeh', true);
    pis(el, 'stav', 'Checking the token with GitHub');
    // Čekání není ani úspěch, ani poplach, tak hlášení barvu stavu
    // odloží a vrátí se k výchozí, tedy akcentní ploše.
    zavaznost(el, 'stavBox', '');
    Z.cvak();

    g.kdoJsem(tok).then(function (kdo) {
      if (!g.platiRelace(relace)) return;
      if (!g.uloz(id, tok, kdo.gh, relace)) {
        throw new Error('The token could not be saved on this device.');
      }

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
      ukaz(el, 'prihPrubeh', false);
      rekni('Connected as ' + kdo.gh);
      kresli(el);
      // Import se nespouští sám. Je to desítky dotazů na cizí server
      // a člověk má vědět, že si o ně řekl.
    }).catch(function (e) {
      if (!g.platiRelace(relace)) return;
      bezi = false;
      ukaz(el, 'prihPrubeh', false);
      chyba(el, 'chyba', (e && e.message) || 'The connection failed.');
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
    var relace = g.zachytRelaci();
    if (!g.platiRelace(relace)) return;

    bezi = true;
    chyba(el, 'chyba2', '');
    ukaz(el, 'prubeh', true);
    Z.cvak();

    /* DENÍK KROKŮ IMPORTU, druhá vlna (Kokonut UI ai-loading.tsx 1.0.0,
       Etalon.kokonut.denik). Kroky nezná značka, zná je gh.js, takže se
       deník zakládá PRÁZDNÝ a řádky mu dopisuje zpětné volání importu.
       Interval je jedna hodina, tedy prakticky nikdy: vlastní časovač
       deníku by tlačil vymyšlené kroky proti skutečným.

       Bez kokonut.js se deník nezaloží a věta se píše rovnou do
       .q-denik-cekani-stav, tedy tam, kde stála i dřív; obrazovka tím
       nepřestane fungovat, jen se kroky nehromadí. */
    var K = window.Etalon.kokonut;
    var denik = null;
    var host = p(el, 'denik');
    if (host && K && typeof K.denik === 'function') {
      try { denik = K.denik(host, ['Asking who the token belongs to'], { interval: 3600000 }); }
      catch (ch) { denik = null; }
    }
    if (!denik) pis(el, 'prubehText', 'Asking who the token belongs to');

    g.importuj(tok, function (veta) {
      if (!g.platiRelace(relace)) return;
      if (denik) denik.dalsi(veta);
      else pis(el, 'prubehText', veta);
    }).then(function (snimek) {
      if (!g.platiRelace(relace)) return;
      if (denik) denik.hotovo();
      D.githubUloz(snimek);
      bezi = false;
      ukaz(el, 'prubeh', false);
      rekni('Downloaded, ' + (snimek.zdroj === 'kalendar'
        ? D.kusy(snimek.celkem, 'contribution')
        : D.kusy(snimek.celkem, 'commit')));
      kresli(el);
    }).catch(function (e) {
      if (!g.platiRelace(relace)) return;
      bezi = false;
      if (denik) denik.zrus();
      ukaz(el, 'prubeh', false);
      chyba(el, 'chyba2', (e && e.message) || 'The import failed.');
      kresli(el);
    });
  }

  function odhlas(el) {
    var g = G();
    if (!g || bezi) return;
    g.smaz(D.ja());
    D.githubSmaz();
    Z.cvak();
    rekni('Signed out, token deleted');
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
    pis(el, 'podrobnostZnak', otevrene ? 'Hide' : 'Show');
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
      // Bodka znamená "to jsi ty". Je to kresba, takže bez popisku
      // by čtecí obrazovka přečetla jen jméno a stav a nepoznala,
      // který řádek je vlastní. Slovo je stejné, jaké píše
      // lgClenoveHtml níže (", you"), a je anglické, protože
      // anglické je celé UI.
      return '<div class="row">' +
        '<span class="k">' +
        (c.id === ja ? '<i class="tecka" role="img" aria-label="This is you"></i>' : '') +
        esc(D.jmenoCloveka(c.id)) + '</span>' +
        '<span class="v muted">' +
        (pripojen ? esc(ucet || 'connected') : 'not connected') +
        '</span></div>';
    }).join('');
  }

  /** LG PROVOZNI POHLED. Clenove se stavem a stav dat. Cte se z trezoru
      a ze snimku, nic se neuklada. Token se nikdy nevypisuje, ani
      zkraceny, a nikdy nejde do databaze. Prazdno nese .neu-card-well a stav
      .neu-chip. Slot drzi bud kartu, nebo prazdno se stavem. */
  function lgStari(kdy) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(kdy || ''))) return -1;
    try {
      var den = 24 * 60 * 60 * 1000;
      var rozdil = Math.round((D.zDne(D.den(D.dnes())) - D.zDne(kdy)) / den);
      return rozdil < 0 ? 0 : rozdil;
    } catch (e) { return -1; }
  }

  function lgClenoveHtml(g) {
    if (!g) return '<div class="neu-card-well">Connecting is not in this build</div>';
    var lide = [];
    try { lide = D.lide(); } catch (e) {}
    if (!lide.length) return '<div class="neu-card-well">No members yet</div>';
    var ja = '';
    try { ja = D.ja(); } catch (e) {}
    return '<div class="neu-card">' + lide.map(function (c) {
      var pripojen = false;
      var ucet = '';
      try { pripojen = g.pripojen(c.id); ucet = g.ucet(c.id) || ''; } catch (e) {}
      var stav = pripojen ? (ucet || 'connected') : 'not connected';
      var jmeno = '';
      try { jmeno = D.jmenoCloveka(c.id) || String(c.id); } catch (e) { jmeno = String(c.id); }
      return '<div class="lg-radek"><span class="lg-jmeno">' + esc(jmeno + (c.id === ja ? ', you' : '')) + '</span>' +
        '<span class="lg-vedle">' + esc(stav) + '</span></div>';
    }).join('') +
      '<span class="lg-sub">Sign in is per person. The token goes to your account in the database, and only yours.</span></div>';
  }

  function lgStavHtml(g, pripojen, s) {
    if (!g) return '<div class="lg-chipy"><span class="neu-chip">Connecting is not in this build</span></div>';
    if (!pripojen) {
      return '<div class="lg-chipy"><span class="neu-chip">Not connected</span></div>' +
        '<span class="lg-sub">GitHub numbers will not load. Paste a token to connect it to your account.</span>';
    }
    if (!s) {
      return '<div class="lg-chipy"><span class="neu-chip">Connected, nothing downloaded</span></div>' +
        '<span class="lg-sub">The token is kept in your account, so it works on every device you sign in on.</span>';
    }
    var st = lgStari(s.kdy);
    var slovo = st < 0 ? 'Snapshot missing'
      : (st <= 1 ? 'Snapshot fresh' : (st <= 14 ? 'Snapshot ageing' : 'Snapshot stale'));
    var kdy = '';
    try { kdy = s.kdy ? ', snapshot ' + D.datum(s.kdy) : ''; } catch (e) {}
    return '<div class="lg-chipy"><span class="neu-chip">Connected</span>' +
      '<span class="neu-chip">' + esc(slovo + kdy) + '</span></div>' +
      '<span class="lg-sub">The token is kept in your account, so it works on every device you sign in on.</span>';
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
    slozeni(p(el, 'lgClenove'), lgClenoveHtml(g));
    slozeni(p(el, 'lgStav'), lgStavHtml(g, pripojen, s));

    if (!g) {
      pis(el, 'stav', 'Connecting is not in this build');
      zavaznost(el, 'stavBox', 'pozor');
      kroky(el, 0);
      return;
    }

    if (!pripojen) {
      // Slovo na štítku rozbalení. Píše se při každém kreslení, ne jen
      // při ťuknutí: sloty se v ostré appce vyprazdňují (build.py), a
      // prázdný štítek je viditelná prázdná plocha, ne nic.
      var vypis = p(el, 'podrobnostVypis');
      pis(el, 'podrobnostZnak', vypis && !vypis.hidden ? 'Hide' : 'Show');
      pis(el, 'stav', 'Not connected, the GitHub numbers will not load');
      zavaznost(el, 'stavBox', 'varovani');
      // Nula hotových kroků: token se teprve vyrábí.
      kroky(el, 0);
      pis(el, 'pozdrav', 'Sign in, ' + D.jmenoCloveka(id));
      return;
    }

    pis(el, 'stav', 'Connected');
    zavaznost(el, 'stavBox', 'uspech');
    // Token je vložený, tedy dva kroky hotové; třetí zavře až první
    // stažený snímek, viz níž.
    kroky(el, 2);
    pis(el, 'ucet', g.ucet(id) || 'unknown account');

    if (!s) {
      pis(el, 'odkdy', 'Token saved. Nothing downloaded yet.');
      ukaz(el, 'snimek', false);
      return;
    }

    kroky(el, 3);
    pis(el, 'odkdy', 'Snapshot from ' + D.datum(s.kdy) + '.');
    ukaz(el, 'snimek', true);
    pis(el, 'snPrispevku', String(s.celkem || 0));
    pis(el, 'snPrispevkuLbl', s.zdroj === 'kalendar' ? 'Contributions' : 'Commits');
    pis(el, 'snRepa', String((s.repa || []).length));
    pis(el, 'snDnu', String(aktivnichDnu(s)));
    pis(el, 'snZdroj', s.zdroj === 'kalendar'
      ? 'The grid is the GitHub contribution calendar: commits, issues, pull requests and reviews, private repositories included.'
      : 'The token could not reach the contribution calendar, so the grid counts commits from the repositories it did reach. That is not the number the GitHub profile shows.');
  }

  /* PÁTÝ PÁD TU BYL DO 21. SRPNA. Funkce osloveni() dopisovala ke jménu
     koncovku (Davide), protože česky se oslovuje pátým pádem. Angličtina
     pátý pád nemá a jméno v oslovení zůstává, jak je, takže funkce odešla
     celá: skloňovat jméno v anglické větě by ho jenom zkomolilo. */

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
