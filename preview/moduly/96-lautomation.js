/* ============================================================
   Etalon, LAutomation. Dva moduly nad cizí pipeline:

     automation-leads   fronta firem k oslovení (jejich tabulka leads)
     automation-sends   co dnes odešlo proti dennímu stropu

   Zdroj je Supabase projekt LAutomation
   (github.com/MaxHruby/LAuotomation, docs/27-vlna8.md, oddíl 5).
   Appka se tam nepřihlašuje: člověk jednou vyplní URL projektu a
   anon klíč v Settings (50-system.js) a oba moduly si pak čtou
   RESTem přes PostgREST. JEN PRO ČTENÍ: nic se nezapisuje, nic
   se nespouští, odesílání zůstává uvnitř LAutomation.

   Tabulky a sloupce, které modul očekává (z migrací LAutomation,
   supabase/VSE_NAJEDNOU.sql a KROK*.sql):

     leads    id, full_name, title, linkedin_url, xray_url,
              stage (NEW az CLOSED), company_id, created_at,
              opener_status (od KROK7), reply_needs_review
     companies id, name, segment, job_url        (signál: inzerát)
     actions  id, kind (invite, message, ...), day, dry_run, account, detail
     settings key/value, z toho daily_invite_limit a daily_message_limit
     jobs     id, status (pending = čekající fronta pomocníka)

   Každou z těch věcí umí modul i bez toho, že tam je: chybějící sloupec
   se projeví jako nula nebo jako prázdno, ne jako pád. Jediná chyba,
   která se říká nahlas, je 404: tabulka vůbec není, tedy připojil se
   někdo jinam, než kam chtěl.

   Stavy načítání se DRŽÍ V MODULU, ne v datech. Cizí databáze patří
   do zálohy stejně málo jako token, takže tady žádné db.nastaveni
   nepřibývá. Odpovědi se pamatují minutu (CTENI_STOJI), aby každé
   překreslení obrazovky netahalo síť znovu.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  // Rám se skládá až za moduly, takže se hledá při každém použití.
  function A() { return window.Etalon.app || null; }
  function rekni(text) { var a = A(); if (a) a.rekni(text); }
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // ============================================================
  // NÁŘADÍ
  // ============================================================

  function q(el, klic) { return el ? el.querySelector('[data-p="' + klic + '"]') : null; }

  /** Zápis textu jen tehdy, když se opravdu liší. Kresli běží při každé
      změně dat a přepis DOM naslepo shazuje výběr pod prstem. */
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

  /** Obsah jen když se změnil, jinak by řádky znovu najížděly při každém
      překreslení, které spustí jakýkoliv zápis kdekoliv v appce. */
  function slozeni(x, kod) {
    if (!x || x.dataset.slozeno === kod) return x;
    x.innerHTML = kod;
    x.dataset.slozeno = kod;
    return x;
  }

  /** Text z cizí databáze jde do značek vždycky přes esc(): názvy firem
      a poznámky píše kdokoli na LinkedInu, ne my. */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function radekHodnoty(k, v, tridaV) {
    return '<div class="row"><span class="k">' + esc(k) + '</span>' +
      '<span class="v' + (tridaV ? ' ' + tridaV : '') + '">' + esc(v) + '</span></div>';
  }

  function kratce(s, n) {
    s = String(s || '').trim();
    return s.length > n ? s.slice(0, n - 1).trimEnd() + '...' : s;
  }

  /** První velké písmeno pro segment. Segment je klíč jejich databáze
      (admin, obchod a podobně), ne naše slovo, tak se jen převede na
      tvar pro displej a nechá být. */
  function velke(s) {
    s = String(s || '');
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  }

  // ============================================================
  // SPOJENÍ A DOTAZY
  // ============================================================

  /** Připojení ze Settings. Vrací objekt {url, key}, nebo nic: bez
      některé z půlek se číst nedá a modul pak kreslí stav Nepřipojeno,
      ne chybu. */
  function spojeni() {
    var l = D.db.nastaveni.lautomation;
    if (!l || typeof l !== 'object') return null;
    var url = String(l.url || '').trim().replace(/\/+$/, '');
    var key = String(l.key || '').trim();
    if (!/^https:\/\/[^/]+/i.test(url) || !key) return null;
    return { url: url, key: key };
  }

  /** Jeden GET přes PostgREST. Neřeší, jestli je odpověď dobrá: vrací
      {status, json} a rozhodnout nechá volajícího, protože leads se ptá
      dvakrát (s vazbou na firmy a bez ní) a jen on ví, kdy je 400
      důvodem zkusit to znovu a kdy chybou. Síťová vada je výjimka
      hned, ta se opravovat nedá. */
  function dotaz(s, path) {
    return window.fetch(s.url + path, {
      headers: { apikey: s.key, Authorization: 'Bearer ' + s.key }
    }).then(function (r) {
      // Tělo se čte vždycky, protože i chyba PostgRESTu nese JSON
      // s důvodem. Kdyby tělo nebylo JSON, přijde null a hláška bude
      // mluvit podle stavového kódu.
      return r.json().catch(function () { return null; })
        .then(function (json) { return { status: r.status, json: json }; });
    }, function () {
      throw { sit: true };
    });
  }

  /** Potvrzení dobré odpovědi. Pole nebo nic; nic je prázdno v jejich
      databázi, což je platný stav. */
  function pole(res) {
    if (!res || res.status >= 400) throw res || { status: 0 };
    return Array.isArray(res.json) ? res.json : [];
  }

  /** Totéž, ale pro dotazy, kde chybějící sloupec nebo tabulka znamená
      "tohle se spočítat nedá", tedy nulu, ne chybu. Jen 404 proletí:
      ta říká, že tabulka není vůbec, a to se muset říct. */
  function zkus(s, path) {
    return dotaz(s, path).then(function (res) {
      if (res.status === 404) throw res;
      if (res.status >= 400) return [];
      return Array.isArray(res.json) ? res.json : [];
    });
  }

  /** Paměť pro odpovědi. Klíčem je adresa projektu, protože dva lidé
      můžou mít v jednom přístroji za sebou různá připojení a nesmějí
      si číst jedno druhá. */
  var CTENI_STOJI = 60000;
  var cteno = {};

  function cti(zdroj, klic, nacitej) {
    var plnyKlic = zdroj.url + '|' + klic;
    var c = cteno[plnyKlic];
    var ted = Date.now();
    if (c && ted - c.kdy < CTENI_STOJI) return c.slib;
    c = cteno[plnyKlic] = { kdy: ted, slib: null };
    c.slib = nacitej(zdroj).then(function (v) {
      c.kdy = Date.now();
      return v;
    }, function (e) {
      // Neúspěšné čtení se nepamatuje: příště se to zkusí znovu,
      // třeba už jen proto, že člověk mezitím opravil klíč.
      delete cteno[plnyKlic];
      throw e;
    });
    return c.slib;
  }

  function zapomen(url) {
    Object.keys(cteno).forEach(function (k) {
      if (!url || k.indexOf(url + '|') === 0) delete cteno[k];
    });
  }

  /** Věta o chybě. Jedna funkce pro oba moduly, aby se stejná porucha
      nehlásila dvěma způsoby. */
  function vetaChyby(e) {
    if (e && e.odpojeno) return 'Connect LAutomation in Settings.';
    if (e && e.sit) return 'Cannot reach the project. Check the URL and the network.';
    var s = e && e.status;
    if (s === 404) return 'Table not found in LAutomation';
    if (s === 401 || s === 403) return 'The anon key was rejected.';
    if (s) return 'LAutomation answered ' + s + '.';
    return 'The answer from LAutomation was unreadable.';
  }

  function oznamChybu(el, e) {
    var veta = vetaChyby(e);
    var box = q(el, 'chybaBox');
    if (box) {
      box.classList.remove('uspech', 'varovani');
      box.classList.add('pozor');
      box.hidden = false;
    }
    pis(el, 'chyba', veta);
    rekni(veta);
  }

  function uklidChybu(el) {
    var box = q(el, 'chybaBox');
    if (box) box.hidden = true;
    pis(el, 'chyba', '');
  }

  /** Štítek spojení v hlavě obrazovky. Barva tu něco znamená: zelená
      je připojeno, žlutá není. Slovo uvnitř říká totéž bez barvy. */
  function kresliChip(el, pripojeno) {
    var c = q(el, 'lauChip');
    if (c) {
      c.classList.toggle('uspech', pripojeno);
      c.classList.toggle('varovani', !pripojeno);
    }
    pis(el, 'lauChipText', pripojeno ? 'Connected' : 'Not connected');
  }

  /** Prázdný stav. Bez spojení vede ven tlačítko do Settings; se
      spojením je prázdno zprávou o jejich frontě, ne pokynem. Druh
      říká, o kterou frontu jde, protože prázdno u Sends znamená něco
      jiného než prázdno u Leads. */
  function kresliPrazdno(el, pripojeno, druh) {
    if (pripojeno) {
      pis(el, 'prazdnoNadpis', druh === 'sends' ? 'Nothing sent today'
        : 'No leads yet');
      pis(el, 'prazdnoVeta',
        druh === 'sends'
          ? 'Their actions table has nothing for today against the caps.'
          : 'Their queue is empty. The weekly hunt in LAutomation fills it.');
    } else {
      pis(el, 'prazdnoNadpis', 'Connect LAutomation in Settings');
      pis(el, 'prazdnoVeta',
          'Paste the project URL and the anon key there, then come back.');
    }
    ukaz(el, 'prazdnoTlacitko', !pripojeno);
    ukaz(el, 'prazdno', true);
  }

  function schovejStavy(el) {
    ukaz(el, 'prazdno', false);
    ukaz(el, 'nacti', false);
    uklidChybu(el);
  }

  /** Otevření LAutomation appky. Adresa se vezme z nastavení a doplní
      /app, takže člověk dostane tu stranu pipeline, kde se odklepávají
      dávky, ne jen API. */
  function otevriApp(spojeniObjekt) {
    if (!spojeniObjekt) { rekni('Connect LAutomation in Settings.'); return; }
    window.open(spojeniObjekt.url + '/app', '_blank', 'noopener');
  }

  // ============================================================
  // LEADS
  //
  // Fronta firem. Řádek nese název firmy, pod ní kdo ji má být
  // osloven a signál, kvůli kterému ve frontě je; stav cesty nese
  // štítek vpravo. Řádek vede na adresu firmy (jejich inzerát), když
  // nějaká je, jinak stojí jako text.
  // ============================================================

  var STAVY = [
    { id: 'NEW', jm: 'New' },
    { id: 'INVITED', jm: 'Invited' },
    { id: 'ACCEPTED', jm: 'Accepted' },
    { id: 'MSG1', jm: 'Message 1' },
    { id: 'MSG2', jm: 'Message 2' },
    { id: 'MSG3', jm: 'Message 3' },
    { id: 'REPLIED', jm: 'Replied' },
    { id: 'CLOSED', jm: 'Closed' }
  ];

  function stavJmeno(id) {
    for (var i = 0; i < STAVY.length; i++) {
      if (STAVY[i].id === id) return STAVY[i].jm;
    }
    return String(id || '');
  }

  /** Leady s vazbou na firmu. PostgREST umí vložit firmu podle cizího
      klíče, jenže ta vazba nemusí být vidět (RLS jejich projektu, nebo
      starší schéma), takže na 400 zkusí modul totéž bez firmy a řádky
      pak stojí jen na tom, co lead sám nese. */
  function nactiLeady(s) {
    var vyber = encodeURIComponent('id,full_name,title,stage,linkedin_url,xray_url,created_at');
    var sFirmou = '/rest/v1/leads?select=' + vyber +
      encodeURIComponent(',company:companies(name,segment,job_url,job_title)') +
      '&order=id.desc&limit=50';
    var bezFirmy = '/rest/v1/leads?select=' + vyber +
      '&order=id.desc&limit=50';
    return dotaz(s, sFirmou).then(function (res) {
      if (res.status === 400) return pole(dotaz(s, bezFirmy));
      return pole(res);
    });
  }

  function radekLeada(x) {
    var firma = (x.company && typeof x.company === 'object') ? x.company : null;
    var nazev = (firma && firma.name) || x.full_name || 'Unnamed';
    var pod = [];
    if (x.full_name && firma && firma.name) pod.push(x.full_name);
    if (firma && firma.segment) pod.push(velke(firma.segment));
    // Signál, kvůli kterému lead ve frontě je: jejich inzerát. Když
    // není titulek, poslouží aspoň adresa inzerátu bez protokolu.
    if (firma && firma.job_title) pod.push(kratce(firma.job_title, 42));
    else if (firma && firma.job_url) {
      pod.push(kratce(String(firma.job_url).replace(/^https?:\/\//i, ''), 42));
    } else if (x.title) pod.push(kratce(x.title, 42));

    // Řádek vede na adresu firmy, jinak na LinkedIn, jinak stojí jako
    // text. Odkaz se píše jen pro http(s), cizí databáze nemá právo
    // do obrazovky vkládat jiné schéma.
    var adresa = (firma && firma.job_url) || x.linkedin_url || x.xray_url || '';
    if (!/^https?:\/\//i.test(String(adresa))) adresa = '';
    var atributy = adresa
      ? '<a class="q-polozka klik" href="' + esc(adresa) + '"' +
        ' target="_blank" rel="noopener noreferrer">'
      : '<div class="q-polozka">';
    var zavrit = adresa ? '</a>' : '</div>';

    return atributy +
      '<span class="telo">' +
      '<span class="jmeno">' + esc(nazev) + '</span>' +
      (pod.length ? '<span class="druhy">' + esc(pod.join(', ')) + '</span>' : '') +
      '</span>' +
      '<span class="akce"><span class="q-chip mala">' + esc(stavJmeno(x.stage)) + '</span></span>' +
      zavrit;
  }

  function vykresliLeady(el, leady) {
    leady = Array.isArray(leady) ? leady : [];

    // Filtr podle stavu. Poloha přepínače je poloha ruky, ne rozhodnutí,
    // takže žije na prvku obrazovky a neukládá se.
    var filtr = el.dataset.filtr || '';
    var pritomne = {};
    leady.forEach(function (x) { if (x && x.stage) pritomne[x.stage] = true; });
    var volby = [{ id: '', jm: 'All' }].concat(STAVY.filter(function (s) {
      return pritomne[s.id];
    }));
    var ma = volby.some(function (v) { return v.id === filtr; });
    if (!ma) filtr = '';
    el.dataset.filtr = filtr;
    slozeni(q(el, 'filtry'), volby.map(function (v) {
      return '<span data-akce="filtr" data-id="' + esc(v.id) + '"' +
        (v.id === filtr ? ' class="on"' : '') + '>' + esc(v.jm) + '</span>';
    }).join(''));

    var viditelne = filtr
      ? leady.filter(function (x) { return x && x.stage === filtr; })
      : leady;
    slozeni(q(el, 'seznam'), viditelne.map(radekLeada).join(''));
    ukaz(el, 'filtry', true);

    // BOK: počty podle stavu, vždycky v pevném pořadí jejich cesty,
    // ať se sloupec nerozhazuje podle toho, co zrovna vyrostlo.
    var pocty = {};
    leady.forEach(function (x) {
      if (x && x.stage) pocty[x.stage] = (pocty[x.stage] || 0) + 1;
    });
    var radky = STAVY.filter(function (s) { return pocty[s.id]; })
      .map(function (s) {
        return radekHodnoty(s.jm, String(pocty[s.id]), 'tab');
      }).join('');
    slozeni(q(el, 'otStavy'), radky ||
      '<div class="pod">Nothing to count yet.</div>');

    // BOK: poslední přidané. Seznam už jde nejnovější první, tak stačí
    // vzít hlavu a napsat ke každému den, kdy vešel.
    var posledni = leady.slice(0, 4).map(function (x) {
      var firma = (x.company && typeof x.company === 'object') ? x.company : null;
      var nazev = (firma && firma.name) || x.full_name || 'Unnamed';
      var kdy = x.created_at ? D.datumKratce(String(x.created_at).slice(0, 10)) : '';
      return radekHodnoty(nazev, kdy || 'just now', 'tab');
    }).join('');
    slozeni(q(el, 'otPosledni'), posledni ||
      '<div class="pod">Nothing added yet.</div>');
  }

  function kresliLeady(el) {
    // Pořadník: kresli() běží při každé změně dat, odpověď ze sítě jde
    // asynchronně. Stará odpověď starého kola se nesmí dostat na
    // obrazovku přes novější kolo, takže si každé kolo vytiskne své číslo
    // a výsledek se použije jen tehdy, když číslo stále sedí.
    var tah = String((parseInt(el.dataset.tah, 10) || 0) + 1);
    el.dataset.tah = tah;

    var s = spojeni();
    kresliChip(el, !!s);

    if (!s) {
      slozeni(q(el, 'filtry'), '');
      slozeni(q(el, 'seznam'), '');
      slozeni(q(el, 'otStavy'), '');
      slozeni(q(el, 'otPosledni'), '');
      ukaz(el, 'filtry', false);
      ukaz(el, 'nacti', false);
      uklidChybu(el);
      kresliPrazdno(el, false, 'leads');
      return;
    }

    if (!posledniLeady.length) ukaz(el, 'nacti', true);
    ukaz(el, 'prazdno', false);
    uklidChybu(el);

    cti(s, 'leady', nactiLeady).then(function (leady) {
      if (el.dataset.tah !== tah) return;
      posledniLeady = leady || [];
      ukaz(el, 'nacti', false);
      if (!posledniLeady.length) {
        slozeni(q(el, 'filtry'), '');
        slozeni(q(el, 'seznam'), '');
        ukaz(el, 'filtry', false);
        kresliPrazdno(el, true, 'leads');
        return;
      }
      ukaz(el, 'prazdno', false);
      vykresliLeady(el, posledniLeady);
    }, function (e) {
      if (el.dataset.tah !== tah) return;
      ukaz(el, 'nacti', false);
      oznamChybu(el, e);
    });
  }

  // Poslední známá odpověď, v paměti modulu. Díky ní se při každém
  // překreslení obrazovky nekreslí kostra znovu, jen když se čte poprvé.
  var posledniLeady = [];

  O['automation-leads'] = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var t = e.target.closest('[data-akce]');
        if (!t) return;
        var akce = t.dataset.akce;

        if (akce === 'filtr') {
          if (t.dataset.id === (el.dataset.filtr || '')) return;
          el.dataset.filtr = t.dataset.id;
          Z.cvak('tik');
          if (posledniLeady.length) vykresliLeady(el, posledniLeady);
          return;
        }

        if (akce === 'app') {
          otevriApp(spojeni());
        }
      });
    },

    kresli: kresliLeady
  };

  // ============================================================
  // SENDS
  //
  // Co dnes odešlo. Jejich databáze to ví nejlépe: akce se zapisují
  // do actions (den, druh, účet, zkouškovost) a stropy leží v settings,
  // takže se počítají tamtéž a tady se jen čtou. Čekající schválení
  // jsou leady s openerem ve stavu draft; ten sloupec přibyl jejich
  // krokem 7, takže když chybí, otázka jde přes reply_needs_review
  // a nejhorší odpověď je nula, ne pád.
  // ============================================================

  var DRUHY = {
    invite: 'Invite', message: 'Message', reply: 'Reply logged',
    check: 'Check', skip: 'Skipped', resolve: 'Resolved'
  };

  var LIMITY_VYCHOZI = { invite: 15, message: 30 };

  function nactiPosilani(s) {
    var den = D.den(D.dnes());
    var akce = '/rest/v1/actions?select=' +
      encodeURIComponent('id,kind,day,dry_run,account,detail') +
      '&day=eq.' + den + '&dry_run=eq.false&order=id.desc&limit=50';
    var limity = '/rest/v1/settings?select=key,value' +
      "&key=in.(daily_invite_limit,daily_message_limit)";
    var fronta = '/rest/v1/jobs?select=id&status=eq.pending';

    return Promise.all([
      // Akce jsou jádro: bez nich modum není co ukázat, takže 404
      // (a síť) prochází jako chyba, ostatní dotazy se smí vzdát.
      zkus(s, akce),
      zkus(s, limity).catch(function () { return []; }),
      zkus(s, fronta).catch(function () { return []; }),

      // Kolik openerů čeká na schválění. Nula může být pravda, ale i
      // známkou chybějícího sloupce, proto se při nule zeptá ještě
      // přes review vlaječku a vezme se větší z obou odpovědí.
      zkus(s, '/rest/v1/leads?select=id&opener_status=eq.draft')
        .catch(function (e) {
          if (e && e.status === 400) {
            return zkus(s, '/rest/v1/leads?select=id&reply_needs_review=eq.true');
          }
          return [];
        })
        .then(function (radky) {
          if (radky.length) return radky.length;
          return zkus(s, '/rest/v1/leads?select=id&reply_needs_review=eq.true')
            .then(function (zaloha) { return zaloha.length; })
            .catch(function () { return 0; });
        })
    ]).then(function (vysledky) {
      var limityDnes = {};
      vysledky[1].forEach(function (r) {
        if (r && r.key) {
          var n = Number(r.value);
          if (isFinite(n) && n > 0) limityDnes[r.key] = Math.round(n);
        }
      });
      var pozvanky = 0, zpravy = 0;
      vysledky[0].forEach(function (a) {
        if (!a) return;
        if (a.kind === 'invite') pozvanky++;
        if (a.kind === 'message') zpravy++;
      });
      return {
        akce: vysledky[0],
        pozvanky: pozvanky,
        zpravy: zpravy,
        stropPozvanky: limityDnes.daily_invite_limit || LIMITY_VYCHOZI.invite,
        stropZpravy: limityDnes.daily_message_limit || LIMITY_VYCHOZI.message,
        cekaNa: vysledky[3],
        fronta: vysledky[2].length
      };
    });
  }

  function radekAkce(a) {
    var druh = DRUHY[a.kind] || velke(a.kind || 'Action');
    var pod = [];
    if (a.account) pod.push(a.account);
    if (a.detail) pod.push(kratce(String(a.detail).replace(/^https?:\/\//, ''), 46));
    return '<div class="q-polozka">' +
      '<span class="telo">' +
      '<span class="jmeno">' + esc(druh) + '</span>' +
      (pod.length ? '<span class="druhy">' + esc(pod.join(', ')) + '</span>' : '') +
      '</span>' +
      '<span class="akce"><span class="q-chip mala">' + esc(D.datumKratce(a.day)) + '</span></span>' +
      '</div>';
  }

  function vykresliPosilani(el, p) {
    var poslane = p.pozvanky + p.zpravy;
    var strop = p.stropPozvanky + p.stropZpravy;

    // Tři čísla hrdiny. Strop je jejich součet, protože LinkedIn poulí
    // pozvánky a zprávy dohromady stejným okem jako my.
    pis(el, 'nStrop', D.cislo(strop));
    pis(el, 'nPoslane', D.cislo(poslane));
    pis(el, 'nCeka', D.cislo(p.cekaNa));

    slozeni(q(el, 'seznam'), p.akce.length ? p.akce.map(radekAkce).join('')
      : '<div class="pod mt1">Nothing went out today.</div>');

    // BOK: rozpad dneška proti stropům, každý druh svou řádkou.
    slozeni(q(el, 'otDnes'),
      radekHodnoty('Invites', p.pozvanky + ' of ' + p.stropPozvanky, 'tab') +
      radekHodnoty('Messages', p.zpravy + ' of ' + p.stropZpravy, 'tab') +
      radekHodnoty('Total cap', D.cislo(strop), 'tab'));

    // BOK: fronta pomocníka. Pending úlohy se odešlou, až jejich robot
    // doběhne; číslo nula znamená, že všechno už má zpracované.
    slozeni(q(el, 'otFronta'),
      radekHodnoty('Openers to approve', D.cislo(p.cekaNa), 'tab') +
      radekHodnoty('Jobs in queue', D.cislo(p.fronta), 'tab'));
  }

  var posledniPosilani = null;

  function kresliPosilani(el) {
    var tah = String((parseInt(el.dataset.tah, 10) || 0) + 1);
    el.dataset.tah = tah;

    var s = spojeni();
    kresliChip(el, !!s);

    if (!s) {
      slozeni(q(el, 'seznam'), '');
      slozeni(q(el, 'otDnes'), '');
      slozeni(q(el, 'otFronta'), '');
      ukaz(el, 'nacti', false);
      uklidChybu(el);
      kresliPrazdno(el, false, 'sends');
      return;
    }

    if (!posledniPosilani) ukaz(el, 'nacti', true);
    ukaz(el, 'prazdno', false);
    uklidChybu(el);

    cti(s, 'posilani', nactiPosilani).then(function (p) {
      if (el.dataset.tah !== tah) return;
      posledniPosilani = p;
      ukaz(el, 'nacti', false);
      ukaz(el, 'prazdno', false);
      vykresliPosilani(el, p);
    }, function (e) {
      if (el.dataset.tah !== tah) return;
      ukaz(el, 'nacti', false);
      oznamChybu(el, e);
    });
  }

  O['automation-sends'] = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var t = e.target.closest('[data-akce]');
        if (!t) return;
        if (t.dataset.akce === 'app') otevriApp(spojeni());
      });
    },

    kresli: kresliPosilani
  };

  // Změna připojení ve Settings platí okamžitě: staré odpovědi se
  // zapomenou, ať další kreslení neukazuje cizí projekt.
  D.pri(function () {
    var s = spojeni();
    if (!s) { zapomen(''); posledniLeady = []; posledniPosilani = null; }
  });
})();
