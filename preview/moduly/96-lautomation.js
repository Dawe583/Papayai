/* ============================================================
   Etalon, LAutomation. Čtyři moduly nad cizí pipeline:

     automation-leads     fronta firem k oslovení (jejich tabulka leads)
     automation-sends     co dnes odešlo proti dennímu stropu
     automation-accounts  která schránka odesílá a kdy chybovala
     automation-replies   co přišlo zpátky a čeká na oko

   Zdroj je Supabase projekt LAutomation
   (github.com/MaxHruby/LAuotomation, docs/27-vlna8.md, oddíl 5).
   Appka se tam nepřihlašuje: člověk jednou vyplní URL projektu a
   anon klíč v Settings (50-system.js) a moduly si pak čtou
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
     accounts schránky; jejich migrace v našem repozitáři NEJSOU, takže
              se sloupce jen zkoušejí (name, email, status, daily_limit,
              last_error, last_error_at) a co tam není, vypadne z dotazu

   Tabulka accounts je proto jediná, kterou modul čte na zkoušku, a
   nikdy přes select=*: cizí odesílací pipeline v ní skoro jistě drží
   přihlášení do LinkedInu a stahovat si cizí sušenky do paměti naší
   stránky kvůli jménu schránky není výměna, která by za to stála.
   Jméno stejně nese sloupec actions.account. Jak se to dělá, popisuje
   oddíl CIZÍ SCHÉMA níž.

   Každou z těch věcí umí modul i bez toho, že tam je: chybějící sloupec
   se projeví jako nula nebo jako prázdno, ne jako pád. Jediná chyba,
   která se říká nahlas, je 404: tabulka vůbec není, tedy připojil se
   někdo jinam, než kam chtěl.

   KLÍČE data-p. Leads, Sends a Replies sdílejí sadu bez předpony
   (lauChip, nacti, chybaBox, prazdno a spol.), Accounts má tutéž sadu
   s předponou acc. Není to rozmar: sloty se skládají do jedné globální
   sady přes všechny moduly (preview/build.py, funkce psane_sloty) a
   fragment 40-automation-accounts.html je psaný s předponou, protože
   jeho prázdný stav má vlastní, delší větu. Klíč se do zápisu píše
   VŽDYCKY literálem, ne složený z předpony a jména za běhu: sestavení
   psané sloty hledá vzorem nad zdrojem, klíč složený za běhu by v něm
   nebyl a ukázková čísla z fragmentu by zůstala v sestavené appce.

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

  // ============================================================
  // BEZ REQUIRE. Sestaveni moduly jen slepi do jednoho skriptu
  // v prohlizeci, zadny zavadec tu neni. Mistni cteni li_* tabulek
  // proto zije primo v tomhle souboru (nacti*Lokalne niz), skladani
  // textu zprav patri pomocnikovi (zpravy/render.js v Node), ne sem.
  // Soubor 96-lautomation-local.js se nepouziva a do sestaveni
  // nepatri: jeho module.exports by cely skript v prohlizeci polozil.
  // ============================================================

  // ============================================================
  // PŘIPOJENÍ: Tři stavy - lokální, externí, žádné
  //
  // 27. srpna se sem vestavěla adresa cizího projektu a jeho publishable
  // klíč, aby se nemuselo nic vyplňovat. 30. srpna to jde ven a připojení
  // se vrací tam, kam patří, tedy do Settings (nastaveni.lautomation,
  // obsluha v moduly/50-system.js). Výchozí stav je PRÁZDNO, a prázdno
  // znamená Nepřipojeno.
  //
  // PROČ. Nešlo o bezpečnost klíče, publishable klíč do prohlížeče
  // patří a RLS na straně databáze platí dál. Šlo o to, co appka dělá
  // sama od sebe: čtyři obrazovky se od té chvíle ptaly cizího projektu
  // při KAŽDÉM překreslení, i u člověka, který o LAutomation nikdy
  // neslyšel. Změřeno na prázdném nastavení, čtyři obrazovky krát deset
  // překreslení: před opravou 9 dotazů ven (víc jich nebylo jen proto,
  // že je zdržela minutová paměť odpovědí), po opravě 0. Co to udělá
  // s branou, spočítal preview/sit.js: 340 otevření stránky za běh krát
  // až pět dotazů je až 1700 dotazů na cizí projekt, plus 50 hlášek
  // "net::ERR_CONNECTION_RESET" v konzoli tam, kde síť není. Ten soubor
  // zůstává, protože brána má měřit rozvržení a ne cizí data, ale
  // odchytávat teď nemá co: bez vyplněného Settings se modul nezeptá.
  //
  // Vestavěná adresa navíc říkala každému, kdo si otevře sestavený
  // index.html, kde leží cizí pipeline. Adresa v nastavení je Davidova
  // věc, adresa ve zdroji je věc kohokoli.
  //
  // CO SEM NEPATŘÍ A NIKDY NEPŘIBUDE. Service role klíč obchází RLS
  // úplně a s ním by kdokoli s tímhle souborem měl cizí databázi
  // celou, ke čtení i k zápisu. Stejně tak connection string
  // s heslem k Postgresu. Ani jedno appka nepotřebuje: čte se
  // výhradně RESTem přes PostgREST a výhradně GETem, viz dotaz() níž.
  // ============================================================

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

  /** Připojení. Tři stavy:
  
        lokální data jsou dostupná   lokální režim, čte se z li_* tabulek
        v Settings obojí        externí LAutomation, čte se odtamtud
        cokoli jiného           null, tedy stav Nepřipojeno
  
      Prázdno i půlka připojení znamenají totéž a je to schválně: půlka
      se nemá odkud doplnit a doplňovat ji z vestavěného by byla past,
      člověk přepíše URL na jiný projekt, klíč nechá nevyplněný a appka
      by mu bez hlesnutí četla z projektu, o kterém si myslí, že ho
      opustil.
  
      null tady je závora na síť, ne jen jiný obrázek: každá ze čtyř
      kresli funkcí se ptá nejdřív spojeni() a při null nakreslí prázdný
      stav a VRÁTÍ SE, tedy neodešle ani jeden dotaz. Výchozí instalace
      je proto po síti úplně tichá. */
  function spojeni() {
    /* Nejdřív zkusíme lokální data */
    var db = D.db;
    if (db && db.li_leads && db.li_leads.length > 0) {
      return { lokalni: true };
    }
    var l = D.db.nastaveni.lautomation;
    var url = (l && typeof l === 'object') ? String(l.url || '').trim().replace(/\/+$/, '') : '';
    var key = (l && typeof l === 'object') ? String(l.key || '').trim() : '';
    if (!/^https:\/\/[^/]+/i.test(url) || !key) return null;
    return { url: url, key: key };
  }

  /** Jeden GET přes PostgREST. Neřeší, jestli je odpověď dobrá: vrací
      {status, json} a rozhodnout nechá volajícího, protože leads se ptá
      dvakrát (s vazbou na firmy a bez ní) a jen on ví, kdy je 400
      důvodem zkusit to znovu a kdy chybou. Síťová vada je výjimka
      hned, ta se opravovat nedá. */
  function dotaz(s, path) {
    var controller = new AbortController();
    var timeout = setTimeout(function () { controller.abort(); }, 20000);
    return window.fetch(s.url + path, {
      headers: { apikey: s.key, Authorization: 'Bearer ' + s.key },
      signal: controller.signal, cache: 'no-store', redirect: 'error'
    }).then(function (r) {
      // Tělo se čte vždycky, protože i chyba PostgRESTu nese JSON
      // s důvodem. Kdyby tělo nebylo JSON, přijde null a hláška bude
      // mluvit podle stavového kódu.
      return r.json().catch(function () { return null; })
        .then(function (json) { clearTimeout(timeout); return { status: r.status, json: json }; });
    }, function () {
      clearTimeout(timeout);
      throw { sit: true };
    });
  }

  /** Potvrzení dobré odpovědi. Pole nebo nic; nic je prázdno v jejich
      databázi, což je platný stav. */
  function pole(res) {
    if (!res || res.status >= 400) throw res || { status: 0 };
    if (!Array.isArray(res.json)) throw { status: res.status };
    return res.json;
  }

  /** Totéž, ale pro dotazy, kde chybějící sloupec nebo tabulka znamená
      "tohle se spočítat nedá", tedy nulu, ne chybu. Jen 404 proletí:
      ta říká, že tabulka není vůbec, a to se muset říct. */
  function zkus(s, path) {
    return dotaz(s, path).then(function (res) {
      if (res.status === 400) return [];
      return pole(res);
    });
  }

  /** Paměť pro odpovědi. Klíč nese adresu projektu I anon klíč, protože
      dva lidé můžou mít v jednom přístroji za sebou různá připojení a
      nesmějí si číst jedno druhá; a protože opravený klíč nad touž
      adresou musí paměť minout, viz odstavec o nezdarech níž.

      NEZDAR SE PAMATUJE STEJNĚ DLOUHO JAKO ODPOVĚĎ, a je to oprava
      z 30. srpna. Do té chvíle se při chybě záznam mazal, takže se
      každé překreslení obrazovky ptalo znovu. Překreslení přitom
      spouští JAKÝKOLIV zápis do dat kdekoli v appce (D.pri v app.js),
      takže odpojený projekt nebo špatný klíč znamenal jeden dotaz ven
      za každé ťuknutí. Změřeno na Leads nad projektem, který odpovídá
      401: deset překreslení znamenalo 10 dotazů a 10 hlášek v konzoli,
      po opravě 1 dotaz, tedy tolik, kolik dovolí CTENI_STOJI.

      Zkusit to znovu dřív jde dvěma cestami a obě jsou rozhodnutí
      člověka, ne vedlejší účinek kreslení: opravit připojení v Settings
      (jiný klíč paměti, a při vyprázdnění navíc zapomen() dole) nebo
      počkat minutu. */
  var CTENI_STOJI = 60000;
  var cteno = {};

  function cti(zdroj, klic, nacitej) {
    var plnyKlic = zdroj.url + '|' + zdroj.key + '|' + klic;
    var c = cteno[plnyKlic];
    var ted = Date.now();
    if (c && ted - c.kdy < CTENI_STOJI) return c.slib;
    c = cteno[plnyKlic] = { kdy: ted, slib: null };
    c.slib = nacitej(zdroj).then(function (v) {
      c.kdy = Date.now();
      return v;
    }, function (e) {
      c.kdy = Date.now();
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
    if (e && e.odpojeno) return 'Local rules on. The queue lives in Leads.';
    if (e && e.sit) return 'Cannot reach the project. Check the URL and the network.';
    var s = e && e.status;
    if (s === 404) return 'Table not found in the project';
    if (s === 401 || s === 403) return 'The anon key was rejected.';
    if (s) return 'The project answered ' + s + '.';
    return 'The answer from the project was unreadable.';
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
    pis(el, 'lauChipText', pripojeno ? 'Connected' : 'Local rules on');
  }

  /** Prázdný stav. Bez spojení vede ven tlačítko do Settings; se
      spojením je prázdno zprávou o jejich frontě, ne pokynem. Druh
      říká, o kterou frontu jde, protože prázdno u Sends znamená něco
      jiného než prázdno u Leads a u Replies zas něco třetího: tam
      neznamená "nic nepřišlo", ale "v jejich leads není ani řádek".
      Fronta bez čekající odpovědi prázdno není, viz kresliOdpovedi. */
  var PRAZDNO = {
    sends: ['Nothing sent today',
      'The actions table has nothing for today against the caps.'],
    replies: ['No leads yet',
      'The leads table is empty, so nothing can come back yet.'],
    leads: ['No leads yet',
      'The queue is empty. The weekly hunt fills it.']
  };

  function kresliPrazdno(el, pripojeno, druh) {
    if (pripojeno) {
      var v = PRAZDNO[druh] || PRAZDNO.leads;
      pis(el, 'prazdnoNadpis', v[0]);
      pis(el, 'prazdnoVeta', v[1]);
    } else {
      pis(el, 'prazdnoNadpis', 'Connect automation in Settings');
      pis(el, 'prazdnoVeta',
          'Paste the project URL and the anon key there, then come back.');
    }
    ukaz(el, 'prazdnoTlacitko', !pripojeno);
    // DVĚ KRESBY, JEDEN STAV VIDĚT. Zásuvka s odpojeným kabelem mluví
    // o NEPŘIPOJENO a jakmile spojení stojí, lže: fronta je prostě
    // prázdná. Druhá kresba je q-prazdno-kresba (Kokonut UI, dvanáct
    // sinusových cest v --ink 0,08), která neříká nic než "tady nic
    // není". Dvě kresby naráz by byly dva výklady jednoho stavu
    // (vkus H4), proto se přepínají a nikdy nestojí obě.
    ukaz(el, 'prazdnoAscii', !pripojeno);
    ukaz(el, 'prazdnoKresba', pripojeno);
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
    if (!spojeniObjekt || spojeniObjekt.lokalni) {
      rekni('Answering happens in Replies, sending runs on the home computer.');
      return;
    }
    // URL databáze není adresa aplikace. /app na Supabase končí 404.
    var host = '';
    try { host = new URL(spojeniObjekt.url).hostname; } catch (e) { host = ''; }
    if (/\.supabase\.co$/i.test(host)) {
      rekni('This is the database connection. Replies are triaged in Replies.');
      return;
    }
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
  function nactiLeadyLokalne() {
    var mapaFirem = {};
    liArr('li_companies').forEach(function (f) {
      if (f && f.id) mapaFirem[f.id] = f;
    });
    return Promise.resolve(
      liArr('li_leads')
        .filter(function (l) { return l && l.id; })
        .map(function (l) {
          const firma = l.company_id ? mapaFirem[l.company_id] : null;
          return {
            id: l.id,
            full_name: l.full_name || '',
            title: l.title || '',
            stage: l.stage || 'NEW',
            linkedin_url: l.linkedin_url || '',
            xray_url: l.xray_url || '',
            created_at: l.created_at || '',
            company_id: l.company_id || '',
            company: firma ? {
              name: firma.name || '',
              segment: firma.segment || '',
              job_url: firma.job_url || '',
              job_title: firma.job_title || ''
            } : null
          };
        })
        .sort(function (a, b) {
          return String(b.created_at).localeCompare(String(a.created_at)) ||
            String(b.id).localeCompare(String(a.id));
        })
    );
  }

  function nactiLeady(s) {
    if (s.lokalni) return nactiLeadyLokalne();
    var vyber = encodeURIComponent('id,full_name,title,stage,linkedin_url,xray_url,created_at');
    var sFirmou = '/rest/v1/leads?select=' + vyber +
      encodeURIComponent(',company:companies(name,segment,job_url,job_title)') +
      '&order=id.desc&limit=50';
    var bezFirmy = '/rest/v1/leads?select=' + vyber +
      '&order=id.desc&limit=50';
    return dotaz(s, sFirmou).then(function (res) {
      if (res.status === 400) return dotaz(s, bezFirmy).then(pole);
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

    // ŠTÍTKY MÍSTO POPISKŮ S TEČKOU (q-filtry, knihovna.css:4105).
    // Štítek nese slovo I počet: kratší seznam pod zapnutým filtrem se
    // jinak nedá odlišit od kratší fronty. Počet u volby All je celá
    // fronta, u ostatních počet leadů v tom stavu, a obojí se počítá
    // z týchž dat, ze kterých se skládá seznam pod tím.
    var pocty = {};
    leady.forEach(function (x) {
      if (x && x.stage) pocty[x.stage] = (pocty[x.stage] || 0) + 1;
    });
    slozeni(q(el, 'filtry'), volby.map(function (v) {
      var n = v.id ? (pocty[v.id] || 0) : leady.length;
      var zap = v.id === filtr;
      return '<button class="q-chip klik' + (zap ? ' akcent' : '') + '" type="button"' +
        ' data-akce="filtr" data-id="' + esc(v.id) + '"' +
        ' aria-pressed="' + (zap ? 'true' : 'false') + '">' +
        (zap ? '<i class="tecka"></i>' : '') +
        esc(v.jm) + ' ' + esc(D.cislo(n)) + '</button>';
    }).join(''));

    var viditelne = filtr
      ? leady.filter(function (x) { return x && x.stage === filtr; })
      : leady;
    var zobrazene = viditelne.slice(0, Math.max(50, Number(el.dataset.leadLimit) || 50));
    slozeni(q(el, 'seznam'), zobrazene.map(radekLeada).join('') +
      (zobrazene.length < viditelne.length
        ? '<button class="q-btn tichy mt1" type="button" data-akce="viceLeadu">Show more</button>' : ''));
    // Counts describe the complete source, not only the rendered batch.
    var jmenoFiltru = '';
    volby.forEach(function (v) { if (v.id === filtr) jmenoFiltru = v.jm; });
    pis(el, 'filtryStav', 'Showing ' + D.cislo(zobrazene.length) + ' of ' +
      D.kusy(viditelne.length, 'lead') + (filtr ? ', stage ' + jmenoFiltru : '') + '.');
    ukaz(el, 'filtryBlok', true);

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
    // Místní sekce se kreslí vždycky a hned: místní model je
    // synchronní, takže na síť nečeká v žádné větvi níž.
    kresliMujSeznam(el);

    if (!s) {
      slozeni(q(el, 'filtry'), '');
      pis(el, 'filtryStav', '');
      slozeni(q(el, 'seznam'), '');
      slozeni(q(el, 'otStavy'), '');
      slozeni(q(el, 'otPosledni'), '');
      ukaz(el, 'filtryBlok', false);
      ukaz(el, 'nacti', false);
      uklidChybu(el);
      kresliPrazdno(el, false, 'leads');
      return;
    }

    if (!posledniLeady.length) ukaz(el, 'nacti', true);
    ukaz(el, 'prazdno', false);
    uklidChybu(el);

    var nacteni = s.lokalni ? nactiLeadyLokalne() : cti(s, 'leady', nactiLeady);
    nacteni.then(function (leady) {
      if (el.dataset.tah !== tah) return;
      posledniLeady = leady || [];
      ukaz(el, 'nacti', false);
      if (!posledniLeady.length) {
        slozeni(q(el, 'filtry'), '');
        pis(el, 'filtryStav', '');
        slozeni(q(el, 'seznam'), '');
        ukaz(el, 'filtryBlok', false);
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

        if (obsluzMistni(el, t)) return;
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

  // Čtrnáct dnů, tedy dva celé týdny: kratší okno by nešlo přečíst jako
  // rytmus a delší se na 402 nevejde (rozteč kostičky je 14 bodů, tedy
  // 14 dnů dá 193 bodů z 290 obsahových).
  var DNU_KOSTKY = 14;

  /** Akce po dnech, čtrnáct sloupců od nejstaršího po dnešek.

      DEN, KTERÝ V ODPOVĚDI NENÍ, JE NULA, ne díra: prázdný sloupec
      s drážkou říká "tenhle den se neposílalo", kdežto vynechaný sloupec
      by dva týdny zkrátil a rytmus by lhal. Pořadí se skládá tady, ne
      z odpovědi, přesně proto.

      Den se ořezává na prvních deset znaků: sloupec actions.day je
      v jejich schématu date, ale PostgREST ho podle nastavení projektu
      vrací i jako celé razítko. Táž závora jako u radekAkce(). */
  function poDnech(radky) {
    var pocty = {};
    (radky || []).forEach(function (r) {
      var d = r && r.day ? String(r.day).slice(0, 10) : '';
      if (d) pocty[d] = (pocty[d] || 0) + 1;
    });
    var out = [];
    for (var i = DNU_KOSTKY - 1; i >= 0; i--) {
      var datum = new Date(D.dnes().getTime() - i * 24 * 3600 * 1000);
      var klic = D.den(datum);
      out.push({ jmeno: D.DNY_2[datum.getDay()], hodnota: pocty[klic] || 0 });
    }
    return out;
  }

  /** Mistni Sends: fronta a koncepty ze synchronizovanych li_jobs
      a li_leads, dnesek a krome toho primo z vlastniho projektu
      (li_actions a li_settings se skladem nevozi). Bez relace jsou
      akce a limity prazdne a plati vychozi stropy: obrazovka pak
      rika pravdu o fronte, ne o dnecku. */
  function nactiPosilaniLokalne() {
    var db = liDb();
    var den = D.den(D.dnes());
    var odKdy = D.den(new Date(D.dnes().getTime() - (DNU_KOSTKY - 1) * 24 * 3600 * 1000));
    var ulohy = liArr('li_jobs');
    var lide = liArr('li_leads');
    var fronta = 0, cekaNa = 0;
    ulohy.forEach(function (j) {
      if (j && j.status === 'pending') fronta++;
    });
    lide.forEach(function (l) {
      if (l && l.opener_status === 'draft') cekaNa++;
    });
    return Promise.all([
      dotazVlastni('/rest/v1/li_actions?select=id,kind,day,dry_run,account,detail' +
        '&day=eq.' + den + '&dry_run=eq.false&order=id.desc&limit=50'),
      dotazVlastni('/rest/v1/li_settings?select=key,value' +
        '&key=in.(daily_invite_limit,daily_message_limit)'),
      dotazVlastni('/rest/v1/li_actions?select=day&day=gte.' + odKdy +
        '&dry_run=eq.false&order=day.asc&limit=2000')
    ]).then(function (v) {
      var limityDnes = {};
      v[1].forEach(function (r) {
        if (r && r.key) {
          var n = Number(r.value);
          if (isFinite(n) && n > 0) limityDnes[r.key] = Math.round(n);
        }
      });
      var pozvanky = 0, zpravy = 0;
      v[0].forEach(function (a) {
        if (!a) return;
        if (a.kind === 'invite') pozvanky++;
        if (a.kind === 'message') zpravy++;
      });
      return {
        akce: v[0],
        pozvanky: pozvanky,
        zpravy: zpravy,
        stropPozvanky: limityDnes.daily_invite_limit || LIMITY_VYCHOZI.invite,
        stropZpravy: limityDnes.daily_message_limit || LIMITY_VYCHOZI.message,
        cekaNa: cekaNa,
        fronta: fronta,
        dny: poDnech(v[2])
      };
    });
  }

  function nactiPosilani(s) {
    if (spojeni().lokalni) return nactiPosilaniLokalne();
    var den = D.den(D.dnes());
    var akce = '/rest/v1/actions?select=' +
      encodeURIComponent('id,kind,day,dry_run,account,detail') +
      '&day=eq.' + den + '&dry_run=eq.false&order=id.desc&limit=50';
    var limity = '/rest/v1/settings?select=key,value' +
      "&key=in.(daily_invite_limit,daily_message_limit)";
    var fronta = '/rest/v1/jobs?select=id&status=eq.pending';
    // Čtrnáct dnů zpátky pro kostičky. Vlastní dotaz, ne rozšíření
    // dotazu na dnešek: dnešek se čte s druhem, účtem a detailem
    // a padesáti řádky, kdežto tady stačí sloupec day a bez stropu na
    // padesát, jinak by dva týdny ořízl limit dneška. Selhat smí:
    // kresba je čtení navíc, tři čísla a budík nad ní platí i bez ní.
    var odKdy = D.den(new Date(D.dnes().getTime() - (DNU_KOSTKY - 1) * 24 * 3600 * 1000));
    var ctrnact = '/rest/v1/actions?select=day&day=gte.' + odKdy +
      '&dry_run=eq.false&order=day.asc&limit=2000';

    return Promise.all([
      // Akce jsou jádro: bez nich modum není co ukázat, takže 404
      // (a síť) prochází jako chyba, ostatní dotazy se smí vzdát.
      zkus(s, akce),
      zkus(s, limity).catch(function () { return []; }),
      zkus(s, fronta).catch(function () { return []; }),

      // Čtrnáct dnů zpátky pro kostičky, jen sloupec day.
      zkus(s, ctrnact).catch(function () { return []; }),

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
        cekaNa: vysledky[4],
        fronta: vysledky[2].length,
        dny: poDnech(vysledky[3])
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
      // Den se ořezává na prvních deset znaků stejně jako u created_at
      // o pár řádků výš. Sloupec actions.day je v jejich schématu date,
      // jenže PostgREST ho podle nastavení projektu vrací i jako celé
      // razítko ("2026-08-30T09:12:03.114Z") a D.datumKratce() z něj
      // před 30. srpnem skládala doslova "undefined NaN". Závoru proti
      // tomu má od téhož dne i data.js (denNeboNic), tady se posílá
      // rovnou to, co funkce čeká: samotný den.
      '<span class="akce"><span class="q-chip mala">' +
      esc(a.day ? D.datumKratce(String(a.day).slice(0, 10)) : '') + '</span></span>' +
      '</div>';
  }

  /** Lineární budík dneška proti dennímu stropu (bklit packages/ui/src
      /charts/gauge-chart.tsx, @bklitui/ui 0.0.0, motion 12.27; kreslí
      K2.budik z preview/kresby.js, tvar linearni, 240 na 24 bodů,
      72 zoubků).

      PROČ VŮBEC. Tři čísla nad tím říkají kolik, ne jak blízko ke konci
      dne. Osm ze 45 a osm z deseti mají v číslech tentýž tvar a v pruhu
      18 procent proti 80. Zoubek je kvantovaný pruh: dá se spočítat
      očima a nesvádí k přesnosti, kterou to číslo nemá.

      STROP NULA SE NEKRESLÍ. Bez settings v jejich projektu je strop
      nula a podíl by byl dělení nulou; hostitel pak zůstane prázdný
      a tři čísla nad ním platí dál. Popisek pod budíkem nese frontu,
      protože čeká ve frontě je druhá polovina téže věty. */
  function kresliBudikDneska(el, poslane, strop, ceka) {
    var host = q(el, 'sendBudik');
    if (!host) return;
    var K2 = window.Etalon.kresby;
    if (!K2 || !K2.budik || !(strop > 0)) {
      host.textContent = '';
      delete host.dataset.sig;
      // HOST SE MUSÍ SCHOVAT CELÝ, ne jen vyprázdnit. Na stole je každé
      // přímé dítě plochy jeden řádek mřížky ČELA, takže prázdný div
      // založí řádek o výšce mezery a vedle vysokého BOKU z toho vznikne
      // díra. Naměřeno bránou preview/mezery.js nad sestavenou appkou,
      // stav Nepřipojeno: svislá díra na Sends 24,0 bodu před zásahem,
      // 188,2 na 1440 a 205,6 na 1920 s viditelným prázdným hostem,
      // a zpátky 24,0 po schování.
      host.hidden = true;
      ukaz(el, 'sendBudikPod', false);
      return;
    }
    host.hidden = false;
    var podil = Math.max(0, Math.min(100, poslane / strop * 100));
    var sig = poslane + '/' + strop + '/' + ceka;
    if (host.dataset.sig !== sig) {
      host.dataset.sig = sig;
      K2.budik(host, {
        hodnota: podil,
        tvar: 'linearni',
        zoubky: 72,
        stred: {
          cislo: D.cislo(poslane) + ' of ' + D.cislo(strop),
          popisek: 'Sent today against the daily cap'
        }
      });
    }
    ukaz(el, 'sendBudikPod', true);
    pis(el, 'sendBudikPod', D.cislo(poslane) + ' of ' + D.cislo(strop) +
      ' sent today, ' + Math.round(podil) + ' percent of the cap; ' +
      D.cislo(ceka) + ' wait for approval.');
  }

  /** Čtrnáct dnů odesílání v kostičkách (bklit bar-squares.tsx;
      K2.kostky z preview/kresby.js).

      PROČ VEDLE BUDÍKU. Budík je DNEŠEK proti dennímu stropu; kostičky
      jsou dva týdny a odpovídají na jinou otázku: posílá se pořád, nebo
      v nárazech? Z jednoho čísla se to poznat nedá a z padesáti řádků
      dnešních akcí taky ne.

      PRÁZDNO SCHOVÁ HOSTITELE CELÉHO. Čtrnáct nulových sloupců je
      kresba, která předstírá, že se měřilo; když se za dva týdny
      neodeslalo nic, není co kreslit a věta o dnešku pod budíkem to
      říká sama. Prázdný div se navíc na stole počítá jako řádek mřížky
      ČELA a vedle vysokého BOKU z něj vznikne díra, viz tentýž důvod
      u budíku výš.

      ZNAČKA data-kresba-hotovo BRÁNÍ PŘEKRESLENÍ DO PRÁZDNA. kresby.js
      si v pripravHosta() píše na hostitele data-kresba="kostky" a jeho
      navesit() pak každý takový prvek bez téhle značky překreslí
      z prázdných dat. Táž závora a týž důvod jako u prstenců lidí
      v 72-github.js. */
  function kresliTydenKostkami(el, dny) {
    var host = q(el, 'sendTyden');
    if (!host) return;
    var K2 = window.Etalon.kresby;
    var neco = (dny || []).some(function (d) { return d.hodnota > 0; });
    if (!K2 || !K2.kostky || !neco) {
      host.textContent = '';
      delete host.dataset.sig;
      host.hidden = true;
      return;
    }
    host.hidden = false;
    var sig = dny.map(function (d) { return d.hodnota; }).join(',');
    if (host.dataset.sig === sig) return;
    host.dataset.sig = sig;
    K2.kostky(host, { tydny: dny }, {
      jednotka: 'send',
      popis: 'Sends per day over the last fourteen days'
    });
    host.setAttribute('data-kresba-hotovo', '1');
  }

  function vykresliPosilani(el, p) {
    var poslane = p.pozvanky + p.zpravy;
    var strop = p.stropPozvanky + p.stropZpravy;

    // Tři čísla hrdiny. Strop je jejich součet, protože LinkedIn poulí
    // pozvánky a zprávy dohromady stejným okem jako my.
    pis(el, 'nStrop', D.cislo(strop));
    pis(el, 'nPoslane', D.cislo(poslane));
    pis(el, 'nCeka', D.cislo(p.cekaNa));
    kresliBudikDneska(el, poslane, strop, p.cekaNa);
    kresliTydenKostkami(el, p.dny);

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
    // Místní fronta se kreslí vždycky a hned, síť na ni nečeká.
    kresliMujFronta(el);

    if (!s) {
      slozeni(q(el, 'seznam'), '');
      slozeni(q(el, 'otDnes'), '');
      slozeni(q(el, 'otFronta'), '');
      // TŘI ČÍSLA HRDINY DOSTANOU NULY, JAKO JE DOSTÁVÁ Accounts o čtyři
      // sta řádků níž. Bez nich zůstaly sloty prázdné (build.py psané
      // sloty vyprazdňuje) a na obrazovce stály tři popisky nad ničím:
      // naměřeno ve vlně 13 blokem .stats vysokým 70,8 bodu, ve kterém
      // měly všechny tři .n výšku nula. Nula je údaj, prázdno není.
      pis(el, 'nStrop', '0');
      pis(el, 'nPoslane', '0');
      pis(el, 'nCeka', '0');
      // Budík se stropem nula nemá co kreslit a stará kresba z minulého
      // spojení by tvrdila poměr, který už nikdo neměřil.
      kresliBudikDneska(el, 0, 0, 0);
      // Kostičky dvou týdnů ze stejného důvodu: stará kresba z minulého
      // spojení by kreslila dny, ke kterým už appka nemá přístup.
      kresliTydenKostkami(el, []);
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
        if (obsluzMistni(el, t)) return;
      });
    },

    kresli: kresliPosilani
  };

  // ============================================================
  // CIZÍ SCHÉMA: DOTAZ, KTERÝ SE SMÍŘÍ S CHYBĚJÍCÍM SLOUPCEM
  //
  // Leads a Sends se ptají na sloupce, o kterých se z jejich migrací ví.
  // Accounts a Replies to štěstí nemají: tabulku accounts jejich migrace
  // v našem repozitáři nepopisují vůbec (docs/27-vlna8.md, oddíl 5, ji
  // jmenuje a nic víc) a reply_needs_review s opener_status přibyly až
  // jejich krokem 7. Ptát se na sloupec, který tam není, znamená v
  // PostgRESTu 400 na CELÝ dotaz: kvůli jednomu chybějícímu sloupci by
  // nepřišel ani jeden řádek, tedy pád obrazovky na věci, která se má
  // podle hlavičky tohohle souboru projevit jako prázdno.
  //
  // Odpověď na to není select=*. Tabulka accounts cizí odesílací
  // pipeline v sobě skoro jistě nese přihlášení do LinkedInu, tedy
  // sušenky nebo token, a stáhnout si je do paměti naší stránky kvůli
  // jménu schránky je cena, kterou nemá smysl platit; jméno stejně nese
  // sloupec actions.account, který čte Sends už dnes.
  //
  // Cesta je tedy třetí: zeptat se na jmenované sloupce a NECHAT SI OD
  // NICH ŘÍCT, které z nich nejsou. PostgREST na chybějící sloupec
  // odpovídá 400 s kódem 42703 a zprávou "column accounts.status does
  // not exist"; jméno se z ní vytáhne, sloupec vypadne z výběru a dotaz
  // jde znovu. Kol je nejvýš tolik, kolik je sloupců a filtrů, takže se
  // to nemůže zacyklit ani na odpovědi, které nerozumíme.
  //
  // Co to stojí, změřeno v Chromiu nad sestavenou appkou proti podstrčené
  // odpovědi: na úplném schématu sáhne Accounts na síť třikrát a Replies
  // dvakrát; na schématu, kde accounts nemá pět sloupců, actions dva a
  // leads oba nové, je to deset a pět. Platí se to jednou za minutu
  // (CTENI_STOJI), ne při každém překreslení: druhé otevření téže
  // obrazovky nesáhlo na síť ani jednou.
  // ============================================================

  /** Jméno sloupce z hlášky PostgRESTu, nebo prázdno. Hláška chodí ve
      dvou tvarech podle verze (s uvozovkami i bez) a jméno tabulky v ní
      být může a nemusí. */
  function chybejiciSloupec(res) {
    var j = res && res.json;
    var zprava = j && (j.message || j.details || j.hint) || '';
    var m = /column\s+"?(?:[\w]+\.)?([\w]+)"?\s+does not exist/i.exec(String(zprava));
    return m ? m[1] : '';
  }

  /** SELECT nad tabulkou, jejíž schéma neznáme.

      sloupce  co se chce; co tam není, vypadne
      filtry   ['day=gte.2026-08-20'], chybějící sloupec vyhodí filtr,
               ne dotaz
      ocas     order a limit, tedy to, co se nezkracuje

      404 letí ven, protože to není chybějící sloupec, ale chybějící
      tabulka: připojili jsme se jinam, než jsme chtěli. Jiná chyba než
      404 a 42703 vrací prázdno, tedy nulu, ne pád. */
  function ctiTabulku(s, tabulka, sloupce, filtry, ocas) {
    var zbyva = sloupce.slice();
    var f = (filtry || []).slice();
    var kol = 0;
    var strop = sloupce.length + f.length + 1;

    function kolo() {
      if (!zbyva.length || ++kol > strop) return Promise.resolve([]);
      var path = '/rest/v1/' + tabulka + '?select=' +
        encodeURIComponent(zbyva.join(',')) +
        (f.length ? '&' + f.join('&') : '') + (ocas || '');
      return dotaz(s, path).then(function (res) {
        if (res.status === 404) throw res;
        if (res.status >= 400) {
          var chybi = chybejiciSloupec(res);
          if (!chybi) return [];
          var i = zbyva.indexOf(chybi);
          if (i >= 0) { zbyva.splice(i, 1); return kolo(); }
          var byl = f.length;
          f = f.filter(function (x) { return x.split(/[=.]/)[0] !== chybi; });
          if (f.length < byl) return kolo();
          return [];
        }
        return Array.isArray(res.json) ? res.json : [];
      });
    }
    return kolo();
  }

  /** Které sloupce odpověď doopravdy přinesla. Vypadlý sloupec v řádcích
      není, takže se dá poznat na prvním řádku a nemusí se hádat podle
      hodnot: null je platná hodnota, kdežto chybějící klíč je odpověď na
      otázku "má to jejich schéma vůbec". */
  function maSloupec(radky, jmeno) {
    for (var i = 0; i < radky.length; i++) {
      if (radky[i] && Object.prototype.hasOwnProperty.call(radky[i], jmeno)) return true;
    }
    return false;
  }

  /** Novější ze dvou dnů ve tvaru YYYY-MM-DD. Text stačí porovnat jako
      text, tvar je na to udělaný. */
  function pozdejsi(a, b) {
    a = String(a || '').slice(0, 10);
    b = String(b || '').slice(0, 10);
    return a > b ? a : b;
  }

  // ============================================================
  // ACCOUNTS
  //
  // Která schránka odesílá, kolik dnes odeslala proti svému stropu a kdy
  // naposledy chybovala (docs/28-main-dodelani.md, oddíl 4.2).
  //
  // Schránka je pro modul JMÉNO, ne řádek jejich tabulky: sloupec
  // actions.account nese, kdo akci provedl, a to je jediné pojítko mezi
  // odesíláním a schránkou, které je jisté. Tabulka accounts se čte taky,
  // ale jen kvůli schránkám, které tenhle týden nic neposlaly; kdyby
  // nešla přečíst, seznam stojí na akcích a nechybí v něm nic než právě
  // ony. Klíč se srovnává na malá písmena a bez části za zavináčem, aby
  // se celá adresa z accounts a holé jméno schránky z actions nesešly
  // jako dvě schránky.
  //
  // Okno chyb je sedm dní schválně: schránka, která spadla včera, je
  // pořád rozbitá a nula na dnešku by to zakryla. Je to zároveň strop
  // toho, co modul o poslední chybě ví; starší chyba se dozví jen ze
  // sloupce last_error_at, když ho jejich accounts má. Změřeno na
  // podstrčené odpovědi se čtrnáct dní starou chybou: v čísle Failed, 7d
  // není, ve větě pod schránkou ano (Last failure Aug 12, auth).
  // ============================================================

  var OKNO_CHYB = 7;

  /** Akce, která doopravdy něco odeslala. Jejich actions nese i řádky,
      po kterých nic neodešlo (check, skip, resolve), a zkušební běhy
      (dry_run), takže se dnešní číslo počítá jen z pozvánek a zpráv.
      Když sloupec dry_run v jejich schématu není, vypadne z výběru a
      podmínka na něm je nepravdivá, tedy akce se počítá: raději o jednu
      víc než tvrdit, že se dnes neodeslalo nic. */
  function jeOdeslani(a) {
    return !!a && (a.kind === 'invite' || a.kind === 'message') && a.dry_run !== true;
  }

  /** Akce, která znamená chybu. Jejich kind není číselník, který bychom
      měli v ruce: migrace popisují invite, message, reply, check, skip a
      resolve, chybová jména si jejich robot pojmenovává sám. Neptáme se
      proto na výčet, ale na tvar slova. */
  function jeChyba(a) {
    return !!a && /fail|error/i.test(String(a.kind || ''));
  }

  /** Klíč schránky. Jméno malými písmeny, jméno velkými i celá adresa
      i s částí za zavináčem je jedna a tatáž schránka. */
  function klicUctu(jm) {
    return String(jm || '').trim().toLowerCase().split('@')[0];
  }

  /** Mistni Accounts: schranky ze synchronizovanych li_accounts,
      vykon primo z vlastnich li_actions. Bez relace stoji seznam
      na schrankach s nulami: co se neodeslalo, to se nevi, a nula
      u dnesku plati jen s prihlasenim. */
  function nactiUctyLokalne() {
    var dnesDen = D.den(D.dnes());
    var od = D.den(new Date(D.dnes().getTime() - (OKNO_CHYB - 1) * 86400000));
    var strop = LIMITY_VYCHOZI.invite + LIMITY_VYCHOZI.message;
    return dotazVlastni('/rest/v1/li_actions?select=id,kind,day,dry_run,account,detail' +
      '&day=gte.' + od + '&order=id.desc&limit=1000').then(function (akce) {
      var mapa = {}, poradi = [];
      function radek(jm, hezky) {
        var k = klicUctu(jm);
        if (!k) return null;
        if (!mapa[k]) {
          mapa[k] = { jmeno: hezky || jm, dnes: 0, chyby: 0,
            odeslano: '', chyba: '', duvod: '', stav: '', strop: strop };
          poradi.push(mapa[k]);
        }
        return mapa[k];
      }
      liArr('li_accounts').forEach(function (u) {
        if (!u || !u.id || u.active === false) return;
        var jm = u.label || u.id;
        var r = radek(jm, jm);
        if (!r) return;
        r.stav = 'active';
      });
      (akce || []).forEach(function (a) {
        if (!a) return;
        var r = radek(a.account || 'Unknown', null);
        if (!r) return;
        if (jeOdeslani(a)) {
          if (String(a.day || '').slice(0, 10) === dnesDen) r.dnes++;
          r.odeslano = pozdejsi(r.odeslano, a.day);
        }
        if (jeChyba(a)) {
          r.chyby++;
          var kdy = pozdejsi(r.chyba, a.day);
          if (kdy !== r.chyba) { r.chyba = kdy; r.duvod = kratce(String(a.detail || ''), 40); }
        }
      });
      poradi.sort(function (a, b) {
        return b.dnes - a.dnes || (a.jmeno < b.jmeno ? -1 : a.jmeno > b.jmeno ? 1 : 0);
      });
      var dnesCelkem = 0, chybCelkem = 0, stropCelkem = 0;
      poradi.forEach(function (r) {
        dnesCelkem += r.dnes;
        chybCelkem += r.chyby;
        stropCelkem += r.strop;
      });
      return { ucty: poradi, dnes: dnesCelkem, chyby: chybCelkem,
        strop: stropCelkem };
    });
  }

  function nactiUcty(s) {
    if (spojeni().lokalni) return nactiUctyLokalne();
    var dnesDen = D.den(D.dnes());
    var od = D.den(new Date(D.dnes().getTime() - (OKNO_CHYB - 1) * 86400000));
    var limity = '/rest/v1/settings?select=key,value' +
      "&key=in.(daily_invite_limit,daily_message_limit)";

    return Promise.all([
      // Akce jsou jádro obrazovky, takže jejich 404 letí nahlas: bez
      // tabulky actions nejsme připojení k jejich pipeline.
      ctiTabulku(s, 'actions', ['id', 'kind', 'day', 'dry_run', 'account', 'detail'],
        ['day=gte.' + od], '&order=id.desc&limit=1000'),

      // Tabulka schránek je doplněk. Když není (404), seznam stojí na
      // akcích: jméno schránky nese actions.account, takže se ztratí jen
      // schránky, které týden mlčely, a to je menší škoda než hlásit
      // chybu tam, kde jsme připojení správně a jen jejich schéma
      // pojmenovává tabulku jinak.
      ctiTabulku(s, 'accounts',
        ['id', 'name', 'email', 'status', 'daily_limit', 'last_error', 'last_error_at'],
        [], '&order=id.asc&limit=50').catch(function () { return []; }),

      zkus(s, limity).catch(function () { return []; })
    ]).then(function (v) {
      var akce = v[0], ucty = v[1];
      var limityDnes = {};
      v[2].forEach(function (r) {
        if (r && r.key) {
          var n = Number(r.value);
          if (isFinite(n) && n > 0) limityDnes[r.key] = Math.round(n);
        }
      });
      // Strop na schránku. Jejich settings drží jedno číslo pro celou
      // pipeline (pozvánky plus zprávy), takže je stejné pro všechny
      // schránky; sloupec daily_limit v accounts by ho přebil, ale
      // jejich schéma ho dnes nemá, tak se počítá se součtem.
      var strop = (limityDnes.daily_invite_limit || LIMITY_VYCHOZI.invite) +
        (limityDnes.daily_message_limit || LIMITY_VYCHOZI.message);

      var mapa = {}, poradi = [];
      function radek(jm, hezky) {
        var k = klicUctu(jm);
        if (!k) return null;
        if (!mapa[k]) {
          mapa[k] = { jmeno: hezky || jm, dnes: 0, chyby: 0,
            odeslano: '', chyba: '', duvod: '', stav: '', strop: strop };
          poradi.push(mapa[k]);
        }
        return mapa[k];
      }

      ucty.forEach(function (u) {
        if (!u) return;
        // Schránka bez jména a bez adresy se do seznamu nedostane, a je
        // to schválně. Jediné, co by o ní šlo napsat, je její id, jenže
        // podle id se k akcím přiřadit nedá (actions.account nese jméno),
        // takže by v seznamu stála jako druhá, prázdná kopie schránky,
        // která už tam z akcí je. Změřeno na schématu bez sloupců name
        // i email: bez tohohle vyšlo ze tří schránek šest a číslo
        // Mailboxes tvrdilo dvojnásobek pravdy.
        var jm = u.name || u.email || '';
        var r = radek(jm, jm);
        if (!r) return;
        if (u.status) r.stav = String(u.status);
        var vlastni = Number(u.daily_limit);
        if (isFinite(vlastni) && vlastni > 0) r.strop = Math.round(vlastni);
        // Poslední chyba z jejich tabulky. Sahá dál než okno akcí, tak
        // se bere ta pozdější z obou.
        if (u.last_error_at) r.chyba = pozdejsi(r.chyba, u.last_error_at);
        if (u.last_error) r.duvod = kratce(String(u.last_error), 40);
      });

      akce.forEach(function (a) {
        if (!a) return;
        var r = radek(a.account || 'Unknown', null);
        if (!r) return;
        if (jeOdeslani(a)) {
          if (String(a.day || '').slice(0, 10) === dnesDen) r.dnes++;
          r.odeslano = pozdejsi(r.odeslano, a.day);
        }
        if (jeChyba(a)) {
          r.chyby++;
          var kdy = pozdejsi(r.chyba, a.day);
          if (kdy !== r.chyba) { r.chyba = kdy; r.duvod = kratce(String(a.detail || ''), 40); }
        }
      });

      // Pořadí: nejdřív ta, která dnes odeslala nejvíc. Schránka bez
      // odeslání spadne dolů, ale nezmizí, protože právě ta bývá ta
      // rozbitá.
      poradi.sort(function (a, b) {
        return b.dnes - a.dnes || (a.jmeno < b.jmeno ? -1 : a.jmeno > b.jmeno ? 1 : 0);
      });

      var dnesCelkem = 0, chybCelkem = 0, stropCelkem = 0;
      poradi.forEach(function (r) {
        dnesCelkem += r.dnes;
        chybCelkem += r.chyby;
        stropCelkem += r.strop;
      });

      return { ucty: poradi, dnes: dnesCelkem, chyby: chybCelkem,
        strop: stropCelkem };
    });
  }

  /** Řádek schránky: jméno, dnešek proti stropu číslem i pruhem, a pod
      tím věta o poslední chybě. Tvar drží fragment 40-automation-accounts.

      Barva pruhu něco znamená, takže se nasazuje jen tehdy, když je co
      říct: do čtyř pětin stropu zůstává akcentní (nevyčerpaný strop není
      stav), od čtyř pětin varuje a na stropu nebo nad ním je pozor,
      protože další pozvánka už bude odmítnutá jejich stranou. */
  function radekUctu(r) {
    var podil = r.strop > 0 ? Math.min(100, Math.round(r.dnes / r.strop * 100)) : 0;
    var trida = r.strop > 0 && r.dnes >= r.strop ? ' pozor'
      : (r.strop > 0 && r.dnes >= r.strop * 0.8 ? ' varovani' : '');

    var pod = [];
    if (r.stav && !/^(active|enabled|ok|running)$/i.test(r.stav)) pod.push(velke(r.stav));
    if (r.chyba) {
      pod.push('Last failure ' + D.datumKratce(String(r.chyba).slice(0, 10)) +
        (r.duvod ? ', ' + r.duvod : ''));
    } else if (r.chyby) {
      pod.push(D.kusy(r.chyby, 'failure') + ' in ' + OKNO_CHYB + ' days');
    } else {
      pod.push('No failures.');
    }

    var hodnota = r.dnes + ' of ' + r.strop;
    var slovy = r.dnes
      ? hodnota + ' sent today, ' + podil + ' percent of the cap'
      : 'nothing sent today, cap ' + r.strop;

    return '<div class="item ucet">' +
      '<div class="q-pruh-hlava">' +
      '<span class="jmeno">' + esc(r.jmeno) + '</span>' +
      '<span class="hodnota">' + esc(hodnota) + '</span>' +
      '</div>' +
      '<div class="q-pruh' + trida + '" role="progressbar"' +
      ' aria-valuemin="0" aria-valuemax="' + esc(r.strop) + '"' +
      ' aria-valuenow="' + esc(r.dnes) + '"' +
      ' aria-valuetext="' + esc(slovy) + '"' +
      ' aria-label="Sent today against the daily cap">' +
      '<i class="dil" style="--hodnota: ' + podil + '%"></i>' +
      '</div>' +
      '<div class="sub">' + esc(pod.join(', ')) + '</div>' +
      '</div>';
  }

  function vykresliUcty(el, u) {
    pis(el, 'accNUctu', D.cislo(u.ucty.length));
    pis(el, 'accNDnes', D.cislo(u.dnes));
    pis(el, 'accNChyb', D.cislo(u.chyby));

    slozeni(q(el, 'accSeznam'), u.ucty.map(radekUctu).join(''));

    // BOK 1: dnešek proti součtu stropů. Zbytek se nesmí utrhnout pod
    // nulu, i když je jejich strop nižší než to, co už dnes odešlo:
    // záporný zbytek by tvrdil něco, co se stát nedá.
    slozeni(q(el, 'accOtStrop'),
      radekHodnoty('Sent', D.cislo(u.dnes), 'tab') +
      radekHodnoty('Remaining', D.cislo(Math.max(0, u.strop - u.dnes)), 'tab') +
      radekHodnoty('Total cap', D.cislo(u.strop), 'tab'));

    // BOK 2: kdy která schránka naposledy odeslala. Bez tohohle vypadá
    // schránka, která tiše přestala, stejně jako ta, která dnes jen
    // zatím nezačala: obě mají nulu.
    slozeni(q(el, 'accOtPosledni'), u.ucty.map(function (r) {
      return radekHodnoty(r.jmeno,
        r.odeslano ? D.datumKratce(String(r.odeslano).slice(0, 10)) : 'never', 'tab');
    }).join('') || '<div class="pod">Nothing sent yet.</div>');

    kresliLegenduUctu(el, u);
  }

  /** Podíl schránek na dnešku jako K.legenda (preview/kresba.js, tvar
      svisle, pruhy a procenta; recept z bklit packages/ui/src/charts
      /legend.tsx, @bklitui/ui 0.0.0).

      PROČ VEDLE ŘÁDKŮ V BOKU. Tři řádky nad tím (Sent, Remaining, Total
      cap) sečtou celý den do jednoho čísla, a tím zahladí právě to,
      kvůli čemu se Accounts otevírá: která schránka nese kolik. Seznam
      schránek v ČELE zas nese ke každé jednu podřádku o chybách, takže
      se z něj poměr očima nesečte. Legenda je mezi tím: jména, pruhy
      a procenta pod sebou, jedno vedle druhého na jedné stupnici.

      LEGENDA, NE GRAF. Bok má dráhu 270 bodů a kresba 240 na 96 by v něm
      s odsazením 2 krát 16 přetekla; legenda je seznam se stupnicí a
      teče s dráhou. Pruh je q-pruh.mala se scaleX (transform, ne width,
      vkus P2), procento je podíl na stropu té schránky. Bez kresba.js
      zůstane host prázdný a řádky nad ním platí dál. */
  function kresliLegenduUctu(el, u) {
    var host = q(el, 'accLegenda');
    if (!host) return;
    var K = window.Etalon.kresba;
    var ucty = (u && Array.isArray(u.ucty)) ? u.ucty : [];
    if (!K || !K.legenda || ucty.length < 2) {
      host.textContent = '';
      delete host.dataset.sig;
      return;
    }
    var sig = ucty.map(function (r) {
      return r.jmeno + ':' + r.dnes + '/' + r.strop;
    }).join('|');
    if (host.dataset.sig === sig) return;
    host.dataset.sig = sig;
    host.textContent = '';
    host.appendChild(K.legenda(ucty.map(function (r, i) {
      // Podíl je proti STROPU TÉ SCHRÁNKY, ne proti součtu: otázka zní
      // kolik té schránce zbývá, ne jak velký kus dne odvezla. Bez
      // stropu (jejich accounts ho nemusí mít) je podíl nula a procento
      // by lhalo, tak se u té schránky nekreslí.
      return {
        jmeno: r.jmeno,
        index: i,
        hodnota: r.dnes + ' of ' + r.strop,
        podil: r.strop > 0 ? Math.min(1, r.dnes / r.strop) : 0
      };
    }), { tvar: 'svisle', pruhy: true, procenta: true }));
  }

  /** Stavy obrazovky Accounts. Píšou se sem literálem, ne přes proměnnou
      s předponou: sestavení hledá psané sloty vzorem nad zdrojem
      (build.py, psane_sloty) a klíč složený za běhu by v tom vzoru
      nebyl. Ukázková čísla z fragmentu by pak zůstala v sestavené appce
      a obrazovka by tvrdila, že schránky jsou tři, i když jich je pět. */
  function accChip(el, pripojeno) {
    var c = q(el, 'accChip');
    if (c) {
      c.classList.toggle('uspech', pripojeno);
      c.classList.toggle('varovani', !pripojeno);
    }
    pis(el, 'accChipText', pripojeno ? 'Connected' : 'Local rules on');
  }

  function accChybu(el, e) {
    var veta = vetaChyby(e);
    var box = q(el, 'accChybaBox');
    if (box) {
      box.classList.remove('uspech', 'varovani');
      box.classList.add('pozor');
      box.hidden = false;
    }
    pis(el, 'accChyba', veta);
    rekni(veta);
  }

  function accUklid(el) {
    var box = q(el, 'accChybaBox');
    if (box) box.hidden = true;
    pis(el, 'accChyba', '');
  }

  function accKresliPrazdno(el, pripojeno) {
    if (pripojeno) {
      pis(el, 'accPrazdnoNadpis', 'No mailboxes yet');
      pis(el, 'accPrazdnoVeta',
        'Their accounts table is empty and nothing has sent this week.');
    } else {
      pis(el, 'accPrazdnoNadpis', 'Connect LAutomation in Settings');
      pis(el, 'accPrazdnoVeta',
        'Paste the project URL and the anon key there, then come back. ' +
        'The key only reads: this screen runs SELECT and nothing else.');
    }
    ukaz(el, 'accPrazdnoTlacitko', !pripojeno);
    // Táž dvojice kreseb a týž důvod jako u kresliPrazdno() výš:
    // zásuvka jen bez spojení, q-prazdno-kresba jen se spojením.
    ukaz(el, 'accPrazdnoAscii', !pripojeno);
    ukaz(el, 'accPrazdnoKresba', pripojeno);
    ukaz(el, 'accPrazdno', true);
  }

  var posledniUcty = null;

  function kresliUcty(el) {
    // Pořadník, stejně jako u Leads: kresli() běží při každé změně dat a
    // odpověď ze sítě chodí asynchronně, takže se stará odpověď nesmí
    // dostat na obrazovku přes novější kolo.
    var tah = String((parseInt(el.dataset.tah, 10) || 0) + 1);
    el.dataset.tah = tah;

    var s = spojeni();
    accChip(el, !!s);
    // Místní schránky hned, tep doběhne asynchronně a překreslí je.
    kresliMujUcty(el);
    ctiTep().then(function (tep) {
      if (el.dataset.tah !== tah) return;
      posledniTep = tep;
      kresliMujUcty(el);
    });

    if (!s) {
      slozeni(q(el, 'accSeznam'), '');
      slozeni(q(el, 'accOtStrop'), '');
      slozeni(q(el, 'accOtPosledni'), '');
      pis(el, 'accNUctu', '0');
      pis(el, 'accNDnes', '0');
      pis(el, 'accNChyb', '0');
      kresliLegenduUctu(el, null);
      ukaz(el, 'accNacti', false);
      accUklid(el);
      accKresliPrazdno(el, false);
      return;
    }

    if (!posledniUcty) ukaz(el, 'accNacti', true);
    ukaz(el, 'accPrazdno', false);
    accUklid(el);

    cti(s, 'ucty', nactiUcty).then(function (u) {
      if (el.dataset.tah !== tah) return;
      posledniUcty = u;
      ukaz(el, 'accNacti', false);
      if (!u.ucty.length) {
        slozeni(q(el, 'accSeznam'), '');
        slozeni(q(el, 'accOtStrop'), '');
        slozeni(q(el, 'accOtPosledni'), '');
        pis(el, 'accNUctu', '0');
        pis(el, 'accNDnes', '0');
        pis(el, 'accNChyb', '0');
        kresliLegenduUctu(el, null);
        accKresliPrazdno(el, true);
        return;
      }
      ukaz(el, 'accPrazdno', false);

      vykresliUcty(el, u);
    }, function (e) {
      // Čísla hrdiny se při chybě nenulují. Nula by tvrdila, že dnes
      // neodeslala žádná schránka, kdežto prázdné místo říká, že se to
      // nezjistilo; důvod stojí kus nad ním v hlášení. Sends to má
      // stejně a je to tentýž rozdíl mezi nulou a neznámem.
      if (el.dataset.tah !== tah) return;
      ukaz(el, 'accNacti', false);
      accChybu(el, e);
    });
  }

  O['automation-accounts'] = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var t = e.target.closest('[data-akce]');
        if (!t) return;
        if (t.dataset.akce === 'app') otevriApp(spojeni());
        if (obsluzMistni(el, t)) return;
      });
    },

    kresli: kresliUcty
  };

  // ============================================================
  // REPLIES
  //
  // Co přišlo zpátky a čeká na oko. Čte se jediná tabulka leads a z ní
  // dva sloupce, které přibyly jejich krokem 7 (reply_needs_review,
  // opener_status); oba tedy smějí chybět a chybějící se pozná na tom,
  // že v odpovědi nejsou, ne na tom, že by se dopočítal z nul.
  //
  // Dotazy jsou dva a jdou za sebou, ne vedle sebe, a je to schválně:
  // první přinese přehled (stav, vlaječka, opener) a teprve z něj se
  // pozná, čím filtrovat ten druhý. Kdyby se filtr na reply_needs_review
  // poslal naslepo a sloupec by nebyl, PostgREST by filtr odmítl a
  // seznam by ukázal VŠECHNY leady jako čekající na oko. Radši o jedno
  // kolo sítě víc než obrazovka, která lže.
  //
  // Přehled bere nejvýš 1000 řádků, tedy poslední tisíc leadů podle id.
  // Kolik jich v jejich tabulce doopravdy je, odsud nevíme a hádat se to
  // nebude; tisíc je strop, který drží jedno kolo sítě v rozumné velikosti
  // a přetéká tím koncem fronty, který se stejně už neřeší, tedy tím
  // nejstarším. Kdyby se ukázalo, že fronta je větší, je to jedno číslo
  // na jednom místě.
  // ============================================================

  var OPENERY = [
    { id: 'draft', jm: 'Draft' },
    { id: 'approved', jm: 'Approved' },
    { id: 'sent', jm: 'Sent' }
  ];

  /** Mistni Replies: vse ze synchronizovanych li_leads, zadna sit.
      Sloupec opener_status nase schema ma vzdy, takze maOpener plati. */
  function nactiOdpovediLokalne() {
    var lide = liArr('li_leads');
    var pocty = { ceka: 0, odpoved: 0, koncept: 0, zavreno: 0 };
    var openery = { draft: 0, approved: 0, sent: 0 };
    lide.forEach(function (r) {
      if (!r) return;
      if (r.reply_needs_review === true && r.stage !== 'CLOSED') pocty.ceka++;
      if (r.stage === 'REPLIED') pocty.odpoved++;
      if (r.stage === 'CLOSED') pocty.zavreno++;
      var o = String(r.opener_status || '').toLowerCase();
      if (o === 'draft') { openery.draft++; pocty.koncept++; }
      else if (o === 'approved') openery.approved++;
      else if (o === 'sent') openery.sent++;
    });
    var seznam = lide
      .filter(function (r) {
        return r && r.reply_needs_review === true && r.stage !== 'CLOSED';
      })
      .sort(function (a, b) {
        return String(b.created_at || '') < String(a.created_at || '') ? -1 : 1;
      })
      .slice(0, 50)
      .map(function (x) {
        return {
          id: x.id,
          full_name: x.full_name || '',
          title: x.title || '',
          stage: x.stage || 'NEW',
          opener: x.opener || '',
          opener_status: x.opener_status || 'draft',
          linkedin_url: x.linkedin_url || '',
          xray_url: x.xray_url || '',
          reply_needs_review: true,
          created_at: x.created_at || ''
        };
      });
    return Promise.resolve({ seznam: seznam, pocty: pocty, openery: openery,
      maOpener: true });
  }

  function nactiOdpovedi(s) {
    if (spojeni().lokalni) return nactiOdpovediLokalne();
    var prehled = ['id', 'stage', 'reply_needs_review', 'opener_status'];
    return ctiTabulku(s, 'leads', prehled, [], '&order=id.desc&limit=1000')
      .then(function (radky) {
        var maVlajku = maSloupec(radky, 'reply_needs_review');
        var maOpener = maSloupec(radky, 'opener_status');

        var pocty = { ceka: 0, odpoved: 0, koncept: 0, zavreno: 0 };
        var openery = { draft: 0, approved: 0, sent: 0 };
        radky.forEach(function (r) {
          if (!r) return;
          if (r.reply_needs_review === true) pocty.ceka++;
          if (r.stage === 'REPLIED') pocty.odpoved++;
          if (r.stage === 'CLOSED') pocty.zavreno++;
          var o = String(r.opener_status || '').toLowerCase();
          if (o === 'draft') { openery.draft++; pocty.koncept++; }
          else if (o === 'approved') openery.approved++;
          else if (o === 'sent') openery.sent++;
        });

        // Čím se plní seznam. S vlaječkou jsou to leady, které někdo
        // označil k přečtení; bez ní zbývá jediná věc, kterou o odpovědi
        // jejich schéma pořád ví, tedy stav cesty REPLIED.
        //
        // Bez vlaječky se tomutéž přizpůsobí i první číslo hrdiny. Nula
        // by tam byla podle litery pravidla o chybějícím sloupci, jenže
        // pod ní by stálo pět řádků odpovědí a obrazovka by si odporovala
        // sama se sebou; číslo proto říká totéž co seznam pod ním, tedy
        // kolik odpovědí leží, když se o nich neví, jestli je někdo četl.
        // Změřeno na schématu bez reply_needs_review: Needs review 5,
        // seznam 5 řádků, místo Needs review 0 nad pěti řádky.
        var filtr = maVlajku ? ['reply_needs_review=is.true'] : ['stage=eq.REPLIED'];
        if (!maVlajku) pocty.ceka = pocty.odpoved;

        return ctiTabulku(s, 'leads',
          ['id', 'full_name', 'title', 'stage', 'opener_status', 'linkedin_url', 'created_at'],
          filtr, '&order=id.desc&limit=50')
          .then(function (seznam) {
            return { seznam: seznam, pocty: pocty, openery: openery,
              maOpener: maOpener };
          });
      });
  }

  /** Řádek odpovědi. Štítek vpravo nese stav openeru, protože to je
      jediná věc, která se s odpovědí dá udělat, a dělá se v jejich
      appce; když ten sloupec nemají, nese stav cesty, ať štítek není
      prázdný. Řádek vede na LinkedIn, když adresa je a je http(s):
      cizí databáze nemá právo vkládat do obrazovky jiné schéma. */
  /** Odpovědi jako OPENERY VE STAVU. Text openeru jejich schéma nedrží
      (sloupec s tělem zprávy v migracích LAutomation není, viz hlavička
      souboru), takže se nevymýšlí: v patě karty stojí stav openeru
      slovem, ne domnělá věta. Co karta říká, je pravda z jejich dat. */
  var OPENER_VETA = {
    draft: 'Draft, waiting for approval.',
    approved: 'Approved, waiting to go out.',
    sent: 'Sent, waiting for the next move.'
  };

  /** Handle z adresy LinkedInu. Bere se poslední kus cesty, tedy
      linkedin.com/in/jana-novak dá @jana-novak. Když adresa není nebo
      není http(s), handle se nekreslí: vymyslet ho z jména by byl údaj,
      který nikdo nezměřil. */
  function handleZAdresy(adresa) {
    var m = String(adresa || '').match(/^https?:\/\/[^/]+\/(?:in|company)\/([^/?#]+)/i);
    return m ? '@' + m[1] : '';
  }

  function iniciala(s) {
    var t = String(s || '').trim();
    return t ? t.charAt(0).toUpperCase() : '?';
  }

  /** Karta odpovědi (Kokonut UI message-card, rodina q-zprava
      z preview/kokonut.css).

      PROČ KARTA A NE ŘÁDEK. Odpověď má čtyři věci a každá jinou váhu:
      KDO (jméno a handle), CO O NĚM VÍME (jeho řádek z jejich leads),
      KDY (den) a CO S TÍM (stav našeho openeru). V řádku seznamu se to
      slévalo do jedné čárkované podřádky ("asked about capacity, Aug
      25") a nešlo rozeznat jeho stranu od naší; štítek vpravo pak nesl
      stav openeru bez toho, aby řekl, čí je. Karta to rozděluje rýhou:
      nahoře on, dole my.

      JEDNA VRSTVA KARTY (vkus V3, žádná karta v kartě): pata není druhá
      karta, je to odsazení pod vlasovou rýhou. Otevřít je ikona 32 bodů
      s dotykem 44 přes ::after (vkus H2), a je z ní odkaz jen tehdy,
      když adresa je a je http(s): cizí databáze nemá právo do obrazovky
      vkládat jiné schéma. Všechen text jde přes esc(), nikdy jako HTML. */
  /** Stav doručení našeho openeru do bubliny (.cas s fajfkami).

      Fajfky jsou SLOUPEC opener_status, ne ozdoba, a čtou se přesně
      tak, jak je čtou messengery: draft ještě neodešel a fajfku nemá
      vůbec, approved čeká ve frontě a má jednu, sent má dvě. Plné dvě
      (.precteno) dostane jen ten opener, na který od nich něco přišlo:
      teprve odpověď je důkaz, že si to někdo přečetl, a tvrdit
      "přečteno" z toho, že jsme odeslali, by byl výmysl o cizí straně.

      Bez sloupce opener_status se nekreslí žádná fajfka ani věta:
      chybějící sloupec není stav doručení, je to nevědomost. */
  function dorucenoHtml(opener, maOdpoved) {
    if (opener === 'draft') return '<span class="cas">not sent yet</span>';
    if (opener === 'approved') {
      return '<span class="cas">queued <i class="fajfky" aria-label="Waiting to go out">&check;</i></span>';
    }
    if (opener === 'sent') {
      return maOdpoved
        ? '<span class="cas">sent <i class="fajfky precteno" aria-label="They answered, so it was read">&check;&check;</i></span>'
        : '<span class="cas">sent <i class="fajfky" aria-label="Sent">&check;&check;</i></span>';
    }
    return '';
  }

  function radekOdpovedi(x) {
    var jmeno = x.full_name || ('Lead ' + (x.id === undefined ? '' : '#' + x.id));
    var adresa = String(x.linkedin_url || '');
    if (!/^https?:\/\//i.test(adresa)) adresa = '';
    var handle = handleZAdresy(adresa);

    var opener = String(x.opener_status || '').toLowerCase();
    var stav = OPENER_VETA[opener] ||
      (opener ? velke(opener) + '.' : stavJmeno(x.stage) + ' in their pipeline.');

    var telo = x.title ? kratce(x.title, 90) : 'No line on this lead yet.';
    var den = x.created_at ? D.datumKratce(String(x.created_at).slice(0, 10)) : '';
    // Přišlo od nich něco? Vlaječka fronty odpovědí, nebo stav cesty
    // REPLIED. Rozhoduje to o plných fajfkách u našeho openeru, viz
    // dorucenoHtml(); obojí je jejich sloupec, nic se nedopočítává.
    var maOdpoved = x.reply_needs_review === true ||
      String(x.stage || '').toUpperCase() === 'REPLIED';

    return '<article class="q-zprava q-karta"><div class="q-karta-telo">' +
      '<header class="q-zprava-hlava">' +
      '<span class="q-avatar">' + esc(iniciala(jmeno)) + '</span>' +
      '<b class="q-zprava-jmeno">' + esc(jmeno) + '</b>' +
      (handle ? '<span class="q-zprava-handle">' + esc(handle) + '</span>' : '') +
      (adresa
        // BUBLINA U IKONY (q-bublina, knihovna.css:2093, značka
        // data-napoveda ze soucastky.js). Odkaz nese jen šipku ven
        // a je to jediná cesta z appky k té konverzaci; aria-label
        // mluví k odečítači, bublina k oku.
        ? '<a class="q-btn holy ikona q-zprava-otevrit" href="' + esc(adresa) + '"' +
          ' target="_blank" rel="noopener noreferrer"' +
          ' data-napoveda="Open the thread in LAutomation"' +
          ' aria-label="Open ' + esc(jmeno) + '">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">' +
          '<path d="M14 4h6v6M20 4 10 14M18 14v6H4V6h6"/></svg></a>'
        : '') +
      '</header>' +
      '<div class="q-chat" role="list" aria-label="Thread with ' + esc(jmeno) + '">' +
      '<div class="q-chat-radek moje" role="listitem">' +
      '<span class="q-chat-bublina">' + esc(stav) + dorucenoHtml(opener, maOdpoved) +
      '</span></div>' +
      '<div class="q-chat-radek cizi" role="listitem">' +
      '<span class="q-chat-bublina">' + esc(telo) +
      (den ? '<span class="cas">' + esc(den) + '</span>' : '') +
      '</span></div>' +
      '</div>' +
      '</div></article>';
  }

  function vykresliOdpovedi(el, o) {
    pis(el, 'repNCeka', D.cislo(o.pocty.ceka));
    pis(el, 'repNOdpoved', D.cislo(o.pocty.odpoved));
    pis(el, 'repNKoncept', D.cislo(o.pocty.koncept));

    slozeni(q(el, 'repSeznam'), o.seznam.length
      ? o.seznam.map(radekOdpovedi).join('')
      : '<div class="pod mt1">Nothing is waiting for an answer.</div>');

    // BOK 1: rozpad openerů. Pevné pořadí jejich cesty a všechny tři
    // řádky pokaždé, i s nulami: mizející řádek by vypadal jako vada
    // obrazovky, kdežto nula je odpověď. Když sloupec v jejich schématu
    // není, řekne se to jednou větou místo tří nul, protože tři nuly by
    // tvrdily, že žádný opener neleží, a to modul neví.
    slozeni(q(el, 'repOtOpener'), o.maOpener
      ? OPENERY.map(function (s) {
          return radekHodnoty(s.jm, D.cislo(o.openery[s.id]), 'tab');
        }).join('')
      : '<div class="pod">Their leads table has no opener_status column.</div>');

    // BOK 2: co z odpovědí bylo. Dvě čísla stačí, dál už zakázka žije
    // u nás.
    slozeni(q(el, 'repOtCesta'),
      radekHodnoty('Replied', D.cislo(o.pocty.odpoved), 'tab') +
      radekHodnoty('Closed', D.cislo(o.pocty.zavreno), 'tab'));
  }

  var posledniOdpovedi = null;

  function kresliOdpovedi(el) {
    var tah = String((parseInt(el.dataset.tah, 10) || 0) + 1);
    el.dataset.tah = tah;

    var s = spojeni();
    kresliChip(el, !!s);
    // Místní odpovědi a koncepty hned, síť na ně nečeká.
    kresliMujOdpovedi(el);

    if (!s) {
      slozeni(q(el, 'repSeznam'), '');
      slozeni(q(el, 'repOtOpener'), '');
      slozeni(q(el, 'repOtCesta'), '');
      pis(el, 'repNCeka', '0');
      pis(el, 'repNOdpoved', '0');
      pis(el, 'repNKoncept', '0');
      ukaz(el, 'nacti', false);
      uklidChybu(el);
      kresliPrazdno(el, false, 'replies');
      return;
    }

    if (!posledniOdpovedi) ukaz(el, 'nacti', true);
    ukaz(el, 'prazdno', false);
    uklidChybu(el);

    cti(s, 'odpovedi', nactiOdpovedi).then(function (o) {
      if (el.dataset.tah !== tah) return;
      posledniOdpovedi = o;
      ukaz(el, 'nacti', false);
      // Prázdno je tu jen tehdy, když v jejich tabulce není ani jeden
      // lead. Fronta bez čekající odpovědi prázdno není: čísla hrdiny
      // pořád odpovídají na otázku, kvůli které sem člověk přišel, a
      // nula v nich je ta nejlepší možná odpověď.
      var nic = !o.seznam.length && !o.pocty.odpoved && !o.pocty.koncept &&
        !o.pocty.ceka;
      if (nic) {
        slozeni(q(el, 'repSeznam'), '');
        slozeni(q(el, 'repOtOpener'), '');
        slozeni(q(el, 'repOtCesta'), '');
        pis(el, 'repNCeka', '0');
        pis(el, 'repNOdpoved', '0');
        pis(el, 'repNKoncept', '0');
        kresliPrazdno(el, true, 'replies');
        return;
      }
      ukaz(el, 'prazdno', false);

      vykresliOdpovedi(el, o);
    }, function (e) {
      if (el.dataset.tah !== tah) return;
      ukaz(el, 'nacti', false);
      oznamChybu(el, e);
    });
  }

  O['automation-replies'] = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var t = e.target.closest('[data-akce]');
        if (!t) return;
        if (t.dataset.akce === 'app') otevriApp(spojeni());
        if (obsluzMistni(el, t)) return;
      });
    },

    kresli: kresliOdpovedi
  };

  // ============================================================
  // MÍSTNÍ LI MODEL (F3, větev automatizace-linkedin)
  //
  // db.li_* existují od VERZE 18 jako prázdná pole. Všechny zápisy
  // jdou přes D.zmen(), takže platí hned v přístroji; do fronty se
  // dostanou samy, až se kolekce zapojí do KOLEKCE_NAHORU
  // (srovnejStin porovnává jen je). Do té doby je to lokální práce,
  // která nikam nevolá a nic nerozbíjí: sklad o li_* neví a síť se
  // kvůli nim neptá. Id staví liId() ve tvaru data.js:5943.
  //
  // PRAVIDLO DVOU PISATELŮ (0015 hlavička). Časové značky akcí,
  // heartbeat a pokusy píše jen pomocník: čtou se přímým dotazem do
  // paměti modulu (ctiTep níž), nikdy do dat, takže je upload nemůže
  // přepsat starou kopií. Sdílené stage a status mapují oba; po
  // každém odeslání běží stažení, takže okno závodu je vteřinové.
  //
  // NOVÉ KLÍČE data-p (mujSeznam, mujFronta, mujUcty, mujOdpovedi) se
  // píšou VŽDYCKY, i jako prázdný řetězec: prázdný bok schová pravidlo
  // :has() ve stylech obrazovek, takže prázdný model nemění rozvržení
  // a brány měří totéž co dosud.
  // ============================================================

  function liDb() { return (D && D.db) || null; }

  function liArr(kolekce) {
    var db = liDb();
    var p = db ? db[kolekce] : null;
    return Array.isArray(p) ? p : [];
  }

  function liId(prefix) {
    return String(prefix) + Date.now().toString(36) +
      Math.floor(Math.random() * 900 + 100);
  }

  function liNorm(s) {
    return String(s || '').trim().toLowerCase();
  }

  function liJa() {
    var db = liDb();
    var n = db ? db.nastaveni : null;
    return (n && n.ja) || 'max';
  }

  /* Převzetí viditelné cizí fronty do místního modelu. Duplicity se
     poznají podle profilu (normalizovaná adresa), ne podle jména:
     dvě firmy se mohou jmenovat stejně, jeden profil patří jednomu
     člověku. První účet vznikne sám jako 'moje': bez schránky by
     nešlo nic zařadit a zakládat schránku formulářem je práce pro
     vlnu správy účtů, ne pro převzetí. */
  function prevezmiFrontu() {
    var externi = Array.isArray(posledniLeady) ? posledniLeady : [];
    if (!externi.length) {
      rekni('Nothing to take over, the queue is empty.');
      return;
    }
    var vysledek = D.zmen(function (db) {
      if (!Array.isArray(db.li_companies)) db.li_companies = [];
      if (!Array.isArray(db.li_leads)) db.li_leads = [];
      if (!Array.isArray(db.li_accounts)) db.li_accounts = [];
      var firmy = db.li_companies, lide = db.li_leads, ucty = db.li_accounts;
      var hotovo = { firem: 0, lidi: 0, preskoceno: 0 };
      var profily = {};
      lide.forEach(function (l) {
        var u = liNorm(l && l.linkedin_url);
        if (u) profily[u] = true;
      });
      /* Rozdeleni mezi schranky: kazdy lead jde aktivnimu uctu se shodnym
         segmentem, ktery ma nejmene leadu. Tri lide, tri fronty, zadna
         duplicita: unikat v databazi to jisti i po zapojeni sync. */
      var aktivni = ucty.filter(function (u) { return u && u.id && u.active !== false; });
      if (!aktivni.length) {
        var prvni = { id: 'moje', label: 'My mailbox', active: true, autopilot: false };
        ucty.push(prvni);
        aktivni.push(prvni);
      }
      function vyberUcet(segment) {
        var kandidati = aktivni.filter(function (u) {
          var segmenty = Array.isArray(u.segments) ? u.segments : [];
          return !segmenty.length || segmenty.indexOf(segment) >= 0;
        });
        if (!kandidati.length) kandidati = aktivni;
        var vitez = kandidati[0], nejmene = Infinity;
        kandidati.forEach(function (u) {
          var pocet = 0;
          lide.forEach(function (l) { if (l && l.account === u.id) pocet++; });
          if (pocet < nejmene) { nejmene = pocet; vitez = u; }
        });
        return vitez;
      }
      externi.forEach(function (x) {
        if (!x || typeof x !== 'object') return;
        var profil = liNorm(x.linkedin_url);
        if (profil && profily[profil]) { hotovo.preskoceno++; return; }
        var firma = (x.company && typeof x.company === 'object') ? x.company : null;
        var nazev = (firma && firma.name) || x.full_name || '';
        if (!liNorm(nazev)) { hotovo.preskoceno++; return; }
        var radek = null;
        var norma = liNorm(nazev);
        for (var i = 0; i < firmy.length; i++) {
          if (firmy[i] && liNorm(firmy[i].name) === norma) { radek = firmy[i]; break; }
        }
        if (!radek) {
          radek = {
            id: liId('lc'), name: nazev, name_norm: norma, country: 'CZ',
            segment: (firma && firma.segment) || 'admin', target: null,
            ico: '', nace: '', region: '', city: '',
            job_title: (firma && firma.job_title) || '',
            job_url: (firma && firma.job_url) || '',
            job_salary_min: 0, job_posted: null, score: 0,
            excluded: false, excluded_why: ''
          };
          firmy.push(radek);
          hotovo.firem++;
        }
        if (profil) profily[profil] = true;
        lide.push({
          id: liId('ll'), company_id: radek.id,
          full_name: x.full_name || '', title: x.title || '',
          linkedin_url: x.linkedin_url || '', xray_url: x.xray_url || '',
          stage: x.stage || 'NEW', variant: 'A',
          account: vyberUcet(radek.segment).id,
          opener: '', opener_status: 'draft',
          reply_needs_review: false, profile_needs_review: !x.linkedin_url,
          meeting_at: null, won_at: null, note: ''
        });
        hotovo.lidi++;
      });
      return hotovo;
    });
    Z.cvak('tik');
    rekni('Took over ' + D.cislo(vysledek.lidi) + ' leads from ' +
      D.cislo(vysledek.firem) + ' firms, ' +
      D.cislo(vysledek.preskoceno) + ' skipped as duplicates.');
  }

  /* Jeden místní lead najít a přepsat. Vrací větu pro rekni(). */
  function mistniUprav(id, fn, hlaska) {
    var ok = D.zmen(function (db) {
      var lide = Array.isArray(db.li_leads) ? db.li_leads : [];
      for (var i = 0; i < lide.length; i++) {
        if (lide[i] && lide[i].id === id) { fn(lide[i], db); return true; }
      }
      return false;
    });
    if (ok) {
      Z.cvak('tik');
      if (hlaska) rekni(hlaska);
    } else {
      rekni('That lead is not here anymore.');
    }
  }

  function mistniFirma(db, lead) {
    var firmy = (db && Array.isArray(db.li_companies)) ? db.li_companies : [];
    for (var i = 0; i < firmy.length; i++) {
      if (firmy[i] && firmy[i].id === (lead && lead.company_id)) return firmy[i];
    }
    return null;
  }

  /* Vyřazení s důvodem: lead se zavře a firma se označí, aby ji příští
     hledání nehledalo a nevyřazovalo znovu. */
  function vyradMistniho(id, duvod) {
    mistniUprav(id, function (x, db) {
      x.stage = 'CLOSED';
      var f = mistniFirma(db, x);
      if (f) {
        f.excluded = true;
        if (duvod) f.excluded_why = String(duvod).slice(0, 140);
      }
    }, 'Excluded. The firm will be skipped by the next hunt.');
  }

  /* Zařazení do fronty s místní pojistkou proti dvojkliku. Stejnou
     pojistku drží databáze unikátním indexem, takže dvojité odeslání
     nehrozí ani po zapojení sync: fronta smí přetékat, strop hlídá
     databáze a pomocník.
     Návrh, ne rovnou pending: člověk každou zprávu zkontroluje a pak
     klikne Odeslat (mujPoslat). Pomocník bere jen pending. */
  function zaradDoFronty(account, kind, leadIds, text) {
    var ja = liJa();
    var den = D.den(D.dnes());
    var vysledek = D.zmen(function (db) {
      if (!Array.isArray(db.li_jobs)) db.li_jobs = [];
      var hotovo = { pridano: 0, preskoceno: 0 };
      leadIds.forEach(function (lid) {
        var dupl = db.li_jobs.some(function (j) {
          return j && j.account === account && j.kind === kind && j.lead_id === lid &&
            (j.status === 'navrh' || j.status === 'pending' || j.status === 'running');
        });
        if (dupl) { hotovo.preskoceno++; return; }
        var uloha = {
          id: liId('lj'), account: account, kind: kind, lead_id: lid,
          payload: {}, status: 'navrh', attempts: 0, last_error: '',
          requested_by: ja, kdy: den
        };
        if (text) uloha.payload = { text: String(text).slice(0, 2000) };
        db.li_jobs.push(uloha);
        hotovo.pridano++;
      });
      return hotovo;
    });
    Z.cvak('tik');
    rekni('Queued ' + D.cislo(vysledek.pridano) + ' as drafts, ' +
      D.cislo(vysledek.preskoceno) + ' already waiting. Send each with Send.');
  }

  /* Dávka z nových: místní leady ve stavu NEW s profilem, po účtech
     podle segmentu firmy, každý do odhadu stropu 15 minus čekající.
     Skutečný strop drží databáze a pomocník; fronta smí přetékat. */
  function pripravDavku() {
    var den = D.den(D.dnes());
    var vysledek = D.zmen(function (db) {
      if (!Array.isArray(db.li_jobs)) db.li_jobs = [];
      var ucty = (Array.isArray(db.li_accounts) ? db.li_accounts : [])
        .filter(function (u) { return u && u.id && u.active !== false; });
      if (!ucty.length) return { pridano: 0, preskoceno: 0, bezUctu: true };
      var hotovo = { pridano: 0, preskoceno: 0, bezUctu: false };
      var lide = Array.isArray(db.li_leads) ? db.li_leads : [];
      lide.forEach(function (x) {
        if (!x || x.stage !== 'NEW' || !x.linkedin_url || x.profile_needs_review) return;
        var firma = mistniFirma(db, x);
        var ucet = null;
        if (firma) {
          ucty.forEach(function (u) {
            if (ucet) return;
            var segmenty = Array.isArray(u.segments) ? u.segments : [];
            if (!segmenty.length || segmenty.indexOf(firma.segment) >= 0) ucet = u;
          });
        }
        if (!ucet) ucet = ucty[0];
        var ceka = 0;
        db.li_jobs.forEach(function (j) {
          if (j && j.account === ucet.id && j.kind === 'invite' &&
            (j.status === 'navrh' || j.status === 'pending' || j.status === 'running')) ceka++;
        });
        if (ceka >= LIMITY_VYCHOZI.invite) { hotovo.preskoceno++; return; }
        var dupl = db.li_jobs.some(function (j) {
          return j && j.account === ucet.id && j.kind === 'invite' && j.lead_id === x.id &&
            (j.status === 'navrh' || j.status === 'pending' || j.status === 'running');
        });
        if (dupl) { hotovo.preskoceno++; return; }
        db.li_jobs.push({
          id: liId('lj'), account: ucet.id, kind: 'invite', lead_id: x.id,
          payload: {}, status: 'navrh', attempts: 0, last_error: '',
          requested_by: liJa(), kdy: den
        });
        hotovo.pridano++;
      });
      return hotovo;
    });
    Z.cvak('tik');
    if (vysledek.bezUctu) {
      rekni('No mailbox yet. Take over the queue first.');
      return;
    }
    rekni('Batch ready: ' + D.cislo(vysledek.pridano) + ' invites queued, ' +
      D.cislo(vysledek.preskoceno) + ' skipped.');
  }

  function prepniUcet(id, pole) {
    var ok = D.zmen(function (db) {
      var ucty = Array.isArray(db.li_accounts) ? db.li_accounts : [];
      for (var i = 0; i < ucty.length; i++) {
        if (ucty[i] && ucty[i].id === id && (pole === 'autopilot' || pole === 'active')) {
          ucty[i][pole] = !ucty[i][pole];
          return ucty[i][pole];
        }
      }
      return null;
    });
    if (ok === null || ok === false) {
      if (ok === null) rekni('That mailbox is not here anymore.');
      return;
    }
    Z.cvak('tik');
    rekni(pole === 'autopilot'
      ? (ok ? 'Autopilot on. The helper takes the queue itself.' : 'Autopilot off. Only manual batches go out.')
      : (ok ? 'Mailbox active.' : 'Mailbox paused.'));
  }

  /* ---------- TEP POMOCNÍKA (paměť modulu, ne data) ----------
     worker_seen_at píše jen pomocník a není ve SLOUPCE_NAHORU, takže
     se čte přímým dotazem na vlastní projekt přes Etalon.ucet.
     Bez relace a bez tabulky (404) je odpověď null, ne chyba: brány
     měří bez přihlášení a konzole musí zůstat čistá. Paměť na minutu. */
  var TEP_STOJI = 60000;
  var tepPamet = null;
  var posledniTep = null;

  function ctiTep() {
    var u = window.Etalon.ucet || null;
    if (!u || !u.adresa || !u.token) return Promise.resolve(null);
    var url, token;
    try {
      url = u.adresa();
      token = u.token();
    } catch (e) {
      return Promise.resolve(null);
    }
    if (!url || !token) return Promise.resolve(null);
    if (tepPamet && Date.now() - tepPamet.kdy < TEP_STOJI) return tepPamet.slib;
    var p = { kdy: Date.now(), slib: null };
    p.slib = window.fetch(url + '/rest/v1/li_accounts?select=id,worker_seen_at,worker_status&active=eq.true', {
      headers: { apikey: u.klic(), Authorization: 'Bearer ' + token }
    }).then(function (r) {
      if (!r.ok) return null;
      return r.json().then(function (j) {
        return Array.isArray(j) ? j : null;
      }, function () { return null; });
    }, function () { return null; }).then(function (radky) {
      if (radky) p.kdy = Date.now();
      else if (tepPamet === p) tepPamet = null;
      return radky;
    });
    tepPamet = p;
    return p.slib;
  }

  /** Primy dotaz na VLASTNI projekt pres prihlaseni v appce
      (Etalon.ucet), stejny vzor jako ctiTep vys. Audit li_actions
      a nastaveni li_settings se nesynchronizuji skladem, takze se
      ctou tudy. Bez relace nebo pri chybe vrati prazdno, ne chybu:
      brany meri bez prihlaseni a konzole musi zustat cista. */
  function dotazVlastni(path) {
    var u = window.Etalon.ucet || null;
    if (!u || !u.adresa || !u.token) return Promise.resolve([]);
    var url, token;
    try {
      url = u.adresa();
      token = u.token();
    } catch (e) {
      return Promise.resolve([]);
    }
    if (!url || !token) return Promise.resolve([]);
    return window.fetch(url + path, {
      headers: { apikey: u.klic(), Authorization: 'Bearer ' + token },
      cache: 'no-store', redirect: 'error'
    }).then(function (r) {
      if (!r.ok) return [];
      return r.json().then(function (j) {
        return Array.isArray(j) ? j : [];
      }, function () { return []; });
    }, function () { return []; });
  }

  function vetaTepe(radky) {
    if (!radky) return '';
    if (!radky.length) return 'Helper has no mailbox to watch.';
    var zije = 0, mrtvo = 0, naposledy = '';
    radky.forEach(function (r) {
      var kdy = String((r && r.worker_seen_at) || '').slice(0, 16);
      if (!kdy) { mrtvo++; return; }
      if (!naposledy || kdy > naposledy) naposledy = kdy;
      var stari = Date.now() - new Date(r.worker_seen_at).getTime();
      if (isFinite(stari) && stari < 10 * 60000) zije++;
      else mrtvo++;
    });
    if (zije && !mrtvo) return 'Helper is running' + (naposledy ? ', last seen ' + naposledy + '.' : '.');
    if (!zije && mrtvo) return 'Helper is quiet' + (naposledy ? ', last seen ' + naposledy + '.' : '.');
    return 'Helper is partly running, last seen ' + (naposledy || 'never') + '.';
  }

  /* ---------- ŘÁDKY MÍSTNÍCH SEKCÍ ----------
     Všechno přes esc(): jména firem a poznámky píše člověk, ne my.
     Akční štítky jsou rodina q-chip klik jako filtry výš: stejný
     vzhled, stejná výška, stejné chování. */
  function cipAkce(akce, id, text, zapnuto) {
    return '<button class="q-chip klik' + (zapnuto ? ' akcent' : '') + '" type="button"' +
      ' data-akce="' + akce + '" data-id="' + esc(id) + '"' +
      ' aria-pressed="' + (zapnuto ? 'true' : 'false') + '">' + esc(text) + '</button>';
  }

  function kontaktyLeada(lead, firma) {
    var casti = [];
    [[lead, 'Lead contacts'], [firma, 'Company contacts']].forEach(function (zdroj) {
      var zaznam = zdroj[0], kontakty = zaznam && zaznam.data && zaznam.data.contacts;
      if (!kontakty || typeof kontakty !== 'object') return;
      var radky = [];
      [['emails', 'E-mail'], ['phones', 'Phone'], ['websites', 'Website'], ['addresses', 'Address']].forEach(function (typ) {
        var hodnoty = Array.isArray(kontakty[typ[0]]) ? kontakty[typ[0]] : [];
        hodnoty.forEach(function (hodnota) {
          if (typeof hodnota === 'string' && hodnota.trim()) radky.push(radekHodnoty(typ[1], hodnota));
        });
      });
      (Array.isArray(kontakty.people) ? kontakty.people : []).forEach(function (osoba) {
        if (!osoba || typeof osoba !== 'object') return;
        var udaje = Object.values(osoba).filter(function (hodnota) {
          return typeof hodnota === 'string' && hodnota.trim();
        });
        if (udaje.length) radky.push(radekHodnoty('Person', udaje.join(', ')));
      });
      if (radky.length) casti.push('<div class="lbl mt1">' + zdroj[1] + '</div>' + radky.join(''));
    });
    return casti.length ? '<details class="li-kontakty mt1"><summary>Contacts</summary>' +
      '<div class="list tight">' + casti.join('') + '</div></details>' : '';
  }

  function radekMistniho(x, dnu) {
    var jmeno = (dnu && dnu.name) || x.full_name || 'Unnamed';
    var pod = [];
    if (x.full_name && dnu && dnu.name) pod.push(x.full_name);
    if (x.note) pod.push(x.note);
    var akce = '';
    if (x.profile_needs_review) {
      akce = cipAkce('mujPotvrdProfil', x.id, 'Confirm profile', false) +
        cipAkce('mujSpatnyProfil', x.id, 'Wrong profile', false);
    } else {
      akce = cipAkce('mujZaradit', x.id, 'Queue', false) +
        cipAkce('mujPrijal', x.id, 'Accepted', false) +
        cipAkce('mujOdpoved', x.id, 'Replied', false) +
        cipAkce('mujPoznamka', x.id, 'Note', false) +
        cipAkce('mujVyloucit', x.id, 'Exclude', false);
    }
    return '<div class="q-polozka" data-radek="li_leads:' + esc(x.id) + '">' +
      '<div class="telo"><span class="jmeno">' + esc(jmeno) + '</span>' +
      (pod.length ? '<span class="druhy">' + esc(pod.join(', ')) + '</span>' : '') +
      kontaktyLeada(x, dnu) + '</div><span class="akce"><span class="q-chip mala">' +
      esc(stavJmeno(x.stage)) + '</span>' + akce + '</span></div>';
  }

  function jmenoMistniho(id) {
    var nalezeno = '';
    liArr('li_leads').forEach(function (x) {
      if (x && x.id === id) {
        var f = null, firmy = liArr('li_companies');
        for (var i = 0; i < firmy.length; i++) {
          if (firmy[i] && firmy[i].id === x.company_id) { f = firmy[i]; break; }
        }
        nalezeno = (f && f.name) || x.full_name || 'Unnamed';
      }
    });
    return nalezeno;
  }

  function druhUlohy(kind) {
    if (kind === 'invite') return 'Invite';
    if (kind === 'message') return 'Message';
    if (kind === 'resolve') return 'Resolve';
    return 'Sync';
  }

  function radekUlohy(j) {
    var akce = (j.status === 'navrh')
      ? cipAkce('mujPoslat', j.id, 'Send', false) +
        cipAkce('mujZrusit', j.id, 'Cancel', false)
      : ((j.status === 'pending')
        ? cipAkce('mujZrusit', j.id, 'Cancel', false)
        : ((j.status === 'failed')
          ? cipAkce('mujVratit', j.id, 'Retry', false) : ''));
    return '<div class="q-polozka" data-radek="li_jobs:' + esc(j.id) + '">' +
      '<span class="telo"><span class="jmeno">' + esc(druhUlohy(j.kind)) + '</span>' +
      '<span class="druhy">' + esc(jmenoMistniho(j.lead_id)) +
      (j.requested_by ? ', ' + esc(j.requested_by) : '') +
      (j.last_error ? ', ' + esc(String(j.last_error).slice(0, 60)) : '') +
      '</span></span><span class="akce"><span class="q-chip mala">' +
      esc(j.status) + '</span>' + akce + '</span></div>';
  }

  function radekUctuMistniho(u, ceka) {
    var podpis = (u.data && u.data.podpis) || '';
    return '<div class="q-polozka" data-radek="li_accounts:' + esc(u.id) + '">' +
      '<span class="telo"><span class="jmeno">' + esc(u.label || u.id) + '</span>' +
      '<span class="druhy">' + D.cislo(ceka) + ' waiting in queue</span>' +
      '</span><span class="akce">' +
      cipAkce('mujAutopilot', u.id, 'Autopilot', !!u.autopilot) +
      cipAkce('mujAktivni', u.id, 'Active', u.active !== false) +
      cipAkce('mujPodpis', u.id, 'Signature', !!podpis) +
      '</span></div>';
  }

  /* ---------- KRESLENÍ MÍSTNÍCH SEKCÍ ----------
     Každá píše svůj klíč VŽDYCKY, i prázdný: prázdný bok schová
     pravidlo :has() ve stylech a rozvržení se nehne. */
  function kresliMujSeznam(el) {
    var lide = liArr('li_leads').filter(function (x) {
      return x && x.id && x.stage !== 'CLOSED';
    });
    var limit = Math.max(50, Number(el.dataset.leadLimit) || 50);
    var firmy = {};
    liArr('li_companies').forEach(function (f) {
      if (f && f.id) firmy[f.id] = f;
    });
    slozeni(q(el, 'mujSeznam'), lide.length
      ? lide.slice(0, limit).map(function (x) {
          return radekMistniho(x, firmy[x.company_id] || null);
        }).join('') +
        (lide.length > limit
          ? '<div class="pod mt1">Showing ' + D.cislo(limit) + ' of ' + D.cislo(lide.length) +
            '.</div><button class="q-btn tichy mt1" type="button" data-akce="viceLeadu">Show more</button>'
          : '')
      : '');
    obnovEditor(el);
  }

  function kresliMujFronta(el) {
    var ulohy = liArr('li_jobs').filter(function (j) {
      return j && (j.status === 'navrh' || j.status === 'pending' ||
        j.status === 'running' || j.status === 'failed');
    });
    slozeni(q(el, 'mujFronta'), ulohy.length
      ? ulohy.slice(0, 30).map(radekUlohy).join('')
      : '');
    obnovEditor(el);
  }

  function kresliMujUcty(el) {
    var ucty = liArr('li_accounts');
    var ulohy = liArr('li_jobs');
    var veta = posledniTep ? vetaTepe(posledniTep) : '';
    slozeni(q(el, 'mujUcty'), ucty.length
      ? (veta ? '<div class="pod">' + esc(veta) + '</div>' : '') +
        ucty.map(function (u) {
          var ceka = 0;
          ulohy.forEach(function (j) {
            if (j && j.account === u.id &&
              (j.status === 'pending' || j.status === 'running')) ceka++;
          });
          return radekUctuMistniho(u, ceka);
        }).join('')
      : '');
    obnovEditor(el);
  }

  function kresliMujOdpovedi(el) {
    var lide = liArr('li_leads');
    var ulohy = liArr('li_jobs');
    var koncepty = lide.filter(function (x) {
      return x && x.opener_status === 'draft' && x.opener && x.stage !== 'CLOSED';
    });
    var odeslane = {};
    ulohy.forEach(function (j) {
      if (j && j.kind === 'message' && j.lead_id &&
        (j.status === 'done' || j.status === 'pending' || j.status === 'running')) {
        odeslane[j.lead_id] = true;
      }
    });
    var schvalene = lide.filter(function (x) {
      return x && x.opener_status === 'approved' && x.opener &&
        x.stage !== 'CLOSED' && x.stage !== 'REPLIED' && !odeslane[x.id];
    });
    var odpovedi = lide.filter(function (x) {
      return x && x.reply_needs_review && x.stage !== 'CLOSED';
    });
    var kod = '';
    if (schvalene.length) {
      kod += schvalene.slice(0, 20).map(function (x) {
        return '<div class="q-polozka" data-radek="li_leads:' + esc(x.id) + '">' +
          '<span class="telo"><span class="jmeno">' + esc(jmenoMistniho(x.id)) + '</span>' +
          '<span class="druhy">approved opener, not sent yet</span></span>' +
          '<span class="akce">' +
          cipAkce('mujOdeslat', x.id, 'Send', false) +
          '</span></div>';
      }).join('');
    }
    if (koncepty.length) {
      kod += koncepty.slice(0, 20).map(function (x) {
        var f = null, firmy = liArr('li_companies');
        for (var i = 0; i < firmy.length; i++) {
          if (firmy[i] && firmy[i].id === x.company_id) { f = firmy[i]; break; }
        }
        var jmeno = (f && f.name) || x.full_name || 'Unnamed';
        return '<div class="q-polozka" data-radek="li_leads:' + esc(x.id) + '">' +
          '<span class="telo"><span class="jmeno">' + esc(jmeno) + '</span>' +
          '<span class="druhy">' + esc(String(x.opener).slice(0, 90)) + '</span>' +
          '</span><span class="akce">' +
          cipAkce('mujSchvalit', x.id, 'Approve', false) +
          cipAkce('mujUpravit', x.id, 'Edit', false) +
          cipAkce('mujZamitnout', x.id, 'Reject', false) +
          '</span></div>';
      }).join('');
    }
    if (odpovedi.length) {
      kod += odpovedi.slice(0, 20).map(function (x) {
        return '<div class="q-polozka" data-radek="li_leads:' + esc(x.id) + '">' +
          '<span class="telo"><span class="jmeno">' + esc(jmenoMistniho(x.id)) + '</span>' +
          '<span class="druhy">needs review</span></span>' +
          '<span class="akce">' +
          cipAkce('mujPotvrdOdpoved', x.id, 'Confirm', false) +
          cipAkce('mujZamitniOdpoved', x.id, 'Reject', false) +
          cipAkce('mujSchuzka', x.id, 'Meeting', false) +
          cipAkce('mujOdpovedet', x.id, 'Answer', false) +
          '</span></div>';
      }).join('');
    }
    slozeni(q(el, 'mujOdpovedi'), kod);
    obnovEditor(el);
  }

  /* ---------- ŘÁDKOVÝ EDITOR ----------
     Poznámka, text openeru, důvod vyřazení a text odpovědi se píšou
     do řádku, ne do dialogu: dialog by zakryl seznam, ze kterého se
     vychází. Rozepsaný text drží koncept v paměti modulu, takže ho
     překreslení z cizí změny nesmaže: po překreslení se otevřený
     editor postaví znovu i s konceptem. Uložení i zrušení končí
     překreslením (uložení datovou změnou, zrušení prázdnou). */
  var otevrenyEditor = null;

  function otevriEditor(el, kolekce, id, pole, titulek, hodnota) {
    otevrenyEditor = { kolekce: kolekce, id: id, pole: pole, koncept: hodnota || '' };
    var radek = el ? el.querySelector('[data-radek="' + kolekce + ':' + id + '"]') : null;
    if (!radek) { otevrenyEditor = null; return; }
    radek.innerHTML =
      '<span class="telo"><span class="jmeno">' + esc(titulek) + '</span>' +
      '<textarea class="psaci mt1" rows="3">' + esc(hodnota || '') + '</textarea></span>' +
      '<span class="akce"><button class="q-btn plny akcent" type="button"' +
      ' data-akce="editorUloz">Save</button> ' +
      '<button class="q-btn tichy" type="button" data-akce="editorZrus">Cancel</button></span>';
    var vstup = radek.querySelector('textarea');
    if (vstup) {
      vstup.focus();
      vstup.addEventListener('input', function () {
        if (otevrenyEditor) otevrenyEditor.koncept = vstup.value;
      });
    }
  }

  function obnovEditor(el) {
    if (!otevrenyEditor) return;
    var kolekce = otevrenyEditor.kolekce || 'li_leads';
    var radek = el ? el.querySelector('[data-radek="' + kolekce + ':' + otevrenyEditor.id + '"]') : null;
    if (!radek || radek.querySelector('textarea')) return;
    var titulek = otevrenyEditor.pole === 'note' ? 'Note'
      : (otevrenyEditor.pole === 'opener' ? 'Opener text'
      : (otevrenyEditor.pole === 'duvod' ? 'Why exclude'
      : (otevrenyEditor.pole === 'podpis' ? 'Signature' : 'Answer text')));
    var puvodni = liNajdi(kolekce, otevrenyEditor.id) || {};
    var hodnota = otevrenyEditor.koncept;
    if (!hodnota) {
      if (otevrenyEditor.pole === 'note') hodnota = puvodni.note;
      else if (otevrenyEditor.pole === 'opener') hodnota = puvodni.opener;
      else if (otevrenyEditor.pole === 'podpis' && puvodni.data) hodnota = puvodni.data.podpis;
      hodnota = hodnota || '';
    }
    otevriEditor(el, kolekce, otevrenyEditor.id, otevrenyEditor.pole, titulek, hodnota);
  }

  function ulozEditor(el) {
    if (!otevrenyEditor) return false;
    var kolekce = otevrenyEditor.kolekce || 'li_leads';
    var radek = el ? el.querySelector('[data-radek="' + kolekce + ':' + otevrenyEditor.id + '"]') : null;
    var vstup = radek ? radek.querySelector('textarea') : null;
    var text = vstup ? String(vstup.value).slice(0, 2000) : otevrenyEditor.koncept;
    var ed = otevrenyEditor;
    otevrenyEditor = null;
    if (ed.pole === 'note') {
      mistniUprav(ed.id, function (x) { x.note = text; }, 'Note saved.');
    } else if (ed.pole === 'opener') {
      mistniUprav(ed.id, function (x) { x.opener = text; }, 'Opener saved as draft.');
    } else if (ed.pole === 'duvod') {
      vyradMistniho(ed.id, text);
    } else if (ed.pole === 'podpis') {
      var okPodpis = D.zmen(function (db) {
        var ucty = Array.isArray(db.li_accounts) ? db.li_accounts : [];
        for (var i = 0; i < ucty.length; i++) {
          if (ucty[i] && ucty[i].id === ed.id) {
            ucty[i].data = (ucty[i].data && typeof ucty[i].data === 'object') ? ucty[i].data : {};
            ucty[i].data.podpis = String(text).slice(0, 280);
            return true;
          }
        }
        return false;
      });
      if (okPodpis) { Z.cvak('tik'); rekni('Signature saved.'); }
      else rekni('That mailbox is not here anymore.');
    } else if (ed.pole === 'odpoved') {
      var lead = liNajdi('li_leads', ed.id);
      if (lead && lead.account) {
        var podpisA = podpisMistniho(lead.account);
        if (!podpisA) {
          rekni('Set the mailbox signature first.');
          return true;
        }
        zaradDoFronty(lead.account, 'message', [ed.id], text + '\n\n' + podpisA);
      }
      else rekni('That lead has no mailbox.');
    }
    return true;
  }

  /* Podpis schranky pro paticku zprav. Kazdy si nastavi svuj
     (chip Signature u schranky), bez nej se nefrontuje: zprava bez
     podpisu je nedodelana prace. */
  function podpisMistniho(accountId) {
    var u = liNajdi('li_accounts', accountId);
    return (u && u.data && u.data.podpis) || '';
  }

  /* Jedna obsluha místních akcí pro všechny čtyři obrazovky. Vrací
     true, když akci vzala, jinak false a volající jede dál. */
  function obsluzMistni(el, t) {
    var akce = t.dataset.akce || '';
    var id = t.dataset.id || '';
    if (akce === 'viceLeadu') {
      el.dataset.leadLimit = String((Number(el.dataset.leadLimit) || 50) + 50);
      kresliMujSeznam(el);
      if (posledniLeady.length) vykresliLeady(el, posledniLeady);
      return true;
    }
    if (akce === 'prevezmi') { prevezmiFrontu(); return true; }
    if (akce === 'mujPripravitAgenta') {
      /* Staticke tlacitko bez leadu: otevre prvni koncept cekajici
         na text, aby mel clovek kam psat. Nic ven neposila. */
      var fronta = liArr('li_leads');
      var prvni = null;
      for (var fi = 0; fi < fronta.length; fi++) {
        var cand = fronta[fi];
        if (cand && cand.opener_status === 'draft' && cand.stage !== 'CLOSED') {
          if (!prvni || !prvni.opener) prvni = cand;
          if (prvni && !prvni.opener) break;
        }
      }
      if (!prvni) { rekni('No draft opener waits for text.'); return true; }
      otevriEditor(el, 'li_leads', prvni.id, 'opener', 'Opener text', prvni.opener || '');
      return true;
    }
    if (akce === 'davka') { pripravDavku(); return true; }
    if (akce === 'editorUloz') { ulozEditor(el); return true; }
    if (akce === 'editorZrus') {
      otevrenyEditor = null;
      D.zmen(function () {});
      return true;
    }
    if (!id) return false;
    if (akce === 'mujZaradit') {
      var lead = liNajdi('li_leads', id);
      if (lead && lead.account) zaradDoFronty(lead.account, 'invite', [id]);
      else rekni('That lead has no mailbox.');
      return true;
    }
    if (akce === 'mujOdpoved') {
      mistniUprav(id, function (x) { x.reply_needs_review = true; }, 'Marked. It waits in Replies.');
      return true;
    }
    if (akce === 'mujPrijal') {
      mistniUprav(id, function (x) {
        if (x.stage !== 'CLOSED' && x.stage !== 'REPLIED') x.stage = 'ACCEPTED';
      }, 'Marked as accepted.');
      return true;
    }
    if (akce === 'mujPoznamka') {
      var l1 = liNajdi('li_leads', id);
      otevriEditor(el, 'li_leads', id, 'note', 'Note', (l1 && l1.note) || '');
      return true;
    }
    if (akce === 'mujVyloucit') {
      otevriEditor(el, 'li_leads', id, 'duvod', 'Why exclude', '');
      return true;
    }
    if (akce === 'mujPotvrdProfil') {
      /* Duplicita ve chvili potvrzeni: dva radky bez profilu projdou,
         ale stejny profil podruhe zapsat nejde (unikat v databazi by
         to odmitl az pri sync). Kdo to zkusi, dozvi se to hned. */
      var lead = liNajdi('li_leads', id);
      var profil = lead ? liNorm(lead.linkedin_url) : '';
      var dupl = false;
      if (profil) {
        liArr('li_leads').forEach(function (x) {
          if (x && x.id !== id && liNorm(x.linkedin_url) === profil) dupl = true;
        });
      }
      if (dupl) {
        rekni('That profile is already here under another lead.');
        return true;
      }
      mistniUprav(id, function (x) { x.profile_needs_review = false; }, 'Profile confirmed.');
      return true;
    }
    if (akce === 'mujSpatnyProfil') {
      mistniUprav(id, function (x) {
        x.profile_needs_review = false;
        x.stage = 'CLOSED';
        x.linkedin_url = '';
      }, 'Wrong profile, lead closed.');
      return true;
    }
    if (akce === 'mujSchvalit') {
      /* Kdo schvalil, kdy a co: audit zustava v zaznamu (data sloupec),
         takze se da dohledat, ci oko text videlo. Bez roli je to
         cestne prohlaseni pristroje, ne dukaz. */
      mistniUprav(id, function (x) {
        x.opener_status = 'approved';
        x.data = (x.data && typeof x.data === 'object') ? x.data : {};
        x.data.schvalil = { kdo: liJa(), kdy: D.den(D.dnes()) };
      }, 'Opener approved.');
      return true;
    }
    if (akce === 'mujUpravit') {
      var l2 = liNajdi('li_leads', id);
      otevriEditor(el, 'li_leads', id, 'opener', 'Opener text', (l2 && l2.opener) || '');
      return true;
    }
    if (akce === 'mujZamitnout') {
      mistniUprav(id, function (x) { x.opener = ''; x.opener_status = 'draft'; }, 'Opener rejected, drafts again.');
      return true;
    }
    if (akce === 'mujOdeslat') {
      var kOdeslani = liNajdi('li_leads', id);
      if (!kOdeslani || kOdeslani.opener_status !== 'approved' || !kOdeslani.opener) {
        rekni('Only an approved opener goes out.');
        return true;
      }
      if (!kOdeslani.account) {
        rekni('That lead has no mailbox.');
        return true;
      }
      var podpisO = podpisMistniho(kOdeslani.account);
      if (!podpisO) {
        rekni('Set the mailbox signature first.');
        return true;
      }
      zaradDoFronty(kOdeslani.account, 'message', [id],
        String(kOdeslani.opener) + '\n\n' + podpisO);
      return true;
    }
    if (akce === 'mujPotvrdOdpoved') {
      mistniUprav(id, function (x) {
        x.reply_needs_review = false;
        x.stage = 'REPLIED';
      }, 'Reply confirmed.');
      return true;
    }
    if (akce === 'mujZamitniOdpoved') {
      mistniUprav(id, function (x) { x.reply_needs_review = false; }, 'Not an answer.');
      return true;
    }
    if (akce === 'mujSchuzka') {
      mistniUprav(id, function (x) {
        x.reply_needs_review = false;
        x.meeting_at = new Date().toISOString();
      }, 'Meeting saved.');
      return true;
    }
    if (akce === 'mujOdpovedet') {
      otevriEditor(el, 'li_leads', id, 'odpoved', 'Answer text', '');
      return true;
    }
    if (akce === 'mujZrusit') {
      var ok = D.zmen(function (db) {
        var ulohy = Array.isArray(db.li_jobs) ? db.li_jobs : [];
        for (var i = 0; i < ulohy.length; i++) {
          if (ulohy[i] && ulohy[i].id === id &&
            (ulohy[i].status === 'navrh' || ulohy[i].status === 'pending')) {
            ulohy[i].status = 'cancelled';
            return true;
          }
        }
        return false;
      });
      if (ok) { Z.cvak('tik'); rekni('Job cancelled.'); }
      else rekni('That job is already running.');
      return true;
    }
    /* Rucni brana Odeslat: navrh jde do pending, teprve pak ho smi
       vzit pomocnik. Klik je vedome rozhodnuti cloveka ke konkretni
       zprave, ne prepinac. */
    if (akce === 'mujPoslat') {
      var okPoslat = D.zmen(function (db) {
        var ulohy = Array.isArray(db.li_jobs) ? db.li_jobs : [];
        for (var i = 0; i < ulohy.length; i++) {
          if (ulohy[i] && ulohy[i].id === id && ulohy[i].status === 'navrh') {
            ulohy[i].status = 'pending';
            return true;
          }
        }
        return false;
      });
      if (okPoslat) { Z.cvak('tik'); rekni('Sent to the queue. The helper takes it.'); }
      else rekni('That draft is gone.');
      return true;
    }
    if (akce === 'mujVratit') {
      var ok2 = D.zmen(function (db) {
        var ulohy = Array.isArray(db.li_jobs) ? db.li_jobs : [];
        for (var i = 0; i < ulohy.length; i++) {
          if (ulohy[i] && ulohy[i].id === id && ulohy[i].status === 'failed') {
            ulohy[i].status = 'pending';
            ulohy[i].last_error = '';
            return true;
          }
        }
        return false;
      });
      if (ok2) { Z.cvak('tik'); rekni('Job is back in the queue.'); }
      else rekni('That job cannot go back.');
      return true;
    }
    if (akce === 'mujAutopilot') { prepniUcet(id, 'autopilot'); return true; }
    if (akce === 'mujAktivni') { prepniUcet(id, 'active'); return true; }
    if (akce === 'mujPodpis') {
      var ucet = liNajdi('li_accounts', id);
      var stavPodpis = (ucet && ucet.data && ucet.data.podpis) || '';
      otevriEditor(el, 'li_accounts', id, 'podpis', 'Signature', stavPodpis);
      return true;
    }
    return false;
  }

  // Změna připojení ve Settings platí okamžitě: staré odpovědi se
  // zapomenou, ať další kreslení neukazuje cizí projekt.
  D.pri(function () {
    var s = spojeni();
    if (!s) {
      zapomen('');
      tepPamet = null;
      posledniTep = null;
      posledniLeady = [];
      posledniPosilani = null;
      posledniUcty = null;
      posledniOdpovedi = null;
    }
  });
})();
